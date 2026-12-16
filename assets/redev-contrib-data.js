/* 재건축·재개발 공개 분담금·조합원 분양가 자료(대표 12/16 18:45 '신문기사·조합 등 신뢰할 수 있는 곳을 찾아 비슷하면 맞다고 본다, 확정이면 확정이라는 근거를'
   · 21:04 '은마 한 곳이 아니라 모든 재건축·재개발에 어떻게 적용할지가 중요').
   redev_value(assets/asst-data-tools.js) 가 구역 id(data/redev/zones.json 의 id)로 찾아 씀 — 이름 매칭은 보조(name).
   모양: zones[<구역 id>] = {
     name, gu,
     status : 'final'(관리처분인가로 확정) | 'union'(조합 추정·분양신청 공고·관리처분계획안) | 'report'(언론 보도 추정)
     asOf   : 'YYYY-MM-DD' 자료 기준일(공고·인가·보도일) — 1년 넘으면 화면에 '오래된 추정'
     cost   : 공사비 3.3㎡당 만 원(있으면) · ratio: 비례율 %(있으면)
     map    : { '<기존 전용㎡>><새 전용㎡>': 추가 분담금 만 원 } — 기존 '*' 는 평형 무관(재개발 등)
     refund : { 같은 키: 돌려받는 돈(환급) 만 원 } — 금액은 모두 양수로 적고 환급은 여기에
     avg    : 평균 조합원 분담금 만 원(평형별 값이 없고 평균만 보도된 경우)
     mp     : { '<새 전용㎡>': 조합원 분양가 만 원 또는 [낮음, 높음] } — 분담금 = 조합원 분양가 − 내 권리가액(감정가 × 비례율)
     rcp    : 재건축초과이익 부담금 예정액 { avg(1인당 평균 만 원), asOf, note, src[] }
     note   : 출처 사이 차이·계산 기준 등
     src    : [{ t, url, date }] — 신문사 기사·조합·구청 우선. 숫자는 출처에 적힌 그대로(지어내지 않음)
   }
   못 찾은 구역은 적지 않음(PR 본문 not_found). 고칠 때: 출처 날짜가 더 최신·공식인 값으로 바꾸고 차이는 note 에.
   브라우저 window.JDJ_REDEV_CONTRIB, node require 둘 다. 시험: node tools/redev-contrib-data-test.js */
