/* 휴대폰 첫 화면 겹침 시험 (전체 점검 12/25 P1 — '홈 화면에 추가하세요' 배너·'틀린 내용이나…' 말풍선·'의견 보내기' 단추가 한꺼번에 떠서 메뉴·지도를 가리던 것)
   ① 첫 방문: 홈 화면 추가 배너 없음 · 안내 말풍선이 떠 있는 동안 '의견' 단추 숨김(한 번에 하나)
   ② 두 번째 방문: 배너가 뜨고, 떠 있는 동안 '의견' 단추·말풍선 숨김
   ③ 배너를 닫으면 다시 방문해도 안 뜸
   ④ 지도: '의견' 단추는 작은 아이콘(40px)이고 확대·축소·내 위치 단추와 위쪽 메뉴를 가리지 않음, 안내 말풍선 없음
   실행: node tools/overlay-one-test.js */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const done = () => { console.log(`한 번에 하나만(첫 화면 겹침): ${pass}개 통과, ${fail}개 실패`); process.exitCode = fail ? 1 : 0; };

(async () => {
  /* 코드 */
  const pj = fs.readFileSync(path.join(ROOT, 'assets/pwa.js'), 'utf8'), rj = fs.readFileSync(path.join(ROOT, 'assets/report.js'), 'utf8');
  check('pwa.js: 첫 방문 안 띄움(visits < 2)·닫으면 다시 안 뜸(FOREVER)', /visits < 2/.test(pj) && /close\(FOREVER\)/.test(pj) && !/onclick = \(\) => { close\((7|30)\)/.test(pj));
  check('report.js: 배너가 떠 있으면 단추·말풍선 숨김 / 말풍선이 떠 있으면 단추 숨김', /body\.jdjpwa-on #jrp-tab/.test(rj) && /body\.jrp-hinting #jrp-tab/.test(rj));

  let pw = null; try { pw = require('playwright'); } catch (e) {}
  if (!pw) { console.log('playwright 없음 — 화면 확인 건너뜀'); return done(); }
  const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
    let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/`;
  let br; try { br = await pw.chromium.launch(); } catch (e) { console.log('브라우저 실행 불가 — 화면 확인 건너뜀'); srv.close(); return done(); }
  const UA = 'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
  const state = () => ({
    pwa: !!document.querySelector('.jdjpwa'), hint: !!document.getElementById('jrp-hint'),
    tab: (() => { const b = document.getElementById('jrp-tab'); return !!(b && getComputedStyle(b).display !== 'none' && b.getClientRects().length); })(),
    hide: localStorage.getItem('jdj_pwa_hide'), visits: localStorage.getItem('jdj_visits')
  });
  const shown = s => [s.pwa, s.hint, s.tab].filter(Boolean).length;
  try {
    const ctx = await br.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, userAgent: UA, serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    /* ① 첫 방문 */
    let p = await ctx.newPage();
    await p.goto(base, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(3200);
    let s = await p.evaluate(state);
    check('① 첫 방문 3초: 말풍선이 뜨면 단추는 숨김(보이는 것 하나)', shown(s) === 1, s);
    await p.waitForTimeout(10500);
    s = await p.evaluate(state);
    check('① 첫 방문 13초: 홈 화면 추가 배너 없음 · 보이는 것 하나', !s.pwa && shown(s) === 1 && s.visits === '1', s);
    await p.close();
    /* ② 두 번째 방문(새 창 = 새 방문) */
    p = await ctx.newPage();
    await p.goto(base, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(13500);
    s = await p.evaluate(state);
    check('② 두 번째 방문: 홈 화면 추가 배너가 뜨고 단추·말풍선은 숨김', s.pwa && !s.tab && !s.hint && s.visits === '2', s);
    await p.click('.jdjpwa .x'); await p.waitForTimeout(300);
    s = await p.evaluate(state);
    check('② 배너를 닫으면 단추가 다시 보임', !s.pwa && s.tab && +s.hide > Date.now() + 3000 * 864e5, s);
    await p.close();
    /* ③ 닫은 뒤 다시 방문 */
    p = await ctx.newPage();
    await p.goto(base, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(13500);
    s = await p.evaluate(state);
    check('③ 닫은 뒤 세 번째 방문: 배너 다시 안 뜸', !s.pwa && s.tab, s);
    await p.close();
    await ctx.close();
    /* ④ 지도(첫 방문) */
    for (const w of [360, 412]) {
      const c2 = await br.newContext({ viewport: { width: w, height: 820 }, isMobile: true, hasTouch: true, userAgent: UA, serviceWorkers: 'block' });
      await c2.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
      const q = await c2.newPage();
      await q.goto(base + 'map/', { waitUntil: 'domcontentloaded' });
      await q.waitForTimeout(3500);
      const m = await q.evaluate(() => {
        const b = document.getElementById('jrp-tab'), ms = document.querySelector('.mside');
        const R = b && b.getBoundingClientRect(), M = ms && ms.getBoundingClientRect();
        const ov = (a, c) => a && c && a.right > c.left + 1 && a.left < c.right - 1 && a.bottom > c.top + 1 && a.top < c.bottom - 1;
        const fabs = [...document.querySelectorAll('.mside .fab')].map(e => e.getBoundingClientRect());
        const head = [...document.querySelectorAll('header, .mtop, .mbar')].map(e => e.getBoundingClientRect()).filter(q => q.height && q.top < innerHeight * 0.5);
        return { w: R && Math.round(R.width), cls: b && b.className, hint: !!document.getElementById('jrp-hint'), side: !!(M && M.height),
          hitFab: fabs.some(f => ov(R, f)), hitHead: head.some(h => ov(R, h)), r: R && [Math.round(R.left), Math.round(R.top), Math.round(R.right), Math.round(R.bottom)], m: M && [Math.round(M.left), Math.round(M.top), Math.round(M.right), Math.round(M.bottom)] };
      });
      check(`④ 지도 ${w}px: '의견' 단추는 작은 아이콘(40px)`, m.w === 40 && /jrp-map/.test(m.cls), m);
      check(`④ 지도 ${w}px: 확대·축소·내 위치 단추와 위쪽 메뉴를 가리지 않음`, m.side && !m.hitFab && !m.hitHead, m);
      check(`④ 지도 ${w}px: 안내 말풍선 없음`, !m.hint, m);
      await c2.close();
    }
  } catch (e) { check('화면 시험 실행', false, String(e && e.message || e).slice(0, 300)); }
  await br.close(); srv.close();
  done();
})();
