/* 월별 거래 건수 시험(대표 2027-01-02 '월 74건을 넘으면 누락', #1036): node tools/count-true-test.js
   자료(선택): JDJ_DATA=<공개 data 폴더> 를 주면 전국 시세 파일 전체에서 화면 계산 함수의 건수 = 개별 거래 목록인지 모두 견줌 — 폴더가 비면 통과로 세지 않고 실패 */
const fs = require('fs'), path = require('path'), A = path.join(__dirname, '..');
const M = require('../assets/mine-core.js'), REC = require('../assets/rec-core.js'), DR = require('../assets/danji-report-core.js'), AD = require('../assets/adcheck-core.js'), K = require('../assets/ask-core.js');
let ok = 0, bad = 0; const eq = (n, g, w) => { if (JSON.stringify(g) === JSON.stringify(w)) ok++; else { bad++; console.log('실패', n, JSON.stringify(g).slice(0, 300), '≠', JSON.stringify(w).slice(0, 300)); } };
const MS = Array.from({ length: 36 }, (_, i) => String(202401 + Math.floor(i / 12) * 100 + i % 12)), Z = () => Array(36).fill(0);
const enc = c => c.map(n => String.fromCharCode(48 + n)).join(''), old = c => enc(c.map(n => Math.min(n, 74)));
const unit = (c, s, list = true) => { const t = []; c.forEach((n, i) => { for (let k = 0; k < n; k++) t.push([+MS[i] * 100 + 1, 85, 5, 47550, 1, 0]); }); const u = ['50110', '동', '단지', '84㎡대', 85, t.length, c.map(n => n ? 1849 : 0), s, '1', 1, c.filter(n => n).map(() => 1849)]; if (list) u.push(t.reverse(), { f: '202401' }); return u; };
const a = Z(); a[35] = 357; a[30] = 3; a[20] = 10; const b = Z(); b[35] = 2; b[33] = 120; b[20] = 300;
for (const [n, c] of [['한 달만 넘침', a], ['두 달이 넘침', b]]) { eq(n + ' · 예전 파일', M.counts(unit(c, old(c))), c); eq(n + ' · 새 파일', M.counts(unit(c, enc(c))), c); }
eq('목록 없는 점수 행도 되살림', M.counts(unit(a, old(a), false)), a); const s74 = Z(); s74[10] = 74; s74[35] = 1; eq('정말 74건이면 그대로', M.counts(unit(s74, enc(s74))), s74);
eq('예전 부르는 방법(글자)도 그대로', M.counts('012'), [0, 1, 2]); eq('빈 값', [M.counts(null), M.counts('')], [[], []]);
for (const [k, u] of [['예전', unit(a, old(a))], ['새', unit(a, enc(a))]]) {
  eq(k + ' · 시세 요약 1년·3개월', [M.bandSummary(u, MS).cnt12, M.bandSummary(u, MS).recent3], [360, 357]); eq(k + ' · 거래량', M.volume(u).last12, 360); eq(k + ' · 그래프 막대', M.trend(u, null, MS, 12).cnt[11], 357);
  const d = M.monthDeals(u, MS)[0]; eq(k + ' · 마지막 달은 실제 금액', [d.n, d.price, d.real], [357, 47550, true]); eq(k + ' · 추천 정렬 거래 수', REC.cnt12(u), 360); eq(k + ' · 회전율', K.turnover([u], 720).n, 360);
  eq(k + ' · 질문 그래프 건수', K.chartData('cnt', { u, months: MS }).line.get('202612'), 357);
  const np = AD.nearPrice([u, { ...u, 2: '나' }, { ...u, 2: '다' }].map(x => Array.isArray(x) ? x : Object.assign([], x, { 2: x[2] })), { area: 85, dataTo: '202612' }); eq(k + ' · 광고 확인 주변 거래 수', (np.all || np).n, 1080);
}
/* 상가·건물·공장·빌라 거래량: 지분 거래·목록 상한 때문에 모자라던 것(1/2 전국 대조: 상가 3년 112,874건 가운데 18,018건이 빠짐) */
const VC = require('../assets/volume-core.js'), q36 = Array(36).fill(0).map((_, i) => i), base = { to: '202612', hm: '202401', v: '2027-01-02' };
if (VC.serX) {
  eq('상가: 새 칸은 모든 거래', VC.serX('shop', { ...base, n: { c: [0, ...Array(36).fill(1)] }, na: { c: [0, ...Array(36).fill(3)] } }, {}, false).arr, Array(36).fill(3));
  eq('상가: 예전 파일이 섞이면 모두 예전 칸', VC.serX('shop', { ...base, n: { c: [0, ...Array(36).fill(1)] }, na: { c: [0, ...Array(36).fill(3)] } }, {}, true).arr, Array(36).fill(1));
  eq('공장: 월별 칸이 있으면 목록이 잘려도 온전', VC.serX('factory', { ...base, ind: { n: { c: [5, 630] }, m: { c: q36 }, tr: { c: [[20261201]] } } }, {}).arr, q36);
  VC.setToday('202701'); const long = Array.from({ length: 130 }, () => [20261105, 50, 1, 1, 0]); const v = VC.serX('villa', { to: '202701', recentFrom: '202402', ta: { a: long, b: [[20240305, 50, 1, 1, 0]] } }, {}); eq('빌라: 최근 3년은 잘리지 않은 것으로', [v.arr[0], v.arr[2], v.arr[34]], [null, 1, 130]);
} else eq('volume-core serX 를 시험할 수 있음', false, true);
/* 건수 글자를 직접 읽는 곳이 다시 생기지 않게: '− 48' 은 mine-core 하나와, 거래가 있는지 없는지만 보는 곳(값을 보여 주지 않음)만 */
const may = { 'assets/mine-core.js': 1, 'assets/rec-core.js': 1, 'buy/report/index.html': 1 }, hit = {}, str = {};
(function walk(d) { for (const f of fs.readdirSync(path.join(A, d), { withFileTypes: true })) { const p = d ? d + '/' + f.name : f.name;
  if (f.isDirectory()) { if (!/^(\.git|node_modules|tools|sitemaps|dongne|apt|assets\/vendor)$/.test(p)) walk(p); continue; } if (!/\.(js|html)$/.test(p)) continue;
  const t = fs.readFileSync(path.join(A, p), 'utf8'), n = (t.match(/charCodeAt\(\w*\)\s*-\s*48/g) || []).length, m = (t.match(/counts\((?:\w+ && )?[\w.]+\[7\]\)/g) || []).length; if (n) hit[p] = n; if (m) str[p] = m; } })('');
