/* 지도 상가·건물·토지 동 요약·찾기 시험(assets/map-bld.js) — 대표 12/25 08:18 '건물 지도에서 검색하려고 했는데 안 나오네? 모든 통계가 지도로도'.
   ① 동 요약 숫자 = 상가·건물·땅 지도 동 말풍선과 같은 계산(bldmap-core filter·byDong·stat·landRows)
   ② 찾기: 동·시·군·구·용도·종류·지목, 번지는 버리고 동으로(국토교통부가 지번을 가림), 없으면 비슷한 동
   ③ 화면 연결: 아파트 지도 종류 줄·검색·카드, 상가·건물·땅 지도 검색창, 지번을 쓰지 않음
   node tools/map-bld-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const MB = require('../assets/map-bld.js'), BC = require('../assets/bldmap-core.js'), K = require('../assets/map-kinds.js');
const bjd = require('../assets/bjd.json');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

/* ① 동 요약: 작은 구 파일(모양은 엔진 bldmap.py) */
const doc = { g: '11680', to: '202611', from: '202112', d: ['청담동', '논현동'], u: ['제2종근린생활', '업무', '숙박'], z: ['일반상업'], e: [],
  dc: { '청담동': [127.0505, 37.5246, 'h'], '논현동': [127.0265, 37.5119, 'h'] },
  c: [[0, 20260901, 0, 0, 30, 1, 90000, 0], [0, 20260801, 0, 0, 40, 2, 120000, 0], [0, 20250101, 1, 0, 50, 3, 80000, 2], [1, 20260301, 2, 0, 60, 1, 100000, 0], [0, 20200101, 0, 0, 60, 1, 1, 0]],
  b: [[0, 20260501, 0, 0, 500, 200, 2000000, 0], [1, 20260601, 1, 0, 900, 300, 3000000, 1], [1, 20251001, 0, 0, 700, 250, 2500000, 0], [1, 20240101, 2, 0, 800, 260, 2600000, 0]],
  l: { to: '202611', e: { '청담동': [5, 12, 20, 1, 2, 3, { '대': [12, 30000000, 35000000, 40000000], '도로': [1, null, null, null] }], '논현동': [2, 4, 6, 0, 1, 1, { '대': [4, null, null, null] }] } } };
const deals = BC.decode(doc), F = { types: { c: true, g: true }, years: 3, to: doc.to };
const ref = BC.byDong(BC.filter(deals, F), 't', 'l');
const items = MB.bldItems(doc, '11680', null, null, { lat: 37.5, lng: 127.0 });
check('동 요약 = 상가·건물 지도 동 말풍선(거래 수·총액 가운데)', items.length === ref.length && items.every(it => { const r = ref.find(x => x.dong === it.dong); return r && r.n === it.n && r.med === it.med; }), items.map(i => [i.dong, i.n, i.med]));
check('5년 넘은 거래는 빼고(최근 3년)', !items.some(it => it.list.some(d => d.date < 20231201)));
const cd = items.find(i => i.dong === '청담동');
check('동 가운데(구 파일 dc) 자리', cd && cd.lat === 37.5246 && cd.lng === 127.0505 && !cd.approx, cd && [cd.lat, cd.lng]);
check('말풍선 글자: 건수 + 총액 가운데', K.valueOf(cd, 's').main === `${cd.n}건 ${BC.shortWon(cd.med)}`, K.valueOf(cd, 's'));
check('상가·건물은 매매만(전세·월세 값 없음)', K.valueOf(cd, 'j').main === '' && K.valueOf(cd, 'w').main === '');
check('항목에 지번 칸 없음', items.every(it => !('jibun' in it)) && deals.every(d => !('jibun' in d)));
const li = MB.landItems(doc, '11680', null, null), lref = BC.landRows(doc.l, 3, '');
check('땅 동 요약 = 땅 지도 묶음(3년 거래·지분)', li.length === lref.length && li.every(it => { const r = lref.find(x => x.dong === it.dong); return r && r.n === it.n && r.h === it.h; }));
check('땅 말풍선: 가격 있는 지목(대) 3.3㎡당', /^12건 대 /.test(K.valueOf(li.find(i => i.dong === '청담동'), 's').main), K.valueOf(li.find(i => i.dong === '청담동'), 's'));
check('읍·면 묶음 자리: dc 의 ○○리 점들 가운데', (() => { const c = MB.centerOf('12770', '관산읍', null, { '관산읍 남송리': [126.9, 34.5, 'h'], '관산읍 옥당리': [127.0, 34.6, 'h'] }, null); return c && Math.abs(c.lng - 126.95) < 1e-9 && Math.abs(c.lat - 34.55) < 1e-9; })());
check('시·군·구 3년 건수(index c+g · l)', MB.sggCount({ sgg: { '11680': { c: [1, 10, 20], g: [2, 5, 9], l: [3, 7, 11] } } }, '11680', 'bld') === 15 && MB.sggCount({ sgg: { '11680': { l: [3, 7, 11] } } }, '11680', 'land') === 7);
check('자세히 보기 주소: 상가·건물·땅 지도 같은 동 카드(지번 없음)', /^k=bld&g=11680&sel=11680%7C%EC%B2%AD%EB%8B%B4%EB%8F%99&us=n&lat=/.test(MB.detailQuery(cd, { use: 'n' })), MB.detailQuery(cd, { use: 'n' }));

