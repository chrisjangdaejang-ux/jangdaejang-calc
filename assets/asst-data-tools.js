/* 집예보 AI 비서 '모든 자료 연결'(대표 2026-12-15 11:01 '집예보가 가지고 있는 모든 자료를 AI가 사용할 수 있게 해' · 11:13 '묻지 않은 것도 먼저 알려 주게')
   그동안 화면에만 쓰이고 AI 도구가 읽지 못하던 공개 자료(jangdaejang-data data/)를 도구 결과로 바꿔요. 새 계산식·새 숫자 없음 — 화면이 쓰는 함수·문구를 그대로 씀.
     future_value  : 단지 근거(sNN.json 단지 fx → mine-core reasonItems — 내 집 시세 화면 '미래가치 점수와 근거' 칸과 같은 문장)
                     + 이 단지에 해당하는 집값 요인의 과거 성적(factors.json → factors-core line — 화면 '집값 요인' 카드와 같은 문장)
                     + 예측 적중 기록(trackrecord.json → trackrec-core head/judge — /track/ 화면과 같은 문장)
                     단지별 미래가치 점수는 단지 자료에 fv 가 있을 때만(지금은 공개 전 — 미래예측 준비 현황 assets/fc-soon.js '검증을 통과한 것만 공개')
     planExtra     : future_plans 결과에 덧붙임 — 철도 단계별 과거 가격 변화(rail.json summary, 화면 buy/report 와 같은 최소 사례 수 10)
                     + 단지 주변 개발사업(devproj.json — assets/devproj-view.js forUnit·caseOf·factCase 와 같은 규칙)
     supply_info   : 입주 예정(rent/index.json sgg.sup — 청약홈) · 신축 현장(newbuild.json — 건축HUB 인허가) · LH 공고(lh/notices.json)
                     · 단지 주변 대규모 공급지구(sNN.json sl + supply.json zones) · 공급 단계별 과거 가격 변화(supply.json summary, 사례 10 이상만)
     redev_value   : 재건축·재개발 투자 가치 어림(구역 자료 + 단지 실거래 + 취득세 — 분담금은 사업 구조 어림 '추정', 시험 node tools/asst-redev-value-test.js)
     danji_facility: 단지 시설(fac/sNN.json — K-apt: 주차·세대당 주차·CCTV·승강기·전기차 충전기·주민 시설 — assets/fac-view.js 와 같은 자료)
   E(자료 창구 — 내 비서 화면 HYE): loadAux(p) 공개 파일(허용 목록) · loadSido(sid) 단지 파일 units · loadNR('rent','index') · ix/ixP index.json · G(지역 이름) · future.xyOf(단지 좌표) · today
   돌려주는 모양: { ok, value{…, links}, basis[], asOf, assume[], src[{t,url}], links[] } · 자료 없음은 { ok:false, why:'nodata', value:{note} } — 숫자를 지어내지 않음.
   브라우저 window.JDJ_ADATA, node require 둘 다. 시험: node tools/ai-data-tools-test.js */
