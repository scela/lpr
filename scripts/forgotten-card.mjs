// "La carta dimenticata di oggi" for the home page, from Pauper Index (pauperindex.com, same author).
// The card is shown in its oldest printing. Same pool as its "Carta dimenticata": legal today, not a basic land, in at least 5 decks in the history (Pauper Index uses 20; his choice: a bigger pool),
// not seen in any deck for over a year. One card per day, the same for everyone: the pool is put in a fixed
// order (hash of the oracle id) and walked one card a day. Writes data/forgotten.json with the whole pool and the next 14 days,
// so the home page has today's card even when the hourly update is late.
import { writeFile } from "node:fs/promises";

const SRC = process.env.PAUPER_INDEX_DATA ?? "https://raw.githubusercontent.com/scela/pauper-index/main/data";
const MIN_DECKS = 5, QUIET_DAYS = 365, AHEAD = 14;
const getJson = async f => SRC.startsWith("http")
  ? (await fetch(`${SRC}/${f}`).then(r => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json(); }))
  : JSON.parse(await (await import("node:fs/promises")).readFile(`${SRC}/${f}`, "utf8"));
const day = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5;
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const romeToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date());

export async function forgottenCard(file = "data/forgotten.json") {
  const [cards, prints] = await Promise.all([getJson("cards.json"), getJson("printings.json")]);
  const hw = Math.max(0, cards.w.indexOf(0));
  const pool = [];
  cards.c.forEach((c, i) => {
    const st = c.s?.[hw];
    if (c.l !== "l" || c.b || !st || st[0] < MIN_DECKS || day(cards.anchor) - day(c.z) < QUIET_DAYS) return;
    pool.push(i);
  });
  if (!pool.length) throw new Error("empty pool");
  pool.sort((a, b) => hash(cards.c[a].o + "lpr") - hash(cards.c[b].o + "lpr"));
  const info = i => {
    // the oldest printing (his rule): first regular paper set, English first, then the lowest collector number
    const c = cards.c[i], rel = r => prints.sets[r[1]]?.[1] ?? cards.sets[r[1]]?.[1] ?? "9999";
    // Promos, MTGO/Arena-only and reprint sets (masters) come only if the card has no regular paper set.
    const rank = r => { const ty = cards.sets[r[1]]?.[2]; return !ty ? 2 : ["promo", "masters", "funny"].includes(ty) ? 1 : 0; };
    const ref = [...(prints.p[i] ?? [])].sort((a, b) => rank(a) - rank(b) || rel(a).localeCompare(rel(b)) || (a[7] ? 1 : 0) - (b[7] ? 1 : 0)
      || (parseInt(a[2]) || 0) - (parseInt(b[2]) || 0))[0];
    // peak year: highest share of the year's decks
    let peak = null;
    if (c.y?.length > 1 && cards.yt?.length > 1) for (let k = 1; k < c.y.length; k++) {
      const year = c.y[0] + k - 1, tot = cards.yt[year - cards.yt[0] + 1];
      if (c.y[k] && tot && (!peak || c.y[k] / tot > peak.share)) peak = { year, share: c.y[k] / tot };
    }
    const last = [c.lm, c.lp].filter(Boolean).map(ls => cards.t[ls[0]]).filter(Boolean).sort((a, b) => b[0].localeCompare(a[0]))[0];
    return { name: c.n, img: ref?.[0] ?? null, set: ref?.[1] ?? null, setName: prints.sets[ref?.[1]]?.[0] ?? null, year: rel(ref ?? [])?.slice(0, 4) ?? null, decks: c.s[hw][0], from: c.f, to: c.z,
      peak: peak && { year: peak.year, pct: Math.round(peak.share * 1000) / 10 },
      last: last && { date: last[0], event: last[1], uri: last[2] ?? null } };
  };
  // cards: the whole pool (the home page draws another one with "Pescane un'altra"); days: date -> index in cards.
  const all = pool.map(info).filter(c => c.img), today = romeToday(), days = {};
  for (let k = 0; k < AHEAD; k++) {
    const iso = new Date((day(today) + k) * 864e5).toISOString().slice(0, 10);
    days[iso] = day(iso) % all.length;
  }
  await writeFile(file, JSON.stringify({ source: "https://pauperindex.com/#carta-dimenticata", anchor: cards.anchor, days, cards: all }));
  return `${all.length} cards, today ${all[days[today]].name}`;
}

if (import.meta.url === `file://${process.argv[1]}`) console.log(await forgottenCard(process.argv[2]));
