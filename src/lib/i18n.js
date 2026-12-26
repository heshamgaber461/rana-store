// Words of the store, Arabic first.
export const CATEGORIES = [
  { id: 'wedding', en: 'Wedding', ar: 'الفرح', visible: true },
  { id: 'engagement', en: 'Engagement', ar: 'الخطوبة', visible: true },
  { id: 'fatiha', en: 'Fatiha', ar: 'قراية الفاتحة', visible: true },
  { id: 'katb-ketab', en: 'Katb Ketab', ar: 'كتب الكتاب', visible: true },
];
export const TONES = [
  ['white', 'White', 'أبيض', '#ffffff'], ['offwhite', 'Ivory', 'أوف وايت', '#f1e6d2'], ['pink', 'Pink', 'بينك', '#f0a3b5'], ['red', 'Red', 'أحمر', '#c4122f'], ['burgundy', 'Burgundy', 'نبيتي', '#741a30'],
  ['purple', 'Purple', 'موف', '#8b5ab3'], ['blue', 'Blue', 'كحلي وسماوي', '#27407a'], ['peach', 'Peach', 'خوخي', '#f3b48f'], ['rust', 'Copper', 'نحاسي', '#b5613a'], ['gold', 'Gold', 'دهبي', '#c99a3a'], ['silver', 'Silver', 'فضي وكريستال', '#c3c9cf'],
].map(([id, en, ar, hex]) => ({ id, en, ar, hex }));
export const STYLES = [
  { id: 'hand', en: 'Hand-tied', ar: 'مسكة إيد' }, { id: 'wrapped', en: 'Wrapped', ar: 'بلفة' }, { id: 'cascade', en: 'Cascade', ar: 'شلال' }, { id: 'special', en: 'Special shape', ar: 'شكل مختلف' },
];
export const EVENTS = [
  { id: 'wedding', en: 'Wedding', ar: 'فرح' }, { id: 'engagement', en: 'Engagement', ar: 'خطوبة' }, { id: 'fatiha', en: 'Fatiha', ar: 'قراية فاتحة' }, { id: 'katb-ketab', en: 'Katb Ketab', ar: 'كتب كتاب' }, { id: 'other', en: 'Something else', ar: 'مناسبة تانية' },
];
export const STAGES = {
  new: { en: 'Waiting for the deposit', ar: 'في انتظار الديبوزيت' }, confirmed: { en: 'Date reserved', ar: 'المعاد اتحجز' }, making: { en: 'Being made', ar: 'بيتعمل دلوقتي' }, packed: { en: 'Ready', ar: 'جاهز' },
  out_for_delivery: { en: 'On its way', ar: 'في الطريق ليكي' }, completed: { en: 'Delivered', ar: 'اتسلّم' }, cancelled: { en: 'Cancelled', ar: 'اتلغى' },
};

