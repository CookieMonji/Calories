// Everything that can be worked out without a screen. Tested in test/core.test.mjs.
// n = [kcal, protein, carbs, fat] per 100 g, everywhere.
import { fistOf } from './fists.js';

export const pad = (x) => String(x).padStart(2, '0');
export const num = (x) => Math.round(x).toLocaleString('en-US').replace(/,/g, '\u00a0'); // 2 250, with a space that never breaks
export const clock = (t) => `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; // the phone's own date, not UTC
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---- sums. Calories are rounded per meal, so the rows on the screen always add up to the big number
export const calc = (items) => items.reduce((s, { n, g }) => s.map((v, i) => v + n[i] * g / 100), [0, 0, 0, 0]);
export const total = (meals) => meals.reduce((s, m) => calc(m.items).map((v, i) => s[i] + (i ? v : Math.round(v))), [0, 0, 0, 0]);
// 30% of the calories from fat, the rest after protein from carbs
export const targets = (kcal, protein) => { const f = Math.round(kcal * 0.3 / 9); return [kcal, protein, Math.max(0, Math.round((kcal - protein * 4 - f * 9) / 4)), f]; };

// ---- what people type
export const parseCount = (s) => { const v = (String(s).replace(',', '.').match(/^\d{0,2}(\.\d{0,2})?/) || [''])[0]; return { text: v, value: +v > 0 ? +v : null }; };
export const parseGrams = (s) => { const v = String(s).replace(/\D/g, '').slice(0, 4); return { text: v, value: +v > 0 ? +v : null }; };
export const parseTime = (s) => { const d = String(s).replace(/\D/g, '').slice(0, 4), long = d.length > 2, h = +(long ? d.slice(0, -2) : d), m = long ? +d.slice(-2) : 0;
  return { text: long ? `${d.slice(0, -2)}:${d.slice(-2)}` : d, value: d && h < 24 && m < 60 ? h * 60 + m : null }; };
export const parseDecimal = (s) => { const v = String(s).replace(',', '.').replace(/[^\d.]/g, '').replace(/(\..*)\./, '$1').slice(0, 5), x = parseFloat(v); return { text: v, value: Number.isFinite(x) ? x : null }; };

// ---- three ways to say how much: [label, grams for 1, true = a guess]
export const unitsOf = (food) => { const fist = fistOf(food.name); return fist ? [['Grams', 1], food.pack || ['Spoons', 15, true], ['Fist size', fist, true]] : [['Grams', 1], ['Teaspoons', 5, true], ['Tablespoons', 14, true]]; };
// ---- recipes. A recipe is a food with items, and its numbers per 100 g come from them
// weight: what the pot weighs after cooking, null when it was not weighed
export const potWeight = (r) => r.weight || r.items.reduce((s, x) => s + x.g, 0);
export const perPot = (r) => { const w = potWeight(r); return w ? calc(r.items).map((v) => +(v * 100 / w).toFixed(3)) : [0, 0, 0, 0]; };
// more than fits in 100 g of anything: the typed weight cannot be right
export const tooLight = (r) => { const [k, p, c, f] = perPot(r); return k > 902 || p + c + f > 102; };

// ---- days, as '2026-12-27'. A week runs Monday to Sunday
export const toDate = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
export const moveDay = (key, by) => { const x = toDate(key); x.setDate(x.getDate() + by); return dayKey(x); };
export const weekOf = (key) => { const first = moveDay(key, -((toDate(key).getDay() + 6) % 7)); return Array.from({ length: 7 }, (_, i) => moveDay(first, i)); };
export const weekText = (keys) => { const [a, b] = [toDate(keys[0]), toDate(keys[6])], month = (x) => x.toLocaleDateString('en-GB', { month: 'long' }); return `${a.getDate()}${a.getMonth() === b.getMonth() ? '' : ` ${month(a)}`} to ${b.getDate()} ${month(b)}`; };

// last time's amount, else a quarter of the pot, a small pack or a portion, else 100 g
export const usual = (food) => food.g || (food.items && clamp(Math.round(potWeight(food) / 4), 1, 9999)) || (food.pack && food.id?.startsWith('mv:') !== true && food.pack[1] <= 400 ? food.pack[1] : 100);

// ---- barcodes
export const checks = (c) => /^(\d{8}|\d{12,13})$/.test(c) && [...c.padStart(13, '0')].reduce((s, x, i) => s + x * (i % 2 ? 3 : 1), 0) % 10 === 0;
export const code13 = (c) => (c.length === 12 ? `0${c}` : c); // a 12-digit American code is a 13-digit one that starts with 0
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const inv = (s) => s.replace(/./g, (x) => 1 - x);
export const bars = (c) => (c.length === 8
  ? `101${[...c.slice(0, 4)].map((x) => L[x]).join('')}01010${[...c.slice(4)].map((x) => inv(L[x])).join('')}101`
  : `101${[...c.slice(1, 7)].map((x, i) => (PAR[c[0]][i] === 'L' ? L[x] : [...inv(L[x])].reverse().join(''))).join('')}01010${[...c.slice(7)].map((x) => inv(L[x])).join('')}101`);

// ---- the numbers on a label, in the order they are printed: [kcal, fat, carbs, protein]
const made = ([, f, c, p]) => f * 9 + c * 4 + p * 4;
export const fits = (v) => Math.abs(made(v) - v[0]) <= Math.max(15, v[0] * 0.15);
const moved = (v, i) => [0.1, 10].map((k) => +(v[i] * k).toFixed(2)).find((x) => (i ? x <= 100 : x <= 900) && fits(v.map((y, j) => (j === i ? x : y))));
export const doubt = (v) => { if (v.includes(null) || fits(v)) return null; const i = [1, 2, 3, 0].find((j) => moved(v, j) !== undefined); return i === undefined ? [0, `The rest makes ${num(made(v))} kcal`] : [i, `Is it ${moved(v, i)}?`]; };

// ---- answers from the food lists. Both give { name, n, pack }; n is null when the numbers are missing or impossible
const r1 = (x) => Math.round(x * 10) / 10;
const isNum = (x) => (typeof x === 'number' || (typeof x === 'string' && x.trim() !== '')) && Number.isFinite(+x) && +x >= 0;
const good = (n) => (n.every(isNum) && +n[0] <= 900 && +n[1] + +n[2] + +n[3] <= 101 ? [Math.round(+n[0]), ...n.slice(1).map((x) => r1(+x))] : null);
const GRAMS = { g: 1, hg: 100, kg: 1000, ml: 1, cl: 10, dl: 100, l: 1000 }; // drinks: 1 ml counts as 1 g
const packOf = (w, unit) => { const g = Math.round(+w * (GRAMS[String(unit).toLowerCase()] || 0)); return g >= 5 && g <= 9999 ? ['Packs', g] : null; };

export function fromOff(p) {
  const u = p.nutriments || {}, kj = u['energy-kj_100g'] ?? u.energy_100g, kcal = isNum(u['energy-kcal_100g']) ? u['energy-kcal_100g'] : isNum(kj) ? kj / 4.184 : undefined;
  const name = [p.product_name_nb, p.product_name_no, p.product_name].find((x) => x?.trim())?.trim() || '', brand = (Array.isArray(p.brands) ? p.brands[0]?.replace(/^\w\w:/, '') : p.brands?.split(',')[0])?.trim() || '';
  const q = /(\d+(?:[.,]\d+)?)\s*(kg|hg|g|ml|cl|dl|l)\b/i.exec(p.quantity || '');
  return { name, brand, n: good([kcal, u.proteins_100g, u.carbohydrates_100g, u.fat_100g]), pack: p.product_quantity ? packOf(p.product_quantity, 'g') : q ? packOf(q[1].replace(',', '.'), q[2]) : null };
}
const kassalNumbers = (list) => { const v = (c) => list?.find((x) => x.code === c)?.amount, kj = v('energi_kj'); return good([v('energi_kcal') ?? (isNum(kj) ? kj / 4.184 : undefined), v('protein'), v('karbohydrater'), v('fett_totalt')]); };
// one product from the search
export const fromKassal = (p) => ({ name: p.name?.trim() || '', brand: p.brand || '', n: kassalNumbers(p.nutrition), pack: packOf(p.weight, p.weight_unit) });
// a barcode gives one row per shop, with the numbers beside them
export const fromKassalEan = (d) => { const p = d.products?.find((x) => x.name) || {}, w = d.products?.find((x) => packOf(x.weight, x.weight_unit)); return { name: p.name?.trim() || '', brand: p.brand || '', n: kassalNumbers(d.nutrition), pack: w ? packOf(w.weight, w.weight_unit) : null }; };

// ---- search. Every word has to be in the Norwegian or English name; å, ø and æ can be typed as a, o and e
export const fold = (s) => s.toLowerCase().replace(/[åäàáâ]/g, 'a').replace(/[øöòóô]/g, 'o').replace(/[æéèêë]/g, 'e').replace(/[üùúû]/g, 'u'); // letter for letter, so places in the text stay the same
// 0 the name starts with the whole word, 1 whole word before the first comma, 2 name starts with it, 3 start of another word, 4 inside a word, 9 not there
const letter = (x) => x !== undefined && /[a-z0-9]/.test(x);
const spot = (t, w) => { let best = 9; const comma = t.indexOf(','); for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + 1)) { const start = !letter(t[i - 1]), whole = start && !letter(t[i + w.length]); best = Math.min(best, whole && i === 0 ? 0 : whole && (comma < 0 || i < comma) ? 1 : i === 0 ? 2 : start ? 3 : 4); } return best; };
export function find(foods, q, max = 25) {
  const words = fold(q).split(/[\s,]+/).filter(Boolean); if (!words.length) return [];
  const hits = [];
  for (const f of foods) { f.key ??= [fold(f.name), fold(f.en || ''), fold(f.words || '')];
    let score = f.low ? 6 : 0; for (const w of words) { const s = Math.min(spot(f.key[0], w), spot(f.key[1], w), spot(f.key[2], w) + 2); if (s >= 9) { score = -1; break; } score += s; }
    if (score >= 0) hits.push([score, f]); }
  return hits.sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length || a[1].name.localeCompare(b[1].name, 'nb')).slice(0, max).map((h) => h[1]);
}
export const marked = (name, q) => { const t = fold(name), at = fold(q).split(/[\s,]+/).filter(Boolean).map((w) => [t.indexOf(w), w.length]).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0]); let out = '', end = 0;
  for (const [i, len] of at) { if (i < end) continue; out += `${esc(name.slice(end, i))}<mark>${esc(name.slice(i, i + len))}</mark>`; end = i + len; } return out + esc(name.slice(end)); };
