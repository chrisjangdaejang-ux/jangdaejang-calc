'use strict';
/* engine #248 PR #311(ChatGPT 재현): 배우자 나이를 다가올 나이로 말하면 지금 나이로 쓰지 않음 · 시점 말이 껴도 배우자 지금 나이를 놓치지 않음 */
const { resolve } = require('node:path');
const { converse, envOf } = require(resolve(__dirname, 'assistant-eval/run.js'));
const premature = /배우자가 만 55세 이상이라.*(?:맞|충족)|나이 조건은 맞아요|나이 기준은 맞아요/;
const cases = [
  ['배우자 내년', ['저는 만 53세예요. 내년에 남편은 만 55세가 돼요'], false],
  ['배우자 다음 달', ['남편은 다음 달에 만 55세가 돼요. 저는 만 53세예요'], false],
  ['배우자 보름 뒤', ['남편은 보름 뒤에 만 55세가 돼요. 지금 저는 만 53세예요'], false],
  ['배우자 미래 나이 먼저', ['내년에 아내는 만 55세가 돼요. 저는 만 53세예요'], false],
  ['배우자 발화 분리', ['저는 만 53세예요', '내년에 남편은 만 55세가 돼요'], false],
  ['배우자 3개월 후', ['아내가 3개월 후에 만 55세예요. 저는 만 53세예요'], false],
  ['현재 나이 대조', ['저는 만 53세예요. 남편은 지금 만 55세예요'], true],
  ['현재 나이 역순 대조', ['아내는 만 55세이고 저는 만 53세예요'], true],
  ['배우자 이미', ['저는 만 53세예요. 남편은 이미 만 56세예요'], true],
];
(async () => {
  let ok = 0;
  for (const [id, turns, qualifies] of cases) {
    const input = ['은퇴 후 집을 줄이고 싶어', ...turns];
    const r = await converse(input, envOf(), null);
    const a = r.text.slice(r.per.at(-1).start).trim();
    const pass = /만 53세/.test(a) && premature.test(a) === qualifies && (qualifies || /지금 나이|앞으로의 나이/.test(a));
    ok += pass; if (!pass) console.log('FAIL', id, a.slice(0, 200));
  }
  /* 길잡이 주택연금 카드(guide-core pensionRead) 경로도 같은 규칙 */
  const G = [
    ['주택연금 알아보고 싶어요. 저는 만 53세예요. 내년에 남편은 만 55세가 돼요', false],
    ['주택연금 알아보고 싶어요. 남편은 다음 달에 만 55세가 돼요. 저는 만 53세', false],
    ['주택연금 알아보고 싶어요. 저는 만 53세이고 남편은 지금 만 55세예요', true],
  ];
  for (const [q, qualifies] of G) {
    const a = (await converse([q], envOf(), null)).text;
    const pass = /만 53세/.test(a) && /배우자가 만 55세 이상이라 나이 기준은 맞아요/.test(a) === qualifies && (qualifies || /배우자의 지금 나이/.test(a));
    ok += pass; if (!pass) console.log('FAIL guide', q, a.slice(0, 200));
  }
  const total = cases.length + G.length;
  console.log(`asst-spouse-future-311: ${ok}/${total}`);
  process.exitCode = ok === total ? 0 : 1;
})().catch(e => { console.error(e); process.exitCode = 2; });