const ar = {
  all: 'كل البوكيهات', track: 'تابعي أوردرك', search: 'بحث', bag: 'اختياراتك', menu: 'القائمة', close: 'اقفل', lang: 'English',
  by: 'بتاعت الورد', from: 'من', bouquets: n => `${n} ${n >= 3 && n <= 10 ? 'بوكيهات' : 'بوكيه'}`,
  dateAsk: 'المناسبة إمتى؟', dateHint: 'اختاري اليوم ونقولك نلحق ولا لأ.', dateOk: d => `المعاد متاح. فاضل ${d} يوم.`, dateSoon: 'المعاد قريب. كلمينا على واتساب نشوف نقدر نعمل إيه.', dateFull: 'اليوم ده محجوز بالكامل. اختاري يوم تاني أو كلمينا.', datePast: 'التاريخ ده عدّى.', dateGo: 'شوفي البوكيهات', wa: 'كلمينا على واتساب', change: 'غيّري التاريخ',
  mirror: 'لاقيلي بوكيه', holdIt: 'شوفيه في إيدك', studio: 'من استوديو رانا', studioText: 'صور حقيقية من شغلها.',
  occasions: 'المناسبة إيه؟', picks: 'مختارات', seeAll: 'شوفي الكل', tones: 'اختاري على لون الفستان', tonesText: 'دوسي على اللون ونوريكي البوكيهات اللي فيه.',
  how: 'الحجز بيمشي إزاي', steps: [['اختاري البوكيه والتاريخ', 'بنقولك على طول المعاد متاح ولا لأ.'], ['ابعتي الديبوزيت', '{deposit}٪ من تمن البوكيه بتحجز المعاد وبنبدأ الشغل.'], ['استلمي وادفعي الباقي', 'توصيل لأي محافظة، أو استلام مننا.']], example: 'مثال', exampleLine: (p, d, r) => `بوكيه بـ ${p}: ديبوزيت ${d}، والباقي ${r} عند الاستلام.`,
  faq: 'أسئلة بتتسأل كتير', contactTitle: 'مش لاقية اللي في دماغك؟', contactText: 'ابعتيلنا صورة الفستان أو الألوان اللي عاجباكي على واتساب ونساعدك تختاري.',
  occasion: 'المناسبة', tone: 'اللون', style: 'الشكل', sort: 'الترتيب', sorts: { pick: 'ترتيبنا', low: 'الأرخص الأول', high: 'الأغلى الأول' }, clear: 'امسحي الاختيارات', none: 'مفيش بوكيه بالاختيارات دي مع بعض.', filter: 'اختاري', show: n => `وريني ${n}`,
  code: 'كود', photo: 'على أبيض', real: 'على الطبيعة', flowers: 'الورد', kind: 'الشكل', material: 'الخامة', made: 'التنفيذ', madeText: 'هاند ميد بالطلب، قبل المعاد بـ {days} أيام على الأقل', depositNow: 'ديبوزيت دلوقتي', restLater: 'عند الاستلام', note: 'ملاحظة على البوكيه', notePh: 'مثلاً: الشريطة تبقى أوف وايت', reserve: 'احجزي البوكيه', ask: 'اسألي عنه على واتساب', askText: (n, c) => `أهلاً، عايزة أسأل عن بوكيه ${n} كود ${c}`, more: 'بوكيهات من نفس المناسبة', added: 'اتضاف لاختياراتك', shape: 'لأنه شغل يدوي، ممكن يبقى فيه فرق بسيط عن الصورة.',
  empty: 'لسه ما اخترتيش بوكيه.', remove: 'شيلي', subtotal: 'تمن البوكيهات', deposit: 'الديبوزيت', rest: 'الباقي عند الاستلام', total: 'الإجمالي', delivery: 'التوصيل', free: 'مجاني', tbd: 'بنأكده على واتساب', plusDelivery: '+ التوصيل', checkout: 'كملي الحجز', keep: 'كملي اختيار', discount: 'الخصم',
  coTitle: 'احجزي معادك', coWhen: 'المناسبة', coDate: 'تاريخ المناسبة', coType: 'نوع المناسبة', coHow: 'الاستلام', deliver: 'توصيل', pickup: 'استلام منكم', pickupText: 'هنبعتلك المكان والمعاد على واتساب بعد تأكيد الحجز.', gov: 'المحافظة', govPick: 'اختاري المحافظة', address: 'العنوان بالتفصيل', you: 'بياناتك', name: 'الاسم', phone: 'موبايل عليه واتساب', email: 'الإيميل (اختياري)', card: 'كلام على الكارت (اختياري)', notes: 'أي ملاحظات (اختياري)', payBy: 'هتدفعي الديبوزيت بإيه؟', pays: { instapay: 'إنستاباي', wallet: 'محفظة موبايل', card: 'كارت بنكي' }, payNote: 'مش هتدفعي حاجة دلوقتي. بعد تأكيد الحجز هتلاقي بيانات التحويل.', promo: 'كود خصم', apply: 'طبّقي', place: 'أكدي الحجز', placing: 'لحظة واحدة', agree: 'بتأكيد الحجز إنتي موافقة على', terms: 'شروط الحجز', required: 'املي البيانات دي',
  doneTitle: n => `تمام يا ${n}، الأوردر اتسجل.`, doneText: 'فاضل الديبوزيت عشان نحجز المعاد ونبدأ الشغل.', orderNo: 'رقم الأوردر', payTo: 'حوّلي الديبوزيت على', payAsk: 'هنبعتلك بيانات التحويل على واتساب.', copy: 'انسخي', copied: 'اتنسخ', sendProof: 'ابعتي صورة التحويل على واتساب', proofText: (id, d) => `أهلاً، ده تحويل ديبوزيت أوردر ${id} بمبلغ ${d}`, askPay: id => `أهلاً، عايزة أدفع ديبوزيت أوردر ${id}`, paid: 'اتدفع', left: 'الباقي', keepLink: 'احتفظي بالصفحة دي، بتتحدث أول بأول.', cardGo: 'ادفعي الديبوزيت بالكارت',
  trTitle: 'أوردرك وصل لفين؟', trText: 'اكتبي رقم الأوردر والموبايل اللي حجزتي بيه.', trGo: 'وريني الأوردر',
  notFound: 'الصفحة دي مش موجودة', home: 'الصفحة الرئيسية', loading: 'ثواني', down: 'المتجر مش بيفتح دلوقتي. جربي تاني كمان شوية أو كلمينا على واتساب.', retry: 'جربي تاني',
  footAbout: 'بوكيهات هاند ميد للفرح والخطوبة وقراية الفاتحة وكتب الكتاب. توصيل لكل محافظات مصر.', shop: 'البوكيهات', help: 'مساعدة', reach: 'كلمينا', gulf: 'بنرد على واتساب',
};
const en = {
  all: 'All bouquets', track: 'Track your order', search: 'Search', bag: 'Your picks', menu: 'Menu', close: 'Close', lang: 'عربي',
  by: 'The flower lady', from: 'From', bouquets: n => `${n} bouquet${n === 1 ? '' : 's'}`,
  dateAsk: 'When is the day?', dateHint: 'Pick the date and we tell you if we can make it.', dateOk: d => `The date is open. ${d} days to go.`, dateSoon: 'That is close. Message us on WhatsApp and we will see what we can do.', dateFull: 'That day is fully booked. Pick another or message us.', datePast: 'That date has passed.', dateGo: 'See the bouquets', wa: 'Message us on WhatsApp', change: 'Change the date',
  mirror: 'Find my bouquet', holdIt: 'See it in your hands', studio: 'From Rana’s studio', studioText: 'Real photos of her work.',
  occasions: 'What is the occasion?', picks: 'Our picks', seeAll: 'See all', tones: 'Match it to the dress', tonesText: 'Tap a colour to see the bouquets that carry it.',
  how: 'How booking works', steps: [['Choose the bouquet and the date', 'You see at once if the date is open.'], ['Send the deposit', '{deposit}% of the bouquet price holds your date and starts the work.'], ['Receive it and pay the rest', 'Delivered to any governorate, or picked up from us.']], example: 'Example', exampleLine: (p, d, r) => `A bouquet at ${p}: ${d} deposit, and ${r} when you receive it.`,
  faq: 'Questions we get a lot', contactTitle: 'Have something else in mind?', contactText: 'Send us a photo of the dress or the colours you like on WhatsApp and we help you choose.',
  occasion: 'Occasion', tone: 'Colour', style: 'Shape', sort: 'Sort', sorts: { pick: 'Our order', low: 'Lowest price', high: 'Highest price' }, clear: 'Clear choices', none: 'No bouquet has all of these together.', filter: 'Filter', show: n => `Show ${n}`,
  code: 'Code', photo: 'On white', real: 'In real light', flowers: 'Flowers', kind: 'Shape', material: 'Made of', made: 'Making', madeText: 'Handmade to order, at least {days} days before the date', depositNow: 'Deposit now', restLater: 'On receipt', note: 'Note for this bouquet', notePh: 'For example: ivory ribbon', reserve: 'Reserve this bouquet', ask: 'Ask about it on WhatsApp', askText: (n, c) => `Hello, I would like to ask about ${n}, code ${c}`, more: 'More for the same occasion', added: 'Added to your picks', shape: 'It is made by hand, so it can differ slightly from the photo.',
  empty: 'You have not picked a bouquet yet.', remove: 'Remove', subtotal: 'Bouquets', deposit: 'Deposit', rest: 'Rest on receipt', total: 'Total', delivery: 'Delivery', free: 'Free', tbd: 'Confirmed on WhatsApp', plusDelivery: '+ delivery', checkout: 'Continue to booking', keep: 'Keep choosing', discount: 'Discount',
  coTitle: 'Reserve your date', coWhen: 'The occasion', coDate: 'Date of the occasion', coType: 'Occasion', coHow: 'Receiving it', deliver: 'Delivery', pickup: 'Pick up from us', pickupText: 'We send the place and time on WhatsApp once the booking is confirmed.', gov: 'Governorate', govPick: 'Choose a governorate', address: 'Full address', you: 'Your details', name: 'Name', phone: 'Mobile with WhatsApp', email: 'Email (optional)', card: 'Words on the card (optional)', notes: 'Notes (optional)', payBy: 'How will you pay the deposit?', pays: { instapay: 'InstaPay', wallet: 'Mobile wallet', card: 'Bank card' }, payNote: 'You pay nothing now. The transfer details appear after you confirm.', promo: 'Promo code', apply: 'Apply', place: 'Confirm booking', placing: 'One moment', agree: 'By confirming you agree to the', terms: 'booking terms', required: 'Please fill this in',
  doneTitle: n => `Thank you ${n}, your order is in.`, doneText: 'The deposit is all that is left to hold the date and start the work.', orderNo: 'Order number', payTo: 'Send the deposit to', payAsk: 'We send you the transfer details on WhatsApp.', copy: 'Copy', copied: 'Copied', sendProof: 'Send the transfer photo on WhatsApp', proofText: (id, d) => `Hello, this is the deposit transfer for order ${id}, ${d}`, askPay: id => `Hello, I would like to pay the deposit for order ${id}`, paid: 'Paid', left: 'Left to pay', keepLink: 'Keep this page, it updates as we work.', cardGo: 'Pay the deposit by card',
  trTitle: 'Where is my order?', trText: 'Type the order number and the mobile you booked with.', trGo: 'Show my order',
  notFound: 'This page does not exist', home: 'Home', loading: 'One moment', down: 'The shop is not opening right now. Try again in a while, or message us on WhatsApp.', retry: 'Try again',
  footAbout: 'Handmade bouquets for weddings, engagements, Fatiha and Katb Ketab. Delivered across Egypt.', shop: 'Bouquets', help: 'Help', reach: 'Reach us', gulf: 'We reply on WhatsApp',
};
export const T = { ar, en };

