/* 아이디어 ③ 대출 갈아타기 점검(대표 2026-12-12 07:29 승인, 1차) 시험 — assets/asst-refi.js
   지금 금리·남은 대출금·기간(사용자가 말한 값) vs 집예보가 받아 둔 은행 공시 금리(fss_loans) → 한 달 차이. COFIX 는 자료가 오면 한 줄, 없으면 '준비 중'.
   은행·상품 이름 없음, 권유 말 없음, 넣은 값은 바깥으로 보내거나 남기지 않음.
   실행: node tools/idea-loan-refi-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('실패: ' + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 400) : '')); } }
const A = require('../assets/asst-refi.js');
const BAD = /(사세요|기회|추천|갈아타세요|갈아타는 게 좋|받으세요|유리해요|이득이에요)/;
const F = { collected: '2026-12-12', month: '202612', label: '금융감독원 금융상품한눈에 공시 기준',
  mortgage: { sum: { basis: '은행', banks: 12, by_type: { 고정: { min: 3.6, max: 5.2, avg: 4.3, banks: 12 }, 변동: { min: 3.9, max: 5.8, avg: 4.6, banks: 11 } }, top: [{ company: '가나은행', product: '집 대출', min: 3.6, max: 5.2 }] } } };
const E = { fssLoans: () => Promise.resolve(F), wide: () => Promise.resolve(null) };
const E0 = { fssLoans: () => Promise.resolve(null), wide: () => Promise.resolve(null) };
const EW = { fssLoans: () => Promise.resolve(F), wide: () => Promise.resolve({ cofix: { new: [['202610', 2.81], ['202611', 2.84]] } }) };
const txt = r => JSON.stringify(r);

(async () => {
  /* ① 질문 알아듣기 */
  for (const q of ['주담대 갈아타면 얼마 아껴?', '대환대출 해볼까', '대출 갈아타기 점검해 줘', '금리 낮은 데로 대출 갈아탈까', '주택담보대출 옮겨 타면 이자 얼마나 줄어?', '대환'])
    check(`갈아타기 질문: ${q}`, A.isRefi(q));
  for (const q of ['집 갈아타기 하려는데 대출 얼마 나와?', '상급지로 갈아타려면 대출 금리 얼마', '전세대출 갈아타기', '신용대출 대환', '주담대 금리 지금 얼마야', '아파트 갈아타기 순자금', ''])
    check(`갈아타기 아님: ${q}`, !A.isRefi(q));
  /* ② 값 읽기 */
  const mv = { '3억': 30000, '3억, 25년 남았어': 30000, '2억 5천': 25000, '2억5천만원': 25000, '3억 2000만': 32000, '1.5억': 15000, '5천만': 5000, '35,000만 원': 35000 };
  for (const k in mv) check(`금액 ${k}`, A.moneyOf(k) === mv[k], A.moneyOf(k));
  check('금리: 4.5%·연 4.8·금리 3.9프로·두 개(지금·새)', A.ratesOf('지금 4.5%')[0] === 4.5 && A.ratesOf('연 4.8 대출')[0] === 4.8 && A.ratesOf('금리 3.9프로')[0] === 3.9 && JSON.stringify(A.ratesOf('지금 5%인데 은행이 4.2%래')) === '[5,4.2]');
  check('금리로 읽지 않음: 3억·25년·3개월', A.ratesOf('3억 25년 남았고 3개월 됐어').length === 0);
  check('기간: 25년 남았어·남은 기간 20년·만기 30년', A.yearsOf('25년 남았어') === 25 && A.yearsOf('남은 기간 20년') === 20 && A.yearsOf('만기까지 30년') === 30 && A.yearsOf('3억') === 0);

  /* ③ 계산 — 원리금균등 한 달 상환액 차이(기간 있음) / 첫 달 이자 차이(기간 없음) */
  const r1 = await A.answer('주담대 갈아타면 얼마 아껴? 금리 4.8%, 3억, 25년 남았어', E);
  const pay = (P, r, n) => { const m = r / 1200; return P * m / (1 - Math.pow(1 + m, -n)); };
  const dLo = pay(3e8, 4.8, 300) - pay(3e8, 3.6, 300), avg = Math.round((4.3 + 4.6) / 2 * 100) / 100, dAv = pay(3e8, 4.8, 300) - pay(3e8, avg, 300);
  check('기간 있음: 머리글에 공시 평균·가장 낮은 공시 한 달 차이', r1.card && r1.card.head === `은행 공시 평균(연 ${avg}%)으로 바뀌면 한 달에 약 ${Math.round(dAv / 1e4)}만 원, 가장 낮은 공시(연 3.6%)면 약 ${Math.round(dLo / 1e4)}만 원 줄어요`, r1.card && r1.card.head);
  check('기간 있음: 원리금균등 설명·공시 확정 아님·수수료 비용 문장', /원리금균등/.test(r1.card.ex) && /확정 제안이 아니에요/.test(r1.card.ex) && /중도상환수수료/.test(r1.card.ex));
  check('출처·기준일 줄: 금융감독원 공시 기준·받은 날·공시월', r1.card.asOf === '금융감독원 금융상품한눈에 공시 기준, 2026-12-12 (2026년 12월 공시)');
  check('숫자 칸 4개 이하·지금 금리 먼저', r1.card.nums.length <= 4 && r1.card.nums[0].v === '연 4.8%');
  check('은행·상품 이름 없음(권유처럼 보이지 않게)', !/가나은행|집 대출/.test(txt(r1)));
  check('권유 말 없음', !BAD.test(txt(r1)));
  check('수수료까지 넣은 손익 화면 링크(주소에 금액 없음)', r1.links[0].href === 'loan/refi/' && r1.links.every(l => !/\d{3,}/.test(l.href)));
  check('다음 질문: 대출 받은 지·중도상환수수료율', /중도상환수수료율/.test(r1.next));

  const r2 = await A.answer('대출 갈아타면? 연 4.5% 2억 5천', E);
  check('기간 없음: 첫 달 이자 차이(2억 5천 × (4.5−3.6)% ÷ 12 = 약 19만 원)', r2.card && /가장 낮은 공시\(연 3\.6%\)면 약 19만 원/.test(r2.card.head) && /첫 달 이자/.test(r2.card.ex), r2.card && r2.card.head);
  const r3 = await A.answer('금리 3.5%인데 3억 대출 갈아탈까', E);
  check('지금 금리가 공시 최저 이하: 줄지 않는다고 사실대로', r3.card && /낮거나 같아서, 공시 금리로는 한 달 부담이 줄지 않아요/.test(r3.card.head));
  const r4 = await A.answer('고정금리로 대출 갈아타기 5% 3억 30년 남음', E);
  check('고정금리라고 하면 고정 공시만', r4.card && /고정금리 평균/.test(txt(r4)) && /연 3\.6%/.test(r4.card.head) && !/연 3\.9%/.test(txt(r4)));
  const r5 = await A.answer('대환 지금 5%인데 은행에서 4.2% 준대 3억 20년 남았어', E);
  check('알려 준 새 금리도 한 줄', r5.card && /알려 주신 새 금리 연 4\.2%/.test(txt(r5)));
  const r6 = await A.answer('대환대출 해볼까 지금 5.2%', E);
  check('금액 없음: 금리 차이만 + 금액 물음', r6.card && /1\.6%p 높아요/.test(r6.card.head) && /남은 대출금/.test(r6.next));

  /* ④ 되묻기·자료 없음·COFIX */
  const q0 = await A.answer('대출 갈아타기', E);
  check('지금 금리 없으면 되물음(예시 숫자 단추 없음)', q0.ask && /연 몇 %/.test(q0.ask.t) && !q0.ask.quick);
  const n0 = await A.answer('주담대 갈아타면 얼마 아껴? 4.8% 3억', E0);
  check('공시 자료 없음: 아직 금리 자료를 받기 전이에요(지어내지 않음)', n0.none && n0.card.head === '아직 금리 자료를 받기 전이에요' && !n0.card.nums.length);
  check('COFIX 자료 없음: 준비 중 한 줄', /COFIX\(변동금리 기준 지표\) 자료는 준비 중/.test(txt(r1)));
  const w1 = await A.answer('주담대 갈아타면 얼마 아껴? 4.8% 3억', EW);
  check('COFIX 자료 있음: 최근 달 값 한 줄', /COFIX\(신규취급액 기준\)는 2026년 11월 연 2\.84%/.test(txt(w1)));
  check('이상한 자료 모양은 자료 없음으로', (await A.answer('대환 4.8% 3억', { fssLoans: () => Promise.resolve({ collected: 'x', mortgage: {} }) })).none === 1);
  check('자료 함수 실패해도 멈추지 않음', (await A.answer('대환 4.8% 3억', { fssLoans: () => Promise.reject(new Error('x')) })).none === 1);

  /* ⑤ 연결 — 내 비서 규칙 경로·실제 AI 도구(news_rates)·갈아타기 화면 */
  const GJ = rd('assets/guide.js');
  check('guide.js: 갈아타기 점검 경로(뉴스·금리 경로 앞) · 되물은 뒤 10분 안 금리 답 이어 가기', GJ.indexOf("script('assets/asst-refi.js?v=1')") > 0 && GJ.indexOf("script('assets/asst-refi.js?v=1')") < GJ.indexOf('/* 오늘 부동산 뉴스·금리·오늘 거래') && /REFIP && Date\.now\(\) - REFIP < 600e3/.test(GJ));
  check('guide.js: 자료 창구에 COFIX 묶음(region/wide.json)', /wide: \(\) => getJ\('rwide', DATA \+ 'region\/wide\.json'\)/.test(GJ));
  const RT = rd('assets/asst-rule-tools.js');
  check('실제 AI 도구 news_rates 가 갈아타기 질문은 asst-refi 로', /M\(P, 'AREFI', 'JDJ_AREFI', '\.\/asst-refi\.js'\)/.test(RT) && RT.indexOf("'AREFI'") < RT.indexOf("const AN = M(P, 'ANEWS'"));
  const RTO = require('../assets/asst-rule-tools.js');
  if (RTO && RTO.make) {
    const T = RTO.make({ mods: { AREFI: A }, newsE: E, G: {}, D: {} });
    const o = await T.run('news', '주담대 갈아타면 얼마 아껴? 금리 4.8%, 3억, 25년 남았어').catch(e => ({ err: String(e) }));
    check('news_rates 도구 결과에 같은 머리글', o && o.ok && o.value && o.value.head === r1.card.head, o);
  }
  const RP = rd('loan/refi/index.html');
  check('갈아타기 화면: 새 대출 금리 칸 아래 공시 범위(금융상품한눈에 저장본)', /fss-rate-hint\.js\?v=2" data-kind="mortgage" data-input="nw" data-wrap="\.box" defer/.test(RP));
  const FH = require('../assets/fss-rate-hint.js');
  check('공시 범위 힌트(기존 계산) 그대로', FH.hint(F, 'mortgage').text === '참고: 현재 은행 주담대 공시 연 3.6~5.8%(공시 평균 4.45%)');

  /* ⑥ 개인정보 — 넣은 금리·금액을 보내거나 남기지 않음 */
  const SRC = rd('assets/asst-refi.js');
  check('asst-refi: 바깥 전송·저장 없음', !/(fetch\(|XMLHttpRequest|localStorage|sessionStorage|sendBeacon|jdjStat)/.test(SRC));
  const blk = GJ.slice(GJ.indexOf('/* 대출 갈아타기 점검(대표 12/12'), GJ.indexOf('/* 오늘 부동산 뉴스·금리·오늘 거래'));
  check('guide.js 갈아타기 경로: 통계에는 종류만(문장·금액 없음)', /stat\('guide_topic', \{ k: 'refi' \+ \(RA\.ask \? '_ask' : ''\) \}\)/.test(blk) && !/stat\([^)]*rq/.test(blk));

  console.log(`아이디어 ③ 대출 갈아타기 점검: ${pass} 통과 · ${fail} 실패`);
  process.exit(fail ? 1 : 0);
})();
