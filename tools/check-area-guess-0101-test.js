/* 매물 가격 확인 — 면적 없는 오피스텔·빌라 글의 면적 짐작(bldAreaGuess) 회귀. 실행: node tools/check-area-guess-0101-test.js
   1/1 화면 실사용 시험(check-kinds-sweep 씨앗 2027-01-01): '범어동 오피스텔 범어 더 리브스퀘어 7층 20,700만원'
   → 2년 전 직거래 1건(38.67㎡ 2억 1,000만)에 맞춰 38.67㎡로 보고 '최근 거래보다 약 42% 높은 편'(비교 기준 1억 4,602만).
     같은 건물 52.17㎡ 무리는 8건·가운데값 약 1억 9,350만, 최근 2026.04 1억 9,700만 — 사람이면 52㎡로 봄.
   고침: 가격 차이가 가장 가까운 무리보다 10% 안쪽으로만 더 먼 무리는 '비슷하게 가깝다'로 보고, 그중 거래가 가장 많은 무리.
   거래 줄은 공개 자료(data/offi/27260.json) 의 [계약일, 전용, 층, 금액, 직거래, 해제] 그대로(지번 없음). */
'use strict';
const C = require('../assets/check-core.js');
let ok = 0, bad = 0;
const check = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) ok++; else { bad++; console.log('✗', name, '\n   받음', g, '\n   기대', w); } };

const LIV = { n: '범어 더 리브스퀘어', by: 2020, a: 52.2, t: [[20261127, 49.74, 7, 15000, 0, 1], [20260403, 52.17, 11, 19700, 0, 0], [20260205, 52.17, 8, 19800, 0, 0], [20251102, 52.17, 7, 16000, 0, 0], [20250526, 52.17, 6, 13370, 0, 1], [20250417, 52.17, 12, 19000, 0, 0], [20250120, 38.67, 15, 21000, 1, 1], [20240423, 52.17, 11, 20000, 0, 1], [20240215, 52.17, 14, 19800, 0, 1]] };
const g = C.bldAreaGuess(LIV, 'offi', { kind: 'sale', price: 20700 });
check('리브스퀘어 2억 700만 → 52.17㎡ 무리(8건)', g && g.area >= 49 && g.area <= 53, true);
check('리브스퀘어 면적 목록 그대로', g && g.all, [38.7, 52.2]);
const BE = C.bldEval({ u: LIV, doc: { units: [LIV] }, isO: true, vto: '202612', price: 20700, kind: 'sale', floor: 7 });
check('리브스퀘어 화면 계산: 52㎡대로 비교', BE.area >= 49 && BE.area <= 53, true);
const pct = BE.r && BE.r.base ? Math.round((20700 / BE.r.base - 1) * 100) : null;
check('리브스퀘어 화면 계산: ±15% 안(예전 +42%)', pct != null && Math.abs(pct) <= 15, true);

/* 가격이 뚜렷이 가까운 1건짜리 면적은 그대로 고름(10% 넘게 더 가까우면) */
const T = [[20260101, 30, 3, 10000, 0, 0], [20260201, 60, 3, 20000, 0, 0], [20260301, 60, 4, 20400, 0, 0], [20260401, 60, 5, 19600, 0, 0]];
check('1건 면적이 훨씬 가까움: 1억 → 30㎡', C.bldAreaGuess({ t: T }, 'offi', { kind: 'sale', price: 10000 }).area, 30);
check('여러 건 면적이 가까움: 2억 → 60㎡', C.bldAreaGuess({ t: T }, 'offi', { kind: 'sale', price: 20000 }).area, 60);
/* 경계: 30㎡(1건 1억 5천)와 60㎡(3건 2억)가 둘 다 비슷하게 가까우면 거래 많은 60㎡ */
const T2 = [[20260101, 30, 3, 16000, 0, 0]].concat(T.slice(1));
check('둘 다 비슷하게 가까움(1억 7,500만): 거래 많은 60㎡', C.bldAreaGuess({ t: T2 }, 'offi', { kind: 'sale', price: 17500 }).area, 60);
check('1건 쪽이 10% 넘게 더 가까움(1억 6,000만): 30㎡', C.bldAreaGuess({ t: T2 }, 'offi', { kind: 'sale', price: 16000 }).area, 30);
/* 빌라 전세(한샘하이빌 12/21) 그대로 */
const HS = { jl: [[20260101, 15.93, 2, 3000], [20260201, 15.93, 3, 3300], [20260301, 47.33, 2, 9000], [20260401, 47.33, 3, 9500]] };
check('빌라 전세 9,400만 → 47.33㎡', C.bldAreaGuess(HS, 'villa', { kind: 'jeonse', price: 9400 }).area, 47.33);
check('빌라 전세 3,200만 → 15.93㎡', C.bldAreaGuess(HS, 'villa', { kind: 'jeonse', price: 3200 }).area, 15.93);

console.log(`check-area-guess-0101: ${ok}/${ok + bad} 통과`);
if (bad) process.exit(1);
