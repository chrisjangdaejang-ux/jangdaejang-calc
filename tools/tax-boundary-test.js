/* 양도세·취득세 경계값 시험(12/25 사용자 점검 P0 '2년 보유'가 1년 11개월로 잡히던 것): node tools/tax-boundary-test.js
   ① 'n년 보유'(hold_months) → 판 날 기준 정확히 n년 · ② 거주 개월은 달력 기준(730일 = 24개월) · ③ 2년 미만/이상 · 12억 경계 · 다주택 · 일시적 2주택(취득세 temp)
   기대값은 소득세법·지방세법 공식(세율표)으로 손 계산한 값 */
'use strict';
const AT = require('../assets/assistant-tools.js'), T = require('../tax/tax-engine.js'), ADJ = require('../tax/adjusted-areas.js');
const E = { T, ADJ, today: '2026-12-25' };
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x) : ''); } };
const tx = a => AT.TOOLS.transfer_tax.run(Object.assign({ hh: 1, exp: 0 }, a), E);
const aq = a => AT.TOOLS.acq_tax.run(Object.assign({}, a), E);
/* 양도세 1주택(비조정 가정 — code 없음): 10억 → 15억, 2년 보유·2년 거주 → 12억 넘는 부분만 과세, 장기보유공제 0%
   과세 차익 5억 × 3/15 = 1억 − 기본공제 250만 = 9,750만 → 35% − 1,544만 = 1,868.5만 → 지방세 포함 약 2,055만 */
{ const r = tx({ hold_months: 24, rs_months: 24, acqp: 100000, salep: 150000 });
  t(r.ok && Math.abs(r.value.total - 2055) <= 2, '1주택 2년 보유·2년 거주 15억 → 약 2,055만', r.value);
  t(/2년으로/.test((r.assume || [])[0] || '') && /보유 2년/.test((r.basis || []).join(' ')), '설명도 보유 2년(계산과 같음)', [r.assume, r.basis]);
  t(!/1년 11개월/.test(JSON.stringify(r)), '1년 11개월 없음'); }
{ const r = tx({ acq: '2024-12-25', rs_months: 24, acqp: 100000, salep: 150000 });
  t(r.ok && !/1년 11개월/.test(JSON.stringify(r.basis)), '산 날 정확히 2년 전 → 거주 2년(달력 개월)', r.basis); }
{ const r = tx({ hold_months: 23, rs_months: 23, acqp: 100000, salep: 150000 });
  t(r.ok && r.value.total > 20000, '2년 미만(23개월) → 비과세 아님·60% 단기 세율', r.value); }
{ const r = tx({ hold_months: 11, acqp: 100000, salep: 150000, rs_months: 0 });
  t(r.ok && r.value.total > tx({ hold_months: 23, rs_months: 0, acqp: 100000, salep: 150000 }).value.total, '1년 미만 70% > 1~2년 60%', r.value); }
{ const r = tx({ hold_months: 24, rs_months: 24, acqp: 100000, salep: 120000 });
  t(r.ok && r.value.total === 0, '12억 원 이하(딱 12억) 1주택 2년 → 0원', r.value); }
{ const r = tx({ hold_months: 24, rs_months: 24, acqp: 100000, salep: 120100 });
  t(r.ok && r.value.total === 0 && r.value.exempt === 'partial', '12억 원을 조금 넘으면(과세 차익 17만 < 기본공제 250만) → 0원·부분 과세 표시', r.value); }
{ const r = tx({ hold_months: 24, rs_months: 24, acqp: 100000, salep: 140000 });   // 4억 × 2/14 = 5,714만 − 250만 = 5,464만 → 24% − 576만 = 735.4만 → ×1.1 ≈ 809만
  t(r.ok && Math.abs(r.value.total - 809) <= 2, '14억 1주택 2년 → 약 809만', r.value); }
{ const r = tx({ hold_months: 36, rs_months: 24, acqp: 100000, salep: 150000 });
  t(r.ok && r.value.ltdRate === 0.2 && r.value.total < 2055, '3년 보유·2년 거주 → 장기보유공제 20%(보유 12%+거주 8%)', r.value); }
{ const r = tx({ hold_months: 24, rs_months: 24, acqp: 100000, salep: 150000, hh: 2 });
  t(r.ok && r.value.total > 2055 * 5, '2주택(비과세 아님) → 차익 전체 과세', r.value); }
{ const r = tx({ hold_months: 120, acqp: 20000, salep: 40000, kind: 'land' });
  t(r.ok && r.value.holdY === 10, '토지 10년 보유(hold_months) → 보유 10년', r.value); }
