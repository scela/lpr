// Crop dialog shown before an image is uploaded: drag to move, slider / wheel / two fingers to zoom.
// Resolves with the source rectangle { sx, sy, sw, sh } (in image pixels) or rejects when cancelled.
// round: show a circular guide (player photos are shown in circles).
export function chooseCrop(img, width, height, { round = false } = {}) {
  return new Promise((resolve, reject) => {
    const iw = img.width, ih = img.height;
    const box = document.createElement("div");
    box.className = "lightbox crop-box"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Ritaglia la foto");
    box.innerHTML = `<figure class="crop">
      <figcaption>Ritaglia la foto</figcaption>
      <div class="crop-stage${round ? " round" : ""}"><canvas></canvas><i aria-hidden="true"></i></div>
      <p class="crop-hint">Trascina per spostare, usa il cursore o due dita per ingrandire.</p>
      <label class="crop-zoom"><span aria-hidden="true">−</span><input type="range" min="0" max="1000" value="0" aria-label="Zoom"><span aria-hidden="true">+</span></label>
      <div class="crop-actions"><button type="button" class="btn-alt" data-no>Annulla</button><button type="button" class="btn-main" data-ok>Usa questa foto</button></div>
    </figure>`;
    const stage = box.querySelector(".crop-stage"), cv = box.querySelector("canvas"), range = box.querySelector("input");
    // Stage size on screen, same proportions as the final image.
    const sw = Math.min(window.innerWidth - 64, 340), sh = sw * height / width;
    stage.style.width = sw + "px"; stage.style.height = sh + "px";
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(sw * dpr); cv.height = Math.round(sh * dpr);
    const ctx = cv.getContext("2d");
    const minS = Math.max(sw / iw, sh / ih), maxS = minS * 5;
    let s = minS, x = (sw - iw * s) / 2, y = (sh - ih * s) / 2;   // image top-left in stage pixels
    const clamp = () => {
      s = Math.min(maxS, Math.max(minS, s));
      x = Math.min(0, Math.max(sw - iw * s, x)); y = Math.min(0, Math.max(sh - ih * s, y));
    };
    const draw = () => {
      clamp();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, sw, sh);
      ctx.imageSmoothingQuality = "high"; ctx.drawImage(img, x, y, iw * s, ih * s);
      range.value = Math.round(Math.log(s / minS) / Math.log(maxS / minS) * 1000);
    };
    // Zoom keeping the point (cx, cy) of the stage still.
    const zoomTo = (ns, cx = sw / 2, cy = sh / 2) => {
      ns = Math.min(maxS, Math.max(minS, ns));
      x = cx - (cx - x) * ns / s; y = cy - (cy - y) * ns / s; s = ns; draw();
    };
    range.oninput = () => zoomTo(minS * Math.pow(maxS / minS, range.value / 1000));
    stage.addEventListener("wheel", e => { e.preventDefault(); const r = stage.getBoundingClientRect(); zoomTo(s * Math.exp(-e.deltaY / 400), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    const pts = new Map(); let last = null;
    const state = () => {
      const p = [...pts.values()], r = stage.getBoundingClientRect();
      if (p.length === 1) return { cx: p[0].x - r.left, cy: p[0].y - r.top, d: 0 };
      return { cx: (p[0].x + p[1].x) / 2 - r.left, cy: (p[0].y + p[1].y) / 2 - r.top, d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) };
    };
    stage.onpointerdown = e => { stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); last = state(); };
    stage.onpointermove = e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const now = state();
      if (last && pts.size > 1 && last.d && now.d) zoomTo(s * now.d / last.d, now.cx, now.cy);
      if (last) { x += now.cx - last.cx; y += now.cy - last.cy; draw(); }
      last = now;
    };
    const up = e => { pts.delete(e.pointerId); last = pts.size ? state() : null; };
    stage.onpointerup = up; stage.onpointercancel = up;
    const close = () => { box.classList.remove("on"); document.removeEventListener("keydown", key); setTimeout(() => box.remove(), 200); };
    const cancel = () => { close(); const err = new Error("Foto non cambiata."); err.name = "AbortError"; reject(err); };
    const key = e => { if (e.key === "Escape") cancel(); };
    box.onclick = e => { if (e.target === box) cancel(); };
    box.querySelector("[data-no]").onclick = cancel;
    box.querySelector("[data-ok]").onclick = () => { close(); resolve({ sx: -x / s, sy: -y / s, sw: sw / s, sh: sh / s }); };
    document.addEventListener("keydown", key);
    document.body.append(box); draw();
    requestAnimationFrame(() => box.classList.add("on"));
    box.querySelector("[data-ok]").focus();
  });
}
