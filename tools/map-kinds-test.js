/* 지도 종류·거래(오피스텔·빌라 동·단독·다가구 동·아파트 전월세) 자동 검증 — 실행: node tools/map-kinds-test.js [공개 자료 폴더(선택: price·rent·offi·villa·house·pmap 이 있는 data/)]
   assets/map-kinds.js 가 엔진 pmap 잘린 칸으로 낸 값이 각 종류 화면 함수(offi-core·rent-core·villa-core)가 원래 공개 파일로 낸 값과 같은지,
   말풍선 글자(매매·전세·월세, 최근 값이 없으면 참고 날짜), 대표 평형 고르기, 아파트 전월세 붙이기(전세만 있는 단지), 찾기, 주소, 화면 연결을 확인한다. */
const fs = require('fs'), path = require('path');
global.JDJ_MINE = require('../assets/mine-core.js');
global.JDJ_BASE = { SITE: '/jangdaejang-calc/', DATA: '' };   // 화면에서는 map-core 가 정하는 사이트 주소 기준
const K = require('../assets/map-kinds.js'), C = require('../assets/map-core.js');
const R = require('../assets/rent-core.js'), O = require('../assets/offi-core.js'), V = require('../assets/villa-core.js');
const rows = [];
function check(name, got, want) { rows.push({ ok: JSON.stringify(got) === JSON.stringify(want), name, got, want }); }

/* 종류·거래 */
check('종류 칸: 전체·아파트·오피스텔·빌라·단독·다가구·상가·건물·토지', K.KINDS.map(k => k.t), ['전체', '아파트', '오피스텔', '빌라', '단독·다가구', '상가·건물', '토지']);
check('상가·건물·토지도 같은 지도 종류(다른 지도로 옮기지 않음)', [K.KINDS.filter(k => k.href).length, K.kindOk('bld'), K.kindOk('land')], [0, true, true]);
check('거래 칸', K.DEALS.map(d => d.t), ['매매', '전세', '월세']);
check('전체 = 모든 종류', ['a', 'o', 'v', 'd'].every(k => K.shows('all', k)), true);
check('오피스텔만', ['a', 'o', 'v', 'd'].map(k => K.shows('o', k)), [false, true, false, false]);
check('주소 값 검사', [K.kindOk('o'), K.kindOk('bld'), K.kindOk('x'), K.dealOk('w'), K.dealOk('q')], [true, true, false, true, false]);

/* 전월세 한 평형: rent-core summary 와 같은 값 + 참고 값 */
const meta = { m0: '202312', to: '202611' };
const ser = (pos, v) => { const a = [0]; for (let i = 0; i < 36; i++) a.push(i === pos ? v : 0); return a; };
const rb = ['84㎡대', 84.5, 12, 6, ser(35, 60000), ser(34, 10000), ser(34, 150)];
const r1 = K.rentOf(rb, meta, '청담동', 'X', '1'), su = R.summary(K.rentU(rb, '청담동', 'X', '1'), meta);
check('전세 = rent-core summary.j', r1.j, su.j);
check('월세 보증금·월세 = rent-core summary.wd·wr', [r1.wd, r1.wr], [su.wd, su.wr]);
const rbo = ['59㎡대', 59, 3, 0, ser(20, 40000), ser(0, 0), ser(0, 0)], r2 = K.rentOf(rbo, meta);
check('최근 3개월 전세 없음 → null + 마지막 시세 참고', [r2.j, r2.jOld], [null, { v: 40000, at: '202508' }]);
check('대표 평형: 최근 값 있는 평형 → 84㎡ 가까운 것', K.rentPick([r2, r1], 'j').band, '84㎡대');
check('최근 값이 하나도 없으면 참고 값 평형', K.rentPick([r2], 'j').band, '59㎡대');
check('월세 글자: 보증금/월세', K.wolse(10000, 150), '1억/150만');

/* 아파트 매매 평형 칸 → mine-core 행: lastDeal·bandSummary 같은 값 */
const months = []; for (let ym = '202312'; months.length < 36; ym = JDJ_MINE.ymAdd(ym, 1)) months.push(ym);
const ua = K.aptU('11680', '청담동', 'A', '33', ['84㎡대', 84.6, 16, [0, 0, 0], 1, 26, 1, 8951, [[20260220, 84.57, 229000]]], 36);
check('aptU 36칸', [ua[6].length, ua[7].length], [36, 36]);
check('aptU 마지막 거래 = 실제 금액(그 달 1건, 대표 전용 ±0.5㎡)', JDJ_MINE.lastDeal(ua, months), { at: '202602', n: 1, ppy: 8951, price: 229000, own: true, real: true });
const ub = K.aptU('11680', '청담동', 'B', '1', ['59㎡대', 59.9, 9, [9000, 9100, 0], 0, 34, 1, 9100, []], 36);
check('aptU 최근 시세 = bandSummary', C.bandInfo(ub, months).price, JDJ_MINE.bandSummary(ub, months).price);

/* 아파트 전월세 붙이기 */
const s = { st: 'ok', units: [], list: [], byKey: new Map() };
const d0 = { key: '11680|청담동|33|A', sd: 's00', code: '11680', dong: '청담동', apt: 'A', jibun: '33', lat: 37.5, lng: 127, bands: [ua], n: 16 };
s.list.push(d0); s.byKey.set(d0.key, d0);
const added = K.mergeRent(s, { m0: meta.m0, to: meta.to, d: [['청담동', 'A', '33', 127, 37.5, [rb]], ['청담동', '전세만', '77', 127.01, 37.51, [rbo]], ['청담동', '좌표없음', '88', null, null, [rb]]] }, 's00', '11680', 36);
check('전세만 있는 단지 새로(좌표 없는 곳 빼고)', [added, s.list.length], [1, 2]);
check('있는 단지에 전월세 붙임', d0.rent.length, 1);
const dro = s.byKey.get('11680|청담동|77|전세만');
check('전세만 단지 표시(ro·x)', [dro.ro, dro.x, dro.bands.length], [true, true, 0]);
check('아파트 전세 말풍선', K.aptRent(d0, 'j', '').main, '전세 6억');
check('아파트 월세 말풍선', K.aptRent(d0, 'w', '').main, '1억/150만');
check('아파트 전세 참고(최근 3개월 없음)', [K.aptRent(dro, 'j', '').main, K.aptRent(dro, 'j', '').old, K.aptRent(dro, 'j', '').at], ['', '전세 4억', '25.8월']);
check('평형 필터(소형)면 소형만', K.aptRent(d0, 'j', 's'), null);

/* 찾기·주소 */
const its = [{ kind: 'o', name: '역삼역센트럴푸르지오시티', dong: '역삼동', jibun: '719-24', n: 3 }, { kind: 'v', name: '역삼동 빌라', dong: '역삼동', n: 9 }];
check('찾기: 이름 일부', K.search(its, '센트럴푸르지오').map(x => x.name), ['역삼역센트럴푸르지오시티']);
check('찾기: 동 + 지번', K.search(its, '역삼동 719-24')[0].name, '역삼역센트럴푸르지오시티');
check('찾기: 동 이름', K.search(its, '역삼동').map(x => x.kind).includes('v'), true);
check('주소: 오피스텔 → 내 집 시세 오피스텔 탭', K.pageUrl({ kind: 'o', code: '11680', okey: '역삼동|719-24' }), '/jangdaejang-calc/mine/?t=o&og=11680&ob=%EC%97%AD%EC%82%BC%EB%8F%99%7C719-24');
check('주소: 단독·다가구 → 전월세 단독 탭', K.pageUrl({ kind: 'd', code: '11680', dong: '개포동' }, 's00'), '/jangdaejang-calc/jeonse/?k=d&sd=s00&g=11680&d=%EA%B0%9C%ED%8F%AC%EB%8F%99');

