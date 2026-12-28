/* 내 비서 v2 — 면적 조건 계약 · 결과 종류 표시 (질문 해결 판정 10회차 '전용 59㎡대'에 모든 면적 거래 · 12/28 ChatGPT HOLD #934)
   · 뜻(무엇을 빼고 무엇을 견줄지)은 AI 가 판단 — 여기서는 부정어·종류 낱말로 조회를 막거나 결과를 빼지 않음. 결과마다 자료 종류(data_kind)를 적어 주고 AI 가 요청과 맞춰 봄(KIND_RULE)
   · 질문 글에서 읽는 것은 '숫자 + 단위 + 경계 말'(59㎡대 · 60㎡ 미만 · 60㎡ 초과 85㎡ 이하 · 59~84㎡)처럼 뜻이 하나뿐인 것만. 그것과 AI 가 도구에 넣은 면적 칸(area·area_min·area_over·area_max·area_under)을 견줌:
       - AI 가 면적 칸을 비웠고 말한 면적이 하나면 그 범위로 채우고 그렇게 했다고 알림(전체 면적을 원한 질문이면 area_free=y 로 다시)
       - 다르면 부르지 않고 맞는 칸을 알려 다시 부르게(표 없음) · 면적을 둘 이상 말했는데 비었으면 하나씩 따로 부르게
   · 면적 범위는 한 가지 모양 { lo, hi, loEx, hiEx }(Ex = 그 끝값 빼기). 도구 거르기·표 이름·[최근 거래 더 보기] 주소·검색 화면이 같은 경계를 씀(trade-list areaQ·areaIn)
   브라우저 window.JDJ_AREQ · node require · 시험 tools/v2-req-match-test.js */
