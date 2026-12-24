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
    { id: 'bld', t: '상가·건물', c: '#7B3FC4', tag: '상' }, { id: 'land', t: '토지', c: '#2E7D4F', tag: '땅' }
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
  function rentOf(rb, meta, dong, name, jibun) {
    const u = rentU(rb, dong, name, jibun), t = R().series(u, meta);
    const j = R().latest(t.j, t.months), wd = R().latest(t.wd, t.months), wr = R().latest(t.wr, t.months);
    const ja = j ? null : lastAny(t.j, t.months), wda = wd && wr ? null : lastAny(t.wd, t.months), wra = wd && wr ? null : lastAny(t.wr, t.months);
    return { band: rb[0], area: rb[1], nj: rb[2] || 0, nw: rb[3] || 0, j, wd: wd && wr ? wd : null, wr: wd && wr ? wr : null,
      jOld: ja, wOld: wda && wra ? { dep: wda.v, rent: wra.v, at: wra.at > wda.at ? wra.at : wda.at } : null, u };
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
    return [code, dong, apt, b[0], b[1], b[2] || 0, s, c.map(n => String.fromCharCode(48 + n)).join(''), jibun, 0,
      b[5] >= 0 ? [b[7] || 0] : [], (b[8] || []).map(t => [t[0], t[1], 0, t[2], 0, 0])];
  }

  /* ---------- 오피스텔(pmap/o/{구}.json) ---------- */
  /** 건물 한 줄 → 지도 항목 {kind:'o', key, name, dong, jibun, lat, lng, n, by, area, sale:{v, at, stale}|null, saleOld, rent:[rentOf…]} */
  function offiItem(r, doc, code) {
    const u = { d: r[0], j: r[1], n: r[2], by: r[3], a: r[4], s: r[7] };
    const ps = O().priceSeries(u, { hm: doc.hm, to: doc.to }), sale = O().latest(ps.s, ps.months), any = sale ? null : O().lastAny(ps.s, ps.months);
    const rmeta = { m0: doc.m0, to: doc.rto || doc.to };
    return { kind: 'o', code, key: 'o|' + code + '|' + O().keyOf(u), okey: O().keyOf(u), name: O().nameOf(u), dong: r[0], jibun: r[1], by: r[3] || null, area: r[4],
      lng: r[5], lat: r[6], n: r[8] || 0, to: doc.to, sale, saleOld: any, rent: (r[9] || []).map(rb => rentOf(rb, rmeta, r[0], r[2], r[1])) };
  }

  /* ---------- 빌라 동(pmap/v/{구}.json) · 단독·다가구 동(pmap/d/{구}.json) ---------- */
  /** 빌라 동 한 줄 → {kind:'v', zone:true, key, name, dong, lat, lng, sum(villa-core dongSum), j:{n, v, at}, w:{n, dep, rent, at}} */
  function villaDong(r, doc, code) {
    const sum = r[3] ? V().dongSum(null, { ds: { [r[0]]: r[3] } }, r[0]) : null;
    return { kind: 'v', zone: true, code, key: 'v|' + code + '|' + r[0], name: r[0] + ' 빌라', dong: r[0], lng: r[1], lat: r[2], nb: r[4] || (sum && sum.nb) || 0,
      n: (sum && sum.n) || 0, sum, to: doc.to, j: r[5] ? { n: r[5][0], v: r[5][1], at: r[5][2] } : null, w: r[6] ? { n: r[6][0], dep: r[6][1], rent: r[6][2], at: r[6][3] } : null };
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
    const e = r[3] || null;
    return { kind: 'd', zone: true, code, key: 'd|' + code + '|' + r[0], name: r[0] + ' 단독·다가구', dong: r[0], lng: r[1], lat: r[2], e, to: doc.to, ok: doc.ok,
      n: (e && (e.t12 || 0)) + rent.reduce((a, x) => a + x.nj + x.nw, 0), rent };
  }

  /* ---------- 말풍선 값 ---------- */
  const eok = man => root.JDJ_MAPC ? root.JDJ_MAPC.eokShort(man) : (typeof require === 'function' ? require('./map-core.js').eokShort(man) : String(man));
  const ymS = ym => { const t = String(ym || ''); return /^\d{6}/.test(t) ? `${t.slice(2, 4)}.${+t.slice(4, 6)}월` : ''; };
  const wolse = (dep, rent) => `${eok(dep) || '0'}/${Math.round(rent).toLocaleString('ko-KR')}만`;
  /** 항목·거래 → {main(최근 값 글자), old(최근 값이 없을 때 참고 글자), at(참고 날짜 'YY.M월'), v(정렬용 숫자)} — 값이 없으면 main·old 모두 '' */
  function valueOf(it, deal) {
    const v = valueOf0(it, deal);
    /* 참고 값은 자료 끝에서 3년 안의 것만 말풍선에(그보다 오래된 시세는 카드에서만 날짜와 함께) — 아파트 시세 목록(최근 3년)과 같은 범위 */
    if (v.old && v.atYm && it.to && M().ymDiff(v.atYm, String(it.to).slice(0, 6)) >= 36) return { main: '', old: '', at: '', v: 0 };
    return v;
  }
  function valueOf0(it, deal) {
    const none = { main: '', old: '', at: '', v: 0 };
    if (it.kind === 'bld' || it.kind === 'land') return MB().valueOf(it, deal);   // 상가·건물·토지 동 요약(매매만) — 상가·건물·땅 지도와 같은 값
    if (it.kind === 'o') {
      if (deal === 's') return it.sale ? { main: eok(it.sale.v), old: '', at: '', v: it.sale.v } : it.saleOld ? { main: '', old: eok(it.saleOld.v), at: ymS(it.saleOld.at), atYm: it.saleOld.at, v: 0 } : none;
      const r = rentPick(it.rent, deal); if (!r) return none;
      if (deal === 'j') return r.j ? { main: '전세 ' + eok(r.j.v), old: '', at: '', v: r.j.v, band: r.band } : r.jOld ? { main: '', old: '전세 ' + eok(r.jOld.v), at: ymS(r.jOld.at), atYm: r.jOld.at, v: 0, band: r.band } : none;
      return r.wr ? { main: wolse(r.wd.v, r.wr.v), old: '', at: '', v: r.wr.v, band: r.band } : r.wOld ? { main: '', old: wolse(r.wOld.dep, r.wOld.rent), at: ymS(r.wOld.at), atYm: r.wOld.at, v: 0, band: r.band } : none;
    }
    if (it.kind === 'v') {
      if (deal === 's') return it.sum && it.sum.price > 0 ? { main: eok(it.sum.price), old: '', at: '', v: it.sum.price } : none;
      if (deal === 'j') return it.j && it.j.v > 0 ? { main: '전세 ' + eok(it.j.v), old: '', at: '', v: it.j.v } : none;
      return it.w && it.w.rent > 0 ? { main: wolse(it.w.dep, it.w.rent), old: '', at: '', v: it.w.rent } : none;
    }
    if (it.kind === 'd') {
      if (deal === 's') return it.e && it.e.p36 > 0 ? { main: eok(it.e.p36), old: '', at: '', v: it.e.p36 } : none;
      const r = houseRentPick(it, deal); if (!r) return none;
      if (deal === 'j') return r.j ? { main: '전세 ' + eok(r.j.v), old: '', at: '', v: r.j.v, band: r.band } : r.jOld ? { main: '', old: '전세 ' + eok(r.jOld.v), at: ymS(r.jOld.at), atYm: r.jOld.at, v: 0, band: r.band } : none;
      return r.wr ? { main: wolse(r.wd.v, r.wr.v), old: '', at: '', v: r.wr.v, band: r.band } : r.wOld ? { main: '', old: wolse(r.wOld.dep, r.wOld.rent), at: ymS(r.wOld.at), atYm: r.wOld.at, v: 0, band: r.band } : none;
    }
    return none;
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
    const meta = { m0: j.m0, to: j.to }; let n = 0;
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
    if (deal === 'j') return r.j ? { main: '전세 ' + eok(r.j.v), old: '', at: '', v: r.j.v, band: r.band, r } : r.jOld ? { main: '', old: '전세 ' + eok(r.jOld.v), at: ymS(r.jOld.at), v: 0, band: r.band, r } : null;
    return r.wr ? { main: wolse(r.wd.v, r.wr.v), old: '', at: '', v: r.wr.v, band: r.band, r } : r.wOld ? { main: '', old: wolse(r.wOld.dep, r.wOld.rent), at: ymS(r.wOld.at), v: 0, band: r.band, r } : null;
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
    if (it.kind === 'v') return SITE() + 'mine/?t=v&vg=' + encodeURIComponent(it.code);
    if (it.kind === 'bld' || it.kind === 'land') return SITE() + 'map/?' + MB().detailQuery(it);
    if (it.kind === 'd') return SITE() + 'jeonse/?k=d' + (sd ? '&sd=' + encodeURIComponent(sd) : '') + '&g=' + encodeURIComponent(it.code) + '&d=' + encodeURIComponent(it.dong);
    return '';
  }

  const API = { KINDS, DEALS, kindOk, dealOk, shows, monthsFrom, lastAny, rentU, rentOf, rentPick, aptU, offiItem, villaDong, houseDong, houseRentPick, valueOf, mergeRent, aptRent, search, pageUrl, ymS, wolse };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_MAPK = API;
})(typeof window !== 'undefined' ? window : globalThis);
