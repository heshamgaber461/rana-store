// Every bouquet stands in a room: a colour that makes its flowers and its wrap stand out.
import { canHold } from './cut.js';
const ROOMS = {
  rose: ['#e8a3ad', '#2a0d15', '#f6d9dd', '#f4cbd1'], wine: ['#6d1b33', '#ffffff', '#ecd5db', '#8f3552'], sea: ['#1f6672', '#ffffff', '#cfe3e6', '#3f8d99'], plum: ['#47284f', '#ffffff', '#ded3e2', '#6b4375'],
  clay: ['#b4543a', '#ffffff', '#f2d8cf', '#cd7a60'], sky: ['#a9cbe0', '#0f2431', '#dceaf3', '#cfe4f0'], navy: ['#22335c', '#ffffff', '#d3dae9', '#40558a'],
};
const BY = { red: ['sky', 'rose'], burgundy: ['rose'], pink: ['wine', 'sky'], purple: ['plum'], blue: ['clay'], rust: ['sea'], peach: ['sea'], gold: ['wine'], silver: ['navy', 'plum'], white: ['sea', 'rose', 'navy', 'clay'], offwhite: ['sea', 'wine', 'plum', 'clay'] };
const OWN = { 'F-01': 'rose', 'F-02': 'rose', 'F-06': 'rose', 'W-01': 'sea', 'K-08': 'wine', 'E-10': 'plum', 'W-07': 'wine', 'K-12': 'clay', 'E-05': 'sky', 'E-06': 'navy' };
export function roomOf(p) {
  const l = BY[p?.tones?.[0]] || ['wine'], k = Number(String(p?.sku || '').replace(/\D/g, '')) || 0;
  const [bg, on, tint, word] = ROOMS[OWN[p?.sku] || l[k % l.length]];
  return { bg, on, tint, word };
}
export const roomVars = r => ({ '--room': r.bg, '--on': r.on, '--tint': r.tint, '--word': r.word, '--mono': r.on === '#ffffff' ? 'brightness(0) invert(1)' : 'brightness(0)' });
export const stagePic = p => (canHold(p) ? `/images/stage/${p.sku.toLowerCase()}.webp` : p?.colors[0].images[0]);
// One short word for the colour, set very large behind the bouquet.
const WORD = { white: ['White', 'أبيض'], offwhite: ['White', 'أبيض'], pink: ['Pink', 'بينك'], red: ['Red', 'أحمر'], burgundy: ['Burgundy', 'نبيتي'], purple: ['Purple', 'موف'], blue: ['Navy', 'كحلي'], peach: ['Peach', 'خوخي'], rust: ['Copper', 'نحاسي'], gold: ['Gold', 'دهبي'], silver: ['Crystal', 'كريستال'] };
export const wordOf = (p, lang, tone = p?.tones?.[0]) => (WORD[tone] || ['Rana', 'رانا'])[lang === 'ar' ? 1 : 0];
// Wide bouquets that can stand in the bride photo without showing the one behind them.
export const WIDE = ['F-08', 'E-12', 'K-03', 'E-04', 'E-08', 'F-12', 'E-02', 'F-10'];
const HERO = [['F-02', 'red'], ['W-01', 'offwhite'], ['E-10', 'purple'], ['E-01', 'blue'], ['K-08', 'gold'], ['E-06', 'rust'], ['K-05', 'silver'], ['E-05', 'pink']];
export function heroes(products) {
  const l = HERO.map(([sku, tone]) => { const p = products.find(x => x.sku === sku); return p && { p, tone }; }).filter(Boolean);
  return l.length ? l : products.slice(0, 6).map(p => ({ p, tone: p.tones?.[0] }));
}
