// Editable storefront content: the announcement bar, the menu, the footer and the
// content pages. These are the starting values; the system > Online store changes them.
// {deposit} and {days} are filled from the booking rules, so the pages never go out of date.
import { T } from './i18n.js';

const both = (en, ar) => ({ en, ar });
const AR = n => Number(n).toLocaleString('ar-EG');
// {pay} and {rest} say what is paid at booking and what is left, for any deposit the owner sets.
const PAY = {
  en: d => (d >= 100 ? ['the full price', ''] : [`${d}% of the price`, ' You pay the rest before we send the bouquet.']),
  ar: d => (d >= 100 ? ['تمن البوكيه كله', ''] : [`${AR(d)}٪ من تمن البوكيه`, ' والباقي قبل ما نبعت البوكيه.']),
};
export const fill = (text, booking = {}, lang = 'ar') => String(text || '').replace(/\{pay\}/g, PAY[lang === 'ar' ? 'ar' : 'en'](booking.depositPct ?? 100)[0]).replace(/\{rest\}/g, PAY[lang === 'ar' ? 'ar' : 'en'](booking.depositPct ?? 100)[1]).replace(/\{(min|max)\}/g, (_, k) => (booking[k] == null ? '' : lang === 'ar' ? `${AR(booking[k])} ج.م` : `EGP ${Number(booking[k]).toLocaleString('en-US')}`)).replace(/\{deposit\}/g, lang === 'ar' ? AR(booking.depositPct ?? 100) : booking.depositPct ?? 100).replace(/\{days\}/g, lang === 'ar' ? AR(booking.leadDays ?? 3) : booking.leadDays ?? 3);

export function defaultSite() {
  return {
    announce: { on: true, seconds: 5, items: [both('We deliver to Cairo, Suez, Alexandria and the Delta', 'بنوصّل للقاهرة والسويس وإسكندرية والدلتا'), both('Pay with InstaPay and book your day', 'ادفعي بإنستاباي واحجزي يومك')] },
    nav: [
      { id: 'all', kind: 'all', on: true, desktop: true },
      ...['wedding', 'engagement', 'fatiha', 'katb-ketab'].map(c => ({ id: `cat-${c}`, kind: 'category', ref: c, on: true, desktop: true })),
      { id: 'booking', kind: 'page', ref: 'booking', on: true, desktop: false },
      { id: 'track', kind: 'track', on: true, desktop: false },
    ],
    header: { showroomLink: false },
    footer: {
      about: both(T.en.footAbout, T.ar.footAbout),
      columns: [{ id: 'shop', title: both(T.en.shop, T.ar.shop), auto: 'categories', links: [] }, { id: 'help', title: both(T.en.help, T.ar.help), auto: 'pages', links: [] }, { id: 'guides', title: both('Good to know', 'هتفيدك'), auto: 'guides', links: [] }],
      visit: { title: both(T.en.reach, T.ar.reach), address: both('', ''), hours: both('', ''), phone: '01110355674 / 01094789280', whatsapp: '01110355674 / 01094789280', email: '' },
      social: [{ name: 'Facebook', url: 'https://www.facebook.com/rrana.gaber' }, { name: 'Facebook group', url: 'https://www.facebook.com/groups/1598520600401171/' }, { name: 'Instagram', url: 'https://www.instagram.com/rana.gaber.wedding.accessories/' }, { name: 'TikTok', url: 'https://www.tiktok.com/@ranagaberr' }, { name: 'X', url: 'https://x.com/rana_gaber1990' }],
      payments: both('', ''), copyright: 'Rana Gaber',
    },
  };
}

