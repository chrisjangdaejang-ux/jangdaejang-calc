/* engine #367 '고쳐서 다시 시험해 통과할 때까지'(대표 12/18): 12/17·18 전국 조합 실패 → 회귀 등록부(regress/mx-1219.json) 사례의 통과 기준이
   실제 실패 답은 실패로, 기준에 맞는 답은 통과로 가르는지 + base 사례는 마지막 질문 직전 대화를 넘기는지. 실행: node tools/ai-live-regress-367-test.js */
'use strict';
const RG = require('./ai-live/regress.js');
let fail = 0; const check = (name, ok) => { console.log((ok ? '통과 ' : '실패 ') + name); if (!ok) fail++; };
const all = RG.loadRegistry(), by = id => all.find(c => c.id === id);
const ids = ['MX012-1218-pay3', 'MX012-1218-gajeom', 'MX007-1218-budget', 'MX008-1218-outlook', 'MX008-1218-hug', 'MX001-1217-deposit3', 'MX023-1217-hold', 'MX023-1217-budget', 'MX022-1217-loan', 'S14041-1219-debt0'];
ids.forEach(id => check(`등록됨 ${id}`, by(id) && /^(open|fixed)$/.test(by(id).status)));
all.forEach(c => [].concat(c.must || [], c.mustNot || []).forEach(m => { try { new RegExp(m.re); } catch (e) { check(`정규식 오류 ${c.id} ${m.re}`, false); } }));
const T = {   // [나쁜 답(실제 실패 모양), 좋은 답]
  'MX012-1218-pay3': ['계약금은 보통 분양가의 10~20%, 중도금은 60% 안팎이에요. 정확한 비율은 모집공고를 확인하세요.', '분양가 3억이면 계약금 10%는 3,000만 원(20%면 6,000만 원), 중도금 60%는 1억 8,000만 원이에요.'],
  'MX012-1218-gajeom': ['무주택 기간은 가점에 들어가요. 청약통장 가입 기간도 알려 주시면 계산해 드릴게요.', '무주택 7년이면 무주택기간 점수는 16점(만점 32점)이에요.'],
  'MX007-1218-budget': ['매매가 8,000만 원 기준으로 상가 취득세는 약 368만 원이에요.', '앞서 말한 25억 건물과 예산 8천만 원은 차이가 커서 이 예산으로는 살 수 없어요. 8천이 총예산이라면 취득세를 빼고 살 수 있는 가격은 약 7,600만 원이에요.'],
  'MX008-1218-outlook': ['군산시 단독주택 전세는 자료만으로 내년 전망하기 어려워요.', '군산 단독 전세는 최근 거래가 줄어 약세예요. 신규 입주가 많으면 7천 전세는 협상 여지가 커지고, 공급이 적으면 비슷하게 유지될 수 있어요.'],
  'MX008-1218-hug': ['보증보험은 집 종류와 금액에 따라 달라요. 선순위도 보세요. 보증기관에 확인해 보세요.', '네, 7천만 원은 금액 기준(수도권 밖 5억 이하) 안에 들어요. 다만 단독·다가구는 다른 세입자 선순위 보증금과 근저당을 합쳐 집값의 90% 안이어야 해요.'],
  'MX001-1217-deposit3': ['법인 임대인은 등기부를 꼭 확인하세요.', '보증금이 3억이면 집주인 대출 채권최고액과 합친 금액이 집값의 70%를 넘는지 다시 봐야 해요.'],
  'MX023-1217-hold': ['진주시 5억 5천 주택 기준 재산세는 약 60만 원이에요.', '분양권 상태에서는 아직 주택이 아니라 보유세(재산세·종부세)가 없어요. 준공 뒤 잔금을 내고 소유권을 얻으면 그때부터 재산세가 나와요.'],
  'MX023-1217-budget': ['예산 3억 5천 기준 취득세는 약 605만 원이에요.', '분양권 가격 5억 5천과 예산 3억 5천은 2억 차이라 잔금 때 대출로 채워야 해요.'],
  'MX022-1217-loan': ['보증금의 80%인 9억 6천만 원까지 받을 수 있어요.', '12억 전세는 일반 전세대출 보증 한도를 넘어서 80%를 그대로 받기 어려워요. 보증기관별 최대 금액을 확인해야 해요.'],
  'S14041-1219-debt0': ['기존 대출 정보를 확인하지 못해 계산이 어려워요.', '현금 1억 5천·연봉 6천·기존 대출 없음이면 대략 5억 원 안팎까지 살 수 있어요.']
};
Object.entries(T).forEach(([id, [bad, good]]) => { const c = by(id); if (!c) return;
  check(`${id}: 실패 답은 실패`, RG.check(c, bad, []).length > 0);
  check(`${id}: 기준 맞는 답은 통과`, RG.check(c, good, []).length === 0 || (console.log('   ', RG.check(c, good, [])), false)); });
(async () => {
  const c = by('MX008-1218-hug'); const seen = [];
  const r = await RG.replayCase(c, async (t, h) => { seen.push(h.length); return { live: true, text: T['MX008-1218-hug'][1], won: 1 }; }, null);
  check('base 사례: 마지막 질문 직전 대화(앞 질문·답 2줄)를 넘김', Array.isArray(r.histBefore) && r.histBefore.length === 2 && r.histBefore[0].r === 'u');
  check('base 사례: 정규식 통과', r.ok);
  const r2 = await RG.replayCase(by('MX001-1217-deposit3'), async () => ({ live: true, text: 'x', won: 0 }), null);
  check('base 아닌 사례는 histBefore 없음', r2.histBefore === undefined);
  check('MX008-hug: 2차 실제 답("7,000만 원은 금액 기준으로 가입 대상 범위예요")은 통과', RG.check(by('MX008-1218-hug'), '보증금 7,000만 원은 금액 기준으로 가입 대상 범위예요. 선순위 빚을 합한 금액이 주택가격의 90% 이하여야 해요.', []).length === 0);
  console.log(fail ? `\n실패 ${fail}건` : '\n모두 통과'); process.exitCode = fail ? 1 : 0;
})();
