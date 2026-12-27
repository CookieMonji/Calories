import { num as n, clock, dayKey, clamp, esc, calc, total, targets, parseCount, parseGrams, parseTime, parseDecimal, unitsOf, usual, checks, code13, bars as bits, doubt, fromOff, fromKassal, fromKassalEan, find, marked } from './core.js';
import { verify } from './verify.js';

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const scr = $('#screen'), nav = $('#nav'), sheet = $('#sheet'), toastEl = $('#toast');
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }, today = () => dayKey(new Date());
const newId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;

// ---- what is kept on the phone --------------------------------------------------------------------------------------------
// log: [{ id, d: '2026-12-27', t: minutes, name, items: [{ f: food id, name, g, n }] }]. Every item keeps its own numbers, so old days never change.
// foods: { id: { id, name, en, brand, n, pack, code, mine, g: last amount, at: last used } }
const KEY = 'calories', blank = () => ({ v: 1, log: [], foods: {}, kcal: null, protein: null, key: '', keyBad: false });
function load() { let raw = null; try { raw = localStorage.getItem(KEY); return raw ? { ...blank(), ...JSON.parse(raw) } : blank(); } catch { if (raw) try { localStorage.setItem(`${KEY}-unreadable-${Date.now()}`, raw); } catch { /* keep going */ } return blank(); } }
let db = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch { toast('The phone could not save this'); return false; } }
addEventListener('storage', (e) => { if (e.key === KEY) { db = load(); if (cur === 'today') render('today', false); } });
const meals = (skip) => db.log.filter((m) => m.d === today() && m.id !== skip);
const goal = () => (db.kcal && db.protein ? targets(db.kcal, db.protein) : null);
const remember = (f, x = {}) => { const { id, name, en = '', brand = '', n: nn, pack = null, code = null, mine = false } = f, old = db.foods[id] || {}; return (db.foods[id] = { id, name, en, brand, n: nn, pack, code, mine, g: old.g ?? null, at: old.at ?? 0, ...x }); };

let TABLE = []; // Matvaretabellen
const tableReady = fetch('foods.json').then((r) => r.json()).then((l) => { TABLE = l.map(([id, name, en, nn, words, pack, low]) => ({ id: `mv:${id}`, name, en, n: nn, words, pack: pack || null, low })); if (cur === 'search') hits(); }).catch(() => {});

// ---- small pieces of the screens -------------------------------------------------------------------------------------------
const P = {
  plus: 'M12 5v14M5 12h14', back: 'M15 5l-7 7 7 7', x: 'M6 6l12 12M18 6L6 18', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.2 16.2L20.5 20.5', barcode: 'M4 6v12M7.5 6v12M11 6v12M13.5 6v12M17 6v12M20 6v12',
  peak: 'M3 18.5L9.5 6.500l3.700 6.500 2.300-3 5.500 8.500zM7.300 10.600l2.200 1.500 1.900-1.900', sliders: 'M4 8h8M17 8h3M4 16h3M12 16h8M14.500 5.700a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600zM9.500 13.700a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600z',
  clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.300l2.800 1.700', q: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM9.900 9.800a2.200 2.200 0 1 1 3.100 2c-.7.3-1 .8-1 1.500M12 15.900v.1', keys: 'M3.500 6.500h17v11h-17zM7 10h.01M10.300 10h.01M13.700 10h.01M17 10h.01M8 14h8', pen: 'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3',
  off: 'M4 4l16 16M8.500 8.100A5 5 0 0 0 7.500 18H17M19.300 16.900A3.800 3.800 0 0 0 17 10.500 5.500 5.500 0 0 0 11.500 7', torch: 'M8 3.500h8v3.500l-2 3v10.500h-4V10L8 7zM8 7h8M12 13v2.500', bin: 'M5 7h14M9.500 7V4.500h5V7M7 7l.8 12.500h8.400L17 7M10.300 11v5M13.700 11v5',
  camoff: 'M4 4l16 16M9 5.400l.6-.9h4.800L16 7h2.500A1.500 1.500 0 0 1 20 8.500v8.500M17 19H5.500A1.500 1.500 0 0 1 4 17.500v-9A1.500 1.500 0 0 1 5.500 7H7M9.200 10.900a3.500 3.500 0 0 0 4.900 4.900',
};
const I = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;
// Material Symbols 'local_fire_department' (Apache 2.0)
const FLAME = '<svg class="flame" viewBox="0 0 24 24" aria-hidden="true"><path d="M19.48 12.35c-1.57-4.08-7.16-4.3-5.81-10.23.1-.44-.37-.78-.75-.55C9.29 3.71 6.68 8 8.87 13.62c.18.46-.36.89-.75.59-1.81-1.37-2-3.34-1.84-4.75.06-.52-.62-.77-.91-.34C4.69 10.16 4 11.84 4 14.37c.38 5.6 5.11 7.32 6.81 7.54 2.43.31 5.06-.14 6.95-1.87 2.08-1.93 2.84-5.01 1.72-7.69zm-9.28 5.03c1.44-.35 2.18-1.39 2.38-2.31.33-1.43-.96-2.83-.09-5.09.33 1.87 3.27 3.04 3.27 5.08.08 2.53-2.66 4.7-5.56 2.32z"/></svg>';
const MACRO = [['Protein', 'p'], ['Carbs', 'c'], ['Fat', 'f']];
const balance = (eaten) => { if (!db.kcal) return ''; const x = db.kcal - Math.round(eaten), d = n(Math.abs(x)); return `<p class="balance"><span class="sr">Target ${n(db.kcal)}, ${d} ${x < 0 ? 'over' : 'under'}</span><span aria-hidden="true">${n(db.kcal)} <i>-</i> <b class="${x < 0 ? 'over-t' : 'under-t'}">${d}</b></span></p>`; };
const barsHtml = (tot) => { const g = goal(); return `<div class="bars">${MACRO.map(([l, k], i) => `<div class="bar ${k}"><div class="l"><span>${l}</span></div><div class="v"><b>${n(tot[i + 1])}</b>${g ? ` / ${g[i + 1]}` : ''} g</div><div class="track"><i style="width:${g ? clamp(tot[i + 1] / Math.max(1, g[i + 1]) * 100, 0, 100) : 0}%"></i></div></div>`).join('')}</div>`; };
const topBar = (right = '') => `<div class="bar-top"><button class="ib" data-back aria-label="Back">${I('back')}</button><span style="display:flex">${right}</span></div>`;
const facts = (c) => { $('.facts').innerHTML = `<div><b>${n(c[0])}${FLAME}</b><span>kcal</span></div>${MACRO.map(([l, k], i) => `<div style="--k:var(--${k})"><b>${n(c[i + 1])} g</b><span>${l}</span></div>`).join('')}`; };
// a box you type in: tapping selects everything, a bad value goes back to the last good one
function typeBox(e, show, parse, on) { const put = () => (e.value = show()); put(); e.addEventListener('focus', () => e.select()); e.addEventListener('blur', put); e.addEventListener('keydown', (k) => { if (k.key === 'Enter') e.blur(); });
  e.addEventListener('input', () => { const { text, value } = parse(e.value); e.value = text; if (value !== null) on(value); }); return put; }

