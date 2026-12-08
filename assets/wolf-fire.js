// The big wolf on the home page breathes fire: many sinuous flame tongues in the
// logo's flat burgundy, leaving the mouth, curling, breaking into smaller pieces and dissolving.
const COLOR = "#740519";           // same flat colour as the logo
const MOUTH = { x: 0.075, y: 0.275 }; // mouth position inside logo.png (fractions)

export function wolfFire(wrap) {
  const img = wrap.querySelector("img");
  const cv = document.createElement("canvas");
  cv.className = "wolf-fire"; cv.setAttribute("aria-hidden", "true");
  wrap.append(cv);
  const ctx = cv.getContext("2d");
  const W = 340, H = 170;            // canvas size in CSS px; the mouth sits at its right-middle
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr; ctx.scale(dpr, dpr);
  const place = () => {
    const w = img.clientWidth;
    cv.style.left = `${w * MOUTH.x - W + 2}px`;
    cv.style.top = `${img.clientHeight * MOUTH.y - H / 2}px`;
  };
  place(); addEventListener("resize", place);

  const parts = [];
  let firing = false, raf = 0, last = 0;
  const ox = W - 2, oy = H / 2;

  const spawn = (x, y, vx, vy, size, gen) => parts.push({
    x, y, vx, vy, size, gen, age: 0,
    life: (gen ? 0.35 : 0.6) + Math.random() * 0.35,
    phase: Math.random() * 6.28, freq: 9 + Math.random() * 7,
    curl: (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.5), split: false,
  });

  // One flame tongue: round base behind, a sinuous pointed tip ahead that curls.
  function tongue(p, k) {
    const L = p.size * (2.6 + 0.9 * Math.sin(p.phase + p.age * p.freq * 0.5)) * k;
    const R = p.size * 0.3 * k;
    const c = p.curl * L * (0.35 + 0.45 * Math.sin(p.phase + p.age * p.freq));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.vy, p.vx) + 0.25 * Math.sin(p.phase + p.age * p.freq));
    ctx.beginPath();
    ctx.moveTo(0, -R);
    ctx.bezierCurveTo(L * 0.35, -R * 1.2 - c * 0.35, L * 0.7, -R * 0.1 + c * 0.9, L, c);
    ctx.bezierCurveTo(L * 0.66, R * 0.5 + c * 0.6, L * 0.3, R * 1.15 - c * 0.3, 0, R);
    ctx.arc(0, 0, R, Math.PI / 2, -Math.PI / 2);
    ctx.fill();
    ctx.restore();
  }

  function frame(t) {
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    if (firing) for (let i = 0; i < 2; i++) {
      const a = Math.PI + (Math.random() - 0.62) * 0.55;  // leftwards, a little upwards
      const sp = 150 + Math.random() * 120;
      spawn(ox - Math.random() * 4, oy + (Math.random() - 0.5) * 5, Math.cos(a) * sp, Math.sin(a) * sp, 6 + Math.random() * 6, 0);
    }
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = COLOR;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.age += dt;
      const f = p.age / p.life;
      if (f >= 1) { parts.splice(i, 1); continue; }
      // Heat makes the pieces rise and slow down; they sway while they travel.
      p.vx *= 1 - 1.6 * dt; p.vy = p.vy * (1 - 1.6 * dt) - 60 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt + Math.sin(p.phase + p.age * p.freq) * 18 * dt;
      // Halfway, a big tongue breaks into two smaller curling pieces.
      if (!p.gen && !p.split && f > 0.45) {
        p.split = true;
        for (const s of [-1, 1]) spawn(p.x, p.y, p.vx * 0.8 + s * 25, p.vy + s * 30 - 20, p.size * 0.55, 1);
      }
      // Grow out of the mouth, then shrink and fade away (dissolve).
      const k = f < 0.15 ? 0.4 + 4 * f : 1 - 0.75 * ((f - 0.15) / 0.85);
      ctx.globalAlpha = f < 0.6 ? 1 : 1 - (f - 0.6) / 0.4;
      tongue(p, k);
    }
    ctx.globalAlpha = 1;
    if (firing || parts.length) raf = requestAnimationFrame(frame);
    else { raf = 0; last = 0; }
  }
  const start = () => { firing = true; if (!raf) raf = requestAnimationFrame(frame); };
  const stop = () => { firing = false; };
  if (matchMedia("(hover: hover)").matches) {
    img.addEventListener("mouseenter", start);
    img.addEventListener("mouseleave", stop);
  }
  // Touch screens: a tap breathes fire for a moment.
  wrap.addEventListener("click", () => { start(); setTimeout(stop, 1300); });
}
