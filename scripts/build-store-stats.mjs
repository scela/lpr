// Per-store attendance history for the store dashboard (gestione.html).
// Reads every season listed in data/seasons.json and writes data/store-stats.json:
// { seasons:[{id,name}] oldest first, stores:{ id:{ s:[[seasonIdx, [players per tappa], unique, new]], loyal:[[name, tappe, seasons]], ids:[playerIds] } } }
import { readFile, writeFile } from "node:fs/promises";

export async function buildStoreStats({ log = console.log } = {}) {
  const list = JSON.parse(await readFile("data/seasons.json", "utf8")).slice().reverse();
  const seasons = [], stores = {};
  for (const meta of list) {
    let d;
    try { d = JSON.parse(await readFile(`data/${meta.id}/season.json`, "utf8")); } catch { continue; }
    const si = seasons.push({ id: meta.id, name: meta.name }) - 1;
    const names = Object.fromEntries(d.players.map(p => [p.id, p.name]));
    const byStore = {};
    for (const r of d.results) (byStore[r.store] ??= []).push(r);
    for (const [sid, rows] of Object.entries(byStore)) {
      const st = stores[sid] ??= { s: [], seen: new Map() };
      const perTappa = {};
      for (const r of rows) perTappa[r.round] = (perTappa[r.round] ?? 0) + 1;
      const uniq = new Set(rows.map(r => r.player));
      let fresh = 0;
      for (const p of uniq) {
        const anon = p.startsWith("anonimo");
        const cur = st.seen.get(p);
        if (!cur) { fresh++; if (!anon) st.seen.set(p, { name: names[p] ?? p, tappe: 0, seasons: 0 }); }
        const e = st.seen.get(p); if (e) e.seasons++;
      }
      for (const r of rows) { const e = st.seen.get(r.player); if (e) e.tappe++; }
      { const rounds = Object.keys(perTappa).map(Number).sort((a, b) => a - b); st.s.push([si, rounds.map(k => perTappa[k]), uniq.size, fresh, rounds]); }
    }
  }
  const out = { seasons, stores: {} };
  for (const [sid, st] of Object.entries(stores)) {
    const all = [...st.seen.entries()];
    out.stores[sid] = {
      s: st.s,
      loyal: all.map(([, e]) => [e.name, e.tappe, e.seasons]).sort((a, b) => b[1] - a[1] || b[2] - a[2]).slice(0, 5),
      ids: all.map(([id]) => id),
    };
  }
  await writeFile("data/store-stats.json", JSON.stringify(out));
  log(`Store stats: ${Object.keys(out.stores).length} stores, ${seasons.length} seasons.`);
}

if (import.meta.url === `file://${process.argv[1]}`) await buildStoreStats();
