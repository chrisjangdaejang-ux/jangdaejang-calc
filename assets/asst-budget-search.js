/* 집예보 AI 비서 '예산·통근 조건으로 단지 찾기'(budget_search) — 대표 12/15 실제 화면: '전세금 10억원으로 서울에서 제일 좋은 아파트 추천해줘' → '삼성역까지 대중교통으로 30분 거리'에
   '집예보 자료에서 후보를 찾지 못했어요'로 끝난 것(AI 가 쓸 도구가 없었음 — 규칙 상담 home_search 는 구·동 하나를 말해야 하고 통근 시간 조건이 없음).
   지역(시·도·시·군·구 여럿) 안에서 거래 종류(전세·매매·월세)·금액 상한·하한·평형·통근 조건으로 실거래 단지를 추려 줘요. 새 숫자를 지어내지 않고 공개 자료 값 정렬·거르기만:
     · 매매  — 시·도 단지 파일(data/sNN.json) 평형별 3개월 중간값(최근 거래 있는 달)·거래 건수(assets/asst-rank.js 와 같은 자료)
     · 전세·월세 — 구 전월세 파일(data/rent/{구}.json) 평형별 3개월 중간값 + 최근 6개월 계약 건수·범위(국토교통부 전월세 실거래). 시·도 전체를 찾을 땐 매매가×전세가율(단지 파일)로 먼저 거르고(어림) 실제 전월세 파일은 후보가 많은 구부터 최대 MAXGU 곳만 확인 — 확인 못 한 구는 말해요
     · 통근 — assets/asst-transit.js(역 위치 자료로 어림한 지하철+도보 시간, '추정'). 실제 길찾기 시간 자료는 없어요. 단지 위치는 공개 sNN_xy.json.
   자료 창구 E: ix(index.json) · M(mine-core) · loadSido(sd) · loadNR('rent', 구) · loadAux('poi/s00' | 's00_xy') — 화면은 비서 페이지(assistant 폴더 index.html) HYE, 시험은 tools/asst-budget-search-test.js
   돌려주는 모양: assistant-tools 와 같음 { ok, value:{head, rows[], items[], total, notes[]}, basis, asOf, assume, src, links }
   window.JDJ_BSEARCH = { run, DEAL, METRO } · node require 도 됨 */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? require(p) : null);
  const METRO = ['s00', 's03', 's08'], MAXGU = 8, TOPN = 6;
  const PLACE = { '코엑스': '삼성', '무역센터': '삼성', '테헤란로': '선릉', '여의도': '여의도', '광화문': '광화문', '시청': '시청', '판교테크노밸리': '판교', '판교': '판교', '강남': '강남', '종로': '종로3가', '을지로': '을지로입구', '성수': '성수', '마곡': '마곡', '가산디지털단지': '가산디지털단지', '구로디지털단지': '구로디지털단지', '서울숲': '서울숲', '용산': '용산', '잠실': '잠실', '서면': '서면', '해운대': '해운대', '센텀시티': '센텀시티', '동대구': '동대구', '반월당': '반월당' };
  const won = m => { m = Math.round(+m || 0); const e = Math.floor(m / 10000), r = m % 10000; return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`; };
  const ymKo = ym => { const s = String(ym || ''); return s.length >= 6 ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월` : s; };
  const med = a => { const v = a.filter(x => x > 0).sort((x, y) => x - y); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : Math.round((v[v.length / 2 - 1] + v[v.length / 2]) / 2)) : 0; };
  const ymAdd = (ym, n) => { const y = +String(ym).slice(0, 4), m = +String(ym).slice(4, 6) - 1 + n; return String(y + Math.floor(m / 12)) + String(((m % 12) + 12) % 12 + 1).padStart(2, '0'); };
  const ymDiff = (a, b) => (+String(b).slice(0, 4) - +String(a).slice(0, 4)) * 12 + (+String(b).slice(4, 6) - +String(a).slice(4, 6));
  const DEAL = { sale: '매매', jeonse: '전세', wolse: '월세' };
  const keyOf = (c, d, j, n) => [c, d, j, n].join('|');

  /** 월별 배열 [시작 칸, 값…](기준 달 m0, 마지막 달 to) → 최근 3개월 안 가장 늦은 0 아닌 값 { v, ym } | null */
  function lastIn(arr, m0, to, back) {
    if (!Array.isArray(arr) || arr.length < 2) return null;
    const st = +arr[0] || 0, N = ymDiff(m0, to) + 1;
    for (let t = N - 1; t >= Math.max(0, N - (back || 3)); t--) { const k = t - st + 1; if (k >= 1 && k < arr.length && arr[k] > 0) return { v: arr[k], ym: ymAdd(m0, t) }; }
    return null;
  }
  const sidoOfCode = (ix, c) => { const g = (ix.sgg || {})[c]; const s = g && (ix.sido || []).find(x => x.name === g.sido); return s ? s.id : ''; };

  async function run(a, E) {
    const AR = root.JDJ_ARANK || req('./asst-rank.js'), TR = root.JDJ_TRANSIT || req('./asst-transit.js'), AT = root.JDJ_ATOOLS || req('./assistant-tools.js');
    const ix = E && (E.ix || (E.ixP ? await E.ixP() : null));
    if (!AR || !TR || !ix || !E.loadSido) return { ok: false, why: 'nodata' };
    const deal = a.deal || 'jeonse', max = +a.max || 0, min = +a.min || 0;
    if (a.kind && a.kind !== 'apt') return { ok: false, why: 'nomatch', value: { head: '이 도구는 아파트만 찾아요', next: '빌라·오피스텔·상가는 nonres_rank(kind villa·offi·shop, 같은 price_min·price_max)로 지역별 실거래 예를 찾으세요.' } };
    let rg = AR.regionOf(String(a.region || '').replace(/^seoul$/i, '서울').replace(/^busan$/i, '부산'), ix);
    if (!rg) return { ok: false, why: 'need', need: ['region'], ask: { t: '어느 지역(시·도나 시·군·구)에서 찾을까요?', why: '이걸 여쭤보는 이유: 지역마다 거래된 단지와 가격이 달라서 후보가 달라져요' } };
    if (rg.kind === 'amb') return { ok: false, why: 'need', need: ['region'], ask: { t: `같은 이름의 구가 여러 시·도에 있어요. ${rg.cands.slice(0, 4).map(c => c.sido + ' ' + c.name).join(' · ')} 중 어디인가요?` } };
    const codes = rg.kind === 'sgg' ? rg.codes.slice() : Object.keys(ix.sgg || {}).filter(c => (ix.sgg[c].sido === rg.name));
    const sid = rg.id || sidoOfCode(ix, codes[0]);
    if (!sid || !codes.length) return { ok: false, why: 'nodata' };
    const codeSet = new Set(codes), months = ix.months || [], to = months[months.length - 1] || '';
    let units = null; try { units = await E.loadSido(sid); } catch (e) { units = null; }
    if (!units || !units.length) return { ok: false, why: 'nodata' };
    const notes = [], assume = [];
    const aMin = a.area ? Math.round(a.area * 0.9) : 0, aMax = a.area ? Math.round(a.area * 1.1) : 0;
    const aux = async p => { try { return E.loadAux ? await E.loadAux(p) : null; } catch (e) { return null; } };

    /* ---- ① 통근: 연결망·목적지·단지 위치 ---- */
    let net = null, F = null, XY = null, tgtName = '', cmax = 0;
    if (a.commute_to) {
      cmax = +a.commute_max || 0;
      if (!cmax) return { ok: false, why: 'need', need: ['commute_max'], ask: { t: `${a.commute_to}까지 대중교통으로 최대 몇 분 거리를 원하세요?`, why: '이걸 여쭤보는 이유: 시간 상한이 있어야 후보를 추릴 수 있어요' } };
      const docIds = (METRO.indexOf(sid) >= 0 ? METRO : [sid]);
      let docs = (await Promise.all(docIds.map(s => aux('poi/' + s)))).filter(Boolean);
      if (!docs.length) return { ok: false, why: 'nodata', value: { head: '이 지역 지하철역 위치 자료를 받지 못해 통근 시간을 계산하지 못했어요', next: '통근 조건 없이 예산·지역만으로 다시 찾거나, 지하철이 없는 지역이면 버스·자차 이동은 계산하지 않는다고 밝혀 주세요.' } };
      const want = String(a.commute_to).replace(/\s+/g, '').replace(/(까지|으로|에서|근처|부근)$/, '').replace(/역$/, '');
      const tryFind = nm => { const n = TR.build(docs); return { n, f: TR.find(n, nm) }; };
      let b = tryFind(want), nm = want;
      if (!b.f.length && PLACE[want]) { nm = PLACE[want]; b = tryFind(nm); }
      if (!b.f.length && docIds.length === 1) {   // 다른 시·도 역(예: 경기 단지에서 서울 직장)
        const more = (await Promise.all(METRO.filter(s => docIds.indexOf(s) < 0).map(s => aux('poi/' + s)))).filter(Boolean); docs = docs.concat(more); b = tryFind(nm);
      }
      if (!b.f.length) return { ok: false, why: 'need', need: ['commute_to'], ask: { t: `'${a.commute_to}'은(는) 지하철역 이름으로 찾지 못했어요. 가까운 지하철역 이름(예: 삼성역)을 알려 주세요.`, why: '이걸 여쭤보는 이유: 집예보는 지하철역 위치로 통근 시간을 어림해서, 역 이름이 있어야 계산해요' } };
      net = b.n; XY = await aux(sid + '_xy');
      const xyMap = (XY && XY.xy) || null;
      if (!xyMap) return { ok: false, why: 'nodata', value: { head: '단지 위치 자료를 받지 못해 통근 시간을 계산하지 못했어요' } };
      XY = xyMap;
      let tg = b.f;
      if (tg.length > 1) { const pts = Object.keys(XY).slice(0, 400).map(k => XY[k]), cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length; tg = tg.slice().sort((x, y) => TR.hav([cx, cy], x.xy) - TR.hav([cx, cy], y.xy)); }
      tgtName = tg[0].n + '역'; F = TR.from(net, [tg[0].i]);
      assume.push('통근 시간은 지하철+도보만 어림한 추정이에요 — ' + TR.METHOD);
    }

    /* ---- ② 후보 단지(시·도 단지 파일): 지역·위치·통근 ---- */
    const cands = new Map(); let noXy = 0, noStn = 0, farCommute = 0;
    for (const u of units) {
      if (!u || !codeSet.has(u[0])) continue;
      const k = keyOf(u[0], u[1], u[8] || '', u[2]);
      let d = cands.get(k); if (!d) { d = { k, code: u[0], dong: u[1], apt: u[2], jibun: u[8] || '', sd: sid, hh: 0, by: 0, jr: 0, bands: [] }; cands.set(k, d); }
      const x = u[9] && typeof u[9] === 'object' ? u[9] : {}; if (+x.hh > 0) d.hh = +x.hh; if (+x.by > 0) d.by = +x.by; if (+x.jr > 0) d.jr = +x.jr;
      d.bands.push(u);
    }
    for (const d of cands.values()) {
      if (!F) continue;
      const xy = XY[[d.code, d.dong, d.jibun].join('|')];
      if (!xy) { d.drop = 'xy'; noXy++; continue; }
      d.xy = xy; const c = TR.commuteAt(net, F, xy);
      if (!c) { d.drop = 'stn'; noStn++; continue; }
      d.cm = c; if (c.min > cmax) { d.drop = 'far'; farCommute++; }
    }
    const nearMiss = [];
    const pass = [...cands.values()].filter(d => !d.drop);
    const sgn = c => ((ix.sgg || {})[c] || {}).name || '';
    const mk = (d, o) => Object.assign({ code: d.code, gu: sgn(d.code), dong: d.dong, apt: d.apt, jibun: d.jibun, sd: sid, hh: d.hh, by: d.by }, o, d.cm ? { cm: d.cm } : {});
    let items = [], thin = 0, checkedGu = 0, totalGu = 0, skippedGu = [];
    const baseAt = to;

    if (deal === 'sale') {
      const M = E.M || root.JDJ_MINE || req('./mine-core.js'), last = months.length - 1;
      for (const d of pass) for (const u of d.bands) {
        if (aMin && (u[4] < aMin || u[4] > aMax)) continue;
        if (!aMin && u[4] < 40) continue;   // 전용 40㎡ 미만(원룸형·소형)은 평당가가 튀어 매매 후보에서 뺌(순위 도구 lo 와 같은 규칙) — 평형을 말하면 그대로
        const s = u[6] || [], c = M.counts(u[7]); let li = -1; for (let i = s.length - 1; i >= 0; i--) if ((c[i] || 0) > 0 && s[i] > 0) { li = i; break; }
        if (li < 0 || li < last - 11) continue;
        const price = M.toPrice(s[li], u[4]); if (!price) continue;
        const n6 = c.slice(-6).reduce((x, y) => x + y, 0), fresh = li >= last - 2 && n6 >= 2;
        const row = mk(d, { band: u[3], area: u[4], price, at: months[li], n: n6, thin: !fresh });
        if ((max && price > max) || (min && price < min)) { if (max && price <= max * 1.1 && fresh) nearMiss.push(row); continue; }
        if (!fresh) thin++; items.push(row);
      }
    } else {
      /* 전세·월세: 구 전월세 파일의 평형별 값 — 후보가 많은 구부터 최대 MAXGU 곳 */
      const jrOk = d => { if (deal !== 'jeonse' || !d.jr) return true; const top = d.bands.reduce((m, u) => { const s = u[6] || []; const v = s.length ? s[s.length - 1] : 0; return Math.max(m, v ? (E.M || root.JDJ_MINE || req('./mine-core.js')).toPrice(v, u[4]) : 0); }, 0); if (!top) return true; const est = top * d.jr; return (!max || est <= max * 1.35) && (!min || est >= min * 0.6); };
      const byGu = new Map(); for (const d of pass) if (jrOk(d)) byGu.set(d.code, (byGu.get(d.code) || 0) + 1);
      const gus = [...byGu.entries()].sort((x, y) => y[1] - x[1]).map(x => x[0]); totalGu = gus.length;
      const use = gus.slice(0, MAXGU); skippedGu = gus.slice(MAXGU).map(sgn);
      const docs = await Promise.all(use.map(g => Promise.resolve(E.loadNR ? E.loadNR('rent', g) : null).then(doc => ({ g, doc })).catch(() => ({ g, doc: null }))));
      const bad = docs.filter(x => !x.doc || !x.doc.units).map(x => sgn(x.g)); checkedGu = docs.length - bad.length; if (bad.length) skippedGu = skippedGu.concat(bad);
      for (const { g, doc } of docs) {
        if (!doc || !doc.units) continue;
        const dTo = String(doc.to || to), m0 = String(doc.m0), from6 = ymAdd(dTo, -5) + '01';
        for (const r of doc.units) {
          const d = cands.get(keyOf(g, r[0], r[3] || '', r[1])); if (!d || d.drop) continue;
          if (aMin && (r[4] < aMin || r[4] > aMax)) continue;
          if (!aMin && deal === 'jeonse' && r[4] < 40) continue;
          const cons = (Array.isArray(r[10]) ? r[10] : []).filter(x => x && String(x[0]) >= from6 && (deal === 'jeonse' ? !(x[4] > 0) : x[4] > 0));
          const val = deal === 'jeonse' ? lastIn(r[7], m0, dTo, 3) : lastIn(r[8], m0, dTo, 3), wr = deal === 'wolse' ? lastIn(r[9], m0, dTo, 3) : null;
          let price = val ? val.v : (cons.length ? med(cons.map(x => x[3])) : 0), at = val ? val.ym : (cons.length ? dTo : ''), rent = wr ? wr.v : (cons.length ? med(cons.map(x => x[4])) : 0);
          if (!price) continue;
          const deps = cons.map(x => x[3]).sort((x, y) => x - y);
          const row = mk(d, { band: r[2], area: r[4], price, at: at || dTo, n: cons.length, lo: deps[0] || 0, hi: deps[deps.length - 1] || 0, rent, thin: cons.length < 2 });
          const rmax = +a.rent_max || 0;
          const over = (max && price > max) || (min && price < min) || (deal === 'wolse' && rmax && rent > rmax);
          if (over) { if (max && price <= max * 1.1 && cons.length >= 2) nearMiss.push(row); continue; }
          if (cons.length < 2) thin++; items.push(row);
        }
      }
    }

    /* ---- ③ 정렬·정리 ---- */
    const sort = a.sort || (F ? 'best' : 'best');   // 대표 12/15 13:29·13:31: 기본은 '추천 순'(통근·넓이·예산 활용·거래 믿을 만함을 함께) — 3곳 먼저, 나머지는 단추로 순서 바꾸기
    const best = new Map();   // 단지당 한 평형(예산 상한에 가장 가까운 것) — 같은 단지 다른 평형은 '다른 평형' 줄로
    for (const r of items) { const k = keyOf(r.code, r.dong, r.jibun, r.apt), o = best.get(k); if (!o) best.set(k, Object.assign({ others: [] }, r)); else { const cur = o; const pick = (!cur.thin && r.thin) ? cur : (cur.thin && !r.thin) ? r : (r.price > cur.price ? r : cur); const lose = pick === r ? cur : r; const n = Object.assign({ others: cur.others.concat([{ band: lose.band, area: lose.area, price: lose.price }]) }, pick); best.set(k, n); } }
    const list = [...best.values()];
    const cmpP = (x, y) => (x.thin - y.thin) || (y.price - x.price) || ((x.cm ? x.cm.min : 0) - (y.cm ? y.cm.min : 0));
    /* 추천 순(best) 점수 0~100 — 통근(있으면 40%: 짧을수록) · 넓이(35%: 같은 예산에서 넓을수록) · 예산 활용(10%: 상한에 가까울수록 같은 돈으로 더 좋은 집일 가능성) · 거래 믿을 만함(15%: 최근 6개월 거래 수). 거래 적은 곳은 뒤로 */
    const span = (f) => { const v = list.map(f).filter(x => isFinite(x)); return v.length ? [Math.min(...v), Math.max(...v)] : [0, 0]; };
    const nz = (v, r, inv) => r[1] > r[0] ? (inv ? (r[1] - v) : (v - r[0])) / (r[1] - r[0]) : 1;
    const rA = span(r => +r.area || 0), rP = span(r => +r.price || 0), rN = span(r => Math.min(12, +r.n || 0)), rC = F ? span(r => r.cm ? r.cm.min : 999) : null;
    list.forEach(r => { const w = F ? [0.4, 0.35, 0.1, 0.15] : [0, 0.55, 0.2, 0.25];
      r.sc = Math.round(100 * ((F && r.cm ? w[0] * nz(r.cm.min, rC, 1) : 0) + w[1] * nz(+r.area || 0, rA) + w[2] * nz(+r.price || 0, rP) + w[3] * nz(Math.min(12, +r.n || 0), rN)) - (r.thin ? 30 : 0)); });
    const SORTS = {
      best: (x, y) => (x.thin - y.thin) || (y.sc - x.sc) || cmpP(x, y),   // 거래 적은 곳은 점수와 상관없이 뒤(12/15 회귀 재생: 강남 10억 이하에서 6개월 1건 단지가 1위)
      area: (x, y) => (x.thin - y.thin) || ((+y.area || 0) - (+x.area || 0)) || (x.price - y.price),
      cheap: (x, y) => (x.thin - y.thin) || (x.price - y.price) || ((+y.area || 0) - (+x.area || 0)),
      commute: F ? (x, y) => (x.thin - y.thin) || (x.cm.min - y.cm.min) || (y.price - x.price) : cmpP,
      trades: (x, y) => y.n - x.n || cmpP(x, y),
      price: cmpP };
    list.sort(SORTS[sort] || SORTS.best);
    const ALL = String(a.n) === 'all' || +a.n >= 30, N = ALL ? Math.min(30, list.length) : Math.max(1, Math.min(10, +a.n || 3)), top = list.slice(0, N);
    const SORT_KO = { best: F ? `${tgtName} 출퇴근을 우선한 추천 순(통근·넓이·거래 수 함께)` : '추천 순(넓이·예산 활용·거래 수 함께)', area: '넓은 면적 순', cheap: `${deal === 'sale' ? '매매가' : deal === 'jeonse' ? '전세금' : '보증금'} 낮은 순`, commute: '통근 시간 짧은 순', trades: '거래 많은 순', price: '예산 상한에 가까운(가격 높은) 순' };

    const dealKo = DEAL[deal] || deal, where = rg.name;
    const lim = deal === 'wolse' ? `보증금 ${won(max)} 이하${a.rent_max ? ` · 월세 ${(+a.rent_max).toLocaleString('ko-KR')}만 원 이하` : ''}` : `${min ? won(min) + '~' : ''}${max ? won(max) + ' 이하' : ''}`.replace(/~$/, ' 이상');
    const cond = `${where} 아파트 ${dealKo} ${lim}${a.area ? ` · 전용 ${a.area}㎡ 안팎` : ''}${F ? ` · ${tgtName}까지 대중교통 ${cmax}분 이내(추정)` : ''}`;
    const lab = deal === 'sale' ? '매매' : deal === 'jeonse' ? '전세' : '월세 보증금';
    const links = [];
    const rowTxt = (r, i) => {
      const base = `${i + 1}. ${r.gu ? r.gu + ' ' : ''}${r.dong} ${r.apt} · 전용 ${r.area}㎡`;
      const pr = deal === 'wolse' ? `보증금 ${won(r.price)}${r.rent ? ` · 월세 ${r.rent.toLocaleString('ko-KR')}만 원` : ''}` : `${lab} ${won(r.price)}`;
      const basis = deal === 'sale' ? `${ymKo(r.at)} 3개월 중간값, 최근 6개월 ${r.n}건` : `${ymKo(r.at)}까지 3개월 중간값, 최근 6개월 계약 ${r.n}건${r.n >= 2 && r.lo !== r.hi ? `(${won(r.lo)}~${won(r.hi)})` : ''}`;
      const cm = r.cm ? ` · ${r.cm.board}(${r.cm.line}) 도보 ${r.cm.walk}분 → ${tgtName} 약 ${r.cm.min}분(추정 ${r.cm.lo}~${r.cm.hi}분${r.cm.xfers ? `, 환승 ${r.cm.xfers}번` : ', 환승 없음'})` : '';
      return `${base} — ${pr} (${basis}${r.thin ? ' · 거래 적어 참고용' : ''})${cm}`;
    };
    top.forEach(r => { const d = { code: r.code, dong: r.dong, jibun: r.jibun, apt: r.apt, sd: sid }; const href = AT && AT.danjiHref ? AT.danjiHref(d, r.band) : ''; r.href = href; r.map = 'map/?sd=' + encodeURIComponent(sid) + '&d=' + encodeURIComponent([r.code, r.dong, r.jibun, r.apt].join('|')) + '&f=1&po=1'; links.push({ t: `${r.apt} 단지 상세`, href }); });

    const miss = [];
    if (F) { if (farCommute) miss.push(`통근 ${cmax}분을 넘는 단지 ${farCommute}곳 제외`); if (noStn) miss.push(`직선 1km 안에 지하철역이 없는 단지 ${noStn}곳은 통근 시간을 계산하지 못해 제외(버스 이용은 반영 안 함)`); if (noXy) miss.push(`위치 자료가 없는 단지 ${noXy}곳 제외`); }
    if (skippedGu.length) miss.push(`전월세 파일은 후보가 많은 ${checkedGu}개 구만 확인했어요(확인 못 한 구: ${skippedGu.slice(0, 6).join('·')}${skippedGu.length > 6 ? ' 등' : ''}) — 구를 좁혀 말씀해 주시면 모두 확인해요`);
    if (thin) miss.push(`거래가 적은(최근 6개월 2건 미만) 평형 ${thin}곳은 '참고용'으로 뒤에 두었어요`);
    miss.push('실거래 기준이에요(지금 올라온 매물·호가가 아니에요). 가격은 같은 평형 최근 3개월 중간값이라 실제 계약은 위아래로 달라요');
    const asOf = deal === 'sale' ? `${ymKo(baseAt)}까지 국토교통부 매매 실거래(집예보 집계)` : `${ymKo(baseAt)}까지 국토교통부 전월세 실거래(집예보 집계)`;
    const src = [{ t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }].concat(F ? [{ t: '역 위치: 서울시 역사마스터 정보 · 전국도시철도역사정보 표준데이터(행정안전부)', url: 'https://www.data.go.kr/data/15013205/standard.do' }] : []);

    if (!top.length) {
      nearMiss.sort((x, y) => y.price - x.price);
      const nm = nearMiss.slice(0, 3).map((r, i) => rowTxt(r, i));
      const why = !cands.size ? '이 지역의 단지 자료가 없어요' : F && farCommute && !items.length && pass.length === 0 ? `통근 ${cmax}분 안에 들어오는 단지가 없어요(가장 가까운 후보도 ${cmax}분을 넘어요)` : '조건에 모두 맞는 단지를 찾지 못했어요';
      return { ok: false, why: 'nomatch', value: { head: `${cond} — ${why}`, near: nm, notes: miss, next: '조건을 조금 풀어 다시 찾아 보세요: 예산 상한을 올리거나, 통근 시간 상한을 늘리거나, 평형 조건을 빼 보세요. 있는 자료로 거른 결과이고 매물이 없다는 뜻은 아니에요. 더 넓은 시·군·구로 다시 찾을 수도 있어요.' }, basis: [cond], asOf, assume, src };
    }
    return { ok: true, value: { head: `${cond} — 후보 ${list.length}곳 중 ${top.length}곳`, rows: top.map((r, i) => rowTxt(r, i)), items: top.map(r => ({ gu: r.gu, dong: r.dong, apt: r.apt, band: r.band, area: r.area, price: r.price, rent: r.rent || 0, at: r.at, trades6: r.n, thin: !!r.thin, station: r.cm ? r.cm.board : '', line: r.cm ? r.cm.line : '', walk: r.cm ? r.cm.walk : 0, commute: r.cm ? r.cm.min : 0, commuteRange: r.cm ? [r.cm.lo, r.cm.hi] : null, xfers: r.cm ? r.cm.xfers : 0, others: (r.others || []).slice(0, 3).map(o => `${o.area}㎡ ${won(o.price)}`), detail: r.href, map: r.map })), total: list.length, notes: miss, sort },
      basis: [cond + ` · ${SORT_KO[sort] || SORT_KO.best}`], asOf, assume, src, links,
      tbl: { cap: `${SORT_KO[sort] || SORT_KO.best} ${top.length}곳 · 전체 ${list.length}곳`, head: F ? ['단지', '전용', deal === 'sale' ? '매매' : deal === 'jeonse' ? '전세' : '보증금', '통근(추정)'] : ['단지', '전용', deal === 'sale' ? '매매' : deal === 'jeonse' ? '전세' : '보증금', '6개월 거래'],
        rows: top.map(r => [`${r.dong} ${r.apt}`, `${r.area}㎡`, won(r.price), F ? (r.cm ? `약 ${r.cm.min}분` : '-') : `${r.n}건`]), hrefs: top.map(r => r.href || '') },
      quick: [].concat(!ALL && list.length > N ? [[`~${cond}, 전체 ${list.length}곳 보여 줘`, `전체 ${list.length}곳 보기`]] : [],
        sort !== 'area' ? [['~같은 조건에서 넓은 면적 순으로 보여 줘', '넓은 면적순']] : [],
        sort !== 'cheap' ? [[`~같은 조건에서 ${deal === 'sale' ? '매매가' : deal === 'jeonse' ? '전세금' : '보증금'} 낮은 순으로 보여 줘`, `${deal === 'sale' ? '매매가' : deal === 'jeonse' ? '전세금' : '보증금'} 낮은 순`]] : [],
        F && sort !== 'commute' ? [['~같은 조건에서 통근 짧은 순으로 보여 줘', '통근 짧은 순']] : []).slice(0, 4),
      total: list.length, sortKo: SORT_KO[sort] || SORT_KO.best };
  }

  const API = { run, DEAL, METRO, lastIn };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_BSEARCH = API;
})(typeof window !== 'undefined' ? window : globalThis);
