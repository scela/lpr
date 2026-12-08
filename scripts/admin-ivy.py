"""Generate the ivy still-life overlays for the ADMIN mark (assets/img/ivy-l.svg, ivy-r.svg).
Coordinates: the badge occupies x 14..(beyond) / y 10..30 in the left piece, mirrored for the right piece."""
import math, os
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "img")

# Ivy leaf (Hedera): 5 lobes, base at origin, pointing up (-y), length 1.
LEAF = ("M0 0 C.22 .08 .5 .04 .62 -.14 C.6 -.22 .5 -.26 .44 -.3 C.58 -.4 .62 -.56 .52 -.66 "
        "C.42 -.66 .32 -.62 .24 -.62 C.26 -.8 .14 -.96 0 -1 C-.14 -.96 -.26 -.8 -.24 -.62 "
        "C-.32 -.62 -.42 -.66 -.52 -.66 C-.62 -.56 -.58 -.4 -.44 -.3 C-.5 -.26 -.6 -.22 -.62 -.14 "
        "C-.5 .04 -.22 .08 0 0Z")
VEINS = "M0 0 L0 -.9 M0 -.08 L.44 -.48 M0 -.08 L-.44 -.48 M0 -.04 L.48 -.14 M0 -.04 L-.48 -.14"

def leaf(x, y, size, angle, shade=0):
    g = ["url(#lg0)", "url(#lg1)", "url(#lg2)"][shade]
    return (f'<g transform="translate({x:.2f} {y:.2f}) rotate({angle:.1f}) scale({size:.2f})">'
            f'<path d="{LEAF}" fill="{g}" stroke="#16302a" stroke-width="{0.9/size:.3f}"/>'
            f'<path d="{VEINS}" fill="none" stroke="#b9cfa0" stroke-opacity=".75" stroke-width="{0.55/size:.3f}" stroke-linecap="round"/></g>')

def grapes(cx, cy, r):
    rows = [(0, 3), (1, 3), (2, 2), (3, 2), (4, 1)]
    out = []
    for i, (row, n) in enumerate(rows):
        for k in range(n):
            x = cx + (k - (n - 1) / 2) * r * 1.75 + (row % 2) * r * .15
            y = cy + row * r * 1.5
            out.append(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r:.2f}" fill="url(#gr)" stroke="#2a0b22" stroke-width=".35"/>'
                       f'<circle cx="{x - r*.35:.2f}" cy="{y - r*.4:.2f}" r="{r*.28:.2f}" fill="#f3d9ef" fill-opacity=".55"/>')
    return "".join(out)

DEFS = """<defs>
<linearGradient id="lg0" x1="0" y1="0" x2="0" y2="-1" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="#1f4038"/><stop offset="1" stop-color="#3f6e58"/></linearGradient>
<linearGradient id="lg1" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#2a5345"/><stop offset="1" stop-color="#5d8a63"/></linearGradient>
<linearGradient id="lg2" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#36614c"/><stop offset="1" stop-color="#7d9f6a"/></linearGradient>
<radialGradient id="gr" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#9a4f86"/><stop offset=".6" stop-color="#5a1c4a"/><stop offset="1" stop-color="#2e0b27"/></radialGradient>
</defs>"""

def svg(body, w, h):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 {w+12} {h+12}" width="{w+12}" height="{h+12}">{DEFS}{body}</svg>'

STEM = 'fill="none" stroke="#4a3a22" stroke-linecap="round"'
# LEFT: a vine climbs from below the badge up the left edge and creeps over the top edge, invading the plate.
left = [
    f'<path d="M4 45 C9 38 12 32 13 25 C14 18 13 12 18 9 C23 6 30 8 36 9.5 C40 10.5 44 10 48 9" {STEM} stroke-width="1.4"/>',
    f'<path d="M13 23 C9 21 6 18 5 14 M17 10 C15 6 17 3 20 1.5 M30 8.6 C32 6 35 5 38 5" {STEM} stroke-width=".9"/>',
    leaf(12, 37, 10, -115, 0), leaf(4.5, 44, 9, -30, 1), leaf(5, 14, 10, -35, 1),
    leaf(13.5, 26, 8.5, 75, 2), leaf(20, 2, 9, 20, 2), leaf(15, 12, 8, -60, 0),
    leaf(38, 5, 8, 70, 1), leaf(27, 8.5, 7, 20, 0), leaf(45, 9.5, 6, 110, 2),
]
# RIGHT: a vine drapes over the top-right corner and hangs down the right edge with a grape bunch.
right = [
    f'<path d="M0 9 C7 8 14 9.5 20 8.5 C26 7.5 31 10 33 15 C35 21 34 27 35 33 C35.5 37 35 40 34 44" {STEM} stroke-width="1.4"/>',
    f'<path d="M24 7.6 C25 4 28 2 32 2 M34 22 C38 22 41 20 43 17 M28.5 30 L28.5 33" {STEM} stroke-width=".9"/>',
    grapes(28.5, 33.5, 2.1),
    leaf(32, 2.4, 9, 75, 2), leaf(43, 17, 9.5, 60, 1), leaf(34, 14, 10, 115, 0),
    leaf(34.5, 44, 9, 175, 0), leaf(9, 9, 7.5, -20, 2), leaf(35, 28, 8, 140, 1), leaf(19, 8, 7, -25, 0), leaf(40, 37, 7, -110, 2),
]
open(os.path.join(OUT, "ivy-l.svg"), "w").write(svg("".join(left), 48, 46))
open(os.path.join(OUT, "ivy-r.svg"), "w").write(svg("".join(right), 48, 46))
