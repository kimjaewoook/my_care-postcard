// 시간당 후원 3건 제한이 중단 뒤에도 유지되는지 확인. 사용: CHROME=.. node test/limit.mjs
import { chromium } from 'playwright-core'; import { server } from '../server.mjs'; import assert from 'node:assert';
await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port + '/', b = await chromium.launch({ executablePath: process.env.CHROME }), p = await b.newPage({ viewport: { width: 360, height: 740 } }), err = []; p.setDefaultTimeout(15000); p.on('pageerror', e => err.push(e.message));
await p.goto(base); await p.waitForSelector('.acts');
for (let i = 0; i < 4; i++) {
  await p.goto(base + '#/support/biscuit'); await p.waitForSelector('#who'); await p.fill('#who', 'Friend ' + i); await p.click('.form button[type=submit]');
  if (i === 3) { await p.waitForFunction(() => /last hour/.test(document.querySelector('main').innerText)); break; }
  await p.waitForFunction(() => location.hash.startsWith('#/thanks/')); await p.waitForSelector('.stop button'); await p.click('.stop button'); await p.waitForTimeout(200); await p.locator('.stop button', { hasText: 'Cancel' }).first().click(); await p.waitForFunction(() => !document.querySelector('.stop'));
}
await p.reload(); await p.waitForSelector('#who'); await p.fill('#who', 'Friend 9'); await p.click('.form button[type=submit]'); await p.waitForFunction(() => /last hour/.test(document.querySelector('main').innerText));
assert.deepEqual(err, []); console.log('확인 중단하거나 새로고침해도 시간당 3건 제한 유지'); await b.close(); server.close();
