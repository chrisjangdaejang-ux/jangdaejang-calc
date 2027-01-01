/* 매물 가격 확인 — 면적 없는 오피스텔·빌라 글의 면적 짐작(bldAreaGuess·bldEval) 회귀. 실행: node tools/check-area-guess-0101-test.js
   1/1 화면 실사용 시험(check-kinds-sweep 씨앗 2027-01-01): '범어동 오피스텔 범어 더 리브스퀘어 7층 20,700만원'
   → 2년 전 직거래 1건(38.67㎡ 2억 1,000만)에 맞춰 38.67㎡로 보고 '최근 거래보다 약 42% 높은 편'(52.17㎡ 무리는 8건·가운데값 약 1억 9,350만).
   첫 고침(거래 많은 무리로)은 다른 건물에서 판정을 뒤집어 HOLD(ChatGPT #1022 반례 4건: 대치 클래시아·파밀리에 펄시티·현대판테온I·청솔펠리체).
   지금 고침: 고르는 규칙은 main 그대로(가격이 가장 가까운 무리). 다만 그보다 가격 차이가 10% 안쪽으로만 더 먼 무리가 있으면 '애매함'(amb)
   → bldEval 은 판정하지 않고 need(후보 면적)만 돌려주고, 화면은 면적 고르기 단추·AI 는 면적을 먼저 물어요. 면적을 넣으면 결과는 예전과 같음.
   거래 줄은 공개 자료(jangdaejang-data gh-pages 53d0f0c) 그대로 옮김 — 오피스텔 t = [계약일, 전용, 층, 금액, 신고가 1, 직거래 1], 빌라 tr = [계약일, 금액, 전용, …, 층]. 지번 없음.
   반례 4건은 ChatGPT 방식 그대로: 그 계약일 이후 거래를 지우고 그 거래를 매물로 봄. */
'use strict';
const C = require('../assets/check-core.js');
let ok = 0, bad = 0;
const check = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) ok++; else { bad++; console.log('✗', name, '\n   받음', g, '\n   기대', w); } };
const pct = (price, B) => B && B.r && B.r.base ? Math.round((price / B.r.base - 1) * 1000) / 10 : null;

/* ① 원 사례 */
const LIV = { d: '범어동', n: '범어 더 리브스퀘어', by: 2020, a: 52.2, t: [[20261127, 49.74, 7, 15000, 0, 1], [20260403, 52.17, 11, 19700, 0, 0], [20260205, 52.17, 8, 19800, 0, 0], [20251102, 52.17, 7, 16000, 0, 0], [20250526, 52.17, 6, 13370, 0, 1], [20250417, 52.17, 12, 19000, 0, 0], [20250120, 38.67, 15, 21000, 1, 1], [20240423, 52.17, 11, 20000, 0, 1], [20240215, 52.17, 14, 19800, 0, 1]] };
const LO = { u: LIV, doc: { units: [LIV] }, isO: true, vto: '202612', price: 20700, kind: 'sale', floor: 7 };
const g = C.bldAreaGuess(LIV, 'offi', { kind: 'sale', price: 20700 });
check('리브스퀘어: 38.67·52.17㎡ 둘 다 후보(애매함)', g && g.amb, [38.67, 52.17]);
const BE = C.bldEval(LO);
check('리브스퀘어: 면적 없이 한 가지 판정 안 함(전엔 +42%)', [BE.need, BE.r, BE.area], [[38.67, 52.17], null, 0]);
check('리브스퀘어: 52.17㎡를 고르면 약 +5%', pct(20700, C.bldEval(Object.assign({}, LO, { area: 52.17 }))), 5.1);

/* ② ChatGPT #1022 반례 4건 — 전엔 없던 판정 뒤집힘이 생겼던 곳: 지금은 한 가지로 판정하지 않고, 후보 면적 안에 실제 면적(±10%)이 있음.
   (건물 줄은 시험에 필요한 거래만 — 계약일 이전 거래 전부) */
