/* 은행 주담대·전세대출 공시 금리(금융감독원 금융상품한눈에 — 집예보 저장본 data/fss_loans.json, engine PR #314) 연결 시험
   내 비서 바로 답(assets/asst-news.js) · 대출 계산기 금리 칸 힌트(assets/fss-rate-hint.js) · 금리표(assets/loan-rates.js) · 서버 지시문(LLM_SYS 24·28)
   node tools/fss-rate-test.js — 바깥 호출 없음(고정 자료), 비용 0원 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const AN = require('../assets/asst-news.js'), HN = require('../assets/fss-rate-hint.js');
let ok = 0, bad = 0;
const check = (name, cond, info) => { if (cond) ok++; else { bad++; console.log('  실패:', name, info !== undefined ? JSON.stringify(info).slice(0, 500) : ''); } };

/* 엔진 fss_loans.public_doc 모양(요약 부분만) */
const FSS = {
  v: 1, collected: '2026-12-12', label: '금융감독원 금융상품한눈에 공시 기준', month: '202611', src: { nm: '금융감독원 금융상품한눈에', url: 'https://finlife.fss.or.kr/' },
  mortgage: { rows: [], sum: { basis: '은행 · 아파트 담보', banks: 3, by_type: { 고정: { n: 4, banks: 3, min: 3.62, max: 5.25, avg: 4.17 }, 변동: { n: 2, banks: 2, min: 4.1, max: 5.9, avg: null } },
    top: [{ company: '다라은행', product: '다라 주택담보대출', rate_type: '고정', min: 3.62, max: 4.95, avg: 4.02 }, { company: '가나은행', product: '가나 아파트담보대출', rate_type: '고정', min: 3.85, max: 5.25, avg: 4.31 }] } },
  rent: { rows: [], sum: { basis: '은행', banks: 1, by_type: { 변동: { n: 1, banks: 1, min: 3.41, max: 4.88, avg: 3.95 } }, top: [{ company: '가나은행', product: '가나 전세자금대출', rate_type: '변동', min: 3.41, max: 4.88, avg: 3.95 }] } }
};
const MK = { rate: { base: { v: 2.5, ym: '202611', chg: 0 }, mort: { v: 4.21, ym: '202610' } } };
const LR = { asof: '2026-12-11', per: '최근 1개월 실행분', src: { nm: '한국주택금융공사 전세자금대출 고객 특성별 금리 정보(공공데이터포털)', url: 'https://www.data.go.kr/data/15082044/openapi.do' },
  jeonse: [{ bank: '가은행', min: 2.1, max: 5, avg: 3.6, n: 120 }, { bank: '나은행', min: 2.5, max: 5.2, avg: 3.9, n: 80 }, { bank: '다은행', min: 2.8, max: 5.4, avg: 4.1, n: 40 }] };
const env = (o) => Object.assign({ today: '2026-12-12', market: async () => MK, loanRates: async () => LR, fssLoans: async () => FSS }, o || {});