const S = {}, init = {};
// ---- Today -----------------------------------------------------------------------------------------------------------------
function timeline(ms) {
  const rows = [...ms, { t: nowMin(), now: true }].sort((a, b) => a.t - b.t || (a.now ? 1 : -1));
  return `<div class="line">${rows.map((m, i) => { const nx = rows[i + 1], gap = nx ? clamp(12 + (nx.t - m.t) * 0.11, 16, 44) : 0, c = m.now ? null : calc(m.items), head = `class="meal ${m.now ? 'now' : ''} ${nx ? '' : 'last'}" style="--gap:${gap}px"`;
    return m.now ? `<div ${head}><span class="time">${clock(m.t)}</span><span class="dot"></span><span class="n">Now</span></div>`
      : `<button ${head} data-meal="${esc(m.id)}"><span class="time">${clock(m.t)}</span><span class="dot"></span><span class="what"><span class="n">${esc(m.name)}</span><span class="m">${MACRO.map(([l, k], j) => `<i style="--k:var(--${k})"><span class="sr">${l} </span>${n(c[j + 1])} g</i>`).join('')}</span></span><span class="k">${n(c[0])}</span></button>`; }).join('')}</div>`;
}
let drawnDay, drawnMin;
S.today = () => { const ms = meals(), tot = total(ms); drawnDay = today(); drawnMin = nowMin();
  return `<div class="hero"><div class="layer"><div class="ridge"></div><div class="fade"></div></div><div class="top"><p class="date">${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')}</p>
    <p class="eaten"><span class="sr">${n(tot[0])} kcal eaten</span><span class="big" aria-hidden="true">${n(tot[0])}</span>${FLAME}</p>${db.kcal ? balance(tot[0]) : '<button class="set-goal" data-tab="settings">Set your target</button>'}</div>${barsHtml(tot)}</div>
    <div class="sect"><h2>Eaten today</h2></div>${ms.length ? timeline(ms) : '<p class="empty">Nothing logged yet. Tap the plus.</p>'}<div class="space"></div>`; };
const tick = () => { if (cur === 'today' && !document.hidden && !sheet.classList.contains('open') && (drawnDay !== today() || drawnMin !== nowMin())) refresh(); };
setInterval(tick, 15000);

// ---- One food: how much, and when --------------------------------------------------------------------------------------------
let pick = null; // { food, g, t: null = now, unit, edit: meal id, isNew, via }
const choose = (food, x = {}) => { pick = { food, g: usual(food), t: null, unit: 0, edit: null, isNew: false, via: '', ...x }; };
S.product = () => { const f = pick.food, own = !f.id.startsWith('mv:'), k = `${n(f.n[0])} kcal per 100 g`, sub = pick.isNew ? 'Saved' : pick.via === 'scan' ? 'Scanned just now' : f.en || f.brand; pick.units = unitsOf(f); if (!pick.units[pick.unit]) pick.unit = 0;
  return `<div class="page">${topBar(`${own ? `<button class="ib" data-pen aria-label="Change the numbers">${I('pen')}</button>` : ''}${pick.edit ? `<button class="ib" data-remove aria-label="Remove">${I('bin')}</button>` : ''}`)}
  <div class="ctr">${pick.isNew ? '<label class="type nameit"><input id="name" maxlength="80" placeholder="Name" autocomplete="off" enterkeyhint="done" aria-label="Name of the food"></label>' : `<h1>${esc(f.name)}</h1>`}<p class="sub">${sub ? `${esc(sub)}, ` : ''}${k}</p>
  <label class="type huge"><input id="g" autocomplete="off" enterkeyhint="done"><small>g</small></label><p class="about" role="status"></p></div><div class="chips">${pick.units.map(([l], i) => `<button class="chip" data-unit="${i}">${l}</button>`).join('')}</div>
  <div class="slab"><div class="facts"></div></div><label class="timerow"><span>${I('clock')}Eaten at</span><span class="type"><input id="time" inputmode="numeric" autocomplete="off" enterkeyhint="done"></span></label>
  <div class="chips"><button class="chip" data-now>Now</button><button class="chip" data-time>Time</button></div>
  <div class="foot"><div class="after"></div><button class="btn main" data-add></button></div></div>`; };
