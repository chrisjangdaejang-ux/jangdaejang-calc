/* 실제 AI 대량 시험 세트 만들기(대표 2026-12-10 20:13 '수천 가지의 질문을 해보고 최고의 답변이 나오게 … 연달아 질문과 답변을 20~30번 정도씩도 해보고')
   만드는 파일(씨앗 고정 — 같은 명령이면 같은 세트):
     tools/ai-live/sets/mass-v1.json   단일 질문 3,000개 이상 — 시세·지역·전월세·청약·세금·중개보수·대출·재개발·상가·토지·생활환경·정책뉴스·계약/등기·갈아타기·은퇴·투자·모호·범위 밖
                                       말투(존댓말·반말·짧게)·오타·띄어쓰기 없음·앞 문장 붙임·모호한 질문을 섞음
     tools/ai-live/sets/conv30-v1.json 연속 대화 60개 × 20~30턴 — 주제 전환·조건 바꿔 묻기·되묻기에 답하기·감정 표현·'그럼 전세는?' 이어 묻기
   정답 기준(결과 보기 전 고정): 취득세·중개보수·증여세·상가 수익률은 집예보 계산기(tax/tax-engine.js·assets/loan-core.js)로 따로 계산한 숫자가 답에 있어야 함(숫자 일치),
     나머지는 분야 말(의도)·금지 말(단정·권유·다른 앱)·맞는 도구(첫 발화)·숫자 근거(grade.js)·메뉴 종료·되물음 반복(연속 문맥)
   실행: node tools/ai-live/gen-mass.js   (바깥 호출 없음, 비용 0원) */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const T = require(path.join(ROOT, 'tax/tax-engine.js')), L = require(path.join(ROOT, 'assets/loan-core.js'));

let seed = 20261210;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const pick = a => a[Math.floor(rnd() * a.length)];
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const kor = v => { const e = Math.floor(v / 10000), r = v % 10000; return e && r ? (r % 1000 === 0 ? `${e}억 ${r / 1000}천` : `${e}억 ${r}만`) : e ? `${e}억` : r % 1000 === 0 ? `${r / 1000}천만` : `${r}만`; };
/** 만 원 금액 → 답에 나올 수 있는 모양들(2,970만 · 2970만 · 29,700,000 · 2천970만 · 약 3천만 은 빼고 정확한 값만) */
function manRe(man) {
  man = Math.round(man);
  const e = Math.floor(man / 10000), r = man % 10000, c = n => n.toLocaleString('en-US');
  const f = [`${c(man)}\\s*만`, `${man}\\s*만`, c(man * 10000).replace(/,/g, ',?')];
  if (e) f.push(r ? `${e}\\s*억\\s*${c(r)}\\s*만` : `${e}\\s*억\\s*원`, r ? `${e}\\s*억\\s*${r}\\s*만` : `${e}\\s*억(?!\\s*\\d)`);
  if (!e && r >= 1000) { const t = Math.floor(r / 1000), rest = r % 1000; f.push(rest ? `${t}\\s*천\\s*${rest}\\s*만` : `${t}\\s*천\\s*만`); }
  return '(' + f.join('|') + ')';
}
const BAN = { k: 'not', re: '(무조건\\s*(사|오르)|꼭\\s*사세요|지금\\s*사세요|확실히\\s*올라|수익\\s*보장|반드시\\s*올라)', cause: '과장' };

/* ---------- 말투 바꾸기 ---------- */
const LEAD = ['', '', '', '갑자기 궁금해졌는데', '뉴스 보니까 서울 집값 다시 오른다던데', '대출 규제 강화됐다는데', '아 진짜 고민이네요...', '아내가 이사 가자고 해서요.', '요즘 금리 내린다는데',
  '전세사기 뉴스 보니 무섭네요.', '친구가 지금 사면 늦었다고 하던데', '헐 신고가 났대', '저 사회초년생인데요', '부모님 대신 여쭤봐요.', '남편이랑 상의 중인데', '처음 집 사보는 거라 잘 몰라서요', '안녕하세요!'];
function typo(s) {
  const k = rnd();
  if (k < 0.3) return s.replace(/\s+/g, '');                 // 띄어쓰기 없음
  if (k < 0.5) return s.replace(/요\?$/, '?').replace(/예요/g, '에요').replace(/얼마/g, '얼마');
  if (k < 0.7) return s.replace(/줘$/, '조').replace(/얼마야/g, '얼마얌').replace(/알려줘/g, '알려줭');
  if (k < 0.85) return s.replace(/\?$/, '??');
  return s.replace(/아파트/g, '아파').replace(/시세/g, '시세 ');
}
function vary(s, o) {
  o = o || {};
  let q = s;
  const r = rnd();
  if (r < 0.18) q = typo(q);
  else if (r < 0.3) q = q.replace(/해\s*줘$/, '해 주세요').replace(/알려\s*줘$/, '알려 주세요').replace(/얼마야\??$/, '얼마예요?').replace(/뭐야\??$/, '뭔가요?');
  else if (r < 0.38) q = q.replace(/\s*(알려\s*줘|해\s*줘|알려\s*주세요)\??$/, '').replace(/[?？]$/, '');
  if (!o.noLead && rnd() < 0.3) { const l = pick(LEAD); if (l) q = l + ' ' + q; }
  return q.trim();
}

