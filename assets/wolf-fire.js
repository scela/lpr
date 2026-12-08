// The big wolf (home page and entry screen) breathes fire: many flickering flames in the
// logo's flat burgundy, leaving the mouth, curling, breaking into smaller pieces and dissolving.
const COLOR = "#740519";           // same flat colour as the logo
const MOUTH = { x: 0.075, y: 0.275 }; // mouth position inside logo.png (fractions)
// Head raised (rotated around the neck) so that the mouth slit becomes horizontal.
// The logo is split in two clean layers by scripts/split-wolf.py: wolf-body.png keeps a
// piece of neck under the head, so nothing opens up when wolf-head.png turns.
const RAISE = 14;                                  // degrees
const PIVOT = { x: 118 / 480, y: 95 / 480 };       // neck, in logo.png fractions
const mouthUp = (() => {
  const a = RAISE * Math.PI / 180, dx = MOUTH.x - PIVOT.x, dy = MOUTH.y - PIVOT.y;
  return { x: PIVOT.x + dx * Math.cos(a) - dy * Math.sin(a), y: PIVOT.y + dx * Math.sin(a) + dy * Math.cos(a) };
})();

export function wolfFire(wrap) {
  const img = wrap.querySelector("img");
  const cv = document.createElement("canvas");
  cv.className = "wolf-fire"; cv.setAttribute("aria-hidden", "true");
  wrap.append(cv);
  const ctx = cv.getContext("2d");
  const W = 360, H = 190, EXT = 28;  // canvas size in CSS px; the mouth sits EXT px from its right edge,
                                     // so flames starting inside the mouth are never cut by the border
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr; cv.style.width = `${W}px`; cv.style.height = `${H}px`; ctx.scale(dpr, dpr);
  const parts = [];
  let firing = false, raf = 0, last = 0;
  const ox = W - EXT, oy = H / 2;
  // Body + head layers exactly on top of the logo; at rest they rebuild it pixel for pixel.
  const layer = (src, cls) => { const l = new Image(); l.src = src; l.alt = ""; l.className = cls; l.setAttribute("aria-hidden", "true"); img.after(l); return l; };
  const head = layer("assets/img/wolf-head.png", "wolf-layer wolf-head");
  layer("assets/img/wolf-body.png", "wolf-layer");
  head.style.transformOrigin = `${PIVOT.x * 100}% ${PIVOT.y * 100}%`;
  Promise.all([...wrap.querySelectorAll(".wolf-layer")].map(l => l.decode())).then(() => img.style.opacity = 0).catch(() => {});
  let raised = false;
  // Flames already in the air stay where they are: when the head goes down the canvas keeps its
  // place until the last flame has faded, and only then moves back to the lowered mouth.
  const raise = up => { raised = up; if (up || !parts.length) place(); head.style.transform = up ? `rotate(${RAISE}deg)` : ""; };
  const place = () => {
    const w = img.clientWidth, m = raised ? mouthUp : MOUTH;
    cv.style.left = `${w * m.x - ox}px`;
    cv.style.top = `${img.clientHeight * m.y - oy}px`;
    cv.style.transform = `scale(${w / 150})`; cv.style.transformOrigin = `${ox}px ${oy}px`;
  };
  place(); addEventListener("resize", place);


  const spawn = (x, y, vx, vy, size, gen) => parts.push({
    x, y, vx, vy, size, gen, age: 0,
    life: (gen ? 0.35 : 0.55) + Math.random() * 0.35,
    phase: Math.random() * 6.28, freq: 10 + Math.random() * 8,
    flip: Math.random() < 0.5 ? -1 : 1, split: false,
  });

  // One flame tongue, pointing where it travels: wide rounded base towards the mouth,
  // a flickering main tip ahead and a second, shorter tip on one side (forked, not a leaf).
  function flame(p, k) {
    const t = p.phase + p.age * p.freq;
    const R = p.size * 0.5 * k;
    const L = p.size * (2.4 + 0.5 * Math.sin(t * 0.8)) * k;
    const a = Math.sin(t) * R * 0.6, b = Math.cos(t * 1.3) * R * 0.5;   // tips flicker
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.vy, p.vx));
    ctx.scale(1, p.flip);
    ctx.beginPath();
    ctx.moveTo(0, R);
    ctx.bezierCurveTo(L * 0.4, R * 1.05, L * 0.72, R * 0.45 + a * 0.5, L, a);                 // to the main tip
    ctx.bezierCurveTo(L * 0.8, -R * 0.05 + a * 0.4, L * 0.62, -R * 0.2, L * 0.52, -R * 0.3);    // back into the fork
    ctx.bezierCurveTo(L * 0.6, -R * 0.6, L * 0.7, -R * 1.0 + b * 0.5, L * 0.74, -R * 1.25 + b); // second tip
    ctx.bezierCurveTo(L * 0.5, -R * 1.15, L * 0.28, -R * 1.05, 0, -R);
    ctx.arc(0, 0, R, -Math.PI / 2, Math.PI / 2, true);                                         // round base
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function frame(t) {
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    // A cone out of the mouth: leftwards, opening about +/-15 degrees.
    if (firing) for (let i = 0, n = Math.max(1, Math.round(dt * 144)); i < n; i++) {
      const ang = Math.PI + (Math.random() - 0.5) * 0.52;
      const sp = 170 + Math.random() * 110;
      // Born at random moments within this frame: after this frame's step each one has
      // travelled only its own share, so the jet stays attached to the mouth even on slow frames.
      const vx = Math.cos(ang) * sp, vy = Math.sin(ang) * sp, back = Math.random() * dt;
      spawn(ox - 6 - vx * back, oy + (Math.random() - 0.5) * 3 - vy * back, vx, vy, 5 + Math.random() * 4, 0);
    }
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = COLOR;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.age += dt;
      const f = p.age / p.life;
      if (f >= 1) { parts.splice(i, 1); continue; }
      // They slow down and heat lifts them, so the far end of the cone curls upwards.
      p.vx *= 1 - 1.5 * dt; p.vy = p.vy * (1 - 1.5 * dt) - 75 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      // Late in life a tongue breaks into two smaller ones that drift apart.
      if (!p.gen && !p.split && f > 0.55) {
        p.split = true;
        for (const s of [-1, 1]) spawn(p.x, p.y, p.vx * 0.85, p.vy + s * 35 - 15, p.size * 0.6, 1);
      }
      // Small at the mouth, growing as they travel (the cone widens), then shrinking and fading.
      const k = f < 0.6 ? 0.6 + 1.25 * f : 1.35 - 1.6 * (f - 0.6);
      ctx.globalAlpha = f < 0.55 ? 1 : 1 - (f - 0.55) / 0.45;
      flame(p, k);
    }
    ctx.globalAlpha = 1;
    if (firing || parts.length) raf = requestAnimationFrame(frame);
    else { raf = 0; last = 0; if (!raised) place(); }
  }
  // Raise the head first, then breathe fire; lower it when the fire stops.
  let fireT = 0;
  const start = () => { raise(true); clearTimeout(fireT); fireT = setTimeout(() => { firing = true; if (!raf) raf = requestAnimationFrame(frame); }, 160); };
  const stop = () => { clearTimeout(fireT); firing = false; raise(false); };
  if (matchMedia("(hover: hover)").matches) {
    wrap.addEventListener("mouseenter", start);
    wrap.addEventListener("mouseleave", stop);
  }
  // Touch screens: a tap breathes fire for a moment.
  wrap.addEventListener("click", () => { start(); setTimeout(stop, 1300); });
}
