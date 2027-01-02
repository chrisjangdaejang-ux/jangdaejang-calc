/* 단독·다가구 수익률 어림(대표 12/24 22:05 '다가구 수익률을 집예보 자료로') — 내 비서 도구 region_lease(kind house)와 화면이 같은 함수
   자료(공개, 국토교통부 단독/다가구 매매·전월세 실거래가 원자료) — 전체 자료를 먼저, 일부 목록은 마지막에(대표 12/24 23:37 '시군구 전체 검색을 최근 30건으로 제한한 이유'):
     1) TX: 원자료 전체 연도별 파일(tx/house·tx/hrent — 검색 화면 trades/ 와 같은 공용 읽기 trade-list loadTx). 색인 m0·m1(받은 달)·miss(못 받은 달)·to(마지막 계약일)
     2) house/{시군구}.json 새 칸(엔진 #505): ta(최근 2년 매매 전부 — rt 칸) · c2(수집 범위: from·to·tm/rm 못 받은 달·tl/rl 마지막 계약일) · e[동].sold·w2·wold · w2
     3) 옛 칸: rt(시·군·구 최근 매매 30건 — 화면 미리 보기용). 이것만 있으면 '이 목록 안에서는'으로만 말하고 '없었다'고 단정하지 않음
     월세가 TX·w2 에 없으면 rent/d/{시군구}.json(동 × 계약면적대 3개월 중간값) — 마지막 수단
   계산: 연 월세 어림 = ㎡당 월세 × 12 × 연면적 × 임대 가능 비율 · 보증금 어림 = ㎡당 보증금 × 연면적 × 임대 가능 비율(둘 다 건물 전체 — 같은 면적에 곱함)
         ㎡당 월세·보증금 = 월세 계약마다 월세/계약면적·보증금/계약면적을 먼저 낸 뒤 그 가운데값(무보증금 0 도 셈)
         총수익률 = 연 월세 어림 ÷ 매매가 · 실투자 수익률 = 연 월세 어림 ÷ (매매가 − 보증금 어림) — 대출 이자·세금·공실·수선비는 빼지 않은 단순 계산
         개별 건물의 실제 월세가 아님(공개 자료는 지번이 가려져 매매와 월세를 같은 건물로 잇지 못함)
   원칙(대표 12/24): 건수 제한으로 숨기지 않음 — 있는 매매는 월세 자료가 없어도 그대로 보여 주고 수익률만 '계산 못 함'. 최근 2년 거래가 없으면 '없었다'고 밝히고
         이전 거래를 날짜와 함께 참고로. 아직 자료가 들어오지 않은 달이 끼어 있으면 그 달은 '확인 못 함'으로 따로 밝힘(0건으로 세지 않음). 숫자는 자료 값에서 곱하기·나누기만 */
