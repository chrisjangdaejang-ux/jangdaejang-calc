/* 실제 전국 건물 자료를 붙인 화면을 띄워 숫자로 판정(대표 2027-01-02 '동별로만 나오고 건물별로 안 나온다'가 풀리는지) — 지역 8곳 × PC·휴대폰 × 지도·상가건물 지도
   실행: node tools/allbld-screen-real.js <건물 자료 폴더들(시·도마다 하나, 쉼표로)> <공개 자료 data 폴더>
   그림은 찍지 않고, 적는 것은 지역 이름(시·군·구)과 건수·시간·크기뿐(지번·이름·번호·좌표 없음). 볼 자리는 사람이 고르지 않고 그 유형 건물이 가장 모인 곳을 자료에서 셈.
   배경 지도는 나오지 않고(지도 서비스 열쇠 없이 돌림), 시간에는 인터넷으로 받는 시간이 빠져 있음.
   누르기: 자료에서 고른 건물의 바닥 위 점을 실제 마우스로 누르고, 열린 카드의 건물 번호가 그 건물인지 봄. 가려짐(핀·단추·안내가 그 점을 덮음)과 겹침(더 작은 건물이 그 점 위에 있음)은 누르지 않고 따로 셈.
   APP=<다른 판의 화면 코드 폴더> 로 고치기 전 판도 같은 눈금으로 봄. PART=zoom 은 확대 단계만(누르기 없이 빠르게).
   실패(1): 그려지지 않은 건물이 있음 · 건물별로 그려졌는데 상가·건물 동 묶음이 남음 · 누른 건물이 아닌 것이 열림 · 안 열림 · 화면 오류 · 누른 건물이 TAPS 보다 적음 */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), C = require('../assets/allbld-core.js'), ROOT = path.resolve(process.env.APP || path.join(__dirname, '..')), ZOOM = process.env.PART === 'zoom', TAPS = +(process.env.TAPS || 200);
const AREAS = [['강남구', '11680', ['bld']], ['영양군(읍·면)', '47760', ['house']], ['옹진군(섬)', '28720', ['house']], ['제주시', '50110', ['house', 'villa', 'apt']], ['김제시(농촌)', '52210', ['house', 'fac']], ['시흥시(공장)', '41390', ['fac']], ['송파구(대단지)', '11710', ['apt']], ['성동구(통건물)', '11200', ['bld']]];
const VP = { pc: { viewport: { width: 1366, height: 768 } }, ph: { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } };
const rd = p => JSON.parse(zlib.gunzipSync(fs.readFileSync(p)).toString('utf8')), sleep = ms => new Promise(r => setTimeout(r, ms)), mid = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : 0; };
/* ---------- 자료(화면 코드와 따로 읽어 셈) ---------- */
function Data(dirs) {
  const S = new Map(), T = new Map(), find = f => dirs.map(d => path.join(d, f)).filter(x => fs.existsSync(x));
  const at = g => { if (!S.has(g)) { const m = new Map(), f = find(`s/${g}.json.gz`)[0]; if (f) for (const r of rd(f)) m.set(r[0], r); S.set(g, m); } return S.get(g); };
  const tile = (x, y) => { const k = x + '/' + y; if (!T.has(k)) { const o = []; for (const f of find(`t/14/${k}.json.gz`)) { const d = rd(f), c = {}; d.k.forEach((n, i) => { c[n] = i; }); for (const r of d.r) { const R = [r[c.p]].concat((c.m != null && r[c.m]) || []), xs = R[0].filter((_, i) => !(i % 2)), ys = R[0].filter((_, i) => i % 2); o.push({ id: r[c.id], g: String(r[c.pnu] || '').slice(0, 5), R, b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], x, y }); } } T.set(k, o); } return T.get(k); };
  /** 화면 상자 안에 바닥 위 점이 있는 건물 → [{id, lat, lng, over(더 작은 건물이 그 점 위에 있음)}] · 점을 모르는 건물 수 */
  function inBox(bb, gs) { const L = []; let lost = 0; for (let x = Math.floor(C.wx(bb.w)); x <= Math.floor(C.wx(bb.e)); x++) for (let y = Math.floor(C.wy(bb.n)); y <= Math.floor(C.wy(bb.s)); y++) { const B = tile(x, y); for (const q of B) { const r = (q.g && at(q.g).get(q.id)) || gs.map(g => at(g).get(q.id)).find(Boolean); if (!r) { const a = C.toLL(x, y, (q.b[0] + q.b[2]) / 2, (q.b[1] + q.b[3]) / 2); if (a.lat > bb.s && a.lat < bb.n && a.lng > bb.w && a.lng < bb.e) lost++; continue; } if (!(r[5] > bb.s && r[5] < bb.n && r[4] > bb.w && r[4] < bb.e)) continue;
      const u = (C.wx(r[4]) - x) * C.EXT, v = (C.wy(r[5]) - y) * C.EXT, me = C.insideR(u, v, q.R), a = area(q.R); L.push({ id: q.id, lat: r[5], lng: r[4], over: !me || B.some(z => z !== q && u >= z.b[0] && u <= z.b[2] && v >= z.b[1] && v <= z.b[3] && C.insideR(u, v, z.R) && area(z.R) <= a) }); } } return { L, lost }; }
  return { at, inBox };
}
const area = R => R.reduce((s, p) => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return s + Math.abs(a / 2); }, 0);
/** 그 유형 건물이 가장 모인 약 100m 칸의 가운데 건물 */
function spot(rows, ks) { const M = new Map(); for (const r of rows) { if (!ks.includes(r[6]) || !C.sure(r[8])) continue; const k = Math.round(r[5] * 1000) + '|' + Math.round(r[4] * 800); (M.get(k) || M.set(k, []).get(k)).push(r); }
  let b = null; for (const v of M.values()) if (!b || v.length > b.length) b = v; if (!b) return null; const a = i => b.reduce((s, r) => s + r[i], 0) / b.length, y = a(5), x = a(4); return b.slice().sort((p, q) => Math.hypot(p[5] - y, p[4] - x) - Math.hypot(q[5] - y, q[4] - x))[0]; }
