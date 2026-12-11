/* 집예보 계산 정확성 전수 검증(대표 2026-12-10 22:27 지시) — 실행: node tools/accuracy-audit-test.js [--verbose]
   ───────────────────────────────────────────────────────────────────────────
   tools/accuracy-oracle.js(엔진 코드를 쓰지 않고 조문 문언대로 따로 만든 정답 계산기)로 경우의 수를 격자로 만들어
   화면·내 비서가 함께 쓰는 엔진(tax/tax-engine.js · tax/transfer-engine.js · assets/loan-core.js · assets/loan-rules.js · chungyak/cy-engine.js)과
   원 단위까지 맞춰 본다. 경계값: 6억·9억·12억·15억·25억(±1원), 주택 1·2·3·4채, 조정·비조정, 일시적 2주택, 생애최초, 85㎡ 초과,
   보유 1·2·3년 응당일 전후, 거주 2·3년, 2017.8.3 전후 취득, 중과 유예 기간 안·밖, 종부세 공제 경계, 증여 관계·세대생략 등.
   부동산 종류: 아파트·빌라(연립·다세대)·단독·다가구(=주택) / 오피스텔(취득 시 주택 아님) / 상가·건물 / 토지 / 농지 / 법인 주택.
   결과 요약은 맨 끝에 계산기별 '경우 수 · 틀림' 표로 나온다. 하나라도 틀리면 종료 코드 1. */
'use strict';
const O = require('./accuracy-oracle.js');
const T = require('../tax/tax-engine.js');
const X = require('../tax/transfer-engine.js');
const L = require('../assets/loan-core.js');
const CYE = require('../chungyak/cy-engine.js');
const RC = require('../assets/rent-core.js');
const VERBOSE = process.argv.includes('--verbose');
const E = 1e8;
const stat = {}, fails = [];
function eq(group, id, got, want, info) {
  const s = stat[group] = stat[group] || { n: 0, bad: 0 };
  s.n++;
  const ok = got === want || (typeof want === 'number' && typeof got === 'number' && Math.abs(got - want) < 1e-6);
  if (!ok) { s.bad++; if (fails.length < 400) fails.push({ group, id, got, want, info }); }
}

/* ===== 1. 취득세 — 주택(아파트·빌라·단독·다가구 공통) ===== */
const PRICES = [5e7, 1 * E, 3 * E, 6 * E - 1, 6 * E, 6 * E + 1, 6.5 * E, 7 * E, 7.5 * E, 7.77e8, 8 * E, 8.5 * E, 9 * E - 1, 9 * E, 9 * E + 1, 10 * E, 12 * E, 12 * E + 1, 15 * E, 25 * E, 30 * E];
for (const price of PRICES) for (const houses of [1, 2, 3, 4]) for (const adj of [false, true]) for (const temp of [false, true]) for (const over85 of [false, true])
  for (const fs of [0, 1, 2]) {   // 0 생애최초 아님, 1 생애최초(200만 한도), 2 생애최초 소형(300만 한도)
    if (temp && houses !== 2) continue;
    const a = { price, houses, adj, temp, over85, first: fs > 0, firstSmall: fs === 2 };
    const g = T.acqTax(a), w = O.acq(Object.assign({ kind: 'house' }, a));
    const id = JSON.stringify(a);
    eq('취득세(주택)', id + ' rate', g.rate, w.rate);
    eq('취득세(주택)', id + ' acq', g.acq, w.acq);
    eq('취득세(주택)', id + ' edu', g.edu, w.edu);
    eq('취득세(주택)', id + ' farm', g.farm, w.farm);
    eq('취득세(주택)', id + ' total', g.total, w.total);
  }
