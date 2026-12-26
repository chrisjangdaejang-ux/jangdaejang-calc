/* 깡통전세 위험 신호(메인 12/26 — 구미 진평미래타운 전세 8,200만 > 매매 7,200만 갭 −1,000만 원을 '자기자금이 들지 않는 구조'처럼): 갭 0 이하·전세가율 90% 이상이면
   ① closing_costs 결과 risk(첫머리 말)·전세 안전 점검 링크 ② 집 수 경우별(cases)에도 ③ v2 답 첫 문단에 위험 안내가 없으면 맨 앞에 ④ 지시문 14-4-1 */
const T = require('../assets/assistant-tools.js'), TX = require('../tax/tax-engine.js'), V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), S = require('../assets/asst-style.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
(async () => {
  const E = { T: TX, today: '2026-12-26' };
  let r = await T.TOOLS.closing_costs.run({ price: 7200, own: 'none', area: 60, jeonse: 8200 }, E);
  t(r.ok && r.value.risk && r.value.risk.level === 'over' && /보증금을 돌려주기 어려울 수 있어요/.test(r.value.risk.say) && /돈이 남는다/.test(r.value.risk.use), '전세 > 매매: 위험 신호·쓰는 법', r.value && r.value.risk);
  t(r.links && r.links.some(l => l.href === 'jeonse/safety/'), '전세 안전 점검 화면 링크', r.links);
  r = await T.TOOLS.closing_costs.run({ price: 7200, own: 'none', area: 60, jeonse: 6800 }, E);
  t(r.value.risk && r.value.risk.level === 'high' && r.value.risk.ratio === 94.4, '전세가율 94.4%: 위험 신호(높음)', r.value.risk);
  r = await T.TOOLS.closing_costs.run({ price: 7200, own: 'none', area: 60, jeonse: 6000 }, E);
  t(!r.value.risk && !r.links, '전세가율 83%: 위험 신호 없음');
  r = await T.TOOLS.closing_costs.run({ price: 7200, own: 'none', area: 60 }, E);
  t(!r.value.risk, '전세 없음: 위험 신호 없음');
  /* ② 경우별 */
  const c = await T.TOOLS.closing_costs.cases({ price: 7200, area: 60, jeonse: 8200 }, { run: (n, a) => T.TOOLS[n].run(a, E) });
  t(c && c.value && c.value.risk && c.value.risk.level === 'over' && c.links && c.links[0].href === 'jeonse/safety/', '집 수 경우별 결과에도 위험 신호·링크', c && c.value);
  /* ③ v2: AI 가 위험을 빼고 '자기자금이 들지 않는 구조'라고 써도 첫머리에 위험 안내 */
  let k = 0; const TL = { NAMES: Object.keys(T.TOOLS), TOOLS: T.TOOLS, run: async x => T.run(x, E) };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    if (!k++) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c1', name: 'closing_costs', arguments: JSON.stringify({ price: 7200, own: 'none', area: 60, jeonse: 8200 }) }] };
    return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '매매대금과 전세보증금 차액만 보면 자기자금이 들지 않는 구조예요. 취득세 79만 원만 있으면 돼요.' }; } });
  const R = await V2.create({ gw, E, TL }).handle('무주택이에요 전세 끼고 사면 얼마 필요해?', null, { turns: [] });
  const m = R.msgs[0].hy;
  t(/^\*\*전세가\(8,200만 원\)가 매매가\(7,200만 원\) 이상이라/.test(m.t), 'v2 답 첫머리에 위험 안내', m.t.slice(0, 200));
  t((m.links || []).some(l => l.href === 'jeonse/safety/'), 'v2 답에 전세 안전 점검 바로가기', m.links);
  /* ③-2 독립 검증 18:36Z: AI 가 위험을 부정·안심시키거나 투자 매력처럼 써도 경고는 늘 맨 앞, 그 문장은 뺌 */
  for (const bad of ['깡통전세가 아니므로 안심하셔도 됩니다. 취득세 79만 원만 있으면 돼요.', '역전세 위험은 없습니다. 취득세 79만 원이에요.', '전세가 더 높아 오히려 이득이에요. 자기자금이 들지 않아요. 취득세 79만 원이에요.', '전세가(8,200만 원)가 매매가(7,200만 원) 이상이라(전세가율 113.9%) 집값이 조금만 내려도 보증금을 돌려주기 어려울 수 있어요 — 깡통전세 위험 신호예요. 취득세 79만 원이에요.']) {
    let k2 = 0; const gw2 = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
      if (!k2++) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c1', name: 'closing_costs', arguments: JSON.stringify({ price: 7200, own: 'none', area: 60, jeonse: 8200 }) }] };
      return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: bad }; } });
    const R2 = await V2.create({ gw: gw2, E, TL }).handle('무주택이에요 전세 끼고 사면 얼마 필요해?', null, { turns: [] }), tx = R2.msgs[0].hy.t;
    t(/보증금을 돌려주기 어려울 수 있어요/.test(tx.split('\n')[0]) && !/안심하셔도|위험은 없습니다|오히려 이득|자기자금이 들지 않/.test(tx) && (tx.match(/깡통전세 위험 신호예요/g) || []).length === 1 && /79만 원/.test(tx), `경고는 늘 맨 앞·부정/매력 문장 뺌: ${bad.slice(0, 20)}`, tx); }
  /* ④ 지시문 */
  t(/14-4-1\. 깡통전세 위험/.test(S.sysLines().join('\n')) && /투자 매력처럼 말하지 않는다/.test(S.sysLines().join('\n')), '지시문 14-4-1');
  console.log(`v2-gap-risk: ${ok} ok, ${bad} fail`); if (bad) process.exit(1);
})();
