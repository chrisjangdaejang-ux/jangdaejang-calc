/* 대출 갈아타기 손익(#109 G5) 테스트 — 실행: node tools/refi-test.js
   ① 인지세 구간(인지세법 제3조) ② 중도상환수수료(남은 기간 비례·3년 뒤 없음) ③ 이자 손계산
   ④ 손익·본전 달·기다리기 비교 ⑤ 화면 연결(sw·back·사이트맵·대출 화면 링크)·숫자를 밖으로 보내지 않음 */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const R = require('../assets/refi-core.js');
const rows = [];
const check = (name, got, want) => rows.push({ ok: JSON.stringify(got) === JSON.stringify(want), name, got, want });
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/* ① 인지세 */
check('인지세: 1천만 이하 0', R.stampTax(1e7), 0);
check('인지세: 3천만 2만 · 5천만 4만', [R.stampTax(3e7), R.stampTax(5e7)], [20000, 40000]);
check('인지세: 1억 7만 · 1억+1 15만', [R.stampTax(1e8), R.stampTax(1e8 + 1)], [70000, 150000]);
check('인지세: 10억 15만 · 10억 초과 35만', [R.stampTax(1e9), R.stampTax(1e9 + 1)], [150000, 350000]);
/* ② 중도상환수수료 */
check('수수료: 3억 × 0.6% × 24/36 = 120만', R.prepayFee(3e8, 0.6, 12).fee, 1200000);
check('수수료: 대출 직후 3억 × 1.2% = 360만', R.prepayFee(3e8, 1.2, 0).fee, 3600000);
check('수수료: 36개월 지나면 0·면제 표시', [R.prepayFee(3e8, 1.2, 36).fee, R.prepayFee(3e8, 1.2, 40).free], [0, true]);
check('수수료율 0 → 0', R.prepayFee(3e8, 0, 0).fee, 0);
/* ③ 이자 손계산: 1,200만 원 · 연 6% · 12개월 원리금균등 → 월 1,032,797원, 이자 합 393,566원 */
let S = R.schedule(1.2e7, 6, 12, 'eq');
check('원리금균등 월 납입 1,032,797원', Math.round(S[0].pay), 1032797);
check('원리금균등 이자 합 393,566원', Math.round(S.reduce((a, b) => a + b.interest, 0)), 393566);
check('원리금균등 마지막 잔액 0', Math.round(S[11].bal), 0);
S = R.schedule(1.2e7, 6, 12, 'pr');
check('원금균등 첫 달 이자 6만·원금 100만', [Math.round(S[0].interest), Math.round(S[0].principal)], [60000, 1000000]);
check('원금균등 이자 합 = 6만 × 78/12 = 39만', Math.round(S.reduce((a, b) => a + b.interest, 0)), 390000);
S = R.schedule(1.2e7, 6, 12, 'bl');
check('만기일시 이자 합 72만, 마지막 달 원금 전액', [Math.round(S.reduce((a, b) => a + b.interest, 0)), S[11].principal], [720000, 1.2e7]);
/* ④ 손익 */
const base = { balance: 3e8, curRate: 4.5, newRate: 3.8, months: 300, type: 'eq', feeRate: 0.6, elapsed: 12, horizon: 60 };
let r = R.calc(base);
check('비용 = 수수료 120만 + 인지세 절반 7.5만', [r.fee, r.stamp, r.cost], [1200000, 75000, 1275000]);
check('남는 돈 = 아끼는 이자 − 비용', r.net, r.saved - r.cost);
check('금리 낮으면 이득 판정·본전 달 있음', [r.verdict, r.breakEven > 0 && r.breakEven <= 60], ['gain', true]);
check('첫 달 납입이 줄어듦', r.monthlyDiff > 0, true);
r = R.calc(Object.assign({}, base, { newRate: 4.5 }));
check('같은 금리 → 손해(비용만), 본전 없음', [r.verdict, r.breakEven, r.net], ['loss', null, -1275000]);
r = R.calc(Object.assign({}, base, { newRate: 4.4, horizon: 12, feeRate: 1.4, elapsed: 0 }));
check('작은 금리 차·짧게 보유·높은 수수료 → 손해', r.verdict, 'loss');
check('보유 기간이 길수록 아끼는 이자 큼', R.calc(Object.assign({}, base, { horizon: 120 })).saved > R.calc(base).saved, true);
check('잘못된 입력 → null', [R.calc({ balance: 0, curRate: 4, newRate: 3, months: 12 }), R.calc({ balance: 1e8, curRate: 4, newRate: 3, months: 0 })], [null, null]);
const W = R.waitCompare(base);
check('기다리기: 수수료 끝까지 24개월', W.wait && W.wait.months, 24);
check('기다리기: 아끼는 수수료 = 지금 수수료', W.wait.feeSaved, 1200000);
check('수수료 기간 끝났으면 기다리기 비교 없음', R.waitCompare(Object.assign({}, base, { elapsed: 40 })).wait, null);
const Wb = R.waitCompare(Object.assign({}, base, { horizon: 12 }));
check('기다리기: 보유 1년 < 수수료 남은 24개월 → 기간 안에 못 갈아탐(손익 0)', [Wb.wait.beyond, Wb.wait.net], [true, 0]);
check('대출 받은 지 소수(12.5개월) → 오류 없이 12개월로', R.waitCompare(Object.assign({}, base, { elapsed: 12.5 })).wait.months, 24);
check('수수료: 소수 개월은 버림', R.prepayFee(3e8, 0.6, 12.9).fee, 1200000);
/* 만기일시 손계산: 1억, 5%→4%, 12개월, 수수료 없음, 끝까지 → 이자 차 100만 − 인지세 3.5만 = 96.5만 */
r = R.calc({ balance: 1e8, curRate: 5, newRate: 4, months: 12, type: 'bl', feeRate: 0 });
check('만기일시 1억 5%→4% 1년: 남는 돈 96.5만', r.net, 965000);
/* ⑤ 화면 연결 */
const sw = rd('sw.js'), bk = require('../assets/back.js'), html = rd('loan/refi/index.html');
check('화면·sw 캐시·사이트맵·이름표', [fs.existsSync(path.join(ROOT, 'loan/refi/index.html')), sw.indexOf("'./loan/refi/'") > 0, sw.indexOf("'./assets/refi-core.js?v=1'") > 0, rd('sitemaps/pages.xml').indexOf('/jangdaejang-calc/loan/refi/<') > 0, !!(bk.info ? bk.info('loan/refi/', '').name : 1)], [true, true, true, true, true]);
check('대출 한도 화면에서 바로 가기', /href="refi\/" data-track="loan_to_refi"/.test(rd('loan/index.html')), true);
check('입력 숫자를 서버로 보내지 않음', /fetch\(|XMLHttpRequest|sendBeacon/.test(html + rd('assets/refi-core.js')), false);
check('근거 법령·보도자료 표시', [/금융소비자보호법 제20조/.test(html), /fsc\.go\.kr/.test(html), /인지세법 제3조/.test(html)], [true, true, true]);
check('다른 앱 이름 없음', /토스|핀다|뱅크샐러드|카카오페이|네이버/.test(html), false);

const bad = rows.filter(x => !x.ok);
rows.forEach(x => console.log((x.ok ? 'PASS ' : 'FAIL ') + x.name + (x.ok ? '' : ' | 결과 ' + JSON.stringify(x.got) + ' | 기대 ' + JSON.stringify(x.want))));
console.log(`\n대출 갈아타기 손익 테스트 ${rows.length - bad.length}/${rows.length} 통과`);
process.exit(bad.length ? 1 : 0);
