/* engine #286 남은 것: '학군 좋은 동네' 지역 되묻기 이유가 대출 비율(LTV) 문장이던 것 → 학교 배정·시세 이유.
   대조: 대출·예산 상담(buy_when)은 지역에 따라 대출 비율이 달라지므로 종전 이유 그대로. */
'use strict';
const { resolve } = require('node:path');
const { converse, envOf } = require(resolve(__dirname, 'assistant-eval/run.js'));
const C = [
  ['학군 되묻기 이유', ['학군 좋은 동네 알려줘'], /이걸 여쭤보는 이유: 학교 배정\(학구\)/, /대출 비율\(LTV\)/],
  ['학군 이사 되묻기 이유', ['학군 보고 이사하려면요?'], /이걸 여쭤보는 이유: 학교 배정\(학구\)/, /대출 비율\(LTV\)/],
  ['대조: 지금 사도 돼요', ['지금 사도 돼요?'], /대출 비율\(LTV\)/, /학교 배정/],
];
(async () => {
  let ok = 0;
  for (const [id, turns, want, not] of C) {
    const r = await converse(turns, envOf(), null), a = r.text.slice(r.per.at(-1).start);
    const pass = want.test(a) && !not.test(a);
    ok += pass; console.log((pass ? 'ok  ' : 'FAIL') + ' ' + id + (pass ? '' : ' [' + r.routes.at(-1) + ']\n  ' + a.slice(0, 220)));
  }
  console.log(`asst-why-school-286: ${ok}/${C.length}`);
  process.exitCode = ok === C.length ? 0 : 1;
})().catch(e => { console.error(e); process.exitCode = 2; });
