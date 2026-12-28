/* '최근 3개월 거래가 0건뿐이라' 말 막기 — node tools/zero-few-text-test.js
   12/28 화면 실사용 시험(check-sweep 보은군 거성 34평): 3개월 거래가 하나도 없는데 '0건뿐이라 1년 값'으로 보임 → 0건이면 '없어'.
   ① rep-core pick(내 집·매물 확인·지도 공용) 이유 글 ② bldmap-core recent 예전 경로 ③ 소스의 같은 말 틀이 모두 0건을 따로 다루는지 */
'use strict';
const fs = require('fs'), path = require('path');
const R = require('../assets/rep-core.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('실패', m, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const W = R.window('20261224'), row = (date, amt) => ({ date, amt, area: 33.05785, land: null, share: 0 });
let p = R.pick([row('20260301', 10000), row('20260201', 11000), row('20260101', 12000)], W);
t(p.m === 12 && !/0건/.test(p.why) && /없어/.test(p.why), '3개월 0건 → 없어(최근 1년 값)', p.why);
p = R.pick([row('20261201', 10000), row('20260201', 11000), row('20260101', 12000)], W);
t(p.m === 12 && /1건뿐/.test(p.why), '3개월 1건 → 1건뿐(그대로)', p.why);
/* #927 독립 QA 반례: 3개월에 지분 거래만 1건 → '거래가 없어'가 아니라 '값을 낼 거래가 없어(지분 거래 등 1건 빼고)' · 신규 0 + 갱신 1 → '신규 계약이 없어(갱신 1건)' */
p = R.pick([row('20260301', 10000), row('20260201', 11000), row('20260101', 12000), Object.assign(row('20261201', 10000), { share: 1 })], W);
t(p.m === 12 && /값을 낼 거래가 없어\(지분 거래 등 1건 빼고\)/.test(p.why), '3개월 지분 1건 → 값을 낼 거래가 없어', p.why);
const rr = (date, dep, renew) => ({ date, dep, mon: 0, renew });
const rp = R.rentRep([rr('20260301', 10000), rr('20260201', 11000), rr('20260101', 12000), rr('20261201', 13000, '갱신')], W);
t(rp.j && /신규 계약이 없어\(갱신 1건\)/.test(rp.j.why), '전세 신규 0 + 갱신 1 → 신규 계약이 없어(갱신 1건)', rp.j && rp.j.why);
const mp0 = fs.readFileSync(path.join(__dirname, '..', 'map/index.html'), 'utf8');
t(/최근 거래 건수 자료가 부족해/.test(mp0) && /직거래 포함 \$\{n3a\}건/.test(mp0) && !/\$\{n3 \? n3 \+ '건뿐이라' : '없어'\} 중간값이 몇 건에/.test(mp0), '지도 지역 통계: 자료 없음·0건·직거래만을 따로 말함');
t(/중개 거래 기준으로는 거래가 없어요\(전체 건수 자료 없음\)/.test(mp0) && /hasA = Array\.isArray\(x\.ca\) && x\.ca\.length >= 3/.test(mp0), '전체 건수(ca) 세 달이 없으면 전체 0건이라 하지 않음(#935 QA)');
/* ③ 소스: '${x}건뿐이라' 다음에 '1년 값'·'흔들릴' 이 오는 틀은 0건 분기와 함께 */
const ROOT = path.join(__dirname, '..');
for (const f of ['assets/price-sheet.js', 'assets/bldmap-core.js', 'assets/rep-core.js', 'assets/comm-bldg.js', 'map/index.html']) {
  const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const bad1 = (s.match(/최근 3개월[^`\n]{0,20}\$\{[^}?]+\}건뿐이라/g) || []).filter(m => s.indexOf('? `' + m) < 0);   // 'n3 ? `…${n3}건뿐이라' 처럼 0건 분기 안쪽은 괜찮음
  t(!bad1.length, `${f}: 0건 분기 없는 '최근 3개월 … n건뿐이라'`, bad1);
}
console.log(`3개월 0건 말 시험: 통과 ${ok} · 실패 ${bad}`);
process.exit(bad ? 1 : 0);
