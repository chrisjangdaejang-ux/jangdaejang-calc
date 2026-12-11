// 내 비서 입주 예정 물량(engine #239 · 47 문서 7장 ②): '○○구 입주 물량' → 공개 rent/index.json sgg[].sup(청약홈 분양 공고 기준, 앞으로 24개월) 그대로,
// 범위(조합원 몫·공고 전 사업장 제외) 명시, 자료 없는 구는 '없다' 단정 대신 범위 설명, 숫자 지어내지 않음. 고정 자료: tools/fixtures/asst-market.json(2026-12-09 실제 출력)
const runner = require('./assistant-eval/run.js'), T = require('../assets/asst-topics.js');
const cases = [
  ['서초구 입주 물량', ['서초구 입주 예정은 앞으로 2년 286세대', '서초 롯데캐슬 아트팰리스', '146세대 · 2027년 2월 입주 예정', '조합원 몫', '청약홈']],
  ['마포구 입주 예정 세대', ['748세대', '1년 안', '585세대', '163세대', '2027년 3월(585세대)']],
  ['분당구 입주 물량', ['329세대', '더샵 분당하이스트', '3개 단지']],
  ['내년 마포구 입주 예정 아파트', ['748세대']],
  ['송파구 입주 물량', ['공고된 단지가 없어요', '전혀 없다는 뜻은 아니에요']],
];
(async () => {
  let ok = 0;
  for (const [q, want] of cases) {
    const r = await runner.converse([q], runner.envOf(), null);
    const miss = want.filter(w => !r.text.includes(w));
    if (!miss.length && /topic:supply/.test(r.route) && !/undefined|NaN/.test(r.text)) ok++; else console.log('FAIL', q, r.route, miss, '\n ', r.text.slice(0, 400));
  }
  // 자료를 못 받으면 원래 카드(숫자 없음), 전세 영향 질문은 기존 설명 그대로
  const R0 = T.answer('서초구 입주 물량', null, {});
  const R1 = await T.supplyFill(R0, { rentIndex: async () => { throw new Error('x'); }, sggName: () => '서초구' });
  if (R1 === R0 && /불러오지 못했어요/.test(R1.card.ex)) ok++; else console.log('FAIL 자료 실패 시 원래 카드');
  const R2 = T.answer('서초구 입주 물량 전세 영향', null, {});
  if (!R2.need && /전세가 먼저 영향/.test(R2.card.head)) ok++; else console.log('FAIL 전세 영향');
  console.log(`asst-supply: ${ok}/${cases.length + 2}`);
  if (ok !== cases.length + 2) process.exit(1);
})().catch(e => { console.error(e); process.exit(2); });
