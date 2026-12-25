/* 먼저 보여 주고 나머지는 같은 화면에 이어 붙이기(대표 12/25 '10개 정도 먼저 보여주고 나머지는 불러오게') · node tools/v2-later-test.js
   ① 후보 찾기 결과에 아직 불러오는 지역(pending_n)이 있으면 답은 먼저, hy.later 를 붙이고 '불러오는 중' 한 줄
   ② later() = 같은 인자로 같은 도구를 다시(긴 대기) → 새 표·안내 글(AI 다시 부르지 않음) ③ 다음 턴 자료(ctx)도 새 결과로
   ④ 다 불러오지 못하면 남은 수를 밝힘 ⑤ pending 없으면 later 없음 ⑥ 화면(guide.js)이 later 결과로 같은 칸을 바꿔 그림(저장에 함수 없음) */
'use strict';
const V2 = require('../assets/assistant-v2.js'), AT = require('../assets/assistant-tools.js'), fs = require('fs'), path = require('path');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } else console.log('✓ ' + k); };
const row = i => ({ apt: '단지' + i, price: 50000 + i, area: 84 });
const mkTL = seq => { let k = 0; const calls = []; const bs = { args: AT.TOOLS.budget_search.args, run: async a => { calls.push(a); const v = seq[Math.min(k++, seq.length - 1)]; return { ok: true, value: v, tbl: { cap: '후보', head: ['단지'], rows: v.items.map(x => [x.apt]) } }; } };
  return { calls, TL: { TOOLS: Object.assign({}, AT.TOOLS, { budget_search: bs }), NAMES: AT.NAMES, run: c => bs.run(c.args) } }; };
(async () => {
  const first = { head: '서울 전세', total: 40, items: [0, 1, 2].map(row), pending_n: 9 }, full = { head: '서울 전세', total: 120, items: [0, 1, 2, 3, 4].map(row) };
  const M = mkTL([first, full]); const sent = [];
  const gw = { chat: async (req, run) => { sent.push(req); const results = []; if (sent.length === 1) results.push({ tool: 'budget_search', args: { deal: 'jeonse', region: '서울', max: 30000 }, r: await run('budget_search', { deal: 'jeonse', region: '서울', max: 30000 }) }); return { ok: true, text: '서울 전세 3억 이하 후보예요.', results }; } };
  const A = V2.create({ gw, E: {}, TL: M.TL, laterMs: 5 }); const r1 = await A.handle('서울 아파트 전세 3억 이하', null, { turns: [] }); const h = r1.msgs[0].hy;
  check('① 불러오는 지역이 있으면 hy.later + 불러오는 중 한 줄(답은 먼저)', typeof h.later === 'function' && /불러오는 중이에요/.test(h.t) && h.later_wait === 1, h.t);
  const u = await h.later();
  check('② later: 같은 인자로 같은 도구를 다시(긴 대기) → 새 표 5곳 + 안내 글로 바꿈', M.calls.length === 2 && M.calls[1].wait_ms === 5 && M.calls[1].region === '서울' && u.tbl.rows.length === 5 && /모두 불러와 아래 표를 다시 정리했어요\(후보 120곳 · 표 3 → 5곳\)/.test(u.t) && !/불러오는 중이에요/.test(u.t), u);
  check('② AI 는 다시 부르지 않음(비용 0)', sent.length === 1, sent.length);
  await A.handle('그중 제일 싼 곳은?', null, { turns: [{ r: 'u', t: '서울 아파트 전세 3억 이하' }, { r: 'b', t: u.t }] });
  check('③ 다음 턴 ctx 가 새 결과(단지4 포함)', /단지4/.test(sent[1].ctx || ''), (sent[1].ctx || '').slice(0, 300));
  { const M2 = mkTL([first, Object.assign({}, full, { pending_n: 2 })]); const gw2 = { chat: async (req, run) => ({ ok: true, text: '후보예요.', results: [{ tool: 'budget_search', args: { deal: 'jeonse', region: '경기' }, r: await run('budget_search', { deal: 'jeonse', region: '경기' }) }] }) };
    const r = await V2.create({ gw: gw2, E: {}, TL: M2.TL, laterMs: 5 }).handle('경기 전세', null, {}); const u2 = await r.msgs[0].hy.later();
    check('④ 그래도 남으면 남은 수를 밝힘', /아직 2곳은 불러오는 중/.test(u2.t), u2.t); }
  { const M3 = mkTL([full]); const gw3 = { chat: async (req, run) => ({ ok: true, text: '후보예요.', results: [{ tool: 'budget_search', args: { deal: 'sale', region: '강남구' }, r: await run('budget_search', { deal: 'sale', region: '강남구' }) }] }) };
    const r = await V2.create({ gw: gw3, E: {}, TL: M3.TL }).handle('강남 매매', null, {});
    check('⑤ 다 불러왔으면 later 없음', !r.msgs[0].hy.later && !/불러오는 중/.test(r.msgs[0].hy.t)); }
  const g = fs.readFileSync(path.join(__dirname, '..', 'assets', 'guide.js'), 'utf8');
  check('⑥ 화면: AI 답을 넣는 세 곳 모두 laterOf · later 결과로 같은 id 칸의 글·표·단추를 바꾸고 다시 그림 · 저장 전에 함수 지움', (g.match(/LOG\.push\(laterOf\(/g) || []).length === 3 && /const laterOf = m =>/.test(g) && /delete m\.hy\.later/.test(g) && /LOG\.findIndex\(x => x && x\.id === id\)/.test(g) && /save\(\); paint\(true\)/.test(g));
  const bs = fs.readFileSync(path.join(__dirname, '..', 'assets', 'asst-budget-search.js'), 'utf8');
  check('⑥ 후보 찾기 결과에 pending_n(아파트·비아파트·못 찾음 모두)', (bs.match(/pending_n:/g) || []).length >= 4);
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
