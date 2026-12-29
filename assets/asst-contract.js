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
  const quoted0 = (x, L) => !!x && L.some(w => flat(w).indexOf(flat(x)) >= 0);
  function check(name, args0, o) {
    const a = Object.assign({}, args0 || {}), src = a.place_src, said = String(a.place_said || '').trim(), drop0 = String(a.cond_drop || '').trim(); let drop = drop0, msaid = String(a.months_said || '').trim(), asaid = String(a.area_said || '').trim(), basis = a.area_basis; const notes = []; delete a.cond_drop; delete a.months_said; delete a.place_src; delete a.place_said; delete a.area_basis; delete a.area_said;
    const stop = (why, msg, x) => ({ stop: { ok: false, why, value: Object.assign({ msg }, x || {}) } });
    if (a.area_free === 'y' && asaid && !areaTok(asaid).length && !AREA.some(k => a[k] != null) && a.py == null && a.pyeong == null) { if (!drop || !quoted0(drop, [o.now])) drop = asaid; asaid = ''; }   // '평수 상관없이 전체'를 면적 글 칸에 적은 것 = 조건을 푼 근거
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