const h = (id, en, ar) => ({ id, type: 'heading', en, ar });
const p = (id, en, ar) => ({ id, type: 'text', en, ar });
const q = (i, en, enText, ar, arText) => ({ id: `q${i}`, type: 'question', en, enText, ar, arText });
export function defaultPages() {
  return [...guidePages(),
    { id: 'booking', path: '/help/booking', title: both('Booking and payment', 'الحجز والدفع'), kicker: both('', ''), visible: true, footer: true, system: true, blocks: [
      h('b1', 'How to book', 'تحجزي إزاي'), p('b2', 'Choose the bouquet and your date. Tell us how you want to get it. Then book. We show you the InstaPay number. Send the money and send us the photo on WhatsApp.', 'اختاري البوكيه والتاريخ، وقوليلنا هتاخديه إزاي، واحجزي. هنوريكي رقم إنستاباي، حوّلي عليه وابعتيلنا صورة التحويل على واتساب.'),
      h('b3', 'How do I pay?', 'أدفع إزاي؟'), p('b4', 'You pay {pay} with InstaPay when you book.{rest} Then we save your day and start. The delivery is not in the price. You pay it to the driver.', 'بتدفعي {pay} بإنستاباي وإنتي بتحجزي.{rest} وبعدها بنحجزلك اليوم ونبدأ. التوصيل مش داخل في السعر، بتدفعيه للسواق.'),
      h('b5', 'Do you want to change the date?', 'عايزة تغيّري المعاد؟'), p('b6', 'Send us your order number on WhatsApp as soon as you can. We will tell you if the new date is OK.', 'ابعتيلنا رقم الأوردر على واتساب بسرعة، ونقولك اليوم الجديد ينفع ولا لأ.'),
      h('b7', 'We make it by hand', 'شغل إيد'), p('b8', 'We make every bouquet by hand for you. So the flowers or the wrap can be a little different from the photo.', 'كل بوكيه بنعمله بإيدينا مخصوص ليكي، فممكن الورد أو اللفة يفرقوا حاجة بسيطة عن الصورة.')] },
    { id: 'delivery', path: '/help/delivery', title: both('Delivery and pickup', 'التوصيل والاستلام'), kicker: both('', ''), visible: true, footer: true, system: true, blocks: [
      h('d1', 'Delivery', 'التوصيل'), p('d2', 'We send your bouquet with Uber or inDrive. You pay the driver when it comes. We go to Cairo, Giza, Suez, the Canal cities, Alexandria and the Delta. We do not go to Upper Egypt, Sinai, the Red Sea or Matrouh. The price depends on how far you are. Write your address here and see about how much it is.', 'بنبعتلك البوكيه مع أوبر أو إندرايف، وبتدفعي للسواق لما يوصل. بنوصّل للقاهرة والجيزة والسويس ومدن القناة وإسكندرية والدلتا. ومابنوصّلش للصعيد وسيناء والبحر الأحمر ومطروح. السعر حسب المسافة. اكتبي عنوانك هنا وشوفي هيبقى كام تقريباً.'), { id: 'd2r', type: 'ride' },
      h('d3', 'Take it yourself', 'تيجي تاخديه'), p('d4', 'You can come and take it from New Cairo (South 90th Street, El Narges) or from Suez (El Salam 1, University Street). We tell you the time on WhatsApp.', 'ممكن تيجي تاخديه من التجمع الخامس (التسعين الجنوبي، حي النرجس) أو من السويس (السلام ١، شارع الجامعة). وهنقولك المعاد على واتساب.'),
      h('d5', 'When you get it', 'لما يوصلك'), p('d6', 'Open the box and look at the bouquet. If something is wrong, send us a photo on WhatsApp right away.', 'افتحي العلبة وبصي على البوكيه. لو فيه حاجة غلط ابعتيلنا صورة على واتساب على طول.')] },
    { id: 'returns', path: '/help/returns', title: both('Cancel and money back', 'الإلغاء والاسترجاع'), kicker: both('', ''), visible: true, footer: true, system: true, blocks: [
      h('r1', 'You want to cancel', 'عايزة تلغي'), p('r2', 'Cancel more than 3 days before your day and you get all your money back, even if we started the bouquet. In the last 3 days before your day, we cannot give the money back. For example, if your day is the 20th, the last day to cancel is the 16th.', 'لو لغيتي قبل يومك بأكتر من ٣ أيام، بترجعلك فلوسك كلها، حتى لو بدأنا في البوكيه. في آخر ٣ أيام قبل يومك ماينفعش نرجّع الفلوس. يعني لو يومك ٢٠ في الشهر، آخر يوم تلغي فيه هو ١٦.'),
      h('r3', 'Something is wrong with the bouquet', 'البوكيه فيه مشكلة'), p('r4', 'If the bouquet is damaged, it is not the one you booked, or it is late because of us, send us a message and a photo on WhatsApp right away. We change it or give your money back. You have 30 days to tell us.', 'لو البوكيه وصل فيه عيب، أو مش اللي حجزتيه، أو اتأخر بسببنا، ابعتيلنا على واتساب على طول ومعاها صورة. بنبدّلهولك أو نرجّعلك فلوسك. ومعاكي ٣٠ يوم تبلّغينا.'),
      h('r5', 'You changed your mind after you got it', 'غيّرتي رأيك بعد ما استلمتي'), p('r6', 'We make every bouquet for you when you book, so we do not take it back if nothing is wrong with it.', 'كل بوكيه بيتعمل مخصوص ليكي بعد الحجز، فمابنرجّعوش لو مفيهوش مشكلة.'),
      h('r7', 'How you get your money', 'فلوسك بترجع إزاي'), p('r8', 'Send us your order number on WhatsApp. We send the money with InstaPay in 7 days or less.', 'ابعتيلنا رقم الأوردر على واتساب، وبنحوّلك الفلوس بإنستاباي في خلال ٧ أيام بالكتير.')] },
    { id: 'faq', path: '/faq', title: both('Questions', 'أسئلة بتتسأل كتير'), kicker: both('', ''), visible: true, footer: true, system: true, blocks: [
      q(1, 'Are the flowers real?', 'No, they are artificial. They do not die, so you can keep your bouquet after your day.', 'الورد طبيعي؟', 'لأ، صناعي. مابيدبلش، فتقدري تخلي البوكيه عندك ذكرى.'),
      q(2, 'When should I book?', 'Book {days} days before your day, or more. If your day is sooner, chat with us on WhatsApp first.', 'أحجز قبلها بقد إيه؟', 'قبلها بـ {days} أيام أو أكتر. لو يومك أقرب من كده كلمينا على واتساب الأول.'),
      q(3, 'How do I pay?', 'You pay {pay} with InstaPay when you book.{rest} You pay the delivery to the driver.', 'أدفع إزاي؟', 'بتدفعي {pay} بإنستاباي وإنتي بتحجزي.{rest} والتوصيل بتدفعيه للسواق.'),
      q(4, 'How much is the delivery?', 'We send it with Uber or inDrive from New Cairo or Suez. Write your address when you book and you see about how much it is. You pay the driver.', 'التوصيل بكام؟', 'بنبعته مع أوبر أو إندرايف من التجمع الخامس أو السويس. اكتبي عنوانك وإنتي بتحجزي وهتشوفي هيبقى كام تقريباً، وبتدفعي للسواق.'),
      q(8, 'Where do you deliver?', 'Cairo, Giza, Suez, the Canal cities, Alexandria and the Delta. We do not deliver to Upper Egypt, Sinai, the Red Sea or Matrouh, but you can take your bouquet from New Cairo or Suez.', 'بتوصّلوا فين؟', 'القاهرة والجيزة والسويس ومدن القناة وإسكندرية والدلتا. مابنوصّلش للصعيد وسيناء والبحر الأحمر ومطروح، بس تقدري تستلمي بوكيهك من التجمع أو السويس.'),
      q(5, 'Can I change something in the bouquet?', 'Yes, ask us. Write it when you book, or send it on WhatsApp. We tell you if we can do it and how much it costs.', 'ينفع أغيّر حاجة في البوكيه؟', 'اسألينا. اكتبيها وإنتي بتحجزي أو ابعتيها على واتساب، ونقولك ينفع ولا لأ وبكام.'),
      q(7, 'Can I cancel and get my money back?', 'Yes, all of it, if you cancel more than 3 days before your day. In the last 3 days we cannot give the money back.', 'ينفع ألغي وآخد فلوسي؟', 'أيوه، كلها، لو لغيتي قبل يومك بأكتر من ٣ أيام. في آخر ٣ أيام ماينفعش نرجّع الفلوس.'),
      q(6, 'Where is my order?', 'Open “Follow my order”. Write your order number and your phone number.', 'أعرف أوردري فين إزاي؟', 'افتحي صفحة «أوردري فين؟» واكتبي رقم الأوردر والموبايل.')] },
    { id: 'privacy', path: '/help/privacy', title: both('Privacy', 'الخصوصية'), kicker: both('', ''), visible: true, footer: true, system: true, blocks: [
      p('p1', 'We use your name, phone and address only for your order. We do not sell them. If you write your address or share your location to see the delivery price, we look for it on the OpenStreetMap map. If you add a photo of your dress, our AI tool looks at it to choose bouquets and we do not save it. Meta, TikTok and Google tools count visits and ads only if you say yes. You can change your answer from “Cookies” at the bottom of any page.', 'بنستخدم اسمك وموبايلك وعنوانك عشان الأوردر بس، ومش بنبيعهم لحد. لو كتبتي عنوانك أو بعتي مكانك عشان تشوفي سعر التوصيل، بندوّر عليه على خريطة OpenStreetMap. ولو ضفتي صورة فستانك، الذكاء الاصطناعي بيبص عليها عشان يختارلك ومش بنحتفظ بيها. وأدوات ميتا وتيك توك وجوجل بتعد الزيارات والإعلانات لو وافقتي بس. وتقدري تغيّري رأيك من «الكوكيز» آخر أي صفحة.'),
      p('p2', 'Do you want to see or delete your information? Chat with us on WhatsApp.', 'لو عايزة تشوفي بياناتك أو تمسحيها، كلمينا على واتساب.')] },
  ];
}

