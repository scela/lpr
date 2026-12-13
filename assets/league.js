// League computations (Regolamento LPR), shared by the Sheets import script
// (scripts/fetch-data.mjs) and the site, which computes live from the gestionale.
// Pure functions, no browser or Node APIs.
//
// Input rows (results): { event, store, round, player, leaguePoints, swissPoints, swissRounds, archetype }
// inviteConf: { stores: { <storeId>: n }, viaggiatore: n, campione: <playerId> | null }

export const BEST_N_STORE = 6; // store ranking: best 6 tappe

export function storeStandings(results, storeId) {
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
export function viaggiatore(results) {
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

// Metagame (tolerates missing archetypes).
export function metagame(results) {
  const known = results.filter(r => r.archetype);
  const counts = new Map();
  for (const r of known) counts.set(r.archetype, (counts.get(r.archetype) ?? 0) + 1);
  return {
    totalEntries: results.length, withArchetype: known.length,
    archetypes: [...counts].map(([id, n]) => ({ id, count: n, share: n / known.length }))
      .sort((a, b) => b.count - a.count),
  };
}

// Invites to the Finale LPR (provisional, Regolamento rules).
// Store invites: top N of each store ranking. A player who qualifies in several
// stores keeps the invite where his store winrate is highest (tie: more points)
// and frees the others, which slide down to the next player. Then the reigning
// Campione di Roma, then Viaggiatore invites to the best players without one.
// The reigning Campione di Roma already has his own invite: he never takes a store invite,
// which slides to the next player (one player, one invite - same principle as the multi-store rule; staff decision 13/12).
export function invites(storeTables, viaggTable, conf, warnings = []) {
  const quota = { ...(conf?.stores ?? {}) };
  for (const id of Object.keys(quota)) if (!storeTables[id]) warnings.push(`Invites: unknown store "${id}"`);
  const excluded = new Map(); // store -> Set(players removed from that store's invites)
  if (conf?.campione) for (const id of Object.keys(quota)) excluded.set(id, new Set([conf.campione]));
  let holders = new Map();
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
  if (conf?.campione) { out.campione = conf.campione; invited.add(out.campione); }
  out.viaggiatore = viaggTable.filter(r => !invited.has(r.player)).slice(0, conf?.viaggiatore ?? 0).map(r => r.player);
  out.quota = quota;
  return out;
}

// Store ranking (Arene LPR): total participations.
export function storeRanking(results, storeIds) {
  return storeIds.map(id => {
    const rs = results.filter(r => r.store === id);
    const perEvent = new Map();
    rs.forEach(r => perEvent.set(r.event, (perEvent.get(r.event) ?? 0) + 1));
    const tappe = perEvent.size;
    return { store: id, participations: rs.length, tappe, average: tappe ? rs.length / tappe : 0,
      biggest: Math.max(0, ...perEvent.values()), distinctPlayers: new Set(rs.map(r => r.player)).size };
  }) // Tiebreaks (Regolamento): average, biggest tappa, distinct players.
    .sort((a, b) => b.participations - a.participations || b.average - a.average || b.biggest - a.biggest || b.distinctPlayers - a.distinctPlayers);
}

// Everything computed for one season, in the season.json shape.
export function computeAll({ results, storeIds, inviteConf, warnings = [] }) {
  const viaggTable = viaggiatore(results);
  const storeTables = Object.fromEntries(storeIds.map(s => [s, storeStandings(results, s)]));
  return {
    standings: { viaggiatore: viaggTable, stores: storeTables, storeRanking: storeRanking(results, storeIds) },
    invites: invites(storeTables, viaggTable, inviteConf, warnings),
    metagame: metagame(results),
  };
}

// Record of a tappa from its swiss points: draws are rare, so wins = points / 3 and the
// remainder are draws (a 10 in 4 rounds is 3-0-1). The spreadsheet does not store the record.
export const record = r => {
  const w = Math.floor(r.swissPoints / 3), d = r.swissPoints - 3 * w;
  return [w, Math.max(0, (r.swissRounds ?? w + d) - w - d), d];
};
// Best tappa: highest share of swiss points, then more rounds, then a tappa won.
export const bestTappa = rows => rows.filter(r => r.swissRounds).sort((a, b) =>
  b.swissPoints / b.swissRounds - a.swissPoints / a.swissRounds || b.swissRounds - a.swissRounds || a.rank - b.rank)[0] ?? null;

// Archetype labels that are not a deck ("Altro" = other): never a favourite deck.
export const NOT_A_DECK = /^(altro|altri|other|unknown|sconosciuto|\?|-)$/i;
// Decks of a player: { deckName: [times, swiss points, max swiss points, tappe won] }.
export function deckStats(rows, archName) {
  const out = {};
  for (const r of rows) {
    const n = r.archetype && archName[r.archetype];
    if (!n || NOT_A_DECK.test(n)) continue;
    const d = (out[n] ??= [0, 0, 0, 0]);
    d[0]++; d[1] += r.swissPoints ?? 0; d[2] += 3 * (r.swissRounds ?? 0); d[3] += r.rank === 1 ? 1 : 0;
  }
  return out;
}
