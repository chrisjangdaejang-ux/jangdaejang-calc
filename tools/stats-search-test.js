/* 집예보 통계 찾기 시험 — node tools/stats-search-test.js
   대표 12/25 13:18 '집예보가 가지고 있는 모든 통계는 검색 가능해야해'.
   ① 통계 모음 목록(assets/stats-catalog.js)의 모든 통계가 쉬운 검색어 하나 이상으로 찾아지는지(목록에 새 통계를 넣으면 여기 검색어도 넣어야 통과)
   ② 지도 '지역 분석' 통계 층 29가지(점 층 미세먼지·지하철 승하차 포함)(assets/region-core.js IND + assets/map-stats.js LAYERS)가 모두 찾아지고 그 층으로 열리는지
   ③ AI 비서 도구 66개(assets/assistant-tools.js)를 통계/계산기로 빠짐없이 나누고, 통계 도구는 찾을 수 있는 통계 항목과 이어지는지
   ④ 지역: 전국 시·군·구 256곳 · 동 이름 · 역 이름을 읽어 그 지역으로 여는지, 단지 이름을 통계로 가로채지 않는지
   ⑤ 결과가 없으면 비슷한 통계를 추천하는지 · 화면(통계 모음·지도·첫 화면·전체 기능)이 같은 색인을 싣는지 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const X = require('../assets/stats-index.js'), C = require('../assets/stats-catalog.js');
const T = require('../assets/assistant-tools.js'), RC = require('../assets/region-core.js'), MST = require('../assets/map-stats.js');
const BJD = JSON.parse(read('assets/bjd.json'));
const R = X.regions(BJD), E = X.build(C);
let pass = 0, fail = 0;
const check = (name, ok, extra) => { if (ok) pass++; else { fail++; console.log('  실패:', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 500)); } };
const F = q => X.find(q, { C, R, E });
const ids = res => res.hits.slice(0, 3).map(h => h.it.id);

/* ① 통계마다 검색어(사람들이 칠 법한 말 — 지역을 섞은 것 포함). 앞 3개 안에 그 통계가 있어야 통과 */
const Q = {
  mine: '단지 실거래가', aptlist: '구별 단지 목록', trend: '강남구 집값 오르나', mapprice: '평당가 변동률 지도', rix: '송파구 부동산원 지수', weekly: '주간 실거래 동향',
  temp: '해운대 시장 분위기', rank: '아파트 순위', check: '매물 가격 확인', villa: '빌라 시세', villatr: '빌라 거래 목록 은평구', offi: '오피스텔 시세', housetr: '단독주택 매매 거래',
  comm: '상가 시세', commlist: '상업업무용 거래', factory: '공장 창고 거래', land: '땅값 양평', landtr: '토지 거래 목록', parcel: '공시지가', presaletr: '분양권 거래 화성',
  trades: '실거래 내역', factors: '집값 요인 성적표', lab: '집예보 연구소', vol: '송파구 거래량', mapvol: '거래 늘어난 곳', out: '외지인 매입', mapjr: '전세가율 지도',
  lease_apt: '아파트 전세가율 마포', lease_villa: '빌라 수익률 강서구', lease_house: '다가구 수익률 노원구', lease_offi: '오피스텔 수익률', jeonse: '전월세 시세', hrent: '다가구 전세 월세',
  oneroom: '원룸 월세 관악', jacc: '전세사기 강서구', jsafe: '깡통전세 확률', commmkt: '상가 공실률', supply: '입주 물량 신축 LH', mapsup: '입주 예정 물량 지도', uns: '미분양',
  bunyang: '분양 일정', cy: '청약 공고', cyrate: '청약 경쟁률', cyscore: '청약 당첨 가점 커트라인', chungyak: '청약 가점 계산', bp: '서울 분양가', hh: '1인 가구 비율',
  age: '노후 주택 종로', vac: '빈집 제주', com: '출퇴근 성남', pop: '인구 이동 30대', buyer: '아파트 매수자 연령', inc: '근로자 급여 강남', loan: '주택담보대출 금리',
  refi: '대출 갈아타기', mapdev: '정비구역 수', zones: '재건축 구역 목록', zonemap: '재개발 구역 지도', devmap: 'GTX 개발 계획', cci: '건설 공사비', kicox: '산업단지 현황',
  life: '학군 관리비', retire: '은퇴 후 살 곳', food: '음식점 폐업 마포', air: '강남구 미세먼지', onbid: '공매 물건', ride: '지하철 승하차 강남역', nonres: '꼬마빌딩 순위 강남',
  own: '무주택 가구 비율 마포', live: '생활인구 강남구', hai: '주택구입부담지수 서울', cysp: '신혼부부 특공 경쟁률 강남'
};
check('통계 모음의 모든 통계에 검색어가 있음(새 통계는 검색어도 함께)', C.ITEMS.every(i => Q[i.id]), C.ITEMS.filter(i => !Q[i.id]).map(i => i.id));
check('검색어 목록에 없는 통계 id 없음', Object.keys(Q).every(id => C.ITEMS.some(i => i.id === id)), Object.keys(Q).filter(id => !C.ITEMS.some(i => i.id === id)));
const miss = [];
for (const it of C.ITEMS) { const q = Q[it.id]; if (!q) continue; const r = F(q); if (ids(r).indexOf(it.id) < 0) miss.push([it.id, q, ids(r)]); }
check(`모든 통계(${C.ITEMS.length}가지)가 검색어로 찾아짐(앞 3개 안)`, !miss.length, miss);
/* 이름 그대로 쳐도 찾아짐 */
const missT = C.ITEMS.filter(it => ids(F(it.t)).indexOf(it.id) < 0).map(it => it.id);
check('통계 이름 그대로 쳐도 찾아짐', !missT.length, missT);

