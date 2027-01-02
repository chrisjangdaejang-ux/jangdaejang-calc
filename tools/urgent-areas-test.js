/* 중요 알림(웹): 신고가 지역이 몇 곳이든 그 지역에 동의한 기기가 모두 대상 — node tools/urgent-areas-test.js */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), G = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8'), W = fs.readFileSync(path.join(__dirname, 'push-wake.js'), 'utf8');
let ok = 0, bad = 0; const check = (n, c, g) => { if (c) ok++; else { bad++; console.log('  실패:', n, JSON.stringify(g)); } }, fn = n => { const m = new RegExp('^function ' + n + '\\b[\\s\\S]*?^}|^function ' + n + '\\b[^\\n]*}$', 'm').exec(G); return m[0]; };
let ROWS = []; const api = new Function('pushPrune', 'pushRows', 'pushSheet', 'pushSentMap', 'ymd', 'isAppRow', ['pushCodes', 'pushWant', 'pushList'].map(fn).join('\n') + '\nreturn { pushList, pushCodes };')(() => {}, () => ROWS, () => 0, () => ({}), () => '2027-01-02', () => false);
const row = (i, g) => ['k' + crypto.createHash('md5').update('' + i).digest('hex'), "'https://fcm.googleapis.com/fcm/send/" + i, 1, g], codes = n => Array.from({ length: n }, (_, i) => String(11000 + i * 10));
for (const n of [1, 3, 4, 50, 51, 250]) { const L = codes(n); ROWS = L.map((c, i) => row(i, c)).concat([row('x', '99999'), row('y', '')]); const t = api.pushList({ mode: 'u', g: L }); check('신고가 지역 ' + n + '곳 → 동의한 기기 ' + n + '대 모두, 다른 지역·동의 안 한 기기는 0', t.total === n, t.total); }
ROWS = [row(1, '11680,11650'), row(2, '11650')]; check('관심 지역이 여러 곳 겹쳐도 한 기기 한 번', api.pushList({ mode: 'u', g: ['11650', '11680', '11680', 'x', '1'] }).total === 2); check('기기가 고르는 관심 지역은 지금처럼 3곳까지', api.pushCodes(codes(9)).length === 3);
check('보내는 쪽도 지역을 300곳까지 줌', /g: codes\.slice\(0, 300\)/.test(W)); console.log('중요 알림 지역: ' + ok + '개 통과, ' + bad + '개 실패'); process.exit(bad ? 1 : 0);
