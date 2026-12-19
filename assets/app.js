// Shared helpers for every page: data loading, header/footer, date formatting.
import { langPicker, bindLangPicker, startTranslation, locale, lang } from "./i18n.js?v=302";
export { t, locale, lang } from "./i18n.js?v=302";
import { postHtml, bodyText } from "./richtext.js?v=302";
const NAV = [
  ["index.html", "Bacheca"],
  ["annunci.html", "Annunci"],
  ["classifiche.html", "Classifiche", ["giocatore.html"]],
  ["calendario.html", "Calendario"],
  ["negozio.html", "Negozi", ["tappa.html"]],
  ["metagame.html", "Metagame"],
  ["halloffame.html", "Albo d'oro"],
  ["staff.html", "Staff"],
  ["regolamento.html", "Regolamento"],
];
// Always visible in the bar on wide screens (the rest is in the menu).
const KEY = ["classifiche.html", "calendario.html", "negozio.html"];

// Roman line icons for the menu and the area tabs (gold strokes, currentColor).
const ICON = {
  install: "M7 3.5h10a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5z M12 7.5v7 M9 11.5l3 3 3-3 M10.5 17.5h3",
  bacheca: "M6.5 7h11v10h-11z M6.5 9.3 3 12l3.5 2.7 M17.5 9.3 21 12l-3.5 2.7 M9 10.5h6 M9 13.5h4",
  cornu: "M17.2 3.6c2.4 4.6.8 11.6-4.2 14.1-4 2-8.4.3-9.6-3.2-1-3 .8-5.8 3.6-6.2 2.4-.3 4.1 1.4 4 3.3-.1 1.4-1.1 2.2-2.2 2.1 M21.2 5.4c1.4 6-1.6 12.8-7 15.1-5.6 2.4-11.6-.2-12.6-5.6 M17.2 3.6l4-1.2v3 M8.8 13.7l-.6.9",
  signum: "M12 2.5v19 M10.6 4.6 12 2.5l1.4 2.1 M8 6.5h8 M8 6.5v1.6 M16 6.5v1.6 M12 9.3a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 1 0 0-3.6z M12 14.3a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 1 0 0-3.6z M9.5 21.5h5",
  miliarium: "M6.5 21h11 M8 21V8.5a4 4 0 0 1 8 0V21 M10.3 10.5h3.4 M10.3 13.5h3.4 M10.3 16.5h3.4",
  scutum: "M5 4.5h7a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18V6A1.5 1.5 0 0 1 5 4.5z M8.5 10.3a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 1 0 0-3.4z M8.5 4.5v5.8 M8.5 13.7v5.8 M15.5 15.5 21 3.5 M14 14.6l3.2 1.8 M15.5 15.5l-1.3 2.9",
  tabula: "M4 5h12v14H4z M6.5 7.5h7v9h-7z M8 10h4 M8 12.5h3 M14.5 20.5 20.5 4 M20.5 4l.4 1.8",
  tabulae: "M3.5 20.5V8.5a4 4 0 0 1 8 0v12z M12.5 20.5V8.5a4 4 0 0 1 8 0v12z M5.8 10.5h3.4 M5.8 13.5h3.4 M5.8 16.5h3.4 M14.8 10.5h3.4 M14.8 13.5h3.4 M14.8 16.5h3.4",
  aquila: "M12 6a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 1 0 0-2.6z M13.2 7l1.4.4-1.3.5 M12 9.4c-1.1 0-1.8 1.4-1.8 3s.8 2.7 1.8 3.2c1-.5 1.8-1.6 1.8-3.2s-.7-3-1.8-3z M10.4 11 3.4 3.6 M10.3 11.6 3 7.4 M10.3 12.3 4.2 11 M3.4 3.6C3 5 3 6.3 3 7.4 M3 7.4c.2 1.4.6 2.6 1.2 3.6 M13.6 11l7-7.4 M13.7 11.6l7.3-4.2 M13.7 12.3l6.1-1.3 M20.6 3.6c.4 1.4.4 2.7.4 3.8 M21 7.4c-.2 1.4-.6 2.6-1.2 3.6 M11.2 15.4 10.2 18.5 M12.8 15.4l1 3.1 M8 18.5h8",
};
const ICON2 = {
  taberna: "M3 10h18 M4.6 4.8h14.8L21 10 M3 10l1.6-5.2 M9.2 4.8 8.8 10 M14.8 4.8l.4 5.2 M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0 M4.6 12.6V20h14.8v-7.4 M13.6 20v-5h3v5 M7.2 14.8h3.6v3H7.2z M2.5 20h19",
  turba: "M12 6.2a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 1 0 0-4.8z M7.4 19.8c0-3.2 2-5.2 4.6-5.2s4.6 2 4.6 5.2 M5.8 8.2a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 1 0 0-3.8z M18.2 8.2a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 1 0 0-3.8z M2.5 18.3c0-2.5 1.4-4 3.3-4 .9 0 1.6.3 2.2.8 M21.5 18.3c0-2.5-1.4-4-3.3-4-.9 0-1.6.3-2.2.8",
};
Object.assign(ICON, ICON2);
ICON.laurus = "M8.6 20.5C4.8 18.6 3 15 3.4 10.6 M15.4 20.5c3.8-1.9 5.6-5.5 5.2-9.9 M5 17.8c-1.6.2-2.6-.4-3-1.4 1.2-.6 2.3-.4 3 .4z M3.8 14.4c-1.5-.3-2.3-1.2-2.4-2.3 1.3-.2 2.3.4 2.7 1.3z M3.6 11c-1.2-.8-1.6-1.9-1.4-3 1.3.1 2 .9 2.1 2z M19 17.8c1.6.2 2.6-.4 3-1.4-1.2-.6-2.3-.4-3 .4z M20.2 14.4c1.5-.3 2.3-1.2 2.4-2.3-1.3-.2-2.3.4-2.7 1.3z M20.4 11c1.2-.8 1.6-1.9 1.4-3-1.3.1-2 .9-2.1 2z M6.6 19.6c-1 1-2.1 1.2-3.1.8.5-1.1 1.6-1.5 2.6-1.3z M17.4 19.6c1 1 2.1 1.2 3.1.8-.5-1.1-1.6-1.5-2.6-1.3z";
const NAV_ICON = { "index.html": "bacheca", "annunci.html": "cornu", "classifiche.html": "signum", "calendario.html": "miliarium", "negozio.html": "taberna", "halloffame.html": "laurus",
  "metagame.html": "scutum", "staff.html": "turba", "regolamento.html": "tabulae" };