(async () => {
  /* ① 질문 알아듣기 */
  [['주담대 금리 지금 얼마야', 'mrate'], ['주택담보대출 금리 얼마예요?', 'mrate'], ['주담대 제일 싼 은행 어디야', 'mrate'], ['전세대출 어디가 싸?', 'jrate'], ['전세대출 금리 은행별로 알려줘', 'jrate'],
    ['전세자금대출 최저 금리 알려줘', 'jrate'], ['기준금리 지금 얼마야?', 'rate']].forEach(([q, k]) => check(`알아듣기: ${q} → ${k}`, AN.topicOf(q) === k, AN.topicOf(q)));
  ['주담대 한도 얼마까지 돼?', '전세대출 받을 수 있어?', '금리 5%면 대출 얼마', '주담대 금리 오르면 이자 얼마', '전세대출 이자 계산해줘'].forEach(q => check(`금리 답 아님: ${q}`, AN.topicOf(q) !== 'mrate' && AN.topicOf(q) !== 'jrate', AN.topicOf(q)));

  /* ② 주담대: 공시 범위·유형별 가장 낮은 공시·은행 평균·낮은 은행 몇 곳·기준일·출처·주의 문장 */
  const m = await AN.answer('주담대 금리 지금 얼마야', env());
  check('주담대: 공시 범위 3.62~5.9%', m.kind === 'mrate' && /3\.62% ~ 5\.9%/.test(m.card.head), m.card.head);
  check('주담대: 유형별 가장 낮은 공시·은행 평균', m.card.nums.some(n => /고정금리 가장 낮은 공시/.test(n.k) && n.v === '3.62%' && /은행 평균 4\.17%/.test(n.s)), m.card.nums);
  check('주담대: 한국은행 실제 평균도 한 줄', m.card.nums.some(n => n.v === '4.21%'), m.card.nums);
  check('주담대: 최저 공시 낮은 은행 순', m.card.ex2[0][0].indexOf('다라은행') === 0 && m.card.ex2[0][1] === '3.62~4.95%', m.card.ex2);
  check('주담대: 기준일 표시(금융감독원 금융상품한눈에 공시 기준, 2026-12-12)', /금융감독원 금융상품한눈에 공시 기준, 2026-12-12/.test(m.card.asOf), m.card.asOf);
  check('주담대: 확정 제안 아님·신용·조건', /공시가 대출을 약속하는 것은 아니에요/.test(m.card.ex) && /신용/.test(m.card.ex), m.card.ex);
  check('주담대: 권유 말 없음', !/(사세요|추천|받으세요|가입하세요)/.test(JSON.stringify(m.card)));
  check('주담대: 원문 링크', m.links.some(l => l.href === 'https://finlife.fss.or.kr/'));

  /* ③ 전세대출: 주택금융공사 실행 금리 + 공시 범위 한 줄 / 공사 자료가 없으면 공시만 */
  const j = await AN.answer('전세대출 어디가 싸?', env());
  check('전세대출: 실행 평균 은행별(기존) + 공시 범위', j.kind === 'jrate' && /3\.6% ~ 4\.1%/.test(j.card.head) && j.card.nums.some(n => n.v === '3.41~4.88%'), j.card);
  check('전세대출: 두 출처 기준일', /한국주택금융공사/.test(j.card.asOf) && /금융상품한눈에 공시 기준, 2026-12-12/.test(j.card.asOf), j.card.asOf);
  const j2 = await AN.answer('전세대출 금리 은행별로 알려줘', env({ loanRates: async () => null }));
  check('전세대출: 공사 자료 없으면 공시만', !j2.none && /3\.41% ~ 4\.88%/.test(j2.card.head) && /공시 기준, 2026-12-12/.test(j2.card.asOf), j2.card);

  /* ④ 자료 없음 → 지어내지 않음 */
  const n1 = await AN.answer('주담대 금리 지금 얼마야', env({ fssLoans: async () => null, market: async () => null }));
  check('자료 없음(주담대): 아직 금리 자료를 받기 전이에요', n1.none && n1.card.head === '아직 금리 자료를 받기 전이에요' && !n1.card.nums.length, n1.card);
  const n2 = await AN.answer('주담대 금리 지금 얼마야', env({ fssLoans: async () => { throw new Error('404'); } }));
  check('공시 파일 없음 → 한국은행 카드 + 공시는 받기 전', /2\.5%/.test(n2.card.head) && /아직 금리 자료를 받기 전이에요/.test(n2.card.ex), n2.card);
  const n3 = await AN.answer('주담대 금리 얼마예요?', env({ fssLoans: async () => ({ collected: '2026-12-12', mortgage: { rows: [], sum: { by_type: {} } } }) }));
  check('빈 공시 파일 → 공시 숫자 없음', !/공시 금리는 연/.test(n3.card.head), n3.card.head);
  const n4 = await AN.answer('전세대출 어디가 싸?', env({ loanRates: async () => null, fssLoans: async () => null }));
  check('자료 없음(전세대출): 아직 금리 자료를 받기 전이에요', n4.none && n4.card.head === '아직 금리 자료를 받기 전이에요', n4.card);

  /* ⑤ 계산기 금리 칸 힌트 */
  const h = HN.hint(FSS, 'mortgage');
  check('힌트: 주담대 공시 범위·공시 평균', /은행 주담대 공시 연 3\.62~5\.9%\(공시 평균 4\.17%\)/.test(h.text), h);
  check('힌트: 기준일·출처·주의', /금융감독원 금융상품한눈에 공시 기준, 2026-12-12 · 2026년 11월 공시/.test(h.src) && /확정 제안이 아니에요/.test(h.src), h.src);
  check('힌트: 넣기 값 = 공시 평균', h.fill === 4.17, h.fill);
  check('힌트(both): 주담대·전세대출 둘 다', /주담대/.test(HN.hint(FSS, 'both').text) && /전세대출 공시 연 3\.41~4\.88%/.test(HN.hint(FSS, 'both').text));
  check('힌트: 자료 없음·빈 파일·날짜 없음 → 그리지 않음', HN.hint(null, 'mortgage') === null && HN.hint({ collected: '2026-12-12' }, 'rent') === null && HN.hint(Object.assign({}, FSS, { collected: '' }), 'mortgage') === null);
  const hs = rd('assets/fss-rate-hint.js');
  check('힌트: 저장본만 읽음(금융감독원 직접 호출 없음)', /data\/fss_loans\.json/.test(hs) && !/finlifeapi/.test(hs));
  check('힌트: 넣은 값을 자동으로 바꾸지 않음(단추를 눌렀을 때만)', /addEventListener\('click'/.test(hs) && !/inp\.value = [^;]+;\s*\}\);\s*\}\s*var wrap/.test(hs));
  [['loan/index.html', 'both'], ['buy/index.html', 'mortgage'], ['switch/index.html', 'mortgage'], ['plan/index.html', 'mortgage'], ['villa/calc/index.html', 'mortgage']].forEach(([p, k]) =>
    check(`계산기 ${p}: 금리 칸 + 힌트 스크립트(${k})`, /id="rate"/.test(rd(p)) && new RegExp(`fss-rate-hint\\.js\\?v=1" data-kind="${k}" data-input="rate" defer`).test(rd(p))));

  /* ⑥ 금리표·서버 지시문·화면 자료 창구 */
  const lrs = rd('assets/loan-rates.js');
  check('금리표: 주담대는 금융상품한눈에 출처·기준일 따로(msrc·masof·mmonth)', /D\.msrc/.test(lrs) && /D\.masof/.test(lrs) && /D\.mmonth/.test(lrs) && /확정 제안이 아니고/.test(lrs));
  check('화면 guide.js: 자료 창구에 fss_loans.json', /fssLoans: \(\) => getJ\('fssl', DATA \+ 'fss_loans\.json'\)/.test(rd('assets/guide.js')));
  const gs = rd('tools/agent-backend.gs'), sys = (/const LLM_SYS = \[[\s\S]*?\]\.join/.exec(gs) || [''])[0];
  check('서버 LLM_SYS 24: 주담대·전세대출 금리 → news_rates', /주담대·전세대출 금리\(은행 공시 범위/.test(sys));
  check('서버 LLM_SYS 28: 기준일·출처·확정 제안 아님·권유 금지·자료 없음 문장', /'28\. 대출 금리는 news_rates/.test(sys) && /확정 제안이 아니며/.test(sys) && /특정 은행·상품을 권하지 않고/.test(sys) && /아직 금리 자료를 받기 전이에요/.test(sys));
  check('화면 문구: 다른 부동산 앱·업체 이름 없음', !/(직방|호갱노노|리치고|아실|밸류맵|다방|네이버\s*부동산)/.test(rd('assets/fss-rate-hint.js') + rd('assets/asst-news.js')));

  console.log(`fss-rate(은행 공시 금리 — 내 비서·계산기): ${ok} 통과 · ${bad} 실패`);
  process.exit(bad ? 1 : 0);
})();
