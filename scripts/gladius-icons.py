# Builds the header gladius mark and the app icons (two crossed gladii) from assets/img/gladius.png.
# The wolf was dropped from everything except the home fire wolf (his request, 12/12).
from PIL import Image
import os
D = os.path.join(os.path.dirname(__file__), "..", "assets", "img")
src = Image.open(os.path.join(D, "gladius.png")).convert("RGBA")
# Mirror copy: pointing left, but with the LPR letters still upright (only the text box turns back).
TXT = (221, 27, 329, 85)
left = src.rotate(180)
w, h = src.size
box = (w - TXT[2], h - TXT[3], w - TXT[0], h - TXT[1])
left.paste(left.crop(box).rotate(180), box)

def scaled(im, length):
    return im.resize((length, round(im.height * length / im.width)), Image.LANCZOS)
def crop(im): return im.crop(im.getbbox())

# Header mark: one diagonal gladius
crop(scaled(src, 420).rotate(40, Image.BICUBIC, expand=True)).save(os.path.join(D, "gladius-mark.png"), optimize=True)

# Two gladii crossed, hilts down, crossing at the middle of the blades
def crossed(length, ang=50, along=.2):
    a = scaled(src, length).rotate(ang, Image.BICUBIC, expand=True)       # tip top-right
    b = scaled(left, length).rotate(-ang, Image.BICUBIC, expand=True)     # tip top-left
    import math
    d = round(length * along * math.cos(math.radians(ang)))  # cross on the blades, above the LPR banners
    S = max(a.width, a.height) + 2 * d + 4
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    im.alpha_composite(b, ((S - b.width) // 2 + d, (S - b.height) // 2))
    im.alpha_composite(a, ((S - a.width) // 2 - d, (S - a.height) // 2))
    return crop(im)
X = crossed(1600)
X.save(os.path.join(D, "gladii-crossed.png"), optimize=True)

def icon(size, frac, name, bg=None):
    S = size * 4
    im = Image.new("RGBA", (S, S), bg or (0, 0, 0, 0))
    k = S * frac / max(X.size)
    x = X.resize((round(X.width * k), round(X.height * k)), Image.LANCZOS)
    im.alpha_composite(x, ((S - x.width) // 2, (S - x.height) // 2))
    im = im.resize((size, size), Image.LANCZOS)
    (im if not bg else im.convert("RGB")).save(os.path.join(D, name), optimize=True)

CREAM = (244, 234, 216, 255)
icon(512, .96, "icon-512.png")                    # transparent (his request)
icon(192, .96, "icon-192.png")
icon(64, 1.0, "favicon.png")
icon(180, .86, "apple-touch-icon.png", CREAM)     # iOS paints transparency black: keep a background
icon(512, .74, "icon-maskable-512.png", CREAM)    # Android masks need a full square
