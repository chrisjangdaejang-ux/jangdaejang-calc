/* 내 비서 v2 — 요청 조건 계약(사용자가 말한 부동산 종류·뺀 종류·면적대) — v2 질문 해결 판정(engine #333 '질문 해결' 기준) 10회차 즉시 실패 상위 두 가지:
     A. 사용자가 말한 면적 조건 무시('전용 59㎡대 아파트 최근 6개월'에 모든 면적 거래 표 — 11턴)
     B. 뺀 종류·질문과 다른 종류 자료 노출('단독은 빼줘'에 단독 표 · '건물 전체 거래 제외'에 통건물 표 · 공장 질문에 아파트·상가 시세 · 통건물 후보에 공장·창고 — 25턴)
   낱말 하나를 가로채 답을 바꾸지 않고, 모든 도구에 같은 계약을 둠:
     ① reqOf(사용자 말 — 최신부터) → { types(가장 최근에 말한 종류), excl(뺀 종류 — 다시 말하기 전까지 대화 내내 유지), area(면적대) }
     ② gate(도구, 인자) — 부르기 전: 뺀 종류 자료면 부르지 않고 AI 에 다시 고르게 · 면적을 말했는데 면적 칸이 비었으면 사용자 말 그대로 채움
     ③ meta(도구, 인자, 결과) — 결과마다 종류·면적대·지역·기준일 표시(r.meta)
     ④ keep(결과들, 조건) — 화면에 붙이기 직전: 요청 조건과 맞지 않는 결과(뺀 종류·다른 종류·면적대 없음)는 표·카드 재료에서 뺌
   종류 이름: apt 아파트 · villa 빌라(연립·다세대) · offi 오피스텔 · house 단독·다가구 · comm 상가·사무실(구분) · bldg 건물(통건물) · land 토지 · factory 공장·창고 · presale 분양권
   브라우저 window.JDJ_AREQ · node require · 시험 tools/v2-req-match-test.js */
