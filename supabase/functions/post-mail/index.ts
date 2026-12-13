// Email to every member when the staff publishes a league post (Annunci › avvisi of the league, store_id null).
// Called by admin.html right after publishing, and by scripts/fetch-data.mjs on every run as a fallback.
// Each post is mailed at most once (flag in site_content "post-mail"); edits are never re-sent.
// Only posts created after the first run of this function are mailed (no flood of old posts).
//   POST            → sends the posts not mailed yet (published in the last 3 days)
//   POST ?dry=1     → only says what it would do
// Skipped: unconfirmed accounts and accounts with user_metadata.no_news = true.
// Needs the function secret RESEND_API_KEY (same as wrapped-mail).
const URL_ = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND = Deno.env.get("RESEND_API_KEY") ?? "";
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const SITE = "https://legapauperroma.it", FROM = "Lega Pauper Roma <noreply@legapauperroma.it>";
const FLAG = "post-mail";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };

async function rest(path: string, init: RequestInit = {}) {
  const res = await fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { ...H, ...(init.headers ?? {}) } });
  if (!res.ok) throw new Error(`${path.split("?")[0]}: HTTP ${res.status} ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}
async function accounts() {
  const out: any[] = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`${URL_}/auth/v1/admin/users?page=${page}&per_page=500`, { headers: H });
    const { users } = await res.json();
    out.push(...users); if (users.length < 500) return out;
  }
}
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
// Post body (plain or "<!--rt-->" rich HTML) -> plain paragraphs.
function plain(body: string) {
  let t = body ?? "";
  if (t.startsWith("<!--rt-->")) t = t.slice(9).replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|h4|li|blockquote|div)>/gi, "\n").replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  return t.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
function cut(t: string, max = 700) { return t.length <= max ? t : t.slice(0, t.lastIndexOf(" ", max)) + "…"; }

function mail(to: string, post: any) {
  const text = cut(plain(post.body)), img = (post.media ?? []).find((m: any) => m.type === "image")?.url;
  const link = `${SITE}/annunci.html`, title = post.title || "Nuovo avviso della lega";
  const paras = text.split(/\n+/).map(p => `<p style="font-size:16px;line-height:1.5;margin:0 0 10px;text-align:left">${esc(p)}</p>`).join("");
  const html = `<!doctype html><html lang="it"><body style="margin:0;background:#e3d3b8;font-family:Georgia,'Times New Roman',serif;color:#2b1d14">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e3d3b8;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fbf4e8;border:2px solid #b8842e;border-radius:10px;overflow:hidden">
<tr><td align="center" style="background:#77071b;padding:22px 16px"><img src="${SITE}/assets/img/gladius-mark.png" width="76" height="64" alt="" style="display:block;margin:0 auto 8px">
<div style="color:#f3e3c3;font-size:13px;letter-spacing:3px">LEGA PAUPER ROMA</div></td></tr>
<tr><td style="padding:26px 28px 8px;text-align:center">
<div style="color:#a0721f;font-size:13px;letter-spacing:2px">AVVISO DELLA LEGA</div>
<h1 style="font-size:24px;margin:10px 0 16px;color:#77071b">${esc(title)}</h1>
${img ? `<img src="${esc(img)}" alt="" style="display:block;max-width:100%;max-height:300px;margin:0 auto 16px;border-radius:8px">` : ""}
${paras}
<p style="margin:18px 0 0"><a href="${link}" style="display:inline-block;background:#77071b;color:#fbf4e8;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:16px;padding:13px 26px;border-radius:999px;border:2px solid #b8842e">Leggi sul sito</a></p>
</td></tr>
<tr><td style="padding:22px 28px 26px;text-align:center;font-family:Arial,sans-serif;font-size:12px;line-height:1.5;color:#574536">
Ricevi questa email perché sei iscritto a legapauperroma.it.<br>
Non vuoi più gli avvisi per email? Togli la spunta in <a href="${SITE}/account.html" style="color:#77071b">Impostazioni › Email</a>.
</td></tr></table></td></tr></table></body></html>`;
  return { from: FROM, to: [to], subject: title, html,
    text: `${title}\n\n${text}\n\nLeggi sul sito: ${link}\n\nPer non ricevere più gli avvisi: ${SITE}/account.html (Impostazioni › Email).`,
    headers: { "List-Unsubscribe": `<${SITE}/account.html>` } };
}
async function send(batch: any[]) {
  for (let i = 0; i < batch.length; i += 100) {
    const res = await fetch("https://api.resend.com/emails/batch", {
      method: "POST", headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" }, body: JSON.stringify(batch.slice(i, i + 100)),
    });
    if (!res.ok) throw new Error(`Resend: HTTP ${res.status} ${await res.text()}`);
  }
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
  try {
    const dry = new URL(req.url).searchParams.has("dry");
    const [flagRow] = await rest(`site_content?key=eq.${FLAG}&select=data`);
    let flag: Record<string, any> = flagRow?.data ?? null;
    if (!flag) { // first run: start from now
      flag = { since: new Date().toISOString(), sent: {} };
      if (!dry) await rest("site_content", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ key: FLAG, data: flag }) });
      return reply({ ok: true, sent: 0, note: "initialised", since: flag.since });
    }
    const after = [flag.since, new Date(Date.now() - 3 * 864e5).toISOString()].sort().at(-1);
    const posts = (await rest(`posts?store_id=is.null&published=eq.true&mail=eq.true&created_at=gt.${encodeURIComponent(after)}&select=id,title,body,media,created_at&order=created_at`))
      .filter((p: any) => !flag.sent?.[p.id]);
    if (!posts.length) return reply({ ok: true, sent: 0, note: "no new league post" });
    const users = (await accounts()).filter(u => u.email && u.email_confirmed_at && !u.user_metadata?.no_news);
    if (dry) return reply({ ok: true, dry: true, posts: posts.map((p: any) => p.title), recipients: users.length });
    if (!RESEND) return reply({ ok: false, error: "RESEND_API_KEY secret missing" }, 503);
    let n = 0;
    for (const p of posts) {
      // Claim the post BEFORE sending, so two calls at the same time cannot email twice.
      flag = { ...flag, sent: { ...(flag.sent ?? {}), [p.id]: { at: new Date().toISOString(), recipients: users.length } } };
      await rest(`site_content?key=eq.${FLAG}`, { method: "PATCH", body: JSON.stringify({ data: flag }) });
      await send(users.map(u => mail(u.email, p)));
      n += users.length;
    }
    return reply({ ok: true, posts: posts.length, sent: n });
  } catch (e) {
    return reply({ ok: false, error: String((e as Error).message ?? e) }, 500);
  }
});
