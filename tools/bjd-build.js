/* 법정동 사전(assets/bjd.json) 만들기 — 행정안전부 법정동코드(엔진 data/private/facility/bjd_names.json, 30일마다 갱신)에서 읍·면·동 단계만.
   실행: node tools/bjd-build.js <엔진 저장소>/data/private/facility/bjd_names.json
   결과: { src, at, sd: {'11': ['서울특별시', '서울', …별칭]}, g: {'11680': '강남구'}, d: {'11680': ['역삼동', …]} } — 리(里) 단계·지번은 넣지 않아요.
   쓰는 곳: assets/home-query.js(동·구 이름 해석 — '삼성동'을 '성동구'로 읽지 않기, engine #168) */
'use strict';
const fs = require('fs'), path = require('path');
const src = process.argv[2];
if (!src) { console.error('사용법: node tools/bjd-build.js <bjd_names.json>'); process.exit(1); }
const J = JSON.parse(fs.readFileSync(src, 'utf8')), C = J.codes || {};
const SD = { 11: ['서울특별시', '서울'], 12: ['전남광주통합특별시', '전남광주', '광주', '전남', '광주광역시', '전라남도'], 26: ['부산광역시', '부산'], 27: ['대구광역시', '대구'], 28: ['인천광역시', '인천'],
  30: ['대전광역시', '대전'], 31: ['울산광역시', '울산'], 36: ['세종특별자치시', '세종'], 41: ['경기도', '경기'], 43: ['충청북도', '충북'], 44: ['충청남도', '충남'], 47: ['경상북도', '경북'],
  48: ['경상남도', '경남'], 50: ['제주특별자치도', '제주'], 51: ['강원특별자치도', '강원'], 52: ['전북특별자치도', '전북'] };
const g = {}, d = {};
for (const code of Object.keys(C).sort()) {
  if (code.slice(8) !== '00' || code.slice(5) === '00000') continue;   // 읍·면·동 단계만(리·시군구 자체 줄 빼기)
  const full = String(C[code]).trim(), parts = full.split(' '), dong = parts.pop(), sgg = code.slice(0, 5);
  if (!dong) continue;
  if (!g[sgg]) g[sgg] = parts.join(' ') || (SD[code.slice(0, 2)] || [''])[0];
  (d[sgg] = d[sgg] || []).push(dong);
}
const out = { src: '행정안전부 법정동코드(읍·면·동 단계, 리·지번 제외)', at: J.at || '', sd: SD, g, d };
const dst = path.join(__dirname, '..', 'assets', 'bjd.json');
fs.writeFileSync(dst, JSON.stringify(out));
console.log('bjd.json', Object.keys(g).length, '시군구', Object.values(d).reduce((s, a) => s + a.length, 0), '읍면동', fs.statSync(dst).size, 'bytes');
