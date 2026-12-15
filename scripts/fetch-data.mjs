// Fetches LPR data from the public master Google Sheet, normalizes it,
// computes standings (assets/league.js) and writes static JSON to /data.
// Usage:  node scripts/fetch-data.mjs            (live, from Google Sheets)
//         FIXTURES=./fixtures node scripts/fetch-data.mjs   (offline test)
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { computeAll } from "../assets/league.js";
import { buildArchive } from "./build-archive.mjs";
import { buildStoreStats } from "./build-store-stats.mjs";

const cfg = JSON.parse(await readFile("config/sources.json", "utf8"));
const archAliases = JSON.parse(await readFile("config/archetype-aliases.json", "utf8"));
const playerAliases = JSON.parse(await readFile("config/player-aliases.json", "utf8"));

// Players from the gestionale: hidden ones (privacy) and merged names (aliases).
async function dbPlayers() {
  const sbConf = await readFile("assets/supabase-config.js", "utf8");
  const sbUrl = /SUPABASE_URL = "([^"]+)"/.exec(sbConf)[1], sbKey = /SUPABASE_KEY = "([^"]+)"/.exec(sbConf)[1];
  const res = await fetch(`${sbUrl}/rest/v1/players?select=name,aliases,hidden&limit=10000`, { headers: { apikey: sbKey } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
async function dbArchetypes() {
  const sbConf = await readFile("assets/supabase-config.js", "utf8");
  const sbUrl = /SUPABASE_URL = "([^"]+)"/.exec(sbConf)[1], sbKey = /SUPABASE_KEY = "([^"]+)"/.exec(sbConf)[1];
  const res = await fetch(`${sbUrl}/rest/v1/archetypes?select=name,aliases&limit=10000`, { headers: { apikey: sbKey } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
// Deck names given with the lists of archive tappe (archive_decklists.deck_name).
async function archiveDeckNames() {
  const sbConf = await readFile("assets/supabase-config.js", "utf8");
  const sbUrl = /SUPABASE_URL = "([^"]+)"/.exec(sbConf)[1], sbKey = /SUPABASE_KEY = "([^"]+)"/.exec(sbConf)[1];
  const res = await fetch(`${sbUrl}/rest/v1/archive_decklists?select=season_id,store_id,round,player_name,deck_name&deck_name=not.is.null&limit=10000`, { headers: { apikey: sbKey } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const slugName = s => String(s).replace(/\s+/g, " ").trim().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return Object.fromEntries((await res.json()).map(r => [`${r.season_id}|${r.store_id}|${r.round}|${slugName(r.player_name)}`, r.deck_name]));
}
const dbList = await dbPlayers().catch(e => { console.warn("WARN gestionale players not loaded:", e.message); return null; });

// Seasons closed from the admin panel ("Chiudi la stagione"): frozen into static files (source "closed",
// final invites from seasons.final), added to the archive, and the current season moves on:
// current = the oldest season not closed that has started; if none has, the last closed one
// (so the Finale and the qualified players stay on the site until the next season starts).
const closedInfo = await closedSeasons().catch(e => { console.warn("WARN closed seasons not loaded:", e.message); return null; });
async function closedSeasons() {
  const sbConf = await readFile("assets/supabase-config.js", "utf8");
  const sbUrl = /SUPABASE_URL = "([^"]+)"/.exec(sbConf)[1], sbKey = /SUPABASE_KEY = "([^"]+)"/.exec(sbConf)[1];
  const res = await fetch(`${sbUrl}/rest/v1/seasons?select=id,name,starts_on,ends_on,final_on,closed_at,final&order=starts_on`, { headers: { apikey: sbKey } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`); // before migration 021 (no closed_at): nothing to do
  const rows = await res.json(), done = rows.filter(r => r.closed_at);
  if (!done.length) return null;
  const { loadSeasonFromDb } = await import("../assets/season-db.js");
  const files = [];
  for (const r of [...done].reverse()) {
    const d = await loadSeasonFromDb(r.id);
    d.meta.season.source = "closed"; d.meta.season.closedAt = r.closed_at;
    if (r.final?.invites) d.invites = r.final.invites;
    await mkdir(`data/${r.id}`, { recursive: true });
    await writeFile(`data/${r.id}/season.json`, JSON.stringify(d));
    files.push(d);
    console.log(`Closed season ${r.id}: ${d.results.length} results frozen`);
  }
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Rome" });
  const cur = rows.find(r => !r.closed_at && r.starts_on <= today) ?? done.at(-1);
  return { files, cur };
}
if (closedInfo) {
  const c = closedInfo.cur;
  if (c.id !== cfg.season.id || c.closed_at) {
    const keep = c.id === cfg.season.id ? cfg.season : {};
    cfg.season = { ...keep, id: c.id, dbId: c.id, name: c.name, start: c.starts_on, end: c.ends_on, final: c.final_on,
      finalTime: keep.finalTime ?? cfg.season.finalTime ?? "10:00", source: c.closed_at ? "closed" : "gestionale",
      sheetsSync: !c.closed_at && !!keep.sheetsSync };
  }
}
// Past seasons: rebuilt every run so privacy and merges apply to the archive too.
// Without the privacy list the archive files are left as they are.
if (dbList) {
  const hiddenNames = dbList.filter(p => p.hidden).flatMap(p => [p.name, ...(p.aliases ?? [])]);
  const dbAliases = {};
  for (const p of dbList) for (const a of p.aliases ?? []) dbAliases[a.replace(/\s+/g, " ").trim().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")] = p.name;
  const dbArch = {};
  const archSlug = a => a.replace(/\s+/g, " ").trim().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  for (const a of await dbArchetypes().catch(e => { console.warn("WARN gestionale archetypes not loaded:", e.message); return []; }))
    for (const n of [a.name, ...(a.aliases ?? [])]) dbArch[archSlug(n)] ??= a.name;
  const deckNames = await archiveDeckNames().catch(e => { console.warn("WARN archive deck names not loaded:", e.message); return {}; });
  await buildArchive({ hiddenNames, dbAliases, dbArch, deckNames, closed: closedInfo?.files ?? [], current: cfg.season });
}

// Weekly encrypted backup of the gestionale (db-backup function): saved in data/backup/ and committed
// with the data. Skipped while the last one is younger than 7 days; a failure never stops the update.
await backupDb();
// Home "La carta dimenticata di oggi" from Pauper Index; a failure never stops the update.
try { const { forgottenCard } = await import("./forgotten-card.mjs"); console.log("forgotten-card:", await forgottenCard()); }
catch (e) { console.warn("WARN forgotten-card:", e.message); }
async function backupDb() {
  const FILE = "data/backup/lpr-backup.json";
  try {
    const last = JSON.parse(await readFile(FILE, "utf8").catch(() => "{}"));
    if (last.created && Date.now() - Date.parse(last.created) < 7 * 864e5 - 36e5) return;
    const sbUrl = /SUPABASE_URL = "([^"]+)"/.exec(await readFile("assets/supabase-config.js", "utf8"))[1];
    const r = await fetch(`${sbUrl}/functions/v1/db-backup`, { method: "POST" }).then(x => x.json());
    if (!r.ok) return console.log("db-backup: not saved:", r.error);
    const { ok: _ok, ...backup } = r;
    await mkdir("data/backup", { recursive: true });
    await writeFile(FILE, JSON.stringify(backup));
    console.log("db-backup: saved", backup.created, JSON.stringify(backup.counts));
  } catch (e) { console.log("db-backup: failed:", e.message); }
}

// "Il tuo Wrapped è pronto" email (wrapped-mail function): sent once per season, the day after its
// last tappa from 10:00 Rome; on every other run the function only answers "no season due".
try {
  const sbUrl = /SUPABASE_URL = "([^"]+)"/.exec(await readFile("assets/supabase-config.js", "utf8"))[1];
  const r = await fetch(`${sbUrl}/functions/v1/wrapped-mail`, { method: "POST" }).then(x => x.json());
  console.log("wrapped-mail:", JSON.stringify(r));
} catch (e) { console.log("wrapped-mail: failed:", e.message); }
// League posts by email (post-mail function): normally sent at once by the admin panel; this run
// catches any post whose email did not leave (each post is mailed only once).
try {
  const sbUrl = /SUPABASE_URL = "([^"]+)"/.exec(await readFile("assets/supabase-config.js", "utf8"))[1];
  const r = await fetch(`${sbUrl}/functions/v1/post-mail`, { method: "POST" }).then(x => x.json());
  console.log("post-mail:", JSON.stringify(r));
} catch (e) { console.log("post-mail: failed:", e.message); }
// Error reports by email (report-mail function): normally sent at once by the page; this run catches any missed one.
try {
  const sbUrl = /SUPABASE_URL = "([^"]+)"/.exec(await readFile("assets/supabase-config.js", "utf8"))[1];
  const r = await fetch(`${sbUrl}/functions/v1/report-mail`, { method: "POST" }).then(x => x.json());
  console.log("report-mail:", JSON.stringify(r));
} catch (e) { console.log("report-mail: failed:", e.message); }
// Reminder to stores 48 hours after a tappa with no results yet (results-reminder function, once per tappa).
try {
  const sbUrl = /SUPABASE_URL = "([^"]+)"/.exec(await readFile("assets/supabase-config.js", "utf8"))[1];
  const r = await fetch(`${sbUrl}/functions/v1/results-reminder?dry=1`, { method: "POST" }).then(x => x.json());
  console.log("results-reminder:", JSON.stringify(r));
} catch (e) { console.log("results-reminder: failed:", e.message); }

// Seasons run in the gestionale are computed live by the site (assets/season-db.js):
// here we only tell the site which season is current.
if (cfg.season.source === "gestionale" || cfg.season.source === "closed") {
  const { invites: _i, calendarStartYear: _c, ...season } = cfg.season;
  await writeFile("data/current.json", JSON.stringify({ season }));
  // Stores still writing results in the Google Sheets: copy new tappe into the gestionale (sheets-sync function).
  if (cfg.season.sheetsSync) {
    const sbConf = await readFile("assets/supabase-config.js", "utf8");
    const sbUrl = /SUPABASE_URL = "([^"]+)"/.exec(sbConf)[1];
    const r = await fetch(`${sbUrl}/functions/v1/sheets-sync`, { method: "POST" }).then(x => x.json()).catch(e => ({ ok: false, error: e.message }));
    console.log("sheets-sync:", JSON.stringify(r));
  }
  await buildStoreStats();
  console.log(`Season ${season.id} is read live from the gestionale: nothing to import`);
  process.exit(0);
}

// ---------- IO ----------
async function getCsv(tab, fixtureName) {
  if (process.env.FIXTURES) return readFile(`${process.env.FIXTURES}/${fixtureName}`, "utf8");
  const url = `https://docs.google.com/spreadsheets/d/${cfg.masterSheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tab)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for tab "${tab}"`);
  const text = await res.text();
  if (text.trimStart().startsWith("<")) throw new Error(`Tab "${tab}" returned HTML: sheet not public?`);
  return text;
}

// Minimal RFC 4180 CSV parser (handles quotes, commas, newlines in fields).
function parseCsv(text) {
  const rows = []; let row = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(v => v.trim() !== ""));
}

// ---------- normalization ----------
const clean = s => (s ?? "").replace(/\s+/g, " ").trim();
const slug = s => clean(s).normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const toInt = s => { const n = Number(String(s).replace(",", ".")); return Number.isFinite(n) ? n : null; };
// Accepts "d/m/yyyy" (optionally followed by a time) or ISO "yyyy-mm-dd".
const toIsoDate = s => {
  const v = clean(s);
  let m = /(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/.exec(v);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = /(\d{4})-(\d{2})-(\d{2})/.exec(v);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
};
const canonArch = raw => { const r = clean(raw); return r ? (archAliases[r] ?? r) : null; };
const canonPlayer = raw => { const r = clean(raw); return playerAliases[r] ?? r; };

// ---------- load ----------
const warnings = [];
const resultRows = parseCsv(await getCsv(cfg.tabs.results, "tutte_tappe.csv")).slice(1);
const calRows = parseCsv(await getCsv(cfg.tabs.calendar, "calendario.csv"));

const stores = new Map();      // id -> {id, name}
const players = new Map();     // id -> {id, name}
const archetypes = new Map();  // id -> {id, name}
const results = [];
const posInEvent = new Map();

for (const [storeRaw, roundRaw, playerRaw, leagueRaw, deckRaw, roundsRaw, swissRaw] of resultRows) {
  const storeName = clean(storeRaw), playerName = canonPlayer(playerRaw);
  if (!storeName || !playerName) continue;
  const store = slug(storeName), player = slug(playerName), round = toInt(roundRaw);
  stores.set(store, { id: store, name: storeName });
  players.set(player, { id: player, name: playerName });
  const archName = canonArch(deckRaw);
  if (archName) archetypes.set(slug(archName), { id: slug(archName), name: archName });
  else warnings.push(`Missing archetype: ${storeName} T${round} ${playerName}`);
  const event = `${store}-${round}`;
  const rank = (posInEvent.get(event) ?? 0) + 1; posInEvent.set(event, rank);
  results.push({
    event, store, round, player, rank,          // rank = row order in the store sheet
    leaguePoints: toInt(leagueRaw), swissPoints: toInt(swissRaw), swissRounds: toInt(roundsRaw),
    archetype: archName ? slug(archName) : null, archetypeRaw: clean(deckRaw) || null,
  });
}

// Calendar: header "Tappa 1..N", one row per store. Dates are either numeric
// (d/m/yyyy) or Italian text without year ("24 novembre"): for the latter the
// year starts at season.calendarStartYear and goes up when the month wraps.
const MONTHS = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio",
  "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const events = [];
for (const r of calRows.slice(1)) {
  const storeName = clean(r[0]); if (!storeName) continue;
  const store = slug(storeName);
  if (!stores.has(store)) stores.set(store, { id: store, name: storeName });
  let prev = null, year = cfg.season.calendarStartYear, lastMonth = 0;
  r.slice(1).forEach((d, i) => {
    let date = toIsoDate(d);
    const m = /^(\d{1,2})\s+([a-zà]+)/i.exec(clean(d));
    if (!date && m && MONTHS.includes(m[2].toLowerCase())) {
      const month = MONTHS.indexOf(m[2].toLowerCase()) + 1;
      if (month < lastMonth) year++;
      lastMonth = month;
      date = `${year}-${String(month).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    }
    if (!date) return;
    if (prev && date < prev) warnings.push(`Calendar order: ${storeName} tappa ${i + 1} (${date}) is before tappa ${i}`);
    prev = date;
    const id = `${store}-${i + 1}`;
    events.push({ id, store, round: i + 1, date, players: results.filter(x => x.event === id).length });
  });
}
// Manual date fixes that win over the Calendario sheet (e.g. a store moved a tappa):
// config season.dateOverrides = { storeId: { round: "YYYY-MM-DD" } }.
for (const [store, rounds] of Object.entries(cfg.season.dateOverrides ?? {}))
  for (const [round, date] of Object.entries(rounds)) {
    const ev = events.find(e => e.store === store && e.round === +round);
    if (ev) ev.date = date;
    else events.push({ id: `${store}-${round}`, store, round: +round, date, players: results.filter(x => x.event === `${store}-${round}`).length });
  }
// Privacy: players who asked to be hidden (flag "hidden" in the gestionale) get an
// anonymous id and name everywhere in the public data. Their results still count.
const anonOf = new Map(); // real slug -> anonymous id
if (!dbList) warnings.push("Privacy list not loaded: hidden players are shown");
for (const p of (dbList ?? []).filter(p => p.hidden)) for (const n of [p.name, ...(p.aliases ?? [])]) {
  const id = slug(n);
  if (players.has(id) && !anonOf.has(id)) anonOf.set(id, `anonimo-${anonOf.size + 1}`);
}
for (const [real, anon] of anonOf) {
  players.delete(real); players.set(anon, { id: anon, name: "Giocatore anonimo" });
  for (const r of results) if (r.player === real) r.player = anon;
}
const pid = name => { const id = slug(name); return anonOf.get(id) ?? id; };

// Diagnostic: if no date was recognized, record the first rows so the format can be fixed.
if (!events.length) warnings.push(`Calendar: no dates parsed. First rows: ${JSON.stringify(calRows.slice(0, 4))}`);

// ---------- write ----------
const { invites: _inv, ...season } = cfg.season;
// Invite quotas are configured by store name; the champion is published as a player id.
const inv = cfg.season.invites ?? { stores: {}, viaggiatore: 0 };
const inviteConf = { stores: Object.fromEntries(Object.entries(inv.stores).map(([name, n]) => [slug(name), n])),
  viaggiatore: inv.viaggiatore, campione: inv.campione ? pid(inv.campione) : null };
const computed = computeAll({ results, storeIds: [...stores.keys()], inviteConf, warnings });
// Warnings mention player names: drop those of hidden players.
const hiddenNames = [...anonOf.keys()];
const safeWarnings = warnings.filter(w => !hiddenNames.some(id => slug(w).includes(id)));
const out = {
  meta: { season, warnings: safeWarnings }, // no timestamp: keeps the git diff empty when nothing changed
  stores: [...stores.values()], players: [...players.values()], archetypes: [...archetypes.values()],
  events, results,
  ...computed,
};
await mkdir(`data/${season.id}`, { recursive: true });
await writeFile(`data/${season.id}/season.json`, JSON.stringify(out));
// Tells the site which season to show by default.
await writeFile("data/current.json", JSON.stringify({ season }));
await buildStoreStats();
console.log(`OK ${results.length} results, ${players.size} players, ${events.length} events, ${warnings.length} warnings`);
warnings.forEach(w => console.warn("WARN", w));
