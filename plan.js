// Weight, the calorie target that follows it, and joining two copies of the data. No screen here. Tested in test/plan.test.mjs.
import { clamp, dayKey, moveDay, toDate, calc, find, fold } from './core.js';

const KCAL_KG = 7700; // what a kilo of body weight holds, roughly
// ---- the first guess, before there is anything to learn from: Mifflin-St Jeor times how much you move
export const MOVE = [['Low', 1.4], ['Normal', 1.6], ['High', 1.8]];
export const bodyDone = (b) => !!(b?.cm && b.born && b.sex && b.move);
export const formula = (b, kg, year) => (10 * kg + 6.25 * b.cm - 5 * (year - b.born) + (b.sex === 'm' ? 5 : -161)) * b.move;
export const firstProtein = (kg) => Math.round(kg * 2 / 5) * 5; // 2 g per kg

// the last weigh-in of each day. { '2026-12-27': 78.4 }
export const byDay = (weights) => { const out = {}; for (const w of [...weights].sort((a, b) => a.t - b.t)) out[dayKey(new Date(w.t))] = w.kg; return out; };
const daysFrom = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const daysBetween = daysFrom;

// ---- the trend. A Kalman filter with two unknowns, the true weight and what the body burns in a day, that walks through every day since the first
// weigh-in. The scale is noisy (water, food), so one heavy morning moves it little. A day without food logged, or with less than half
// of what is burnt, says nothing about the food; it only makes the filter less sure.
// eaten: { day: kcal }, finished days only. first: the formula's answer
export function follow(kgs, eaten, first, until) {
  const days = Object.keys(kgs).sort(), out = []; if (!days.length) return out;
  let w = kgs[days[0]], e = first, usual = first, a = 0.6 ** 2, b = 0, c = 300 ** 2; // a, b, c: how unsure about w, both, e
  for (let d = days[0]; d <= until; d = moveDay(d, 1)) {
    if (d !== days[0]) { const y = eaten[moveDay(d, -1)], full = y !== undefined && y >= e * 0.5; if (full) usual += (y - usual) * 0.1;
      w += ((full ? y : usual) - e) / KCAL_KG; a += -2 * b / KCAL_KG + c / KCAL_KG ** 2 + 0.07 ** 2 + ((full ? 100 : 700) / KCAL_KG) ** 2; b -= c / KCAL_KG; c += 12 ** 2; }
    if (kgs[d] !== undefined) { const gap = kgs[d] - w, s = a + (0.6 + Math.max(0, Math.abs(gap) - 1.5)) ** 2, k = a / s, q = b / s; w += k * gap; e += q * gap; c -= q * b; b -= k * b; a -= k * a; }
    e = clamp(e, 1000, 6000); out.push({ d, kg: w, burns: e, sure: Math.sqrt(c) });
  }
  return out;
}

// ---- the target
export const PACE = [['Slow', 0.2], ['Normal', 0.5], ['Fast', 1]];
export const FLOOR = { m: 1500, f: 1200 };
export const targetFor = (burns, kg, goalKg, pace, sex) => Math.round(Math.max(Math.min(burns, FLOOR[sex] ?? 1200), kg > goalKg ? burns - pace * KCAL_KG / 7 : burns) / 10) * 10;
export const goalDay = (kg, goalKg, burns, kcal, from) => { const perDay = (burns - kcal) / KCAL_KG; if (kg <= goalKg) return 'there'; const n = perDay > 0.005 ? Math.ceil((kg - goalKg) / perDay) : Infinity; return n > 365 * 5 ? null : moveDay(from, n); };
// goals: [{ d: from this day, kcal, protein }]. The one that counted on a day; days before the first use the first
export const goalAt = (goals, d) => { let g = null; for (const x of goals) if (x.d <= d && (!g || x.d >= g.d)) g = x; return g ?? goals.reduce((s, x) => (!s || x.d < s.d ? x : s), null); };
export const monday = (d) => moveDay(d, -((toDate(d).getDay() + 6) % 7));

// kg a week over a period: a straight line through the trend, so both ends count
export const slope = (pts) => { const n = pts.length; if (n < 2) return null; const mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n, v = pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0); return v ? pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / v * 7 : null; };

