/* 주택 아닌 부동산 양도세 필요경비 회귀(engine #333 P0, 12/25) · node tools/v2-nonhouse-exp-test.js
   예전: 상가·건물·토지·농지 분기가 expenses 0 고정 → 경비를 말해도 차익·세액 그대로였음.
   지금: 경비 0·1,000·2,000만 원 → 차익 1억·9,000만·8,000만(엔진에 직접 넣은 값과 원 단위 같음) · 카드에 필요경비 줄
   · 경비 미입력(새 흐름)은 먼저 묻고(need exp) · 모름(exp_unknown y)은 추정값(취득세 4.6%/농지 3.4% + 중개보수 상한)으로 계산하고 추정이라 밝힘 */
'use strict';
const AT = require('../assets/assistant-tools.js'), T = require('../tax/tax-engine.js'), L = require('../assets/loan-core.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } else console.log('✓ ' + k); };
const E = { L, T, ADJ: require('../tax/adjusted-areas.js'), today: '2026-12-25' }, EV = Object.assign({}, E, { expAskFirst: 1 });
(async () => {
  const run = (a, e) => AT.TOOLS.transfer_tax.run(a, e || E);
  for (const kind of ['land', 'farmland', 'comm', 'building']) {
    const out = [];
    for (const exp of [0, 1000, 2000]) {
      const r = await run({ kind, acqp: 20000, salep: 30000, acq: '2019-03', exp, hh: 1 });
      const eng = T.cgtNonHouse({ kind, acqDate: r.value && r.value.acqDate, saleDate: r.value && r.value.saleDate, acqPrice: 2e8, salePrice: 3e8, expenses: exp * 1e4, nonBiz: false });
      out.push({ exp, ok: r.ok, gain: r.value && r.value.gain, total: r.value && r.value.total_won, eng: eng.total, card: r.value && r.value.calcView.inputs.find(x => /필요경비/.test(x.label)) });
    }
    check(`${kind}: 경비 0·1000·2000 → 차익 1억·9,000만·8,000만, 세액이 엔진 직접 값과 같고 줄어듦`,
      out.every(o => o.ok) && out.map(o => o.gain).join() === '10000,9000,8000' && out.every(o => o.total === o.eng) && out[0].total > out[1].total && out[1].total > out[2].total, out);
    check(`${kind}: 카드에 필요경비 줄(말한 값) · '빼지 않았어요' 고정 문구 없음`, out[2].card && /2,000만|2000만/.test(out[2].card.value), out[2].card);
  }
  const r2 = await run({ kind: 'land', acqp: 20000, salep: 30000, acq: '2019-03', exp: 1000 });
  check('안내 문구: 말한 경비를 뺐다고 밝힘(고정 미반영 문구 없음)', r2.assume.some(x => /필요경비 1,000만 원을 뺐어요|필요경비 1000만/.test(x)) && !r2.assume.some(x => /빼지 않았어요/.test(x)), r2.assume);
  /* 비사업용 토지 양쪽 계산에도 경비 반영 */
  const nb = T.cgtNonHouse({ kind: 'land', acqDate: r2.value.acqDate, saleDate: r2.value.saleDate, acqPrice: 2e8, salePrice: 3e8, expenses: 1e7, nonBiz: true });
  check('비사업용 토지라면(양쪽 계산)도 경비 반영', r2.value.nonbiz_total === Math.round(nb.total / 1e4) || Math.abs(r2.value.nonbiz_total - nb.total / 1e4) < 1, { got: r2.value.nonbiz_total, want: nb.total / 1e4 });
  /* 미입력(새 흐름) → 먼저 묻기 */
  const r3 = await run({ kind: 'comm', acqp: 20000, salep: 30000, acq: '2019-03' }, EV);
  check('새 흐름: 경비 미입력 → need exp + 추정값 안내', !r3.ok && r3.why === 'need' && r3.need[0] === 'exp' && r3.value.est > 0, r3);
  /* 모름 → 추정 */
  const r4 = await run({ kind: 'comm', acqp: 20000, salep: 30000, acq: '2019-03', exp_unknown: 'y' }, EV);
  const t4 = T.acqTaxKind({ kind: 'comm', price: 2e8 }).total / 1e4, b4 = L.brokerKind('comm', 'sale', 20000).fee;
  check('모름: 취득세 4.6%(920만) + 중개보수 상한(198만) 추정으로 계산 · 추정이라 밝힘', r4.ok && r4.value.exp_estimated && r4.value.exp_est.total === Math.round(t4 + b4) && r4.value.gain === 10000 - Math.round(t4 + b4) && r4.assume.some(x => /추정값/.test(x)) && /추정/.test(r4.value.calcView.inputs.find(x => /필요경비/.test(x.label)).label), r4.value);
  const r5 = await run({ kind: 'farmland', acqp: 20000, salep: 30000, acq: '2019-03', exp_unknown: 'y' }, EV);
  check('농지 모름: 취득세 3.4% 추정', r5.ok && r5.value.exp_est.tax === 680, r5.value.exp_est);
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