/* ② 지도 통계 층 29가지 */
const LAYERS = RC.IND.map(i => i.id).concat(MST.LAYERS.map(l => l.id));
check('지도 통계 층 29가지(가격·거래량·입주·미분양·전세가율·외지인·정비 + 지역 분석 22(12/25 무주택·생활인구 추가) + 점 층 2)', LAYERS.length === 31 && new Set(LAYERS).size === 31, LAYERS.length);
const LQ = { price: '집값 변동률 강남구', vol: '아파트 거래량 지도', sup: '입주 예정 물량 지도', uns: '미분양 대구', jr: '전세가율 지도 수원', out: '외지인 매입 비율', dev: '정비구역 수 지도',
  hh: '1인 가구 노원구', age: '노후 주택 부산', vac: '빈집 비율 전남', com: '출퇴근 다른 시 비율', jacc: '전세보증 사고', temp: '시장 온도 대전', onbid: '온비드 공매',
  vjr: '빌라 전세가율', vyl: '빌라 수익률', ojr: '오피스텔 전세가율', oyl: '오피스텔 수익률 마포', cvac: '상가 공실률 종로', crent: '상가 임대료 종로', nb: '신축 현장',
  pop: '순이동 인구', buyer: '20대 30대 매수자', inc: '근로자 평균 급여', rix: '부동산원 전세지수', bp: '평균 분양가 경기', cy: '청약 당첨 가점 서울', own: '무주택 가구 비율 노원구', live: '생활인구 강남구', air: '미세먼지 측정소', ride: '지하철 승하차 지도' };
check('지도 층마다 검색어가 있음', LAYERS.every(id => LQ[id]), LAYERS.filter(id => !LQ[id]));
const lmiss = [];
for (const id of LAYERS) { const r = F(LQ[id] || id); if (!r.hits.slice(0, 3).some(h => h.layer === id)) lmiss.push([id, LQ[id], r.hits.slice(0, 3).map(h => h.it.id + '@' + h.layer)]); }
check('모든 지도 층이 찾아지고 그 층으로 열림', !lmiss.length, lmiss);
const lcat = MST.LAYERS.filter(l => !C.ITEMS.some(i => X.layersOf(i).indexOf(l.id) >= 0)).map(l => l.id);
check('지도 층은 모두 통계 모음 항목과 이어짐(같은 통계)', !lcat.length, lcat);
const mh = X.mapHref(C.ITEMS.find(i => i.id === 'lease_villa'), { code: '11500', sd: '11' }, null, 'vyl');
check('지도 층 주소: map/?m=reg&ri=층&rg=구', /^map\/\?m=reg&ri=vyl&rg=11500$/.test(mh), mh);