(function (root) {
  'use strict';
  const D = {
    v: '2026-12-16',
    zones: {
      '11680은마아파트': { name: '은마아파트', gu: '강남구', status: 'union', asOf: '2026-09-22', cost: 950, ratio: 83.14,
        map: { '84>84': 43021, '76>76': 44813, '76>84': 74000, '84>109': 130900, '76>109': 162300 },
        mp: { 59: 244800, 84: 323000, 109: 411500 },
        rcp: { avg: 46334, asOf: '2026-10-30', note: '재건축초과이익 부담금 예정액 1인당 평균(2035년 10월 준공 가정, 확정 아님 — 1세대 1주택 장기보유는 최대 70% 감경)',
          src: [{ t: '강남구청 보도자료 — 은마아파트 재건축부담금, 확정액 아닌 예정액', url: 'https://www.gangnam.go.kr/board/B_000031/1075588/view.do?mid=ID01', date: '2026-10-30' }] },
        note: '머니투데이 2026.9.29 는 31평(76㎡)→84㎡ 6억 5,266만·34평(84㎡)→84㎡ 3억 2,010만 원으로 보도 — 조합 분양신청 공고를 인용한 비즈워치 값(7.4억·4.3억)과 계산 기준이 달라 조합 공고 값을 씀',
        src: [{ t: '비즈워치 — 은마 재건축, 전용 84㎡ 그대로 가도 분담금 4.3억', url: 'https://news.bizwatch.co.kr/article/real_estate/2026/09/24/0002', date: '2026-09-24' },
          { t: '머니투데이 — 은마·잠실5·한남5 조합원 분양 신청 돌입…전용 84㎡ 25억~32억원', url: 'https://www.mt.co.kr/article/2026092914481837987', date: '2026-09-29' },
          { t: '한국경제 — 은마 재건축 부담금 4.6억', url: 'https://www.hankyung.com/article/2026110617271', date: '2026-11-06' }] },
      '11680개포주공67단지': { name: '개포주공6,7단지', gu: '강남구', status: 'union', asOf: '2026-08-03', cost: 890, ratio: 79.25,
        map: { '60>84': 57828, '73>84': 33874, '73>100': 71711, '84>100': 54466, '84>110': 79479, '84>119': 100234 },
        note: '관리처분계획인가 신청 때 조합 추정값(직전 분양신청보다 2,200만~1억 500만 원 늘어남) · 뉴스1 2026.1.14 는 83㎡→84㎡ 1억 원대로 보도',
        src: [{ t: 'MTN — 개포주공6·7단지, 관리처분인가 접수…내년 초 이주 청신호', url: 'https://news.mtn.co.kr/news-detail/2026080218292426110', date: '2026-08-03' },
          { t: '뉴스1 — 같은 평형인데 10억 더 내라? 공사비 급등에 재건축 분담금 폭탄', url: 'https://www.news1.kr/realestate/general/6037767', date: '2026-01-14' }] },
      '11710잠실주공5단지': { name: '잠실주공5단지', gu: '송파구', status: 'union', asOf: '2026-09-29', ratio: 86.15,
        map: { '76>107': 54275 }, refund: { '76>84': 50650 },
        mp: { 59: 234993, 84: 303078, 107: 408004 },
        note: '34평형(전용 76㎡) 기준 조합원 분양신청 추정값(사업시행계획안 기준) — 설계 변경 뒤 분양신청을 다시 받을 예정',
        src: [{ t: '머니투데이 — 은마·잠실5·한남5 조합원 분양 신청 돌입…전용 84㎡ 25억~32억원', url: 'https://www.mt.co.kr/article/2026092914481837987', date: '2026-09-29' }] },
      '11680압구정아파트지구특별계획구역4': { name: '압구정4구역', gu: '강남구', status: 'report', asOf: '2026-01-14', cost: 1280, ratio: 46.02,
        map: { '101>84': 93385, '208>139': 125776 },
        note: '머니투데이 2026.1.8 은 208㎡→139㎡ 12억 5,000만 원으로 보도 — 더 최신인 뉴스1 값(12억 5,776만)을 씀',
        src: [{ t: '머니투데이 — 압구정 드디어 재건축 좋아했더니…분담금 눈덩이', url: 'https://www.mt.co.kr/estate/2026/01/08/2026010716144149099', date: '2026-01-08' },
          { t: '뉴스1 — 같은 평형인데 10억 더 내라? 공사비 급등에 재건축 분담금 폭탄', url: 'https://www.news1.kr/realestate/general/6037767', date: '2026-01-14' }] },
      '11680압구정아파트지구특별계획구역2': { name: '압구정2구역', gu: '강남구', status: 'report', asOf: '2026-01-14', cost: 1150, ratio: 42.36,
        map: { '152>128': 105700 },
        note: '2024년 추정 분담금은 3억 2,000만 원이었음(공사비 1,000만→1,150만 원, 비례율 61.11%→42.36%)',
        src: [{ t: '뉴스1 — 같은 평형인데 10억 더 내라? 공사비 급등에 재건축 분담금 폭탄', url: 'https://www.news1.kr/realestate/general/6037767', date: '2026-01-14' },
          { t: '머니투데이 — 압구정 드디어 재건축 좋아했더니…분담금 눈덩이', url: 'https://www.mt.co.kr/estate/2026/01/08/2026010716144149099', date: '2026-01-08' }] },
      '11650반포주공1단지3주구': { name: '반포주공1단지(3주구)', gu: '서초구', status: 'report', asOf: '2026-08-31',
        rcp: { avg: 34700, asOf: '2026-08-31', note: '재건축초과이익 부담금 예정액 1인당 평균(조합원 1,484명 총 5,149억 원 — 확정 아님)',
          src: [{ t: '뉴시스 — 재건축 운명 가른 2017년…반포124 0원 vs 트리니원 3.5억', url: 'https://newsis.com/view/NISX20261120_0003877407', date: '2026-11-21' }] },
        note: '비즈워치 2026.9.11 은 서울시 7월 말 기준 5,026억 원(1인당 단순 3억 1,787만 원)으로 보도',
        src: [{ t: '뉴시스 — 재건축 운명 가른 2017년…반포124 0원 vs 트리니원 3.5억', url: 'https://newsis.com/view/NISX20261120_0003877407', date: '2026-11-21' },
          { t: '비즈워치 — 래미안 트리니원 재초환 부담금 3억이라고요?', url: 'https://news.bizwatch.co.kr/article/real_estate/2026/09/10/0031', date: '2026-09-11' }] },
      '11470신정4': { name: '신정4', gu: '양천구', status: 'final', asOf: '2025-09-23', cost: 762, ratio: 102.06,
        mp: { 59: 80428, 84: 102726 },
        note: '관리처분계획인가(2025.9.23) 기준 조합원 평균 분양가',
        src: [{ t: '디벨로퍼뉴스 — 신정4구역, 양천구 첫 하이엔드 아파트로 관리처분인가', url: 'https://www.dpnews.co.kr/news/articleView.html?idxno=990', date: '2025-09-23' }] },
      '11140신당8': { name: '신당8', gu: '중구', status: 'final', asOf: '2025-12-31', cost: 717, ratio: 101,
        mp: { 59: 60800, 84: 78600 },
        note: '관리처분계획 기준 조합원 평균 분양가',
        src: [{ t: '디벨로퍼뉴스 — 신당8구역 재개발, 14개월 만에 전 세대 이주 완료', url: 'https://www.dpnews.co.kr/news/articleView.html?idxno=1300', date: '2025-12-31' }] },
      '11620신림1': { name: '신림1', gu: '관악구', status: 'union', asOf: '2026-06-30', cost: 730, ratio: 100.92,
        mp: { 59: [74200, 80900], 84: [94400, 95400], 102: 108900, 114: 120800, 142: 193800 },
        note: '조합원 추정 분양가 · 보도 사례: 권리가액 약 3억 원 빌라가 84㎡ 신청 때 분담금 약 6억 4,000만 원',
        src: [{ t: '헤럴드경제 — 조합원 추정분양가 국평 9억원대…신림1구역', url: 'https://www.heraldk.com/article/2026063018251382730', date: '2026-06-30' }] },
      '11590노량진1': { name: '노량진1', gu: '동작구', status: 'union', asOf: '2025-03-25', ratio: 100.6,
        mp: { 39: 52220, 59: [83507, 84948], 84: [105688, 109451], 99: [120196, 126500], 134: [228800, 231300] },
        note: '조합원 분양가 공개(추정 비례율) · 보도 사례: 84㎡ 추가 납부 5,000만~8,800만 원, 99㎡ 1억 9,596만~2억 5,900만 원',
        src: [{ t: '헤럴드경제 — 한강뷰 펜트하우스 23억…노량진1구역 조합원 분양가 공개', url: 'https://www.heraldk.com/article/2025032518235136245', date: '2025-03-25' }] },
      '11170한남4구역': { name: '한남4구역', gu: '용산구', status: 'report', asOf: '2026-05-18',
        mp: { 113: 330000, 135: 420000 },
        note: '84㎡ 조합원 분양가는 26억 원 초반으로만 보도(정확한 값 없음) · 사업시행인가 때보다 4억~9억 원 오름',
        src: [{ t: '서울경제 — 3구역 철거·4구역 조합원 분양 속도전…84㎡ 프리미엄만 25억대', url: 'https://www.sedaily.com/article/20045509', date: '2026-05-18' }] },
      '11170한남5구역': { name: '한남5구역', gu: '용산구', status: 'union', asOf: '2026-09-29',
        mp: { 59: 206000, 84: 258000, 114: 319000 },
        note: '조합원 분양신청(2026.10~11) 안내 분양가',
        src: [{ t: '머니투데이 — 은마·잠실5·한남5 조합원 분양 신청 돌입…전용 84㎡ 25억~32억원', url: 'https://www.mt.co.kr/article/2026092914481837987', date: '2026-09-29' }] },
      '11170한남2구역': { name: '한남2구역', gu: '용산구', status: 'union', asOf: '2024-03-15', ratio: 100,
        mp: { 38: 99626, 59: [141722, 145236], 74: [171974, 176706], 84: [189899, 195587], 103: [232994, 237228], 137: 303010, 149: 326651, 151: 330216 },
        note: '조합원 분양가 공개(설계·공사비 변경 전 — 바뀔 수 있음) · 관리처분계획인가 2025년 7월',
        src: [{ t: '뉴데일리 — 한남2 조합원 분양가 공개…국평 84㎡ 19.5억원', url: 'https://biz.newdaily.co.kr/site/data/html/2024/03/15/2024031500310.html', date: '2024-03-15' },
          { t: '아시아경제 — 한남2 비례율 100%', url: 'https://view.asiae.co.kr/article/2024031809571389202', date: '2024-03-18' }] },
      '11710마천3': { name: '마천3', gu: '송파구', status: 'union', asOf: '2026-09-23',
        mp: { 59: [109300, 110000], 74: [127500, 128200], 84: [134100, 137500], 103: [149000, 150100] },
        note: '조합원 추정 분양가(관리처분인가 신청 전)',
        src: [{ t: 'MTN — 마천3구역, 연내 관리처분인가 신청…송파 자이 아스트라 속도', url: 'https://news.mtn.co.kr/news-detail/2026092314382441910', date: '2026-09-23' }] },
      '11230이문4': { name: '이문4', gu: '동대문구', status: 'union', asOf: '2023-11-22',
        mp: { 59: 66000, 84: 84200, 107: 103000 },
        note: '관리처분계획상 조합원 분양가(관리처분인가 2024년 4월)',
        src: [{ t: '서울경제 — 이문·휘경뉴타운 대장 이문4구역 일반분양가 59㎡ 8.2억', url: 'https://m.sedaily.com/article/13795728', date: '2023-11-22' }] },
      '11380불광5': { name: '불광5', gu: '은평구', status: 'union', asOf: '2024-05-14', ratio: 104.76,
        mp: { 59: 62000, 84: 81000 },
        note: '관리처분(안) 조합원 분양가 24평 6.2억·34평 8.1억·43평 9.3억(공급 평형 표기 — 전용 59·84㎡로 근사)',
        src: [{ t: '하우징워치 — 불광5구역, 관리처분(안) 수립 내용은?', url: 'https://www.housingwatch.co.kr/news/article.html?no=24190', date: '2024-05-14' }] },
      '11590흑석11': { name: '흑석11', gu: '동작구', status: 'report', asOf: '2026-12-11',
        mp: { 59: [77000, 80000], 84: 109000 },
        note: '84㎡ 약 10억 9,000만 원 수준(보도)',
        src: [{ t: '시사저널e — 재개발 1+1 분양의 역설…공사비 상승에 커지는 조합원 갈등', url: 'https://www.sisajournal-e.com/news/articleView.html?idxno=425738', date: '2026-12-11' }] },
      '11500방화5': { name: '방화5', gu: '강서구', status: 'union', asOf: '2024-05-02', cost: 660, ratio: 102.68,
        mp: { 59: [75000, 79000], 84: [95000, 100000], 117: [130000, 138000], 132: 192000 },
        note: '관리처분(안) 조합원 분양가·추정 비례율(공사비 3.3㎡당 약 660만 원 가정)',
        src: [{ t: '하우징워치 — 방화5구역, 관리처분(안) 수립 속전속결…84㎡ 일분가 12억대', url: 'https://www.housingwatch.co.kr/news/article.html?no=24162', date: '2024-05-02' }] },
      '11500방화3': { name: '방화3', gu: '강서구', status: 'report', asOf: '2024-01-08', ratio: 100.33,
        mp: { 59: 81700, 84: 103000 },
        note: '사업시행(안) 단계 추정 — 24평 8.17억·33평 10.3억(공급 평형 표기 — 전용 59·84㎡로 근사)',
        src: [{ t: '하우징워치 — 방화3구역, 사업시행(안) 총회 올린다…비례율 100.33% 추산', url: 'https://www.housingwatch.co.kr/news/article.html?no=23842', date: '2024-01-08' }] },
      '11380증산5': { name: '증산5', gu: '은평구', status: 'union', asOf: '2023-04-24', ratio: 99.94,
        mp: { 58: [47900, 48800], 84: [62000, 62900], 102: [70900, 71600] },
        note: '재분양 신청 때 조합원 추정 분양가 · 보도 사례: 종전자산 4억 원이면 58A 7,924만 원 추가',
        src: [{ t: '하우징워치 — 비례율 99% 증산5구역, 조합원 재분양 배경은', url: 'https://www.housingwatch.co.kr/news/article.html?no=23128', date: '2023-04-24' }] },
      '11290정릉골': { name: '정릉골', gu: '성북구', status: 'report', asOf: '2025-09-25',
        avg: 50000,
        note: '관리처분인가 뒤 조합원에게 통보된 분담금 예정액 평균 5억 원 수준(보도 — 평형별 값 없음)',
        src: [{ t: '지이코노미 — 정릉골 재개발 내막① 분담금 쇼크와 조합 내 권력 다툼', url: 'https://www.geconomy.co.kr/news/article.html?no=307557', date: '2025-09-25' }] }
    }
  };
  const ST = { final: '확정', union: '조합 추정', report: '보도 추정' };
  const ym = d => { const m = /^(\d{4})-(\d{2})/.exec(String(d || '')); return m ? `${m[1]}.${+m[2]}` : ''; };
  const days = (a, b) => { const x = Date.parse(a), y = Date.parse(b); return isFinite(x) && isFinite(y) ? Math.round((y - x) / 864e5) : 0; };
  /** 상태 문구: final → '확정(관리처분인가 2025.9)', union → '조합 추정(2026.9 공고 — 확정 아님)', report → '보도 추정(2026.1 — 확정 아님)' + 1년 넘으면 '오래된 추정' */
  function label(e, today) {
    if (!e) return '';
    const old = today && days(e.asOf, today) > 365;
    const s = e.status === 'final' ? `확정(관리처분인가 ${ym(e.asOf)})` : e.status === 'union' ? `조합 추정(${ym(e.asOf)} 공고 — 확정 아님)` : `보도 추정(${ym(e.asOf)} — 확정 아님)`;
    return old ? `${s} · ${e.status === 'final' ? '1년 넘은 자료' : '오래된 추정'}` : s;
  }
  const norm = s => String(s || '').replace(/\s|아파트|재건축|재개발|구역|단지|\(|\)|,|·/g, '').toLowerCase();
  /** 구역 id 로(우선), 없으면 이름으로(보조) */
  function find(id, name) {
    if (id && D.zones[id]) return Object.assign({ id }, D.zones[id]);
    const n = norm(name); if (!n) return null;
    const k = Object.keys(D.zones).find(k => norm(D.zones[k].name) === n);
    return k ? Object.assign({ id: k }, D.zones[k]) : null;
  }
  /** 가장 가까운 키(전용 ±tol㎡ 안이면 같은 평형) — xs 숫자 목록 */
  const near = (xs, a, tol) => { let b = null; xs.forEach(x => { const d = Math.abs(x - a); if (d <= tol && (b == null || d < Math.abs(b - a))) b = x; }); return b; };
  /** 기존 면적 old·새 면적 neu → { v(만 원, 환급은 음수), key, refund } | null. 기존 면적을 모르면(0) '*' 키 */
  function pick(e, old, neu, tol) {
    tol = tol == null ? 5 : tol;
    const keys = [].concat(Object.keys(e.map || {}).map(k => [k, 1]), Object.keys(e.refund || {}).map(k => [k, -1])).map(([k, sgn]) => { const m = /^(\*|\d+)>(\d+)$/.exec(k); return m ? { k, sgn, o: m[1] === '*' ? null : +m[1], n: +m[2] } : null; }).filter(Boolean);
    const nKey = near(keys.map(x => x.n), neu, tol); if (nKey == null) return null;
    const cand = keys.filter(x => x.n === nKey);
    let hit = null;
    if (old > 0) { const oKey = near(cand.filter(x => x.o != null).map(x => x.o), old, tol); if (oKey != null) hit = cand.find(x => x.o === oKey); }
    if (!hit) hit = cand.find(x => x.o == null) || null;
    if (!hit) return null;
    const v = hit.sgn > 0 ? e.map[hit.k] : -e.refund[hit.k];
    return { v, key: hit.k, refund: hit.sgn < 0 };
  }
  /** 조합원 분양가(새 면적에 가장 가까운 키, ±tol) → { lo, hi, area } */
  function mpOf(e, neu, tol) {
    if (!e || !e.mp) return null;
    const k = near(Object.keys(e.mp).map(Number), neu, tol == null ? 5 : tol); if (k == null) return null;
    const v = e.mp[k]; return Array.isArray(v) ? { lo: v[0], hi: v[1], area: k } : { lo: v, hi: v, area: k };
  }
  const API = { DATA: D, zones: D.zones, ST, label, find, pick, mpOf, norm };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_REDEV_CONTRIB = API;
})(typeof window !== 'undefined' ? window : this);
