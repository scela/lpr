// Sheets -> gestionale sync for a season that still collects results in the Google Sheets.
// Reads the public master Sheet (TutteTappe + Calendario LPR) and adds to the database
// only what is missing: new tappe (with their date) and the results of tappe that have
// no results yet. Anything already in the database (edited on the site) is never touched.
// Trusted input only (the Sheet and the site's config), idempotent: safe to call publicly.
const SITE = "https://legapauperroma.it";
const URL_ = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };

const clean = (s?: string) => (s ?? "").replace(/\s+/g, " ").trim();
const slug = (s?: string) => clean(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const toInt = (s: string) => { const n = Number(String(s).replace(",", ".")); return Number.isFinite(n) ? n : null; };
const MONTHS = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];

function parseCsv(text: string) {
  const rows: string[][] = []; let row: string[] = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (c === '"') q = false; else field += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(field); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(v => v.trim() !== ""));
}
async function json(url: string, init: RequestInit = {}) {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`${url.split("?")[0]}: HTTP ${res.status} ${await res.text()}`);
  const t = await res.text();   // writes answer 201/204 with an empty body
  return t ? JSON.parse(t) : null;
}
const db = (path: string, init: RequestInit = {}) => json(`${URL_}/rest/v1/${path}`, { ...init, headers: { ...H, ...(init.headers ?? {}) } });
async function dbAll(path: string) {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    const page = await db(path, { headers: { Range: `${from}-${from + 999}`, "Range-Unit": "items" } });
    out.push(...page); if (page.length < 1000) return out;
  }
}

