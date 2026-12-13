// Staff editor for the special events of the Calendario (PTE, IPT, Finale…), in admin.html › Stagioni.
// Saved as site_content key "special-events" ({ events: [...] }, same shape as content/special-events.json):
// { id, date, kind, name, store?, time?, fee?, details?: { image?, lead?, facts: [[label, value]], sections: [[title, [lines]]], links: [[label, url]] } }
import { esc, getContent, todayIso } from "./app.js?v=257";

const KINDS = ["PTE", "IPT", "Finale", "Torneo", "Evento"];
const clean = s => (s ?? "").replace(/\s+/g, " ").trim();
const slug = s => clean(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const fmt = iso => new Date(`${iso}T12:00:00`).toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

export function specialEditor(root, { api, uploadPostFile, stores, say, fail, sure }) {
  let list = null, edit = null, idx = -1;   // edit = working copy of the event being edited, idx = its position (-1 = new)

  async function load() {
    try { list = structuredClone((await getContent("special-events")).events ?? []); }
    catch { list = []; }
    draw();
  }
  async function save(msg) {
    list.sort((a, b) => a.date.localeCompare(b.date));
    await api("site_content?on_conflict=key", { method: "POST", body: { key: "special-events", data: { events: list }, updated_at: new Date().toISOString() }, prefer: "resolution=merge-duplicates,return=minimal" });
    say(msg);
  }
  const storeName = id => stores().find(s => s.id === id)?.name ?? id;

  function draw() {
    if (edit) return drawForm();
    const today = todayIso(), row = (e, i) => `<li class="sp-ed-row${e.date < today ? " past" : ""}">
        <div><strong>${esc(e.name)}</strong><span class="muted small">${esc(fmt(e.date))} · ${esc(e.kind)}${e.store ? ` · ${esc(storeName(e.store))}` : ""}${e.time ? ` · ${esc(e.time)}` : ""}</span></div>
        <div class="u-acts"><button type="button" data-sp-edit="${i}">Modifica</button><button type="button" data-sp-del="${i}">Elimina</button></div></li>`;
    const items = list.map((e, i) => ({ e, i })), next = items.filter(x => x.e.date >= today), past = items.filter(x => x.e.date < today).reverse();
    root.innerHTML = `<h2>Eventi speciali</h2>
      <p class="muted">Tornei fuori dalle tappe (PTE, IPT, Finale…): compaiono nel Calendario in alto e nel loro giorno, con una scheda che si apre al tocco.</p>
      ${next.length ? `<ol class="card users sp-ed-list">${next.map(x => row(x.e, x.i)).join("")}</ol>` : `<p class="muted">Nessun evento speciale in programma.</p>`}
      <button type="button" class="primary" data-sp-new>+ Aggiungi evento speciale</button>
      ${past.length ? `<details class="sp-ed-past"><summary>Eventi passati (${past.length})</summary><ol class="card users sp-ed-list">${past.map(x => row(x.e, x.i)).join("")}</ol></details>` : ""}`;
  }

  function drawForm() {
    const e = edit, d = e.details;
    const rows2 = (k, arr, a, b, pa, pb) => arr.map((r, i) => `<div class="ed-row c2">
        <input data-sp-k="${k}" data-i="${i}" data-j="0" value="${esc(r[0])}" placeholder="${pa}" aria-label="${pa}">
        <input data-sp-k="${k}" data-i="${i}" data-j="1" value="${esc(r[1])}" placeholder="${pb}" aria-label="${pb}">
        <button type="button" class="x" data-sp-rm="${k}" data-i="${i}" aria-label="Rimuovi"><svg class="ico-x" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div>`).join("");
    root.innerHTML = `<h2>${idx < 0 ? "Nuovo evento speciale" : "Modifica evento speciale"}</h2>
      <form class="card form sp-ed-form" id="spForm">
        <div class="ed-row c2b"><label>Data <input type="date" data-sp-f="date" required value="${esc(e.date)}"></label>
          <label>Tipo <input data-sp-f="kind" required list="spKinds" value="${esc(e.kind)}" placeholder="es. PTE"></label></div>
        <datalist id="spKinds">${KINDS.map(k => `<option value="${k}">`).join("")}</datalist>
        <label>Nome <input data-sp-f="name" required value="${esc(e.name)}" placeholder="es. IPT WildPauper – Italian Pauper Tour"></label>
        <div class="ed-row c3b">
          <label>Negozio <select data-sp-f="store"><option value="">Nessuno / altro luogo</option>${stores().map(s => `<option value="${esc(s.id)}"${s.id === e.store ? " selected" : ""}>${esc(s.name)}</option>`).join("")}</select></label>
          <label>Orario <input type="time" data-sp-f="time" value="${esc(e.time ?? "")}"></label>
          <label>Iscrizione <input data-sp-f="fee" value="${esc(e.fee ?? "")}" placeholder="es. 30 €"></label></div>
        <h3>Locandina</h3>
        ${d.image ? `<div class="sp-ed-img"><img src="${esc(d.image)}" alt="Locandina"><button type="button" data-sp-noimg>Togli la locandina</button></div>` : ""}
        <label class="file-btn">${d.image ? "Cambia locandina" : "Carica la locandina"} <input type="file" accept="image/*,.heic,.heif" data-sp-img hidden></label>
        <h3>Descrizione</h3>
        <label>Presentazione <textarea data-sp-d="lead" rows="3" placeholder="Due righe che presentano l'evento">${esc(d.lead ?? "")}</textarea></label>
        <h3>Dati in evidenza</h3>
        <p class="muted small">I riquadri in alto nella scheda: data, iscrizioni, montepremi, judge…</p>
        ${rows2("facts", d.facts, 0, 1, "Etichetta (es. Montepremi)", "Valore (es. 500 € garantiti)")}
        <button type="button" data-sp-add="facts">+ Aggiungi un dato</button>
        <h3>Sezioni</h3>
        <p class="muted small">Un titolo e i punti, uno per riga (es. Formato, Regole, Montepremi, Pausa pranzo, Dove, Contatti).</p>
        ${d.sections.map((s, i) => `<fieldset class="sp-ed-sec">
          <div class="ed-row c1"><input data-sp-k="sections" data-i="${i}" data-j="0" value="${esc(s[0])}" placeholder="Titolo della sezione" aria-label="Titolo della sezione">
            <button type="button" class="x" data-sp-rm="sections" data-i="${i}" aria-label="Rimuovi la sezione"><svg class="ico-x" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div>
          <textarea data-sp-k="sections" data-i="${i}" data-j="1" rows="${Math.max(3, s[1].length + 1)}" placeholder="Un punto per riga" aria-label="Punti">${esc(s[1].join("\n"))}</textarea></fieldset>`).join("")}
        <button type="button" data-sp-add="sections">+ Aggiungi una sezione</button>
        <h3>Pulsanti</h3>
        <p class="muted small">Link in fondo alla scheda: evento Facebook, diretta, iscrizione, decklist…</p>
        ${rows2("links", d.links, 0, 1, "Testo (es. Diretta su Twitch)", "Indirizzo (https://…)")}
        <button type="button" data-sp-add="links">+ Aggiungi un pulsante</button>
        <div class="u-acts sp-ed-acts"><button class="primary" type="submit">Salva l'evento</button><button type="button" data-sp-cancel>Annulla</button></div>
      </form>`;
  }

  const blank = () => ({ id: "", date: "", kind: "", name: "", store: "", time: "", fee: "", details: { image: "", lead: "", facts: [], sections: [], links: [] } });
  const open = i => {
    idx = i;
    const e = i < 0 ? blank() : structuredClone(list[i]), b = blank().details;
    e.details = { ...b, ...(e.details ?? {}) };
    e.details.facts = [...(e.details.facts ?? [])]; e.details.sections = (e.details.sections ?? []).map(s => [s[0], [...(s[1] ?? [])]]); e.details.links = [...(e.details.links ?? [])];
    edit = e; draw(); root.scrollIntoView({ block: "start" });
  };

  root.addEventListener("input", ev => {
    const t = ev.target; if (!edit) return;
    if (t.dataset.spF) edit[t.dataset.spF] = t.value;
    if (t.dataset.spD) edit.details[t.dataset.spD] = t.value;
    if (t.dataset.spK) {
      const r = edit.details[t.dataset.spK][Number(t.dataset.i)], j = Number(t.dataset.j);
      r[j] = t.dataset.spK === "sections" && j === 1 ? t.value.split("\n") : t.value;
    }
  });
  root.addEventListener("change", async ev => {
    const t = ev.target;
    if (t.dataset.spF === "store") edit.store = t.value;
    if (!t.matches("[data-sp-img]") || !t.files[0]) return;
    const lbl = t.closest("label"); lbl.classList.add("busy");
    try { edit.details.image = (await uploadPostFile("league", t.files[0])).url; drawForm(); }
    catch (err) { if (err.name !== "AbortError") fail(err); lbl.classList.remove("busy"); }
  });
  root.addEventListener("click", async ev => {
    const b = ev.target.closest("button"); if (!b) return;
    if (b.matches("[data-sp-new]")) return open(-1);
    if (b.dataset.spEdit) return open(Number(b.dataset.spEdit));
    if (b.dataset.spDel) {
      if (!sure(b)) return;
      const [gone] = list.splice(Number(b.dataset.spDel), 1);
      try { await save(`"${gone.name}" eliminato dal Calendario.`); } catch (err) { list.push(gone); fail(err); }
      return draw();
    }
    if (b.matches("[data-sp-cancel]")) { edit = null; return draw(); }
    if (b.matches("[data-sp-noimg]")) { edit.details.image = ""; return drawForm(); }
    if (b.dataset.spAdd) {
      edit.details[b.dataset.spAdd].push(b.dataset.spAdd === "sections" ? ["", []] : ["", ""]);
      drawForm(); return [...root.querySelectorAll(`[data-sp-k="${b.dataset.spAdd}"][data-j="0"]`)].at(-1)?.focus();
    }
    if (b.dataset.spRm) { edit.details[b.dataset.spRm].splice(Number(b.dataset.i), 1); return drawForm(); }
  });
  root.addEventListener("submit", async ev => {
    ev.preventDefault();
    const e = edit, d = e.details, btn = root.querySelector("#spForm .primary");
    const links = d.links.map(r => [clean(r[0]), clean(r[1])]).filter(r => r[0] || r[1]);
    const bad = links.find(([l, u]) => !l || !(/^https:\/\/[^\s]+$/i.test(u) || /^[a-z0-9-]+\.html([?#][^\s]*)?$/i.test(u)));
    if (bad) return say(`Controlla il pulsante "${bad[0] || bad[1]}": serve un testo e un indirizzo che inizia con https://`, true);
    const details = {
      ...(d.image ? { image: d.image } : {}),
      ...(clean(d.lead) ? { lead: d.lead.trim() } : {}),
      facts: d.facts.map(r => [clean(r[0]), clean(r[1])]).filter(r => r[0] && r[1]),
      sections: d.sections.map(s => [clean(s[0]), s[1].map(clean).filter(Boolean)]).filter(s => s[0] && s[1].length),
      links,
    };
    for (const k of ["facts", "sections", "links"]) if (!details[k].length) delete details[k];
    const out = { id: e.id || `${slug(e.kind) || "evento"}-${e.date}-${slug(e.name).slice(0, 30)}`, date: e.date, kind: clean(e.kind), name: clean(e.name),
      ...(e.store ? { store: e.store } : {}), ...(e.time ? { time: e.time } : {}), ...(clean(e.fee) ? { fee: clean(e.fee) } : {}),
      ...(Object.keys(details).length ? { details } : {}) };
    const before = structuredClone(list);
    if (idx < 0) list.push(out); else list[idx] = out;
    btn.disabled = true;
    try { await save(`"${out.name}" salvato: è già nel Calendario.`); edit = null; draw(); }
    catch (err) { list = before; fail(err); btn.disabled = false; }
  });

  load();
}
