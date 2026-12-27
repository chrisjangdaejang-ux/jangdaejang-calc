/* 4회차 중대 오류 후보(AI 담당 12/27): 순위 목록 뒤 '그중' 이어 묻기는 직전 순위 줄 안에서(r1-3 — 목록 밖 제일오피스텔) */
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
(async () => {
  let plan = [], outs = [];
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    if (plan.length) { const c = plan.shift(); return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c' + plan.length, name: c[0], arguments: JSON.stringify(c[1]) }] }; }
    outs = (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output)); return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '답이에요.' }; } });
  const seen = [];
  const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => { seen.push(c.tool); return { ok: true, value: { head: '광주 오피스텔 2억 이하', rows: ['1. 북구 용봉동 가오피스텔 — 1억 9,000만 원', '2. 서구 치평동 나오피스텔 — 1억 8,500만 원'], total: 2 } }; } };
  const H = V2.create({ gw, E: { G }, TL });
  plan = [['nonres_rank', { kind: 'offi', region: '광주광역시', price_max: 20000, metric: 'hi' }]];
  const r1 = await H.handle('광주광역시 2억 이하 오피스텔 있어?', null, { turns: [] });
  const turns = [{ r: 'u', t: '광주광역시 2억 이하 오피스텔 있어?' }, { r: 'b', t: r1.msgs[0].hy.t }];
  plan = [['nonres_rank', { kind: 'offi', region: '광주광역시', price_max: 20000, metric: 'lo' }]];
  await H.handle('그중에 제일 싼 곳은 어디야?', null, { turns, users: ['광주광역시 2억 이하 오피스텔 있어?', '그중에 제일 싼 곳은 어디야?'] });
  const o = outs.find(z => z.why === 'use_cands');
  t(o && /직전 순위 목록/.test(o.value.cands) && /가오피스텔/.test(o.value.cands) && /나오피스텔/.test(o.value.cands), "순위 목록 뒤 '그중' → 새로 찾지 않고 직전 순위 줄 안에서(use_cands)", outs);
  t(seen.filter(x => x === 'nonres_rank').length === 1, '두 번째 턴에 순위 도구를 다시 실행하지 않음', seen);
  /* 단가 표기 출력 단계 막기 — '평당' → '3.3㎡당', '84㎡ 당첨'은 그대로 */
  t(V2.tidy('평당 2,000만 원이에요.') === '3.3㎡당 2,000만 원이에요.' && V2.tidy('1평당 500만 원') === '3.3㎡당 500만 원' && V2.tidy('전용 84㎡ 당첨 가점') === '전용 84㎡ 당첨 가점', "출력: '평당' → '3.3㎡당'");
  /* region_lease 대표값 = rep-core(신규 계약·기간 공통 규칙) */
  { const AV = require('../assets/asst-view.js'), TLm = require('../assets/trade-list.js');
    const sale = [], rent = []; for (let i = 0; i < 6; i++) sale.push({ dong: '가동', name: 'A', area: 60, amt: 20000 + i * 100, date: '202612' + String(10 + i) });
    for (let i = 0; i < 6; i++) rent.push({ dong: '가동', name: 'A', area: 60, dep: 15000 + i * 100, mon: 0, renew: '신규', date: '202612' + String(10 + i) });
    rent.push({ dong: '가동', name: 'A', area: 60, dep: 5000, mon: 0, renew: '갱신', date: '20261216' });
    sale.reverse(); rent.sort((a, b) => b.date.localeCompare(a.date));
    const E3 = { today: '2026-12-27', L: TLm, G, tradesFor: async k => /rent/.test(k) ? { sd: '서울특별시', gu: '강남구', dong: '가동', rows: rent, all: rent } : { sd: '서울특별시', gu: '강남구', dong: '가동', rows: sale, all: sale } };
    const r = await AT.TOOLS.region_lease.run({ kind: 'villa', region: '강남구', dong: '가동' }, E3), rows = (r.value && r.value.rows) || [];
    t(r.ok && rows.some(x => /전세 가운데값\(신규 계약\) — 1억 5,250만 원 — 6건 · 최근 3개월/.test(x)) && rows.some(x => /갱신 포함 — 참고/.test(x)), 'region_lease 전세 대표값 = 신규 계약 3개월(갱신 5,000만 원은 참고 줄)', rows); }
  console.log(`v2-crit5: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