/* 화면 연결 */
const html = fs.readFileSync(path.join(__dirname, '../map/index.html'), 'utf8');
const has = (n, re) => check(n, re.test(html), true);
has('스크립트: rent-core·offi-core·villa-core·map-kinds', /rent-core\.js\?v=9[\s\S]*offi-core\.js\?v=10[\s\S]*villa-core\.js\?v=3[\s\S]*map-kinds\.js\?v=4/);
has('종류·거래 칩 줄', /id="krow"/);
has('주소에 kd·dl 저장', /p\.set\('kd', S\.kd\)[\s\S]*p\.set\('dl', S\.dl\)/);
has('머리줄 종류 전환과 하나로(kx)', /\.kx #kseg\{display:none\}/);
has('보이는 구 종류 파일만', /ensureK\(k, C\.gusIn\(ix, bb, 0\.1\)\)/);
has('동 시세 요약 안내(개별 위치 아님)', /개별 위치가 아니에요/);
has('범례: 점선 = 동 시세 요약', /점선 = 동 시세 요약\(개별 위치 아님\)/);
has('검색: 고른 종류로 좁히기', /kindSearch\(text, ids\)/);
has('전세만 있는 아파트 카드', /function openRentCard/);
/* 대표 12/25 19:53 '모든 종류의 매물 시세 자료가 모두' — 마지막 거래 + 날짜 · 빌라 건물별 · 거래 한 건씩 (지번은 가짜 값) */
const vNo = K.villaDong(['가동', 127, 37.5, null, 3, null, null, { s: [20220105, 31000, 40.1], j: [20240301, 20000, 40.1], w: [20231101, 1000, 70, 33] }], { to: '202612' }, '11111');
check('빌라 동: 최근 1년 매매가 없으면 마지막 거래 + 날짜(기간 제한 없음)', [K.valueOf(vNo, 's').main, K.valueOf(vNo, 's').old, K.valueOf(vNo, 's').at], ['', '3.1억', '22.01.05']);
check('빌라 동: 전세·월세도 마지막 계약 + 날짜', [K.valueOf(vNo, 'j').old, K.valueOf(vNo, 'w').old, K.valueOf(vNo, 'w').at], ['전세 2억', '1,000만/70만', '23.11.01']);
const vOld = K.villaDong(['나동', 127, 37.5, null, 0, null, null, null], { to: '202612' }, '11111');
check('빌라 동: 마지막 거래 칸이 없으면(예전 파일) 말풍선 없음', K.valueOf(vOld, 's').old, '');
const hNo = K.houseDong(['다동', 127, 37.5, { t12: 0, p36: null }, [], { s: [20190505, 90000, 300, 150], w: [20250101, 500, 45, 30] }], { to: '202611', rm: '201101', m0: '202312' }, '11111');
check('단독 동: 3년 가운데값이 없으면 마지막 매매 + 날짜', [K.valueOf(hNo, 's').old, K.valueOf(hNo, 's').at], ['9억', '19.05.05']);
check('단독 동: 전월세 면적대 없으면 마지막 계약', K.valueOf(hNo, 'w').old, '500만/45만');
const oOld = K.offiItem(['라동', '999-9', '가짜오피스텔', 2001, 30, 127, 37.5, [0, 1000], 2, []], { hm: '201101', to: '202611', m0: '202312' }, '11111');
check('오피스텔: 3년보다 오래된 마지막 시세도 날짜와 함께 말풍선(예전엔 숨김)', [K.valueOf(oOld, 's').main, K.valueOf(oOld, 's').old !== '', K.valueOf(oOld, 's').at], ['', true, '11.1월']);
const vb = K.villaBld(['마동', '999-9', '가짜빌라', 127.001, 37.501, [20260905, 35000, 40.1, '2'], 4, [20231001, 20000, 40.1], null], { to: '202612', rto: '202612' }, '11111');
check('빌라 건물: 공공 좌표 건물별 항목 · 이름 · 주소(vb)', [vb.kind, vb.bld, vb.name, vb.jibun, /vb=%EB%A7%88%EB%8F%99%7C999-9%7C/.test(K.pageUrl(vb))], ['v', true, '가짜빌라', '999-9', true]);
check('빌라 건물: 12개월 안 마지막 매매는 그 값 · 오래된 전세는 참고(날짜)', [K.valueOf(vb, 's').main, K.valueOf(vb, 'j').main, K.valueOf(vb, 'j').old, K.valueOf(vb, 'j').at, K.valueOf(vb, 'w').old], ['3.5억', '', '전세 2억', '23.10.01', '']);

const rentDoc = { units: [['라동', '가짜오피스텔', '40㎡ 이하', '999-9', 30, 2, 2, [0], [0], [0], [[20261101, 30, 3, 20000, 0, 0], [20261020, 30, 5, 1000, 80, 1], [20260101, 30, 2, 15000, 0, 2], [20250101, 30, 9, 0, 0, 0]], {}],
  ['라동', '다른건물', '40㎡ 이하', '999-8', 30, 1, 0, [0], [0], [0], [[20261201, 30, 1, 30000, 0, 0]], {}]] };
check('전월세 계약 한 건씩: 전세(월세 0, 보증금 있음)만 · 최신순 · 신규/갱신', K.offiDeals(oOld, { units: [{ d: '라동', j: '999-9', n: '가짜오피스텔', t: [[20250303, 30, 4, 21000, 0, 1]] }] }, rentDoc, 'j').map(t => [t.d, t.dep, t.ct]), [[20261101, 20000, '신규'], [20260101, 15000, '']]);
check('전월세 계약 한 건씩: 월세만', K.offiDeals(oOld, null, rentDoc, 'w').map(t => [t.d, t.dep, t.rent, t.ct]), [[20261020, 1000, 80, '갱신']]);
check('오피스텔 매매 한 건씩: offi t(직거래 표시)', K.offiDeals(oOld, { units: [{ d: '라동', j: '999-9', n: '가짜오피스텔', t: [[20250303, 30, 4, 21000, 0, 1]] }] }, null, 's'), [{ d: 20250303, area: 30, floor: 4, amt: 21000, direct: true, hi: false }]);
const vd = K.villaDong(['마동', 127, 37.5, null, 2, null, null, null], { to: '202612' }, '11111');
const hDoc = { ta: { '마동|999-9|가짜빌라': [[20250101, 40.1, 2, 30000, 0], [20261001, 40.1, 3, 33000, 1]], '마동|999-7|': [[20240101, 50, 1, 25000, 0]], '바동|1|X': [[20261111, 1, 1, 1, 0]] } };
const vs = K.villaDeals(vd, null, hDoc, null, 's');
check('빌라 동 매매 한 건씩: 그 동 건물 모두 · 최신순 · 이름 없으면 동+지번', vs.map(t => [t.d, t.amt, t.name, t.direct]), [[20261001, 33000, '가짜빌라', true], [20250101, 30000, '가짜빌라', false], [20240101, 25000, '마동 999-7', false]]);
check('빌라 건물 매매 한 건씩: 그 건물만(이름 칸 없음)', K.villaDeals(vb, null, hDoc, null, 's').map(t => [t.d, t.name]), [[20261001, undefined], [20250101, undefined]]);
check('빌라 매매: villa/h 가 없으면 카드 tr(최근 10건)', K.villaDeals(vd, { b: [{ d: '마동', j: '999-9', n: '가짜빌라', tr: [['20260101', 30000, 40.1, 20, '2', 1]] }] }, null, null, 's').map(t => [t.d, t.amt, t.floor, t.land]), [[20260101, 30000, '2', 20]]);
const rv = { units: [['마동', '가짜빌라', '40㎡대', '999-9', 40, 1, 1, [0], [0], [0], [[20261201, 40.1, 2, 20000, 0, 0], [20261101, 40.1, 2, 500, 60, 0]], {}]] };
check('빌라 동 전월세 한 건씩: 건물 이름 붙임', K.villaDeals(vd, null, null, rv, 'j').map(t => [t.d, t.dep, t.name, t.jibun]), [[20261201, 20000, '가짜빌라', '999-9']]);
const hs = { ta: [['20260505', '다동', '다가구', '1**', 300.5, 150.2, '1990', 120000, '중개거래'], ['20260404', '사동', '단독', '2*', 1, 1, '1', 1, '중개거래']],
  e: { 다동: { sold: [['20200101', '다동', '단독', '2*', 200, 100, '1980', 50000, '직거래']], rl: [['20261101', '다가구', 30, 500, 50, '신규'], ['20261001', '다가구', 33, 9000, 0, '갱신']] } },
  rr: [['20261130', '다동', '다가구', 25, 100, 70, '신규']] };
check('단독 동 매매 한 건씩: 최근 2년 ta + 이전 sold · 지번 안 실음', K.houseDeals(hNo, hs, 's').map(t => [t.d, t.type, t.area, t.land, t.amt, t.direct, 'jibun' in t]), [[20260505, '다가구', 300.5, 150.2, 120000, false, false], [20200101, '단독', 200, 100, 50000, true, false]]);
check('단독 동 전월세 한 건씩: 동별 rl 먼저', [K.houseDeals(hNo, hs, 'w').map(t => [t.d, t.dep, t.rent]), K.houseDeals(hNo, hs, 'j').map(t => [t.d, t.dep, t.ct]), K.houseRentScope(hNo, hs)], [[[20261101, 500, 50]], [[20261001, 9000, '갱신']], 'dong']);
const hs2 = Object.assign({}, hs, { e: {} });
check('단독 동 전월세: rl 이 없는 예전 파일은 시군구 rr 중 그 동', [K.houseDeals(hNo, hs2, 'w').map(t => [t.d, t.rent]), K.houseRentScope(hNo, hs2)], [[[20261130, 70]], 'sgg30']);
const html1 = K.dealsHtml(vs, 's', { show: 2, named: true });
check('목록 표: 계약일·건물·금액 · 앞 2건 뒤는 더보기', [/2026\.10\.01/.test(html1), /가짜빌라/.test(html1), /3억 3,000만원/.test(html1), (html1.match(/jps-more"/g) || []).length, /더보기 \(1건 더\)/.test(html1), /직거래/.test(html1)], [true, true, true, 1, true, true]);
const html2 = K.dealsHtml(K.houseDeals(hNo, hs, 'w'), 'w', { kind: 'd' });
check('목록 표(단독 월세): 유형·계약면적·보증금·월세', [/다가구/.test(html2), /계약 30/.test(html2), /500만원/.test(html2), /월 50만원/.test(html2)], [true, true, true, true]);
check('목록 표: 너무 많으면 앞 300건 + 전체 건수 안내', /최근 300건까지 보여 드려요\(모두 301건\)/.test(K.dealsHtml(new Array(301).fill(0).map((_, i) => ({ d: 20260101, amt: 1000 + i })), 's')), true);
check('목록 표: 글자 이스케이프', /&lt;b&gt;/.test(K.dealsHtml([{ d: 20260101, amt: 1, name: '<b>' }], 's', { named: true })), true);
has('종류 카드: 실거래 한 건씩(매매·전세·월세 탭, 고른 거래로 열림)', /id="kdV"[\s\S]*data-kdl[\s\S]*kindDeals\(it, S\.dl\)/);
check('종류 카드: 카드를 열 때만 그 거래에 필요한 구 파일(loadDeals)', /K\.loadDeals\(it, deal, pubFile/.test(html) && ['offi/', 'rent/o/', 'villa/h/', 'villa/', 'rent/v/', 'house/'].every(x => K.loadDeals.toString().includes("'" + x + "'")), true);
has('종류 카드: 고른 거래 줄을 맨 위로', /rows\.sort\(\(a, b\) => \(b\[0\] === dn\) - \(a\[0\] === dn\)\)/);
has('단지 카드: 지도에서 전세·월세를 고르면 그 탭으로', /kind: hqKind\(\) \|\| \(\{ j: 'jeonse', w: 'monthly' \}\)\[S\.dl\]/);
has('전세만 있는 단지 카드: 계약 한 건씩', /id="rcV"[\s\S]*P\.rentTableHtml\(doc \? P\.rentRows\(doc, id, rk\)/);
has('고정 칸(확대 단추 등)에 걸린 말풍선은 버리지 않고 비켜 놓기', /const hitW = bx => W\.some[\s\S]*if \(!hitW\(nb\)\) \{ c\.box = nb/);
has('동 요약: 동 반경 어림(이웃 동 거리)', /function zoneHits\(bb, it\)/.test(html) && /zoneRadius\(kItems\(k, j, g\)\)/.test(html) ? /x/ : /^$/);
check('동 요약: 화면과 겹치는 동은 모두 · 가운데가 화면 밖이면 가장자리 안쪽에', /it\.zone && zoneHits\(bb, it\)/.test(html) && /Math\.max\(70, Math\.min\(sz\.w - 70, p\.x\)\)/.test(html), true);
check('동 요약 가장자리 말풍선은 그 자리 좌표로(꼬리 숨김)', /lat: c\.at \? c\.at\.lat : it\.lat/.test(html) && /\.jm-b\.dj\.kd\.ar\.edge::after\{display:none\}/.test(html), true);
has('저절로 다시 열리는 카드도 기록 칸을 쌓아 뒤로 가기에 카드만 닫힘', /pendBase\(\); openCard\(d, b\)[\s\S]*function pendBase\(\)/);
check('저절로 다시 열리는 카드에 기록 칸 안 쌓기(nopush) 없음', /SH\.nopush = true/.test(html), false);
has('빌라 건물(공공 좌표) 항목을 지도에', /\(j\.b \|\| \[\]\)\.map\(r => K\.villaBld\(r, j, g\)\)/);
/* 3년 넘게 거래 없는 아파트(엔진 price/old → pmap 평형 칸 끝 [연월일, 전용, 금액]) — 대표 원칙: 없다고 밝히고 그전 거래를 날짜와 함께 */
const uOld = K.aptU('11111', '가동', '옛단지', '999-9', ['59㎡대', 59.2, 0, [0, 0, 0], 0, -1, 0, 0, [], [20190909, 59.2, 52000]], 36);
check('오래된 단지: 마지막 거래 칸 → u.old', uOld.old, { d: 20190909, at: '201909', area: 59.2, amt: 52000 });
check('보통 단지는 u.old 없음', 'old' in K.aptU('11680', '청담동', 'A', '33', ['84㎡대', 84.6, 16, [0, 0, 0], 1, 26, 1, 8951, [[20260220, 84.57, 229000]]], 36), false);
has('오래된 단지: 말풍선·목록·카드에 마지막 거래 + 날짜', /b\.u && b\.u\.old\) return \{ main, old: C\.eokShort\(b\.u\.old\.amt\)[\s\S]*b\.u && b\.u\.old \? `\$\{C\.eokShort[\s\S]*최근 3년 실거래가 없어요<small>참고: 마지막 거래[\s\S]*최근 3년 동안 이 평형 거래가 없어요/);
has('휴대폰: 종류 카드도 가린 건물 말풍선을 카드 위로(reveal)', /showSheet\(\);\n  if \(!it\.zone\) reveal\(it\.lat, it\.lng\);/);
has('카드 높이·위 칸이 바뀌어도 고른 건물 말풍선을 다시 보이는 자리로', /else if \(KSEL && !KSEL\.zone\) reveal\(KSEL\.lat, KSEL\.lng\)/);
has('고른 말풍선이 예전 거래(na)여도 고른 색 바탕(흰 바탕에 흰 글자 막기)', /\.jm-b\.dj\.na\.sel\{background:var\(--brand\)[\s\S]*\.jm-b\.dj\.kd\.na\.sel\{background:var\(--kc/);
has('예전 값 말풍선: 실제 마지막 계약일이면 \'YY.MM.DD 거래\', 날짜를 모르는 시세 달이면 \'기준\'(12/26)', /x\.kv\.at \+ \(x\.kv\.deal \|\| x\.d\.bld \? ' 거래' : ' 기준'\)/);
{ const K3 = require('../assets/map-kinds.js'); check('오피스텔: 최근 3개월 매매가 없고 엔진 마지막 매매 칸이 있으면 그 날짜·금액(거래)', (() => { const v = K3.valueOf({ kind: 'o', sale: null, saleOld: { v: 50000, at: '202212' }, lastS: { d: 20221215, v: 48000 }, rent: [] }, 's'); return [v.old, v.at, !!v.deal]; })(), ['4.8억', '22.12.15', true]); }
has('한 건씩 목록이 비면 범위를 밝히고 마지막 시세를 날짜와 함께', /function kdEmpty\(it, deal, src\)[\s\S]*참고로 마지막 \$\{dl\}는[\s\S]*kdEmpty\(it, deal, src\)/);
has('카드: 첫 표(최근 실거래) 먼저 — 학군·역·버스·관리비·시설·전세가율은 표가 뜬 뒤', /const extras = \(\) => \{ if \(exOn[\s\S]*setTimeout\(extras, 2500\);\n  cardTrades\(d, b, extras\);/);
check('종류 화면 문구에 실시간 없음', /실시간/.test(fs.readFileSync(path.join(__dirname, '../assets/map-kinds.js'), 'utf8')), false);

/* 실제 공개 자료(선택): pmap 잘린 칸 → 화면 함수 값 = 원래 공개 파일 → 화면 함수 값 */
const dir = process.argv[2];
if (dir && fs.existsSync(path.join(dir, 'pmap', 'o'))) {
  const rd = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  let n = 0, bad = 0, rn = 0, rbad = 0, vn = 0, vbad = 0, an = 0, abad = 0;
  for (const f of fs.readdirSync(path.join(dir, 'pmap', 'o')).filter(f => /^\d{5}\.json$/.test(f))) {
    const g = f.slice(0, 5), po = rd(`pmap/o/${f}`), of = rd(`offi/${f}`), ro = fs.existsSync(path.join(dir, `rent/o/${f}`)) ? rd(`rent/o/${f}`) : { units: [] };
    for (const r of po.b) {
      const it = K.offiItem(r, po, g), u = of.units.find(x => O.keyOf(x) === it.okey), ps = O.priceSeries(u, of);
      n++; if (JSON.stringify(O.latest(ps.s, ps.months)) !== JSON.stringify(it.sale) || (!it.sale && JSON.stringify(O.lastAny(ps.s, ps.months)) !== JSON.stringify(it.saleOld))) bad++;
      for (const x of it.rent) { const ru = ro.units.find(y => y[0] === r[0] && y[2] === x.band && String(y[3]) === String(r[1])); if (!ru) continue; const sm = R.summary(ru, ro); rn++; if (JSON.stringify(sm.j) !== JSON.stringify(x.j) || JSON.stringify(sm.wr && sm.wd ? sm.wd : null) !== JSON.stringify(x.wd)) rbad++; }
    }
  }
  check(`실제 자료: 오피스텔 매매 ${n}곳 = offi-core 값(다른 곳 ${bad})`, bad, 0);
  check(`실제 자료: 오피스텔 전월세 평형 ${rn}개 = rent-core 값(다른 것 ${rbad})`, rbad, 0);
  for (const f of fs.readdirSync(path.join(dir, 'pmap', 'v')).filter(f => /^\d{5}\.json$/.test(f))) {
    if (!fs.existsSync(path.join(dir, `villa/h/${f}`))) continue;
    const pv = rd(`pmap/v/${f}`), h = rd(`villa/h/${f}`);
    for (const r of pv.dn) { if (!r[3] || K.prOk(pv.pr)) continue; vn++;   // 새 기간 칸(pr)이 있는 파일은 아래 '마지막 계약일 기준' 시험이 봄
      if (JSON.stringify(K.villaDong(r, pv, f.slice(0, 5)).sum) !== JSON.stringify(V.dongSum(null, h, r[0]))) vbad++; }
  }
  check(`실제 자료: 빌라 동 요약 ${vn}곳 = villa-core dongSum(다른 곳 ${vbad})`, vbad, 0);
  for (const f of fs.readdirSync(path.join(dir, 'pmap', 'r')).filter(f => /^\d{5}\.json$/.test(f))) {
    const pr = rd(`pmap/r/${f}`), ra = rd(`rent/${f}`);
    for (const d of pr.d) for (const b of d[5]) { const ru = ra.units.find(y => y[0] === d[0] && y[1] === d[1] && y[2] === b[0] && String(y[3]) === d[2]); if (!ru) continue; an++; const sm = R.summary(ru, ra), x = K.rentOf(b, pr, d[0], d[1], d[2]); if (JSON.stringify(sm.j) !== JSON.stringify(x.j)) abad++; }
  }
  check(`실제 자료: 아파트 전세 평형 ${an}개 = rent-core 값(다른 것 ${abad})`, abad, 0);
  let pn = 0, pbad = 0;
  for (const f of fs.readdirSync(path.join(dir, 'pmap')).filter(f => /^\d{5}\.json$/.test(f))) {
    const pa = rd(`pmap/${f}`), pr = rd(`price/${f}`);
    for (const d of pa.d) for (const b of d[5]) {
      const full = pr.units.find(y => y[1] === d[0] && y[2] === d[1] && y[3] === b[0] && String(y[8]) === d[2]); if (!full) continue; pn++;
      const u = K.aptU(f.slice(0, 5), d[0], d[1], d[2], b, pr.months.length), a1 = JDJ_MINE.lastDeal(full, pr.months), a2 = JDJ_MINE.lastDeal(u, pr.months);
      const p1 = JDJ_MINE.bandSummary(full, pr.months).price, p2 = C.bandInfo(u, pr.months).price;
      if (p1 !== p2 || JSON.stringify(a1 && [a1.at, a1.price]) !== JSON.stringify(a2 && [a2.at, a2.price])) pbad++;
    }
  }
  check(`실제 자료: 아파트 매매 평형 ${pn}개 = 내 집 시세 최근 시세·마지막 거래(다른 것 ${pbad})`, pbad, 0);
}

/* 오피스텔·빌라·단독 카드 시세 그래프(메인 12/25) — 실거래 목록과 같은 자료 · 최근 3개월 가운데값 · 실선/점선 */
has('종류 카드 시세 그래프 칸(kgV)과 목록 뒤 그리기', /<div class="mc" id="kgV"><\/div><div id="kdB">/);
has('종류 그래프: 3개월 가운데값 · 매매 3.3㎡당(단독 대지) · 실제 계약 달 실선/점선', /function kindSeries\(list, deal, kind, end\)/);
has('단독·다가구 전월세는 동 요약 면적대별 월별 값으로 대신', /function houseRentChart\(it, deal, el, box, nm\)/);

/* 기간 기준 하나(메인 12/26): 엔진 pmap 새 칸 — 공개 자료 마지막 계약일부터 거꾸로(거래 목록·AI 와 같은 건수), 카드에 실제 날짜 범위 */
{ const PR = { to: '20261224', f3: '20260925', f12: '20251225' };
  check('날짜 범위 글자(1년·3개월)', [K.prRange(PR, 'f12'), K.prRange(PR, 'f3')], ['2025.12.25~2026.12.24', '2026.09.25~12.24']);
  check('pr 모양이 틀리면 안 씀', [K.prOk({ to: '202612' }), K.prOk(null)], [null, null]);
  const vq = K.villaDong(['가야동', 129, 35.1, [87, 500, 20000, 40, 3], 50, null, null, null, [[88, 510.5, 21000, 41, 4], [20, 520, 22000, 15, 1]]], { to: '202611', pr: PR }, '26230');
  check('빌라 동: 새 칸이 있고 3개월 거래가 5건부터면 3개월 값(20건) — 기간 공통 규칙', [vq.n, vq.sum.n, vq.sum.price, vq.sum.ppm, vq.sum.nb, vq.sum.m, vq.pr && vq.pr.to], [20, 20, 22000, 520, 15, 3, '20261224']);
  { const v1 = K.villaDong(['가야동', 129, 35.1, [87, 500, 20000, 40, 3], 50, null, null, null, [[88, 510.5, 21000, 41, 4], [4, 520, 22000, 3, 1]]], { to: '202611', pr: PR }, '26230');
    check('빌라 동: 3개월 거래가 5건보다 적으면 1년 = 마지막 계약일 기준 88건(달력 달 87건 대신)', [v1.n, v1.sum.n, v1.sum.price, v1.sum.m], [88, 88, 21000, 12]); }
  const v0 = K.villaDong(['나동', 129, 35.1, [3, 500, 20000, 2, 0], 5, null, null, { s: [20250101, 19000, 40] }, [null, null]], { to: '202611', pr: PR }, '26230');
  check('빌라 동: 새 기준 1년 0건이면 가운데값 없음 → 마지막 거래 참고', [v0.sum, K.valueOf(v0, 's').main, !!K.valueOf(v0, 's').old], [null, '', true]);
  const vOldDoc = K.villaDong(['다동', 129, 35.1, [3, 500, 20000, 2, 0], 5, null, null, null], { to: '202611' }, '26230');
  check('빌라 동: 새 칸 없는 예전 파일은 예전 값 그대로', [vOldDoc.sum.n, vOldDoc.pr], [3, null]);
  const hq = K.houseDong(['라동', 127, 37.5, { t12: 5, p36: 90000 }, [], null, [[6, 88000, 1], [2, 90000, 0]]], { to: '202611', rm: '202401', m0: '202401', pr: PR }, '11111');
  check('단독 동: 1년 건수 = 새 칸(6건, 달력 달 5건 대신) · pr', [hq.n, hq.q[0][0], hq.pr && hq.pr.f12], [6, 6, '20251225']);
  const mp = fs.readFileSync(path.join(__dirname, '../map/index.html'), 'utf8');
  check('카드: 빌라·단독 동 요약에 실제 날짜 범위(최근 1년(…~… 계약))', /\$\{sm\.m === 3 \? '최근 3개월' : '최근 1년'\}\$\{it\.pr \? `\(\$\{esc\(K\.prRange\(it\.pr, sm\.m === 3 \? 'f3' : 'f12'\)\)\} 계약\)` : ''\} 매매 거래가 가운데값/.test(mp) && /K\.prRange\(it\.pr, hs\.m === 3 \? 'f3' : 'f12'\)/.test(mp) && /\$\{hs\.label\}\$\{hsR \? `\(\$\{esc\(hsR\)\} 계약\)` : ''\}/.test(mp), true);
}

{ const K2 = require('../assets/map-kinds.js');
  check('단독 매매 대표값: 3개월 5건이면 3개월, 아니면 1년(3건), 둘 다 없으면 3년(흐름 참고)', (K2.houseSale({ q: [[20, 50000, 0], [6, 52000, 0]], e: { p36: 40000 } }) || {}).m === 3 && (K2.houseSale({ q: [[20, 50000, 0], [4, 52000, 0]], e: { p36: 40000 } }) || {}).v === 50000 && (K2.houseSale({ q: [[2, 50000, 0], [1, 52000, 0]], e: { p36: 40000, n36: 9 } }) || {}).ref === true && K2.houseSale({}) === null, true); }
{ const K3 = require('../assets/map-kinds.js');
  check('오래된 전월세 말풍선 날짜: 평형 마지막 계약일이 시세 달 3개월 안이면 실제 날짜, 아니면 빈칸(달 표기로)', [K3.oldD('202606', 20260415), K3.oldD('202606', 20260630), K3.oldD('202606', 20260228), K3.oldD('202606', 0)], ['26.04.15', '26.06.30', '', '']);
  const it = { kind: 'o', sale: null, rent: [{ band: '40㎡ 이하', area: 30, nj: 3, nw: 0, j: null, jOld: { v: 20000, at: '202606' }, wd: null, wr: null, wOld: null, lastJ: 20260512, lastW: 0 }] };
  check('오피스텔 오래된 전세 말풍선 = 실제 마지막 계약일', K3.valueOf(it, 'j').at, '26.05.12');
  const mp3 = require('fs').readFileSync(require('path').join(__dirname, '../map/index.html'), 'utf8');
  check('카드: 오래된 전월세 참고 = 실제 날짜 범위 + 가장 최근 계약', [/ym3Span\(r\.jOld\.at, lastJ\)/.test(mp3), /ym3Span\(r\.wOld\.at, lastW\)/.test(mp3), /가장 최근 계약 \$\{esc\(ymdK\(lastJ\)\)\}/.test(mp3)], [true, true, true]);
}
{ const K4 = require('../assets/map-kinds.js'), pr = { to: '20261223', f3: '20260924', f12: '20251224' };
  const x = { j: { n: [10, 65000, 52, 62250], a: [29, 56000, 99, 58000] }, w: { n: [3, 20000, 198, 38, 10000, 240], a: [27, 10000, 165, 68, 10000, 190] } };
  check('신규 계약 전세: 3개월 10건 → 3개월 신규 가운데값 + 갱신 포함 참고', K4.newPick(x, pr, 'j'), { n: 10, v: 65000, m: 3, from: '20260924', to: '20261223', few: false, ref: { n: 29, v: 56000 } });
  check('신규 계약 월세: 3개월 3건 → 최근 1년', K4.newPick(x, pr, 'w'), { n: 38, dep: 10000, mon: 240, m: 12, from: '20251224', to: '20261223', few: false, ref: { n: 68, dep: 10000, mon: 190 } });
  check('칸 없거나 pr 없으면 null(예전처럼)', [K4.newPick(null, pr, 'j'), K4.newPick(x, null, 'j')], [null, null]);
  const r = K4.rentOf(['84㎡대', 84.6, 99, 68, [0, 50000], [0, 1000], [0, 100], [20261220, 20261222], x], { m0: '202401', to: '202612', pr }, '가동', '가단지', '1');
  check('rentOf: 대표값 = 신규 계약(말풍선·카드 같은 값)', [r.j.v, r.wd.v, r.wr.v, !!r.jn, !!r.wn], [65000, 10000, 240, true, true]);
  const r0 = K4.rentOf(['84㎡대', 84.6, 99, 68, [0, 50000], [0, 1000], [0, 100], [20261220, 20261222]], { m0: '202401', to: '202612', pr }, '가동', '가단지', '1');
  check('칸 없는 예전 파일은 예전 값 그대로', [r0.jn, r0.wn], [null, null]);
  const mp4 = require('fs').readFileSync(require('path').join(__dirname, '../map/index.html'), 'utf8');
  check('카드: 신규 계약 대표 + 갱신 포함(참고) 글자', [/신규 계약 \$\{p\.n\.toLocaleString\(\)\}건 가운데값/.test(mp4), /갱신 포함 \$\{rf\}건/.test(mp4), /function wNew\(p, basis\)/.test(mp4)], [true, true, true]);
}
{ const K5 = require('../assets/map-kinds.js'), rpr = { to: '20261220', f3: '20260921', f12: '20251221' };
  const rb = ['40㎡ 이하', 30, 3, 0, [0, 9000], [], [], [20261220, 0], { j: { n: [5, 10000, 9, 9800], a: [8, 9500, 14, 9400] } }];
  const it = K5.offiItem(['가나동', '1', '가오피', 2010, 30, 127, 37.5, [0, 300], 3, [rb], null], { hm: '201101', to: '202611', m0: '202401', rto: '202612', rpr }, '11111');
  const r = K5.rentPick(it.rent, 'j');
  check('오피스텔 전세 대표값 = 신규 계약(engine #569 rpr·9번째 칸) + 갱신 포함 참고', [r.j.v, r.jn && r.jn.n, r.jn && r.jn.ref.v], [10000, 5, 9500]);
  const it0 = K5.offiItem(['가나동', '1', '가오피', 2010, 30, 127, 37.5, [0, 300], 3, [rb.slice(0, 8)], null], { hm: '201101', to: '202611', m0: '202401', rto: '202612' }, '11111');
  check('rpr·칸 없는 예전 파일은 예전 값 그대로', K5.rentPick(it0.rent, 'j').jn, null); }
{ const mp6 = require('fs').readFileSync(require('path').join(__dirname, '../map/index.html'), 'utf8');
  check('신규 계약 줄 끝 기준 글자는 평형만(1년 값에 \'최근 3개월 가운데값\'이 붙지 않게)', [(mp6.match(/esc\(bandOf\(basis\)\)/g) || []).length, /const bandOf = b => String\(b \|\| ''\)\.replace\(\/\\s\*최근 3개월 가운데값\$\/, ''\)/.test(mp6)], [2, true]); }
/* 고른 평형이 요약·목록·그래프에 똑같이(1/2 독립 시험 반례: 30·84·125㎡ × 전세·월세 — 목록 6/6, 그래프 4/6 이 다른 면적을 섞음) */
{ const ok = (n, v, got) => check(n + (v ? '' : ' ' + JSON.stringify(got)), !!v, true), R0 = (band, area, v, m) => ({ band, area, nj: 3, nw: 3, j: { v, at: '202612' }, wd: { v: 1000, at: '202612' }, wr: { v: m, at: '202612' } });
  const it = { kind: 'o', dong: '가동', jibun: '1', area: 84, rent: [R0('40㎡ 이하', 30, 10000, 50), R0('84㎡대', 84, 30000, 150), R0('114㎡대', 125, 50000, 300)] };
  const U = (b, a, dep, mon) => ['가동', '탑', b, '1', a, 1, 1, [], [], [], [[20261201, a, 3, dep, 0, 0], [20261202, a, 4, 1000, mon, 0]]], doc = { units: [U('40㎡ 이하', 30, 10000, 50), U('84㎡대', 84, 30000, 150), U('114㎡대', 125, 50000, 300)] };
  const KS = new Function('M', /function kindSeries\(list, deal, kind, end\)\{[\s\S]*?\n\}/.exec(html)[0] + '; return kindSeries;')(require('../assets/mine-core.js'));
  const bad = [], want = { s: [30, 10000, 50], m: [84, 30000, 150], l: [125, 50000, 300] };
  for (const sz of ['s', 'm', 'l']) for (const dl of ['j', 'w']) { const cs = K.cardSel(it, dl, { t: 'size', v: sz }), all = K.offiDeals(it, null, doc, dl), L = all.filter(cs.keep), g = KS(L, dl, 'o', '202612'), w = want[sz], gv = g && g.a[g.a.length - 1];
    const gw = dl === 'w' ? w[2] : Math.round(w[1] / w[0] * 3.305785), bub = K.valueOf(it, dl, sz).v;
    if (all.length !== 3 || L.length !== 1 || L[0].area !== w[0] || !cs.row || cs.row.area !== w[0] || cs.label !== cs.row.band || Math.abs(gv - gw) > 1 || bub !== (dl === 'w' ? w[2] : w[1])) bad.push([sz, dl, L.map(x => x.area), gv, gw, cs.label]); }
  ok('고른 평형 6조합: 말풍선 = 요약 = 목록 = 그래프', !bad.length, bad);
  const a = K.cardSel(it, 'j', { t: 'all' }); ok("전체 보기는 '전체 평형'이라고 적음", a.all && a.label === '전체 평형' && K.offiDeals(it, null, doc, 'j').filter(a.keep).length === 3, a.label);
  const b = K.cardSel(it, 'w', { t: 'band', v: '114㎡대' }); ok('카드에서 고른 평형도 같은 규칙', b.label === '114㎡대' && K.offiDeals(it, null, doc, 'w').filter(b.keep).every(x => x.area === 125), b.label);
  const two = Object.assign({}, it, { rent: [R0('40㎡ 이하', 30, 10000, 50), R0('59㎡대', 59, 20000, 90)] }), c = K.cardSel(two, 'w', { t: 'size', v: 's' }); ok('한 크기에 평형이 둘이면 말풍선에 나온 평형 하나로', c.label === K.valueOf(two, 'w', 's').band && c.keep({ band: '59㎡대', area: 59 }) && !c.keep({ band: '40㎡ 이하', area: 30 }), c.label);
  const n = K.cardSel(two, 'w', { t: 'size', v: 'l' }); ok('고른 평형의 계약이 없으면 다른 평형으로 메우지 않음', n.row === null && !n.all && !n.keep({ band: '59㎡대', area: 59 }), n.label);
  const v = K.cardSel({ kind: 'v', bld: true }, 'j', { t: 'size', v: 'm' }); ok('빌라는 크기로 나눔 · 면적을 모르는 거래는 빼 둠', v.keep({ area: 70 }) && !v.keep({ area: 40 }) && !v.keep({}), v.label);
  ok('단독·다가구는 평형이 없어 전체 면적', K.cardSel({ kind: 'd' }, 'j', { t: 'size', v: 's' }).label === '전체 면적', '');
  const ls = { kind: 'o', area: 84, sale: null, lastS: { d: 20250101, v: 9000, area: 30 }, rent: [] }; ok('마지막 매매 말풍선은 그 매매의 면적으로 가름', !K.valueOf(ls, 's', 'm').old && !!K.valueOf(ls, 's', 's').old, '');
  /* 계약 파일(rent/o)을 못 쓸 때의 대체 자료(offi jl·wr)에는 평형 이름이 없음 → 면적 경계로 정함(독립 시험 36조합: 0/36 이던 것) */
  { const ar = { '40㎡ 이하': 30, '49㎡대': 49, '59㎡대': 59, '74㎡대': 74, '84㎡대': 84.9, '114㎡대': 120 }, B = Object.keys(ar), od = { units: [{ d: '가동', j: '1', n: '탑', jl: B.map((b, i) => [20261201, ar[b], 1, 10000 * (i + 1), 0]), wr: B.map((b, i) => [20261201, ar[b], 1, 1000, 10 * (i + 1), 0]) }] };
    const item = { kind: 'o', code: '11110', dong: '가동', jibun: '1', area: 30, rent: B.map((b, i) => R0(b, ar[b], 10000 * (i + 1), 10 * (i + 1))) }, wrong = []; let n = 0;
    for (const dl of ['j', 'w']) for (const sel of [{ t: 'size', v: 's' }, { t: 'size', v: 'm' }, { t: 'size', v: 'l' }].concat(B.map(b => ({ t: 'band', v: b })))) for (const d of [null, { units: [] }]) { n++; const cs = K.cardSel(item, dl, sel), L = K.offiDeals(item, od, d, dl).filter(cs.keep), want = dl === 'j' ? cs.row.j.v : cs.row.wr.v;
      if (L.length !== 1 || (dl === 'j' ? L[0].dep : L[0].rent) !== want || L[0].area !== cs.row.area) wrong.push([dl, sel, L.map(x => x.area)]); }
    ok(`대체 자료에서도 요약 = 목록(${n}조합)`, n === 36 && !wrong.length, wrong.slice(0, 3)); }
  ok('평형 경계: 44.99 · 45 · 54.99 · 64.99 · 79.99 · 89.99 · 105 · 150', JSON.stringify([44.99, 45, 54.99, 64.99, 79.99, 89.99, 105, 150, 0].map(K.bandOf)) === JSON.stringify(['40㎡ 이하', '49㎡대', '49㎡대', '59㎡대', '74㎡대', '84㎡대', '114㎡대', '150㎡ 이상', '']), '');
  /* 빈 목록 안내: 실제 kdEmpty 를 돌려, 고른 평형이 아닌 값은 적지 않고 전체 보기에서는 면적을 적는지 · 자료 없음과 거래 없음을 구분하는지 */
  { const src = /function kdEmpty\(it, deal, src\)\{[\s\S]*?\n\}/.exec(html)[0], run = (CSZ, it, dl) => new Function('K', 'CSZ', 'ymL', 'ymdK', 'wonM', src + '; return kdEmpty;')(K, CSZ, x => String(x), x => String(x), v => v + '만')(it, dl, '자료(최근 3년)');
    const o = { kind: 'o', area: 84, sale: { v: 70000, at: '202612' }, rent: [R0('84㎡대', 84, 70001, 777)] }, vb = { kind: 'v', bld: true, last: { s: { v: 70000, d: 20261201, area: 84 }, j: { v: 70001, d: 20261201, area: 84 }, w: { dep: 1, rent: 777, d: 20261201, area: 84 } } }, leak = [], named = []; let n = 0;
    for (const x of [o, vb]) for (const dl of ['s', 'j', 'w']) { for (const z of ['s', 'l']) { n++; const t = run({ t: 'size', v: z }, x, dl); if (/7000|777/.test(t)) leak.push(t); } const t = run({ t: 'all' }, x, dl, false); if (!/84/.test(t) || !/7000|777/.test(t)) named.push(t); if (!/7000|777/.test(run({ t: 'size', v: 'm' }, x, dl, false))) named.push('중형 ' + dl); }
    ok(`빈 목록 안내에 다른 평형 값이 없음(${n}조합)`, n === 12 && !leak.length, leak.slice(0, 2)); ok('같은 평형·전체 보기에서는 면적과 함께 적음', !named.length, named); }
  has('마지막 월세 시세 줄에도 평형 이름', /r\.wOld\.rent\)\)\} · \$\{esc\(basis\)\}/);
  has('카드: 요약·목록·그래프가 고른 평형 하나(CSZ)를 읽음', /list = cs\.all \? ALL : ALL\.filter\(cs\.keep\)[\s\S]*chart\('ok', list\)/);
}
/* 목록과 그래프가 자료 상태를 똑같이 말함 — 실제 pubFile·loadDeals·kindDeals·kindChart 를 모의 화면으로 실행(1/2 독립 시험: 상태 72조합 + 깨진 자료 60조합 + 재시도 54조합) */
const srcTest = (async () => {
  const ok = (n, v, got) => check(n + (v ? '' : ' ' + JSON.stringify(got)), !!v, true), M0 = require('../assets/mine-core.js'), cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
  const code = cut('const PUBF = {};', "const P0 = ()") + cut('let KDSEQ = 0;', 'async function kindDeals(') + cut('async function kindDeals(', '/** 카드의 평형 단추') + cut('const KG = {', '/* end = 실거래 자료의') + cut('function kindSeries(', 'function kindChart()') + cut('function kindChart()', 'function houseRentChart(');
  const U = (rows, d) => [d || '가동', '탑', '84㎡대', '1', 84, Array.isArray(rows) ? rows.filter(t => t[4] === 0).length : 0, Array.isArray(rows) ? rows.filter(t => t[4] !== 0).length : 0, [], [], [], rows], OS = { units: [{ d: '가동', j: '1', n: '탑', s: [1], t: [[20261201, 84, 3, 100000, 0, 0]], jl: [], wr: [] }] }, VS = { ta: { '가동|1|탑': [[20261201, 84, 3, 100000, 0, null]] } }, sold = ['20261201', '가동', '단독', '1*', 90, 100, '1990', 100000, ''], HS = { ta: [sold], rr: [], e: { '가동': { sold: [] } } };
  const row = dl => dl === 'j' ? [20261201, 84, 3, 30000, 0, 0] : [20261201, 84, 3, 1000, 50, 0], hrow = dl => ['20261201', '단독', 84, 1000, dl === 'j' ? 0 : 50, '신규'], H = e => ({ ta: [], rr: [], e: { '가동': Object.assign({ sold: [] }, e) } });
  /* [이름, 오피스텔·빌라 문서, 단독 문서, 기대] — undefined = 깨진 글, 숫자 = HTTP 상태 */
  const CASE = dl => [['정상 0건(빈 묶음)', { units: [] }, H({}), '없음'], ['정상 0건(빈 계약)', { units: [U([])] }, H({ rl: [] }), '없음'], ['정상 1건', { units: [U([row(dl)])] }, H({ rl: [hrow(dl)] }), '값'], ['404', 404, 404, '모름'], ['500', 500, 500, '모름'], ['깨진 글', undefined, undefined, '모름'], ['{}', {}, {}, '모름'],
    ['units 에 null', { units: [null] }, { ta: [], rr: [null], e: {} }, '모름'], ['계약 배열 누락', { units: [U([]).slice(0, 10)] }, { ta: [], e: { '가동': { sold: [] } } }, '모름'], ['계약 배열이 글자', { units: [U('BAD')] }, H({ rl: 'BAD' }), '모름'], ['날짜 bad', { units: [U([['bad', 84, 3, 1000, dl === 'j' ? 0 : 50, 0]])] }, H({ rl: [['bad', '단독', 84, 1000, 0, '']] }), '모름'],
    ['줄 하나가 통째로 빠짐(적힌 건수보다 적음)', { units: [Object.assign(U([row(dl)]), dl === 'j' ? { 5: 2 } : { 6: 2 })] }, H({ rl: [hrow(dl), ['20261202', '단독', 84, 0, 0, '']] }), '모름'],
    ['한 줄만 깨짐', { units: [U([row(dl), [20261131, 84, 3, 1000, 0, 0]])] }, H({ rl: [hrow(dl), null] }), '모름'], ['금액 칸에 날짜', { units: [U([[20261201, 84, 3, 20261201, 0, 0]])] }, H({ rl: [['20261201', '단독', 84, 20261201, 0, '']] }), '모름']];
  const env = (it, answer) => { const el = {}, calls = []; const $ = id => el[id] = el[id] || { innerHTML: '', querySelector: () => el.ch = { innerHTML: '', insertAdjacentHTML(p, t) { this.innerHTML += t; } } }, win = { JDJ_PRICE: { wireMore() {}, mount(b) { b.innerHTML = '그림'; }, tipFn() {} } };
    const fetch = async u => { calls.push(u); const x = answer(u); return typeof x === 'number' ? { ok: false, status: x } : { ok: true, status: 200, json: async () => { if (x === undefined) throw new SyntaxError('x'); return JSON.parse(JSON.stringify(x)); } }; };
    const F = new Function('K', 'M', '$', 'fetch', 'DATA', 'window', 'document', 'it', 'esc', 'ymdK', 'ymL', 'wonM', 'atText', 'houseRentChart', 'JDJ_PRICE', 'let KSEL = it, CSZ = { t: "all" }, IX = { months: ["202612"] }; const drawKdSz = () => {};' + code + '; return { kindDeals, KG, kindChart };')(K, M0, $, fetch, '', win, { getElementById: () => null }, it, x => String(x), String, String, String, String, (a, b, c, box) => { box.innerHTML = '그래프로 보여 드릴 계약이 없어요.'; }, win.JDJ_PRICE);
    return { F, el, calls }; };
  const say = t => /확인하지 못|그리지 못/.test(t) ? '모름' : /계약이 없/.test(t) ? '없음' : '값', bad = [], stay = [], once = []; let n = 0, m = 0;
  for (const g of ['11680', '26350', '50110']) for (const kind of ['o', 'v', 'd']) for (const dl of ['j', 'w']) for (const [name, od, hd, want] of CASE(dl)) { n++;
    const it = { kind, code: g, dong: '가동', jibun: '1', bname: '탑', bld: kind === 'v', zone: kind === 'd', area: 84, rent: [] }; let phase = 's', doc = kind === 'd' ? hd : od;
    const { F, el } = env(it, u => /^(offi|villa\/h)\//.test(u) ? /^offi/.test(u) ? OS : VS : phase === 's' ? HS : doc);
    await F.kindDeals(it, 's'); if (!/그림/.test(el.ch.innerHTML)) bad.push(['매매 그래프가 안 그려짐', kind]); if (kind === 'd') { phase = 'r'; F.kindDeals; } phase = 'r';
    const e2 = kind === 'd' ? env(it, () => doc) : null, X = e2 || { F, el }; const p = X.F.kindDeals(it, dl); if (/그림/.test(X.el.ch.innerHTML)) stay.push([kind, dl, name]); await p; X.F.KG.span = 6; X.F.kindChart(); const A = say(X.el.kdB.innerHTML), Gh = say(X.el.ch.innerHTML); if (A !== want || Gh !== want) bad.push([g, kind, dl, name, A, Gh, want]);
    /* 재시도: 못 읽은 뒤 서버가 고쳐지면 다시 열 때 새로 받음 */
    if (want === '모름') { m++; doc = kind === 'd' ? H({ rl: [hrow(dl)] }) : { units: [U([row(dl)])] }; await X.F.kindDeals(it, dl); if (say(X.el.kdB.innerHTML) !== '값') once.push([kind, dl, name]); } }
  ok(`목록 = 그래프 = 자료 상태(${n}조합)`, n === 252 && !bad.length, bad.slice(0, 4)); ok('거래를 바꾸는 순간 앞 거래의 그래프가 남지 않음', !stay.length, stay); ok(`못 읽은 뒤 다시 열면 새로 받아 정상으로(${m}조합)`, m === 198 && !once.length, once.slice(0, 4));
  /* 지도 자료에는 계약이 있는데 거래 파일이 0건 → 0건이라고 하지 않음 · 전월세는 무관한 매매 파일의 실패에 막히지 않음 · 대체 칸은 전월세 파일이 없을 때만 */
  const it = { kind: 'o', code: '1', dong: '가동', jibun: '1', rent: [{ nj: 1, nw: 0 }] }, L = (x, dl, f) => K.loadDeals(x, dl, async p => f(p));
  ok('지도와 거래 파일이 어긋나면 0건이 아님', (await L(it, 'j', () => ({ units: [] }))).why === 'diff' && (await L(it, 'w', () => ({ units: [] }))).st === 'zero', '');
  ok('전월세는 매매 파일이 500 이어도 읽음', (await L(it, 'j', p => { if (/^offi/.test(p)) throw new Error('500'); return { units: [U([row('j')])] }; })).st === 'ok', '');
  { const rent = { nj: 2, nw: 2 }, two = d => ({ units: [U(d === 'j' ? [row('j')] : [row('w')])] }), o1 = { ...it, rent: [rent] }, part = []; for (const d of ['j', 'w']) if ((await L(o1, d, () => two(d))).why !== 'diff') part.push(d);
    const sale = (last, t) => L({ kind: 'o', code: '1', dong: '가동', jibun: '1', to: '202612', lastS: { d: last, v: 1, area: 84 } }, 's', () => ({ units: [{ d: '가동', j: '1', n: '탑', s: [1], t, jl: [], wr: [] }] })), t1 = [20261201, 84, 3, 100000, 0, 0];
    for (const [last, want] of [[20240101, 'diff'], [20240131, 'diff'], [20240201, 'diff'], [20231231, '']]) if ((await sale(last, [])).why !== want || (await sale(last, [t1])).why !== want) part.push(last);
    const vb = { kind: 'v', bld: true, code: '1', dong: '가동', jibun: '1', bname: '탑', to: '202612', last: { s: { d: 20261215 } } }; if ((await L(vb, 's', () => VS)).why !== 'diff' || (await L({ ...vb, last: { s: { d: 20261201 } } }, 's', () => VS)).st !== 'ok') part.push('빌라'); if ((await L({ ...vb, bld: false, zone: true, nb: 2 }, 's', () => VS)).st !== 'no' || (await L({ ...vb, bld: false, zone: true, nb: 1, last: null }, 's', () => VS)).st !== 'ok') part.push('빌라 동의 건물 수');
    ok('일부만 받은 자료를 전부라고 하지 않음(지도 건수 · 마지막 계약 · 36개월 경계 2024.01)', !part.length, part); }
  { const T0 = { ta: { '가면 나리|1|탑': [[20261201, 84, 3, 1000, 0, null]], '가면 다리|2|집': [[20261101, 50, 1, 900, 0, null]], '가면장 라리|3|밖': [[20261101, 50, 1, 900, 0, null]] } }, z = d => ({ kind: 'v', zone: true, code: '1', dong: d, rent: [] }), n = async (d, dl, f) => { const r = await L(z(d), dl, f); return r.st === 'ok' ? r.list.length : r.st; }, RV = { units: [U([row('j')], '가면 나리'), U([row('j')], '가면 다리')] };
    const H1 = H({}), hz = (d, rent) => L({ kind: 'd', zone: true, code: '1', dong: d, rent: rent || [] }, 'j', () => ({ ...H1, e: { '가면': { sold: [] } } }));
    ok('읍·면 줄 = 그 아래 리를 모두 합침(이름이 겹치는 다른 면은 안 섞임)', await n('가면', 's', () => T0) === 2 && await n('가면 나리', 's', () => T0) === 1 && await n('가면', 'j', () => RV) === 2, '');
    const full = await L({ kind: 'd', zone: true, code: '1', dong: '가동', rent: [{ nj: 1, nw: 9 }] }, 'j', () => H({ rl: Array.from({ length: 60 }, () => hrow('w')) })); ok('최근 60건이 모두 월세면 그 범위에서 전세 0건', full.st === 'zero', full);
    ok('단독·다가구 리는 0건이 아니라 나눠 볼 수 없음 · 지도에 계약이 있는데 0건이면 어긋남', (await hz('가면 나리')).why === 'ri' && (await hz('가면')).st === 'zero' && (await hz('가면', [{ nj: 1, nw: 0 }])).why === 'diff', ''); }
  const od = { units: [{ d: '가동', j: '1', n: '탑', jl: [[20250101, 84, 3, 20000, 0]], wr: [] }] }; ok('대체 칸: 전월세 파일이 없을 때만 · 거기도 없으면 모름', (await L(it, 'j', p => /^rent/.test(p) ? null : od)).list.length === 1 && (await L(it, 'w', p => /^rent/.test(p) ? null : od)).why === 'miss' && (await L({ ...it, rent: [] }, 'j', p => /^rent/.test(p) ? { units: [] } : od)).st === 'zero', '');
})().catch(e => check('자료 상태 시험이 멈춤 ' + e.stack.slice(0, 400), false, true));
srcTest.then(() => {
const bad = rows.filter(r => !r.ok);
for (const r of rows) console.log((r.ok ? '통과 ' : '실패 ') + r.name + (r.ok ? '' : ` — 받은 값 ${JSON.stringify(r.got)}, 기대 ${JSON.stringify(r.want)}`));
console.log(`\n${rows.length - bad.length}/${rows.length} 통과`);
process.exit(bad.length ? 1 : 0);
});
