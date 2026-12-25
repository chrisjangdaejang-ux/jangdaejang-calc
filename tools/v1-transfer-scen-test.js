/* v1(운영 기본 경로) 양도세 매도가별 시나리오(12/26 운영 20턴 시험 '양평 토지 5년 보유하면 양도세는? 2억에 샀어' → '계산할 수 없어요'로 끝나던 것): node tools/v1-transfer-scen-test.js */
'use strict';
const HY = require('../assets/assistant-hybrid.js'), T = require('../tax/tax-engine.js'), ADJ = require('../tax/adjusted-areas.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } };
(async () => {
  let out = null;
  const gw = { cfg: { on: true, provider: 'server' }, state: { srvLive: true }, adapter: () => ({ ready: () => true }), plan: async () => ({ ok: false }),
    chat: async (req, run) => { out = await run('transfer_tax', { acqp: 20000, kind: 'land', hh: 1, acq: '2021-12' }); return { ok: true, text: '산 값 2억 원 기준으로 팔 값별 양도세를 계산했어요. 얼마에 파실 예정인가요?', live: true, rounds: 1, results: [{ tool: 'transfer_tax', args: {}, r: out }] }; } };
  const E = { T, ADJ, today: '2026-12-26' };
  await HY.create({ gw, E }).handle('양평 토지 5년 보유하면 양도세는? 2억에 샀어', null, { first: 1, live: true, turns: [] });
  const cs = out && out.value && out.value.cases;
  t(cs && cs.length === 3 && cs.map(x => x.salep).join() === '24000,30000,40000' && cs.every(x => x.tax > 0), '판 값 모르면 2억의 1.2·1.5·2배로 계산(세금 0원보다 큼)', out);
  t(out && out.ask && /얼마에 팔/.test(out.ask.t), '예상 매도가를 물음');
  console.log(`v1-transfer-scen: ${ok} ok, ${bad} fail`);
  if (bad) process.exit(1);
})();
