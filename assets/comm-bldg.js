/* 구분상가(집합건물) 건물 단위 — 대표 12/26 05:02 '지번을 가지고 있는 구분상가는 당연히 정확한 정보를 볼 수 있게 해야 하고,
   이건 통건물이 아닌 구분상가 집합건물에 속하니 이점도 잘 알고 수정해.'
   자료: 공개 comm/{구}.json units(엔진 commercial.py — 국토교통부 상업업무용 매매 중 '집합'(구분상가·사무실), 국토교통부가 지번을 그대로 공개하는 거래만,
         해제 거래 뺌, 최근 3년 거래 t = [계약일, 전용㎡, 층, 금액(만원), 신고가 1|0, 직거래 1 | 지분 2], s = 달별 ㎡당 3개월 이동 가운데값(만원, [시작 칸, 값…] — 칸 0 = hm 달)).
   통건물·공장·토지는 국토교통부가 지번을 가려 여기 들어오지 않아요(동 요약 그대로) — 두 종류를 섞지 않아요.
   건물 위치: 엔진 bldxy(행안부 주소 좌표)가 units[].xy 를 채우면 그 값(약 100m, 소수 셋째 자리) — 그 전에는 같은 지번에 이미 공개된 오피스텔·아파트 건물 점(pmap/o·pmap/{구})만,
   그것도 소수 셋째 자리로 맞춰 씀. 위치가 없는 건물은 지도 점 없이 동 카드 '구분상가 건물별' 목록에만.
   계산(지도 동 말풍선·내 비서 comm_price 와 같은 규칙): 3.3㎡당 = 금액 ÷ 전용㎡ × 3.305785, 지분 거래 뺀 일반 거래(직거래 포함), 3건 미만이면 값 없음.
   대표 시세(st.rp, 12/26 기간 하나 규칙 — bldmap-core recent 와 같음): 이 구 마지막 계약일부터 최근 3개월(5건부터), 모자라면 최근 1년. 3년 값(st.um)은 흐름·대조용.
   거래 한 건을 건물(지번)에 잇는 규칙은 linker 하나.
   브라우저 window.JDJ_CBLD · node require(시험: node tools/comm-bldg-test.js) */