// ---- two copies of the data become one. Every item knows when it last changed (_u), everything removed leaves a note (gone), the newest wins.
// This is how LOCKED does it too, and its weights have the same shape: { t: milliseconds, kg, _u }
export const LISTS = { log: 'id', weights: 't', goals: 'd' }, VALUES = ['goalKg', 'pace', 'auto', 'body', 'autoDay'];
const bare = ({ _u, ...x }) => JSON.stringify(x), rows = (db) => [...Object.entries(LISTS).flatMap(([l, k]) => (db[l] || []).map((x) => [`${l}:${x[k]}`, x])), ...Object.values(db.foods || {}).map((x) => [`foods:${x.id}`, x])];
export const picture = (db) => ({ rows: new Map(rows(db).map(([k, x]) => [k, bare(x)])), values: Object.fromEntries(VALUES.map((v) => [v, JSON.stringify(db[v] ?? null)])) });
// marks what changed since the last picture. Gives the new picture, or null when nothing did
export function stamp(old, db, now) {
  const next = picture(db); let some = false; db.gone ??= {}; db.when ??= {};
  for (const [k, x] of rows(db)) if (old.rows.get(k) !== next.rows.get(k)) { x._u = now; delete db.gone[k]; some = true; }
  for (const k of old.rows.keys()) if (!next.rows.has(k)) { db.gone[k] = now; some = true; }
  for (const v of VALUES) if (old.values[v] !== next.values[v]) { db.when[v] = now; some = true; }
  return some ? next : null;
}
const newest = (a = {}, b = {}) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = Math.max(o[k] ?? 0, v); return o; };
const joinList = (a = [], b = [], key, gone, name) => { const m = new Map(); for (const x of [...a, ...b]) { const had = m.get(x[key]); if (!had || (x._u ?? 0) > (had._u ?? 0)) m.set(x[key], x); } return [...m.values()].filter((x) => !(gone[`${name}:${x[key]}`] >= (x._u ?? 0))); };
export function join(a, b) {
  const gone = newest(a.gone, b.gone), out = { ...a, gone, when: newest(a.when, b.when) };
  for (const [l, k] of Object.entries(LISTS)) out[l] = joinList(a[l], b[l], k, gone, l);
  out.foods = Object.fromEntries(joinList(Object.values(a.foods || {}), Object.values(b.foods || {}), 'id', gone, 'foods').map((f) => [f.id, f]));
  for (const v of VALUES) if ((b.when?.[v] ?? 0) > (a.when?.[v] ?? 0) && v in b) out[v] = b[v];
  return out;
}
// what goes to GitHub: never a key, never a half-made recipe
export const parcel = (db) => ({ app: 'calories', v: 2, ...Object.fromEntries(['log', 'weights', 'goals', 'foods', 'gone', 'when', ...VALUES].map((k) => [k, db[k]])) });
export const stable = (v) => (Array.isArray(v) ? `[${v.map(stable).join()}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join()}}` : JSON.stringify(v ?? null));

// LOCKED's file: only its weights and their removal notes are touched, everything else goes back exactly as it came
const weightNotes = (o = {}, from, to) => Object.fromEntries(Object.entries(o).filter(([k]) => k.startsWith(`${from}:`)).map(([k, v]) => [`${to}:${k.slice(from.length + 1)}`, v]));
export function joinLocked(db, file) {
  const theirs = (file.bodyweight || []).filter((x) => Number.isFinite(x?.t) && Number.isFinite(x?.kg)), gone = newest(weightNotes(db.gone, 'weights', 'weights'), weightNotes(file.deleted, 'bodyweight', 'weights'));
  const weights = joinList(theirs, db.weights, 't', gone, 'weights').sort((a, b) => a.t - b.t);
  const next = { ...file, bodyweight: weights, deleted: newest(file.deleted, weightNotes(gone, 'weights', 'bodyweight')) };
  return { weights, gone: newest(db.gone, gone), file: stable(next.bodyweight) === stable(file.bodyweight || []) && stable(next.deleted) === stable(file.deleted || {}) ? null : next };
}

