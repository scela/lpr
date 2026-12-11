// Decklists: parse a pasted list, look the cards up on Scryfall, draw the list in stacked columns by type.
import { esc, slugify } from "./app.js?v=209";
import { SUPABASE_URL, SUPABASE_KEY } from "./supabase-config.js?v=209";

// Type groups, in display order (a card goes in the first group its front face matches).
export const GROUPS = [["land", "Terre", /\bLand\b/], ["creature", "Creature", /\bCreature\b/], ["instant", "Istantanei", /\bInstant\b/],
  ["sorcery", "Stregonerie", /\bSorcery\b/], ["artifact", "Artefatti", /\bArtifact\b/], ["enchantment", "Incantesimi", /\bEnchantment\b/],
  ["other", "Altro", /./]];
const ORDER = ["creature", "instant", "sorcery", "artifact", "enchantment", "other", "land"];

// "4 Lightning Bolt", "4x Lightning Bolt (M10) 146", "Lightning Bolt x4", "SB: 2 Pyroblast".
// A line without a quantity is a heading: one that says "side" starts the sideboard, any other ("Deck", "Mainboard",
// "Creatures (12)", "// Main deck 60") goes back to / stays in the main deck. Headings are never errors.
// Without any sideboard heading (MTGO files), a last block after a blank line of up to 15 cards is the sideboard.
const QTY = /^(\d{1,2})\s*x?\s+(.+)$/i, QTY_END = /^(.+?)\s+x(\d{1,2})$/i;
const isSide = l => /^[\s\/#*=-]*(side ?board|sb\b|panchina)/i.test(l), isMain = l => /^[\s\/#*=-]*(main|deck|mazzo)/i.test(l);
export function parseList(text) {
  const lines = String(text ?? "").split(/\r?\n/).map(l => l.replace(/\t/g, " ").trim());
  const card = l => QTY.test(l.replace(/^SB:\s*/i, "")) || QTY_END.test(l);
  const explicit = lines.some(l => (!card(l) && isSide(l)) || /^SB:/i.test(l));
  const blocks = [[]];
  for (const l of lines) l ? blocks.at(-1).push(l) : blocks.at(-1).length && blocks.push([]);
  if (!blocks.at(-1).length) blocks.pop();
  const main = [], side = [];
  const add = (list, q, name) => {
    name = name.replace(/\s+\*[A-Za-z]+\*\s*$/, "").replace(/\s+\([A-Za-z0-9]{2,8}\)(\s+\S+)?\s*$/, "").replace(/\s+\[[^\]]*\]\s*$/, "")
      .replace(/\s*\/{1,2}\s*/g, " // ").trim();
    if (!name) return;
    const hit = list.find(c => c.name.toLowerCase() === name.toLowerCase());
    hit ? (hit.q += q) : list.push({ q, name });
  };
  let cur = main;
  blocks.forEach((block, bi) => {
    if (!explicit && bi > 0 && bi === blocks.length - 1) cur = side;
    for (let line of block) {
      let to = cur;
      const sb = line.match(/^SB:\s*(.*)$/i); if (sb) { line = sb[1]; to = side; }
      const k = line.match(QTY), j = !k && line.match(QTY_END);
      if (k) add(to, +k[1], k[2]);
      else if (j) add(to, +j[2], j[1]);
      else if (isSide(line)) cur = side;            // heading: sideboard
      else if (isMain(line)) cur = main;            // heading: main deck
      // any other line (type headings, comments, deck name) is ignored
    }
  });
  // The last block was a sideboard guess: more than 15 cards means it was not.
  if (!explicit && side.reduce((s, c) => s + c.q, 0) > 15) { side.forEach(c => add(main, c.q, c.name)); side.length = 0; }
  return { main, side, bad: [] };
}

const norm = s => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const front = c => c.card_faces?.[0] ?? c;
export const groupOf = typeLine => GROUPS.find(g => g[2].test(typeLine))[0];

