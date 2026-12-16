// Email for every new error report ("Segnala un errore" on player/store pages) to the admin, all the staff
// and the accounts of the store the report is about.
// Called by the page right after the report is saved, and by scripts/fetch-data.mjs on every run as a fallback.
// Each report is mailed at most once (flag in site_content "report-mail"); only reports of the last 3 days.
// When a report is closed (Risolta / Non è un errore) the same people get a second email saying so
// (flag "closed", key id:handled_at, so a report reopened and closed again is announced again). Also called by
// admin.html and gestione.html right after closing. The player who opened the report gets their own email
// (flag "closedReporter").
//   POST            → sends the reports not mailed yet
//   POST ?dry=1     → only says what it would do
// Settings › Email opt-outs: user_metadata.no_report (staff/store emails), no_myreport (reporter email).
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
Chi corregge la tappa per primo segna la segnalazione come risolta.<br><a href="${SITE}/account.html#mailBox" style="color:#77071b">Scegli quali email ricevere</a>
</td></tr></table></td></tr></table></body></html>`;
  return { from: FROM, to: [to], subject, html,
    text: `Nuova segnalazione di errore\n${where}\n\n${r.message}\n\n${who}${page ? `\nPagina: ${page}` : ""}\n\n${staff ? "Segnalazioni" : "Gestione del negozio"}: ${link}` };
}

function closedMail(to: string, r: any, staff: boolean) {
  const where = `${r.storeName} · Tappa ${r.round}${r.season_id ? ` · ${r.season_id}` : ""}`;
  const done = r.status === "done", what = done ? "risolta" : "chiusa senza modifiche";
  const by = r.by ? ` da ${r.by}` : "";
  const subject = `Segnalazione ${what}: ${r.storeName} · Tappa ${r.round}`;
  const lead = done ? `La segnalazione è stata risolta${by}: la tappa è stata corretta.` : `La segnalazione è stata chiusa${by}: non c'era nessun errore da correggere.`;
  const html = `<!doctype html><html lang="it"><body style="margin:0;background:#e3d3b8;font-family:Georgia,'Times New Roman',serif;color:#2b1d14">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e3d3b8;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fbf4e8;border:2px solid #b8842e;border-radius:10px;overflow:hidden">
<tr><td align="center" style="background:#77071b;padding:18px 16px"><img src="${SITE}/assets/img/gladius-mark.png" width="66" height="56" alt="" style="display:block;margin:0 auto 6px">
<div style="color:#f3e3c3;font-size:13px;letter-spacing:3px">LEGA PAUPER ROMA</div></td></tr>
<tr><td style="padding:24px 28px 8px;text-align:center">
<div style="color:#2f5d55;font-size:13px;letter-spacing:2px">SEGNALAZIONE ${done ? "RISOLTA" : "CHIUSA"}</div>
<h1 style="font-size:22px;margin:10px 0 14px;color:#77071b">${esc(where)}</h1>
<p style="font-size:16px;line-height:1.5;margin:0 0 12px;text-align:left">${esc(lead)}</p>
<p style="font-size:15px;line-height:1.5;margin:0 0 12px;text-align:left;background:#f1e6d2;border-left:3px solid #2f5d55;padding:10px 14px;white-space:pre-wrap;color:#574536">${esc(r.message)}</p>
</td></tr>
<tr><td style="padding:16px 28px 24px;text-align:center;font-family:Arial,sans-serif;font-size:12px;line-height:1.5;color:#574536">
Non serve fare altro. Ricevi questa email perché ${staff ? "fai parte dello staff della lega" : `gestisci ${esc(r.storeName)} su legapauperroma.it`}.<br><a href="${SITE}/account.html#mailBox" style="color:#77071b">Scegli quali email ricevere</a>
</td></tr></table></td></tr></table></body></html>`;
  return { from: FROM, to: [to], subject, html, text: `${subject}\n\n${lead}\n\nSegnalazione: ${r.message}\n\nNon serve fare altro.` };
}
// To the player who opened the report.
function reporterMail(to: string, r: any) {
  const done = r.status === "done", where = `${r.storeName} · Tappa ${r.round}`;
  const subject = done ? `La tua segnalazione è stata risolta: ${where}` : `La tua segnalazione è stata controllata: ${where}`;
  const lead = done ? "Grazie per la segnalazione: abbiamo corretto la tappa. La classifica sul sito è già aggiornata."
    : "Grazie per la segnalazione: l'abbiamo controllata e i dati della tappa risultano corretti, quindi non è stato cambiato nulla.";
  const link = r.page ? `${SITE}/${r.page}` : SITE;
  const html = `<!doctype html><html lang="it"><body style="margin:0;background:#e3d3b8;font-family:Georgia,'Times New Roman',serif;color:#2b1d14">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e3d3b8;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fbf4e8;border:2px solid #b8842e;border-radius:10px;overflow:hidden">
<tr><td align="center" style="background:#77071b;padding:18px 16px"><img src="${SITE}/assets/img/gladius-mark.png" width="66" height="56" alt="" style="display:block;margin:0 auto 6px">
<div style="color:#f3e3c3;font-size:13px;letter-spacing:3px">LEGA PAUPER ROMA</div></td></tr>
<tr><td style="padding:24px 28px 8px;text-align:center">
<div style="color:#2f5d55;font-size:13px;letter-spacing:2px">LA TUA SEGNALAZIONE</div>
<h1 style="font-size:22px;margin:10px 0 14px;color:#77071b">${esc(where)}</h1>
<p style="font-size:16px;line-height:1.5;margin:0 0 12px;text-align:left">${esc(lead)}</p>
<p style="font-size:15px;line-height:1.5;margin:0 0 12px;text-align:left;background:#f1e6d2;border-left:3px solid #2f5d55;padding:10px 14px;white-space:pre-wrap;color:#574536">${esc(r.message)}</p>
<p style="margin:18px 0 0"><a href="${esc(link)}" style="display:inline-block;background:#77071b;color:#fbf4e8;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:16px;padding:13px 26px;border-radius:999px;border:2px solid #b8842e">Vedi sul sito</a></p>
</td></tr>
<tr><td style="padding:16px 28px 24px;text-align:center;font-family:Arial,sans-serif;font-size:12px;line-height:1.5;color:#574536">
Ricevi questa email perché hai segnalato un errore su legapauperroma.it.<br><a href="${SITE}/account.html#mailBox" style="color:#77071b">Scegli quali email ricevere</a>
</td></tr></table></td></tr></table></body></html>`;
  return { from: FROM, to: [to], subject, html, text: `${subject}\n\n${lead}\n\nLa tua segnalazione: ${r.message}\n\n${link}` };
}
async function sendBatch(batch: any[]) {
  if (!batch.length) return;
  const res = await fetch("https://api.resend.com/emails/batch", { method: "POST",
    headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" }, body: JSON.stringify(batch) });
  if (!res.ok) throw new Error(`Resend: HTTP ${res.status} ${await res.text()}`);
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
    // Closed reports: closed in the last 3 days, only those whose opening was mailed (sent), not announced yet.
    const closed = (await rest(`reports?status=neq.open&handled_at=gt.${encodeURIComponent(after)}&select=id,season_id,store_id,round,message,page,user_id,status,handled_by,handled_at&order=handled_at`))
      .filter((r: any) => flag.sent?.[r.id] && (!flag.closed?.[`${r.id}:${r.handled_at}`] || !flag.closedReporter?.[`${r.id}:${r.handled_at}`]));
    if (!reports.length && !closed.length) return reply({ ok: true, sent: 0, note: "nothing to send" });
    const [users, admins, members, stores] = await Promise.all([accounts(), rest("admins?select=user_id"),
      rest("store_members?select=user_id,store_id"), rest("stores?select=id,name")]);
    const email = new Map(users.filter(u => u.email && u.email_confirmed_at).map(u => [u.id, u.email]));
    // Settings › Email: no_report = no staff/store report emails, no_myreport = no answer to your own reports.
    const off = (id: string, k: string) => !!users.find(u => u.id === id)?.user_metadata?.[k];
    const staffIds = new Set(admins.map((a: any) => a.user_id));
    const storeName = Object.fromEntries(stores.map((s: any) => [s.id, s.name]));
    const playerOf = async (uid: string) => uid ? ((await rest(`player_claims?user_id=eq.${uid}&status=eq.approved&select=players(name)&limit=1`).catch(() => []))[0]?.players?.name ?? "") : "";
    const recipients = (storeId: string) => {
      const to = new Map<string, boolean>(); // email -> staff?
      for (const id of staffIds) if (email.has(id) && !off(id, "no_report")) to.set(email.get(id), true);
      for (const m of members) if (m.store_id === storeId && email.has(m.user_id) && !off(m.user_id, "no_report") && !to.has(email.get(m.user_id))) to.set(email.get(m.user_id), false);
      return to;
    };
    const save = () => rest(`site_content?key=eq.${FLAG}`, { method: "PATCH", body: JSON.stringify({ data: flag }) });
    let n = 0; const plan: any[] = [];
    for (const r of reports) {
      // Reporter: the linked player name, never the email address.
      const rr = { ...r, storeName: storeName[r.store_id] ?? r.store_id ?? "Negozio", reporter: await playerOf(r.user_id) };
      const to = recipients(r.store_id);
      plan.push({ report: r.id, kind: "new", store: r.store_id, recipients: to.size });
      if (dry) continue;
      if (!RESEND) return reply({ ok: false, error: "RESEND_API_KEY secret missing" }, 503);
      // Claim the report BEFORE sending, so two calls at the same time cannot email twice.
      flag = { ...flag, sent: { ...(flag.sent ?? {}), [r.id]: { at: new Date().toISOString(), recipients: to.size } } };
      await save();
      await sendBatch([...to].map(([addr, staff]) => mail(addr, rr, staff))); n += to.size;
    }
    for (const r of closed) {
      // Who closed it: the staff member's player name, or the store's name for a store account.
      const isStore = r.handled_by && !staffIds.has(r.handled_by) && members.some((m: any) => m.user_id === r.handled_by && m.store_id === r.store_id);
      const by = isStore ? storeName[r.store_id] : await playerOf(r.handled_by) || (staffIds.has(r.handled_by) ? "lo staff" : "");
      const rr = { ...r, storeName: storeName[r.store_id] ?? r.store_id ?? "Negozio", by };
      const to = recipients(r.store_id);
      plan.push({ report: r.id, kind: r.status, store: r.store_id, recipients: to.size });
      if (dry) continue;
      if (!RESEND) return reply({ ok: false, error: "RESEND_API_KEY secret missing" }, 503);
      const k = `${r.id}:${r.handled_at}`, mine = r.user_id && !off(r.user_id, "no_myreport") ? email.get(r.user_id) : null;
      if (!flag.closed?.[k]) {
        flag = { ...flag, closed: { ...(flag.closed ?? {}), [k]: { at: new Date().toISOString(), recipients: to.size } } };
        await save();
        await sendBatch([...to].map(([addr, staff]) => closedMail(addr, rr, staff))); n += to.size;
      }
      // The player who opened it (unless they already got the staff/store email above).
      if (!flag.closedReporter?.[k]) {
        flag = { ...flag, closedReporter: { ...(flag.closedReporter ?? {}), [k]: { at: new Date().toISOString() } } };
        await save();
        if (mine && ![...staffIds].some(id => email.get(id) === mine) && !members.some((m: any) => m.store_id === r.store_id && email.get(m.user_id) === mine)) { await sendBatch([reporterMail(mine, rr)]); n++; }
      }
    }
    return reply({ ok: true, dry, reports: plan, sent: n });
  } catch (e) {
    return reply({ ok: false, error: String((e as Error).message ?? e) }, 500);
  }
});
