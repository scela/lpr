// The site admin's emblem: a Roman city-state on a sea promontory, with walls, houses, a forum market,
// gardens, fountains, an aqueduct, and on the acropolis a temple whose frieze carries the ADMIN plate.
// Pure SVG string, drawn procedurally (deterministic). Used on the Staff page and on the admin's profile.
export function adminCity(tag = "ADMIN") {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const P = [];
  const add = s => P.push(s);
  const ink = "#5a4526", gold = "url(#ac-g)", marble = "url(#ac-mv)";

  // Sky, sun, distant hills
  add(`<rect width="400" height="250" fill="url(#ac-sky)"/>
    <circle cx="330" cy="58" r="22" fill="#f7dc9c" opacity=".9"/><circle cx="330" cy="58" r="34" fill="#f7dc9c" opacity=".18"/>
    <path d="M0 150 C40 132 80 140 120 128 C160 118 200 130 240 122 C290 112 340 128 400 118 V175 H0Z" fill="#c9b48a" opacity=".55"/>
    <path d="M0 162 C50 150 90 156 150 146 C210 138 260 152 320 142 C360 136 380 142 400 138 V180 H0Z" fill="#b39d72" opacity=".5"/>`);
  // Birds
  for (const [x, y, s] of [[60, 40, 1], [78, 34, .8], [92, 46, .7], [250, 30, .9], [266, 38, .7]])
    add(`<path d="M${x} ${y} q${3 * s} ${-3 * s} ${6 * s} 0 q${3 * s} ${-3 * s} ${6 * s} 0" fill="none" stroke="#6b5a3c" stroke-width=".9"><animateTransform attributeName="transform" type="translate" values="0 0;3 -2;0 0" dur="${4 + s * 2}s" repeatCount="indefinite"/></path>`);
  // Sea
  add(`<rect x="0" y="178" width="400" height="72" fill="url(#ac-sea)"/>`);
  for (let i = 0; i < 26; i++) {
    const x = 40 + rnd() * 330, y = 182 + rnd() * 24, w = 6 + rnd() * 12;
    add(`<path d="M${x.toFixed(1)} ${y.toFixed(1)} q${w / 4} -2 ${w / 2} 0 t${w / 2} 0" fill="none" stroke="#d9e4d6" stroke-opacity=".55" stroke-width=".8"><animateTransform attributeName="transform" type="translate" values="0 0;${(2 + rnd() * 3).toFixed(1)} 0;0 0" dur="${(3 + rnd() * 3).toFixed(1)}s" repeatCount="indefinite"/></path>`);
  }
  // Boats
  for (const [x, y, s, d] of [[62, 196, .8, 9], [352, 199, .7, 11], [330, 186, .5, 13]])
    add(`<g transform="translate(${x} ${y}) scale(${s})"><g><animateTransform attributeName="transform" type="translate" values="0 0;6 1;0 0" dur="${d}s" repeatCount="indefinite"/>
      <path d="M-14 0 H14 L9 6 H-9Z" fill="#6b3a22" stroke="${ink}" stroke-width=".6"/><path d="M0 0 V-22" stroke="${ink}" stroke-width="1"/>
      <path d="M1 -21 Q11 -12 1 -3Z" fill="#f1e6cc" stroke="${ink}" stroke-width=".5"/><path d="M-1 -19 Q-8 -11 -1 -4Z" fill="#8b1424" stroke="${ink}" stroke-width=".5"/></g></g>`);

  // Promontory: cliff with rock strata, grass on top
  add(`<path d="M70 250 C76 220 84 200 92 182 C100 166 108 150 120 140 L290 138 C304 150 312 166 320 184 C328 204 336 226 342 250Z" fill="url(#ac-rock)" stroke="${ink}" stroke-width=".8"/>
    <path d="M96 196 C150 190 250 192 318 196 M88 214 C160 208 250 210 326 214 M80 232 C160 226 260 228 334 232" fill="none" stroke="#7d6240" stroke-width=".7" opacity=".7"/>
    <path d="M104 172 L112 178 M300 170 L292 178 M118 160 L126 166 M286 158 L280 166" stroke="#7d6240" stroke-width=".7" opacity=".7"/>
    <path d="M116 142 C150 134 260 134 294 140 L290 150 C250 146 160 146 120 150Z" fill="#8a9a5b" stroke="${ink}" stroke-width=".6"/>`);
  // Foam at the foot of the cliff
  add(`<path d="M82 192 C92 188 100 192 108 189 M306 190 C316 186 326 191 336 188" fill="none" stroke="#f4f0e2" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>`);

  // A road winds up the cliff to the city gate, with olive groves and vineyard rows on the slopes
  add(`<path d="M128 210 C170 204 236 200 270 192 C240 184 170 182 150 174 C176 166 214 164 232 158 C222 154 210 152 204 150" fill="none" stroke="#e3cf9f" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M128 210 C170 204 236 200 270 192 C240 184 170 182 150 174 C176 166 214 164 232 158 C222 154 210 152 204 150" fill="none" stroke="#9c7f52" stroke-width=".5" stroke-dasharray="2 2"/>`);
  for (let i = 0; i < 22; i++) {
    const x = 110 + rnd() * 195, y = 158 + rnd() * 46;
    add(`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(2.4 + rnd() * 2).toFixed(1)}" ry="${(1.6 + rnd()).toFixed(1)}" fill="${rnd() > .5 ? "#7d8f4e" : "#6a7d45"}" stroke="#46562c" stroke-width=".4"/>`);
  }
  for (let r = 0; r < 4; r++) add(`<path d="M${262 + r * 3} ${170 + r * 5} h${22 - r * 2}" stroke="#5f7a3a" stroke-width="1.3" stroke-dasharray="1.6 1.2"/>`);
  // Aqueduct running in from the left hills
  let aq = `<path d="M0 150 H128" stroke="${ink}" stroke-width=".6"/><rect x="0" y="146" width="128" height="5" fill="${marble}" stroke="${ink}" stroke-width=".5"/>`;
  for (let x = 0; x < 120; x += 12)
    aq += `<path d="M${x} 151 V176 H${x + 3} V160 A4.5 4.5 0 0 1 ${x + 12} 160 V176" fill="${marble}" stroke="${ink}" stroke-width=".5"/>`;
  add(`<g opacity=".95">${aq}</g>`);

  // City walls with towers and banners
  add(`<path d="M118 150 H292 V138 H118Z" fill="#d8c59c" stroke="${ink}" stroke-width=".7"/>`);
  for (let x = 120; x < 290; x += 6) add(`<rect x="${x}" y="134" width="3.4" height="4" fill="#d8c59c" stroke="${ink}" stroke-width=".4"/>`);
  for (const x of [114, 168, 236, 288]) {
    add(`<rect x="${x}" y="122" width="12" height="28" fill="#cdb98e" stroke="${ink}" stroke-width=".7"/><path d="M${x - 1} 122 H${x + 13} L${x + 6} 112Z" fill="#a8452c" stroke="${ink}" stroke-width=".6"/>
      <rect x="${x + 4.5}" y="130" width="3" height="5" rx="1.5" fill="#3b2a18"/>
      <path d="M${x + 6} 112 V100" stroke="${ink}" stroke-width=".8"/><path d="M${x + 6} 100 h9 l-2 3 l2 3 h-9Z" fill="#8b1424"><animateTransform attributeName="transform" type="skewY" values="0;-6;0;4;0" dur="2.6s" repeatCount="indefinite" additive="sum"/></path>`);
  }
  // Gate
  add(`<path d="M196 150 V141 A8 8 0 0 1 212 141 V150Z" fill="#3b2a18" stroke="${ink}" stroke-width=".6"/><path d="M194 141 A10 10 0 0 1 214 141" fill="none" stroke="${gold}" stroke-width="1.4"/>`);

  // Houses (insulae) on the terraces behind the walls
  const house = (x, y, w, h) => {
    const roof = ["#a8452c", "#b5583a", "#9a3c26", "#bf6a45"][Math.floor(rnd() * 4)];
    const wall = ["#efe2c2", "#e6d3aa", "#f3e8d0", "#dcc59a"][Math.floor(rnd() * 4)];
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${wall}" stroke="${ink}" stroke-width=".45"/><path d="M${x - 1.2} ${y} H${x + w + 1.2} L${x + w - 2} ${y - 4} H${x + 2}Z" fill="${roof}" stroke="${ink}" stroke-width=".45"/>`;
    for (let wx = x + 2; wx < x + w - 2; wx += 4) s += `<rect x="${wx}" y="${y + 2.5}" width="1.6" height="2.4" fill="#5b4126"/>`;
    return s;
  };
  for (const [y0, xs] of [[124, [126, 140, 152, 166, 228, 242, 256, 270]], [131, [132, 146, 160, 174, 222, 236, 250, 264, 278]]])
    for (const x of xs) add(house(x + rnd() * 2, y0 + rnd() * 2, 9 + Math.floor(rnd() * 6), 8 + Math.floor(rnd() * 3)));

  // Garden (left terrace): hedges, cypresses, umbrella pines, fountain
  add(`<path d="M120 112 H176 V122 H120Z" fill="#9aab68" stroke="${ink}" stroke-width=".5"/><path d="M122 114 H174 M122 120 H174" stroke="#6f8346" stroke-width="1.2" stroke-dasharray="3 2"/>`);
  const cypress = (x, y, h) => `<path d="M${x} ${y} C${x - 3} ${y - h * .4} ${x - 2} ${y - h * .8} ${x} ${y - h} C${x + 2} ${y - h * .8} ${x + 3} ${y - h * .4} ${x} ${y}Z" fill="#2f5d45" stroke="#1d3a2b" stroke-width=".5"/>`;
  const pine = (x, y) => `<path d="M${x} ${y} V${y - 10}" stroke="#5b4126" stroke-width="1.2"/><ellipse cx="${x}" cy="${y - 12}" rx="9" ry="4" fill="#4b6b3e" stroke="#2c4426" stroke-width=".5"/>`;
  for (const [x, h] of [[123, 22], [129, 26], [168, 24], [174, 20], [300, 22], [306, 18], [110, 18]]) add(cypress(x, x > 290 || x < 115 ? 140 : 114, h));
  add(pine(140, 108) + pine(160, 106) + pine(282, 106));
  const fountain = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
      <ellipse cx="0" cy="0" rx="9" ry="2.6" fill="#7fa7a0" stroke="${ink}" stroke-width=".6"/><rect x="-9" y="0" width="18" height="2.5" fill="${marble}" stroke="${ink}" stroke-width=".5"/>
      <rect x="-1.2" y="-8" width="2.4" height="8" fill="${marble}" stroke="${ink}" stroke-width=".4"/><ellipse cx="0" cy="-8" rx="4" ry="1.2" fill="${marble}" stroke="${ink}" stroke-width=".4"/>
      ${[-1, 1].map(d => `<path d="M0 -9 Q${d * 5} -15 ${d * 7} -1" fill="none" stroke="#cfe3e3" stroke-width="1" stroke-dasharray="2 2"><animate attributeName="stroke-dashoffset" from="8" to="0" dur=".8s" repeatCount="indefinite"/></path>`).join("")}
      <path d="M0 -9 V-14" stroke="#cfe3e3" stroke-width="1" stroke-dasharray="1.5 1.5"><animate attributeName="stroke-dashoffset" from="0" to="6" dur=".6s" repeatCount="indefinite"/></path></g>`;
  add(fountain(148, 121, .9));

  // Forum market (right terrace): stalls with striped awnings, amphorae, a second fountain
  add(`<path d="M232 112 H292 V122 H232Z" fill="#e2cfa6" stroke="${ink}" stroke-width=".5"/>`);
  for (let i = 0; i < 4; i++) {
    const x = 234 + i * 14;
    add(`<rect x="${x}" y="114" width="11" height="7" fill="#c8b083" stroke="${ink}" stroke-width=".4"/>
      <path d="M${x - 1} 114 L${x + 1} 109 H${x + 10} L${x + 12} 114Z" fill="${i % 2 ? "url(#ac-aw2)" : "url(#ac-aw)"}" stroke="${ink}" stroke-width=".4"/>
      <circle cx="${x + 3}" cy="118" r="1.3" fill="#c27b2e"/><circle cx="${x + 6}" cy="118.4" r="1.1" fill="#7a2a5e"/><path d="M${x + 8.5} 120.5 q-1.4 -2 0 -4 q1.4 2 0 4Z" fill="#a8452c"/>`);
  }
  add(fountain(226, 121.5, .55));

  // Acropolis: terrace, stair, and the temple with the ADMIN plate on its frieze
  add(`<path d="M176 108 H234 L238 116 H172Z" fill="#d8c59c" stroke="${ink}" stroke-width=".6"/>
    <path d="M196 116 L190 138 H220 L214 116Z" fill="#cdb98e" stroke="${ink}" stroke-width=".5"/>`);
  for (let y = 119; y < 138; y += 3) add(`<path d="M${194.4 - (y - 116) * .27} ${y} H${215.6 + (y - 116) * .27}" stroke="${ink}" stroke-width=".4"/>`);
  const T = { x: 166, w: 78, base: 106 };
  add(`<rect x="${T.x - 4}" y="${T.base}" width="${T.w + 8}" height="3" fill="${marble}" stroke="${ink}" stroke-width=".5"/>
    <rect x="${T.x - 2}" y="${T.base - 3}" width="${T.w + 4}" height="3" fill="${marble}" stroke="${ink}" stroke-width=".5"/>
    <rect x="${T.x}" y="${T.base - 6}" width="${T.w}" height="3" fill="${marble}" stroke="${ink}" stroke-width=".5"/>
    <rect x="${T.x + 4}" y="${T.base - 34}" width="${T.w - 8}" height="28" fill="#5a1838" opacity=".55"/>`);
  for (let i = 0; i < 8; i++) {
    const cx = T.x + 5 + i * ((T.w - 10) / 7);
    add(`<rect x="${cx - 2.2}" y="${T.base - 31}" width="4.4" height="25" fill="url(#ac-m)" stroke="${ink}" stroke-width=".45"/>
      <path d="M${cx - .8} ${T.base - 30} V${T.base - 7} M${cx + .8} ${T.base - 30} V${T.base - 7}" stroke="#a8946a" stroke-width=".35"/>
      <rect x="${cx - 3.2}" y="${T.base - 33}" width="6.4" height="2" fill="${gold}" stroke="#7a561c" stroke-width=".3"/>`);
  }
  // Entablature with the ADMIN plate, then the pediment with a laurel and acroteria
  const ey = T.base - 46;
  add(`<rect x="${T.x - 3}" y="${ey}" width="${T.w + 6}" height="13" fill="${marble}" stroke="${ink}" stroke-width=".6"/>
    <rect x="${T.x - 3}" y="${ey + 11}" width="${T.w + 6}" height="2" fill="${gold}"/>
    <rect x="${T.x + 13}" y="${ey + 1.5}" width="${T.w - 26}" height="9.5" rx="1" fill="url(#ac-plate)" stroke="#d7ad55" stroke-width=".8"/>
    <text x="${T.x + T.w / 2}" y="${ey + 8.9}" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-weight="700" font-size="7.2" letter-spacing="1.6" fill="url(#ac-g)" stroke="#2c0a22" stroke-width=".25" paint-order="stroke">${tag.replace(/[<&]/g, "")}</text>`);
  for (let x = T.x - 2; x < T.x + 12; x += 3) add(`<rect x="${x}" y="${ey + 2}" width="1.8" height="2" fill="#c9b78f"/>`);
  for (let x = T.x + T.w - 12; x < T.x + T.w + 2; x += 3) add(`<rect x="${x}" y="${ey + 2}" width="1.8" height="2" fill="#c9b78f"/>`);
  const px = T.x + T.w / 2;
  add(`<path d="M${T.x - 5} ${ey} L${px} ${ey - 18} L${T.x + T.w + 5} ${ey}Z" fill="${marble}" stroke="${ink}" stroke-width=".6"/>
    <path d="M${T.x + 4} ${ey - 1.5} L${px} ${ey - 15} L${T.x + T.w - 4} ${ey - 1.5}Z" fill="#5e0a16"/>
    <circle cx="${px}" cy="${ey - 6}" r="3.4" fill="none" stroke="${gold}" stroke-width="1.3" stroke-dasharray="1.6 .7"/>
    <path d="M${px} ${ey - 18} c-2 -3 -1 -5 0 -6 c1 1 2 3 0 6Z" fill="${gold}"/>
    <path d="M${T.x - 5} ${ey} c-1 -4 1 -6 3 -5 l1 4Z M${T.x + T.w + 5} ${ey} c1 -4 -1 -6 -3 -5 l-1 4Z" fill="${gold}"/>`);
  // Statues on the pediment corners and gilded tripods with sacred fire on the terrace
  for (const sx of [T.x - 7, T.x + T.w + 7])
    add(`<g transform="translate(${sx} ${T.base - 6})"><rect x="-3" y="0" width="6" height="2.5" fill="${marble}" stroke="${ink}" stroke-width=".4"/>
      <path d="M-1.8 0 L-1.2 -9 H1.2 L1.8 0Z" fill="url(#ac-m)" stroke="${ink}" stroke-width=".4"/><circle cx="0" cy="-10.4" r="1.5" fill="#efe4cb" stroke="${ink}" stroke-width=".4"/>
      <path d="M1 -8 L3.5 -13" stroke="#efe4cb" stroke-width="1.1" stroke-linecap="round"/><path d="M3.5 -13 L3.5 -16" stroke="${gold}" stroke-width=".9"/></g>`);
  for (const tx of [T.x - 14, T.x + T.w + 14])
    add(`<g transform="translate(${tx} ${T.base + 1})"><path d="M-3 0 L0 -7 L3 0 M0 -7 V0" stroke="#7a561c" stroke-width=".7" fill="none"/><path d="M-3.4 -7.5 H3.4 L2.4 -9.5 H-2.4Z" fill="${gold}"/>
      <path d="M-1.8 -9.5 C-2.4 -12 0 -12.5 0 -15 C1.6 -12.6 2.6 -11.6 1.8 -9.5Z" fill="#e8913a"><animate attributeName="d" values="M-1.8 -9.5 C-2.4 -12 0 -12.5 0 -15 C1.6 -12.6 2.6 -11.6 1.8 -9.5Z;M-1.8 -9.5 C-2 -12.4 .8 -12.8 .6 -16 C2 -12.6 2.4 -11.4 1.8 -9.5Z;M-1.8 -9.5 C-2.4 -12 0 -12.5 0 -15 C1.6 -12.6 2.6 -11.6 1.8 -9.5Z" dur="1.1s" repeatCount="indefinite"/></path></g>`);

  const defs = `<defs>
    <linearGradient id="ac-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8d3a8"/><stop offset=".7" stop-color="#f3e6c8"/><stop offset="1" stop-color="#efe0bd"/></linearGradient>
    <linearGradient id="ac-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f8f86"/><stop offset="1" stop-color="#2f5d55"/></linearGradient>
    <linearGradient id="ac-rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b99a6a"/><stop offset="1" stop-color="#7d6240"/></linearGradient>
    <linearGradient id="ac-m" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cdbd98"/><stop offset=".45" stop-color="#fbf5e6"/><stop offset="1" stop-color="#b9a67c"/></linearGradient>
    <linearGradient id="ac-mv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf5e6"/><stop offset="1" stop-color="#cbb991"/></linearGradient>
    <linearGradient id="ac-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6dc8e"/><stop offset="1" stop-color="#b8842e"/></linearGradient>
    <radialGradient id="ac-plate" cx=".5" cy="0" r="1.2"><stop offset="0" stop-color="#7a2a5e"/><stop offset=".55" stop-color="#4a1238"/><stop offset="1" stop-color="#2c0a22"/></radialGradient>
    <pattern id="ac-aw" width="3" height="6" patternUnits="userSpaceOnUse"><rect width="1.5" height="6" fill="#8b1424"/><rect x="1.5" width="1.5" height="6" fill="#f1e6cc"/></pattern>
    <pattern id="ac-aw2" width="3" height="6" patternUnits="userSpaceOnUse"><rect width="1.5" height="6" fill="#2f5d55"/><rect x="1.5" width="1.5" height="6" fill="#f1e6cc"/></pattern>
  </defs>`;
  return `<svg class="admin-city" viewBox="40 26 330 182" role="img" aria-label="${tag.replace(/["<&]/g, "")}: tempio della città-stato" xmlns="http://www.w3.org/2000/svg">${defs}${P.join("")}</svg>`;
}