// ---- Claude's answer about a photo of a meal. The question asks for one line per food: name; grams; kcal; protein; carbs; fat; sure or guess
export const QUESTION = `This is a photo of a meal I am about to log. Work out what is on the plate and how much.
Answer only with one line per food, nothing before or after, in this form:
food in Norwegian; grams as eaten; kcal per 100 g; protein per 100 g; carbs per 100 g; fat per 100 g; sure or guess
Count oil, butter, sauce and dressing as their own lines. Write cooked weight for cooked food. Use a point for decimals. Write guess when the amount or the food is hard to see. The first line is the name of the whole meal, in this form:
meal: short name in Norwegian`;
export function readAnswer(text) {
  let name = ''; const items = [];
  for (const raw of String(text).split(/\r?\n/)) { const line = raw.replace(/[*`_#>]/g, '').replace(/^\s*(?:[-•]|\d+[.)])\s+/, '').trim(), m = /^(?:meal|m[åa]ltid)\s*[:;]\s*(.+)$/i.exec(line); if (m) { name = m[1].trim().slice(0, 80); continue; }
    const p = line.split(line.includes(';') ? /\s*;\s*/ : /\s*\|\s*/).filter((x, i, l) => x || (i && i < l.length - 1)); if (p.length < 6) continue;
    const v = p.slice(1, 6).map((x) => parseFloat(x.replace(/\s/g, '').replace(',', '.').replace(/^[~≈ca.]+/i, ''))); if (v.some((x) => !Number.isFinite(x) || x < 0) || !p[0]) continue;
    const [g, k, pr, c, f] = v; if (g < 0.5 || g > 5000 || k > 902 || pr + c + f > 102) continue;
    items.push({ name: p[0][0].toUpperCase() + p[0].slice(1, 80), g: Math.max(1, Math.round(g)), n: [Math.round(k), pr, c, f].map((x) => Math.round(x * 10) / 10), guess: /guess|gjett|usikker|\?/i.test(p[6] || '') }); }
  return { name: name || items.slice(0, 3).map((x, i) => (i ? x.name[0].toLowerCase() + x.name.slice(1) : x.name)).join(', '), items };
}
// the same food in the Norwegian table or among your own, when the name fits and the calories are close. Its numbers are better than a guess
export function match(item, foods) { const q = fold(item.name).trim(), near = (f) => Math.abs(f.n[0] - item.n[0]) <= Math.max(25, item.n[0] * 0.25); return find(foods, item.name, 12).find((f) => { const t = fold(f.name); return (t === q || t.startsWith(`${q},`) || t.startsWith(`${q} `)) && near(f); }) || null; }

// ---- the text on a label. The reader often takes "g" for a 9 or a 0 ("7,4 g" becomes "749") and loses commas. So every number gets a few
// ways to be read, each with a price, and the calories decide: fat x 9 + carbs x 4 + protein x 4 has to give what the label says.
// texts: the same photo read in one or more ways. Gives { v: [kcal, fat, carbs, protein], sure, portion }, null for what was not found
const FATTY = /mett|satur|umett/, WORDS = [/\b[ftrl]e[tl]t\b|\bfedt\b|\bfat\b|\brasva\b/, /bohyd|bohyr|kulhyd|kolhyd|hiilihyd/, /rotei|rotel/];
const plainText = (t) => String(t).split(/\r?\n/).map((l) => fold(l).replace(/[|_]/g, ' ').replace(/(^|[\s<])o(?=[.,]?\d)/g, '$10').replace(/(\d)[li!](?=\d|\s?g?\b)/g, '$11').replace(/(^|\s)[li](?=[\d.,]+\s?g?\b)/g, '$11').replace(/(\d)\s?[:/]\s?(\d)(?=\s?[g9]?\b)/g, '$1.$2').replace(/\s+/g, ' ').trim()).filter(Boolean);
const ways = (raw, unit) => { const out = new Map(), put = (x, price) => { if (x <= 100 && !(out.get(x) <= price)) out.set(x, price); }, s = raw.replace(',', '.').replace(/\.$/, ''), dot = s.includes('.');
  const commas = (d, price) => { if (d.includes('.')) return put(+d, price); if (/^0\d/.test(d)) return put(+`0.${d.slice(1)}`, price); put(+d, price); for (let i = 1; i < d.length && i < 3; i++) if (d.length - i <= 2) put(+`${d.slice(0, i)}.${d.slice(i)}`, price + 0.35); };
  commas(s, !unit && /[90]$/.test(s) && s.length > 1 ? 0.5 : dot && /\.\d\d/.test(s) ? 0.3 : 0); if (/[9068]$/.test(s) && s.length > 1 && !/\.\d$/.test(s)) commas(s.slice(0, -1).replace(/\.$/, ''), (unit ? 0.7 : 0.1) + (/[68]$/.test(s) ? 0.4 : 0)); return out; };
function numbersOf(lines) { const got = [new Map(), new Map(), new Map()];
  WORDS.forEach((w, i) => { for (let k = 0; k < lines.length; k++) { const at = lines[k].search(w); if (at < 0 || (i === 0 && FATTY.test(lines[k].slice(0, at)))) continue;
    let rest = lines[k].slice(at).replace(/^[^\s\d:]+/, '').replace(/\b(?:hvorav|herav|varav|of which|av hvilke)\b.*$/, '').replace(/\d+\s*%/g, ' ').replace(/\b100\s*(?:g|ml)\b/g, ' '); if (!/\d/.test(rest) && /^<?\s?\d/.test(lines[k + 1] || '')) rest = lines[k + 1];
    // the first number counts most. The ones after it can be the second column, or the first one was a speck
    [...rest.matchAll(/(\d{1,4}(?:[.,]\d{0,2})?)\s?(g\b)?/g)].slice(0, 3).forEach((m, j) => { for (const [x, price] of ways(m[1], !!m[2])) if (!(got[i].get(x) <= price + j * 0.6)) got[i].set(x, price + j * 0.6); }); if (got[i].size) break; } });
  return got; }
export function readLabel(texts) {
  const pages = [texts].flat().map(plainText), all = pages.map((p) => p.join('\n')).join('\n'), kcals = new Map(), sums = [new Map(), new Map(), new Map()];
  for (const p of pages) { const t = p.join('\n'), kj = [...t.matchAll(/(\d[\d ]{0,5}?)\s?k[j)i1]/g)].map((m) => +m[1].replace(/\s/g, '')).filter((x) => x > 0 && x <= 3800); let first = true;
    for (const m of t.matchAll(/(\d[\d ]{0,3}\d|\d)(?:[.,]\d)?\s?(?:k?[ck][ae]a?l|kal)/g)) { const x = +m[1].replace(/\s/g, ''); if (!(x > 0 && x <= 902)) continue; const ok = kj.some((j) => Math.abs(j / 4.184 - x) <= Math.max(2, x * 0.02)); kcals.set(x, Math.min(kcals.get(x) ?? 9, (ok ? 0 : 1.2) + (first ? 0 : 0.8))); first = false; }
    if (first) for (const j of kj.slice(0, 1)) kcals.set(Math.round(j / 4.184), 1.5);
    numbersOf(p).forEach((m, i) => { for (const [x, price] of m) { const had = sums[i].get(x) || { price: 9, seen: 0 }; sums[i].set(x, { price: Math.min(had.price, price), seen: had.seen + 1 }); } }); }
  const fibre = Math.max(0, ...pages.map((p) => { const l = p.find((x) => /fiber|fibre|kuitu/.test(x)), m = l && [...ways((/(\d{1,3}(?:[.,]\d{1,2})?)/.exec(l.replace(/^.*?(?:fiber|fibre|kuitu)/, '')) || ['', ''])[1] || '0', /\d\s?g\b/.test(l))].sort((a, b) => a[1] - b[1])[0]; return m && m[0] <= 20 ? m[0] : 0; })) * 2;
  const po = /(?:porsjon|portion|serving|annos)[^\d\n]{0,18}(\d{1,3})\s*(?:g|ml)\b/.exec(all), portion = po && +po[1] >= 5 && +po[1] !== 100 ? +po[1] : null, list = sums.map((m) => [...m].map(([x, { price, seen }]) => [x, Math.max(0, price - (seen - 1) * 0.15)]));
  const cheap = (l) => (l.length ? l.reduce((a, b) => (b[1] < a[1] ? b : a))[0] : null), fallback = [cheap([...kcals]), ...list.map(cheap)]; if (!kcals.size || list.some((l) => !l.length)) return { v: fallback, sure: false, portion };
  const fit = []; for (const [k, a] of kcals) for (const [f, b] of list[0]) for (const [c, d] of list[1]) for (const [p, e] of list[2]) { const made = f * 9 + c * 4 + p * 4, off = Math.abs(k - made) < Math.abs(k - made - fibre) ? k - made : k - made - fibre; if (f + c + p <= 101 && off >= -Math.max(2.5, k * 0.025) && off <= Math.max(3, k * 0.05)) fit.push([a + b + d + e + Math.abs(off) / Math.max(20, k) * 6, [k, f, c, p], Math.abs(off)]); }
  if (!fit.length) return { v: fallback, sure: false, portion }; fit.sort((a, b) => a[0] - b[0]);
  // saved without asking only when every number was read the same way twice, or once without any doubt, and nothing else comes close.
  // A number that was read plainly is never traded for one from another row just because that one fits the calories
  const [price, v] = fit[0], solid = v.slice(1).every((x, i) => { const h = sums[i].get(x), plain = Math.min(...[...sums[i].values()].map((y) => y.price)); if (h.price > plain + 0.36 || [...sums[i]].some(([y, o]) => o.price < 0.15 && o.seen >= h.seen && Math.abs(y - x) > Math.max(0.12, x * 0.035))) return false; return h.seen > 1 ? h.price < 0.6 : h.price < 0.15; }), off = Math.abs(v[0] - v[1] * 9 - v[2] * 4 - v[3] * 4), rival = fit.find(([, r]) => r.some((x, i) => Math.abs(x - v[i]) > Math.max(0.12, v[i] * 0.035)));
  return { v, sure: solid && price < 1.3 && (kcals.get(v[0]) ?? 9) < 1 && off <= Math.max(2.5, v[0] * 0.035) && v.slice(1).every((x) => x < 1 || Math.abs(x * 10 - Math.round(x * 10)) < 1e-6) && !(rival && rival[0] - price < 0.3), portion };
}
