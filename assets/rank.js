// Renders a ranking as horizontal bars. The leader always fills 100%,
// everyone else is scaled relative to the leader.
import { esc } from "./app.js";

export function rankList(ol, rows, names, subline = () => "") {
  const top = rows[0]?.points || 1;
  ol.innerHTML = rows.length ? rows.map((r, i) => `
    <li><span class="pos">${i + 1}</span>
      <span class="name">${esc(names[r.player] ?? r.player)}</span>
      <span class="pts">${r.points}</span>
      <span class="track"><span class="fill" style="width:${Math.max(2, (100 * r.points) / top).toFixed(1)}%"></span></span>
      ${subline(r) ? `<span class="sub muted">${subline(r)}</span>` : ""}
    </li>`).join("")
    : `<li class="empty">Ancora nessun risultato.</li>`;
}
