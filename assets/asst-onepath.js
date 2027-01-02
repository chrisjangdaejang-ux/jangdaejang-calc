/* 한 길(one-path) — 질문표 → 모순 검사 → 계산 → 값 번호 글 → 되짚기. 대표 2027-01-02 '이런 오답이 나오지 않도록 알고리즘을 만들어야지'.
   범위: 모든 부동산 종류 × 매매·전세·월세의 순위·시세·거래 목록·거래 수·지역 비교, 아파트·빌라·오피스텔 전세가율. 화면에서는 켰을 때만(E.onepath, 기본 꺼짐).
   계산: 순위는 deal-rank.js collect, 나머지는 같은 거래 줄(trade-list.js loadRows) — 계산을 따로 두지 않음.
   원칙: ① 조건마다 이번 말의 글 조각이 있어야 함 ② 코드는 조건을 넣지도 지우지도 않고 되돌려 줌 ③ 사실(숫자·이름·기간·범위·순서)은 모두 계산 결과로 코드가 씀. AI 는 글을 쓰지 않고 정해진 말투와 다음 질문만 고름(금지 낱말 목록으로는 새 표현의 거짓 주장을 못 막음 — 1/2 검토 반례) ④ 계산한 줄이 질문표의 조건 밖이면 숫자를 내지 않음.
   값 모음의 부동산 식별 칸(pl)은 assets/place-link.js 와 같은 이름: { k, g, gu, d, j, n, b, a } */
