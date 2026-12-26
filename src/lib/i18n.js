// Words of the store, Arabic first.
export const CATEGORIES = [
  { id: 'wedding', en: 'Wedding', ar: 'الفرح', visible: true },
  { id: 'engagement', en: 'Engagement', ar: 'الخطوبة', visible: true },
  { id: 'fatiha', en: 'Fatiha', ar: 'قراية الفاتحة', visible: true },
  { id: 'katb-ketab', en: 'Katb Ketab', ar: 'كتب الكتاب', visible: true },
];
export const TONES = [
  ['white', 'White', 'أبيض', '#ffffff'], ['offwhite', 'Off-white', 'أوف وايت', '#f1e6d2'], ['pink', 'Pink', 'بينك', '#f0a3b5'], ['red', 'Red', 'أحمر', '#c4122f'], ['burgundy', 'Burgundy', 'نبيتي', '#741a30'],
  ['purple', 'Purple', 'موف', '#8b5ab3'], ['blue', 'Blue', 'كحلي وسماوي', '#27407a'], ['peach', 'Peach', 'خوخي', '#f3b48f'], ['rust', 'Copper', 'نحاسي', '#b5613a'], ['gold', 'Gold', 'دهبي', '#c99a3a'], ['silver', 'Silver', 'فضي وكريستال', '#c3c9cf'],
].map(([id, en, ar, hex]) => ({ id, en, ar, hex }));
export const STYLES = [
  { id: 'hand', en: 'Small, in the hand', ar: 'مسكة إيد' }, { id: 'wrapped', en: 'Big, with a wrap', ar: 'بلفة' }, { id: 'cascade', en: 'Hanging down', ar: 'شلال' }, { id: 'special', en: 'Different shape', ar: 'شكل مختلف' },
];
export const EVENTS = [
  { id: 'wedding', en: 'Wedding', ar: 'فرح' }, { id: 'engagement', en: 'Engagement', ar: 'خطوبة' }, { id: 'fatiha', en: 'Fatiha', ar: 'قراية فاتحة' }, { id: 'katb-ketab', en: 'Katb Ketab', ar: 'كتب كتاب' }, { id: 'other', en: 'Something else', ar: 'مناسبة تانية' },
];
export const STAGES = {
  new: { en: 'Waiting for your deposit', ar: 'في انتظار الديبوزيت' }, confirmed: { en: 'Your day is booked', ar: 'المعاد اتحجز' }, making: { en: 'We are making it', ar: 'بيتعمل دلوقتي' }, packed: { en: 'Ready', ar: 'جاهز' },
  out_for_delivery: { en: 'On the way to you', ar: 'في الطريق ليكي' }, completed: { en: 'You got it', ar: 'وصلك' }, cancelled: { en: 'Cancelled', ar: 'اتلغى' },
};

