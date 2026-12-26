/* 단지 이름 없는 아파트 매물 판단(12/26 운영 v2 '전주 효자동 84㎡ 3억 2천에 나왔는데 적당해?'):
   같은 동·같은 평형대(±10%) · 최근 3개월(5건 미만이면 1년) 전용 3.3㎡당 가운데값 × 면적 = 비교 기준 · 차이 % · 그 동 단지 후보 · '단지를 알려 주면 더 정확' */
'use strict';
const X = require('../assets/asst-tool-check.js'), CK = require('../assets/check-core.js'), M = require('../assets/mine-core.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } };
const U = (dong, apt, area, trades) => ['52111', dong, apt, '84㎡대', area, 9, [], [], '1', 0, 0, trades];
const units = [U('효자동1가', '가단지', 84, [[20261220, 84, 5, 50000, 0], [20261110, 84, 7, 52000, 0], [20261001, 84, 3, 48000, 0]]), U('효자동2가', '나단지', 85, [[20261215, 85, 9, 60000, 0], [20261020, 85, 2, 58000, 0]]),
  U('효자동2가', '다단지', 59, [[20261201, 59, 3, 30000, 0]]), U('중화산동1가', '라단지', 84, [[20261224, 84, 3, 90000, 0]])];
const ix = { sgg: { '52111': { name: '전주시 완산구', sido: '전북특별자치도' } }, sido: [{ id: 's12', name: '전북특별자치도', short: '전북' }], months: ['202611'] };
const E = { ix, ixP: async () => ix, months: ix.months, loadUnits: async c => c === '52111' ? units : null, CK, M, code: '52111' };
(async () => {
  const r = await X.DEFS.price_check.run({ kind: 'apt', code: '52111', dong: '효자동', area: 84, price: 32000 }, E);
  const v = r.value || {};
  t(r.ok && v.scope === 'dong_band' && v.n === 5 && /최근 3개월 2026\.09\.2\d~2026\.12\.24 계약/.test(v.period), '같은 동(효자동1·2가)·84㎡대(59㎡·중화산동 제외) 최근 3개월 5건', v);
  t(v.diff_pct < -30 && /낮은 편/.test(v.verdict) && v.base > 50000, '비교 기준과 차이 %', v);
  t(Array.isArray(v.cands) && v.cands.length === 2 && v.cands[0].apt === '가단지' && /더 정확히/.test(v.use), '그 동 단지 후보 + 단지를 알려 주면 더 정확', v.cands);
  t(v.spread && v.spread.lo_apt === '가단지' && v.spread.hi_apt === '나단지' && /단지별 가운데값 5억/.test(v.spread.txt) && !v.spread.wide, '동 안 단지 시세 퍼짐(최저~최고) 함께', v.spread);
  t(/단지별 가운데값 퍼짐/.test(r.basis[0]), '근거 첫 줄에 퍼짐', r.basis);
  const r2 = await X.DEFS.price_check.run({ kind: 'apt', code: '52111', dong: '중화산동', area: 84, price: 90000 }, E);
  t(!r2.ok && r2.value.few === 1 && /3건 이상일 때만/.test(r2.value.msg), '1년에도 3건 미만이면 비교 기준을 만들지 않음(후보만)', r2.value);
  const r3 = await X.DEFS.price_check.run({ kind: 'apt', price: 32000 }, E);
  t(!r3.ok && r3.why === 'need', '지역·동도 없으면 지금처럼 단지를 물음', r3);
  /* #612 ChatGPT P0 #786 동 접두어('중동'에 '중앙동') · #789 여러 법정동('중동,중앙동') */
  { const U2 = (dong, apt, amt) => ['41190', dong, apt, '84㎡대', 84, 9, [], [], '1', 0, 0, [5, 4, 3, 2, 1].map(i => [20261100 + i * 3, 84, i + 1, amt + i * 10, 0])];
    const u2 = [U2('중동', '가', 30000), U2('중앙동', '나', 90000)], ix2 = { sgg: { '41190': { name: '부천시', sido: '경기도' } }, sido: [{ id: 's08', name: '경기도', short: '경기' }], months: ['202611'] };
    const E2 = Object.assign({}, E, { ix: ix2, ixP: async () => ix2, loadUnits: async c => c === '41190' ? u2 : null, code: '41190' });
    let q = await X.DEFS.price_check.run({ kind: 'apt', code: '41190', dong: '중동', area: 84, price: 30000 }, E2);
    t(q.ok && q.value.n === 5 && Math.abs(q.value.base - 30030) <= 30 && Math.abs(q.value.diff_pct) < 1, "'중동'은 중동만(중앙동 9억 거래 섞이지 않음)", q.value);
    q = await X.DEFS.price_check.run({ kind: 'apt', code: '41190', dong: '중동,중앙동', area: 84, price: 30000 }, E2);
    t(q.ok && q.value.n === 10, '여러 법정동(중동,중앙동) 목록은 둘 다', q.value); }
  console.log(`pcheck-dong: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
