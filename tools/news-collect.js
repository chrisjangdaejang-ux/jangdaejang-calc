/* 주말·오늘 부동산 '많이 보도된 이슈' 모으기 → data/news.json (대표 지시 2026-12-07 08:05 — 내 비서 아침 소식 ①)
   - 어디서 도나: 공개 자료 정기 갱신(timing update.yml 6시간마다 → 엔진 scripts/today_feed.py 끝에서 엔진 scripts/hot_news.py 가 이 파일을 받아 node 로 실행)
     + 월요일 주간 발표(timing .github/scripts/weekly_release.sh). 결과: 공개 저장소 jangdaejang-data data/news.json (집예보 화면·알림과 같은 출처).
   - 자료: Google 뉴스 RSS(검색어 여러 개, 한국어) — 기사 제목·언론사·링크·날짜만. 기사 본문은 받지도 싣지도 않아요(저작권).
   - 최근 72시간(월요일은 금요일 저녁부터 — 주말 포함) 안이고 날짜를 확실히 읽은 기사만. 날짜가 없거나 미래·창 밖이면 버려요.
   - 비슷한 제목 = 같은 이슈로 묶고, 그 이슈를 다룬 언론사 수(n)가 많은 순 상위 8개. 종류(k)·지역(rg)은 제목 낱말로만, 설명(why)은 집예보가 쓴 종류별 한 줄.
   실행: node tools/news-collect.js --out data/news.json [--now 2026-12-07T08:00+09:00] [--fixture 파일(RSS 여러 개를 이어 붙인 것, 시험용)]
   시험: node tools/hotnews-test.js */
'use strict';
const fs = require('fs');

const QUERIES = ['부동산', '아파트 대출', '주택담보대출 규제', '청약', '전세', '재건축 재개발', '집값', '부동산 세금', '국토교통부 주택', '아파트 공급', '분양가', '아파트 분양 최고'];   // 분양가·최고 분양(대표 12/8 08:22 '디에이치 반포124 분양가 역대 최고'가 빠짐)
/* 전국 큰 이슈: 관심 지역과 상관없이 아침 소식 앞쪽(assets/assistant-core.js BIG 과 같은 말) — 창을 5일(120시간)로 넓혀 목요일 오후 단독 보도도 월요일 아침에 남김, 위 8개 중 최소 2개 자리 */
const BIG = /(최고가|역대|사상\s*최고|최대어|대단지|분양가|분상제|분양가\s*상한|규제|대책|기준금리|금리\s*(인상|인하|동결)|세법|양도세|종부세|토지거래허가|토허|DSR|LTV|공급\s*대책)/;
const BIG_H = 120, BIG_LONG = /(최고가|역대|사상\s*최고|최대어|대단지|분양가|분상제)/;   // 창을 넓히는 것은 최고·역대·분양가 소식만(규제·금리는 72시간 그대로)
const RSS = q => `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=ko&gl=KR&ceid=KR:ko`;
const TOP = 8;

