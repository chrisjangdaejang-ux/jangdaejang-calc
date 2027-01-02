/* 시세 흐름 방향(오름·보합·내림) — 2027-01-02: 변동률의 가운데값을 가격용 함수로 구해 내린 단지·그대로인 단지가 모두 빠지고 늘 '오름'으로 답하던 것.
   node tools/asst-direction-test.js            가짜 자료
   node tools/asst-direction-test.js <자료폴더>  공개 자료(price/·rent/) 전국을 따로 짠 셈과 대조 */
const M = require('../assets/asst-market.js'), TL = require('../assets/trade-list.js'), fs = require('fs'), path = require('path');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } };
const near = (a, b) => a != null && Math.abs(a - b) < 1e-9;
const sale = rs => ({ units: rs.map((r, i) => ['99990', '가동', 'D' + i, '84', 84, 2, 0, 0, '' + i, 0, 0, [[20261120, 84, 3, Math.round(50000 * (1 + r)), 0], [20260810, 84, 3, 50000, 0]]]) });
const rent = rs => ({ units: rs.map((r, i) => ['가동', 'D' + i, '84', 0, 0, 0, 0, [], 0, 0, [[20261120, 84, 3, Math.round(30000 * (1 + r)), 0, 0, 24], [20260810, 84, 3, 30000, 0, 0, 24]], {}]) });
const C = [['모두 내림', [-.1, -.08, -.06, -.04, -.02], -.06], ['대부분 내림', [-.1, -.08, -.06, .1, .2], -.06], ['모두 그대로', [0, 0, 0, 0, 0], 0], ['모두 오름', [.02, .04, .06, .08, .1], .06], ['절반씩', [-.1, -.04, -.02, .02, .04, .1], 0], ['그대로가 가운데', [-.1, 0, 0, 0, .1], 0]];
for (const [n, rs, w] of C) { const a = M.saleSummary([sale(rs)], '가동'), b = M.rentSummary([rent(rs)], 'jeonse', '가동'); t(near(a.chg, w) && a.nCmp === rs.length, '매매 ' + n, [a.chg, w, a.nCmp]); t(near(b.chg, w) && b.nCmp === rs.length, '전세 ' + n, [b.chg, w, b.nCmp]); }
t(M.saleSummary([sale([-.1, -.1, -.1, -.1])], '가동').chg === null, '비교할 단지가 5곳이 안 되면 방향을 말하지 않음');
t(M.saleSummary([sale([-.1, -.1, .1, .1, .1])], '가동').med > 0, '가격 가운데값은 그대로');
/* 전국: 거래를 직접 모아 따로 셈(가운데값도 따로 짬) */
const dir = process.argv[2];
if (dir) {
  const mid = a => { a = a.slice().sort((x, y) => x - y); const n = a.length; return n ? (a[Math.floor((n - 1) / 2)] + a[Math.floor(n / 2)]) / 2 : null; };
  const own = (rows, fromD, toD) => { const pf = +TL.periodFrom(String(fromD), 3).replace(/\D/g, ''), G = {}; for (const r of rows) { const g = G[r.k] = G[r.k] || [[], []]; if (r.d >= fromD && r.d <= toD) g[0].push(r.p); else if (r.d >= pf && r.d < fromD) g[1].push(r.p); } const c = Object.values(G).filter(g => g[0].length && g[1].length).map(g => mid(g[0]) / mid(g[1]) - 1); return [c.length >= 5 ? mid(c) : null, c.length]; };
  const read = k => fs.readdirSync(path.join(dir, k)).filter(f => /^\d{5}\.json$/.test(f)).map(f => JSON.parse(fs.readFileSync(path.join(dir, k, f), 'utf8')));
  const cnt = {}; const see = (kind, S, w, nm) => { if (!S) return; const c = cnt[kind] = cnt[kind] || { 비교: 0, 오름: 0, 보합: 0, 내림: 0 }; t((S.chg == null) === (w[0] == null) && (S.chg == null || near(S.chg, w[0])) && S.nCmp === w[1], kind + ' ' + nm, [S.chg, w]); if (S.chg != null) { c.비교++; c[Math.abs(S.chg) < .005 ? '보합' : S.chg > 0 ? '오름' : '내림']++; } };
  for (const F of read('price')) { const U = F.units || [], dongs = [''].concat([...new Set(U.map(u => u[1]))]);
    for (const d of dongs) { const S = M.saleSummary([F], d); if (!S) continue; const R = []; for (const u of U) if (!d || u[1] === d) for (const r of TL.tradesWithRecent(u)) if (r && r[3] > 0 && r[1] > 0) R.push({ k: [u[1], u[2], u[3]].join('|'), d: +r[0], p: r[3] }); see(d ? '매매 동' : '매매 시군구', S, own(R, S.fromD, S.toD), (F.code || (U[0] || [])[0]) + ' ' + d); } }
  for (const F of read('rent')) { const U = F.units || [], dongs = [''].concat([...new Set(U.map(u => u[0]))]);
    for (const d of dongs) { const S = M.rentSummary([F], 'jeonse', d); if (!S) continue; const R = []; for (const u of U) if (!d || u[0] === d) for (const r of u[10] || []) if (r && r[3] > 0 && r[1] > 0 && !(r[4] > 0) && r[5] !== 1) R.push({ k: [u[0], u[1], u[2]].join('|'), d: +r[0], p: r[3] }); see(d ? '전세 동' : '전세 시군구', S, own(R, S.fromD, S.toD), d); } }
  console.log(JSON.stringify(cnt));
}
console.log(`asst-direction: ${ok} ok, ${bad} fail`); if (bad) process.exit(1);
