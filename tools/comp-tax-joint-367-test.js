/* 부부 공동명의 종부세(engine #367 12/22 MX058 '부부 공동명의로 하면요?' → '크게 달라지지 않을 수 있어요' 실패):
   comp_tax 도구 joint:'y' = 각자 공시가격 절반 × 9억 공제 ×2명 vs 1세대 1주택 특례(12억 공제·세액공제), 같은 엔진 compTax 그대로 */
'use strict';
const T = require('../tax/tax-engine.js'), TL = require('../assets/assistant-tools.js');
let pass = 0, fail = 0;
const check = (n, c, x) => { if (c) pass++; else { fail++; console.log('  실패:', n, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } };
const E = { T, today: '2026-12-23' };
(async () => {
  /* 18억(MX058): 각자 9억 → 공제 안 → 0원 · 특례 = 1주택 12억 공제 계산 */
  let r = await TL.run({ tool: 'comp_tax', args: { price: 180000, joint: 'y' } }, E);
  const one = T.compTax({ prices: [18e8], one: true, year: 2026 });
  check('18억 공동명의: 도구 성공', r.ok, r);
  check('18억 공동명의: 각자 종부세 없음(0원)', r.value.joint && r.value.joint.none && r.value.joint.sum_won === 0, r.value.joint);
  check('18억 공동명의: 특례 금액 = 엔진 1주택 계산', r.value.joint.special === Math.round(one.total / 1e4) && r.value.total_won === one.total, [r.value.joint, one.total]);
  check('18억 공동명의: 각자 9억 공제가 더 적음', r.value.joint.better === 'joint');
  check('18억 공동명의: 근거 줄에 9억·0원·특례 신청', r.basis.some(b => /9억/.test(b) && /0원/.test(b)) && r.basis.some(b => /특례/.test(b) && /9월/.test(b)), r.basis);
  check('재산세는 줄지 않는다는 안내', r.basis.some(b => /재산세/.test(b) && /줄지 않/.test(b)));
  /* 30억: 각자 15억 − 9억 = 6억 과세 ×2 — 엔진 한 사람 계산 ×2와 같음 */
  r = await TL.run({ tool: 'comp_tax', args: { price: 300000, joint: 'y' } }, E);
  const half = T.compTax({ prices: [15e8], one: false, year: 2026 });
  check('30억 공동명의: 한 사람 금액 = 엔진 15억·9억 공제', r.value.joint.per_won === half.total && half.total > 0, [r.value.joint, half.total]);
  check('30억 공동명의: 합계 = 한 사람 × 2', r.value.joint.sum_won === half.total * 2);
  check('30억: better 는 실제로 적은 쪽', (r.value.joint.better === 'joint') === (half.total * 2 < r.value.total_won) || r.value.joint.better === 'same');
  /* joint 없으면 예전 그대로 */
  r = await TL.run({ tool: 'comp_tax', args: { price: 180000 } }, E);
  check('joint 없으면 joint 값 없음·기존 금액 그대로', r.value.joint === null && r.value.total_won === one.total);
  console.log(`comp-tax-joint-367: ${pass} 통과 · ${fail} 실패`); if (fail) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
