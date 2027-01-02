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
console.log('알림 켜기 단계별 숫자: ' + ok + '개 통과, ' + bad + '개 실패'); process.exit(bad ? 1 : 0);