// Guides: each answers one question brides ask, in the first lines, with our own prices.
const seo = (en, enD, ar, arD) => ({ en: { title: en, description: enD }, ar: { title: ar, description: arD } });
const guide = (id, path, en, ar, s, blocks) => ({ id, path, title: both(en, ar), kicker: both('', ''), visible: true, footer: true, guide: true, seo: s, blocks });
const b = (id, en, ar, href) => ({ id, type: 'button', en, ar, href });
export function guidePages() {
  return [
    guide('prices', '/bouquet-prices', 'Wedding bouquet prices in Egypt', 'أسعار بوكيهات العرايس في مصر', seo('Wedding bouquet prices in Egypt 2027 | Rana Gaber', 'How much is a wedding, engagement or Katb Ketab bouquet in Egypt? See our real prices for every kind of bouquet.', 'أسعار بوكيه العروسة في مصر 2027 | رانا جابر', 'بوكيه الفرح والخطوبة وكتب الكتاب بكام؟ شوفي أسعارنا الحقيقية لكل نوع.'), [
      p('g1', 'Our handmade artificial bouquets cost from {min} to {max}. The price depends on the kind of bouquet, how big it is, and if it has pearls or crystals.', 'بوكيهاتنا الهاند ميد من الورد الصناعي من {min} لـ {max}. السعر حسب نوع البوكيه وحجمه، ولو فيه لولي أو كريستال.'),
      { id: 'g2', type: 'prices' },
      h('g3', 'What makes the price go up?', 'إيه اللي بيغلّي البوكيه؟'), p('g4', 'More flowers, big flowers like peonies and calla lilies, and work by hand like pearls and hanging crystals. Bouquets of red roses with a wrap cost less.', 'عدد الورد، والورد الكبير زي البيوني والكالا، وشغل الإيد زي اللولي والكريستال النازل. بوكيهات الورد الأحمر بلفة بتبقى أرخص.'),
      h('g5', 'Is the delivery in the price?', 'التوصيل داخل في السعر؟'), p('g6', 'No. We send the bouquet with Uber or inDrive and you pay the driver. Write your address and see about how much it is.', 'لأ. بنبعت البوكيه مع أوبر أو إندرايف وبتدفعي للسواق. اكتبي عنوانك وشوفي هيبقى كام تقريباً.'), { id: 'g7', type: 'ride' }, b('g8', 'See all bouquets', 'شوفي كل البوكيهات', '/bouquets')]),
    guide('dress', '/bouquet-for-my-dress', 'Which bouquet goes with my dress?', 'أنهي بوكيه يليق على فستاني؟', seo('Which bouquet goes with my dress? | Rana Gaber', 'Simple rules to choose a bouquet for a white, off-white, coloured, lace or big dress, and a free tool that chooses for you.', 'أنهي بوكيه يليق على فستاني؟ | رانا جابر', 'قواعد سهلة تختاري بيها بوكيه على الفستان الأبيض والأوف وايت والملون والدانتيل والمنفوش.'), [
      p('g1', 'A simple rule: if your dress has a lot of work on it, choose a simple bouquet. If your dress is plain, choose a bouquet with pearls, crystals or a strong colour.', 'قاعدة سهلة: لو فستانك مليان شغل خدي بوكيه بسيط. ولو فستانك سادة خدي بوكيه فيه لولي أو كريستال أو لون واضح.'),
      h('g2', 'White or off-white dress', 'فستان أبيض أو أوف وايت'), p('g3', 'Choose the same white. An off-white dress looks better with off-white flowers than with very white ones.', 'خدي نفس درجة الأبيض. الفستان الأوف وايت بيبقى أحلى مع ورد أوف وايت مش أبيض ناصع.'),
      h('g4', 'Coloured engagement dress', 'فستان خطوبة ملوّن'), p('g5', 'Take one colour from the dress and add white to it. Navy goes with navy and off-white. Pink goes with pink and white.', 'خدي لون من الفستان وزوّدي معاه أبيض. الكحلي مع كحلي وأوف وايت، والبينك مع بينك وأبيض.'),
      h('g6', 'Big dress or simple dress', 'فستان منفوش ولا سادة'), p('g7', 'A big dress needs a full round bouquet. A straight or simple dress looks good with tulips, callas or flowers that hang down.', 'الفستان المنفوش عايز بوكيه مدوّر ومليان. والفستان السيمبل يليق عليه توليب أو كالا أو بوكيه نازل.'),
      b('g8', 'Choose for me', 'اختاريلي', '/mirror')]),
    guide('artificial', '/artificial-or-real-flowers', 'Artificial or real flowers?', 'ورد صناعي ولا طبيعي؟', seo('Artificial or real bouquet for my wedding? | Rana Gaber', 'The difference between an artificial and a real wedding bouquet in Egypt: heat, time, price and keeping it after the day.', 'بوكيه صناعي ولا طبيعي للفرح؟ | رانا جابر', 'الفرق بين بوكيه العروسة الصناعي والطبيعي: الحر والوقت والسعر والذكرى.'), [
      p('g1', 'Choose artificial if you want to keep the bouquet, book it early, or your wedding is in hot weather. Choose real if the smell of flowers is important to you. We make artificial bouquets only.', 'خدي صناعي لو عايزة البوكيه يفضل عندك، أو تحجزي بدري، أو فرحك في الحر. وخدي طبيعي لو ريحة الورد مهمة ليكي. إحنا بنعمل صناعي بس.'),
      q(11, 'Does an artificial bouquet die?', 'No. It looks the same after your day, so you can keep it at home.', 'البوكيه الصناعي بيدبل؟', 'لأ. بيفضل زي ما هو بعد الفرح، فتقدري تخليه في البيت ذكرى.'),
      q(12, 'Can I get it before my wedding day?', 'Yes. You can take it days before and try it with your dress.', 'ينفع آخده قبل الفرح؟', 'أيوه. ممكن تاخديه قبلها بأيام وتجربيه مع الفستان.'),
      q(13, 'Can I choose any flower and colour?', 'Yes. Flowers do not depend on the season. Send us what you like on WhatsApp and we tell you if we can make it.', 'ينفع أختار أي ورد وأي لون؟', 'أيوه، الصناعي مالوش موسم. ابعتيلنا اللي عاجبك على واتساب ونقولك نقدر نعمله ولا لأ.'),
      b('g8', 'See all bouquets', 'شوفي كل البوكيهات', '/bouquets')]),
    guide('new-cairo', '/new-cairo', 'Bouquets in New Cairo', 'بوكيهات في التجمع الخامس', seo('Wedding bouquets in New Cairo, Fifth Settlement | Rana Gaber', 'Handmade wedding, engagement and Katb Ketab bouquets. Take yours from South 90th Street, El Narges, or get it with Uber or inDrive.', 'بوكيهات عرايس في التجمع الخامس | رانا جابر', 'بوكيهات فرح وخطوبة وكتب كتاب هاند ميد. استلمي من التسعين الجنوبي حي النرجس أو توصيل بأوبر وإندرايف.'), [
      p('g1', 'You can take your bouquet from South 90th Street, El Narges, in the Fifth Settlement. Or we send it to you in Cairo and Giza with Uber or inDrive. Book first, and we tell you the time on WhatsApp.', 'تقدري تاخدي بوكيهك من التسعين الجنوبي، حي النرجس، التجمع الخامس. أو نبعتهولك في القاهرة والجيزة مع أوبر أو إندرايف. احجزي الأول وهنقولك المعاد على واتساب.'),
      h('g2', 'How much is the delivery from New Cairo?', 'التوصيل من التجمع بكام؟'), { id: 'g3', type: 'ride' }, { id: 'g4', type: 'prices' }, b('g8', 'See all bouquets', 'شوفي كل البوكيهات', '/bouquets')]),
    guide('suez', '/suez', 'Bouquets in Suez', 'بوكيهات في السويس', seo('Wedding bouquets in Suez | Rana Gaber', 'Handmade wedding, engagement, Fatiha and Katb Ketab bouquets in Suez. Take yours from El Salam 1, University Street.', 'بوكيهات عرايس في السويس | رانا جابر', 'بوكيهات فرح وخطوبة وقراية فاتحة وكتب كتاب في السويس. استلمي من السلام 1 شارع الجامعة.'), [
      p('g1', 'Rana Gaber makes her bouquets in Suez. You can take yours from El Salam 1, University Street. Or we send it to you in Suez and near it with Uber or inDrive.', 'رانا جابر بتعمل بوكيهاتها في السويس. تقدري تاخدي بوكيهك من السلام ١، شارع الجامعة. أو نبعتهولك في السويس وحواليها مع أوبر أو إندرايف.'),
      h('g2', 'How much is the delivery from Suez?', 'التوصيل من السويس بكام؟'), { id: 'g3', type: 'ride' }, { id: 'g4', type: 'prices' }, b('g8', 'See all bouquets', 'شوفي كل البوكيهات', '/bouquets')]),
  ];
}

// The cheapest and dearest bouquet, for the pages that name a price.
export const withPrices = (booking, products = []) => { const l = products.map(p => p.price).filter(Boolean); return l.length ? { ...booking, min: Math.min(...l), max: Math.max(...l) } : { ...booking }; };

// Where a menu or footer item points, and its label in the shopper's language.
export function navLink(item, { cats = [], pages = [], t = {}, lang = 'ar' } = {}) {
  const custom = lang === 'ar' ? item.labelAr || item.label : item.label;
  switch (item.kind) {
    case 'all': return { href: '/bouquets', label: custom || t.all };
    case 'track': return { href: '/track', label: custom || t.track };
    case 'category': { const c = cats.find(x => x.id === item.ref); return c && c.visible !== false ? { href: `/${c.id}`, label: custom || c[lang] || c.en } : null; }
    case 'page': { const g = pages.find(x => x.id === item.ref); return g && g.visible !== false ? { href: g.path, label: custom || g.title[lang] || g.title.en } : null; }
    default: return item.href ? { href: item.href, label: custom || item.href, external: /^https?:/.test(item.href) } : null;
  }
}
