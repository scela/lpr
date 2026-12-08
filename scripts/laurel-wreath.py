import math
C=100; R=78; out=[]
def leaf(cx,cy,ang,L,W,fill):
    return f'<path transform="translate({cx:.1f} {cy:.1f}) rotate({ang:.1f})" d="M0 0 C{L*.3:.1f} {-W:.1f} {L*.75:.1f} {-W*.9:.1f} {L:.1f} 0 C{L*.75:.1f} {W*.9:.1f} {L*.3:.1f} {W:.1f} 0 0Z" fill="url(#{fill})" stroke="#6b4512" stroke-width=".8"/>'
branch=[]
# stem along arc from bottom (angle 100deg, measured from +x, y down) up to top-left (215deg)... use SVG angles: bottom = 90
a0, a1, n = 104, 248, 11
pts=[]
for i in range(n):
    t=i/(n-1); a=math.radians(a0+(a1-a0)*t)
    x=C+R*math.cos(a); y=C+R*math.sin(a)
    tang=math.degrees(a)+90  # direction of growth (counterclockwise increasing angle -> upward on left)
    size=1-0.45*t
    L=26*size+6; W=7*size+2
    # outer leaf and inner leaf, tilted outward/inward from tangent
    branch.append(leaf(x,y,tang-38,L,W,'gA'))
    branch.append(leaf(x,y,tang+38,L*.9,W*.9,'gB'))
    pts.append((x,y))
stem='M'+' L'.join(f'{x:.1f} {y:.1f}' for x,y in pts)
tip=pts[-1]; ta=math.degrees(math.radians(a1))+90
branch.append(leaf(tip[0],tip[1],ta,14,4,'gA'))
left=f'<path d="{stem}" fill="none" stroke="#7a5216" stroke-width="2.2" stroke-linecap="round"/>'+''.join(branch)
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs>
<linearGradient id="gA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0d690"/><stop offset=".55" stop-color="#c99a3e"/><stop offset="1" stop-color="#8c621f"/></linearGradient>
<linearGradient id="gB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2c27a"/><stop offset="1" stop-color="#a7782c"/></linearGradient>
</defs><g id="l">{left}</g><g transform="translate(200 0) scale(-1 1)">{left}</g>
<path d="M88 176 Q100 170 112 176 L118 190 L108 184 L100 192 L92 184 L82 190 Z" fill="#8f1d26" stroke="#5c0f16" stroke-width=".8"/>
</svg>'''
open('/home/user/lpr/assets/img/laurel-wreath.svg','w').write(svg)
