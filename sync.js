// The private backup on GitHub, and the weights in LOCKED's file. Both are one file in a private repository, reached with a key that only
// opens that repository. Download, join with what is on the phone, upload when something is new. The keys stay on this phone.
import { join, joinLocked, parcel, stable } from './plan.js';
const API = 'https://api.github.com', KEY = 'calories-link', FILES = { backup: 'calories-data.json', locked: 'locked-data.json' };
export const FAULT = { key: 'New key needed', private: 'That repository is public', missing: 'Repository not found with this key', write: 'The key cannot save there', none: 'No LOCKED data in there', wait: 'No answer from GitHub' };
class Fault extends Error {}
let links = {}; try { links = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* not linked */ } // { backup: { repo, key, at, state }, locked: ... }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(links)); } catch { /* asks again next time */ } };
let hooks = { get: () => ({}), set() {}, show() {} }, timer, running = null, again = false;
export const linkOf = (what) => links[what] || null;

async function gh(l, path, init = {}) { let r; try { r = await fetch(`${API}/repos/${l.repo}${path}`, { ...init, cache: 'no-store', signal: AbortSignal.timeout(20000), headers: { Authorization: `Bearer ${l.key}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...init.headers } }); } catch { throw new Fault('wait'); }
  if (r.status === 401) throw new Fault('key'); if ((r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0') || r.status === 429 || r.status >= 500) throw new Fault('wait'); if (r.status === 403) throw new Fault('write'); return r; }
const b64 = (s) => { const b = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < b.length; i += 32768) o += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(o); };
const text = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), (c) => c.charCodeAt(0)));
async function down(l, file) { const r = await gh(l, `/contents/${file}`); if (r.status === 404) return { data: null, sha: null }; if (!r.ok) throw new Fault('wait'); const m = await r.json(); // over 1 MB the text comes apart from the rest
  const raw = m.content ? text(m.content) : await (await gh(l, `/contents/${file}`, { headers: { Accept: 'application/vnd.github.raw' } })).text(); try { return { data: JSON.parse(raw), sha: m.sha }; } catch { throw new Fault('wait'); } } // never write over a file that cannot be read
async function up(l, file, data, sha, message) { const r = await gh(l, `/contents/${file}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, content: b64(JSON.stringify(data)), ...(sha && { sha }) }) }); if (r.status === 409 || r.status === 422) return false; if (r.status === 404) throw new Fault('write'); if (!r.ok) throw new Fault('wait'); return true; }
// a food log must not end up in a public repository
async function open(l) { const r = await gh(l, ''); if (r.status === 404) throw new Fault('missing'); if (!r.ok) throw new Fault('wait'); if ((await r.json()).private !== true) throw new Fault('private'); }

const RUN = {
  async backup(l) { for (let i = 0; i < 4; i++) { const { data, sha } = await down(l, FILES.backup), db = hooks.get(); if (data && data.app !== 'calories') throw new Fault('missing'); const all = data ? join(db, data) : db; if (data && stable(parcel(all)) !== stable(parcel(db))) hooks.set(all);
    const out = parcel(all); if (data && stable(out) === stable(data)) return; if (await up(l, FILES.backup, out, sha, 'Backup from the calorie app')) return; } throw new Fault('wait'); },
  async locked(l) { for (let i = 0; i < 4; i++) { const { data, sha } = await down(l, FILES.locked), db = hooks.get(); if (!Array.isArray(data?.exercises)) throw new Fault('none'); const r = joinLocked(db, data); if (stable(r.weights) !== stable([...db.weights].sort((a, b) => a.t - b.t)) || stable(r.gone) !== stable(db.gone || {})) hooks.set({ ...db, weights: r.weights, gone: r.gone });
    if (!r.file || await up(l, FILES.locked, r.file, sha, 'Weight from the calorie app')) return; } throw new Fault('wait'); },
};
async function one(what) { const l = links[what]; if (!l) return; let state = 'on'; if (!navigator.onLine) state = 'wait'; else try { await RUN[what](l); } catch (e) { state = e instanceof Fault ? e.message : 'wait'; } if (links[what] !== l) return; l.state = state; if (state === 'on') l.at = Date.now(); keep(); hooks.show(); }
export function syncNow() { if (running) { again = true; return running; } return (running = (async () => { do { again = false; await one('locked'); await one('backup'); } while (again); })().finally(() => { running = null; })); }
export const soon = (ms = 4000) => { if (!links.backup && !links.locked) return; clearTimeout(timer); timer = setTimeout(syncNow, ms); };
export const repoName = (s) => s.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/, '').replace(/\/+$/, '');
// gives null when it worked, else what is wrong
export async function connect(what, repo, key) { const l = { repo: repoName(repo), key: key.trim(), at: 0, state: 'on' }; try { await open(l); await RUN[what](l); } catch (e) { return e instanceof Fault ? e.message : 'wait'; } l.at = Date.now(); links[what] = l; keep(); hooks.show(); return null; }
export const disconnect = (what) => { const old = links[what]; delete links[what]; keep(); hooks.show(); return () => { links[what] = old; keep(); hooks.show(); soon(0); }; };
export function startSync(h) { hooks = h; addEventListener('online', () => soon(500)); document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(300); else if (timer) { clearTimeout(timer); timer = null; syncNow(); } }); soon(300); }
