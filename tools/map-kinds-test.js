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
has('스크립트: rent-core·offi-core·villa-core·map-kinds', /rent-core\.js\?v=9[\s\S]*offi-core\.js\?v=10[\s\S]*villa-core\.js\?v=3[\s\S]*map-kinds\.js\?v=2/);
has('종류·거래 칩 줄', /id="krow"/);
has('주소에 kd·dl 저장', /p\.set\('kd', S\.kd\)[\s\S]*p\.set\('dl', S\.dl\)/);
has('머리줄 종류 전환과 하나로(kx)', /\.kx #kseg\{display:none\}/);
has('보이는 구 종류 파일만', /ensureK\(k, C\.gusIn\(ix, bb, 0\.1\)\)/);
has('동 시세 요약 안내(개별 위치 아님)', /개별 위치가 아니에요/);
has('범례: 점선 = 동 시세 요약', /점선 = 동 시세 요약\(개별 위치 아님\)/);
has('검색: 고른 종류로 좁히기', /kindSearch\(text, ids\)/);
has('전세만 있는 아파트 카드', /function openRentCard/);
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
    for (const r of pv.dn) { if (!r[3]) continue; vn++; if (JSON.stringify(K.villaDong(r, pv, f.slice(0, 5)).sum) !== JSON.stringify(V.dongSum(null, h, r[0]))) vbad++; }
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

const bad = rows.filter(r => !r.ok);
for (const r of rows) console.log((r.ok ? '통과 ' : '실패 ') + r.name + (r.ok ? '' : ` — 받은 값 ${JSON.stringify(r.got)}, 기대 ${JSON.stringify(r.want)}`));
console.log(`\n${rows.length - bad.length}/${rows.length} 통과`);
process.exit(bad.length ? 1 : 0);
