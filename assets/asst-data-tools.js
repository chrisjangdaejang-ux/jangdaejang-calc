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
     danji_facility: 단지 시설(fac/sNN.json — K-apt: 주차·세대당 주차·CCTV·승강기·전기차 충전기·주민 시설 — assets/fac-view.js 와 같은 자료)
   E(자료 창구 — 내 비서 화면 HYE): loadAux(p) 공개 파일(허용 목록) · loadSido(sid) 단지 파일 units · loadNR('rent','index') · ix/ixP index.json · G(지역 이름) · future.xyOf(단지 좌표) · today
   돌려주는 모양: { ok, value{…, links}, basis[], asOf, assume[], src[{t,url}], links[] } · 자료 없음은 { ok:false, why:'nodata', value:{note} } — 숫자를 지어내지 않음.
   브라우저 window.JDJ_ADATA, node require 둘 다. 시험: node tools/ai-data-tools-test.js */
(function (root) {
  'use strict';
  const req = p => { try { return typeof require === 'function' ? require(p) : null; } catch (e) { return null; } };
  const MC = () => root.JDJ_MINE || req('./mine-core.js');
  const PLW = () => root.JDJ_PLAIN || (req('./plain-words.js') || null) || root.JDJ_PLAIN;
  const FXC = () => root.JDJ_FX || req('./factors-core.js');
  const TRC = () => root.JDJ_TREC || req('./trackrec-core.js');
  const n0 = v => Math.round(+v || 0).toLocaleString('ko-KR');
  const r1 = v => (Math.round(Math.abs(+v) * 10) / 10).toFixed(1).replace(/\.0$/, '');
  const sg = v => (v > 0 ? '+' : v < 0 ? '−' : '') + r1(v);
  const ymKo = ym => { const s = String(ym || '').replace(/[^0-9]/g, ''); return s.length >= 6 ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월` : s.length === 4 ? `${s}년` : ''; };
  const ymdKo = v => { const s = String(v || '').replace(/[^0-9]/g, ''); return s.length >= 8 ? `${s.slice(0, 4)}.${+s.slice(4, 6)}.${+s.slice(6, 8)}` : ymKo(s); };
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
      let hit = Object.keys(IX.sgg).filter(c => { const n = nm(c); return n && (t.indexOf(n) >= 0 || n.split(/(?=[가-힣]+구$)/).pop() === t); });
      /* '강남구' 안에 '남구'(부산·대구·울산)도 들어 있어 여럿이 잡힘 → 이름이 글 끝과 똑같은 것을 먼저, 같은 이름 구가 여러 시·도면 글의 시·도, 없으면 서울(12/16 실제 AI 시험) */
      if (hit.length > 1) { const ex = hit.filter(c => t === nm(c) || t.slice(-nm(c).length) === nm(c) && !hit.some(d => d !== c && nm(d).length > nm(c).length && t.indexOf(nm(d)) >= 0)); if (ex.length) hit = ex; }
      if (hit.length > 1) { const sd0 = (IX.sido || []).find(s => s.short && t.indexOf(s.short) >= 0); const by = sd0 ? hit.filter(c => IX.sgg[c].sido === sd0.name) : hit.filter(c => /^서울/.test(IX.sgg[c].sido || '')); if (by.length === 1) hit = by; }
      if (hit.length === 1) return { code: hit[0], name: IX.sgg[hit[0]].name, sido: IX.sgg[hit[0]].sido };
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
    const d = a.danji, IX = await ixOf(E);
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
    const any = (v.move && v.move.gu) || (v.newbuild && v.newbuild.n) || v.lh.length;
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
    const spHeld = heldOf(await aux(E, 'factors'), ['spa', 'sps', 'spm']);
    if (spHeld) { v.historyNote = `대규모 공급이 주변 집값에 준 영향은 검증 보류 중이라 숫자로 말하지 않아요 — ${spHeld}`; basis.push(v.historyNote); }
    else if (SP && SP.summary) Object.keys(SP.summary).forEach(k => { const s = SP.summary[k]; if (s && s.n18 >= MIN_CASES && s.after18 != null) v.history.push(`과거 공공택지·신도시 ${s.n18}곳: ${s.label} 뒤 1년 반 동안 인근 단지가 비교 지역보다 평균 ${sg(s.after18)}%p`); });
    if (v.history.length) basis.push(v.history.join(' · ') + ' — ' + SAY.past);
    const any = (v.move && v.move.n) || (v.newbuild && v.newbuild.n) || v.lh.length || v.zones.length;
    if (!any) return { ok: false, why: 'nodata', value: Object.assign(v, { note: `${R.name}에서 확인된 입주 예정·신축 현장·LH 공고가 자료에 없어요` }), basis, asOf: asOf.join(' · '), src };
    v.head = `${R.name} 공급 — 입주 예정 ${v.move ? n0(v.move.total) + '세대' : '자료 없음'} · 신축 현장 ${v.newbuild ? v.newbuild.n + '곳' : '자료 없음'} · LH 공고 ${v.lh.length}건`;
    return { ok: true, value: v, basis, asOf: asOf.join(' · '), assume: ['입주 예정은 청약홈 공고분만, 신축 현장은 인허가 기록만이라 서로 겹치거나 빠질 수 있어요', v.history.length ? SAY.past : ''].filter(Boolean), src, links: v.links };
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
  function zonesOf(q, ZS) {
    const parts = String(q || '').split(/\s*(?:,|·|\/|\||\bvs\.?\b|와\s|과\s|랑\s|하고\s|및\s|그리고\s)\s*/i).map(s => s.trim()).filter(Boolean), out = [], seen = {}, miss = [];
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
      miss.push(p);
    });
    return { zones: out, miss };
  }
  async function redevZone(a, E) {
    const D = await aux(E, 'redev/zones'), R = RDC();
    if (!D || !Array.isArray(D.z)) return { ok: false, why: 'nodata', value: { note: '재개발·재건축 구역 자료를 불러오지 못했어요' } };
    const { zones, miss } = zonesOf(a.zone, D.z), ST = D.stages || (R && R.STAGES) || {}, TY = D.types || {};
    if (!zones.length) {
      const k = zNorm(a.zone).replace(/\d.*$/, '').slice(0, 2), alts = k ? D.z.filter(z => zNorm(z.n).indexOf(k) === 0).slice(0, 6).map(z => `${z.n}(${z.gn})`) : [];
      return { ok: false, why: 'notfound', value: { q: a.zone, alts, note: `서울시 정비사업 추진현황에서 '${clip(a.zone, 30)}'을(를) 찾지 못했어요 — 서울 밖 구역이나 이름이 다른 구역은 이 자료에 없어요` }, src: [{ t: '서울시 정비사업 추진현황(서울 열린데이터광장)', url: 'https://data.seoul.go.kr/dataList/OA-22856/F/1/datasetView.do' }] };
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
    const by = rows.slice().sort((x, y) => (+(zones[rows.indexOf(y)].st) || 0) - (+(zones[rows.indexOf(x)].st) || 0));
    const head = rows.length === 1 ? `${rows[0].name}(${rows[0].gu}) — 지금 ${rows[0].stage}${rows[0].since ? `, ${rows[0].since}부터` : ''}`
      : `${rows.length}개 구역 진행 단계: ` + rows.map(r => `${r.name} ${(ST[zones[rows.indexOf(r)].st] || '')}`).join(' · ') + ` — 가장 앞선 곳 ${by[0].name}`;
    const basis = rows.map(r => `${r.name}(${r.gu} ${r.dong}, ${r.type}): ${r.stage}${r.since ? ` ${r.since}부터` : ''} · 남은 단계 ${r.left}${r.households ? ' · ' + r.households : ''}${r.startEst ? ' · ' + clip(r.startEst, 220) : ''}`);
    return { ok: true, value: { head, zones: rows, miss, note: '단계·날짜는 서울시 정비사업 추진현황 자료 그대로예요. 최근 고시가 늦게 반영될 수 있어 계약 전 토지이음·구청 고시로 확인하세요. 착공 예상은 과거 비슷한 구역 기준의 참고값이에요.', links: rows.slice(0, 2).map(r => ({ t: `${r.name} 구역 정보(단계 이력·지도)`, href: r.href })).concat([{ t: '재개발·재건축 구역 지도', href: 'villa/zone/' }]) },
      basis, asOf: D.asof ? `서울시 정비사업 추진현황 ${ymKo(D.asof)} 자료` : '', assume: ['단계 이력은 원자료 날짜 그대로 — 분담금·사업성·시세는 이 자료에 없어요'],
      src: [{ t: '서울시 정비사업 추진현황(서울 열린데이터광장 OA-22856)', url: 'https://data.seoul.go.kr/dataList/OA-22856/F/1/datasetView.do' }],
      links: rows.slice(0, 2).map(r => ({ t: `${r.name} 구역 정보(단계 이력·지도)`, href: r.href })).concat([{ t: '재개발·재건축 구역 지도', href: 'villa/zone/' }]) };
  }

  /* 내 비서 화면 loadAux 가 받는 공개 파일(허용 목록 — 이 밖은 부르지 않음) */
  const AUX_RE = /^(poi\/s\d\d|s\d\d_xy|fac\/s\d\d|factors|trackrecord|evidence|supply|rail|devproj|newbuild|lh\/notices|brief\/\d{5}|brief\/wk\/\d{5}|redev\/zones)$/;   // brief: 지역 집값 흐름(price_trend, 12/16) · redev/zones: 구역 단계(redev_zone, 12/16)
  const API = { futureValue, planExtra, regionPlans, regionCodes, supplyRank, supplyInfo, danjiFacility, redevZone, zonesOf, regionOf, unitOf, sidOf, devCase, devFact, SAY, AUX_RE, MIN_CASES };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ADATA = API;
})(typeof window !== 'undefined' ? window : globalThis);
