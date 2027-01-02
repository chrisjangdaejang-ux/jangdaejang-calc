/* 실제 계약 순위(대표 1/2 — '제주에서 가장 비싼 아파트'에 13억 계약을 두고 11억 대를 1위로 답하던 것) — 계산 한 곳
   세 가지를 이름과 계산에서 나눔
     ① 실제 최고·최저 계약  actual : 기간 안 모든 유효 계약을 한 건씩 그대로 줄 세움. 한 건뿐인 단지·평형, 새로 생긴 단지도 들어감. 해제 거래는 원자료에서 빠짐, 직거래·지분 거래·튀는 값은 빼지 않고 표시
     ② 대표 시세 순위       rep    : 단지(건물)·면적대의 가운데값(2건 이상) · 이름이 없는 종류는 읍·면·동 3.3㎡당 가운데값(3건 이상). 아파트는 asst-rank.js 의 기존 계산
     ③ 3.3㎡당              pp·pplo : 같은 실제 계약을 면적으로 나눈 값으로 줄 세움
   거래량(vol)은 단지(동)마다 계약 건수. 결과의 deals = 계약 건수, groups = 단지(동) 수 — 서로 다른 칸.
   자료: 거래 목록과 같은 줄(trade-list.js loadRows). 못 받은 지역(lost)·일부만 받은 지역(part)·파일이 없는 지역(none)·정말 0건(zero)을 따로 셈 — 못 받은 것을 '거래 없음'으로 말하지 않음.
   화면·AI 없음. window.JDJ_DEALRANK = { KIND, collect, line, table, notes, endOf } · node require 도 됨 */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? require(p) : null);
  const TLX = () => root.JDJ_TLIST || req('./trade-list.js');
  /* src: trade-list 종류(전세·월세는 여러 종류를 함께) · tx: 연도별 원자료 이름 · ub: 3.3㎡당에 쓰는 면적 칸 · gw: 순위·건수를 묶는 단위 이름 */
  const KIND = {
    apt: { t: '아파트', src: [['apt', 'apt']], ub: 'area', un: '전용', gw: '단지', named: 1, pk: 'apt' },
    offi: { t: '오피스텔', src: [['offi', 'offi']], ub: 'area', un: '전용', gw: '건물', named: 1, pk: 'offi' },
    villa: { t: '빌라(연립·다세대)', src: [['villa', 'villa']], ub: 'area', un: '전용', gw: '건물', named: 1, pk: 'villa' },
    presale: { t: '분양권·입주권', src: [['presale', '']], ub: 'area', un: '전용', gw: '단지', named: 1, pk: 'presale' },
    house: { t: '단독·다가구 주택', src: [['house', 'house']], ub: 'land', un: '대지', gw: '읍·면·동', pk: 'house' },
    shop: { t: '상가·사무실(구분 호실)', src: [['comm', 'comm']], ub: 'area', un: '전용', gw: '읍·면·동', pk: 'comm' },
    building: { t: '건물(통건물)', src: [['bldg', 'bldg']], ub: 'land', un: '대지', gw: '읍·면·동', pk: 'bldg' },
    factory: { t: '공장·창고', src: [['indu', 'indu']], ub: 'land', un: '대지', gw: '읍·면·동', pk: 'indu' },
    land: { t: '땅(토지)', src: [['land', 'land']], ub: 'area', un: '토지', gw: '읍·면·동', pk: 'land' },
    jeonse: { t: '전세', lease: 'j', src: [['rent', 'rent'], ['vrent', 'vrent'], ['orent', 'orent'], ['hrent', 'hrent']], ub: 'area', un: '전용', gw: '단지·건물', named: 1 },
    wolse: { t: '월세', lease: 'w', src: [['rent', 'rent'], ['vrent', 'vrent'], ['orent', 'orent'], ['hrent', 'hrent']], ub: 'area', un: '전용', gw: '단지·건물', named: 1 }
  };
  /* 전월세 종류의 짝·이름·건물 목록 파일은 trade-list KINDS 한 표에서(여기 따로 적지 않음 — 1/2 #1069) */
  const TK = k => (TLX().KINDS[k] || {}), ofKind = of => (of && Object.keys(TLX().KINDS).find(k => TK(k).of === of)) || '', leaseT = k => TK(k).t.replace(/\(.*?\)/, '').replace(/ 전월세$/, ''), leaseP = k => (TK(k).ub ? TK(k).of : k);   // 단독 전월세는 지번이 없어 그 종류 그대로
  const KEEP = 90, S = x => String(x == null ? '' : x);
  const won = m => { m = Math.round(+m || 0); const e = Math.floor(m / 10000), r = m % 10000; return e && r ? `${e.toLocaleString('ko-KR')}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e.toLocaleString('ko-KR')}억 원` : `${r.toLocaleString('ko-KR')}만 원`; };
  const dot = d => { d = S(d); return d.length >= 8 ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6, 8)}` : ''; };
  const sq = a => (Math.round(+a * 100) / 100).toLocaleString('ko-KR');
  const med = a => { const v = a.slice().sort((x, y) => x - y), n = v.length; return n ? (n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2) : 0; };
  const monthEnd = ym => { ym = S(ym).slice(0, 6); return /^\d{6}$/.test(ym) ? ym + String(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(4), 0)).getUTCDate()).padStart(2, '0') : ''; };
  /** 동 이름 맞추기: '성수동'·'성수' = '성수동1가', '애월읍' = '애월읍 하귀1리'. '수성동4가'처럼 가까지 말하면 그 가만. '중동'이 '중앙동'에 걸리지 않게 글자 앞부분 비교는 하지 않음 */
  const inDong = (d, L) => !L || !L.length || L.some(x => TLX().dongHit(d, x) === 1);   // 규칙은 trade-list dongHit 한 곳

  /** 한 시·군·구의 줄 → 순위에 필요한 것만(줄 전부를 들고 있지 않음 — 휴대폰 메모리) */
  function reduce(rows, src, g, o, W) {
    const K = KIND[o.kind], PY = TLX().PY, lease = K.lease, pp = /^pp/.test(o.metric), low = /lo$/.test(o.metric), dl = S(o.dong).split(',').map(x => x.trim()).filter(Boolean).concat(o.dongs ? Array.from(o.dongs) : []);
    const area = r => +r[K.ub] || 0, val = lease === 'w' ? r => r.mon : lease ? r => r.dep : r => r.amt, unit = r => area(r) > 0 ? val(r) * PY / area(r) : 0;
    const rd = r => TLX().rowDong(r);   // 건물을 가르는 이름: 새 연도 파일은 읍·면과 리가 따로라 리까지 넣음(같은 지번·이름이 다른 리에 있으면 다른 건물, 1/2 Codex)
    const gk = r => K.named && (r.name || r.jibun) && src !== 'hrent' ? [g, rd(r), r.jibun, r.name].join('|') : [g, rd(r)].join('|');
    const DP = dl.length ? TLX().dongPlan(rows.map(r => TLX().rowDong(r)), dl) : null;   // 리를 물었는데 자료가 읍·면까지면 그 읍·면 전체(밝힘)
    /* 어느 리인지 모르는 그 읍·면의 거래: 0건으로 세지 않고 따로(1/2 #1069) */
    const UE = new Set(DP ? DP.part : []), isUnk = r => UE.size && UE.has(S(r.dong).trim()) && !DP.hit.has(TLX().rowDong(r)), unk = [];
    const base = [];   // 종류·지역·면적 조건에 맞는 계약(기간은 아래에서)
    for (const r of rows) {
      if (lease ? !(lease === 'j' ? r.mon === 0 && r.dep > 0 : r.mon > 0) : !(r.amt > 0)) continue;
      if (isUnk(r) && !(o.jimok && r.sub !== o.jimok) && !(o.aMin && !(r.area >= o.aMin)) && !(o.aMax && !(r.area <= o.aMax))) unk.push(r);
      if ((DP && !DP.hit.has(TLX().rowDong(r))) || (o.jimok && r.sub !== o.jimok) || (o.keys && !o.keys.has([g, rd(r), r.jibun || ''].join('|')))) continue;
      if ((o.aMin && !(r.area >= o.aMin)) || (o.aMax && !(r.area <= o.aMax))) continue;
      base.push(r);
    }
    if (o.small) { const n = new Map(), y = base.filter(r => r.date >= W.y.from && r.date <= W.y.to); y.forEach(r => n.set(gk(r), (n.get(gk(r)) || 0) + 1)); const ok = r => { const k = gk(r), h = o.small.get(k); return h > 0 ? h <= 30 : (n.get(k) || 0) <= 4; }; for (let i = base.length - 1; i >= 0; i--) if (!ok(base[i])) base.splice(i, 1); }
    const fit = r => (!o.pMin || val(r) >= o.pMin) && (!o.pMax || val(r) <= o.pMax) && (!o.gMax || !(r.area >= o.gMax)), mid = o.near && o.pMin && o.pMax ? (o.pMin + o.pMax) / 2 : 0;
    const score = mid ? r => -Math.abs(val(r) - mid) : r => { const v = pp ? unit(r) : val(r); return low ? -v : v; };
    const um = med(base.filter(r => !r.share && unit(r) > 0).map(unit)), un = base.length;
    const cut = w => {
      const shOut = pp && !((TLX().SHARE_UNIT[src] || {})[K.ub]), A = new Map(), SH = new Map(), V = new Map(), out = { unk: unk.filter(r => r.date >= w.from && r.date <= w.to && fit(r)).length, deals: 0, direct: 0, share: 0, noArea: 0, last: '' };
      for (const r of base) {
        if (r.date < w.from || r.date > w.to || !fit(r)) continue;
        out.deals++; if (r.direct === 1) out.direct++; if (r.share) out.share++; if (r.date > out.last) out.last = r.date;
        const k = gk(r), v = V.get(k); if (v) { v.n++; if (r.date > v.last) v.last = r.date; } else V.set(k, { k, n: 1, last: r.date, r });
        if (pp && !(unit(r) > 0)) { out.noArea++; continue; }
        /* 같은 날·같은 집 크기·같은 금액이면 한 줄로 묶고 건수를 적음(새 아파트를 한꺼번에 계약한 경우) — 계약 건수(deals)는 모두 셈 */
        const M = r.share && shOut ? SH : A, kk = [r.share ? 1 : 0, r.date, rd(r), r.jibun, r.name, r.sub, r.area, r.land, r.amt, r.dep, r.mon, r.direct].join('|'), q = M.get(kk);
        if (q) { q.same++; if (r.floor != null && q.floors.indexOf(r.floor) < 0) q.floors.push(r.floor); } else M.set(kk, { r, same: 1, floors: r.floor != null ? [r.floor] : [] });
      }
      const top = (M, n) => Array.from(M.values()).sort((a, b) => score(b.r) - score(a.r) || (a.r.date < b.r.date ? 1 : a.r.date > b.r.date ? -1 : 0)).slice(0, n).map(x => {
        const r = x.r, same = base.filter(z => z !== r && z.name === r.name && rd(z) === rd(r) && z.jibun === r.jibun && r.name && z.date >= W.y.from && Math.abs(z.area - r.area) <= r.area * 0.03 && !z.share).map(val), sm = same.length >= 3 ? med(same) : 0, u = unit(r);
        const odd = r.share || lease ? '' : sm > 0 && (val(r) > sm * 1.6 || val(r) < sm * 0.6) ? `같은 집 크기 최근 거래 가운데값(${won(sm)})의 ${(Math.round(val(r) / sm * 10) / 10)}배` : !sm && un >= 10 && um > 0 && u > 0 && (u > um * 10 || u < um * 0.1) ? `${K.un} 3.3㎡당 값이 이 시·군·구 보통 값(${won(um)})의 ${u > um ? Math.round(u / um) + '배' : (u / um * 100 < 1 ? '1%도 안 됨' : Math.round(u / um * 100) + '%')}` : '';
        return Object.assign({}, r, r.ri ? { dong: TLX().rowDong(r) } : {}, { g, src, v: val(r), u, s: score(r), same: x.same, floors: x.floors, odd, key: gk(r) });
      });
      out.top = top(A, KEEP); out.shareOut = Array.from(SH.values()).reduce((n, x) => n + x.same, 0); out.whole = top(new Map(Array.from(A).filter(x => !x[1].r.share)), 1);   /* 지분 거래도 순위에 넣고 표시(대표 12/19·12/21 — 빼지 않음). 다만 면적 칸이 '산 몫'이 아닌 종류의 3.3㎡당은 계산이 안 되므로 건수만 밝힘 */ out.vol = Array.from(V.values()).map(v => ({ key: v.k, g, src, n: v.n, last: v.last, dong: rd(v.r), jibun: K.named ? v.r.jibun || '' : '', name: K.named && src !== 'hrent' ? v.r.name || '' : '', area: v.r.area }));
      return out;
    };
    const res = { g, dp: DP && { wide: DP.wide, part: DP.part }, m: cut(W.m), y: W.y.from < W.m.from ? cut(W.y) : null, rep: [] };
    if (o.rep) {
      const M = new Map();
      for (const r of base) { if (r.share || r.date < W.r.from || r.date > W.r.to) continue;
        const nm = K.named && src !== 'hrent', k = nm ? gk(r) + '|' + Math.round(r.area || 0) : gk(r); if (!nm && !(unit(r) > 0)) continue; const q = M.get(k); if (q) q.push(r); else M.set(k, [r]); }
      for (const L of M.values()) { const nm = K.named && src !== 'hrent'; if (L.length < (nm ? 2 : 3)) continue; const r = L[0], v = med(L.map(val)), us = L.map(unit).filter(x => x > 0), u = us.length ? med(us) : 0;
        if (nm && ((o.pMin && v < o.pMin) || (o.pMax && v > o.pMax))) continue; if (pp && !(u > 0)) continue;
        res.rep.push({ key: gk(r), g, src, dong: rd(r), jibun: nm ? r.jibun || '' : '', name: nm ? r.name || '' : '', area: nm ? r.area : 0, v: nm ? v : 0, u, n: L.length, last: L.reduce((m, x) => x.date > m ? x.date : m, ''), s: (low ? -1 : 1) * (pp || !nm ? u : v) }); }
      res.rep.sort((a, b) => b.s - a.s); res.rep = res.rep.slice(0, 20);
    }
    return res;
  }

  /** 모으기. o = { kind, of(전월세 집 종류), codes[], metric hi|lo|pp|pplo|vol, n, off, months | from·to, dong, dongs, keys, aMin, aMax, pMin, pMax, gMax, jimok, near, small, rep, today, dataTo, getJ, getBin, rowsFor(kind,g,{from}) 시험·특별 자료용 }
      → { kind, metric, from, to, rows(실제 계약 n줄), more, year(기간이 1년보다 짧을 때 최근 1년의 1위), deals, groups, direct, share, whole(지분 아닌 1위), shareOut, vol, rep, st:{ok, zero, none, part, lost}, sure } */
  async function collect(o) {
    const TL = TLX(), K = KIND[o.kind]; if (!K || !TL) return null;
    const src = K.lease && ofKind(o.of) ? K.src.filter(x => x[0] === ofKind(o.of)) : K.src, codes = Array.from(new Set((o.codes || []).map(S))), jobs = [];
    codes.forEach(g => src.forEach(s => jobs.push({ g, k: s[0], tx: s[1] })));
    if (o.kind === 'apt' && (o.keys || o.small || /리$/.test(S(o.dong)))) jobs.forEach(x => { x.tx = ''; });   // 좌표·세대수·리 이름은 시세 파일의 단지 열쇠로만 맞춰짐(그 밖은 가벼운 연도별 원자료)
    const pool = async f => { let i = 0; await Promise.all(Array.from({ length: Math.min(10, jobs.length) }, async () => { while (i < jobs.length) await f(jobs[i++]); })); };
    const io = { getJ: o.getJ, getBin: o.getBin };
    let zs = null;
    /* 끝 날을 먼저 정함: 색인의 마지막 계약일(아파트는 이번 달 신고분 파일) */
    if (!o.rowsFor) await pool(async x => { try {
      const px = async () => { const r = await TL.preRecent(x.g, o.getJ).catch(() => null); x.last = r && /^\d{8}$/.test(S(r.last)) ? S(r.last) : ''; if (!x.last && o.getJ) { const j = await Promise.resolve(o.getJ('price/' + x.g)).catch(() => null); let d = 0; ((j && j.units) || []).forEach(u => { const t = Array.isArray(u) && Array.isArray(u[11]) && u[11][0]; if (t && +t[0] > d) d = +t[0]; }); x.last = d ? S(d) : ''; } };
      if (x.k === 'apt' && !x.tx) await px();
      else { const ix = await TL.loadIdx(x.k, x.g, Object.assign({ tx: x.tx }, io)); x.idx = ix.j; x.ist = ix.st; x.last = S(ix.to); if (x.k === 'presale' && !ix.j && o.getJ) { zs = zs || Promise.resolve(o.getJ('presale/index')).catch(() => null); const z = await zs; x.zero = !!(z && Array.isArray(z.z) && z.z.map(S).indexOf(x.g) >= 0); }   /* 분양권 거래가 한 번도 없던 곳(공개 목록의 z)은 파일을 만들지 않음 — 못 받은 것과 다름 */ if (x.k === 'apt' && !ix.j) await px(); } } catch (e) { x.ist = 'lost'; } });
    /* 마지막 계약일 L 은 거래 종류(매매·전세·월세)와 집 종류가 모두 맞는 계약에서만 — 색인의 날짜는 전세·월세가 섞여 있어, 그 날짜가 늦은 곳부터 실제 줄을 읽어 확인(더 늦을 수 없으면 그만) */
    const fitL = r => (K.lease === 'j' ? r.mon === 0 && r.dep > 0 : K.lease ? r.mon > 0 : r.amt > 0);
    const lastFit = async x => { if (!x.idx) return x.last || ''; const ys = (Array.isArray(x.idx.years) ? x.idx.years.filter(y => +y.n > 0).map(y => S(y.y)) : Object.keys(x.idx.y || {}).filter(y => x.idx.y[y] > 0)).sort().reverse();
      for (const y of ys) { const L = await TL.loadRows(x.k, x.g, Object.assign({ tx: x.tx || undefined, idx: x.idx, from: y + '0101', to: y + '1231' }, io)).catch(() => null); if (!L || L.miss || (!L.tx && x.tx)) return x.last || ''; let d = ''; for (const r of L) if (r.date > d && fitL(r)) d = r.date; if (d) return d; } return ''; };
    let L0 = ''; for (const x of jobs.filter(x => x.last).sort((a, b) => (a.last < b.last ? 1 : -1))) { if (L0 && x.last <= L0) break; const d = await lastFit(x); if (d > L0) L0 = d; }
    const to0 = o.to ? S(o.to) : '', eAll = TL.dataEnd(o.rowsFor ? [] : await Promise.all(Array.from(new Set(src.map(x => x[1] || 'silv'))).map(k => TL.allEnd(k, o.getJ).catch(() => '')))) || monthEnd(o.dataTo), PE = TL.periodEnd(L0, eAll, o.today), end = PE.to, e9 = TL.dataEnd([PE.all], o.today), to = to0 ? (e9 && e9 < to0 ? e9 : to0) : end || S(o.today).replace(/\D/g, '').slice(0, 8), mon = +o.months || 12;
    const from = o.from ? S(o.from) : TL.periodFrom(to, mon), yf = TL.periodFrom(to, 12), W = { m: { from, to }, y: { from: from < yf ? from : yf, to }, r: { from: yf, to } };
    if (from > to) return { ahead: true, end: e9 || to, from, to: to0 || from, kind: o.kind, of: o.of || '', metric: o.metric, off: 0, rows: [], more: [], vol: [], volMore: [], rep: [], deals: 0, groups: 0, st: { ok: [], zero: [], none: [], part: [], lost: [], old: [], unk: [] }, sure: false };   // 물은 기간이 자료의 끝보다 뒤 — 0건이 아니라 아직 자료가 없음
    const st = { ok: [], zero: [], none: [], part: [], lost: [], old: [], unk: [] }, R = [], byG = {};
    await pool(async x => {
      let L = null, s = 'ok', apt = 0;
      /* 아파트 시세 파일 + 이번 달 신고분. 이번 달 파일을 못 받았거나 색인의 마지막 계약일까지 덮지 못하면 어디까지 아는지(upto)를 붙임 */
      const big = async () => { const rec = await TL.preRecent(x.g, o.getJ).catch(() => null), B = await TL.loadRows('apt', x.g, Object.assign({ from: W.y.from, to, min: W.y.from }, io)); if (!Array.isArray(B) || B.miss || B.none) return B;
        const j = o.getJ ? await Promise.resolve(o.getJ('price/' + x.g)).catch(() => null) : null, pm = j && ((j.hist && j.hist.to) || (j.months || []).slice(-1)[0]), cov = [monthEnd(pm), rec ? monthEnd(rec.to) : '', rec ? S(rec.last) : ''].filter(z => /^\d{8}$/.test(z)).sort().pop() || '', need = x.last || (rec && cov) || to;
        if (o.getJ && (!cov || cov < (need < to ? need : to))) B.upto = cov || W.y.from; return B; };
      try { if (!o.rowsFor && x.k === 'apt' && !x.tx) { L = await big(); if (L && !L.miss && !L.none && o.aptFrom && S(o.aptFrom) > W.m.from) L.miss = [TL.ALL_LOST]; }   // 시세 파일은 3년 치
        else if (x.zero) L = [];
        else L = o.rowsFor ? await o.rowsFor(x.k, x.g, { from: W.y.from }) : await TL.loadRows(x.k, x.g, Object.assign({ tx: x.tx || undefined, idx: x.idx || undefined, from: W.y.from, to, min: W.y.from, keep: !K.lease && codes.length < 8 }, io));
        if (!o.rowsFor && x.k === 'apt' && x.tx && !(o.aptFrom && S(o.aptFrom) > W.y.from) && (!L || L.miss || !L.tx || (L.tx.off && L.tx.off.length))) { const B = await big().catch(() => null); if (B && !B.miss && !B.none && B.length) { L = B; apt = 1; } } } catch (e) { L = null; }   // 연도별 파일을 못 받았거나 색인과 판이 다르면(그 사이 취소된 계약이 남아 있을 수 있음) 시세 파일의 거래로
      if (!Array.isArray(L)) s = 'lost';
      else { const ms = TL.missYears(L, W.y.from, to), some = L.some(r => r.date >= W.y.from && r.date <= to); if (ms.length) s = some ? 'part' : 'lost'; else if (L.none) s = 'none';
        else if ((L.upto && L.upto < to && !(x.last && L.upto >= x.last)) || (L.capped && L.capped > W.m.from) || (!o.rowsFor && (x.tx || x.k === 'presale') && !L.tx && !apt && !x.zero)) s = 'part';   // 끝 날까지 못 덮음 · 최근 N건으로 잘림 · 연도별 원자료 대신 옛 공개 파일(잘린 목록일 수 있음)
        else if (L.tx && L.tx.pub && L.tx.older && W.m.from.slice(0, 4) < S(L.tx.pub)) s = 'part'; else if (L.tx && L.tx.off && L.tx.off.length) s = 'old'; }   // 공개 시작 연도보다 앞선 기간 · 판이 다름
      if (s !== 'lost' && s !== 'none') R.push(reduce(o.dong && o.getJ ? await TL.riFill(x.k, x.g, L, o.dong, o.getJ).catch(() => L) : L, x.k, x.g, o, W));
      if (s === 'old') { st.old.push(x.g); s = 'ok'; }
      const p = byG[x.g] || (byG[x.g] = []); p.push({ k: x.k, s });
    });
    codes.forEach(g => { const p = byG[g] || [], has = f => p.some(x => x.s === f); st[has('lost') ? (p.every(x => x.s === 'lost') ? 'lost' : 'part') : has('part') ? 'part' : has('none') ? (p.every(x => x.s === 'none') ? 'none' : 'part') : R.some(r => r.g === g && r.m.deals) ? 'ok' : R.some(r => r.g === g && r.m.unk) ? 'unk' : 'zero'].push(g); });
    const pull = key => { const P = R.map(r => r[key]).filter(Boolean), c = (a, b) => b.s - a.s || (a.date < b.date ? 1 : a.date > b.date ? -1 : 0) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0), sum = f => P.reduce((n, p) => n + p[f], 0);
      const vol = [].concat(...P.map(p => p.vol)); vol.sort((a, b) => b.n - a.n || (a.last < b.last ? 1 : a.last > b.last ? -1 : 0) || (a.key < b.key ? -1 : 1));
      return { top: [].concat(...P.map(p => p.top)).sort(c), whole: [].concat(...P.map(p => p.whole)).sort(c)[0] || null, shareOut: sum('shareOut'), vol, unk: sum('unk'), deals: sum('deals'), direct: sum('direct'), share: sum('share'), noArea: sum('noArea'), groups: vol.length, last: P.map(p => p.last).sort().pop() || '' }; };
    const uniq = k => Array.from(new Set([].concat(...R.map(r => (r.dp && r.dp[k]) || []))));
    const M = pull('m'), Y = R.some(r => r.y) ? pull('y') : null, n = o.n || 5, off = o.off || 0, yt = Y && Y.top[0], mt = M.top[0];
    return { stale: PE.stale && !o.from, last0: PE.last, end: e9, kind: o.kind, of: o.of || '', metric: o.metric, near: !!(o.near && o.pMin && o.pMax), from, to, off, rows: M.top.slice(off, off + n), more: M.top.slice(off + n, off + n + 15), vol: M.vol.slice(off, off + n), volMore: M.vol.slice(off + n, off + n + 15),
      unk: M.unk, deals: M.deals, groups: M.groups, dongWide: uniq('wide'), dongPart: uniq('part'), direct: M.direct, share: M.share, noArea: M.noArea, last: M.last, whole: M.whole, shareOut: M.shareOut,
      dong: S(o.dong), year: Y ? { from: W.y.from, deals: Y.deals, groups: Y.groups, top: yt && (!mt || yt.s > mt.s) ? yt : null } : null, rep: (() => { const seen = new Set(); return [].concat(...R.map(r => r.rep)).sort((a, b) => b.s - a.s || (a.key < b.key ? -1 : 1)).filter(x => !seen.has(x.key) && seen.add(x.key)).slice(0, n); })(), st, sure: !st.lost.length && !st.part.length && !st.none.length && !st.old.length && !M.unk };
  }

  /** 보여 줄 줄의 단지 열쇠를 상세 화면과 맞춤 — 연도별 원자료에는 '애월읍'까지만 있고 시세 파일은 '애월읍 하귀1리', 여러 지번 단지는 대표 지번.
      같은 계약(날짜·층·금액·면적)이나 같은 지번·이름이 시세 파일에 정확히 하나일 때만 바꾸고, 아니면 원자료 그대로 둠 */
  async function canon(R, getJ) {
    if (!R || !getJ) return R; const C = {};
    const L = [].concat(R.rows, R.vol, R.rep, R.year && R.year.top ? [R.year.top] : []).filter(d => TK(d.src).ub && d.ri !== '' && (d.name || d.src === 'comm') && (/^(apt|rent)$/.test(d.src) || /(읍|면)$/.test(d.dong)));
    await Promise.all(Array.from(new Set(L.map(d => TK(d.src).ub + d.g))).map(async p => { C[p] = await Promise.resolve(getJ(p)).catch(() => null); }));
    L.forEach(d => { const j = C[TK(d.src).ub + d.g]; if (!j) return; const U = new Map(), put = (dg, jb, n, u) => { const k = [dg, S(jb), n].join('|'); if (!U.has(k)) U.set(k, { dg, jb: S(jb), n, t: [] }); if (u) U.get(k).t.push(u); };
      const RT = /rent$/.test(d.src);   /* 전월세 줄은 전월세 화면(jeonse/)이 읽는 자료 rent/ 에 맞춤 — [동, 이름, 면적대, 지번, …, 10: 최근 계약] */
      if (d.src === 'comm') (j.units || []).forEach(u => put(u.d, u.j, '')); else if (RT) (j.units || []).forEach(u => put(u[0], u[3], u[1] || '', u[10])); else if (Array.isArray(j.b)) j.b.forEach(b => put(b.d, b.j, b.n || '')); else (j.units || []).forEach(u => (Array.isArray(u) ? put(u[1], u[8], u[2], u[11]) : put(u.d, u.j, u.n)));
      const A = Array.from(U.values()).filter(x => x.dg === d.dong || S(x.dg).indexOf(d.dong + ' ') === 0), one = f => { const H = A.filter(f); return H.length === 1 ? H[0] : null; };
      const deal = x => x.t.some(T => (T || []).some(t => S(t[0]) === d.date && (RT ? +t[3] === +d.dep && (+t[4] || 0) === (+d.mon || 0) : +t[3] === d.amt) && Math.abs(+t[1] - d.area) < 0.02 && (t[2] == null || d.floor == null || +t[2] === d.floor)));
      const h = one(x => x.n === d.name && x.jb === S(d.jibun)) || ((RT || d.src === 'apt') && d.date && one(x => x.n === d.name && deal(x))) || (/(읍|면)$/.test(d.dong) ? null : one(x => x.n === d.name));   // 읍·면까지만 아는 줄은 지번까지 같거나 그 계약이 있을 때만(이름만 같은 다른 리의 건물로 정하지 않음)
      if (h) { d.dong = h.dg; d.jibun = h.jb; } });
    return R;
  }
  const nameOf = (d, gu) => [gu(d.g), d.dong, d.name || (KIND_J(d) ? d.jibun : ''), !d.name && d.sub ? d.sub : ''].filter(Boolean).join(' ').replace(/\s+/g, ' ');
  const KIND_J = d => /^(villa|vrent|orent|offi|comm)$/.test(d.src) && !/\*/.test(S(d.jibun));   // 가린 지번은 줄 이름에 쓰지 않음
  const floorT = d => d.floors && d.floors.length ? ` ${d.floors.length > 1 ? `${Math.min(...d.floors)}~${Math.max(...d.floors)}층` : d.floors[0] + '층'}` : '';
  const sizeT = (d, K) => [K.ub === 'land' || d.land > 0 && /^(bldg|indu|house)$/.test(d.src) ? (d.land > 0 ? `대지 ${sq(d.land)}㎡` : '대지 면적 미기재') : '', d.area > 0 ? `${d.src === 'land' ? '토지' : /^(bldg|indu|house|hrent)$/.test(d.src) ? '연면적' : '전용'} ${sq(d.area)}㎡` : ''].filter(Boolean).join(' · ');
  const priceT = (d, K) => K.lease === 'w' ? `보증금 ${won(d.dep)} / 월 ${won(d.mon)}` : K.lease ? `전세 ${won(d.dep)}` : won(d.amt);
  const tagT = d => [d.direct === 1 ? '직거래' : d.direct === 0 ? '중개거래' : '', d.renew || '', d.share ? '지분 거래' : '', d.same > 1 ? `같은 날 같은 조건 ${d.same}건` : ''].filter(Boolean).join(' · ');
  /** 실제 계약 한 줄 */
  function line(d, i, kind, gu) { const K = KIND[kind], u = d.u > 0 && !K.lease ? ` · ${K.un} 3.3㎡당 ${won(d.u)}` : ''; return `${i ? i + '. ' : ''}${nameOf(d, gu)}${K.lease ? ` (${leaseT(d.src)})` : ''}${sizeT(d, K) ? ' · ' + sizeT(d, K) : ''} — ${priceT(d, K)}${u} (${dot(d.date)} 계약${floorT(d)}${tagT(d) ? ', ' + tagT(d) : ''})${d.odd ? ` — ${d.odd}: 신고 오류나 특수한 거래일 수 있어요` : ''}`; }
  const placeOf = (d, kind, gu, R) => ({ k: KIND[kind].lease ? leaseP(d.src) : KIND[kind].pk, g: S(d.g), gu: gu(d.g) || '', d: d.dong || '', j: d.jibun || '', n: d.name || '', b: band(d), a: +d.area || 0, deal: KIND[kind].lease || 's', from: R.from, to: R.to });
  const BE = [[45, '40㎡ 이하'], [55, '49㎡대'], [65, '59㎡대'], [80, '74㎡대'], [90, '84㎡대'], [105, '99㎡대'], [125, '114㎡대'], [150, '135㎡대'], [1e9, '150㎡ 이상']];
  const band = d => /^(apt|rent)$/.test(d.src) && d.area > 0 ? BE.find(x => d.area < x[0])[1] : '';
  const LAB = { hi: '실제 최고 계약', lo: '실제 최저 계약', pp: '3.3㎡당 가장 비싼 실제 계약', pplo: '3.3㎡당 가장 싼 실제 계약', vol: '거래량 순위' };
  const title = (R, where, per) => `${where} ${KIND[R.kind].lease && R.of ? { apt: '아파트 ', villa: '빌라 ', offi: '오피스텔 ', house: '단독·다가구 ' }[R.of] || '' : ''}${KIND[R.kind].t} ${R.near ? '말한 금액에 가까운 실제 계약' : LAB[R.metric]}(${per ? per + ' ' : ''}${dot(R.from)}~${dot(R.to)})`;
  const countT = R => `이 기간 계약 ${R.deals.toLocaleString('ko-KR')}건 · ${KIND[R.kind].gw} ${R.groups.toLocaleString('ko-KR')}곳`;
  /** 화면 표 */
  function table(R, where, per, gu) {
    const K = KIND[R.kind], o0 = R.off || 0, cap = `${title(R, where, per)} — ${countT(R)}`;
    if (R.metric === 'vol') return { cap, sort_basis: '계약 건수 많은 순', head: [`순위·${K.gw}`, '계약 건수', '마지막 계약일'], rows: R.vol.map((d, i) => [`${o0 + i + 1}. ${nameOf(d, gu)}${K.lease ? ` (${leaseT(d.src)})` : ''}`, `${d.n.toLocaleString('ko-KR')}건`, dot(d.last)]) };
    return { cap, sort_basis: R.near ? '말한 금액에 가까운 순' : { hi: '실제 계약금액 높은 순', lo: '실제 계약금액 낮은 순', pp: `실제 계약의 ${K.un} 3.3㎡당 높은 순`, pplo: `실제 계약의 ${K.un} 3.3㎡당 낮은 순` }[R.metric],
      head: ['순위·이름', '면적', '실제 계약금액'].concat(K.lease ? [] : [`${K.un} 3.3㎡당`], ['계약']),
      rows: R.rows.map((d, i) => [`${o0 + i + 1}. ${nameOf(d, gu)}${K.lease ? ` (${leaseT(d.src)})` : ''}`, sizeT(d, K) || '미기재', priceT(d, K)].concat(K.lease ? [] : [d.u > 0 ? won(d.u) : '면적 미기재'], [`${dot(d.date)}${floorT(d)}${tagT(d) ? '\n' + tagT(d) : ''}${d.odd ? '\n보통 값과 차이가 큼' : ''}`])) };
  }
  const repName = d => d.name || d.jibun ? 1 : 0;
  /** 대표 시세 표(아파트는 부르는 쪽이 asst-rank 값으로 만듦) */
  function repTable(R, where, gu) {
    const K = KIND[R.kind]; if (!R.rep.length) return null; const nm = repName(R.rep[0]);
    return { cap: `${where} ${K.t} 대표 시세 순위(최근 1년 거래 가운데값 · ${nm ? '2건 이상 거래된 곳' : '읍·면·동, 3건 이상'})`, sort_basis: /^pp/.test(R.metric) || !nm ? `${K.un} 3.3㎡당 가운데값 순` : '가운데값 순', head: [`순위·${K.gw}`, nm ? '면적' : '기준', '대표 시세(가운데값)', '근거 거래'],
      rows: R.rep.map((d, i) => [`${i + 1}. ${nameOf(d, gu)}${K.lease ? ` (${leaseT(d.src)})` : ''}`, nm ? `${d.src === 'hrent' ? '연면적' : '전용'} ${sq(d.area)}㎡` : `${K.un} 3.3㎡당`, nm && !/^pp/.test(R.metric) ? (K.lease === 'w' ? `월 ${won(d.v)}` : won(d.v)) : won(d.u), `${d.n}건 · 마지막 ${dot(d.last)}`]) };
  }
  /** 꼭 밝힐 것: 못 받은 지역, 1년으로 넓히면 더 비싼(싼) 계약, 지분 거래 */
  function notes(R, gu) {
    const dw = TLX().dongSay({ wide: R.dongWide, part: R.dongPart }, R.dong), out = dw ? [dw] : [], nm = L => L.slice(0, 6).map(g => gu(g) || g).join('·') + (L.length > 6 ? ` 외 ${L.length - 6}곳` : ''), K = KIND[R.kind], low = /lo$/.test(R.metric);
    if (R.unk) out.push(`어느 리인지 알 수 없는 ${(R.dongPart || []).join('·')} 계약 ${R.unk}건은 넣지 못했어요 — 이 기간의 순위·건수가 달라질 수 있어요`);
    if (R.st.lost.length) out.push(`${nm(R.st.lost)} 자료를 받지 못해 빠졌어요 — 이 지역까지 본 순위가 아니에요`);
    if (R.st.none.length) out.push(`${nm(R.st.none)}은(는) 공개 자료 파일이 없어 빠졌어요 — 거래가 없다는 뜻이 아니에요`);
    if (R.st.part.length) out.push(`${nm(R.st.part)} 자료는 일부만 받았어요 — 빠진 거래가 있을 수 있어요`);
    if (R.st.old && R.st.old.length) out.push(`${nm(R.st.old)} 자료는 갱신 중이라 최근 새로 신고된 계약이 몇 건 빠졌거나 취소된 계약이 몇 건 남아 있을 수 있어요`);
    if (R.stale) out.unshift(R.sure ? `자료의 끝(${dot(R.end)})에서 본 최근 3개월에는 거래가 없어요. 마지막 거래는 ${dot(R.last0)}이에요` : `받은 자료 안에서 확인한 마지막 거래는 ${dot(R.last0)}이에요 — 못 받은 자료가 있어 최근 3개월에 거래가 없다고 말할 수는 없어요`);
    if (R.metric !== 'vol' && R.year && R.year.top) out.push(`최근 1년(${dot(R.year.from)}~${dot(R.to)})으로 넓히면 ${low ? '더 싼' : '더 비싼'} 계약이 있어요: ${line(R.year.top, 0, R.kind, gu)}`);
    if (R.metric !== 'vol' && R.rows[0] && R.rows[0].share) out.push(`1위는 건물·땅 전체가 아니라 일부 지분만 사고판 거래예요.${R.whole ? ` 지분 거래가 아닌 것 중 1위: ${line(R.whole, 0, R.kind, gu)}` : ''}`);
    if (low && R.rows.some(d => d.direct === 1 || d.share || d.odd)) out.push('직거래·지분 거래·보통 값보다 크게 싼 계약은 가족 간 거래나 신고 오류일 수 있어요. 신고된 계약이라 빼지 않고 표시했어요');
    if (R.shareOut) out.push(`일부 지분만 사고판 거래 ${R.shareOut.toLocaleString('ko-KR')}건은 산 몫의 면적이 적혀 있지 않아 3.3㎡당 순위에 넣지 못했어요`);
    if (R.noArea) out.push(`면적이 적혀 있지 않아 3.3㎡당을 계산하지 못한 계약 ${R.noArea.toLocaleString('ko-KR')}건은 이 순위에 없어요`);
    return out;
  }
  /** 기간 차례(1/2 확정, 순위 도구 공용). P0 = 손님이 말한 기간(없으면 null). ask(기간) 은 같은 조건으로 모으는 함수
      말하지 않음: 최근 3개월 → 0건이면 '3개월에는 없고(마지막 ○), 1년 안에서는 …' 둘 다. 1년도 0건이면 더 넓히지 않고 0건
      '최근 3개월'을 콕 집어 물음: 0건과 마지막 거래일이 먼저, 1년 값은 참고(yearRef) */
  async function plan(ask, P0, vol, gu) {
    const Y1 = { months: 12, label: '최근 1년' }, per = P0 || (vol ? Y1 : { months: 3, label: '최근 3개월' }), R = await ask(per), out = { R, per, wide: '' };
    if (!R || R.deals || (!R.sure && !R.unk) || per.from || !(per.months < 12)) return out;
    const R1 = await ask(Y1); if (!R1.deals) return out.R = Object.assign({}, R, { y0: R1.sure ? 1 : 0 }), out;
    const zero = R.unk ? `${per.label}(${dot(R.from)}~${dot(R.to)})에 리까지 확인된 거래는 없고(어느 리인지 알 수 없는 ${(R.dongPart || []).join('·')} 계약이 ${R.unk}건 있어 거래가 없다고는 말할 수 없어요), 확인된 마지막 거래는 ${dot(R1.last)}이에요` : `${per.label}(${dot(R.from)}~${dot(R.to)})에는 거래가 없고 마지막 거래는 ${dot(R1.last)}이에요`;
    if (!P0) return { R: R1, per: Y1, wide: `${zero}. 최근 1년 안에서는 · `, first: { deals: 0, period: `${per.label} ${dot(R.from)}~${dot(R.to)}`, last: dot(R1.last), use: `답은 '${zero}'를 먼저, 이어서 최근 1년 값을 말하세요` } };
    return Object.assign(out, { zero, yearRef: { head: `참고 — ${title(R1, '', Y1.label).trim()}`, deals: R1.deals, rows: R1.rows.slice(0, 3).map(d => line(d, 0, R1.kind, gu)), use: R.unk ? '확인된 거래가 없다는 것과 어느 리인지 알 수 없는 계약 수를 먼저 말하고(거래가 0건이라고 단정하지 않기), 이 1년 값은 참고로만' : '0건과 마지막 거래일을 먼저 말하고, 이 1년 값은 참고로만' } });
  }
  /** 말한 동(또는 금액 조건)에 최근 1년 계약이 없을 때: 최근 3년 안의 마지막 계약들을 날짜와 함께 참고로만(숨기지 않음, 순위로 부르지 않음) */
  async function beforeRef(ask, gu, where) { const X = await ask({ months: 36, rep: false }); if (!X || !X.deals) return null; const L = [].concat(X.rows, X.more).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, 3);
    return { last: dot(X.last), head: `참고 — ${where}의 앞선 계약(최근 3년 안 ${X.deals.toLocaleString('ko-KR')}건, 마지막 ${dot(X.last)})`, rows: L.map(d => line(d, 0, X.kind, gu)), use: '참고로만 날짜와 함께 말하세요 — 최근 시세·순위·건수로 부르지 마세요' }; }
  /** 물은 기간에 거래가 없고 마지막 거래가 오래된 곳: 그 무렵(마지막 거래일까지 3개월) 계약을 참고로만. ask(from,to) 는 같은 조건으로 그 기간을 모으는 함수 */
  async function oldRef(R, ask, gu) { if (!R || !R.stale || !R.last0) return null; const from = TLX().periodFrom(R.last0, 3), X = await ask({ from, to: R.last0, months: undefined, rep: false }); const L = X ? [].concat(X.rows, X.more).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, 5) : [];
    return { last: dot(R.last0), head: `참고 — 마지막 거래(${dot(R.last0)}) 무렵 계약(${dot(from)}~${dot(R.last0)})`, rows: L.map(d => line(d, 0, R.kind, gu)), use: '참고로만 따로 말하세요 — 최근 시세·순위·건수로 부르지 마세요' }; }
  /** AI·화면이 함께 쓰는 답 재료(표 두 개·줄 글·밝힐 것·식별 칸) */
  function answer(R, where, per, gu, n) {
    const K = KIND[R.kind], vol = R.metric === 'vol', rows = (vol ? R.vol : R.rows).slice(0, n || 99), T = table(vol ? Object.assign({}, R, { vol: rows }) : Object.assign({}, R, { rows }), where, per, gu), T2 = repTable(R, where, gu), N = notes(R, gu), o0 = R.off || 0;
    const PL = root.JDJ_PLINK || req('./place-link.js'), P = d => placeOf(d, R.kind, gu, R), rp = R.rep.map(P); if (T2 && PL) PL.wire({ places: rp, tbl: T2 });
    const lines = vol ? T.rows.map(r => `${r[0]} — ${r[1]} (마지막 계약 ${r[2]})`) : rows.map((d, i) => line(d, o0 + i + 1, R.kind, gu));
    const src = { t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }, period = `${dot(R.from)}~${dot(R.to)} 계약`;
    const lack = R.st.lost.length + R.st.part.length + R.st.none.length + R.st.old.length + (R.unk ? 1 : 0), L = { hi: '가장 비싼', lo: '가장 싼', pp: '3.3㎡당 가장 비싼', pplo: '3.3㎡당 가장 싼', vol: '거래가 가장 많은' }[R.metric];
    return { tbl: T, tbl2: T2 || undefined, places: rows.map(P), places_more: (vol ? R.volMore : R.more).map(P).concat(rp),
      value: { head: title(R, where, per), noteHead: N.length ? '함께 알아 둘 것' : undefined, rows: lines, total: R.deals, total_is: '이 기간·범위의 계약 건수(단지 수 아님)', deals: R.deals, danji: R.groups, danji_is: `거래된 ${K.gw} 수(계약 건수 아님)`, direct: R.direct || undefined,
        rep: T2 ? { head: T2.cap, rows: T2.rows.map(r => r.join(' · ')), use: "'대표 시세 순위'라는 이름으로 따로 말하세요. 실제 최고·최저 계약과 섞지 마세요" } : undefined, notes: N.length ? N : undefined, sort_basis: T.sort_basis,
        use: `${vol ? `1위는 계약 건수가 가장 많은 곳` : `첫 문장에 기간(${per ? per + ', ' : ''}${period})과 rows 첫 줄의 실제 계약(금액·계약일·면적)을 함께 말하세요 — 이 기간 안 모든 계약을 한 건씩 본 ${L} 계약`}이에요. ${lack ? `자료가 없거나 다 받지 못했거나 갱신 중인 지역이 있으니 '받은 자료 안에서'라고 밝히고 전체 1위라고 단정하지 마세요. ` : ''}notes 는 빠뜨리지 말고 짧게 밝히세요. 계약 건수(deals)와 ${K.gw} 수(danji)를 바꿔 말하지 마세요` },
      basis: [`${K.t} ${vol ? '계약 건수를' : '실제 계약을'} ${period}에서 ${lack ? '받은 자료 안에서만' : '모두'} 셌어요. ${countT(R)}${R.direct && !K.lease ? `(직거래 ${R.direct.toLocaleString('ko-KR')}건 포함)` : ''}. ${R.st.old.length ? '자료를 갱신하는 중이라 새로 신고된 계약이 빠졌거나 취소된 계약이 섞여 있을 수 있어요' : '취소된 계약은 빠져 있어요'}${K.lease ? ' · 갱신 계약도 들어 있어요' : ''}.`].concat(N), asOf: `${per ? per + ' ' : ''}${period}`, src: [src] };
  }
  /** 규칙 화면(길잡이)의 순위 카드 모양 */
  function card(R, where, per, gu) {
    const A = answer(R, where, per, gu, 5), cut = l => { const i = l.indexOf(' — '); return [l.slice(0, i), l.slice(i + 3)]; };
    return { head: A.value.head, asOf: `${A.asOf} 국토교통부 실거래(집예보 집계)`, stack: true, places: A.places, ex2: A.value.rows.map(cut), ex: [].concat(A.basis, A.tbl2 ? [`${A.tbl2.cap}: ${A.tbl2.rows.slice(0, 3).map(r => `${r[0]} ${r[2]}`).join(', ')}`] : []).join(' ') };
  }
  /** 기간 열쇠(m6·ty·ly·lly·pm·y2025·ym202603) → { months } | { from, to } + label. 모르면 null */
  function periodOf(key, today) {
    key = S(key); const t = S(today).replace(/\D/g, ''), m = /^m(\d{1,2})$/.exec(key), Y = +t.slice(0, 4); let a = '', b = '', lab = '';
    if (m) { const n = Math.max(1, Math.min(36, +m[1])); return { months: n, label: `최근 ${n % 12 ? n + '개월' : n / 12 + '년'}` }; }
    const y = /^y(\d{4})$/.exec(key), q = /^ym(\d{4})(\d{2})$/.exec(key);
    if (key === 'ty') { a = `${Y}0101`; b = `${Y}1231`; lab = '올해'; } else if (key === 'ly' || key === 'lly') { const v = Y - (key === 'ly' ? 1 : 2); a = `${v}0101`; b = `${v}1231`; lab = key === 'ly' ? '작년' : '재작년'; }
    else if (key === 'pm') { const d = new Date(Date.UTC(Y, +t.slice(4, 6) - 2, 1)), ym = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`; a = ym + '01'; b = monthEnd(ym); lab = '지난달'; }
    else if (y) { a = `${y[1]}0101`; b = `${y[1]}1231`; lab = `${y[1]}년`; } else if (q) { a = q[1] + q[2] + '01'; b = monthEnd(q[1] + q[2]); lab = `${q[1]}년 ${+q[2]}월`; } else return null;
    return a > t.slice(0, 8) ? null : { from: a, to: b, label: lab };
  }
  const API = { plan, beforeRef, oldRef, canon, periodOf, answer, card, KIND, LAB, collect, line, table, repTable, notes, title, countT, placeOf, nameOf, inDong, won, dot, band };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.JDJ_DEALRANK = API;
})(typeof window !== 'undefined' ? window : globalThis);
