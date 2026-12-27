/* 빌라·단독·상가 매매 기본 기간 = 지도와 같게(지도 #822 12/26: 최근 3개월 거래 5건부터 3개월, 아니면 1년) — area_trades
   가짜 자료(실제 지번·거래 아님): 표 줄 [기간, 'N건', ...] 만 흉내 */
let calls = [];
const mkG = (n3, months) => [{ cap: '시험구 시험동 · 빌라 기간별 거래 수·중간값', months: months || [1, 3, 6, 12], fold: 1,
  rows: (months || [1, 3, 6, 12]).map(m => [`최근 ${m}개월`, `${m === 3 ? n3 : m === 1 ? 1 : n3 + m}건`, '1억 원\n3건 기준']) }, { cap: '최근 5건', rows: [] }];
let N3 = 20;
globalThis.JDJ_AVIEW = { tradesFor: async (k, q) => { calls.push(Object.assign({ k }, q)); return mkG(N3, q.months ? [q.months].concat([1, 3, 6, 12].filter(m => m !== q.months)) : null); } };
const T = require('../assets/assistant-tools.js');
const TOOLS = T.TOOLS || T;
let pass = 0, fail = 0;
const check = (n, ok, info) => { if (ok) pass++; else { fail++; console.log('실패:', n, info === undefined ? '' : JSON.stringify(info).slice(0, 300)); } };
(async () => {
  const run = a => TOOLS.area_trades.run(a, {});
  calls = []; N3 = 20; let r = await run({ kind: 'villa', region: '시험구', dong: '시험동' });
  check('3개월 20건 → 3개월 맨 위로 다시 부름', calls.length === 2 && calls[1].months === 3 && /3개월/.test(r.value.period_rule || ''), { calls, v: r.value.period_rule });
  calls = []; N3 = 4; r = await run({ kind: 'villa', region: '시험구', dong: '시험동' });
  check('3개월 4건 → 1년 맨 위', calls.length === 2 && calls[1].months === 12 && /1년/.test(r.value.period_rule || ''), calls);
  calls = []; N3 = 5; r = await run({ kind: 'house', region: '시험구' });
  check('단독·다가구 3개월 5건 → 3개월', calls.length === 2 && calls[1].months === 3, calls);
  calls = []; N3 = 20; r = await run({ kind: 'villa', region: '시험구', months: 6 });
  check('고객이 말한 기간은 그대로', calls.length === 1 && calls[0].months === 6 && !r.value.period_rule, calls);
  calls = []; r = await run({ kind: 'apt', region: '시험구' });
  check('아파트도 같은 기간 규칙(기간 SSOT 12/27 — 3개월 5건 이상이면 3개월 맨 위)', calls.length === 2 && calls[1].months === 3 && /최근 3개월/.test(r.value.period_rule || ''), calls);
  calls = []; r = await run({ kind: 'villa', deal: 'rent', region: '시험구' });
  check('전월세도 같은 기간 규칙(4회차 d03·s042 — 글은 3개월인데 표 첫 칸 1개월)', calls.length === 2 && calls[1].months === 3, calls);
  console.log(`v2-villa-period: ${pass} 통과 · ${fail} 실패`); process.exit(fail ? 1 : 0);
})();
