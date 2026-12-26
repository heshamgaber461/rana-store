"""Builds server/seed/catalog.json, media.json and the product photos from the client's photo folders.
   python3 scripts/seed.py <folder with img/ and imgw/>"""
import json, sys, os
from PIL import Image
SRC = sys.argv[1]; ROOT = os.path.join(os.path.dirname(__file__), '..')
# code | price | category | style | tones | English name | Arabic name | flowers EN | flowers AR
R = '''
W-01|1450|wedding|hand|offwhite|Tulip Snowfall|توليب وجبسوفيلا|Ivory tulips over white gypsophila, satin ribbon|توليب أوف وايت على جبسوفيلا بيضا وشريطة ستان
W-02|1650|engagement|hand|pink,offwhite|Blush Garden|جنينة بينك|Pink orchid, roses and peonies with cream blooms, blush ribbon|أوركيد وورد وبيوني بينك مع أوف وايت وشريطة بينك
W-03|1550|wedding|hand|offwhite,silver|Crystal Fall Tulip|توليب بشلال كريستال|Ivory tulips, calla lilies with pearls, long crystal fringe|توليب وكالا أوف وايت بلولي، وشلال كريستال طويل
W-04|1350|wedding|hand|white,silver|Peony & Pearl Fall|بيوني بشلال لولي|White peonies, pearl sprays, beaded fringe|بيوني أبيض وفروع لولي وشلال خرز
W-05|1250|wedding|hand|offwhite|Tulip Mist|توليب وفروع بيضا|Ivory tulips with soft white filler, satin wrap|توليب أوف وايت مع فروع بيضا ناعمة ولفة ستان
W-06|1400|wedding|hand|offwhite,silver|Rose & Crystal Burst|ورد وكريستال|Ivory roses ringed with crystal stems, beaded fringe|ورد أوف وايت حواليه فروع كريستال وشلال خرز
W-07|1300|wedding|hand|offwhite,silver|The Single Rose|الوردة الواحدة|One oversized organza rose, crystal ring, pearl fringe|وردة أورجانزا كبيرة وحواليها كريستال وشلال لولي
W-08|1500|wedding|wrapped|offwhite,gold|Golden Halo|هالة دهبي|Ivory roses in a ring of gold gypsophila, champagne wrap|ورد أوف وايت في دايرة جبسوفيلا دهبي ولفة شامبين
W-09|1750|wedding|hand|offwhite|Calla Garden|جنينة كالا|Ivory calla lilies and tulips with greenery, ribbon and pearls|كالا وتوليب أوف وايت مع خضرة وشريطة ولولي
W-10|1450|wedding|hand|white|Pearl Blossom|زهرة اللولي|White open blossoms with pearl hearts, satin bow|زهور بيضا مفتوحة بقلب لولي وفيونكة ستان
W-11|1850|wedding|hand|offwhite|Calla & Rose Green|كالا وورد بخضرة|Calla lilies, ivory roses, eucalyptus and fern|كالا وورد أوف وايت مع أوكالبتوس وخضرة
W-12|1600|wedding|hand|white,silver|White Rose Dome|قبة ورد أبيض|White ranunculus roses with crystal clusters, dark handle|ورد أبيض بفصوص كريستال ومسكة سودا
E-01|850|engagement|wrapped|blue,offwhite|Navy & Sky|كحلي وسماوي|Navy and cream roses, sky blue wrap and bow|ورد كحلي وأوف وايت ولفة سماوي بفيونكة
E-02|950|engagement|wrapped|pink,white|Lily & Rose White Wrap|ليلي وورد بلفة بيضا|White lilies, pink roses, gypsophila, white wrap|ليلي أبيض وورد بينك وجبسوفيلا ولفة بيضا
E-03|900|engagement|wrapped|rust,offwhite|Terracotta Wrap|نحاسي بلفة بيج|Rust and cream roses, tall linen wrap, cream bow|ورد نحاسي وأوف وايت ولفة كتان بيج وفيونكة
E-04|800|engagement|wrapped|purple,white|Violet Round|موف في موف|Purple, lilac and white roses, lilac wrap|ورد موف وليلا وأبيض ولفة ليلا
E-05|1000|engagement|wrapped|pink|Pink Lily Bow|ليلي بينك بفيونكة|Pink lilies, roses and gypsophila, blush wrap and bow|ليلي وورد بينك وجبسوفيلا ولفة وفيونكة بينك
E-06|850|engagement|hand|rust,offwhite|Autumn Garden|جنينة الخريف|Cream peonies and rust roses, burlap handle|بيوني أوف وايت وورد نحاسي ومسكة خيش
E-07|950|engagement|wrapped|burgundy,white|Burgundy Lily|ليلي ونبيتي|White lilies and burgundy roses, white wrap|ليلي أبيض وورد نبيتي ولفة بيضا
E-08|750|engagement|wrapped|rust,offwhite|Caramel Rose|ورد كراميل|Cream and caramel roses, sheer beige wrap|ورد أوف وايت وكراميل ولفة بيج شفافة
E-09|1050|engagement|hand|pink,white|Pink Blossom|زهور بينك|Pink and white blossoms, white satin tails|زهور بينك وأبيض وشريطة ستان بيضا
E-10|900|engagement|hand|purple,white|Lavender Field|لافندر|Violet hydrangea, white roses and lavender, burlap handle|هيدرانجيا موف وورد أبيض ولافندر ومسكة خيش
E-11|1100|engagement|wrapped|pink|Grand Pink Lily|ليلي بينك كبير|Pink lilies and roses, large beige wrap|ليلي وورد بينك ولفة بيج كبيرة
E-12|1150|engagement|wrapped|pink|Jumbo Pink Garden|جنينة بينك جامبو|Pink lilies over a wide bed of blush flowers and greenery|ليلي بينك على مساحة كبيرة من زهور البينك والخضرة
F-01|750|fatiha|wrapped|red|Red on Black|أحمر بلفة سودا|Red roses, gypsophila ring, sheer black wrap|ورد أحمر وحواليه جبسوفيلا ولفة سودا شفافة
F-02|800|fatiha|wrapped|red|Red & Gold Edge|أحمر بحافة دهبي|Red roses, gypsophila ring, white wrap with gold edge|ورد أحمر وجبسوفيلا ولفة بيضا بحافة دهبي
F-03|850|fatiha|hand|red|Velvet Rose Hand-tied|ورد قطيفة|Large red velvet roses, white filler, satin ribbon|ورد قطيفة أحمر كبير وفروع بيضا وشريطة ستان
F-04|900|fatiha|wrapped|red|Red with Cream Bow|أحمر بفيونكة كريمي|Red roses, gypsophila ring, pearl wrap and cream bow|ورد أحمر وجبسوفيلا ولفة لولي وفيونكة كريمي
F-05|950|fatiha|wrapped|red|Red Line|أحمر بلفة مخططة|Red roses, gypsophila ring, white wrap with a black line|ورد أحمر وجبسوفيلا ولفة بيضا بخط أسود
F-06|800|fatiha|wrapped|red|Tall Red on Black|أحمر طويل بلفة سودا|Tall fall of red roses, gypsophila, matte black wrap|ورد أحمر بالطول وجبسوفيلا ولفة سودا مط
F-07|700|fatiha|wrapped|red,white|Red & White Lily|أحمر وأبيض بليلي|Red and white roses with lilies, wine ribbon|ورد أحمر وأبيض مع ليلي وشريطة نبيتي
F-08|1100|fatiha|wrapped|red|Red Jumbo|أحمر جامبو|A full jumbo round of red roses ringed with gypsophila|بوكيه جامبو مليان ورد أحمر وحواليه جبسوفيلا
F-09|850|fatiha|wrapped|red|Red on Champagne|أحمر بلفة شامبين|Red roses, champagne wrap with gold line, red ribbon|ورد أحمر ولفة شامبين بخط دهبي وشريطة حمرا
F-10|900|fatiha|wrapped|red,white|Red & White Garden|جنينة أحمر وأبيض|Red and white roses with white blossoms, linen wrap|ورد أحمر وأبيض وزهور بيضا ولفة كتان
F-11|850|fatiha|wrapped|red|Red in White|أحمر في أبيض|Red roses in a simple white wrap and bow|ورد أحمر في لفة وفيونكة بيضا بسيطة
F-12|1000|fatiha|wrapped|red,white|Grand Red & White|أحمر وأبيض كبير|White roses, deep red roses and lilies, wide white wrap|ورد أبيض وأحمر غامق وليلي ولفة بيضا كبيرة
K-01|1100|katb-ketab|hand|offwhite,silver|Crystal Calla|كالا وكريستال|Ivory tulips, satin callas with crystal hearts, pearl fringe|توليب أوف وايت وكالا ستان بقلب كريستال وشلال لولي
K-02|1000|katb-ketab|hand|peach,offwhite|Peach Meadow|خوخي وأوف وايت|Peach roses, cream chrysanthemums, calla, satin tails|ورد خوخي وأقحوان أوف وايت وكالا وشريطة ستان
K-03|1250|katb-ketab|wrapped|white|White Jumbo|أبيض جامبو|A full jumbo round of white roses ringed with gypsophila|بوكيه جامبو مليان ورد أبيض وحواليه جبسوفيلا
K-04|950|katb-ketab|wrapped|white|White & Gypsophila|أبيض وجبسوفيلا|White roses, thick gypsophila ring, white wrap and bow|ورد أبيض وجبسوفيلا كتير ولفة وفيونكة بيضا
K-05|1200|katb-ketab|hand|silver|Full Crystal|كريستال كامل|A bouquet made entirely of crystal petals and stems|بوكيه كله بتلات وفروع كريستال
K-06|1050|katb-ketab|hand|white|White Peony|بيوني أبيض|White peonies with fresh greenery and satin tails|بيوني أبيض مع خضرة وشريطة ستان
K-07|900|katb-ketab|cascade|white|Lily Cascade|شلال ليلي|White lilies, tulips and orchids falling in a cascade|ليلي وتوليب وأوركيد أبيض نازلين شلال
K-08|1000|katb-ketab|hand|offwhite,gold|Gold Pearl Rose|ورد بلولي دهبي|Ivory roses, organza blooms, gold pearls and gold fringe|ورد أوف وايت وزهور أورجانزا ولولي وشلال دهبي
K-09|1150|katb-ketab|hand|white|White Rose Round|كورة ورد أبيض|A dense round of white roses with a pearl handle|كورة ورد أبيض مليانة ومسكة لولي
K-10|950|katb-ketab|hand|offwhite,silver|Pearl Star|نجمة اللولي|Ivory peonies and pearl-edged callas, beaded handle|بيوني أوف وايت وكالا بحواف لولي ومسكة خرز
K-11|1300|katb-ketab|wrapped|white,gold|White in Gold|أبيض في دهبي|White roses in a ring of gold gypsophila, blush wrap|ورد أبيض في دايرة جبسوفيلا دهبي ولفة نود
K-12|1100|katb-ketab|special|white|Tulip Hoop|طوق توليب ولولي|A hoop of white tulips and strings of pearls, satin bow|طوق توليب أبيض وصفوف لولي وفيونكة ستان
'''.strip().split('\n')
PICKS = {'W-01','W-07','E-05','E-10','F-01','F-06','K-08','K-12'}
OLD = {'W': 'zafaf', 'E': 'khotoba', 'F': 'fatha', 'K': 'katb'}
HEX = dict(white='#ffffff', offwhite='#f3ead9', pink='#f0a8b8', red='#c4122f', burgundy='#7a1730', purple='#8d5bb5', blue='#22356f', rust='#b9643c', peach='#f3b48f', gold='#c99a3a', silver='#c3c7cc')
products, variants, stock, media = [], [], [], []
out = os.path.join(ROOT, 'public/images/catalog'); os.makedirs(out, exist_ok=True)
def put(im, name):
    im.save(f'{out}/{name}.webp', quality=86, method=6)
    s = im.copy(); s.thumbnail((480, 600), Image.LANCZOS); s.save(f'{out}/{name}.w480.webp', quality=82, method=6)
    im.save(f'{out}/{name}.feed.jpg', quality=85) if '-real' not in name else None
