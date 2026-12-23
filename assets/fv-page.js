/* 미래가치 전용 화면 가림(1차 출시 — 대표 2026-12-20 08:02 '1차 출시는 미래가치 노출 없음, 2차 출시 때').
   쓰는 화면: value/ · track/ · track/detail/ · guide/method/ (화면 코드는 그대로 두고, 미래가치가 꺼져 있으면 본문 대신 안내만 보여요)
   켜기 값: assets/config.js FUTURE_ENABLED(=== true) · 이 기기 미리 보기 ?preview=fv · localStorage jdj_fv_preview=1 — config.js JDJ_FV_ON 과 같은 규칙
   (config.js 를 싣지 않는 화면도 같은 값이 되도록 여기서 직접 셈). <head> 안에서 동기로 실어 본문이 잠깐이라도 보이지 않게 해요.
   <script src="…/assets/fv-page.js?v=2" data-base="../"></script> — data-base = 사이트 첫 화면까지 상대 경로. 시험: node tools/fv-gate-test.js ⑥ */
(function () {
  'use strict';
  var D = typeof document === 'object' ? document : null; if (!D) return;
  var cur = D.currentScript, base = (cur && cur.getAttribute('data-base')) || '../';
  function on() {
    try {
      if (typeof window.JDJ_FV_ON === 'function') return !!window.JDJ_FV_ON();
      var S = window.JDJ_SITE || {};
      return S.FUTURE_ENABLED === true || /[?&]preview=fv(&|$)/.test(location.search) || localStorage.getItem('jdj_fv_preview') === '1';
    } catch (e) { return false; }
  }
  if (on()) return;
  window.JDJ_FV_PAGE_OFF = true;
  D.documentElement.classList.add('fv-off');
  var st = D.createElement('style'); st.id = 'jdjFvPageCss';
  st.textContent = 'html.fv-off main>*:not(.fvp){display:none!important}'
    + '.fvp{max-width:560px;margin:28px auto 40px;padding:26px 22px;background:#fff;border:1px solid var(--line,#E5E8EB);border-radius:20px;text-align:center}'
    + '.fvp .ic{width:52px;height:52px;margin:0 auto 12px;border-radius:16px;background:var(--blue-l,#E5F5EF);color:var(--brand-strong,#096F55);display:flex;align-items:center;justify-content:center}'
    + '.fvp .ic svg{width:28px;height:28px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}'
    + '.fvp h1{margin:0 0 8px;font-size:22px;letter-spacing:-.5px;line-height:1.4;word-break:keep-all}'
    + '.fvp p{margin:0 auto 18px;max-width:440px;color:var(--sub2,#4E5968);font-size:15.5px;line-height:1.65;word-break:keep-all}'
    + '.fvp .gl{display:grid;grid-template-columns:1fr 1fr;gap:8px;text-align:left}'
    + '.fvp .gl a{display:flex;flex-direction:column;justify-content:center;min-height:64px;padding:10px 14px;border:1px solid var(--line,#E5E8EB);border-radius:14px;color:var(--text,#191F28);text-decoration:none;background:var(--bg2,#F7F8FA)}'
    + '.fvp .gl a b{font-size:15.5px;line-height:1.35}.fvp .gl a small{font-size:13px;color:var(--sub2,#4E5968);line-height:1.4;margin-top:2px}'
    + '.fvp .gl a:focus-visible{outline:3px solid var(--blue,#087F60);outline-offset:2px}'
    + 'html.fv-off .jbk-bc{display:none!important}'   /* 돌아가기 줄의 화면 이름(예측 적중 기록 등)도 가림 */
    + '@media(max-width:340px){.fvp .gl{grid-template-columns:1fr}}';
  (D.head || D.documentElement).appendChild(st);
  /* 검색 제외는 각 화면 <head> 의 고정 noindex(data-fv-noindex) — 엔진 seo_pages 가 sitemap 에서도 뺌 */
  var GO = [
    ['mine/', '내 집 시세', '단지별 실거래 시세와 흐름'],
    ['map/', '지도', '지도에서 시세·실거래 보기'],
    ['stats/', '부동산 통계', '지역 거래량·시세 흐름'],
    ['jeonse/', '전세·월세', '전월세 시세와 전세 안전 점검']
  ];
  function put() {
    var m = D.querySelector('main'); if (!m || m.querySelector('.fvp')) return;
    var box = D.createElement('section'); box.className = 'fvp'; box.setAttribute('aria-labelledby', 'fvpT');
    box.innerHTML = '<div class="ic" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg></div>'
      + '<h1 id="fvpT">미래가치는 2차 출시 때 열려요</h1>'
      + '<p>단지별 미래가치는 과거 자료로 검증을 마친 뒤 2차 출시 때 보여 드려요. 지금은 실거래 시세·전월세·세금·대출·청약 정보를 무료로 바로 쓸 수 있어요.</p>'
      + '<div class="gl">' + GO.map(function (g) { return '<a href="' + base + g[0] + '" data-track="fv_soon_' + g[0].replace(/\W/g, '') + '"><b>' + g[1] + '</b><small>' + g[2] + '</small></a>'; }).join('') + '</div>';
    m.insertBefore(box, m.firstChild);
    var b = D.querySelector('header.top .badge'); if (b) b.textContent = '2차 출시 예정';
    D.title = '미래가치 2차 출시 예정 — 집예보';
    /* 공용 돌아가기 단추(assets/back.js)가 '← 미래가치로'처럼 미래가치 화면 이름을 달면 '← 이전으로' */
    var fixBack = function () { var bs = D.querySelectorAll ? D.querySelectorAll('.jbk-btn') : []; for (var i = 0; i < bs.length; i++) if (/미래가치|적중|점수/.test(bs[i].textContent)) bs[i].textContent = '← 이전으로'; };
    fixBack(); setTimeout(fixBack, 300); setTimeout(fixBack, 1200);
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', put); else put();
})();