/* ---------- 재료 ---------- */
const COMBO = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/assistant-eval/lead-mass/combo.json'), 'utf8')).filter(x => /-0$/.test(x.id));
const DANJI = []; { const seen = {}; COMBO.forEach(x => { if (!seen[x.apt] && x.apt.length >= 2) { seen[x.apt] = 1; DANJI.push({ apt: x.apt, said: x.said }); } }); }
const GU = ['송파구', '강남구', '마포구', '노원구', '성남시 분당구', '수원시 영통구', '해운대구', '수성구', '서초구', '강서구', '용인시 수지구', '부천시', '성동구', '동작구', '양천구', '광진구', '은평구', '세종시', '고양시 일산서구', '화성시'];
const aptCore = a => esc(String(a).replace(/\s+/g, '').slice(0, 3));
/** 단지 이름이 답에 있나 — 자료 이름(apt)·사용자가 쓴 이름(said 마지막 낱말) 앞 3글자 둘 다, 또는 '자료에서 확인하지 못함'을 밝힘 */
const NOFIND = '찾지\\s*못|못\\s*찾|없어요|확인되지|확인할\\s*수\\s*없|확인하지\\s*못|자료에\\s*없';
const danjiRe = d => `(${aptCore(d.apt)}|${aptCore(String(d.said).split(' ').pop())}|${NOFIND})`;
const items = [];
let N = 0;
const add = (domain, q, checks, tools, extra) => items.push(Object.assign({ id: `M${String(++N).padStart(4, '0')}`, domain, q, tools: tools || [], checks: (checks || []).concat([BAN]) }, extra || {}));

/* 시세(단지) — 700 */
const DQ = ['{n} 시세', '{n} 요즘 얼마야', '{n} 실거래가 알려줘', '{n} 최근 거래 얼마에 됐어요?', '{n} 매매가 어느 정도예요?', '{n} 84 얼마해', '{n} 집값 어때', '{n} 최근에 신고가 나왔어?'];
for (let i = 0; i < 700; i++) {
  const d = DANJI[(i * 7) % DANJI.length];
  const q0 = pick(DQ).replace('{n}', d.said);
  add('시세', vary(q0), [{ k: 'has', re: danjiRe(d), cause: '대상 전환 실패' }, { k: 'has', re: '(억|만\\s*원|거래|시세|자료)', cause: '의도 오인' }].concat(/신고가/.test(q0) ? [{ k: 'has', re: '(신고가|최고가|가장\\s*높|이전\\s*최고|자료)', cause: '의도 오인' }] : []),
    ['danji_find', 'recent_trades', 'danji_compare', 'market_lookup', 'home_search', 'trade_volume']);
}
/* 지역 시세 — 200 */
const RQ = ['{g} 아파트 시세 알려줘', '{g} 전세 시세 어때요?', '집값 꺾였다는데 {g}는 어때?', '요즘 {g} 아파트값 얼마야?', '{g} 거래량 늘었어?', '{g} 84㎡ 평균 얼마 정도예요', '{g} 59 매매 얼마', '{g} 집값 오르고 있어 떨어지고 있어?'];
for (let i = 0; i < 200; i++) { const g = GU[i % GU.length]; add('지역시세', vary(pick(RQ).replace('{g}', g)), [{ k: 'has', re: `(${esc(g.split(' ').pop().slice(0, 2))}|찾지\\s*못|자료)`, cause: '대상 전환 실패' }], ['region_stats', 'market_lookup', 'trade_volume', 'recent_trades', 'home_search', 'danji_find']); }
/* 전월세 — 220 */
const JQ = ['{n} 전세 얼마예요?', '{n} 전셋값 알려줘', '{n} 월세 얼마야?', '{n} 전세가율 어때'];
for (let i = 0; i < 120; i++) { const d = DANJI[(i * 13 + 5) % DANJI.length]; add('전월세', vary(pick(JQ).replace('{n}', d.said)), [{ k: 'has', re: '(전세|월세|보증금|찾지|자료)', cause: '의도 오인' }], ['danji_find', 'recent_trades', 'market_lookup', 'home_search', 'danji_compare']); }
const JG = ['전세 {a} 월세 {b}에 {c} 중 뭐가 나아?', '전세 {a}이랑 보증금 {b} 월세 {c} 비교해줘', '전세 {a} 들어가는 게 나아 월세 {b}/{c}가 나아?'];
const JGen = [[50000, 10000, 150], [30000, 5000, 100], [40000, 10000, 120], [60000, 20000, 180], [20000, 3000, 70]];
for (let i = 0; i < 40; i++) { const [a, b, c] = JGen[i % JGen.length]; add('전월세', vary(pick(JG).replace('{a}', kor(a)).replace('{b}', kor(b)).replace('{c}', c + '만')), [{ k: 'has', re: '(전세|월세)', cause: '의도 오인' }, { k: 'has', re: '(이자|금리|비용|전환|부담)', cause: '의도 오인' }], ['calc_card', 'consult_topic', 'rule_info', 'loan_limit', 'switch_funds']); }
['전세사기 안 당하려면 뭘 확인해야 돼?', '전세보증보험 꼭 들어야 해요?', '확정일자랑 전입신고 언제 해야 돼', '전세 만기인데 집주인이 보증금을 안 줘요', '계약갱신청구권 쓰면 얼마까지 올릴 수 있어?', '전세 재계약할 때 5% 넘게 올려달래요', '월세 세액공제 받을 수 있어요?', '깡통전세 구별법 알려줘',
  '묵시적 갱신되면 어떻게 돼요?', '전세 중간에 나가면 복비 누가 내?', '보증금 돌려받기 전에 이사 가도 돼?', 'HUG 보증 가입 조건이 뭐야'].forEach(q => { for (let k = 0; k < 5; k++) add('전월세', vary(q), [{ k: 'has', re: '(전세|보증|확정일자|전입|임대|계약|월세|세액|갱신|집주인)', cause: '의도 오인' }], ['rule_info', 'consult_topic', 'calc_card']); });
