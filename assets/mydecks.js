// "I miei mazzi": decklists kept by each account (table my_decks, private: only the owner reads them).
import { api } from "./sb.js?v=293";

export const listMyDecks = () => api("my_decks?select=*&order=updated_at.desc");
export const getMyDeck = id => api(`my_decks?id=eq.${encodeURIComponent(id)}&select=*`).then(r => r[0] ?? null);
export function saveMyDeck({ id, name, raw, main, side }) {
  const body = { name: name.slice(0, 60), raw, main, side };
  return id ? api(`my_decks?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body, prefer: "return=representation" }).then(r => r[0])
    : api("my_decks", { method: "POST", body, prefer: "return=representation" }).then(r => r[0]);
}
// Deck image: the art of one of its cards (column cover, migration 035).
export const setMyDeckCover = (id, cover) => api(`my_decks?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body: { cover } });
export const artOf = img => img?.replace(/\/(normal|large|small|png)\//, "/art_crop/").replace(/\.png(\?|$)/, ".jpg$1");
export const deleteMyDeck = id => api(`my_decks?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
// After publishing a tappa list: update the saved deck with the same name, or add it.
export async function keepMyDeck(name, raw, main, side) {
  const [same] = await api(`my_decks?name=eq.${encodeURIComponent(name)}&select=id`);
  return saveMyDeck({ id: same?.id, name, raw, main, side });
}

// Window with the saved decks (image + name); resolves with the deck tapped, or null.
export async function pickMyDeck({ title = "Scegli un tuo mazzo" } = {}) {
  const { esc } = await import("./app.js?v=293");
  return new Promise(resolve => {
    const box = document.createElement("div");
    box.className = "lightbox dl-pick"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", title);
    box.innerHTML = `<div class="dl-pick-in"><div class="dl-pick-h"><b>${esc(title)}</b>
        <button type="button" class="lb-x" aria-label="Chiudi"><svg class="ico-x" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div>
      <div class="md-arts"><p class="muted">Carico i tuoi mazzi…</p></div></div>`;
    let decks = [];
    const close = v => { box.remove(); document.removeEventListener("keydown", k); resolve(v); };
    const k = e => { if (e.key === "Escape") close(null); };
    box.onclick = e => { if (e.target === box || e.target.closest(".lb-x")) return close(null); const b = e.target.closest("[data-i]"); if (b) close(decks[+b.dataset.i]); };
    document.addEventListener("keydown", k); document.body.append(box); requestAnimationFrame(() => box.classList.add("on"));
    const face = d => [...(d.main ?? [])].filter(c => c.t !== "land").sort((a, b) => b.q - a.q || b.v - a.v)[0]?.img ?? d.main?.[0]?.img;
    const n = l => (l ?? []).reduce((s, c) => s + c.q, 0);
    listMyDecks().then(l => {
      decks = l;
      box.querySelector(".md-arts").innerHTML = l.length ? l.map((d, i) => { const art = d.cover ?? artOf(face(d));
        return `<button type="button" data-i="${i}">${art ? `<img src="${esc(art)}" alt="" loading="lazy" width="626" height="457">` : ""}<span>${esc(d.name)}<small>${n(d.main)} carte</small></span></button>`; }).join("")
        : `<p class="muted">Non hai ancora mazzi salvati. <a href="mazzi.html?nuovo">Creane uno</a>.</p>`;
    }).catch(() => { box.querySelector(".md-arts").innerHTML = `<p class="error">Non riesco a caricare i tuoi mazzi. Riprova.</p>`; });
  });
}
