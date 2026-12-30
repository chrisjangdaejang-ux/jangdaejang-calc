/* engine #501 — 늦게 온 01:13 상담형 예약이 대신 실행된 날 또 돌지 않게(유료 호출 없음, 가짜 목록) · 실행: node tools/ai-live-sim-dup-501-test.js */
'use strict';
const assert = require('assert'), R = require('./ai-live/run.js');
const at = s => Date.parse(s);   // UTC
/* 목록 + 결과 파일(runs/날짜/번호.json) 모의 · files[id] = meta(없으면 파일 없음) */
const SUB = { ref: 'main', sim: { convs: 14, turns: 219 }, dialog: { planned: 40 } },   // 12/29 03:08 52354666153 실제 모양(예산으로 14대화에서 멈춤)
   F = (runs, files) => async u => { if (/\/contents\/runs\//.test(u)) { const id = (/\/(\d+)\.json/.exec(u) || [])[1], m = (files || {})[id]; return m ? { ok: true, json: async () => ({ meta: m }) } : { ok: false }; } return { ok: true, json: async () => ({ workflow_runs: runs }) }; };
(async () => {
  let d = await R.simDupCheck({ now: at('2026-12-25T16:14:00Z'), fetch: F([]) });   // 01:14 KST 제때
  assert.equal(d.skip, false);
  d = await R.simDupCheck({ now: at('2026-12-25T21:16:00Z'), runId: '2', fetch: F([{ id: 1, created_at: '2026-12-25T18:08:10Z' }], { 1: SUB }) });   // 06:16 KST, 03:08 대신 실행 있음
  assert.equal(d.skip, true); assert.equal(d.of, '1'); assert.match(d.why, /대신 실행됨/);
  d = await R.simDupCheck({ now: at('2026-12-25T21:16:00Z'), runId: '2', fetch: F([]) });   // 대신 실행 없음 → 실행
  assert.equal(d.skip, false);
  d = await R.simDupCheck({ now: at('2026-12-25T21:16:00Z'), runId: '2', fetch: F([{ id: 2, created_at: '2026-12-25T21:16:00Z' }]) });   // 자기 자신은 셈하지 않음
  assert.equal(d.skip, false);
  d = await R.simDupCheck({ now: at('2026-12-26T01:00:00Z'), runId: '9', fetch: F([{ id: 5, created_at: '2026-12-26T00:50:00Z' }]) });   // 09:50 회귀 실행은 대신 실행 아님(05:00 KST 뒤)
  assert.equal(d.skip, false);
  /* 12/30 실제(ChatGPT #987 8205047352 재현): 01:24 main 워크플로가 claude/lean-base 를 시험한 고정 질문 40발화 — head_branch 는 main 이어도 대신 실행 아님 */
  d = await R.simDupCheck({ now: at('2026-12-29T22:10:00Z'), runId: '52624735204', fetch: F([{ id: 52563217682, head_branch: 'main', created_at: '2026-12-29T16:24:45Z' }], { 52563217682: { ref: 'claude/lean-base', set: 'lean-1230.json' } }) });
  assert.equal(d.skip, false);
  d = await R.simDupCheck({ now: at('2026-12-29T22:10:00Z'), runId: '9', fetch: F([{ id: 8, head_branch: 'main', created_at: '2026-12-29T17:00:00Z' }], { 8: { ref: 'main', set: 'assistant/llm-sample.json' } }) });   // main 이라도 상담형(sim) 아닌 시험 → 대신 실행 아님
  assert.equal(d.skip, false);
  d = await R.simDupCheck({ now: at('2026-12-29T22:10:00Z'), runId: '9', fetch: F([{ id: 7, head_branch: 'main', created_at: '2026-12-29T17:45:00Z' }], { 7: SUB }) });   // 진짜 대신 실행(main·상담형) → 건너뜀
  assert.equal(d.skip, true); assert.match(d.why, /대신 실행됨/);
  d = await R.simDupCheck({ now: at('2026-12-29T22:10:00Z'), runId: '9', fetch: F([{ id: 6, head_branch: 'main', created_at: '2026-12-29T17:45:00Z' }], {}) });   // 결과 파일 없음(진행 중·실패) → 판정 못 함, 비용 보호
  assert.equal(d.skip, true); assert.equal(d.unsure, 1); assert.match(d.why, /판정 못 해 비용 보호/);
  d = await R.simDupCheck({ now: at('2026-12-29T22:10:00Z'), runId: '9', fetch: F([{ id: 6, created_at: '2026-12-29T16:30:00Z' }, { id: 7, created_at: '2026-12-29T17:45:00Z' }], { 6: { ref: 'claude/x' }, 7: SUB }) });   // 섞여 있으면 진짜 대신 실행으로
  assert.equal(d.skip, true); assert.equal(d.of, '7');
  /* ChatGPT #987 8205111844 반례: 같은 main 에서 수동 소규모 상담(sim=1) · 20턴 완주 변형 → 대신 실행 아님 */
  for (const m of [{ ref: 'main', sim: { convs: 1, turns: 1 }, dialog: { planned: 1 } }, { ref: 'main', sim: { convs: 1, turns: 20 }, dialog: { planned: 1 } }, { ref: 'main', sim: { convs: 3, turns: 60 } }]) {
    d = await R.simDupCheck({ now: at('2026-12-29T22:10:00Z'), runId: '9', fetch: F([{ id: 1, head_branch: 'main', created_at: '2026-12-29T16:24:45Z' }], { 1: m }) }); assert.equal(d.skip, false, JSON.stringify(m)); }
  d = await R.simDupCheck({ now: at('2026-12-25T21:16:00Z'), fetch: async () => { throw new Error('net'); } });   // 목록 못 읽음 → 건너뜀(새 비용 막기)
  assert.equal(d.skip, true);
  d = await R.simDupCheck({ now: at('2026-12-25T21:16:00Z'), fetch: async () => ({ ok: false }) }); assert.equal(d.skip, true);
  const src = require('fs').readFileSync(require('path').join(__dirname, 'ai-live', 'run.js'), 'utf8');
  assert.match(src, /SIMN && process\.env\.GITHUB_EVENT_NAME === 'schedule'/);
  console.log('상담형 예약 중복 막기(#501): 15 통과');
})().catch(e => { console.error(e); process.exit(1); });
