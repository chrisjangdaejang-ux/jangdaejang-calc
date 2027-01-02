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
check('동 요약 = 상가·건물 지도 동 말풍선(3년 거래 수·3년 총액 가운데 med3)', items.length === ref.length && items.every(it => { const r = ref.find(x => x.dong === it.dong); return r && r.n === it.n && r.med === it.med3; }), items.map(i => [i.dong, i.n, i.med3]));
check('동 요약 값 = 기간 하나 규칙(시·군·구 마지막 계약일부터 3개월, 5건 미만이면 1년 — bldmap-core recent)', items.every(it => { const r = BC.recent(it.list, BC.lastDay(doc), 't', 'l'); return it.end === 20260901 && it.med === (r.lead ? r.lead.v : null); }), items.map(i => [i.dong, i.end, i.med]));
check('5년 넘은 거래는 빼고(최근 3년)', !items.some(it => it.list.some(d => d.date < 20231201)));
const cd = items.find(i => i.dong === '청담동');
check('동 가운데(구 파일 dc) 자리', cd && cd.lat === 37.5246 && cd.lng === 127.0505 && !cd.approx, cd && [cd.lat, cd.lng]);
check('말풍선 글자: 그 기간 값에 쓴 건수 + 3.3㎡당(없으면 총액 가운데, 그것도 없으면 3년 건수만)', K.valueOf(cd, 's').main === (cd.um ? `${cd.um.n}건 · ${cd.um.t} 3.3㎡당 ${BC.shortWon(cd.um.v)}` : cd.med != null ? `${cd.medP.n}건 · 가운데 ${BC.shortWon(cd.med)}` : `${cd.n}건`), K.valueOf(cd, 's'));
check('상가·건물은 매매만(전세·월세 값 없음)', K.valueOf(cd, 'j').main === '' && K.valueOf(cd, 'w').main === '');
check('항목에 지번 칸 없음', items.every(it => !('jibun' in it)) && deals.every(d => !('jibun' in d)));
const li = MB.landItems(doc, '11680', null, null), lref = BC.landRows(doc.l, 3, '');
check('땅 동 요약 = 땅 지도 묶음(3년 거래·지분)', li.length === lref.length && li.every(it => { const r = lref.find(x => x.dong === it.dong); return r && r.n === it.n && r.h === it.h; }));
check('땅 말풍선: 가격 있는 지목(대) 3.3㎡당', /^12건 · 대 3\.3㎡당 /.test(K.valueOf(li.find(i => i.dong === '청담동'), 's').main), K.valueOf(li.find(i => i.dong === '청담동'), 's'));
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
check('지도: map-bld.js·map-stats.js 불러오고 sw 미리 저장 판 같음', ['map-bld', 'map-stats'].every(f => { const m = new RegExp(f + '\\.js\\?v=(\\d+)').exec(map); return m && sw.includes(`'./assets/${f}.js?v=${m[1]}'`); }) && /trade-list\.js\?v=\d+/.test(map));   // 번호는 배포 때 자동(COLLAB 10번) — 같은지만 봄
check('종류 줄 상가·건물·토지는 같은 지도(다른 지도로 옮기지 않음)', K.KINDS.filter(k => k.href).length === 0 && K.kindOk('bld') && K.kindOk('land'));
check('전체·상가·건물·토지 보기에 동 요약 넣음(bShow·kInView)', /const bShow = \(\) =>/.test(map) && /if \(bShow\(\)\) \{ const bp = bPad\(bb\); for \(const g in BF\)/.test(map));
check('검색: 상가·건물·토지 찾기(bldSearch) → 누르면 그 동으로 이동·카드', /const bq = bldSearch\(q\), bh = bldRows\(bq\)/.test(map) && /button\[data-bk\][\s\S]{0,400}MAP\.setView\(it\.lat, it\.lng, 15\); openBldCard\(it, q\)/.test(map));
check('검색: 아파트 단지 목록을 받는 동안에도 상가·건물·토지 결과를 먼저 보여 줌', /const early = bq\.want && !bq\.wait && bq\.list\.length;/.test(map));
check('검색: 용도·종류·지목을 적으면 상가·건물·토지만 찾음(오피스텔·빌라·단독 구 파일·아파트 목록을 기다리지 않음)', /const bOnly = !!\(bq\.q && window\.JDJ_MAPB && JDJ_MAPB\.wants\(bq\.q\)\);/.test(map) && map.indexOf('const bOnly') < map.indexOf('const kq = kindSearch(text, ids)'));
check('카드: 동네 위치 안내·지번 안 보임 문구', /정확한 위치가 아니라 동네 위치예요/.test(map) && /지번은 보여 드리지 않아요/.test(map) && !/x\.jibun|it\.jibun/.test(map.slice(map.indexOf('function openBldCard'), map.indexOf('function openRentCard'))));
check('상가·건물·땅 지도: 같은 모양 검색창·종류 줄', /<input id="q" type="search"/.test(bm) && /id="krow"/.test(bm) && /function search\(tries\)/.test(bm) && /MB\.find\(items, q, P, 12\)/.test(bm));
check('상가·건물·땅 지도 검색: 결과 없으면 비슷한 동·거래 많은 동', /MB\.similar\(B, q, 4\)/.test(bm) && /이 지역에서 거래가 많은 동네예요/.test(bm));
check('화면 글: 경쟁 서비스 이름·실시간 없음', !/(호갱노노|아실|직방|다방|네이버|리치고|실시간)/.test(read('assets/map-bld.js') + read('assets/map-stats.js')));

/* ④ 대표 12/25 19:50 '상가건물은 왜 지도에 매물 시세가 하나도 없지?' — 확대해서 동 가운데가 화면 밖이어도 화면 안 그 동 쪽에 말풍선 */
{
  const A = { key: 'bld|11680|가동', code: '11680', dong: '가동', lat: 37.530, lng: 127.040 }, Bn = { key: 'bld|11680|나동', code: '11680', dong: '나동', lat: 37.510, lng: 127.060 };
  const L = { key: 'land|11680|가동', code: '11680', dong: '가동', lat: 37.530, lng: 127.040 };
  const bb = { w: 127.045, e: 127.055, s: 37.516, n: 37.524 };          // 두 동 가운데 모두 화면 밖, 화면은 두 동 사이
  const mv = MB.spread([A, Bn], bb, []);
  check('가운데가 화면 밖인 두 동 모두 화면 안으로', mv.size === 2 && [...mv.values()].every(p => p.lng >= bb.w && p.lng <= bb.e && p.lat >= bb.s && p.lat <= bb.n), [...mv]);
  const pa = mv.get(A.key), pb = mv.get(Bn.key);
  check('각 동은 자기 쪽(가동 = 북서, 나동 = 남동)에', pa && pb && pa.lat > pb.lat && pa.lng < pb.lng, [pa, pb]);
  const mv2 = MB.spread([A, Bn], bb, [{ id: '11680|다동', lat: 37.520, lng: 127.050 }]);
  check('거래 없는 동 가운데가 화면 가운데면 그 땅은 남의 동이 차지하지 않음', mv2.size === 0 || [...mv2.values()].every(p => Math.hypot(p.lat - 37.520, (p.lng - 127.050) * 0.79) > 0.002), [...mv2]);
  const inV = { key: 'bld|11680|라동', code: '11680', dong: '라동', lat: 37.520, lng: 127.050 };
  check('가운데가 화면 안인 동은 그대로(옮기지 않음)', !MB.spread([inV, A], bb, []).has(inV.key));
  const mv3 = MB.spread([A, L], bb, []);
  check('같은 동 상가·건물·토지는 서로 다른 자리(겹쳐 하나가 숨지 않게)', mv3.size === 2 && (mv3.get(A.key).lat !== mv3.get(L.key).lat || mv3.get(A.key).lng !== mv3.get(L.key).lng), [...mv3]);
  check('지도: 확대 단계에서 bMove로 옮긴 자리에 말풍선(at), 동 가운데 약 3km 안까지 후보', /const BMV = lv === 'danji' \? bMove\(bb, kitems\)/.test(map) && /lat: c\.at \? c\.at\.lat : it\.lat/.test(map) && /const bPad = bb =>/.test(map) && /zoneHits\(bb, it\) \|\| \(!it\.zr && C\.inBox\(bb, it\.lat, it\.lng, bp\)\)/.test(map) && /bld: zoneRadius\(MB\.bldItems/.test(map));
}
/* ⑤ 말풍선 값의 뜻 — 상가는 크기 차이가 커서 면적당 값(구분상가 전용 · 통건물 대지, 섞지 않음) */
{
  const um = MB.unitMed(BC.decode(doc).filter(d => d.dong === '논현동'));
  check('면적당 가운데: 거래가 많은 종류 하나로(논현동 = 통건물 대지)', um && um.k === 'g' && um.t === '대지' && um.v === BC.stat(BC.decode(doc).filter(d => d.dong === '논현동' && d.k === 'g'), 'p', 'l'), um);
  check('화면 안내: 말풍선 숫자 뜻(3.3㎡당 · 최근 3개월, 적으면 1년 · 실제 계약일)', /동네마다 최근 3개월 매매\(시·군·구 마지막 계약일부터 3개월\) 3\.3㎡당 가운데 가격/.test(map) && /5건보다 적은 동은 최근 1년 값/.test(map) && /function bAsOf\(\)/.test(map));
}
/* ⑥ 동 카드 거래 목록(대표 12/25 19:50·19:51) — 상가·건물·토지 한 건씩, 지번 없음 */
{
  const L3 = MB.bldList(doc, '청담동', 3), L5 = MB.bldList(doc, '청담동', 5);
  check('상가·건물 목록: 그 동 최근 3년, 최근 순', L3.length > 0 && L3.every(r => r.date >= 20231201) && L3.every((r, i) => !i || L3[i - 1].date >= r.date), L3.map(r => r.date));
  check('상가·건물 목록: 5년을 고르면 더 오래된 거래까지', L5.length >= L3.length);
  check('상가·건물 목록: 지분거래 빼기', MB.bldList(doc, '청담동', 3, { share: false }).every(r => !r.share) && L3.some(r => r.share));
  check('상가·건물 목록: 종류(통건물만)', MB.bldList(doc, '청담동', 3, { ty: 'g' }).every(r => r.k === 'g'));
  const g1 = L3.find(r => r.k === 'g');
  check('통건물 ㎡당 = 금액 ÷ 대지, 3.3㎡당 = ㎡당 × 3.305785', g1 && Math.abs(g1.um - g1.amt / g1.land) < 1e-9 && Math.abs(g1.up - g1.um * 400 / 121) < 1e-9, g1);
  const h1 = MB.rowHtml('bld', g1);
  check('상가·건물 줄: 계약일·종류·용도·용도지역·면적·금액·㎡당·3.3㎡당', /2026\.05\.01/.test(h1) && /통건물/.test(h1) && /일반상업/.test(h1) && /대지 200㎡/.test(h1) && /200억 원/.test(h1) && /㎡당/.test(h1) && /3\.3㎡당/.test(h1), h1);
  const tx = [{ date: '20261010', dong: '청담동', jibun: 'X**', sub: '대', zone: '제2종일반주거지역', area: 100, amt: 100000, direct: 0, share: 0 },
    { date: '20260505', dong: '청담동', jibun: 'X**', sub: '도로', zone: '제2종일반주거지역', area: 10, amt: 5000, direct: 1, share: 1 },
    { date: '20220101', dong: '청담동', jibun: 'X**', sub: '대', zone: '', area: 50, amt: 40000, direct: 0, share: 0 },
    { date: '20260101', dong: '논현동', jibun: 'X**', sub: '대', zone: '', area: 50, amt: 40000, direct: 0, share: 0 },
    { date: '20260202', dong: '배방읍 가리', jibun: 'X**', sub: '전', zone: '계획관리지역', area: 1000, amt: 20000, direct: 0, share: 0 }];
  const ll = MB.landList(tx, '청담동', 3, '202611');
  check('토지 목록: 그 동·최근 3년·최근 순(다른 동·오래된 거래 뺌)', ll.length === 2 && ll[0].date === 20261010 && ll[1].date === 20260505, ll);
  check('토지 목록: 지분거래 빼기·지목 거르기', MB.landList(tx, '청담동', 3, '202611', { share: false }).length === 1 && MB.landList(tx, '청담동', 3, '202611', { jimok: '도로' }).length === 1);
  check('토지 목록: 읍·면이면 그 안 ○○리 거래까지', MB.landList(tx, '배방읍', 3, '202611').length === 1 && MB.landList(tx, '배방읍', 3, '202611')[0].ri === '가리');
  const lh = ll.map(r => MB.rowHtml('land', r)).join('');
  check('토지 줄: 계약일·지목·용도지역·면적·금액·㎡당·3.3㎡당·지분 표시', /2026\.10\.10/.test(lh) && /지목 대/.test(lh) && /제2종일반주거지역/.test(lh) && /토지 100㎡/.test(lh) && /10억 원/.test(lh) && /㎡당 1,000만/.test(lh) && /3\.3㎡당 3,306만/.test(lh) && /지분/.test(lh), lh);
  check('목록 줄에 지번을 쓰지 않음(국토교통부가 가림)', !/X\*\*/.test(lh) && !L3.some(r => 'jibun' in r) && !ll.some(r => 'jibun' in r));
  const sm = MB.listSum(ll);
  check('목록 요약: 건수·지분 수·실제 첫/마지막 계약일', sm.n === 2 && sm.sh === 1 && sm.from === 20260505 && sm.to === 20261010, sm);
  check('지도 카드: 거래 목록 칸(기간·종류/지목·지분거래 포함·더 보기) + 토지는 공용 원자료 loadTx', /id="blBox"/.test(map) && /data-\$\{a\}=/.test(map) && /id="blShare"/.test(map) && /id="blMore"/.test(map) && /TL\.loadTx\('land', it\.code/.test(map));
  check("'묶음 숫자로만' 문구 없앰(지도·상가·건물·땅 지도)", !/묶음 숫자로만 보여/.test(map) && !/묶음 숫자로만 보여/.test(bm));
  check('상가·건물·땅 지도 땅 카드에도 거래 한 건씩(landList)', /function landList\(o, to\)/.test(bm) && /MBL\.rowHtml\('land', r\)/.test(bm));
}

/* ⑦ 전수 점검(12/25): 읍·면 아래 리 묶기 · 가려진 자리 옮기기 · 위치 자료 없는 동 */
{
  const rd = { g: '44200', to: '202611', from: '202112', d: ['배방읍 가리', '배방읍 나리', '온천동'], u: ['제2종근린생활'], z: ['계획관리'], e: [], dc: { '온천동': [127.0, 36.78, 'h'] },
    c: [[0, 20260901, 0, 0, 30, 1, 9000, 0], [1, 20260801, 0, 0, 40, 2, 12000, 0], [1, 20250101, 0, 0, 50, 1, 8000, 0], [2, 20260301, 0, 0, 60, 1, 10000, 0]], b: [] };
  const rows = { '44200|배방읍': [127.05, 36.77, 10] };
  const its = MB.bldItems(rd, '44200', null, rows, { lat: 36.8, lng: 127.0 });
  const bb2 = its.find(i => i.dong === '배방읍');
  check('읍·면 아래 리 거래는 읍·면 하나로(겹쳐 하나만 보이던 것)', bb2 && bb2.n === 3 && !its.some(i => /리$/.test(i.dong)), its.map(i => [i.dong, i.n]));
  const rl = MB.bldList(rd, '배방읍', 3);
  check('읍·면 카드 목록에 리 이름', rl.length === 3 && rl.every(r => /^[가나]리$/.test(r.ri)) && /가리|나리/.test(MB.rowHtml('bld', rl[0])), rl.map(r => r.ri));
  check('리를 묶은 읍·면은 상가·건물·땅 지도로 갈 때 동 고르기 없이', !/sel=/.test(MB.detailQuery(bb2)));
  const fr = MB.find(its, { kind: 'bld', use: '', ty: '', jimok: '', place: ['가리'] }, { dongs: [{ g: '44200', dong: '배방읍 가리' }], gs: ['44200'] });
  check('리를 적어 찾으면 그 리를 묶은 읍·면 동 요약', fr.length === 1 && fr[0].it.dong === '배방읍', fr.map(x => x.it.dong));
  const cp = MB.cellPts({ code: '11680', dong: '가동', lat: 37.522, lng: 127.048 }, { w: 127.045, e: 127.055, s: 37.516, n: 37.524 }, [{ id: '11680|나동', lat: 37.517, lng: 127.054 }]);
  check('가려질 때 옮겨 볼 자리: 그 동이 차지한 점들, 가운데에서 가까운 순', cp.length > 3 && cp.every((p, i) => !i || Math.hypot(p.lat - 37.522, (p.lng - 127.048) * 0.79) >= Math.hypot(cp[i - 1].lat - 37.522, (cp[i - 1].lng - 127.048) * 0.79) - 1e-12), cp.length);
  check('지도: 동 요약은 가리면 다른 자리로(cellPts) · 위치 자료 없는 동은 지도에서 빼고 목록·찾기로', /MB\.cellPts\(c\.d, bb, sites/.test(map) && /if \(x\.d\.approx\) continue;/.test(map) && /!d\.approx && \(d\.kind === 'bld'/.test(map));
}
check('상가·건물·토지만 볼 때는 아파트 시·도·구 파일을 기다리지 않고 바로 그림(강남 z14 불러오는 중만 계속)', /wait = showA \? ensure\(ids\) : 0/.test(map) && /guWait = S\.mode === 'fv' \|\| !showA \? 0 : guView\(bb\)/.test(map));   // 12/26 핀 속도: 아파트를 보여 줄 때만(빌라·오피스텔·단독도 안 받음)
{
  const d2 = { g: '11680', to: '202611', d: ['가동'], u: ['제2종근린생활'], z: ['일반상업'], e: [], dc: { '가동': [127.05, 37.52, 'h'] },
    c: [[0, 20260901, 0, 0, 30, 1, 90000, 0], [0, 20260801, 0, 0, 40, 2, 120000, 0], [0, 20260101, 0, 0, 50, 3, 80000, 0], [0, 20250601, 0, 0, 20, 1, 50000, 2], [0, 20250301, 0, 0, 60, 1, 100000, 0]],
    b: [[0, 20260501, 0, 0, 500, 200, 2000000, 0]] };
  const yd = MB.bldItems(d2, '11680', null, null, { lat: 37.5, lng: 127.0 })[0];
  check('말풍선 값 기준 건수(um.n) = 그 기간(3개월 2건 → 최근 1년) 거래 많은 종류의 지분 뺀 일반 거래 수, 3년 값(um3)·건수(n)는 따로', yd && yd.um && yd.um.k === 'c' && yd.um.n === 3 && yd.um.months === 12 && yd.um.m3n === 2 && yd.um.from === '20250902' && yd.um3.n === 4 && yd.n === 6, yd && [yd.n, yd.um, yd.um3]);
  check("카드 첫 줄 '말풍선 값 기준': 기간 이름 ○○ 일반 거래 n건 기준 · 1년이면 까닭(3개월 건수)", /\['말풍선 값 기준', basis\]/.test(map) && /일반 거래 \$\{um\.n\.toLocaleString\(\)\}건 기준/.test(map) && /최근 3개월은 \$\{um\.m3n \? '거래 ' \+ um\.m3n\.toLocaleString\(\) \+ '건뿐이라' : '거래가 없어'\} 최근 1년 값이에요/.test(map) && /같은 기간 땅 전체/.test(map));
  check("'말풍선 숫자 뜻' 칩: 땅은 건수와 값의 기준 건수가 다르다고 밝힘", /기준 건수가 달라요/.test(map));
}
{
  const de = { g: '11680', to: '202611', d: ['가동'], u: ['숙박', '공장'], z: ['일반상업'], e: [],
    c: [], e: [[127.051, 37.51, 1, 'm'], [127.05, 37.51, 1, 'm']], b: [[0, 20260501, 0, 0, 500, 200, 2000000, 0, 0], [0, 20200101, 0, 0, 500, 200, 900000, 0, 1], [0, 20260601, 0, 0, 300, 100, 500000, 0]] };
  const ES = MB.estItems(de, '11680');
  check('통건물 추정 위치: 최근 3년·추정 자리가 있는 거래만(지번·이름 없음)', ES.length === 1 && ES[0].est && ES[0].name === '가동 통건물 거래' && !('jibun' in ES[0]) && ES[0].grade === 1, ES);
  check("위치 추정 말풍선: 금액(신고 실거래) 먼저 · '위치 추정'은 뒤에(금액을 추정한 것처럼 보이지 않게)", MB.valueOf(ES[0], 's').main === BC.shortWon(2000000) + ' · 위치 추정', MB.valueOf(ES[0], 's'));
  check("카드: '거래 금액 = 국토교통부 신고 실거래 · 계약일'과 '거래 위치 = 공개 자료로 찾은 추정 위치' 두 줄 구분 · 덧붙임 없음(추정 정도·거래 방식은 아래 칸)", /\['거래 금액', `<b>\$\{esc\(BC\.won\(d\.amt\)\)\}<\/b><small>국토교통부 신고 실거래 · /.test(map) && /\['거래 위치', `<b>근처 추정 위치<\/b><small>공개 자료\(면적·연도·용도\)로 찾은 추정 위치예요<\/small>`\]/.test(map) && /계약<\/small>`\],\n/.test(map) && /\['거래 방식', \[d\.flag & 2/.test(map) && !/실제 건물과 다를 수 있어요|정확한 건물이 아닐 수 있어요|실제와 다를 수 있어요\./.test(map) && /if \(it\.est\) return openEstCard\(it\);/.test(map) && !/추정 · \$\{C\.shortWon/.test(read('assets/map-bld.js')));
  check("'말풍선 숫자 뜻'·범례에도 금액(신고 실거래)·위치(추정) 구분", /금액은 국토교통부 신고 실거래, 위치는 추정 위치인/.test(map) && /= 신고 실거래 금액 · 추정 위치/.test(map));
  check('위치 추정 거래는 다른 건물과 묶지도 묶이지도 않게 따로 놓고, 막히면 조금 비켜서', /const bz = kitems\.filter\(x => x\.d\.zone \|\| x\.d\.est\)/.test(map) && /es = djc\.filter\(c => c\.d && c\.d\.est\)/.test(map) && /!zb\.includes\(c\) && !es\.includes\(c\)/.test(map));
  check('지도: 확대 16부터 점선 추정 자리(est 클래스)', /BF\[g\]\.items\.est/.test(map) && /\(it\.est \? ' est' : ''\)/.test(map) && /\.jm-b\.kd\.est\{/.test(map));
}
/* ⑧ 이번 달 신고 거래 이어 붙이기(12/26 값 일치 점검 D — bmap 은 지난달까지, 원자료 tx 는 이번 달까지) */
{
  const bmd = { g: '11680', to: '202611', d: ['가동'], u: ['업무'], z: ['일반상업'], e: [], c: [[0, 20261120, 0, 0, 30, 3, 9000, 0]], b: [[0, 20261101, 0, 0, 500, 200, 100000, 0]] };
  const tx = { comm: [{ date: '20261208', dong: '가동', jibun: '9901', sub: '판매', zone: '일반상업', area: 20, land: null, floor: 1, amt: 5000, direct: 1, share: 0 }, { date: '20261130', dong: '가동', jibun: '9901', sub: '업무', zone: '일반상업', area: 30, floor: 3, amt: 9000 }],
    bldg: [{ date: '20261221', dong: '나동', jibun: '1**', sub: '숙박', zone: '준주거', area: 800, land: 300, amt: 900000, direct: 0, share: 1 }], indu: [{ date: '20261214', dong: '가동', jibun: '2**', sub: '공장', zone: '준공업', area: 90, land: null, floor: 8, amt: 8000 }] };
  check('끝 달 다음 날부터만', BC.recentFrom(bmd) === '20261201');
  const m = BC.mergeTx(bmd, tx), L = BC.decode(m);
  check('이번 달 구분 1건·공장(대지 없음 → 구분 줄) 1건·통건물 1건 붙임, 지난달 줄은 다시 넣지 않음', m.recent === 3 && L.length === 5 && L.filter(d => d.k === 'c').length === 3 && L.filter(d => d.k === 'g').length === 2, L.map(d => [d.k, d.date]));
  check('끝 달·실제 마지막 계약일 옮김(최근 3년 창도 같이)', m.to === '202612' && m.toDay === '20261221' && m.bto === '202611', [m.to, m.toDay]);
  check('직거래·지분 표시 그대로, 새 동·용도 사전에 추가, 지번은 붙이지 않음', L.find(d => d.date === 20261208).flag === 1 && L.find(d => d.date === 20261221).flag === 2 && L.find(d => d.date === 20261221).dong === '나동' && !L.some(d => 'jibun' in d));
  check('원래 문서는 그대로', bmd.c.length === 1 && bmd.to === '202611');
  check('지도·상가·건물 지도·내 비서가 같은 함수로 이어 붙임', /BCX\.withRecent\(doc, g, window\.JDJ_TLIST\)/.test(map) && /BC\.withRecent\(doc, g, window\.JDJ_TLIST\)/.test(bm) && /C\.withRecent\(doc0, code, TLX\)/.test(read('assets/asst-tool-comm.js')));
  check('거래 목록: 구분상가 지번 공개(통건물·공장·토지·단독은 계속 가림)', /const HIDEJ = \{ house: 1, hrent: 1, bldg: 1, indu: 1, land: 1 \}/.test(read('assets/trade-list.js')));
  check('단독 동 요약: 대표값 = 최근 3개월(5건)→1년(3건) 가운데값 + 같은 기간 건수, 3년은 흐름 참고 · 실제 마지막 계약일(tl)', /매매 가운데값\(건물 전체 값 · \$\{hs\.n\.toLocaleString\(\)\}건 기준\)/.test(map) && /3년 가운데값 \$\{esc\(wonM\(e\.p36\)\)\}\(흐름 참고\)/.test(map) && /it\.tl \? ymdK\(it\.tl\) \+ ' 계약분'/.test(map) && /tl: doc\.tl \|\| ''/.test(read('assets/map-kinds.js')));
}
{ /* 지분 거래(12/26 08:18): 3.3㎡당 가운데값엔 산 몫 면적(토지·통건물 대지)만 넣고, 총액 가운데값은 늘 뺌 */
  const r = (amt, up, share, k) => Object.assign({ date: 20261101, amt, up, share }, k ? { k } : {});
  const land = MB.listSum([r(1e5, 1000, 0), r(9e4, 1100, 0), r(8e4, 900, 0), r(2e4, 700, 1), r(1e4, 600, 1)]);
  check('땅 목록: 3.3㎡당에 지분 2건 포함(5건), 총액은 3건', land.un === 5 && land.ush === 2 && land.mn === 3 && land.upm === BC.median([1000, 1100, 900, 700, 600]) && land.med === 90000, land);
  const shop = MB.listSum([r(1e5, 1000, 0, 'c'), r(9e4, 1100, 0, 'c'), r(8e4, 900, 0, 'c'), r(2e4, 700, 1, 'c')]);
  check('구분상가 목록: 전용 3.3㎡당에 지분 거래 뺌', shop.un === 3 && shop.ush === 0 && shop.upm === 1000, shop);
  const bl = MB.listSum([r(1e5, 1000, 0, 'g'), r(9e4, 1100, 0, 'g'), r(2e4, 700, 1, 'g')]);
  check('통건물 목록: 대지 3.3㎡당에 지분 포함(3건이면 값 냄)', bl.un === 3 && bl.ush === 1 && bl.upm === 1000 && bl.med == null, bl);
  check('5건 미만 참고용 문구(bldmap-core fewNote)', BC.fewNote(3) === '3건 기준이라 참고용이에요' && BC.fewNote(0) === '' && BC.fewNote(12) === '');
}
console.log(`지도 상가·건물·토지 찾기·동 요약: ${pass}개 통과, ${fail}개 실패`);
process.exit(fail ? 1 : 0);
