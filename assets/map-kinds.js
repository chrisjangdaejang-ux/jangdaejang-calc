/* 집예보 지도 '종류·거래' 계산 — 화면(map/)과 tools/map-kinds-test.js 가 함께 쓴다. 지도 엔진과 상관없는 순수 계산만.
   대표 12/24 22:11 '매매·전세·월세 시세가 있는 부동산 모두 지도에서' · 22:13 '전체·종류별 카테고리, 거래 매매/전세/월세'.
   자료: 엔진 scripts/pmap.py 가 이미 공개된 파일에서 잘라 만든 지도용 파일(jangdaejang-data data/pmap/…, 모양은 pmap.py 설명).
   숫자는 각 종류 화면과 같은 함수로만 낸다 — 아파트 매매 mine-core(bandSummary·lastDeal, map-core bandInfo), 전월세 rent-core(series·latest),
   오피스텔 매매 offi-core(priceSeries·latest·lastAny), 빌라 동 요약 villa-core(dongSum), 단독·다가구 매매 동 요약(house e: volume-core 와 같은 p36·t12).
   빌라 동 전월세만 엔진이 '건물·평형별 최근 3개월 값(rent-core latest 규칙)의 가운데값'을 미리 모아 둔 값을 그대로 읽는다.
   window.JDJ_MAPK */
