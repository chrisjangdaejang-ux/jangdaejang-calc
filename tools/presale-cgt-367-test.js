/* engine #367 12/25 수정 대상 ① MX043 — 분양권 양도세: 1년 미만 70%, 1년 이상은 2년이 넘어도 60%(소득세법 제104조 제1항) · 실행: node tools/presale-cgt-367-test.js */
'use strict';
const assert = require('assert');
(async () => {
  const A = require('../tax/adjusted-areas.js'), R = require('../assets/reg-zones.js'), TL = require('../assets/assistant-tools.js'), T = require('../tax/tax-engine.js'), L = require('../assets/loan-core.js'), G = require('../assets/guide-core.js');
  const E = { T, L, ADJ: A, REG: R, G, today: '2026-12-26' }, run = a => TL.run({ tool: 'transfer_tax', args: Object.assign({ kind: 'presale', hh: 1 }, a) }, E);
  let r = await run({ acqp: 60000, salep: 65000, hold_months: 24 });
  assert.ok(r.ok); assert.equal(r.value.rate, 60); assert.equal(r.value.total, 3135); assert.match(r.value.head, /2년이 넘어도 같음/);   // (5,000 − 250) × 60% = 2,850 + 285
  r = await run({ acqp: 60000, salep: 65000, hold_months: 36 }); assert.equal(r.value.rate, 60);
  r = await run({ acqp: 60000, salep: 65000, hold_months: 11 }); assert.equal(r.value.rate, 70); assert.equal(r.value.total, 3325 + 333);
  r = await run({ acqp: 60000, salep: 65000, hold_months: 24, exp: 300 }); assert.equal(r.value.total, Math.round(4450 * 0.6) + Math.round(Math.round(4450 * 0.6) * 0.1));
  r = await run({ acqp: 60000, salep: 59000, acq: '2025-01' }); assert.equal(r.value.total, 0); assert.match(r.value.head, /손해 1,000만 원/);
  assert.doesNotMatch(JSON.stringify(r), /장기보유특별공제\(\d/);
  /* 규칙 카드: 첫 줄에 '2년 넘어도 60%' */
  const RT = require('../assets/asst-rule-tools.js'), c = await RT.make({ G }).run('info', '분양권 2년 뒤 팔면 양도세');
  assert.ok(c && c.ok, JSON.stringify(c)); assert.match(c.value.head, /1년 이상이면 2년·3년이 지나도 60%/); assert.match(c.value.lines.join(' '), /3,135만 원/);
  console.log('분양권 양도세(MX043): 통과');
})().catch(e => { console.error(e); process.exit(1); });