// Looks the cards up on Scryfall (75 per request). Returns cards ready to save and the problems found.
export async function resolveCards(parsed) {
  const names = [...new Set([...parsed.main, ...parsed.side].map(c => c.name))];
  const found = new Map(), problems = parsed.bad.map(l => `Riga non capita: "${l}". Scrivi quantità e nome, es. 4 Lightning Bolt.`);
  for (let i = 0; i < names.length; i += 75) {
    const res = await fetch("https://api.scryfall.com/cards/collection", { method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ identifiers: names.slice(i, i + 75).map(name => ({ name })) }) });
    if (!res.ok) throw new Error("Non riesco a contattare Scryfall per leggere le carte. Riprova tra poco.");
    for (const c of (await res.json()).data ?? []) {
      [c.name, ...(c.card_faces ?? []).map(f => f.name)].forEach(n => found.set(norm(n), c));
    }
  }
  const unlimited = new Set();
  const out = list => list.map(({ q, name }) => {
    const c = found.get(norm(name));
    if (!c) { problems.push(`"${name}": carta non trovata. Controlla come è scritta (in inglese).`); return null; }
    if (c.legalities?.pauper !== "legal") problems.push(`${c.name} non è legale in Pauper.`);
    if (/\bBasic\b/.test(front(c).type_line ?? "") || /any number of cards named/i.test(c.oracle_text ?? front(c).oracle_text ?? "")) unlimited.add(c.name);
    const img = c.image_uris?.normal ?? front(c).image_uris?.normal;
    return { q, n: c.name, t: groupOf(front(c).type_line ?? c.type_line ?? ""), v: c.cmc ?? 0, img };
  }).filter(Boolean);
  const main = out(parsed.main), side = out(parsed.side);
  const nMain = main.reduce((s, c) => s + c.q, 0), nSide = side.reduce((s, c) => s + c.q, 0);
  if (nMain < 60) problems.push(`Il mazzo ha ${nMain} carte: ne servono almeno 60.`);
  if (nSide > 15) problems.push(`La sideboard ha ${nSide} carte: al massimo 15.`);
  const all = new Map();
  [...main, ...side].forEach(c => all.set(c.n, (all.get(c.n) ?? 0) + c.q));
  for (const [n, q] of all) if (q > 4 && !unlimited.has(n)) problems.push(`${n}: ${q} copie, al massimo 4.`);
  return { main, side, problems };
}

// Text version of a saved list (for "Copia la lista": Arena / MTGO import format).
export const listText = dl => [...dl.main.map(c => `${c.q} ${c.n}`), "", "Sideboard", ...dl.side.map(c => `${c.q} ${c.n}`)].join("\n");

const count = list => list.reduce((s, c) => s + c.q, 0);
const stack = cards => cards.map(c => `<button type="button" class="dl-card" data-img="${esc(c.img)}" data-n="${esc(c.n)}" aria-label="${c.q} ${esc(c.n)}">
    <img src="${esc(c.img)}" alt="" loading="lazy" width="244" height="340"><span class="dl-q">${c.q}</span></button>`).join("");

// The list as EndStep-like columns: one stacked column per type, the sideboard apart.
export function drawList(dl) {
  const sorted = list => [...list].sort((a, b) => a.v - b.v || a.n.localeCompare(b.n));
  const groups = ORDER.map(id => [id, sorted(dl.main.filter(c => c.t === id))]).filter(g => g[1].length);
  const label = id => GROUPS.find(g => g[0] === id)[1];
  return `<div class="dl-board">
    <div class="dl-main">${groups.map(([id, cards]) => `<section class="dl-col"><h3>${label(id)} <span>${count(cards)}</span></h3>
      <div class="dl-stack">${stack(cards)}</div></section>`).join("")}</div>
    ${dl.side.length ? `<section class="dl-side dl-col"><h3>Sideboard <span>${count(dl.side)}</span></h3><div class="dl-stack">${stack(sorted(dl.side))}</div></section>` : ""}
  </div>`;
}

// Tap a card: it opens big.
export function bindZoom(root) {
  root.addEventListener("click", e => {
    const b = e.target.closest(".dl-card"); if (!b) return;
    const box = document.createElement("div");
    box.className = "lightbox dl-zoom"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", b.dataset.n);
    box.innerHTML = `<figure><button type="button" class="lb-x" aria-label="Chiudi">✕</button><img src="${esc(b.dataset.img.replace("/normal/", "/large/"))}" alt="${esc(b.dataset.n)}"></figure>`;
    const close = () => { box.classList.remove("on"); document.removeEventListener("keydown", k); setTimeout(() => box.remove(), 200); b.focus(); };
    const k = ev => { if (ev.key === "Escape") close(); };
    box.onclick = ev => { if (ev.target === box || ev.target.closest(".lb-x") || ev.target.tagName === "IMG") close(); };
    document.addEventListener("keydown", k);
    document.body.append(box); requestAnimationFrame(() => box.classList.add("on"));
    box.querySelector(".lb-x").focus();
  });
}

