/* 내 비서 '앞 문장 + 뒤 질문'·단지 이름 표기 회귀(대표 2026-12-10 12:57 PC — engine #239)
   '집값 상승세 꺾였다는데 청담대림이편한세상4차 최근 거래 시세는?'에 시세 대신 메뉴 바로가기 카드만 나오던 것.
   ① assets/asst-lead.js 단위(나누기·글자 고치기·브랜드 표기·지역으로 후보 좁히기·주간 흐름 한 줄·뉴스 겹침)
   ② 화면 guide.js 연결(앞 문장 떼기·답 뒤 한 줄·건너뛴 말 수·메뉴 카드는 마지막 수단·처음부터 상태 비움·조건 찾기보다 단지 먼저)
   ③ 규칙 경로 대량(tools/assistant-eval/run.js — 화면과 같은 순서): 실제 단지(시험 자료 강남·송파 852곳 중 이름이 하나뿐인 곳) × 앞 문장 20종 × 시세·전세·월세
      → 못 알아들음(메뉴·되짚기) 종료 0.5% 이하 · 단지 인식 98% 이상, 앞 문장 없는 같은 질문과 답 경로가 같음
   node tools/asst-lead-test.js — 바깥 호출 없음, 비용 0원 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const L = require('../assets/asst-lead.js'), LIFE = require('../assets/asst-life.js'), AM = require('../assets/asst-market.js');
let ok = 0, bad = 0;
const check = (name, cond, info) => { if (cond) ok++; else { bad++; console.log('  실패:', name, info !== undefined ? JSON.stringify(info).slice(0, 300) : ''); } };

(async () => {
  /* ① 나누기 */
  const S = q => L.split(q);
  const a = S('집값 상승세 꺾였다는데 청담대림이편한세상4차 최근 거래 시세는?');
  check('대표 원문: 앞 문장(집값 흐름)과 뒤 질문(단지 시세)', a && a.core === '청담대림이편한세상4차 최근 거래 시세는?' && a.kind === 'trend', a);
  const LEADS = ['집값 상승세 꺾였다는데', '뉴스 보니까 서울 집값 다시 오른다던데', '요즘 금리 내린다는데', '와 요즘 집값 진짜 미쳤네.', '부동산 대책 또 나온다며?', '친구가 지금 사면 늦었다고 하던데', '전세사기 뉴스 보니 무섭네요.', '헐 신고가 났대',
    '집값 떨어진다는 기사 봤는데', '거래량이 늘었다고 하더라고요.', '아내가 이사 가자고 해서요.', '요즘 분위기 어때요? 그리고', '입주 물량 많다던데', '대출 규제 강화됐다는데', '오늘 뉴스에 집값 하락했다고 나오던데', '아 진짜 고민이네요...',
    '토허제 풀린다는 얘기 있던데', '집값이 바닥이라는 말이 있는데', '아파트값 상승폭 줄었다고 하던데', '갑자기 궁금해졌는데'];
  const CORES = ['헬리오시티 최근 거래 시세는?', '잠실엘스 전세 얼마예요?', '파크리오 월세 얼마야?', '은마 관리비 얼마 나와요?', '리센츠 학교 어디로 배정돼?', '트리지움 역까지 몇 분이에요?', '도곡렉슬 84 얼마에 팔렸어?'];
  let n1 = 0, k1 = 0; const miss1 = [];
  LEADS.forEach(ld => CORES.forEach(c => { n1++; const r = S(ld + ' ' + c); if (r && r.core === L.fix(c)) k1++; else miss1.push(ld + ' ' + c); }));
  check(`앞 문장 20종 × 질문 7종: 모두 뒤 질문만 남김(${k1}/${n1})`, k1 === n1, miss1.slice(0, 3));
  /* 나누면 안 되는 문장(앞 문장이 계산 조건이거나 뒤 질문에 대상이 없음) */
  ['10억 아파트 산다는데 취득세 얼마야?', '은마 재건축 된다던데 시세 얼마야?', '전세 만기 다가온다는데 집주인이 5% 넘게 올려달래요', '강남 사는데 은마 시세', '아이 둘 키우는데 헬리오시티 학군 어때',
    '서울은 이제 규제지역 아니죠? LTV 70% 되죠?', '학군 좋은 곳으로 이사하고 싶어요. 현금 6억이에요', '오늘 부동산 가장 중요한 뉴스는 뭐야?', '집값 꺾였다는데 지금 시세는?', '2주택자인데 하나 팔면 양도세 얼마야?']
    .forEach(q => check(`나누지 않음: ${q}`, !S(q), S(q)));
  const b = S('집값 꺾였다는데 강남구는 어때?');
  check("'집값 꺾였다는데 강남구는 어때?' → 강남구 시세 흐름(무엇을 볼지 말이 없으면 앞 문장 주제로)", b && b.core === '강남구 아파트 시세 흐름', b);
  check('감탄만 앞에: 헐 은마시세좀 → 은마 시세 좀', (S('헐 은마시세좀') || {}).core === '은마 시세 좀');
  check('앞 문장 주제: 금리·흐름·정책·뉴스', L.kindOf('요즘 금리 내린다는데') === 'rate' && L.kindOf('집값 떨어진다는 기사 봤는데') === 'trend' && L.kindOf('토허제 풀린다는 얘기 있던데') === 'policy' && L.kindOf('전세사기 뉴스 보니 무섭네요.') === 'news');
  /* 글자 고치기 */
  [['은마 시셰 알려주세요', '은마 시세 알려주세요'], ['헬리오시티 전새 얼마?', '헬리오시티 전세 얼마?'], ['헬리오시티전세시세', '헬리오시티 전세 시세'], ['자이온더퍼스트아파트최근 거래 시세는?', '자이온더퍼스트아파트 최근 거래 시세는?'],
    ['레미안삼성1차(101동) 시세', '레미안삼성1차(101동) 시세'], ['노형동 중흥에스클래스 근처 초등학교 알려줘', '노형동 중흥에스클래스 근처 초등학교 알려줘'], ['파크리오 관리배', '파크리오 관리비']]
    .forEach(([q, w]) => check(`고쳐 읽기: ${q}`, L.fix(q) === w, L.fix(q)));
  /* 질문 말 / 단지 이름 */
  check('질문 말: 최근·거래·시세는?·역까지·분이에요·배정돼', ['최근', '거래', '시세는?', '역까지', '분이에요?', '배정돼?', '얼마에', '팔렸어?'].every(L.qword));
  check('단지 이름은 질문 말 아님(초정마을하나·대구국가산단영무예다음·청담대림이편한세상4차)', ['초정마을하나', '대구국가산단영무예다음', '청담대림이편한세상4차', '브라운스톤관악'].every(w => !L.qword(w)));
  check('건너뛴 말 수: 질문 말 빼고', L.realSkipped(['상승세', '꺾였다는데', '최근', '거래']).length === 2 && L.realSkipped(['최근', '거래', '요즘']).length === 0);
  /* 브랜드 표기 */
  const v = L.variants('힐스송파위례 시세'), v2 = L.variants('고덕롯데롯데캐슬베네루체 시세'), v3 = L.variants('청담대림이편한세상4차');
  check('브랜드 줄임말·시공사 붙인 이름 → 다른 표기(레미안은 실제 이름도 있어 못 찾았을 때만)', L.variants('레미안서초에스티지 시세')[0] === '래미안서초에스티지 시세' && v[0] === '힐스테이트송파위례 시세' && v2[0] === '고덕롯데캐슬베네루체 시세' && v3.indexOf('청담이편한세상4차') >= 0, [v, v2, v3]);
  /* 단지 고르기·후보 좁히기 */
  const ps = L.pickSegs({ segs: [{ q: '도봉구', pick: { apt: '하우니티' } }, { q: '창동주공4단지', pick: { apt: '창동주공4단지' } }] }, '도봉구 창동주공4단지 실거래가');
  check("지역 말('도봉구')로 잡힌 단지는 빼고 적은 이름 단지", ps.length === 1 && ps[0].pick.apt === '창동주공4단지', ps.map(x => x.pick.apt));
  const cs = L.candsOf({ segs: [{ q: '구로구', cands: [{ apt: '구로두산' }, { apt: '주공2' }] }, { q: '주공2', cands: [{ apt: '주공2', dong: '인창동', code: '41310' }, { apt: '주공2', dong: '구로동', code: '11530' }] }] });
  check('후보 묶음: 지역 말 아닌 쪽(주공2)', cs && cs.length === 2 && cs[0].dong === '인창동');
  const GU = { 41310: '구리시', 11530: '구로구', 11590: '동작구', 51110: '춘천시' }, guOf = c => GU[c] || '';
  check("'구로구 주공2' → 구로구 단지 하나", L.narrow(cs, '구로구 주공2 최근 거래 시세는?', guOf).map(c => c.dong).join() === '구로동');
  const c2 = [{ apt: '극동(105)', dong: '사당동', code: '11590' }, { apt: '신동아4', dong: '사당동', code: '11590' }, { apt: '사당우성3', dong: '사당동', code: '11590' }];
  check("'사당동 신동아4' → 이름이 똑같은 단지", L.narrow(c2, '사당동 신동아4 요즘 얼마야', guOf).map(c => c.apt).join() === '신동아4');
  const c3 = [{ apt: '주공5', dong: '후평동', code: '51110' }, { apt: '후평주공6단지', dong: '후평동', code: '51110' }];
  check("'후평동 주공5' → 주공5", L.narrow(c3, '후평동 주공5 최근 거래 시세는?', guOf).map(c => c.apt).join() === '주공5');
  check('지역 말이 없으면 후보 그대로', L.narrow(c3, '시세 알려줘', guOf).length === 2);
  /* 단지 콕 집은 질문(조건 찾기보다 먼저) */
  check('단지 질문 vs 조건으로 집 찾기', L.danjiQ('새재마을대동 월세 얼마야?') && L.danjiQ('문현동 한화꿈에그린 관리비 얼마 나와요?') && !L.danjiQ('잠실동 아파트 전세 찾아줘') && !L.danjiQ('5억 이하 전세 있는 곳') && !L.danjiQ('월세로'));
  /* 단지 이름 속 '뉴스'·단순 시세 질문·지역 붙여 쓴 이름·받침에 맞는 조사(12/10 화면 대량 시험에서 찾은 것) */
  const AN = require('../assets/asst-news.js');
  check("단지 이름 속 '뉴스'는 뉴스 질문 아님(의정부디베뉴스타)", !AN.topicOf(L.newsText('의정부디베뉴스타 최근 거래 시세는?')) && ['오늘 부동산 뉴스 알려줘', '오늘 가장 중요한 부동산 소식은?', '요즘 부동산 이슈 뭐 있어?'].every(q => AN.topicOf(L.newsText(q)) === 'news'));
  check('단순 시세 질문(혼합 상담보다 단지 시세 먼저)', L.priceOnly('왕십리삼성아파트 84 얼마에 팔렸어?') && L.priceOnly('호매실한신 실거래가 어떻게 돼요?') && !L.priceOnly('잠실엘스 팔고 헬리오시티 사면 얼마 남아?') && !L.priceOnly('왕십리역 GTX 생기면 얼마나 오를까?') && !L.priceOnly('10억 아파트 취득세 얼마야?'));
  check("지역 붙여 쓴 이름 → 띄어 다시 찾기('용산구한가람')", L.variants('용산구한가람 시세').indexOf('용산구 한가람 시세') >= 0 && L.variants('DMC센트럴현대산업아이파크 역까지').indexOf('DMC센트럴아이파크 역까지') >= 0);
  check("받침에 맞는 조사만 지움('춘천파크GS자이'의 '이'는 이름)", LIFE.danjiName('춘천파크GS자이 관리비 알려줘').name === '춘천파크GS자이' && LIFE.danjiName('은마는 관리비').name === '은마' && LIFE.danjiName('헬리오시티가 관리비').name === '헬리오시티' && LIFE.danjiName('포항아이파크 학군 어때요').name === '포항아이파크' && LIFE.danjiName('아이 키우기에 헬리오시티 주변 생활환경 어때요?').name === '헬리오시티');   // '아이파크'의 '아이'를 '아이 키우기'로 지우던 것
  check("지역 말 단지 버림: '도봉구'만 단지로 잡히고 이름 쪽은 후보면 고르지 않음", L.pickSegs({ segs: [{ q: '도봉구', pick: { apt: '하우니티' } }, { q: '상아1차아파트', cands: [{ apt: 'a' }, { apt: 'b' }] }] }, '도봉구 상아1차아파트').length === 0);
  /* 앞 문장 주제 한 줄 — 공개 주간 실거래 동향(시험 자료: 2026-12-07 실제 출력 일부) */
  const W = JSON.parse(read('tools/fixtures/weekly-latest.json'));
  const t1 = L.trendLine(W, '11680');
  check('집값 흐름 한 줄: 서울 −0.26%(비교 50건)·4주 +0.24%·강남구는 비교 거래가 적다고(지어내지 않음)', t1 && /서울은 같은 집 직전 거래보다 −0\.26%\(비교 50건\)/.test(t1.t) && /\+0\.24%/.test(t1.t) && /강남구는 같은 집끼리 비교할 거래가 적어/.test(t1.t) && /주간 실거래 동향 2026-49 · 국토교통부 실거래 신고/.test(t1.src), t1);
  const t2 = L.trendLine(W, '41135');
  check('경기 단지는 경기 흐름', t2 && /경기는 같은 집 직전 거래보다 \+0\.16%/.test(t2.t), t2 && t2.t);
  check('지역 이름으로도(송파구 → 서울)', /서울은/.test((L.trendLine(W, '', '송파구') || {}).t || ''));
  check('자료가 없으면 한 줄도 없음', L.trendLine(null, '11680') === null && L.trendLine({ rows: {} }, '11680') === null);
  const NF = JSON.parse(read('tools/fixtures/asst-news.json'));
  const nm = L.newsMatch('집값 상승세 꺾였다는데', NF.news);
  check('겹치는 뉴스 제목(낱말 2개 이상)', nm && /상승세 꺾였/.test(nm.t), nm);
  check('겹치지 않으면 없음', !L.newsMatch('갑자기 궁금해졌는데', NF.news));
  check('금리 한 줄: 금리 카드 숫자 그대로', /3\.25%/.test((L.rateLine({ card: { head: 'x', nums: [{ k: '한국은행 기준금리', v: '3.25%' }], asOf: '한국은행' } }) || {}).t || '') && L.rateLine({ none: 1, card: {} }) === null);

  /* 학교·학군 질문 → 주변 생활(학교부터) — 단지 이름이 있을 때만 */
  [['브라운스톤관악 근처 초등학교 알려줘', '브라운스톤관악'], ['은마 학교 어디로 배정돼?', '은마'], ['헬리오시티 학군 어때요', '헬리오시티'], ['노형동 중흥에스클래스 근처 초등학교 알려줘', '노형동 중흥에스클래스']]
    .forEach(([q, n]) => check(`학교 질문: ${q}`, LIFE.topicOf(q) === 'life' && LIFE.danjiName(q).name === n, [LIFE.topicOf(q), LIFE.danjiName(q)]));
  ['학군 좋은 동네 추천해줘', '학교 때문에 이사 고민', '자사고 입시 어때?'].forEach(q => check(`학교 질문 아님(다른 상담 몫): ${q}`, !LIFE.topicOf(q)));
  const nl = await LIFE.answer('대치동 학군 어때요?', { findDanji: async () => null });
  check("'대치동 학군 어때요?'(지역)는 가로채지 않음", nl === null, nl);
  check("시세 질문의 단지 이름 '초정마을하나'를 일반어로 보지 않음", !AM.generic('초정마을하나') && AM.generic('올랐나'));

  /* 관리비 자료가 없는 단지 → 같은 동 단지 가운데값으로 추정(이 단지 값이 아님을 밝힘) — 코디네이터 12/10 ③ */
  const FK = { v: 1, sd: 's00', ym: '202610', g: { 11710: { 202610: [3000, 13] } }, d: { '11710|가락동': { 202610: [2800, 5] } }, u: { '11710|가락동|913': [3000, 1359, 1641, 120, '202610', 734781, [], '헬리오시티'], '11710|가락동|100': [2600, 1, 1, 100, '202610', 10000, [], 'A'], '11710|가락동|200': [2800, 1, 1, 100, '202610', 10000, [], 'B'], '11710|가락동|300': [2700, 1, 1, 100, '202610', 10000, [], 'C'], '11710|가락동|400': [2900, 1, 1, 100, '202610', 10000, [], 'D'] } };
  LIFE.setFetch(async u => (/kcost\/s00\.json/.test(u) ? FK : null));
  const KE = await LIFE.answer('가락삼익맨숀 관리비 얼마예요?', { findDanji: async () => ({ pick: { code: '11710', dong: '가락동', jibun: '999', apt: '가락삼익맨숀', sd: 's00' } }), ctx: { sgg: [{ code: '11710', name: '송파구' }] } });
  check('관리비 자료 없음 → 같은 동·같은 달 5곳 가운데값(3.3㎡당 9,256원 · ㎡당 2,800원)으로 추정 · 추정이라고 밝힘', KE && KE.est && /\(추정\)/.test(KE.card.head) && KE.card.nums.some(n => n.v === '9,256원' && n.s === '㎡당 2,800원') && /이 단지 실제 금액이 아닌 추정/.test(KE.card.ex), KE && KE.card);
  const KG = await LIFE.answer('가락삼익맨숀 관리비 얼마예요?', { findDanji: async () => ({ pick: { code: '11710', dong: '문정동', jibun: '1', apt: '문정X', sd: 's00' } }), ctx: { sgg: [{ code: '11710', name: '송파구' }] } });
  check('같은 동 단지가 없으면 같은 구 가운데값(5곳 이상)', KG && KG.est && KG.card.nums.some(n => /2026년 10월에 부과된 송파구 단지 13곳/.test(n.k)), KG && KG.card);
  LIFE.setFetch(async () => null);

  /* ② 화면 연결 */
  const gjs = read('assets/guide.js');
  check('guide.js: 앞 문장 떼기가 실제 AI 먼저 다음·뉴스 경로 전', gjs.indexOf("stat('guide_lead'") > gjs.indexOf("stat('guide_ai1', { v: 'fb' })") && gjs.indexOf("stat('guide_lead'") < gjs.indexOf("if (!root.JDJ_ANEWS) await script('assets/asst-news.js?v=2');\n        const AN = root.JDJ_ANEWS;"));
  check('guide.js: 답 카드 뒤 앞 문장 주제 한 줄(leadTail — 주간 실거래 동향·금리·겹치는 뉴스)', /async function leadTail\(n0\)/.test(gjs) && /weekly\/latest\.json/.test(gjs) && /AL\.newsMatch\(L\.lead/.test(gjs) && /send = async \(t, qv, ql\) => \{ LEADP = null;/.test(gjs));
  check('guide.js: 단지 경로 건너뛴 말 수는 질문 말 빼고(realSkipped) · 오타 찾기가 찾은 단지를 바꾸지 않음', /realSkipped\(res\.skipped\)/.test(gjs) && /if \(\(!picks\.length \|\| skN\) && root\.JDJ_ASK\.fuzzyFind\)/.test(gjs));
  check('guide.js: 메뉴 바로가기 카드는 마지막 수단 — 단지 이름이 있으면 그 단지 실거래부터, 못 찾으면 무엇을 못 찾았는지 말하고 되묻기', /바로 계산할 자료는 찾지 못해, 이 단지의 최근 실거래부터/.test(gjs) && /에 맞는 단지·지역을 찾지 못했어요/.test(gjs) && /무엇을 계산해 드릴까요\?/.test(gjs));
  check('guide.js: 처음부터 — 조건 찾기·이어지는 상담 상태도 비움', /clear\(\) \{ ST = null; LOG = \[\]; HQS = null; TPEND = null; MPEND = null;/.test(gjs));
  check('guide.js: 단지를 콕 집은 질문은 조건 찾기 대화보다 먼저(djFirst)', /let djFirst = false;/.test(gjs) && /if \(HQx && !djFirst &&/.test(gjs));
  check('guide.js: 면적별 시세 줄(others)', /F\.others \|\| \[\]\)\.length/.test(gjs) && /마지막 거래\)`\]\)/.test(gjs));
  check('guide.js: 학교 질문도 생활 경로로 · 가까운 역 후보 단추 · 단지 문맥(dj)', /학교\|초등\|중학교\|고등학교\|학군\|학원가\|배정/.test(gjs) && /findDanji: n => danjiOf\(n, \{ cands: 1 \}\)/.test(gjs) && /sid: 'station', dj:/.test(gjs) && /sid: 'life_' \+ LA\.topic, dj:/.test(gjs));
  check("guide.js: 단지 카드 1년 거래 줄 — 실제 계약 금액, 한 건이면 '최근 1년 거래 1건', 같은 값이면 한 값(마지막 실거래도 실제 계약 중간값)", /function rangeNum\(R, W\)/.test(gjs) && /k: '최근 1년 거래', v: '1건'/.test(gjs) && /M\.trades\(u\)/.test(gjs) && /last\.price = med\(lm\.map/.test(gjs));
  check("guide.js: 계산 질문 뒤 '그럼 전세는?' → 이 대화에서 마지막으로 본 단지(deal_back)", /k: 'deal_back'/.test(gjs) && /앞서 보신 \$\{d0\.apt\} 기준으로/.test(gjs));
  check('guide.js: asst-lead 미리 받기(CHAT_PRE)', /'assets\/asst-lead\.js\?v=1': 'JDJ_ALEAD'/.test(gjs));

  /* ③ 규칙 경로 대량 — 실제 단지 × 앞 문장 20종 × 시세·전세·월세 */
  const R = require('./assistant-eval/run.js'), FX = JSON.parse(read('tools/fixtures/assistant-hybrid.json'));
  const cnt = {}; FX.list.forEach(r => { const k = r[2]; cnt[k] = cnt[k] || new Set(); cnt[k].add(r[0] + '|' + r[1]); });
  const MKF = JSON.parse(read('tools/fixtures/asst-market.json')), inMk = new Set(); Object.values(MKF.price).forEach(g => g.units.forEach(u => inMk.add(u[2])));
  const names = Object.keys(cnt).filter(k => cnt[k].size === 1 && k.length >= 3 && !/[()~,]/.test(k) && !/^\d/.test(k) && inMk.has(k)).sort().slice(0, 120);
  const QT = [['price', n => `${n} 최근 거래 시세는?`], ['jeonse', n => `${n} 전세 얼마예요?`], ['wolse', n => `${n} 월세 얼마야?`]];
  let N = 0, menu = 0, rec = 0, same = 0; const fails = [];
  for (let i = 0; i < names.length; i++) {
    for (let j = 0; j < LEADS.length; j++) {
      if ((i + j) % 2) continue;   // 120 단지 × 20 앞 문장의 절반 = 1,200 + 질문 3종 돌려 가며
      const nm0 = names[i], [ty, f] = QT[(i + j) % 3], core = f(nm0);
      const A = await R.converse([LEADS[j] + ' ' + core], R.envOf());
      N++;
      const m = /^(miss)$/.test(A.route) || /바로 계산하지 못해요|정확히 못 알아들었어요/.test(A.text);
      if (m) menu++;
      if (A.text.replace(/\s/g, '').indexOf(nm0.replace(/\s/g, '')) >= 0) rec++; else if (fails.length < 5) fails.push([LEADS[j] + ' ' + core, A.route, A.text.slice(0, 80)]);
      if (j === 0 && i < 60) { const B = await R.converse([core], R.envOf()); if (B.route === A.route) same++; }
    }
  }
  const sameN = Math.min(60, names.length) - Math.floor(Math.min(60, names.length) / 2);
  console.log(`  규칙 경로 대량: ${N}문항(단지 ${names.length}곳 × 앞 문장 20종의 절반 × 시세·전세·월세) · 못 알아들음 종료 ${menu}(${(menu / N * 100).toFixed(2)}%) · 단지 인식 ${(rec / N * 100).toFixed(1)}% · 앞 문장 없는 질문과 같은 경로 ${same}/${sameN}`);
  check('규칙 경로 대량: 1,000문항 이상', N >= 1000, N);
  check('규칙 경로 대량: 못 알아들음(메뉴·되짚기) 종료 0.5% 이하', menu / N <= 0.005, { menu, N });
  check('규칙 경로 대량: 단지 인식 98% 이상', rec / N >= 0.98, { rec, N, fails });
  check('규칙 경로 대량: 앞 문장이 있어도 없을 때와 같은 경로', same === sameN, { same, sameN });
  /* 대표 화면 순서 그대로(뉴스 다음 단지 질문) — 앞 질문 문맥이 끼어들지 않음 */
  const T2 = await R.converse(['오늘 부동산에서 가장 중요한 뉴스는 뭐야?', '집값 상승세 꺾였다는데 잠실엘스 최근 거래 시세는?'], R.envOf());
  check('뉴스 다음 단지 질문: 1번 뉴스 카드 · 2번 단지 시세(메뉴·되짚기 아님)', T2.routes[0] === 'news_news' && T2.routes[1] === 'danji' && !/정확히 못 알아들었어요/.test(T2.text), T2.routes);

  console.log(`asst-lead: ${ok}/${ok + bad} 통과`);
  if (bad) process.exitCode = 1;
})();