/* ② 찾기 */
const P = s => MB.parse(s);
check("'청담동 상가' = 상가·건물 전체(구분상가·통건물), 청담동", P('청담동 상가').kind === 'bld' && P('청담동 상가').ty === '' && P('청담동 상가').place.join() === '청담동');
check("'논현동 근린생활' = 근린생활", P('논현동 근린생활').use === 'n' && P('논현동 근린생활').place.join() === '논현동');
check("용도: 업무·숙박·판매·공장·창고", ['강남 사무실', '서울 논현동 숙박', '판매시설', '공장', '창고'].map(s => P(s).use).join() === 'o,h,s,f,f', ['강남 사무실', '서울 논현동 숙박', '판매시설', '공장', '창고'].map(s => P(s).use));
check("종류: 구분상가·통건물·꼬마빌딩", P('신사동 구분상가').ty === 'c' && P('통건물').ty === 'g' && P('역삼동 꼬마빌딩').ty === 'g');
check("토지·지목: '장흥군 토지'·'청송 임야'·'관산읍 답'", P('장흥군 토지').kind === 'land' && P('청송 임야').jimok === '임야' && P('관산읍 답').jimok === '답');
check("지목 한 글자는 따로 적은 낱말만('전농동'은 전 아님)", P('전농동').jimok === '' && P('전농동').place.join() === '전농동');
check("오피스텔은 업무가 아님", P('오피스텔').use === '');
check("번지·도로명 번호는 버리고 동으로", P('강남구 청담동 123-4').addr && P('강남구 청담동 123-4').place.join() === '강남구,청담동' && P('테헤란로 152 빌딩').addr);
check("시·도 이름은 지역 좁히기", P('서울 논현동 숙박').sido === '11' && P('경북 청송군 임야').sido === '47');
const PL = s => MB.places(bjd, P(s));
check("청담동 → 강남구 청담동 한 곳", JSON.stringify(PL('청담동 상가').dongs) === JSON.stringify([{ g: '11680', dong: '청담동' }]), PL('청담동 상가'));
check("논현동 → 강남구·인천 남동구 둘 다", PL('논현동 근린생활').dongs.map(x => x.g).sort().join() === '11680,28200', PL('논현동 근린생활').dongs);
check("서울 논현동 → 강남구만", PL('서울 논현동 숙박').dongs.map(x => x.g).join() === '11680');
check("장흥군 → 시·군·구(12770)", PL('장흥군 토지').gs.join() === '12770' && PL('장흥군 토지').sggOnly);
check("청송·청송군 → 47750", PL('청송 임야').gs.join() === '47750' && PL('청송군 임야').gs.join() === '47750');
check("'청담'(동 빼고) → 청담동", PL('청담 상가').dongs.some(x => x.dong === '청담동'));
check("읍 이름 → 그 읍", PL('장흥읍 땅').dongs.some(x => x.g === '12770' && x.dong === '장흥읍'));
check("비슷한 이름: '청단동' → 청담동 먼저", MB.similar(bjd, P('청단동 상가'), 3)[0].dong === '청담동', MB.similar(bjd, P('청단동 상가'), 3));
/* find: 용도·종류·지목 조건으로 건수, 동 이름이 같은 읍·면 안 ○○리 거래까지 */
const q1 = P('청담동 근린생활'), f1 = MB.find(items, q1, { gs: ['11680'], dongs: [{ g: '11680', dong: '청담동' }] });
check('찾기: 청담동 근린생활 건수 = 그 동 근린생활 거래 수', f1.length === 1 && f1[0].it.dong === '청담동' && f1[0].n === cd.list.filter(d => BC.useGroup(d) === 'n').length, f1.map(x => [x.it.dong, x.n]));
check('찾기: 조건에 맞는 거래가 없으면 빼요', MB.find(items, P('청담동 숙박'), { gs: ['11680'], dongs: [{ g: '11680', dong: '청담동' }] }).length === 0);
const ri = [{ kind: 'bld', code: '12770', dong: '관산읍 남송리', n: 3, list: [] }, { kind: 'bld', code: '12770', dong: '장흥읍 건산리', n: 5, list: [] }];
check('읍 이름으로 그 읍 ○○리 거래까지', MB.find(ri, P('관산읍 상가'), { gs: ['12770'], dongs: [{ g: '12770', dong: '관산읍' }] }).map(x => x.it.dong).join() === '관산읍 남송리');
check('시·군·구만 적으면 그 안 모든 동(많은 순)', MB.find(ri, P('장흥군 상가'), { gs: ['12770'], dongs: [] }).map(x => x.it.dong).join() === '장흥읍 건산리,관산읍 남송리');
check('지목을 적으면 그 지목 거래가 있는 곳만', MB.find(li, P('대 토지'), { gs: [], dongs: [] }).length === 2 && MB.find(li, Object.assign(P('토지'), { jimok: '도로' }), { gs: [], dongs: [] }).map(x => x.it.dong).join() === '청담동');

