/* 집예보 내 비서 — 부동산 종류 지키기(engine #239 P0, 대표 12/11 19:38 휴대폰 '청담동 명품거리 건물 최근에 거래된건 알려줘' → '디팰리스로 알아들었어요' 아파트 카드).
   한 군데 문장 땜질이 아니라 공통 규칙:
   ① kindOf(t): 사용자가 분명히 말한 부동산 종류(통건물·상가/사무실·오피스텔·빌라·단독/다가구·토지·공장/창고·아파트)
   ② mismatch(t, 이름): 말한 종류가 아파트가 아닌데 찾은 대상이 아파트 단지면 true — 단지 카드·비슷한 단지 대체·되묻기 단추 모두 이 검사로 막는다
   ③ commAnswer(t, E, today): 상가·건물 거래 질문은 공개 comm/{구}.json(국토교통부 상업업무용 매매 실거래 — 엔진 scripts/commercial.py, 해제 신고 제외)에서
      지역(구·동)·기간(기본 최근 6개월, 없으면 1년)·종류(통건물/구분상가·사무실)를 맞춰 실제 거래 목록으로 답한다. 확인 못 한 범위(○○거리 등)는 숨기지 않고 밝힌다.
   ④ elsewhere(t): 아직 대화로 목록을 못 내는 종류(토지·오피스텔·빌라 등)는 아파트로 바꿔 답하지 않고 그 종류 화면으로.
   비용 0원(바깥 AI 안 부름). 쓰는 곳: assets/guide.js(내 비서·고민 해결 대화). 시험: tools/asst-kind-239-test.js */
