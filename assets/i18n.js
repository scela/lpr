// Site language: the pages are written in Italian and translated in the browser with a dictionary
// per language (assets/i18n/<lang>.json, keys = the Italian text). Numbers become {0}, {1}… in the
// keys, so "4 negozi" and "7 negozi" share the entry "{0} negozi". Names, decks and posts written by
// people are not in the dictionaries and stay as they are. The management areas stay in Italian.
export const LANGS = [
  ["it", "Italiano", "it-IT"], ["en", "English", "en-GB"], ["es", "Español", "es-ES"],
  ["pt", "Português", "pt-PT"], ["de", "Deutsch", "de-DE"], ["fr", "Français", "fr-FR"],
];
const ITALIAN_ONLY = ["admin.html", "gestione.html"];
const page = location.pathname.split("/").pop() || "index.html";
const saved = localStorage.getItem("lpr-lang");
export const lang = ITALIAN_ONLY.includes(page) || !LANGS.some(l => l[0] === saved) ? "it" : saved;
export const locale = LANGS.find(l => l[0] === lang)[2];

// Flags drawn inline (no external images).
const FLAG = {
  it: `<rect width="3" height="2" fill="#fff"/><rect width="1" height="2" fill="#009246"/><rect x="2" width="1" height="2" fill="#ce2b37"/>`,
  en: `<rect width="3" height="2" fill="#012169"/><path d="M0 0L3 2M3 0L0 2" stroke="#fff" stroke-width=".4"/><path d="M0 0L3 2M3 0L0 2" stroke="#c8102e" stroke-width=".16"/><path d="M1.5 0v2M0 1h3" stroke="#fff" stroke-width=".6"/><path d="M1.5 0v2M0 1h3" stroke="#c8102e" stroke-width=".36"/>`,
  es: `<rect width="3" height="2" fill="#aa151b"/><rect y=".5" width="3" height="1" fill="#f1bf00"/>`,
  pt: `<rect width="3" height="2" fill="#da291c"/><rect width="1.2" height="2" fill="#046a38"/><circle cx="1.2" cy="1" r=".42" fill="#ffe900"/><circle cx="1.2" cy="1" r=".26" fill="#da291c"/><path d="M1.06 .86h.28v.24q0 .14-.14 .18q-.14-.04-.14-.18z" fill="#fff"/>`,
  de: `<rect width="3" height="2" fill="#000"/><rect y=".667" width="3" height=".667" fill="#dd0000"/><rect y="1.333" width="3" height=".667" fill="#ffce00"/>`,
  fr: `<rect width="3" height="2" fill="#fff"/><rect width="1" height="2" fill="#002395"/><rect x="2" width="1" height="2" fill="#ed2939"/>`,
};
export const flag = code => `<svg class="flag" viewBox="0 0 3 2" aria-hidden="true">${FLAG[code]}</svg>`;

let dict = null;
const ready = lang === "it" ? Promise.resolve() : fetch(`assets/i18n/${lang}.json?v=208`).then(r => r.json()).then(d => { dict = d; }).catch(() => {});
const missing = new Set(); // filled for the collection script (localStorage lpr-i18n-collect)
const collect = !!localStorage.getItem("lpr-i18n-collect");
if (collect) window.__i18nMissing = missing;

const NUM = /\d+(?:[.,]\d+)*/g;
const tplOf = k => { let i = 0; return k.replace(NUM, () => `{${i++}}`); };
// Keys with {s} are patterns: {s} matches any text (translated too, e.g. a season name), {0}… a number.
let patterns = null;
function compile() {
  patterns = Object.keys(dict).filter(k => k.includes("{s}")).map(k => {
    const names = [];
    const src = k.split(/(\{s\}|\{\d+\})/).map(part => {
      if (part === "{s}") { names.push("s"); return "(.+?)"; }
      if (/^\{\d+\}$/.test(part)) { names.push(part.slice(1, -1)); return "(\\d+(?:[.,]\\d+)*)"; }
      return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }).join("");
    return [new RegExp(`^${src}$`), names, dict[k]];
  });
}
function lookup(key) {
  if (!key) return null;
  if (dict && key in dict) return dict[key];
  if (dict) { patterns ?? compile();
    for (const [re, names, out] of patterns) { const m = key.match(re); if (!m) continue;
      let o = out; names.forEach((n, i) => { o = o.replace(`{${n}}`, n === "s" ? (lookup(m[i + 1]) ?? m[i + 1]) : m[i + 1]); });
      return o; } }
  const nums = key.match(NUM);
  if (nums) {
    let i = 0; const tpl = key.replace(NUM, () => `{${i++}}`);
    if (dict && tpl in dict) return dict[tpl].replace(/\{(\d+)\}/g, (_, k) => nums[k] ?? "");
  }
  return null;
}
// Translates one piece of text, keeping its spaces; long lines split on " · " are translated piece by piece.
export function t(text) {
  if (lang === "it" || text == null) return text;
  const s = String(text), core = s.trim().replace(/\s+/g, " ");
  if (!core || !/\p{L}/u.test(core)) return s;
  let out = lookup(core);
  const sep = [" · ", " → ", " – "].find(x => core.includes(x));
  if (out == null && sep) {
    const parts = core.split(sep), tr = parts.map(p => lookup(p) ?? p);
    if (tr.some((x, i) => x !== parts[i])) out = tr.join(sep);
    parts.forEach((p, i) => { if (tr[i] === p && collect && /\p{L}/u.test(p)) missing.add(tplOf(p)); });
    if (out == null) return s;
  }
  if (out == null) { if (collect) missing.add(tplOf(core)); return s; }
  // A translation that starts with punctuation sticks to the word before it ("Arenas. Tap…").
  const lead = /^[.,;:!?)]/.test(out) ? "" : s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0];
  return lead + out + tail;
}

