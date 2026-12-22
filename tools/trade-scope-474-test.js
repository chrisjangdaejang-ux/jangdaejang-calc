/* node tools/trade-scope-474-test.js [--real /path/to/comm/12770.json]
   #474 비서에 붙는 거래표와 trades/의 날짜·지역·건수 비교. 로컬 자료만 사용. */
'use strict';
const { test, after } = require('node:test');
const A = require('node:assert/strict');
const fs = require('node:fs');
const L = require('../assets/trade-list.js');
const NR = require('../assets/asst-nonres.js');
const { _autoTrades: autoTrades } = require('../assets/assistant-hybrid.js');
const code = '12770', gu = '장흥군', dong = '장흥읍 건산리';
const ix = { sgg: { [code]: { name: gu } } };
const savedFetch = global.fetch, savedRank = global.JDJ_ARANK;
let attempts = 0;
global.fetch = async () => { attempts++; throw Error('외부 요청 차단'); };
global.JDJ_ARANK = { regionOf: q => q.includes(gu) ? { kind: 'sgg', name: gu, codes: [code] } : null };
after(() => {
  global.fetch = savedFetch;
  global.JDJ_ARANK = savedRank;
  A.equal(attempts, 0, '원격 요청 없이 로컬 자료만 사용');
});

// 최신 계약일은 군 전체 12/20, 건산리 11/30. 월초·월말 양쪽과 인접한 달까지 넣는다.
const dates = [20261220, 20261201, 20261130, 20261128, 20261120, 20261115, 20261107, 20261101, 20261031, 20260601];
const deals = dates.map((d, i) => [d, i < 2 ? '관산읍 옥당리' : dong, i + '**', '근린생활', '일반상업',
  100 + i, 200 + i, null, 30000 + 1000 * i, 0, 2000]);
const doc = { to: '202612', tr: { g: deals } };
const all = L.rowsOf('bldg', doc);
const env = d => ({ ix, loadAux: async p => p === 'comm/' + code ? d : null });
const rankArgs = { kind: 'building', region: gu, dong, period: 'ym202611' };
const nov = { from: '20261101', to: '20261130' };

function rankTables(d, args) {
  const r = NR.rank([{ code, name: gu, doc: d }], args);
  A.ok(r.rows.length, '순위에 해당 거래가 있어야 함');
  return autoTrades([{ tool: 'nonres_rank', args, r: { ok: true, asOf: r.asOf,
    value: { head: r.head, rows: r.lines, total: r.total, basis: r.basis } } }], env(d));
}
function volumeTables(kind, E, patch = {}) {
  const args = { kind, code, months: 1 };
  const value = { ...args, area: gu, from: '202611', to: '202611', now: 6, ...patch };
  return autoTrades([{ tool: 'trade_volume', args, r: { ok: true, value } }], E);
}
function checkList(tables, kind, source, filter) {
  A.ok(tables && tables[1], kind + ' 거래 목록이 없음');
  const t = tables[1], rows = L.filter(source, filter), s = L.summary(kind, rows);
  A.equal(t.kind, kind);
  A.equal(t.sum.n, s.n, '요청 기간·지역의 전체 계약 수');
  A.equal(t.sum.med, s.med);
  A.deepEqual([t.sum.from, t.sum.to], [s.from, s.to]);
  A.deepEqual(t.rows, rows.slice(0, 5).map(r => L.cells(kind, r)));
  if (s.n > 5) {
    A.match(t.href, L.HREF_RE);
    const q = new URLSearchParams(t.href.split('?')[1]);
    for (const [k, v] of Object.entries({ k: kind, g: code, d: filter.dong || null, from: filter.from, to: filter.to }))
      A.equal(q.get(k), v, '더 보기 ' + k);
  }
}

