# Large transparent copies for the coloured stage: cleaner edges, no white rim, nothing scaled down.
import glob, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
src = os.path.join(os.path.dirname(__file__), '..', 'public', 'images', 'catalog')
out = os.path.join(src, '..', 'stage'); os.makedirs(out, exist_ok=True)
for f in sorted(glob.glob(f'{src}/[wefk]-[0-9][0-9].webp')):
    a = np.asarray(Image.open(f).convert('RGB')).astype(float)
    bg = a.min(-1) >= 250
    lab, n = nd.label(bg); size = np.r_[0, nd.sum(bg, lab, range(1, n + 1))]
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    ground = np.isin(lab, list(edge)) | ((size[lab] > 2500) & bg)
    keep = nd.binary_erosion(~ground, iterations=1)
    lab, n = nd.label(keep); size = np.r_[0, nd.sum(keep, lab, range(1, n + 1))]
    keep = size[lab] > 60
    alpha = np.clip(nd.gaussian_filter(keep.astype(float), .8) * 1.5 - .35, 0, 1)
    # the rim takes its colour from just inside the bouquet, so it never glows on a dark room
    core = nd.binary_erosion(keep, iterations=3)
    idx = nd.distance_transform_edt(~core, return_distances=False, return_indices=True)
    rim = ~core
    near = nd.distance_transform_edt(~core) < 7
    fill = a[idx[0], idx[1]]
    dark = fill.min(-1) < a.min(-1) - 12
    m = (rim & near & dark)[..., None]
    a = np.where(m, fill * .7 + a * .3, a)
    im = Image.fromarray(np.dstack([a, alpha * 255]).astype('uint8'), 'RGBA')
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox())
    im.save(f'{out}/{os.path.basename(f)}', quality=82, method=6)
    print(os.path.basename(f), im.size)
