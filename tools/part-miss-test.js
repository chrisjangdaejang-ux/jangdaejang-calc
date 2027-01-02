/* 여러 파일로 만드는 화면에서 하나만 못 받았을 때(2027-01-02): 원룸·투룸, 매물 가격 확인 · 실행: node tools/part-miss-test.js
   빠진 채 낸 숫자를 전체처럼 보이지 않고, 못 받은 것을 '없어요'로 말하지 않는지 실제 화면으로 확인 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), ROOT = path.join(__dirname, '..'), FX = path.join(__dirname, 'fixtures', 'owner-seq');
let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 화면 시험 건너뜀'); process.exit(0); }
let ok = 0, bad = 0; const check = (n, c, x) => { if (c) ok++; else { bad++; console.log('✗ ' + n, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f = path.join(f, 'index.html'); if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const e = encodeURIComponent, G = '27260', IDX = JSON.parse(fs.readFileSync(path.join(FX, 'index.json'), 'utf8')), S02 = JSON.parse(fs.readFileSync(path.join(FX, 's02.json'), 'utf8')), N = 192, z = (n, v) => Array(n).fill(v);
const ct = Array.from({ length: 6 }, (_, i) => [20261101 + i, 30, 2, i < 3 ? 5000 : 500, i < 3 ? 0 : 40 + i, 0, '', null, null]), ru = (n, j) => ['범어동', n, '40㎡ 이하', j, 30, 3, 3, z(N, 5000), z(36, 500), z(36, 40), ct, { by: 2010 }], rd = (k, us) => ({ v: '2027-01-01/202612', to: '202612', m0: '202401', rm: '201101', kind: k, rlast: '20261230', units: us });
const D = { index: IDX, s02: S02, 'rent/index': { to: '202612', v: 'x', m0: '202401', kinds: { a: {}, v: {}, o: {}, d: {} }, sgg: { [G]: { k: { v: 5, o: 5, d: 5 } } } }, [`rent/v/${G}`]: rd('v', [ru('시험빌라', '1')]), [`rent/o/${G}`]: rd('o', [ru('시험오피스텔', '2')]), [`rent/d/${G}`]: { v: 'x', to: '202612', m0: '202401', rm: '201101', kind: 'd', units: [['범어동', '30㎡ 미만', 5, 5, z(N, 5000), z(36, 500), z(36, 40), 25]] },
  [`villa/h/${G}`]: { hm: '201001', to: '202612', ta: { '범어동|1|시험빌라': [[20261105, 30, 2, 15000, 0, 20], [20261106, 30, 2, 16000, 0, 20]] }, ds: {}, dss: {} }, [`offi/${G}`]: { to: '202612', hm: '201101', units: [{ d: '범어동', j: '2', n: '시험오피스텔', a: 30, s: [], t: [[20261107, 30, 3, 12000, 0, 0]], wr: [] }], dr: {} } };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const U = `http://127.0.0.1:${srv.address().port}/`, br = await pw.chromium.launch(), H = { 'access-control-allow-origin': '*' };
  const open = async (u, fail, mode, act) => { const c = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul' }); let hit = 0;
    await c.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => { const m = /jangdaejang-data\/data\/([^?]+?)\.json(\?|$)/.exec(rt.request().url()); if (!m) return rt.abort(); if (fail && fail.test(m[1])) { hit++; return mode === '503' ? rt.fulfill({ status: 503, headers: H, body: '' }) : rt.abort(); } return D[m[1]] ? rt.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify(D[m[1]]) }) : rt.fulfill({ status: 404, headers: H, body: '' }); });
    const p = await c.newPage(), errs = []; p.on('pageerror', x => errs.push(x.message.slice(0, 120))); await p.goto(U + u, { waitUntil: 'load' }); await p.waitForTimeout(900); if (act) await act(p);
    const t = await p.evaluate(() => document.body.innerText), sw = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); await c.close(); return { t, hit, errs, sw, near: t.split('\n').filter(l => /못했|없어요|받은 자료/.test(l)).slice(0, 6) }; };
  const OR = `oneroom/?g=${G}`, LOST = /자료를 불러오지 못했어요/, NONE = /신고되지 않았어요|전월세 자료가 없어요|매매 자료가 없어요|매매 신고가 없어요/;
  const n = await open(OR); check('원룸 정상: 숫자가 나오고 안내 없음', !LOST.test(n.t) && !NONE.test(n.t) && /월세 \(보통\)/.test(n.t) && !n.errs.length, [n.near, n.errs]);
  for (const m of ['abort', '503']) {
    for (const [k, w] of [['v', '빌라'], ['o', '오피스텔']]) { const a = await open(OR, new RegExp(`^rent/${k}/`), m); check(`원룸 ${w} 전월세만 ${m}: 빠졌다고 밝히고 받은 자료만이라고 함`, a.hit && a.t.includes(w + ' 전월세 자료를 불러오지 못했어요') && /받은 자료만으로 냈어요/.test(a.t) && !NONE.test(a.t) && !a.errs.length && a.sw <= 0, [a.near, a.errs, a.sw]); }
    const b = await open(OR, /^rent\/[vo]\//, m); check(`원룸 둘 다 ${m}: 계약이 없다고 하지 않음`, b.hit && /빌라·오피스텔 전월세 자료를 불러오지 못했어요/.test(b.t) && !NONE.test(b.t) && !/받은 자료만으로 냈어요/.test(b.t), b.near);
    const d = await open(OR, /^rent\/d\//, m); check(`원룸 단독 ${m}`, d.hit && /단독·다가구 전월세 자료를 불러오지 못했어요/.test(d.t) && !NONE.test(d.t), d.near);
    const s1 = await open(OR, /^villa\/h\//, m); check(`원룸 빌라 매매만 ${m}`, s1.hit && /빌라 매매 자료를 불러오지 못했어요/.test(s1.t) && !NONE.test(s1.t), s1.near);
    const s2 = await open(OR, /^(villa\/h|offi)\//, m); check(`원룸 매매 둘 다 ${m}`, s2.hit && /빌라·오피스텔 매매 자료를 불러오지 못했어요/.test(s2.t) && !NONE.test(s2.t), s2.near);
    for (const [t, f] of [['offi', /^offi\/index/], ['villa', /^villa\/index/], ['comm', /^comm\/index/], ['land', /^land\/index/]]) { const z1 = await open(`check/?t=${t}&g=${G}`, f, m); check(`매물 확인 ${t} 지역 목록 ${m}: 자료가 없다고 하지 않음`, z1.hit && /지역 목록을 불러오지 못했어요/.test(z1.t) && !/지역 자료가 없어요/.test(z1.t) && !z1.errs.length, [z1.hit, z1.near, z1.errs]); }
    const say = async p => { await p.fill('#ptxt', '대구 수성구 범어동 없는단지이름아파트 84㎡ 매매 5억'); await p.click('#pread'); await p.waitForFunction(() => /찾지 못했어요/.test(document.body.innerText), null, { timeout: 15000 }).catch(() => null); };
    const q = await open('check/', /^price\/s\d+|^s\d+/, m, say); check(`매물 확인 단지 목록 ${m}: 그 단지가 없다는 뜻이 아니라고 함`, q.hit && /단지 목록을 다 불러오지 못해/.test(q.t) && !/일치하는 곳을 찾지 못했어요/.test(q.t), q.near);
  }
  D['price/s02'] = { units: S02.units }; for (const s of IDX.sido) if (!D['price/' + s.id]) D['price/' + s.id] = { units: [] };
  const g = await open('check/', null, '', async p => { await p.fill('#ptxt', '대구 수성구 범어동 없는단지이름아파트 84㎡ 매매 5억'); await p.click('#pread'); await p.waitForFunction(() => /찾지 못했어요/.test(document.body.innerText), null, { timeout: 15000 }).catch(() => null); }); check('매물 확인: 목록을 다 받았는데 정말 없으면 예전처럼 찾지 못했다고 함', /일치하는 곳을 찾지 못했어요/.test(g.t), g.near);
  /* 다른 지역의 실패는 이번 검색의 까닭이 아님 + 다음에 찾을 때 다시 받음(#1050) */
  { let down = true; const say2 = async (p, q) => { await p.evaluate(() => { const m = document.querySelector('#modeSeg [data-m="text"], #modeSeg button'); if (m) m.click(); }); await p.fill('#ptxt', q); await p.click('#pread'); await p.waitForFunction(() => /찾지 못했어요/.test(document.body.innerText) && !/찾는 중이에요/.test(document.body.innerText), null, { timeout: 15000 }).catch(() => null); return p.evaluate(() => (document.body.innerText.match(/[^\n]*찾지 못했어요[^\n]*/) || [''])[0]); };
    const F = { test: k => down && /^(price\/)?s00$/.test(k) }, R = []; await open('check/', F, '', async p => { R.push(await say2(p, '서울 강남구 대치동 없는단지이름아파트 84㎡ 매매 5억')); R.push(await say2(p, '대구 수성구 범어동 없는단지이름아파트 84㎡ 매매 5억')); down = false; R.push(await say2(p, '서울 강남구 대치동 없는단지이름아파트 84㎡ 매매 6억')); });
    check('서울 목록만 못 받음: 서울 검색은 못 받았다고', /다 불러오지 못해/.test(R[0]), R); check('이어서 대구 검색은 정말 없다고', /일치하는 곳을 찾지 못했어요/.test(R[1]), R); check('연결이 돌아온 뒤 서울 다시 검색: 다시 받아 정말 없다고', /일치하는 곳을 찾지 못했어요/.test(R[2]), R); }
  await br.close(); srv.close(); console.log(`part-miss(한 파일만 못 받음): ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(x => { console.log('오류', x); process.exit(1); });
