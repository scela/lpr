// A Magic card that can be rotated with a finger or the mouse and turned over ("Gira").
// Used by the forgotten card (forgotten.js) and the favourite cards (favcards.js).
// Scryfall rules: the image itself is never filtered or covered; depth comes from the transform and the shadow.
import { esc } from "./app.js?v=280";

// Standard Magic card back on Scryfall; if it cannot load, a plain LPR back drawn in CSS is shown instead.
const STD_BACK = "https://backs.scryfall.io/large/0/a/0aeebaf5-8c7d-4636-9e82-8c27447861f7.jpg";

// front: image URL (cards.scryfall.io/.../front/...). The back face of double-faced cards is the same URL with /back/.
export function faces(front, name) {
  return `<span class="c3-tilt"><span class="c3-flip">
      <span class="c3-face c3-front"><img src="${esc(front)}" alt="${esc(name)}" draggable="false"></span>
      <span class="c3-face c3-back" data-front="${esc(front)}"><img alt="" draggable="false" hidden><i class="c3-plain" hidden></i></span>
    </span></span>`;
}
// Loads the back only when the card is turned the first time: the card's own back face, else the standard back.
function loadBack(card) {
  const b = card.querySelector(".c3-back"); if (!b || b.dataset.done) return; b.dataset.done = "1";
  const img = b.querySelector("img"), plain = b.querySelector(".c3-plain"), own = b.dataset.front.replace("/front/", "/back/");
  const tries = own !== b.dataset.front && /cards\.scryfall\.io/.test(own) ? [own, STD_BACK] : [STD_BACK];
  const next = () => { const u = tries.shift(); if (!u) { img.hidden = true; plain.hidden = false; return; } img.src = u; };
  img.onload = () => { img.hidden = false; plain.hidden = true; };
  img.onerror = next; next();
}
// card: the element that holds faces(). active(): rotation only while true (e.g. the card brought forward).
// Returns { flip(), reset(), wasDrag() } — wasDrag() is true once right after a rotation, so that the
// following click is not taken as a tap.
export function enable3d(card, { active = () => true, max = 28 } = {}) {
  const tilt = card.querySelector(".c3-tilt"), flipEl = card.querySelector(".c3-flip");
  let down = null, dragged = false;
  const turn = e => {
    const r = card.getBoundingClientRect(), cl = v => Math.max(-.5, Math.min(.5, v));
    const x = cl((e.clientX - r.left) / r.width - .5), y = cl((e.clientY - r.top) / r.height - .5);
    tilt.style.transform = `rotateY(${(x * 2 * max).toFixed(1)}deg) rotateX(${(-y * 2 * max).toFixed(1)}deg)`;
  };
  const flat = () => { tilt.classList.remove("live"); tilt.style.transform = ""; };
  card.addEventListener("pointerdown", e => { if (!active()) return; down = [e.clientX, e.clientY]; dragged = false;
    try { card.setPointerCapture(e.pointerId); } catch {} tilt.classList.add("live"); turn(e); });
  card.addEventListener("pointermove", e => {
    if (!active()) return;
    if (down) { if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) dragged = true; turn(e); }
    else if (e.pointerType === "mouse") { tilt.classList.add("live"); turn(e); }
  });
  card.addEventListener("pointerup", () => { down = null; flat(); });
  card.addEventListener("pointercancel", () => { down = null; dragged = false; flat(); });
  card.addEventListener("pointerleave", e => { if (!down && e.pointerType === "mouse") flat(); });
  return {
    flip() { loadBack(card); flipEl.classList.toggle("turned"); return flipEl.classList.contains("turned"); },
    reset() { flipEl.classList.remove("turned"); flat(); },
    wasDrag() { const d = dragged; dragged = false; return d; },
  };
}
export const FLIP_ICON = `<svg class="c3-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20v-4.7h4.7"/></svg>`;
