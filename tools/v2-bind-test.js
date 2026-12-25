/* 후보 값 묶기·사용자 말의 동 채우기(7차 운영 12/25 반례) · node tools/v2-bind-test.js
   ① V-G1#3: 3번째 턴에 AI 가 엑스포 매매가 대신 예산 6억(60000)을 넣음 → 이 대화 후보의 도구 값(53600)으로
   ② 부대비용 전세: 후보 대표값(jeonse_med)으로 · 대표값 없고 사례 1건 값이면 뺌 ③ 사용자가 이번 문장에 금액을 말하면 바꾸지 않음
   ④ 다음 턴 자료에 '이 대화의 후보' 요약(이름·가격·면적·전세 대표값)이 두 턴 뒤에도 남음
   ⑤ V-G2#1: '부산 해운대구 좌동' 인데 AI 가 region 해운대구만 → dong 좌동 채움 · 다른 구의 동이면 안 채움 */
'use strict';
const V2 = require('../assets/assistant-v2.js'), AT = require('../assets/assistant-tools.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } else console.log('✓ ' + k); };
const ITEMS = [{ apt: '엑스포', dong: '전민동', code: '30200', area: 116.4, price: 53600, jeonse_med: 33000 }, { apt: '한빛', dong: '어은동', code: '30200', area: 117.3, price: 54500, jeonse_one: { dep: 30000, date: '20261101' } }];
(async () => {
  const seen = [];
  const TL = { NAMES: AT.NAMES, TOOLS: Object.assign({}, AT.TOOLS, { budget_search: Object.assign({}, AT.TOOLS.budget_search, { run: async a => { seen.push(Object.assign({ tool: 'budget_search' }, a)); return { ok: true, value: { head: '유성구', items: ITEMS } }; } }) }),
    run: async c => { seen.push(Object.assign({ tool: c.tool }, c.args)); return c.tool === 'budget_search' ? TL.TOOLS.budget_search.run(c.args) : { ok: true, value: { total: 1 } }; } };
  const script = [[['budget_search', { deal: 'sale', region: '유성구', max: 60000 }]], [['closing_costs', { price: 53600, own: 'none', apt: '엑스포', jeonse: 33000 }]],
    [['closing_costs', { price: 60000, own: 'none', apt: '엑스포', jeonse: 33000, area: 116.4 }], ['closing_costs', { price: 60000, own: 'none', apt: '한빛', jeonse: 30000 }], ['acq_tax', { price: 60000, houses: 1, apt: '엑스포' }]],
    [['closing_costs', { price: 70000, own: 'none', apt: '엑스포' }]]];
  let k = 0; const sent = [];
  const gw = { chat: async (req, run) => { sent.push(req); const out = []; for (const [tl, a] of script[k++] || []) out.push({ tool: tl, args: a, r: await run(tl, a) }); return { ok: true, text: '정리했어요 ' + k + '.', results: out }; } };
  const A = V2.create({ gw, E: {}, TL }); const turns = [];
  const ask = async q => { const r = await A.handle(q, null, { turns: turns.slice() }); turns.push({ r: 'u', t: q }, { r: 'b', t: r.msgs[0].hy.t }); return r; };
  await ask('대전 유성구 6억 이하 아파트 추천'); await ask('무주택이에요. 전세 끼고 사면 얼마 있어야 해?'); seen.length = 0;
  await ask('부대비용까지 다 넣으면? 지금 집은 없어요');
  const cE = seen.find(x => x.tool === 'closing_costs' && x.apt === '엑스포'), cH = seen.find(x => x.tool === 'closing_costs' && x.apt === '한빛'), aE = seen.find(x => x.tool === 'acq_tax');
  check('① 예산 6억 대신 후보 도구 값(엑스포 5억 3,600만)', cE && cE.price === 53600 && aE && aE.price === 53600 && aE.apt === undefined, { cE, aE });
  check('② 전세: 대표값 그대로(엑스포 33000) · 대표값 없고 사례 1건 값(한빛 30000)이면 뺌 · 면적 채움', cE.jeonse === 33000 && cH && cH.price === 54500 && cH.jeonse === undefined && cH.area === 117.3, { cE, cH });
  check('④ 두 턴 뒤 다음 턴 자료에도 후보 요약(엑스포 53600·한빛 54500)', /이 대화의 후보[^\n]*엑스포[^\n]*53600[^\n]*한빛[^\n]*54500/.test(sent[2].ctx || ''), (sent[2].ctx || '').slice(0, 300));
  seen.length = 0; await ask('엑스포를 7억에 사면 부대비용은?');
  const c4 = seen.find(x => x.tool === 'closing_costs');
  check('③ 사용자가 이번 문장에 금액(7억)을 말하면 그 값 그대로', c4 && c4.price === 70000, c4);

  /* ⑤ 동 채우기 */
  const s2 = []; const TL2 = { NAMES: AT.NAMES, TOOLS: AT.TOOLS, run: async c => { s2.push(Object.assign({}, c.args)); return { ok: true, value: { head: 'x', items: [] } }; } };
  const go = async (q, a) => { s2.length = 0; await V2.create({ gw: { chat: async (req, run) => ({ ok: true, text: '네.', results: [{ tool: 'budget_search', args: a, r: await run('budget_search', a) }] }) }, E: {}, TL: TL2 }).handle(q, null, {}); return s2[0] || {}; };
  const d1 = await go('부산 해운대구 좌동 5억으로 살 아파트', { deal: 'sale', region: '해운대구', max: 50000 });
  check('⑤ 사용자 말의 동(좌동)을 AI 가 빼면 채움', d1.dong === '좌동', d1);
  const d2 = await go('부산 해운대구 좌동 5억으로 살 아파트', { deal: 'sale', region: '수영구', max: 50000 });
  check('⑤ AI 가 다른 구를 골랐으면 그 구에 없는 동은 채우지 않음', !d2.dong, d2);
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
