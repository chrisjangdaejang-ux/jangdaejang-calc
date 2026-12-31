/* v2 공용 인자 검증(argFix) — #333 HOLD P0 '토지 필요경비 1천→2천 정정해도 카드 세액 불변'
   원인: AI 가 필요경비를 원 단위(10,000,000)로 넣으면 도구 범위(만 원, 999만 9,999 이하) 검사에서 호출이 통째로 빠짐(why args) → 카드가 경비 없이 계산된 앞 값 그대로
   손계산(소득세법 95·103·104조): 2억→3억 5년 · 경비 1,000만: 차익 9,000만 ×0.9 −250 = 7,850만 ×24% −576 = 1,308 ×1.1 = 1,439만 / 경비 2,000만: 8,000 → 6,950 → 1,092 → 1,201만 */
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), T = require('../tax/tax-engine.js'), ADJ = require('../tax/adjusted-areas.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
function fakeGw(calls) { const sent = []; let k = 0;
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => {
    if (b.action === 'llmStatus') return { ok: true, live: true }; sent.push(JSON.parse(JSON.stringify(b)));
    if (!k++) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: calls.map((c, i) => ({ call_id: 'c' + i, name: c[0], arguments: JSON.stringify(c[1]) })) };
    return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '답' }; } });
  return { gw, raw: () => sent, out: () => sent.flatMap(b => (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output))) }; }
