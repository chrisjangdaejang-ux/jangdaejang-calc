/* 아파트 매매 이번 달(신고 중) 계약 더하기 시험 — 실행: node tools/apt-recent-test.js
   대표 반복 지시(12/20): '통계·거래 목록은 지난달에서 끊지 말고 실제 자료가 있는 날짜까지'.
   엔진 scripts/apt_recent.py 의 price_recent/{구}.json 을 거래 목록(trade-list.js)·전체 목록(trades/)·시세 창 거래 표(price-sheet.js)·단지 리포트(danji-report-core.js)에 더함.
   ① 원자료에서 다시 계산: 시세 파일 끝 달 다음 날부터의 계약만, 같은 평형 구간만, 해제 빼고, 최신순 · 기간별 건수(1·3·6·12개월)가 실제 마지막 계약일까지
   ② 반대 시험: 시세 파일에 이미 있는 달(11월) 계약이 두 번 들어가지 않음 · 해제 거래 안 들어감 · 다른 평형이 섞이지 않음 · 파일 없으면 예전과 똑같음
      · 시세 중간값 칸(u[6]·u[10])은 그대로(점수·시세 숫자 안 바뀜)
   ③ price-sheet.js 의 따로 쓴 규칙(trade-list 없이 열리는 화면)이 trade-list recentOf 와 같은 결과 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const L = require('../assets/trade-list.js'), PS = require('../assets/price-sheet.js'), C = require('../assets/danji-report-core.js'), PER = require('../assets/period-core.js');
let n = 0; const fails = [];
function check(name, fn) { try { fn(); n++; console.log('통과: ' + name); } catch (e) { fails.push(name); console.log('실패: ' + name + ' — ' + (e && e.message)); } }

/* 시세 파일(끝 달 11월) — 은마 84㎡대·74㎡대 */
const U84 = ['11680', '대치동', '은마', '84㎡대', 84.43, 9, [1, 2, 3], '000', '316', 1, [5, 6], [[20261120, 84.43, 5, 340000, 0, 0], [20261119, 84.43, 11, 354000, 0, 1], [20260601, 84.43, 3, 300000, 0, 0]]];
const U74 = ['11680', '대치동', '은마', '74㎡대', 76.79, 4, [], '', '316', 1, [], [[20261123, 76.79, 2, 295500, 0, 0]]];
const price = () => ({ months: [], hist: { to: '202611', v: '2026-12-20/202611' }, units: [JSON.parse(JSON.stringify(U84)), JSON.parse(JSON.stringify(U74))] });
/* 이번 달 파일 — 11월 30일 줄(잘못 남은 줄: 두 번 들어가면 안 됨)·해제·74㎡대·새 단지 */
const REC = { v: '2026-12-20/202611', g: '11680', to: '202611', m: ['202612'], last: 20261217, n: 4, nx: 1, u: {
  '대치동|316|은마': [[20261215, 84.43, 9, 345000, 0, '84㎡대', 1], [20261212, 84.43, 7, 338000, 1, '84㎡대', 0], [20261205, 76.79, 3, 300000, 0, '74㎡대', 0], [20261202, 84.43, 8, 332000, 0, '84㎡대', 0], [20261130, 84.43, 4, 341000, 0, '84㎡대', 0]],
  '개포동|1|새단지': [[20261217, 59.9, 4, 200000, 2, '59㎡대', 0]] } };

