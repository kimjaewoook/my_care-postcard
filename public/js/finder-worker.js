// 사진 한 장씩 읽어 값을 계산한다. 사진은 이 기기 밖으로 나가지 않는다.
import * as ort from '../vendor/ort.wasm.min.mjs';
ort.env.wasm.wasmPaths = new URL('../vendor/', import.meta.url).href;
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) >> 1)) : 1;
ort.env.logLevel = 'error';
let session, loading;

const CACHE = 'care-postcard-model-v5';
// 받은 조각은 저장소로 바로 흘려 보내고 다시 읽어, 메모리에 같은 값이 여러 벌 남지 않게 한다
async function fill(url, buf, at, onBytes) {
  const pull = async (r, count) => { const rd = r.body.getReader(); let n = at; for (;;) { const { done, value } = await rd.read(); if (done) return n; if (n + value.length > buf.length) throw new Error('model size'); buf.set(value, n); n += value.length; if (count) onBytes(value.length); } };
  const store = await caches.open(CACHE).catch(() => null), hit = await store?.match(url).catch(() => null); if (hit) return pull(hit, true);
  const get = async () => { const r = await fetch(url); if (!r.ok) throw new Error('model ' + r.status); return r; };
  let seen = 0;
  if (store) try {
    const r = await get(), count = new TransformStream({ transform(c, k) { seen += c.length; onBytes(c.length); k.enqueue(c); } });
    await store.put(url, new Response(r.body.pipeThrough(count))); const saved = await store.match(url); if (saved) return await pull(saved, false);
  } catch { onBytes(-seen); } // 저장 공간이 없으면 저장하지 않고 받는다
  return pull(await get(), true);
}
async function load({ graph, parts, size }) {
  for (const k of await caches.keys().catch(() => [])) if (k.startsWith('care-') && k !== CACHE) await caches.delete(k);
  let buf = new Uint8Array(size), got = 0, at = 0;
  for (const u of parts) at = await fill(u, buf, at, k => { got += k; postMessage({ type: 'model', loaded: got, total: size }); });
  if (at !== size) { await caches.delete(CACHE).catch(() => {}); throw new Error('model size'); }
  const g = await fetch(graph); if (!g.ok) throw new Error('model ' + g.status);
  session = await ort.InferenceSession.create(new Uint8Array(await g.arrayBuffer()), { executionProviders: ['wasm'], externalData: [{ path: 'vision.data', data: buf }], extra: { session: { disable_prepacking: '1' } } });
  buf = null; postMessage({ type: 'ready' });
}

// PIL의 BILINEAR 축소와 같은 방식(가로 먼저, 세로 다음, 8비트 반올림)
function weights(inp, out) {
  const scale = inp / out, sup = Math.max(scale, 1), res = [];
  for (let i = 0; i < out; i++) {
    const c = (i + .5) * scale, a = Math.max(0, Math.trunc(c - sup + .5)), b = Math.min(inp, Math.trunc(c + sup + .5));
    const w = []; let s = 0; for (let x = a; x < b; x++) { const v = Math.max(0, 1 - Math.abs((x + .5 - c) / sup)); w.push(v); s += v; }
    res.push([a, w.map(v => v / s)]);
  } return res;
}
function resize224(d, W, H) {
  const N = 224, wx = weights(W, N), wy = weights(H, N), t = new Uint8ClampedArray(N * H * 3), o = new Float32Array(3 * N * N);
  for (let y = 0; y < H; y++) for (let x = 0; x < N; x++) { const [a, w] = wx[x]; let r = 0, g = 0, b = 0;
    for (let k = 0; k < w.length; k++) { const p = (y * W + a + k) * 4; r += d[p] * w[k]; g += d[p + 1] * w[k]; b += d[p + 2] * w[k]; }
    const q = (y * N + x) * 3; t[q] = r; t[q + 1] = g; t[q + 2] = b; }
  for (let y = 0; y < N; y++) { const [a, w] = wy[y]; for (let x = 0; x < N; x++) for (let c = 0; c < 3; c++) {
    let s = 0; for (let k = 0; k < w.length; k++) s += t[((a + k) * N + x) * 3 + c] * w[k];
    o[c * N * N + y * N + x] = Math.round(s) / 127.5 - 1; } }
  return o;
}

async function read(blob) {
  // 큰 사진은 줄이면서 읽어 메모리를 아낀다
  const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image', ...(blob.size > 7e5 ? { resizeWidth: 900, resizeQuality: 'high' } : {}) });
  const k = Math.min(1, 640 / Math.max(bmp.width, bmp.height)), W = Math.max(1, Math.round(bmp.width * k)), H = Math.max(1, Math.round(bmp.height * k));
  const cv = new OffscreenCanvas(W, H), cx = cv.getContext('2d', { willReadFrequently: true });
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H); cx.imageSmoothingQuality = 'high'; cx.drawImage(bmp, 0, 0, W, H); bmp.close();
  const px = resize224(cx.getImageData(0, 0, W, H).data, W, H);
  return { px, thumb: await cv.convertToBlob({ type: 'image/jpeg', quality: .85 }), w: W, h: H };
}
async function embed(px) {
  const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', px, [1, 3, 224, 224]) }, ['pooler_output']);
  const v = Float32Array.from(out.pooler_output.data); let s = 0; for (const x of v) s += x * x; s = Math.sqrt(s); for (let i = 0; i < v.length; i++) v[i] /= s;
  return v;
}

// 모델이 준비되기 전에는 작은 사진부터 만들고, 준비되면 읽어 둔 사진부터 계산한다
let unread = [], waiting = [], busy = false;
async function pump() {
  if (busy) return; busy = true;
  for (;;) {
    if (session && waiting.length) { const m = waiting.shift(); try { const v = await embed(m.px); postMessage({ type: 'photo', id: m.id, v }, [v.buffer]); } catch (e) { postMessage({ type: 'photo-error', id: m.id, error: String(e) }); } }
    else if (unread.length) { const m = unread.shift(); try { const { px, ...r } = await read(m.blob); waiting.push({ id: m.id, px }); postMessage({ type: 'thumb', id: m.id, ...r }); } catch (e) { postMessage({ type: 'photo-error', id: m.id, error: String(e) }); } }
    else break;
    await new Promise(r => setTimeout(r)); // 취소와 추가 사진을 받을 틈
  }
  busy = false;
}
onmessage = ({ data: m }) => {
  if (m.type === 'load') { if (m.threads) ort.env.wasm.numThreads = m.threads; if (!session) loading ??= load(m).then(pump).catch(e => { loading = null; postMessage({ type: 'model-error', error: String(e) }); }); }
  if (m.type === 'photo') { (m.px ? waiting : unread).push(m); pump(); }
  if (m.type === 'split') { // 남은 사진의 절반을 도우미에게 넘긴다
    const w = waiting.splice(waiting.length >> 1), u = unread.splice(unread.length >> 1);
    postMessage({ type: 'handed', photos: [...w, ...u] }, w.map(x => x.px.buffer)); }
  if (m.type === 'clear') { const keep = p => !m.ids.includes(p.id); unread = unread.filter(keep); waiting = waiting.filter(keep); }
};
