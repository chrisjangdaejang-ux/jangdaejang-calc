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
    if (r.ok && r.value && typeof r.value === 'object' && !Array.isArray(r.value) && (name === 'area_trades' || (name === 'budget_search' && R))) r.value.area_applied = R ? R.label : ab && ab.label ? ab.label : '전체 면적';   // 실제로 적용한 면적
    const ks = [].concat(kd || []).map(k => KO[k]).filter(Boolean); if (r.ok && ks.length && r.value && typeof r.value === 'object' && !Array.isArray(r.value) && !r.value.data_kind) r.value.data_kind = ks.join('·');
    return r;
  }
  const API = { areasOf, areaOf, bandOf, rangeOf, bounds, argsOf, labelOf, areaCheck, pyCheck, pyTwin, areaTables, kindOf, meta, KO, KIND_RULE, EPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_AREQ = API;
})(typeof window !== 'undefined' ? window : globalThis);

;(typeof window!=='undefined'?window:globalThis).JDJ_LEAN=1;
/* 조건 계약(대표 12/30 01:20 — '질문과 문맥 이해는 외부 AI, 집예보는 정확한 데이터·계산')
   무엇을 물었는지·어느 도구로 답할지는 AI 가 정함. 여기서는 조회 직전에 '사용자가 말한 조건'과 '조회 칸'이 같은지만 맞춤:
     · 사용자 말에서 수+단위(면적·기간)·거래 종류·지역 이름을 읽어 지금 유효한 조건표를 만듦(state) — 조건마다 가장 최근 말이 이김
     · 이어 묻는 말이면 말하지 않은 조건은 그대로 이어지고, 말한 조건만 바뀜. 지역과 종류를 모두 새로 말한 질문은 새 질문(앞 조건을 놓음). 되물은 답이면 언제나 앞 질문에 이어짐
     · AI 가 칸을 비우거나 다른 값을 넣어도 조건표대로 조회(근거를 적어 내게 하지 않음 — 빠뜨리거나 옛말을 적으면 틈이 생겼음, #982)
     · 지역은 바꿔 넣지 않음: 말한 곳과 다르거나 여러 곳이면 조회하지 않고 돌려주거나 묻게 함
   표현별 규칙이 아니라 조건 네 가지에 같은 함수 — 전국 모든 지역·모든 유형에 같음. 면적 읽기는 화면 검색과 같은 asst-req areasOf */
