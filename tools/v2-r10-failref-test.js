/* v2 10회차 도구 실패 뒤 회피(qb05-5·qb17-3): 직전 답과 같은 자료를 이번 턴에 다시 불러 답 · 섞지 말라고 한 종류(상가) 통계는 막음 */
const fs = require('fs'), path = require('path');
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js');
const IX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gwangju-index.json'), 'utf8'));
const sggList = Object.keys(IX.sgg).map(c => { const g = IX.sgg[c], sd = IX.sido.find(x => x.name === g.sido) || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; })
  .concat([{ code: '28177', name: '미추홀구', sido: '인천광역시', short: '인천' }, { code: '27290', name: '달서구', sido: '대구광역시', short: '대구' }, { code: '30200', name: '유성구', sido: '대전광역시', short: '대전' }, { code: '50130', name: '서귀포시', sido: '제주특별자치도', short: '제주' }]);
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
/** 가짜 서버: script = 차례마다 { calls:[[이름, 인자]] } 또는 { final:'글' } 또는 { fail:'why' } */
function mkGw(script, log) { let k = 0;
  return LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; log.push(b);
    const s = script[Math.min(k++, script.length - 1)];
    if (s.fail) return { ok: false, why: s.fail };
    if (s.calls) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: s.calls.map((c, i) => ({ call_id: `c${k}_${i}`, name: c[0], arguments: JSON.stringify(c[1]) })) };
    return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: s.final || '답이에요.' }; } }); }
function mk(script, res, o) { const seen = [], bodies = [];
  const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => { seen.push([c.tool, JSON.parse(JSON.stringify(c.args))]); return res ? res(c) : { ok: true, value: { head: 'ok', rows: ['1. 가'] } }; } };
  const E = { G, sggList, sidoList: IX.sido, today: '2026-12-28' };
  const A = V2.create(Object.assign({ gw: mkGw(script, bodies), E, TL, retryMs: 0 }, o || {}));
  return { A, seen, bodies, ask: async (q, info) => { const r = await A.handle(q, null, info || {}); return { r, hy: r && r.msgs && r.msgs[0] && r.msgs[0].hy, trace: r && r.trace }; } }; }
