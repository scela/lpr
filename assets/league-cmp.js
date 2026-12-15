// Owner-only comparison of one store with the rest of the league (admin.html "Negozi").
// Removed from the store panel on purpose (owner decision: too competitive to show to stores).
import { esc } from "./app.js?v=284";
import { api } from "./sb.js?v=284";
// ---------- the store compared with the league (selected season) ----------
// Average players per tappa of every store in the season (ranked bars, league average line), the store's place
// in the Arene ranking (total attendance) with the gap to the next one, and its place season by season.
let storeNames = null, statsFile = null, currentId = null;
const staticId = id => id.replace(/-winter$/, "-inverno").replace(/-spring$/, "-primavera").replace(/-autumn$/, "-autunno");
// box: element to fill; sid: store; seaId/seaName: season (static archive id or gestionale DB id).
export async function drawLeague(box, { sid, seaId, seaName }) {
  statsFile ??= await fetch("data/store-stats.json?v=" + Math.floor(Date.now() / 36e5)).then(r => r.json()).catch(() => ({ seasons: [], stores: {} }));
  storeNames ??= Object.fromEntries((await api("stores?select=id,name").catch(() => [])).map(x => [x.id, x.name]));
  const nameOf = id => storeNames[id] ?? id.split("-").map(w => w[0].toUpperCase() + w.slice(1)).join(" ");
  // seasons -> { storeId: [players per tappa] }
  const bySeason = statsFile.seasons.map((se, si) => ({ id: se.id, name: se.name, stores: Object.fromEntries(
    Object.entries(statsFile.stores).map(([id, v]) => [id, v.s.find(x => x[0] === si)?.[1]]).filter(([, t]) => t?.length)) }));
  let cur = bySeason.find(x => x.id === staticId(seaId));
  if (!cur) {   // season run in the gestionale: count it live
    const evs = await api(`events?season_id=eq.${encodeURIComponent(seaId)}&select=store_id,round,results(count)&order=round`).catch(() => []);
    const stores = {};
    evs.forEach(e => { const n = e.results?.[0]?.count ?? 0; if (n) (stores[e.store_id] ??= []).push(n); });
    cur = { id: seaId, name: seaName ?? seaId, stores };
    bySeason.push(cur);
  }
  const avg = t => t.reduce((a, b) => a + b, 0) / t.length, sum = t => t.reduce((a, b) => a + b, 0);
  const fmt1 = n => n.toLocaleString("it-IT", { maximumFractionDigits: 1 });
  const ranked = Object.entries(cur.stores).map(([id, t]) => ({ id, a: avg(t), tot: sum(t), n: t.length })).sort((x, y) => y.a - x.a);
  const me = ranked.find(r => r.id === sid);
  if (!me || ranked.length < 2) { box.innerHTML = `<p class="muted">Nessun dato di ${esc(nameOf(sid))} in ${esc(cur.name)}.</p>`; return; }
  const allT = Object.values(cur.stores).flat(), leagueAvg = avg(allT);
  const pos = ranked.indexOf(me) + 1, diff = Math.round((me.a / leagueAvg - 1) * 100);
  // Arene: total attendance in the season
  const arene = [...ranked].sort((x, y) => y.tot - x.tot), apos = arene.indexOf(me) + 1, above = arene[apos - 2];
  const MED = ["Arena d'oro", "Arena d'argento", "Arena di bronzo"];
  // Ranked horizontal bars (one series; the store in dark green, the others light; dashed line = league average)
  currentId ??= await fetch("data/current.json").then(r => r.json()).then(d => d.season?.id).catch(() => null);
  const leagueQ = cur.id === currentId ? "" : `&season=${encodeURIComponent(cur.id)}`;
  const W = Math.max(300, Math.min(560, (box.clientWidth || 360) - 40)), labW = W < 420 ? 104 : 128;
  const maxCh = Math.floor((labW - 10) / 6.6), fit = t => t.length > maxCh ? t.slice(0, maxCh - 1).trimEnd() + "…" : t;
  const rowH = 26, H = ranked.length * rowH + 22, max = Math.max(...ranked.map(r => r.a)) * 1.12;
  const x = v => labW + (v / max) * (W - labW - 34);
  const bars = ranked.map((r, i) => {
    const y0 = 6 + i * rowH, mine = r.id === sid, w = Math.max(2, x(r.a) - labW);
    return `<a href="negozio.html?s=${encodeURIComponent(r.id)}${leagueQ}"><g class="lb${mine ? " me" : ""}"><title>${esc(nameOf(r.id))}: ${fmt1(r.a)} giocatori a tappa (${r.n} tappe, ${r.tot} presenze)</title>
      <text class="ln" x="${labW - 8}" y="${y0 + 15}">${esc(fit(nameOf(r.id)))}</text>
      <path d="M${labW},${y0 + 3} h${w - 4} q4,0 4,4 v${rowH - 14} q0,4 -4,4 h-${w - 4} Z"/>
      <text class="lv" x="${labW + w + 5}" y="${y0 + 15}">${fmt1(r.a)}</text></g></a>`;
  }).join("");
  const lx = x(leagueAvg);
  const history = bySeason.filter(se => se.stores[sid]?.length).map(se => {
    const rk = Object.entries(se.stores).map(([id, t]) => [id, avg(t)]).sort((a, b) => b[1] - a[1]);
    return { name: se.name, pos: rk.findIndex(([id]) => id === sid) + 1, of: rk.length, cur: se === cur };
  }).slice(-8);
  box.innerHTML = `<div class="card league-cmp">
      <div class="lc-head">
        <div class="lc-big"><b>${pos}°</b><span>su ${ranked.length} negozi per giocatori a tappa in ${esc(cur.name)}</span></div>
        <p class="lc-say">${esc(nameOf(sid))} fa in media <b>${fmt1(me.a)}</b> giocatori a tappa: <b class="${diff >= 0 ? "up" : "down"}">${diff >= 0 ? "+" : ""}${diff}%</b>
          rispetto alla media della lega (${fmt1(leagueAvg)}).</p>
      </div>
      <div class="nscroll"><svg class="lchart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Giocatori in media a tappa, negozio per negozio">
        ${bars}
        <line class="lavg" x1="${lx}" x2="${lx}" y1="2" y2="${H - 16}"/><text class="lavg-t" x="${lx}" y="${H - 4}">media lega ${fmt1(leagueAvg)}</text>
      </svg></div>
      <div class="lc-grid">
        <div class="lc-arena${apos <= 3 ? ` m${apos}` : ""}">
          <span class="lc-k">Classifica Arene · presenze totali</span>
          <b>${apos}° su ${arene.length}</b>${apos <= 3 ? `<span class="lc-medal">${MED[apos - 1]}</span>` : ""}
          <span>${me.tot} presenze in ${me.n} ${me.n === 1 ? "tappa" : "tappe"}${above ? `. Ne mancano <b>${above.tot - me.tot + 1}</b> per superare ${esc(nameOf(above.id))}` : ". È in testa"}${!above && arene[1] ? `, con ${me.tot - arene[1].tot} di vantaggio su ${esc(nameOf(arene[1].id))}` : ""}.</span>
        </div>
        ${history.length > 1 ? `<div class="lc-hist"><span class="lc-k">Posizione per giocatori a tappa, stagione per stagione</span>
          <ol>${history.map(h => `<li${h.cur ? ' class="cur"' : ""}><b>${h.pos}°</b><span>${esc(h.name)}</span><small>su ${h.of}</small></li>`).join("")}</ol></div>` : ""}
      </div>
      <p class="muted lc-note">Contano le tappe già giocate con risultati. Le Arene premiano a fine stagione i tre negozi con più presenze totali.</p>
    </div>`;
}
