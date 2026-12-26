/* 평가 2회차(12/26) 확정 오답 고침 — ① 단지 찾기 지역 대조(d14 제주 부영(2차) → 서울 목동 부영2 · d01 순천 중흥 → 남양주) ② 못 찾으면 '못 찾았다' 안내(동 통계로 대신 답하지 않게)
   ③ 순위 결과는 시세가 아니라고(c4) ④ 비서가 필요경비를 물은 뒤 '몰라요' → 추정값으로(r4 2턴 다시 묻던 것) */
const AT = require('../assets/assistant-tools.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const D = { mok: { sd: 's00', code: '11470', dong: '목동', apt: '부영2', jibun: '1', n: 40 }, jeju: { sd: 's16', code: '50110', dong: '외도일동', apt: '부영(2차)', jibun: '2', n: 12 } };
const SG = { '11470': '양천구', '50110': '제주시' };
(async () => {
  const E = { sggName: c => SG[c] || '', findDanji: async n => /제주/.test(n) ? { pick: D.jeju, cands: [] } : { pick: D.mok, cands: [] } };
  let o = await AT.TOOLS.danji_find.run({ name: '부영2차', region: '제주시 외도일동' }, E);
  t(o.ok && o.value.code === '50110' && o.value.dong === '외도일동', '지역(제주시)과 다른 단지(목동)를 고르면 지역 + 이름으로 다시 찾아 제주 단지', o);
  const E2 = { sggName: c => SG[c] || '', findDanji: async () => ({ pick: D.mok, cands: [] }) };
  o = await AT.TOOLS.danji_find.run({ name: '중흥에스클래스3단지', region: '순천시' }, E2);
  t(!o.ok && o.why === 'notfound' && /못 찾았다고 밝히고/.test(o.value.msg) && /통계로 대신 답하지/.test(o.value.msg), '그 지역에 없으면 못 찾음 + 단지 이름 다시 묻기 안내', o);
  o = await AT.TOOLS.danji_find.run({ name: '부영2', region: '양천구' }, E2);
  t(o.ok && o.value.code === '11470', '지역이 맞으면 그대로', o);
  /* ③ */
  t(/시세라고 말하지 마세요/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'assets', 'assistant-tools.js'), 'utf8')), '순위 결과에 시세 아님 안내(코드)');
  /* ④ v2: 비서가 필요경비를 물은 뒤 '몰라요' */
  const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), T = require('../tax/tax-engine.js'), ADJ = require('../tax/adjusted-areas.js');
  let k = 0, out = null; const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    if (!k++) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c0', name: 'transfer_tax', arguments: JSON.stringify({ kind: 'land', acqp: 20000, salep: 30000, hold_months: 60, hh: 1 }) }] };
    out = (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output)); return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '답' }; } });
  await V2.create({ gw, E: { T, ADJ, today: '2026-12-26', expAskFirst: true }, TL: AT }).handle('몰라요', null, { turns: [{ r: 'u', t: '양평 토지 2억에 사서 5년, 3억에 팔면 양도세?' }, { r: 'b', t: '필요경비(취득세·중개보수 등)는 얼마인가요?' }] });
  t(out && out[0] && out[0].ok && out[0].value.exp_estimated === true && out[0].value.gain === 8882, "비서가 필요경비를 물은 뒤 '몰라요' → 추정 필요경비(1,118만)로 계산(차익 8,882만)", out);
  console.log(`v2-r2fix: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
