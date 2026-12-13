/* engine #174 PR #342 (ChatGPT 재현) 회귀 시험: 두 사람 1년 원리금을 고칠 때 한쪽을 '0원'이라 하면 0원으로 넣음
   (본인 0원·배우자 500만 원 → 합산 500만 원. 0원을 금액 없음으로 보고 앞 값이 남아 1,100만 원이 나오던 것). */
'use strict';
const { resolve } = require('node:path');
const { converse, envOf } = require(resolve(__dirname, 'assistant-eval/run.js'));
const SETUP = ['전세에서 매매로 갈아타고 싶어', '전세보증금은 7억이고 전세대출 잔액은 3억이야. 별도 현금은 1억이야',
  '제 연봉은 6천만 원이고 배우자 연봉은 4천만 원이야', '배우자는 4천만 원 대출이 있어요'];
const BOTH = '합산으로 계산해 줘', SOLO = '본인 소득만으로 계산해 줘';
const FIRST = ['제 대출 1년 원리금은 300만 원이에요', BOTH, '600만 원이요'];
const OWN0 = '제 대출 1년 원리금은 0원, 배우자 대출 1년 원리금은 500만 원이에요';
const SP0 = '아내 대출 1년 원리금은 0원, 본인 대출 1년 원리금은 200만 원이에요';
const C = [
  ['본인 0원', [...FIRST, OWN0], 500],
  ['배우자 0원', [...FIRST, SP0], 200],
  ['둘 다 0원', [...FIRST, '제 대출 1년 원리금은 0원, 배우자 대출 1년 원리금도 0원이에요'], 0],
  ['본인 0원 뒤 본인만', [...FIRST, OWN0, SOLO], 0],
  ['본인 0원 뒤 합산 복귀', [...FIRST, OWN0, SOLO, BOTH], 500],
  ['배우자 0원 뒤 합산 복귀', [...FIRST, SP0, SOLO, BOTH], 200],
  ['남편 호칭·두 문장', [...FIRST, '남편 대출 1년 원리금은 0원이에요. 제 대출 1년 원리금은 150만 원이에요'], 150],
  ['대조: 정액 정정', [...FIRST, '제 대출 1년 원리금은 200만 원, 배우자 대출 1년 원리금은 500만 원이에요'], 700],
];
(async () => {
  let ok = 0;
  for (const [id, turns, want] of C) {
    const r = await converse([...SETUP, ...turns], envOf(), null), a = r.text.slice(r.per.at(-1).start);
    const pass = r.routes.at(-1) === 'rent_to_buy' && (want === 0 ? !/다른 대출 원리금 [\d,]+만 원\/년/.test(a) && /최대 집값/.test(a) : a.includes('다른 대출 원리금 ' + want + '만 원/년'));
    ok += pass; console.log((pass ? 'ok  ' : 'FAIL') + ' ' + id + (pass ? '' : ' [' + r.routes.at(-1) + ']\n  ' + a.slice(0, 220)));
  }
  console.log(`asst-zero-annual-342: ${ok}/${C.length}`);
  process.exitCode = ok === C.length ? 0 : 1;
})().catch(e => { console.error(e); process.exitCode = 2; });
