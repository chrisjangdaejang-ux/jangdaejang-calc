/* 내 비서 rule_info 일반 지식 2차(12/16 일반 AI 비교 시험 — 일반 AI 가 더 충분히 설명했던 질문 12가지)
   질문마다: nomatch 아님(ok) · 안내 id · 핵심 숫자·낱말 · 출처(이름·URL)·기준일(2026년 12월 16일) · 낱말 변형도 잡힘 · 말한 숫자 계산
   node tools/asst-rule-knowledge2-test.js — 바깥 호출 없음, 비용 0원 */
'use strict';
const R = require('./assistant-eval/run.js'), TL = require('../assets/assistant-tools.js'), GC = require('../assets/guide-core.js');
let ok = 0, bad = 0;
const check = (name, cond, info) => { if (cond) ok++; else { bad++; console.log('  실패:', name, info !== undefined ? JSON.stringify(info).slice(0, 500) : ''); } };
const J = x => JSON.stringify(x || {});

(async () => {
  const E = Object.assign(R.envOf(), { rules: R.rulesOf() });
  const T = q => TL.run({ tool: 'rule_info', args: { q } }, E);
  const Q = [
    ['갭투자가 뭐예요', 'kb_gap', [/전세가율/, /역전세/, /깡통전세/, /90%/, /토지거래허가구역/]],
    ['등기부등본 볼 때 확인할 것', 'kb_registry', [/표제부/, /갑구/, /을구/, /근저당/, /가압류/, /신탁/, /인터넷등기소/]],
    ['분양권과 입주권 차이', 'kb_presale_member', [/관리처분계획인가/, /2021\.1\.1/, /2020\.8\.12/, /70%/, /60%/, /취득세/]],
    ['재건축과 리모델링 차이', 'kb_rebuild_remodel', [/도시 및 주거환경정비법/, /주택법/, /15년/, /15%/, /재건축진단/, /3개 층/, /30년/]],
    ['집 살 때 계약금 보통 몇 %예요', 'kb_down_pay', [/10%/, /관행\(법정 아님\)/, /중도금/, /잔금/, /민법 제565조/, /가계약금/]],
    ['상가 임대수익률 계산 방법', 'kb_shop_yield', [/연 임대료/, /매입가 − 보증금 \+ 취득비용/, /4\.6%/, /대출/, /예시\(가정 숫자\)/]],
    ['공시지가 공시가격 어디서 보나요', 'kb_gongsi', [/부동산 공시가격 알리미/, /realtyprice/, /1월 1일/, /4월 30일/, /30일/]],
    ['오피스텔 월세 수익률 계산', 'kb_offi_yield', [/4\.6%/, /주택 수/, /2020\.8\.12/, /매입가 − 보증금 \+ 취득비용/]],
    ['주택구입부담지수 HAI 뜻이 뭐예요', 'kb_hai', [/100/, /25%/, /한국주택금융공사/, /분기/]],
    ['양도세 줄이려면 언제 팔아야 해요', 'kb_cgt_timing', [/2년/, /장기보유특별공제/, /70%/, /60%/, /조정대상지역/, /12억/]],
    ['전세사기 예방 체크리스트', 'kb_fraud', [/전입신고/, /확정일자/, /전세보증보험|HUG/, /선순위/, /90%/]],
    ['주담대 월 상환액으로 빌릴 수 있는 원금 계산법', 'kb_loan_inv', [/원리금균등/, /월이율/, /개월 수/, /DSR/]]
  ];
  for (const [q, id, keys] of Q) {
    const x = await T(q), body = J(x.value);
    check(`'${q}' nomatch 아님(ok)`, x.ok, x);
    if (!x.ok) continue;
    check(`'${q}' 안내 id ${id}`, (GC.infoAnswer(q, { tool: true }) || {}).id === id, (GC.infoAnswer(q, { tool: true }) || {}).id);
    const miss = keys.filter(k => !k.test(body));
    check(`'${q}' 핵심 숫자·낱말`, !miss.length, { miss: miss.map(String), body: body.slice(0, 300) });
    check(`'${q}' 출처(이름·URL)·기준일`, x.src.length >= 1 && x.src.every(s => s.t && s.url) && /2026년 12월 16일/.test(x.asOf), { src: x.src, asOf: x.asOf });
    check(`'${q}' 항목 4줄 이상(충분히)`, (x.value.nums || []).length >= 4, (x.value.nums || []).length);
  }
  /* 낱말 변형도 nomatch 하지 않게 */
  const V = [['갭 투자 위험해요?', 'kb_gap'], ['갭투 구조 설명', 'kb_gap'], ['등기사항전부증명서 어디서 떼요', 'kb_registry'], ['등기부 보는 법', 'kb_registry'],
    ['입주권이 뭐예요', 'kb_presale_member'], ['리모델링 연한 몇 년', 'kb_rebuild_remodel'], ['가계약금 돌려받을 수 있나요', 'kb_down_pay'], ['건물 임대수익률 어떻게 구해요', 'kb_shop_yield'],
    ['공시가격 언제 발표해요', 'kb_gongsi'], ['K-HAI 지수 해석', 'kb_hai'], ['양도세 절세하려면 매도 시점', 'kb_cgt_timing'], ['깡통전세 피하는 방법', 'kb_fraud'], ['매달 100만원 갚으면 대출 얼마까지 받을 수 있어', 'kb_loan_inv']];
  for (const [q, id] of V) { const x = await T(q); check(`변형 '${q}' → ${id}`, x.ok && (GC.infoAnswer(q, { tool: true }) || {}).id === id, (GC.infoAnswer(q, { tool: true }) || {}).id); }
  /* 말한 숫자로 계산 */
  let x = await T('매매 5억 전세 4억이면 갭투자 얼마 필요해');
  check('갭: 5억 − 4억 = 1억 · 전세가율 80%', x.ok && /1억 원/.test(x.value.head) && /80%/.test(x.value.head), x.value && x.value.head);
  x = await T('10억 집 계약금 얼마');
  check('계약금: 10억 × 10%(관행) = 1억', x.ok && /1억 원/.test(x.value.head) && /관행/.test(x.value.head), x.value && x.value.head);
  /* 숫자를 함께 말한 수익률은 rule_info 가 먼저 계산 카드(단순 수익률)를 내고 이 안내 제목·항목을 덧붙임 — 안내 카드 자체의 계산도 확인 */
  let q = '상가 매입가 10억 보증금 1억 월세 400만 대출 5억 금리 4% 수익률', I = GC.infoAnswer(q, { tool: true }) || {};
  check('상가: 4,800만 ÷ 9억 4,600만 = 약 5.1% · 대출 포함 2,800만 ÷ 4억 4,600만 = 약 6.3%', I.id === 'kb_shop_yield' && /5\.1%/.test(I.head) && /6\.3%/.test(I.head), I.head);
  x = await T(q); check('상가 숫자 질문도 rule_info ok + 4.6% 안내 덧붙임', x.ok && /4\.6%/.test(J(x.value)), x.value);
  q = '오피스텔 매입가 2억 보증금 1000만 월세 80만 수익률'; I = GC.infoAnswer(q, { tool: true }) || {};
  check('오피스텔: 960만 ÷ 1억 9,920만 = 약 4.8%', I.id === 'kb_offi_yield' && /4\.8%/.test(I.head), I.head);
  x = await T('월 150만원 갚으면 얼마 빌릴 수 있어 금리 4% 30년');
  check('원금: 월 150만 · 연 4% · 30년 → 약 3억 1,419만 원', x.ok && /3억 1,419만 원/.test(x.value.head), x.value && x.value.head);
  /* 관행·가정·값 없음 표시 */
  x = await T('주택구입부담지수 뜻');
  check('HAI: 최신 값은 넣지 않음(지수 숫자 없음)', x.ok && !/지수는\s*\d|현재\s*\d|\d+\.\d\s*(이에요|입니다)/.test(J(x.value).replace(/90\.1/g, '')), x.value && x.value.head);
  /* 다른 질문을 가로채지 않음 */
  for (const q of ['갭투자 추천 단지 찾아줘', '강남 아파트 시세', '상가 취득세 5억', '전세 계약 전에 확인할 것', '양도세 10억 아파트 5년 보유', '청약 계약금 중도금 일정']) {
    const id = (GC.infoAnswer(q, { tool: true }) || {}).id || '';
    check(`가로채지 않음 '${q}'(${id || '없음'})`, !/^kb_(gap|registry|presale_member|rebuild_remodel|down_pay|shop_yield|gongsi|offi_yield|hai|cgt_timing|fraud|loan_inv)$/.test(id), id);
  }
  /* kb_loan_inv(월 상환액 → 빌릴 원금)는 AI 꺼진 길잡이에서도 답함 — 운영 점검 12/20(engine #381): '새 대출은 월 150만까지 감당, 얼마 빌려?'가 집값 질문으로 빠지던 것(calc #385) */
  check('새 안내는 실제 AI 도구에서만(규칙 경로 그대로 — kb_loan_inv 만 길잡이에서도)', Q.every(([q]) => !/^kb_/.test(((GC.infoAnswer(q) || {}).id || '').replace(/^kb_loan_inv$/, ''))), Q.map(([q]) => (GC.infoAnswer(q) || {}).id));

  console.log(`asst-rule-knowledge2-test: 통과 ${ok} · 실패 ${bad}`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
