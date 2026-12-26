/* 전세대출 보증기관별 한도 비교(HUG 주택도시보증공사 · HF 한국주택금융공사 · SGI서울보증) — 대표 12/26 22:31 '대표적인 곳 2~3곳을 다 계산해 비교'
   전세 화면(jeonse/ 보증기관별 한도 비교 표)과 내 비서 도구(jeonse_loan — assets/asst-tool-jeonse.js)가 이 함수 하나를 써요(같은 입력 → 같은 숫자).
   금액 단위: 만원. 규칙마다 출처(src → SRC)와 확인 상태(ok: 공식 원문 확인 / chk: 확인 필요 — 공식 누리집 원문을 아직 못 봄)를 붙여요.
   출처·기준일 정리: docs/jeonse_guarantee_rules.md · 시험: tools/jeonse-guar-test.js
   최종 한도는 은행·보증기관 심사(신용·소득 서류·주택 상태)로 정해져요 — 이 계산은 규칙상 최대치예요. */
(function (root) {
  'use strict';
  var ASOF = '2026-12-26';
  var SRC = {
    hug: { org: '주택도시보증공사', title: '전세안심보증(전세반환보증 + 전세대출보증 특약) 상품안내', checked: '2026-12-26', url: 'https://www.khug.or.kr/hug/web/ig/dl/igdl000001.jsp' },
    fsc250627: { org: '금융위원회', title: '가계부채 관리 강화 방안 — 전세대출 보증비율 수도권·규제지역 90%→80%(주금공·HUG·SGI, 2025.7.21)', pub: '2025-06-27', url: 'https://www.fsc.go.kr/edu/news/84845' },
    fsc251015: { org: '금융위원회', title: '대출수요 관리 방안 — 1주택자 수도권·규제지역 전세대출 이자 DSR 반영(2025.10.29)', pub: '2025-10-15', url: 'https://www.fsc.go.kr/no010101/85432' },
    fsc260813: { org: '금융위원회', title: '부동산 시장 안정을 위한 금융 종합대책 ② — 1주택자 전세대출 보증비율 수도권·규제지역 70%, 그 외 80%(2027.1.1)', pub: '2026-08-13', url: 'https://fsc.go.kr/no040000?cnId=3374' },
    fsc250908: { org: '금융위원회', title: '1주택자가 수도권·규제지역에서 이용하는 전세대출 한도 HF·HUG·SGI 모두 2억 원(보유 주택 위치 무관, 2025.9.8 시행)', pub: '2025-09-08', url: 'https://www.fsc.go.kr/no010101/85253' },
    hfOfficial: { org: '한국주택금융공사', title: '전세자금보증 상품 목록 — 일반전세자금보증 최대 보증 4억, 보증금 수도권 7억·그 외 5억, 부부합산 1주택 이내 / 청년(만 34세 이하·무주택·합산소득 7천만 원 이하) 최대 보증 2억', checked: '2026-12-26', url: 'https://www.hf.go.kr/ko/sub02/sub02_01_01.do', note: 'ChatGPT 독립 확인(#801 14:36Z) — 상세 산식(소요자금 대비 비율·상환능력)은 확인 중' },
    hfNews: { pendingOf: 'hf', org: '언론(공사 발표 인용)', title: 'HF 전세자금보증 한도 2억→4억(무주택, 2022.10.11) · 보증 대상 보증금 수도권 7억·지방 5억(2022.1.1)', pub: '2022-10-07', url: 'https://www.kpinews.kr/newsView/179549005215994', note: '한국주택금융공사 누리집(hf.go.kr)이 이 작업 환경에서 열리지 않아 원문 대조 전 — 확인 필요' },
    sgiNews: { pendingOf: 'sgi', org: '2차 정리 글', title: 'SGI서울보증 전세자금대출 보증 — 최대 5억(1주택 3억)', checked: '2026-12-26', url: 'https://www.xn--vj4b13a.com/real-estate/jeonse-loan-hug-sgi-guide/', note: 'SGI서울보증 누리집(sgic.co.kr)이 이 작업 환경에서 열리지 않아 원문 대조 전 — 확인 필요' }
  };
  /* 화면·AI 에 금액을 보여 줄지(설정 한 곳): 공식 원문을 확인한 기관만 true. HF·SGI 는 원문 대조 전이라 계산은 그대로 하되 금액은 숨기고
     '공식 기준 확인 중' + 공식 누리집 링크만(메인 12/26 — 고객에게 확인 안 된 숫자를 보여 주지 않음). 원문 확인 뒤 true 로 바꾸고 state 를 '확정'으로 */
  var SHOW = { hug: true, hf: false, sgi: false };   // false = 확정된 규칙(facts·cap·확정 이유)만 보이고 나머지 금액은 숨김
  var OFFICIAL = { hug: { t: '주택도시보증공사 전세안심보증 안내', url: 'https://www.khug.or.kr/hug/web/ig/dl/igdl000001.jsp' },
    hf: { t: '한국주택금융공사 전세자금보증 안내', url: 'https://www.hf.go.kr/ko/sub02/sub02_01_01.do', ask: '은행·한국주택금융공사에 문의' },
    sgi: { t: 'SGI서울보증 누리집', url: 'https://www.sgic.co.kr/', ask: '은행·서울보증에 문의' } };
  var M = 10000;   // 1억(만원)
  /** 보증비율(보증기관이 대출금의 몇 %를 보증하는지): 수도권·규제지역 80%, 그 외 90%(2025.7.21~) / 1주택자는 2027.1.1부터 70%·80% */
  function guarRatio(o) {
    var hot = o.region === 'metro' || !!o.reg, d = o.date || today();
    if (o.houses === 1 && d >= '2027-01-01') return { v: hot ? 0.7 : 0.8, src: 'fsc260813', why: '1주택자 2027년 1월 1일부터 ' + (hot ? '수도권·규제지역 70%' : '그 밖 지역 80%') };
    return { v: hot ? 0.8 : 0.9, src: 'fsc250627', why: hot ? '수도권·규제지역 80%' : '그 밖 지역 90%' };
  }
  function today() { var t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); }
  var man = function (v) { v = Math.round(v); var e = Math.floor(v / M), r = v % M; return !v ? '0원' : (e ? e + '억' + (r ? ' ' : '') : '') + (r ? String(r).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '만' : '') + ' 원'; };
  /** o: { deposit 보증금(만원), region 'metro'(수도권)|'local', reg 규제지역(bool), income 부부합산 연소득(만원, 모르면 null), houses 0|1|2(2 = 2채 이상),
   *       age 만 나이, newlywed 혼인 7년 이내(또는 3개월 안 결혼 예정, bool), rate 대출 금리(연 %, HUG 이자 40% 기준용 — 모르면 4.0%로 가정), date 계약일(ISO) }
   *  → { asOf, input, rows: [{ key, org, product, ok(가능 여부), limit(대출 가능 한도 만원|null), guar(보증비율), guarAmt, parts[{k, v, f, src, state}], reasons(안 되는 이유), notes, state('확정'|'확인 필요'), src }], common } */
  function compare(o) {
    o = Object.assign({ houses: 0, region: 'metro', reg: false, date: today() }, o || {});
    var D = +o.deposit || 0, metro = o.region === 'metro', G = guarRatio(o), rate = o.rate > 0 ? +o.rate : 4.0;
    var inc = o.income > 0 ? +o.income : null, age = o.age > 0 ? +o.age : null;
    var youth = age != null && age >= 19 && age <= 34 && inc != null && inc <= 5000, nw = !!o.newlywed && inc != null && inc <= 6000, special = youth || nw;
    var common = [];
    if (o.houses === 1 && (metro || o.reg)) common.push({ t: '1주택자가 수도권·규제지역에서 전세대출을 받으면 그 이자가 DSR(소득 대비 대출 원리금 비율)에 들어가요(2025.10.29~).', src: 'fsc251015' });
    if (o.houses === 1 && o.date >= '2027-01-01') common.push({ t: '2027년 1월 1일 이후 계약하는 투기 목적의 비거주 1주택자(실거주 없이 수도권·규제지역 아파트를 사서 그 전세보증금을 산 돈으로 쓴 경우 등)는 전세대출 보증을 새로 받거나 연장할 수 없어요.', src: 'fsc260813' });
    common.push({ t: '투기지역·투기과열지구에서 2020.7.10 이후 3억 원 넘는 아파트를 산 사람은 전세대출 보증을 받을 수 없어요(실수요 예외 있음).', src: 'hug' });
    common.push({ t: '이 표는 규칙상 최대치예요. 실제 한도·금리는 은행과 보증기관 심사(신용, 소득 서류, 집 상태)로 정해져요.', src: '' });
    var rows = [];
    /* HUG 전세안심보증(전세대출보증 특약) — 공식 상품안내 원문(2026-12-26 확인) */
    (function () {
      var r = { key: 'hug', org: '주택도시보증공사(HUG)', product: '전세안심보증(전세대출보증)', parts: [], reasons: [], notes: [], state: '확정', src: ['hug', G.src] };
      if (o.houses >= 2) r.reasons.push('2주택 이상은 전세대출 보증을 받을 수 없어요.');
      if (age != null && age < 19) r.reasons.push('만 19세 이상이어야 해요.');
      var cap = metro ? 70000 : 50000; if (D > cap) r.reasons.push('보증금이 ' + (metro ? '수도권' : '그 밖 지역') + ' 상한 ' + man(cap) + '을 넘어요.');
      var p1 = D * (special ? 0.9 : 0.8);
      r.parts.push({ k: '① 보증금 대비 한도(보증금의 ' + (special ? '90%' : '80%') + ')', v: p1, f: man(D) + ' × ' + (special ? '90%(신혼부부·청년가구)' : '80%'), src: 'hug', state: '확정' });
      var p2 = o.houses === 1 ? 20000 : special ? (metro ? 45000 : 36000) : (metro ? 40000 : 32000);
      r.parts.push({ k: '② 금액 상한', v: p2, f: o.houses === 1 ? '1주택자(배우자 포함) 2억 원' : (special ? '신혼부부·청년가구 ' : '') + (metro ? '수도권 ' : '그 밖 지역 ') + man(p2), src: 'hug', state: '확정' });
      var p3 = inc != null ? Math.floor(inc * 0.4 / (rate / 100)) : null;
      if (p3 != null) r.parts.push({ k: '③ 소득 기준(이자 ≤ 연소득 40%)', v: p3, f: '연소득 ' + man(inc) + ' × 40% ÷ 금리 ' + rate + '%' + (o.rate > 0 ? '' : '(가정)'), src: 'hug', state: o.rate > 0 ? '확정' : '확인 필요' });
      else r.notes.push('연소득을 넣으면 ③ 소득 기준(1년 이자가 연소득의 40% 이내)도 따져요.');
      if (o.houses === 1 && (metro || o.reg) && o.date >= '2025-09-08') r.src.push('fsc250908');
      if (special) r.notes.push(nw ? '신혼부부(연소득 6천만 원 이하, 혼인 7년 이내) 기준을 적용했어요.' : '청년가구(만 19~34세, 연소득 5천만 원 이하) 기준을 적용했어요.');
      finish(r);
    })();
    /* HF 일반전세자금보증 — 원문 대조 전(확인 필요) */
    (function () {
      var r = { key: 'hf', org: '한국주택금융공사(HF)', product: '일반전세자금보증', parts: [], reasons: [], notes: [], state: '확인 필요', src: ['hfNews', G.src] };
      if (o.houses >= 2) r.reasons.push('2주택 이상은 보증을 받을 수 없어요(확인 필요).');
      var cap = metro ? 70000 : 50000; if (D > cap) r.reasons.push('보증금이 ' + (metro ? '수도권' : '그 밖 지역') + ' 상한 ' + man(cap) + '을 넘어요(확인 필요).');
      r.parts.push({ k: '① 보증금의 80%', v: D * 0.8, f: man(D) + ' × 80%', src: 'hfNews', state: '확인 필요' });
      var p2 = o.houses === 1 ? 20000 : 40000;
      r.parts.push({ k: '② 금액 상한', v: p2, f: o.houses === 1 ? '1주택자 2억 원' : '무주택 4억 원', src: 'hfNews', state: '확인 필요' });
      r.notes.push('소득·신용에 따른 상환능력 심사 기준은 공사 원문 확인 전이라 넣지 않았어요.');
      /* 확정(공식 — hfOfficial·fsc250908): 밖으로 보이는 것 */
      r.okReasons = []; if (o.houses >= 2) r.okReasons.push('부부 합산 1주택 이내만 보증해요.');
      if (D > cap) r.okReasons.push('보증금이 ' + (metro ? '수도권' : '그 밖 지역') + ' 상한 ' + man(cap) + '을 넘어요.');
      var hfYouth = age != null && age <= 34 && o.houses === 0 && inc != null && inc <= 7000;
      r.facts = [{ t: '최대 보증금액 ' + (hfYouth ? '2억 원(청년: 만 34세 이하·무주택·부부 합산 소득 7천만 원 이하)' : '4억 원') + ' — 보증해 주는 금액의 상한이지 대출금 상한이 아니에요.', src: 'hfOfficial' },
        { t: '보증 대상 보증금: 수도권 7억 원·그 밖 지역 5억 원 이하, 부부 합산 1주택 이내', src: 'hfOfficial' }];
      if (o.houses === 1 && (metro || o.reg) && o.date >= '2025-09-08') r.cap = { v: 20000, t: '1주택자가 수도권·규제지역에서 받는 전세대출 한도(2025.9.8~)', src: 'fsc250908' };
      if (o.houses === 1) r.notes.push('1주택이라도 시가 9억 원 넘는 집을 가졌으면 보증이 안 될 수 있어요(확인 필요).');
      finish(r);
    })();
    /* SGI서울보증 — 원문 대조 전(확인 필요) */
    (function () {
      var r = { key: 'sgi', org: 'SGI서울보증', product: '전세자금대출 보증', parts: [], reasons: [], notes: [], state: '확인 필요', src: ['sgiNews', G.src] };
      if (o.houses >= 2) r.reasons.push('2주택 이상은 보증을 받을 수 없어요(확인 필요).');
      r.parts.push({ k: '① 보증금의 80%', v: D * 0.8, f: man(D) + ' × 80%', src: 'sgiNews', state: '확인 필요' });
      var p2 = o.houses === 1 ? 30000 : 50000;
      r.parts.push({ k: '② 금액 상한', v: p2, f: o.houses === 1 ? '1주택자 3억 원' : '최대 5억 원', src: 'sgiNews', state: '확인 필요' });
      r.okReasons = []; r.facts = [];
      if (o.houses === 1 && (metro || o.reg) && o.date >= '2025-09-08') r.cap = { v: 20000, t: '1주택자가 수도권·규제지역에서 받는 전세대출 한도(2025.9.8~ — 예전 3억 기준 아님)', src: 'fsc250908' };
      r.notes.push('신용점수에 따라 한도가 크게 달라지고, 보증료가 다른 곳보다 높은 편이에요. 보증금 상한은 아파트 제한 없음으로 알려져 있어요(확인 필요).');
      finish(r);
    })();
    function finish(r) {
      r.guar = G.v; r.guarWhy = G.why;
      r.ok = !r.reasons.length && D > 0;
      r.limit = r.ok ? Math.min.apply(null, r.parts.map(function (x) { return x.v; })) : null;
      if (r.limit != null) { r.limit = Math.floor(r.limit); r.binding = r.parts.filter(function (x) { return Math.floor(x.v) === r.limit; })[0].k; r.guarAmt = Math.floor(r.limit * G.v); }
      if (!(D > 0)) r.reasons.push('보증금을 넣어 주세요.');
      r.official = OFFICIAL[r.key];
      if (!SHOW[r.key]) {   // 계산 값은 _calc 에만(시험·원문 대조용), 밖으로는 숫자 없이
        r._calc = { ok: r.ok, limit: r.limit, guarAmt: r.guarAmt, parts: r.parts, reasons: r.reasons, notes: r.notes, binding: r.binding };
        r.pending = true; r.ok = null; r.limit = null; r.guarAmt = null; r.binding = ''; r.parts = []; r.notes = []; r.src = [];
        r.reasons = r.okReasons || [];                 // 공식으로 확인된 '안 되는 이유'만
        if (r.reasons.length) r.ok = false;
        else if (r.cap) { r.capOnly = true; r.limit = r.cap.v; r.src = [r.cap.src]; }   // 확정 상한만(실제 대출액은 은행 심사·상세 산식 확인 중)
        r.facts = (r.facts || []); r.src = r.src.concat(r.facts.map(function (f) { return f.src; }));
        r.msg = r.capOnly ? '대출 한도 상한 ' + man(r.limit) + ' — ' + r.cap.t + '. 실제 대출액은 은행 심사로 정해지고 상세 산식은 확인 중이에요' : '공식 기준 확인 중 — ' + OFFICIAL[r.key].ask;
      }
      rows.push(r);
    }
    var best = rows.filter(function (r) { return r.ok && !r.pending; }).sort(function (a, b) { return b.limit - a.limit; })[0] || null;
    var used = {}; rows.forEach(function (r) { (r.src || []).forEach(function (k) { used[k] = 1; }); });
    var srcShown = {}; Object.keys(SRC).forEach(function (k) { if ((!SRC[k].pendingOf || SHOW[SRC[k].pendingOf]) && (used[k] || /^fsc/.test(k) || k === 'hug')) srcShown[k] = SRC[k]; });
    return { asOf: ASOF, input: { deposit: D, region: o.region, reg: !!o.reg, income: inc, houses: o.houses, age: age, newlywed: !!o.newlywed, rate: rate, rateAssumed: !(o.rate > 0), date: o.date }, rows: rows, best: best ? best.key : null, common: common, SRC: srcShown, OFFICIAL: OFFICIAL };
  }
  var API = { compare: compare, guarRatio: guarRatio, SRC: SRC, ASOF: ASOF, man: man, SHOW: SHOW, OFFICIAL: OFFICIAL };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_JGUAR = API;
})(typeof window !== 'undefined' ? window : globalThis);
