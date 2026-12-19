/* engine #367 F-comm-05(12/19 07:11 실제 AI 시험): '상가 임대차 계약갱신 10년 맞아?'에 rule_info·먼저 보여 주기 카드가 주택임대차보호법(1번·2년) — 상가는 상가건물 임대차보호법(전체 10년).
   실행: node tools/asst-comm-lease-367-test.js */
'use strict';
const G = require('../assets/guide-core.js');
let fail = 0; const check = (name, ok) => { console.log((ok ? '통과 ' : '실패 ') + name); if (!ok) fail++; };
const card = q => G.infoAnswer(q, { tool: true });
const houseLaw = c => !!c && /주택임대차보호법/.test(JSON.stringify([c.head, c.nums, c.ex]));
['상가 임대차 계약갱신 10년 맞아?', '가게 계약갱신요구 언제까지 해야 돼요?', '점포 묵시적 갱신되면 몇 년 연장돼요?', '사무실 임대차 기간 끝나면 나가라고 하면 나가야 해?', '상가 계약 갱신 때 월세 얼마까지 올릴 수 있어?'].forEach(q => {
  const c = card(q); check(`상가: "${q}" → 주택임대차보호법 카드 아님`, !houseLaw(c));
  check(`상가: "${q}" → 상가 카드(상가건물 임대차보호법)`, !!c && /상가건물 임대차보호법/.test(JSON.stringify(c.nums)));
});
const c10 = card('상가 임대차 계약갱신 10년 맞아?');
check('상가 갱신 카드: 10년·6개월~1개월 전·5%·묵시 1년', c10 && /10년/.test(c10.head) && /6개월 전부터 1개월 전/.test(JSON.stringify(c10.nums)) && /5%/.test(JSON.stringify(c10.nums)) && /1년 연장/.test(JSON.stringify(c10.nums)));
/* 주택 대조군 — 그대로 주택 카드 */
['전세 계약갱신요구 언제까지 해야 해?', '월세 계약갱신 하면 얼마까지 올려?', '상가 근처 원룸 전세 계약갱신 언제?', '오피스텔 월세 묵시적 갱신 뒤 나가려면?'].forEach(q => {
  const c = card(q); check(`주택: "${q}" → 주택 카드 유지(상가 카드 아님)`, !!c && c.id !== 'kb_comm_renew');
});
console.log(fail ? `\n실패 ${fail}건` : '\n모두 통과'); process.exitCode = fail ? 1 : 0;