(function (root) {
  'use strict';
  const M = () => root.JDJ_MINE || (typeof require === 'function' ? require('./mine-core.js') : null);
  const R = () => root.JDJ_RENT || (typeof require === 'function' ? require('./rent-core.js') : null);
  const O = () => root.JDJ_OFFI || (typeof require === 'function' ? require('./offi-core.js') : null);
  const V = () => root.JDJ_VILLA || (typeof require === 'function' ? require('./villa-core.js') : null);
  const MB = () => root.JDJ_MAPB || (typeof require === 'function' ? require('./map-bld.js') : null);

  /* ---------- 종류·거래 ---------- */
  /** 지도 종류: 상가·건물·토지도 같은 지도에 동 요약으로(대표 12/25 08:18 '모든 통계가 지도로도' — assets/map-bld.js). 거래 하나씩은 상가·건물·땅 지도(?k=bld · ?k=land)에서 */
  const KINDS = [
    { id: 'all', t: '전체' }, { id: 'a', t: '아파트', c: '#087F60' }, { id: 'o', t: '오피스텔', c: '#B4531B', tag: '오' },
    { id: 'v', t: '빌라', full: '빌라(연립·다세대)', c: '#6B4FBB', tag: '빌' }, { id: 'd', t: '단독·다가구', c: '#2F6E9E', tag: '단' },
    { id: 'bld', t: '상가·건물', c: '#1F4E8C', tag: '상' }, { id: 'land', t: '토지', c: '#2E7D4F', tag: '땅' }
  ];
  const DEALS = [{ id: 's', t: '매매' }, { id: 'j', t: '전세' }, { id: 'w', t: '월세' }];
  const kindOk = id => KINDS.some(k => k.id === id && !k.href);
  const dealOk = id => DEALS.some(d => d.id === id);
  /** 이 종류가 지금 보기(kd)에 들어가는지 */
  const shows = (kd, k) => kd === 'all' || kd === k;

  /* ---------- 공통 ---------- */
  const ymAdd = (ym, n) => M().ymAdd(ym, n);
  function monthsFrom(a, b) { const out = []; if (!a || !b) return out; for (let ym = String(a); ym <= String(b); ym = ymAdd(ym, 1)) out.push(ym); return out; }
  /** 마지막 값(기간 제한 없음) {v, at} | null — offi-core·villa-core lastAny 와 같은 규칙 */
  function lastAny(a, months) { for (let i = a.length - 1; i >= 0; i--) if (a[i] > 0) return { v: a[i], at: months[i] }; return null; }

  /** 전월세 평형 칸 [평형, 전용, 3년 전세 수, 3년 월세 수, J, WD, WR] → rent-core 행 모양 */
  const rentU = (rb, dong, name, jibun) => [dong || '', name || '', rb[0], jibun || '', rb[1], rb[2], rb[3], rb[4], rb[5], rb[6], [], {}];
  /** 한 평형 전월세: rent-core summary 와 같은 값(최근 3개월 안) + 없으면 마지막 값(참고) → {band, area, nj, nw, j, wd, wr, jOld, wOld} */
  /** 엔진 pmap/r 평형 9번째 칸(engine #567) = 신규 계약 기간 통계 {j: {n, a}, w: {n, a}} → 기간 SSOT(3개월 5건부터 3개월, 아니면 최근 1년)로 고른
      {m, n, v(전세) | dep·mon(월세), from, to, few, ref(같은 기간 갱신 포함 값 — 참고)} | null — 전세·월세 대표값은 신규 계약 기준(메인 12/27, rep-core rentRep 과 같은 규칙) */
  const RENT_MIN = 5;
  function newPick(x, pr, deal) {
    const o = x && x[deal]; if (!o || !Array.isArray(o.n) || !prOk(pr)) return null;
    const at = (a, m) => deal === 'j' ? (m === 3 ? { n: +a[0] || 0, v: +a[1] || 0 } : { n: +a[2] || 0, v: +a[3] || 0 })
      : (m === 3 ? { n: +a[0] || 0, dep: +a[1] || 0, mon: +a[2] || 0 } : { n: +a[3] || 0, dep: +a[4] || 0, mon: +a[5] || 0 });
    const ok = q => q.n > 0 && (deal === 'j' ? q.v > 0 : q.mon > 0);
    const q3 = at(o.n, 3), q12 = at(o.n, 12), m = ok(q3) && q3.n >= RENT_MIN ? 3 : ok(q12) ? 12 : 0; if (!m) return null;
    const p = Object.assign(m === 3 ? q3 : q12, { m, from: m === 3 ? pr.f3 : pr.f12, to: pr.to });
    p.few = p.n < RENT_MIN; p.ref = Array.isArray(o.a) ? at(o.a, m) : null;
    return p;
  }
  function rentOf(rb, meta, dong, name, jibun) {
    const u = rentU(rb, dong, name, jibun), t = R().series(u, meta);
    let j = R().latest(t.j, t.months), wd = R().latest(t.wd, t.months), wr = R().latest(t.wr, t.months);
    const pr = meta && meta.pr, jn = rb[8] ? newPick(rb[8], pr, 'j') : null, wn = rb[8] ? newPick(rb[8], pr, 'w') : null;
    if (jn) j = { v: jn.v, at: String(pr.to).slice(0, 6), nw: 1 };                                   // 신규 계약 칸이 있으면 대표값 = 신규 계약(칸 없으면 예전처럼)
    if (wn) { wd = { v: wn.dep, at: String(pr.to).slice(0, 6), nw: 1 }; wr = { v: wn.mon, at: String(pr.to).slice(0, 6), nw: 1 }; }
    const ja = j ? null : lastAny(t.j, t.months), wda = wd && wr ? null : lastAny(t.wd, t.months), wra = wd && wr ? null : lastAny(t.wr, t.months);
    return { band: rb[0], area: rb[1], nj: rb[2] || 0, nw: rb[3] || 0, j, wd: wd && wr ? wd : null, wr: wd && wr ? wr : null,
      jOld: ja, wOld: wda && wra ? { dep: wda.v, rent: wra.v, at: wra.at > wda.at ? wra.at : wda.at } : null, u,
      lastJ: Array.isArray(rb[7]) && rb[7][0] > 0 ? +rb[7][0] : 0, lastW: Array.isArray(rb[7]) && rb[7][1] > 0 ? +rb[7][1] : 0, jn, wn };   // 엔진 8번째 칸(engine #546) = 평형별 전세·월세 마지막 계약일 — 없으면 0(화면은 예전 'YYYY.MM 기준')
  }
  /** 여러 평형 중 대표: 고른 거래에 최근 값이 있는 평형 → 전용 84㎡에 가까운 것 → 계약 많은 것 */
  function rentPick(list, deal) {
    const has = r => deal === 'w' ? !!r.wr : !!r.j, old = r => deal === 'w' ? !!r.wOld : !!r.jOld;
    const cnt = r => deal === 'w' ? r.nw : r.nj;
    const pool = list.filter(has).length ? list.filter(has) : list.filter(old);
    return pool.slice().sort((a, b) => Math.abs(a.area - 84) - Math.abs(b.area - 84) || cnt(b) - cnt(a))[0] || null;
  }

  /* ---------- 아파트(매매 pmap/{구}.json · 전월세 pmap/r/{구}.json) ---------- */
  /** 아파트 매매 평형 칸 → mine-core 행 모양 u(앞 12칸). 마지막 거래 달만 거래 수·중앙 평당가·거래를 되살려 lastDeal 이 내 집 시세와 같은 값 */
  function aptU(code, dong, apt, jibun, b, nm) {
    nm = nm || 36;
    const s3 = Array.isArray(b[3]) ? b[3].slice(-nm) : [], s = new Array(Math.max(0, nm - s3.length)).fill(0).concat(s3);
    const c = new Array(nm).fill(0); if (b[5] >= 0 && b[5] < nm) c[b[5]] = Math.min(78, b[6] || 0);
    const u = [code, dong, apt, b[0], b[1], b[2] || 0, s, c.map(n => String.fromCharCode(48 + n)).join(''), jibun, 0,
      b[5] >= 0 ? [b[7] || 0] : [], (b[8] || []).map(t => [t[0], t[1], 0, t[2], 0, 0])];
    if (Array.isArray(b[9]) && +b[9][2] > 0) u.old = { d: +b[9][0], at: String(b[9][0]).slice(0, 6), area: b[9][1], amt: +b[9][2] };   // 3년 넘게 거래 없는 단지: 마지막 거래(엔진 price/old)
    return u;
  }

  /* ---------- 오피스텔(pmap/o/{구}.json) ---------- */
  /** 건물 한 줄 → 지도 항목 {kind:'o', key, name, dong, jibun, lat, lng, n, by, area, sale:{v, at, stale}|null, saleOld, rent:[rentOf…]} */
  function offiItem(r, doc, code) {
    const u = { d: r[0], j: r[1], n: r[2], by: r[3], a: r[4], s: r[7] };
    const ps = O().priceSeries(u, { hm: doc.hm, to: doc.to }), sale = O().latest(ps.s, ps.months), any = sale ? null : O().lastAny(ps.s, ps.months);
    const rmeta = { m0: doc.m0, to: doc.rto || doc.to, pr: prOk(doc.rpr) ? doc.rpr : null };   // rpr = 전월세 구 마지막 계약일 기준 기간(engine #569, 평형 9번째 칸 신규 계약용)
    return { kind: 'o', code, key: 'o|' + code + '|' + O().keyOf(u), okey: O().keyOf(u), name: O().nameOf(u), dong: r[0], jibun: r[1], by: r[3] || null, area: r[4],
      lng: r[5], lat: r[6], n: r[8] || 0, to: doc.to, sale, saleOld: any, lastS: Array.isArray(r[10]) && /^\d{8}$/.test(String(r[10][0])) && +r[10][1] > 0 ? { d: +r[10][0], v: +r[10][1], area: r[10][2] || null } : null, rent: (r[9] || []).map(rb => rentOf(rb, rmeta, r[0], r[2], r[1])) };
  }

  /* ---------- 빌라 동(pmap/v/{구}.json) · 단독·다가구 동(pmap/d/{구}.json) ---------- */
  /** 빌라 동 한 줄 → {kind:'v', zone:true, key, name, dong, lat, lng, sum(villa-core dongSum), j:{n, v, at}, w:{n, dep, rent, at}} */
  function villaDong(r, doc, code) {
    let sum = r[3] ? V().dongSum(null, { ds: { [r[0]]: r[3] } }, r[0]) : null;
    /* 기간 기준 하나(메인 12/26): 엔진 새 칸 r[8] = [1년, 3개월] — 공개 자료 마지막 계약일(doc.pr.to)부터 거꾸로, 거래 목록·AI 와 같은 건수. 없으면 예전 달력 달 값(ds) */
    /* 기간 공통 규칙(12/26): 최근 3개월 거래가 5건부터면 3개월 값, 아니면 최근 1년 — 단독·다가구(houseSale)·상가와 같게 */
    const pr = prOk(doc.pr), q1 = pr && Array.isArray(r[8]) ? r[8][0] : undefined, q3 = pr && Array.isArray(r[8]) ? r[8][1] : null;
    const use3 = !!(q3 && q3[0] >= 5 && q3[2] > 0), q = use3 ? q3 : q1;
    if (q !== undefined) sum = q ? Object.assign({}, sum || {}, { n: q[0], ppm: q[1], price: q[2], nb: q[3], nx: q[4], m: use3 ? 3 : 12 }) : null;
    return { kind: 'v', zone: true, code, key: 'v|' + code + '|' + r[0], name: r[0] + ' 빌라', dong: r[0], lng: r[1], lat: r[2], nb: r[4] || (sum && sum.nb) || 0,
      n: (sum && sum.n) || 0, sum, to: doc.to, pr: q !== undefined ? pr : null, j: r[5] ? { n: r[5][0], v: r[5][1], at: r[5][2] } : null, w: r[6] ? { n: r[6][0], dep: r[6][1], rent: r[6][2], at: r[6][3] } : null, last: lastOf(r[7]) };
  }
  /** 엔진 마지막 거래 칸 {s:[연월일, 금액, …], j:[연월일, 보증금, …], w:[연월일, 보증금, 월세, …]} → {s:{v, at, d}, j:{v, at, d}, w:{dep, rent, at, d}} (at = 'YYYYMM') */
  function lastOf(o) {
    if (!o || typeof o !== 'object') return null;
    const at = x => String(x[0] || '').slice(0, 6), out = {};
    if (Array.isArray(o.s) && o.s[1] > 0) out.s = { v: +o.s[1], at: at(o.s), d: +o.s[0], area: o.s[2] };
    if (Array.isArray(o.j) && o.j[1] > 0) out.j = { v: +o.j[1], at: at(o.j), d: +o.j[0], area: o.j[2] };
    if (Array.isArray(o.w) && o.w[2] > 0) out.w = { dep: +o.w[1] || 0, rent: +o.w[2], at: at(o.w), d: +o.w[0], area: o.w[3] };
    return Object.keys(out).length ? out : null;
  }
  /** 빌라 건물 한 줄(pmap/v b — 공공 좌표가 공개된 건물만) → {kind:'v', key, name, dong, jibun, lat, lng, n, last} — 지번이 공개돼 건물별 말풍선 */
  function villaBld(r, doc, code) {
    const V0 = V(), nm = V0 && V0.nameOf ? V0.nameOf({ n: r[2], d: r[0], j: r[1] }) : (r[2] || `${r[0]} ${r[1]}`);
    const L = lastOf({ s: r[5], j: r[7], w: r[8] });
    return { kind: 'v', bld: true, code, key: 'vb|' + code + '|' + r[0] + '|' + r[1] + '|' + (r[2] || ''), vkey: `${r[0]}|${r[1]}|${r[2] || ''}`, name: nm, dong: r[0], jibun: r[1], bname: r[2] || '',
      lng: r[3], lat: r[4], n: r[6] || 0, to: doc.to, rto: doc.rto || doc.to, last: L };
  }
  /** 단독·다가구 동 한 줄 → {kind:'d', zone:true, key, name, dong, lat, lng, e(house e: t12·p36·pp36), rent:[{band, area, nj, nw, j, wd, wr, jOld, wOld}]}
      전월세 면적대 행: J 는 기준 rm, WD·WR 는 기준 m0(rent/d 설명) — rent-core latest 와 같은 규칙(끝 3칸) + 마지막 값 참고 */
  function houseDong(r, doc, code) {
    const mJ = monthsFrom(doc.rm, doc.rto || doc.to), mW = monthsFrom(doc.m0, doc.rto || doc.to);
    const rent = (r[4] || []).map(x => {
      const J = R().arr(x[3], mJ.length), WD = R().arr(x[4], mW.length), WR = R().arr(x[5], mW.length);
      const j = R().latest(J, mJ), wd = R().latest(WD, mW), wr = R().latest(WR, mW);
      const ja = j ? null : lastAny(J, mJ), wda = wd && wr ? null : lastAny(WD, mW), wra = wd && wr ? null : lastAny(WR, mW);
      return { band: x[0], area: x[6], nj: x[1] || 0, nw: x[2] || 0, j, wd: wd && wr ? wd : null, wr: wd && wr ? wr : null, jOld: ja, wOld: wda && wra ? { dep: wda.v, rent: wra.v, at: wra.at > wda.at ? wra.at : wda.at } : null };
    });
    const e = r[3] || null, pr = prOk(doc.pr), q = pr && Array.isArray(r[6]) ? r[6] : null;   // q = [1년, 3개월] 각각 [건수, 금액 가운데값, 직거래 수] — 마지막 계약일부터 거꾸로(엔진 period_stats)
    const t12 = q ? (q[0] ? q[0][0] : 0) : (e && (e.t12 || 0));
    return { kind: 'd', zone: true, code, key: 'd|' + code + '|' + r[0], name: r[0] + ' 단독·다가구', dong: r[0], lng: r[1], lat: r[2], e, to: doc.to, ok: doc.ok, tl: doc.tl || '',
      n: (t12 || 0) + rent.reduce((a, x) => a + x.nj + x.nw, 0), rent, last: lastOf(r[5]), q, pr: q ? pr : null };
  }

  /** 엔진 문서 pr = {to, f3, f12}(YYYYMMDD) 모양이 맞으면 그대로 */
  function prOk(p) { return p && /^\d{8}$/.test(p.to) && /^\d{8}$/.test(p.f12) && /^\d{8}$/.test(p.f3) ? p : null; }
  /** 실제 날짜 범위 글자: '2025.12.25~2026.12.24' (같은 해면 뒤쪽 연도 생략 '2026.09.25~12.24') */
  function prRange(pr, key) {
    const a = String((pr && pr[key]) || ''), b = String((pr && pr.to) || ''); if (!/^\d{8}$/.test(a) || !/^\d{8}$/.test(b)) return '';
    const f = t => `${t.slice(4, 6)}.${t.slice(6, 8)}`;
    return `${a.slice(0, 4)}.${f(a)}~${a.slice(0, 4) === b.slice(0, 4) ? '' : b.slice(0, 4) + '.'}${f(b)}`;
  }

  /* ---------- 말풍선 값 ---------- */
  const eok = man => root.JDJ_MAPC ? root.JDJ_MAPC.eokShort(man) : (typeof require === 'function' ? require('./map-core.js').eokShort(man) : String(man));
  const ymS = ym => { const t = String(ym || ''); return /^\d{6}/.test(t) ? `${t.slice(2, 4)}.${+t.slice(4, 6)}월` : ''; };
  /** 오래된 값의 실제 마지막 계약일(말풍선은 짧게 'YY.MM.DD') — 대표 규칙 '기간은 달이 아니라 실제 날짜'(12/26) */
  const ymdS = d => { const t = String(d || ''); return /^\d{8}$/.test(t) ? `${t.slice(2, 4)}.${t.slice(4, 6)}.${t.slice(6, 8)}` : ''; };
  /** 오래된 전월세 시세(그 달까지 3개월 가운데값)의 실제 마지막 계약일 'YY.MM.DD' — 평형 마지막 계약일 d 가 시세 달 at 의 3개월 안이면(엔진 8번째 칸), 아니면 '' */
  const oldD = (at, d) => { const a = String(at || '').slice(0, 6), t = String(d || ''); if (!/^\d{6}$/.test(a) || !/^\d{8}$/.test(t)) return '';
    const g = M().ymDiff(t.slice(0, 6), a); return g >= 0 && g <= 2 ? ymdS(t) : ''; };
  const wolse = (dep, rent) => `${eok(dep) || '0'}/${Math.round(rent).toLocaleString('ko-KR')}만`;
  /** 항목·거래 → {main(최근 값 글자), old(최근 값이 없을 때 참고 글자), at(참고 날짜 'YY.M월'), v(정렬용 숫자)} — 값이 없으면 main·old 모두 '' */
  /* 최근 시세가 없으면 기간 제한 없이 '마지막 거래 + 날짜'(작은 글씨)로 — 대표 12/25 19:53 '모든 종류의 매물 시세 자료가 모두 있어야'.
     (예전: 자료 끝에서 3년보다 오래된 값은 말풍선에서 뺐음 → 거래가 드문 오피스텔·빌라·단독 동이 지도에서 사라졌음) */
  /** size("s"|"m"|"l")를 주면 그 평형의 값만. 나눠 볼 수 없으면 값 없음 — 모든 평형을 합친 값을 그 평형 값처럼 보이지 않음(1/2) */
  function valueOf(it, deal, size) { return size ? sizedOf(it, deal, size) : valueOf0(it, deal); }
  function sizedOf(it, deal, size) {
    const C = root.JDJ_MAPC || (typeof require === 'function' ? require('./map-core.js') : null), none = { main: '', old: '', at: '', v: 0 };
    if (it.kind === 'o') return deal === 's' ? (C.sizeOf(!it.sale && it.lastS && it.lastS.area > 0 ? it.lastS.area : it.area) === size ? valueOf0(it, deal) : none) : valueOf0(Object.assign({}, it, { rent: (it.rent || []).filter(r => C.sizeOf(r.area) === size) }), deal);
    if (it.kind === 'v' && it.bld) { const L = it.last && it.last[deal]; return L && C.sizeOf(+L.area) === size ? valueOf0(it, deal) : none; }
    return none;
  }
  /** 마지막 거래 칸(it.last)으로 참고 값 → valueOf 모양 | null */
  function lastVal(it, deal) {
    const L = it.last && it.last[deal]; if (!L) return null;
    const at = ymdS(L.d) || ymS(L.at), deal1 = !!ymdS(L.d);   // 마지막 계약일이 있으면 'YY.MM.DD 거래'
    if (deal === 's') return { main: '', old: eok(L.v), at, atYm: L.at, d: L.d, deal: deal1, v: 0 };
    if (deal === 'j') return { main: '', old: '전세 ' + eok(L.v), at, atYm: L.at, d: L.d, deal: deal1, v: 0 };
    return { main: '', old: wolse(L.dep, L.rent), at, atYm: L.at, d: L.d, deal: deal1, v: 0 };
  }
  /** 빌라 건물(공공 좌표): 자료 끝 12개월 안의 마지막 거래는 그 값, 그보다 오래되면 참고(날짜) */
  function villaBldVal(it, deal) {
    const L = it.last && it.last[deal]; if (!L) return { main: '', old: '', at: '', v: 0 };
    const end = String((deal === 's' ? it.to : it.rto) || '').slice(0, 6), fresh = end && M().ymDiff(L.at, end) < 12;
    const txt = deal === 's' ? eok(L.v) : deal === 'j' ? '전세 ' + eok(L.v) : wolse(L.dep, L.rent), v = deal === 'w' ? L.rent : L.v;
    return fresh ? { main: txt, old: '', at: ymS(L.at), atYm: L.at, v, last: true } : { main: '', old: txt, at: ymdS(L.d) || ymS(L.at), atYm: L.at, d: L.d, deal: true, v: 0 };
  }
  function valueOf0(it, deal) {
    const none = { main: '', old: '', at: '', v: 0 };
    if (it.kind === 'bld' || it.kind === 'land') return MB().valueOf(it, deal);   // 상가·건물·토지 동 요약(매매만) — 상가·건물·땅 지도와 같은 값
    if (it.kind === 'o') {
      if (deal === 's') return it.sale ? { main: eok(it.sale.v), old: '', at: '', v: it.sale.v } : it.lastS ? { main: '', old: eok(it.lastS.v), at: ymdS(it.lastS.d), atYm: String(it.lastS.d).slice(0, 6), d: it.lastS.d, deal: true, v: 0 } : it.saleOld ? { main: '', old: eok(it.saleOld.v), at: ymS(it.saleOld.at), atYm: it.saleOld.at, v: 0 } : none;   // 최근 3개월 매매가 없으면 실제 마지막 매매(엔진 pmap/o 11번째 칸, 있을 때) — 없으면 예전처럼 마지막 시세 달
      const r = rentPick(it.rent, deal); if (!r) return none;
      if (deal === 'j') return r.j ? { main: '전세 ' + eok(r.j.v), old: '', at: '', v: r.j.v, band: r.band } : r.jOld ? { main: '', old: '전세 ' + eok(r.jOld.v), at: oldD(r.jOld.at, r.lastJ) || ymS(r.jOld.at), atYm: r.jOld.at, v: 0, band: r.band } : none;
      return r.wr ? { main: wolse(r.wd.v, r.wr.v), old: '', at: '', v: r.wr.v, band: r.band } : r.wOld ? { main: '', old: wolse(r.wOld.dep, r.wOld.rent), at: oldD(r.wOld.at, r.lastW) || ymS(r.wOld.at), atYm: r.wOld.at, v: 0, band: r.band } : none;
    }
    if (it.kind === 'v' && it.bld) return villaBldVal(it, deal);
    if (it.kind === 'v') {
      if (deal === 's') return it.sum && it.sum.price > 0 ? { main: eok(it.sum.price), old: '', at: '', v: it.sum.price } : lastVal(it, 's') || none;
      if (deal === 'j') return it.j && it.j.v > 0 ? { main: '전세 ' + eok(it.j.v), old: '', at: '', v: it.j.v } : lastVal(it, 'j') || none;
      return it.w && it.w.rent > 0 ? { main: wolse(it.w.dep, it.w.rent), old: '', at: '', v: it.w.rent } : lastVal(it, 'w') || none;
    }
    if (it.kind === 'd') {
      if (deal === 's') { const hs = houseSale(it); return hs ? { main: eok(hs.v), old: '', at: '', v: hs.v, m: hs.m } : lastVal(it, 's') || none; }   // 말풍선도 카드와 같은 기간 규칙(12/26)
      const r = houseRentPick(it, deal); if (!r) return lastVal(it, deal) || none;
      if (deal === 'j') return r.j ? { main: '전세 ' + eok(r.j.v), old: '', at: '', v: r.j.v, band: r.band } : r.jOld ? { main: '', old: '전세 ' + eok(r.jOld.v), at: oldD(r.jOld.at, r.lastJ) || ymS(r.jOld.at), atYm: r.jOld.at, v: 0, band: r.band } : none;
      return r.wr ? { main: wolse(r.wd.v, r.wr.v), old: '', at: '', v: r.wr.v, band: r.band } : r.wOld ? { main: '', old: wolse(r.wOld.dep, r.wOld.rent), at: oldD(r.wOld.at, r.lastW) || ymS(r.wOld.at), atYm: r.wOld.at, v: 0, band: r.band } : none;
    }
    return none;
  }
  /** 단독·다가구 매매 대표값 — 기간 공통 규칙(SSOT): 시·군·구 마지막 계약일부터 최근 3개월(5건부터), 적으면 최근 1년(3건부터), 그래도 없으면 3년 값은 흐름 참고로만.
      q = [1년, 3개월] 각각 [건수, 금액 가운데값, 직거래 수](엔진 period_stats) → { v, m(3|12|36), n, label } | null */
  function houseSale(it) {
    const q = it && it.q, e = it && it.e;
    if (q && q[1] && q[1][0] >= 5 && q[1][1] > 0) return { v: q[1][1], m: 3, n: q[1][0], label: '최근 3개월' };
    if (q && q[0] && q[0][0] >= 3 && q[0][1] > 0) return { v: q[0][1], m: 12, n: q[0][0], label: '최근 1년' };
    if (e && e.p36 > 0) return { v: e.p36, m: 36, n: e.n36 || 0, label: '최근 3년', ref: true };
    return null;
  }
  /** 단독·다가구 전월세 대표 면적대: 계약(전세+월세)이 가장 많은 면적대 — 면적이 제각각이라 84㎡ 기준을 쓰지 않음 */
  function houseRentPick(it, deal) {
    const has = r => deal === 'w' ? !!r.wr : !!r.j, old = r => deal === 'w' ? !!r.wOld : !!r.jOld, cnt = r => deal === 'w' ? r.nw : r.nj;
    const pool = it.rent.filter(has).length ? it.rent.filter(has) : it.rent.filter(old);
    return pool.slice().sort((a, b) => cnt(b) - cnt(a))[0] || null;
  }

  /* ---------- 아파트 전월세 붙이기 ---------- */
  /** pmap/r/{구}.json 을 시·도 지도 자료 s(map-core mergeGu 와 같은 모양)에 붙인다: 같은 단지(구·동·지번·이름) 평형에 u.rt(전월세 칸)를,
      매매 거래가 없는 단지(전세·월세만)는 좌표가 있으면 새 단지(d.ro = true, 매매 칸은 비움)로. → 더한 단지 수 */
  function mergeRent(s, j, sd, code, nm) {
    if (!s || !j || !Array.isArray(j.d)) return 0;
    const meta = { m0: j.m0, to: j.to, pr: prOk(j.pr) ? j.pr : null }; let n = 0;   // pr = 구 마지막 계약일 기준 기간(engine #567, 신규 계약 칸용)
    for (const r of j.d) {
      const key = [code, r[0], r[2], r[1]].join('|'); let d = s.byKey.get(key);
      if (!d) {
        if (!(r[3] != null && r[4] != null)) continue;
        d = { key, sd, code, dong: r[0], apt: r[1], jibun: r[2], lng: r[3], lat: r[4], bands: [], n: 0, by: null, hh: null, sub: null, subs: '', x: true, ro: true };
        s.list.push(d); s.byKey.set(key, d); n++;
      }
      d.rent = r[5].map(rb => rentOf(rb, meta, r[0], r[1], r[2]));
      d.rmeta = meta;
      if (d.ro) d.n = d.rent.reduce((a, x) => a + x.nj + x.nw, 0);
    }
    return n;
  }
  /** 아파트 단지의 전세·월세 말풍선 값(평형 고르기는 rentPick, 고른 평형 크기 필터 size 'S'|'m'|'l' 을 따름) */
  function aptRent(d, deal, size) {
    const C = root.JDJ_MAPC || (typeof require === 'function' ? require('./map-core.js') : null);
    let list = d.rent || []; if (size) list = list.filter(r => C.sizeOf(r.area) === size);
    const r = rentPick(list, deal); if (!r) return null;
    if (deal === 'j') return r.j ? { main: '전세 ' + eok(r.j.v), old: '', at: '', v: r.j.v, band: r.band, r } : r.jOld ? { main: '', old: '전세 ' + eok(r.jOld.v), at: oldD(r.jOld.at, r.lastJ) || ymS(r.jOld.at), v: 0, band: r.band, r } : null;
    return r.wr ? { main: wolse(r.wd.v, r.wr.v), old: '', at: '', v: r.wr.v, band: r.band, r } : r.wOld ? { main: '', old: wolse(r.wOld.dep, r.wOld.rent), at: oldD(r.wOld.at, r.lastW) || ymS(r.wOld.at), v: 0, band: r.band, r } : null;
  }

  /* ---------- 카드 '거래 한 건씩' 목록 (대표 12/25 19:53 '개별 매물 정보가 하나도 없네' → 모든 종류 실거래를 한 건씩) ----------
     한 건 = {d 연월일(숫자), area 전용(단독은 연면적), floor, amt(매매) | dep·rent(전월세), ct 신규/갱신, name·jibun(빌라 동 목록), type·land·by(단독), direct}
     모두 이미 공개된 파일 그대로(새 계산 없음): 오피스텔 offi/{구}.json t · rent/o/{구}.json 계약, 빌라 villa/h/{구}.json ta(없으면 villa/{구}.json tr) · rent/v/{구}.json 계약,
     단독·다가구 house/{구}.json ta·e[동].sold(매매) · e[동].rl(없으면 rr, 전월세). 국토교통부가 지번을 가린 단독·다가구는 지번을 싣지 않음. */
  const jbN = x => String(x == null ? '' : x).trim().replace(/^0+(?=\d)/, '').replace(/-0*$/, '');
  const CTS = ['신규', '갱신'];
  const byDate = (a, b) => b.d - a.d;
  /** rent-core 계약 칸 [연월일, 전용, 층, 보증금, 월세, 0 신규·1 갱신·2 미기재, …] → 한 건(고른 거래만: 'j' 월세 0, 'w' 월세 > 0) | null */
  function rentRow(t, deal) {
    if (!Array.isArray(t) || t.length < 5 || !/^\d{8}$/.test(String(t[0]))) return null;
    const dep = +t[3] || 0, rent = +t[4] || 0;
    if (deal === 'j' ? rent !== 0 || !(dep > 0) : !(rent > 0)) return null;
    return { d: +t[0], area: t[1], floor: t[2], dep, rent, ct: CTS[t[5]] || '' };
  }
  /** 전월세 units(rent/{o,v}/{구}.json) 중 pick(u) 가 참인 행들의 계약 → 한 건 목록(최신순). withName 이면 건물 이름·지번을 붙임 */
  function rentDeals(units, pick, deal, withName) {
    const out = [];
    for (const u of units || []) {
      if (!Array.isArray(u) || !pick(u)) continue;
      for (const t of u[10] || []) { const r = rentRow(t, deal); if (!r) continue; r.band = u[2] || ''; if (withName) { r.name = u[1] || ''; r.jibun = u[3] || ''; } out.push(r); }
    }
    return out.sort(byDate);
  }
  /** 오피스텔 건물(지도 항목 it) 거래: 매매 offi u.t · 전월세 rent/o 같은 동·지번(없으면 offi u.jl·u.wr) */
  function offiDeals(it, offiDoc, rentDoc, deal) {
    const u = ((offiDoc && offiDoc.units) || []).find(x => x && x.d === it.dong && jbN(x.j) === jbN(it.jibun) && (!it.okey || O().keyOf(x) === it.okey));
    if (deal === 's') return ((u && u.t) || []).map(t => ({ d: +t[0], area: t[1], floor: t[2], amt: +t[3], direct: t[5] === 1, hi: t[4] === 1 })).filter(t => t.amt > 0).sort(byDate);
    const rs = rentDoc && Array.isArray(rentDoc.units) ? rentDeals(rentDoc.units, x => x[0] === it.dong && jbN(x[3]) === jbN(it.jibun), deal) : [];
    if (rs.length || !u) return rs;
    if (deal === 'j') return (u.jl || []).map(t => ({ d: +t[0], area: t[1], floor: t[2], dep: +t[3], rent: 0, ct: CTS[t[4]] || '' })).sort(byDate);
    return (u.wr || []).filter(t => +t[4] > 0).map(t => ({ d: +t[0], area: t[1], floor: t[2], dep: +t[3], rent: +t[4], ct: CTS[t[5]] || '' })).sort(byDate);
  }
  /** 이 줄이 그 동(읍·면)의 것인지: 읍·면 줄은 그 아래 리를 모두 합친 줄 — 빌라 파일은 '계화면 창북리'처럼 리까지 적음(1/3: 전국 633개 읍·면 카드가 '계약 없음'이던 것) */
  const inDong = (it, d) => d === it.dong || !!it.zone && /[읍면]$/.test(it.dong) && String(d).indexOf(it.dong + ' ') === 0;
  /** 빌라 거래: 동 전체(it.zone) 또는 건물 하나(it.bld — vkey '동|지번|이름'). 매매 villa/h ta(전체 기간) → 없으면 villa 카드 tr(최근 3년 최대 10건) */
  function villaDeals(it, villaDoc, hDoc, rentDoc, deal) {
    const V0 = V(), inB = (d, j, n) => it.bld ? `${d}|${jbN(j)}|${n || ''}` === `${it.dong}|${jbN(it.jibun)}|${it.bname || ''}` : inDong(it, d);
    const nm = (d, j, n) => V0 && V0.nameOf ? V0.nameOf({ n, d, j }) : (n || `${d} ${j}`);
    if (deal !== 's') return rentDocDeals(rentDoc, u => inB(u[0], u[3], u[1]), deal, !it.bld).map(r => (r.name != null && (r.name = nm(it.dong, r.jibun, r.name)), r));
    const out = [], ta = hDoc && hDoc.ta;
    if (ta && typeof ta === 'object' && Object.keys(ta).length) {
      for (const k in ta) { const [d, j, n] = k.split('|'); if (!inB(d, j, n)) continue;
        for (const t of ta[k] || []) if (Array.isArray(t) && +t[3] > 0) out.push(Object.assign({ d: +t[0], area: t[1], floor: t[2], amt: +t[3], direct: t[4] === 1 }, it.bld ? {} : { name: nm(d, j, n), jibun: j })); }
    } else for (const b of (villaDoc && villaDoc.b) || []) {
      if (!b || !inB(b.d, b.j, b.n)) continue;
      for (const t of b.tr || []) if (Array.isArray(t) && +t[1] > 0) out.push(Object.assign({ d: +t[0], area: t[2], floor: t[4], amt: +t[1], land: t[3] }, it.bld ? {} : { name: nm(b.d, b.j, b.n), jibun: b.j }));
    }
    return out.sort(byDate);
  }
  const rentDocDeals = (doc, pick, deal, withName) => doc && Array.isArray(doc.units) ? rentDeals(doc.units, pick, deal, withName) : [];
  /** 단독·다가구 동 거래: 매매 house ta(최근 2년) + e[동].sold(그 이전) — [연월일, 동, 유형, 가린 지번, 연면적, 대지면적, 준공, 금액, 거래 방식]
      전월세 e[동].rl [연월일, 유형, 계약면적, 보증금, 월세, 신규/갱신](없으면 시군구 최근 rr 중 그 동) */
  function houseDeals(it, hs, deal) {
    if (!hs) return [];
    const e = (hs.e && hs.e[it.dong]) || {};
    if (deal === 's') {
      const seen = new Set(), out = [];
      for (const x of [].concat(hs.ta || hs.rt || [], e.sold || [])) {
        if (!Array.isArray(x) || x[1] !== it.dong || !(+x[7] > 0)) continue;
        const k = x.slice(0, 8).join('|'); if (seen.has(k)) continue; seen.add(k);
        out.push({ d: +String(x[0]).slice(0, 8), type: x[2] || '', area: x[4], land: x[5], by: x[6] || '', amt: +x[7], direct: x[8] === '직거래' });
      }
      return out.sort(byDate);
    }
    const src = Array.isArray(e.rl) ? e.rl.map(x => [x[0], x[1], x[2], x[3], x[4], x[5]]) : (hs.rr || []).filter(x => Array.isArray(x) && x[1] === it.dong).map(x => [x[0], x[2], x[3], x[4], x[5], x[6]]);
    return src.map(x => ({ d: +String(x[0]).slice(0, 8), type: x[1] || '', area: x[2], dep: +x[3] || 0, rent: +x[4] || 0, ct: x[5] || '' }))
      .filter(r => deal === 'j' ? r.rent === 0 && r.dep > 0 : r.rent > 0).sort(byDate);
  }
  /** 단독·다가구 동 목록이 '동 전체'인지(rl 있음) '시군구 최근 30건 중'인지 */
  const houseRentScope = (it, hs) => hs && hs.e && hs.e[it.dong] && Array.isArray(hs.e[it.dong].rl) ? 'dong' : 'sgg30';

  /* ---------- 카드의 '고른 평형' 하나 → 요약 줄·목록·그래프가 모두 이것만 읽음(1/2 독립 시험: 소형을 골랐는데 목록·그래프에 84·125㎡가 섞임) ----------
     sel = {t: 'all'} 전체 평형 | {t: 'size', v: 's'|'m'|'l'} 지도에서 고른 크기 | {t: 'band', v: '59㎡대'} 카드에서 고른 평형
     오피스텔 전월세는 말풍선에 나온 바로 그 평형(rentPick)까지 좁힘 — 평형 이름은 지도 자료와 계약 파일이 같음. 매매와 빌라는 평형 이름이 없어 크기(소형·중형·대형)로 나눔. 단독·다가구는 평형이 없어 늘 전체 면적
     → {all, label, row(오피스텔 전월세 요약 줄 | null), size, keep(거래) 참이면 이 평형} */
  const SIZE_T = { s: '소형(전용 60㎡ 미만)', m: '중형(전용 60~85㎡)', l: '대형(전용 85㎡ 초과)' };
  /* 전용㎡ → 평형 이름(엔진 build_site BINS 와 같은 경계, 오피스텔 전국 계약 820,506건의 이름과 모두 같음 1/2). 계약 파일이 없어 대체 자료(offi jl·wr)를 쓸 때 줄마다 평형을 정함 */
  const BINS = [[0, 45, '40㎡ 이하'], [45, 55, '49㎡대'], [55, 65, '59㎡대'], [65, 80, '74㎡대'], [80, 90, '84㎡대'], [90, 105, '99㎡대'], [105, 125, '114㎡대'], [125, 150, '135㎡대'], [150, Infinity, '150㎡ 이상']];
  const bandOf = a => +a > 0 ? (BINS.find(b => +a >= b[0] && +a < b[1]) || [])[2] || '' : '';
  const szOf = a => (root.JDJ_MAPC || require('./map-core.js')).sizeOf(+a);
  function cardSel(it, deal, sel) {
    const t = sel && sel.t, rent = it.kind === 'o' && deal !== 's', L = it.rent || [], yes = () => true;
    if (it.kind === 'd') return { all: true, label: '전체 면적', row: null, size: '', keep: yes };
    if (!t || t === 'all' || !sel.v) return { all: true, label: '전체 평형', row: rent ? rentPick(L, deal) : null, size: '', keep: yes };
    const br = t === 'band' ? L.find(r => r.band === sel.v) || null : null, size = t === 'band' ? (br ? szOf(br.area) : '') : sel.v;
    if (rent) {
      const row = t === 'band' ? br : rentPick(L.filter(r => szOf(r.area) === size), deal), band = row ? row.band : t === 'band' ? sel.v : '';
      return { all: false, label: band || SIZE_T[size] || '', row, size, keep: d => band ? (d.band || bandOf(d.area)) === band : szOf(d.area) === size };
    }
    return { all: false, label: SIZE_T[size] || '', row: null, size, keep: d => !!size && szOf(d.area) === size };
  }
  /** 카드에서 고를 수 있는 평형 단추 [{t, v, label}] — 늘 '전체 평형'이 맨 앞. 거래가 있는 평형만(지금 고른 것은 거래가 없어도 남김) */
  function cardSizes(it, deal, list, sel) {
    if (it.kind === 'd') return [];
    const now = cardSel(it, deal, sel), out = [{ t: 'all', v: '', label: '전체 평형', on: now.all }];
    if (it.kind === 'o' && deal !== 's') { for (const r of (it.rent || []).slice().sort((a, b) => a.area - b.area)) out.push({ t: 'band', v: r.band, label: r.band, on: !now.all && now.label === r.band }); }
    else for (const k of ['s', 'm', 'l']) if ((list || []).some(d => szOf(d.area) === k) || (!now.all && now.size === k)) out.push({ t: 'size', v: k, label: SIZE_T[k].split('(')[0], on: !now.all && now.size === k });
    if (!now.all && !out.some(x => x.on)) out.push({ t: 'size', v: now.size, label: now.label.split('(')[0], on: true });
    return out.length > 2 || !now.all ? out : [];
  }

  /* ---------- 거래 파일 읽기: 받기 → 모양 검사 → 고르기를 여기 한 곳에서 하고, 화면(요약·목록·그래프)은 결과만 봄(1/2 독립 시험: 깨진 자료를 '계약 0건'이라고 함) ----------
     결과 {st, why, list, from}  st = 'ok' 계약이 있음 · 'zero' 빈 것이 맞음(이때만 '계약이 없어요'라고 말함) · 'no' 못 읽음(why: miss 그 지역 자료 없음 · fail 못 받음 · bad 모양이 깨짐 · diff 지도 자료에는 계약이 있다고 적혀 있음)
     칸 약속은 전국 공개 파일을 세어 정함(1/2, 254개 시·군·구: 오피스텔 832,181줄 · 전월세 1,614,141줄 · 빌라 매매 1,530,769줄 · 단독 303,630줄) */
  const isO = x => !!x && typeof x === 'object' && !Array.isArray(x), fin = x => typeof x === 'number' && isFinite(x);
  /* 상한: 전국에서 가장 큰 값(금액 373만 8,600만원 · 월세 3,600만원 · 면적 2만 430㎡ · 층 -5~68)보다 넉넉하고, 날짜가 금액 칸에 들어온 것(2천만대)은 걸림 */
  const T = { A: x => fin(x) && x > 0 && x < 1e6, N: x => fin(x) && x >= 0 && x < 1e6, I: x => Number.isInteger(x) && x > -20 && x < 200, P: x => Number.isInteger(x) && x > 0 && x <= 1e7, Z: x => Number.isInteger(x) && x >= 0 && x <= 1e7, W: x => Number.isInteger(x) && x >= 0 && x <= 1e5,
    V: x => typeof x === 'string' && /^[가-힣][가-힣0-9·.\- ]*(동|읍|면|리|가|로)( \(.+\))?$/.test(x), B: x => x === 0 || x === 1, R: x => x === 0 || x === 1 || x === 2,
    G: x => typeof x === 'string', S: x => typeof x === 'string' && x.trim() !== '', C: x => x === '' || x === '신규' || x === '갱신', O: f => x => x === null || f(x),
    D: x => { const t = typeof x === 'number' || typeof x === 'string' ? String(x) : ''; if (!/^(19|20)\d{6}$/.test(t)) return false; const y = +t.slice(0, 4), m = +t.slice(4, 6), d = +t.slice(6); return m > 0 && m < 13 && d > 0 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate(); } };
  const ROW = { offiS: [T.D, T.A, T.I, T.P, T.B, T.Z], offiJ: [T.D, T.A, T.I, T.P, T.R], offiW: [T.D, T.A, T.I, T.Z, T.W, T.R], rent: [T.D, T.A, T.I, T.Z, T.W, T.R], vh: [T.D, T.A, T.I, T.P, T.B],
    vb: [T.D, T.P, T.A, T.O(T.N), x => T.G(x) || fin(x)], hs: [T.D, T.V, T.G, T.G, T.N, T.N, T.G, T.P, T.G], rl: [T.D, T.G, T.A, T.Z, T.W, T.C], rr: [T.D, T.V, T.G, T.A, T.Z, T.W, T.C], price: [T.D, T.A, T.O(T.I), T.P] };
  const fits = (w, r) => Array.isArray(r) && r.length >= w.length && w.every((g, i) => g(r[i])), rowsOk = (k, L) => Array.isArray(L) && L.every(r => fits(ROW[k], r)), paid = L => L.every(t => t[3] + t[4] > 0),
    counted = u => { const j = u[10].filter(t => t[4] === 0).length; return u[5] === j && u[6] === u[10].length - j; };      // 파일이 평형마다 적은 전세·월세 건수 = 실제 줄 수(전국 234,072평형 모두 같음 1/2) — 일부 줄만 빠진 자료를 알아봄
  /** 파일의 뼈대(묶음과 줄 머리)가 약속대로인지 — 머리가 깨지면 어느 건물 것인지 모르므로 파일을 믿지 않음. 같은 문서는 한 번만 봄 */
  const HEAD = {
    offi: j => Array.isArray(j.units) && j.units.every(u => isO(u) && T.V(u.d) && T.G(u.j) && T.G(u.n) && (u.t === undefined || Array.isArray(u.t)) && Array.isArray(u.jl) && Array.isArray(u.wr)),
    rent: j => Array.isArray(j.units) && j.units.every(u => Array.isArray(u) && u.length > 10 && T.V(u[0]) && T.G(u[1]) && T.S(u[2]) && T.G(u[3]) && T.A(u[4]) && Array.isArray(u[10])),
    vh: j => isO(j.ta) && Object.keys(j.ta).every(k => k.split('|').length === 3 && T.V(k.split('|')[0]) && Array.isArray(j.ta[k])),
    vb: j => Array.isArray(j.b) && j.b.every(b => isO(b) && T.V(b.d) && T.G(b.j) && T.G(b.n) && Array.isArray(b.tr)),
    house: j => isO(j.e) && Array.isArray(j.ta) && Array.isArray(j.rr) && j.ta.concat(j.rr).every(x => Array.isArray(x) && T.V(x[1])) && Object.keys(j.e).every(d => T.V(d) && isO(j.e[d]) && Array.isArray(j.e[d].sold) && (j.e[d].rl === undefined || Array.isArray(j.e[d].rl))),
    /* 지도 요약 파일(pmap/…): 말풍선과 카드 요약 줄의 자료 */
    mapo: j => T.G(j.to) && Array.isArray(j.b) && j.b.every(r => Array.isArray(r) && r.length > 9 && T.V(r[0]) && T.G(r[1]) && T.A(r[4]) && T.A(r[5]) && T.A(r[6]) && T.Z(r[8]) && bands(r[9])),
    mapv: j => T.G(j.to) && Array.isArray(j.dn) && j.dn.every(r => Array.isArray(r) && r.length > 7 && T.V(r[0]) && T.A(r[1]) && T.A(r[2]) && lastOk(r[7])) && (j.b === undefined || Array.isArray(j.b) && j.b.every(r => Array.isArray(r) && r.length > 8 && T.V(r[0]) && T.G(r[1]) && T.G(r[2]) && T.A(r[3]) && T.A(r[4]) && lastOk({ s: r[5], j: r[7], w: r[8] }))),
    mapd: j => T.G(j.to) && Array.isArray(j.dn) && j.dn.every(r => Array.isArray(r) && r.length > 5 && T.V(r[0]) && T.A(r[1]) && T.A(r[2]) && Array.isArray(r[4]) && r[4].every(x => Array.isArray(x) && T.S(x[0]) && T.Z(x[1]) && T.Z(x[2])) && lastOk(r[5])),
    mapr: j => Array.isArray(j.d) && j.d.every(r => Array.isArray(r) && r.length > 5 && T.V(r[0]) && T.S(r[1]) && T.G(r[2]) && bands(r[5]) && r[5]),
  };
  const bands = L => L == null || Array.isArray(L) && L.every(x => Array.isArray(x) && x.length > 6 && T.S(x[0]) && T.A(x[1]) && T.Z(x[2]) && T.Z(x[3]));
  const lastOk = o => o == null || isO(o) && ['s', 'j', 'w'].every(k => o[k] == null || Array.isArray(o[k]) && T.D(o[k][0]) && T.Z(o[k][1]) && (k !== 'w' || T.P(o[k][2])));
  const SEEN = typeof WeakMap === 'function' ? new WeakMap() : null;
  function docOk(k, j) { if (!isO(j)) return false; const m = SEEN && SEEN.get(j) || {}; if (m[k] === undefined) { try { m[k] = !!HEAD[k](j); } catch (e) { m[k] = false; } if (SEEN) SEEN.set(j, m); } return m[k]; }
  /* 단독·다가구 rl(동별 전월세)은 엔진이 계약이 없는 동에서만 뺌 — 다른 칸(r12 · 구 최근 계약)에 그 동 계약이 있으면 빠진 것이 잘못. 구 최근 30건으로 대신하면 일부만 보이므로 쓰지 않음 */
  /** 이 건물(동)의 줄이 모두 약속대로면 {list, from} · 아니면 null. 한 줄이라도 깨졌으면 나머지만 골라 보이지 않음 */
  function pickRows(it, deal, k, j) {
    const inB = (d, p, n) => it.bld ? `${d}|${jbN(p)}|${n || ''}` === `${it.dong}|${jbN(it.jibun)}|${it.bname || ''}` : inDong(it, d), rentRows = pick => { const U = j.units.filter(pick); return U.every(u => rowsOk('rent', u[10]) && paid(u[10]) && counted(u)); };
    if (k === 'offi') { const u = j.units.find(x => x.d === it.dong && jbN(x.j) === jbN(it.jibun) && (!it.okey || O().keyOf(x) === it.okey)); if (!u) return { list: [], none: true };
      if (deal === 's') return (u.t === undefined ? !u.s && !u.hi : rowsOk('offiS', u.t)) ? { list: offiDeals(it, j, null, 's') } : null;      // 엔진은 매매가 한 번도 없던 건물에서만 t 를 뺌(그때 s·hi 도 없음)
      return rowsOk(deal === 'j' ? 'offiJ' : 'offiW', deal === 'j' ? u.jl : u.wr) && (deal === 'j' || u.wr.every(t => t[4] > 0)) ? { list: offiDeals(it, j, null, deal) } : null; }
    if (k === 'rent') return it.kind === 'o' ? rentRows(x => x[0] === it.dong && jbN(x[3]) === jbN(it.jibun)) && { list: offiDeals(it, null, j, deal) } : rentRows(u => inB(u[0], u[3], u[1])) && { list: villaDeals(it, null, null, j, deal) };
    if (k === 'vh') { const B = Object.keys(j.ta).filter(x => { const [d, p, n] = x.split('|'); return inB(d, p, n); });      // 동 전체: 지도가 적은 건물 수보다 적으면 건물이 통째로 빠진 것(전국 4,720동 모두 같음 1/2)
      return B.every(x => j.ta[x].length && rowsOk('vh', j.ta[x])) && !(it.zone && it.nb > B.length) && { list: villaDeals(it, null, j, null, 's') }; }
    if (k === 'vb') return j.b.every(b => !inB(b.d, b.j, b.n) || rowsOk('vb', b.tr)) && { list: villaDeals(it, j, null, null, 's') };
    if (/ /.test(it.dong)) return { list: [], ri: true };                  // 단독·다가구 거래 파일은 읍·면까지만 나뉨(전국 6,051개 리) — 0건이 아니라 나눠 볼 수 없는 것
    const e = j.e[it.dong]; if (!e) return it.e || j.ta.some(x => x[1] === it.dong) || j.rr.some(x => x[1] === it.dong) ? null : { list: [] };      // 지도나 이 파일의 다른 칸에는 있는 동인데 동 묶음이 빠짐
    if (deal === 's') return j.ta.every(x => x[1] !== it.dong || fits(ROW.hs, x)) && rowsOk('hs', e.sold) && { list: houseDeals(it, j, 's') };
    return (e.rl ? rowsOk('rl', e.rl) && paid(e.rl) : !(e.r12 > 0) && !j.rr.some(x => x[1] === it.dong)) && { list: houseDeals(it, j, deal), cut: !!e.rl && e.rl.length >= 60 };      // rl = 그 동 최근 60건까지 — 60건이 꽉 찼으면 더 오래된 계약은 이 목록 밖
  }
  /** 지도 자료가 아는 계약과 맞는지: 지도가 센 건수보다 적거나, 지도가 아는 마지막 계약이 목록에 없으면 일부가 빠진 것 → 0건이라고도, 그것이 전부라고도 하지 않음 */
  function agrees(it, deal, from, list) {
    const mo = x => +String(x).slice(0, 4) * 12 + +String(x).slice(4, 6), in3 = d => { const y = mo(it.rto || it.to || ''); return !!y && y - mo(d) <= 35; }, has = d => list.some(t => +t.d === +d);      // 개별 거래를 최근 36개월(기준 달 포함)만 싣는 파일: 202612 이면 2024.01 부터
    if (it.kind === 'o') return deal === 's' ? !(it.sale && !list.length) && !(it.lastS && in3(it.lastS.d) && !has(it.lastS.d)) : list.length >= (it.rent || []).reduce((n, r) => n + ((deal === 'j' ? r.nj : r.nw) || 0), 0);
    if (it.kind === 'd' && deal !== 's' && !list.length && (it.rent || []).some(r => (deal === 'j' ? r.nj : r.nw) > 0)) return false;
    if (it.kind === 'v' && it.zone && !list.length && (deal === 's' ? it.sum && it.sum.n > 0 : deal === 'j' ? it.j : it.w)) return false;      // 동 요약 값이 있는데 0건
    const L = it.last && it.last[deal]; return !L || (from === 'rent' && !in3(L.d)) || has(L.d);
  }
  /** get(경로) → Promise(문서, 404 는 null, 그 밖의 실패는 던짐) · drop(경로) = 기억한 것을 버림(다시 열면 새로 받게). 그 거래에 필요한 파일만 받음 */
  async function loadDeals(it, deal, get, drop) {
    const g = it.code, P = it.kind === 'o' ? deal === 's' ? [['offi', 'offi/']] : [['rent', 'rent/o/'], ['offi', 'offi/']] : it.kind === 'v' ? deal === 's' ? [['vh', 'villa/h/'], ['vb', 'villa/']] : [['rent', 'rent/v/']] : [['house', 'house/']];
    const no = (why, p) => { if (p && drop) drop(p); return { st: 'no', why, list: [], from: '' }; };
    for (const [k, d] of P) {                                              // 앞 파일이 없을 때(404)만 다음 파일로
      const p = d + g + '.json'; let j; try { j = await get(p); } catch (e) { return no('fail', p); }
      if (j === null || j === undefined) continue;
      if (!docOk(k, j)) return no('bad', p); let r; try { r = pickRows(it, deal, k, j); } catch (e) { r = null; } if (!r) return no('bad', p);
      if (r.ri) return no('ri');
      if (k === 'offi' && deal !== 's' && !r.list.length) return no('miss');      // 대체 자료에도 없으면 전월세 파일이 없는 것이지 0건이 아님
      if (!(r.cut && !r.list.length) && !agrees(it, deal, k, r.list)) return no('diff', p);
      return { st: r.list.length ? 'ok' : 'zero', why: '', list: r.list, from: k, doc: j };
    }
    return no('miss');
  }
  const NO_TXT = { miss: '이 지역의 거래 파일이 아직 없어', fail: '실거래 자료를 불러오지 못해', bad: '받은 자료가 깨져 있어', diff: '자료가 바뀌는 중이라 서로 맞지 않아', ri: '공개 자료가 읍·면까지만 나뉘어 있어 이 리만의' };

  const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ymdT = d => { const t = String(d || ''); return /^\d{8}$/.test(t) ? `${t.slice(0, 4)}.${t.slice(4, 6)}.${t.slice(6, 8)}` : t; };
  const won = v => M().won(Math.round(v));
  /** 거래 목록 → 표 HTML(앞 show 건, 나머지는 '더보기' — 화면의 price-sheet wireMore 와 같은 .jps-more/.jps-morebtn). kind 'd' 는 연면적·대지면적·유형 칸 */
  function dealsHtml(list, deal, o) {
    o = o || {}; const show = o.show || 10, cap = o.cap || 300, L = (list || []).slice(0, cap);
    if (!L.length) return '';
    const head = deal === 's' ? '거래금액' : deal === 'j' ? '전세보증금' : '보증금 / 월세';
    const what = t => o.kind === 'd'
      ? `${escH(t.type || (deal === 's' ? '단독·다가구' : ''))}<br><small>${t.area ? (deal === 's' ? '연면적 ' : '계약 ') + escH(t.area) + '㎡' : ''}${t.land ? ' · 대지 ' + escH(t.land) + '㎡' : ''}${t.by ? ' · ' + escH(t.by) + '년' : ''}</small>`
      : `${t.name ? `<b class="kdl-n">${escH(t.name)}</b><br>` : ''}${t.area != null ? '전용 ' + escH(t.area) + '㎡' : ''}${t.floor != null && t.floor !== '' ? ` · ${escH(t.floor)}층` : ''}`;
    const val = t => deal === 's' ? `<b>${escH(won(t.amt))}</b>${t.direct ? '<br><small class="jps-dir">직거래</small>' : ''}`
      : deal === 'j' ? `<b>${escH(won(t.dep))}</b>` : `<b>${escH(t.dep > 0 ? won(t.dep) : '0원')}</b><br><small>월 ${escH(Math.round(t.rent).toLocaleString('ko-KR'))}만원</small>`;
    const row = (t, i) => `<tr${i >= show ? ' class="jps-more" hidden' : ''}><td class="jps-dt">${escH(ymdT(t.d))}${t.ct ? `<br><small>${escH(t.ct)}</small>` : ''}</td><td class="n">${what(t)}</td><td class="n">${val(t)}</td></tr>`;
    return `<div class="jps-tbl"><table><thead><tr><th>계약일</th><th class="n">${o.kind === 'd' ? '유형·면적' : (o.named ? '건물·전용·층' : '전용·층')}</th><th class="n">${head}</th></tr></thead><tbody>${L.map(row).join('')}</tbody></table></div>`
      + (L.length > show ? `<button type="button" class="jps-morebtn" data-jps-more>더보기 (${L.length - show}건 더)</button>` : '')
      + (list.length > cap ? `<p class="jps-note">최근 ${cap.toLocaleString('ko-KR')}건까지 보여 드려요(모두 ${list.length.toLocaleString('ko-KR')}건).</p>` : '');
  }

  /* ---------- 찾기(종류별) ---------- */
  const norm = s => String(s || '').toLowerCase().replace(/[\s()·\-.,]/g, '');
  /** 항목 목록에서 이름·동·지번으로 찾기 → 점수 높은 순 최대 limit */
  function search(items, q, limit) {
    const t = norm(q); if (t.length < 2) return [];
    const out = [];
    for (const it of items || []) {
      const nm = norm(it.name), dn = norm(it.dong), jb = norm(it.jibun);
      let sc = 0;
      if (nm === t) sc = 100; else if (nm.indexOf(t) >= 0) sc = 60; else if (dn && t.indexOf(dn) >= 0 && (!jb || t.indexOf(jb) >= 0 || nm.indexOf(t.replace(dn, '')) >= 0)) sc = jb && t.indexOf(jb) >= 0 ? 80 : 30;
      else if (jb && t === dn + jb) sc = 90;
      if (sc) out.push({ it, sc });
    }
    return out.sort((a, b) => b.sc - a.sc || (b.it.n || 0) - (a.it.n || 0)).slice(0, limit || 8).map(x => x.it);
  }

  /* ---------- 주소 ---------- */
  const SITE = () => (root.JDJ_BASE && root.JDJ_BASE.SITE) || '../';   // 화면 주소 기준(map-core 가 JDJ_BASE 를 정함 — 이 파일보다 늦게 읽혀서 부를 때 읽음)
  /** 각 종류 화면 주소(같은 숫자를 자세히) */
  function pageUrl(it, sd) {
    if (it.kind === 'o') return SITE() + 'mine/?t=o&og=' + encodeURIComponent(it.code) + '&ob=' + encodeURIComponent(it.okey);
    if (it.kind === 'v') return SITE() + 'mine/?t=v&vg=' + encodeURIComponent(it.code) + (it.bld && it.vkey ? '&vb=' + encodeURIComponent(it.vkey) : '');
    if (it.kind === 'bld' || it.kind === 'land') return SITE() + 'map/?' + MB().detailQuery(it);
    if (it.kind === 'd') return SITE() + 'jeonse/?k=d' + (sd ? '&sd=' + encodeURIComponent(sd) : '') + '&g=' + encodeURIComponent(it.code) + '&d=' + encodeURIComponent(it.dong);
    return '';
  }

  const API = { ymdS, oldD, newPick, RENT_MIN, KINDS, DEALS, kindOk, dealOk, shows, prOk, prRange, monthsFrom, lastAny, rentU, rentOf, rentPick, aptU, offiItem, villaDong, villaBld, houseDong, houseSale, houseRentPick, valueOf, lastOf, mergeRent, aptRent, search, pageUrl, ymS, wolse,
    rentRow, rentDeals, loadDeals, docOk, fits, ROW, NO_TXT, cardSel, cardSizes, bandOf, szOf, offiDeals, villaDeals, houseDeals, houseRentScope, dealsHtml };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_MAPK = API;
})(typeof window !== 'undefined' ? window : globalThis);