/* ③ AI 비서 도구 66개 — 통계(찾을 수 있는 통계 항목과 이어짐) / 계산·안내(통계 아님) */
const TOOL_ITEM = {
  danji_find: 'mine', recent_trades: 'mine', danji_compare: 'mine', future_plans: 'devmap', trade_volume: 'vol', region_rank: 'rank', nonres_rank: 'nonres', villa_gap: 'lease_villa',
  region_stats: 'hh', parcel_info: 'parcel', public_stats: 'air', market_lookup: 'jeonse', presale_notice: 'cy', life_info: 'life', near_station: 'life', news_rates: 'loan',
  budget_search: 'trades', future_value: 'factors', supply_info: 'supply', danji_facility: 'life', cy_scores: 'cyscore', area_trades: 'trades', region_lease: 'lease_apt',
  cy_notices: 'cy', cy_nearby: 'cyscore', redev_zone: 'zones', redev_stage: 'zones', redev_value: 'zones', redev_pick: 'zones', price_trend: 'trend', weekly_trend: 'weekly',
  oneroom_rent: 'oneroom', kkang_prob: 'jsafe', presale_deal: 'presaletr', market_temp: 'temp', comm_market: 'commmkt', building_price: 'villa', school_info: 'life', price_check: 'check', home_search: 'mine', lot_lookup: 'villa', comm_price: 'nonres'
};
const CALC = ['transfer_tax', 'acq_tax', 'loan_limit', 'afford', 'switch_funds', 'reg_check', 'comp_tax', 'chungyak', 'consult_topic', 'rule_info', 'calc_card', 'switch_recommend',
  'property_tax', 'gift_tax', 'house_count', 'closing_costs', 'loan_payment', 'refi_calc', 'hug_check', 'lease_calc', 'deal_calc', 'taxrule_calc', 'cy_special', 'cy_rules', 'sell_settle', 'sell_order', 'family_transfer', 'build_cost', 'comm_loan', 'jeonse_loan'];
const TN = Object.keys(T.TOOLS);
check('AI 비서 도구 66개 이상(12/25 기준 66 · 지번 건물 찾기 lot_lookup 추가 67)', TN.length >= 66, TN.length);
check('AI 비서 도구를 통계·계산기로 빠짐없이 나눔(새 도구는 여기 넣어야 통과)', TN.every(n => TOOL_ITEM[n] || CALC.indexOf(n) >= 0), TN.filter(n => !TOOL_ITEM[n] && CALC.indexOf(n) < 0));
check('통계 도구가 이어진 통계 항목은 모두 목록에 있음', Object.values(TOOL_ITEM).every(id => C.ITEMS.some(i => i.id === id)), Object.values(TOOL_ITEM).filter(id => !C.ITEMS.some(i => i.id === id)));
/* 동네 통계·공식 통계 주제(region_stats·public_stats topic)마다: 목록 항목(바로 보기) 또는 '자료 없음' 명시 */
const RS_TOPIC = { hh: 'hh', age: 'age', own: null, vac: 'vac', com: 'com', jacc: 'jacc', bp: 'bp', out: 'out', pop: 'pop', buyer: 'buyer', inc: 'inc', rix: 'rix' };
const PS_TOPIC = { cofix: null, hai: null, cci: 'cci', land: null, kicox: 'kicox', live: null, food: 'food', shop: 'food', bp: 'bp', jacc: 'jacc', air: 'air', ride: 'ride' };
check('region_stats 주제를 모두 나눔', T.TOOLS.region_stats.args.topic.opts.every(t => t in RS_TOPIC), T.TOOLS.region_stats.args.topic.opts.filter(t => !(t in RS_TOPIC)));
check('public_stats 주제를 모두 나눔', T.TOOLS.public_stats.args.topic.opts.every(t => t in PS_TOPIC), T.TOOLS.public_stats.args.topic.opts.filter(t => !(t in PS_TOPIC)));
/* 자료가 아직 없는 주제(own 무주택·다주택, cofix, hai, live, 청년 토지)는 목록에 넣지 않음 — 코픽스·금리를 치면 대출 금리 화면으로 */
check('코픽스·기준금리 → 대출 금리 화면', ids(F('코픽스')).indexOf('loan') >= 0 && ids(F('기준금리')).indexOf('loan') >= 0);
check('trade_volume 12종이 거래량 통계 하나로', F('공장 거래량').hits.some(h => h.it.id === 'vol') && F('분양권 거래량').hits.some(h => h.it.id === 'vol'));