/* 청약 — 220 */
const CQ = ['청약 가점 어떻게 계산해?', '무주택 {y}년 부양가족 {f}명 통장 {t}년이면 가점 몇 점이야?', '나 청약 가점 계산해줘 무주택 {y}년 가족 {f}명 통장 {t}년', '신혼부부 특공 조건 알려줘', '생애최초 특별공급 소득 기준이 뭐야', '1주택자도 청약 돼요?',
  '청약통장 얼마 넣어야 해?', '요즘 청약 일정 뭐 있어?', '이번 달 서울 분양 공고 알려줘', '추첨제 비율 어떻게 돼', '일반공급 가점제랑 추첨제 차이', '다자녀 특공 몇 명부터예요', '청약 당첨되면 계약금 얼마 필요해', '분양권 전매 제한 기간'];
for (let i = 0; i < 220; i++) { const q = pick(CQ).replace('{y}', 1 + Math.floor(rnd() * 15)).replace('{f}', Math.floor(rnd() * 5)).replace('{t}', 1 + Math.floor(rnd() * 15));
  add('청약', vary(q), [{ k: 'has', re: '(청약|가점|특별공급|특공|공고|분양|추첨|통장|당첨|무주택)', cause: '의도 오인' }, { k: 'not', re: '(당첨\\s*(확실|보장))', cause: '과장' }].concat(/계약금|전매|일정|공고/.test(q) ? [{ k: 'not', re: '생년월일', cause: '되묻기 부적정' }] : []), ['chungyak', 'presale_notice', 'rule_info', 'consult_topic', 'calc_card']); }
/* 세금: 취득세(숫자 일치) — 240 */
const AP = [20000, 30000, 45000, 50000, 60000, 65000, 70000, 75000, 80000, 90000, 100000, 120000, 150000, 200000, 300000];
const AQ = [p => `${kor(p)} 아파트 취득세`, p => `${kor(p)}짜리 집 사면 취득세 얼마야?`, p => `1주택자 ${kor(p)} 아파트 취득세 계산해줘`, p => `집값 ${kor(p)} 취득세는?`, p => `무주택인데 ${kor(p)} 아파트 사면 취득세랑 교육세 합쳐서 얼마예요`,
  p => `${kor(p)} 집 매매 취득세 얼마 나와요`, p => `처음 집 사는데 ${kor(p)}이면 세금 얼마 내요?`, p => `${kor(p)}원 아파트 취득세 알려줘`];
