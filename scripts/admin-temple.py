"""Generate the Roman temple front around the ADMIN mark (1 unit = 0.1em of the mark):
assets/img/adm-side.svg (column + caryatid holding the plate, mirrored on the right),
adm-ped.svg (pediment with a laurel wreath), adm-frieze.svg (repeating entablature tile)."""
import math, os
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "img")
MARBLE = """<linearGradient id="m" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cdbd98"/><stop offset=".45" stop-color="#fbf5e6"/><stop offset="1" stop-color="#b9a67c"/></linearGradient>
<linearGradient id="mv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf5e6"/><stop offset="1" stop-color="#cbb991"/></linearGradient>
<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d78e"/><stop offset="1" stop-color="#a8792a"/></linearGradient>"""
INK = "#6e5a35"

def svg(w, h, body, extra=""):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w*10}" height="{h*10}" preserveAspectRatio="none"><defs>{MARBLE}{extra}</defs>{body}</svg>'

# Side: column (outer) + caryatid (inner) whose raised arm grips the plate corner. Plate edge at x=15.
side = f'''
<rect x=".2" y="17.6" width="5.6" height="1.4" fill="url(#mv)" stroke="{INK}" stroke-width=".25"/>
<rect x=".7" y="16.9" width="4.6" height=".8" rx=".3" fill="url(#mv)" stroke="{INK}" stroke-width=".25"/>
<path d="M1.25 3.2 L4.75 3.2 L4.6 16.9 L1.4 16.9Z" fill="url(#m)" stroke="{INK}" stroke-width=".25"/>
<path d="M2.1 3.6 V16.6 M3 3.6 V16.6 M3.9 3.6 V16.6" stroke="#a8946a" stroke-width=".22"/>
<rect x="0" y="0" width="6" height=".9" fill="url(#g)" stroke="#7a561c" stroke-width=".22"/>
<path d="M.6 .9 H5.4 L4.9 2.4 H1.1Z" fill="url(#mv)" stroke="{INK}" stroke-width=".22"/>
<circle cx="1.1" cy="2" r=".95" fill="url(#g)" stroke="#7a561c" stroke-width=".22"/><circle cx="1.1" cy="2" r=".35" fill="#7a561c"/>
<circle cx="4.9" cy="2" r=".95" fill="url(#g)" stroke="#7a561c" stroke-width=".22"/><circle cx="4.9" cy="2" r=".35" fill="#7a561c"/>
<rect x="1.2" y="2.6" width="3.6" height=".6" fill="url(#g)"/>
<rect x="6.8" y="18" width="7.4" height="1" fill="url(#mv)" stroke="{INK}" stroke-width=".22"/>
<path d="M8.3 0 H12.1 L11.7 1.5 H8.7Z" fill="url(#g)" stroke="#7a561c" stroke-width=".22"/>
<path d="M8.5 .55 H11.9" stroke="#7a561c" stroke-width=".2"/>
<path d="M14.8 .9 C14.2 2 13.4 3 12.6 3.9 L11.7 4.6" fill="none" stroke="{INK}" stroke-width="1.15" stroke-linecap="round"/>
<path d="M14.8 .9 C14.2 2 13.4 3 12.6 3.9 L11.7 4.6" fill="none" stroke="#f1e8d2" stroke-width=".75" stroke-linecap="round"/>
<circle cx="14.9" cy=".85" r=".55" fill="#efe4cb" stroke="{INK}" stroke-width=".2"/>
<ellipse cx="10.2" cy="2.75" rx="1.2" ry="1.3" fill="#f4ead3" stroke="{INK}" stroke-width=".22"/>
<path d="M9 2.4 C9 1.4 11.4 1.3 11.4 2.4 C11.6 3.2 11.8 3.8 11.3 4.3 M9 2.4 C8.8 3.2 8.7 3.8 9.1 4.3" fill="#b9a67c" stroke="{INK}" stroke-width=".18"/>
<rect x="9.75" y="3.9" width=".9" height=".7" fill="#efe4cb"/>
<path d="M8.4 4.5 C9.2 4.2 11.2 4.2 12 4.5 L12.6 9.2 L13.9 18 H7 L8.1 9.2Z" fill="url(#m)" stroke="{INK}" stroke-width=".25"/>
<path d="M7.9 8.7 C9 9.6 11.6 9.6 12.6 8.7 L12.9 10.3 C11.5 11 9 11 7.7 10.3Z" fill="url(#mv)" stroke="{INK}" stroke-width=".2"/>
<path d="M8.6 11 C8.4 13.5 8.2 15.5 8 17.8 M9.6 11.2 V17.8 M10.6 11.2 C10.7 13.5 10.8 15.6 10.9 17.8 M11.6 11.1 C11.9 13.4 12.2 15.6 12.6 17.8 M9.3 5 L9.6 8.6 M10.9 5 L10.7 8.6" fill="none" stroke="#a8946a" stroke-width=".2"/>
<path d="M8.4 4.8 C7.6 6.2 7.4 7.6 7.9 8.8" fill="none" stroke="{INK}" stroke-width="1" stroke-linecap="round"/>
<path d="M8.4 4.8 C7.6 6.2 7.4 7.6 7.9 8.8" fill="none" stroke="#efe4cb" stroke-width=".6" stroke-linecap="round"/>
<path d="M7 18 H13.9" stroke="url(#g)" stroke-width=".45"/>
'''
open(os.path.join(OUT, "adm-side.svg"), "w").write(svg(15, 19, side))

