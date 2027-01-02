/* 한 길(one-path) — 질문표 → 모순 검사 → 계산 → 값 번호 글 → 되짚기. 대표 2027-01-02 '이런 오답이 나오지 않도록 알고리즘을 만들어야지'.
   지금 범위: 아파트 매매 순위(hi·lo·vol·pp)와 시세(지역·동·단지). 아직 화면에 연결하지 않음(부르는 곳 없음).
   원칙: ① 조건마다 이번 말의 글 조각이 있어야 함 ② 코드는 조건을 넣지도 지우지도 않고 되돌려 줌 ③ 사실(숫자·이름·기간·범위·순서)은 모두 계산 결과로 코드가 씀. AI 는 글을 쓰지 않고 정해진 말투와 다음 질문만 고름(금지 낱말 목록으로는 새 표현의 거짓 주장을 못 막음 — 1/2 검토 반례) ④ 계산한 줄이 질문표의 조건 밖이면 숫자를 내지 않음.
   값 모음의 부동산 식별 칸(pl)은 assets/place-link.js 와 같은 이름: { k, g, gu, d, j, n, b, a } */
(function (root) {
  'use strict';
  const req = f => (typeof require === 'function' ? require(f) : null), dep = (g, f) => root[g] || req(f);
  const GC = () => dep('JDJ_GUIDE_CORE', './guide-core.js'), AQ = () => dep('JDJ_AREQ', './asst-req.js'), AP = () => dep('JDJ_APERIOD', './asst-period.js'), AR = () => dep('JDJ_ARANK', './asst-rank.js'), TL = () => dep('JDJ_TLIST', './trade-list.js');
  const nz = x => String(x == null ? '' : x).replace(/[\s,.·?!~'"‘’“”()]/g, '');
  const TASKS = ['rank', 'price'], KINDS = ['apt'], DEALS = ['sale'], METRICS = { hi: '최근 거래가가 높은', lo: '최근 거래가가 낮은', vol: '최근 1년 거래가 많은', pp: '전용 3.3㎡당 가격이 높은' };
  const CONDS = { price_max: 'money', price_min: 'money', area_min: 'area', area_max: 'area', months: 'months' }, DEF = { kind: 'apt', deal: 'sale' };
  const won = v => { const m = Math.round(+v || 0), e = Math.floor(m / 1e4), r = m % 1e4; return (e ? `${e}억${r ? ' ' : ''}` : '') + (r || !e ? `${r.toLocaleString('ko-KR')}만` : '') + ' 원'; }, d8 = x => `${String(x).slice(0, 4)}.${String(x).slice(4, 6)}.${String(x).slice(6, 8)}`;
  const condSay = c => ({ price_max: `${won(c.v)} ${c.ex ? '미만' : '이하'}`, price_min: `${won(c.v)} ${c.ex ? '초과' : '이상'}`, area_min: `전용 ${c.v}㎡ ${c.ex ? '초과' : '이상'}`, area_max: `전용 ${c.v}㎡ ${c.ex ? '미만' : '이하'}`, months: c.v % 12 ? `최근 ${c.v}개월` : `최근 ${c.v / 12}년` })[c.k];

  /* ---------- 1. 질문표 ----------
     { task, metric, place:{v,said}, danji:{v,said}, kind:{v,said}, deal:{v,said}, metric_said, conds:[{k,v,said,from:'now'|'carry'}], off:[{said}], carry_said }
     off: 이번 말에 있지만 조건으로 쓰지 않는 금액·면적·기간(물린 조건 등). 이번 말의 모든 금액·면적·기간은 conds 나 off 에 한 번은 있어야 함 */
  const SCHEMA = { task: TASKS, metric: Object.keys(METRICS), kind: KINDS, deal: DEALS, conds: Object.keys(CONDS) };
  const monthsIn = x => { const P = AP(); return P ? P.read(/최근|지난/.test(x) ? x : `최근 ${x}`).months : []; }, moneyIn = x => { const G = GC(); return G.moneys(G.spokenFix ? G.spokenFix(String(x)).text : String(x)).filter(m => +m.v > 0).map(m => +m.v); };
  /** 이 글 조각만 읽어 그 조건의 값이 되는지 — 방향(이상·이하)도 조각 안에 있어야 함 */
  function valueOf(c) { const s = String(c.said || ''), nt = /(안\s*넘|넘지\s*(?:않|못|말))/.test(s), up = !nt && /이상|초과|넘|부터/.test(s), dn = nt || /이하|미만|까지|이내|안쪽|아래/.test(s), v = +c.v; if (/(말고|아니|빼고|제외|없이|상관|무시)/.test(s)) return false;
    if (CONDS[c.k] === 'money') return moneyIn(s).indexOf(v) >= 0 && (c.k === 'price_max' ? dn && !up : up && !dn);
    if (CONDS[c.k] === 'months') return monthsIn(s).indexOf(v) >= 0;
    const S = AQ().areasOf(s, 'apt'); return S.some(z => c.k === 'area_min' ? z.lo > 0 && Math.abs(z.lo - v) < 0.01 : z.hi > 0 && Math.abs(z.hi - v) < 0.01); }
  /** 경계가 빠지는 말(미만·초과)인지 — 조각에서만 */
  const exOf = c => (/_max$/.test(c.k) ? /미만|안\s*되|못\s*되/ : /초과|넘(?!지)/).test(String(c.said || ''));
  /* 칸의 값과 글자가 같은 뜻인지: 그 값을 부르는 이름이 조각에 있고, 다른 값을 부르는 이름은 없어야 함 */
  const WORDS = { kind: { apt: /아파트/, villa: /빌라|연립|다세대/, offi: /오피스텔/, house: /단독|다가구|주택/, shop: /상가|점포/, building: /건물|빌딩/, land: /토지|땅|임야/, factory: /공장|창고/, presale: /분양권|입주권/ }, deal: { sale: /매매|사고|살\s|구입|매수/, jeonse: /전세/, wolse: /월세/ },
    metric: { hi: /(?<!평당\s*)(비싼|비싸|최고|높)/, lo: /(?<!비)싼|(?<!비)싸|저렴|최저|낮/, vol: /거래\s*(량|가|이)?\s*(가장\s*|제일\s*)?많|거래량|활발/, pp: /평당|3\.3\s*㎡/ } };
  const same = (k, v, said) => { const W = WORDS[k], s = String(said || ''); if (/(말고|아니고|아니라|빼고|제외)/.test(s)) return false; const pp = k === 'metric' && W.pp.test(s); if (!W[v] || !W[v].test(s)) return false; if (pp) return v === 'pp' && !W.lo.test(s); return !Object.keys(W).some(x => x !== v && W[x].test(s)); };
  /* 이번 말에 다른 종류·거래·순서를 부르는 말이 있는데 질문표가 말하지 않은 것 */
const other = (k, v, t) => { const W = WORDS[k], hit = x => { const g = new RegExp(x === 'house' ? '단독|다가구' : W[x].source, 'g'); let m, n = 0; while ((m = g.exec(String(t))) && n++ < 20) if (!cutAfter(t, [m.index, m.index + m[0].length])) return m[0]; return ''; };
    if (k === 'metric') { if (v === 'pp') return [hit('lo'), hit('vol')].filter(Boolean); if (hit('pp')) return [hit('pp')]; }
    return Object.keys(W).filter(x => x !== v && !(k === 'deal' && x === 'sale')).map(hit).filter(Boolean); };
  /** 이번 말에 있는 금액·면적·기간 글자 자리 — 질문표가 빠뜨린 것이 없는지 세는 데만 씀(뜻은 판단하지 않음) */
  function tokens(t) { const G = GC(), out = [], s = String(t); G.moneys(s).forEach(m => { if (+m.v > 0) out.push([m.i, m.i + String(m.s || '').length]); }); AQ().areasOf(s, 'apt').forEach(z => { const i = s.indexOf(z.said); if (i >= 0) out.push([i, i + z.said.length]); }); (AP().read(s).hits || []).forEach(h => out.push([h.i, h.end])); return out; }
  const spanOf = (t, said) => { const s = String(said || '').trim(), i = s ? String(t).indexOf(s) : -1; return i < 0 ? null : [i, i + s.length]; };
  /* 글 조각 바로 뒤에 그 조각을 물리는 말이 붙었으면 그 조각만으로는 출처가 못 됨('5억 이하' + ' 말고') */
  const cutAfter = (t, sp) => /^\s*(?:짜리|조건|제한|거래|아파트)?\s*(?:은|는|이|가|을|를)?\s*(?:말고|아니|빼고|제외|없이|상관\s*없|무시)/.test(String(t).slice(sp[1], sp[1] + 14));
  /* 이어받는 말이 될 수 없는 것: 부탁·물음말·조사뿐인 조각 */
  const FILL = /(알려|보여|찾아|골라|추천|말해|어디|어때|어떤|얼마|무엇|뭐|뭔|누구|인가요|인지|이야|예요|에요|있어|있나|있는|해줘|해주세요|주세요|줘|에서|에는|으로|좀|요|지|은|는|이|가|을|를|의|에|도|로|그럼|그리고|아파트|시세|순위|가격|집|곳)/g;
  /* 푸는 말과 칸은 같은 것을 가리켜야 함. 여러 칸을 한꺼번에 풀려면 '둘 다·모두·조건 없이'라고 말해야 함 */
  const FREEW = { price: /(예산|금액|가격|값|돈|억|만\s*원)/, area: /(면적|평수|평형|크기|넓이|㎡|평)/, months: /(기간|날짜|개월|년)/ }, freeFor = o => { const W = FREEW[String(o.k).split('_')[0]], s = String(o.said || ''); return !!W && (W.test(s) || (/(둘\s*다|모두|전부|다\s*(?:풀|빼)|조건)/.test(s) && !Object.values(FREEW).some(w => w.test(s)))); };
  function check(f, turn) { const t = String(turn.t || ''), prev = turn.prev || null, back = [], used = [], no = (k, why) => back.push({ k, why });
    if (!f || TASKS.indexOf(f.task) < 0) return { ok: false, back: [{ k: 'task', why: '할 일은 rank(순위)·price(시세) 중 하나예요' }] };
    const src = (k, o, opt) => { if (!o || o.v == null) return null; const sp = spanOf(t, o.said); if (!sp) { no(k, `'${String(o.said || '').slice(0, 40)}'은(는) 이번 말에 없어요`); return null; } if (!(opt && opt.keep) && cutAfter(t, sp)) { no(k, `'${o.said}' 바로 뒤에서 이 조건을 물렸어요`); return null; } used.push(sp); return o.v; };
    const numUsed = []; const q = { task: f.task, kind: DEF.kind, deal: DEF.deal, conds: [], from: {} };
    if (f.kind) { const v = src('kind', f.kind); if (v && !same('kind', v, f.kind.said)) no('kind', `'${f.kind.said}'은(는) 그 종류를 말한 글자가 아니에요`); else if (v && KINDS.indexOf(v) < 0) no('kind', '아직 아파트만 이 길로 답해요'); } if (f.deal) { const v = src('deal', f.deal); if (v && !same('deal', v, f.deal.said)) no('deal', `'${f.deal.said}'은(는) 그 거래를 말한 글자가 아니에요`); else if (v && DEALS.indexOf(v) < 0) no('deal', '아직 매매만 이 길로 답해요'); }
    ['kind', 'deal'].forEach(k => { const o = other(k, q[k], t); if (o.length) no(k, `이번 말에 '${o[0]}'이(가) 있어요 — 이 길은 아파트 매매만 답해요`); });
    /* 대상: 이름 글자가 그 조각 안에 있어야 함 */
    if (f.place) { const v = src('place', f.place); if (v) { const rg = turn.ix && AR().regionOf(String(f.place.said), turn.ix); if (!rg) no('place', `'${f.place.said}'에서 지역을 읽지 못했어요`); else if (rg.kind === 'amb') no('place', `같은 이름의 지역이 여러 곳이에요: ${rg.cands.slice(0, 4).map(c => c.sido + ' ' + c.name).join(' · ')}`); else { q.rg = rg; q.from.place = 'now'; } } }
    if (f.dong) { const v = src('dong', f.dong); if (v && nz(f.dong.said).indexOf(nz(v)) < 0) no('dong', '동 이름이 이번 말의 글자와 달라요'); else if (v) q.dong = String(v); }
    if (f.danji) { const v = src('danji', f.danji); if (v && nz(f.danji.said).indexOf(nz(v)) < 0) no('danji', '단지 이름이 이번 말의 글자와 달라요'); else if (v) q.danji = String(v); }
    let metricNow = false; if (f.task === 'rank') { if (!METRICS[f.metric]) no('metric', `순서는 ${Object.keys(METRICS).join('·')} 중 하나예요`); else if (f.metric_said) { if (src('metric', { v: f.metric, said: f.metric_said }) && !same('metric', f.metric, f.metric_said)) no('metric', `'${f.metric_said}'은(는) ${METRICS[f.metric]} 순서를 말한 글자가 아니에요`); { const o = other('metric', f.metric, t); if (o.length) no('metric', `이번 말에 다른 순서 '${o[0]}'도 있어요`); } metricNow = true; q.metric = f.metric; } }
    /* 조건: 이번 말의 조각에서 나왔거나, 앞 질문표에 같은 조건이 있고 이번 말에 이어받는 조각이 있어야 함 */
    const nowC = (f.conds || []).filter(c => c && c.from !== 'carry'), carC = (f.conds || []).filter(c => c && c.from === 'carry');
    nowC.forEach(c => { if (!CONDS[c.k]) return no(c.k, '모르는 조건이에요'); const n0 = back.length; src(c.k, c); if (back.length > n0) return; if (tokens(c.said).length > 1) return no(c.k, `'${c.said}'에 조건이 둘 이상 있어요 — 조건마다 따로 적으세요`); if (valueOf(c)) numUsed.push(spanOf(t, c.said)); else return no(c.k, `'${c.said}'에서 ${condSay(c)}이(가) 나오지 않아요`); q.conds.push({ k: c.k, v: +c.v, from: 'now', ex: exOf(c) ? 1 : 0 }); });
    (f.off || []).forEach(o => { const sp = spanOf(t, o && o.said); if (!sp) return no('off', `'${String(o && o.said).slice(0, 30)}'은(는) 이번 말에 없어요`);
      const tail = /^\s*(?:원|만)?\s*(?:이하|이상|미만|초과|까지|이내|넘는|안\s*넘는)?/.exec(t.slice(sp[1]))[0].length, in0 = /(말고|빼고|제외|상관\s*없이|아니고|아니라)\s*$/.test(o.said); if (!in0 && !cutAfter(t, [sp[0], sp[1] + tail])) return no('off', `'${o.said}'은(는) 이번 말에서 물린 적이 없는 조건이에요 — conds 에 넣으세요`); used.push(sp); numUsed.push([sp[0], sp[1] + tail]); });
    (f.free || []).forEach(o => { if (!spanOf(t, o && o.said) || !/(상관|무관|없이|빼고|말고|풀)/.test(o.said)) no('free', `'${String(o && o.said).slice(0, 30)}'은(는) 조건을 푸는 말이 아니에요`); else if (!freeFor(o)) no('free', `'${o.said}'은(는) ${String(o.k).split('_')[0] === 'price' ? '금액' : String(o.k).split('_')[0] === 'area' ? '면적' : '기간'}을 푼 말이 아니에요`); else used.push(spanOf(t, o.said)); });
    const needCarry = carC.length || (f.task === 'rank' && !metricNow) || (!q.rg && !f.place);
    if (needCarry) { const sp = spanOf(t, f.carry_said); let okC = false;
      if (!prev) no('carry', '이어받을 앞 질문이 없어요'); else if (!sp) no('carry', '앞 조건을 이어 달라고 한 이번 말의 글자를 carry_said 에 넣으세요. 없으면 앞 조건을 빼세요');
      else if (cutAfter(t, sp) || /(말고|아니|빼고|제외|없이|상관\s*없|무시|전체|모든|새로)/.test(f.carry_said)) no('carry', `'${f.carry_said}'은(는) 앞 조건을 푸는 말이에요`);
      else { const over = used.some(u => u[0] < sp[1] && sp[0] < u[1]); let rest = String(t); used.slice().sort((a, b) => b[0] - a[0]).forEach(u => { rest = rest.slice(0, u[0]) + ' ' + rest.slice(u[1]); }); const only = !nz(rest).replace(FILL, '') && !metricNow && !nowC.length && !/시세|순위|가격|얼마/.test(rest);   /* 대상만 말함 */
        okC = only || (!over && nz(f.carry_said).replace(FILL, '').length >= 1); if (!okC) no('carry', `'${f.carry_said}'은(는) 앞 조건을 이어 달라는 말로 볼 수 없어요. 새 질문이면 앞 조건을 빼세요`); }
      if (okC) { used.push(sp); if (f.task === 'rank' && !metricNow) { const mw = Object.keys(WORDS.metric).find(x => WORDS.metric[x].test(t)); if (mw) no('metric', '이번 말에 순서가 있어요 — metric_said 에 그 글자를 적으세요'); else if (prev.metric && prev.metric === f.metric) { q.metric = f.metric; q.from.metric = 'carry'; } else no('metric', '앞 질문의 순서와 달라요'); }
        if (!f.place && !q.rg) { if (prev.rg) { q.rg = prev.rg; q.from.place = 'carry'; if (!q.danji && !f.danji && prev.danji && f.task === 'price') q.danji = prev.danji; } else no('place', '지역을 이어받을 앞 질문이 없어요'); }
        carC.forEach(c => { const p = (prev.conds || []).find(x => x.k === c.k && +x.v === +c.v); if (!p) return no(c.k, '앞 질문에 없던 조건이에요'); q.conds.push({ k: c.k, v: +c.v, from: 'carry', ex: p.ex || 0 }); }); } }
    /* 이어받기 기준(1/2 확정): 이어받는 질문이면 앞 질문표의 조건을 빠짐없이 — 이번에 바꿨거나(conds) 푼 것(free: [{k, said}])만 뺌 */
    if (needCarry && prev) (prev.conds || []).forEach(p => { const ty = p.k.split('_')[0]; if (!q.conds.some(c => c.k.split('_')[0] === ty && (c.from === 'now' || (c.k === p.k && c.v === p.v))) && !(f.free || []).some(o => o && String(o.k).split('_')[0] === ty)) no('carry', `앞에서 말한 조건 '${condSay(p)}'을(를) 빠뜨렸어요 — 이어받거나(from carry), 이번에 풀었으면 free 에 그 글자를 적으세요`); });
    /* 이번 말의 금액·면적·기간이 모두 질문표 어딘가에 있는지 */
    tokens(t).forEach(k => { if (!numUsed.some(u => u[0] <= k[0] && u[1] >= k[1])) no('miss', `이번 말의 '${t.slice(k[0], k[1])}'이(가) 질문표에 없어요 — 조건이면 conds, 쓰지 않는 말이면 off 에 적으세요`); });
    /* ---------- 2. 모순(칸 사이 규칙표) ---------- */
    const g = k => { const L = q.conds.filter(c => c.k === k); if (L.length > 1) no(k, '같은 조건이 두 번 있어요'); return L[0] && L[0].v; };
    RULES.forEach(r => { const m = r(q, g); if (m) no('rule', m); });
    return back.length ? { ok: false, back } : { ok: true, q }; }
  const RULES = [(q, g) => g('price_min') != null && g('price_max') != null && g('price_min') > g('price_max') ? '가격 하한이 상한보다 커요' : '', (q, g) => g('area_min') != null && g('area_max') != null && g('area_min') > g('area_max') ? '면적 하한이 상한보다 커요' : '', q => q.task === 'rank' && q.danji ? '순위는 지역에서 매겨요 — 단지 하나면 price 로' : '', q => !q.rg ? '지역이 없어요' : '', (q, g) => g('months') != null && !(g('months') >= 1 && g('months') <= 24) ? '기간은 1~24개월까지 계산해요' : '', (q, g) => q.task === 'rank' && g('months') != null ? '순위의 기간은 아직 바꿀 수 없어요(최근 6개월 거래로 매겨요)' : '', q => q.task === 'rank' && q.metric === 'vol' && q.conds.length ? '거래 많은 순위에는 금액·면적 조건을 아직 걸 수 없어요' : ''];

  /* ---------- 3. 계산 ---------- 상태 state: ok 확인 · part 일부만 받음 · miss 자료를 못 받음 · none 모두 읽었고 거래 없음 */
  async function calc(q, E, eng) { return q.task === 'rank' ? (eng && eng.rank ? eng.rank(q, E) : rankOf(q, E)) : (eng && eng.price ? eng.price(q, E) : priceOf(q, E)); }
  const C = (q, k) => { const c = q.conds.find(x => x.k === k); if (!c) return null; const d = /^price/.test(k) ? 1 : 0.001; return c.ex ? (/_max$/.test(k) ? c.v - d : c.v + d) : c.v; }, guOf = (E, c) => (((E.ix || {}).sgg || {})[c] || {});
  const codesOf = (q, E) => q.rg.codes && q.rg.codes.length ? q.rg.codes.map(String) : Object.keys((E.ix || {}).sgg || {}).filter(c => guOf(E, c).sido === q.rg.name);
  async function files(q, E) { const codes = codesOf(q, E), T0 = TL(); if (T0 && T0.preRecent) await Promise.all(codes.map(c => Promise.resolve(T0.preRecent(c, p => Promise.resolve(E.loadAux(p)))).catch(() => null)));   /* 신고 중인 이번 달 계약도 */ const L = await Promise.all(codes.map(c => Promise.resolve(E.loadAux('price/' + c)).then(j => (j && Array.isArray(j.units) && j.units.some(u => Array.isArray(u) && String(u[0]) === String(c) && u[1] && u[2] && +u[4] > 0 && Array.isArray(u[6]) && u[6].length > 0 && u[7] != null && Array.isArray(u[11])) ? { c, j } : null)).catch(() => null))); /* 단지가 하나도 없는 파일은 '거래 없음'의 증거가 아니라 확인하지 못한 것 */ return { codes, got: L.filter(Boolean), miss: codes.filter((c, i) => !L[i]) }; }
  const stateOf = (F, n) => (!F.got.length ? 'miss' : F.miss.length ? 'part' : n ? 'ok' : 'none');
  /** 순위: 계산은 asst-rank 그대로(순위 담당의 계산이 바뀌면 그대로 따라감). 다시 걸러 조건 밖 줄이 하나라도 있으면 버리지 않고 실패로 */
  const backYm = (ym, n) => { const d = new Date(Date.UTC(+String(ym).slice(0, 4), +String(ym).slice(4, 6) - 1 - n, 1)); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
  async function rankOf(q, E) { const F = await files(q, E), n0 = { q, state: stateOf(F, 0), miss: F.miss, rows: [] }; if (!F.got.length) return n0;
    const units = F.got.flatMap(x => x.j.units), R = AR().rank(units, E.ix.months || [], E.M, { metric: q.metric, n: 5, codes: F.codes, dong: q.dong || '', aMin: C(q, 'area_min') || undefined, aMax: C(q, 'area_max') || undefined, pMin: C(q, 'price_min') || undefined, pMax: C(q, 'price_max') || undefined });
    const rows = (R.rows || []).slice(0, 5).map((d, i) => ({ no: i + 1, price: +d.price, area: +d.area, ppy: +d.ppy, at: String(d.at || ''), n: q.metric === 'vol' ? +d.cnt12 : +d.n6, pl: { k: 'apt', g: String(d.code), gu: guOf(E, d.code).name || '', d: d.dong, j: d.jibun || '', n: d.apt, b: d.band || '', a: +d.area } }));
    return { q, state: stateOf(F, rows.length), miss: F.miss, rows, total: +R.total || 0, codes: F.codes, from: q.metric === 'vol' ? backYm(R.to, 11) : R.from, to: R.to, unit: '곳' }; }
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
    R.rows.forEach(r => put('R' + r.no, `${r.pl.gu} ${r.pl.d} ${r.pl.n}${q.metric === 'vol' ? '' : ` 전용 ${r.area}㎡`} ${{ vol: `최근 1년 ${r.n}건`, pp: `전용 3.3㎡당 ${won(r.ppy)}` }[q.metric] || `약 ${won(r.price)}`}${q.metric === 'vol' ? '' : `(${ymd6(r.at)} · 6개월 ${r.n}건)`}`, { k: 'row', row: r, pl: r.pl }));
    if (R.total) put('N', `${R.total.toLocaleString('ko-KR')}${R.unit}`, { k: 'total' });
    if (R.n) { put('M', `${won(R.med)}(거래 ${R.n.toLocaleString('ko-KR')}건)`, { k: 'med', pl: R.pl }); put('L', `${won(R.lo)}~${won(R.hi)}`, { k: 'range' }); } return M; }
  /** 기본 문장 — AI 글 없이도 완결 */
  function base(R) { const q = R.q, M = cells(R), v = id => `{${id}}`, car = q.conds.filter(c => c.from === 'carry'), lead = car.length ? `앞에서 말씀하신 조건(${car.map(condSay).join(' · ')})을 이어서 봤어요. ` : '', missS = R.miss && R.miss.length ? ` 시·군·구 ${R.miss.length}곳의 자료를 받지 못해 나머지로만 계산했어요.` : '';
    if (R.state === 'miss') return { lead, t: `${v('S')}의 거래 자료를 받지 못했어요. 거래가 없다는 뜻은 아니에요. 잠시 뒤 다시 물어봐 주세요.`, M }; if (R.state === 'ask') return { lead: '', t: `같은 이름의 단지가 여러 곳이에요. 어느 곳인가요? ${R.opts.map(o => `${o.gu} ${o.d} ${o.n}`).join(' · ')}`, M }; if (R.state === 'noname') return { lead: '', t: `${whereOf(Object.assign({}, q, { danji: '' }))}에서 '${q.danji}' 단지를 찾지 못했어요.`, M };
    if (q.task === 'rank') return { lead, M, t: R.rows.length ? `${v('S')} 가운데 ${METRICS[q.metric]} 곳은 ${v('R1')}이에요.\n\n${R.rows.map(r => `${r.no}. {R${r.no}}`).join('\n')}\n\n${v('T')} 기준이고, 견준 단지는 ${v('N')}이에요.${missS}` : `${v('S')}에서 순위를 매길 거래를 찾지 못했어요.${missS}` };
    return { lead, M, t: R.n ? `${v('S')}의 최근 거래 가운데값은 ${v('M')}이에요. 실제 거래는 ${v('L')} 사이였어요(${v('T')}).${missS}` : `${v('S')}에는 ${v('T')} 거래가 없어요.${missS}` }; }
  const fill = (s, M) => String(s).replace(/\{([A-Z]\d*)\}/g, (w, id) => (M.has(id) ? M.get(id).txt : w));
  /* ---------- 5. 되짚기 ---------- 계산한 줄 자체가 질문표의 범위 안인지(계산이 조건을 빠뜨린 경우도 여기서 걸림) */
  function trace(R) { const q = R.q, bad = [], cs = new Set((R.codes || []).map(String)), lim = (p, a, w) => { const g = k => C(q, k); if (g('price_max') != null && p > g('price_max')) bad.push(`${w} 금액이 상한 밖`); if (g('price_min') != null && p < g('price_min')) bad.push(`${w} 금액이 하한 밖`); if (g('area_max') != null && a > g('area_max') + 0.0001) bad.push(`${w} 면적이 상한 밖`); if (g('area_min') != null && a < g('area_min') - 0.0001) bad.push(`${w} 면적이 하한 밖`); };
    R.rows.forEach((r, i) => { const w = `${i + 1}째 줄`; if (!cs.has(r.pl.g)) bad.push(`${w} 지역이 범위 밖`); if (q.metric === 'vol' ? !(r.n > 0) : !(r.price > 0 && r.area > 0 && r.ppy > 0)) bad.push(`${w} 값이 비었음`); if (q.dong && nz(r.pl.d) !== nz(q.dong)) bad.push(`${w} 동이 범위 밖`); if (q.metric !== 'vol') lim(r.price, r.area, w); const p = R.rows[i - 1], k = { hi: 'price', lo: 'price', vol: 'n', pp: 'ppy' }[q.metric]; if (p && (q.metric === 'lo' ? r[k] < p[k] : r[k] > p[k])) bad.push(`${w} 순서가 어긋남`); });
    (R.src || []).forEach(r => { if (!cs.has(r.g) || r.date < R.from || r.date > R.to) bad.push('거래가 범위 밖'); lim(r.amt, r.area, '거래'); }); return [...new Set(bad)]; }
  /* AI 가 고르는 것: 말투(open)와 다음에 물어볼 것(next). 정해진 것 밖이면 기본값 — 글을 보내도 쓰지 않음 */
  const OPEN = { plain: '', warm: '궁금하셨던 내용을 찾아봤어요. ', brief: '' }, NEXT = { none: '', area84: '전용 84㎡끼리만 견줘 볼까요?', trades: '이 단지의 최근 거래를 차례로 보여 드릴까요?', lower: '값이 낮은 순으로도 볼까요?', year: '최근 1년으로 넓혀 볼까요?' };
  const nextOk = (R, n) => (n === 'area84' ? !R.q.conds.some(c => /^area/.test(c.k)) : n === 'lower' ? R.q.task === 'rank' && R.q.metric === 'hi' : n === 'year' ? R.q.task === 'price' && R.months !== 12 : n === 'trades' ? R.rows.length > 0 || !!R.pl : n === 'none');
  function answer(R, pick) { const B = base(R), tr = trace(R); if (tr.length) return { ok: false, by: 'stop', bad: tr, text: '계산 결과가 말씀하신 조건과 맞지 않아 숫자를 보여 드리지 않았어요. 다시 한번 물어봐 주세요.', places: [] };
    const p = pick && typeof pick === 'object' ? pick : {}, good = /^(ok|part)$/.test(R.state) && (R.rows.length || R.n), open = good && OPEN[p.open] ? OPEN[p.open] : '', next = good && NEXT[p.next] && nextOk(R, p.next) ? `\n\n${NEXT[p.next]}` : '', body = p.open === 'brief' && R.rows.length ? B.t.split('\n\n').filter((x, i) => i !== 1).join('\n\n') : B.t, ids = [...body.matchAll(/\{([A-Z]\d*)\}/g)].map(m => m[1]);
    return { ok: true, by: 'code', bad: [], text: open + B.lead + fill(body, B.M) + next, places: [...new Map(ids.map(i => B.M.get(i)).filter(c => c && c.pl).map(c => [c.id, c.pl])).values()] }; }
  const API = { SCHEMA, check, calc, cells, base, trace, OPEN, NEXT, answer, condSay, won };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; root.JDJ_ONEPATH = API;
})(typeof window !== 'undefined' ? window : globalThis);
