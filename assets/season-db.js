// Builds a season (same shape as data/<season>/season.json) live from the gestionale,
// so results entered by the stores show up on the site at once.
import { SUPABASE_URL, SUPABASE_KEY } from "./supabase-config.js?v=300";
import { computeAll } from "./league.js?v=300";

const slug = s => String(s ?? "").replace(/\s+/g, " ").trim().normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Reads every row of a query, 1000 at a time (the API's page size).
async function getAll(query) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${query}`, {
      headers: { apikey: SUPABASE_KEY, Range: `${from}-${from + 999}`, "Range-Unit": "items" },
      cache: "no-cache",
    });
    if (!res.ok) throw new Error(`${query.split("?")[0]}: HTTP ${res.status}`);
    const page = await res.json();
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

export async function loadSeasonFromDb(seasonId) {
  const sid = encodeURIComponent(seasonId);
  const [[seasonRow], storeRows, playerRows, archRows, eventRows, resultRows] = await Promise.all([
    getAll(`seasons?id=eq.${sid}&select=id,name,starts_on,ends_on,final_on,invites`),
    getAll("stores?select=id,name,active&order=name"),
    getAll("players?select=id,name,hidden"),
    getAll("archetypes?select=id,name"),
    getAll(`events?season_id=eq.${sid}&select=*&order=played_on`),
    getAll(`results_scored?season_id=eq.${sid}&select=event_id,player_id,swiss_points,made_top,standing,archetype_id,store_id,round,rounds,league_points`),
  ]);
  if (!seasonRow) throw new Error(`Season ${seasonId} not found`);
  const warnings = [];

  // Player ids on the site are name slugs (links, photos, STAFF mark); hidden players are anonymous.
  const playerId = new Map(), players = new Map();
  let anon = 0;
  for (const p of playerRows.sort((a, b) => a.name.localeCompare(b.name))) {
    const id = p.hidden ? `anonimo-${++anon}` : slug(p.name);
    playerId.set(p.id, id);
    players.set(id, { id, name: p.hidden ? "Giocatore anonimo" : p.name });
  }
  const archName = Object.fromEntries(archRows.map(a => [a.id, a.name]));
  // Stores hidden by the owner (stores.active = false): out of rankings, calendar and lists, with their tappe.
  const hidden = new Set(storeRows.filter(s => s.active === false).map(s => s.id));
  const storeName = Object.fromEntries(storeRows.map(s => [s.id, s.name]));

  // Results: row order inside a tappa = final standing (then league points).
  const ev = r => `${r.store_id}-${r.round}`;
  const sorted = [...resultRows].sort((a, b) => ev(a).localeCompare(ev(b))
    || (a.standing ?? 999) - (b.standing ?? 999) || b.league_points - a.league_points);
  const pos = new Map(), results = [], used = new Set(), usedArch = new Set();
  for (const r of sorted) {
    const event = ev(r), player = playerId.get(r.player_id);
    if (!player || hidden.has(r.store_id)) continue;
    const rank = (pos.get(event) ?? 0) + 1; pos.set(event, rank);
    used.add(player);
    if (r.archetype_id) usedArch.add(r.archetype_id);
    else warnings.push(`Missing archetype: ${storeName[r.store_id] ?? r.store_id} T${r.round} ${players.get(player).name}`);
    results.push({
      event, store: r.store_id, round: r.round, player, rank,
      leaguePoints: r.league_points, swissPoints: r.swiss_points, swissRounds: r.rounds ?? 0,
      archetype: r.archetype_id, archetypeRaw: r.archetype_id ? archName[r.archetype_id] ?? r.archetype_id : null,
    });
  }

  const events = eventRows.filter(e => e.played_on && !hidden.has(e.store_id)).map(e => {
    const id = `${e.store_id}-${e.round}`;
    return { id, store: e.store_id, round: e.round, date: e.played_on, players: pos.get(id) ?? 0, ...(e.not_played ? { off: true } : {}) };
  });
  const stores = storeRows.filter(s => !hidden.has(s.id)).map(s => ({ id: s.id, name: s.name }));

  // Invite quotas and Campione di Roma are set by the staff on the season.
  const inv = seasonRow.invites ?? {};
  const inviteConf = { stores: inv.stores ?? {}, viaggiatore: inv.viaggiatore ?? 0,
    campione: inv.campione ? slug(inv.campione) : null };

  return {
    meta: {
      season: { id: seasonRow.id, name: seasonRow.name, start: seasonRow.starts_on, end: seasonRow.ends_on,
        final: seasonRow.final_on, source: "gestionale" },
      warnings, hiddenStores: [...hidden],
    },
    stores, players: [...players.values()].filter(p => used.has(p.id)),
    archetypes: [...usedArch].map(id => ({ id, name: archName[id] ?? id })),
    events, results,
    ...computeAll({ results, storeIds: stores.map(s => s.id), inviteConf, warnings: [] }),
  };
}