/* ④ 대표 예시 — 지역과 함께면 그 지역으로 연 상태 */
const ex = (q, id, code, extra) => { const r = F(q), h = r.hits[0]; check(`예시 '${q}' → ${id}${code ? ' · ' + code : ''}`, h && h.it.id === id && (!code || (r.region && r.region.code === code)) && (!extra || extra(r)), { top: h && h.it.id, region: r.region, st: r.station }); return r; };
const a1 = ex('강남구 미세먼지', 'air', '11680'); check('미세먼지 → 통계 모음 바로 보기(강남구)', X.rows(a1, { C })[0].href === 'stats/?s=air&code=11680', X.rows(a1, { C })[0]);
ex('대기오염 강남구', 'air', '11680'); ex('강남구미세먼지', 'air', '11680'); ex('해운대 공기질', 'air', '26350');
const a2 = ex('청약 경쟁률', 'cyrate'); check('청약 경쟁률은 통계를 찾는 말(지도·첫 화면에서도 통계 먼저)', a2.strong && a2.only);
const a3 = ex('다가구 수익률 노원구', 'lease_house', '11350'); check('다가구 수익률 → 바로 보기 주소', X.rows(a3, { C })[0].href === 'stats/?s=lease_house&code=11350');
const a4 = ex('지하철 승하차 강남역', 'ride', null, r => r.station === '강남'); check('승하차 주소에 역 이름', /st=%EA%B0%95%EB%82%A8/.test(X.rows(a4, { C })[0].href), X.rows(a4, { C })[0].href);
ex('강남역 이용객', 'ride', null, r => r.station === '강남'); ex('서울역 승하차', 'ride', null, r => r.station === '서울');
ex('음식점 폐업 마포', 'food', '11440'); ex('마포구의 카페 개업', 'food', '11440'); ex('식당 문 닫은 곳 종로구', 'food', '11110');
ex('서울 분양가', 'bp'); check('시·도 단위 통계는 시·도 안 첫 구 코드로(분양가)', X.rows(F('서울 분양가'), { C })[0].href === 'stats/?s=bp&code=11110', X.rows(F('서울 분양가'), { C })[0]);
{ const r = F('역삼동 전세가율'), h = r.hits[0]; check("예시 '역삼동 전세가율' → 아파트 전세가율(지도 층 jr) · 강남구 역삼동", h && ['lease_apt', 'mapjr'].indexOf(h.it.id) >= 0 && h.layer === 'jr' && r.region.code === '11680' && r.region.dong === '역삼동', { top: h && h.it.id, layer: h && h.layer, region: r.region }); }
ex('부산 중구 미분양', 'uns', '26110'); ex('중구 미분양', 'uns', '11140'); ex('경기 광주 인구', 'pop', '41610'); ex('수원 빈집', 'vac', null, r => /^4111/.test(r.region.code));
ex('대구 외지인', 'out', null, r => r.region.level === 'sd' && r.region.sd === '27');
ex('강남 시장 분위기', 'temp', '11680'); ex('세종 1인가구', 'hh');

