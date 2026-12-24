/* 단독·다가구 수익률 어림(대표 12/24 22:05 '다가구 수익률을 집예보 자료로') — 내 비서 도구 region_lease(kind house)와 화면이 같은 함수
   자료(공개, 국토교통부 단독/다가구 매매·전월세 실거래가 원자료 — 엔진 scripts/volume_feed.py):
     house/{시군구}.json  e[동].s2(최근 2년 매매: [날짜, 유형, 연면적㎡, 대지㎡, 준공, 금액 만 원]) · sold(그 이전 최근 5건) · w2(최근 2년 월세 계약 {n, ppm ㎡당 월세, dep 보증금, area 계약면적, mon 월세}) · wold
                          (엔진 새 칸이 아직 없으면: rt(시·군·구 최근 매매 30건)에서 그 동만)
     rent/d/{시군구}.json  동 × 계약면적대 3개월 월세 보증금·월세 중간값(WD·WR)·계약면적 중앙 — 동 월세 통계(w2)가 없을 때
   계산: 연 월세 어림 = ㎡당 월세 × 12 × 연면적 × 임대 가능 비율 · 보증금 어림 = ㎡당 보증금 × 연면적 × 임대 가능 비율
         수익률 = 연 월세 어림 ÷ (매매가 − 보증금 어림) — 개별 건물의 실제 월세가 아님(공개 자료는 지번이 가려져 매매와 월세를 같은 건물로 잇지 못함)
   원칙(대표 12/24): 건수 제한으로 숨기지 않음 — 최근 2년 거래가 없으면 '없었다'고 밝히고 이전 거래를 날짜와 함께 참고로. 숫자는 파일 값에서 곱하기·나누기만 */
