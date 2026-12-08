/* 조건 검색 시험 자료(tools/fixtures/home-query.json) 만들기 — jangdaejang-data 공개 자료 실제 출력 일부(2026-12-08 판)를 줄여서.
   실행: node tools/home-query-fixture.js <받은 자료 폴더>  (폴더 안: price_11680.json price_11200.json villa_11680.json villa_11200.json offi_11680.json offi_11200.json
         s00.json fac_s00.json rent_11680.json rent_v_11680.json — 각각 data/price/11680.json 등을 받은 것)
   강남구는 압구정·청담·삼성동, 성동구는 성수동1·2가·옥수동만 · 거래 목록은 최근 8건까지(금액·날짜·면적·층 그대로) · 구조(방 개수) 자료는 넣지 않음(아직 없음) */
'use strict';
const fs = require('fs'), path = require('path');
const dir = process.argv[2]; if (!dir) { console.error('사용법: node tools/home-query-fixture.js <폴더>'); process.exit(1); }
const R = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const KEEP = { 11680: ['압구정동', '청담동', '삼성동'], 11200: ['성수동1가', '성수동2가', '옥수동'] };
const out = { note: 'jangdaejang-data 공개 자료 일부(2026-12-08 판) — tools/home-query-fixture.js', to: '202611', gu: {} };
const s00 = R('s00.json'), fac = R('fac_s00.json');
for (const gu of Object.keys(KEEP)) {
  const ds = KEEP[gu], P = R(`price_${gu}.json`), V = R(`villa_${gu}.json`), O = R(`offi_${gu}.json`);
  const g = {};
  g.price = { months: P.months.slice(-3), units: P.units.filter(u => u[0] === gu && ds.includes(u[1])).map(u => { const v = u.slice(0, 12); v[6] = []; v[7] = ''; v[10] = null; v[11] = (u[11] || []).slice(0, 8); return v; }) };
  g.villa = { b: V.b.filter(b => ds.includes(b.d)).map(b => ({ n: b.n, d: b.d, j: b.j, y: b.y, t: b.t, p: b.p, a: b.a, dt: b.dt, f: b.f, tr: (b.tr || []).slice(0, 6) })) };
  g.offi = { to: O.to, units: O.units.filter(u => ds.includes(u.d)).map(u => ({ d: u.d, j: u.j, n: u.n, by: u.by, a: u.a, t: (u.t || []).slice(0, 6), jl: (u.jl || []).slice(0, 4), wr: (u.wr || []).slice(0, 4) })) };
  g.meta = { units: s00.units.filter(u => u[0] === gu && ds.includes(u[1]) && u[9] && typeof u[9] === 'object').map(u => { const m = u[9]; return [u[0], u[1], u[2], u[3], u[4], u[5], null, '', u[8], { by: m.by || null, hh: m.hh || null, rz: m.rz === undefined ? null : m.rz, sc: m.sc ? [m.sc[0]] : null }]; }) };
  g.fac = { u: Object.fromEntries(Object.entries(fac.u).filter(([k]) => k.split('|')[0] === gu && ds.includes(k.split('|')[1])).map(([k, v]) => [k, { pk: v.pk, n: v.n, at: v.at }])) };
  if (gu === '11680') {
    const RA = R('rent_11680.json'), RV = R('rent_v_11680.json');
    const cut = u => [u[0], u[1], u[2], u[3], u[4], u[5], u[6], null, null, null, (u[10] || []).slice(0, 6)];
    g.rent = { to: RA.to, units: RA.units.filter(u => ds.includes(u[0])).map(cut) };
    g.rentV = { to: RV.to, units: RV.units.filter(u => ds.includes(u[0])).map(cut) };
  }
  out.gu[gu] = g;
}
const dst = path.join(__dirname, 'fixtures', 'home-query.json');
fs.writeFileSync(dst, JSON.stringify(out));
console.log('home-query.json', fs.statSync(dst).size, 'bytes', Object.keys(out.gu).map(g => `${g}: 아파트 ${out.gu[g].price.units.length}평형 · 빌라 ${out.gu[g].villa.b.length} · 오피스텔 ${out.gu[g].offi.units.length}`).join(' / '));