init.product = () => {
  const box = $('#g'), te = $('#time'), one = () => pick.units[pick.unit][1], sum = () => calc([{ n: pick.food.n, g: pick.g }]);
  const up = () => { const c = sum(); facts(c); $('.after').innerHTML = db.kcal ? `<span>After this</span>${balance(total(meals(pick.edit))[0] + Math.round(c[0]))}` : ''; $('[data-add]').textContent = pick.edit ? 'Save' : `Add ${n(c[0])} kcal`; $('.about').textContent = pick.unit ? `${pick.units[pick.unit][2] ? 'About ' : ''}${n(pick.g)} g` : ''; };
  const putG = typeBox(box, () => String(+(pick.g / one()).toFixed(2)), (s) => (pick.unit ? parseCount : parseGrams)(s), (v) => { pick.g = clamp(Math.round(v * one()), 1, 9999); up(); });
  const setUnit = (i) => { pick.unit = i; $$('[data-unit]').forEach((b, j) => { b.classList.toggle('on', j === i); b.ariaPressed = j === i; b.textContent = pick.units[j][0]; }); box.nextElementSibling.hidden = i > 0; box.inputMode = i ? 'decimal' : 'numeric'; box.ariaLabel = `Amount in ${pick.units[i][0].toLowerCase()}`; putG(); up(); };
  $$('[data-unit]').forEach((b, i) => (b.onclick = () => { if (i && i !== pick.unit) pick.g = pick.units[i][1]; setUnit(i); }));
  const lit = (on) => { $('[data-time]').classList.toggle('on', on); $('[data-now]').classList.toggle('on', !on); };
  const putT = typeBox(te, () => clock(pick.t ?? nowMin()), parseTime, (v) => { pick.t = v; lit(true); }); lit(pick.t !== null);
  te.addEventListener('focus', () => lit(true)); te.addEventListener('blur', () => lit(pick.t !== null)); $('[data-time]').onclick = () => te.focus(); $('[data-now]').onclick = () => { pick.t = null; putT(); lit(false); };
  const nm = $('#name'); if (nm) { nm.value = pick.food.name; nm.oninput = () => { pick.food = remember({ ...pick.food, name: nm.value.trim() }); save(); };
    // the weight of a fist follows the name
    nm.onchange = () => { const count = pick.g / one(); pick.units = unitsOf(pick.food); if (pick.unit) pick.g = Math.round(count * one()); setUnit(pick.unit); }; nm.onkeydown = (k) => { if (k.key === 'Enter') nm.blur(); }; }
  setUnit(pick.unit);
  $('[data-add]').onclick = (e) => { e.currentTarget.disabled = true; pick.edit ? change() : addFood(pick.food, pick.g, pick.t); };
  const rm = $('[data-remove]'); if (rm) rm.onclick = () => { const id = pick.edit, name = db.log.find((m) => m.id === id)?.name; commit(db.log.filter((m) => m.id !== id), `${name} removed`); };
};
const itemOf = (f, g) => ({ f: f.id, name: f.name || 'New food', g, n: f.n });
function addFood(f, g, t) { if (!f.name) f = { ...f, name: 'New food' }; remember(f, { g, at: Date.now() }); commit([...db.log, { id: newId(), d: today(), t: t ?? nowMin(), name: f.name, items: [itemOf(f, g)] }], `${f.name} added`); }
function change() { const { edit, food, g, t } = pick; remember(food, { g, at: Date.now() }); commit(db.log.map((m) => (m.id === edit ? { ...m, t: t ?? nowMin(), name: food.name || 'New food', items: [itemOf(food, g)] } : m)), 'Saved'); }
// done at once, back on Today, with Undo
function commit(log, msg) { const old = db.log, before = total(meals())[0]; db.log = log; if (!save()) { db.log = old; $$('[data-add]').forEach((b) => (b.disabled = false)); return; }
  home(() => { render('today', false); scr.scrollTop = 0; count(before); toast(msg, () => { db.log = old; save(); if (cur === 'today') refresh(); }); }); }
function count(from) { const e = $('.big'), to = total(meals())[0], t0 = performance.now(); if (from === to || matchMedia('(prefers-reduced-motion:reduce)').matches) return; const step = (t) => { const k = clamp((t - t0) / 700, 0, 1); e.textContent = n(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1 && e.isConnected) requestAnimationFrame(step); }; step(t0); }

// ---- the food lists on the internet -------------------------------------------------------------------------------------------
const WAIT = 8000, OFF_FIELDS = 'code,product_name,product_name_nb,product_name_no,brands,quantity,product_quantity,nutriments';
async function ask(url, key) { const r = await fetch(url, { signal: AbortSignal.timeout(WAIT), headers: { Accept: 'application/json', ...(key && { Authorization: `Bearer ${key}` }) } });
  if (r.status === 404) return null; if (key && (r.status === 401 || r.status === 403)) { db.keyBad = true; save(); return null; } if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }
