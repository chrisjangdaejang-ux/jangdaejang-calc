/* 4회차 중대 오류 후보(AI 담당 12/27): 순위 목록 뒤 '그중' 이어 묻기는 직전 순위 줄 안에서(r1-3 — 목록 밖 제일오피스텔) */
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
(async () => {
  let plan = [], outs = [];
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    if (plan.length) { const c = plan.shift(); return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c' + plan.length, name: c[0], arguments: JSON.stringify(c[1]) }] }; }
    outs = (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output)); return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '답이에요.' }; } });
  const seen = [];
  const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => { seen.push(c.tool); return { ok: true, value: { head: '광주 오피스텔 2억 이하', rows: ['1. 북구 용봉동 가오피스텔 — 1억 9,000만 원', '2. 서구 치평동 나오피스텔 — 1억 8,500만 원'], total: 2 } }; } };
  const H = V2.create({ gw, E: { G }, TL });
  plan = [['nonres_rank', { kind: 'offi', region: '광주광역시', price_max: 20000, metric: 'hi' }]];
  const r1 = await H.handle('광주광역시 2억 이하 오피스텔 있어?', null, { turns: [] });
  const turns = [{ r: 'u', t: '광주광역시 2억 이하 오피스텔 있어?' }, { r: 'b', t: r1.msgs[0].hy.t }];
  plan = [['nonres_rank', { kind: 'offi', region: '광주광역시', price_max: 20000, metric: 'lo' }]];
  await H.handle('그중에 제일 싼 곳은 어디야?', null, { turns, users: ['광주광역시 2억 이하 오피스텔 있어?', '그중에 제일 싼 곳은 어디야?'] });
  const o = outs.find(z => z.why === 'use_cands');
  t(o && /직전 순위 목록/.test(o.value.cands) && /가오피스텔/.test(o.value.cands) && /나오피스텔/.test(o.value.cands), "순위 목록 뒤 '그중' → 새로 찾지 않고 직전 순위 줄 안에서(use_cands)", outs);
  t(seen.filter(x => x === 'nonres_rank').length === 1, '두 번째 턴에 순위 도구를 다시 실행하지 않음', seen);
  console.log(`v2-crit5: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