/* 매수 화면(buyerAcqTax)이 같은 엔진 결과를 내는지: 무주택·생애최초·1주택(처분 조건)·다주택 */
for (const price of PRICES) for (const regulated of [false, true]) for (const large of [false, true]) for (const own of ['none', 'first', 'one', 'multi']) {
  const g = T.buyerAcqTax(price, { own, regulated, large });
  const a = own === 'first' ? { houses: 1, first: true } : own === 'one' ? { houses: 2, adj: regulated, temp: true } : own === 'multi' ? { houses: 3, adj: regulated } : { houses: 1 };
  const w = O.acq(Object.assign({ kind: 'house', price, over85: large }, a));
  eq('취득세(매수 화면)', `${price} ${own} ${regulated} ${large}`, g.total, w.total);
}
/* 주택 외·법인 — 엔진 acqTaxKind(종류별 공용 함수) */
const KINDS_NON = ['offi', 'comm', 'building', 'land', 'farmland'];
if (T.acqTaxKind) {
  for (const price of PRICES) for (const kind of KINDS_NON) {
    const g = T.acqTaxKind({ kind, price }), w = O.acq({ kind, price });
    eq('취득세(오피스텔·상가·건물·토지·농지)', kind + ' ' + price + ' total', g.total, w.total);
    eq('취득세(오피스텔·상가·건물·토지·농지)', kind + ' ' + price + ' rate', g.rate, w.rate);
  }
  for (const price of PRICES) for (const over85 of [false, true]) {
    const g = T.acqTaxKind({ kind: 'apt', price, corp: true, over85 }), w = O.acq({ kind: 'house', price, corp: true, over85 });
    eq('취득세(법인 주택)', price + ' ' + over85, g.total, w.total);
  }
  for (const kind of ['apt', 'villa', 'dandok', 'dagagu', 'house']) for (const price of PRICES) for (const houses of [1, 2, 3]) {
    const g = T.acqTaxKind({ kind, price, houses, adj: true }), w = O.acq({ kind: 'house', price, houses, adj: true });
    eq('취득세(주택 종류 이름별)', kind + ' ' + price + ' ' + houses, g.total, w.total);
  }
} else eq('취득세(오피스텔·상가·건물·토지·농지)', 'acqTaxKind 함수 있음', false, true);
/* 오피스텔 상자(tax/offi-tax.js)도 같은 값 */
{ const OF = require('../tax/offi-tax.js');
  for (const man of [5000, 15000, 30000, 77777, 120000]) eq('취득세(오피스텔·상가·건물·토지·농지)', 'offi-box ' + man, OF.offiAcqTax(man).total, O.acq({ kind: 'offi', price: man * 1e4 }).total); }

/* ===== 2. 양도소득세 — 주택 ===== */
const addY = (d, n) => T.addYears(d, n), addD = (d, n) => T.addDays(d, n);
const SALES = ['2026-12-15', '2025-06-01', '2026-05-09', '2026-05-10'];
const HOLDS = [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, -1], [3, 0], [5, 0], [10, 0], [15, 0], [20, 0]];
const PAIRS = [[3 * E, 8 * E], [8 * E, 12 * E], [8 * E, 12 * E + 1], [6 * E, 15 * E], [10 * E, 25 * E], [20 * E, 40 * E], [9 * E, 7 * E]];
for (const sale of SALES) for (const [hy, dd] of HOLDS) for (const [ap, sp] of PAIRS) for (const houses of [1, 2, 3]) for (const acqAdj of [false, true]) for (const saleAdj of [false, true])
  for (const resid of [0, 23, 24, 35, 36, 60, 120, 240]) {
    // 응당일 바로 전날 양도: acq = sale − n년 + 1일 → 만 n−1년
    const acqDate = addD(addY(sale, -hy), dd ? 1 : 0);
    if (acqDate > sale) continue;
    const residMonths = Math.min(resid, T.fullMonths(acqDate, sale));
    const p = { acqDate, acqPrice: ap, saleDate: sale, salePrice: sp, expenses: 0, residMonths, houses, acqAdj, saleAdj, tempTwo: null, law: 'current' };
    const g = T.calcCGT(p), w = O.cgtHouse(p);
    eq('양도세(주택)', JSON.stringify(p), g.total, w.total, { g: [g.exempt, g.heavy, g.ltdRate, g.base], w: [w.exempt, w.heavy, w.ltdRate, w.base] });
  }
