/* #367 12/21 ChatGPT 실증(실제 AI 시험 50684142389 · engine #367 댓글 7895917362) 회귀 — 비용 0원, 바깥 호출 없음
   CG05 전세가율: '4억 ÷ 5억 × 100'의 100(%로 바꾸기)이 지어낸 값으로 막혀 계산 못 함 · 근저당 넣은 뒤 다른 카드가 '보증금 5억'·합산 비율을 '전세가율'로 표시
   CG04 상가 공실 2개월: 공실을 빼지 않은 6% · '× 10개월 ÷ 12개월'이 막힘 · 앞 대화 이어 붙인 질문이 고친 월세(400) 대신 처음 월세(300)
   CG03 부족액: '(가정: …)'이 붙은 식 · '8억 − (현금 4억 − 비상금 5천만)' 이름표 붙은 식이 계산 안 됨(부대비용 카드로 빠짐) */
'use strict';
const path = require('path');
const H = require(path.join(__dirname, '../assets/assistant-hybrid.js')), G = require(path.join(__dirname, '../assets/guide-core.js')), RT = require(path.join(__dirname, '../assets/asst-rule-tools.js'));
let pass = 0, fail = 0; const check = (n, c, i) => { if (c) pass++; else { fail++; console.log('  실패: ' + n, JSON.stringify(i === undefined ? '' : i).slice(0, 400)); } };
const head = q => { const r = RT.mathCard(q); return r ? r.value.head : null; };

/* 1) 지어낸 값 막이: 계산기 상수·사용자 수에서 바로 나온 수는 통과, 말하지 않은 금액은 계속 막음 */
const u5 = ['매매가 5억 전세보증금 4억이면 전세가율 얼마야?'];
const g1 = H.groundArgs('calc_card', { q: '4억 ÷ 5억 × 100' }, u5, [], {});
check('CG05 ×100 통과', g1 && !g1.miss.length, g1);
const u5b = u5.concat(['선순위 근저당도 8천만원 있어']);
const g2 = H.groundArgs('calc_card', { q: '(4억 원 + 8천만 원) ÷ 5억 원 × 100' }, u5b, [], {});
check('CG05 근저당 합산 ×100 통과', g2 && !g2.miss.length, g2);
const u4 = ['상가 매매가 8억 월세 300만원 보증금 0원, 비용 빼기 전 연 임대수익률 계산', '월세 400으로 수정할게', '공실 2개월이면 비용 제외하고 얼마야?'];
const g3 = H.groundArgs('calc_card', { q: '400만 원 × 10 ÷ 8억 원 × 100' }, u4, [], {});
check('CG04 공실 10개월(12−2) 통과', g3 && !g3.miss.length, g3);
const g4 = H.groundArgs('calc_card', { q: '4억 ÷ 6억 × 100' }, u5, [], {});
check('말하지 않은 금액(6억)은 계속 막음', g4 && g4.miss.length > 0, g4);
const g5 = H.groundArgs('calc_card', { q: '400만 원 × 7 ÷ 8억 원' }, u4, [], {});
check('사용자 수에서 안 나오는 7은 계속 막음', g5 && g5.miss.length > 0, g5);

/* 2) 계산 결과 */
check('CG05 ×100 = 80', /= 80$/.test(head('4억 ÷ 5억 × 100') || ''), head('4억 ÷ 5억 × 100'));
check('CG05 합산 = 96', /= 96$/.test(head('(4억 원 + 8천만 원) ÷ 5억 원 × 100') || ''));
check('CG03 가정 붙은 식 계산(부대비용 카드로 안 빠짐)', /약 3억 5,000만 원/.test(head('7억 원 − (4억 원 − 5천만 원) (가정: 부대비용 제외, 비상금 5천만 원은 남김)') || ''), head('7억 원 − (4억 원 − 5천만 원) (가정: 부대비용 제외, 비상금 5천만 원은 남김)'));
check('CG03 이름표 붙은 식', /약 4억 5,000만 원/.test(head('8억 원 − (현금 4억 원 − 비상금 5천만 원)') || ''));
check('CG03 붙임표 괄호 식', /약 4억 5,000만 원/.test(head('8억 원 - (4억 원 - 5천만 원)') || ''));
check('범위 \'2억-3억\'은 식 아님', head('2억-3억 아파트 찾아줘') === null);
check('CG04 공실 2개월 → 연 4,000만·5%', /4,000만 원.*수익률 5%/.test(head('상가 매매가 8억 원, 월세 400만 원, 보증금 0원, 공실 2개월을 반영한 비용 제외 연 임대수익률과 연 임대료') || ''));
check('CG04 이어 붙인 질문: 고친 월세 400 사용', /4,000만 원.*5%/.test(head('상가 매매가 8억 월세 300만원 보증금 0원, 비용 빼기 전 연 임대수익률 계산 월세 400으로 수정할게 공실 2개월이면 비용 제외하고 얼마야?') || ''));
check('CG04 공실 없으면 그대로 4.5%', /4\.5%/.test(head('상가 매매가 8억 월세 300만원 보증금 0원 연 임대수익률') || ''));

