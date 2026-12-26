/* v2 답: 표와 다른 '가장·제일' 비교 문장은 빼고(숫자·표는 그대로), 맞는 문장은 둠 — #612 ChatGPT 12/26 g03 '목련마을SK가 면적이 가장 넓다'(표에는 SK-VIEW 84.9㎡) */
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const TBL = { cap: '분당 10억 이하 후보', sort_basis: '가격 높은 순', head: ['단지', '전용면적', '매매가'], rows: [['1. SK-VIEW', '84.9㎡', '10억 원'], ['2. 목련마을SK', '84.7㎡', '9억 5,000만 원'], ['3. 한신', '59.9㎡', '7억 원']] };
async function go(text) {
  const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => ({ ok: true, value: { head: '분당 후보', rows: ['1. SK-VIEW', '2. 목련마을SK', '3. 한신'] }, tbl: JSON.parse(JSON.stringify(TBL)) }) };
  let k = 0; const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    if (!k++) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c1', name: 'region_rank', arguments: JSON.stringify({ region: '성남시 분당구', price_max: 100000 }) }] };
    return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text }; } });
  return V2.create({ gw, E: {}, TL }).handle('분당 10억 이하 실거주 아파트 추천', null, { turns: [] }); }
(async () => {
  let r = await go('분당 10억 이하 후보 3곳이에요. 목련마을SK가 면적이 가장 넓어요. SK-VIEW·목련마을SK·한신을 비교해 보세요.');
  const m = r && r.msgs && r.msgs[0] && r.msgs[0].hy;
  t(m && m.tbl && !/목련마을SK가 면적이 가장 넓어요/.test(m.t) && /후보 3곳/.test(m.t), '표와 다른 비교 문장만 빠짐', m && m.t);
  t(r.trace && r.trace.supBad && /목련마을SK≠SK-VIEW/.test(r.trace.supBad[0]), '기록(trace.supBad)', r.trace);
  r = await go('분당 10억 이하 후보 3곳이에요. SK-VIEW가 면적이 가장 넓어요.');
  t(/SK-VIEW가 면적이 가장 넓어요/.test(r.msgs[0].hy.t) && !r.trace.supBad, '맞는 비교 문장은 그대로', r.msgs[0].hy.t);
  console.log(`v2-sup: ${ok} ok, ${bad} fail`); if (bad) process.exit(1);
})();
