/* 같은 배우자 나이를 지난·지금·다가올 때로 여러 번 말할 때(engine #248 PR #324 ChatGPT 재현 7건 + Claude 새 표현 6건 + 주택연금 직접 질문 3건 + 배우자 없음 3건)
   기대: 지금 배우자 나이 > (지금 말이 없으면) 다가올 나이 > 지난 나이, 배우자 나이를 본인 나이로 읽지 않음, 은퇴 상담에서 메뉴로 빠지지 않음.
   실행: node tools/asst-spouse-age-324-test.js */
'use strict';
const { resolve } = require('node:path');
const { converse, envOf } = require(resolve(__dirname, 'assistant-eval/run.js'));
const AT = require(resolve(__dirname, '../assets/asst-topics.js'));
const premature = /배우자가 만 55세 이상이라.*(?:맞|충족)|나이 조건은 맞아요|나이 기준은 맞아요/;
const follow = [   // [이름, 은퇴 상담 뒤 말들, 본인, 배우자, 나이 기준 충족?]
  ['과거 먼저', ['저는 만 53세예요. 작년에 남편은 만 54세였어요. 지금 남편은 만 55세예요'], 53, 55, true],
  ['현재 먼저', ['저는 만 53세예요. 지금 남편은 만 55세예요. 작년에 남편은 만 54세였어요'], 53, 55, true],
  ['미래 먼저', ['저는 만 53세예요. 내년에 남편은 만 55세가 돼요. 지금 남편은 만 54세예요'], 53, 54, false],
  ['미래 뒤에', ['저는 만 53세예요. 지금 남편은 만 54세예요. 내년에 남편은 만 55세가 돼요'], 53, 54, false],
  ['과거와 현재 한 문장', ['저는 만 53세예요. 작년에는 아내가 만 54세였는데 지금 아내는 만 55세예요'], 53, 55, true],
  ['두 턴 대조', ['저는 만 53세예요', '남편은 지금 만 55세예요'], 53, 55, true],
  ['두 턴 현재 정정', ['저는 만 53세예요. 남편은 만 55세예요', '남편은 현재 만 54세로 정정할게요'], 53, 54, false],
  ['주어 이어짐 지난→지금', ['남편은 작년엔 만 54세였고 지금은 만 55세예요. 저는 만 53세예요'], 53, 55, true],
  ['올해·작년 아내', ['저는 만 52세고요, 아내는 올해 만 56세예요. 작년엔 아내가 만 55세였어요'], 52, 56, true],
  ['주어 이어짐 다음 달→지금', ['저는 만 50세예요. 남편은 다음 달에 만 55세가 되는데 지금은 만 54세예요'], 50, 54, false],
  ['짧은 말투', ['저 만 53세, 남편 지금 만 55세예요. 남편이 작년에 만 54세였어요'], 53, 55, true],
  ['지금 뒤 내년', ['저는 만 53세예요. 남편은 만 54세인데 내년에 만 55세가 돼요'], 53, 54, false],
  ['배우자 먼저 기존', ['저는 만 57세고 남편은 만 54세예요'], 57, 54, true],
];
const direct = [
  ['주택연금 가입 되나요? 저는 만 53세예요. 작년에 남편은 만 54세였어요. 지금 남편은 만 55세예요', 53, 55],
  ['주택연금 가입 되나요? 저는 만 53세예요. 내년에 남편은 만 55세가 돼요. 지금 남편은 만 54세예요', 53, 54],
  ['주택연금 되나요? 남편은 작년엔 만 54세였고 지금은 만 55세예요. 저는 만 53세예요', 53, 55],
];
const nosp = [['남편은 없어요 만 60세예요', 60], ['배우자는 없고 저는 만 60세예요', 60], ['남편이랑 둘이 사는데 저는 만 61세예요', 61]];
(async () => {
  let ok = 0, n = 0;
  const chk = (name, pass, info) => { n++; if (pass) ok++; console.log((pass ? 'ok  ' : 'FAIL ') + name + (pass ? '' : ' → ' + info)); };
  for (const [name, turns, me, sp, q] of follow) {
    const input = ['은퇴 후 집을 줄이고 싶어', ...turns], r = await converse(input, envOf(), null);
    const a = r.text.slice(r.per.at(-1).start).trim();
    chk(name, a.includes('본인 만 ' + me + '세') && a.includes('배우자 만 ' + sp + '세') && premature.test(a) === q, a.slice(0, 160));
  }
  for (const [u, me, sp] of direct) {
    const a = (await converse([u], envOf(), null)).text.trim();
    chk('주택연금 직접: ' + u.slice(14, 40), a.includes('본인 만 ' + me + '세') && a.includes('배우자 만 ' + sp + '세'), a.slice(0, 160));
  }
  for (const [u, me] of nosp) { const s = AT.slotsOf(u, {}); chk('배우자 없음: ' + u, AT.spouseAge(u) === null && s.age === me && !s.sp, JSON.stringify(s)); }
  console.log(`asst-spouse-age-324: ${ok}/${n}`);
  process.exitCode = ok === n ? 0 : 1;
})().catch(e => { console.error(e); process.exitCode = 2; });
