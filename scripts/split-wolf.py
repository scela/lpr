# Splits assets/img/logo.png into wolf-head.png + wolf-body.png for the "raise the head" animation
# (assets/wolf-fire.js). Run from the repo root: python3 scripts/split-wolf.py
# The head is cut a few px inside the collar line; the body keeps a neck wedge under the head.
from PIL import Image
import numpy as np
im = Image.open('assets/img/logo.png').convert('RGBA'); a = np.array(im); H, W = a.shape[:2]
red = (a[:,:,3] > 128) & (a[:,:,0] < 200) & (a[:,:,1] < 90)
gap = {}
for y in range(80, 160):
    row = red[y]; xs = [x for x in range(108, 140) if not row[x] and row[x-4:x].any() and row[x+1:x+6].any()]
    if xs: gap[y] = min(xs)
PX, PY, ANG = 118, 95, 14
yy, xx = np.mgrid[0:H, 0:W]
edge = np.full(H, 0.0)
for y in range(H):
    edge[y] = (gap[y] - 5) if y in gap else (116 if y < 88 else 117)
mask = (yy >= 30) & (yy <= 151) & (xx < edge[:, None]) & (xx < 150)
# body keeps a neck under the head (only red pixels), shown when the head lifts
lim = np.where(yy < 110, edge[:, None] - 14, (edge[110] - 14) + (yy - 110) * (100 - (edge[110] - 14)) / 41)
neck = mask & red & (xx >= lim) & (yy >= 84)
body = a.copy(); body[mask & ~neck] = 0
head = a.copy(); head[~mask] = 0
Image.fromarray(body).save('assets/img/wolf-body.png'); Image.fromarray(head).save('assets/img/wolf-head.png')