const ar = {
  all: 'كل البوكيهات', track: 'أوردري فين؟', search: 'بحث', bag: 'بوكيهاتي', menu: 'القائمة', close: 'اقفل', lang: 'English',
  by: 'بتاعت الورد', from: 'من', bouquets: n => `${n} ${n >= 3 && n <= 10 ? 'بوكيهات' : 'بوكيه'}`,
  dateAsk: 'المناسبة إمتى؟', dateHint: 'اختاري اليوم ونقولك نلحق ولا لأ.', dateOk: d => `تمام، نلحق نعمله. فاضل ${d} يوم.`, dateSoon: 'المعاد قريب. كلمينا على واتساب نشوف نقدر نعمل إيه.', dateFull: 'اليوم ده محجوز بالكامل. اختاري يوم تاني أو كلمينا.', datePast: 'التاريخ ده عدّى.', dateGo: 'شوفي البوكيهات', wa: 'كلمينا على واتساب', change: 'غيّري التاريخ',
  mirror: 'لاقيلي بوكيه', holdIt: 'شوفيه في إيدك', studio: 'من استوديو رانا', studioText: 'صور حقيقية من شغلها.',
  occasions: 'المناسبة إيه؟', picks: 'أكتر حاجة بنحبها', seeAll: 'شوفي الكل', tones: 'اختاري على لون الفستان', tonesText: 'دوسي على اللون اللي يليق على فستانك.',
  how: 'تحجزي إزاي', steps: [['اختاري البوكيه والتاريخ', 'بنقولك على طول نلحق نعمله ولا لأ.'], ['ادفعي الديبوزيت', 'بتدفعي {deposit}٪ دلوقتي، وبنحجزلك اليوم ونبدأ شغل.'], ['خدي بوكيهك وادفعي الباقي', 'بنوصّل لكل مصر، أو تيجي تاخديه بنفسك.']], example: 'مثال', exampleLine: (p, d, r) => `البوكيه بـ ${p}: تدفعي ${d} دلوقتي و${r} لما تستلميه.`,
  faq: 'أسئلة بتتسأل كتير', contactTitle: 'مش لاقية اللي في دماغك؟', contactText: 'ابعتيلنا صورة الفستان أو الألوان اللي عاجباكي على واتساب ونساعدك تختاري.',
  occasion: 'المناسبة', tone: 'اللون', style: 'الشكل', sort: 'الترتيب', sorts: { pick: 'الأحلى الأول', low: 'الأرخص الأول', high: 'الأغلى الأول' }, clear: 'امسحي', none: 'مفيش بوكيه كده عندنا. جربي اختيار تاني.', filter: 'اختاري', show: n => `وريني ${n}`,
  code: 'كود', photo: 'الصورة', real: 'صورة حقيقية', flowers: 'الورد', kind: 'الشكل', material: 'معمول من', made: 'الوقت', madeText: 'بنعمله بإيدينا مخصوص ليكي. احجزي قبلها بـ {days} أيام أو أكتر.', depositNow: 'تدفعي عشان تحجزي', restLater: 'لما تستلميه', note: 'عايزة تغيّري حاجة؟', notePh: 'مثلاً: الشريطة تبقى أوف وايت', reserve: 'احجزي البوكيه', ask: 'اسألي عنه على واتساب', askText: (n, c) => `أهلاً، عايزة أسأل عن بوكيه ${n} كود ${c}`, more: 'ممكن يعجبك كمان', added: 'اتضاف', shape: 'ده شغل إيد، فممكن يفرق حاجة بسيطة عن الصورة.',
  empty: 'لسه ما اخترتيش بوكيه.', remove: 'شيلي', subtotal: 'تمن البوكيهات', deposit: 'الديبوزيت عشان تحجزي', rest: 'لما تستلميه', total: 'المجموع', delivery: 'التوصيل', free: 'مجاني', tbd: 'هنقولك على واتساب', plusDelivery: '+ التوصيل', checkout: 'احجزي', keep: 'شوفي بوكيهات تانية', discount: 'الخصم',
  coTitle: 'احجزي بوكيهك', coWhen: 'يومك', coDate: 'التاريخ', coType: 'المناسبة إيه؟', coHow: 'هتاخديه إزاي؟', deliver: 'وصّلوهولي', pickup: 'هاجي آخده', pickupText: 'هنبعتلك المكان والمعاد على واتساب.', gov: 'ساكنة فين؟', govPick: 'اختاري محافظتك', address: 'الشارع والعمارة والدور', you: 'عنك', name: 'الاسم', phone: 'رقم الواتساب', email: 'الإيميل (اختياري)', card: 'نكتب إيه على الكارت؟ (لو حابة)', notes: 'حاجة تانية؟ (لو حابة)', payBy: 'هتدفعي الديبوزيت بإيه؟', pays: { instapay: 'إنستاباي', wallet: 'محفظة موبايل', card: 'كارت بنكي' }, payNote: 'ماتدفعيش حاجة لسه. لما تحجزي هنوريكي الرقم اللي تحوّلي عليه.', promo: 'كود خصم', apply: 'استخدميه', place: 'احجزي', placing: 'لحظة واحدة', agree: 'لما تحجزي يبقى إنتي موافقة على', terms: 'نظام الحجز', required: 'اكتبي دي',
  doneTitle: n => `شكراً يا ${n}، أوردرك وصلنا.`, doneText: 'فاضل تدفعي الديبوزيت عشان نحجزلك اليوم ونبدأ.', orderNo: 'رقم الأوردر', payTo: 'حوّلي الديبوزيت على', payAsk: 'هنبعتلك رقم التحويل على واتساب.', copy: 'انسخي', copied: 'اتنسخ', sendProof: 'ابعتي صورة التحويل على واتساب', proofText: (id, d) => `أهلاً، ده تحويل ديبوزيت أوردر ${id} بمبلغ ${d}`, askPay: id => `أهلاً، عايزة أدفع ديبوزيت أوردر ${id}`, paid: 'اتدفع', left: 'الباقي', keepLink: 'احفظي الصفحة دي، تقدري تشوفي أوردرك منها في أي وقت.', cardGo: 'ادفعي الديبوزيت بالكارت',
  trTitle: 'أوردرك وصل لفين؟', trText: 'اكتبي رقم الأوردر والموبايل اللي حجزتي بيه.', trGo: 'وريني الأوردر',
  notFound: 'مش لاقيين الصفحة دي', home: 'الصفحة الرئيسية', loading: 'ثواني', down: 'المتجر مش بيفتح دلوقتي. جربي تاني كمان شوية أو كلمينا على واتساب.', retry: 'جربي تاني',
  footAbout: 'بوكيهات هاند ميد للفرح والخطوبة وقراية الفاتحة وكتب الكتاب. بنوصّل لكل مصر.', shop: 'البوكيهات', help: 'مساعدة', reach: 'كلمينا', gulf: 'واتساب',
};
const en = {
  all: 'All bouquets', track: 'Follow my order', search: 'Search', bag: 'My bouquets', menu: 'Menu', close: 'Close', lang: 'عربي',
  by: 'The flower lady', from: 'From', bouquets: n => `${n} bouquet${n === 1 ? '' : 's'}`,
  dateAsk: 'When is your day?', dateHint: 'Choose the date. We tell you if we have time to make it.', dateOk: d => `Good, we can make it. ${d} days left.`, dateSoon: 'This is very soon. Send us a message on WhatsApp and we will try to help.', dateFull: 'This day is full. Choose another day or send us a message.', datePast: 'This date is in the past.', dateGo: 'See the bouquets', wa: 'Chat on WhatsApp', change: 'Change the date',
  mirror: 'Find my bouquet', holdIt: 'See it in your hands', studio: 'From Rana’s studio', studioText: 'Real photos of her work.',
  occasions: 'What is it for?', picks: 'Our favourites', seeAll: 'See all', tones: 'Choose by colour', tonesText: 'Tap the colour you want for your dress.',
  how: 'How to book', steps: [['Choose the bouquet and the date', 'We tell you right away if we have time.'], ['Pay the deposit', 'You pay {deposit}% now. Then we save your date and start.'], ['Get your bouquet and pay the rest', 'We deliver all over Egypt, or you can come and take it.']], example: 'Example', exampleLine: (p, d, r) => `The bouquet is ${p}. You pay ${d} now and ${r} when you get it.`,
  faq: 'Common questions', contactTitle: 'Did not find what you want?', contactText: 'Send us a photo of your dress on WhatsApp. We will help you choose.',
  occasion: 'Event', tone: 'Colour', style: 'Shape', sort: 'Sort', sorts: { pick: 'Favourites', low: 'Price: low to high', high: 'Price: high to low' }, clear: 'Clear', none: 'We have no bouquet like this. Try another choice.', filter: 'Filter', show: n => `Show ${n}`,
  code: 'Code', photo: 'Photo', real: 'Real photo', flowers: 'Flowers', kind: 'Shape', material: 'Made of', made: 'Time', madeText: 'We make it by hand for you. Book {days} days before your day, or more.', depositNow: 'Pay to book', restLater: 'Pay when you get it', note: 'Do you want to change something?', notePh: 'Example: white ribbon', reserve: 'Book this bouquet', ask: 'Ask on WhatsApp', askText: (n, c) => `Hello, I want to ask about ${n}, code ${c}`, more: 'You may also like', added: 'Added', shape: 'We make it by hand, so it can be a little different from the photo.',
  empty: 'You have no bouquets here yet.', remove: 'Remove', subtotal: 'Bouquets', deposit: 'Pay to book (deposit)', rest: 'Pay when you get it', total: 'Total', delivery: 'Delivery', free: 'Free', tbd: 'We tell you on WhatsApp', plusDelivery: '+ delivery', checkout: 'Book now', keep: 'See more bouquets', discount: 'Discount',
  coTitle: 'Book your bouquet', coWhen: 'Your day', coDate: 'Date', coType: 'What is it for?', coHow: 'How do you want to get it?', deliver: 'Bring it to me', pickup: 'I will come and take it', pickupText: 'We send you the place and the time on WhatsApp.', gov: 'Where do you live?', govPick: 'Choose your city', address: 'Street, building and floor', you: 'About you', name: 'Name', phone: 'WhatsApp number', email: 'Email (optional)', card: 'What to write on the card (optional)', notes: 'Anything else? (optional)', payBy: 'How do you want to pay the deposit?', pays: { instapay: 'InstaPay', wallet: 'Mobile wallet', card: 'Bank card' }, payNote: 'Do not pay yet. After you book, we show you the number to send the money to.', promo: 'Discount code', apply: 'Use', place: 'Book now', placing: 'One moment', agree: 'When you book, you agree to our', terms: 'booking rules', required: 'Please write this',
  doneTitle: n => `Thank you ${n}. We got your order.`, doneText: 'Now pay the deposit so we can save your date and start.', orderNo: 'Order number', payTo: 'Send the deposit to', payAsk: 'We send you the payment number on WhatsApp.', copy: 'Copy', copied: 'Copied', sendProof: 'Send us the payment photo', proofText: (id, d) => `Hello, I paid the deposit for order ${id}, ${d}`, askPay: id => `Hello, I want to pay the deposit for order ${id}`, paid: 'Paid', left: 'Left to pay', keepLink: 'Save this page. You can see your order here any time.', cardGo: 'Pay the deposit by card',
  trTitle: 'Where is my order?', trText: 'Write your order number and your phone number.', trGo: 'Show my order',
  notFound: 'We cannot find this page', home: 'Home', loading: 'One moment', down: 'The shop is not working now. Try again later, or chat with us on WhatsApp.', retry: 'Try again',
  footAbout: 'Handmade bouquets for weddings, engagements, Fatiha and Katb Ketab. We deliver all over Egypt.', shop: 'Bouquets', help: 'Help', reach: 'Contact us', gulf: 'WhatsApp',
};
export const T = { ar, en };