L.setRecent('11680', null);   // 파일 없음 상태부터
check('② 파일 없으면 예전과 똑같음(11월까지)', () => {
  const r = L.rowsOf('apt', price());
  assert.equal(r.length, 4); assert.equal(r[0].date, '20261123'); assert.equal(r.pend, undefined);
});
L.setRecent('11680', REC);
check('① 구 전체 파일: 12월 계약이 같은 단지·평형 줄로 들어오고 최신순 · 새 단지도 들어옴', () => {
  const r = L.rowsOf('apt', price());
  assert.deepEqual(r.slice(0, 4).map(x => [x.date, x.name, x.amt, x.direct, x.rc]), [['20261217', '새단지', 200000, null, 1], ['20261212', '은마', 338000, 1, 1], ['20261205', '은마', 300000, 0, 1], ['20261202', '은마', 332000, 0, 1]]);
  assert.equal(r.pend, '202612');
  assert.equal(r.length, 4 + 4);
});
check('② 반대: 11월 30일 줄(시세 파일 달) 안 들어감 · 해제(12/15) 안 들어감', () => {
  const r = L.rowsOf('apt', price());
  assert(!r.some(x => x.date === '20261130')); assert(!r.some(x => x.date === '20261215'));
  const keys = r.map(x => [x.date, x.amt, x.area].join('|')); assert.equal(new Set(keys).size, keys.length, '중복 없음');
});
check('② 반대: 단지 한 줄({units:[u]})이면 같은 평형 구간만(74㎡대 12/5 안 섞임)', () => {
  const r = L.rowsOf('apt', { units: [JSON.parse(JSON.stringify(U84))] });
  assert.deepEqual(r.filter(x => x.rc).map(x => x.date), ['20261212', '20261202']);
  const r7 = L.rowsOf('apt', { units: [JSON.parse(JSON.stringify(U74))] });
  assert.deepEqual(r7.filter(x => x.rc).map(x => x.date), ['20261205']);
});
check('① 기간별 거래 수: 끝 = 실제 마지막 계약일(12/12), 1개월 = 11/13~12/12 원자료 다시 세기 · 신고 중 안내', () => {
  const rows = L.rowsOf('apt', { units: [JSON.parse(JSON.stringify(U84))] });
  const st = L.statsTable('apt', rows, { to: rows[0].date });
  assert.equal(rows[0].date, '20261212');
  const raw = U84[11].map(t => String(t[0])).concat(['20261212', '20261202']);
  const want = m => raw.filter(d => d >= L.periodFrom('20261212', m) && d <= '20261212').length;
  assert.match(st.rows[0][0], /2026\.11\.13~12\.12/); assert.match(st.rows[0][1], new RegExp('^' + want(1) + '건'));   // 1개월이 맨 위(대표 12/24 22:17)
  assert.equal(want(1), 4);
  assert.match(st.rows[3][1], new RegExp('^' + want(12) + '건'));
  assert.match(st.note, /12월 계약은 아직 신고 기간/);
  const t = L.table('apt', rows, {});
  assert.equal(t.rows[0][0], '2026.12.12'); assert.match(t.note, /12월 계약은 아직 신고 기간/);
  assert.match(t.cap, /최근 계약 5건/);
});
check('② 시세 파일보다 오래된 이번 달 파일(to=202610)이어도 11월 거래가 두 번 안 들어감(늦은 달 기준으로 자름)', () => {
  const old = Object.assign({}, REC, { to: '202610' });
  assert.deepEqual(L.recentOf(old, '대치동', '316', '은마', '84㎡대', '202611').map(t => t[0]), [20261212, 20261202]);
  assert.deepEqual(L.recentOf(old, '대치동', '316', '은마', '84㎡대', '').map(t => t[0]), [20261212, 20261202, 20261130]);   // 시세 끝 달을 모르면 파일 to 기준
});
check('② 시세 칸(u[6]·u[10]·u[5])은 바뀌지 않음(점수·시세 숫자 그대로)', () => {
  const u = JSON.parse(JSON.stringify(U84)); L.rowsOf('apt', { units: [u] }); L.tradesWithRecent(u, '202611');
  assert.deepEqual(u, U84);
});
check('③ price-sheet 따로 쓴 규칙 = trade-list recentOf (trade-list 없는 화면)', () => {
  const save = globalThis.JDJ_TLIST; delete globalThis.JDJ_TLIST;
  try {
    PS.RECX['11680'] = REC; PS.PTO['11680'] = '202611';
    for (const u of [U84, U74]) {
      const a = PS.withRecent(u)[11], b = L.tradesWithRecent(u, '202611', REC);
      assert.deepEqual(a, b);
    }
    const v = PS.withRecent(U84); assert.equal(v.pend, '202612'); assert.equal(v[11][0][0], 20261212); assert.deepEqual(U84[11].length, 3, '원래 행 그대로');
    const html = PS.tradesHtml(U84, [], { show: 10 });
    assert.match(html, /12월 계약은 아직 신고 기간/); assert.match(html, /2026\.12\.12|26\.12\.12/);
    delete PS.RECX['11680'];
    assert.equal(PS.withRecent(U84), U84, '파일 없으면 그대로');
  } finally { if (save) globalThis.JDJ_TLIST = save; }
});
check('① 단지 리포트: 기간 끝 = 이번 달 마지막 계약일 · 최신 거래에 12월 · 1개월 건수 다시 세기 · 신고 중 안내', () => {
  const D = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/danji-report/gangnam.json'), 'utf8'));
  const NOW = new Date('2026-12-20T01:30:00Z');
  const R0 = C.build(D, D.key, { now: NOW });
  const u = D.price.units.find(x => x[1] === '대치동' && x[2] === '은마' && x[3] === '84㎡대');
  const rec = { to: D.price.hist.to, last: 20261217, u: { [`대치동|${u[8]}|은마`]: [[20261212, 84.43, 7, 338000, 0, '84㎡대', 0], [20261210, 84.43, 9, 999999, 0, '84㎡대', 1], [20261202, 84.43, 8, 332000, 0, '84㎡대', 0], [20261130, 84.43, 4, 1, 0, '84㎡대', 0]] } };
  const R = C.build(Object.assign({}, D, { recent: rec }), D.key, { now: NOW });
  const got = PER.ymdOf(D.price.hist.v);
  assert.equal(R.period.end, got < '20261212' ? got : '20261212');   // 받은 날(12/19)을 넘지 않음
  assert.equal(R.period.to, '202612');
  assert(R.recent.some(t => t.ymd === '20261202'), '12/2 계약이 최신 거래에');
  assert(!R.recent.some(t => t.amt === 999999 || t.amt === 1), '해제·11월 줄 안 들어감');
  const all = u[11].map(t => ({ d: String(t[0]), dir: t[4] === 1 })).concat([{ d: '20261212' }, { d: '20261202' }]);
  for (const p of R.periods) assert.equal(p.n, all.filter(t => !t.dir && t.d >= p.from && t.d <= p.to).length, p.m + '개월');
  assert(R0.period.end < R.period.end, '예전보다 끝이 늦음');
  assert.match(R.period.note, /12월\) 계약은 신고 기한/);
  assert.deepEqual(R.trend, R0.trend, '시세 흐름 그래프(점수·시세 칸)는 그대로');
});
check('④ 화면 연결: 평형 받는 모든 화면이 이번 달 파일도 받음 · trades/·premium 이 trade-list 를 읽음', () => {
  const src = fs.readFileSync(path.join(__dirname, '../assets/trade-list.js'), 'utf8');
  assert.match(src, /preRecent\(g, loader\)/);
  const tp = fs.readFileSync(path.join(__dirname, '../trades/index.html'), 'utf8'); assert.match(tp, /T\.pendSay\(ALL\.pend\)/);
  const pv = fs.readFileSync(path.join(__dirname, '../premium/view/index.html'), 'utf8'); assert.match(pv, /trade-list\.js\?v=\d+"[^]*danji-report-core\.js/);
  const pm = fs.readFileSync(path.join(__dirname, '../premium/sample/index.html'), 'utf8'); assert.match(pm, /'trade-list\.js\?v=\d+'[^\]]*'danji-report-core\.js/);
  assert.match(fs.readFileSync(path.join(__dirname, '../assets/danji-report-core.js'), 'utf8'), /price_recent\/' \+ k\.code/);
  assert.match(fs.readFileSync(path.join(__dirname, '../assets/price-sheet.js'), 'utf8'), /recLoad\(sgg\)\]\)/);
});
console.log(`\n${n}개 통과, ${fails.length}개 실패`);
if (fails.length) process.exit(1);
