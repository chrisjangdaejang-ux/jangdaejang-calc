/* calc #385 배포차단 재현·회귀 시험 — 주택 매매 전용 대출 도구(loan_limit·afford·계산기 카드 주택 대출 시나리오)를
   상가·건물·토지·오피스텔 매수나 전세·월세 보증금(임차)에 부르거나 답하지 않는지, 지역 구분이 대화 지역에서만 나오는지, 불분명한 금액이 매매가가 되지 않는지.
   ① MX029(서울 금천구 상가 3억 → 기존 대출 3천 → 한도? → '아 예사는 10억이야') 다턴 재현: 실제 AI가 부른 그대로(group reg → local, price 10억)를 흉내 낸 가짜 AI
   ② MX032(전남 아파트 월세 보증금 2천·월 80만 → 보증금 500만 정정 → 신혼부부) 다턴 재현: afford·loan_limit·calc_card(특례대출)
   ③ 새 표현(정정·전환·오타·지역·부동산 종류) 거래 범위 읽기
   ④ 주택 정상 경로 보존(아파트 매매 대출 한도·afford·지역 구분 바로잡기·가정 금액 '7억이면?')
   바깥 호출 없음(가짜 AI), 비용 0원. 실행: node tools/critical-385-test.js */
'use strict';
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
      const out = await HY.handle(step.u, null, { first: 1, live: true, turns: turns.slice(-12), users: users.slice() });
      users.push(step.u); turns.push({ r: 'u', t: step.u });
      const msg = out && out.msgs && out.msgs[0], hy = msg && msg.hy || {};
      turns.push({ r: 'b', t: String(hy.t || '') });
      const outsAll = sent.flatMap(b => (b.items || []).filter(i => i && i.type === 'function_call_output').map(i => { try { return JSON.parse(i.output); } catch (e) { return {}; } }));
      log.push({ u: step.u, out, hy, outs: outsAll, ctab: (sent[0] && sent[0].start && sent[0].start.ctab) || '', cand: (sent[0] && sent[0].start && sent[0].start.cand) || '', limitCalled: limitCalls - lc0, res: (out && out.trace && out.trace.res) || [] });
    }
    return log;
  }
  const J = x => JSON.stringify(x || {});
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
        let tx = ''; for (let i = 0; i < 80; i++) { await pg.waitForTimeout(250); tx = await rd(); if (/(은행|빌릴 수 있어요|보증)/.test(tx)) { await pg.waitForTimeout(700); return rd(); } } return tx; };
      const a1 = await ask('금천구 상가 3억 대출 얼마나 나와요?');
      check('화면(AI 꺼짐): 상가 3억 대출 → 확인 방법 안내 · 주택 한도(1억 2,000만·빌릴 수 있어요) 없음', /주택담보대출 계산으로 한도를 낼 수 없어요/.test(a1) && /감정/.test(a1) && !/1억 2,000만|빌릴 수 있어요/.test(a1), a1.slice(0, 400));
      const a2 = await ask('월세 보증금 2천 대출 한도');
      check('화면(AI 꺼짐): 월세 보증금 대출 → 보증금 대출 안내 · 매매 한도 없음', /월세 보증금 대출은/.test(a2) && /2,000만 원/.test(a2) && !/빌릴 수 있어요/.test(a2), a2.slice(0, 400));
      const a3 = await ask('5억 아파트 대출 한도');
      check('화면(AI 꺼짐): 5억 아파트 대출 한도 → 주택 계산 그대로(3억 5,000만 원)', /3억 5,000만 원/.test(a3) && /빌릴 수 있어요/.test(a3), a3.slice(0, 400));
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
  const h4 = await talk([{ u: '5억 아파트 대출 한도 얼마예요?', calls: [['loan_limit', { price: 50000, group: 'local' }]] }]);
  check('주택 H4 지역 모름 + AI 가 지방(local) 넣음 → 지어낸 지역 빼고 수도권 비규제 기준 + 가정 밝힘', h4[0].outs[0].value.group === 'capfree' && /지역을 아직 몰라/.test(J(h4[0].outs[0].assume)), h4[0].outs);
  const h5 = await talk([{ u: '연봉 6천에 현금 1억 5천이면 강서구 아파트 얼마까지 살 수 있어요?', calls: [['afford', { income: 6000, cash: 15000, group: 'local' }]] }]);
  check('주택 H5 afford 정상(강서구 = 규제지역 · 살 수 있는 집값 상한 있음)', h5[0].outs[0].ok && h5[0].outs[0].value.group === 'reg' && h5[0].outs[0].value.ceiling > 0, h5[0].outs);
  const h6 = await talk([
    { u: '서울 금천구에 있는 상가를 3억에 사려고 하는데 대출은 얼마나 나올까요?', calls: [['loan_limit', { price: 30000 }]] },
    { u: '상가 말고 아파트로 볼게요. 6억이면 대출 한도는?', calls: [['loan_limit', { price: 60000 }]] }]);
  check('전환 H6 상가 → 아파트: 첫 턴은 안내, 두 번째 턴은 주택 대출 계산(금천구 규제지역)', h6[0].outs[0].value.scopeBlock === 'nonhouse' && h6[1].outs[0].value.group === 'reg' && h6[1].outs[0].value.max != null && !h6[1].outs[0].value.scopeBlock, h6.map(t => t.outs));
  const h7 = await talk([{ u: '전세 살다가 마포구 아파트 8억짜리 사려는데 대출 얼마나 나와요?', calls: [['loan_limit', { price: 80000 }]] }]);
  check('주택 H7 전세 살다가 매수 → 주택 대출 계산 유지', h7[0].outs[0].value.max != null && h7[0].outs[0].value.group === 'reg' && !h7[0].outs[0].value.scopeBlock, h7[0].outs);

  E.L.limit = limit0;
  console.log(`\n${ok}/${ok + bad} 통과`);
  if (bad) { console.log(`실패 ${bad}건`); process.exitCode = 1; }
})().catch(e => { console.error(e); process.exitCode = 1; });
