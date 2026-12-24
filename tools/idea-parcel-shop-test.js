/* 아이디어 ⑤ 필지 한 장 요약 · ⑥ 상권 한 장 요약(대표 2026-12-12 07:29 승인, 2차 구조 — 자료 없는 칸은 '자료 준비 중') 시험
   실행: node tools/idea-parcel-shop-test.js */
'use strict';
const T = require('../assets/assistant-tools.js');
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('실패: ' + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); } }
const BAD = /(사세요|추천|기회|무조건|지을 수 있어요\.)/;
(async () => {
  /* ⑤ 법정 상한 */
  check('용도지역 21개(국토계획법 시행령 제84·85조 상한)', Object.keys(T.ZONE_LIM).length === 21);
  const cases = { '제1종전용주거지역': [50, 100], '제2종일반주거지역': [60, 250], '제3종일반주거지역': [50, 300], '준주거지역': [70, 500], '중심상업지역': [90, 1500], '일반상업지역': [80, 1300], '준공업지역': [70, 400], '자연녹지지역': [20, 100], '계획관리지역': [40, 100] };
  Object.keys(cases).forEach(z => { const L = T.zoneLim(z); check(`${z} ${cases[z][0]}%·${cases[z][1]}%`, L && L.bcr === cases[z][0] && L.far === cases[z][1], L); });
  check('띄어쓰기 섞인 이름·모르는 이름', T.zoneLim('제2종 일반주거지역').far === 250 && T.zoneLim('기타') === null);
  const B = T.buildable('제2종일반주거지역', 330);
  check('땅 330㎡ → 바닥면적 합계 최대 825㎡ · 건물 바닥 198㎡', B.floor === 825 && B.foot === 198);
  check('면적 없으면 비율만', T.buildable('준주거지역', 0).floor === undefined);
  const P = await T.TOOLS.parcel_info.run({ addr: '서울 강남구 대치동 316' }, { landAddr: async () => ({ ok: true, label: '대치동 316', feat: { zone: '제2종일반주거지역', area: 330, jimok: '대' }, price: [[2026, 10000000]] }) });
  const rows = JSON.stringify(P.value.rows);
  check('필지 정보에 지을 수 있는 규모(법정 상한) + 조례·지구단위계획·토지이음', /지을 수 있는 규모\(법정 상한\)/.test(rows) && /조례·지구단위계획이 더 낮을 수 있어/.test(rows) && /토지이음/.test(rows));
  check('대략 공사비: 자료 준비 중', /대략 공사비","자료 준비 중/.test(rows));
  const P2 = await T.TOOLS.parcel_info.run({ addr: 'x' }, { landAddr: async () => ({ ok: true, feat: { jimok: '대' }, price: [[2026, 1]] }) });
  check('용도지역 모르면 규모 줄 없음(지어내지 않음)', !/지을 수 있는 규모/.test(JSON.stringify(P2.value.rows)));
  /* ⑥ 상권 */
  const D = { at: '2026-12-12', src: {}, food: { rest: { o: { 11680: { 202609: 5, 202610: 7, 202611: 3 } }, c: { 11680: { 202610: 2 } } } }, live: { weekday: { date: '20261201', gu: { 11680: [0, 500000, 200000, 14, 600000] } } } };
  const S = await T.TOOLS.public_stats.run({ topic: 'shop', code: '11680', region: '강남구' }, { wide: () => Promise.resolve(D) });
  check('상권: 음식점 개업·폐업 + 생활인구 + 임대료·공실은 comm_market 으로(도구 층 v2)', S.ok && /개업 15곳 · 폐업 2곳/.test(JSON.stringify(S)) && /평일 낮/.test(JSON.stringify(S)) && /임대료·공실률","comm_market 도구로/.test(JSON.stringify(S.value.rows)), S);
  check('상권: 구 이름으로 표시', /강남구 상권 한 장 요약/.test(S.value.head) && !/11680/.test(JSON.stringify(S.value.nums)));
  check('상권: 지역 없으면 되물음', (await T.TOOLS.public_stats.run({ topic: 'shop' }, { wide: () => Promise.resolve(D) })).why === 'need');
  const S0 = await T.TOOLS.public_stats.run({ topic: 'shop', code: '26110', region: '중구' }, { wide: () => Promise.resolve(D) });
  check('상권: 자료 없으면 nodata(+ 준비 중 줄)', S0.ok === false && S0.why === 'nodata');
  check('상권 enum·설명', T.TOOLS.public_stats.args.topic.opts.indexOf('shop') >= 0 && /shop 상권 한 장 요약/.test(T.TOOLS.public_stats.d));
  check('권유·단정 없음', !BAD.test(rows + JSON.stringify(S)));
  console.log(`아이디어 ⑤⑥ 필지·상권 한 장 요약: ${pass} 통과 · ${fail} 실패`);
  process.exit(fail ? 1 : 0);
})();
