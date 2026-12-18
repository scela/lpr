// Bookings ("Prenotati") for upcoming tappe, like the RSVP of an event page: one tap to say you are coming,
// +1/+2 for friends who have no account (often people who never played), the list of who comes,
// "add to calendar", and a reminder on the home page. Not binding: a first idea for the store.
// DB: table rsvps + rpc rsvp_set / rsvp_cancel / rsvp_list (supabase/migrations/017_rsvps.sql).
import { esc, av, slugify, whoAmI, parseIso, locale, staffMark } from "./app.js?v=299";

export const MAX_GUESTS = 5;
const key = (store, round) => `${store}-${round}`;
const signedIn = () => !!localStorage.getItem("lpr-session");

// Map "<store>-<round>" -> { people: [{ name, id, guests, mine }], guests, total, mine }.
// ok=false when the bookings are not available (e.g. database not ready): pages then hide them.
export async function loadRsvps(season, store = null) {
  const map = new Map();
  try {
    const { rpc } = await import("./sb.js?v=299");
    const rows = await rpc("rsvp_list", { p_season: season, p_store: store });
    for (const r of rows) {
      const k = key(r.store_id, r.round), s = map.get(k) ?? { people: [], guests: 0, total: 0, mine: null };
      const p = { name: r.name, id: r.name ? slugify(r.name) : null, guests: r.guests, mine: r.mine };
      s.people.push(p); s.guests += r.guests; s.total += 1 + r.guests; if (r.mine) s.mine = p;
      map.set(k, s);
    }
    map.ok = true;
  } catch { map.ok = false; }
  return map;
}
export const rsvpOf = (map, ev) => map.get(key(ev.store, ev.round)) ?? { people: [], guests: 0, total: 0, mine: null };

// Site bookings close this many hours before the tappa starts (his rule): later, players must contact the store.
export const CLOSE_HOURS = 12;
const startOf = (date, time) => { const [h, m] = (time || "23:59").split(":").map(Number), d = parseIso(date); d.setHours(h, m || 0, 0, 0); return d; };
// True when the tappa starts in less than CLOSE_HOURS: the card stays visible but booking/adding friends is refused.
export const isLate = (date, time) => !!date && Date.now() >= startOf(date, time).getTime() - CLOSE_HOURS * 3600e3;

// Is the tappa still open for bookings? Until it starts (store time, else end of the day), and not played yet.
export function isOpen(ev, time) {
  if (!ev.date || ev.players || ev.off) return false;
  const [h, m] = (time || "23:59").split(":").map(Number), start = parseIso(ev.date);
  start.setHours(h, m || 0, 0, 0);
  return Date.now() < start.getTime();
}

const people = n => `${n} ${n === 1 ? "persona" : "persone"}`;
const friends = n => `${n} ${n === 1 ? "amico" : "amici"}`;

// For lists (home, calendar, store page), like the likes on Instagram: overlapping faces of who goes
// + "Ci va Mario e altri 6". Nothing when nobody booked: the "Prenotati" button lives on the tappa page.
export function rsvpPill(ev, s, href) {
  if (!s.total) return "";
  const named = s.people.filter(p => p.name), first = s.mine ?? named[0] ?? s.people[0];
  const others = s.total - 1;
  const who = s.mine ? "Ci vai tu" : `Ci va <b>${esc(first.name ?? "un giocatore")}</b>`;
  const rest = others ? ` e ${others === 1 ? "un altro" : `altri ${others}`}` : "";
  const ppl = [first, ...s.people.filter(p => p !== first)].slice(0, 3);
  const pics = ppl.map(p => p.id ? av("p", p.id, p.name) : `<span class="av">?</span>`).join("");
  const tag = href ? "a" : "span";
  return `<${tag} class="rsvp-pill${s.mine ? " on" : ""}"${href ? ` href="${href}"` : ""}><span class="rp-faces">${pics}</span><span>${who}${rest}</span></${tag}>`;
}

