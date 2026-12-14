/* engine #313(12/14): 01:13 새 질문 상담형 시험이 GitHub 예약 누락이면 구글 서버 30분 감시가 대신 실행(aiTestWatchPlan) — 합성 자료만, 네트워크 없음. node tools/ai-test-watch-test.js */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i > 0 && j > i, a); return src.slice(i, j); };
const line = k => src.split('\n').find(x => x.startsWith(k));
const atPlan = new Function(line('const AT_WIN = ') + '\n' + cut('function aiTestWatchPlan(', 'function aiTestWatch(') + '\nreturn aiTestWatchPlan;')();
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

/* aiTestWatchPlan */
const since = '2026-12-13T16:00:00Z', d = '2026-12-14', m = 2 * 60 + 45;
ok(atPlan({ workflow_runs: [] }, {}, d, m, since) === 'kick', '오늘 실행 없음 → 대신 실행');
ok(atPlan({ workflow_runs: [{ created_at: '2026-12-13T16:14:02Z' }] }, {}, d, m, since) === null, '01:13 예약이 돌았으면 안 함');
ok(atPlan({ workflow_runs: [{ created_at: '2026-12-13T07:37:59Z' }] }, {}, d, m, since) === 'kick', '어제 실행만 있으면 대신 실행');
ok(atPlan(null, {}, d, m, since) === null, '목록을 못 읽으면 안 함(중복 비용 방지)');
ok(atPlan({ workflow_runs: [] }, {}, d, 2 * 60 + 30, since) === null, '02:40 전 안 함');
ok(atPlan({ workflow_runs: [] }, {}, d, 3 * 60 + 25, since) === 'kick', 'Codex #200: 03:25 도 창 안(재시도 자리)');
ok(atPlan({ workflow_runs: [] }, {}, d, 4 * 60 + 10, since) === null, '04:10 뒤 안 함');
ok(atPlan({ workflow_runs: [] }, { d, k: [{ code: 204 }] }, d, m, since) === null, '오늘 이미 대신 실행함');
ok(atPlan({ workflow_runs: [] }, { d, k: [{ code: 500 }] }, d, m, since) === 'kick', '실패면 한 번 더');
ok(atPlan({ workflow_runs: [] }, { d, k: [{ code: 500 }, { code: 403 }] }, d, m, since) === null, '두 번 실패하면 멈춤');
ok(atPlan({ workflow_runs: [] }, { d: '2026-12-13', k: [{ code: 204 }] }, d, m, since) === 'kick', '어제 기록은 무시');
ok(/aiTestWatch\(new Date\(\)\)/.test(cut('function briefWatch()', 'const r = briefWatchMorning();')), '30분 감시에 연결');
console.log('ai-test-watch ' + n + '/' + n);
