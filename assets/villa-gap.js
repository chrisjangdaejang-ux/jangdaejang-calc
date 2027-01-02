/* 빌라 갭투자 후보 — 같은 건물·같은 평형의 매매와 전세가 모두 확인된 사례 찾기 (AI 도구 villa_gap, assets/assistant-tools.js).
   자료: data/villa/{구}.json 의 건물 카드 b[] (엔진이 국토교통부 연립·다세대 매매·전월세 실거래로 만든 것, 금액 만원)
     b.jr[] 평형별 전세가율 {at 가장 최근 전세 계약 달, a 전용㎡, nj 전세 계약 수, jw 12 = 최근 3개월 전세가 없어 최근 1년 전세로 계산, b 'b' 같은 건물 | 'd' 같은 동 비슷한 빌라,
            r 전세가율, j 전세 시세(중간값), s 매매 시세(중간값), ns 매매 수, sp [첫·끝 매매 연월], lo 표본 적음, bd 평형 이름} 또는 {x 'nj'(전세 없음)|'ns'(매매 없음), bd}
     b.tr[] 최근 3년 매매 [계약일, 금액, 전용, 대지권, 층] · b.jl[] 최근 3년 전세 [계약일, 전용, 층, 보증금, 0 신규|1 갱신|2 미기재]
   같은 건물(b 'b')만 쓰고 같은 동 비슷한 빌라('d')는 뺀다. 숫자만 옮기며 가중치·임계값 없음(전세가율 0.8 이상 경고선만 공식 기준 안내용).
   브라우저 window.JDJ_VGAP · node require */
(function (root) {
  'use strict';
  const nameOf = b => {
    const n = String(b.n || '').replace(/\([\d\-]+\)$/, '').trim();
    return n && !/^\(?[\d\-]+\)?$/.test(n) ? n : `${b.d} ${b.j}`.trim();   // 이름 없는 건물은 '동 + 지번'(villa-core nameOf 와 같게)
  };
  const ym6 = v => String(v == null ? '' : v).slice(0, 6);
  const ymd8 = v => String(v == null ? '' : v).slice(0, 8);
  const dongQ = s => String(s || '').replace(/\s/g, '');
  const dongOk = (d, q) => !q || d === q || d === q + '동' || d.replace(/\d+(동|가)$/, '$1') === q;
  /** 같은 평형의 가장 최근 신규(갱신 제외) 전세 계약 — 전용 ±1㎡ */
  function lastJeonse(b, a) {
    let best = null;
    (b.jl || []).forEach(c => { if (!Array.isArray(c) || +c[4] !== 0 || Math.abs(+c[1] - a) > 1 || !(+c[3] > 0)) return; if (!best || ymd8(c[0]) > ymd8(best[0])) best = c; });
    return best ? { dt: ymd8(best[0]), a: +best[1], fl: best[2], dep: +best[3] } : null;
  }
  /** 같은 평형의 가장 최근 매매 — 전용 ±1㎡ */
  function lastSale(b, a) {
    let best = null;
    (b.tr || []).forEach(t => { if (!Array.isArray(t) || Math.abs(+t[2] - a) > 1 || !(+t[1] > 0)) return; if (!best || ymd8(t[0]) > ymd8(best[0])) best = t; });
    return best ? { dt: ymd8(best[0]), a: +best[2], fl: best[4], amt: +best[1] } : null;
  }
  /** docs: [{ code, name(구), doc }] · o: { dong, budget(만원, 갭 상한 — 갭 0 이하는 뺌), area(전용㎡ ±8), limit } → { n, items, to } */
  function find(docs, o) {
    o = o || {};
    const TLd = (root.JDJ_TLIST || (typeof require === 'function' ? (() => { try { return require('./trade-list.js'); } catch (e) { return null; } })() : null)), budget = +o.budget > 0 ? +o.budget : 0, area = +o.area > 0 ? +o.area : 0, limit = Math.max(1, Math.min(10, +o.limit || 5));
    const all = [];
    (docs || []).forEach(x => ((x.doc || {}).b || []).forEach(b => {
      if (o.dong && !(TLd ? TLd.dongIs(b.d, o.dong) : dongOk(String(b.d || ''), dongQ(o.dong)))) return;
      (b.jr || []).forEach(j => {
        if (!j || j.x || j.b !== 'b' || !(+j.s > 0) || !(+j.j > 0) || !(+j.a > 0)) return;   // 같은 건물 매매·전세 모두 있는 평형만
        if (area && Math.abs(+j.a - area) > 8) return;
        const gap = Math.round(+j.s - +j.j);
        all.push({ code: x.code || '', n0: b.n || '', g: x.name || '', d: b.d, j: b.j || '', name: nameOf(b), y: +b.y || 0, t: b.t || '', bd: j.bd || '', a: +j.a,
          s: Math.round(+j.s), ns: +j.ns || 0, sp: Array.isArray(j.sp) ? j.sp.map(ym6) : [], jeon: Math.round(+j.j), nj: +j.nj || 0, jw: j.jw === 12 ? 12 : 3, r: +j.r || 0, gap, at: ym6(j.at), lo: j.lo ? 1 : 0,
          lastJ: lastJeonse(b, +j.a), lastS: (ls => ls && (ls.amt > +j.s * 2 || ls.amt < +j.s / 2) ? null : ls)(lastSale(b, +j.a)) });   // 최근 매매가 중간값의 2배 넘게·절반 밑으로 다르면(건물 통째 거래·입력 오류 의심) 사례로 보여 주지 않음(Claude 검증 12/14: 27㎡ 11.4억)
      });
    }));
    const inv = all.filter(i => i.gap <= 0).length, pos = all.filter(i => i.gap > 0), hit = budget ? pos.filter(i => i.gap <= budget) : pos;   // 갭 0 이하(전세 중간값이 매매 중간값 이상)는 갭투자 후보가 아니라 따로 세기만
    hit.sort(budget ? (x, y) => x.gap - y.gap || (y.ns + y.nj) - (x.ns + x.nj) : (x, y) => (y.ns + y.nj) - (x.ns + x.nj) || x.gap - y.gap);
    const to = all.map(i => i.at).sort().pop() || '';
    return { n: hit.length, total: pos.length, inv, items: hit.slice(0, limit), to };
  }
  const API = { find, nameOf, lastJeonse, lastSale };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_VGAP = API;
})(typeof window !== 'undefined' ? window : globalThis);