/* 2017.8.3 전후 취득(거주 요건) */
for (const acqDate of ['2017-08-02', '2017-08-03']) for (const resid of [0, 24]) {
  const p = { acqDate, acqPrice: 5 * E, saleDate: '2026-12-15', salePrice: 11 * E, expenses: 0, residMonths: resid, houses: 1, acqAdj: true, saleAdj: true, tempTwo: null, law: 'current' };
  eq('양도세(주택)', '2017.8.3 경계 ' + acqDate + ' ' + resid, T.calcCGT(p).total, O.cgtHouse(p).total);
}
/* 토지·상가·건물(주택 외) — 엔진 cgtNonHouse */
if (T.cgtNonHouse) {
  for (const [hy, dd] of HOLDS) for (const [ap, sp] of PAIRS) for (const nonBiz of [false, true]) for (const kind of ['land', 'comm', 'building']) {
    const sale = '2026-12-15', acqDate = addD(addY(sale, -hy), dd ? 1 : 0);
    const p = { kind, acqDate, saleDate: sale, acqPrice: ap, salePrice: sp, expenses: 1e7, nonBiz: kind === 'land' && nonBiz };
    eq('양도세(토지·상가·건물)', JSON.stringify(p), T.cgtNonHouse(p).total, O.cgtNonHouse(p).total);
  }
} else eq('양도세(토지·상가·건물)', 'cgtNonHouse 함수 있음', false, true);

/* ===== 3. 재산세 — 주택·주택 외 ===== */
const GONGSI = [5e7, 6e7, 1.5 * E, 3 * E, 3 * E + 1, 4.5 * E, 6 * E, 6 * E + 1, 9 * E, 9 * E + 1, 12 * E, 20 * E, 50 * E];
for (const price of GONGSI) for (const one of [false, true]) {
  const g = T.propertyTax({ price, one }), w = O.propHouse(price, one);
  eq('재산세(주택)', price + ' ' + one + ' total', g.total, w.total);
  eq('재산세(주택)', price + ' ' + one + ' tax', g.tax, w.tax);
}
if (T.propTaxNonHouse) {
  for (const bldg of [0, 1 * E, 5 * E]) for (const land of [0, 1 * E, 2 * E / 0.7, 5 * E, 20 * E]) for (const landKind of ['sep', 'gen']) {
    const g = T.propTaxNonHouse({ bldg, land, landKind }), w = O.propNonHouse({ bldg, land, landKind });
    eq('재산세(상가·건물·토지)', `${bldg} ${land} ${landKind}`, g.total, w.total);
  }
} else eq('재산세(상가·건물·토지)', 'propTaxNonHouse 함수 있음', false, true);

/* ===== 4. 종부세(주택 2026년분 산출세액, 토지) ===== */
const SETS = [[12 * E], [12 * E + 1], [14 * E], [20 * E], [40 * E], [6 * E, 4 * E], [6 * E, 10 * E], [10 * E, 15 * E], [5 * E, 5 * E, 5 * E], [10 * E, 20 * E, 30 * E], [30 * E, 40 * E, 50 * E, 60 * E]];
for (const prices of SETS) for (const one of [false, true]) for (const corp of [false, true]) {
  const g = T.compTax({ prices, one, corp }), w = O.cptCalc({ prices, one, corp });
  eq('종부세(주택)', `${prices.join('+')} one=${one} corp=${corp} base`, g.base, w.base);
  eq('종부세(주택)', `${prices.join('+')} one=${one} corp=${corp} calc`, g.calc, w.calc);
}
/* 세액공제 한도 80%: 70세 + 15년 = 40 + 50 → 80% */
for (const [age, years, rate] of [[59, 4, 0], [60, 5, 0.4], [65, 10, 0.7], [70, 15, 0.8], [64, 9, 0.4], [69, 14, 0.7]]) eq('종부세(주택)', `세액공제 ${age}세 ${years}년`, T.compTax({ prices: [20 * E], one: true, age, years }).creditRate, rate);
if (T.compTaxLand) {
  for (const land of [4 * E, 5 * E, 5 * E + 1, 20 * E, 50 * E]) eq('종부세(토지)', 'gen ' + land, T.compTaxLand({ land, landKind: 'gen' }).calc, O.cptLand({ land, landKind: 'gen' }).calc);
  for (const land of [70 * E, 80 * E, 81 * E, 300 * E, 500 * E]) eq('종부세(토지)', 'sep ' + land, T.compTaxLand({ land, landKind: 'sep' }).calc, O.cptLand({ land, landKind: 'sep' }).calc);
} else eq('종부세(토지)', 'compTaxLand 함수 있음', false, true);

