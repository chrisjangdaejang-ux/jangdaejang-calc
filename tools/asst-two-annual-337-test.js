/* engine #174 PR #337 (ChatGPT 재현) 회귀 시험: 한 발화에 본인·배우자 1년 원리금을 같이 말한 경우
   앞뒤 순서·호칭(아내·남편·본인)·한글 금액·두 문장 — 사람마다 따로 넣고, 합산이면 900만·본인만이면 300만.
   월 원리금이 섞인 말은 연 원리금으로 넣지 않음(대조). */
'use strict';
const { resolve } = require('node:path');
const { converse, envOf } = require(resolve(__dirname, 'assistant-eval/run.js'));
const SETUP = ['전세에서 매매로 갈아타고 싶어', '전세보증금은 7억이고 전세대출 잔액은 3억이야. 별도 현금은 1억이야',
  '제 연봉은 6천만 원이고 배우자 연봉은 4천만 원이야', '배우자는 4천만 원 대출이 있어요'];
const BOTH = '합산으로 계산해 줘', SOLO = '본인 소득만으로 계산해 줘';
const C = [
  ['본인 먼저 → 합산', ['제 대출 1년 원리금은 300만 원, 배우자 대출 1년 원리금은 600만 원이에요', BOTH], 900],
  ['배우자 먼저 → 합산', ['배우자 대출 1년 원리금은 600만 원, 제 대출 1년 원리금은 300만 원이에요', BOTH], 900],
  ['아내·본인 → 합산', ['아내 대출 1년 원리금은 600만 원이고 본인 대출 1년 원리금은 300만 원이에요', BOTH], 900],
  ['한글 금액 → 합산', ['제 대출 1년 원리금은 삼백만원이고 남편 대출 1년 원리금은 육백만원이에요', BOTH], 900],
  ['두 문장 → 합산', ['제 대출 1년 원리금은 300만 원이에요. 배우자 대출 1년 원리금은 600만 원이에요', BOTH], 900],
  ['본인 먼저 → 본인만', ['제 대출 1년 원리금은 300만 원, 배우자 대출 1년 원리금은 600만 원이에요', SOLO], 300],
  ['배우자 먼저 → 합산 → 본인만', ['배우자 대출 1년 원리금은 600만 원, 제 대출 1년 원리금은 300만 원이에요', BOTH, SOLO], 300],
  ['합산 먼저 물은 뒤 두 사람 답', [BOTH, '제 대출 1년 원리금은 300만 원, 배우자 대출 1년 원리금은 600만 원이에요'], 900],
];
(async () => {
  let ok = 0, n = 0;
  for (const [id, turns, want] of C) {
    n++; const r = await converse([...SETUP, ...turns], envOf(), null), a = r.text.slice(r.per.at(-1).start);
    const pass = r.routes.at(-1) === 'rent_to_buy' && a.includes('다른 대출 원리금 ' + want + '만 원/년') && /살 수 있어요/.test(a);
    ok += pass; console.log((pass ? 'ok  ' : 'FAIL') + ' ' + id + (pass ? '' : ' [' + r.routes.at(-1) + ']\n  ' + a.slice(0, 220)));
  }
  /* 대조: 한 사람이 '월 원리금'이면 두 사람 연 원리금으로 넣지 않음(본인 25만 원을 연 25만 원으로 오해 금지) */
  n++;
  { const r = await converse([...SETUP, '제 대출 월 원리금은 25만 원, 배우자 대출 1년 원리금은 600만 원이에요', BOTH], envOf(), null), a = r.text.slice(r.per.at(-1).start);
    const pass = !/다른 대출 원리금 625만 원\/년|다른 대출 원리금 25만 원\/년/.test(a);
    ok += pass; console.log((pass ? 'ok  ' : 'FAIL') + ' 대조: 월 원리금 섞임' + (pass ? '' : '\n  ' + a.slice(0, 220))); }
  console.log(`asst-two-annual-337: ${ok}/${n}`);
  process.exitCode = ok === n ? 0 : 1;
})().catch(e => { console.error(e); process.exitCode = 2; });
