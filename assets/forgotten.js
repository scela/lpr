// "La carta dimenticata di oggi" (data/forgotten.json, picked daily from Pauper Index by scripts/forgotten-card.mjs).
// cardHtml: the home section; floatCard: the card big and floating in front of the page (tap = close);
// forgottenBanner: the same floating card once a day per browser, before any pinned post.
import { esc, locale, todayIso } from "./app.js?v=298";
import { faces, enable3d, FLIP_ICON } from "./card3d.js?v=298";

let file = null;
const ok = c => c?.img && /^[0-9a-f-]{36}$/.test(c.img) ? c : null;
const loadFile = () => file ??= fetch("data/forgotten.json?d=" + todayIso()).then(r => r.ok ? r.json() : null).catch(() => null);
export async function loadForgotten() {
  const f = await loadFile(), d = f?.days?.[todayIso()];
  return ok(typeof d === "number" ? f.cards?.[d] : d);   // older files kept the card itself under days
}
// Home section: today's card, "Pescane un'altra" draws another one from the pool (not one already seen here).
export async function mountForgotten(box) {
  const today = await loadForgotten(); if (!today) return;
  const pool = ((await loadFile())?.cards ?? []).filter(ok), seen = new Set([today.img]);
  const show = c => {
    box.innerHTML = cardHtml(c, c !== today);
    box.querySelector(".fg-card").onclick = () => floatCard(c);
    box.querySelector(".fg-reroll")?.addEventListener("click", reroll);
    box.querySelector(".fg-today")?.addEventListener("click", () => show(today));
  };
  async function reroll(e) {
    let left = pool.filter(c => !seen.has(c.img)); if (!left.length) { seen.clear(); seen.add(today.img); left = pool.filter(c => c !== today); }
    const c = left[Math.floor(Math.random() * left.length)]; if (!c) return; seen.add(c.img);
    e.currentTarget.disabled = true;
    await new Promise(res => { const im = new Image(); im.onload = im.onerror = res; im.src = imgUrl(c); setTimeout(res, 3000); });
    show(c);
  }
  show(today); box.hidden = false;
}
const imgUrl = (c, size = "normal") => `https://cards.scryfall.io/${size}/front/${c.img[0]}/${c.img[1]}/${c.img}.jpg`;
const dt = iso => new Date(iso + "T12:00").toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
const pct = n => n.toLocaleString(locale, { maximumFractionDigits: 1 });
const MORE = `<a class="fg-more" href="https://pauperindex.com/#carta-dimenticata" target="_blank" rel="noopener">Rispolverane altre su Pauper Index →</a>`;
function facts(c, short = false) {
  return `<p>Giocata in ${c.decks} mazzi, dal ${esc(dt(c.from))} al ${esc(dt(c.to))}</p>
    ${c.peak ? `<p>Anno di massima diffusione: ${c.peak.year} (${esc(pct(c.peak.pct))}% dei mazzi)</p>` : ""}
    ${c.last ? `<p>Ultima apparizione: ${esc(dt(c.last.date))}</p>${short ? "" : `<p class="fg-ev">${c.last.uri && /^https:\/\//.test(c.last.uri)
      ? `<a href="${esc(c.last.uri)}" target="_blank" rel="noopener">${esc(c.last.event)}</a>` : esc(c.last.event)}</p>`}` : ""}`;
}
const DICE = `<svg class="c3-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>`;
export function cardHtml(c, other = false) {
  return `<h2>${other ? "Una carta dimenticata" : "La carta dimenticata di oggi"}</h2>
    <div class="card forgot">
      <button type="button" class="fg-card" aria-label="${esc(c.name)}: guardala da vicino"><img src="${imgUrl(c)}" alt="${esc(c.name)}" width="488" height="680" loading="lazy" decoding="async"></button>
      <div class="fg-info">
        <p class="fg-lead">Una carta che si giocava in Pauper e che da oltre un anno non compare in nessun mazzo.</p>
        <h3>${esc(c.name)}</h3>${c.setName ? `<p class="fg-set">${esc(c.setName)}${c.year ? `, ${esc(c.year)}` : ""}</p>` : ""}${facts(c)}
      </div>
      <div class="fg-btns"><button type="button" class="btn-alt fg-reroll">${DICE}Pescane un'altra</button>${other ? `<button type="button" class="link-btn fg-today">Torna a quella di oggi</button>` : ""}${MORE}</div>
    </div>`;
}
// The card big, floating: rotate it with a finger, "Gira" turns it over, a tap on it puts it back.
// With `banner` also the title and the facts.
export function floatCard(c, { banner = false, onClose } = {}) {
  const box = document.createElement("div");
  box.className = "lightbox fav-float fg-float" + (banner ? " fg-banner" : "");
  box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", banner ? "La carta dimenticata di oggi" : c.name);
  const gira = `<button type="button" class="btn-alt c3-gira">${FLIP_ICON}Gira</button>`;
  box.innerHTML = `${banner ? `<p class="fg-kicker">La carta dimenticata di oggi</p>` : ""}
    <div class="ff-hand fg-hand" data-n="1"><span class="ff-card front" style="--i:0;--d:0s">${faces(imgUrl(c, "large"), c.name)}</span></div>
    ${banner ? `<div class="fg-cap"><h2>${esc(c.name)}</h2>${c.setName ? `<p class="fg-set">${esc(c.setName)}${c.year ? `, ${esc(c.year)}` : ""}</p>` : ""}${facts(c, true)}
      <div class="fg-acts"><button type="button" class="btn-main fg-close">Chiudi</button>${gira}${MORE}</div></div>` : gira}
    <button type="button" class="lb-x fg-x" aria-label="Chiudi"><svg class="ico-x" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>`;
  const close = () => { box.classList.remove("on"); document.removeEventListener("keydown", k); document.documentElement.classList.remove("ping-open"); setTimeout(() => box.remove(), 250); onClose?.(); };
  const k = e => { if (e.key === "Escape") close(); };
  const c3 = enable3d(box.querySelector(".ff-card"));
  box.onclick = e => {
    if (e.target.closest(".c3-gira")) { c3.flip(); return; }
    if (c3.wasDrag()) return;   // the end of a rotation is not a tap
    if (e.target.closest(".fg-more, .fg-cap a")) { close(); return; }
    if (e.target.closest(".fg-cap") && !e.target.closest(".fg-close")) return;
    close();   // tap on the card again, outside, X or Chiudi: the card goes back
  };
  document.addEventListener("keydown", k);
  document.body.append(box); document.documentElement.classList.add("ping-open");
  requestAnimationFrame(() => { box.classList.add("on"); box.querySelector(".fg-close, .fg-x").focus({ preventScroll: true }); });
}
// Once a day per browser (localStorage lpr-forgot-day). Returns true when shown.
export async function forgottenBanner() {
  if (localStorage.getItem("lpr-forgot-day") === todayIso()) return false;
  const c = await loadForgotten(); if (!c) return false;
  // wait for the image, so the card never floats in empty
  await new Promise(res => { const im = new Image(); im.onload = im.onerror = res; im.src = imgUrl(c, "large"); setTimeout(res, 4000); });
  localStorage.setItem("lpr-forgot-day", todayIso());
  floatCard(c, { banner: true });
  return true;
}