// Overlapping faces of who comes (max 6, then "+n").
function faces(s, max = 6) {
  const shown = s.people.slice(0, max);
  const more = s.total - shown.reduce((n, p) => n + 1 + p.guests, 0);
  return `<span class="rsvp-faces">${shown.map(p => p.id ? av("p", p.id, p.name) : `<span class="av">?</span>`).join("")}${more > 0 ? `<span class="av more">+${more}</span>` : ""}</span>`;
}

// Full booking card for the tappa page. ctx: { season, store, round, storeName, date, time, address, fee }.
export function rsvpCard(s, ctx) {
  const me = whoAmI(), back = encodeURIComponent(location.pathname.split("/").pop() + location.search);
  const action = s.mine
    ? `<div class="rsvp-mine"><span class="rsvp-check" aria-hidden="true">✓</span><div><strong>Ci sei!</strong>
        <span>Se cambi idea annulla la prenotazione: il negozio si regola anche su questo numero.</span></div></div>
       <div class="rsvp-guests" role="group" aria-label="Amici che porti">
         <span>Porti qualcuno?<small>Amici senza account, anche chi non ha mai giocato</small></span>
         <span class="stepper"><button type="button" data-g="-1" aria-label="Un amico in meno"${s.mine.guests <= 0 ? " disabled" : ""}>−</button>
           <output>${s.mine.guests ? `+${s.mine.guests}` : "solo io"}</output>
           <button type="button" data-g="1" aria-label="Un amico in più"${s.mine.guests >= MAX_GUESTS ? " disabled" : ""}>+</button></span></div>
       <div class="rsvp-acts"><button type="button" class="btn-alt" data-ics>Aggiungi al calendario</button>
         <button type="button" class="link-btn rsvp-cancel" data-cancel>Annulla la prenotazione</button></div>`
    : !signedIn() ? `<a class="btn-main rsvp-go" href="account.html?back=${back}">Accedi per prenotarti</a>
        <p class="muted rsvp-how">Serve un account da giocatore (gratis, un minuto). Gli amici senza account li aggiungi tu con +1, +2…</p>`
    : !me?.player && me?.stores?.length ? `<p class="muted rsvp-how">Gli account negozio non si prenotano: qui vedi chi ha detto che viene.</p>`
    : !me?.player ? `<a class="btn-main rsvp-go" href="account.html">Collega il tuo nome per prenotarti</a>
        <p class="muted rsvp-how">Nelle Impostazioni scegli il tuo nome in classifica, poi torna qui.</p>`
    : `<button type="button" class="btn-main rsvp-go" data-join>Prenotati</button>
       <p class="muted rsvp-how">Un tocco e sei in lista. Dopo puoi aggiungere amici (+1, +2…) o annullare.</p>`;
  const list = s.people.map(p => `<li${p.mine ? ' class="me"' : ""}>${p.id ? `<a href="giocatore.html?p=${encodeURIComponent(p.id)}">${av("p", p.id, p.name)}${esc(p.name)}${staffMark(p.id)}</a>` : `<span>${av("p", "anonimo", "?")}Giocatore anonimo</span>`}
      ${p.guests ? `<span class="rsvp-plus">+${p.guests}</span>` : ""}</li>`).join("");
  return `<section class="card rsvp" data-rsvp>
    <div class="rsvp-head">
      <div class="rsvp-num"><b>${s.total}</b><small>${s.total === 1 ? "persona prevista" : "persone previste"}${s.guests ? `<br>di cui ${friends(s.guests)}` : ""}</small></div>
      ${s.total ? faces(s) : `<span class="muted">Ancora nessuno: prenotati per primo.</span>`}
    </div>
    <div class="rsvp-act">${action}</div>
    ${s.people.length ? `<details class="rsvp-list"${s.people.length <= 12 ? " open" : ""}><summary>Chi viene (${s.people.length}${s.guests ? ` + ${friends(s.guests)}` : ""})</summary><ol>${list}</ol></details>` : ""}
    <p class="muted rsvp-note">La prenotazione non è obbligatoria e non sostituisce l'iscrizione in negozio: serve a capire quanti saremo. Si chiude 12 ore prima dell'inizio della tappa.</p>
  </section>`;
}

