/* engine #440 Claude 몫 — 계산 도구가 계산표(calcView)를 냄: 취득세·양도세(12/22) + 대출·갈아타기·청약 가점·식 계산(수익률·월세 전환·월 상환액) · 계산기 카드(중개보수·전세 등)
   값은 엔진 값 그대로(새로 계산하지 않음) · 결과 + 과정 줄 · 화면 숫자 보존은 tools/answer-contract-test.js
   실행: node tools/calc-view-440-test.js */
'use strict';
const AT = require('../assets/assistant-tools.js'), RT = require('../assets/asst-rule-tools.js'), G = require('../assets/guide-core.js'), L = require('../assets/loan-core.js'), TX = require('../tax/tax-engine.js'), H = require('../assets/assistant-hybrid.js');
let fail = 0, n = 0;
const check = (name, ok, extra) => { n++; if (!ok) { fail++; console.log('✗ ' + name, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } else console.log('✓ ' + name); };
const E = { L, T: TX, ADJ: { isAdjusted: () => false, info: () => null }, today: '2026-12-23' };
const lv = AT.TOOLS.loan_limit.run({ price: 60000, income: 8000, own: 'none' }, E).value;
check('대출: 계산표 결과 = 도구 한도(max) · LTV·DSR·필요 현금·매달 갚을 돈 줄', lv.calcView && lv.calcView.result.value === AT.won(lv.max) && ['담보 비율(LTV 70%)', '소득 기준(DSR)', '한도', '필요한 현금(집값 − 한도)', '매달 갚을 돈(원리금)'].every(l => lv.calcView.rows.some(r => r.label === l)), lv.calcView);
const sw = AT.TOOLS.switch_funds.run({ sale: 100000, tax: 3000, buy: 130000, buy_tax: 3900, loan: 30000, cash: 5000 }, E).value;
check('갈아타기: 손에 남는 돈·필요한 돈·부족(3,308만 원)', sw.calcView && sw.calcView.result.label === '부족' && sw.calcView.result.value === '3,308만 원' && sw.calcView.rows.some(r => r.label === '손에 남는 돈' && r.value === AT.won(sw.net)) && sw.calcView.rows.some(r => r.label === '필요한 돈' && r.value === AT.won(sw.need)), sw.calcView);
const cy = AT.TOOLS.chungyak.run({ nohome_years: 5, deps: 2, acc_years: 8 }, E).value;
check('청약 가점: 항목 3줄(12·15·10점)·합계 37점', cy.calcView && cy.calcView.result.value === '37점' && cy.calcView.rows.map(r => r.value).join() === '12점,15점,10점', cy.calcView);
(async () => {
  const T = RT.make({ G });
  for (const [q, res] of [['월세 1,200만 매매가 72억 수익률', '2%'], ['대출 5억 20년 원리금균등 연 5%', '약 330만 원'], ['전세 13억 5천 보증금 1억 연 4% 월세 전환', '월 약 417만 원']]) {
    const r = await T.run('calc', q);
    check(`식 계산 → 계산표: ${q}`, r.ok && r.value.calcView && r.value.calcView.result.value === res, r.value && r.value.calcView);
  }
  const views = H.calcViewsOf([{ tool: 'loan_limit', r: { ok: true, value: lv, asOf: 'x' } }, { tool: 'loan_limit', r: { ok: true, value: lv, asOf: 'x' } }, { tool: 'acq_tax', r: { ok: false, value: { calcView: { title: 'x', result: { label: 'a', value: '1' } } } } }]);
  check('화면 연결: 같은 계산표는 한 번만 · 실패 결과는 안 붙임', views.length === 1 && views[0].title === '대출 한도 계산');
  console.log(`\n${n - fail}/${n} 통과`);
  process.exit(fail ? 1 : 0);
})();
