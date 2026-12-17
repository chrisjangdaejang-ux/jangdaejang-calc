/* 12/16 03:08 실제 AI 시험(49611138560): calc_card 식 계산이 막혀 숫자 틀림 — ① 앞 비서 답 숫자(취득세 612만·중개보수 149만·세율 4.6%)를 쓴 식이 '지어낸 값'으로 ask_user 38번 ② 식만 넣은 'A - B'가 범위로 보여 nomatch
   계산기만 앞 비서 답(최근 3개) 숫자를 인정, 다른 규칙 도구는 그대로. 띄어 쓴 'A - B'는 빼기, 붙여 쓴 '2억-3억'은 범위일 수 있어 그대로 */
const path = require('path'); const H = require(path.join(__dirname, '../assets/assistant-hybrid.js')), RT = require(path.join(__dirname, '../assets/asst-rule-tools.js')), G = require(path.join(__dirname, '../assets/guide-core.js'));
let pass = 0, fail = 0; const check = (n, c, i) => { if (c) pass++; else { fail++; console.log('  실패: ' + n, JSON.stringify(i || '')); } };
const user = ['상주시 농지 1억 8천에 현금 1억 5천, 대출 2천이면 얼마나 모자라요?'], bot = ['취득세 등 612만 원, 중개보수 상한 149만 원이에요.'];
const g1 = H.groundArgs('calc_card', { q: '18000+612+149−15000+2000' }, user, [], { bot });
check('앞 비서 답 숫자로 한 식 통과', g1 && !g1.miss.length, g1);
const g2 = H.groundArgs('calc_card', { q: '18000+700+149−15000' }, user, [], { bot });
check('어디에도 없는 700 은 막음', g2 && g2.miss.indexOf('q') >= 0, g2);
const g3 = H.groundArgs('rule_info', { q: '취득세 612만 원 기준' }, user, [], { bot });
check('다른 규칙 도구는 비서 답 숫자 인정 안 함(그대로)', g3 && g3.miss.indexOf('q') >= 0, g3);
const g4 = H.groundArgs('calc_card', { q: '1억 2천만 원 × 4.6%' }, ['상가 1억 2천에 사면 취득세?'], [], { bot: ['상가 취득세 등은 4.6%예요.'] });
check('비서가 말한 세율 4.6% 로 한 식 통과', g4 && !g4.miss.length, g4);
const h = q => (r => r && r.value ? r.value.head : null)(RT.mathCard(q, G));
check("'7억 - 7억' = 0원", /= 0원$/.test(h('7억 - 7억') || ''), h('7억 - 7억'));
check("'18000 - 15000' = 3,000", /= 3,000$/.test(h('18000 - 15000') || ''), h('18000 - 15000'));
check("붙여 쓴 '2억-3억'(범위)은 계산 안 함", h('2억-3억') === null, h('2억-3억'));
check("'18000+612+149−15000+2000' = 5,761", /= 5,761$/.test(h('18000+612+149−15000+2000') || ''));
/* 12/17 08:01 실제 AI 시험(49926928950): 만 원 아래 금액·면적 × 단가 */
check("'316만 5,120원 × (1 - 10.5%) × (1 - 20%)' = 226만 6,226원(5,120 따로 읽던 것)", /316만 5,120원 .* = 약 226만 6,226원$/.test(h('316만 5,120원 × (1 - 10.5%) × (1 - 20%)') || ''), h('316만 5,120원 × (1 - 10.5%) × (1 - 20%)'));
check("'283만 3천 원 × (1 - 20%)' = 226만 6,400원(3천 원을 3천만 원으로 읽던 것)", /= 약 226만 6,400원$/.test(h('283만 3천 원 × (1 - 20%)') || ''), h('283만 3천 원 × (1 - 20%)'));
check("'251.2㎡ × ㎡당 월 1만 2,600원' = 316만 5,120원(nomatch 이던 것)", /= 약 316만 5,120원$/.test(h('251.2㎡ × ㎡당 월 1만 2,600원') || ''), h('251.2㎡ × ㎡당 월 1만 2,600원'));
check("'3억 5천 원 − 1억 계산'의 3억 5천은 그대로 3억 5천만", /= 약 2억 5,000만 원$/.test(h('3억 5천 원 − 1억 계산') || ''), h('3억 5천 원 − 1억 계산'));
check("'5억 3,200만 원 + 350만 원' 그대로", /= 약 5억 3,550만 원$/.test(h('5억 3,200만 원 + 350만 원') || ''), h('5억 3,200만 원 + 350만 원'));
console.log(`asst-calc-card-arith: ${pass} 통과 · ${fail} 실패`); if (fail) process.exitCode = 1;
