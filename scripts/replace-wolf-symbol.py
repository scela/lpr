import sys, math
from PIL import Image, ImageDraw
import numpy as np
from scipy import ndimage
WU = [(241,230,200),(93,127,163),(43,35,32),(200,116,63),(95,125,78)]  # muted W U B R G
def process(src, dst, dots=True, opaque_bg=None):
    img = Image.open(src).convert('RGBA'); a = np.array(img).astype(int)
    H, W = a.shape[:2]
    # wolf colour = most common strongly-coloured opaque pixel
    op = a[a[:,:,3] > 250][:, :3]
    cols, counts = np.unique(op, axis=0, return_counts=True)
    order = np.argsort(-counts)
    wolf = None
    for i in order:
        c = cols[i]
        if opaque_bg is not None and np.abs(c - np.array(opaque_bg)).sum() < 30: continue
        wolf = c; break
    dist = np.abs(a[:,:,:3] - wolf).sum(axis=2)
    iswolf = (a[:,:,3] > 128) & (dist < 120)
    lab, n = ndimage.label(~iswolf)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:,0], lab[:,-1]])))
    best = None
    for i in range(1, n+1):
        if i in border: continue
        ys, xs = np.where(lab == i)
        cx = (xs.min()+xs.max())/2/W
        if 0.42 < cx < 0.62 and (best is None or len(ys) > best[1]): best = (i, len(ys), xs.min(), xs.max(), ys.min(), ys.max())
    if not best: print('no symbol', src); return
    i, area, x0, x1, y0, y1 = best
    mask = ndimage.binary_dilation(lab == i, iterations=max(1, round(W/240)))
    a[mask, :3] = wolf; a[mask, 3] = 255
    if opaque_bg is None:  # soft edges left by the old symbol: make them solid wolf
        box = a[max(0,y0-2):y1+3, max(0,x0-2):x1+3]
        semi = (box[:,:,3] > 20)
        box[semi, :3] = wolf; box[semi, 3] = 255
    out = Image.fromarray(a.astype('uint8'), 'RGBA')
    print(src, 'wolf', wolf, 'hole', best)
    if dots:
        S = 8; w = x1 - x0 + 1
        cx, cy = (x0 + x1 + 1)/2, (y0 + y1 + 1)/2 - w*0.02
        R, r = w*0.37, w*0.12
        big = Image.new('RGBA', (W*S, H*S), (0,0,0,0)); d = ImageDraw.Draw(big)
        ring = r*0.28
        for k in range(5):
            ang = -math.pi/2 + k*2*math.pi/5
            px, py = cx + R*math.cos(ang), cy + R*math.sin(ang)
            d.ellipse([(px-r-ring)*S, (py-r-ring)*S, (px+r+ring)*S, (py+r+ring)*S], fill=(184,132,46,255))
            d.ellipse([(px-r)*S, (py-r)*S, (px+r)*S, (py+r)*S], fill=WU[k]+(255,))
        out.alpha_composite(big.resize((W, H), Image.LANCZOS))
    out.save(dst)
src = sys.argv[1]; dst = sys.argv[2]; dots = sys.argv[3] == '1'
bg = tuple(map(int, sys.argv[4].split(','))) if len(sys.argv) > 4 else None
process(src, dst, dots, bg)
