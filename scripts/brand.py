# Makes the logo and the wide pictures of the home page from the studio's own originals.
#   python3 scripts/brand.py <folder with the originals>
import sys, numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1].rstrip('/') + '/', 'public/images/brand/'
# ---- logo: colours on black become colours on nothing
im = Image.open(src + 'cover1.png').convert('RGB').crop((192, 345, 424, 678)); K = 6
big = im.resize((im.width * K, im.height * K), Image.BICUBIC).filter(ImageFilter.GaussianBlur(3.2))
a = np.asarray(big).astype(float); lum = a.max(2)
alpha = np.clip((lum - 58) / 26, 0, 1)
sat = lum - a.min(2)
mask = lum > 75
# spread the ink colours outwards so edges carry no black
col = a.copy(); m = mask.astype(float)
wide = lambda x, r: np.asarray(Image.fromarray(np.clip(x, 0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r))).astype(float)
W = np.maximum(wide(m * 255, 9), 1) / 255
for c in range(3): col[..., c] = wide(a[..., c] * m, 9) / W
v = np.maximum(col.max(2, keepdims=True), 1); grey = (sat < 28)
def save(name, ink, tag, sizes):
    q = np.clip(col * 1.12, 0, 255); g = grey & mask; gm = wide(g * 255.0, 5) > 110
    q[gm] = ink
    o = np.dstack([q, alpha * 255]).astype('uint8'); o = Image.fromarray(o, 'RGBA')
    if not tag: o = o.crop((0, 0, o.width, int(o.height * .855)))
    o = o.crop(o.getbbox())
    for h, n in sizes: r = o.resize((round(o.width * h / o.height), h), Image.LANCZOS); r.save(out + n); print(n, r.size)
    return o
mark = save('logo', (90, 86, 85), False, [(240, 'logo.webp')]); full = save('logo-full', (90, 86, 85), True, [(520, 'logo-full.webp'), (900, 'logo-full.png')])
for n, p in [(192, 'os-192.png'), (512, 'os-512.png'), (180, 'os-apple-180.png'), (512, 'os-maskable-512.png'), (64, 'favicon-64.png')]:
    c = Image.new('RGBA', (n, n), (255, 255, 255, 255)); h = int(n * (.62 if 'mask' in p else .84)); r = mark.resize((round(mark.width * h / mark.height), h), Image.LANCZOS)
    c.alpha_composite(r, ((n - r.width) // 2, (n - h) // 2)); c.convert('RGB').save('public/icons/' + p, optimize=True)
# ---- slides: wide for computers, tall for phones
def cut(f, box, size, name, q=80):
    i = Image.open(src + f).convert('RGB').crop(box).resize(size, Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.6, 55, 2)); i.save(out + name, quality=q, method=6); return i
S = {'wedding': ('cover2.png', (0, 130, 1080, 610), (430, 40, 974, 720)), 'engagement': ('cover13.png', (0, 0, 1280, 569), (0, 0, 682, 853)), 'fatiha': ('De64aJ9kYLF.png', (0, 270, 1086, 753), (40, 130, 1086, 1438))}
for k, (f, w, t) in S.items():
    cut(f, w, (1800, 800), f'slide-{k}.webp', 78); cut(f, w, (1080, 480), f'slide-{k}.w1080.webp', 76); cut(f, t, (800, 1000), f'slide-{k}.m.webp', 76)
for k, (f, b) in {'sea': ('DfHis7xEadh.png', (60, 200, 793, 1116)), 'tulips': ('DbVrWntAuyA.png', (0, 57, 694, 925)), 'night': ('Dd1zyPYkZVo.png', (130, 270, 910, 1245)), 'roses': ('De64aJ9kYLF.png', (40, 130, 1086, 1438))}.items(): cut(f, b, (640, 800), f'bride-{k}.webp', 78)
