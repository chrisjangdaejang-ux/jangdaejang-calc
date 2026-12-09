/* #86 ChatGPT 독립 점검(2026-12-08, calc 78863fe0 기준 37건 중 3건 실패)을 같은 범위로 다시 재는 회귀 시험. 실행: node tools/kcp-audit-37-test.js
   ChatGPT 시험 파일은 저장소에 없어 같은 항목으로 다시 만들었어요(실패했던 3건 + 함께 확인한 경계·가격 함수·잠금).
   ① 프리미엄 리포트 열람 기간 — 2026-12-08(공지일)부터 결제한 새 주문은 결제 즉시 90일(화면·서버·결제창 대조 같은 값), 그 전 결제 완료 기존 주문만 1년 (v95)
   ② extendPrice — 소수·음수·글자 사용일과 잘못된 첫 주 결제액 거절(null)
   ③ refundOf — 잘못된 금액은 0원이 아니라 null, 호출 화면도 null 을 0원으로 보여 주지 않음
   ④ 서버 kcpTermCheck 경계 7건  ⑤ 광고 가격 함수 11건  ⑥ 결제 잠금 그대로 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const P = require('../assets/ad-prices.js');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 500) : ''); } }
const GS = read('tools/agent-backend.gs');

/* ① 리포트 열람 기간 */
{
  const E = require('./gs-harness')({ now: '2026-12-08T14:00:00+09:00' });
  const vd = s => vm.runInContext("viewDaysOf(new Date('" + s + "'))", E.ctx);
  const VD = vm.runInContext('VIEW_DAYS', E.ctx);
  check('① 12/8 14시 새로 승인된 주문 = 90일(ChatGPT 실패 1)', vd('2026-12-08T14:00:00+09:00') === 90);
  check('① 12/14 23:59:59 승인 = 90일(시행일 전이라도 새 주문은 90일)', vd('2026-12-14T23:59:59+09:00') === 90);
  check('① 12/15 0시 승인 = 90일', vd('2026-12-15T00:00:00+09:00') === 90);
  check('① 12/8 0시 정각(공지일 경계) = 90일', vd('2026-12-08T00:00:00+09:00') === 90);
  check('① 12/7 23:59:59 이전 결제 완료 기존 주문 = 1년(권리 보존)', vd('2026-12-07T23:59:59+09:00') === 365);
  check('① 날짜를 못 읽으면 90일(긴 쪽으로 새지 않음)', vm.runInContext("viewDaysOf('') === 90 && viewDaysOf('x') === 90 && viewDaysOf(null) === 90", E.ctx));
  check('① 결제창 대조값(kcpExpect 의 kcpTermCheck VIEW_DAYS) = 90 = 오늘 승인 주문의 열람 일수', VD === 90 && /kcpTermCheck\(\{ days: VIEW_DAYS \}\)/.test(GS) && vd(new Date().toISOString()) === VD);
  /* 오늘(12/8) 승인된 주문을 시트에 넣고 열람 상태를 서버로 확인 */
  const OC = vm.runInContext('OC', E.ctx), OH = vm.runInContext('OH', E.ctx);
  vm.runInContext('orderSheet()', E.ctx);
  const tok = 'd'.repeat(40), id = 'JDJ261208-00000000D1', r = OH.map(() => '');
  Object.assign(r, { [OC['주문번호']]: id, [OC['상품']]: 'single', [OC['단지명']]: '예시아파트', [OC['단지키']]: '["k1"]', [OC['금액']]: 9900, [OC['상태']]: '결제완료',
    [OC['승인시각']]: new E.ctx.Date('2026-12-08T14:00:00+09:00'), [OC['열람토큰']]: E.T.hashOf(tok), [OC['열람횟수']]: 0 });
  E.sheets['주문'].appendRow(r);
  const res = JSON.parse(JSON.stringify(vm.runInContext('payDispatch(' + JSON.stringify({ action: 'openReport', o: id, t: tok }) + ')', E.ctx)));
  check('① 12/8 승인 주문 서버 상태: viewDays 90 · 만료 2027-03-08', res.ok && res.order.viewDays === 90 && res.order.expires === '2027-03-08', res);
  const TERMS = read('terms/index.html'), REFUND = read('refund/index.html');
  check('① 약관 제4조·개정 안내·부칙: 12/8부터 결제분 즉시 90일, 1년은 12/8 전 결제 완료분만', /2026년 12월 8일부터 결제하는 모든 프리미엄 리포트에 결제 즉시 적용/.test(TERMS) && /2026년 12월 8일 전에 이미 결제가 완료된 프리미엄 리포트는 결제일부터 1년/.test(TERMS)
    && /<b>2026년 12월 8일 전에 이미 결제가 완료된 리포트는 예전처럼 결제일부터 1년<\/b>/.test(TERMS) && /2026년 12월 8일부터 결제분은 결제 화면 안내대로 바로 90일/.test(TERMS));
  check('① 약관·환불 정책 어디에도 "12월 15일 전 결제 = 1년" 없음', !/12월 15일 전[^<]{0,20}(결제한 (프리미엄 )?리포트|결제분은 1년)/.test(TERMS + REFUND) && !/시행일 전 결제분은 1년/.test(TERMS) && !/개정 전 약관이 적용됩니다/.test(TERMS));
  check('① 환불 정책: 90일 · 1년은 12/8 전 결제 완료분만', /2026년 12월 8일부터 결제분은 바로 90일, 그 전에 이미 결제가 완료된 주문만 1년/.test(REFUND));
  check('① 결제 화면·상품 안내: 90일', /열람 기간 결제일부터 90일/.test(read('premium/checkout/index.html')) && /열람 기간은 결제일부터 90일<\/b>/.test(read('premium/index.html')));
  check('① 서버 맨 위 요약: v95 + v94 함께 배포 안내', /^\/\*\*\n \* [^\n]*\((v9[6-9]: [^\n]*\/ )?v95: [^\n]*\/ v94: /.test(GS) && /이번 배포\(v93 → v9[56] 한 번에\)/.test(GS.slice(0, 3000)) && /\* v95 변경 요약 한 줄/.test(GS));
}

/* ② extendPrice */
{
  check('② 정상: 시·도 90일 81만 − 첫 주 4.5만 = 76.5만', P.extendPrice(300000, 'm3', 45000) === 765000);
  check('② 정상: 사용 10일(정수)', P.extendPrice(300000, 'm3', 45000, 10) === 765000);
  check('② 소수 사용일 3.5·7.2 거절(ChatGPT 실패 2)', P.extendPrice(300000, 'm3', 45000, 3.5) === null && P.extendPrice(300000, 'm1', 45000, 7.2) === null);
  check('② 음수·글자 사용일 거절', P.extendPrice(300000, 'm3', 45000, -1) === null && P.extendPrice(300000, 'm3', 45000, 'abc') === null);
  check('② 첫 주 결제액이 소수·음수·글자·빈 값이면 거절', [1.5, -100, 'x', null, undefined, ''].every(v => P.extendPrice(300000, 'm3', v) === null));
  check('② 90일 넘거나 7·14일 연장 없음', P.extendPrice(300000, 'y1', 45000) === null && P.extendPrice(300000, 'w2', 45000) === null && P.extendPrice(300000, 'm3', 45000, 90) === null);
  const AD = read('ad/index.html');
  check('② /ad/ 계산 예시: null 이면 0원 대신 안내 문구', /ext == null \? '계산할 수 없어요\(상담 때 안내\)' : man\(ext\)/.test(AD) && !/man\(extendPrice\(/.test(AD));
}

/* ③ refundOf */
{
  check('③ 정상: 78,300원 중 30일 사용 → 78,300 × 60 ÷ 90 = 52,200원(실제 결제금액 일할, 대표 12/9 15:33)', P.refundOf({ paid: 78300, usedDays: 30, days: 90 }) === 52200);
  check('③ 시작 전이면 전액(정가 없이도)', P.refundOf({ paid: 78300, usedDays: 0, days: 90 }) === 78300);
  check('③ 진짜 0원 결제는 0원', P.refundOf({ paid: 0, month: 29000, usedDays: 0, days: 30 }) === 0);
  check('③ 결제 금액 글자·빈 값·없음 → null(ChatGPT 실패 3 — 예전엔 0원)', [{ paid: 'abc' }, { paid: '' }, {}, { paid: null }, { paid: true }].every(x => P.refundOf(Object.assign({ month: 29000, usedDays: 10, days: 90 }, x)) === null));
  check('③ 결제 금액 음수·소수 → null', P.refundOf({ paid: -1000, month: 29000, usedDays: 0, days: 90 }) === null && P.refundOf({ paid: 1000.5, month: 29000, usedDays: 0, days: 90 }) === null);
  check('③ 정가 없이도 계산(정가 공제 없음) · 개정 전 계약 정가(legacyMonth) 글자·음수 → null', P.refundOf({ paid: 78300, usedDays: 10, days: 90 }) === 69600 && P.refundOf({ paid: 78300, legacyMonth: 'x', usedDays: 10, days: 90 }) === null && P.refundOf({ paid: 78300, legacyMonth: -1, usedDays: 10, days: 90 }) === null);
  check('③ 소수 사용일·1년 초과 기간 → null', P.refundOf({ paid: 78300, month: 29000, usedDays: 3.5, days: 90 }) === null && P.refundOf({ paid: 78300, month: 29000, usedDays: 1, days: 400 }) === null);
  check('③ 화면에서 refundOf 결과를 0원으로 바꿔 보여 주는 호출 없음', !/man\(refundOf\(|refundOf\([^)]*\)\s*\|\|\s*0/.test(['ad/index.html', 'ad/plan/index.html', 'agent/index.html', 'assets/ad-plan-core.js'].filter(f => fs.existsSync(path.join(ROOT, f))).map(read).join('\n')));
}

/* ④ 서버 kcpTermCheck 경계 */
{
  const E = require('./gs-harness')({ now: '2026-12-08T14:00:00+09:00' });
  const err = o => { try { E.ctx.kcpTermCheck(o); return ''; } catch (e) { return String(e.message); } };
  check('④ 90일 통과', err({ days: 90 }) === '');
  check('④ 91일 거절', /최대 90일/.test(err({ days: 91 })));
  check('④ 0일·소수 기간 거절', err({ days: 0 }) !== '' && err({ days: 30.5 }) !== '');
  check('④ 소수 사용일 거절', /정수/.test(err({ days: 90, usedDays: 3.5 })));
  check('④ 사용일 ≥ 기간 거절', err({ days: 30, usedDays: 30 }) !== '');
  check('④ 모르는 할인·할인 두 개 거절', /알 수 없는/.test(err({ days: 30, discounts: ['zz'] })) && /한 가지/.test(err({ days: 30, discounts: ['launch', 'first'] })));
  check('④ 주 단위 상품 84일 통과·90일 거절', err({ days: 84, allow: [7, 14, 28, 56, 84] }) === '' && err({ days: 90, allow: [7, 14, 28, 56, 84] }) !== '');
}

/* ⑤ 광고 가격 함수 */
{
  check('⑤ 90일 = 30일 × 3 × 90%', P.periodPrice(300000, 'm3').total === 810000);
  check('⑤ 60일 = 30일 × 2 × 95%', P.periodPrice(300000, 'm2').total === 570000);
  check('⑤ 7일 = 30일 단가 30%', P.periodPrice(300000, 'w1').total === 90000);
  check('⑤ 12주 묶음 = 4주 × 3 × 90%', P.weeksPrice(P.PRICES.home_top, 12) === 4050000);
  check('⑤ 13주(91일) 없음', P.weeksPrice(P.PRICES.home_top, 13) === null);
  check('⑤ 끝나는 날: 12/1 + 90일 = 2027-02-28', P.endDate('2026-12-01', 90) === '2027-02-28');
  check('⑤ 끝나는 날: 91일·소수·없는 날짜는 빈 값', P.endDate('2026-12-01', 91) === '' && P.endDate('2026-12-01', 2.5) === '' && P.endDate('2026-02-30', 7) === '');
  check('⑤ 주문 확인: 소수 사용일 거절(화면)', !P.checkOrder({ days: 90, usedDays: 3.5 }).ok);
  check('⑤ 주문 확인: 같은 할인 두 번 거절', !P.checkOrder({ days: 30, discounts: ['launch', 'launch'] }).ok);
  check('⑤ 부가세 10%', P.withVat(810000) === 891000);
  check('⑤ 0원·1원 판매가 없음', Object.values(P.PRICES).every(p => !p || !p.weeks || Object.values(p.weeks).every(v => v >= 1000)));
}

/* ⑥ 결제 잠금 */
{
  check('⑥ 서버 PAID_OPEN·BILLING_OPEN=false, 화면 PAID_OPEN=false', /const PAID_OPEN = false;/.test(GS) && /const BILLING_OPEN = false;/.test(GS) && /PAID_OPEN: false,/.test(read('assets/config.js')));
  check('⑥ 카드사 심사 모드·정식 판매는 스크립트 속성으로만(코드에서 켜지 않음)', !/setProperty\('KCP_(REVIEW|LIVE)_OPEN'/.test(GS));
}

console.log(`NHN KCP 독립 점검 37건 재시험(열람 90일·extendPrice·refundOf·경계·가격·잠금): ${pass}개 통과, ${fail}개 실패`);
if (fail) process.exit(1);
