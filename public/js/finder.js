// 이번 달 사진첩. 계산은 워커가 하고, 화면은 바뀔 때마다 알림을 받는다
import { MODEL } from './model.js'; import { decode, parseKinds, top } from './rank.js'; import * as store from './store.js';
export const album = { owner: null, source: null, items: [], model: { state: 'idle', loaded: 0, total: MODEL.size }, kinds: null };
const shelf = new Map(); // 동물마다 사진첩 하나. album은 지금 화면에 펼친 것이다
export const albumOf = id => id === album.owner ? album : shelf.get(id) || { source: null, items: [] };
export function openAlbum(id) { if (id === album.owner) return; if (album.owner) shelf.set(album.owner, { source: album.source, items: album.items }); const s = albumOf(id); shelf.delete(id); Object.assign(album, { owner: id, source: s.source, items: s.items }); if (!s.items.length) restore(id); }
// 고른 사진은 엽서를 보낼 때까지 이 브라우저에 보관해, 새로고침해도 이어서 고를 수 있게 한다
const kept = id => store.all('photos').filter(x => x.animal === id);
export const hasPhotos = id => albumOf(id).items.length > 0 || kept(id).length > 0;
export const forget = id => { for (const x of kept(id)) store.del('photos', x.id); };
const remember = i => { if (store.get('photos', i.id)) store.put('photos', { id: i.id, at: i.at, animal: i.animal, file: i.file, thumb: i.thumb, w: i.w, h: i.h, v: i.v, state: i.state }); };
function restore(id) {
  const l = kept(id); if (!l.length) return; loadKinds().then(changed, changed);
  Object.assign(album, { source: 'phone', items: l.map(x => ({ ...x, ...(x.thumb && { url: URL.createObjectURL(x.thumb), made: true }), state: x.v || x.state === 'failed' ? x.state : 'waiting' })) }); compute(album.items.filter(i => i.state === 'waiting'));
}
function compute(items) { if (!items.length) return; boot(); for (const i of items) worker.postMessage({ type: 'photo', id: i.id, blob: i.file }); if (album.model.state === 'ready') assist(); awake(); }
export function closeAll() { clear(); for (const s of shelf.values()) drop(s.items); shelf.clear(); album.owner = null; }
const every = () => [album, ...shelf.values()].filter(s => s.source === 'phone').flatMap(s => s.items);
const subs = new Set(); export const watch = f => { subs.add(f); return () => subs.delete(f); };
let due; const changed = () => { due ??= setTimeout(() => { due = null; subs.forEach(f => f()); }, 80); };
let worker, lock;
// 사진을 확인하는 동안 휴대폰 화면이 꺼지면 계산이 멈추므로 켜 둔다. 끝나면 푼다
const busy = () => album.model.state !== 'failed' && left() > 0;
async function awake() { if (!navigator.wakeLock) return; if (busy() && !lock && document.visibilityState === 'visible') { lock = 'asking'; try { const l = await navigator.wakeLock.request('screen'); lock = l; l.addEventListener('release', () => { lock = null; }); awake(); } catch { lock = null; } } else if (!busy() && lock?.release) lock.release().catch(() => {}); }
document.addEventListener('visibilitychange', awake);
export async function loadKinds() { album.kinds ??= parseKinds(await (await fetch('data/kinds.json')).json()); }
function drop(items) { for (const i of items) if (i.made) URL.revokeObjectURL(i.url); const ids = items.map(i => i.id); for (const w of [worker, helper]) w?.postMessage({ type: 'clear', ids }); }
function clear() { drop(album.items); if (album.owner) forget(album.owner); album.items = []; album.source = null; if (!left()) dismiss(); }
export const clearAlbum = clear;
export async function useSample() {
  clear(); album.source = 'sample'; await loadKinds();
  album.items = (await (await fetch('data/sample.json')).json()).map(p => ({ id: p.id, url: `sample/${p.id}.jpg`, w: p.w, h: p.h, v: decode(p.v), state: 'read' })); changed();
}
// 계산 스레드를 하나만 쓸 수 있는 브라우저에서는 남은 사진을 워커 둘이 나눠 계산한다. 메모리가 적은 기기는 하나로 둔다
let helper, handed = new Set(); const left = () => every().filter(i => !i.v && i.state !== 'failed').length;
const dismiss = () => { helper?.terminate(); helper = null; handed.clear(); };
// 도우미가 중간에 멈추면 맡겼던 사진을 원래 워커가 다시 맡는다
const giveUp = () => { const back = every().filter(i => handed.has(i.id) && !i.v && i.state !== 'failed'); dismiss(); assist = () => {}; for (const i of back) worker.postMessage({ type: 'photo', id: i.id, blob: i.file }); };
let assist = () => {
  if (helper || crossOriginIsolated || left() < 8 || (navigator.deviceMemory || 1) < 4 || (navigator.hardwareConcurrency || 1) < 4) return;
  const w = helper = new Worker(new URL('./finder-worker.js', import.meta.url), { type: 'module' });
  w.onerror = giveUp; w.onmessage = ({ data: m }) => { if (m.type === 'ready') worker.postMessage({ type: 'split' }); else if (m.type === 'model-error') giveUp(); else if (m.type !== 'model') take(m); };
  w.postMessage({ type: 'load', ...MODEL });
};
function take(m) {
  const i = m.id && every().find(x => x.id === m.id);
  if (i && m.type === 'thumb') Object.assign(i, { url: URL.createObjectURL(m.thumb), thumb: m.thumb, made: true, w: m.w, h: m.h, state: 'seen' });
  if (i && m.type === 'photo') Object.assign(i, { v: m.v, state: 'read' });
  if (i && m.type === 'photo-error') i.state = 'failed';
  if (i && m.type !== 'thumb') remember(i);
  if (!left()) dismiss(); changed(); if (m.type !== 'model') awake();
}
function boot() {
  if (!worker) {
    worker = new Worker(new URL('./finder-worker.js', import.meta.url), { type: 'module' });
    worker.onerror = () => { album.model.state = 'failed'; changed(); };
    worker.onmessage = ({ data: m }) => {
      if (m.type === 'model') Object.assign(album.model, { state: m.loaded < m.total ? 'loading' : 'opening', loaded: m.loaded });
      if (m.type === 'ready') { album.model.state = 'ready'; assist(); try { localStorage.setItem('finder', MODEL.size); } catch { /* 저장을 막은 브라우저 */ } }
      if (m.type === 'handed') for (const p of m.photos) { if (helper) handed.add(p.id); (helper || worker).postMessage({ ...p, type: 'photo' }, p.px ? [p.px.buffer] : []); }
      if (m.type === 'model-error') album.model.state = 'failed';
      take(m);
    };
  }
  if (!['ready', 'loading', 'opening'].includes(album.model.state)) { Object.assign(album.model, { state: 'loading', loaded: 0 }); worker.postMessage({ type: 'load', ...MODEL }); }
}
export const retry = boot; export const downloaded = () => { try { return localStorage.getItem('finder') === String(MODEL.size); } catch { return false; } };
// 이미 고른 내 사진이 있으면 지우지 않고 더한다. 같은 파일을 다시 고르면 한 장만 둔다
export async function useFiles(files) {
  const mine = album.source === 'phone' ? album.items.filter(i => i.state !== 'failed') : []; if (!mine.length) clear(); else { files = files.filter(f => !mine.some(i => i.file.name === f.name && i.file.size === f.size && i.file.lastModified === f.lastModified)); for (const i of album.items) if (i.state === 'failed') store.del('photos', i.id); }
  album.source = 'phone'; loadKinds().then(changed, changed);
  const at = Date.now(), added = files.map((f, n) => ({ id: store.newId(), at: at + n, animal: album.owner, file: f, state: 'waiting' }));
  album.items = [...mine, ...added]; for (const i of added) store.put('photos', { ...i }); compute(added); changed();
}
export const best = (kind, species) => album.kinds ? top(album.items.filter(i => i.v), album.kinds, kind, species) : [];
// 공개용 사진. 위치 정보 같은 촬영 기록은 다시 그리면서 사라진다
export async function forPostcard(src, max = 1200) {
  const blob = src instanceof Blob ? src : await (await fetch(src)).blob(), b = await createImageBitmap(blob, { imageOrientation: 'from-image' }), k = Math.min(1, max / Math.max(b.width, b.height));
  const c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); b.close();
  return { blob: await new Promise(r => c.toBlob(r, 'image/jpeg', .86)), w: c.width, h: c.height };
}
