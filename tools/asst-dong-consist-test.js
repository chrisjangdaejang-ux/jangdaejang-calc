/* 동 시세 첫 문장(asst-market saleSummary)과 거래 표(trade-list rowsOf·statsTable)가 같은 기간·같은 건수(12/26 연속 대화 '제주시 노형동 아파트 시세' 62건 vs 표 64건)
   + 끝 날 = 구 자료 마지막 계약일(동 마지막 계약일 아님) + 1년 전 같은 3개월 비교(statsTable yoy) */
const TL = require('../assets/trade-list.js'), M = require('../assets/asst-market.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } };
const U = (dong, name, jibun, tr) => ['99990', dong, name, 1, 0, 0, 0, 0, jibun, 0, 0, tr];
const F = { hist: { to: '202611' }, units: [U('가동', 'A', '1', [[20261120, 84, 3, 50000, 0], [20261010, 84, 5, 48000, 0], [20251020, 84, 5, 40000, 0], [20251101, 84, 5, 41000, 0], [20251115, 84, 5, 42000, 0]]),
  U('가동', 'B', '2', [[20260930, 59, 3, 30000, 0]]), U('나동', 'C', '3', [[20261224, 84, 3, 70000, 0]])] };
TL.setRecent('99990', { to: '20261224', u: { '가동|9|D': [[20261210, 60, 2, 35000, 0, 1]] } });
const S = M.saleSummary([F], '가동');
t(S && S.toD === 20261224, '끝 날 = 구 마지막 계약일(나동 12.24)', S && S.toD);
const rows = TL.rowsOf('apt', F).filter(r => r.dong === '가동' && r.date >= String(S.fromD) && r.date <= String(S.toD));
t(S.n === rows.length && S.n === 4, '첫 문장 건수 = 표 건수(목록에 없는 신고 중 계약 D 포함)', [S.n, rows.length]);
const st = TL.statsTable('apt', TL.rowsOf('apt', F).filter(r => r.dong === '가동'), { to: '20261224', gu: '테스트구', dong: '가동' });
t(st.yoy && st.yoy.ago.n === 3 && st.yoy.now.n === 4, '1년 전 같은 3개월 비교 값', st.yoy);
console.log(`asst-dong-consist: ${ok} ok, ${bad} fail`); if (bad) process.exit(1);
