# Builds the gladius mark (header) and the app icons from assets/img/gladius.png.
# The wolf was dropped from everything except the home fire wolf (his request, 12/12).
from PIL import Image
import os
D = os.path.join(os.path.dirname(__file__), "..", "assets", "img")
src = Image.open(os.path.join(D, "gladius.png")).convert("RGBA")
ANG = 40  # degrees counter-clockwise: hilt bottom-left, tip top-right

def diag(length):
    w = length; h = round(src.height * length / src.width)
    s = src.resize((w, h), Image.LANCZOS).rotate(ANG, Image.BICUBIC, expand=True)
    return s.crop(s.getbbox())

# Header mark (shown ~36px high)
m = diag(420); m.save(os.path.join(D, "gladius-mark.png"), optimize=True)

def icon(size, frac, name, bg=(244, 234, 216, 255)):
    im = Image.new("RGBA", (size * 4, size * 4), bg)
    s = diag(round(size * 4 * frac))
    im.alpha_composite(s, ((im.width - s.width) // 2, (im.height - s.height) // 2))
    im = im.resize((size, size), Image.LANCZOS)
    im.convert("RGB").save(os.path.join(D, name), optimize=True)

icon(512, 1.18, "icon-512.png")
icon(192, 1.18, "icon-192.png")
icon(180, 1.18, "apple-touch-icon.png")
icon(512, 0.86, "icon-maskable-512.png")   # inside the 80% safe circle
icon(64, 1.30, "favicon.png", (252, 245, 233, 255))
