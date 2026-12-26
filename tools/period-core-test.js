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
check('화면 공통 날짜 모양 dot8: 0 붙임(2026.11.02)', P.dot8('20261102') === '2026.11.02' && P.dot8(20261208) === '2026.12.08' && P.dot8('202611') === '2026.11' && P.dot8('') === '', [P.dot8('20261102'), P.dot8('202611')]);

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
check('④ 원룸 화면: 시세·매매를 같은 날짜 창(priceWindow)으로 셈 + 실제 날짜 기간·최근 달 안내 표기', /win = O\.priceWindow\(\[f\.v, f\.o, f\.d\], got\)/.test(pg) && /O\.rentStats\(deals, win\)/.test(pg) && /O\.saleStats\(all, CUR\.win\)/.test(pg) && /data-n="period"/.test(pg) && /data-n="periodText"/.test(pg) && /PD\.priceLabel\(win, got\)/.test(pg) && /PD\.recentNote\(win, got\)/.test(pg) && /신고 중\(잠정\)/.test(pg));
check('④ 원룸 화면: 달 이름만 쓰던 기간 글(ymKo ~ ymKo 계약)·\'신고 중이라 뺌\' 글 없음', !/신고가 아직 들어오는 중이라 시세 계산에서 뺐어요/.test(pg) && !/\(\$\{O\.ymKo\(to\)\}은 신고 중이라 뺌\)/.test(pg));

