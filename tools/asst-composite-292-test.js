/* 전세→매수 복합 자금(보증금·전세대출·현금·두 소득) 회귀 시험(engine #174 PR #292 — ChatGPT 수정안 + Claude 교차 검증)
   실행: node tools/asst-composite-292-test.js   (바깥 호출 없음, 비용 0원)
   ① 한 문장 복합 자금 + 매수 의도 → 전세→매수 유지, 쓸 돈 5억·본인만/합산 비교
   ② 본인 소득 뒤 배우자 소득을 다음 발화로 → 같은 상담에서 비교
   ③ Claude 교차 검증: '배우자는 4천만 원 대출이 있어요' → 집값 4천만 원 대출 한도로 빠지지 않고 기존 대출로(전세→매수 유지)
   ④ Claude 교차 검증: 같은 자금 + '주담대 한도만' → 대출 한도 상담, 연 소득은 배우자 4천이 아니라 본인 6천 + 합산 조건 안내 */
'use strict';
const R = require('./assistant-eval/run.js');
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('  ✗ ' + m); } else console.log('  ✓ ' + m); };
const rent = '전세보증금은 7억이고 전세대출 잔액은 3억이야. 별도 현금은 1억이야';
const pair = '제 연봉은 6천만 원이고 배우자 연봉은 4천만 원이야';
const setup = ['전세에서 매매로 갈아타고 싶어', rent];
const last = async (input) => { const r = await R.converse(input, R.envOf(), null); return { route: r.routes.at(-1), t: r.text.slice(r.per.at(-1).start) }; };
const compared = t => /합산/.test(t) && /6,000만 원/.test(t) && /4,000만 원/.test(t) && /5억 원/.test(t);
(async () => {
  console.log('① ② 비교');
  for (const [id, input] of [
    ['복합-대표', ['전세 7억 살고 전세대출 3억, 현금 1억, 제 연봉 6천 배우자 연봉 4천인데 매매로 갈아타려면 얼마까지 가능해?']],
    ['복합-매수', [rent + ' ' + pair + ' 매수로 갈아타면 얼마까지 가능해?']],
    ['복합-전환', [rent + ' ' + pair + ' 전세에서 매매로 갈아타고 싶어']],
    ['복합-구입', [rent + ' ' + pair + ' 집을 사려는데 예산을 봐줘']],
    ['복합-역순', [rent + ' 배우자 연봉 4천만 원, 제 연봉 6천만 원인데 매매로 옮기고 싶어']],
    ['분리-아내', [...setup, '제 연봉은 6천이에요', '아내는 4천이에요']],
    ['분리-명시', [...setup, '제 연봉은 6천이에요', '배우자 연봉은 4천이에요']],
    ['분리-남편', [...setup, '제 연봉은 6천이에요', '남편은 4천만 원이에요']],
    ['대조-한문장', [...setup, pair]],
  ]) { const { route, t } = await last(input); ok(route === 'rent_to_buy' && compared(t), `${id} (${route})`); }
  console.log('③ 배우자 대출');
  for (const s of ['배우자는 4천만 원 대출이 있어요', '아내는 4천 대출 있어요', '남편은 빚이 4천만 원 있어요']) {
    const { route, t } = await last([...setup, '제 연봉은 6천이에요', s]);
    ok(route === 'rent_to_buy' && /기존 대출 4,000만 원/.test(t) && /8억 2,700만 원/.test(t) && !/4,000만 원 집이면/.test(t), `${s} → 전세→매수 유지·기존 대출 (${route})`);
  }
  console.log('④ 한도만');
  { const { route, t } = await last([rent + ' ' + pair + ' 주담대 한도만 알려줘']);
    ok(/loan/.test(route) && /연 소득: 6,000만 원/.test(t) && /배우자 4,000만 원/.test(t), `주담대 한도만 → 본인 소득 6천 + 배우자 안내 (${route})`); }
  { const { route, t } = await last(['연봉 6천인데 주담대 한도 알려줘']);
    ok(/loan/.test(route) && /6,000만 원/.test(t) && !/배우자/.test(t), `한 사람 소득은 그대로 (${route})`); }
  console.log(fail ? fail + '개 실패' : '모두 통과');
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 2; });
