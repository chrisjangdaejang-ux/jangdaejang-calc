/* 상가·통건물 시세 기간 하나 규칙 시험(12/26 메인 결정) — node tools/comm-recent-test.js
   '시세' = 시·군·구 마지막 계약일부터 최근 3개월(거래 목록 trade-list periodFrom 과 같은 날짜), 가운데값 거래 5건 미만이면 '최근 1년'(이름 붙여), 3년은 흐름만.
   ① bldmap-core periodFrom = trade-list periodFrom(같은 날짜) ② recent 고르기(3개월 5건 / 1년 / 없음) ③ lastDay = 시·군·구 전체 마지막 계약일
   ④ 지도 동 말풍선(map-bld unitMed·valueOf) · 동 카드 ⑤ 구분상가 건물(comm-bldg stat rp)·지도 건물 말풍선 ⑥ 화면 문구 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const BC = require('../assets/bldmap-core.js'), MB = require('../assets/map-bld.js'), CB = require('../assets/comm-bldg.js');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const map = fs.readFileSync(path.join(ROOT, 'map/index.html'), 'utf8'), tl = fs.readFileSync(path.join(ROOT, 'assets/trade-list.js'), 'utf8');

/* ① 날짜 계산 = trade-list periodFrom(그 파일 함수를 그대로 꺼내 비교) */
{
  const src = tl.slice(tl.indexOf('function periodFrom('), tl.indexOf('/** 질문 글에서 고객이 말한 기간'));
  const ymd = v => { const s = String(v || '').replace(/\D/g, ''); return s.length >= 8 ? s.slice(0, 8) : ''; };
  const TLp = new Function('ymd', src + '; return periodFrom;')(ymd);
  const days = ['20261225', '20261231', '20260228', '20260331', '20260530', '20261130', '20250101', '20240229'];
  check('periodFrom = 거래 목록(trade-list)과 같은 날짜(3·12·36개월)', days.every(d => [3, 12, 36].every(m => BC.periodFrom(d, m) === TLp(d, m))), days.map(d => [d, BC.periodFrom(d, 3), TLp(d, 3)]));
  check('예: 2026.12.25 끝 → 3개월 2026.09.26부터 · 1년 2025.12.26부터', BC.periodFrom('20261225', 3) === '20260926' && BC.periodFrom('20261225', 12) === '20251226');
}

/* ② 대표 기간 고르기 */
const mk = (date, area, amt, flag) => ({ k: 'c', dong: '가동', date, area, land: null, amt, flag: flag || 0 });
{
  const L5 = [mk(20261220, 30, 30000), mk(20261201, 30, 33000), mk(20261110, 30, 36000), mk(20261020, 30, 39000), mk(20260930, 30, 42000), mk(20250101, 30, 10000)];
  const r = BC.recent(L5, 20261225, 'p', 'l');
  check('3개월 가운데값 거래 5건 → 최근 3개월 값', r.lead === r.m3 && r.label === '최근 3개월' && r.m3.n === 5 && r.m3.from === '20260926' && r.m3.to === '20261225' && Math.abs(r.lead.v - 36000 / 30 * BC.PY) < 1e-9, r);
  const L4 = L5.slice(1).concat([mk(20260301, 30, 50000)]);
  const r4 = BC.recent(L4, 20261225, 'p', 'l');
  check('3개월 4건(5건 미만) → 최근 1년 값 · 까닭을 밝힘', r4.lead === r4.y1 && r4.label === '최근 1년' && r4.m3.n === 4 && r4.y1.n === 5 && /최근 3개월은 거래 4건뿐이라 최근 1년 값/.test(r4.why), r4);
  const L2 = [mk(20261220, 30, 30000), mk(20240101, 30, 30000), mk(20240201, 30, 30000), mk(20240301, 30, 30000)];
  const r2 = BC.recent(L2, 20261225, 'p', 'l');
  check('1년에도 3건이 안 되면 값 없음(3년 값으로 대신하지 않음)', r2.lead === null && r2.label === '', r2);
  const Ls = [mk(20261220, 30, 30000, 2), mk(20261201, 30, 33000), mk(20261110, 30, 36000), mk(20261020, 30, 39000), mk(20260930, 30, 42000), mk(20260929, 30, 45000)];
  const rs = BC.recent(Ls, 20261225, 'p', 'l');
  check('구분상가 지분 거래는 가운데값 건수에서 빠짐(5건 그대로 3개월)', rs.m3.n === 5 && rs.m3.cnt === 6 && rs.lead === rs.m3, rs.m3);
  check('끝 날 뒤 거래는 넣지 않음', BC.periodStat([mk(20261226, 30, 1)], 20261225, 3, 'p', 'l').cnt === 0);
}

