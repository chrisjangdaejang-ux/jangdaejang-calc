/* 알림 켜기 단계별 숫자(1/2) — 실제 서버 전체(gs-harness). 실행: node tools/push-step-test.js */
'use strict';
let ok = 0, bad = 0; const check = (n, c, g) => { if (c) ok++; else { bad++; console.log('  실패:', n, JSON.stringify(g)); } };
const E = require('./gs-harness')({ now: '2027-01-02T12:00:00+09:00' }), P = (w, s, x) => E.post(Object.assign({ action: 'pushStep', w, s }, x)), G = t => E.post({ action: 'pushStepStat', tok: t }); E.props.PUSH_TOKEN = 'T'.repeat(32);
P('ios', 'add'); P('ios', 'add'); P('ios', 'reg', { id: 'a'.repeat(32), e: 'https://web.push.apple.com/x', k: '김' }); P('x<y', 'on');
check('날짜·길·단계별 숫자만', JSON.stringify(G('T'.repeat(32)).days) === '{"2027-01-02":{"ios:add":2,"ios:reg":1,"etc:on":1}}', G('T'.repeat(32)));
check('보낸 다른 칸은 남지 않음', !/aaaa|apple|김/.test(E.props.PUSH_STEP), E.props.PUSH_STEP);
check('모르는 단계는 거절', P('ios', 'zzz').ok === false && P('ios', '').ok === false); check('기기 수가 아니라 건수라고 밝힘', /기기 수 아님/.test(G('T'.repeat(32)).unit)); check('열쇠 없이는 못 봄', G('').err === 'auth');
for (let d = 0; d < 30; d++) { E.now += 864e5; ['add', 'old', 'no', 'perm', 'deny', 'reg', 'on'].forEach(s => { P('ios', s); P('etc', s); }); }
check('최근 14일만 · 속성 한 칸(9KB) 안', Object.keys(JSON.parse(E.props.PUSH_STEP)).length === 14 && E.props.PUSH_STEP.length < 9000, E.props.PUSH_STEP.length);
/* 1/2 #1074 지적 5: 드문드문 써도 날짜 기준 최근 14일만 — 1/2 한 건 뒤 1/20 이면 1/2 는 사라짐(읽을 때·쓸 때 모두) */
{ const E2 = require('./gs-harness')({ now: '2027-01-02T12:00:00+09:00' }), T = 'T'.repeat(32), days = () => Object.keys(E2.post({ action: 'pushStepStat', tok: T }).days).join(); E2.props.PUSH_TOKEN = T; const Q = () => E2.post({ action: 'pushStep', w: 'ios', s: 'add' });
  Q(); E2.now = Date.parse('2027-01-15T23:59:00+09:00'); check('1/2 기록은 1/15 까지 보임', days() === '2027-01-02', days()); E2.now = Date.parse('2027-01-16T00:01:00+09:00'); check('1/16 부터는 새 기록이 없어도 안 보임', days() === '', days());
  E2.now = Date.parse('2027-01-20T12:00:00+09:00'); Q(); check('1/20 에 새로 적으면 1/2 기록은 지워짐', Object.keys(JSON.parse(E2.props.PUSH_STEP)).join() === '2027-01-20' && days() === '2027-01-20', E2.props.PUSH_STEP); }
console.log('알림 켜기 단계별 숫자: ' + ok + '개 통과, ' + bad + '개 실패'); process.exit(bad ? 1 : 0);