/* ③ 화면 연결 */
const map = read('map/index.html'), bm = read('assets/bldmap.js'), sw = read('sw.js');
check('지도: map-bld.js·map-stats.js 불러오고 sw 미리 저장 판 같음', /map-bld\.js\?v=1/.test(map) && /map-stats\.js\?v=3/.test(map) && sw.includes("'./assets/map-bld.js?v=1'") && sw.includes("'./assets/map-stats.js?v=3'"));
check('종류 줄 상가·건물·토지는 같은 지도(다른 지도로 옮기지 않음)', K.KINDS.filter(k => k.href).length === 0 && K.kindOk('bld') && K.kindOk('land'));
check('전체·상가·건물·토지 보기에 동 요약 넣음(bShow·kInView)', /const bShow = \(\) =>/.test(map) && /if \(bShow\(\)\) for \(const g in BF\)/.test(map));
check('검색: 상가·건물·토지 찾기(bldSearch) → 누르면 그 동으로 이동·카드', /const bq = bldSearch\(q\), bh = bldRows\(bq\)/.test(map) && /button\[data-bk\][\s\S]{0,400}MAP\.setView\(it\.lat, it\.lng, 15\); openBldCard\(it, q\)/.test(map));
check('검색: 아파트 단지 목록을 받는 동안에도 상가·건물·토지 결과를 먼저 보여 줌', /const early = bq\.want && !bq\.wait && bq\.list\.length;/.test(map));
check('검색: 용도·종류·지목을 적으면 상가·건물·토지만 찾음(오피스텔·빌라·단독 구 파일·아파트 목록을 기다리지 않음)', /const bOnly = !!\(bq\.q && window\.JDJ_MAPB && JDJ_MAPB\.wants\(bq\.q\)\);/.test(map) && map.indexOf('const bOnly') < map.indexOf('const kq = kindSearch(text, ids)'));
check('카드: 동네 위치 안내·지번 안 보임 문구', /정확한 위치가 아니라 동네 위치예요/.test(map) && /지번은 보여 드리지 않아요/.test(map) && !/x\.jibun|it\.jibun/.test(map.slice(map.indexOf('function openBldCard'), map.indexOf('function openRentCard'))));
check('상가·건물·땅 지도: 같은 모양 검색창·종류 줄', /<input id="q" type="search"/.test(bm) && /id="krow"/.test(bm) && /function search\(tries\)/.test(bm) && /MB\.find\(items, q, P, 12\)/.test(bm));
check('상가·건물·땅 지도 검색: 결과 없으면 비슷한 동·거래 많은 동', /MB\.similar\(B, q, 4\)/.test(bm) && /이 지역에서 거래가 많은 동네예요/.test(bm));
check('화면 글: 경쟁 서비스 이름·실시간 없음', !/(호갱노노|아실|직방|다방|네이버|리치고|실시간)/.test(read('assets/map-bld.js') + read('assets/map-stats.js')));
console.log(`지도 상가·건물·토지 찾기·동 요약: ${pass}개 통과, ${fail}개 실패`);
process.exit(fail ? 1 : 0);