(function (root) {
  'use strict';
  const req = f => (typeof require === 'function' ? require(f) : null), dep = (g, f) => root[g] || req(f);
  const GC = () => dep('JDJ_GUIDE_CORE', './guide-core.js'), AQ = () => dep('JDJ_AREQ', './asst-req.js'), AP = () => dep('JDJ_APERIOD', './asst-period.js'), AR = () => dep('JDJ_ARANK', './asst-rank.js'), DR = () => dep('JDJ_DEALRANK', './deal-rank.js'), TL = () => dep('JDJ_TLIST', './trade-list.js');
  const nz = x => String(x == null ? '' : x).replace(/[\s,.·?!~'"‘’“”()]/g, '');
  const TASKS = ['rank', 'price', 'list', 'count', 'ratio'], KINDS = ['apt', 'villa', 'offi', 'house', 'shop', 'building', 'factory', 'land', 'presale'], DEALS = ['sale', 'jeonse', 'wolse'], HOMES = ['apt', 'villa', 'offi', 'house'];
  const KT = { apt: '아파트', villa: '빌라', offi: '오피스텔', house: '단독·다가구', shop: '상가·사무실', building: '건물', factory: '공장·창고', land: '땅', presale: '분양권·입주권', '': '집' }, DT = { sale: '매매', jeonse: '전세', wolse: '월세' }, VT = { sale: '계약 금액', jeonse: '전세 보증금', wolse: '월세' };
  const UN = { apt: '전용', villa: '전용', offi: '전용', presale: '전용', shop: '전용', land: '토지', house: '대지', building: '대지', factory: '대지', '': '전용' }, METRICS = { hi: '가장 높은', lo: '가장 낮은', pp: '3.3㎡당 값이 가장 높은', pplo: '3.3㎡당 값이 가장 낮은', vol: '거래가 가장 많은' };
  const metricSay = q => (q.metric === 'hi' || q.metric === 'lo' ? `${VT[q.deal]}${q.deal === 'sale' ? '이' : q.deal === 'jeonse' ? '이' : '가'} ${METRICS[q.metric]}` : /^pp/.test(q.metric) ? `${UN[q.kind]} ${METRICS[q.metric]}` : METRICS[q.metric]);
  const CONDS = { price_max: 'money', price_min: 'money', area_min: 'area', area_max: 'area', months: 'months', year: 'year' }, DEF = { kind: 'apt', deal: 'sale' };
  const won = v => { const m = Math.round(+v || 0), e = Math.floor(m / 1e4), r = m % 1e4; return (e ? `${e}억${r ? ' ' : ''}` : '') + (r || !e ? `${r.toLocaleString('ko-KR')}만` : '') + ' 원'; }, d8 = x => `${String(x).slice(0, 4)}.${String(x).slice(4, 6)}.${String(x).slice(6, 8)}`;
  const condSay = c => ({ price_max: `${won(c.v)} ${c.ex ? '미만' : '이하'}`, price_min: `${won(c.v)} ${c.ex ? '초과' : '이상'}`, area_min: `${c.un || '전용'} ${c.v}㎡ ${c.ex ? '초과' : '이상'}`, area_max: `${c.un || '전용'} ${c.v}㎡ ${c.ex ? '미만' : '이하'}`, months: c.v % 12 ? `최근 ${c.v}개월` : `최근 ${c.v / 12}년`, year: `${c.v}년` })[c.k];

  /* ---------- 1. 질문표 ----------
     { task, metric, place:{v,said}, danji:{v,said}, kind:{v,said}, deal:{v,said}, metric_said, conds:[{k,v,said,from:'now'|'carry'}], off:[{said}], carry_said }
     off: 이번 말에 있지만 조건으로 쓰지 않는 금액·면적·기간(물린 조건 등). 이번 말의 모든 금액·면적·기간은 conds 나 off 에 한 번은 있어야 함 */
  const SCHEMA = { task: TASKS, metric: Object.keys(METRICS), kind: KINDS, deal: DEALS, conds: Object.keys(CONDS) };
  const monthsIn = x => { const P = AP(); return P ? P.read(/최근|지난/.test(x) ? x : `최근 ${x}`).months : []; }, moneyIn = x => { const G = GC(); return G.moneys(G.spokenFix ? G.spokenFix(String(x)).text : String(x)).filter(m => +m.v > 0).map(m => +m.v); };
  /** 이 글 조각만 읽어 그 조건의 값이 되는지 — 방향(이상·이하)도 조각 안에 있어야 함 */
  const yearIn = (x, today) => { const s = String(x || ''), y0 = +String(today || '').slice(0, 4); const m = /(20\d{2})\s*년/.exec(s); return m ? +m[1] : !y0 ? 0 : /재작년/.test(s) ? y0 - 2 : /작년|지난해/.test(s) ? y0 - 1 : /올해|금년/.test(s) ? y0 : 0; };
  function valueOf(c, q, today) { const s = String(c.said || ''), nt = /(안\s*넘|넘지\s*(?:않|못|말))/.test(s), up = !nt && /이상|초과|넘|부터/.test(s), dn = nt || /이하|미만|까지|이내|안쪽|아래/.test(s), v = +c.v; if (/(말고|아니|빼고|제외|없이|상관|무시)/.test(s)) return false;
    if (CONDS[c.k] === 'year') return yearIn(s, today) === v;
    if (CONDS[c.k] === 'money') return (moneyIn(s).indexOf(v) >= 0 || (q.deal === 'wolse' && new RegExp(`월세\\s*(?:가|는|은)?\\s*${v}(?!\\d|\\s*(?:억|천))`).test(s))) && (c.k === 'price_max' ? dn && !up : up && !dn);
    if (CONDS[c.k] === 'months') return monthsIn(s).indexOf(v) >= 0;
    const S = AQ().areasOf(s, q.kind === 'land' ? 'land' : 'apt'); return S.some(z => c.k === 'area_min' ? z.lo > 0 && Math.abs(z.lo - v) < 0.01 : z.hi > 0 && Math.abs(z.hi - v) < 0.01); }
  /** 경계가 빠지는 말(미만·초과)인지 — 조각에서만 */
  const exOf = c => (/_max$/.test(c.k) ? /미만|안\s*되|못\s*되/ : /초과|넘(?!지)/).test(String(c.said || ''));
  /* 칸의 값과 글자가 같은 뜻인지: 그 값을 부르는 이름이 조각에 있고, 다른 값을 부르는 이름은 없어야 함 */
  const WORDS = { kind: { apt: /아파트/, villa: /빌라|연립|다세대/, offi: /오피스텔/, house: /단독|다가구|주택/, shop: /상가|점포/, building: /건물|빌딩/, land: /토지|땅|임야/, factory: /공장|창고/, presale: /분양권|입주권/ }, deal: { sale: /매매|구입|매수|팔린/, jeonse: /(?<!전\s*)전세(?!\s*가율)/, wolse: /월세/ },
    metric: { hi: /(?<!평당\s*)(비싼|비싸|최고|높)/, lo: /(?<!비)싼|(?<!비)싸|저렴|최저|낮/, vol: /거래\s*(량|가|이)?\s*(가장\s*|제일\s*)?많|거래량|활발/, pp: /평당|3\.3\s*㎡/, pplo: /평당|3\.3\s*㎡/ } };
  const same = (k, v, said) => { const W = WORDS[k], s = String(said || ''); if (/(말고|아니고|아니라|빼고|제외)/.test(s)) return false; const pp = k === 'metric' && W.pp.test(s); if (!W[v] || !W[v].test(s)) return false; if (pp) return W.lo.test(s) ? v === 'pplo' : v === 'pp'; return !Object.keys(W).some(x => x !== v && W[x].test(s)); };
  /* 이번 말에 다른 종류·거래·순서를 부르는 말이 있는데 질문표가 말하지 않은 것 */
const other = (k, v, t) => { const W = WORDS[k], hit = x => { const g = new RegExp(x === 'house' ? '단독|다가구' : W[x].source, 'g'); let m, n = 0; while ((m = g.exec(String(t))) && n++ < 20) if (!cutAfter(t, [m.index, m.index + m[0].length])) return m[0]; return ''; };
    if (k === 'metric') { if (/^pp/.test(v)) return [v === 'pp' ? hit('lo') : hit('hi'), hit('vol')].filter(Boolean); if (hit('pp')) return [hit('pp')]; return ['hi', 'lo', 'vol'].filter(x => x !== v).map(hit).filter(Boolean); }
    return Object.keys(W).filter(x => x !== v && !(k === 'deal' && x === 'sale')).map(hit).filter(Boolean); };
  /** 이번 말에 있는 금액·면적·기간 글자 자리 — 질문표가 빠뜨린 것이 없는지 세는 데만 씀(뜻은 판단하지 않음) */
  const YEARW = /20\d{2}\s*년|재작년|작년|지난해|올해|금년/g;
  function tokens(t) { const G = GC(), out = [], s = String(t); G.moneys(s).forEach(m => { if (+m.v > 0) out.push([m.i, m.i + String(m.s || '').length]); }); AQ().areasOf(s, 'apt').forEach(z => { const i = s.indexOf(z.said); if (i >= 0) out.push([i, i + z.said.length]); }); (AP().read(s).hits || []).forEach(h => out.push([h.i, h.end])); let m; YEARW.lastIndex = 0; while ((m = YEARW.exec(s))) out.push([m.index, m.index + m[0].length]); const W = /월세\s*(?:가|는|은)?\s*(\d+)/g; while ((m = W.exec(s))) { const i = m.index + m[0].length - m[1].length; if (!out.some(x => x[0] <= i && x[1] >= i + m[1].length)) out.push([i, i + m[1].length]); }
    return out.filter((x, k) => !out.some((y, j) => j !== k && y[0] <= x[0] && y[1] >= x[1] && (y[1] - y[0] > x[1] - x[0] || j < k))); }
  const spanOf = (t, said) => { const s = String(said || '').trim(), i = s ? String(t).indexOf(s) : -1; return i < 0 ? null : [i, i + s.length]; };
  /* 글 조각 바로 뒤에 그 조각을 물리는 말이 붙었으면 그 조각만으로는 출처가 못 됨('5억 이하' + ' 말고') */
  const cutAfter = (t, sp) => /^\s*(?:짜리|조건|제한|거래|아파트)?\s*(?:은|는|이|가|을|를)?\s*(?:말고|아니|빼고|제외|없이|상관\s*없|무시)/.test(String(t).slice(sp[1], sp[1] + 14));
  /* 이어받는 말이 될 수 없는 것: 부탁·물음말·조사뿐인 조각 */
  const FILL = /(알려|보여|찾아|골라|추천|말해|어디|어때|어떤|얼마|무엇|뭐|뭔|누구|인가요|인지|이야|예요|에요|있어|있나|있는|해줘|해주세요|주세요|줘|에서|에는|으로|좀|요|지|은|는|이|가|을|를|의|에|도|로|그럼|그리고|아파트|시세|순위|가격|집|곳)/g;
  /* 푸는 말과 칸은 같은 것을 가리켜야 함. 여러 칸을 한꺼번에 풀려면 '둘 다·모두·조건 없이'라고 말해야 함 */
  const FREEW = { price: /(예산|금액|가격|값|돈|억|만\s*원)/, area: /(면적|평수|평형|크기|넓이|㎡|평)/, months: /(기간|날짜|개월|년)/ }, freeFor = o => { const W = FREEW[String(o.k).split('_')[0]], s = String(o.said || ''); return !!W && (W.test(s) || (/(둘\s*다|모두|전부|다\s*(?:풀|빼)|조건)/.test(s) && !Object.values(FREEW).some(w => w.test(s)))); };
  function check(f, turn) { const t = String(turn.t || ''), prev = turn.prev || null, back = [], used = [], no = (k, why) => back.push({ k, why });
    if (!f || TASKS.indexOf(f.task) < 0) return { ok: false, back: [{ k: 'task', why: '할 일은 rank(순위)·price(시세)·list(거래 목록)·count(거래 수)·ratio(전세가율) 중 하나예요' }] };
    const src = (k, o, opt) => { if (!o || o.v == null) return null; const sp = spanOf(t, o.said); if (!sp) { no(k, `'${String(o.said || '').slice(0, 40)}'은(는) 이번 말에 없어요`); return null; } if (!(opt && opt.keep) && cutAfter(t, sp)) { no(k, `'${o.said}' 바로 뒤에서 이 조건을 물렸어요`); return null; } used.push(sp); return o.v; };
    const numUsed = []; const q = { task: f.task, kind: null, deal: null, conds: [], from: {} };
    /* 종류·거래: 말했으면 그 글자와 같은 뜻이어야 하고, 말하지 않았으면 이어받거나(아래) 기본값. 이번 말에 다른 종류·거래가 있으면 되돌림 */
    [['kind', KINDS, KT], ['deal', DEALS, DT]].forEach(([k, L, N]) => { if (!f[k]) return; const v = src(k, f[k]); if (!v) return; if (L.indexOf(v) < 0) return no(k, '모르는 값이에요'); if (!same(k, v, f[k].said)) return no(k, `'${f[k].said}'은(는) ${N[v]}을(를) 말한 글자가 아니에요`); q[k] = v; q.from[k] = 'now'; });
    ['kind', 'deal'].forEach(k => { const o = other(k, q[k], t); if (o.length && !(k === 'deal' && f.task === 'ratio')) no(k, q[k] ? `이번 말에 '${o[0]}'도 있어요 — 종류·거래마다 질문표를 따로 쓰세요` : `이번 말의 '${o[0]}'을(를) ${k} 에 적으세요`); });
    /* 대상: 이름 글자가 그 조각 안에 있어야 함 */
    if (f.place) { const v = src('place', f.place); if (v) { const rg = turn.ix && AR().regionOf(String(f.place.said), turn.ix); if (!rg) no('place', `'${f.place.said}'에서 지역을 읽지 못했어요`); else if (rg.kind === 'amb') no('place', `같은 이름의 지역이 여러 곳이에요: ${rg.cands.slice(0, 4).map(c => c.sido + ' ' + c.name).join(' · ')}`); else { q.rg = rg; q.from.place = 'now'; } } }
    if (Array.isArray(f.places) && f.places.length) { q.rgs = []; f.places.slice(0, 5).forEach(p => { const v = src('places', p), rg = v && turn.ix && AR().regionOf(String(p.said), turn.ix); if (v && (!rg || rg.kind === 'amb')) no('places', `'${p.said}'을(를) 지역 하나로 읽지 못했어요`); else if (rg) q.rgs.push(rg); }); if (q.rgs.length > 1) { q.rg = q.rgs[0]; q.from.place = 'now'; } else no('places', '비교할 지역을 둘 이상 적으세요'); }
    if (f.dong) { const v = src('dong', f.dong); if (v && nz(f.dong.said).indexOf(nz(v)) < 0) no('dong', '동 이름이 이번 말의 글자와 달라요'); else if (v) q.dong = String(v); }
    if (f.danji) { const v = src('danji', f.danji); if (v && nz(f.danji.said).indexOf(nz(v)) < 0) no('danji', '단지 이름이 이번 말의 글자와 달라요'); else if (v) q.danji = String(v); }
    let metricNow = false; if (f.task === 'rank') { if (!METRICS[f.metric]) no('metric', `순서는 ${Object.keys(METRICS).join('·')} 중 하나예요`); else if (f.metric_said) { if (src('metric', { v: f.metric, said: f.metric_said }) && !same('metric', f.metric, f.metric_said)) no('metric', `'${f.metric_said}'은(는) ${METRICS[f.metric]} 순서를 말한 글자가 아니에요`); { const o = other('metric', f.metric, t); if (o.length) no('metric', `이번 말에 다른 순서 '${o[0]}'도 있어요`); } metricNow = true; q.metric = f.metric; } }
    /* 조건: 이번 말의 조각에서 나왔거나, 앞 질문표에 같은 조건이 있고 이번 말에 이어받는 조각이 있어야 함 */
    const nowC = (f.conds || []).filter(c => c && c.from !== 'carry'), carC = (f.conds || []).filter(c => c && c.from === 'carry');
    nowC.forEach(c => { if (!CONDS[c.k]) return no(c.k, '모르는 조건이에요'); const n0 = back.length; src(c.k, c); if (back.length > n0) return; if (tokens(c.said).length > 1) return no(c.k, `'${c.said}'에 조건이 둘 이상 있어요 — 조건마다 따로 적으세요`); if (valueOf(c, { kind: q.kind || (prev && prev.kind) || '', deal: q.deal || (prev && prev.deal) || 'sale' }, turn.today)) numUsed.push(spanOf(t, c.said)); else return no(c.k, `'${c.said}'에서 ${condSay(c)}이(가) 나오지 않아요`); q.conds.push({ k: c.k, v: +c.v, from: 'now', ex: exOf(c) ? 1 : 0 }); });
    (f.off || []).forEach(o => { const sp = spanOf(t, o && o.said); if (!sp) return no('off', `'${String(o && o.said).slice(0, 30)}'은(는) 이번 말에 없어요`);
      const tail = /^\s*(?:원|만)?\s*(?:이하|이상|미만|초과|까지|이내|넘는|안\s*넘는)?/.exec(t.slice(sp[1]))[0].length, in0 = /(말고|빼고|제외|상관\s*없이|아니고|아니라)\s*$/.test(o.said); if (!in0 && !cutAfter(t, [sp[0], sp[1] + tail])) return no('off', `'${o.said}'은(는) 이번 말에서 물린 적이 없는 조건이에요 — conds 에 넣으세요`); used.push(sp); numUsed.push([sp[0], sp[1] + tail]); });
    (f.free || []).forEach(o => { if (!spanOf(t, o && o.said) || !/(상관|무관|없이|빼고|말고|풀)/.test(o.said)) no('free', `'${String(o && o.said).slice(0, 30)}'은(는) 조건을 푸는 말이 아니에요`); else if (!freeFor(o)) no('free', `'${o.said}'은(는) ${String(o.k).split('_')[0] === 'price' ? '금액' : String(o.k).split('_')[0] === 'area' ? '면적' : '기간'}을 푼 말이 아니에요`); else used.push(spanOf(t, o.said)); });
    const needCarry = carC.length || (f.task === 'rank' && !metricNow) || (!q.rg && !f.place && !f.places);
    if (needCarry) { const sp = spanOf(t, f.carry_said); let okC = false;
      if (!prev) no('carry', '이어받을 앞 질문이 없어요'); else if (!sp) no('carry', '앞 조건을 이어 달라고 한 이번 말의 글자를 carry_said 에 넣으세요. 없으면 앞 조건을 빼세요');
      else if (cutAfter(t, sp) || /(말고|아니|빼고|제외|없이|상관\s*없|무시|전체|모든|새로)/.test(f.carry_said)) no('carry', `'${f.carry_said}'은(는) 앞 조건을 푸는 말이에요`);
      else { const over = used.some(u => u[0] < sp[1] && sp[0] < u[1]); let rest = String(t); used.slice().sort((a, b) => b[0] - a[0]).forEach(u => { rest = rest.slice(0, u[0]) + ' ' + rest.slice(u[1]); }); const only = !nz(rest).replace(FILL, '') && !metricNow && !nowC.length && !/시세|순위|가격|얼마|몇\s*건|목록|거래/.test(rest); if (only && prev.task !== f.task) no('task', '대상만 바꾼 질문이라 앞에서 하던 일을 그대로 이어야 해요');   /* 대상만 말함 */
        okC = only || (!over && nz(f.carry_said).replace(FILL, '').length >= 1); if (!okC) no('carry', `'${f.carry_said}'은(는) 앞 조건을 이어 달라는 말로 볼 수 없어요. 새 질문이면 앞 조건을 빼세요`); }
      if (okC) { used.push(sp); if (f.task === 'rank' && !metricNow) { const mw = ['hi', 'lo', 'vol', 'pp'].find(x => WORDS.metric[x].test(t)); if (mw) no('metric', '이번 말에 순서가 있어요 — metric_said 에 그 글자를 적으세요'); else if (prev.metric && prev.metric === f.metric) { q.metric = f.metric; q.from.metric = 'carry'; } else no('metric', '앞 질문의 순서와 달라요'); }
        if (!f.place && !q.rg) { if (prev.rg) { q.rg = prev.rg; q.from.place = 'carry'; if (!q.dong && !f.dong && prev.dong) q.dong = prev.dong; if (!q.danji && !f.danji && prev.danji && f.task !== 'rank') q.danji = prev.danji; } else no('place', '지역을 이어받을 앞 질문이 없어요'); }
        carC.forEach(c => { const p = (prev.conds || []).find(x => x.k === c.k && +x.v === +c.v); if (!p) return no(c.k, '앞 질문에 없던 조건이에요'); q.conds.push({ k: c.k, v: +c.v, from: 'carry', ex: p.ex || 0 }); });
        ['kind', 'deal'].forEach(k => { if (!q[k] && prev[k]) { q[k] = prev[k]; q.from[k] = 'carry'; } }); } }
    if (!q.deal) q.deal = DEF.deal; if (!q.kind) q.kind = q.deal === 'sale' && q.task !== 'ratio' ? DEF.kind : q.task === 'ratio' ? DEF.kind : '';   // 전월세에서 집 종류를 말하지 않으면 네 종류 모두
    q.conds.forEach(c => { c.un = UN[q.kind]; });
    /* 이어받기 기준(1/2 확정): 이어받는 질문이면 앞 질문표의 조건을 빠짐없이 — 이번에 바꿨거나(conds) 푼 것(free: [{k, said}])만 뺌 */
    if (needCarry && prev) (prev.conds || []).forEach(p => { const ty = p.k.split('_')[0]; if (!q.conds.some(c => c.k.split('_')[0] === ty && (c.from === 'now' || (c.k === p.k && c.v === p.v))) && !(f.free || []).some(o => o && String(o.k).split('_')[0] === ty)) no('carry', `앞에서 말한 조건 '${condSay(p)}'을(를) 빠뜨렸어요 — 이어받거나(from carry), 이번에 풀었으면 free 에 그 글자를 적으세요`); });
    /* 이번 말의 금액·면적·기간이 모두 질문표 어딘가에 있는지 */
    tokens(t).forEach(k => { if (!numUsed.some(u => u[0] <= k[0] && u[1] >= k[1])) no('miss', `이번 말의 '${t.slice(k[0], k[1])}'이(가) 질문표에 없어요 — 조건이면 conds, 쓰지 않는 말이면 off 에 적으세요`); });
    /* ---------- 2. 모순(칸 사이 규칙표) ---------- */
    const g = k => { const L = q.conds.filter(c => c.k === k); if (L.length > 1) no(k, '같은 조건이 두 번 있어요'); return L[0] && L[0].v; };
    RULES.forEach(r => { const m = r(q, g); if (m) no('rule', m); });
    return back.length ? { ok: false, back } : { ok: true, q }; }
  const RULES = [(q, g) => g('price_min') != null && g('price_max') != null && g('price_min') > g('price_max') ? '가격 하한이 상한보다 커요' : '', (q, g) => g('area_min') != null && g('area_max') != null && g('area_min') > g('area_max') ? '면적 하한이 상한보다 커요' : '', q => q.task === 'rank' && q.danji ? '순위는 지역에서 매겨요 — 단지 하나면 price 로' : '', q => !q.rg ? '지역이 없어요' : '', (q, g) => g('months') != null && !(g('months') >= 1 && g('months') <= 36) ? '기간은 1~36개월까지 계산해요' : '', (q, g) => g('months') != null && g('year') != null ? '기간을 두 가지로 적었어요' : '', q => q.deal !== 'sale' && q.kind && HOMES.indexOf(q.kind) < 0 ? `${KT[q.kind]} 전세·월세 계약은 공개 자료에 없어요` : '',
    q => /^(house|building|factory)$/.test(q.kind) && q.conds.some(c => /^area/.test(c.k)) ? '단독·건물·공장은 대지인지 연면적인지 나눠야 해서 면적 조건을 아직 받지 않아요' : '', q => q.danji && /^(house|shop|building|factory|land)$/.test(q.kind) ? '이 종류는 단지 이름이 없어요' : '', q => q.task === 'ratio' && !/^(apt|villa|offi)$/.test(q.kind) ? '전세가율은 아파트·빌라·오피스텔만 계산해요' : '', (q, g) => q.task === 'ratio' && (g('price_max') != null || g('price_min') != null) ? '전세가율에는 금액 조건을 걸 수 없어요' : '',
    q => q.rgs && (q.task === 'rank' || q.task === 'list' || q.danji || q.dong) ? '지역 비교는 시세·거래 수·전세가율만 해요' : ''];

  /* ---------- 3. 계산 ---------- 상태 state: ok 모두 확인 · part 일부만 받음 · miss 자료를 못 받음 · none 모두 읽었고 거래 없음 · ask 같은 이름이 여럿 · noname 그 이름을 못 찾음 */
  const C = (q, k) => { const c = q.conds.find(x => x.k === k); if (!c) return null; const d = /^price/.test(k) ? 1 : 0.001; return c.ex ? (/_max$/.test(k) ? c.v - d : c.v + d) : c.v; }, guOf = (E, c) => (((E.ix || {}).sgg || {})[c] || {});
  const codesOf = (q, E) => (q.rg.codes && q.rg.codes.length ? q.rg.codes.map(String) : Object.keys((E.ix || {}).sgg || {}).filter(c => guOf(E, c).sido === q.rg.name));
  const med = v => { const a = v.slice().sort((x, y) => x - y), n = a.length; return n ? (n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2) : null; };
  const io = E => ({ getJ: p => Promise.resolve(E.loadAux(p)), getBin: E.getBin, rowsFor: E.rowsFor });
  const ask = (q, E, deal, x) => { const y = C(q, 'year'), lease = deal !== 'sale'; return Object.assign({ kind: lease ? deal : q.kind, of: lease ? q.kind : '', codes: codesOf(q, E), dong: q.dong || '', aMin: C(q, 'area_min') || undefined, aMax: C(q, 'area_max') || undefined, pMin: C(q, 'price_min') || undefined, pMax: C(q, 'price_max') || undefined, today: E.today }, y ? { from: y + '0101', to: y + '1231' } : {}, io(E), x || {}); };
  const stOf = st => { const miss = [].concat(st.lost, st.part, st.none); return { miss, all: st.lost.length + st.none.length === st.ok.length + st.zero.length + st.part.length + st.lost.length + st.none.length }; }, stateOf = (z, n) => (z.all ? 'miss' : z.miss.length ? 'part' : n ? 'ok' : 'none');
  /** 순위: 실제 계약 한 건씩(deal-rank). 기간을 말하지 않았으면 3개월(거래 많은 순위는 1년), 그 사이 계약이 없으면 1년 */
  async function rankOf(q, E) { const D = DR(), m0 = C(q, 'months') || (q.metric === 'vol' ? 12 : 3), go = m => D.collect(ask(q, E, q.deal, { metric: q.metric, n: 5, months: m })); let R = await go(m0), wide = 0; if (!C(q, 'months') && !C(q, 'year') && !R.deals && m0 < 12 && R.year && R.year.deals) { R = await go(12); wide = 1; }
    const z = stOf(R.st), gu = c => guOf(E, c).name || '', dk = q.deal === 'sale' ? q.kind : q.deal; await Promise.resolve(D.canon ? D.canon(R, io(E).getJ) : null).catch(() => null);
    const mk = (d, i) => ({ no: i + 1, v: q.metric === 'vol' ? d.n : /^pp/.test(q.metric) ? d.u : d.v, d, n: d.n || 0, pl: D.placeOf ? D.placeOf(d, dk, gu, R) : null }), L = q.metric === 'vol' ? R.vol : R.rows, yt = !wide && R.year && R.year.top && !/^vol$/.test(q.metric) ? mk(R.year.top, 0) : null;
    return { q, state: R.ahead ? 'miss' : stateOf(z, L.length), miss: z.miss, rows: L.map(mk), total: R.deals, groups: R.groups, codes: codesOf(q, E), from: R.from, to: R.to, yearFrom: R.year ? R.year.from : '', year: yt, wide }; }
  /** 거래 줄: 끝 날과 자료 상태는 순위와 같은 계산(collect)이 정하고, 줄은 같은 파일에서. 지분·갱신은 대표값에서 빼되 건수에는 넣음 */
  async function rowsOf(q, E, deal, months) { const D = DR(), T = TL(), o = ask(q, E, deal, { metric: 'hi', n: 1, months, pMin: undefined, pMax: undefined, aMin: undefined, aMax: undefined, dong: '' }), R = await D.collect(o), K = D.KIND[o.kind], src = K.lease && q.kind ? K.src.filter(x => x[0] === { apt: 'rent', villa: 'vrent', offi: 'orent', house: 'hrent' }[q.kind]) : K.src, all = [];
    if (R.ahead) return { R, z: { miss: o.codes, all: true }, all };
    for (const g of o.codes) for (const s of src) { const L = await Promise.resolve(o.rowsFor ? o.rowsFor(s[0], g, { from: R.from }) : T.loadRows(s[0], g, { tx: s[1] || undefined, from: R.from, to: R.to, min: R.from, getJ: o.getJ, getBin: o.getBin })).catch(() => null); (L || []).forEach(r => { const v = deal === 'sale' ? r.amt : deal === 'jeonse' ? (r.mon === 0 ? r.dep : 0) : r.mon; if (v > 0 && r.date >= R.from && r.date <= R.to) all.push(Object.assign({}, r, { g, src: s[0], v })); }); }
    return { R, z: stOf(R.st), all }; }
  /** 동·단지 이름 거르기 → { L } 또는 { stop } */
  function pick(q, E, all) { let L = q.dong ? all.filter(r => nz(r.dong).replace(/\d+가$|동$/, '') === nz(q.dong).replace(/\d+가$|동$/, '') || nz(r.dong).indexOf(nz(q.dong)) === 0) : all; if (!q.danji) return { L };
    const eq = L.filter(r => nz(r.name) === nz(q.danji)), A = eq.length ? eq : L.filter(r => r.name && nz(r.name).indexOf(nz(q.danji)) >= 0), N = [...new Map(A.map(r => [[r.g, r.dong, r.jibun, r.name].join('|'), r])).values()];
    if (N.length > 1) return { stop: 'ask', opts: N.slice(0, 5).map(r => ({ g: r.g, gu: guOf(E, r.g).name || '', d: r.dong, n: r.name })) }; if (!N.length) return { stop: 'noname' }; return { L: A, nm: N[0] }; }
  const inArea = (q, r) => (C(q, 'area_min') == null || r.area >= C(q, 'area_min')) && (C(q, 'area_max') == null || (r.area > 0 && r.area <= C(q, 'area_max'))), inPrice = (q, r) => (C(q, 'price_min') == null || r.v >= C(q, 'price_min')) && (C(q, 'price_max') == null || r.v <= C(q, 'price_max'));
  async function dealsOf(q, E) { const m = C(q, 'months') || (q.task === 'ratio' ? 12 : 3), ratio = q.task === 'ratio', A = await rowsOf(q, E, ratio ? 'sale' : q.deal, m), P = pick(q, E, A.all), b = { q, miss: A.z.miss, codes: codesOf(q, E), from: A.R.from, to: A.R.to, rows: [] }; if (A.z.all) return Object.assign(b, { state: 'miss' }); if (P.stop) return Object.assign(b, { state: P.stop === 'noname' && A.z.miss.length ? 'part' : P.stop, noname: P.stop === 'noname' ? 1 : 0, opts: P.opts });
    const L = P.L.filter(r => inArea(q, r) && inPrice(q, r)), rep = r => !r.share && !(q.deal !== 'sale' && r.renew === '갱신'), pl = P.nm && DR().placeOf ? DR().placeOf(P.nm, q.deal === 'sale' ? q.kind : q.deal, c => guOf(E, c).name || '', A.R) : null;
    if (ratio) { const B = await rowsOf(q, E, 'jeonse', m), PB = pick(q, E, B.all); if (B.z.all) return Object.assign(b, { state: 'miss' }); const key = r => [r.g, r.dong, r.jibun, r.name, Math.round(r.area)].join('|'), G = new Map(), put = (r, k) => { if (!r.name || !(r.area > 0)) return; const x = G.get(key(r)) || { s: [], j: [] }; x[k].push(r.v); G.set(key(r), x); };
      L.filter(r => !r.share).forEach(r => put(r, 's')); (PB.L || []).filter(r => inArea(q, r) && r.renew !== '갱신').forEach(r => put(r, 'j')); const V = [...G.values()].filter(x => x.s.length && x.j.length).map(x => med(x.j) / med(x.s) * 100), z = { miss: [...new Set(A.z.miss.concat(B.z.miss))], all: false };
      return Object.assign(b, { miss: z.miss, to: A.R.to < B.R.to ? A.R.to : B.R.to, state: stateOf(z, V.length), ratio: V.length ? Math.round(med(V) * 10) / 10 : null, n: V.length, pl }); }
    const V = L.filter(rep).map(r => r.v), S = L.slice().sort((a, x) => (a.date < x.date ? 1 : a.date > x.date ? -1 : 0)), dep = q.deal === 'wolse' ? med(L.filter(rep).map(r => r.dep)) : null;
    return Object.assign(b, { state: stateOf(A.z, L.length), n: L.length, nr: V.length, med: med(V), dep, lo: V.length ? V.reduce((a, x) => Math.min(a, x)) : null, hi: V.length ? V.reduce((a, x) => Math.max(a, x)) : null, src: L, pl, direct: L.filter(r => r.direct === 1).length,
      rows: q.task === 'list' ? S.slice(0, 5).map((d, i) => ({ no: i + 1, v: d.v, d, pl: DR().placeOf ? DR().placeOf(d, q.deal === 'sale' ? q.kind : q.deal, c => guOf(E, c).name || '', A.R) : null })) : [] }); }
  async function calc(q, E) { if (q.rgs && q.rgs.length > 1) { const parts = []; for (const rg of q.rgs) parts.push(await calc(Object.assign({}, q, { rg, rgs: null }), E)); return { q, parts, state: parts.every(p => p.state === 'miss') ? 'miss' : 'ok', rows: [], codes: [] }; }
    return q.task === 'rank' ? rankOf(q, E) : dealsOf(q, E); }

  /* ---------- 4. 글 ---------- 사실(이름·값·면적·날짜·범위)은 한 덩어리로 코드가 씀 */
  const man = v => (Math.round(v * 10) / 10 === Math.round(v) ? won(v) : won(Math.round(v))), sq = a => (Math.round(+a * 100) / 100).toLocaleString('ko-KR'), nn = n => (+n || 0).toLocaleString('ko-KR');
  const whereOf = (q, R) => [q.rg.name && q.rg.sido && q.rg.name.indexOf(q.rg.sido) < 0 ? `${q.rg.sido} ${q.rg.name}` : q.rg.name, q.dong, R && R.pl ? R.pl.n : q.danji].filter(Boolean).join(' ');
  const money = (d, q) => (q.deal === 'wolse' ? `보증금 ${won(d.dep)}에 월 ${won(d.mon)}` : `${q.deal === 'jeonse' ? '전세 ' : ''}${won(d.v)}`);
  const size = (d, q) => { const L = []; if (/^(house|building|factory)$/.test(q.kind) && d.src !== 'hrent') { if (d.land > 0) L.push(`대지 ${sq(d.land)}㎡`); if (d.area > 0) L.push(`연면적 ${sq(d.area)}㎡`); } else if (d.area > 0) L.push(`${q.kind === 'land' ? '토지' : d.src === 'hrent' ? '연면적' : '전용'} ${sq(d.area)}㎡`); return L.join('·') || '면적 미기재'; };
  const tags = (d, q) => [d.direct === 1 ? '직거래' : '', d.renew === '갱신' ? '갱신 계약' : '', d.share ? '지분 거래' : ''].filter(Boolean).join(' · '), LKT = { rent: '아파트', vrent: '빌라', orent: '오피스텔', hrent: '단독·다가구' };
  function cells(R) { const q = R.q, M = new Map(), put = (id, txt, o) => M.set(id, Object.assign({ id, txt }, o || {})), cs = q.conds.filter(c => c.k !== 'months' && c.k !== 'year').map(condSay).join(' · ');
    put('S', `${whereOf(q, R)} ${KT[q.kind]} ${q.task === 'ratio' ? '전세가율' : DT[q.deal]}${cs ? `(${cs})` : ''}`); if (R.from) put('T', `${d8(R.from)}~${d8(R.to)} 계약`);
    const who = r => `${r.pl ? r.pl.gu : ''} ${r.d.dong || ''}${r.d.name ? ` ${r.d.name}` : ''}${q.deal !== 'sale' && !q.kind ? `(${LKT[r.d.src] || ''})` : ''}`.replace(/\s+/g, ' ').trim(), row = r => (q.metric === 'vol' && q.task === 'rank' ? `${who(r)} ${nn(r.n)}건` : `${who(r)} ${size(r.d, q)}, ${money(r.d, q)}${q.task === 'rank' && /^pp/.test(q.metric) ? `(${UN[q.kind]} 3.3㎡당 ${won(r.d.u)})` : ''} — ${d8(r.d.date)}${tags(r.d, q) ? ` ${tags(r.d, q)}` : ''}${r.d.odd ? ', 보통 값과 차이가 큰 거래' : ''}`);
    R.rows.forEach(r => put('R' + r.no, row(r), { row: r, pl: r.pl })); if (R.year) put('Y', row(R.year), { pl: R.year.pl });
    if (R.total) put('N', `${nn(R.total)}건`); if (q.task !== 'rank' && R.n != null) put('N', `${nn(R.n)}${q.task === 'ratio' ? '곳' : '건'}`);
    if (R.med != null) put('M', q.deal === 'wolse' ? `월 ${man(R.med)}(보증금 ${man(R.dep)})` : man(R.med), { pl: R.pl }); if (R.lo != null) put('L', `${won(R.lo)}~${won(R.hi)}`); if (R.ratio != null) put('P', `${R.ratio}%`, { pl: R.pl }); return M; }
  /** 기본 문장 — AI 글 없이도 완결 */
  function base(R) { const q = R.q, v = id => `{${id}}`, car = q.conds.filter(c => c.from === 'carry'), lead = car.length ? `앞에서 말씀하신 조건(${car.map(condSay).join(' · ')})을 이어서 봤어요. ` : '';
    if (R.parts) return { lead, parts: R.parts.map(p => base(p)), R }; const M = cells(R), missS = R.miss && R.miss.length && R.state !== 'miss' ? ` 시·군·구 ${R.miss.length}곳은 자료를 다 받지 못해 빠졌을 수 있어요.` : '', none = R.state === 'part' ? '받은 자료에서는 찾지 못했어요' : '없어요';
    if (R.state === 'miss') return { lead, t: `${v('S')} 자료를 받지 못했어요. 거래가 없다는 뜻은 아니에요. 잠시 뒤 다시 물어봐 주세요.`, M }; if (R.state === 'ask') return { lead: '', t: `같은 이름의 단지가 여러 곳이에요. 어느 곳인가요? ${R.opts.map(o => `${o.gu} ${o.d} ${o.n}`).join(' · ')}`, M }; if (R.noname || R.state === 'noname') return { lead: '', t: `${whereOf(Object.assign({}, q, { danji: '' }))}에서 '${q.danji}' 이름의 ${KT[q.kind]} ${DT[q.deal]} 계약을 ${v('T')} 기준으로 찾지 못했어요.${missS}`, M };
    if (q.task === 'rank') return { lead, M, t: R.rows.length ? `${v('S')} 가운데 ${metricSay(q)} 곳은 ${v('R1')}${q.metric === 'vol' ? '이에요' : ' 계약이에요'}.\n\n${R.rows.map(r => `${r.no}. {R${r.no}}`).join('\n')}\n\n${R.wide ? '최근 3개월에는 계약이 없어 1년으로 넓혀 봤어요. ' : ''}${v('T')} ${v('N')}을 견줬어요.${R.year ? ` 최근 1년으로 넓히면 ${v('Y')} 계약이 ${/^(lo|pplo)$/.test(q.metric) ? '더 낮아요' : '더 높아요'}.` : ''}${missS}` : `${v('S')}에서 ${v('T')}은 ${none}.${missS}` };
    if (!R.n) return { lead, M, t: `${v('S')}: ${v('T')}은 ${none}.${missS}` };
    if (q.task === 'ratio') return { lead, M, t: `${v('S')}은 ${v('P')}예요. 매매와 신규 전세가 모두 있는 같은 단지·같은 크기 ${v('N')}의 가운데값이에요(${v('T')}).${missS}` };
    if (q.task === 'count') return { lead, M, t: `${v('S')} 거래는 ${v('N')}이에요(${v('T')}).${missS}` };
    if (q.task === 'list') return { lead, M, t: `${v('S')} 거래는 ${v('N')}이고, 가장 최근 계약부터 보여 드릴게요(${v('T')}).\n\n${R.rows.map(r => `${r.no}. {R${r.no}}`).join('\n')}${missS}` };
    return { lead, M, t: R.med != null ? `${v('S')}의 가운데값은 ${v('M')}이에요. ${v('T')} ${v('N')} 기준이고${q.deal === 'sale' ? '' : ' 대표값은 신규 계약으로 냈어요. 금액은'} ${v('L')} 사이예요.${R.direct ? ` 직거래 ${nn(R.direct)}건도 들어 있어요.` : ''}${missS}` : `${v('S')} 계약은 ${v('N')}이지만 모두 갱신이나 지분 거래라 대표값을 내지 않았어요(${v('T')}).${missS}` }; }
  const fill = (s, M) => String(s).replace(/\{([A-Z]\d*)\}/g, (w, id) => (M.has(id) ? M.get(id).txt : w));
  /* ---------- 5. 되짚기 ---------- 계산한 줄이 질문표의 범위·조건·순서 안인지(계산이 조건을 빠뜨린 경우도 여기서 걸림) */
  function trace(R) { if (R.parts) return [...new Set(R.parts.flatMap(trace))]; const q = R.q, bad = [], cs = new Set((R.codes || []).map(String)), y = C(q, 'year'), vol = q.task === 'rank' && q.metric === 'vol';
    if (y && R.from && (R.from !== y + '0101' || R.to > y + '1231')) bad.push('기간이 질문과 다름'); if (R.ratio != null && !(R.ratio > 0)) bad.push('전세가율 값이 비었음');
    const one = (d, w, from) => { if (!cs.has(String(d.g))) bad.push(`${w} 지역이 범위 밖`); if (q.dong && nz(d.dong).indexOf(nz(q.dong).replace(/\d+가$|동$/, '')) < 0) bad.push(`${w} 동이 범위 밖`); if (d.date && (d.date < from || d.date > R.to)) bad.push(`${w} 날짜가 기간 밖`); if (!vol) { if (!(d.v > 0)) bad.push(`${w} 값이 비었음`); if (!inPrice(q, d)) bad.push(`${w} 금액이 조건 밖`); if (!inArea(q, d)) bad.push(`${w} 면적이 조건 밖`); } };
    R.rows.forEach((r, i) => { const d = vol ? Object.assign({}, r.d, { date: '' }) : r.d; one(d, `${i + 1}째 줄`, R.from); if (!(r.v > 0)) bad.push(`${i + 1}째 줄 값이 비었음`); const p = R.rows[i - 1]; if (p && q.task === 'rank' && (/^(lo|pplo)$/.test(q.metric) ? r.v < p.v : r.v > p.v)) bad.push(`${i + 1}째 줄 순서가 어긋남`); });
    if (R.year) one(R.year.d, '1년 줄', R.yearFrom); (R.src || []).forEach(d => one(d, '거래', R.from)); return [...new Set(bad)]; }
  /* AI 가 고르는 것: 말투(open)와 다음에 물어볼 것(next). 정해진 것 밖이면 기본값 — 글을 보내도 쓰지 않음 */
  const OPEN = { plain: '', warm: '궁금하셨던 내용을 찾아봤어요. ', brief: '' }, NEXT = { none: '', area84: '전용 84㎡끼리만 견줘 볼까요?', trades: '최근 거래를 차례로 보여 드릴까요?', lower: '값이 낮은 순으로도 볼까요?', year: '최근 1년으로 넓혀 볼까요?' };
  const nextOk = (R, n) => (n === 'area84' ? R.q.kind === 'apt' && !R.q.conds.some(c => /^area/.test(c.k)) : n === 'lower' ? R.q.task === 'rank' && R.q.metric === 'hi' : n === 'year' ? !R.q.conds.some(c => c.k === 'months' || c.k === 'year') && R.q.task !== 'ratio' : n === 'trades' ? R.q.task !== 'list' && !R.parts : n === 'none');
  function answer(R, pickA) { const B = base(R), tr = trace(R); if (tr.length) return { ok: false, by: 'stop', bad: tr, text: '계산 결과가 말씀하신 조건과 맞지 않아 숫자를 보여 드리지 않았어요. 다시 한번 물어봐 주세요.', places: [] };
    const p = pickA && typeof pickA === 'object' ? pickA : {}, good = R.parts ? R.state === 'ok' : /^(ok|part)$/.test(R.state) && (R.rows.length || R.n), open = good && OPEN[p.open] ? OPEN[p.open] : '', next = good && NEXT[p.next] && nextOk(R, p.next) ? `\n\n${NEXT[p.next]}` : '', L = B.parts || [B], pl = [];
    const text = L.map(b => { const body = p.open === 'brief' && R.rows.length ? b.t.split('\n\n').filter((x, i) => i !== 1).join('\n\n') : b.t; [...body.matchAll(/\{([A-Z]\d*)\}/g)].forEach(m => { const c = b.M.get(m[1]); if (c && c.pl) pl.push(c.pl); }); return (B.parts ? '- ' : '') + fill(body, b.M); }).join('\n');
    return { ok: true, by: 'code', bad: [], text: open + B.lead + (B.parts ? '나란히 견줘 봤어요.\n\n' : '') + text + next, places: [...new Map(pl.map(x => [[x.k, x.g, x.d, x.j, x.n, x.a].join('|'), x])).values()] }; }
  const API = { SCHEMA, check, calc, cells, base, trace, OPEN, NEXT, answer, condSay, won, KT, DT, METRICS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; root.JDJ_ONEPATH = API;
})(typeof window !== 'undefined' ? window : globalThis);
