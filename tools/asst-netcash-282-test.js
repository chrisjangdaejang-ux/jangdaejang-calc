/* 전세→매매 상담: 전세대출 잔액 정정·쓸 돈 0원 설명 회귀 시험(engine #174 PR #282 — ChatGPT 독립 시험 4건 + Claude 교차 검증 변형)
   실행: node tools/asst-netcash-282-test.js   (바깥 호출 없음, 비용 0원 — tools/assistant-eval/run.js 와 같은 대화 경로)
   ① 전세대출 잔액만 정정 → 같은 전세→매매 상담 유지, 쓸 돈 = 보증금 − 새 잔액 + 모은 돈
   ② 보증금 = 전세대출 잔액·모은 돈 없음 → '대출 한도가 나오지 않아요'만이 아니라 쓸 돈 0원과 계산식
   ③ 대조: 정정 문장에 '한도'를 분명히 물으면 지금 상담에 묶지 않음(새 질문으로) */
'use strict';
const R = require('./assistant-eval/run.js');
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('  ✗ ' + m); } else console.log('  ✓ ' + m); };
const last = r => r.text.slice(r.per.at(-1).start);
const S = '전세에서 매매로 갈아타고 싶어', I = '연 소득 1억이야';
(async () => {
  for (const [nm, fix] of [['정정할게', '정정할게. 전세대출 잔액은 4억이야'], ['아니', '아 잘못 말했어, 전세대출 잔액 4억이야'], ['사실', '사실 전세대출은 4억 남았어']]) {
    const r = await R.converse([S, '전세보증금은 7억이고 그중 전세대출 잔액은 3억 5천이야. 별도 현금은 1억이야', fix, I], R.envOf(), null);
    const t = last(r);
    console.log('① 잔액 정정 — ' + nm);
    ok(r.routes.every(x => x === 'rent_to_buy'), '네 발화 모두 전세→매매 상담: ' + r.routes.join('→'));
    ok(/쓸 수 있는 돈 4억 원/.test(t) && /전세대출 4억 원/.test(t), '쓸 돈 4억(7억 − 4억 + 1억)');
    ok(!/3억 5,000만/.test(t), '옛 잔액 3억 5천이 남지 않음');
  }
  { const r = await R.converse([S, '전세보증금은 7억이고 전세대출 잔액은 7억이야. 별도 현금은 없어', I], R.envOf(), null);
    const t = last(r);
    console.log('② 쓸 돈 0원');
    ok(/쓸 돈이 0원/.test(t) && /보증금 7억 원 − 전세대출 7억 원 \+ 모은 돈 0원/.test(t), '0원과 계산식을 보여 줌');
    ok(!/대출 한도가 나오지 않아요/.test(t) && !/까지 살 수 있어요/.test(t), '한도 문구·최대 집값 없음');
  }
  { const r = await R.converse([S, '전세보증금은 7억이고 전세대출 잔액은 7억이야. 별도 현금은 1억이야', I], R.envOf(), null);
    console.log('② 대조 — 모은 돈 1억');
    ok(/쓸 수 있는 돈 1억 원/.test(last(r)) && /까지 살 수 있어요/.test(last(r)), '모은 돈이 있으면 그대로 계산');
  }
  { const r = await R.converse([S, '전세보증금은 7억이고 그중 전세대출 잔액은 3억 5천이야. 별도 현금은 1억이야', '전세대출 잔액 4억이면 주담대 한도는 얼마야?'], R.envOf(), null);
    console.log('③ 대조 — 한도 질문');
    ok(r.routes[2] !== 'rent_to_buy' || /한도/.test(last(r)), '한도를 분명히 물으면 그 질문에 답(경로 ' + r.routes[2] + ')');
  }
  console.log(fail ? `실패 ${fail}` : '모두 통과'); process.exitCode = fail ? 1 : 0;
})();
