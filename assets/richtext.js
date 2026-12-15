// Rich text for posts (his request: bold, colours, lists "almost like Word").
// Stored in posts.body as "<!--rt-->" + sanitized HTML; old plain-text bodies keep working.
// The sanitizer is an allowlist: only these tags, only palette colours, only http(s)/mailto links.

export const RT_MARK = "<!--rt-->";
// Palette of the site (ancient Rome): text colours and one highlight.
export const RT_COLORS = [["Bordeaux", "#7d0f23"], ["Oro", "#a0721f"], ["Verde", "#2f5d55"], ["Terracotta", "#a4532f"], ["Testo", "#2a1912"]];
export const RT_MARKS = [["Evidenzia", "#f0d98f"]];
const COLORS = new Set(RT_COLORS.map(c => c[1])), MARKS = new Set(RT_MARKS.map(c => c[1]));
const TAGS = { P: "p", DIV: "p", BR: "br", B: "strong", STRONG: "strong", I: "em", EM: "em", U: "u", S: "s", STRIKE: "s", DEL: "s",
  SPAN: "span", FONT: "span", UL: "ul", OL: "ol", LI: "li", H1: "h4", H2: "h4", H3: "h4", H4: "h4", BLOCKQUOTE: "blockquote", A: "a" };
const BLOCK = new Set(["p", "ul", "ol", "li", "h4", "blockquote"]);

const hex = v => {
  v = (v || "").trim().toLowerCase();
  const m = v.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (m) return "#" + m.slice(1, 4).map(n => (+n).toString(16).padStart(2, "0")).join("");
  return /^#[0-9a-f]{6}$/.test(v) ? v : /^#[0-9a-f]{3}$/.test(v) ? "#" + [...v.slice(1)].map(c => c + c).join("") : "";
};

function clean(node, doc) {
  const out = doc.createDocumentFragment();
  for (const n of [...node.childNodes]) {
    if (n.nodeType === 3) { out.append(doc.createTextNode(n.textContent)); continue; }
    if (n.nodeType !== 1) continue;
    const tag = TAGS[n.tagName];
    if (!tag) { if (!/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|TEMPLATE|SVG|MATH|HEAD|TITLE|META|LINK)$/.test(n.tagName)) out.append(clean(n, doc)); continue; }
    const el = doc.createElement(tag);
    const st = n.style || {};
    const color = hex(n.getAttribute?.("color") || st.color), bg = hex(st.backgroundColor);
    const css = [];
    if (COLORS.has(color)) css.push(`color:${color}`);
    if (MARKS.has(bg)) css.push(`background-color:${bg}`);
    const al = (st.textAlign || n.getAttribute?.("align") || "").toLowerCase();
    if (BLOCK.has(tag) && (al === "center" || al === "right")) css.push(`text-align:${al}`);
    if (css.length) el.setAttribute("style", css.join(";"));
    if (tag === "a") {
      const href = (n.getAttribute("href") || "").trim();
      if (!/^(https?:\/\/|mailto:)/i.test(href)) { out.append(clean(n, doc)); continue; }
      el.setAttribute("href", href); el.setAttribute("target", "_blank"); el.setAttribute("rel", "noopener nofollow");
    }
    let inner = clean(n, doc);
    // Formatting written as CSS (styleWithCSS, pasted text): turn it into tags.
    if (tag === "span" || tag === "p") {
      const fw = st.fontWeight, deco = `${st.textDecoration} ${st.textDecorationLine}`;
      const wrapIn = t => { const w = doc.createElement(t); w.append(inner); inner = w; };
      if (fw === "bold" || +fw >= 600) wrapIn("strong");
      if (st.fontStyle === "italic") wrapIn("em");
      if (/underline/.test(deco)) wrapIn("u");
      if (/line-through/.test(deco)) wrapIn("s");
    }
    if (tag === "span" && !css.length) { out.append(inner); continue; }
    // A paragraph that holds a list or a heading: keep the blocks, drop the wrapper.
    if (tag === "p" && [...inner.childNodes].some(c => c.nodeType === 1 && BLOCK.has(c.tagName.toLowerCase()))) { out.append(inner); continue; }
    el.append(inner);
    out.append(el);
  }
  return out;
}
export function sanitizeRich(html) {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const box = doc.createElement("div"); box.append(clean(doc.body, doc));
  // Loose text and inline tags at the top level go into paragraphs.
  const out = doc.createElement("div"); let p = null;
  for (const n of [...box.childNodes]) {
    if (n.nodeType === 1 && BLOCK.has(n.tagName.toLowerCase())) { p = null; out.append(n); continue; }
    if (n.nodeType === 1 && n.tagName === "BR" && !p) { out.append(doc.createElement("p")); continue; }
    if (!p) { p = doc.createElement("p"); out.append(p); }
    p.append(n);
  }
  const E = "<p>(?:\\s|&nbsp;|<br>)*</p>";
  return out.innerHTML.replace(new RegExp(`${E}(?=<(ul|ol|h4))|(?<=</(ul|ol|h4)>)${E}|(${E})+$`, "g"), "").replace(new RegExp(E, "g"), "<p><br></p>").trim();
}
const escText = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const isRich = body => (body ?? "").startsWith(RT_MARK);
// HTML to show a post body (rich or plain) and its visible text (to decide folding).
export function bodyHtml(body) {
  if (!body) return "";
  return isRich(body) ? sanitizeRich(body.slice(RT_MARK.length)) : `<p>${escText(body).replace(/\n/g, "<br>")}</p>`;
}
// For showing a post: blank lines ("<p><br></p>") become short gaps.
export const postHtml = body => bodyHtml(body).replace(/<p><br><\/p>/g, '<p class="rt-gap"><br></p>');
export function bodyText(body) {
  if (!body) return "";
  if (!isRich(body)) return body;
  const d = new DOMParser().parseFromString(sanitizeRich(body.slice(RT_MARK.length)), "text/html");
  return [...d.body.querySelectorAll("p,li,h4,blockquote")].map(e => e.textContent).join("\n") || d.body.textContent;
}

