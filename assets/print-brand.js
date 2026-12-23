/* 집예보 인쇄·PDF 저장(브라우저 인쇄 창) 모든 쪽 표시 — 대표 2026-12-20 10:12 '한 페이지 한 페이지마다 집예보 표시'.
   브라우저 인쇄로 PDF 를 만드는 화면(등기부 분석 요약 등)이 같이 써요. 내려받는 PDF(단지 리포트)는 assets/danji-report-pdf.js brand() 가 같은 규칙으로 그려요.
   - 머리글(로고·집예보·문서 이름)·바닥글(발행 일시(한국 시간)·출처·안내 한 줄)·옅은 워터마크: position:fixed 라 인쇄할 때 모든 쪽에 반복돼요(크롬·사파리·파이어폭스 공통).
   - 본문이 머리글·바닥글에 가리지 않게 표 머리·꼬리(thead·tfoot) 빈칸이 쪽마다 자리를 비워요.
   - 쪽 번호 'n / N': @page 바닥 오른쪽 칸(크롬·엣지·삼성 인터넷 131 이상). 아이폰 사파리처럼 이 기능이 없는 브라우저는 쪽 번호만 빠지고 나머지는 그대로예요.
   - 회사 이름은 넣지 않아요(서비스 이름 '집예보'만).
   window.JDJ_PRINTBRAND = { page, css, issued } · node require 됨(시험 tools/print-brand-test.js) */
(function (root) {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /** 한국 시각 'YYYY-MM-DD HH:mm' */
  function issued(now) { const t = new Date((now ? +now : Date.now()) + 9 * 3600000).toISOString(); return `${t.slice(0, 10)} ${t.slice(11, 16)}`; }
  const LOGO = '<svg width="18" height="18" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" rx="22" fill="#087F60"/><path d="M29 47 V78 H71 V47 Z" fill="#fff"/><path d="M20 51 L50 26 L80 51" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="76" cy="24" r="5" fill="#5EEAD4"/></svg>';
  function css() {
    return '@page{size:A4;margin:12mm 12mm 14mm;@bottom-right{content:counter(page) " / " counter(pages);font:700 8pt sans-serif;color:#191F28}}'
      + '.jpb-h{position:fixed;top:0;left:0;right:0;height:11mm;display:flex;align-items:center;gap:6px;border-bottom:1px solid var(--brand-line,#B8DDD0);font:700 13px sans-serif;color:#191F28;background:#fff}'
      + '.jpb-h small{margin-left:auto;font:400 10px sans-serif;color:#6B7684}'
      + '.jpb-f{position:fixed;bottom:0;left:0;right:0;height:10mm;border-top:1px solid #E5E8EB;font:400 9px/1.45 sans-serif;color:#4E5968;background:#fff;padding-top:2px}'
      + '.jpb-f i{display:block;font-style:normal;color:#6B7684}'
      + '.jpb-w{position:fixed;top:45%;left:0;right:0;text-align:center;transform:rotate(-32deg);font:900 110px sans-serif;color:var(--brand,#087F60);opacity:.05;pointer-events:none;z-index:0}'
      + 'table.jpb{width:100%;border-collapse:collapse}table.jpb>thead>tr>td,table.jpb>tfoot>tr>td,table.jpb>tbody>tr>td{padding:0;border:0}'
      + '.jpb-sh{height:14mm}.jpb-sf{height:12mm}'
      + '@media screen{.jpb-h,.jpb-f{position:static}.jpb-w,.jpb-sh,.jpb-sf{display:none}}'
      + '*{-webkit-print-color-adjust:exact;print-color-adjust:exact}';
  }
  /** 인쇄용 문서 한 장(HTML 문자열). o = { title, doc(머리글 오른쪽 문서 이름), source(출처), note(안내 한 줄), css(본문 CSS), now } */
  function page(body, o) {
    o = o || {}; const at = issued(o.now);
    return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>${esc(o.title || '집예보')}</title><style>${css()}${o.css || ''}body{font-family:sans-serif;margin:0;color:#191F28}main.jpb-b{position:relative;z-index:1}</style></head><body>`
      + `<div class="jpb-w" aria-hidden="true">집예보</div>`
      + `<header class="jpb-h">${LOGO}<span>집예보</span><small>${esc(o.doc || '')}</small></header>`
      + `<footer class="jpb-f">집예보 · 발행 ${esc(at)}(한국 시간)${o.source ? ' · 출처: ' + esc(o.source) : ''}<i>${esc(o.note || '공공 자료와 올린 문서를 정리한 참고 자료예요. 계약 전 원본으로 다시 확인하세요.')}</i></footer>`
      + `<table class="jpb"><thead><tr><td><div class="jpb-sh"></div></td></tr></thead><tfoot><tr><td><div class="jpb-sf"></div></td></tr></tfoot><tbody><tr><td><main class="jpb-b">${body}</main></td></tr></tbody></table>`
      + `</body></html>`;
  }
  const API = { page, css, issued };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_PRINTBRAND = API;
})(typeof window !== 'undefined' ? window : globalThis);
