// "I miei mazzi": decklists kept by each account (table my_decks, private: only the owner reads them).
import { api } from "./sb.js?v=283";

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
