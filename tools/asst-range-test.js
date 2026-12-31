/* 고객이 말한 달력 기간('1월부터 12월까지'·'올해 월별'·'작년') 그대로 답하는지(대표 12/31 15:51 — 외부 개발사 통화에서 나온 문제).
   합성 자료만 씀 · node tools/asst-range-test.js */
'use strict';
const T = require('../assets/trade-list.js'), V = require('../assets/asst-view.js'), TL = require('../assets/assistant-tools.js');
let ok = 0, bad = 0; const is = (n, c, x) => { if (c) ok++; else { bad++; console.log('실패', n, x === undefined ? '' : JSON.stringify(x)); } };
const R = (q, t) => { const r = T.rangeSaid(q, t || '20261231'); return r ? r.from + '~' + r.to + (r.monthly ? 'm' : '') : null; };
[['은마 2026년 1월부터 12월까지 매매 실거래를 월별로', '20260101~20261231m'], ['1월부터 6월까지 거래', '20260101~20260630'], ['1~3월 거래', '20260101~20260331'], ['올해 거래 월별', '20260101~20261231m'], ['작년 실거래', '20250101~20251231'],
  ['2026년 5월 거래', '20260501~20260531'], ['2026.03~2026.08 거래', '20260301~20260831'], ['11월부터 2월까지 전세', '20251101~20260228'], ['2025년 10월~2026년 3월 매매', '20251001~20260331'], ['3월부터 지금까지 거래', '20260301~20261231'], ["'25년 3월부터 8월까지 매매", '20250301~20250831'],
  ['최근 3년 거래', null], ['최근 3개월 거래', null], ['2025년 준공 아파트 시세', null], ['2027년 1월 입주 아파트 시세', null], ['3~5월 이사', null], ['1-2단지 거래', null], ['2026-07-15 거래', null], ['작년보다 올랐어?', null], ['2026년 세금 바뀐 거', null], ['2026년 1월부터 3월까지 입주하는 아파트 시세', null]
].forEach(([q, w]) => is('읽기 ' + q, R(q) === w, R(q)));
is('끝이 아직 오지 않은 달이면 오늘까지', R('1월부터 12월까지 거래', '20270315') === '20260101~20261231' || R('1월부터 12월까지 거래', '20270315') === '20270101~20270315', R('1월부터 12월까지 거래', '20270315'));
/* 합성 자료: 가람아파트 달마다 1건(3월 없음) + 다른 단지 + 이번 달 신고 중 */
const u = (nm, j, tr) => ['11111', '시험동', nm, '84㎡대', 84, tr.length, [], [], j, null, null, tr], tr = [];
for (let m = 1; m <= 12; m++) if (m !== 3) tr.push([20260000 + m * 100 + 5, 84.5, m, 100000 + m * 1000, 0]);
tr.push([20251220, 84.5, 3, 90000, 0], [20240110, 84.5, 3, 80000, 0]);
const price = { units: [u('가람', '1', tr.slice().sort((a, b) => b[0] - a[0])), u('가람2차', '2', [[20260515, 84.5, 3, 500000, 0]])], hist: { to: 202612 } };
const ix = { sgg: { 11111: { name: '시험구', sido: '시험시' } }, sido: [] };
const E = () => ({ today: '2026-12-31', ix, loadAux: async p => (p === 'price/11111' ? price : null), sggList: [], sidoList: [] });
(async () => {
  const at = { code: '11111', region: '시험구', dong: '시험동', kind: 'apt', deal: 'sale' }, q = '시험동 가람아파트 2026년 1월부터 12월까지 매매 실거래를 월별로 빠짐없이 보여줘';
  const base = { ok: true, value: { head: '최근 1년' }, tradeTables: [{ cap: '옛 표' }] }, r = await V.rangeFill('area_trades', at, base, q, E()), v = r.value.range;
  is('동 도구를 불러도 이름이 있는 단지만', v.scope === '시험구 시험동 가람' && v.n === 11, v);
  is('달마다 12줄, 거래 없는 달은 0건', v.months.length === 12 && v.months[2].n === 0 && v.months[0].n === 1 && v.months[11].med === 112000, v.months);
  is('표 두 개·옛 표 대신', r.tradeTables.length === 2 && r.tradeTables[0].rows.length === 12 && r.tradeTables[1].rows.length === 11 && r.range1 === 1);
  is('목록은 5줄 펼치고 접음 + 전체 목록 주소에 기간', r.tradeTables[1].fold === 5 && /from=20260101&to=20261231/.test(r.tradeTables[1].href), r.tradeTables[1].href);
  is('원래 값도 남음', r.value.head === '최근 1년');
  const d = await V.rangeFill('danji_find', { name: '가람' }, { ok: true, value: { code: '11111', dong: '시험동', apt: '가람', jibun: '1' } }, q, E()); is('단지 찾기 결과로도 같은 값', d.value.range.n === 11);
  const old = await V.rangeFill('area_trades', at, base, '가람 2023년 11월부터 2024년 2월까지 매매 거래', E()); is('자료 없는 달은 0건이 아님', old.value.range.months.map(x => x.n).join() === ',,1,0' && /부터/.test(old.tradeTables[0].note), old.value.range.months);
  const x = await V.rangeFill('area_trades', at, base, '가람 최근 3개월 거래', E()); is('최근 N개월은 예전 그대로', x === base);
  const y = await V.rangeFill('acq_tax', {}, base, q, E()); is('거래 도구가 아니면 그대로', y === base);
  const e0 = E(); e0.qText = q; e0.loadAux = async () => { throw new Error('x'); }; const z = await TL.run({ id: 't', tool: 'area_trades', args: { kind: 'apt', region: '시험구', dong: '시험동' } }, e0); is('자료 오류에도 멈추지 않음', z && typeof z === 'object');
  const tb = V.rangeTablesOf([{ tool: 'area_trades', r }, { tool: 'recent_trades', r: { ok: true, tradeTables: [{ cap: '다른 표' }] } }]); is('답의 거래 표는 말한 기간 표', tb === r.tradeTables); is('없으면 null', V.rangeTablesOf([{ tool: 'area_trades', r: base }]) === null);
  console.log(`달력 기간 시험 ${ok}/${ok + bad}`); process.exit(bad ? 1 : 0);
})();