/* 취득세: 6억 1%·9억 3%·중간 사선(7.5억 2%) + 지방교육세 10% · 85㎡ 이하 */
const rate = r => r && r.value && r.value.total != null && r.value.price ? r.value.total / r.value.price : null;
{ const a = aq({ price: 60000, houses: 1, over85: 'n' }), b = aq({ price: 90000, houses: 1, over85: 'n' }), c = aq({ price: 75000, houses: 1, over85: 'n' });
  const tot = r => r && r.value ? (r.value.total != null ? r.value.total : r.value.tax) : null;
  t(a.ok && Math.abs(tot(a) - 660) <= 1, '취득세 6억 1주택 85㎡ 이하 → 660만(1.1%)', a.value);
  t(b.ok && Math.abs(tot(b) - 2970) <= 1, '취득세 9억 1주택 → 2,970만(3.3%)', b.value);
  t(c.ok && Math.abs(tot(c) - 1650) <= 1, '취득세 7.5억 1주택 → 1,650만(2.2%)', c.value);
  const d = aq({ price: 60000, houses: 2, code: '11680', over85: 'n' }), e = aq({ price: 60000, houses: 2, code: '11680', over85: 'n', temp: 'y' });
  t(d.ok && tot(d) > tot(a) * 5, '조정지역(강남) 2주택 → 중과(8%대)', d.value);
  t(e.ok && Math.abs(tot(e) - 660) <= 1, '일시적 2주택(temp=y) → 1주택 세율 660만', e.value); }
/* 필요경비 '모름'이면 세금 계산기와 같은 공용 추정(tax/exp-estimate.js — 대표 '모든 곳 통일'): 같은 조건이면 계산기(tax-engine calcCGT + 같은 추정) = 비서 도구 */
{ const X = require('../tax/exp-estimate.js'), est = X.estimate(100000, '2024-12-25');   // 만 원
  const scr = T.calcCGT({ acqDate: '2024-12-25', acqPrice: 1e9, price: 1.5e9, salePrice: 1.5e9, expenses: Math.round(est.total) * 1e4, residMonths: 24, living: true, houses: 1, saleDate: '2026-12-25' });
  const r = AT.TOOLS.transfer_tax.run({ hold_months: 24, rs_months: 24, acqp: 100000, salep: 150000, hh: 1, exp_unknown: 'y' }, E);
  t(r.ok && r.value.total === Math.round(scr.total / 1e4) && r.value.exp_won === Math.round(est.total) * 1e4, `필요경비 모름: 공용 추정 ${Math.round(est.total)}만 원 · 계산기 ${Math.round(scr.total / 1e4)}만 원 = 비서 ${r.value && r.value.total}만 원`, { est: est.total, scr: scr.total, v: r.value && r.value.total });
  t((r.assume || []).some(x => /추정값 3,850만 원/.test(x)), "가정 줄에 '필요경비는 추정값 3,850만 원(취득세·중개보수)'", r.assume); }