/* 3) 전세 카드: 금액 역할 */
const i0 = G.infoAnswer('매매가 5억 전세보증금 4억이면 전세가율 얼마야?', { tool: true });
check('CG05 i0 전세가율 80% 카드', i0 && i0.id === 'jeonse_ratio' && /80%/.test(i0.head), i0 && i0.head);
const i2 = G.infoAnswer('매매가 5억 전세보증금 4억이면 전세가율 얼마야? 선순위 근저당도 8천만원 있어 그럼 보증금 무조건 돌려받을 수 있어?', { tool: true });
const n2 = i2 ? JSON.stringify(i2.nums) : '';
check('CG05 근저당 포함: 전세가율 80%와 합산 96% 따로', i2 && /전세가율 80%.*96%/.test(i2.head) && /"보증금 \+ 선순위 빚 비율","v":"96%"/.test(n2) && /"전세가율","v":"80%"/.test(n2), i2);
check('CG05 \'보증금 5억 원\' 오표기 없음', i2 && !/보증금 5억/.test(i2.head + n2));
const i3 = G.infoAnswer('보증금 3억인데 안전한지 봐줘', { tool: true });
check('보증금만 말하면 보증금 그대로', i3 && /보증금 3억 원/.test(i3.head), i3 && i3.head);
const i4 = G.infoAnswer('집값 3억짜리 집 보증금 안전할까', { tool: true });
check('집값만 말하면 보증금이라 부르지 않음', i4 && !/보증금 3억/.test(i4.head), i4 && i4.head);
/* 4) S14123-P06(50672704593 i10~14): 현금 1억5천 → '현금만 일억으로 더 줄이면' 정정 뒤에도 계산 도구 질문에 '현금 1억5천'이 붙던 것 */
{ const users = ['매물은 아직 없어. 현금 1억5천은 창원쪽에 쓸 거고, 월 200 임대수익 가능한지 먼저 봐줘.', '월 200이야. 마산합포구 말고부산 강서구 기준으로, 현금일억오천으로 가능성만 먼저 봐줘.', '1억5천이랑 대출 없이 조건으로보면, 강서구에서 월 200만원은 가능성낮아?', '삼억은 유지하고 현금만 일억으로 더 줄이면, 대 출 없이 강서구에서 월 200 받는 건 더 어렵겠지?'];
  const t = '일억이랑 주택 한 채로 은퇴 대비할 상가 말고 다른 방법도 있을까?', info = { users: users.concat([t]) };
  const q = H.addKnown('일억이랑 주택 한 채로 은퇴 대비할 상가 말고 다른 방법도 있을까?', t, info);
  check('S14123 정정된 현금 1억(1억5천 아님)', /현금 1억(?!\s*5)/.test(q) && !/1억\s*5천/.test(q), q);
  const k = H.knownGot('현금일억오천으로 가능성만', { users: ['현금일억오천으로 가능성만'] });
  check('현금일억오천 → 1억 5천', /^1억 5천/.test(k['현금'] || ''), k);
  const k2 = H.knownGot('기억이 안 나는데 현금 2억', { users: ['기억이 안 나는데 현금 2억'] });
  check('기억은 금액 아님 · 현금 2억', k2['현금'] && /^2억/.test(k2['현금']), k2);
}
console.log(`asst-calc-guard-1221: ${pass} 통과 · ${fail} 실패`); if (fail) process.exitCode = 1;
