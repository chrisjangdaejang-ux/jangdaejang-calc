/* v2 사용자 조건 대조(ChatGPT P0 12/26 #612 8086818928·8086703422) — 모든 도구 공통 계약:
   A 앞 주제 가격대('4억대')를 새 질문('5억 이하')에 살리지 않음 · B assume '경우별 연소득…'으로 상한을 넓히지 못함 · C 지역 충돌(광주광역시 ↔ 경기 광주시)은 계산하지 않고 AI 에 다시
   D r3 '유성구로 좁혀 줘' 뒤 대전 전체로 넓히면 충돌 · r1 '그중에 제일 싼 곳'은 새 검색 대신 직전 후보 · s001 '이옥에 나왔는데' → 2억 */
const fs = require('fs'), path = require('path');
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js');
const IX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gwangju-index.json'), 'utf8'));
const sggList = Object.keys(IX.sgg).map(c => { const g = IX.sgg[c], sd = IX.sido.find(x => x.name === g.sido) || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; });
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
async function go(q, turns, calls, H0) { const seen = []; let k = 0, out = null, sentT = '';
  const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => { seen.push(JSON.parse(JSON.stringify(c.args))); return { ok: true, value: { head: 'ok', items: [{ apt: '가', dong: '나', code: '30200', price: 40000 }] } }; } };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    if (b.start && b.start.text) sentT = b.start.text;
    if (!k++) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: calls.map((c, i) => ({ call_id: 'c' + i, name: c[0], arguments: JSON.stringify(c[1]) })) };
    out = (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output)); return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '답' }; } });
  const H = H0 || V2.create({ gw, E: { G, sggList, sidoList: IX.sido }, TL }); if (H0) H0._gw = gw;
  await H.handle(q, null, { turns }); return { seen, out, sentT }; }
(async () => {
  let r = await go('대전 아파트 5억 이하', [{ r: 'u', t: '광주광역시 오피스텔 4억대' }, { r: 'b', t: '4억대 후보예요' }], [['budget_search', { region: '대전', kind: 'apt', deal: 'sale', max: 50000 }]]);
  t(r.seen[0] && r.seen[0].max === 50000 && r.seen[0].min == null, 'A 앞 주제 4억대를 살리지 않음(max 5억 그대로, min 없음)', r.seen);
  r = await go('대전 아파트 5억 이하 추천', [], [['budget_search', { region: '대전', kind: 'apt', deal: 'sale', max: 84500, assume: '경우별 연소득 6천만 대출 포함' }]]);
  t(!r.seen.length && r.out[0].why === 'cond_src' && /max/.test(r.out[0].value.msg), 'B assume 로 넓힌 상한 84,500 → 조회하지 않고 다시 부르게(값을 대신 고치지 않음)', r.out);
  r = await go('현금 5억으로 대전 아파트 살 수 있는 곳', [], [['budget_search', { region: '대전', kind: 'apt', deal: 'sale', max: 84500 }]]);
  t(!r.seen.length && r.out[0].why === 'cond_src', "B '현금 5억'에서 나온 곳을 댈 수 없는 상한 84,500 → 다시 부르게", r.out);
  r = await go('광주광역시 오피스텔 2억 이하', [], [['nonres_rank', { region: '경기 광주시', kind: 'offi', price_max: 20000 }]]);
  t(!r.seen.length && r.out && r.out[0].why === 'region_conflict', 'C 광주광역시 질문에 경기 광주시 → 계산 안 함 · region_conflict', r.out);
  r = await go('광주광역시 오피스텔 2억 이하', [], [['nonres_rank', { region: '광주광역시 북구', kind: 'offi', price_max: 20000 }]]);
  t(r.seen.length === 1, 'C 광주광역시 안의 구로 좁히는 건 통과', r.out);
  r = await go('유성구로 좁혀 줘', [{ r: 'u', t: '대전 아파트 5억 이하' }, { r: 'b', t: '대전 후보예요' }], [['budget_search', { region: '대전', kind: 'apt', deal: 'sale', max: 50000 }]]);
  t(!r.seen.length && r.out && /^(cond_src|region_conflict)$/.test(r.out[0].why), "D r3 '유성구로 좁혀 줘' 뒤 대전 전체 → 충돌", r.out);
  r = await go('유성구로 좁혀 줘', [{ r: 'u', t: '대전 아파트 5억 이하' }, { r: 'b', t: '대전 후보예요' }], [['budget_search', { region: '대전', kind: 'apt', deal: 'sale', max: 50000, carry_said: '좁혀 줘' }]]);
  t(!r.seen.length && r.out && r.out[0].why === 'region_conflict', 'D 앞 금액을 바르게 이어받아도 대전 전체는 충돌', r.out);
  r = await go('유성구로 좁혀 줘', [{ r: 'u', t: '대전 아파트 5억 이하' }, { r: 'b', t: '대전 후보예요' }], [['budget_search', { region: '대전 유성구', kind: 'apt', deal: 'sale', max: 50000, carry_said: '좁혀 줘' }]]);
  t(r.seen.length === 1 && r.seen[0].max === 50000 && r.seen[0].carry_said == null, 'D 유성구로 좁히고 5억을 이어받음', r.out);
  r = await go('강남구 빌라 전용 50㎡ 이옥에 나왔는데 적당해?', [], [['price_check', { kind: 'villa', region: '강남구', price: 20000, area: 50 }]]);
  t(/2억에 나왔는데/.test(r.sentT), "s001 '이옥에 나왔는데' → '2억에 나왔는데'로 AI 에", r.sentT);
  console.log(`v2-guard: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
