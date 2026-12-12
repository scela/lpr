// End-of-season email ("Il tuo Wrapped è pronto" / "ecco com'è andata"), once per season to every member,
// the day after the season's last tappa (same day the Wrapped page opens), from 10:00 Rome time.
// Called by scripts/fetch-data.mjs on every run (GitHub Action); it does nothing until a season is due.
//   POST                → sends the due season (at most once: flag in site_content "wrapped-mail")
//   POST ?dry=1         → only says what it would do (no emails, no addresses)
//   POST ?preview=1     → sends ONE sample email of the latest season to the site owner(s) (max every 10 min)
// Every confirmed account gets one: who played the season gets "il tuo Wrapped è pronto"; who did not
// (or has no player, or a hidden one) gets the season recap with old mates and the next season, to come back.
// Skipped: unconfirmed accounts and accounts with user_metadata.no_mail = true.
// Needs the function secret RESEND_API_KEY (set by the owner in Supabase › Edge Functions › Secrets).
const URL_ = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND = Deno.env.get("RESEND_API_KEY") ?? "";
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const SITE = "https://legapauperroma.it", FROM = "Lega Pauper Roma <noreply@legapauperroma.it>";
const FLAG = "wrapped-mail";

async function rest(path: string, init: RequestInit = {}) {
  const res = await fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { ...H, ...(init.headers ?? {}) } });
  if (!res.ok) throw new Error(`${path.split("?")[0]}: HTTP ${res.status} ${await res.text()}`);
  const text = await res.text(); // inserts and updates answer with an empty body
  return text ? JSON.parse(text) : null;
}
async function all(path: string) {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    const page = await rest(path, { headers: { Range: `${from}-${from + 999}`, "Range-Unit": "items" } });
    out.push(...page); if (page.length < 1000) return out;
  }
}
async function accounts() {
  const out: any[] = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`${URL_}/auth/v1/admin/users?page=${page}&per_page=500`, { headers: H });
    const { users } = await res.json();
    out.push(...users); if (users.length < 500) return out;
  }
}
const slugify = (s: string) => s.replace(/\s+/g, " ").trim().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const addDays = (iso: string, n: number) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const romeNow = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: +p.hour };
};
// "Winter 2027" -> { it: "Inverno 2027", of: "dell'Inverno 2027" }
function seasonIt(name: string) {
  const [en, y] = name.split(" ");
  const it = ({ Winter: "Inverno", Spring: "Primavera", Autumn: "Autunno", Fall: "Autunno" } as Record<string, string>)[en] ?? en;
  return { it: `${it} ${y}`, of: `${it === "Primavera" ? "della " : "dell'"}${it} ${y}` };
}

