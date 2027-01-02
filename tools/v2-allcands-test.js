/* '후보 전부 비교'가 6곳에서 멈추던 것 — closing_costs all=y 한 번으로 최근 후보 전부(최대 30곳) · node tools/v2-allcands-test.js
   ① 후보 12곳 → 12곳 전부 같은 도구 값(가격·면적·전세 대표값)으로 계산 ② 집 수 모르면 없음·1채·2채 이상 경우별, 말하면 그 경우만
   ③ 신규 전세 대표값 없는 후보는 갭 없이 취득세·부대비용 ④ 화면 표에 전부 ⑤ 다음 턴 자료에 후보 전부 계산 ⑥ 같은 턴 후보 찾기 뒤에도 작동 */
'use strict';
const V2 = require('../assets/assistant-v2.js'), AT = require('../assets/assistant-tools.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } else console.log('✓ ' + k); };
const L = require('../assets/loan-core.js'), T = require('../tax/tax-engine.js'), ADJ = require('../tax/adjusted-areas.js');
const E = { L, T, ADJ, today: '2026-12-25' };
const ITEMS = Array.from({ length: 12 }, (_, i) => ({ apt: '가상단지' + i, dong: '가상동', code: '28237', area: 84.5, price: 35000 + i * 500, jeonse_med: i === 11 ? undefined : 26000 + i * 300 }));
const BS = { args: AT.TOOLS.budget_search.args, run: async () => ({ ok: true, value: { head: '부평 후보', items: ITEMS }, tbl: { cap: '후보', head: ['단지'], rows: ITEMS.map(x => [x.apt]) } }) };
const TL = { NAMES: AT.NAMES, TOOLS: Object.assign({}, AT.TOOLS, { budget_search: BS }), run: c => c.tool === 'budget_search' ? BS.run(c.args) : AT.run(c, E) };
(async () => {
  let k = 0; const sent = [];
  const script = [[['budget_search', { deal: 'sale', region: '부평구', max: 40000 }]], [['closing_costs', { price: 35000, all: 'y' }]], [['closing_costs', { price: 35000, all: 'y', own: 'none' }]]];
  const gw = { chat: async (req, run) => { sent.push(req); const out = []; for (const [tl, a] of script[k++] || []) out.push({ tool: tl, args: a, r: await run(tl, a) }); return { ok: true, text: '정리했어요 ' + k + '.', results: out }; } };
  const A = V2.create({ gw, E, TL }); const turns = [];
  const ask = async q => { const r = await A.handle(q, null, { turns: turns.slice() }); turns.push({ r: 'u', t: q }, { r: 'b', t: r.msgs[0].hy.t }); return r; };
  await ask('인천 부평구 아파트 4억 이하 추천');
  const r2 = await ask('후보 전부 전세 끼고 사면 각각 얼마 필요해?');
  const tr2 = r2.trace.res; const v2 = r2.msgs[0].hy;
  check('① 후보 12곳 전부 계산(한 번의 도구 호출)', tr2.length === 1 && tr2[0].ok && v2.tbl && v2.tbl.rows.length === 12, { tr2, rows: v2.tbl && v2.tbl.rows.length });
  check('② 집 수 모르면 경우별 3가지(첫 표는 지금 집 없음 기준)', /지금 집 없음/.test(v2.tbl.cap), v2.tbl.cap);
  check('③ 대표값 없는 후보는 갭 없이 취득세·부대비용', v2.tbl.rows[11][2] === '대표값 없음' && v2.tbl.rows[11][3] === '-' && /취득세/.test(v2.tbl.rows[11][4]), v2.tbl.rows[11]);
  check('① 가격·전세는 후보 도구 값(가상단지3 매매 3억 6,500만·전세 2억 6,900만·갭 9,600만)', v2.tbl.rows[3][1] === '3억 6,500만 원' && v2.tbl.rows[3][2] === '2억 6,900만 원' && v2.tbl.rows[3][3] === '9,600만 원', v2.tbl.rows[3]);
  const r3 = await ask('무주택이야. 다시 보여줘');
  check('② 집 수를 말하면 그 경우만(무주택)', r3.msgs[0].hy.tbl && /지금 집 없음/.test(r3.msgs[0].hy.tbl.cap) && !/다른 경우/.test(r3.msgs[0].hy.tbl.cap), r3.msgs[0].hy.tbl && r3.msgs[0].hy.tbl.cap);
  check('⑤ 다음 턴 자료에 후보 전부 계산 요약', /후보 전부 계산\(도구 값\)[^\n]*가상단지11/.test(sent[2].ctx || ''), (sent[2].ctx || '').slice(0, 300));
  /* ⑥ 같은 턴에 후보 찾기 + 전부 계산 */
  let k2 = 0; const gw2 = { chat: async (req, run) => { k2++; const out = []; out.push({ tool: 'budget_search', args: {}, r: await run('budget_search', { deal: 'sale', region: '부평구', max: 40000 }) }); out.push({ tool: 'closing_costs', args: {}, r: await run('closing_costs', { price: 35000, all: 'y', own: 'none' }) }); return { ok: true, text: '네.', results: out }; } };
  const r6 = await V2.create({ gw: gw2, E, TL }).handle('부평 4억 이하 후보 전부 무주택 기준 전세 끼고 얼마?', null, {});
  check('⑥ 같은 턴 후보 찾기 뒤에도 후보 전부', r6.trace.res[1].ok && r6.trace.res[1].tool === 'closing_costs', r6.trace.res);
  /* ⑦ 전국 대화 N-9#2: 후보를 본 뒤 '2주택 되면 취득세는?' — own=one 이면 일시적 2주택 값 + 계속 보유(keep) 값 */
  let KEEP = null; { let k3 = 0; const gw3 = { chat: async (req, run) => { k3++; const out = []; out.push({ tool: 'budget_search', args: {}, r: await run('budget_search', { deal: 'sale', region: '부평구', max: 40000 }) }); const cr = await run('closing_costs', { price: 35000, all: 'y', own: 'one' }); KEEP = cr && cr.value && cr.value.rows; out.push({ tool: 'closing_costs', args: {}, r: cr }); return { ok: true, text: '네.', results: out }; } };
    const r7 = await V2.create({ gw: gw3, E, TL }).handle('지금 집 한 채 있는데 부평구 4억 이하 후보 사면 2주택 돼. 취득세는?', null, {});
    const v7 = r7.msgs[0].hy; const res7 = (r7.trace.res || [])[1];
    check('⑦ own=one 이면 rows 에 일시적 2주택 + 계속 보유 취득세(keep)', res7 && res7.ok && KEEP && KEEP.length === 12 && KEEP[0].by_own.one && KEEP[0].by_own.one.keep_acq_total > 0 && /지금 1채/.test(v7.tbl.cap), KEEP && KEEP[0]); }
  /* ⑧ 전국 대화 N-4#3: 상가 대화에서 주택담보대출(loan_limit) 카드 안 냄 */
  { const seen = []; const TLn = { NAMES: AT.NAMES, TOOLS: AT.TOOLS, run: async c => { seen.push(c.tool); return AT.run(c, E); } };
    const gw4 = { chat: async (req, run) => ({ ok: true, text: '네.', results: [{ tool: 'loan_limit', args: {}, r: await run('loan_limit', { price: 50000, income: 7000 }) }] }) };
    const r8 = await V2.create({ gw: gw4, E, TL: TLn }).handle('대출은 얼마나 나와? 연봉 7천', null, { turns: [{ r: 'u', t: '천안 상가 5억짜리 사면 취득세 얼마야?' }, { r: 'b', t: '2,300만 원이에요.' }] });
    check('⑧ 상가 대화의 대출 질문 → 주택 LTV 계산 안 함(gap)', seen.indexOf('loan_limit') < 0 && r8.trace.res[0].why === 'gap', { seen, res: r8.trace.res });
    const seen2 = []; const TLh = { NAMES: AT.NAMES, TOOLS: AT.TOOLS, run: async c => { seen2.push(c.tool); return AT.run(c, E); } };
    const r9 = await V2.create({ gw: gw4, E, TL: TLh }).handle('아파트 5억 사면 대출 얼마나 나와? 연봉 7천', null, {});
    check('⑧ 아파트 대출 질문은 막지 않음(주택 계산 경로 — 빠진 조건은 되묻기)', r9.trace.res[0].why !== 'gap', r9.trace.res); }
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