/* ③ 시·군·구 마지막 계약일 */
const doc = { g: '11680', to: '202612', d: ['가동', '나동'], u: ['제2종근린생활'], z: ['일반상업'], e: [], dc: { '가동': [127.05, 37.52, 'h'], '나동': [127.06, 37.53, 'h'] },
  c: [[0, 20261201, 0, 0, 30, 1, 30000, 0], [0, 20261110, 0, 0, 30, 1, 33000, 0], [0, 20261020, 0, 0, 30, 1, 36000, 0], [0, 20261001, 0, 0, 30, 1, 39000, 0], [0, 20260601, 0, 0, 30, 1, 42000, 0], [0, 20250301, 0, 0, 30, 1, 99000, 0],
      [1, 20260110, 0, 0, 30, 1, 20000, 0], [1, 20260210, 0, 0, 30, 1, 21000, 0], [1, 20260310, 0, 0, 30, 1, 22000, 0]],
  b: [[1, 20261222, 0, 0, 500, 200, 2000000, 0]] };
check('lastDay = 시·군·구 모든 상가·건물 거래 중 가장 늦은 날(통건물 포함)', BC.lastDay(doc) === 20261222, BC.lastDay(doc));
check('lastDay: 이번 달 이어 붙인 toDay 가 더 늦으면 그 날', BC.lastDay(Object.assign({}, doc, { toDay: '20261224' })) === 20261224);

/* ④ 지도 동 말풍선 · 카드 */
{
  const it = MB.bldItems(doc, '11680', null, null, { lat: 37.5, lng: 127.0 }), ga = it.find(x => x.dong === '가동'), na = it.find(x => x.dong === '나동');
  check('동마다 같은 끝 날(시·군·구 마지막 계약일)', it.every(x => x.end === 20261222), it.map(x => x.end));
  /* 가동: 끝 20261222 → 3개월 20260923부터 = 4건(1201·1110·1020·1001) → 5건 미만 → 1년(20251223부터) = 5건 */
  check('가동: 3개월 4건 → 최근 1년 5건 값', ga && ga.um && ga.um.months === 12 && ga.um.n === 5 && ga.um.m3n === 4 && ga.um.label === '최근 1년' && ga.um.from === '20251223' && ga.um.to === '20261222', ga && ga.um);
  check('가동 말풍선: 그 기간 건수 · 전용 3.3㎡당 + 기간 이름(per)', MB.valueOf(ga, 's').main === `5건 · 전용 3.3㎡당 ${BC.shortWon(36000 / 30 * BC.PY)}` && MB.valueOf(ga, 's').per === '최근 1년', MB.valueOf(ga, 's'));
  check('3년 값은 um3(흐름·대조용)로 따로', ga && ga.um3 && ga.um3.n === 6 && ga.um3.label === '최근 3년');
  /* 나동: 구분상가 3건(1년 안) + 통건물 1건 → 구분상가 1년 3건 값 */
  check('나동: 3개월 0건 → 1년 3건 값', na && na.um && na.um.k === 'c' && na.um.n === 3 && na.um.months === 12, na && na.um);
  const old = { g: '11680', to: '202612', d: ['다동'], u: [''], z: [''], e: [], dc: { '다동': [127.0, 37.5, 'h'] }, c: [[0, 20261201, 0, 0, 30, 1, 1000, 0], [0, 20240101, 0, 0, 30, 1, 2000, 0], [0, 20240201, 0, 0, 30, 1, 3000, 0], [0, 20240301, 0, 0, 30, 1, 4000, 0]], b: [] };
  const da = MB.bldItems(old, '11680', null, null, { lat: 37.5, lng: 127.0 })[0];
  check('1년에도 값이 없으면 말풍선은 3년 건수만(3년 값을 시세로 쓰지 않음)', da && da.um === null && da.med === null && MB.valueOf(da, 's').main === '4건' && MB.valueOf(da, 's').per === '최근 3년', da && [da.um, da.med, MB.valueOf(da, 's')]);
}

