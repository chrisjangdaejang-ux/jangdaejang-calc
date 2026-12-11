/* 전세→매수 부부 소득 비교 중 배우자 대출 1년 원리금·소득 정정 회귀 시험(engine #174 PR #295 — ChatGPT 수정안 + Claude 교차 검증)
   실행: node tools/asst-spouse-debt-295-test.js   (바깥 호출 없음, 비용 0원)
   ① ChatGPT 12사례: 잔액만이면 합산 값 '확인 필요' → 합산 요청 시 1년 원리금 되묻기 → 원리금 받으면 두 가정 다시 비교(9억 6,800만)
   ② Claude 교차 검증: 되물은 뒤 자연스러운 답('600만 원이요'·'1년 원리금은 600만 원이에요'·'연간 600만 원 갚고 있어요')이 메뉴로 빠지던 것,
      '배우자 대출 원리금은 1년에 600만 원'이 배우자 대출 잔액 600만 원으로 덮어써지던 것, '0원' 답
   ③ Claude 교차 검증: 비교 중 '배우자 연봉은 5천이야'·'제 연봉은 7천으로 고칠게'·'아내 월급은 300만 원'이 전체 소득을 덮어써 비교가 사라지던 것 */
'use strict';
const R = require('./assistant-eval/run.js');
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('  ✗ ' + m); } else console.log('  ✓ ' + m); };
const setup = ['전세에서 매매로 갈아타고 싶어', '전세보증금은 7억이고 전세대출 잔액은 3억이야. 별도 현금은 1억이야', '제 연봉은 6천만 원이고 배우자 연봉은 4천만 원이야'];
const bal = '배우자는 4천만 원 대출이 있어요', comb = '합산으로 계산해 줘', solo = '본인 소득만으로 계산해 줘', ann = '배우자 대출 1년 원리금은 600만 원이야';
const last = async (turns) => { const r = await R.converse([...setup, ...turns], R.envOf(), null); return { route: r.routes.at(-1), t: r.text.slice(r.per.at(-1).start) }; };
const wait = (r, t) => r === 'house_in' && /1년 원리금.*알려 주세요/.test(t) && !/10억 4,900만 원/.test(t);
const combined = (r, t) => r === 'rent_to_buy' && /9억 6,800만 원/.test(t) && /600만 원\/년/.test(t) && !/본인만 가정한/.test(t);
(async () => {
  console.log('① ChatGPT 사례');
  for (const [id, turns, check] of [
    ['잔액만 받은 비교', [bal], (r, t) => r === 'rent_to_buy' && /확인 필요/.test(t) && !/10억 4,900만 원/.test(t)],
    ['합산 요청', [bal, comb], wait],
    ['합산 요청 변형', [bal, '둘 다 넣어 줘'], wait],
    ['아내 대출', ['아내는 4천 대출 있어요', comb], wait],
    ['남편 대출', ['남편은 빚이 4천만 원 있어요', comb], wait],
    ['원리금 답변', [bal, comb, ann], combined],
    ['연간 상환액', [bal, comb, '배우자 대출 연간 상환액은 600만 원이야'], combined],
    ['합산 확정', [bal, comb, ann], (r, t) => r === 'rent_to_buy' && /9억 6,800만 원/.test(t) && /600만 원\/년/.test(t)],
    ['잔액 정정 후 재확인', [bal, ann, '배우자는 5천만 원 대출이 있어요', comb], wait],
    ['본인만', [bal, solo], (r, t) => r === 'rent_to_buy' && /8억 2,700만 원/.test(t) && !/기존 대출 4,000만 원/.test(t)],
    ['대출 언급 없음', [comb], (r, t) => r === 'rent_to_buy' && /10억 4,900만 원/.test(t)],
    ['원리금 확인 뒤 본인만', [bal, ann, solo], (r, t) => r === 'rent_to_buy' && /8억 2,700만 원/.test(t) && !/600만 원\/년/.test(t)],
  ]) { const { route, t } = await last(turns); ok(check(route, t), `${id} (${route})`); }
  console.log('② 원리금 자연스러운 답');
  for (const v of ['600만 원이요', '1년 원리금은 600만 원이에요', '연간 600만 원 갚고 있어요', '배우자 대출 원리금은 1년에 600만 원이야', '와이프 대출 1년 상환액 600만원']) {
    const { route, t } = await last([bal, comb, v]);
    ok(combined(route, t) && !/배우자 대출 600만 원은/.test(t), `'${v}' → 9억 6,800만 합산 결과 (${route})`);
  }
  { const { route, t } = await last([bal, comb, '배우자 대출 1년 원리금은 0원이야']);
    ok(route === 'rent_to_buy' && /10억 4,900만 원/.test(t) && !/아직 한도에 넣지 않았어요/.test(t), `원리금 0원 → 합산 10억 4,900만·미반영 안내 없음 (${route})`); }
  console.log('③ 비교 중 소득 정정');
  for (const [v, re] of [
    ['배우자 연봉은 5천이야', /배우자 연 소득을 5,000만 원으로.*본인만 가정한 최대 집값 8억 2,700만 원.*합산 가정 연 소득 1억 1,000만 원/s],
    ['제 연봉은 7천으로 고칠게', /본인 연 소득을 7,000만 원으로.*8억 8,200만 원.*배우자 연 소득 4,000만 원/s],
    ['아내 월급은 300만 원이야', /3,600만 원\(월 300만 원 × 12개월\).*합산 가정 연 소득 9,600만 원/s],
  ]) { const { route, t } = await last([v]); ok(route === 'rent_to_buy' && re.test(t), `'${v}' → 그 사람 소득만 고쳐 다시 비교 (${route})`); }
  console.log(fail ? fail + '개 실패' : '모두 통과');
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 2; });
