// 동물, 엽서, 후원자를 이 브라우저에만 저장한다
const open = () => new Promise((ok, no) => { const r = indexedDB.open('care-postcard', 3); r.onupgradeneeded = () => { for (const s in mem) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let db; const mem = { animals: new Map(), cards: new Map(), people: new Map(), drafts: new Map(), photos: new Map() };
const run = async (s, mode, f) => { db ??= await open(); return new Promise((ok, no) => { const t = db.transaction(s, mode), q = f(t.objectStore(s)); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
export async function start(seed) {
  try { for (const s in mem) for (const x of await run(s, 'readonly', o => o.getAll())) mem[s].set(x.id, x); } catch { /* 저장을 막은 브라우저에서는 화면을 닫을 때까지만 남는다 */ }
  if (!mem.animals.size) await seed();
}
let show = (s, x) => x; export const localize = f => { show = f; }; // 견본 글은 저장한 언어가 아니라 지금 화면 언어로 보인다
export const all = s => [...mem[s].values()].sort((a, b) => a.at - b.at).map(x => show(s, x));
export const get = (s, id) => mem[s].has(id) ? show(s, mem[s].get(id)) : undefined;
export async function del(s, id) { mem[s].delete(id); await run(s, 'readwrite', o => o.delete(id)).catch(() => {}); }
export async function put(s, x) { mem[s].set(x.id, x); await run(s, 'readwrite', o => o.put(x)).catch(() => {}); return x; }
export async function reset() { for (const s in mem) { mem[s].clear(); await run(s, 'readwrite', o => o.clear()).catch(() => {}); } }
export const newId = () => Math.random().toString(36).slice(2, 10);