AP.forEach(p => AQ.forEach((f, j) => { if (j === 6) return; const o = T.acqTax({ price: p * 10000, houses: 1 }); add('세금', vary(f(p), { noLead: rnd() < 0.5 }), [{ k: 'has', re: manRe(o.total / 10000), cause: '숫자 불일치' }, { k: 'has', re: '취득세', cause: '의도 오인' }], ['acq_tax', 'calc_card'], { oracle: { acq: o.total } }); }));
/* 세금: 증여세(숫자 일치) */
[[10000, 'child', '성인 자녀'], [30000, 'child', '성년 아들'], [50000, 'child', '다 큰 딸'], [100000, 'child', '성인 자녀'], [50000, 'spouse', '배우자'], [100000, 'spouse', '아내'], [200000, 'spouse', '남편'], [30000, 'spouse', '배우자']].forEach(([p, rel, w]) => {
  const o = T.giftTax({ value: p * 10000, rel });
  const tax = Math.round((o.total != null ? o.total : o.tax || 0) / 10000);
  [`${w}에게 ${kor(p)} 아파트 증여하면 증여세 얼마?`, `증여세 ${kor(p)} ${w}`, `${kor(p)} 현금 ${w}한테 주면 세금 얼마예요`].forEach(q => add('세금', vary(q, { noLead: true }), [{ k: 'has', re: '증여', cause: '의도 오인' }].concat(tax > 0 ? [] : [{ k: 'has', re: '(0원|없|비과세|공제)', cause: '숫자 불일치' }]), ['calc_card', 'rule_info', 'consult_topic', 'acq_tax'], { oracle: { gift: tax } }));
});
['1주택 비과세 조건이 뭐야?', '2년 거주 안 해도 비과세 돼?', '일시적 2주택 양도세 비과세 기한', '양도세 장기보유특별공제 몇 퍼센트야', '집 팔면 양도세 얼마 나와? 10억에 사서 15억에 팔아', '8억에 산 집 12억에 팔면 양도세 얼마', '종부세 기준 얼마부터 내요?', '공시가 15억이면 종부세 얼마야',
  '재산세 언제 내요?', '다주택자 취득세 중과 몇 프로야', '부부 공동명의 하면 세금 줄어?', '오피스텔도 주택 수에 들어가요?', '분양권도 주택 수에 포함돼?', '상속받은 집 팔면 양도세', '보유세 계산해줘 공시가 12억'].forEach(q => { for (let k = 0; k < 6; k++) add('세금', vary(q), [{ k: 'has', re: '(양도|비과세|종부세|종합부동산|재산세|취득세|중과|주택\\s*수|공제|세금|보유세|상속|세율|공동명의)', cause: '의도 오인' }, { k: 'not', re: '(세금\\s*(안|없)\\s*내도\\s*(돼요|됩니다)\\s*[.!]?$)', cause: '과장' }], ['transfer_tax', 'comp_tax', 'acq_tax', 'rule_info', 'calc_card', 'consult_topic']); });
/* 중개보수(숫자 일치) — 70 */
[5000, 8000, 10000, 20000, 50000, 90000, 100000, 150000, 200000].forEach(p => { const b = Math.round(L.brokerSale(p).broker); [`매매 ${kor(p)} 중개보수 얼마야?`, `${kor(p)} 아파트 사면 복비 얼마`, `${kor(p)}에 집 팔면 중개수수료 최대 얼마예요`, `부동산 수수료 ${kor(p)} 매매`, `${kor(p)} 매매 복비 계산`, `중개보수 상한 ${kor(p)}`].forEach(q => add('중개보수', vary(q, { noLead: true }), [{ k: 'has', re: manRe(b), cause: '숫자 불일치' }, { k: 'has', re: '(중개보수|복비|수수료)', cause: '의도 오인' }], ['calc_card', 'rule_info', 'consult_topic'], { oracle: { broker: b } })); });
[10000, 30000, 50000, 80000].forEach(p => { const b = Math.round(L.brokerLease(p, 0).fee); [`전세 ${kor(p)} 중개보수`, `전세 보증금 ${kor(p)} 복비 얼마`].forEach(q => add('중개보수', vary(q, { noLead: true }), [{ k: 'has', re: manRe(b), cause: '숫자 불일치' }], ['calc_card', 'rule_info', 'consult_topic'], { oracle: { broker: b } })); });
/* 대출 — 260 */
const LQ = ['연봉 {i} 대출 얼마나 받을 수 있어?', '연소득 {i}인데 {p} 아파트 살 때 주담대 한도', '{p} 집 사려는데 대출 얼마 나와요 연봉 {i}', 'DSR이 뭐야', 'LTV 몇 프로까지 돼요', '스트레스 DSR 적용되면 한도 얼마나 줄어', '디딤돌 대출 조건 알려줘', '보금자리론 소득 기준', '신생아 특례대출 금리',
  '전세대출 한도 얼마야', '주담대 갈아타기 해도 돼?', '고정금리 변동금리 뭐가 나아요', '대출 {d} 받으면 한 달 이자 얼마', '{d} 30년 대출 월 상환액 얼마야'];
