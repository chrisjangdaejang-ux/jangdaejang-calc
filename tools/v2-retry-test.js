/* v2 실패 때 대체 순서 시험 — ① 같은 v2 한 번 더(짧게 쉬고) ② 다른 모델(luna↔sol)로 v2 ③ 그래도 안 되면 예전 경로(v1). 한도·예산 실패는 바로 v1.
   시도마다 원인 코드(why·srv·tier)를 trace.v2try 에. 실행: node tools/v2-retry-test.js */
'use strict';
const V2 = require('../assets/assistant-v2.js'), AT = require('../assets/assistant-tools.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } else console.log('✓ ' + k); };
const legacy = { handle: async () => ({ msgs: [{ who: 'bot', hy: { t: 'v1 답' } }], trace: {} }) };
const mk = outs => { const seen = []; return { seen, gw: { chat: async req => { seen.push(req.tier || ''); const x = outs[Math.min(seen.length - 1, outs.length - 1)]; return typeof x === 'function' ? x(req) : x; } } }; };
(async () => {
  { const F = mk([{ ok: false, why: 'fail', srv: '503', tier: 'luna', won: 0.5 }, { ok: true, text: '두 번째에 성공했어요.', tier: 'luna', won: 1 }]);
    const r = await V2.create({ gw: F.gw, E: {}, TL: AT, legacy, retryMs: 0 }).handle('강남구 시세', null, {});
    check('① 서버 오류 → 같은 v2 한 번 더 → 성공(v1 로 안 감)', r.msgs && r.msgs[0].hy.v2 === 1 && /두 번째/.test(r.msgs[0].hy.t) && F.seen.length === 2, { seen: F.seen, r: r.trace });
    check('① 원인 기록(trace.v2try: fail 503 → ok) · 비용은 두 시도 합', r.trace.v2try && r.trace.v2try[0].why === 'fail' && r.trace.v2try[0].srv === '503' && r.trace.v2try[1].why === 'ok' && r.trace.won === 1.5, r.trace); }
  { const F = mk([{ ok: false, why: 'timeout', tier: 'luna' }, { ok: false, why: 'timeout', tier: 'luna' }, { ok: true, text: '다른 모델로 답했어요.', tier: 'sol' }]);
    const r = await V2.create({ gw: F.gw, E: {}, TL: AT, legacy, retryMs: 0 }).handle('강남구 시세', null, {});
    check('② 두 번 시간 초과 → 다른 모델(sol)로 v2 성공', r.msgs && r.msgs[0].hy.v2 === 1 && F.seen.length === 3 && F.seen[2] === 'sol', F.seen); }
  { const F = mk([{ ok: false, why: 'rounds', tier: 'sol' }]);
    const r = await V2.create({ gw: F.gw, E: {}, TL: AT, legacy, retryMs: 0 }).handle('강남구 시세', null, {});
    check('③ 세 번 다 실패 → v1 답 없이 실패 안내 하나([다시 시도]) · 다른 모델은 luna · 시도 기록 3건', r.msgs && r.msgs.length === 1 && r.msgs[0].hy.fail === 1 && !/v1 답/.test(JSON.stringify(r.msgs)) && r.msgs[0].hy.quick && F.seen.length === 3 && F.seen[2] === 'luna' && r.trace.v2fail === 'rounds' && r.trace.v2try.length === 3, { seen: F.seen, tr: r.trace }); }
  { const F = mk([{ ok: false, why: 'day', tier: 'luna' }]);
    const r = await V2.create({ gw: F.gw, E: {}, TL: AT, legacy, retryMs: 0 }).handle('강남구 시세', null, {});
    check('④ 하루 한도(day)는 다시 부르지 않음(비용 보호) · 한도 안내(다시 시도 없음) · v1 답 없음', F.seen.length === 1 && r.trace.v2fail === 'day' && r.msgs[0].hy.fail === 1 && !r.msgs[0].hy.quick && /한도/.test(r.msgs[0].hy.t), F.seen); }
  { let runs = 0; const TL = { NAMES: ['recent_trades'], TOOLS: AT.TOOLS, run: async () => { runs++; return { ok: true, value: { price: 1 }, basis: ['b'] }; } };
    let k = 0; const gw = { chat: async (req, run) => { k++; for (let i = 0; i < 5; i++) await run('recent_trades', { danji: { code: '11680', dong: '역삼동', apt: 'A' + i } }); return k === 1 ? { ok: false, why: 'fail' } : { ok: true, text: '정리했어요.' }; } };
    const r = await V2.create({ gw, E: {}, TL, legacy, retryMs: 0 }).handle('5곳 시세', null, {});
    check('⑤ 재시도 때 한 턴 조회 제한(5회)·도구 기록을 새로 시작(앞 시도 결과가 섞이지 않음)', runs === 10 && r.trace.tools.length === 5, { runs, tools: r.trace.tools }); }
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
