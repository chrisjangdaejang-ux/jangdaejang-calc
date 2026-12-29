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
      const k = ['tw', args.deal || 'sale', c ? P.indexOf(c) : '', PV.length > 1 ? mo || '' : ''].join('|'), n = (seen.get(k) || 0) + 1; seen.set(k, n); return { py: n % 2 ? 0 : b.py }; }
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
    if (r.ok && r.value && typeof r.value === 'object' && !Array.isArray(r.value) && (name === 'area_trades' || (name === 'budget_search' && R))) r.value.area_applied = R ? R.label : '전체 면적';   // 실제로 적용한 면적
    const ks = [].concat(kd || []).map(k => KO[k]).filter(Boolean); if (r.ok && ks.length && r.value && typeof r.value === 'object' && !Array.isArray(r.value) && !r.value.data_kind) r.value.data_kind = ks.join('·');
    return r;
  }
  const API = { areasOf, areaOf, bandOf, rangeOf, bounds, argsOf, labelOf, areaCheck, pyCheck, pyTwin, areaTables, kindOf, meta, KO, KIND_RULE, EPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_AREQ = API;
})(typeof window !== 'undefined' ? window : globalThis);

;(typeof window!=='undefined'?window:globalThis).JDJ_LEAN=1;
/* 조건 계약(대표 12/30 01:20 — '질문과 문맥 이해는 외부 AI, 집예보는 정확한 데이터·계산. 표현마다 규칙을 더하는 방식 중단')
   화면이 한국어 문장을 읽어 AI 가 정한 조건을 고치는 대신, AI 가 조건마다 '어디서 온 조건인지'를 함께 내고 여기서는 사실만 대조함:
     ① place_src — 이 지역이 이번 말(now)·앞 대화(before)·지금 있는 곳(here)·말한 적 없음(none)
     ② place_said — 그 지역을 말한 사용자 글을 그대로 옮긴 조각 → 정말 사용자 글에 있는지(글자 비교) + 법정동 사전으로 읽은 곳과 region 이 같은지
     ③ 아파트 면적: area_basis — 공급(N평·N평대)인지 전용(㎡)인지 스스로 밝힘. 안 밝히면 조회하지 않음
        ④ 같은 이름이 여러 곳(중구·신사동)이면 하나를 골라 조회하지 않고 물어봄
   맞지 않으면 자료를 주지 않고 무엇이 맞지 않는지 돌려줌 — 몇 번을 불러도 같음(한 번 안내 뒤 통과시키지 않음). 표현별 정규식 없음, 전국 모든 지역·모든 유형·모든 도구에 같은 함수. */
