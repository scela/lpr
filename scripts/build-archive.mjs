// Builds the past seasons (Winter 2023 -> Autumn 2026) from archive/tutte-le-stagioni.csv,
// the export of the league's historical spreadsheet. Writes:
//   data/<season-id>/season.json  same shape as the current season (no tappa dates)
//   data/seasons.json             every season, newest first (season picker)
//   data/history.json             compact career of every player, for the player page
// Run by scripts/fetch-data.mjs every hour so that hidden players and the name merges
// made in the gestionale (players.aliases) also apply to the archive.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { computeAll, record, bestTappa, deckStats } from "../assets/league.js";

const clean = s => (s ?? "").replace(/\s+/g, " ").trim();
const slug = s => clean(s).normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const toInt = s => { const v = clean(s); if (v === "") return null; const n = Number(v.replace(",", ".")); return Number.isFinite(n) ? n : null; };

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

// The spreadsheet names winters by the year they start ("Inverno 2025" = Nov 2025-Feb 2026);
// the league (Regolamento, Hall of Fame) by the year they end ("Winter 2026").
const SEASON_NAMES = { inverno: "Winter", primavera: "Spring", autunno: "Autumn" };
const SEASON_ORDER = { inverno: 0, primavera: 1, autunno: 2 };
function seasonOf(label) {
  const m = /^(inverno|primavera|autunno)\s+(\d{4})$/i.exec(clean(label));
  if (!m) return null;
  const kind = m[1].toLowerCase(), year = Number(m[2]) + (kind === "inverno" ? 1 : 0);
  return { id: `${year}-${kind}`, name: `${SEASON_NAMES[kind]} ${year}`, sort: year * 10 + SEASON_ORDER[kind] };
}

