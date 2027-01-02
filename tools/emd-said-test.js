/* 이번 말의 읍·면·동·리를 빠뜨리지 않기(asst-req emdSaid · assistant-v2) — node tools/emd-said-test.js (인터넷·AI 안 씀)
   2027-01-02: '애월읍 하귀1리'처럼 읍·면과 리를 함께 말하면 말없이 시·군 전체나 읍 전체로 조회하고, 화면이 덧붙이는 조회에서 말한 동이 빠지던 것.
   법정동 사전의 모든 동·읍·면을 함수로, 그 일부를 비서 전체 경로(가짜 AI·가짜 결과)로 봄. 실제 거래 자료는 쓰지 않음 */
'use strict';
const path = require('path'), A = f => require(path.join(__dirname, '..', 'assets', f)), B = global.JDJ_BJD = A('bjd.json'), Q = A('asst-req.js'), V2 = A('assistant-v2.js'), T = A('assistant-tools.js'), LLM = A('llm-gateway.js'), G = A('guide-core.js');
let ok = 0, bad = 0; const t = (n, c, x) => { if (c) ok++; else if (bad++ < 20) console.log('실패 ' + n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); };
const S = Object.keys(B.g).map(c => { const s = B.sd[c.slice(0, 2)] || []; return { code: c, name: B.g[c], sido: s[0], short: s[1] || '' }; }).filter(x => x.sido), SD = [...new Map(S.map(x => [x.sido, { name: x.sido, short: x.short }])).values()];
const say = (s, c) => Q.emdSaid(s, [c], B).map(x => x.dong);
S.forEach(s => (B.d[s.code] || []).forEach(d => { if (d.length < 2) return; const gu = `${s.sido} ${s.name}`, em = /(읍|면)$/.test(d), eq = (q, w) => { const r = say(q, s.code); t(q, r.length === w.length && r.every((x, i) => x === w[i]), r); };
  eq(`${gu} ${d} 땅 시세`, [d]); eq(`${gu} ${d}에서 제일 싼 빌라는?`, [d]); eq(`${d} 말고 ${gu} 전체 시세`, []); if (em) { eq(`${gu} ${d} 가상1리 땅 시세`, [`${d} 가상1리`]); eq(`${gu} ${d} 가상리는?`, [`${d} 가상리`]); } }));
t('사전에 없는 말은 동으로 읽지 않음', !say('광진구 상가 활동이 많은 곳', '11215').length && !say('목동신시가지 7단지', '11470').length);
async function go(q, calls) { let n = 0; const ran = [], outs = [], TL = { NAMES: Object.keys(T.TOOLS), TOOLS: T.TOOLS, checkCall: T.checkCall, run: async c => { ran.push([c.tool, Object.assign({}, c.args), c.id]); return { ok: true, value: { head: '결과', rows: ['1. 가'], total: 3 } }; } };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; (b.items || []).forEach(x => x.type === 'function_call_output' && outs.push(x.output)); const c = calls[n++]; return c ? { ok: true, live: true, tier: 'luna', model: 'x', won: 0, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'e' + n + '_' + ok, name: c[0], arguments: JSON.stringify(c[1]) }] } : { ok: true, live: true, tier: 'luna', model: 'x', won: 0, step: 'final', text: '찾아봤어요.' }; } });
  await V2.create({ gw, retryMs: 0, E: { G, sggList: S, sidoList: SD, today: '2026-12-31' }, TL }).handle(q, null, { turns: [], users: [] }); return { ran, outs: outs.join(' ') }; }
(async () => { let i = 0; const TOOL = [['area_trades', '땅 시세 알려줘', { kind: 'land', deal: 'sale' }], ['nonres_rank', '가장 비싼 땅 알려줘', { kind: 'land', metric: 'hi' }], ['area_trades', '상가 매매 시세 알려줘', { kind: 'shop', deal: 'sale' }]];
  for (const s of S) { const L = (B.d[s.code] || []).filter(d => d.length > 1), E = L.filter(d => /(읍|면)$/.test(d)), d = (i % 2 && E.length ? E : L)[i % ((i % 2 && E.length ? E : L).length)]; if (!d) continue; const em = /(읍|면)$/.test(d), full = em ? `${d} 가상1리` : d, gu = `${s.sido} ${s.name}`, [tool, w, base] = TOOL[i++ % 3], q = `${gu} ${full} ${w}`, key = em ? '가상1리' : d, has = x => `${x[1].region || ''} ${x[1].dong || ''}`.indexOf(key) >= 0;
    let r = await go(q, [[tool, Object.assign({}, base, { region: gu, dong: full })]]); t(`${q} — 바른 조회와 덧붙은 조회 모두 그 곳까지`, r.ran.length && r.ran.every(has), r.ran);
    if (em) { r = await go(q, [[tool, Object.assign({}, base, { region: `${gu} ${full}` })]]); t(`${q} — 지역 글 끝의 리를 떼지 않음`, r.ran.length && r.ran.every(has), r.ran); }
    const w0 = [tool, Object.assign({}, base, { region: gu })]; r = await go(q, [w0, w0, w0]); t(`${q} — 빠뜨린 조회는 되풀이해도 돌려줌`, !r.ran.length && r.outs.indexOf(key) >= 0, r.ran);
    r = await go(`${gu} ${w}`, [w0]); t(`${gu} ${w} — 동을 말하지 않았으면 그대로`, r.ran.some(x => x[2] === 'v2') && r.ran.every(x => !x[1].dong), r.ran); }
  console.log(`말한 읍·면·동·리: 통과 ${ok}, 실패 ${bad}`); process.exit(bad ? 1 : 0); })();
