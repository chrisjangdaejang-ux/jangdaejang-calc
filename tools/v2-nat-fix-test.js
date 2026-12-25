/* 전국 대화 시험 반례 4가지(12/25) · node tools/v2-nat-fix-test.js
   ① 상가 매입가 + 수익률 → 상권 소득수익률 예시(연·월) ② 다가구 매입가 + 월세 → 지역 수익률 중간값 예시
   ③ 토지 양도세 팔 값 모름 → 매도가별(1.2·1.5·2배) 시나리오 + 'N년 보유'로 산 날 ④ 답이 말하지 않는 순위표는 붙이지 않음 ⑤ 내부 처리 문장 빼기 */
'use strict';
const V2 = require('../assets/assistant-v2.js'), AT = require('../assets/assistant-tools.js'), MK = require('../assets/asst-tool-market.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } else console.log('✓ ' + k); };
const E = { L: require('../assets/loan-core.js'), T: require('../tax/tax-engine.js'), ADJ: require('../tax/adjusted-areas.js'), today: '2026-12-25' };
(async () => {
  /* ① 상권 예시 — 가상 자료 */
  const K = require('../assets/comm-core.js');
  const DOC = { rone: [['가상상권', 'a', { '집합상가|inc': [0.96, '2026Q2', '%', '2026Q2', 3.85], '중대형상가|inc': [1, '2026Q2', '%', '2026Q2'], '집합상가|vac': [20.9, '2026Q2', '%', '2026Q2'] }]] };
  const Em = Object.assign({}, E, { loadAux: async p => p === 'comm/99999' ? DOC : null });
  let r1 = null; try { r1 = await MK.commMarket({ code: '99999', price: 30000 }, Em); } catch (e) { r1 = { err: String(e) }; }
  const ex1 = r1 && r1.ok && r1.value.example;
  check('① 상가 3억 + 소득수익률(최근 1년 합 3.85%) → 연 1,155만·월 96만 어림(도구 계산)', !K.roneRows || (ex1 && ex1.rows.some(x => x.type === '집합상가' && x.annual === 1155 && x.monthly === 96 && x.q_rate_pct === 0.96)), r1 && (r1.value || r1));
  check('①-2 1년 합이 없으면 분기 1% × 4 = 연 4% → 3억이면 연 1,200만(분기 값을 1년 값으로 쓰지 않음)', !K.roneRows || (ex1 && ex1.rows.some(x => x.type === '중대형상가' && x.rate_pct === 4 && x.annual === 1200 && /× 4/.test(x.rate_how))), ex1);
  /* ② 다가구 예시 — 소스 확인(자료 파일 없이) */
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'assets', 'assistant-tools.js'), 'utf8');
  check('② region_lease(다가구)에 price → example(매입가 × 수익률 중간값 = 연·월)', /example: ex, head/.test(src) && /price: \{ type: 'money' \} \},\n    async run\(a, E\) \{\n      if \(a\.kind === 'house'\)/.test(src));
  /* ③ 양도세 시나리오 */
  const seen = []; const TL = { NAMES: AT.NAMES, TOOLS: AT.TOOLS, run: async (c, E2) => { if (c.id === 'v2c') seen.push(c.args); return AT.run(c, E2); } };
  const gw = { chat: async (req, run) => ({ ok: true, text: '네.', results: [{ tool: 'transfer_tax', args: {}, r: await run('transfer_tax', { acqp: 20000, kind: 'land' }) }] }) };
  const r3 = await V2.create({ gw, E, TL }).handle('계획관리지역 땅 2억이면 양도세는 나중에 얼마나 나와? 5년 보유', null, {});
  const res3 = r3.trace.res[0];
  check('③ 팔 값 모름 → 1.2·1.5·2배 시나리오 3건(산 날은 5년 전 2021-12) · 필요경비 0 기준 밝힘', seen.length === 3 && seen.every(a => a.acq === '2021-12' && a.hh === 1 && a.exp === 0) && seen.map(a => a.salep).join() === '24000,30000,40000' && res3.why === 'need', { seen, res3 });
  /* ④ 순위표 관련성 */
  const tblR = { ok: true, value: { head: '상권 수익률' }, tbl: { cap: '상권 수익률 순위', head: ['순위·대상', '값'], rows: [['1. 강릉중부 집합상가', '4.1%'], ['2. 강원 집합상가', '3.8%']] } };
  const TL4 = { NAMES: AT.NAMES, TOOLS: AT.TOOLS, run: async () => tblR };
  const go4 = async txt => (await V2.create({ gw: { chat: async (req, run) => ({ ok: true, text: txt, results: [{ tool: 'nonres_rank', args: {}, r: await run('nonres_rank', {}) }] }) }, E, TL: TL4 }).handle('강릉 오피스텔 전세 얼마 받아?', null, {})).msgs[0].hy;
  const h4a = await go4('강릉 오피스텔 전세는 신규 14건 가운데 값 7,825만 원이에요.'), h4b = await go4('강릉중부 집합상가 소득수익률은 연 4.1%예요.');
  check('④ 답이 말하지 않는 순위표는 빼고, 말하면 붙임', !h4a.tbl && h4b.tbl && h4b.tbl.rows.length === 2, { a: h4a.tbl, b: !!h4b.tbl });
  /* ⑤ 내부 처리 문장 */
  const t5 = V2.tidy('부산 사하구 후보 20곳이에요. 도구가 반환한 목록에서는 15곳의 세부 정보를 확인할 수 있어 그중 먼저 정리했어요. 가격은 실거래 중간값이에요.');
  check('⑤ "도구가 반환한 목록… 15곳" 문장은 빼고 나머지는 그대로', !/도구가 반환/.test(t5) && /후보 20곳이에요/.test(t5) && /실거래 중간값이에요/.test(t5), t5);
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
