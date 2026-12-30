/* engine #501 — 늦게 온 01:13 상담형 예약이 대신 실행된 날 또 돌지 않게(유료 호출 없음, 가짜 목록) · 실행: node tools/ai-live-sim-dup-501-test.js */
'use strict';
const assert = require('assert'), R = require('./ai-live/run.js');
const at = s => Date.parse(s);   // UTC
const F = runs => async () => ({ ok: true, json: async () => ({ workflow_runs: runs }) });
(async () => {
  let d = await R.simDupCheck({ now: at('2026-12-25T16:14:00Z'), fetch: F([]) });   // 01:14 KST 제때
  assert.equal(d.skip, false);
  d = await R.simDupCheck({ now: at('2026-12-25T21:16:00Z'), runId: '2', fetch: F([{ id: 1, created_at: '2026-12-25T18:08:10Z' }]) });   // 06:16 KST, 03:08 대신 실행 있음
  assert.equal(d.skip, true); assert.equal(d.of, '1'); assert.match(d.why, /대신 실행됨/);
  d = await R.simDupCheck({ now: at('2026-12-25T21:16:00Z'), runId: '2', fetch: F([]) });   // 대신 실행 없음 → 실행
  assert.equal(d.skip, false);
  d = await R.simDupCheck({ now: at('2026-12-25T21:16:00Z'), runId: '2', fetch: F([{ id: 2, created_at: '2026-12-25T21:16:00Z' }]) });   // 자기 자신은 셈하지 않음
  assert.equal(d.skip, false);
  d = await R.simDupCheck({ now: at('2026-12-26T01:00:00Z'), runId: '9', fetch: F([{ id: 5, created_at: '2026-12-26T00:50:00Z' }]) });   // 09:50 회귀 실행은 대신 실행 아님(05:00 KST 뒤)
  assert.equal(d.skip, false);
  d = await R.simDupCheck({ now: at('2026-12-29T22:10:00Z'), runId: '9', fetch: F([{ id: 52563217682, head_branch: 'claude/lean-base', created_at: '2026-12-29T16:24:45Z' }]) });   // 12/30 실제: 다른 가지 시험은 대신 실행 아님
  assert.equal(d.skip, false);
  d = await R.simDupCheck({ now: at('2026-12-29T22:10:00Z'), runId: '9', fetch: F([{ id: 7, head_branch: 'main', created_at: '2026-12-29T17:45:00Z' }]) });   // main 대신 실행은 그대로 셈
  assert.equal(d.skip, true);
  d = await R.simDupCheck({ now: at('2026-12-25T21:16:00Z'), fetch: async () => { throw new Error('net'); } });   // 목록 못 읽음 → 건너뜀(새 비용 막기)
  assert.equal(d.skip, true);
  d = await R.simDupCheck({ now: at('2026-12-25T21:16:00Z'), fetch: async () => ({ ok: false }) }); assert.equal(d.skip, true);
  const src = require('fs').readFileSync(require('path').join(__dirname, 'ai-live', 'run.js'), 'utf8');
  assert.match(src, /SIMN && process\.env\.GITHUB_EVENT_NAME === 'schedule'/);
  console.log('상담형 예약 중복 막기(#501): 9 통과');
})().catch(e => { console.error(e); process.exit(1); });
