/* 주변 교통·생활 공통 계산(assets/near-core.js) + 내 비서 '버스정류장·주변 생활'(assets/asst-life.js): node tools/near-core-test.js
   대표 12/10 10:07 지시(engine 52 문서): 버스정류장 21만 곳을 실제 화면·비서에 연결, 직선 거리와 걸어서(추정) 구분, 기준일 표시,
   자료가 없는 지역은 '0곳'이 아니라 '미확인', 상세 화면·지도·비서가 같은 함수·같은 숫자. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let ok = 0, bad = 0;
function check(name, cond, got) { if (cond) ok++; else { bad++; console.log('  실패:', name, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } }

const N = require('../assets/near-core.js');
const S = require('../assets/station-near.js');
const A = require('../assets/asst-life.js');
const B = 'https://x/data/';
// 단지 (127.0, 37.5) 동쪽 약 88m·265m·440m·880m 에 정류장, 다른 조각(127.1 이상)에 1곳
const tile = (k, pts) => ({ v: 1, k, p: pts.flatMap(([la, lo]) => [Math.round(la * 1e4), Math.round(lo * 1e4)]) });
const FX = {
  'bus/index.json': { v: 1, at: '2026-11-09', n: 5, t: { '375_1269': 1, '375_1270': 4 }, miss: ['51150'] },
  'bus/t/375_1270.json': tile('375_1270', [[37.5, 127.001], [37.5, 127.003], [37.5, 127.005], [37.5, 127.01]]),
  'bus/t/375_1269.json': tile('375_1269', [[37.5, 126.95]]),
  'index.json': { sido: [{ id: 's00', name: '서울특별시', xy: 's00_xy.json' }, { id: 's09', name: '강원특별자치도', xy: 's09_xy.json' }],
    sgg: { '11680': { sido: '서울특별시', name: '강남구' }, '51150': { sido: '강원특별자치도', name: '강릉시' } } },
  's00_xy.json': { xy: { '11680|대치동|1': [127.0, 37.5], '11680|대치동|2': [127.002, 37.502], '11680|역삼동|9': [127.03, 37.5] } },
  's09_xy.json': { xy: { '51150|교동|1': [128.9, 37.75] } },
  'poi/s00.json': { v: 1, sd: 's00', st: [['한티', 127.0005, 37.503, '수인분당선'], ['도곡', 127.008, 37.4985, '3호선']], at: ['2026-12-09', '2026-06-30'] },
  'poi/s09.json': { v: 1, sd: 's09', st: [] },
  'life/s00.json': { v: 1, sd: 's00', at: { sc: '2026-12-04', aca: '2026-12-06', hos: '2026-09', park: '2026-11-29' }, src: { sc: '학교알리미', aca: '나이스 학원', hos: '심평원', park: '도시공원' },
    r: { aca: [500, 1000], park: [500, 1000], walk: 1000, big: 5000, sc: 1500, mart: 3000 },
    u: { '11680|대치동|1': { sc: [['대청중학교', 480]], a: [117, 918], h: [174, '강남세브란스병원', 1450], p: [3, 14, '양재천', 400] } } },
};
let calls = [];
const fetchFx = u => { calls.push(u); const k = u.replace(/^.*?\/data\//, ''); return Promise.resolve(FX[k] ? JSON.parse(JSON.stringify(FX[k])) : null); };
N.setFetch(fetchFx);

(async () => {
  // ① 버스 세기 — 반경·가장 가까운 곳·걸어서(추정)
  const b = await N.bus([127.0, 37.5], '11680', B);
  check('① 300m 안 2곳·500m 안 3곳·가장 가까운 곳 90m', b && b.n3 === 2 && b.n5 === 3 && b.m === 90, b);
  check('① 걸어서 추정 = 직선×1.3÷67 (90m → 2분)', b && b.w === 2, b);
  check('① 기준일(원본 판)', b && b.at === '2026-11-09', b);
  check('① 필요한 조각만(1km 상자 안 — 127.0 경계라 두 조각)', calls.filter(u => /bus\/t\//.test(u)).length === 2, calls);
  check('① 한 줄: 직선·추정 구분', /직선 300m 안 2곳 · 500m 안 3곳 · 가장 가까운 정류장 직선 90m\(걸어서 약 2분, 추정\)/.test(N.busLine(b)), N.busLine(b));
  check('① 출처: 국토부 파일 + 판 날짜', N.busSrc(b) === '국토교통부 전국 버스정류장 위치정보 2026.11.09 판', N.busSrc(b));
  // ② 자료 미확인 지역 — '0곳'이라 말하지 않음
  const m = await N.bus([128.9, 37.75], '51150', B);
  check('② 자료 없는 시군구 → miss', m && m.miss === true, m);
  check('② 문장: 미확인(0곳 아님)', /확인하지 못했어요\(미확인\)/.test(N.busLine(m)) && !/0곳/.test(N.busLine(m)), N.busLine(m));
  const far = await N.bus([127.03, 37.52], '11680', B);
  check('② 자료 있는 지역 1km 안 없음 → 없다고(미확인 아님)', far && !far.miss && far.m == null && /안에 버스정류장이 없어요/.test(N.busLine(far)), far);
  // ③ 조각을 못 받으면 null(0곳이라 말하지 않음)
  N.setFetch(u => /375_1269/.test(u) ? Promise.resolve(null) : fetchFx(u));
  check('③ 조각 하나라도 실패 → null', (await N.bus([127.0, 37.5], '11680', B)) === null);
  N.setFetch(fetchFx);
  // ④ 동 가운데(건물 좌표 없을 때) — 같은 동 아파트 단지 평균, '추정' 표시
  const c = await N.dongCenter('s00', '11680', '대치동', B);
  check('④ 대치동 단지 2곳 가운데', c && Math.abs(c[0] - 127.001) < 1e-9 && Math.abs(c[1] - 37.501) < 1e-9 && c[2] === 2, c);
  check('④ 단지 없는 동 → null(위치 미확인)', (await N.dongCenter('s00', '11680', '개포동', B)) === null);
  check('④ 시군구 → 시·도', (await N.sdOf('11680', B)) === 's00' && (await N.sdOf('51150', B)) === 's09');
  global.window = undefined;
  const r = await N.around({ g: '11680', dong: '대치동' }, B);
  check('④ 빌라·오피스텔(좌표 없음) → prec dong, 역·버스', r && r.prec === 'dong' && r.n === 2 && r.st.length === 2 && r.bus && r.bus.n5 >= 1, r && { prec: r.prec, n: r.n, st: r.st.length });
  const h = N.html(r, '이 빌라');
  check('④ 화면: 동 가운데 기준 추정 문구·직선·추정·출처', /같은 동 아파트 2곳 위치의 가운데를 기준으로 어림했어요\(추정\)/.test(h) && /직선/.test(h) && /걷는 시간은 추정/.test(h) && /2026\.11\.09 판/.test(h), h);
  const r2 = await N.around({ g: '11680', dong: '대치동', xy: [127.0, 37.5] }, B);
  check('④ 좌표 있으면 exact', r2 && r2.prec === 'exact' && /이 빌라 위치에서 잰 거리/.test(N.html(r2, '이 빌라')));
  check('④ 동네도 좌표도 없으면 칸 숨김', (await N.around({ g: '11680', dong: '없는동' }, B)) === null && N.html(null) === '');

  // ⑤ 내 비서 — 같은 함수 같은 숫자
  A.setFetch(fetchFx);
  const d = { sd: 's00', code: '11680', dong: '대치동', jibun: '1', apt: '대치테스트' };
  const findDanji = () => Promise.resolve({ pick: d, cands: [] });
  const E = { findDanji, ctx: { sgg: [{ code: '11680', name: '강남구' }] } };
  check('⑤ 질문 고르기', A.topicOf('대치테스트 근처 버스정류장 있어요?') === 'bus' && A.topicOf('대치테스트 주변 생활환경 어때요?') === 'life'
    && A.topicOf('대치테스트 버스 노선 신설 계획 있어?') === '' && A.topicOf('대치테스트 버스 타기 편해요? 대출은?') === '', [A.topicOf('대치테스트 버스 노선 신설 계획 있어?')]);
  const ab = await A.answer('대치테스트 근처 버스정류장 있어요?', E);
  check('⑤ 버스 답: 지도 카드·단지 상세와 같은 숫자', ab && ab.B && ab.B.n3 === b.n3 && ab.B.n5 === b.n5 && ab.B.m === b.m, ab && ab.B);
  check('⑤ 버스 답: 직선·추정·자료 한계·기준일', ab && /직선 500m 안 버스정류장은 3곳/.test(ab.say) && /추정/.test(ab.say) && /노선·배차 간격은 아직 자료가 없어/.test(ab.say) && /2026\.11\.09 판/.test(ab.card.asOf), ab && ab.say);
  check('⑤ 버스 답: 단지 상세·지도 링크', ab && ab.links.some(l => /^mine\//.test(l.href)) && ab.links.some(l => /^map\/.*f=1/.test(l.href)));
  const al = await A.answer('아이 키우기에 대치테스트 주변 생활환경 어때요?', E);
  const ks = al && al.card.ex2.map(x => x[0]);
  check('⑤ 주변 생활: 역·버스·학교·학원·병원·공원 한 카드', al && ['가까운 지하철역', '버스정류장', '가까운 중학교', '학원·교습소', '병원·의원', '공원'].every(k => ks.includes(k)), ks);
  check('⑤ 목적(아이) → 학교·학원 먼저', al && al.purpose === 'kid' && ks.indexOf('가까운 중학교') < ks.indexOf('가까운 지하철역') && ks.indexOf('학원·교습소') < ks.indexOf('병원·의원'), ks);
  const ar = await A.answer('은퇴하고 대치테스트 주변 생활환경 어때요?', E);
  check('⑤ 목적(은퇴) → 병원·공원 먼저', ar && ar.purpose === 'retire' && ar.card.ex2[0][0] === '병원·의원' && ar.card.ex2.findIndex(x => x[0] === '공원') < ar.card.ex2.findIndex(x => x[0] === '가까운 지하철역'), ar && ar.card.ex2.map(x => x[0]));
  const ac = await A.answer('출퇴근 기준으로 대치테스트 주변 생활환경 어때요?', E);
  check('⑤ 목적(출퇴근) → 역·버스 먼저', ac && ac.card.ex2[0][0] === '가까운 지하철역' && ac.card.ex2[1][0] === '버스정류장', ac && ac.card.ex2.map(x => x[0]));
  check('⑤ 주변 생활: 출처·기준일 한 줄(학교·버스·역)', al && /학교알리미/.test(al.card.asOf) && /버스정류장 위치정보 2026\.11\.09 판/.test(al.card.asOf) && /지하철역/.test(al.card.asOf), al && al.card.asOf);
  check('⑤ 주변 생활: 카드 한 줄 짧게(휴대폰 한 줄 — 26자 이하)', al && al.card.ex2.every(x => String(x[1]).length <= 26), al && al.card.ex2);
  check('⑤ 주변 생활: 걷는 시간은 추정이라고', al && /추정/.test(al.say) && al.card.ex2.find(x => x[0] === '가까운 지하철역')[1].includes('(추정)'));
  const am = await A.answer('강릉테스트 근처 버스정류장', { findDanji: () => Promise.resolve({ pick: { sd: 's09', code: '51150', dong: '교동', jibun: '1', apt: '강릉테스트' } }) });
  check('⑤ 자료 없는 지역 비서 답: 미확인(없다고 단정 안 함)', am && /확인하지 못했어요/.test(am.say) && /없다는 뜻은 아니에요/.test(am.say), am && am.say);
  const aq = await A.answer('근처 버스정류장 있어요?', { findDanji });
  check('⑤ 단지 없으면 이유와 함께 되묻기', aq && aq.ask && /버스정류장/.test(aq.ask.t) && /이유/.test(aq.ask.why), aq && aq.ask);
  check('⑤ 세금·대출 질문은 가로채지 않음', A.topicOf('대치테스트 주변 생활환경 좋으면 대출 얼마나 나와?') === '');

  // ⑥ 화면 연결: 상세·지도·빌라·오피스텔·비서가 near-core 를 씀, 서비스 워커 번호
  const mine = read('mine/index.html'), map = read('map/index.html'), gd = read('assets/guide.js'), sw = read('sw.js'), vv = read('assets/villa-view.js'), ov = read('assets/offi-view.js');
  check('⑥ 단지 상세: 역 칸에 버스(JDJ_NEAR.bus)', /assets\/near-core\.js\?v=1/.test(mine) && /JDJ_NEAR\.bus\(xy, d\.code, DATA\)/.test(mine) && /가까운 지하철역·버스정류장/.test(mine));
  check('⑥ 지도 카드: 버스정류장 줄', /assets\/near-core\.js\?v=1/.test(map) && /id="busV"/.test(map) && /JDJ_NEAR\.bus\(\[d\.lng, d\.lat\], d\.code, DATA\)/.test(map));
  check('⑥ 빌라·오피스텔 상세: 주변 교통 칸', /id="vlNear"/.test(vv) && /JDJ_NEAR\.around\(\{ g: S\.g, dong: b\.d/.test(vv) && /id="ofNear"/.test(ov) && /JDJ_NEAR\.around\(\{ g: S\.g, dong: u\.d/.test(ov));
  check('⑥ 내 비서: 버스·주변 생활 질문 길 + 파일 번호', /버스\|정류장\|정류소\|생활/.test(gd) && /near-core\.js\?v=1/.test(gd) && /asst-life\.js\?v=3/.test(gd));
  check('⑥ 서비스 워커: near-core v1 · asst-life v3 · villa-view v10 · offi-view v19 · guide v72', /'\.\/assets\/near-core\.js\?v=1'/.test(sw) && /asst-life\.js\?v=3/.test(sw) && /villa-view\.js\?v=10/.test(sw) && /offi-view\.js\?v=19/.test(sw) && /guide\.js\?v=72/.test(sw)
    && /villa-view\.js\?v=10/.test(mine) && /offi-view\.js\?v=19/.test(mine));
  check('⑥ 걷는 시간 계산이 역·버스·마트에서 같음(직선×1.3÷67)', N.walkEst(670) === 13 && S.walkMin(670) === 13);

  console.log(`주변 교통·생활 공통 계산: ${ok} 통과 · ${bad} 실패`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