const ni = k => ICON[k] ? `<svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>` : "";
// Account button (top right): your profile picture when signed in (cached, then refreshed).
// Staff, admin and store accounts get a curved legend on the bottom of the circle, like a coin.
const ROLE_RING = { owner: ["ADMIN", "admin"], staff: ["STAFF", "staff"], store: ["NEGOZIO", "store"] };
function accountIcon(here) {
  const signedIn = !!localStorage.getItem("lpr-session");
  const label = !signedIn ? "Accedi" : whoAmI()?.storeOnly ? "Area negozio" : "Il mio profilo";
  const pic = signedIn && localStorage.getItem("lpr-avatar");
  const home = (signedIn && localStorage.getItem("lpr-home")) || "account.html";
  const mine = here === "account.html" || (signedIn && home === here + location.search);
  const me = signedIn ? whoAmI() : null;
  const ring = me && (ROLE_RING[me.role] ?? (me.stores?.length ? ROLE_RING.store : null));
  // Text runs on the bottom arc from left to right, letters upright (tops towards the centre).
  const legend = ring ? `<svg class="acct-ring" viewBox="0 0 58 58" aria-hidden="true">
      <path d="M5.8 35.2A24 24 0 0 0 52.2 35.2" class="edge"/><path d="M5.8 35.2A24 24 0 0 0 52.2 35.2" class="band"/>
      <path id="acctArc" d="M3.7 35.8A26.2 26.2 0 0 0 54.3 35.8" fill="none"/>
      <text><textPath href="#acctArc" startOffset="50%" text-anchor="middle">${ring[0]}</textPath></text></svg>` : "";
  return `<a class="acct${signedIn ? " on" : ""}${ring ? ` ring ring-${ring[1]}` : ""}" href="${esc(home)}" aria-label="${label}${ring && !me?.storeOnly ? ` (${ring[0].toLowerCase()})` : ""}" title="${label}"${mine ? ' aria-current="page"' : ""}>${
    pic ? `<img src="${esc(pic)}" alt="" width="44" height="44">` : `<svg class="acct-ph" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>`}${legend}</a>`;
}
// Priority tabs right after the logo: your admin/staff area and your store(s).
function roleTabs(here) {
  const me = localStorage.getItem("lpr-session") ? whoAmI() : null;
  if (!me) return "";
  const cur = (href, on) => on ? ' aria-current="page"' : "";
  const q = new URLSearchParams(location.search).get("s");
  const tabs = [];
  if (me.role) tabs.push(`<a class="role-tab" href="admin.html"${cur("", here === "admin.html")}>${ni(me.role === "owner" ? "aquila" : "tabula")}<span class="rt-pre">Area</span><span class="rt-n">${me.role === "owner" ? "admin" : "staff"}</span></a>`);
  for (const st of me.storeOnly ? [] : me.storeInfo ?? (me.stores ?? []).map(id => ({ id, name: id }))) {
    const logo = st.logo ? `<img src="${esc(st.logo)}" alt="" width="20" height="20">` : "";
    tabs.push(`<a class="role-tab store-tab" href="gestione.html?s=${encodeURIComponent(st.id)}"${cur("", here === "gestione.html" && q === st.id)}>${logo}<span>${esc(st.name)}</span></a>`);
  }
  return tabs.join("");
}
function drawRoleTabs() {
  const header = document.querySelector("header.site"); if (!header) return;
  const here = location.pathname.split("/").pop() || "index.html";
  const html = roleTabs(here);
  header.querySelectorAll(".role-tabs").forEach(n => { n.innerHTML = html; n.hidden = !html; });
}
// Works out (and caches) who the signed-in user is: avatar, home page, own player/store.
export async function refreshAccountIcon() {
  const user = JSON.parse(localStorage.getItem("lpr-session") || "null")?.user;
  if (!user) { localStorage.removeItem("lpr-home"); localStorage.removeItem("lpr-me"); return null; }
  try {
    const { api } = await import("./sb.js?v=302");
    const [[c], admin, stores] = await Promise.all([
      api(`player_claims?user_id=eq.${user.id}&status=eq.approved&select=players(id,name,avatar_url,hidden)`),
      api(`admins?user_id=eq.${user.id}&select=role`), api(`store_members?user_id=eq.${user.id}&select=store_id,stores(name,logo_url)`)]);
    const pl = c?.players;
    // Your icon always opens your player profile (panel and store are header tabs);
    // accounts without a player name go to the settings.
    // A store-only account (no player name, no staff role, one store) gets ONE icon: its logo, opening the store area
    // (his rule 12/12: no separate store tab next to it).
    const storeOnly = !(pl && !pl.hidden) && !admin.length && stores.length === 1;
    const home = pl && !pl.hidden ? `giocatore.html?p=${encodeURIComponent(slugify(pl.name))}`
      : storeOnly ? `gestione.html?s=${encodeURIComponent(stores[0].store_id)}`
      : "account.html";  // panel and store are header tabs: no duplicate shortcut on the icon
    const me = { player: pl ? { id: pl.id, slug: slugify(pl.name), name: pl.name } : null, stores: stores.map(x => x.store_id), role: admin[0]?.role ?? null, storeOnly,
      storeInfo: stores.map(x => ({ id: x.store_id, name: x.stores?.name ?? x.store_id, logo: x.stores?.logo_url ?? null })) };
    const meJson = JSON.stringify(me), meChanged = meJson !== localStorage.getItem("lpr-me");
    localStorage.setItem("lpr-me", meJson);
    // Players show their photo; store accounts without a player name their store logo.
    const url = pl?.avatar_url ?? (!admin.length && stores.length ? stores[0].stores?.logo_url : null) ?? null;
    const changed = meChanged || url !== localStorage.getItem("lpr-avatar") || home !== localStorage.getItem("lpr-home");
    url ? localStorage.setItem("lpr-avatar", url) : localStorage.removeItem("lpr-avatar");
    localStorage.setItem("lpr-home", home);
    const a = document.querySelector("header.site .acct");
    if (a && changed) a.outerHTML = accountIcon(location.pathname.split("/").pop());
    if (meChanged) drawRoleTabs();
    return home;
  } catch { return localStorage.getItem("lpr-home"); /* keep the cached icon */ }
}
export const whoAmI = () => JSON.parse(localStorage.getItem("lpr-me") || "null");

// ADMIN badge: the metallic sweep always runs to the end, even if the pointer leaves early.
document.addEventListener("pointerover", e => e.target.closest?.(".staff-tag.lead, .champ-tag, .geddon-tag")?.classList.add("shine"));
document.addEventListener("animationend", e => { if (e.animationName === "metal-sweep") e.target.classList.remove("shine"); });

