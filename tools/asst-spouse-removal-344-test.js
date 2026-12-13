/* engine #248 PR #344 (ChatGPT 재현) 회귀 시험: 배우자 나이를 말한 뒤 '배우자가 없어요'(정정·이혼·사별·다음 발화)로 고치면
   앞 배우자 나이(57세)를 지우고 본인 나이(53세)로 주택연금 나이 기준을 다시 봄 — '배우자가 만 55세 이상이라 맞아요'가 남던 것.
   대조: 처음부터 배우자 없음 / 부부 그대로 / 없다고 한 뒤 다시 배우자 나이를 말하면 다시 반영. */
'use strict';
const { resolve } = require('node:path');
const { converse, envOf } = require(resolve(__dirname, 'assistant-eval/run.js'));
const FIRST = '저는 만 53세고 배우자는 만 57세예요';
const C = [
  ['정정', [FIRST, '아니, 배우자가 없어요. 저는 만 53세예요'], 'no'],
  ['이혼', [FIRST, '저는 이혼해서 지금 배우자가 없어요. 만 53세예요'], 'no'],
  ['사별', [FIRST, '사별해서 현재 배우자는 없어요. 제 나이는 만 53세예요'], 'no'],
  ['다음 발화', [FIRST, '배우자는 없어요', '저는 만 53세예요'], 'no'],
  ['남편 호칭', ['저는 만 53세고 남편은 만 58세예요', '남편은 안 계세요. 저 혼자예요'], 'no'],
  ['처음부터 없음', ['배우자는 없고 저는 만 53세예요'], 'no'],
  ['대조: 부부 그대로', [FIRST], 'yes'],
  ['대조: 없다 한 뒤 재혼 배우자 나이', [FIRST, '배우자는 없어요', '재혼해서 지금 배우자는 만 56세예요'], 'yes'],
];
(async () => {
  let ok = 0;
  for (const [id, turns, want] of C) {
    const r = await converse(['은퇴 후 집을 줄이고 싶어', ...turns], envOf(), null), a = r.text.slice(r.per.at(-1).start);
    const yes = /배우자가 만 55세 이상이라 주택연금 나이 기준은 맞아요/.test(a);
    const pass = want === 'yes' ? yes : !yes && !/배우자 만 5[78]세/.test(a) && /만 53세/.test(a);
    ok += pass; console.log((pass ? 'ok  ' : 'FAIL') + ' ' + id + (pass ? '' : '\n  ' + a.slice(0, 240)));
  }
  console.log(`asst-spouse-removal-344: ${ok}/${C.length}`);
  process.exitCode = ok === C.length ? 0 : 1;
})().catch(e => { console.error(e); process.exitCode = 2; });
