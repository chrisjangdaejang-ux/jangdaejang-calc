/* #236 (ChatGPT calc PR #56) 분양 광고 신청 화면 기간 경계 — #86 12/8 Claude 통합 때 상품별 기간으로 넓힘.
   목록 상단 카드(분양 단지 광고, 주 단위)를 고르면 최대 84일(12주) · 30일 단가 상품(마커·알림·상담 연결)만이면 최대 90일. 실행: node tools/kcp-bunyang-duration-test.js */
const fs = require('node:fs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../bunyang/apply/index.html'), 'utf8');
assert.ok(html.includes('목록 상단 카드는 한 번에 최대 12주(84일, 시작일·종료일 포함)'));
const pick = re => { const m = html.match(re); assert.ok(m, String(re)); return m[0]; };
const code = [pick(/const PROD_DAYS = [^\n]*/), pick(/const TERM_TXT = [^\n]*/), pick(/const prodsOn = [^\n]*/), pick(/const maxDays = [^\n]*/), pick(/const spanDays = [^\n]*/), pick(/function okDays\(\) [^\n]*/),
  pick(/  if \(spanDays\(\) > maxDays\(\)\)[^\n]*/), pick(/  \{ const al = okDays\(\), d = spanDays\(\);[^\n]*/)].join('\n');
const guard = (start, end, prods) => vm.runInNewContext('(function(){' + code + ';return null;})()', {
  $: id => ({ value: id === 'start' ? start : end }),
  document: { querySelectorAll: () => (prods || ['top']).map(v => ({ value: v })) } });
assert.equal(guard('2026-12-01', '2027-02-22'), null);                 // 84일(12주) 통과
assert.equal(guard('2026-12-01', '2027-02-23')[0], 'end');             // 85일 거절
assert.equal(guard('2026-12-01', '2027-02-28')[0], 'end');             // 90일 거절(목록 상단 카드)
assert.equal(guard('2026-12-01', '2026-12-07'), null);                 // 7일(1주) 통과
assert.equal(guard('2026-12-01', '2026-12-01')[0], 'end');             // 1일 — 주 단위 상품에 없는 기간
assert.equal(guard('2026-12-01', '2026-12-30')[0], 'end');             // 30일 — 목록 상단 카드만이면 4주(28일)
assert.equal(guard('2026-12-01', '2027-02-28', ['pin']), null);         // 마커만 90일 통과
assert.equal(guard('2026-12-01', '2027-03-01', ['pin'])[0], 'end');     // 91일 거절
assert.equal(guard('2026-12-01', '2027-02-28', ['top', 'pin'])[0], 'end');   // 목록 상단 카드가 들어가면 90일 거절
assert.equal(guard('2026-12-01', '2026-12-30', ['top', 'pin']), null);  // 30일은 마커 기간이라 통과
console.log('KCP bunyang 84/90-day boundary: 10 cases passed');
