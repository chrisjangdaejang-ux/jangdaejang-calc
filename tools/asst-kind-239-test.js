/* engine #239 P0 — 부동산 종류 지키기(assets/asst-kind.js) 시험: 대표 12/11 19:38 '청담동 명품거리 건물 최근에 거래된건 알려줘' 와 변형.
   comm 자료는 실제 공개 파일 대신 같은 모양의 작은 표본(지번 가림)으로 — 이 시험은 규칙·문장, 숫자는 표본에서 직접 계산해 대조. 실행: node tools/asst-kind-239-test.js */
const K = require('../assets/asst-kind.js');
const MK = require('../assets/asst-market.js');
const B = require('../assets/bjd.json');
let ok = 0, bad = 0;
const t = (name, c) => { if (c) ok++; else { bad++; console.log('실패:', name); } };
/* ① 종류 읽기 */
const kinds = [['청담동 명품거리 건물 최근에 거래된건 알려줘', 'g'], ['청담 명품거리 빌딩 최근 거래', 'g'], ['강남대로 상가 매매', 'c'], ['성수동 꼬마빌딩 시세', 'g'], ['청담동 아파트 실거래', 'apt'],
  ['상가건물 얼마에 팔렸어', 'cg'], ['역삼동 사무실 실거래', 'c'], ['오피스텔 시세 알려줘', 'off'], ['빌라 실거래', 'villa'], ['다가구 주택 거래', 'house'], ['양평 땅 시세', 'land'], ['김포 창고 거래', 'fac'],
  ['잠실엘스 시세', null], ['무주택자인데 청약', null], ['아파트 단지 상가 시세', 'c'],
  /* engine PR #331(ChatGPT 644문항 진단): 단지 내 상가는 상가, '오피스텔 건물'·'공장 건물'은 그 종류 — 아파트·통건물로 바꾸지 않기 */
  ['서울에서 제일 비싼 아파트 단지 내 상가는?', 'c'], ['부산 오피스텔 건물 매매 실거래', 'off'], ['대구 공장 건물 수익률', 'fac'], ['경기도 창고 건물 월세', 'fac'],
  ['상가 건물 시세', 'cg'], ['분양권 거래 알려줘', 'apt'], ['입주권 시세', 'apt'], ['은마 아파트 상가 말고 아파트 시세', 'apt']];
t('분양권은 아파트 하위 종류 presale', (K.kindOf('서울 분양권 최근 거래') || {}).sub === 'presale');
t('입주권은 하위 종류 right', (K.kindOf('입주권 얼마야') || {}).sub === 'right');
for (const [q, k] of kinds) { const r = K.kindOf(q); t(`kindOf ${q} → ${k}`, (r ? r.k : null) === k); }
/* ② 아파트 단지로 바꿔 답하면 안 되는 경우 */
t('건물 + 디팰리스 → 막음', K.mismatch('청담동 명품거리 건물 최근에 거래된건 알려줘', '디팰리스'));
t('상가 + 아파트 단지 → 막음', K.mismatch('강남대로 상가 매매', '래미안'));
t('토지 + 아파트 → 막음', K.mismatch('양평 땅 시세', '양평자이'));
t('오피스텔 이름 단지 → 허용', !K.mismatch('롯데캐슬 오피스텔 시세', '롯데캐슬골드오피스텔'));
t('빌라 이름이 든 단지 → 허용', !K.mismatch('현대빌라트 시세', '현대빌라트'));
t('아파트 질문 → 허용', !K.mismatch('청담동 아파트 실거래', '디팰리스'));
t('종류 말 없음 → 허용', !K.mismatch('디팰리스 최근 거래', '디팰리스'));
/* ③ 상가·건물 거래 질문 판별(수익률·세금 상담은 기존 경로) */
t('commQ 대표 문장', K.commQ('청담동 명품거리 건물 최근에 거래된건 알려줘'));
t('commQ 성수동 꼬마빌딩 시세', K.commQ('성수동 꼬마빌딩 시세'));
t('commQ 아님 — 상가 수익률', !K.commQ('상가 10억에 월세 400 수익률'));
t('commQ 아님 — 건물 양도세', !K.commQ('건물 팔면 양도세 얼마'));
t('commQ 아님 — 아파트', !K.commQ('청담동 아파트 실거래'));
/* ④ 실제 답(표본 자료) */
const row = (d, dong, use, ba, la, amt, fl) => [d, dong, '*', use, '제3종일반주거', ba, la, null, amt, fl || 0];
const DOC = { to: '202611', tr: {
  g: [row(20261124, '논현동', '제2종근린생활', 650.52, 306.5, 750000), row(20261014, '청담동', '제2종근린생활', 281.24, 328.2, 2200000), row(20260811, '청담동', '제2종근린생활', 625.58, 281.1, 920000, 1), row(20260803, '청담동', '제1종근린생활', 6998.6, 795.2, 11031043), row(20250917, '청담동', '업무', 100, 200, 500000)],
  c: [row(20261127, '역삼동', '제1종근린생활', 50, 10, 60000), row(20260915, '청담동', '판매', 80, 12, 150000)] },
  dong: [['청담동', 'g', 69, 5566.6, 20261014], ['청담동', 'c', 78, 1673.6, 20260915], ['세곡동', 'g', 4, null, 20250227]] };
