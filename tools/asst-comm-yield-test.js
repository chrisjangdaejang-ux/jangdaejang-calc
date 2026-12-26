// 내 비서 상가·건물 수익률 + 같은 지역 공개 통계(engine #239 · 47 문서 7장 ③, 비용 0원)
// 자료: tools/fixtures/asst-comm/(2026-12-10 공개 comm/index.json 구 목록 · comm/11440.json 의 sum·rone 만)
const T = require('../assets/asst-topics.js'), fs = require('fs'), path = require('path');
const CX = require('./fixtures/asst-comm/index.json'), D = require('./fixtures/asst-comm/11440.json');
const NAME = { 11440: '마포구', 11680: '강남구', 41135: '성남시 분당구' };
const E = { commIndex: async () => CX, commDoc: async g => { if (g !== '11440') throw new Error('x'); return D; }, sggName: g => NAME[g] || '' };
let ok = 0, n = 0;
const check = (name, c, got) => { n++; if (c) ok++; else console.log('FAIL', name, JSON.stringify(got).slice(0, 400)); };
(async () => {
  // 매매가 읽기: '상가 8억 월세 300'(억 뒤 바로 월세)도 계산, 보증금·대출 금액은 매매가 아님
  check('상가 8억 월세 300 → 4.5%', /단순 수익률 4\.5%/.test(T.answer('상가 8억 월세 300', null, {}).card.head), T.answer('상가 8억 월세 300', null, {}).card.head);
  check('50억, 월세 1500 → 3.6%', /3\.6%/.test(T.answer('꼬마빌딩 50억, 월세 1500', null, {}).card.head), T.answer('꼬마빌딩 50억, 월세 1500', null, {}).card.head);
  check('보증금 1억 월세 300 상가 → 매매가 아님', T.answer('보증금 1억 월세 300 상가', null, {}).pend.s.price == null, T.answer('보증금 1억 월세 300 상가', null, {}).pend.s);
  check('대출 4억 월세 300 상가 → 매매가 아님', T.answer('상가 대출 4억 월세 300', null, {}).pend.s.price == null, T.answer('상가 대출 4억 월세 300', null, {}).pend.s);
  check('기존 8억에 월세 300만원 그대로', /4\.5%/.test(T.answer('마포구 상가 8억에 월세 300만원', null, {}).card.head), null);
  // 지역 + 수익률 → 같은 지역 거래 ㎡당 중간값·공실률·소득수익률(공개 자료 값 그대로)
  const R = await T.supplyFill(T.answer('마포구 상가 8억 월세 300이면 수익률', null, {}), E);
  const x = JSON.stringify(R.card.ex2 || []) + R.card.ex;
  check('구분상가 최근 1년 전용 3.3㎡당 중간값 2,120만(㎡당 641만 × 3.3058)·215건 — 대표 12/26 3.3㎡당 통일', /전용 3\.3㎡당 중간값 2,120만 원\(215건, 그 전 1년 2,222만 원\)이에요/.test(x) && /"1년 거래 전용 3\.3㎡당","2,120만 원 \(215건\)"/.test(x), x);
  check('부동산원 공실률·소득수익률 + 분기', /"공실률\(공덕역 상권\)","6\.5%"/.test(x) && /"소득수익률 1년\(공덕역 상권\)","2\.01%"/.test(x) && /2026년 3분기 발표값/.test(x), x);
  check('짧은 칸(휴대폰 한 줄)', R.card.ex2.every(r => r[1].length <= 16 && r.length === 2) && R.card.ex2.length <= 4, R.card.ex2);
  check('오래된 2016년 행은 안 씀', !/2016/.test(x), x);
  check('단순 수익률과 소득수익률 직접 비교 금지 문구', /그대로 비교하면 안 돼요/.test(R.card.ex) && /지역 공개 통계/.test(R.card.ex), R.card.ex);
  check('출처 표기', /상업업무용 매매 실거래/.test(R.card.asOf) && /임대동향조사/.test(R.card.asOf), R.card.asOf);
  check('상가·건물 화면 링크(같은 구)', R.links.some(l => l.href === 'mine/?t=c&cg=11440'), R.links);
  check('채운 뒤 need 없음', !R.need, R.need);
  const B = await T.supplyFill(T.answer('마포구 꼬마빌딩 50억 월세 1500', null, {}), E);
  check('통건물은 대지 3.3㎡당 7,6xx만(㎡당 2,317만 × 3.3058)', /"1년 거래 대지 3\.3㎡당","7,6\d\d만 원 \(112건\)"/.test(JSON.stringify(B.card.ex2)) && /통건물/.test(B.card.ex), B.card);
  check('통건물 링크 ck=g', B.links.some(l => /ck=g/.test(l.href)), B.links);
  const A = await T.supplyFill(T.answer('마포구 상가 사려는데', null, {}), E);
  check('지역만 말해도 통계 + 되묻기 유지', /2,120만/.test(JSON.stringify(A.card.ex2)) && A.ask && !/시·군·구를 함께 말씀해/.test(A.card.ex), A);
  // 자료 실패·지역 없음·다른 구 자료 실패 → 원래 카드 그대로(숫자 지어내지 않음)
  const R0 = T.answer('마포구 상가 8억 월세 300', null, {});
  check('자료 실패 → 원래 카드', (await T.supplyFill(R0, Object.assign({}, E, { commIndex: async () => { throw new Error('x'); } }))) === R0, null);
  const K0 = T.answer('강남구 상가 8억 월세 300', null, {});
  check('구 문서 실패 → 원래 카드', (await T.supplyFill(K0, E)) === K0, null);
  check('지역 없으면 need 없음', !T.answer('상가 8억 월세 300', null, {}).need, null);
  const g = fs.readFileSync(path.join(__dirname, '..', 'assets/guide.js'), 'utf8');
  check('화면 경로: mktEnv 에 comm 자료', /commIndex: \(\) => getJ\('cmix', DATA \+ 'comm\/index\.json'\)/.test(g) && /commDoc: g => getJ/.test(g), null);
  console.log(`asst-comm-yield: ${ok}/${n}`);
  if (ok !== n) process.exit(1);
})().catch(e => { console.error(e); process.exit(2); });