/* ⑤ 실제 날짜 표시(대표 2026-12-20 08:02 '통계가 있는 날짜로 표기 — 12월 초 정도 아닌가?') */
check('⑤ 날짜 읽기: 판 표시·ISO·점 표기 → YYYYMMDD · 틀린 날짜는 빈 값', P.ymdOf('2026-12-19/202611') === '20261219' && P.ymdOf('2026-12-20T07:08+09:00') === '20261220' && P.ymdOf('2026.12.19') === '20261219' && P.ymdOf('2026-02-30') === '' && P.ymdOf('') === '');
check('⑤ 자료가 덮는 마지막 계약일 = min(끝 달 말일, 받은 날)', P.coverEnd('202611', '2026-12-19') === '20261130' && P.coverEnd('202612', '2026-12-19') === '20261219' && P.coverEnd('202602', '2026-03-05') === '20260228' && P.coverEnd('202402', '') === '20240229');
check('⑤ 최근 12개월 날짜 창: 11/30 → 2025-12-01~2026-11-30 · 12/15 → 2025-12-16~ · 윤년 2/29 → 2023-03-01~', JSON.stringify(P.priceWin('20261130', 12)) === JSON.stringify({ from: '20251201', to: '20261130' }) && P.priceWin('20261215', 12).from === '20251216' && P.priceWin('20240229', 12).from === '20230301' && P.priceWin('20260331', 1).from === '20260301');
check('⑤ 시세 기간 글 = \'2025년 12월 1일 ~ 2026년 11월 30일 계약 · 12월 19일까지 신고된 거래 기준\'', P.priceLabel(P.priceWin('20261130', 12), '2026-12-19/202611') === '2025년 12월 1일 ~ 2026년 11월 30일 계약 · 12월 19일까지 신고된 거래 기준', P.priceLabel(P.priceWin('20261130', 12), '2026-12-19/202611'));
check('⑤ 최근 달 안내: 신고 기한이 남았으면 한 줄, 지났으면 없음', /가장 최근 달\(11월\) 계약은 신고 기한\(계약 뒤 30일\)이 남아 있어 앞으로 더 들어올 수 있어요/.test(P.recentNote(P.priceWin('20261130', 12), '20261219')) && P.recentNote(P.priceWin('20261130', 12), '20270105') === '');
const vl = P.volLabel('202610', 12, '2026-12-19/202611');
check('⑤ 거래량 비교 글 = 신고 끝난 달까지 실제 날짜 + 신고분 날짜 + 뺀 달 이유', vl.text === '2025년 11월 1일 ~ 2026년 10월 31일 계약 비교 · 12월 19일까지 신고분 · 11월 이후 계약은 신고 기한(계약 뒤 30일)이 남아 비교에서 뺐어요' && vl.yago.from === '20241101' && vl.yago.to === '20251031', vl);
check('⑤ 거래량: 신고 기한이 이미 지난 뒤면 \'늦게 들어올 수 있어\'(사실과 다른 \'기한 전\' 안 씀)', /11월 이후 계약은 신고가 늦게 들어올 수 있어 비교에서 뺐어요/.test(P.volLabel('202610', 3, '2027-01-05').text) && P.volLabel('202610', 3, '2027-01-05').now.from === '20260801');
check('⑤ 해 넘김: 받은 해가 다르면 연도까지', P.mdKo('20270102', '20261231') === '2027년 1월 2일' && P.mdKo('20261219', '20261130') === '12월 19일');
const files2 = { v: { to: '202611', units: [['가동', '가빌라', '', '1', 0, 0, 0, 0, 0, 0, [[20261130, 25, 2, 1000, 70, 0], [20261115, 25, 2, 1000, 60, 0], [20261015, 25, 2, 1000, 50, 0], [20251201, 25, 2, 1000, 40, 0], [20251130, 25, 2, 1000, 1, 0]]]] }, o: { to: '202611', units: [] } };
const win2 = O.priceWindow([files2.v, files2.o], "2026-12-19/202611"), sr2 = O.rentStats(O.rentDeals(files2, { band: '1', to: '202611' }), win2);
check('⑤ 원룸 시세: 날짜 창 안(12/1~11/30, 신고 중인 11월 포함) 40·50·60·70 → 중간값 55 · 창 밖(전 해 11/30) 1 뺌', sr2.wolse.n === 4 && sr2.wolse.rent.med === 55 && sr2.from === '20251201' && sr2.to === '20261130', { n: sr2.wolse.n, med: sr2.wolse.rent.med, from: sr2.from, to: sr2.to });
check('⑤ 원룸 창: 파일 끝이 다르면 가장 이른 끝(모든 파일이 같은 기간을 덮게)', O.priceWindow([{ to: '202612' }, { to: '202611' }], '2026-12-19').to === '20261130' && O.priceWindow([{ to: '202612' }], '2026-12-19').to === '20261219');
const mapH = rd('map/index.html'), sp = rd('assets/stats-page.js');
check('⑤ 지도 거래량: 실제 날짜 글(volLabel) — 출처·구 상세·순위 머리', /function volL\(\)\{[^\n]*PDC\.volLabel\(RC\.ymAdd\(vt, -1\), 12, IX\.updated\)/.test(mapH) && /data-n="volPeriod">\$\{esc\(VL\.text\)\}/.test(mapH) && /구별 거래량 증감\(\$\{VLh\.span\} 계약\)/.test(mapH) && /출처: 국토교통부 아파트 매매 실거래가\(\$\{DIR\}\)\. \$\{esc\(VL\.text\)\}/.test(mapH));
check('⑤ 통계 화면: 실제 날짜 글(volLabel) + 1년 전 같은 기간 날짜', /PDv\.volLabel\(v\.to,v\.months\|\|\+\$\('months'\)\.value,v\.asOf\)/.test(sp) && /pt\.id='periodText'/.test(sp) && /'1년 전 같은 기간: '\+PDv\.dayKo\(VL\.yago\.from\)/.test(sp));
const map = rd('map/index.html'), st2 = rd('stats/index.html'), idx = rd('index.html');
check('④ 지도: period-core 를 region-core 보다 먼저', map.indexOf('period-core.js') > 0 && map.indexOf('period-core.js') < map.indexOf('region-core.js'));
check('④ 통계·홈: period-core 를 volume-core 보다 먼저', [st2, idx].every(h => h.indexOf('period-core.js') > 0 && h.indexOf('period-core.js') < h.indexOf('volume-core.js')));
check('④ 서비스 워커에 period-core(날짜 표시판)', rd('sw.js').includes("'./assets/period-core.js?v=3'") && [rd('oneroom/index.html'), map, rd('stats/index.html'), idx].every(h => h.includes('period-core.js?v=3')));
/* ⑥ 이번 달(신고 중) 계약까지 실은 전월세(엔진 rent_site.cur_end → meta.last, engine #381) */
check('⑥ coverEnd: last(자료의 마지막 계약일)가 있으면 그날까지 — 12월 자료 last 12/15·받은 날 12/20 → 12/15', P.coverEnd('202612', '2026-12-20/202612', 20261215) === '20261215');
check('⑥ coverEnd: 받은 날이 last 보다 이르면 받은 날 · last 가 다른 달이거나 틀린 값이면 무시', P.coverEnd('202612', '2026-12-10', 20261215) === '20261210' && P.coverEnd('202612', '2026-12-20', 20261130) === '20261220' && P.coverEnd('202612', '2026-12-20', 'x') === '20261220');
{ const w = P.priceWin(P.coverEnd('202612', '2026-12-20/202612', 20261215), 12);
  check('⑥ 기간 글 = \'2025년 12월 16일 ~ 2026년 12월 15일 계약 · 12월 20일까지 신고된 거래 기준\'', P.priceLabel(w, '2026-12-20/202612') === '2025년 12월 16일 ~ 2026년 12월 15일 계약 · 12월 20일까지 신고된 거래 기준', P.priceLabel(w, '2026-12-20/202612')); }
check('⑥ 원룸 화면·계산이 last 를 넘김', /PC\.coverEnd\(f\.to, got, f\.last\)/.test(rd('assets/oneroom-core.js')) && /PD\.coverEnd\(RX\.to, RX\.v, RX\.last\)/.test(pg));

console.log(`\nperiod-core-test: ${ok} 통과, ${bad} 실패`);
process.exit(bad ? 1 : 0);