(function (root) {
  'use strict';
  const PY = 400 / 121, EPS = 1e-6;   // EPS: '미만·초과'를 끝 포함 거르기(amin·amax)로 나타낼 때 끝값만 빠지게(공개 면적은 소수 넷째 자리까지)
  const KO = { apt: '아파트', villa: '빌라(연립·다세대)', offi: '오피스텔', house: '단독·다가구', comm: '상가·사무실(구분 호실)', bldg: '건물(통건물)', land: '토지', factory: '공장·창고', presale: '분양권·입주권' };
  /* 면적대 이름 규칙(check-core BAND_EDGES 와 같은 구간 — 엔진 시세 파일·지도·내 집·내 비서 공통): 전용㎡ → [하한, 상한) */
  const EDGES = [0, 45, 55, 65, 80, 90, 105, 125, 150, 1000];
  const BLAB = ['40㎡ 이하', '49㎡대', '59㎡대', '74㎡대', '84㎡대', '99㎡대', '114㎡대', '135㎡대', '150㎡ 이상'];
  function bandOf(m2) { m2 = +m2; if (!(m2 > 0)) return null; for (let i = 1; i < EDGES.length; i++) if (m2 < EDGES[i]) return { lo: EDGES[i - 1], hi: EDGES[i], hiEx: 1, label: '전용 ' + BLAB[i - 1] }; return null; }
  /* 아파트 평형(공급 평) → 전용 면적대(asst-market bandOf 와 같은 어림: 18평 이하 40㎡ · 27평 이하 59㎡ · 37평 이하 84㎡ · 그 위 114㎡) */
  const aptPy = p => p <= 18 ? 40 : p <= 27 ? 59 : p <= 37 ? 84 : 114;
  const PYDAE = { 10: [0, 45], 20: [45, 65], 30: [65, 90], 40: [90, 125], 50: [125, 150] };   // 아파트 'N평대'(공급) → 전용 구간(면적대 묶음)
  const r1 = v => Math.round(v * 10) / 10;
  const near = (a, b) => Math.abs((+a || 0) - (+b || 0)) < 0.02;
  /* 전용면적으로 거르는 종류. 토지는 토지면적(경계 말이 있을 때만) · 단독·통건물·공장은 대지·연면적이 섞여 질문 글로 채우지 않음(AI 가 넣은 칸은 그대로 씀) */
  const AREA_KINDS = { apt: 1, offi: 1, villa: 1, presale: 1, comm: 1 };
  const labelOf = (R, pre) => { const p = pre == null ? '전용 ' : pre, a = R.lo ? `${R.lo}㎡ ${R.loEx ? '초과' : '이상'}` : '', b = R.hi ? `${R.hi}㎡ ${R.hiEx ? '미만' : '이하'}` : '';
    if (R.hiEx && !R.loEx && pre == null) { const i = EDGES.indexOf(R.hi); if (i > 0 && EDGES[i - 1] === (R.lo || 0)) return p + BLAB[i - 1]; }
    return R.lo && R.hi && !R.loEx && !R.hiEx ? `${p}${R.lo}~${R.hi}㎡` : p + [a, b].filter(Boolean).join(' '); };
  const same = (a, b) => near(a.lo, b.lo) && near(a.hi, b.hi) && (!a.lo || !!a.loEx === !!b.loEx) && (!a.hi || !!a.hiEx === !!b.hiEx);

  /** 한 말 → 말한 면적 목록 [{ lo, hi, loEx, hiEx, label, said, sure, nums }] — sure: 경계가 분명함(㎡ + 대·이상·미만·범위). 숫자만('84㎡')이면 sure 0, 평은 전용으로 어림이라 approx 1 */
  function areasOf(s, kind) {
    let x = String(s || '').replace(/3\.3\s*(?:㎡|m2|제곱미터)\s*당|(?:㎡|m2|제곱미터)\s*당|평\s*당|1\s*평\s*\(\s*3\.3\s*㎡\s*\)|\(\s*3\.3\s*㎡\s*\)/g, ' ').replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
    const U = '(㎡|m2|m²|제곱미터|제곱|타입|평)', N = '(\\d{1,6}(?:\\.\\d+)?)', apt = kind === 'apt' || !kind, pre = !kind || AREA_KINDS[kind] ? null : '면적 ', out = [];
    const put = (o, m) => { o.said = m.trim(); o.nums = o.nums || []; if (!out.some(z => same(z, o) && !!z.sure === !!o.sure)) out.push(o); return ' '.repeat(m.length); };
    const LOW = { 이상: 0, 부터: 0, 에서: 0, 초과: 1, 넘는: 1, 넘게: 1, 넘고: 1 }, UP = { 이하: 0, 이내: 0, 까지: 0, 아래: 0, 안쪽: 0, 사이: 0, 미만: 1 };
    const cv = (v, u) => u === '평' ? r1(+v * PY) : +v;
    /* ① 범위: '59~84㎡' · '59㎡대~84㎡대' · '59㎡부터 84㎡까지' · '60㎡ 초과 85㎡ 이하' */
    x = x.replace(new RegExp(`${N}\\s*${U}?\\s*(대)?\\s*(이상|초과|부터|에서|넘는|넘게|넘고)?\\s*(~|∼|〜|-|–|이고|면서|,|\\s)?\\s*(?:전용\\s*)?${N}\\s*${U}\\s*(대)?\\s*(이하|이내|까지|아래|안쪽|사이|미만)?`, 'g'), (m, a, ua, da, lw, sep, b, ub, db, up) => {
      if (!(/[~∼〜–-]/.test(sep || '') || (lw && up)) || !(+a < +b) || (!ua && !/[~∼〜–-]/.test(sep || ''))) return m;
      const u1 = ua || ub, o = { lo: cv(a, u1), hi: cv(b, ub), loEx: lw ? LOW[lw] : 0, hiEx: up ? UP[up] : 0, sure: ub === '평' ? 0 : 1, approx: ub === '평' ? 1 : 0, nums: [+a, +b] };
      if (da && u1 !== '평') o.lo = bandOf(+a).lo; if (db && ub !== '평') { const bb = bandOf(+b); o.hi = bb.hi; o.hiEx = 1; }
      o.label = ub === '평' ? `${a}~${b}평(${o.lo}~${o.hi}㎡)` : labelOf(o, pre); return put(o, m); });
    /* ② 한쪽 경계 */
    x = x.replace(new RegExp(`${N}\\s*${U}\\s*(이상|초과|부터|넘는|넘게|이하|이내|까지|아래|안쪽|미만)`, 'g'), (m, a, u, q) => { const low = q in LOW, v = cv(a, u), o = low ? { lo: v, hi: 0, loEx: LOW[q] } : { lo: 0, hi: v, hiEx: UP[q] };
      return put(Object.assign(o, { sure: u === '평' ? 0 : 1, approx: u === '평' ? 1 : 0, nums: [+a], label: u === '평' ? `${a}평(${v}㎡) ${low ? (LOW[q] ? '초과' : '이상') : (UP[q] ? '미만' : '이하')}` : labelOf(o, pre) }), m); });
    /* ③ 면적대: '59㎡대' · 국평 ('84㎡ 대지'는 면적대가 아님) */
    x = x.replace(new RegExp(`(\\d{2,3})(?:\\.\\d+)?\\s*(?:㎡|m2|m²|제곱미터|제곱|타입)\\s*(?:형\\s*)?대(?!지)`, 'g'), (m, a) => { const b = bandOf(+a); return b ? put(Object.assign(b, { sure: 1, band: 1, nums: [+a] }), m) : m; });
    x = x.replace(/국민\s*평형|국평/g, m => put(Object.assign(bandOf(84), { sure: 1, band: 1, nums: [84] }), m));
    /* ④ 평·숫자만 */
    x = x.replace(/([1-5])0\s*평\s*(?:형)?\s*대(?!지)/g, (m, a) => { const n = +a * 10, o = apt ? { lo: PYDAE[n][0], hi: PYDAE[n][1], hiEx: 1, label: `${n}평대(전용 ${PYDAE[n].join('~')}㎡ 어림)` } : { lo: r1(n * PY), hi: r1((n + 10) * PY), hiEx: 1, label: `${n}평대(${r1(n * PY)}~${r1((n + 10) * PY)}㎡)` }; return put(Object.assign(o, { approx: 1, nums: [n] }), m); });
    x = x.replace(new RegExp(`${N}\\s*(?:㎡|m2|m²|제곱미터|제곱|타입)`, 'g'), (m, a) => { if (+a < 10) return m; const b = bandOf(+a); return b ? put(Object.assign(b, { sure: 0, nums: [+a] }), m) : m; });
    if (!/몇\s*평/.test(x)) x = x.replace(/(\d{1,3})\s*평\s*(?:형)?(?!\s*(?:당|살|정도\s*살|이면|짜리\s*땅))/g, (m, a) => { const p = +a; if (p < 5) return m; const o = apt ? bandOf(aptPy(p)) : { lo: r1(p * PY * 0.9), hi: r1(p * PY * 1.1) };
      return put(Object.assign(o, { label: apt ? `${p}평형(${o.label} 어림)` : `${p}평(${r1(p * PY)}㎡ 안팎)`, approx: 1, nums: [p] }), m); });
    return out;
  }
  const areaOf = (s, kind) => areasOf(s, kind)[0] || null;

  /** 도구 면적 칸 → 범위 | null. area 는 전용 종류면 그 면적대, 그 밖(토지·단독 등)은 ±10% */
  function rangeOf(a, kind) {
    a = a || {}; const P = k => (+a[k] > 0 ? +a[k] : 0), mn = P('area_min'), ov = P('area_over'), mx = P('area_max'), un = P('area_under');
    if (mn || ov || mx || un) { const R = { lo: Math.max(mn, ov), hi: mx && un ? Math.min(mx, un) : mx || un, loEx: ov && ov >= mn ? 1 : 0, hiEx: un && (!mx || un <= mx) ? 1 : 0 }; R.label = labelOf(R, !kind || AREA_KINDS[kind] ? null : '면적 '); return R; }
    const v = P('area'); if (!v) return null;
    return !kind || AREA_KINDS[kind] ? bandOf(v) : { lo: r1(v * 0.9), hi: r1(v * 1.1), loEx: 0, hiEx: 0, label: `면적 ${v}㎡ 안팎(±10%)` };
  }
  /** 범위 → 끝 포함 거르기 값(trade-list filter 의 amin·amax) */
  const bounds = R => R ? { amin: R.lo ? (R.loEx ? R.lo + EPS : R.lo) : 0, amax: R.hi ? (R.hiEx ? R.hi - EPS : R.hi) : 0 } : { amin: 0, amax: 0 };
  /** 범위 → 도구 면적 칸 */
  const argsOf = R => Object.assign({}, R.lo ? { [R.loEx ? 'area_over' : 'area_min']: R.lo } : {}, R.hi ? { [R.hiEx ? 'area_under' : 'area_max']: R.hi } : {});
  const KEYS = ['area', 'area_min', 'area_over', 'area_max', 'area_under'];
  const sayArgs = R => Object.entries(argsOf(R)).map(([k, v]) => `${k} ${v}`).join(' · ');

  /** 부르기 전 면적 대조. t 이번 말 · prev 앞 말들(최신이 앞) · used 이번 턴에 이미 부른 것
      → null | { stop: 결과(부르지 않음) } | { note: AI 에게 알릴 말(부름) } — 채울 때는 args 를 바꿈 */
  function areaCheck(name, args, spec, t, prev, used) {
    if (!args || !spec || !spec.area_under || !spec.area_over) return null;
    const free = args.area_free === 'y'; delete args.area_free;
    const kd = kindOf(name, args), full = typeof kd === 'string' && AREA_KINDS[kd]; if (!full && kd !== 'land') return null;
    if (free) return null;
    const S = areasOf(t, kd).filter(z => full || (z.sure && !z.band)), has = KEYS.some(k => args[k] != null);
    const FREE = "전체 면적이나 다른 면적을 원한 질문이면 area_free='y' 로 다시 부르세요";
    if (!S.length) { if (has) return null;
      const P = (prev || []).slice(0, 6).map(m => areasOf(m, kd).filter(z => z.sure || z.approx)).find(z => z.length);
      return P && full ? { note: `이번 결과는 전체 면적이에요. 앞에서 말한 면적(${P.map(z => z.label).join(' · ')})이 이번 질문에도 이어지면 ${sayArgs(P[0])} 로 다시 부르고 그 결과로 답하세요. 이번 질문이 전체 면적이면 이 결과로 답하세요` } : null; }
    const Q = S.filter(z => z.sure || z.approx), names = S.map(z => z.label).join(' · ');
    const stop = (why, msg) => ({ stop: { ok: false, why, value: { said: names, want: S.map(argsOf), msg } } });
    if (!has) {
      if (Q.length === 1 || (S.length === 1 && Q.length)) { Object.assign(args, argsOf(Q[0])); return { note: `질문의 면적(${Q[0].label})만 조회했어요(${sayArgs(Q[0])}). ${FREE}` }; }
      if (S.length > 1) return stop('area_need', `질문에 면적이 여럿이에요(${names}). 면적마다 따로 부르세요: ${S.map(sayArgs).join(' / ')}. ${FREE}`);
      return { note: `이번 결과는 전체 면적이에요. 질문의 ${S[0].said} 거래만 원한 것이면 ${sayArgs(S[0])}(${S[0].label})로 다시 부르세요` }; }
    /* area 숫자 하나로 넣었는데 질문은 범위·경계면 그 범위로(말한 숫자와 같을 때만) */
    if (args.area != null) { const z = S.find(y => y.nums.indexOf(+args.area) >= 0 && y.sure); if (z) { if (!z.band || name === 'area_trades') { delete args.area; KEYS.forEach(k => { delete args[k]; }); Object.assign(args, argsOf(z)); } return null; } }
    const only = args.area != null && !KEYS.some(k => k !== 'area' && args[k] != null), R = rangeOf(args, kd);
    const fits = (r, z, one) => same(r, z) || (z.approx) || (!z.sure && (!one || same(r, z))) || (one && z.lo && z.hi && +args.area >= z.lo && +args.area < z.hi && name === 'budget_search');
    if (S.some(z => fits(R, z, only))) return null;
    /* 말한 면적을 이번 턴에 이미 조회했으면, 다른 면적은 AI 가 견주려고 더 부른 것 */
    if ((used || []).some(u => u && u.tool === name && u.r && u.r.ok && S.some(z => { const r = rangeOf(u.args, kd); return r && same(r, z); }))) return null;
    return stop('area_mismatch', `질문의 면적은 ${names}인데 넣은 면적은 ${R.label}이에요 — 부르지 않았어요. ${S.map(sayArgs).join(' / ')} 로 다시 부르세요(area_min 이상 · area_over 초과 · area_max 이하 · area_under 미만). ${FREE}`);
  }

  /* 도구 인자 → 자료 종류(배열이면 섞인 자료) */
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
  /* 제외·포함은 AI 가 읽음(요청 자료 한 줄) — 화면은 결과에 자료 종류만 적음 */
  const KIND_RULE = "<부동산 종류> 사용자가 빼 달라고 한 종류는 부르지도 쓰지도 마세요('빼지 말고·제외하지 마'는 함께 보자는 뜻). 결과의 data_kind(자료 종류)가 원한 종류와 다르면 대신 쓰지 말고 맞는 kind 로 다시 부르세요.";   // 요청 자료가 2,400자로 잘려 짧게
  /** 결과 표시: r.meta(종류·면적·지역·기준일 — 화면·시험용) + value.data_kind(AI 에게) */
  function meta(name, args, r) {
    if (!r || typeof r !== 'object') return r; args = args || {};
    const tt = Array.isArray(r.tradeTables) ? r.tradeTables : [], ab = (tt.find(g => g && g.area_band) || {}).area_band || null, kd = kindOf(name, args), R = rangeOf(args, typeof kd === 'string' ? kd : '');
    r.meta = { tool: name, kind: kd, area: ab || (R ? { lo: R.lo || null, hi: R.hi || null, loEx: R.loEx || 0, hiEx: R.hiEx || 0, label: R.label } : null), region: [args.region, args.dong].filter(x => typeof x === 'string' && x).join(' '), asOf: String([].concat(r.asOf || [])[0] || '').slice(0, 80) };
    const ks = [].concat(kd || []).map(k => KO[k]).filter(Boolean); if (r.ok && ks.length && r.value && typeof r.value === 'object' && !Array.isArray(r.value) && !r.value.data_kind) r.value.data_kind = ks.join('·');
    return r;
  }
  const API = { areasOf, areaOf, bandOf, rangeOf, bounds, argsOf, labelOf, areaCheck, kindOf, meta, KO, KIND_RULE, EPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_AREQ = API;
})(typeof window !== 'undefined' ? window : globalThis);
