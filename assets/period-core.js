/* 집예보 '신고 끝난 달(완결월)' 공용 규칙 — engine #381(ChatGPT 12/19: 지도 2,404(잠정 포함) ≠ 통계 2,511(완결) 불일치 → 같은 정의로 통일).
   국토교통부 실거래는 계약 뒤 30일 안에 신고해요. 그래서 자료의 끝 달(to)은 신고가 아직 들어오는 중이라 건수·중간값이 적게 나와요.
   → 비교·통계는 '끝 달의 전달'(closedMonth)까지만 쓰고, 끝 달은 '신고 중(잠정)'으로 따로 표시해요.
   쓰는 곳(같은 함수): 지도 지역 거래량(assets/region-core.js) · 통계·비서 거래량(assets/volume-core.js) · 원룸·투룸(assets/oneroom-core.js · oneroom/)
   시험: tools/period-core-test.js
   window.JDJ_PERIOD = { LAG, ymAdd, closedMonth, lastN, isPending, …날짜 표시: okYmd, monthEnd, dayAdd, ymdOf, dayKo, mdKo, coverEnd, priceWin, priceLabel, recentNote, volLabel } */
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

  /* ───────── 실제 날짜로 기간 표시(대표 2026-12-20 08:02 재지시: '통계가 있는 날짜로 표기 — 12월 초 정도 아닌가?') ─────────
     달 이름만('2025년 11월~2026년 10월') 쓰지 않고, 통계가 실제로 덮는 계약 날짜와 자료를 받은 날짜를 함께 적어요.
     · 시세(중간값): 자료가 있는 마지막 계약일까지 최근 12개월(아직 신고가 들어오는 마지막 달 포함 — 중간값은 일부 달이어도 크게 흔들리지 않음)
       → priceWin · priceLabel('2025년 12월 1일 ~ 2026년 11월 30일 계약 · 12월 19일까지 신고된 거래 기준') · recentNote
     · 거래량 비교: 건수는 신고 중인 달이 적게 나와 비교를 틀리게 하므로 신고 끝난 달(closedMonth)까지 12개월 — 달 단위지만 날짜로 표시
       → volLabel('2025년 11월 1일 ~ 2026년 10월 31일 계약 비교 · 12월 19일까지 신고분 · 11월 이후 계약은 신고 기한(계약 뒤 30일)이 남아 비교에서 뺐어요')
       ('1/1~12/○ 같은 날짜 자른 비교'는 쓰지 않아요: 공개 자료에 신고일이 없어 작년 같은 기간도 같은 날까지 신고된 건만 셀 수가 없음 → 작년 쪽만 많아 보이는 치우침) */
  const pad = n => String(n).padStart(2, '0');
  /** 'YYYYMMDD'(숫자도 됨)가 맞는 날짜인지 */
  function okYmd(d) { const s = String(d); if (!/^\d{8}$/.test(s)) return false; const t = new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8))); return t.getUTCMonth() + 1 === +s.slice(4, 6) && t.getUTCDate() === +s.slice(6, 8); }
  /** 그 달 마지막 날 'YYYYMMDD' */
  function monthEnd(ym) { const s = String(ym); if (!/^\d{6}$/.test(s)) return ''; const t = new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6), 0)); return s + pad(t.getUTCDate()); }
  /** 날짜 + n일 */
  function dayAdd(d, n) { const s = String(d), t = new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8) + n)); return String(t.getUTCFullYear()) + pad(t.getUTCMonth() + 1) + pad(t.getUTCDate()); }
  /** 자료 표시 글('2026-12-19' · '2026.12.19' · '2026-12-19/202611' · '2026-12-20T07:08+09:00') → 'YYYYMMDD' | '' */
  function ymdOf(v) { const m = /(\d{4})[-.](\d{1,2})[-.](\d{1,2})/.exec(String(v == null ? '' : v)); if (!m) return /^\d{8}$/.test(String(v)) && okYmd(v) ? String(v) : ''; const d = m[1] + pad(+m[2]) + pad(+m[3]); return okYmd(d) ? d : ''; }
  /** '2026년 11월 30일' */
  function dayKo(d) { const s = String(d); return okYmd(s) ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월 ${+s.slice(6, 8)}일` : ''; }
  /** '12월 19일'(해가 다르면 '2026년 12월 19일') — ref 와 같은 해면 연도 뺌 */
  function mdKo(d, ref) { const s = String(d); if (!okYmd(s)) return ''; return ref && String(ref).slice(0, 4) === s.slice(0, 4) ? `${+s.slice(4, 6)}월 ${+s.slice(6, 8)}일` : dayKo(s); }
  /** 자료가 덮는 마지막 계약일 = min(자료 끝 달 마지막 날, 자료를 받은 날, 자료에 실제로 있는 마지막 계약일 last)
      last: 공개 전월세 파일 meta.last(엔진 rent_site.cur_end — 이번 달(신고 중) 계약까지 실은 날, YYYYMMDD). 없으면 예전처럼 앞의 둘 */
  function coverEnd(to, got, last) {
    let e = monthEnd(to); if (!e) return '';
    const l = last != null && okYmd(last) ? String(last) : ''; if (l && l < e && l.slice(0, 6) === String(to)) e = l;
    const g = ymdOf(got); return g && g < e ? g : e;
  }
  /** 마지막 계약일 end 까지 최근 n개월(날짜 단위) → { from, to } — 예: 20261130 → 20251201~20261130 */
  function priceWin(end, n) {
    const s = String(end); if (!okYmd(s)) return null; n = Math.max(1, n || 12);
    const y = +s.slice(0, 4), m = +s.slice(4, 6), d = +s.slice(6, 8), t = y * 12 + (m - 1) - n, py = Math.floor(t / 12), pm = t % 12 + 1;
    const last = new Date(Date.UTC(py, pm, 0)).getUTCDate(), back = String(py) + pad(pm) + pad(Math.min(d, last));
    return { from: dayAdd(back, 1), to: s };
  }
  /** 시세 기간 글: '2025년 12월 1일 ~ 2026년 11월 30일 계약 · 12월 19일까지 신고된 거래 기준' */
  function priceLabel(w, got) { if (!w) return ''; const g = ymdOf(got); return `${dayKo(w.from)} ~ ${dayKo(w.to)} 계약` + (g ? ` · ${mdKo(g, w.to)}까지 신고된 거래 기준` : ''); }
  /** 신고 기한(계약 뒤 30일)이 다 지나지 않은 마지막 달이 기간에 들어 있으면 한 줄 안내 — 아니면 '' */
  function recentNote(w, got) {
    if (!w) return ''; const g = ymdOf(got), ym = String(w.to).slice(0, 6);
    if (g && dayAdd(String(w.to), 30) <= g) return '';
    return `가장 최근 달(${+ym.slice(4, 6)}월) 계약은 신고 기한(계약 뒤 30일)이 남아 있어 앞으로 더 들어올 수 있어요.`;
  }
  /** 거래량 비교 글 — ok(비교 마지막 달, 신고 끝난 달)·n개월·자료 받은 날 → { now:{from,to}, yago:{from,to}, text, short, cut }
      text: '2025년 11월 1일 ~ 2026년 10월 31일 계약 비교 · 12월 19일까지 신고분 · 11월 이후 계약은 신고 기한(계약 뒤 30일)이 남아 비교에서 뺐어요' */
  function volLabel(ok, n, got) {
    ok = String(ok); if (!/^\d{6}$/.test(ok)) return null; n = Math.max(1, n || 12);
    const f = ymAdd(ok, -(n - 1)) + '01', t = monthEnd(ok), g = ymdOf(got), nx = ymAdd(ok, 1), nxEnd = monthEnd(nx);
    const why = g && dayAdd(nxEnd, 30) <= g ? '신고가 늦게 들어올 수 있어' : '신고 기한(계약 뒤 30일)이 남아';
    const cut = `${+nx.slice(4, 6)}월 이후 계약은 ${why} 비교에서 뺐어요`;
    const span = `${dayKo(f)} ~ ${dayKo(t)}`;
    return { now: { from: f, to: t }, yago: { from: ymAdd(ok, -(n - 1) - 12) + '01', to: monthEnd(ymAdd(ok, -12)) }, span, cut,
      text: `${span} 계약 비교` + (g ? ` · ${mdKo(g, t)}까지 신고분` : '') + ` · ${cut}` };
  }
  /** 화면 공통 날짜 모양(12/26 대표 '2026.11.2 → 2026.11.02'): YYYYMMDD → 'YYYY.MM.DD' (0 붙임) · YYYYMM → 'YYYY.MM' */
  function dot8(d) { const s = String(d || '').replace(/\D/g, ''); return s.length >= 8 ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}` : s.length >= 6 ? `${s.slice(0, 4)}.${s.slice(4, 6)}` : ''; }
  const API = { dot8, LAG, ymAdd, closedMonth, lastN, isPending, okYmd, monthEnd, dayAdd, ymdOf, dayKo, mdKo, coverEnd, priceWin, priceLabel, recentNote, volLabel };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_PERIOD = API;
})(typeof window !== 'undefined' ? window : globalThis);