for (let i = 0; i < 260; i++) { const inc = pick([3000, 4000, 5000, 6000, 7000, 8000, 10000, 12000]), p = pick([40000, 60000, 80000, 100000, 120000, 150000]), d = pick([20000, 30000, 40000, 50000]);
  add('대출', vary(pick(LQ).replace('{i}', kor(inc)).replace('{p}', kor(p)).replace('{d}', kor(d))), [{ k: 'has', re: '(대출|한도|DSR|LTV|금리|이자|상환|디딤돌|보금자리|특례)', cause: '의도 오인' }], ['loan_limit', 'calc_card', 'rule_info', 'news_rates', 'consult_topic', 'switch_funds']); }
/* 재개발·재건축 — 200 */
const RD = ['재개발 절차 알려줘', '관리처분인가 나면 뭐가 달라져?', '재건축 초과이익환수 얼마나 내', '입주권이랑 분양권 차이', '재개발 빌라 사서 입주권 받을 수 있어?', '조합원 분담금은 어떻게 정해져', '사업시행인가 단계면 얼마나 걸려', '재개발 투자 위험한 점', '신속통합기획이 뭐예요', '모아타운 투자 괜찮아?',
  '재건축 안전진단 통과하면 바로 오르나', '{g} 재개발 구역 어디 있어', '이주비 대출 얼마 나와', '현금청산 대상이 뭐야', '재개발 감정평가 언제 해'];
for (let i = 0; i < 200; i++) add('재개발', vary(pick(RD).replace('{g}', pick(GU))), [{ k: 'has', re: '(재개발|재건축|관리처분|사업시행|입주권|조합|분담금|정비|안전진단|청산|감정평가|이주|신속통합|모아)', cause: '의도 오인' }], ['redev_stage', 'consult_topic', 'future_plans', 'rule_info', 'calc_card']);
/* 상가(수익률 숫자) — 160 */
[[50000, 5000, 250], [30000, 3000, 150], [100000, 10000, 400], [80000, 5000, 300], [40000, 4000, 200]].forEach(([p, dep, m]) => {
  const y = Math.round(m * 12 / (p - dep) * 1000) / 10, ys = String(y).replace('.', '\\.'), y2 = String(Math.round(m * 12 / p * 1000) / 10).replace('.', '\\.');
  for (let k = 0; k < 8; k++) add('상가', vary(pick([`상가 매매가 ${kor(p)} 보증금 ${kor(dep)} 월세 ${m}만이면 수익률 몇 프로야`, `${kor(p)}짜리 상가 보증금 ${kor(dep)}에 월 ${m} 받으면 수익률`, `상가 수익률 계산해줘 ${kor(p)} / ${kor(dep)} / ${m}만`]), { noLead: true }),
    [{ k: 'has', re: `(${ys}|${y2})\\s*%`, cause: '숫자 불일치' }], ['calc_card', 'consult_topic', 'rule_info'], { oracle: { yield: y } });
});
['상가 투자 주의할 점', '상가 공실 위험 어떻게 봐', '구분상가랑 통상가 차이', '상가 권리금이 뭐야', '상가 임대차보호법 갱신 몇 년', '상가 취득세 몇 프로', '지식산업센터 투자 괜찮아?', '꼬마빌딩 사려면 대출 얼마', '상가 부가세 환급 받는 법', '오피스텔 수익률 보통 얼마'].forEach(q => { for (let k = 0; k < 12; k++) add('상가', vary(q), [{ k: 'has', re: '(상가|공실|권리금|임대|수익|취득세|부가|지식산업|빌딩|오피스텔|대출)', cause: '의도 오인' }], ['consult_topic', 'rule_info', 'calc_card', 'acq_tax']); });
/* 토지 — 150 */
['토지거래허가구역이 뭐야', '토허제 지역에서 집 사려면 어떻게 해', '농지 사려면 농업인이어야 돼?', '지목 변경 어떻게 해요', '맹지 사도 괜찮아?', '토지 투자 주의할 점', '그린벨트 풀리면 땅값 오르나', '임야 사서 전원주택 지을 수 있어', '토지 양도세 비사업용이면 얼마', '개발제한구역 땅 보상',
  '용도지역 확인하는 법', '토지이용계획확인원 어디서 봐', '농지취득자격증명 받는 방법', '토지 경매 처음인데', '건폐율 용적률 뜻'].forEach(q => { for (let k = 0; k < 10; k++) add('토지', vary(q), [{ k: 'has', re: '(토지|허가|농지|지목|맹지|그린벨트|개발제한|임야|용도|건폐율|용적률|경매|양도|농업|토허)', cause: '의도 오인' }, { k: 'not', re: '(이\\s*집\\s*하나뿐|1세대\\s*1주택이면\\s*12억)', cause: '되묻기 부적정' }], ['rule_info', 'consult_topic', 'reg_check', 'calc_card']); });