(function (root) {
  'use strict';
  const KINDS = {
    g: { label: '건물(통건물)', words: /(꼬마\s*빌딩|빌딩|통건물|사옥|건물)/ },
    c: { label: '상가·사무실', words: /(상가|점포|사무실|근린\s*생활|근생|지식산업센터)/ },
    off: { label: '오피스텔', words: /오피스텔/ },
    villa: { label: '빌라(연립·다세대)', words: /(빌라|다세대|연립)/ },
    house: { label: '단독·다가구 주택', words: /(단독\s*주택|단독|다가구|전원주택)/ },
    land: { label: '토지', words: /(토지|땅|임야|농지|나대지|대지\s*\d|대지(?=\s*(?:중|에서|가|는|를|값|가격|시세|평당|㎡당|최저|최고|거래|매매|순위|$))|필지)/ },   // '서울 대지 최저가'(상식 시험 12/18)
    fac: { label: '공장·창고', words: /(공장|창고|물류센터)/ }
  };
  const APT = /(아파트|주상복합|분양권|입주권)/;
  const clean = t => String(t || '').replace(/무주택\S*/g, '').replace(/(아파트|단지)\s*(상가|내\s*상가)/g, '$1상가');
  /** 말한 종류 — { k, ks:[…], label } 또는 null. 아파트를 분명히 말하면 k='apt'. 상가와 건물을 함께 말하면(상가건물) k='cg' */
  function kindOf(t) {
    /* '아파트 단지 내 상가'는 상가, '오피스텔 건물'·'공장 건물'은 오피스텔·공장(engine PR #331 ChatGPT 644문항 진단: 아파트·통건물로 바뀌던 것) */
    let s = clean(t).replace(/(?:아파트|단지)\s*(?:단지\s*)?(?:내\s*)?상가/g, ' 단지내상가 ').replace(/(오피스텔|공장|창고|물류센터)\s*(?:건물|빌딩|동)/g, '$1');
    /* 'A 말고 B'·'A 아니고 B'·'A 빼고' — 뺀 종류는 지움(engine #358 ChatGPT 진단: '아파트 말고 토지 거래량'이 아파트로) */
    s = s.replace(/(\S+?)(?:은|는|이|가)?\s*(?:말고|말구|아니고|아니라|빼고|제외하고)(?=\s|$)/g, ' ');
    /* 두 종류 이상을 함께 말하면(토지하고 상가 비교·아파트랑 오피스텔) 말한 순서대로 모두 — k 는 먼저 말한 종류(engine #358: 상가 하나로만 보던 것) */
    const at = re => { const m = re.exec(s); return m ? m.index : -1; };
    const hits = Object.keys(KINDS).map(k => [k, at(KINDS[k].words)]).filter(x => x[1] >= 0);
    const aI = at(APT), JOIN = /(하고|이랑|랑|와\s|과\s|및|vs|VS|비교|그리고|또는|이나\s|아니면|[,·/])/.test(s);
    if (JOIN && aI >= 0 && hits.length && !(hits.length === 1 && hits[0][0] === 'g' && /아파트\s*(?:건물|동)/.test(s))) {
      const all = hits.concat([['apt', aI]]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
      return { k: all[0], ks: all, label: all.map(k => k === 'apt' ? '아파트' : KINDS[k].label).join('·'), multi: 1 };
    }
    if (JOIN && aI < 0 && hits.length >= 2 && !(hits.length === 2 && hits.some(x => x[0] === 'g') && hits.some(x => x[0] === 'c'))) {
      const all = hits.sort((a, b) => a[1] - b[1]).map(x => x[0]);
      return { k: all[0], ks: all, label: all.map(k => KINDS[k].label).join('·'), multi: 1 };
    }
    if (APT.test(s)) {
      const r = /분양권/.test(s) ? 'presale' : /입주권/.test(s) ? 'right' : '';   // 분양권·입주권은 아파트 자료로 보되 하위 종류로 구분(거래 목록·세금은 따로)
      return r ? { k: 'apt', ks: ['apt'], label: r === 'presale' ? '아파트 분양권' : '입주권', sub: r } : { k: 'apt', ks: ['apt'], label: '아파트' };
    }
    const ks = Object.keys(KINDS).filter(k => KINDS[k].words.test(s));
    if (!ks.length) return null;
    if (ks.indexOf('g') >= 0 && ks.indexOf('c') >= 0) return { k: 'cg', ks: ['g', 'c'], label: '상가·건물' };
    const k = ks[0];
    return { k, ks: [k], label: KINDS[k].label };
  }
  /** 아파트 단지 이름(name)으로 답하면 안 되는지 — 말한 종류가 아파트가 아니고, 단지 이름에도 그 종류 말이 없을 때 */
  function mismatch(t, name) {
    const K = kindOf(t);
    if (!K || K.k === 'apt') return false;
    const n = String(name || '');
    return !K.ks.some(k => KINDS[k] && KINDS[k].words.test(n));
  }
  const TRADEQ = /(거래|실거래|팔렸|팔린|매매|시세|얼마|가격|평당|㎡당|최근|요즘)/;
  const CALCQ = /(수익률|취득세|양도세|세금|대출|임대료|월세\s*받|공실|용적률|건폐율|짓|신축|리모델링|사도\s*될|살까|팔까|전망|오를까)/;
  /** 상가·건물 거래·시세 질문인지(수익률·세금 계산 질문은 기존 상담 경로) */
  function commQ(t) {
    const K = kindOf(t);
    return !!(K && (K.k === 'g' || K.k === 'c' || K.k === 'cg') && TRADEQ.test(String(t)) && !CALCQ.test(String(t)));
  }
  const f = v => Math.round(v).toLocaleString('ko-KR');
  const won = v => { v = Math.round(v); const e = Math.floor(v / 10000), m = v % 10000; return e ? `${f(e)}억${m ? ` ${f(m)}만` : ''} 원` : `${f(m)}만 원`; };   // 만원 → '22억 원'
  const dot = d => { const s = String(d); return `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}`; };
  const ymAdd = (ym, k) => { const v = +String(ym).slice(0, 4) * 12 + (+String(ym).slice(4, 6) - 1) + k; return `${Math.floor(v / 12)}${String(v % 12 + 1).padStart(2, '0')}`; };
  const ymT = ym => `${String(ym).slice(0, 4)}년 ${+String(ym).slice(4, 6)}월`;
  /** 기간 — '3개월'·'1년'·'올해' 등 말한 것, 없으면 기본 6개월(답에 밝힘) */
  function periodOf(t, today) {
    const s = String(t || '');
    let m = /(\d{1,2})\s*개월/.exec(s); if (m) return { mo: Math.min(36, Math.max(1, +m[1])), said: 1 };
    m = /(\d)\s*년/.exec(s); if (m && !/\d{4}\s*년/.test(s)) return { mo: Math.min(36, +m[1] * 12), said: 1 };
    /* '작년·올해·이번 달·지난 분기·작년 상반기'는 오늘(한국 시간) 기준 달력 기간(trade-list calKey·calRange 한 곳) — 전에는 작년이 '최근 24개월', 올해가 '자료 끝 해'였음 */
    const TL = TLOF(), k = TL && TL.calKey ? TL.calKey(s) : '', C = k ? TL.calRange(k, today || TL.kstToday()) : null; if (C) return { mo: 0, cal: C, said: 1 };
    return { mo: 6, said: 0 };
  }
  /** 지역·종류 말을 뺀 나머지 말(예: '명품거리') — 자료로 범위를 나눌 수 없는 장소 말이면 답에 밝힘 */
  const QW = /^(최근|최근에|요즘|거래|거래된|거래된건|거래된거|거래된\s*것|실거래|실거래가|매매|시세|얼마|얼마야|얼마예요|가격|알려줘|알려|줘|주세요|보여줘|보여|좀|건|것|거|은|는|이|가|을|를|의|에|에서|쪽|근처|주변|일대|있어|있나요|있어요|궁금해|궁금해요|뭐|어때|어때요|평당|㎡당|최근거래|된건|된|\d+\s*개월|\d년|올해|이번달|작년)$/;
  function leftWords(t, used) {
    const u = (used || []).join(' ');
    return String(t || '').replace(/[?!？！.,~…'"“”‘’()]/g, ' ').split(/\s+/).filter(Boolean)
      .filter(w => !Object.keys(KINDS).some(k => KINDS[k].words.test(w)))   // 종류 말('상가'·'빌딩')은 조사 떼기 전에 뺌('상가'→'상')
      .map(w => w.replace(/(에서|으로|로|은|는|이|가|을|를|의|에|도|만)$/, ''))
      .filter(w => w && w.length >= 2 && u.indexOf(w) < 0 && !QW.test(w) && !/(동|구|시|군|읍|면)$/.test(w));
  }
  /**
   * 상가·건물 거래 답. E: { bjd(), regionFind(t,B), commDoc(code), sggName(code) }. 반환 { card, links, ask?, next, quick, kind } 또는 null(자료를 못 받음 — 지어낸 숫자 없음)
   */
  async function commAnswer(t, E, today) {
    const K = kindOf(t); if (!K) return null;
    const ks = K.k === 'cg' ? ['g', 'c'] : [K.k];
    const B = E && E.bjd ? await E.bjd().catch(() => null) : null;
    const R = B && E.regionFind ? E.regionFind(t, B) : null;
    const lab = K.k === 'cg' ? '상가·건물' : K.k === 'g' ? '건물' : '상가·사무실';
    if (R && R.amb && R.amb.length) return { kind: 'comm_amb', ask: { t: `같은 이름 동이 여러 곳이에요. 어느 곳 ${lab} 거래인가요?`, why: '동마다 거래 목록이 달라서 지역을 맞춰야 정확해요', quick: R.amb.slice(0, 4).map(a => ['~' + `${a.name} ${lab} 최근 거래`, a.name]) } };
    if (!R || !R.codes || R.codes.length !== 1) return { kind: 'comm_region', ask: { t: `어느 지역 ${lab} 거래를 볼까요? 구나 동 이름을 알려 주세요.`, why: '상가·건물 실거래는 국토교통부가 구·동 단위로 공개해서, 지역을 정해야 실제 거래 목록으로 답할 수 있어요', quick: [['~' + `강남구 ${lab} 최근 거래`, '강남구'], ['~' + `성동구 성수동 ${lab} 최근 거래`, '성수동']] } };
    const code = R.codes[0], dong = R.dong || '';
    const D = E.commDoc ? await E.commDoc(code).catch(() => null) : null;
    if (!D || !D.tr) return null;
    const gu = String((B && B.g && B.g[code]) || (E.sggName && E.sggName(code)) || R.name || '').trim();   // 법정동 사전의 구 이름('서울 강남구') — 동 이름이 두 번 붙지 않게
    const to = String(D.to || '').slice(0, 6) || String(today || '').replace(/\D/g, '').slice(0, 6);
    if (E.tlist) await Promise.resolve(E.tlist()).catch(() => null);
    const P = periodOf(t, today);
    if (P.cal) { const CA = await calAnswer(K.k === 'cg' ? ['g', 'c'] : ks, P.cal, E, { code, dong, place: `${gu}${dong ? ' ' + dong : ''}`, lab, to, link: { t: `${gu}${dong ? ' ' + dong : ''} 상가·건물 거래 더 보기`, href: `mine/?t=c&cg=${code}${ks[0] === 'g' ? '&ck=g' : ''}` }, src: '국토교통부 상업업무용 부동산 매매 실거래' }); if (CA) return CA; }
    const from0 = P.cal ? P.cal.from.slice(0, 6) : ymAdd(to, -(P.mo - 1));
    const all = [];
    for (const k of ks) for (const r of (D.tr[k] || [])) if (!dong || r[1] === dong) all.push({ k, r });
    all.sort((a, b) => b.r[0] - a.r[0]);
    const inP = from => all.filter(x => String(x.r[0]).slice(0, 6) >= from && (!P.cal || (String(x.r[0]) >= P.cal.from && String(x.r[0]) <= P.cal.to)));
    let from = from0, rows = inP(from), widened = '';
    if (!rows.length && !P.said) { from = ymAdd(to, -11); rows = inP(from); if (rows.length) widened = '최근 6개월에는 신고된 거래가 없어 1년으로 넓혔어요. '; }
    /* 구 파일에는 종류마다 최근 300건만 있어요 — 그보다 앞선 기간은 '목록 밖'으로 밝힘 */
    const oldest = ks.map(k => (D.tr[k] || []).reduce((m, r) => Math.min(m, r[0]), 99999999)).reduce((a, b) => Math.max(a, b), 0);
    const cut = oldest && String(oldest).slice(0, 6) > from ? `구 전체 최근 거래 목록이 ${dot(oldest)}부터라 그 앞 거래는 '상가·건물' 화면에서 보세요. ` : '';
    const place = `${gu}${dong ? ' ' + dong : ''}`;
    const extra = leftWords(t, (R.used || []).concat([gu, dong]));
    const scope = extra.length ? `‘${extra.slice(0, 2).join(' ')}’처럼 거리·상권 범위는 공개 자료에 따로 나뉘어 있지 않아 ${dong || gu} 전체 거래로 보여 드려요. ` : '';
    const span = P.cal ? P.cal.label : cut ? `${dot(oldest)}~${ymT(to)}` : `${ymT(from)}~${ymT(to)}`;   // 구 목록이 기간 중간부터면 실제로 센 기간만(건수를 기간 전체처럼 말하지 않게)
    const link = { t: `${place} 상가·건물 거래 더 보기`, href: `mine/?t=c&cg=${code}${ks[0] === 'g' ? '&ck=g' : ''}` };
    const asOf = `출처: 국토교통부 상업업무용 부동산 매매 실거래(해제 신고 제외) · 자료 ${ymT(to)}까지 · 계약일 기준 · 지번은 공개 자료대로 일부 가림`;
    if (!rows.length) {
      const dl = dong && Array.isArray(D.dong) ? D.dong.filter(x => x[0] === dong && ks.indexOf(x[1]) >= 0).map(x => x[4]).filter(Boolean).sort().pop() : null;
      return { kind: 'comm_none', card: { head: `${place} ${lab} 거래는 ${span}에 신고된 것이 없어요`, ex: `${scope}거래가 없다는 뜻이 아니라 이 기간에 신고·공개된 거래가 없다는 뜻이에요(계약 뒤 30일 안에 신고).${dl ? ` 가장 최근 신고는 ${dot(dl)} 계약이에요.` : ''} ${cut}`.trim(), asOf }, links: [link], next: `기간을 넓혀 볼까요?`, quick: [['~' + `${place} ${lab} 최근 1년 거래`, '1년으로']] };
    }
    const nG = rows.filter(x => x.k === 'g').length, nC = rows.length - nG;
    const line = x => { const r = x.r, g = x.k === 'g', area = g ? r[6] : r[5], ppm = area > 0 ? r[8] / area : 0;
      const flag = [(r[9] & 1) ? '직거래' : '', (r[9] & 2) ? '지분' : ''].filter(Boolean).join('·');
      return [`${dot(r[0])} · ${r[1]}${g ? ' 통건물' : ' 구분'}${area > 0 ? ` · ${g ? '대지' : '전용'} ${f(area)}㎡(3.3㎡당 ${won(ppm * PY)})` : ''}${r[3] ? ` · ${r[3]}` : ''}${flag ? ` · ${flag}` : ''}`, won(r[8])]; };   // 휴대폰에서 값 칸이 넘치지 않게 금액만 오른쪽
    const top = rows[0];
    const head = `${place} ${lab} 최근 거래 — ${span} ${f(rows.length)}건${K.k === 'cg' ? `(통건물 ${nG}·구분 ${nC})` : ''}`;
    const ex = `${widened}${scope}가장 최근은 ${dot(top.r[0])} ${top.r[1]} ${top.k === 'g' ? '통건물' : '구분상가·사무실'} ${won(top.r[8])}이에요. ${P.said ? '' : '기간을 따로 말씀하지 않아 최근 6개월 기준이에요. '}통건물은 대지 3.3㎡당, 구분상가·사무실은 전용 3.3㎡당 값이라 서로 바로 비교하면 안 돼요. ${cut}`.trim();
    return { kind: 'comm_trades', card: { head, ex, ex2: rows.slice(0, 8).map(line), asOf }, links: [link], next: '건물마다 땅 크기·용도가 달라 금액만으로 비교하기 어려워요. 대지 3.3㎡당 값이나 다른 동과 비교해 볼까요?', quick: [['~' + `${gu} ${lab} 최근 1년 거래`, `${gu} 전체 1년`]] };
  }
  /* ---- 전국 시군구 × 종류 실제 자료 답(calc #463, 대표 12/21 05:05 '전국의 다양한 부동산을 물어보면 답해야 한다')
     오피스텔·빌라·단독/다가구·공장/창고·토지·분양권 — 지역을 말했는데 '지역을 적어 주세요'로 끝나던 것. 공개 파일(엔진이 국토교통부 실거래로 만든 것)만 씀:
       offi/{구}.json units[].t [계약일, 전용, 층, 금액, 표시…]   villa/{구}.json b[].tr ['계약일', 금액, 전용, 대지권, 층]
       house/{구}.json rt 최근 30건 [계약일, 동, 유형, 지번, 연면적, 대지, 준공, 금액, 거래 유형] · t.n 월별 건수(from~to)
       comm/{구}.json ind.tr.{c,g} 공장·창고 [계약일, 동, 지번, 용도, 용도지역, 건물면적, 대지면적, 층, 금액, 표시, 준공]
       land/{구}.json pj[지목] / e[동].pj[지목] = [일반 거래 수, 25%, 가운데, 75%, 90%, 지분 거래 수, 지분 가운데] ㎡당 원(pfrom~to) — 필지별 거래는 공개 파일에 없음
       presale/{구}.json rt 최근 30건 [계약일, 동, 단지, 지번, 전용, 층, 금액, 분/입, 거래 유형] · cx 단지별 최근 1년 건수
     금액 단위 만 원. 숫자는 파일 값 그대로(새 계산은 ㎡당·3.3㎡당 나누기와 가운데 값뿐). 기간 표기는 실제 계약일(달 단위 금지). */
  const PY = 400 / 121;   // 3.3㎡ 상수 규칙(메인 12/27 · tools/py-rule-test.js): 거래 ㎡당 값을 3.3㎡당으로 새로 바꾸는 곳 = 400/121
  const KQ = /(거래|실거래|팔렸|팔린|매매|시세|얼마|가격|평당|㎡당|최근|요즘|땅값|웃돈|프리미엄|피\s|피가|매물|동향)/;
  const KIND_FILE = { aptr: 'price', redev: 'redev/zone', room: 'rent/d', off: 'offi', villa: 'villa', house: 'house', fac: 'comm', land: 'land', presale: 'presale' };
  const KLINK = { aptr: ['아파트 실거래', 'mine/'], redev: ['재개발·재건축 구역 지도', 'redev/'], room: ['원룸·투룸 전월세', 'rent/?k=d'], off: ['오피스텔 시세', 'mine/?t=o'], villa: ['빌라 시세', 'mine/?t=v'], house: ['단독·다가구 주택', 'villa/'], fac: ['공장·창고 거래', 'mine/?t=c'], land: ['토지 분석', 'land/'], presale: ['분양권 시세', 'presale/'] };
  const KSRC = { aptr: '국토교통부 아파트 매매 실거래', redev: '서울시 정비사업 추진현황·국토교통부 도시정비사업 통합·지자체 공개 정비사업 자료', room: '국토교통부 단독·다가구·오피스텔 전월세 실거래', off: '국토교통부 오피스텔 매매 실거래', villa: '국토교통부 연립·다세대 매매 실거래', house: '국토교통부 단독·다가구 매매 실거래', fac: '국토교통부 공장·창고 등 매매 실거래',
    land: '국토교통부 토지 매매 실거래', presale: '국토교통부 아파트 분양권·입주권 전매 실거래' };
  /** 이 답(kindAnswer)이 맡는 종류 — 'off'|'villa'|'house'|'fac'|'land'|'presale' 또는 null */
  const ROOM = /(원룸|투룸|쓰리룸|[12]\s*룸|자취방|하숙)/;
  const REDEV = /(재개발|재건축|정비\s*구역|정비\s*사업|모아타운|가로주택|재정비촉진)/, REDEV_LIST = /(어디|구역들?\s*(알려|목록|보여|있)|목록|현황|진행\s*(상황|중)|몇\s*곳|어떤\s*곳|곳\s*있|있어|있나|알려|리스트)/;
  function kindKey(t) {
    const s0 = String(t || '');
    if (REDEV.test(s0) && REDEV_LIST.test(s0) && !/\d+\s*(구역|지구|차)|분담금|입주권|조합원|감정|이주|비례율/.test(s0)) return 'redev';
    if (/아파트/.test(s0) && !/(분양권|입주권|오피스텔|빌라|상가|토지|땅|전세|월세)/.test(s0) && /(실거래|최근\s*거래|거래\s*(내역|목록|사례)|거래된|팔린|최근에\s*거래)/.test(s0)) return 'aptr';
    if (ROOM.test(String(t || '')) && !/(아파트|오피스텔\s*말고)/.test(String(t || ''))) return 'room';
    const K = kindOf(t); if (!K || K.multi) return null;
    if (K.k === 'apt') return K.sub === 'presale' ? 'presale' : null;
    return KIND_FILE[K.k] && K.k !== 'g' && K.k !== 'c' ? K.k : null;
  }
  /** 종류 거래·시세 질문인지(세금·대출·수익률 계산 질문은 기존 상담 경로) */
  function kindQ(t) {
    const k = kindKey(t); if (!k) return false;
    const s = String(t || '');
    if (k === 'redev' || k === 'aptr') return true;
    if (k === 'room') return /(월세|전세|보증금|시세|얼마|가격|평균|최근|구하|방값)/.test(s) && !CALCQ.test(s.replace(/월세\s*받/g, ''));
    return KQ.test(s) && !CALCQ.test(s.replace(/웃돈|프리미엄/g, ''));
  }
  const med = a => { const x = a.filter(v => v > 0).sort((p, q) => p - q); return x.length ? x[Math.floor((x.length - 1) / 2)] : 0; };
  const pyw = v => won(v * PY);   // ㎡당 만 원 → 3.3㎡당
  /* 토지는 3.3㎡당 몇만 원대가 흔해서 만 원 단위로 반올림하면 '0만 원'·'1만 원'으로 뭉개짐(calc #488 청송군 임야) — 10만 원 미만은 천 원 단위까지 */
  const pywL = v => { const x = v * PY; if (!(x > 0)) return '-'; if (x >= 10) return won(x); let m = Math.floor(x), c = Math.round((x - m) * 10); if (c === 10) { m++; c = 0; } return m || c ? `${m ? f(m) + '만' : ''}${c ? (m ? ' ' : '') + c + '천' : ''} 원` : '1천 원 미만'; };
  /** 'YYYYMM' 달 → 실제 날짜 범위 글('2023년 12월 1일'·'2026년 11월 30일') — 기간은 달이 아니라 실제 날짜로(대표 12/20) */
  const ymD = (ym, end) => { ym = String(ym || ''); const y = +ym.slice(0, 4), m = +ym.slice(4, 6); return `${y}년 ${m}월 ${end ? new Date(Date.UTC(y, m, 0)).getUTCDate() : 1}일`; };
  const inDong = (d, dong) => !dong || d === dong || String(d || '').split(' ')[0] === dong || String(d || '').split(' ').pop() === dong;
  /** 방금 답한 종류·지역에 이어 묻는 짧은 말인지('1년으로 보기'·'최근 3개월'·'그럼 전(밭)은 평당 얼마야?'·'최근 거래 더 보여줘') — 종류·지역을 새로 말하지 않은 것만 */
  const FOLLOW = /(\d+\s*(개월|년)|올해|작년|이번\s*달|더\s*보여|더\s*알려|몇\s*건|건수|평당|㎡당|최근|전\(|밭|논|임야|대지|분양권만|입주권만|직거래)/;
  function followQ(t) { const s = String(t || ''); return s.length <= 30 && !kindOf(s) && FOLLOW.test(s); }
  /** '애월'·'탕정'처럼 읍·면·동 글자를 뺀 이름 — 그 시군구 안에서 하나로 맞으면 그 읍·면·동('제주 애월 토지'가 제주시 전체로 가던 것) */
  function shortDong(t, code, B, used) {
    const ds = (B && B.d && B.d[code]) || [];
    const u = (used || []).join(' ');
    for (const w0 of String(t || '').replace(/[?!？！.,~…'"“”‘’()]/g, ' ').split(/\s+/)) {
      const w = w0.replace(/(에서|으로|로|은|는|이|가|을|를|의|에|도|만)$/, '');
      if (w.length < 2 || u.indexOf(w) >= 0 || /(시|군|구)$/.test(w) || kindKey(w)) continue;   // '구례군 토지 시세'의 '토지'(종류)를 토지면으로 읽지 않음
      const hit = ds.filter(d => d === w + '읍' || d === w + '면' || d === w + '동');
      if (hit.length === 1) return hit[0];
    }
    return '';
  }
  /* ---------- 토지: 개별 거래 원자료(tx/land — 공용 trade-list loadTx)로 최근 1년 지목별 3.3㎡당 가운데 값 + 최근 거래 5건(calc #488, 대표 12/21 21:30)
     1년 안 거래가 지목에 5건 이상이면 가운데 값, 1~4건이면 'N건(사례)', 1년 안 거래가 없으면 2년 실제 거래를 사례로, 그것도 없으면 가장 최근 거래.
     3.3㎡당 가운데 값에는 지분 거래도 넣음(토지 원자료의 지분 거래 면적은 산 몫이라 ㎡당 값이 같은 기준 — 대표 12/26 08:18, trade-list shareIn('land','area')와 같은 규칙), 직거래도 넣고 'N건(직거래 M건 · 지분 K건 포함)'. ---------- */
  /* ---------- 달력 기간(작년·올해·지난 분기…) 답: 그 기간 원자료를 모두 읽어 셈 — 구 요약 목록(최근 300건·30건)으로 세지 않음 ----------
     못 받은 해·아직 신고 전·자료 시작 전이면 '없어요'라고 하지 않고 그 까닭을 밝힘(trade-list coverage). ks = 종류(c 상가 · g 통건물 · villa · house · fac · land · presale · off · aptr) */
  const TXOF = { c: 'comm', g: 'bldg', villa: 'villa', house: 'house', fac: 'indu', land: 'land', presale: 'presale' };
  async function calAnswer(ks, C, E, o) {
    const TL = TLOF(); if (!TL || !TL.loadTx || !TL.coverage) return null;
    const getJ = E.loadDoc ? p => { const i = p.lastIndexOf('/'); return E.loadDoc(p.slice(0, i), p.slice(i + 1)); } : undefined, end8 = o.to ? TL.calRange('ym' + ymAdd(o.to, -1), '20260101').to : '', L = [], V = [];
    for (const k of ks) {
      if (TXOF[k]) { const r = await TL.loadTx(TXOF[k], o.code, { from: C.from, to: C.to, getJ, getBin: E.getBin }).catch(() => null); V.push(TL.coverage(r, C.from, C.to)); (r || []).forEach(x => L.push(Object.assign({ k }, x))); continue; }
      const D = o.D || {}, rows = []; if (!/^(off|aptr)$/.test(k) || !Array.isArray(D.units)) return null;   // 오피스텔·아파트: 구 파일의 개별 계약 목록(최근 3년)
      for (const u of D.units || []) { const T = k === 'off' ? u.t : u[11]; for (const r of Array.isArray(T) ? T : []) rows.push({ k, date: String(r[0]), area: r[1], floor: r[2], amt: r[3], direct: (k === 'off' ? r[5] : r[4]) === 1 ? 1 : 0, name: k === 'off' ? u.n : u[2], dong: k === 'off' ? u.d : u[1] }); }
      const first = rows.reduce((m, r) => (r.date < m ? r.date : m), '99999999'), last = rows.reduce((m, r) => (r.date > m ? r.date : m), end8); V.push(TL.coverage({ tx: { idx: { from: first, to: last }, first: first.slice(0, 6) + '01', last, fail: [] } }, C.from, C.to));   /* 자료 끝 = 실제 마지막 계약일(드문 구는 자료 달의 앞 달 끝) */ rows.forEach(r => L.push(r));
    }
    const R = L.filter(r => r.date >= C.from && r.date <= C.to && r.amt > 0 && inDong(r.dong, o.dong) && (!o.want || r.sub === o.want)).sort((a, b) => b.date.localeCompare(a.date)), lost = V.map(v => v.say).filter((x, i, a) => x && a.indexOf(x) === i).join(' · ');
    const asOf = `출처: ${o.src}(해제 신고 제외) · 계약일 기준 · 지번은 공개 자료대로 일부 가림`;
    if (!R.length) return { kind: 'kind_none', card: { head: `${o.place} ${o.lab} ${C.label} ${V.every(v => v.zero) ? '거래는 신고된 것이 없어요' : '거래가 있는지 아직 확인할 수 없어요'}`, ex: V.every(v => v.zero) ? '그 기간 공개 자료를 모두 확인했어요. 계약 뒤 30일 안에 신고해서, 최근 계약은 나중에 들어올 수 있어요.' : `${lost}. 거래가 없다는 뜻이 아니에요.`, asOf }, links: [o.link], next: '최근 1년으로 볼까요?', quick: ['최근 1년', '최근 6개월'] };
    const unitA = r => (r.k === 'g' || r.k === 'house' || r.k === 'villa' ? r.land : r.area), lab = { g: '대지', house: '대지', villa: '대지지분', fac: '건물', land: '토지' }, ex2 = [];
    const meds = ks.map(k => { const U = R.filter(r => r.k === k && unitA(r) > 0 && (!r.share || k === 'g' || k === 'land')); return U.length >= 5 ? `${ks.length > 1 ? (k === 'g' ? '통건물 ' : '구분 상가·사무실 ') : ''}${lab[k] || '전용'} 3.3㎡당 가운데 값 ${pywL(med(U.map(r => r.amt / unitA(r))))}(${f(U.length)}건)` : ''; }).filter(Boolean);
    R.slice(0, 5).forEach(r => ex2.push([`${dot(r.date)} · ${r.dong || ''}${r.name ? ' ' + r.name : ''}${r.area > 0 ? ` · ${r.k === 'land' ? '토지' : r.k === 'house' || r.k === 'g' ? '연면적' : r.k === 'fac' ? '건물' : '전용'} ${f(r.area)}㎡` : ''}${unitA(r) > 0 ? ` · ${lab[r.k] || '전용'} 3.3㎡당 ${pywL(r.amt / unitA(r))}` : ''}${r.direct === 1 ? ' · 직거래' : ''}${r.share ? ' · 지분' : ''}`, won(r.amt)]));
    const nD = R.filter(r => r.direct === 1).length, nS = R.filter(r => r.share).length;
    return { kind: 'kind_trades', card: { head: `${o.place} ${o.lab} 거래 — ${C.label} ${f(R.length)}건${nD || nS ? `(${[nD ? `직거래 ${f(nD)}건` : '', nS ? `지분 ${f(nS)}건` : ''].filter(Boolean).join(' · ')} 포함)` : ''}`,
      ex: `${meds.length ? meds.join(', ') + '이에요. ' : '거래가 적어 가운데 값 대신 실제 거래를 보여 드려요. '}${C.label} 계약만 셌어요.${ks[0] === 'land' && !o.want ? ' 전·답·임야·대지가 섞인 값이라 지목을 말씀하시면 나눠 볼게요.' : ''}${lost ? ` 다만 ${lost}.` : ''}`, ex2, asOf }, links: [o.link], next: '다른 기간이나 다른 동으로 볼까요?', quick: ['최근 1년', '최근 6개월'] };
  }
  const TLOF = () => root.JDJ_TLIST || (typeof require === 'function' ? (() => { try { return require('./trade-list.js'); } catch (e) { return null; } })() : null);
  const LWANT = t => /(^|\s)전(\s|$|은|으로|\()|밭/.test(t) ? '전' : /(^|\s)(논|답)(\s|$|은|으로|\()/.test(t) ? '답' : /임야|(^|\s)산(\s|$)/.test(t) ? '임야' : /(대지|집\s*지을|건축)/.test(t) ? '대' : '';
  async function landRecent(t, E, code, dong, place, link, asOf) {
    const TL = (E.tlist ? await Promise.resolve(E.tlist()).catch(() => null) : null) || TLOF();
    if (!TL || !TL.loadTx || !E.loadDoc) return null;
    const getJ = p => { const i = p.lastIndexOf('/'); return E.loadDoc(p.slice(0, i), p.slice(i + 1)); };
    const LOST = { lost: 1 };   // 개별 거래 자료를 못 받음 — 부르는 쪽이 밝힘
    const idx = await getJ('tx/land/' + code).catch(() => null); if (!idx || !idx.to) return E.gone && E.gone('tx/land/' + code) ? null : LOST;
    const to = String(idx.to), y0 = String(+to.slice(0, 4) - 2) + '0101';
    let all = await TL.loadTx('land', code, { idx, from: y0, to, getJ, getBin: E.getBin }).catch(() => null);
    if (!all || !all.length || (all.tx && (all.tx.fail || []).length)) return !all || (all.tx && (all.tx.fail || []).length) ? LOST : null;   // 못 받은 해가 있으면 일부만 센 건수·값을 내지 않음
    all = all.filter(r => r.area > 0 && r.amt > 0 && inDong(r.dong, dong));
    const want = LWANT(t);
    const pool = want ? all.filter(r => r.sub === want) : all;
    const fr1 = TL.periodFrom(to, 12), fr2 = TL.periodFrom(to, 24);
    const R1 = pool.filter(r => r.date >= fr1 && r.date <= to);
    const u = r => r.amt / r.area;   // ㎡당 만 원
    const inU = r => !r.share || !TL.shareIn || TL.shareIn('land', 'area');
    const cntS = R => { const dn = R.filter(r => r.direct === 1).length, sn = R.filter(r => r.share).length, p = [dn ? `직거래 ${f(dn)}건` : '', sn ? `지분 ${f(sn)}건` : ''].filter(Boolean).join(' · '); return `${f(R.length)}건${p ? `(${p} 포함)` : ''}`; };
    const per1 = `${TL.dateLong(fr1)}~${TL.dateLong(to)} 계약`;
    let head, ex, ex2 = [], shown, mode;
    if (R1.length) {
      const by = {}; for (const r of R1) (by[r.sub || '기타'] = by[r.sub || '기타'] || []).push(r);
      const js = Object.keys(by).sort((a, b) => by[b].length - by[a].length);
      ex2 = js.slice(0, 4).map(j => { const L = by[j], ns = L.filter(inU); return ns.length >= 5 ? [`${j} · 최근 1년 ${cntS(L)} · 가운데 50% 범위 ${pywL(q(ns.map(u), 0.25))}~${pywL(q(ns.map(u), 0.75))}`, pywL(med(ns.map(u)))] : [`${j} · 최근 1년 ${cntS(L)} — 거래가 적어 아래 실제 거래 참고`, ns.length ? `${pywL(med(ns.map(u)))}(${ns.length}건)` : '지분 거래만']; });
      const lead = want || js[0], L0 = by[lead] || [], n0 = L0.filter(inU);
      mode = n0.length >= 5 ? 'med' : 'few';
      head = `${place} 토지 3.3㎡당 가격 — 최근 1년(${per1}) ${want ? want + ' ' : '지목별 '}가운데 값`;
      ex = mode === 'med'
        ? `${want ? '' : '거래가 가장 많은 '}${lead}(지목) 최근 1년 3.3㎡당 가운데 값은 ${pywL(med(n0.map(u)))}(㎡당 ${pywL(med(n0.map(u)) / PY)})이에요. 최근 1년 ${lead} 거래 ${cntS(L0)}${L0.length > n0.length ? ` 중 지분 거래 ${L0.length - n0.length}건을 뺀 ${f(n0.length)}건` : ''}으로 셌어요${n0.some(r => r.share) ? '(지분 거래는 산 몫의 면적으로 ㎡당 값을 셌어요)' : ''}. 땅은 같은 동이라도 도로·모양·용도지역에 따라 값 차이가 커서 아래 최근 실거래를 함께 보세요.`
        : `${lead}(지목) 최근 1년 실제 거래가 ${cntS(L0)}뿐이라 가운데 값 대신 실제 거래를 그대로 보여 드려요.`;
      shown = R1; if (want) head = head.replace(' 가운데 값', mode === 'med' ? ' 가운데 값' : ' 실제 거래');
    } else {
      const R2 = pool.filter(r => r.date >= fr2 && r.date <= to);
      shown = R2.length ? R2 : pool.slice(0, 5); mode = 'case';
      if (!shown.length) return null;
      head = `${place} 토지${want ? ' ' + want : ''} 최근 실제 거래 — ${TL.dateKo(shown[shown.length - 1].date)}~${TL.dateKo(shown[0].date)} ${cntS(shown)}`;
      ex = R2.length ? '최근 1년 거래가 없어 최근 2년 실제 거래를 그대로 보여 드려요(시세가 아니라 사례예요).' : '최근 2년에도 거래가 없어 가장 최근 실제 거래를 날짜와 함께 보여 드려요(시세가 아니라 사례예요).';
    }
    const trades = [];
    if (TL.table) { const tb = TL.table('land', shown, { g: code, gu: /\s/.test(place) ? '' : place, dong: dong || '', from: shown[shown.length - 1].date, to: shown[0].date }); if (tb && tb.rows && tb.rows.length) trades.push(tb); }
    const more = TL.href ? TL.href('land', { g: code, dong: dong || '', from: mode === 'case' ? shown[shown.length - 1].date : fr1, to }) : '';
    const lineOf = r => [`${TL.dateKo(r.date)} · ${r.dong} · ${r.sub || ''} · ${f(r.area)}㎡${r.zone ? ' · ' + r.zone : ''} · 3.3㎡당 ${pywL(u(r))}${r.direct === 1 ? ' · 직거래' : ''}${r.share ? ' · 지분' : ''}`, won(r.amt)];
    return { kind: 'kind_land', card: { head, ex, ex2: mode === 'case' ? shown.slice(0, 4).map(lineOf) : ex2, rows: shown.slice(0, 5).map(lineOf), trades, asOf: `${asOf} · ${TL.dateLong(to)} 계약까지` },
      links: (more ? [{ t: `최근 거래 더 보기 (${f(shown.length)}건)`, href: more }] : []).concat([link]), next: '전·답·임야·대지 중 어떤 땅인지, 또는 동(읍·면) 이름을 알려 주시면 그 기준으로 다시 볼게요.', quick: ['전(밭)', '답(논)', '임야', '대지'] };
  }
  const q = (a, p) => { const x = a.filter(v => v > 0).sort((m, n) => m - n); return x.length ? x[Math.min(x.length - 1, Math.floor((x.length - 1) * p))] : 0; };
  /** E: { bjd(), regionFind(t,B), loadDoc(f, code) }. 반환 { kind, card?, ask?, links, next } 또는 null(파일을 못 받음 — 지어낸 숫자 없음) */
  async function kindAnswer(t, E, today) {
    const k = kindKey(t); if (!k) return null;
    const K = kindOf(t), lab = k === 'presale' ? '분양권·입주권' : k === 'room' ? '원룸·투룸' : k === 'redev' ? '재개발·재건축 구역' : k === 'aptr' ? '아파트' : K.label;
    const B = E && E.bjd ? await E.bjd().catch(() => null) : null;
    const R = B && E.regionFind ? E.regionFind(t, B) : null;
    if (k === 'aptr' && (!R || !R.codes || R.codes.length !== 1 || (R.amb && R.amb.length))) return null;   // 지역 없는 아파트 질문은 기존 단지·시세 경로
    if (R && R.amb && R.amb.length) return { kind: 'kind_amb', ask: { t: `같은 이름 동이 여러 곳이에요. 어느 곳 ${lab} 거래인가요?`, why: '동마다 거래 목록이 달라서 지역을 맞춰야 정확해요', quick: R.amb.slice(0, 4).map(x => x.name) } };
    if (!R || !R.codes || R.codes.length !== 1) return { kind: 'kind_region', ask: { t: `어느 지역 ${lab} 거래를 볼까요? 시·군·구나 동 이름을 알려 주세요.`, why: `${lab} 실거래는 국토교통부가 시·군·구 단위로 공개해서, 지역을 알아야 실제 거래로 답할 수 있어요`,
      quick: R && R.codes && R.codes.length > 1 ? R.codes.slice(0, 4).map(c => (B.g && B.g[c]) || c) : [] } };
    const code = R.codes[0], dong = R.dong || shortDong(t, code, B, R.used);
    if (k === 'aptr' && leftWords(String(t).replace(/아파트|실거래가?|최근에?|거래(?:된|내역|목록|사례)?|팔린|건|만|더|몇/g, ' '), (R.used || []).concat([dong])).filter(w => !/^(알려|보여|궁금|어때|얼마|주세요|줘|요|동안|\d)/.test(w) && !/(어|요|야|니|나|까|죠|지|래)\??$/.test(w)).length) return null;   // 단지 이름이 남으면 기존 단지 경로
    const D = E.loadDoc ? await E.loadDoc(KIND_FILE[k], k === 'redev' ? 'index' : code).catch(() => null) : null;
    let gu = String((B && B.g && B.g[code]) || R.name || '').trim();
    if (!/\s/.test(gu) && /^(중|동|서|남|북|강서|강동)구$/.test(gu) && B && B.sd && B.sd[code.slice(0, 2)]) gu = `${B.sd[code.slice(0, 2)].slice(1).filter(a => a.length >= 2 && String(t).indexOf(a) >= 0).sort((a, b) => b.length - a.length)[0] || B.sd[code.slice(0, 2)][1] || ''} ${gu}`.trim();   // '울산 남구'·'부산 중구'(구 이름만으로는 어느 도시인지 모름)
    const place = `${gu}${dong ? ' ' + dong : ''}`;
    const link = { t: `${place} ${KLINK[k][0]} 더 보기`, href: KLINK[k][1] + (KLINK[k][1].indexOf('?') >= 0 ? '&' : '?') + 'cg=' + code };
    if (E.tlist) await Promise.resolve(E.tlist()).catch(() => null);
    if (k === 'land' && !D && !periodOf(t, today).cal) { const LA0 = await landRecent(t, E, code, dong, place, link, `출처: ${KSRC[k]}(해제 신고 제외) · 계약일 기준 · 지번은 공개 자료대로 일부 가림`); if (LA0 && !LA0.lost) return LA0; }   // 지목 묶음 파일이 없어도 개별 거래 자료로
    if (!D) return { kind: 'kind_nofile', card: { head: E.gone && E.gone(KIND_FILE[k] + '/' + code) ? `${place} ${lab} 공개 거래 자료가 아직 없어요` : `${place} ${lab} 거래 자료를 확인하지 못했어요`, ex: `국토교통부 공개 실거래에서 이 지역 ${lab} 거래를 아직 받지 못했거나 신고된 거래가 없어요. 숫자를 짐작해서 드리지 않을게요.`, asOf: `출처: ${KSRC[k]}` }, links: [link], next: '다른 지역이나 다른 종류로 볼까요?' };
    const to = String(D.to || (D.hist && D.hist.to) || '').replace(/\D/g, '').slice(0, 6) || String(today || '').replace(/\D/g, '').slice(0, 6);
    /* 대표 12/21 21:30 '최근 3년 중간값을 시세라고 하면 안 된다' — 기간을 말하지 않으면 시세(가운데 값)는 최근 1년 기준만(전에는 6개월) */
    const P = (p => p.said ? p : Object.assign(p, { mo: 12 }))(periodOf(t, today));
    if (P.cal && !/^(room|redev)$/.test(k)) { const CA = await calAnswer([k], P.cal, E, { code, dong, place, lab: k === 'land' && LWANT(t) ? `토지(${LWANT(t)})` : lab, to, link, src: KSRC[k], D, want: k === 'land' ? LWANT(t) : '' }); if (CA) return CA; }
    const from0 = P.cal ? P.cal.from.slice(0, 6) : ymAdd(to, -(P.mo - 1));
    const asOf = `출처: ${KSRC[k]}(해제 신고 제외) · 계약일 기준 · 지번은 공개 자료대로 일부 가림`;
    if (k === 'redev') {
      /* 정비구역 목록(redev/zone/index.json — 엔진 redev_detail.py, 전국 3천여 곳: 공식 공개 자료의 단계·기준 달 그대로) — '{지역} 재개발 구역 어디 있어?'가
         지하철역 찾기('단지를 찾지 못했어요')·재개발 단계 되묻기로 가던 것. 구역 이름을 말했으면(목록에 그 이름) 기존 재개발 상담으로 넘김(null) */
      const asofT = a => { const s = String(a || '').replace(/\D/g, ''); return s.length >= 8 ? dot(s) : s.length === 6 ? ymT(s) : s; };   // 구역 자료 기준일(날짜가 있으면 날짜, 서울 파일은 달까지만 공개)
      const TY = { rd: '재개발', rb: '재건축', ct: '도시정비형 재개발', dd: '단독주택 재건축', re: '주거환경개선', moa: '모아타운', garo: '가로주택정비', sr: '소규모 재건축', sd: '소규모 재개발', ja: '자율주택정비', rm: '리모델링', jh: '지역주택조합' };
      /* 구역 목록의 시군구 코드가 빈 곳(대구 183·부산 41·광주 32·전남 7·인천 5·세종 1곳 — 원자료에 코드 없이 '시·도 + 구 이름'만)은 이름으로 맞춤.
         2026 개편으로 광주·전남은 '전남광주' 코드(12…)라, 시·도 이름은 bjd.json 별칭(광주광역시·전라남도)으로 견줌 */
      const sdA = (B && B.sd && B.sd[code.slice(0, 2)]) || [], gn0 = String((B && B.g && B.g[code]) || '').replace(/\s/g, '');
      const guEq = gn => { const a = String(gn || '').replace(/\s/g, '').replace(/시(?=[가-힣]+구$)/, ''), b = gn0.replace(/시(?=[가-힣]+구$)/, ''); return !!a && (a === b || a === gn0 || (b.length > a.length && b.endsWith(a) && /구$/.test(a) && b.length - a.length <= 3) || (a === '세종특별자치시' && /^세종/.test(b))); };
      const zs = ((D && D.z) || []).filter(z => z && z.n && !/테스트/.test(z.n) && (z.g ? z.g === code : sdA.indexOf(z.sido) >= 0 && guEq(z.gn)));
      const nm = x => String(x || '').replace(/\s|재개발|재건축|정비구역|구역|아파트/g, '');
      if (zs.some(z => nm(z.n).length >= 2 && nm(t).indexOf(nm(z.n)) >= 0)) return null;
      const want = /재건축/.test(t) && !/재개발/.test(t) ? z => /rb|dd|sr|rm/.test(z.t) : /재개발/.test(t) && !/재건축/.test(t) ? z => /rd|ct|sd|re/.test(z.t) : () => true;
      let L0 = zs.filter(want), other = '';
      if (!L0.length && zs.length) { L0 = zs; other = `물어보신 ${/재건축/.test(t) && !/재개발/.test(t) ? '재건축' : '재개발'} 구역은 공개 자료에 없고, 다른 정비사업 구역이 있어요. `; }
      const L = L0.sort((a, b) => (b.lv || 0) - (a.lv || 0) || String(a.n).localeCompare(String(b.n), 'ko'));
      if (!L.length) return { kind: 'kind_none', card: { head: `${gu} ${zs.length ? (/재건축/.test(t) ? '재건축' : '재개발') + ' ' : ''}정비구역은 공개 자료에서 찾지 못했어요`, ex: `집예보가 모은 공식 공개 정비사업 자료(전국 ${f(((D && D.z) || []).length)}곳)에 ${gu} 구역이 ${zs.length ? '있지만 물어보신 종류는 없어요' : '없어요'}. 새로 지정·고시된 구역은 반영이 늦을 수 있어요.`, asOf: `출처: ${KSRC[k]}` }, links: [link], next: '다른 지역이나 재건축·재개발 다른 종류로 볼까요?' };
      const byT = {}; for (const z of L) byT[TY[z.t] || '기타'] = (byT[TY[z.t] || '기타'] || 0) + 1;
      const asof = L.map(z => String(z.asof || '')).filter(Boolean).sort().pop() || '';
      return { kind: 'kind_redev', card: { head: `${gu} ${other ? '' : /재건축/.test(t) && !/재개발/.test(t) ? '재건축 등 ' : /재개발/.test(t) && !/재건축/.test(t) ? '재개발 등 ' : '재개발·재건축 등 '}정비구역 ${f(L.length)}곳`,
        ex: `${other}${Object.keys(byT).map(x => `${x} ${byT[x]}곳`).join(' · ')}. 사업이 많이 진행된 곳부터 보여 드려요(단계는 공식 공개 자료 기준이라 최근 변경이 늦게 반영될 수 있어요). 구역 이름을 말씀하시면 단계·일정·분담금 어림까지 이어서 볼게요.`,
        ex2: L.slice(0, 8).map(z => [`${z.n} · ${TY[z.t] || '정비사업'}${z.asof ? ` · ${asofT(z.asof)} 기준` : ''}`, z.sn || '단계 확인 중']), asOf: `출처: ${KSRC[k]}${asof ? ` · 가장 최근 자료 ${asofT(asof)}` : ''}` },
        links: [link], next: '궁금한 구역 이름을 알려 주시면 단계·남은 절차·분담금 어림을 이어서 볼게요.', quick: L.slice(0, 3).map(z => z.n) };
    }
    if (k === 'room') {
      /* 원룸·투룸: 다가구·단독 전월세(rent/d — 동×면적대, 30㎡ 미만 = 원룸형, 30~50㎡ = 투룸형) + 소형 오피스텔(rent/o — 전용 40㎡ 이하 개별 계약).
         rent/d 단위 [동, 면적대, 3년 전세 수, 3년 월세 수, 전세 시계열, 월세 보증금 시계열, 월세 시계열, 대표 면적] — 시계열은 [시작 칸, 월별 값…](m0 부터, 0 = 그달 없음) */
      const two = /(투룸|2\s*룸|쓰리룸)/.test(t), bands = two ? ['30~50㎡'] : ['30㎡ 미만'];
      const lastV = sr => { if (!Array.isArray(sr)) return [0, -1]; for (let i = sr.length - 1; i >= 1; i--) if (sr[i] > 0) return [sr[i], sr[0] + i - 1]; return [0, -1]; };
      const mAt = i => ymAdd(String(D.m0 || ''), i);
      const ds = (D.units || []).filter(u => bands.indexOf(u[1]) >= 0 && inDong(u[0], dong)).map(u => { const wd = lastV(u[5]), wr = lastV(u[6]), j = lastV(u[4]); return { dg: u[0], b: u[1], nj: u[2], nw: u[3], wd: wd[0], wr: wr[0], wm: wr[1] >= 0 ? mAt(wr[1]) : '', j: j[0] }; })
        .filter(x => x.nw > 0 || x.nj > 0).sort((a, b) => b.nw - a.nw);
      const O = E.loadDoc ? await E.loadDoc('rent/o', code).catch(() => null) : null;
      const oc = [];
      for (const u of (O && O.units) || []) { if (!inDong(u[0], dong) || !(+u[4] > 0) || +u[4] > (two ? 60 : 40) || (!two && false)) continue; const L = Array.isArray(u[10]) ? u[10] : []; for (const r of L) if (Array.isArray(r) && r[4] > 0 && String(r[0]).slice(0, 6) >= ymAdd(String(O.to || to).slice(0, 6), -5)) oc.push({ d: r[0], a: r[1], dep: r[3], mr: r[4], nm: u[1], dg: u[0] }); }
      oc.sort((a, b) => b.d - a.d);
      if (!ds.length && !oc.length) return { kind: 'kind_none', card: { head: `${place} ${lab} 전월세 신고 자료가 없어요`, ex: '다가구·단독 원룸과 소형 오피스텔 전월세에서 이 지역 계약을 찾지 못했어요. 숫자를 짐작해서 드리지 않을게요.', asOf: `출처: ${KSRC[k]}` }, links: [link], next: '이웃 지역으로 볼까요?' };
      const wdM = med(ds.filter(x => x.wr > 0).map(x => x.wd)), wrM = med(ds.filter(x => x.wr > 0).map(x => x.wr)), jM = med(ds.map(x => x.j));
      const oDep = med(oc.map(x => x.dep)), oMr = med(oc.map(x => x.mr));
      const lines = ds.slice(0, 4).map(x => [`${x.dg} · 다가구·단독 ${x.b} · 최근 3년 월세 ${f(x.nw)}건`, x.wr > 0 ? `보증금 ${won(x.wd)} · 월 ${won(x.wr)}` : x.j > 0 ? `전세 ${won(x.j)}` : '-'])
        .concat(oc.slice(0, 3).map(x => [`${dot(x.d)} · ${x.dg} ${x.nm} · 오피스텔 전용 ${f(x.a)}㎡`, `보증금 ${won(x.dep)} · 월 ${won(x.mr)}`]));
      const parts = [];
      if (wrM) parts.push(`다가구·단독 ${two ? '투룸형(30~50㎡)' : '원룸형(30㎡ 미만)'} 월세는 동별 최근 값의 가운데가 보증금 ${won(wdM)}에 월 ${won(wrM)} 안팎이에요`);
      if (jM && !wrM) parts.push(`다가구·단독 ${two ? '투룸형' : '원룸형'} 전세는 동별 최근 값의 가운데가 ${won(jM)}이에요`);
      if (oMr) parts.push(`소형 오피스텔(전용 ${two ? '60' : '40'}㎡ 이하) 최근 6개월 월세 ${f(oc.length)}건의 가운데는 보증금 ${won(oDep)}에 월 ${won(oMr)}이에요(가장 최근 계약 ${dot(oc[0].d)})`);
      return { kind: 'kind_room', card: { head: `${place} ${lab} 월세 — 다가구·단독${oc.length ? '·소형 오피스텔' : ''} 실제 신고 계약`,
        ex: `${parts.join('. ')}. 보증금을 올리면 월세가 내려가요. 다가구 원룸은 건물마다 신고되지 않는 계약도 있어 실제 시장과 다를 수 있어요.`, ex2: lines, asOf: `출처: ${KSRC[k]} · 계약일 기준 · 다가구·단독 ${String(D.last || '').length >= 8 ? dot(D.last) : ymT(String(D.to || '').slice(0, 6))} 계약까지 · 동별 값은 그 동 최근 3개월 가운데 값` },
        links: [link, { t: '오피스텔 전월세 보기', href: 'rent/?k=o&cg=' + code }], next: two ? '원룸(30㎡ 미만)으로도 볼까요? 동 이름을 알려 주시면 그 동만 볼게요.' : '투룸(30~50㎡)으로도 볼까요? 동 이름을 알려 주시면 그 동만 볼게요.', quick: [two ? '원룸으로 보기' : '투룸으로 보기'] };
    }
    if (k === 'land') {
      const LA = await landRecent(t, E, code, dong, place, link, asOf);
      if (LA && !LA.lost) return LA;
      const lostT = LA && LA.lost ? ' 개별 거래 자료는 지금 받지 못했어요(거래가 없다는 뜻이 아니에요).' : '';
      /* 연도별 원자료를 못 받았을 때만: 공개 파일 y(지목별 연도 가운데 값) 중 올해 값 — 3년 묶음(pj) 가운데 값은 시세로 쓰지 않음(대표 12/21 21:30) */
      const yr = {}; for (const j of Object.keys(D.y || {})) { const L = (D.y[j] || []).filter(x => Array.isArray(x) && x[1] > 0 && x[2] > 0); const z = L[L.length - 1]; if (z && String(z[0]) === to.slice(0, 4)) yr[j] = z; }
      const yrows = Object.keys(yr).map(j => [j, yr[j][1], yr[j][2]]).sort((a, b) => b[1] - a[1]);
      if (yrows.length && !dong) {
        const sp1 = `${to.slice(0, 4)}년 1월 1일~${ymD(to, 1)} 계약`;
        return { kind: 'kind_land', card: { head: `${place} 토지 3.3㎡당 가격 — ${sp1} 지목별 가운데 값`, ex: `거래가 가장 많은 ${yrows[0][0]}(지목) 3.3㎡당 가운데 값은 ${pywL(yrows[0][2] / 1e4)}(${f(yrows[0][1])}건)이에요. 필지별 최근 거래는 토지 화면에서 보세요(지금 개별 거래 자료를 불러오지 못했어요).`,
          ex2: yrows.slice(0, 4).map(r => [`${r[0]} · ${f(r[1])}건`, pywL(r[2] / 1e4)]), asOf }, links: [link], next: '전·답·임야·대지 중 어떤 땅인지 알려 주시면 그 기준으로 다시 볼게요.', quick: ['전(밭)', '답(논)', '임야', '대지'] };
      }
      const src = dong && D.e && D.e[dong] ? D.e[dong] : D;
      const pj = (src && src.pj) || {};
      const rows = Object.keys(pj).map(j => [j].concat(pj[j])).filter(r => r[1] > 0 && r[3] > 0).sort((a, b) => b[1] - a[1]);
      const V2 = (D.pjv || 0) >= 2;   // 엔진 land_feed pjv 2: pj[0] = 지분 포함 수(산 몫 면적이라 ㎡당에 넣음), pj[5] = 그중 지분 수 · 그 전: pj[0] = 일반 수
      const nAll = Object.keys(pj).reduce((s, j) => s + (pj[j][0] || 0) + (V2 ? 0 : pj[j][5] || 0), 0);
      const cnt = r => V2 ? `거래 ${f(r[1])}건${r[6] ? `(지분 ${f(r[6])}건 포함)` : ''}` : `일반 거래 ${f(r[1])}건`;
      const sp = `${ymD(D.pfrom || from0)}~${ymD(to, 1)} 계약`;
      if (!rows.length) return { kind: 'kind_none', card: { head: `${place} 토지 거래는 ${sp} 중 지목별 가격을 낼 만큼 신고된 것이 없어요`, ex: `지분 거래까지 ${f(nAll)}건이에요. 거래가 적어 가운데 값을 내지 않았어요(짐작 금지).${lostT}`, asOf }, links: [link], next: '시·군 전체나 이웃 동으로 넓혀 볼까요?' };
      const want = /(^|\s)전(\s|$|은|으로|\()|밭/.test(t) ? '전' : /(^|\s)(논|답)(\s|$|은|으로|\()/.test(t) ? '답' : /임야|(^|\s)산(\s|$)/.test(t) ? '임야' : /(대지|집\s*지을|건축)/.test(t) ? '대' : '';
      const top = want && pj[want] && pj[want][2] ? [[want].concat(pj[want])] : rows.slice(0, 5);
      const line = r => [`${r[0]} · ${f(r[1])}건 · 가운데 50% 범위 ${pywL(r[2] / 1e4)}~${pywL(r[4] / 1e4)}(3.3㎡당)`, `${pywL(r[3] / 1e4)}`];
      const lead = top[0];
      return { kind: 'kind_land', card: { head: `${place} 토지 3.3㎡당 참고 값 — ${sp} 지목별 가운데 값(3년 묶음 — 최근 1년 값은 토지 화면에서 보세요)`,
        ex: `${want ? '' : '거래가 가장 많은 '}${lead[0]}(지목) 3.3㎡당 가운데 값은 ${pywL(lead[3] / 1e4)}(㎡당 ${pywL(lead[3] / 1e4 / PY)}, ${cnt(lead)}${lead[1] < 5 ? ` · ${f(lead[1])}건 기준이라 참고용이에요` : ''})이에요.${V2 ? ' 지분 거래도 산 몫의 면적으로 ㎡당 값을 셌어요.' : ' 지분 거래는 값이 달라서 따로 셌어요.'} 땅은 같은 동이라도 도로·모양·용도지역에 따라 값 차이가 커요. 필지별 거래 목록은 토지 화면에서 보세요.${lostT}`,
        ex2: top.map(line), asOf: `${asOf} · 지목별 가운데 값(${V2 ? '지분 거래 포함' : '지분 거래 제외'})` }, links: [link], next: '전·답·임야·대지 중 어떤 땅인지, 또는 용도지역을 알려 주시면 그 기준으로 다시 볼게요.', quick: ['전(밭)', '답(논)', '임야', '대지'] };
    }
    let all = [];
    if (k === 'aptr') for (const u of D.units || []) { if (!Array.isArray(u) || !inDong(u[1], dong)) continue; const L = Array.isArray(u[11]) ? u[11] : []; for (const r of L) if (Array.isArray(r)) all.push({ d: +r[0], a: r[1], fl: r[2], p: r[3], dir: r[4] === 1, nm: u[2], dg: u[1] }); }

    if (k === 'off') for (const u of D.units || []) { if (!inDong(u.d, dong)) continue; for (const r of u.t || []) all.push({ d: r[0], a: r[1], fl: r[2], p: r[3], dir: r[5] === 1, nm: u.n, dg: u.d }); }   // 오피스텔 t: [계약일, 전용, 층, 금액, 신고가 1/0, 직거래 1/0](trade-list 와 같은 칸 — 넷째 칸은 직거래가 아님)
    else if (k === 'villa') for (const b of D.b || []) { if (!inDong(b.d, dong)) continue; for (const r of b.tr || []) all.push({ d: +r[0], p: r[1], a: r[2], l: r[3], fl: r[4], dir: r.length > 5 && r[5] === 1, nm: b.n, dg: b.d }); }   // 빌라 카드 tr 여섯째 칸 = 직거래(엔진 #453)
    else if (k === 'house') for (const r of (Array.isArray(D.ta) ? D.ta.concat(...Object.values(D.e || {}).map(e => (e && e.sold) || [])) : D.rt) || []) { if (!Array.isArray(r) || !inDong(r[1], dong)) continue; all.push({ d: +r[0], dg: r[1], nm: r[2], a: r[4], l: r[5], p: r[7], dir: /직거래/.test(r[8] || '') }); }
    else if (k === 'fac') for (const kk of ['c', 'g']) for (const r of (((D.ind || {}).tr || {})[kk] || [])) { if (!inDong(r[1], dong)) continue; all.push({ d: +r[0], dg: r[1], nm: r[3], a: r[5], l: r[6], p: r[8], dir: !!(+r[9] & 1), share: !!(+r[9] & 2) }); }
    else if (k === 'presale') for (const r of D.rt || []) { if (!inDong(r[1], dong)) continue; all.push({ d: +r[0], dg: r[1], nm: r[2], a: r[4], fl: r[5], p: r[6], ty: r[7], dir: /직거래/.test(r[8] || '') }); }
    all = all.filter(x => x.d && x.p > 0).sort((a, b) => b.d - a.d);
    const recentOnly = (k === 'house' && !Array.isArray(D.ta)) || k === 'presale';   // 공개 파일에 최근 30건만 — 건수는 월별 집계로(단독·다가구는 엔진 #505 ta 가 있으면 최근 2년 전부라 그대로 셈)
    const inP = from => all.filter(x => String(x.d).slice(0, 6) >= from && (!P.cal || (String(x.d) >= P.cal.from && String(x.d) <= P.cal.to)));
    let from = from0, rows = inP(from), widened = '';
    let mode = 'med';   // med: 그 기간 가운데 값 · case: 가운데 값 없이 실제 거래 사례만(대표 12/21 21:30 — 2년 넘게 넓혀 '시세'라고 하지 않음)
    if (!rows.length && !P.said) { from = ymAdd(to, -23); rows = inP(from); if (rows.length) { widened = '최근 1년 거래가 없어 최근 2년 실제 거래를 그대로 보여 드려요(시세가 아니라 사례예요). '; mode = 'case'; } }
    if (!rows.length && !P.said && all.length) { rows = all.slice(0, 5); from = String(rows[rows.length - 1].d).slice(0, 6); widened = '최근 2년에도 신고된 거래가 없어 가장 최근 실제 거래를 날짜와 함께 보여 드려요(시세가 아니라 사례예요). '; mode = 'case'; }
    if (!rows.length) return { kind: 'kind_none', card: { head: `${place} ${lab} 거래는 ${P.said ? '말씀하신 기간에' : '최근 1년 동안'} 신고된 것이 없어요`, ex: `거래가 없다는 뜻이 아니라 신고·공개된 거래가 없다는 뜻이에요(계약 뒤 30일 안에 신고). 확인한 자료는 ${ymT(to)} 계약분까지예요.`, asOf }, links: [link], next: '기간을 넓히거나 이웃 지역으로 볼까요?' };
    let span = `${dot(rows[rows.length - 1].d)}~${dot(rows[0].d)}`;
    let cnt = rows.length, cntNote = '';
    if (recentOnly) {
      const n = (k === 'house' ? (D.t || {}).n : null) || null, f0 = String(D.from || '');
      if (Array.isArray(n) && f0 && !dong) { const i0 = (+from.slice(0, 4) - +f0.slice(0, 4)) * 12 + (+from.slice(4, 6) - +f0.slice(4, 6)); const s = n.slice(Math.max(0, i0)).reduce((a, b) => a + (b || 0), 0); if (s >= cnt) { cnt = s; cntNote = `건수는 ${ymT(from)} 계약분부터 ${dot(rows[0].d)}까지 월별 신고 합계이고, 아래 목록은 그중 최근 ${Math.min(5, rows.length)}건이에요`; } }
      else if (k === 'presale' && D.cx) { const cs = D.cx.filter(c => inDong(c.e, dong)); const s = cs.reduce((a, c) => a + (c.b12 || 0) + (c.i12 || 0), 0); if (s > cnt) { cnt = s; cntNote = `건수는 최근 1년 단지별 분양권·입주권 전매 합계이고, 아래 목록은 그중 최근 ${Math.min(5, rows.length)}건이에요`; } }
      if (!cntNote) cntNote = `공개 목록에 있는 최근 ${rows.length}건만 셌어요`;
    }
    if (k === 'house' && !widened && Array.isArray(D.ta) && D.c2 && D.c2.from && from < String(D.c2.from)) cntNote = `개별 거래 목록은 ${ymT(String(D.c2.from))} 계약분부터 있어 그 전 거래는 이 건수에 없어요`;   // ta 창(최근 2년) 밖 기간을 물었을 때
    const unitOf = x => k === 'villa' ? (x.l > 0 ? x.p / x.l : 0) : k === 'house' || (k === 'fac' && x.l > 0 && !(x.a > 0)) ? (x.l > 0 ? x.p / x.l : 0) : (x.a > 0 ? x.p / x.a : 0);
    const uLab = k === 'villa' ? '대지지분' : k === 'house' ? '대지' : k === 'fac' ? '건물' : '전용';
    /* 대표 12/21 09:05 '직거래도 빼지 말고 모든 거래 그대로, 직거래라고 표기' — 가운데 값은 직거래 포함, 지분 거래만 뺌(일부 지분 값이라 전체 시세가 아님) */
    const noShare = rows.filter(x => !x.share), nDir = rows.filter(x => x.dir).length;
    if (mode === 'med' && noShare.length < 5) mode = 'few';   // 1~4건: 가운데 값 대신 실제 거래 N건(사례 중심)
    const m3 = mode === 'med' ? med(noShare.map(unitOf)) : 0;
    const line = x => [`${dot(x.d)} · ${x.dg || ''}${x.nm ? ' ' + x.nm : ''}${x.a > 0 ? ` · ${k === 'house' ? '연면적' : k === 'fac' ? '건물' : '전용'} ${f(x.a)}㎡` : ''}${x.fl ? ` · ${x.fl}층` : ''}${x.ty ? ` · ${x.ty === '입' ? '입주권' : '분양권'}` : ''}${unitOf(x) > 0 ? ` · ${uLab} 3.3㎡당 ${pyw(unitOf(x))}` : ''}${x.dir ? ' · 직거래' : ''}${x.share ? ' · 지분' : ''}`, won(x.p)];
    const top = rows[0];
    const pre = k === 'presale' && /(웃돈|프리미엄|피\s|피가)/.test(t) ? '웃돈(프리미엄)은 분양가를 알아야 계산할 수 있어서, 단지 이름을 알려 주시면 그 단지 분양가와 비교해 드릴게요. 먼저 실제 전매 거래예요. ' : '';
    if (recentOnly && cnt > rows.length) { const kd = d => { const x = String(d); return `${+x.slice(0, 4)}년 ${+x.slice(4, 6)}월 ${+x.slice(6, 8)}일`; }; span = /최근 1년/.test(cntNote) ? `최근 1년(~${kd(rows[0].d)})` : `${ymD(from)}~${kd(rows[0].d)}`; }
    const head = `${place} ${lab} 최근 거래 — ${span} ${f(cnt)}건${nDir && cnt === rows.length ? `(직거래 ${f(nDir)}건 포함)` : ''}`;
    const ex = `${pre}${widened}${cntNote ? cntNote + '. ' : ''}가장 최근은 ${dot(top.d)} ${top.dg || ''}${top.nm ? ' ' + top.nm : ''} ${won(top.p)}이에요.${m3 ? ` 이 기간 ${uLab} 3.3㎡당 가운데 값은 ${pyw(m3)}이에요(${f(noShare.length)}건${nDir ? `, 직거래 ${f(nDir)}건 포함` : ''}${noShare.length < rows.length ? ` · 지분 거래 ${f(rows.length - noShare.length)}건 제외` : ''}).` : mode === 'few' ? ` ${P.said ? '이 기간' : '최근 1년'} 실제 거래가 ${f(rows.length)}건${nDir ? `(직거래 ${f(nDir)}건 포함)` : ''}뿐이라 가운데 값 대신 실제 거래를 그대로 보여 드려요.` : ''} ${P.said || /최근 1년/.test(cntNote) || widened ? '' : '기간을 따로 말씀하지 않아 최근 1년 기준이에요.'}`.trim();
    return { kind: 'kind_trades', card: { head, ex, ex2: rows.slice(0, 5).map(line), asOf }, links: [link],
      next: `더 보기에서 ${lab} 거래 전체를 볼 수 있어요. 기간을 바꾸거나(예: 6개월) 동 이름으로 좁혀 볼까요?`, quick: ['최근 6개월', '최근 3개월'] };
  }
  /** 아파트로 바꿔 답하지 않을 때 그 종류 화면 안내 */
  function elsewhere(t) {
    const K = kindOf(t); if (!K || K.k === 'apt') return null;
    const L = { g: ['상가·건물 거래', 'mine/?t=c&ck=g'], c: ['상가·건물 거래', 'mine/?t=c'], cg: ['상가·건물 거래', 'mine/?t=c'], off: ['오피스텔 시세', 'mine/?t=o'], villa: ['빌라 시세', 'mine/?t=v'], house: ['단독·다가구 주택', 'villa/'], land: ['토지 분석', 'land/'], fac: ['토지 분석', 'land/'] }[K.k];
    return { say: `${K.label} 질문으로 알아들었어요. 아파트 단지 자료로 바꿔 답하지 않을게요. ${K.label}${/[가-힣]$/.test(K.label) && (K.label.charCodeAt(K.label.length - 1) - 0xAC00) % 28 ? '은' : '는'} 지역(구·동)이나 주소를 함께 적어 주시면 그 종류 자료로 찾아 드려요.`, links: L ? [{ t: L[0], href: L[1] }] : [] };
  }
  /** 이어 묻기('최근 6개월')가 새 기간을 말하면 앞 질문의 기간 말을 뺌 — 둘을 이어 붙이면 앞 기간('작년')이 이기던 것 */
  const PER_RX = /최근\s*(?:\d+\s*(?:년|개월|달|주|일)|한\s*달|일\s*년|반\s*년)(?:간|치|동안)?|(?:재작년|작년|지난\s*해(?!운대|남|안)|전년|올해|금년|이번\s*해(?!운대|남|안)|20\d\d\s*년)(?:도)?(?:\s*(?:[상하]반기|(?<!\d)[1-4]\s*분기|\d{1,2}\s*월(?:\s*(?:부터|~)\s*\d{1,2}\s*월)?))?|올\s*(?=[상하]반기)[상하]반기|(?:지지난|이번|지난|저번|직전)\s*(?:분기|반기|달|주)(?!택)|(?<![가-힣\d])(?:[상하]반기|[1-4]\s*분기)/g;
  const dropPeriod = (before, now) => { PER_RX.lastIndex = 0; if (!PER_RX.test(String(now || ''))) return String(before || ''); return String(before || '').replace(PER_RX, ' ').replace(/\s+/g, ' ').trim(); };
  const API = { dropPeriod, kindOf, mismatch, commQ, commAnswer, elsewhere, periodOf, leftWords, kindKey, kindQ, kindAnswer, followQ, shortDong };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_AKIND = API;
})(typeof window !== 'undefined' ? window : this);