(function (root) {
  'use strict';
  const RATIO0 = 0.8;   // 임대 가능 비율 기본 가정(주인 세대·계단·공용 부분 제외) — 답에 늘 밝힘
  const WIN = 24;       // 최근 2년(달)
  const OLD_N = 5;      // 이전 참고 거래 수
  const med = a => { const v = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y); if (!v.length) return null; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
  const r1 = v => Math.round(v * 10) / 10, r3 = v => Math.round(v * 1000) / 1000;
  const ymdKo = d => { const s = String(d || ''); return s.length >= 8 ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}` : s.length >= 6 ? `${s.slice(0, 4)}.${s.slice(4, 6)}` : s; };
  const ymAdd = (ym, k) => { let y = +String(ym).slice(0, 4), m = +String(ym).slice(4, 6) + k; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + String(m).padStart(2, '0'); };
  const ymRange = (a, b) => { const o = []; for (let m = a; m <= b && o.length < 1200; m = ymAdd(m, 1)) o.push(m); return o; };
  const won = v => v == null ? '-' : v >= 10000 ? `${Math.floor(v / 10000)}억${v % 10000 ? ' ' + (v % 10000).toLocaleString('ko-KR') + '만' : ''} 원` : `${Math.round(v).toLocaleString('ko-KR')}만 원`;
  const TLd = () => (root.JDJ_TLIST || (typeof require === 'function' ? (() => { try { return require('./trade-list.js'); } catch (e) { return null; } })() : null));
  const inDong = (d, dong) => { const T = TLd(); return !dong || (T && T.dongIs ? T.dongIs(d, dong) : String(d || '').replace(/\s/g, '') === String(dong).replace(/\s/g, '')); };
  const dkOf = r => { const T = TLd(); return T && T.rowDong ? T.rowDong(r) : r.dong || ''; };

  /* ---------- 매매 줄(공통 모양) {date YYYYMMDD, dong, type, floor 연면적, land 대지, built 준공, price 만 원, direct} ---------- */
  const fromRt = r => ({ date: String(r[0]), dong: dkOf({ dong: r[1] || '', ri: r.length > 9 ? r[9] : undefined }), type: r[2] || '', floor: +r[4] || 0, land: +r[5] || 0, built: r[6] || '', price: +r[7] || 0, direct: /직거래/.test(r[8] || '') || r[8] === 1 });
  const fromTx = r => ({ date: String(r.date), dong: dkOf(r), type: r.sub || r.type || '', floor: +r.area || 0, land: +r.land || 0, built: r.by || r.built || '', price: +r.amt || 0, direct: r.direct === 1 });
  /* 월세 줄 {date, dong, type, area 계약면적, dep, mon} — 월세 > 0·면적 > 0 인 월세 계약만(보증금만 있는 전세는 수익률 계산에 안 씀) */
  const rentTx = r => ({ date: String(r.date), dong: dkOf(r), type: r.sub || '', area: +r.area || 0, dep: +r.dep || 0, mon: +r.mon || 0 });

  /** 수집 범위: {src, from 창 시작 달, to 창 끝 달, last 실제 마지막 계약일, miss:[못 받은 달], full: 창 안 거래가 전부인지} */
  function coverOf(H, X, kind) {
    if (X && X.idx) {
      const I = X.idx, to = String(I.m1 || String(I.to || '').slice(0, 6)), from = ymAdd(to, -(WIN - 1));
      return { src: 'tx', from, to, last: String(I.to || ''), miss: (I.miss || []).map(String).filter(m => m >= from && m <= to).sort(), full: true };
    }
    if (H && H.c2 && Array.isArray(kind === 'rent' ? H.c2.rm : H.c2.tm)) {
      const C = H.c2;
      return { src: 'ta', from: String(C.from), to: String(C.to), last: String((kind === 'rent' ? C.rl : C.tl) || ''), miss: (kind === 'rent' ? C.rm : C.tm).map(String).sort(), full: true };
    }
    /* 옛 파일: 월별 건수(t.n / r.n)의 null 칸 = 모르는 달. 목록은 최근 30건뿐이라 full 아님 */
    const to = String((H && H.to) || ''), from = to ? ymAdd(to, -(WIN - 1)) : '', arr = H && (kind === 'rent' ? (H.r || {}).n : (H.t || {}).n), f0 = String((H && H.from) || '');
    const miss = [];
    if (Array.isArray(arr) && f0) arr.forEach((v, j) => { const m = ymAdd(f0, j); if (v == null && m >= from && m <= to) miss.push(m); });
    const L = H && (kind === 'rent' ? H.rr : H.rt);
    return { src: 'rt', from, to, last: Array.isArray(L) && L[0] ? String(L[0][0]) : '', miss, full: false };
  }
  /** 매매 → {recent:[창 안 전부], old:[창 이전 최근 OLD_N건], cover} — 동을 비우면 시·군·구 모든 동(30건으로 자르지 않음) */
  function salesOf(H, dong, X) {
    const C = coverOf(H, X, 'sale');
    let all, old = null;
    if (C.src === 'tx') all = (Array.isArray(X.sale) ? X.sale : X).map(fromTx);
    else if (C.src === 'ta') { all = H.ta.map(fromRt); old = []; Object.keys(H.e || {}).forEach(d => ((H.e[d] || {}).sold || []).forEach(r => old.push(fromRt(r.length >= 8 ? r : [r[0], d, r[1], '', r[2], r[3], r[4], r[5]])))); }
    else all = (H && Array.isArray(H.rt) ? H.rt : []).map(fromRt);
    all = all.filter(r => r.date && inDong(r.dong, dong)).sort((a, b) => b.date.localeCompare(a.date));
    const recent = all.filter(r => r.date.slice(0, 6) >= C.from && r.date.slice(0, 6) <= C.to);
    old = (old || all.filter(r => r.date.slice(0, 6) < C.from)).filter(r => inDong(r.dong, dong)).sort((a, b) => b.date.localeCompare(a.date));
    return { recent, old, cover: C, src: C.src };
  }
  /** 월세 계약 묶음 → {n, ppm, depm, mon, dep, area, from, to} (계약별 비율의 가운데값) */
  function rstat(L) {
    if (!L.length) return null;
    const ds = L.map(r => r.date).sort();
    return { n: L.length, ppm: r3(med(L.map(r => r.mon / r.area))), depm: r3(med(L.map(r => r.dep / r.area))), mon: Math.round(med(L.map(r => r.mon))), dep: Math.round(med(L.map(r => r.dep))), area: r1(med(L.map(r => r.area))), from: ds[0], to: ds[ds.length - 1] };
  }
  /** 월세 통계 → {n, ppm, depm, src, scope, kind(그 유형만이면 유형), from, to, cover} · 없으면 null. scope '' = 시·군·구 전체 */
  function rentOf(H, RD, dong, X, kind) {
    const C = X && X.idx ? coverOf(H, X, 'rent') : coverOf(H, null, 'rent');
    if (X && X.idx) {
      const L = (Array.isArray(X.rent) ? X.rent : X).map(rentTx).filter(r => r.mon > 0 && r.area > 0 && r.date.slice(0, 6) >= C.from && r.date.slice(0, 6) <= C.to && inDong(r.dong, dong));
      const K = kind ? L.filter(r => r.type === kind) : [];
      const S = rstat(K.length ? K : L);
      return S ? Object.assign(S, { src: 'tx', scope: dong || '', kind: K.length ? kind : '', cover: C }) : null;
    }
    const e = H && H.e && dong ? H.e[dong] : null, W = dong ? (e && e.w2) : (H && H.w2);
    if (W && W.n > 0 && W.area > 0) {
      const k = kind && W.k && W.k[kind] && W.k[kind].n > 0 ? W.k[kind] : null, depm = k ? k.depm : W.depm != null ? W.depm : W.dep / W.area;
      return { n: k ? k.n : W.n, ppm: k ? k.ppm : W.ppm, depm, mon: W.mon, dep: W.dep, area: W.area, src: 'w2', scope: dong || '', kind: k ? kind : '', from: C.src === 'ta' ? C.from : (H.w2from || ''), to: C.src === 'ta' ? (C.last || C.to) : '', cover: C, approx: W.depm == null };
    }
    /* 엔진 새 칸이 없으면 rent/d 동 × 면적대 3개월 중간값을 월세 계약 수로 가중(가장 최근 값이 있는 달 — 0 은 그 달 자료 없음으로 봄) */
    if (RD && Array.isArray(RD.units)) {
      const rows = RD.units.filter(u => (!dong || u[0] === dong) && u[3] > 0 && +u[7] > 0).map(u => {
        const last = a => { if (!Array.isArray(a) || a.length < 2) return null; for (let k = a.length - 1; k >= 1; k--) if (a[k] > 0) return { v: a[k], at: ymAdd(RD.m0, a[0] + k - 1) }; return null; };
        return { nw: u[3], area: +u[7], wd: last(u[5]), wr: last(u[6]) };
      }).filter(r => r.wr && r.wd);
      if (rows.length) {
        const Wt = rows.reduce((s, r) => s + r.nw, 0);
        const ppm = rows.reduce((s, r) => s + r.wr.v / r.area * r.nw, 0) / Wt, depm = rows.reduce((s, r) => s + r.wd.v / r.area * r.nw, 0) / Wt;
        return { n: Wt, ppm: r3(ppm), depm, src: 'rentd', scope: dong || '', kind: '', to: rows.map(r => r.wr.at).sort().pop(), n3y: true };
      }
    }
    return null;
  }
  /** 이전 월세 계약(최근 2년 안 동 월세가 없을 때 참고) */
  function oldRentOf(H, dong, X) {
    if (!dong) return [];
    if (X && X.idx) { const C = coverOf(H, X, 'rent'); return (Array.isArray(X.rent) ? X.rent : X).map(rentTx).filter(r => r.mon > 0 && inDong(r.dong, dong) && r.date.slice(0, 6) < C.from).sort((a, b) => b.date.localeCompare(a.date)).slice(0, OLD_N); }
    const e = H && H.e ? H.e[dong] : null;
    return e && e.w2 && e.w2.n === 0 && Array.isArray(e.wold) ? e.wold.map(w => ({ date: String(w[0]), dong, area: +w[1], dep: +w[2], mon: +w[3], type: w[4] || '' })) : [];
  }
  const monKo = ms => ms.map(m => `${+m.slice(0, 4)}년 ${+m.slice(4, 6)}월`).join('·');
  /**
   * houseYield({ H: house/{시군구}.json, RD: rent/d/{시군구}.json, TX: { sale: tx/house 줄(.tx.idx), rent: tx/hrent 줄(.tx.idx), sIdx, rIdx }, dong, ratio, kind: '다가구'|'단독'|'' }) →
   *   { ok, where, rent, rows:[{date, dong, type, floor, land, built, price, rentY, dep, gross, net, yld, why}], old, wold, n_sale, n_yield, yld(총수익률 가운데값), yldNet, recentNone, cover, assume, notes, src }
   */
  function houseYield(o) { const r = houseYield0(o), q = scopeOf(o); if (r && q.say) { r.scope_note = q.say; if (Array.isArray(r.notes)) r.notes = [q.say].concat(r.notes); else r.notes = [q.say]; } return r; }
  /** 물은 동을 자료가 아는 데까지: 리를 물었는데 매매·월세 줄이 읍·면까지만 적혔으면 읍·면 전체(밝힘) */
  function scopeOf(o) { const T = TLd(), dong = o.dong || '', X = o.TX || {}; if (!T || !T.dongPlan || !/(읍|면) /.test(dong)) return { dong, say: '' };
    const arr = x => (x ? (Array.isArray(x.rows) ? x.rows : Array.isArray(x) ? x : []) : []), L = [arr(X.sale), arr(X.rent)].map(a => a.map(dkOf)).concat([((o.H && o.H.ta) || (o.H && o.H.rt) || []).map(r => fromRt(r).dong)]).filter(a => a.length);
    const P = L.map(a => T.dongPlan(a, dong)).find(p => p.wide.length); return P ? { dong: T.dongName(P, dong), say: T.dongSay(P, dong) } : { dong, say: '' }; }
  function houseYield0(o) {
    const H = o.H, DQ = scopeOf(o), dong = DQ.dong, ratio = +o.ratio > 0 && +o.ratio <= 1 ? +o.ratio : RATIO0, kind = o.kind === undefined ? '다가구' : o.kind;
    const T = o.TX || {}, XS = T.sale ? { sale: T.sale, idx: T.sIdx || (T.sale.tx && T.sale.tx.idx) } : null, XR = T.rent ? { rent: T.rent, idx: T.rIdx || (T.rent.tx && T.rent.tx.idx) } : null;
    const xs = XS && XS.idx ? XS : null, xr = XR && XR.idx ? XR : null;
    if (!H && !xs) return { ok: false, why: 'nodata' };
    const nm = (H && H.nm) || o.name || '', where = `${nm}${dong ? ' ' + dong : ''}`.trim(), kindKo = kind || '단독·다가구';
    const notes = [];
    /* 월세: 그 동 → 없으면 시·군·구 전체(밝힘) */
    let R = rentOf(H, o.RD, dong, xr, kind), rentScope = dong;
    if (!R && dong) { R = rentOf(H, o.RD, '', xr, kind); rentScope = ''; if (R) notes.push(`${dong}에는 최근 2년 단독·다가구 월세 계약이 없어 ${nm} 전체 월세 통계로 어림했어요`); }
    const wold = (rentScope === '' && dong) || !R ? oldRentOf(H, dong, xr).map(w => ({ date: ymdKo(w.date), area: w.area, dep: w.dep, mon: w.mon, type: w.type })) : [];
    if (wold.length) notes.push(`${dong} 이전 월세 계약(참고): ${wold.slice(0, 3).map(w => `${w.date} ${w.type ? w.type + ' ' : ''}계약면적 ${w.area}㎡ 보증금 ${won(w.dep)}·월 ${won(w.mon)}`).join(' / ')}`);
    /* 매매: 창 안 전부(동을 비우면 모든 동) · 이전 참고 */
    const S = salesOf(H, dong, xs), want = r => !kind || r.type === kind || kind === '단독·다가구';
    const rec = S.recent.filter(want), old = S.old.filter(want).slice(0, OLD_N), C = S.cover;
    /* 있는 매매는 늘 보여 줌 — 월세·연면적이 없으면 수익률만 비움(why) */
    const calc = r => {
      const F = r.floor, P = r.price, x = { date: ymdKo(r.date), dong: r.dong, type: r.type, floor: F || null, land: r.land || null, built: r.built || '', price: P || null, direct: !!r.direct, rentY: null, dep: null, gross: null, net: null, yld: null, why: '' };
      if (!(P > 0)) { x.why = '거래 금액 없음'; return x; }
      if (!R) { x.why = '월세 자료가 없어 계산 못 함'; return x; }
      if (!(F > 0)) { x.why = '연면적이 없어 계산 못 함'; return x; }
      x.rentY = Math.round(R.ppm * 12 * F * ratio); x.dep = Math.round(R.depm * F * ratio);
      x.gross = r1(x.rentY / P * 100); x.net = P - x.dep > 0 ? r1(x.rentY / (P - x.dep) * 100) : null; x.yld = x.gross;
      if (x.net == null) x.why = '보증금 어림이 매매가보다 커 실투자 수익률 계산 못 함';
      return x;
    };
    const rows = rec.map(calc), oldRows = old.map(calc);
    const ys = rows.map(r => r.gross).filter(v => v != null), yn = rows.map(r => r.net).filter(v => v != null);
    const span = `${ymdKo(C.from)}~${C.last && C.last.slice(0, 6) >= C.from ? ymdKo(C.last) : ymdKo(C.to)}`;
    const missTxt = C.miss.length ? monKo(C.miss) : '';
    const assume = [`임대 가능 비율 ${Math.round(ratio * 100)}% 가정(주인 세대·계단 등 공용 부분 제외 — 건물마다 다름)`,
      R ? `월세는 ${rentScope || nm} ${R.kind ? R.kind + ' ' : '단독·다가구 '}${R.src === 'rentd' ? `월세 계약면적대별 3개월 중간값(최근 3년 월세 ${R.n.toLocaleString('ko-KR')}건 가중)` : `월세 계약 ${R.n.toLocaleString('ko-KR')}건${R.from && R.to ? `(${ymdKo(R.from)}~${ymdKo(R.to)} 계약)` : ''}의 계약별 ㎡당 가운데값`} — ㎡당 월 ${r1(R.ppm)}만 원·㎡당 보증금 ${r1(R.depm)}만 원` : '',
      '보증금 어림은 방 한 칸이 아니라 건물 전체(임대 가능 면적) 기준 — 월세와 같은 면적에 곱했어요',
      '총수익률 = 연 월세 어림 ÷ 매매가 · 실투자 수익률 = 연 월세 어림 ÷ (매매가 − 보증금 어림) — 대출 이자·세금·공실·수선비는 빼지 않은 단순 계산이에요',
      R ? '매매일은 줄마다 다르고 월세는 위 기간 통계라, 오래된 매매일수록 그때 월세와는 차이가 있어요' : ''].filter(Boolean);
    notes.push('개별 건물의 실제 월세가 아니에요 — 공개 자료는 지번이 가려져 같은 건물의 매매와 월세를 이을 수 없어, 월세 통계를 연면적에 곱한 어림이에요');
    if (!R) notes.unshift(`${where} 단독·다가구 월세 자료를 찾지 못해 수익률은 계산하지 못했어요 — 매매 거래는 그대로 보여 드려요`);
    if (S.src === 'rt') notes.push(`지금 받은 자료가 ${nm} 최근 매매 ${(H.rt || []).length}건 목록뿐이라 그 안에서 찾은 것만이에요(전체 거래 목록을 받지 못했어요)`);
    if (missTxt && S.src !== 'rt') notes.push(`${missTxt} 매매 자료는 아직 들어오지 않아 빠져 있어요(0건이 아니라 확인 못 함)`);
    if (C.last && rows.length) notes.push(`최근 1~2달 계약은 신고 기한(계약 뒤 30일)이 남아 더 늘 수 있어요`);
    const recentNone = !rec.length;
    if (recentNone && S.src !== 'rt') {
      const oldTail = oldRows.length ? ' — 그 이전 거래를 날짜와 함께 참고로 보여 드려요' : '';
      if (!missTxt) notes.unshift(`${where}에는 최근 2년(${span} 계약) 동안 ${kindKo} 매매 거래가 없었어요${oldTail}`);
      else notes.unshift(`${where}에는 자료가 들어온 기간(${span} 계약, ${missTxt} 제외)에는 ${kindKo} 매매 거래가 없었어요. ${missTxt}은 아직 자료가 들어오지 않아 확인하지 못했어요${oldTail}`);
      const oth = kind && kind !== '단독·다가구' ? S.recent.filter(r => r.type && r.type !== kind) : [];
      if (oth.length) notes.splice(1, 0, `같은 기간 ${where} ${[...new Set(oth.map(r => r.type))].join('·')} 매매는 ${oth.length}건 있었어요(가장 최근 ${ymdKo(oth[0].date)} ${won(oth[0].price)})`);
    } else if (recentNone) notes.unshift(`공개 자료의 ${nm} 최근 매매 ${(H.rt || []).length}건 안에는 ${where} ${kindKo} 거래가 없어요(이 목록 밖의 거래는 아직 확인하지 못했어요)`);   // 옛 파일 — '없었다'고 단정하지 않음
    return { ok: !!(rows.length || oldRows.length || R), where, rent: R, rows, old: oldRows, wold, n_sale: rows.length, n_yield: ys.length, n: rows.length,
      yld: ys.length ? r1(med(ys)) : null, yldNet: yn.length ? r1(med(yn)) : null, recentNone, ratio, assume, notes, src: S.src, cover: Object.assign({ span }, C) };
  }
  const API = { houseYield, rentOf, salesOf, coverOf, RATIO0, WIN, ymRange, won };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_HYIELD = API;
})(typeof window !== 'undefined' ? window : globalThis);
