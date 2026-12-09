/* 광고·지역 제휴 중개사 일할 환불 시험(대표 2026-12-09 15:33 — engine #258, docs/collab/51-refund-prorate.md). 실행: node tools/refund-prorate-test.js
   원칙: 환불액 = 실제 결제금액(VAT 포함·할인 반영) × 남은 이용일수 ÷ 전체 계약일수, 1원 미만 올림, 노출 시작 전 전액, 위약금·정가 공제·할인 회수 없음.
   이용한 날 = 노출 시작일부터 해지 신청일 전날까지(신청일 당일은 남은 날).
   ① 계산 경계(0일·첫날·마지막 날·다 씀·1원 단위·7/14/28/30/56/60/84/90일·할인)  ② 해지 신청일 → 이용한 날
   ③ 개정 전 계약: 개정 전·후 중 큰 금액  ④ 잘못된 값 null  ⑤ 화면·서버 같은 함수(PRICE-CORE 글자 일치)
   ⑥ 화면·약관·환불정책이 같은 문장·예시 금액이 계산과 같음  ⑦ 예전 '정가 기준'·'환불 불가' 문구가 남지 않음 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const P = require('../assets/ad-prices.js');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 300) : ''); } }
const R = (paid, used, days) => P.refundOf({ paid, usedDays: used, days });
/* 독립 기준 계산(BigInt — 소수 오차 없는 올림) */
const ref = (paid, used, days) => used >= days || paid <= 0 ? 0 : Number((BigInt(paid) * BigInt(days - used) + BigInt(days - 1)) / BigInt(days));

/* ① 계산 경계 */
{
  const agent30 = P.withVat(P.PRICES.agent.plans.find(p => p.id === 'basic').month);
  check('① 제휴 기본 30일 정가 29,000원 + VAT = 31,900원', agent30 === 31900, agent30);
  check('① 0일 이용(노출 시작 전) → 전액', R(31900, 0, 30) === 31900 && R(66990, 0, 90) === 66990);
  check('① 첫날 신청(이용 0일) 전액 · 둘째 날 신청(이용 1일) → 31,900 × 29 ÷ 30 = 30,836.7 → 30,837', R(31900, 1, 30) === 30837);
  check('① 10일 쓰고 해지: 31,900 × 20 ÷ 30 = 21,266.7 → 21,267(1원 미만 올림)', R(31900, 10, 30) === 21267);
  check('① 마지막 날 신청(이용 29일) → 31,900 ÷ 30 = 1,063.3 → 1,064', R(31900, 29, 30) === 1064);
  check('① 계약일수를 다 쓰면 0원 · 넘겨도 0원', R(31900, 30, 30) === 0 && R(31900, 31, 30) === 0);
  check('① 창립 기본 90일 66,990원(60,900 + VAT) 30일 이용 → 44,660(ChatGPT PR #66 예시와 같음)', R(66990, 30, 90) === 44660);
  check('① 일반 기본 90일 86,130원(78,300 + VAT) 30일 이용 → 57,420(ChatGPT 예시와 같음)', P.withVat(78300) === 86130 && R(86130, 30, 90) === 57420);
  check('① 90일 기간 할인 86,130원 10일 이용 → 86,130 × 80 ÷ 90 = 76,560 (예전 정가 공제였다면 75,497)', R(86130, 10, 90) === 76560);
  const L1 = P.launchWeeks(P.PRICES.bunyang, 1);
  check('① 분양 단지 광고 1주 창립 50%: 150,000 + VAT = 165,000 · 3일 노출 → 165,000 × 4 ÷ 7 = 94,285.7 → 94,286', L1 === 150000 && P.withVat(L1) === 165000 && R(165000, 3, 7) === 94286);
  const fw = P.withVat(P.firstWeekPrice(P.periodPrice(300000, 'w1').total));
  check('① 첫 광고 첫 주 50% 할인 결제(시·도 결과 아래 카드 7일 90,000 → 45,000 + VAT = 49,500) 2일 노출 → 49,500 × 5 ÷ 7 = 35,357.1 → 35,358', fw === 49500 && R(49500, 2, 7) === 35358, fw);
  const n60 = P.withVat(P.periodPrice(300000, 'm2').total);
  check('① 60일 기간 할인(시·도 결과 아래 카드 570,000 + VAT = 627,000) 15일 노출 → 627,000 × 45 ÷ 60 = 470,250', n60 === 627000 && R(627000, 15, 60) === 470250);
  check('① 1원 단위: 1원 결제 1일 이용(30일) → 1원 · 7원 7일 중 3일 → 4원 · 10원 3일 중 1일 → 6.67 → 7원', R(1, 1, 30) === 1 && R(7, 3, 7) === 4 && R(10, 1, 3) === 7);
  check('① 0원 결제 → 0원', R(0, 0, 30) === 0 && R(0, 5, 30) === 0);
  // 전 조합: 계약일수 × 이용일 × 여러 금액 — 독립 계산과 같고, 반올림보다 같거나 많고, 결제금액을 넘지 않고, 이용일이 늘면 줄어듦
  const amounts = [1, 2, 9, 10, 99, 31900, 35090, 53900, 66990, 86130, 165000, 330000, 627000, 1485000, 4999999];
  let all = 0, bad = [];
  for (const days of [7, 14, 28, 30, 56, 60, 84, 90]) for (const paid of amounts) {
    let prev = Infinity;
    for (let u = 0; u <= days; u++) {
      const v = R(paid, u, days); all++;
      if (v !== ref(paid, u, days) || v < Math.round(paid * (days - u) / days) || v > paid || v > prev || (u === 0 && v !== paid)) bad.push({ paid, u, days, v });
      prev = v;
    }
  }
  check('① 전 조합 ' + all + '건: 독립 계산과 같음·반올림 이상·결제금액 이하·이용일 늘면 감소·0일 전액', !bad.length, bad.slice(0, 3));
}