/* ===== 5. 증여세·상속세 ===== */
for (const value of [1e7, 2e7, 5e7, 5.05e7, 1.5 * E, 6 * E, 6.5 * E, 10 * E, 20 * E, 20 * E + 1, 35 * E]) for (const rel of ['spouse', 'child', 'minor', 'parent', 'relative', 'other'])
  for (const marriage of [false, true]) for (const skip of [false, true]) for (const debt of [0, 1 * E]) {
    const p = { value, rel, marriage, skip, debt };
    eq('증여세', JSON.stringify(p), T.giftTax(p).tax, O.gift(p).tax);
  }
for (const house of [3 * E, 5 * E, 10 * E, 20 * E, 50 * E]) for (const fin of [0, 1e7, 5e7, 3 * E, 15 * E]) for (const spouse of [false, true]) for (const debt of [0, 1 * E]) {
  const g = X.inheritTax({ house, fin, debt, spouse, children: 2 }), w = O.inherit({ house, fin, debt, spouse });
  eq('상속세', `${house} ${fin} ${spouse} ${debt}`, g.tax, w.tax);
}

/* ===== 6. 중개보수(만원, 부가세 전) ===== */
const AMTS = [1000, 4999, 5000, 9999, 10000, 19999, 20000, 59999, 60000, 89999, 90000, 119999, 120000, 149999, 150000, 300000];
for (const amt of AMTS) {
  const g = L.brokerSale(amt), w = O.broker('house', 'sale', amt);
  eq('중개보수(주택 매매)', String(amt), Math.round(g.brokerBase * 100) / 100, Math.round(w.fee * 100) / 100);
  const gl = L.brokerLease(amt, 0), wl = O.broker('house', 'lease', amt);
  eq('중개보수(주택 임대차)', String(amt), gl.feeBase, Math.round(wl.fee * 10) / 10);
}
for (const [dep, rent] of [[500, 30], [1000, 50], [3000, 20], [2000, 100], [5000, 50], [10000, 150], [30000, 300]]) {
  eq('중개보수(주택 임대차)', `월세 ${dep}/${rent} 거래금액`, L.brokerLease(dep, rent).base, O.leaseAmt(dep, rent));
}
if (L.brokerKind) {
  for (const amt of AMTS) for (const kind of ['offi', 'comm', 'land', 'building']) for (const deal of ['sale', 'lease']) {
    const g = L.brokerKind(kind, deal, amt, 0), w = O.broker(kind === 'offi' ? 'offi' : 'other', deal, amt);
    eq('중개보수(오피스텔·상가·토지·건물)', `${kind} ${deal} ${amt}`, Math.round(g.feeBase * 100) / 100, Math.round(w.fee * 100) / 100);
  }
  for (const kind of ['apt', 'villa', 'dandok', 'dagagu']) for (const amt of AMTS) eq('중개보수(주택 종류 이름별)', `${kind} ${amt}`, Math.round(L.brokerKind(kind, 'sale', amt).feeBase * 100) / 100, Math.round(O.broker('house', 'sale', amt).fee * 100) / 100);
} else eq('중개보수(오피스텔·상가·토지·건물)', 'brokerKind 함수 있음', false, true);

