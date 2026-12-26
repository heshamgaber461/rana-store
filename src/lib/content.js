// Editable storefront content: the announcement bar, the menu, the footer and the
// content pages. These are the starting values; the system > Online store changes them.
// {deposit} and {days} are filled from the booking rules, so the pages never go out of date.
import { T } from './i18n.js';

const both = (en, ar) => ({ en, ar });
const AR = n => Number(n).toLocaleString('ar-EG');
export const fill = (text, booking = {}, lang = 'ar') => String(text || '').replace(/\{deposit\}/g, lang === 'ar' ? AR(booking.depositPct ?? 40) : booking.depositPct ?? 40).replace(/\{days\}/g, lang === 'ar' ? AR(booking.leadDays ?? 7) : booking.leadDays ?? 7);

export function defaultSite() {
  return {
    announce: { on: true, seconds: 5, items: [both('Delivery to every governorate in Egypt', 'توصيل لكل محافظات مصر'), both('A {deposit}% deposit holds your date', 'ديبوزيت {deposit}٪ بيحجز معادك')] },
    nav: [
      { id: 'all', kind: 'all', on: true, desktop: true },
      ...['wedding', 'engagement', 'fatiha', 'katb-ketab'].map(c => ({ id: `cat-${c}`, kind: 'category', ref: c, on: true, desktop: true })),
      { id: 'booking', kind: 'page', ref: 'booking', on: true, desktop: false },
      { id: 'track', kind: 'track', on: true, desktop: false },
    ],
    header: { showroomLink: false },
    footer: {
      about: both(T.en.footAbout, T.ar.footAbout),
      columns: [{ id: 'shop', title: both(T.en.shop, T.ar.shop), auto: 'categories', links: [] }, { id: 'help', title: both(T.en.help, T.ar.help), auto: 'pages', links: [] }],
      visit: { title: both(T.en.reach, T.ar.reach), address: both('', ''), hours: both('', ''), phone: '01110355674', whatsapp: '01110355674', email: '' },
      social: [{ name: 'Facebook', url: 'https://www.facebook.com/rrana.gaber' }, { name: 'Instagram', url: 'https://www.instagram.com/rana.gaber.wedding.accessories/' }],
      payments: both('', ''), copyright: 'Rana Gaber',
    },
  };
}

