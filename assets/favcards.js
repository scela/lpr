// "Carte preferite": the 3 favourite Magic cards of a player, with the printing they chose
// (like the favourite films on a Letterboxd profile). Stored in players.fav_cards, set with rpc set_my_fav_cards.
// Card search and printings come from Scryfall, straight from the browser.
import { esc } from "./app.js?v=217";

const API = "https://api.scryfall.com";
const imgOf = c => c.image_uris?.normal ?? c.card_faces?.[0]?.image_uris?.normal ?? null;
const smallOf = c => c.image_uris?.small ?? c.card_faces?.[0]?.image_uris?.small ?? imgOf(c);
const pack = c => ({ name: c.name, set: c.set, cn: c.collector_number, img: imgOf(c) });

// el: the container; cards: saved list; save(list) => Promise (own profile only, else null).
export function favCards(el, cards, save) {
  let saved = (cards ?? []).filter(c => c?.img).slice(0, 3);
  if (!saved.length && !save) { el.remove(); return; }
  let draft = null, slot = 0;   // draft: list being edited; slot: the slot the search fills

  const cardHtml = (c, i, edit) => c
    ? `<div class="fav-slot${edit && i === slot ? " sel" : ""}" data-i="${i}">
        <button type="button" class="fav-card" data-i="${i}" aria-label="${esc(c.name)}"><img src="${esc(c.img)}" alt="${esc(c.name)}" loading="lazy"></button>
        ${edit ? `<button type="button" class="fav-x" data-x="${i}" aria-label="Togli ${esc(c.name)}">✕</button>` : ""}</div>`
    : `<div class="fav-slot${edit && i === slot ? " sel" : ""}" data-i="${i}"><button type="button" class="fav-empty" data-i="${i}" aria-label="Scegli una carta">${save ? "+" : ""}</button></div>`;

  const draw = () => {
    const edit = !!draft, list = draft ?? saved;
    el.innerHTML = `<div class="fav-head"><span class="ct-title">Carte preferite</span>
        ${save && !edit ? `<button type="button" class="btn-alt fav-edit">${saved.length ? "Modifica" : "Scegli le tue carte"}</button>` : ""}</div>
      <div class="fav-row">${[0, 1, 2].map(i => cardHtml(list[i], i, edit)).join("")}</div>
      ${edit ? `<div class="fav-pick">
          <p class="muted fav-which">Carta ${slot + 1} di 3: cerca il nome, poi scegli la versione.</p>
          <input type="search" class="fav-q" placeholder="Nome della carta (in inglese)" autocomplete="off" spellcheck="false" aria-label="Cerca una carta">
          <ul class="fav-names" role="listbox"></ul>
          <div class="fav-prints"></div>
          <p class="error fav-err"></p>
          <div class="fav-actions"><button type="button" class="btn-alt fav-cancel">Annulla</button><button type="button" class="btn-main fav-save">Salva</button></div>
        </div>` : ""}`;
    if (edit) bindPicker();
  };

  // Tap a card (not editing) = big picture.
  el.addEventListener("click", e => {
    if (e.target.closest(".fav-edit")) { draft = [...saved]; slot = Math.min(saved.length, 2); draw(); el.querySelector(".fav-q")?.focus(); return; }
    const x = e.target.closest("[data-x]");
    if (x && draft) { draft.splice(+x.dataset.x, 1); slot = Math.min(draft.length, 2); draw(); return; }
    const s = e.target.closest(".fav-card, .fav-empty");
    if (!s) return;
    const i = +s.dataset.i;
    if (draft) { slot = Math.min(i, draft.length); draw(); el.querySelector(".fav-q")?.focus(); return; }
    if (s.classList.contains("fav-empty")) { if (save) { draft = [...saved]; slot = Math.min(i, saved.length); draw(); el.querySelector(".fav-q")?.focus(); } return; }
    zoom(saved[i]);
  });

  function bindPicker() {
    const q = el.querySelector(".fav-q"), names = el.querySelector(".fav-names"), prints = el.querySelector(".fav-prints"), err = el.querySelector(".fav-err");
    let timer = 0, seq = 0;
    q.oninput = () => {
      clearTimeout(timer); prints.innerHTML = ""; err.textContent = "";
      const v = q.value.trim(); if (v.length < 2) { names.innerHTML = ""; return; }
      timer = setTimeout(async () => {
        const my = ++seq;
        try {
          const r = await fetch(`${API}/cards/autocomplete?q=${encodeURIComponent(v)}`).then(r => r.json());
          if (my !== seq) return;
          names.innerHTML = (r.data ?? []).slice(0, 8).map(n => `<li><button type="button" data-n="${esc(n)}">${esc(n)}</button></li>`).join("")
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
        prints.innerHTML = `<p class="muted">${ok.length === 1 ? "1 versione" : `${ok.length} versioni`}: tocca quella che preferisci.</p>
          <div class="fav-grid">${ok.map((c, k) => `<button type="button" data-k="${k}" title="${esc(c.set_name)} · ${esc((c.released_at ?? "").slice(0, 4))}">
            <img src="${esc(smallOf(c))}" alt="" loading="lazy"><span>${esc(c.set.toUpperCase())} · ${esc((c.released_at ?? "").slice(0, 4))}</span></button>`).join("")}</div>`;
        prints.onclick = ev => {
          const p = ev.target.closest("[data-k]"); if (!p) return;
          draft[slot] = pack(ok[+p.dataset.k]); draft = draft.filter(Boolean);
          slot = Math.min(draft.length, 2); draw();
        };
      } catch { prints.innerHTML = ""; err.textContent = "Non riesco a caricare le versioni: riprova."; }
    };
    el.querySelector(".fav-cancel").onclick = () => { draft = null; draw(); };
    el.querySelector(".fav-save").onclick = async ev => {
      ev.target.disabled = true;
      try { await save(draft); saved = draft; draft = null; draw(); if (!saved.length) el.querySelector(".fav-edit").textContent = "Scegli le tue carte"; }
      catch (x) { err.textContent = x.message; ev.target.disabled = false; }
    };
  }

  function zoom(c) {
    const box = document.createElement("div");
    box.className = "lightbox dl-zoom"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", c.name);
    box.innerHTML = `<figure><button type="button" class="lb-x" aria-label="Chiudi">✕</button><img src="${esc(c.img.replace("/normal/", "/large/"))}" alt="${esc(c.name)}"></figure>`;
    const close = () => { box.classList.remove("on"); document.removeEventListener("keydown", k); setTimeout(() => box.remove(), 200); };
    const k = ev => { if (ev.key === "Escape") close(); };
    box.onclick = ev => { if (ev.target === box || ev.target.closest(".lb-x") || ev.target.tagName === "IMG") close(); };
    document.addEventListener("keydown", k);
    document.body.append(box); requestAnimationFrame(() => box.classList.add("on"));
  }

  draw();
}
