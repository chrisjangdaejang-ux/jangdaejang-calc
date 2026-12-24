/* engine #333 완료 기준 3 — AI 도구 = 직접 입력 계산기(같은 엔진·같은 값) 동등성 시험
   취득세: 도구 acq_tax ↔ tax/tax-ui.js 와 같은 T.acqTax · 양도세: 도구 transfer_tax ↔ tax/tax-ui.js 와 같은 T.calcCGT · 대출: 도구 loan_limit ↔ loan/index.html 과 같은 L.limit
   입력 격자(가격·주택 수·조정·면적·소득·기간)마다 원 단위까지 같아야 통과 · 실행: node tools/calc-equiv-test.js */
'use strict';
const AT = require('../assets/assistant-tools.js'), T = require('../tax/tax-engine.js'), L = require('../assets/loan-core.js'), G = require('../assets/guide-core.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } else console.log('✓ ' + k); };
const E = { L, T, G, ADJ: { isAdjusted: () => false, info: () => null }, today: '2026-12-23' };
(async () => {
  /* 취득세 */
  let bad = [], cnt = 0;
  for (const price of [15000, 30000, 59000, 60000, 75000, 90000, 120000, 250000])
    for (const houses of [1, 2, 3]) for (const over85 of ['n', 'y']) {
      const r = await AT.run({ id: 'e', tool: 'acq_tax', args: { price, houses, over85 } }, E); cnt++;
      const d = T.acqTax({ price: price * 1e4, houses, adj: false, over85: over85 === 'y', temp: false, first: false });
      const tv = r && r.ok && r.value ? Math.round(r.value.total * 1e4) : null, dv = Math.round(d.total);
      if (tv == null || Math.abs(tv - dv) > 1e4) bad.push({ price, houses, over85, tool: r && r.value && r.value.total, page: dv });
    }
  check(`취득세 ${cnt}개 입력: 도구 = 계산기 엔진(만 원 단위)`, !bad.length, bad.slice(0, 5));
  /* 양도세: 날짜·값·거주가 정확히 주어진 경우 */
  bad = []; cnt = 0;
  for (const [acq, acqp, salep, hh, rsm] of [['2015-03-10', 50000, 110000, 1, 60], ['2019-06-01', 70000, 130000, 1, 0], ['2012-01-15', 30000, 60000, 1, 120], ['2020-08-20', 40000, 52000, 2, 0], ['2010-05-05', 80000, 250000, 1, 180], ['2023-02-01', 50000, 60000, 1, 12]]) {
    const r = await AT.run({ id: 'e', tool: 'transfer_tax', args: { acq, acqp, salep, hh, rs_months: rsm, sale_date: '2026-12-23', acq_adj: 'n' } }, E); cnt++;
    const ex = Math.round(require('../tax/exp-estimate.js').estimate(acqp, acq).total) * 1e4;   // 세금 화면도 필요경비 칸을 비우면 같은 추정값(대표 12/24 10:50)
    const d = T.calcCGT({ acqDate: acq, acqPrice: acqp * 1e4, price: salep * 1e4, expenses: ex, residMonths: rsm, living: rsm > 0, houses: hh, acqAdj: false, adjAt: () => false, saleDate: '2026-12-23', salePrice: salep * 1e4, saleAdj: false });
    const tv = r && r.ok && r.value ? r.value.total : null, dv = Math.round(d.total / 1e4);
    if (tv == null || Math.abs(tv - dv) > 1) bad.push({ acq, acqp, salep, hh, rsm, tool: tv, page: dv, why: r && !r.ok ? r.why + ':' + (r.need || []).join() : '' });
  }
  check(`양도세 ${cnt}개 입력: 도구 = 계산기 엔진(만 원 단위)`, !bad.length, bad);
  /* 대출 한도 */
  bad = []; cnt = 0;
  for (const price of [30000, 60000, 90000, 150000]) for (const income of [4000, 8000, 15000]) for (const own of ['none', 'first', 'one']) for (const group of [L.ANY_GROUP, 'reg', 'local'].filter(Boolean)) {
    const r = await AT.run({ id: 'e', tool: 'loan_limit', args: { price, income, own, group } }, E); cnt++;
    if (!r || !r.ok) { bad.push({ price, income, own, group, why: r && r.why }); continue; }
    const rate = r.value && r.value.rate != null ? r.value.rate : undefined;
    const d = L.limit({ price, g: group, own, income, debt: 0, rate });
    if (Math.abs((r.value.max || 0) - (d.max != null ? d.max : d.limit)) > 1) bad.push({ price, income, own, group, tool: r.value.max, page: d.max != null ? d.max : d.limit });
  }
  check(`대출 한도 ${cnt}개 입력: 도구 = 대출 계산기(loan/ L.limit) 같은 값`, !bad.length, bad.slice(0, 5));
  /* 취득세 — 종류(engine #333 v2 도구 층): 아파트·빌라·단독·다가구는 주택 세율(T.acqTax), 오피스텔·상가·건물·토지·농지는 T.acqTaxKind · 인자 모양 정규화(true·'예'·house) 뒤에도 같은 값 */
  bad = []; cnt = 0;
  for (const price of [20000, 50000, 70000, 95000, 180000]) for (const kind of ['apt', 'villa', 'dandok', 'dagagu', 'house', 'offi', 'comm', 'building', 'land', 'farmland']) for (const o85 of [true, false, 'y', 'n', '예']) {
    const r = await AT.run({ id: 'e', tool: 'acq_tax', args: { price, houses: 1, kind, over85: o85 } }, E); cnt++;
    const big = o85 === true || o85 === 'y' || o85 === '예', k2 = kind === 'house' ? 'dandok' : kind;
    const d = T.isHouseKind(k2) ? T.acqTax({ price: price * 1e4, houses: 1, adj: false, over85: big, temp: false, first: false }) : T.acqTaxKind({ kind: k2, price: price * 1e4, corp: false, over85: big });
    const tv = r && r.ok && r.value ? Math.round(r.value.total * 1e4) : null;
    if (tv == null || Math.abs(tv - Math.round(d.total)) > 1e4) bad.push({ price, kind, o85, tool: r && (r.value ? r.value.total : r.why), page: Math.round(d.total / 1e4) });
  }
  check(`취득세 종류별 ${cnt}개 입력(인자 모양 정규화 포함): 도구 = 계산기 엔진`, !bad.length, bad.slice(0, 5));
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})();
