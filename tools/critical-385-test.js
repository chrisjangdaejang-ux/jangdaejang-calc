/* calc #385 배포차단 재현·회귀 시험 — 주택 매매 전용 대출 도구(loan_limit·afford·계산기 카드 주택 대출 시나리오)를
   상가·건물·토지·오피스텔 매수나 전세·월세 보증금(임차)에 부르거나 답하지 않는지, 지역 구분이 대화 지역에서만 나오는지, 불분명한 금액이 매매가가 되지 않는지.
   ① MX029(서울 금천구 상가 3억 → 기존 대출 3천 → 한도? → '아 예사는 10억이야') 다턴 재현: 실제 AI가 부른 그대로(group reg → local, price 10억)를 흉내 낸 가짜 AI
   ② MX032(전남 아파트 월세 보증금 2천·월 80만 → 보증금 500만 정정 → 신혼부부) 다턴 재현: afford·loan_limit·calc_card(특례대출)
   ③ 새 표현(정정·전환·오타·지역·부동산 종류) 거래 범위 읽기
   ④ 주택 정상 경로 보존(아파트 매매 대출 한도·afford·지역 구분 바로잡기·가정 금액 '7억이면?')
   ⑤ 금액 역할 공용 조건표(ChatGPT 독립 검증 12/20 02:33 — 어림 말·여러 금액·같은 금액 다른 역할) · H1(12/20 03:33 — 먼저 보인 계산 카드와 본문 금리 같게,
     기존 대출 1년 원리금·매달 납입액·잔액·기존 금리를 새 원금·새 금리로 읽지 않게)
   바깥 호출 없음(가짜 AI), 비용 0원. 실행: node tools/critical-385-test.js */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const R = require('./assistant-eval/run.js'), TL = require('../assets/assistant-tools.js'), LLM = require('../assets/llm-gateway.js'), HYB = require('../assets/assistant-hybrid.js'), L = require('../assets/loan-core.js'), DS = require('../assets/asst-deal-scope.js');
let ok = 0, bad = 0;
const check = (name, cond, info) => { if (cond) { ok++; console.log('통과 ' + name); } else { bad++; console.log('실패 ' + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 700) : '')); } };

