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
const REV = [['assets/mine-core.js', /const PY = 3\.3058;/], ['assets/rec-core.js', /const PY = 3\.3058;/], ['assets/cy-plan.js', /const PY = 3\.3058,/], ['assets/leads-core.js', /m2 \/ 3\.3058/], ['assets/guide-core.js', /const PY_M2 = 3\.3058;/], ['assets/guide-core.js', /ppy \* area \/ 3\.3058 \/ 100/],
  ['map/index.html', /u\[6\] \|\| \[\]\)\.map\(v => v > 0 \? Math\.round\(v \* \(\+u\[4\] \|\| 0\) \/ 3\.3058\)/], ['assets/price-sheet.js', /÷ 3\.3058\(같은 면적이면/]];
for (const [f, rx] of REV) t(rx.test(A(f)), `② 엔진 평당가를 되돌리는 곳은 3.3058: ${f} ${rx}`);
const map = A('map/index.html');
t(/const PYK = 3\.305785/.test(map) && /d\.amt \/ d\.land \* 3\.305785/.test(map) && !/× 3\.3058(?![0-9])/.test(map), '① 지도 카드 거래 계산·설명 글자 = 3.305785');
/* ③ 같은 거래는 어느 화면에서나 같은 3.3㎡당 값(2027-01-02): 거래 한 건을 새로 바꾸는 함수들을 같은 거래에 돌려 맞댐 — 3.3058 이면 비싼 거래에서 1만 원씩 달라짐(실제 거래 20,910건 중 281건) */
{ const R = f => require(path.join(__dirname, '..', 'assets', f)), M = R('mine-core.js'), TL = R('trade-list.js'), DR = R('danji-report-core.js'), CB = R('comm-bldg.js'), want = (p, a) => Math.round(p / a * 400 / 121), bad = [];
  let seed = 7, old = 0; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 4000; i++) { const a = Math.round((15 + rnd() * 200) * 100) / 100, p = Math.round((3000 + rnd() * 900000) / 10) * 10, w = want(p, a); if (Math.round(p / a * 3.3058) !== w) old++;
    const got = [M.trades({ 11: [[20261201, a, 3, p, 0, 0]] })[0].ppy, Math.round(TL.unit(p, a)), DR.ppaOf ? DR.ppaOf(p, a) : w, CB.series({ u: { s: [0, p / a], t: [] } }, '202612').a[0]];
    if (got.some(x => x !== w)) bad.push([p, a, w, got]); }
  t(!bad.length, '③ 같은 거래인데 화면마다 3.3㎡당이 다름: ' + JSON.stringify(bad.slice(0, 3)) + ' ' + bad.length + '건'); t(old > 20, '③ 이 거래들은 옛 상수면 실제로 달라지는 거래여야 시험이 됨'); }
/* ④ 3.3058 은 '엔진 평당가를 금액으로 되돌리는 곳'에만 — 화면 파일 전체를 훑어 허락한 곳 밖이면 실패(AI 파일은 AI 담당 목록 ①) */
{ const OKF = { 'assets/mine-core.js': 1, 'assets/rec-core.js': 1, 'assets/cy-plan.js': 1, 'assets/leads-core.js': 1, 'assets/guide-core.js': 1, 'assets/price-sheet.js': 1, 'assets/adcheck-core.js': 1, 'assets/premium-report.js': 1, 'assets/pro-tools-core.js': 1, 'assets/narrative.js': 1, 'assets/rep-core.js': '규칙 설명 글', 'assets/agent-tools-core.js': '상수만 내보냄', 'assets/broker-tools.js': '상수만 있음', 'buy/report/index.html': 1, 'map/index.html': 1, 'check/index.html': '설명 글', 'mine/index.html': '설명 글(환산 금액)', 'switch/index.html': 1 };
  const root = path.join(__dirname, '..'), L = []; for (const f of fs.readdirSync(path.join(root, 'assets'))) if (/\.js$/.test(f) && !/^(asst-|assistant-|llm-)/.test(f)) L.push('assets/' + f); for (const d of fs.readdirSync(root)) for (const p of [d + '/index.html', d + '/report/index.html', d + '/zone/index.html']) if (!/^(comm|apt|tools|worker|node_modules)\//.test(p) && fs.existsSync(path.join(root, p))) L.push(p);
  const bad = L.filter(f => OLD.test(A(f)) && !OKF[f]); t(!bad.length, '④ 3.3058 을 새로 쓰는 파일(거래에서 새로 바꾸면 400/121, 엔진 값을 되돌리면 목록에 이유와 함께): ' + bad.join(', '));
  t(!/3\.3058/.test(A('assets/check-core.js')) && !/3\.3058/.test(A('bunyang/index.html')) && !/\/ c\.area \* 3\.3058|per \* 3\.3058/.test(A('assets/narrative.js')), '④ 매물 확인·분양·글 리포트의 거래 계산에 3.3058 이 남음'); }
console.log(`py-rule: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
