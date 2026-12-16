/* 재건축·재개발 공개 분담금 자료(assets/redev-contrib-data.js) 모양 검사 + 고르기·문구 규칙
   고정 자료: tools/fixtures/redev-contrib-zones.json — jangdaejang-data data/redev/zones.json(2026-12-16) 축약(이 자료의 구역 + 단계 7~10 상위 40곳)
   실행: node tools/redev-contrib-data-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const R = require(path.join(__dirname, '../assets/redev-contrib-data.js'));
const FZ = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/redev-contrib-zones.json'), 'utf8'));
let pass = 0, fail = 0;
const check = (n, ok, x) => { if (ok) pass++; else { fail++; console.log('✗', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const ZID = new Map(FZ.z.map(z => [z.id, z]));
const ids = Object.keys(R.zones), DATE = /^\d{4}-\d{2}-\d{2}$/, today = '2026-12-16';
const amt = v => Array.isArray(v) ? v.length === 2 && v.every(x => Number.isFinite(x) && x > 0) && v[0] <= v[1] : Number.isFinite(v) && v > 0;

/* ① 모양 */
check('구역 20곳 이상', ids.length >= 20, ids.length);
ids.forEach(id => {
  const e = R.zones[id], z = ZID.get(id);
  check(`${id}: 구역 id 가 zones.json 에 있음·이름·구 같음`, !!z && z.gn === e.gu, [z && z.n, z && z.gn, e.name, e.gu]);
  check(`${id}: status·asOf(날짜, 오늘 이전)`, ['final', 'union', 'report'].indexOf(e.status) >= 0 && DATE.test(e.asOf) && e.asOf <= today, [e.status, e.asOf]);
  check(`${id}: 출처 1개 이상(t·url·date — 신문·조합·구청 주소)`, Array.isArray(e.src) && e.src.length >= 1 && e.src.every(s => s.t && /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\//i.test(s.url) && DATE.test(s.date) && s.date <= today), e.src);
  check(`${id}: 금액 자료(map·refund·avg·mp·rcp 중 하나)`, !!(e.map || e.refund || e.avg || e.mp || e.rcp));
  Object.keys(e.map || {}).concat(Object.keys(e.refund || {})).forEach(k => check(`${id}: 키 형식 '<기존>><새>'(${k})`, /^(\*|\d{2,3})>\d{2,3}$/.test(k)));
  Object.keys(e.map || {}).forEach(k => check(`${id}: map 금액 양수(${k})`, amt(e.map[k]) && !Array.isArray(e.map[k])));
  Object.keys(e.refund || {}).forEach(k => check(`${id}: refund 금액 양수(${k})`, amt(e.refund[k]) && !Array.isArray(e.refund[k])));
  Object.keys(e.mp || {}).forEach(k => check(`${id}: mp 키 전용㎡·금액 양수(${k})`, /^\d{2,3}$/.test(k) && amt(e.mp[k])));
  if (e.avg != null) check(`${id}: avg 양수`, amt(e.avg));
  if (e.cost != null) check(`${id}: 공사비 300~3000만 원`, e.cost >= 300 && e.cost <= 3000, e.cost);
  if (e.ratio != null) check(`${id}: 비례율 20~200%`, e.ratio >= 20 && e.ratio <= 200, e.ratio);
  if (e.rcp) check(`${id}: rcp avg·asOf·note·src`, amt(e.rcp.avg) && DATE.test(e.rcp.asOf) && e.rcp.note && Array.isArray(e.rcp.src) && e.rcp.src.every(s => s.t && /^https:\/\//.test(s.url) && DATE.test(s.date)), e.rcp);
});
const top = new Set(FZ.top40), inTop = ids.filter(id => top.has(id));
check('단계 7~10 상위 40곳 중 15곳 이상 수집', inTop.length >= 15, inTop.length);
check('상위 40곳은 모두 단계 7~10', FZ.top40.every(id => [7, 8, 9, 10].indexOf(ZID.get(id).st) >= 0));

/* ② 문구 */
check("final → '확정(관리처분인가 2025.9)' + 1년 넘으면 '1년 넘은 자료'", R.label({ status: 'final', asOf: '2025-09-23' }, '2026-09-01') === '확정(관리처분인가 2025.9)' && /1년 넘은 자료$/.test(R.label({ status: 'final', asOf: '2025-09-23' }, today)), R.label({ status: 'final', asOf: '2025-09-23' }, today));
check("union → '조합 추정(2026.9 공고 — 확정 아님)'", R.label(R.zones['11680은마아파트'], today) === '조합 추정(2026.9 공고 — 확정 아님)', R.label(R.zones['11680은마아파트'], today));
check("report → '보도 추정(2026.1 — 확정 아님)'", R.label({ status: 'report', asOf: '2026-01-14' }, today) === '보도 추정(2026.1 — 확정 아님)');
check("기준일 1년 넘은 추정 → '오래된 추정'", /^조합 추정\(2024\.3 공고 — 확정 아님\) · 오래된 추정$/.test(R.label(R.zones['11170한남2구역'], today)), R.label(R.zones['11170한남2구역'], today));

/* ③ 찾기·고르기 */
check('구역 id 로 찾음(우선)', R.find('11680은마아파트', '엉뚱한 이름').name === '은마아파트');
check('id 가 없으면 이름으로(보조) — "은마"', (R.find('', '은마') || {}).id === '11680은마아파트');
check('모르는 구역은 null', R.find('00000없음', '부산없는아파트') === null);
const EM = R.zones['11680은마아파트'];
check('은마 76.8㎡ → 84㎡: 76>84 7.4억(±5㎡ 안 같은 평형)', (R.pick(EM, 76.8, 84) || {}).v === 74000);
check('은마 84.4㎡ → 84㎡: 84>84 4억 3,021만', (R.pick(EM, 84.4, 84) || {}).v === 43021);
check('새 면적도 ±5㎡: 은마 76㎡ → 110㎡ = 76>109', (R.pick(EM, 76, 110) || {}).key === '76>109');
check('기존 면적이 5㎡ 넘게 다르면 없음(은마 60㎡ → 84㎡)', R.pick(EM, 60, 84) === null);
check('새 면적이 5㎡ 넘게 다르면 없음(은마 76㎡ → 59㎡)', R.pick(EM, 76, 59) === null);
const JS = R.zones['11710잠실주공5단지'];
check('환급: 잠실주공5 76㎡ → 84㎡ = −5억 650만(refund)', (R.pick(JS, 76.5, 84) || {}).v === -50650 && R.pick(JS, 76.5, 84).refund === true);
check("'*' 키(기존 평형 무관)는 기존 면적 몰라도 씀", (R.pick({ map: { '*>84': 30000 } }, 0, 84) || {}).v === 30000 && (R.pick({ map: { '*>84': 30000, '76>84': 70000 } }, 76, 84) || {}).v === 70000);
check('조합원 분양가: 범위·가까운 평형(±5㎡)', JSON.stringify(R.mpOf(R.zones['11620신림1'], 84)) === JSON.stringify({ lo: 94400, hi: 95400, area: 84 }) && R.mpOf(R.zones['11620신림1'], 70) === null);
check('브라우저용 이름(JDJ_REDEV_CONTRIB)·node require 둘 다', /root\.JDJ_REDEV_CONTRIB = API/.test(fs.readFileSync(path.join(__dirname, '../assets/redev-contrib-data.js'), 'utf8')));
/* ④ 화면 연결 */
const html = fs.readFileSync(path.join(__dirname, '../assistant/index.html'), 'utf8'), sw = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8');
check('assistant/index.html 에 script(asst-data-tools 보다 앞)', /redev-contrib-data\.js\?v=\d+/.test(html) && html.indexOf('redev-contrib-data.js') < html.indexOf('asst-data-tools.js'));
check('sw.js 목록에 있음', /\.\/assets\/redev-contrib-data\.js\?v=\d+/.test(sw));

console.log(`redev-contrib-data: ${pass} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
