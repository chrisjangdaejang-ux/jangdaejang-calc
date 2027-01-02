/* 단지 목록 받기(asst-rank.js unitsFor — 예산 검색·소규모 아파트가 씀): 점수 파일(sNN)이 아니라 시·군·구 시세 목록 전체 — 실행: node tools/asst-rank-full-units-test.js
   순위 계산은 거래 원자료에서 바로(assets/deal-rank.js — tools/rank-true-test.js·rank-national-test.js) */
'use strict';
const fs = require('fs'), path = require('path'), AR = require('../assets/asst-rank.js'), OS = path.join(__dirname, 'fixtures', 'owner-seq'), ix = JSON.parse(fs.readFileSync(path.join(OS, 'index.json'), 'utf8')), S02 = JSON.parse(fs.readFileSync(path.join(OS, 's02.json'), 'utf8')).units;
let ok = 0, bad = 0; const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 600) : ''); } };
(async () => {
  const g = '27260', byGu = {}; S02.forEach(u => { (byGu[u[0]] = byGu[u[0]] || []).push(u.slice(0, 9).concat([u[9] && typeof u[9] === 'object' ? 1 : 0])); }); const extra = byGu[g][0].slice(); extra[2] = '시세목록전용단지'; byGu[g].push(extra);
  const asked = [], L = { gu: async c => { asked.push(c); return byGu[c] || null; }, sido: async () => S02 }, rg = { kind: 'sgg', id: 's02', codes: [g] };
  let U = await AR.unitsFor(rg, ix, L); check('시세 목록에만 있는 단지도 · 그 구만 받음', U.src === 'price' && U.miss === 0 && U.units.some(u => u[2] === '시세목록전용단지') && asked.join() === g, asked);
  U = await AR.unitsFor({ kind: 'sido', id: 's02', name: '대구광역시' }, ix, { gu: async c => (c === '27110' ? null : byGu[c] || []), sido: async () => S02 }); check('못 받은 구 수를 알려 줌', U.src === 'price' && U.miss === 1, U.miss);
  U = await AR.unitsFor(rg, ix, { gu: async () => null, sido: async () => S02 }); check('구 파일을 모두 못 받으면 점수 파일이라고 표시', U.src === 'score');
  const sc = S02.map(u => { const v = u.slice(); v[9] = { hh: 18 }; return v; }); U = await AR.unitsFor(rg, ix, { gu: async c => byGu[c].map(u => u.slice(0, 9).concat([0])), sido: async () => sc }, { small: true }); check('small: 점수 파일 세대수를 같은 단지에 붙임', U.units.filter(u => u[9] && u[9].hh === 18).length === sc.filter(u => u[0] === g).length, U.units.length);
  const RE = require('../assets/asst-data-tools.js').AUX_RE; check('비서 화면 자료 창구: 시세 목록·연도별 색인(모든 종류)', RE.test('price/27260') && ['apt', 'offi', 'villa', 'house', 'comm', 'bldg', 'indu', 'land', 'rent', 'vrent', 'orent', 'hrent'].every(k => RE.test('tx/' + k + '/27260')) && !RE.test('tx/etc/27260'));
  console.log(`asst-rank-full-units(단지 목록 전체): ${ok} 통과 · ${bad} 실패`); if (bad) process.exitCode = 1;
})();
