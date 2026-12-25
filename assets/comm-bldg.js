/* 구분상가(집합건물) 건물 단위 — 대표 12/26 05:02 '지번을 가지고 있는 구분상가는 당연히 정확한 정보를 볼 수 있게 해야 하고,
   이건 통건물이 아닌 구분상가 집합건물에 속하니 이점도 잘 알고 수정해.'
   자료: 공개 comm/{구}.json units(엔진 commercial.py — 국토교통부 상업업무용 매매 중 '집합'(구분상가·사무실), 국토교통부가 지번을 그대로 공개하는 거래만,
         해제 거래 뺌, 최근 3년 거래 t = [계약일, 전용㎡, 층, 금액(만원), 신고가 1|0, 직거래 1 | 지분 2], s = 달별 ㎡당 3개월 이동 가운데값(만원, [시작 칸, 값…] — 칸 0 = hm 달)).
   통건물·공장·토지는 국토교통부가 지번을 가려 여기 들어오지 않아요(동 요약 그대로) — 두 종류를 섞지 않아요.
   건물 위치: 엔진 bldxy(행안부 주소 좌표)가 units[].xy 를 채우면 그 값(약 100m, 소수 셋째 자리) — 그 전에는 같은 지번에 이미 공개된 오피스텔·아파트 건물 점(pmap/o·pmap/{구})만,
   그것도 소수 셋째 자리로 맞춰 씀. 위치가 없는 건물은 지도 점 없이 동 카드 '구분상가 건물별' 목록에만.
   계산(지도 동 말풍선·내 비서 comm_price 와 같은 규칙): 3.3㎡당 = 금액 ÷ 전용㎡ × 3.3058, 가운데값은 지분 거래 뺀 최근 3년 거래(직거래 포함), 3건 미만이면 값 없음.
   브라우저 window.JDJ_CBLD · node require(시험: node tools/comm-bldg-test.js) */
(function (root) {
  'use strict';
  const PY = 3.3058;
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

  /** 건물 한 곳 통계 — {n(최근 3년 전체), np(지분 뺀 일반 거래), um(전용 3.3㎡당 가운데, 3건부터), tmed(총액 가운데), last, first, lastAmt} */
  function stat(u) {
    const t = (u && u.t) || [], ok = t.filter(x => !(x[5] & 2) && x[1] > 0 && x[3] > 0);
    const dates = t.map(x => +x[0]).filter(Boolean).sort((a, b) => a - b), last = t.slice().sort((a, b) => b[0] - a[0] || b[3] - a[3])[0];
    return { n: t.length, np: ok.length, um: ok.length >= 3 ? med(ok.map(x => x[3] / x[1] * PY)) : null, tmed: ok.length >= 3 ? med(ok.map(x => x[3])) : null,
      last: dates.length ? dates[dates.length - 1] : 0, first: dates.length ? dates[0] : 0, lastAmt: last ? last[3] : null };
  }

  /** comm 문서 → 건물 목록 [{kind:'bld', cb:true, key, code, dong, jibun, name, lat, lng, xySrc, use, zone, by, n, st, u}] (위치 없는 건물도 포함 — lat null) */
  function buildings(doc, g, xy) {
    const out = [];
    for (const u of (doc && doc.units) || []) {
      if (!u || !u.d || !u.j) continue;
      const k = keyOf(u.d, u.j), own = Array.isArray(u.xy) && u.xy[0] && u.xy[1] ? { lng: r3(+u.xy[0]), lat: r3(+u.xy[1]), name: '', src: 'p' } : null, p = own || (xy && xy.get(k)) || null;
      const st = stat(u); if (!st.n) continue;
      out.push({ kind: 'bld', cb: true, zone: false, key: 'cb|' + g + '|' + k, code: g, dong: u.d, jibun: String(u.j), name: (p && p.name) || u.nm || '', lat: p ? p.lat : null, lng: p ? p.lng : null,
        xySrc: p ? p.src : '', use: u.u || '', zone_t: u.lu || '', by: u.by || null, n: st.n, st, u });
    }
    return out.sort((a, b) => b.n - a.n || (a.dong + a.jibun).localeCompare(b.dong + b.jibun, 'ko'));
  }
  const title = b => b.name ? `${b.name}` : `${b.dong} ${b.jibun}`;

  /** 동 카드 상가 목록에 지번 붙이기: '동|계약일|금액' → [[지번, 전용, 층]…] (bmap 면적은 소수 한 자리라 면적으로 잇지 않고 가장 가까운 면적·같은 층으로 고름) */
  function jibunMap(doc) {
    const m = new Map();
    for (const u of (doc && doc.units) || []) for (const x of u.t || []) { const k = [u.d, x[0], x[3]].join('|'); (m.get(k) || m.set(k, []).get(k)).push([u.j, +x[1], x[2]]); }
    return m;
  }
  /** 상가 지도 거래(d: {dong, date, amt, area, floor, k}) → 지번 | '' (구분상가만) */
  function jibunFor(m, d) {
    if (!m || !d || d.k !== 'c') return '';
    const c = m.get([d.dong, d.date, d.amt].join('|')); if (!c || !c.length) return '';
    const best = c.slice().sort((p, q) => (Math.abs(p[1] - d.area) + (p[2] === d.floor ? 0 : 0.5)) - (Math.abs(q[1] - d.area) + (q[2] === d.floor ? 0 : 0.5)))[0];
    return Math.abs(best[1] - d.area) <= 1 ? String(best[0]) : '';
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

  const API = { PY, xyIndex, buildings, stat, rows, series, jibunMap, jibunFor, find, title, dot, med };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_CBLD = API;
})(typeof window !== 'undefined' ? window : globalThis);
