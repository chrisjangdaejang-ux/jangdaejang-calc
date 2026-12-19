/* 집예보 '신고 끝난 달(완결월)' 공용 규칙 — engine #381(ChatGPT 12/19: 지도 2,404(잠정 포함) ≠ 통계 2,511(완결) 불일치 → 같은 정의로 통일).
   국토교통부 실거래는 계약 뒤 30일 안에 신고해요. 그래서 자료의 끝 달(to)은 신고가 아직 들어오는 중이라 건수·중간값이 적게 나와요.
   → 비교·통계는 '끝 달의 전달'(closedMonth)까지만 쓰고, 끝 달은 '신고 중(잠정)'으로 따로 표시해요.
   쓰는 곳(같은 함수): 지도 지역 거래량(assets/region-core.js) · 통계·비서 거래량(assets/volume-core.js) · 원룸·투룸(assets/oneroom-core.js · oneroom/)
   시험: tools/period-core-test.js
   window.JDJ_PERIOD = { LAG, ymAdd, closedMonth, lastN, isPending } */
(function (root) {
  'use strict';
  /** 끝 달에서 몇 달 뒤로 가야 신고가 끝난 달인지(계약 뒤 30일 안 신고 → 1달) */
  const LAG = 1;
  function ymAdd(ym, n) { const s = String(ym), t = +s.slice(0, 4) * 12 + (+s.slice(4, 6) - 1) + n; return String(Math.floor(t / 12)) + String(t % 12 + 1).padStart(2, '0'); }
  /** 자료 끝 달(to, 'YYYYMM') → 신고가 끝난 마지막 달 */
  function closedMonth(to) { return /^\d{6}$/.test(String(to)) ? ymAdd(to, -LAG) : ''; }
  /** 신고 끝난 최근 n개월 → { from, to(완결월), pending(빠진 신고 중 달) } */
  function lastN(to, n) { const c = closedMonth(to); if (!c) return null; n = Math.max(1, n || 12); return { from: ymAdd(c, -(n - 1)), to: c, pending: String(to) }; }
  /** 그 달이 아직 신고 중인 달인지(자료 끝 달 to 기준) */
  function isPending(ym, to) { const c = closedMonth(to); return !!c && String(ym) > c; }
  const API = { LAG, ymAdd, closedMonth, lastN, isPending };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_PERIOD = API;
})(typeof window !== 'undefined' ? window : globalThis);
