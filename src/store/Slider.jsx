// The files and the words of a wide picture.
import { asset } from '../lib/api.js';

const own = src => /^\/images\/brand\/slide-[a-z]+\.webp$/.test(src || '');
export const slidePics = s => (own(s.image) ? { tall: s.image.replace('.webp', '.m.webp'), set: `${s.image.replace('.webp', '.w1080.webp')} 1080w, ${s.image} 1800w`, src: s.image } : { tall: asset(s.tall || s.image), set: undefined, src: asset(s.image) });

const ALT = {
  wedding: ['Bride and groom with a white bridal bouquet', 'عروسة وعريس ومعاهم بوكيه فرح أبيض'],
  engagement: ['Engaged couple with a bouquet of roses', 'عروسة وعريس في خطوبتهم ومعاهم بوكيه ورد'],
  garden: ['Bride leaning to the groom on the grass, white lily bouquet behind her', 'عروسة وعريس على النجيلة وبوكيه ليلي أبيض'],
  katb: ['Bride in a white veil next to the groom', 'عروسة بطرحة بيضا جنب العريس'],
  roses: ['Bride and groom with dark red roses', 'عروسة وعريس وورد أحمر غامق'],
  fatiha: ['White rose bouquet in a white wrap for the Fatiha', 'بوكيه ورد أبيض بلفة بيضا لقراية الفاتحة'],
};
export const altOf = (s, lang) => (own(s.image) ? ALT[/slide-([a-z]+)/.exec(s.image)[1]]?.[lang === 'ar' ? 1 : 0] : '') || (lang === 'ar' ? s.titleAr || s.title : s.title) || '';
