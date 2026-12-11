// Reads a decklist from a deck link (ManaBox, Moxfield, Archidekt, MTGGoldfish, Deckstats, TappedOut) and returns it
// as plain text ("4 Lightning Bolt" … "Sideboard" …), which the site then checks like a pasted list.
// The browser cannot read those sites itself (CORS), so this function does it. Signed-in users only (verify_jwt on).
//   POST { url }  →  { text, source }  or  { error }
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const UA = { "User-Agent": "Mozilla/5.0 (compatible; LegaPauperRoma/1.0; +https://legapauperroma.it)", Accept: "application/json, text/html, text/plain, */*" };

type Card = { q: number; name: string; side: boolean };

// Turns a deck link into the address that gives the data.
function sources(u: URL): string[] {
  const h = u.hostname.replace(/^www\./, ""), p = u.pathname;
  let m;
  if (h === "archidekt.com" && (m = p.match(/\/decks\/(\d+)/))) return [`https://archidekt.com/api/decks/${m[1]}/`];
  if (h === "moxfield.com" && (m = p.match(/\/decks\/([\w-]+)/))) return [`https://api2.moxfield.com/v3/decks/all/${m[1]}`, `https://api2.moxfield.com/v2/decks/all/${m[1]}`];
  if (h === "mtggoldfish.com" && (m = p.match(/\/deck\/(\d+)/))) return [`https://www.mtggoldfish.com/deck/download/${m[1]}`];
  if (h === "deckstats.net") return [`${u.origin}${p}${p.includes("?") ? "&" : "?"}export_txt=1`];
  if (h === "tappedout.net" && (m = p.match(/\/mtg-decks\/([\w-]+)/))) return [`https://tappedout.net/mtg-decks/${m[1]}/?fmt=txt`];
  if (h === "manabox.app" || h.endsWith(".manabox.app")) return [u.href];
  return [];
}

const SKIP = /maybe|consider|token|wish|acquire|attraction|sticker/i;
const nameOf = (o: any): string | null => {
  for (const v of [o?.name, o?.cardName, o?.card_name, o?.card?.name, o?.card?.oracleCard?.name, o?.oracleCard?.name, o?.card?.card?.name])
    if (typeof v === "string" && v.trim()) return v.trim();
  return null;
};
const qtyOf = (o: any): number | null => {
  for (const v of [o?.quantity, o?.qty, o?.count, o?.amount, o?.copies])
    if (Number.isInteger(+v) && +v >= 1 && +v <= 99) return +v;
  return null;
};
// Walks any JSON and collects { quantity, name } entries; the sideboard is told by key names or categories.
function walk(node: any, path: string, out: Card[], seen = new Set<any>()) {
  if (!node || typeof node !== "object" || seen.has(node)) return;
  seen.add(node);
  if (SKIP.test(path)) return;
  const q = qtyOf(node), n = nameOf(node);
  if (q && n && !Array.isArray(node)) {
    const tags = [node.board, node.zone, node.section, node.boardType, node.location, ...(Array.isArray(node.categories) ? node.categories : [])]
      .filter(x => typeof x === "string").join(" ");
    if (SKIP.test(tags)) return;
    out.push({ q, name: n, side: /side/i.test(path) || /side/i.test(tags) || node.sideboard === true || node.isSideboard === true });
    return;
  }
  for (const [k, v] of Object.entries(node)) walk(v, `${path}/${k}`, out, seen);
}
const toText = (cards: Card[]) => {
  const line = (c: Card) => `${c.q} ${c.name}`;
  const main = cards.filter(c => !c.side).map(line), side = cards.filter(c => c.side).map(line);
  return [...main, ...(side.length ? ["", "Sideboard", ...side] : [])].join("\n");
};
// HTML page: JSON embedded in <script> tags first, else the visible text.
function fromHtml(html: string): string | null {
  const cards: Card[] = [];
  for (const m of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)) {
    const body = m[1].trim();
    const cands = [body, ...(body.match(/\{[\s\S]*\}/) ?? [])];
    for (const c of cands) { try { walk(JSON.parse(c), "", cards); break; } catch { /* not JSON */ } }
    // Next.js streamed payloads: self.__next_f.push([1,"..."])
    for (const s of body.matchAll(/self\.__next_f\.push\(\[\d+,\s*("(?:[^"\\]|\\.)*")\]\)/g)) {
      try { const str = JSON.parse(s[1]); for (const j of str.matchAll(/(\{[^\n]*\})/g)) { try { walk(JSON.parse(j[1]), "", cards); } catch { /* */ } } } catch { /* */ }
    }
  }
  if (cards.length) return toText(dedupe(cards));
  const text = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<br\s*\/?>|<\/(p|div|li|tr|h\d)>/gi, "\n").replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ");
  const lines = text.split("\n").map(l => l.replace(/\s+/g, " ").trim()).filter(l => /^\d{1,2}x?\s+\S/.test(l) || /^side ?board/i.test(l));
  return lines.length >= 5 ? lines.join("\n") : null;
}
const dedupe = (cards: Card[]) => {
  const map = new Map<string, Card>();
  for (const c of cards) { const k = `${c.side}|${c.name.toLowerCase()}`; if (!map.has(k)) map.set(k, { ...c }); }
  return [...map.values()];
};

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const { url } = await req.json();
    let u: URL;
    try { u = new URL(String(url ?? "").trim()); } catch { return json({ error: "Link non valido." }, 400); }
    const list = sources(u);
    if (!list.length) return json({ error: "Questo sito non è supportato: usa un link di ManaBox, Moxfield, Archidekt, MTGGoldfish, Deckstats o TappedOut, oppure incolla la lista come testo." }, 400);
    for (const src of list) {
      const res = await fetch(src, { headers: UA, redirect: "follow" }).catch(() => null);
      if (!res?.ok) { console.log("deck-import fetch failed", src, res?.status); continue; }
      const body = (await res.text()).slice(0, 3_000_000);
      let text: string | null = null;
      const ct = res.headers.get("content-type") ?? "";
      if (ct.includes("json") || /^\s*[{[]/.test(body)) { try { const cards: Card[] = []; walk(JSON.parse(body), "", cards); if (cards.length) text = toText(dedupe(cards)); } catch { /* */ } }
      if (!text && ct.includes("html")) text = fromHtml(body);
      if (!text && /^\s*\d{1,2}x?\s+\S/m.test(body) && !ct.includes("html")) text = body;
      if (text) return json({ text, source: u.hostname });
      // Kept short in the logs to adapt the reader to new page formats.
      console.log("deck-import unreadable", src, ct, body.length, body.slice(0, 1500).replace(/\s+/g, " "));
    }
    return json({ error: "Non riesco a leggere la lista da questo link. Controlla che il mazzo sia pubblico, oppure esportalo come testo e incollalo qui." }, 422);
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