/* ⑤ 구분상가 건물(지번 공개) */
{
  const cdoc = { to: '202612', units: [
    { d: '가동', j: '1-1', u: '근린', n: 7, t: [[20261220, 30, 1, 30000, 0, 0], [20261201, 30, 2, 33000, 0, 0], [20261110, 30, 3, 36000, 0, 0], [20261020, 30, 1, 39000, 0, 0], [20260930, 30, 1, 42000, 0, 0], [20250101, 30, 1, 99000, 0, 0], [20261215, 30, 1, 1, 0, 2]] },
    { d: '가동', j: '2', u: '근린', n: 3, t: [[20260801, 20, 1, 20000, 0, 0], [20260701, 20, 1, 22000, 0, 0], [20260601, 20, 1, 24000, 0, 0]] },
    { d: '가동', j: '3', u: '근린', n: 1, t: [[20240101, 20, 1, 20000, 0, 0]] }] };
  const L = CB.buildings(cdoc, '11680', new Map()), b1 = L.find(b => b.jibun === '1-1'), b2 = L.find(b => b.jibun === '2'), b3 = L.find(b => b.jibun === '3');
  check('건물 끝 날 = 이 구 구분상가 마지막 계약일(지분 거래 포함 20261220)', CB.lastDay(cdoc) === 20261220);
  check('건물 1-1: 3개월 일반 거래 5건 → 최근 3개월 값(지분 뺌)', b1 && b1.st.rp && b1.st.rp.months === 3 && b1.st.rp.n === 5 && Math.abs(b1.st.rp.um - 36000 / 30 * BC.PY) < 1e-9 && b1.st.rp.label === '최근 3개월', b1 && b1.st.rp);
  check('건물 2: 3개월 0건 → 최근 1년 3건 값 + 까닭', b2 && b2.st.rp.months === 12 && b2.st.rp.n === 3 && /최근 3개월은 일반 거래 0건뿐/.test(b2.st.rp.why), b2 && b2.st.rp);
  check('건물 3: 1년 거래 없음 → 값 없음(최근 거래 금액만)', b3 && b3.st.rp.um == null && b3.st.um == null && MB.valueOf(b3, 's').main === '1건 · 최근 2억', b3 && [b3.st.rp, MB.valueOf(b3, 's')]);
  check('지도 건물 말풍선 = rp 값·그 기간 건수', MB.valueOf(b1, 's').main === `5건 · 전용 3.3㎡당 ${BC.shortWon(b1.st.rp.um)}` && MB.valueOf(b1, 's').per === '최근 3개월', MB.valueOf(b1, 's'));
  check('3년 값(st.um)은 그대로 남김(흐름·예전 값 대조)', b1 && b1.st.um != null && b1.st.np === 6);
}

/* ⑤-2 거르기 지도(map/?k=bld) 기본 기간 0 = 동마다 3개월 | 1년 */
{
  const ds = BC.decode(doc), r = BC.recentDeals(ds, BC.lastDay(doc), 'p', 'l'), ga = r.per.get('가동'), na = r.per.get('나동');
  const dg = r.deals.filter(d => d.dong === '가동'), dn = r.deals.filter(d => d.dong === '나동');
  check('recentDeals: 가동 3개월 4건 → 1년 거래(5건), 나동 1년(구분 3 + 통건물 1)', ga && ga.lead === ga.y1 && dg.length === 5 && dg.every(d => d.date >= 20251223) && na && dn.length === 4, [dg.map(d => d.date), dn.map(d => d.date)]);
  const many = { g: '1', to: '202612', d: ['가'], u: [''], z: [''], e: [], dc: {}, b: [], c: [20261220, 20261201, 20261110, 20261020, 20260930, 20260601, 20260101].map(t => [0, t, 0, 0, 30, 1, 30000, 0]) };
  const r2 = BC.recentDeals(BC.decode(many), 20261220, 'p', 'l');
  check('recentDeals: 3개월 5건이면 3개월 거래만', r2.deals.length === 5 && r2.per.get('가').lead.months === 3, r2.deals.map(d => d.date));
  const bm = fs.readFileSync(path.join(ROOT, 'assets/bldmap.js'), 'utf8');
  check('거르기 지도: 기간 칩 맨 앞 최근 3개월(적으면 1년) · 1·3·5년 그대로 · 카드에 그 동 기간', /\[\{ id: '0', t: BC\.yrName\(0\) \}\]\)\.concat\(BC\.YEARS/.test(bm) && /S\.yr === 0 && !LAND\(\)\) return recentOf\(g\)\.deals/.test(bm) && /class="bm-per"/.test(bm));
}