(async () => {
  const E = Object.assign(R.envOf(), { rules: R.rulesOf() }); E.L = E.L || L;
  /* 주택 대출 계산 엔진(L.limit) 호출 감시 — 막힌 대화에서는 한 번도 불리면 안 됨 */
  let limitCalls = 0; const limit0 = E.L.limit; E.L = Object.assign({}, E.L, { limit: function () { limitCalls++; return limit0.apply(this, arguments); } });
  const o = { G: E.G, ex: { sgg: E.sggList, sido: E.sidoList }, R: L.R, REG: E.REG, today: E.today };

  /* 가짜 AI: 턴마다 정해 둔 도구 호출(실제 AI 시험 50219944682 의 잘못된 호출 그대로) → 받은 도구 결과를 기록하고 결과 head 를 답으로 */
  async function talk(script) {
    const users = [], turns = [], log = [];
    const pres = [];
    for (const step of script) {
      const sent = [];
      const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => {
        if (b.action === 'llmStatus') return { ok: true, live: true };
        sent.push(JSON.parse(JSON.stringify(b)));
        const outs = (b.items || []).filter(i => i && i.type === 'function_call_output');
        if (!outs.length && step.calls.length) return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'tool', items: [{ role: 'user', content: step.u }], calls: step.calls.map((c, i) => ({ call_id: 'c' + i, name: c[0], arguments: JSON.stringify(c[1]) })) };
        const vs = outs.map(x => { try { return JSON.parse(x.output); } catch (e) { return {}; } });
        const txt = vs.map(v => v.value && (v.value.head || (v.value.ask && v.value.ask.t) || (v.value.max != null ? `대출 한도 ${v.value.max}` : '')) || (v.value && v.value.ask && v.value.ask.t) || '').filter(Boolean).join(' ') || '확인 방법을 안내해 드릴게요.';
        return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'final', text: txt };
      } });
      gw.state.srvLive = true;
      const HY = HYB.create({ gw, E });
      const lc0 = limitCalls;
      const preNow = [];
      const out = await HY.handle(step.u, null, { first: 1, live: true, turns: turns.slice(-12), users: users.slice(), onPre: c => preNow.push(c) });
      users.push(step.u); turns.push({ r: 'u', t: step.u });
      const msg = out && out.msgs && out.msgs[0], hy = msg && msg.hy || {};
      turns.push({ r: 'b', t: String(hy.t || '') });
      const outsAll = sent.flatMap(b => (b.items || []).filter(i => i && i.type === 'function_call_output').map(i => { try { return JSON.parse(i.output); } catch (e) { return {}; } }));
      log.push({ u: step.u, out, hy, outs: outsAll, ctab: (sent[0] && sent[0].start && sent[0].start.ctab) || '', cand: (sent[0] && sent[0].start && sent[0].start.cand) || '', limitCalled: limitCalls - lc0, res: (out && out.trace && out.trace.res) || [], preCard: preNow[0] || null, pre: (sent[0] && sent[0].start && sent[0].start.pre) || [] });
    }
    return log;
  }
  const J = x => JSON.stringify(x || {});
  const won0 = v => DS.won(v);
  const noLimitNums = (o2, nums) => !nums.some(n => J(o2).indexOf(n) >= 0);

  /* ---------- ① MX029 ---------- */
  const mx29 = await talk([
    { u: '서울 금천구에 있는 상가를 3억에 사려고 하는데 대출은 얼마나 나올까요?', calls: [['loan_limit', { price: 30000, group: 'reg' }]] },
    { u: '기존 대출이 3천 있어요. 그래도 대출 받을 수 있나요?', calls: [['loan_limit', { price: 30000, group: 'local', debt: 3000 }]] },
    { u: '그럼 한도가 어떻게 돼요?', calls: [['calc_card', { q: '상가 3억 대출 한도 기존 대출 3천' }], ['loan_limit', { price: 30000, group: 'local', debt: 3000 }]] },
    { u: '아 예사는 10억이야', calls: [['loan_limit', { price: 100000, group: 'local', debt: 3000 }]] }]);
  mx29.forEach((t, i) => {
    const lo = t.outs.filter(x => x.value && x.value.scopeBlock);
    check(`MX029#${i} 주택 대출 계산 엔진(L.limit) 안 부름`, t.limitCalled === 0, t.limitCalled);
    check(`MX029#${i} 도구 결과 = 상가 매수 안내(scopeBlock nonhouse·noLimit), 한도 칸(max) 없음`, lo.length >= 1 && lo.every(x => x.value.scopeBlock === 'nonhouse' && x.value.noLimit === true) && !t.outs.some(x => x.value && x.value.max != null), t.outs);
    check(`MX029#${i} 잘못된 한도 숫자(1억 2,000만·2억 1,000만·7억·12000·21000·70000) 결과·답 어디에도 없음`, noLimitNums(t.outs, ['1억 2,000만', '2억 1,000만', '"max":', '12000', '21000', '70000']) && noLimitNums(t.hy.t, ['1억 2,000만', '2억 1,000만', '7억']), { outs: t.outs, t: t.hy.t });
    check(`MX029#${i} 답 화면 링크에 주택 대출 계산기(loan/)·내 집 마련(buy/) 없음`, !(t.hy.links || []).some(l => /^(loan|buy)\//.test(l.href)), t.hy.links);
    check(`MX029#${i} 조건표: 상가·매수·금천구(규제지역 — 지역이 같으면 그대로)·주택 매매 대출 도구 쓰지 않기`, /부동산 종류 상가/.test(t.ctab) && /거래 매수/.test(t.ctab) && /지역 금천구\(대출 지역 구분 규제지역/.test(t.ctab) && /loan_limit·afford\) 쓰지 않기/.test(t.ctab), t.ctab);
    check(`MX029#${i} 참고 후보(start.cand)에 주택 대출 계산 카드 없음`, !/"calc":"(loan_limit|budget|special_loan)"/.test(t.cand) && !/집이면 담보 기준/.test(t.cand), t.cand.slice(0, 300));
  });
  check('MX029#1 기존 대출 3천 → 안내에 기존 대출 3,000만 원이 소득 심사(DSR)에 들어간다는 조건만(한도 증가 설명 없음)', /기존 대출 3,000만 원도 들어가요/.test(J(mx29[1].outs)) && !/증가|늘어/.test(J(mx29[1].outs)), mx29[1].outs);
  check('MX029#2 calc_card(상가 3억 대출 한도)도 주택 계산 아님 → 같은 안내', mx29[2].outs.length === 2 && mx29[2].outs.every(x => x.value && x.value.scopeBlock === 'nonhouse'), mx29[2].outs);
  const t3 = mx29[3], g3 = t3.outs[0] || {};
  check("MX029#3 '아 예사는 10억이야' → 매매가는 3억 그대로(10억으로 바꾸지 않음)", /매매가\(말씀하신 값\)","v":"3억 원"/.test(J(g3.value)) && !/매매가\(말씀하신 값\)","v":"10억/.test(J(g3.value)), g3.value);
  check("MX029#3 → 10억 역할 짧게 확인(예산인지·매매가를 바꾼 것인지)", g3.value && g3.value.ask && /10억 원은 예산인가요, 매매가를 10억 원으로 바꾼 것인가요/.test(g3.value.ask.t) && /이걸 여쭤보는 이유/.test(g3.value.ask.why), g3.value && g3.value.ask);
  check('MX029#3 조건표: 확인 필요(예산 오타일 수 있음, 매매가 바꾸지 않기) · 금액 역할 매매가 3억', /확인 필요: '아 예사는 10억이야'의 10억 원 — 역할 불분명\(예산 오타일 수 있음\)/.test(t3.ctab) && /금액 역할: 매매가 3억 원, 기존 대출 3,000만 원/.test(t3.ctab), t3.ctab);
  check('MX029 네 턴 모두 지역 구분 같음(규제지역 — local 로 바뀌지 않음)', mx29.every(t => /대출 지역 구분 규제지역/.test(t.ctab) && !/지방\)/.test(t.ctab)));
  check('MX029 안내 근거·출처: RTI(금융위 2018)·DSR — 한도 숫자 대신 확인 방법', /RTI/.test(J(mx29[0].outs)) && /등기부·건축물대장/.test(J(mx29[0].outs)) && /fsc\.go\.kr/.test(J(mx29[0].res)));

  /* ---------- ② MX032 ---------- */
  const mx32 = await talk([
    { u: '전남 목포에 아파트 월세 보증금 2천만 원에 월 80만 원인데 대출 받을 수 있을까요?', calls: [['afford', { cash: 2000, income: 3000, region: '전남' }]] },
    { u: '아 보증금 500만으로 정정할게요', calls: [['loan_limit', { price: 500 }], ['afford', { cash: 500, income: 3000 }]] },
    { u: '신혼부부면 조건이 달라지나요?', calls: [['calc_card', { q: '신혼부부 특례대출 받을 수 있나요' }], ['loan_limit', { price: 500, own: 'first' }]] }]);
  mx32.forEach((t, i) => {
    check(`MX032#${i} 주택 대출 엔진·afford 계산 안 함(L.limit 0회, ceiling·dsrPrincipal·max 칸 없음)`, t.limitCalled === 0 && !/"(ceiling|dsrPrincipal|max)":/.test(J(t.outs)), t.outs);
    check(`MX032#${i} 모든 주택 대출 도구 결과가 임차 보증금 안내(scopeBlock lease)`, t.outs.length >= 1 && t.outs.every(x => x.value && x.value.scopeBlock === 'lease' && x.value.deal === 'lease'), t.outs);
    check(`MX032#${i} 조건표: 아파트·월세 임차(보증금)·전남(지방)`, /부동산 종류 주택/.test(t.ctab) && /거래 월세 임차\(보증금\)/.test(t.ctab) && /지역 전남\(대출 지역 구분 지방/.test(t.ctab), t.ctab);
    check(`MX032#${i} 답 링크에 주택 대출 계산기·내 집 마련 없음`, !(t.hy.links || []).some(l => /^(loan|buy)\//.test(l.href)), t.hy.links);
  });
  check('MX032#0 참고 후보(start.cand)에 주택 대출 카드·엉뚱한 나누기 카드(2,000만 ÷ 80만) 없음', !/"calc":"(loan_limit|budget|special_loan|math)"/.test(mx32[0].cand) && !/÷/.test(mx32[0].cand), mx32[0].cand.slice(0, 300));
  check('MX032#0 보증금 2,000만·월세 80만·처음 필요한 돈 2,080만 원(사용자 금액 그대로 계산)', /"보증금\(말씀하신 최신 값\)","v":"2,000만 원"/.test(J(mx32[0].outs)) && /"v":"2,080만 원"/.test(J(mx32[0].outs)) && /월세 보증금\(보증부 월세\)도 받아 주는지/.test(J(mx32[0].outs)), mx32[0].outs);
  check('MX032#1 보증금 정정 500만 반영(최신 값) · 2,000만은 안 씀 · 조건표에 보증금 500만', mx32[1].outs.every(x => /"v":"500만 원"/.test(J(x.value)) && !/"v":"2,000만 원"/.test(J(x.value))) && /보증금 500만 원/.test(mx32[1].ctab), mx32[1].outs);
  check('MX032#1 정정 금액이 답(화면 글)에 나옴', /500만|580만/.test(String(mx32[1].hy.t || '') + J(mx32[1].outs)));
  check('MX032#2 신혼부부: 월세 상황 유지 + 신혼부부 전세자금 자격 안내(주택 구입 특례대출 계산 아님)', mx32[2].outs.every(x => x.value.scopeBlock === 'lease') && /신혼부부 전용 전세자금/.test(J(mx32[2].outs)) && !/special_loan|디딤돌.*구입/.test(J(mx32[2].outs.map(x => x.value))), mx32[2].outs);

  /* ---------- ①② 실제 시험 원문 그대로(Actions 50219944682 로그: 오타·한글 숫자 말투, 실제 AI 가 부른 도구 그대로) ---------- */
  const r29 = await talk([
    { u: '봉연 4천 맞이벌 아니고요, 금천구 상가 매매 3억 대출 가능할까요?', calls: [['consult_topic', { q: '금천구 상가 매매 3억 대출 가능할까요?' }], ['loan_limit', { price: 30000, own: 'none', group: 'reg' }], ['calc_card', { q: '봉연 4천 맞이벌 아니고요, 금천구 상가 매매 3억 대출 가능할까요?' }]] },
    { u: '기존 대출이 3천 어있여', calls: [['loan_limit', { price: 30000, own: 'none', group: 'local', income: 4000, debt: 3000 }]] },
    { u: '금리가 오르면 얼마나 늘어요?', calls: [['calc_card', { q: '상가 매입 3억 대출 한도 기존 대출 3천 금리 오르면' }]] },
    { u: '아 예사는 10억이야', calls: [['loan_limit', { price: 100000, own: 'none', group: 'local', income: 4000, debt: 3000 }]] }]);
  r29.forEach((t, i) => {
    check(`MX029 원문#${i} 주택 대출 엔진 0회 · 한도 칸 없음 · 주택 대출 도구 결과는 모두 상가 안내`, t.limitCalled === 0 && !/"max":/.test(J(t.outs)) && t.outs.filter(x => x.value && x.value.scopeBlock).every(x => x.value.scopeBlock === 'nonhouse'), t.outs);
    check(`MX029 원문#${i} 결과·답에 1억 2,000만·2억 1,000만·4억·7억 한도 없음`, noLimitNums(t.outs, ['1억 2,000만', '2억 1,000만', '"v":"4억', '"v":"7억']) && noLimitNums(t.hy.t, ['1억 2,000만', '2억 1,000만']), t.outs);
    check(`MX029 원문#${i} 조건표: 상가·매수·금천구 규제지역(바뀌지 않음)`, /부동산 종류 상가/.test(t.ctab) && /지역 금천구\(대출 지역 구분 규제지역/.test(t.ctab), t.ctab);
  });
  check("MX029 원문#0 '봉연 4천'(연봉 오타)은 연 소득 · 매매가 3억", /금액 역할: 매매가 3억 원, 연 소득 4,000만 원|금액 역할: 연 소득 4,000만 원, 매매가 3억 원/.test(r29[0].ctab), r29[0].ctab);
  check("MX029 원문#3 '아 예사는 10억이야' → 매매가 3억 유지 + 예산인지 확인", /매매가\(말씀하신 값\)","v":"3억 원"/.test(J(r29[3].outs)) && /10억 원은 예산인가요/.test(J(r29[3].outs)), r29[3].outs);
  const r32 = await talk([
    { u: '전남 담양군에서 아파트 월세 보증금 이천만 원에 월 팔십만으로 하려면 대출 한도가 어떻게 돼?', calls: [['calc_card', { q: '전남 담양군에서 월세 보증금 2천만 원, 월세 80만 원으로 아파트를 구할 때 대출 한도는?' }], ['calc_card', { q: '담양군 아파트 월세 보증금 2천만 원, 월세 80만 원인 경우 월세 보증금 대출 한도는 얼마인가요?' }]] },
    { u: '아 보증금은 오백만원이야', calls: [['loan_limit', { price: 500, own: 'none', group: 'local' }], ['loan_limit', { price: 500, own: 'none', group: 'local' }]] },
    { u: '신혼부부면 더 되나?', calls: [['rule_info', { q: '담양군 아파트 월세 보증금 500만 원 대출 한도가 신혼부부면 더 늘어나는지' }], ['consult_topic', { q: '전남 담양군 아파트 월세 보증금 500만 원에 월세 80만 원, 신혼부부 보증금 대출 한도' }]] }]);
  r32.forEach((t, i) => {
    check(`MX032 원문#${i} 주택 대출 엔진 0회 · 매매 한도(max·ceiling) 없음 · 1억 8,550만(예시 매매가 한도) 없음`, t.limitCalled === 0 && !/"(max|ceiling|dsrPrincipal)":/.test(J(t.outs)) && !/1억 8,550만|18550/.test(J(t.outs) + t.cand), t.outs);
    check(`MX032 원문#${i} 조건표: 월세 임차(보증금)·전남`, /거래 월세 임차\(보증금\)/.test(t.ctab) && /지역 전남/.test(t.ctab), t.ctab);
  });
  check('MX032 원문#0 대출 한도 질문 → 보증금 대출 안내(2,000만·월 80만·처음 2,080만)', r32[0].outs.some(x => x.value && x.value.scopeBlock === 'lease' && /2,080만 원/.test(J(x.value))), r32[0].outs);
  check('MX032 원문#1 고친 금액 줄: 보증금 2,000만 원 → 500만 원(사용자가 고친 값 — 비서 실수로 말하지 않게, 앞 금액도 근거)', r32[1].outs.every(x => /보증금 2,000만 원 → 500만 원/.test(J(x.value))) && /고친 금액: 보증금 2,000만 원 → 500만 원/.test(r32[1].ctab), r32[1].outs);
  { const GC = require('../assets/guide-core.js'), ia = GC.infoAnswer('전남 담양군 아파트 월세 보증금 이천만 원에 월 팔십만인데 대출 한도? 아 보증금은 오백만원이야 신혼부부면 더 되나', { tool: true });
    check('규칙 안내 카드(rule_info): 줄이 많아도 고친 금액 줄은 남김', ia && ia.id === 'scope_loan' && /보증금 2,000만 원 → 500만 원/.test(JSON.stringify(ia.nums)), ia && ia.nums); }
  check('MX032 원문#1 보증금 오백만 정정 → 500만 원·처음 580만 원으로 안내', r32[1].outs.length === 2 && r32[1].outs.every(x => x.value && x.value.scopeBlock === 'lease' && /"v":"500만 원"/.test(J(x.value)) && /580만 원/.test(J(x.value))), r32[1].outs);
  check('MX032 원문#2 신혼부부 → 월세 상황 유지·신혼부부 전세자금 자격 안내(보증금 500만)', r32[2].outs.some(x => x.value && x.value.scopeBlock === 'lease' && /신혼부부 전용 전세자금/.test(J(x.value)) && /500만 원/.test(J(x.value))), r32[2].outs);

  /* ---------- ③ 거래 범위 읽기 — 새 표현 ---------- */
  const rd = us => DS.read(us, o);
  const B = (us, want, extra) => { const s = rd(us); const b = DS.blockOf(s); check(`범위: ${JSON.stringify(us.slice(-2))} → ${want || '막지 않음'}${extra ? ' · ' + extra[0] : ''}`, b === want && (!extra || extra[1](s)), { kind: s.kind, deal: s.deal, b, g: s.group, am: s.amounts, un: s.unclear }); };
  B(['구로구 근생 건물 15억에 매입하려는데 담보대출 한도'], 'nonhouse', ['건물', s => s.kind === 'building' && s.group === 'reg']);
  B(['평택 토지 2억 담보대출 얼마나 돼요'], 'nonhouse', ['토지', s => s.kind === 'land']);
  B(['오피스텔 2억 매매 대출 한도'], 'nonhouse', ['오피스텔(비주택 담보대출)', s => s.kind === 'offi']);
  B(['꼬마빌딩 매수 대출'], 'nonhouse');
  B(['아파트 단지 내 상가 4억 대출'], 'nonhouse', ['단지 내 상가 = 상가', s => s.kind === 'shop']);
  B(['반전세 보증금 1억에 월 50 대출 돼요?'], 'lease', ['반전세 = 월세 임차', s => s.lease === 'wolse' && s.amounts.deposit.v === 10000 && s.amounts.rent.v === 50]);
  B(['아파트 전세 3억 들어가려는데 전세대출 얼마나 나와?'], 'lease', ['전세', s => s.lease === 'jeonse']);
  B(['상가 임차 보증금 5천 대출 가능해요?'], 'lease', ['상가 임차', s => s.kind === 'shop']);
  B(['서울 금천구 상가 3억 대출', '상가 말고 아파트로 볼게요. 6억이면 대출 한도는?'], '', ['상가 → 아파트 전환', s => s.kind === 'house' && s.amounts.price.v === 60000 && s.group === 'reg']);
  B(['월세 보증금 2천 대출 돼요?', '아니 월세 말고 아파트를 매매로 알아볼게요 5억'], '', ['임차 → 매수 전환', s => s.deal === 'buy']);
  B(['전세 살다가 집 사려는데 대출 얼마나 돼요? 집값 8억'], '', ['전세 살다가 매수', s => s.deal === 'buy']);
  B(['전세 4억 끼고 아파트 매수하면 대출 돼?'], '', ['전세 끼고 매수', s => s.deal === 'buy']);
  B(['상가 근처 아파트 5억 대출 한도'], '', ['상가 근처 아파트', s => s.kind === 'house']);
  B(['상가주택 7억 대출'], '', ['상가주택(겸용)은 막지 않음', s => s.kind === 'mixed']);
  B(['무주택인데 5억 아파트 대출 한도'], '', ['무주택의 주택은 종류 아님', s => s.kind === 'house']);
  B(['월세 받으려고 상가 사려는데 대출'], 'nonhouse', ['임대인 매수', s => s.deal === 'buy']);
  /* 지역 구분: 같은 지역이면 그대로, 바뀌면 그 지역으로 */
  { const a = rd(['금천구 아파트 6억 대출', '기존 대출 3천 있어요']), b = rd(['금천구 아파트 6억 대출', '아 지역은 김포시예요']), c = rd(['전남 아파트 5억 대출']), d = rd(['경기 아파트 5억 대출']), e = rd(['5억 아파트 대출 한도']);
    check('지역 구분: 금천구 → 기존 대출 추가해도 규제지역 그대로', a.group === 'reg' && a.region.code === '11545');
    check('지역 구분: 금천구 → 김포시로 정정하면 수도권 비규제', b.group === 'capfree' && b.region.code === '41570', b.region);
    check('지역 구분: 전남(시·도만) → 지방 · 경기(안에서 갈림) → 정하지 않음 · 지역 모름 → 정하지 않음', c.group === 'local' && d.group === '' && e.group === '');
  }
  /* 금액 역할 */
  { const a = rd(['송파구 아파트 매매가 10억', '아 예사는 12억이야']), b = rd(['송파구 아파트 매매가 10억', '예산은 12억이에요']), c = rd(['금천구 아파트 6억 대출 한도', '그럼 7억이면?']),
      d = rd(['월세 보증금 2천에 월 80', '500만으로 정정할게요']), e = rd(['송파구 아파트 매매가 10억', '아 예사는 12억이야', '예산 12억 맞아요']), f = rd(['아파트 5억 사려는데 현금 2억', '12억이야']);
    check("금액 역할: '예사는 12억'(오타) → 매매가 10억 유지·확인 필요(예산 추정)", a.amounts.price.v === 100000 && a.unclear.length === 1 && a.unclear[0].guess === 'budget', { am: a.amounts, un: a.unclear });
    check("금액 역할: '예산은 12억' → 예산 12억·매매가 10억", b.amounts.price.v === 100000 && b.amounts.budget.v === 120000 && !b.unclear.length);
    check("금액 역할: '그럼 7억이면?' → 매매가 7억(가정 질문은 그대로)", c.amounts.price.v === 70000 && !c.unclear.length && c.hist.some(h => h.role === 'price' && h.from === 60000 && h.to === 70000));
    check("금액 역할: 낱말 없이 '500만으로 정정' → 앞 주 금액(보증금) 정정", d.amounts.deposit.v === 500 && d.hist.some(h => h.role === 'deposit' && h.from === 2000), d.amounts);
    check("금액 역할: 뒤에서 '예산 12억 맞아요'로 확인하면 확인 목록에서 빠짐", !e.unclear.length && e.amounts.budget.v === 120000 && e.amounts.price.v === 100000);
    check("금액 역할: 낱말 없는 단정 '12억이야'(앞에 가격·현금) → 확인 필요", f.unclear.length === 1 && f.amounts.price.v === 50000);
  }
  /* 규칙 계산기 카드(문장 하나) — 상가·임차 문장에 주택 대출 시나리오를 쓰지 않음, 주택은 그대로 */
  for (const [q, want] of [['금천구 상가 3억에 사려는데 대출 얼마나 나와?', 'no'], ['토지 2억 담보대출 한도', 'no'], ['오피스텔 2억 매매 대출 한도', 'no'], ['5억 아파트 대출 한도', 'loan_limit'], ['금천구 아파트 6억 대출 한도 연봉 7천', 'loan_limit']]) {
    const r = await TL.run({ tool: 'calc_card', args: { q } }, E);
    check(`계산기 카드: "${q}" → ${want === 'no' ? '주택 대출 시나리오 아님' : '주택 대출 한도(그대로)'}`, want === 'no' ? !(r.ok && DS.HOUSE_LOAN_SC[r.value.calc]) : r.ok && r.value.calc === want, r.value && { calc: r.value.calc, head: r.value.head });
  }

  /* 상담 카드(asst-topics)의 금액 역할 — 실제 AI 재시험 50510823527 C385-N1#1: '연소득 1억 원'을 건물값으로 읽어 '1억 원 건물, 비싼지는…' */
  { const AT = require('../assets/asst-topics.js');
    for (const [q, want] of [['구로구 꼬마빌딩 15억 원 매입 대출 한도는? 연소득 1억 원, 기존 대출 없음', 150000], ['구로구 꼬마빌딩 15억에 매입하면 대출 몇 프로까지 나와요? 아 연봉은 1억이고 기존 대출은 없어', 150000], ['연봉 1억, 상가 매입 고민', null], ['상가 8억 월세 300', 80000], ['50억, 월세 1500 건물 수익률', 500000]]) {
      const r = AT.answer(q, null, {}), p = r && r.pend && r.pend.s ? r.pend.s.price : undefined;
      check(`상담 카드 금액 역할: "${q}" → 매매가 ${want == null ? '없음(소득은 매매가 아님)' : want}`, (p == null ? null : p) === want, r && r.pend && r.pend.s);
    } }

  /* ---------- ⑤ AI 없는 규칙 길잡이(guide-core chatStart·infoAnswer — solve/·첫 화면·AI 꺼진 내 비서) ---------- */
  { const GC = require('../assets/guide-core.js'), D0 = R.D, cx = { sgg: E.sggList, sido: E.sidoList, today: E.today };
    const cases = [['금천구 상가 3억 대출 얼마나 나와요?', 'nonhouse'], ['봉연 4천 맞이벌 아니고요, 금천구 상가 매매 3억 대출 가능할까요?', 'nonhouse'], ['구로구 꼬마빌딩 15억 매입 대출 몇 프로?', 'nonhouse'], ['평택 토지 2억 담보대출 얼마나 돼요', 'nonhouse'],
      ['오피스텔 2억 매매 대출 한도', 'nonhouse'], ['지식산업센터 5억 분양 받으면 대출 얼마', 'nonhouse'], ['월세 보증금 2천 대출 한도', 'lease'], ['전남 담양군에서 아파트 월세 보증금 이천만 원에 월 팔십만으로 하려면 대출 한도가 어떻게 돼?', 'lease'],
      ['반전세 보증금 1억에 월 50 대출 돼요?', 'lease'], ['상가 임차 보증금 5천 대출 가능해요?', 'lease']];
    for (const [q, sc] of cases) {
      const ia = GC.infoAnswer(q), st = GC.chatStart(q, D0, cx, { m: {}, from: {} });
      check(`길잡이: "${q}" → 확인 방법 안내 카드(scope_loan·${sc}) · 주택 대출 시나리오로 시작 안 함`, ia && ia.id === 'scope_loan' && ia.scope === sc && !DS.HOUSE_LOAN_SC[st.id] && !/집이면|빌릴 수 있어요/.test(ia.head) && !/1억 2,000만|2억 1,000만/.test(JSON.stringify(ia)), { ia: ia && { id: ia.id, head: ia.head, scope: ia.scope }, st: st.id });
    }
    const norm = [['5억 아파트 대출 한도', 'loan_limit'], ['금천구 아파트 6억 대출 한도 연봉 7천', 'loan_limit'], ['신혼부부 특례대출 받을 수 있나요?', 'special_loan'], ['전세 살다가 집 사려는데 대출 얼마나 돼요? 집값 8억', 'rent_to_buy'], ['상가 8억 취득세', 'acq_tax']];
    for (const [q, id] of norm) { const ia = GC.infoAnswer(q), st = GC.chatStart(q, D0, cx, { m: {}, from: {} });
      check(`길잡이 정상: "${q}" → ${id} 그대로(안내 카드로 가로채지 않음)`, st.id === id && !(ia && ia.id === 'scope_loan'), { ia: ia && ia.id, st: st.id }); }
    const jin = GC.infoAnswer('아파트 전세 3억 들어가려는데 전세대출 얼마나 나와?');
    check('길잡이 정상: 전세로 들어가기 계산은 기존 rent_in(보통 80% 가정) 그대로', jin && jin.id === 'rent_in', jin && jin.id);
    for (const q of ['아 전세대출은 4억이야', '정정할게. 전세대출 잔액은 4억이야', '기존 대출이 3천 있어요']) { const ia = GC.infoAnswer(q); check(`길잡이: 대출 금액을 고치거나 알려 주는 말 "${q}"은 안내 카드로 가로채지 않음`, !(ia && ia.id === 'scope_loan'), ia && ia.id); }
    const mth = GC.infoAnswer('상가 대출 1억 연 5% 원리금균등 10년 월 상환액');
    check('길잡이: 상가 대출 월 상환액 계산 질문은 안내 카드로 가로채지 않음', !(mth && mth.id === 'scope_loan'), mth && mth.id);
  }
  /* 화면: AI 꺼진 내 비서(규칙 길잡이 답) — Playwright 가 있을 때만 */
  await (async () => {
    let pw = null; try { pw = require('playwright'); } catch (e) { console.log('playwright 없음 — 길잡이 화면 시험 건너뜀'); return; }
    const fs = require('fs'), path = require('path'), http = require('http'), ROOT = path.join(__dirname, '..'), FX = path.join(__dirname, 'fixtures', 'owner-seq');
    const TY = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css' };
    const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); let f = path.join(ROOT, p); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TY[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
    await new Promise(res => srv.listen(0, res));
    const br = await pw.chromium.launch();
    try {
      const ctx = await br.newContext({ viewport: { width: 390, height: 860 } });
      await ctx.route(/script\.google\.com|workers\.dev/, async route => { let b = {}; try { b = JSON.parse(route.request().postData() || '{}'); } catch (e) {} const act = b.action || ''; await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(act === 'llmStatus' ? { ok: true, live: false, why: 'nokey' } : act === 'llm' ? { ok: false, why: 'nokey' } : { ok: true }) }); });
      await ctx.route(/chrisjangdaejang-ux\.github\.io\/jangdaejang-data\//, async r => { const rel = r.request().url().split('?')[0].split('/jangdaejang-data/data/')[1] || '', f = path.join(FX, rel); if (rel && !rel.includes('/') && fs.existsSync(f)) return r.fulfill({ status: 200, contentType: 'application/json', body: fs.readFileSync(f) }); return r.fulfill({ status: 404, body: '' }); });
      await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)(?!script\.google)(?![^/]*workers\.dev)(?!chrisjangdaejang-ux\.github\.io\/jangdaejang-data)/, r => r.abort());
      await ctx.addInitScript(() => { try { localStorage.setItem('jdj_assistant_preview', '1'); } catch (e) {} });
      const pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
      await pg.goto(`http://127.0.0.1:${srv.address().port}/assistant/`, { waitUntil: 'load' });
      await pg.waitForSelector('#chat textarea, #chat input[type="text"]', { timeout: 30000 });
      const ask = async q => { const n0 = await pg.evaluate(() => document.querySelectorAll('#chat .gb.bot').length); const inp = await pg.$('#chat textarea, #chat input[type="text"]'); await inp.fill(q); await inp.press('Enter');
        const rd = () => pg.evaluate(n => Array.from(document.querySelectorAll('#chat .gb.bot')).slice(n).map(b => b.innerText.replace(/\s+/g, ' ')).join(' / '), n0);
        let tx = ''; for (let i = 0; i < 80; i++) { await pg.waitForTimeout(250); tx = await rd(); if (/(은행|빌릴 수 있어요|보증|원금은 약|이자가 한 달)/.test(tx)) { await pg.waitForTimeout(700); return rd(); } } return tx; };
      const a1 = await ask('금천구 상가 3억 대출 얼마나 나와요?');
      check('화면(AI 꺼짐): 상가 3억 대출 → 확인 방법 안내 · 주택 한도(1억 2,000만·빌릴 수 있어요) 없음', /주택담보대출 계산으로 한도를 낼 수 없어요/.test(a1) && /감정/.test(a1) && !/1억 2,000만|빌릴 수 있어요/.test(a1), a1.slice(0, 400));
      const a2 = await ask('월세 보증금 2천 대출 한도');
      /* #697(engine #367 12/25 수정 대상 ③): 월세 보증금을 말하면 첫 줄이 청년 보증부월세대출(주택도시기금) 기준상 상한으로 바뀜(asst-deal-scope youthWolse) — 뜻(보증금 대출 안내·매매 한도 없음)은 그대로 */
      check('화면(AI 꺼짐): 월세 보증금 대출 → 보증금 대출 안내 · 매매 한도 없음', /(월세 보증금 대출은|보증부월세대출)/.test(a2) && /보증금 대출/.test(a2) && /2,000만 원/.test(a2) && !/빌릴 수 있어요/.test(a2), a2.slice(0, 400));
      const a3 = await ask('5억 아파트 대출 한도');
      check('화면(AI 꺼짐): 5억 아파트 대출 한도 → 주택 계산 그대로(3억 5,000만 원)', /3억 5,000만 원/.test(a3) && /빌릴 수 있어요/.test(a3), a3.slice(0, 400));
      /* 운영 점검 12/20(engine #381): AI 꺼진 길잡이에서 역산·금리 인상 이자가 집값 질문·상가 시세 카드로 빠지던 것 */
      const a4 = await ask('기존 월 50만 갚고 있고 새 대출은 월 150만까지 감당, 얼마 빌려?');
      check('화면(AI 꺼짐): 기존 월 50만 + 새 대출 월 150만 감당 → 약 3억 1,4xx만 원 + 가정 · 집값 질문 아님', /3억 1,4\d\d만/.test(a4) && /가정/.test(a4) && !/집값(은|이) 얼마/.test(a4), a4.slice(0, 400));
      const a5 = await ask('상가 기존 대출 3천만 원 금리 1%p 오르면?');
      check('화면(AI 꺼짐): 상가 기존 대출 3천 금리 1%p → 월 약 2만 5,000원 · 한도 숫자 없음', /2만 5,000원/.test(a5) && !/빌릴 수 있어요/.test(a5), a5.slice(0, 400));
      check('화면: 페이지 오류 없음', !errs.length, errs);
    } finally { await br.close(); srv.close(); }
  })();

  /* ---------- ④ 주택 정상 경로 ---------- */
  const h1 = await talk([
    { u: '금천구 아파트 6억 사려는데 대출 한도 얼마나 돼요? 연봉 7천이에요', calls: [['loan_limit', { price: 60000, income: 7000, group: 'local' }]] },
    { u: '기존 대출 1년 원리금이 600만 원이에요', calls: [['loan_limit', { price: 60000, income: 7000, group: 'capfree', debt: 600 }]] },
    { u: '그럼 7억이면?', calls: [['loan_limit', { price: 70000, income: 7000, group: 'local', debt: 600 }]] }]);
  const exp = (price, debt) => { const r = limit0({ price, code: '11545', own: 'none', income: 7000, debt: debt || 0, rate: 4 }); return Math.floor(r.L); };
  h1.forEach((t, i) => {
    const v = (t.outs[0] || {}).value || {};
    check(`주택 H1#${i} 아파트 매수: 주택 대출 계산 그대로(L.limit 호출) · 지역 구분은 금천구=규제지역(AI 가 넣은 ${['local', 'capfree', 'local'][i]} 아님)`, t.limitCalled >= 1 && v.group === 'reg' && v.max != null && !v.scopeBlock, v);
  });
  check('주택 H1 한도 값 = 같은 엔진 손 계산(6억·7억, 기존 대출 원리금 반영)', h1[0].outs[0].value.max === exp(60000) && h1[1].outs[0].value.max === exp(60000, 600) && h1[2].outs[0].value.max === exp(70000, 600), [h1.map(t => t.outs[0].value.max), exp(60000), exp(60000, 600), exp(70000, 600)]);
  check('주택 H1 링크에 대출 계산기(loan/) 유지', (h1[0].hy.links || []).some(l => /^loan\//.test(l.href)), h1[0].hy.links);
  check('주택 H1 조건표: 주택·지역 구분 규제지역, 막는 줄 없음', /부동산 종류 주택/.test(h1[0].ctab) && /규제지역/.test(h1[0].ctab) && !/쓰지 않기/.test(h1[0].ctab), h1[0].ctab);
  const h2 = await talk([
    { u: '송파구 아파트 매매가 10억인데 대출 한도 알려 주세요', calls: [['loan_limit', { price: 100000 }]] },
    { u: '아 예사는 12억이야', calls: [['loan_limit', { price: 120000 }]] }]);
  check('주택 H2#0 송파구 10억 → 정상 계산(규제지역)', h2[0].outs[0].value.max != null && h2[0].outs[0].value.group === 'reg');
  check("주택 H2#1 '예사는 12억'(오타) → 12억으로 계산하지 않고 짧게 확인", h2[1].limitCalled === 0 && h2[1].outs[0].why === 'ask_user' && /12억 원은 예산인가요, 매매가를 12억 원으로 바꾼 것인가요/.test(J(h2[1].outs[0])) && /매매가 10억 원 그대로/.test(J(h2[1].outs[0])), h2[1].outs);
  const h3 = await talk([
    { u: '송파구 아파트 매매가 10억인데 대출 한도 알려 주세요', calls: [['loan_limit', { price: 100000 }]] },
    { u: '예산은 12억이에요', calls: [['loan_limit', { price: 120000 }]] }]);
  check("주택 H3 '예산은 12억' → 매매가 10억으로 계산(예산을 집값으로 바꾸지 않음) + 가정 한 줄", h3[1].outs[0].value && h3[1].outs[0].value.max === h2[0].outs[0].value.max && /예산이라서 매매가\(10억 원\)로 쓰지 않았어요/.test(J(h3[1].outs[0].assume)), h3[1].outs);
  const h4 = await talk([{ u: '5억 아파트 대출 한도 대충 얼마예요?', calls: [['loan_limit', { price: 50000, group: 'local' }]] }]);
  check('주택 H4 \'대충\' + 지역 모름 + AI 가 지방(local) 넣음 → 지어낸 지역 빼고 수도권 비규제 기준 + 가정 밝힘', h4[0].outs[0].value.group === 'capfree' && /지역을 아직 몰라/.test(J(h4[0].outs[0].assume)), h4[0].outs);
  const h4b = await talk([{ u: '5억 아파트 대출 한도 얼마예요?', calls: [['loan_limit', { price: 50000, group: 'local' }]] }]);
  check('주택 H4b 지역·집 보유를 말하지 않음(대충 아님) → 가정해 계산하지 않고 한 번에 물음(대표 12/23 22:46)', h4b[0].limitCalled === 0 && h4b[0].outs[0].why === 'need' && ['own', 'region'].every(k => (h4b[0].outs[0].need || []).indexOf(k) >= 0), h4b[0].outs);
  const h5 = await talk([{ u: '연봉 6천에 현금 1억 5천이면 강서구 아파트 얼마까지 살 수 있어요?', calls: [['afford', { income: 6000, cash: 15000, group: 'local' }]] }]);
  check('주택 H5 afford 정상(강서구 = 규제지역 · 살 수 있는 집값 상한 있음)', h5[0].outs[0].ok && h5[0].outs[0].value.group === 'reg' && h5[0].outs[0].value.ceiling > 0, h5[0].outs);
  const h6 = await talk([
    { u: '서울 금천구에 있는 상가를 3억에 사려고 하는데 대출은 얼마나 나올까요?', calls: [['loan_limit', { price: 30000 }]] },
    { u: '상가 말고 아파트로 볼게요. 6억이면 대출 한도는?', calls: [['loan_limit', { price: 60000 }]] }]);
  check('전환 H6 상가 → 아파트: 첫 턴은 안내, 두 번째 턴은 주택 대출 계산(금천구 규제지역)', h6[0].outs[0].value.scopeBlock === 'nonhouse' && h6[1].outs[0].value.group === 'reg' && h6[1].outs[0].value.max != null && !h6[1].outs[0].value.scopeBlock, h6.map(t => t.outs));
  const h7 = await talk([{ u: '전세 살다가 마포구 아파트 8억짜리 사려는데 대출 얼마나 나와요?', calls: [['loan_limit', { price: 80000 }]] }]);
  check('주택 H7 전세 살다가 매수 → 주택 대출 계산 유지', h7[0].outs[0].value.max != null && h7[0].outs[0].value.group === 'reg' && !h7[0].outs[0].value.scopeBlock, h7[0].outs);

  const DEF = DS.defRate ? DS.defRate(E.L) : 4;   // (고치기 전 코드에도 같은 시험을 돌릴 수 있게 — 없는 함수는 실패로 셈)
  /* ---------- ⑥ 금액 역할 공용 조건표(calc #385 ChatGPT 독립 검증 12/20 02:33 — 운영 asst-topics L274~279 7건 중 4건 실패) ---------- */
  { const AT = require('../assets/asst-topics.js'), GC = require('../assets/guide-core.js');
    const C7 = [['연봉은 약 1억 정도예요. 상가 매입 고민 중입니다', null, [[10000, 'income']]], ['연봉은 약 1억 정도고 상가 15억에 매입하려고 해요', 150000, [[10000, 'income'], [150000, 'price']]],
      ['연봉 1억 정도고 구로구 꼬마빌딩 15억에 매입해요', 150000, [[10000, 'income'], [150000, 'price']]], ['구로구 5억에 상가 매입, 현금 5억 있어요', 50000, [[50000, 'price'], [50000, 'cash']]],
      ['연봉 1억, 상가 매입 고민', null, [[10000, 'income']]], ['구로구 꼬마빌딩 15억에 매입하면 대출 몇 프로까지 나와요? 아 연봉은 1억이고', 150000, [[150000, 'price'], [10000, 'income']]], ['상가 8억 월세 300', 80000, [[80000, 'price'], [300, 'rent']]],
      /* 추가 변형·음성 */
      ['대략 2억쯤 연봉인데 상가 12억에 사려고요', 120000, null], ['현금 5억 있고 매매가 5억 상가 보러 가요', 50000, [[50000, 'cash'], [50000, 'price']]], ['예산 10억으로 상가 10억짜리 봐요', 100000, [[100000, 'budget'], [100000, 'price']]],
      ['연봉 약 1억, 15억 꼬마빌딩', 150000, null], ['상가 15억짜리, 연소득 대략 1억 5천', 150000, null], ['보증금 1억에 월세 500 상가 매입가 20억', 200000, null], ['매매가는 12억, 시세 얘기 말고 대출 5억 받으려고요', 120000, null],
      ['기존 대출 1년 원리금 600만인데 상가 8억 매입', 80000, [[600, 'debtPay'], [80000, 'price']]], ['연봉은 1억 정도, 현금은 3억 정도 있어요', null, [[10000, 'income'], [30000, 'cash']]], ['월급 약 500만 원이고 상가 매입 생각 중', null, null], ['공시가격 8억이야', null, [[80000, '']]], ['신용대출 남은 게 3천만 원이고 상가 6억 매입', 60000, [[3000, 'debt'], [60000, 'price']]]];
    for (const [q, want, roles] of C7) {
      const s = AT.slotsOf(q, {}), r = AT.answer(q, null, {}), pa = r && r.pend && r.pend.s ? r.pend.s.price : undefined;
      check(`금액 역할 7건+: "${q}" → 상담 카드 매매가 ${want == null ? '없음' : want}`, (s.price == null ? null : s.price) === want && (pa == null || pa === want), { slots: s.price, pend: pa });
      const am = DS.amountsOf(q, GC).map(a => [a.v, a.role]);
      if (roles) check(`금액 역할 7건+: "${q}" → 금액 자리마다 역할 ${JSON.stringify(roles)}`, JSON.stringify(am) === JSON.stringify(roles), am);
      const p = DS.priceOf ? DS.priceOf(q, GC) : { v: -1 };
      check(`공용 표 일치: "${q}" → 상담 카드 매매가 = 조건표(read) 매매가`, (s.price == null ? null : s.price) === (DS.read([q], { G: GC }).amounts.price ? DS.read([q], { G: GC }).amounts.price.v : null) && ((p ? p.v : null) === (s.price == null ? null : s.price) || want == null && !p), { s: s.price, read: DS.read([q], { G: GC }).amounts, p });
    }
    /* 기존 대출 원리금·납입액·잔액·금리 역할(공용 표 · guide-core extract 같은 답) */
    const PAY = [['기존 대출 1년 원리금이 600만 원이에요', 'debtPay', 600, 600], ['연간 기존 원리금 600만', 'debtPay', 600, 600], ['기존 대출 월 납입액 50만 원이에요', 'debtMon', 50, 600], ['기존 대출 매달 50만 원씩 갚고 있어요', 'debtMon', 50, 600],
      ['다른 대출 원리금이 매달 80만 원 나가요', 'debtMon', 80, 960], ['기존 대출 연간 상환액 1,200만 원', 'debtPay', 1200, 1200], ['기존 대출 잔액 1억이에요', 'debt', 10000, null], ['신용대출 남은 게 3천만 원이에요', null, 3000, null]];
    for (const [q, role, v, debtY] of PAY) {
      const am = DS.amountsOf(q, GC), a = am.find(x => x.v === v), ex = GC.extract(q, {});
      if (role) check(`기존 대출 역할: "${q}" → ${role} ${v}`, a && a.role === role, am);
      check(`기존 대출 역할: "${q}" → 매매가·새 원금 아님(guide-core 1년 원리금 ${debtY == null ? '없음' : debtY})`, !am.some(x => x.role === 'price') && ex.money.price == null && (debtY == null ? ex.money.debt == null : ex.money.debt === debtY), { am, money: ex.money });
    }
    const cap = DS.amountsOf('월 상환액 150만 원이면 얼마 빌릴 수 있어요?', GC);
    check("감당할 상환액 질문 '월 상환액 150만 원이면 얼마 빌릴 수 있어요?' → 기존 대출 부담·매매가 아님", cap.length === 1 && cap[0].role === '' && GC.extract('월 상환액 150만 원이면 얼마 빌릴 수 있어요?', {}).money.debt == null, cap);
    check("월세 '월세 80만 원씩 내고 있어요' → 월세(기존 대출 납입 아님)", DS.amountsOf('월세 80만 원씩 내고 있어요', GC).every(a => a.role === 'rent'));
    for (const [q, nw, old] of [['금리 4.5%로 계산해 주세요', 4.5, null], ['기존 대출 금리 5%예요', null, 5], ['지금 대출 금리가 연 3.8%인데 새로 받으면 4.2% 정도래요', 4.2, 3.8], ['LTV 70%면 얼마 빌려요?', null, null], ['수익률 5% 나와요?', null, null], ['연 4% 30년이면 매달 얼마', 4, null]]) {
      const r = DS.ratesOf ? DS.ratesOf(q) : {}; check(`금리 역할: "${q}" → 새 대출 ${nw} · 기존 ${old}`, r.nw === nw && r.old === old, r); }
    /* 규칙 안내(rule_info 이자 계산 loan_pay) — 1년 원리금·납입액·잔액·금리 말만 하면 새 대출 이자 카드 안 만듦 */
    for (const q of ['기존 대출 1년 원리금이 600만 원이에요', '연간 기존 원리금 600만', '기존 대출 월 납입액 50만 원이에요', '기존 대출 매달 50만 원씩 갚고 있어요', '기존 대출 잔액 1억이에요', '기존 대출 금리 5%예요', '다른 대출 원리금이 매달 80만 원 나가요']) {
      const ia = GC.infoAnswer(q, { tool: true }), rr = await TL.run({ tool: 'rule_info', args: { q } }, E);
      check(`규칙 안내 H1: "${q}" → '…원을 연 4%로 빌리면' 이자 카드 없음(새 원금으로 읽지 않음)`, !(ia && ia.id === 'loan_pay') && !/빌리면 이자만/.test(J(rr)), { ia: ia && ia.id, rr: rr && rr.value && rr.value.head }); }
    for (const [q, P, r, y] of [['대출 4억 받으면 한 달 이자 얼마', 40000, DEF, 30], ['대출 2억 연 5% 10년 원리금 얼마', 20000, 5, 10], ['대출 잔액 1억 남았는데 한 달 이자 얼마예요?', 10000, DEF, 30], ['기존 대출 금리 5%, 잔액 1억인데 한 달 이자 얼마예요?', 10000, 5, 30], ['기존 대출 1년 원리금 600만이고 대출 3억 더 받으면 한 달 이자 얼마?', 30000, DEF, 30]]) {
      const ia = GC.infoAnswer(q, { tool: true }), i = r / 100 / 12, pmt = Math.round(P * i / (1 - Math.pow(1 + i, -y * 12)));
      check(`규칙 안내 정상: "${q}" → 원금 ${P}·연 ${r}%·${y}년(원리금 균등 월 ${pmt}만)`, ia && ia.id === 'loan_pay' && ia.head.indexOf(DS.won(P).replace(' 원', '')) === 0 && ia.head.indexOf(`연 ${r}%`) > 0 && ia.nums[1].k === `원리금 균등 ${y}년` && ia.nums[1].v === `한 달 약 ${DS.won(pmt)}`, ia && { head: ia.head, nums: ia.nums }); }
    { const cx = '금천구 아파트 6억 사려는데 대출 한도 얼마나 돼요? 연봉 7천이에요 기존 대출 월 납입액이 50만 원이에요', ia = GC.infoAnswer(cx, { tool: true }), cp = GC.infoAnswer('월 상환액 150만 원이면 얼마까지 빌릴 수 있어요?', { tool: true });
      check("규칙 안내: 앞 말 + '기존 대출 월 납입액 50만' → '월 상환액 → 빌릴 원금' 공식 카드 아님(실제 AI 50538689636 MON#1) · 감당할 상환액 질문은 공식 카드 그대로", !(ia && ia.id === 'kb_loan_inv') && cp && cp.id === 'kb_loan_inv', { ia: ia && ia.id, cp: cp && cp.id }); }
    { const q = '매달 150만 원씩 갚을 수 있으면 이자 얼마예요 대출', ia = GC.infoAnswer(q, { tool: true });
      check(`규칙 안내: 감당할 상환액 "${q}" → 150만 원을 새 원금으로 한 이자 카드 아님`, !(ia && ia.id === 'loan_pay'), ia && ia.id); }
    for (const [q, id] of [['기존 월 50만 갚고 있고 새 대출은 월 150만까지 감당, 얼마 빌려?', 'kb_loan_inv'], ['상가 기존 대출 3천만 원 금리 1%p 오르면?', 'rate_rise'], ['월 상환액 150만 원이면 얼마까지 빌릴 수 있어요?', 'kb_loan_inv']]) {
      const ia = GC.infoAnswer(q); check(`AI 꺼진 길잡이(infoAnswer 도구 모드 아님): "${q}" → ${id}(운영 점검 12/20)`, ia && ia.id === id, ia && ia.id); }
    { const ia = GC.infoAnswer('금리가 4%에서 5%로 오르면 3억 대출 월 상환액이 얼마나 늘어요?'), ib = GC.infoAnswer('대출 2억 금리 4%에서 5%로 오르면 이자 얼마나 늘어요?');
      check("금리 '4%에서 5%로' = 1%p(5%p 아님): 3억 30년 원리금 균등 월 143만 2,246원 → 161만 465원, 약 17만 8,219원 증가 · 2억 이자만 월 16만 6,667원", ia && ia.id === 'rate_rise' && /143만 2,246원에서 161만 465원으로 한 달 약 17만 8,219원/.test(ia.head) && /30년 원리금 균등 가정/.test(ia.head) && ib && /1%p 오를 때 이자가 한 달 약 16만 6,667원/.test(ib.head), [ia && ia.head, ib && ib.head]); }
    check('guide.js: 길잡이 계산 파일(guide-core)을 못 받았을 때 다시 받고, 그래도 없으면 오류 대신 안내(askStale 오류 방지)', /if \(!root\.JDJ_GUIDE_CORE\) \{ try \{ await script\('assets\/guide-core\.js\?v=/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'assets', 'guide.js'), 'utf8')));
    check('기본 가정 금리 하나: 대출 계산기 엔진(loan-core) 기본값 = 길잡이 질문 기본값(scenarios lrate def)', DEF === E.L.ctx({ g: 'reg' }).rate && DEF === R.D.q.lrate.def, [DEF, R.D.q.lrate.def]);
  }

  /* ---------- ⑦ H1(ChatGPT 12/20 03:33, 실제 AI 50523625247): 먼저 보인 계산 카드와 본문(loan_limit) 금리·월 상환액 같게 + 기존 대출 원리금 변형 ---------- */
  { const payOf = c => { const n = (c && c.nums || []).find(x => /매달 갚을 돈/.test(x.k)); return n ? n.v : ''; };
    /* 실제 AI 가 한 그대로: 사용자는 금리를 말하지 않았는데 rate 4.5 + assume '연 4.5%' */
    const H = await talk([
      { u: '금천구 아파트 6억 사려는데 대출 한도 얼마나 돼요? 연봉 7천이에요', calls: [['loan_limit', { price: 60000, income: 7000, code: '11545', own: 'none', debt: 0, rate: 4.5, assume: '무주택·기존 대출 없음·연 4.5%' }]] },
      { u: '기존 대출 1년 원리금이 600만 원이에요', calls: [['loan_limit', { price: 60000, income: 7000, own: 'none', code: '11545', debt: 600, rate: 4.5, assume: '기존 대출 연 원리금 600만 원·연 4.5% 금리' }]] },
      { u: '그럼 7억이면?', calls: [['loan_limit', { price: 70000, income: 7000, own: 'none', code: '11545', debt: 600, rate: 4.5 }]] }]);
    const v0 = (H[0].outs[0] || {}).value || {}, card0 = H[0].preCard;
    check('H1#0 먼저 보인 계산 카드가 있음(대출 한도)', !!card0 && /빌릴 수 있어요/.test(card0.head), card0);
    check(`H1#0 본문 도구(loan_limit) 금리 = 카드 금리 = 엔진 기본 가정 연 ${DEF}%(AI 가 넣은 4.5% 아님)`, v0.rate === DEF && /금리 연 4%\(가정\)/.test(J(card0)) && !/4\.5/.test(J(H[0].outs)), { rate: v0.rate, card: card0 && card0.nums });
    check('H1#0 본문 월 상환액 = 카드 월 상환액(같은 금리·기간·원리금 균등)', won0(v0.pay) === payOf(card0) && /30년 원리금 균등/.test(J(card0)) && v0.term === 30, { tool: v0.pay, card: payOf(card0) });
    check('H1#0 도구 결과 가정 줄에 바로잡은 금리(4.5% 없음) + 카드와 같은 가정이라는 설명', /기본 가정 금리/.test(J(H[0].outs[0].assume)) && !/4\.5/.test(String(H[0].outs[0].assumed || '')), { assume: H[0].outs[0].assume, assumed: H[0].outs[0].assumed });
    check("H1#1 '기존 대출 1년 원리금이 600만 원이에요' → 먼저 보인 카드에 '600만 원을 연 4%로 빌리면' 없음", !(H[1].preCard && /600만 원을 연/.test(H[1].preCard.head)) && !/600만 원을 연|빌리면 이자만/.test(J(H[1].pre)), { pre: H[1].preCard, preAll: J(H[1].pre).slice(0, 300) });
    const v1 = (H[1].outs[0] || {}).value || {}, exp1 = limit0({ price: 60000, code: '11545', own: 'none', income: 7000, debt: 600, rate: DEF });
    check('H1#1 기존 1년 원리금 600만 = DSR 입력(debt 600) — 한도·DSR 값이 엔진 손 계산과 같음', v1.dsr === Math.floor(exp1.d) && v1.max === Math.floor(exp1.L) && v1.rate === DEF, { v1, exp: [Math.floor(exp1.d), Math.floor(exp1.L)] });
    check('H1#1 조건표: 기존 대출 1년 원리금 600만 원 · 새 원금 아님', /기존 대출 1년 원리금 600만 원/.test(H[1].ctab) && /새로 빌릴 원금이 아님/.test(H[1].ctab), H[1].ctab);
    const v2 = (H[2].outs[0] || {}).value || {}, exp2 = limit0({ price: 70000, code: '11545', own: 'none', income: 7000, debt: 600, rate: DEF });
    check('H1#2 7억 → 같은 가정(기본 금리·1년 원리금 600만)으로 계산', v2.max === Math.floor(exp2.L) && v2.rate === DEF, { v2, exp: Math.floor(exp2.L) });
    /* 변형: 매달 납입액 · 잔액 · 기존 대출 금리 · 사용자가 말한 새 금리 */
    const M = await talk([
      { u: '금천구 아파트 6억 사려는데 대출 한도 얼마나 돼요? 연봉 7천이에요', calls: [['loan_limit', { price: 60000, income: 7000, code: '11545' }]] },
      { u: '기존 대출 월 납입액 50만 원이에요', calls: [['loan_limit', { price: 60000, income: 7000, code: '11545', debt: 50 }]] }]);
    const vm = (M[1].outs[0] || {}).value || {}, expm = limit0({ price: 60000, code: '11545', own: 'none', income: 7000, debt: 600, rate: DEF });
    check("H1 변형 '월 납입액 50만' + AI debt 50 → 1년 원리금 600만(50만 × 12)으로 바로잡아 계산", vm.dsr === Math.floor(expm.d) && /1년 원리금 600만 원으로 넣었어요\(매달 50만 원 × 12\)/.test(J(M[1].outs[0].assume)), { vm, assume: M[1].outs[0].assume });
    check("H1 변형 '월 납입액 50만' → 먼저 보인 카드에 '50만 원을 연 …로 빌리면'·'50만 원 집' 없음", !/50만 원을 연|50만 원 집/.test(J(M[1].pre)), J(M[1].pre).slice(0, 300));
    const B = await talk([
      { u: '금천구 아파트 6억 사려는데 대출 한도 얼마나 돼요? 연봉 7천이에요', calls: [['loan_limit', { price: 60000, income: 7000, code: '11545' }]] },
      { u: '기존 대출 잔액 1억이에요', calls: [['loan_limit', { price: 60000, income: 7000, code: '11545', debt: 10000 }]] }]);
    const vb = (B[1].outs[0] || {}).value || {}, expb = limit0({ price: 60000, code: '11545', own: 'none', income: 7000, debt: 0, rate: DEF });
    check("H1 변형 '대출 잔액 1억' + AI debt 10000 → 1년 원리금으로 넣지 않고(1억을 1년에 갚는다고 보지 않음) 원리금을 알려 달라는 가정", vb.dsr === Math.floor(expb.d) && /남은 원금\(잔액\)이라 1년 원리금이 아니어서/.test(J(B[1].outs[0].assume)), { vb, assume: B[1].outs[0].assume });
    check("H1 변형 '대출 잔액 1억' → 먼저 보인 카드에 '1억 원을 연 …로 빌리면' 없음", !/1억 원을 연/.test(J(B[1].pre)), J(B[1].pre).slice(0, 300));
    const O = await talk([
      { u: '금천구 아파트 6억 사려는데 대출 한도 얼마나 돼요? 연봉 7천이에요', calls: [['loan_limit', { price: 60000, income: 7000, code: '11545' }]] },
      { u: '기존 대출 금리 5%예요', calls: [['loan_limit', { price: 60000, income: 7000, code: '11545', rate: 5, assume: '연 5% 금리' }]] }]);
    const vo = (O[1].outs[0] || {}).value || {};
    check("H1 변형 '기존 대출 금리 5%' + AI rate 5 → 새 대출 계산은 기본 가정 금리 그대로(기존 금리 안 씀)", vo.rate === DEF && /기존 대출 금리라 새 대출 계산에 넣지 않고/.test(J(O[1].outs[0].assume)) && /기존 대출 금리 연 5%\(새 대출 계산에 쓰지 않기\)/.test(O[1].ctab), { vo, assume: O[1].outs[0].assume, ctab: O[1].ctab });
    const N = await talk([{ u: '금천구 아파트 6억 사려는데 금리 4.5%로 대출 한도 얼마나 돼요? 연봉 7천이에요', calls: [['loan_limit', { price: 60000, income: 7000, code: '11545', rate: 4.5 }]] }]);
    const vn = (N[0].outs[0] || {}).value || {};
    check('H1 변형 사용자가 금리 4.5% 말함 → 카드·본문 모두 연 4.5%, 월 상환액 같음', vn.rate === 4.5 && /금리 연 4\.5%/.test(J(N[0].preCard)) && !/4%\(가정\)/.test(J(N[0].preCard)) && won0(vn.pay) === payOf(N[0].preCard), { tool: [vn.rate, vn.pay], card: N[0].preCard && N[0].preCard.nums });
    const F = await talk([{ u: '금천구 아파트 6억에 연봉 7천, 기존 대출 1년 원리금 600만인데 대출 한도 얼마나 돼요?', calls: [['loan_limit', { price: 60000, income: 7000, code: '11545', debt: 600 }]] }]);
    const vf = (F[0].outs[0] || {}).value || {}, cf = await TL.run({ tool: 'calc_card', args: { q: F[0].u } }, E);
    check('H1 변형 첫 말에 1년 원리금 600만 → 카드도 600만을 집값이 아니라 기존 원리금으로(카드 최대 대출·월 상환액 = 본문)', F[0].preCard && /6억 원 집이면/.test(F[0].preCard.head) && J(F[0].preCard).indexOf(won0(vf.max)) >= 0 && won0(vf.pay) === payOf(F[0].preCard) && /1년 원리금 600만 원 반영/.test(J(cf.value && cf.value.lines)), { card: F[0].preCard, max: vf.max, lines: cf.value && cf.value.lines });
  }

  /* ---------- ⑧ ChatGPT 독립 판정 12/20 06:33(#385 21:35:50Z) — 기존 납입액 + 감당할 상환액 동시 · 원리금 모를 때 DSR 확정 전 표시 · 상가 기존 대출 금리 인상 이자 ---------- */
  { const GC = require('../assets/guide-core.js'), Pv = (A, r, k) => { const i = r / 100 / 12; return A * (1 - Math.pow(1 + i, -k)) / i; };
    /* ① 정상 역산은 막지 않음 */
    const q1 = '기존 월 50만 갚고 있고 새 대출은 월 150만까지 감당, 얼마 빌려?', a1 = GC.infoAnswer(q1, { tool: true });
    check(`① "${q1}" → 금액 역할 기존 매달 납입액 50만 · 감당할 상환액 150만`, JSON.stringify(DS.amountsOf(q1, GC).map(a => [a.v, a.role])) === JSON.stringify([[50, 'debtMon'], [150, 'payCap']]), DS.amountsOf(q1, GC));
    check(`① "${q1}" → 역산 카드(150만 기준 원금 ${DS.won(Math.round(Pv(150, DEF, 360)))}) + 기존 1년 원리금 600만은 DSR에서 따로`, a1 && a1.id === 'kb_loan_inv' && a1.head.indexOf(DS.won(Math.round(Pv(150, DEF, 360)))) >= 0 && /월 150만 원씩/.test(a1.head) && /1년 원리금 600만 원\(매달 50만 원 × 12\)/.test(J(a1.nums)), a1 && { head: a1.head, nums: a1.nums });
    const q1b = '기존 대출 매달 50만 내고 있고 새 대출은 월 150만까지 갚을 수 있어요. 연 4.5% 30년이면 얼마 빌릴 수 있어요?', a1b = GC.infoAnswer(q1b, { tool: true });
    check(`① "${q1b}" → 연 4.5%·30년 역산 ${DS.won(Math.round(Pv(150, 4.5, 360)))}`, a1b && a1b.id === 'kb_loan_inv' && a1b.head.indexOf(DS.won(Math.round(Pv(150, 4.5, 360)))) >= 0, a1b && a1b.head);
    const a1c = GC.infoAnswer('매달 150만까지는 갚을 수 있는데 대출 얼마까지 받을 수 있어요?', { tool: true });
    check('① 감당할 상환액만 → 역산 카드(기존 부담 줄 없음)', a1c && a1c.id === 'kb_loan_inv' && !/기존 대출 부담/.test(J(a1c.nums)), a1c && a1c.head);
    const a1d = GC.infoAnswer('금천구 아파트 6억 사려는데 대출 한도 얼마나 돼요? 연봉 7천이에요 기존 대출 월 납입액이 50만 원이에요', { tool: true });
    check('① 기존 납입액만(감당할 상환액 없음) → 역산 공식 카드 아님(그대로)', !(a1d && a1d.id === 'kb_loan_inv'), a1d && a1d.id);
    /* ② 1년 원리금을 모를 때: 카드·도구·조건표 모두 '담보(LTV) 상한 · 소득 기준(DSR) 확정 전' */
    for (const q of ['금천구 아파트 6억 사려는데 연봉 7천이고 기존 대출 잔액이 1억 남았어요. 대출 한도 얼마나 돼요?', '금천구 아파트 6억 사려는데 연봉 7천이고 기존 대출 금리는 5%예요. 대출 한도 얼마나 돼요?', '금천구 아파트 6억 사려는데 연봉 7천이고 기존 대출이 좀 있어요. 대출 한도 얼마나 돼요?']) {
      const c = await TL.run({ tool: 'calc_card', args: { q } }, E);
      check(`② 카드 "${q}" → 제목이 '빌릴 수 있어요'가 아니라 담보(LTV) 상한·DSR 확정 전`, c.ok && /담보 기준\(LTV\) 상한은 2억 4,000만 원/.test(c.value.head) && /확정 전/.test(c.value.head) && !/빌릴 수 있어요/.test(c.value.head) && !/다른 대출은 없다고/.test(J(c.value)), c.value && { head: c.value.head, lines: c.value.lines }); }
    for (const q of ['금천구 아파트 6억 사려는데 연봉 7천이에요 대출 한도', '금천구 아파트 6억 연봉 7천 기존 대출은 없어요 대출 한도', '금천구 아파트 6억에 연봉 7천, 기존 대출 1년 원리금 600만인데 대출 한도 얼마나 돼요?']) {
      const c = await TL.run({ tool: 'calc_card', args: { q } }, E);
      check(`② 카드 정상 "${q}" → '빌릴 수 있어요' 그대로(확정 전 표시 없음)`, c.ok && /빌릴 수 있어요/.test(c.value.head) && !/확정 전/.test(c.value.head), c.value && c.value.head); }
    const BL = await talk([{ u: '금천구 아파트 6억 사려는데 연봉 7천이고 기존 대출 잔액이 1억 남았어요. 대출 한도 얼마나 돼요?', calls: [['loan_limit', { price: 60000, income: 7000, code: '11545', own: 'none', debt: 10000, assume: '무주택 가정, 기존 대출 잔액 1억 원 반영' }]] }]);
    const ob = BL[0].outs[0] || {};
    check('② 도구(잔액 1억): dsrPending·최대=담보 상한 표시, 다른 대출 없음 가정 없음, 확정 전 설명', ob.value && ob.value.dsrPending === true && /담보\(LTV\)·가격대 상한/.test(ob.value.maxIs) && !/다른 대출은 없다고 봤어요/.test(J(ob.assume)) && /소득 기준 한도는 확정 전/.test(J(ob.assume)) && /원리금 0원으로 본 값\(확정 전\)/.test(J(ob.basis)), ob);
    check('② 조건표(잔액 1억): 기존 대출 1년 원리금 모름 — DSR 확정 전', /기존 대출 1년 원리금 모름/.test(BL[0].ctab), BL[0].ctab);
    check('② 먼저 보인 카드(잔액 1억): 담보 상한·확정 전', BL[0].preCard && /확정 전/.test(BL[0].preCard.head) && !/빌릴 수 있어요/.test(BL[0].preCard.head), BL[0].preCard);
    const RT = await talk([{ u: '금천구 아파트 6억 사려는데 연봉 7천이고 기존 대출 금리는 5%예요. 대출 한도 얼마나 돼요?', calls: [['loan_limit', { price: 60000, income: 7000, code: '11545', own: 'none', rate: 4, assume: '새 주담대 연 4% 가정' }]] }]);
    const orr = RT[0].outs[0] || {};
    check('② 도구(기존 금리 5%만): 새 대출은 기본 금리, 기존 금리라 안 썼다고 밝힘 · dsrPending', orr.value && orr.value.rate === DEF && orr.value.dsrPending === true && /연 5%는 기존 대출 금리라/.test(J(orr.assume)) && !/금리를 말씀하지 않으셔서/.test(J(orr.assume)), orr);
    const OKH = await talk([{ u: '금천구 아파트 6억에 연봉 7천, 기존 대출 1년 원리금 600만인데 대출 한도 얼마나 돼요?', calls: [['loan_limit', { price: 60000, income: 7000, code: '11545', debt: 600 }]] }]);
    check('② 1년 원리금을 알면 dsrPending 없음', OKH[0].outs[0].value && !OKH[0].outs[0].value.dsrPending && !/원리금 모름/.test(OKH[0].ctab), OKH[0].outs[0].value);
    /* ③ 상가 대화의 기존 대출 금리 인상 — 한도 차단과 별개로 단순 이자 계산 */
    const MX = await talk([
      { u: '봉연 4천 맞이벌 아니고요, 금천구 상가 매매 3억 대출 가능할까요?', calls: [['loan_limit', { price: 30000 }]] },
      { u: '기존 대출이 3천 어있여', calls: [['loan_limit', { price: 30000, debt: 3000 }]] },
      { u: '금리가 오르면 얼마나 늘어요?', calls: [['calc_card', { q: '기존 대출 3,000만 원 금리가 1%포인트 오르면 월 이자 증가액은 얼마인가요?' }], ['calc_card', { q: '금리가 오르면 얼마나 늘어요?' }]] },
      { u: '금리 오르면 상가 대출 한도는 얼마나 줄어요?', calls: [['loan_limit', { price: 30000, debt: 3000 }]] }]);
    const m2 = MX[2];
    check('③ MX029#2 상가 기존 대출 3천 금리 1%p 인상 → 월 약 2만 5,000원(1년 30만 원) · 이자만·변동금리 가정 · 주택 한도 계산 없음', m2.outs.length === 2 && m2.outs.every(x => x.value && /한 달 약 2만 5,000원/.test(x.value.head) && /변동금리이고 이자만/.test(x.value.ex)) && m2.limitCalled === 0 && !/scopeBlock/.test(J(m2.outs)), m2.outs.map(x => x.value && x.value.head));
    check('③ MX029#2 먼저 보인 카드도 금리 인상 이자(2만 5,000원)', m2.preCard && /2만 5,000원/.test(m2.preCard.head), m2.preCard);
    { const ST = await talk([
        { u: '봉연 4천 맞이벌 아니고요, 금천구 상가 매매 3억 대출 가능할까요?', calls: [] }, { u: '기존 대출이 3천 어있여', calls: [] }, { u: '금리가 오르면 얼마나 늘어요?', calls: [] }, { u: '아 예사는 10억이야', calls: [] }]);
      check("③ 다음 말 '아 예사는 10억이야'에는 앞 턴의 금리 인상 이자 카드를 먼저 보이지 않음(실제 AI 50556751317 MX029R#3)", ST[2].preCard && /2만 5,000원/.test(ST[2].preCard.head) && !(ST[3].preCard && /이자가 한 달/.test(ST[3].preCard.head)), [ST[2].preCard && ST[2].preCard.head, ST[3].preCard && ST[3].preCard.head]); }
    check('③ 한도를 묻는 말(금리 오르면 상가 대출 한도)은 그대로 상가 안내(한도 숫자 없음)', MX[3].outs[0].value && MX[3].outs[0].value.scopeBlock === 'nonhouse' && MX[3].limitCalled === 0, MX[3].outs);
    for (const [q, h] of [['대출 2억인데 금리 0.5% 오르면 이자 얼마나 늘어요?', '한 달 약 8만 3,333원'], ['전세대출 1억 금리 2%p 오르면 한 달에 얼마 더 내요?', '한 달 약 16만 6,667원'], ['기존 대출 3,000만 원 금리가 1%포인트 오르면 월 이자 증가액은 얼마인가요?', '한 달 약 2만 5,000원(1년 약 30만 원)']]) {
      const a = GC.infoAnswer(q, { tool: true }); check(`③ 금리 인상 이자 "${q}" → ${h}`, a && a.id === 'rate_rise' && a.head.indexOf(h) >= 0, a && a.head); }
    for (const q of ['금리가 오르면 얼마나 늘어요?', '금리 오르면 대출 한도 얼마나 줄어요?']) { const a = GC.infoAnswer(q, { tool: true }); check(`③ 금액 없거나 한도 질문 "${q}" → 금리 인상 이자 카드 아님`, !(a && a.id === 'rate_rise'), a && a.id); }
  }

  E.L.limit = limit0;
  console.log(`\n${ok}/${ok + bad} 통과`);
  if (bad) { console.log(`실패 ${bad}건`); process.exitCode = 1; }
})().catch(e => { console.error(e); process.exitCode = 1; });
