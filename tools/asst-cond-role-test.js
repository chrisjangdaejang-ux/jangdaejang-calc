/* 새 구조 — 계산에 쓰는 돈·금리·기간(asst-contract money). AI 는 사용자가 말한 숫자를 대상(집·새 대출·이미 있는 대출·나)마다 나눠 적고, 어느 것을 계산에 쓰는지는 프로그램이 정함.
   1/2 실제 AI 339턴에서 막히거나 틀린 말과 ChatGPT HOLD 반례(실제 AI 호출 없음). node tools/asst-cond-role-test.js */
'use strict';
const { A, C, T, S, SD, G, LLM, TAX, ADJ, t, setSec, talk, last, W, N3, finish } = require('./asst-cond-kit.js');
const H = (what, amount, x) => Object.assign({ what, type: 'home', amount }, x), N = (what, amount, x) => Object.assign({ what, type: 'new_loan', amount }, x), O = (what, x) => Object.assign({ what, type: 'old_loan' }, x), ME = x => Object.assign({ what: '나', type: 'me' }, x), nn = o => JSON.parse(JSON.stringify(o));
const K = (tool, q, things, x) => [tool, nn(Object.assign({ asked: q.split(/[,.?!]/).filter(Boolean).pop().trim(), unsure: '', things }, x || {}))], CO = { kind: 'comm' };
const ran = (r, n) => r.ran.filter(x => x[0] === n).map(x => x[1]), go = async (L, o) => last(await talk(L.map(([q, calls, say]) => ({ q, calls: calls || [], say })), o));
(async () => {
  let r, q;
  setSec('1 실제로 막히거나 틀린 말');
  q = '신용카드 연 17%와 자동차 할부 5년 이용 중인 제가 주택담보대출 4억 원 받으면 월 상환액이 얼마인가요?';
  r = await go([[q, [K('loan_payment', q, [O('신용카드', { rate: 17 }), O('자동차 할부', { years: 5 }), N('주택담보대출', 40000)])]]]); let p = ran(r, 'loan_payment')[0] || {};
  t(p.principal === 40000 && p.rate !== 17 && p.years === 30, 'L4 카드 금리·할부 기간을 쓰지 않음', p); t(/주택담보대출 4억 원만 계산했고/.test(r.text) && /연 17%/.test(r.text) && /넣지 않았어요/.test(r.text) && !/→/.test(r.text), 'L4 무엇을 빼고 계산했는지 자연스러운 한 문장', r.text);
  for (const bad of [[N('주택담보대출', 40000, { rate: 17 }), O('신용카드', { rate: 17 })], [N('주택담보대출', 40000, { years: 5 }), O('자동차 할부', { years: 5 })]]) { r = await go([[q, [K('loan_payment', q, bad)]]]); p = ran(r, 'loan_payment')[0]; if (bad[0].rate) t(p && p.principal === 40000 && p.rate == null && p.years === 30 && /연 17%/.test(r.text) && /넣지 않았어요/.test(r.text), 'L4 한 번 말한 17%를 두 대출에 적어도 카드 금리로 보고 가정으로 계산', [p, r.text]); }
  q = '신용카드 연 17%와 할부 5년 중인데 4억 대출이면 월 얼마'; r = await go([[q, [['calc_card', { q }]]]], { fake: { calc_card: () => ({ ok: true, value: { calc: 'math', ex: '원리금균등 = 원금 × 월이율', head: '월 994만 원' } }) } }); t(!/994/.test(r.text + r.cards), 'E-L4 계산 카드로 대출을 셈하지 않음', r.text);

  q = '금천구 아파트 6억 사려는데 연봉 7천이고 기존 대출 금리는 5%예요. 대출 한도 얼마나 돼요?';
  r = await go([[q, [K('loan_limit', q, [H('금천구 아파트', 60000), ME({ income: 7000, per: 'year' }), O('기존 대출', { rate: 5 })], { own: 'none', code: '11545' })]]]); p = ran(r, 'loan_limit')[0] || {}; t(p.price === 60000 && p.income === 7000 && p.rate == null && p.debt == null, 'RATE2 기존 대출 금리를 새 대출 금리로 쓰지 않고 계산', [p, r.why]); t(/확정 전/.test(r.why), 'RATE2 갚는 돈을 몰라 확정 전이라고 밝힘', r.why.slice(-500));

  const MX = '봉연 4천 맞이벌 아니고요, 금천구 상가 매매 3억 대출 가능할까요?', m0 = [MX, [K('comm_loan', MX, [H('상가', 30000), ME({ income: 4000, per: 'year' })], CO)]];
  r = await go([m0]); t((ran(r, 'comm_loan')[0] || {}).price === 30000 && /2억 1,000만/.test(r.why), 'MX029R-0 봉연 4천이 있어도 상가 한도는 계산', r.why.slice(-300));
  r = await go([[MX, [K('comm_loan', MX, [H('상가', 30000)], { kind: 'comm', unsure: '봉연 4천' })]]]); t((ran(r, 'comm_loan')[0] || {}).price === 30000, 'MX029R-0 4천이 분명하지 않아도 상가 한도는 계산', r.why.slice(-300));
  r = await go([m0, ['기존 대출이 3천 어있여', [K('comm_loan', '기존 대출이 3천 어있여', [H('상가', 30000), O('기존 대출', { amount: 3000 })], CO)]]]); t((ran(r, 'comm_loan')[0] || {}).price === 30000 && /이미 있는 대출은 이 상한에 넣지 않았어요/.test(r.why), 'MX029R-1 잔액을 알려 줘도 상한을 다시 말함', r.why.slice(-400));
  q = '금리가 오르면 얼마나 늘어요?'; r = await go([m0, [q, [K('loan_payment', q, [H('상가', 30000)])]]]); t((ran(r, 'loan_payment')[0] || {}).principal === 21000 && /앞에서 본 한도 2억 1,000만 원/.test(r.text) && /금리가 1%p 올라/.test(r.why), 'MX029R-2 매매가 3억이 아니라 앞에서 본 한도로 계산하고 오르는 금액을 줌', [ran(r, 'loan_payment'), r.text]);
  r = await go([m0, [q, [K('loan_payment', q, [N('상가 대출', 30000)])]]]); t(!ran(r, 'loan_payment').length, 'MX029R-2 매매가를 새 대출로 바꿔 적어도 계산하지 않음(앞 조회에 그런 대출이 없음)', ran(r, 'loan_payment'));
  r = await go([m0, [q, [K('loan_payment', q, [N('상가 대출', 21000)])]]]); t((ran(r, 'loan_payment')[0] || {}).principal === 21000 && /빌릴 금액을 말씀하지 않아, 앞에서 본 한도 2억 1,000만 원/.test(r.text), 'V22 한도로 계산하면 그렇다고 밝힘', r.text);
  q = '아 예사는 10억이야'; r = await go([m0, [q, [K('comm_loan', q, [H('상가', 30000), ME({ budget: 100000 })], CO)]]]); t((ran(r, 'comm_loan')[0] || {}).price === 30000, 'MX029R-3 예산 10억을 매매가로 쓰지 않음', r.ran);
  r = await go([m0, [q, [K('comm_loan', q, [], { kind: 'comm', unsure: '예사는 10억' })]]]); t(!ran(r, 'comm_loan').length, 'MX029R-3 분명하지 않으면 계산하지 않음', r.ran);
  r = await go([m0, [q, [K('comm_loan', q, [H('상가', 100000)], CO)]]]); t(!ran(r, 'comm_loan').length || /3억 원에서 10억 원으로 바꿔 계산했어요/.test(r.text), 'MX029R-3 매매가로 바꿔 적으면 바꿨다고 밝힘', r.text);
  /* 첫 턴에 매매가만 말함(HOLD 반례): 한도부터 구하게 하고 그 한도로 */
  q = '금천구 상가 매매 3억인데 대출받으면 월 상환액이 얼마예요?'; { const lp = K('loan_payment', q, [H('상가', 30000), N('대출')]); r = await go([[q, [lp, K('comm_loan', q, [H('상가', 30000)], CO), K('loan_payment', q, [H('상가', 30000), N('상가 대출')])]]]); p = ran(r, 'loan_payment'); t(p.length === 1 && p[0].principal === 21000 && /cap_first/.test(r.why) && /앞에서 본 한도/.test(r.text), 'V22 매매가가 아니라 한도 2억 1,000만 원으로', [p, r.text]); }
  /* 예산인지 매매가인지 */
  for (const [say, asks] of [['아 예사는 10억이야', 1], ['10억이야', 1], ['아니 상가가 10억이야', 0], ['매매가는 10억이에요', 0]]) { r = await go([m0, [say, [K('comm_loan', say, [H('상가', 100000)], CO)]]]); t(!!asks === !ran(r, 'comm_loan').length && (!asks || /매매가인가요, 아니면 쓸 수 있는 예산인가요/.test(r.why)), `MX029R-3 '${say}'`, [r.ran, r.why.slice(-200)]); }
  q = '기존 월 50만 갚고 있고 새 대출은 월 150만까지 감당, 얼마 빌려?'; r = await go([[q, [K('afford', q, [O('기존 대출', { pay: 50, per: 'month' }), N('새 대출', undefined, { pay: 150, per: 'month' })])]]]); t((ran(r, 'afford')[0] || {}).pay === 150 && /3억 1,4/.test(r.why), 'CAP-0 지역 없이 빌릴 원금을 계산', r.why.slice(-500)); for (const [pay, lo, hi] of [[150, 31400, 31500], [80, 16700, 16800], [300, 62800, 62900]]) { const q2 = `새 대출은 월 ${pay}만까지 감당돼요. 얼마 빌릴 수 있어요?`; r = await go([[q2, [K('loan_payment', q2, [N('새 대출', undefined, { pay, per: 'month' })])]]]); p = ran(r, 'loan_payment')[0] || {}; t(p.principal >= lo && p.principal <= hi && /까지 빌리는 셈이에요/.test(r.text), `CAP-0 월 ${pay}만 원`, [p, r.text]); }
  q = '금천구 아파트 6억, 연봉 7천, 기존 대출 잔액 1억 있어요. 한도?'; r = await go([[q, [K('loan_limit', q, [H('아파트', 60000), ME({ income: 7000, per: 'year' }), O('기존 대출', { amount: 10000 })], { own: 'none', code: '11545' })]]]); p = ran(r, 'loan_limit')[0] || {}; t(p.price === 60000 && p.debt == null && !/한도[^.]{0,10}0원/.test(r.why), 'BAL2 잔액 1억을 1년 원리금으로 넣지 않음', p);
  q = '월급 500인데 6억 집 대출 얼마나'; r = await go([[q, [K('loan_limit', q, [H('집', 60000), ME({ income: 500, per: 'month' })], { own: 'none', code: '11545' })]]]); t((ran(r, 'loan_limit')[0] || {}).income === 6000, '월급 500 → 연 6,000', ran(r, 'loan_limit'));
  r = await go([[q, [K('loan_limit', q, [H('집', 60000), ME({ income: 500 })], { own: 'none', code: '11545' })]]]); t(!ran(r, 'loan_limit').length && /한 달치인지/.test(r.why), '월급인지 연봉인지 적지 않으면 다시 적게', r.why.slice(-300));

  setSec('2 묻지 않은 계산');
  const L9 = ['4억 대출 30년이면 한 달에 얼마 내?', [K('loan_payment', '4억 대출 30년이면 한 달에 얼마 내?', [N('대출', 40000, { years: 30 })])]];
  for (const g of N3.slice(0, 30)) { q = `${g.sido} ${g.name}랑 다른 데 중 어디가 더 비싼 거야?`; r = await go([L9, [q, [['area_trades', { kind: 'apt', region: `${g.sido} ${g.name}`, place_src: 'now', place_said: g.name }], ['loan_payment', { asked: '4억 대출 30년이면 한 달에 얼마 내', unsure: '', things: [N('대출', 40000, { years: 30 })] }]]]]); t(!ran(r, 'loan_payment').length && !/대출 4억|계산했어요/.test(r.text), `LA-10 ${g.name} 동네 비교에 앞 턴 대출을 붙이지 않음`, r.text); }
  q = '금리 5%면?'; r = await go([L9, [q, [['loan_payment', { asked: '금리', unsure: '', things: [N('대출', 40000, { years: 30, rate: 5 })] }]]]]); t((ran(r, 'loan_payment')[0] || {}).rate === 5 && ran(r, 'loan_payment')[0].years === 30, 'L20-12 이어 묻기는 계산', r.ran);
  r = await go([L9, ['그럼 5프로는 어때', [['loan_payment', { asked: '월 상환액', unsure: '', things: [N('대출', 40000, { rate: 5 })] }], ['loan_payment', { asked: '월 상환액', unsure: '', things: [N('대출', 40000, { rate: 5 })] , use: '대출' }]]]]); t(ran(r, 'loan_payment').length >= 1, '지역 자료를 부르지 않은 이어 묻기는 되묻지 않고 계산', r.ran);
  t(!/계산했어요/.test((await go([L9])).text), '금액이 하나뿐이면 해명하지 않음');

  setSec('3 금액·금리·기간 조합');
  const AMT = [[3000, '3천만 원'], [15000, '1억 5천만 원'], [40000, '4억 원'], [72000, '7억 2천만 원'], [120000, '12억 원']], RT = [3.2, 4.5, 5, 6.8], YR = [10, 20, 30, 35], OT = [['신용카드', 17], ['마이너스통장', 7.5], ['기존 전세대출', 4.1], ['사업자 대출', 6.3]]; let i = 0;
  for (const [v, s] of AMT) for (const rt of RT) for (const y of YR) { i++; const [on, or] = OT[i % 4], oy = [3, 5, 7][i % 3], hv = AMT[(i + 2) % 5]; if (or === rt || oy === y || hv[0] === v) continue;
    q = `${on} 금리 ${or}%, 자동차 할부 ${oy}년, 집은 ${hv[1]}짜리. ${s}을 연 ${rt}%로 ${y}년 빌리면 한 달에 얼마예요?`; const all = [O(on, { rate: or }), O('자동차 할부', { years: oy }), H('집', hv[0]), N('새 대출', v, { rate: rt, years: y })];
    r = await go([[q, [K('loan_payment', q, all)]]]); p = ran(r, 'loan_payment')[0] || {}; t(p.principal === v && p.rate === rt && p.years === y, `${s} ${rt}% ${y}년`, [p, r.why.slice(-200)]);
    /* 새 대출 금액을 비움 → 집값으로 계산하지 않고 물음 · 집값을 새 대출에도 적음 → 막음 · 말하지 않은 금리 → 비교용이라고 밝힘 */
    r = await go([[q, [K('loan_payment', q, [H('집', hv[0]), N('새 대출')])]]]); t(!ran(r, 'loan_payment').length && /cap_first/.test(r.why), `${hv[1]} 집값을 원금으로 쓰지 않음`, ran(r, 'loan_payment'));
    r = await go([[q, [K('loan_payment', q, [H('집', hv[0]), N('새 대출', hv[0])])]]]); t(!ran(r, 'loan_payment').length, `${hv[1]}을 집과 대출 두 곳에 적으면 막음`, ran(r, 'loan_payment')); }

  setSec('4 집값·보증금·소득 조합(전국)');
  for (const g of N3) { i++; const [pv, ps] = AMT[1 + i % 4], [jv, js] = AMT[i % 3 === 0 ? 0 : 1], inc = [3800, 5200, 7000, 9600][i % 4]; if (pv === jv) continue;
    q = `${g.sido} ${g.name} 상가 매매 ${ps}인데 보증금 ${js} 끼고 있어요. 대출은 얼마나 나와요?`; r = await go([[q, [K('comm_loan', q, [H('상가', pv, { deposit: jv })], CO)]]]); t((ran(r, 'comm_loan')[0] || {}).price === pv, `${g.name} 상가 ${ps}`, r.ran);
    q = `${g.sido} ${g.name} 아파트 ${ps}, 연봉 ${inc}만 원이면 대출 한도는?`; r = await go([[q, [K('loan_limit', q, [H('아파트', pv), ME({ income: inc, per: 'year' })], { own: 'none', code: g.code })]]]); p = ran(r, 'loan_limit')[0] || {}; t(p.price === pv && p.income === inc, `${g.name} 아파트 ${ps} · 소득 ${inc}`, p);
    q = `${g.sido} ${g.name} 전세 보증금 ${js}, 전세대출 얼마까지 돼요?`; r = await go([[q, [K('jeonse_loan', q, [H('전셋집', undefined, { deposit: jv })], { gu: `${g.sido} ${g.name}` })]]]); const reg = /^(11|28|41)/.test(g.code) ? '수도권"' : '수도권 밖'; t((ran(r, 'jeonse_loan')[0] || {}).deposit === jv && (/수도권 밖/.test(r.why) === !/^(11|28|41)/.test(g.code)), `${g.name} 전세 ${js} ${reg}`, r.why.slice(-400)); }
  { const D = C.extend(LLM.toolDefs(T)); setSec('5 도구 칸'); Object.entries(C.SLOTS).forEach(([n, L]) => { const d = D.find(x => x.name === n), P = d.parameters; t(L.every(k => !P.properties[k] && P.required.indexOf(k) < 0) && P.properties.things && ['things', 'unsure', 'asked'].every(k => P.required.indexOf(k) >= 0), `${n}: 계산 칸은 AI 에게 보이지 않음`, P.required); if (!/^(acq_tax|closing_costs)$/.test(n)) t(!/(principal|balance·|cur_rate|price 매매가|deposit 보증금 필수|income·cash)/.test(d.description) && d.description.length <= 600, `${n}: 설명에 숨긴 칸 이름이 없음`, d.description); }); }
  setSec('6 첫 턴의 역할·기간·한도·0%');
  { const WH = [['상가', '금천구 상가'], ['아파트', '마포구 아파트'], ['땅', '춘천시 땅'], ['오피스텔', '일산 오피스텔'], ['건물', '수성구 건물']], why = x => (/"why":"(\w+)"/.exec(x.why) || [])[1] || '';
    for (const [w, pl] of WH) for (const [v, vt] of [[30000, '3억'], [85000, '8억 5천'], [120000, '12억']]) for (const pw of ['매매', '매매가', '시세']) { const q0 = `${pl} ${pw} ${vt}인데 대출받으면 월 상환액이 얼마예요?`, bad = [N(w + ' 대출', v, { years: 30 })];
        r = await go([[q0, [K('loan_payment', q0, bad)]]]); t(!ran(r, 'loan_payment').length && why(r) === 'role_check', `${q0} — 매매가를 빌릴 돈으로 계산하지 않음`, [r.ran, r.text]);
        r = await go([[q0, [K('loan_payment', q0, bad), K('loan_payment', q0, [H(w, v), N(w + ' 대출')])]]]); t(!ran(r, 'loan_payment').length, `${q0} — 집에 옮겨 적으면 한도부터`, r.ran);
        const q1 = `${pl} 살 건데 ${vt} 대출받으면 월 상환액이 얼마예요?`; r = await go([[q1, [K('loan_payment', q1, [N(w + ' 대출', v)])]]]); t((ran(r, 'loan_payment')[0] || {}).principal === v, `${q1} — 맞는 호출은 바로 계산`, [r.ran, why(r)]); }
    for (const c of ['신용카드', '카드', '할부', '마이너스 통장', '학자금 대출']) for (const rt of [3.9, 6, 17]) { const q0 = `${c} 이자가 연 ${rt}%인데 주택담보대출 4억 원을 30년 갚으면 월 얼마?`, bad = [N('주택담보대출', 40000, { rate: rt, years: 30 })];
        r = await go([[q0, [K('loan_payment', q0, bad)]]]); t(!ran(r, 'loan_payment').length && why(r) === 'role_check', `${q0} — 금리를 그대로 쓰지 않음`, r.ran);
        r = await go([[q0, [K('loan_payment', q0, bad), K('loan_payment', q0, bad)]]]); t(ran(r, 'loan_payment').length === 1, `${q0} — 확인은 한 번만`, r.ran);
        const q1 = `주택담보대출 4억 원을 연 ${rt}%로 30년 갚으면 월 얼마? ${c}도 쓰고 있어요`; r = await go([[q1, [K('loan_payment', q1, [N('주택담보대출', 40000, { rate: rt, years: 30 })])]]]); t((ran(r, 'loan_payment')[0] || {}).rate === rt, `${q1} — 맞는 금리는 바로 계산`, [r.ran, why(r)]); }
    for (const y of [3, 5, 7, 10]) { const q0 = `자동차 할부 ${y}년 이용 중인데 주택담보대출 4억 원 받으면 한 달에 얼마인가요?`; for (const x of [{ years: y }, { years: y, rate: 4 }]) { r = await go([[q0, [K('loan_payment', q0, [O('자동차 할부', { years: y }), N('주택담보대출', 40000, x)])]]]); t((ran(r, 'loan_payment')[0] || {}).years === 30, `${q0} — 할부 기간을 새 대출에 쓰지 않음`, r.ran); }
      const q2 = `자동차 할부 ${y}년 이용 중인데 신용대출 4천만 원을 ${y}년 갚으면 한 달에 얼마인가요?`; r = await go([[q2, [K('loan_payment', q2, [O('자동차 할부', { years: y }), N('신용대출', 4000, { years: y })])]]]); t((ran(r, 'loan_payment')[0] || {}).years === y, `${q2} — 두 번 말한 기간은 그대로`, r.ran); }
    for (const [p, rt, y] of [[150, 5, 10], [200, 4.5, 20], [90, 3, 15]]) { const q0 = `매달 ${p}만원을 연 ${rt}%로 ${y}년 갚으면 얼마 빌릴 수 있어요?`; r = await go([[q0, [K('afford', q0, [N('대출', undefined, { pay: p, per: 'month', rate: rt, years: y })])]]]); const a0 = ran(r, 'afford')[0] || {}; t(a0.term === y && a0.rate === rt && a0.pay === p, `${q0} — 기간도 넘김`, r.ran); }
    for (const v of [3000, 12000]) { const q0 = `대출 ${v === 3000 ? '3천만' : '1억 2천만'}원을 연 0%로 5년 갚으면 월 얼마?`; r = await go([[q0, [K('loan_payment', q0, [N('대출', v, { rate: 0, years: 5 })])]]]); t((ran(r, 'loan_payment')[0] || {}).rate === 0 && r.text.indexOf(`${v / 60}만 원`) >= 0, `${q0}`, [r.ran, r.text]); }
    { const q1 = '상가 매매 3억이면 대출 한도 얼마예요?', m1 = [q1, [K('comm_loan', q1, [H('상가', 30000)], CO)]], q2 = '다른 상가 매매 10억이면 대출 월 상환액 얼마예요?', q3 = '그 대출 월 상환액은?'; r = await go([m1, [q2, [K('loan_payment', q2, [H('다른 상가', 100000)])]]]); t(!ran(r, 'loan_payment').length && why(r) === 'cap_first', '다른 매물에 앞 한도를 쓰지 않음', r.ran); r = await go([m1, [q3, [K('loan_payment', q3, [H('상가', 30000)])]]]); t((ran(r, 'loan_payment')[0] || {}).principal === 21000, '같은 매물이면 앞 한도로', [r.ran, r.text]); } }

  finish('금액의 역할');
})();