const h = (id, en, ar) => ({ id, type: 'heading', en, ar });
const p = (id, en, ar) => ({ id, type: 'text', en, ar });
const q = (i, en, enText, ar, arText) => ({ id: `q${i}`, type: 'question', en, enText, ar, arText });
export function defaultPages() {
  return [
    { id: 'booking', path: '/help/booking', title: both('Booking and deposit', 'الحجز والديبوزيت'), kicker: both('', ''), visible: true, footer: true, system: true, blocks: [
      h('b1', 'How to reserve', 'تحجزي إزاي'), p('b2', 'Choose the bouquet, the date of the occasion and how you want to receive it, then confirm. We save the order at once and show you the deposit.', 'اختاري البوكيه وتاريخ المناسبة وطريقة الاستلام وأكدي. الأوردر بيتسجل على طول وبنوريكي قيمة الديبوزيت.'),
      h('b3', 'The deposit', 'الديبوزيت'), p('b4', 'A deposit of {deposit}% of the bouquet price holds the date and starts the work. The rest is paid when you receive the bouquet. The delivery fee is not part of the deposit.', 'ديبوزيت {deposit}٪ من تمن البوكيه بيحجز المعاد وبنبدأ الشغل. الباقي بيتدفع عند الاستلام. مصاريف التوصيل مش داخلة في الديبوزيت.'),
      h('b5', 'Changing the date', 'تغيير المعاد'), p('b6', 'Message us on WhatsApp as early as you can with your order number, and we tell you if the new date is open.', 'كلمينا على واتساب في أقرب وقت برقم الأوردر، ونقولك المعاد الجديد متاح ولا لأ.'),
      h('b7', 'Handmade means small differences', 'الشغل اليدوي'), p('b8', 'Every bouquet is made by hand for your order, so it can differ slightly from the photo in the placing of the flowers or the wrap.', 'كل بوكيه بيتعمل بالإيد مخصوص لأوردرك، فممكن يبقى فيه فرق بسيط عن الصورة في ترتيب الورد أو اللفة.')] },
    { id: 'delivery', path: '/help/delivery', title: both('Delivery and pickup', 'التوصيل والاستلام'), kicker: both('', ''), visible: true, footer: true, system: true, blocks: [
      h('d1', 'Delivery', 'التوصيل'), p('d2', 'We deliver to every governorate in Egypt. The fee depends on where you are: it shows at booking, or we confirm it with you on WhatsApp before the bouquet leaves.', 'بنوصّل لكل محافظات مصر. المصاريف حسب مكانك: بتظهرلك وإنتي بتحجزي، أو بنأكدها معاكي على واتساب قبل ما البوكيه يخرج.'),
      h('d3', 'Pickup', 'الاستلام'), p('d4', 'You can pick the bouquet up from us. We send you the place and time on WhatsApp.', 'تقدري تستلمي البوكيه مننا. بنبعتلك المكان والمعاد على واتساب.'),
      h('d5', 'When it arrives', 'لما يوصلك'), p('d6', 'Open the box and check the bouquet when you receive it. If anything is wrong, send us a photo on WhatsApp straight away.', 'افتحي العلبة وبصي على البوكيه وقت الاستلام. لو فيه أي مشكلة ابعتيلنا صورة على واتساب على طول.')] },
    { id: 'faq', path: '/faq', title: both('Questions', 'أسئلة بتتسأل كتير'), kicker: both('', ''), visible: true, footer: true, system: true, blocks: [
      q(1, 'Are the flowers real or artificial?', 'Artificial flowers, arranged by hand. The bouquet keeps its shape and you can keep it after the day.', 'الورد طبيعي ولا صناعي؟', 'ورد صناعي متنسق بالإيد. البوكيه بيفضل بشكله وتقدري تحتفظي بيه بعد المناسبة.'),
      q(2, 'How early should I book?', 'At least {days} days before the occasion. If your date is closer, message us on WhatsApp first.', 'أحجز قبلها بقد إيه؟', 'قبل المناسبة بـ {days} أيام على الأقل. لو المعاد أقرب من كده كلمينا على واتساب الأول.'),
      q(3, 'How much is the deposit?', '{deposit}% of the bouquet price. The rest is paid when you receive it.', 'الديبوزيت كام؟', '{deposit}٪ من تمن البوكيه، والباقي عند الاستلام.'),
      q(4, 'Do you deliver everywhere?', 'Yes, to every governorate in Egypt. The fee depends on the place.', 'بتوصلوا كل المحافظات؟', 'أيوه، لكل محافظات مصر. ومصاريف التوصيل حسب المكان.'),
      q(5, 'Can I ask for a change in the bouquet?', 'Write it in the note when you book, or send it on WhatsApp. We tell you if it can be done and if the price changes.', 'ينفع أغيّر حاجة في البوكيه؟', 'اكتبيها في الملاحظات وإنتي بتحجزي أو ابعتيها على واتساب، ونقولك تتعمل ولا لأ ولو السعر هيتغير.'),
      q(6, 'How do I follow my order?', 'From “Track your order” with the order number and your mobile.', 'أتابع الأوردر إزاي؟', 'من صفحة تابعي أوردرك، برقم الأوردر والموبايل.')] },
    { id: 'privacy', path: '/help/privacy', title: both('Privacy', 'الخصوصية'), kicker: both('', ''), visible: true, footer: true, system: true, blocks: [
      p('p1', 'We use your name, mobile and address only to make and deliver your order and to talk to you about it. We do not sell them. The site may use Meta, TikTok and Google tools to measure visits and ads.', 'بنستخدم اسمك وموبايلك وعنوانك عشان ننفذ الأوردر ونوصّله ونكلمك عنه بس، ومش بنبيعهم لحد. الموقع ممكن يستخدم أدوات ميتا وتيك توك وجوجل لقياس الزيارات والإعلانات.'),
      p('p2', 'To see or delete your details, message us on WhatsApp.', 'لو عايزة تشوفي بياناتك أو تمسحيها، كلمينا على واتساب.')] },
  ];
}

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
