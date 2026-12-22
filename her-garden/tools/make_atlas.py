"""Builds public/dutch/atlas.webp: the six garden flowers (day + glowing night twin) and foliage.
Run from her-garden/:  pip install pillow numpy scipy && python tools/make_atlas.py"""
import json
import numpy as np
from PIL import Image
from scipy import ndimage

src = Image.open('tools/source-flowers.png').convert('RGBA')
meta = json.load(open('tools/source-flowers.json'))
CELL = 512

def cut(name, when):
    r = meta[name][when]
    W, H = src.size
    im = src.crop((round(r['u0'] * W), round(r['v0'] * H), round(r['u1'] * W), round(r['v1'] * H)))
    return np.asarray(im).astype(np.float32) / 255

def petals(a):
    """soft mask of the petals: everything that is not green stem or leaf"""
    hsv = np.asarray(Image.fromarray((a[..., :3] * 255).astype(np.uint8)).convert('HSV')).astype(np.float32)
    hue, sat = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255
    green = (hue > 55) & (hue < 200) & (sat > 0.15)
    m = ((~green) & (a[..., 3] > 0.02)).astype(np.float32)
    m = ndimage.median_filter(m, 5)
    # nothing in the bottom third is a petal (dark stems would otherwise be recoloured)
    m[int(a.shape[0] * 0.76):] = 0
    return ndimage.gaussian_filter(m, 0.8)

def recolour(a, stops, rim=None):
    m = petals(a)
    lum = a[..., :3] @ np.array([0.299, 0.587, 0.114], np.float32)
    sel = m > 0.6
    lo, hi = np.percentile(lum[sel], 2), np.percentile(lum[sel], 98)
    t = np.clip((lum - lo) / (hi - lo + 1e-5), 0, 1)
    xs = np.linspace(0, 1, len(stops))
    col = np.stack([np.interp(t, xs, [s[i] / 255 for s in stops]) for i in range(3)], -1)
    if rim:  # a coloured glow along the petal edges, for the night twins
        solid = a[..., 3] > 0.5
        d = ndimage.distance_transform_edt(solid)
        edge = np.clip(1 - d / 14, 0, 1)[..., None] * solid[..., None]
        col = col + (np.array(rim, np.float32) / 255 - col) * edge * 0.75
    out = a.copy()
    out[..., :3] = a[..., :3] * (1 - m[..., None]) + col * m[..., None]
    return out

def finish(a):
    """pad to a square cell and bleed edge colours outwards so mipmaps have no dark fringe"""
    a = a.copy()
    a[..., 3][a[..., 3] < 0.04] = 0
    h, w = a.shape[:2]
    s = (CELL - 8) / max(h, w)
    im = Image.fromarray((a * 255).astype(np.uint8)).resize((round(w * s), round(h * s)), Image.LANCZOS)
    cell = Image.new('RGBA', (CELL, CELL), (0, 0, 0, 0))
    cell.paste(im, ((CELL - im.width) // 2, CELL - 4 - im.height))
    c = np.asarray(cell).copy()
    idx = ndimage.distance_transform_edt(c[..., 3] < 8, return_distances=False, return_indices=True)
    c[..., :3] = c[idx[0], idx[1], :3]
    return Image.fromarray(c)

BLACK = [(8, 3, 12), (36, 14, 34), (86, 36, 70), (176, 96, 140)]
PINK = [(140, 40, 82), (222, 98, 142), (246, 160, 190), (255, 224, 234)]
WHITE = [(150, 146, 134), (214, 212, 202), (243, 241, 234), (255, 255, 252)]
WHITE_N = [(110, 130, 180), (186, 204, 240), (230, 240, 255), (255, 255, 255)]
BLACK_N = [(10, 2, 20), (34, 10, 56), (78, 30, 112), (150, 90, 210)]
PINK_N = [(160, 30, 100), (240, 80, 160), (255, 150, 205), (255, 228, 242)]

rose, rose_n = cut('rose', 'day'), cut('rose', 'night')
tulip, tulip_n = cut('tulip', 'day'), cut('tulip', 'night')
cells = [  # order must match ATLAS in src/world/layout.js
    rose, rose_n,
    recolour(rose, BLACK), recolour(rose_n, BLACK_N, rim=(176, 100, 255)),
    recolour(rose, PINK), recolour(rose_n, PINK_N),
    recolour(rose, WHITE), recolour(rose_n, WHITE_N),
    recolour(tulip, WHITE), recolour(tulip_n, WHITE_N),
    recolour(tulip, PINK), recolour(tulip_n, PINK_N),
    cut('leaves', 'day'), cut('leaves', 'night'),
]
atlas = Image.new('RGBA', (CELL * 4, CELL * 4), (0, 0, 0, 0))
for i, c in enumerate(cells):
    atlas.paste(finish(c), ((i % 4) * CELL, (i // 4) * CELL))
atlas.save('public/dutch/atlas.webp', quality=92, method=6, exact=True)
print('wrote public/dutch/atlas.webp')
