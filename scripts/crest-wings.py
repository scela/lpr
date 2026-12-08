p='/home/user/lpr/assets/img/champion-crest.svg'; s=open(p).read()
a=s.index('<g class="wing-l">'); b=s.index('<g class="sword-l"')
T=1.6; D=0.55
rows=[('gPrim',9,146,214,105,140,11,0.10),('gMid',8,151,209,76,92,11,0.05),('gCov',7,156,204,56,60,10,0.0)]
RX,RY=160,200
out=[]
for fill,n,amin,amax,lmin,lmax,h,rd in rows:
  for k in range(n):
    A=amin+(amax-amin)*k/(n-1); L=lmin+(lmax-lmin)*k/(n-1)
    ry=RY-(A-180)*0.5; rx=RX+(0 if fill=='gPrim' else 2 if fill=='gMid' else 4)
    t=(A-146)/(214-146)*0.85+rd
    f1=t/T; f2=(t+D)/T
    p_=100; sx=min(1,105/L)
    kt=f'0;{f1:.3f};{f2:.3f};1'; ks='0 0 1 1;.2 .7 .3 1;0 0 1 1'
    def anim(typ,v0,v1): return f'<animateTransform attributeName="transform" type="{typ}" additive="sum" values="{v0};{v0};{v1};{v1}" keyTimes="{kt}" keySplines="{ks}" calcMode="spline" dur="{T}s" begin="0s" fill="freeze"/>'
    out.append(f'<g transform="translate({rx:.1f} {ry:.1f}) rotate({A:.1f})">'
      + anim('rotate','-12','0') + anim('translate',f'-{p_} 0','0 0') + anim('scale',f'{sx:.2f} 1','1 1')
      + f'<path d="M0 0 C{.22*L:.1f} -{h:.1f} {.7*L:.1f} -{h*1.05:.1f} {L:.1f} 0 C{.7*L:.1f} {h*.75:.1f} {.22*L:.1f} {h*.7:.1f} 0 0Z" fill="url(#{fill})" stroke="#5c3d14" stroke-width=".9"/>'
      + f'<path d="M{.08*L:.1f} 0 L{.9*L:.1f} 0" stroke="#5c3d14" stroke-opacity=".35" stroke-width=".7"/></g>')
feathers=''.join(out)
breath='<animateTransform attributeName="transform" type="rotate" values="0 0 0;-5 0 0;0 0 0" keyTimes="0;.5;1" keySplines=".45 0 .55 1;.45 0 .55 1" calcMode="spline" dur="3.6s" begin="1.7s" repeatCount="indefinite"/>'
wing=f'<g transform="translate({RX} {RY})"><g>{breath}<g transform="translate(-{RX} -{RY})">{feathers}</g></g></g>'
new=f'<g class="wing-l">{wing}</g><g class="wing-r"><g transform="translate(420 0) scale(-1 1)">{wing}</g></g>'
s=s[:a]+new+s[b:]
s=s.replace('width="924"','width="823"').replace('begin=".95s"','begin="1.15s"')
s=s.replace('translate(62 377)','translate(94 338)').replace('translate(358 377)','translate(326 338)')
s=s.replace('begin="2.2s;shineGo.end+4s"','begin="2.5s;shineGo.end+4s"').replace('begin="1.7s;shineGo.end+3.2s"','begin="2s;shineGo.end+3.2s"')
open('/tmp/gen/crest.svg','w').write(s)
