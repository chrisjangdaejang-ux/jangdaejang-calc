/* v2 직전 답 집예보 자료(ctx)를 숫자 근거로 — node tools/v2-ctx-evidence-test.js
   5차 뒤 운영 J2(의정부 민락동 '전세 끼고 사면?' → '취득세까지 포함하면?'): 앞 턴 도구 값(전세 중간값·매매−전세 7,500만 원)을 쓴 문장이
   이번 턴에 도구를 다시 부르지 않았다는 이유로 숫자 검사에서 빠져 '확인할 수 없어요'만 남던 것.
   검사 방식(numGuard)은 그대로 — v2 요청의 ctx(화면이 앞 턴 도구 결과에서 허용 칸만 추린 것)를 근거 목록에 더함.
   ① ctx 에 있는 숫자 문장은 남음 ② ctx 에도 도구에도 없는 숫자 문장은 여전히 빠짐 ③ v1(mode 없음)은 ctx 를 근거로 쓰지 않음 */
'use strict';
const LLM = require('../assets/llm-gateway.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } else console.log('✓ ' + k); };
const mk = text => LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => {
  if (b.action === 'llmStatus') return { ok: true, live: true };
  return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'final', text };
} });
const CTX = '대화 지역(가장 최근 도구 지역): 의정부시\nbudget_search {"deal":"sale","max":40000} → 의정부시 민락동 아파트 매매 4억 원 이하 · 후보 [{"apt":"산들마을(서광)","price":35000,"jeonse_med":27500,"gap_real":7500}]';
(async () => {
  const good = '앞서 확인한 실거래 중간값 기준으로 산들마을(서광)은 매매 3억 5,000만 원, 전세 2억 7,500만 원이라 7,500만 원이 필요해요.';
  const bad = '취득세는 약 384만 원이 더 들어요.';   // 도구로 계산하지 않은 세액(OURS_CALC)
  const req = (mode, ctx) => Object.assign({ text: '취득세까지 포함하면?', turns: [{ r: 'u', t: '의정부 민락동 4억 아파트' }, { r: 'u', t: '전세 끼고 사면?' }], today: '2026-12-25', tools: [] }, mode ? { mode } : {}, ctx ? { ctx } : {});
  const r1 = await mk(good + ' ' + bad).chat(req('v2', CTX), async () => ({ ok: false }));
  const t1 = String((r1 && r1.text) || '');
  check('① v2: ctx 숫자(3억 5,000만·2억 7,500만·7,500만) 문장은 남음', /7,500만 원이 필요해요/.test(t1), r1);
  check('② v2: ctx·도구에 없는 숫자(384만) 문장은 빠짐', !/384/.test(t1), t1);
  const r3 = await mk(good).chat(req('', CTX), async () => ({ ok: false }));
  check('③ v1: ctx 를 근거로 쓰지 않음(그대로 빠짐)', !/7,500만 원이 필요해요/.test(String((r3 && r3.text) || '')), r3);
  console.log(`\n${n - fail}/${n} 통과`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
