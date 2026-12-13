/* engine #174 PR #348 (ChatGPT 재현) 회귀 시험: 본인 대출 잔액을 먼저 말한 뒤 '제 대출은 다 갚았어요'면
   본인 1년 원리금 0원 + 이미 갚은 잔액 경고('기존 대출 … 아직 한도에 넣지 않았어요')도 사라져야 함.
   배우자 완납·원리금만 0원 정정(잔액은 남음)은 종전 의미 그대로. */
'use strict';
const { resolve } = require('node:path');
const { converse, envOf } = require(resolve(__dirname, 'assistant-eval/run.js'));
const SETUP = ['전세에서 매매로 갈아타고 싶어', '전세보증금은 7억이고 전세대출 잔액은 3억이야. 별도 현금은 1억이야',
  '제 연봉은 6천만 원이고 배우자 연봉은 4천만 원이야', '배우자는 4천만 원 대출이 있어요'];
const COMBINE = '합산으로 계산해 줘', SOLO = '본인 소득만으로 계산해 줘';
const FIRST = ['제 신용대출 잔액은 2천만 원이에요', '제 대출은 2천만 원이고 1년 원리금은 300만 원이에요', COMBINE, '600만 원이요'];
const C = [
  ['본인 완납 뒤 본인만', [...FIRST, '제 대출은 다 갚았어요', SOLO], 0, false],
  ['본인 전액 상환 뒤 본인만', [...FIRST, '제 대출은 전액 상환했어요', SOLO], 0, false],
  ['본인 완납 두 번 전환', [...FIRST, '제 대출은 완납했어요', SOLO, COMBINE, SOLO], 0, false],
  ['대조: 배우자만 완납', [...FIRST, '배우자 대출은 다 갚았어요', SOLO], 300, false],
  ['대조: 정상 합산', FIRST, 900, false],
  ['대조: 잔액 있는 0원', [...FIRST, '제 대출 1년 원리금은 0원, 배우자 대출 1년 원리금은 600만 원이에요', SOLO], 0, true],
];
(async () => {
  let ok = 0;
  for (const [id, turns, want, warn] of C) {
    const r = await converse([...SETUP, ...turns], envOf(), null), a = r.text.slice(r.per.at(-1).start);
    const pass = r.routes.at(-1) === 'rent_to_buy' &&
      (want === 0 ? !/다른 대출 원리금 [\d,]+만 원\/년/.test(a) && /최대 집값/.test(a) : a.includes('다른 대출 원리금 ' + want + '만 원/년')) &&
      /기존 대출 2,000만 원은 아직 한도에 넣지 않았어요/.test(a) === warn;
    ok += pass; console.log((pass ? 'ok  ' : 'FAIL') + ' ' + id + (pass ? '' : ' [' + r.routes.at(-1) + ']\n  ' + a.slice(0, 260)));
  }
  console.log(`asst-own-payoff-348: ${ok}/${C.length}`);
  process.exitCode = ok === C.length ? 0 : 1;
})().catch(e => { console.error(e); process.exitCode = 2; });
