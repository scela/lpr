# Generates assets/img/champion-crest.svg (wings + crossed gladii behind the champion photo). Then set viewBox to the drawing bbox.
import math
W,H=420,420; CX,CY=210,200
def feather(L,w,col,ang,x,y,stroke="#5c3d14"):
    p=f"M0 0 C{L*.22:.1f} {-w:.1f} {L*.7:.1f} {-w*1.05:.1f} {L:.1f} 0 C{L*.7:.1f} {w*.75:.1f} {L*.22:.1f} {w*.7:.1f} 0 0Z"
    vein=f"M{L*.08:.1f} 0 L{L*.9:.1f} 0"
    return f'<g transform="translate({x:.1f} {y:.1f}) rotate({ang:.1f})"><path d="{p}" fill="{col}" stroke="{stroke}" stroke-width=".9"/><path d="{vein}" stroke="{stroke}" stroke-opacity=".35" stroke-width=".7"/></g>'
def wing():
    out=[]; sx,sy=CX-52,CY-18
    # primaries (long flight feathers), drawn back to front
    n=9
    for i in range(n):
        t=i/(n-1)
        ang=163+t*84          # from left-down to up-left
        L=112+t*58
        out.append(feather(L,11,"url(#gPrim)",ang,sx-6,sy+6))
    n=8
    for i in range(n):
        t=i/(n-1); ang=170+t*72; L=74+t*30
        out.append(feather(L,10,"url(#gMid)",ang,sx,sy))
    n=7
    for i in range(n):
        t=i/(n-1); ang=178+t*58; L=46
        out.append(feather(L,9,"url(#gCov)",ang,sx+4,sy-2))
    return "\n".join(out)
def sword(rot):
    return f'''<g transform="translate({CX} {CY}) rotate({180+rot}) translate(0 72)">
  <path d="M0 -215 L8.5 -190 L8 -10 L-8 -10 L-8.5 -190 Z" fill="url(#gBlade)" stroke="#4a3b2c" stroke-width="1.1"/>
  <path d="M0 -195 V-14" stroke="#6d5e4b" stroke-opacity=".55" stroke-width="1.4"/>
  <rect x="-19" y="-11" width="38" height="8" rx="3.5" fill="url(#gGold)" stroke="#5c3d14" stroke-width="1"/>
  <rect x="-4.8" y="-3" width="9.6" height="32" rx="3" fill="#77071b" stroke="#3d0410" stroke-width="1"/>
  <path d="M-4.8 5H4.8M-4.8 13H4.8M-4.8 21H4.8" stroke="#3d0410" stroke-width=".8" opacity=".7"/>
  <ellipse cx="0" cy="34" rx="10" ry="7.5" fill="url(#gGold)" stroke="#5c3d14" stroke-width="1"/>
</g>'''
defs='''<defs>
<linearGradient id="gPrim" x1="0" x2="1"><stop offset="0" stop-color="#9c6d22"/><stop offset="1" stop-color="#d9b46a"/></linearGradient>
<linearGradient id="gMid" x1="0" x2="1"><stop offset="0" stop-color="#b0812f"/><stop offset="1" stop-color="#e4c788"/></linearGradient>
<linearGradient id="gCov" x1="0" x2="1"><stop offset="0" stop-color="#c49743"/><stop offset="1" stop-color="#efdcaa"/></linearGradient>
<linearGradient id="gGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e7c87f"/><stop offset="1" stop-color="#9c6d22"/></linearGradient>
<linearGradient id="gBlade" x1="0" x2="1"><stop offset="0" stop-color="#cfc6b4"/><stop offset=".5" stop-color="#f4eee2"/><stop offset=".51" stop-color="#b9ae98"/><stop offset="1" stop-color="#d8cfbd"/></linearGradient>
</defs>'''
w=wing()
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">{defs}
<g id="wingL">{w}</g><g transform="translate({W} 0) scale(-1 1)">{w}</g>
{sword(-27)}{sword(27)}
</svg>'''
open('/home/user/lpr/assets/img/champion-crest.svg','w').write(svg)

