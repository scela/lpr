// Renders a ranking as horizontal bars. The leader always fills 100%,
// everyone else is scaled relative to the leader.
import { esc, staffMark, av } from "./app.js?v=204";

// Podium (first three): a tinted row with the position as a Roman numeral in a laurel wreath.
export const podium = i => i < 3 ? ` class="p${i + 1}"` : "";
export const posLabel = i => i < 3 ? `<span class="roman" aria-label="${i + 1}°">${["I", "II", "III"][i]}</span>` : i + 1;

export function rankList(ol, rows, names, subline = () => "") {
  const top = rows[0]?.points || 1;
  ol.innerHTML = rows.length ? rows.map((r, i) => `
    <li${podium(r._pos ?? i)}><span class="pos">${posLabel(r._pos ?? i)}</span>
      <a class="name" href="giocatore.html?p=${encodeURIComponent(r.player)}">${av("p", r.player, names[r.player] ?? r.player)}${esc(names[r.player] ?? r.player)}${staffMark(r.player)}</a>
      <span class="pts">${r.shown ?? r.points}</span>
      <span class="track"><span class="fill" style="width:${Math.max(2, (100 * r.points) / top).toFixed(1)}%"></span></span>
      ${subline(r) ? `<span class="sub muted">${subline(r)}</span>` : ""}
    </li>`).join("")
    : `<li class="empty">Ancora nessun risultato.</li>`;
}
