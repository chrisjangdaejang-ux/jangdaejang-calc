/* 건물 에너지(bldEnergyOf) — 자료가 늦게 올라오는 것·요청 너무 많음(429) 시험. node tools/bld-energy-lag-test.js. 실제 외부 서버에 접속하지 않음.
   12/26 운영 진단(diag=1): 2026년 달은 모두 빈 결과·2025-12 에만 값, 24건 한꺼번에 물으면 HTTP 429 → 화면 '월 에너지 사용량' 칸이 비었음.
   ① 마지막으로 올라온 달을 공공 건물 한 곳으로 찾아 그 달부터 12개월 ② 마지막 달은 하루 기억(다음 건물은 다시 찾지 않음)
   ③ 한 번에 6건 넘게 묻지 않음 ④ 429 는 쉬었다 한 번 더 — 그래도 남으면 기억하지 않음 ⑤ diag 에 마지막 달 */
'use strict';
const assert = require('assert');
const H = require('./gs-harness');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const LAST = '202512', LAND = '1114010300100310000', PN = '1168010100107370000';
let calls = [], batch = [], flaky = new Set();
const E = H({ now: '2026-12-26T10:00:00+09:00', cache: true, fetch(url) {
  calls.push(url);
  const txt = (c, t) => ({ getResponseCode: () => c, getContentText: () => t });
  if (!/BldEngyService_v2\/getBe(Elcty|Gas)UsgInfo/.test(url)) return txt(404, 'API not found');
  const ym = (url.match(/useYm=(\d{6})/) || [])[1], key = url.replace(/serviceKey=[^&]*/, '');
  if (flaky.has(key)) { flaky.delete(key); return txt(429, 'Too Many Requests'); }
  const item = ym <= LAST && ym >= '202401' ? [{ useYm: ym, useQty: /Elcty/.test(url) ? '1000' : '200' }] : [];
  return txt(200, JSON.stringify({ response: { header: { resultCode: '00' }, body: item.length ? { items: { item } } : { items: '' } } }));
} });
E.props.DATA_GO_KR_KEY = 'DGKEY-SECRET-1';
/* fetchAll 한 번에 몇 건인지 잼 */
const UF = E.ctx.UrlFetchApp, fa = UF.fetchAll.bind(UF); UF.fetchAll = reqs => { batch.push(reqs.length); return fa(reqs); };
const run = (p, dg) => E.ctx.bldEnergyOf ? E.ctx.bldEnergyOf(p, dg) : require('vm').runInContext(`bldEnergyOf('${p}', ${dg ? 'true' : 'false'})`, E.ctx);

const en = run(PN);
ok(en && en.elec && en.elec.length === 12, '① 12개월 값: ' + JSON.stringify(en && en.elec));
ok(en.elec[11][0] === LAST && en.elec[0][0] === '202501', '① 마지막으로 올라온 달(2025-12)부터 12개월(2025-01~2025-12)');
ok(en.gas && en.gas.length === 12 && en.gas[11][1] === 200, '① 가스도 같은 달들');
ok(calls.some(u => u.indexOf('bun=0031&ji=0000') > 0), '① 마지막 달은 공공 건물(서울시청 부지)로 찾음');
ok(Math.max.apply(null, batch) <= 6, '③ 한 번에 6건 넘게 묻지 않음: ' + batch.join(','));
/* ② 다른 건물: 마지막 달을 다시 찾지 않음 */
calls = []; batch = [];
const en2 = run('1168010600103160000');
ok(en2 && en2.elec.length === 12 && !calls.some(u => u.indexOf('bun=0031&ji=0000') > 0) && calls.length === 24, '② 다음 건물은 기억한 마지막 달로 24건만: ' + calls.length);
/* ④ 429 */
calls = [];
['202512', '202511'].forEach(ym => flaky.add(('https://apis.data.go.kr/1613000/BldEngyService_v2/getBeElctyUsgInfo?serviceKey=&sigunguCd=11710&bjdongCd=10200&bun=0017&ji=0000&numOfRows=100&pageNo=1&_type=json&useYm=' + ym).replace(/serviceKey=[^&]*/, '')));
const en3 = run('1171010200100170000');
ok(en3 && en3.elec.length === 12, '④ 429 는 쉬었다 한 번 더 → 12개월 다 받음: ' + JSON.stringify(en3 && en3.elec));
/* ⑤ diag */
const d = run('1156011000100230000', true);
ok(d && Array.isArray(d.diag) && d.diag.some(x => x[0] === 'elec' && x[1] === 'last' && x[2] === LAST), '⑤ 진단에 마지막 달');
ok(!JSON.stringify(d).includes('DGKEY-SECRET'), '⑤ 키가 결과에 없음');
console.log(`bld-energy-lag: ${n}개 통과`);
