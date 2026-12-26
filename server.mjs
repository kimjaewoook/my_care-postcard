// 로컬 확인용 정적 파일 서버. 배포용이 아님.
import http from 'node:http'; import { createReadStream } from 'node:fs'; import { stat } from 'node:fs/promises'; import path from 'node:path';
const root = process.env.ROOT || path.join(import.meta.dirname, 'public'); // ROOT는 고치는 중인 사본을 확인할 때만 쓴다
const type = { html:'text/html; charset=utf-8', js:'text/javascript', mjs:'text/javascript', css:'text/css', json:'application/json', wasm:'application/wasm', jpg:'image/jpeg', svg:'image/svg+xml' };
export const server = http.createServer(async (q, r) => {
  try {
    const rel = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const test = process.env.TEST_DIR && rel.startsWith('/__f/'), top = test ? path.resolve(process.env.TEST_DIR) : root; // TEST_DIR은 테스트에서만 쓴다
    const f = path.join(top, test ? rel.slice(5) : rel === '/' ? 'index.html' : rel);
    if (!f.startsWith(top + path.sep)) throw 0;
    const s = await stat(f); if (!s.isFile()) throw 0;
    r.writeHead(200, { 'content-type': type[path.extname(f).slice(1)] || 'application/octet-stream', 'content-length': s.size, 'cache-control': 'no-cache', ...(process.env.NO_ISOLATE ? {} : { 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' }), 'cross-origin-resource-policy': 'same-origin' });
    const bps = +process.env.MBPS * 125000; // 테스트용 통신 속도 제한
    if (!bps) return createReadStream(f).pipe(r);
    for await (const c of createReadStream(f, { highWaterMark: 65536 })) { r.write(c); await new Promise(k => setTimeout(k, c.length / bps * 1000)); }
    r.end();
  } catch { r.writeHead(404); r.end('not found'); }
});
if (process.argv[1] === import.meta.filename) { const p = +process.env.PORT || 8791; server.listen(p, '127.0.0.1', () => console.log('http://127.0.0.1:' + p)); }