const kassal = (path) => ask(`https://kassal.app/api/v1/${path}`, db.key), hasKey = () => db.key && !db.keyBad;
async function byCode(code) {
  const got = await Promise.allSettled([hasKey() ? kassal(`products/ean/${code}`).then((r) => r?.data && fromKassalEan(r.data)) : null, ask(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`).then((r) => r?.product && fromOff(r.product))]);
  const all = got.map((x) => x.value).filter(Boolean), full = all.find((x) => x.n), name = all.find((x) => x.name)?.name || '', pack = all.find((x) => x.pack)?.pack || null;
  if (full) return { id: `ean:${code}`, code, name: full.name || name, en: '', brand: full.brand, n: full.n, pack: full.pack || pack };
  if (got.some((x) => x.status === 'rejected')) throw new Error('no answer');
  return { name, pack, n: null };
}
async function byName(q) {
  if (hasKey()) try { const r = await kassal(`products?${new URLSearchParams({ search: q, size: 25, unique: 1, exclude_without_ean: 1 })}`); if (r) return r.data.map((p) => ({ ...fromKassal(p), code: p.ean })); } catch { /* try the other list */ }
  const r = await ask(`https://search.openfoodfacts.org/search?${new URLSearchParams({ q: `${q.replace(/[^\p{L}\p{N} ]/gu, ' ')} countries:"en:norway"`, page_size: 25, langs: 'nb,no,en', fields: OFF_FIELDS })}`); return (r?.hits || []).map((p) => ({ ...fromOff(p), code: p.code }));
}

// ---- a barcode is looked up, not found, or there is no internet ------------------------------------------------------------------
let CODE = '', known = null, turn = 0;
const barsSvg = (c) => { const b = bits(c), w = b.length, mid = w === 95 ? [44, 50] : [30, 36]; let d = ''; for (const m of b.matchAll(/1+/g)) { const x = m.index, guard = x < 3 || (x > mid[0] && x < mid[1]) || x > w - 4; d += `M${x} 0h${m[0].length}V${guard ? 100 : 94}h-${m[0].length}z`; } return `<svg viewBox="0 0 ${w} 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`; };
const codeHero = (mode) => { const c = CODE, short = c.length === 8; return `<div class="code ${mode} ${short ? 'short' : ''}" role="img" aria-label="Barcode ${c}">${barsSvg(c)}${mode === 'wait' ? `<div class="sweep">${barsSvg(c)}</div>` : ''}<p aria-hidden="true"><span>${short ? '' : c[0]}</span><span>${short ? c.slice(0, 4) : c.slice(1, 7)}</span><span>${short ? c.slice(4) : c.slice(7)}</span></p></div>`; };
const typeTile = (main) => `<div class="tiles"><button class="tile wide ${main ? 'sun' : ''}" data-type-label>${I('keys')}<span>Type the label</span></button></div>`;
S.looking = () => `<div class="page">${codeHero('wait')}${topBar()}<div class="said" role="status"><h1>Looking it up</h1></div></div>`;
S.missing = () => `<div class="page">${codeHero('lit')}${topBar()}<div class="said"><h1>${known?.name ? 'No numbers for this one' : 'Not in the food lists'}</h1><p>${known?.name ? `${esc(known.name)}<br>` : ''}Save it once, and the next scan finds it.</p></div>${typeTile(true)}<div class="foot"><button class="btn" data-search>${I('search')}Search by name</button></div></div>`;
S.offline = () => `<div class="page">${codeHero('dark')}${topBar()}<div class="said"><h1>${navigator.onLine ? 'No answer' : 'No internet'}</h1><p>This barcode is not on your phone yet.</p></div>${typeTile(false)}<div class="foot"><button class="btn main" data-retry>Try again</button></div></div>`;
async function lookUp(raw) {
  CODE = code13(raw); known = null; const me = ++turn, had = Object.values(db.foods).find((f) => f.code === CODE); if (had) { choose(had, { via: 'scan' }); return swap('product'); }
  swap('looking'); let r; try { if (!navigator.onLine) throw new Error('offline'); r = await byCode(CODE); } catch { if (me === turn && cur === 'looking') swap('offline'); return; }
  if (r.n) { const f = remember(r); save(); if (me === turn && cur === 'looking') { choose(f, { via: 'scan' }); swap('product'); } } else if (me === turn && cur === 'looking') { known = r; swap('missing'); }
}
addEventListener('online', () => { if (cur === 'offline') lookUp(CODE); else if (cur === 'search') shop(true); });

// ---- the label, typed. Same order as on the package ------------------------------------------------------------------------------
const LABEL = [['kcal', 'Energy', 'kcal'], ['f', 'Fat', 'g'], ['c', 'Carbs', 'g'], ['p', 'Protein', 'g']];
let lab = null; // { v: [kcal, fat, carbs, protein], name, portion, code, food: being changed }
const newLabel = (code = null, name = '', pack = null) => { lab = { v: [null, null, null, null], name, portion: pack?.[1] && pack[1] <= 400 ? pack[1] : null, code, food: null }; go('label'); };
S.label = () => `<div class="page">${topBar()}<div class="title"><h1>${lab.food ? 'Change the numbers' : 'New food'}</h1></div><label class="field named"><input id="lname" maxlength="80" placeholder="Name" autocomplete="off" enterkeyhint="next" aria-label="Name of the food"></label>
  <div class="table"><p>Per 100 g</p>${LABEL.map(([k, l, u], i) => `<label class="lrow" style="--k:var(--${k})"><span>${i ? '<i></i>' : ''}${l}${i ? '' : FLAME}<small></small></span><span class="type"><input id="l${i}" inputmode="decimal" autocomplete="off" enterkeyhint="${i < 3 ? 'next' : 'done'}"><small>${u}</small></span></label>`).join('')}</div>
  <label class="timerow port"><span>One portion, optional</span><span class="type"><input id="lport" inputmode="numeric" autocomplete="off" enterkeyhint="done"><small>g</small></span></label>
  <div class="foot"><button class="btn main" data-save-label>Save food</button></div></div>`;
init.label = () => { const v = lab.v, up = () => { const at = doubt(v); $$('.lrow').forEach((r, i) => { const on = at?.[0] === i; r.classList.toggle('guess', on); $('span small', r).innerHTML = on ? I('q') + esc(at[1]) : ''; }); $('[data-save-label]').disabled = v.includes(null); };
  LABEL.forEach((_, i) => { const e = $(`#l${i}`), show = () => (e.value = v[i] === null ? '' : String(v[i])); show(); e.onfocus = () => e.select(); e.onblur = show; e.oninput = () => { const p = parseDecimal(e.value); e.value = p.text; v[i] = p.value; up(); }; e.onkeydown = (k) => { if (k.key === 'Enter') { const nx = $(`#l${i + 1}`); nx ? nx.focus() : e.blur(); } }; });
  const nm = $('#lname'); nm.value = lab.name; nm.oninput = () => (lab.name = nm.value.trim()); nm.onkeydown = (k) => { if (k.key === 'Enter') $('#l0').focus(); };
  const po = $('#lport'); po.value = lab.portion ?? ''; po.onfocus = () => po.select(); po.oninput = () => { const p = parseGrams(po.value); po.value = p.text; lab.portion = p.value; }; po.onkeydown = (k) => { if (k.key === 'Enter') po.blur(); };
  up(); $('[data-save-label]').onclick = saveLabel; };
function saveLabel() { const [k, f, c, p] = lab.v, old = lab.food, same = old?.pack && old.pack[1] === lab.portion;
  const food = remember({ id: old?.id ?? (lab.code ? `ean:${lab.code}` : `my:${newId()}`), code: old ? old.code : lab.code, name: lab.name, brand: old?.brand, n: [k, p, c, f], pack: same ? old.pack : lab.portion ? ['Portions', lab.portion] : null, mine: true }, { at: Date.now() }); if (!save()) return;
  if (old) { pick = { ...pick, food }; history.back(); } else { choose(food, { isNew: true }); swap('product'); } }

// ---- the camera ----------------------------------------------------------------------------------------------------------------
let cam = null, camFault = '';
S.camera = () => (camFault ? `<div class="page">${topBar()}<div class="nocam">${I('camoff')}</div><div class="said"><h1>${{ denied: 'The camera is off', none: 'No camera found', busy: 'The camera did not start' }[camFault]}</h1><p>${camFault === 'denied' ? "Allow it for this app in the phone's settings." : 'You can still type the number.'}</p></div><div class="foot two"><button class="btn main" data-cam>Try again</button><button class="btn" data-number>${I('keys')}Type the number</button></div></div>`
  : `<div class="cam"><video muted playsinline autoplay></video><div class="win"></div><span class="sr" role="status">Point the camera at a barcode</span>${topBar()}<div class="camnav"><button class="pill" data-number>${I('keys')}Type the number</button><button class="torch" data-torch aria-label="Light" aria-pressed="false" hidden>${I('torch')}</button></div></div>`);
init.camera = () => { if (!camFault) startCam(); };
const stopCam = () => { cam?.stream?.getTracks().forEach((t) => t.stop()); if (cam) cam.on = false; cam = null; };
const FORMATS = ['ean_13', 'ean_8', 'upc_a']; let spare = null;
// Chrome on Android reads barcodes itself. Anywhere else, or when that fails, the reader in vendor/ takes over (1 MB, only fetched then)
const spareReader = () => (spare ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/barcode-detector.js'; s.onerror = no; s.onload = () => { const A = window.BarcodeDetectionAPI; A.prepareZXingModule({ overrides: { locateFile: () => new URL('vendor/zxing_reader.wasm', document.baseURI).href } }); ok(new A.BarcodeDetector({ formats: FORMATS })); }; document.head.append(s); }));
const reader = async () => { try { if ((await window.BarcodeDetector?.getSupportedFormats())?.includes('ean_13')) return new window.BarcodeDetector({ formats: FORMATS }); } catch { /* use the spare one */ } return spareReader(); };
async function startCam() {
  stopCam(); const me = (cam = { on: true, stream: null });
  try { if (!navigator.mediaDevices) throw new Error('none'); me.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); }
  catch (e) { if (me.on && cur === 'camera') { cam = null; camFault = e.name === 'NotAllowedError' ? 'denied' : e.name === 'NotFoundError' || !navigator.mediaDevices ? 'none' : 'busy'; render('camera', false); } return; }
  if (!me.on) return me.stream.getTracks().forEach((t) => t.stop());
  const v = $('.cam video'), track = me.stream.getVideoTracks()[0], can = track.getCapabilities?.() || {}; v.srcObject = me.stream; v.play().catch(() => {});
  if (can.focusMode?.includes('continuous')) track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
  const torch = $('[data-torch]'); torch.hidden = !can.torch; torch.onclick = async () => { const on = torch.ariaPressed !== 'true'; try { await track.applyConstraints({ advanced: [{ torch: on }] }); torch.ariaPressed = on; torch.classList.toggle('on', on); } catch { torch.hidden = true; } };
  let read = await reader().catch(() => null), last = '', own = window.BarcodeDetector && read instanceof window.BarcodeDetector;
  while (me.on && read) {
    if (v.readyState >= 2 && v.videoWidth && !sheet.classList.contains('open')) {
      let found = []; try { found = await read.detect(v); } catch { if (own) { own = false; read = await spareReader().catch(() => null); continue; } }
      if (!me.on) return;
      // the one nearest the middle, and the same number twice in a row, and checked against the picture, so a blurry frame cannot give a wrong product
      const mid = (b) => Math.hypot(b.x + b.width / 2 - v.videoWidth / 2, b.y + b.height / 2 - v.videoHeight / 2), near = found.filter((c) => checks(c.rawValue)).sort((a, b) => mid(a.boundingBox) - mid(b.boundingBox))[0], hit = near ? verify(v, near) : null;
      if (hit && hit === last) { me.on = false; $('.cam').classList.add('found'); navigator.vibrate?.(30); setTimeout(() => { if (cur === 'camera') lookUp(hit); }, 420); return; }
      if (hit) last = hit;
    }
    await new Promise((r) => setTimeout(r, 70));
  }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (cur === 'camera') stopCam(); } else if (cur === 'camera') { camFault = ''; render('camera', false); } else tick(); });
const numberPanel = `<div class="grab"></div><div class="head"><h2>Type the number</h2><button class="ib" data-close aria-label="Close">${I('x')}</button></div><label class="type num"><input id="num" inputmode="numeric" autocomplete="off" enterkeyhint="search" aria-label="Number under the barcode"></label><p class="hint guess" role="status"></p><button class="btn main" id="numgo" disabled>Look it up</button>`;
const numberInit = () => { const e = $('#num'), b = $('#numgo'), h = $('.hint', sheet); e.oninput = () => { e.value = e.value.replace(/\D/g, '').slice(0, 13); b.disabled = !checks(e.value); h.innerHTML = e.value.length === 13 && b.disabled ? `${I('q')}A digit is wrong` : ''; }; e.onkeydown = (k) => { if (k.key === 'Enter' && !b.disabled) b.click(); }; b.onclick = () => closeSheet(() => lookUp(e.value)); setTimeout(() => e.focus(), 60); };

// ---- search ----------------------------------------------------------------------------------------------------------------------
let query = '', remote = { q: '', state: '', list: [] }, shown = new Map(), pause;
const openSearch = (q = '') => { query = q; remote = { q: '', state: '', list: [] }; go('search'); };
S.search = () => `<div class="page"><div class="bar-top find"><button class="ib" data-back aria-label="Back">${I('back')}</button><label class="field">${I('search')}<input id="q" type="text" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" placeholder="Search food" aria-label="Search food"><button class="ib" data-clear aria-label="Clear">${I('x')}</button></label></div><div id="hits"></div>
  <div class="foot"><button class="btn sm" data-type-label="new">${I('plus')}Make a new food</button></div></div>`;
init.search = () => { const e = $('#q'); e.value = query; $('[data-clear]').onclick = (k) => { k.preventDefault(); e.value = ''; e.oninput(); e.focus(); }; e.oninput = () => { query = e.value; hits(); shop(); scr.scrollTop = 0; }; e.onkeydown = (k) => { if (k.key === 'Enter') e.blur(); }; hits(); if (query) shop(); else setTimeout(() => e.focus(), 60); };
const row = (f, q) => { shown.set(f.id, f); const g = usual(f), sub = [f.en, f.brand, f.id.startsWith('ean:') && !f.g && f.pack ? `${n(f.pack[1])} g` : ''].filter(Boolean).join(', '), name = f.name || 'New food'; return `<div class="res"><button class="b" data-food="${esc(f.id)}"><div class="n">${marked(name, q)}</div><div class="m">${marked(sub, f.en ? q : '')}</div></button><div class="k"><b>${n(f.n[0] * g / 100)}</b><br>${n(g)} g</div><button class="plus" data-quick="${esc(f.id)}" aria-label="Add ${esc(name)}, ${g} g">${I('plus')}</button></div>`; };
const ghost = (a, b) => `<div class="res ghost" aria-hidden="true"><div class="b"><i style="width:${a}em"></i><i style="width:${b}em"></i></div><div class="k"><i></i><i></i></div><div class="plus"></div></div>`;
function hits() { const box = $('#hits'); if (!box) return; const q = query.trim(); shown = new Map();
  const own = Object.values(db.foods).map((f) => ({ ...f })), yours = q ? find(own, q, 8) : own.filter((f) => f.at).sort((a, b) => b.at - a.at).slice(0, 30), have = new Set(yours.map((f) => f.id));
  const all = find(TABLE, q, 25).filter((f) => !have.has(f.id)), shops = remote.q === q ? remote.list.filter((f) => !have.has(f.id)) : [], wait = remote.q === q ? remote.state : '';
  const none = q && !yours.length && !all.length && !shops.length && wait === 'done';
  box.innerHTML = `${yours.length ? `<p class="lab">Yours</p>${yours.map((f) => row(f, q)).join('')}` : ''}${all.length ? `<p class="lab">All foods</p>${all.slice(0, shops.length || wait === 'wait' ? 8 : 25).map((f) => row(f, q)).join('')}` : ''}
    ${shops.length ? `<p class="lab">Shop products</p>${shops.map((f) => row(f, q)).join('')}` : wait === 'wait' ? `<p class="lab">Shop products</p>${ghost(9, 5)}${ghost(7, 6)}${ghost(10, 4)}` : wait === 'fail' ? `<div class="nonet">${I('off')}<span>${navigator.onLine ? 'No answer from the shop list' : 'No internet, so shop products are missing'}</span><button data-again>Try again</button></div>` : ''}
    ${none ? '<p class="empty">Nothing found. Try another word, or make it yourself.</p>' : !q && !yours.length ? '<p class="empty">Norwegian and English names both work.</p>' : ''}`; }
function shop(now) { const q = query.trim(); clearTimeout(pause); if (q.length < 3) return; if (remote.q === q && !now && remote.state !== 'fail') return; remote = { q, state: 'wait', list: [] }; hits();
  pause = setTimeout(async () => { const mine = remote; try { if (!navigator.onLine) throw new Error('offline'); const seen = new Set(); mine.list = (await byName(q)).filter((f) => f.n && f.name && /^\d{8,14}$/.test(f.code) && !seen.has(f.code) && seen.add(f.code)).map((f) => ({ ...f, id: `ean:${code13(f.code)}`, code: code13(f.code), en: '' })); mine.state = 'done'; } catch { mine.state = 'fail'; } if (remote === mine && cur === 'search') { const y = scr.scrollTop; hits(); scr.scrollTop = y; } }, now ? 0 : 450); }

// ---- settings ----------------------------------------------------------------------------------------------------------------------
const SIZE = [['Small', 0.9], ['Normal', 1], ['Large', 1.12]]; let size = 1; try { size = +localStorage.getItem('size') || 1; } catch { /* normal */ }
const setSize = (v) => { size = v; document.documentElement.style.setProperty('--z', v); try { localStorage.setItem('size', v); } catch { /* until closed */ } }; setSize(size);
const keyText = () => (db.keyBad ? 'New key needed' : db.key ? 'Saved' : 'Not linked');
S.settings = () => `<h1 class="plain">Settings</h1><h2 class="gl">Goal</h2><div class="group">${[['kcal', 'Calories', 'kcal', 'a day'], ['protein', 'Protein', 'g', 'a day']].map(([id, l, u, s]) => `<label class="set typed"><span>${l}<small id="${id}-note">${s}</small></span><span class="type"><input id="${id}" inputmode="numeric" autocomplete="off" enterkeyhint="done"><small>${u}</small></span></label>`).join('')}<div class="set still"><span>Carbs and fat<small>Worked out from the two above</small></span><span id="rest"></span></div></div>
  <h2 class="gl">Size of text and buttons</h2><div class="group aa">${SIZE.map(([l, v], i) => `<button data-size="${v}" class="${v === size ? 'on' : ''}" aria-pressed="${v === size}"><b style="font-size:${[18, 24, 31][i]}px">Aa</b>${l}</button>`).join('')}</div>
  <h2 class="gl">Connections</h2><div class="group"><button class="set" data-key><span>Barcode key<small>Kassalapp</small></span><span id="ks" class="${db.keyBad ? 'ask' : ''}">${keyText()}</span></button></div>
  <p class="credit">Food data from Matvaretabellen (Mattilsynet), Open Food Facts and Kassalapp.</p><div class="space"></div>`;
init.settings = () => { const rest = () => { const g = goal(); $('#rest').textContent = g ? `${n(g[2])} g and ${n(g[3])} g` : 'Not set'; }; rest();
  for (const [id, lo, hi] of [['kcal', 1000, 6000], ['protein', 20, 400]]) { const e = $(`#${id}`), note = $(`#${id}-note`), fine = (v) => v >= lo && v <= hi; typeBox(e, () => { note.textContent = 'a day'; return db[id] ?? ''; }, parseGrams, (v) => { note.textContent = fine(v) ? 'a day' : `${n(lo)} to ${n(hi)}`; if (fine(v)) { db[id] = v; save(); rest(); } }); }
  $$('[data-size]').forEach((b) => (b.onclick = () => { setSize(+b.dataset.size); $$('[data-size]').forEach((x) => { x.classList.toggle('on', x === b); x.ariaPressed = x === b; }); })); };
const keyPanel = () => `<div class="grab"></div><div class="head"><h2>Barcode key</h2><button class="ib" data-close aria-label="Close">${I('x')}</button></div><div class="fill"><p class="say">Free from kassal.app. It finds more Norwegian products and stays on this phone.</p><label for="key">${db.key ? 'New key' : 'Key'}</label><div class="type"><input id="key" type="password" autocomplete="off" enterkeyhint="done"></div><p class="hint guess" role="status"></p></div><button class="btn main" id="keygo" disabled>Save key</button>${db.key ? '<button class="btn quiet" id="keyoff">Remove key</button>' : ''}`;
const keyInit = () => { const e = $('#key'), b = $('#keygo'), h = $('.hint', sheet), redraw = () => { if (cur === 'settings') refresh(); };
  e.oninput = () => { b.disabled = !e.value.trim(); h.textContent = ''; }; e.onkeydown = (k) => { if (k.key === 'Enter' && !b.disabled) b.click(); };
  b.onclick = async () => { const key = e.value.trim(); b.disabled = true; b.textContent = 'Checking'; let r; try { r = await fetch('https://kassal.app/api/v1/products?size=1', { headers: { Accept: 'application/json', Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(WAIT) }); } catch { /* no answer */ }
    if (!e.isConnected) return; if (r?.ok) { db.key = key; db.keyBad = false; save(); closeSheet(() => { redraw(); toast('Key saved'); }); } else { b.disabled = false; b.textContent = 'Save key'; h.innerHTML = `${I('q')}${r && (r.status === 401 || r.status === 403) ? 'Kassalapp does not know this key' : 'No answer, try again'}`; } };
  const off = $('#keyoff'); if (off) off.onclick = () => { const old = [db.key, db.keyBad]; db.key = ''; db.keyBad = false; save(); closeSheet(() => { redraw(); toast('Key removed', () => { [db.key, db.keyBad] = old; save(); redraw(); }); }); }; };

// ---- add sheet, toast, moving around --------------------------------------------------------------------------------------------------
const addPanel = `<div class="grab"></div><button class="field" data-search>${I('search')}Search food</button><div class="tiles"><button class="tile sun" data-scan>${I('barcode')}<span>Scan barcode</span></button><button class="tile" data-type-label="new">${I('keys')}<span>New food<small>Type the label</small></span></button></div>`;
const state = () => history.state || { d: 0, r: 'today' };
let cur, after = null, tt;
function render(r, anim = true) { if (cur === 'camera') stopCam(); cur = r; scr.dataset.page = r; scr.innerHTML = S[r](); scr.classList.toggle('enter', anim); nav.hidden = !TABS[r]; nav.innerHTML = nav.hidden ? '' : `<div class="tabs">${Object.entries(TABS).map(([k, [i, l]]) => `<button data-tab="${k}" class="${k === r ? 'on' : ''}" ${k === r ? 'aria-current="page"' : ''}>${I(i)}${l}</button>`).join('')}</div><button class="add" data-plus aria-label="Add food">${I('plus')}</button>`; init[r]?.(); }
const TABS = { today: ['peak', 'Today'], settings: ['sliders', 'Settings'] };
const refresh = () => { const y = scr.scrollTop; render(cur, false); scr.scrollTop = y; };
const show = (r) => { render(r); scr.scrollTop = 0; };
const hide = () => sheet.classList.remove('open');
function go(r) { const s = state(); if (s.sheet) { hide(); history.replaceState({ d: s.d, r }, ''); } else history.pushState({ d: s.d + 1, r }, ''); show(r); }
function swap(r) { history.replaceState({ d: state().d, r }, ''); show(r); }
const home = (f) => { const d = state().d; if (!d) return f(); after = f; history.go(-d); };
function openSheet(html, name, start) { sheet.innerHTML = `<button class="scrim" data-close aria-label="Close"></button><div class="panel" role="dialog" aria-modal="true" aria-label="${name}">${html}</div>`; sheet.offsetWidth; sheet.classList.add('open'); history.pushState({ d: state().d + 1, r: cur, sheet: true }, ''); start?.(); }
function closeSheet(f) { after = f || null; hide(); history.back(); } // the phone's own back button closes it too
addEventListener('popstate', () => { hide(); const s = state(), f = after; after = null; const need = { product: pick, label: lab, looking: CODE, missing: CODE, offline: CODE }; if (s.r !== cur && !(f && s.r === 'today')) { if (s.r in need && !need[s.r]) return home(() => show('today')); if (s.r === 'camera') camFault = ''; show(s.r); } f?.(); });
function toast(msg, undo) { toastEl.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button>Undo</button>' : ''}`; if (undo) $('button', toastEl).onclick = () => { toastEl.classList.remove('on'); undo(); }; toastEl.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('on'), 4000); }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet.classList.contains('open')) closeSheet(); });
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
  if ('plus' in d) openSheet(addPanel, 'Add food'); else if ('close' in d) closeSheet(); else if ('back' in d) history.back();
  else if (d.tab) { if (d.tab === cur) scr.scrollTo({ top: 0, behavior: 'smooth' }); else if (d.tab === 'today') home(() => show('today')); else go(d.tab); }
  else if ('scan' in d) { camFault = ''; go('camera'); } else if ('cam' in d) { camFault = ''; render('camera', false); } else if ('number' in d) openSheet(numberPanel, 'Type the number', numberInit);
  else if ('search' in d) { const q = cur === 'missing' && known?.name ? known.name.split(/\s+/).slice(0, 2).join(' ') : ''; openSearch(q); } else if ('typeLabel' in d) (d.typeLabel === 'new' ? newLabel(null, cur === 'search' ? query.trim() : '') : newLabel(CODE, known?.name, known?.pack));
  else if ('retry' in d) lookUp(CODE); else if ('again' in d) shop(true); else if ('key' in d) openSheet(keyPanel(), 'Barcode key', keyInit);
  else if ('pen' in d) { const f = pick.food; lab = { v: [f.n[0], f.n[3], f.n[2], f.n[1]], name: f.name, portion: f.pack?.[1] ?? null, code: f.code, food: f }; go('label'); }
  else if (d.food) { const f = shown.get(d.food); choose(f); go('product'); } else if (d.quick) { const f = shown.get(d.quick); addFood(f, usual(f), null); }
  else if (d.meal) { const m = db.log.find((x) => x.id === d.meal), it = m.items[0], f = db.foods[it.f] || TABLE.find((x) => x.id === it.f) || { id: it.f }; choose({ ...f, name: it.name, n: it.n }, { g: it.g, t: m.t, edit: m.id }); go('product'); } });

if (state().d) { history.go(-state().d); } else history.replaceState({ d: 0, r: 'today' }, '');
render('today');
navigator.storage?.persist?.().catch(() => {}); // ask Chrome not to clear the log when the phone is full
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.search.includes('sw'))) navigator.serviceWorker.register('sw.js').catch(() => {});
tableReady.then(() => { document.documentElement.dataset.ready = '1'; });
