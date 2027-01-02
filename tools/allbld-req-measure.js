/* 건물 지도를 켰을 때 한 사람이 건물 파일을 몇 번 받는지 실제 화면으로 재기(서버 요청 한도·요금 계산의 바탕)
   실행: node tools/allbld-req-measure.js   — 서버가 실제로 받은 요청을 셈. 브라우저 보관(캐시)은 실제 서버와 같은 시간으로 켬. 어느 칸을 물어도 파일이 있다고 답함(가장 많이 받는 경우)
   뒤쪽은 같은 계산(assets/allbld-core.js tilesIn)으로 아무 자리에서나 시작했을 때의 평균 — 칸 경계에 걸리면 더 받기 때문 */
'use strict';
const F = require('./allbld-fixture.js'), C = require('../assets/allbld-core.js'), sleep = ms => new Promise(r => setTimeout(r, ms));
const VP = { PC: { viewport: { width: 1366, height: 768 } }, 휴대폰: { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } };
const AT = { '서울 강남(밀집)': [37.5008, 127.0365], '서울 종로(밀집)': [37.5704, 126.9920], '경북 의성(지방)': [36.3527, 128.6970], '전남 해남(지방)': [34.5735, 126.5993] };
(async () => {
  const pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'), br = await pw.chromium.launch({ args: ['--proxy-server=direct://', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'] });      // route 를 쓰면 브라우저 보관이 꺼져서, 밖 주소는 이름 풀이에서 막음
  for (const k of Object.keys(VP)) for (const nm of Object.keys(AT)) {
    const s = await F.serve({ on: true, every: true, cache: true }), ctx = await br.newContext(Object.assign({ serviceWorkers: 'block' }, VP[k])), p = await ctx.newPage(), [lat, lng] = AT[nm], out = []; let n = 0;
    const B = () => s.hits.filter(u => /^\/bld\//.test(u)), step = async (t, f) => { await f(); await sleep(2200); const a = B(); out.push(`${t} ${a.length - n}`); n = a.length; };
    const see = (a, b, z) => p.evaluate(([a, b, z]) => __H.MAP.setView(a, b, z), [a, b, z]), move = async (dx, dy) => { const c = await p.evaluate(() => { const r = document.getElementById('map').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; }); await p.mouse.move(c[0], c[1]); await p.mouse.down(); await p.mouse.move(c[0] - dx * c[2], c[1] - dy * c[3], { steps: 8 }); await p.mouse.up(); await sleep(700); };
    await p.addInitScript(() => { try { localStorage.setItem('jdj_fb_hint', '1'); } catch (e) {} let v; Object.defineProperty(window, 'JDJ_ALLBLD', { configurable: true, get: () => v, set: x => { const s = x.start; x.start = h => (window.__H = h, window.__AB = s(h)); v = x; } }); });
    await step('멀리서 열기(확대 14)', async () => { await p.goto(`${s.url}?lat=${lat}&lng=${lng}&z=14`, { waitUntil: 'load' }); await p.waitForFunction(() => window.__H); });
    await step('동네까지 확대(18)', () => see(lat, lng, 18)); await step('한 단계 축소(17)', () => see(lat, lng, 17));
    await step('끌어서 옮기기 5번(17, 화면 3분의 1씩)', async () => { for (const d of [[.33, 0], [.33, 0], [0, .33], [0, .33], [-.33, 0]]) await move(...d); });
    await step('왔던 곳으로', () => see(lat, lng, 18)); await step('다른 동네로(약 6km)', () => see(lat + .04, lng + .05, 18));
    await step('지역+이름 찾기', async () => { await p.fill('#q', '강남구 가짜빌라'); await sleep(2500); await p.evaluate(() => { const b = document.querySelector('#sres [data-ab-go]'); if (b) b.click(); }); });
    await step('전국 이름 찾기', async () => { await p.fill('#q', '가짜아파트'); await sleep(2500); await p.evaluate(() => { const b = document.querySelector('#sres [data-ab-all]'); if (b) b.click(); }); });
    await p.fill('#q', ''); const tot = n; await step('다시 열어 같은 동네', async () => { await p.goto(`${s.url}?lat=${lat}&lng=${lng}&z=18`, { waitUntil: 'load' }); await p.waitForFunction(() => window.__H); });
    console.log(`${k} · ${nm}: 모두 ${tot} | ${out.join(' · ')} | 지도 칸 ${B().filter(u => /\/t\//.test(u)).length}`); await ctx.close(); s.close();
  }
  await br.close();
  /* 아무 자리 2만 곳 평균 */
  let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  for (const k of Object.keys(VP)) for (const z of [17, 18]) { const { width: w, height: h } = VP[k].viewport, px = 2 ** C.Z / (256 * 2 ** z); let t = 0, mx = 0; for (let i = 0; i < 20000; i++) { const la = 34.5 + rnd() * 3.4, ln = 126.5 + rnd() * 2.6, x = C.wx(ln), y = C.wy(la), dx = w * px / 2, dy = h * px / 2, a = C.toLL(0, 0, (x - dx) * C.EXT, (y - dy) * C.EXT), b = C.toLL(0, 0, (x + dx) * C.EXT, (y + dy) * C.EXT), m = C.tilesIn({ w: a.lng, e: b.lng, n: a.lat, s: b.lat }).length; t += m; mx = Math.max(mx, m); } console.log(`아무 자리 2만 곳 · ${k} 확대 ${z}: 한 화면 평균 ${(t / 20000).toFixed(2)}칸 · 가장 많을 때 ${mx}칸`); }
})();