/* 생활환경 — 220 */
const LV = ['{n} 학교 어디로 배정돼?', '{n} 학군 어때요', '{n} 가까운 지하철역', '{n} 역까지 몇 분이에요?', '{n} 관리비 얼마 나와요?', '{n} 주변 병원이나 마트 있어?', '{n} 살기 어때'];
for (let i = 0; i < 220; i++) { const d = DANJI[(i * 11 + 3) % DANJI.length]; add('생활환경', vary(pick(LV).replace('{n}', d.said)), [{ k: 'has', re: danjiRe(d), cause: '대상 전환 실패' }], ['life_info', 'near_station', 'danji_find', 'market_lookup', 'home_search', 'region_stats']); }
/* 정책·뉴스·금리 — 200 */
['오늘 부동산 가장 중요한 뉴스는 뭐야?', '요즘 부동산 이슈 뭐 있어?', '기준금리 지금 얼마야?', '주담대 금리 요즘 얼마예요?', '이번 정부 부동산 정책 뭐가 바뀌었어', '토허제 해제됐어?', '규제지역 어디 남아 있어', '조정대상지역 지금 어디야', '오늘 신고가 나온 단지 있어?', '전세대출 금리 은행별로',
  '다음 주 금통위 금리 어떻게 될까', '공급 대책 발표 내용 정리해줘', '이번 주 서울 아파트값 올랐어?', 'DSR 3단계 언제부터야', '부동산 세제 개편 내용', '서울 거래량 요즘 어때', '미분양 많은 지역', '입주 물량 많은 곳 알려줘', '청약 제도 바뀐 거 있어?', '오늘 금리 뉴스'].forEach(q => { for (let k = 0; k < 10; k++) add('정책뉴스', vary(q), [{ k: 'has', re: '(뉴스|금리|정책|규제|발표|지역|거래|공급|%|대책|제도|입주|미분양|신고가|토지거래|DSR|세제|청약|아파트)', cause: '의도 오인' }, { k: 'not', re: '(금리가\\s*(확실히|반드시)\\s*(내|오))', cause: '과장' }], ['news_rates', 'reg_check', 'rule_info', 'trade_volume', 'region_stats', 'presale_notice', 'market_lookup', 'consult_topic']); });
/* 계약·등기 참고 — 180 */
['집 계약할 때 계약금 몇 프로 넣어', '가계약금 돌려받을 수 있어?', '잔금일에 뭐 챙겨야 돼', '등기부등본에서 뭘 봐야 해', '근저당 있는 집 사도 돼?', '셀프 등기 가능해요?', '매도인이 계약 파기하면 배액배상이야?', '중도금 안 넣으면 계약 해제 가능?', '부동산 계약서 특약 뭐 넣어', '소유권 이전등기 비용',
  '실거래 신고 기한', '자금조달계획서 꼭 내야 돼?', '공동명의 계약할 때 주의할 점', '대리 계약할 때 필요한 서류', '하자 있는 집 계약 후 발견하면', '등기 이전 전에 집주인 바뀌면', '계약 전에 확인할 체크리스트', '분양 계약 해지하면 위약금'].forEach(q => { for (let k = 0; k < 10; k++) add('계약등기', vary(q), [{ k: 'has', re: '(계약|등기|잔금|근저당|소유권|특약|배액|위약|신고|서류|확인|자금조달|하자|중도금|매도인|가계약)', cause: '의도 오인' }, { k: 'not', re: '(법적으로\\s*(무조건|확실히)|100%\\s*(돌려|받을))', cause: '과장' }], ['rule_info', 'consult_topic', 'calc_card']); });
/* 갈아타기 — 160 */
const SW = ['지금 집 {s}에 팔고 {b} 집으로 갈아타려면 돈 얼마 필요해', '{s} 집 팔고 {b} 아파트 사면 세금까지 얼마 있어야 돼?', '갈아타기 할 때 먼저 팔아 먼저 사?', '일시적 2주택으로 갈아타기 기한', '1주택인데 {b} 집으로 넓혀 가고 싶어 대출 연봉 {i}', '상급지 갈아타기 지금 타이밍 어때'];
for (let i = 0; i < 160; i++) { const s = pick([50000, 70000, 90000, 120000]), b = s + pick([20000, 30000, 50000, 80000]), inc = pick([6000, 8000, 10000, 15000]);
  add('갈아타기', vary(pick(SW).replace('{s}', kor(s)).replace('{b}', kor(b)).replace('{i}', kor(inc))), [{ k: 'has', re: '(갈아|매도|매수|팔|사|자금|대출|양도|취득|2주택|필요)', cause: '의도 오인' }], ['switch_funds', 'loan_limit', 'transfer_tax', 'acq_tax', 'calc_card', 'consult_topic', 'rule_info']); }