eq('건수 글자를 직접 읽는 곳', hit, may); delete str['assets/asst-rank.js']; /* 2번 갈래(claude/rank-true)가 고침 — #632 */ eq('행 대신 글자만 넘기는 곳', str, {});
if (process.env.JDJ_DATA) { const P = path.join(process.env.JDJ_DATA, 'price'), fs2 = fs.existsSync(P) ? fs.readdirSync(P).filter(f => /^\d{5}\.json$/.test(f)) : []; let n = 0, r = 0, cell = 0, diff = 0, z = 0;
  for (const f of fs2) { const d = JSON.parse(fs.readFileSync(path.join(P, f), 'utf8')), ix = new Map(d.months.map((m, i) => [String(m), i]));
    for (const u of d.units) { const w = Array(d.months.length).fill(0); for (const t of u[11]) w[ix.get(String(Math.floor(t[0] / 100)))]++; const c = M.counts(u); r++; n += u[11].length; cell += c.length; if (/z/.test(u[7])) z++; if (JSON.stringify(c) !== JSON.stringify(w) || M.bandSummary(u, d.months).cnt12 !== w.slice(-12).reduce((x, y) => x + y, 0)) diff++; } }
  console.log(`[전국 대조] 시·군·구 ${fs2.length} · 단지·평형 ${r.toLocaleString()} · 거래 ${n.toLocaleString()}건 · 달 칸 ${cell.toLocaleString()} · 74가 적힌 줄 ${z} · 다른 줄 ${diff}`); eq('전국 시세 파일: 화면 함수의 건수 = 목록', [fs2.length >= 250, n > 1e6, diff], [true, true, 0]); }
else console.log('[전국 대조] 자료를 주지 않아 하지 않음(JDJ_DATA)');
console.log(`${ok}/${ok + bad} 통과`); process.exit(bad ? 1 : 0);
