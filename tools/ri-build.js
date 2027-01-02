/* 리 이름표 만들기: 행정안전부 법정동코드(bjd_names.json {at, codes:{10자리: 이름}}) → assets/ri.json {src, at, g:{시군구5:{읍·면:'귀덕 수원 …'(끝의 '리'는 뺌)}}}
   node tools/ri-build.js <bjd_names.json>   · 쓰는 곳: assets/trade-list.js riFind('하귀리' → 애월읍 하귀1리·하귀2리). bjd.json(읍·면·동)과 같은 원천 */
'use strict';
const fs = require('fs'), path = require('path'), J = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), g = {}; let n = 0;
for (const c of Object.keys(J.codes || {}).sort()) { if (c.slice(8) === '00') continue; const p = String(J.codes[c]).trim().split(' '), ri = p.pop().replace(/\(.*\)$/, ''), e = p.pop(), s = c.slice(0, 5); if (!/리$/.test(ri) || !/(읍|면)$/.test(e)) { console.error('리·읍면 모양이 아님', J.codes[c]); process.exit(1); }
  const L = (g[s] = g[s] || {})[e] = (g[s][e] || []); const k = ri.slice(0, -1); if (L.indexOf(k) < 0) L.push(k); n++; }
Object.values(g).forEach(x => Object.keys(x).forEach(e => { x[e] = x[e].join(' '); }));
fs.writeFileSync(path.join(__dirname, '..', 'assets', 'ri.json'), JSON.stringify({ src: '행정안전부 법정동코드(리 단계, 지번 제외)', at: J.at || '', g })); console.log('ri.json', Object.keys(g).length, '시군구', n, '리');
