// Email for every new error report ("Segnala un errore" on player/store pages) to the admin, all the staff
// and the accounts of the store the report is about.
// Called by the page right after the report is saved, and by scripts/fetch-data.mjs on every run as a fallback.
// Each report is mailed at most once (flag in site_content "report-mail"); only reports of the last 3 days.
//   POST            → sends the reports not mailed yet
//   POST ?dry=1     → only says what it would do
// Needs the function secret RESEND_API_KEY (same as post-mail).
const URL_ = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND = Deno.env.get("RESEND_API_KEY") ?? "";
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const SITE = "https://legapauperroma.it", FROM = "Lega Pauper Roma <noreply@legapauperroma.it>";
const FLAG = "report-mail";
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
const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

function mail(to: string, r: any, staff: boolean) {
  const where = `${r.storeName} · Tappa ${r.round}${r.season_id ? ` · ${r.season_id}` : ""}`;
  const link = staff ? `${SITE}/admin.html#reports` : `${SITE}/gestione.html?s=${encodeURIComponent(r.store_id)}`;
  const page = r.page ? `${SITE}/${r.page}` : "";
  const who = r.reporter ? `Segnalata da ${r.reporter}` : "Segnalata da un iscritto";
  const subject = `Segnalazione: ${r.storeName} · Tappa ${r.round}`;
  const html = `<!doctype html><html lang="it"><body style="margin:0;background:#e3d3b8;font-family:Georgia,'Times New Roman',serif;color:#2b1d14">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e3d3b8;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fbf4e8;border:2px solid #b8842e;border-radius:10px;overflow:hidden">
<tr><td align="center" style="background:#77071b;padding:18px 16px"><img src="${SITE}/assets/img/gladius-mark.png" width="66" height="56" alt="" style="display:block;margin:0 auto 6px">
<div style="color:#f3e3c3;font-size:13px;letter-spacing:3px">LEGA PAUPER ROMA</div></td></tr>
<tr><td style="padding:24px 28px 8px;text-align:center">
<div style="color:#a0721f;font-size:13px;letter-spacing:2px">NUOVA SEGNALAZIONE DI ERRORE</div>
<h1 style="font-size:22px;margin:10px 0 14px;color:#77071b">${esc(where)}</h1>
<p style="font-size:16px;line-height:1.5;margin:0 0 12px;text-align:left;background:#f1e6d2;border-left:3px solid #b8842e;padding:10px 14px;white-space:pre-wrap">${esc(r.message)}</p>
<p style="font-family:Arial,sans-serif;font-size:13px;color:#574536;margin:0 0 6px">${esc(who)}${page ? ` · <a href="${esc(page)}" style="color:#77071b">pagina da cui è partita</a>` : ""}</p>
<p style="margin:18px 0 0"><a href="${link}" style="display:inline-block;background:#77071b;color:#fbf4e8;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:16px;padding:13px 26px;border-radius:999px;border:2px solid #b8842e">${staff ? "Apri le segnalazioni" : "Apri la gestione del negozio"}</a></p>
</td></tr>
<tr><td style="padding:20px 28px 24px;text-align:center;font-family:Arial,sans-serif;font-size:12px;line-height:1.5;color:#574536">
Ricevi questa email perché ${staff ? "fai parte dello staff della lega" : `gestisci ${esc(r.storeName)} su legapauperroma.it`}.<br>
Chi corregge la tappa per primo segna la segnalazione come risolta.
</td></tr></table></td></tr></table></body></html>`;
  return { from: FROM, to: [to], subject, html,
    text: `Nuova segnalazione di errore\n${where}\n\n${r.message}\n\n${who}${page ? `\nPagina: ${page}` : ""}\n\n${staff ? "Segnalazioni" : "Gestione del negozio"}: ${link}` };
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
  try {
    const dry = new URL(req.url).searchParams.has("dry");
    const [flagRow] = await rest(`site_content?key=eq.${FLAG}&select=data`);
    let flag: Record<string, any> = flagRow?.data ?? { since: new Date(Date.now() - 3 * 864e5).toISOString(), sent: {} };
    if (!flagRow && !dry) await rest("site_content", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ key: FLAG, data: flag }) });
    const after = [flag.since, new Date(Date.now() - 3 * 864e5).toISOString()].sort().at(-1);
    const reports = (await rest(`reports?created_at=gt.${encodeURIComponent(after)}&select=id,season_id,store_id,round,message,page,user_id,created_at&order=created_at`))
      .filter((r: any) => !flag.sent?.[r.id]);
    if (!reports.length) return reply({ ok: true, sent: 0, note: "no new report" });
    const [users, admins, members, stores] = await Promise.all([accounts(), rest("admins?select=user_id"),
      rest("store_members?select=user_id,store_id"), rest("stores?select=id,name")]);
    const email = new Map(users.filter(u => u.email && u.email_confirmed_at).map(u => [u.id, u.email]));
    const staffIds = new Set(admins.map((a: any) => a.user_id));
    const storeName = Object.fromEntries(stores.map((s: any) => [s.id, s.name]));
    let n = 0; const plan: any[] = [];
    for (const r of reports) {
      // Reporter: the linked player name, never the email address.
      const [claim] = r.user_id ? await rest(`player_claims?user_id=eq.${r.user_id}&status=eq.approved&select=players(name)&limit=1`).catch(() => []) : [];
      const rr = { ...r, storeName: storeName[r.store_id] ?? r.store_id ?? "Negozio", reporter: claim?.players?.name ?? "" };
      const to = new Map<string, boolean>(); // email -> staff?
      for (const id of staffIds) if (email.has(id)) to.set(email.get(id), true);
      for (const m of members) if (m.store_id === r.store_id && email.has(m.user_id) && !to.has(email.get(m.user_id))) to.set(email.get(m.user_id), false);
      plan.push({ report: r.id, store: r.store_id, staff: [...to.values()].filter(Boolean).length, store_accounts: [...to.values()].filter(x => !x).length });
      if (dry) continue;
      if (!RESEND) return reply({ ok: false, error: "RESEND_API_KEY secret missing" }, 503);
      // Claim the report BEFORE sending, so two calls at the same time cannot email twice.
      flag = { ...flag, sent: { ...(flag.sent ?? {}), [r.id]: { at: new Date().toISOString(), recipients: to.size } } };
      await rest(`site_content?key=eq.${FLAG}`, { method: "PATCH", body: JSON.stringify({ data: flag }) });
      const batch = [...to].map(([addr, staff]) => mail(addr, rr, staff));
      if (batch.length) {
        const res = await fetch("https://api.resend.com/emails/batch", { method: "POST",
          headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" }, body: JSON.stringify(batch) });
        if (!res.ok) throw new Error(`Resend: HTTP ${res.status} ${await res.text()}`);
      }
      n += batch.length;
    }
    return reply({ ok: true, dry, reports: plan, sent: n });
  } catch (e) {
    return reply({ ok: false, error: String((e as Error).message ?? e) }, 500);
  }
});
