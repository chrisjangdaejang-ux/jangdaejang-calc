'use strict';
/* engine #248 PR #299 (ChatGPT 독립 재현) — 마침표·줄바꿈·'오늘부터'로 나뉜 지난·지금 정정.
   청약 공급 유형·은퇴 나이·거주 계획이 정정 직후와 다음 질문 모두 지금 쪽으로 이어지는지 + 소수점·한 문장 회귀 */
const runner = require('./assistant-eval/run.js');
const T = require('../assets/asst-topics.js');
const zone = ['재개발 구역 빌라 매수 전에 뭘 확인해?', '그럼 어디서 확인해?'];
const housing = ['신혼부부 특별공급 조건 알려줘', '무엇부터 확인해?'];
const retire = ['은퇴 후 집을 줄이고 싶어', '다음에 무엇을 확인해?'];
const samples = [
  ['청약 문장 경계', housing, '전에는 신혼부부 특별공급을 알아봤어요. 오늘부터 일반공급으로 준비할래요', /^일반공급/, /^일반공급/, null],
  ['청약 줄바꿈', housing, '이번에는 신혼부부 특별공급으로 준비할래요.\n예전에는 일반공급을 생각했어요', /^신혼부부 특별공급/, /^신혼부부 특별공급/, null],
  ['청약 세미콜론', housing, '지난번에는 일반공급을 알아봤어요; 이번에는 신혼부부 특별공급으로 준비할래요', /^신혼부부 특별공급/, /^신혼부부 특별공급/, null],
  ['청약 느낌표', housing, '예전엔 특공만 봤어요! 이제는 일반공급으로 할래요', /^일반공급/, /^일반공급/, null],
  ['은퇴 문장 경계', retire, '작년에는 만 54세였어요. 올해는 만 55세예요', /만 55세/, /만 55세/, /만 54세면|1년 뒤부터/],
  ['은퇴 줄바꿈', retire, '올해 만 55세예요.\n작년에는 만 54세였어요', /만 55세/, /만 55세/, /만 54세면|1년 뒤부터/],
  ['은퇴 거주 계획', retire, '작년엔 집 팔고 전세로 가려고 했어요. 이제는 이 집에 계속 살래요', /계속|살면서|그대로/, /계속|살면서|그대로/, /집을 팔고 전세로 가면|집 팔고 전세로 갈 때/],
  ['은퇴 거주 반대', retire, '예전엔 계속 살 생각이었어요. 이제는 집 팔고 전세로 갈래요', /전세/, /전세/, null],
  ['정비 검토 유지', zone, '해제 여부 검토 중이래요', /검토|논의|결정 전/, /고시/, /해제됐|착공까지/],
  ['계약만 취소', zone, '매매 계약만 취소됐어요. 정비구역 지정은 그대로예요', /계약.*(별개|따로)/, /고시/, /착공까지|해제되면 재개발 사업이 멈춰요/],
];
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
/* nowText 직접: 소수점·날짜는 문장 경계가 아님, 지난 말만 있으면 그대로 */
const nt = t => T.slotsOf(t, {});
ok(nt('작년에는 만 54세였어요. 올해는 만 55세예요').age === 55, '나이 55');
ok(nt('작년엔 집 팔고 전세로 가려고 했어요. 이제는 이 집에 계속 살래요').toJeonse === 0, '전세 취소');
ok(nt('작년엔 만 54세였어요').age === 54, '지난 말만 — 그대로');
ok(nt('올해 만 55세예요. 집은 2.5억이에요').age === 55, '소수점 문장');
(async () => {
  for (const [id, [first, last], input, nowRule, nextRule, wrong] of samples) {
    const r = await runner.converse([first, input, last], runner.envOf(), null);
    const [, now = '', next = ''] = r.per.map((turn, i) => r.text.slice(turn.start, r.per[i + 1]?.start).trim());
    const body = x => x.replace(/^아까 .{1,30} 얘기는 잠시 두고 — 새로 물어보신 것부터 답할게요\.\s*/, '');
    ok(nowRule.test(body(now)) && nextRule.test(body(next)) && !(wrong && wrong.test(now + next)), id + ' | ' + now.slice(0, 80) + ' | ' + next.slice(0, 80));
  }
  console.log(`asst-temporal-299: ${pass} 통과 · ${fail} 실패`);
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 2; });