// Detail pages add their own steps: setCrumbs([["Negozi", "negozio.html"], ["Il Covo del Nerd"]]).
export function setCrumbs(steps) {
  let c = document.querySelector(".crumbs");
  if (!c) { const main = document.querySelector("main"); if (!main) return;
    main.insertAdjacentHTML("afterbegin", `<nav class="crumbs" aria-label="Sei qui"></nav>`); c = main.firstElementChild; }
  c.innerHTML = `<a href="index.html">Bacheca</a>` + steps.map(([label, href], i) => ` <span aria-hidden="true">›</span> ` +
    (href && i < steps.length - 1 ? `<a href="${esc(href)}">${esc(label)}</a>` : `<span aria-current="page">${esc(label)}</span>`)).join("");
}
// Search in the menu: players (this season and the archive) and stores, loaded the first time the menu opens.
let menuSearchReady = false;
// Every visible player name in the DB (also people who signed up but never played).
// The API returns at most 1000 rows per request: read it in pages.
let playerNames = null;
export function loadPlayerNames() {
  return playerNames ??= (async () => {
    const { SUPABASE_URL, SUPABASE_KEY } = await import("./supabase-config.js?v=302");
    const out = [];
    for (let off = 0; off < 20000; off += 1000) {
      const page = await fetch(`${SUPABASE_URL}/rest/v1/players?select=name&hidden=eq.false&order=name&limit=1000&offset=${off}`, { headers: { apikey: SUPABASE_KEY } }).then(r => r.ok ? r.json() : []);
      out.push(...page); if (page.length < 1000) break;
    }
    return out;
  })().catch(() => []);
}
async function menuSearch() {
  if (menuSearchReady) return; menuSearchReady = true;
  const input = document.getElementById("navFind"); if (!input) return;
  const items = [];
  suggest(input, items);
  try {
    const [stores, players, hist] = await Promise.all([
      loadStoreInfo().catch(() => ({})),
      loadPlayerNames(),
      loadHistory()]);
    for (const [id, x] of Object.entries(stores)) if (x?.name) items.push({ name: x.name, href: `negozio.html?s=${encodeURIComponent(id)}`, tag: ` <span class="muted">· negozio</span>`, av: av("s", id, x.name) });
    const seen = new Set();
    for (const { name } of players) { const id = slugify(name); seen.add(id); items.push({ name, href: `giocatore.html?p=${encodeURIComponent(id)}`, av: av("p", id, name) }); }
    for (const [id, name] of Object.entries(hist.names ?? {})) if (!seen.has(id) && !id.startsWith("anonimo"))
      items.push({ name, href: `giocatore.html?p=${encodeURIComponent(id)}`, tag: ` <span class="muted">· stagioni passate</span>`, av: av("p", id, name) });
  } catch { /* search is optional */ }
}
// Bottom of the menu: how many people signed up, and how many are on the site now (last hour). rpc site_stats.
async function menuStats(el) {
  if (!el || el.dataset.done) return; el.dataset.done = 1;
  try {
    const n = await swr("site-stats", async () => {
      const { SUPABASE_URL, SUPABASE_KEY } = await import("./supabase-config.js?v=302");
      const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/site_stats`, { method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: "{}" });
      if (!r.ok) throw new Error(r.status); return r.json();
    }, 10 * 60e3);
    if (!n?.members) return;
    el.innerHTML = `${n.online ? `<span class="live-dot" aria-hidden="true"></span><b>${n.online}</b> online · ` : ""}<b>${n.members}</b> iscritti alla community`;
    el.hidden = false;
  } catch { /* optional */ }
}
// Season names are stored in English ("Winter 2027"): shown in Italian everywhere, without touching the data.
const SEASON_IT = { Winter: "Inverno", Spring: "Primavera", Autumn: "Autunno" };
const SEASON_RE = /\b(Winter|Spring|Autumn)(?= (?:\d{4}|[MDCLXVI]+)\b)/g;
export const seasonIt = t => String(t).replace(SEASON_RE, m => SEASON_IT[m]);
// Badges (champion titles, STAFF, ADMIN): a tap or click shows a small note with what they mean.
// Badges often sit inside a link to the profile: the tap shows the note instead of opening it.
let tipEl = null;
const closeTip = () => { tipEl?.remove(); tipEl = null; };
function badgeTips() {
  document.addEventListener("click", e => {
    const b = e.target.closest?.("[data-tip]");
    if (!b) { if (!e.target.closest?.(".badge-tip")) closeTip(); return; }
    e.preventDefault(); e.stopPropagation();
    if (tipEl?._for === b) return closeTip();
    closeTip();
    tipEl = document.createElement("div"); tipEl.className = "badge-tip"; tipEl.setAttribute("role", "tooltip"); tipEl._for = b;
    tipEl.textContent = lang === "it" ? seasonIt(b.dataset.tip) : b.dataset.tip;
    document.body.append(tipEl);
    const r = b.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8);
    const below = r.bottom + h + 10 < innerHeight;
    tipEl.style.left = `${left + scrollX}px`; tipEl.style.top = `${(below ? r.bottom + 8 : r.top - h - 8) + scrollY}px`;
    tipEl.style.setProperty("--ax", `${r.left + r.width / 2 - left}px`); tipEl.classList.add(below ? "below" : "above");
  }, true);
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeTip(); });
  addEventListener("resize", closeTip);
}
function italianSeasons(root) {
  if (root.nodeType === 3) { if (SEASON_RE.test(root.data)) root.data = seasonIt(root.data); SEASON_RE.lastIndex = 0; return; }
  if (root.nodeType !== 1 || root.closest?.("textarea, script, style, [contenteditable]")) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    SEASON_RE.lastIndex = 0;
    if (SEASON_RE.test(n.data) && !n.parentElement?.closest("textarea, script, style, [contenteditable]")) n.data = seasonIt(n.data);
  }
  SEASON_RE.lastIndex = 0;
}
// "dall'Inverno 2026", "nella Primavera 2027": Italian article + preposition before a season name.
const PREP = { da: ["dall'", "dalla "], in: ["nell'", "nella "], di: ["dell'", "della "] };
export const seasonWith = (prep, name) => { const n = seasonIt(name); return PREP[prep][/^[AEIOU]/i.test(n) ? 0 : 1] + n; };
// Glossary link for a league term (definitions in regolamento.html#glossario).
export const gl = (id, label) => `<a class="gl" href="regolamento.html#g-${id}" title="Cosa vuol dire?">${label}</a>`;
// Shrinks the bar one step at a time until nothing overlaps (labels change length with the language).
function fitBar() {
  const header = document.querySelector("header.site"), bar = header?.querySelector(".bar"); if (!bar) return;
  // Every item of the bar, left to right: each must end before the next begins, the last inside the bar.
  const fits = () => {
    const items = [...bar.querySelectorAll(".bar-l > *, nav.main > a, .bar-r .role-tabs > *, .bar-r > .lang, .bar-r > .acct")]
      .map(e => e.getBoundingClientRect()).filter(r => r.width > 0);
    const box = bar.getBoundingClientRect();
    return items.every((r, i) => (i ? r.left >= items[i - 1].right - 1 : r.left >= box.left - 1)) && items.at(-1).right <= box.right + 1;
  };
  for (let i = 1; i <= 6; i++) header.classList.remove(`fit-${i}`);
  for (let i = 1; i <= 6 && !fits(); i++) header.classList.add(`fit-${i}`);
}
let fitQueued = false;
const queueFit = () => { if (fitQueued) return; fitQueued = true; requestAnimationFrame(() => { fitQueued = false; fitBar(); }); };
// New league posts (his request): a dot on the burger and on "Annunci" until annunci.html is opened.
// What was seen is kept in this browser (localStorage lpr-news-seen). First visit: posts of the last 14 days count as new.
const SEEN_KEY = "lpr-news-seen";
// "Pinging" post (owner only sets posts.pinned): a window in front of every page, for everyone.
// Closed with the X it stays away for 3 sessions (a session = a browser tab visit, sessionStorage), then comes back.
function countSession() {
  let n = Number(localStorage.getItem("lpr-sessions") || 0);
  if (!sessionStorage.getItem("lpr-sess")) { sessionStorage.setItem("lpr-sess", "1"); localStorage.setItem("lpr-sessions", ++n); }
  return n;
}
async function pingBanner(header, here) {
  if (["admin.html", "gestione.html"].includes(here)) return;
  const n = countSession();
  try {
    const { SUPABASE_URL, SUPABASE_KEY } = await import("./supabase-config.js?v=302");
    const res = await fetch(`${SUPABASE_URL}/rest/v1/posts?published=eq.true&pinned=eq.true&store_id=is.null&select=id,title,kind,body,media,starts_at&order=created_at.desc&limit=1`, { headers: { apikey: SUPABASE_KEY } });
    const [p] = res.ok ? await res.json() : [];
    if (!p) return;
    const seen = JSON.parse(localStorage.getItem("lpr-ping") || "{}");
    if (seen.id === p.id && n - seen.at < 3) return;
    if (here === "annunci.html" && location.hash === `#post-${p.id}`) return;
    // A window in front of the page: the post's poster (first photo), title, a few lines and "Leggi l'annuncio".
    const img = (Array.isArray(p.media) ? p.media : []).find(m => m?.type === "image" && /^https:\/\//.test(m.url ?? ""));
    const txt = bodyText(p.body ?? "").replace(/\s+/g, " ").trim();
    const d = p.starts_at ? new Date(p.starts_at) : null;
    const box = document.createElement("div");
    box.className = "ping-modal"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", p.title);
    box.innerHTML = `<div class="ping-card">
        <button type="button" class="ping-x" aria-label="Chiudi l'annuncio"><svg class="ico-x" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>
        ${img ? `<a class="ping-img" href="annunci.html#post-${esc(p.id)}"><img src="${esc(img.url)}" alt=""></a>` : ""}
        <div class="ping-body">
          <span class="ping-kind"><svg class="ping-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h3l7 4.5v-13L7 10H4z M17.5 9a4 4 0 0 1 0 6 M7.5 14.5l1.2 5h2.3l-1-4.2"/></svg>${KIND[p.kind] ?? "Annuncio"}</span>
          <h2>${esc(p.title)}</h2>
          ${d ? `<p class="ping-when">${esc(d.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" }))} · ore ${esc(d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }))}</p>` : ""}
          ${txt ? `<p class="ping-txt">${esc(txt.length > 220 ? txt.slice(0, 220).replace(/\s\S*$/, "") + "…" : txt)}</p>` : ""}
          <div class="ping-acts"><a class="btn-main" href="annunci.html#post-${esc(p.id)}">Leggi l'annuncio</a><button type="button" class="btn-alt ping-later">Chiudi</button></div>
        </div></div>`;
    const key = e => { if (e.key === "Escape") close(); };
    const close = () => { localStorage.setItem("lpr-ping", JSON.stringify({ id: p.id, at: n })); box.remove(); document.removeEventListener("keydown", key); document.documentElement.classList.remove("ping-open"); };
    box.addEventListener("click", e => { if (e.target === box || e.target.closest(".ping-x, .ping-later")) close(); else if (e.target.closest("a")) close(); });
    document.addEventListener("keydown", key);
    document.body.append(box); document.documentElement.classList.add("ping-open");
    requestAnimationFrame(() => { box.classList.add("on"); box.querySelector(".btn-main").focus({ preventScroll: true }); });
  } catch { /* the banner is optional */ }
}
async function newsDot(header, burger, here) {
  try {
    if (here === "annunci.html") { localStorage.setItem(SEEN_KEY, new Date().toISOString()); return; }
    const seen = localStorage.getItem(SEEN_KEY) ?? new Date(Date.now() - 14 * 864e5).toISOString();
    const { SUPABASE_URL, SUPABASE_KEY } = await import("./supabase-config.js?v=302");
    // League posts and store posts (not of hidden stores), newer than the last visit to Annunci.
    const [res, hide] = await Promise.all([fetch(`${SUPABASE_URL}/rest/v1/posts?published=eq.true&created_at=gt.${encodeURIComponent(seen)}&select=store_id,created_at&order=created_at.desc&limit=30`, { headers: { apikey: SUPABASE_KEY } }), hiddenStores()]);
    if (!res.ok) return;
    const fresh = (await res.json()).filter(p => !hide.has(p.store_id)); if (!fresh.length) return;
    header.querySelector('.mnav a[href="annunci.html"]')?.insertAdjacentHTML("beforeend", '<span class="news-dot" aria-hidden="true"></span><span class="news-new">nuovo</span>');
    // The dot on the burger goes away the first time the menu is opened (his rule 15/12).
    if (fresh[0].created_at <= (localStorage.getItem("lpr-news-burger") ?? "")) return;
    burger.insertAdjacentHTML("beforeend", '<span class="news-dot" aria-hidden="true"></span>');
    burger.setAttribute("aria-label", "Menu, ci sono nuovi annunci");
    burger.addEventListener("click", () => {
      localStorage.setItem("lpr-news-burger", new Date().toISOString());
      burger.querySelector(".news-dot")?.remove(); burger.setAttribute("aria-label", "Menu");
    }, { once: true });
  } catch { /* no dot */ }
}

// Install the site as an app (home screen on phones, app window on computers). His request 10/12.
let installEvt = null;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; });
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
function installHelp() {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const safari = /Safari/.test(ua) && !/Chrome|CriOS|FxiOS|EdgiOS|Edg\/|OPR/.test(ua);
  if (ios) return safari ? "Tocca il pulsante Condividi (il quadrato con la freccia in su), poi «Aggiungi alla schermata Home»."
    : "Apri il sito in Safari, tocca Condividi (il quadrato con la freccia in su), poi «Aggiungi alla schermata Home».";
  if (/Android/.test(ua)) return "Apri il menu del browser (i tre puntini in alto a destra) e tocca «Installa app» o «Aggiungi a schermata Home».";
  if (safari) return "In Safari apri il menu File e scegli «Aggiungi al Dock».";
  if (/Firefox/.test(ua)) return "Firefox non permette di installare i siti: apri legapauperroma.it con Chrome, Edge o Safari.";
  return "Clicca l'icona di installazione a destra nella barra dell'indirizzo, oppure apri il menu del browser e scegli «Installa Lega Pauper Roma».";
}
export const isInstalled = () => matchMedia("(display-mode: standalone)").matches || !!navigator.standalone;
// Binds an "install" button: the browser's own prompt where there is one, else the steps for this device in help.
export function installButton(btn, help, done = () => {}) {
  btn.onclick = async e => {
    e.stopPropagation();
    if (installEvt) { installEvt.prompt(); const r = await installEvt.userChoice.catch(() => null); installEvt = null; if (r?.outcome === "accepted") done(); return; }
    help.textContent = installHelp(); help.hidden = !help.hidden;
  };
}
// Home page banner, only for signed-in people, never again once closed (his rule). Fixed button in Impostazioni.
const BANNER_KEY = "lpr-install-banner";
function installBanner(here) {
  if (here !== "index.html" || isInstalled() || !localStorage.getItem("lpr-session") || localStorage.getItem(BANNER_KEY)) return;
  const main = document.querySelector("main"); if (!main) return;
  main.insertAdjacentHTML("afterbegin", `<div class="card install-banner" role="region" aria-label="Installa l'app">
    <img src="assets/img/icon-192.png" alt="" width="48" height="48">
    <div><b>La lega sempre a portata di mano</b><span>Aggiungi l'icona di LPR al telefono o al computer: il sito si apre come un'app.</span><p class="muted" hidden></p></div>
    <button type="button" class="primary ib-go">Aggiungi</button>
    <button type="button" class="ib-x" aria-label="Chiudi"><svg class="ico-x" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div>`);
  const box = main.querySelector(".install-banner"), close = () => { localStorage.setItem(BANNER_KEY, "1"); box.remove(); };
  box.querySelector(".ib-x").onclick = close;
  installButton(box.querySelector(".ib-go"), box.querySelector("p"), close);
}

export function renderChrome() {
  const here = location.pathname.split("/").pop() || "index.html";
  // The header is declared empty in the HTML (iOS 26 hides its top blur only for a bar present at load).
  let header = document.querySelector("header.site");
  if (!header) { header = document.createElement("header"); header.className = "site"; document.body.prepend(header); }
  const isHere = ([href, , also = []]) => href === here || also.includes(here);
  const link = n => `<a href="${n[0]}"${isHere(n) ? ' aria-current="page"' : ""}>${ni(NAV_ICON[n[0]])}${n[1]}</a>`;
  // Bar: the key pages (wide screens) and the Albo d'oro; the menu has every page and the search.
  // Menu: pages already in the bar are left out (the key pages only on wide screens, where the bar shows them).
  const links = NAV.map(n => n[0] === "halloffame.html" ? "" : KEY.includes(n[0]) ? link(n).replace("<a ", '<a class="in-bar" ') : link(n)).join("");
  const keys = NAV.filter(n => KEY.includes(n[0])).map(n => link(n).replace("<a ", '<a class="key" ')).join("");
  const hof = link(NAV.find(n => n[0] === "halloffame.html")).replace("<a ", `<a class="hof-btn" aria-label="Albo d'oro" `)
    .replace(/<svg class="ni"[\s\S]*?<\/svg>/, "").replace(">Albo d'oro<", "><span>Albo d'oro</span><i class=\"hof-r\"></i><");
  const roles = roleTabs(here);
  header.innerHTML = `<a class="skip" href="#main">Salta al contenuto</a><div class="bar"><div class="bar-l"><button type="button" class="burger" aria-label="Menu" aria-expanded="false" aria-controls="mnav">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
    <a class="brand" href="index.html" aria-label="Lega Pauper Roma, home"><img class="mark" src="assets/img/gladius-mark-sm.webp" alt="" width="55" height="46"><span>LPR</span><img class="wordmark" src="assets/img/wordmark-light.png" alt="" width="339" height="88"></a></div>
    <nav class="main" aria-label="Pagine principali">${keys}${hof}</nav>
    <div class="bar-r"><span class="role-tabs"${roles ? "" : " hidden"}>${roles}</span>${langPicker()}${accountIcon(here)}</div></div>
    <nav class="mnav" id="mnav" aria-label="Menu" hidden><div class="mnav-find"><input type="search" id="navFind" placeholder="Cerca un giocatore o un negozio…" aria-label="Cerca un giocatore o un negozio" autocomplete="off"></div>${links}<p class="mnav-stats" hidden></p></nav>`;
  bindLangPicker(header);
  fitBar();
  addEventListener("resize", queueFit); addEventListener("load", queueFit); document.fonts?.ready.then(queueFit);
  header.addEventListener("load", queueFit, true); // images (logos, photos) change widths without changing the DOM
  new MutationObserver(queueFit).observe(header.querySelector(".bar"), { childList: true, subtree: true, characterData: true });
  const burger = header.querySelector(".burger"), mnav = header.querySelector(".mnav");
  const menu = open => {
    if (open === !mnav.hidden) return;
    mnav.hidden = !open; burger.setAttribute("aria-expanded", open); header.classList.toggle("menu-open", open);
    if (open) { menuSearch(); menuStats(mnav.querySelector(".mnav-stats")); (matchMedia("(hover: hover)").matches ? mnav.querySelector("#navFind") : mnav.querySelector("a"))?.focus(); }
    else if (mnav.contains(document.activeElement)) burger.focus();
  };
  burger.onclick = e => { e.stopPropagation(); menu(mnav.hidden); };
  document.addEventListener("click", e => { if (!mnav.hidden && !mnav.contains(e.target)) menu(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") menu(false); });
  // Keyboard: leaving the menu with Tab closes it.
  mnav.addEventListener("focusout", e => { if (e.relatedTarget && !mnav.contains(e.relatedTarget) && e.relatedTarget !== burger) menu(false); });
  newsDot(header, burger, here);
  installBanner(here);
  pingBanner(header, here);
  // Detail pages (a player, a store, a tappa) show "where am I" with setCrumbs.
  const main = document.querySelector("main"); if (main) main.id ||= "main";
  // Light that follows the mouse on the hovered block (see .card::after in style.css).
  if (matchMedia("(hover: hover)").matches) document.addEventListener("pointermove", e => {
    const c = e.target.closest?.(".card"); if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty("--mx", `${e.clientX - r.left}px`); c.style.setProperty("--my", `${e.clientY - r.top}px`);
  }, { passive: true });
  new MutationObserver(queueAvatars).observe(document.body, { childList: true, subtree: true });
  // Other languages translate the season names themselves (see i18n.js).
  badgeTips();
  if (lang === "it") { italianSeasons(document.body); document.title = seasonIt(document.title);
  new MutationObserver(ms => { for (const m of ms) m.type === "characterData" ? italianSeasons(m.target) : m.addedNodes.forEach(italianSeasons); })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
  new MutationObserver(() => { const t = seasonIt(document.title); if (t !== document.title) document.title = t; })
    .observe(document.querySelector("title") ?? document.head, { childList: true, subtree: true, characterData: true }); }
  refreshAccountIcon();
  const footer = document.createElement("footer");
  footer.className = "site";
  footer.innerHTML = `<img class="foot-mark" src="assets/img/wordmark-dark.png" alt="Lega Pauper Roma" width="369" height="96">
    Progetto no-profit della community<br>
    Contatti: <a href="mailto:legapauperroma@gmail.com">legapauperroma@gmail.com</a> · <a href="staff.html">Staff</a> · <a href="privacy.html">Privacy</a> · <a href="account.html">Il mio account</a><br>
    Fan Content non ufficiale consentito dalla Fan Content Policy. Non approvato né sostenuto da Wizards. Parti del materiale utilizzato sono di proprietà di Wizards of the Coast. ©Wizards of the Coast LLC.`;
  document.body.append(footer);
  startTranslation();
}

// Small lookups that rarely change (staff list, Hall of Fame, photos, store info) are kept in the browser:
// a page uses the saved copy at once and refreshes it in the background for the next page (stale-while-revalidate).
// The panels (admin, gestione) always read fresh data.
const FRESH_PAGES = ["admin.html", "gestione.html"];
function swr(key, fn, maxAge = 6 * 36e5) {
  const k = "lpr-c-" + key, here = location.pathname.split("/").pop();
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(k) || "null"); } catch { /* broken copy */ }
  const fresh = fn().then(v => { try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), v })); } catch { /* full storage */ } return v; });
  if (saved && Date.now() - saved.t < maxAge && !FRESH_PAGES.includes(here)) { fresh.catch(() => {}); return Promise.resolve(saved.v); }
  return fresh.catch(e => { if (saved) return saved.v; throw e; });
}

// Profile pictures saved in the gestionale (kept in the browser for the next page, see swr).
let imagesPromise;
export function loadImages() {
  imagesPromise ??= swr("images", async () => {
    const { SUPABASE_URL, SUPABASE_KEY } = await import("./supabase-config.js?v=302");
    const get = async q => { const r = await fetch(`${SUPABASE_URL}/rest/v1/${q}`, { headers: { apikey: SUPABASE_KEY } }); if (!r.ok) throw new Error(r.status); return r.json(); };
    const [players, stores] = await Promise.all([
      get("players?avatar_url=not.is.null&hidden=eq.false&select=name,avatar_url"), get("stores?select=id,logo_url,cover_url")]);
    return {
      player: Object.fromEntries(players.map(p => [slugify(p.name), p.avatar_url])),
      logo: Object.fromEntries(stores.filter(x => x.logo_url).map(x => [x.id, x.logo_url])),
      cover: Object.fromEntries(stores.filter(x => x.cover_url).map(x => [x.id, x.cover_url])),
    };
  }).catch(() => ({ player: {}, logo: {}, cover: {} }));
  return imagesPromise;
}

// Loads the current season (or ?season=<id>) and adds lookup maps.
export async function loadSeason() {
  getContent("staff").catch(() => {}); getContent("hall-of-fame").catch(() => {});   // in parallel with the season
  let wanted = new URLSearchParams(location.search).get("season");
  if (wanted === "all") wanted = null; // "Tutte le stagioni" (classifiche): the page loads the current season itself
  const current = (await getJson("data/current.json")).season;
  const id = wanted || current.id;
  // Seasons run in the gestionale are computed live; Sheets seasons are static files.
  // A season with no static file (e.g. ?season=2027-spring) is looked up in the gestionale too.
  const fromDb = async () => (await import("./season-db.js?v=302")).loadSeasonFromDb(id);
  const data = !wanted && current.source === "gestionale" ? await fromDb()
    : await getJson(`data/${encodeURIComponent(id)}/season.json`).catch(e => fromDb().catch(() => { throw e; }));
  if (!wanted && data.meta?.season && current.finalTime) data.meta.season.finalTime ??= current.finalTime;
  // A closed season (admin "Chiudi la stagione") is a frozen file: as the current season it still behaves
  // as the season in progress (Finale, qualified players); looked up from the picker it is a past season.
  if (data.meta?.season?.source === "closed" && wanted && wanted !== current.id) data.meta.season.source = "archive";
  // Sheets seasons: invite quotas and Campione are edited by the staff on the site (seasons table),
  // so recompute the invites with them; the file keeps the values of config/sources.json.
  if (data.results && data.meta?.season?.name && !["archive", "closed", "gestionale"].includes(data.meta.season.source)) try {
    const { SUPABASE_URL, SUPABASE_KEY } = await import("./supabase-config.js?v=302");
    const res = await fetch(`${SUPABASE_URL}/rest/v1/seasons?name=eq.${encodeURIComponent(data.meta.season.name)}&select=invites,final_on`, { headers: { apikey: SUPABASE_KEY } });
    const inv = res.ok ? (await res.json())[0]?.invites : null;
    if (inv?.stores && Object.keys(inv.stores).length) {
      const { computeAll } = await import("./league.js?v=302");
      const conf = { stores: inv.stores, viaggiatore: inv.viaggiatore ?? 0, campione: inv.campione ? slugify(inv.campione) : null };
      data.invites = computeAll({ results: data.results, storeIds: data.stores.map(x => x.id), inviteConf: conf }).invites;
    }
  } catch { /* keep the invites in the file */ }
  // Archive seasons: deck names given with a published list win at once (the static file catches up at the next data update).
  if (data.meta?.season?.source === "archive" && data.results) try {
    const { SUPABASE_URL, SUPABASE_KEY } = await import("./supabase-config.js?v=302");
    const res = await fetch(`${SUPABASE_URL}/rest/v1/archive_decklists?season_id=eq.${encodeURIComponent(data.meta.season.id)}&deck_name=not.is.null&select=store_id,round,player_name,deck_name`, { headers: { apikey: SUPABASE_KEY } });
    for (const o of res.ok ? await res.json() : []) {
      const r = data.results.find(x => x.store === o.store_id && x.round === o.round && x.player === slugify(o.player_name)); if (!r) continue;
      const a = data.archetypes.find(x => x.name.toLowerCase() === o.deck_name.toLowerCase()) ?? (data.archetypes.push({ id: slugify(o.deck_name), name: o.deck_name }), data.archetypes.at(-1));
      r.archetype = a.id; r.archetypeRaw = a.name;
    }
  } catch { /* keep the file */ }
  data.storeName = Object.fromEntries(data.stores.map(s => [s.id, s.name]));
  data.playerName = Object.fromEntries(data.players.map(p => [p.id, p.name]));
  // Staff members get a mark next to their name (names from content/staff.json).
  try { (await getContent("staff")).forEach(m => STAFF.set(slugify(m.name), { role: m.role, tag: m.tag })); } catch { /* mark is optional */ }
  // The reigning Campione di Roma (last Hall of Fame entry) gets a golden laurel mark next to the name.
  await loadChampMarks();
  return data;
}

// Past seasons (archive) and the career of every player across them.
// Wrapped (season recap): opens the day after the season's last tappa; archive seasons are always open.
export const wrappedOpensOn = d => d.meta.season.source === "archive" ? "0000-00-00"
  : (last => last ? addDays(last, 1) : null)([d.events.map(e => e.date).filter(Boolean).sort().at(-1), d.meta.season.end].filter(Boolean).sort()[0]);
export const wrappedOpen = d => { const o = wrappedOpensOn(d); return !!o && todayIso() >= o; };
// A banner card that leads to a player's Wrapped.
export const wrappedBanner = (d, id, own) => `<a class="card wr-banner" href="wrapped.html?p=${encodeURIComponent(id)}${d.meta.season.source === "archive" ? `&season=${encodeURIComponent(d.meta.season.id)}` : ""}">
  <span class="wr-b-k">Wrapped ${esc(d.meta.season.name)}</span><strong>${own ? "Il tuo riepilogo della stagione è pronto" : "Il riepilogo della stagione"}</strong><span class="wr-b-go">Guarda →</span></a>`;
export const loadSeasonList = () => getJson("data/seasons.json").catch(() => []);
export const loadHistory = () => getJson("data/history.json").catch(() => ({ seasons: [], names: {}, players: {} }));
// Keeps ?season= on links when looking at a past season.
export const seasonQs = d => d.meta.season.source === "archive" ? `season=${encodeURIComponent(d.meta.season.id)}` : "";
// Season picker: a select that reloads the page on the chosen season (current = no parameter).
// opts.all: the page offers "Tutte le stagioni" (?season=all); opts.all === true means it is the one shown.
export async function seasonPicker(el, d, opts = {}) {
  const list = await loadSeasonList();
  if (list.length < 2) return;
  const cur = opts.all === true ? "all" : d.meta.season.id;
  el.insertAdjacentHTML("afterbegin", `<label class="season-pick"><span class="muted">Stagione</span>
    <select aria-label="Stagione">${"all" in opts ? `<option value="all"${cur === "all" ? " selected" : ""}>Tutte le stagioni</option>` : ""}${list.map(s => `<option value="${esc(s.id)}"${s.id === cur ? " selected" : ""}>${esc(s.name)}${s.current ? " · in corso" : ""}</option>`).join("")}</select></label>`);
  el.querySelector(".season-pick select").onchange = e => {
    const u = new URL(location.href), pick = e.target.value === "all" ? { id: "all" } : list.find(s => s.id === e.target.value);
    if (pick.current) u.searchParams.delete("season"); else u.searchParams.set("season", pick.id);
    u.searchParams.delete("store");
    location.href = u.toString();
  };
  if (cur !== "all" && d.meta.season.source === "archive") el.insertAdjacentHTML("afterend",
    `<p class="archive-note"><strong>Stai guardando l'archivio: ${esc(d.meta.season.name)}</strong>, stagione conclusa. Le date delle tappe e alcuni archetipi non sono stati registrati.
      <a href="${(() => { const u = new URL(location.href); u.searchParams.delete("season"); return esc(u.pathname.split("/").pop() + u.search); })()}">Torna alla stagione in corso →</a></p>`);
}

const STAFF = new Map(); // player id -> { role, tag }: tag (e.g. "ADMIN") replaces the default STAFF mark
export const slugify = s => s.replace(/\s+/g, " ").trim().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// Campione Pauper di Roma marks: "CAMPIONE DI ROMA" for the reigning one, and a permanent mark with
// the titles won (season abbreviated, year in Roman numerals: "PRI MMXXVI") for every past champion.
const CHAMPS = new Map(); // player id -> [{ season, reigning }]
const roman = n => [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]]
  .reduce((acc, [v, r]) => { while (n >= v) { acc += r; n -= v; } return acc; }, "");
const seasonShort = name => {
  const y = +(name.match(/\d{4}/)?.[0] ?? 0);
  const k = /winter|invern/i.test(name) ? "INV" : /spring|primav/i.test(name) ? "PRI" : /autumn|autun/i.test(name) ? "AUT" : "";
  return `${k} ${y ? roman(y) : ""}`.trim();
};
// Paupergeddon top 8 (romani): one mark per placement (like the past champion medals), best first.
const GEDDON = new Map(); // player id -> [{ date, edition, result, deck }]
const gRank = r => r === "1°" ? 1 : r === "2°" ? 2 : /4/.test(r) ? 4 : 8;
export const geddonMark = id => {
  const t = GEDDON.get(id); if (!t) return "";
  // best result first; on a tie the most recent one
  return [...t].sort((a, b) => gRank(a.result) - gRank(b.result) || b.date.localeCompare(a.date)).map(x => {
    const what = x.result === "1°" ? "VINCITORE" : x.result === "2°" ? "FINALISTA" : x.result.toUpperCase();
    const tip = `Paupergeddon ${x.edition} ${x.date.slice(0, 4)} · ${x.result}${x.deck ? ` · ${x.deck}` : ""}`;
    return ` <span class="geddon-tag${x.result === "1°" ? " win" : ""}" data-tip="${esc(tip)}">${what} GEDDON ${roman(+x.date.slice(0, 4))}</span>`;
  }).join("");
};
export const champMark = id => champTitles(id) + geddonMark(id);
const champTitles = id => {
  const t = CHAMPS.get(id); if (!t) return "";
  const now = t.find(x => x.reigning), past = t.filter(x => !x.reigning);
  return (now ? ` <span class="champ-tag" data-tip="Campione Pauper di Roma in carica · ${esc(now.season)}">CAMPIONE DI ROMA</span>` : "")
    + (past.length ? ` <span class="medals">${past.map(x => `<span class="champ-tag past" data-tip="Campione Pauper di Roma · ${esc(x.season)}">${esc(seasonShort(x.season))}</span>`).join("")}</span>` : "");
};
// Staff mark alone (no champion marks): for pages that already show the titles, like the Hall of Fame.
// Champion titles from the Hall of Fame (pages that don't load a season call this directly).
export async function loadChampMarks() {
  try {
    const champs = (await getContent("hall-of-fame")).champions ?? [];
    const hof = await getContent("hall-of-fame");
    GEDDON.clear();
    for (const [date, edition, name, result, deck, sure] of hof.geddon ?? []) {
      if (!name || (!sure && !hof.geddonShowProbable)) continue;
      const id = slugify(name); (GEDDON.get(id) ?? GEDDON.set(id, []).get(id)).push({ date, edition, result, deck });
    }
    CHAMPS.clear();
    champs.forEach(([season, name], i) => { if (!name) return; const id = slugify(name);
      (CHAMPS.get(id) ?? CHAMPS.set(id, []).get(id)).push({ season, reigning: i === champs.length - 1 }); });
  } catch { /* optional */ }
}
export async function loadStaffMarks() {
  try { (await getContent("staff")).forEach(m => STAFF.set(slugify(m.name), { role: m.role, tag: m.tag })); } catch { /* optional */ }
}
export const staffOnly = id => staffMark(id).replace(champMark(id), "");
export const staffMark = (id, withRole = false) => champMark(id) + (!STAFF.has(id) ? ""
  : (({ role, tag }) => ` <span class="staff-tag${tag ? " lead" : ""}" data-tip="${esc(tag ? `${tag[0]}${tag.slice(1).toLowerCase()} LPR` : "Staff LPR")} · ${esc(role)}">${tag ? `${esc(tag)}<i></i>` : "STAFF"}${withRole && !tag ? ` · ${esc(role)}` : ""}</span>`)(STAFF.get(id)));

// Editable content (staff list, Hall of Fame): the version saved from the site wins,
// the JSON file in content/ is the starting point until someone saves.
const contentCache = {};
export function getContent(key) {
  return contentCache[key] ??= swr("content-" + key, async () => {
    try {
      const { SUPABASE_URL, SUPABASE_KEY } = await import("./supabase-config.js?v=302");
      const res = await fetch(`${SUPABASE_URL}/rest/v1/site_content?key=eq.${key}&select=data`, { headers: { apikey: SUPABASE_KEY } });
      const rows = res.ok ? await res.json() : [];
      if (rows[0]?.data) return rows[0].data;
    } catch { /* fall back to the file */ }
    return getJson(`content/${key}.json`);
  });
}

export async function getJson(url) {
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

// Dates are stored as "YYYY-MM-DD" (local Rome date, no time).
export const todayIso = () => isoOf(new Date());
export const isoOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const parseIso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (iso, n) => { const d = parseIso(iso); d.setDate(d.getDate() + n); return isoOf(d); };
// The year is shown only when it isn't the current one.
export const fmtDay = iso => { const d = parseIso(iso);
  return d.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", ...(d.getFullYear() !== new Date().getFullYear() && { year: "numeric" }) }); };

export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function showError(el, err) {
  console.error(err);
  el.innerHTML = `<p class="empty">Dati non disponibili al momento. Riprova tra poco.</p>`;
}

// Link to a store page.
export const storeLink = (id, name) => `<a href="negozio.html?s=${encodeURIComponent(id)}">${av("s", id, name)}${esc(name)}</a>`;

// Search suggestions under an input (replaces <datalist>, which can't show the STAFF mark).
// items: [{ name, href, tag? }]; tag is extra HTML shown after the name.
export function suggest(input, items, onPick = it => (location.href = it.href)) {
  const norm = t => t.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const box = document.createElement("ul");
  box.className = "suggest"; box.hidden = true;
  input.parentElement.classList.add("suggest-wrap");
  input.after(box);
  input.removeAttribute("list");
  let shown = [];
  const draw = () => {
    const q = norm(input.value);
    shown = q.length < 2 ? [] : items.filter(it => { const n = norm(it.name); return n.includes(q) || q.split(/\s+/).every(w => n.includes(w)); }) // "gabriele tafani" finds "Gabriele William Tafani"
      .sort((a, b) => norm(a.name).startsWith(q) === norm(b.name).startsWith(q) ? a.name.localeCompare(b.name) : norm(a.name).startsWith(q) ? -1 : 1)
      .slice(0, 8);
    box.innerHTML = shown.map((it, i) => `<li><a href="${it.href}" data-i="${i}">${it.av ?? ""}${esc(it.name)}${it.tag ?? ""}</a></li>`).join("");
    box.hidden = !shown.length;
  };
  input.addEventListener("input", draw);
  input.addEventListener("focus", draw);
  input.addEventListener("keydown", e => { if (e.key === "Enter" && shown[0]) { e.preventDefault(); box.hidden = true; input.value = shown[0].name; onPick(shown[0]); } });
  box.addEventListener("click", e => {
    const a = e.target.closest("a"); if (!a) return;
    e.preventDefault(); const it = shown[a.dataset.i]; box.hidden = true; input.value = it.name; onPick(it);
  });
  document.addEventListener("click", e => { if (e.target !== input && !box.contains(e.target)) box.hidden = true; });
}

// Picture next to every player/store name: initials first, replaced by the real
// picture (if any) as soon as the pictures are loaded. kind: "p" player, "s" store.
const initialsOf = n => String(n ?? "").split(/\s+/).filter(w => /^[\p{L}\d]/u.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "?";
export const av = (kind, id, name, size = "") =>
  `<span class="av${kind === "s" ? " av-s" : ""}${size ? " " + size : ""}" data-av="${kind}:${esc(id)}" aria-hidden="true">${esc(initialsOf(name))}</span>`;
async function fillAvatars() {
  const els = document.querySelectorAll("[data-av]:not([data-done])");
  if (!els.length) return;
  const im = await loadImages();
  els.forEach(el => {
    el.dataset.done = "1";
    const [k, id] = el.dataset.av.split(/:(.*)/s);
    const url = k === "p" ? im.player[id] : im.logo[id];
    if (url) el.innerHTML = `<img src="${esc(url)}" alt="" loading="lazy">`;
  });
}
let avQueued = false;
const queueAvatars = () => { if (!avQueued) { avQueued = true; requestAnimationFrame(() => { avQueued = false; fillAvatars(); }); } };

// Store/staff posts from the gestionale (read live). Upcoming events first (by date),
// then announcements from the last 30 days. store: optional store id filter.
// Home and store pages show only what is current: events until a few hours after they start,
// undated posts for a week. Everything stays in the archive on annunci.html (loadAllPosts).
// Stores hidden by the owner (their posts are not shown outside their own page).
export const hiddenStores = () => loadStoreInfo().then(info => new Set(Object.keys(info).filter(k => info[k].hidden))).catch(() => new Set());
export async function loadAllPosts() {
  try {
    const { SUPABASE_URL, SUPABASE_KEY } = await import("./supabase-config.js?v=302");
    const [res, hide] = await Promise.all([fetch(`${SUPABASE_URL}/rest/v1/posts?published=eq.true&select=*&order=created_at.desc&limit=500`, { headers: { apikey: SUPABASE_KEY } }), hiddenStores()]);
    return res.ok ? (await res.json()).filter(p => !hide.has(p.store_id)) : [];
  } catch { return []; }
}
export const isCurrentPost = p => p.starts_at ? new Date(p.starts_at) >= new Date(Date.now() - 6 * 36e5) : new Date(p.created_at) >= new Date(Date.now() - 7 * 864e5);
export async function loadPosts(store) {
  try {
    const { SUPABASE_URL, SUPABASE_KEY } = await import("./supabase-config.js?v=302");
    const since = new Date(Date.now() - 7 * 864e5).toISOString(), now = new Date(Date.now() - 6 * 36e5).toISOString();
    const q = `posts?published=eq.true${store ? `&store_id=eq.${encodeURIComponent(store)}` : ""}`
      + `&or=(starts_at.gte."${now}",and(starts_at.is.null,created_at.gte."${since}"))&select=*&order=created_at.desc&limit=30`;
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${q}`, { headers: { apikey: SUPABASE_KEY } });
    if (!res.ok) return [];
    const hide = store ? new Set() : await hiddenStores();
    const posts = (await res.json()).filter(p => !hide.has(p.store_id));
    const ev = posts.filter(p => p.starts_at).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    return [...ev, ...posts.filter(p => !p.starts_at)];
  } catch { return []; }
}
const KIND = { evento: "Evento", avviso: "Avviso", live: "Live", articolo: "Articolo" };
const ago = iso => {
  const d = Math.floor((Date.now() - new Date(iso)) / 864e5);
  return d <= 0 ? "oggi" : d === 1 ? "ieri" : d < 7 ? `${d} giorni fa` : new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "long" });
};
// A post as on a social feed: author, title, event date, text (folded when long), photos, attachments, link.
export function postCard(p, storeName = {}) {
  // Store posts carry the store's name and logo; league posts the name of the staff member who wrote
  // them (posts.author_name, set by the database from their linked player) with their staff mark.
  const who = p.store_id ? storeName[p.store_id] ?? p.store_id : p.author_name || "Staff LPR";
  const pid = !p.store_id && p.author_name ? slugify(p.author_name) : null;
  const pic = p.store_id ? av("s", p.store_id, who, "md") : pid ? av("p", pid, who, "md") : `<span class="av md post-lpr"><img src="assets/img/gladius-mark.png" alt=""></span>`;
  const href = p.store_id ? `negozio.html?s=${encodeURIComponent(p.store_id)}` : pid ? `giocatore.html?p=${encodeURIComponent(pid)}` : "";
  const mark = p.store_id ? "" : (pid && staffOnly(pid)) || ` <span class="staff-tag">STAFF</span>`;
  const url = /^https?:\/\//.test(p.url ?? "") ? p.url : "";
  const media = Array.isArray(p.media) ? p.media.filter(m => /^https:\/\//.test(m?.url ?? "")) : [];
  const imgs = media.filter(m => m.type === "image"), files = media.filter(m => m.type !== "image");
  const d = p.starts_at ? new Date(p.starts_at) : null;
  const txt = bodyText(p.body), long = txt.length > 320 || txt.split("\n").length > 6;
  return `<article class="card post" id="post-${esc(p.id)}">
    <header class="post-head">${href ? `<a href="${href}">${pic}</a>` : pic}
      <div><b>${href ? `<a href="${href}">${esc(who)}</a>` : esc(who)}${mark}</b>
        <span>${KIND[p.kind] ?? esc(p.kind)} · ${ago(p.created_at)}</span></div></header>
    <h3>${esc(p.title)}</h3>
    ${d ? `<div class="post-event"><span class="pe-date"><b>${d.getDate()}</b>${esc(d.toLocaleDateString(locale, { month: "short" }).replace(".", ""))}</span>
      <span><strong>${esc(d.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" }))}</strong>
      <span class="muted">ore ${esc(d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }))}</span></span></div>` : ""}
    ${imgs.length ? `<div class="post-gallery n${Math.min(imgs.length, 4)}">${imgs.slice(0, 4).map((m, i) =>
      `<button type="button" class="post-img" data-full="${esc(m.url)}"><img src="${esc(m.url)}" alt="" loading="lazy">${i === 3 && imgs.length > 4 ? `<span class="more">+${imgs.length - 4}</span>` : ""}</button>`).join("")}</div>` : ""}
    ${p.body ? `<div class="post-body${long ? " folded" : ""}">${postHtml(p.body)}</div>
      ${long ? `<button type="button" class="link-btn post-more">Mostra tutto</button>` : ""}` : ""}
    ${files.length ? `<ul class="post-files">${files.map(m => `<li><a href="${esc(m.url)}" target="_blank" rel="noopener">
      <span class="pf-ico">PDF</span><span class="pf-name">${esc(m.name || "Documento")}</span><span class="pf-go">Apri</span></a></li>`).join("")}</ul>` : ""}
    ${url ? `<a class="post-link" href="${esc(url)}" target="_blank" rel="noopener"><span>${esc(new URL(url).hostname.replace(/^www\./, ""))}</span>Apri il link →</a>` : ""}
    ${p.id ? `<div class="post-foot"><button type="button" class="post-share" data-share="${esc(p.id)}" data-store="${esc(p.store_id ?? "")}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5 M7.5 8 12 3.5 16.5 8 M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5"/></svg>Condividi</button></div>` : ""}
  </article>`;
}
// Link to one post: league posts live in Annunci, store posts on their store page.
export const postUrl = (id, store) => new URL(store ? `negozio.html?s=${encodeURIComponent(store)}#post-${id}` : `annunci.html#post-${id}`, location.href).href;
// After a page draws its posts: scroll to the one in the link (#post-<id>) and highlight it.
export function focusPost() {
  const id = location.hash.match(/^#post-(.+)$/)?.[1]; if (!id) return;
  const el = document.getElementById(`post-${decodeURIComponent(id)}`); if (!el) return;
  el.classList.add("post-hl"); setTimeout(() => el.scrollIntoView({ block: "start", behavior: "smooth" }), 150);
}
// Post interactions (any page): unfold long text, open photos big, share.
document.addEventListener("click", async e => {
  const sh = e.target.closest(".post-share");
  if (sh) {
    const url = postUrl(sh.dataset.share, sh.dataset.store), title = sh.closest(".post")?.querySelector("h3")?.textContent ?? "Lega Pauper Roma";
    if (navigator.share) { try { await navigator.share({ title, url }); } catch { /* closed */ } return; }
    try { await navigator.clipboard.writeText(url); sh.classList.add("done"); sh.lastChild.textContent = "Link copiato";
      setTimeout(() => { sh.classList.remove("done"); sh.lastChild.textContent = "Condividi"; }, 2200); } catch { prompt("Copia il link:", url); }
    return;
  }
  const more = e.target.closest(".post-more");
  if (more) { const b = more.previousElementSibling; const open = b.classList.toggle("folded"); more.textContent = open ? "Mostra tutto" : "Mostra meno"; return; }
  const im = e.target.closest(".post-img");
  if (im) { const tmp = document.createElement("span"); tmp.innerHTML = `<img src="${esc(im.dataset.full)}" alt="">`; zoomable(tmp, im.closest(".post")?.querySelector("h3")?.textContent ?? ""); tmp.onclick({ target: tmp }); }
});

// Editor field for photos and PDF attached to a post. folder(): where to upload ("league" or a store id).
export function mediaField(el, folder) {
  let items = [];   // { url?, type, name, file? }
  el.innerHTML = `<div class="mf-head"><span>Foto e allegati <span class="muted">(facoltativi: foto, PDF fino a 10 MB)</span></span>
      <label class="btn-alt mf-add">+ Aggiungi<input type="file" accept="image/*,.heic,.heif,application/pdf" multiple hidden></label></div>
    <ul class="mf-list"></ul>`;
  const list = el.querySelector(".mf-list");
  const draw = () => {
    list.innerHTML = items.map((m, i) => `<li>${m.type === "image" ? `<img src="${esc(m.url ?? m.preview)}" alt="">` : `<span class="pf-ico">PDF</span>`}
      <span class="mf-name">${esc(m.name)}</span><button type="button" data-rm="${i}" aria-label="Togli"><svg class="ico-x" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></li>`).join("");
  };
  el.querySelector("input").onchange = e => {
    for (const f of e.target.files) {
      const type = f.type.startsWith("image/") || /\.hei[cf]$/i.test(f.name) ? "image" : f.type === "application/pdf" ? "pdf" : null;
      if (!type || f.size > 10 * 1048576) { alert(`${f.name}: solo foto o PDF fino a 10 MB.`); continue; }
      items.push({ type, name: f.name, file: f, preview: type === "image" ? URL.createObjectURL(f) : null });
    }
    e.target.value = ""; draw();
  };
  list.onclick = e => { const b = e.target.closest("[data-rm]"); if (b) { items.splice(+b.dataset.rm, 1); draw(); } };
  return {
    set(media) { items = (media ?? []).map(m => ({ ...m })); draw(); },
    clear() { items = []; draw(); },
    async collect() {
      const { uploadPostFile } = await import("./sb.js?v=302");
      const out = [];
      for (const m of items) out.push(m.file ? await uploadPostFile(folder(), m.file) : { url: m.url, type: m.type, name: m.name });
      return out;
    },
  };
}

// One menu entry "Negozi e classifiche": stores first, then calendar and standings.
export const sectionTabs = active => `<nav class="tabs section-tabs" aria-label="Negozi e classifiche">
  <a href="negozio.html"${active === "neg" ? ' aria-current="page"' : ""}>Negozi</a>
  <a href="calendario.html"${active === "cal" ? ' aria-current="page"' : ""}>Calendario</a>
  <a href="classifiche.html"${active === "cla" ? ' aria-current="page"' : ""}>Classifiche</a></nav>`;

// Store details: what the store saved in the gestionale wins over content/stores.json.
const WEEKDAYS = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
export async function loadStoreInfo() {
  const base = await getJson("content/stores.json").catch(() => ({}));
  try {
    const { SUPABASE_URL, SUPABASE_KEY } = await import("./supabase-config.js?v=302");
    const rows = await swr("store-info", async () => {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/stores?select=id,name,address,area,tappa_weekday,tappa_time,fee,links,active`, { headers: { apikey: SUPABASE_KEY } });
      if (!res.ok) throw new Error(res.status); return res.json();
    });
    for (const r of rows) {
      const live = { address: r.address, area: r.area, fee: r.fee,
        day: r.tappa_weekday == null ? null : WEEKDAYS[r.tappa_weekday], time: r.tappa_time ? r.tappa_time.slice(0, 5) : null,
        links: r.links && Object.keys(r.links).length ? r.links : null };
      const cur = base[r.id] ?? { name: r.name };
      for (const [k, v] of Object.entries(live)) if (v != null && v !== "") cur[k] = v;
      if (r.address && r.address !== base[r.id]?.address) delete cur.verify;
      if (r.active === false) cur.hidden = true; else delete cur.hidden;   // hidden by the owner: not listed anywhere
      base[r.id] = cur;
    }
  } catch { /* offline: static file only */ }
  return base;
}

// "Your own page" bar (own player profile, own store, management panel): quick links + settings.
export function ownBar(links) {
  const bar = document.createElement("nav");
  bar.className = "own-bar"; bar.setAttribute("aria-label", "Il tuo account");
  bar.innerHTML = [...links, ["account.html", "Impostazioni", "gear"]].map(([href, label, icon]) =>
    `<a href="${esc(href)}"${icon === "gear" ? ' class="own-gear"' : ""}>${icon === "gear" ? `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>` : ""}<span class="ob-l">${esc(label)}</span></a>`).join("");
  return bar;
}
// On your own profile the picture is a button: tap it to change the photo.
// Tap a profile picture (player or store) to see it big. edit: optional { label, pick }
// for your own picture: the enlarged view gets a button to change it; with no picture yet
// the tap goes straight to the file picker.
export function zoomable(el, caption = "", edit = null) {
  el.classList.add("pic-zoom");
  el.onclick = e => {
    if (e.target.matches("input")) return;
    const img = el.querySelector("img");
    if (!img) { edit?.pick(); return; }
    const box = document.createElement("div");
    box.className = "lightbox"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", caption || "Immagine");
    box.innerHTML = `<figure><button type="button" class="lb-x" aria-label="Chiudi"><svg class="ico-x" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>
      <img src="${esc(img.src)}" alt="${esc(caption)}">${caption ? `<figcaption>${esc(caption)}</figcaption>` : ""}
      ${edit ? `<button type="button" class="btn-alt lb-edit">✎ ${esc(edit.label)}</button>` : ""}</figure>`;
    const close = () => { box.classList.remove("on"); document.removeEventListener("keydown", esc_); setTimeout(() => box.remove(), 200); };
    const esc_ = k => { if (k.key === "Escape") close(); };
    box.onclick = ev => { if (ev.target === box || ev.target.closest(".lb-x")) close(); };
    box.querySelector(".lb-edit")?.addEventListener("click", () => { close(); edit.pick(); });
    document.addEventListener("keydown", esc_);
    document.body.append(box); requestAnimationFrame(() => box.classList.add("on"));
    box.querySelector(".lb-x").focus();
  };
}

export function editableAvatar(el, playerId) {
  el.classList.add("pic-edit"); el.title = "Cambia foto";
  el.insertAdjacentHTML("beforeend", `<input type="file" accept="image/*,.heic,.heif" hidden><span class="pic-cam" aria-hidden="true">✎</span>`);
  const input = el.querySelector("input");
  zoomable(el, "La tua foto", { label: "Cambia foto", pick: () => input.click() });
  input.onchange = async () => {
    const f = input.files[0]; input.value = ""; if (!f) return;
    el.classList.add("busy");
    try {
      const { uploadImage, rpc } = await import("./sb.js?v=302");
      const url = await uploadImage(`players/${playerId}`, f);
      await rpc("set_avatar", { p_kind: "players", p_id: playerId, p_url: url });
      localStorage.setItem("lpr-avatar", url); location.reload();
    } catch (err) { el.classList.remove("busy"); if (err.name !== "AbortError") alertBox(err.message); }
  };
}
function alertBox(text) {
  const p = document.createElement("p"); p.className = "error"; p.textContent = text;
  document.querySelector("main")?.prepend(p); setTimeout(() => p.remove(), 6000);
}

// "Segnala un errore" at the bottom of a player or store page: anyone signed in can report a wrong result.
// tappe: [{ store, storeName, round, date }]. Staff and the store see the reports in their panels.
export function reportBlock(el, season, tappe) {
  if (!el || !tappe.length) return;
  const signed = !!JSON.parse(localStorage.getItem("lpr-session") || "null")?.user;
  const short = iso => iso ? ` · ${parseIso(iso).toLocaleDateString(locale, { day: "numeric", month: "short" })}` : "";
  el.innerHTML = `<details class="card report"><summary>Hai visto un errore in una tappa? Segnalalo</summary>
    ${signed ? `<form class="form" id="repForm">
      <label>Quale tappa? <select id="repT" required>${tappe.map((t, i) => `<option value="${i}">${esc(t.storeName)} · Tappa ${t.round}${short(t.date)}</option>`).join("")}</select></label>
      <label>Cosa non torna? <textarea id="repMsg" rows="3" required minlength="5" maxlength="1000" placeholder="Es. ho giocato 4 turni e non 3, oppure il mio mazzo era Bogles"></textarea></label>
      <button class="primary" type="submit">Invia la segnalazione</button><p class="error" id="repErr"></p></form>`
    : `<p class="muted">Per segnalare un errore <a href="account.html">accedi o registrati</a>: così lo staff può risponderti.</p>`}</details>`;
  const form = el.querySelector("#repForm"); if (!form) return;
  form.onsubmit = async e => {
    e.preventDefault();
    const t = tappe[form.querySelector("#repT").value], btn = form.querySelector(".primary"); btn.disabled = true;
    try {
      const { api } = await import("./sb.js?v=302");
      await api("reports", { method: "POST", prefer: "return=minimal", body: { season_id: season, store_id: t.store, round: t.round,
        message: form.querySelector("#repMsg").value.trim(), page: location.pathname.split("/").pop() + location.search } });
      // Email to the staff and to the store concerned (report-mail function); a failure here changes nothing for the player.
      import("./supabase-config.js?v=302").then(({ SUPABASE_URL }) => fetch(`${SUPABASE_URL}/functions/v1/report-mail`, { method: "POST" })).catch(() => {});
      form.outerHTML = `<p class="ok">Grazie, segnalazione inviata. La vedono lo staff e il negozio, che correggeranno la tappa se serve.</p>`;
    } catch (err) {
      btn.disabled = false;
      form.querySelector("#repErr").textContent = /could not find|does not exist|schema cache/i.test(err.message) ? "Le segnalazioni non sono ancora attive. Riprova tra poco." : err.message;
    }
  };
}
