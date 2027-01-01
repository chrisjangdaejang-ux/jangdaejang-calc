/* 가장 붐비는 지도 칸을 여는 시간과 메모리 재기(실제 칸 크기를 받으면 N 에 그 건물 수를 넣어 다시 잼)
   실행: node tools/allbld-heavy-measure.js [건물 수…]   기본 5000 12000 24000 40000. CPU=4 (휴대폰 흉내로 4배 느리게, 1이면 그대로)
   실제 휴대폰이 아니라 컴퓨터의 브라우저를 느리게 한 값이므로, 실제 기기 확인을 대신하지 않음 */
'use strict';
const F = require('./allbld-fixture.js'), zlib = require('zlib'), sleep = ms => new Promise(r => setTimeout(r, ms));
const NS = process.argv.slice(2).map(Number).filter(Boolean), CPU = +process.env.CPU || 4;
(async () => {
  const pw = require(process.env.PLAYWRIGHT_PATH || 'playwright');
  for (const n of NS.length ? NS : [5000, 12000, 24000, 40000]) {
    const br = await pw.chromium.launch({ args: ['--proxy-server=direct://', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
    const T = F.sample(n).tile, js = JSON.stringify(T), kb = Math.round(zlib.gzipSync(js).length / 1024), pts = T.r.reduce((s, r) => s + r[T.k.indexOf('p')].length / 2, 0);
    const s = await F.serve({ on: true, n }), ctx = await br.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.625 }), p = await ctx.newPage(), cd = await ctx.newCDPSession(p); let err = ''; p.on('pageerror', e => { err = String(e); }); p.on('crash', () => { err = '화면이 죽음'; });
    await p.addInitScript(() => { try { localStorage.setItem('jdj_fb_hint', '1'); } catch (e) {} window.__long = []; new PerformanceObserver(l => l.getEntries().forEach(e => window.__long.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }); let v; Object.defineProperty(window, 'JDJ_ALLBLD', { configurable: true, get: () => v, set: x => { const st = x.start; x.start = h => (window.__H = h, window.__AB = st(h)); v = x; } }); });
    const mem = async () => { await cd.send('HeapProfiler.collectGarbage'); return +(((await cd.send('Runtime.getHeapUsage')).usedSize) / 1048576).toFixed(1); };
    await p.goto(`${s.url}?lat=${F.AT.lat}&lng=${F.AT.lng}&z=15`, { waitUntil: 'load' }); await p.waitForFunction(() => window.__AB); await sleep(2500); const m0 = await mem(); await cd.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    const ms = await p.evaluate(at => new Promise(ok => { window.__long.length = 0; const t = performance.now(); __H.MAP.setView(at.lat, at.lng, 17); (function w() { const x = __AB.stat(); if (x.n > 20 && !x.wait || performance.now() - t > 60000) requestAnimationFrame(() => ok(Math.round(performance.now() - t))); else setTimeout(w, 20); })(); }), F.AT);
    const long = await p.evaluate(() => Math.max(0, ...window.__long)), st = await p.evaluate(() => __AB.stat()); const pan = []; for (let i = 0; i < 6; i++) { await p.evaluate(([a, i]) => __H.MAP.setView(a.lat + .0006 * i, a.lng + .0006 * i, 17), [F.AT, i]); await sleep(900); pan.push(await p.evaluate(() => __AB.stat().draw)); }
    const tap = await p.evaluate(at => { const t = performance.now(); __AB.tap(at); return Math.round(performance.now() - t); }, { lat: F.AT.lat + .0031, lng: F.AT.lng + .0031 });
    await cd.send('Emulation.setCPUThrottlingRate', { rate: 1 }); const m1 = await mem();
    console.log(`${n.toLocaleString()}동(꼭짓점 평균 ${(pts / T.r.length).toFixed(1)}) · 파일 ${kb}KB(푼 크기 ${(js.length / 1048576).toFixed(1)}MB) · 확대해서 그려질 때까지 ${ms}ms · 화면이 한 번에 가장 오래 멈춘 시간 ${long}ms · 옮길 때 그리기 ${Math.min(...pan)}~${Math.max(...pan)}ms · 누르기 ${tap}ms · 화면에 그린 건물 ${st.n} · 메모리 ${m0}→${m1}MB${err ? ' · 오류 ' + err : ''}`);
    await br.close(); s.close();
  }
})();