/* ===== 7. 전월세 전환율 상한 ===== */
if (RC.convCap) {
  for (const base of [0.5, 1.5, 2.5, 3.25, 8, 9]) for (const kind of ['apt', 'villa', 'offi', 'comm']) eq('전월세 전환율 상한', `${kind} ${base}`, RC.convCap(kind, base).cap, O.convCap(kind === 'comm' ? 'comm' : 'house', base));
} else eq('전월세 전환율 상한', 'convCap 함수 있음', false, true);
/* 실제 전환율(사용자 값) — rent-core convRate: 월세 × 12 ÷ (전세 − 월세 보증금) */
for (const [j, d, w] of [[30000, 10000, 70], [50000, 20000, 100], [20000, 5000, 50]]) eq('전월세 전환율 상한', `convRate ${j}/${d}/${w}`, Math.round(RC.convRate(j, d, w) * 1e6) / 1e6, Math.round(w * 12 / (j - d) * 1e6) / 1e6);

/* ===== 8. 청약 가점 ===== */
const CY = CYE.CY;
for (let m = 0; m <= 240; m++) eq('청약 가점(통장)', String(m), CY.accScore(m), O.cyAccount(m));
for (let n = 0; n <= 9; n++) eq('청약 가점(부양가족)', String(n), CY.dependents(n, CY.d8('2026-12-10')).pts, O.cyDeps(n));
/* 무주택: 1995-01-01생 미혼(만 30세 = 2025-01-01) → 기준일마다 */
for (let y = 2025; y <= 2042; y++) for (const md of ['-01-01', '-06-30', '-12-31']) {
  const ref = y + md, r = CY.homeless({ birth: '1995-01-01', own: false }, CY.d8(ref));
  const yrs = O.yearsBetween('2025-01-01', ref);
  eq('청약 가점(무주택)', ref, r.pts, O.cyHomeless(yrs));
}

/* ===== 9. 대출 ===== */
for (const r of [2, 3.5, 4, 5.5, 7]) for (const n of [10, 30, 40]) eq('대출(원리금 균등)', `${r}% ${n}년`, Math.round(L.annuity(r, n) * 1e6) / 1e6, Math.round(O.pvAnnuity(r, n) * 1e6) / 1e6);
for (const P of [50000, 149999, 150000, 150001, 249999, 250000, 250001, 400000]) for (const g of ['reg', 'capfree']) eq('대출(집값별 최대)', `${g} ${P}`, L.capByPrice(P, { capital: true, regulated: g === 'reg' }), O.capByPrice(P));
eq('대출(집값별 최대)', 'local 무제한', L.capByPrice(300000, { capital: false, regulated: false }), Infinity);
/* LTV·DSR 한도: 소득 없을 때 min(LTV, 가격대), 소득 있을 때 DSR 식 */
for (const P of [60000, 100000, 150000, 200000, 300000]) for (const g of ['reg', 'capfree', 'local']) for (const own of ['none', 'first', 'one']) for (const income of [5000, 10000, 20000]) {
  const r = L.limit({ price: P, g, own, income, rate: 4, rtype: 'var' });
  const ltv = L.R.LTV[g][own].v, capv = g === 'local' ? Infinity : O.capByPrice(P);
  const stress = g === 'local' ? 1.5 * 0.5 : 3.0;
  const term = g === 'local' ? 30 : 30;
  const dsr = income * 0.4 / 12 * O.pvAnnuity(4 + stress, term);
  const ab = Math.min(P * ltv, capv), dsrOff = ab <= 10000;
  const dti = L.R.DTI[g] ? income * L.R.DTI[g].v / 12 * O.pvAnnuity(4, term) : Infinity;
  const want = Math.max(0, Math.min(ab, dsrOff ? Infinity : dsr, dti));
  eq('대출(LTV·DSR·DTI 한도)', `${P} ${g} ${own} ${income}`, Math.round(r.L), Math.round(want));
}

