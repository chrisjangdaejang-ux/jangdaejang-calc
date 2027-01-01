/* 못 받은 자료를 '없어요'로 말하지 않음 — 전월세·내 집 시세·오피스텔·청약·분양·빌라·토지·주간 통계·시장 온도(2027-01-02) · 실행: node tools/page-miss-test.js
   실제 화면을 띄우고 그 화면의 본 자료만 세 가지로: 끊김(abort) · 서버 오류(503) · 정말 없음(404). 앞 둘은 '불러오지 못했어요', 404 는 (구분하는 화면에서) 예전처럼 '없어요' */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), ROOT = path.join(__dirname, '..'), FX = path.join(__dirname, 'fixtures', 'owner-seq');
let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 화면 시험 건너뜀'); process.exit(0); }
let ok = 0, bad = 0; const check = (n, c, x) => { if (c) { ok++; } else { bad++; console.log('✗ ' + n, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f = path.join(f, 'index.html'); if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' }[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
const e = encodeURIComponent, IDX = JSON.parse(fs.readFileSync(path.join(FX, 'index.json'), 'utf8')), TO = IDX.months[IDX.months.length - 1];
const RI = { to: TO, v: 'x', m0: '202312', kinds: { a: { n: 9 }, o: { n: 9 }, v: { n: 9 }, d: { n: 9 } }, sgg: { 27260: { k: { a: 5, o: 5, v: 5, d: 5 } } } }, OI = { status: { trade: 'ok', rent: 'ok' }, n: { bld: 1, trades: 1, rents: 1 }, sgg: { 27260: { n: 5 } }, to: TO, hm: '201101', from: {} }, WI = { weeks: [{ w: '2026-51', first_release: '2026-12-21T07:00:00+09:00' }] };
const LI = { v: 1, sido: [{ n: '대구광역시', g: [{ c: '27260', n: '수성구', e: ['범어동'] }] }] };
const LV = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'page-miss.json'), 'utf8')), KKF = JSON.parse(fs.readFileSync(path.join(__dirname, 'jsafe-fixture.json'), 'utf8')).kk, DJ = '27260|범어동|2291|수성범어W';
const RUN = async p => { await p.waitForFunction(() => !document.getElementById('place').hidden, null, { timeout: 9000 }).catch(() => null); await p.fill('#dep', '50000'); await p.click('#run'); };
/* [이름, 주소, 먼저 주는 자료, 실패시킬 자료, 못 받음 글이 보일 곳, 404 에서 나와야 할 글(없으면 확인 안 함), 어느 실패에도 나오면 안 되는 글] */
const P = [
  ['전월세 오피스텔', 'jeonse/?k=o&g=27260', { 'rent/index': RI }, /rent\/o\/27260/, /전월세 자료를 불러오지 못했어요/, /이 시·군·구 자료가 아직 없어요/, /자료가 아직 없어요/],
  ['전월세 빌라', 'jeonse/?k=v&g=27260', { 'rent/index': RI }, /rent\/v\/27260/, /전월세 자료를 불러오지 못했어요/, /이 시·군·구 자료가 아직 없어요/, /자료가 아직 없어요/],
  ['전월세 단독', 'jeonse/?k=d&g=27260', { 'rent/index': RI }, /rent\/d\/27260/, /전월세 자료를 불러오지 못했어요/, /이 시·군·구 자료가 아직 없어요/, /자료가 아직 없어요/],
  ['내 집 오피스텔', 'mine/?t=o&og=27260', { 'offi/index': OI }, /offi\/27260/, /오피스텔 자료를 불러오지 못했어요/, /오피스텔 거래 자료가 없어요/, /거래 자료가 없어요/],
  ['내 집 아파트(전체 목록만 못 받음)', 'mine/?sd=s02&d=' + e('27260|범어동|1|없는단지이름'), { s02: 1 }, /price\/s02/, /(단지|매매) 자료를 불러오지 못했어요/, null, /찾지 못했어요|실거래가 없거나/],
  ['청약 공고', 'chungyak/', { 'chungyak/index': {} }, /chungyak\/notices/, /분양 공고를 불러오지 못했어요/, null, /현재 공고 없음|\(0건\)/],
  ['분양', 'bunyang/', {}, /data\/(?!index)/, /분양 자료를 불러오지 못했어요/, null, /준비하고 있어요/],
  ['빌라', 'villa/', {}, /villa\/index/, /빌라 자료를 불러오지 못했어요/, null, /준비하고 있어요/],
  ['토지 위험 신호', 'land/?c=27260&e=' + e('범어동'), { 'land/index': LI }, /land\/27260/, /자료를 불러오지 못했어요/, null, /거래 자료가 없어요/],
  ['주간 통계(목록)', 'weekly/', {}, /weekly\/index/, /주간 통계를 불러오지 못했어요/, /아직 공개한 주간 통계가 없어요/, /통계가 없어요/],
  ['주간 통계(그 주 파일)', 'weekly/', { 'weekly/index': WI }, /weekly\/2026-51/, /주간 통계를 불러오지 못했어요/, /찾지 못했어요/, /찾지 못했어요/],
  /* 1/2 파일을 하나씩만 끊어 찾은 것 */
  ['내 집 오피스텔(지역 목록)', 'mine/?t=o&og=27260', {}, /offi\/index/, /오피스텔 자료를 불러오지 못했어요/, /준비하고 있어요/, /준비하고 있어요|통계가 없어요/],
  ['내 집 상가·건물(지역 목록)', 'mine/?t=c&cg=27260', {}, /comm\/index/, /상가·건물 자료를 불러오지 못했어요/, /준비하고 있어요/, /준비하고 있어요|통계가 없어요/],
  ['전월세 아파트(매매 시세만 못 받음)', 'jeonse/?k=a&sd=s02&g=27260&d=' + e(DJ), { 'rent/index': RI, 'rent/s02': LV['rent/s02'], 'rent/27260': LV['rent/27260'], 'rent/kk': KKF, s02: { units: [] } }, /price\/27260/, /매매 시세 자료를 불러오지 못했어요/, null, /매매 거래가 없어 지금 시세/],
  ['전세 안전 점검 아파트(매매 시세만 못 받음)', 'jeonse/safety/?k=a&sd=s02&g=27260&b=' + e('84㎡대') + '&d=' + e(DJ), { 'rent/index': RI, 'rent/s02': LV['rent/s02'], 'rent/27260': LV['rent/27260'], 'rent/kk': KKF, s02: { units: [] } }, /price\/27260/, /매매 시세 자료를 불러오지 못했어요/, null, /매매 거래가 없어|비교할 매매 거래가 없어요/, RUN],
  ['전세 안전 점검 아파트(단지 목록)', 'jeonse/safety/?k=a&sd=s02&g=27260&d=' + e(DJ), { 'rent/index': RI }, /rent\/s02/, /단지 목록을 불러오지 못했어요/, null, /찾지 못했어요/],
  ['전세 안전 점검 빌라', 'jeonse/safety/?k=v&sd=s02&g=27260', { 'rent/index': RI }, /rent\/v\/27260/, /자료를 불러오지 못했어요/, /자료가 아직 없어요/, /자료가 아직 없어요/],
  ['청약 과거 당첨 가점(색인)', 'chungyak/?score=60&sido=' + e('대구'), {}, /chungyak\/index/, /당첨 가점 자료를 불러오지 못했어요/, /준비하고 있어요/, /당첨 가점\)를 준비하고 있어요/],
  ['내 집 성적표', 'my/report/?sd=s02&b=' + e('84㎡대') + '&d=' + e(DJ), { 'report/index': {} }, /report\/g\/27260/, /성적표 자료를 불러오지 못했어요/, /아직 만들지 못했어요/, /아직 만들지 못했어요/]
];
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port, br = await pw.chromium.launch(), H = { 'access-control-allow-origin': '*' };
  const open = async (x, mode, W) => { const ctx = await br.newContext({ viewport: { width: W || 390, height: 900 }, serviceWorkers: 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul' }); let hit = 0;
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => { const u = rt.request().url(), m = /jangdaejang-data\/data\/([^?]+?)(\.json)?(\?|$)/.exec(u); if (!m) return rt.abort(); const k = m[1];
      if (x[3].test(u)) { hit++; return mode === '404' ? rt.fulfill({ status: 404, headers: H, body: '' }) : mode === '503' ? rt.fulfill({ status: 503, headers: H, body: '' }) : rt.abort(); }
      const give = k === 'index' ? IDX : x[2][k] === 1 ? JSON.parse(fs.readFileSync(path.join(FX, k + '.json'), 'utf8')) : x[2][k]; return give ? rt.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify(give) }) : rt.fulfill({ status: 404, headers: H, body: '' }); });
    const p = await ctx.newPage(), errs = []; p.on('pageerror', z => errs.push(z.message.slice(0, 120))); await p.goto(`http://127.0.0.1:${port}/${x[1]}`, { waitUntil: 'load' });
    if (x[7]) await x[7](p);
    const want = mode === '404' ? x[5] : mode === 'ok' ? /$^/ : x[4]; await p.waitForFunction(s => new RegExp(s).test(document.body.innerText), want.source, { timeout: 9000 }).catch(() => null);
    const t = await p.evaluate(() => document.body.innerText + '\n' + Array.from(document.querySelectorAll('select option')).map(o => o.textContent).join('\n')); await ctx.close(); return { t, hit, errs, near: t.split('\n').filter(l => /못했|없어요|없음|준비하고/.test(l)).slice(0, 6) }; };
  for (const x of P) { for (const m of ['abort', '503']) { const z = await open(x, m); check(`${x[0]} · ${m}: 자료를 실제로 실패시킴`, z.hit > 0, z.hit); check(`${x[0]} · ${m}: 못 받았다고 말함`, x[4].test(z.t), z.near); check(`${x[0]} · ${m}: 없다고 하지 않음 · 화면 오류 없음`, !x[6].test(z.t) && !z.errs.length, [z.near, z.errs]); }
    if (x[5]) { const z = await open(x, '404'); check(`${x[0]} · 404(정말 없음): 예전처럼 없다고 말함`, x[5].test(z.t), z.near); } }
  /* 정상 대조: 매매 자료가 오면 그 값으로 계산하고 '못 받음' 글이 없음 */
  for (const n of ['전월세 아파트(매매 시세만 못 받음)', '전세 안전 점검 아파트(매매 시세만 못 받음)']) { const x = P.find(y => y[0] === n).slice(); x[2] = Object.assign({ 'price/27260': LV['price/27260'] }, x[2]); x[3] = /없는파일/; x[4] = /전세가율|깡통전세/; const z = await open(x, 'abort'); check(n + ' · 정상: 못 받음·없음 글이 없고 오류 없음', !/매매 시세 자료를 불러오지|매매 거래가 없어/.test(z.t) && !z.errs.length, [z.near, z.errs]); }
  const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  check('중개사 매물 글: 연결 실패와 없음을 가름', /lost = r\.status !== 404/.test(src('agent/pro/post/index.html'))); check('성적표 상세: 못 받은 구를 없다고 기억하지 않음', /GBAD\.has\(gcode\)/.test(src('track/detail/index.html')));
  { const N = require('../assets/near-core.js'), h = l => N.html({ prec: 'exact', xy: [127, 37], sd: 's02', st: [], stLost: l, bus: null }); check('가까운 역: 역 자료를 못 받으면 역이 없다고 하지 않음, 받았는데 없으면 없다고', /불러오지 못했어요/.test(h(true)) && !/지하철역이 없어요/.test(h(true)) && /지하철역이 없어요/.test(h(false))); }
  const W = require('../assets/plain-words.js'); check('예산 리포트: 성적 자료를 못 받으면 확인 못 함, 기록이 없으면 결과 없음', /확인 못 함/.test(W.hzLabel(null)) && /과거 결과 없음/.test(W.hzLabel({ oos_all: [] })), [W.hzLabel && W.hzLabel(null)]);
  check('시장 온도: 월별 기록을 못 받음과 없음을 가름', /F \? '월별 기록이 아직 없어요\.' : '월별 기록을 불러오지 못했어요/.test(fs.readFileSync(path.join(ROOT, 'assets/temp-view.js'), 'utf8')));
  await br.close(); srv.close(); console.log(`page-miss(화면별 못 받음·없음 구분): ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(z => { console.log('오류', z); process.exit(1); });
