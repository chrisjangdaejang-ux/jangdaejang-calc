/* 표 범위 ≠ 질문 범위(대표 12/26 '시립대 근처 가장 비싼 아파트'에 서울 전체 순위 표) — '참고: 서울 전체'로 이름 붙임 · 근처로 좁힌 표는 그대로 */
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
async function go(q, args) { let k = 0;
  const res = { ok: true, value: { head: 'h', rows: ['1. 용산구 한남동 나인원한남'] }, tbl: { cap: '서울특별시 최근 거래가(총액) 높은 아파트 5곳', head: ['순위·단지', '최근 거래가'], rows: [['1. 용산구 한남동 나인원한남', '146억']] } };
  const TL = { NAMES: ['region_rank'], TOOLS: AT.TOOLS, run: async () => JSON.parse(JSON.stringify(res)) };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    if (!k++) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c0', name: 'region_rank', arguments: JSON.stringify(args) }] };
    return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '나인원한남이 146억이에요.' }; } });
  const r = await V2.create({ gw, E: {}, TL }).handle(q, null, { turns: [] }); return r.msgs[0].hy.tbl; }
(async () => {
  let tb = await go('시립대 근처 가장 비싼 아파트', { region: '서울', metric: 'hi' });
  t(tb && /^참고: 서울 전체 — /.test(tb.cap), '근처 질문 + 지역 전체 표 → 참고: 서울 전체', tb);
  tb = await go('시립대 근처 가장 비싼 아파트', { region: '동대문구', dongs: '전농동,답십리동', metric: 'hi' });
  t(tb && !/^참고:/.test(tb.cap), '근처로 좁힌 표는 그대로', tb);
  tb = await go('서울에서 가장 비싼 아파트', { region: '서울', metric: 'hi' });
  t(tb && !/^참고:/.test(tb.cap), '지역 전체를 물으면 그대로', tb);
  console.log(`v2-scope: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
