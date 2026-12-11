/* engine #248 PR #307(ChatGPT 재현) 회귀 — '반년·보름·세 주·6개월·열흘·석 달 뒤 만 55세'처럼 생일까지 남은 기간을 말하면 지금 나이로 읽지 않고 되물음. 실행: node tools/asst-future-span-307-test.js */
const { converse, envOf } = require('./assistant-eval/run.js');
const elig = /만 (\d+)세면 주택연금 나이 조건은 맞아요/;
const askNow = t => /지금은 만 몇 세/.test(t) && !elig.test(t);
const cases = [
  ['반년 후에 만 55세가 돼요', askNow], ['반 년 뒤면 만 55세예요', askNow], ['보름 뒤에 만 55세가 돼요', askNow],
  ['세 주 뒤에 만 55세가 돼요', askNow], ['6개월 후에 만 55세가 돼요', askNow], ['열흘 있으면 만 55세예요', askNow],
  ['석 달 지나면 만 55세가 돼요', askNow], ['일주일 뒤에 만 55세가 돼요', askNow], ['3주 후 만 55세가 돼요', askNow],
  /* 지금 나이와 함께 말하면 지금 나이 그대로 */
  ['지금은 만 54세고 반년 뒤에 만 55세가 돼요', t => /만 54세면/.test(t) && !elig.test(t)],
  /* 기간 말이 있어도 나이와 무관하면 지금 나이로 읽음 */
  ['지금 만 56세인데 반년 뒤에 이사하려고요', t => (elig.exec(t) || [])[1] === '56']
];
(async () => {
  let ok = 0;
  for (const [turn, chk] of cases) {
    const r = await converse(['은퇴 후 집을 줄이고 싶어', turn], envOf(), null);
    const a = r.text.slice(r.per.at(-1).start);
    if (chk(a)) ok++; else console.log('실패:', turn, '→', a.slice(0, 160));
  }
  console.log(`asst-future-span-307: ${ok}/${cases.length}`);
  if (ok !== cases.length) process.exit(1);
})();
