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
/* ChatGPT #1071 반례: 근거가 없거나 서로 어긋나면 정확한 수처럼 내지 않음 */
const mini = (u7, n, by) => { const u = ['1', '동', '단지', '84㎡대', 85, n, [1849, 1849, 1849], enc(u7), '1', 1, [1849, 1849, 1849]]; if (by) { const t = []; by.forEach((k, i) => { for (let j = 0; j < k; j++) t.push([20261001 + i * 100, 85, 1, 1, 0]); }); u.push(t); } return u; };
const st = u => { const c = M.counts(u); return c.unsure ? '확인 안 됨' : [...c]; };
eq('모두 잘리고 목록 없음', st(mini([74, 74, 74], 517)), '확인 안 됨'); eq('모두 잘리고 온전한 목록', st(mini([74, 74, 74], 517, [80, 80, 357])), [80, 80, 357]); eq('잘리지 않은 달이 목록과 다름', st(mini([74, 2, 1], 100, [74, 25, 1])), '확인 안 됨');
eq('잘린 달 없이 합이 다름', st(mini([10, 2, 1], 100)), '확인 안 됨'); eq('목록이 거래 수보다 적음', st(mini([74, 1, 1], 120, [74, 1, 1])), '확인 안 됨'); eq('월별 합이 거래 수보다 큼', st(mini([74, 2, 1], 50)), '확인 안 됨'); eq('정말 0건', st(mini([0, 0, 0], 0)), [0, 0, 0]); eq('새 파일', st(mini([80, 80, 357], 517, [80, 80, 357])), [80, 80, 357]);
eq('합은 같아도 달이 목록과 다름', [st(mini([10, 2, 1], 13, [2, 10, 1])), st(mini([74, 1, 0], 75, [1, 74, 0])), st(mini([5, 2, 1], 8, [1, 2, 1])), st(mini([], 13, [10, 2, 1]))], Array(4).fill('확인 안 됨'));
{ const c = Z(); c[24] = 74; c[35] = 1; const u = unit(c, enc(c)); u[5] = 100; u[11] = [...Array(99).fill([20251205, 85, 1, 1, 0]), [20261105, 85, 1, 1, 0]]; eq('실제 달로 맞추면 어긋난 목록', [!!M.counts(u, MS).unsure, M.bandSummary(u, MS).cnt12], [true, null]); }
for (const [n, u, a] of [['확인된', mini([0, 1, 2], 3, [0, 1, 2]), ['3건', '최근 1년 거래는 3건이에요.']], ['확인 안 된', mini([10, 2, 1], 100), ['확인 안 됨', '최근 1년 거래 건수는 확인되지 않았어요.']], ['0건', mini([0, 0, 0], 0, [0, 0, 0]), ['0건', '최근 1년 거래는 0건이에요.']]]) { const v = K.voiceFacts('가상단지', u, ['202610', '202611', '202612'], M); eq('음성 답 · ' + n + ' 거래', v && [v.nums.find(x => x.k === '최근 1년 거래').v, v.say[v.say.length - 1]], a); }
{ const u = mini([10, 2, 1], 100), m3 = ['202610', '202611', '202612'], b = M.bandSummary(u, m3); eq('확인 안 된 건수는 화면까지 상태가 감', [b.cnt12, b.recent3, M.volume(u).last12, M.trend(u, null, m3, 12).cnt, REC.cnt12(u), K.turnover([u], 10), K.chartData('cnt', { u, months: m3 }).line.size, M.cntTxt(null), M.cntTxt(1234)], [null, null, null, [], null, null, 0, '확인 안 됨', '1,234건']); }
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
  const Z36 = Array(36).fill(0), fx = o => VC.serX('factory', { ...base, ...o }, {}), at = (i, n) => Z36.map((v, k) => k === i ? n : v), dy = (ym, n) => Array(n).fill([+(ym + '05'), '동']);
  const T2 = { im: { c: at(34, 2), g: at(0, 1) }, ind: { n: { c: [2, 2], g: [0, 1] }, tr: { c: dy('202611', 2), g: dy('202401', 1) } } }; eq('공장: 모두 맞으면 월별 건수', fx(T2).arr, Z36.map((v, k) => k === 34 ? 2 : k === 0 ? 1 : 0));
  eq('공장: 목록이 잘려도(150줄) 뒤쪽 달이 맞으면 온전', fx({ im: { c: at(5, 100).map((v, k) => k === 30 ? 200 : v), g: Z36 }, ind: { n: { c: [200, 300] }, tr: { c: dy('202607', 150) } } }).arr[30], 200);
  eq('공장: 어긋난 자료는 모두 모름(ChatGPT #1071)', [{ ind: {} }, { im: { c: Z36, g: at(34, null) } }, { ind: { n: { g: [1, 11] } } }, { im: { c: Z36.slice(1), g: Z36 } }, { im: { c: Z36 } }, { im: { c: Z36.map(() => '0'), g: Z36 } }, { im: { c: at(33, 2), g: Z36 }, ind: { n: { c: [2, 2] }, tr: { c: dy('202611', 2) } } },
    { im: { c: at(34, 3), g: Z36 }, ind: { n: { c: [0, 3] }, tr: { c: dy('202611', 3) } } }, { im: { c: Z36, g: Z36 }, ind: { n: { g: [2, null] } } }, { im: { c: Z36, g: Z36 }, ind: { n: { c: [0, 0] }, tr: { c: dy('202611', 1) } } }, { ind: { n: { c: [1, 1] }, tr: { c: [[20261301]] } } }, { ind: { n: { c: [1, 1] }, tr: { c: [['날짜']] } } }, { ind: { n: { c: [0, 1] }, tr: { c: dy('202611', 1) } } }, { to: '202613', im: { c: Z36, g: Z36 } }].map(fx), Array(14).fill(null));
  eq('공장: 정말 0건이면 0', fx({ im: { c: Z36, g: Z36 } }).arr, Z36); eq('공장: 맞는 예전 파일은 그대로', fx({ ind: { n: { c: [1, 1] }, tr: { c: dy('202611', 1) } } }).arr[34], 1);
  VC.setToday('202701'); const long = Array.from({ length: 130 }, () => [20261105, 50, 1, 1, 0]); const v = VC.serX('villa', { to: '202701', recentFrom: '202402', ta: { a: long, b: [[20240305, 50, 1, 1, 0]] } }, {}); eq('빌라: 최근 3년은 잘리지 않은 것으로', [v.arr[0], v.arr[2], v.arr[34]], [null, 1, 130]);
} else eq('volume-core serX 를 시험할 수 있음', false, true);
/* 1/2 두 번째 반례(#1071): 거래 수·날짜·달 목록 자체가 잘못된 경우, 달 목록을 넘기지 않아 생기던 회전율, 잘린 공장 목록 */
{ const m3 = ['202610', '202611', '202612'], w = (n, f, ms) => { const u = mini([0, 1, 2], 3, [0, 1, 2]); f(u); const c = M.counts(u, ms || m3); eq('모름: ' + n, [!!c.unsure, M.cntSum(c, 12)], [true, null]); };
  eq('모두 맞으면 확인됨', [...M.counts(mini([0, 1, 2], 3, [0, 1, 2]), m3)], [0, 1, 2]);
  w('거래 수 0·글자 빔·목록 1건', u => { u[5] = 0; u[7] = ''; u[11] = [[20261101, 85, 1, 1, 0]]; }); for (const t of [null, undefined, '3', 1.5, -1]) w('거래 수 ' + t, u => { u[5] = t; });
  w('거래 수 빈칸·글자 0', u => { u[5] = null; u[7] = '000'; u[11] = []; }); w('글자가 숫자 범위 밖', u => { u[7] = '!12'; }); w('겹친 달', () => 0, ['202610', '202612', '202612']); w('빠진 달', () => 0, ['202609', '202611', '202612']); w('없는 달', () => 0, ['202611', '202612', '202613']);
  w('없는 날짜', u => { u[11][0] = [20261301, 85, 1, 1, 0]; }); w('2월 30일', u => { u[11][0] = [20260230, 85, 1, 1, 0]; }); w('빈 거래 줄', u => { u[11][0] = null; });
  const c = Z(); c[34] = 74; const u = unit(c, enc(c)); u[5] = 234; u[11] = Array(234).fill([20261205, 85, 1, 1, 0]); eq('회전율도 실제 달로', [K.turnover([u], 100, MS), K.turnover([unit(a, old(a))], 720, MS).n], [null, 360]); eq('거래 표의 모르는 건수는 null', M.monthDeals(mini([10, 2, 1], 100), m3)[0].n, null);
  const tr = [...Array(1).fill([20261105, '동']), ...Array(149).fill([20250105, '동'])], fy = ind => VC.serX('factory', { to: '202612', ind }, {});
  eq('공장: 잘린 목록이 1년 앞까지 닿는데 최근 1년 수와 다름', fy({ n: { c: [2, 151] }, tr: { c: tr } }), null); eq('공장: 같은 모양에서 맞으면 그대로', fy({ n: { c: [1, 151] }, tr: { c: tr } }).arr[34], 1); eq('공장: 목록이 목록이 아님', fy({ n: { c: [0, 0] }, tr: { c: {} } }), null); }