(function (root) {
  'use strict';
  const PY = 400 / 121;
  const TYPE_W = [
    ['villa', /(빌라|다세대|연립)/g], ['offi', /오피스텔/g], ['house', /(단독\s*주택|단독|다가구|전원\s*주택)/g],
    ['comm', /(구분\s*상가|상가|점포|사무실|호실)/g], ['bldg', /(꼬마\s*빌딩|빌딩|통\s*건물|건물)/g], ['land', /(토지|땅|임야|농지|나대지)/g],
    ['factory', /(공장|창고)/g], ['presale', /(분양권|입주권)/g], ['apt', /아파트/g]];
  const KO = { apt: '아파트', villa: '빌라(연립·다세대)', offi: '오피스텔', house: '단독·다가구', comm: '상가·사무실(구분 호실)', bldg: '건물(통건물)', land: '토지', factory: '공장·창고', presale: '분양권·입주권' };
  const HINT = { apt: "area_trades kind='apt' · region_rank · region_lease kind='apt'", villa: "area_trades kind='villa' · region_lease kind='villa' · nonres_rank kind='villa'", offi: "area_trades kind='offi' · region_lease kind='offi'",
    house: "area_trades kind='house' · nonres_rank kind='house'", comm: "comm_price type='shop' · nonres_rank kind='shop' · area_trades kind='shop'", bldg: "nonres_rank kind='building' · area_trades kind='building' · comm_price type='building'",
    land: "area_trades kind='land' · nonres_rank kind='land'", factory: "area_trades kind='factory' · nonres_rank kind='factory'", presale: "area_trades kind='presale'" };
  /* 뺀다는 말: 종류 낱말 뒤 같은 마디 안(쉼표·마침표 전) 12자 안의 '빼·제외·말고·아니고·아닌' — '공장 … 창고는 빼고'는 공장 유지(같은 종류 낱말이 모두 뺄 때만 뺌) */
  const NEG = /^[^.,?!\n]{0,12}?(빼|제외|말고|말구|아니고|아니라|아닌|뺀)/;
  const ANY_T = new RegExp(TYPE_W.map(([, re]) => re.source).join('|'));
  /** 한 문장 → { pos:Set, neg:Set } */
  function typesOf(s) {
    const x = String(s || ''), pos = new Set(), neg = new Set();
    for (const [k, re] of TYPE_W) { const g = new RegExp(re.source, 'g'); let m, n = 0, nn = 0;
      while ((m = g.exec(x))) { if (k === 'bldg' && /^\s*(용도|대장|면적|연면적|나이|준공)/.test(x.slice(m.index + m[0].length))) continue;   // '건물 용도·건축물대장' 같은 말은 종류가 아님
        if (k === 'comm' && m[0] === '호실' && !/(상가|사무실|구분)/.test(x)) continue;
        n++; const nm = NEG.exec(x.slice(m.index + m[0].length));
        if (nm && !ANY_T.test(nm[0].slice(0, -nm[1].length))) nn++; }   // 사이에 다른 종류 낱말이 있으면 그 낱말을 빼는 말('공장 매매 창고는 빼고' — 공장은 유지)
      if (n && nn === n) neg.add(k); else if (n) pos.add(k); }
    return { pos, neg };
  }
  /* 면적대 이름 규칙(check-core BAND_EDGES 와 같은 구간 — 엔진 시세 파일·지도·내 집·내 비서 공통): 전용㎡ → [하한, 상한) */
  const EDGES = [0, 45, 55, 65, 80, 90, 105, 125, 150, 1000];
  const BLAB = ['40㎡ 이하', '49㎡대', '59㎡대', '74㎡대', '84㎡대', '99㎡대', '114㎡대', '135㎡대', '150㎡ 이상'];
  function bandOf(m2) { m2 = +m2; if (!(m2 > 0)) return null; for (let i = 1; i < EDGES.length; i++) if (m2 < EDGES[i]) return { lo: EDGES[i - 1], hi: EDGES[i], label: '전용 ' + BLAB[i - 1] }; return null; }
  /* 아파트 평형(공급 평) → 전용 면적대(asst-market bandOf 와 같은 어림: 18평 이하 40㎡ · 27평 이하 59㎡ · 37평 이하 84㎡ · 그 위 114㎡) */
  const aptPy = p => p <= 18 ? 40 : p <= 27 ? 59 : p <= 37 ? 84 : 114;
  const PYDAE = { 10: [0, 45], 20: [45, 65], 30: [65, 90], 40: [90, 125], 50: [125, 150] };   // 아파트 'N평대'(공급) → 전용 구간(면적대 묶음)
  const r1 = v => Math.round(v * 10) / 10;
  /** 한 문장 → 면적 조건 { lo, hi(끝 포함 아님), label, said } | null — kind 를 알면 아파트 평형 어림(공급 평 → 전용) */
  function areaOf(s, kind) {
    const x = String(s || '').replace(/3\.3\s*㎡\s*당|㎡\s*당|평\s*당|1\s*평\s*\(\s*3\.3\s*㎡\s*\)|\(\s*3\.3\s*㎡\s*\)/g, ' ');
    if (/(국평|국민\s*평형)/.test(x)) return Object.assign(bandOf(84), { said: '국평(84㎡대)' });
    let m = /(\d{2,3}(?:\.\d+)?)\s*(?:㎡|m2|제곱미터|제곱|타입)\s*(이하|이내|미만|까지|아래|이상|넘는|넘게|초과|부터)/.exec(x);
    if (m) { const v = +m[1], up = /(이상|넘|초과|부터)/.test(m[2]); return up ? { lo: v, hi: 0, label: `전용 ${v}㎡ 이상`, said: m[0] } : { lo: 0, hi: v, incl: 1, label: `전용 ${v}㎡ 이하`, said: m[0] }; }
    m = /(\d{1,3}(?:\.\d+)?)\s*평\s*(이하|이내|미만|까지|아래|이상|넘는|넘게|초과|부터)/.exec(x);
    if (m) { const v = r1(+m[1] * PY), up = /(이상|넘|초과|부터)/.test(m[2]); return up ? { lo: v, hi: 0, label: `${m[1]}평(${v}㎡) 이상`, said: m[0] } : { lo: 0, hi: v, incl: 1, label: `${m[1]}평(${v}㎡) 이하`, said: m[0] }; }
    m = /(\d{2,3})(?:\.\d+)?\s*(?:㎡|m2|제곱미터|제곱|타입)\s*(?:대|형대|짜리|대로)?/.exec(x);
    if (m && +m[1] >= 15) { const b = bandOf(+m[1]); return b && Object.assign(b, { said: m[0].trim() }); }
    m = /([1-5])0\s*평\s*(?:형)?\s*대/.exec(x);
    if (m) { const n = +m[1] * 10; if (kind === 'apt' || !kind) { const [lo, hi] = PYDAE[n]; return { lo, hi, label: `${n}평대(전용 ${lo}~${hi}㎡ 어림)`, said: m[0] }; }
      return { lo: r1(n * PY), hi: r1((n + 10) * PY), label: `${n}평대(${r1(n * PY)}~${r1((n + 10) * PY)}㎡)`, said: m[0] }; }
    m = /(\d{1,3})\s*평\s*(?:형)?(?!\s*(?:당|살|정도\s*살|이면|짜리\s*땅))/.exec(x);
    if (m && +m[1] >= 5 && !/몇\s*평/.test(x)) { const p = +m[1];
      if (kind === 'apt' || !kind) { const b = bandOf(aptPy(p)); return b && Object.assign(b, { label: `${p}평형(${b.label} 어림)`, said: m[0] }); }
      return { lo: r1(p * PY * 0.9), hi: r1(p * PY * 1.1), label: `${p}평(${r1(p * PY)}㎡ 안팎)`, said: m[0] }; }
    return null;
  }
  const AREA_KINDS = { apt: 1, offi: 1, villa: 1, presale: 1, comm: 1 };   // 전용면적으로 거르는 종류(토지·단독·통건물·공장은 대지·연면적이 섞여 이 계약으로 채우지 않음 — AI 가 인자로)
  const split = m => String(m || '').split(/(?<=[.?!。\n])(?!\d)\s*|(?:(?<!\d),|,(?!\d))\s*/).filter(z => z && z.trim());
  /** msgs: 사용자 말(최신이 앞) → 조건 */
  function reqOf(msgs) {
    const L = (msgs || []).map(String).filter(Boolean), last = new Map();   // 종류마다 가장 최근 말(긍정·부정)
    let types = [], area = null, areaStop = false, region = false;
    L.forEach((msg, mi) => { const ss = split(msg).reverse();   // 한 말 안에서도 뒤 문장이 최신
      let msgPos = []; const sTypes = ss.map(typesOf);
      ss.forEach((s, si) => { const T = sTypes[si]; T.neg.forEach(k => { if (!last.has(k)) last.set(k, 'neg'); }); T.pos.forEach(k => { if (!last.has(k)) last.set(k, 'pos'); msgPos.push(k); }); });
      if (!types.length && msgPos.length) types = [...new Set(msgPos)];
      if (!area && !areaStop) { const kd = types[0] || msgPos[0] || '';
        for (const s of ss) { const a = areaOf(s, kd); if (a) { area = Object.assign(a, { kind: kd }); break; } }
        /* 앞 말의 면적은 새 주제(종류·지역을 새로 말함) 전까지만 이어 씀 — 이번 말이 다른 종류·지역이면 앞 면적을 붙이지 않음 */
        if (!area && (msgPos.length || /[가-힣]{1,5}(?:시|군|구|동|읍|면)(?=\s|$|에|의|은|는)/.test(msg))) areaStop = true; } });
    const excl = [...last.entries()].filter(([, v]) => v === 'neg').map(([k]) => k);
    return { types: types.filter(k => excl.indexOf(k) < 0), excl, area: area && (!area.kind || AREA_KINDS[area.kind] || !types.length) ? area : null };
  }
  /* 도구 인자 → 자료 종류(배열이면 그중 하나 — 섞인 자료) */
  const KMAP = { apt: 'apt', villa: 'villa', offi: 'offi', off: 'offi', house: 'house', dandok: 'house', dagagu: 'house', house_rent: 'house', shop: 'comm', comm: 'comm', building: 'bldg', bldg: 'bldg', land: 'land', farmland: 'land', factory: 'factory', presale: 'presale', bunyang: 'presale', ipju: 'presale' };
  function kindOf(name, a) {
    a = a || {}; const k = String(a.kind || '');
    switch (name) {
      case 'area_trades': case 'region_lease': case 'trade_volume': return KMAP[k] || (k === 'rent' || k === 'jeonse' ? 'apt' : '');
      case 'nonres_rank': return k === 'rent' ? 'comm' : k === 'jeonse' ? ['apt', 'villa', 'offi'] : KMAP[k] || '';
      case 'budget_search': return KMAP[k || 'apt'] || '';
      case 'region_rank': case 'price_trend': case 'recent_trades': case 'danji_compare': return 'apt';
      case 'price_check': return k === 'comm' && a.ctype === 'bldg' ? 'bldg' : KMAP[k || 'apt'] || '';
      case 'comm_price': return a.type === 'building' ? 'bldg' : a.type === 'shop' ? 'comm' : ['comm', 'bldg'];
      case 'comm_market': return ['comm', 'bldg'];
      case 'public_stats': return a.topic === 'shop' ? ['comm', 'bldg'] : '';
      case 'acq_tax': return KMAP[k || 'apt'] || '';
      case 'comm_loan': return KMAP[k] || '';
      case 'oneroom_rent': return ['villa', 'offi'];
      default: return '';
    }
  }
  /* 같이 써도 되는 종류(질문 해결 판정과 같은 묶음): 상가 ↔ 통건물(상가·건물 시세는 같은 공개 자료) · 공장 ↔ 공장 부지(토지) · 분양권 ↔ 아파트 */
  const COMPAT = { comm: ['comm', 'bldg'], bldg: ['bldg', 'comm'], factory: ['factory', 'land'], presale: ['presale', 'apt'] };
  const allowed = types => { const o = new Set(); (types || []).forEach(k => (COMPAT[k] || [k]).forEach(z => o.add(z))); return o; };
  const arr = v => Array.isArray(v) ? v : v ? [v] : [];
  /** 결과 종류가 요청과 맞는지 — 뺀 종류는 넓힐 때도 다시 넣지 않음 */
  function kindOk(kk, req) {
    const ks = arr(kk); if (!ks.length || !req) return true;
    if (ks.every(k => req.excl.indexOf(k) >= 0)) return false;
    if (!req.types.length) return true;
    const al = allowed(req.types); req.excl.forEach(k => al.delete(k));
    return ks.some(k => al.has(k));
  }
  /** 부르기 전 계약: 막을 때 { ok:false, why, value:{msg} } · 고칠 때 args 를 바꾸고 null. checkConflict=false 면 다른 종류 대조는 하지 않음(v2 ④가 이미 하는 도구) */
  function gate(name, args, spec, req, checkConflict) {
    if (!req || !args) return null; spec = spec || {};
    const kk = kindOf(name, args), ks = arr(kk);
    if (ks.length && ks.every(k => req.excl.indexOf(k) >= 0)) { const ko = ks.map(k => KO[k] || k).join('·'), want = req.types[0];
      return { ok: false, why: 'excluded_kind', value: { excluded: req.excl.map(k => KO[k] || k), msg: `사용자가 '${ko}'는 빼 달라고 했어요 — 이 자료는 부르지 않았어요. ${want ? `'${KO[want] || want}'로 맞는 도구·kind 를 다시 고르세요(예: ${HINT[want] || ''})` : '사용자가 원한 종류로 다시 고르세요'}. 그 종류 자료가 없으면 없다고 밝히고, 뺀 종류 값을 대신 말하지 마세요` } }; }
    if (checkConflict && ks.length && !kindOk(kk, req)) { const want = req.types[0], ko = ks.map(k => KO[k] || k).join('·');
      return { ok: false, why: 'kind_conflict', value: { said: KO[want] || want, got: ko, msg: `사용자가 말한 부동산 종류는 '${KO[want] || want}'예요 — 이 호출은 '${ko}' 자료라 쓰지 않았어요. 맞는 도구·kind 로 다시 부르세요(예: ${HINT[want] || ''}). 그 종류 자료가 없으면 '${KO[want] || want} 자료는 확인되지 않아요'라고 밝히고 다른 종류 값을 대신 쓰지 마세요` } }; }
    /* 면적: 사용자가 말했고 도구에 면적 범위 칸(area_min·area_max)이 있으면 — AI 가 비웠을 때만 사용자 말 그대로 채움 */
    const A = req.area, kd = typeof kk === 'string' ? kk : '';
    if (A && spec.area_min && spec.area_max && AREA_KINDS[kd] && args.area == null && args.area_min == null && args.area_max == null) {
      if (A.lo) args.area_min = A.lo; if (A.hi) args.area_max = A.incl ? A.hi : Math.max(A.lo || 0, A.hi - 0.01); }
    return null;
  }
  /** 결과 표시(r.meta): 종류·면적대·지역·기준일 */
  function meta(name, args, r) {
    if (!r || typeof r !== 'object') return r; args = args || {};
    const tt = Array.isArray(r.tradeTables) ? r.tradeTables : [], ab = (tt.find(g => g && g.area_band) || {}).area_band || null;
    const asOf = [].concat(r.asOf || [])[0] || '';
    r.meta = { tool: name, kind: kindOf(name, args), area: ab || (args.area_min != null || args.area_max != null ? { lo: args.area_min || null, hi: args.area_max || null } : args.area != null ? { at: +args.area } : null), region: [args.region, args.dong].filter(x => typeof x === 'string' && x).join(' '), asOf: String(asOf).slice(0, 80) };
    return r;
  }
  /** 화면에 붙이기 직전 검사: 요청 조건과 맞는 결과만(맞지 않는 결과는 표·카드 재료에서 뺌 — AI 글은 그대로). 뺀 것은 dropped 로 */
  const AREA_TOOLS = { area_trades: 1, budget_search: 1 };
  function keep(results, req) {
    const out = [], dropped = [];
    (results || []).forEach(x => { if (!x || !x.r || !req) { out.push(x); return; }
      const m = x.r.meta || meta(x.tool, x.args, x.r).meta || {};
      let bad = '';
      if (x.r.ok && !kindOk(m.kind, req)) bad = 'kind';
      else if (x.r.ok && req.area && AREA_TOOLS[x.tool] && AREA_KINDS[typeof m.kind === 'string' ? m.kind : ''] && !m.area) bad = 'area';
      if (bad) dropped.push({ tool: x.tool, why: bad }); else out.push(x); });
    return { results: out, dropped };
  }
  const API = { reqOf, typesOf, areaOf, bandOf, kindOf, kindOk, gate, meta, keep, KO, HINT };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_AREQ = API;
})(typeof window !== 'undefined' ? window : globalThis);
