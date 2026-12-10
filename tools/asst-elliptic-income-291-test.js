/* 본인·배우자 소득을 '아내는 4천'처럼 생략해 말할 때 회귀 시험(engine #174 PR #291 — ChatGPT 수정안 + Claude 교차 검증 변형)
   실행: node tools/asst-elliptic-income-291-test.js   (바깥 호출 없음, 비용 0원)
   ① 생략 표현('아내는 4천'·'저는 6천만 원') → 본인·배우자 소득 비교
   ② 배우자 현금·대출·과거 소득·상여 → 소득 비교로 오인하지 않음
   ③ Claude 교차 검증: '아내는 4천 모았어요'·'4천 대출'·'4천짜리 차'·'4천 빚'·'4천 저축' → 소득 아님 */
'use strict';
const G = require('../assets/guide-core.js');
const R = require('./assistant-eval/run.js');
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('  ✗ ' + m); } else console.log('  ✓ ' + m); };
const pair = s => G.extract(s, R.ctx).incomePair;
(async () => {
  console.log('① 생략 표현');
  for (const s of ['제 연봉은 6천, 아내는 4천이에요', '제 연 소득 6천만 원이고 배우자는 4천만 원이야', '아내는 4천이고 제 연봉은 6천이에요',
    '배우자 연봉은 4천만 원이고 저는 6천만 원이에요', '본인 연봉은 6천만 원, 남편은 4천만 원', '제 연봉 6천, 와이프는 4천', '제 연봉 6천 아내 4천']) {
    const p = pair(s); ok(p && p.own === 6000 && p.spouse === 4000, s);
  }
  console.log('② ③ 소득 아님');
  for (const s of ['제 연봉은 6천만 원이고 배우자 현금은 4천만 원이에요', '제 연봉은 6천만 원이고 배우자 대출 잔액은 4천만 원이에요',
    '제 연봉은 작년 4천만 원, 올해 6천만 원이에요', '제 연봉과 상여는 6천만 원, 배우자는 4천만 원이에요',
    '제 연봉은 6천이고 아내는 4천 모았어요', '제 연봉은 6천, 아내는 4천 대출 있어요', '제 연봉은 6천이고 아내는 4천짜리 차 있어요',
    '제 연봉은 6천이고 아내는 4천 빚이 있어요', '제 연봉은 6천이고 아내는 4천 저축했어요', '저는 6천 있고 아내는 4천 있어요']) {
    ok(!pair(s), s);
  }
  console.log('④ 대화 — 전세→매매 중 생략 표현');
  const r = await R.converse(['전세에서 매매로 갈아타고 싶어', '전세보증금은 7억이고 전세대출 잔액은 3억이야. 별도 현금은 1억이야', '제 연봉은 6천, 아내는 4천이에요'], R.envOf(), null);
  const t = r.text.slice(r.per.at(-1).start);
  ok(/합산/.test(t) && /6,000만 원/.test(t) && /4,000만 원/.test(t) && /1억 원/.test(t) && !/까지 살 수 있어요/.test(t), '본인만·합산 가정 비교');
  console.log(fail ? fail + '개 실패' : '모두 통과');
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 2; });