/* v2 경로: AI 가 산 날을 '2024-12' 로 지어내도 사용자 말('2년 보유 2년 거주')이 이김 */
(async () => {
  const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js');
  const fakeGw = (calls, finalOf) => { const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => {
    if (b.action === 'llmStatus') return { ok: true, live: true };
    const outs = (b.items || []).filter(i => i && i.type === 'function_call_output');
    if (!outs.length && calls.length) return { ok: true, live: true, tier: 'luna', model: 'm', won: 0.3, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: calls.map((c, i) => ({ call_id: 'c' + i, name: c[0], arguments: JSON.stringify(c[1]) })) };
    const vs = outs.map(x => { try { return JSON.parse(x.output); } catch (e) { return {}; } });
    return { ok: true, live: true, tier: 'luna', model: 'm', won: 0.3, step: 'final', text: finalOf(vs) }; } }); return gw; };
  const got = [];
  const TL = { NAMES: ['transfer_tax'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async (c, e) => { got.push(c.args); return AT.TOOLS.transfer_tax.run(c.args, Object.assign({}, E, e || {})); } };
  const gw = fakeGw([['transfer_tax', { acq: '2024-12', acqp: 100000, salep: 150000, hh: 1, live: 'acq', exp_unknown: 'y' }]], vs => '양도세 ' + JSON.stringify(vs[0] && vs[0].value && vs[0].value.total));
  const H = V2.create({ gw, E, TL });
  await H.handle('10억에 사서 15억에 팔아, 1주택이고 2년 보유 2년 거주 양도세 얼마야?', null, {});
  const a = got[0] || {};
  t(a.hold_months === 24 && a.rs_months === 24 && a.acq == null, 'v2: 사용자 말 2년 보유·2년 거주 → hold_months 24·rs_months 24(지어낸 산 날 버림)', a);
  console.log(`tax-boundary: ${ok} ok, ${bad} fail`);
  if (bad) process.exit(1);
})();
/* v1(운영 기본 경로 assistant-hybrid groundArgs): AI 가 넣은 산 날 '2024-12'(heldOk 통과하던 값) 대신 사용자 말 보유·거주 기간 */
(async () => {
  const HB = require('../assets/assistant-hybrid.js');
  const g = HB._groundArgs ? HB._groundArgs('transfer_tax', { acq: '2024-12', acqp: 100000, salep: 150000, hh: 1, live: 'acq' }, ['10억에 사서 15억에 팔아, 1주택이고 2년 보유 2년 거주 양도세?'], [], { today: '2026-12-25' }) : null;
  if (!g) { console.log('FAIL tax-boundary(v1): groundArgs 내보내기 없음'); process.exit(1); }
  const ok1 = g.args.hold_months === 24 && g.args.rs_months === 24 && g.args.acq == null;
  const g2 = HB._groundArgs('transfer_tax', { acq: '2023-12', acqp: 100000, salep: 150000, hh: 1, rs_months: 24 }, ['3년 보유면?', '10억에 사서 15억에 팔아, 1주택이고 2년 보유 2년 거주'], [], { today: '2026-12-25', utexts: ['3년 보유면?', '10억에 사서 15억에 팔아, 1주택이고 2년 보유 2년 거주'] });
  const ok2 = g2.args.hold_months === 36 && g2.args.rs_months === 24;
  console.log(`tax-boundary(v1): ${ok1 && ok2 ? 'ok' : 'FAIL ' + JSON.stringify([g.args, g2.args])}`);
  if (!(ok1 && ok2)) process.exit(1);
})();
/* 운영 12/26: v1 이 hold_months 만 넘기자(acq 버림) 도구 확인(checkCall)이 '필수 acq 없음'으로 거절('args') → AI 가 금액 없이 답하던 것 */
{
  const ATx = require('../assets/assistant-tools.js'), T2 = require('../tax/tax-engine.js'), A2 = require('../tax/adjusted-areas.js');
  const c = ATx.checkCall({ tool: 'transfer_tax', args: { acqp: 100000, salep: 150000, hh: 1, rs_months: 24, hold_months: 24, exp_unknown: 'y' } });
  const r = ATx.TOOLS.transfer_tax.run({ acqp: 100000, salep: 150000, hh: 1 }, { T: T2, ADJ: A2, today: '2026-12-26' });
  const ok3 = c.ok && !r.ok && r.why === 'need' && r.need[0] === 'acq';
  console.log(`tax-boundary(확인): ${ok3 ? 'ok' : 'FAIL ' + JSON.stringify([c, r])}`);
  if (!ok3) process.exitCode = 1;
}
