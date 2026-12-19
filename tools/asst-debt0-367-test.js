/* engine #367 P0(12/19 ChatGPT 03:33 근거 — S14041-P01 '기존 대출 없음'): afford debt_pay=0 · loan_limit debt=0 을 인자 검사가 거절하던 문제.
   부채 두 칸만 0 허용(정수 0~9,999,999), 다른 금액 칸(가격·소득·현금)의 0 거절은 그대로. 실행: node tools/asst-debt0-367-test.js */
'use strict';
const TL = require('../assets/assistant-tools.js');
let fail = 0; const check = (name, ok) => { console.log((ok ? '통과 ' : '실패 ') + name); if (!ok) fail++; };
const ck = (tool, args) => TL.checkCall({ tool, args });
check('afford debt_pay=0 허용', ck('afford', { income: 6000, cash: 15000, debt_pay: 0 }).ok);
check('loan_limit debt=0 허용', ck('loan_limit', { price: 50000, income: 6000, debt: 0 }).ok);
check('afford debt_pay=100 허용', ck('afford', { income: 6000, cash: 15000, debt_pay: 100 }).ok);
check('afford debt_pay 누락 허용', ck('afford', { income: 6000, cash: 15000 }).ok);
check('loan_limit debt=3000 허용', ck('loan_limit', { price: 50000, debt: 3000 }).ok);
[-1, 1.5, '0', 10000000].forEach(v => {
  check(`afford debt_pay=${JSON.stringify(v)} 거절`, !ck('afford', { income: 6000, cash: 15000, debt_pay: v }).ok);
  check(`loan_limit debt=${JSON.stringify(v)} 거절`, !ck('loan_limit', { price: 50000, debt: v }).ok);
});
check('loan_limit price=0 거절', !ck('loan_limit', { price: 0 }).ok);
check('afford income=0 거절', !ck('afford', { income: 0, cash: 15000 }).ok);
check('acq_tax price=0 거절', !ck('acq_tax', { price: 0, houses: 1 }).ok);
console.log(fail ? `\n실패 ${fail}건` : '\n모두 통과');
process.exitCode = fail ? 1 : 0;
