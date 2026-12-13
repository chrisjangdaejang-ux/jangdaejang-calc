/* engine #174 PR #347 (ChatGPT 재현) 회귀 시험: 두 사람 1년 원리금 정정에서 '없어요'·'영 원'·'0만 원'도 0으로,
   결과 뒤 '배우자/제 대출은 다 갚았어요'는 대출 한도 상담으로 빠지지 않고 그 사람 원리금만 0으로 다시 계산. */
'use strict';
const { resolve } = require('node:path');
const { converse, envOf } = require(resolve(__dirname, 'assistant-eval/run.js'));
const SETUP = ['전세에서 매매로 갈아타고 싶어', '전세보증금은 7억이고 전세대출 잔액은 3억이야. 별도 현금은 1억이야',
  '제 연봉은 6천만 원이고 배우자 연봉은 4천만 원이야', '배우자는 4천만 원 대출이 있어요'];
const FIRST = ['제 대출 1년 원리금은 300만 원이에요', '합산으로 계산해 줘', '600만 원이요'];
const C = [
  ['본인 없어요', [...FIRST, '제 1년 원리금은 없어요, 배우자 1년 원리금은 500만 원이에요'], 500],
  ['배우자 없어요', [...FIRST, '아내 1년 원리금은 없어요, 본인 1년 원리금은 200만 원이에요'], 200],
  ['배우자 완납', [...FIRST, '배우자 대출은 다 갚았어요'], 300],
  ['본인 완납', [...FIRST, '제 대출은 다 갚았어요'], 600],
  ['남편 전액 상환', [...FIRST, '남편 대출은 전액 상환했어요'], 300],
  ['한글 영 원', [...FIRST, '제 1년 원리금은 영 원, 배우자 1년 원리금은 500만 원이에요'], 500],
  ['0만 원', [...FIRST, '배우자 1년 원리금은 0만 원, 본인 1년 원리금은 200만 원이에요'], 200],
  ['완납 뒤 본인만', [...FIRST, '제 대출은 다 갚았어요', '본인 소득만으로 계산해 줘'], 0],
  ['대조: 정액 정정', [...FIRST, '제 대출 1년 원리금은 200만 원, 배우자 대출 1년 원리금은 500만 원이에요'], 700],
];
(async () => {
  let ok = 0;
  for (const [id, turns, want] of C) {
    const r = await converse([...SETUP, ...turns], envOf(), null), a = r.text.slice(r.per.at(-1).start);
    const pass = r.routes.at(-1) === 'rent_to_buy' && (want === 0 ? !/다른 대출 원리금 [\d,]+만 원\/년/.test(a) && /최대 집값/.test(a) : a.includes('다른 대출 원리금 ' + want + '만 원/년'));
    ok += pass; console.log((pass ? 'ok  ' : 'FAIL') + ' ' + id + (pass ? '' : ' [' + r.routes.at(-1) + ']\n  ' + a.slice(0, 220)));
  }
  console.log(`asst-zero-paraphrase-347: ${ok}/${C.length}`);
  process.exitCode = ok === C.length ? 0 : 1;
})().catch(e => { console.error(e); process.exitCode = 2; });
