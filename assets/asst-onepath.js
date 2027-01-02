/* 한 길(one-path) — 질문표 → 모순 검사 → 계산 → 값 번호 글 → 되짚기. 대표 2027-01-02 '이런 오답이 나오지 않도록 알고리즘을 만들어야지'.
   지금 범위: 아파트 매매 순위(hi·lo·vol·pp)와 시세(지역·동·단지). 아직 화면에 연결하지 않음(부르는 곳 없음).
   원칙: ① 조건마다 이번 말의 글 조각이 있어야 함 ② 코드는 조건을 넣지도 지우지도 않고 되돌려 줌 ③ 숫자·이름·기간·범위는 계산 결과의 값 번호로만 ④ 되짚어 다르면 AI 글을 버리고 같은 계산 결과로 만든 기본 문장.
   값 모음의 부동산 식별 칸(pl)은 assets/place-link.js 와 같은 이름: { k, g, gu, d, j, n, b, a } */
(function (root) {
  'use strict';
  const req = f => (typeof require === 'function' ? require(f) : null), dep = (g, f) => root[g] || req(f);
  const GC = () => dep('JDJ_GUIDE_CORE', './guide-core.js'), AQ = () => dep('JDJ_AREQ', './asst-req.js'), AP = () => dep('JDJ_APERIOD', './asst-period.js'), AR = () => dep('JDJ_ARANK', './asst-rank.js'), TL = () => dep('JDJ_TLIST', './trade-list.js');
  const nz = x => String(x == null ? '' : x).replace(/[\s,.·?!~'"‘’“”()]/g, '');
  const TASKS = ['rank', 'price'], KINDS = ['apt'], DEALS = ['sale'], METRICS = { hi: '최근 거래가가 높은', lo: '최근 거래가가 낮은', vol: '최근 1년 거래가 많은', pp: '전용 3.3㎡당 가격이 높은' };
  const CONDS = { price_max: 'money', price_min: 'money', area_min: 'area', area_max: 'area', months: 'months' }, DEF = { kind: 'apt', deal: 'sale' };
  const won = v => { const m = Math.round(+v || 0), e = Math.floor(m / 1e4), r = m % 1e4; return (e ? `${e}억${r ? ' ' : ''}` : '') + (r || !e ? `${r.toLocaleString('ko-KR')}만` : '') + ' 원'; }, d8 = x => `${String(x).slice(0, 4)}.${String(x).slice(4, 6)}.${String(x).slice(6, 8)}`;
  const condSay = c => ({ price_max: `${won(c.v)} 이하`, price_min: `${won(c.v)} 이상`, area_min: `전용 ${c.v}㎡ 이상`, area_max: `전용 ${c.v}㎡ 이하`, months: c.v % 12 ? `최근 ${c.v}개월` : `최근 ${c.v / 12}년` })[c.k];

  /* ---------- 1. 질문표 ----------
     { task, metric, place:{v,said}, danji:{v,said}, kind:{v,said}, deal:{v,said}, metric_said, conds:[{k,v,said,from:'now'|'carry'}], off:[{said}], carry_said }
     off: 이번 말에 있지만 조건으로 쓰지 않는 금액·면적·기간(물린 조건 등). 이번 말의 모든 금액·면적·기간은 conds 나 off 에 한 번은 있어야 함 */
  const SCHEMA = { task: TASKS, metric: Object.keys(METRICS), kind: KINDS, deal: DEALS, conds: Object.keys(CONDS) };
  const monthsIn = x => { const P = AP(); return P ? P.read(/최근|지난/.test(x) ? x : `최근 ${x}`).months : []; }, moneyIn = x => { const G = GC(); return G.moneys(G.spokenFix ? G.spokenFix(String(x)).text : String(x)).filter(m => +m.v > 0).map(m => +m.v); };
  /** 이 글 조각만 읽어 그 조건의 값이 되는지 — 방향(이상·이하)도 조각 안에 있어야 함 */
  function valueOf(c) { const s = String(c.said || ''), up = /이상|초과|넘|부터/.test(s), dn = /이하|미만|까지|이내|안쪽|아래/.test(s), v = +c.v;
    if (CONDS[c.k] === 'money') return moneyIn(s).indexOf(v) >= 0 && (c.k === 'price_max' ? dn && !up : up && !dn);
    if (CONDS[c.k] === 'months') return monthsIn(s).indexOf(v) >= 0;
    const S = AQ().areasOf(s, 'apt'); return S.some(z => c.k === 'area_min' ? z.lo > 0 && Math.abs(z.lo - v) < 0.01 : z.hi > 0 && Math.abs(z.hi - v) < 0.01); }
  /** 이번 말에 있는 금액·면적·기간 글자 자리 — 질문표가 빠뜨린 것이 없는지 세는 데만 씀(뜻은 판단하지 않음) */
  function tokens(t) { const G = GC(), out = [], s = String(t); G.moneys(s).forEach(m => { if (+m.v > 0) out.push([m.i, m.i + String(m.s || '').length]); }); AQ().areasOf(s, 'apt').forEach(z => { const i = s.indexOf(z.said); if (i >= 0) out.push([i, i + z.said.length]); }); (AP().read(s).hits || []).forEach(h => out.push([h.i, h.end])); return out; }
  const spanOf = (t, said) => { const s = String(said || '').trim(), i = s ? String(t).indexOf(s) : -1; return i < 0 ? null : [i, i + s.length]; };
  /* 글 조각 바로 뒤에 그 조각을 물리는 말이 붙었으면 그 조각만으로는 출처가 못 됨('5억 이하' + ' 말고') */
  const cutAfter = (t, sp) => /^\s*(?:짜리|조건|제한|거래|아파트)?\s*(?:은|는|이|가|을|를)?\s*(?:말고|아니|빼고|제외|없이|상관\s*없|무시)/.test(String(t).slice(sp[1], sp[1] + 14));
  /* 이어받는 말이 될 수 없는 것: 부탁·물음말·조사뿐인 조각 */
  const FILL = /(알려|보여|찾아|골라|추천|말해|어디|어때|어떤|얼마|무엇|뭐|뭔|누구|인가요|인지|이야|예요|에요|있어|있나|있는|해줘|해주세요|주세요|줘|에서|에는|으로|좀|요|지|은|는|이|가|을|를|의|에|도|로|그럼|그리고|아파트|시세|순위|가격|집|곳)/g;
  function check(f, turn) { const t = String(turn.t || ''), prev = turn.prev || null, back = [], used = [], no = (k, why) => back.push({ k, why });
    if (!f || TASKS.indexOf(f.task) < 0) return { ok: false, back: [{ k: 'task', why: '할 일은 rank(순위)·price(시세) 중 하나예요' }] };
    const src = (k, o, opt) => { if (!o || o.v == null) return null; const sp = spanOf(t, o.said); if (!sp) { no(k, `'${String(o.said || '').slice(0, 40)}'은(는) 이번 말에 없어요`); return null; } if (!(opt && opt.keep) && cutAfter(t, sp)) { no(k, `'${o.said}' 바로 뒤에서 이 조건을 물렸어요`); return null; } used.push(sp); return o.v; };
    const q = { task: f.task, kind: DEF.kind, deal: DEF.deal, conds: [], from: {} };
    if (f.kind) { const v = src('kind', f.kind); if (v && KINDS.indexOf(v) < 0) no('kind', '아직 아파트만 이 길로 답해요'); } if (f.deal) { const v = src('deal', f.deal); if (v && DEALS.indexOf(v) < 0) no('deal', '아직 매매만 이 길로 답해요'); }
    /* 대상: 이름 글자가 그 조각 안에 있어야 함 */
    if (f.place) { const v = src('place', f.place); if (v) { const rg = turn.ix && AR().regionOf(String(f.place.said), turn.ix); if (!rg) no('place', `'${f.place.said}'에서 지역을 읽지 못했어요`); else if (rg.kind === 'amb') no('place', `같은 이름의 지역이 여러 곳이에요: ${rg.cands.slice(0, 4).map(c => c.sido + ' ' + c.name).join(' · ')}`); else { q.rg = rg; q.from.place = 'now'; } } }
    if (f.dong) { const v = src('dong', f.dong); if (v && nz(f.dong.said).indexOf(nz(v)) < 0) no('dong', '동 이름이 이번 말의 글자와 달라요'); else if (v) q.dong = String(v); }
    if (f.danji) { const v = src('danji', f.danji); if (v && nz(f.danji.said).indexOf(nz(v)) < 0) no('danji', '단지 이름이 이번 말의 글자와 달라요'); else if (v) q.danji = String(v); }
    let metricNow = false; if (f.task === 'rank') { if (!METRICS[f.metric]) no('metric', `순서는 ${Object.keys(METRICS).join('·')} 중 하나예요`); else if (f.metric_said) { if (src('metric', { v: f.metric, said: f.metric_said }) && !/비싼|비싸|최고|높|싼|싸|저렴|최저|낮|많|적|평당|3\.3|순위|인기|대장/.test(f.metric_said)) no('metric', '순서를 말한 글 조각이 아니에요'); metricNow = true; q.metric = f.metric; } }
    /* 조건: 이번 말의 조각에서 나왔거나, 앞 질문표에 같은 조건이 있고 이번 말에 이어받는 조각이 있어야 함 */
    const nowC = (f.conds || []).filter(c => c && c.from !== 'carry'), carC = (f.conds || []).filter(c => c && c.from === 'carry');
    nowC.forEach(c => { if (!CONDS[c.k]) return no(c.k, '모르는 조건이에요'); const n0 = back.length; src(c.k, c); if (back.length > n0) return; if (!valueOf(c)) return no(c.k, `'${c.said}'에서 ${condSay(c)}이(가) 나오지 않아요`); q.conds.push({ k: c.k, v: +c.v, from: 'now' }); });
    (f.off || []).forEach(o => { const sp = spanOf(t, o && o.said); if (!sp) no('off', `'${String(o && o.said).slice(0, 30)}'은(는) 이번 말에 없어요`); else used.push(sp); });
    const needCarry = carC.length || (f.task === 'rank' && !metricNow) || (!q.rg && !f.place);
    if (needCarry) { const sp = spanOf(t, f.carry_said); let okC = false;
      if (!prev) no('carry', '이어받을 앞 질문이 없어요'); else if (!sp) no('carry', '앞 조건을 이어 달라고 한 이번 말의 글자를 carry_said 에 넣으세요. 없으면 앞 조건을 빼세요');
      else { const over = used.some(u => u[0] < sp[1] && sp[0] < u[1]); let rest = String(t); used.slice().sort((a, b) => b[0] - a[0]).forEach(u => { rest = rest.slice(0, u[0]) + ' ' + rest.slice(u[1]); }); const only = !nz(rest).replace(FILL, '') && !metricNow && !nowC.length && !/시세|순위|가격|얼마/.test(rest);   /* 대상만 말함 */
        okC = only || (!over && nz(f.carry_said).replace(FILL, '').length >= 1); if (!okC) no('carry', `'${f.carry_said}'은(는) 앞 조건을 이어 달라는 말로 볼 수 없어요. 새 질문이면 앞 조건을 빼세요`); }
      if (okC) { used.push(sp); if (f.task === 'rank' && !metricNow) { if (prev.metric && prev.metric === f.metric) { q.metric = f.metric; q.from.metric = 'carry'; } else no('metric', '앞 질문의 순서와 달라요'); }
        if (!f.place && !q.rg) { if (prev.rg) { q.rg = prev.rg; q.from.place = 'carry'; if (!q.danji && !f.danji && prev.danji && f.task === 'price') q.danji = prev.danji; } else no('place', '지역을 이어받을 앞 질문이 없어요'); }
        carC.forEach(c => { const p = (prev.conds || []).find(x => x.k === c.k && +x.v === +c.v); if (!p) return no(c.k, '앞 질문에 없던 조건이에요'); q.conds.push({ k: c.k, v: +c.v, from: 'carry' }); }); } }
    /* 이번 말의 금액·면적·기간이 모두 질문표 어딘가에 있는지 */
    tokens(t).forEach(k => { if (!used.some(u => u[0] <= k[0] && u[1] >= k[1])) no('miss', `이번 말의 '${t.slice(k[0], k[1])}'이(가) 질문표에 없어요 — 조건이면 conds, 쓰지 않는 말이면 off 에 적으세요`); });
    /* ---------- 2. 모순(칸 사이 규칙표) ---------- */
    const g = k => { const L = q.conds.filter(c => c.k === k); if (L.length > 1) no(k, '같은 조건이 두 번 있어요'); return L[0] && L[0].v; };
    RULES.forEach(r => { const m = r(q, g); if (m) no('rule', m); });
    return back.length ? { ok: false, back } : { ok: true, q }; }
  const RULES = [(q, g) => g('price_min') != null && g('price_max') != null && g('price_min') > g('price_max') ? '가격 하한이 상한보다 커요' : '', (q, g) => g('area_min') != null && g('area_max') != null && g('area_min') > g('area_max') ? '면적 하한이 상한보다 커요' : '', q => q.task === 'rank' && q.danji ? '순위는 지역에서 매겨요 — 단지 하나면 price 로' : '', q => !q.rg ? '지역이 없어요' : '', (q, g) => g('months') != null && !(g('months') >= 1 && g('months') <= 24) ? '기간은 1~24개월까지 계산해요' : '', (q, g) => q.task === 'rank' && g('months') != null ? '순위의 기간은 아직 바꿀 수 없어요(최근 6개월 거래로 매겨요)' : ''];

  /* ---------- 3. 계산 ---------- 상태 state: ok 확인 · part 일부만 받음 · miss 자료를 못 받음 · none 모두 읽었고 거래 없음 */
  async function calc(q, E, eng) { const R = await calc0(q, E, eng); if (R && !R.places) { const L = new Set(); ((E.ix || {}).sido || []).forEach(s => { L.add(s.name); L.add(s.short); }); Object.values((E.ix || {}).sgg || {}).forEach(g => String(g.name || '').split(' ').forEach(n => { if (n.length > 2) { L.add(n); const b = n.replace(/(시|군|구)$/, ''); if (b.length > 1) L.add(b); } })); R.gnames = [...L].filter(Boolean); } return R; }
  async function calc0(q, E, eng) { return q.task === 'rank' ? (eng && eng.rank ? eng.rank(q, E) : rankOf(q, E)) : (eng && eng.price ? eng.price(q, E) : priceOf(q, E)); }
  const C = (q, k) => { const c = q.conds.find(x => x.k === k); return c ? c.v : null; }, guOf = (E, c) => (((E.ix || {}).sgg || {})[c] || {});
  const codesOf = (q, E) => q.rg.codes && q.rg.codes.length ? q.rg.codes.map(String) : Object.keys((E.ix || {}).sgg || {}).filter(c => guOf(E, c).sido === q.rg.name);
  async function files(q, E) { const codes = codesOf(q, E), T0 = TL(); if (T0 && T0.preRecent) await Promise.all(codes.map(c => Promise.resolve(T0.preRecent(c, p => Promise.resolve(E.loadAux(p)))).catch(() => null)));   /* 신고 중인 이번 달 계약도 */ const L = await Promise.all(codes.map(c => Promise.resolve(E.loadAux('price/' + c)).then(j => (j && j.units ? { c, j } : null)).catch(() => null))); return { codes, got: L.filter(Boolean), miss: codes.filter((c, i) => !L[i]) }; }
  const stateOf = (F, n) => (!F.got.length ? 'miss' : F.miss.length ? 'part' : n ? 'ok' : 'none');
  /** 순위: 계산은 asst-rank 그대로(순위 담당의 계산이 바뀌면 그대로 따라감). 다시 걸러 조건 밖 줄이 하나라도 있으면 버리지 않고 실패로 */
  async function rankOf(q, E) { const F = await files(q, E), n0 = { q, state: stateOf(F, 0), miss: F.miss, rows: [] }; if (!F.got.length) return n0;
    const units = F.got.flatMap(x => x.j.units), R = AR().rank(units, E.ix.months || [], E.M, { metric: q.metric, n: 5, codes: F.codes, dong: q.dong || '', aMin: C(q, 'area_min') || undefined, aMax: C(q, 'area_max') || undefined, pMin: C(q, 'price_min') || undefined, pMax: C(q, 'price_max') || undefined });
    const rows = (R.rows || []).slice(0, 5).map((d, i) => ({ no: i + 1, price: +d.price, area: +d.area, ppy: +d.ppy, at: String(d.at || ''), n: q.metric === 'vol' ? +d.cnt12 : +d.n6, pl: { k: 'apt', g: String(d.code), gu: guOf(E, d.code).name || '', d: d.dong, j: d.jibun || '', n: d.apt, b: d.band || '', a: +d.area } }));
    return { q, state: stateOf(F, rows.length), miss: F.miss, rows, total: +R.total || 0, codes: F.codes, from: R.from, to: R.to, unit: '곳' }; }
  /** 시세: 공개 실거래(직거래 포함, 해제 제외)의 기간 안 가운데값. 기간을 말하지 않았으면 3개월 */
  async function priceOf(q, E) { const F = await files(q, E), T = TL(); if (!F.got.length) return { q, state: 'miss', miss: F.miss, rows: [] };
    let all = F.got.flatMap(x => T.rowsOf('apt', x.j, null, x.c).map(r => Object.assign({ g: x.c }, r))); const to = all.reduce((m, r) => (r.date > m ? r.date : m), ''), months = C(q, 'months') || 3, from = to ? T.periodFrom(to, months) : '';
    if (q.dong) all = all.filter(r => nz(r.dong) === nz(q.dong)); let names = [];
    if (q.danji) { const eq = all.filter(r => nz(r.name) === nz(q.danji)), L = eq.length ? eq : all.filter(r => nz(r.name).indexOf(nz(q.danji)) >= 0); names = [...new Map(L.map(r => [[r.g, r.dong, r.jibun, r.name].join('|'), r])).values()]; if (names.length > 1) return { q, state: 'ask', rows: [], opts: names.slice(0, 5).map(r => ({ k: 'apt', g: r.g, gu: guOf(E, r.g).name || '', d: r.dong, j: r.jibun || '', n: r.name })) }; all = L; if (!names.length) return { q, state: F.miss.length ? 'part' : 'noname', miss: F.miss, rows: [] }; }
    const In = r => r.amt > 0 && !r.share && r.date >= from && r.date <= to && (C(q, 'area_min') == null || r.area >= C(q, 'area_min')) && (C(q, 'area_max') == null || r.area <= C(q, 'area_max')) && (C(q, 'price_min') == null || r.amt >= C(q, 'price_min')) && (C(q, 'price_max') == null || r.amt <= C(q, 'price_max')), L = all.filter(In), v = L.map(r => r.amt).sort((a, b) => a - b), med = v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : null;
    const nm = names[0]; return { q, state: stateOf(F, L.length), miss: F.miss, codes: F.codes, from, to, months, n: L.length, med, lo: v[0], hi: v[v.length - 1], areas: L.length ? [Math.min(...L.map(r => r.area)), Math.max(...L.map(r => r.area))] : null, src: L, rows: [], pl: nm ? { k: 'apt', g: nm.g, gu: guOf(E, nm.g).name || '', d: nm.dong, j: nm.jibun || '', n: nm.name } : null }; }

  /* ---------- 4. 값 번호 ---------- 이름·값·기간을 한 덩어리로만 줌(다른 줄의 이름과 값을 섞어 쓸 수 없음) */
  const whereOf = (q, R) => [q.rg.name && q.rg.sido && q.rg.name.indexOf(q.rg.sido) < 0 ? `${q.rg.sido} ${q.rg.name}` : q.rg.name, q.dong, R && R.pl ? R.pl.n : q.danji].filter(Boolean).join(' '), ymd6 = x => `${String(x).slice(0, 4)}.${String(x).slice(4, 6)}`;
  function cells(R) { const q = R.q, M = new Map(), put = (id, txt, o) => M.set(id, Object.assign({ id, txt }, o || {})), cs = q.conds.filter(c => c.k !== 'months').map(condSay).join(' · ');
    put('S', `${whereOf(q, R)} 아파트${cs ? ` 중 ${cs}` : ''}`, { k: 'scope' }); if (R.from) put('T', /^\d{8}$/.test(R.from) ? `${d8(R.from)}~${d8(R.to)} 계약` : `${ymd6(R.from)}~${ymd6(R.to)} 계약`, { k: 'period' });
    R.rows.forEach(r => put('R' + r.no, `${r.pl.gu} ${r.pl.d} ${r.pl.n} 전용 ${r.area}㎡ ${{ vol: `최근 1년 ${r.n}건`, pp: `전용 3.3㎡당 ${won(r.ppy)}` }[q.metric] || `약 ${won(r.price)}`}(${q.metric === 'vol' ? '거래 수' : `${ymd6(r.at)} · 6개월 ${r.n}건`})`, { k: 'row', row: r, pl: r.pl }));
    if (R.total) put('N', `${R.total.toLocaleString('ko-KR')}${R.unit}`, { k: 'total' });
    if (R.n) { put('M', `${won(R.med)}(거래 ${R.n.toLocaleString('ko-KR')}건)`, { k: 'med', pl: R.pl }); put('L', `${won(R.lo)}~${won(R.hi)}`, { k: 'range' }); } return M; }
  /** 기본 문장 — AI 글 없이도 완결 */
  function base(R) { const q = R.q, M = cells(R), v = id => `{${id}}`, car = q.conds.filter(c => c.from === 'carry'), lead = car.length ? `앞에서 말씀하신 조건(${car.map(condSay).join(' · ')})을 이어서 봤어요. ` : '', missS = R.miss && R.miss.length ? ` 시·군·구 ${R.miss.length}곳의 자료를 받지 못해 나머지로만 계산했어요.` : '';
    if (R.state === 'miss') return { lead, t: `${v('S')}의 거래 자료를 받지 못했어요. 거래가 없다는 뜻은 아니에요. 잠시 뒤 다시 물어봐 주세요.`, M }; if (R.state === 'ask') return { lead: '', t: `같은 이름의 단지가 여러 곳이에요. 어느 곳인가요? ${R.opts.map(o => `${o.gu} ${o.d} ${o.n}`).join(' · ')}`, M }; if (R.state === 'noname') return { lead: '', t: `${whereOf(Object.assign({}, q, { danji: '' }))}에서 '${q.danji}' 단지를 찾지 못했어요.`, M };
    if (q.task === 'rank') return { lead, M, t: R.rows.length ? `${v('S')} 가운데 ${METRICS[q.metric]} 곳은 ${v('R1')}이에요.\n\n${R.rows.map(r => `${r.no}. {R${r.no}}`).join('\n')}\n\n${v('T')} 기준이고, 견준 단지는 ${v('N')}이에요.${missS}` : `${v('S')}에서 순위를 매길 거래를 찾지 못했어요.${missS}` };
    return { lead, M, t: R.n ? `${v('S')}의 최근 거래 가운데값은 ${v('M')}이에요. 실제 거래는 ${v('L')} 사이였어요(${v('T')}).${missS}` : `${v('S')}에는 ${v('T')} 거래가 없어요.${missS}` }; }
  const fill = (s, M) => String(s).replace(/\{([A-Z]\d*)\}/g, (w, id) => (M.has(id) ? M.get(id).txt : w));
  /* ---------- 5. 되짚기 ---------- AI 글에서 쓰인 값 번호와 남은 글자를 보고 질문표와 같은지. 하나라도 다르면 기본 문장 */
  const ORDER = { hi: /(?<!비)싼|저렴|낮|최저|많|적/, lo: /비싼|비싸|높|최고|많|적/, vol: /비싼|비싸|싼|저렴|높|낮|최고가|최저/, pp: /(?<!비)싼|저렴|낮|최저|많|적/ };
  function retrace(text, R) { const q = R.q, M = cells(R), ids = [...String(text).matchAll(/\{([A-Z]\d*)\}/g)].map(m => m[1]), rest = String(text).replace(/\{[A-Z]\d*\}/g, '◇'), bad = [];
    ids.forEach(id => { if (!M.has(id)) bad.push(`없는 값 번호 ${id}`); }); if (ids.indexOf('S') < 0) bad.push('범위(S)를 말하지 않음'); if (ids.indexOf('T') < 0 && M.has('T')) bad.push('기간(T)을 말하지 않음');
    if (/[0-9０-９㎡%]|[일이삼사오육칠팔구십백천]+\s*(?:억|만|천만|위|건|곳|평|개월|년)|첫\s*번째|두\s*번째|세\s*번째|반\s*년/.test(rest)) bad.push('값 번호 밖의 숫자');
    if (/(특별시|광역시|특별자치|[가-힣]{2,}(?:시|군|구|동|읍|면)(?=\s|[은는이가의에]|$))/.test(rest.replace(/다시|동시|역시|혹시|잠시|필요시/g, ''))) bad.push('값 번호 밖의 지역 이름'); { const w = rest.split(/[^가-힣]+/).filter(Boolean); (R.gnames || []).forEach(g => { if (w.some(x => x.indexOf(g) === 0 && /^(?:$|시|군|구|도|은|는|이|가|의|에|도|와|과|랑|보다|처럼|쪽|권|지역|만|까지)/.test(x.slice(g.length)))) bad.push(`값 번호 밖의 지역 이름(${g})`); }); } R.rows.forEach(r => { const n = nz(r.pl.n); if (n.length > 1 && nz(rest).indexOf(n) >= 0) bad.push('값 번호 밖의 단지 이름'); }); if (/아파트|빌라|오피스텔|상가|토지|전세|월세/.test(rest)) bad.push('값 번호 밖의 종류·거래');
    if (q.task === 'rank') { if (ORDER[q.metric].test(rest)) bad.push('순서와 다른 말'); if (ids[ids.findIndex(x => /^R/.test(x))] !== 'R1' && R.rows.length) bad.push('첫 줄이 1위가 아님'); } else if (/비싼|비싸|싼|저렴|오르|올랐|내리|내렸|상승|하락|떨어/.test(rest)) bad.push('계산하지 않은 견줌'); if (/오르|올랐|내렸|상승|하락|떨어|전망|없어요|없습니다/.test(rest)) bad.push('계산하지 않은 주장');
    /* 계산한 줄 자체가 질문표의 범위 안인지(계산이 조건을 빠뜨린 경우도 여기서 걸림) */
    const S = trace(R); S.forEach(x => bad.push(x)); return { ok: !bad.length, bad, ids: [...new Set(ids)] }; }
  function trace(R) { const q = R.q, bad = [], cs = new Set((R.codes || []).map(String)), lim = (p, a, w) => { const g = k => C(q, k); if (g('price_max') != null && p > g('price_max')) bad.push(`${w} 금액이 상한 밖`); if (g('price_min') != null && p < g('price_min')) bad.push(`${w} 금액이 하한 밖`); if (g('area_max') != null && a > g('area_max') + 0.05) bad.push(`${w} 면적이 상한 밖`); if (g('area_min') != null && a < g('area_min') - 0.05) bad.push(`${w} 면적이 하한 밖`); };
    R.rows.forEach((r, i) => { const w = `${i + 1}째 줄`; if (!cs.has(r.pl.g)) bad.push(`${w} 지역이 범위 밖`); if (q.dong && nz(r.pl.d) !== nz(q.dong)) bad.push(`${w} 동이 범위 밖`); lim(r.price, r.area, w); const p = R.rows[i - 1], k = { hi: 'price', lo: 'price', vol: 'n', pp: 'ppy' }[q.metric]; if (p && (q.metric === 'lo' ? r[k] < p[k] : r[k] > p[k])) bad.push(`${w} 순서가 어긋남`); });
    (R.src || []).forEach(r => { if (!cs.has(r.g) || r.date < R.from || r.date > R.to) bad.push('거래가 범위 밖'); lim(r.amt, r.area, '거래'); }); return [...new Set(bad)]; }
  /** 완성된 답: AI 글(값 번호)이 되짚기를 지나면 그것, 아니면 기본 문장. 계산 자체가 범위 밖이면 숫자를 내지 않음 */
  function answer(R, aiText) { const B = base(R), tr = trace(R); if (tr.length) return { ok: false, by: 'stop', bad: tr, text: '계산 결과가 말씀하신 조건과 맞지 않아 숫자를 보여 드리지 않았어요. 다시 한번 물어봐 주세요.', places: [] };
    const V = aiText && /^(ok|part)$/.test(R.state) && (R.rows.length || R.n) ? retrace(aiText, R) : null, use = V && V.ok ? aiText + (R.miss && R.miss.length ? `\n\n시·군·구 ${R.miss.length}곳의 자료를 받지 못해 나머지로만 계산했어요.` : '') : B.t, ids = [...String(use).matchAll(/\{([A-Z]\d*)\}/g)].map(m => m[1]);
    return { ok: true, by: V && V.ok ? 'ai' : 'base', bad: V && !V.ok ? V.bad : [], text: B.lead + fill(use, B.M), places: [...new Map(ids.map(i => B.M.get(i)).filter(c => c && c.pl).map(c => [c.id, c.pl])).values()] }; }
  const API = { SCHEMA, check, calc, cells, base, retrace, trace, answer, condSay, won };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; root.JDJ_ONEPATH = API;
})(typeof window !== 'undefined' ? window : globalThis);
