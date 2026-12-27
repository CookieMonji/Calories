// A second look at a scanned barcode. Readers can swap digits in a blurry picture so that even the check digit fits (own test, 2026-12-27).
// So the bars of every digit are compared with the picture itself; a digit that fits another one better is corrected, and an uncertain code is refused.
import { bars, checks, code13 } from './core.js';
const PER = 4, EDGE = 12; // samples per bar width; bar widths of picture on each side of the code
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'], flip = (s) => s.replace(/./g, (x) => 1 - x), R = L.map(flip), G = R.map((s) => [...s].reverse().join(''));
const PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
// what a camera sees of the bars: soft edges, s bar widths wide
const soft = (b, s) => { const k = [], r = Math.ceil(s * PER * 2.5); let t = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-(i * i) / (2 * (s * PER) ** 2)); k.push(v); t += v; } const at = (i) => (i < 0 || i >= b.length * PER ? 0 : +b[Math.floor(i / PER)]); return Float32Array.from({ length: b.length * PER }, (_, i) => k.reduce((a, v, j) => a + v * at(i + j - r), 0) / t); };
const fit = (a, b) => { let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0; const n = a.length; for (let i = 0; i < n; i++) { sa += a[i]; sb += b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; ab += a[i] * b[i]; } const ca = aa - sa * sa / n, cb = bb - sb * sb / n, c = ab - sa * sb / n, gain = ca ? c / ca : 0; return { r: ca && cb ? c / Math.sqrt(ca * cb) : 0, gain, off: (sb - gain * sa) / n }; };
// dark: how dark the picture is along a line through the bars, with EDGE bar widths on each side
export function refine(dark, first) {
  let code = code13(first); const N = code.length === 8 ? 67 : 95, unit = dark.length / (N + 2 * EDGE);
  const cut = (shift, scale) => Float32Array.from({ length: N * PER }, (_, i) => { const x = clampAt((EDGE + N / 2 + shift + ((i + 0.5) / PER - N / 2) * scale) * unit - 0.5, dark.length - 1), j = Math.floor(x); return dark[j] + (dark[Math.min(j + 1, dark.length - 1)] - dark[j]) * (x - j); });
  for (let round = 0; round < 4; round++) {
    const b = bars(code); let best = { r: -1 };
    for (const s of [0.2, 0.45, 0.7]) { const want = soft(b, s); for (let scale = 0.94; scale < 1.065; scale += 0.01) for (let shift = -3; shift <= 3; shift += 0.25) { const got = cut(shift, scale), f = fit(want, got); if (f.r > best.r) best = { ...f, s, got }; } }
    if (best.r < 0.75) return null;
    const half = code.length === 8 ? 4 : 6, digits = []; let kinds = '', sure = true;
    for (let i = 0; i < half * 2; i++) { const left = i < half, at = left ? 3 + i * 7 : 3 + half * 7 + 5 + (i - half) * 7, sets = left ? (half === 6 ? { L, G } : { L }) : { R }, tries = [];
      for (const [k, set] of Object.entries(sets)) set.forEach((p, d) => { const w = soft(b.slice(0, at) + p + b.slice(at + 7), best.s); let e = 0; for (let x = (at - 1) * PER; x < (at + 8) * PER; x++) e += (best.got[x] - best.off - best.gain * w[x]) ** 2; tries.push([e, d, k]); });
      tries.sort((x, y) => x[0] - y[0]); digits.push(tries[0][1]); if (left) kinds += tries[0][2]; if (tries[0][0] > tries[1][0] * 0.7) sure = false; }
    const lead = half === 6 ? PAR.indexOf(kinds) : ''; if (lead === -1) return null;
    const next = `${lead}${digits.join('')}`; if (next === code) return sure && best.r > 0.9 && checks(code) ? code : null; code = next;
  }
  return null;
}
const clampAt = (x, hi) => Math.max(0, Math.min(hi, x));
let canvas;
// source: the video or a canvas. hit: what the reader found
export function verify(source, hit) {
  const c = hit.cornerPoints, box = hit.boundingBox, code = code13(hit.rawValue), N = code.length === 8 ? 67 : 95, mid = (a, b) => [(a.x + b.x) / 2, (a.y + b.y) / 2];
  const [a, z] = c?.length === 4 ? [mid(c[0], c[3]), mid(c[1], c[2])] : [[box.x, box.y + box.height / 2], [box.x + box.width, box.y + box.height / 2]], len = Math.hypot(z[0] - a[0], z[1] - a[1]); if (len < N * 1.5) return null;
  const W = (N + 2 * EDGE) * 6, H = 9, k = N * 6 / len; canvas ??= document.createElement('canvas'); canvas.width = W; canvas.height = H; const g = canvas.getContext('2d', { willReadFrequently: true });
  g.setTransform(1, 0, 0, 1, EDGE * 6, H / 2); g.scale(k, k); g.rotate(-Math.atan2(z[1] - a[1], z[0] - a[0])); g.translate(-a[0], -a[1]); g.drawImage(source, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
  const px = g.getImageData(0, 0, W, H).data, dark = new Float32Array(W); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; dark[x] -= px[i] * 0.3 + px[i + 1] * 0.6 + px[i + 2] * 0.1; }
  return refine(dark, code) ?? refine(dark.reverse(), code); // or the package is upside down
}
