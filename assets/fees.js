/* 바뀌는 공공 수수료 — 화면·비서·안내 글이 모두 이 파일의 값만 씀(글 속에 금액을 따로 적지 않음 — 시험 tools/registry-fee-test.js 가 막음).
   등기사항증명서 등 수수료규칙(대법원규칙 제3301호, 2026.11.23 공포·시행 — 법원공보 제1749호 1633쪽). 금액이 바뀌면 여기만 고침.
   window.JDJ_FEES · node require */
(function (root) {
  'use strict';
  const REG = { view: 1100, issue: 1400, kiosk: 1400, office: 1600, from: '2026-11-23', checked: '2027-01-02',
    law: '등기사항증명서 등 수수료규칙(대법원규칙 제3301호, 2026.11.23 시행)', url: 'https://www.scourt.go.kr/upload/gongbo/Scourt08840/20261201.pdf' };   // view 인터넷 열람 · issue 인터넷 발급 · kiosk 무인발급기 발급 · office 등기소 창구 발급·열람(20장까지)
  const won = v => `${Number(v).toLocaleString('ko-KR')}원`, ko = d => `${+d.slice(0, 4)}년 ${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
  const API = { REG, won, since: `${ko(REG.from)}부터`, view: won(REG.view), issue: won(REG.issue), office: won(REG.office) };
  /* 화면에 바로 적는 곳: <span data-fee="view"></span> */
  function fill(d) { d.querySelectorAll('[data-fee]').forEach(e => { const v = API[e.getAttribute('data-fee')]; if (v) e.textContent = v; }); }
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else { root.JDJ_FEES = API; const d = root.document; if (d) { if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', () => fill(d)); else fill(d); } }
})(typeof window !== 'undefined' ? window : globalThis);
