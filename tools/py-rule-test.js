/* 3.3㎡ 상수 규칙(메인 12/27) — node tools/py-rule-test.js
   ① 거래에서 3.3㎡당을 새로 계산하거나 ㎡↔평을 바꾸는 곳 = 400/121(3.305785)
   ② 엔진이 낸 평당가(3.3㎡당, 엔진 scripts 는 3.3058)를 금액으로 되돌리거나 그 값과 바로 맞대는 곳(청약 평형별 주변 비교 cy-plan 등) = 엔진과 같은 3.3058 — 왕복 계산이 원래 금액과 같게
   새 파일·새 계산을 넣을 때 이 목록에 더해 주세요. AI 파일(asst-*·assistant-*)은 AI 담당이 같은 규칙으로 맞춤 */
'use strict';
const fs = require('fs'), path = require('path'), A = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let ok = 0, bad = 0; const t = (c, m) => { if (c) ok++; else { bad++; console.log('실패', m); } };
const OLD = /3\.3058(?![0-9])/;
const NEW = ['assets/bldmap-core.js', 'assets/map-bld.js', 'assets/comm-bldg.js', 'assets/comm-core.js', 'assets/presale-core.js', 'assets/danji-report-core.js',
  'assets/unit-py.js', 'assets/tswitch-core.js', 'assets/villa-view.js', 'assets/kcost-view.js', 'assets/region-stats-core.js', 'assets/villa-core.js', 
  'assets/trade-list.js', 'assets/land-core.js', 'assets/prop-core.js', 'assets/site-facts.js', 'assets/zone-ord.js', 'assets/volume-core.js',
  /* AI 파일(AI 담당 12/27) — 거래 금액·면적으로 3.3㎡당을 새로 계산하는 곳 */ 'assets/asst-budget-search.js', 'assets/asst-market.js', 'assets/asst-tool-comm.js', 'assets/asst-tool-check.js', 'assets/asst-kind.js'];
for (const f of NEW) t(!OLD.test(A(f)), `① 새로 계산하는 파일에 3.3058 이 남음: ${f}`);
const REV = [['assets/mine-core.js', /const PY = 3\.3058;/], ['assets/rec-core.js', /const PY = 3\.3058;/], ['assets/cy-plan.js', /const PY = 3\.3058,/], ['assets/check-core.js', /var PY = 3\.3058;/], ['assets/leads-core.js', /m2 \/ 3\.3058/], ['assets/guide-core.js', /const PY_M2 = 3\.3058;/], ['assets/guide-core.js', /ppy \* area \/ 3\.3058 \/ 100/],
  ['map/index.html', /u\[6\] \|\| \[\]\)\.map\(v => v > 0 \? Math\.round\(v \* \(\+u\[4\] \|\| 0\) \/ 3\.3058\)/], ['assets/price-sheet.js', /÷ 3\.3058\(같은 면적이면/]];
for (const [f, rx] of REV) t(rx.test(A(f)), `② 엔진 평당가를 되돌리는 곳은 3.3058: ${f} ${rx}`);
const map = A('map/index.html');
t(/const PYK = 3\.305785/.test(map) && /d\.amt \/ d\.land \* 3\.305785/.test(map) && !/× 3\.3058(?![0-9])/.test(map), '① 지도 카드 거래 계산·설명 글자 = 3.305785');
console.log(`py-rule: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
