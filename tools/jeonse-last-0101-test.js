/* 전월세 카드 — 최근 3개월 순수 전세 계약이 없을 때 '참고: 마지막 순수 전세 시세'. 실행: node tools/jeonse-last-0101-test.js
   1/1 화면 실사용 시험(jeonse-sweep 씨앗 2027-01-01) 주의 12건: 큰 숫자가 '계약 없음'뿐이라 거래 없는 집처럼 보였음(고성 유진클래시움 49㎡대 — 그래프엔 2026.07 1억 3,000만).
   화면(jeonse/index.html)의 jLast 줄을 그대로 꺼내 실제 rent-core summary 로 돌려 봐요. 단지 줄은 공개 자료(data/rent/51820.json @ 53d0f0c) 그대로(지번 칸은 비움). */
'use strict';
const fs = require('fs'), path = require('path');
global.JDJ_MINE = require('../assets/mine-core.js');
const R = require('../assets/rent-core.js');
let ok = 0, bad = 0;
const check = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) ok++; else { bad++; console.log('✗', name, '\n   받음', g, '\n   기대', w); } };
const html = fs.readFileSync(path.join(__dirname, '..', 'jeonse', 'index.html'), 'utf8');
const line = /const jLast = ([^\n]+);\n/.exec(html);
check('화면에 jLast 계산 줄이 있음', !!line, true);
const jLastOf = sm => Function('sm', 'return ' + line[1])(sm);
check('화면 결론 카드에 참고 줄(class jlast)', /class="rf-one jlast">참고: 마지막 순수 전세 시세/.test(html), true);
check('결론 카드가 없을 때(숫자 칸)도 참고', /<span class="jlast">참고: 마지막/.test(html), true);

const meta = { m0: '202312', to: '202612' };
const U = ['토성면 청간리', '유진클래시움', '49㎡대', '', 49.8, 9, 17,
  [0, 14500, 14500, 13000, 0, 0, 0, 11000, 11000, 11000, 0, 0, 0, 0, 0, 0, 11750, 11750, 11750, 0, 0, 15000, 15000, 15000, 12000, 12000, 13750, 13000, 13000, 10500, 13000, 13000, 13000],
  [3, 2000, 2000, 1250, 500, 500, 0, 1000, 750, 750, 500, 500, 500, 500, 0, 0, 1500, 1500, 1500, 1000, 1000, 1000, 0, 1000, 1000, 1000, 1000, 1000, 1000, 500, 750, 750, 750, 500, 1750],
  [3, 70, 70, 68, 65, 65, 0, 80, 68, 68, 55, 50, 50, 50, 0, 0, 70, 70, 70, 50, 50, 50, 0, 65, 65, 65, 60, 55, 60, 60, 60, 60, 60, 60, 58]];
const sm = R.summary(U, meta);
check('유진클래시움 49㎡대: 최근 3개월 전세 값 없음(큰 숫자 계약 없음 그대로)', sm.j, null);
check('유진클래시움 49㎡대: 참고 = 2026.07 1억 3,000만', jLastOf(sm), { v: 13000, at: '202607' });
/* 최근 3개월 안에 값이 있으면 참고 줄 없음 */
const U2 = U.slice(); U2[7] = [0].concat(new Array(36).fill(0).map((_, i) => (i === 35 ? 14000 : 0)));
const sm2 = R.summary(U2, meta);
check('최근 값이 있으면 큰 숫자 = 그 값', sm2.j && sm2.j.v, 14000);
check('최근 값이 있으면 참고 없음', jLastOf(sm2), null);
/* 전세 기록이 아예 없으면 참고 없음 */
const U3 = U.slice(); U3[7] = [0];
check('전세 기록이 없으면 참고 없음', jLastOf(R.summary(U3, meta)), null);
console.log(`jeonse-last-0101: ${ok}/${ok + bad} 통과`);
if (bad) process.exit(1);
