/* r1(ChatGPT P0 12/26): '그중에 제일 싼 곳'이 직전 후보가 아니라 지역 전체 최저로 바뀌던 것 — 이어 묻기에 새 검색을 부르면 use_cands(직전 후보)로 */
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
(async () => {
  const plans = [[['budget_search', { region: '광주광역시', kind: 'apt', deal: 'sale', max: 30000 }]], [['budget_search', { region: '광주광역시', kind: 'apt', deal: 'sale', max: 30000, sort: 'cheap' }]]];
  let step = 0, k = 0, outs = null; const seen = [];
  const res = { ok: true, value: { head: '후보 3곳', items: [{ apt: '가단지', dong: '봉선동', code: '12270', area: 84, price: 29000 }, { apt: '나단지', dong: '주월동', code: '12270', area: 84, price: 25000 }, { apt: '다단지', dong: '진월동', code: '12270', area: 59, price: 21000 }] } };
  const TL = { NAMES: ['budget_search'], TOOLS: AT.TOOLS, run: async c => { seen.push(c.args); return JSON.parse(JSON.stringify(res)); } };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    const o = (b.items || []).filter(i => i.type === 'function_call_output'); if (o.length) outs = o.map(i => JSON.parse(i.output));
    if (!o.length) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: plans[step].map((c, i) => ({ call_id: 'c' + step + i, name: c[0], arguments: JSON.stringify(c[1]) })) };
    return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: step === 0 ? '가단지·나단지·다단지 3곳이에요.' : '다단지예요.' }; } });
  const H = V2.create({ gw, E: {}, TL });
  const r1 = await H.handle('광주광역시 아파트 3억 이하', null, { turns: [] });
  step = 1;
  await H.handle('그중에 제일 싼 곳은?', null, { turns: [{ r: 'u', t: '광주광역시 아파트 3억 이하' }, { r: 'b', t: r1.msgs[0].hy.t }] });
  t(seen.length === 1 && outs && outs[0].why === 'use_cands' && /다단지/.test(outs[0].value.cands || ''), "'그중에 제일 싼 곳' → 새 검색 없이 직전 후보(use_cands)", { seen, outs });
  console.log(`v2-usecands: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
