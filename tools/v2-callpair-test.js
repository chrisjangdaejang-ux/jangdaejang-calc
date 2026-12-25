/* 도구 호출·결과 짝 맞추기(운영 서버 첫 시도 실패 원인) · node tools/v2-callpair-test.js
   AI 가 한 왕복에 도구를 7개 이상 부르면 앞 6개만 실행 — 나머지 호출에도 '실행 안 함' 결과를 붙여 다음 요청의 모든 function_call 이 짝을 가짐.
   운영 모양: 서버가 calls 는 6개로 잘라 보내고 items 에는 호출이 모두 있음(#635 뒤 재시험에서 calls 기준 짝 맞춤이 안 붙던 것) — 두 경우 모두 시험 */
'use strict';
const LLM = require('../assets/llm-gateway.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } else console.log('✓ ' + k); };
const once = async (cut, N) => { N = N || 10;
  const sent = []; let k = 0, ran = 0;
  const calls = Array.from({ length: N }, (_, i) => ({ call_id: 'c' + i, name: 'closing_costs', arguments: JSON.stringify({ price: 50000 + i, own: 'none' }) }));
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => {
    if (b.action === 'llmStatus') return { ok: true, live: true }; sent.push(JSON.parse(JSON.stringify(b)));
    if (k++ === 0) return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'tool', items: [{ role: 'user', content: 'u' }].concat(calls.map(c => Object.assign({ type: 'function_call' }, c))), calls: cut ? calls.slice(0, 6) : calls };
    return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'final', text: '정리했어요.' }; } });
  const r = await gw.chat({ mode: 'v2', text: '후보 10곳 부대비용', turns: [], today: '2026-12-25', tools: ['closing_costs'] }, async () => { ran++; return { ok: true, value: { total: 1 } }; });
  const its = (sent[1] && sent[1].items) || [];
  const cs = its.filter(x => x && x.type === 'function_call').map(x => x.call_id), os = its.filter(x => x && x.type === 'function_call_output').map(x => x.call_id);
  const tag = (N > 10 ? '· 20개 ' : '') + (cut ? '(서버가 calls 를 6개로 잘라 보냄 — 운영 모양)' : '(서버가 calls 를 모두 보냄)');
  check(`① ${N}개 중 6개만 실행 ${tag}`, ran === 6, ran);
  check(`② 다음 요청의 모든 호출에 결과가 짝지어짐 — 짝 없는 호출 0 · 항목 40개 이하 ${tag} 호출 ${N}개`, cs.every(c => os.indexOf(c) >= 0) && os.every(c => cs.indexOf(c) >= 0) && new Set(os).size === os.length && its.length <= 40 && (N > 19 || cs.length === N), { cs, os, n: its.length });
  if (N > 19) check(`② 40개를 넘으면 실행한 6개는 남기고 실행 안 한 호출부터 짝째로 뺌`, cs.length >= 6 && ['c0','c1','c2','c3','c4','c5'].every(c => cs.indexOf(c) >= 0), cs);
  if (N === 10) check(`③ 실행 안 한 4개는 why limit 결과 ${tag}`, its.filter(x => x && x.type === 'function_call_output' && /"why":"limit"/.test(x.output)).length === 4);
  check(`④ 답은 정상 ${tag}`, r.ok && r.text === '정리했어요.', r);
};
(async () => { await once(false); await once(true); await once(true, 20); console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0); })().catch(e => { console.error(e); process.exit(1); });
