// Foil finishes for real cards (favourite cards): which finishes a Scryfall printing exists in, their Italian/English
// names, and the CSS class that simulates them (a light, translucent sheen over the image: see ".fx" in style.css;
// the artist line and copyright stay readable).

// Scryfall promo_types that are a special foil treatment of the foil finish -> label.
const SPECIAL = {
  surgefoil: "Surge foil", galaxyfoil: "Galaxy foil", confettifoil: "Confetti foil", halofoil: "Halo foil",
  rainbowfoil: "Rainbow foil", doublerainbow: "Double rainbow foil", ripplefoil: "Ripple foil", fracturefoil: "Fracture foil",
  textured: "Textured foil", oilslick: "Oil slick foil", manafoil: "Mana foil", raisedfoil: "Raised foil",
  stepandcompleat: "Step-and-Compleat foil", neonink: "Neon ink foil", gilded: "Gilded foil", silverfoil: "Silver foil",
  firstplacefoil: "First place foil", dragonscalefoil: "Dragonscale foil", singularityfoil: "Singularity foil",
  cosmicfoil: "Cosmic foil", chocobotrackfoil: "Chocobo track foil", invisibleink: "Invisible ink foil", embossed: "Embossed foil",
  ampersand: "Ampersand foil"
};
// Which simulation each finish uses.
const FX = {
  foil: "foil", etched: "etched", glossy: "glossy", surgefoil: "surge", galaxyfoil: "galaxy", cosmicfoil: "galaxy", singularityfoil: "galaxy",
  confettifoil: "confetti", halofoil: "halo", rainbowfoil: "rainbow", doublerainbow: "rainbow", ripplefoil: "ripple",
  fracturefoil: "fracture", textured: "textured", oilslick: "oilslick", gilded: "gilded", silverfoil: "etched", neonink: "surge",
  stepandcompleat: "oilslick", raisedfoil: "textured", embossed: "textured", dragonscalefoil: "fracture",
};

// Finishes of one Scryfall printing: [{ f, label }], "nonfoil" first. f is stored with the card.
export function finishesOf(c) {
  const out = [], fin = c.finishes ?? ["nonfoil"], promo = c.promo_types ?? [];
  if (fin.includes("nonfoil")) out.push({ f: "", label: "Normale" });
  if (fin.includes("foil")) {
    const sp = promo.find(p => SPECIAL[p]) ?? promo.find(p => /foil$/.test(p));
    out.push(sp ? { f: sp, label: SPECIAL[sp] ?? sp.replace(/foil$/, " foil").replace(/^./, x => x.toUpperCase()) } : { f: "foil", label: "Foil" });
  }
  if (fin.includes("etched")) out.push({ f: "etched", label: "Etched foil" });
  if (fin.includes("glossy")) out.push({ f: "glossy", label: "Glossy" });
  return out;
}
export const finishLabel = f => !f ? "" : f === "foil" ? "Foil" : f === "etched" ? "Etched foil" : f === "glossy" ? "Glossy"
  : SPECIAL[f] ?? f.replace(/foil$/, " foil").replace(/^./, x => x.toUpperCase());
// CSS classes for an element that holds the card image (needs position:relative + overflow:hidden).
export const fxClass = f => f ? ` fx fx-${FX[f] ?? "foil"}` : "";

// Light on a foil while the card is moved: x, y = pointer position on the card, -0.5..0.5 (0 = centre).
// The colour bands slide the other way and faster than the pointer; the light spot follows it; --hyp grows with tilt.
export function foilVars(el, x, y) {
  const p = v => `${v.toFixed(1)}%`;
  el.style.setProperty("--bx", p(50 - x * 140)); el.style.setProperty("--by", p(50 - y * 140));
  el.style.setProperty("--gx", p(50 + x * 100)); el.style.setProperty("--gy", p(50 + y * 100));
  el.style.setProperty("--hyp", Math.min(1, Math.hypot(x, y) * 1.6).toFixed(2));
}
export function foilRest(el) { ["--bx", "--by", "--gx", "--gy", "--hyp"].forEach(k => el.style.removeProperty(k)); }