(function (root) {
  'use strict';
  const RATIO0 = 0.8;   // 임대 가능 비율 기본 가정(주인 세대·계단·공용 부분 제외) — 답에 늘 밝힘
  const med = a => { const v = a.filter(x => isFinite(x)).sort((x, y) => x - y); if (!v.length) return null; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
  const ymdKo = d => { const s = String(d || ''); return s.length >= 8 ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}` : s.length >= 6 ? `${s.slice(0, 4)}.${s.slice(4, 6)}` : s; };
  const ymAdd = (ym, k) => { let y = +String(ym).slice(0, 4), m = +String(ym).slice(4, 6) + k; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + String(m).padStart(2, '0'); };

  /** 동 월세 통계 → {n, ppm, depm, at, src, scope} · 없으면 null */
  function rentOf(H, RD, dong) {
    const e = H && H.e && dong ? H.e[dong] : null;
    if (e && e.w2 && e.w2.n > 0 && e.w2.area > 0) return { n: e.w2.n, ppm: e.w2.ppm, depm: e.w2.dep / e.w2.area, mon: e.w2.mon, dep: e.w2.dep, area: e.w2.area, src: 'w2', scope: dong, from: H.w2from || '' };
    if (H && H.w2 && H.w2.n > 0 && H.w2.area > 0 && !(e && e.w2) && !dong) return { n: H.w2.n, ppm: H.w2.ppm, depm: H.w2.dep / H.w2.area, mon: H.w2.mon, dep: H.w2.dep, area: H.w2.area, src: 'w2', scope: '', from: H.w2from || '' };
    /* 엔진 새 칸이 없으면 rent/d 동 × 면적대 3개월 중간값을 월세 계약 수로 가중 */
    if (RD && Array.isArray(RD.units)) {
      const rows = RD.units.filter(u => (!dong || u[0] === dong) && u[3] > 0 && +u[7] > 0).map(u => {
        const last = a => { if (!Array.isArray(a) || a.length < 2) return null; for (let k = a.length - 1; k >= 1; k--) if (a[k] > 0) return { v: a[k], at: ymAdd(RD.m0, a[0] + k - 1) }; return null; };
        return { nw: u[3], area: +u[7], wd: last(u[5]), wr: last(u[6]) };
      }).filter(r => r.wr && r.wd);
      if (rows.length) {
        const W = rows.reduce((s, r) => s + r.nw, 0);
        const ppm = rows.reduce((s, r) => s + r.wr.v / r.area * r.nw, 0) / W, depm = rows.reduce((s, r) => s + r.wd.v / r.area * r.nw, 0) / W;
        const at = rows.map(r => r.wr.at).sort().pop();
        return { n: W, ppm: Math.round(ppm * 1000) / 1000, depm, src: 'rentd', scope: dong || '', at, n3y: true };
      }
    }
    return null;
  }
  /** 동 매매 → {recent:[…], old:[…], src} — 줄 [날짜, 유형, 연면적, 대지, 준공, 금액] */
  function salesOf(H, dong) {
    const e = H && H.e && dong ? H.e[dong] : null;
    if (e && Array.isArray(e.s2)) return { recent: e.s2, old: e.sold || [], src: 's2' };
    const rt = (H && Array.isArray(H.rt) ? H.rt : []).filter(r => !dong || r[1] === dong).map(r => [r[0], r[2], r[4], r[5], r[6], r[7]]);
    return { recent: rt, old: [], src: 'rt' };
  }
  /**
   * houseYield({ H: house/{시군구}.json, RD: rent/d/{시군구}.json, dong, ratio, kind: '다가구'|'단독'|'' }) →
   *   { ok, where, rent, rows:[{date, type, floor, land, built, price, rentY, dep, yld}], yld (가운데값), n, recentNone, old:[…], assume:[…], notes:[…] }
   */
  function houseYield(o) {
    const H = o.H, dong = o.dong || '', ratio = +o.ratio > 0 && +o.ratio <= 1 ? +o.ratio : RATIO0, kind = o.kind || '다가구';
    if (!H) return { ok: false, why: 'nodata' };
    const where = `${H.nm || ''}${dong ? ' ' + dong : ''}`.trim();
    let R = rentOf(H, o.RD, dong), rentScope = dong;
    const notes = [];
    if (!R && dong) { R = rentOf(H, o.RD, ''); rentScope = ''; if (R) notes.push(`${dong}에는 최근 월세 계약 통계가 없어 ${H.nm} 전체 월세 통계로 어림했어요`); }
    const e0 = H.e && dong ? H.e[dong] : null, wold = e0 && e0.w2 && e0.w2.n === 0 && Array.isArray(e0.wold) ? e0.wold.map(w => ({ date: ymdKo(w[0]), area: w[1], dep: w[2], mon: w[3] })) : [];
    if (wold.length) notes.push(`${dong}에는 최근 2년 동안 단독·다가구 월세 계약이 없었어요 — 이전 월세 계약: ${wold.slice(0, 3).map(w => `${w.date} 계약면적 ${w.area}㎡ 보증금 ${w.dep.toLocaleString('ko-KR')}만 원·월 ${w.mon.toLocaleString('ko-KR')}만 원`).join(' / ')}`);
    const S = salesOf(H, dong), want = r => !kind || r[1] === kind || (kind === '단독·다가구');
    const rec = S.recent.filter(want), old = (S.old || []).filter(want);
    const calc = r => { const F = +r[2], P = +r[5]; if (!R || !(F > 0) || !(P > 0)) return null;
      const rentY = Math.round(R.ppm * 12 * F * ratio), dep = Math.round(R.depm * F * ratio), base = P - dep;
      return { date: ymdKo(r[0]), type: r[1], floor: F, land: +r[3] || null, built: r[4] || '', price: P, rentY, dep, yld: base > 0 ? Math.round(rentY / base * 1000) / 10 : null }; };
    const rows = rec.map(calc).filter(Boolean), oldRows = old.map(calc).filter(Boolean);
    const ys = rows.map(r => r.yld).filter(v => v != null);
    const assume = [`임대 가능 비율 ${Math.round(ratio * 100)}% 가정(주인 세대·계단 등 공용 부분 제외 — 건물마다 다름)`,
      R ? `월세는 ${rentScope || H.nm} ${R.src === 'w2' ? `최근 2년 월세 계약 ${R.n}건 가운데값(㎡당 월 ${Math.round(R.ppm * 10) / 10}만 원)` : `단독·다가구 월세 계약면적대별 3개월 중간값(최근 3년 월세 ${R.n}건 가중, ㎡당 월 ${Math.round(R.ppm * 10) / 10}만 원)`}` : ''].filter(Boolean);
    notes.push('개별 건물의 실제 월세가 아니에요 — 공개 자료는 지번이 가려져 같은 건물의 매매와 월세를 이을 수 없어, 동 월세 통계를 연면적에 곱한 어림이에요');
    if (S.src === 'rt') notes.push(`${dong || H.nm} 매매는 공개 자료의 최근 거래 목록(시·군·구 30건)에서 찾은 것만이에요`);
    const recentNone = !rec.length;
    if (recentNone && S.src === 's2') notes.unshift(`${where}에는 최근 2년 동안 ${kind || '단독·다가구'} 매매 거래가 없었어요${oldRows.length ? ' — 그 이전 거래를 날짜와 함께 참고로 보여 드려요' : ''}`);
    else if (recentNone) notes.unshift(`공개 자료의 ${H.nm} 최근 매매 30건 안에는 ${where} ${kind || '단독·다가구'} 거래가 없어요(이 목록 밖의 거래는 아직 확인하지 못했어요)`);   // 최근 30건만 있는 옛 파일 — '없었다'고 단정하지 않음
    return { ok: !!(rows.length || oldRows.length || R), where, rent: R, rows, old: oldRows, wold, yld: ys.length ? Math.round(med(ys) * 10) / 10 : null, n: rows.length, recentNone, ratio, assume, notes, src: S.src };
  }
  const API = { houseYield, rentOf, salesOf, RATIO0 };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_HYIELD = API;
})(typeof window !== 'undefined' ? window : globalThis);
