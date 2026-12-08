// The big wolf (home page and entry screen) breathes fire: many flickering flames in the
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
    cv.style.transform = `scale(${w / 150})`; cv.style.transformOrigin = "right center";
  };
  place(); addEventListener("resize", place);

  const parts = [];
  let firing = false, raf = 0, last = 0;
  const ox = W - 2, oy = H / 2;

  const spawn = (x, y, vx, vy, size, gen) => parts.push({
    x, y, vx, vy, size, gen, age: 0,
    life: (gen ? 0.35 : 0.6) + Math.random() * 0.35,
    phase: Math.random() * 6.28, freq: 9 + Math.random() * 7,
    side: Math.random() < 0.5 ? -1 : 1, split: false,
  });

  // One flame: a round base and a flickering pointed tip that always licks upwards and
  // trails behind the motion (like fire blown out of the mouth), with a smaller side tongue.
  function flame(p, k) {
    const t = p.phase + p.age * p.freq;
    const R = p.size * 0.42 * k;
    const L = p.size * (2.6 + 0.6 * Math.sin(t * 0.7)) * k;  // height, flickering
    const sw = Math.sin(t) * R * 0.9;                         // tip sway
    const ux = -p.vx * 0.35, uy = -p.vy * 0.35 - 140;        // up + backwards
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2);
    const s = p.side;                                         // which side the small tongue is on
    ctx.beginPath();
    ctx.moveTo(-R * s, 0);
    // side with the small tongue: up to a secondary tip, back in, then to the main tip
    ctx.bezierCurveTo(-R * 1.15 * s, -L * 0.25, -R * 1.05 * s + sw * 0.3, -L * 0.42, -R * 0.95 * s + sw * 0.5, -L * 0.62);
    ctx.bezierCurveTo(-R * 0.55 * s + sw * 0.4, -L * 0.48, -R * 0.25 * s + sw * 0.5, -L * 0.5, -R * 0.15 * s + sw * 0.7, -L * 0.6);
    ctx.bezierCurveTo(-R * 0.1 * s + sw * 0.8, -L * 0.78, sw * 0.6 - R * 0.2 * s, -L * 0.9, sw, -L);
    // other side: a smooth S back down to the base
    ctx.bezierCurveTo(R * 0.35 * s + sw * 0.5, -L * 0.72, R * 1.2 * s + sw * 0.2, -L * 0.45, R * 1.0 * s, -L * 0.18);
    ctx.lineTo(R * s, 0);
    ctx.arc(0, 0, R, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI : 0, s < 0);   // round base
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function frame(t) {
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    if (firing) for (let i = 0; i < 2; i++) {
      const a = Math.PI + (Math.random() - 0.62) * 0.55;  // leftwards, a little upwards
      const sp = 150 + Math.random() * 120;
      spawn(ox - Math.random() * 4, oy + (Math.random() - 0.5) * 5, Math.cos(a) * sp, Math.sin(a) * sp, 8 + Math.random() * 7, 0);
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
      flame(p, k);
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
