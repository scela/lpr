// Reminder email to a store 48 hours after one of its tappe started, if the tappa still has no results.
// Goes to every account of the store; a store with no account on the site -> the email goes to the owner (admin),
// so he can chase it. Called by scripts/fetch-data.mjs on every run (GitHub Action).
// Each tappa is reminded at most once (flag in site_content "results-reminder"); only tappe of the last 7 days,
// of visible stores. Start = events.played_on + stores.tappa_time (Rome), 21:00 when the time is unknown.
//   POST            → sends the reminders due
//   POST ?dry=1     → only says what it would do
//   POST {store}    → MANUAL send from the admin panel ("Manda email"): signed-in staff/admin only, all the
//                     store's tappe of the last 60 days still without results, to the store's accounts (no owner
//                     fallback). At most once every 12 hours per store (flag manual[storeId]).
// Needs the function secret RESEND_API_KEY (same as post-mail).
const URL_ = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND = Deno.env.get("RESEND_API_KEY") ?? "";
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const SITE = "https://legapauperroma.it", FROM = "Lega Pauper Roma <noreply@legapauperroma.it>";
const FLAG = "results-reminder", HOURS = 48, DAYS_BACK = 7;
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
// "2026-12-13" + "16:00:00" in Rome time -> Date (works across summer/winter time).
function romeTime(day: string, time: string) {
  const guess = new Date(`${day}T${time.slice(0, 5)}:00Z`);
  const shown = new Date(guess.toLocaleString("en-US", { timeZone: "Europe/Rome" }));
  const utc = new Date(guess.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(guess.getTime() - (shown.getTime() - utc.getTime()));
}
const dayIt = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Rome" });

function mail(to: string, e: any, toOwner: boolean) {
  const link = `${SITE}/gestione.html?s=${encodeURIComponent(e.store_id)}`;
  const subject = toOwner ? `${e.storeName} non ha ancora i risultati della Tappa ${e.round}` : `Mancano i risultati della Tappa ${e.round}`;
  const lead = toOwner
    ? `La Tappa ${e.round} di ${esc(e.storeName)} (${esc(dayIt(e.played_on))}) non ha ancora risultati dopo 48 ore, e il negozio non ha un account sul sito: questa email arriva a te per sollecitarlo.`
    : `La Tappa ${e.round} di ${esc(e.storeName)} si è giocata ${esc(dayIt(e.played_on))}, ma sul sito non ci sono ancora i risultati. I giocatori aspettano la classifica: inseriscili appena puoi, bastano pochi minuti.`;
  const html = `<!doctype html><html lang="it"><body style="margin:0;background:#e3d3b8;font-family:Georgia,'Times New Roman',serif;color:#2b1d14">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e3d3b8;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fbf4e8;border:2px solid #b8842e;border-radius:10px;overflow:hidden">
<tr><td align="center" style="background:#77071b;padding:18px 16px"><img src="${SITE}/assets/img/gladius-mark.png" width="66" height="56" alt="" style="display:block;margin:0 auto 6px">
<div style="color:#f3e3c3;font-size:13px;letter-spacing:3px">LEGA PAUPER ROMA</div></td></tr>
<tr><td style="padding:24px 28px 8px;text-align:center">
<div style="color:#a0721f;font-size:13px;letter-spacing:2px">RISULTATI DA INSERIRE</div>
<h1 style="font-size:22px;margin:10px 0 14px;color:#77071b">${esc(e.storeName)} · Tappa ${e.round}</h1>
<p style="font-size:16px;line-height:1.5;margin:0 0 12px;text-align:left">${lead}</p>
<p style="font-size:14px;line-height:1.5;margin:0 0 12px;text-align:left;color:#574536">Se la tappa non è partita per pochi giocatori, tocca «Non è partita» nella gestione del negozio; se è stata rinviata, cambiale la data (Tappe e risultati).</p>
<p style="margin:18px 0 0"><a href="${link}" style="display:inline-block;background:#77071b;color:#fbf4e8;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:16px;padding:13px 26px;border-radius:999px;border:2px solid #b8842e">${toOwner ? "Apri la gestione del negozio" : "Inserisci i risultati"}</a></p>
</td></tr>
<tr><td style="padding:20px 28px 24px;text-align:center;font-family:Arial,sans-serif;font-size:12px;line-height:1.5;color:#574536">
${toOwner ? "Ricevi questa email come amministratore di legapauperroma.it." : `Ricevi questa email perché gestisci ${esc(e.storeName)} su legapauperroma.it. Un solo promemoria per tappa.`}
<br><a href="${SITE}/account.html#mailBox" style="color:#77071b">Scegli quali email ricevere</a>
</td></tr></table></td></tr></table></body></html>`;
  return { from: FROM, to: [to], subject, html,
    text: `${subject}\n\n${lead.replace(/<[^>]+>/g, "")}\n\nSe la tappa non è partita, tocca «Non è partita» nella gestione del negozio; se è stata rinviata, cambiale la data.\n\n${link}` };
}

// Manual send asked by a staff member for one store.
async function manual(req: Request, storeId: string, reply: (b: unknown, s?: number) => Response) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const me = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: KEY, Authorization: `Bearer ${token}` } }).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!me?.id || !(await rest(`admins?user_id=eq.${me.id}&select=user_id`)).length) return reply({ ok: false, error: "Solo lo staff può mandare questo promemoria." }, 403);
  const [st] = await rest(`stores?id=eq.${encodeURIComponent(storeId)}&select=id,name,active`);
  if (!st) return reply({ ok: false, error: "Negozio non trovato." }, 404);
  const [flagRow] = await rest(`site_content?key=eq.${FLAG}&select=data`);
  let flag: Record<string, any> = flagRow?.data ?? { sent: {} };
  const last = flag.manual?.[storeId]?.at;
  if (last && Date.now() - Date.parse(last) < 12 * 36e5) return reply({ ok: false, reason: "recent", at: last });
  const from = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10), today = new Date().toISOString().slice(0, 10);
  const evs = (await rest(`events?store_id=eq.${encodeURIComponent(storeId)}&played_on=gte.${from}&played_on=lt.${today}&not_played=is.false&select=id,store_id,round,played_on,results(count)&order=round`))
    .filter((e: any) => !(e.results?.[0]?.count > 0)).map((e: any) => ({ ...e, storeName: st.name }));
  if (!evs.length) return reply({ ok: false, reason: "nothing" });
  const [users, members] = await Promise.all([accounts(), rest(`store_members?store_id=eq.${encodeURIComponent(storeId)}&select=user_id`)]);
  const ids = new Set(members.map((m: any) => m.user_id));
  const acc = users.filter(u => ids.has(u.id) && u.email && u.email_confirmed_at);
  if (!acc.length) return reply({ ok: false, reason: "no_account" });
  const to = acc.filter(u => !u.user_metadata?.no_reminder).map(u => u.email);
  if (!to.length) return reply({ ok: false, reason: "opted_out" });
  if (!RESEND) return reply({ ok: false, error: "RESEND_API_KEY secret missing" }, 503);
  flag = { ...flag, manual: { ...(flag.manual ?? {}), [storeId]: { at: new Date().toISOString(), by: me.id, tappe: evs.map((e: any) => e.round) } } };
  if (flagRow) await rest(`site_content?key=eq.${FLAG}`, { method: "PATCH", body: JSON.stringify({ data: flag }) });
  else await rest("site_content", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ key: FLAG, data: flag }) });
  const res = await fetch("https://api.resend.com/emails/batch", { method: "POST",
    headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" }, body: JSON.stringify(to.flatMap(a => evs.map((e: any) => mail(a, e, false)))) });
  if (!res.ok) throw new Error(`Resend: HTTP ${res.status} ${await res.text()}`);
  return reply({ ok: true, sent: to.length, tappe: evs.map((e: any) => e.round) });
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
  try {
    const body = await req.json().catch(() => ({}));
    if (body?.store) return await manual(req, String(body.store), reply);
    const dry = new URL(req.url).searchParams.has("dry");
    const [flagRow] = await rest(`site_content?key=eq.${FLAG}&select=data`);
    let flag: Record<string, any> = flagRow?.data ?? { sent: {} };
    if (!flagRow && !dry) await rest("site_content", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ key: FLAG, data: flag }) });
    const from = new Date(Date.now() - DAYS_BACK * 864e5).toISOString().slice(0, 10), today = new Date().toISOString().slice(0, 10);
    const [events, stores] = await Promise.all([
      rest(`events?played_on=gte.${from}&played_on=lte.${today}&not_played=is.false&select=id,store_id,round,played_on,results(count)`),
      rest("stores?select=id,name,active,tappa_time")]);
    const store = Object.fromEntries(stores.map((s: any) => [s.id, s]));
    const now = Date.now();
    // Key = event id + date: if the store moves the tappa to a new date, a new reminder can come for it.
    const due = events.filter((e: any) => store[e.store_id] && store[e.store_id].active !== false && !(e.results?.[0]?.count > 0)
      && !flag.sent?.[`${e.id}:${e.played_on}`]
      && romeTime(e.played_on, store[e.store_id].tappa_time ?? "21:00").getTime() + HOURS * 36e5 <= now)
      .map((e: any) => ({ ...e, storeName: store[e.store_id].name }));
    if (!due.length) return reply({ ok: true, sent: 0, note: "nothing due" });
    const [users, admins, members] = await Promise.all([accounts(), rest("admins?select=user_id,role"), rest("store_members?select=user_id,store_id")]);
    const email = new Map(users.filter(u => u.email && u.email_confirmed_at).map(u => [u.id, u.email]));
    // Settings › Email: user_metadata.no_reminder turns these reminders off for that account
    // (a store whose accounts all turned them off gets nothing; it does not fall back to the owner).
    const off = new Set(users.filter(u => u.user_metadata?.no_reminder).map(u => u.email));
    const owners = admins.filter((a: any) => a.role === "owner").map((a: any) => email.get(a.user_id)).filter(Boolean);
    const plan: any[] = []; let n = 0;
    for (const e of due) {
      const storeMails = [...new Set(members.filter((m: any) => m.store_id === e.store_id).map((m: any) => email.get(m.user_id)).filter(Boolean))] as string[];
      const toOwner = !storeMails.length, to = (toOwner ? owners : storeMails).filter(a => !off.has(a));
      plan.push({ store: e.store_id, round: e.round, date: e.played_on, to: toOwner ? "owner" : "store", recipients: to.length });
      if (dry || !to.length) continue;
      if (!RESEND) return reply({ ok: false, error: "RESEND_API_KEY secret missing" }, 503);
      // Claim the tappa BEFORE sending, so two runs at the same time cannot email twice.
      flag = { ...flag, sent: { ...(flag.sent ?? {}), [`${e.id}:${e.played_on}`]: { at: new Date().toISOString(), to: toOwner ? "owner" : "store" } } };
      await rest(`site_content?key=eq.${FLAG}`, { method: "PATCH", body: JSON.stringify({ data: flag }) });
      const res = await fetch("https://api.resend.com/emails/batch", { method: "POST",
        headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" }, body: JSON.stringify(to.map(a => mail(a, e, toOwner))) });
      if (!res.ok) throw new Error(`Resend: HTTP ${res.status} ${await res.text()}`);
      n += to.length;
    }
    return reply({ ok: true, dry, due: plan, sent: n });
  } catch (e) {
    return reply({ ok: false, error: String((e as Error).message ?? e) }, 500);
  }
});
