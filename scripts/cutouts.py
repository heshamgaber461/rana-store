# Transparent copies of the bouquet photos, for holding a bouquet in the mirror.
import glob, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
src = os.path.join(os.path.dirname(__file__), '..', 'public', 'images', 'catalog')
out = os.path.join(src, '..', 'cut'); os.makedirs(out, exist_ok=True)
for f in sorted(glob.glob(f'{src}/[wefk]-[0-9][0-9].webp')):
    a = np.asarray(Image.open(f).convert('RGB')).astype(float)
    low = a.min(-1); bg = low >= 251
    lab, n = nd.label(bg); size = np.r_[0, nd.sum(bg, lab, range(1, n + 1))]
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    # the ground around the bouquet, and large open gaps inside it
    ground = np.isin(lab, list(edge)) | ((size[lab] > 9000) & bg)
    alpha = np.clip(1.15 - 1.3 * nd.gaussian_filter(ground.astype(float), 1.0), 0, 1)
    im = Image.fromarray(np.dstack([a, alpha * 255]).astype('uint8'), 'RGBA')
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox())
    im.thumbnail((560, 700), Image.LANCZOS)
    im.save(f'{out}/{os.path.basename(f)}', quality=84, method=6)
