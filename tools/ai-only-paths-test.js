/* engine #333 완료 기준 2·4 — 코드 검사: AI 켜짐 + 자연어(단추 아님)일 때 외부 AI 앞에서 끝나는 로컬 답 경로 0 · 장애 예외는 AI 실패 뒤에만
   (화면 실제 순서는 tools/ai-path-trace.js — 운영 화면 호출 추적) · 실행: node tools/ai-only-paths-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const G = fs.readFileSync(path.join(__dirname, '..', 'assets', 'guide.js'), 'utf8'), HY = require('../assets/assistant-hybrid.js');
const HS = fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-hybrid.js'), 'utf8');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } else console.log('✓ ' + k); };
const L = G.split('\n'), a = L.findIndex(l => /const aiOn = /.test(l)), b = L.findIndex(l => /if \(aiOn \|\| \(o\.hybrid/.test(l));
check('guide.js send1: aiOn 계산이 AI 먼저 블록보다 앞', a > 0 && b > a, [a, b]);
/* AI 먼저 블록 앞의 if 블록 중 return 이 있는 것 → 조건에 !aiOn(AI 켜짐이면 건너뜀)·!o.hybrid(혼합 비서 없는 화면)·o.hybrid(AI 부름)·qv !== undefined(단추) 중 하나 */
const blocks = [];
for (let i = a + 1; i < b; i++) {
  if (!/^      if ?\(/.test(L[i])) continue;
  let depth = 0, j = i, body = '';
  for (; j < b; j++) { body += L[j] + '\n'; depth += (L[j].match(/\{/g) || []).length - (L[j].match(/\}/g) || []).length; if (depth <= 0 && j > i) break; if (depth <= 0 && /\) return;?\s*$|return;\s*$/.test(L[j]) && j === i) break; }
  if (/\breturn\b/.test(body)) blocks.push({ line: i + 1, cond: L[i].trim().slice(0, 140) });
}
const okCond = c => /!aiOn\b/.test(c) || /!o\.hybrid\b/.test(c) || /\bo\.hybrid &&/.test(c) || /qv !== undefined/.test(c);
const bad = blocks.filter(x => !okCond(x.cond));
check(`AI 앞 return 블록 ${blocks.length}개 모두 AI 켜짐이면 건너뜀(또는 AI 를 부르거나 단추 전용)`, blocks.length >= 6 && !bad.length, bad);
check('AI 먼저 블록: aiOn 이면 묻던 상태(MPEND·ST.asked·HQS·TPEND)와 상관없이 들어감', /if \(aiOn \|\| \(o\.hybrid && o\.llmFirst/.test(G));
check('AI 가 답하면 묻던 규칙 흐름을 접음(다음 말도 AI 먼저)', /if \(ST && \(ST\.done \|\| aiOn\)\) ST = null;/.test(G));
/* 장애 예외: AI 먼저 블록 뒤 규칙 경로는 AI 가 답하지 못했을 때만(블록 안에서 답이 오면 return) */
const blk = G.slice(G.indexOf('if (aiOn || (o.hybrid'), G.indexOf("if (aiFirstOn && await planTry(null)) return;"));
check('장애 예외: AI 답이 오면 블록 안에서 return · 못 받으면 [다시 시도] 안내', /if \(H && H\.msgs && H\.msgs\.length\) \{[\s\S]*?return;/.test(blk) && /retryMsg\(\)/.test(blk) && /다시 시도/.test(blk));
check('장애 예외: 미리 계산 카드는 AI 실패·시간 초과 때만(preHold → preM)', /if \(preHold && !preM\) \{ preM = /.test(blk));
/* 혼합 비서 */
check('hybrid route: AI 켜짐 + 자연어면 인사·한 글자·400자 넘는 말도 AI(단추만 제외)', HY.route('안녕', null, { live: true }) && HY.route('네', null, { live: true }) && HY.route('가'.repeat(900), null, { live: true }) && !HY.route('안녕', null, { live: true, btn: true }) && !HY.route('가'.repeat(900), null, { live: false }));
check('hybrid handle0: 갈아타기 추천(sw)·계획 경로는 AI 켜짐 첫 처리면 건너뛰고 chatAnswer', /if \(sw && !aiNow\)/.test(HS) && /if \(aiNow\) \{ const C = await chatAnswer/.test(HS));
check('호출 추적 시험 파일(운영 화면)', fs.existsSync(path.join(__dirname, 'ai-path-trace.js')));
console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
