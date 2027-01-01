/* 법정동 코드 → 이름표(assets/bjd-code.json) 만들기 — 행정안전부 법정동코드(엔진 data/private/facility/bjd_names.json, 읍·면·동·리 이름만. 지번 없음)
   실행: node tools/bjd-code-build.js <bjd_names.json>
   결과: { src, at, sd: {'11': '서울특별시'}, g: {'11680': '강남구'}, c: {'11680': '10300개포동|10400청담동|…'} } — c 는 시·군·구마다 '코드 뒤 5자리 + 이름'을 | 로 이음
   쓰는 곳: assets/allbld-core.js(전국 건물 자료는 법정동을 코드로만 적어 두어서, 주소를 보여 주고 '○○동 12-3'으로 찾을 때 이 표가 필요함) */
'use strict';
const fs = require('fs'), path = require('path');
function build(J) {
  const SD = JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/bjd.json'), 'utf8')).sd, C = J.codes || {}, sd = {}, g = {}, c = {};
  for (const k in SD) sd[k] = SD[k][0];
  for (const code of Object.keys(C).sort()) {
    if (!/^\d{10}$/.test(code) || code.slice(5) === '00000') continue;
    const p = String(C[code]).trim().split(/\s+/), n = code.slice(8) === '00' ? 1 : 2, dong = p.slice(-n).join(' '), sg = code.slice(0, 5);
    if (!dong || /\|/.test(dong)) continue;
    if (!g[sg]) g[sg] = p.slice(0, -n).join(' ') || sd[code.slice(0, 2)] || '';
    (c[sg] = c[sg] || []).push(code.slice(5) + dong);
  }
  for (const k in c) c[k] = c[k].join('|');
  return { src: '행정안전부 법정동코드(읍·면·동·리 이름)', at: J.at || '', sd, g, c };
}
module.exports = { build };
if (require.main === module) {
  if (!process.argv[2]) { console.error('사용법: node tools/bjd-code-build.js <bjd_names.json>'); process.exit(1); }
  const o = build(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))), dst = path.join(__dirname, '../assets/bjd-code.json');
  fs.writeFileSync(dst, JSON.stringify(o)); console.log('bjd-code.json', Object.keys(o.g).length, '시군구', Object.values(o.c).reduce((s, a) => s + a.split('|').length, 0), '곳', fs.statSync(dst).size, 'bytes');
}
