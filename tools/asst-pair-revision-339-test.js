/* engine #174 PR #339 (ChatGPT 재현) 회귀 시험: 합산·본인 결과를 본 뒤 두 사람 1년 원리금을 한꺼번에 고치면
   두 금액 모두 바꿔 다시 계산(전: 본인만 바뀌어 800만 표시 · 배우자부터 말하면 대출 한도 상담으로 이탈).
   본인만↔합산 전환에도 고친 값 유지, 한 사람만 고친 말은 그 사람만. */
'use strict';
const { resolve } = require('node:path');
const { converse, envOf } = require(resolve(__dirname, 'assistant-eval/run.js'));
const SETUP = ['전세에서 매매로 갈아타고 싶어', '전세보증금은 7억이고 전세대출 잔액은 3억이야. 별도 현금은 1억이야',
  '제 연봉은 6천만 원이고 배우자 연봉은 4천만 원이야', '배우자는 4천만 원 대출이 있어요',
  '제 대출 1년 원리금은 300만 원이에요', '합산으로 계산해 줘', '600만 원이요'];
const BOTH = '합산으로 계산해 줘', SOLO = '본인 소득만으로 계산해 줘';
const FIX = '제 대출 1년 원리금은 200만 원, 배우자 대출 1년 원리금은 500만 원이에요';
const C = [
  ['결과 뒤 두 금액 정정', [FIX], 700],
  ['배우자부터 정정', ['아내 대출 1년 원리금은 500만 원, 본인 대출 1년 원리금은 200만 원이에요'], 700],
  ['남편·저는 갚아요', ['남편은 1년에 400만 원 갚고 저는 100만 원 갚아요'], 500],
  ['연 표기·바꿔 줘', ['아내 원리금 연 500만, 제 원리금 연 200만으로 바꿔 줘'], 700],
  ['한글 금액', ['제 대출 1년 원리금은 이백만 원, 배우자 대출 1년 원리금은 오백만 원이에요'], 700],
  ['정정 → 본인만', [FIX, SOLO], 200],
  ['정정 → 본인만 → 합산', [FIX, SOLO, BOTH], 700],
  ['본인만 → 정정', [SOLO, FIX], 200],
  ['본인만 → 정정 → 합산', [SOLO, FIX, BOTH], 700],
  ['대조: 본인만 단독 정정', ['제 대출 1년 원리금은 250만 원으로 고칠게요'], 850],
  ['대조: 배우자만 단독 정정', ['배우자 대출 1년 원리금은 500만 원이에요'], 800],
];
(async () => {
  let ok = 0, n = 0;
  for (const [id, turns, want] of C) {
    n++; const r = await converse([...SETUP, ...turns], envOf(), null), a = r.text.slice(r.per.at(-1).start);
    const pass = r.routes.at(-1) === 'rent_to_buy' && a.includes('다른 대출 원리금 ' + want + '만 원/년');
    ok += pass; console.log((pass ? 'ok  ' : 'FAIL') + ' ' + id + (pass ? '' : ' [' + r.routes.at(-1) + ']\n  ' + a.slice(0, 220)));
  }
  console.log(`asst-pair-revision-339: ${ok}/${n}`);
  process.exitCode = ok === n ? 0 : 1;
})().catch(e => { console.error(e); process.exitCode = 2; });