// Editor: replaces a <textarea> (kept hidden, holds the stored value so forms read it as before).
const BTN = [
  ["bold", "<b>G</b>", "Grassetto"], ["italic", "<i>C</i>", "Corsivo"], ["underline", "<u>S</u>", "Sottolineato"], ["strikeThrough", "<s>B</s>", "Barrato"],
  ["|"], ["h4", "Titoletto", "Titoletto"], ["insertUnorderedList", "• Elenco", "Elenco puntato"], ["insertOrderedList", "1. Elenco", "Elenco numerato"],
  ["|"], ["justifyLeft", '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 5h14M3 10h9M3 15h12"/></svg>', "Allinea a sinistra"], ["justifyCenter", '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 5h14M5.5 10h9M4 15h12"/></svg>', "Centra"], ["createLink", "Link", "Inserisci un link"], ["removeFormat", "Pulisci", "Togli la formattazione"],
];
export function richEditor(ta, { max = 3000 } = {}) {
  const wrap = document.createElement("div"); wrap.className = "rt";
  wrap.innerHTML = `<div class="rt-bar" role="toolbar" aria-label="Formattazione">${BTN.map(([c, h, t]) => c === "|" ? `<span class="rt-sep"></span>`
      : `<button type="button" data-c="${c}" title="${t}" aria-label="${t}">${h}</button>`).join("")}
      <span class="rt-sep"></span>${RT_COLORS.map(([n, c]) => `<button type="button" class="rt-col" data-col="${c}" title="Colore ${n}" aria-label="Colore ${n}" style="--c:${c}"></button>`).join("")}
      ${RT_MARKS.map(([n, c]) => `<button type="button" class="rt-mark" data-mark="${c}" title="${n}" aria-label="${n}" style="--c:${c}">ab</button>`).join("")}</div>
    <div class="rt-area" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Testo" data-ph="Scrivi qui il testo: seleziona una parola e usa la barra sopra per grassetto, colori ed elenchi."></div>
    <div class="rt-foot"><span class="rt-count"></span></div>`;
  ta.hidden = true; ta.removeAttribute("maxlength"); (ta.closest("label") ?? ta).after(wrap);
  const area = wrap.querySelector(".rt-area"), count = wrap.querySelector(".rt-count");
  try { document.execCommand("styleWithCSS", false, false); } catch {}
  const sync = () => {
    const html = sanitizeRich(area.innerHTML), text = area.textContent.trim();
    ta.value = text ? RT_MARK + html : "";
    count.textContent = `${text.length} / ${max}`; count.classList.toggle("over", text.length > max);
    area.classList.toggle("is-empty", !text);   // placeholder (CSS cannot tell text from an empty line)
    wrap.querySelectorAll("[data-c]").forEach(b => { try { b.classList.toggle("on", document.queryCommandState(b.dataset.c)); } catch {} });
  };
  const set = v => { area.innerHTML = bodyHtml(v); sync(); };
  wrap.querySelector(".rt-bar").addEventListener("mousedown", e => { if (e.target.closest("button")) e.preventDefault(); }); // keep the selection
  wrap.querySelector(".rt-bar").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; area.focus();
    if (b.dataset.col) document.execCommand("foreColor", false, b.dataset.col);
    else if (b.dataset.mark) { document.execCommand("styleWithCSS", false, true); document.execCommand("hiliteColor", false, b.dataset.mark); document.execCommand("styleWithCSS", false, false); }
    else if (b.dataset.c === "h4") document.execCommand("formatBlock", false, document.queryCommandValue("formatBlock").toLowerCase() === "h4" ? "p" : "h4");
    else if (b.dataset.c === "createLink") {
      const u = prompt("Indirizzo del link (https://…)", "https://"); if (u && /^(https?:\/\/|mailto:)/i.test(u.trim())) document.execCommand("createLink", false, u.trim());
    } else document.execCommand(b.dataset.c);
    sync();
  });
  area.addEventListener("input", sync);
  document.addEventListener("selectionchange", () => { if (document.activeElement === area) sync(); });
  // Paste: keep the structure (bold, lists, colours of the palette), drop everything else.
  area.addEventListener("paste", e => {
    const html = e.clipboardData?.getData("text/html"), text = e.clipboardData?.getData("text/plain");
    e.preventDefault();
    if (html) document.execCommand("insertHTML", false, sanitizeRich(html));
    else document.execCommand("insertText", false, text ?? "");
    sync();
  });
  ta.form?.addEventListener("reset", () => setTimeout(() => set(""), 0));
  set(ta.value);
  return { set, get: () => ta.value, tooLong: () => area.textContent.trim().length > max };
}
