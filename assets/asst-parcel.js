/* 지번·도로명 주소 시세(내 비서 — 대표 2026-12-21 20:37 '심각하다' · '집예보만의 자료를 왜 사용 못 하지?')
   고객이 '장흥군 회진면 회진리 ○○번지 시세 알려줘'처럼 주소를 말하면:
   ① 구글 서버 landAddr(full=1) — 주소 검색으로 필지 고유번호 → 건축HUB 건축물대장(표제부·부속 지번·용도지역·층별)·공시지가·토지특성(공적 자료)
   ② 같은 읍·면·동 실거래(공개 원자료 tx — 통건물·단독·토지·공장, 최근 3년) 비교 거래
   ③ 세 가지 방법(대지 3.3㎡당 · 연면적 3.3㎡당 · 땅값 + 건물값 나눠 보기)으로 지금 시세 '추정' 범위와 종합 판단(미래 예측 아님 — 1차 출시 규칙)
   ④ 상가·근린생활 건물이면 월 임대료별 수익률 역산표, 끝에 정확도를 높일 질문 하나
   실제 AI 가 켜져 있으면 같은 표를 근거(후보)로 AI 가 문장을 쓰고, 꺼져 있으면 아래 정해진 문장으로 — 표는 두 경로가 똑같음.
   개인정보: 고객이 말한 주소·지번은 조회에만(저장·기록 없음). AI 에 보내는 근거에는 지번·도로명 번호를 넣지 않음. 대화 상태(hst)에는 숫자·읍면동만.
   쓰는 곳: assets/assistant-hybrid.js handle0 · assets/guide.js(주소 질문을 다른 경로보다 먼저) · 시험 tools/asst-parcel-test.js */
