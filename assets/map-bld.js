/* 집예보 지도 '상가·건물·토지' 동 요약과 찾기 — 아파트 지도(map/ 종류 줄 '전체·상가·건물·토지')와 상가·건물·땅 지도(map/?k=bld·?k=land)가 함께 쓴다.
   대표 12/25 08:18 '건물 지도에서 검색하려고 했는데 안 나오네? 모든 통계가 지도로도 나와야 하는데'.
   자료: jangdaejang-data data/bmap/index.json · bmap/{구}.json(엔진 scripts/bldmap.py — 최근 5년, 지번 없음), assets/bjd.json(법정동 이름: 행정안전부 법정동코드).
   숫자는 상가·건물·땅 지도와 같은 계산(assets/bldmap-core.js filter·byDong·stat·landRows)만 쓴다 — 두 화면의 동 말풍선 숫자가 같다.
   위치 원칙(bldmap-core 와 같음): 지번은 자료에 없고 되살리지 않는다. 동 요약은 동 가운데 한 점(정확한 위치가 아니라 동네 위치).
   window.JDJ_MAPB / node require — 시험 tools/map-bld-test.js */
(function (root) {
  'use strict';
  const B = () => root.JDJ_BMAPC || (typeof require === 'function' ? require('./bldmap-core.js') : null);
  const YR = 3;                                          // 상가·건물·땅 지도 기본 기간(최근 3년)과 같게
  const KIND = {
    bld: { id: 'bld', t: '상가·건물', tag: '상', c: '#1F4E8C' },
    land: { id: 'land', t: '토지', tag: '땅', c: '#2E7D4F' }
  };

  /* ---------- 동 가운데 ---------- */
  /** ① 공동주택 동 가운데(assets/dong) ② 구 파일 dc ③ dc 의 '읍·면 ○○리' 점들 가운데(땅 묶음은 읍·면 단위) ④ 구 가운데 둘레 → {lat, lng, src} | null */
  function centerOf(g, dong, rows, dc, gc, i, n) {
    const c = B().dongCenter(g, dong, rows, dc); if (c) return c;
    const pre = String(dong || '') + ' ', pts = Object.keys(dc || {}).filter(k => k.indexOf(pre) === 0).map(k => dc[k]).filter(Array.isArray);
    if (pts.length) return { lng: pts.reduce((a, p) => a + p[0], 0) / pts.length, lat: pts.reduce((a, p) => a + p[1], 0) / pts.length, src: 'adm' };
    if (gc) { const p = B().ring(gc, g + dong, i || 0, Math.max(8, n || 8), 900); return { lat: p.lat, lng: p.lng, src: 'sgg' }; }
    return null;
  }

  /* ---------- 동 요약 항목 ---------- */
  /** '장흥읍 건산리'처럼 읍·면 아래 리 — 리마다 위치 자료가 없어 모두 읍·면 가운데 한 점에 겹쳐 하나만 보였어요(전수 점검 12/25). 땅처럼 읍·면 하나로 묶고 카드 목록에 리를 적어요 */
  const RI = /^[가-힣0-9]+[읍면] [가-힣0-9]+리$/;
  /** 상가·건물 구 파일 → 동 요약 [{kind:'bld', zone, code, key, name, dong, lat, lng, n, nk:{c,g}, med(총액 가운데), last, list, to}] — 상가·건물 지도 동 말풍선과 같은 값 */
  function bldItems(doc, g, deals, rows, gc) {
    if (!doc) return [];
    const C = B(), to = doc.to || '', list = C.filter(deals || C.decode(doc), { types: { c: true, g: true }, years: YR, to }).map(d => RI.test(d.dong) ? Object.assign({}, d, { dong: d.dong.split(' ')[0], ri: d.dong.split(' ').slice(1).join(' ') }) : d);
    const groups = C.byDong(list, 't', 'l'), end = C.lastDay ? C.lastDay(doc, deals || null) : 0;   // 시·군·구 마지막 계약일(동마다 다르지 않게 — 기간 하나 규칙 12/26)
    return groups.map((o, i) => { const c = centerOf(g, o.dong, rows, doc.dc, gc, i, groups.length); if (!c) return null;
      const tr = end && C.recent ? C.recent(o.list, end, 't', 'l') : null;   // 총액 가운데(3.3㎡당 값을 못 낼 때만 말풍선에)도 같은 기간 규칙
      return { kind: 'bld', zone: true, code: g, key: 'bld|' + g + '|' + o.dong, name: o.dong + ' 상가·건물', dong: o.dong, lat: c.lat, lng: c.lng, approx: c.src === 'sgg',
        n: o.n, nk: o.nk, med: tr ? (tr.lead ? tr.lead.v : null) : o.med, med3: o.med, medP: tr && tr.lead ? tr.lead : null, end, um: unitMed(o.list, end), um3: unitMed(o.list),
        first: o.list.length ? o.list[o.list.length - 1].date : 0, last: o.last, list: o.list, to }; }).filter(Boolean);
  }
  /** 통건물 추정 위치(대표 12/26 05:20 'A안 보완') — 엔진 estbld 가 공개 건축물대장과 대지·연면적·준공 연도가 한 건물만 맞을 때만 붙인 약 100m 자리(est).
      지번·건물 이름은 없음(되살리지 않음). 후보가 여럿인 거래는 엔진이 공개하지 않아 여기 없어요. 공장·창고는 아직 추정 자료가 없어요.
      → [{kind:'bld', est:true, key, code, dong, lat, lng, d(거래), grade}] 최근 3년 */
  function estItems(doc, g) {
    const C = B(), to = doc && doc.to || '', t0 = C.since(String(to).slice(0, 6), YR), out = [];
    for (const d of C.decode(doc)) if (d.est && d.est.lat && d.date >= t0 && (d.k === 'g' || C.isInd(d)))
      out.push({ kind: 'bld', est: true, zone: false, key: 'est|' + g + '|' + d.id, code: g, dong: d.dong, name: `${d.dong} ${C.isInd(d) ? '공장·창고' : '통건물'} 거래`, lat: d.est.lat, lng: d.est.lng, grade: d.est.grade || 0, n: 1, d });
    return out;
  }

  /** 비교용 3.3㎡당 가운데값 — 상가는 크기 차이가 커서 총액보다 면적당 값이 비교에 나아요(대표 12/25 19:50).
      구분상가·사무실은 전용면적, 통건물은 대지면적 기준이 시장에서 쓰는 말이라 둘을 섞지 않고 거래가 더 많은 쪽 하나로 → {k, v(만원/3.3㎡), n, t('전용'|'대지')} | null */
  /* end(시·군·구 마지막 계약일)를 주면 기간 하나 규칙(bldmap-core recent): 3개월 가운데값 거래가 5건부터 3개월, 아니면 최근 1년 — 이름(label)·기간(from~to)을 같이.
     end 가 없으면 받은 목록 전체(최근 3년 — 흐름·예전 값 대조용 um3). 종류(구분상가 | 통건물)는 3년 거래가 많은 쪽 하나로 고정(기간마다 바뀌지 않게) */
  function unitMed(list, end) {
    const C = B(), nc = list.filter(d => d.k === 'c').length, ng = list.length - nc, k = ng > nc ? 'g' : 'c';
    let l = list.filter(d => d.k === k), per = null;
    let m3n = null; if (end && C.recent) { const r = C.recent(l, end, 'p', 'l'); if (!r.lead) return null; per = r.lead; m3n = r.m3.n; l = l.filter(d => +d.date >= +per.from && +d.date <= +per.to); }
    const v = C.stat(l, 'p', 'l');
    return v == null ? null : { k, v, n: C.unitRows(l, 'p', 'l').length, cnt: l.length, sh: k === 'g' ? l.filter(d => !C.plain(d) && C.unitRows([d], 'p', 'l').length).length : 0, t: k === 'g' ? '대지' : '전용',
      months: per ? per.months : 36, label: per ? C.periodName(per.months) : '최근 3년', from: per ? per.from : '', to: per ? per.to : '', m3n };   // n = 가운데값에 쓴 건수(통건물 대지는 지분 포함), sh = 그중 지분
  }
  /** 땅 묶음 → 동 요약 [{kind:'land', zone, code, key, name, dong, lat, lng, n, h, r, pj, top:{j, v}, to}] */
  function landItems(doc, g, rows, gc) {
    if (!doc || !doc.l) return [];
    const C = B(), lr = C.landRows(doc.l, YR, '');
    return lr.map((o, i) => { const c = centerOf(g, o.dong, rows, doc.dc, gc, i, lr.length); if (!c) return null;
      return { kind: 'land', zone: true, code: g, key: 'land|' + g + '|' + o.dong, name: o.dong + ' 토지', dong: o.dong, lat: c.lat, lng: c.lng, approx: c.src === 'sgg',
        n: o.n, h: o.h, r: o.r, pj: o.pj, top: topJimok(o.pj), to: doc.l.to || doc.to || '', pv: doc.l.pv || 1 }; }).filter(Boolean);   // pv 2 = 지목 가격에 지분 거래 포함(엔진 land_feed pjv)
  }
  /** 화면 안 자리 잡기(대표 12/25 19:50 '상가건물은 왜 지도에 매물 시세가 하나도 없지?') — 동 요약은 동 가운데 한 점이라, 확대하면 동 안을 보고 있어도
      가운데 점이 화면 밖이라 말풍선이 하나도 안 보였어요. 화면 안 고른 점마다 가장 가까운 동 가운데(= 그 동 땅으로 봄)를 찾아,
      가운데가 화면 밖인 동은 화면 안에서 그 동이 차지한 쪽의 가운데로 옮겨 보여 줘요(여전히 '동네 위치' — 개별 위치가 아님).
      items [{key, code, dong, lat, lng}] · bb {n, s, e, w} · sites [{id:'구|동', lat, lng}](거래가 없는 동 가운데도 넣어야 남의 땅을 차지하지 않음)
      → Map(key → {lat, lng}) 옮긴 것만. 같은 동의 상가·건물·토지는 위·아래로 나눠 겹치지 않게 */
  function spread(items, bb, sites, o) {
    o = o || {}; const out = new Map(); if (!bb || !items || !items.length) return out;
    const mx = o.mx == null ? 0.1 : o.mx, my = o.my == null ? 0.12 : o.my, dx = (bb.e - bb.w) * mx, dy = (bb.n - bb.s) * my;
    const ib = { w: bb.w + dx, e: bb.e - dx, s: bb.s + dy, n: bb.n - dy }, inside = p => p.lng >= ib.w && p.lng <= ib.e && p.lat >= ib.s && p.lat <= ib.n;
    const idOf = it => it.code + '|' + String(it.dong || '').split(' ')[0];
    const away = new Map();                                  // id → [그 동 항목…](가운데가 화면 밖인 것만)
    for (const it of items) { if (!it || it.lat == null || inside(it)) continue; const id = idOf(it); (away.get(id) || away.set(id, []).get(id)).push(it); }
    if (!away.size) return out;
    const S = new Map(); for (const st of sites || []) if (st && st.lat != null && !S.has(st.id)) S.set(st.id, st);
    for (const it of items) { const id = idOf(it); if (!S.has(id)) S.set(id, { id, lat: it.lat, lng: it.lng }); }
    const L = [...S.values()], cos = Math.cos(((ib.n + ib.s) / 2) * Math.PI / 180), maxD = (o.maxKm || 3) / 111.32;
    const nx = o.nx || 14, ny = o.ny || 11, hit = new Map();
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const p = { lng: ib.w + (ib.e - ib.w) * (i + 0.5) / nx, lat: ib.s + (ib.n - ib.s) * (j + 0.5) / ny };
      let best = null, bd = Infinity;
      for (const st of L) { const a = (st.lng - p.lng) * cos, b = st.lat - p.lat, d = a * a + b * b; if (d < bd) { bd = d; best = st; } }
      if (!best || Math.sqrt(bd) > maxD || !away.has(best.id)) continue;
      (hit.get(best.id) || hit.set(best.id, []).get(best.id)).push(p);
    }
    for (const [id, pts] of hit) {
      const its = away.get(id); if (!pts.length) continue;
      const mean = a => ({ lat: a.reduce((t, p) => t + p.lat, 0) / a.length, lng: a.reduce((t, p) => t + p.lng, 0) / a.length });
      if (its.length === 1 || pts.length < 2) { const c = mean(pts); its.forEach(it => out.set(it.key, c)); continue; }
      const srt = pts.slice().sort((a, b) => b.lat - a.lat), h = Math.ceil(srt.length / its.length);
      its.forEach((it, k) => { const part = srt.slice(k * h, (k + 1) * h); out.set(it.key, mean(part.length ? part : srt)); });
    }
    return out;
  }

  /** 그 동이 화면에서 차지한 점들(화면 안 고른 점 중 이 동 가운데가 가장 가까운 점) — 가운데 자리가 안내·버튼·다른 말풍선에 가려질 때 옮겨 볼 자리 후보.
      가운데(it)에서 가까운 순 → [{lat, lng}] */
  function cellPts(it, bb, sites, o) {
    o = o || {}; if (!bb || !it) return [];
    const mx = o.mx == null ? 0.1 : o.mx, my = o.my == null ? 0.12 : o.my, dx = (bb.e - bb.w) * mx, dy = (bb.n - bb.s) * my;
    const ib = { w: bb.w + dx, e: bb.e - dx, s: bb.s + dy, n: bb.n - dy }, id = it.code + '|' + String(it.dong || '').split(' ')[0];
    const S = new Map(); for (const st of sites || []) if (st && st.lat != null && !S.has(st.id)) S.set(st.id, st);
    S.set(id, { id, lat: it.lat, lng: it.lng });
    const L = [...S.values()], cos = Math.cos(((ib.n + ib.s) / 2) * Math.PI / 180), nx = o.nx || 14, ny = o.ny || 11, out = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const p = { lng: ib.w + (ib.e - ib.w) * (i + 0.5) / nx, lat: ib.s + (ib.n - ib.s) * (j + 0.5) / ny };
      let best = null, bd = Infinity;
      for (const st of L) { const a = (st.lng - p.lng) * cos, b = st.lat - p.lat, d = a * a + b * b; if (d < bd) { bd = d; best = st; } }
      if (best && best.id === id) out.push(p);
    }
    const c0 = o.from || it;
    return out.sort((a, b) => Math.hypot((a.lng - c0.lng) * cos, a.lat - c0.lat) - Math.hypot((b.lng - c0.lng) * cos, b.lat - c0.lat));
  }

  /** 거래가 가장 많고 가격(가운데)이 있는 지목 */
  function topJimok(pj) {
    const ks = Object.keys(pj || {}).filter(j => pj[j] && pj[j][2] != null).sort((a, b) => (pj[b][0] || 0) - (pj[a][0] || 0));
    return ks.length ? { j: ks[0], v: pj[ks[0]][2], n: pj[ks[0]][0] } : null;
  }
  /** 말풍선 글자 {main, old, at, v, per(기간 이름)} — 상가·건물: 'n건 · 전용(또는 대지) 3.3㎡당 가운데'(시·군·구 마지막 계약일부터 최근 3개월, 5건 미만이면 최근 1년 — 거래가 많은 종류 기준, 값이 없으면 총액 가운데 → 3년 건수만) · 토지: 'n건 · 지목 3.3㎡당 가운데'. 상가·건물·토지는 매매만 */
  function valueOf(it, deal) {
    const none = { main: '', old: '', at: '', v: 0 };
    if (deal && deal !== 's') return none;
    const C = B();
    if (it.est) return { main: `${C.shortWon(it.d.amt)} · 위치 추정`, old: '', at: '', v: it.d.amt };   // 금액 = 국토교통부 신고 실거래(확정), 위치만 공개 자료로 추정(대표 12/26 06:17 — '추정 · 금액'은 금액을 추정한 것처럼 보임)
    if (it.cb) { const st = it.st || {}, rp = st.rp; if (rp && rp.um != null) return { main: `${rp.n.toLocaleString('ko-KR')}건 · 전용 3.3㎡당 ${C.shortWon(rp.um)}`, old: '', at: '', v: rp.um, per: rp.label };   // 구분상가 건물 — 기간 하나 규칙(comm-bldg stat rp)
      if (rp) return st.lastAmt ? { main: `${it.n.toLocaleString('ko-KR')}건 · 최근 ${C.shortWon(st.lastAmt)}`, old: '', at: '', v: st.lastAmt, per: '최근 3년' } : none;
      return st.um != null ? { main: `${it.n.toLocaleString('ko-KR')}건 · 전용 3.3㎡당 ${C.shortWon(st.um)}`, old: '', at: '', v: st.um }   // 구분상가 건물(집합) — 최근 3년, 지분 뺀 3건부터
      : st.lastAmt ? { main: `${it.n.toLocaleString('ko-KR')}건 · 최근 ${C.shortWon(st.lastAmt)}`, old: '', at: '', v: st.lastAmt } : none; }
    if (it.kind === 'bld') {   // 기간 하나 규칙(12/26): 값이 있으면 그 기간(최근 3개월 | 최근 1년) 가운데값에 쓴 건수 · 값, 값을 낼 거래가 없으면 3년 건수만(흐름)
      if (it.um) return { main: `${it.um.n.toLocaleString('ko-KR')}건 · ${it.um.t} 3.3㎡당 ${C.shortWon(it.um.v)}`, old: '', at: '', v: it.um.v, per: it.um.label || '' };
      if (it.med != null) return { main: `${(it.medP ? it.medP.n : it.n).toLocaleString('ko-KR')}건 · 가운데 ${C.shortWon(it.med)}`, old: '', at: '', v: it.med, per: it.medP && C.periodName ? C.periodName(it.medP.months) : '' };
      return { main: `${it.n.toLocaleString('ko-KR')}건`, old: '', at: '', v: 0, per: '최근 3년' };
    }
    if (it.kind === 'land') {   // 기간 하나 규칙(12/26): 원자료(tx/land)를 받으면 그 동 많이 거래된 지목의 최근 3개월(적으면 1년) 3.3㎡당 — 받기 전·값 없으면 3년 묶음 숫자(기간 이름 '최근 3년')
      const rt = it.rtop; if (rt && rt.v != null) return { main: `${rt.n.toLocaleString('ko-KR')}건 · ${rt.jimok} 3.3㎡당 ${C.shortWon(rt.v)}`, old: '', at: '', v: rt.v * 10000 / C.PY, per: rt.label };
      if (rt) return { main: `${it.n.toLocaleString('ko-KR')}건`, old: '', at: '', v: 0, per: '최근 3년' };
      return { main: `${it.n.toLocaleString('ko-KR')}건${it.top ? ` · ${it.top.j} 3.3㎡당 ${C.landPrice(it.top.v, 'p')}` : ''}`, old: '', at: '', v: it.top ? it.top.v : 0, per: '최근 3년' };
    }
    return none;
  }
  /** 시·군·구 거래 수(최근 3년) — index.json 칸 [1년, 3년, 5년] (상가·건물 지도 시·군·구 말풍선과 같은 값) */
  function sggCount(idx, g, kind) {
    const e = (idx && idx.sgg && idx.sgg[g]) || {}, i = 1;
    return kind === 'land' ? (e.l ? e.l[i] : 0) : (e.c ? e.c[i] : 0) + (e.g ? e.g[i] : 0);
  }
  /** 상가·건물·땅 지도(같은 동 카드)로 가는 주소(사이트 안 경로 — 앞에 사이트 주소를 붙이는 건 화면) */
  function detailQuery(it, q) {
    const p = new URLSearchParams(); p.set('k', it.kind === 'land' ? 'land' : 'bld'); p.set('g', it.code); if (!(it.kind === 'bld' && /[읍면]$/.test(it.dong) && it.list && it.list.some(d => d.ri))) p.set('sel', it.code + '|' + it.dong);   // 리를 묶은 읍·면은 그 지도에서 리마다 따로라 동 고르기 없이 그 자리로
    if (q && q.use && it.kind === 'bld') p.set('us', q.use);
    if (q && q.ty && it.kind === 'bld') p.set('ty', q.ty);
    if (q && q.xi && it.kind === 'bld') p.set('xi', '1');
    if (q && q.jimok && it.kind === 'land') p.set('jm', q.jimok);
    p.set('lat', it.lat.toFixed(4)); p.set('lng', it.lng.toFixed(4)); p.set('z', '15');
    return p.toString();
  }

  /* ---------- 동 카드 거래 목록(대표 12/25 19:50·19:51 — 상가·건물·토지도 그 동 거래를 한 건씩) ----------
     상가·건물: 구 파일(bmap/{구}.json, 최근 5년) 거래 그대로 · 토지: 공용 원자료(tx/land — trade-list loadTx, 해제 거래는 원자료 단계에서 뺌).
     지번은 받아도 쓰지 않아요(국토교통부가 가리거나 앞자리만 공개 — 보여 주지도 되살리지도 않음). 금액·면적은 원자료 값 그대로, ㎡당 = 금액 ÷ 면적, 3.3㎡당 = ㎡당 × 3.305785 */
  const PY = 400 / 121;
  const ymdOf = v => { const s = String(v || '').replace(/\D/g, ''); return s.length >= 8 ? +s.slice(0, 8) : 0; };
  /** 기간 시작(YYYYMMDD 숫자): 끝 날짜(YYYYMMDD 또는 YYYYMM) 포함 최근 y년 — 상가·건물 지도와 같은 계산(끝 달 포함 12×y 달) */
  function sinceOf(end, y) { const e = String(end || ''); return B().since(e.slice(0, 6), y); }
  /** 상가·건물 동 목록 → [{k:'c'|'g', date, type, use, zone, area, land, floor, amt, um(㎡당 만원), up(3.3㎡당), share, direct, ind}] 최근 순 */
  /** 종류 조건 하나 — c 구분상가·사무실 · g 통건물(둘 다 공장·창고 자료 줄 빼고) · f 공장·창고(엔진 표시 비트 4) · '' 모두. 지도 칩·동 카드 목록·상세 링크가 같은 조건(12/26 #797 QA) */
  const tyOk = (C, d, ty) => !ty ? true : ty === 'f' ? C.isInd(d) : (d.k === ty && !C.isInd(d));
  function bldList(doc, dong, years, opt) {
    opt = opt || {}; if (!doc) return [];
    const C = B(), t0 = sinceOf(doc.to, years || YR), f = String(dong || '');
    const same = d => d.dong === f || (RI.test(d.dong) && d.dong.split(' ')[0] === f);
    /* opt.deals: 동 요약(말풍선·검색 결과)이 이미 가진 거래(it.list)를 그대로 — 카드 목록 건수가 말풍선·검색과 한 건도 다르지 않게(구 파일이 이번 달 거래로 다시 합쳐지는 사이에도) */
    return (opt.deals || C.decode(doc)).filter(d => same(d) && d.date >= t0 && (opt.share !== false || C.plain(d)) && tyOk(C, d, opt.ty))
      .map(d => { const a = d.k === 'g' ? d.land : d.area, um = a > 0 && d.amt > 0 ? d.amt / a : null, bm = d.k === 'g' && d.area > 0 && d.amt > 0 ? d.amt / d.area : null;
        return { k: d.k, date: d.date, type: C.TYPES[d.k].short, use: d.use || '', zone: d.zone || '', area: d.area, land: d.land, floor: d.floor, amt: d.amt,
          um, up: um == null ? null : um * PY, bup: bm == null ? null : bm * PY, share: !!(d.flag & 2), direct: !!(d.flag & 1), ind: C.isInd(d), ri: d.ri || (d.dong !== f ? d.dong.split(' ').slice(1).join(' ') : '') }; })
      .sort((a, b) => b.date - a.date || b.amt - a.amt);
  }
  /** 토지 동 목록(공용 원자료 줄 rows — trade-list txRow 'land') → [{date, jimok, zone, area, amt, um, up, share, direct}] 최근 순. dong = 읍·면·동(읍·면이면 그 안 ○○리 포함) */
  function landList(rows, dong, years, end, opt) {
    opt = opt || {}; const t0 = sinceOf(end, years || YR), f = String(dong || '');
    return (rows || []).filter(r => r && String(r.dong || '').split(' ')[0] === f && ymdOf(r.date) >= t0 && (opt.share !== false || !r.share) && (!opt.jimok || r.sub === opt.jimok))
      .map(r => { const um = r.area > 0 && r.amt > 0 ? r.amt / r.area : null;
        return { date: ymdOf(r.date), jimok: r.sub || '', zone: r.zone || '', area: r.area, amt: r.amt, um, up: um == null ? null : um * PY, share: !!r.share, direct: r.direct === 1, ri: String(r.dong || '').split(' ').slice(1).join(' ') }; })
      .sort((a, b) => b.date - a.date || b.amt - a.amt);
  }
  /** 목록 요약: {n, sh(지분), from, to, med(총액 가운데 — 지분 뺌), mn, upm(3.3㎡당 가운데), un(그 건수), ush(그중 지분)}
      3.3㎡당: 토지·통건물(대지)은 지분 거래도 넣고(산 몫 면적), 구분상가(전용)는 빼요 — bldmap-core shareInUnit 과 같은 규칙 */
  function listSum(L) {
    const C = B(), ok = L.filter(r => !r.share), su = L.filter(r => r.up != null && (!r.share || !('k' in r) || C.shareInUnit(r.k, 'l')));
    return { n: L.length, sh: L.length - ok.length, from: L.length ? L[L.length - 1].date : 0, to: L.length ? L[0].date : 0,
      med: ok.length >= 3 ? C.median(ok.map(r => r.amt)) : null, mn: ok.length,
      upm: su.length >= 3 ? C.median(su.map(r => r.up)) : null, un: su.length, ush: su.filter(r => r.share).length };
  }
  const escH = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const m2 = a => a == null || !(a > 0) ? '' : (Math.round(a * 10) / 10).toLocaleString('ko-KR') + '㎡';
  const manTxt = v => v == null ? '-' : B().won(Math.round(v)).replace(/ 원$/, '');
  /** 목록 한 줄 HTML(카드용 — 휴대폰에서도 가로 스크롤 없이 두 줄) */
  function rowHtml(kind, r) {
    const C = B(), tags = [r.share ? '<i class="bl-t sh">지분</i>' : '', r.direct ? '<i class="bl-t">직거래</i>' : ''].join('');
    if (kind === 'land') {
      const top = [C.fmtDate(r.date), r.jimok ? '지목 ' + r.jimok : '', r.ri].filter(Boolean).join(' · ');
      const sub = [r.zone, m2(r.area) ? '토지 ' + m2(r.area) : '', r.up != null ? '3.3㎡당 ' + manTxt(r.up) : '', r.um != null ? '㎡당 ' + manTxt(r.um) : ''].filter(Boolean).join(' · ');
      return `<li><div class="bl-a"><span>${escH(top)}</span><b>${escH(C.won(r.amt))}</b></div><div class="bl-s">${escH(sub)}${tags}</div></li>`;
    }
    const top = [C.fmtDate(r.date), r.ind ? '공장·창고' : r.type, r.jibun ? (r.ri ? r.ri + ' ' : '') + r.jibun + '번지' : r.ri, r.use, r.floor != null ? r.floor + '층' : ''].filter(Boolean).join(' · ');   // 구분상가는 국토교통부가 지번을 공개 — 지번 표시(통건물·공장은 가려져 없음)
    const area = r.k === 'g' ? [m2(r.land) ? '대지 ' + m2(r.land) : '', m2(r.area) ? '연면적 ' + m2(r.area) : ''].filter(Boolean).join(' · ') : (m2(r.area) ? '전용 ' + m2(r.area) : '');
    const unit = r.um != null ? `${r.k === 'g' ? '대지 ' : '전용 '}3.3㎡당 ${manTxt(r.up)} · ㎡당 ${manTxt(r.um)}` : '';
    const sub = [r.zone, area, unit].filter(Boolean).join(' · ');
    return `<li><div class="bl-a"><span>${escH(top)}</span><b>${escH(C.won(r.amt))}</b></div><div class="bl-s">${escH(sub)}${tags}</div></li>`;
  }

  /* ---------- 찾기 ---------- */
  const USEW = [['n', /근린\s*생활|근생|근린/], ['o', /업무\s*시설|업무용|업무|사무실|사무소|오피스(?!텔)/], ['s', /판매\s*시설|판매|매장/], ['h', /숙박\s*시설|숙박|호텔|모텔|여관/], ['f', /공장|창고|지식\s*산업\s*센터|지산(?=\s|$|센터)/]];
  const TYW = [['g', /통\s*건물|꼬마\s*빌딩|빌딩|건물\s*통째/], ['c', /구분\s*상가|상가\s*호실|사무실/]];   // '상가'만 적으면 상가·건물 전체(구분상가·통건물)
  const JIMOK = ['대', '전', '답', '임야', '잡종지', '공장용지', '과수원', '목장용지', '도로', '주차장', '주유소용지', '창고용지', '하천', '구거', '유지', '제방', '대지'];
  const LANDW = /토지|땅|농지|논밭|전답/;
  const JIMOKW = /(임야|잡종지|공장용지|과수원|목장용지|주유소용지|창고용지)/;
  const BLDW = /상가|건물|빌딩|사무실|근린|업무|판매|숙박|공장|창고|지식\s*산업|오피스(?!텔)|호텔|모텔/;
  const SIDO = [['11', /서울/], ['26', /부산/], ['27', /대구/], ['28', /인천/], ['12', /광주|전남|전라남/], ['30', /대전/], ['31', /울산/], ['36', /세종/], ['41', /경기/], ['43', /충북|충청북/], ['44', /충남|충청남/], ['52', /전북|전라북/], ['47', /경북|경상북/], ['48', /경남|경상남/], ['50', /제주/], ['51', /강원/]];
  const norm = s => String(s || '').replace(/\s+/g, '');
  /** 찾는 말 나누기 → {use, ty, kind('bld'|'land'|''), jimok, addr(지번·도로명을 적었는지), sido(코드 앞 두 자리), place:[낱말], raw} */
  function parse(text) {
    let t = String(text || '').trim().slice(0, 60);
    const q = { use: '', ty: '', kind: '', jimok: '', addr: false, sido: '', place: [], raw: t };
    if (!t) return q;
    /* 지번·도로명: 끝의 번지(123, 123-4, 산12)·'○○로 12'·'○○길' — 국토교통부가 상가·건물·땅 거래 지번을 가려 공개하므로 번지는 버리고 동으로만 찾음 */
    if (/(^|\s)(산\s*)?\d+(-\d+)?\s*(번지)?(\s|$)/.test(t) || /[가-힣]+(로|길)\s*\d/.test(t)) { q.addr = true; t = t.replace(/(^|\s)(산\s*)?\d+(-\d+)?\s*(번지)?(?=\s|$)/g, ' ').replace(/([가-힣0-9]+(로|길))\s*\d+(-\d+)?/g, '$1'); }
    for (const [id, rx] of USEW) if (rx.test(t)) { q.use = id; t = t.replace(rx, ' '); break; }
    for (const [id, rx] of TYW) if (rx.test(t)) { q.ty = id; t = t.replace(rx, ' '); break; }
    { const m = JIMOKW.exec(t); if (m) { q.jimok = m[1]; q.kind = 'land'; t = t.replace(JIMOKW, ' '); } }
    if (LANDW.test(t)) { q.kind = 'land'; t = t.replace(LANDW, ' '); }
    const toks = t.split(/\s+/).filter(Boolean), rest = [];
    for (const w of toks) {
      if (JIMOK.indexOf(w) >= 0) { q.jimok = w === '대지' ? '대' : w; q.kind = 'land'; continue; }   // 한 글자 지목(전·답·대)은 따로 적은 낱말일 때만
      if (/^(상가|건물|시세|실거래|실거래가|거래|가격|매매|지도|찾기|동네|근처|주변|요약|통계)$/.test(w)) continue;
      const sd = SIDO.find(s => s[1].test(w) && w.replace(s[1], '').replace(/(특별자치도|특별자치시|특별시|광역시|도|시)$/, '') === '');
      if (sd) { q.sido = sd[0]; continue; }
      rest.push(w);
    }
    if (!q.kind && (q.use || q.ty || BLDW.test(String(text || '')))) q.kind = 'bld';
    q.place = rest.filter(w => w.length >= 2 || /[동읍면리가]$/.test(w));
    return q;
  }
  /** 이 찾는 말이 상가·건물·토지를 찾는 말인지(아파트 지도에서 결과를 위에 올릴지) */
  const wants = q => !!(q && (q.kind || q.use || q.ty || q.jimok));
  /** 시·군·구 이름 맞추기: '강남구'·'강남'·'수원시 영통구'·'영통구'·'장흥군'·'장흥' */
  function sggHits(bjd, w, sido) {
    const t = norm(w), out = [];
    if (t.length < 2) return out;
    for (const code in (bjd && bjd.g) || {}) {
      if (sido && code.slice(0, 2) !== sido) continue;
      const nm = bjd.g[code], full = norm(nm), parts = nm.split(' '), last = parts[parts.length - 1], first = parts[0];
      const base = s => s.replace(/(시|군|구)$/, '');
      if (t === full || t === last || t === first || (t.length >= 2 && (base(last) === t || base(first) === t))) out.push(code);
    }
    return out;
  }
  /** 동·읍·면 이름 맞추기 → [{g, dong}] ('청담'·'청담동'·'관산읍'·'관산') — gs 를 주면 그 시·군·구 안에서만 */
  function dongHits(bjd, w, gs, sido) {
    const t = norm(w), out = [];
    if (t.length < 2 && !/[동읍면]$/.test(t)) return out;
    const keep = gs && gs.length ? new Set(gs) : null;
    for (const code in (bjd && bjd.d) || {}) {
      if (keep && !keep.has(code)) continue;
      if (sido && code.slice(0, 2) !== sido) continue;
      for (const d of bjd.d[code]) { const n = norm(d);
        if (n === t || n === t + '동' || n === t + '읍' || n === t + '면' || (t.length >= 2 && /\d?가$/.test(n) && n.indexOf(t) === 0) || (/^[가-힣]+동$/.test(n) && n.replace(/\d+동$/, '동') === t)) out.push({ g: code, dong: d }); }
    }
    return out;
  }
  /** 찾는 말 → 찾을 곳 {gs:[시·군·구], dongs:[{g, dong}], sggOnly:bool} */
  function places(bjd, q) {
    let gs = [], dongs = [];
    for (const w of q.place) { const h = sggHits(bjd, w, q.sido); if (h.length) gs = gs.concat(h); }
    const dw = q.place.filter(w => !sggHits(bjd, w, q.sido).length);
    for (const w of dw) dongs = dongs.concat(dongHits(bjd, w, gs, q.sido));
    if (!dongs.length && gs.length === 0) for (const w of dw) dongs = dongs.concat(dongHits(bjd, w, null, q.sido));
    const seen = new Set(); dongs = dongs.filter(x => { const k = x.g + '|' + x.dong; if (seen.has(k)) return false; seen.add(k); return true; });
    return { gs: [...new Set(gs.concat(dongs.map(x => x.g)))], dongs, sggOnly: !!gs.length && !dongs.length };
  }
  /** 항목 하나가 찾는 조건(용도·종류·지목)에 맞는 거래 수 */
  function countFor(it, q) {
    if (it.kind === 'land') { if (q.jimok) { const v = it.pj && it.pj[q.jimok]; return v ? v[0] || 0 : 0; } return it.n; }
    if (!q.use && !q.ty) return it.n;
    const C = B(); return it.list.filter(d => (!q.ty || d.k === q.ty) && (!q.use || C.useGroup(d) === q.use)).length;
  }
  /** 받아 둔 동 요약 items 에서 찾기 → [{it, n(조건 맞는 거래 수), why}] 많은 순.
      P = places() 결과. 동을 적었으면 그 동(읍·면이면 그 안 ○○리 거래까지), 시·군·구만 적었으면 그 안 동들, 아무 곳도 없으면 items 전체(지금 화면) */
  function find(items, q, P, limit) {
    const kinds = q.kind ? [q.kind] : ['bld', 'land'];
    const dkey = new Set((P.dongs || []).map(x => x.g + '|' + x.dong)), gset = new Set(P.gs || []);
    const dpre = [...dkey];
    const inDong = it => dkey.has(it.code + '|' + it.dong) || dkey.has(it.code + '|' + String(it.dong).split(' ')[0]) || dpre.some(k => k.indexOf(it.code + '|' + it.dong + ' ') === 0);   // 리를 적으면 그 리를 묶은 읍·면
    const raw = (q.place || []).map(norm).filter(Boolean);
    const out = [];
    for (const it of items || []) {
      if (kinds.indexOf(it.kind) < 0) continue;
      let ok;
      if (dkey.size) ok = inDong(it) || raw.some(w => norm(it.dong).indexOf(w) >= 0 && gset.has(it.code));
      else if (gset.size) ok = gset.has(it.code);
      else ok = !raw.length || raw.some(w => norm(it.dong).indexOf(w) >= 0);
      if (!ok) continue;
      const n = countFor(it, q); if (!(n > 0)) continue;
      out.push({ it, n });
    }
    return out.sort((a, b) => (inDong(b.it) - inDong(a.it)) || b.n - a.n).slice(0, limit || 12);
  }
  /** 글자 사이 거리(짧은 이름용) */
  function lev(a, b) { const m = a.length, n = b.length, d = []; for (let i = 0; i <= m; i++) { d[i] = [i]; } for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
  /** 한글 음절 → 자모 글자열(초성·중성·종성) */
  function jamo(w) { let o = ''; for (const ch of String(w)) { const c = ch.charCodeAt(0) - 0xAC00; if (c < 0 || c > 11171) { o += ch; continue; } o += String.fromCharCode(0x1100 + Math.floor(c / 588), 0x1161 + Math.floor((c % 588) / 28)) + (c % 28 ? String.fromCharCode(0x11A7 + c % 28) : ''); } return o; }
  /** 결과가 없을 때 비슷한 동 이름 → [{g, dong}] 최대 5 */
  function similar(bjd, q, limit) {
    const out = [];
    for (const w of q.place) { const sf = (/(동|읍|면)$/.exec(norm(w)) || [])[1] || '', t = norm(w).replace(/(동|읍|면)$/, ''); if (t.length < 2) continue;
      for (const code in (bjd && bjd.d) || {}) { if (q.sido && code.slice(0, 2) !== q.sido) continue;
        for (const d of bjd.d[code]) { const n = norm(d).replace(/(동|읍|면)$/, ''); if (n === t) continue;
          const s = lev(n, t); if (s <= 1 || (t.length >= 2 && n.indexOf(t) === 0)) out.push({ g: code, dong: d, s, j: lev(jamo(n), jamo(t)) + (sf && !norm(d).endsWith(sf) ? 1 : 0) }); } } }
    return out.sort((a, b) => a.s - b.s || a.j - b.j).slice(0, limit || 5);   // 글자 거리가 같으면 자모 거리(청단→청담이 청운보다 먼저)
  }
  const USE_T = { n: '근린생활', o: '업무', s: '판매', h: '숙박', f: '공장·창고' };
  const TY_T = { c: '구분상가·사무실', g: '통건물' };
  /** 찾은 조건 글자: '근린생활 · 통건물' */
  const condText = q => [q.use ? USE_T[q.use] : '', q.ty ? TY_T[q.ty] : '', q.jimok ? '지목 ' + q.jimok : ''].filter(Boolean).join(' · ');

  /** 땅 동 요약에 원자료(tx/land 줄) 붙이기 — 그 기간 거래가 가장 많은(값이 있는) 지목 하나로 기간 하나 규칙 값(bldmap-core landRecent). 항목을 바꿔요(it.rtop) */
  function landAttach(items, rows) {
    const C = B(); if (!C || !C.landRecent || !rows) return items;
    const end = C.landLastDay(rows), all = C.landRecent(rows, { end, byJimok: true }).rows, by = new Map(all.map(r => [r.dong + '|' + r.jimok, r]));
    /* 지목: 값이 있는 지목 중 그 기간 거래가 가장 많은 것(3년 동안 많았던 지목이 최근 1년 거래가 없으면 말풍선이 비던 것 — 강남 개포동 잡종지) */
    const best = new Map(); for (const r of all) if (r.v != null && (!best.has(r.dong) || r.n > best.get(r.dong).n)) best.set(r.dong, r);
    for (const it of items || []) { const r = best.get(it.dong) || null, j = it.top ? it.top.j : ''; it.rtop = r ? Object.assign({ end }, r) : { end, jimok: j, v: null, n: 0, label: '', why: '' }; it.rend = end; }
    return items;
  }
  const API = { landAttach, KIND, YR, centerOf, bldItems, landItems, estItems, unitMed, spread, cellPts, bldList, landList, listSum, rowHtml, sinceOf, topJimok, valueOf, sggCount, detailQuery, parse, wants, sggHits, dongHits, places, countFor, find, similar, lev, condText, USE_T, TY_T };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_MAPB = API;
})(typeof window !== 'undefined' ? window : globalThis);