const SKIP = "script, style, textarea, code, [translate=no], .notranslate";
const ATTRS = ["placeholder", "aria-label", "title", "alt", "label"];
const done = new WeakMap(); // node -> the text we wrote, so our own changes aren't translated again
function textNode(n) {
  if (done.get(n) === n.data) return;
  if (n.parentElement?.closest(SKIP)) return;
  const out = t(n.data);
  if (out !== n.data) n.data = out;
  done.set(n, n.data);
}
function element(el) {
  if (el.closest(SKIP)) return;
  for (const a of ATTRS) if (el.hasAttribute(a)) { const v = el.getAttribute(a), o = t(v); if (o !== v) el.setAttribute(a, o); }
  if (el.tagName === "INPUT" && /^(button|submit)$/.test(el.type) && el.value) el.value = t(el.value);
}
function walk(root) {
  if (root.nodeType === 3) return textNode(root);
  if (root.nodeType !== 1) return;
  element(root);
  root.querySelectorAll?.(ATTRS.map(a => `[${a}]`).join(",") + ",input[type=button],input[type=submit]").forEach(element);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) textNode(n);
}

export async function startTranslation() {
  document.documentElement.lang = lang;
  if (lang === "it") return document.documentElement.classList.remove("i18n-wait");
  await ready;
  walk(document.body); document.title = t(document.title);
  new MutationObserver(ms => { for (const m of ms) {
    if (m.type === "characterData") textNode(m.target);
    else if (m.type === "attributes") element(m.target);
    else m.addedNodes.forEach(walk);
  } }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  new MutationObserver(() => { const x = t(document.title); if (x !== document.title) document.title = x; })
    .observe(document.querySelector("title") ?? document.head, { childList: true, subtree: true, characterData: true });
  document.documentElement.classList.remove("i18n-wait");
}

// Flag button (top right) and the palette of flags it opens.
export function langPicker() {
  if (ITALIAN_ONLY.includes(page)) return "";
  const cur = LANGS.find(l => l[0] === lang);
  return `<div class="lang"><button type="button" class="lang-btn" aria-haspopup="true" aria-expanded="false" aria-label="Lingua: ${cur[1]}" translate="no">${flag(lang)}</button>
    <div class="lang-pal" hidden translate="no">${LANGS.map(([c, name]) => `<button type="button" data-lang="${c}"${c === lang ? ' aria-current="true"' : ""} lang="${c}">${flag(c)}<span>${name}</span></button>`).join("")}</div></div>`;
}
export function bindLangPicker(root) {
  const box = root.querySelector(".lang"); if (!box) return;
  const btn = box.querySelector(".lang-btn"), pal = box.querySelector(".lang-pal");
  const open = o => { pal.hidden = !o; btn.setAttribute("aria-expanded", o); if (o) pal.querySelector("[aria-current]")?.focus(); };
  btn.onclick = e => { e.stopPropagation(); open(pal.hidden); };
  document.addEventListener("click", e => { if (!box.contains(e.target)) open(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !pal.hidden) { open(false); btn.focus(); } });
  pal.onclick = e => { const b = e.target.closest("[data-lang]"); if (!b) return;
    localStorage.setItem("lpr-lang", b.dataset.lang); location.reload(); };
}
// A failsafe: never leave the page hidden if something goes wrong.
setTimeout(() => document.documentElement.classList.remove("i18n-wait"), 2500);
