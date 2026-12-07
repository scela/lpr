// Shared helpers for every page: data loading, header/footer, date formatting.
const NAV = [
  ["index.html", "Bacheca"],
  ["classifiche.html", "Classifiche"],
  ["calendario.html", "Calendario"],
  ["negozio.html", "Negozi"],
  ["metagame.html", "Metagame"],
  ["giocatore.html", "Giocatore"],
  ["halloffame.html", "Hall of Fame"],
  ["staff.html", "Staff"],
  ["regolamento.html", "Regolamento"],
];

export function renderChrome() {
  // Keep the active tab visible in the horizontally scrollable menu on phones.
  requestAnimationFrame(() => document.querySelector('nav.main a[aria-current="page"]')?.scrollIntoView({ inline: "center", block: "nearest" }));
  const here = location.pathname.split("/").pop() || "index.html";
  const header = document.createElement("header");
  header.className = "site";
  header.innerHTML = `<div class="bar"><a class="brand" href="index.html" aria-label="Lega Pauper Roma, home"><img src="assets/img/mark-light.png" alt=""><span>LPR</span></a><nav class="main">${NAV.map(
    ([href, label]) => `<a href="${href}"${href === here ? ' aria-current="page"' : ""}>${label}</a>`
  ).join("")}</nav></div>`;
  document.body.prepend(header);
  const footer = document.createElement("footer");
  footer.className = "site";
  footer.innerHTML = `Lega Pauper Roma · progetto no-profit della community<br>
    Contatti: <a href="mailto:legapauperroma@gmail.com">legapauperroma@gmail.com</a> · <a href="staff.html">Staff</a> · <a href="privacy.html">Privacy</a> · <a href="account.html">Area giocatori</a> · <a href="gestione.html">Area negozi</a> · <a href="admin.html">Area staff</a><br>
    Sito non ufficiale, non affiliato a Wizards of the Coast. Magic: The Gathering è un marchio di Wizards of the Coast LLC.`;
  document.body.append(footer);
}

// Loads the current season (or ?season=<id>) and adds lookup maps.
export async function loadSeason() {
  const wanted = new URLSearchParams(location.search).get("season");
  const id = wanted || (await getJson("data/current.json")).season.id;
  const data = await getJson(`data/${encodeURIComponent(id)}/season.json`);
  data.storeName = Object.fromEntries(data.stores.map(s => [s.id, s.name]));
  data.playerName = Object.fromEntries(data.players.map(p => [p.id, p.name]));
  return data;
}

export async function getJson(url) {
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

// Dates are stored as "YYYY-MM-DD" (local Rome date, no time).
export const todayIso = () => isoOf(new Date());
export const isoOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const parseIso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (iso, n) => { const d = parseIso(iso); d.setDate(d.getDate() + n); return isoOf(d); };
export const fmtDay = iso => parseIso(iso).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });

export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function showError(el, err) {
  console.error(err);
  el.innerHTML = `<p class="empty">Dati non disponibili al momento. Riprova tra poco.</p>`;
}

// Link to a store page.
export const storeLink = (id, name) => `<a href="negozio.html?s=${encodeURIComponent(id)}">${esc(name)}</a>`;
