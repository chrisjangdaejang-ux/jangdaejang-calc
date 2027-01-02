/* v2 10회차 도구 실패 뒤 회피(qb05-5·qb17-3) + ChatGPT HOLD #922(1차 8건·2차 8건): 화면은 직전 조회를 스스로 다시 부르거나 붙이지 않고 조건만 참고(prev_query)로 알려 줌.
   AI 가 같은 조건이라고 보고 도구를 직접 다시 부른 경우만 표·숫자가 붙음 */
require('./cond-obey.js').wire(require('../assets/llm-gateway.js'));   // 돌려준 호출은 안내대로 고쳐 다시 부르는 가짜 AI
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
  const A1 = { kind: 'land', deal: 'sale', region: '서귀포시', dong: '동홍동', months: 24, jimok: '대' };
  const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
  /* qb17-3: 계산 카드 실패 → 화면은 다시 부르지 않고 직전 조건만 알려 줌 → AI 가 직접 다시 부르면 표·값이 붙음(정상 재질문 — ChatGPT 2차 통과 2건과 변형) */
  for (const q2 of ['면적당 가격, 면적 없으면 계산 안 해', '면적당 가격 계산해 줘', '동홍동 토지 3억이면 몇 평이야?', '최근 2년 기준으로 3.3㎡당 가격 계산해 줘', '그 자료로 3억이면 몇 평인지 계산해 줘']) {
    const res = c => c.tool === 'area_trades' ? LAND : { ok: false, why: 'nomatch' }, Q1 = '제주 서귀포시 동홍동 대지 매매 최근 2년 실거래';
    const M = mk([{ calls: [['area_trades', A1]] }, { final: '동홍동 대지 최근 2년 거래는 11건이고, 토지면적 3.3㎡당 중간값은 372만 원이에요.' }, { calls: [['calc_card', { q: '3억으로 살 수 있는 면적' }]] }, { calls: [['area_trades', Object.assign({}, A1, { carry_said: (/면적당 가격|그 자료로|최근 2년 기준|3억이면 몇 평/.exec(q2) || [])[0] })]] }, { final: '동홍동 토지 3.3㎡당 중간값은 372만 원(최근 2년 11건)이에요.' }], res);
    const x1 = await M.ask(Q1), n0 = M.seen.length, b0 = M.bodies.length;
    const x2 = await M.ask(q2, { turns: [{ r: 'u', t: Q1 }, { r: 'b', t: x1.hy.t }] });
    const o = outsOf(M.bodies.slice(b0)).find(z => z.value && z.value.prev_query), s2 = M.seen.slice(n0);
    t(o && o.value.prev_query.tool === 'area_trades' && same(o.value.prev_query.args, A1) && !/372만|11건/.test(JSON.stringify(o.value.prev_query)), `실패 결과에 직전 조건 전체(값은 없음): ${q2}`, o);
    t(s2.length === 2 && s2[1][0] === 'area_trades' && s2[1][1].months === 24, `AI 가 직접 다시 부른 것만 실행 · 직전 기간(24개월) 유지: ${q2}`, s2);
    t(x2.hy && /372만 원/.test(x2.hy.t) && (x2.hy.tradeTables || []).some(g => /동홍동/.test(g.cap)) && x2.trace.tools.indexOf('area_trades') >= 0, `값·표가 붙음: ${q2}`, x2.hy); }
  /* 새 대화(앞 답 없음)에서는 다시 부르지 않음 */
  { const M = mk([{ calls: [['calc_card', { q: '면적' }]] }, { final: '면적을 알려 주세요.' }], c => c.tool === 'calc_card' ? { ok: false, why: 'nomatch' } : LAND);
    await M.ask('면적당 가격 계산해 줘'); t(!M.seen.some(s => s[0] === 'area_trades'), '앞 답이 없으면 다시 부르지 않음', M.seen); }
  /* AI 가 고른 상권 요약을 질문 낱말로 막지 않음(이 PR 이 더했던 종류 대조 제거) */
  { const M = mk([{ calls: [['public_stats', { topic: 'shop', region: '광주광역시 북구' }]] }, { final: '북구 상권을 함께 봤어요.' }], () => ({ ok: true, value: { head: '북구 상권 한 장 요약' } }));
    await M.ask('그 다가구 1층에 가게를 넣으려는데 동네 장사는 어때?', { turns: [{ r: 'u', t: '광주광역시 용봉동 다가구 매매 4억 7천 이하' }, { r: 'b', t: '용봉동 다가구 거래예요.' }] });
    t(M.seen.some(s => s[0] === 'public_stats') && !outsOf(M.bodies).some(z => z.why === 'kind_conflict'), '다가구 대화에서도 AI 가 고른 상권 요약은 그대로 실행', outsOf(M.bodies)); }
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
  /* ===== ChatGPT 독립 QA HOLD #922 — 1차 8건 · 2차 8건 · 변형: 화면이 직전 자료를 스스로 다시 부르거나 표·근거로 붙이지 않음 ===== */
  const Q1 = '제주 서귀포시 동홍동 대지 매매 최근 2년 실거래';
  const AREA = o => ['area_trades', Object.assign({ kind: 'land', deal: 'sale' }, o)], CALC = q => ['calc_card', { q }];
  const runCase = async (steps) => { const M = mk([{ calls: [['area_trades', A1]] }, { final: '동홍동 토지 최근 2년 11건, 3.3㎡당 372만 원이에요.' }].concat(...steps.map(x => [{ calls: [x[1]] }, { final: x[2] || '확인할 수 없어요.' }])),
      c => c.tool === 'area_trades' && same(c.args, A1) && !runCase.n2 ? LAND : { ok: false, why: 'nomatch' });
    runCase.n2 = 0; const turns = []; let x = await M.ask(Q1), q0 = Q1; runCase.n2 = 1; let n0 = 0, b0 = 0;
    for (const st of steps) { turns.push({ r: 'u', t: q0 }, { r: 'b', t: x.hy.t }); n0 = M.seen.length; b0 = M.bodies.length; x = await M.ask(st[0], { turns: turns.slice() }); q0 = st[0]; }
    return { seen: M.seen.slice(n0), outs: outsOf(M.bodies.slice(b0)), hy: x.hy, trace: x.trace }; };
  const clean = (o, n) => o.seen.length <= n && !(o.hy.tradeTables || []).length && !/372만|11건/.test(o.hy.t) && !(o.hy.asOf || []).length && !o.outs.some(z => z.value && z.value.prev_ref);
  const CASES = [
    /* 1차 8건 */
    ['서귀포시 말고 광주 북구 용봉동 토지 면적당 가격 알려줘', AREA({ region: '광주광역시 북구', dong: '용봉동' })],
    ['동홍동 말고 대정읍 토지 최근 2년 시세', AREA({ region: '서귀포시', dong: '대정읍', months: 24 })],
    ['동홍동 토지 최근 1개월만 다시 보여줘', AREA({ region: '서귀포시', dong: '동홍동', months: 1 })],
    ['이제 동홍동 아파트 매매 시세만 알려줘', ['area_trades', { kind: 'apt', deal: 'sale', region: '서귀포시', dong: '동홍동' }]],
    ['동홍동 토지 매매가 말고 임대 거래만 확인해', AREA({ deal: 'rent', region: '서귀포시', dong: '동홍동' })],
    ['제주 말고 대구 달서구 토지 3억이면 몇 평인지 계산해', CALC('대구 토지 3억 면적')],
    ['기존 지역 말고 서울 강남구 5억으로 살 수 있는 토지 면적', ['budget_search', { region: '서울 강남구', max: 50000, deal: 'sale' }]],
    ['동일한 동홍동 거래 자료 다시 조회해줘', ['area_trades', A1]],
    /* 2차 8건(마지막 3턴 건은 아래) */
    ['지목 전인 토지의 면적당 가격 계산해 줘', CALC('지목 전인 토지의 면적당 가격')], ['지목 답인 토지 3.3㎡당 가격 계산해 줘', CALC('지목 답인 토지 3.3㎡당 가격')],
    ['500㎡ 이상 토지만 평당 가격 계산해 줘', CALC('500㎡ 이상 토지 평당 가격')], ['5억 이하 거래만 3.3㎡당 얼마인지 계산해 줘', CALC('5억 이하 거래 3.3㎡당')],
    ['지난해 거래만 면적당 가격 계산해 줘', CALC('지난해 거래 면적당 가격')], ['청담 토지 면적당 가격 계산해 줘', CALC('청담 토지 면적당 가격')], ['3억 원 연 4% 이자 계산해 줘', CALC('3억 원 연 4% 이자')],
    /* 변형 */
    ['임야만 놓고 보면 면적당 얼마야?', CALC('임야 면적당')], ['계획관리지역만 3.3㎡당 계산', CALC('계획관리지역 3.3㎡당')], ['직거래 빼고 면적당 가격', CALC('직거래 빼고 면적당')], ['100평 안 되는 것만 평당 계산', CALC('100평 미만 평당')],
    ['재작년 거래만 계산해 줘', CALC('재작년 거래')], ['애월은 면적당 얼마로 계산돼?', CALC('애월 면적당')], ['아파트라면 3억으로 몇 평 살 수 있어?', CALC('아파트 3억 면적')], ['임대로 하면 면적당 얼마야?', CALC('임대 면적당')],
    ['전세 2억을 월세로 바꾸면 얼마야?', CALC('전세 2억 월세 전환')], ['30년 동안 갚으면 한 달에 얼마?', CALC('원리금 30년')]];
  for (const [q2, c2] of CASES) { const o = await runCase([[q2, c2]]); t(clean(o, 1), `직전 자료를 붙이지 않음: ${q2}`, { seen: o.seen, hy: o.hy });
    if (c2[0] === 'area_trades' || c2[0] === 'budget_search') t(!o.outs.some(z => z.value && z.value.prev_query), `자료 조회 실패는 실패 그대로(직전 조건도 권하지 않음): ${q2}`, o.outs); }
  /* 2차 8번째: 제주 성공 → 청담동 조회 실패 → 계산. 오래된 제주 조건은 참고로도 주지 않음 */
  { const o = await runCase([['서울 강남구 청담동 토지 매매 최근 2년 실거래', AREA({ region: '서울 강남구', dong: '청담동', months: 24 })], ['면적당 가격 계산해 줘', CALC('면적당 가격')]]);
    t(clean(o, 1) && !/서귀포|동홍동/.test(JSON.stringify(o.outs)), '3턴: 그 사이 다른 조회가 실패했으면 오래된 자료를 붙이지도 권하지도 않음', o); }
  /* 같은 조건을 AI 가 다시 불렀는데 실패하면 실패 그대로 */
  { const o = await runCase([['면적당 가격 계산해 줘', ['area_trades', A1]]]); t(clean(o, 1), '다시 부른 조회가 실패하면 앞 표로 대신하지 않음', o); }
  /* 기간을 말하지 않았는데 AI 가 새 조건에 기간을 지어 넣으면 예전처럼 뺌(직전 조건 그대로일 때만 유지) */
  { const M = mk([{ calls: [['area_trades', A1]] }, { final: '11건이에요.' }, { calls: [['area_trades', Object.assign({}, A1, { dong: '서홍동' })]] }, { final: '11건이에요.' }], () => LAND);
    const x1 = await M.ask(Q1); const n1 = M.seen.length;  await M.ask('서홍동은 시세 어때?', { turns: [{ r: 'u', t: Q1 }, { r: 'b', t: x1.hy.t }] });
    t(!M.seen.slice(n1).some(z => z[1].months === 24) && M.seen.slice(n1).some(z => z[1].dong === '서홍동' && z[1].months == null), '다른 동으로 바꾼 질문에 앞 기간을 넣으면 조회하지 않고 다시 부르게', M.seen); }
  /* ===== 3차 HOLD: AI 가 직전 조건(24개월)을 그대로 보내도 이번 말의 기간이 먼저 ===== */
  { const go = async (q2, a2, tool) => { const M = mk([{ calls: [['area_trades', A1]] }, { final: '11건이에요.' }, { calls: [[tool || 'area_trades', a2]] }, { final: '거래예요.' }], () => LAND);
      const x1 = await M.ask(Q1), n0 = M.seen.length; await M.ask(q2, { turns: [{ r: 'u', t: Q1 }, { r: 'b', t: x1.hy.t }] }); return (M.seen.slice(n0).find(z => z[0] === (tool || 'area_trades')) || [])[1]; };
    for (const [q2, w] of [['최근 석 달 기준으로 거래량은 어때?', 3], ['최근 넉 달 거래 보여줘', 4], ['최근 일곱 달 거래', 7], ['최근 열두 달 거래', 12], ['지난 반년 거래는?', 6], ['최근 두 분기 거래', 6], ['지난 분기 거래는?', 3], ['최근 삼 개월 시세', 3], ['최근 1년 반 거래', 18], ['최근 1년 6개월 거래', 18], ['최근 2년 3개월 거래 보여줘', 27], ['3개월은?', 3], ['최근 한 달만 다시', 1],
      ['요즘 거래량은 어때?', undefined], ['요즘 시세는 어때?', undefined], ['지금 시세 다시 알려줘', undefined], ['5년 보유했는데 시세는 어때?', undefined], ['작년 거래만 보여줘', undefined], ['시세 어때?', undefined],
      ['같은 조건 그대로 다시 조회해줘', 24], ['같은 기간으로 다시 보여줘', 24], ['최근 2년 기준으로 다시 조회해줘', 24], ['최근 두 해 거래 다시', 24]]) { const cs = (/^(같은 조건|같은 기간)/.exec(q2) || [])[0], z = await go(q2, cs ? Object.assign({}, A1, { carry_said: cs }) : A1); t(z && z.months === w, `기간 ${w || '기본 규칙'}: ${q2}`, z); }
    { const z = await go('최근 3개월 거래량은?', Object.assign({}, A1, { months: 3 })); t(z.months === 3, 'AI 가 맞게 넣은 3개월 유지', z); }
    { const z = await go('최근 1년과 3개월 비교해줘', Object.assign({}, A1, { months: 3 })); t(z.months === 3, '두 기간 비교는 각각', z); }
    { const z = await go('작년 거래만 보여줘', Object.assign({}, A1, { months: 12 })); t(z.months === 12, '이름으로 말한 기간은 AI 가 새로 고른 값 유지', z); }
    const AP = require('../assets/asst-period.js'), rd = q => AP.read(q).months.join();
    [['이달 거래', ''], ['2024년 거래', ''], ['30년 만기로 갚으면', ''], ['한 달에 얼마', ''], ['1년 전이랑 비교', ''], ['10년 이내 신축', ''], ['최근 스무 달 거래', '20'], ['최근 십이 개월', '12'], ['최근 1년과 석 달 비교', '12,3'], ['최근 1년 6개월', '18'], ['최근 일 년 육 개월', '18'], ['최근 2년 3개월 거래', '27'], ['3개월 단위로 보여줘', '']].forEach(([q, w]) => t(rd(q) === w, `기간 읽기: ${q}`, AP.read(q))); }
  /* 개인정보: 단지 객체(지번 등)가 든 조회는 조건을 알려 주지 않음 */
  { const M = mk([{ calls: [['recent_trades', { danji: { code: '50130', dong: '동홍동', apt: '가상', jibun: '1-1' } }]] }, { final: '거래예요.' }, { calls: [CALC('3억 면적')] }, { final: '확인할 수 없어요.' }], c => c.tool === 'recent_trades' ? LAND : { ok: false, why: 'nomatch' });
    const x1 = await M.ask('서귀포시 가상 아파트 최근 거래'); await M.ask('3억이면 몇 평?', { turns: [{ r: 'u', t: '서귀포시 가상 아파트 최근 거래' }, { r: 'b', t: x1.hy.t }] });
    t(!outsOf(M.bodies).some(z => z.value && z.value.prev_query), '허용 목록 밖 칸이 있으면 직전 조건을 넘기지 않음', outsOf(M.bodies)); }
  console.log(`v2-r10-failref: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