(function (root) {
  'use strict';
  const PLACE = { type: 'string', enum: ['now', 'before', 'here', 'none'], description: '이 지역이 어디서 왔나: now=이번 질문에 적힘 · before=앞 대화에서 사용자가 말함 · here=사용자가 지금 있는 곳 근처를 물음(앞 대화의 지역을 넣지 말 것) · none=사용자가 지역을 말한 적 없음' };
  const SAID = { type: 'string', description: '그 지역·역·단지 이름이 적힌 사용자 말 조각을 글자 그대로(예: "청담동"). here·none 이면 빈 글자' };
  const PYN = { type: 'integer', minimum: 5, maximum: 150, description: "아파트 'N평·N평형'처럼 평수를 하나로 말했을 때 그 N(34평 → 34). 'N평대'는 pyeong" };
  const AREA = ['area', 'area_min', 'area_over', 'area_max', 'area_under'];
  const textOf = a => (typeof a.region === 'string' && a.region ? [a.region, typeof a.dong === 'string' ? a.dong : ''].join(' ') : typeof a.q === 'string' ? a.q : '').trim();
  /* 도구 역할(값을 내는 도구와 순위·분위기 도구를 구분) — 낱말 규칙으로 도구를 바꾸거나 화면이 다른 자료를 덧붙이는 대신, AI 가 고를 때 알 수 있게 한 줄씩 */
  const ROLE = { area_trades: '【역할】 지역의 가격 수준(시세·얼마)을 답하는 기본 도구 — 모든 부동산 종류. 대표값(가운데값)·건수·기간이 여기에만 함께 있음.',
    nonres_rank: '【역할】 어디가 높고 낮은지 비교·순위만. 지역 대표값(시세)은 없음 — 가격 수준을 물으면 area_trades 도 부르세요.',
    market_lookup: '【역할】 지역 전체 시세 요약. 평형·면적을 가려 찾지 못함 — 면적 조건이 있으면 area_trades.',
    market_temp: '【역할】 거래 분위기 지표만. 가격 금액이 없음 — 가격 수준을 물으면 area_trades 도 부르세요.' };
  const hasPlace = p => !!(p && (p.region || p.q));
  const flat = s => String(s || '').replace(/[\s·,."'‘’“”()\[\]]/g, '');
  /* 이번 말이 가리키는 곳(#982). 말 전체가 아니라 '곳을 가리키는 말' 하나하나를 읽고, 달라는 곳인지 빼라는 곳인지도 그 말 바로 뒤에서만 봄
     — '전세는 필요 없고 처음 말한 동네'의 '필요 없고'는 전세의 것. '다시·비교·각각·이전'만으로는 곳을 가리키지 않음.
     G = 대화에 나온 곳(최근 것부터). → { ok: Set(달라는 곳의 차례), cmp: 견줌 } · { ask: 1 } 어느 곳인지 알 수 없음 · null 가리키는 말 없음(지금 이야기하는 곳) */
  const PN = '(?:곳|동네|지역|데(?!이터|다|서))', SAY = '(?:말한|말했던|말씀드린|말하는|본|봤던|보는|보던|물은|물어본|물어봤던|얘기한|얘기했던|얘기하는|이야기한|이야기했던|이야기하는|조회한|찾아본|찾던|보여\\s*준|알려\\s*준)', END = `\\s*(?:그\\s*)?${PN}`;
  const REFS = [['first', `(?:맨\\s*)?(?:처음|애초)에?\\s*(?:${SAY})?${END}|원래\\s*${SAY}${END}`], ['last', `(?:지금|현재|최근|마지막|나중|방금)(?:에|의|으로)?\\s*(?:${SAY})?${END}`], ['set', `(?:지금까지|앞에서|아까)\\s*(?:말한|본|물은|물어본)\\s*(?:곳|동네|지역)(?:들|\\s*(?:모두|전부|다))`], ['prev', `(?:아까|먼저|이전에?|전에|앞에서?|앞서|예전에|직전에?)\\s*${SAY}${END}|(?:바로\\s*전|이전|직전|앞)${END}`], ['many', '(?:두|세|네|양|여러|모든)\\s*(?:곳|군데|동네|지역)']].map(([k, r]) => [k, new RegExp(r, 'g')]);
  const TWO = /둘\s*(?:중|다|을|이|은|의|만)|어느\s*(?:동네|지역)\S{0,2}\s*더|어디가\s*더/g, WITH = /^\s*(?:보다|랑|이랑|와|과|하고|도|에\s*비해|대비)/;
  /* 곳을 가리킨 말의 뒤를 읽어 그 곳을 빼라는 말인지: 바로 뒤 도움말('은·랑·과는'…)과 '비교·견주기·보기·조회' 같은 풀이말만 지나 부정에 닿으면 그 곳의 것('처음 말한 동네와 비교하지 말고').
     그 사이에 거래·종류·기간 같은 다른 이름씨가 있으면 부정은 그것의 것('처음 말한 동네 전세 말고 매매') */
  const NEG = /^(?:말고|말아|말자|말|마|마세요|마요|않\S*|안|빼|빼고|빼면|빼줘|뺀|뺄|제외\S*|제하고|대신|아니\S*|아닌|됐고|됐어\S*|무시\S*|생략\S*|건너\S*|잊\S*|없이|없\S*|관심\s*없\S*)$/, VIA = /^(?:은|는|이|가|을|를|도|만|의|와|과|랑|이랑|하고|보다|와는|과는|랑은|이랑은|하고는|보다는|쪽|쪽은|에|에는|까지|까지는|비교\S*|견주\S*|견줄|대조\S*|보\S*|볼|봐|봤\S*|조회\S*|찾\S*|알려\S*|보여\S*|주지|줄|넣\S*|포함\S*|섞\S*|같이|함께|굳이|이제|더|더는|더이상|이상|필요|필요가|필요는|궁금하지|관심|관심이|다시|다)$/;
  const isOut = tail => { const W = String(tail || '').split(/[,.!?\n]/)[0].replace(/^([은는이가을를도만의와과랑]|이랑|하고|보다|에서|에)+(?=\s|$)/, ' ').replace(/(지)(말|마|않)/g, '$1 $2').trim().split(/\s+/).filter(Boolean); for (let i = 0; i < W.length && i < 8; i++) { const w = W[i].replace(/^(?:은|는|을|를|이|가|와|과|랑|만|도)(?=(?:말고|빼|제외|대신))/, ''); if (NEG.test(w)) return true; if (!VIA.test(w)) return false; } return false; };
  function placeWant(x, n, o) { const s = String(x || ''), R = [], used = [];
    const put = (k, m) => { const at = m.index, end = at + m[0].length; if (used.some(u => at < u[1] && end > u[0])) return; used.push([at, end]); const tail = s.slice(end); R.push({ k, at, out: isOut(tail), with: WITH.test(tail), w: m[0], one: /중$/.test(m[0]) || /^\s*(?:중|가운데)/.test(tail) }); };
    REFS.forEach(([k, re]) => { for (const m of s.matchAll(re)) put(k, m); });
    /* '둘 중·어디가 더'는 곳을 적지 않은 말이라, 같은 말에 견줄 다른 것(기간·면적·거래·종류)이나 한 동네 안이라는 말이 있으면 곳의 견줌으로 보지 않음 */
    if (!/\d|(?:그|이|저)\s*(?:동네|지역|곳)|거기|여기|에서|단지|평|면적|기간|올해|작년/.test(s) && !periodTok(s).length && dealTok(s.replace(/전세가?율/g, '')).length < 2 && !(o.kinds && o.kinds(s).length > 1)) for (const m of s.matchAll(TWO)) put('two', m);
    if (!R.length) return null;
    const NUM = { 두: 2, 양: 2, 세: 3, 네: 4 }, idx = r => { if (r.k === 'last') return [0]; if (r.k === 'first') return [n - 1]; if (r.k === 'prev') return n === 2 ? [1] : /직전|바로\s*전/.test(r.w) && n > 1 ? [1] : null; const c = r.k === 'two' ? 2 : r.k === 'set' ? n : NUM[r.w[0]] || n; return Array.from({ length: Math.min(c, n) }, (_, i) => i); };
    const isSet = r => /^(many|two|set)$/.test(r.k), one = R.filter(r => !isSet(r)), inc = one.filter(r => !r.out), out = one.filter(r => r.out), sets = R.filter(r => isSet(r) && !r.out), ok = new Set(); let ask = 0;
    /* 한 곳을 콕 집었으면 그곳(여러 곳을 말한 부분은 고를 범위일 뿐), 아니면 말한 여러 곳 */
    if (inc.length) { inc.forEach(r => { const L = idx(r); if (!L) ask = 1; else L.forEach(i => ok.add(i)); if (r.with) ok.add(0); }); if (sets.some(r => !r.one)) sets.forEach(r => idx(r).forEach(i => ok.add(i))); }
    else if (sets.length) { if (sets.some(r => r.one && /하나|한\s*곳|한\s*군데/.test(s))) ask = 1; sets.forEach(r => idx(r).forEach(i => ok.add(i))); }
    else if (one.length && !R.some(r => isSet(r))) ok.add(0); else ask = 1;
    out.forEach(r => { const L = idx(r); if (!L) ask = 1; else L.forEach(i => ok.delete(i)); });
    return ask || !ok.size ? { ask: 1 } : { ok, cmp: ok.size > 1 }; }
  /* 개인 조건으로 계산하는 도구(이 계약의 대상이 아님 — 기존 확인을 그대로 받음) */
  const PERSONAL = /^(chungyak|loan_payment|loan_limit|jeonse_loan|comm_loan|refi_calc|afford|switch_funds|switch_recommend|calc_card|lease_calc|deal_calc|hug_check|kkang_prob|closing_costs|sell_settle|sell_order|house_count|family_transfer|taxrule_calc|cy_rules|cy_special)$|_tax$/;
  const AREA_KINDS = { apt: 1, villa: 1, offi: 1, house: 1, shop: 1, building: 1, land: 1, factory: 1 };
  /* 글 속 거래 종류·기간. '전세가율'은 둘 다 필요 */
  const KN = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
  const dealTok = x => { const s = String(x || ''), L = []; if (/전세가?율/.test(s)) return ['sale', 'rent']; if (/(매매|팔린|팔렸|팔리는)/.test(s)) L.push('sale'); if (/(전세|월세|전월세)/.test(s)) L.push('rent'); return L; };
  const periodTok = x => { const s = String(x || ''); return [...new Set([...s.matchAll(/(\d+|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(년|해|개월|달)(\s*반)?(?!\s*(?:차|된|생|식|전|뒤|후|거주|보유|거치|상환|만기|넘|이상|이하|미만|대출|납부|가입|러))/g)].filter(m => !/(준공|입주|건축|연식|지은\s*지|결혼|무주택|통장|대출|보유|거주)[^.?!\d]{0,8}$/.test(s.slice(0, m.index))).map(m => { const n = +m[1] || KN[m[1]]; return /년|해/.test(m[2]) ? n * 12 + (m[3] ? 6 : 0) : n; }).concat(/반\s*년/.test(s) ? [6] : [], /(?:최근|한|1)\s*분기/.test(s) ? [3] : []).filter(v => v >= 1 && v <= 120))]; };
  const PERIOD_WORD = /(올해|작년|재작년|지난해|상반기|하반기|\d{4}\s*년|이후|부터)/, SIZE_WORD = /(소형|중형|대형|중소형|중대형|큰\s*(?:평|집)|작은\s*(?:평|집))/;
  /* 면적 조건을 푼다는 말(면적·평수를 가리키는 낱말과 함께일 때만) */
  const AREA_OFF = /(?:평수|평형|면적|크기|사이즈)[^.?!,]{0,6}(?:상관\s*없|관계\s*없|무관|구분\s*없|안\s*가리|전체|모두|전부|다\s)|(?:전체|모든|모두|전)\s*(?:면적|평형|평수)|(?:평대?|㎡대?)\s*(?:말고|빼고|아니고)\s*(?:전체|모두|다)/;
  const RENTABLE = { apt: 1, villa: 1, offi: 1, house: 1 }, KIND = { comm: 'shop', bldg: 'building' }, UNK = { shop: 'comm', building: 'bldg' };
  /* 평형은 정수로 거르고 양 끝을 넣으므로(도구 py_min·py_max) '초과·미만'은 그 끝값을 뺀 정수로 */
  const lowP = (v, ex) => (ex ? Math.floor(v) + 1 : Math.ceil(v)), highP = (v, ex) => (ex ? Math.ceil(v) - 1 : Math.floor(v));
  /** 한 말의 면적 조건들 → [{ said, args }] | 모순이면 [{ said, clash: 1 }].
      먼저 뜻(값·끝 포함 여부·단위·전용/공급 기준)으로 읽고, 위·아래 끝을 나눠 말한 것은 한 범위로 묶은 다음, 마지막에 조회 칸으로 바꿈
      — 아파트의 평은 공급 평형(정수) 칸, 전용이라 한 평과 다른 종류의 평은 ㎡ 칸 */
  const PYM = 3.305785, r1 = v => Math.round(v * 10) / 10, SEP = /(각각|따로|또는|혹은|이거나|거나|아니면|비교|견주|vs)/i;
  function areas(x, kind, Q) {
    if (!Q) return []; const t = String(x || '').replace(/전용\s*(\d{2,3})(?![\d.,]|\s*(?:㎡|m2|m²|제곱|평|타입|억|만|년|개|명|%))/g, '전용 $1㎡'), ap = !kind || kind === 'apt'; let at = 0;
    let R = Q.areasOf(t, UNK[kind] || kind || 'apt').map(z => { const n = (z.nums || []).slice(), py = /평/.test(z.said) && !/국평|국민/.test(z.said), op = /(이상|초과|부터|에서|넘|이하|이내|미만|까지|아래|안쪽|사이|[~∼〜-])/.test(z.said), p0 = t.indexOf(z.said, at), i = p0 >= 0 ? p0 : t.indexOf(z.said), end = i + z.said.length; if (i >= 0) at = end;
      const pre = i >= 0 ? t.slice(Math.max(0, i - 14), i) : '', post = i >= 0 ? t.slice(end, end + 14) : '', b = /전용/.test(z.said) || /전용\s*(?:면적)?\s*(?:기준)?\s*(?:으로|이|은|는)?\s*$/.test(pre) || /^\s*(?:아파트\s*)?\(?\s*전용\s*(?:면적)?\s*(?:기준|으로|\))/.test(post) ? 'ex' : /공급|분양\s*면적/.test(z.said) || /(공급|분양)\s*(?:면적)?\s*(?:기준)?\s*(?:으로|이|은|는)?\s*$/.test(pre) || /^\s*\(?\s*공급/.test(post) ? 'sup' : '';
      return { z, said: z.said, n, py, op, b, i, end, one: op && n.length === 1 ? (z.lo && !z.hi ? 'lo' : z.hi && !z.lo ? 'hi' : '') : '' }; });
    /* 한 덩어리로 읽힌 범위 안에 평과 ㎡, 또는 뒤쪽에만 붙은 전용·공급이 섞임('30평 이상 전용 85㎡ 이하') */
    const eb = y => y.b || (y.py ? 'sup' : 'ex');   // 아무 말 없는 평은 공급, ㎡ 는 전용
    for (const y of R) if (y.n.length === 2) { const k = y.said.search(/전용|공급/), d = y.said.search(/\d/); if ((/평/.test(y.said) && /(㎡|m2|m²|제곱)/i.test(y.said)) || (k > d && (/전용[^\d]*$/.test(t.slice(Math.max(0, y.i - 14), y.i)) ? 'ex' : 'sup') !== (y.said[k] === '전' ? 'ex' : 'sup'))) return [{ said: y.said, mix: 1 }]; }
    /* 아래 끝과 위 끝을 나눠 말하면(이고·및·그리고·쉼표·순서 바꿈) 한 범위. 따로·또는·비교라고 하면 각각 */
    if (R.length === 2 && R[0].one && R[1].one && R[0].one !== R[1].one && R[0].i >= 0 && R[1].i >= R[0].end) { const lo = R.find(y => y.one === 'lo'), hi = R.find(y => y.one === 'hi'), said = R[0].i >= 0 && R[1].end > R[0].i ? t.slice(R[0].i, R[1].end) : `${R[0].said} ${R[1].said}`;
      /* '비교'·'각각'이 매매와 전세를 두고 한 말인지, 두 면적을 두고 한 말인지: 두 끝이 겹치면(30 이상·40 이하) 한 범위 — 둘 사이에 '또는·각각'이 있을 때만 따로. 겹치지 않으면(30 이하·40 이상) 나누는 말이 있으면 두 대상, 없으면 모순 */
      const m2 = y => (y.one === 'lo' ? y.z.lo : y.z.hi) || 0, apart = R[0].py === R[1].py && lo.b === hi.b ? lo.n[0] > hi.n[0] : m2(lo) > m2(hi), mid = t.slice(R[0].end, R[1].i), split = apart ? SEP.test(t) : SEP.test(mid);
      if (split) { /* 두 대상 */ } else if (R[0].py !== R[1].py || (R[1].b && eb(R[0]) !== R[1].b)) return [{ said, mix: 1 }]; else {
      if (lo.n[0] > hi.n[0] || (lo.n[0] === hi.n[0] && (lo.z.loEx || hi.z.hiEx))) return [{ said, clash: 1 }];
      R = [{ z: { lo: lo.z.lo, hi: hi.z.hi, loEx: lo.z.loEx, hiEx: hi.z.hiEx, label: '' }, said, n: [lo.n[0], hi.n[0]], py: lo.py, op: true, b: lo.b || hi.b, one: '' }]; } }
    return R.map(y => { const z = y.z, n = y.n, ex = z.loEx, hx = z.hiEx, two = y.op && n.length === 2, N2 = two ? n.slice().sort((a, b) => a - b) : n, out = args => ({ said: y.said, args });
      if (y.py && ap && y.b !== 'ex' && !/^전용/.test(z.label || '')) { if (z.py) return out({ pyeong: z.py }); if (two) return out({ py_min: lowP(N2[0], ex), py_max: highP(N2[1], hx) }); if (y.one === 'lo') return out({ py_min: lowP(n[0], ex) }); if (y.one === 'hi') return out({ py_max: highP(n[0], hx) }); return out({ py: Math.round(n[0]) }); }
      if (y.py && y.b === 'ex' && ap && !/평\s*(?:형)?\s*대/.test(y.said)) { const m = v => r1(v * PYM); return out(two ? { [ex ? 'area_over' : 'area_min']: m(N2[0]), [hx ? 'area_under' : 'area_max']: m(N2[1]) } : y.one === 'lo' ? { [ex ? 'area_over' : 'area_min']: m(n[0]) } : y.one === 'hi' ? { [hx ? 'area_under' : 'area_max']: m(n[0]) } : { area_min: m(n[0] - 0.5), area_under: m(n[0] + 0.5) }); }
      if (!y.py && n.length === 1 && !y.op) return out({ area: n[0] });
      return out(Q.argsOf(z)); }); }
  /** 지금 유효한 조건표. o = { now, before: [앞 말], pend: [각 말이 되물은 답인지], places: 글 → 곳 목록, kinds: 글 → 종류 목록, area: asst-req } · kind 조회하려는 종류 */
  function state(o, kind) {
    const seq = (o.before || []).concat([o.now]), N = seq.length - 1, kindsOf = x => (o.kinds ? o.kinds(x) : []).map(k => KIND[k] || k), pend = i => (o.pend || [])[i] || (i === N && o.pending), full = i => !pend(i) && kindsOf(seq[i]).length > 0 && (o.places ? o.places(seq[i]) : []).length > 0;
    const scan = f => { for (let i = N; i >= 0; i--) { const v = f(seq[i], i); if (v === 'off') return { off: 1, now: i === N }; if (v && v.length) return { v, now: i === N, i, text: seq[i] }; if (full(i)) return null; } return null; };
    const K = scan(kindsOf), kd = kind || (K && K.v[0]) || 'apt', kindAt = i => { for (let j = i; j >= 0; j--) { const v = kindsOf(seq[j]); if (v.length) return v; } return ['apt']; };
    let A = scan(x => (AREA_OFF.test(x) ? 'off' : areas(x, kd, o.area))); if (A && !A.off && !A.now && kindAt(A.i).indexOf(kd) < 0) A = null;   // 앞에서 다른 종류에 붙여 말한 면적
    return { kind: K, area: A, deal: scan(dealTok), months: scan(periodTok), size: SIZE_WORD.test(o.now), periodWord: PERIOD_WORD.test(o.now) }; }
  /** 도구 설명에 칸 더하기(원래 정의는 바꾸지 않음) */
  function extend(defs) {
    return (defs || []).map(d => { const P = d.parameters && d.parameters.properties; if (!P) return d; const add = {};
      if (hasPlace(P)) { add.place_src = PLACE; add.place_said = SAID; }
      if (d.name === 'area_trades') { add.py = PYN; add.py_min = { type: 'integer', minimum: 5, maximum: 150, description: "아파트 'N평 이상'" }; add.py_max = { type: 'integer', minimum: 5, maximum: 150, description: "아파트 'N평 이하'" }; }
      if (!Object.keys(add).length && !ROLE[d.name]) return d;
      return Object.assign({}, d, ROLE[d.name] ? { description: ROLE[d.name] + ' ' + String(d.description || '') } : {}, { parameters: Object.assign({}, d.parameters, { properties: Object.assign({}, P, add), required: (d.parameters.required || []).concat(hasPlace(P) ? ['place_src'] : []) }) }); });
  }
  /** 조회 직전 맞춤. o = state 의 것 + { place: 글 → { codes:[…], sido, name, dong, amb } | null, here: 지금 있는 곳 글자, did: 이번 턴에 조회한 곳, hasDong, guName } → { args, scope } | { stop: 결과 } */
  function check(name, args0, o) {
    const a = Object.assign({}, args0 || {}), src = a.place_src, said = String(a.place_said || '').trim(); ['place_src', 'place_said', 'area_basis', 'area_said', 'months_said', 'cond_drop'].forEach(k => { delete a[k]; });
    const stop = (why, msg, x) => ({ stop: { ok: false, why, value: Object.assign({ msg }, x || {}) } });
    const rt = textOf(a), P = rt ? o.place(rt) : null; let scope = '';
    const words = [o.now].concat((o.before || []).slice().reverse()), quoted = (x, L) => !!x && L.some(w => flat(w).indexOf(flat(x)) >= 0), pl = x => { const L = (o.places ? o.places(x) : []).filter(Boolean); if (L.length) return L; const p = o.place(x); return p ? [p] : []; };
    /* 이번 말에 적었지만 빼라고 한 곳('만촌동 말고')은 '이번에 말한 곳'이 아님 */
    const nameOut = p => { if (!p) return false; const s = String(o.now || ''), L = [p.dong, String(p.name || '').split(/\s+/).pop()].filter(Boolean); for (const nm of p.dong ? [p.dong] : L) { let k = s.indexOf(nm), c = 0, neg = 0; while (k >= 0) { c++; if (isOut(s.slice(k + nm.length))) neg++; k = s.indexOf(nm, k + nm.length); } if (c) return c === neg; } return false; };
    if (P && nameOut(P)) return stop('place_out', `사용자가 '${P.dong || P.name}'은(는) 빼라고 했어요 — 그곳은 조회하지 말고 달라고 한 곳으로 부르거나, 어느 곳인지 짧게 물어보세요`);
    const NOW = pl(o.now).filter(p => !p.amb && (p.codes || []).length && !nameOut(p)), hit = (L, p) => L.some(z => overlap(p, z)), same = (p, z) => (p.codes || []).length === 1 && (z.codes || []).length === 1 && p.codes[0] === z.codes[0], n0 = NOW[0] || null, sq = said ? o.place(said) : null;
    const inNow = !!P && hit(NOW, P);
    if (src === 'here' && !(inNow && quoted(said, [o.now]))) { if (!o.here) return stop('need_place', "사용자가 지금 있는 곳을 물었는데 집예보는 그 위치를 받지 못했어요. 앞 대화나 관심 지역으로 짐작하지 말고, 지금 어느 동네인지 한 문장으로 자연스럽게 물어보세요");
      const h = o.place(o.here); if (P && h && !overlap(P, h)) return stop('place_conflict', `사용자가 지금 있는 곳은 '${o.here}'이에요 — 그곳으로 다시 부르세요`); }
    else if (rt && (P || a.region)) {
      let q = inNow ? NOW.find(z => overlap(P, z)) : null;
      if (!inNow) {
        /* 이번 질문에 적힌 곳이 언제나 먼저. 그곳을 이미 조회했으면 앞 지역은 견주려고 부른 것 */
        const didNow = (o.did || []).some(x => { const d = o.place(x); return d && hit(NOW, d); });
        if (n0 && P && !(didNow && src === 'before')) return stop('place_conflict', `이번 질문에 '${NOW.map(z => z.name).join("'·'")}'이(가) 있어요 — 그곳부터 부르세요(앞 지역과 견주는 질문이면 그다음에 앞 지역도 부르세요)`);
        if (src === 'none') return stop('need_place', '사용자가 말하지 않은 지역으로 조회하려 했어요. 지역이 필요하면 어느 지역인지 물어보고, 필요 없으면 지역 없이 부르세요');
        /* 동 이름만 말한 이어 묻기('만촌동은?'): 가장 최근에 말한 시·군·구 안의 그 동이면 맞는 조회 */
        const dongIn = x => !!(P && P.dong && flat(x).indexOf(flat(P.dong)) >= 0), gu = (() => { for (const w of words) { const L = pl(w).filter(z => !z.amb && (z.codes || []).length); if (L.length) return L; } return []; })();
        /* 이번 말에 지역이 없으면 가장 최근에 말한 곳이 지금 이야기하는 곳. 더 앞의 곳은 이번 말이 '어느 앞의 곳'인지 가리키고 그곳이 맞을 때만(#982) — 같은 인자로 되풀이해도 열리지 않음.
           견줌이면 최근 곳을 먼저 조회한 뒤에만 앞의 곳(뜻을 잘못 읽어도 지금 이야기하는 곳이 답에서 빠지지 않음) */
        if (P && !n0 && !dongIn(o.now) && src !== 'here') {
          const eq = (p, z) => !!p && overlap(p, z) && (!z.dong || !p.dong || dn(z.dong) === dn(p.dong)), nmOf = L => [...new Set(L.map(z => z.dong || z.name))], G = []; for (const w of words.slice(1)) { const L = pl(w).filter(z => z.amb || (z.codes || []).length); if (L.length && !G.some(g => L.every(z => g.L.some(y => eq(z, y))))) G.push({ L, w }); }
          const at = G.findIndex(g => g.L.some(z => eq(P, z)) || dongIn(g.w)), W0 = G.length ? placeWant(o.now, G.length, o) : null, outN = G.map((g, i) => (g.L.every(nameOut) ? i : -1)).filter(i => i >= 0), W = !outN.length ? W0 : W0 && W0.ok ? (outN.forEach(i => W0.ok.delete(i)), W0.ok.size ? { ok: W0.ok, cmp: W0.ok.size > 1 } : { ask: 1 }) : W0 || (outN[0] === 0 ? (G.length === 2 ? { ok: new Set([1]) } : { ask: 1 }) : { ok: new Set([0]) }), names = L => `'${nmOf(L.flatMap(g => g.L)).join("'·'")}'`, no = msg => stop('place_latest', msg);
          if (W && W.ask) return no(`사용자가 말한 곳이 어디인지 분명하지 않아요(대화에 나온 곳: ${names(G)}) — 조회하지 말고 어느 곳인지 짧게 물어보세요`);
          if (W && !W.ok.has(at)) return no(`사용자가 이번에 달라고 한 곳은 ${names(G.filter((g, i) => W.ok.has(i)))}이에요 — ${rt}은(는) 아니에요. 그곳으로 다시 부르세요`);
          if (!W && G.length && at !== 0) { const nm = nmOf(G[0].L); return no(`가장 최근에 이야기한 곳은 ${names(G.slice(0, 1))}이에요. ` + (nm.length === 1 ? `이번 말에 그 전의 곳(${rt})을 가리키는 말이 없으니 '${nm[0]}'으로 조회하세요. 여러 곳을 견주는 질문인지 분명하지 않으면 짧게 물어보세요` : '어느 곳인지 짧게 물어보세요')); }
          /* 견줌이면 최근 곳부터(뜻을 잘못 읽어도 지금 이야기하는 곳이 답에서 빠지지 않음) */
          if (W && W.cmp && at !== 0 && W.ok.has(0) && !(o.did || []).some(x => { const d = o.place(x); return G[0].L.some(z => eq(d, z)) || nmOf(G[0].L).some(n => flat(x).indexOf(flat(n)) >= 0); })) return no(`여러 곳을 견주는 질문이에요 — ${names(G.slice(0, 1))}부터 조회하고, 그다음에 ${names(G.filter((g, i) => i && W.ok.has(i)))}을 조회하세요`); }
        const told = L => !!P && L.some(w => pl(w).some(z => !z.amb && (P.dong ? overlap(P, z) && (z.dong || !dongIn(w) ? !!z.dong : true) : overlap(P, z) && !z.dong)));
        if (dongIn(o.now) && gu.some(z => same(P, z))) q = P;
        else if (src === 'before' && (told(words.slice(1)) || words.slice(1).some((w, i) => dongIn(w) && words.slice(i + 1).some(y => pl(y).some(z => !z.amb && same(P, z)))))) q = P;
        else {
          if (src !== 'now' && src !== 'before') return stop('place_src', "place_src(now·before·here·none)와 place_said(지역을 말한 사용자 글 그대로)를 넣어 다시 부르세요");
          if (!quoted(said, src === 'now' ? [o.now] : words.slice(1))) return stop('place_said', `place_said '${said}'이(가) ${src === 'now' ? '이번 질문' : '앞 대화의 사용자 말'}에 없어요 — 사용자가 쓴 글자를 그대로 옮기거나, 말한 적이 없으면 물어보세요`);
          q = sq; if (!q && flat(rt).indexOf(flat(said)) < 0) return stop('place_said', `place_said '${said}'은(는) 지역·역·단지 이름이 아니에요 — 지역을 말한 글자를 옮기고, 말한 적이 없으면 물어보세요`); } }
      /* 여러 곳에 있는 이름: 가장 최근에 말한 분명한 곳(시·도 또는 시·군·구) 안이면 그곳 */
      if (q && q.amb && P) { const cx = words.map(w => pl(w).filter(z => !z.amb)).find(L => L.length) || []; if (cx.some(z => overlap(P, z))) q = P; }
      if (q && q.amb) return stop('place_many', `'${said || q.name}'은(는) 여러 곳에 있어요(${q.amb.slice(0, 5).join(', ')} 등) — 하나를 골라 조회하지 말고 어느 곳인지 짧게 물어보세요`);
      if (q && P && q.dong && !P.dong && overlap(P, q) && o.hasDong && !a.near && !(a.dongs && a.dongs.length)) return stop('place_dong', `사용자는 '${q.dong}'까지 말했어요 — dong 을 넣어 다시 부르세요`);
      if (q && P && q.dong && !P.dong && !o.hasDong && a.region) scope = `이 자료는 ${P.name} 전체 값이에요 — '${q.dong}' 값이라고 쓰지 말고, ${q.dong}만의 값은 없다고 밝히세요`;
      if (q && P && !overlap(P, q)) return stop('place_conflict', `사용자가 말한 '${said}'은(는) ${q.name}인데 ${P.name}(으)로 조회하려 했어요 — 사용자가 말한 곳으로 다시 부르세요`, { said, got: rt }); }
    /* 면적·거래·기간: 조건표대로 */
    if (name === 'area_trades' || name === 'market_lookup') { const ml = name === 'market_lookup', kindQ = ml ? ((o.kinds ? o.kinds(a.q) : []).map(k => KIND[k] || k)[0] || '') : a.kind, S0 = state(o, kindQ);
      if (!ml && S0.kind && !S0.kind.now && S0.kind.v.length === 1 && AREA_KINDS[S0.kind.v[0]] && a.kind !== S0.kind.v[0] && a.kind !== 'presale') a.kind = S0.kind.v[0];   // 종류를 바꾼다는 말이 없었음
      const S = ml ? S0 : state(o, a.kind), F = AREA.concat(['pyeong', 'py', 'py_min', 'py_max']), L = S.area && !S.area.off ? S.area.v : [], M = S.months ? S.months.v : [], D = S.deal ? S.deal.v : [], names = L.map(z => z.said.trim()).join(' · ');
      if (L.some(z => z.mix)) return stop('area_mix', `사용자가 공급면적과 전용면적(또는 평과 ㎡)을 섞어 범위를 말했어요(${names}) — 한쪽 기준으로 바꿔 조회하지 말고, 공급면적과 전용면적 가운데 어느 기준으로 볼지 물어보세요`);
      if (L.some(z => z.clash)) return stop('area_clash', `사용자가 말한 면적(${names})은 아래 끝이 위 끝보다 커서 맞는 집이 없어요 — 조회하지 말고 범위를 어떻게 볼지 사용자에게 물어보세요`);
      if (ml) { if (L.length) return stop('area_need', `이 도구는 면적을 가려 찾지 못해요 — ${/전세가?율/.test(String(o.now || '')) ? '전세가율은 region_lease 로 지역마다 따로 부르세요(면적을 가리지 않은 지역 통계라고 답에 밝히기)' : `사용자가 말한 면적(${names})은 area_trades 로 조회하세요`}`);
        if (M.length && !(M.length === 1 && M[0] === 3)) return stop('months', `사용자가 말한 기간(${M.join('·')}개월)을 이 도구는 고르지 못해요 — area_trades 로 조회하세요`);
        const d = dealTok(a.q)[0] || 'sale'; if (D.length && D.indexOf(d) < 0 && (!kindQ || RENTABLE[kindQ])) return stop('deal', `사용자가 묻는 거래는 ${D[0] === 'rent' ? '전세·월세' : '매매'}예요 — q 에 그 거래를 쓰거나 area_trades 로 다시 부르세요`); }
      else { delete a.area_free; const put = z => { F.forEach(k => { delete a[k]; }); Object.assign(a, z.args); }, eq = z => { const Q = o.area, A0 = a.kind === 'apt' ? z.args : null; if (A0 && (A0.py || A0.pyeong || A0.py_min || A0.py_max)) return ['py', 'pyeong', 'py_min', 'py_max'].every(k => (A0[k] == null ? a[k] == null : +a[k] === A0[k])) || (A0.py && +a.pyeong === A0.py) || (A0.pyeong && +a.py === A0.pyeong); if (a.py != null || a.pyeong != null || a.py_min != null || a.py_max != null) return false; const x = Q.rangeOf(a, UNK[a.kind] || a.kind), y = Q.rangeOf(z.args, UNK[a.kind] || a.kind); return !!x && !!y && Math.abs(x.lo - y.lo) < 1.01 && Math.abs(x.hi - y.hi) < 1.01; };
        if (L.length === 1) put(L[0]); else if (L.length > 1) { const z = L.filter(eq); if (z.length !== 1) return stop('area_need', `사용자가 말한 면적이 여럿이에요(${names}) — 면적마다 따로 부르세요: ${L.map(y => JSON.stringify(y.args)).join(' / ')}`); put(z[0]); }
        else if (!(S.size && F.some(k => a[k] != null))) F.forEach(k => { delete a[k]; });   // 말한 적 없는 면적은 넣지 않음
        if (D.length && (S.deal.now || RENTABLE[a.kind]) && D.indexOf(a.deal || 'sale') < 0) a.deal = D[0]; else if (!RENTABLE[a.kind] && a.deal === 'rent' && !(D.length && S.deal.now)) delete a.deal;   // 전월세 자료가 없는 종류에 앞의 전세를 끌고 오지 않음
        if (M.length === 1) a.months = M[0]; else if (M.length > 1) { if (M.indexOf(+a.months) < 0) return stop('months', `사용자가 말한 기간은 ${M.join('개월·')}개월이에요 — 기간마다 months 를 넣어 따로 부르세요`); } else if (!S.periodWord) delete a.months; } }
    /* 지역 칸을 사전 이름으로: 동만('불당동')·생활권만('동탄')·넓은 시만('화성시' — 사용자는 동탄이라 말함) 온 것을 사용자가 말한 가장 좁은 곳의 '시·도 시·군·구'로. 뜻은 그대로 */
    if (typeof a.region === 'string' && a.region && P) { const one = x => x && !x.amb && (x.codes || []).length === 1, C = P.codes || [];
      const R = one(P) ? P : C.length > 1 ? [sq].concat(...words.map(pl)).find(x => one(x) && C.indexOf(x.codes[0]) >= 0) : null, g = R && o.guName ? o.guName(R.codes[0]) : '';
      if (R && g && flat(a.region) !== flat(g)) { a.region = g; if (P.dong) { if (o.hasDong) { if (!a.dong) a.dong = P.dong; } else a.region += ' ' + P.dong; } } }
    return { args: a, scope };
  }
  /** 두 곳이 같거나 한쪽이 다른 쪽 안에 있나(시·도 ⊃ 시·군·구). 같은 이름이 여러 곳이면(광주·중구) 그중 하나와 맞으면 됨 */
  const dn = d => String(d || '').replace(/\d+(?=[동가])/g, '').replace(/제(?=\d)/g, '').replace(/[동읍면]$/, '');
  function overlap(p, q) { const A = p.codes || [], B = q.codes || []; if (p.dong && q.dong && dn(p.dong) !== dn(q.dong) && dn(p.dong).indexOf(dn(q.dong)) !== 0 && dn(q.dong).indexOf(dn(p.dong)) !== 0) return false; if (A.length && B.length) return A.some(x => B.some(y => x === y || (x.slice(0, 4) === y.slice(0, 4) && (x[4] === '0' || y[4] === '0')))); if (p.sido && q.sido) return p.sido === q.sido; return true; }
  /* AI 에게 주는 규칙 한 장 */
  const RULE = '<조건 출처> 지역이 필요한 도구에는 place_src 와 place_said 를 늘 함께 넣으세요. 사용자가 지금 있는 곳을 물으면(여기·근처·내 주변 등 뜻으로 판단) place_src=here — 앞 대화나 관심 지역을 대신 넣지 마세요. 앞에서 말한 면적·전세/매매·기간은 사용자가 바꾸기 전까지 이어지고, 조회 결과의 면적·기간·거래 이름이 실제로 조회한 조건이에요 — 답에는 그 이름대로 쓰세요. 결과에 단지별 값이 있으면 대표값과 함께 단지 2~4곳을 짚어 설명하세요. 어느 도구가 결과를 못 내면 같은 지역·종류의 실거래(area_trades)로 이어서 보여 주고, 지역끼리 전세가율을 견줄 때는 region_lease 를 지역마다 부르세요. 도구가 조건이 맞지 않는다고 돌려주면 그 자료 없이 답하지 말고 조건을 고쳐 다시 부르거나 사용자에게 물어보세요.';
  const API = { extend, check, overlap, RULE, PERSONAL, dealTok, periodTok, areas, state, AREA_OFF };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; root.JDJ_ACON = API;
})(typeof window !== 'undefined' ? window : globalThis);
