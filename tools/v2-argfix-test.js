/* v2 공용 인자 검증(argFix) — #333 HOLD P0 '토지 필요경비 1천→2천 정정해도 카드 세액 불변'
   원인: AI 가 필요경비를 원 단위(10,000,000)로 넣으면 도구 범위(만 원, 999만 9,999 이하) 검사에서 호출이 통째로 빠짐(why args) → 카드가 경비 없이 계산된 앞 값 그대로
   손계산(소득세법 95·103·104조): 2억→3억 5년 · 경비 1,000만: 차익 9,000만 ×0.9 −250 = 7,850만 ×24% −576 = 1,308 ×1.1 = 1,439만 / 경비 2,000만: 8,000 → 6,950 → 1,092 → 1,201만 */
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), T = require('../tax/tax-engine.js'), ADJ = require('../tax/adjusted-areas.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
function fakeGw(calls) { const sent = []; let k = 0;
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => {
    if (b.action === 'llmStatus') return { ok: true, live: true }; sent.push(JSON.parse(JSON.stringify(b)));
    if (!k++) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: calls.map((c, i) => ({ call_id: 'c' + i, name: c[0], arguments: JSON.stringify(c[1]) })) };
    return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '답' }; } });
  return { gw, out: () => sent.flatMap(b => (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output))) }; }
const E = { T, ADJ, today: '2026-12-26' }, base = { kind: 'land', acqp: 20000, salep: 30000, hold_months: 60, hh: 1 };
(async () => {
  { const G = fakeGw([['transfer_tax', Object.assign({ exp: 10000000 }, base)]]); await V2.create({ gw: G.gw, E, TL: AT }).handle('양평 토지 2억에 사서 5년, 3억에 팔면 양도세? 필요경비 1000만', null, { turns: [] });
    const o = G.out()[0]; t(o.ok && o.value.gain === 9000 && o.value.total === 1439, '원 단위 필요경비 1,000만 → 만 원으로 고쳐 계산(차익 9,000만 · 1,439만)', o); }
  { const G = fakeGw([['transfer_tax', Object.assign({ exp: 1000 }, base)]]); await V2.create({ gw: G.gw, E, TL: AT }).handle('필요경비 2000만으로 정정할게', null, { turns: [{ r: 'u', t: '양평 토지 2억에 사서 5년, 3억에 팔면 양도세? 필요경비 1000만' }, { r: 'b', t: '1,439만 원' }] });
    const o = G.out()[0]; t(o.ok && o.value.gain === 8000 && o.value.total === 1201, '정정한 필요경비 2,000만(가장 최근 말) — AI 가 앞 값 1,000만을 넣어도 사용자 말로(1,201만)', o); }
  { const G = fakeGw([['acq_tax', { price: 500000000, kind: 'comm' }]]); await V2.create({ gw: G.gw, E, TL: AT }).handle('천안 5억 상가 취득세?', null, { turns: [] });
    const o = G.out()[0]; t(o.ok && o.value.total === 2300, '원 단위 매매가 5억 → 만 원(상가 취득세 4.6% 2,300만)', o); }
  console.log(`v2-argfix: ${ok} ok, ${bad} fail`); if (bad) process.exit(1);
})();
