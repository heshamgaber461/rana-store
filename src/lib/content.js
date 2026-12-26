// Editable storefront content: the announcement bar, the menu, the footer and the
// content pages. These are the starting values; the system > Online store changes them.
// {deposit} and {days} are filled from the booking rules, so the pages never go out of date.
import { T } from './i18n.js';

const both = (en, ar) => ({ en, ar });
const AR = n => Number(n).toLocaleString('ar-EG');
export const fill = (text, booking = {}, lang = 'ar') => String(text || '').replace(/\{deposit\}/g, lang === 'ar' ? AR(booking.depositPct ?? 40) : booking.depositPct ?? 40).replace(/\{days\}/g, lang === 'ar' ? AR(booking.leadDays ?? 7) : booking.leadDays ?? 7);

export function defaultSite() {
  return {
    announce: { on: true, seconds: 5, items: [both('We deliver all over Egypt', 'بنوصّل لكل مصر'), both('Pay {deposit}% now to book your day', 'ادفعي {deposit}٪ ديبوزيت واحجزي يومك')] },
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
      h('b1', 'How to book', 'تحجزي إزاي'), p('b2', 'Choose the bouquet and your date. Tell us how you want to get it. Then book. We show you how much to pay now.', 'اختاري البوكيه والتاريخ، وقوليلنا هتاخديه إزاي، واحجزي. هنوريكي تدفعي كام دلوقتي.'),
      h('b3', 'The deposit', 'الديبوزيت'), p('b4', 'You pay {deposit}% of the bouquet price first. Then we save your day and start. You pay the rest when you get the bouquet. Delivery is extra.', 'بتدفعي {deposit}٪ من تمن البوكيه الأول، وبنحجزلك اليوم ونبدأ. الباقي لما تستلمي البوكيه. والتوصيل حسابه لوحده.'),
      h('b5', 'Do you want to change the date?', 'عايزة تغيّري المعاد؟'), p('b6', 'Send us your order number on WhatsApp as soon as you can. We will tell you if the new date is OK.', 'ابعتيلنا رقم الأوردر على واتساب بسرعة، ونقولك اليوم الجديد ينفع ولا لأ.'),
      h('b7', 'We make it by hand', 'شغل إيد'), p('b8', 'We make every bouquet by hand for you. So the flowers or the wrap can be a little different from the photo.', 'كل بوكيه بنعمله بإيدينا مخصوص ليكي، فممكن الورد أو اللفة يفرقوا حاجة بسيطة عن الصورة.')] },
    { id: 'delivery', path: '/help/delivery', title: both('Delivery and pickup', 'التوصيل والاستلام'), kicker: both('', ''), visible: true, footer: true, system: true, blocks: [
      h('d1', 'Delivery', 'التوصيل'), p('d2', 'We deliver all over Egypt. The price depends on where you live. You see it when you book, or we tell you on WhatsApp.', 'بنوصّل لكل مصر. السعر حسب إنتي ساكنة فين، بتشوفيه وإنتي بتحجزي أو نقولهولك على واتساب.'),
      h('d3', 'Take it yourself', 'تيجي تاخديه'), p('d4', 'You can come and take your bouquet. We send you the place and the time on WhatsApp.', 'ممكن تيجي تاخدي البوكيه بنفسك. بنبعتلك المكان والمعاد على واتساب.'),
      h('d5', 'When you get it', 'لما يوصلك'), p('d6', 'Open the box and look at the bouquet. If something is wrong, send us a photo on WhatsApp right away.', 'افتحي العلبة وبصي على البوكيه. لو فيه حاجة غلط ابعتيلنا صورة على واتساب على طول.')] },
    { id: 'faq', path: '/faq', title: both('Questions', 'أسئلة بتتسأل كتير'), kicker: both('', ''), visible: true, footer: true, system: true, blocks: [
      q(1, 'Are the flowers real?', 'No, they are artificial. They do not die, so you can keep your bouquet after your day.', 'الورد طبيعي؟', 'لأ، صناعي. مابيدبلش، فتقدري تخلي البوكيه عندك ذكرى.'),
      q(2, 'When should I book?', 'Book {days} days before your day, or more. If your day is sooner, chat with us on WhatsApp first.', 'أحجز قبلها بقد إيه؟', 'قبلها بـ {days} أيام أو أكتر. لو يومك أقرب من كده كلمينا على واتساب الأول.'),
      q(3, 'How much do I pay now?', 'You pay {deposit}% of the price now. You pay the rest when you get it.', 'أدفع كام دلوقتي؟', '{deposit}٪ من تمن البوكيه، والباقي لما تستلميه.'),
      q(4, 'Do you deliver to my city?', 'Yes, we deliver all over Egypt. The price depends on where you live.', 'بتوصّلوا عندي؟', 'أيوه، بنوصّل لكل مصر. والسعر حسب إنتي ساكنة فين.'),
      q(5, 'Can I change something in the bouquet?', 'Yes, ask us. Write it when you book, or send it on WhatsApp. We tell you if we can do it and how much it costs.', 'ينفع أغيّر حاجة في البوكيه؟', 'اسألينا. اكتبيها وإنتي بتحجزي أو ابعتيها على واتساب، ونقولك ينفع ولا لأ وبكام.'),
      q(6, 'Where is my order?', 'Open “Follow my order”. Write your order number and your phone number.', 'أعرف أوردري فين إزاي؟', 'افتحي صفحة «أوردري فين؟» واكتبي رقم الأوردر والموبايل.')] },
    { id: 'privacy', path: '/help/privacy', title: both('Privacy', 'الخصوصية'), kicker: both('', ''), visible: true, footer: true, system: true, blocks: [
      p('p1', 'We use your name, phone and address only for your order. We do not sell them. If you add a photo of your dress, our AI tool looks at it to choose bouquets and we do not save it. Our site can use Meta, TikTok and Google tools to count visits and ads.', 'بنستخدم اسمك وموبايلك وعنوانك عشان الأوردر بس، ومش بنبيعهم لحد. لو ضفتي صورة فستانك، الذكاء الاصطناعي بيبص عليها عشان يختارلك ومش بنحتفظ بيها. والموقع ممكن يستخدم أدوات ميتا وتيك توك وجوجل عشان نعد الزيارات والإعلانات.'),
      p('p2', 'Do you want to see or delete your information? Chat with us on WhatsApp.', 'لو عايزة تشوفي بياناتك أو تمسحيها، كلمينا على واتساب.')] },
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