const CASES = require('./check-area-guess-0101-cases.json');
for (const c of CASES) {
  const u = c.u, o = { u, doc: c.isO ? { units: [u] } : { b: [u] }, isO: c.isO, vto: c.vto, kind: 'sale', price: c.price, floor: c.floor };
  const B = C.bldEval(o);
  check(`${c.nm}: 한 가지 판정 안 함`, [B.r, Array.isArray(B.need)], [null, true]);
  check(`${c.nm}: 후보에 실제 전용 ${c.real}㎡ 있음`, !!(B.need || []).find(a => Math.abs(a / c.real - 1) <= 0.1), true);
  check(`${c.nm}: 실제 면적을 넣으면 예전과 같은 값`, pct(c.price, C.bldEval(Object.assign({}, o, { area: c.real }))), c.pctReal);
}

/* ③ 뚜렷한 경우는 예전처럼 짐작(애매함 아님) */
const T = [[20260101, 30, 3, 10000, 0, 0], [20260201, 60, 3, 20000, 0, 0], [20260301, 60, 4, 20400, 0, 0], [20260401, 60, 5, 19600, 0, 0]];
const g1 = C.bldAreaGuess({ t: T }, 'offi', { kind: 'sale', price: 10000 }), g2 = C.bldAreaGuess({ t: T }, 'offi', { kind: 'sale', price: 20000 });
check('뚜렷함: 1억 → 30㎡·애매함 아님', [g1.area, g1.amb], [30, undefined]);
check('뚜렷함: 2억 → 60㎡·애매함 아님', [g2.area, g2.amb], [60, undefined]);
const T2 = [[20260101, 30, 3, 16000, 0, 0]].concat(T.slice(1));
check('경계: 1억 7,500만(둘 다 비슷) → 애매함', C.bldAreaGuess({ t: T2 }, 'offi', { kind: 'sale', price: 17500 }).amb, [30, 60]);
check('경계: 1억 6,000만(30㎡ 쪽이 10% 넘게 가까움) → 30㎡·애매함 아님', (x => [x.area, x.amb])(C.bldAreaGuess({ t: T2 }, 'offi', { kind: 'sale', price: 16000 })), [30, undefined]);
/* 고르는 규칙은 main 그대로 — 애매하지 않으면 area 는 가장 가까운 무리 */
check('애매해도 가장 가까운 무리(area)는 그대로', C.bldAreaGuess({ t: T2 }, 'offi', { kind: 'sale', price: 17500 }).area, 30);
/* 빌라 전세(한샘하이빌 12/21) 그대로 */
const HS = { jl: [[20260101, 15.93, 2, 3000], [20260201, 15.93, 3, 3300], [20260301, 47.33, 2, 9000], [20260401, 47.33, 3, 9500]] };
check('빌라 전세 9,400만 → 47.33㎡', (x => [x.area, x.amb])(C.bldAreaGuess(HS, 'villa', { kind: 'jeonse', price: 9400 })), [47.33, undefined]);
check('빌라 전세 3,200만 → 15.93㎡', (x => [x.area, x.amb])(C.bldAreaGuess(HS, 'villa', { kind: 'jeonse', price: 3200 })), [15.93, undefined]);
/* 면적을 넣으면 짐작·애매함 없음 */
check('면적을 넣으면 need 없음', C.bldEval(Object.assign({}, LO, { area: 38.67 })).need, undefined);

/* ④ 화면·AI 가 need 를 받아 처리(코드 확인) */
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'check', 'index.html'), 'utf8'), ai = fs.readFileSync(path.join(__dirname, '..', 'assets', 'asst-tool-check.js'), 'utf8');
check('화면: BE.need 면 면적 고르기 단추(#ambBox button[data-area])', /if \(BE\.need\)/.test(html) && /id="ambBox"/.test(html) && /data-area=/.test(html), true);
check('AI: B.need 면 면적을 먼저 물음(need area)', /if \(B\.need\) return \{ ok: false, why: 'need', need: \['area'\]/.test(ai), true);

console.log(`check-area-guess-0101: ${ok}/${ok + bad} 통과`);
if (bad) process.exit(1);