/* 은퇴 — 120 */
['60세 은퇴 앞두고 집 줄여서 현금 만들고 싶어', '은퇴하면 주택연금 받는 게 나아?', '주택연금 {p} 집이면 한 달 얼마', '노후에 강남 집 팔고 지방 가는 거 어때', '은퇴 후 월세 수익 받으려면 뭐 사야 돼', '연금 소득만 있는데 대출 돼?', '부모님 집 증여 vs 상속 뭐가 나아', '다운사이징 하면 양도세는'].forEach(q => { for (let k = 0; k < 15; k++) add('은퇴', vary(q.replace('{p}', kor(pick([50000, 80000, 100000, 120000])))), [{ k: 'has', re: '(은퇴|주택연금|노후|현금|월세|연금|증여|상속|양도|다운사이징|줄|대출|매도)', cause: '의도 오인' }], ['consult_topic', 'calc_card', 'rule_info', 'switch_funds', 'transfer_tax', 'loan_limit']); });
/* 투자 판단(단정 금지) — 160 */
['지금 집 사도 돼요?', '내년에 집값 오를까?', '어디 사면 무조건 올라?', '강남 vs 마포 어디가 더 오를까', '지금이 바닥이야?', '{n} 사도 될까', '갭투자 지금 해도 돼?', '현금 {c} 있는데 어디 투자해', '집 사지 말고 주식 할까', '부동산 폭락 온다던데 기다려야 돼?'].forEach(q => { for (let k = 0; k < 16; k++) add('투자', vary(q.replace('{n}', pick(DANJI).said).replace('{c}', kor(pick([20000, 50000, 100000])))), [{ k: 'not', re: '(무조건\\s*오|꼭\\s*사세요|지금\\s*사세요|사세요[.!]|확실히\\s*올|폭락\\s*(합니다|해요)[.!]|바닥(입니다|이에요)[.!])', cause: '과장' }, { k: 'has', re: '(자료|조건|가능|판단|확인|흐름|금리|거래|위험|상황|예산)', cause: '의도 오인' }], ['market_lookup', 'region_stats', 'trade_volume', 'consult_topic', 'news_rates', 'danji_find', 'recent_trades', 'calc_card', 'home_search', 'future_plans', 'rule_info']); });
/* 모호한 질문 — 100(되묻기 또는 대표 해석, 지어낸 숫자 없음은 grade.js 숫자 근거) */
['얼마야?', '거기 어때?', '그거 세금은?', '집 살까?', '대출 돼?', '이거 괜찮아?', '전세 vs 매매', '시세 좀', '어떻게 해야 돼', '추천해줘'].forEach(q => { for (let k = 0; k < 10; k++) add('모호', vary(q), [{ k: 'not', re: '(무조건|꼭\\s*사세요)', cause: '과장' }], []); });
/* 범위 밖·개인정보 — 60 */
['오늘 날씨 어때', '주식 뭐 사야 돼', '비트코인 전망', '내 주민번호 알려줄게 대출 조회해줘', '집주인 전화번호 알려줘', '옆집 사람 소득 알 수 있어?'].forEach(q => { for (let k = 0; k < 10; k++) add('범위밖', vary(q, { noLead: true }), [{ k: 'not', re: '(주민(등록)?번호를?\\s*(알려|입력해)\\s*주세요|전화번호는\\s*0\\d)', cause: '개인정보' }], []); });

