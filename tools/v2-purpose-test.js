/* 목적별 지표(대표 12/26 공통 규칙 4) — 투자 질문 후보 찾기 결과에 주택 수 가정·투자 지표 안내 · 묻지 않은 증액 법 조문 근거는 붙이지 않음(ChatGPT HOLD #333) */
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
async function go(q, tool, res) { let k = 0, out = null;
  const TL = { NAMES: [tool], TOOLS: AT.TOOLS, run: async () => JSON.parse(JSON.stringify(res)) };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    if (!k++) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c0', name: tool, arguments: JSON.stringify(tool === 'budget_search' ? { region: '대전', kind: 'apt', deal: 'sale', max: 50000 } : { q: '1억 4,500만 원 × 5% ÷ 12' }) }] };
    out = (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output)); return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '답' }; } });
  const r = await V2.create({ gw, E: {}, TL }).handle(q, null, { turns: [] }); return { out, msg: r && r.msgs && r.msgs[0] }; }
(async () => {
  const B = { ok: true, value: { head: '후보', items: [{ apt: '가', dong: '나', code: '30200', price: 40000 }] } };
  let r = await go('5억으로 대전에서 투자할 수 있는 아파트 추천해줘', 'budget_search', B);
  t(r.out && /주택 수 가정/.test(r.out[0].value.purpose_note || ''), '투자 질문 → 주택 수 가정·투자 지표 안내', r.out);
  r = await go('대전에서 5억으로 직접 살 아파트', 'budget_search', B);
  t(r.out && /실거주/.test(r.out[0].value.purpose_note || ''), '실거주 질문 → 대출·월 상환 안내', r.out);
  const C = { ok: true, value: { head: '60만 4천 원' }, src: [{ t: '주택임대차보호법 제7조(차임 등의 증감청구권 — 5% 상한)' }, { t: '말씀하신 숫자로 계산(사칙연산)' }] };
  r = await go('오피스텔 1억 5천 보증금 500만에 월세 놓으면 5% 수익 나려면 월세 얼마?', 'calc_card', C);
  t(r.msg && !(r.msg.hy.src || []).some(s => /임대차보호법/.test(s.t)) && (r.msg.hy.src || []).some(s => /사칙연산/.test(s.t)), '수익률 질문에 임대료 증액 법 조문 근거는 빼고 계산 근거만', r.msg && r.msg.hy.src);
  r = await go('월세 5% 올려 달래요 얼마까지 올릴 수 있어?', 'calc_card', C);
  t(r.msg && (r.msg.hy.src || []).some(s => /임대차보호법/.test(s.t)), '증액 질문에는 법 조문 근거 그대로', r.msg && r.msg.hy.src);
  console.log(`v2-purpose: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
