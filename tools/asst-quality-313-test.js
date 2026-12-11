/* AI 비서 집중 개선(engine #313, 대표 12/12 06:37 '빠르고 정확하게') — 매 회차 실제 AI 시험(110조합)에서 나온 실제 오류의 회귀.
   ① 부담부증여 양도세 안분(S059 — 빚 2억을 양도가, 취득가 5억 전부로 넣어 '차익 -3억·0원') ② '한 채뿐'·'집은 2채입니다' 를 집 수로 읽음(S016·S041·S005·S100 — '이 집 하나뿐인가요?' 재질문) */
'use strict';
const TL = require('../assets/assistant-tools.js');
const T = require('../tax/tax-engine.js');
const H = require('../assets/assistant-hybrid.js');
let ok = 0, bad = 0;
const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n + (d !== undefined ? ' — ' + JSON.stringify(d).slice(0, 400) : '')); } };
(async () => {
  const EV = { T, today: '2026-12-12', ADJ: { isAdjusted: () => false } };
  /* ① 부담부증여 — 상가 시가 8억·빚 2억·2012년 5억 취득: 양도가 2억, 취득가 5억×2/8 = 1억 2,500만, 차익 7,500만 */
  { const r = await TL.run({ tool: 'transfer_tax', args: { acq: '2012', acqp: 50000, salep: 80000, gift_debt: 20000, hh: 1, kind: 'comm' } }, EV);
    const want = T.cgtNonHouse({ kind: 'comm', acqDate: '2012-12-31', saleDate: '2026-12-12', acqPrice: 1.25e8, salePrice: 2e8, expenses: 0 }).total;
    check('부담부증여 상가: 취득가 안분 1억 2,500만·차익 7,500만', r.ok && r.value.gift_debt && r.value.gift_debt.acq === 12500 && r.value.gift_debt.gain === 7500 && r.value.gain === 7500 && r.value.total_won === want && want > 0, r);
    check('부담부증여 상가: 근거 줄에 안분 식', r.ok && /부담부증여 안분: 양도가액 = 넘기는 빚 2억 원 · 취득가액 = 5억 원 × 2억 원 ÷ 8억 원\(빚 비율 25%\) = 1억 2,500만 원/.test(r.basis[0]), r.basis); }
  { const r = await TL.run({ tool: 'transfer_tax', args: { acq: '2015-03', acqp: 60000, salep: 100000, gift_debt: 40000, hh: 2, rs_months: 0 } }, EV);
    check('부담부증여 주택 2주택: 양도가 4억·취득가 2억 4,000만으로 계산', r.ok && r.value.gift_debt && r.value.gift_debt.acq === 24000 && r.value.gift_debt.sale === 40000, r); }
  { const r = await TL.run({ tool: 'transfer_tax', args: { acq: '2010', acqp: 50000, salep: 150000, gift_debt: 30000, hh: 1, rs_months: 120 } }, EV);
    check('12억 넘는 1세대 1주택 부담부증여 → 금액 안 냄(세무사 확인)', !r.ok && r.why === 'unsure', r); }
  { const r = await TL.run({ tool: 'transfer_tax', args: { acq: '2012', acqp: 50000, salep: 20000, gift_debt: 30000, hh: 1, kind: 'comm' } }, EV);
    check('빚이 시가보다 크면 계산 안 함', !r.ok, r); }
  { const r = await TL.run({ tool: 'transfer_tax', args: { acq: '2012', acqp: 50000, salep: 80000, hh: 1, kind: 'comm' } }, EV);
    check('부담부증여 아님(gift_debt 없음) → 그대로', r.ok && r.value.gain === 30000 && !r.value.gift_debt, r); }
  check('transfer_tax 설명에 부담부증여 사용법(600자 안)', /gift_debt/.test(TL.TOOLS.transfer_tax.d) && ('양도세 — 집예보 계산 도구(공개 자료·법령 규칙). 결과의 value·basis·asOf·assume 만 근거로 써요. ' + TL.TOOLS.transfer_tax.d).length <= 600);
  /* ② 집 수 읽기 */
  const got = u => H.knownGot('양도세는요?', { users: [u] })['집 수'] || '';
  [['네, 저희 부부 명의로는 이 송파 아파트 한 채뿐이고 25년 보유·거주했습니다.', '1채'], ['예, 저희 세대 집은 수성구 아파트 한 채뿐입니더.', '1채'], ['제 집 한채뿐이구요', '1채'],
    ['집은 2채입니다.', '2채'], ['집이 하나뿐이에요', '1채'], ['1세대 1주택이에요', '1채'], ['한 채는 임대 중이에요', ''], ['5억 아파트 1주택 취득세 얼마야?', ''], ['두 채 사면 어때요?', '']]
    .forEach(([u, w]) => check(`집 수 읽기: '${u}' → ${w || '없음'}`, got(u) === w, got(u)));
  check('계산 도구 질문에 1주택 붙임(이미 말한 조건 — 다시 안 묻게)', /1주택/.test(H.addKnown('20억에 팔면 양도세?', '20억에 팔면 양도세?', { users: ['송파 아파트 한 채뿐이고 25년 살았어요'] })));
  console.log(`asst-quality-313(AI 비서 집중 개선 회귀): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
