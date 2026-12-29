/* 조건 계약(asst-contract) — 전국 시·군·구·법정동 전부에 같은 규칙이 통하는지. node tools/asst-contract-test.js */
'use strict';
const assert = require('assert'), path = require('path'), A = f => require(path.join(__dirname, '..', 'assets', f));
const C = A('asst-contract.js'), V2 = A('assistant-v2.js'), T = A('assistant-tools.js'), LLM = A('llm-gateway.js'), G = A('guide-core.js'), B = global.JDJ_BJD = A('bjd.json');
const S = Object.keys(B.g).map(c => { const sd = B.sd[c.slice(0, 2)] || []; return { code: c, name: B.g[c], sido: sd[0], short: sd[1] || '' }; }).filter(x => x.sido), SD = [...new Map(S.map(x => [x.sido, { name: x.sido, short: x.short }])).values()];
let ok = 0, bad = 0; const t = (c, n, x) => { if (c) ok++; else { bad++; if (bad < 25) console.log('실패', n, x === undefined ? '' : JSON.stringify(x).replace(/.*"ok\\+":/, "").slice(0, 300)); } };
/* 실제 V2 → 상담 연결 → 도구에 들어간 조건 */
const run = async (q, calls, prev, here) => { const seen = [], outs = []; let k = 0, defs = null; const T2 = { NAMES: Object.keys(T.TOOLS), TOOLS: T.TOOLS, run: async c => { seen.push([c.tool, c.args]); return { ok: true, tool: c.tool, value: { head: 'h' } }; } };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; defs = defs || b.tools; (b.items || []).forEach(it => { if (it && it.type === 'function_call_output') outs.push(String(it.output || '')); }); const c = calls[k++];
    return c ? { ok: true, live: true, tier: 'luna', model: 'x', won: 0, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c' + k, name: c[0], arguments: JSON.stringify(c[1]) }] } : { ok: true, live: true, tier: 'luna', model: 'x', won: 0, step: 'final', text: '답이에요.' }; } });
  await V2.create({ gw, lean: true, E: { G, sggList: S, sidoList: SD, today: '2026-12-30' }, TL: T2 }).handle(q, null, { turns: (prev || []).flatMap(p => [{ r: 'u', t: p }, { r: 'b', t: '답' }]), users: prev || [], here }); return { seen, outs: outs.join('\n'), defs }; };
(async () => {
  { const r = await run('안녕', []), d = r.defs || [], rg = d.filter(x => x.parameters.properties.place_src); t(rg.length >= 40, '지역 받는 모든 도구에 출처 칸', rg.length); t(d.every(x => JSON.stringify(x.parameters).length < 3000), '도구 크기 한도'); t(d.filter(x => x.parameters.properties.region).every(x => x.parameters.required.includes('place_src')), '출처는 꼭 적음'); }
  /* 전국: 시·군·구마다 ① 맞게 부르면 통과 ② 다른 시·도 지역으로 부르면 막힘 ③ 지금 있는 곳인데 앞 대화 지역으로 부르면 막힘 — 유형을 돌아가며 */
  const KD = [['area_trades', 'apt'], ['area_trades', 'villa'], ['area_trades', 'offi'], ['area_trades', 'shop'], ['area_trades', 'building'], ['area_trades', 'land'], ['area_trades', 'house'], ['area_trades', 'factory'], ['nonres_rank', 'shop'], ['price_trend', '']];
  for (let i = 0; i < S.length; i++) { const g = S[i], full = `${g.sido} ${g.name}`, w = S[(i + 97) % S.length], other = w.sido === g.sido ? S.find(x => x.sido !== g.sido) : w, [tool, kind] = KD[i % KD.length], a = r => Object.assign({ region: r }, kind ? { kind } : {}, tool === 'nonres_rank' ? { metric: 'lo' } : {});
    let r = await run(`${full} 시세 알려줘`, [[tool, Object.assign(a(full), { place_src: 'now', place_said: full })]], [`${other.sido} ${other.name} 어때?`]); t(r.seen.length === 1, '맞는 지역 통과 ' + full, r.outs);
    r = await run(`${full} 시세 알려줘`, [[tool, Object.assign(a(`${other.sido} ${other.name}`), { place_src: 'now', place_said: full })]], []); t(!r.seen.length && /place_conflict/.test(r.outs), `다른 지역 막음 ${full} ← ${other.name}`, r.seen);
    r = await run('여기 근처 시세 알려줘', [[tool, Object.assign(a(`${other.sido} ${other.name}`), { place_src: 'here', place_said: '' })], [tool, Object.assign(a(`${other.sido} ${other.name}`), { place_src: 'here', place_said: '' })]], [`${other.sido} ${other.name} 어때?`]); t(!r.seen.length && /need_place/.test(r.outs), '지금 있는 곳을 앞 지역으로 채우지 않음(두 번 불러도) ' + other.name, r.seen); }
  /* 전국 법정동: 사전에서 한 곳으로 정해지는 동 이름만 말해도 다른 구로 부르면 막힘 */
  { const D = (Array.isArray(B.d) ? B.d : Object.entries(B.d)), cnt = {}; D.forEach(([c, L]) => L.forEach(d => { cnt[d] = (cnt[d] || 0) + 1; })); let n = 0, miss = 0; const V = V2.create({ gw: {}, E: { G, sggList: S, sidoList: SD } });
    for (const [c, L] of D) for (const d of L.filter(x => cnt[x] === 1 && /동$/.test(x)).slice(0, 2)) { const g = S.find(x => x.code === String(c)); if (!g) continue; const o = S.find(x => x.sido !== g.sido); n++;
      const r = await run(`${d} 아파트 시세`, [['area_trades', { kind: 'apt', region: `${o.sido} ${o.name}`, place_src: 'now', place_said: d }]], []); if (r.seen.length) miss++; }
    t(n > 150 && miss === 0, `동 이름만 말한 질문 ${n}곳에서 엉뚱한 구 조회 막음`, { n, miss }); console.log(`전국 동 이름 ${n}곳, 놓친 곳 ${miss}`); }
  /* 출처를 지어낸 경우 */
  { const R = '서울특별시 강남구'; for (const [n, x] of [['말하지 않은 글', { place_src: 'now', place_said: '강남구' }], ['출처 없음', {}], ['앞 대화라고 했는데 없음', { place_src: 'before', place_said: '강남구' }], ['none 인데 지역을 넣음', { place_src: 'none' }]]) { const r = await run('아파트 시세 알려줘', [['price_trend', Object.assign({ region: R }, x)]], ['노원구 어때?']); t(!r.seen.length, n, r.seen); }
    const r = await run('전세는?', [['area_trades', { kind: 'apt', deal: 'rent', region: '서울특별시 노원구', place_src: 'before', place_said: '노원구' }]], ['노원구 아파트 어때?']); t(r.seen.length === 1, '앞 대화를 이어 묻는 말은 통과', r.outs);
    const h = await run('여기 근처 시세', [['area_trades', { kind: 'apt', region: R, dong: '청담동', place_src: 'here' }]], ['노원구 어때?'], '서울특별시 강남구 청담동'); t(h.seen.length === 1, '현재 위치를 받은 경우 통과', h.outs);
    const h2 = await run('여기 근처 시세', [['area_trades', { kind: 'apt', region: '서울특별시 노원구', place_src: 'here' }]], ['노원구 어때?'], '서울특별시 강남구 청담동'); t(!h2.seen.length, '현재 위치와 다른 곳으로 부르면 막음', h2.seen); }
  /* 면적 기준: 9번 고치던 공급·전용 비교를 칸 하나로 */
  { const P = { kind: 'apt', region: '서울특별시 강남구', dong: '청담동', place_src: 'now', place_said: '청담동' }, q = '강남구 청담동 아파트 40평대 최근 3개월과 전용 90㎡ 이상 125㎡ 미만 최근 1년 비교', go = async L => (await run(q, L.map(x => ['area_trades', Object.assign({}, P, x)]))).seen.map(x => [x[1].pyeong || 0, x[1].area_min || 0]);
    assert.deepStrictEqual(await go([{ area_min: 90, area_under: 125 }, { area_min: 90, area_under: 125 }, { pyeong: 40 }]), []); ok++; assert.deepStrictEqual(await go([{ area_basis: 'supply', pyeong: 40, months: 3 }, { area_basis: 'exclusive', area_min: 90, area_under: 125, months: 12 }]), [[40, 0], [0, 90]]); ok++;
    assert.deepStrictEqual(await go([{ area_basis: 'supply', area_min: 90 }, { area_basis: 'exclusive', pyeong: 40 }]), []); ok++; assert.deepStrictEqual(await go([{ area_basis: 'exclusive', pyeong: 40, area_min: 90, area_under: 125 }, { area_basis: 'supply', pyeong: 40, area_min: 90 }, { area_said: '40평대' }]), []); ok++; }
  /* 'N평' 하나는 py, 'N평대'는 pyeong — 말한 수와 다르면 조회하지 않음. 도구 역할(값·순위·분위기)은 설명 맨 앞 */
  { const P = { kind: 'apt', region: '서울특별시 마포구', place_src: 'now', place_said: '마포구', area_basis: 'supply' }, go = async (q, x) => (await run(q, [['area_trades', Object.assign({}, P, x)]])).seen.map(y => y[1].py || y[1].pyeong);
    for (const n of [18, 21, 24, 25, 32, 33, 34, 43, 52, 60]) { const q = `마포구 ${n}평 아파트 시세`; t((await go(q, { py: n, area_said: `${n}평` }))[0] === n, `${n}평 그대로`); t(!(await go(q, { pyeong: Math.floor(n / 10) * 10, area_said: `${n}평` })).length, `${n}평을 평대로 바꾸면 막음`); }
    for (const n of [20, 30, 40]) { const q = `마포구 ${n}평대 아파트 시세`; t((await go(q, { pyeong: n, area_said: `${n}평대` }))[0] === n, `${n}평대`); t(!(await go(q, { py: 34, area_said: `${n}평대` })).length, `${n}평대를 다른 수로`); }
    t((await go('마포구 30평대랑 40평대 비교', { pyeong: 40, area_said: '30평대랑 40평대' }))[0] === 40, '두 평형을 함께 말한 글');
    const d = (await run('안녕', [])).defs, D = n => d.find(x => x.name === n); t(/^【역할】/.test(D('area_trades').description) && /기본 도구/.test(D('area_trades').description), '값 도구 역할'); t(/순위만/.test(D('nonres_rank').description) && /금액이 없음/.test(D('market_temp').description), '순위·분위기 도구 역할');
    t(!!D('area_trades').parameters.properties.py && !LLM.toolDefs(T).find(x => x.name === 'area_trades').parameters.properties.py, 'py 칸은 새 구조에만'); }
  /* ChatGPT #597 지적 */
  { const X = (o) => Object.assign({ kind: 'apt', deal: 'sale' }, o), N1 = { region: '서울특별시 노원구' }, Q = '청담동 아파트 40평대 알려줘', pv = ['노원구 아파트 시세'];
    for (const [n, x] of [['이번 질문에 새 지역이 있는데 앞 지역 사용', X(Object.assign({ place_src: 'before', place_said: '노원구' }, N1))], ['지명이 아닌 근거', X(Object.assign({ place_src: 'now', place_said: '아파트' }, N1))], ['같은 구 다른 동', X({ region: '서울특별시 강남구', dong: '역삼동', place_src: 'now', place_said: '청담동' })], ['동을 빼고 구 전체로', X({ region: '서울특별시 강남구', place_src: 'now', place_said: '청담동' })], ['말한 면적을 빠뜨림', X({ region: '서울특별시 강남구', dong: '청담동', place_src: 'now', place_said: '청담동', area_said: '40평대' })]]) { const r = await run(Q, [['area_trades', x]], pv); t(!r.seen.length, n, r.seen); }
    for (const x of [{ q: '노원구 아파트 시세', place_src: 'none' }, { q: '노원구 아파트 시세', place_src: 'here' }]) { const r = await run('여기 근처 시세', [['market_lookup', x]], pv); t(!r.seen.length, '지역을 글(q)로 받는 도구 ' + x.place_src, r.seen); }
    { const r = await run('불당동 아파트 작년보다 올랐어?', [['price_trend', { region: '충청남도 천안시 서북구', place_src: 'now', place_said: '불당동' }]]); t(r.seen.length === 1 && /전체 값이에요/.test(r.outs) && /불당동/.test(r.outs), '구 전체 자료를 동 값처럼 말하지 않게 알림', r.outs); }
    const g = await run(Q, [['area_trades', X({ region: '서울특별시 강남구', dong: '청담동', place_src: 'now', place_said: '청담동', area_said: '40평대', area_basis: 'supply', pyeong: 40 })]], pv); t(g.seen.length === 1, '모두 맞으면 통과', g.outs); }
  console.log(`조건 계약: 통과 ${ok}, 실패 ${bad}`); process.exit(bad ? 1 : 0);
})();
