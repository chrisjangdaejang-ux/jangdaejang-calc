/* 재건축 아파트 단지 비교(redev_pick kind rb) 시험 자료 만들기 — 공개 자료(jangdaejang-data 2026-12-28) 일부만 잘라 tools/fixtures/redev-apt/ 로.
   쓰는 법: node tools/redev-apt-fixture-build.js <받은 자료 폴더>
   폴더: redev_zone_index.json(data/redev/zone/index.json) · zones.json(data/redev/zones.json) · det/<구역 id>.json(data/redev/zone/<id>.json) · p<구 코드>.json(data/price/<구>.json) */
'use strict';
const fs = require('fs'), path = require('path');
const SRC = process.argv[2], OUT = path.join(__dirname, 'fixtures', 'redev-apt');
const P = require('../assets/asst-redev-pick.js');
const GU = { '11350': '노원구', '11680': '강남구', '11710': '송파구', '11470': '양천구', '26350': '해운대구', '27260': '수성구' };
const SIDO = { '26350': '부산', '27260': '대구' };
const J = JSON.parse(fs.readFileSync(path.join(SRC, 'redev_zone_index.json'), 'utf8'));
const inGu = (z, c) => z.g === c || (!z.g && z.gn === GU[c] && SIDO[c] && String(z.sido).indexOf(SIDO[c]) === 0);
const zs = J.z.filter(z => Object.keys(GU).some(c => inGu(z, c)) && /^(rb|dd|rd)$/.test(z.t));
const det = {}, units = {};
for (const z of zs) { try { const d = JSON.parse(fs.readFileSync(path.join(SRC, 'det', z.id + '.json'), 'utf8')); det[z.id] = { id: d.id, n: d.n, t: d.t, st: d.st, addr: d.addr, biz: d.biz, gosi: (d.gosi || []).slice(0, 1).map(g => ({ d: g.d, kn: g.kn })) }; } catch (e) { /* 상세 없는 구역 */ } }
const Z = JSON.parse(fs.readFileSync(path.join(SRC, 'zones.json'), 'utf8'));
const zonesKeep = Z.z.filter(z => z.g === '11350' && z.t === 'rb').map(z => { const o = Object.assign({}, z); delete o.poly; delete o.mv; return o; });
for (const c of Object.keys(GU)) {
  const U = JSON.parse(fs.readFileSync(path.join(SRC, 'p' + c + '.json'), 'utf8')).units, keep = new Set();
  zs.filter(z => z.t === 'rb' && inGu(z, c)).forEach(z => { const d = det[z.id]; P.aptMatch(U, c, P.dongOfAddr(d && d.addr && d.addr.v), z.n).forEach(u => keep.add(u)); });
  if (c === '11350') { const nbs = new Set(zonesKeep.reduce((o, z) => o.concat((z.nb || []).map(n => n.n)), []));   // 이어 묻기(분담금) 비교 신축
    U.forEach(u => { if (nbs.has(u[2]) || (u[3] === '84㎡대' && (+u[5] || 0) >= 3 && u[12] && +String(u[12].f || '').slice(0, 4) >= 2015)) keep.add(u); }); }
  units[c] = U.filter(u => keep.has(u)).map(u => { const v = u.slice(); if (Array.isArray(v[11])) v[11] = v[11].slice(0, 60); if (v.length > 13) v.length = 13; return v; });
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'zone-index.json'), JSON.stringify({ v: J.v, types: J.types, stages: J.stages, z: zs.map(z => ({ id: z.id, n: z.n, sido: z.sido, g: z.g, gn: z.gn, t: z.t, lv: z.lv, sn: z.sn, gosi: z.gosi })) }));
fs.writeFileSync(path.join(OUT, 'zone-detail.json'), JSON.stringify(det));
fs.writeFileSync(path.join(OUT, 'zones-nowon.json'), JSON.stringify({ v: Z.v, asof: Z.asof, types: Z.types, stages: Z.stages, speed: Z.speed, z: zonesKeep }));
fs.writeFileSync(path.join(OUT, 'units.json'), JSON.stringify(units));
console.log('구역', zs.length, '상세', Object.keys(det).length, '단지 행', Object.keys(units).map(c => c + ':' + units[c].length).join(' '));
