// Decklists: parse a pasted list, look the cards up on Scryfall, draw the list in stacked columns by type.
import { esc, slugify } from "./app.js?v=250";
import { SUPABASE_URL, SUPABASE_KEY } from "./supabase-config.js?v=250";

// Type groups, in display order (a card goes in the first group its front face matches).
export const GROUPS = [["land", "Terre", /\bLand\b/], ["creature", "Creature", /\bCreature\b/], ["instant", "Istantanei", /\bInstant\b/],
  ["sorcery", "Stregonerie", /\bSorcery\b/], ["artifact", "Artefatti", /\bArtifact\b/], ["enchantment", "Incantesimi", /\bEnchantment\b/],
  ["other", "Altro", /./]];
const ORDER = ["creature", "instant", "sorcery", "artifact", "enchantment", "other", "land"];

// Any export turned into plain lines: MTGO .dek (XML), CSV with a header (ManaBox, Moxfield, Deckbox, Archidekt…),
// JSON, "4,Lightning Bolt" lines. Anything else is returned as it is.
const splitCsv = (line, sep) => {
  const out = []; let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { out.push(cur.trim()); cur = ""; } else cur += ch;
  }
  out.push(cur.trim()); return out;
};
export function toPlain(text) {
  text = String(text ?? "").replace(/^\uFEFF/, "");
  // MTGO .dek
  if (/<Deck[\s>]/i.test(text) && /<Cards\b/i.test(text)) {
    const main = [], side = [];
    for (const m of text.matchAll(/<Cards\b([^>]*)\/?>/gi)) {
      const at = k => m[1].match(new RegExp(`${k}="([^"]*)"`, "i"))?.[1];
      const q = at("Quantity"), n = at("Name"); if (!q || !n) continue;
      (/true/i.test(at("Sideboard") ?? "") ? side : main).push(`${q} ${n.replace(/&amp;/g, "&").replace(/&apos;|&#39;/g, "'")}`);
    }
    return [...main, "", "Sideboard", ...side].join("\n");
  }
  // JSON (a saved export): any { quantity, name } objects
  if (/^\s*[[{]/.test(text)) try {
    const main = [], side = [];
    const walk = (o, path) => {
      if (!o || typeof o !== "object") return;
      const q = +(o.quantity ?? o.qty ?? o.count ?? o.amount), n = o.name ?? o.card?.name ?? o.cardName;
      if (Number.isInteger(q) && q > 0 && q < 100 && typeof n === "string") { (/side/i.test(path + (o.board ?? "") + (o.section ?? "")) ? side : main).push(`${q} ${n}`); return; }
      for (const [k, v] of Object.entries(o)) if (!/maybe|token|consider/i.test(k)) walk(v, `${path}/${k}`);
    };
    walk(JSON.parse(text), "");
    if (main.length) return [...main, "", "Sideboard", ...side].join("\n");
  } catch { /* not JSON */ }
  const lines = text.split(/\r?\n/);
  // CSV with a header row
  const head = lines.findIndex(l => l.trim());
  if (head >= 0) {
    const h = lines[head], sep = [",", ";", "\t"].sort((a, b) => h.split(b).length - h.split(a).length)[0];
    const cols = splitCsv(h, sep).map(c => c.toLowerCase().replace(/["']/g, "").trim());
    const iName = cols.findIndex(c => ["name", "card name", "card", "nome", "card_name", "cardname"].includes(c));
    const iQty = cols.findIndex(c => ["quantity", "qty", "count", "amount", "quantità", "quantita", "copies", "number"].includes(c));
    const iBoard = cols.findIndex(c => ["board", "section", "category", "categories", "zone", "deck", "sideboard", "type", "location"].includes(c));
    if (iName >= 0 && iQty >= 0 && cols.length > 1) {
      const main = [], side = [];
      for (const l of lines.slice(head + 1)) {
        if (!l.trim()) continue;
        const f = splitCsv(l, sep), q = parseInt(f[iQty], 10), n = f[iName];
        if (!q || !n) continue;
        const b = iBoard >= 0 ? String(f[iBoard] ?? "") : "";
        if (/maybe|token|consider|commander/i.test(b)) continue;
        (/side|^(true|yes|1|si|sì)$/i.test(b) ? side : main).push(`${q} ${n}`);
      }
      if (main.length) return [...main, ...(side.length ? ["", "Sideboard", ...side] : [])].join("\n");
    }
  }
  // "4,Lightning Bolt" or "4;Lightning Bolt" lines
  return lines.map(l => l.replace(/^\s*(\d{1,2})\s*[,;\t]\s*"?([^"]+?)"?\s*([,;\t].*)?$/, "$1 $2")).join("\n");
}

// "4 Lightning Bolt", "4x Lightning Bolt (M10) 146", "Lightning Bolt x4", "SB: 2 Pyroblast".
// A line without a quantity is a heading: one that says "side" starts the sideboard, any other ("Deck", "Mainboard",
// "Creatures (12)", "// Main deck 60") goes back to / stays in the main deck. Headings are never errors.
// Without any sideboard heading (MTGO files), a last block after a blank line of up to 15 cards is the sideboard.
const QTY = /^(\d{1,2})\s*x?\s+(.+)$/i, QTY_END = /^(.+?)\s+x(\d{1,2})$/i;
const isSide = l => /^[\s\/#*=-]*(side ?board|sb\b|panchina)/i.test(l), isMain = l => /^[\s\/#*=-]*(main|deck|mazzo)/i.test(l);
export function parseList(text) {
  const lines = toPlain(text).split(/\r?\n/).map(l => l.replace(/\t/g, " ").trim());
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
    box.innerHTML = `<figure><button type="button" class="lb-x" aria-label="Chiudi"><svg class="ico-x" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button><img src="${esc(b.dataset.img.replace("/normal/", "/large/"))}" alt="${esc(b.dataset.n)}"></figure>`;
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
const enc = encodeURIComponent;
// Where the lists of a tappa live: seasons in the database by event id; archive seasons (static files) by
// season, store and round, with the player's name as shown in the archive.
export async function listKey(d, ev) {
  if (d.meta.season.source === "archive") return { arch: true, season: d.meta.season.id, store: ev.store, round: ev.round };
  const [e] = await get(`events?select=id,seasons!inner(name)&seasons.name=eq.${enc(d.meta.season.name)}&store_id=eq.${enc(ev.store)}&round=eq.${ev.round}`);
  return { eventId: e?.id ?? null, store: ev.store, round: ev.round };
}
const archQ = k => `season_id=eq.${enc(k.season)}&store_id=eq.${enc(k.store)}&round=eq.${k.round}`;
// Lists of one tappa: Set of player slugs (hidden players are left out: their name is not shown).
export async function tappaLists(k) {
  if (k.arch) return new Set((await get(`archive_decklists?${archQ(k)}&select=player_name`)).map(r => slugify(r.player_name)));
  if (!k.eventId) return new Set();
  const rows = await get(`decklists?event_id=eq.${k.eventId}&select=player_id,players(name,hidden)`);
  return new Set(rows.filter(r => r.players && !r.players.hidden).map(r => slugify(r.players.name)));
}
// Lists of one player in a season: Set of site event ids "store-round".
export async function playerLists(name, d) {
  if (d.meta.season.source === "archive")
    return new Set((await get(`archive_decklists?season_id=eq.${enc(d.meta.season.id)}&player_name=eq.${enc(name)}&select=store_id,round`)).map(r => `${r.store_id}-${r.round}`));
  const [p] = await get(`players?name=eq.${enc(name)}&select=id`);
  if (!p) return new Set();
  const rows = await get(`decklists?player_id=eq.${p.id}&select=events!inner(store_id,round,seasons!inner(name))&events.seasons.name=eq.${enc(d.meta.season.name)}`);
  return new Set(rows.map(r => `${r.events.store_id}-${r.events.round}`));
}
// The list of one player at one tappa, and the database id of the player (null in the archive).
export async function loadList(k, name) {
  if (k.arch) { const [l] = await get(`archive_decklists?${archQ(k)}&player_name=eq.${enc(name)}&select=raw,main,side,deck_name,updated_at`); return { playerId: null, list: l ?? null }; }
  const [p] = await get(`players?name=eq.${enc(name)}&select=id,hidden`);
  if (!p || !k.eventId) return { playerId: p?.id ?? null, list: null };
  const [l] = await get(`decklists?event_id=eq.${k.eventId}&player_id=eq.${p.id}&select=raw,main,side,updated_at`);
  return { playerId: p.id, list: l ?? null };
}
async function saveList(k, playerId, name, raw, main = [], side = [], deck = null) {
  const { rpc } = await import("./sb.js?v=250");
  if (k.arch) return rpc("set_archive_decklist", { p_season: k.season, p_store: k.store, p_round: k.round, p_name: name, p_raw: raw, p_main: main, p_side: side, p_deck: deck });
  return rpc("set_decklist", { p_event: k.eventId, p_player: playerId, p_raw: raw, p_main: main, p_side: side, p_deck: deck });
}

// Paste box to publish or change a list. done() runs after a save or a removal.
export function listEditor(el, { key, playerId, name, raw = "", deck = "", done }) {
  el.innerHTML = `<form class="dl-edit">
      <label for="dlDeck">Nome del mazzo</label>
      <input id="dlDeck" list="dlDecks" maxlength="60" autocomplete="off" placeholder="es. Dimir Faeries" value="${esc(deck)}">
      <datalist id="dlDecks"></datalist>
      <p class="muted">Scegli un nome dall'elenco quando c'è: così il mazzo viene contato insieme agli altri uguali nel metagame.</p>
      <label for="dlRaw">Incolla la lista o il link del mazzo</label>
      <p class="muted">Va bene qualsiasi formato: il testo esportato da Melee, Arena, MTGO, ManaBox o Moxfield, oppure il link del mazzo (ManaBox, Moxfield, Archidekt, MTGGoldfish), oppure un file.</p>
      <textarea id="dlRaw" rows="14" placeholder="4 Lightning Bolt&#10;4 Kiln Fiend&#10;…&#10;&#10;Sideboard&#10;3 Pyroblast&#10;…">${esc(raw)}</textarea>
      <label class="dl-file btn-alt"><input type="file" accept=".txt,.csv,.dek,.dec,.json,.cod,.mwdeck,text/*" hidden>Carica un file</label>
      <div class="dl-acts"><button class="primary" type="submit">Salva la lista</button>
        ${raw ? `<button type="button" class="btn-alt dl-del">Togli la lista</button>` : ""}</div>
      <p class="error" role="alert"></p><p class="ok" aria-live="polite"></p></form>`;
  const f = el.querySelector("form"), err = f.querySelector(".error"), ok = f.querySelector(".ok"), btn = f.querySelector(".primary");
  const deckName = () => f.dlDeck.value.trim().replace(/\s+/g, " ") || null;
  const save = (text, main, side) => saveList(key, playerId, name, text, main, side, deckName());
  get("archetypes?select=name&order=name&limit=2000").then(rows =>
    (f.querySelector("#dlDecks").innerHTML = rows.map(r => `<option value="${esc(r.name)}">`).join(""))).catch(() => {});
  f.querySelector(".dl-file input").onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    err.textContent = "";
    if (file.size > 500000) { err.textContent = "File troppo grande."; return; }
    f.dlRaw.value = toPlain(await file.text()).trim(); ok.textContent = "Lista letta dal file: controllala e salva.";
  };
  f.onsubmit = async e => {
    e.preventDefault(); err.textContent = ""; ok.textContent = "";
    let text = f.dlRaw.value.trim(); if (!text) { err.textContent = "Incolla prima la lista."; return; }
    btn.disabled = true;
    try {
      // A deck link: the list is read from the site, then checked like a pasted one.
      if (/^https?:\/\/\S+$/i.test(text)) {
        ok.textContent = "Leggo il mazzo dal link…";
        const { callFunction } = await import("./sb.js?v=250");
        text = (await callFunction("deck-import", { url: text })).text.trim();
        f.dlRaw.value = text;
      }
      ok.textContent = "Controllo le carte…";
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
