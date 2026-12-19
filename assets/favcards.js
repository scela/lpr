// "Carte preferite": the 3 favourite Magic cards of a player, with the printing they chose
// (like the favourite films on a Letterboxd profile). Stored in players.fav_cards, set with rpc set_my_fav_cards.
// Shown as a small hand of cards next to the name: hover (mouse) spreads and tilts them, a tap/click
// opens them big, floating in front of the page. Card search and printings come from Scryfall.
import { esc } from "./app.js?v=305";
import { faces, enable3d, FLIP_ICON } from "./card3d.js?v=305";
import { finishesOf, finishLabel, fxClass, foilVars, foilRest } from "./foil.js?v=305";

const API = "https://api.scryfall.com";
const imgOf = c => c.image_uris?.normal ?? c.card_faces?.[0]?.image_uris?.normal ?? null;
const smallOf = c => c.image_uris?.small ?? c.card_faces?.[0]?.image_uris?.small ?? imgOf(c);
const pack = (c, f) => ({ name: c.name, set: c.set, cn: c.collector_number, img: imgOf(c), ...(f ? { f } : {}) });

// el: an empty element next to the name; cards: saved list; save(list) => Promise (own profile only, else null).
export function favHand(el, cards, save) {
  let saved = (cards ?? []).filter(c => c?.img).slice(0, 3);
  el.classList.add("p-hand");

  const draw = () => {
    if (!saved.length && !save) { el.innerHTML = ""; el.hidden = true; return; }
    el.hidden = false;
    const list = saved.length ? saved : [null, null, null], n = list.length;
    el.innerHTML = `<button type="button" class="hand${saved.length ? "" : " empty"}" data-n="${n}" aria-label="${saved.length ? "Carte preferite" : "Scegli le tue carte preferite"}">
      ${list.map((c, i) => `<span class="h-card${fxClass(c?.f)}" style="--i:${i - (n - 1) / 2}">${c ? `<img src="${esc(c.img)}" alt="${esc(c.name)}" loading="lazy" draggable="false">` : "<i>+</i>"}</span>`).join("")}
    </button>`;
    const hand = el.querySelector(".hand");
    hand.onclick = () => saved.length ? float() : editor();
    // Mouse: each card tilts towards the pointer.
    hand.querySelectorAll(".h-card").forEach(c => {
      c.onpointermove = e => { if (e.pointerType !== "mouse") return; const r = c.getBoundingClientRect();
        c.style.setProperty("--rx", `${((e.clientY - r.top) / r.height - .5) * -18}deg`); c.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - .5) * 22}deg`);
        c.classList.add("live"); foilVars(c, (e.clientX - r.left) / r.width - .5, (e.clientY - r.top) / r.height - .5); };
      c.onpointerleave = () => { c.style.removeProperty("--rx"); c.style.removeProperty("--ry"); c.classList.remove("live"); foilRest(c); };
    });
  };

  // Big cards floating in front of the page. Tap a card to bring it forward; tap outside to close.
  function float() {
    const box = document.createElement("div");
    box.className = "lightbox fav-float"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Carte preferite");
    const n = saved.length;
    box.innerHTML = `<div class="ff-hand" data-n="${n}">${saved.map((c, i) => `<button type="button" class="ff-card" style="--i:${i - (n - 1) / 2};--d:${(i * .7).toFixed(1)}s" aria-label="${esc(c.name)}">${faces(c.img.replace("/normal/", "/large/"), c.name, fxClass(c.f))}</button>`).join("")}</div>
      <div class="ff-acts"><button type="button" class="btn-alt c3-gira" hidden>${FLIP_ICON}Gira</button>${save ? `<button type="button" class="btn-alt ff-edit">✎ Modifica</button>` : ""}</div>`;
    // One card brought forward can be rotated with a finger/the mouse and turned over with "Gira".
    const c3 = new Map([...box.querySelectorAll(".ff-card")].map(el => [el, enable3d(el, { active: () => el.classList.contains("front") })]));
    const gira = box.querySelector(".c3-gira");
    const close = () => { box.classList.remove("on"); document.removeEventListener("keydown", k); setTimeout(() => box.remove(), 250); };
    const k = e => { if (e.key === "Escape") close(); };
    box.onclick = e => {
      if (e.target.closest(".c3-gira")) { const f = box.querySelector(".ff-card.front"); if (f) c3.get(f).flip(); return; }
      const c = e.target.closest(".ff-card");
      if (c) {
        if (c3.get(c).wasDrag()) return;   // end of a rotation
        const was = c.classList.contains("front");
        box.querySelectorAll(".ff-card").forEach(x => { x.classList.remove("front"); c3.get(x).reset(); });
        if (!was) c.classList.add("front");
        gira.hidden = was;
        return;
      }
      if (e.target.closest(".ff-edit")) { close(); editor(); return; }
      close();
    };
    document.addEventListener("keydown", k);
    document.body.append(box); requestAnimationFrame(() => box.classList.add("on"));
  }

  // Choose / change the cards: search the name, then the printing.
  function editor() {
    let draft = [...saved], slot = Math.min(saved.length, 2);
    const box = document.createElement("div");
    box.className = "lightbox fav-ed-box"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Carte preferite");
    box.innerHTML = `<div class="fav-ed">
      <div class="fav-row"></div>
      <input type="search" class="fav-q" placeholder="Nome della carta (in inglese)" autocomplete="off" spellcheck="false" aria-label="Cerca una carta">
      <ul class="fav-names" role="listbox"></ul>
      <div class="fav-prints"></div>
      <p class="error fav-err"></p>
      <div class="fav-actions"><button type="button" class="btn-alt fav-cancel">Annulla</button><button type="button" class="btn-main fav-save">Salva</button></div></div>`;
    const ed = box.querySelector(".fav-ed"), row = ed.querySelector(".fav-row"), q = ed.querySelector(".fav-q"), names = ed.querySelector(".fav-names"),
      prints = ed.querySelector(".fav-prints"), err = ed.querySelector(".fav-err");
    const slots = () => {
      row.innerHTML = [0, 1, 2].map(i => { const c = draft[i], sel = i === slot ? " sel" : "";
        return c ? `<div class="fav-slot${sel}"><button type="button" class="fav-card${fxClass(c.f)}" data-i="${i}" aria-label="${esc(c.name)}"><img src="${esc(c.img)}" alt="${esc(c.name)}"></button>
            ${c.f ? `<span class="fav-fin">${esc(finishLabel(c.f))}</span>` : ""}
            <button type="button" class="fav-x" data-x="${i}" aria-label="Togli"><svg class="ico-x" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div>`
          : `<div class="fav-slot${sel}"><button type="button" class="fav-empty" data-i="${i}" aria-label="Scegli una carta">+</button></div>`; }).join("");
    };
    row.onclick = e => {
      const x = e.target.closest("[data-x]");
      if (x) { draft.splice(+x.dataset.x, 1); slot = Math.min(draft.length, 2); slots(); return; }
      const s = e.target.closest("[data-i]"); if (s) { slot = Math.min(+s.dataset.i, draft.length); slots(); q.focus(); }
    };
    let timer = 0, seq = 0;
    q.oninput = () => {
      clearTimeout(timer); prints.innerHTML = ""; err.textContent = "";
      const v = q.value.trim(); if (v.length < 2) { names.innerHTML = ""; return; }
      timer = setTimeout(async () => {
        const my = ++seq;
        try {
          // Every card ever printed, banned ones too: Scryfall's autocomplete leaves some out (e.g. cards with a
          // content warning like Invoke Prejudice), so a name search with include:extras is merged in.
          const words = v.split(/\s+/).map(w => `name:${JSON.stringify(w)}`).join(" ");
          const [ac, sr] = await Promise.all([
            fetch(`${API}/cards/autocomplete?q=${encodeURIComponent(v)}&include_extras=true`).then(r => r.json()).catch(() => ({})),
            fetch(`${API}/cards/search?q=${encodeURIComponent(`${words} include:extras`)}&unique=cards&order=name`).then(r => r.json()).catch(() => ({}))]);
          if (my !== seq) return;
          const found = [...new Set([...(ac.data ?? []), ...(sr.data ?? []).map(c => c.name)])]
            .sort((a, b) => (b.toLowerCase().startsWith(v.toLowerCase()) - a.toLowerCase().startsWith(v.toLowerCase())));
          names.innerHTML = found.slice(0, 10).map(n => `<li><button type="button" data-n="${esc(n)}">${esc(n)}</button></li>`).join("")
            || `<li class="muted">Nessuna carta trovata</li>`;
        } catch { err.textContent = "Ricerca non riuscita: controlla la connessione."; }
      }, 220);
    };
    names.onclick = async e => {
      const b = e.target.closest("[data-n]"); if (!b) return;
      const name = b.dataset.n; q.value = name; names.innerHTML = "";
      prints.innerHTML = `<p class="muted">Carico le versioni…</p>`;
      try {
        const all = []; let url = `${API}/cards/search?q=${encodeURIComponent(`!"${name}" include:extras`)}&unique=prints&order=released&dir=desc`;
        while (url && all.length < 300) { const r = await fetch(url).then(r => r.json()); all.push(...(r.data ?? [])); url = r.has_more ? r.next_page : null; }
        const ok = all.filter(imgOf);
        if (!ok.length) { prints.innerHTML = `<p class="muted">Scryfall non ha l'immagine di questa carta.</p>`; return; }
        const grid = () => {
          prints.innerHTML = `<div class="fav-grid">${ok.map((c, k) => { const fo = finishesOf(c).filter(x => x.f).length;
            return `<button type="button" data-k="${k}" title="${esc(c.set_name)}">
            <img src="${esc(smallOf(c))}" alt="" loading="lazy"><span>${esc(c.set.toUpperCase())} · ${esc((c.released_at ?? "").slice(0, 4))}${fo ? `<b class="fav-has" title="Esiste in foil">✦</b>` : ""}</span></button>`; }).join("")}</div>`;
        };
        const choose = (c, f) => { draft[slot] = pack(c, f); draft = draft.filter(Boolean); slot = Math.min(draft.length, 2); slots(); prints.innerHTML = ""; q.value = ""; };
        // A printing that exists in more finishes: pick normal / foil / surge foil… with a live preview.
        const finish = c => {
          const fins = finishesOf(c); let cur = fins[0].f;
          prints.innerHTML = `<div class="fav-fin-pick">
            <div class="ffp-card${fxClass(cur)}"><img src="${esc(imgOf(c))}" alt="${esc(c.name)}"></div>
            <div class="ffp-side"><p class="ffp-set">${esc(c.set_name)} · ${esc((c.released_at ?? "").slice(0, 4))}</p>
              <div class="chips ffp-chips" role="group" aria-label="Finitura">${fins.map(x => `<button type="button" class="chip" data-f="${esc(x.f)}" aria-pressed="${x.f === cur}">${esc(x.label)}</button>`).join("")}</div>
              <button type="button" class="btn-main ffp-ok">Scegli questa</button>
              <button type="button" class="link-btn ffp-back">← Altre versioni</button></div></div>`;
          const pc = prints.querySelector(".ffp-card");
          // Preview: drag a finger / move the mouse on it to see the foil catch the light (it tilts a little too).
          const move = e => { const r = pc.getBoundingClientRect(), cl = v => Math.max(-.5, Math.min(.5, v));
            const x = cl((e.clientX - r.left) / r.width - .5), y = cl((e.clientY - r.top) / r.height - .5);
            pc.classList.add("live"); foilVars(pc, x, y); pc.style.transform = `perspective(700px) rotateY(${x * 30}deg) rotateX(${-y * 30}deg)`; };
          const rest = () => { pc.classList.remove("live"); foilRest(pc); pc.style.transform = ""; };
          pc.onpointerdown = e => { try { pc.setPointerCapture(e.pointerId); } catch {} move(e); };
          pc.onpointermove = e => { if (e.pointerType === "mouse" || e.buttons) move(e); };
          pc.onpointerup = pc.onpointercancel = pc.onpointerleave = rest;
          prints.onclick = ev => {
            const b = ev.target.closest("[data-f]");
            if (b) { cur = b.dataset.f; pc.className = `ffp-card${fxClass(cur)}`; foilRest(pc); prints.querySelectorAll("[data-f]").forEach(x => x.setAttribute("aria-pressed", x === b)); return; }
            if (ev.target.closest(".ffp-ok")) choose(c, cur);
            else if (ev.target.closest(".ffp-back")) { grid(); prints.onclick = pick; }
          };
        };
        const pick = ev => {
          const p = ev.target.closest("[data-k]"); if (!p) return;
          const c = ok[+p.dataset.k];
          finishesOf(c).length > 1 ? finish(c) : choose(c, finishesOf(c)[0]?.f);
        };
        grid(); prints.onclick = pick;
      } catch { prints.innerHTML = ""; err.textContent = "Non riesco a caricare le versioni: riprova."; }
    };
    const close = () => { box.classList.remove("on"); document.removeEventListener("keydown", k); setTimeout(() => box.remove(), 200); };
    const k = e => { if (e.key === "Escape") close(); };
    box.onclick = e => { if (e.target === box || e.target.closest(".fav-cancel")) close(); };
    ed.querySelector(".fav-save").onclick = async ev => {
      ev.target.disabled = true;
      try { await save(draft); saved = draft; close(); draw(); }
      catch (x) { err.textContent = x.message; ev.target.disabled = false; }
    };
    document.addEventListener("keydown", k);
    slots(); document.body.append(box); requestAnimationFrame(() => box.classList.add("on"));
  }

  draw();
}
