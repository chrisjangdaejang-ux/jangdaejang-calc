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
const rp = R.rentRep([rr('20260301', 10000, '신규'), rr('20260201', 11000, '신규'), rr('20260101', 12000, '신규'), rr('20261201', 13000, '갱신')], W);
t(rp.j && /신규 계약이 없어\(갱신 1건\)/.test(rp.j.why), '전세 신규 0 + 갱신 1 → 신규 계약이 없어(갱신 1건)', rp.j && rp.j.why);
const mp0 = fs.readFileSync(path.join(__dirname, '..', 'map/index.html'), 'utf8');
/* 지도 지역 통계 건수 문장을 실제 소스 그대로 떼어 돌려 봄(#927·#935·#936 독립 QA 반례) */
const gu0 = mp0.slice(mp0.indexOf('    const ok3 = a =>'), mp0.indexOf("</p>`;", mp0.indexOf('    const ok3 = a =>')) + 6);
const say = x => { const sumc = a => (a || []).reduce((s, v) => s + (v > 0 ? v : 0), 0), st = { tone: 'few' }; let more = ''; eval(gu0); return more.replace(/<[^>]+>/g, ''); };
t(gu0.length > 100, '지도 지역 통계 건수 문장 찾음');
t(/자료가 부족해/.test(say({})) && /자료가 부족해/.test(say({ c: [0] })) && /자료가 부족해/.test(say({ c: [1] })) && /자료가 부족해/.test(say({ c: [0, 1] })), '세 달 값이 없으면 건수를 말하지 않음', [say({ c: [1] }), say({ c: [0, 1] })]);
t(/중개 거래 기준으로는 거래가 없어요\(전체 건수 자료 없음\)/.test(say({ c: [0, 0, 0] })) && /중개 거래 기준으로는/.test(say({ c: [0, 0, 0], ca: [null, 0, 0] })), '전체 건수(ca)가 세 달 모두 숫자일 때만 전체 0건', say({ c: [0, 0, 0], ca: [null, 0, 0] }));
t(/직거래 포함 3건/.test(say({ c: [0, 0, 0], ca: [0, 1, 2] })) && /^최근 3개월 거래가 없어요/.test(say({ c: [0, 0, 0], ca: [0, 0, 0] })), '직거래만 · 전체 0', say({ c: [0, 0, 0], ca: [0, 1, 2] }));
t(/중개 거래가 1건\(직거래 포함 전체 15건\)뿐이라/.test(say({ c: [1, 0, 0], ca: [5, 9, 1] })) && /중개 거래가 4건뿐이라 중간값/.test(say({ c: [1, 2, 1] })), '중개 표본임을 밝히고 전체 건수는 따로', say({ c: [1, 0, 0], ca: [5, 9, 1] }));
/* ③ 소스: '${x}건뿐이라' 다음에 '1년 값'·'흔들릴' 이 오는 틀은 0건 분기와 함께 */
const ROOT = path.join(__dirname, '..');
for (const f of ['assets/price-sheet.js', 'assets/bldmap-core.js', 'assets/rep-core.js', 'assets/comm-bldg.js', 'map/index.html']) {
  const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const bad1 = (s.match(/최근 3개월[^`\n]{0,20}\$\{[^}?]+\}건뿐이라/g) || []).filter(m => s.indexOf('? `' + m) < 0);   // 'n3 ? `…${n3}건뿐이라' 처럼 0건 분기 안쪽은 괜찮음
  t(!bad1.length, `${f}: 0건 분기 없는 '최근 3개월 … n건뿐이라'`, bad1);
}
console.log(`3개월 0건 말 시험: 통과 ${ok} · 실패 ${bad}`);
process.exit(bad ? 1 : 0);
