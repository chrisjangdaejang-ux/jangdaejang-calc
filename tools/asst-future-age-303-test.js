'use strict';
/* engine #248 PR #303 (ChatGPT 독립 재현) — 지금 나이와 다가올 나이(내년·다음 달)를 함께 말하면 지금 나이로 주택연금 안내.
   앞에 나온 미래 나이를 지금 나이로 읽던 것(9건 중 6건 실패) + 다가올 나이만 말한 문장·지난 나이 회귀 */
const R = require('./assistant-eval/run.js');
const T = require('../assets/asst-topics.js');
const cases = [
  ['현재 먼저', '지금 만 54세예요. 내년에 만 55세가 돼요', 54],
  ['미래 먼저', '내년에 만 55세가 돼요. 지금은 만 54세예요', 54],
  ['생일 전', '다음 달 생일에 만 55세가 돼요. 현재는 만 54세입니다', 54],
  ['한 문장', '내년에는 만 55세가 되지만 아직 만 54세예요', 54],
  ['쉼표', '내년에 만 55세가 돼요, 올해는 만 54세예요', 54],
  ['줄바꿈', '다음 달이면 만 55세예요\n지금은 만 54세예요', 54],
  ['과거·미래·현재', '작년에는 만 53세였어요. 내년에는 만 55세예요. 올해는 만 54세입니다', 54],
  ['과거·현재 대조', '예전에는 만 54세였지만 올해 생일 지나 만 55세가 됐어요', 55],
  ['현재만 대조', '현재 제 나이는 만 55세입니다', 55],
  ['곧·되는데', '곧 만 60세가 되는데 아직 만 59세예요', 59],
];
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
/* 조건 읽기 직접: 띄어쓰기로 바뀐 줄바꿈, 다가올 나이만(기존 그대로), 나이 뒤 다른 미래 이야기 */
ok(T.slotsOf('다음 달이면 만 55세예요 지금은 만 54세예요', {}).age === 54, 'slots 띄어쓰기 줄바꿈');
{ const s5 = T.slotsOf('내년에 만 55세가 돼요', {}); ok(s5.age === undefined && s5.ageFut === 55, 'slots 다가올 나이만 — 지금 나이로 읽지 않고 다가올 나이로(PR #305 로 바뀜, 지금 나이 되묻기)'); }
ok(T.slotsOf('만 56세예요. 내년엔 은퇴할 거예요', {}).age === 56, 'slots 나이 뒤 미래 이야기');
(async () => {
  for (const [id, input, age] of cases) {
    const r = await R.converse(['은퇴 후 집을 줄이고 싶어', input], R.envOf(), null);
    const a = r.text.slice(r.per.at(-1).start).trim();
    const yes = /만 5\d세면 주택연금 나이 조건은 맞아요/.test(a), wait = new RegExp(`만 ${age}세면 주택연금은 \\d+년 뒤부터`).test(a);
    ok(age >= 55 ? yes && new RegExp(`만 ${age}세면`).test(a) && !/년 뒤부터/.test(a) : wait && !yes, `${id}: ${a.slice(0, 80)}`);
  }
  console.log(`asst-future-age-303: ${pass} 통과 · ${fail} 실패`);
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 2; });
