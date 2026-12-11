/* 내 집 마련 플래너 공용 계산 — 내 비서(assets/asst-plan.js)와 화면(plan/)이 같은 함수를 써요(대표 2026-12-10 13:40, engine #239).
   입력(금액 단위 만원): h = { cash 쓸 수 있는 현금(전세·월세 보증금 돌려받을 돈 포함), income 부부 합산 연 소득(세전), selfIncome 신청인 한 명 소득(선택),
     debt 다른 대출 1년 원리금, own 'first'(생애최초)|'none'(무주택)|'one'(1주택·처분 조건), newly 신혼(혼인 7년 안), kids 자녀 수, baby 2년 안 출산·입양,
     dual 맞벌이, code 시·군·구 5자리(없으면 g, 둘 다 없으면 서울 = 규제지역), rate 은행 주담대 금리 가정(%), term 만기(년), price 생각하는 집값(선택), small 전용 85㎡ 이하(모르면 null) }
   하는 일(숫자는 모두 기존 계산 그대로 — 새 규칙 없음):
     ① 대출 종류별 최대 금액: 은행 주담대(금리 유형 4가지 — 스트레스 DSR 차이) · 보금자리론 · 디딤돌 · 신생아 특례 → assets/loan-core.js limit·policyLoans·maxPrice
     ② 살 수 있는 최대 집값(현금 + 대출 − 취득세·중개보수·기타 비용) — 대출 종류별
     ③ 경계선 효과: 집값이 정책 대출 상한(5억·6억·9억)·가격대별 최대 금액(15억·25억)·생애최초 취득세 감면(12억)을 넘을 때 대출·현금이 얼마나 달라지는지
     ④ 금리 유형별 한도·월 상환(같은 금리 가정)과 금리가 1%p 오를 때 월 상환
     ⑤ 임대차: 갱신요구권(5%)으로 2년 더 vs 집주인 요구액 vs 사기(월 부담 비교)
   규칙 숫자: assets/loan-rules.js(공식 출처·적용일) · 세금: tax/tax-engine.js · 설명·출처: assets/policy-kb.js
   window.JDJ_PLAN / node require — 시험 tools/plan-core-test.js */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const LC = () => root.JDJ_LOAN || req('./loan-core.js');
  const RL = () => (LC() && LC().R) || root.JDJ_LOAN_RULES || req('./loan-rules.js');

  const DEF_RATE = 4.5;   // 은행 금리를 모를 때 가정(화면·비서에 '가정'으로 표시). 비서는 한국은행 새 대출 평균 금리(market.json)를 먼저 씀
  const STEP = 100;       // 최대 집값 찾기 간격 100만 원
  const won = v => { if (v == null || !isFinite(v)) return '-'; const s = v < 0 ? '−' : ''; v = Math.round(Math.abs(v) / 100) * 100; if (!v) return '0원'; const e = Math.floor(v / 10000), m = v % 10000; return s + (e ? e.toLocaleString('ko-KR') + '억' : '') + (m ? (e ? ' ' : '') + m.toLocaleString('ko-KR') + '만' : '') + ' 원'; };
  const wonM = v => { if (v == null || !isFinite(v)) return '-'; v = Math.round(v); if (v <= 0) return '0원'; const e = Math.floor(v / 10000), m = v % 10000; return (e ? e + '억' : '') + (m ? (e ? ' ' : '') + m.toLocaleString('ko-KR') + '만' : '') + ' 원'; };
  /* 받침에 따라 조사(보금자리론으로·은행 주택담보대출로·서울로) */
  const J = (w, a, b) => { const c = String(w).replace(/[\s)\]’'".,]+$/, '').slice(-1).charCodeAt(0); if (c >= 0xAC00 && c <= 0xD7A3) { const jg = (c - 0xAC00) % 28; return w + (jg && !(a === '으로' && jg === 8) ? a : b); } return w + b; };
  const RT_NAME = { var: '변동금리', mix: '혼합형(고정 5~9년)', cyc: '주기형(5년 주기)', fixed: '전 기간 고정' };
  const RTS = ['var', 'mix', 'cyc', 'fixed'];
  const RT_SHORT = { var: '변동', mix: '혼합형', cyc: '주기형', fixed: '고정' };

  function norm(h) {
    h = Object.assign({}, h || {});
    const R = RL();
    h.cash = Math.max(0, +h.cash || 0); h.income = Math.max(0, +h.income || 0); h.debt = Math.max(0, +h.debt || 0);
    h.own = ['first', 'none', 'one'].indexOf(h.own) >= 0 ? h.own : 'none';
    h.kids = Math.max(0, +h.kids || 0);
    h.g = h.g || (h.code ? R.groupOf(String(h.code)) : 'reg');
    h.rate = isFinite(+h.rate) && +h.rate > 0 ? +h.rate : DEF_RATE; h.rateAssumed = !h.rateSrc;
    h.termSet = +h.term > 0; h.age = +h.age > 0 ? +h.age : 0;
    h.termAsked = +h.term || 0;   // 보금자리론 만기 선택용(은행 주담대는 아래 상한)
    h.term = Math.min(+h.term || 30, h.g === 'local' ? 40 : R.TERM.metroRegMax.v);
    h.rtype = RTS.indexOf(h.rtype) >= 0 ? h.rtype : 'cyc';
    return h;
  }
  function ctxOf(h, rtype) { return LC().ctx({ g: h.g, own: h.own, rtype: rtype || h.rtype, band: '5-9', income: h.income, cash: h.cash, debt: h.debt, rate: h.rate, term: h.term }); }

  /* ---------- ① 은행 주담대(집값 P) ---------- */
  function bankAt(P, h, rtype) {
    const x = LC().limit({ price: P, g: h.g, own: h.own, income: h.income, debt: h.debt, rtype: rtype || h.rtype, band: '5-9', rate: h.rate, term: h.term });
    const c = ctxOf(h, rtype), ex = LC().extra(P, c);
    return { id: 'bank', rtype: rtype || h.rtype, name: '은행 주담대 ' + RT_SHORT[rtype || h.rtype], ok: x.by !== 'BAN', L: x.L, by: x.by, ltv: x.ltv, capAmt: x.b, dsrAmt: x.d, stress: x.stress, rate: h.rate,
      pay: LC().monthly(x.L, h.rate, x.term), term: x.term, extra: ex, need: P - x.L + ex, under1: x.under1 };
  }
  function bankMax(h, rtype) { return LC().maxPrice(ctxOf(h, rtype)); }

  /* ---------- ① 정책 대출(집값 P) — 상품 한도·LTV·DTI(실제 금리, 스트레스 없음) ---------- */
  const KBX = () => { const K = root.JDJ_PKB || req('./policy-kb.js'); return K && K.BOGEUM_X; };
  /** 보금자리론 만기: 정한 만기(h.term) → 아니면 나이(h.age, 만)로 고를 수 있는 가장 긴 만기(50·40년), 나이를 모르면 30년 */
  function bogeumTerm(h) {
    const X = KBX(); if (!X) return { term: 30, why: '' };
    const ok = t => { const a = X.termAge[t]; return !a || (h.age > 0 && h.age < (h.newly ? a.newly : a.age)); };
    if (h.termSet && X.byTerm[h.termAsked] && ok(h.termAsked)) return { term: h.termAsked, why: '' };
    if (h.age > 0) { for (const t of [50, 40]) if (ok(t)) return { term: t, why: `만 ${h.age}세라 ${t}년 만기까지 고를 수 있어요` }; }
    return { term: 30, why: h.age > 0 ? '' : '나이를 알려 주시면 40·50년 만기(만 40·35세 미만, 신혼은 만 50·40세 미만)로 월 상환을 줄여 계산해요' };
  }
  /** 보금자리론 우대금리(공식 항목만, 최대 1.0%p) — 말한 가구 조건으로만 */
  function bogeumPref(h) {
    const X = KBX(); if (!X) return { v: 0, items: [] };
    const P = X.pref, inc = +h.income || 0, it = [];
    const nb = [h.newly && inc <= P.newly.income ? P.newly : null, h.baby && inc <= P.baby.income ? P.baby : null].filter(Boolean).sort((a, b) => b.v - a.v)[0];
    if (nb) it.push(nb);
    if (h.kids >= 3 && inc <= P.kids3.income) it.push(P.kids3); else if (h.kids === 2 && inc <= P.kids2.income) it.push(P.kids2);
    if (h.age > 0 && h.age < P.youngLow.age && inc <= P.youngLow.income) it.push(P.youngLow);
    const v = Math.min(P.max, Math.round(it.reduce((a, x) => a + x.v, 0) * 100) / 100);
    return { v, items: it.map(x => ({ t: x.t, v: x.v })) };
  }
  function polRate(id, h) {
    const P = RL().POLICY;
    if (id === 'bogeum') {
      const X = KBX(), T = bogeumTerm(h), pf = bogeumPref(h), reg = h.g === 'reg' ? (P.bogeum.rate.regPlus || 0) : 0;
      const base = X && X.byTerm[T.term] != null ? X.byTerm[T.term] : P.bogeum.rate.v;
      const v = Math.round((base + reg - pf.v) * 100) / 100;
      return { v, term: T.term, termWhy: T.why, pref: pf, src: `아낌e보금자리론 ${T.term}년 ${base}%(${P.bogeum.rate.pub} 공시)${reg ? ` + 규제지역 ${reg}%p` : ''}${pf.v ? ` − 우대 ${pf.v}%p(${pf.items.map(x => x.t).join('·')})` : ''}`, assumed: false };
    }
    if (id === 'baby') return { v: P.baby.rate.hi, src: `특례 금리 ${P.baby.rate.lo}~${P.baby.rate.hi}% 중 높은 쪽으로 보수적으로`, assumed: false, lo: P.baby.rate.lo };
    return { v: h.rate, src: '상품 금리를 집예보가 확인하지 못해 은행 금리 가정과 같게', assumed: true };
  }
  function policyAt(P, h) {
    const list = LC().policyLoans({ price: P, g: h.g, own: h.own, income: h.income, selfIncome: h.selfIncome, kids: h.kids, newly: !!h.newly, baby: !!h.baby, dual: !!h.dual, small: h.small == null ? null : !!h.small });
    const c = ctxOf(h, 'fixed');
    return list.map(p => {
      const r = polRate(p.id, h), term = r.term || 30;
      const dtiAmt = Math.max(0, h.income * p.dti - h.debt) / 12 * LC().annuity(r.v, term);
      const L = p.ok ? Math.max(0, Math.min(p.cap, Math.floor(P * p.ltv), dtiAmt)) : 0;
      const by = !p.ok ? 'NO' : L === p.cap ? 'CAP' : L === Math.floor(P * p.ltv) ? 'LTV' : 'DTI';
      const ex = LC().extra(P, c);
      return { id: p.id, name: p.name, org: p.org, ok: p.ok, conds: p.conds, extraCond: p.extra, cap: p.cap, ltv: p.ltv, dti: p.dti, dtiAmt, L, by, rate: r.v, rateSrc: r.src, rateAssumed: r.assumed, rateLo: r.lo, termWhy: r.termWhy || '', pref: r.pref || null,
        pay: LC().monthly(L, r.v, term), term, extra: ex, need: P - L + ex, src: p.src };
    });
  }
  /** 가격 말고 다른 조건(소득·주택 수·출산 등)은 맞는가 — 가격 조건만 뺀 자격 */
  function policyFit(h) {
    const L = LC().policyLoans({ price: 1, g: h.g, own: h.own, income: h.income, selfIncome: h.selfIncome, kids: h.kids, newly: !!h.newly, baby: !!h.baby, dual: !!h.dual, small: h.small == null ? null : !!h.small });
    const o = {}; L.forEach(p => { o[p.id] = { ok: p.conds.filter(c => !/^집값/.test(c.t)).every(c => c.ok), why: p.conds.filter(c => !c.ok && !/^집값/.test(c.t)).map(c => c.t) }; }); return o;
  }
  function priceLimit(id, h) {
    const P = RL().POLICY;
    if (id === 'bogeum') return P.bogeum.price.v;
    if (id === 'didim') return h.newly || h.kids >= 2 ? P.didim.price.newlyOrTwoKid : P.didim.price.v;
    if (id === 'baby') return P.baby.price.v;
    return Infinity;
  }
  function policyMax(h, id) {
    const fit = policyFit(h)[id]; if (!fit || !fit.ok) return 0;
    let best = 0; const lim = priceLimit(id, h);
    for (let P = 1000; P <= lim; P += STEP) { const x = policyAt(P, h).find(p => p.id === id); if (x && x.ok && x.need <= h.cash) best = P; }
    return best;
  }

  /* ---------- 집값 P에서 고를 수 있는 길(은행 금리 유형별 + 정책 대출) 중 대출이 가장 큰 길 ---------- */
  function bestAt(P, h, rtype) {
    const opts = [bankAt(P, h, rtype || h.rtype)].concat(policyAt(P, h).filter(p => p.ok && p.L > 0));
    return opts.filter(o => o.ok).sort((a, b) => b.L - a.L || a.pay - b.pay)[0] || opts[0];
  }

  /* ---------- ④ 금리 유형별 ---------- */
  function rateTypes(P, h) {
    return RTS.map(rt => { const b = bankAt(P, h, rt); return { rtype: rt, name: RT_NAME[rt], stress: b.stress, L: b.L, by: b.by, pay: b.pay, payUp1: LC().monthly(b.L, h.rate + 1, b.term), need: b.need }; });
  }
  /** 유형을 고를 때 '유리한 경우' — 단정·권유 없이 조건만(참고용) */
  const RT_WHEN = {
    var: '금리가 내려갈 때 이자가 바로 줄어요. 대신 한도가 가장 작고(스트레스 금리 100%), 금리가 오르면 월 상환도 바로 늘어요. 몇 년 안에 갚거나 갈아탈 계획일 때 따져 볼 만해요.',
    mix: '처음 5~9년은 금리가 고정이라 월 상환을 예측하기 쉬워요. 고정 기간이 끝나면 변동으로 바뀌어요. 한도는 변동과 주기형 사이예요.',
    cyc: '5년마다 금리를 다시 정해 그 사이엔 고정이에요. 스트레스 금리를 40%만 더해 변동보다 한도가 커서, 한도가 모자랄 때 많이 고르는 방식이에요. 5년 뒤 금리가 오르면 그때 월 상환이 늘어요.',
    fixed: '끝까지 금리가 같아 금리 상승 걱정이 없고 스트레스 금리도 더하지 않아 한도가 가장 커요. 다만 상품 금리 수준이 다를 수 있어 은행·공사 공시로 확인해야 해요(정책 대출 보금자리론도 고정금리).'
  };

  /* ---------- ③ 경계선 효과 ---------- */
  function boundaries(h, around) {
    const R = RL(), fit = policyFit(h), out = [], tx = (root.JDJ_TAX || req('../tax/tax-engine.js') || {}).CONST || {};
    const add = (b, why, kind) => { if (!out.some(x => x.b === b)) out.push({ b, why, kind }); };
    if (fit.didim && fit.didim.ok) add(priceLimit('didim', h), '디딤돌대출 집값 상한', 'policy');
    if (fit.bogeum && fit.bogeum.ok) add(priceLimit('bogeum', h), '보금자리론 집값 상한', 'policy');
    if (fit.baby && fit.baby.ok) add(priceLimit('baby', h), '신생아 특례 집값 상한', 'policy');
    if (h.g !== 'local') R.CAP.v.forEach(c => { if (c.upTo) add(c.upTo, `가격대별 주담대 최대 금액(${won(c.upTo)} 이하 ${won(c.max)})`, 'cap'); });
    if (h.own === 'first' && tx.FIRST_MAX) add(tx.FIRST_MAX / 10000, '생애최초 취득세 감면 집값 상한', 'tax');
    const lo = around ? around * 0.6 : 0, hi = around ? around * 1.45 : Infinity;
    return out.filter(x => x.b >= lo && x.b <= hi).sort((a, b) => a.b - b.b).map(x => {
      const A = bestAt(x.b, h), B = bestAt(x.b + STEP, h);
      return Object.assign(x, { below: { route: A.name, id: A.id, L: A.L, need: A.need }, above: { route: B.name, id: B.id, L: B.L, need: B.need }, dL: B.L - A.L, dNeed: B.need - A.need - STEP });
    }).filter(x => x.dL < 0 || x.dNeed >= 50);
  }
  function boundaryLine(x) {
    const s = `집값 ${won(x.b)} 이하면 ${J(x.below.route, '으로', '로')} 최대 ${won(x.below.L)}`;
    if (x.dL < 0) return `${s} — 넘으면 ${x.above.route === x.below.route ? '같은 대출이' : J(x.above.route, '으로', '로')} ${won(x.above.L)}이라 현금이 약 ${won(x.dNeed)} 더 필요해요(${x.why})`;
    return `${s} — 넘으면 세금 등 비용이 약 ${won(x.dNeed)} 늘어요(${x.why})`;
  }

  /* ---------- ② 전체 계획 ---------- */
  function plan(hIn) {
    const h = norm(hIn), fit = policyFit(h);
    const routes = [];
    RTS.forEach(rt => { const P = bankMax(h, rt); routes.push({ id: 'bank', rtype: rt, name: `은행 주담대 · ${RT_NAME[rt]}`, maxP: P, at: P ? bankAt(P, h, rt) : null }); });
    ['bogeum', 'didim', 'baby'].forEach(id => { const P = fit[id] && fit[id].ok ? policyMax(h, id) : 0; const at = P ? policyAt(P, h).find(p => p.id === id) : null;
      routes.push({ id, name: at ? at.name : ({ bogeum: '보금자리론', didim: '내집마련 디딤돌대출', baby: '신생아 특례 디딤돌대출' })[id], maxP: P, at, fit: fit[id], limitP: priceLimit(id, h) }); });
    /* 맨 위 결과: 전 기간 고정은 '같은 금리라면'이라는 가정이 커서(상품 금리가 보통 달라요) 고정을 고른 경우에만 */
    const PREF = { cyc: 0, mix: 1, var: 2, fixed: 3 };   // 최대 집값이 같으면 스트레스 금리가 작은 쪽부터(같은 값이면 주기형)
    const ok = routes.filter(r => r.maxP > 0 && (r.rtype !== 'fixed' || (hIn && hIn.rtype === 'fixed'))).sort((a, b) => b.maxP - a.maxP || (a.id === 'bank' ? 0 : -1) - (b.id === 'bank' ? 0 : -1) || (PREF[a.rtype] || 0) - (PREF[b.rtype] || 0));
    const top = ok[0] || null;
    const P = +h.price > 0 ? +h.price : top ? top.maxP : 0;
    /* 금리 유형을 말하지 않았으면 최대 집값이 나온 길의 유형으로(그 값에서 현금이 맞게) */
    if (!(hIn && hIn.rtype) && top && top.id === 'bank') h.rtype = top.rtype;
    const at = P ? { P, best: bestAt(P, h), bank: bankAt(P, h), policy: policyAt(P, h), rates: rateTypes(P, h) } : null;
    return { h, routes, top, maxP: top ? top.maxP : 0, at, rates: at ? at.rates : null, bounds: boundaries(h, P || (top && top.maxP) || 0), fit,
      basis: { rate: h.rate, rateAssumed: h.rateAssumed, rateSrc: h.rateSrc || '', term: h.term, g: h.g, asof: RL().ASOF, etc: LC().ETC_DEFAULT } };
  }

  /* ---------- ⑤ 임대차: 2년 더 살기 vs 사기 ----------
     l = { kind 'wolse'|'jeonse', dep 보증금, rent 월세, ask 집주인이 올려 달라는 금액(월세면 월 금액, 전세면 보증금), askNew 새 계약으로 요구(갱신요구권 못 쓰는 경우) }
     base: 한국은행 기준금리(%) — 현금을 집에 넣을 때 놓치는 이자(기회비용) 어림에 '가정'으로만 씀 */
  function lease(hIn, l, base) {
    const h = norm(hIn); l = Object.assign({ kind: 'wolse', dep: 0, rent: 0, ask: 0 }, l || {});
    const wol = l.kind === 'wolse';
    const capUp = wol ? Math.round(l.rent * 0.05 * 10) / 10 : Math.round(l.dep * 0.05);
    const renew = wol ? { rent: l.rent + capUp, dep: l.dep, up: capUp } : { rent: 0, dep: l.dep + capUp, up: capUp };
    const askOver = l.ask > 0 && l.ask > capUp;
    const askNew = wol ? { rent: l.rent + (l.ask || 0), dep: l.dep } : { rent: 0, dep: l.dep + (l.ask || 0) };
    const conv = isFinite(+base) ? Math.min(10, +base + 2) : null;
    const pl = plan(h);
    const P = +h.price > 0 ? +h.price : pl.maxP;
    const b = P ? bestAt(P, h) : null;
    const interest1 = b ? b.L * (b.rate || h.rate) / 1200 : 0;   // 첫 달 이자(원리금 중 이자 부분)
    const opp = b && isFinite(+base) ? Math.max(0, (P + b.extra - b.L)) * (+base) / 1200 : null;   // 집에 넣는 현금의 이자(가정)
    return { h, l, capUp, renew, askOver, askNew, conv, P, buy: b ? { route: b.name, by: b.by, L: b.L, pay: b.pay, interest1, principal1: b.pay - interest1, extra: b.extra, need: b.need, short: Math.max(0, b.need - h.cash), opp } : null, plan: pl };
  }

  const API = { J, bogeumTerm, bogeumPref, DEF_RATE, RT_NAME, RT_SHORT, RT_WHEN, RTS, norm, bankAt, bankMax, policyAt, policyFit, policyMax, priceLimit, bestAt, rateTypes, boundaries, boundaryLine, plan, lease, won, wonM };
  root.JDJ_PLAN = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
