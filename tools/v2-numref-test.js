/* 숫자 참조 구조(시험 켜기 ?v2ref=1) — AI 가 {{r2.items.0.price|won}} 처럼 도구 칸을 가리키면 화면이 실제 값으로 · node tools/v2-numref-test.js
   배경(대표 12/25 검토): 5차 수익률 4.5% vs 5.8%·공실률 비교·#611 첫 문장 숫자 삭제 — 'AI 가 숫자를 손으로 옮기거나 다시 계산'해서 생긴 불일치를 구조로 막기 */
'use strict';
const LLM = require('../assets/llm-gateway.js'), V2 = require('../assets/assistant-v2.js'), AT = require('../assets/assistant-tools.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 700) : ''); } else console.log('✓ ' + k); };
const RES = [{ tool: 'budget_search', r: { ok: true, value: { total: 37, items: [{ apt: '가상A', price: 78900, jr_pct: 77.3, jeonse_med: 61000, gap_real: 17900 }, { apt: '가상B', price: 79800 }] } } },
  { tool: 'closing_costs', r: { ok: true, value: { cash: { gap: 17900, cash_with_acq: 20019, cash_with_all: 20463 }, acq_total: 2119, total: 2563 } } },
  { tool: 'comm_market', r: { ok: true, value: { compare: { word: '낮아요', diff: 4.4 } } } }];
(async () => {
  const a = LLM.numRefs('가상A 매매 중간값은 {{r1.items.0.price|won}}, 전세가율은 {{r1.items.0.jr_pct}}이에요. 취득세까지 {{r2.cash.cash_with_acq}}가 필요해요.', RES);
  check('① 금액(won)·비율(칸 이름으로 %)·중첩 칸(cash.cash_with_acq) 바꿈 · 금액 뒤 조사(가→이)', a.text === '가상A 매매 중간값은 7억 8,900만 원, 전세가율은 77.3%이에요. 취득세까지 2억 19만 원이 필요해요.' && a.n === 3 && !a.bad.length, a);
  const b = LLM.numRefs('후보는 {{r1.total|n}}곳이에요. 없는 칸 {{r1.items.5.price|won}}은 빠져야 해요. 공실률은 부산보다 {{r3.compare.diff}}%p {{r3.compare.word}}.', RES);
  check('② 없는 참조가 든 문장만 통째로 뺌 · 나머지는 바꿈(비교 말도 도구 값)', /후보는 37곳이에요\./.test(b.text) && !/없는 칸/.test(b.text) && /4\.4%p 낮아요/.test(b.text) && b.bad.length === 1, b);
  const c = LLM.numRefs('| 단지 | 매매 |\n|---|---|\n| 가상A | {{r1.items.0.price}} |\n| 가상C | {{r9.items.0.price}} |', RES);
  check('③ 표 칸도 바꿈 · 없는 참조가 든 줄은 뺌', /\| 가상A \| 7억 8,900만 원 \|/.test(c.text) && !/가상C/.test(c.text), c.text);
  const d = LLM.numRefs('참조 없는 답 3억 원.', RES);
  check('④ 참조가 없으면 글 그대로(numGuard 가 그대로 검사)', d.text === '참조 없는 답 3억 원.' && d.n === 0, d);

  /* ⑤ 게이트웨이: ref 를 켜면 도구 결과에 ref(r1…)가 붙고 최종 답 참조를 바꿔 숫자 검사 통과 · 끄면 ref 없음 */
  const run = async on => { const sent = []; let k = 0;
    const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => {
      if (b.action === 'llmStatus') return { ok: true, live: true }; sent.push(JSON.parse(JSON.stringify(b)));
      if (k++ === 0) return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c0', name: 'closing_costs', arguments: JSON.stringify({ price: 78900, own: 'none', jeonse: 61000, area: 142.1 }) }] };
      return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'final', text: on ? '전세 끼고 취득세까지 {{r1.cash.cash_with_acq|won}}이 필요해요.' : '전세 끼고 취득세까지 2억 19만 원이 필요해요.' }; } });
    const r = await gw.chat({ mode: 'v2', text: '취득세까지 포함하면? 무주택이에요', turns: [], today: '2026-12-25', tools: ['closing_costs'], ref: on ? 1 : undefined }, (nm, args) => AT.run({ id: 'x', tool: nm, args }, { L: require('../assets/loan-core.js'), T: require('../tax/tax-engine.js'), ADJ: require('../tax/adjusted-areas.js'), today: '2026-12-25' }));
    const outItem = (sent[1] && sent[1].items || []).find(x => x && x.type === 'function_call_output');
    return { r, sent, outItem }; };
  const on = await run(true), off = await run(false);
  const want = on.r.results && on.r.results[0].r.value.cash.cash_with_acq;
  check('⑤ 켜면 start.ref=1 · 도구 결과에 "ref":"r1"', on.sent[0].start && on.sent[0].start.ref === 1 && on.outItem && /"ref":"r1"/.test(on.outItem.output), { start: on.sent[0].start && on.sent[0].start.ref, out: on.outItem && on.outItem.output.slice(0, 80) });
  check('⑤ 최종 답의 참조를 도구 값으로 바꾸고 숫자 검사에서 빠지지 않음', on.r.ok && /취득세까지 2억 \d{1,4}만 원이 필요해요/.test(on.r.text) && want > 20000, { text: on.r.text, want });
  check('⑤ 끄면 ref 없음(지금 운영과 같음)', off.sent[0].start && off.sent[0].start.ref === undefined && off.outItem && !/"ref"/.test(off.outItem.output), off.outItem && off.outItem.output.slice(0, 80));

  /* ⑥ 서버 지시문: ref 1 일 때만 <숫자 참조> */
  const fs = require('fs'), src = fs.readFileSync(require('path').join(__dirname, 'agent-backend.gs'), 'utf8');
  const m = /function llmUserMsg\(s\) \{[\s\S]*?\n\}/.exec(src); const SITE_NAME = '집예보', LLM_MAX_TEXT = 600, LLM_TURNS = 6; // eslint-disable-line no-unused-vars
  const aiMask = (t, k) => String(t == null ? '' : t).slice(0, k || 1000), ymd = () => '2026-12-25'; // eslint-disable-line no-unused-vars
  const f = m ? eval('(' + m[0] + ')') : null; // eslint-disable-line no-eval
  const u1 = f ? f({ mode: 'v2', text: 'q', turns: [], ref: 1 }).content : '', u0 = f ? f({ mode: 'v2', text: 'q', turns: [] }).content : '';
  check('⑥ 서버: ref 1 이면 <숫자 참조> 규칙, 아니면 없음', /<숫자 참조>/.test(u1) && !/<숫자 참조>/.test(u0), { u1: u1.slice(0, 120), u0: u0.slice(0, 120) });
  void V2;
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
