/* 도구 호출·결과 짝 맞추기(8차 운영 서버 첫 시도 실패 원인) · node tools/v2-callpair-test.js
   AI 가 한 왕복에 도구를 7개 이상 부르면 앞 6개만 실행 — 나머지 호출에도 '실행 안 함' 결과를 붙여 다음 요청의 모든 function_call 이 짝을 가짐 */
'use strict';
const LLM = require('../assets/llm-gateway.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } else console.log('✓ ' + k); };
(async () => {
  const sent = []; let k = 0, ran = 0;
  const calls = Array.from({ length: 9 }, (_, i) => ({ call_id: 'c' + i, name: 'closing_costs', arguments: JSON.stringify({ price: 50000 + i, own: 'none' }) }));
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => {
    if (b.action === 'llmStatus') return { ok: true, live: true }; sent.push(JSON.parse(JSON.stringify(b)));
    if (k++ === 0) return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'tool', items: [{ role: 'user', content: 'u' }].concat(calls.map(c => Object.assign({ type: 'function_call' }, c))), calls };
    return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'final', text: '정리했어요.' }; } });
  const r = await gw.chat({ mode: 'v2', text: '후보 9곳 부대비용', turns: [], today: '2026-12-25', tools: ['closing_costs'] }, async () => { ran++; return { ok: true, value: { total: 1 } }; });
  const its = (sent[1] && sent[1].items) || [];
  const cs = its.filter(x => x && x.type === 'function_call').map(x => x.call_id), os = its.filter(x => x && x.type === 'function_call_output').map(x => x.call_id);
  check('① 9개 중 6개만 실행', ran === 6, ran);
  check('② 다음 요청의 모든 호출에 결과가 짝지어짐(짝 없는 호출 0)', cs.length === 9 && cs.every(c => os.indexOf(c) >= 0) && os.length === 9, { cs, os });
  check('③ 실행 안 한 3개는 why limit 결과', its.filter(x => x && x.type === 'function_call_output' && /"why":"limit"/.test(x.output)).length === 3);
  check('④ 답은 정상', r.ok && r.text === '정리했어요.', r);
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
