/* engine #174 PR #354 (ChatGPT 재현) + Claude 변형: 배우자 대출 '다 갚을 예정'·'다 갚은 건 아님'·'다 갚으면'·'상환 예정'은 완납으로 저장하지 않고
   1년 원리금을 되물음. 실제 완납('다 갚았어요'·'없음'·'없습니다'·'전액 상환했어요')만 0원으로 다시 계산. */
'use strict';
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { converse, envOf } = require(resolve(__dirname, 'assistant-eval/run.js'));
const setup = [
  '전세에서 매매로 갈아타고 싶어',
  '전세보증금은 7억이고 전세대출 잔액은 3억이야. 별도 현금은 1억이야',
  '제 연봉은 6천만 원이고 배우자 연봉은 4천만 원이야',
  '배우자는 4천만 원 대출이 있어요',
  '합산으로 계산해 줘',
];
const cases = [
  ['미래 완납', '배우자 대출은 다 갚을 예정이에요', false],
  ['완납 부정', '배우자 대출은 다 갚은 건 아니에요', false],
  ['완납 가정', '배우자 대출은 다 갚으면 어떻게 돼요?', false],
  ['부정 표현', '배우자 대출은 없어진 게 아니에요', false],
  ['완납 대조', '배우자 대출은 다 갚았어요', true],
  ['전액 상환 대조', '배우자 대출은 전액 상환했어요', true],
  ['짧은 완납 대조', '다 갚았어요', true],
  ['없음', '배우자 대출 없음', true],
  ['없어요', '배우자 대출은 없어요', true],
  ['없습니다', '남편 대출은 없습니다', true],
  ['상환했습니다', '아내 대출은 이미 다 갚았습니다', true],
  ['상환 예정', '배우자 대출은 전액 상환할 예정이에요', false],
  
  ['다 갚아야', '아내 대출은 다 갚아야 하나요?', false],
];
(async () => {
  let passed = 0;
  for (const [id, turn, paid] of cases) {
    const input = [...setup, turn, ...(paid ? [] : ['배우자 대출 1년 원리금은 600만 원이에요'])];
    const r = await converse(input, envOf(), null);
    assert.equal(r.per.length, input.length);
    const correction = r.text.slice(r.per[setup.length].start, r.per[setup.length + 1]?.start).trim();
    const answer = r.text.slice(r.per.at(-1).start).trim();
    const pass = r.routes.at(-1) === 'rent_to_buy' && (paid
      ? answer.includes('10억 4,900만 원') && !answer.includes('600만 원/년')
      : !correction.includes('10억 4,900만 원') &&
        answer.includes('9억 6,800만 원') && answer.includes('600만 원/년'));
    passed += Number(pass);
    console.log((pass ? 'ok  ' : 'FAIL') + ' ' + id + (pass ? '' : '\n  ' + correction.slice(0, 160) + '\n  ' + answer.slice(0, 200)));
  }
  console.log(`asst-payoff-intent-354: ${passed}/${cases.length}`);
  process.exitCode = Number(passed !== cases.length);
})().catch(error => {
  console.error(error);
  process.exitCode = 2;
});