const outsOf = bodies => [].concat(...bodies.map(b => (b.items || []).filter(i => i.type === 'function_call_output').map(i => { try { return JSON.parse(i.output); } catch (e) { return {}; } })));
(async () => {
  const TT = [{ cap: '서귀포시 동홍동 · 토지 기간별 거래 수·중간값', head: ['기간(계약일)', '거래 수', '거래가 중간값', '토지면적 3.3㎡당 중간값'], rows: [['최근 2년\n2024.12.24~2026.12.23', '11건', '1억 6,447만 원\n9건 기준', '372만 원']], months: [24], fold: 1 }];
  const LAND = { ok: true, value: { head: '서귀포시 동홍동 · 토지 기간별 거래 수·중간값', rows: ['최근 2년 2024.12.24~2026.12.23 · 11건 · 1억 6,447만 원 9건 기준 · 3.3㎡당 372만 원'] }, tradeTables: TT, asOf: '최근 2년 2024.12.24~2026.12.23 계약' };
  /* qb17-3: 계산 카드 실패 → 직전 area_trades 를 같은 인자로 다시 불러 값으로 답 */
  { const A1 = { kind: 'land', deal: 'sale', region: '서귀포시', dong: '동홍동', months: 24, jimok: '대' };
    const res = c => c.tool === 'area_trades' ? LAND : c.tool === 'calc_card' ? { ok: false, why: 'nomatch' } : { ok: false, why: 'nomatch' };
    const M = mk([{ calls: [['area_trades', A1]] }, { final: '동홍동 대지 최근 2년 거래는 11건이고, 토지면적 3.3㎡당 중간값은 372만 원이에요.' }, { calls: [['calc_card', { q: '3억으로 살 수 있는 면적' }]] }, { final: '동홍동 토지 3.3㎡당 중간값은 372만 원(최근 2년 11건)이에요. 면적이 없는 거래는 계산하지 않았어요.' }], res);
    const x1 = await M.ask('동홍동 토지 매매 최근 2년 3억 이하');
    const n0 = M.seen.length;
    const x2 = await M.ask('면적당 가격, 면적 없으면 계산 안 해', { turns: [{ r: 'u', t: '동홍동 토지 매매 최근 2년 3억 이하' }, { r: 'b', t: x1.hy.t }] });
    t(M.seen.slice(n0).some(s => s[0] === 'area_trades' && JSON.stringify(s[1]) === JSON.stringify(A1)), '계산 카드 실패 → 직전 area_trades 를 같은 인자로 다시 부름', M.seen.slice(n0));
    const o = outsOf(M.bodies).find(z => z.value && z.value.prev_ref); t(o && /372만 원/.test(JSON.stringify(o.value.prev_ref)) && /바로 답하세요/.test(o.value.prev_ref.use), '실패 결과에 직전 자료(prev_ref) 값', outsOf(M.bodies).slice(-1));
    t(x2.hy && /372만 원/.test(x2.hy.t) && !/AI 답을 만들지 못했어요/.test(x2.hy.t), '답 글의 값(372만 원)이 숫자 확인을 통과해 남음', x2.hy && x2.hy.t);
    t(x2.hy && Array.isArray(x2.hy.tradeTables) && x2.hy.tradeTables.length && (x2.hy.links || []).length, '다시 부른 자료의 표·바로가기가 붙음', x2.hy);
    t(x2.trace && x2.trace.tools.indexOf('area_trades') >= 0, '결과 목록(trace)에도 다시 부른 자료', x2.trace && x2.trace.tools); }
  /* 새 대화(앞 답 없음)에서는 다시 부르지 않음 */
  { const M = mk([{ calls: [['calc_card', { q: '면적' }]] }, { final: '면적을 알려 주세요.' }], c => c.tool === 'calc_card' ? { ok: false, why: 'nomatch' } : LAND);
    await M.ask('면적당 가격 계산해 줘'); t(!M.seen.some(s => s[0] === 'area_trades'), '앞 답이 없으면 다시 부르지 않음', M.seen); }
  /* qb05-5: 다가구 대화에서 '상가 수익률과 섞지 말고' → 상권 요약(public_stats shop)은 종류 대조로 막음 */
  { const M = mk([{ calls: [['public_stats', { topic: 'shop', region: '광주광역시 북구' }]] }, { final: '다가구 수익률만 다시 정리했어요.' }], () => ({ ok: true, value: { head: '북구 상권 한 장 요약', nums: [{ k: '가게', v: '20,947곳' }] } }));
    await M.ask('상가 수익률과 섞지 말고 결과 다시.', { turns: [{ r: 'u', t: '광주광역시 용봉동 다가구 매매 4억 7천 이하' }, { r: 'b', t: '용봉동 다가구 거래예요.' }, { r: 'u', t: '연 수익률 계산식만 설명' }, { r: 'b', t: '계산식이에요.' }] });
    const o = outsOf(M.bodies).find(z => z.why === 'kind_conflict'); t(o && !M.seen.some(s => s[0] === 'public_stats'), "다가구 대화의 상권 요약(public_stats shop) → kind_conflict, 실행 안 함", outsOf(M.bodies)); }
  /* qb05-5: 계산 카드 실패 + 지역 수익률 자료 → 특정 건물을 묻지 않았으면 지역 값으로 답하라는 안내 */
  { const RL = { ok: true, value: { head: '북구 다가구 수익률 어림 — 총수익률 가운데값 연 8.3%', rows: ['북구 — 건물 총수익률 연 8.3%'] } };
    const M = mk([{ calls: [['budget_search', { deal: 'sale', region: '광주광역시 북구', kind: 'house', max: 47000 }]] }, { final: '용봉동 다가구 거래 1건이에요.' }, { calls: [['calc_card', { q: '다가구 수익률' }]] }, { final: '북구 다가구 총수익률 가운데값은 연 8.3%예요(지역 가운데값이라 개별 건물 수익률은 아니에요).' }],
      c => c.tool === 'calc_card' ? { ok: false, why: 'nomatch' } : c.tool === 'region_lease' ? RL : { ok: true, value: { head: '후보', items: [{ apt: '가', price: 45000 }] } });
    const x1 = await M.ask('광주광역시 북구 다가구 매매 4억 7천 이하');
    await M.ask('상가 수익률과 섞지 말고 결과 다시.', { turns: [{ r: 'u', t: '광주광역시 북구 다가구 매매 4억 7천 이하' }, { r: 'b', t: x1.hy.t }] });
    const o = outsOf(M.bodies).find(z => z.value && z.value.yield_ref); t(o && /첫 문단 숫자로 답하고/.test(o.value.msg), '특정 건물을 묻지 않은 수익률 재요청 → 지역 수익률을 첫 문단 숫자로', o && o.value);
    const M2 = mk([{ calls: [['calc_card', { q: '그 건물 실제 수익률' }]] }, { final: '그 건물 값은 확인하지 못했어요.' }], c => c.tool === 'calc_card' ? { ok: false, why: 'nomatch' } : RL);
    await M2.ask('그 건물 실제 수익률 알려줘', { turns: [{ r: 'u', t: '광주광역시 북구 다가구 매매 4억 7천 이하' }, { r: 'b', t: '거래예요.' }] });
    const o2 = outsOf(M2.bodies).find(z => z.value && z.value.yield_ref); t(!o2 || /개별 건물 값은 확인하지 못했다고/.test(o2.value.msg), '특정 건물 실제 값을 물으면 지역 값으로 대신하지 않음(#902 그대로)', o2 && o2.value); }
  /* ===== 12/28 ChatGPT 독립 QA HOLD #922 반례 8건 + 같은 계열 변형: 조건을 바꾸거나 다른 일을 시키면 직전 자료(prev_ref·표)를 다시 불러 붙이지 않음 ===== */
  { const A = { kind: 'land', deal: 'sale', region: '서귀포시', dong: '동홍동', months: 24, jimok: '대' };
    const Q1 = '제주 서귀포시 동홍동 토지 매매 최근 2년 실거래';
    const runCase = async (q2, call2) => { const ids = []; const res = c => { if (runCase.n2) ids.push(c.id); return c.tool === 'area_trades' && JSON.stringify(c.args) === JSON.stringify(A) && (!runCase.n2 || c.id === 'v2prev') ? LAND : { ok: false, why: 'nomatch' }; };
      runCase.n2 = 0; const M = mk([{ calls: [['area_trades', A]] }, { final: '동홍동 토지 최근 2년 11건, 3.3㎡당 372만 원이에요.' }, { calls: [call2] }, { final: '확인할 수 없어요.' }], res);
      const x1 = await M.ask(Q1); runCase.n2 = 1; const n0 = M.seen.length;
      const x2 = await M.ask(q2, { turns: [{ r: 'u', t: Q1 }, { r: 'b', t: x1.hy.t }] });
      const re = ids.filter(i => i === 'v2prev').length; void n0;
      return { re, prev: outsOf(M.bodies).some(z => z.value && z.value.prev_ref), tt: !!(x2.hy && Array.isArray(x2.hy.tradeTables) && x2.hy.tradeTables.some(tb => /동홍동/.test(tb.cap || ''))), hy: x2.hy }; };
    const CASES = [
      ['서귀포시 말고 광주 북구 용봉동 토지 면적당 가격 알려줘', ['area_trades', { kind: 'land', deal: 'sale', region: '광주광역시 북구', dong: '용봉동' }]],
      ['동홍동 말고 대정읍 토지 최근 2년 시세', ['area_trades', { kind: 'land', deal: 'sale', region: '서귀포시', dong: '대정읍', months: 24 }]],
      ['동홍동 토지 최근 1개월만 다시 보여줘', ['area_trades', { kind: 'land', deal: 'sale', region: '서귀포시', dong: '동홍동', months: 1 }]],
      ['이제 동홍동 아파트 매매 시세만 알려줘', ['area_trades', { kind: 'apt', deal: 'sale', region: '서귀포시', dong: '동홍동' }]],
      ['동홍동 토지 매매가 말고 임대 거래만 확인해', ['area_trades', { kind: 'land', deal: 'rent', region: '서귀포시', dong: '동홍동' }]],
      ['제주 말고 대구 달서구 토지 3억이면 몇 평인지 계산해', ['calc_card', { q: '대구 토지 3억 면적' }]],
      ['기존 지역 말고 서울 강남구 5억으로 살 수 있는 토지 면적', ['budget_search', { region: '서울 강남구', max: 50000, kind: 'land', deal: 'sale' }]],
      ['동일한 동홍동 거래 자료 다시 조회해줘', ['area_trades', { kind: 'land', deal: 'sale', region: '서귀포시', dong: '동홍동', jimok: '대' }]],
      /* 같은 계열 변형(계산 카드 실패 + 조건 바뀜 — 바꾸는 말 없이 지역·기간·종류·거래만 바꿈) */
      ['대구 달서구 토지 3억이면 몇 평이야?', ['calc_card', { q: '대구 달서구 토지 3억 면적' }]],
      ['최근 1년 기준으로 면적당 가격 계산해 줘', ['calc_card', { q: '면적당 가격 1년' }]],
      ['아파트라면 3억으로 몇 평 살 수 있어?', ['calc_card', { q: '아파트 3억 면적' }]],
      ['임대로 하면 면적당 얼마야?', ['calc_card', { q: '임대 면적당' }]],
      ['다른 동네로 3억이면 몇 평이야?', ['calc_card', { q: '3억 면적' }]],
      ['광주 북구 기준으로 면적당 가격 계산해 줘', ['calc_card', { q: '광주 북구 면적당' }]],
      ['서울 강남구 토지 최근 2년 3억이면 몇 평?', ['calc_card', { q: '강남구 3억 면적' }]],
      ['동홍동 토지 시세 다시', ['area_trades', A]]];
    for (const [q2, c2] of CASES) { const o = await runCase(q2, c2); t(o.re === 0 && !o.prev && !o.tt, `조건 바뀜·다른 일·같은 도구 실패 → 직전 자료 다시 부르지·붙이지 않음: ${q2}`, { re: o.re, prev: o.prev, tt: o.tt }); }
    /* 같은 조건 이어 묻기는 그대로 다시 불러 붙임(원래 고친 것 유지) */
    for (const q2 of ['면적당 가격, 면적 없으면 계산 안 해', '동홍동 토지 3억이면 몇 평이야?', '최근 2년 기준으로 3.3㎡당 가격 계산해 줘', '그 자료로 3억이면 몇 평인지 계산해 줘']) {
      const o = await runCase(q2, ['calc_card', { q: '3억 면적' }]); t(o.re === 1 && o.prev && o.tt, `같은 조건 이어 묻기 → 직전 자료 다시 불러 붙임: ${q2}`, { re: o.re, prev: o.prev, tt: o.tt }); }
    /* 상관없는 질문(세금)에는 다시 부르지 않음 */
    { const o = await runCase('양도소득세는 얼마나 나와?', ['cgt_tax', { price: 30000 }]); t(o.re === 0 && !o.prev, '무관한 세금 질문 → 다시 부르지 않음', o); } }
  console.log(`v2-r10-failref: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
