/* 지번·도로명 주소 시세(내 비서 — 대표 2026-12-21 20:37 '심각하다' · '집예보만의 자료를 왜 사용 못 하지?')
   고객이 '장흥군 회진면 회진리 ○○번지 시세 알려줘'처럼 주소를 말하면:
   ① 구글 서버 landAddr(full=1) — 주소 검색으로 필지 고유번호 → 건축HUB 건축물대장(표제부·부속 지번·용도지역·층별)·공시지가·토지특성(공적 자료)
   ② 같은 읍·면·동 실거래(공개 원자료 tx — 통건물·단독·토지·공장, 최근 1년 — 모자라면 2년 사례) 비교 거래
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

  /** 개별 부동산 조회 모듈(prop-core) — 화면에 없으면 한 번 불러옴(node 는 require) */
  let PCP = null;
  function propCore() {
    if (root.JDJ_PROP) return Promise.resolve(root.JDJ_PROP);
    if (typeof document === 'undefined' || typeof window === 'undefined') return Promise.resolve(typeof require === 'function' ? (() => { try { return require('./prop-core.js'); } catch (e) { return null; } })() : null);
    return PCP || (PCP = new Promise(res => { const sc = document.createElement('script'); const base = (root.JDJ_BASE && root.JDJ_BASE.SITE) || '/'; sc.src = base + 'assets/prop-core.js?v=3'; sc.onload = () => res(root.JDJ_PROP || null); sc.onerror = () => res(null); document.head.appendChild(sc); }));
  }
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
    const s = String(t || '').replace(/\s+/g, ' ').trim().replace(/(^|\s)세종(?:특별자치시)?\s+(?=[가-힣0-9]+(?:로|길|읍|면|동|리)\b|[가-힣0-9]+(?:로|길)\s*\d)/, '$1세종시 ');   // '세종 한누리대로 2130' — 세종은 시·군·구가 없어 도로명 주소가 '세종시 ○○로'로 읽히게(개별 부동산 검색 전국 시험)
    if (!s || s.length > 200) return null;
    let m = RX_JIBUN.exec(s), kind = 'jibun';
    if (m) {
      const head = m[1].replace(/\s*(산\s*)?\d[\d\s-]*$/, '').trim(), words = head.split(' '), last = words[words.length - 1] || '';
      if ((BAD_LAST.test(last) && !SGG_RX.test(head.replace(/\s*\S+$/, '') + ' ')) || (/가$/.test(last) && !/\d가$/.test(last))) m = null;   // '연동'·'이동'처럼 흔한 말이어도 앞에 시·군·구가 있으면 동 이름(제주시 연동 — 전국 시험 12/26)   // '평가 3'·'시가 10' — 진짜 '가' 동은 '종로1가'처럼 숫자 뒤
      /* 시·군·구나 읍·면이 함께 있거나, 동·리 이름이 3글자 이상('대치동 316')일 때만 주소 */
      else if (!SGG_RX.test(head + ' ') && !/[가-힣](읍|면)(\s|$)/.test(head) && (last.length < 3 || !/(동|\d가)$/.test(last) || /짜리$/.test(last))) m = null;
    }
    if (!m) { m = RX_ROAD.exec(s); kind = 'road'; if (m && /(으로|에로|까지)$/.test(m[1].replace(/\s*\d.*$/, ''))) m = null; }
    if (!m) return null;
    const addr = m[1].replace(/\s*-\s*/g, '-').replace(/\s+/g, ' ').trim();
    if (!/\d/.test(addr) || addr.length < 5) return null;
    return { addr, kind };
  }
  const PRICE_W = /(시세|얼마|가격|가치|값|매매|팔면|팔리|살\s*수|사도|감정|평가|정보|알려|조회|확인|어때|어떤|분석|궁금|봐\s*줘|봐줘|보여|살펴|검토|투자|수익|임대료|월세)/;
  const TAX_ONLY = /(양도세|양도소득세|취득세|증여세|상속세|재산세|종부세|종합부동산세|보유세|대출|등기|명의|소유자|주인)/;
  /** 이 말이 주소 시세·정보 질문인가 — 주소만 적어도 맞음(세금·대출만 묻는 말은 기존 경로) */
  function want(t) {
    const p = parse(t); if (!p) return null;
    const rest = String(t || '').replace(p.addr, ' ').replace(/번지/g, ' ').trim();
    if (TAX_ONLY.test(rest) && !/(시세|얼마에\s*팔|가격|가치|정보)/.test(rest)) return null;
    if (rest.replace(/[\s?？.!~요은는이가을를의에서로좀]/g, '').length > 2 && !PRICE_W.test(rest)) return null;
    return p;
  }

  /* ---------- 2. 공적 자료 조회(구글 서버) ---------- */
  async function lookup(addr, E) {
    if (E && typeof E.landAddrFull === 'function') return E.landAddrFull(addr);
    if (typeof fetch !== 'function' || typeof window === 'undefined') return null;   // 시험(node)에서는 바깥 서버를 부르지 않음 — E.landAddrFull 로만
    const r = await fetch(API0() + '?action=landAddr&full=1&addr=' + encodeURIComponent(addr)).catch(() => null);
    return r && r.ok ? r.json().catch(() => null) : null;
  }

  /* ---------- 2-2. 브이월드 브라우저 직접 조회(대표 12/26 09:18 '좋아') ----------
     구글 서버(미국)·Cloudflare 무료(한국 요청도 미국 LAX)는 브이월드가 해외 접속을 막아 공시지가·토지특성·토지이용계획·필지 경계가 비었음
     → 한국에 있는 사용자 브라우저가 브이월드에 직접 묻고, 실패하면 기존 서버 경로, 둘 다 실패면 그 칸을 숨김(해외 사용자는 숨김이 정상).
     브이월드는 CORS 를 열지 않아 JSONP(callback)로 부름 — 브이월드 공식 예제(github.com/V-world/V-world_API_sample '[검색, DATA] 주소 검색 후 필지 표출':
     req/data LP_PA_CBND_BUBUN 을 dataType 'jsonp' 로 'cors 우회를 위해 jsonp 이용') · ned/data 도 같은 방식으로 쓰는 공개 사이트 예(github.io 의 ned/data getLandCharacteristics·getIndvdLandPriceAttr JSONP).
     키: 구글 서버 action=vwKey 가 스크립트 속성 VWORLD_KEY 를 돌려줌 → 이 탭 메모리에만(저장소·localStorage·sessionStorage·주소창에 두지 않음). 키는 브이월드에 등록한 주소(github.io)에서만 통함.
     받은 필지 고유번호·값은 화면·내 비서 근거에만 — 서버로 보내거나 기록하지 않음. */
  let VWK = null;   // { key, dom } 약속(이 탭 메모리만)
  function vwKey(E) {
    if (E && typeof E.vwKey === 'function') return Promise.resolve(E.vwKey()).catch(() => null);
    if (typeof fetch !== 'function' || typeof window === 'undefined') return Promise.resolve(null);
    return VWK || (VWK = fetch(API0() + '?action=vwKey').then(r => r.ok ? r.json() : null).then(j => j && j.ok && /^[0-9A-F-]{20,60}$/i.test(String(j.key || '')) ? { key: String(j.key), dom: String(j.domain || 'chrisjangdaejang-ux.github.io') } : null)
      .catch(() => null).then(k => { if (!k) setTimeout(() => { VWK = null; }, 60000); return k; }));   // 실패면 1분 뒤 다시 물을 수 있게
  }
  let JPN = 0;
  /** JSONP 한 번(6초) — 해외·차단이면 null */
  function jsonp(url, E, ms) {
    if (E && typeof E.jsonp === 'function') return Promise.resolve(E.jsonp(url)).catch(() => null);
    if (typeof document === 'undefined' || typeof window === 'undefined') return Promise.resolve(null);
    return new Promise(res => {
      const cb = '__jdjVw' + Date.now().toString(36) + (++JPN), s = document.createElement('script');
      let tm = 0; const done = v => { clearTimeout(tm); try { delete window[cb]; } catch (e) { window[cb] = undefined; } if (s.parentNode) s.parentNode.removeChild(s); res(v); };
      tm = setTimeout(() => { done(null); window[cb] = () => { try { delete window[cb]; } catch (e) {} }; }, ms || 6000);   // 늦게 온 응답이 오류를 내지 않게 한 번 받고 사라지는 빈 함수
      window[cb] = d => done(d && typeof d === 'object' ? d : null);
      s.onerror = () => done(null); s.async = true; s.referrerPolicy = 'origin';
      s.src = url + '&callback=' + cb; document.head.appendChild(s);
    });
  }
  const VW_NED = { feat: ['getLandCharacteristics', ['stdrYear', 'lndpclAr', 'lndcgrCodeNm', 'prposArea1Nm', 'prposArea2Nm', 'ladUseSittnNm', 'tpgrphHgCodeNm', 'tpgrphFrmCodeNm', 'roadSideCodeNm', 'pblntfPclnd']],
    price: ['getIndvdLandPriceAttr', ['stdrYear', 'pblntfPclnd']], use: ['getLandUseAttr', ['prposAreaDstrcCodeNm', 'prposAreaDstrcCode', 'cnflcAtNm']] };
  /** 브이월드 응답에서 field 줄 찾기(새 서버 /vw/land 와 같은 방식) */
  function nedRows(j, cols) {
    let arr = null; (function f(o, n) { if (!o || typeof o !== 'object' || n > 4 || arr) return; if (Array.isArray(o.field)) { arr = o.field; return; } if (o.field && typeof o.field === 'object') { arr = [o.field]; return; } Object.keys(o).forEach(x => f(o[x], n + 1)); })(j, 0);
    return (arr || []).map(x => { const y = {}; cols.forEach(c => { if (x && x[c] !== undefined && x[c] !== '') y[c] = x[c]; }); return y; });
  }
  /** 토지특성·공시지가·토지이용계획 세 줄 → 새 서버 /vw/land 와 같은 모양 { ok, feat, price, rules } */
  function vwTidy(fe, pr, us) {
    const by = rows => { const m = {}; (rows || []).forEach(x => { const y = String(x.stdrYear || ''); if (y) m[y] = x; }); return Object.keys(m).sort().map(y => m[y]); };
    const f = fe && fe.length ? by(fe).pop() : null, o = { ok: false };
    if (f) o.feat = { year: f.stdrYear, area: +f.lndpclAr || null, jimok: f.lndcgrCodeNm || '', zone: zoneTidy([f.prposArea1Nm, f.prposArea2Nm].filter(Boolean).join(', ')), use: f.ladUseSittnNm || '', height: f.tpgrphHgCodeNm || '', shape: f.tpgrphFrmCodeNm || '', road: f.roadSideCodeNm || '', lp: +f.pblntfPclnd || null };
    if (pr && pr.length) o.price = by(pr).map(x => [String(x.stdrYear), +x.pblntfPclnd || null]).filter(x => x[1]).slice(-10);
    if (us && us.length) { const m = {}; const cd = {}; us.forEach(x => { const k = x.prposAreaDstrcCodeNm; if (k && !(k in m)) { m[k] = x.cnflcAtNm || ''; cd[k] = x.prposAreaDstrcCode || ''; } }); o.rules = Object.keys(m).slice(0, 60).map(k => [k, m[k], cd[k]]); }
    o.ok = !!(o.feat || (o.price && o.price.length) || (o.rules && o.rules.length));
    return o;
  }
  const altDom = d => /^https?:\/\//.test(d) ? d.replace(/^https?:\/\//, '') : 'https://' + d;
  /** 응답이 키·등록 주소 오류인가(브이월드 오류 코드 INCORRECT_KEY·UNAVAILABLE_KEY·도메인 오류 류) */
  const vwDomErr = rs => rs.some(x => { const t = x ? JSON.stringify(x).slice(0, 600) : ''; return !!t && /INCORRECT_KEY|UNAVAILABLE_KEY|INVALID_?DOMAIN|DOMAIN|인증키|도메인/i.test(t) && !/"field"/.test(t); });
  /** 브라우저가 브이월드에 직접: 공시지가·토지특성·토지이용계획 → { ok, feat, price, rules, via:'browser' } · 막히면 null */
  async function vwLandDirect(pnu, E) {
    if (!/^\d{19}$/.test(String(pnu || ''))) return null;
    const K = await vwKey(E); if (!K) return null;
    const url = (op, dom) => 'https://api.vworld.kr/ned/data/' + op + '?key=' + encodeURIComponent(K.key) + '&domain=' + encodeURIComponent(dom) + '&pnu=' + pnu + '&format=json&numOfRows=50&pageNo=1';
    const ask = dom => Promise.all(['feat', 'price', 'use'].map(k => jsonp(url(VW_NED[k][0], dom), E)));
    const tidy = rs => vwTidy(rs[0] && nedRows(rs[0], VW_NED.feat[1]), rs[1] && nedRows(rs[1], VW_NED.price[1]), rs[2] && nedRows(rs[2], VW_NED.use[1]));
    let rs = await ask(K.dom);
    if (rs.every(x => !x)) return null;   // 해외·차단(응답 자체가 없음)
    let o = tidy(rs);
    if (!o.ok && vwDomErr(rs)) { const d2 = altDom(K.dom); rs = await ask(d2); o = tidy(rs); if (o.ok) K.dom = d2; }   // 등록 주소 표기(https:// 있고 없고)가 다르다는 오류면 한 번만 다른 표기로 — 맞은 표기는 이 탭 동안 기억
    o.via = 'browser'; return o.ok ? o : null;
  }
  /** 브라우저가 브이월드에 직접: 필지 경계(연속지적도 LP_PA_CBND_BUBUN) → { ok, ring:[[[경도, 위도]…]…] } · 새 서버 /vw/bound 와 같은 모양(점 400개까지) */
  async function vwBoundDirect(pnu, E) {
    if (!/^\d{19}$/.test(String(pnu || ''))) return null;
    const K = await vwKey(E); if (!K) return null;
    const ask = dom => jsonp('https://api.vworld.kr/req/data?service=data&request=GetFeature&version=2.0&data=LP_PA_CBND_BUBUN&format=json&errorformat=json&size=1&page=1&geometry=true&attribute=false&crs=EPSG:4326&attrFilter=' + encodeURIComponent('pnu:=:' + pnu) + '&key=' + encodeURIComponent(K.key) + '&domain=' + encodeURIComponent(dom), E);
    let j = await ask(K.dom);
    if (j && vwDomErr([j])) { const d2 = altDom(K.dom), j2 = await ask(d2); if (j2 && !vwDomErr([j2])) { j = j2; K.dom = d2; } }
    const f = ((((j || {}).response || {}).result || {}).featureCollection || {}).features || [];
    const g = f[0] && f[0].geometry; if (!g || !Array.isArray(g.coordinates)) return null;
    const polys = g.type === 'MultiPolygon' ? g.coordinates : g.type === 'Polygon' ? [g.coordinates] : [];
    let n = 0; const R = x => Math.round(+x * 1e6) / 1e6, ring = [];
    polys.forEach(P => (P || []).forEach(rg => { if (n > 400 || !Array.isArray(rg)) return; const pts = rg.slice(0, 400 - n).map(c => [R(c[0]), R(c[1])]); n += pts.length; if (pts.length >= 3) ring.push(pts); }));
    return ring.length ? { ok: true, ring, via: 'browser' } : null;
  }

  async function vwLand(pnu, E) {
    if (E && typeof E.vwLand === 'function') return E.vwLand(pnu);
    if (typeof fetch !== 'function' || typeof window === 'undefined') return null;
    const u = String((root.JDJ_SITE && root.JDJ_SITE.AI_WORKER_URL) || 'https://jipyebo-ai.chrisjangdaejang.workers.dev').replace(/\/+$/, '');
    if (!/^https:\/\/[a-z0-9.-]+\.workers\.dev$/.test(u)) return null;
    const ac = typeof AbortController === 'function' ? new AbortController() : null; const tm = ac ? setTimeout(() => ac.abort(), 6000) : 0;
    try { const r = await fetch(u + '/vw/land?pnu=' + pnu, ac ? { signal: ac.signal } : {}); return r.ok ? await r.json() : null; } catch (e) { return null; } finally { if (tm) clearTimeout(tm); }
  }

  /* 공식 열람(정부 사이트): 토지이음 토지이용계획(필지 고유번호로 바로 열림) · 일사편리 부동산 통합 열람(토지·건축물·공시지가 한 번에) */
  const OFFICIAL = [{ t: '토지이음 토지이용계획 열람', home: 'https://www.eum.go.kr/', pnu: p => 'https://www.eum.go.kr/web/ar/lu/luLandDet.jsp?pnu=' + p + '&mode=search&isNoScr=script&selGbn=umd' },
    { t: '일사편리 부동산 통합 열람', home: 'https://kras.go.kr:444/' }];
  /** 화면에서만 쓰는 공식 열람 주소(필지 고유번호 19자리 → 토지이음 그 필지) — 저장·기록하지 않음 */
  function officialLinks(pnu) { const ok = /^\d{19}$/.test(String(pnu || '')); return OFFICIAL.map(o => ({ t: o.t + (ok && o.pnu ? '(이 필지)' : ''), href: ok && o.pnu ? o.pnu(pnu) : o.home })); }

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
    const ok = rows.filter(r => r && +r.amt > 0 && !r.share);
    const zk = zoneKey(zone), jm = String(jimok || '');
    const sameD = r => emd && (r.dong === emd || String(r.dong || '').split(' ').indexOf(emd) >= 0);
    const zoneOk = r => !zk || zoneKey(r.zone).indexOf(zk) >= 0 || zk.indexOf(zoneKey(r.zone)) >= 0;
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
    if (E && typeof E.parcelTx === 'function') return E.parcelTx(kind, code, from);
    const L = TLS(), LOST = Object.assign([], { tx: { fail: ['전체'], years: [] } }); if (!L || !L.loadTx) return LOST;
    /* 못 받은 것을 '거래 없음'으로 삼키지 않음: 파일이 없는 것(404)만 빈 목록 */
    if (L.loadSrc) { const S = await L.loadSrc(kind, code, { from }).catch(() => null); return S && S.rows ? S.rows : S && (S.st === 'none' || S.st === 'na') ? [] : LOST; }
    return (await L.loadTx(kind, code, { from }).catch(() => null)) || LOST;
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
  /* 대표 12/26 22:33(서울시청 '월 318,050만 원부터 50만 원씩') — 예전에는 추정값 × 6% ÷ 12 를 가운데로 ±50·100만 원을 지어내 표를 만들었어요.
     실제 임대료 근거가 없는 숫자라 이제는 사용자가 말한 임대료(rents)가 있을 때만 줄을 만들어요(없으면 빈 표 → 칸 숨김). */
  function yieldRows(est, rents) {
    const R = Array.isArray(rents) ? rents.filter(x => +x > 0) : [];
    if (!R.length) return [];
    return R.map(r => [`월 ${nk(r)}만 원`].concat([5, 6, 7].map(y => won(roundMan(r * 12 / (y / 100))))));
  }

  /** 거래 사례로 시세를 추정하기 어려운 건물인지 — 공공청사·학교·종교·군사 등 사고파는 대상이 아닌 건물, 비교 거래가 거의 없는 아주 큰 건물.
      대표 12/26 22:33 서울시청 '지금 시세 추정 6,363억 원' → 추정·수익률 표 대신 이 까닭을 보여 줘요. → '' | 까닭 글 */
  const HARD_USE = /(공공업무|공공청사|청사|교육연구|학교|대학|종교|교회|성당|사찰|군사|국방|교정|교도|묘지|장례|화장|발전시설|방송통신|문화재|공공용)/;
  const HARD_AREA = 30000;   // 연면적 ㎡ — 이보다 크면 비교할 비슷한 크기 거래가 거의 없어요
  function hardEst(b, floor, rules) {
    const use = b ? String((b.use || '') + ' ' + (b.useEtc || '')) : '';
    const m = HARD_USE.exec(use);
    if (m) return `${(b.useEtc && HARD_USE.test(b.useEtc) ? b.useEtc : b.use) || m[1]} 건물은 사고파는 일이 거의 없어 거래 사례로 시세를 추정하기 어려워요`;
    if ((rules || []).some(r => Array.isArray(r) && /^(공공청사|학교)$/.test(String(r[0] || '')) && /포함/.test(String(r[1] || ''))) && b) return '도시계획시설(공공청사·학교) 부지라 거래 사례로 시세를 추정하기 어려워요';
    if (+floor >= HARD_AREA) return `연면적 ${Math.round(floor).toLocaleString('ko-KR')}㎡의 아주 큰 건물이라 비슷한 크기의 거래가 드물어 거래 사례로 시세를 추정하기 어려워요`;
    return '';
  }
  /** 용도지역 칸 다듬기 — 브이월드 '일반상업지역, 지정되지않음'(용도지역1, 용도지역2) → '일반상업지역' (둘째가 있으면 '·'로) */
  function zoneTidy(z) { return String(z || '').split(/\s*,\s*/).map(x => x.trim()).filter(x => x && !/^지정되지\s*않음$|^해당\s*없음$|^-$/.test(x)).join(' · '); }

  /* ---------- 5. 표·문장 ---------- */
  function infoRows(j, subj) {
    const b = (j.bx && j.bx.main) || j.bld || null, bx = j.bx || {}, f = j.feat || {}, rows = [];
    rows.push(['지번 주소', String(j.label || '').replace(/^(전남광주통합특별시|[가-힣]+특별시|[가-힣]+광역시|[가-힣]+특별자치시|[가-힣]+특별자치도|[가-힣]+도)\s+/, '')]);
    if (j.road) rows.push(['도로명 주소', String(j.road).replace(/^(전남광주통합특별시|[가-힣]+특별시|[가-힣]+광역시|[가-힣]+특별자치시|[가-힣]+특별자치도|[가-힣]+도)\s+/, '')]);
    if (subj.land > 0) rows.push(['대지면적', areaTxt(subj.land) + (subj.landNote ? ` — ${subj.landNote}` : '')]);
    (bx.atch || []).slice(0, 4).forEach(a => rows.push(['부속 필지', `${a.san ? '산' : ''}${a.bun}${a.ji ? '-' + a.ji : ''}번지${a.area ? ` ${areaTxt(a.area)}` : ' (면적 확인 못 함)'}${a.jimok ? ` · ${a.jimok}` : ''}`]));
    const zone = subj.zone || f.zone || '';
    if (f.jimok || zone) rows.push(['지목·용도지역', [f.jimok, zone].filter(Boolean).join(' · ')]);
    if (f.road || f.shape || f.height || f.use) rows.push(['도로 접면·모양', [f.road && `도로 ${f.road}`, f.shape && `모양 ${f.shape}`, f.height && `지형 ${f.height}`, f.use && `이용 ${f.use}`].filter(Boolean).join(' · ')]);
    if ((j.rules || []).length) rows.push(['토지이용계획', j.rules.slice(0, 6).map(x => `${x[0]}${x[1] ? `(${x[1]})` : ''}`).join(' · ')]);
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
    const pr = (j.price || []).slice(-1)[0];
    if (pr) rows.push([`개별공시지가(${pr[0]}년)`, `3.3㎡당 ${won(Math.round(pr[1] * PY / 10000))}(공시지가 ㎡당 ${nk(pr[1])}원, 공식 고시값)${subj.land > 0 ? ` → 대지 합계 약 ${won(Math.round(pr[1] * subj.land / 10000))}` : ''} (세금 기준값 — 시세 아님)`]);
    else rows.push(['개별공시지가', '지금 공적 자료 창구가 응답하지 않아 확인 못 함 — 부동산 공시가격 알리미에서 바로 확인할 수 있어요']);
    const ps = (j.price || []).slice(-5); if (ps.length > 1) rows.push(['공시지가 추이(3.3㎡당)', ps.map(x => `${x[0]}년 ${won(Math.round(x[1] * PY / 10000))}`).join(' → ') + ` (${Math.round((ps[ps.length - 1][1] / ps[0][1] - 1) * 1000) / 10}%)`]);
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
  async function build(t, E, o) {
    o = o || {};
    const P = want(t) || parse(t); if (!P) return null;
    let j = null; try { j = await lookup(P.addr, E); } catch (e) { j = null; }
    const today = String((E && E.today) || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)).replace(/\D/g, '');
    /* 창구가 응답하지 않을 때, 주소 말고도 단지 이름 같은 말이 있으면('대치동 316번지 은마 공시가격') 기존 경로가 이어 받게 */
    const restW = String(t || '').replace(P.addr, ' ').replace(/번지|시세|얼마|가격|매매가|알려\s*주?(세요|줘)?|주세요|좀|정보|조회|확인|이에요|인가요|[?？.!~]/g, ' ').replace(/\s+/g, '').trim();
    if ((!j || (!j.ok && j.err !== 'notfound' && j.err !== 'addr')) && restW.length >= 2) return null;
    if (!j || !j.ok) {
      const nf = j && (j.err === 'notfound' || j.err === 'addr');
      return { msgs: [{ who: 'bot', hy: { kind: 'ai', t: nf ? `말씀하신 주소(${P.addr})를 주소 검색에서 찾지 못했어요. 시·군·구와 읍·면·동(리), 번지를 함께 적어 주시면 바로 다시 찾아볼게요. 도로명 주소(예: ○○로 12)로 적으셔도 돼요.`
        : '건축물대장·공시지가를 대신 받아 오는 공적 자료 창구가 지금 응답하지 않아요. 잠시 뒤 같은 주소로 다시 물어봐 주세요. 그동안 아래 공식 조회에서 바로 확인할 수도 있어요.',
        src: nf ? [] : [{ t: '부동산 공시가격 알리미', url: 'https://www.realtyprice.kr/' }, { t: '세움터(건축물대장)', url: 'https://www.eais.go.kr/' }] } }], st: null, pre: null, fail: nf ? 'notfound' : 'down' };
    }
    /* 공시지가·토지특성·토지이용계획이 비면(구글 서버에서 브이월드 막힘): ① 사용자 브라우저가 브이월드에 직접(12/26 09:18) → ② 새 서버(/vw/land) → 둘 다 없으면 그 칸 숨김.
       같은 값이 필지 상세(prop-core)·지도 누르기·내 비서 parcel_info 근거(AI 에 넘기는 도구 결과)에 그대로 들어감 */
    const vwNeed = () => !j.feat || !(j.price && j.price.length) || !(j.rules && j.rules.length);
    const vwPut = (v, via) => { if (!v || !v.ok) return; if (!j.feat && v.feat) j.feat = v.feat; if (!(j.price && j.price.length) && v.price && v.price.length) j.price = v.price; if (!(j.rules && j.rules.length) && v.rules && v.rules.length) j.rules = v.rules; j.vwVia = j.vwVia || via; };
    /* 개별공시지가가 한 해뿐이면(서버는 집예보 저장 자료 — 올해 값만, 대표 12/26 22:33 '전년 대비 -') 브라우저가 브이월드에서 연도별 값을 받아 더 긴 쪽으로 */
    const fewYears = () => !(j.price && j.price.length >= 2);
    if ((vwNeed() || fewYears()) && /^\d{19}$/.test(String(j.pnu || ''))) {
      const vd = await vwLandDirect(j.pnu, E).catch(() => null);
      if (vd && vd.ok && vd.price && vd.price.length > ((j.price && j.price.length) || 0)) { const have = {}; (j.price || []).forEach(x => { have[x[0]] = x; }); vd.price.forEach(x => { have[x[0]] = have[x[0]] || x; }); j.price = Object.keys(have).sort().map(y => have[y]).slice(-10); }
      if (vd && vd.ok && vd.rules && vd.rules.length > ((j.rules && j.rules.length) || 0)) j.rules = vd.rules;
      vwPut(vd, 'browser');
      if (!j.feat || !(j.price && j.price.length)) { const v = await vwLand(j.pnu, E).catch(() => null); vwPut(v, v && (v.colo || 'wk')); }
    }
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
    if (j.feat && j.feat.zone) j.feat.zone = zoneTidy(j.feat.zone);
    const zone = String(f.zone || '').split(/\s*[,·]\s*/)[0].trim() || zoneB;
    const subj = { kind, land, landNote, floor, age, zone };
    /* 비교 거래(최근 1년, 모자라면 2년 사례 — 3년으로는 넓히지 않음) */
    const from = String(yr - 2) + today.slice(4, 8);
    const codes = await codesOf(j, E);
    let rows = null, code = '', landRows = null;
    const tk = kind === 'land' ? 'land' : kind === 'villa' ? 'villa' : kind;
    const cut = r => { if (r && r.tx && (r.tx.fail || []).length) { lostTx = true; return null; } return r; }; let lostTx = false;   // 못 받은 해가 있으면 일부만 센 건수·추정을 내지 않음
    for (const c of codes) { rows = cut(await loadKind(tk, c, from, E)); if (rows && rows.length) { code = c; break; } }
    if (kind !== 'land' && code) landRows = cut(await loadKind('land', code, from, E));
    rows = (rows || []).filter(r => String(r.date || '') >= from);
    const emd = j.emd || '';
    /* 기간(대표 12/21 '3년 중간값을 시세라 하면 안 됨 — 최근 1년 중간값 + 가장 최근 5건, 없으면 2년으로 넓히고 최근 사례 그대로'):
       최근 1년에 같은 범위 거래가 3건 이상이면 1년(중간값·추정), 아니면 2년 안 실제 사례(중간값 아님, '참고 범위'로만) — 3년 넓힘 없음(대표 12/21 21:30) */
    const pick = (L, jm, need) => { let last = null; for (const w of [1, 2]) { const fw = String(yr - w) + today.slice(4, 8), Sx = scope(L.filter(r => String(r.date || '') >= fw), j, L === rows ? kind : 'land', emd, zone, jm); last = Object.assign(Sx, { w, from: fw }); if (Sx.rows.length >= (w === 1 ? need : 1)) return last; } return last; };   // 대표 12/21 21:30: 시세(중간값)는 최근 1년만, 모자라면 2년은 '사례'로만, 3년 넓힘 없음
    const S = pick(rows, kind === 'land' ? f.jimok : '', 3);
    const landS = landRows && landRows.length ? pick(landRows.filter(r => String(r.date || '') >= from), '대', 3) : null;
    const hard = kind !== 'land' ? hardEst(b, floor, j.rules) : '';
    const est = hard ? null : estimate(subj, S.rows, kind === 'land' ? S.rows : landS && landS.rows, kind === 'land' ? null : j.stdval);
    /* 표 */
    const T = [];
    T.push({ cap: `필지·건물 정보 — 국토교통부 건축물대장·공시 자료(${String(j.asOf || '').replace(/-/g, '.')} 조회)`, head: ['항목', '내용'], rows: infoRows(j, subj) });
    const shown = S.rows.slice(0, 5), first = S.rows.length ? S.rows[S.rows.length - 1].date : '', last = S.rows.length ? S.rows[0].date : '';
    if (shown.length) T.push({ cap: `${S.scope} ${KIND_T[tk]} 최근 ${S.w}년 실거래 ${S.rows.length}건(${dKo(first)}~${dKo(last)} 계약)${S.rows.length > shown.length ? ` 중 가장 최근 ${shown.length}건` : ''}${S.w > 1 ? ' — 최근 1년 거래가 모자라 2년 안 실제 거래 사례(시세 중간값 아님, 그사이 값이 달라졌을 수 있어요)' : ''}`, head: COMP_HEAD[tk === 'land' ? 'land' : 'other'], rows: compRows(tk, shown), note: '국토교통부 실거래가 신고 자료 · 지번은 공개 자료대로 일부 가림 · 지분 거래는 뺌 · 직거래도 그대로 넣고 표시' });
    if (kind === 'land' && S.rows.length) { const g = {}; S.rows.forEach(r => { const u = perPy(r.amt, r.area); if (u) (g[r.sub || '기타'] = g[r.sub || '기타'] || []).push(u); });
      const gr = Object.keys(g).sort((x, y) => g[y].length - g[x].length).slice(0, 6).map(k => [k, `${g[k].length}건`, S.w === 1 ? won(Math.round(quant(g[k], 0.5))) : `${won(Math.round(Math.min.apply(null, g[k])))}~${won(Math.round(Math.max.apply(null, g[k])))}`]);
      if (gr.length) T.push({ cap: S.w === 1 ? `${S.scope} 지목별 토지 3.3㎡당 중간값(최근 1년, ${dKo(first)}~${dKo(last)} 계약)` : `${S.scope} 지목별 토지 거래 사례(최근 1년 거래가 모자라 2년 안, ${dKo(first)}~${dKo(last)} 계약 — 중간값 아님)`, head: ['지목', '거래 수', S.w === 1 ? '3.3㎡당 중간값' : '3.3㎡당 사례 범위'], rows: gr, note: '같은 지목이라도 도로·모양·면적에 따라 값 차이가 커요' }); }
    if (est) T.push({ cap: S.w > 1 ? '참고 범위 — 최근 1년 거래가 모자라 2년 안 실제 거래 사례로 계산(시세 중간값 아님, 예측 아님)' : '지금 시세 추정 — 최근 1년 비교 거래로 계산한 범위(예측 아님)', head: ['방법', '계산', '추정 금액'], rows: est.M.map(m => [m.t, m.calc + ` (거래 ${m.n}건)`, `${eok(roundMan(m.lo))}~${eok(roundMan(m.hi))} 원`]).concat([['종합 판단', '세 방법 가운데 값 기준', `약 ${won(est.mid)} 전후`]]) });
    const shop = kind === 'bldg' && b && /근린생활|판매|업무|숙박|위락|소매|음식/.test(String(b.use) + String(b.useEtc || ''));
    const yRows = est && shop ? yieldRows(est, o && o.rents) : [];
    if (yRows.length) T.push({ cap: '월 임대료로 본 값(연 임대료 ÷ 수익률) — 보증금·공실·관리비·수선비는 뺀 단순 계산', head: ['월 임대료', '수익률 5%', '수익률 6%', '수익률 7%'], rows: yRows });
    /* 문장(실제 AI 가 없을 때 그대로, 있으면 AI 문장이 대신) */
    const nm = String(j.label || P.addr).replace(/^(전남광주통합특별시|[가-힣]+특별시|[가-힣]+광역시|[가-힣]+특별자치시|[가-힣]+특별자치도|[가-힣]+도)\s+/, '');
    const what = b ? `${b.use || '건물'}${floor ? ` 연면적 ${areaTxt(floor)}` : ''}${b.floors ? ` 지상 ${b.floors}층` : ''}${age != null ? `(사용승인 ${b.year}년, ${age}년 지남)` : ''}` : '건물 없는 땅';
    const p1 = hard ? `${J2(nm, '은', '는')} ${land ? `대지 ${areaTxt(land)}에 ` : ''}${what}이에요. ${hard}. 그래서 금액 추정과 임대료 표는 보여 드리지 않고, 공적 자료(건축물대장·공시지가·토지이용계획)만 정리했어요.`
      : est ? `${J2(nm, '은', '는')} 대지 ${areaTxt(land)}에 ${what}이에요. ${S.scope} ${S.w > 1 ? `최근 1년 거래가 모자라 2년 안 실제 거래 사례 ${S.rows.length}건` : `최근 1년 실거래 ${S.rows.length}건`}과 비교하면 ${S.w > 1 ? '사례로 계산한 참고 범위는' : '지금 시세는'} **약 ${won(est.mid)} 전후**(방법별 범위 ${eok(est.lo)}~${eok(est.hi)} 원)${S.w > 1 ? '예요. 2년 사이 값이 달라졌을 수 있어 실제 사례를 함께 보셔야 해요.' : '로 추정돼요.'}`
      : `${J2(nm, '은', '는')} ${land ? `대지 ${areaTxt(land)}에 ` : ''}${what}이에요. ${S.rows.length ? `${S.scope} 최근 ${S.w}년 ${KIND_T[tk]} 실거래 ${S.rows.length}건은 찾았지만 면적 자료가 모자라 금액 범위를 계산하지 못했어요.` : `${lostTx ? `실거래 자료 일부를 지금 받지 못해(거래가 없다는 뜻이 아니에요)` : `같은 지역 최근 2년 ${KIND_T[tk]} 실거래를 찾지 못해`} 금액 범위를 계산하지 못했어요.`}`;
    const big = est && shown.length && land > 0 ? (() => { const ls = S.rows.map(r => +r.land).filter(x => x > 0); const m = ls.length ? quant(ls, 0.5) : 0; return m && land >= m * 2 ? `비교 건물보다 대지가 ${nk1(land / m)}배 넓어서 대지 기준 값이 높게, 연면적 기준 값이 낮게 나올 수 있어요. ` : ''; })() : '';
    /* 땅값 + 건물값 방법이 다른 두 방법보다 크게 낮으면 이유 한 줄(동네 빈 땅 거래가 싸고, 건물값은 세금 기준 단가라 보수적) */
    const sp = est && est.M.find(m => m.k === 'split' && subj.kind !== 'land'), oth = est ? est.M.filter(m => m.k !== 'split') : [];
    const splitLow = sp && oth.length && (sp.lo + sp.hi) / 2 < 0.7 * Math.min.apply(null, oth.map(m => (m.lo + m.hi) / 2)) ? `땅값과 건물값을 나눠 더한 값이 낮은 건 이 동네 빈 대지 거래가 싸고 건물값을 세금 기준 단가로 보수적으로 잡아서예요 — 상가가 들어선 땅은 빈 땅보다 비싸게 거래되는 경우가 많아요. ` : '';
    const p2 = est ? `${est.M.map(m => `${m.t}: ${eok(roundMan(m.lo))}~${eok(roundMan(m.hi))} 원`).join(' · ')}. ${big}${splitLow}${age != null && age >= 30 ? `준공 ${age}년이 지나 리모델링·수선비가 값에 크게 작용해요. ` : ''}같은 동네라도 도로 접면·건물 상태·임대 현황에 따라 실제 거래가는 달라질 수 있어요.` : '';
    const ask = hard ? '' : shop ? '이 건물의 지금 월세와 보증금, 부속 필지까지 함께 파는지 알려 주시겠어요?' : kind === 'land' ? '이 땅의 지목·면적과 쓰실 용도(건축·농지·투자)를 알려 주시겠어요?' : '건물 상태(수리 여부)와 지금 임대 중인지 알려 주시겠어요?';
    const text = [p1, p2, ask].filter(Boolean).join('\n\n');
    const src = [{ t: '국토교통부 건축물대장(건축HUB)' }, { t: '국토교통부 실거래가 신고 자료' }].concat(j.price || j.feat ? [{ t: '국토교통부 개별공시지가·토지특성' }] : []).concat([{ t: '부동산 공시가격 알리미(공시지가 원문)', url: 'https://www.realtyprice.kr/' }]);
    const hy = { kind: 'ai', t: text, tradeTables: T, hard: hard || '', asOf: [`공적 자료 ${String(j.asOf || '').replace(/-/g, '.')} 조회`, last ? `실거래 ${dKo(first)}~${dKo(last)} 계약` : ''].filter(Boolean), src, parcel: 1 };
    /* 공식 열람 바로가기(대표 12/22 08:22 — 정부 사이트, 링크만·자동 수집 없음): 대화 기록에 남는 답 칸에는 필지 고유번호 없는 첫 화면 주소만.
       필지를 바로 여는 주소(PNU)는 필지 상세 화면(parcel/)이 그 자리에서만 만듦 — officialLinks(pnu) */
    hy.official = OFFICIAL.map(o => ({ t: o.t, href: o.home }));
    if (code && shown.length) hy.links = [{ t: `${S.scope.replace(/^같은 /, '')} ${KIND_T[tk]} 거래 더 보기`, href: `trades/?k=${tk}&g=${code}${emd ? `&d=${encodeURIComponent(emd)}` : ''}&from=${from}` }];
    hy.links = (hy.links || []).concat(hy.official); delete hy.official;   // 대화 답 칸 단추: 거래 더 보기 + 공식 열람(첫 화면)
    /* AI 근거 묶음(대표 12/21 21:35 'AI 분석·표현은 자유롭게, 사실과 숫자의 근거는 집예보가 통제' — engine #464):
       출처·대상·시점·단위·거래 구분·누락을 붙인 실제 값. 원지번·도로명 번호는 빼고(비식별) 읍면동·면적·금액만. 같은 지번 과거 거래는 공개 자료가 지번을 가려 구분 못 함을 밝힘 */
    const region = String(nm).replace(/\s*(산\s*)?\d.*$/, '');
    const pr = (j.price || []).slice(-5);
    const luAll = (landS ? landS.rows : []).map(r => perPy(r.amt, r.area)).filter(Boolean);
    const miss = [].concat(lostTx ? ['주변 실거래 일부(자료를 지금 받지 못함 — 거래가 없다는 뜻이 아님)'] : [], pr.length ? [] : ['개별공시지가(공적 창구 응답 없음)'], f.jimok ? [] : ['지목·도로 접면·토지 모양(토지특성 응답 없음)'], ['같은 지번의 과거 거래(공개 실거래는 지번 일부를 가려 이 필지 거래인지 구분 못 함)'], shop ? ['실제 월세·보증금·공실(사용자에게 물어야 함)'] : [], ['상권·유동 인구·개발 계획(이 답에는 조회하지 않음)']);
    const bundle = {
      종류: '근거 묶음 — 이 질문의 대상 물건 자료(집예보 조회). 이 값과 이 값으로 한 계산만 숫자로 쓰고, 금액은 여기 적힌 글자 그대로(예: 3억 6,000만 원) 옮기기',
      대상: { 지역: region + '(번지 가림)', 물건: KIND_T[kind] || kind, 대지_m2: land ? Math.round(land * 10) / 10 : null, 대지_출처: landNote || '건축물대장', 지목: f.jimok || null, 용도지역: zone || null,
        건물: b ? { 주용도: b.use, 구조: b.struct, 지상층: b.floors || null, 연면적_m2: floor || null, 사용승인: b.day || b.year || null, 경과_년: age, 주차_대: bx.park || null, 층별: (bx.floors || []).slice(0, 4).map(x => `${x[1]}층 ${x[2]} ${x[3]}㎡`) } : null,
        출처: '국토교통부 건축물대장(건축HUB)·토지특성', 조회일: j.asOf || '' },
      공시지가: pr.length ? { 단위: '원/㎡', 값: pr.map(x => `${x[0]}년 ${x[1]}`), 출처: '국토교통부 개별공시지가(국가공간정보센터)', 주의: '세금 기준값 — 시세 아님' } : null,
      인근_유사_거래: { 범위: `${S.scope}, 최근 ${S.w}년(${dKo(first)}~${dKo(last)} 계약), ${S.rows.length}건`, 구분: '인근 다른 물건의 실거래(이 필지 거래 아님)', 단위: '금액 만원·면적 ㎡·3.3㎡당 만원', 출처: '국토교통부 실거래가 신고 자료(지분 거래 제외, 직거래 포함·표시)',
        가장_최근: shown.map(r => ({ 계약일: dKo(r.date), 구분: r.direct === 1 ? '직거래' : '중개', 용도: r.sub || '', 용도지역: r.zone || '', 대지: r.land || (kind === 'land' ? r.area : null), 연면적: kind === 'land' ? null : r.area, 금액: r.amt, 대지_3_3당: Math.round(perPy(r.amt, r.land || (kind === 'land' ? r.area : null)) || 0) || null, 연면적_3_3당: kind === 'land' ? null : Math.round(perPy(r.amt, r.area) || 0) || null })),
        중간값_대지_3_3당: S.w !== 1 ? '최근 1년 거래가 모자라 중간값 없음(2년 안 사례만)' : (() => { const v = S.rows.map(r => perPy(r.amt, r.land || (kind === 'land' ? r.area : null))).filter(Boolean); return v.length ? Math.round(quant(v, 0.5)) : null; })() },
      같은_동네_대지_거래: luAll.length ? { 범위: `${landS.scope} 지목 대, 최근 ${landS.w}년 ${luAll.length}건`, '3_3당_만원_25_50_75퍼센트': [quant(luAll, 0.25), quant(luAll, 0.5), quant(luAll, 0.75)].map(x => Math.round(x)) } : null,
      집예보_추정: est ? { 성격: S.w > 1 ? '최근 1년 거래가 모자라 2년 안 실제 사례로 계산한 참고 범위(시세 중간값 아님, 미래 예측 아님)' : '최근 1년 비교 거래로 계산한 현재 추정(미래 예측 아님)', 방법: est.M.map(m => `${m.t}: ${m.calc} → ${won(roundMan(m.lo))}~${won(roundMan(m.hi))}`), 종합: `약 ${won(est.mid)} 전후`, 건물값_근거: est.M.some(m => m.k === 'split') ? '행정안전부 건물 시가표준액 산정 기준(신축가격기준액 × 구조·용도 × 잔가율) — 보수적' : null } : '면적 자료가 모자라 추정 못 함',
      수익률_역산: yRows.length ? '월 임대료 × 12 ÷ 수익률(5·6·7%) — 사용자가 말한 임대료로만, 표에 있음, 보증금·공실·비용 제외' : null,
      추정_안_함: hard || null,
      누락_한계: miss,
      답_방식: '화면에 같은 표가 이미 보임. 표를 되풀이하지 말고 일반 상담처럼 비교·해석(대지 크기·경과 연수·용도 차이)·판단(어느 방법이 더 맞는지)·위험·한계를 충분히 쓰고, 마지막에 정확도를 높일 질문 1개. 인근 거래를 이 필지 거래처럼 말하지 않기. 미래 가격 예측 금지'
    };
    /* 이 건물 확정 실거래·위치 확인 거래(개별 부동산 조회 prop-core 와 같은 자료 — 대표 12/26 05:20·06:17 '입력형·지도·AI 가 같은 데이터'):
       지번 공개 종류는 같은 동·리·지번 거래만, 지번 가림 거래는 공적 자료로 위치가 확인된 것(txloc)만. AI 근거에는 지번 없이 숫자·날짜만 */
    if (!o.noProp && E && E.loadNR && /^\d{19}$/.test(String(j.pnu || ''))) { try {
      const PCm = await propCore(); const pp = PCm && PCm.pnuParts(j.pnu);
      if (pp) { const ex = await PCm.exactTrades(E, pp.sgg, j.emd || '', j.ri || '', pp.jibun).catch(() => null), cf = await PCm.confirmedTrades(E, pp.sgg, j.pnu).catch(() => []);
        const L = ((ex && ex.rows) || []).concat(cf).sort((x, y) => String(y.date).localeCompare(String(x.date)));
        if (L.length) bundle.이_건물_실거래 = { 설명: '이 필지(같은 지번) 건물의 실거래 — 거래 금액은 국토교통부 신고 실거래. 위치 구분: exact 지번 공개 거래 · confirmed 공적 자료로 위치 확인', 건수: L.length,
          최근: L.slice(0, 10).map(r => ({ 구분: r.deal, 계약일: dKo(r.date), 종류: r.kind, 위치: r.loc, 금액_만원: r.amt || null, 보증금_만원: r.dep || null, 월세_만원: r.rent || null, 전용_m2: r.area || null, 층: r.floor || null })) }; }
    } catch (e) {} }
    const pre = { tool: 'parcel_info', args: { addr: `${region} (번지 가림)` }, bundle: 1, r: { ok: true, value: bundle } };
    const st = { goal: 'parcel', at: Date.now(), kind, emd, land: Math.round(land), floor: Math.round(floor), mid: est ? est.mid : null, lo: est ? est.lo : null, hi: est ? est.hi : null, shop: !!shop };
    return { msgs: [{ who: 'bot', hy }], pre, st, j, kind, est, pnu: /^\d{19}$/.test(String(j.pnu || '')) ? j.pnu : '' };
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

  const API = { hardEst, zoneTidy, HARD_AREA, officialLinks, OFFICIAL, parse, want, lookup, vwKey, vwLandDirect, vwBoundDirect, vwTidy, nedRows, kindOf, scope, estimate, yieldRows, build, follow, won, eok, roundMan, areaTxt };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_APARCEL = API;
})(typeof window !== 'undefined' ? window : globalThis);
