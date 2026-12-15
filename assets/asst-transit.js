/* 집예보 '대중교통(지하철+도보) 통근 시간 추정' — 새 유료 자료·새 호출 없이 이미 공개한 역 위치 자료(data/poi/sNN.json st = [[역 이름, 경도, 위도, 노선 이름]])만으로 만든 어림 계산(화면 없음).
   ※ 실제 길찾기(경로 탐색) 시간 자료는 집예보에 없어요. 그래서 '추정'이라고 밝히고, 이렇게 계산했어요:
     ① 노선 순서 — 같은 노선 역들을 위치 가까운 순으로 이어 붙임(최소 신장 트리: 곧은 노선은 한 줄, 갈라지는 노선은 가지 그대로). 2호선처럼 고리 노선은 끊긴 끝을 이어 줌.
        과천선·안산선·진접선 = 4호선, 일산선 = 3호선, 경부·경원·경인선 = 1호선, 수인선·분당선 = 수인분당선, 중앙선 = 경의중앙선 으로 묶음(같은 철길이 이름만 다른 것).
     ② 역 사이 타는 시간 = 정차·가감속 약 0.7분 + 직선거리 ÷ 노선별 평균 속도(일반 전철 분당 800m, 신분당선·공항철도·경강선 등 빠른 노선, GTX-A 는 열린 구간 확인 전이라 뺌). 급행·완행 구분은 하지 않음.
     ③ 환승 = 같은 이름 역에서 노선을 바꿀 때마다 5분(걷기+기다리기). 처음 타기 전 기다림 3분, 내려서 목적지까지 2분.
     ④ 집(단지)에서 역까지 = 직선 ×1.3(실제 길) ÷ 분당 67m (assets/station-near.js 와 같은 어림), 직선 1km 안 역만.
   버스·마을버스·GTX 급행·막히는 환승 통로·시간대별 배차 차이는 반영하지 않아요 — 오차를 ±20%(최소 ±3분)로 밝혀요.
   window.JDJ_TRANSIT = { build, find, from, commuteAt, walkMin, hav, LINE_ALIAS, METHOD } · node require 도 됨(시험 tools/asst-budget-search-test.js) */