(function (root) {
  'use strict';
  const PLACE = { type: 'string', enum: ['now', 'before', 'here', 'none'], description: '이 지역이 어디서 왔나: now=이번 질문에 적힘 · before=앞 대화에서 사용자가 말함 · here=사용자가 지금 있는 곳 근처를 물음(앞 대화의 지역을 넣지 말 것) · none=사용자가 지역을 말한 적 없음' };
  const SAID = { type: 'string', description: '그 지역·역·단지 이름이 적힌 사용자 말 조각을 글자 그대로(예: "청담동"). here·none 이면 빈 글자' };
  const BASIS = { type: 'string', enum: ['supply', 'exclusive'], description: "아파트 면적 기준 — supply: 'N평·N평대'(공급 평형 — 'N평대'는 pyeong, 'N평·N평형'은 py) · exclusive: '전용 N㎡·N㎡대'(전용면적 칸). 한 질문에 둘 다 있으면 각각 따로 부르기" };
  const ASAID = { type: 'string', description: "이 조회에서 다룰 면적·평형을 말한 사용자 글 그대로(예: '40평대', 이어 묻는 말이면 앞에서 말한 것). 사용자가 면적을 말하지 않았으면 빈 글자" };
  const PYN = { type: 'integer', minimum: 5, maximum: 150, description: "아파트 'N평·N평형'처럼 평수를 하나로 말했을 때 그 N(34평 → 34). 'N평대'는 pyeong" };
  const MSAID = { type: 'string', description: "months 를 넣을 때만: 기간을 말한 사용자 글 그대로(예: '최근 3년'). 사용자가 기간을 말하지 않았으면 months 와 함께 비움" };
  const AREA = ['area', 'area_min', 'area_over', 'area_max', 'area_under'];
  const textOf = a => (typeof a.region === 'string' && a.region ? [a.region, typeof a.dong === 'string' ? a.dong : ''].join(' ') : typeof a.q === 'string' ? a.q : '').trim();
  /* 도구 역할(값을 내는 도구와 순위·분위기 도구를 구분) — 낱말 규칙으로 도구를 바꾸거나 화면이 다른 자료를 덧붙이는 대신, AI 가 고를 때 알 수 있게 한 줄씩 */
  const ROLE = { area_trades: '【역할】 지역의 가격 수준(시세·얼마)을 답하는 기본 도구 — 모든 부동산 종류. 대표값(가운데값)·건수·기간이 여기에만 함께 있음.',
    nonres_rank: '【역할】 어디가 높고 낮은지 비교·순위만. 지역 대표값(시세)은 없음 — 가격 수준을 물으면 area_trades 도 부르세요.',
    market_lookup: '【역할】 지역 전체 시세 요약. 평형·면적을 가려 찾지 못함 — 면적 조건이 있으면 area_trades.',
    market_temp: '【역할】 거래 분위기 지표만. 가격 금액이 없음 — 가격 수준을 물으면 area_trades 도 부르세요.' };
  const hasPlace = p => !!(p && (p.region || p.q));
  const flat = s => String(s || '').replace(/[\s·,."'‘’“”()\[\]]/g, '');
  /* 개인 조건으로 계산하는 도구(이 계약의 대상이 아님 — 기존 확인을 그대로 받음) */
  const PERSONAL = /^(chungyak|loan_payment|loan_limit|jeonse_loan|comm_loan|refi_calc|afford|switch_funds|switch_recommend|calc_card|lease_calc|deal_calc|hug_check|kkang_prob|closing_costs|sell_settle|sell_order|house_count|family_transfer|taxrule_calc|cy_rules|cy_special)$|_tax$/;
  /* 글 속 '수 + 단위'(면적·기간)만 읽음 — 표현이 아니라 숫자와 단위 */
  const areaTok = x => [...String(x || '').matchAll(/(\d+(?:\.\d+)?)\s*(평(?!당|균|가|생|일|택|창|촌|점|내|리|면|동)|㎡|m2|m²|제곱)/gi)].map(m => ({ v: +m[1], u: m[2][0] === '평' ? 'p' : 'm' }));
  const areaSay = x => { const m = /(?:전용\s*)?\d+(?:\.\d+)?\s*(?:평(?:형)?(?:\s*대)?|㎡(?:\s*대)?|m2|m²|제곱(?:미터)?)/i.exec(String(x || '')); return m ? m[0].trim() : ''; };
  const KN = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
  const monthTok = x => { const s = String(x || ''), L = [...s.matchAll(/(\d+|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(년|해|개월|달)(\s*반)?/g)].map(m => { const n = +m[1] || KN[m[1]]; return /년|해/.test(m[2]) ? n * 12 + (m[3] ? 6 : 0) : n; }); if (/반\s*년/.test(s)) L.push(6); return L; };
  /* 글 속 거래 종류·기간(명사와 수+단위만). '전세가율'은 거래 종류가 아님 */
  const dealTok = x => { const s = String(x || ''), L = []; if (/전세가?율/.test(s)) return ['sale', 'rent']; if (/매매/.test(s)) L.push('sale'); if (/(전세|월세|전월세)/.test(s)) L.push('rent'); return L; };
  const periodTok = x => { const s = String(x || ''); return [...s.matchAll(/(\d+|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(년|해|개월|달)(\s*반)?(?!\s*(?:차|된|생|식|전|뒤|후|거주|보유|거치|상환|만기|넘|이상|이하|미만|대출|납부|가입))/g)].filter(m => !/(준공|입주|건축|연식|지은\s*지|결혼|무주택|통장|대출|보유|거주)[^.?!]{0,8}$/.test(s.slice(0, m.index))).map(m => monthTok(m[0])[0]).concat(/반\s*년/.test(s) ? [6] : []).filter(v => v >= 1 && v <= 120); };
  const RENTABLE = { apt: 1, villa: 1, offi: 1, house: 1 }, KIND = { comm: 'shop', bldg: 'building' };
  /** 지금 살아 있는 조건: 사용자가 가장 최근에 말한 면적·거래 종류·기간과 그 말이 이번 턴인지. pending = 비서가 되물었고 이번 말은 그 답(앞 질문이 아직 끝나지 않음) */
  function live(o) { const seq = (o.before || []).concat([o.now]), last = f => { for (let i = seq.length - 1; i >= 0; i--) { const v = f(seq[i]); if (v.length) return { v, text: seq[i], now: i === seq.length - 1, i }; } return null; }, kinds = x => (o.kinds ? o.kinds(x) : []).map(k => KIND[k] || k);
    const A = last(areaTok), D = last(dealTok), M = last(periodTok), kn = kinds(o.now); let ka = ''; if (A) for (let i = A.i; i >= 0 && !ka; i--) ka = kinds(seq[i])[0] || ''; return { area: A, deal: D, months: M, kindNow: kn, areaKind: ka || 'apt' }; }
  const DROP = { type: 'string', description: '앞에서 사용자가 말한 면적·전월세/매매 조건을 이번에는 쓰지 않을 때만: 조건이 바뀌었다고 본 이번 질문의 글자 그대로. 이어 묻는 질문이면 비우고 그 조건을 그대로 조회 칸에 넣기' };
  /** 도구 설명에 칸 더하기(원래 정의는 바꾸지 않음) */
  function extend(defs) {
    return (defs || []).map(d => { const P = d.parameters && d.parameters.properties; if (!P) return d; const add = {};
      if (hasPlace(P)) { add.place_src = PLACE; add.place_said = SAID; }
      if (d.name === 'area_trades') { add.area_basis = BASIS; add.area_said = ASAID; add.py = PYN; add.months_said = MSAID; }
      if (d.name === 'area_trades' || d.name === 'market_lookup') add.cond_drop = DROP;
      if (!Object.keys(add).length && !ROLE[d.name]) return d;
      return Object.assign({}, d, ROLE[d.name] ? { description: ROLE[d.name] + ' ' + String(d.description || '') } : {}, { parameters: Object.assign({}, d.parameters, { properties: Object.assign({}, P, add), required: (d.parameters.required || []).concat(hasPlace(P) ? ['place_src'] : [], d.name === 'area_trades' ? ['area_said'] : []) }) }); });
  }
  /** 부르기 전 대조. o = { now: 이번 말, before: [앞 사용자 말], here: 현재 위치 글자(없으면 ''), place: 글자 → { codes:[…], sido, name } | null(사전으로 읽음) }
      → { args(덧붙인 칸 뺀 것) } | { stop: 결과 } */
  function check(name, args0, o) {
    const a = Object.assign({}, args0 || {}), src = a.place_src, said = String(a.place_said || '').trim(), drop = String(a.cond_drop || '').trim(); let msaid = String(a.months_said || '').trim(), asaid = String(a.area_said || '').trim(), basis = a.area_basis; const notes = []; delete a.cond_drop; delete a.months_said; delete a.place_src; delete a.place_said; delete a.area_basis; delete a.area_said;
    const stop = (why, msg, x) => ({ stop: { ok: false, why, value: Object.assign({ msg }, x || {}) } });
    const rt = textOf(a), P = rt ? o.place(rt) : null; let scope = '';
    const words = [o.now].concat(o.before || []), quoted = (x, L) => !!x && L.some(w => flat(w).indexOf(flat(x)) >= 0), n = o.place(o.now), nOne = n && !n.amb ? n : null, sq = said ? o.place(said) : null;
    const inNow = !!(P && nOne && (nOne.codes || []).length && overlap(P, nOne));   // 이번 질문에 정말 있는 지역이면 근거 칸을 잘못 적었어도 맞는 조회
    const hereSaid = src === 'here' && inNow && quoted(said, [o.now]);   // '지금 노원구인데 근처' — 있는 곳을 말해 줌
    if (src === 'here' && !hereSaid) { if (!o.here) return stop('need_place', "사용자가 지금 있는 곳을 물었는데 집예보는 그 위치를 받지 못했어요. 앞 대화나 관심 지역으로 짐작하지 말고, 지금 어느 동네인지 한 문장으로 자연스럽게 물어보세요");
      const h = o.place(o.here); if (P && h && !overlap(P, h)) return stop('place_conflict', `사용자가 지금 있는 곳은 '${o.here}'이에요 — 그곳으로 다시 부르세요`); }
    else if (rt && (P || a.region)) {   // 지역이 정해진 조회(사전에 없는 이름이어도 근거는 있어야 함)
      let q = nOne;
      /* 조회한 곳이 정말 사용자가 말한 곳이면 근거 칸을 다른 말로 적었어도 맞는 조회: 동 이름이 그 글에 있고, 그 시·군·구를 사용자가 말한 적 있거나 이름이 하나뿐('수성구 범어동' 뒤 '만촌동은?') */
      const gu = b => b && !b.amb && (b.codes || []).some(c => (P.codes || []).indexOf(c) >= 0), named = L => !!P && L.some(w => (P.dong ? flat(w).indexOf(flat(P.dong)) >= 0 && (gu(o.place(w)) || words.some(z => gu(o.place(z)))) : (b => gu(b) && !b.dong)(o.place(w))));
      const nmNow = !inNow && named([o.now]), nmBf = !inNow && !nmNow && src === 'before' && named(o.before || []);
      if (nmNow) q = P;
      else if (!inNow) {
        if (src === 'none') return stop('need_place', '사용자가 말하지 않은 지역으로 조회하려 했어요. 지역이 필요하면 어느 지역인지 물어보고, 필요 없으면 지역 없이 부르세요');
        if (src !== 'now' && src !== 'before') return stop('place_src', "place_src(now·before·here·none)와 place_said(지역을 말한 사용자 글 그대로)를 넣어 다시 부르세요");
        if (!nmBf && !quoted(said, src === 'now' ? [o.now] : o.before || [])) return stop('place_said', `place_said '${said}'이(가) ${src === 'now' ? '이번 질문' : '앞 대화의 사용자 말'}에 없어요 — 사용자가 쓴 글자를 그대로 옮기거나, 말한 적이 없으면 물어보세요`);
        /* 이번 질문에 새 지역이 있으면 그 지역부터. 그 지역을 이미 조회했으면 앞 지역은 견주려고 부른 것 */
        if (src === 'before' && nOne && P && !overlap(P, nOne) && !(o.did || []).some(x => { const d = o.place(x); return d && overlap(d, nOne); })) return stop('place_conflict', `이번 질문에 '${nOne.name}'이(가) 있어요 — 그곳부터 부르세요(앞 지역과 견주는 질문이면 그다음에 앞 지역도 부르세요)`);
        q = nmBf ? P : sq; if (!q && flat(rt).indexOf(flat(said)) < 0) return stop('place_said', `place_said '${said}'은(는) 지역·역·단지 이름이 아니에요 — 지역을 말한 글자를 옮기고, 말한 적이 없으면 물어보세요`); }
      if (q && q.amb) { const ok = P && words.some(w => { const b = o.place(w); return b && !b.amb && overlap(P, b); });   // 같은 이름이 여러 시·도에 있음(중구·신사동): 사용자가 시·도나 구를 말한 적 있어야 함
        if (!ok) return stop('place_many', `'${said}'은(는) 여러 곳에 있어요(${q.amb.slice(0, 5).join(', ')} 등) — 하나를 골라 조회하지 말고 어느 곳인지 짧게 물어보세요`); }
      else {
        if (q && P && q.dong && !P.dong && overlap(P, q) && o.hasDong && !a.near && !(a.dongs && a.dongs.length)) return stop('place_dong', `사용자는 '${q.dong}'까지 말했어요 — dong 을 넣어 다시 부르세요`);
        if (q && P && q.dong && !P.dong && !o.hasDong && a.region) scope = `이 자료는 ${P.name} 전체 값이에요 — '${q.dong}' 값이라고 쓰지 말고, ${q.dong}만의 값은 없다고 밝히세요`;
        if (q && P && !overlap(P, q)) return stop('place_conflict', `사용자가 말한 '${said}'은(는) ${q.name}인데 ${P.name}(으)로 조회하려 했어요 — 사용자가 말한 곳으로 다시 부르세요`, { said, got: rt }); } }
    /* 살아 있는 조건을 조회에 맞춤. 이번 질문에 적혔거나 되물은 답(앞 질문이 끝나지 않음)이면 말한 그대로 칸을 채우거나 바로잡음 — 되돌려 보내지 않음.
       그냥 이어 묻는 말이면: 새 지역·종류가 있으면 AI 의 판단대로 부르되 빠진 조건을 결과에 알리고, 없으면(순수한 이어 묻기) 바뀐 근거를 대게 함 */
    if (name === 'area_trades' || name === 'market_lookup') { AREA.forEach(k => { if (a[k] != null && !Number.isFinite(+a[k])) delete a[k]; });
      const V = live(o), ml = name === 'market_lookup', kindA = ml ? ((o.kinds ? o.kinds(a.q) : []).map(k => KIND[k] || k)[0] || '') : a.kind, must = x => x.now || o.pending, fresh = !!n || V.kindNow.length > 0;
      const rest = flat(drop.split(/\s+/).filter(w => w && !o.place(w)).join('')), dropOk = quoted(drop, [o.now]) && rest.length >= 2 && !o.pending, off = /(말고|전체|상관\s*없|모든|모두|빼고|제외|아니라)/.test(drop) && quoted(drop, [o.now]);
      const cand = V.area && (V.area.now || !(V.kindNow.length && V.kindNow.indexOf(V.areaKind) < 0)) && !(kindA && V.areaKind !== kindA && V.kindNow.indexOf(kindA) >= 0), w = V.area ? V.area.v.map(z => z.v + (z.u === 'p' ? '평' : '㎡')).join('·') : '';
      if (cand && !asaid && !(must(V.area) && V.area.now ? off : dropOk || off)) {
        if (ml && must(V.area)) return stop('area_need', `이 도구는 면적을 가려 찾지 못해요 — 사용자가 말한 면적(${w})은 area_trades 로 조회하세요`);
        if (must(V.area) && V.area.v.length === 1) asaid = areaSay(V.area.text); else if (must(V.area)) return stop('area_need', `사용자가 말한 면적이 여럿이에요(${w}) — 면적마다 area_said 와 면적 칸을 넣어 따로 부르세요`);
        else if (fresh) notes.push(`앞에서 말한 면적(${w}) 조건 없이 전체 면적으로 찾은 값이에요 — 그 조건이 이어지는 질문이면 면적을 넣어 다시 부르고, 아니면 전체 면적 값이라고 밝히세요`);
        else return stop('area_need', `사용자는 앞에서 면적(${w})을 말했어요. 이어지는 질문이면 ${ml ? 'area_trades 로 ' : ''}그 면적을 area_said 와 면적 칸에 넣고, 이번에 조건이 바뀌었으면 cond_drop 에 그렇게 본 이번 질문의 글자를 그대로 적어 다시 부르세요`); }
      if (a.area_free === 'y' && (asaid || (!dropOk && !off))) delete a.area_free;
      const deal = ml ? (dealTok(a.q)[0] || 'sale') : a.deal || 'sale', can = !kindA || RENTABLE[kindA]; if (V.deal && can && V.deal.v.indexOf(deal) < 0 && !(!V.deal.now && dropOk) && !(!V.deal.now && V.kindNow.length && !V.kindNow.some(k => RENTABLE[k]))) { const dk = d => (d === 'rent' ? '전세·월세' : '매매');
        if (must(V.deal)) { if (ml) return stop('deal', `사용자가 말한 거래는 ${dk(V.deal.v[0])}예요 — q 에 그 거래를 쓰거나 area_trades 로 다시 부르세요`); a.deal = V.deal.v[0]; }
        else if (fresh) notes.push(`${dk(deal)} 값이에요(앞에서는 ${dk(V.deal.v[0])}를 물었어요) — 답에 ${dk(deal)}임을 밝히세요`);
        else return stop('deal', `사용자는 앞에서 ${dk(V.deal.v[0])}를 물었어요 — 이어지는 질문이면 그 거래로, 이번에 바뀌었으면 cond_drop 에 이번 질문의 글자를 그대로 적어 다시 부르세요`); }
      const pm = V.months && must(V.months) ? [...new Set(V.months.v)] : []; if (pm.length && ml && !(pm.length === 1 && pm[0] === 3)) return stop('months', `사용자가 말한 기간(${pm.join('·')}개월)을 이 도구는 고르지 못해요 — area_trades 의 months 로 조회하세요`);
      if (pm.length && !ml && (a.months == null || (!quoted(msaid, words) && pm.indexOf(+a.months) < 0))) { if (pm.length === 1) { a.months = pm[0]; msaid = V.months.text; } else return stop('months', `사용자가 말한 기간은 ${pm.join('개월·')}개월이에요 — 기간마다 months 와 months_said 를 넣어 따로 부르세요`); }
      /* 면적 글이 사용자 말과 같고 수가 하나면 칸은 그 글로 다시 적음(단위·칸을 바꿔 적은 것) */
      if (!ml && asaid) { const T1 = areaTok(asaid), okW = words.some(x => areaTok(x).some(y => T1.length === 1 && y.u === T1[0].u && y.v === T1[0].v)), ends = /(이상|이하|초과|미만|부터|까지|넘|~|안쪽)/.test(asaid);
        const nw = areaTok(o.now), same1 = !nw.length || nw.some(y => T1.length && y.u === T1[0].u && y.v === T1[0].v), bigOk = !/평\s*대/.test(asaid) || words.some(x => /평\s*대/.test(x));
        if (T1.length === 1 && okW && same1 && bigOk && !ends) { const z = T1[0], F = AREA.concat(['pyeong', 'py']), cl = () => F.forEach(k => { delete a[k]; });
          if (a.kind === 'apt' && z.u === 'p') { cl(); if (/평\s*대/.test(asaid)) a.pyeong = z.v; else a.py = z.v; basis = 'supply'; }
          else if (z.u === 'm') { const ex = AREA.filter(k => a[k] != null).map(k => +a[k]), lo = a.area_min != null ? +a.area_min : +a.area_over, hi = a.area_max != null ? +a.area_max : +a.area_under; if (a.py != null || a.pyeong != null || !ex.length || !(ex.length === 1 && Math.abs(ex[0] - z.v) <= 1 || ex.length === 2 && lo <= z.v && hi >= z.v && hi - lo <= Math.max(15, lo * 0.2))) { cl(); a.area = z.v; } basis = 'exclusive'; }
          else if (z.u === 'p') { const m = z.v * 3.305785, ex = AREA.filter(k => a[k] != null).map(k => +a[k]); if (!ex.length || !ex.every(v => Math.abs(v - m) <= m * 0.12)) { cl(); a.area = Math.round(m); } } } } }
    if (name === 'market_lookup' && areaTok(a.q).length) return stop('area_need', '이 도구는 면적을 가려 찾지 못해요 — 사용자가 말한 면적은 area_trades 로 조회하세요');
    if (name === 'area_trades' && a.months != null) { const ML = quoted(msaid, words) ? monthTok(msaid) : null; if (!ML) delete a.months; else if (ML.length && ML.indexOf(+a.months) < 0) { if (ML.length === 1) a.months = ML[0]; else return stop('months', `사용자가 말한 기간('${msaid}')과 조회 기간이 달라요 — 말한 기간마다 따로 부르세요`); } }   // 말하지 않은 기간은 정하지 않음 → 자료의 기본 기간(지도와 같은 기준)
    /* 면적: 옮겨 적은 글이 정말 사용자 글인지 → 말한 수·단위와 조회 칸이 같은지(모든 종류) */
    if (name === 'area_trades') { const has = AREA.some(k => a[k] != null) || a.pyeong != null || a.py != null, nowT = areaTok(o.now), sT = areaTok(asaid);
      const uT = words.flatMap(areaTok), okT = sT.length && sT.every(z => uT.some(y => y.u === z.u && y.v === z.v)) && !(/평\s*대/.test(asaid) && !words.some(w => /평\s*대/.test(w)));   // '34평'을 '34평형·34평 안팎'으로 옮겨도 수와 단위가 사용자 말과 같으면 같은 근거
      if (asaid && !quoted(asaid, words) && !okT) return stop('area_said', `area_said '${asaid}'은(는) 사용자가 쓴 글이 아니에요 — 사용자가 쓴 면적 글자를 그대로 옮기고, 면적을 말하지 않았으면 비우세요`);
      if (!asaid && has) return stop('area_said', '면적 칸을 넣었는데 area_said 가 비었어요 — 사용자가 말한 면적 글자를 그대로 옮기고, 말하지 않았으면 면적 칸을 빼세요');
      if (asaid && nowT.length && !quoted(asaid, [o.now]) && !(sT.length && sT.every(z => nowT.some(y => y.u === z.u && y.v === z.v))) && a.area_free !== 'y') return stop('area_said', '이번 질문에 새 면적이 있어요 — 앞에서 말한 면적이 아니라 이번 질문의 면적으로 부르세요');
      const ex = AREA.filter(k => a[k] != null).map(k => +a[k]); if (ex.length && sT.length) { const M = a.kind === 'apt' ? sT.filter(z => z.u === 'm').map(z => z.v) : sT.map(z => (z.u === 'm' ? z.v : z.v * 3.305785)), near = (v, m) => Math.abs(v - m) <= Math.max(1, m * 0.01), lo = a.area_min != null ? +a.area_min : +a.area_over, hi = a.area_max != null ? +a.area_max : +a.area_under;
        const okA = M.length && (ex.every(v => M.some(m => near(v, m))) || (ex.length === 2 && hi - lo <= Math.max(15, lo * 0.2) && M.some(m => m >= lo && m <= hi)));
        if (!okA) return stop('area_basis', `사용자가 말한 면적('${asaid}')과 조회한 면적이 달라요 — 말한 수와 단위 그대로 넣으세요('N평'은 아파트에서 py, 'N평대'는 pyeong, 'N㎡'는 전용면적 칸)`); }
      if ((a.py != null || a.pyeong != null) && sT.length && !sT.some(z => z.u === 'p')) return stop('area_basis', `사용자는 '${asaid}'(㎡)이라고 했어요 — 평형 칸이 아니라 전용면적 칸에 넣으세요`); }
    if (name === 'area_trades' && a.kind === 'apt') { const ar = AREA.some(k => a[k] != null), nums = (asaid.match(/\d+(?:\.\d+)?/g) || []).map(Number), py0 = a.pyeong != null || a.py != null;
      if (asaid && !ar && !py0 && a.area_free !== 'y') return stop('area_need', `사용자가 말한 면적('${asaid}')이 조회에 빠졌어요 — 면적 칸을 넣어 다시 부르세요`);
      if (ar && py0) return stop('area_basis', '공급 평형(pyeong·py)과 전용면적 칸을 한 번에 넣었어요 — 사용자가 말한 기준 하나만, 둘 다 물었으면 따로 두 번 부르세요');
      /* 칸이 스스로 기준을 말하면 area_basis 가 빠져도 같은 뜻으로 봄. AI 가 옮긴 사용자 글과 칸이 어긋날 때만 멈춤 */
      const saidPy = /평/.test(asaid), saidM2 = /(㎡|m2|제곱|전용)/i.test(asaid), B = !ar && !py0 ? '' : basis || (py0 && saidPy && !saidM2 ? 'supply' : ar && saidM2 && !saidPy ? 'exclusive' : '');
      if ((ar || py0) && !B) return stop('area_basis', "면적 조건이 있으면 area_said(사용자 글 그대로)와 area_basis 를 넣으세요 — 'N평대'면 supply + pyeong, 'N평'이면 supply + py, '전용 N㎡'면 exclusive + 면적 칸. 한 질문에 둘 다 있으면 따로 두 번");
      if (B === 'supply' && !py0) return stop('area_basis', '공급 평형 기준이면 pyeong(N평대) 또는 py(N평)를 넣으세요');
      if (B === 'exclusive' && py0) return stop('area_basis', '전용면적 기준이면 pyeong·py 가 아니라 area_min·area_max 등 전용 ㎡ 칸을 넣으세요');
      if (py0 && saidPy && nums.length) { const big = /평\s*대/.test(asaid), N = nums.length === 1 ? nums[0] : [a.py, a.pyeong].map(Number).find(x => nums.indexOf(x) >= 0);   // 말한 수 하나면 그 수가 답(칸을 바꿔 적은 것은 바로 옮겨 적음)
        if (N == null || (nums.length === 1 && [a.py, a.pyeong].filter(x => x != null).map(Number).every(x => x !== N && x !== Math.floor(N / 10) * 10))) return stop('area_basis', `사용자가 말한 평수('${asaid}')와 조회한 평수가 달라요 — 말한 수 그대로 넣으세요`);
        if (nums.length === 1) { delete a.py; delete a.pyeong; if (big) a.pyeong = N; else a.py = N; } } }
    /* 지역 칸을 사전 이름으로: 동만('불당동')·생활권만('동탄')·넓은 시만('화성시' — 사용자는 동탄이라 말함) 온 것을 사용자가 말한 가장 좁은 곳의 '시·도 시·군·구'로. 뜻은 그대로 */
    if (typeof a.region === 'string' && a.region && P) { const one = x => x && !x.amb && (x.codes || []).length === 1, C = P.codes || [], nm = c => (o.guName ? o.guName(c) : '');
      const R = one(P) ? P : C.length > 1 ? [sq].concat(words.slice().reverse().map(x => o.place(x))).find(x => one(x) && C.indexOf(x.codes[0]) >= 0) : null, g = R ? nm(R.codes[0]) : '';
      if (R && g && flat(a.region) !== flat(g)) { const dg = P.dong || (P.amb ? P.dong : ''); a.region = g; if (dg) { if (o.hasDong) { if (!a.dong) a.dong = dg; } else a.region += ' ' + dg; } } }
    if (a.area_free === 'n') delete a.area_free;
    return { args: a, scope: [scope].concat(notes).filter(Boolean).join(' / ') };
  }
  /** 두 곳이 같거나 한쪽이 다른 쪽 안에 있나(시·도 ⊃ 시·군·구). 같은 이름이 여러 곳이면(광주·중구) 그중 하나와 맞으면 됨 */
  const dn = d => String(d || '').replace(/\d+(?=[동가])/g, '').replace(/제(?=\d)/g, '').replace(/[동읍면]$/, '');
  function overlap(p, q) { const A = p.codes || [], B = q.codes || []; if (p.dong && q.dong && dn(p.dong) !== dn(q.dong) && dn(p.dong).indexOf(dn(q.dong)) !== 0 && dn(q.dong).indexOf(dn(p.dong)) !== 0) return false; if (A.length && B.length) return A.some(x => B.some(y => x === y || (x.slice(0, 4) === y.slice(0, 4) && (x[4] === '0' || y[4] === '0')))); if (p.sido && q.sido) return p.sido === q.sido; return true; }
  /* AI 에게 주는 규칙 한 장(표현 예를 늘어놓지 않음) */
  const RULE = '<조건 출처> 지역이 필요한 도구에는 place_src 와 place_said 를 늘 함께 넣으세요. 사용자가 지금 있는 곳을 물으면(여기·근처·내 주변 등 뜻으로 판단) place_src=here — 앞 대화나 관심 지역을 대신 넣지 마세요. 이번 질문에 새 지역이 있으면 앞 지역은 버리세요. 아파트 시세·실거래를 면적과 함께 물으면 area_trades 에 area_basis 를 밝혀 부르고, 결과에 단지별 값이 있으면 대표값과 함께 단지 2~4곳을 짚어 설명하세요. 앞에서 말한 면적·전세/매매·기간은 사용자가 바꾸기 전까지 살아 있어요 — 특히 비서가 되물어 받은 답(동네 이름만 온 답)에는 앞 질문의 조건을 모두 이어서 조회하세요. 도구가 조건이 맞지 않는다고 돌려주면 그 자료 없이 답하지 말고 조건을 고쳐 다시 부르거나 사용자에게 물어보세요.';
  const API = { extend, check, overlap, RULE, PERSONAL, areaTok, monthTok, dealTok, periodTok, live };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; root.JDJ_ACON = API;
})(typeof window !== 'undefined' ? window : globalThis);
