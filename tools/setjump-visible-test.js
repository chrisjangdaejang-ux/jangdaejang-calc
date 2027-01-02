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
    const d = await p.evaluate(() => ({ over: (e => e.scrollWidth - e.clientWidth)(document.getElementById('setJump')), w: document.documentElement.scrollWidth, ic: getComputedStyle(document.querySelector('.jtab a.jt-c.on .jt-o svg')).stroke, bg: getComputedStyle(document.querySelector('.jtab a.jt-c.on .jt-o')).backgroundColor }));   /* 2027-01-02 합격 디자인: 동그라미 없이 민트 선 그림 — 그림 색이 바탕과 구별되는지(민트 그림 + 투명 바탕) */
    if (!err && d.w === w && d.over <= 0 && d.ic === 'rgb(8, 127, 96)' && d.bg === 'rgba(0, 0, 0, 0)') ok++; else { bad++; console.log('  실패: 폭', w, err, JSON.stringify(d)); } await c.close();
  }
  /* PC: 대화가 아래로 내려가 있어도 오른쪽 설정 칸의 [맞춤 소식 받기]가 머리줄에 가리지 않고 바로 눌림(스크롤 없이) */
  for (const h of [700, 900]) {
    const c = await b.newContext({ viewport: { width: 1280, height: h }, serviceWorkers: 'block' }), p = await c.newPage(); await c.route(u => !/^http:\/\/localhost/.test(u.href), r => r.abort());
    await p.goto('http://localhost:' + srv.address().port + '/assistant/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
    const v = await p.evaluate(async () => { const l = document.querySelector('#chat .gch-log'); for (let i = 0; i < 30; i++) { const d = document.createElement('div'); d.className = 'gb bot'; d.textContent = '시험 글 '.repeat(60); l.appendChild(d); } scrollTo(0, document.documentElement.scrollHeight / 2); await new Promise(r => setTimeout(r, 500));
      const e = document.getElementById('subOn'), r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), s = document.getElementById('side').getBoundingClientRect(); return { y: scrollY, hit: !!t && (t === e || e.contains(t)), bottom: s.bottom <= innerHeight + 1 }; });
    if (v.hit && v.bottom && v.y > 300) ok++; else { bad++; console.log('  실패: PC', h, JSON.stringify(v)); } await c.close();
  }
  await b.close(); srv.close(); console.log(`setjump-visible: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