Deno.serve(async (req: Request) => {
  const dry = new URL(req.url).searchParams.has("dry");   // ?dry: report what would change, write nothing
  try {
    const cfg = await json(`${SITE}/config/sources.json?t=${Date.now()}`);
    const season = cfg.season;
    if (!dry && (!season.sheetsSync || !season.dbId)) return Response.json({ ok: true, skipped: "sheetsSync off" });
    const archAliases = await json(`${SITE}/config/archetype-aliases.json?t=${Date.now()}`).catch(() => ({}));
    const playerAliases = await json(`${SITE}/config/player-aliases.json?t=${Date.now()}`).catch(() => ({}));
    const csv = async (tab: string) => {
      const res = await fetch(`https://docs.google.com/spreadsheets/d/${cfg.masterSheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tab)}`);
      const t = await res.text();
      if (!res.ok || t.trimStart().startsWith("<")) throw new Error(`Sheet tab ${tab} not readable`);
      return parseCsv(t);
    };
    const [resRows, calRows] = await Promise.all([csv(cfg.tabs.results), csv(cfg.tabs.calendar)]);

    // Sheet results grouped by tappa, in sheet order (= standing).
    const sheet = new Map<string, any[]>();
    for (const [storeRaw, roundRaw, playerRaw, leagueRaw, deckRaw, roundsRaw, swissRaw] of resRows.slice(1)) {
      const name = playerAliases[clean(playerRaw)] ?? clean(playerRaw), round = toInt(roundRaw);
      if (!clean(storeRaw) || !name || !round) continue;
      const deck = clean(deckRaw), arch = deck ? (archAliases[deck] ?? deck) : null;
      const k = `${slug(storeRaw)}|${round}`;
      (sheet.get(k) ?? sheet.set(k, []).get(k)!).push({ name, arch, league: toInt(leagueRaw), swiss: toInt(swissRaw), rounds: toInt(roundsRaw) });
    }
    // Sheet calendar dates, then the manual fixes from the site config.
    const dates = new Map<string, string>();
    for (const r of calRows.slice(1)) {
      const store = slug(r[0]); if (!store) continue;
      let year = season.calendarStartYear, last = 0;
      r.slice(1).forEach((d, i) => {
        let date: string | null = null;
        const n = /(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/.exec(clean(d));
        if (n) date = `${n[3]}-${n[2].padStart(2, "0")}-${n[1].padStart(2, "0")}`;
        const m = /^(\d{1,2})\s+([a-zà]+)/i.exec(clean(d));
        if (!date && m && MONTHS.includes(m[2].toLowerCase())) {
          const month = MONTHS.indexOf(m[2].toLowerCase()) + 1;
          if (month < last) year++; last = month;
          date = `${year}-${String(month).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
        }
        if (date) dates.set(`${store}|${i + 1}`, date);
      });
    }
    for (const [store, rounds] of Object.entries(season.dateOverrides ?? {}))
      for (const [round, date] of Object.entries(rounds as Record<string, string>)) dates.set(`${store}|${round}`, date);

    season.dbId ??= "2027-winter";
    const sid = encodeURIComponent(season.dbId);
    const [stores, events, players, archs] = await Promise.all([
      dbAll("stores?select=id"), dbAll(`events?season_id=eq.${sid}&select=id,store_id,round,played_on,rounds,top_size,sheets_hash`),
      dbAll("players?select=id,name,aliases"), dbAll("archetypes?select=id,name,aliases"),
    ]);
    const storeIds = new Set(stores.map((s: any) => s.id));
    const evByKey = new Map(events.map((e: any) => [`${e.store_id}|${e.round}`, e]));
    const withResults = new Set((await dbAll(`results?select=event_id,events!inner(season_id)&events.season_id=eq.${sid}`)).map((r: any) => r.event_id));
    const playerBySlug = new Map<string, string>();
    for (const p of players) for (const n of [p.name, ...(p.aliases ?? [])]) if (!playerBySlug.has(slug(n))) playerBySlug.set(slug(n), p.id);
    const archBySlug = new Map<string, string>();
    for (const a of archs) for (const n of [a.id, a.name, ...(a.aliases ?? [])]) if (!archBySlug.has(slug(n))) archBySlug.set(slug(n), a.id);

    // 2) Results: tappe with none in the database, or imported earlier from the Sheet and changed
    //    there since (sheets_hash differs). A tappa edited on the site has sheets_hash = null: never touched.
    const hashOf = async (rows: any[]) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(JSON.stringify(rows)))))
      .map(b => b.toString(16).padStart(2, "0")).join("");
    if (dry) {
      const plan: string[] = [], newPlayers = new Set<string>(), newArch = new Set<string>();
      for (const [k] of dates) if (!evByKey.has(k) && storeIds.has(k.split("|")[0])) plan.push(`new tappa ${k} ${dates.get(k)}`);
      for (const [k, rows] of sheet) {
        const ev: any = evByKey.get(k), hash = await hashOf(rows);
        const action = !ev || !withResults.has(ev.id) ? "import" : ev.sheets_hash == null ? "skip (edited on site)" : ev.sheets_hash === hash ? "same" : "replace";
        plan.push(`${k}: ${action} (${rows.length} rows${ev && withResults.has(ev.id) ? "" : ""})`);
        if (action === "import" || action === "replace") for (const r of rows) {
          if (!playerBySlug.has(slug(r.name))) newPlayers.add(r.name);
          if (r.arch && !archBySlug.has(slug(r.arch))) newArch.add(r.arch);
        }
      }
      return Response.json({ dry: true, plan, newPlayers: [...newPlayers], newArchetypes: [...newArch] });
    }
    const done = { events: 0, tappe: 0, updated: 0, results: 0, players: 0, archetypes: 0 }, skipped: string[] = [];
    // 1) Tappe missing in the database (date from the calendar).
    for (const [k, date] of dates) {
      const [store, round] = k.split("|");
      if (evByKey.has(k) || !storeIds.has(store)) continue;
      const [row] = await db("events", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ season_id: season.dbId, store_id: store, round: +round, played_on: date }) });
      evByKey.set(k, row); done.events++;
    }
    for (const [k, rows] of sheet) {
      const [store, round] = k.split("|");
      if (!storeIds.has(store)) { skipped.push(`${k}: unknown store`); continue; }
      let ev: any = evByKey.get(k);
      if (!ev) {
        [ev] = await db("events", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ season_id: season.dbId, store_id: store, round: +round, played_on: dates.get(k) ?? null }) });
        evByKey.set(k, ev); done.events++;
      }
      const hash = await hashOf(rows);
      if (withResults.has(ev.id) && (ev.sheets_hash == null || ev.sheets_hash === hash)) continue;
      const replacing = withResults.has(ev.id);
      const out: any[] = [], seen = new Set<string>();
      for (const [i, r] of rows.entries()) {
        let pid = playerBySlug.get(slug(r.name));
        if (!pid) {
          const [p] = await db("players", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ name: r.name }) });
          pid = p.id; playerBySlug.set(slug(r.name), pid!); done.players++;
        }
        if (seen.has(pid!)) continue; seen.add(pid!);
        let aid: string | null = null;
        if (r.arch) {
          aid = archBySlug.get(slug(r.arch)) ?? null;
          if (!aid) {
            await db("archetypes", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates" }, body: JSON.stringify({ id: slug(r.arch), name: r.arch }) });
            aid = slug(r.arch); archBySlug.set(aid, aid); done.archetypes++;
          }
        }
        const swiss = r.swiss ?? 0;
        out.push({ event_id: ev.id, player_id: pid, swiss_points: swiss, made_top: (r.league ?? 0) - 2 - swiss >= 1, standing: i + 1, archetype_id: aid });
      }
      if (!out.length) continue;
      if (replacing) await db(`results?event_id=eq.${ev.id}`, { method: "DELETE" });
      await db("results", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates" }, body: JSON.stringify(out) });
      await db(`events?id=eq.${ev.id}`, { method: "PATCH", body: JSON.stringify({
        sheets_hash: hash, rounds: Math.max(...rows.map(r => r.rounds ?? 0)) || null, top_size: out.length <= 8 ? 2 : out.length <= 16 ? 4 : 8 }) });   // Regolamento bands (DB allows 2/4/8)
      if (replacing) done.updated++; else done.tappe++;
      done.results += out.length;
    }
    return Response.json({ ok: true, season: season.dbId, ...done, skipped });
  } catch (e) {
    return Response.json({ ok: false, error: String(e) }, { status: 500 });
  }
});