/* 전국 시·군·구 256곳: '시·도 + 이름 + 빈집'으로 그 구를 정확히 */
const gmiss = [];
for (const code of Object.keys(BJD.g)) {
  const nm = BJD.g[code], sd = BJD.sd[code.slice(0, 2)][1], r = F(sd + ' ' + nm + ' 빈집');
  if (!r.region || r.region.code !== code || !r.hits.length || r.hits[0].it.id !== 'vac') gmiss.push([code, nm, r.region && r.region.code]);
}
check(`전국 시·군·구 ${Object.keys(BJD.g).length}곳 모두 지역으로 읽음`, !gmiss.length, gmiss.slice(0, 10));
/* 이름이 하나뿐인 구는 시·도 없이도 */
const uniq = Object.keys(BJD.g).filter(c => Object.values(BJD.g).filter(n => n.split(' ').pop() === BJD.g[c].split(' ').pop()).length === 1);
const umiss = uniq.filter(c => { const r = F(BJD.g[c].split(' ').pop() + ' 빈집'); return !r.region || r.region.code !== c; });
check(`이름이 하나뿐인 시·군·구 ${uniq.length}곳은 시·도 없이도`, !umiss.length, umiss.slice(0, 10).map(c => BJD.g[c]));
/* 동 이름 */
const dongs = [['역삼동', '11680'], ['상계동', '11350'], ['서교동', '11440'], ['우동', '26350'], ['정자동', null], ['봉명동', null]];
for (const [d, code] of dongs) { const r = F(d + ' 전세가율'); check(`동 이름 '${d}' → 그 동이 있는 구${code ? ' ' + code : ''}`, r.region && r.region.dong === d && (!code || r.region.code === code), r.region); }

/* 단지 이름·넓은 말은 통계로 가로채지 않음(지도·첫 화면은 단지 찾기를 그대로) */
for (const q of ['장야리 옥천장야주공단지', '옥천장야주공단지', '장야주공단지', '부천중동주공단지', '한산단지']) check(`'${q}'(주공 단지)는 산업단지 통계로 가로채지 않음(12/29)`, !F(q).only && !F(q).strong, { strong: F(q).strong, hits: ids(F(q)) });
for (const q of ['공단지역', '산단지역', '공단지구', '산단지구', '공단지정', '산단지정', '공단지역 통계', '반월공단지역', '전주공단지역', '청주산단지구', '공단지도', '산단지원', '구미산단지원', '전주공단지도', '반월공단지대', '구미산단지도', '전주공단지역에서', '구미산단지역으로', '청주산단지구는', '반월공단지역에', '구미산단지정취소', '구미산단지정조건', '구미산단지정절차', '공단지도에서']) check(`'${q}'는 산업단지 통계(12/29 ChatGPT 검증 #965)`, ids(F(q)).indexOf('kicox') >= 0, ids(F(q)));
for (const q of ['주공단지정보', '한산단지 정보', '전주공단지', '옥천장야주공단지역세권', '옥천장야주공단지구경', '옥천장야주공단지정문', '주공단지정비', '주공단지도', '한산단지역세권', '장야주공단지역', '한산단지도', '한산단지도 보여줘', '아파트 한산단지도', '한산단지도 매매', '한산단지정문', '한산단지구경']) check(`'${q}'(단지 이름)는 산업단지 통계 아님`, ids(F(q)).indexOf('kicox') < 0, ids(F(q)));
for (const q of ['산업단지', '공단', '산단', '옥천군 산업단지', '산단 미분양']) check(`'${q}'는 산업단지 통계`, ids(F(q))[0] === 'kicox', ids(F(q)));
for (const q of ['헬리오시티', '은마', '래미안 대치팰리스', '잠실엘스 84', '강남구 전세', '송파구 아파트', '헬리오시티 전세']) check(`'${q}'는 통계로 가로채지 않음`, !F(q).only, { strong: F(q).strong, hits: ids(F(q)) });

/* 12/30 화면 실사용 시험: 통계 말을 이름 속에 품은 단지('울산 현대1차'의 '대1' → 경쟁률)가 통계만 나오고 단지가 안 나옴 — 전국 단지 이름 3만여 개 중 150여 곳.
   loose(통계 말이 이름 속 글자로만 걸림)면 only 가 아니어야(지도는 단지도 찾고 첫 화면 Enter 는 통계로 바로 가지 않음) */
