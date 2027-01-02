/* 대표값 공용 계산 시험 — node tools/rep-core-test.js
   ① 기간 날짜 = trade-list·bldmap-core periodFrom(여러 날짜) ② 3개월 5건 / 최근 1년 / 없음 ③ 같은 묶음 숫자(건수·값·총액·기간)
   ④ 구분상가 전용(지분 뺌)·통건물 대지(지분 넣음)+연면적(지분 뺌)·토지 ⑤ 전세·월세 신규 기준 + 갱신 포함 참고 ⑥ 면적 기준 글자 */
'use strict';
const R = require('../assets/rep-core.js'), TL = require('../assets/trade-list.js'), BC = require('../assets/bldmap-core.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('실패', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
/* ① */
for (const d of ['20261224', '20261130', '20260229', '20260331', '20261215', '20250101', '20240229', '20261031']) for (const m of [1, 3, 6, 12, 36])
  t(R.periodFrom(d, m) === TL.periodFrom(d, m) && R.periodFrom(d, m) === BC.periodFrom(d, m), `periodFrom ${d} ${m}`, [R.periodFrom(d, m), TL.periodFrom(d, m), BC.periodFrom(d, m)]);
t(Math.abs(R.PY - 3.305785) < 1e-6, '3.3㎡ = 3.305785㎡');
const W = R.window('20261224'); t(W.f3 === '20260925' && W.f12 === '20251225', '창 2026.09.25~12.24 · 1년 2025.12.25~', W);
t(R.span(W.f3, W.to) === '2026.09.25~12.24 계약' && R.span('20251225', '20261224') === '2025.12.25~2026.12.24 계약', '기간 글자');
t(R.lastDay([{ date: '20261201' }, { date: '20261224' }, { date: 'x' }]) === '20261224', '마지막 계약일');
/* ② ③ */
const row = (date, amt, area, x) => Object.assign({ date, amt, area, land: null, share: 0 }, x || {});
const five = ['20261220', '20261201', '20261110', '20261020', '20261001'].map((d, i) => row(d, 10000 + i * 1000, 33.05785));
let p = R.pick(five, W);
t(p.m === 3 && p.label === '최근 3개월' && p.n === 5 && p.v === 12000 && p.amt === 12000 && p.from === '20260925' && p.to === '20261224' && p.period === '2026.09.25~12.24 계약', '3개월 5건 → 3개월(한 묶음)', p);
p = R.pick(five.slice(0, 4).concat([row('20260301', 50000, 33.05785), row('20260101', 60000, 33.05785)]), W);
t(p.m === 12 && p.label === '최근 1년' && p.n === 6 && p.m3.n === 4 && /4건뿐/.test(p.why) && p.from === '20251225', '3개월 4건 → 최근 1년(이름 붙여)', p);
p = R.pick([row('20230101', 1, 1)], W); t(p.lead === null && p.v === null && p.n === 0, '1년에도 없으면 없음(3년 값은 쓰지 않음)', p);
/* ④ */
const c = five.concat([row('20261215', 99999, 10, { share: 1 })]);
p = R.commPpy(c, 'c', W); t(p.basis === '전용' && p.n === 5 && Math.round(p.v) === 1200 && p.amtN === 5, '구분상가 전용 3.3㎡당 — 지분 뺌', p);
const g = [1, 2, 3, 4, 5].map(i => row('2026120' + i, 100000 * i, 330.5785, { land: 165.28925 })).concat([row('20261210', 20000, 0, { land: 16.528925, share: 1 })]);
p = R.commPpy(g, 'g', W);
t(p.basis === '대지' && p.n === 6 && p.floor && p.floor.n === 5 && Math.round(p.floor.v) === 3000 && p.amtN === 5 && R.basisText(p) === '대지 3.3㎡당' && R.basisText(p.floor) === '연면적 3.3㎡당' , '통건물 대지(지분 넣음) + 연면적(지분 뺌)', p);
t(R.commPpy([row('20261201', 3305.785, 330.5785)], 'l', W).basis === '토지', '토지 basis');
/* ⑤ */
const rr = (date, dep, mon, renew) => ({ date, dep, mon, renew });
const rents = [rr('20261220', 30000, 0, '신규'), rr('20261210', 32000, 0, '신규'), rr('20261101', 34000, 0, '신규'), rr('20261020', 36000, 0, '신규'), rr('20261001', 38000, 0, '신규'),
  rr('20261215', 20000, 0, '갱신'), rr('20261216', 1000, 50, '신규'), rr('20261217', 2000, 60, '갱신')];
const rp = R.rentRep(rents, W);
t(rp.j.m === 3 && rp.j.n === 5 && rp.j.v === 34000 && rp.j.ref.n === 6 && rp.j.ref.v === 33000, '전세 신규 5건 가운데값 + 갱신 포함 참고', rp.j);
t(rp.w.m === 12 && rp.w.n === 1 && rp.w.v === 50 && rp.w.dep === 1000 && rp.w.ref.n === 2 && rp.w.ref.dep === 1500, '월세 신규(적으면 1년) + 보증금 같은 행 · 갱신 포함 참고', rp.w);
t(R.basisText(rp) === '신규 계약 기준', '전월세 기준 글자');
t(R.rentRep([rr('20261201', 1, 0, '')], W).j.n === 0, '구분이 안 적힌 계약은 신규로 세지 않음');
/* ⑦ 지도·comm_price 가 쓰는 bldmap-core recent 가 이 함수를 씀(같은 값) */
{ const deals = [20261220, 20261201, 20261110, 20261020, 20261001, 20260301].map((d, i) => ({ k: 'c', date: d, area: 33.05785, land: null, amt: 10000 + i * 1000, flag: 0 }));
  const a = BC.recent(deals, 20261224, 'p', 'l'), b = R.commPpy(deals.map(d => ({ date: String(d.date), area: d.area, amt: d.amt, share: 0 })), 'c', W, { minV: 3 });
  t(a.lead && a.lead.months === b.m && a.lead.n === b.n && Math.round(a.lead.v) === Math.round(b.v) && a.lead.from === b.from, 'bldmap-core recent = rep-core(구분상가 전용)', [a.lead, b.m, b.n, b.v]);
  const few = deals.slice(0, 2); t(BC.recent(few, 20261224, 'p', 'l').lead === null, '지도 상가 값은 3건부터(minV 3)'); }
/* ⑧ 갭 계산에 말이 안 되는 줄은 안 들어감(1/2 독립 검증 반례) */
{ const S5 = [1, 2, 3, 4, 5].map(i => ['2026120' + i, 59.9, 3, 50000]), J5 = [1, 2, 3, 4, 5].map(i => ['2026120' + i, 59.9, 3, 30000, 0, 0]), W5 = [1, 2, 3, 4, 5].map(i => ['2026120' + i, 59.9, 3, 5000, 100, 0]);
  const base = R.gapOf({ same: true, to: '20261224', sale: S5, rent: J5.concat(W5) });
  t(base.gap.ok && base.gap.v === 20000 && base.gap.ns === 5 && base.gap.nj === 5 && base.yld.ok && base.yld.nw === 5, '갭 기준값', base);
  const badS = [['20261131', 59.9, 3, 1], ['20261201', 59.9, 3, Infinity], ['20261201', 59.9, 3, NaN], ['20261201', 59.9, 3, -5], ['20261201', 59.9, 3, true], ['20261201', -59.9, 3, 1]];
  const badR = [['20261131', 59.9, 3, 1, 0, 0], ['20261201', 59.9, 3, Infinity, 0, 0], ['20261201', 59.9, 3, -3000, 100, 0], ['20261201', 59.9, 3, 30000, -1, 0], ['20261201', 59.9, 3, 1, 0, 7], ['20261201', 59.9, 3, 5000, Infinity, 0]];
  for (const x of badS) { const r = R.gapOf({ same: true, to: '20261224', sale: S5.concat([x]), rent: J5.concat(W5) }); t(r.gap.ns === 5 && r.gap.sale === 50000, '잘못된 매매 줄을 안 셈 ' + x.join(), r.gap); }
  for (const x of badR) { const r = R.gapOf({ same: true, to: '20261224', sale: S5, rent: J5.concat(W5, [x]) }); t(r.gap.nj === 5 && r.gap.jeonse === 30000 && r.yld.nw === 5 && r.yld.dep === 5000, '잘못된 전월세 줄을 안 셈 ' + x.join(), r); }
  t(!R.gapOf({ same: true, to: '20261131', sale: S5, rent: J5 }).gap.ok, '없는 날짜가 끝 날이면 계산 안 함'); }
/* ⑨ 이번 달 신고분: 받은 뒤 사라지거나(404) 실패하면(500) 옛것을 계속 쓰지 않음 · 같은 배열을 고쳐 다시 넘겨도 끝 날을 다시 셈 */
(async () => {
  const u = ['99999', '가', '나', '59㎡대', 0, 0, 0, 0, 0, 0, 0, [['20261105', 59.9, 3, 50000]]], rec = { u: { [R.unitKey(u)]: [['20261210', 59.9, 3, 70000, 0, '59㎡대'].slice(0, 5).concat('59㎡대')] }, to: '202611', last: '20261210', E: '20261224' }; rec.u[R.unitKey(u)][0][5] = u[3];
  const err = s => () => Promise.reject(Object.assign(new Error('x'), { status: s })), val = () => R.repOf(u, [u], ['202611']);
  await R.withRec('99999', Promise.resolve([u]), () => Promise.resolve(rec)); const a = val(); t(a.n === 2 && a.med === 60000 && !a.part, '이번 달 신고분까지 2건', a);
  await R.withRec('99999', Promise.resolve([u]), err(500)); const b = val(); t(b.n === 1 && b.med === 50000 && b.part === true && /받지 못해/.test(R.repText(b)), '500 이면 옛 신고분을 버리고 빠졌다고 적음', b);
  await R.withRec('99999', Promise.resolve([u]), () => Promise.resolve(rec)); t(val().n === 2 && !val().part, '다시 받으면 돌아옴');
  await R.withRec('99999', Promise.resolve([u]), err(404)); const c4 = val(); t(c4.n === 1 && !c4.part, '404 면 이번 달 파일 없음', c4);
  const U = [u]; await R.withRec('99999', Promise.resolve(U), err(404)); u[11] = [['20261220', 59.9, 3, 50000]]; await R.withRec('99999', Promise.resolve(U), err(404)); t(R.endOf('99999', U) === '20261220', '같은 배열을 고쳐 넘겨도 끝 날을 다시 셈');
  console.log(`rep-core: ${ok} 통과 · ${bad} 실패`);
  process.exit(bad ? 1 : 0);
})();