(function (root) {
  'use strict';
  const PY = 3.305785;
  const TLS = () => root.JDJ_TLIST || (typeof require === 'function' ? require('./trade-list.js') : null);
  const ARK = () => root.JDJ_ARANK || (typeof require === 'function' ? (() => { try { return require('./asst-rank.js'); } catch (e) { return null; } })() : null);
  const API0 = () => (root.JDJ_AGENTS && root.JDJ_AGENTS.api) || 'https://script.google.com/macros/s/AKfycbyFwqwleAfwHoVSfWHyFVnszvc0fCjsG-WcEVkxRqUz_FmmL4bL-RymfPc3Eh_aNcrRpQ/exec';

  /* ---------- 숫자 글 ---------- */
  const nk = v => Math.round(+v).toLocaleString('ko-KR');
  const nk1 = v => (Math.round(+v * 10) / 10).toLocaleString('ko-KR');
  function won(man) { man = Math.round(+man || 0); const e = Math.floor(man / 10000), r = man % 10000; return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`; }
  /** 억 단위 짧게(추정 범위): 41,600만 → 4.16억 */
  function eok(man) { const v = (+man || 0) / 10000; return v >= 10 ? `${(Math.round(v * 10) / 10).toLocaleString('ko-KR')}억` : v >= 1 ? `${Math.round(v * 100) / 100}억` : `${nk(man)}만`; }
  /** 종합 판단은 깔끔한 단위로: 1억 이상 1,000만 단위, 10억 이상 5,000만 단위, 1억 미만 100만 단위 */
  function roundMan(man) { const u = man >= 100000 ? 5000 : man >= 10000 ? 1000 : 100; return Math.round(man / u) * u; }
  const pyOf = m2 => +m2 > 0 ? Math.round(+m2 / PY * 10) / 10 : null;
  const areaTxt = m2 => +m2 > 0 ? `${nk1(m2)}㎡(${nk1(pyOf(m2))}평)` : '확인 못 함';
  const perPy = (amt, m2) => +amt > 0 && +m2 > 0 ? +amt * PY / +m2 : null;   // 만원/3.3㎡
  const dKo = d => { d = String(d || '').replace(/\D/g, ''); return d.length >= 8 ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6, 8)}` : d.length >= 6 ? `${d.slice(0, 4)}.${d.slice(4, 6)}` : ''; };
  function quant(a, q) { const s = a.slice().sort((x, y) => x - y); if (!s.length) return null; const i = (s.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); }

  /* ---------- 1. 주소 알아보기 ---------- */
  const NOT_NUM = '(?![\\d,.]*\\s*(?:억|만|천|백|평|㎡|m2|제곱|층|호|년|개월|달|세|살|%|프로|퍼|개|채|단지|번째|차|위|등|명|일|시간|분|km|키로|미터|동|호|주택|세대|가구|필지|건|인|m\\b))';
  const RX_JIBUN = new RegExp('((?:(?:[가-힣]+(?:특별시|광역시|특별자치시|특별자치도|통합특별시|도)|전남광주|서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)\\s+)?(?:[가-힣]+(?:시|군|구)\\s*){0,2}(?:[가-힣][가-힣0-9]*(?:읍|면)\\s*)?[가-힣][가-힣0-9]*(?:동|리|가)\\s*(?:산\\s*)?\\d{1,4}(?:\\s*-\\s*\\d{1,4})?)(?:\\s*번지)?' + NOT_NUM);
  const RX_ROAD = new RegExp('((?:(?:[가-힣]+(?:특별시|광역시|특별자치시|특별자치도|통합특별시|도)|전남광주|서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)\\s+)?(?:[가-힣]+(?:시|군|구)\\s*){1,2}(?:[가-힣][가-힣0-9]*(?:읍|면)\\s*)?[가-힣0-9]+(?:로|길)\\s*\\d{1,4}(?:\\s*-\\s*\\d{1,3})?)' + NOT_NUM);
  const SGG_RX = /[가-힣](시|군|구)(\s|$)/;
  /* '동·리·가' 로 끝나도 주소가 아닌 흔한 말(이동·변동·평가·시가…) · 숫자로 시작하는 낱말(101동 1203호)은 정규식이 처음부터 받지 않음 */
  const BAD_LAST = /^(이동|변동|노동|활동|운동|자동|행동|감동|충동|진동|연동|공동|가동|작동|출동|폭동|발동|소동|합동|협동|반동|선동|역동|파동|유동|부동|단독|금리|대리|처리|관리|정리|거리|수리|무리|원리|논리|요리|소리|머리|자리|다리|우리|조리|진리|대출금리)$/;
  function parse(t) {
    const s = String(t || '').replace(/\s+/g, ' ').trim();
    if (!s || s.length > 200) return null;
    let m = RX_JIBUN.exec(s), kind = 'jibun';
    if (m) {
      const head = m[1].replace(/\s*(산\s*)?\d[\d\s-]*$/, '').trim(), words = head.split(' '), last = words[words.length - 1] || '';
      if (BAD_LAST.test(last) || (/가$/.test(last) && !/\d가$/.test(last))) m = null;   // '평가 3'·'시가 10' — 진짜 '가' 동은 '종로1가'처럼 숫자 뒤
      /* 시·군·구나 읍·면이 함께 있거나, 동·리 이름이 3글자 이상('대치동 316')일 때만 주소 */
      else if (!SGG_RX.test(head + ' ') && !/[가-힣](읍|면)(\s|$)/.test(head) && (last.length < 3 || !/(동|\d가)$/.test(last) || /짜리$/.test(last))) m = null;
    }
    if (!m) { m = RX_ROAD.exec(s); kind = 'road'; if (m && /(으로|에로|까지)$/.test(m[1].replace(/\s*\d.*$/, ''))) m = null; }
    if (!m) return null;
    const addr = m[1].replace(/\s*-\s*/g, '-').replace(/\s+/g, ' ').trim();
    if (!/\d/.test(addr) || addr.length < 5) return null;
    return { addr, kind };
  }
  const RECORDS = /건축물?\s*대장|토지\s*이용\s*계획|개별\s*주택\s*가격|공시\s*지가|층별\s*용도/;
  const PRICE_W = /(시세|실거래|얼마|가격|가치|값|매매|팔면|팔리|살\s*수|사도|감정|평가|정보|알려|조회|확인|어때|어떤|분석|궁금|봐\s*줘|봐줘|보여|살펴|검토|투자|수익|임대료|월세)/;
  const TAX_ONLY = /(양도세|양도소득세|취득세|증여세|상속세|재산세|종부세|종합부동산세|보유세|대출|등기|명의|소유자|주인)/;
  /** 이 말이 주소 시세·정보 질문인가 — 주소만 적어도 맞음(세금·대출만 묻는 말은 기존 경로) */
  function want(t) {
    const p = parse(t); if (!p) return null;
    const rest = String(t || '').replace(p.addr, ' ').replace(/번지/g, ' ').trim();
    if (TAX_ONLY.test(rest) && !/(시세|얼마에\s*팔|가격|가치|정보)/.test(rest)) return null;
    if (rest.replace(/[\s?？.!~요은는이가을를의에서로좀]/g, '').length > 2 && !PRICE_W.test(rest) && !RECORDS.test(rest)) return null;
    return p;
  }

  /* ---------- 2. 공적 자료 조회(구글 서버) ---------- */
  async function lookup(addr, E) {
    if (E && typeof E.landAddrFull === 'function') return E.landAddrFull(addr);
    if (typeof fetch !== 'function' || typeof window === 'undefined') return null;   // 시험(node)에서는 바깥 서버를 부르지 않음 — E.landAddrFull 로만
    const r = await fetch(API0() + '?action=landAddr&full=1&addr=' + encodeURIComponent(addr)).catch(() => null);
    return r && r.ok ? r.json().catch(() => null) : null;
  }

  /* ---------- 3. 비교 거래 ---------- */
  /** 건물 주용도 → 비교할 실거래 종류 */
  function kindOf(j) {
    const b = (j && j.bx && j.bx.main) || (j && j.bld) || null, use = String((b && (b.use + ' ' + (b.useEtc || ''))) || '');
    if (j && j.bx && j.bx.apt && j.bx.apt.name) return 'apt';   // 단지 안 가장 큰 동이 상가여도 아파트 단지
    if (!b) return 'land';
    if (/아파트|공동주택/.test(use) && !/다세대|연립/.test(use)) return 'apt';
    if (/다세대|연립/.test(use)) return 'villa';
    if (/단독주택|다가구|다중주택|공관/.test(use)) return 'house';
    if (/공장|창고/.test(use)) return 'indu';
    return 'bldg';
  }
  const KIND_T = { bldg: '상업·업무용 건물(통건물)', house: '단독·다가구', indu: '공장·창고', land: '토지', villa: '빌라', apt: '아파트' };
  const zoneKey = z => String(z || '').replace(/\s/g, '').replace(/지역$/, '');
  /** 같은 읍면동 → 모자라면(2건 미만) 같은 시군구의 같은 용도지역 → 그래도 모자라면 시군구 전체. 지분 거래는 뺌 */
  function scope(rows, j, kind, emd, zone, jimok) {
    const ok = rows.filter(r => r && +r.amt > 0 && !r.share && !r.cancelled && !r.canceled && !r.cancel);
    const zk = zoneKey(zone), jm = String(jimok || '');
    const sameD = r => emd && (r.dong === emd || String(r.dong || '').split(' ').indexOf(emd) >= 0);
    const zoneOk = r => !zk || zoneKey(r.zone) === zk;
    const jmOk = r => kind !== 'land' || !jm || r.sub === jm;
    const tries = [
      { f: r => sameD(r) && zoneOk(r) && jmOk(r), s: `같은 ${emd}${zk ? `·같은 용도지역(${zk})` : ''}` },
      { f: r => sameD(r) && jmOk(r), s: `같은 ${emd}` },
      { f: r => zoneOk(r) && jmOk(r), s: `같은 시·군·구${zk ? `의 같은 용도지역(${zk})` : ''}` },
      { f: r => jmOk(r), s: '같은 시·군·구' }];
    for (const tr of tries) { const L = ok.filter(tr.f); if (L.length >= 2) return { rows: L, scope: tr.s }; }
    return { rows: ok.filter(tries[3].f), scope: '같은 시·군·구' };
  }
  async function loadKind(kind, code, from, E) {
    if (E && typeof E.parcelTx === 'function') { try { return await E.parcelTx(kind, code, from); } catch (e) { return null; } }
    const L = TLS(); if (!L || !L.loadTx) return null;
    return L.loadTx(kind, code, { from }).catch(() => null);
  }
  /** 비교 거래를 찾을 시군구 코드: 필지 고유번호 앞 5자리(공개 자료와 같은 코드) — 자료가 없으면 이름으로 지역 색인에서 */
  async function codesOf(j, E) {
    const out = [];
    if (/^\d{5}$/.test(String(j.sgg || ''))) out.push(String(j.sgg));
    const AR = ARK(), ix = E && (E.ix || (E.ixP ? await Promise.resolve(E.ixP()).catch(() => null) : null));
    if (AR && ix && j.label) { const rg = AR.regionOf(String(j.label).replace(/\s*(산\s*)?\d.*$/, ''), ix); if (rg && rg.kind === 'sgg' && Array.isArray(rg.codes)) rg.codes.forEach(c => { if (out.indexOf(c) < 0) out.push(c); }); }
    return out;
  }

  /* ---------- 4. 추정 ---------- */
  /* 건물값(땅값과 나눠 볼 때): 행정안전부 「건물 시가표준액 조사·산정 기준」(2026년 상업용 신축가격기준액 ㎡당 86만 원 × 구조·용도지수 × 잔가율) — 서버 bldStdVal 값 그대로 */
  function bandOf(vals) {
    if (!vals.length) return null;
    if (vals.length >= 4) return [quant(vals, 0.25), quant(vals, 0.75)];
    return [Math.min.apply(null, vals), Math.max.apply(null, vals)];
  }
  function estimate(subj, comps, landComps, stdval) {
    const M = [];
    const A = subj.land, F = subj.floor;
    if (A > 0) { const v = comps.map(r => perPy(r.amt, r.land)).filter(Boolean), b = bandOf(v);
      if (b) M.push({ k: 'land', t: '주변 건물 대지 3.3㎡당 가격 적용', calc: `대지 ${nk1(pyOf(A))}평 × 3.3㎡당 ${won(b[0])}~${won(b[1])}`, lo: b[0] * A / PY, hi: b[1] * A / PY, n: v.length }); }
    if (F > 0) { const v = comps.map(r => perPy(r.amt, r.area)).filter(Boolean), b = bandOf(v);
      if (b) M.push({ k: 'floor', t: '주변 건물 연면적 3.3㎡당 가격 적용', calc: `연면적 ${nk1(pyOf(F))}평 × 3.3㎡당 ${won(b[0])}~${won(b[1])}`, lo: b[0] * F / PY, hi: b[1] * F / PY, n: v.length }); }
    if (A > 0 && landComps && landComps.length >= 2) {
      const v = landComps.map(r => perPy(r.amt, r.area)).filter(Boolean), b = bandOf(v);
      const bv = stdval && +stdval.total > 0 ? stdval.total / 10000 : (subj.kind === 'land' ? 0 : null);
      if (b && bv != null) M.push({ k: 'split', t: subj.kind === 'land' ? '같은 곳 토지 실거래 3.3㎡당 가격 적용' : '땅값과 건물값 나눠 더하기',
        calc: subj.kind === 'land' ? `땅 ${nk1(pyOf(A))}평 × 3.3㎡당 ${won(b[0])}~${won(b[1])}` : `땅 ${nk1(pyOf(A))}평 × 3.3㎡당 ${won(b[0])}~${won(b[1])} + 건물 약 ${won(roundMan(bv))}(${stdval.f && stdval.f.age != null ? `${stdval.f.age}년 지나 잔가율 ${Math.round(stdval.f.rest * 100)}%` : '감가 반영'})`,
        lo: b[0] * A / PY + bv, hi: b[1] * A / PY + bv, n: v.length, bv }); }
    if (!M.length) return null;
    const mids = M.map(m => (m.lo + m.hi) / 2).sort((a, b) => a - b);
    const mid = mids.length % 2 ? mids[(mids.length - 1) / 2] : (mids[mids.length / 2 - 1] + mids[mids.length / 2]) / 2;
    return { M, mid: roundMan(mid), lo: roundMan(Math.min.apply(null, M.map(m => m.lo))), hi: roundMan(Math.max.apply(null, M.map(m => m.hi))) };
  }
  /** 월 임대료별 값(연 임대료 ÷ 수익률) — 보증금·공실·관리비·수선비는 뺀 단순 계산 */
  function yieldRows(est, rents) {
    let R = Array.isArray(rents) && rents.length ? rents : null;
    if (!R) { const c = Math.max(50, Math.round(est.mid * 0.06 / 12 / 50) * 50); R = [c - 100, c - 50, c, c + 50, c + 100].filter(x => x > 0); }
    return R.map(r => [`월 ${nk(r)}만 원`].concat([5, 6, 7].map(y => won(roundMan(r * 12 / (y / 100))))));
  }

  /* ---------- 5. 표·문장 ---------- */
  function publicFields(j) {
    const f=j.feat||{}, fields=[];
    const v=(Array.isArray(j.rules)?j.rules:[]).filter(x=>Array.isArray(x)&&x[0]).map(x=>[x[0],x[1]].filter(Boolean).join(' · '));
    fields.push(['토지이용계획',v.length?[...new Set(v)].join(' / '):
      (j.miss||[]).includes('use')?'조회 실패 · 규제 여부 미확인':'확인 자료 없음 · 규제 여부 미확인']);
    if(f.road)fields.push(['도로 접면',f.road]);
    if(f.use)fields.push(['이용상황',f.use]);
    const house=(j.house||[]).filter(x=>x && /^20\d{2}$/.test(x[0]) && +x[1]>0).slice(-1)[0];
    fields.push(['개별주택가격',house?nk(house[1])+'원 ('+house[0]+'년 공시)':'미확인']);
    return fields;
  }
  function infoRows(j, subj) {
    const b = (j.bx && j.bx.main) || j.bld || null, bx = j.bx || {}, f = j.feat || {}, rows = [];
    rows.push(['지번 주소', String(j.label || '').replace(/^(전남광주통합특별시|[가-힣]+특별시|[가-힣]+광역시|[가-힣]+특별자치시|[가-힣]+특별자치도|[가-힣]+도)\s+/, '')]);
    if (j.road) rows.push(['도로명 주소', String(j.road).replace(/^(전남광주통합특별시|[가-힣]+특별시|[가-힣]+광역시|[가-힣]+특별자치시|[가-힣]+특별자치도|[가-힣]+도)\s+/, '')]);
    if (subj.land > 0) rows.push(['대지면적', areaTxt(subj.land) + (subj.landNote ? ` — ${subj.landNote}` : '')]);
    (bx.atch || []).slice(0, 4).forEach(a => rows.push(['부속 필지', `${a.san ? '산' : ''}${a.bun}${a.ji ? '-' + a.ji : ''}번지${a.area ? ` ${areaTxt(a.area)}` : ' (면적 확인 못 함)'}${a.jimok ? ` · ${a.jimok}` : ''}`]));
    const zone = subj.zone || f.zone || '';
    if (f.jimok || zone) rows.push(['지목·용도지역', [f.jimok, zone].filter(Boolean).join(' · ')]);
    if (b) {
      rows.push(['건물', [b.use, b.struct, b.floors ? `지상 ${b.floors}층${b.under ? `·지하 ${b.under}층` : ''}` : ''].filter(Boolean).join(' · ') + (bx.n > 1 ? ` (이 필지 건물 ${bx.n}동)` : '')]);
      if (subj.floor > 0) rows.push(['연면적', areaTxt(subj.floor)]);
      const day = b.day || (b.year ? `${b.year}년` : '');
      if (day) rows.push(['사용승인', `${day.replace(/-/g, '.')}${subj.age != null ? ` (${subj.age}년 지남)` : ''}`]);
      if (b.bc || b.vl) rows.push(['건폐율·용적률', [b.bc ? `건폐율 ${nk1(b.bc)}%` : '', b.vl ? `용적률 ${nk1(b.vl)}%` : ''].filter(Boolean).join(' · ')]);
      if (bx.park > 0) rows.push(['주차', `${nk(bx.park)}대`]);
      const fl = (bx.floors || []).filter(x => x[0] === '지상' || x[0] === '지하').slice(0, 4);
      if (fl.length) rows.push(['층별 용도', fl.map(x => `${x[0] === '지하' ? 'B' : ''}${x[1]}층 ${x[2]} ${nk1(x[3])}㎡`).join(' · ')]);
    }
    rows.push(...publicFields(j));
    const pr = (j.price || []).filter(x=>x && /^20\d{2}$/.test(x[0]) && +x[1]>0).slice(-1)[0];
    if (pr) rows.push([`개별공시지가(${pr[0]}년)`, `㎡당 ${nk(pr[1])}원${+f.area>0?` → 본 필지 합계 약 ${won(Math.round(+pr[1]*+f.area/10000))}`: ''} (공시 기준, 매매 시세와 다름)`]);
    else if (+f.lp>0 && /^20\d{2}$/.test(f.year)) rows.push(['개별공시지가('+f.year+'년)','㎡당 '+nk(f.lp)+'원 · 토지특성 자료']);
    else rows.push(['개별공시지가', (j.miss||[]).includes('price')?'조회 실패':'확인 자료 없음']);
    return rows;
  }
  function compRows(kind, L) {
    return L.slice(0, 6).map(r => {
      const lu = perPy(r.amt, r.land || (kind === 'land' ? r.area : null)), fu = kind === 'land' ? null : perPy(r.amt, r.area);
      const place = [r.dong, r.jibun].filter(Boolean).join(' ');
      const what = [kind === 'land' ? r.sub : r.sub, r.zone].filter(Boolean).join(' · ') || '-';
      return kind === 'land'
        ? [dKo(r.date), place, what, areaTxt(r.area), won(r.amt) + (r.direct === 1 ? ' (직거래)' : ''), lu ? won(Math.round(lu)) : '-']
        : [dKo(r.date), place, what, areaTxt(r.land), areaTxt(r.area), won(r.amt) + (r.direct === 1 ? ' (직거래)' : ''), lu ? won(Math.round(lu)) : '-', fu ? won(Math.round(fu)) : '-'];
    });
  }
  const COMP_HEAD = { land: ['계약일', '위치(지번 일부 가림)', '지목·용도지역', '면적', '거래 금액', '3.3㎡당'], other: ['계약일', '위치(지번 일부 가림)', '용도·용도지역', '대지', '연면적', '거래 금액', '대지 3.3㎡당', '연면적 3.3㎡당'] };
  const J2 = (w, a, b) => { const z = String(w || ''), d = z.slice(-1); if (/\d/.test(d)) return z + ('013678'.indexOf(d) >= 0 ? a : b); const c = z.charCodeAt(z.length - 1) - 0xac00; return z + (c >= 0 && c <= 11171 && c % 28 ? a : b); };   // 숫자로 끝나면 읽는 소리로(1901-11은)

  /** 조회·비교·추정 → 화면 답 한 칸(hy) + AI 근거(pre, 지번 없음) + 대화 상태(st, 숫자만) */
  // A request for the public records themselves must not lead to a purchase estimate.
  function recordReply(j) {
    const bx=j.bx||{}, b=bx.main||j.bld, f=j.feat||{}, multiple=+bx.n>1||+b?.n>1;
    const rows=infoRows(j,{land:0,zone:f.zone});
    const links=[
      {t:'건축물대장 열람·발급',url:'https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=15000000098'},
      {t:'토지이용계획확인서 신청',url:'https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=15000000013'},
      {t:'공시가격 조회',url:'https://www.realtyprice.kr/'}];
    if(+f.area>0)rows.push(['본 필지 면적',f.area+'㎡']);
    if(+bx.plat>0)rows.push(['건축물대장 대지면적',bx.plat+'㎡']);
    if(!multiple && +(bx.tot||b?.area)>0)rows.push(['연면적',(bx.tot||b.area)+'㎡']);
    if(b && !multiple)rows.push(['대장 구분',b.regstrGbCdNm||bx.regstrGbCdNm||({1:'일반',2:'집합'})[b.regstrGbCd||bx.regstrGbCd]||'미확인']);
    if(multiple){
      for(let i=rows.length-1;i>=0;i--)if(['건물','사용승인','건폐율·용적률','주차','층별 용도'].includes(rows[i][0]))rows.splice(i,1);
    }else if(b && Array.isArray(bx.floors) && bx.floors.length){
      const i=rows.findIndex(x=>x[0]==='층별 용도');if(i>=0)rows.splice(i,1);
      bx.floors.forEach(x=>{if(x && x[2])rows.push([x[0]+' '+x[1]+'층',x[2]+(+x[3]>0?' · '+x[3]+'㎡':'')]);});
    }
    const summary=multiple?'한 필지에 여러 동이 있어 건물별 정보는 구분이 필요해요.':
      b?'이 주소에서 확인한 건축물대장 주용도는 '+(b.use||'미확인')+'입니다.':'주소는 찾았지만 건축물대장 정보는 확인하지 못했어요.';
    const hy={kind:'ai',parcel:1,t:summary+' 토지이용계획과 공시지가는 본 필지 기준이에요. 공식 서류는 아래 정부24에서 신청하세요.',
      asOf:j.asOf?['공적 자료 조회 '+j.asOf]:[],src:links,
      tradeTables:[{cap:'주소별 건축물대장·토지 공개자료 요약',head:['항목','내용'],rows}]};
    return {msgs:[{who:'bot',hy}],st:null,pre:null};
  }

  // Registration and comparison scope are independent of physical building use.
  // The public app can still have an older cached response lacking register type.
  function parcelReview(j, kind, S, incomplete) {
    const bx = j.bx || {}, b = bx.main || j.bld || {}, lots = bx.atch || [];
    const labels = [b.regstrGbCdNm,b.regstrKindCdNm,bx.regstrGbCdNm,bx.regstrKindCdNm,
      b.category,b.register,b.regGb,b.regKind,bx.category,bx.register].filter(Boolean).join(' ');
    const collective = /집합|전유/.test(labels) || [b.regstrGbCd,bx.regstrGbCd].some(x=>String(x)==='2') || kind==='villa';
    const general = !collective && (/일반/.test(labels) || [b.regstrGbCd,bx.regstrGbCd].some(x=>String(x)==='1'));
    const area = Number(bx.plat || b.plat), sum=Number(j.feat?.area)+lots.reduce((s,x)=>s+Number(x.area),0);
    const fullLots = Number(j.feat?.area)>0 && lots.every(x=>Number(x.area)>0);
    const missing = kind==='land' && !(bx.n===0 && !j.bld);
    const reasons = [];
    if (collective) reasons.push('집합건물이라 호실별 전유면적과 대지권을 확인해야 해요.');
    else if (missing) reasons.push('건축물대장이 확인되지 않아 건물 유무를 판단하기 어려워요.');
    else if (kind!=='land' && !general) reasons.push('건축물대장의 일반·집합 구분을 아직 확인하지 못했어요.');
    if (bx.n>1 || j.bld?.n>1) reasons.push('같은 주소에 건물이 여러 동이라 매매 대상을 먼저 구분해야 해요.');
    if (lots.length && (!fullLots || bx.scopeConfirmed!==true))
      reasons.push('부속 필지 '+lots.length+'개의 면적과 매매 포함 여부를 확인해야 해요.');
    if (area>0 && fullLots && Math.abs(area-sum)>0.005)
      reasons.push('건축물대장 대지면적과 필지별 면적 합계가 달라요.');
    if (incomplete) reasons.push('일부 거래 자료를 불러오지 못해 전체 거래를 비교하기 어려워요.');
    if (!incomplete && S.rows.length<2) reasons.push('비교할 수 있는 거래가 부족해요.');
    if (!reasons.length) return null;
    const title = collective?'집합건물':missing?'건물 유무 미확인':general?'일반건물':kind==='land'?'토지':'일반·집합 미확인';
    const floor = Number(bx.tot || b.area);
    const date = /^20\d\d-\d\d-\d\d$/.test(j.asOf)?j.asOf:'미확인';
    const checked = [['대장 구분',title]];
    if (b.use && /^[가-힣0-9 ·()]{1,40}$/.test(b.use)) checked.push(['주용도',b.use]);
    if (Number.isFinite(area) && area>0) checked.push(['건축물대장 대지면적',area+'㎡']);
    if (Number.isFinite(floor) && floor>0) checked.push(['건축물대장 연면적',floor+'㎡']);
    if (lots.length) checked.push(['부속 필지',lots.length+'개']);
    if (j.feat?.jimok && /^[가-힣]{1,15}$/.test(j.feat.jimok)) checked.push(['지목',j.feat.jimok]);
    if (!j.price?.length) checked.push(['개별공시지가','확인 못 함 — 부동산 공시가격 알리미에서 확인']);
    else {
      const last=j.price[j.price.length-1];
      if (/^20\d{2}$/.test(last[0]) && Number(last[1])>0) checked.push(['개별공시지가('+last[0]+'년)',nk(last[1])+'원/㎡ · 공시 기준']);
    }
    const comparison = incomplete?'자료 일부 누락':S.rows.length?
      KIND_T[kind]+' 최근 '+S.w+'년 '+S.rows.length+'건 중 직거래 '+S.rows.filter(x=>x.direct===1).length+'건. 대상 가격 산정에서 제외':'조건에 맞는 비교 사례 부족';
    const ask = collective?'매매 대상이 특정 호실인가요, 전 호실을 함께 매매하는 건가요?':
      lots.length?'부속 필지도 함께 매매하시나요?':kind==='land'?'지목·면적과 건물 포함 여부를 알려 주시겠어요?':'매매하려는 건물의 범위를 알려 주시겠어요?';
    const text = [reasons.join(' '), '현재 자료로는 매매가를 산정하지 않았어요.',ask].join('\n\n');
    const hy = {kind:'ai',t:text,parcel:1,asOf:['공적 자료 조회 '+date],
      src:[{t:'국토교통부 건축물대장·실거래 신고 자료'}],
      tradeTables:[{cap:'확인한 자료와 비교 한계',head:['항목','내용'],rows:checked.concat([['추정에서 제외한 자료',comparison]])}]};
    const pre = {tool:'parcel_info',args:{},r:{ok:true,asOf:date,basis:['국토교통부 건축물대장·실거래 신고 자료'],
      value:{대상:Object.fromEntries(checked),비교:comparison,보류사유:reasons,판정:'총액 산정 보류. 가격과 수익률은 제시하지 말 것'}}};
    return {msgs:[{who:'bot',hy}],pre,st:null,kind,est:null,hold:true,collective,ask};
  }

  // Count only rows independently loaded from the unit-sale series. Missing files
  // and incomplete months cannot support a zero count. Never infer a unit price.
  async function unitScope(hold, emd, code, from, today, E) {
    const units = code ? await loadKind('comm',code,from,E) : null;
    const ix = units?.tx?.idx;
    let detail = '구분 거래 자료를 다 확인하지 못해 거래 건수를 판단하기 어려워요.';
    // m0/m1 are the months searched. from/to and y only describe trades found.
    // A missing year of trades is not necessarily a missing year of coverage.
    const start=from.slice(0,6), end=today.slice(0,6);
    const month = x => /^\d{4}(0[1-9]|1[0-2])$/.test(String(x));
    const complete = ix && month(ix.m0) && month(ix.m1) && String(ix.m0)<=start &&
      String(ix.m1)>=end && (!ix.pub || String(ix.pub).slice(0,4)<=start.slice(0,4)) &&
      Array.isArray(ix.miss) && !ix.miss.some(m=>!month(m) || (String(m)>=start && String(m)<=end)) &&
      (!ix.k || ix.k==='comm') && (!ix.g || String(ix.g)===code) &&
      ix.y && Object.entries(ix.y).every(([year,n]) => !(+n>0) || year<start.slice(0,4) ||
        year>end.slice(0,4) || (Array.isArray(units.tx.years)
          ? units.tx.years.map(String).includes(year)
          : Array.isArray(units) && (year===start.slice(0,4) && String(ix.yd?.[year]?.[4])<from ||
              units.filter(r=>String(r?.date).startsWith(year)).length===+n)));
    // Injected per-period readers may return plain rows, unlike loadTx's indexed files.
    const direct = !units?.tx && typeof E?.parcelTx==='function' &&
      units?.some?.(r=>r && String(r.date)>=from && String(r.date)<=today && +r.amt>0 && +r.area>0 && !r.share && !r.cancel && !r.cancelled && !r.canceled);
    if (Array.isArray(units) && !units.tx?.fail?.length && (complete || direct)) {
      const all = units.filter(r=>r && String(r.date)>=from && String(r.date)<=today &&
        +r.amt>0 && +r.area>0 && !r.share && !r.cancel && !r.cancelled && !r.canceled);
      const groups = new Map();
      for (const r of all) {
        const district = (String(r.dong||'').trim().split(/\s+/).find(x=>/^[가-힣0-9]{1,18}[읍면동가]$/.test(x))) || '지역 미상';
        groups.set(district,(groups.get(district)||0)+1);
      }
      const names = [...groups].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([k,n])=>k+' '+n+'건');
      const same = emd && /^[가-힣0-9]{1,18}[읍면동가]$/.test(emd) && !groups.has('지역 미상')
        ? emd+' '+(groups.get(emd)||0)+'건, ' : '';
      detail = '집예보 최근 3년 공개 자료에서 '+same+'시·군·구 전체 '+all.length+'건'+
        (names.length?' ('+names.join(', ')+(groups.size>4?' 등':'')+')':'')+'. 동일 호실 실거래로 볼 수 없어요.';
    }
    const label='구분상가·사무실 거래(지분 제외)';
    hold.pre.r.value.대상[label]=detail;
    hold.msgs[0].hy.tradeTables[0].rows.push([label,detail]);
    hold.msgs[0].hy.t=hold.msgs[0].hy.t.replace('현재 자료로는',detail+'\n\n현재 자료로는');
  }

  function isRecordsOnly(t) { return RECORDS.test(t) && !/시세|실거래|매매|매수|매도|투자|임대료|수익|매각|분석|월세|전세|비교|건축\s*가능/.test(t); }
  async function build(t, E, o) {
    o = o || {};
    const P = want(t) || parse(t); if (!P) return null;
    const recordsOnly=isRecordsOnly(t);
    const unresolved = () => ({msgs:[{who:'bot',hy:{kind:'ai',t:'대상 주소가 여러 곳이라 한 곳의 가격을 적용할 수 없어요. 한 곳씩 구분해 주세요.'}}],st:null,pre:null,fail:'many'});
    if (parse(String(t).replace(P.addr,''))) return unresolved();
    let j = null; try { j = await lookup(P.addr, E); } catch (e) { j = null; }
    if (j && j.many) return unresolved();
    const today = String((E && E.today) || new Date().toISOString().slice(0, 10)).replace(/\D/g, '');
    /* 창구가 응답하지 않을 때, 주소 말고도 단지 이름 같은 말이 있으면('대치동 316번지 은마 공시가격') 기존 경로가 이어 받게 */
    const restW = String(t || '').replace(P.addr, ' ').replace(/번지|시세|얼마|가격|매매가|알려\s*주?(세요|줘)?|주세요|좀|정보|조회|확인|이에요|인가요|[?？.!~]/g, ' ').replace(/\s+/g, '').trim();
    if ((!j || (!j.ok && j.err !== 'notfound' && j.err !== 'addr')) && restW.length >= 2 && !recordsOnly) return null;
    if (!j || !j.ok) {
      const nf = j && (j.err === 'notfound' || j.err === 'addr');
      return { msgs: [{ who: 'bot', hy: { kind: 'ai', t: nf ? `말씀하신 주소(${P.addr})를 주소 검색에서 찾지 못했어요. 시·군·구와 읍·면·동(리), 번지를 함께 적어 주시면 바로 다시 찾아볼게요. 도로명 주소(예: ○○로 12)로 적으셔도 돼요.`
        : '건축물대장·공시지가를 대신 받아 오는 공적 자료 창구가 지금 응답하지 않아요. 잠시 뒤 같은 주소로 다시 물어봐 주세요. 그동안 아래 공식 조회에서 바로 확인할 수도 있어요.',
        src: nf ? [] : [{ t: '부동산 공시가격 알리미', url: 'https://www.realtyprice.kr/' }, { t: '세움터(건축물대장)', url: 'https://www.eais.go.kr/' }] } }], st: null, pre: null, fail: nf ? 'notfound' : 'down' };
    }
    if(recordsOnly)return recordReply(j);
    const kind = kindOf(j), bx = j.bx || {}, f = j.feat || {};
    let b = bx.main || j.bld || null;
    /* 아파트(공동주택)는 단지 시세 경로가 정확(같은 단지·같은 평형 실거래) — 건물 이름으로 바꿔 물음 */
    if (kind === 'apt' && bx.apt && bx.apt.name) b = Object.assign({}, b || {}, { name: bx.apt.name });
    if (kind === 'apt' && b && b.name) {   // 묻는 말(시세·공시가격·전세…)은 그대로 두고 주소만 '동 + 단지 이름'으로
      const said = String(t || '').replace(P.addr, ' ').split(/\s+/).some(w => w.length >= 2 && String(b.name).indexOf(w.replace(/(아파트|은|는|이|가)$/, '')) === 0 && w.replace(/(아파트|은|는|이|가)$/, '').length >= 2);   // '316번지 은마 공시가격' — 단지 이름을 이미 말함
      const nm2 = said && j.emd ? j.emd : `${j.emd ? j.emd + ' ' : ''}${b.name}`, rw = String(t || '').replace(new RegExp(P.addr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/-/g, '\\s*-\\s*').replace(/ /g, '\\s*') + '(\\s*번지)?'), nm2).replace(/\s+/g, ' ').trim();
      return { rewrite: rw === nm2 ? `${j.emd ? j.emd + ' ' : ''}${b.name} 시세` : rw, j };
    }
    const atchArea = (bx.atch || []).reduce((s, a) => s + (+a.area || 0), 0), atchMiss = (bx.atch || []).some(a => !(+a.area > 0));
    let land = 0, landNote = '';
    if (+f.area > 0) { land = +f.area + atchArea; if (atchArea) landNote = `본 필지 ${nk1(f.area)}㎡ + 부속 필지 ${nk1(atchArea)}㎡`; }
    else if (+bx.plat > 0) { land = +bx.plat; landNote = '건축물대장 대지면적' + (atchMiss && (bx.atch || []).length ? '(부속 필지 포함 여부 확인 필요)' : ''); }
    const floor = +bx.tot > 0 ? +bx.tot : b && +b.area > 0 ? +b.area : 0;
    const yr = +today.slice(0, 4), age = b && b.year ? Math.max(0, yr - b.year) : null;
    const zoneB = (bx.zones || []).map(z => z[0]).find(z => /지역$/.test(z) && !/지구|구역/.test(z)) || '';
    const zone = String(f.zone || '').split(',')[0].trim() || zoneB;
    const subj = { kind, land, landNote, floor, age, zone };
    /* 비교 거래(최근 3년) */
    const from = String(yr - 3) + today.slice(4, 8);
    const codes = await codesOf(j, E);
    let rows = null, code = '', landRows = null;
    const tk = kind === 'land' ? 'land' : kind === 'villa' ? 'villa' : kind;
    for (const c of codes) { rows = await loadKind(tk, c, from, E); if (rows && rows.length) { code = c; break; } }
    if (kind !== 'land' && (code || codes[0])) landRows = await loadKind('land', code || codes[0], from, E);
    const incomplete = !Array.isArray(rows) || !!rows.tx?.fail?.length ||
      (kind!=='land' && (!Array.isArray(landRows) || !!landRows.tx?.fail?.length));
    if (!Array.isArray(landRows)) landRows=null;
    rows = (Array.isArray(rows)?rows:[]).filter(r => String(r.date || '') >= from && String(r.date || '') <= today);
    const emd = j.emd || '';
    /* 기간(대표 12/21 '3년 중간값을 시세라 하면 안 됨 — 최근 1년 중간값 + 가장 최근 5건, 없으면 2년으로 넓히고 최근 사례 그대로'):
       최근 1년에 같은 범위 거래가 3건 이상이면 1년, 아니면 2년(2건 이상), 그래도 모자라면 3년(사례로만) */
    const pick = (L, jm, need) => { for (const w of [1, 2, 3]) { const fw = String(yr - w) + today.slice(4, 8), Sx = scope(L.filter(r => String(r.date || '') >= fw), j, L === rows ? kind : 'land', emd, zone, jm); if (Sx.rows.length >= (w === 1 ? need : 2) || w === 3) return Object.assign(Sx, { w, from: fw }); } };
    const S = pick(rows, kind === 'land' ? f.jimok : '', 3);
    const hold = parcelReview(j,kind,S,incomplete);
    if (hold) {
      if (hold.collective && kind==='bldg') await unitScope(hold,emd,j.sgg || code,from,today,E);
      // Unknown building status must not be represented as a confirmed empty lot.
      if (kind==='land' && !incomplete && S.rows.length && !f.jimok) {
        const g = {};
        scope(rows,j,kind,emd,zone,'').rows.forEach(r=>{const u=perPy(r.amt,r.area);if(u)(g[r.sub||'기타']=g[r.sub||'기타']||[]).push(u);});
        const stats=Object.keys(g).filter(k=>g[k].length>=2).map(k=>[k,g[k].length+'건',won(Math.round(quant(g[k],0.5)))]);
        if(stats.length)hold.msgs[0].hy.tradeTables.push({cap:'최근 3년 지목별 토지 3.3㎡당 중간값 (지역 참고용)',head:['지목','거래 수','3.3㎡당 중간값'],rows:stats});
      }
      return hold;
    }
    const landS = landRows && landRows.length ? pick(landRows.filter(r => String(r.date || '') >= from && String(r.date || '') <= today), '대', 3) : null;
    const est = estimate(subj, S.rows, kind === 'land' ? S.rows : landS && landS.rows, kind === 'land' ? null : j.stdval);
    /* 표 */
    const T = [];
    T.push({ cap: `필지·건물 정보 — 국토교통부 건축물대장·공시 자료(${String(j.asOf || '').replace(/-/g, '.')} 조회)`, head: ['항목', '내용'], rows: infoRows(j, subj) });
    const shown = S.rows.slice(0, 5), first = S.rows.length ? S.rows[S.rows.length - 1].date : '', last = S.rows.length ? S.rows[0].date : '';
    if (shown.length) T.push({ cap: `${S.scope} ${KIND_T[tk]} 최근 ${S.w}년 실거래 ${S.rows.length}건(${dKo(first)}~${dKo(last)} 계약)${S.rows.length > shown.length ? ` 중 가장 최근 ${shown.length}건` : ''}${S.w > 1 ? ` — 최근 1년 거래가 모자라 ${S.w}년으로 넓힌 사례(그사이 값이 달라졌을 수 있어요)` : ''}`, head: COMP_HEAD[tk === 'land' ? 'land' : 'other'], rows: compRows(tk, shown), note: '국토교통부 실거래가 신고 자료 · 지번은 공개 자료대로 일부 가림 · 지분 거래는 뺌 · 직거래도 그대로 넣고 표시' });
    if (kind === 'land' && S.rows.length) { const g = {}; S.rows.forEach(r => { const u = perPy(r.amt, r.area); if (u) (g[r.sub || '기타'] = g[r.sub || '기타'] || []).push(u); });
      const gr = Object.keys(g).sort((x, y) => g[y].length - g[x].length).slice(0, 6).map(k => [k, `${g[k].length}건`, won(Math.round(quant(g[k], 0.5)))]);
      if (gr.length) T.push({ cap: `${S.scope} 지목별 토지 3.3㎡당 중간값(최근 ${S.w}년, ${dKo(first)}~${dKo(last)} 계약)`, head: ['지목', '거래 수', '3.3㎡당 중간값'], rows: gr, note: '같은 지목이라도 도로·모양·면적에 따라 값 차이가 커요' }); }
    if (est) T.push({ cap: '지금 시세 추정 — 비교 거래로 계산한 범위(예측 아님)', head: ['방법', '계산', '추정 금액'], rows: est.M.map(m => [m.t, m.calc + ` (거래 ${m.n}건)`, `${eok(roundMan(m.lo))}~${eok(roundMan(m.hi))} 원`]).concat([['종합 판단', '세 방법 가운데 값 기준', `약 ${won(est.mid)} 전후`]]) });
    const shop = kind === 'bldg' && b && /근린생활|판매|업무|숙박|위락|소매|음식/.test(String(b.use) + String(b.useEtc || ''));
    if (est && shop) T.push({ cap: '월 임대료로 본 값(연 임대료 ÷ 수익률) — 보증금·공실·관리비·수선비는 뺀 단순 계산', head: ['월 임대료', '수익률 5%', '수익률 6%', '수익률 7%'], rows: yieldRows(est) });
    /* 문장(실제 AI 가 없을 때 그대로, 있으면 AI 문장이 대신) */
    const nm = String(j.label || P.addr).replace(/^(전남광주통합특별시|[가-힣]+특별시|[가-힣]+광역시|[가-힣]+특별자치시|[가-힣]+특별자치도|[가-힣]+도)\s+/, '');
    const what = b ? `${b.use || '건물'}${floor ? ` 연면적 ${areaTxt(floor)}` : ''}${b.floors ? ` 지상 ${b.floors}층` : ''}${age != null ? `(사용승인 ${b.year}년, ${age}년 지남)` : ''}` : '건물 없는 땅';
    const p1 = est ? `${J2(nm, '은', '는')} 대지 ${areaTxt(land)}에 ${what}이에요. ${S.scope} 최근 ${S.w}년 실거래 ${S.rows.length}건${S.w > 1 ? '(최근 1년 거래가 모자라 넓힌 사례)' : ''}과 비교하면 지금 시세는 **약 ${won(est.mid)} 전후**(방법별 범위 ${eok(est.lo)}~${eok(est.hi)} 원)로 추정돼요.`
      : `${J2(nm, '은', '는')} ${land ? `대지 ${areaTxt(land)}에 ` : ''}${what}이에요. ${S.rows.length ? `${S.scope} 최근 ${S.w}년 ${KIND_T[tk]} 실거래 ${S.rows.length}건은 찾았지만 면적 자료가 모자라 금액 범위를 계산하지 못했어요.` : `같은 지역 최근 3년 ${KIND_T[tk]} 실거래를 찾지 못해 금액 범위를 계산하지 못했어요.`}`;
    const big = est && shown.length && land > 0 ? (() => { const ls = S.rows.map(r => +r.land).filter(x => x > 0); const m = ls.length ? quant(ls, 0.5) : 0; return m && land >= m * 2 ? `비교 건물보다 대지가 ${nk1(land / m)}배 넓어서 대지 기준 값이 높게, 연면적 기준 값이 낮게 나올 수 있어요. ` : ''; })() : '';
    /* 땅값 + 건물값 방법이 다른 두 방법보다 크게 낮으면 이유 한 줄(동네 빈 땅 거래가 싸고, 건물값은 세금 기준 단가라 보수적) */
    const sp = est && est.M.find(m => m.k === 'split' && subj.kind !== 'land'), oth = est ? est.M.filter(m => m.k !== 'split') : [];
    const splitLow = sp && oth.length && (sp.lo + sp.hi) / 2 < 0.7 * Math.min.apply(null, oth.map(m => (m.lo + m.hi) / 2)) ? `땅값과 건물값을 나눠 더한 값이 낮은 건 이 동네 빈 대지 거래가 싸고 건물값을 세금 기준 단가로 보수적으로 잡아서예요 — 상가가 들어선 땅은 빈 땅보다 비싸게 거래되는 경우가 많아요. ` : '';
    const p2 = est ? `${est.M.map(m => `${m.t}: ${eok(roundMan(m.lo))}~${eok(roundMan(m.hi))} 원`).join(' · ')}. ${big}${splitLow}${age != null && age >= 30 ? `준공 ${age}년이 지나 리모델링·수선비가 값에 크게 작용해요. ` : ''}같은 동네라도 도로 접면·건물 상태·임대 현황에 따라 실제 거래가는 달라질 수 있어요.` : '';
    const ask = shop ? '이 건물의 지금 월세와 보증금, 부속 필지까지 함께 파는지 알려 주시겠어요?' : kind === 'land' ? '이 땅의 지목·면적과 쓰실 용도(건축·농지·투자)를 알려 주시겠어요?' : '건물 상태(수리 여부)와 지금 임대 중인지 알려 주시겠어요?';
    const text = [p1, p2, ask].filter(Boolean).join('\n\n');
    const src = [{ t: '국토교통부 건축물대장(건축HUB)' }, { t: '국토교통부 실거래가 신고 자료' }].concat(j.price || j.feat ? [{ t: '국토교통부 개별공시지가·토지특성' }] : []).concat([{ t: '부동산 공시가격 알리미(공시지가 원문)', url: 'https://www.realtyprice.kr/' }]);
    const hy = { kind: 'ai', t: text, tradeTables: T, asOf: [`공적 자료 ${String(j.asOf || '').replace(/-/g, '.')} 조회`, last ? `실거래 ${dKo(first)}~${dKo(last)} 계약` : ''].filter(Boolean), src, parcel: 1 };
    if (code && shown.length) hy.links = [{ t: `${S.scope.replace(/^같은 /, '')} ${KIND_T[tk]} 거래 더 보기`, href: `trades/?k=${tk}&g=${code}${emd ? `&d=${encodeURIComponent(emd)}` : ''}&from=${from}` }];
    /* AI 근거 묶음(대표 12/21 21:35 'AI 분석·표현은 자유롭게, 사실과 숫자의 근거는 집예보가 통제' — engine #464):
       출처·대상·시점·단위·거래 구분·누락을 붙인 실제 값. 원지번·도로명 번호는 빼고(비식별) 읍면동·면적·금액만. 같은 지번 과거 거래는 공개 자료가 지번을 가려 구분 못 함을 밝힘 */
    const region = /^[가-힣0-9]{1,20}$/.test(emd) ? emd : '';
    const pr = (j.price || []).slice(-5);
    const luAll = (landS ? landS.rows : []).map(r => perPy(r.amt, r.area)).filter(Boolean);
    const miss = [].concat(pr.length ? [] : ['개별공시지가(공적 창구 응답 없음)'], f.jimok ? [] : ['지목·도로 접면·토지 모양(토지특성 응답 없음)'], ['같은 지번의 과거 거래(공개 실거래는 지번 일부를 가려 이 필지 거래인지 구분 못 함)'], shop ? ['실제 월세·보증금·공실(사용자에게 물어야 함)'] : [], ['상권·유동 인구·개발 계획(이 답에는 조회하지 않음)']);
    const bundle = {
      종류: '근거 묶음 — 이 질문의 대상 물건 자료(집예보 조회). 이 값과 이 값으로 한 계산만 숫자로 쓰고, 금액은 여기 적힌 글자 그대로 옮기기',
      대상: { 지역: region, 물건: KIND_T[kind] || kind, 대지_m2: land ? Math.round(land * 10) / 10 : null, 대지_출처: landNote || '건축물대장', 지목: f.jimok || null, 용도지역: zone || null,
        건물: b ? { 주용도: b.use, 구조: b.struct, 지상층: b.floors || null, 연면적_m2: floor || null, 사용승인: b.day || b.year || null, 경과_년: age, 주차_대: bx.park || null, 층별: (bx.floors || []).slice(0, 4).map(x => `${x[1]}층 ${x[2]} ${x[3]}㎡`) } : null,
        출처: '국토교통부 건축물대장(건축HUB)·토지특성', 조회일: j.asOf || '' },
      공시지가: pr.length ? { 단위: '원/㎡', 값: pr.map(x => `${x[0]}년 ${x[1]}`), 출처: '국토교통부 개별공시지가', 주의: '세금 기준값 — 시세 아님' } : null,
      인근_유사_거래: { 범위: `${S.scope}, 최근 ${S.w}년(${dKo(first)}~${dKo(last)} 계약), ${S.rows.length}건`, 구분: '인근 다른 물건의 실거래(이 필지 거래 아님)', 단위: '금액 만원·면적 ㎡·3.3㎡당 만원', 출처: '국토교통부 실거래가 신고 자료(지분 거래 제외, 직거래 포함·표시)',
        가장_최근: shown.map(r => ({ 계약일: dKo(r.date), 구분: r.direct === 1 ? '직거래' : '중개', 용도: r.sub || '', 용도지역: r.zone || '', 대지: r.land || (kind === 'land' ? r.area : null), 연면적: kind === 'land' ? null : r.area, 금액: r.amt, 대지_3_3당: Math.round(perPy(r.amt, r.land || (kind === 'land' ? r.area : null)) || 0) || null, 연면적_3_3당: kind === 'land' ? null : Math.round(perPy(r.amt, r.area) || 0) || null })),
        중간값_대지_3_3당: (() => { const v = S.rows.map(r => perPy(r.amt, r.land || (kind === 'land' ? r.area : null))).filter(Boolean); return v.length ? Math.round(quant(v, 0.5)) : null; })() },
      같은_동네_대지_거래: luAll.length ? { 범위: `${landS.scope} 지목 대, 최근 ${landS.w}년 ${luAll.length}건`, '3_3당_만원_25_50_75퍼센트': [quant(luAll, 0.25), quant(luAll, 0.5), quant(luAll, 0.75)].map(x => Math.round(x)) } : null,
      집예보_추정: est ? { 성격: '현재 비교 추정(미래 예측 아님)', 방법: est.M.map(m => `${m.t}: ${m.calc} → ${won(roundMan(m.lo))}~${won(roundMan(m.hi))}`), 종합: `약 ${won(est.mid)} 전후`, 건물값_근거: est.M.some(m => m.k === 'split') ? '행정안전부 건물 시가표준액 산정 기준(신축가격기준액 × 구조·용도 × 잔가율) — 보수적' : null } : '면적 자료가 모자라 추정 못 함',
      수익률_역산: shop && est ? '월 임대료 × 12 ÷ 수익률(5·6·7%) — 표에 있음, 보증금·공실·비용 제외' : null,
      누락_한계: miss,
      답_방식: '화면에 같은 표가 이미 보임. 표를 되풀이하지 말고 일반 상담처럼 비교·해석(대지 크기·경과 연수·용도 차이)·판단(어느 방법이 더 맞는지)·위험·한계를 충분히 쓰고, 마지막에 정확도를 높일 질문 1개. 인근 거래를 이 필지 거래처럼 말하지 않기. 미래 가격 예측 금지'
    };
    // Use the same rounded amounts and displayed areas as the comparison table.
    // Preserve the relation to each comparable, not an unlabelled set of allowed numbers.
    const delta = (a,b) => +a>0 && +b>0 ? (Math.round(+a*10)-Math.round(+b*10))/10 : null;
    const math = {
      방법순_하한상한_만원: est ? est.M.map(m=>[roundMan(m.lo),roundMan(m.hi)]) : [],
      대상빼기사례_대지연면적차이_m2: kind==='land'?[]:shown.slice(0,4).map(r=>[delta(land,r.land),delta(floor,r.area)])
    };
    bundle.비교계산=math;
    const pre = { tool: 'parcel_info', args: { region }, bundle: 1, r: { ok: true, value: bundle } };
    const st = { goal: 'parcel', at: Date.now(), kind, emd, land: Math.round(land), floor: Math.round(floor), mid: est ? est.mid : null, lo: est ? est.lo : null, hi: est ? est.hi : null, shop: !!shop };
    return { msgs: [{ who: 'bot', hy }], pre, st, j, kind, est };
  }

  /** 앞 답에 이어 '월세 200만 원이에요'·'보증금 3천에 월 250' → 그 임대료로 수익률별 값과 앞 추정 비교(대화 상태 숫자만) */
  function follow(t, st) {
    if (!st || st.goal !== 'parcel' || Date.now() - (+st.at || 0) > 3 * 3600e3 || !st.mid) return null;
    const s = String(t || '').replace(/\s+/g, ' ');
    if (parse(s)) return null;
    const m = /(월세|임대료|월\s*임대료|월)\s*(?:는|은|이|가)?\s*(?:약\s*)?(\d[\d,.]*)\s*(만|천만?)?\s*원?/.exec(s);
    if (!m) return null;
    let rent = +m[2].replace(/,/g, ''); if (/천/.test(m[3] || '')) rent *= 1000; if (!(rent > 0) || rent > 100000) return null;
    const dm = /보증금\s*(?:은|는|이|가)?\s*(\d[\d,.]*)\s*(억|천만?|만)?/.exec(s);
    let dep = 0; if (dm) { dep = +dm[1].replace(/,/g, ''); if (dm[2] === '억') dep *= 10000; else if (/천/.test(dm[2] || '')) dep *= 1000; }
    const rows = [5, 6, 7].map(y => { const v = roundMan(rent * 12 / (y / 100) + dep); return [`수익률 ${y}%`, won(v), v > st.hi ? '추정 범위보다 높음' : v < st.lo ? '추정 범위보다 낮음' : '추정 범위 안']; });
    const v6 = roundMan(rent * 12 / 0.06 + dep);
    const t1 = `월세 ${nk(rent)}만 원${dep ? `·보증금 ${won(dep)}` : ''}이면 연 임대료 ${won(rent * 12)}이라, 수익률 6%로 보면 약 ${won(v6)}${dep ? '(보증금 더함)' : ''}이에요. 앞서 비교 거래로 본 추정 ${eok(st.lo)}~${eok(st.hi)}원과 견주면 ${v6 > st.hi ? '임대료 기준 값이 더 높아요 — 임대 수익이 좋은 건물이라 시세보다 높게 팔릴 여지가 있어요' : v6 < st.lo ? '임대료 기준 값이 더 낮아요 — 매수자는 수익률로 값을 보니 비교 거래 값보다 낮게 협상될 수 있어요' : '두 기준이 비슷해 추정이 탄탄해요'}.\n\n공실·관리비·수선비·세금은 뺀 단순 계산이에요.`;
    return { msgs: [{ who: 'bot', hy: { kind: 'ai', t: t1, tbl: { cap: `월세 ${nk(rent)}만 원${dep ? `·보증금 ${won(dep)}` : ''} 기준 값(연 임대료 ÷ 수익률${dep ? ' + 보증금' : ''})`, head: ['기준', '값', '앞 추정과 비교'], rows } } }], st: Object.assign({}, st, { at: Date.now(), rent, dep }) };
  }

  const API = { parse, want, isRecordsOnly, lookup, kindOf, scope, estimate, yieldRows, build, follow, won, eok, roundMan, areaTxt };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_APARCEL = API;
})(typeof window !== 'undefined' ? window : globalThis);