(function (root) {
  'use strict';
  const PY = 3.305785;
  const r3 = v => Math.round(v * 1000) / 1000;
  const med = a => { const q = a.filter(v => v != null && isFinite(v)).sort((x, y) => x - y), n = q.length; return !n ? null : n % 2 ? q[n >> 1] : (q[n / 2 - 1] + q[n / 2]) / 2; };
  const keyOf = (d, j) => String(d || '').trim() + '|' + String(j || '').trim();
  const dot = v => { const s = String(v || ''); return s.length >= 8 ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}` : s; };

  /** 같은 지번에 이미 공개된 건물 점 → Map('동|지번' → {lng, lat, name, src}) — 오피스텔(pmap/o b: [동, 지번, 이름, 준공, 면적, 경도, 위도…]) 먼저, 아파트(pmap/{구} d: [동, 이름, 지번, 경도, 위도…]) */
  function xyIndex(offi, apt) {
    const m = new Map();
    for (const r of (offi && offi.b) || []) if (Array.isArray(r) && r[5] && r[6]) { const k = keyOf(r[0], r[1]); if (!m.has(k)) m.set(k, { lng: r3(+r[5]), lat: r3(+r[6]), name: r[2] || '', src: 'o' }); }
    for (const r of (apt && apt.d) || []) if (Array.isArray(r) && r[3] && r[4]) { const k = keyOf(r[0], r[2]); if (!m.has(k)) m.set(k, { lng: r3(+r[3]), lat: r3(+r[4]), name: r[1] || '', src: 'a' }); }
    return m;
  }

  const BC = () => root.JDJ_BMAPC || (typeof require === 'function' ? (() => { try { return require('./bldmap-core.js'); } catch (e) { return null; } })() : null);
  /** 시·군·구 마지막 계약일(YYYYMMDD 숫자) — 이 구 구분상가 건물 거래 중 가장 늦은 날(이번 달 이어 붙인 toDay 포함) */
  function lastDay(doc) {
    let m = /^\d{8}$/.test(String((doc && doc.toDay) || '')) ? +doc.toDay : 0;
    for (const u of (doc && doc.units) || []) for (const x of u.t || []) if (+x[0] > m) m = +x[0];
    return m;
  }
  /** 건물 한 곳 통계 — {n(최근 3년 전체), np(지분 뺀 일반 거래), um(전용 3.3㎡당 가운데, 3건부터 — 3년), tmed(총액 가운데 — 3년), last, first, lastAmt,
      rp(end 를 주면 기간 하나 규칙: {months, label, from, to, n, um, tmed, why} | null — 3개월 일반 거래 5건부터 3개월, 아니면 최근 1년(3건부터), 둘 다 없으면 null)} */
  function stat(u, end) {
    const t = (u && u.t) || [], ok = t.filter(x => !(x[5] & 2) && x[1] > 0 && x[3] > 0);
    const dates = t.map(x => +x[0]).filter(Boolean).sort((a, b) => a - b), last = t.slice().sort((a, b) => b[0] - a[0] || b[3] - a[3])[0];
    const out = { n: t.length, np: ok.length, um: ok.length >= 3 ? med(ok.map(x => x[3] / x[1] * PY)) : null, tmed: ok.length >= 3 ? med(ok.map(x => x[3])) : null,
      last: dates.length ? dates[dates.length - 1] : 0, first: dates.length ? dates[0] : 0, lastAmt: last ? last[3] : null };
    const C = end ? BC() : null;
    if (C && C.periodFrom) {
      const per = mo => { const fr = +C.periodFrom(end, mo) || 0, L = ok.filter(x => +x[0] >= fr && +x[0] <= +end);
        return { months: mo, label: C.periodName(mo), from: fr ? String(fr) : '', to: String(end), n: L.length, um: L.length >= 3 ? med(L.map(x => x[3] / x[1] * PY)) : null, tmed: L.length >= 3 ? med(L.map(x => x[3])) : null }; };
      const m3 = per(3), y1 = per(12), lead = m3.um != null && m3.n >= C.RECENT_MIN ? m3 : y1.um != null ? y1 : null;
      out.rp = lead ? Object.assign({}, lead, { why: lead === m3 ? '' : `최근 3개월은 ${m3.n ? '일반 거래 ' + m3.n + '건뿐이라' : '일반 거래가 없어'} 최근 1년 값이에요` }) : { months: 0, label: '', from: '', to: String(end), n: 0, um: null, tmed: null, why: `최근 1년 일반 거래가 ${y1.n}건뿐이라 가운데값을 내지 않았어요(3건부터)` };
      out.m3 = m3; out.y1 = y1;
    }
    return out;
  }

  /** 이번 달 신고 거래 이어 붙이기(12/26 값 일치 점검 D) — comm 파일은 지난달(to)까지라, 원자료 tx/comm(trade-list txRow, 지번 공개)의 그 뒤 거래를
      같은 동·지번 건물에 붙여 새 문서로(없던 건물은 새로). 달별 시세(s)는 그대로(지난달까지), 최근 거래·건수·가운데값에는 들어가요 */
  function mergeTx(doc, rows) {
    if (!doc || !Array.isArray(doc.units) || !rows || !rows.length) return doc;
    const t = String(doc.to || ''); if (!/^\d{6}$/.test(t)) return doc;
    let y = +t.slice(0, 4), m = +t.slice(4, 6) + 1; if (m > 12) { m = 1; y++; } const from = String(y) + String(m).padStart(2, '0') + '01';
    const units = doc.units.map(u => Object.assign({}, u, { t: (u.t || []).slice() })), by = new Map(units.map(u => [keyOf(u.d, u.j), u]));
    let n = 0, last = '';
    for (const r of rows) {
      if (!r || String(r.date) < from || !r.jibun || /\*/.test(r.jibun) || !(r.amt > 0) || !(r.area > 0)) continue;
      const k = keyOf(r.dong, r.jibun); let u = by.get(k);
      if (!u) { u = { d: r.dong, j: String(r.jibun), u: r.sub || '', lu: r.zone || '', a: r.area, n: 0, t: [] }; by.set(k, u); units.push(u); }
      u.t.unshift([+String(r.date).slice(0, 8), r.area, r.floor == null ? null : r.floor, r.amt, 0, (r.direct ? 1 : 0) | (r.share ? 2 : 0)]); u.n = (u.n || 0) + 1; n++;
      if (String(r.date) > last) last = String(r.date);
    }
    return n ? Object.assign({}, doc, { units, toDay: last.slice(0, 8), recent: n }) : doc;
  }

  /** 내 집 상가 화면(comm-view)용: comm 문서에 이번 달 신고 거래를 한꺼번에 — units(구분상가 건물) + tr.c(구분)·tr.g(통건물)·ind.tr(공장·창고) 최근 거래 목록 앞에.
      tx = {comm, bldg, indu}(trade-list txRow). 줄 모양은 comm tr 과 같게 [계약일, 동, 지번, 용도, 용도지역, 면적, 대지, 층, 금액, 직거래 1|지분 2, 준공] */
  function mergeDoc(doc, tx) {
    if (!doc || !tx) return doc;
    const t = String(doc.to || ''); if (!/^\d{6}$/.test(t)) return doc;
    let y = +t.slice(0, 4), m = +t.slice(4, 6) + 1; if (m > 12) { m = 1; y++; } const from = String(y) + String(m).padStart(2, '0') + '01';
    const row = r => [+String(r.date).slice(0, 8), r.dong, String(r.jibun || ''), r.sub || '', r.zone || '', r.area || null, r.land || null, r.floor == null ? null : r.floor, r.amt, (r.direct ? 1 : 0) | (r.share ? 2 : 0), r.by ? +r.by || null : null];
    const nw = k => (tx[k] || []).filter(r => r && String(r.date) >= from && r.amt > 0).map(row).sort((a, b) => b[0] - a[0] || b[8] - a[8]);
    const C = nw('comm'), G = nw('bldg'), I = nw('indu');
    if (!C.length && !G.length && !I.length) return doc;
    let out = mergeTx(doc, tx.comm || []); out = out === doc ? Object.assign({}, doc) : out;
    const tr = Object.assign({}, doc.tr || {}); tr.c = C.concat(tr.c || []); tr.g = G.concat(tr.g || []); out.tr = tr;
    if (doc.ind && I.length) { const it = Object.assign({}, doc.ind.tr || {}); it.c = I.filter(r => !(r[6] > 0)).concat(it.c || []); it.g = I.filter(r => r[6] > 0).concat(it.g || []); out.ind = Object.assign({}, doc.ind, { tr: it }); }
    const last = [C, G, I].map(a => a.length ? String(a[0][0]) : '').sort().pop();
    out.toDay = last; out.recentAll = C.length + G.length + I.length;
    return out;
  }

  /** comm 문서 → 건물 목록 [{kind:'bld', cb:true, key, code, dong, jibun, name, lat, lng, xySrc, use, zone, by, n, st, u}] (위치 없는 건물도 포함 — lat null) */
  function buildings(doc, g, xy) {
    const out = [], end = lastDay(doc);   // 기간 하나 규칙: 시·군·구(이 구 구분상가) 마지막 계약일 하나로 모든 건물을
    for (const u of (doc && doc.units) || []) {
      if (!u || !u.d || !u.j) continue;
      const k = keyOf(u.d, u.j), own = Array.isArray(u.xy) && u.xy[0] && u.xy[1] ? { lng: r3(+u.xy[0]), lat: r3(+u.xy[1]), name: '', src: 'p' } : null, p = own || (xy && xy.get(k)) || null;
      const st = stat(u, end); if (!st.n) continue;
      out.push({ kind: 'bld', cb: true, zone: false, key: 'cb|' + g + '|' + k, code: g, dong: u.d, jibun: String(u.j), name: (p && p.name) || u.nm || '', lat: p ? p.lat : null, lng: p ? p.lng : null,
        xySrc: p ? p.src : '', use: u.u || '', zone_t: u.lu || '', by: u.by || null, n: st.n, st, u });
    }
    return out.sort((a, b) => b.n - a.n || (a.dong + a.jibun).localeCompare(b.dong + b.jibun, 'ko'));
  }
  const title = b => b.name ? `${b.name}` : `${b.dong} ${b.jibun}`;

  /** 지도 거래마다 서로 다른 공개 거래를 하나씩(면적 차이 0.051㎡ 안) 짝지을 수 있는가. 허용 폭이 모두 같으므로 작은 면적부터 아직 안 쓴 가장 작은 것을 주면 가장 많이 짝지어짐 */
  function paired(D, R) {
    const num = (x, y) => x - y; D = D.slice().sort(num); R = R.slice().sort(num); let j = 0;
    for (const d of D) { while (j < R.length && R[j] < d && Math.abs(R[j] - d) > 0.051) j++; if (j >= R.length || Math.abs(R[j] - d) > 0.051) return false; j++; }
    return true;
  }

  /** 거래 → 국토교통부가 공개한 지번 | ''. 거래를 건물에 잇는 길은 이 함수 하나(지도 점 · 상세 단추 · 통합 지도 카드, ChatGPT #1092 반례)
      먼저 원천과 종류를 나눔: 여기 문서(units)는 '상업업무용 · 집합'뿐 → 통건물(k g)과 '공장·창고' 자료의 거래(표시 4)는 값이 모두 같아도 잇지 않음.
      그다음 동·계약일·금액·층·직거래/지분 표시가 모두 같은 것끼리 모으고, 면적이 0.05㎡ 안(지도 자료는 소수 한 자리)으로 닿는 거래와 공개 거래를 한 묶음으로 봄.
      묶음 안 공개 거래의 지번이 하나뿐이고 지도 거래마다 서로 다른 공개 거래를 하나씩 실제로 짝지을 수 있을 때만(paired — 수만 맞는 것으로는 부족, ChatGPT 13:09Z) 이음 — 공개 거래 한 건을 지도 거래 둘이 나눠 쓰지 않게(ChatGPT 12:59Z: 100.0·100.1㎡ 가 100.05㎡ 한 건에 함께 이어지던 것). 모호하면 묶음 전체를 잇지 않고 거래는 목록에 그대로 */
  const srcOf = d => !d || d.k !== 'c' ? '' : (+d.flag & 4) ? 'indu' : 'comm';
  function linker(doc, deals) {
    const G = new Map(), OUT = new Map(), fl = v => v == null || v === '' ? '' : String(v), key = (d, t, a, f, g) => [d, t, a, fl(f), (+g || 0) & 3].join('|'), dk = d => key(d.dong, d.date, d.amt, d.floor, d.flag);
    const at = k => G.get(k) || G.set(k, { r: [], d: [] }).get(k);
    for (const d of deals || []) if (srcOf(d) === 'comm') at(dk(d)).d.push(+d.area);
    for (const u of (doc && doc.units) || []) for (const x of u.t || []) { const g = G.get(key(u.d, x[0], x[3], x[2], x[5])); if (g) g.r.push([+x[1], String(u.j)]); }
    for (const [k, g] of G) { if (!g.r.length) continue;
      const P = g.r.map(x => ({ a: x[0], j: x[1] })).concat(g.d.map(a => ({ a }))), seen = new Set();
      for (const p of P) { if (seen.has(p)) continue; const C = [p]; seen.add(p);
        for (let i = 0; i < C.length; i++) for (const q of P) if (!seen.has(q) && ('j' in q) !== ('j' in C[i]) && Math.abs(q.a - C[i].a) <= 0.051) { seen.add(q); C.push(q); }      // 거래 ↔ 공개 거래로만 이어 감
        const R = C.filter(q => 'j' in q), D = C.filter(q => !('j' in q)), J = new Set(R.map(q => q.j));
        if (D.length && J.size === 1 && !/\*/.test(R[0].j) && paired(D.map(q => q.a), R.map(q => q.a))) for (const q of D) OUT.set(k + '|' + q.a, R[0].j); } }
    return d => srcOf(d) === 'comm' ? OUT.get(dk(d) + '|' + (+d.area)) || '' : '';
  }

  /** 건물 거래 한 건씩(최근 순) → [{date, area, floor, amt, up(3.3㎡당), um(㎡당), nh, direct, share}] */
  function rows(b) {
    return ((b && b.u && b.u.t) || []).map(x => ({ date: +x[0], area: +x[1], floor: x[2], amt: +x[3], um: x[1] > 0 ? x[3] / x[1] : null, up: x[1] > 0 ? x[3] / x[1] * PY : null, nh: x[4] === 1, direct: !!(x[5] & 1), share: !!(x[5] & 2) }))
      .sort((a, b2) => b2.date - a.date || b2.amt - a.amt);
  }

  /** 달별 시세(전용 3.3㎡당, 3개월 이동 가운데값) — s = [시작 칸, ㎡당…], 칸 0 = hm(YYYYMM) → {months, a} */
  function series(b, hm) {
    const s = b && b.u && b.u.s; if (!Array.isArray(s) || s.length < 2 || !/^\d{6}$/.test(String(hm || ''))) return null;
    const add = (ym, n) => { let y = +String(ym).slice(0, 4), m = +String(ym).slice(4, 6) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return String(y) + String(m + 1).padStart(2, '0'); };
    const months = [], a = [];
    for (let i = 1; i < s.length; i++) { months.push(add(hm, s[0] + i - 1)); a.push(s[i] > 0 ? Math.round(s[i] * PY) : 0); }
    return { months, a };
  }

  /** 찾기: 건물 이름 일부 또는 '동 지번'·'지번' → 맞는 건물(거래 많은 순) */
  const PLACE = /^([가-힣]+(시|도|군|구)\s*)*[가-힣0-9]+(동|읍|면|리|가|구|시|군)$/;   // '논현동'만 적으면 이름에 '논현동'이 든 건물이 아니라 동 요약으로
  function find(list, q) {
    const s = String(q || '').replace(/\s+/g, ' ').trim(); if (!s) return [];
    const jm = s.match(/(?:([가-힣0-9]+[동가리로])\s*)?(산\s*)?(\d{1,5}(?:-\d{1,5})?)(?:\s*번지)?/);
    const nm = s.split(' ').filter(w => !/^(구분상가|상가|건물|시세|매매|사무실|얼마|가격)$/.test(w)).join('').replace(/(구분상가|상가)(시세|매매|가격)?$/, '');   // 낱말 단위로만 빼요(이름 속 '오피스텔' 등은 그대로)
    return (list || []).filter(b => {
      if (jm && jm[3] && String(b.jibun) === jm[3] && (!jm[1] || b.dong.indexOf(jm[1]) === 0 || jm[1].indexOf(b.dong) === 0)) return true;
      return nm.length >= 2 && !PLACE.test(nm) && b.name && b.name.replace(/\s+/g, '').indexOf(nm) >= 0;
    }).sort((a, b) => b.n - a.n);
  }

  const API = { PY, lastDay, xyIndex, mergeTx, mergeDoc, buildings, stat, rows, series, linker, srcOf, find, title, dot, med };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_CBLD = API;
})(typeof window !== 'undefined' ? window : globalThis);