/* ② 해지 신청일 → 이용한 날 */
{
  const U = P.usedDaysOf;
  check('② 신청일 = 시작일 → 0일(전액)', U('2026-12-16', '2026-12-16', 30) === 0);
  check('② 시작일 전 신청 → 0일', U('2026-12-16', '2026-12-10', 30) === 0);
  check('② 시작 + 10일 신청 → 10일(신청일 당일은 남은 날)', U('2026-12-16', '2026-12-26', 30) === 10);
  check('② 마지막 날(시작 + 29일) 신청 → 29일, 끝난 뒤 → 30일', U('2026-12-16', '2027-01-14', 30) === 29 && U('2026-12-16', '2027-02-01', 30) === 30);
  check('② 마지막 날 = endDate(시작, 30)', P.endDate('2026-12-16', 30) === '2027-01-14');
  check('② 2월·윤년 걸침: 2028-02-20 시작, 2028-03-01 신청 → 10일', U('2028-02-20', '2028-03-01', 90) === 10);
  check('② 잘못된 날짜·기간 → null', U('2026-02-30', '2026-03-01', 30) === null && U('2026-12-01', 'x', 30) === null && U('2026-12-01', '2026-12-02', 0) === null && U('2026-12-01', '2026-12-02', 400) === null);
}

/* ③ 개정 전 계약: 개정 전(30일 정가 공제)·개정 후 중 큰 금액 */
{
  check('③ 정가 결제는 두 방식이 같거나 개정 후가 큼: 31,900원 10일 → 21,267(개정 전 21,267)', P.refundOf({ paid: 31900, usedDays: 10, days: 30, legacyMonth: 31900 }) === 21267);
  check('③ 할인 결제는 개정 후가 큼: 66,990원 30일 → 44,660(개정 전 35,090)', P.refundOf({ paid: 66990, usedDays: 30, days: 90, legacyMonth: 31900 }) === 44660);
  check('③ 1년 계약 348,000원 60일 → 290,795(개정 전 290,000)', P.refundOf({ paid: 348000, usedDays: 60, days: 365, legacyMonth: 29000 }) === 290795);
  check('③ 개정 전 방식이 큰 가상 사례(정가보다 비싸게 낸 경우)는 개정 전 금액', P.refundOf({ paid: 30000, usedDays: 10, days: 30, legacyMonth: 3000 }) === 29000);
}

/* ④ 잘못된 값 */
{
  check('④ 결제 금액 글자·빈 값·음수·소수 → null', ['x', '', null, -1, 1.5, true].every(v => P.refundOf({ paid: v, usedDays: 1, days: 30 }) === null));
  check('④ 이용일 소수·음수·글자 → null', [1.5, -1, 'a'].every(v => P.refundOf({ paid: 31900, usedDays: v, days: 30 }) === null));
  check('④ 계약일수 0·소수·1년 초과 → null', [0, 2.5, 367].every(v => P.refundOf({ paid: 31900, usedDays: 1, days: v }) === null));
}

