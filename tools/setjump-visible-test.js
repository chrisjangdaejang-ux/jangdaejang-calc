/* 휴대폰에서 ⚙ 설정이 눈에 보이고 눌리는지 — 실행: node tools/setjump-visible-test.js (12/28 화면 정리 때 머리줄 묶음을 통째로 숨겨 설정·알림 켜기에 갈 수 없던 것) */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
let PW; try { PW = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) { console.log('playwright 없음 — 건너뜀'); process.exit(0); }
const MT = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml' };
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': (MT[f.split('.').pop()] || 'application/octet-stream') + ';charset=utf-8' }); fs.createReadStream(f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await PW.chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}); let ok = 0, bad = 0;
  for (const w of [320, 360, 390, 412, 500, 768]) {
    const c = await b.newContext({ viewport: { width: w, height: 800 }, serviceWorkers: 'block' }), p = await c.newPage(); await c.route(u => !/^http:\/\/localhost/.test(u.href), r => r.abort());
    await p.goto('http://localhost:' + srv.address().port + '/assistant/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500); let err = '';
    try { await p.click('#setJump', { timeout: 4000 }); await p.waitForTimeout(700); await p.click('#subOn', { trial: true, timeout: 4000 }); } catch (e) { err = String(e.message).slice(0, 200); }
    const d = await p.evaluate(() => ({ over: (e => e.scrollWidth - e.clientWidth)(document.getElementById('setJump')), w: document.documentElement.scrollWidth, ic: getComputedStyle(document.querySelector('.jtab a.jt-c.on .jt-o svg')).stroke }));
    if (!err && d.w === w && d.over <= 0 && /255, 255, 255/.test(d.ic)) ok++; else { bad++; console.log('  실패: 폭', w, err, JSON.stringify(d)); } await c.close();
  }
  await b.close(); srv.close(); console.log(`setjump-visible: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