const E = { bjd: async () => B, regionFind: MK.regionFind, commDoc: async g => g === '11680' ? DOC : null, sggName: g => ({ '11680': '서울 강남구', '11200': '서울 성동구' })[g] || '' };
(async () => {
  const A = await K.commAnswer('청담동 명품거리 건물 최근에 거래된건 알려줘', E, '2026-12-11');
  t('대표 문장 — 거래 목록', A && A.kind === 'comm_trades');
  t('대표 문장 — 아파트 이름 없음', A && !/디팰리스|아파트/.test(JSON.stringify(A.card)));
  t('대표 문장 — 청담동 통건물 6개월 3건(2026.6~11)', A && /청담동 건물 최근 거래 — 2026년 6월~2026년 11월 3건/.test(A.card.head));
  t('대표 문장 — 가장 최근 2026.10.14 220억 원(금액 단위 만원)', A && /2026\.10\.14 청담동 통건물 220억 원/.test(A.card.ex));
  t('대표 문장 — 명품거리 범위 밝힘', A && /명품거리/.test(A.card.ex) && /청담동 전체/.test(A.card.ex));
  t('대표 문장 — 기본 기간 밝힘', A && /최근 6개월 기준/.test(A.card.ex));
  t('대표 문장 — 대지 3.3㎡당 값(220억/328.2㎡ × 3.305785(400/121 — 3.3㎡ 상수 규칙 12/27) = 2억 2,159만 원 — 대표 12/26 13:03)', A && A.card.ex2.some(r => /대지 328㎡\(3\.3㎡당 2억 2,159만 원\)/.test(r[0]) && r[1] === '220억 원'));
  if (process.env.DBG) console.log(JSON.stringify(A && A.card.ex2));
  t('대표 문장 — 직거래 표시', A && A.card.ex2.some(r => /직거래/.test(r[0])));
  t('대표 문장 — 출처·해제 제외', A && /국토교통부 상업업무용/.test(A.card.asOf) && /해제 신고 제외/.test(A.card.asOf));
  t('대표 문장 — 상가·건물 화면 링크', A && A.links[0].href === 'mine/?t=c&cg=11680&ck=g');
  t('논현동 거래 섞이지 않음', A && !A.card.ex2.some(r => /논현동/.test(r[0])));
  const A2 = await K.commAnswer('청담동 상가 최근 거래', E, '2026-12-11');
  t('청담동 상가 — 구분 1건', A2 && /청담동 상가·사무실 최근 거래 — .* 1건/.test(A2.card.head) && /15억 원/.test(A2.card.ex));
  const A3 = await K.commAnswer('청담동 상가건물 최근 1년 거래', E, '2026-12-11');
  t('상가건물 1년 — 통건물 3·구분 1', A3 && /통건물 3·구분 1/.test(A3.card.head));
  const A4 = await K.commAnswer('건물 최근 거래 알려줘', E, '2026-12-11');
  t('지역 없음 → 지역 되묻기', A4 && A4.kind === 'comm_region' && A4.ask && A4.ask.quick.length);
  const A5 = await K.commAnswer('신사동 건물 최근 거래', E, '2026-12-11');
  t('같은 이름 동(신사동) → 되묻기', A5 && A5.kind === 'comm_amb');
  const A6 = await K.commAnswer('강남구 세곡동 건물 최근 거래', E, '2026-12-11');
  t('거래 없음 ≠ 0건 단정, 마지막 신고 날짜', A6 && A6.kind === 'comm_none' && /신고·공개된 거래가 없다는 뜻/.test(A6.card.ex) && /2025\.02\.27/.test(A6.card.ex));
  const A7 = await K.commAnswer('성동구 꼬마빌딩 시세', E, '2026-12-11');
  t('자료 못 받으면 null(지어낸 숫자 없음)', A7 === null);
  const el = K.elsewhere('양평 땅 시세');
  t('토지 → 아파트 대신 토지 화면', el && /아파트 단지 자료로 바꿔 답하지 않을게요/.test(el.say) && el.links[0].href === 'land/');
  console.log(`asst-kind-239: ${ok}/${ok + bad}`);
  if (bad) process.exit(1);
})();
