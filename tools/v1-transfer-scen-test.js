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
  /* AI 가 판 값을 산 값과 같게 지어 넣은 경우(근거 확인 miss) */
  { let o2 = null;
    const gw2 = { cfg: { on: true, provider: 'server' }, state: { srvLive: true }, adapter: () => ({ ready: () => true }), plan: async () => ({ ok: false }),
      chat: async (req, run) => { o2 = await run('transfer_tax', { acqp: 100000, salep: 100000, hh: 1, hold_months: 60, kind: 'comm', exp_unknown: 'y' }); return { ok: true, text: '팔 값별 양도세예요.', live: true, rounds: 1, results: [{ tool: 'transfer_tax', args: {}, r: o2 }] }; } };
    await HY.create({ gw: gw2, E }).handle('10억에 산 상가 5년 보유했는데 나중에 팔면 양도세 얼마야?', null, { first: 1, live: true, turns: [] });
    const c2 = o2 && o2.value && o2.value.cases;
    t(c2 && c2.length === 3 && c2[0].salep === 120000 && c2.every(x => x.tax > 0), 'AI 가 판 값=산 값으로 지어 넣어도 매도가별 시나리오(12억·15억·20억)', o2); }
  console.log(`v1-transfer-scen: ${ok} ok, ${bad} fail`);
  if (bad) process.exit(1);
})();
