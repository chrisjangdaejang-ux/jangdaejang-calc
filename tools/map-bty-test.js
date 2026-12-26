/* 지도 상가·건물 칩 셋(구분상가·통건물·공장·창고, calc #779)이 실제로 지도 거래를 거르는지 — 실행: node tools/map-bty-test.js </dev/null
   #779 뒤 운영 점검(12/26): 칩 세 개를 눌러도 같은 말풍선(구분·통건물 섞인 동 요약)이 보여 '통건물'을 골라도 구분상가 전용 3.3㎡당 값이 나오던 것 */
'use strict';
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'map', 'index.html'), 'utf8');
const BC = require('../assets/bldmap-core.js');
let pass = 0, fail = 0;
const check = (n, c, x) => { if (c) pass++; else { fail++; console.log('  실패:', n, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const fn = /const btyOk = (d => \{[\s\S]*?\});\n/.exec(src);
check('btyOk 함수가 있음', !!fn);
if (fn) {
  global.window = { JDJ_BMAPC: BC };
  const mk = bty => new Function('BTY', 'return ' + fn[1])(bty);
  const c = { k: 'c', flag: 0 }, g = { k: 'g', flag: 1 }, f = { k: 'g', flag: 4 }, fc = { k: 'c', flag: 4 };
  check('비우면 모두', [c, g, f].every(mk('')));
  check('c = 구분상가만(공장 자료 줄 빼고)', mk('c')(c) && !mk('c')(g) && !mk('c')(fc));
  check('g = 통건물만(공장 자료 줄 빼고)', mk('g')(g) && !mk('g')(c) && !mk('g')(f));
  check('f = 공장·창고 자료 줄만', mk('f')(f) && mk('f')(fc) && !mk('f')(g) && !mk('f')(c));
}
check('동 요약(bBuild)이 고른 종류 거래로 계산', /MB\.bldItems\(bdoc, g, deals, rows, gc\)/.test(src) && /deals = BTY && BC \? BC\.decode\(f\.doc\)\.filter\(btyOk\)/.test(src));
check('기간 끝은 시·군·구 전체 마지막 계약일', /toDay: String\(BC\.lastDay\(f\.doc\)/.test(src));
check('추정 위치 점도 같은 종류만', /estItems\(f\.doc, g\)\.filter\(it => btyOk\(it\.d\)\)/.test(src));
check('구분상가 건물 점은 전체·구분상가일 때만', /\(!BTY \|\| BTY === 'c'\) && MAP && MAP\.zoom\(\) >= 16\) for \(const g in CF\)/.test(src));
check('칩을 바꾸면 받은 구 파일 다시 계산', /if \(BTY !== bty0\) for \(const g in BF\) if \(BF\[g\] && BF\[g\]\.items\) bBuild\(g\)/.test(src));
check('주소 ?bty= 로 유지', /p\.set\('bty', BTY\)/.test(src) && /Q\.get\('bty'\)/.test(src));
check('아무것도 안 고르면 칩 셋 모두 켜짐(셋 다 보인다는 뜻)', /S\.kd === 'bld' && \(!BTY \|\| BTY === k\.bty\)/.test(src));
console.log(`map-bty: ${pass} 통과, ${fail} 실패`); process.exit(fail ? 1 : 0);
