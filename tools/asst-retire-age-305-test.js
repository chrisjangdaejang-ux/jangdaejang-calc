/* engine #248 PR #305(ChatGPT 재현 10건) 회귀 — 다가올 나이만 말하면 지금 나이를 되묻고, 본인·배우자 나이를 짧게 말해도 따로 읽음. 실행: node tools/asst-retire-age-305-test.js */
const { converse, envOf } = require('./assistant-eval/run.js');
const elig = /만 (\d+)세면 주택연금 나이 조건은 맞아요/;
const askNow = t => /지금은 만 몇 세/.test(t) && !elig.test(t);
const both = t => /본인 만 54세/.test(t) && /배우자 만 57세/.test(t) && /배우자가 만 55세 이상이라 주택연금 나이 기준은 맞아요/.test(t);
const cases = [
  ['내년에 만 55세가 돼요', askNow], ['다음 달 생일에 만 55세예요', askNow], ['두 달 뒤에 만 55세가 돼요', askNow], ['곧 만 55세가 될 거예요', askNow],
  ['남편은 만 57세고 저는 만 54세예요', both], ['저는 만 54세이고 아내가 만 57세예요', both], ['와이프는 57살이고 저는 54살이에요', both],
  ['지금 제 나이는 만 55세예요', t => (elig.exec(t) || [])[1] === '55'], ['내년에 만 55세가 돼요. 지금은 만 54세예요', t => /만 54세면/.test(t) && !elig.test(t)],
  ['남편이 만 52세고 저는 만 53세예요', t => /두 분 모두 만 55세 전이라 2년 뒤부터/.test(t)]
];
(async () => {
  let ok = 0;
  for (const [turn, chk] of cases) {
    const r = await converse(['은퇴 후 집을 줄이고 싶어', turn], envOf(), null);
    const a = r.text.slice(r.per.at(-1).start);
    if (chk(a)) ok++; else console.log('실패:', turn, '→', a.slice(0, 160));
  }
  /* 지금 나이를 먼저 말한 뒤 다가올 나이 — 지금 나이 유지 */
  const r2 = await converse(['은퇴 후 집을 줄이고 싶어', '지금은 만 54세예요', '내년엔 만 55세가 돼요'], envOf(), null);
  const a2 = r2.text.slice(r2.per.at(-1).start); if (!/만 55세면 주택연금 나이 조건은 맞아요/.test(a2)) ok++; else console.log('실패: 지금 나이 뒤 다가올 나이 →', a2.slice(0, 160));
  console.log(`asst-retire-age-305: ${ok}/${cases.length + 1}`);
  if (ok !== cases.length + 1) process.exit(1);
})();
