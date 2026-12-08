// Store theming: takes the main colour of a store logo and recolours the page with it.
const toHsl = (r, g, b) => {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
};

// Most common "real" colour of the image: ignores transparent, near-white, near-black and grey pixels.
export async function mainColor(url) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = url;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = c.height = 48;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, 48, 48);
  const px = ctx.getImageData(0, 0, 48, 48).data;
  const buckets = new Map();
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 200) continue;
    const [h, s, l] = toHsl(px[i], px[i + 1], px[i + 2]);
    if (s < 0.25 || l < 0.12 || l > 0.9) continue;
    const key = Math.round(h / 15) % 24;
    const b = buckets.get(key) ?? { n: 0, h: 0, s: 0 };
    b.n += 1; b.h += h; b.s += s; buckets.set(key, b);
  }
  const sorted = [...buckets.values()].sort((a, b) => b.n - a.n).map(b => ({ n: b.n, h: b.h / b.n, s: b.s / b.n }));
  const best = sorted[0];
  if (!best || best.n < 20) return null; // logo is black/white/grey: keep the LPR colours
  // Second colour of the logo, if it has one clearly different from the main one.
  const dist = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  const second = sorted.find(b => dist(b.h, best.h) >= 50 && b.n >= Math.max(8, best.n * 0.08));
  return { h: Math.round(best.h), s: Math.min(0.85, best.s), h2: second ? Math.round(second.h) : null };
}

// Recolours the page (header, accents, highlight panels, background tint) with the store colour.
export function applyTheme({ h, s, h2 = null }) {
  const sp = Math.round(s * 100), c = Math.min(sp, 75);
  const vars = {
    "--red": `hsl(${h} ${c}% 28%)`, "--red-dark": `hsl(${h} ${c}% 18%)`, "--gold-light": `hsl(${h} ${c}% 28%)`,
    "--gold": `hsl(${h} ${Math.round(c * 0.8)}% 38%)`,
    // Third colour: the logo's own second colour when it has one, else the near-complementary
    // hue (main + 165°, as burgundy -> verdigris on the LPR theme). Always deep and muted,
    // so it reads well on the light cards and never fights with the main colour.
    "--green": `hsl(${h2 ?? (h + 165) % 360} ${h2 == null ? "32% 27%" : "55% 32%"})`,
    "--bg": `hsl(${h} 26% 75%)`, "--card": `hsl(${h} 32% 88%)`, "--card-2": `hsl(${h} 26% 83%)`, "--line": `hsl(${h} 20% 64%)`,
  };
  for (const [k, v] of Object.entries(vars)) document.documentElement.style.setProperty(k, v);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", `hsl(${h} ${c}% 28%)`);
}