# Pediment: marble cornice, burgundy tympanum, gold laurel wreath, gold acroteria.
leaves = []
for ts in (range(100, 240, 22), range(80, -60, -22)):
    for t in ts:
        r = math.radians(t); x, y = 28 + 2.5 * math.cos(r), 6.4 + 2.5 * math.sin(r)
        leaves.append(f'<ellipse cx="{x:.2f}" cy="{y:.2f}" rx=".95" ry=".4" transform="rotate({t + 90 + (25 if t > 90 else -25)} {x:.2f} {y:.2f})" fill="url(#g)"/>')
ped = f'''
<path d="M.5 10 L28 .9 L55.5 10Z" fill="url(#mv)" stroke="{INK}" stroke-width=".3"/>
<path d="M5.5 9.3 L28 2.6 L50.5 9.3Z" fill="#5e0a16" stroke="#3a0610" stroke-width=".25"/>
<path d="M2.6 9.6 L28 1.7 L53.4 9.6" fill="none" stroke="url(#g)" stroke-width=".35"/>
<path d="M26.2 4.6 A2.5 2.5 0 1 0 29.8 4.6" fill="none" stroke="#c99a3e" stroke-width=".22"/><circle cx="28" cy="8.9" r=".45" fill="url(#g)"/>
{"".join(leaves)}
<path d="M28 .9 C27 -.2 26.6 -.9 28 -1.6 C29.4 -.9 29 -.2 28 .9Z" fill="url(#g)" stroke="#7a561c" stroke-width=".15"/>
<path d="M.5 10 C.4 8.6 1 7.8 2.2 8.4 L2.6 9.6Z M55.5 10 C55.6 8.6 55 7.8 53.8 8.4 L53.4 9.6Z" fill="url(#g)"/>
'''
open(os.path.join(OUT, "adm-ped.svg"), "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -2 56 12" width="560" height="120"><defs>{MARBLE}</defs>{ped}</svg>')

# Entablature tile (10 x 7): cornice, dentils, burgundy frieze with a gold meander, architrave.
frieze = f'''
<rect x="0" y="0" width="10" height="1.6" fill="url(#mv)"/><rect x="0" y="1.45" width="10" height=".25" fill="url(#g)"/>
<rect x="0" y="1.7" width="10" height="1.1" fill="#d9c9a4"/>
<rect x=".4" y="1.7" width="1.5" height="1.1" fill="#f8f1df"/><rect x="2.9" y="1.7" width="1.5" height="1.1" fill="#f8f1df"/><rect x="5.4" y="1.7" width="1.5" height="1.1" fill="#f8f1df"/><rect x="7.9" y="1.7" width="1.5" height="1.1" fill="#f8f1df"/>
<rect x="0" y="2.8" width="10" height="2.7" fill="#5e0a16"/>
<path d="M0 5.05 H8.6 V3.25 H3.4 V4.45 H6.6 V3.95" fill="none" stroke="url(#g)" stroke-width=".38" stroke-linejoin="miter"/>
<path d="M8.6 5.05 H10" fill="none" stroke="url(#g)" stroke-width=".38"/>
<rect x="0" y="5.5" width="10" height="1.5" fill="url(#mv)"/><rect x="0" y="6.15" width="10" height=".18" fill="#a8946a"/>
<rect x="0" y="6.85" width="10" height=".15" fill="{INK}"/><rect x="0" y="0" width="10" height=".15" fill="{INK}"/>
'''
open(os.path.join(OUT, "adm-frieze.svg"), "w").write(svg(10, 7, frieze))