function mail(to: string, name: string | null, slug: string | null, season: any, stats: { tappe: number; wins: number } | null) {
  const s = seasonIt(season.name), sid = encodeURIComponent(season.id);
  const link = slug ? `${SITE}/wrapped.html?p=${encodeURIComponent(slug)}&season=${sid}` : `${SITE}/wrapped.html?lega&season=${sid}`;
  const line = stats ? `${stats.tappe} ${stats.tappe === 1 ? "tappa giocata" : "tappe giocate"}${stats.wins ? `, ${stats.wins} ${stats.wins === 1 ? "vinta" : "vinte"}` : ""}` : "";
  const title = stats ? "Il tuo Wrapped è pronto" : s.it.startsWith("Primavera") ? `La ${s.it} è finita` : `L'${s.it} è finito`;
  const body = stats
    ? `la stagione è finita: ${line}. Nel tuo Wrapped trovi che giocatore sei stato, il tuo compagno di tappa, il tuo rivale, come te la sei cavata contro tutti e una card da condividere.`
    : !name ? `la stagione è finita. Guarda com'è andata: chi ha vinto, il mazzo più giocato, i numeri della lega e quando si riparte.`
    : `questa stagione non ti abbiamo visto ai tavoli. Guarda com'è andata: chi ha vinto, il mazzo più giocato, quali dei tuoi compagni c'erano e quando si riparte.`;
  const button = stats ? "Guarda il tuo Wrapped" : "Guarda com'è andata";
  const html = `<!doctype html><html lang="it"><body style="margin:0;background:#e3d3b8;font-family:Georgia,'Times New Roman',serif;color:#2b1d14">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e3d3b8;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fbf4e8;border:2px solid #b8842e;border-radius:10px;overflow:hidden">
<tr><td align="center" style="background:#77071b;padding:22px 16px"><img src="${SITE}/assets/img/gladius-mark.png" width="76" height="64" alt="" style="display:block;margin:0 auto 8px">
<div style="color:#f3e3c3;font-size:13px;letter-spacing:3px">LEGA PAUPER ROMA</div></td></tr>
<tr><td style="padding:28px 28px 8px;text-align:center">
<div style="color:#a0721f;font-size:13px;letter-spacing:2px">WRAPPED · ${esc(s.it.toUpperCase())}</div>
<h1 style="font-size:26px;margin:10px 0 14px;color:#77071b">${esc(title)}</h1>
<p style="font-size:16px;line-height:1.5;margin:0 0 6px">Ciao${name ? ` ${esc(name)}` : ""},</p>
<p style="font-size:16px;line-height:1.5;margin:0 0 18px">${esc(body)}</p>
<a href="${link}" style="display:inline-block;background:#77071b;color:#fbf4e8;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:16px;padding:13px 26px;border-radius:999px;border:2px solid #b8842e">${esc(button)}</a>
</td></tr>
<tr><td style="padding:22px 28px 26px;text-align:center;font-family:Arial,sans-serif;font-size:12px;line-height:1.5;color:#574536">
Ricevi questa email perché sei iscritto a legapauperroma.it${name ? ` con il nome ${esc(name)}` : ""}.<br>
Non vuoi più queste email? Togli la spunta in <a href="${SITE}/account.html" style="color:#77071b">Impostazioni › Email</a>.
</td></tr></table></td></tr></table></body></html>`;
  const text = `Ciao${name ? ` ${name}` : ""},\n\n${body}\n${button}: ${link}\n\nRicevi questa email perché sei iscritto a legapauperroma.it. Per non riceverne più: ${SITE}/account.html (Impostazioni › Email).`;
  return { from: FROM, to: [to], subject: stats ? `Il tuo Wrapped ${s.of} è pronto` : `${title}: ecco com'è andata`, html, text,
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
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  try {
    const q = new URL(req.url).searchParams, dry = q.has("dry"), preview = q.has("preview");
    const now = romeNow();
    const [flagRow] = await rest(`site_content?key=eq.${FLAG}&select=data`);
    const flag: Record<string, any> = flagRow?.data ?? {};
    // Due season: its Wrapped opens the day after the last tappa (never after the season end), within the last 14 days.
    const seasons = await rest("seasons?select=id,name,ends_on&order=starts_on.desc");
    const withOpen = [];
    for (const s of seasons) {
      const [last] = await rest(`events?season_id=eq.${encodeURIComponent(s.id)}&select=played_on&order=played_on.desc&limit=1`);
      if (!last) continue;
      const opens = addDays([last.played_on, s.ends_on].sort()[0], 1);
      withOpen.push({ ...s, opens });
    }
    const due = withOpen.find(s => now.day >= s.opens && now.day <= addDays(s.opens, 14) && !flag[s.id]);
    const target = preview ? withOpen.find(s => now.day >= s.opens) ?? withOpen.at(-1) : due;
    if (!target) return reply({ ok: true, sent: 0, note: "no season due", next: withOpen.filter(s => s.opens > now.day).map(s => `${s.id} opens ${s.opens}`) });
    if (!preview && now.hour < 10) return reply({ ok: true, sent: 0, note: `${target.id} due today, waiting for 10:00 Rome` });

    // Players of the season and their numbers.
    const res = await all(`results?select=player_id,standing,events!inner(season_id)&events.season_id=eq.${encodeURIComponent(target.id)}`);
    const stats = new Map<string, { tappe: number; wins: number }>();
    for (const r of res) { const s = stats.get(r.player_id) ?? { tappe: 0, wins: 0 }; s.tappe++; if (r.standing === 1) s.wins++; stats.set(r.player_id, s); }
    const claims = await all("player_claims?status=eq.approved&select=user_id,players(id,name,hidden)");
    const byUser = new Map(claims.map((c: any) => [c.user_id, c.players]));
    const users = await accounts();
    let list: any[] = [];
    if (preview) {
      const last = Date.parse(flag._previewAt ?? 0);
      if (Date.now() - last < 10 * 6e4) return reply({ ok: false, error: "preview sent less than 10 minutes ago" }, 429);
      const owners = new Set((await rest("admins?role=eq.owner&select=user_id")).map((a: any) => a.user_id));
      list = users.filter(u => owners.has(u.id) && u.email).map(u => {
        const p = byUser.get(u.id) as any;
        return mail(u.email, p?.name ?? null, p ? slugify(p.name) : null, target, (p && stats.get(p.id)) ?? null);
      });
      // Also a sample of the "you missed it" version.
      if (list[0]) list.push({ ...mail(list[0].to[0], null, null, target, null) });
      // Test emails open the Wrapped even before the season ends (?anteprima).
      list.forEach(m => { m.subject = `[Prova] ${m.subject}`; m.html = m.html.replaceAll("wrapped.html?", "wrapped.html?anteprima&"); m.text = m.text.replaceAll("wrapped.html?", "wrapped.html?anteprima&"); });
    } else {
      for (const u of users) {
        const p = byUser.get(u.id) as any;
        if (!u.email || !u.email_confirmed_at || u.user_metadata?.no_mail) continue;
        const visible = p && !p.hidden;
        list.push(mail(u.email, visible ? p.name : null, visible ? slugify(p.name) : null, target, visible ? stats.get(p.id) ?? null : null));
      }
    }
    if (dry) return reply({ ok: true, dry: true, season: target.id, opens: target.opens, recipients: list.length, played: list.filter(m => m.subject.startsWith("Il tuo")).length, players: stats.size });
    if (!RESEND) return reply({ ok: false, error: "RESEND_API_KEY secret missing" }, 503);
    // Claim the season BEFORE sending, so two runs at the same time cannot email twice.
    const mark = preview ? { ...flag, _previewAt: new Date().toISOString() }
      : { ...flag, [target.id]: { started: new Date().toISOString(), recipients: list.length } };
    await rest("site_content", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ key: FLAG, data: mark }) });
    await send(list);
    if (!preview) await rest(`site_content?key=eq.${FLAG}`, { method: "PATCH",
      body: JSON.stringify({ data: { ...mark, [target.id]: { ...mark[target.id], sent: new Date().toISOString() } } }) });
    return reply({ ok: true, season: target.id, sent: list.length, preview });
  } catch (e) {
    return reply({ ok: false, error: String((e as Error).message ?? e) }, 500);
  }
});