for (const q of ['울산 현대1차', '현대1차', '목동현대1', '테라팰리스건대1차', '신세대아파트', '한진신세대', '부자마을', '연봉아이파크', '원정그린빌', '관악성원', '양지수암', '용인구성지음재', '아카페타운', '대구국가산단디에트르더센트럴', '주공매봉마을(1단지)201-206동'])
  check(`'${q}'(단지 이름)는 loose(지도가 단지도 함께 찾음)`, F(q).loose, { only: F(q).only, loose: F(q).loose, hits: ids(F(q)) });
/* 통계 말에 숫자·뒤붙이·지역·종류가 붙은 말은 그대로 통계(loose 아님) */
for (const q of ['청약경쟁률', '10대1', '몇대1', '강남구공실률', '서울미세먼지', '세대수', '원정투자', '인구구성', '폐업률', '매매지수', '깡통전세 확률', '공단지정', '구미산단지원', '반월공단지역에', '산단 미분양', '음식점 폐업'])
  check(`'${q}'는 그대로 통계를 찾는 말(loose 아님)`, F(q).strong && !F(q).loose, { only: F(q).only, loose: F(q).loose, hits: ids(F(q)) });
/* 12/30 ChatGPT 독립 QA(#992) 반례: 정상 통계 말(조사·기간·지역·복합)은 only 그대로·loose 아님 — 첫 화면 Enter·지도에서 통계 바로 가기를 잃지 않음 */
for (const q of ['지역별공실률', '공실률은', '전세가율은', '월별거래량', '서울아파트거래량', '전국미분양', '미분양물량', '산단가동률', '평균소득', '지하철승하차인원', '인구증가', '청약경쟁률', '상가공실률'])
  check(`'${q}'는 통계 바로 가기 그대로(only · loose 아님 — #992 QA)`, F(q).only && !F(q).loose, { only: F(q).only, loose: F(q).loose, hits: ids(F(q)) });