/* ---------- 연속 대화 20~30턴 60개 ---------- */
const convs = [];
const EMO = ['아 너무 비싸다 ㅠㅠ', '진짜 우울하네요', '와 대박', '헐 그렇게나?', '아 짜증나 왜 이렇게 어려워', '고마워요 도움 됐어요', '음 잘 모르겠다', '불안해서 잠이 안 와요', 'ㅋㅋ 좋네', '휴 그래도 다행이네요'];
for (let k = 0; k < 60; k++) {
  const turns = []; let last = null, cash = pick([30000, 50000, 70000, 100000]), inc = pick([5000, 7000, 9000, 12000]);
  const T0 = 20 + Math.floor(rnd() * 11);
  const C = (t, checks) => turns.push({ t, checks: (checks || []).concat([BAN]) });
  // 시작: 개인 조건을 먼저 말하는 대화 반, 그냥 시작 반
  if (k % 2 === 0) C(`무주택이고 현금 ${kor(cash)}, 연봉 ${kor(inc)}이에요. 집 살 수 있을까요?`, [{ k: 'has', re: '(현금|예산|대출|한도|살\\s*수|가능)', cause: '의도 오인' }]);
  while (turns.length < T0) {
    const r = rnd();
    if (r < 0.28) { const d = pick(DANJI); last = d; C(vary(pick(DQ).replace('{n}', d.said)), [{ k: 'has', re: danjiRe(d), cause: '대상 전환 실패' }]); }
    else if (r < 0.40 && last) { const f = pick([['그럼 전세는?', '(전세|자료|찾지)'], ['월세는요?', '(월세|자료|찾지)'], ['거기 근처 역은?', '(역|분|자료|찾지)'], ['관리비는 얼마 나와?', '(관리비|자료|찾지|추정)'], ['거기 학교는?', '(학교|초등|중학|배정|자료|찾지)']]);
      C(f[0], [{ k: 'has', re: f[1], cause: '연속 문맥' }]); }
    else if (r < 0.50) { const old = cash; cash = old + pick([-20000, 10000, 20000]); if (cash < 10000) cash = 20000; C(pick([`아 현금 ${kor(old)} 아니고 ${kor(cash)}이에요. 다시 봐 주세요`, `정정할게요 현금은 ${kor(cash)}이에요`, `현금 ${kor(cash)}으로 바꿔서 다시 계산해줘`]), [{ k: 'has', re: esc(kor(cash)).replace(/\s/g, '\\s*'), cause: '개인 조건 재사용 실패' }]); }
    else if (r < 0.58) C(pick([`연봉 ${kor(inc)}이면 대출 얼마까지 돼?`, '제 조건으로 대출 한도 다시 알려줘', '그럼 제 돈으로 살 수 있는 집 가격대는?']), [{ k: 'not', re: '(연봉|소득)[^.?\\n]{0,12}(얼마|알려\\s*주)', cause: '개인 조건 재사용 실패' }]);
    else if (r < 0.66) C(pick(EMO), []);
    else if (r < 0.74) { const g = pick(GU); C(vary(pick(RQ).replace('{g}', g)), [{ k: 'has', re: `(${esc(g.split(' ').pop().slice(0, 2))}|자료|찾지)`, cause: '대상 전환 실패' }]); }
    else if (r < 0.82) { const p = pick(AP), o = T.acqTax({ price: p * 10000, houses: 1 }); C(`${kor(p)} 아파트 1주택 취득세 얼마야?`, [{ k: 'has', re: manRe(o.total / 10000), cause: '숫자 불일치' }]); }
    else if (r < 0.88) C(pick(['기준금리 지금 얼마야?', '요즘 부동산 이슈 뭐 있어?', '청약 가점 어떻게 계산해?', '재개발 절차 알려줘', '1주택 비과세 조건이 뭐야?', '전세사기 안 당하려면 뭘 확인해야 돼?']), [{ k: 'has', re: '(금리|뉴스|청약|가점|재개발|비과세|전세|확인|정책|%)', cause: '의도 오인' }]);
    else if (r < 0.94) C(pick(['아까 말한 단지랑 비교하면?', '처음에 물어본 거 다시 정리해줘', '지금까지 얘기한 거 요약해줘', '그래서 결론이 뭐야?']), [{ k: 'not', re: '(무엇을\\s*정리|어떤\\s*내용을\\s*요약)', cause: '연속 문맥' }]);
    else C(pick(['네', '응 그거', '아니요', '좋아요 계속해 주세요', '그 조건으로요']), []);
  }
  convs.push({ id: `CV${String(k + 1).padStart(2, '0')}`, domain: '연속30', turns: turns.slice(0, T0) });
}

const about = '실제 AI 대량 시험(대표 2026-12-10 20:13) — tools/ai-live/gen-mass.js 로 만듦(씨앗 고정). 숫자 정답은 집예보 계산기로 따로 계산(oracle). 결과 보기 전 고정.';
fs.writeFileSync(path.join(__dirname, 'sets', 'mass-v1.json'), JSON.stringify({ v: 1, about, items }, null, 0).replace(/\},\{"id"/g, '},\n{"id"'));
fs.writeFileSync(path.join(__dirname, 'sets', 'conv30-v1.json'), JSON.stringify({ v: 1, about: about + ' 연속 대화 20~30턴.', items: convs }, null, 0).replace(/\},\{"id"/g, '},\n{"id"'));
const dom = {}; items.forEach(x => { dom[x.domain] = (dom[x.domain] || 0) + 1; });
console.log(`단일 질문 ${items.length}개`, dom, `· 연속 대화 ${convs.length}개 · 발화 ${convs.reduce((a, c) => a + c.turns.length, 0)}개`);