for i, line in enumerate(R):
    code, price, cat, style, tones, en, ar, fe, fa = line.split('|')
    k, n = code.split('-'); low = code.lower(); tones = tones.split(',')
    a = Image.open(f'{SRC}/imgw/{OLD[k]}-{n}.jpg').convert('RGB'); b = Image.open(f'{SRC}/img/{OLD[k]}-{n}.jpg').convert('RGB')
    a = a.point(lambda v: min(255, round(v * 255 / 249)))   # the paper white of the photos becomes the page white
    put(a, low); put(b, low + '-real')
    imgs = [f'/images/catalog/{low}.webp', f'/images/catalog/{low}-real.webp']
    for j, src in enumerate(imgs):
        media.append(dict(id=f'IMG-{len(media)+1:04d}', src=src, file=os.path.basename(src)[:-5], folder=cat, category=cat, product=code, w=(a, b)[j].width, h=(a, b)[j].height))
    slug = '-'.join(''.join(c if c.isalnum() else ' ' for c in en.lower()).split()) + '-' + low.replace('-', '')
    products.append(dict(sku=code, slug=slug, name=en, nameAr=ar, category=cat, collection='pick' if code in PICKS else 'core', price=int(price), line=fe, lineAr=fa, spec='', specAr='', material='Artificial flowers', materialAr='ورد صناعي', style=style, tones=tones, flowers=fe, flowersAr=fa, recipe=[], sizes=['OS'], status='active', isNew=False,
        colors=[dict(code='STD', name='As pictured', nameAr='زي الصورة', hex=HEX[tones[0]], images=imgs)]))
    variants.append(dict(sku=f'{code}-OS', productSku=code, color='STD', size='OS', barcode='', cost=0))
    stock += [dict(sku=f'{code}-OS', location=l, onHand=0, reserved=0) for l in ('SHR', 'WH')]
# A line for special requests: the team writes its name and price on the booking. Not on the website.
products.append(dict(sku='X-00', slug='custom-x00', name='Custom bouquet', nameAr='بوكيه بطلب خاص', category='custom', collection='core', price=0, line='', lineAr='', spec='', specAr='', material='', materialAr='', style='special', tones=[], flowers='', flowersAr='', recipe=[], sizes=['OS'], status='internal', isNew=False, custom=True, colors=[dict(code='STD', name='As agreed', nameAr='حسب الاتفاق', hex='#ffffff', images=[])]))
variants.append(dict(sku='X-00-OS', productSku='X-00', color='STD', size='OS', barcode='', cost=0)); stock += [dict(sku='X-00-OS', location=l, onHand=0, reserved=0) for l in ('SHR', 'WH')]
json.dump(dict(products=products, variants=variants, stock=stock), open(f'{ROOT}/server/seed/catalog.json', 'w'), ensure_ascii=False, indent=1)
json.dump(media, open(f'{ROOT}/server/seed/media.json', 'w'), ensure_ascii=False, indent=1)
print(len(products), 'products', len(media), 'photos', len(set(p['slug'] for p in products)), 'slugs')
