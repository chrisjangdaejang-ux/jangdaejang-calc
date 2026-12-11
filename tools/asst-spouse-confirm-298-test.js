/* 배우자 대출 원리금 확인 뒤 합산 결과 바로 계산·결과 뒤 기준 바꾸기 회귀 시험(engine #174 PR #298 — ChatGPT 수정안 + Claude 교차 검증)
   실행: node tools/asst-spouse-confirm-298-test.js   (바깥 호출 없음, 비용 0원)
   ① ChatGPT: 합산 요청 → 원리금 질문 → 답하면 비교가 아니라 합산 결과 바로, '0원'·'다 갚았어요'·'배우자 대출은 없어요' 짧은 답, 본인 원리금은 유지
   ③ Claude: 한글 숫자 금액만 답한 말('육백만원'·'칠억이요') — 전에는 같은 질문을 계속 되물음
   ② Claude: 합산 결과 뒤 '본인 소득만으로' → 메뉴로 빠지지 않고 본인 기준(배우자 원리금 빠짐), 다시 '합산으로' → 두 사람 원리금 한 번씩만 */
'use strict';
const R = require('./assistant-eval/run.js');
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('  ✗ ' + m); } else console.log('  ✓ ' + m); };
const setup = ['전세에서 매매로 갈아타고 싶어', '전세보증금은 7억이고 전세대출 잔액은 3억이야. 별도 현금은 1억이야', '제 연봉은 6천만 원이고 배우자 연봉은 4천만 원이야'];
const own = '제 대출은 2천만 원이고 1년 원리금은 300만 원이에요', bal = '배우자는 4천만 원 대출이 있어요', comb = '합산으로 계산해 줘', solo = '본인 소득만으로 계산해 줘';
const last = async (turns) => { const r = await R.converse([...setup, ...turns], R.envOf(), null); return { route: r.routes.at(-1), t: r.text.slice(r.per.at(-1).start) }; };
(async () => {
  console.log('① 원리금 답 → 합산 결과 바로');
  for (const [id, turns, re, no] of [
    ['600만 원이요', [bal, comb, '600만 원이요'], /9억 6,800만 원/, /본인만 가정한/],
    ['짧은 0원', [bal, comb, '0원'], /10억 4,900만 원/, /아직 한도에 넣지 않았어요/],
    ['다 갚았어요', [bal, comb, '다 갚았어요'], /10억 4,900만 원/, /600만 원\/년/],
    ['배우자 대출은 없어요', [bal, comb, '배우자 대출은 없어요'], /10억 4,900만 원/, /다른 대출 원리금/],
    ['본인 원리금 유지 + 배우자 합산', [own, bal, comb, '600만 원이요'], /원리금 900만 원\/년/, /원리금 1,?200만/],
  ]) { const { route, t } = await last(turns); ok(route === 'rent_to_buy' && re.test(t) && !no.test(t), `${id} (${route})`); }
  console.log('② 결과 뒤 기준 바꾸기');
  { const { route, t } = await last([bal, comb, '600만 원이요', solo]);
    ok(route === 'rent_to_buy' && /본인 연 소득 6,000만 원/.test(t) && !/600만 원\/년/.test(t), `합산 결과 → 본인만 (${route})`); }
  { const { route, t } = await last([own, bal, comb, '600만 원이요', solo, comb]);
    ok(route === 'rent_to_buy' && /부부 합산 연 소득 1억 원/.test(t) && /원리금 900만 원\/년/.test(t), `본인 300 + 배우자 600 → 본인만 → 다시 합산 900만 한 번만 (${route})`); }
  { const { route, t } = await last([own, bal, comb, '600만 원이요', solo]);
    ok(route === 'rent_to_buy' && /원리금 300만 원\/년/.test(t), `본인만이면 본인 원리금 300만만 (${route})`); }
  { const { route, t } = await last([comb, solo]);
    ok(route === 'rent_to_buy' && /본인 연 소득 6,000만 원/.test(t), `배우자 대출 없이 합산 → 본인만 (${route})`); }
  console.log('③ 한글 숫자 금액(구어체)');
  { const G = require('../assets/guide-core.js');
    for (const [t, v] of [['육백만원', 600], ['육백만원이요', 600], ['사천만 원', 4000], ['칠억', 70000], ['삼억오천', 35000], ['1년 원리금은 육백만원', 600], ['월세는 오십만원', 50]]) {
      const got = G.moneys(t).map(x => x.v); ok(got.length === 1 && got[0] === v, `'${t}' → ${v} (${got})`); }
    for (const t of ['이만하면 괜찮아', '사만 원짜리 아니고', '일만 하고 싶어', '그 집 오만하다', '구만 살게요']) {
      const got = G.moneys(t); ok(!got.length, `'${t}' 은 금액 아님 (${got.map(x => x.v)})`); } }
  { const { route, t } = await last(['배우자는 4천만 원 대출이 있어요', comb, '육백만원']);
    ok(route === 'rent_to_buy' && /9억 6,800만 원/.test(t), `원리금 '육백만원' → 합산 9억 6,800만 (${route})`); }
  { const r = await R.converse(['전세에서 매매로 갈아타고 싶어', '칠억이요', '일억 이천만 원'], R.envOf(), null), t = r.text;
    ok(r.routes.at(-1) === 'rent_to_buy' && /보증금 7억 원/.test(t) && /연 소득 1억 2,000만 원/.test(t) && !/집값 7억 원 기준/.test(t), `되묻는 칸에 '칠억이요'·'일억 이천만 원' → 보증금·소득으로 (${r.routes.at(-1)})`); }
  console.log(fail ? `실패 ${fail}건` : '모두 통과');
  process.exit(fail ? 1 : 0);
})();
