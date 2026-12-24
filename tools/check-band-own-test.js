'use strict';
/* 매물 가격 확인: 같은 단지·같은 평형대 안 다른 전용면적 거래를 '다른 단지 거래'보다 먼저 써요.
   12/23 화면 실사용 시험(tools/page-sweep/check-sweep.js)에서 찾음: 괴산 월드 '23평' → 전용 59.7㎡ 거래만 1건이라
   같은 59㎡대인 56.18㎡ 거래 3건을 두고 동네 새 단지 거래로 비교해 '최근 거래보다 약 68% 낮은 편'(실제는 비슷한 값). 보성 영진도 같음(-52%). */
const fs = require('fs'), path = require('path');
/* 12/24 도구 층: 비교 흐름이 화면(check/index.html)에서 assets/check-core.js aptEval 로 옮겨짐(AI 도구 price_check 와 같은 함수) — 두 파일을 함께 봄 */
const h = fs.readFileSync(path.join(__dirname, '../check/index.html'), 'utf8') + fs.readFileSync(path.join(__dirname, '../assets/check-core.js'), 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const iOwn = h.search(/(const|var) ownAll = pick\(row\);/), iNear = h.indexOf("scope = 'near'");
ok(iOwn > 0, '평형대 전체(row) 거래로 다시 계산하는 줄이 있음');
ok(iNear > 0 && iOwn < iNear, '같은 단지 평형대 거래가 다른 단지(near)보다 먼저');
ok(/ownAll\.length > own\.length && \(!r \|\| r\.n < (CK\.)?MIN_DEALS\)/.test(h), '고른 전용면적 거래가 모자랄 때만(평소 계산은 그대로)');
/* 동작: check-core 의 evaluate 로 괴산 월드 자료 모양을 그대로 넣어 봄 */
const CK = require('../assets/check-core.js');
const T = [[20260714, 56.18, 1, 3500, 1, 0], [20260420, 56.18, 2, 5400, 0, 1], [20260402, 56.18, 4, 3300, 0, 0], [20241224, 59.7, 5, 3000, 1, 0], [20241120, 56.18, 5, 2500, 0, 0]];
const own = CK.normTrades(T.filter(t => t[1] === 59.7), 'apt'), all = CK.normTrades(T, 'apt');
const r1 = CK.evaluate({ trades: own, to: '202611', area: 59.7, price: 3400, floor: { floor: 14 } });
const r4 = CK.evaluate({ trades: all, floorTrades: own, to: '202611', area: 59.7, price: 3400, floor: { floor: 14 } });
ok(!r1 || r1.n < CK.MIN_DEALS, '59.7㎡ 거래만으로는 모자람');
ok(r4 && r4.n >= CK.MIN_DEALS && Math.abs(r4.diff) < 0.3, '같은 평형대 전체로는 3건 · 차이 30% 안: ' + (r4 && JSON.stringify({ n: r4.n, base: r4.base, diff: r4.diff })));
console.log(`check-band-own: ${pass} 통과 · ${fail} 실패`);
process.exitCode = fail ? 1 : 0;
