/* '여기 근처' 되묻기 + 'N평대 시세' 단지별 표 — node tools/asst-here-1229-test.js
   대표 12/29 21:56: 청담동에서 '여기 근처에 아파트 40평대 시세 알려 줘' → 예전 대화의 노원구로, 지역 중간값 한 줄만 답함.
   집예보는 휴대폰 위치를 받지 않으므로 짐작하지 않고 되묻고(AI 호출 0), 면적대 시세는 단지별 최근 거래를 함께 줌. */
'use strict';
const assert = require('assert'), path = require('path');
const A = f => require(path.join(__dirname, '..', 'assets', f));
const V2 = A('assistant-v2.js'), T = A('assistant-tools.js'), G = A('guide-core.js'), TL = A('trade-list.js');
global.JDJ_BJD = global.JDJ_BJD || A('bjd.json');
const S = [['11680', '강남구', '서울특별시'], ['11350', '노원구', '서울특별시'], ['26350', '해운대구', '부산광역시']].map(x => ({ code: x[0], name: x[1], sido: x[2] }));
const SD = [{ name: '서울특별시', short: '서울' }, { name: '부산광역시', short: '부산' }];
const U = t => ({ r: 'u', t }), B = (t, k) => ({ r: 'b', t, k });
let ok = 0, calls = 0; const T1 = async (n, f) => { try { await f(); ok++; } catch (e) { console.log('실패', n, e.message); process.exitCode = 1; } };
const gw = new Proxy({ state: { srvLive: true }, cfg: {} }, { get: (o, k) => (k in o ? o[k] : async () => { calls++; return { ok: false, why: 'budget' }; }) });
const h = V2.create({ gw, E: { G, sggList: S, sidoList: SD, today: '2026-12-29' }, TL: T });
const ask = async (t, turns, areas) => { calls = 0; const r = await h.handle(t, null, { turns: turns || [], users: (turns || []).filter(x => x.r === 'u').map(x => x.t), areas: areas || [] }).catch(() => null); const m = r && r.msgs && r.msgs[0] && r.msgs[0].hy; return { here: !!(m && m.here), m, calls }; };
(async () => {
  const Q = '여기 근처에 아파트 40평대 시세 알려 줘', NW = [U('노원구 아파트 시세 어때?'), B('노원구 답')];
  await T1('예전 대화의 노원구로 짐작하지 않음', async () => { const r = await ask(Q, NW, ['강남구']); assert(r.here && r.calls === 0); assert(/위치를 받지 않아서/.test(r.m.t) && !/노원구/.test(r.m.t)); assert.deepStrictEqual(r.m.quick.map(x => x[1]), ['방금 이야기한 서울 노원구', '관심 지역 강남구']); assert.strictEqual(r.m.quick[1][0], '^ai:강남구 근처에 아파트 40평대 시세 알려 줘'); });
  for (const q of [Q, '내 주변 빌라 전세 있어?', '지금 있는 곳 근처 오피스텔 월세', '현재 위치에서 가까운 아파트', '이곳 주변 시세 알려줘', '여기서 가까운 재건축 단지', '내가 있는 곳 근처 아파트 40평대 시세', '이 주변 아파트 시세', '여기 근처에 노원구랑 비슷한 아파트 시세 알려줘']) await T1('되물음: ' + q, async () => assert((await ask(q)).here));
  for (const q of ['여기 청담동인데 근처 아파트 40평대 시세', '강남구 청담동 근처 아파트 40평대 시세', '강남역 근처 아파트 시세', '은마아파트 주변 시세', '여기 압구정역 근처 아파트 시세', '이 동네 전세는?', '여기 전세는 얼마야?', '노원구 40평대 시세']) await T1('그대로 답: ' + q, async () => assert(!(await ask(q)).here));
  await T1("'나 지금 청담동에 있어' 뒤에는 묻지 않음", async () => assert(!(await ask('여기 근처 빌라 시세', [U('나 지금 청담동에 있어'), B('네')])).here));
  await T1('가진 집 이야기는 지금 있는 곳이 아님', async () => assert((await ask(Q, [U('나는 노원구에 아파트가 있어'), B('네')])).here));
  await T1("이어 묻는 '이 주변'은 그대로", async () => assert(!(await ask('이 주변 전세는?', [U('은마 시세'), B('답')])).here));
  /* 실제 V2 실행: AI 가 흐름 도구를 불러도 면적대 거래로 — const 재할당 예외가 나던 것(ChatGPT #976) */
  const LLM = A('llm-gateway.js');
  const run = async (q, region, tool, prev) => { const seen = [], outs = []; let k = 0;
    const T2 = { NAMES: Object.keys(T.TOOLS), TOOLS: T.TOOLS, run: async c => { seen.push({ tool: c.tool, args: c.args }); return { ok: true, tool: c.tool, value: { head: 'h' } }; } };
    const g2 = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
      (b.items || []).filter(it => it && it.type === 'function_call_output').forEach(it => outs.push(String(it.output || '')));
      return k++ ? { ok: true, live: true, tier: 'luna', model: 'x', won: 0, step: 'final', text: '답' } : { ok: true, live: true, tier: 'luna', model: 'x', won: 0, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c1', name: tool || 'price_trend', arguments: JSON.stringify(tool ? { q: region } : { region: region || '강남구 청담동' }) }] }; } });
    const r = await V2.create({ gw: g2, E: { G, sggList: S, sidoList: SD, today: '2026-12-29' }, TL: T2 }).handle(q, null, { turns: (prev || []).flatMap(p => [U(p), B('답')]), users: prev || [] }); return { calls: seen, outs, ok: !!(r && r.msgs && r.trace && !r.trace.v2fail) }; };
  await T1('40평대 매매 시세 → 면적대 거래(매매)', async () => { const r = await run('강남구 청담동 아파트 40평대 매매 시세'); assert(r.ok && r.calls.length, JSON.stringify(r)); const c = r.calls.find(x => x.tool === 'area_trades'); assert(c && c.args.deal === 'sale' && c.args.area_min === 90 && c.args.area_under === 125 && c.args.pyeong === 40 && c.args.dong === '청담동', JSON.stringify(r.calls)); });
  await T1('40평대 전세 시세 → 면적대 거래(전월세)', async () => { const r = await run('강남구 청담동 아파트 40평대 전세 시세'); assert(r.ok); assert.strictEqual(r.calls.find(x => x.tool === 'area_trades').args.deal, 'rent'); });
  for (const q of ['강남구 아파트 40평대 가격 오르고 있어?', '강남구 아파트 시세']) await T1('흐름·면적 없는 질문은 그대로: ' + q, async () => { const r = await run(q, '강남구'); assert.strictEqual(r.calls[0].tool, 'price_trend', JSON.stringify(r)); });
  await T1('기간을 말하면 그 기간으로', async () => { const r = await run('강남구 청담동 아파트 40평대 최근 6개월 시세'); assert.strictEqual(r.calls[0].tool, 'area_trades'); assert.strictEqual(r.calls[0].args.months, 6, JSON.stringify(r.calls)); });
  for (const [q, prev] of [['강남구 청담동 근처에 아파트 40평대 시세 알려 줘', []], ['청담동 근처 아파트 40평대 시세', ['노원구 아파트 시세']], ['여기 근처에 아파트 40평대 시세 알려 줘', ['노원구 시세', '지금 강남구 청담동에 있어']]]) await T1('AI 가 노원구로 불러도 노원구로 답하지 않음: ' + q, async () => { for (const [a, tool] of [['노원구 아파트 40평대 매매 시세', 'market_lookup'], ['노원구', undefined]]) { const r = await run(q, a, tool, prev); assert(!r.calls.some(c => /노원/.test(JSON.stringify(c.args))), JSON.stringify(r.calls)); assert(r.calls.some(c => /강남구/.test(c.args.region || '')) || /청담동|강남구/.test(r.outs.join()), JSON.stringify(r)); } });
  for (const [q, a, dong, gu] of [['강남구 청담동과 노원구 상계동 아파트 40평대 시세 비교', '강남구 청담동 아파트 40평대 매매 시세', '청담동', '강남구'], ['강남구 청담동과 노원구 상계동 아파트 40평대 시세 비교', '노원구 상계동 아파트 40평대 매매 시세', '상계동', '노원구'], ['강남구랑 노원구 아파트 40평대 시세 비교', '강남구 아파트 40평대 시세', undefined, '강남구'], ['강남구랑 노원구 아파트 40평대 시세 비교', '노원구 아파트 40평대 시세', undefined, '노원구']]) await T1('비교 질문은 부른 곳 그대로: ' + a, async () => { const c = (await run(q, a, 'market_lookup')).calls.find(x => x.tool === 'area_trades'); assert(c && new RegExp(gu).test(c.args.region) && c.args.dong === dong, JSON.stringify(c)); });
  for (const q of ['강남구 청담동 및 노원구 상계동 아파트 40평대 시세 비교', '강남구 청담동 노원구 상계동 아파트 40평대 시세', '강남구 청담동, 노원구 상계동 아파트 40평대 시세', '강남구 청담동이랑 노원구 상계동 중 아파트 40평대 시세 어디가 비싸?', '서울 강남구 청담동 그리고 노원구 상계동 아파트 40평대 시세']) for (const [a, dong] of [['강남구 청담동 아파트 40평대 매매 시세', '청담동'], ['노원구 상계동 아파트 40평대 매매 시세', '상계동']]) await T1(q + ' ← ' + dong, async () => { const c = (await run(q, a, 'market_lookup')).calls.find(x => x.tool === 'area_trades'); assert(c && c.args.dong === dong, JSON.stringify(c)); });
  const R = (name, dong, area, sup, amt, date, x) => Object.assign({ name, dong, jibun: '1', area, sup, amt, date, floor: 5, direct: 0 }, x || {});
  /* 실제 도구 → asst-view → trade-list (거래·공급만 가짜) */
  { const real = async (list, x) => { const keep = TL.rowsOf; TL.rowsOf = () => { const o = list.map((z, i) => R(z[0], z[4] || '청담동', z[2], z[1], z[3], ['20261210', '20261120', '20261105', '20261015', '20261010', '20261005'][i % 6])).sort((p, q) => (p.date < q.date ? 1 : -1)); return o; };
      try { return await T.run({ id: 'r', tool: 'area_trades', args: Object.assign({ kind: 'apt', deal: 'sale', region: '서울특별시 강남구', dong: '청담동', area_min: 90, area_under: 125, pyeong: 40 }, x || {}) }, { G, sggList: S, sidoList: SD, ix: { sgg: { 11680: { name: '강남구', sido: '서울특별시' } }, sido: [{ name: '서울특별시', short: '서울' }] }, loadAux: async () => ({}), today: '2026-12-29' }); } finally { TL.rowsOf = keep; } };
    await T1('전용 84·88㎡뿐이라도 공급 132·135㎡면 40평대로 답함', async () => { const r = await real([['가', 132, 84, 500000], ['가', 132, 84, 490000], ['나', 135, 88, 600000], ['나', 135, 88, 590000]]); assert(r.ok, JSON.stringify(r).slice(0, 300)); assert.strictEqual(r.value.by_danji.length, 2); assert(/54억 5,000만/.test(JSON.stringify(r.tradeTables[0].rows)), JSON.stringify(r.tradeTables[0].rows)); });
    await T1('공급 165·169㎡(50·51평형)뿐이면 40평대는 없다고', async () => { const r = await real([['가', 165, 114, 500000], ['가', 165, 114, 490000], ['나', 169, 116, 600000], ['나', 169, 116, 590000]]); assert(!r.ok && /40평대.*없어요/.test(r.value.head), JSON.stringify(r).slice(0, 300)); const r5 = await real([['가', 165, 114, 500000], ['가', 165, 114, 490000], ['나', 169, 116, 600000], ['나', 169, 116, 590000]], { area_min: 125, area_under: 150, pyeong: 50 }); assert(r5.ok && r5.value.by_danji.length === 2); });
    await T1('확인 안 된 거래가 섞이면 그 수를 밝힘', async () => { const r = await real([['가', 132, 84, 500000], ['나', 0, 100, 600000], ['다', 0, 60, 1], ['라', 117, 95, 2]]); assert(r.ok && /확인되지 않은 거래 1건/.test(r.value.head) && r.value.by_danji.length === 2, JSON.stringify(r.value).slice(0, 400)); });
    await T1('평형대를 안 말하고 전용면적만 말하면 예전 그대로', async () => { const r = await real([['가', 132, 84, 500000], ['나', 165, 114, 600000], ['다', 0, 100, 700000]], { pyeong: undefined }); assert(r.ok && r.value.by_danji.length === 2 && !/40평대/.test(r.value.head), JSON.stringify(r.value).slice(0, 300)); }); }
  await T1('같은 구 다른 동 조회를 막음', async () => { const r = await run('강남구 청담동 아파트 시세 알려 줘', '강남구 압구정동 아파트 매매 시세', 'market_lookup'); assert(!r.calls.length && /region_conflict/.test(r.outs.join()), JSON.stringify(r)); });
  await T1('뺀 동·옆 동네를 말한 질문은 그대로', async () => { for (const q of ['청담동 말고 압구정동 아파트 시세', '청담동이 아닌 옆 동네 아파트 시세']) assert((await run(q, '강남구 압구정동 아파트 시세', 'market_lookup')).calls.length, q); });
  await T1('같은 동은 막지 않음', async () => { for (const a of ['강남구 청담동 아파트 매매 시세', '청담동 시세', '강남구 아파트 시세']) assert((await run('강남구 청담동 아파트 시세 알려 줘', a, 'market_lookup')).calls.length, a); });
  await T1("'지금 노원구에 있지 않아'는 현재 위치가 아님", async () => { for (const u of ['지금 노원구에 있지 않아', '나 지금 노원구에 없어', '여기 노원구 아니야']) assert((await ask('여기 근처에 아파트 시세 알려 줘', [U(u), B('네')])).here, u); });
  await T1('면적 없는 시세도 다른 구 조회를 막음', async () => { const r = await run('청담동 아파트 시세', '노원구 아파트 시세', 'market_lookup', ['노원구 아파트 시세']); assert(!r.calls.length && /region_conflict/.test(r.outs.join()), JSON.stringify(r)); });
  await T1("이동 중('노원구로 가고 있어')은 현재 위치가 아님", async () => { for (const u of ['지금 노원구로 가고 있어', '지금 노원구 아파트를 알아보고 있어', '지금 노원구 아파트 보고 있는데']) assert((await ask(Q, [U(u), B('네')])).here, u); });
  await T1('시·도 전체는 바꾸지 않음', async () => assert.strictEqual((await run('서울 아파트 40평대 시세', '서울')).calls[0].tool, 'price_trend'));
  await T1('소식 카드를 두고 한 말', async () => assert(!(await ask('여기 근처 다른 단지도 알려줘', [B('은마 소식', 'card')])).here));
  /* 단지별 표 */
  const rows = [R('가', '청담동', 114, 138, 300000, '20261029'), R('가', '청담동', 114, 138, 280000, '20260301'), R('나', '청담동', 110, 0, 350000, '20260703', { direct: 1 }), R('다', '청담동', 95, 117, 200000, '20261001'), R('라', '청담동', 114, 138, 1, '20250101')];
  const b = T.bandDanji({ gu: '강남구', dong: '청담동', rows, all: rows }, '40평대', true, 40);
  await T1('단지별 최근 거래·건수·가운데값', async () => { assert.deepStrictEqual(b.rows, [['가\n42평형', '30억 원\n2026.10.29 · 5층', '2건\n29억 원'], ['나\n전용 110㎡ · 평형 확인 중', '35억 원\n2026.07.03 · 5층 · 직거래', '1건\n35억 원']]); assert(/2025\.10\.30~2026\.10\.29/.test(b.cap), b.cap); });
  await T1('35평형(다)은 40평대 표에서 빠지고, 1년 지난 거래(라)도 빠짐', async () => assert(!/다\(|라\(/.test(b.say.join())));
  await T1('평대를 안 말했으면 뺌 없이', async () => assert(T.bandDanji({ gu: '', rows, all: rows }, '', true).rows.length === 3));
  await T1('한 곳뿐이면 표를 만들지 않음', async () => assert.strictEqual(T.bandDanji({ rows: rows.slice(0, 2), all: rows }, '', true), null));
  await T1('확인된 평형과 확인 안 된 거래를 섞지 않음', async () => { const z = [R('가', '청담동', 114, 138, 300000, '20261210'), R('가', '청담동', 90, 0, 1000000, '20261218'), R('나', '청담동', 114, 138, 400000, '20261211')], x = T.bandDanji({ rows: z, all: z }, '', true, 40).rows; assert(x.some(r => r[0] === '가\n42평형' && /^30억 원/.test(r[1]) && /^1건\n30억 원/.test(r[2])), JSON.stringify(x)); assert(x.some(r => /^가\n전용 90㎡ · 평형 확인 중/.test(r[0]) && /^100억/.test(r[1]))); });
  await T1('전용 84㎡라도 공급 132㎡면 40평대, 확인 안 된 거래는 전용 범위로', async () => { const z = [R('가', '청담동', 84, 132, 500000, '20261210'), R('나', '청담동', 114, 138, 400000, '20261211'), R('다', '청담동', 84, 0, 1, '20261211'), R('라', '청담동', 95, 0, 2, '20261211')], n = T.bandDanji({ rows: z, all: z }, '', true, 40, { amin: 90, amax: 125 }).rows.map(r => r[0].split('\n')[0]).sort().join(); assert.strictEqual(n, '가,나,라'); });
  await T1('자료가 비어도 예외 없음', async () => { for (const x of [null, {}, { rows: [], all: [] }, { rows: rows.slice(0, 1) }]) assert.strictEqual(T.bandDanji(x, '', true, 40), null); });
  await T1('화면에 적는 평형과 같은 기준(공급 131㎡=40평형 포함, 164㎡=50평형 제외)', async () => { const z = [131, 138, 150, 164].map((sup, i) => R('단지' + sup, '청담동', 114, sup, 1000 * (i + 1), '20261215')); assert.deepStrictEqual(T.bandDanji({ rows: z, all: z }, '', true, 40).rows.map(r => r[0]).sort(), ['단지131\n40평형', '단지138\n42평형', '단지150\n45평형']); });
  console.log(`여기 근처·평형대 시세: 통과 ${ok}`); process.exit(process.exitCode || 0);
})();