test('읍·리 공백과 11월 양 끝 날짜를 유지하고 더 보기도 같은 6건', async () => {
  const t = await rankTables(doc, rankArgs);
  checkList(t, 'bldg', all, { dong, ...nov });
  A.equal(t[1].sum.n, 6);
});
test('기간별 표는 동을 거르기 전 시군구 최신일 기준', async () => {
  // 공백 파싱 문제와 독립적으로 기준일 차이만 확인한다.
  const simple = { to: doc.to, tr: { g: deals.map(([day, place, ...rest]) =>
    [day, place === dong ? '중앙동' : '남산동', ...rest]) } };
  const t = await rankTables(simple, { ...rankArgs, dong: '중앙동' });
  const rows = L.rowsOf('bldg', simple);
  const expected = L.statsTable('bldg', L.filter(rows, { dong: '중앙동' }), { to: rows[0].date });
  A.deepEqual(t[0].rows, expected.rows);
});
test('거래량 도구의 확정 월 구간을 적용하고 이후 계약 제외', async () => {
  checkList(await volumeTables('building', env(doc)), 'bldg', all, nov);
});
test('거래량 0건인 월에 다른 달의 계약을 표시하지 않음', async () => {
  const t = await volumeTables('building', env(doc), { from: '202609', to: '202609', now: 0 });
  if (t && t.length) A.equal(t.at(-1).sum.n, 0);
});
for (const bad of ['장흥읍 건산리!', '존재하지않는리']) {
  test('일치하지 않는 지역을 군 전체로 확대하지 않음 ' + bad, async () => {
    const t = await autoTrades([{ tool: 'nonres_rank', args: { ...rankArgs, dong: bad },
      r: { ok: true, asOf: '2026년 12월', value: {} } }], env(doc));
    if (t && t.length) {
      A.equal(t.at(-1).sum.n, 0);
      A.ok(!t.at(-1).href);
      if (t.length > 1) A.ok(t[0].rows.every(row => row[1] === '0건'));
    }
  });
}
for (const [toolKind, kind] of [['land', 'land'], ['factory', 'indu']]) {
  test(toolKind + ' 거래량에 연도별 개별 계약과 더 보기 연결', async () => {
    const rows = deals.map(r => L.txRow(kind, kind === 'land'
      ? [r[0], r[1], r[2], '대', r[4], r[6], r[8], 0] : r));
    const key = kind + '|' + code + '|2026';
    L.TXC[key] = rows;
    try {
      const idx = { y: { 2026: rows.length }, from: '20260601', to: '20261220' };
      const E = { ix, loadAux: async p => p === 'tx/' + kind + '/' + code ? idx : null };
      checkList(await volumeTables(toolKind, E), kind, rows, nov);
    } finally { delete L.TXC[key]; }
  });
}

if (process.argv[2] === '--real') {
  test('저장한 장흥군 상업업무용 공개자료의 2026년 11월 건산리 계약 비교', async () => {
    const d = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
    const rows = L.rowsOf('bldg', d), f = { dong, ...nov };
    const t = await rankTables(d, rankArgs);
    console.log({ screen: L.filter(rows, f).length, assistant: t?.[1]?.sum?.n, href: t?.[1]?.href });
    checkList(t, 'bldg', rows, f);
    A.deepEqual(t[0].rows, L.statsTable('bldg', L.filter(rows, { dong }), { to: rows[0].date }).rows);
  });
}

test('비서가 실제로 읽을 수 있는 거래 색인만 허용', () => {
  const re = require('../assets/asst-data-tools').AUX_RE;
  for (const p of ['price_recent/12770', 'silv/12770/index', 'silv/12770/2026',
    ...['villa','house','hrent','comm','bldg','indu','land'].map(k => 'tx/' + k + '/12770')]) A.match(p, re);
  for (const p of ['tx/test/12770','tx/land/../12770','silv/12770/abc','price_recent/127700']) A.doesNotMatch(p, re);
});
test('실제 순위 도구가 확정한 조건을 자동 거래표까지 전달', async () => {
  const T = require('../assets/assistant-tools');
  const E = { ...env(doc), loadNR: async () => doc };
  const tool = 'nonres_rank', args = { ...rankArgs, period: '지난달' };
  const r = await T.run({ tool, args }, E);
  A.deepEqual(r.tradeScope, { code, dong, from: '202611', to: '202611' });
  checkList(await autoTrades([{ tool, args, r }], E), 'bldg', all, { dong, ...nov });
});
test('숫자가 다른 집계·동 조건 누락·지목 제한은 더 넓은 목록으로 바꾸지 않는다', async () => {
  for (const extra of [{ now: 7 }, { dong, dongSum: null }, { jimok: '대' }, { kind: 'house' }])
    A.equal(await volumeTables('building', env(doc), extra), null);
});
test('마지막 조회 실패 뒤 이전 거래표를 붙이지 않는다', async () => {
  const x = { tool: 'nonres_rank', args: rankArgs, r: { ok: true, asOf: '2026년 12월' } };
  A.equal(await autoTrades([x, { ...x, r: { ok: false } }], env(doc)), null);
});

test('같은 해 마지막 계약이 정정되면 이전 연도 파일 캐시로 답하지 않음', async () => {
  const key = 'bldg|' + code + '|2026', old = L.loadTx;
  const idx = { k: 'bldg', g: code, y: { 2026: all.length }, to: all[0].date };
  const E = { ix, loadAux: async p => p === 'tx/bldg/' + code ? idx : null };
  try {
    L.TXC[key] = all.map((r, i) => i === 0 ? { ...r, date: '20261229' } : r);
    L.loadTx = async () => L.TXC[key] || all;
    checkList(await volumeTables('building', E), 'bldg', all, nov);
    A.equal(L.TXC[key], undefined);
    L.loadTx = async () => all.slice(1);
    A.equal(await volumeTables('building', E), null, '재조회도 색인과 다르면 거래표 보류');
  } finally { L.loadTx = old; delete L.TXC[key]; }
});