// Wires the card: join, change friends, cancel, calendar. redraw() reloads and re-renders.
let warned = false; // the warning about unofficial bookings was closed (this page view)
export function bindRsvpCard(root, ctx, s, redraw) {
  const card = root.querySelector("[data-rsvp]"); if (!card) return;
  const say = msg => { card.querySelector(".rsvp-err")?.remove(); card.querySelector(".rsvp-act").insertAdjacentHTML("beforeend", `<p class="rsvp-err" role="alert">${esc(msg)}</p>`); };
  const call = async (fn, args) => {
    card.querySelectorAll("button").forEach(b => (b.disabled = true));
    try { const { rpc } = await import("./sb.js?v=299"); await rpc(fn, { p_season: ctx.season, p_store: ctx.store, p_round: ctx.round, ...args }); await redraw(); }
    catch (e) { card.querySelectorAll("button").forEach(b => (b.disabled = false)); say(e.message); }
  };
  // Bookings are not official yet (stores don't see them): the first tap shows a warning; once it is closed
  // with the X, a tap books. Remove this when the stores use the bookings.
  // Less than 12 hours to the start: no booking and no more friends on the site, only a note to contact the store.
  const late = () => {
    if (!isLate(ctx.date, ctx.time)) return false;
    card.querySelector(".rsvp-warn")?.remove();
    card.querySelector(".rsvp-act").insertAdjacentHTML("afterbegin", `<div class="rsvp-warn" role="alert">
      <button type="button" class="rsvp-warn-x" aria-label="Chiudi l'avviso"><svg class="ico-x" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>
      <strong><span aria-hidden="true">⚠</span> Prenotazioni sul sito chiuse</strong>
      <p>Sul sito ci si può prenotare fino a 12 ore prima dell'inizio della tappa.</p>
      <p><b>Per giocare chiama o scrivi direttamente a ${esc(ctx.storeName ?? "il negozio")}.</b></p>
      ${ctx.store ? `<a href="negozio.html?s=${encodeURIComponent(ctx.store)}">Contatti del negozio →</a>` : ""}</div>`);
    card.querySelector(".rsvp-warn-x").onclick = () => card.querySelector(".rsvp-warn").remove();
    return true;
  };
  card.querySelector("[data-join]")?.addEventListener("click", () => {
    if (late()) return;
    if (warned) return call("rsvp_set", { p_guests: 0 });
    if (card.querySelector(".rsvp-warn")) return;
    card.querySelector(".rsvp-act").insertAdjacentHTML("afterbegin", `<div class="rsvp-warn" role="alert">
      <button type="button" class="rsvp-warn-x" aria-label="Chiudi l'avviso"><svg class="ico-x" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>
      <strong><span aria-hidden="true">⚠</span> Attenzione: le prenotazioni non sono ancora ufficiali</strong>
      <p><b>In futuro le prenotazioni sul sito saranno valide in tutti i negozi della lega.</b></p>
      <p>Per ora però il negozio non le riceve e non ti tiene il posto: per essere sicuro di giocare, contatta direttamente ${esc(ctx.storeName ?? "il negozio")}.</p>
      ${ctx.store ? `<a href="negozio.html?s=${encodeURIComponent(ctx.store)}">Contatti del negozio →</a>` : ""}
      <p class="rsvp-warn-after">Chiudi questo avviso con la ✕ se vuoi prenotarti comunque sul sito.</p></div>`);
    card.querySelector(".rsvp-warn-x").onclick = () => { warned = true; card.querySelector(".rsvp-warn").remove(); card.querySelector("[data-join]")?.focus(); };
  });
  card.querySelectorAll("[data-g]").forEach(b => b.addEventListener("click", () =>
    (b.dataset.g > 0 && late()) || call("rsvp_set", { p_guests: Math.max(0, Math.min(MAX_GUESTS, (s.mine?.guests ?? 0) + Number(b.dataset.g))) })));
  card.querySelector("[data-cancel]")?.addEventListener("click", e => {
    const b = e.currentTarget;
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Sicuro? Tocca di nuovo per annullare"; return; }
    call("rsvp_cancel", {});
  });
  card.querySelector("[data-ics]")?.addEventListener("click", () => downloadIcs(ctx));
}

