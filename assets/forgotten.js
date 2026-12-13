// "La carta dimenticata di oggi" (data/forgotten.json, picked daily from Pauper Index by scripts/forgotten-card.mjs).
// cardHtml: the home section; floatCard: the card big and floating in front of the page (tap = close);
// forgottenBanner: the same floating card once a day per browser, before any pinned post.
import { esc, locale, todayIso } from "./app.js?v=268";

let cache = null;
export function loadForgotten() {
  cache ??= fetch("data/forgotten.json?d=" + todayIso()).then(r => r.ok ? r.json() : null).then(f => {
    const c = f?.days?.[todayIso()];
    return c?.img && /^[0-9a-f-]{36}$/.test(c.img) ? c : null;
  }).catch(() => null);
  return cache;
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
export function cardHtml(c) {
  return `<h2>La carta dimenticata di oggi</h2>
    <div class="card forgot">
      <button type="button" class="fg-card" aria-label="${esc(c.name)}: guardala da vicino"><img src="${imgUrl(c)}" alt="${esc(c.name)}" width="488" height="680" loading="lazy" decoding="async"></button>
      <div class="fg-info">
        <p class="fg-lead">Una carta che si giocava in Pauper e che da oltre un anno non compare in nessun mazzo.</p>
        <h3>${esc(c.name)}</h3>${c.setName ? `<p class="fg-set">${esc(c.setName)}${c.year ? `, ${esc(c.year)}` : ""}</p>` : ""}${facts(c)}${MORE}
      </div>
    </div>`;
}
// The card big, floating (same motion as the favourite cards); with `banner` also the title and the facts.
export function floatCard(c, { banner = false, onClose } = {}) {
  const box = document.createElement("div");
  box.className = "lightbox fav-float fg-float" + (banner ? " fg-banner" : "");
  box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", banner ? "La carta dimenticata di oggi" : c.name);
  box.innerHTML = `${banner ? `<p class="fg-kicker">La carta dimenticata di oggi</p>` : ""}
    <div class="ff-hand fg-hand" data-n="1"><span class="ff-card front" style="--i:0;--d:0s"><span class="fg-tilt"><span class="ff-in"><img src="${imgUrl(c, "large")}" alt="${esc(c.name)}" draggable="false"></span></span></span></div>
    ${banner ? `<div class="fg-cap"><h2>${esc(c.name)}</h2>${c.setName ? `<p class="fg-set">${esc(c.setName)}${c.year ? `, ${esc(c.year)}` : ""}</p>` : ""}${facts(c, true)}<div class="fg-acts"><button type="button" class="btn-main fg-close">Chiudi</button>${MORE}</div></div>` : ""}
    <button type="button" class="lb-x fg-x" aria-label="Chiudi"><svg class="ico-x" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>`;
  const close = () => { box.classList.remove("on"); document.removeEventListener("keydown", k); document.documentElement.classList.remove("ping-open"); setTimeout(() => box.remove(), 250); onClose?.(); };
  const k = e => { if (e.key === "Escape") close(); };
  box.onclick = e => {
    if (dragged) { dragged = false; return; }   // the end of a rotation is not a tap
    if (e.target.closest(".fg-more, .fg-cap a")) { close(); return; }
    if (e.target.closest(".fg-cap") && !e.target.closest(".fg-close")) return;
    close();   // tap on the card again, outside, X or Chiudi: the card goes back
  };
  // Rotate the card with a finger (or the mouse): it follows the pointer up to MAX degrees, flat again on release.
  const card = box.querySelector(".ff-card"), tilt = box.querySelector(".fg-tilt"), MAX = 28;
  let down = null, dragged = false;
  const turn = e => {
    const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    const cl = v => Math.max(-.5, Math.min(.5, v));
    tilt.style.transform = `rotateY(${(cl(x) * 2 * MAX).toFixed(1)}deg) rotateX(${(-cl(y) * 2 * MAX).toFixed(1)}deg)`;
  };
  const flat = () => { tilt.classList.remove("live"); tilt.style.transform = ""; };
  card.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; card.setPointerCapture(e.pointerId); tilt.classList.add("live"); turn(e); });
  card.addEventListener("pointermove", e => {
    if (down) { if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) dragged = true; turn(e); }
    else if (e.pointerType === "mouse") { tilt.classList.add("live"); turn(e); }
  });
  card.addEventListener("pointerup", () => { down = null; flat(); });
  card.addEventListener("pointercancel", () => { down = null; dragged = false; flat(); });
  card.addEventListener("pointerleave", e => { if (!down && e.pointerType === "mouse") flat(); });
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
