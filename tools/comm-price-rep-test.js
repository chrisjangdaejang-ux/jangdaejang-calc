/* comm_price 대표값 = 공용 계산 rep-core(대표 12/27 '입력 검색·지도·AI 같은 계산' · 4회차 s070 세종 1,449만 ≠ 거래 목록 1,538만)
   tx 행(거래 목록과 같은 원자료)을 받으면 REP.commPpy 로: 구분상가 전용·지분 제외 / 통건물 대지(+같은 기간 연면적 참고) · 기간 SSOT · 같은 묶음 총액 가운데값 */
'use strict';
const AT = require('../assets/assistant-tools.js'), REP = require('../assets/rep-core.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } };
const doc = { g: '36110', to: '202611', from: '202112', d: ['나성동'], u: ['제2종근린생활'], z: ['일반상업'], e: [],
  c: [[0, 20261101, 0, 0, 50, 1, 90000, 0], [0, 20261020, 0, 0, 50, 1, 80000, 0], [0, 20261010, 0, 0, 50, 1, 70000, 0]], b: [[0, 20261001, 0, 0, 500, 200, 200000, 0]] };
/* tx 행: 구분상가 7건(그중 지분 2건 — 값이 아주 낮게 신고), 통건물 6건 */
const tx = [];
for (let i = 0; i < 5; i++) tx.push({ date: '202612' + String(10 - i).padStart(2, '0'), dong: '나성동', area: 50, amt: 100000 + i * 10000, share: 0 });
tx.push({ date: '20261205', dong: '나성동', area: 50, amt: 5000, share: 1 }, { date: '20261204', dong: '나성동', area: 50, amt: 6000, share: 1 });
const gtx = []; for (let i = 0; i < 6; i++) gtx.push({ date: '202612' + String(10 - i).padStart(2, '0'), dong: '나성동', area: 400 + i * 10, land: 200, amt: 200000 + i * 20000, share: 0 });
global.JDJ_AVIEW = { tradesFor: async (k, a) => { const all = k === 'bldg' ? gtx : tx; return { code: '36110', all, rows: a.dong ? all.filter(r => r.dong === a.dong) : all, dong: a.dong }; } };
const E = { loadNR: async (f, c) => f === 'bmap' && c === '36110' ? doc : null, loadAux: async () => null, G: { extract: () => ({ region: { code: '36110', name: '세종시' } }) } };
(async () => {
  let r = await AT.TOOLS.comm_price.run({ region: '세종시', type: 'shop' }, E);
  const want = REP.commPpy(tx, 'c', REP.window(REP.lastDay(tx)));
  t(r.ok && r.rep === 'rep-core' && r.value.unit_med === Math.round(want.v) && r.value.unit_n === 5 && want.n === 5, `구분상가: rep-core 값(지분 2건 제외 5건 ${Math.round(want.v)}만)`, r.value);
  t(/최근 1년\(2025\.12\.11~2026\.12\.10 계약\)|최근 3개월\(2026\.09\.11~2026\.12\.10 계약\)/.test(r.value.head) && /전용 3\.3㎡당/.test(r.value.head), '기간 = tx 마지막 계약일(12.10)부터 · 면적 기준 표시', r.value.head);
  t(r.value.periods.m3.total_med === Math.round(want.m3.amt) && r.value.periods.m3.total_n === want.m3.amtN, '총액 가운데값·건수 = 같은 묶음(m3)', r.value.periods.m3);
  r = await AT.TOOLS.comm_price.run({ region: '세종시', type: 'building' }, E);
  const wg = REP.commPpy(gtx, 'g', REP.window(REP.lastDay(gtx)));
  t(r.ok && r.value.unit_basis === '대지' && r.value.unit_med === Math.round(wg.v) && r.value.unit_med_floor === Math.round(wg.floor.v) && /같은 기간 연면적 3\.3㎡당/.test(r.value.head), '통건물: 대지 3.3㎡당 + 같은 기간 연면적 3.3㎡당(참고)', r.value.head);
  delete global.JDJ_AVIEW; global.JDJ_AVIEW = { tradesFor: async () => null };
  r = await AT.TOOLS.comm_price.run({ region: '세종시', type: 'shop' }, E);
  t(r.ok && !r.rep, 'tx 행을 못 받으면 예전 계산(지도 파일) 그대로', r.value && r.value.head);
  console.log(`comm-price-rep: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
