/* 면적 이하·이상(ChatGPT HOLD #333 '구미시 원룸 빌라 전세 8천 이하·전용30㎡ 이하' → 32.7㎡ 가 들고 23.8㎡ 가 빠짐): AI 가 area(±10%)로 넣어도 사용자 말대로 area_max */
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
async function go(q, args) { let k = 0; const seen = [];
  const TL = { NAMES: ['budget_search'], TOOLS: AT.TOOLS, run: async c => { seen.push(c.args); return { ok: true, value: { head: 'h' } }; } };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    if (!k++) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c0', name: 'budget_search', arguments: JSON.stringify(args) }] };
    return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '답' }; } });
  await V2.create({ gw, E: {}, TL }).handle(q, null, { turns: [] }); return seen[0]; }
(async () => {
  let a = await go('구미시 원룸 빌라 전세 8천 이하 전용 30㎡ 이하만', { region: '구미시', kind: 'villa', deal: 'jeonse', max: 8000, area: 30 });
  t(a && a.area_max === 30 && a.area == null, "'전용 30㎡ 이하' → area_max 30(±10% 아님)", a);
  a = await go('강남구 아파트 전세 10억 이하 30평 이상', { region: '강남구', kind: 'apt', deal: 'jeonse', max: 100000, area: 99 });
  t(a && a.area_min === 99 && a.area == null, "'30평 이상' → area_min 99㎡", a);
  a = await go('송파구 84㎡ 전세 시세', { region: '송파구', kind: 'apt', deal: 'jeonse', area: 84 });
  t(a && a.area === 84 && a.area_max == null, '그냥 84㎡는 그대로 area', a);
  console.log(`v2-area: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