/* ⑤ 화면·서버 같은 함수 */
{
  const core = s => s.slice(s.indexOf('/* PRICE-CORE:START'), s.indexOf('/* PRICE-CORE:END */'));
  const gs = read('tools/agent-backend.gs');
  check('⑤ 서버 NP_AD 가 화면 assets/ad-prices.js PRICE-CORE 와 글자까지 같음(refundOf·usedDaysOf 포함)', core(gs) === core(read('assets/ad-prices.js')) && /function usedDaysOf/.test(core(gs)));
  const fn = gs.slice(gs.indexOf('function npRefundAmount('), gs.indexOf('function npRefundQuote('));
  check('⑤ 서버 환불 계산은 NP_AD.refundOf 하나(정가·withVat(plan.month) 공제 없음)', /NP_AD\.refundOf\(\{ paid: paid, usedDays: used, days: days \}\)/.test(fn) && !/plan\.month|withVat/.test(fn) && /NP_AD\.usedDaysOf/.test(fn));
  const cancel = gs.slice(gs.indexOf('function npCancel('), gs.indexOf('function npMarkCancelled('));
  check('⑤ 운영자 취소: 확인 금액·시트 환불금액·KCP 취소·부분 취소 메일 모두 같은 c.refund', /Number\(b\.expect\) !== c\.refund/.test(cancel) && /npSet\(x, '환불금액', c\.refund\)/.test(cancel) && /c\.refund\.toLocaleString\('ko-KR'\) \+ '원 부분 취소/.test(cancel));
  check('⑤ 추가 상품 판매 잠금 그대로(NEXT_PRODUCTS_OPEN=false · PAID_OPEN=false)', /const NEXT_PRODUCTS_OPEN = false;/.test(gs) && /const PAID_OPEN = false;/.test(gs));
}

/* ⑥ 문구 일치 */
{
  const AG = read('agent/index.html'), AD = read('ad/index.html'), RF = read('refund/index.html'), TM = read('terms/index.html');
  const F_screen = '부가세를 포함한 실제 결제금액(할인 적용 후) × 남은 이용일수 ÷ 전체 계약일수';
  check('⑥ 계산식 같은 문장: 제휴 안내·광고 안내·환불정책 6-1·6-5', [AG, AD].every(s => s.includes(F_screen + '를 환불해 드려요(1원 미만은 올려서 드려요)') || s.includes(F_screen + '(1원 미만은 올려서 드려요)')) && (RF.match(new RegExp(F_screen.replace(/[()×÷]/g, '.') + '로 환불합니다\\(1원 미만은 올림\\)', 'g')) || []).length === 2);
  check('⑥ 약관 제7조의2 같은 식(부가가치세 포함 실제 결제금액 × 남은 이용일수 ÷ 전체 계약일수, 1원 미만 올림)', /제7조의2 \(광고·중개사 제휴 이용권의 해지와 환불\)/.test(TM) && TM.includes('부가가치세를 포함한 실제 결제금액(할인 적용 후) × 남은 이용일수 ÷ 전체 계약일수를 환불하며, 1원 미만은 올립니다'));
  check('⑥ 남은 일수 기준(해지 신청일 당일 포함) — 화면 2곳·환불정책·약관', [AG, AD].every(s => s.includes('남은 이용일수에는 해지 신청일 당일도 넣어요')) && RF.includes('이용한 날은 노출 시작일부터 해지 신청일 전날까지로 셉니다(해지 신청일 당일은 남은 이용일수에 넣습니다)') && TM.includes('이용한 날은 노출 시작일부터 해지 신청일 전날까지로 셉니다(해지 신청일 당일은 남은 이용일수에 넣습니다)'));
  check('⑥ 노출 시작 전 전액·위약금 없음 — 4곳', [AG, AD, RF, TM].every(s => /위약금/.test(s)) && /입금 후 노출 시작 전 취소: 전액 환불/.test(AG) && /노출 시작 전 취소는 전액 환불/.test(AD) && (RF.match(/노출 시작 전 취소: 실제 결제금액 전액을 환불합니다/g) || []).length === 2 && /노출이 시작되기 전에 해지하면 회사는 실제 결제금액 전액을 환불합니다/.test(TM));
  check('⑥ 환불정책 예시 금액 = 계산(44,660 · 21,267 · 94,286)', RF.includes('66,990 × 60 ÷ 90 = 44,660원') && R(66990, 30, 90) === 44660 && RF.includes('31,900 × 20 ÷ 30 = 21,266.6…원 → 21,267원') && R(31900, 10, 30) === 21267 && RF.includes('165,000 × 4 ÷ 7 = 94,285.7…원 → 94,286원') && R(165000, 3, 7) === 94286);
  check('⑥ 약관 부칙: 개정 전 계약자는 개정 전·후 중 유리한 기준', TM.includes('이 개정 전에 광고·제휴 이용권 계약을 맺은 이용자에게는 개정 전 기준과 개정 후 기준 중 이용자에게 유리한 기준을 적용합니다'));
  check('⑥ 화면에서 환불정책 앵커로 연결(#agent·#ad 존재)', /href="\.\.\/refund\/#agent"/.test(AG) && /href="\.\.\/refund\/#ad"/.test(AD) && /<section id="agent">/.test(RF) && /<section id="ad">/.test(RF));
}

/* ⑦ 예전 문구 없음 */
{
  const all = ['agent/index.html', 'ad/index.html', 'refund/index.html', 'terms/index.html'].map(read).join('\n');
  check('⑦ "30일 정가의 하루 금액"·"할인가로 결제한 경우에도 정가 기준"·"결제 후에는 취소·중도 해지·환불이 되지 않아요"·"원 단위 반올림" 없음', !/30일 정가의 하루 금액|할인가로 결제한 경우에도 정가 기준|결제 후에는 취소·중도 해지·환불이 되지 않아요|원 단위 반올림/.test(all));
}

console.log(`광고·제휴 일할 환불 시험: ${pass}개 통과, ${fail}개 실패`);
if (fail) process.exit(1);