// Messages from the server, in Arabic.
export const SERVER_AR = {
  'Please write a few words or add a photo of your dress.': 'اكتبي كلمتين أو حطي صورة فستانك.', 'We could not read the photo right now. Write about your dress and try again.': 'مقدرناش نشوف الصورة دلوقتي. اكتبي فستانك عامل إزاي وجربي تاني.',
  'Please add the name.': 'اكتبي الاسم.', 'Please enter an Egyptian mobile number, like 010 1234 5678.': 'اكتبي رقم موبايل مصري صحيح، زي 01012345678.', 'Please check the email address.': 'راجعي الإيميل.', 'Please add your city and address.': 'اختاري محافظتك واكتبي العنوان.',
  'Please choose the date.': 'اختاري تاريخ المناسبة.', 'This date has passed.': 'التاريخ ده عدّى.', 'Please check the date.': 'راجعي تاريخ المناسبة.', 'This date is too close to book online. Message us on WhatsApp and we will see what we can do.': ar.dateSoon, 'This date is fully booked. Choose another date or message us on WhatsApp.': ar.dateFull,
  'One of the items is no longer available. Please refresh your bag.': 'فيه بوكيه مبقاش متاح. شيليه وجربي تاني.', 'This code is not valid.': 'الكود مش صحيح.', 'This code has ended.': 'الكود ده خلص.', 'This code is not active yet.': 'الكود ده لسه ما بدأش.', 'This code has been fully used.': 'الكود ده اتستخدم بالكامل.', 'Please type a code.': 'اكتبي الكود.',
  'Too many orders in a short time. Please message us on WhatsApp and we will help.': 'اتبعت طلبات كتير في وقت قصير. كلمينا على واتساب ونساعدك.', 'Too many tries. Please wait a few minutes.': 'محاولات كتير. استني شوية وجربي تاني.', 'No order with this number and mobile.': 'مفيش أوردر بالرقم والموبايل دول.', 'Order not found': 'الأوردر مش موجود.',
  'No internet connection. Try again when the connection is back.': 'مفيش إنترنت. جربي تاني لما النت يرجع.', 'Card payment is not connected yet. We will contact you to arrange the deposit.': 'الدفع بالكارت لسه مش شغال. هنكلمك نتفق على الديبوزيت.', 'The card page could not open. Your order is saved and we will contact you to arrange the deposit.': 'صفحة الكارت مفتحتش. الأوردر متسجل وهنكلمك على الديبوزيت.',
};