/* ⑤-3 토지: 원자료(tx/land 줄) → landRecent · 지도 땅 말풍선(landAttach) */
{
  const T = (d, dong, jm, area, amt, sh) => ({ date: String(d), dong, sub: jm, area, amt, share: sh ? 1 : 0, direct: 0 });
  const rows = [T(20261220, '가동 1리', '대', 100, 10000), T(20261210, '가동', '대', 50, 6000, 1), T(20261101, '가동', '대', 100, 11000), T(20261001, '가동', '대', 100, 9000), T(20260930, '가동', '대', 100, 13000),
    T(20260601, '가동', '답', 1000, 5000), T(20260301, '가동', '답', 1000, 6000), T(20260101, '가동', '답', 1000, 7000), T(20250101, '가동', '답', 1000, 1), T(20261215, '나동', '임야', 3000, 3000)];
  const R = BC.landRecent(rows, { byJimok: true }), dae = R.rows.find(r => r.dong === '가동' && r.jimok === '대'), dap = R.rows.find(r => r.jimok === '답'), im = R.rows.find(r => r.jimok === '임야');
  check('landRecent: 끝 날 = 시·군·구 마지막 계약일 · 리는 읍·면·동으로 묶음', R.end === 20261220 && dae && dae.n === 5);
  check('landRecent: 대 3개월 5건(지분 거래도 산 몫 면적으로 넣음) → 최근 3개월 값', dae.label === '최근 3개월' && Math.abs(dae.v - 110 * BC.PY) < 1e-9, dae);
  check('landRecent: 답 3개월 0건 → 최근 1년 3건 값(1년 전 거래는 안 넣음)', dap && dap.label === '최근 1년' && dap.n === 3 && Math.abs(dap.v - 6 * BC.PY) < 1e-9, dap);
  check('landRecent: 1년 3건 미만이면 값 없음', im && im.v === null && im.label === '', im);
  const it = [{ kind: 'land', dong: '가동', n: 9, top: { j: '대', v: 1, n: 5 } }, { kind: 'land', dong: '나동', n: 1, top: { j: '임야', v: 1, n: 1 } }];
  MB.landAttach(it, rows);
  check('땅 말풍선: 원자료 받으면 값이 있는 지목 중 그 기간 거래가 많은 지목의 최근 값 · 기간 이름', MB.valueOf(it[0], 's').main === `5건 · 대 3.3㎡당 ${BC.shortWon(110 * BC.PY)}` && MB.valueOf(it[0], 's').per === '최근 3개월', MB.valueOf(it[0], 's'));
  check('땅 말풍선: 1년에도 값이 없으면 3년 건수만', MB.valueOf(it[1], 's').main === '1건' && MB.valueOf(it[1], 's').per === '최근 3년', MB.valueOf(it[1], 's'));
  check('지도 땅 카드: 최근 시세 줄(lrDraw — landRecent) · 3년 지목별은 흐름으로', /function lrDraw\(it\)/.test(map) && /BCX\.landRecent\(lt\.rows, \{ dong: it\.dong, byJimok: true \}\)/.test(map) && /'지목별 3년 가운데\(흐름\)'/.test(map));
}

/* ⑥ 화면 문구 */
check('동 카드: 시세 기간 이름·날짜, 3년은 건수만', /시세 최근 3개월\(적으면 1년\) · 거래 수 최근 3년 매매/.test(map) && /마지막 계약일\(\$\{esc\(dl\(it\.end\)\)\}\)부터 /.test(map) && /BC\.recent\(l, end, md, 'l'\)/.test(map));
check('건물 카드·목록: rp(기간 하나 규칙) 값 · 3년 값은 흐름 참고', /const cbV = st => st && st\.rp \? st\.rp\.um/.test(map) && /흐름 참고/.test(map));
check('목록 줄: 기간 이름(per)', /\$\{v\.per \|\| '최근 3년'\} \$\{vp\[0\]\}/.test(map));
check('말풍선 누르기: 글자가 같아도 새 항목으로(이어 붙인 뒤 예전 카드가 열리지 않게)', /p\.tap = v\.tap;/.test(map) && /const q = PINS\.get\(k\); if \(q && q\.tap\) q\.tap\(e\);/.test(map));
check('화면 문구에 AI·실시간 낱말 없음(새 문구)', !/최근 3개월\(적으면 1년\)[^`'\n]*(AI|실시간)/.test(map));

console.log(`상가·통건물 시세 기간 하나 규칙: ${pass}개 통과, ${fail}개 실패`);
if (fail) process.exit(1);