/* ---------- 이 컴퓨터 안의 서버 ---------- */
function serve(dirs, data, on) {
  const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' }, cnt = { sgg: {} }, got = { bld: 0, data: 0 }; for (const d of dirs) Object.assign(cnt.sgg, JSON.parse(fs.readFileSync(path.join(d, 'count.json'), 'utf8')).sgg);
  const safe = (root, u) => { const f = path.join(root, u); return f.startsWith(root + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile() ? f : null; };
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), end = (c, t, b) => { if (c === 200 && /^\/bld\//.test(u)) got.bld += b.length; if (c === 200 && /^\/jangdaejang-data\//.test(u)) got.data += zlib.gzipSync(b).length; r.writeHead(c, { 'content-type': t }); r.end(b); }; let m;
    if (u === '/bld/current.json') return end(200, 'application/json', '{"v":"real","g":"a","n":1}');
    if ((m = /^\/bld\/a0\/real\/(.*)$/.exec(u))) { if (m[1] === 'ok.json') return end(200, 'application/json', '{"v":"real","i":0,"n":1}'); if (m[1] === 'count.json') return end(200, 'application/json', JSON.stringify(cnt));
      const L = dirs.map(d => safe(d, m[1])).filter(Boolean); if (!L.length) return end(404, 'text/plain', ''); if (L.length === 1) return end(200, 'application/gzip', fs.readFileSync(L[0])); const A = L.map(rd); return end(200, 'application/gzip', zlib.gzipSync(JSON.stringify({ k: A[0].k, r: [].concat(...A.map(x => x.r)) }))); }
    if ((m = /^\/jangdaejang-data\/data\/(.*)$/.exec(u))) { const f = safe(data, m[1]); return f ? end(200, 'application/json', fs.readFileSync(f)) : end(404, 'text/plain', ''); }
    if (!u.startsWith('/jangdaejang-calc/')) return end(404, 'text/plain', ''); const f = safe(ROOT, u.slice(18) + (u.endsWith('/') ? 'index.html' : '')); if (!f) return end(404, 'text/plain', ''); let b = fs.readFileSync(f);
    if (/assets\/config\.js$/.test(f)) { b = String(b).replace(/KAKAO_JS_KEY: '[^']*'/, "KAKAO_JS_KEY: ''").replace(/ALLBLD_DATA: '[^']*'/, "ALLBLD_DATA: '/bld/'").replace(/ALLBLD_PARTS: '[^']*'/, "ALLBLD_PARTS: '/bld/{g}{i}/'"); if (on) b = b.replace('ALLBLD_ENABLED: false', 'ALLBLD_ENABLED: true'); }
    end(200, TY[path.extname(f)] || 'application/octet-stream', b); });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/map/`, got, close: () => { srv.closeAllConnections && srv.closeAllConnections(); srv.close(); } })));
}
/* ---------- 화면 ---------- */
async function page(br, srv, k, at, z, kd) {
  const ctx = await br.newContext(Object.assign({ locale: 'ko-KR', serviceWorkers: 'block' }, VP[k])); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); const p = await ctx.newPage(); p.errs = 0; p.on('pageerror', () => p.errs++); srv.got.bld = srv.got.data = 0;
  await p.addInitScript(() => { try { localStorage.setItem('jdj_fb_hint', '1'); } catch (e) {} let v; Object.defineProperty(window, 'JDJ_ALLBLD', { configurable: true, get: () => v, set: x => { const s = x.start; x.start = h => (window.__H = h, window.__AB = s(h)); v = x; } });
    window.__T = {}; const f = () => { const T = window.__T, n = Math.round(performance.now()); if (!T.pin && document.querySelector('.jm-b')) T.pin = n; if (!T.bld && window.__AB && __AB.stat().n > 0 && !__AB.stat().wait) T.bld = n; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await p.goto(`${srv.url}?${kd ? 'k=' + kd + '&' : ''}lat=${at[5]}&lng=${at[4]}&z=${z}`, { waitUntil: 'load' }); return p;
}
const calm = async (p, ms) => { await p.waitForFunction(() => !window.__AB || !__AB.stat().wait, null, { timeout: ms || 20000 }).catch(() => {}); await sleep(700); };
const see = p => p.evaluate(() => { const V = [...document.querySelectorAll('.jm-b')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect()).filter(r => r.width > 4 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight); let lap = 0; for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) { const a = V[i], b = V[j], w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 0 && h > 0 && w * h > .2 * Math.min(a.width * a.height, b.width * b.height)) lap++; }
  return { dong: document.querySelectorAll('.jm-b.bd, .jm-b.dn, .jm-b.dl, .jm-b.kd-bld.ar, .jm-b.kd-bld.est').length, other: document.querySelectorAll('.jm-b.kd.ar:not(.kd-bld)').length, pins: V.length, lap, list: document.querySelectorAll('.mlist li, .bm-list li').length, z: window.__H ? __H.MAP.zoom() : null, n: window.__AB ? __AB.stat().n : 0, bb: window.__H ? __H.MAP.bounds() : null }; });
/** 자료의 건물마다 그 점의 그림판이 칠해졌나 → 안 칠해진 건물 번호 */
const unpainted = (p, L) => p.evaluate(L => { const cv = document.querySelector('.ab-cv'); if (!cv || cv.style.display === 'none') return L.map(x => x.id); const g = cv.getContext('2d'), R = cv.width / cv.getBoundingClientRect().width, o = cv.getBoundingClientRect(), m = document.getElementById('map').getBoundingClientRect(), D = g.getImageData(0, 0, cv.width, cv.height).data; return L.filter(x => { const q = __H.MAP.project(x.lat, x.lng), X = (q.x + m.left - o.left) * R, Y = (q.y + m.top - o.top) * R; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const i = (Math.round(Y) + b) * cv.width + Math.round(X) + a; if (D[i * 4 + 3] > 0) return false; } return true; }).map(x => x.id); }, L);
async function taps(p, dt, gs, at) {
  const r = { 맞음: 0, 다름: 0, 안열림: 0, 핀에가림: 0, 단추에가림: 0, 겹침: 0 }, ms = [], did = new Set(), step = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1], [2, 0], [0, 2], [-2, 0], [0, -2]]; let w = null;
  for (const [i, j] of step) { const n = r.맞음 + r.다름 + r.안열림; if (n >= TAPS) break; if (w) { await p.evaluate(a => __H.MAP.setView(a[0], a[1], 18), [at[5] + j * (w.n - w.s) * .9, at[4] + i * (w.e - w.w) * .9]); await sleep(500); await calm(p); }
    const s = await see(p); w = w || s.bb; const L = dt.inBox(s.bb, gs).L.filter(x => !did.has(x.id));
    for (const x of L) { if (r.맞음 + r.다름 + r.안열림 >= TAPS) break; if (x.over) { did.add(x.id); r.겹침++; continue; }
      const q = await p.evaluate(x => { const a = __H.MAP.project(x.lat, x.lng), m = document.getElementById('map').getBoundingClientRect(), X = a.x + m.left, Y = a.y + m.top, e = document.elementFromPoint(X, Y); return { X, Y, c: !e || X < m.left + 2 || Y < m.top + 2 || X > m.right - 2 || Y > m.bottom - 2 ? 'out' : e.closest('.jm-b') ? 'pin' : document.getElementById('map').contains(e) ? '' : 'ui' }; }, x);
      if (q.c === 'out') continue; did.add(x.id); if (q.c) { r[q.c === 'pin' ? '핀에가림' : '단추에가림']++; continue; }
      const t0 = Date.now(); await p.mouse.click(q.X, q.Y); const ok = await p.waitForFunction(() => { const a = document.getElementById('sheet'), b = document.getElementById('bmBody'); return __AB.stat().sel && ((a && !a.hidden && a.innerText.length > 10) || (b && b.innerText.length > 10)); }, null, { timeout: 2500, polling: 20 }).then(() => 1, () => 0);
      if (!ok) r.안열림++; else { ms.push(Date.now() - t0); const id = await p.evaluate(() => __AB.stat().sel); if (id === x.id) r.맞음++; else r.다름++; }
      await p.evaluate(() => { const b = document.getElementById('bmBack'), c = document.querySelector('#sheet .x'), h = document.getElementById('sheet'); if (b && b.offsetParent) b.click(); else if (c && h && !h.hidden) c.click(); }); await p.waitForFunction(() => !__AB.stat().sel, null, { timeout: 2000, polling: 20 }).catch(() => {}); await sleep(60);
      const now = await p.evaluate(() => __H.MAP.bounds()); if (Math.abs(now.s - s.bb.s) > 1e-6 || Math.abs(now.w - s.bb.w) > 1e-6) { await p.evaluate(a => __H.MAP.setView(a[0], a[1], 18), [(s.bb.n + s.bb.s) / 2, (s.bb.e + s.bb.w) / 2]); await sleep(300); await calm(p); } } }
  return { r, ms };
}
(async () => {
  const [d, data] = process.argv.slice(2); if (!data) { console.log('쓰는 법: node tools/allbld-screen-real.js <건물 폴더,…> <공개 data 폴더>'); process.exit(2); }
  const dirs = d.split(',').map(x => path.resolve(x)), dt = Data(dirs), pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'), br = await pw.chromium.launch(), off = await serve(dirs, path.resolve(data), false), on = await serve(dirs, path.resolve(data), true), only = (process.env.SGG || '').split(',').filter(Boolean); let bad = 0, seen = 0; const A = [], B = [], Z = [], stay = { all: 0, bld: 0 };
  for (const [nm, g, ks] of AREAS) { if (only.length && !only.includes(g)) continue; const rows = [...dt.at(g).values()], at = spot(rows, ks), gs = [g]; if (!at) { bad++; console.log(`[실패] ${nm}: 건물 자료 없음`); continue; }
    for (const k of ['pc', 'ph']) for (const kd of ['', 'bld']) { seen++; const w = `${nm} | ${k === 'pc' ? 'PC' : '휴대폰'} | ${kd ? '상가·건물' : '지도'}`; try {
      let p = await page(br, off, k, at, 18, kd); await p.waitForFunction(() => window.__T.pin, null, { timeout: 15000 }).catch(() => {}); await sleep(2500); const s0 = await see(p), t0 = await p.evaluate(() => __T.pin || 0), e0 = p.errs, k0 = off.got.data; await p.context().close();
      p = await page(br, on, k, at, 18, kd); await p.waitForFunction(() => window.__T.bld, null, { timeout: 20000 }).catch(() => {}); await sleep(1500); await calm(p); const s1 = await see(p), T = await p.evaluate(() => __T), by = Object.assign({}, on.got), D1 = s1.bb ? dt.inBox(s1.bb, gs) : { L: [], lost: 0 }, no = D1.L.length ? (await unpainted(p, D1.L)).length : 0;
      const t = ZOOM ? { r: { 맞음: 0, 다름: 0, 안열림: 0, 핀에가림: 0, 단추에가림: 0, 겹침: 0 }, ms: [] } : await taps(p, dt, gs, at), n = t.r.맞음 + t.r.다름 + t.r.안열림, fail = !D1.L.length || no || s1.dong || t.r.다름 || t.r.안열림 || p.errs || e0 || !ZOOM && n < TAPS; if (fail) bad++;
      A.push(`| ${w} | ${D1.L.length}${D1.lost ? ` (+점 모름 ${D1.lost})` : ''} | ${D1.L.length - no} | ${no} | ${s0.list}→${s1.list} | ${s0.dong}→${s1.dong} | ${s0.other}→${s1.other} | ${s0.lap}→${s1.lap} | ${t0 || '없음'}→${T.pin || '없음'} | ${T.bld || '안 그려짐'} | ${Math.round(by.bld / 1024)} | ${Math.round(k0 / 1024)} |`);
      B.push(`| ${w} | ${n} | ${t.r.맞음} | ${t.r.다름} | ${t.r.안열림} | ${t.r.핀에가림} | ${t.r.단추에가림} | ${t.r.겹침} | ${mid(t.ms, .5)} / ${mid(t.ms, .95)} | ${p.errs + e0} | ${fail ? '불합격' : '합격'} |`);
      if (!kd || kd === 'bld') { const o = []; let first = 0, miss = '', left = 0, most = 0; for (const z of [15, 16, 17, 18, 19]) { await p.evaluate(a => __H.MAP.setView(a[0], a[1], a[2]), [at[5], at[4], z]); await sleep(700); await calm(p); const s = await see(p), on_ = await p.evaluate(() => __AB.each()); o.push(`${z}: 동 묶음 ${s.dong} · ${on_ ? '건물별' : '건물 안 나옴'}`); if (on_ && s.dong) { left++; most = Math.max(most, s.dong); } if (on_ && !first) { first = z; const L = dt.inBox(s.bb, gs).L; miss = `${(await unpainted(p, L)).length} / ${L.length}`; } } if (left) stay[kd || 'all']++; if (left || !first || !/^0 /.test(miss)) bad++; Z.push(`| ${w} | ${first || '없음'} | ${miss} | ${left ? `${left}단계에서 남음(많을 때 ${most}개) — 불합격` : '0'} | ${o.join(' · ')} |`); }
      await p.context().close(); } catch (e) { bad++; B.push(`| ${w} | 멈춤: ${String(e && e.message).split('\n')[0].slice(0, 80).replace(/[\d.]{6,}/g, '…')} |`); } console.error(`${w}: 끝`); } }
  await br.close(); off.close(); on.close();
  console.log('\n### 확대 18 한 화면 (전→뒤 = 전국 건물을 켜기 전→뒤)\n| 지역 | 기기 | 화면 | 자료의 건물 | 그려진 건물 | 안 그려진 건물 | 목록 줄 전→뒤 | 상가·건물 동 묶음·동네 위치 전→뒤 | 단독·빌라 동 요약 전→뒤 | 핀 겹침 쌍 전→뒤 | 첫 표시 ms 전→뒤 | 건물 모양까지 ms | 받은 건물 자료 KB | 받은 거래 자료 KB(압축) |\n|' + '---|'.repeat(14) + '\n' + A.join('\n'));
  if (!ZOOM) console.log(`\n### 건물 누르기 (한 화면에 ${TAPS}동부터)\n| 지역 | 기기 | 화면 | 누른 건물 | 그 건물 카드 | 다른 건물 | 안 열림 | 핀에 가려짐 | 단추·안내에 가려짐 | 더 작은 건물과 겹침 | 카드까지 ms 가운데/95% | 화면 오류 | 판정 |\n|` + '---|'.repeat(13) + '\n' + B.join('\n'));
  console.log('\n### 확대 단계 (건물별로 바뀌는 첫 단계와 그때 안 그려진 건물)\n| 지역 | 기기 | 화면 | 건물별로 바뀌는 단계 | 안 그려짐 / 자료 | 건물별인데 남은 동 묶음 | 단계마다 |\n|---|---|---|---|---|---|---|\n' + Z.join('\n'));
  console.log(`\n건물별로 그려졌는데 상가·건물 동 묶음이 남은 화면: 지도 ${stay.all} · 상가·건물 지도 ${stay.bld} (모두 ${seen} 화면)`);
  console.log(`\nallbld-screen-real: 본 화면 ${seen} · 불합격 ${bad}`); process.exit(bad || !seen ? 1 : 0);
})().catch(e => { console.log('멈춤:', String(e && e.message).split('\n')[0].slice(0, 120)); process.exit(1); });
