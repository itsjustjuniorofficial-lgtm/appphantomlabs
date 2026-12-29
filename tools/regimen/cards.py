"""Draws the card papers and the paper texture in assets/regimen.

Each card is a height map lit from the upper left, so the grain, the raised
buildings and the beveled edges catch light the way real stock does.
Run: python3 tools/regimen/cards.py   (needs numpy and Pillow)
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'regimen')
W, H = 1050, 600  # 3.5 x 2 inches
rng = np.random.default_rng(1987)


def blur(a, s):
    """Gaussian blur of a float array (separable, edges reflected)."""
    r = max(1, int(s * 3))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2)
    k /= k.sum()
    for ax in (0, 1):
        pad = [(0, 0), (0, 0)]
        pad[ax] = (r, r)
        p = np.pad(a, pad, mode='reflect')
        a = np.apply_along_axis(lambda m: np.convolve(m, k, 'valid'), ax, p)
    return a


def noise(s, shape=(H, W)):
    n = blur(rng.standard_normal(shape), s) if s else rng.standard_normal(shape)
    return (n - n.mean()) / n.std()


def light(height, strength):
    """How much brighter each point is when lit from the upper left."""
    gy, gx = np.gradient(height)
    return (-(gx * 0.62 + gy * 0.78)) * -strength


def fibers(count, length, seed):
    im = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(im)
    r = np.random.default_rng(seed)
    for _ in range(count):
        x, y, a = r.uniform(0, W), r.uniform(0, H), r.uniform(0, np.pi)
        pts = [(x, y)]
        for _ in range(int(r.uniform(3, length))):
            a += r.normal(0, 0.5)
            x += np.cos(a) * 5
            y += np.sin(a) * 5
            pts.append((x, y))
        d.line(pts, fill=int(r.uniform(60, 200)), width=1)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(0.7)), float) / 255


# The same skyline as the home screen (src/regimen/art/city.ts), 390 wide.
CITY = [(-8, 46, 150, 'flat'), (40, 34, 206, 'set'), (76, 40, 118, 'tank'), (118, 30, 246, 'spire'), (150, 44, 164, 'set'),
        (196, 30, 112, 'flat'), (228, 40, 226, 'set'), (270, 34, 140, 'tank'), (306, 42, 192, 'flat'), (350, 48, 128, 'set')]


def city_mask(scale_y, base):
    """White buildings on black, four times too big and then shrunk, for clean edges."""
    k = 4
    im = Image.new('L', (W * k, H * k), 0)
    d = ImageDraw.Draw(im)
    sx = W / 390 * k
    sy = scale_y * k
    b = base * k
    levels = [150, 205, 175, 255, 190, 140, 235, 165, 215, 180]
    for (x, w, h, kind), v in zip(CITY, levels):
        def P(px, py):
            return (px * sx, b - py * sy)
        if kind == 'set':
            a, c = w * .18, w * .34
            pts = [P(x, 0), P(x, h - 34), P(x + a, h - 34), P(x + a, h - 14), P(x + c, h - 14), P(x + c, h), P(x + w - c, h), P(x + w - c, h - 14),
                   P(x + w - a, h - 14), P(x + w - a, h - 34), P(x + w, h - 34), P(x + w, 0)]
        elif kind == 'spire':
            c = x + w / 2
            pts = [P(x, 0), P(x, h - 46), P(x + 4, h - 46), P(x + 4, h - 28), P(x + 9, h - 28), P(c - 1, h - 6), P(c - 1, h + 26), P(c + 1, h + 26),
                   P(c + 1, h - 6), P(x + w - 9, h - 28), P(x + w - 4, h - 28), P(x + w - 4, h - 46), P(x + w, h - 46), P(x + w, 0)]
        else:
            pts = [P(x, 0), P(x, h), P(x + w, h), P(x + w, 0)]
        d.polygon(pts, fill=v)
        if kind == 'tank':
            c = x + w * .52
            d.polygon([P(c - 9, h + 8), P(c - 9, h + 25), P(c, h + 33), P(c + 9, h + 25), P(c + 9, h + 8)], fill=v)
    return np.asarray(im.resize((W, H), Image.LANCZOS), float) / 255


def frame(inset, width):
    im = Image.new('L', (W * 2, H * 2), 0)
    ImageDraw.Draw(im).rectangle([inset * 2, inset * 2, (W - inset) * 2 - 1, (H - inset) * 2 - 1], outline=255, width=width * 2)
    return np.asarray(im.resize((W, H), Image.LANCZOS), float) / 255


def edge_distance():
    y, x = np.mgrid[0:H, 0:W]
    return np.minimum(np.minimum(x, W - 1 - x), np.minimum(y, H - 1 - y)).astype(float)


def bevel(depth, strength):
    """A lit top-left edge and a shaded bottom-right one."""
    h = np.clip(edge_distance() / depth, 0, 1)
    return light(blur(h, 1.2), strength)


def save(name, rgb, quality=90):
    im = Image.fromarray(np.clip(rgb, 0, 255).astype('uint8'), 'RGB')
    p = os.path.join(OUT, name)
    im.save(p, quality=quality, method=6)
    print(name, os.path.getsize(p) // 1024, 'KB')


def paper(color, shade):
    """Color times (1 + shade). Highlights stay slightly warm, shadows slightly cool."""
    c = np.array(color, float)[None, None, :]
    s = shade[..., None]
    tint = np.where(s > 0, np.array([1.0, .98, .92]), np.array([.93, .97, 1.04]))
    return c * (1 + s * tint)


y, x = np.mgrid[0:H, 0:W]
glow = 1 - np.hypot((x - W * .22) / W, (y - H * .1) / H)  # the lamp, upper left


def standard():
    # Office paper. Perfectly fine. Nobody will ask about it.
    s = noise(.6) * .006 + noise(26) * .004
    save('card-standard.webp', paper((246, 246, 243), s), 84)


def bone():
    # Uncoated cotton: visible fibers, a little uneven.
    grain = noise(1.1) * .5 + noise(3.2) * .7
    f = fibers(2600, 12, 3)
    s = light(grain, .022) + noise(60) * .009 + light(blur(f, .8), .10) - f * .022 + (glow - .5) * .035
    save('card-bone.webp', paper((237, 228, 207), s + bevel(5, .16)))


def eggshell():
    # Fine pebbled shell, with an engraved hairline.
    peb = noise(1.7) * .6 + noise(2.6) * .5
    s = light(peb, .034) + light(noise(1.0), .012) + (glow - .5) * .045
    line = frame(34, 2)
    img = paper((245, 239, 225), s + bevel(6, .2))
    ink = np.array([74, 58, 40], float)
    a = (line * .8)[..., None]
    img = img * (1 - a) + ink * a
    img += (np.roll(line, (2, 2), (0, 1)) * 16)[..., None]
    save('card-eggshell.webp', img)


def embossed():
    # Heavy stock. The city is pressed into it from behind, without any ink.
    m = city_mask(1.36, H + 6)
    m[edge_distance() < 40] = 0  # the city stays inside its frame
    relief = blur(m, 1.7) * 9 + blur(m, 6) * 5
    fr = blur(frame(24, 5), 1.5) * 5
    grain = noise(1.3) * .5 + noise(4) * .6
    s = light(relief, .085) + light(fr, .10) + light(grain, .016) + (glow - .5) * .07
    ao = blur(m, 9) - m  # soft shade gathered at the foot of each edge
    s -= np.clip(ao, 0, 1) * .10
    save('card-embossed.webp', paper((238, 231, 216), np.clip(s, -.42, .16) + bevel(9, .34)), 92)


def black():
    # Dyed through, soft to the touch, with a foil line.
    grain = noise(1.2) * .5 + noise(3) * .6
    s = light(grain, .055) + (glow - .45) * .55 + bevel(8, 1.6)
    img = paper((23, 23, 26), s)
    line = frame(30, 3)
    foil = np.array([206, 184, 128], float) * (.62 + .55 * np.clip(np.sin((x * .8 + y) / 210) * .5 + .5, 0, 1))[..., None]
    a = line[..., None]
    img = img * (1 - a) + foil * a
    img -= (np.roll(line, (2, 2), (0, 1)) * (1 - line) * 9)[..., None]
    save('card-black.webp', img, 92)


def obsidian():
    # Polished volcanic glass. The city at night is reflected in it.
    wx = noise(70) * 60
    wy = noise(70) * 60
    band = np.sin((x + wx + (y + wy) * 1.7) / 95) * .5 + .5
    band2 = np.sin((x * .5 - y * 1.2 + wx * 1.6) / 60) * .5 + .5
    sheen = band ** 7 * .8 + band2 ** 10 * .5
    base = np.array([9, 9.5, 11], float) + sheen[..., None] * np.array([13, 14, 16], float)
    # sharp streaks in the glass
    vein = np.exp(-(np.abs(np.sin((x * .35 + y + wx * 1.4) / 150)) / .008) ** 1.0)
    base += (vein * (noise(18) * .5 + .5).clip(0, 1))[..., None] * np.array([64, 60, 50], float)
    # reflected windows: small lights, dragged downward and softened
    lights = np.zeros((H, W))
    r = np.random.default_rng(24)
    m = city_mask(1.12, H - 96) > .1
    busy = blur(r.random((H, W)), 16)
    busy = (busy - busy.min()) / (busy.max() - busy.min())
    for gy in range(int(H * .3), H - 100, 15):
        for gx in range(20, W - 24, 11):
            if m[gy, gx] and m[gy, gx + 5] and r.random() < busy[gy, gx] ** 2.2 * .95:
                lights[gy:gy + 7, gx:gx + 4] = r.uniform(.15, 1) ** 1.5
    k = np.exp(-np.arange(0, 90) / 26.0)
    drag = np.apply_along_axis(lambda c: np.convolve(c, k / k.sum(), 'full')[:H], 0, lights)
    refl = blur(drag, 2.2) * 2.4 + blur(lights, .9) * .5
    fade = np.clip((H - 40 - y) / 120, 0, 1)
    base += (refl * fade)[..., None] * np.array([150, 131, 84], float)
    # polished, faceted rim
    d = edge_distance()
    rim = np.clip(1 - d / 15, 0, 1)
    base += (light(np.clip(d / 15, 0, 1), 7.5) * 46)[..., None] * np.array([1, .98, .9])
    base += (np.exp(-((d - 15) / 1.3) ** 2) * (30 + 60 * np.clip(glow, 0, 1)))[..., None] * np.array([1, .96, .84])
    base += (np.clip(glow - .35, 0, 1) ** 2 * 34 * (1 - rim))[..., None]
    save('card-obsidian.webp', base, 93)


def tile():
    # A see-through grain that repeats without a seam, for the page behind everything.
    n = 256
    f = np.fft.fftfreq(n)
    r = np.hypot(*np.meshgrid(f, f))
    spec = np.fft.fft2(rng.standard_normal((n, n))) * np.exp(-(r / .3) ** 2)
    g = np.real(np.fft.ifft2(spec))
    g = (g - g.mean()) / g.std()
    lit = np.roll(g, (1, 1), (0, 1)) - g
    lit /= lit.std()
    rgba = np.zeros((n, n, 4))
    rgba[..., :3] = np.where(lit[..., None] > 0, 255, np.array([92, 74, 40])[None, None, :])
    rgba[..., 3] = np.clip(np.abs(lit) * 7, 0, 22)
    p = os.path.join(OUT, 'paper.png')
    Image.fromarray(rgba.astype('uint8'), 'RGBA').quantize(48, method=Image.Quantize.FASTOCTREE).save(p, optimize=True)
    print('paper.png', os.path.getsize(p) // 1024, 'KB')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for f in (standard, bone, eggshell, embossed, black, obsidian, tile):
        f()