(function (root) {
  'use strict';
  const WALK = 67, DETOUR = 1.3, WAIT = 3, XFER = 5, EXIT = 2, DWELL = 0.7, RANGE_KM = 1.0;
  const LINE_ALIAS = { '과천선': '4호선', '안산선': '4호선', '진접선': '4호선', '일산선': '3호선', '경부선': '1호선', '경원선': '1호선', '경인선': '1호선',
    '7호선(인천)': '7호선', '9호선(연장)': '9호선', '신분당선(연장)': '신분당선', '신분당선(연장2)': '신분당선', '수인선': '수인분당선', '분당선': '수인분당선', '중앙선': '경의중앙선' };
  const SPEED = { '신분당선': 1000, '공항철도1호선': 1000, '경강선': 900, '서해선': 900, '경춘선': 900, '경의중앙선': 850, '수인분당선': 850, '9호선': 850 };
  const LOOP = { '2호선': 1 };
  /* GTX-A(수도권 광역급행철도)는 자료에 아직 안 열린 구간(서울역~삼성 등)이 섞여 있어 길 계산에서 뺌 — 열린 구간만 따로 확인할 수 있을 때까지(빼면 오히려 느리게 나오는 쪽) */
  const SKIP = { '수도권 광역급행철도': 1 };
  const METHOD = '역 위치(서울시 역사마스터·전국도시철도역사정보 표준데이터)로 노선 순서를 잇고, 역 사이 거리÷평균 속도 + 환승 5분·기다림 3분으로 어림한 추정이에요(버스·급행·시간대 차이는 반영 안 함, 오차 ±20%·최소 ±3분)';
  const rad = x => x * Math.PI / 180;
  function hav(a, b) { const dLa = rad(b[1] - a[1]), dLo = rad(b[0] - a[0]); const h = Math.sin(dLa / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLo / 2) ** 2; return Math.round(2 * 6371000 * Math.asin(Math.sqrt(h))); }
  const walkMin = m => Math.max(1, Math.round(m * DETOUR / WALK));
  const normLine = l => { l = String(l || '').trim(); return LINE_ALIAS[l] || l; };
  const stName = n => String(n || '').replace(/역$/, '');

  /** poi 자료 여러 개(수도권은 s00·s03·s08 을 함께) → 연결망 { st:[{i,n,xy,lines}], lines:{노선:[역 번호…]}, edges:[[i,j,분,노선]] }. 같은 이름·700m 안 역은 한 역으로 합침 */
  function build(docs) {
    const st = [], byName = {};
    for (const P of docs || []) for (const s of (P && P.st) || []) {
      if (!s || !isFinite(s[1]) || !isFinite(s[2])) continue;
      const nm = stName(s[0]), xy = [s[1], s[2]], ls = String(s[3] || '').split('·').map(normLine).filter(l => l && !SKIP[l]);
      if (!ls.length) continue;
      let o = (byName[nm] || []).find(x => hav(x.xy, xy) < 700);
      if (!o) { o = { i: st.length, n: nm, xy, lines: [] }; st.push(o); (byName[nm] = byName[nm] || []).push(o); }
      for (const l of ls) if (o.lines.indexOf(l) < 0) o.lines.push(l);
    }
    const lines = {};
    st.forEach(s => s.lines.forEach(l => (lines[l] = lines[l] || []).push(s.i)));
    const edges = [];
    for (const [ln, ids] of Object.entries(lines)) {
      if (ids.length < 2) continue;
      /* 최소 신장 트리(Prim, 거리 가까운 순) */
      const inT = new Set([ids[0]]), best = new Map(); const adj = {};
      const upd = a => { for (const b of ids) if (!inT.has(b)) { const d = hav(st[a].xy, st[b].xy); if (!best.has(b) || d < best.get(b)[0]) best.set(b, [d, a]); } };
      upd(ids[0]);
      while (inT.size < ids.length) {
        let pb = -1, pd = Infinity, pa = -1; for (const [b, v] of best) if (v[0] < pd) { pd = v[0]; pb = b; pa = v[1]; }
        if (pb < 0) break; inT.add(pb); best.delete(pb); (adj[pa] = adj[pa] || []).push(pb); (adj[pb] = adj[pb] || []).push(pa); upd(pb);
        edges.push([pa, pb, pd, ln]);
      }
      /* 고리 노선(2호선): 끊긴 두 끝(잎)을 이어 줌 — 서로 트리 길로 10역 넘게 떨어지고 3.5km 안일 때 */
      if (LOOP[ln]) {
        const leaves = ids.filter(i => (adj[i] || []).length === 1);
        const hops = (a, b) => { const q = [[a, 0]], seen = new Set([a]); while (q.length) { const [x, h] = q.shift(); if (x === b) return h; for (const y of adj[x] || []) if (!seen.has(y)) { seen.add(y); q.push([y, h + 1]); } } return 99; };
        let bestP = null;
        for (let x = 0; x < leaves.length; x++) for (let y = x + 1; y < leaves.length; y++) { const d = hav(st[leaves[x]].xy, st[leaves[y]].xy); if (d < 3500 && hops(leaves[x], leaves[y]) > 10 && (!bestP || d < bestP[2])) bestP = [leaves[x], leaves[y], d]; }
        if (bestP) { edges.push([bestP[0], bestP[1], bestP[2], ln]); adj[bestP[0]].push(bestP[1]); adj[bestP[1]].push(bestP[0]); }
      }
    }
    return { st, lines, edges: edges.map(e => [e[0], e[1], DWELL + e[2] / (SPEED[e[3]] || 800), e[3]]), byName };
  }

  /** 이름('삼성'·'삼성역')으로 역 찾기 → [역…](같은 이름 여러 곳이면 모두) */
  function find(net, name) { const n = stName(String(name || '').replace(/\s/g, '')); return n ? (net.byName[n] || []).slice() : []; }

  /** 목적지 역들(ids)에서 모든 (역,노선)까지 걸리는 분 → { d: Map('역|노선' → 분), prev } */
  function from(net, targets) {
    if (!net._adj) {
      const A = {}; const add = (a, la, b, lb, w) => { (A[a + '|' + la] = A[a + '|' + la] || []).push([b + '|' + lb, w]); };
      for (const [a, b, w, ln] of net.edges) { add(a, ln, b, ln, w); add(b, ln, a, ln, w); }
      net.st.forEach(s => { for (const l1 of s.lines) for (const l2 of s.lines) if (l1 !== l2) add(s.i, l1, s.i, l2, XFER); });
      net._adj = A;
    }
    const d = new Map(), prev = new Map(), q = [];
    for (const id of targets) for (const l of net.st[id].lines) { d.set(id + '|' + l, EXIT); q.push([EXIT, id + '|' + l]); }
    while (q.length) {
      q.sort((a, b) => a[0] - b[0]); const [c, k] = q.shift(); if (c > d.get(k)) continue;
      for (const [k2, w] of net._adj[k] || []) { const c2 = c + w; if (!d.has(k2) || c2 < d.get(k2) - 1e-9) { d.set(k2, c2); prev.set(k2, k); q.push([c2, k2]); } }
    }
    return { d, prev, targets: new Set(targets) };
  }

  /** 단지 좌표 xy 에서 목적지까지: 가까운 역(직선 1km 안, 최대 4곳)에서 걸어가 타는 가장 빠른 길 → { min, lo, hi, walk, board, line, via:[노선…], xfers, text } | null(역 없음·연결 안 됨) */
  function commuteAt(net, F, xy, opt) {
    opt = opt || {}; if (!xy || !isFinite(xy[0]) || !isFinite(xy[1])) return null;
    const near = net.st.map(s => ({ s, m: hav(xy, s.xy) })).filter(x => x.m <= (opt.range || RANGE_KM * 1000)).sort((a, b) => a.m - b.m).slice(0, 4);
    let best = null;
    for (const { s, m } of near) for (const l of s.lines) {
      const k = s.i + '|' + l, dd = F.d.get(k); if (dd == null) continue;
      const w = walkMin(m), t = w + WAIT + dd;
      if (!best || t < best.t) best = { t, s, m, w, l, k };
    }
    if (!best) return null;
    const via = [best.l]; let k = best.k, x = 0; const names = [best.s.n];
    while (F.prev.has(k)) { const k2 = F.prev.get(k), [i1, l1] = k.split('|'), [i2, l2] = k2.split('|'); if (i1 === i2 && l1 !== l2) { x++; via.push(l2); names.push(net.st[+i1].n); } k = k2; }
    const min = Math.round(best.t), pad = Math.max(3, Math.round(best.t * 0.2));
    return { min, lo: Math.max(1, min - pad), hi: min + pad, walk: best.w, walkM: best.m, board: best.s.n + '역', line: best.l, via, xfers: x, xferAt: names.slice(1).map(n => n + '역'),
      text: `걸어서 약 ${best.w}분 → ${best.s.n}역 ${best.l}${x ? ` → ${names.slice(1).map((n, i) => `${n}역 환승(${via[i + 1]})`).join(' → ')}` : ''} → 목적지 역(환승 ${x}번)` };
  }

  const API = { build, find, from, commuteAt, walkMin, hav, normLine, LINE_ALIAS, METHOD, RANGE_KM };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_TRANSIT = API;
})(typeof window !== 'undefined' ? window : globalThis);
