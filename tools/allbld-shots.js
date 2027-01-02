/* 실제 전국 건물 자료를 붙인 화면 그림과 시간(대표 2027-01-02 '동별로만 나오고 건물별로 안 나온다'가 풀리는지) — 지역 8곳 × PC·휴대폰 × 켜기 전·뒤
   실행: node tools/allbld-shots.js <건물 자료 폴더들(시·도마다 하나, 쉼표로)> <공개 자료 data 폴더> <그림 폴더>
   볼 자리는 사람이 고르지 않고 자료에서 그 유형 건물이 가장 모인 곳을 셈. 그림에는 실제 이름·지번이 보이므로 비공개 보관함에만 두고, 화면 기록에는 건수와 시간만 적음.
   배경 지도는 나오지 않음(지도 서비스 열쇠 없이 돌림). 시간은 이 컴퓨터 안의 서버라 인터넷으로 받는 시간은 빠져 있음. 건물이 하나하나 그려지지 않거나 눌러도 카드가 안 열리는 곳이 있으면 실패(1) */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), C = require('../assets/allbld-core.js'), ROOT = path.join(__dirname, '..');
const AREAS = [['강남구', '11680', ['bld']], ['읍·면(영양군)', '47760', ['house']], ['섬(옹진군)', '28720', ['house']], ['제주시', '50110', ['house', 'villa', 'apt']], ['농촌(김제시)', '52210', ['house', 'fac']], ['공장 지역(시흥시)', '41390', ['fac']], ['대단지(송파구)', '11710', ['apt']], ['통건물 거리(성동구)', '11200', ['bld']]];
const VP = { pc: { viewport: { width: 1366, height: 768 } }, ph: { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } };
const rd = p => JSON.parse(zlib.gunzipSync(fs.readFileSync(p)).toString('utf8')), sleep = ms => new Promise(r => setTimeout(r, ms));
/** 그 유형 건물이 가장 모인 곳(약 100m 칸)의 건물 하나 → {lat, lng, n} */
function spot(rows, ks) { const M = new Map(); for (const r of rows) { if (!ks.includes(r[6]) || !C.sure(r[8])) continue; const k = Math.round(r[5] * 1000) + '|' + Math.round(r[4] * 800); (M.get(k) || M.set(k, []).get(k)).push(r); }
  let b = null; for (const v of M.values()) if (!b || v.length > b.length) b = v; if (!b) return null; const a = (i, q) => q.reduce((s, r) => s + r[i], 0) / q.length, y = a(5, b), x = a(4, b), r = b.slice().sort((p, q) => Math.hypot(p[5] - y, p[4] - x) - Math.hypot(q[5] - y, q[4] - x))[0]; return { lat: r[5], lng: r[4], id: r[0], n: b.length }; }