// ---------- database ----------
const get = async q => {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${q}`, { headers: { apikey: SUPABASE_KEY }, cache: "no-cache" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};
// Site ids (event "store-round", player name slug) -> database ids.
export async function dbEvent(seasonName, store, round) {
  const [e] = await get(`events?select=id,seasons!inner(name)&seasons.name=eq.${encodeURIComponent(seasonName)}&store_id=eq.${encodeURIComponent(store)}&round=eq.${round}`);
  return e?.id ?? null;
}
// Lists of one tappa: Set of player slugs (hidden players are left out: their name is not shown).
export async function tappaLists(eventId) {
  if (!eventId) return new Set();
  const rows = await get(`decklists?event_id=eq.${eventId}&select=player_id,players(name,hidden)`);
  return new Set(rows.filter(r => r.players && !r.players.hidden).map(r => slugify(r.players.name)));
}
// Lists of one player (by name): Set of site event ids "store-round" of the season.
export async function playerLists(name, seasonName) {
  const [p] = await get(`players?name=eq.${encodeURIComponent(name)}&select=id`);
  if (!p) return new Set();
  const rows = await get(`decklists?player_id=eq.${p.id}&select=events!inner(store_id,round,seasons!inner(name))&events.seasons.name=eq.${encodeURIComponent(seasonName)}`);
  return new Set(rows.map(r => `${r.events.store_id}-${r.events.round}`));
}
export async function loadList(eventId, playerName) {
  const [p] = await get(`players?name=eq.${encodeURIComponent(playerName)}&select=id,hidden`);
  if (!p || !eventId) return { playerId: p?.id ?? null, list: null };
  const [l] = await get(`decklists?event_id=eq.${eventId}&player_id=eq.${p.id}&select=raw,main,side,updated_at`);
  return { playerId: p.id, list: l ?? null };
}

// Paste box to publish or change a list. done() runs after a save or a removal.
export function listEditor(el, { eventId, playerId, raw = "", done }) {
  el.innerHTML = `<form class="dl-edit">
      <label for="dlRaw">Incolla la lista</label>
      <p class="muted">Una carta per riga con la quantità davanti, poi la riga Sideboard e le carte di sideboard. Va bene anche l'esportazione di Melee, Arena, MTGO o Moxfield. Nomi delle carte in inglese.</p>
      <textarea id="dlRaw" rows="14" placeholder="4 Lightning Bolt&#10;4 Kiln Fiend&#10;…&#10;&#10;Sideboard&#10;3 Pyroblast&#10;…">${esc(raw)}</textarea>
      <div class="dl-acts"><button class="primary" type="submit">Salva la lista</button>
        ${raw ? `<button type="button" class="btn-alt dl-del">Togli la lista</button>` : ""}</div>
      <p class="error" role="alert"></p><p class="ok" aria-live="polite"></p></form>`;
  const f = el.querySelector("form"), err = f.querySelector(".error"), ok = f.querySelector(".ok"), btn = f.querySelector(".primary");
  const save = async (text, main = [], side = []) => {
    const { rpc } = await import("./sb.js?v=209");
    await rpc("set_decklist", { p_event: eventId, p_player: playerId, p_raw: text, p_main: main, p_side: side });
  };
  f.onsubmit = async e => {
    e.preventDefault(); err.textContent = ""; ok.textContent = "";
    const text = f.dlRaw.value.trim(); if (!text) { err.textContent = "Incolla prima la lista."; return; }
    btn.disabled = true; ok.textContent = "Controllo le carte…";
    try {
      const r = await resolveCards(parseList(text));
      if (r.problems.length) { ok.textContent = ""; err.innerHTML = r.problems.map(esc).join("<br>"); return; }
      await save(text, r.main, r.side); ok.textContent = "Lista salvata."; done?.();
    } catch (x) { ok.textContent = ""; err.textContent = x.message; } finally { btn.disabled = false; }
  };
  f.querySelector(".dl-del")?.addEventListener("click", async () => {
    if (!confirm("Togliere questa lista dal sito?")) return;
    try { await save(""); done?.(); } catch (x) { err.textContent = x.message; }
  });
}