/* ---------- RSS 읽기(의존성 없이 — 필요한 칸만) ---------- */
const unesc = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&').trim();
const tag = (s, t) => { const m = new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`).exec(s); return m ? unesc(m[1]) : ''; };
function parseRss(xml) {
  const out = [], rx = /<item>([\s\S]*?)<\/item>/g; let m;
  while ((m = rx.exec(String(xml || '')))) {
    const it = m[1], src = tag(it, 'source');
    let t = tag(it, 'title');
    if (src && t.endsWith(' - ' + src)) t = t.slice(0, -(src.length + 3)).trim();
    out.push({ t, src: src || '', u: tag(it, 'link'), pd: tag(it, 'pubDate') });
  }
  return out;
}

/* ---------- 날짜 ---------- */
const kstIso = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
/** 창: 보통 72시간, 월요일(한국 시각)은 금요일 0시부터(주말 포함) — 둘 중 더 긴 쪽 */
function windowOf(nowMs) {
  const dow = new Date(nowMs + 9 * 3600e3).getUTCDay();
  let from = nowMs - 72 * 3600e3;
  if (dow === 1) { const d = new Date(nowMs + 9 * 3600e3); const fri = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - 3, 0) - 9 * 3600e3; from = Math.min(from, fri); }   // 월요일: 금요일 0시(한국 시각)부터 — 금요일 오전 기사·주말 포함(12/7 '95주만에 꺾인 집값' 빠짐)
  return { from, to: nowMs };
}
function pubMs(s) { const v = Date.parse(String(s || '')); return isFinite(v) ? v : NaN; }

/* ---------- 거르기 ---------- */
const RE_KEEP = /(부동산|아파트|주택|집값|전세|월세|청약|분양|재건축|재개발|정비사업|대출|DSR|LTV|주담대|종부세|양도세|취득세|재산세|보유세|공시가격|국토교통부|국토부|토지거래허가|규제지역|조정대상|투기과열|공급|신도시|입주|임대|빌라|오피스텔|실거래|매매|GTX)/i;
const RE_DROP = /(\[포토\]|\[사진\]|\[영상\]|\[인사\]|\[부고\]|부고|인사\s*발령|\[광고\]|\[AD\]|모델하우스\s*오픈|견본주택\s*오픈|분양\s*광고|운세|날씨|\[카드뉴스\]|\[그래픽\]|\[표\]|\[게시판\]|\[알림\])/i;

/* ---------- 같은 이슈 묶기 ---------- */
const SIDO_ALL = new Set(['서울', '경기', '인천', '부산', '대구', '광주', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주', '경기도', '서울시']);
const norm = t => String(t || '').replace(/\[[^\]]*\]|【[^】]*】|<[^>]*>|\([^)]*\)/g, ' ').replace(/["'“”‘’…·,.!?:;~\-–—|/]/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set(['단독', '속보', '종합', '오늘', '이번', '올해', '내년', '정부', '관련', '위해', '대한', '이후', '사실', '것으로', '있다', '없다', '한다', '했다', '된다', '어디', '얼마', '다음주', '이번주', '주간', '전망', '분석', '시장', '부동산360']);
/* 같은 사건 묶기(대표 12/7 — '전세' 같은 흔한 낱말만 같아서 여러 기사가 한 이슈로 묶이던 것 고침): 흔한 부동산 낱말·지역 이름은 '핵심어'에서 빼고,
   핵심어(숫자·고유한 낱말) 2개 이상 겹치거나 제목 글자 겹침이 아주 높을 때만 같은 이슈 */
const GENERIC = new Set(['부동산', '아파트', '주택', '집값', '전세', '월세', '매매', '매물', '가격', '시세', '분양', '청약', '대출', '세입자', '집주인', '상승', '하락', '거래', '시장', '서울', '경기', '인천', '수도권',
  '지방', '전국', '지역', '단지', '가구', '세대', '정책', '규제', '정부', '투자', '내집', '마련', '아파트값', '전셋값', '매매가', '불안', '심화', '급감', '급증', '증가', '감소', '우려', '영향', '효과', '전문가', '이유', '때문', '최고', '최저', '역대']);
/* 같은 사건 다른 표현 맞추기(대표 12/7): '95주만에·95주 만에·95주째' → 95주, '꺾인·하락 전환·상승 멈춤' → 상승멈춤, '반등·상승 전환' → 상승전환 */
const canon = t => String(t || '').replace(/(\d+)\s*주\s*(?:만에|만|째|연속)/g, ' $1주 ')
  .replace(/(하락\s*전환|상승\s*(?:세\s*)?(?:멈춤|멈춰|멈춘|멈췄|멈출|중단|마감|끝)|꺾(?:인|였|여|이고|임|일))/g, ' 상승멈춤 ')
  .replace(/(상승\s*전환|반등|오름세\s*전환)/g, ' 상승전환 ');
const EV = new Set(['상승멈춤', '상승전환']);
const HOUSE = /(집값|아파트값|매매가|아파트\s*가격|매매\s*가격|가격지수)/;
function words(t) { return norm(canon(t)).split(' ').map(w => w.replace(/(은|는|이|가|을|를|에|의|도|로|으로|과|와|에서|까지|부터|만|째)$/, '')).filter(w => w.length >= 2 && !STOP.has(w)); }
const core = t => [...new Set(words(t).filter(w => !GENERIC.has(w) && !SIDO_ALL.has(w)))];
function bigrams(t) { const s = norm(t).replace(/\s/g, ''), b = new Set(); for (let i = 0; i < s.length - 1; i++) b.add(s.slice(i, i + 2)); return b; }
function sim(a, b) {
  const A = a._b || (a._b = bigrams(a.t)), B = b._b || (b._b = bigrams(b.t));
  let x = 0; A.forEach(g => { if (B.has(g)) x++; });
  const jac = x / Math.max(1, A.size + B.size - x);
  const ca = a._c || (a._c = core(a.t)), cb = b._c || (b._c = core(b.t));
  const cx = ca.filter(w => cb.indexOf(w) >= 0 || cb.some(v => v.length >= 3 && w.length >= 3 && (v.indexOf(w) >= 0 || w.indexOf(v) >= 0))).length;
  const ev = ca.filter(w => EV.has(w) && cb.indexOf(w) >= 0).length, wa = words(a.t), wb = words(b.t);
  const sameSd = wa.some(w => SIDO_ALL.has(w) && wb.indexOf(w) >= 0), sameH = HOUSE.test(a.t) && HOUSE.test(b.t);
  if (jac >= 0.55) return 1;
  if (ev && (sameH || sameSd) && (sameH || cx >= 2)) return 0.85;   // 같은 사건(집값 상승 멈춤 등)의 다른 표현
  if (cx >= 2 && jac >= 0.2) return 0.9;
  if (cx >= 3) return 0.8;
  if (cx >= 1 && jac >= 0.4) return 0.6;
  return 0;
}
const SAME = 0.6;
/** items(날짜 순) → [[item...]] 같은 이슈끼리 — 묶음의 첫 기사(대표)와 비교(사슬처럼 번지지 않게) */
function cluster(items) {
  const groups = [];
  items.forEach(it => {
    let best = null, bv = 0;
    groups.forEach(g => { const v = Math.max(sim(it, g[0]), g.length > 1 ? Math.min(sim(it, g[1]), sim(it, g[0]) + 0.3) : 0); if (v > bv) { bv = v; best = g; } });
    if (best && bv >= SAME) best.push(it); else groups.push([it]);
  });
  return groups;
}
/* 행사·시상·교육·홍보성 기사는 이슈에서 뺌(대표 12/7: 지역 시상식·아카데미가 상위에 오르던 것) */
const RE_EVENT = /(시상|수상|표창|선정|우수|공모|감사패|인증서|유공|아카데미|교육\s*과정|전문과정|과정\s*마무리|세미나|설명회|포럼|간담회|협약|MOU|업무\s*협약|봉사|기부|후원|캠페인|박람회|개최|행사|기념식|발대식|위촉|선정\s*기념|홍보대사|이벤트|경품|오픈\s*하우스|견본주택\s*(개관|오픈)|모델하우스|분양\s*홍보|\[분양\]|\[분양\s*단신\]|\[신규\s*분양\])/i;
/* 해외(국내 부동산과 무관) 기사 제외 — 해외 지명이 있고 국내 맥락 낱말이 없으면(12/7 '美 2년만에 최대 은행파산') */
const RE_FOREIGN = /(美|미국|中國|중국|日本|일본|유럽|영국|독일|프랑스|뉴욕|런던|도쿄|베이징|상하이|홍콩|싱가포르|베트남|두바이|호주|캐나다|해외|글로벌|월가|연준|Fed)/i;
const RE_HOME = /(국내|한국|우리나라|서울|수도권|전국|경기|인천|부산|대구|광주|대전|울산|세종|강남|국토부|국토교통부|금융위|한은|한국은행|주담대|DSR|LTV|청약|전세|재건축|재개발|분양)/;
const isForeign = t => RE_FOREIGN.test(t) && !RE_HOME.test(t);
/* 부동산 소비자와 무관한 기관 내부 소식(공공기관 IT 용역·표준 인증·조달·인사 — 12/10 'LH, 청약플러스까지 IT 서비스관리 국제표준 인증 확대') 제외.
   인사 소식이라도 대책·규제·대출·세제·금리·집값 낱말이 있으면 남김. 화면 쪽 assets/assistant-core.js offTopic 과 같은 규칙(engine #239) */
const RE_OFF = /(?:IT\s*서비스|서비스\s*관리\s*(?:체계|인증)?|정보\s*시스템|정보화\s*사업|전산\s*용역|(?:시스템|IT|SW|소프트웨어|클라우드|정보화|전산)\s*\S{0,8}\s*(?:구축|고도화|입찰|발주|용역|사업자)|(?:국제\s*)?표준\s*인증|ISO\s*\d*\s*인증|인증\s*(?:획득|취득|확대|갱신|수여)|조달청|나라장터|\[인사\]|인사\s*(?:발령|이동|단행)|임원\s*인사|(?:사장|원장|이사장|본부장|대표)\s*(?:취임|이임|선임|연임|내정|공모)|신임\s*(?:사장|원장|이사장|본부장))/i, RE_OFF_KEEP = /(?:대책|규제|공급\s*확대|대출|세제|금리|집값|청약\s*제도)/;
/* 부동산 낱말이 하나도 없는 제목은 빼요(12/18 '지금은 구조대가 없다'가 전국 관심 이슈로 — 대표 10:43). 같은 규칙: assets/assistant-core.js RE_RE */
const RE_RE = /(부동산|아파트|주택|집값|주거|전세|월세|전월세|매매|분양|청약|재건축|재개발|정비|입주|공급|택지|신도시|토지|땅|오피스텔|빌라|다세대|상가|임대|임차|대출|주담대|DSR|LTV|금리|기준금리|세금|양도세|취득세|보유세|종부세|재산세|공시가|규제|토허|허가구역|국토부|국토교통부|LH|SH|HUG|부동산원|미분양|시세|실거래|신고가|건설|시공|조합|역세권|GTX|철도|지하철|역\b|개발|개통|착공|준공)/;
const isOff = t => (RE_OFF.test(t) && !(/(취임|이임|선임|연임|내정|인사)/.test(t) && RE_OFF_KEEP.test(t))) || !RE_RE.test(String(t || ''));
/* 단지 하나를 띄우는 분양 홍보(따옴표 단지 이름 + 분양, 정책 낱말 없음) — 순위만 낮춤 */
/* 최고·역대·분양가 같은 큰 공급 사건('디에이치 반포124' 분양가 확정)은 단지 이름이 따옴표여도 홍보로 낮추지 않음(ChatGPT calc PR #54 지적) */
const isPromo = t => !BIG_LONG.test(t) && /[‘'"“][^’'"”]{2,30}[’'"”]/.test(t) && /(분양|공급|청약)/.test(t) && !/(정부|국토부|대책|규제|대출|세금|전국\s*\d)/.test(t);
/* 전국에 영향이 큰 종류에 가중(집값 흐름·대출·세금·공급 정책), 시·군 한 곳 소식은 낮춤 */
const KW = { '대출': 1.6, '세금': 1.5, '정책': 1.5, '시장': 1.4, '공급': 1.3, '전세': 1.15, '청약': 1.0, '재건축': 1.0, '교통': 1.0, '기타': 0.7 };
function weight(k, rg, t) { const wide = !rg || rg === '전국' || rg === '수도권' || rg === '서울'; return (KW[k] || 1) * (wide ? 1 : SIDO_ALL.has(rg) ? 0.85 : 0.6) * (isPromo(t) ? 0.4 : 1); }

/* ---------- 종류·지역 ---------- */
const KINDS = [
  ['대출', /(대출|DSR|LTV|DTI|주담대|가계부채|스트레스\s*금리|디딤돌|보금자리|신생아\s*특례|금리)/i],
  ['세금', /(종부세|종합부동산세|양도세|양도소득세|취득세|재산세|보유세|세제|세율|과세|공시가격|공시지가|비과세|중과)/],
  ['청약', /(청약|입주자\s*모집|특별공급|특공|무순위|줍줍|당첨|분양가|분양(?!권))/],
  ['전세', /(전세|월세|임대차|보증금|깡통|역전세|세입자|임차인)/],
  ['재건축', /(재건축|재개발|정비사업|정비구역|리모델링|신속통합|모아타운|조합|분담금|안전진단)/],
  ['교통', /(GTX|지하철|철도|노선|개통|역세권|트램|광역교통|도로)/i],
  ['공급', /(공급|신도시|택지|공공주택|입주\s*물량|착공|인허가|미분양|주택\s*\d+만)/],
  ['정책', /(대책|규제|토지거래허가|토허|조정대상|투기과열|규제지역|국토부|국토교통부|금융위|정부\s*발표|법\s*개정|시행령)/],
  ['시장', /(집값|아파트값|매매가|시세|거래량|신고가|상승|하락|오름|내림|급등|급락|거래|매수|매도|호가|실거래)/]
];
function kindOf(t) { for (const [k, rx] of KINDS) if (rx.test(t)) return k; return '기타'; }
const SIDO = ['서울', '경기', '인천', '부산', '대구', '광주', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
const SEOUL_GU = ['강남구', '강동구', '강북구', '강서구', '관악구', '광진구', '구로구', '금천구', '노원구', '도봉구', '동대문구', '동작구', '마포구', '서대문구', '서초구', '성동구', '성북구', '송파구', '양천구', '영등포구', '용산구', '은평구', '종로구', '중랑구'];
const SGG = SEOUL_GU.concat(['수원', '성남', '분당', '판교', '용인', '수지', '고양', '일산', '과천', '안양', '평촌', '광명', '하남', '구리', '남양주', '의정부', '부천', '김포', '파주', '화성', '동탄', '평택', '시흥', '안산', '광주시', '군포', '의왕', '오산', '이천', '송도', '청라', '검단', '해운대', '수영구', '수성구', '유성구', '창원', '천안', '청주', '전주', '포항', '김해', '세종시']);
const GU_SHORT = SEOUL_GU.map(g => [g, g.replace(/구$/, '')]).filter(([g, s]) => s.length >= 2 && !/^(중|동|서|남|북|강서|강북)$/.test(s));
/** 제목에 지역 이름이 있을 때만: 구체적인 곳(시·군·구) > 시·도 > '전국' — 없으면 '' */
function regionOf(t) {
  t = String(t || '');
  if (/전국\s*\d/.test(t)) return '전국';
  for (const g of SGG) if (t.indexOf(g) >= 0) return g === '세종시' ? '세종' : g;
  for (const [g, s] of GU_SHORT) if (new RegExp(`(^|[^가-힣])${s}(\\s|$|[^가-힣])`).test(t) || t.indexOf(s + '·') >= 0 || t.indexOf('·' + s) >= 0) return g;
  for (const s of SIDO) if (t.indexOf(s) >= 0) return s;
  if (/(전국|수도권|지방)/.test(t)) return /수도권/.test(t) ? '수도권' : '전국';
  return '';
}
/** 집예보가 쓴 한 줄(기사 문장 복사 아님 — 종류별 쉬운 설명) */
const WHY = {
  '대출': '집 살 때·전세 얻을 때 빌릴 수 있는 돈(한도)과 이자에 관한 소식이에요.',
  '세금': '집을 사고, 갖고 있고, 팔 때 내는 세금에 관한 소식이에요.',
  '청약': '새 아파트 분양(청약) 일정·자격·당첨에 관한 소식이에요.',
  '전세': '전세·월세 보증금과 세입자 계약에 관한 소식이에요.',
  '재건축': '오래된 아파트·동네를 새로 짓는 재건축·재개발 소식이에요.',
  '교통': '새 철도·도로처럼 집값에 영향을 줄 수 있는 교통 소식이에요.',
  '공급': '앞으로 지어질 집(공급·입주 물량)에 관한 소식이에요.',
  '정책': '정부·지자체의 부동산 규칙(규제·제도)에 관한 소식이에요.',
  '시장': '집값·거래 흐름에 관한 소식이에요.',
  '기타': '부동산 관련 소식이에요.'
};
/* 이슈마다 한 줄(대표 12/7 — 종류 설명만이던 것): 제목에 있는 사실(누가·무엇이·숫자·오름/내림)만 우리 말로 다시 쓰고 + 나에게 뜻하는 것 한마디.
   기사 문장을 옮기지 않아요 — 낱말을 골라 '무엇이 숫자 만큼 늘었/줄었다는 소식' 틀로만. 모르면 종류 설명으로 */
const SUBJ = [[/전세\s*(매물|물건)/, '전세 매물'], [/전세\s*갱신|갱신\s*(계약|분)/, '전세 재계약'], [/전세\s*사기/, '전세 사기'], [/(전셋값|전세\s*(가격|값|가|보증금))/, '전셋값'], [/(월세|임대료)/, '월세'],
  [/(대출\s*한도|주담대\s*한도|한도)/, '대출 한도'], [/(주담대|주택담보대출|DSR|LTV)/i, '주택담보대출 규제'], [/(금리)/, '대출 금리'], [/(공시가격)/, '공시가격'], [/(종부세|종합부동산세|보유세|재산세)/, '보유세'], [/(양도세)/, '양도세'], [/(취득세)/, '취득세'],
  [/(미분양)/, '미분양'], [/(분양\s*물량|청약|분양)/, '분양'], [/(입주\s*물량|입주)/, '입주 물량'], [/(공급|인허가|착공)/, '주택 공급'], [/(재건축|재개발|정비사업)/, '재건축·재개발'],
  [/(거래량|거래\s*건수|매매\s*건수)/, '거래량'], [/(신고가)/, '신고가 거래'], [/(집값|아파트값|매매가|아파트\s*가격|매매\s*가격|가격지수)/, '집값'], [/(보증금)/, '보증금'], [/(전세)/, '전셋값'], [/(납부액|세액)/, '내는 세금']];
const DOWN = /(급감|감소|줄|축소|꺾|하락|내림|내려|떨어|둔화|위축|약세|마이너스|↓)/, UP = /(급증|증가|늘|확대|상승|올라|오른|오름|↑|강세|치솟|뛰|최고)/;
const NEG = /(아니다|아냐|않는다|않아|않을|글쎄|\?\s*$)/, FUT = /(든다|된다|는다|ㄴ다|할\s|예정|전망|추진|검토|방침|내년|앞둔)/;
const NUM = /\d[\d,.]*\s*조(?:\s*\d[\d,]*\s*억)?(?:\s*원)?|\d[\d,.]*\s*(?:%p|%|만\s*\d*천?\s*(?:건|가구|세대)|천\s*(?:건|가구|세대)|건|가구|세대|억\s*\d*천?\s*만?\s*원?|억|만\s*원|곳|배)/g;
const IMPL = {
  '전세': { down: '전세 구하기가 더 어려워지고 보증금이 오를 수 있어요.', up: '재계약·이사 때 보증금 부담이 커질 수 있어요.', '': '전세 재계약·이사 계획이 있으면 챙겨 볼 소식이에요.' },
  '시장': { down: '흐름이 바뀌는 신호인지 지켜볼 때예요 — 한두 주 숫자로 단정하긴 일러요.', up: '살 계획이 있으면 가격 부담이 커질 수 있어요.', '': '내 관심 지역 숫자와 함께 보면 좋아요.' },
  '대출': { down: '집 살 때 빌릴 수 있는 돈이 줄 수 있어요.', up: '빌릴 수 있는 돈이나 이자가 달라질 수 있어요.', '': '대출 한도·이자가 달라질 수 있어요.' },
  '세금': { down: '내는 세금이 줄 수 있어요.', up: '집을 가진 분은 내는 세금이 늘 수 있어요.', '': '집을 가진 분은 내는 세금이 달라질 수 있어요.' },
  '청약': { '': '청약 기회예요 — 자격·가점을 미리 확인해 두세요.' },
  '공급': { down: '앞으로 들어올 집이 줄면 전세·매매 값을 밀어 올릴 수 있어요.', up: '들어올 집이 늘면 그 주변 전세·매매 값이 눌릴 수 있어요.', '': '앞으로 들어올 집 수는 전세·매매 값에 영향을 줘요.' },
  '재건축': { '': '그 단지·동네 재건축 속도와 분담금에 영향을 줄 수 있어요.' },
  '교통': { '': '역·노선 가까운 동네 집값에 영향을 줄 수 있어요 — 단계(검토·확정·착공)를 확인하세요.' },
  '정책': { '': '규칙이 바뀌면 사고팔 때 조건이 달라질 수 있어요.' },
  '기타': { '': '내 상황에 해당하는지 원문에서 확인해 보세요.' }
};
const KSUBJ = { '전세': /(전세|전셋값|월세|보증금)/, '시장': /(집값|거래량|신고가)/, '대출': /(한도|금리)/, '세금': /(세|공시가격)/, '공급': /(공급|입주|분양|미분양)/ };
const iga = w => (c => c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? '이' : '가')(String(w).charCodeAt(String(w).length - 1));
const PRICE = /(값|금리|공시가격|집값|세금|보증금)$/;
function verbOf(f, last) {
  const pr = PRICE.test(f.subj);
  if (/규제$/.test(f.subj)) { const w = f.dir === 'down' ? '완화' : '강화'; return !last ? w + '되고' : f.fut ? w + '된다는' : w + '됐다는'; }
  if (!last) return f.dir === 'down' ? (pr ? '내리고' : '줄고') : (pr ? '오르고' : '늘고');
  if (f.fut) return f.dir === 'down' ? (pr ? '내린다는' : '줄어든다는') : (pr ? '오른다는' : '늘어난다는');
  return f.dir === 'down' ? (pr ? '내렸다는' : '줄었다는') : (pr ? '올랐다는' : '늘었다는');
}
/** 제목에 있는 사실만으로 한 줄: '서울 집값이 내리고, 전세가 올랐다는 소식이에요. (나에게 뜻하는 것)' — 부정·물음·전망 제목은 '의견·전망 기사' */
function whyOf(k, rg, t) {
  t = String(t || '').replace(/\[[^\]]*\]/g, ' ');
  const where = rg ? rg + ' ' : '';
  const parts = t.split(/,(?!\d)|[…·|]|\.\.\./).map(x => x.trim()).filter(Boolean), facts = [];
  parts.forEach((p, i) => {
    let hit = SUBJ.find(([rx]) => rx.test(p)); if (!hit || facts.some(f => f.subj === hit[1])) return;
    /* '서울 집값, 95주 만에 하락 전환'처럼 주어와 방향이 쉼표로 갈린 제목: 주어 없는 다음 조각의 방향을 붙임 */
    const nx = parts[i + 1]; if (nx && !SUBJ.some(([rx]) => rx.test(nx)) && !DOWN.test(p) && !UP.test(p)) p = p + ' ' + nx;
    const d = DOWN.test(p), u = UP.test(p);
    facts.push({ subj: hit[1], dir: d && !u ? 'down' : u && !d ? 'up' : '', fut: FUT.test(p), nums: (p.match(NUM) || []).map(x => x.replace(/\s+/g, '')).slice(0, 2) });
  });
  const I = IMPL[k] || IMPL['기타'];
  if (!facts.length) return (where ? `${rg} — ` : '') + (WHY[k] || WHY['기타']);
  if (NEG.test(t) && !facts.some(f => f.dir && !NEG.test(f.subj)) || NEG.test(t) && /(아니다|아냐|않)/.test(t)) return `${where}${facts[0].subj} 흐름을 두고 나온 전망·의견 기사예요 — 사실 확정이 아니라 한 가지 시각이에요. ${I[''] || IMPL['기타']['']}`;
  const dirs = facts.filter(f => f.dir).slice(0, 2), topic = facts.find(f => !f.dir);
  const main = dirs.find(f => KSUBJ[k] && KSUBJ[k].test(f.subj)) || (KSUBJ[k] ? null : dirs[0]);
  const impl = (main && I[main.dir]) || I[''] || IMPL['기타'][''];
  if (!dirs.length) { const nn = (t.match(NUM) || []).map(x => x.replace(/\s+/g, '')).slice(0, 2); return `${where}${facts[0].subj} 소식이에요${nn.length ? `(제목 속 숫자 ${nn.join('·')})` : ''}. ${impl}`; }
  const body = dirs.map((f, i) => `${f.subj}${iga(f.subj)}${f.nums.length ? ' ' + f.nums.join('·') : ''} ${verbOf(f, i === dirs.length - 1)}`).join(', ');
  return `${where}${topic && topic.subj !== dirs[0].subj ? topic.subj + ' — ' : ''}${body} 소식이에요. ${impl}`;
}
function hash(s) { let h = 5381; s = String(s || ''); for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); }

/** 핵심: 모은 기사(여러 검색어, 중복 포함) → news.json 내용 */
function build(raw, nowMs, top) {
  const W = windowOf(nowMs), seen = new Set(), items = [];
  (raw || []).forEach(r => {
    const ms = pubMs(r.pd); if (!isFinite(ms) || ms < Math.min(W.from, BIG_LONG.test(String(r.t || '')) ? nowMs - BIG_H * 3600e3 : W.from) || ms > W.to + 15 * 60e3) return;   // 날짜 불확실·창 밖·미래는 버림(큰 이슈는 120시간)
    const t = String(r.t || '').trim(); if (t.length < 8 || !RE_KEEP.test(t) || RE_DROP.test(t) || RE_EVENT.test(t) || isForeign(t) || isOff(t)) return;
    if (!/^https:\/\//.test(String(r.u || '')) || !r.src) return;
    const key = r.src + '|' + norm(t); if (seen.has(key)) return; seen.add(key);
    items.push({ t, src: String(r.src).slice(0, 40), u: r.u, ms });
  });
  items.sort((a, b) => a.ms - b.ms);
  const groups = cluster(items).map(g => {
    const srcs = [...new Set(g.map(x => x.src))];
    /* 대표 제목: 다른 기사와 가장 많이 겹치는 제목(가장 '그 이슈다운' 제목), 같으면 먼저 나온 것 */
    let rep = g[0], rv = -1;
    g.forEach(x => { const v = g.reduce((s, y) => s + (x === y ? 0 : sim(x, y)), 0); if (v > rv + 1e-9) { rv = v; rep = x; } });
    const k = kindOf(rep.t) !== '기타' ? kindOf(rep.t) : kindOf(g.map(x => x.t).join(' '));
    const rg = regionOf(rep.t) || '';
    const last = Math.max(...g.map(x => x.ms));
    const big = g.some(x => BIG_LONG.test(x.t)) || (srcs.length >= 2 && g.some(x => BIG.test(x.t))) ? 1 : 0;   // 여러 언론(2곳 이상)이 다룬 규제·금리·세법, 또는 최고·역대·분양가
    return Object.assign({ id: hash(norm(g[0].t)), t: rep.t.slice(0, 120), src: rep.src, u: rep.u, d: kstIso(rep.ms), k, rg, n: srcs.length, why: whyOf(k, rg, rep.t), _last: last }, big ? { big } : {});
  });
  /* 선정 점수(대표 12/13 08:45 — ChatGPT #132 와 같은 기준): 매체 수 × 종류·지역 무게(세금·대출·정책·전세 높게, 분양 홍보 감점) × 최근 24시간 × 급변 × 서울·수도권 핵심지 */
  groups.forEach(g => { g._s = scoreOf(g, nowMs); g.sc = Math.round(g._s * 10) / 10; g.matter = impOf(g.k, (nowMs - g._last) / 3600e3, g.n); });
  groups.sort((a, b) => b._s - a._s || b.n - a.n || b._last - a._last);
  /* 큰 이슈 최소 2개 자리(보도 수가 적어도) — 나머지는 점수 순 */
  const T0 = top || TOP, bigs = groups.filter(g => g.big).slice(0, 2), rest = groups.filter(g => bigs.indexOf(g) < 0);
  const out = bigs.concat(rest).slice(0, T0).sort((a, b) => b._s - a._s || b.n - a.n).map(g => { delete g._last; delete g._s; return g; });
  return { at: new Date(nowMs).toISOString(), win: [kstIso(W.from), kstIso(W.to)], src: 'Google 뉴스 검색(제목·언론사·링크만) — 집예보가 묶고 정리', items: out };
}

const SHOCK = /(급등|급락|폭등|폭락|최고가|역대|사상\s*최고|최저|급증|급감|반토막|패닉)/;
const CORE = /(강남|서초|송파|용산|성동|마포|목동|여의도|반포|압구정|잠실|한남|분당|판교|과천)/;
/** 선정 점수: n(매체 수) × weight(종류·지역·분양 홍보 0.4) × 최근(24시간 1.5 · 48시간 1.0 · 그 전 0.7) × 급변 1.3 × 핵심지 1.2 */
function scoreOf(g, nowMs) {
  const age = (nowMs - g._last) / 3600e3, rec = age <= 24 ? 1.5 : age <= 48 ? 1 : 0.7;
  return g.n * weight(g.k, g.rg, g.t) * rec * (SHOCK.test(g.t) ? 1.3 : 1) * (CORE.test(g.t) ? 1.2 : 1);
}
/* 왜 중요한지 한 줄(대표 12/13 08:45) — 종류별로 '나에게 무엇이 달라지나'. 기사 문장 복사 없음 · 다른 앱 이름 없음 · 투자 권유 없음 */
const IMP = {
  '대출': '대출 한도·이자가 바뀌면 집을 사거나 전세를 얻을 때 마련할 돈이 달라져요.',
  '세금': '사고·갖고·팔 때 내는 세금이 바뀌면 같은 집이라도 손에 남는 돈이 달라져요.',
  '정책': '규제·제도가 바뀌면 살 수 있는 집과 대출·세금 조건이 함께 달라져요.',
  '전세': '보증금·계약 조건이 바뀌면 다음 전세 계약(갱신·이사) 계획에 바로 영향을 줘요.',
  '시장': '집값·거래 흐름은 지금 사거나 팔 때 가격을 가늠하는 기준이 돼요.',
  '공급': '입주·공급 물량은 주변 전세·매매 가격에 영향을 줄 수 있어요.',
  '청약': '청약 일정·자격이 바뀌면 준비할 통장·자금 계획이 달라져요.',
  '재건축': '정비사업 단계가 바뀌면 그 동네 집값과 이주 일정에 영향을 줘요.',
  '교통': '교통 계획은 개통 시기에 따라 출퇴근과 동네 선호를 바꿀 수 있어요.',
  '기타': '부동산 흐름을 이해하는 데 참고가 되는 소식이에요.'
};
function impOf(k, ageH, n) { return (n >= 3 ? `${n}개 언론이 다뤘어요. ` : '') + (IMP[k] || IMP['기타']); }

/* ---------- 전국 눈에 띄는 거래(대표 2026-12-07 08:14) — 매일 아침 브리핑(market.json kr.hi·kr.drop·himax, 국토교통부 공개 실거래 그대로)을 7일 동안 모아 둠 ----------
   주말처럼 어제 올라온 거래가 적은 날도 지난 7일 치를 보여 주려고. 숫자는 브리핑 값 그대로(새로 계산·추측 없음). 주간 자료(data/weekly)는 지역별 움직임만 */
const DKEEP = 7, DMAX = 40;
const dealKey = x => [x.g, x.a, x.b, x.dt, x.p, x.f == null ? '' : x.f].join('|');
function mergeDeals(prev, M, todayIso) {
  const out = new Map(), lim = new Date(Date.parse(todayIso + 'T00:00:00Z') - DKEEP * 864e5).toISOString().slice(0, 10);
  (Array.isArray(prev) ? prev : []).forEach(x => { if (x && x.at && x.at >= lim && x.a && x.p > 0) out.set(dealKey(x), x); });
  const kr = M && M.kr, at = M && /^\d{4}-\d\d-\d\d$/.test(String(M.date || '')) ? M.date : '';
  if (kr && at && at >= lim) {
    const add = (x, ty) => { if (!x || !x.a || !(x.p > 0) || !/^\d{5}$/.test(String(x.g || ''))) return; const k = dealKey(x); const o = Object.assign({}, out.get(k) || {}, x, { ty: (out.get(k) || {}).ty || ty, at: (out.get(k) || {}).at || at }); out.set(k, o); };
    (kr.hi || []).forEach(x => add(x, 'hi')); if (kr.himax) add(kr.himax, 'hi'); (kr.drop || []).forEach(x => add(x, 'drop'));
  }
  return [...out.values()].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, DMAX);
}
function weekMoves(ix, W) {
  if (!W || !W.top || !W.top.w) return null;
  const pick = a => (a || []).slice(0, 3).map(x => ({ c: x.c, nm: x.nm, sd: x.sd, chg: x.chg, np: x.np }));
  return { w: W.w, from: W.from, to: W.to, status: W.status, up: pick(W.top.w.up), down: pick(W.top.w.down), url: ix && ix.latest ? `https://chrisjangdaejang-ux.github.io/jangdaejang-calc/weekly/${ix.latest}/` : '' };
}
const DATA_URL = process.env.DATA_URL || 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/';
async function getJ(u) { try { const r = await fetch(u, { cache: 'no-store' }); return r.ok ? r.json() : null; } catch (e) { return null; } }