eq('달 목록이 있는 화면은 모두 넘김', ['ask/index.html', 'agent/listing/index.html', 'map/index.html', 'bunyang/index.html', 'assets/danji-report-core.js', 'assets/asst-budget-search.js', 'assets/asst-trend.js', 'assets/guide-budget.js'].filter(p => /(?:\.|[^.\w])counts\([\w.]+\)|turnover\([\w]+, [\w.]+\)/.test(fs.readFileSync(path.join(A, p), 'utf8'))), []);
eq('시세 파일의 달 목록이 화면까지 감', /price: true, hist: j\.hist \|\| null, months: /.test(fs.readFileSync(path.join(A, 'assets/price-sheet.js'), 'utf8')), true);
/* 건수 글자를 직접 읽는 곳이 다시 생기지 않게: '− 48' 은 mine-core 하나와, 거래가 있는지 없는지만 보는 곳(값을 보여 주지 않음)만 */
const may = { 'assets/mine-core.js': 1, 'assets/rec-core.js': 1, 'buy/report/index.html': 1 }, hit = {}, str = {};
(function walk(d) { for (const f of fs.readdirSync(path.join(A, d), { withFileTypes: true })) { const p = d ? d + '/' + f.name : f.name;
  if (f.isDirectory()) { if (!/^(\.git|node_modules|tools|sitemaps|dongne|apt|assets\/vendor)$/.test(p)) walk(p); continue; } if (!/\.(js|html)$/.test(p)) continue;
  const t = fs.readFileSync(path.join(A, p), 'utf8'), n = (t.match(/charCodeAt\(\w*\)\s*-\s*48|Math\.min\((?:[^()]*\b7[48]|7[48]\b[^()]*)\)/g) || []).length, m = (t.match(/counts\((?:\w+ && )?[\w.]+\[7\]\)/g) || []).length; if (n) hit[p] = n; if (m) str[p] = m; } })('');
