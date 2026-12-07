// Fetches LPR data from the public master Google Sheet, normalizes it,
// computes standings (store + Viaggiatore) and writes static JSON to /data.
// Usage:  node scripts/fetch-data.mjs            (live, from Google Sheets)
//         FIXTURES=./fixtures node scripts/fetch-data.mjs   (offline test)
import { readFile, writeFile, mkdir } from "node:fs/promises";

const cfg = JSON.parse(await readFile("config/sources.json", "utf8"));
const archAliases = JSON.parse(await readFile("config/archetype-aliases.json", "utf8"));
const playerAliases = JSON.parse(await readFile("config/player-aliases.json", "utf8"));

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
// Privacy: players who asked to be hidden (flag "hidden" in the gestionale) get an
// anonymous id and name everywhere in the public data. Their results still count.
const anonOf = new Map(); // real slug -> anonymous id
try {
  const sbConf = await readFile("assets/supabase-config.js", "utf8");
  const sbUrl = /SUPABASE_URL = "([^"]+)"/.exec(sbConf)[1], sbKey = /SUPABASE_KEY = "([^"]+)"/.exec(sbConf)[1];
  const res = await fetch(`${sbUrl}/rest/v1/players?hidden=eq.true&select=name,aliases`, { headers: { apikey: sbKey } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  for (const p of await res.json()) for (const n of [p.name, ...(p.aliases ?? [])]) {
    const id = slug(n);
    if (players.has(id) && !anonOf.has(id)) anonOf.set(id, `anonimo-${anonOf.size + 1}`);
  }
} catch (e) { warnings.push(`Privacy list not loaded (${e.message}): hidden players are shown`); }
for (const [real, anon] of anonOf) {
  players.delete(real); players.set(anon, { id: anon, name: "Giocatore anonimo" });
  for (const r of results) if (r.player === real) r.player = anon;
}
const pid = name => { const id = slug(name); return anonOf.get(id) ?? id; };

// Diagnostic: if no date was recognized, record the first rows so the format can be fixed.
if (!events.length) warnings.push(`Calendar: no dates parsed. First rows: ${JSON.stringify(calRows.slice(0, 4))}`);

// ---------- standings ----------
const BEST_N_STORE = 6; // store ranking: best 6 tappe
function storeStandings(storeId) {
  const byPlayer = new Map();
  for (const r of results.filter(x => x.store === storeId)) {
    const p = byPlayer.get(r.player) ?? { player: r.player, scores: [], swiss: 0, maxSwiss: 0 };
    p.scores.push(r.leaguePoints); p.swiss += r.swissPoints; p.maxSwiss += 3 * r.swissRounds;
    byPlayer.set(r.player, p);
  }
  return [...byPlayer.values()].map(p => ({
    player: p.player,
    points: [...p.scores].sort((a, b) => b - a).slice(0, BEST_N_STORE).reduce((a, b) => a + b, 0),
    winrate: p.maxSwiss ? p.swiss / p.maxSwiss : 0,
    events: p.scores.length,
    best: Math.max(...p.scores),
  })) // Tiebreaks (Regolamento): store winrate, then best tappa; name only for a stable order.
    .sort((a, b) => b.points - a.points || b.winrate - a.winrate || b.best - a.best || a.player.localeCompare(b.player));
}

// Viaggiatore: best league score per store, summed. Unvisited store = 0.
function viaggiatore() {
  const best = new Map(); // player -> Map(store -> best)
  const swiss = new Map();
  for (const r of results) {
    const m = best.get(r.player) ?? new Map();
    m.set(r.store, Math.max(m.get(r.store) ?? 0, r.leaguePoints)); best.set(r.player, m);
    const s = swiss.get(r.player) ?? [0, 0]; s[0] += r.swissPoints; s[1] += 3 * r.swissRounds; swiss.set(r.player, s);
  }
  return [...best].map(([player, m]) => ({
    player,
    points: [...m.values()].reduce((a, b) => a + b, 0),
    storesVisited: m.size,
    byStore: Object.fromEntries(m),
    winrate: swiss.get(player)[1] ? swiss.get(player)[0] / swiss.get(player)[1] : 0,
  })) // Tiebreaks (Regolamento): overall winrate, then stores visited; name only for a stable order.
    .sort((a, b) => b.points - a.points || b.winrate - a.winrate || b.storesVisited - a.storesVisited || a.player.localeCompare(b.player));
}

// ---------- metagame (tolerates missing archetypes) ----------
function metagame() {
  const known = results.filter(r => r.archetype);
  const counts = new Map();
  for (const r of known) counts.set(r.archetype, (counts.get(r.archetype) ?? 0) + 1);
  return {
    totalEntries: results.length, withArchetype: known.length,
    archetypes: [...counts].map(([id, n]) => ({ id, count: n, share: n / known.length }))
      .sort((a, b) => b.count - a.count),
  };
}

// ---------- invites to the Finale LPR (provisional, Regolamento rules) ----------
// Store invites: top N of each store ranking. A player who qualifies in several
// stores keeps the invite where his store winrate is highest (tie: more points)
// and frees the others, which slide down to the next player. Then the reigning
// Campione di Roma, then Viaggiatore invites to the best players without one.
function invites(storeTables, viaggTable) {
  const conf = cfg.season.invites ?? { stores: {}, viaggiatore: 0 };
  const quota = Object.fromEntries(Object.entries(conf.stores).map(([name, n]) => [slug(name), n]));
  for (const id of Object.keys(quota)) if (!storeTables[id]) warnings.push(`Invites: unknown store "${id}"`);
  const excluded = new Map(); // store -> Set(players removed from that store's invites)
  let holders;
  for (let guard = 0; guard < 100; guard++) {
    holders = new Map(); // player -> [{store, row}]
    for (const [store, n] of Object.entries(quota)) {
      const ex = excluded.get(store) ?? new Set();
      (storeTables[store] ?? []).filter(r => !ex.has(r.player)).slice(0, n)
        .forEach(row => holders.set(row.player, [...(holders.get(row.player) ?? []), { store, row }]));
    }
    const dup = [...holders].filter(([, list]) => list.length > 1);
    if (!dup.length) break;
    for (const [player, list] of dup) {
      list.sort((a, b) => b.row.winrate - a.row.winrate || b.row.points - a.row.points);
      for (const { store } of list.slice(1)) {
        if (!excluded.has(store)) excluded.set(store, new Set());
        excluded.get(store).add(player);
      }
    }
  }
  const out = { stores: {}, campione: null, viaggiatore: [] };
  for (const [player, [{ store }]] of holders) (out.stores[store] ??= []).push(player);
  const invited = new Set(holders.keys());
  if (conf.campione) { out.campione = pid(conf.campione); invited.add(out.campione); }
  out.viaggiatore = viaggTable.filter(r => !invited.has(r.player)).slice(0, conf.viaggiatore).map(r => r.player);
  out.quota = quota;
  return out;
}

// ---------- store ranking (Arene LPR): total participations ----------
function storeRanking() {
  return [...stores.keys()].map(id => {
    const rs = results.filter(r => r.store === id);
    const perEvent = new Map();
    rs.forEach(r => perEvent.set(r.event, (perEvent.get(r.event) ?? 0) + 1));
    const tappe = perEvent.size;
    return { store: id, participations: rs.length, tappe, average: tappe ? rs.length / tappe : 0,
      biggest: Math.max(0, ...perEvent.values()), distinctPlayers: new Set(rs.map(r => r.player)).size };
  }) // Tiebreaks (Regolamento): average, biggest tappa, distinct players.
    .sort((a, b) => b.participations - a.participations || b.average - a.average || b.biggest - a.biggest || b.distinctPlayers - a.distinctPlayers);
}

// ---------- write ----------
// Only public, non-personal settings go out; the champion is published as a player id.
const { invites: _inv, ...season } = cfg.season;
// Warnings mention player names: drop those of hidden players.
const hiddenNames = [...anonOf.keys()];
const safeWarnings = warnings.filter(w => !hiddenNames.some(id => slug(w).includes(id)));
const viaggTable = viaggiatore();
const storeTables = Object.fromEntries([...stores.keys()].map(s => [s, storeStandings(s)]));
const out = {
  meta: { season, warnings: safeWarnings }, // no timestamp: keeps the git diff empty when nothing changed
  stores: [...stores.values()], players: [...players.values()], archetypes: [...archetypes.values()],
  events, results,
  standings: {
    viaggiatore: viaggTable,
    stores: storeTables,
    storeRanking: storeRanking(),
  },
  invites: invites(storeTables, viaggTable),
  metagame: metagame(),
};
await mkdir(`data/${season.id}`, { recursive: true });
await writeFile(`data/${season.id}/season.json`, JSON.stringify(out));
// Tells the site which season to show by default.
await writeFile("data/current.json", JSON.stringify({ season }));
console.log(`OK ${results.length} results, ${players.size} players, ${events.length} events, ${warnings.length} warnings`);
warnings.forEach(w => console.warn("WARN", w));
