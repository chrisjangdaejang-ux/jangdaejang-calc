/* '신고 끝난 달(완결월)' 공용 규칙 시험 — 실행: node tools/period-core-test.js
   engine #381: 지도(2,404 잠정 포함) ≠ 통계(2,511 완결) → 같은 정의. 원룸·투룸 '최근 12개월'도 같은 규칙(2026-12-20).
   ① assets/period-core.js 계산 ② 지도(region-core vol)·통계(volume-core closedOf)·원룸(oneroom-core closedTo)이 모두 이 함수를 씀(못 실은 화면의 대비 값도 같음)
   ③ 원룸 시세 계산이 신고 중인 끝 달 계약을 세지 않음 ④ 화면이 period-core 를 먼저 실음 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let ok = 0, bad = 0;
const check = (n, c, got) => { if (c) { ok++; console.log('ok   ' + n); } else { bad++; console.log('FAIL ' + n + (got !== undefined ? '\n     got ' + JSON.stringify(got) : '')); } };
const P = require('../assets/period-core.js'), R = require('../assets/region-core.js'), V = require('../assets/volume-core.js'), O = require('../assets/oneroom-core.js');

check('① 끝 달 2026.11 → 완결월 2026.10', P.closedMonth('202611') === '202610');
check('① 해 넘김 2027.01 → 2026.12', P.closedMonth('202701') === '202612');
check('① 이상한 값은 빈 값', P.closedMonth('2026-11') === '' && P.closedMonth('') === '');
check('① 최근 12개월 = 2025.11~2026.10 (2026.11 신고 중)', JSON.stringify(P.lastN('202611', 12)) === JSON.stringify({ from: '202511', to: '202610', pending: '202611' }), P.lastN('202611', 12));
check('① 신고 중 판정', P.isPending('202611', '202611') && !P.isPending('202610', '202611'));

check('② 통계·비서 거래량(volume-core)이 같은 완결월', V.closedOf('202611') === P.closedMonth('202611') && V.closedOf('202701') === P.closedMonth('202701'));
check('② 원룸·투룸(oneroom-core)이 같은 완결월', O.closedTo('202611') === P.closedMonth('202611') && O.closedTo('202701') === P.closedMonth('202701'));
const c = Array(24).fill(5).concat(Array(12).fill(10), [999]);   // 끝 칸 = 신고 중
check('② 지도 거래량(region-core vol): 끝 칸(신고 중) 999건은 세지 않음 = 완결월까지 12개월', JSON.stringify(R.vol(c)) === JSON.stringify({ y1: 120, y0: 60, pct: 100 }), R.vol(c));
for (const [f, re] of [['assets/region-core.js', /require\('\.\/period-core\.js'\) : root\.JDJ_PERIOD/], ['assets/volume-core.js', /require\('\.\/period-core\.js'\) : root\.JDJ_PERIOD/], ['assets/oneroom-core.js', /require\('\.\/period-core\.js'\) : root\.JDJ_PERIOD/]])
  check(`② ${f} 가 period-core 를 씀`, re.test(rd(f)));
/* 못 실은 화면(비서 등)의 대비 값 = 공용 규칙(끝 달의 전달, LAG 1) */
check('② 대비 값이 공용 규칙과 같음(LAG 1)', P.LAG === 1 && /: ymAdd\(to, -1\);/.test(rd('assets/volume-core.js')) && /: ymAdd\(to, -1\);/.test(rd('assets/oneroom-core.js')) && /PC \? PC\.LAG : 1/.test(rd('assets/region-core.js')));

/* ③ 원룸: 2026.11(신고 중) 계약은 시세에서 빠지고, 2025.11~2026.10 계약만 */
const files = { v: { to: '202611', units: [['가동', '가빌라', '', '1', 0, 0, 0, 0, 0, 0, [[20261115, 25, 2, 1000, 999, 0], [20261015, 25, 2, 1000, 50, 0], [20251115, 25, 2, 1000, 40, 0], [20251015, 25, 2, 1000, 1, 0]]]] }, o: null };
const deals = O.rentDeals(files, { band: '1', to: '202611' }), st = O.rentStats(deals, O.closedTo('202611'), 12);
check('③ 원룸 월세: 신고 중 달(999)·창 밖(1) 빼고 40·50 → 중간값 45', st.wolse.n === 2 && st.wolse.rent.med === 45 && st.from === '202511' && st.to === '202610', { n: st.wolse.n, med: st.wolse.rent.med, from: st.from, to: st.to });
check('③ 원룸 최근 계약 목록에는 신고 중 달 계약도 있음', deals.some(d => d.ymd === 20261115));
const sd = O.saleStats([{ ymd: 20261120, amt: 9999 }, { ymd: 20261010, amt: 100 }, { ymd: 20251201, amt: 200 }], O.closedTo('202611'), 12);
check('③ 원룸 매매도 같은 기간(신고 중 달 뺌)', sd.n === 2 && sd.amt.med === 150, sd);

/* ④ 화면 */
const pg = rd('oneroom/index.html');
check('④ 원룸 화면: period-core 를 계산 파일보다 먼저', pg.indexOf('period-core.js') > 0 && pg.indexOf('period-core.js') < pg.indexOf('oneroom-core.js'));
check('④ 원룸 화면: 시세·매매를 완결월로 셈 + 기간·뺀 이유 표기', /O\.rentStats\(deals, cto, 12\)/.test(pg) && /O\.saleStats\(all, O\.closedTo\(to\), 12\)/.test(pg) && /data-n="period"/.test(pg) && /신고가 아직 들어오는 중이라 시세 계산에서 뺐어요/.test(pg) && /신고 중\(잠정\)/.test(pg));
const map = rd('map/index.html'), st2 = rd('stats/index.html'), idx = rd('index.html');
check('④ 지도: period-core 를 region-core 보다 먼저', map.indexOf('period-core.js') > 0 && map.indexOf('period-core.js') < map.indexOf('region-core.js'));
check('④ 통계·홈: period-core 를 volume-core 보다 먼저', [st2, idx].every(h => h.indexOf('period-core.js') > 0 && h.indexOf('period-core.js') < h.indexOf('volume-core.js')));
check('④ 서비스 워커에 period-core', rd('sw.js').includes("'./assets/period-core.js?v=1'"));
console.log(`\nperiod-core-test: ${ok} 통과, ${bad} 실패`);
process.exit(bad ? 1 : 0);