eq('건수 글자를 직접 읽는 곳', hit, may); delete str['assets/asst-rank.js']; /* 2번 갈래(claude/rank-true)가 고침 — #632 */ eq('행 대신 글자만 넘기는 곳', str, {});
/* 자료: JDJ_DATA=<폴더> 또는 JDJ_DATA=git:<저장소 폴더>@<가지>:data (풀지 않고 하나씩 읽고 버림) */
if (process.env.JDJ_DATA) { const D = process.env.JDJ_DATA, g = /^git:(.+)@([^:]+):(.+)$/.exec(D), git = a => require('child_process').execFileSync('git', ['-C', g[1], ...a], { maxBuffer: 1 << 28 }).toString();
  const ls = d => g ? git(['ls-tree', '--name-only', g[2], g[3] + '/' + d]).split('\n').filter(Boolean).map(x => x.split('/').pop()) : fs.existsSync(path.join(D, d)) ? fs.readdirSync(path.join(D, d)) : [], rd = p => JSON.parse(g ? git(['show', `${g[2]}:${g[3]}/${p}`]) : fs.readFileSync(path.join(D, p), 'utf8'));
  let n = 0, r = 0, cell = 0, diff = 0, z = 0, un = 0, ar = 0, ua = 0, sr = 0, us = 0; const fs2 = ls('price/').filter(f => /^\d{5}\.json$/.test(f));
  for (const f of fs2) { const d = rd('price/' + f), ix = new Map(d.months.map((m, i) => [String(m), i]));
    for (const u of d.units) { const w = Array(d.months.length).fill(0); for (const t of u[11]) w[ix.get(String(Math.floor(t[0] / 100)))]++; const c = M.counts(u, d.months); r++; n += u[11].length; cell += c.length; if (/z/.test(u[7])) z++; if (c.unsure) un++; if (JSON.stringify([...c]) !== JSON.stringify(w) || M.bandSummary(u, d.months).cnt12 !== w.slice(-12).reduce((x, y) => x + y, 0)) diff++;
      for (const t of M.areaTypes(u)) { ar++; if (M.counts(M.areaUnit(u, t.a, d.months), d.months).unsure) ua++; } } }
  for (const f of ls('').filter(f => /^s\d\d\.json$/.test(f))) for (const u of rd(f).units) { sr++; if (M.counts(u.slice(0, 9)).unsure) us++; }
  console.log(`[전국 대조] 시·군·구 ${fs2.length} · 단지·평형 ${r.toLocaleString()} · 거래 ${n.toLocaleString()}건 · 달 칸 ${cell.toLocaleString()} · 74가 적힌 줄 ${z} · 다른 줄 ${diff} · 확인 안 됨 ${un} · 전용면적별 ${ar.toLocaleString()}(확인 안 됨 ${ua}) · 점수 목록 ${sr.toLocaleString()}줄(확인 안 됨 ${us})`); eq('전국 시세 파일: 화면 함수의 건수 = 목록, 확인 안 된 줄 없음', [fs2.length >= 250, n > 1e6, diff, un, ua, sr > 2e4, us], [true, true, 0, 0, 0, true, 0]); }
else console.log('[전국 대조] 자료를 주지 않아 하지 않음(JDJ_DATA)');
console.log(`${ok}/${ok + bad} 통과`); process.exit(bad ? 1 : 0);