(function (root) {
  'use strict';
  /* 미래가치 공개(2차 출시) 여부 — 브라우저는 assets/config.js JDJ_FV_ON(FUTURE_ENABLED·미리 보기), node 시험은 JDJ_SITE 를 줬을 때만 그 값(없으면 켠 것으로 셈) — 대표 12/20 08:02 '1차 출시는 미래가치 노출 없음' */
  const fvOn = () => { try { if (typeof root.JDJ_FV_ON === 'function') return !!root.JDJ_FV_ON(); const S = root.JDJ_SITE; return S ? S.FUTURE_ENABLED === true : true; } catch (e) { return true; } };
  const req = p => { try { return typeof require === 'function' ? require(p) : null; } catch (e) { return null; } };
  const MC = () => root.JDJ_MINE || req('./mine-core.js');
  const PLW = () => root.JDJ_PLAIN || (req('./plain-words.js') || null) || root.JDJ_PLAIN;
  const FXC = () => root.JDJ_FX || req('./factors-core.js');
  const TRC = () => root.JDJ_TREC || req('./trackrec-core.js');
  const n0 = v => Math.round(+v || 0).toLocaleString('ko-KR');
  const r1 = v => (Math.round(Math.abs(+v) * 10) / 10).toFixed(1).replace(/\.0$/, '');
  const sg = v => (v > 0 ? '+' : v < 0 ? '−' : '') + r1(v);
  const ymKo = ym => { const s = String(ym || '').replace(/[^0-9]/g, ''); return s.length >= 6 ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월` : s.length === 4 ? `${s}년` : ''; };
  const ymdKo = v => { const s = String(v || '').replace(/[^0-9]/g, ''); return s.length >= 8 ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}` : ymKo(s); };   // 화면 공통 날짜 모양 YYYY.MM.DD(0 붙임 — 공용 dot8 과 같게, 대표 12/26 '2026.11.2 → 2026.11.02')
  const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n || 200);
  /* 화면 문구 그대로(바꿀 때는 원본 화면과 함께) */
  const SAY = {
    fcsoon: '단지별 미래가치 예측은 아직 공개 전이에요 — 과거 자료로 검증을 통과한 것만 공개해요(미래예측 준비 현황: 집값 요인 다시 검증 중).',   // assets/fc-soon.js
    score: '미래가치 점수는 과거 여러 때에 그때까지의 자료만으로 예측한 뒤 실제 시세와 맞춰 본 방법으로 매긴 점수예요. 같은 지역 평균 대비 순위라, 시장 전체가 내리면 점수가 높은 단지도 내릴 수 있어요.',   // mine/index.html 미래가치 칸
    factors: '과거 여러 시기의 평균이에요. 이 단지가 꼭 그렇게 된다는 뜻은 아니고, 요인끼리 함께 있을 때 효과가 더해지는지는 따로 확인되지 않았어요.',   // assets/factors-core.js cardsHtml
    track: '매달 그때까지 나온 자료로만 점수를 다시 매겨 본 결과예요. 당시 실제로 발표한 예측이 아니며, 틀린 것까지 그대로 보여 드려요.',   // assets/fc-soon.js 적중 기록
    past: '과거 사례 평균이에요 — 이번에도 그렇게 된다는 뜻은 아니에요.',
    fac: '관리사무소가 등록한 정보예요. 실제와 다를 수 있어요.',   // assets/fac-view.js NOTE
    newbuild: '건축 허가·착공·사용승인 기록으로 찾은 신축 현장이에요. 분양 여부·분양가는 이 자료로 알 수 없어요.'
  };
  const MIN_CASES = 10;   // 과거 평균을 말하는 최소 사례 수(buy/report 와 같은 기준)

  async function aux(E, p) { try { return E && E.loadAux ? await E.loadAux(p) : null; } catch (e) { return null; } }
  async function ixOf(E) { try { return E ? (E.ix || (E.ixP ? await E.ixP() : null)) : null; } catch (e) { return null; } }
  function sidOf(IX, code, d) {
    if (d && /^s\d\d$/.test(String(d.sd || ''))) return d.sd;
    const g = IX && IX.sgg && IX.sgg[code]; if (!g) return '';
    const s = (IX.sido || []).find(x => x.name === g.sido); return s ? s.id : '';
  }
  const sggNm = (IX, code) => ((IX && IX.sgg && IX.sgg[code]) || {}).name || '';
  /** 지역 이름·코드 → { code, sido(이름), name } (afford·trade_volume 과 같은 G.extract) */
  function regionOf(a, E, IX) {
    if (a.danji && /^\d{5}$/.test(String(a.danji.code || ''))) return { code: a.danji.code, name: sggNm(IX, a.danji.code), sido: ((IX && IX.sgg && IX.sgg[a.danji.code]) || {}).sido || '' };
    if (a.code) return { code: a.code, name: sggNm(IX, a.code), sido: ((IX && IX.sgg && IX.sgg[a.code]) || {}).sido || '' };
    if (!a.region) return null;
    const G = E && E.G, ex = G && G.extract ? G.extract(a.region, { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] }) : null;
    if (ex && ex.region && /^\d{5}$/.test(ex.region.code || '')) return { code: ex.region.code, name: ex.region.name || sggNm(IX, ex.region.code), sido: ((IX && IX.sgg && IX.sgg[ex.region.code]) || {}).sido || '' };
    /* index.json 으로 한 번 더: 구 이름 그대로 · 시·도 이름 */
    const t = String(a.region).replace(/\s/g, '');
    if (IX && IX.sgg) {
      const nm = c => String(IX.sgg[c].name || '').replace(/\s/g, '');
      /* 시 안의 구('수원시장안구' → '장안구')만 꼬리 이름으로 — 예전 split(/(?=[가-힣]+구$)/)은 '해운대구'를 '해·운·대구'로 잘라 '대구'를 해운대구로 읽었음(12/25 발견: supply_info '대구' → 해운대구) */
      const tailOf = n => { const m = /^[가-힣]+?시([가-힣]{1,5}구)$/.exec(n); return m ? m[1] : ''; };
      let hit = Object.keys(IX.sgg).filter(c => { const n = nm(c); return n && (t.indexOf(n) >= 0 || tailOf(n) === t); });
      /* '강남구' 안에 '남구'(부산·대구·울산)도 들어 있어 여럿이 잡힘 → 이름이 글 끝과 똑같은 것을 먼저, 같은 이름 구가 여러 시·도면 글의 시·도, 없으면 서울(12/16 실제 AI 시험) */
      if (hit.length > 1) { const ex = hit.filter(c => t === nm(c) || t.slice(-nm(c).length) === nm(c) && !hit.some(d => d !== c && nm(d).length > nm(c).length && t.indexOf(nm(d)) >= 0)); if (ex.length) hit = ex; }
      if (hit.length > 1) { const sd0 = (IX.sido || []).find(s => s.short && t.indexOf(s.short) >= 0); const by = sd0 ? hit.filter(c => IX.sgg[c].sido === sd0.name) : hit.filter(c => /^서울/.test(IX.sgg[c].sido || '')); if (by.length === 1) hit = by; }
      if (hit.length === 1) return { code: hit[0], name: IX.sgg[hit[0]].name, sido: IX.sgg[hit[0]].sido };
    }
    /* 동·읍·면 이름(12/24 v2 매트릭스 '대전 둔산동 상가 공실률'이 need region — 화면 규칙이 미리 풀던 것을 도구가 직접): 법정동 사전(bjd.json, 시세 도구와 같은 regionFind) */
    if (/[가-힣0-9](동|\d가|읍|면|리)(?=$|\s|에서|에|의|쪽)/.test(String(a.region))) {
      const B = root.JDJ_BJD || (typeof require === 'function' ? (() => { try { return require('./bjd.json'); } catch (e) { return null; } })() : null), MK = root.JDJ_AMKT || (typeof require === 'function' ? (() => { try { return require('./asst-market.js'); } catch (e) { return null; } })() : null);
      const R = B && MK && MK.regionFind ? MK.regionFind(String(a.region), B) : null;
      if (R && R.codes && R.codes.length === 1 && R.dong) return { code: R.codes[0], name: sggNm(IX, R.codes[0]) || R.name, sido: ((IX && IX.sgg && IX.sgg[R.codes[0]]) || {}).sido || '', dong: R.dong };
    }
    const sd = IX && (IX.sido || []).find(s => t.indexOf(String(s.short || '').replace(/\s/g, '')) >= 0 || t.indexOf(String(s.name || '').replace(/\s/g, '')) >= 0);
    if (!sd && /^(전국|전체|대한민국|한국|모든\s*지역)$/.test(t)) return { code: '', name: '전국', sido: '' };   // 'LH 공고 지금 뭐 나와 있어요' → region 전국(12/16 질문 종류 점검 ask_user)
    return sd ? { code: '', name: sd.name, sido: sd.name } : null;
  }
  /** 지역 이름 → 그 안 시·군·구 코드 목록 { name, sido, codes[], sd:시·도 단위인지 } — 구 하나(강남구)·구가 있는 시(수원시 → 4개 구)·시·도(서울 → 25개 구).
      future_plans·supply_info 의 지역 목록(12/16 실제 AI 시험 '강남구 주변 개발 호재'·'서울 신축 아파트 짓는 곳 어디 많아?')에 씀 */
  function regionCodes(a, E, IX) {
    const R = regionOf(a, E, IX), said = String(a.region || '').replace(/\s/g, '');
    const cityOf = () => {   // '수원시'·'경기 성남시'처럼 구가 여럿인 시 → 그 안 구 모두
      const m = /([가-힣]{1,4}시)/.exec(said.replace(/^(서울|부산|대구|인천|광주|대전|울산|세종)(특별시|광역시|특별자치시)?/, ''));
      if (!m || !IX || !IX.sgg) return null;
      const cs = Object.keys(IX.sgg).filter(c => String(IX.sgg[c].name || '').replace(/\s/g, '').indexOf(m[1]) === 0);
      return cs.length ? { code: cs.length === 1 ? cs[0] : '', name: cs.length === 1 ? IX.sgg[cs[0]].name : m[1], sido: IX.sgg[cs[0]].sido, codes: cs, sd: false } : null;
    };
    if (!R) return cityOf();
    if (R.code) { const c = !/구$/.test(said) ? cityOf() : null; return c && c.codes.length > 1 ? c : Object.assign({ codes: [R.code], sd: false }, R); }
    if (R.name === '전국' || !IX || !IX.sgg) return Object.assign({ codes: [], sd: true }, R);
    return cityOf() || { code: '', name: R.name, sido: R.sido, codes: Object.keys(IX.sgg).filter(c => IX.sgg[c].sido === R.sido), sd: true };
  }
  /** 단지 파일 units → 이 단지·평형 행(말한 전용㎡에 가장 가까운 평형, 없으면 거래 많은 평형) */
  function unitOf(units, d, area) {
    const rows = (units || []).filter(u => u && u[0] === d.code && u[1] === d.dong && u[2] === d.apt && (!d.jibun || u[8] == null || String(u[8]) === String(d.jibun)));
    if (!rows.length) return null;
    if (area > 0) return rows.slice().sort((x, y) => Math.abs((+x[4] || 0) - area) - Math.abs((+y[4] || 0) - area))[0];
    return rows.slice().sort((x, y) => (+y[5] || 0) - (+x[5] || 0))[0];
  }
  const fxOf = u => { if (!u || !u[9] || typeof u[9] !== 'object') return null; const M = MC(); try { return M && M.cleanFx ? M.cleanFx(Object.assign({}, u[9])) || u[9] : u[9]; } catch (e) { return u[9]; } };
  const danjiLink = d => { const TL = root.JDJ_ATOOLS || req('./assistant-tools.js'); return TL && TL.danjiHref ? TL.danjiHref(d) : ''; };

  /** 화면 문장 중 '점수에 넣지 않은·뚜렷하지 않은 과거 사례 숫자' 문장은 빼요(검증 보류·약한 효과를 AI 가 근거처럼 말하지 않게 — 사실 문장은 그대로) */
  const trimWeak = t => String(t || '').split(/(?<=[.])\s+/).filter(x => !(/과거/.test(x) && /%p/.test(x) && /(뚜렷하지|넣지 않았|참고 정보)/.test(x)) && !/^점수에는 아직 넣지 않았어요/.test(x)).join(' ').replace(/\s*·\s*참고 정보\.?$/, '').trim();
  /* ---------- ① 미래가치 근거(future_value) ---------- */
  async function futureValue(a, E) {
    const d = a.danji;
    /* 1차 출시(미래가치 꺼짐): 점수·적중 기록 없이 '2차 출시 때 열려요' + 지금 시세 안내로 돌림 */
    if (!fvOn()) {
      const say = '단지별 미래가치(앞날 점수)는 2차 출시 때 열려요. 지금은 실거래 시세·최근 거래·3.3㎡당 가격으로 안내해 드려요.';
      return { ok: true, value: { danji: d && d.apt, forecast: { fv: null, say }, next: 'recent_trades', links: [{ t: `${(d && d.apt) || '단지'} 시세·실거래`, href: d ? danjiLink(d) : '' }, { t: '지도에서 보기', href: 'map/' }].filter(l => l.href),
        head: `${(d && d.apt) || '이 단지'} — 미래가치는 2차 출시 때 열려요` },
        basis: [say], assume: ['미래가치 점수·예측 적중 기록은 2차 출시 전이라 말하지 않음 — 지금 시세(recent_trades)로 이어서 안내'], src: [{ t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }] };
    }
    const IX = await ixOf(E);
    if (!IX || !E.loadSido) return { ok: false, why: 'nodata' };
    const sid = sidOf(IX, d.code, d); if (!sid) return { ok: false, why: 'nodata', value: { danji: d.apt, note: '이 단지의 시·도를 찾지 못했어요' } };
    let units = null; try { units = await E.loadSido(sid); } catch (e) { units = null; }
    const u = unitOf(units, d, a.area);
    const [F, T, EV, SP] = await Promise.all([aux(E, 'factors'), aux(E, 'trackrecord'), aux(E, 'evidence'), aux(E, 'supply')]);
    const sdo = (IX.sido || []).find(s => s.id === sid) || {}, sgg = sggNm(IX, d.code), short = sdo.short || '';
    const f = fxOf(u);
    const links = [{ t: `${d.apt} 시세·근거 자세히`, href: danjiLink(d) }, { t: '예측 적중 기록', href: 'track/' }, { t: '집값 요인 성적표', href: 'factors/' }].filter(l => l.href);
    /* 적중 기록(같은 시·도가 있으면 그 범위, 없으면 전국) — /track/ 화면과 같은 문장 */
    const TR = TRC(), track = [];
    if (T && TR) {
      const sc = T.assets && T.assets.apt && T.assets.apt.scopes && T.assets.apt.scopes[short] ? short : '전국';
      for (const h of [24, 12]) {
        const x = TR.pick(T, 'apt', sc, h); if (!x) continue;
        const hd = TR.head(T, 'apt', sc, h), j = TR.judge(x) || [];
        track.push({ scope: sc, h: TR.HL[h], title: hd.title, sub: hd.sub, top: x.b.top.hit, bot: x.b.bot.hit, gap: x.gap, months: x.months, win: x.win,
          note: j.indexOf('rev') >= 0 ? `반대로 나왔어요 — 같은 구 평균과 견줘 상위 20%가 하위 20%보다 ${r1(x.gap)}%p 뒤졌어요` : j.indexOf('weak') >= 0 ? `차이가 작아요 — 상위 20%와 하위 20% 차이 ${sg(x.gap)}%p(${x.months}개월 중 ${x.win}개월 앞섬)` : '' });
      }
    }
    if (!f) {
      if (!u) return { ok: false, why: 'nodata', value: { danji: d.apt, note: `${d.apt}은(는) 집예보 단지 근거 자료(${sdo.name || '시·도'} 단지 파일)에 없어요 — 거래가 적거나 이름이 다를 수 있어요`, forecast: SAY.fcsoon, track, links }, basis: track.map(x => `${x.scope} ${x.h}: ${x.title}`), asOf: T ? `적중 기록 ${T.built || ''}` : '', src: [{ t: '집예보 예측 적중 기록', url: 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/track/' }], links };
      return { ok: false, why: 'nodata', value: { danji: d.apt, band: u[3], note: `${d.apt} ${u[3]}은(는) 거래가 적어 단지 근거 자료가 아직 없어요(최근 3년 ${u[5] || 0}건)`, forecast: SAY.fcsoon, track, links }, asOf: IX.dataTo ? `실거래 ${ymKo(IX.dataTo)}까지` : '', links };
    }
    /* 단지 근거 문장(내 집 시세 화면과 같은 함수) */
    const M = MC(), PL = PLW();
    let reasons = [];
    try { reasons = M && M.reasonItems ? M.reasonItems(f, { apt: d.apt, dong: d.dong, sgg, sido: sdo.name || '', sidoShort: short, nfv: sdo.nfv, nfvg: ((IX.sgg || {})[d.code] || {}).nfvg, gname: c => sggNm(IX, c) || sgg, schNA: true, PL, G: null, sid, ev: EV, sp: SP, IX, code: d.code })
      .map(x => ({ t: clip(trimWeak(x.t), 260), caution: x.c === 'c' })) : []; } catch (e) { reasons = []; }
    /* 이 단지에 해당하는 집값 요인과 과거 성적 */
    const FX = FXC(), factors = [];
    if (F && FX && Array.isArray(f.fx)) {
      for (const id of f.fx) {
        const fc = FX.byId ? FX.byId(F, id) : (F.factors || []).find(x => x.id === id); if (!fc) continue;
        const ls = ['1', '2', '3'].map(h => FX.line(fc, h)).filter(Boolean);
        const dir = ls.some(x => x.v === 'up') ? 'up' : ls.some(x => x.v === 'down') ? 'down' : ls.length ? 'none' : 'hold';
        factors.push({ id, name: fc.name, dir, lines: ls.map(x => `${x.verdict} — ${x.text}`), hold: !ls.length && fc.hold ? `검증 보류: ${clip(fc.hold, 160)}` : '' });
      }
    }
    const published = f.fv != null;
    const value = { danji: d.apt, band: u[3], area: u[4], gu: sgg, sido: sdo.name || '', forecast: published ? { fv: f.fv, say: SAY.score } : { fv: null, say: SAY.fcsoon },
      reasons: reasons.slice(0, 8), factors: factors.slice(0, 6), track, links,
      head: `${d.apt} ${u[3]} — 단지 근거 ${reasons.length}가지${factors.length ? ` · 해당 집값 요인 ${factors.length}가지` : ''}` };
    const basis = [published ? `미래가치 ${f.fv}점(공개 점수)` : '단지별 미래가치 예측: 공개 전(검증 중)'].concat(reasons.slice(0, 4).map(x => x.t), factors.slice(0, 2).map(x => `${x.name}: ${x.lines[0] || x.hold || '과거 성적 없음'}`), track.slice(0, 1).map(x => `${x.scope} ${x.h} 적중 기록: ${x.title}`));
    return { ok: true, value, basis, asOf: [IX.dataTo ? `단지 자료 ${ymKo(IX.dataTo)} 실거래까지` : '', F && F.asof ? `집값 요인 ${ymKo(F.asof)} 자료까지` : '', T && T.built ? `적중 기록 ${T.built}` : ''].filter(Boolean).join(' · '),
      assume: [SAY.factors, track.length ? SAY.track : '', published ? SAY.score : ''].filter(Boolean),
      src: [{ t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }, { t: '집예보 예측 적중 기록·집값 요인 성적표', url: 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/track/' }], links };
  }

  /* ---------- ② future_plans 덧붙임: 철도 단계별 과거 가격 변화 + 주변 개발사업 ---------- */
  const DSTG = { '구상': '구상 발표', '발표': '계획 발표', '계획 결정': '계획 결정', '착공': '착공', '준공': '준공' };
  const DNEXT = { '착공': '착공', '계획 결정': '결정', '준공': '착공', '기반시설 준공': '착공', '입주': '착공', '첫 팹 가동': '착공' };
  const DGRP = { '발표': '발표', '구상': '발표', '계획 결정': '결정', '착공': '착공' };
  /* assets/devproj-view.js caseOf·factCase 와 같은 규칙(화면 파일은 node 로 못 읽어 옮겨 둠 — 바꿀 때 함께) */
  function devCase(p, band) {
    const c = p.cases || {}, nx = (p.plan || [])[0], want = [];
    if (nx && DNEXT[nx.s]) want.push(DNEXT[nx.s]);
    const st = p.stages || []; for (let i = st.length - 1; i >= 0; i--) if (DGRP[st[i].s]) want.push(DGRP[st[i].s]);
    want.push('착공', '결정', '발표');
    for (const w of want) if (c[w + '|' + band]) return c[w + '|' + band];
    return null;
  }
  function devFact(t) {
    t = String(t || '');
    t = t.replace(/\(사례 1건뿐이라 일반적인 영향인지는 통계로 확인하지 못했어요\)\./, '. 사례가 1건뿐이라 점수에는 넣지 않았어요.');
    t = t.replace(/\(사례 (\d+)건 모두 (더|덜) 오름\)\. 다만 사례가 적거나 일부는 통계로 뚜렷하지 않아 일반적인 영향으로 단정하기는 어려워요\./, (_, n, w) => `(사례 ${n}건 모두 ${w} 오름). ` + (+n < 10 ? `사례가 ${n}건뿐이라 점수에는 넣지 않았어요.` : '사례 사이 차이가 커서 점수에는 넣지 않았어요.'));
    return t.replace('사례마다 방향이 달라 통계로 뚜렷한 영향이라고 보기는 어려워요.', '사례마다 방향이 달라 점수에는 넣지 않았어요.');
  }
  function devOne(p, rec, gu) {
    const last = (p.stages || []).slice(-1)[0], nx = (p.plan || [])[0], s0 = (p.src || [])[last && last.src != null ? last.src : 0] || null;
    const o = { name: p.short || p.name, scale: clip(p.scale, 140), now: last ? `${ymKo(String(last.d).replace(/-/g, '').slice(0, 6))} ${DSTG[last.s] || last.s}` : '', next: nx ? (nx.say || `${nx.d} ${nx.s}`) : '공식 다음 일정 확인 안 됨', delay: p.delay ? clip(typeof p.delay === 'string' ? p.delay : JSON.stringify(p.delay), 120) : '' };
    if (rec) {
      o.km = (Math.round(rec[1] / 100) / 10).toFixed(1);
      if (rec.length > 5 && rec[4] != null && rec[5] != null) { const dd = Math.round((rec[4] - rec[5]) * 10) / 10; o.since = `${ymKo(rec[3])} 첫 발표 뒤 이 단지 ${sg(rec[4])}% · ${gu || '같은 구'} 단지 중간값 ${sg(rec[5])}% → ${r1(dd)}%p ${dd >= 0 ? '더' : '덜'} 올랐어요(실거래)`; }
      const cs = devCase(p, rec[2]); if (cs && cs.t) o.past = clip(devFact(cs.t), 300);
    }
    if (s0) o.src = { t: clip(s0[0] || s0.t || '', 80), url: s0[1] || s0.url || '' };
    return o;
  }
  /** 요인 성적표에서 ids 중 하나라도 '검증 보류'면 그 이유(없으면 '') — 보류 중인 효과는 숫자로 말하지 않음 */
  function heldOf(F, ids) {
    if (!F || !F.factors) return '';
    const h = F.factors.find(f => ids.indexOf(f.id) >= 0 && f.h && ['1', '2', '3'].every(k => !f.h[k] || f.h[k].v === 'hold') && f.hold);
    return h ? clip(h.hold.replace(/\s*\((#|C-)[^)]*\)\s*$/, ''), 160) : '';
  }
  const TOKX = /^(복합개발|복합|개발|사업|역세권|센터|공간)$/;
  const toks = t => String(t || '').replace(/\(.*?\)/g, ' ').split(/[^0-9A-Za-z가-힣]+/).filter(w => w.length >= 3 && !TOKX.test(w));
  const tokSame = (a, b) => { const A = toks(a); return toks(b).some(w => A.indexOf(w) >= 0); };
  async function planExtra(a, E, opt) {
    opt = opt || {}; const out = { history: [], historyNote: '', projects: [], basis: [], src: [], asOf: '' };
    const [RL, DP, F] = await Promise.all([opt.rail === false ? null : aux(E, 'rail'), aux(E, 'devproj'), opt.rail === false ? null : aux(E, 'factors')]);
    /* 집값 요인 성적표에서 철도 요인이 '검증 보류'면 숫자 대신 보류 이유(미래 계획 주의사항 '아직 숫자로 말씀드리지 않아요'와 같은 원칙) */
    const held = heldOf(F, ['rp', 'rs', 'ro', 'ro2']);
    if (opt.rail !== false && held) { out.historyNote = `철도 소식이 가격에 준 영향은 검증 보류 중이라 숫자로 말하지 않아요 — ${held}`; out.basis.push(out.historyNote); }
    else if (RL && RL.summary && opt.rail !== false) {
      const ord = ['plan', 'start', 'delay', 'open'];
      ord.forEach(k => { const s = RL.summary[k]; if (!s || !(s.n18 >= MIN_CASES) || s.after18 == null) return;
        out.history.push({ stage: s.label, cases: s.n18, after18: s.after18, say: `과거 수도권 신설역 ${s.n18}곳: ${s.label} 뒤 1년 반 동안 역 주변 단지가 같은 구 평균보다 평균 ${sg(s.after18)}%p` }); });
      if (out.history.length) out.basis.push('철도 단계별 과거 가격 변화(집예보 실거래 분석 — 사례 10곳 이상만): ' + out.history.map(h => `${h.stage} ${sg(h.after18)}%p(${h.cases}곳)`).join(' · '));
    }
    if (DP && DP.projects) {
      const byId = {}; DP.projects.forEach(p => { byId[p.id] = p; });
      const IX = await ixOf(E), gu = a.danji ? sggNm(IX, a.danji.code) : '';
      let recs = [];
      if (a.danji && a.danji.jibun != null && DP.units) recs = (DP.units[[a.danji.code, a.danji.dong, a.danji.jibun].join('|')] || []).filter(r => byId[r[0]]).sort((x, y) => x[1] - y[1]).slice(0, 3).map(r => devOne(byId[r[0]], r, gu));
      if (!recs.length && a.place) { const t = String(a.place).replace(/\s/g, ''); recs = DP.projects.filter(p => [p.name, p.short, p.id].some(n => n && (String(n).replace(/\s/g, '').indexOf(t) >= 0 || t.indexOf(String(n).replace(/\s|\(.*\)/g, '').slice(0, 4)) >= 0 && t.length >= 2))).filter(p => !(opt.planNames || []).some(n => tokSame(n, p.short || p.name))).slice(0, 2).map(p => devOne(p, null, '')); }
      out.projects = recs;
      recs.forEach(o => { out.basis.push(`주변 개발사업 ${o.name}${o.km ? ` 약 ${o.km}km` : ''}: 지금 ${o.now || '확인 안 됨'} · 다음 ${o.next}`); if (o.src && o.src.url && !out.src.some(s => s.url === o.src.url)) out.src.push(o.src); });
      if (recs.length) out.asOf = `개발사업 기준일 ${DP.checked || DP.asof || ''}(공식 원문을 마지막으로 확인한 날)`;
    }
    return out;
  }

  /* ---------- ②-2 지역(구·시·시·도) 단위 미래 계획 목록(future_plans region) ----------
     12/16 실제 AI 시험 '강남구 주변 개발 호재 뭐 있어요' → future_plans 가 단지·역 기준이라 notfound. 같은 공개 자료로 지역 안 목록:
       철도: 계획 자료(future-plans.json) 노선의 아직 개통 안 한 역 중 이 지역에 있는 역(역 좌표 → 가장 가까운 단지(sNN_xy)의 시·군·구, 1.5km 안일 때만)
       개발: 개발사업(devproj.json sgg) + 계획 자료 개발·공공주택지구(at 좌표 — 같은 방법) · 정비사업은 개수와 앞선 곳 몇 개만(구역 자세히는 redev_zone)
       공급지구: supply.json zones 중 이름에 지역 이름이 든 곳(위치 자료가 없어 이름으로만)
     새 숫자 없음 — 단계·목표 시기·출처는 자료 그대로. */
  async function xyPts(E, IX, codes) {
    const sids = [], set = {}; codes.forEach(c => { set[c] = 1; const s = sidOf(IX, c); if (s && sids.indexOf(s) < 0) sids.push(s); });
    const pts = [];
    for (const s of sids.slice(0, 3)) { const j = await aux(E, s + '_xy'), m = j && (j.xy || j.rows); if (m) Object.keys(m).forEach(k => { const v = m[k]; if (v && isFinite(v[0]) && isFinite(v[1])) pts.push([+v[0], +v[1], k.slice(0, 5)]); }); }
    return pts;
  }
  function gOf(pts, xy, FC) {
    if (!xy || !pts.length) return '';
    let best = null, bd = Infinity;
    for (const p of pts) { const dx = (p[0] - xy[0]) * 88.2, dy = (p[1] - xy[1]) * 111, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = p; } }
    return best && Math.sqrt(bd) <= 1.5 ? best[2] : '';
  }
  async function regionPlans(a, E) {
    const FC = root.JDJ_FUT_CORE || req('./future-core.js'), FU = E && E.future, IX = await ixOf(E);
    if (!FC || !FU || !FU.D) return { ok: false, why: 'nodata' };
    const RC = regionCodes({ region: a.region }, E, IX);
    if (!RC || !RC.codes.length) return { ok: false, why: 'need', need: ['region'], value: { said: a.region || '' } };
    const D = FU.D, inR = {}; RC.codes.forEach(c => { inR[c] = 1; });
    const [pts, DP, SP] = await Promise.all([xyPts(E, IX, RC.codes), aux(E, 'devproj'), aux(E, 'supply')]);
    const where = xy => gOf(pts, xy, FC);
    const gname = c => sggNm(IX, c);
    /* 철도: 아직 개통 안 한 역이 이 지역에 있는 노선 */
    const rail = [];
    (D.lines || []).forEach(L => {
      const sts = (L.stations || []).filter(s => s.xy && s.st !== 'open').map(s => ({ s, g: where(s.xy) })).filter(x => inR[x.g]);
      if (!sts.length) return;
      rail.push({ name: L.name, stage: FC.stageKo(D, L), now: L.stageSay || '', due: L.due ? L.due.say : null, noDue: L.due ? '' : (L.dueNote || '공식 목표 시기 없음'), certainty: FC.certainty(L),
        stations: sts.slice(0, 6).map(x => `${String(x.s.n).replace(/역$/, '')}역${RC.codes.length > 1 ? `(${gname(x.g)})` : ''}`), delays: (L.delays || []).length, rank: FC.RANK[L.stage] || 0 });
    });
    rail.sort((x, y) => y.rank - x.rank);
    /* 개발사업(devproj — 구 코드가 자료에 있음) */
    const projects = DP && DP.projects ? DP.projects.filter(p => (p.sgg || []).some(c => inR[c])).map(p => Object.assign(devOne(p, null, ''), { gu: (p.sgg || []).filter(c => inR[c]).map(gname).join('·') })) : [];
    /* 계획 자료 개발·공공주택지구(좌표) — 개발사업과 같은 사업은 한 번만 */
    const areas = [], zones = [];
    (D.areas || []).forEach(A => {
      if (!A.at) return; const g = where(A.at); if (!inR[g]) return;
      if (A.zone || A.kind === '정비사업') { zones.push({ name: A.name, stage: A.stageSay || FC.stageKo(D, A), gu: gname(g), rank: FC.RANK[A.stage] || 0 }); return; }
      if (projects.some(p => tokSame(p.name, A.name)) || (DP && DP.projects && DP.projects.some(q => 'dev_' + q.id === A.id && (q.sgg || []).some(c => inR[c])))) return;
      areas.push({ name: A.name, kind: A.kind, stage: FC.stageKo(D, A), now: A.stageSay || '', due: A.due ? A.due.say : null, noDue: A.due ? '' : (A.dueNote || '공식 목표 시기 없음'), gu: gname(g) });
    });
    zones.sort((x, y) => y.rank - x.rank);
    /* 대규모 공급지구(이름에 지역 이름이 든 곳만) */
    const key = String(RC.name || '').replace(/\s/g, '').replace(/(특별자치시|특별자치도|특별시|광역시|시|군|구|도)$/, '');
    const STG = ['', '발표', '분양·착공', '입주 진행'];
    const supply = key.length >= 2 && SP && SP.zones ? Object.values(SP.zones).filter(z => z && !z.x && String(z.n || '').indexOf(key) >= 0).slice(0, 4).map(z => `${z.n} ${n0(z.u)}가구(${STG[z.st] || '계획'}${z.plan ? `, 첫 입주 목표 ${String(z.plan).length >= 6 ? ymKo(z.plan) : z.plan + '년'}` : ''})`) : [];
    /* 철도 단계별 과거 변화(검증 보류면 숫자 없이) — 단지 future_plans 와 같은 함수 */
    let hx = null; try { hx = await planExtra({}, E, { rail: rail.length > 0 }); } catch (e) { hx = null; }
    const n = rail.length + projects.length + areas.length + zones.length + supply.length;
    const links = [{ t: '지도에서 개발·교통 예정 보기', href: 'map/' }].concat(zones.length ? [{ t: '재개발·재건축 구역 지도', href: 'villa/zone/' }] : []);
    if (!n) return { ok: false, why: 'nodata', value: { region: RC.name, note: `${RC.name}에서 집예보 계획 자료(철도 새 역·개발사업·공공주택지구·정비구역)로 확인된 것이 없어요`, links }, asOf: `미래 계획 확인일 ${D.checked || ''}`, links };
    const basis = rail.slice(0, 4).map(r => `철도 ${r.name}: ${r.stations.join('·')} — ${r.now || r.stage}${r.due ? ` · ${r.due}` : ' · 공식 목표 시기 없음'}`)
      .concat(projects.slice(0, 4).map(p => `개발사업 ${p.name}: 지금 ${p.now || '확인 안 됨'} · 다음 ${p.next}`))
      .concat(areas.slice(0, 3).map(x => `${x.kind} ${x.name}: ${x.now || x.stage}${x.due ? ` · ${x.due}` : ''}`))
      .concat(zones.length ? [`정비사업(재개발·재건축) ${zones.length}곳 — 앞선 곳: ${zones.slice(0, 3).map(z => `${z.name}(${z.stage})`).join(' · ')}`] : [])
      .concat(supply.length ? ['대규모 공급지구: ' + supply.join(' · ')] : [])
      .concat(hx ? hx.basis.slice(0, 1) : []);
    const src = []; (D.lines || []).filter(L => rail.some(r => r.name === L.name)).slice(0, 3).forEach(L => FC.srcList(L, [].concat(L.stageSrc || [], L.due ? [L.due.src] : [])).forEach(s => { if (s && s.url && !src.some(x => x.url === s.url) && src.length < 5) src.push({ t: `${s.org} — ${s.title}`, url: s.url }); }));
    projects.forEach(p => { if (p.src && p.src.url && !src.some(s => s.url === p.src.url) && src.length < 7) src.push(p.src); });
    const head = `${RC.name} 개발·교통 계획 — 철도 ${rail.length}개 노선 · 개발사업 ${projects.length + areas.length}곳 · 정비사업 ${zones.length}곳${supply.length ? ` · 공급지구 ${supply.length}곳` : ''}`;
    return { ok: true, value: { head, region: RC.name, codes: RC.codes.length, rail: rail.slice(0, 6).map(r => { const o = Object.assign({}, r); delete o.rank; return o; }), projects: projects.slice(0, 6), areas: areas.slice(0, 6), zones: zones.slice(0, 5).map(z => ({ name: z.name, stage: z.stage, gu: z.gu })), zoneCount: zones.length, supply,
      history: hx ? hx.history : [], historyNote: hx ? hx.historyNote : '', note: '역·사업 위치는 가장 가까운 단지의 시·군·구로 나눈 것이라 경계 근처는 옆 구일 수 있어요. 목표 시기는 목표일 뿐이고 바뀔 수 있어요.', links },
      basis: basis.slice(0, 10), asOf: [`미래 계획 확인일 ${D.checked || ''}`, DP && projects.length ? `개발사업 기준일 ${DP.checked || DP.asof || ''}` : ''].filter(Boolean).join(' · '),
      assume: ['목표 시기는 목표일 뿐이고 바뀔 수 있어요', '역·사업 위치는 가장 가까운 단지의 시·군·구로 나눴어요(경계 근처는 옆 구일 수 있어요)'].concat(hx && hx.history.length ? [SAY.past] : []),
      src, links };
  }

  /* ---------- ③ 공급(supply_info) ---------- */
  const KM = (p, q) => { const dx = (p[0] - q[0]) * 88.2, dy = (p[1] - q[1]) * 111; return Math.sqrt(dx * dx + dy * dy); };
  /** LH 공고 중 접수 마감 전(지역 R — 시·도 앞 두 글자·구 이름) */
  function lhOpen(LH, R, today) {
    const sd = String(R.sido || '').slice(0, 2), gn = String(R.name || '').replace(/^.*\s/, '');
    const open = LH.rows.filter(r => (R.name === '전국' || String(r.sd || '').slice(0, 2) === sd) && (!r.g || !R.code || gn.indexOf(r.g) >= 0 || String(r.g).indexOf(gn) >= 0) && (!today || String((r.rc || [])[1] || r.pw || '99999999') >= today));
    return open.sort((x, y) => String((x.rc || [])[0]).localeCompare(String((y.rc || [])[0]))).slice(0, 5).map(r => ({ t: clip(r.n, 70), kind: r.kind, where: `${r.sd} ${r.g || '(시·도 전체)'}`.trim(), apply: r.rc ? `${ymdKo(r.rc[0])}~${ymdKo(r.rc[1])}` : '', hh: r.hh || null, url: r.u }));
  }
  /** 시·도·구가 여럿인 시 → 구별 많은 순(12/16 실제 AI 시험 '서울 신축 아파트 짓는 곳 어디 많아?' — 지역 질문에 바로 답 못 하던 것)
      입주 예정(청약홈 공고 rent/index sgg.sup 합) · 신축 현장(건축 인허가 newbuild rows — 아파트 같은 공동주택만 따로 셈) · LH 공고. 더하기·세기만(새 숫자 없음) */
  async function supplyRank(a, E, IX, RC) {
    const today = String(E.today || '').replace(/-/g, ''), inR = {}; RC.codes.forEach(c => { inR[c] = 1; });
    const [NB, LH, RI] = await Promise.all([aux(E, 'newbuild'), aux(E, 'lh/notices'), E.loadNR ? E.loadNR('rent', 'index').catch(() => null) : null]);
    const v = { region: RC.name, scope: RC.sd ? '시·도' : '시', move: null, newbuild: null, lh: [], links: [{ t: '지도에서 지역별 보기', href: 'map/' }] }, basis = [], src = [], asOf = [];
    const gname = c => sggNm(IX, c) || c;
    if (RI && RI.sgg) {
      const by = RC.codes.map(c => { const s = RI.sgg[c] && RI.sgg[c].sup; return s && s.n > 0 ? { c, n: +s.n, k: (s.rows || []).filter(r => r && r[1] > 0).length, top: (s.rows || []).slice().sort((x, y) => (+y[1] || 0) - (+x[1] || 0))[0] } : null; }).filter(Boolean).sort((x, y) => y.n - x.n);
      const tot = by.reduce((t, x) => t + x.n, 0);
      v.move = { total: tot, gu: by.length, rank: by.slice(0, 6).map(x => `${gname(x.c)} ${n0(x.n)}세대(${x.k}곳${x.top ? `, 가장 큰 곳 ${x.top[0]} ${n0(x.top[1])}세대 ${ymKo(x.top[2])}` : ''})`), note: '청약홈 분양 공고의 공급 세대 기준 — 조합원 몫·공고 전 사업장은 빠져 실제 입주는 더 많을 수 있어요' };
      basis.push(by.length ? `${RC.name} 입주 예정(청약홈 공고, 앞으로 24개월) 많은 구: ${v.move.rank.slice(0, 4).join(' · ')} — ${RC.name} 합계 ${n0(tot)}세대` : `${RC.name} 입주 예정(청약홈 공고): 자료에 없음`);
      src.push({ t: '청약홈 분양정보(한국부동산원)', url: 'https://www.applyhome.co.kr/' }); if (RI.to) asOf.push(`입주 예정 ${ymKo(RI.to)} 기준`);
    }
    if (NB && NB.rows) {
      const rows = NB.rows.filter(r => inR[r.g]), K = NB.kinds || {}, ST = NB.stages || {};
      if (rows.length) {
        const g = {}; rows.forEach(r => { const o = g[r.g] = g[r.g] || { n: 0, u: 0, apt: 0, aptU: 0, build: 0 }; o.n++; o.u += +r.u || 0; if (r.k === 'gong') { o.apt++; o.aptU += +r.u || 0; } if (r.st === 'build') o.build++; });
        const st = {}; rows.forEach(r => { const k = ST[r.st] || r.st; st[k] = st[k] || { n: 0, u: 0 }; st[k].n++; st[k].u += +r.u || 0; });
        const rk = Object.keys(g).sort((x, y) => g[y].u - g[x].u);
        v.newbuild = { n: rows.length, units: rows.reduce((t, r) => t + (+r.u || 0), 0), by: Object.keys(st).map(k => `${k} ${st[k].n}곳·${n0(st[k].u)}세대`),
          rank: rk.slice(0, 6).map(c => `${gname(c)} ${g[c].n}곳·${n0(g[c].u)}세대(공동주택 ${g[c].apt}곳·${n0(g[c].aptU)}세대, 공사 중 ${g[c].build}곳)`),
          aptRank: Object.keys(g).filter(c => g[c].aptU > 0).sort((x, y) => g[y].aptU - g[x].aptU).slice(0, 6).map(c => `${gname(c)} 공동주택 ${g[c].apt}곳·${n0(g[c].aptU)}세대`),
          big: rows.filter(r => r.k !== 'shop').sort((x, y) => (+y.u || 0) - (+x.u || 0)).slice(0, 5).map(r => `${r.dn} ${K[r.k] || r.k} ${n0(r.u)}세대(${ST[r.st] || r.st}${r.pm ? `, 허가 ${ymKo(r.pm)}` : ''})`), note: SAY.newbuild };
        basis.push(`${RC.name} 신축 현장(건축 인허가 기록) 세대 수 많은 구: ${v.newbuild.rank.slice(0, 4).join(' · ')} — 전체 ${rows.length}곳·${n0(v.newbuild.units)}세대`);
        if (v.newbuild.aptRank.length) basis.push(`공동주택(아파트·연립 등) 신축 세대 많은 구: ${v.newbuild.aptRank.slice(0, 4).join(' · ')}`);
      } else basis.push(`${RC.name} 신축 현장(건축 인허가 기록): 자료에 없음(지금 자료는 서울·경기·인천 위주)`);
      src.push({ t: NB.src || '국토교통부 건축HUB 건축인허가정보', url: 'https://www.data.go.kr/' }); if (NB.asof) asOf.push(`신축 현장 ${NB.asof}`);
    }
    if (LH && LH.rows) {
      v.lh = lhOpen(LH, { name: RC.name, sido: RC.sido, code: '' }, today);
      basis.push(v.lh.length ? `LH 공고(접수 마감 전) ${v.lh.length}건: ` + v.lh.slice(0, 3).map(x => `${x.t}(${x.kind}, 접수 ${x.apply})`).join(' · ') : `${RC.sido || RC.name} LH 공고: 접수 마감 전 공고 없음(${LH.at || ''} 기준)`);
      src.push({ t: 'LH 청약플러스(한국토지주택공사)', url: 'https://apply.lh.or.kr/' }); if (LH.at) asOf.push(`LH 공고 ${LH.at}`);
      if (v.lh[0] && v.lh[0].url) v.links.push({ t: 'LH 공고 원문', href: v.lh[0].url });
    }
    /* 미분양 많은 곳(지도 미분양 층과 같은 값 — 같은 시의 구를 합친 값은 시 하나로) */
    {
      const got = (await Promise.all(RC.codes.map(c => regionPulse('uns', c, E, IX).then(r => r ? { c, r } : null, () => null)))).filter(Boolean);
      const seen = {}, list = [];
      got.forEach(({ c, r }) => { const nm = gname(c), city = r.st.grp ? nm.split(' ')[0] : nm; if (seen[city]) return; seen[city] = 1; list.push({ nm: r.st.grp ? `${city}(구 ${r.st.grp}곳 합)` : nm, n: r.st.v, ago: r.g.uns[1], done: r.g.und && r.g.und[0] != null ? r.g.und[0] : null, r }); });
      if (list.length) {
        list.sort((x, y) => y.n - x.n);
        const tot = list.reduce((t, x) => t + x.n, 0), r0 = list[0].r;
        v.unsold = { total: tot, rank: list.slice(0, 6).map(x => `${x.nm} ${n0(x.n)}호${x.ago != null ? `(1년 전 ${n0(x.ago)}호)` : ''}${x.done != null ? ` · 준공 후 ${n0(x.done)}호` : ''}`), asOf: r0.asOf };
        basis.push(`${RC.name} 미분양 많은 곳: ${v.unsold.rank.slice(0, 4).join(' · ')} — 합계 ${n0(tot)}호(${r0.src}${r0.asOf ? ', ' + r0.asOf : ''})`);
        src.push({ t: r0.src || '국토교통부 미분양주택현황', url: 'https://kosis.kr/' }); if (r0.asOf) asOf.push(`미분양 ${r0.asOf}`);
        v.links.push({ t: '지도에서 미분양 보기', href: 'map/?m=reg&ri=uns' });
      }
    }
    const any = (v.move && v.move.gu) || (v.newbuild && v.newbuild.n) || v.lh.length || v.unsold;
    if (!any) return { ok: false, why: 'nodata', value: Object.assign(v, { note: `${RC.name}에서 확인된 입주 예정·신축 현장·LH 공고가 자료에 없어요` }), basis, asOf: asOf.join(' · '), src };
    v.head = `${RC.name} 공급 많은 곳 — 입주 예정 ${v.move ? n0(v.move.total) + '세대' : '자료 없음'}${v.move && v.move.rank[0] ? `(1위 ${v.move.rank[0].replace(/\(.*$/, '')})` : ''} · 신축 현장 ${v.newbuild ? v.newbuild.n + '곳' : '자료 없음'}${v.newbuild && v.newbuild.rank[0] ? `(1위 ${v.newbuild.rank[0].replace(/\(.*$/, '')})` : ''} · LH 공고 ${v.lh.length}건`;
    return { ok: true, value: v, basis, asOf: asOf.join(' · '), assume: ['입주 예정은 청약홈 공고분만, 신축 현장은 인허가 기록만이라 서로 겹치거나 빠질 수 있어요', '구별 순위는 세대 수 합계 순이에요(분양가·분양 여부는 이 자료로 알 수 없어요)'], src, links: v.links };
  }
  async function supplyInfo(a, E) {
    const IX = await ixOf(E), R = regionOf(a, E, IX);
    if (!a.danji && !a.code && a.region) { const RC = regionCodes(a, E, IX); if (RC && RC.codes.length > 1) return supplyRank(a, E, IX, RC); }
    if (!R) return { ok: false, why: 'need', need: ['region'], value: { said: a.region || '' } };
    const today = String(E.today || '').replace(/-/g, '');
    const [NB, LH, SP, RI] = await Promise.all([R.code ? aux(E, 'newbuild') : null, aux(E, 'lh/notices'), aux(E, 'supply'), R.code && E.loadNR ? E.loadNR('rent', 'index').catch(() => null) : null]);
    const v = { region: R.name, code: R.code, move: null, newbuild: null, lh: [], zones: [], history: [], links: [] }, basis = [], src = [], asOf = [];
    /* 입주 예정(청약홈 공고 — 조합원 몫·공고 전 사업장 빠짐) */
    const sup = RI && RI.sgg && RI.sgg[R.code] && RI.sgg[R.code].sup;
    if (sup && sup.rows) {
      const rows = sup.rows.filter(r => r && r[1] > 0).sort((x, y) => String(x[2]).localeCompare(String(y[2])));
      v.move = { total: sup.n, n: rows.length, rows: rows.slice(0, 6).map(r => `${ymKo(r[2])} ${r[0]} ${n0(r[1])}세대`), note: '청약홈 분양 공고의 공급 세대 기준 — 조합원 몫·공고 전 사업장은 빠져 실제 입주는 더 많을 수 있어요' };
      basis.push(`${R.name} 입주 예정(청약홈 공고, 자료 기준 달 다음부터 24개월): ${rows.length}곳 ${n0(sup.n)}세대`);
      src.push({ t: '청약홈 분양정보(한국부동산원)', url: 'https://www.applyhome.co.kr/' }); if (RI.to) asOf.push(`입주 예정 ${ymKo(RI.to)} 기준`);
    } else if (R.code && RI) { v.move = { total: 0, n: 0, rows: [], note: '청약홈 공고 기준 앞으로 24개월 안 입주 예정 단지가 자료에 없어요' }; basis.push(`${R.name} 입주 예정(청약홈 공고): 자료에 없음`); }
    /* 신축 현장(건축 인허가) */
    if (NB && NB.rows && R.code) {
      const rows = NB.rows.filter(r => r.g === R.code), K = NB.kinds || {}, ST = NB.stages || {};
      const by = {}; rows.forEach(r => { const k = ST[r.st] || r.st; by[k] = by[k] || { n: 0, u: 0 }; by[k].n++; by[k].u += +r.u || 0; });
      let near = null, xy = null;
      if (a.danji && E.future && E.future.xyOf) { try { xy = await E.future.xyOf(a.danji); } catch (e) { xy = null; } }
      if (xy) near = rows.filter(r => r.xy && KM(r.xy, xy) <= 1).sort((x, y) => KM(x.xy, xy) - KM(y.xy, xy)).slice(0, 5).map(r => `${r.dn} ${K[r.k] || r.k} ${r.u ? n0(r.u) + '세대' : ''}(${ST[r.st] || r.st}, 약 ${Math.max(0.1, Math.round(KM(r.xy, xy) * 10) / 10)}km)`.replace(' (', '('));
      v.newbuild = { n: rows.length, by: Object.keys(by).map(k => `${k} ${by[k].n}곳·${n0(by[k].u)}세대`), big: rows.slice().sort((x, y) => (+y.u || 0) - (+x.u || 0)).slice(0, 4).map(r => `${r.dn} ${K[r.k] || r.k} ${n0(r.u)}세대(${ST[r.st] || r.st}${r.pm ? `, 허가 ${ymKo(r.pm)}` : ''})`), near, note: SAY.newbuild };
      if (rows.length) basis.push(`${R.name} 신축 현장(건축 인허가 기록): ${v.newbuild.by.join(' · ')}`);
      src.push({ t: NB.src || '국토교통부 건축HUB 건축인허가정보', url: 'https://www.data.go.kr/' }); if (NB.asof) asOf.push(`신축 현장 ${NB.asof}`);
    }
    /* LH 공고(접수 마감 전만) */
    if (LH && LH.rows) {
      v.lh = lhOpen(LH, R, today);
      basis.push(v.lh.length ? `LH 공고(접수 마감 전) ${v.lh.length}건: ` + v.lh.slice(0, 3).map(x => `${x.t}(${x.kind}, 접수 ${x.apply})`).join(' · ') : `${R.sido || R.name} LH 공고: 접수 마감 전 공고 없음(${LH.at || ''} 기준)`);
      src.push({ t: 'LH 청약플러스(한국토지주택공사)', url: 'https://apply.lh.or.kr/' }); if (LH.at) asOf.push(`LH 공고 ${LH.at}`);
      if (v.lh[0] && v.lh[0].url) v.links.push({ t: 'LH 공고 원문', href: v.lh[0].url });
    }
    /* 단지 주변 대규모 공급지구(단지 파일 sl — 생활권·가까운 곳) */
    if (a.danji && SP && SP.zones && E.loadSido) {
      const sid = sidOf(IX, a.danji.code, a.danji); let units = null; try { units = sid ? await E.loadSido(sid) : null; } catch (e) { units = null; }
      const f = fxOf(unitOf(units, a.danji, a.area)), STG = ['', '발표', '분양·착공', '입주 진행'];
      if (f && Array.isArray(f.sl)) v.zones = f.sl.map(([id, ring]) => [SP.zones[id], ring]).filter(([z]) => z && !z.x).map(([z, ring]) => `${z.n} ${n0(z.u)}가구(${ring === 'n' ? '가까운 곳' : '같은 생활권'}, ${STG[z.st] || '계획'}${z.plan ? `, 첫 입주 목표 ${String(z.plan).length >= 6 ? ymKo(z.plan) : z.plan + '년'}` : ''})`).slice(0, 4);
      if (v.zones.length) basis.push(`${a.danji.apt} 주변 대규모 공급지구: ${v.zones.join(' · ')}`);
    }
    /* 미분양(지도 미분양 층과 같은 값) */
    const UN = R.code ? await regionPulse('uns', R.code, E, IX) : null;
    if (UN) { v.unsold = { say: UN.say, n: UN.st.v, ago: UN.g.uns[1], done: UN.g.und && UN.g.und[0] != null ? UN.g.und[0] : null, city: UN.st.grp || 0, asOf: UN.asOf };
      basis.push(`${R.name} ${UN.say}(${UN.src}${UN.asOf ? ', ' + UN.asOf : ''})`); src.push({ t: UN.src || '국토교통부 미분양주택현황', url: 'https://kosis.kr/' }); if (UN.asOf) asOf.push(`미분양 ${UN.asOf}`);
      v.links.push({ t: '지도에서 미분양 보기', href: `map/?m=reg&ri=uns&rg=${R.code}` }); }
    const spHeld = heldOf(await aux(E, 'factors'), ['spa', 'sps', 'spm']);
    if (spHeld) { v.historyNote = `대규모 공급이 주변 집값에 준 영향은 검증 보류 중이라 숫자로 말하지 않아요 — ${spHeld}`; basis.push(v.historyNote); }
    else if (SP && SP.summary) Object.keys(SP.summary).forEach(k => { const s = SP.summary[k]; if (s && s.n18 >= MIN_CASES && s.after18 != null) v.history.push(`과거 공공택지·신도시 ${s.n18}곳: ${s.label} 뒤 1년 반 동안 인근 단지가 비교 지역보다 평균 ${sg(s.after18)}%p`); });
    if (v.history.length) basis.push(v.history.join(' · ') + ' — ' + SAY.past);
    const any = (v.move && v.move.n) || (v.newbuild && v.newbuild.n) || v.lh.length || v.zones.length || v.unsold;
    if (!any) return { ok: false, why: 'nodata', value: Object.assign(v, { note: `${R.name}에서 확인된 입주 예정·신축 현장·LH 공고가 자료에 없어요` }), basis, asOf: asOf.join(' · '), src };
    v.head = `${R.name} 공급 — 입주 예정 ${v.move ? n0(v.move.total) + '세대' : '자료 없음'} · 신축 현장 ${v.newbuild ? v.newbuild.n + '곳' : '자료 없음'} · LH 공고 ${v.lh.length}건${v.unsold ? ` · 미분양 ${n0(v.unsold.n)}호` : ''}`;
    return { ok: true, value: v, basis, asOf: asOf.join(' · '), assume: ['입주 예정은 청약홈 공고분만, 신축 현장은 인허가 기록만이라 서로 겹치거나 빠질 수 있어요', v.history.length ? SAY.past : ''].filter(Boolean), src, links: v.links };
  }


  /* ---------- 지도 '지역 분석'의 미분양·외지인 매입(대표 12/25 08:12 '보유 통계 중 반영 안 된 것 모두 반영') ----------
     region/sNN.json(엔진 region_pulse.py) gu[구].uns·und·out 은 지도에만 쓰이고 AI 비서는 몰랐음('강서구 미분양 몇 호?'에 답할 도구 없음).
     지도와 같은 자료·같은 함수(assets/region-core.js stat)와 같은 출처 문구로 돌려줌 — 새 숫자를 만들지 않음. */
  const REGC = () => root.JDJ_REGC || req('./region-core.js');
  const ymK = ym => /^\d{6}$/.test(String(ym || '')) ? `${String(ym).slice(0, 4)}년 ${+String(ym).slice(4, 6)}월` : '';
  async function regionPulse(ind, code, E, IX) {
    const RC = REGC(), sid = sidOf(IX, code); if (!RC || !sid) return null;
    const RG = await aux(E, 'region/' + sid), g = RG && RG.gu && RG.gu[code]; if (!g) return null;
    if (ind === 'ix') {   /* 한국부동산원 월간 아파트 매매·전세가격지수 1년 변화 — 지도 가격 층이 쓰는 change 함수 그대로(전세지수 mj 는 지도에 없던 것) */
      const X = g.ix || {}, S = (RG.src || {}).ix || {}, one = (k, nm) => { const c = RC.change(X[k], 12); return c ? { k, nm, pct: Math.round(c.pct * 10) / 10, a: c.a, b: c.b, from: c.from, to: c.to, src: (S[k] || {}).nm || nm } : null; };
      const L = [one('ms', '매매가격지수'), one('mj', '전세가격지수')].filter(Boolean); if (!L.length) return null;
      const sg = x => `${x.pct > 0 ? '+' : ''}${x.pct.toFixed(1)}%`;
      return { ix: L, say: L.map(x => `부동산원 ${x.nm} 1년 ${sg(x)}(${ymK(x.from)} ${x.a} → ${ymK(x.to)} ${x.b})`).join(' · '), src: '한국부동산원 전국주택가격동향조사(R-ONE) 월간 아파트 ' + L.map(x => x.nm).join('·'), asOf: `${ymK(L[0].to)} 기준`, st: { v: L[0].pct }, g };
    }
    const st = RC.stat(ind, g, ((IX && IX.sgg) || {})[code] || {}, {}), sr = (RG.src || {})[ind] || {};
    if (st.v == null) return null;
    const out = { st, g, src: sr.nm || '', ym: sr.ym || '' };
    if (ind === 'uns') {
      out.say = `미분양 ${st.main}${st.sub ? `(${st.sub})` : ''}${g.und && g.und[0] != null ? ` · 그중 준공 후 미분양(다 짓고도 안 팔린 집) ${n0(g.und[0])}호` : ''}${st.grp ? ` — 같은 시의 구 ${st.grp}곳을 합친 시 전체 값` : ''}`;
      out.asOf = sr.ym ? `${ymK(sr.ym)} 기준` : '';
    } else if (ind === 'out') {
      out.say = `외지인(그 시·군·구 밖에 사는 사람) 아파트 매입 비율 ${st.main}${st.sub ? `(${st.sub})` : ''}`;
      out.asOf = sr.ym ? `${ymK(sr.ym)}까지 6개월` : '';
    }
    return out;
  }

  /* ---------- ④ 단지 시설(danji_facility) ---------- */
  async function danjiFacility(a, E) {
    const d = a.danji, IX = await ixOf(E), sid = sidOf(IX, d.code, d);
    if (!sid) return { ok: false, why: 'nodata', value: { danji: d.apt } };
    const F = await aux(E, 'fac/' + sid);
    if (!F || !F.u) return { ok: false, why: 'nodata', value: { danji: d.apt, note: '단지 시설 자료를 불러오지 못했어요' } };
    const k = [d.code, d.dong, d.jibun].join('|'), o = (d.apt && F.u[k + '|' + d.apt]) || F.u[k] || null;
    if (!o || !((o.f && o.f.length) || o.pk || o.cc || o.el || o.ev)) return { ok: false, why: 'nodata', value: { danji: d.apt, note: `${d.apt}은(는) 국토교통부 공동주택관리정보시스템(K-apt)에 등록된 시설 정보가 집예보 자료에 없어요` }, src: [{ t: F.src || 'K-apt', url: 'https://www.k-apt.go.kr/' }] };
    const pk = o.pk || [], rows = [];
    if (pk[0] > 0) rows.push(['주차', `총 ${n0(pk[0])}대${pk[1] > 0 ? `(지하 ${n0(pk[1])}대)` : ''}${pk[2] > 0 && pk[3] != null ? ` · ${n0(pk[2])}세대 · 세대당 ${pk[3]}대` : ''}`]);
    if (o.el > 0) rows.push(['승강기', `${n0(o.el)}대`]);
    if (o.cc > 0) rows.push(['CCTV', `${n0(o.cc)}대`]);
    if (o.ev > 0) rows.push(['전기차 충전기', `${n0(o.ev)}대`]);
    if (o.f && o.f.length) rows.push(['주민 시설', o.f.slice(0, 12).join(' · ')]);
    return { ok: true, value: { danji: d.apt, kapt: o.n || '', head: `${d.apt} 단지 시설(K-apt 등록)`, rows, at: o.at || '', links: [{ t: `${d.apt} 시세·생활 자세히`, href: danjiLink(d) }].filter(l => l.href) },
      basis: rows.map(r => `${r[0]}: ${r[1]}`), asOf: `K-apt 조회 ${o.at || (F.at || []).slice(-1)[0] || ''}`, assume: [SAY.fac], src: [{ t: F.src || '국토교통부 공동주택관리정보시스템(K-apt)', url: 'https://www.k-apt.go.kr/' }], links: [{ t: `${d.apt} 시세·생활 자세히`, href: danjiLink(d) }].filter(l => l.href) };
  }

  /* ---------- ⑤ 재개발·재건축 구역(redev_zone) — 대표 12/16 10:35·10:49 '한남뉴타운과 성수전략정비구역 중 어디가 투자 가치가 높아?'
     구역 이름(여럿·뉴타운·전략정비구역 같은 묶음 이름 포함)으로 서울시 정비사업 추진현황(data/redev/zones.json — 재개발 구역 지도 villa/zone/ 과 같은 자료)의
     현재 단계·단계 이력·기존→계획 가구 수·착공까지 남은 단계·과거 비슷한 구역 기준 착공 예상(redev-core speed — 화면과 같은 문장)·가까운 신축·이주 주변 전세 흐름을 돌려줘요.
     새 숫자를 만들지 않아요. 서울 밖 구역은 자료가 없어요. ---------- */
  const RDC = () => root.JDJ_REDEV || req('./redev-core.js');
  const zNorm = s => String(s || '').replace(/\s/g, '').replace(/아파트|재건축|재개발|정비사업|재정비촉진(지구|구역)?|촉진(지구|구역)|정비구역|정비|구역|지구|일대|일원/g, '');
  /* 여러 구역 나누기 — 숫자 사이 쉼표·가운뎃점('개포주공6,7단지'·'잠실우성1,2,3차'·'반포주공1단지(1,2,4주구)')은 한 이름으로 둠 */
  const PART_RE = /\s*(?:(?<=\D)\s*[,·]|[,·](?!\s*\d)|\/|\||\bvs\.?\b|와\s|과\s|랑\s|하고\s|및\s|그리고\s)\s*/i;
  function zonesOf(q, ZS) {
    const parts = String(q || '').split(PART_RE).map(s => s.trim()).filter(Boolean), out = [], seen = {}, miss = [];
    const add = z => { if (z && !seen[z.id]) { seen[z.id] = 1; out.push(z); } };
    parts.forEach(p => {
      const gm = /^(?:서울(?:특별)?시\s*)?([가-힣]{1,3}구)\s+(.+)$/.exec(p), gu = gm && ZS.some(z => z.gn === gm[1]) ? gm[1] : '', inGu = z => !gu || z.gn === gu;
      const raw = (gu ? gm[2] : p).replace(/\s/g, '');
      const group = /(뉴타운|전략)/.test(raw);
      const r0 = zNorm(raw).replace(/뉴타운/g, '');
      if (!r0) return;
      const exact = ZS.filter(z => zNorm(z.n) === r0 && inGu(z));
      if (exact.length && !group) { exact.slice(0, 3).forEach(add); return; }
      /* 묶음(한남뉴타운 → 한남2·3·4·5구역, 성수전략정비구역 → 성수전략1~4) 또는 숫자 없는 이름 */
      const pre = ZS.filter(z => { const n = zNorm(z.n); return n.indexOf(r0) === 0 && /^\d*(-\d+)?$/.test(n.slice(r0.length)) && inGu(z); });
      if (pre.length && (group || !/\d/.test(r0))) { pre.sort((a, b) => (b.st || 0) - (a.st || 0)).slice(0, 8).forEach(add); return; }
      /* 이름 앞부분만('압구정 재건축' → 압구정아파트지구 특별계획구역 1~6): 앞부분이 같은 구역 전부(최대 8곳, 진행 빠른 순 — 12/16 재시험 notfound) */
      if (!/\d/.test(r0) && r0.length >= 2) { const pf = ZS.filter(z => zNorm(z.n).indexOf(r0) === 0 && inGu(z)); if (pf.length) { pf.sort((a, b) => (b.st || 0) - (a.st || 0)).slice(0, 8).forEach(add); return; } }
      /* '성수2구역' → 성수전략2 (앞말·끝 숫자가 같은 한 곳) */
      const m = /^([가-힣]+?)(\d+(?:-\d+)?)$/.exec(r0);
      if (m) { const c = ZS.filter(z => { const n = zNorm(z.n); return n.indexOf(m[1]) === 0 && n.slice(-m[2].length) === m[2] && !/\d/.test(n.slice(m[1].length, n.length - m[2].length)) && inGu(z); }); if (c.length && c.length <= 2) { c.forEach(add); return; } }
      /* '개포주공6단지' → 개포주공6,7단지(여러 단지를 묶은 구역 — 이름의 숫자 목록에 들어 있으면, 두 곳 이하일 때만) */
      const m2 = /^([가-힣]+?)(\d+)(단지|차)?$/.exec(r0);
      if (m2) { const c = ZS.filter(z => { const mm = /^([가-힣]+?)\(?((?:\d+[,·])+\d+)/.exec(zNorm(z.n)); return mm && mm[1].replace(/단지$/, '') === m2[1].replace(/단지$/, '') && mm[2].split(/[,·]/).indexOf(m2[2]) >= 0 && inGu(z); }); if (c.length && c.length <= 2) { c.forEach(add); return; } }
      miss.push(p);
    });
    return { zones: out, miss };
  }
  /* ---------- ⑤-2 전국·소규모 구역(data/redev/zone/index.json — 엔진 redev_detail.py, 3천여 곳) — 12/17 전국 조합 시험 '광주 남구 재개발 단계'에 서울 자료만 있다고 답한 것
     원천(모두 공식 공개 자료): 서울 정비사업 추진현황 파일(OA-22856)·서울플랜+ 정비사업(OA-23112)·소규모정비사업(OA-23113)·국토부 전국 도시정비사업 통합(15160169)·부산 정비사업 API(3069406)·인천(15055212)·대구(15141940) 파일
     서울 616곳 자료(zones.json)에서 못 찾을 때만 씀 — 단계·출처는 구역 파일(redev/zone/{id}.json) 그대로, 숫자를 만들지 않아요 ---------- */
  const SIDO_RE = /^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|충청북도|충청남도|전라북도|전라남도|경상북도|경상남도)(특별시|광역시|특별자치시|특별자치도|도)?(?=\s|$)/;
  const SIDO_FULL = { 서울: '서울특별시', 부산: '부산광역시', 대구: '대구광역시', 인천: '인천광역시', 광주: '광주광역시', 대전: '대전광역시', 울산: '울산광역시', 세종: '세종특별자치시', 경기: '경기도', 강원: '강원특별자치도', 충북: '충청북도', 충남: '충청남도', 전북: '전북특별자치도', 전남: '전라남도', 경북: '경상북도', 경남: '경상남도', 제주: '제주특별자치도', 충청북도: '충청북도', 충청남도: '충청남도', 전라북도: '전북특별자치도', 전라남도: '전라남도', 경상북도: '경상북도', 경상남도: '경상남도' };
  const X_TYPES = { rd: '재개발', rb: '재건축', ct: '도시정비형 재개발', dd: '단독주택 재건축', re: '주거환경개선', moa: '모아타운', garo: '가로주택정비', sr: '소규모 재건축', sd: '소규모 재개발', ja: '자율주택정비', pr: '재정비촉진', rm: '리모델링', jh: '지역주택조합' };
  /* 구조 어림이 맞지 않는 유형(소규모·리모델링·지역주택조합 — 사업 구조가 달라 '계획 세대 × 공사비 − 일반분양' 식이 안 맞음) */
  const NO_EST_T = { moa: 1, garo: 1, sr: 1, sd: 1, ja: 1, rm: 1, jh: 1 };
  const NO_EST_RE = /리모델링|지역주택|가로주택|소규모\s*재(건축|개발)|자율주택|모아타운|모아주택/;
  /* 구역 이름 없이 지역 + 사업 유형만('광주 남구 재개발') → 그 지역 구역 목록(유형 거르기) */
  const GENERIC_RE = /가로주택|모아타운|모아주택|소규모|자율주택|주거환경개선|주거환경|재개발|재건축|정비사업|정비구역|정비|재정비촉진|구역|지구|단계|현황|진행|상황|목록|어디|곳|들|사업|조합|아파트|일대|일원|알려\s*줘|뭐|있어|있나요|\s/g;
  const TYPE_WORDS = [[/가로주택/, ['garo']], [/모아타운|모아주택/, ['moa']], [/소규모\s*재건축/, ['sr']], [/소규모\s*재개발/, ['sd']], [/소규모/, ['sr', 'sd', 'garo', 'ja', 'moa']], [/자율주택/, ['ja']], [/주거환경/, ['re']], [/재정비촉진|촉진/, ['pr', 'rd']], [/재건축/, ['rb', 'dd', 'sr']], [/재개발/, ['rd', 'ct', 're', 'sd', 'pr']]];
  async function extIndex(E) {
    const J = await aux(E, 'redev/zone/index');
    if (!J || !Array.isArray(J.z)) return null;
    if (!J._z) J._z = J.z.filter(z => z && z.n && !/테스트/.test(z.n)).map(z => Object.assign({}, z, { st: z.lv, ext: 1 }));   // 원자료 시험 줄('교리테스트 재개발') 빼기
    return J;
  }
  /** 글 → { sido, gu, rest } — '광주 남구 재개발' → 광주광역시·남구·'재개발', '경기 광주시 ○○' → 경기도·광주시 */
  /* 시·군·구 이름 맞추기 — 원자료 표기가 '수원팔달구'·'전주완산구'·'안양만안구'(시 빠짐)·'남구'·'세종특별자치시'로 제각각이라 띄어쓰기·'시'를 빼고 견줌 */
  const guN = x => String(x || '').replace(/\s/g, '').replace(/시(?=[가-힣]+구$)/, '');
  function guHit(gn, c) {
    const g = guN(gn), c0 = guN(c), c1 = c0.replace(/(시|군)$/, '');
    if (!c0 || c1.length < 2 && !/구$/.test(c0)) return false;
    return g === c0 || g === c1 || (/구$/.test(c0) && g.endsWith(c0) && g.length - c0.length === 2) || (c1.length >= 2 && g.indexOf(c1) === 0);   // '포항남구' ← '남구'(앞 두 글자 = 시 이름), '강남구'·'천안동남구' ← '남구'는 아님
  }
  function placeOf(q, L) {
    let s = String(q || '').trim(), sido = '', gu = '';
    const m = SIDO_RE.exec(s);
    if (m && !(m[1] === '광주' && /^광주\s*시/.test(s))) { sido = SIDO_FULL[m[1]] || ''; s = s.slice(m[0].length).trim(); }
    else if (/^광주\s*시/.test(s)) { sido = '경기도'; }
    const pool = sido ? L.filter(z => z.sido === sido) : L;
    const w = s.split(/\s+/), c2 = w.length > 1 && /구$/.test(w[1]) ? w[0] + w[1] : '';
    for (const [c, n] of [[c2, 2], [w[0], 1]]) {
      if (!c || !/^[가-힣]{2,8}$/.test(c)) continue;
      const hz = pool.filter(z => guHit(z.gn, c));
      if (!hz.length) continue;
      /* 시·도 없이 짧은 구 이름('남구'·'중구')은 여러 시·도에 있으면 지역으로 보지 않음 · 구역 이름과 같은 말('광명7')은 지역 아님 */
      if (!sido && /^[가-힣]{1,2}구$/.test(c) && new Set(hz.map(z => z.sido)).size > 1) continue;
      if (n === 1 && !/(시|군|구)$/.test(c) && pool.some(z => zNorm(z.n) === zNorm(c))) continue;
      gu = n === 2 ? w[0] + ' ' + w[1] : c; s = w.slice(n).join(' ').trim(); break;
    }
    return { sido, gu, rest: s };
  }
  const inPlace = (z, P) => (!P.sido || z.sido === P.sido) && (!P.gu || guHit(z.gn, P.gu));
  /** 전국 목록에서 찾기 → { zones, miss, list:{ place, types, total } } */
  function zonesOfExt(q, L) {
    const parts = String(q || '').split(PART_RE).map(s => s.trim()).filter(Boolean), out = [], seen = {}, miss = [];
    let list = null;
    parts.forEach(p => {
      const P = placeOf(p, L), pool = L.filter(z => inPlace(z, P));
      if (!pool.length) { miss.push(p); return; }
      const rest = P.rest, core = rest.replace(GENERIC_RE, '');
      if (!core && (P.sido || P.gu)) {   // 지역 + 유형만 → 목록
        const tw = TYPE_WORDS.find(w => w[0].test(rest)), ts = tw ? tw[1] : null;
        /* 진행 중(착공 전) 먼저 진행 빠른 순 → 준공·이전고시(11단계) → 단계 모름 */
        const rk = z => z.st === 11 ? -1 : z.st == null ? -2 : z.st;
        let hit = pool.filter(z => !ts || ts.indexOf(z.t) >= 0), none = false;
        if (!hit.length) { hit = pool; none = true; }   // 그 유형이 없으면 같은 지역 다른 정비사업을 보여 줌('세종 재개발' → 세종 재건축)
        hit = hit.slice().sort((x, y) => rk(y) - rk(x));
        list = { place: [P.sido, P.gu].filter(Boolean).join(' '), types: tw ? rest.match(tw[0])[0] : '정비사업', total: none ? 0 : hit.length, other: none ? hit.length : 0 };
        hit.slice(0, 8).forEach(z => { if (!seen[z.id]) { seen[z.id] = 1; out.push(z); } });
        return;
      }
      const r = zonesOf(rest || p, pool);
      if (r.zones.length) r.zones.forEach(z => { if (!seen[z.id]) { seen[z.id] = 1; out.push(z); } }); else miss.push(p);
    });
    return { zones: out, miss, list };
  }
  /** 구역 파일(단계 이력·계획 세대·출처) — 실패하면 목록 값만 */
  async function extDetail(E, z) { const d = await aux(E, 'redev/zone/' + z.id); return d && d.id === z.id ? d : null; }
  /** 구역 파일을 못 받았을 때 원천 키 — 엔진 redev_detail 이 구역을 만든 규칙 그대로(서울 소규모 → OA-23113, 서울 → OA-22856, 부산 → 부산 API, 인천·대구 → 시 파일, 나머지 → 국토부 전국 통합) */
  const srcGuess = z => !z ? [] : z.sido === '서울특별시' ? [z.small ? 'seoul_small' : 'seoul_file'] : z.sido === '부산광역시' ? ['busan_api'] : z.sido === '인천광역시' ? ['incheon_file', 'molit_nat'] : z.sido === '대구광역시' ? ['daegu_file', 'molit_nat'] : ['molit_nat'];
  /** 출처: 구역 파일의 src(값마다 쓴 원천) → 없으면 목록 줄의 s(원천 키) */
  const srcOfDetail = (d, J, z) => {
    const S = (d && d.src) || {}, keys = d ? Object.keys(S) : ((z && z.s) || srcGuess(z)), JS = (J && J.src) || {};
    return keys.map(k => { const e = S[k] || {}, j = JS[k] || {}; return { t: `${e.name || j.name || k}${e.d ? ` (${e.dk === 'asof' ? '기준' : '받은 날'} ${e.d})` : ''}`, url: e.url || j.url || '' }; }).filter(s => s.url);
  };
  const SIDO_SHORT = s => String(s || '').replace(/특별자치시|특별자치도|특별시|광역시/, '').replace(/^(충청|전라|경상)(북|남)도$/, (m0, a, b) => a[0] + b).replace(/도$/, '');
  async function extRows(zs, E, J) {
    const ST = (J && J.stages) || {}, TY = Object.assign({}, X_TYPES, (J && J.types) || {});
    return Promise.all(zs.map(async z => {
      const d = await extDetail(E, z), hist = (d && d.hist) || [];
      const lv = +z.lv || 0, stNm = z.sn || ST[lv] || '';
      const left = lv ? Object.keys(ST).map(Number).filter(k => k > lv && k >= 3 && k <= 10).sort((x, y) => x - y).map(k => ST[k]) : [];
      const hh = d && d.biz && d.biz.hh ? +d.biz.hh.v : 0, old = d && d.biz && d.biz.old_hh ? +d.biz.old_hh.v : 0;
      const gs = d && d.gosi_stage ? d.gosi_stage : null;
      return { name: z.n, gu: z.sido === '서울특별시' ? z.gn : `${SIDO_SHORT(z.sido)} ${z.gn || ''}`.trim(), sido: z.sido, dong: '', type: TY[z.t] || z.t,
        stage: lv ? `${stNm}(${lv}단계 — 착공은 10단계)` : (stNm ? `${stNm}(원자료 단계 이름)` : '단계 자료 없음'),
        since: hist.length ? ymKo(hist[hist.length - 1].ym) : '',
        left: lv >= 10 ? '착공 단계' : left.length ? left.join(' → ') : '',
        history: hist.map(h => `${h.nm || ST[h.lv] || h.lv} ${ymKo(h.ym)}`).join(' · '),
        households: old || hh ? `기존 ${old ? n0(old) + '가구' : '자료 없음'} → 계획 ${hh ? n0(hh) + '세대' : '자료 없음'}` : '',
        gosi: gs ? `고시 기준 최근 단계: ${gs.nm || ''}(${gs.d || ''}) — 공식 단계 값보다 앞설 수 있어요` : '',
        startEst: '', nearNew: [], jeonse: [], href: `villa/z/${encodeURIComponent(z.id)}/`, src: srcOfDetail(d, J, z), _d: d };
    }));
  }
  const EXT_NOTE = '단계는 공식 공개 자료(서울플랜+·국토부 전국 도시정비사업 통합·부산·인천·대구 공개 자료 — 출처 표시) 그대로예요. 서울 밖·소규모 구역은 단계 이력·착공 예상·가구 수가 없는 곳이 많고, 최근 고시가 늦게 반영될 수 있어 계약 전 시·군·구 고시(토지이음)로 확인하세요.';
  async function redevZoneExt(a, E, J, X) {
    const rows0 = await extRows(X.zones, E, J), zs = X.zones;
    const rows = rows0.map(r => { const o = Object.assign({}, r); delete o._d; delete o.src; return o; });
    const by = rows.slice().sort((x, y) => (+(zs[rows.indexOf(y)].st) || 0) - (+(zs[rows.indexOf(x)].st) || 0));
    const L = X.list;
    const lst = rows.map(r => `${r.name} ${String(r.stage).replace(/\(.*$/, '')}`).join(' · ');
    const head = L && !L.total ? `${L.place}의 ${L.types} 구역은 공식 공개 자료에 없어요 — 같은 지역 다른 정비사업 ${L.other}곳: ${lst}`
      : L ? `${L.place} ${L.types} 구역 ${L.total}곳(공식 공개 자료)${L.total > rows.length ? ` — 진행 중인 곳 먼저 ${rows.length}곳` : ''}: ${lst}`
      : rows.length === 1 ? `${rows[0].name}(${rows[0].gu}) — 지금 ${rows[0].stage}${rows[0].since ? `, ${rows[0].since}부터` : ''}`
      : `${rows.length}개 구역 진행 단계: ` + rows.map(r => `${r.name} ${String(r.stage).replace(/\(.*$/, '')}`).join(' · ') + ` — 가장 앞선 곳 ${by[0].name}`;
    const src = []; rows0.forEach(r => r.src.forEach(s => { if (!src.some(x => x.url === s.url)) src.push(s); }));
    if (!src.length) src.push({ t: '집예보 재개발·재건축 구역 목록(공식 공개 자료 모음 — 구역 페이지에 원천별 출처)', url: 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/villa/z/' });
    const links = rows.slice(0, 2).map(r => ({ t: `${r.name} 구역 정보(단계·고시·출처)`, href: r.href })).concat([{ t: '전국 재개발·재건축 구역 목록', href: 'villa/z/' }]);
    const basis = rows.map(r => `${r.name}(${r.gu}, ${r.type}): ${r.stage}${r.since ? ` ${r.since}부터` : ''}${r.left ? ' · 남은 단계 ' + r.left : ''}${r.households ? ' · ' + r.households : ''}${r.gosi ? ' · ' + r.gosi : ''}`);
    return { ok: true, value: { head, zones: rows, miss: X.miss, list: L || null, note: EXT_NOTE, links },
      basis, asOf: (J && J.v) ? `전국 구역 목록 ${J.v} 만듦(원천마다 기준일은 출처에)` : '', assume: ['단계는 원자료 그대로 — 분담금·사업성·시세는 이 자료에 없어요', '착공 예상은 서울 구역(과거 단계 날짜가 있는 곳)만 계산해요'],
      src, links };
  }
  async function redevZone(a, E) {
    const D = await aux(E, 'redev/zones'), R = RDC();
    if (!D || !Array.isArray(D.z)) return { ok: false, why: 'nodata', value: { note: '재개발·재건축 구역 자료를 불러오지 못했어요' } };
    /* 서울 밖 시·도를 말했으면 서울 자료(zones.json)는 건너뜀 — '광주 남구 재개발'의 '남구'가 서울 이름과 겹치지 않게 */
    const sm = SIDO_RE.exec(String(a.zone || '').trim()), outside = sm && SIDO_FULL[sm[1]] !== '서울특별시';
    /* 시·도 없이 여러 곳에 있는 구 이름만('남구 재개발'·'중구 재건축') → 지어 고르지 않고 어느 시·도인지 되물음 */
    const am = /^([가-힣]{1,2}구)(?:\s+(.*))?$/.exec(String(a.zone || '').trim());
    if (!sm && am && !String(am[2] || '').replace(GENERIC_RE, '')) {
      const J = await extIndex(E), sds = [...new Set(((J && J._z) || []).filter(z => guHit(z.gn, am[1])).map(z => SIDO_SHORT(z.sido)))];
      if (sds.length > 1) return { ok: false, why: 'notfound', value: { q: a.zone, ask: sds.map(x => `${x} ${am[1]}`), alts: sds.map(x => `${x} ${am[1]}`), note: `'${am[1]}'는 여러 시·도에 있어요(${sds.map(x => `${x} ${am[1]}`).join('·')}) — 어느 시·도인지 알려 주시면 그 지역 구역을 찾아 드려요` } };
    }
    const { zones, miss } = outside ? { zones: [], miss: [a.zone] } : zonesOf(a.zone, D.z), ST = D.stages || (R && R.STAGES) || {}, TY = D.types || {};
    if (!zones.length) {
      const J = await extIndex(E);
      const X = J ? zonesOfExt(a.zone, J._z) : null;
      if (X && X.zones.length) return redevZoneExt(a, E, J, X);
    }
    if (!zones.length) {
      const k = zNorm(placeOf(a.zone, []).rest || a.zone).replace(/\d.*$/, '').slice(0, 2), alts = k ? D.z.filter(z => zNorm(z.n).indexOf(k) === 0).slice(0, 6).map(z => `${z.n}(${z.gn})`) : [];
      return { ok: false, why: 'notfound', value: { q: a.zone, alts, note: `서울·전국 정비사업 공개 자료(서울 정비사업 추진현황·서울플랜+·국토부 전국 통합·부산·인천·대구)에서 '${clip(a.zone, 30)}'을(를) 찾지 못했어요 — 이름이 다르게 올라 있을 수 있어 시·도와 구 이름을 붙이거나 다른 이름으로 다시 찾아 주세요` }, src: [{ t: '서울시 정비사업 추진현황(서울 열린데이터광장)', url: 'https://data.seoul.go.kr/dataList/OA-22856/F/1/datasetView.do' }, { t: '국토교통부 전국 도시정비사업 통합 데이터(공공데이터포털 15160169)', url: 'https://www.data.go.kr/data/15160169/fileData.do' }] };
    }
    const rows = zones.map(z => {
      const h = (z.h || []).slice().sort((x, y) => String(x[1]).localeCompare(String(y[1])));
      const cur = h.filter(x => +x[0] === +z.st).pop(), at = cur ? cur[1] : '';
      const left = Object.keys(ST).map(Number).filter(k => k > (+z.st || 0) && k >= 3).sort((x, y) => x - y).map(k => ST[k]);
      const sp = R && R.speed ? R.speed(z, D) : null;
      const mvx = R && R.mv ? R.mv(z, D) : null;
      return {
        name: z.n, gu: z.gn, dong: z.umd || '', type: TY[z.t] || z.t, stage: `${ST[z.st] || z.sn || ''}(${z.st}단계 — 착공은 10단계)`, since: at ? ymKo(at) : '',
        left: left.length ? left.join(' → ') : '착공 단계',
        history: h.map(x => `${ST[x[0]] || x[0]} ${ymKo(x[1])}`).join(' · '),
        households: z.old || z.new ? `기존 ${z.old ? n0(z.old) + '가구' : '자료 없음'} → 계획 ${z.new ? n0(z.new) + '세대' : '자료 없음'}` : '',
        startEst: sp ? [sp.head, sp.mine, sp.badge === 'ok' ? '(과거로 돌아가 맞혀 본 기록이 기준을 넘은 예상)' : sp.badge === 'ref' ? '(참고용 — 과거 맞힌 기록이 기준 미달)' : ''].filter(Boolean).join(' ') : '',
        nearNew: (z.nb || []).slice(0, 3).map(n => `${n.n}(${n.by}년 입주, ${n.b}, 약 ${n.km}km)`),
        jeonse: mvx && mvx.rows && mvx.rows.length ? mvx.rows.slice(0, 3).map(r => `${r.dong} 전세 1년 ${r.line}`) : [],
        href: `villa/z/${encodeURIComponent(z.id)}/`
      };
    });
    /* 일부만 서울 자료에 있으면('한남3구역, 광주 방림삼일') 나머지는 전국 목록에서 */
    let stv = zones.map(z => +z.st || 0), xsrc = [], miss2 = miss;
    if (miss.length) {
      const J = await extIndex(E), X = J ? zonesOfExt(miss.join(', '), J._z) : null;
      if (X && X.zones.length) { const xr = await extRows(X.zones, E, J); xr.forEach((r, i) => { r.src.forEach(s => { if (!xsrc.some(x => x.url === s.url)) xsrc.push(s); }); const o = Object.assign({}, r); delete o._d; delete o.src; rows.push(o); stv.push(+X.zones[i].st || 0); }); miss2 = X.miss; }
    }
    const by = rows.slice().sort((x, y) => stv[rows.indexOf(y)] - stv[rows.indexOf(x)]);
    const head = rows.length === 1 ? `${rows[0].name}(${rows[0].gu}) — 지금 ${rows[0].stage}${rows[0].since ? `, ${rows[0].since}부터` : ''}`
      : `${rows.length}개 구역 진행 단계: ` + rows.map(r => `${r.name} ${String(r.stage).replace(/\(.*$/, '')}`).join(' · ') + ` — 가장 앞선 곳 ${by[0].name}`;
    const basis = rows.map(r => `${r.name}(${r.gu} ${r.dong}, ${r.type}): ${r.stage}${r.since ? ` ${r.since}부터` : ''}${r.left ? ' · 남은 단계 ' + r.left : ''}${r.households ? ' · ' + r.households : ''}${r.startEst ? ' · ' + clip(r.startEst, 220) : ''}`);
    return { ok: true, value: { head, zones: rows, miss: miss2, note: '단계·날짜는 서울시 정비사업 추진현황 자료 그대로예요. 최근 고시가 늦게 반영될 수 있어 계약 전 토지이음·구청 고시로 확인하세요. 착공 예상은 과거 비슷한 구역 기준의 참고값이에요.' + (xsrc.length ? ' ' + EXT_NOTE : ''), links: rows.slice(0, 2).map(r => ({ t: `${r.name} 구역 정보(단계 이력·지도)`, href: r.href })).concat([{ t: '재개발·재건축 구역 지도', href: 'villa/zone/' }]) },
      basis, asOf: D.asof ? `서울시 정비사업 추진현황 ${ymKo(D.asof)} 자료` : '', assume: ['단계 이력은 원자료 날짜 그대로 — 분담금·사업성·시세는 이 자료에 없어요'],
      src: [{ t: '서울시 정비사업 추진현황(서울 열린데이터광장 OA-22856)', url: 'https://data.seoul.go.kr/dataList/OA-22856/F/1/datasetView.do' }].concat(xsrc),
      links: rows.slice(0, 2).map(r => ({ t: `${r.name} 구역 정보(단계 이력·지도)`, href: r.href })).concat([{ t: '재개발·재건축 구역 지도', href: 'villa/zone/' }]) };
  }

  /* ---------- ⑥ 재건축·재개발 투자 가치 어림(redev_value) — 대표 12/16 16:02
     '현재 시세랑 추가 분담금을 계산하면 총투자금이 나오잖아. 같은 구 신축급(없으면 가까운 신축)이 얼마 정도니 이 아파트는 완공 뒤 얼마 정도 될 가능성이 있다.
      그래서 어떤 아파트가 더 투자 가치가 있을 가능성이 높다고 본다 — 이런 기능.'
     자료: 구역(redev/zones.json — 단계·기존/계획 가구·가까운 신축 nb·착공 예상 speed) + 단지 실거래(price/{구}.json units — 화면 내 집 시세와 같은 bandSummary·lastDeal)
     + 취득세(tax-engine acqTax). 분담금은 사업 구조 어림(가정은 모두 assume·basis 에) — '추정'. 미래 상승률은 넣지 않음(지금 가격 수준 기준). 자료 없는 단지는 nodata. ---------- */
  const PY_ = 3.3058;
  /* 기본 가정(바꿀 때는 출처와 함께) — 공사비: 서울 재건축 최근 시공 계약·입찰가(3.3㎡당) */
  /* 공개 분담금·조합원 분양가(대표 12/16 18:45·21:04 — 은마 한 곳이 아니라 모든 재건축·재개발에): assets/redev-contrib-data.js(구역 id 로 찾음)
     구조 어림보다 우선. 상태(확정·조합 추정·보도 추정)·기준일·출처를 함께 보여 줌. 1년 넘은 자료는 '오래된 추정' */
  const RCD = () => root.JDJ_REDEV_CONTRIB || req('./redev-contrib-data.js');
  const RV = {
    cost: [950, 1000, 1150],      // 만 원/3.3㎡ — 낮음: 목동 6·8·10·12·13단지 950~990만 원, 중간: 목동 4단지 1,010만 원(뉴시스 2026.9.14), 높음: 압구정 2·3·5구역 1,103~1,167만 원·여의도 대교 1,120만 원(뉴시스 2026.9.14·더팩트 2025.7.17)
    gfa: [1.6, 1.8, 2.0],         // 공사 연면적 ÷ 공급면적(지하 주차장·공용 시설 포함) — 목동 4단지 연면적 53만 6,434㎡ ÷ 2,436세대 = 세대당 약 220㎡(전용 84㎡ 공급 112㎡의 약 2배)
    etc: [0.25, 0.30, 0.35],      // 공사비 밖 사업비(설계·감리·금융 이자·이주비 이자·보상·세금·조합 운영) 비율 가정
    sale: [0.85, 0.78, 0.70],     // 일반분양가 = 비교 신축 시세의 몇 %(분양가상한제 지역은 더 낮을 수 있음)
    supply: 0.75,                 // 전용률(전용 ÷ 공급) — 공급면적 = 전용 ÷ 0.75 근사
    appr: 0.7,                    // 대지지분 반영 때만: 평균 권리가액 ≈ 지금 시세의 70%(감정평가액은 보통 시세보다 낮음) 가정
    build: [3, 4],                // 착공 → 완공(입주) 공사 기간(년)
    newYear: 2015,                // 비교 신축: 이 해 이후 준공(가까운 신축 자료 nb 가 없을 때 — 첫 실거래 해로 근사)
    /* 재건축 구조 어림 보정(docs/redev-contrib-calibration.md · node tools/redev-contrib-calib.js): 공개 분담금 4곳(은마·개포주공6,7·압구정2·4)과 견주면
       중간 가정은 46~80% 낮고 '높음' 가정이 가장 가까움(공개값 ÷ 높음 중앙값 1.05) → 가운데 = 높음 가정 × c, 위아래 = 중앙 오차 ±err%. 재개발은 견줄 곳이 1곳뿐이라 보정 안 함 */
    rb: { c: 1.05, err: 16, n: 4 },
    /* 가구 수 자료가 없는 구역(서울 밖·서울플랜+만 있는 구역 등)의 넓은 범위 어림: 계획 세대 ÷ 기존 가구(조합원) 비율 [많음, 보통, 적음]
       — 서울 정비사업 추진현황(2026년 6월 기준 616곳) 중 두 값이 다 있는 구역의 하위 20%·가운데·상위 20%(재건축 145곳 1.31·1.54·1.86배, 재개발·도시정비형·단독주택 재건축 258곳 1.04·1.43·2.48배) */
    ratio: { rb: [1.86, 1.54, 1.31], rd: [2.48, 1.43, 1.04] }
  };
  /* 대표 12/17 03:19 ②: 공개값 없는 구역 어림 — 표 머리말·첫 문단에 크게 */
  const EST_BANNER = '집예보 어림(추정·참고용) — 감정평가·관리처분 뒤 크게 달라질 수 있어요';
  const RV_SRC = [{ t: '뉴시스 2026.9.14 — 목동 재건축 공사비도 3.3㎡당 1000만원 시대(목동 4단지 1,010만 원·압구정 1,103~1,167만 원)', url: 'https://newsis.com/view/NISX20260914_0003788928' },
    { t: '더팩트 2025.7.17 — 강남 재건축 3.3㎡당 공사비 1000만원 훌쩍(여의도 대교 1,120만 원·압구정2 1,150만 원)', url: 'https://news.tf.co.kr/read/economy/2224932.htm' }];
  const eok = m => { if (m == null || !isFinite(m)) return ''; if (Math.abs(m) < 10000) return (m < 0 ? '−' : '') + Math.round(Math.abs(m)).toLocaleString('ko-KR') + '만';   /* 1억 아래는 만 원(12/23 운영 '취득세 어림 0억') */ const v = Math.round(m / 1000) / 10; return (v < 0 ? '−' : '') + Math.abs(v).toFixed(1).replace(/\.0$/, '') + '억'; };
  const eokS = m => (m > 0 ? '+' : '') + eok(m);
  const eok2 = m => (Math.round(m / 100) / 100).toFixed(2) + '억';
  /** 낮음~높음(중간) — 한쪽 가정이 계산 불가면 되는 값만 이름 붙여서 */
  const rng = (a, b, mid, f) => { f = f || eok;
    if (a == null && b == null) return mid != null ? `중간 ${f(mid)}(낮음·높음 가정은 계산 불가)` : '계산 불가';
    if (a == null || b == null) return [a != null ? `낮음 ${f(a)}` : '', mid != null ? `중간 ${f(mid)}` : '', b != null ? `높음 ${f(b)}` : ''].filter(Boolean).join(' · ') + `(${a == null ? '낮음' : '높음'} 가정은 계산 불가)`;
    return f(a) === f(b) ? f(a) : `${f(a)}~${f(b)}${mid != null ? `(중간 ${f(mid)})` : ''}`; };
  /** '31억'·'31.5억'·'31억 5천'·'31억 5,000만'·'5천만'·'315000만'·'315000' → 만 원 */
  function manOf(s) {
    s = String(s || '').replace(/\s+/g, '');
    let m = /(\d+(?:\.\d+)?)억(?:(\d{1,4}(?:,\d{3})?)(천만|천|만)?)?/.exec(s);
    if (m) { let v = parseFloat(m[1]) * 10000; if (m[2]) { const n = +m[2].replace(/,/g, ''); v += m[3] === '천' || m[3] === '천만' ? n * 1000 : (!m[3] && n < 10 ? n * 1000 : n); } return Math.round(v); }
    m = /(\d+(?:,\d{3})*)(천만|천|만)/.exec(s); if (m) { const n = +m[1].replace(/,/g, ''); return m[2] === '만' ? n : n * 1000; }
    m = /(\d{4,})/.exec(s.replace(/,/g, '')); return m ? +m[1] : 0;
  }
  /** 'A 31억, B 38억' → [{name, v}] */
  function namedMoneys(s) {
    /* 금액은 끝부분('잠실주공5 38억'의 5는 이름) */
    const MR = /(\d+(?:\.\d+)?\s*억(?:\s*\d{1,4}(?:,\d{3})?\s*(?:천만|천|만)?)?|\d[\d,]*\s*(?:천만|천|만)|\d{4,}|\d{1,3}(?:,\d{3})+)\s*(?:원)?\s*(?:정도|쯤|에)?\s*$/;
    return String(s || '').split(/\s*[,/|·]\s*(?=[^\d\s])|\s+(?:그리고|및)\s+/).map(p => { const m = MR.exec(p); return m && m.index > 0 ? { name: p.slice(0, m.index).replace(/\s*(은|는|이|가|을|를|도|매수가|시세|가격|분담금|:)\s*$/g, '').trim(), v: manOf(m[1]) } : null; }).filter(x => x && x.name && x.v > 0);
  }
  const zKey = s => zNorm(s).replace(/단지/g, '').toLowerCase();
  /** 구역 이름 ↔ 사용자가 말한 이름(값 붙이기용) — 정규화 이름이 서로 포함, 또는 앞 두 글자·숫자가 같음 */
  function nameHit(said, zname, part) {
    const a = zKey(said), b = zKey(zname), c = zKey(part || '');
    if (!a) return false;
    if (a === b || a === c || (b && (b.indexOf(a) >= 0 || a.indexOf(b) >= 0)) || (c && (c.indexOf(a) >= 0 || a.indexOf(c) >= 0))) return true;
    const dg = x => (x.match(/\d+/g) || []).join('|');
    return a.slice(0, 2) === b.slice(0, 2) && dg(a) === dg(b);
  }
  /** 구역 → 단지 실거래 행(같은 구 파일에서 이름이 맞는 단지 — '잠실주공5단지' ↔ '주공아파트 5단지', '은마아파트' ↔ '은마') */
  async function danjiOfZone(z, part, units, E) {
    /* 어느 단지인지는 redev_pick 과 같은 규칙 하나로(asst-redev-pick aptMatch — 공식 주소의 동·지번/단지 번호가 맞는 단지만, 가릴 수 없으면 시세 없음 · engine #333 12/28) */
    const RP = root.JDJ_REDEVPICK || req('./asst-redev-pick.js'); if (!RP || !RP.aptMatch) return null;
    let d0 = null; try { d0 = E && E.loadAux ? await E.loadAux('redev/zone/' + z.id) : null; } catch (e) { d0 = null; }
    const ad = RP.addrOf(d0 && d0.addr && d0.addr.v), dong = ad.dong || z.umd || '', lots = ad.lots;
    let rows = RP.aptMatch(units, z.g, dong, z.n, lots);
    if (!rows.length && E && E.findDanji && dong) {   // 단지 찾기(화면 ask.js) — 이름이 많이 달라도 공식 주소의 동·지번과 같은 단지일 때만
      let r = null; try { r = await E.findDanji(part); } catch (e) { r = null; }
      const d = r && (r.pick || ((r.cands || []).length === 1 ? r.cands[0] : null));
      if (d && d.code === z.g && lots.length) rows = (units || []).filter(u => u && u[0] === d.code && u[2] === d.apt && u[1] === dong && lots.indexOf(RP.lotKey(u[8])) >= 0);
    }
    if (!rows.length) return null;
    const g = new Map(); rows.forEach(u => { const k = u[1] + '|' + u[2] + '|' + u[8]; if (!g.has(k)) g.set(k, []); g.get(k).push(u); });
    const best = [...g.values()].sort((x, y) => y.reduce((s, u) => s + (+u[5] || 0), 0) - x.reduce((s, u) => s + (+u[5] || 0), 0))[0];
    return { d: { code: best[0][0], dong: best[0][1], apt: best[0][2], jibun: String(best[0][8] || '') }, rows: best };
  }
  /** 평형 한 줄 시세: 대표값(3개월 5건부터, 아니면 최근 1년), 1년에도 없으면 마지막 실거래 — 화면 내 집 시세와 같은 함수 */
  function bandNow(u, E, units) {
    const M = E && E.M; if (!M || !M.bandSummary) return null;
    let sm = null; try { sm = M.bandSummary(u, E.months || [], units); } catch (e) { sm = null; }
    if (sm && sm.price > 0) return { price: sm.price, ppy: sm.ppy, at: String(sm.at || ''), last: false, cnt12: sm.cnt12, basis: sm.basis, src: sm.src };
    const ld = M.lastDeal ? M.lastDeal(u, E.months || []) : null;
    return ld && ld.price > 0 && ld.real ? { price: ld.price, ppy: ld.ppy || Math.round(ld.price / u[4] * PY_), at: String(ld.at || ''), last: true, cnt12: 0 } : null;
  }
  const monthsAgo = (ym, today) => { const a = String(ym || ''), b = String(today || '').replace(/-/g, ''); return a.length >= 6 && b.length >= 6 ? (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(4, 6) - +a.slice(4, 6)) : 99; };
  /** 비교 신축 2~3곳: 구역 자료의 가까운 신축(nb) → 없으면 같은 구 첫 실거래 2015년 이후 84㎡대(가까운 순 — 위치 자료가 있을 때) */
  async function newComps(z, me, E) {
    const out = [], today = E.today, PICK = '84㎡대';
    const take = (u, meta, U) => { const b = bandNow(u, E, U); if (!b || !(b.ppy > 0) || monthsAgo(b.at, today) > 13) return false; out.push(Object.assign({ name: u[2], dong: u[1], code: u[0], jibun: String(u[8] || ''), band: u[3], area: u[4], ppy: b.ppy, price: b.price, at: b.at, last: b.last }, meta)); return true; };
    for (const n of (z.nb || []).slice(0, 4)) {
      if (out.length >= 3) break;
      let us = []; try { us = await E.loadUnits(n.g); } catch (e) { us = []; }
      const rows = (us || []).filter(u => u && u[0] === n.g && u[2] === n.n && (!n.j || String(u[8]) === String(n.j)));
      const u = rows.find(x => x[3] === (n.b || PICK)) || rows.find(x => x[3] === PICK);
      if (u && +u[4] >= 45) take(u, { by: n.by, km: n.km, how: 'nb' }, us);   // 40㎡ 이하 소형(도시형 생활주택 등)은 같은 급 비교가 아님(12/28 월계 '장위지웰에스테이트 4.2억')
    }
    if (out.length >= 2) return out;
    let us = []; try { us = await E.loadUnits(z.g); } catch (e) { us = []; }
    const cand = (us || []).filter(u => u && u[0] === z.g && u[3] === PICK && (+u[5] || 0) >= 3 && u[12] && /^\d{6}$/.test(String(u[12].f || '')) && +String(u[12].f).slice(0, 4) >= RV.newYear
      && !(me && u[2] === me.apt && u[1] === me.dong) && !out.some(o => o.name === u[2] && o.dong === u[1]));
    let xyz = z.pt && z.pt.length >= 2 ? z.pt : null;
    const xs = await Promise.all(cand.map(async u => { let xy = null; if (xyz && E.future && E.future.xyOf) { try { xy = await E.future.xyOf({ code: u[0], dong: u[1], jibun: String(u[8] || '') }); } catch (e) { xy = null; } } return { u, km: xy ? KM(xy, xyz) : null }; }));
    const anyXy = xs.some(x => x.km != null);
    xs.sort((p, q) => anyXy ? ((p.km == null ? 99 : p.km) - (q.km == null ? 99 : q.km)) : ((+q.u[5] || 0) - (+p.u[5] || 0)));
    /* 위치 자료가 있으면 3km 안 먼저(2곳 안 되면 가까운 순 그대로) · 작은 단지·나홀로 아파트처럼 값이 동떨어진 곳(가장 비싼 곳의 70% 미만)은 뺌 */
    const near = anyXy ? xs.filter(x => x.km != null && x.km <= 3) : xs, pool0 = [];
    for (const x of (near.length >= 2 ? near : xs).slice(0, 8)) { const b = bandNow(x.u, E, us); if (b && b.ppy > 0 && monthsAgo(b.at, today) <= 13) pool0.push(x); }
    const ppyOf = x => bandNow(x.u, E, us).ppy, top = Math.max(0, ...pool0.map(ppyOf), ...out.map(o => o.ppy));
    for (const x of pool0) { if (out.length >= 3) break; if (ppyOf(x) < top * 0.7) continue; take(x.u, { by: +String(x.u[12].f).slice(0, 4), byApprox: true, km: x.km != null ? Math.round(x.km * 10) / 10 : null, how: 'gu' }, us); }
    return out;
  }
  /** 완공 예상: 착공 예상(redev-core speed 의 연도 sp.y, 없으면 같은 유형 과거 구역의 '지금 단계 → 착공' 기간) + 공사 3~4년 */
  function doneOf(z, D, today) {
    const y0 = +String(today || '').slice(0, 4) || 2026, ST = D.stages || {}, h = (z.h || []).slice().sort((a, b) => String(a[1]).localeCompare(String(b[1])));
    const st10 = h.find(x => +x[0] === 10);
    if (st10) { const y = +String(st10[1]).slice(0, 4); return { lo: y + RV.build[0], hi: y + RV.build[1], how: `착공 ${ymKo(st10[1])}(원자료) + 공사 ${RV.build[0]}~${RV.build[1]}년`, ok: true }; }
    const sp = z.sp;
    if (sp && sp.y) return { lo: sp.y[0] + RV.build[0], hi: sp.y[1] + RV.build[1], how: `착공 예상 ${sp.y[0] === sp.y[1] ? sp.y[0] : sp.y[0] + '~' + sp.y[1]}년(과거 비슷한 구역 흐름 — ${sp.ok ? '맞힌 기록 있음' : '참고용'}) + 공사 ${RV.build[0]}~${RV.build[1]}년`, ok: true };
    if (z.t === 'nt' || z.x || z.noSp) return null;   // 서울 밖: 과거 착공 기간 통계(서울 자료)를 쓰지 않음
    const cur = h.filter(x => +x[0] === +z.st).pop(), at = cur ? String(cur[1]) : '';
    const add = (ym, mo) => { const y = +ym.slice(0, 4), m = +ym.slice(4, 6) - 1 + mo; return y + Math.floor(m / 12); };
    const g = D.speed && D.speed[`${z.st}|${z.t === 'dd' ? 'rd' : z.t}|`];
    if (g && at && g.p20 != null && (g.p80 != null || g.p50 != null)) {
      const lo = Math.max(add(at, g.p20), y0), hi = Math.max(add(at, g.p80 != null ? g.p80 : g.p50), lo);
      if (monthsAgo(at, today) <= (g.p80 != null ? g.p80 : g.p50)) return { lo: lo + RV.build[0], hi: hi + RV.build[1], how: `${ST[z.st] || ''}(${ymKo(at)}) 뒤 착공까지 과거 같은 유형 구역 보통 ${Math.round(g.p20 / 12 * 10) / 10}~${Math.round((g.p80 != null ? g.p80 : g.p50) / 12 * 10) / 10}년(${g.n + g.nc}곳 기준 — 참고용) + 공사 ${RV.build[0]}~${RV.build[1]}년`, ok: true };
    }
    /* 지금 단계 기준 자료가 없으면: 다음 단계(예 사업시행인가)부터의 가장 짧은 기간으로 '이르면 ○년 이후'만 */
    const nk = Object.keys(D.speed || {}).map(k => k.split('|')).filter(k => k[1] === (z.t === 'dd' ? 'rd' : z.t) && !k[2] && +k[0] > +z.st).sort((a, b) => +a[0] - +b[0])[0];
    const g2 = nk && D.speed[nk.join('|')];
    if (g2 && g2.p20 != null) return { lo: y0 + Math.ceil(g2.p20 / 12) + RV.build[0], hi: null, how: `아직 ${ST[g2.from] || ''} 전 — 그 뒤 착공까지 과거 같은 유형 구역 빨라도 ${Math.round(g2.p20 / 12 * 10) / 10}년(참고용) + 공사 ${RV.build[0]}년이라 이르면 이때 이후`, ok: false };
    return null;
  }
  async function redevValue(a, E) {
    const D = await aux(E, 'redev/zones');
    if (!D || !Array.isArray(D.z)) return { ok: false, why: 'nodata', value: { note: '재개발·재건축 구역 자료를 불러오지 못했어요' } };
    const parts = String(a.zones || '').split(PART_RE).map(s => s.trim()).filter(Boolean).slice(0, 4);
    if (!parts.length) return { ok: false, why: 'need', need: ['zones'] };
    const priceL = namedMoneys(a.prices), contribL = namedMoneys(a.contribs);
    const newA = +a.new_area > 0 ? +a.new_area : 84, userCost = +a.cost > 0 ? +a.cost : 0;
    const T = E && E.T, today = String(E.today || '');
    const items = [];
    for (let pi = 0; pi < parts.length; pi++) {
      const part = parts[pi], sm = SIDO_RE.exec(part), outside = sm && SIDO_FULL[sm[1]] !== '서울특별시';
      let zs = outside ? [] : zonesOf(part, D.z).zones, z = zs[0], ext = null, extSrc = [];
      /* 서울 616곳 자료에 없으면 전국·소규모 목록(redev/zone/index.json)에서 — 지방 구역도 어림(12/17 전국 조합 시험) */
      if (!z) { const J = await extIndex(E), X = J ? zonesOfExt(part, J._z) : null; if (X && X.zones.length && !X.list) { ext = X.zones[0]; zs = X.zones; extSrc = srcOfDetail(null, J, ext); } }
      const noEstT = ext ? (NO_EST_T[ext.t] || NO_EST_RE.test(ext.n)) : z ? NO_EST_RE.test(z.n) : NO_EST_RE.test(part);
      if (noEstT) { const tn = ext ? (X_TYPES[ext.t] || ext.t) : ((NO_EST_RE.exec((z && z.n) || part) || [''])[0]);
        items.push({ said: part, name: ext ? ext.n : z ? z.n : '', ok: false, why: 'type', note: `${ext ? ext.n : z ? z.n : `'${clip(part, 20)}'`}${tn ? `(${tn})` : ''}은(는) 소규모·리모델링·지역주택조합 같은 사업이라 재건축·재개발 구조 어림이 맞지 않아 이 유형은 어림 미제공이에요 — 조합 공지(추정 분담금·관리처분계획)를 확인하세요` }); continue; }
      if (!z && !ext) { items.push({ said: part, ok: false, why: 'nodata', note: `'${clip(part, 20)}'은(는) 서울·전국 정비사업 추진현황 공개 자료(재개발·재건축 구역 자료)에 없어 어림하지 않았어요` }); continue; }
      if (ext) {
        const d = await extDetail(E, ext), bz = (d && d.biz) || {};
        if (d) extSrc = srcOfDetail(d, null, ext);
        z = { id: ext.id, g: ext.g || '', gn: ext.gn || '', n: ext.n, umd: '', t: ext.t === 're' || ext.t === 'pr' ? 'rd' : ext.t, st: ext.lv, sn: ext.sn, h: ((d && d.hist) || []).filter(h => h && h.lv && h.ym).map(h => [h.lv, String(h.ym)]),
          old: bz.old_hh ? +bz.old_hh.v || 0 : 0, new: bz.hh ? +bz.hh.v || 0 : 0, pt: ext.pt || null, noSp: ext.sido !== '서울특별시', sido: ext.sido };
        if (!z.g && z.gn) { const IX = await ixOf(E), R0 = regionOf({ region: `${ext.sido} ${ext.gn}` }, E, IX); if (R0 && /^\d{5}$/.test(R0.code || '')) z.g = R0.code; }
      }
      const it = { said: part, name: z.n, gu: ext && ext.sido !== '서울특별시' ? `${SIDO_SHORT(ext.sido)} ${z.gn}`.trim() : z.gn, dong: z.umd || '', type: ext ? (X_TYPES[ext.t] || ext.t) : (D.types || {})[z.t] || z.t, stage: `${(D.stages || {})[z.st] || z.sn || ''}`, old: z.old || 0, new: z.new || 0, zid: z.id, notes: [], extSrc };
      if (zs.length > 1) it.notes.push(`'${part}'에 맞는 구역이 ${zs.length}곳이라 가장 앞선 ${z.n}으로 계산했어요`);
      const R_ = RCD(), KE = R_ && a.known !== 'n' ? R_.find(z.id, z.n) : null, kLab = KE ? R_.label(KE, today) : '';
      const kMp = KE ? R_.mpOf(KE, newA) : null;
      const kMpS = kMp ? `공개된 조합원 분양가 전용 ${kMp.area}㎡ ${kMp.lo === kMp.hi ? eok(kMp.lo) : eok(kMp.lo) + '~' + eok(kMp.hi)}(${kLab})${KE.ratio ? ` · 비례율 ${KE.ratio}%` : ''} — 내 분담금 ≈ 조합원 분양가 − 내 권리가액(감정가${KE.ratio ? ` × ${KE.ratio}%` : ' × 비례율'})` : '';
      /* 1) 지금 시세 */
      let units = []; try { units = await E.loadUnits(z.g); } catch (e) { units = []; }
      const dj = await danjiOfZone(z, part, units, E);
      let band = null, now = null;
      if (dj) { band = dj.rows.slice().sort((x, y) => (+y[5] || 0) - (+x[5] || 0))[0]; now = bandNow(band, E, units); }
      const pSaid = priceL.find(x => nameHit(x.name, z.n, part)) || (parts.length === 1 && +a.price > 0 ? { v: +a.price } : null);
      if (!pSaid && parts.length > 1 && +a.price > 0 && !priceL.length && pi === 0) it.notes.push('매수가가 하나뿐이라 어느 단지 값인지 몰라 실거래 시세로 계산했어요 — prices 에 "단지 금액"으로 각각 알려 주세요');
      if (pSaid) { it.price = pSaid.v; it.priceHow = a.price_said === 'n' && !priceL.length ? '앞 조회의 후보 진입가(사용자가 말한 값 아님)' : '말씀하신 매수가'; }
      else if (now) { it.price = now.price; it.priceHow = `${band[3]}(전용 ${band[4]}㎡) ${now.last ? `마지막 실거래 달(${ymKo(now.at)}) 중간값` : `실거래 ${now.basis || '가운데값'}`}`; }
      if (dj) { it.danji = dj.d; it.band = band ? band[3] : ''; it.area = band ? band[4] : 0; }
      if (!(it.price > 0)) { const kx = KE ? [kMpS, KE.avg > 0 ? `공개된 평균 분담금 ${eok(KE.avg)}(${kLab})` : ''].filter(Boolean).join(' · ') : '';
        if (kx) it.knownSrc = KE.src;
        items.push(Object.assign(it, { ok: false, why: 'nodata', note: `${z.n}은(는) 아파트 실거래 자료가 없어 지금 시세를 몰라요 — 매수가를 알려 주시면 계산해요${kx ? ` (참고: ${kx})` : ''}` })); continue; }
      /* 2) 비교 신축 → 완공 뒤 예상 가치(지금 가격 수준) */
      const comps = await newComps(z, dj && dj.d, E);
      if (!comps.length) { items.push(Object.assign(it, { ok: false, why: 'nodata', note: `${z.gn}에서 최근 1년 안 84㎡대 실거래가 있는 비교 신축을 찾지 못해 완공 뒤 가치를 어림하지 않았어요` })); continue; }
      const ppys = comps.map(c => c.ppy).sort((x, y) => x - y), pMid = ppys.length % 2 ? ppys[(ppys.length - 1) / 2] : Math.round((ppys[ppys.length / 2 - 1] + ppys[ppys.length / 2]) / 2);
      const val = p => Math.round(p * newA / PY_ / 100) * 100;
      if (comps.every(c => c.km != null && c.km > 1.5)) it.notes.push(`가까운(1.5km 안) 신축이 없어 ${comps.map(c => c.name).join('·')}(${comps.map(c => c.km + 'km').join('·')})와 견줬어요 — 입지 차이만큼 완공 뒤 가치가 낮게 잡혔을 수 있어요`);
      it.comps = comps; it.value = { lo: val(ppys[0]), mid: val(pMid), hi: val(ppys[ppys.length - 1]) };
      /* 비교 신축 믿을 만한지(12/16 — 잠실주공5단지를 2km 밖 23~28억 단지와 견줘 '완공 뒤 22~28억·차익 −23억'이라는 엉뚱한 값이 나온 것):
         가까운(1.5km 안) 신축이 하나도 없거나, 비교 신축의 3.3㎡당 값이 지금 이 낡은 단지보다 싸면(같은 급 생활권이 아님) 완공 뒤 가치·차익을 보류 */
      const ownPpy = it.area > 0 ? it.price * PY_ / it.area : 0, far = comps.every(c => c.km != null && c.km > 1.5);
      if (far || (ownPpy > 0 && pMid < ownPpy * 0.95)) { it.noVal = far ? 'far' : 'cheap'; it.value = { lo: null, mid: null, hi: null };
        it.notes.push(far ? '같은 생활권(1.5km 안) 신축이 없어 완공 뒤 가치·차익은 계산하지 않았어요 — 비교할 단지를 말씀해 주시면 그 단지 기준으로 계산해요' : `가까운 신축(${comps.map(c => c.name).join('·')})의 3.3㎡당 값이 지금 이 단지보다 낮아 같은 급 비교가 아니라고 보고 완공 뒤 가치·차익은 계산하지 않았어요 — 비교할 단지를 말씀해 주시면 그 기준으로 계산해요`); }
      /* 3) 분담금 */
      const cSaid = contribL.find(x => nameHit(x.name, z.n, part)) || (parts.length === 1 && a.contrib != null && +a.contrib > 0 ? { v: +a.contrib } : null);
      const supPy = newA / RV.supply / PY_;
      /* 공개값(구역 id) — 말한 분담금·공사비·대지지분이 있으면 그 값으로 구조 어림. 기존 면적 ±5㎡ 안이면 같은 평형 */
      const useKn = KE && !cSaid && !userCost && !(+a.land > 0), kp = useKn ? R_.pick(KE, it.area || 0, newA) : null, kAvg = useKn && !kp && KE.avg > 0 ? KE.avg : null;
      if (KE && KE.rcp && !cSaid) { it.rcp = KE.rcp; it.knownSrc = KE.src; }
      if (kMpS) { it.mp = kMp; it.mpS = kMpS; it.knownSrc = KE.src; }
      if (cSaid) { it.contrib = { lo: cSaid.v, mid: cSaid.v, hi: cSaid.v, said: true }; }
      else if (kp || kAvg != null) { const v = kp ? kp.v : kAvg; it.contrib = { lo: v, mid: v, hi: v, known: true, refund: !!(kp && kp.refund), label: kLab }; it.knownSrc = KE.src;
        it.notes.push(`분담금은 ${kLab} 값이에요(${kp ? (kp.key.indexOf('*>') === 0 ? `평형 무관 → 새 ${kp.key.slice(2)}㎡` : `기존 ${kp.key.replace('>', '㎡ → 새 ')}㎡`) + (kp.refund ? ' — 돌려받는 돈' : '') : '평균 조합원'}${KE.cost ? `, 공사비 3.3㎡당 ${n0(KE.cost)}만 원 반영` : ''}${KE.status !== 'final' ? ' — 공사비가 오르면 더 늘 수 있어요' : ''})${KE.note ? ` · ${clip(KE.note, 140)}` : ''}`); }
      else if (it.old > 0 && it.new > 0) {
        const gen = Math.max(0, it.new - it.old);
        const sc = [0, 1, 2].map(i => {
          const cost = userCost || RV.cost[i], unitCost = supPy * RV.gfa[i] * cost * (1 + RV.etc[i]);
          const genP = val(i === 0 ? ppys[ppys.length - 1] : i === 1 ? pMid : ppys[0]) * RV.sale[i];
          let c = (it.new * unitCost - gen * genP) / it.old;
          return { c, cost, unitCost, genP };
        });
        /* 대지지분(평)을 말했고 구역 경계가 있으면: 평균 대지지분(구역 면적 ÷ 기존 가구 — 거친 근사)과 견줘 권리가액 차이만큼 더하거나 뺌 */
        let landAdj = 0;
        if (+a.land > 0 && parts.length === 1 && z.poly && z.poly.length) {
          const ar = polyM2(z.poly), avg = ar > 0 ? ar / it.old / PY_ : 0;
          if (avg > 0) { landAdj = Math.round((1 - (+a.land) / avg) * it.price * RV.appr); it.land = { said: +a.land, avg: Math.round(avg * 10) / 10, adj: landAdj }; }
        }
        it.contrib = { lo: null, mid: null, hi: null, sc };
        const cal = z.t === 'rb' && sc[2].c > 0 ? RV.rb : null;   // 말한 공사비도 같은 보정(높음 가정의 연면적·사업비·일반분양가에 그 공사비)
        if (cal) { const b = sc[2].c * cal.c; [['lo', 1 - cal.err / 100], ['mid', 1], ['hi', 1 + cal.err / 100]].forEach(([k, f]) => { const v = b * f + landAdj; it.contrib[k] = v > 0 ? Math.round(v / 100) * 100 : null; }); it.contrib.err = cal.err; it.contrib.cal = 1; }
        else ['lo', 'mid', 'hi'].forEach((k, i) => { const v = sc[i].c + landAdj; it.contrib[k] = v > 0 ? Math.round(v / 100) * 100 : null; });
        if (it.contrib.lo == null && it.contrib.mid == null && it.contrib.hi == null) it.contribNote = '가정대로면 일반분양 수익이 공사비보다 커서 음수(돌려받음)가 나와 의미 있는 값이 아니에요 — 분양가상한제·임대주택 몫으로 실제 일반분양 수익은 더 작을 수 있어 계산 불가로 둬요';
      }
      else {
        /* 대표 12/17 03:19 ②: 공개값·가구 수 자료가 없는 구역도 넓은 범위로 어림 — 계획 ÷ 기존 가구 비율을 같은 유형의 흔한 범위(RV.ratio)로 두고,
           비율 3개 × 공사비·일반분양가 가정 3개 모든 조합의 가장 낮은 값 ~ 가장 높은 값(가운데 = 중간 가정 × 중간 비율) */
        const ra = RV.ratio[z.t === 'rb' ? 'rb' : 'rd'], all = [];
        const sc = [0, 1, 2].map(i => { const cost = userCost || RV.cost[i], unitCost = supPy * RV.gfa[i] * cost * (1 + RV.etc[i]), genP = val(i === 0 ? ppys[ppys.length - 1] : i === 1 ? pMid : ppys[0]) * RV.sale[i];
          ra.forEach(r => all.push(r * unitCost - (r - 1) * genP)); return { c: ra[1] * unitCost - (ra[1] - 1) * genP, cost, unitCost, genP }; });
        const lo = Math.min(...all), hi = Math.max(...all), md = sc[1].c, rd = v => v > 0 ? Math.round(v / 100) * 100 : null;
        it.contrib = { lo: rd(lo), mid: md > 0 ? rd(md) : null, hi: rd(hi), sc, wide: 1 };
        if (it.contrib.lo == null && it.contrib.hi != null) it.contrib.lo = 0;   // 낮은 쪽이 돌려받는 값이면 0부터(넓은 범위)
        if (it.contrib.hi == null) it.contribNote = '가정대로면 일반분양 수익이 공사비보다 커서 분담금이 0 이하로 나와 의미 있는 값이 아니에요 — 계산 불가로 둬요';
        it.notes.push(`기존·계획 가구 수 자료가 없어 계획 ÷ 기존 가구 비율을 서울 ${z.t === 'rb' ? '재건축' : '재개발'} 구역 하위 20%~상위 20%인 ${ra[2]}~${ra[0]}배로 두고 공사비·일반분양가 가정까지 모두 조합한 넓은 범위예요 — 조합 공지가 나오면 그 값으로 다시 계산하세요`);
      }
      /* 이상값 점검(대표 12/28 16:36 · engine #333 ChatGPT 07:39Z 정정 — '분담금 > 시세'만으로는 숨기거나 상한을 두지 않음, 공식값과 모델 추정을 구분):
         모델 추정이 기준 산식과 어긋날 때만 '이상값'으로 숫자를 쓰지 않음 — 일반분양가를 정하는 비교 신축이 같은 급이 아니면(noVal: 가까운 신축 없음·이 단지보다 3.3㎡당 값이 낮음) 그 신축 값으로 낸 분담금도 근거가 맞지 않음.
         모델 추정이 시세 이상이면 숫자는 그대로 두고 왜 클 수 있는지·공식 추정 확인을 함께(늘어나는 세대가 적으면 실제로도 큼) */
      if (it.contrib && !it.contrib.said && !it.contrib.known && (it.contrib.lo != null || it.contrib.mid != null || it.contrib.hi != null)) {
        const c0 = it.contrib.mid != null ? it.contrib.mid : it.contrib.lo != null ? it.contrib.lo : it.contrib.hi;
        if (it.noVal) { it.contrib = { lo: null, mid: null, hi: null, held: 1 }; it.heldWhy = `이상값 — 일반분양가 기준으로 쓸 같은 급 비교 신축이 없어(${it.noVal === 'far' ? '1.5km 안 신축 없음' : '가까운 신축의 3.3㎡당 값이 이 단지보다 낮음'}) 분담금 모델 추정의 근거가 맞지 않아요`; it.contribNote = `${it.heldWhy}. 조합 추정 분담금(관리처분계획·조합 공지)이나 비교할 신축을 알려 주시면 그 기준으로 다시 계산해요`; }
        else if (c0 >= it.price) { it.bigC = 1; it.notes.push(`분담금 모델 추정(가운데 ${eok(c0)})이 지금 시세(${eok(it.price)})보다 커요 — 계획 세대가 기존보다 ${it.new > 0 && it.old > 0 ? Math.round((it.new / it.old - 1) * 100) + '%' : '조금'}만 늘어 일반분양 몫이 작으면 실제로도 이렇게 클 수 있어요. 공식 조합 추정이 아니니 관리처분계획·조합 공지의 추정 분담금으로 꼭 확인하세요`); }
      }
      /* 4) 취득세(무주택 → 1주택 일반 세율) */
      if (T && T.acqTax) { try { const r = T.acqTax({ price: it.price * 1e4, houses: 1, adj: false, over85: (it.area || 0) > 85 }); it.tax = Math.round(r.total / 1e4); it.taxRate = r.rate; } catch (e) { it.tax = null; } }
      const tax = it.tax || 0, C = it.contrib;
      const rcpV = it.rcp ? it.rcp.avg : 0;   // 재건축부담금 예정액(평균) — 감경 전 값이라 높은 쪽에만 더함, 중간은 절반(장기보유 감경 반영 어림)
      it.total = { lo: C.lo != null ? it.price + C.lo + tax : null, mid: C.mid != null ? it.price + C.mid + tax + Math.round(rcpV / 2 / 100) * 100 : null, hi: C.hi != null ? it.price + C.hi + tax + rcpV : null };
      /* 5) 예상 차익(낮음 = 가치 낮은 쪽 − 총투자금 높은 쪽) */
      it.gain = it.noVal ? { lo: null, mid: null, hi: null } : { lo: it.total.hi != null ? it.value.lo - it.total.hi : null, mid: it.total.mid != null ? it.value.mid - it.total.mid : null, hi: it.total.lo != null ? it.value.hi - it.total.lo : null };
      it.done = doneOf(z, D, today);
      if (it.done && it.done.ok && it.done.hi && it.gain.mid != null && it.total.mid > 0) {
        const yrs = ((it.done.lo + it.done.hi) / 2) - (+today.slice(0, 4) || 2026) + 0.5;
        if (yrs > 0) { it.years = Math.round(yrs * 10) / 10; it.annual = Math.round((Math.pow(Math.max(0.01, it.value.mid / it.total.mid), 1 / yrs) - 1) * 1000) / 10; }
      }
      it.ok = true; items.push(it);
    }
    const kLabOf = y => { const R_ = RCD(), e = R_ && R_.find(y.zid, y.name); return e ? R_.label(e, today) : ''; };
    const good = items.filter(x => x.ok), cols = items.map(x => x.ok ? x.name.replace(/아파트$/, '') : x.said);
    if (!good.length) return { ok: false, why: 'nodata', value: { cols, items: items.map(x => ({ said: x.said, name: x.name || '', why: x.why, note: x.note })), noEst: items.some(x => x.why === 'type') ? 1 : 0, note: items.map(x => x.note).filter(Boolean).join(' / ') }, src: [{ t: '서울시 정비사업 추진현황(서울 열린데이터광장 OA-22856)', url: 'https://data.seoul.go.kr/dataList/OA-22856/F/1/datasetView.do' }].concat(items.reduce((o, x) => o.concat((x.knownSrc || []).map(k => ({ t: `${k.t}${k.date ? ` (${k.date})` : ''}`, url: k.url })), x.extSrc || []), [])) };
    const totS = y => y.contrib && y.contrib.held ? '계산 안 함(분담금 이상값)' : rng(y.total.lo, y.total.hi, y.total.mid);
    const cell = (x, f) => x.ok ? f(x) : x.why === 'type' ? '어림 미제공(조합 공지 확인)' : (x.note ? '자료 없음' : '');
    const compS = x => x.comps.map(c => `${c.name} ${eok(c.price)}(3.3㎡당 ${eok2(c.ppy)} · ${c.byApprox ? `첫 거래 ${c.by}년` : `${c.by}년 입주`}${c.km != null ? ` · ${c.km}km` : ''})`).join(' / ');
    const rows = [
      ['현재 시세'].concat(items.map(x => cell(x, y => `${eok(y.price)}${y.priceHow === '말씀하신 매수가' ? '(말씀하신 값)' : y.band ? `(${y.band} 실거래)` : ''}`))),
      ['분담금 어림(추정·참고용)'].concat(items.map(x => cell(x, y => y.contrib.held ? '이상값 — 숫자 안 씀(아래 이유)' : y.contrib.said ? `${eok(y.contrib.mid)}(말씀하신 값)` : y.contrib.known ? `${y.contrib.refund ? '환급 ' + eok(-y.contrib.mid) : eok(y.contrib.mid)}(${y.contrib.label})` : '모델 추정 ' + rng(y.contrib.lo, y.contrib.hi, y.contrib.mid) + (y.bigC ? '(시세보다 큼 — 공식 조합 추정 확인)' : '') + (y.contrib.wide ? '(집예보 어림 — 가구 수 자료가 없어 넓은 범위)' : y.contrib.cal ? `(구조 어림 — 과거 공개값 ${RV.rb.n}곳 대비 오차 ±${RV.rb.err}%)` : y.contrib.sc ? '(구조 어림 — 공개값과 견줘 보정하지 않은 값)' : '')))),
      ...(items.some(x => x.ok && x.mp) ? [['조합원 분양가(공개값)'].concat(items.map(x => cell(x, y => y.mp ? `전용 ${y.mp.area}㎡ ${y.mp.lo === y.mp.hi ? eok(y.mp.lo) : eok(y.mp.lo) + '~' + eok(y.mp.hi)}(${kLabOf(y)})` : '자료 없음')))] : []),
      ...(items.some(x => x.ok && x.rcp) ? [['재건축부담금 예정액(평균·감경 전)'].concat(items.map(x => cell(x, y => y.rcp ? `${eok(y.rcp.avg)}(${ymKo(String(y.rcp.asOf || '').replace(/-/g, '').slice(0, 6))} 예정액 — 확정 아님)` : '자료 없음')))] : []),
      ['취득세 어림'].concat(items.map(x => cell(x, y => y.tax != null ? eok(y.tax) : '생략'))),
      ['총투자금'].concat(items.map(x => cell(x, y => totS(y)))),
      ['비교 신축(84㎡대)'].concat(items.map(x => cell(x, compS))),
      [`완공 뒤 예상 가치(전용 ${newA}㎡, 지금 가격 기준)`].concat(items.map(x => cell(x, y => y.noVal ? '보류(같은 급 신축 없음)' : rng(y.value.lo, y.value.hi, y.value.mid)))),
      ['예상 차익(추정)'].concat(items.map(x => cell(x, y => y.noVal || y.contrib.held ? '보류' : rng(y.gain.lo, y.gain.hi, y.gain.mid, eokS)))),
      ['완공 예상'].concat(items.map(x => cell(x, y => !y.done ? '알 수 없음' : y.done.hi ? `${y.done.lo}~${y.done.hi}년 무렵(참고)` : `이르면 ${y.done.lo}년 이후`))),
      ['연 환산(참고)'].concat(items.map(x => cell(x, y => y.annual != null ? `연 ${y.annual > 0 ? '+' : y.annual < 0 ? '−' : ''}${Math.abs(y.annual)}%(약 ${y.years}년)` : '기간 몰라 생략')))
    ];
    let head;
    const cmp = good.filter(x => x.gain.mid != null);
    if (good.length && good.every(x => x.contrib.held)) head = good.map(x => `${cols[items.indexOf(x)]}: 지금 시세 ${eok(x.price)}(${x.priceHow})`).join(' · ') + ` — 분담금·총투자금은 계산하지 않았어요(${good[0].heldWhy}). 조합 추정 분담금을 알려 주시면 그 값으로 계산해요`;
    else if (good.length === 1 && good[0].noVal) { const x = good[0]; head = `${cols[items.indexOf(x)]} 어림(추정): 총투자금 ${rng(x.total.lo, x.total.hi, x.total.mid)} — 같은 급 비교 신축이 없어 완공 뒤 가치·차익은 보류했어요(비교할 단지를 말씀해 주시면 계산해요)`; }
    else if (good.length === 1) {
      const x = good[0];
      head = `${cols[items.indexOf(x)]} 어림(추정): 총투자금 ${rng(x.total.lo, x.total.hi, x.total.mid)} → 완공 뒤 지금 가격 기준 ${rng(x.value.lo, x.value.hi, x.value.mid)}, 예상 차익 ${rng(x.gain.lo, x.gain.hi, x.gain.mid, eokS)} — 가정이 바뀌면 달라져요`;
    } else if (cmp.length >= 2) {
      const s = cmp.slice().sort((p, q) => q.gain.mid - p.gain.mid), A = s[0], B = s[1], nm = x => cols[items.indexOf(x)];
      const dy = A.done && B.done && A.done.hi && B.done.hi ? (A.done.lo + A.done.hi) / 2 - (B.done.lo + B.done.hi) / 2 : null;
      head = `어림으로는 ${nm(A)}가 차익 여지가 더 커 보여요(중간 가정 차익 ${s.map(x => `${nm(x)} ${eokS(x.gain.mid)}`).join(' · ')}${dy != null && Math.abs(dy) >= 1 ? ` · 완공은 ${dy < 0 ? nm(A) : nm(B)}가 ${Math.round(Math.abs(dy))}년쯤 빠를 전망` : ''}) — 공사비·일반분양가 같은 가정이 바뀌면 달라져요`;
      if (s.every(x => x.gain.mid < 0)) head = `어림으로는 두 곳 모두 지금 가격 기준 차익이 마이너스예요 — 그중 ${nm(A)}가 덜 불리해 보여요(중간 가정 ${s.map(x => `${nm(x)} ${eokS(x.gain.mid)}`).join(' · ')}). 앞으로 신축 값이 오르는 만큼은 넣지 않은 값이에요`;
    } else if (good.some(x => x.noVal)) head = `같은 급 비교 신축이 없는 곳(${good.filter(x => x.noVal).map(x => cols[items.indexOf(x)]).join('·')})이 있어 차익을 나란히 견주지 않았어요 — 총투자금: ${good.map(x => `${cols[items.indexOf(x)]} ${totS(x)}`).join(' · ')}. 비교할 신축을 말씀해 주시면 그 기준으로 계산해요`;
    else head = `분담금을 어림할 수 없는 곳이 있어 차익을 나란히 견주지 못했어요 — ${good.map(x => `${cols[items.indexOf(x)]} 총투자금 ${totS(x)}`).join(' · ')}`;
    /* 공개값(조합·보도)도 말씀하신 값도 아닌 어림이 하나라도 있으면 첫 문단·표 머리말에 크게(대표 12/17 03:19 ②) */
    const estAny = good.some(x => x.contrib && !x.contrib.said && !x.contrib.known && (x.contrib.lo != null || x.contrib.mid != null || x.contrib.hi != null));
    if (estAny) head = `⚠ ${EST_BANNER}. ${head}`;
    const basis = [];
    good.forEach(x => {
      const nm = cols[items.indexOf(x)], c = x.contrib;
      if (c.held) basis.push(`${nm}: 현재 시세 ${eok(x.price)}(${x.priceHow}) · 분담금 ${x.heldWhy}`); else basis.push(`${nm}: 현재 시세 ${eok(x.price)}(${x.priceHow}) + 분담금 ${c.said ? eok(c.mid) + '(말씀하신 값)' : c.known ? `${c.refund ? '환급 ' + eok(-c.mid) : eok(c.mid)}(${c.label})` : rng(c.lo, c.hi, c.mid) + '(추정)'} + 취득세 ${x.tax != null ? eok(x.tax) : '생략'} = 총투자금 ${rng(x.total.lo, x.total.hi, x.total.mid)}`);
      basis.push(`${nm} 비교 신축(${x.comps[0].how === 'nb' ? '구역 가까운 신축' : `같은 구 ${RV.newYear}년 이후 첫 실거래 단지${x.comps.some(cc => cc.km != null) ? '·가까운 순' : ''}`}): ${x.comps.map(cc => `${cc.name} ${cc.band} ${eok(cc.price)}(3.3㎡당 ${eok2(cc.ppy)}, ${ymKo(cc.at)}${cc.last ? ' 마지막 거래' : ''})`).join(' · ')} → 전용 ${newA}㎡ 환산 ${rng(x.value.lo, x.value.hi, x.value.mid)}`);
      if (!c.said && c.sc && c.cal) basis.push(`${nm} 분담금 보정: 과거 공개 분담금 ${RV.rb.n}곳(은마·개포주공6,7·압구정2·4구역)과 견주면 중간 가정이 크게 낮고 높음 가정이 가장 가까워, 높음 가정 × ${RV.rb.c}를 가운데로 위아래 ±${RV.rb.err}%(중앙 오차)로 잡았어요`);
      if (!c.said && c.sc && !c.wide) basis.push(`${nm} 분담금 구조(평균 조합원·모두 전용 ${newA}㎡ 받는다고 볼 때): [계획 ${n0(x.new)}세대 × 세대당 공사·사업비 ${c.sc.map(s => eok(s.unitCost)).join('/')} − 일반분양 ${n0(Math.max(0, x.new - x.old))}세대 × 일반분양가 ${c.sc.map(s => eok(s.genP)).join('/')}] ÷ 기존 ${n0(x.old)}가구${x.land ? ` + 대지지분 보정 ${eokS(x.land.adj)}(말씀하신 ${x.land.said}평 · 구역 평균 약 ${x.land.avg}평)` : ''} (낮음/중간/높음)`);
      if (!c.said && c.sc && c.wide) basis.push(`${nm} 분담금 넓은 범위(평균 조합원·전용 ${newA}㎡ 기준): 기존 1가구당 [계획÷기존 비율 r × 세대당 공사·사업비 ${c.sc.map(s => eok(s.unitCost)).join('/')} − (r − 1) × 일반분양가 ${c.sc.map(s => eok(s.genP)).join('/')}], r = ${RV.ratio[x.type === '재건축' ? 'rb' : 'rd'].join('/')}배 — 모든 조합의 최저~최고`);
      if (x.contribNote && !c.held) basis.push(`${nm}: ${x.contribNote}`);
      if (x.mpS) basis.push(`${nm}: ${x.mpS}`);
      if (x.done) basis.push(`${nm} 완공 예상: ${x.done.how}`);
    });
    const assume = [
      `분담금은 추정이에요 — 공사비 3.3㎡당 ${userCost ? n0(userCost) + '만 원(말씀하신 값)' : RV.cost.map(n0).join('/') + '만 원(낮음/중간/높음 — 서울 재건축 최근 시공 계약·입찰가)'}, 공사 연면적 = 공급면적 × ${RV.gfa.join('/')}배(지하 주차장·공용 포함), 공급면적 = 전용 ÷ ${RV.supply}, 기타 사업비 ${RV.etc.map(r => Math.round(r * 100)).join('/')}%, 일반분양가 = 비교 신축 시세의 ${RV.sale.map(r => Math.round(r * 100)).join('/')}%`,
      a.land > 0 && parts.length === 1 ? `대지지분 보정: 평균 권리가액 ≈ 지금 시세의 ${Math.round(RV.appr * 100)}%, 구역 평균 대지지분 = 구역 경계 면적 ÷ 기존 가구(거친 근사)` : '개인별 권리가액(감정평가) 차이는 반영하지 않은 평균 조합원 기준이에요 — 감정평가 뒤 크게 달라져요(대지지분이 평균보다 크면 분담금이 줄어요)',
      ...(good.some(x => x.contrib && x.contrib.cal) ? [`재건축 분담금 어림은 과거 공개 분담금 ${RV.rb.n}곳과 견줘 보정했어요(높음 가정 × ${RV.rb.c}를 가운데로 — 과거 공개값 ${RV.rb.n}곳 대비 오차 ±${RV.rb.err}%${RV.rb.n < 20 ? `, 다만 견준 곳이 ${RV.rb.n}곳뿐이라 단지에 따라 훨씬 크게 어긋날 수 있어요(한 곳은 +66%) — 참고용` : ''})`] : []),
      ...(good.some(x => x.contrib && x.contrib.known) ? ['공개된 분담금(조합 공고·관리처분·보도)이 있는 곳은 그 값을 썼어요 — 확정이 아니면 공사비·분양가에 따라 바뀌어요'] : []),
      '완공 뒤 가치는 지금 비교 신축 가격 수준 그대로예요(앞으로 오르내림은 넣지 않았어요)',
      ...(good.some(x => x.rcp) ? ['재건축부담금 예정액은 감경 전 평균 — 총투자금 높음엔 그대로, 중간엔 절반(1세대 1주택 장기보유 감경 어림)을 더했어요'] : []),
      '취득세는 무주택자가 1주택으로 살 때 일반 세율이에요(집이 이미 있으면 훨씬 커요) · 보유세·대출 이자·이주비 이자는 빼고 계산했어요',
      '계획 세대 중 공공임대(싼 값에 넘김)·분양가상한제가 있으면 일반분양 수익이 더 작아 분담금이 늘어요'
    ].concat(good.reduce((o, x) => o.concat(x.notes.map(n => `${cols[items.indexOf(x)]}: ${n}`)), []), a.assume ? [`가정(대화): ${clip(a.assume, 120)}`] : []);
    const src = [{ t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }, { t: '서울시 정비사업 추진현황(서울 열린데이터광장 OA-22856)', url: 'https://data.seoul.go.kr/dataList/OA-22856/F/1/datasetView.do' }].concat(RV_SRC, [{ t: '지방세법 제11조(취득세 세율)', url: 'https://www.law.go.kr/법령/지방세법' }]);
    items.forEach(x => (x.extSrc || []).forEach(k => { if (!src.some(s0 => s0.url === k.url)) src.push(k); }));
    items.forEach(x => { (x.knownSrc || []).forEach(k => { if (!src.some(s0 => s0.url === k.url)) src.push({ t: `${k.t}${k.date ? ` (${k.date})` : ''}`, url: k.url }); }); if (x.ok && x.rcp && x.rcp.src) [].concat(x.rcp.src).forEach(k => { if (!src.some(s0 => s0.url === k.url)) src.push({ t: `${k.t}${k.date ? ` (${k.date})` : ''}`, url: k.url }); }); });
    const links = good.slice(0, 2).map(x => ({ t: `${x.name} 구역 정보(단계·착공 예상)`, href: `villa/z/${encodeURIComponent(x.zid)}/` })).concat([{ t: '재개발 분담금 계산기', href: 'villa/calc/' }]);
    const asOfM = good.map(x => x.comps.map(c => c.at)).reduce((p, q) => p.concat(q), []).concat(good.map(x => x.danji ? '' : '')).filter(Boolean).sort().pop();
    const tnote = `가정(추정): 공사비 3.3㎡당 ${userCost ? n0(userCost) + '만 원' : RV.cost.map(n0).join('/') + '만 원'} · 기타 사업비 ${RV.etc.map(r => Math.round(r * 100)).join('/')}% · 일반분양가 신축 시세의 ${RV.sale.map(r => Math.round(r * 100)).join('/')}%(낮음/중간/높음) · 평균 조합원 기준 · 신축 가격은 지금 수준 그대로 — 자세히는 '기준·출처 보기'`;
    return { ok: true, value: { head, cols, rows, tnote, cap: estAny ? `재건축·재개발 투자 어림 — ⚠ ${EST_BANNER}` : '재건축·재개발 투자 어림 — 추정, 가정은 아래', estAny: estAny ? 1 : 0, newArea: newA,
      items: items.map(x => x.ok ? { name: x.name, gu: x.gu, stage: x.stage, price: x.price, priceHow: x.priceHow, contrib: { lo: x.contrib.lo, mid: x.contrib.mid, hi: x.contrib.hi, held: x.contrib.held ? x.heldWhy : undefined, said: !!x.contrib.said, known: !!x.contrib.known, refund: !!x.contrib.refund, label: x.contrib.label || '', err: x.contrib.err || null, cal: !!x.contrib.cal, wide: !!x.contrib.wide }, mp: x.mp || null, tax: x.tax, total: x.total, value: x.value, gain: x.gain, comps: x.comps.map(c => ({ name: c.name, band: c.band, price: c.price, ppy: c.ppy, at: c.at, by: c.by, km: c.km })), done: x.done ? { lo: x.done.lo, hi: x.done.hi } : null, annual: x.annual, years: x.years, notes: x.notes } : { said: x.said, name: x.name || '', why: x.why || 'nodata', note: x.note }),
      note: (estAny ? `⚠ ${EST_BANNER}. ` : '') + '분담금·차익은 사업 구조로 낸 어림(추정)이라 확정 수익이 아니에요. 조합 공식 추정 분담금·감정평가가 나오면 그 값으로 다시 계산하세요.', links },
      basis: basis.slice(0, 12), asOf: [asOfM ? `실거래 ${ymKo(asOfM)}까지` : '', D.asof ? `서울시 정비사업 추진현황 ${ymKo(D.asof)} 자료` : '', T && T.AS_OF ? `세법 기준일 ${T.AS_OF}` : ''].filter(Boolean).join(' · '),
      assume, src, links };
  }
  /** 구역 경계(경도·위도 다각형 여럿) → ㎡ */
  function polyM2(poly) {
    let s = 0;
    (poly || []).forEach(p => { if (!p || p.length < 3) return; const lat0 = p[0][1] * Math.PI / 180, kx = 111320 * Math.cos(lat0), ky = 110540; let a = 0; for (let i = 0; i < p.length - 1; i++) a += p[i][0] * kx * p[i + 1][1] * ky - p[i + 1][0] * kx * p[i][1] * ky; s += Math.abs(a) / 2; });
    return s;
  }

  /* 내 비서 화면 loadAux 가 받는 공개 파일(허용 목록 — 이 밖은 부르지 않음) */
  const AUX_RE = /^(region\/hmap|places\/near|bmap\/\d{5}|price_recent\/\d{5}|poi\/s\d\d|s\d\d_xy|region\/s\d\d|fac\/s\d\d|factors|trackrecord|evidence|supply|rail|devproj|newbuild|lh\/notices|brief\/\d{5}|brief\/wk\/\d{5}|redev\/zones|redev\/zone\/index|redev\/zone\/[0-9A-Za-z_가-힣]{1,80}|chungyak\/index|chungyak\/notices|chungyak\/rates|air\/now|subway\/ride|temp\/index|weekly\/latest|life\/s\d\d|chungyak\/special|rent\/kk|silv\/\d{5}\/(?:index|\d{4})|chungyak\/scores\/s\d{1,2}|villa\/(?:h\/)?\d{5}|villa\/index|land\/\d{5}|price\/\d{5}|supply\/\d{5}|offi\/\d{5}|house\/\d{5}|comm\/\d{5}|presale\/(?:index|\d{5})|rent\/(?:[vod]\/)?\d{5}|silv\/index|tx\/index|tx\/(?:house|hrent|villa|comm|bldg|indu|land|apt|offi|rent|vrent|orent)\/\d{5})$/;   // tx/<종류>/<구>: 원자료 전체 연도별 파일 색인(대표 12/24 23:37 '시군구 전체 검색을 최근 30건으로 제한한 이유' — 비서도 검색 화면과 같은 전체 자료, 연도 파일은 trade-list txUrl) · calc #411 최근 거래 목록: price·offi·house·comm·presale·rent(v·o) 구 파일 · brief: 지역 집값 흐름(price_trend, 12/16) · redev/zones: 구역 단계(redev_zone, 12/16) · redev/zone/index·{id}: 전국·소규모 구역(12/17)
  const API = { futureValue, planExtra, regionPlans, regionCodes, supplyRank, supplyInfo, regionPulse, danjiFacility, redevZone, redevValue, zonesOfExt, placeOf, EST_BANNER, manOf, namedMoneys, RV, zonesOf, regionOf, unitOf, sidOf, devCase, devFact, SAY, AUX_RE, MIN_CASES };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ADATA = API;
})(typeof window !== 'undefined' ? window : globalThis);
