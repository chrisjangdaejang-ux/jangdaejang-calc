/* v2 같은 이름 지역 — 도구 계약(대표 12/26 09:38 '광주 오피스텔 2억으로 살 수 있는 곳'을 한 곳으로 짐작): 사용자가 어느 곳인지 말하지 않았으면 계산하지 않고 need region(후보),
   말했으면(이번 말·앞 말) 그곳으로. 규칙이 AI 보다 먼저 답하지 않음(AI 가 도구 결과를 보고 되물음) */
require('./cond-obey.js').wire(require('../assets/llm-gateway.js'));   // 돌려준 호출은 안내대로 고쳐 다시 부르는 가짜 AI
const fs = require('fs'), path = require('path');
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js');
const IX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gwangju-index.json'), 'utf8'));
const sggList = Object.keys(IX.sgg).map(c => { const g = IX.sgg[c], sd = IX.sido.find(x => x.name === g.sido) || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; });
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
async function go(q, turns, args) { const seen = []; let k = 0;
  const TL = { NAMES: ['nonres_rank'], TOOLS: AT.TOOLS, run: async c => { seen.push(c.args); return { ok: true, value: { head: 'ok' } }; } };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    if (!k++) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c0', name: 'nonres_rank', arguments: JSON.stringify(args) }] };
    const o = (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output)); seen.out = o; return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '답' }; } });
  await V2.create({ gw, E: { G, sggList, sidoList: IX.sido }, TL }).handle(q, null, { turns }); return seen; }
(async () => {
  const a0 = { kind: 'offi', region: '광주', price_max: 20000 };
  let s = await go('광주 오피스텔 2억으로 살 수 있는 곳 추천해줘', [], a0);
  t(!s.length && s.out && s.out[0].why === 'need' && s.out[0].need[0] === 'region' && s.out[0].value.options.length === 2, "'광주'만 → 계산 안 함 · need region(광주광역시·경기 광주시)", s.out);
  s = await go('광주광역시', [{ r: 'u', t: '광주 오피스텔 2억으로 살 수 있는 곳 추천해줘' }, { r: 'b', t: '‘광주’는 두 곳이 있어요. 어느 곳인가요?' }], a0);
  t(s.length === 1 && /광주광역시/.test(s[0].region), "답 '광주광역시' 뒤 AI 가 '광주'로 불러도 광주광역시로", s);
  s = await go('경기 광주 오피스텔 2억으로 살 수 있는 곳', [], a0);
  t(s.length === 1 && /경기도 광주시/.test(s[0].region), "'경기 광주' → 경기도 광주시", s);
  s = await go('남구 아파트 순위', [], { kind: 'offi', region: '남구' });
  t(!s.length && s.out && s.out[0].why === 'need', "'남구'만 → need region", s.out);
  s = await go('부산 남구 오피스텔', [], { kind: 'offi', region: '남구' });
  t(s.length === 1 && /부산/.test(s[0].region), "'부산 남구' → 부산 남구", s);
  console.log(`v2-amb: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
