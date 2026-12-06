/* 내 비서 '매일 새 내용' 재현 시험(engine #132 — 대표 12/6: 어제 대화는 남아 있는데 오늘 새 메시지가 없음) — 실행: node tools/asst-daily-132-test.js
   재현한 원인: 오늘의 한 줄(관심 지역 새 매매 건수)을 '다른 메시지가 하나도 없을 때만' 붙였음. 어제 이미 보낸 금리·공식 발표가 목록에 남아 있으면
   (화면에서 '이미 본 것'으로 걸러지지만) 오늘 한 줄이 아예 만들어지지 않아, 오늘 새 브리핑(12/6 전국 206건·신고가 30건)이 있어도 새 메시지 0개였어요.
   관심 지역이 없으면 전국 새 소식도 없었어요.
   자료: 가상 지역(99110)과 가상 숫자만. 사용자 개인 정보 없음 */
'use strict';
const A = require('../assets/assistant-core.js'), TH = require('../assets/asst-thread.js');
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } }

const M = d => ({ date: d, status: 'ok', win: { from: prev(d), to: d }, kr: { n: 206, nhi: 30, gn: 80 }, seoul: { n: 63, nhi: 14 },
  rate: { base: { ym: '202611', v: 3.25, chg: 0.25, pym: '202610' }, mort: { ym: '202610', v: 4.98 } },
  pnews: { items: [{ t: '가상 주거 정책 발표', d: '2026-12-04', org: '국토교통부', u: 'https://example.go.kr/a', rg: '전국' }] } });
function prev(d) { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - 1); return t.toISOString().slice(0, 10); }
const S = (d, n, nhi) => ({ g: '99110', name: '가상구', sd: '서울', date: d, win: { t: { from: prev(d), to: d } }, ntr: n, nhi, trades: [] });
const prefs = { areas: [{ g: '99110', n: '가상구', sd: '서울' }], topics: ['loan', 'policy'] };
const key = today => m => A.msgKey(m, today);

/* ① 12/5: 금리·정책·오늘의 한 줄을 보냄 → 대화 줄에 남김 */
const d1 = '2026-12-05', d2 = '2026-12-06';
const m1 = A.proactive({ today: d1, M: M(d1), briefs: { 99110: S(d1, 4, 1) }, prefs });
let log = TH.mergeMsgs([], m1, key(d1), Date.parse(d1 + 'T00:00:00Z'), 3, {});
check('12/5 첫날: 금리·발표·오늘 한 줄 중 새 메시지가 있음', log.length >= 1, m1.map(m => m.kind));
/* ② 12/6: 같은 금리·같은 발표 + 새 브리핑(새 매매 7건) → 오늘 한 줄이 새 메시지로 와야 함 */
const m2 = A.proactive({ today: d2, M: M(d2), briefs: { 99110: S(d2, 7, 2) }, prefs });
const fresh2 = TH.mergeMsgs(log, m2, key(d2), Date.parse(d2 + 'T00:00:00Z'), 3, {});
check('12/6: 어제 보낸 금리·발표는 다시 보내지 않음', !fresh2.some(r => r.am && /^(rate|policy)$/.test(r.am.kind)), fresh2.map(r => r.am && r.am.kind));
const t2 = fresh2.find(r => r.am && r.am.kind === 'today');
check('12/6: 오늘 새 숫자(관심 지역 새 매매 7건·신고가 2건)가 새 메시지로 옴', t2 && /7건/.test(t2.am.body) && /신고가 2건/.test(t2.am.body), fresh2);
const ix = k => m2.findIndex(m => m.kind === k);
check('12/7 대표 순서: 오늘 한 줄(내 지역)은 금리 앞, 나와 연결 안 된 전국 발표 앞', ix('today') < ix('rate') && ix('today') < ix('policy'), m2.map(m => m.kind + ':' + m.pri));
/* ③ 같은 날 다시 열기 → 오늘 한 줄을 또 보내지 않음 */
log = log.concat(fresh2);
check('12/6 다시 열기: 같은 한 줄 반복 없음', TH.mergeMsgs(log, m2, key(d2), Date.parse(d2 + 'T01:00:00Z'), 3, {}).length === 0);
/* ④ 다음 날(12/7) 또 새 한 줄 */
const d3 = '2026-12-07', m3 = A.proactive({ today: d3, M: M(d3), briefs: { 99110: S(d3, 3, 0) }, prefs });
check('12/7: 하루에 한 번 새 한 줄', TH.mergeMsgs(log, m3, key(d3), Date.parse(d3 + 'T00:00:00Z'), 3, {}).some(r => r.am && r.am.kind === 'today'));
/* ⑤ 알림 고르기도 같음 — '새로 바뀐 소식은 없어요'가 아니라 오늘 한 줄 */
const seen = log.filter(r => r.id).map(r => r.id);
const p2 = A.pushPick(m2, seen.filter(k => !/@2026-12-06$/.test(k)), [], d2);
check('알림: 오늘 새 한 줄이 있으면 "새 소식 없음"이 아님', !p2.none && /오늘의 한 줄/.test(p2.body), p2);

/* ⑥ 관심 지역이 없을 때: 전국 새 소식 한 줄 + 관심 지역 고르기 */
const n1 = A.proactive({ today: d2, M: M(d2), briefs: {}, prefs: { areas: [], topics: [] } });
const kr = n1.find(m => m.id === 'today-kr');
check('관심 지역 없음: 전국 한 줄(자료 숫자 그대로)', kr && /전국 206건/.test(kr.body) && /신고가가 30건/.test(kr.body) && /서울은 63건 중 신고가 14건/.test(kr.body), kr);
check('관심 지역 없음: 관심 지역 고르기 단추', kr && kr.ask.some(a => a[0] === '#setup'));
check('관심 지역 없음: 어제 새로 올라온 기준·출처 밝힘', kr && /어제 새로 올라온/.test(kr.body) && /국토교통부/.test(kr.at));
/* ⑦ 지어내지 않기: 자료 날짜가 오늘이 아니거나 상태가 정상 아니면 전국 한 줄 없음, 0건은 '정상 0건'으로 */
check('지난 자료(12/5)를 12/6 새 소식으로 쓰지 않음', !A.proactive({ today: d2, M: M(d1), briefs: {}, prefs: { areas: [] } }).some(m => m.id === 'today-kr'));
check('자료 상태 이상이면 전국 한 줄 없음', !A.proactive({ today: d2, M: Object.assign(M(d2), { status: 'degraded' }), briefs: {}, prefs: { areas: [] } }).some(m => m.id === 'today-kr'));
const z = A.nationLine(Object.assign(M(d2), { kr: { n: 0, nhi: 0 } }), d2);
check('전국 0건은 "정상으로 받은 0건"(수집 실패와 구분)', z && /0건/.test(z.body) && /정상/.test(z.body), z);
check('자료 없으면 null', A.nationLine(null, d2) === null);
/* ⑧ 차단(hold)이면 여전히 숫자 없이 '확인 중' 하나 */
const h = A.proactive({ today: d2, qa: { date: d2, mode: 'hold' }, M: M(d2), briefs: { 99110: S(d2, 7, 2) }, prefs });
check('차단이면 오늘 한 줄 대신 확인 중', h.length === 1 && h[0].kind === 'hold', h.map(m => m.kind));

console.log(`asst-daily-132: ${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