function serve(dirs, data, on) {
  const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' }, cnt = { sgg: {} }; for (const d of dirs) Object.assign(cnt.sgg, JSON.parse(fs.readFileSync(path.join(d, 'count.json'), 'utf8')).sgg);
  const safe = (root, u) => { const f = path.join(root, u); return f.startsWith(root + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile() ? f : null; };
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), end = (c, t, b) => { r.writeHead(c, { 'content-type': t }); r.end(b); }; let m;
    if (u === '/bld/current.json') return end(200, 'application/json', '{"v":"real","g":"a","n":1}');
    if ((m = /^\/bld\/a0\/real\/(.*)$/.exec(u))) { if (m[1] === 'ok.json') return end(200, 'application/json', '{"v":"real","i":0,"n":1}'); if (m[1] === 'count.json') return end(200, 'application/json', JSON.stringify(cnt));
      const L = dirs.map(d => safe(d, m[1])).filter(Boolean); if (!L.length) return end(404, 'text/plain', ''); if (L.length === 1) return end(200, 'application/gzip', fs.readFileSync(L[0])); const A = L.map(rd); return end(200, 'application/gzip', zlib.gzipSync(JSON.stringify({ k: A[0].k, r: [].concat(...A.map(x => x.r)) }))); }
    if ((m = /^\/jangdaejang-data\/data\/(.*)$/.exec(u))) { const f = safe(data, m[1]); return f ? end(200, 'application/json', fs.readFileSync(f)) : end(404, 'text/plain', ''); }
    if (!u.startsWith('/jangdaejang-calc/')) return end(404, 'text/plain', ''); const f = safe(ROOT, u.slice(18) + (u.endsWith('/') ? 'index.html' : '')); if (!f) return end(404, 'text/plain', ''); let b = fs.readFileSync(f);
    if (/assets\/config\.js$/.test(f)) { b = String(b).replace(/KAKAO_JS_KEY: '[^']*'/, "KAKAO_JS_KEY: ''").replace(/ALLBLD_DATA: '[^']*'/, "ALLBLD_DATA: '/bld/'").replace(/ALLBLD_PARTS: '[^']*'/, "ALLBLD_PARTS: '/bld/{g}{i}/'"); if (on) b = b.replace('ALLBLD_ENABLED: false', 'ALLBLD_ENABLED: true'); }
    end(200, TY[path.extname(f)] || 'application/octet-stream', b); });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/map/`, close: () => { srv.closeAllConnections && srv.closeAllConnections(); srv.close(); } })));
}
async function one(br, srv, k, a, at, on, out, no, kd) {
  const ctx = await br.newContext(Object.assign({ locale: 'ko-KR', serviceWorkers: 'block' }, VP[k])); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(1));
  try {
    await p.addInitScript(() => { try { localStorage.setItem('jdj_fb_hint', '1'); } catch (e) {} let v; Object.defineProperty(window, 'JDJ_ALLBLD', { configurable: true, get: () => v, set: x => { const s = x.start; x.start = h => (window.__H = h, window.__AB = s(h)); v = x; } });
      window.__T = {}; const f = () => { const T = window.__T, n = Math.round(performance.now()); if (!T.pin && document.querySelector('.jm-b')) T.pin = n; if (!T.bld && window.__AB && __AB.stat().n > 0 && !__AB.stat().wait) T.bld = n; requestAnimationFrame(f); }; requestAnimationFrame(f); });
    await p.goto(`${srv.url}?${kd ? 'k=' + kd + '&' : ''}lat=${at.lat}&lng=${at.lng}&z=18`, { waitUntil: 'load' }); await p.waitForFunction(o => window.__T.pin && (!o || window.__T.bld), on, { timeout: 20000 }).catch(() => {}); await sleep(2500);
    const r = await p.evaluate(() => ({ pin: __T.pin || 0, bld: __T.bld || 0, n: window.__AB ? __AB.stat().n : 0, draw: window.__AB ? Math.round(__AB.stat().draw) : 0, dong: [...document.querySelectorAll('.jm-b.ar, .jm-b.bd, .jm-b.dn, .jm-b.dl, .jm-b.est')].length, pins: document.querySelectorAll('.jm-b').length }));
    await p.screenshot({ path: path.join(out, `${no}_${k}_${kd || 'all'}_${on ? '2켠뒤' : '1켜기전'}.png`) });
    if (on) { const t0 = Date.now(); await p.evaluate(l => __AB.tap(l), { lat: at.lat, lng: at.lng }); const ok = await p.waitForFunction(() => { const s = document.getElementById('sheet') || document.getElementById('bmBody'), b = document.getElementById('bmBody'); return __AB.stat().sel && ((s && !s.hidden && s.innerText.length > 20) || (b && b.innerText.length > 20)); }, null, { timeout: 10000 }).then(() => 1, () => 0); r.tap = ok ? Date.now() - t0 : -1; r.hit = await p.evaluate(() => __AB.stat().sel) === at.id ? 1 : 0; await sleep(600); await p.screenshot({ path: path.join(out, `${no}_${k}_${kd || 'all'}_3건물카드.png`) }); }
    r.err = errs.length; return r;
  } finally { await ctx.close(); }
}
(async () => {
  const [d, data, out] = process.argv.slice(2); if (!out) { console.log('쓰는 법: node tools/allbld-shots.js <건물 폴더,…> <공개 data 폴더> <그림 폴더>'); process.exit(2); }
  const dirs = d.split(',').map(x => path.resolve(x)); fs.mkdirSync(out, { recursive: true }); const pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'), br = await pw.chromium.launch(), off = await serve(dirs, path.resolve(data), false), onS = await serve(dirs, path.resolve(data), true); let bad = 0, seen = 0;
  const only = (process.env.SGG || '').split(',').filter(Boolean);
  console.log('| 지역 | 기기 | 화면 | 첫 표시 ms 전→뒤 | 건물 모양까지 ms | 그려진 건물 | 동네 위치·동 묶음 표시 전→뒤 | 누르면 카드 ms | 누른 건물 맞음 |\n|---|---|---|---|---|---|---|---|---|');
  for (const [i, [nm, g, ks]] of AREAS.entries()) { if (only.length && !only.includes(g)) continue; const f = dirs.map(x => path.join(x, 's', g + '.json.gz')).find(x => fs.existsSync(x)), at = f && spot(rd(f), ks); if (!at) { bad++; console.log(`| ${nm} | 건물 자료 없음 — 실패 |`); continue; }
    for (const k of ['pc', 'ph']) for (const kd of ['', 'bld']) { seen++; const a = await one(br, off, k, g, at, false, out, i + 1, kd), b = await one(br, onS, k, g, at, true, out, i + 1, kd), ok = b.n > 0 && b.tap >= 0 && b.hit && !b.err && !a.err; if (!ok) bad++;
      console.log(`| ${nm} | ${k === 'pc' ? 'PC' : '휴대폰'} | ${kd ? '상가·건물 지도' : '지도'} | ${a.pin || '없음'}→${b.pin || '없음'} | ${b.bld || '안 그려짐'} | ${b.n} | ${a.dong}→${b.dong} | ${b.tap < 0 ? '안 열림' : b.tap} | ${b.hit ? '예' : '아니오'}${ok ? '' : ' **실패**'}${b.err + a.err ? ' 화면 오류 ' + (b.err + a.err) : ''} |`); } }
  await br.close(); off.close(); onS.close(); console.log(`allbld-shots: 본 화면 ${seen} · 실패 ${bad}`); process.exit(bad || !seen ? 1 : 0);
})().catch(e => { console.log('allbld-shots 멈춤:', e && e.message); process.exit(1); });