// .ics file for the phone/computer calendar (times in Rome, 4 hours).
export function downloadIcs(ctx) {
  const d = ctx.date.replace(/-/g, ""), [h, m] = (ctx.time || "20:00").split(":").map(Number);
  const t = (hh, mm) => `${String(hh).padStart(2, "0")}${String(mm).padStart(2, "0")}00`;
  const end = Math.min(h + 4, 23);
  const txt = s => String(s ?? "").replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lega Pauper Roma//IT", "BEGIN:VEVENT",
    `UID:lpr-${ctx.season}-${ctx.store}-${ctx.round}@legapauperroma.it`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART;TZID=Europe/Rome:${d}T${t(h, m || 0)}`, `DTEND;TZID=Europe/Rome:${d}T${t(end, m || 0)}`,
    `SUMMARY:${txt(`Tappa ${ctx.round} LPR · ${ctx.storeName}`)}`, ctx.address ? `LOCATION:${txt(ctx.address)}` : "",
    `DESCRIPTION:${txt(`Lega Pauper Roma${ctx.fee ? ` · iscrizione ${ctx.fee}` : ""}\n${location.href}`)}`,
    "BEGIN:VALARM", "TRIGGER:-PT3H", "ACTION:DISPLAY", "DESCRIPTION:Tappa LPR", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].filter(Boolean).join("\r\n");
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([ics], { type: "text/calendar" })), download: `tappa-${ctx.store}-${ctx.round}.ics` });
  document.body.append(a); a.click(); a.remove();
}

// Home reminder: the tappe you booked, nearest first, each linking to its page.
export function myRsvps(map, d, info, today) {
  const mine = [...map].filter(([, s]) => s.mine).map(([k, s]) => ({ ev: d.events.find(e => e.id === k), s }))
    .filter(x => x.ev && x.ev.date >= today && !x.ev.players).sort((a, b) => a.ev.date.localeCompare(b.ev.date));
  if (!mine.length) return "";
  return `<section class="my-rsvp" aria-label="Le tue prenotazioni"><h2>Le tue prenotazioni</h2>${mine.map(({ ev, s }) => {
    const dt = parseIso(ev.date), i = info[ev.store] ?? {}, days = Math.round((dt - parseIso(today)) / 864e5);
    const when = days === 0 ? "Oggi" : days === 1 ? "Domani" : `Tra ${days} giorni`;
    return `<a class="card mr-item" href="tappa.html?e=${encodeURIComponent(ev.id)}">
      <span class="pe-date"><b>${dt.getDate()}</b>${esc(dt.toLocaleDateString(locale, { month: "short" }).replace(".", ""))}</span>
      <span class="mr-main"><strong>${esc(d.storeName[ev.store])} · Tappa ${ev.round}</strong>
        <span>${esc(dt.toLocaleDateString(locale, { weekday: "long" }))}${i.time ? ` ore ${esc(i.time)}` : ""} · ${s.mine.guests ? `tu + ${friends(s.mine.guests)}` : "ci sei tu"} · ${people(s.total)} in tutto</span></span>
      <span class="mr-when">${when}</span></a>`;
  }).join("")}</section>`;
}
