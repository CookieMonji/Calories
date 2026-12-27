// Reads the nutrition table on a photo, on the phone itself. Nothing is sent anywhere. The reader (tesseract, vendor/ocr/, 7 MB) is fetched the first time.
import { readLabel } from './plan.js';
let worker = null;
const start = () => (worker ??= import('./vendor/ocr/tesseract.esm.min.js').then(({ default: T }) => { const at = (f) => new URL(`vendor/ocr/${f}`, document.baseURI).href;
  return T.createWorker('nor', 1, { workerPath: at('worker.min.js'), corePath: at('tesseract-core-simd-lstm.wasm.js'), langPath: at('').replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none' }); }).catch((e) => { worker = null; throw e; }));
export const stop = () => { const w = worker; worker = null; w?.then((x) => x.terminate()).catch(() => {}); };

// a piece of the photo, turned and scaled, as dark text on a light, even background
// view: { x, y: the middle, in photo pixels, w, h, turn: degrees, k: scale }
function draw(im, { x, y, w, h, turn = 0, k }) {
  const W = Math.round(w * k), H = Math.round(h * k), c = new OffscreenCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.fillStyle = '#888'; g.fillRect(0, 0, W, H);
  g.translate(W / 2, H / 2); g.rotate(turn * Math.PI / 180); g.scale(k, k); g.drawImage(im, -x, -y);
  const d = g.getImageData(0, 0, W, H), a = d.data, n = W * H, m = [0, 0, 0], v = [0, 0, 0, 0, 0, 0]; let q = 0;
  // the direction in which the colours differ most: that is text against package, also for pink on white or pale on red
  for (let i = 0; i < n * 4; i += 28) { m[0] += a[i]; m[1] += a[i + 1]; m[2] += a[i + 2]; q++; } m.forEach((s, i) => (m[i] = s / q));
  for (let i = 0; i < n * 4; i += 28) { const r = a[i] - m[0], e = a[i + 1] - m[1], b = a[i + 2] - m[2]; v[0] += r * r; v[1] += r * e; v[2] += r * b; v[3] += e * e; v[4] += e * b; v[5] += b * b; }
  let p = [0.4, 0.7, 0.3]; for (let i = 0; i < 12; i++) { const t = [v[0] * p[0] + v[1] * p[1] + v[2] * p[2], v[1] * p[0] + v[3] * p[1] + v[4] * p[2], v[2] * p[0] + v[4] * p[1] + v[5] * p[2]], l = Math.hypot(...t) || 1; p = t.map((z) => z / l); } if (p[0] + p[1] + p[2] < 0) p = p.map((z) => -z);
  const grey = new Float32Array(n), sum = new Float64Array((W + 1) * (H + 1)), sq = new Float64Array((W + 1) * (H + 1)); for (let i = 0; i < n; i++) grey[i] = a[i * 4] * p[0] + a[i * 4 + 1] * p[1] + a[i * 4 + 2] * p[2];
  for (let j = 0; j < H; j++) { let s = 0, s2 = 0; for (let i = 0; i < W; i++) { const z = grey[j * W + i]; s += z; s2 += z * z; const o = (j + 1) * (W + 1) + i + 1; sum[o] = sum[o - W - 1] + s; sq[o] = sq[o - W - 1] + s2; } }
  const R = Math.round(Math.max(24, Math.min(W, H) / 14)), all = n / 1, gm = sum[H * (W + 1) + W] / all, least = Math.max(6, 0.45 * Math.sqrt(Math.max(0, sq[H * (W + 1) + W] / all - gm * gm))); let up = 0; // least: an empty stretch stays empty, its grain is not text
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x0 = Math.max(0, i - R), x1 = Math.min(W, i + R + 1), y0 = Math.max(0, j - R) * (W + 1), y1 = Math.min(H, j + R + 1) * (W + 1), N = (x1 - x0) * (y1 - y0) / (W + 1), M = (sum[y1 + x1] - sum[y0 + x1] - sum[y1 + x0] + sum[y0 + x0]) / N, S = Math.sqrt(Math.max(0, (sq[y1 + x1] - sq[y0 + x1] - sq[y1 + x0] + sq[y0 + x0]) / N - M * M)), z = (grey[j * W + i] - M) / Math.max(S, least); grey[j * W + i] = z; if (z > 1.5) up++; else if (z < -1.5) up--; }
  const sign = up > 0 ? -1 : 1; for (let i = 0; i < n; i++) a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = Math.max(0, Math.min(255, 205 + sign * grey[i] * 62)); // pale text on dark is turned over
  g.putImageData(d, 0, 0); return c.convertToBlob({ type: 'image/png' });
}
// words found all over the photo, put back into lines
const lined = (all, tilt) => { const s = Math.tan(tilt * Math.PI / 180), rows = [], words = all.map((x) => ({ ...x, m: (x.y0 + x.y1) / 2 - (x.x0 + x.x1) / 2 * s })); for (const x of words.sort((a, b) => a.m - b.m)) { const { m } = x, r = rows.at(-1); if (r && Math.abs(r.m - m) < (x.y1 - x.y0) * 0.45) { r.l.push(x); r.m += (m - r.m) / r.l.length; } else rows.push({ m, l: [x] }); } return rows.map((r) => r.l.sort((a, b) => a.x0 - b.x0).map((x) => x.t).join(' ')).join('\n'); };
const ANCHOR = /^(?:.{0,2}n[æe]rings|energi|fe[tl]t\b|karbohyd|kolhyd|kulhyd|protei|salt|hvorav|mettede|sukker)/i;
async function look(w, blob, mode, boxes) { await w.setParameters({ tessedit_pageseg_mode: mode, user_defined_dpi: '300' }); const { data } = await w.recognize(blob, {}, { text: true, blocks: !!boxes }); return { text: data.text, words: boxes ? (data.blocks || []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words.map((x) => ({ t: x.text, ...x.bbox, line: l.baseline, h: l.bbox.y1 - l.bbox.y0 }))))) : [] }; }
// where the table is, from the words that are always in it
function table(words, view) { const hits = words.filter((x) => ANCHOR.test(x.t.replace(/^[^\p{L}]+/u, '')) && x.t.length > 2); if (hits.length < 2) return null; const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1];
  const high = mid(hits.map((x) => x.y1 - x.y0)), left = mid(hits.map((x) => x.x0)), near = hits.filter((x) => Math.abs(x.x0 - left) < high * 9), ys = near.flatMap((x) => [x.y0, x.y1]), top = Math.min(...ys) - high * 2.5, end = Math.max(...ys) + high * 3, x0 = Math.min(...near.map((x) => x.x0)) - high, x1 = x0 + Math.max(high * 30, (end - top) * 1.5);
  const tilts = near.map((x) => Math.atan2(x.line.y1 - x.line.y0, x.line.x1 - x.line.x0) * 180 / Math.PI).filter((z) => Math.abs(z) < 25), tilt = tilts.length ? mid(tilts) : 0;
  // back to photo pixels
  const W = view.w * view.k, H = view.h * view.k, back = (px, py) => { const u = (px - W / 2) / view.k, z = (py - H / 2) / view.k, s = -(view.turn || 0) * Math.PI / 180; return [view.x + u * Math.cos(s) - z * Math.sin(s), view.y + u * Math.sin(s) + z * Math.cos(s)]; }, [x, y] = back((x0 + x1) / 2, (top + end) / 2), w = (x1 - x0) / view.k, h = (end - top) / view.k, k = Math.min(34 / (high / view.k), 2200 / w, 1800 / h);
  return { hits: near.length, tilt, view: { x, y, w, h: h + Math.abs(Math.sin(tilt * Math.PI / 180)) * w, turn: (view.turn || 0) - tilt, k } }; }

// gives { v, sure, portion }. still(): false when the page was left
export async function readPhoto(file, still = () => true, log = null, most = 25000) {
  const t0 = performance.now(), going = () => still() && performance.now() - t0 < most; // slow phone: take what there is by then
  const im = await createImageBitmap(file), w = await start(), whole = (turn, px) => ({ x: im.width / 2, y: im.height / 2, w: turn % 180 ? im.height : im.width, h: turn % 180 ? im.width : im.height, turn, k: Math.min(2, px / Math.max(im.width, im.height)) }), texts = []; let best = null;
  const add = (t) => { texts.push(t); log?.(t); return readLabel(texts); }; let got = { v: [null, null, null, null], sure: false, portion: null };
  try {
    for (const turn of [0, 90, 270]) { if (!going()) return got; const view = whole(turn, 1700), r = await look(w, await draw(im, view), '11', true), t = table(r.words, view); if (t && (!best || t.hits > best.hits)) best = { ...t, text: lined(r.words, t.tilt) }; if (best?.hits >= 4) break; }
    if (best) { let view = best.view; for (let i = 0; i < 2 && going(); i++) { const blob = await draw(im, view), r = await look(w, blob, '6', true); got = add(r.text); if (got.sure) return got; const t = table(r.words, view); if (t && t.hits >= 4) view = { ...t.view, k: t.view.k * 0.8 }; }
      if (going()) got = add((await look(w, await draw(im, { ...view, k: Math.min(view.k * 1.6, 2400 / view.w) }), '6')).text); if (!got.sure && going()) got = add(best.text); }
    else if (going()) got = add((await look(w, await draw(im, whole(0, 1700)), '6')).text);
    return got;
  } finally { im.close(); }
}
