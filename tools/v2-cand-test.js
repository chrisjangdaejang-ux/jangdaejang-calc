/* 후보 이어 묻기(12/25 점검 #654-7): '전세가율 낮은 곳은?' 순위를 표 값(jr_pct)으로 · '거기 최근 실거래'는 후보 평형(59㎡) 그대로 — node tools/v2-cand-test.js */
'use strict';
require('./cond-obey.js').wire(require('../assets/llm-gateway.js'));   // 돌려준 호출은 안내대로 고쳐 다시 부르는 가짜 AI
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } };
(async () => {
  const sent = [], seen = [];
  let step = 0;
  const plan = [[['budget_search', { region: '부산 해운대구', deal: 'sale', max: 50000, kind: 'apt' }]], [['recent_trades', { danji: { code: '26350', dong: '좌동', apt: '대동타운' } }]]];
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => {
    if (b.action === 'llmStatus') return { ok: true, live: true };
    sent.push(JSON.parse(JSON.stringify(b)));
    const outs = (b.items || []).filter(i => i && i.type === 'function_call_output');
    const calls = plan[step] || [];
    if (!outs.length && calls.length) return { ok: true, live: true, tier: 'luna', model: 'm', won: 0.3, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: calls.map((c, i) => ({ call_id: 'c' + i, name: c[0], arguments: JSON.stringify(c[1]) })) };
    return { ok: true, live: true, tier: 'luna', model: 'm', won: 0.3, step: 'final', text: step === 0 ? '해운대구 5억 이하 후보 4곳이에요.' : '대동타운 최근 거래예요.' };
  } });
  const items = [{ apt: '대림', dong: '좌동', code: '26350', area: 59.9, price: 45000, jr_pct: 54.1, jeonse_med: 27000 }, { apt: '대동타운', dong: '좌동', code: '26350', area: 59.4, price: 42000, jr_pct: 54, jeonse_med: 23000 }, { apt: '두산1차', dong: '반여동', code: '26350', area: 59.8, price: 39000, jr_pct: 55, jeonse_med: 25000 }, { apt: '삼성', dong: '반송동', code: '26350', area: 84.9, price: 48000, jr_pct: 61 }];
  const TL = { NAMES: ['budget_search', 'recent_trades'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async c => { seen.push(JSON.parse(JSON.stringify(c))); return c.tool === 'budget_search' ? { ok: true, value: { head: '후보', items } } : { ok: true, value: { area: c.args.area } }; } };
  const H = V2.create({ gw, E: { today: '2026-12-25' }, TL });
  const r1 = await H.handle('부산 해운대구 아파트 5억 이하로 추천해줘', null, { turns: [] });
  step = 1;
  const turns = [{ r: 'u', t: '부산 해운대구 아파트 5억 이하로 추천해줘' }, { r: 'b', t: r1.msgs[0].hy.t }];
  await H.handle('그 중에 대동타운 거기 최근 실거래 보여줘', null, { turns });
  const rt = seen.find(c => c.tool === 'recent_trades');
  t(rt && rt.args.area === 59, "'거기 최근 실거래' → 후보 평형 59㎡ 그대로(84㎡ 로 바뀌지 않음)", rt);
  const ctx = JSON.stringify(sent.filter(b => b.start || b.items).slice(-2));
  t(/전세가율 낮은 순\(표와 같은 값 jr_pct[^)]*\): 대동타운 54% < 대림 54\.1% < 두산1차 55% < 삼성 61%/.test(ctx), '다음 턴 자료에 표 값 그대로의 전세가율 순위', ctx.match(/전세가율 낮은 순[^"]{0,160}/));
  console.log(`v2-cand: ${ok} ok, ${bad} fail`);
  if (bad) process.exit(1);
})();