// Messages from the server, in Arabic.
export const SERVER_AR = {
  'Please describe the day or add a photo of the dress.': 'احكي عن اليوم أو ضيفي صورة الفستان.', 'We could not read the photo right now. Describe the dress in words and try again.': 'مقدرناش نقرا الصورة دلوقتي. اوصفي الفستان بالكلام وجربي تاني.',
  'Please add the name.': 'اكتبي الاسم.', 'Please enter an Egyptian mobile number, like 010 1234 5678.': 'اكتبي رقم موبايل مصري صحيح، زي 01012345678.', 'Please check the email address.': 'راجعي الإيميل.', 'Please add the governorate and the address.': 'اختاري المحافظة واكتبي العنوان بالتفصيل.',
  'Please choose the date of the occasion.': 'اختاري تاريخ المناسبة.', 'This date has passed.': 'التاريخ ده عدّى.', 'Please check the date of the occasion.': 'راجعي تاريخ المناسبة.', 'This date is too close to book online. Message us on WhatsApp and we will see what we can do.': ar.dateSoon, 'This date is fully booked. Choose another date or message us on WhatsApp.': ar.dateFull,
  'One of the items is no longer available. Please refresh your bag.': 'فيه بوكيه مبقاش متاح. شيليه وجربي تاني.', 'This code is not valid.': 'الكود مش صحيح.', 'This code has ended.': 'الكود ده خلص.', 'This code is not active yet.': 'الكود ده لسه ما بدأش.', 'This code has been fully used.': 'الكود ده اتستخدم بالكامل.', 'Please type a code.': 'اكتبي الكود.',
  'Too many orders in a short time. Please message us on WhatsApp and we will help.': 'اتبعت طلبات كتير في وقت قصير. كلمينا على واتساب ونساعدك.', 'Too many tries. Please wait a few minutes.': 'محاولات كتير. استني شوية وجربي تاني.', 'No order with this number and mobile.': 'مفيش أوردر بالرقم والموبايل دول.', 'Order not found': 'الأوردر مش موجود.',
  'No internet connection. Try again when the connection is back.': 'مفيش إنترنت. جربي تاني لما النت يرجع.', 'Card payment is not connected yet. We will contact you to arrange the deposit.': 'الدفع بالكارت لسه مش شغال. هنكلمك نتفق على الديبوزيت.', 'The card page could not open. Your order is saved and we will contact you to arrange the deposit.': 'صفحة الكارت مفتحتش. الأوردر متسجل وهنكلمك على الديبوزيت.',
};
