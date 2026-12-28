/* 시험이 고객과 같은 것을 재는지(대표 12/29 07:41 '테스트를 엉뚱하게 하면 … 다시는 나와서는 안 돼') — 이 시험이 실패하면 병합할 수 없음.
   새 AI 방식을 켜거나 모델을 바꿀 때 시험만 옛것에 남는 일을 막음 · 실행: node tools/ai-live-samepath-test.js */
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(root, f), 'utf8');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const H = rd('assistant/index.html'), RUN = rd('tools/ai-live/run.js'), UI = rd('tools/ai-live/ui.js'), V2 = rd('assets/assistant-v2.js'), GW = rd('assets/llm-gateway.js');
/* ① 길은 하나 */
t((H.match(/\b(?:HYV2|HY)\)?\.handle\(/g) || []).length === 1 && /function answerBy\(t, hst, info\) \{ return \(v2On\(\) \? HYV2 : HY\)\.handle\(t, hst, info\); \}/.test(H), 'AI 에게 묻는 곳은 answerBy 하나');
const part = (a, b) => { const i = H.indexOf(a); return i < 0 ? '' : H.slice(i, i + b); };
for (const [nm, a] of [['고객 대화창', 'function hybrid(t, info)'], ['새벽 자동 시험', 'ask: function (t, turns, users)'], ['실제 AI 표본 시험', 'ask: function (t, turns) {']]) t(/answerBy\(/.test(part(a, 420)), nm + '이 answerBy 를 씀');
/* ② 돈 쓰기 전에 방식을 확인하고, 다르면 실패 */
const mk = RUN.slice(RUN.indexOf('async function mkPage()'), RUN.indexOf('async function budgetCheck()'));
t(/JDJ_ASST_TEST\.eng\(\)/.test(mk) && !/if \(SIMN\) \{ const eng/.test(mk) && !/probe\(\)/.test(mk), '모든 시험 종류가 첫 AI 호출 전에 답 방식을 확인'); t(/if \(engFatal\) \{ process\.exitCode = 2;/.test(RUN), '답 방식이 다르면 실행 실패');
t(RUN.indexOf('if (engFatal) { stop = engFatal; throw') > 0 && RUN.indexOf('if (engFatal) { stop = engFatal; throw') < RUN.indexOf('JDJ_ASST_TEST.probe()'), '모든 기기 확인이 유료 진단보다 먼저');
t(/JDJ_ASST_TEST\.eng\(\)/.test(UI) && UI.indexOf('JDJ_ASST_TEST.eng()') < UI.indexOf("inp.press('Enter')") && /engineFatal/.test(UI), '휴대폰 화면 시험도 묻기 전에 확인');
/* ③ 모델도 고객과 같게(일반 방문자는 서버가 기본 모델만) */
t(/if \(!o\.mixed\) o\.luna = '1';/.test(RUN) && /jdj_ai_tier', 'luna'/.test(RUN) && /jdj_ai_tier', 'luna'/.test(UI) && /engine:model-/.test(RUN), '모든 실제 AI 시험은 고객 모델로 · 다른 모델이 답하면 실패');
t(/getItem\('jdj_ai_tier'\) === 'luna'\) return \{ tier: 'luna'/.test(GW) && /llmReserve\(A, devKey, b\._pub \? 'luna'/.test(rd('tools/agent-backend.gs')), '전제가 그대로인지: 서버는 일반 방문자에게 기본 모델만');
/* ④ 어느 방식·모델이 답했는지 줄마다 남김 + 채점 근거 */
t(/eng: ans\.eng/.test(RUN) && /model: ans\.model/.test(RUN) && /trace: \{ v2: 1, chat: 1/.test(V2) && /tool: x\.tool, args: x\.args, r: x\.r/.test(V2), '결과 줄에 답 방식·모델, 새 답의 도구 결과가 채점으로 감');
/* ⑤ 시험이 답 글을 잘라 채점하지 않음 */
t(/ans\.text \|\| ans\.why \|\| '', 3600\)/.test(rd('tools/ai-live/sim.js')), '채점은 답 전체를 봄');
console.log(`ai-live-samepath(시험과 고객이 같은 길): ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
