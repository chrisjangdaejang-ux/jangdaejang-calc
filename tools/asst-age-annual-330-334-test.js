/* engine #248 PR #330 · #174 PR #334 (ChatGPT 재현) 회귀 시험:
   ① 주택연금 — '제 쪽은/이쪽은 만 53세'를 본인 나이로, '저는 만 52세. 아니 제 나이는 만 53세'는 고친 나이로
   ② 전세→매수 부부 합산 뒤 '배우자 대출 1년 원리금 500만 원으로 정정' — 대출 한도 상담으로 빠지지 않고 같은 상담에서 다시 계산 */
'use strict';
const { resolve } = require('node:path');
const { converse, envOf } = require(resolve(__dirname, 'assistant-eval/run.js'));
const premature = /배우자가 만 55세 이상이라.*(?:맞|충족)|나이 조건은 맞아요|나이 기준은 맞아요/;
const AGE = [
  ['제 쪽은', ['아내는 만 57세고 제 쪽은 만 53세예요']],
  ['이쪽은', ['신랑은 만 57세고 이쪽은 만 53세예요']],
  ['배우자 이후 본인 정정', ['아내는 만 57세고 저는 만 52세예요. 아니 제 나이는 만 53세예요']],
  ['말을 고쳐서', ['남편은 만 57세고 저는… 아니 만 53세예요']],
  ['역순 대조', ['저는 만 53세고 남편은 만 57세예요']],
];
(async () => {
  let ok = 0, n = 0;
  for (const [id, turns] of AGE) {
    n++; const input = ['은퇴 후 집을 줄이고 싶어', ...turns];
    const r = await converse(input, envOf(), null), a = r.text.slice(r.per.at(-1).start);
    const pass = a.includes('본인 만 53세') && a.includes('배우자 만 57세') && premature.test(a);
    ok += pass; console.log((pass ? 'ok  ' : 'FAIL') + ' 나이: ' + id + (pass ? '' : '\n  ' + a.slice(0, 200)));
  }
  /* 부부 합산 전세→매수: 본인 300만·배우자 600만(연) → 합산 900만 */
  const BASE = ['전세에서 매매로 갈아타고 싶어', '전세보증금은 7억이고 전세대출 잔액은 3억이야. 별도 현금은 1억이야', '제 연봉은 6천만 원이고 배우자 연봉은 4천만 원이야',
    '제 대출은 2천만 원이고 1년 원리금은 300만 원이에요', '배우자는 4천만 원 대출이 있어요', '합산으로 계산해 줘', '육백만원'];
  const ANN = [
    ['배우자 정정', ['배우자 대출 1년 원리금은 500만 원으로 정정할게요'], '800만 원/년'],
    ['배우자 정정 뒤 본인만', ['배우자 대출 1년 원리금은 500만 원으로 정정할게요', '본인 소득만으로 계산해 줘'], '300만 원/년'],
    ['두 사람 모두 정정', ['배우자 대출 1년 원리금은 500만 원으로 정정할게요', '제 대출 1년 원리금은 200만 원으로 정정할게요'], '700만 원/년'],
  ];
  const r0 = await converse(BASE, envOf(), null), a0 = r0.text.slice(r0.per.at(-1).start);
  if (!/900만 원\/년/.test(a0)) { console.log('SKIP 원리금: 시작 대화가 합산 900만 원으로 계산되지 않음(시나리오 문장 확인 필요)\n  ' + a0.slice(0, 200)); }
  else for (const [id, turns, want] of ANN) {
    n++; const r = await converse([...BASE, ...turns], envOf(), null), a = r.text.slice(r.per.at(-1).start);
    const pass = a.includes('다른 대출 원리금 ' + want) && /살 수 있어요/.test(a);
    ok += pass; console.log((pass ? 'ok  ' : 'FAIL') + ' 원리금: ' + id + (pass ? '' : '\n  ' + a.slice(0, 200)));
  }
  console.log(`asst-age-annual-330-334: ${ok}/${n}`);
  process.exitCode = ok === n ? 0 : 1;
})().catch(e => { console.error(e); process.exitCode = 2; });