// closed: seasons closed in the gestionale (season.json objects, newest first), already written to data/;
// current: the season in progress for the picker (default: config/sources.json).
export async function buildArchive({ hiddenNames = [], dbAliases = {}, dbArch = {}, deckNames = {}, log = console.log, closed = [], current: cur = null } = {}) {
  const cfg = JSON.parse(await readFile("config/sources.json", "utf8"));
  const archAliases = JSON.parse(await readFile("config/archetype-aliases.json", "utf8"));
  const playerAliases = JSON.parse(await readFile("config/player-aliases.json", "utf8"));
  const { _note, ...nameFixes } = JSON.parse(await readFile("archive/name-fixes.json", "utf8"));
  const rows = parseCsv(await readFile("archive/tutte-le-stagioni.csv", "utf8")).slice(1);

  // Name chain: spreadsheet fix -> site alias -> merge made in the gestionale.
  const canonPlayer = raw => {
    let n = clean(raw); n = nameFixes[n] ?? n; n = playerAliases[n] ?? n;
    return dbAliases[slug(n)] ?? n;
  };
  // Deck names: file alias, then the staff's renames and merges in the gestionale (Archetipi tab):
  // dbArch maps the slug of every DB name and alias to the DB name.
  const canonArch = raw => { const r = clean(raw); if (!r) return null; const a = archAliases[r] ?? r; return dbArch[slug(a)] ?? a; };
  const hidden = new Set(hiddenNames.map(slug));

  // Display name of a player: the most frequent spelling (accents differ between stores).
  const spellings = new Map();
  const bySeason = new Map();
  for (const [storeRaw, roundRaw, playerRaw, leagueRaw, deckRaw, roundsRaw, swissRaw, seasonRaw] of rows) {
    const season = seasonOf(seasonRaw), storeName = clean(storeRaw), name = canonPlayer(playerRaw);
    if (!season || !storeName || !name) continue;
    const id = slug(name);
    const sp = spellings.get(id) ?? new Map(); sp.set(name, (sp.get(name) ?? 0) + 1); spellings.set(id, sp);
    if (!bySeason.has(season.id)) bySeason.set(season.id, { season, rows: [] });
    bySeason.get(season.id).rows.push({ storeName, round: toInt(roundRaw), id, league: toInt(leagueRaw),
      deck: canonArch(deckRaw), deckRaw: clean(deckRaw) || null, rounds: toInt(roundsRaw), swiss: toInt(swissRaw) });
  }
  const displayName = id => [...spellings.get(id)].sort((a, b) => b[1] - a[1])[0][0];

  // Hidden players: same anonymous id in every season, so their career stays together
  // without revealing the name.
  const anon = new Map();
  const pid = id => !hidden.has(id) ? id : (anon.get(id) ?? anon.set(id, `anonimo-a${anon.size + 1}`).get(id));

  const seasons = [...bySeason.values()].sort((a, b) => b.season.sort - a.season.sort);
  // Tappe played in each store (store name -> times), for the favourite store on the player page.
  const storeCount = (rows, storeName) => { const o = {}; for (const r of rows) { const k = storeName[r.store] ?? r.store; o[k] = (o[k] ?? 0) + 1; } return o; };
  const history = {}; // player id -> [[season index, tappe, points, viaggiatore position, tappe won, stores]]
  const names = {};
  const counts = []; // players in the Viaggiatore of each season
  // Closed gestionale seasons come first in the history (they are newer than the spreadsheet archive).
  for (const [si, d] of closed.entries()) {
    counts[si] = d.standings.viaggiatore.length;
    const vPos = new Map(d.standings.viaggiatore.map((r, i) => [r.player, [i + 1, r.points, r.storesVisited]]));
    const archName = Object.fromEntries(d.archetypes.map(a => [a.id, a.name]));
    const storeName = Object.fromEntries(d.stores.map(x => [x.id, x.name]));
    for (const p of d.players) {
      if (p.id.startsWith("anonimo-")) continue; // per-season anonymous ids: not one person across seasons
      names[p.id] = p.name;
      const mine = d.results.filter(r => r.player === p.id);
      const [vp, pts, nStores] = vPos.get(p.id) ?? [null, 0, 0];
      const b = bestTappa(mine);
      (history[p.id] ??= []).push([si, mine.length, pts, vp, mine.filter(r => r.rank === 1).length, nStores,
        b ? [...record(b), storeName[b.store], b.round, b.rank === 1 ? 1 : 0, b.archetype ? archName[b.archetype] ?? null : null] : null, deckStats(mine, archName), storeCount(mine, storeName),
        [mine.reduce((a, r) => a + (r.swissPoints ?? 0), 0), mine.reduce((a, r) => a + 3 * (r.swissRounds ?? 0), 0)]]);
    }
    log(`Closed ${d.meta.season.name}: ${d.results.length} results in the history`);
  }
  const off = closed.length;
  for (const [i, { season, rows: sr }] of seasons.entries()) {
    const si = off + i;
    const stores = new Map(), players = new Map(), archetypes = new Map(), results = [], warnings = [], pos = new Map();
    for (const r of sr) {
      const store = slug(r.storeName), player = pid(r.id);
      // Deck name set by the player (or staff) when publishing the list on the site wins over the spreadsheet.
      const own = deckNames[`${season.id}|${store}|${r.round}|${player}`];
      if (own) { r.deck = canonArch(own); r.deckRaw = r.deck; }
      stores.set(store, { id: store, name: r.storeName });
      players.set(player, { id: player, name: player.startsWith("anonimo-") ? "Giocatore anonimo" : displayName(r.id) });
      if (r.deck) archetypes.set(slug(r.deck), { id: slug(r.deck), name: r.deck });
      const event = `${store}-${r.round}`;
      const rank = (pos.get(event) ?? 0) + 1; pos.set(event, rank);
      // A few rows lack one of the two scores: league points = swiss + 2 (+1 Top, unknown here).
      const swissPoints = r.swiss ?? (r.league != null ? Math.max(0, r.league - 2) : 0);
      const leaguePoints = r.league ?? swissPoints + 2;
      if (r.league == null || r.swiss == null) warnings.push(`Incomplete score: ${r.storeName} T${r.round}`);
      results.push({ event, store, round: r.round, player, rank, leaguePoints, swissPoints, swissRounds: r.rounds,
        archetype: r.deck ? slug(r.deck) : null, archetypeRaw: r.deckRaw });
    }
    const events = [...pos].map(([id, n]) => {
      const res = results.find(x => x.event === id);
      return { id, store: res.store, round: res.round, date: null, players: n };
    }).sort((a, b) => a.store.localeCompare(b.store) || a.round - b.round);
    const computed = computeAll({ results, storeIds: [...stores.keys()],
      inviteConf: { stores: {}, viaggiatore: 0, campione: null }, warnings });
    const out = {
      meta: { season: { id: season.id, name: season.name, source: "archive" }, warnings },
      stores: [...stores.values()], players: [...players.values()], archetypes: [...archetypes.values()],
      events, results, ...computed,
    };
    await mkdir(`data/${season.id}`, { recursive: true });
    await writeFile(`data/${season.id}/season.json`, JSON.stringify(out));

    counts[si] = computed.standings.viaggiatore.length;
    const vPos = new Map(computed.standings.viaggiatore.map((r, i) => [r.player, [i + 1, r.points, r.storesVisited]]));
    const archName = Object.fromEntries([...archetypes.values()].map(a => [a.id, a.name]));
    const storeName = Object.fromEntries([...stores.values()].map(x => [x.id, x.name]));
    for (const p of players.values()) {
      names[p.id] = p.name;
      const mine = results.filter(r => r.player === p.id);
      const [vp, pts, nStores] = vPos.get(p.id) ?? [null, 0, 0];
      // Best tappa of the season (record W-L-D) and decks played (name -> times).
      const b = bestTappa(mine);
      const decks = deckStats(mine, archName);
      (history[p.id] ??= []).push([si, mine.length, pts, vp, mine.filter(r => r.rank === 1).length, nStores,
        b ? [...record(b), storeName[b.store], b.round, b.rank === 1 ? 1 : 0, b.archetype ? archName[b.archetype] ?? null : null] : null, decks, storeCount(mine, storeName),
        // Swiss points won and possible in the season (career winrate on the player page).
        [mine.reduce((a, r) => a + (r.swissPoints ?? 0), 0), mine.reduce((a, r) => a + 3 * (r.swissRounds ?? 0), 0)]]);
    }
    log(`Archive ${season.name}: ${results.length} results, ${players.size} players, ${events.length} tappe`);
  }

  const current = cur ?? cfg.season;
  const list = [{ id: current.id, name: current.name, current: true },
    ...closed.filter(d => d.meta.season.id !== current.id).map(d => ({ id: d.meta.season.id, name: d.meta.season.name, archive: true })),
    ...seasons.map(({ season }) => ({ id: season.id, name: season.name, archive: true }))];
  // How many archive results each deck name has (the staff's Archetipi tab shows it next to the DB count).
  const deckCount = {};
  for (const { rows: rs } of bySeason.values()) for (const r of rs) if (r.deck) deckCount[r.deck] = (deckCount[r.deck] ?? 0) + 1;
  await writeFile("data/archive-decks.json", JSON.stringify(deckCount));
  await writeFile("data/seasons.json", JSON.stringify(list));
  await writeFile("data/history.json", JSON.stringify({
    seasons: [...closed.map(d => d.meta.season.id), ...seasons.map(({ season }) => season.id)], counts, names, players: history }));
}

// Standalone: node scripts/build-archive.mjs (no privacy list: for local tests only).
if (import.meta.url === `file://${process.argv[1]}`) await buildArchive();
