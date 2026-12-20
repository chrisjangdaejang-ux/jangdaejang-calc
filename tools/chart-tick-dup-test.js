/* 그래프 세로축 같은 글자 두 번 막기 + 전월세 빈 그래프 안내 (12/20 운영 점검: 수원 전월세 360px '1.5억' 두 번 · 전세 그래프 아래 '차트로 보여 드릴 계약이 없어요') — 실행: node tools/chart-tick-dup-test.js */
const fs = require('fs'), path = require('path');
global.window = global; global.JDJ_MINE = { ymLabel: x => x };
const P = require('../assets/price-sheet.js');
let pass = 0, fail = 0; const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, JSON.stringify(got)); } };
const eok = v => v >= 10000 ? (Math.round(v / 1000) / 10).toString().replace(/\.0$/, '') + '억' : Math.round(v).toLocaleString() + '만';
const labs = a => (P.plot({ months: a.map((_, i) => '2025-0' + (i + 1)), lines: [{ a, c: '#000' }], fmtY: eok, min: 1 }, 360).html.match(/text-anchor="end">([^<]*)/g) || []).map(x => x.replace(/^.*>/, '')).filter(x => /억|만/.test(x));
for (const a of [[14800, 15000, 15100, 15200], [14900, 15050], [20000, 30000, 45000], [150000, 152000], [3200, 3500, 3900]]) {
  const L = labs(a);
  check('눈금 글자 겹침 없음 ' + a.join(','), L.length >= 1 && new Set(L).size === L.length, L);
}
check('범위가 좁으면 정확한 단위(1억 4,800만 …)', labs([14800, 15000, 15100, 15200]).every(x => /^1억( [\d,]+만)?$/.test(x)), labs([14800, 15000, 15100, 15200]));
check('범위가 넓으면 화면이 준 글자 그대로(2억·3억·4억)', labs([20000, 30000, 45000]).join() === '2억,3억,4억', labs([20000, 30000, 45000]));
const J = fs.readFileSync(path.join(__dirname, '..', 'jeonse', 'index.html'), 'utf8');
check('전월세: 월세 그래프가 비면 월세 계약이 없다는 말(전세 그래프와 헷갈리지 않게)', /empty: '이 기간엔 월세 계약이 없어 월세 그래프는 비어 있어요\. 위 그래프는 전세 계약이에요\.'/.test(J) && /empty: o\.empty \|\| /.test(J));
console.log(`chart-tick-dup: ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