const E = { T, ADJ, today: '2026-12-26' }, base = { kind: 'land', acqp: 20000, salep: 30000, hold_months: 60, hh: 1 };
(async () => {
  { const G = fakeGw([['transfer_tax', Object.assign({ exp: 10000000 }, base)]]); await V2.create({ gw: G.gw, E, TL: AT }).handle('양평 토지 2억에 사서 5년, 3억에 팔면 양도세? 필요경비 1000만', null, { turns: [] });
    const o = G.out()[0]; t(o.ok && o.value.gain === 9000 && o.value.total === 1439, '원 단위 필요경비 1,000만 → 만 원으로 고쳐 계산(차익 9,000만 · 1,439만)', o); }
  { const G = fakeGw([['transfer_tax', Object.assign({ exp: 1000 }, base)]]); await V2.create({ gw: G.gw, E, TL: AT }).handle('필요경비 2000만으로 정정할게', null, { turns: [{ r: 'u', t: '양평 토지 2억에 사서 5년, 3억에 팔면 양도세? 필요경비 1000만' }, { r: 'b', t: '1,439만 원' }] });
    const o = G.out()[0]; t(o.ok && o.value.gain === 8000 && o.value.total === 1201, '정정한 필요경비 2,000만(가장 최근 말) — AI 가 앞 값 1,000만을 넣어도 사용자 말로(1,201만)', o); }
  { const G = fakeGw([['acq_tax', { price: 500000000, kind: 'comm' }]]); await V2.create({ gw: G.gw, E, TL: AT }).handle('천안 5억 상가 취득세?', null, { turns: [] });
    const o = G.out()[0]; t(o.ok && o.value.total === 2300, '원 단위 매매가 5억 → 만 원(상가 취득세 4.6% 2,300만)', o); }
  /* 5회차 qb17-4: 단위 없는 '필요경비 800' — 가장 가까운 '양도 2억 4천'을 필요경비로 넣어 양도세 0원이던 것 */
  { const b2 = { kind: 'land', acqp: 15000, salep: 24000, hold_months: 96, hh: 1, nonbiz: 'n' };
    const G = fakeGw([['transfer_tax', Object.assign({ exp: 800 }, b2)]]); await V2.create({ gw: G.gw, E, TL: AT }).handle('이 땅 양도세 예시: 취득 1억 5천·양도 2억 4천·필요경비 800·8년 보유, 정확히 계산에 더 필요한 조건 뭐야?', null, { turns: [] });
    const o = G.out()[0]; t(o.ok && o.value.gain === 8200, '단위 없는 필요경비 800(만 원) — 양도가를 필요경비로 넣지 않음(차익 8,200만)', o);
    const G2 = fakeGw([['transfer_tax', Object.assign({ exp: 800 }, b2)]]); await V2.create({ gw: G2.gw, E, TL: AT }).handle('취득 1억 5천, 양도 2억 4천, 필요경비 1,200만 원이면?', null, { turns: [] });
    const o2 = G2.out()[0]; t(o2.ok && o2.value.gain === 7800, '경비 뒤 금액(1,200만)을 사용자 말로(AI 800 → 1,200)', o2); }
  /* 5회차 qb06-5: 상가 한 호실 취득세를 주택 카드(calc_card)·주택 kind 로 계산하지 않음 */
  { const G = fakeGw([['calc_card', { q: '구분상가 한 호실 2억 9천 취득세에 주택 수가 필요해?' }]]); await V2.create({ gw: G.gw, E, TL: AT }).handle('취득세 질문인데 주택 수가 필요한지?', null, { turns: [{ r: 'u', t: '관평동 구분상가 전용면적 50㎡ 이상 3억 2천 이하' }, { r: 'b', t: '후보' }] });
    const o = G.out()[0]; t(o && !o.ok && o.why === 'kind_conflict' && /acq_tax\(kind='comm'/.test(o.value.msg), '상가 취득세 → calc_card 막고 acq_tax comm 으로', o);
    const G2 = fakeGw([['acq_tax', { price: 29000 }]]); await V2.create({ gw: G2.gw, E, TL: AT }).handle('2억 9천 상가 한 호실 취득세는?', null, { turns: [] });
    const o2 = G2.out()[0]; t(o2 && !o2.ok && o2.why === 'kind_conflict', '상가인데 acq_tax 주택(기본 apt) → 다시 고르게', o2);
    const G3 = fakeGw([['acq_tax', { price: 29000, kind: 'comm' }]]); await V2.create({ gw: G3.gw, E, TL: AT }).handle('2억 9천 상가 한 호실 취득세는?', null, { turns: [] });
    const o3 = G3.out()[0]; t(o3 && o3.ok && o3.value.total === 1334, '상가 acq_tax comm 4.6% = 1,334만', o3); }
  { const G = fakeGw([['calc_card', { q: '취득가 1억 5,000만 원, 양도가 2억 4,000만 원, 필요경비 1,600만 원일 때 양도차익 다시 계산' }]]); await V2.create({ gw: G.gw, E, TL: AT }).handle('필요경비를 1,600으로 정정, 차익 다시 계산.', null, { turns: [] });
    const o = G.out()[0]; t(o && !o.ok && o.why === 'use_tool' && /transfer_tax/.test(o.value.msg), '양도차익 정정 → calc_card 막고 transfer_tax 로', o); }
  /* 5회차 c2-4·c2-6: ㎡당 금액은 3.3㎡당을 먼저, 고시값은 괄호(대표 규칙) */
  { const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => b.action === 'llmStatus' ? { ok: true, live: true } : { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '고시 건축비는 ㎡당 232만 8천 원이에요. 기본형건축비는 3.3㎡당 770만 원(㎡당 232만 8천 원)예요.' } });
    const o = await V2.create({ gw, E, TL: AT }).handle('공시지가 어떻게 봐?', null, { turns: [] }), tx = o && o.msgs && o.msgs[0] && o.msgs[0].hy ? o.msgs[0].hy.t : '';
    t(/고시 건축비는 3\.3㎡당 770만 원\(㎡당 232만 8천 원\)이에요/.test(tx) && /3\.3㎡당 770만 원\(㎡당 232만 8천 원\)이에요/.test(tx) && !/3\.3㎡당 770만 원\(3\.3/.test(tx), '㎡당 → 3.3㎡당 먼저(고시값 괄호, 이미 바꾼 괄호는 그대로)', tx); }
  /* 6회차 qb09-3: 순위 도구 가격 범위는 사용자가 말한 금액만 · qb17-5: 틀린 식 검산 */
  { let seen = null; const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
      const fo = (b.items || []).find(i => i.type === 'function_call_output'); if (fo) { seen = fo; return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '답' }; }
      return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c0', name: 'nonres_rank', arguments: JSON.stringify({ kind: 'building', region: '평택시', price_min: 30000, price_max: 50000, metric: 'pp' }) }] }; } });
    const H = V2.create({ gw, E, TL: AT }); let argsSeen = null; const run0 = AT.run; AT.run = async (c, e) => { if (c.tool === 'nonres_rank') argsSeen = Object.assign({}, c.args); return { ok: false, why: 'nodata' }; };
    await H.handle('대지 3.3㎡당도 따로', null, { turns: [{ r: 'u', t: '평택 비전동 통건물 12억 이하' }, { r: 'b', t: '목록' }] }); AT.run = run0;
    t(argsSeen && argsSeen.price_min == null && +argsSeen.price_max === 120000, '사용자가 말하지 않은 가격 범위(3억~5억)는 빼고 사용자 조건(12억 이하)으로', argsSeen);
    const EQ = LLM.eqWrong('계산식은 2억 4,000만 원 − 1억 5,000만 원 − 1,600만 원 = 8,400만 원이에요.');
    t(EQ.length === 1 && EQ[0].right === 7400 && !LLM.eqWrong('2억 4,000만 원 − 1억 5,000만 원 − 1,600만 원 = 7,400만 원').length, '식 검산(틀린 8,400만 → 맞는 값 7,400만)', EQ); }
  { /* 곱셈·비율 식 검산(engine #367 12/30 원인 A — v2 지시문 3번 ②) + ChatGPT #1003 8239541526 반례(부분 일치·정정 문장·0·작은 오차) */
    const W = LLM.eqWrong;
    const okS = ['월 60만 원 × 12 = 연 임대료 720만 원이에요.', '월 1.5만 원 × 12 = 18만 원', '1억 5000만 원 × 2 = 3억 원', '1억 5000만 원의 10% = 1500만 원', '1억 원의 10%는 100만 원이 아니라 1,000만 원입니다.', '분양가 1억 원의 10% = 1,000만 원', '1억 원의 60%면 6,000만 원', '3억 원 × 0.7 = 2억 1,000만 원', '월 40만 원 × 12개월 = 480만 원', '월 60만 원 × 12 = 약 715만 원', '3천만 원 × 2 = 6천만 원', '월 8,000원 × 12 = 96,000원', '1억 4,100만 원 × 2 = 2억 8,200만 원', '대출 1억 원당 금리 1%p 오르면 연 100만 원, 월 약 8만 3천 원이에요.', '전용 84㎡ × 2 = 168㎡'];
    const badS = [['월 60만 원 × 12 = 0만 원', 720], ['월 60만 원 × 12 = 715만 원', 720], ['10억 원의 10% = 1억 90만 원', 10000], ['1억 원의 10% = 1,009만 원', 1000], ['월 60만 원 × 12 = 연 임대료 600만 원이에요.', 720], ['분양가 1억 원의 10%는 100만 원이에요.', 1000], ['3억 원 × 70% = 2억 원', 21000], ['월 1.5만 원 × 12 = 60만 원', 18]];
    const wrongOk = okS.filter(x => W(x).length);
    t(!wrongOk.length, `맞는 곱셈·비율 식·정정 문장·식 아닌 문장 ${okS.length}개는 그대로(부분 일치 '1.5만'→'5만'·'1억 5000만'→'5000만' 없음)`, wrongOk.map(x => [x, W(x)]));
    const miss = badS.filter(([x, r]) => { const e = W(x); return !(e.length === 1 && e[0].right === r); });
    t(!miss.length, `틀린 곱셈·비율 식 ${badS.length}개를 맞는 값으로 잡음(0만·715만·1억 90만·1,009만 포함)`, miss.map(([x]) => [x, W(x)])); }
  /* 6회차 l001-1: 사용자 금액의 10배로 넣은 매매가(25억 → 250억) */
  { const G = fakeGw([['acq_tax', { price: 2500000, kind: 'building' }]]); await V2.create({ gw: G.gw, E, TL: AT }).handle('서울 강남구 통건물 25억에 나왔는데 취득세는?', null, { turns: [] });
    const o = G.out()[0]; t(o && o.ok && o.value.total === 11500, '사용자 금액 10배 매매가는 사용자 말로(25억 4.6% = 1억 1,500만)', o); }
  /* 대표 지인 12/27(아이폰 음성): '성북동 10억 이하 빌라' → 받아쓰기 '10억이야 빌라' · '이렇게 이해했어요'가 구로 넓어짐 */
  { const G = require('../assets/guide-core.js'), AV = require('../assets/asst-view.js');
    t(G.spokenFix('성북동 10억이야 빌라').text === '성북동 10억 이하 빌라' && G.spokenFix('이 집 3억이야 맞아?').text === '이 집 3억이야 맞아?' && G.spokenFix('강남 5억 5천이야 아파트').text === '강남 5억 5천 이하 아파트', "받아쓰기 '억이야+종류' → '억 이하'(종류 말이 뒤에 올 때만)");
    const cd = AV.condOf([{ tool: 'nonres_rank', args: { kind: 'villa', region: '성북구', dong: '성북동', price_max: 100000 } }], { t: '성북동 10억 이하 빌라', E: {} });
    t(cd && cd.sum.some(x => /성북구 성북동/.test(x)) && cd.sum.some(x => /10억 원 이하/.test(x)), "'이렇게 이해했어요'에 동까지·예산", cd && cd.sum); }
  /* 7회차 qb09-2: 계산기가 사용자가 말하지 않은 3.3㎡당 값으로 나눈 결과는 쓰지 않음 */
  { const T0 = AT.TOOLS.calc_card.run; AT.TOOLS.calc_card.run = async () => ({ ok: true, value: { head: '12억 원 ÷ 3.3㎡당 6억 7,000만 원 = 약 1.8평(약 5.9㎡)', calc: 'math' } });
    const G = fakeGw([['calc_card', { q: '6억 7,000만 원 ÷ 연면적 385.1㎡ 3.3㎡당' }]]); await V2.create({ gw: G.gw, E, TL: AT }).handle('연면적 3.3㎡당 기준', null, { turns: [{ r: 'u', t: '비전동 통건물 매매 12억 이하 최근 2년' }, { r: 'b', t: '목록' }] });
    AT.TOOLS.calc_card.run = T0; const o = G.out()[0]; t(o && !o.ok && o.why === 'use_tool', '말하지 않은 3.3㎡당 값으로 나눈 계산기 결과는 막음', o); }
  /* 7회차 qa0402-1: '월세 65 이하'를 rent_max 65000 으로 넣으면 '월세 65,000만 원 이하' — 사용자 말의 월세 65(만 원)로 */
  { const B0 = AT.TOOLS.budget_search.run; let got = null; AT.TOOLS.budget_search.run = async a => { got = a; return { ok: true, value: { head: 'h', items: [] } }; };
    const G = fakeGw([['budget_search', { deal: 'wolse', region: '북구', max: 65000, rent_max: 65000, deposit_max: 2000, kind: 'offi' }]]);
    await V2.create({ gw: G.gw, E, TL: AT }).handle('광주광역시 북구 용봉동 오피스텔 보증금 2천 이하 월세 65 이하 계약, 최근 1년 실거래만', null, { turns: [] });
    AT.TOOLS.budget_search.run = B0; t(got && +got.rent_max === 65 && +got.max !== 65000, "월세 상한 65000 → 사용자 말 '월세 65'(만 원) · 보증금 칸의 같은 값 비움", got); }
  /* 8회차 qb05-4·5: ① '연 수익률' → 인천 연수구로 읽지 않음 ② '상가 수익률과 섞지 말고' → 종류 상가로 바꾸지 않음 ③ 직전 답 자료에 구별 줄(총수익률)이 남음 ④ 도구 실패(nomatch) 뒤 직전 자료로 답하라는 안내 */
  { const GC = require('../assets/guide-core.js'), SG = [{ code: '28185', name: '연수구', sido: '인천광역시', short: '인천' }, { code: '29170', name: '북구', sido: '광주광역시', short: '광주' }], SD = [{ name: '인천광역시', short: '인천', id: 's03' }, { name: '광주광역시', short: '광주', id: 's05' }];
    const rg = q => { const e = GC.extract(q, { sgg: SG, sido: SD }); return e && e.region ? e.region.name : ''; };
    t(rg('연 수익률 계산식만 설명') === '' && rg('연수익 얼마야') === '' && rg('연 수입 5천이면') === '', "'연 수익률·연수익·연 수입' → 연수구 아님");
    t(rg('연수구 아파트 시세') === '연수구' && rg('인천 연수 아파트') === '연수구' && rg('연수동 빌라 시세') === '연수구', '연수구·인천 연수·연수동은 그대로 연수구');
    const RL0 = AT.TOOLS.region_lease.run, CC0 = AT.TOOLS.calc_card.run;
    AT.TOOLS.region_lease.run = async () => ({ ok: true, value: { head: '광주광역시 단독·다가구 월세 — 구·군별 가운데값', rows: ['북구 — 월세 보증금 300만 원 · 월 38만 원 (234건) · 건물 총수익률 연 8.3%'] }, basis: ['b'] });
    AT.TOOLS.calc_card.run = async () => ({ ok: false, why: 'nomatch' });
    const E2 = Object.assign({}, E, { G: GC, sggList: SG, sidoList: SD });
    const SEQ = [[['region_lease', { kind: 'house', region: '광주광역시', dong: '용봉동' }]], null, [['calc_card', { q: '다가구 연 임대수익률 계산식만 설명' }]], null], sent = []; let k = 0;
    const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; sent.push(JSON.parse(JSON.stringify(b))); const c = SEQ[k++];
      return c ? { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: c.map((x, i) => ({ call_id: 'c' + k + i, name: x[0], arguments: JSON.stringify(x[1]) })) }
        : { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '광주광역시 북구 단독·다가구 월세 가운데값은 보증금 300만 원 · 월 38만 원이에요.' }; } });
    const A1 = V2.create({ gw, E: E2, TL: AT }), h0 = [{ r: 'u', t: '광주광역시 용봉동 다가구 매매 4억 7천 이하' }, { r: 'b', t: '목록' }];
    const r1 = await A1.handle('월세 수익 실제 자료 없으면 없다고 해', null, { turns: h0 }), b1 = (r1 && r1.msgs && r1.msgs[0] && r1.msgs[0].hy && r1.msgs[0].hy.t) || '';
    const n0 = sent.length; const r2q = await A1.handle('연 수익률 계산식만 설명', null, { turns: h0.concat([{ r: 'u', t: '월세 수익 실제 자료 없으면 없다고 해' }, { r: 'b', t: b1 }]) });
    const S2 = JSON.stringify(sent.slice(n0)), outs = sent.slice(n0).flatMap(b => (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output))), fo = outs.find(o => o && o.why === 'nomatch') || outs.find(o => o && o.ok && o.value && o.value.yield_ref);
    t(fo && fo.value && (/직전 답의 집예보 자료/.test(fo.value.fallback || '') || (fo.ok && /calc_card 를 다시 부르지 말고/.test(fo.value.note || ''))), '도구 nomatch 뒤 직전 자료 숫자로 답하라는 안내(수익률 질문이면 실패 대신 수익률 자료를 성공 결과로 — 9회차 qb05-5)', outs);
    t(/총수익률 연 8\.3%/.test(S2), '직전 답 자료에 region_lease 구별 줄(총수익률) 포함', S2.slice(0, 300));
    { const h2 = r2q && r2q.msgs && r2q.msgs[0] && r2q.msgs[0].hy ? r2q.msgs[0].hy.t : ''; t(/예시로 집예보 자료에서 북구 단독·다가구 건물 총수익률 가운데값은 연 8\.3%, 월세 가운데값은 보증금 300만 원 · 월 38만 원이에요/.test(h2), 'qb05-4: 계산식 답에 % 값이 없으면 직전·이번 자료의 총수익률 줄로 예시 한 문장', h2); }
    { const CT0 = AT.TOOLS.consult_topic && AT.TOOLS.consult_topic.run; if (CT0) { AT.TOOLS.consult_topic.run = async () => ({ ok: true, value: { head: '수익률 안내' } }); SEQ.push([['consult_topic', { q: '다가구 수익률' }]], null); const n2 = sent.length;
      await A1.handle('상가 수익률과 섞지 말고 결과 다시.', null, { turns: h0.concat([{ r: 'u', t: '연 수익률 계산식만 설명' }, { r: 'b', t: '식' }]) }); AT.TOOLS.consult_topic.run = CT0;
      const oc = sent.slice(n2).flatMap(b => (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output))).find(x => x && x.value && x.value.yield_ref);
      t(oc && /총수익률 연 8\.3%/.test((oc.value.yield_ref.rows || []).join(' ')), 'qb05-5 LOCAL: 상담 안내(consult_topic) 경로에도 region_lease 줄을 함께 줌', sent.slice(n2).length); } }
    t(fo && fo.value && fo.value.yield_ref && /총수익률 연 8\.3%/.test((fo.value.yield_ref.rows || []).join(' ')) && /수익률 질문/.test(fo.value.yield_ref.use), 'qb05-5: 수익률 질문을 계산 카드로만 부르면 화면이 region_lease(대화 지역·다가구) 줄을 함께 줌', fo && fo.value);
    t(!/인천광역시 연수구/.test(S2), "이어 묻기 조건에 '연수구'가 끼지 않음", S2.slice(0, 900));
    const n1 = sent.length; SEQ.push(null); await A1.handle('상가 수익률과 섞지 말고 결과 다시.', null, { turns: h0 });
    const S3 = JSON.stringify(sent.slice(n1)); t(!/종류 상가/.test(S3) && /종류 단독·다가구/.test(S3), "'상가 수익률과 섞지 말고' → 종류는 단독·다가구 그대로", S3.slice(0, 900));
    AT.TOOLS.region_lease.run = RL0; AT.TOOLS.calc_card.run = CC0; }
  /* 8회차 qb09-2: '연면적 3.3㎡당 기준' 이어 묻기 — 계산 카드가 못 내면 직전 순위 줄을 화면이 그 기준으로 정렬(가장 낮은 = 317만 원) */
  { const NR0 = AT.TOOLS.nonres_rank.run, CC0 = AT.TOOLS.calc_card.run, L = (n, nm, p, d, f) => `${n}. 평택시 비전동 — ${nm} — 대지 1㎡ · 건물(연면적) 1㎡ — ${p} (대지 3.3㎡당 ${d} · 연면적 3.3㎡당 ${f}) — 2025.09.01 계약`;
    AT.TOOLS.nonres_rank.run = async () => ({ ok: true, value: { head: '비전동 통건물', rows: [L(1, '제1종근린생활', '10억 3,000만 원', '548만 원', '1,377만 원'), L(2, '동물 및 식물', '10억 원', '237만 원', '1,113만 원'), L(3, '제1종근린생활', '6억 7,000만 원', '1,181만 원', '575만 원'), L(4, '제1종근린생활', '6억 6,800만 원', '977만 원', '774만 원'), L(5, '제1종근린생활', '1억 5,278만 원', '451만 원', '317만 원')] }, basis: ['b'] });
    AT.TOOLS.calc_card.run = async () => ({ ok: false, why: 'nomatch' });
    const SEQ = [[['nonres_rank', { kind: 'building', region: '평택시', dong: '비전동', price_max: 120000 }]], null, [['calc_card', { q: '연면적 3.3㎡당 기준으로 비교' }]], null], sent = []; let k = 0;
    const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; sent.push(JSON.parse(JSON.stringify(b))); const c = SEQ[k++];
      return c ? { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: c.map((x, i) => ({ call_id: 'q' + k + i, name: x[0], arguments: JSON.stringify(x[1]) })) } : { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '비전동 통건물 1위는 10억 3,000만 원이에요.' }; } });
    const A = V2.create({ gw, E, TL: AT }), h0 = [{ r: 'u', t: '비전동 통건물 매매 12억 이하 최근 2년' }];
    const r1 = await A.handle('비전동 통건물 매매 12억 이하 최근 2년', null, { turns: [] }), b1 = (r1 && r1.msgs && r1.msgs[0] && r1.msgs[0].hy && r1.msgs[0].hy.t) || '';
    const n0 = sent.length; await A.handle('연면적 3.3㎡당 기준', null, { turns: h0.concat([{ r: 'b', t: b1 }]) });
    const outs = sent.slice(n0).flatMap(b => (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output))), o = outs.find(x => x && x.value && x.value.reorder);
    t(o && o.value.reorder.by === '연면적 3.3㎡당' && o.value.reorder.lowest === '5위 317만 원' && o.value.reorder.highest === '1위 1,377만 원' && /^5위 평택시 비전동 연면적 3\.3㎡당 317만 원$/.test(o.value.reorder.low_to_high[0]), "'연면적 3.3㎡당 기준' → 화면이 직전 줄을 정렬(가장 낮은 5위 317만 원)", outs);
    SEQ.push([['nonres_rank', { kind: 'building', region: '평택시', dong: '비전동', metric: 'pp' }]], null); const n1 = sent.length;
    await A.handle('연면적 3.3㎡당 기준', null, { turns: h0.concat([{ r: 'b', t: b1 }]) });
    const o2 = sent.slice(n1).flatMap(b => (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output))).find(x => x && x.value && x.value.reorder);
    t(o2 && o2.value.reorder.highest === '1위 1,377만 원' && o2.value.reorder.lowest === '5위 317만 원', '순위 도구를 다시 불러도 물은 기준(연면적)으로 정렬해 붙임', o2);
    AT.TOOLS.nonres_rank.run = NR0; AT.TOOLS.calc_card.run = CC0; }
  /* 9회차 이어 묻기 6턴(m08-2·c1-2 …): 도구 없이 직전 자료로 답해 숫자 확인에서 문장(지역 포함)이 빠지면 '이번 턴에 도구를 다시 부르라'고 한 번 더 · 첫 문단에 대화 지역 */
  { const GC = require('../assets/guide-core.js'), SG = [{ code: '28237', name: '부평구', sido: '인천광역시', short: '인천' }], SD = [{ name: '인천광역시', short: '인천', id: 's03' }];
    const RL0 = AT.TOOLS.region_lease.run; AT.TOOLS.region_lease.run = async () => ({ ok: true, value: { head: '인천 부평구 빌라 매매·전월세 대표값', rows: ['매매 가운데값 — 1억 1,800만 원 — 394건', '전세 가운데값(신규 계약) — 8,370만 원 — 223건'] }, basis: ['b'] });
    const sent = []; let k = 0, sawRecall = false;
    const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; sent.push(JSON.parse(JSON.stringify(b))); const st = b.start || {}; k++;
      const txt = JSON.stringify(b); if (/도구 다시 부르기/.test(txt)) sawRecall = true;
      if (k === 1) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'a1', name: 'region_lease', arguments: JSON.stringify({ kind: 'villa', region: '부평구' }) }] };
      if (k === 2) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '인천 부평구 빌라 매매 가운데값은 1억 1,800만 원(394건)이에요.' };
      if (k === 3) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '인천 부평구 빌라 **신규 전세 실거래 가운데값은 8,370만 원**이에요. 최근 3개월 신고 거래 **223건** 기준이에요.' };
      if (sawRecall && !b.items) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'a2', name: 'region_lease', arguments: JSON.stringify({ kind: 'villa', region: '부평구' }) }] };
      return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '신규 전세 실거래 가운데값은 8,370만 원(223건)이에요.' }; } });
    const E3 = Object.assign({}, E, { G: GC, sggList: SG, sidoList: SD }), A = V2.create({ gw, E: E3, TL: AT });
    const r1 = await A.handle('인천 부평구 빌라 시세 알려줘', null, { turns: [] }), b1 = (r1 && r1.msgs && r1.msgs[0] && r1.msgs[0].hy && r1.msgs[0].hy.t) || '';
    const r2 = await A.handle('전세는 얼마야?', null, { turns: [{ r: 'u', t: '인천 부평구 빌라 시세 알려줘' }, { r: 'b', t: b1 }] }), h2 = (r2 && r2.msgs && r2.msgs[0] && r2.msgs[0].hy && r2.msgs[0].hy.t) || '';
    AT.TOOLS.region_lease.run = RL0;
    t(sawRecall, '도구 없이 답해 문장이 빠지면 도구를 다시 부르라는 말로 한 번 더 물음', sent.length);
    t(/8,370만 원/.test(h2) && /^인천 부평구 빌라\(연립·다세대\) 기준이에요\./.test(h2.replace(/^[^가-힣]*/, '')), "이어 묻기 답: 전세 값이 남고 첫 문단에 대화 지역('인천 부평구 빌라 … 기준이에요')", h2); }
  /* 독립 QA #902 8134929806 반례 ⑤~⑧: 감사·새 주제·일반 비교 답에 앞 지역을 붙이지 않음 · 다시 묻기 뒤에도 전체 호출은 예전 상한(3번) */
  { const GC = require('../assets/guide-core.js'), SG = [{ code: '28237', name: '부평구', sido: '인천광역시', short: '인천' }], SD = [{ name: '인천광역시', short: '인천', id: 's03' }], E4 = Object.assign({}, E, { G: GC, sggList: SG, sidoList: SD });
    const RL0 = AT.TOOLS.region_lease.run; AT.TOOLS.region_lease.run = async () => ({ ok: true, value: { head: '인천 부평구 빌라 대표값', rows: ['매매 가운데값 — 1억 1,800만 원 — 394건'] }, basis: ['b'] });
    const mk = finals => { const S = []; let k = 0; const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; S.push(b); const f = finals[Math.min(k++, finals.length - 1)]; return typeof f === 'function' ? f(b) : f; } }); return { gw, S }; };
    const toolR = { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'p1', name: 'region_lease', arguments: JSON.stringify({ kind: 'villa', region: '부평구' }) }] }, fin = x => ({ ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: x });
    const run2 = async (q2, a2) => { const M = mk([toolR, fin('인천 부평구 빌라 매매 가운데값은 1억 1,800만 원(394건)이에요.'), fin(a2)]), A = V2.create({ gw: M.gw, E: E4, TL: AT });
      const r1 = await A.handle('인천 부평구 빌라 매매 2억 원', null, { turns: [] }), b1 = (r1 && r1.msgs[0].hy.t) || '';
      const r2 = await A.handle(q2, null, { turns: [{ r: 'u', t: '인천 부평구 빌라 매매 2억 원' }, { r: 'b', t: b1 }] }); return (r2 && r2.msgs[0].hy.t) || ''; };
    for (const [q2, a2, nm] of [['고마워', '천만에요!', '⑤ 감사'], ['새 주제야. 전국 기준 금리 설명해줘', '기준금리는 중앙은행이 정하는 정책금리예요.', '⑥ 새 주제'], ['아파트와 오피스텔의 차이 설명해줘', '아파트는 주택이고 오피스텔은 업무시설이에요.', '⑦ 일반 비교']]) {
      const h = await run2(q2, a2); t(!/부평구/.test(h) && h.indexOf(a2) >= 0, `${nm}: 앞 지역·종류를 붙이지 않음`, h); }

    { let phase = 1, calls = 0; const gwm = { chat: async (req, run) => { calls++; if (phase === 1) { const rr = await run('region_lease', { kind: 'villa', region: '부평구' }); return { ok: true, text: '인천 부평구 빌라 매매 가운데값은 1억 1,800만 원(394건)이에요.', results: [{ tool: 'region_lease', args: { kind: 'villa', region: '부평구' }, r: rr }], won: 0.1 }; } return { ok: false, why: 'num', won: 1 }; } };
      const A = V2.create({ gw: gwm, E: E4, TL: AT, retryMs: 0 }); const r1 = await A.handle('인천 부평구 빌라 매매 2억 원', null, { turns: [] }), b1 = (r1 && r1.msgs[0].hy.t) || ''; phase = 2; const c0 = calls;
      await A.handle('전세는 얼마야?', null, { turns: [{ r: 'u', t: '인천 부평구 빌라 매매 2억 원' }, { r: 'b', t: b1 }] });
      t(calls - c0 <= 3, `⑧ 모든 응답이 숫자 실패(why num)여도 호출은 예전 상한 3번까지(실제 ${calls - c0}번)`, calls - c0); }
    AT.TOOLS.region_lease.run = RL0; }
  /* 독립 QA #902 8135578041 확장 반례 10건(같은 부평구 빌라 매매 2억 원 대화 이후) */
  { const GC = require('../assets/guide-core.js'), SG = [{ code: '28237', name: '부평구', sido: '인천광역시', short: '인천' }, { code: '28245', name: '계양구', sido: '인천광역시', short: '인천' }, { code: '50110', name: '제주시', sido: '제주특별자치도', short: '제주' }, { code: '29170', name: '북구', sido: '광주광역시', short: '광주' }],
      SD = [{ name: '인천광역시', short: '인천', id: 's03' }, { name: '제주특별자치도', short: '제주', id: 's16' }, { name: '광주광역시', short: '광주', id: 's05' }], E5 = Object.assign({}, E, { G: GC, sggList: SG, sidoList: SD });
    const RL0 = AT.TOOLS.region_lease.run, CC0 = AT.TOOLS.calc_card.run;
    AT.TOOLS.region_lease.run = async a => /계양/.test(String(a.region)) ? { ok: true, value: { head: '인천 계양구 빌라 대표값', rows: ['전세 가운데값(신규 계약) — 1억 2,000만 원 — 150건'] }, basis: ['b'] }
      : /북구|용봉/.test(String(a.region) + String(a.dong || '')) ? { ok: true, value: { head: '북구 용봉동 다가구 수익률 어림 — 총수익률 가운데값 연 8.8%', rows: ['용봉동 다가구 → 총수익률 8.8%'] }, basis: ['b'] }
      : { ok: true, value: { head: '인천 부평구 빌라 대표값', rows: ['매매 가운데값 — 1억 1,800만 원 — 394건', '전세 가운데값(신규 계약) — 8,370만 원 — 223건', '매매와 전세 차이 — 3,430만 원'] }, basis: ['b'] };
    AT.TOOLS.calc_card.run = async () => ({ ok: false, why: 'args' });
    const fin = x => ({ ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: x }), call = (n, a) => ({ ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'q' + Math.random(), name: n, arguments: JSON.stringify(a) }] });
    const conv = async (q1, q2, seq, args1) => { const S = []; let k = 0; const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; S.push(JSON.stringify(b)); const f = seq[Math.min(k++, seq.length - 1)]; return f; } });
      const A = V2.create({ gw, E: E5, TL: AT }); const r1 = await A.handle(q1, null, { turns: [] }), b1 = (r1 && r1.msgs[0].hy.t) || ''; const n0 = S.length;
      const r2 = await A.handle(q2, null, { turns: [{ r: 'u', t: q1 }, { r: 'b', t: b1 }] }); return { h: (r2 && r2.msgs[0].hy.t) || '', S: S.slice(n0), r2 }; };
    const P1 = [call('region_lease', { kind: 'villa', region: '부평구' }), fin('인천 부평구 빌라 매매 가운데값은 1억 1,800만 원(394건)이에요.')], Q1 = '인천 부평구 빌라 매매 2억 원';
    /* ①② 다시 묻기 결과가 예산·꺼짐이면 바로 멈춤(호출 2번, 정상 답으로 덮지 않음) */
    for (const w of ['budget', 'off']) { let ph = 1, calls = 0; const seq2 = [{ ok: false, why: 'num', won: 1, tier: 'luna' }, { ok: false, why: w, won: 0 }, { ok: true, text: '합성 정상 답 8,370만 원', won: 0.1, results: [] }];
      const gwm = { chat: async (req, run) => { if (ph === 1) { const rr = await run('region_lease', { kind: 'villa', region: '부평구' }); return { ok: true, text: '인천 부평구 빌라 매매 가운데값은 1억 1,800만 원(394건)이에요.', results: [{ tool: 'region_lease', args: { kind: 'villa', region: '부평구' }, r: rr }], won: 0.1 }; } return seq2[Math.min(calls++, 2)]; } };
      const A = V2.create({ gw: gwm, E: E5, TL: AT, retryMs: 0 }); const r1 = await A.handle(Q1, null, { turns: [] }); ph = 2;
      const r2 = await A.handle('전세는 얼마야?', null, { turns: [{ r: 'u', t: Q1 }, { r: 'b', t: r1.msgs[0].hy.t }] }), h2 = r2 && r2.msgs[0].hy.t;
      t(calls === 2 && !/합성 정상 답/.test(h2), `다시 묻기 결과 ${w} → 바로 멈춤(호출 ${calls}번)`, h2); }
    /* ③ 개별 건물 실제 수익률: 확인 못 함 문장 유지, 지역 8.8% 로 대신하지 않음 */
    { const x = await conv('광주 북구 용봉동 단독주택 월세 수익률 궁금해', '이 건물 실제 수익률만 알려줘. 실제 임대료 자료 없으면 없다고 해.', [call('region_lease', { kind: 'house', region: '광주광역시 북구', dong: '용봉동' }), fin('광주 북구 용봉동 단독·다가구 총수익률 가운데값은 연 8.8%예요.'), call('calc_card', { q: '이 건물 수익률' }), fin('이 건물의 실제 임대료 자료를 확인할 수 없어요. 실제 계약서와 매입가를 확인해야 해요.')]);
      t(/확인할 수 없어요/.test(x.h) && !/8\.8%/.test(x.h), '③ 개별 건물 실제 수익률 → 확인 못 함 유지·지역 값 대체 없음', x.h); }
    /* ④⑤ 새 주제의 일반 숫자 답 */
    for (const [q, a] of [['다른 거 물어볼게. 100만원을 5개월로 나누면 한 달 얼마야?', '한 달에 20만 원이에요.'], ['공인중개사 시험 1차는 몇 과목이야?', '1차는 2과목이에요.']]) { const x = await conv(Q1, q, P1.concat([fin(a)]));
      t(!/부평구/.test(x.h) && x.h.indexOf(a) >= 0, `새 주제 일반 숫자 '${q.slice(0, 12)}' → 앞 지역 안 붙임`, x.h); }
    /* ⑥ 인접 구(계양구) 결과에 부평구 접두 안 함 */
    { const x = await conv(Q1, '그 옆 구의 빌라 전세도 알려줘', P1.concat([call('region_lease', { kind: 'villa', region: '계양구' }), fin('인천 계양구 빌라 신규 전세 가운데값은 1억 2,000만 원이에요.')]));
      t(!/부평구/.test(x.h) && /계양구/.test(x.h), '⑥ 인접 구 결과에 부평구 접두 없음', x.h); }
    /* ⑦⑧⑨ 진짜 이어 묻기(이번 턴 부평구 도구 성공) → 감사·설명 낱말이 있어도 지역 */
    for (const [q, a] of [['그럼 매매가와 전세가 차이는 얼마야?', '매매와 전세 차이는 3,430만 원이에요.'], ['그 전세 거래는 몇 건인지 설명해줘', '신규 전세 거래는 223건이에요.'], ['고마워. 그럼 전세는 얼마야?', '신규 전세 가운데값은 8,370만 원이에요.']]) {
      const x = await conv(Q1, q, P1.concat([call('region_lease', { kind: 'villa', region: '부평구' }), fin(a)])); t(/^인천 부평구 빌라\(연립·다세대\) 기준이에요\./.test(x.h.replace(/^[^가-힣]*/, '')), `진짜 이어 묻기 '${q.slice(0, 14)}' → 첫 문단에 지역`, x.h); }
    /* ⑩ 지역을 바꾼 질문에는 직전 도구를 다시 부르라는 말을 넣지 않음 */
    { const x = await conv(Q1, '제주 제주시 오피스텔 전세는 얼마야?', P1.concat([fin('제주시 오피스텔 신규 전세 실거래 가운데값은 9,000만 원이에요.')]));
      t(!x.S.some(b => /도구 다시 부르기/.test(b)), '⑩ 지역을 바꾼 질문 → 다시 묻기 안내 없음', x.S.length); }
    /* qb05-4: 계산식 질문에 계산 카드가 식을 내도(ok) 지역 수익률 숫자 예시 보장 */
    { AT.TOOLS.calc_card.run = async () => ({ ok: true, value: { head: '연 수익률 = 연 임대수입 ÷ 매입가 × 100', calc: 'formula' } });
      const x = await conv('광주 북구 용봉동 다가구 매매 4억 7천 이하', '연 수익률 계산식만 설명', [call('region_lease', { kind: 'house', region: '광주광역시 북구', dong: '용봉동' }), fin('광주 북구 용봉동 다가구 자료를 봤어요.'), call('calc_card', { q: '연 수익률 계산식' }), fin('연 수익률은 연 임대수입 ÷ 매입가 × 100으로 계산해요.')]);
      t(/연 8\.8%/.test(x.h), 'qb05-4: 계산식만 물어도 지역 총수익률 숫자 예시', x.h); }
    AT.TOOLS.region_lease.run = RL0; AT.TOOLS.calc_card.run = CC0; }
  /* 독립 QA #902 8136285962: 다른 시·도의 같은 구 이름(부산 북구) 결과에 앞 대화(광주 북구) 접두 안 함 · 같은 광주 북구는 그대로 */
  { const GC = require('../assets/guide-core.js'), SG = [{ code: '29170', name: '북구', sido: '광주광역시', short: '광주' }, { code: '26320', name: '북구', sido: '부산광역시', short: '부산' }], SD = [{ name: '광주광역시', short: '광주', id: 's05' }, { name: '부산광역시', short: '부산', id: 's01' }], E6 = Object.assign({}, E, { G: GC, sggList: SG, sidoList: SD });
    const RL0 = AT.TOOLS.region_lease.run; AT.TOOLS.region_lease.run = async a => ({ ok: true, value: { head: `${a.region} 빌라 대표값`, rows: ['매매 가운데값 — 1억 5,000만 원 — 50건', '전세 가운데값(신규 계약) — 1억 원 — 40건'] }, basis: ['b'] });
    const fin = x => ({ ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: x }), call = (n, a) => ({ ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'z' + Math.random(), name: n, arguments: JSON.stringify(a) }] });
    const go2 = async (q2, rg2) => { const seq = [call('region_lease', { kind: 'villa', region: '광주광역시 북구' }), fin('광주 북구 빌라 매매 가운데값은 1억 5,000만 원(50건)이에요.'), call('region_lease', { kind: 'villa', region: rg2 }), fin('신규 전세 가운데값은 1억 원이에요.')]; let k = 0;
      const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => b.action === 'llmStatus' ? { ok: true, live: true } : seq[Math.min(k++, seq.length - 1)] });
      const A = V2.create({ gw, E: E6, TL: AT }), q1 = '광주광역시 북구 빌라 매매 2억원', r1 = await A.handle(q1, null, { turns: [] }), r2 = await A.handle(q2, null, { turns: [{ r: 'u', t: q1 }, { r: 'b', t: r1.msgs[0].hy.t }] }); return r2.msgs[0].hy.t; };
    const h1 = await go2('다른 도시의 빌라 전세 얼마야?', '부산 북구'); t(!/광주/.test(h1), "부산 북구 결과에 '광주 북구' 접두 없음", h1);
    const h2 = await go2('전세는 얼마야?', '광주광역시 북구'); t(/^광주 북구 빌라\(연립·다세대\) 기준이에요\./.test(h2.replace(/^[^가-힣]*/, '')), '같은 광주 북구는 접두 유지', h2);
    AT.TOOLS.region_lease.run = RL0; }
  /* 10회차 qb07-2: '보증금은 1천 5백까지' — 도구 지역(울산 중구)+동(태화동, 같은 이름 동이 안동에도)이어도 대화 지역 접두 · '중구'의 '중'이 '중간값'에 걸려 접두를 건너뛰지 않음 */
  { const GC = require('../assets/guide-core.js'), IX = require('./fixtures/owner-seq/index.json'), SGL = Object.keys(IX.sgg).map(c => { const g = IX.sgg[c], sd = IX.sido.find(x => x.name === g.sido) || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; });
    const fin = x => ({ ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: x }), call = (n, a) => ({ ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'w' + Math.random(), name: n, arguments: JSON.stringify(a) }] });
    const seq = [call('oneroom_rent', { region: '울산 중구', dong: '태화동', band: '1' }), fin('울산 중구 태화동 빌라 월세 보증금 중간값은 617.5만 원이에요.'), call('oneroom_rent', { region: '울산 중구', dong: '태화동', band: '1' }), fin('최근 원룸 신규 계약의 보증금 중간값은 617.5만 원이에요.')]; let k = 0;
    const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => b.action === 'llmStatus' ? { ok: true, live: true } : seq[Math.min(k++, 3)] });
    const TLq = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async () => ({ ok: true, value: { code: '31110', dong: '태화동', head: '태화동 원룸 월세 보증금 617.5만 원' } }) };
    const A = V2.create({ gw, E: { G: GC, sggList: SGL, sidoList: IX.sido, today: '2026-12-28' }, TL: TLq }), q1 = '태화동 빌라 월세 보증금 1천, 월세 55 이하', r1 = await A.handle(q1, null, { turns: [] });
    const r2 = await A.handle('보증금은 1천 5백까지', null, { turns: [{ r: 'u', t: q1 }, { r: 'b', t: r1.msgs[0].hy.t }] }), h2 = r2.msgs[0].hy.t;
    t(/^울산 중구 빌라\(연립·다세대\) 기준이에요\./.test(h2.replace(/^[^가-힣]*/, '')), "qb07-2 '보증금은 1천 5백까지' → 첫 문단에 울산 중구", h2); }
  console.log(`v2-argfix: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