async function fetchAll(qs) {
  const raw = [];
  for (const q of qs) {
    try {
      const r = await fetch(RSS(q), { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; news-reader)' } });
      if (!r.ok) { console.log(`[news] ${q}: HTTP ${r.status}`); continue; }
      const its = parseRss(await r.text()); raw.push(...its); console.log(`[news] ${q}: ${its.length}건`);
    } catch (e) { console.log(`[news] ${q}: 실패 ${String(e && e.message || e).slice(0, 80)}`); }
  }
  return raw;
}
/* ---------- 30일 기록(대표 12/10 13:40 '부동산 뉴스 내용도 전부 파악' — 내 비서 '요즘 시장 어때?'·'오늘의 흐름'·30일 흐름, assets/asst-plan.js) ----------
   6시간마다 고른 이슈(제목·언론사·링크·날짜·종류·지역·다룬 언론사 수만 — 기사 문장은 싣지 않음)를 직전 news.json 의 hist 에 쌓고 30일 지난 것은 지워요.
   같은 이슈(id 또는 같은 정리 제목)는 한 줄 — 다룬 언론사 수가 더 많은 쪽, 처음 본 날(d)은 더 이른 쪽. 최대 HIST_MAX 줄(언론사 수 많은 순으로 남김) */
const HIST_DAYS = 30, HIST_MAX = 300;
function mergeHist(prev, items, todayIso) {
  const lim = new Date(Date.parse(todayIso + 'T00:00:00Z') - HIST_DAYS * 864e5).toISOString().slice(0, 10);
  const key = x => norm(x.t).replace(/\s+/g, '');
  const byId = new Map(), byT = new Map(), out = [];
  const put = x => {
    if (!x || !x.t || !/^\d{4}-\d{2}-\d{2}$/.test(String(x.d || '')) || x.d < lim || x.d > todayIso) return;
    const r = { id: x.id || '', t: String(x.t).slice(0, 120), src: x.src || '', u: /^https:\/\//.test(String(x.u || '')) ? x.u : '', d: x.d, k: x.k || '', rg: x.rg || '', n: +x.n || 1 };
    const o = (r.id && byId.get(r.id)) || byT.get(key(r));
    if (o) { if (r.n > o.n) Object.assign(o, { t: r.t, src: r.src, u: r.u || o.u, n: r.n, k: r.k || o.k, rg: r.rg || o.rg }); if (r.d < o.d) o.d = r.d; return; }
    out.push(r); if (r.id) byId.set(r.id, r); byT.set(key(r), r);
  };
  (Array.isArray(prev) ? prev : []).forEach(put); (Array.isArray(items) ? items : []).forEach(put);
  return out.sort((a, b) => b.n - a.n || String(b.d).localeCompare(String(a.d))).slice(0, HIST_MAX).sort((a, b) => String(b.d).localeCompare(String(a.d)) || b.n - a.n);
}
async function main() {
  const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); if (a) return a.slice(k.length + 3); const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : ''; };
  const out = arg('out') || 'data/news.json', nowMs = arg('now') ? Date.parse(arg('now')) : Date.now();
  const raw = arg('fixture') ? parseRss(fs.readFileSync(arg('fixture'), 'utf8')) : await fetchAll(QUERIES);
  const N = build(raw, nowMs);
  /* 거래·주간 움직임: 직전 news.json(--prev 또는 공개본)에 쌓인 7일 치 + 오늘 브리핑 */
  const prevF = arg('prev'), prev = prevF && fs.existsSync(prevF) ? JSON.parse(fs.readFileSync(prevF, 'utf8')) : arg('fixture') ? null : await getJ(DATA_URL + 'news.json');
  const M = arg('market') ? JSON.parse(fs.readFileSync(arg('market'), 'utf8')) : arg('fixture') ? null : await getJ(DATA_URL + 'brief/market.json');
  N.deals = mergeDeals(prev && prev.deals, M, kstIso(nowMs));
  if (!arg('fixture')) { const ix = await getJ(DATA_URL + 'weekly/index.json'); const W = ix && ix.latest ? await getJ(DATA_URL + 'weekly/' + ix.latest + '.json') : null; N.wk = weekMoves(ix, W) || (prev && prev.wk) || null; }
  console.log(`[news] 눈에 띄는 거래(7일) ${N.deals.length}건 · 주간 ${N.wk ? N.wk.w : '없음'}`);
  console.log(`[news] 모은 기사 ${raw.length}건 → 이슈 ${N.items.length}개 (창 ${N.win.join('~')})`);
  N.items.forEach((x, i) => console.log(`[news] ${i + 1}. [${x.k}${x.rg ? '·' + x.rg : ''}] 언론사 ${x.n}곳 · ${x.d} · ${x.t}`));
  if (N.items.length < 3) {
    /* 뉴스가 안 모이면 직전 뉴스는 그대로 두되(지난 소식은 화면이 날짜로 걸러요) 거래 모음은 새로 */
    if (prev && Array.isArray(prev.items) && (N.deals.length || N.wk)) { fs.writeFileSync(out, JSON.stringify(Object.assign({}, prev, { deals: N.deals, wk: N.wk || prev.wk || null, hist: mergeHist(prev.hist, prev.items, kstIso(nowMs)) }))); console.log('[news] 뉴스 3개 미만 — 뉴스는 직전 그대로, 거래만 새로'); }
    else console.log('[news] 이슈가 3개보다 적어요 — 직전 파일 그대로 둠');
    process.exitCode = 2; return;
  }
  N.hist = mergeHist(prev && prev.hist, N.items.concat(prev && Array.isArray(prev.items) ? prev.items : []), kstIso(nowMs));
  console.log(`[news] 30일 기록 ${N.hist.length}줄`);
  fs.writeFileSync(out, JSON.stringify(N));
  console.log('[news] 씀: ' + out);
}
module.exports = { scoreOf, impOf, IMP, SHOCK, CORE, mergeHist, HIST_DAYS, HIST_MAX, BIG, BIG_H, isForeign, isOff, RE_OFF, canon, RE_EVENT, weight, isPromo, mergeDeals, weekMoves, dealKey, parseRss, windowOf, cluster, sim, kindOf, regionOf, whyOf, build, norm, words, QUERIES, TOP };
if (require.main === module) main().catch(e => { console.log('[news] 멈춤: ' + String(e && e.message || e).slice(0, 200)); process.exitCode = 1; });
