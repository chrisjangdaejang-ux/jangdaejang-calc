/* 대출 갈아타기 화면 글 — 실제 계산 기간·실제 까닭(engine #109 2027-01-02). 실제 화면 코드(loan/refi/index.html)를 그대로 돌림. 실행: node tools/refi-screen-text-test.js */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), ROOT = path.join(__dirname, '..'), H = fs.readFileSync(path.join(ROOT, 'loan/refi/index.html'), 'utf8'), R = require('../assets/refi-core.js'), NUM = require('../assets/num-in.js');
const code = [...H.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('JDJ_REFI_UI')); let pass = 0, fail = 0; const ck = (n, ok, g) => { if (ok) pass++; else { fail++; if (fail < 15) console.log('  실패:', n, String(g).slice(0, 420)); } };
function screen(v, hor, fee, qs) {
  const el = {}, mk = (id, val) => el[id] = { id, value: val, textContent: '', innerHTML: '', hidden: false, h: {}, addEventListener(t, f) { this.h[t] = f; }, querySelectorAll: () => [], classList: { toggle() {} } };
  Object.entries(Object.assign({ bal: '30000', cur: '4.5', nw: '3.9', yrs: '25', ela: '12', oth: '0', typ: 'eq' }, v)).forEach(([k, x]) => mk(k, String(x))); ['feeP', 'horP', 'err', 'out', 'sum', 'det', 'wait', 'balC'].forEach(k => mk(k, ''));
  const w = { JDJ_REFI: R, JDJ_NUM: Object.assign({}, NUM, { read: e => { const r = NUM.judge(e.value, { dec: true }); return r.ok && !r.empty ? r.v : NaN; } }), location: { search: qs || '' }, URLSearchParams, document: { getElementById: k => el[k] } }; w.window = w; vm.runInNewContext(code, w);
  const press = (id, n) => el[id].h.click({ target: { closest: () => ({ dataset: { v: String(n) }, setAttribute() {}, classList: { toggle() {} } }) } }); if (fee != null) press('feeP', fee); if (hor != null) press('horP', hor); const r = w.JDJ_REFI_UI.last(), t = s => s.replace(/<[^>]+>/g, '');
  return { el, r, text: [el.sum, el.det, el.wait].filter(x => !x.hidden).map(x => t(x.innerHTML)).join(' '), sum: t(el.sum.innerHTML), det: t(el.det.innerHTML) };
}
const say = m => m % 12 ? (m > 12 ? Math.floor(m / 12) + '년 ' : '') + m % 12 + '개월' : m / 12 + '년';
{ const z = screen({ yrs: 1 }); ck('남은 기간 1년 · 보유 5년 → 1년 기준으로 적음', z.r.horizon === 12 && !/5년/.test(z.text) && /1년 기준/.test(z.sum) && /아끼는 이자 \(1년\)/.test(z.det), z.text); ck('남은 기간이 더 짧다고 알려 줌', /남은 기간이 1년이라/.test(z.text), z.sum); }
{ const z = screen({ nw: 4.4, oth: 5000 }); ck('새 금리가 낮은데 비용이 큰 경우: 비용이 아끼는 이자보다 크다고 적음', z.r.breakEven === null && !/높거나 같아서/.test(z.text) && /낮지만/.test(z.sum) && /비용/.test(z.sum), z.sum); }
/* 전 조합: 적힌 기간 = 실제로 셈한 달 수, 적힌 까닭 = 실제 금리 관계 */
let n = 0; for (const yrs of [1, 2, 3, 5, 7, 10, 25]) for (const hor of [12, 36, 60, 120, 0]) for (const [cur, nw] of [[4.5, 3.9], [4.5, 4.4], [4.5, 4.5], [3.9, 4.5], [0, 0]]) for (const oth of [0, 500, 5000]) for (const typ of ['eq', 'pr', 'bl']) for (const ela of [0, 12, 40]) {
  const z = screen({ yrs, cur, nw, oth, typ, ela }, hor), q = z.r, want = say(q.horizon); n++;
  ck(`기간 ${yrs}년·보유 ${hor}·${typ}`, z.sum.startsWith(want + ' 기준') && z.det.includes(`아끼는 이자 (${want})`) && z.el.sum.innerHTML.split(want).length >= 2, [want, z.sum]);
  if (!q.breakEven) { const lower = nw < cur; ck(`까닭 ${cur}→${nw}·비용 ${oth}`, lower ? /낮지만/.test(z.sum) && !/높아서|같아서/.test(z.sum) : nw > cur ? /새 금리가 더 높아서/.test(z.sum) : /새 금리가 지금과 같아서/.test(z.sum), z.sum); }
}
for (const [k, v] of [['nw', '-3.9'], ['bal', '-30000'], ['oth', '-500'], ['cur', '−4.5'], ['yrs', '-25'], ['ela', '-12'], ['oth', '5백'], ['bal', '3억'], ['nw', '3.9.1']]) { const z = screen({ [k]: v }); ck(`맞지 않는 값 ${k}=${v} → 계산하지 않음`, z.el.out.hidden === true && z.r === null, z.sum); }
{ const z = screen({}, null, null, '?n=-3.9'); ck('주소로 들어온 음수도 계산하지 않음', z.el.out.hidden === true && z.r === null, z.sum); }
{ const z = screen({}); ck('정상 값 계산은 그대로(748만 원)', z.r.net === R.calc({ balance: 3e8, curRate: 4.5, newRate: 3.9, months: 300, type: 'eq', feeRate: 0.6, elapsed: 12, otherCost: 0, horizon: 60 }).net && /748만 원/.test(z.sum), z.sum); }
console.log(`대출 갈아타기 화면 글: 조합 ${n}가지 · ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
