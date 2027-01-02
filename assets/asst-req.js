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
  const near = (a, b) => Math.abs((+a || 0) - (+b || 0)) < 1e-9;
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
    x = x.replace(/([1-5])0\s*평\s*(?:형)?\s*대(?!지)/g, (m, a, at, all) => { const n = +a * 10, ex = apt && (/전용\s*(?:면적)?\s*(?:기준)?\s*(?:으로|이|은)?\s*$/.test(all.slice(0, at)) || /^\s*(?:아파트\s*)?\(?\s*전용\s*(?:면적)?\s*(?:기준|으로)/.test(all.slice(at + m.length))), o = ex ? { lo: r1(n * PY), hi: r1((n + 10) * PY), hiEx: 1, label: `전용 ${n}평대(전용 ${r1(n * PY)}~${r1((n + 10) * PY)}㎡)` } : apt ? { py: n, lo: PYDAE[n][0], hi: PYDAE[n][1], hiEx: 1, label: `${n}평대(전용 ${PYDAE[n].join('~')}㎡ 어림)` } : { lo: r1(n * PY), hi: r1((n + 10) * PY), hiEx: 1, label: `${n}평대(${r1(n * PY)}~${r1((n + 10) * PY)}㎡)` }; return put(Object.assign(o, { approx: 1, nums: [n] }), m); });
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

  /* 위 끝·아래 끝을 따로 말한 것은 순서와 상관없이 한 범위로('85㎡ 이하이고 60㎡ 초과') — 겹치지 않으면('60㎡ 미만 또는 85㎡ 초과') 그대로 둘 */
  /* 두 끝을 잇는 말이 '이고·이면서·그리고'나 쉼표뿐일 때만 한 범위 — '또는'·'각각'처럼 다른 말로 이어졌으면 따로 본 두 조건(뜻은 AI 가 판단) */
  const AND = (t, a, b) => { const x = String(t), i = x.indexOf(a.said), j = x.indexOf(b.said), p = i < j ? x.slice(i + a.said.length, j) : x.slice(j + b.said.length, i); return i >= 0 && j >= 0 && /^\s*(?:이고|이며|이면서|면서|이자|인데)?\s*(?:그리고|,|·)?\s*(?:전용(?:면적)?\s*)?$/.test(p) && !/(각각|따로)/.test(x); };
  function joinEnds(S, kd, t) { if (S.length !== 2 || S.some(z => z.approx)) return S; const lo = S.find(z => z.lo && !z.hi), hi = S.find(z => z.hi && !z.lo); if (!lo || !hi || lo.lo >= hi.hi || !AND(t, lo, hi)) return S;
    const o = { lo: lo.lo, hi: hi.hi, loEx: lo.loEx, hiEx: hi.hiEx, sure: 1, approx: 0, nums: lo.nums.concat(hi.nums), said: `${lo.said}·${hi.said}` }; o.label = labelOf(o, AREA_KINDS[kd] ? null : '면적 '); return [o]; }
  /* 면적 말 바로 뒤에 빼거나 고치는 말이 붙었는지 — 막는 데 쓰지 않고, 화면이 인자를 채우거나 고치지 '않는' 데만 씀(뜻은 AI 가 판단) */
  const TURNED = (t, S) => S.some(z => { const i = String(t).indexOf(z.said); return i >= 0 && /^[^.?!\n]{0,8}(말고|말구|아니|빼|제외|대신|외에|않)/.test(String(t).slice(i + z.said.length)); });
  /** 부르기 전 면적 대조. t 이번 말 · prev 앞 말들(최신이 앞) · used 이번 턴에 이미 부른 것
      → null | { stop: 결과(부르지 않음) } | { note: AI 에게 알릴 말(부름) }
      질문의 면적 조건이 하나로 분명할 때만 AI 인자를 확인·보정. 부정·정정·복수면 AI 가 넣은 칸 그대로 실행하고 결과에 적용한 면적(area_applied)을 적음 */
  function areaCheck(name, args, spec, t, prev, used) {
    if (!args || !spec || !spec.area_under || !spec.area_over) return null;
    const free = args.area_free === 'y'; delete args.area_free; if (free) return null;
    const kd = kindOf(name, args), full = typeof kd === 'string' && AREA_KINDS[kd], has = KEYS.some(k => args[k] != null), put = z => { KEYS.forEach(k => { delete args[k]; }); Object.assign(args, argsOf(z)); };
    const read = m => joinEnds(areasOf(m, kd).filter(z => full || (z.sure && !z.band) || (z.approx && !z.band)), kd, m);
    const S = read(t), turned = TURNED(t, areasOf(t, kd)), onlyArea = args.area != null && !KEYS.some(k => k !== 'area' && args[k] != null);
    const FREE = "전체 면적이나 다른 면적을 원한 질문이면 area_free='y' 로 다시 부르세요";
    /* 숫자 하나(area)로 넣은 것을 말한 경계로: 조건이 하나이고 그 숫자가 말한 숫자와 같을 때만(이번 말에 면적이 없으면 가장 최근에 말한 것) */
    if (onlyArea) { const src = [t].concat((prev || []).slice(0, 6)).find(m => areasOf(m, kd).length), L = src == null ? [] : read(src), z = L.length === 1 && !TURNED(src, areasOf(src, kd)) ? L[0] : null, v = +args.area;
      if (z && z.sure && z.nums.indexOf(v) >= 0 && (!z.band || name === 'area_trades')) { put(z); return null; }
      if (z && z.approx && !(z.lo && z.hi)) { const e = z.lo || z.hi; if (Math.abs(v - e) <= e * 0.05) { put(Object.assign({}, z, z.lo ? { lo: v } : { hi: v })); return null; } } }
    if (!full && kd !== 'land') return null;
    if (!S.length) { if (has) return null;
      const P = (prev || []).slice(0, 6).map(read).map(L => L.filter(z => z.sure || z.approx)).find(L => L.length);
      return P && full ? { note: `이번 결과는 전체 면적이에요. 앞에서 말한 면적(${P.map(z => z.label).join(' · ')})이 이번 질문에도 이어지면 ${sayArgs(P[0])} 로 다시 부르고 그 결과로 답하세요. 이번 질문이 전체 면적이면 이 결과로 답하세요` } : null; }
    const names = S.map(z => z.label).join(' · '), one = S.length === 1 && !turned ? S[0] : null;
    const stop = (why, msg) => ({ stop: { ok: false, why, value: { said: names, want: S.map(argsOf), msg } } });
    if (!has) {
      if (one && (one.sure || one.approx)) { put(one); return { note: `질문의 면적(${one.label})만 조회했어요(${sayArgs(one)}). ${FREE}` }; }
      if (S.length > 1 && !turned) return stop('area_need', `질문에 면적이 여럿이에요(${names}). 면적마다 따로 부르세요: ${S.map(sayArgs).join(' / ')}. ${FREE}`);
      return { note: `이번 결과는 전체 면적이에요. 질문에서 말한 면적(${names}) 가운데 원한 것이 있으면 그 면적 칸을 넣어 다시 부르세요` }; }
    if (!one || one.approx) return null;
    const R = rangeOf(args, kd);
    if (same(R, one) || (!one.sure && !onlyArea) || (onlyArea && name === 'budget_search' && one.lo && one.hi && +args.area >= one.lo && +args.area < one.hi)) return null;
    /* 말한 면적을 이번 턴에 이미 조회했으면, 다른 면적은 AI 가 견주려고 더 부른 것 */
    if ((used || []).some(u => u && u.tool === name && u.r && u.r.ok && (r => r && same(r, one))(rangeOf(u.args, kd)))) return null;
    return stop('area_mismatch', `질문의 면적은 ${names}인데 넣은 면적은 ${R.label}이에요 — 부르지 않았어요. ${sayArgs(one)} 로 다시 부르세요(area_min 이상 · area_over 초과 · area_max 이하 · area_under 미만). ${FREE}`);
  }
  /** 아파트 실거래(area_trades)의 평형 기준을 사용자 말로 확정 — AI 가 면적 칸만 넣었든 pyeong 만 넣었든 같은 질문이면 같은 거래가 나오게(#976).
      'N평대' = 공급면적 평형(pyeong) · '전용 …'으로 말한 면적 = 전용면적(pyeong 없음). 여러 면적을 견준 질문은 이 호출이 고른 면적 하나에만 맞춤.
      → null(그대로·고쳐서 부름) | { stop } (어느 평형대인지 알 수 없음) */
  function pyCheck(name, args, t, prev, used) {
    if (!args || name !== 'area_trades' || args.kind !== 'apt') { if (args && name === 'area_trades') delete args.pyeong; return null; }
    const cur = areasOf(t, 'apt'), src = cur.length ? t : (prev || []).slice(0, 6).find(m => areasOf(m, 'apt').length), S = cur.length ? cur : src == null ? [] : areasOf(src, 'apt');
    const B = !cur.length && /전용/.test(t) ? [] : S.filter(z => z.py), py = +args.pyeong || 0, R = rangeOf(args, 'apt'), set = z => { KEYS.forEach(k => { delete args[k]; }); Object.assign(args, argsOf(z), { pyeong: z.py }); return null; };
    if (!B.length) { delete args.pyeong; return null; }   // 평형대를 말하지 않았거나 전용면적으로 말함 → 전용면적 그대로
    const hit = z => R && (same(R, z) || (!R.lo === !z.lo && Math.abs((R.lo || 0) - z.py * PY) <= 3 && R.hi && Math.abs(R.hi - (z.py + 10) * PY) <= 3)), z0 = B.find(z => z.py === py), zr = B.find(hit), ex = S.some(z => !z.py && R && same(R, z));
    /* 같은 질문에서 전용면적으로도 따로 말한 면적: 'N평대'와 숫자 범위가 같을 수 있음('40평대와 전용 90㎡ 이상 125㎡ 미만') — pyeong 을 넣어 부른 쪽은 공급, 뺀 쪽은 전용.
       둘 다 빼고 불렀으면 이미 전용으로 조회한 뒤의 두 번째 호출이 공급(양쪽이 같은 결과가 되지 않게 — #976) */
    if (ex) { const zs = B.find(z => same(R, z)), did = zs && !py && (used || []).some(u => u && u.tool === name && u.r && u.r.ok && u.args && !u.args.pyeong && ['deal', 'region', 'dong', 'months'].every(k => String(u.args[k] || '') === String(args[k] || '')) && (q => q && same(q, zs))(rangeOf(u.args, 'apt')));
      if (zs && (zs.py === py || did)) return set(zs); delete args.pyeong; return null; }
    if (zr) return set(zr);
    if (z0 && (!R || S.length > 1)) return set(z0);
    if (!cur.length) { if (z0) return set(z0); delete args.pyeong; return null; }   // 이어 묻는 말: 앞에서 말한 평형대와 맞을 때만
    if (args.area_free === 'y') { delete args.pyeong; return null; }
    if (S.length === 1) { const z = B[0], done = (used || []).some(u => u && u.tool === name && u.r && u.r.ok && u.args && +u.args.pyeong === z.py && ['deal', 'region', 'dong'].every(k => String(u.args[k] || '') === String(args[k] || '')));
      if (TURNED(t, S) || done) { delete args.pyeong; return null; }   // '40평대 말고'의 뜻, 이미 조회한 뒤 견주려고 더 부른 면적은 AI 가 판단
      return set(z); }
    if (args.area != null && R) { const inn = B.filter(z => +args.area >= (z.lo || 0) && +args.area < z.hi); if (inn.length === 1 && !S.some(z => !z.py && z.nums.indexOf(+args.area) >= 0)) return set(inn[0]); }
    delete args.pyeong; if (S.some(z => !z.py && R && z.lo <= R.lo && z.hi >= R.hi) || TURNED(t, S)) return null;
    return { stop: { ok: false, why: 'area_need', value: { said: S.map(z => z.label).join(' · '), want: S.map(z => Object.assign(argsOf(z), z.py ? { pyeong: z.py } : {})), msg: `질문에 면적이 여럿이에요. 면적마다 따로 부르세요: ${S.map(z => sayArgs(z) + (z.py ? ` · pyeong ${z.py}` : '')).join(' / ')}` } } };
  }
  /** 한 질문에 'N평대'(공급)와 숫자가 같은 전용 범위가 함께 있을 때 이 호출이 어느 쪽인지 — 화면이 중복 호출을 버리기 전에, 기다림 없이 정함(#976).
      P 질문에 적힌 곳 [{region, dong}](v2 placesOf) · seen 이번 턴의 기억(Map)
      곳마다 기준을 달리 말했으면('청담동 40평대와 상계동 전용 90~125㎡') 그곳에 붙은 기준으로, 한곳에서 둘을 견주면 첫 호출 전용·다음 공급(기간 칸이 빠졌거나 기본값인 차이는 같은 호출로 봄).
      → null(해당 없음) | { py: N | 0 } | { ask: 말 }(어느 쪽인지 알 수 없음 — 분명해질 때까지 자료를 조회하지 않음) */
  function pyTwin(name, args, t, P, seen) {
    if (!args || name !== 'area_trades' || args.kind !== 'apt') return null;
    const S = areasOf(t, 'apt'), R = rangeOf(args, 'apt'), b = S.find(x => x.py && (R ? same(R, x) : +args.pyeong === x.py)), e = b && S.find(x => !x.py && same(b, x)); if (!b || !e) return null;
    P = P || []; const s = String(t).replace(/(\d),(?=\d{3}(?!\d))/g, '$1'), own = new Map(S.map(z => [z, new Set()])), py = +args.pyeong || 0, last = x => String(x || '').trim().split(/\s+/).pop();
    const inn = (x, p) => (p.dong ? x.indexOf(p.dong) >= 0 : x.replace(/\s/g, '').indexOf(last(p.region)) >= 0), src = `${args.region || ''} ${args.dong || ''}`, cand = P.filter(p => inn(src, p)), c = cand.length === 1 ? cand[0] : P.length === 1 ? P[0] : null;
    /* 곳·기간마다 어느 기준을 말했는지: 그 면적 말 바로 앞(없으면 바로 뒤)에 적힌 것끼리 묶음 — '청담동 40평대' · '40평대는 청담동' · '40평대 최근 3개월과 전용 … 최근 1년' */
    const O = []; S.forEach(z => { for (let i = s.indexOf(z.said); i >= 0; i = s.indexOf(z.said, i + 1)) O.push({ z, i, j: i + z.said.length }); }); O.sort((x, y) => x.i - y.i);
    const link = f => { const lead = O.map((o, k) => f(k ? O[k - 1].j : 0, o.i)), tail = O.map((o, k) => f(o.j, k + 1 < O.length ? O[k + 1].i : s.length)), L = lead[0] && lead[0].length ? lead : tail, m = new Map(S.map(z => [z, new Set()]));
      let pv = []; (L === lead ? O.map((o, k) => k) : O.map((o, k) => k).reverse()).forEach(k => { const w = L[k].length ? L[k] : pv; pv = w; w.forEach(p => m.get(O[k].z).add(p)); }); return m; };   // 적히지 않은 쪽은 앞(뒤) 것을 이어 씀
    const side = (m, x) => { const ib = m.get(b).has(x), ie = m.get(e).has(x); return ib && ie ? 'both' : ib ? 'py' : ie ? 'ex' : null; };
    const KN = { 한: 1, 두: 2, 세: 3, 석: 3, 네: 4, 넉: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열두: 12, 열: 10 }, KY = { 일: 1, 이: 2, 삼: 3, 오: 5, 십: 10 };
    const PR = []; s.replace(/(\d{1,2})\s*년(\s*반)?(?!\s*(?:\d+\s*월|식|차|된|넘))|(\d{1,3})\s*개월|(\d{1,2})\s*달(?!러)|(열두|다섯|여섯|일곱|여덟|아홉|한|두|세|석|네|넉|열)\s*(?:달|개월)|(일|이|삼|오|십)\s*년(?!\s*\d)|반\s*년/g, (w, y, hf, mo, d, kn, ky, i) => { PR.push({ v: y ? +y * 12 + (hf ? 6 : 0) : +(mo || d) || (kn ? KN[kn] : ky ? KY[ky] * 12 : 6), i }); return w; });
    const PV = [...new Set(PR.map(x => x.v))], mo = +args.months || 0;
    let how = P.length > 1 ? (c ? side(link((x, y) => P.filter(p => inn(s.slice(x, y), p))), c) : null) : 'both';
    if (how === 'both' && PV.length > 1) { const m = link((x, y) => [...new Set(PR.filter(p => p.i >= x && p.i < y).map(p => p.v))]), split = PV.some(v => side(m, v) !== 'both'); if (split) how = PV.indexOf(mo) >= 0 ? side(m, mo) : null; }   // 기간마다 기준이 다르면 이 호출의 기간으로 정함
    if (how === 'py') return { py: b.py };
    if (how === 'ex') return { py: 0 };
    if (how === 'both') { if (py === b.py) return { py };
      const k = ['tw', args.deal || 'sale', c ? P.indexOf(c) : '', PV.length > 1 ? mo || '' : ''].join('|'), n = (seen.get(k) || 0) + 1; seen.set(k, n); return { py: n % 2 ? 0 : b.py, undo: () => seen.set(k, seen.get(k) - 1) }; }
    return { ask: `질문에 '${b.said}'(공급 평형)와 '${e.said}'(전용면적)이 함께 있는데 이 호출이 어느 쪽인지 알 수 없어 부르지 않았어요. 지역(region·dong) 하나와 질문의 기간(months)을 적고, ${b.said}면 pyeong ${b.py} 을 넣고 전용면적이면 pyeong 없이 다시 부르세요` };
  }
  /** 이번 턴에 면적만 다르게 나눠 조회한 실거래 표를 모두 — 붙은 표(tables)와 종류·거래·지역·기간이 같고 면적만 다른 성공 조회를 부른 순서대로(각 표에 제 근거 주소). 둘 이상일 때만, 아니면 그대로 */
  function areaTables(results, tables, t) {
    if (!Array.isArray(tables) || !tables.length || TURNED(t, areasOf(t, 'apt')) || joinEnds(areasOf(t, 'apt'), 'apt', t).length < 2) return tables;
    const L = (results || []).filter(x => x && x.tool === 'area_trades' && x.r && x.r.ok && Array.isArray(x.r.tradeTables) && x.r.tradeTables.length), base = L.find(x => x.r.tradeTables.some(g => tables.indexOf(g) >= 0)); if (!base) return tables;
    const key = x => ['kind', 'deal', 'region', 'dong', 'months', 'jimok', 'use'].map(k => String((x.args || {})[k] == null ? '' : x.args[k])).join('|'), by = new Map();
    L.filter(x => key(x) === key(base)).forEach(x => { const R = rangeOf(x.args, 'apt'); if (R) by.set([R.lo, R.loEx, R.hi, R.hiEx, (x.args || {}).pyeong || ''].join('/'), x); });
    if (by.size < 2) return tables;
    const mine = [].concat(...[...by.values()].slice(0, 4).map(x => x.r.tradeTables)); return mine.concat(tables.filter(g => mine.indexOf(g) < 0 && !L.some(x => key(x) === key(base) && x.r.tradeTables.indexOf(g) >= 0)));
  }

  /* 도구 인자 → 자료 종류(배열이면 섞인 자료) */
  const KMAP = { apt: 'apt', villa: 'villa', offi: 'offi', off: 'offi', house: 'house', dandok: 'house', dagagu: 'house', house_rent: 'house', shop: 'comm', comm: 'comm', building: 'bldg', bldg: 'bldg', land: 'land', farmland: 'land', factory: 'factory', presale: 'presale', bunyang: 'presale', ipju: 'presale' };
  /** 도구 호출이 보는 집 종류와 거래 종류 — 순위·시세·이어받기가 모두 이 함수 하나로 읽음(따로 읽어 '빌라 전세 최고'를 아파트로 보던 것).
      type: apt·villa·offi·house·comm·bldg·land·factory·presale, 'home' = 집 네 종류 모두(종류를 말하지 않음), '' = 모름 · trade: sale·jeonse·wolse·rent(전월세 함께)·'' */
  const HOME = { apt: 1, villa: 1, offi: 1, house: 1 };
  function callOf(name, a, spec) { a = a || {}; spec = spec || {}; const k = String(a.kind || ''), d = String(a.deal || ''), l = String(a.lease || '');
    if (name === 'nonres_rank') { if (k === 'jeonse' || k === 'wolse') return { type: spec.house_type ? KMAP[String(a.house_type || '')] || 'home' : 'apt', trade: k, mixed: !spec.house_type }; if (k === 'rent') return { type: 'comm', trade: 'wolse' }; return { type: KMAP[k] || '', trade: k ? 'sale' : '' }; }
    if (/^(region_rank|price_trend|danji_compare|recent_trades)$/.test(name)) return { type: 'apt', trade: name === 'recent_trades' && /^(jeonse|wolse|rent)$/.test(d) ? d : 'sale' };
    const type = name === 'budget_search' || name === 'price_check' || name === 'acq_tax' ? KMAP[k || 'apt'] || '' : KMAP[k] || '';
    return { type, trade: /^(jeonse|wolse)$/.test(l) ? l : /^(jeonse|wolse|rent|sale)$/.test(d) ? d : k === 'house_rent' || name === 'region_lease' ? 'rent' : name === 'area_trades' || name === 'budget_search' || (name === 'trade_volume' && !/^(presale|bunyang|ipju)$/.test(k)) ? 'sale' : '' }; }
  const isLease = c => /^(jeonse|wolse|rent)$/.test(c.trade), SAYS_LEASE = t => /(전세|월세|전월세|임대)/.test(String(t || ''));
  /** 이번 말이 묻는 거래 종류 — 물린 말('월세 말고')과 거래를 묻는 것이 아닌 말('전세가율'·'전세 끼고'·'월세 수익')은 뺌 */
  function tradesOf(t) { const s0 = String(t || '').replace(/전세\s*가율|(?:전세|월세|전월세)\s*(?:를|을)?\s*(?:끼|안고|승계|놓|주고|받)|(?:월세|임대|전세)\s*(?:없는|없이|없고|수익|수입|보증\s*보험|대출|자금|사는|살고|살다|만기)|(?:전세|월세)(?=[^,.?!]{0,14}(?:사는데|살고\s*있|살아요|거주\s*중|사는\s*중))/g, '·'), out = new Set();
    [[/전월세|전\s*[·,]?\s*월세/, ['jeonse', 'wolse']], [/(?<!전)전세|(?<!전)월세|매매|매입|팔린|매물가/, null]].forEach(([re, v]) => { const g = new RegExp(re.source, 'g'); let m, n = 0; while ((m = g.exec(s0)) && n++ < 30) { if (negAt(s0, m.index + m[0].length)) continue; (v || [/전세/.test(m[0]) ? 'jeonse' : /월세/.test(m[0]) ? 'wolse' : 'sale']).forEach(x => out.add(x)); } }); return out; }
  /* ---------- 이번 말의 금액마다 역할과 방향 ---------- 숫자가 있는지가 아니라 무슨 금액인지(매매가·보증금·월세·대출이나 가진 돈)로 도구 칸과 짝지음. 한 곳에서만 읽음 */
  const ROLE = [['sale', /매매가?|매입|집값|매물가/g], ['dep', /보증금|전세금|전세가?(?!\s*(?:율|끼))/g], ['mon', /월세|임대료/g], ['other', /대출|융자|현금|가진\s*돈|자기\s*자본|모은\s*돈|종잣돈|소득|연봉|월급|이자|관리비|빚/g]];
  function amountsOf(t, money) { const s0 = String(t || ''), L = money(s0).map(m => ({ v: +m.v, i: m.i, s: String(m.s || '') })), g = /(월세|보증금)\s*(?:가|는|은|이)?\s*(\d{1,3}(?:,\d{3})+|\d{1,5})(?!\d|\s*(?:억|천|만|평|㎡|년|개월|층))/g; let m;
    while ((m = g.exec(s0))) { const i = m.index + m[0].length - m[2].length; if (!L.some(x => x.i <= i && x.i + x.s.length >= i + m[2].length)) L.push({ v: +m[2].replace(/,/g, ''), i, s: m[2] }); } L.sort((a, b) => a.i - b.i);
    const RNG = /^\s*(?:원)?\s*(?:이상|초과|이하|미만|부터|에서|까지|~|∼|〜|–|-|\s)*(?:,|그리고)?\s*$/, gid = []; L.forEach((x, k) => { const pv = L[k - 1]; gid.push(k && RNG.test(s0.slice(pv.i + pv.s.length, x.i)) && !(/(?:이하|까지|미만)/.test(s0.slice(pv.i + pv.s.length, x.i)) && /,|그리고/.test(s0.slice(pv.i + pv.s.length, x.i))) ? gid[k - 1] : k); });   // 'A 이상 B 이하'처럼 이어진 두 경계는 한 금액의 범위(같은 역할)
    let pr = '?', PAY = false; const out = L.map((x, k) => { const end = x.i + x.s.length, from = k ? L[k - 1].i + L[k - 1].s.length : 0, seg = s0.slice(from, x.i); let role = '?', at = -1, inh = false; ROLE.forEach(([r, re]) => { re.lastIndex = 0; let h; while ((h = re.exec(seg))) if (h.index > at && !negAt(seg + ' ', h.index + h[0].length)) { at = h.index; role = r; } });
      if (role === '?' && k && gid[k] !== k) { role = pr; inh = true; }   // '보증금 500만원 이상 1000만원 이하' — 범위의 두 경계는 같은 금액
      if (role === '?') { const a = s0.slice(end, k + 1 < L.length ? L[k + 1].i : s0.length), h = /^\s*(?:원)?\s*(?:짜리|대|정도|쯤)?\s*(?:이하|이상|미만|초과|까지|이내)?\s*(?:의|인)?\s*(전세|월세|매매|대출)/.exec(a); if (h) role = { 전세: 'dep', 월세: 'mon', 매매: 'sale', 대출: 'other' }[h[1]]; }
      /* 3,000만 원이 넘는 '월세 3억 이하'는 보증금을 말한 것일 수 있음 — 코드가 정하지 않고 AI 가 고른 칸(월세·보증금)을 받음. 달마다 내는 돈이라고 말했으면(범위의 둘째 금액도) 월세뿐 */
      if (k === 0 || role !== pr || !inh) PAY = PAYW.test(seg + ' ' + s0.slice(end, end + 14)); const amb = role === 'mon' && x.v > 3000 && !PAY ? 1 : 0;
      pr = role;
      return { v: x.v, i: x.i, s: x.s, role, amb, pay: PAY, g: gid[k], dir: dirOf(s0, x), neg: negAt(s0, end) }; });
    /* 역할을 뒤에서만 말한 범위('3,001만원 이상 4,000만원 이하 월세') · '월마다'가 묶음 어디에 있어도 → 묶음 전체에 */
    [...new Set(gid)].forEach(q => { const G = out.filter(x => x.g === q); if (G.length < 2) return; const R = [...new Set(G.map(x => x.role).filter(z => z !== '?'))], a = G[0].i, z = G[G.length - 1], pay = G.some(x => x.pay) || PAYW.test(s0.slice(Math.max(0, a - 8), a) + ' ' + s0.slice(z.i + z.s.length, z.i + z.s.length + 14)); if (R.length === 1) G.forEach(x => { x.role = R[0]; x.amb = R[0] === 'mon' && x.v > 3000 && !pay ? 1 : 0; }); });
    out.forEach(x => { delete x.pay; }); return out; }
  const PAYW = /매달|매월|다달이|달마다|월마다|월\s*임대료|월에\s*내|한\s*달/;
  /** 이 도구 호출에서 그 금액이 들어갈 칸 이름들(앞의 것이 대표). 이 거래와 상관없는 금액이면 [] */
  function moneyCols(name, c, x, dir) { if (x.amb) return [...new Set(moneyCols(name, c, Object.assign({}, x, { amb: 0 }), dir).concat(moneyCols(name, c, Object.assign({}, x, { amb: 0, role: 'dep' }), dir)))]; const lo = dir === 'lo', r = x.role !== '?' ? x.role : c.trade === 'wolse' ? (x.v <= 1000 ? 'mon' : 'dep') : isLease(c) ? 'dep' : 'sale', P = lo ? ['price_min'] : ['price_max'];
    if (r === 'other') return []; if (name === 'budget_search') return c.trade === 'wolse' ? (r === 'mon' ? (lo ? [] : ['rent_max']) : r === 'dep' ? (lo ? [] : ['deposit_max', 'max']) : []) : r === (isLease(c) ? 'dep' : 'sale') ? (lo ? ['min'] : isLease(c) ? ['max', 'deposit_max'] : ['max']) : [];
    if (name === 'area_trades') return isLease(c) ? (r === 'dep' ? P : r === 'mon' && c.trade !== 'jeonse' ? [lo ? 'rent_min' : 'rent_max'] : []) : r === 'sale' ? P : [];
    if (name === 'region_rank') return r === 'sale' ? P : []; if (name === 'nonres_rank') return r === { jeonse: 'dep', wolse: 'mon' }[c.trade] || (c.trade === 'sale' && r === 'sale') ? P : []; return []; }
  /** 월세인지 보증금인지 애매한 한 금액(범위)을 월세 칸과 보증금 칸에 함께 넣었는지 — 말하지 않은 제한이 하나 더 생김. 그 금액을 돌려줌 */
  function splitAmt(name, args, t, o) { const c = callOf(name, args, o.spec), A = amountsOf(t, o.money).filter(x => !x.neg), used = (x, role) => ['lo', 'hi'].some(d => moneyCols(name, c, Object.assign({}, x, { amb: 0, role }), d).some(k => +args[k] === x.v));
    return [...new Set(A.filter(x => x.amb).map(x => x.g))].map(q => A.filter(x => x.g === q)).filter(G => G.some(x => used(x, 'mon')) && G.some(x => used(x, 'dep') && !A.some(y => y.g !== x.g && y.v === x.v))).map(G => G.map(x => x.s).join('~'))[0] || ''; }
  /** 말한 금액 경계·순서·전월세 구분을 빠뜨린 것 → { 칸: 값 } (없으면 null) */
  function saidMiss(name, args, t, o) { const c = callOf(name, args, o.spec), set = {}, sp = o.spec || {}; amountsOf(t, o.money).forEach(x => { if (!x.dir || x.neg) return; const L = moneyCols(name, c, x, x.dir).filter(k => sp[k]); if (L.length && L.every(k => args[k] == null || args[k] === '')) set[L[0]] = x.v; }); { const sp1 = splitAmt(name, args, t, o); if (sp1) set.ask_role = `'${sp1}'은(는) 한 금액이라 월세 칸과 보증금 칸 가운데 한쪽에만 — 어느 쪽인지 질문으로 알 수 없으면 사용자에게 되물으세요`; }
    const hi = NAMES.metric.hi.test(t) && !negWord(t, NAMES.metric.hi), lo = NAMES.metric.lo.test(t) && !negWord(t, NAMES.metric.lo), top = /(가장|제일|최고|최저|순위)/.test(t) && !/평당|3\.3/.test(t) && hi !== lo;
    if (top && name === 'area_trades' && sp.order && !args.order) set.order = hi ? 'high' : 'low'; if (top && lo && /^(region_rank|nonres_rank)$/.test(name) && !args.metric) set.metric = 'lo';
    const S = tradesOf(t); if (top && name === 'area_trades' && args.deal === 'rent' && !args.lease && S.size === 1 && !S.has('sale')) set.lease = [...S][0]; return Object.keys(set).length ? set : null; }
  /** 이번 말의 거래 종류와 도구 호출의 거래 종류가 다르면 말한 종류들, 아니면 null */
  const tradeOff = (c, t) => { const S = tradesOf(t); return !S.size || !c.trade || S.has(c.trade) || (c.trade === 'rent' && (S.has('jeonse') || S.has('wolse'))) ? null : [...S]; };
  function kindOf(name, a) {
    a = a || {}; const k = String(a.kind || '');
    switch (name) {
      case 'area_trades': case 'region_lease': case 'trade_volume': return KMAP[k] || (k === 'rent' || k === 'jeonse' ? 'apt' : '');
      case 'nonres_rank': return k === 'rent' ? 'comm' : k === 'jeonse' || k === 'wolse' ? KMAP[String(a.house_type || '')] || ['apt', 'villa', 'offi'] : KMAP[k] || '';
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
    if (r.ok && r.value && typeof r.value === 'object' && !Array.isArray(r.value) && (name === 'area_trades' || (name === 'budget_search' && R))) r.value.area_applied = R ? R.label : '전체 면적';   // 실제로 적용한 면적
    const ks = [].concat(kd || []).map(k => KO[k]).filter(Boolean); if (r.ok && ks.length && r.value && typeof r.value === 'object' && !Array.isArray(r.value) && !r.value.data_kind) r.value.data_kind = ks.join('·');
    return r;
  }
  /* ---------- 조건의 출처(대표 1/2 '제주도에서 가장 비싼 아파트'에 앞에서 말한 84㎡·5억 이하를 코드가 넣어 5억 원짜리를 1위로 답함) ----------
     코드는 도구 조건을 넣지도 지우지도 않음. AI 가 넣은 조건마다 이번 말의 어느 조각에서 나왔는지만 대조하고, 댈 수 없으면 AI 에 돌려 다시 정하게 함.
       ① 이번 말에 그 값이 있음(금액·면적·기간을 숫자로 대조, 그 밖은 그 값을 부르는 이름)
       ② cond_said = 그 조건을 말한 이번 글 조각
       ③ carry_said = 앞 대화의 조건을 이어 달라고 한 이번 글 조각 + 그 값이 앞 대화에 있음. 이번 말이 대상만 말했으면('제주도는?') 그 말 전체가 이어받는 말
     뜻(새 질문인지 이어 묻는지)은 AI 가 정하고, 여기서는 글자가 실제로 있는지와 값이 맞는지만 봄. 이어받은 조건은 답 첫 문장에 밝힘 */
  const CT = /^(region_rank|nonres_rank|budget_search|area_trades|trade_volume|region_lease|recent_trades|price_trend|comm_price|villa_gap)$/, fl = x => String(x == null ? '' : x).replace(/[\s,.·?!~'"‘’“”()]/g, '');
  const PRICE = { price_min: 'lo', price_max: 'hi', min: 'lo', max: 'hi', rent_min: 'lo', rent_max: 'hi', deposit_max: 'hi', ppy_min: 'lo', ppy_max: 'hi', budget: 'hi' }, AREAS = { area: 1, area_min: 1, area_over: 1, area_max: 1, area_under: 1, pyeong: 1, py: 1, py_min: 1, py_max: 1, gfa_max: 1, land_min: 1, land_max: 1 }, PERIODS = { months: 1, period: 1, from: 1, to: 1 };
  /* 그 밖의 조건: 값 → 그 값을 부르는 이름(이번 말에 이 이름이 있으면 이번 말의 조건) */
  const NAMES = { near: { y: /비슷|근접|가까운|안팎|정도|쯤/ }, deal: { rent: /전세|월세|임대|보증금/, jeonse: /전세|보증금/, wolse: /월세|임대/ }, lease: { jeonse: /전세/, wolse: /월세|임대/ }, renew: { new: /신규|새\s*계약/, renew: /갱신|재계약/ }, direct: { only: /직거래/, exclude: /직거래|중개/ }, share: { only: /지분/, exclude: /지분/ }, kkoma: { y: /꼬마|꼬빌/ }, small: { y: /소규모|작은\s*단지|고급/ }, metric: { hi: /비싸|비싼|최고|높/, lo: /(?<!비)싸|(?<!비)싼|저렴|낮|최저|작은/, pp: /평당|3\.3|㎡\s*당/, pplo: /평당|3\.3|㎡\s*당/, vol: /많|거래량|활발/ }, jimok: { 대: /대지|집\s*지|건축|'대'|‘대’|택지/, 전: /밭|전답|'전'|(^|\s)전(\s|은|을|,)/, 답: /논|전답|'답'/, 임야: /임야|산지|(^|\s)산(\s|은|을)/ } }, FREE = { use: 1, zone: 1, dong: 1, dongs: 1, near: 1, floor_min: 1, floor_max: 1, built_min: 1, built_max: 1, hh_min: 1, hh_max: 1 };
  /** 금액 말 바로 뒤의 방향: 이상 'lo' · 이하 'hi' · 없음 '' */
  const dirOf = (t, m) => { const a = String(t).slice(m.i + String(m.s || '').length, m.i + String(m.s || '').length + 8); return /^\s*(?:원)?\s*(?:짜리)?\s*(?:이상|초과|넘|부터|보다\s*비)/.test(a) ? 'lo' : /^\s*(?:원)?\s*(?:짜리)?\s*(?:이하|까지|이내|미만|안쪽|아래|안\s*넘|넘지)/.test(a) ? 'hi' : ''; };
  /** 그 조건을 물린 말인지('5억 이하 말고' · '84㎡는 빼고' · '갱신 아니라'): 값 바로 뒤에 단위·방향 말만 두고 물리는 말이 붙음 */
  const NEG = '(?:말고|대신|아니|빼고|빼\\s|제외|없이|상관\\s*없|무시)', UNIT = '(?:\\s|것|거|곳|순|원|억|만|천|㎡|m2|제곱미터|평형|평|대|형|이하|이상|미만|초과|까지|이내|짜리|안쪽|년|개월|달|간|조건|제한|기준|계약|거래량|실거래|거래|시세|만|은|는|이|가|을|를|도)*';
  const negAt = (t, end) => new RegExp('^' + UNIT + NEG).test(String(t).slice(end, end + 24)), negWord = (t, re) => { const g = new RegExp(re.source, 'g'); let m, n = 0, k = 0; while ((m = g.exec(String(t))) && k++ < 20) { if (!m[0]) { g.lastIndex++; continue; } if (!negAt(t, m.index + m[0].length)) return false; n++; } return n > 0; };
  /* ---------- 이어받기 기준(대표 지시를 받은 총괄 확정 1/2 12시) ----------
     ⓐ 혼자서 뜻이 완전한 새 질문(대상·종류·물음이 모두 있음)은 앞 조건을 하나도 쓰지 않음 ⓑ 덜 갖춰진 말('제주도는?')은 말하지 않은 조건을 금액까지 모두 이어받음
     ⓒ 정정은 고친 칸만 바꿈 ⓓ 풀기('면적 상관없이')는 그 칸만 비움. 완전한지는 AI 가 alone 칸(y·n)으로 답하고, 그 답·이번 말·직전 조회의 칸이 서로 어긋나면 다시 부르게 함(코드가 칸을 채우지 않음) */
  const ASKW = /(매매|전세|월세|거래|시세|얼마|순위|비싼|비싸|싼|최고|최저|목록|계약|가격|추이|많은|많이|알려|보여|찾아|추천|팔린)/, KINDW = /(아파트|빌라|연립|다세대|오피스텔|단독|다가구|주택|상가|점포|사무실|건물|빌딩|토지|땅|공장|창고|분양권|입주권)/;
  const REF = /(같은|그조건|이조건|저조건|위조건|그대로|똑같|동일|아까|방금|앞에서|앞서|앞조건|말한|거기|그중|그거|그걸|말고|아니고|아니라|^아니)/;
  const whole = (t, o) => (o.hasPlace != null ? !!o.hasPlace : (o.places || []).length > 0) && KINDW.test(t) && ASKW.test(t);
  const OFFW = '\\s*(?:은|는|이|가|을|를|도|조건|제한|상한|하한|대)*\\s*(?:상관|무관|관계\\s*없|신경|제한\\s*없|없이|빼고|말고|풀)', FREEW = { p: '예산|금액|가격|값|돈', a: '면적|평수|평형|크기|넓이', t: '기간|날짜' };
  const freed = (t, ty) => (FREEW[ty] && new RegExp(`(?:${FREEW[ty]})${OFFW}`).test(t)) || (ty === 't' && /전체\s*기간/.test(t)) || /조건\s*(?:은|는|을|를)?\s*(?:없이|(?:다|모두|전부)\s*(?:빼|풀|없)|상관)/.test(t);
  /* 직전 조회의 거르는 칸 → 종류별 묶음. 도구마다 다른 칸 이름(min·price_min, months·period)은 같은 것으로 */
  const FOLD = { min: 'price_min', max: 'price_max' }, typeOf = k => (PRICE[k] ? 'p' : AREAS[k] ? 'a' : PERIODS[k] ? 't' : /^(renew|direct|share|jimok|small|kkoma|name|dong)$/.test(k) ? k : ''), moOf = (k, v) => (k === 'months' ? +v : k === 'period' ? (m => (m ? +m[1] : String(v)))(/^m(\d+)$/.exec(String(v))) : `${k}${v}`);
  const filters = a => { const F = {}; Object.keys(a || {}).forEach(k => { const v = a[k], y = typeOf(k); if (y && v != null && v !== '' && !(Array.isArray(v) && !v.length) && !(typeof v === 'number' && !(v > 0))) (F[y] = F[y] || {})[k] = v; }); return F; };
  const rangeA = F => { const lo = Math.max(+F.area_min || 0, +F.area_over || 0), hi = Math.min(+F.area_max || 1e9, +F.area_under || 1e9); return F.area ? [+F.area * 0.88, +F.area * 1.12] : [lo, hi]; };
  /** 이 칸의 값이 직전 조회에 그대로 있었는지 */
  const inLast = (k, v, LF) => { const y = typeOf(k), F = LF[y]; if (!F) return false; if (y === 'p') return Object.keys(F).some(x => (FOLD[x] || x) === (FOLD[k] || k) && Math.abs(+F[x] - +v) < 1); if (y === 't') return Object.keys(F).some(x => moOf(x, F[x]) === moOf(k, v)); if (y !== 'a') return Object.keys(F).some(x => String(F[x]) === String(v));
    if (F[k] != null && Math.abs(+F[k] - +v) < 0.01) return true; if (/^(land|gfa|py)/.test(k) || Object.keys(F).every(x => /^(land|gfa|py)/.test(x))) return false; const [lo, hi] = rangeA(F); return k === 'area' ? +v >= lo - 0.01 && +v <= hi + 0.01 && hi < 1e9 && lo > 0 : /min|over/.test(k) ? Math.abs(lo - +v) < 0.01 : Math.abs(hi - +v) < 0.01; };
  /** 덜 갖춰진 말인데 빠뜨린 직전 조건 → { set, say:[…] } (없으면 null). spec: 이 도구의 칸 */
  function carryMiss(name, args, t, o) { const L = o.last; if (!L || !CT.test(name) || whole(t, o)) return null; const LF = filters(L.args), AF = filters(args), sp = o.spec || {}, set = {}, say = [], T = fl(t), CF = only1(t), own = { p: o.money(t).length > 0, a: areasOf(t, 'apt').length + areasOf(t, 'land').length > 0, t: (o.months || []).length > 0 || !!o.other || /올해|작년|요즘|요새/.test(t) };
    const c0 = callOf(L.tool, L.args, {}), c1 = callOf(name, args, sp), fam = c => (isLease(c) ? (c.trade === 'rent' ? 'rent' : c.trade) : 'sale'), dealSame = fam(c0) === fam(c1) || (fam(c0) !== 'sale' && fam(c1) !== 'sale' && (c0.trade === 'rent' || c1.trade === 'rent')) || !c1.trade;
    Object.keys(LF).forEach(y => { if (AF[y] || own[y] || freed(t, y) || (CF && y !== CF)) return; if (y === 'p' && !dealSame) return; if (/^(dong|name)$/.test(y) && (o.hasPlace || /전체|다른\s*(동|단지|곳)/.test(t) || (y === 'name' && !sp.name))) return; if (NAMES[y] && Object.values(NAMES[y]).some(re => re.test(t))) return;
      const ks = Object.keys(LF[y]), put = {}; ks.forEach(k => { const v = LF[y][k]; let k2 = k; if (!sp[k]) { if (y === 'p') k2 = { min: 'price_min', max: 'price_max', price_min: 'min', price_max: 'max' }[k] || ''; if (y === 't') k2 = k === 'months' && sp.period ? 'period' : k === 'period' && sp.months ? 'months' : ''; if (y === 'a') k2 = sp.area && rangeA(LF.a)[1] < 1e9 && rangeA(LF.a)[0] > 0 ? 'area' : ''; } if (!k2 || !sp[k2]) return; put[k2] = k2 === k ? v : y === 't' ? (k2 === 'period' ? `m${v}` : moOf(k, v)) : y === 'a' ? Math.round((rangeA(LF.a)[0] + rangeA(LF.a)[1]) / 2) : v; }); if (y === 't' && typeof put.months === 'string') return; if (Object.keys(put).length) { Object.assign(set, put); say.push(...Object.entries(put).map(([k, v]) => `${k} ${v}`)); } });
    return say.length ? { set, say } : null; }
  /* '같은 예산으로'처럼 이어받을 칸을 하나로 말한 것 */
  const only1 = t => { const cf = w => new RegExp(`(?<![가-힣])(?:같은|동일한?|그|이|비슷한)\\s*(?:${w})|(?<![가-힣])(?:${w})(?:은|는|도)?\\s*(?:그대로|같|똑같|동일)`).test(String(t)); return cf('예산|금액|가격|값|돈') ? 'p' : cf('면적|평형|평수|크기|넓이') ? 'a' : cf('기간') ? 't' : ''; };
  const negNum = (t, v) => negWord(t, new RegExp('(?<![\\d.])' + String(v).replace('.', '\\.') + '(?![\\d.])'));
  const KL = { price_min: '가격 하한', price_max: '가격 상한', min: '가격 하한', max: '가격 상한', area: '면적', months: '기간', period: '기간', metric: '순서', order: '순서', lease: '전세·월세', rent_max: '월세 상한', rent_min: '월세 하한', deposit_max: '보증금 상한', deal: '거래', dong: '동' };
  /** o = { money: 글 → [{v, i, s}], prev: 앞 말들(사용자·비서, 최신이 앞), strip: 글에서 지역·종류 이름을 뺀 나머지, places: 이번 말의 지역 글자들, won, months: 이번 말의 기간(개월) 배열, tries }
      → { stop } | { kept: [이어받은 조건 말] } — args 의 cond_said·carry_said 는 대조 뒤 뺌(도구 칸이 아님) */
  function condSource(name, args, t, o) { const AL = String(args.alone || ''), cs = fl(args.cond_said), cr = fl(args.carry_said); delete args.cond_said; delete args.carry_said; delete args.alone; if (!CT.test(name)) return { kept: [] };
    const T = fl(t), W = o.won || (v => `${v}만 원`), AM = amountsOf(t, o.money), here = AM.filter(m => !m.neg), call = callOf(name, args, o.spec), prev = (o.prev || []).map(String), rest = x => fl(o.strip ? o.strip(x) : x).replace(/^(은|는|이|가|도|요|에서|에|의|그럼|그러면|그리고|어때|어때요)+|(은|는|이|가|도|요|에서|에|의|어때|어때요|어떤가요)+$/g, ''), only = !rest(t);
    const nS = areasOf(t, 'apt').concat(areasOf(t, 'land')).filter(z => (z.nums || []).length && z.nums.every(n => negNum(t, n)));   /* 물린 면적의 반대쪽('60㎡ 미만 말고' → 60 이상)은 다른 면적을 말하지 않았을 때만. 금액은 반대쪽으로 읽지 않음('5억 이하 말고 전체') */
    const okC = !!cs && T.indexOf(cs) >= 0 && !!rest(cs), full = whole(t, o), LF = o.last ? filters(o.last.args) : null, okR = AL !== 'y' && ((!!cr && T.indexOf(cr) >= 0) || (AL === 'n' && !cr)) && (!full || (REF.test(cr || T) && !/전체|모든|새로/.test(cr || T))), bad = [], dir = [], kept = [], near = (a, b) => Math.abs(a - b) <= Math.max(1, Math.abs(b) * 1e-6), S = areasOf(t, 'apt').concat(areasOf(t, 'land')).filter(z => !((z.nums || []).length && z.nums.every(n => negNum(t, n)))), nums = S.flatMap(z => z.nums || []).concat(S.flatMap(z => [z.lo, z.hi, z.py])).filter(v => v > 0), AW = /대형|중형|소형|국평|국민\s*평형|평형|평수|㎡|제곱|\d\s*평/;
    const pa = prev.flatMap(x => areasOf(x, 'apt').flatMap(z => (z.nums || []).concat([z.lo, z.hi, z.py]))).filter(v => v > 0);
    const say = (k, v) => (k === 'period' && /^m\d+$/.test(String(v)) ? say('months', +String(v).slice(1)) : PRICE[k] ? `${W(+v)} ${PRICE[k] === 'lo' ? '이상' : '이하'}` : k === 'area' ? `전용 ${v}㎡ 안팎` : k === 'pyeong' ? `${v}평대` : /^py/.test(k) ? `${v}평${k === 'py_min' ? ' 이상' : k === 'py_max' ? ' 이하' : ''}` : AREAS[k] ? `${v}㎡ ${{ area_min: '이상', area_over: '초과', area_max: '이하', area_under: '미만', gfa_max: '이하(연면적)', land_min: '이상(대지)', land_max: '이하(대지)' }[k]}` : k === 'months' ? `최근 ${v % 12 ? v + '개월' : v / 12 + '년'}` : k === 'deal' || k === 'lease' ? ({ rent: '전월세', jeonse: '전세', wolse: '월세' }[v] || v) : k === 'renew' ? ({ new: '신규 계약만', renew: '갱신 계약만' }[v] || v) : k === 'metric' ? ({ lo: '낮은 순', pp: '3.3㎡당 순', pplo: '3.3㎡당 낮은 순', vol: '거래 많은 순' }[v] || v) : String(v));
    const CF = only1(t), fOf = k => typeOf(k) || (/^(metric|deal|lease|kind)$/.test(k) ? 'x' : 'z');   /* '같은 예산으로'는 금액만 이어받음(무엇을 묻는지 — 순서·거래 — 는 따로) */
    const carry = (k, v, had) => { if (okR && (LF && fOf(k) !== 'x' ? inLast(k, v, LF) : had) && !freed(t, fOf(k)) && (!CF || fOf(k) === 'x' || CF === fOf(k))) { kept.push(say(k, v)); return true; } return false; };
    /* 거래 목록의 높은 순·낮은 순(order)도 순위의 순서(metric)와 같은 기준으로 */
    if (/^(high|low)$/.test(String(args.order || '')) && !/평당|3\.3/.test(t)) { const mine = args.order === 'low' ? NAMES.metric.lo : NAMES.metric.hi, op = args.order === 'low' ? NAMES.metric.hi : NAMES.metric.lo; if (op.test(t) && !negWord(t, op) && (!mine.test(t) || negWord(t, mine))) bad.push('order'); }
    Object.keys(args).forEach(k => { const v = args[k]; if (v == null || v === '' || (Array.isArray(v) && !v.length)) return;
      if (PRICE[k] && +v > 0) { if ((o.made || []).some(m => near(m, +v))) return;   /* 이번 질문에서 도구가 계산해 준 값(살 수 있는 금액 등) */ const isB = m => /^\s*대(?!출)/.test(String(t).slice(m.i + m.s.length)) && +v >= m.v && +v <= m.v + (m.v >= 1e4 ? 1e4 : 1e3), colsOf = m => (m.dir ? moneyCols(name, call, m, m.dir) : moneyCols(name, call, m, 'hi').concat(moneyCols(name, call, m, 'lo'))), H = here.filter(m => near(m.v, +v) || isB(m)), known = /^(budget_search|area_trades|region_rank|nonres_rank)$/.test(name) && !/^ppy/.test(k);
        if (H.length) { if (!known) { const d = H[0].dir; if (d && d !== PRICE[k]) dir.push([k, v, d]); return; } if (H.some(m => colsOf(m).indexOf(k) >= 0)) return; const op = H.find(m => m.dir && m.dir !== PRICE[k] && moneyCols(name, call, m, PRICE[k]).indexOf(k) >= 0); if (op) { dir.push([k, v, op.dir]); return; } if (H.some(m => m.role === 'other') && !here.some(m => colsOf(m).indexOf(k) >= 0)) return; bad.push(k); return; }
        if (okC && here.some(m => !dirOf(t, m) && +v >= +m.v * 0.7 && +v <= +m.v * 1.3)) return;   /* '5억쯤'을 범위로 */ if (carry(k, v, prev.some(x => o.money(x).some(m => near(+m.v, +v) ? !dirOf(x, m) || dirOf(x, m) === PRICE[k] : (!dirOf(x, m) || /비슷|근처|안팎/.test(cr)) && +v >= +m.v * 0.7 && +v <= +m.v * 1.3)))) return; bad.push(k); }
      else if (AREAS[k] && +v > 0) { const opp = !S.length && !/(전체|모든|상관\s*없)/.test(t) && nS.some(z => (/min|over/.test(k) && !z.lo && z.hi && near(z.hi, +v)) || (/max|under/.test(k) && !z.hi && z.lo && near(z.lo, +v))); if (!opp && nS.some(z => z.nums.some(n => Math.abs(n - +v) <= n * 0.12)) && !S.some(z => z.nums.some(n => Math.abs(n - +v) < 1))) { bad.push(k); return; } if (o.areaBy && S.length && !/^py/.test(k) && AREA_KINDS[kindOf(name, args)]) return;   /* 이번 말의 면적과 맞는지는 areaCheck 한 곳에서 */ if (+o.cand > 0 && Math.abs(+v - o.cand) <= 1) return; if (opp) return; const pos = (v0, re) => { const g = new RegExp('(?<![\\d.])' + String(v0).replace('.', '\\.') + '(?![\\d.])', 'g'), s0 = String(t).replace(/(\d),(?=\d{3})/g, '$1'); let m; while ((m = g.exec(s0))) { if (re.test((/[^\d]{0,9}$/.exec(s0.slice(0, m.index)) || [''])[0])) return true; } return false; };   /* 대지와 연면적의 역할 */
        if ((/^land_/.test(k) && pos(+v, /연면적|건물\s*면적/)) || (/^(area|gfa)/.test(k) && pos(+v, /대지|토지\s*면적/) && !/^(land|factory)$/.test(String(args.kind || '')))) { bad.push(k); return; }
        const BD = S.filter(z => z.sure && !z.band && (z.loEx != null || z.hiEx != null) && !(z.lo && z.hi && (z.nums || []).length === 1)); if (BD.length && BD.length === S.length) { const lowK = /min|over/.test(k), hiK = /max|under/.test(k); if (lowK ? BD.some(z => z.lo > 0 && near(z.lo, +v)) : hiK ? BD.some(z => z.hi > 0 && near(z.hi, +v)) : nums.some(n => near(n, +v))) return; bad.push(k); return; }   /* 이상·이하·범위를 말했으면 그 값과 방향 그대로 */
        if (nums.some(n => near(n, +v)) || S.some(z => (z.nums || []).some(n => Math.abs(n - +v) <= n * 0.12)) || S.some(z => (z.lo || z.hi) && +v >= (z.lo || 0) * 0.99 && (!z.hi || +v <= z.hi * 1.01)) || (!S.length && !negNum(t, Math.round(+v)) && new RegExp('(^|[^\\d.])' + Math.round(+v) + '(?![\\d.]|\\s*(억|천|만|년|개월|층|위|곳))').test(String(t))) || (AW.test(t) && okC && !/\d/.test(cs))) return; if (carry(k, v, pa.some(n => Math.abs(n - +v) <= Math.max(6, n * 0.15)) || prev.some(x => x.indexOf(String(Math.round(+v))) >= 0))) return; bad.push(k); }
      else if (PERIODS[k]) { if (k === 'months' && o.more) return;   /* 말한 기간을 이미 받은 뒤 견주려고 더 부른 것 */ const M = k === 'months' ? (o.months || []) : [], nw = k === 'months' ? new RegExp(`(?<!\\d)${+v}\\s*(?:개월|달)` + (+v % 12 ? '' : `|(?<!\\d)${+v / 12}\\s*년`)) : null; if (nw && M.indexOf(+v) < 0 && negWord(t, nw)) { bad.push(k); return; } if (M.length && !o.other && M.indexOf(+v) < 0 && !(okC && !/\d/.test(cs))) { bad.push(k); return; } if ((o.months || []).length || (/\d/.test(t) && /년|월|개월|달|분기/.test(t)) || /올해|작년|지난\s*(해|달|분기|반기)|이(?:번)?\s*달|상반기|하반기|연간|역대|분기|(몇|수|서너|두세|두서너|너댓)\s*(달|개월|년|해)/.test(t) || okC) return;   /* '최근에 나간'의 '최근'은 몇 달인지 말한 것이 아님 */ if (carry(k, v, prev.some(x => /년|월|개월|달|분기|올해|작년|최근/.test(x)))) return; bad.push(k); }
      else if (NAMES[k] && !(k === 'near' && v !== 'y')) { const re = NAMES[k][v]; if (k === 'metric' && !/평당|3\.3/.test(t)) { const op = v === 'hi' ? NAMES.metric.lo : v === 'lo' ? NAMES.metric.hi : null; if (op && op.test(t) && !negWord(t, op) && (!re.test(t) || negWord(t, re))) { bad.push(k); return; } } if (!re || (re.test(t) && !negWord(t, re)) || (okC && !re.test(t))) return; if (k === 'jimok' && /지목/.test(t) && new RegExp(`(^|[^가-힣])${v}(?=$|[^가-힣]|[과와은이가을를도만인](?![가-힣]))`).test(t)) return; if (k === 'metric' && !prev.some(x => re.test(x))) return;   /* 순서는 거르는 조건이 아님 — 앞 대화에서 끌어온 순서만 대조 */ if (carry(k, v, prev.some(x => re.test(x)))) return; bad.push(k); }
      else if (FREE[k]) { const L = String(v).split(/[,·\s]+/).map(x => x.replace(/(동|읍|면|리|가|역|구|시)$/, '')).filter(x => x.length > 1); if (v === 'y' || !L.length || L.some(x => T.indexOf(fl(x)) >= 0) || okC) return; if (/^(dong|dongs|near)$/.test(k) && !(o.places || []).length) return;   /* 이번 말에 새 지역이 없으면 지역 이어받기는 지역 대조가 봄 */ if (carry(k, v, prev.some(x => L.some(y => fl(x).indexOf(fl(y)) >= 0)))) return; bad.push(k); } });
    const again = '조건을 빼거나 고쳐 같은 도구를 다시 부르세요. 코드가 대신 고치지 않아요';
    if (dir.length) return { kept, stop: { ok: false, why: 'cond_dir', value: { msg: `이번 질문의 ${dir.map(([k, v, d]) => `'${W(+v)} ${d === 'lo' ? '이상' : '이하'}'을 ${k}(${PRICE[k] === 'lo' ? '하한' : '상한'})에 넣었어요`).join(' · ')} — ${again}` } } };
    if (bad.length) return { kept, stop: { ok: false, why: 'cond_src', value: { fields: bad, msg: `${bad.map(k => `${k}(${KL[k] || '조건'}) '${say(k, args[k])}'`).join(' · ')}은(는) 이번 질문에서 나온 곳을 찾지 못했어요. ${full ? `이번 질문에는 대상·종류·물음이 다 있어 혼자서 뜻이 완전해요(alone y)${AL === 'n' || cr ? ' — 이어받았다는 답과 어긋나요' : ''}. 앞 대화의 조건을 모두 빼고 다시 부르세요` : LF ? '이번 질문은 앞을 봐야 뜻이 되는 말이에요(alone n) — 직전 조회에 있던 값 그대로만 이어받고, 이번에 풀거나 바꾼 칸은 빼서 다시 부르세요' : '앞 대화에서 이어받은 것이면 carry_said 에 이번 질문의 글자를, 아니면 빼고 다시 부르세요'}. 이번 질문에 다른 말로 적혀 있으면 cond_said 에 그 글자 그대로${(o.tries || 0) >= 2 ? '. 정할 수 없으면 조회하지 말고 조건을 이어 쓸지 한 문장으로 물어보세요' : ''}` } } };
    return { kept: [...new Set(kept)] }; }
  /** 금액·면적·기간·신규 같은 거르는 조건이 있는 조회인지(동·단지 이름은 아님) */
  const narrowed = a => Object.keys(filters(a)).some(k => k !== 'dong' && k !== 'name');
  /* ---------- 이번 말의 읍·면·동·리 — 한 곳(1/2: '애월읍 하귀1리'가 말없이 제주시 전체로, 덧붙인 조회에서 동이 빠지던 것) ----------
     법정동 사전(bjd.json d)의 그 시·군·구 이름만 봄. 리는 읍·면 바로 뒤에 붙은 것, 또는 리 사전(ri.json)이 있으면 혼자 쓴 것도. 사전에 없는 말은 동으로 읽지 않음.
     → [{ dong:'애월읍 하귀1리', emd:'애월읍', ri:'하귀1리' }] (말한 차례대로, '말고'가 붙은 곳은 뺌) */
  const EJ = '(?=$|[^가-힣\\d]|에|의|은|는|이(?!동)|가(?!\\d)|을|를|도|랑|하고|와|과|쪽|근처|주변|인데|보다|만|아파트|오피스텔|빌라|단독|상가|건물|공장|창고|땅|토지|주택|전세|월세|매매|시세)', NOTP = /^\s*(?:은|는|이|가)?\s*(?:말고|빼고|제외|아니)/, escR = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function emdSaid(t, codes, BJ, RI) { const s = String(t || ''), out = [], other = [], D = (BJ && BJ.d) || {}; if (!s) return out;
    const put = (i, end, x) => { if (NOTP.test(s.slice(end)) || other.some(o => i < o[1] && end > o[0])) return; const c = out.find(y => y.i <= i && y.end >= end); if (!c) { for (let k = out.length - 1; k >= 0; k--) if (out[k].i >= i && out[k].end <= end) out.splice(k, 1); out.push(Object.assign({ i, end }, x)); } };
    /* 공식 이름 읽기(place-read.js — 지역 읽는 순서 한 곳, #1069)가 있으면 먼저: 다른 시·군·구 이름이 쓴 글자는 이 시·군·구의 동으로 다시 읽지 않음. 시·군·구를 바로 앞에 말하지 않은 동('광진구에서 화양동')은 아래 사전으로 */
    const PR = root.JDJ_PLACE, H = PR && PR.official ? PR.official(s, { bjd: BJ }) : []; H.forEach(h => { if (!h.emd) return; const c = h.codes.filter(x => (codes || []).indexOf(x) >= 0); if (!c.length) return other.push([h.a, h.b]); c.forEach(x => put(h.a, h.b, { dong: h.ri ? `${h.emd} ${h.ri}` : h.emd, emd: h.emd, ri: h.ri || '', code: x })); });
    (codes || []).forEach(c => { const N = new Set(); (D[c] || []).forEach(n => { N.add(n); const b = n.replace(/\d+가$/, ''); if (b !== n && /(동|로)$/.test(b) && b.length > 1) N.add(b); });
      N.forEach(n => { if (n.length < 2 || s.indexOf(n) < 0) return; const em = /(읍|면)$/.test(n), g = new RegExp('(^|[^가-힣\\d])(' + escR(n) + ')' + (em ? '(?:\\s*([가-힣]{1,6}\\d{0,2}리)' + EJ + '|' + EJ + ')' : EJ), 'g'); let m;
        while ((m = g.exec(s))) { const i = m.index + m[1].length, end = m.index + m[0].length, ri = m[3] || ''; put(i, end, { dong: ri ? `${n} ${ri}` : n, emd: n, ri, code: c }); if (g.lastIndex === m.index) g.lastIndex++; } });
      const L = s.indexOf('리') >= 0 && RI && RI.g && RI.g[c]; if (L) { const g = new RegExp('(^|[^가-힣\\d])([가-힣]{1,6}\\d{0,2}리)' + EJ, 'g'); let m; while ((m = g.exec(s))) { const k = m[2].slice(0, -1), es = Object.keys(L).filter(e => L[e].split(' ').some(r => r === k || r.replace(/\d+$/, '') === k)); if (es.length) put(m.index + m[1].length, m.index + m[0].length, { dong: es.length === 1 ? `${es[0]} ${m[2]}` : m[2], emd: es.length === 1 ? es[0] : '', ri: m[2], code: c }); if (g.lastIndex === m.index) g.lastIndex++; } } });
    const one = x => { const M = RI && RI.g && RI.g[x.code], k = x.ri.replace(/리$/, ''); return !!M && Object.keys(M).filter(e => M[e].split(' ').some(r => r === k || (!/\d$/.test(k) && r.replace(/\d+$/, '') === k))).length === 1; };
    return out.sort((a, b) => a.i - b.i).map(x => Object.assign({ dong: x.dong, emd: x.emd, ri: x.ri, code: x.code }, x.ri ? { one: one(x) } : {})); }
  /** 부른 칸(region·dong)이 그 곳까지 좁혔는지 */
  const emdIn = (x, a) => { const W = z => String(z == null ? '' : z).split(/[\s,·/|()]+/).filter(Boolean), bE = n => n.replace(/\d+가$/, ''), EM = /(읍|면)$/, sameRi = y => { const z = /리$/.test(y) ? y : y + '리'; return z === x.ri || (!/\d리$/.test(x.ri) && z.replace(/\d+리$/, '리') === x.ri); };   /* '하귀리' = 하귀1리·하귀2리, 거꾸로는 아님 */
    const list = [].concat(a && a.dongs ? (typeof a.dongs === 'string' ? a.dongs : Array.from(a.dongs)) : [], String((a && a.dong) || '').split(',')).map(W).filter(L => L.length), gw = W(a && a.region), P = list.length ? list : [[]];
    return P.some(L => { const T = gw.concat(L), em = T.filter(w => EM.test(w) && w.length > 1);   /* 지역 칸과 동 칸을 이어 한 곳으로 봄 */
      if (x.ri) { if (!T.some(w => (L.indexOf(w) >= 0 && !EM.test(w) || /리$/.test(w)) && sameRi(w)) && !T.some(w => x.emd && w.indexOf(x.emd) === 0 && w !== x.emd && sameRi(w.slice(x.emd.length)))) return false; const glued = T.some(w => x.emd && w.indexOf(x.emd) === 0 && w !== x.emd); return em.length ? em.indexOf(x.emd) >= 0 : glued || !!x.one; }   // 읍·면을 적지 않았으면 그 시·군·구에 그 리가 한 곳뿐일 때만
      return T.some(w => w === x.emd || (w + '동' === x.emd && L.indexOf(w) >= 0) || (!/\d가$/.test(x.emd) && bE(w) === x.emd)); }); };   // '성수동'을 물으면 '성수동1가'도 그 안. '성수동1가'를 물었는데 '성수동'은 넓음
  const API = { emdSaid, emdIn, condSource, carryMiss, narrowed, callOf, tradesOf, tradeOff, amountsOf, saidMiss, splitAmt, isLease, SAYS_LEASE, HOME, dirOf, negAt, areasOf, areaOf, bandOf, rangeOf, bounds, argsOf, labelOf, areaCheck, pyCheck, pyTwin, areaTables, kindOf, meta, KO, KIND_RULE, EPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_AREQ = API;
})(typeof window !== 'undefined' ? window : globalThis);