/* ===== 10. 갈아타기(switch/switch-core.js) — 판 돈 정산·새 집 취득비용이 같은 세금·중개보수 식인지 ===== */
{ const SW = require('../switch/switch-core.js');
  for (const P of [50000, 90000, 120000, 150000, 250000]) for (const regulated of [false, true]) for (const large of [false, true]) {
    const c = SW.buyCost(P, { regulated }, { houses: 1, large });
    const want = O.acq({ kind: 'house', price: P * 1e4, houses: 2, adj: regulated, temp: true, over85: large }).total / 1e4 + O.broker('house', 'sale', P).fee * 1.1;
    eq('갈아타기(새 집 취득비용)', `${P} ${regulated} ${large}`, Math.round(c.total * 100) / 100, Math.round(want * 100) / 100);
  }
  for (const [sale, acq, y] of [[150000, 80000, 5], [100000, 90000, 1], [300000, 150000, 10]]) for (const houses of [1, 2]) {
    const acqDate = T.addYears('2026-12-15', -y);
    const r = SW.sell({ sale, acq, exp: 0, acqDate, saleDate: '2026-12-15', residMonths: y * 12, houses, acqAdj: true, saleAdj: true, oldLoan: 20000 });
    const cg = O.cgtHouse({ acqDate, saleDate: '2026-12-15', acqPrice: acq * 1e4, salePrice: sale * 1e4, residMonths: y * 12, houses, acqAdj: true, saleAdj: true }).total / 1e4;
    eq('갈아타기(판 돈 정산)', `${sale}/${acq}/${y}년/${houses}주택 순현금`, Math.round(r.net * 100) / 100, Math.round((sale - 20000 - cg - O.broker('house', 'sale', sale).fee * 1.1) * 100) / 100);
  } }

/* 갈아타기 필요경비 추정 — 산 날 기준 세율·중개보수(2014~2019 1·2·3%, 2015.4.14~2021.10.18 요율) */
{ const SW = require('../switch/switch-core.js');
  const hist = (P, d) => { const r = d >= '2020-01-01' ? O.houseStdRate(P * 1e4) : P <= 60000 ? 0.01 : P <= 90000 ? 0.02 : 0.03;
    const T2 = d >= '2021-10-19' ? null : d >= '2015-04-14' ? [[5000, 0.006, 25], [20000, 0.005, 80], [60000, 0.004], [90000, 0.005], [Infinity, 0.009]] : [[5000, 0.006, 25], [20000, 0.005, 80], [60000, 0.004], [Infinity, 0.009]];
    let fee; if (!T2) fee = O.broker('house', 'sale', P).fee; else for (const [lim, rr, cap] of T2) if (P < lim) { fee = cap ? Math.min(P * rr, cap) : P * rr; break; }
    return Math.floor(P * 1e4 * r) / 1e4 + Math.floor(P * 1e4 * r * 0.1) / 1e4 + fee * 1.1; };
  for (const P of [4000, 30000, 59999, 60000, 70000, 90000, 90001, 150000]) for (const d of ['2013-05-01', '2014-01-01', '2015-04-13', '2015-04-14', '2019-12-31', '2020-01-01', '2021-10-18', '2021-10-19', '2025-01-01'])
    eq('갈아타기(필요경비 산 날 기준 추정)', `${P} ${d}`, Math.round(SW.expEstimate(P, d).total * 100) / 100, Math.round(hist(P, d) * 100) / 100); }

/* ===== 결과 ===== */
const groups = Object.keys(stat);
let total = 0, bad = 0;
console.log('계산기                                   경우 수   틀림');
for (const k of groups) { total += stat[k].n; bad += stat[k].bad; console.log(k.padEnd(36, ' ') + String(stat[k].n).padStart(8) + String(stat[k].bad).padStart(7)); }
console.log('합계'.padEnd(36, ' ') + String(total).padStart(8) + String(bad).padStart(7));
if (fails.length) {
  const by = {}; fails.forEach(f => (by[f.group] = by[f.group] || []).push(f));
  for (const [g, list] of Object.entries(by)) { console.log('\n✗ ' + g + ' — 처음 ' + Math.min(list.length, VERBOSE ? 50 : 5) + '건'); list.slice(0, VERBOSE ? 50 : 5).forEach(f => console.log('  ', f.id, '엔진', f.got, '정답', f.want, f.info ? JSON.stringify(f.info) : '')); }
}
if (typeof module !== 'undefined' && require.main !== module) module.exports = { stat, fails };
process.exit(bad ? 1 : 0);
