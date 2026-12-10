/* 전세→매매 상담: 본인·배우자 소득을 한 문장에 함께 말할 때 비교 + 다음 발화 회귀 시험(engine #174 PR #289 — ChatGPT 수정안 + Claude 교차 검증 변형)
   실행: node tools/asst-dual-income-289-test.js   (바깥 호출 없음, 비용 0원 — tools/assistant-eval/run.js 와 같은 대화 경로)
   ① 순서·호칭(배우자·남편·와이프) 상관없이 본인만 / 합산 가정 두 값 비교, 최대 집값 단정 없음
   ② 다음 발화 '합산 가능하대' → 합산 소득으로, '합산 안 된대' → 본인 소득으로 같은 상담 다시 계산
   ③ 소득을 하나로 정정하면 예전 비교를 버림(정정 값이 '본인만'으로 잘못 보이지 않게) */
'use strict';
const R = require('./assistant-eval/run.js');
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('  ✗ ' + m); } else console.log('  ✓ ' + m); };
const last = r => r.text.slice(r.per.at(-1).start);
const S = ['전세에서 매매로 갈아타고 싶어', '전세보증금은 7억이고 전세대출 잔액은 3억이야. 별도 현금은 1억이야'];
const P = '제 연 소득은 6천만 원이고 배우자 연 소득은 4천만 원이야';
(async () => {
  for (const [nm, inc, own, sum] of [['본인 먼저', P, '6,000만', '1억 원'], ['배우자 먼저', '배우자 연 소득은 4천만 원이고 제 연 소득은 6천만 원이야', '6,000만', '1억 원'],
    ['남편', '남편 연봉은 5천만 원이고 제 연봉은 7천만 원이에요', '7,000만', '1억 2,000만'], ['와이프', '제 연봉 6천이고 와이프 연봉 4천이야', '6,000만', '1억 원']]) {
    const r = await R.converse([...S, inc], R.envOf(), null), t = last(r);
    console.log('① ' + nm);
    ok(/합산.{0,24}확인/.test(t) && new RegExp('본인 연 소득 ' + own).test(t) && new RegExp('합산 가정 연 소득 ' + sum).test(t), '본인만·합산 가정 두 값');
    ok(!/까지 살 수 있어요/.test(t), '최대 집값 단정 없음');
  }
  for (const [nm, fu, inc] of [['합산 가능', '합산 가능하대. 합산으로 계산해줘', '1억 원'], ['합쳐서', '둘 다 합쳐서 계산해 줘', '1억 원'], ['합산 불가', '합산은 안 된대', '6,000만 원'], ['본인만', '본인 소득만으로 해줘', '6,000만 원']]) {
    const r = await R.converse([...S, P, fu], R.envOf(), null), t = last(r);
    console.log('② 다음 발화 — ' + nm);
    ok(r.routes.at(-1) === 'rent_to_buy', '같은 전세→매매 상담: ' + r.routes.join('→'));
    ok(new RegExp('연 소득 ' + inc + '으로 다시 계산').test(t) && /까지 살 수 있어요/.test(t), '소득 ' + inc + '으로 다시 계산');
  }
  { const r = await R.converse([...S, P, '소득은 1억으로 계산해줘'], R.envOf(), null), t = last(r);
    console.log('③ 소득 하나로 정정');
    ok(!/본인만 가정/.test(t) && /연 소득 1억 원/.test(t) && /10억 4,900만 원까지 살 수 있어요/.test(t), '예전 비교 없이 1억으로 계산');
  }
  { const r = await R.converse([...S, '연 소득 6천이야'], R.envOf(), null);
    console.log('대조 — 소득 하나');
    ok(/8억 2,700만 원까지 살 수 있어요/.test(last(r)) && !/합산/.test(last(r)), '기존처럼 바로 계산');
  }
  console.log(fail ? `실패 ${fail}` : '모두 통과'); process.exitCode = fail ? 1 : 0;
})();