/* 통계 목록의 이름·별칭에 '은'·'서울'·'월별'·'전국'·'추이'·'강남구'·'평균'을 붙인 말 전부: loose 0 */
{ const E2 = X.build(C), base = new Set(); for (const e of E2) for (const t of [e.it.t].concat(e.tags || [])) { const w = String(t).replace(/\s/g, ''); if (w.length >= 2 && w.length <= 8) base.add(w); }
  const bad = []; let n = 0;
  for (const w of base) for (const f of [x => x, x => x + '은', x => '서울' + x, x => '월별' + x, x => '전국' + x, x => x + '추이', x => '강남구 ' + x, x => '평균' + x]) { const r = F(f(w)); if (r.strong) { n++; if (r.loose) bad.push(f(w)); } }
  check(`통계 이름·별칭 변형 ${n}개 중 단지 이름으로 의심(loose) 0`, n > 500 && !bad.length, bad.slice(0, 10)); }
{ const mp = fs.readFileSync(path.join(__dirname, '..', 'map', 'index.html'), 'utf8');
  check('지도: only+loose 면 단지도 함께 찾음(통계만으로 끝내지 않음)', /st: [^\n]*\|\| !!\(F\.only && F\.loose\)/.test(mp));
  check('지도: 이름이 똑같은 단지가 있을 때만 단지 먼저(시·도 낱말 뗀 이름과도 견줌), 아니면 통계 먼저', /\[nq, nt\]\.includes/.test(mp) && /\? h \+ sx\.html : sx\.html \+ h/.test(mp));
  check('지도: 오피스텔 등 종류만 고른 상태·생활권만 맞을 때도 통계 줄을 잃지 않음', /out\.innerHTML = sx \? sx\.html : `<li class="msg">'\$\{esc\(text\)\}'\(으\)로 찾은/.test(mp) && /showSearchResults\(out, q, sx \? sx\.html : ''\)/.test(mp)); }

/* ⑤ 결과 없음 → 비슷한 통계 */
const s1 = F('미세먼즤 농도'); check('오타(미세먼즤)도 미세먼지', ids(s1).indexOf('air') >= 0 || s1.similar.some(i => i.id === 'air'), { hits: ids(s1), sim: s1.similar.map(i => i.id) });
const s2 = F('공실율'); check('비슷한 말(공실율) → 공실률 추천', ids(s2).indexOf('commmkt') >= 0 || s2.similar.some(i => i.id === 'commmkt'), { hits: ids(s2), sim: s2.similar.map(i => i.id) });
const s3 = F('아무말대잔치'); check('전혀 없는 말 → 많이 찾는 통계 추천(빈 화면 아님)', !s3.hits.length && s3.similar.length >= 2, s3.similar.map(i => i.id));
const s4 = F('승하자'); check('오타(승하자) → 승하차 추천', ids(s4).indexOf('ride') >= 0 || s4.similar.some(i => i.id === 'ride'), { hits: ids(s4), sim: s4.similar.map(i => i.id) });

/* 화면: 같은 색인을 싣고 찾는 말은 밖으로 보내지 않음 */
const ixs = read('assets/stats-index.js');
check('색인은 찾는 말을 밖으로 보내지 않음(fetch 는 사이트 안 파일만)', (ixs.match(/fetch\(/g) || []).length === 1 && /fetch\(base \+ u\)/.test(ixs));
check('색인 문구에 \'실시간\'·경쟁 서비스 이름 없음', !/실시간|호갱노노|직방|다방|네이버\s*부동산|아실|집코드|장대장/.test(ixs.replace(/^.*\/\*[\s\S]*?\*\//, '')));
const st = read('stats/index.html'), hubJs = read('assets/stats-hub.js'), mp = read('map/index.html'), h2 = read('assets/home2.js'), hm = read('index.html'), al = read('all/index.html'), sw = read('sw.js');
check('통계 모음: 색인을 통계 화면보다 먼저 실음', st.indexOf('stats-index.js') > 0 && st.indexOf('stats-index.js') < st.indexOf('stats-hub.js?v') && st.indexOf('stats-catalog.js') < st.indexOf('stats-index.js'));
check('통계 모음: 찾기 칸이 색인으로 찾고 Enter 로 바로 엶', /IXM\.find\(S\.q/.test(hubJs) && /openTop\(\)/.test(hubJs) && /hubBest/.test(hubJs));
check('통계 모음: 결과 없으면 비슷한 통계', /이런 통계는 어떠세요/.test(hubJs));
check('통계 모음: 역 이름(st)을 바로 보기 인자로', /st: S\.st/.test(hubJs) && /need === 'st'/.test(hubJs));
check('지도: 통계 찾기 줄 · 지도 층으로 열기', /function statRows/.test(mp) && /data-stl/.test(mp) && /REG\.ind = sl\.dataset\.stl/.test(mp) && mp.indexOf('stats-index.js') > 0 && mp.indexOf('stats-catalog.js') < mp.indexOf('stats-index.js'));
check('첫 화면(새 홈 질문 칸): 통계 줄 · 통계만 찾는 말은 Enter 로 그 통계로', /id = 'h2Stat'/.test(h2) && /X\.search\(v, SITE, 'home'\)/.test(h2) && /sb\._only\.q === q/.test(h2) && hm.indexOf('stats-index.js') > 0);
check('전체 기능: 통계 줄', /afStat/.test(al) && al.indexOf('stats-index.js') > 0);
const vOf = (s, f) => { const m = new RegExp(f.replace('.', '\\.') + '\\?v=(\\d+)').exec(s); return m ? m[1] : ''; };
for (const f of ['stats-index.js', 'stats-catalog.js']) {
  const vs = [st, mp, hm, al, sw, ixs].map(s => vOf(s, f)).filter(Boolean);
  check(`${f} 판 번호가 화면·서비스 워커·색인에서 같음`, vs.length >= 2 && new Set(vs).size === 1, vs);
}
check('서비스 워커가 색인 파일을 저장', /stats-index\.js\?v=/.test(sw));

console.log(`stats-search-test: ${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
