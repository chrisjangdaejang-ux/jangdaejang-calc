/* 집예보 하단 탭(휴대폰·PC 공통): 홈 · 지도 · 미래가치 · 내 집 · 전체 (5개를 넘기지 않음)
   UI/UX 1차 개편(대표 승인 2026-11-30, engine #49 계획서 4장): '고민 찾기' 칸을 빼고 '미래가치'(value/ 모음 화면)를 넣음.
   고민 찾기는 모든 화면 머리줄 오른쪽 '찾기' 버튼(돋보기)으로 옮김 — 누르면 첫 화면 찾기 칸(./#q, 길잡이가 켜지면 solve/)으로.
   <script src="assets/tabbar.js?v=8" defer></script> 만 넣으면 휴대폰은 화면 맨 아래, PC(1024px 이상)는 머리줄 로고 오른쪽에 붙는다(지금 화면 탭은 보라).
   본문이 탭에 가리지 않게 body 아래 여백을 탭 높이만큼 더한다. 지도 화면은 body.jm-full 로 여백 대신 지도 높이에서 뺀다. */
(function () {
  'use strict';
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  if (typeof document === 'undefined' || document.querySelector('.jtab')) return;
  var B = JB.SITE;
  function gon() { try { return !!(window.JDJ_SITE && window.JDJ_SITE.GUIDE_ENABLED === true) || localStorage.getItem('jdj_guide_preview') === '1'; } catch (e) { return false; } }
  var T = [
    ['', '홈', '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>', 'tab_home'],
    ['map/', '지도', '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>', 'tab_map'],
    ['value/', '미래가치', '<path d="M3.5 17.5 9 12l3.5 3.5L20 8"/><path d="M14.5 8H20v5.5"/>', 'tab_value'],
    ['mine/', '내 집', '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M12 17.5s-3-1.8-3-3.7a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 1.9-3 3.7-3 3.7z"/>', 'tab_mine'],
    ['all/', '전체', '<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>', 'tab_all']
  ];
  function start() {
    var p = location.pathname.replace(/index\.html$/, ''), cur = '';
    T.forEach(function (t) { if (t[0] && p.indexOf(B + t[0]) === 0) cur = t[0]; });
    var rel = p.slice(B.length);
    if (!cur && /^(factors|track|rank|temp|guide\/method|guide\/terms)\//.test(rel)) cur = 'value/';   // 미래가치 모음 화면에 든 화면
    if (!cur && /^ask\//.test(rel)) cur = 'all/';   // 단지 비교는 '전체' 안의 화면
    if (!cur && p !== B) cur = '-';
    var st = document.createElement('style');
    st.textContent = '.jtab{position:fixed;left:0;right:0;bottom:0;z-index:60;display:flex;justify-content:center;background:rgba(255,255,255,.97);border-top:1px solid #E5E8EB;padding:0 0 env(safe-area-inset-bottom);backdrop-filter:saturate(1.4) blur(8px)}' +
      '.jtab nav{display:flex;width:100%;max-width:560px}' +
      '.jtab a{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:58px;color:#4E5968;text-decoration:none;font-size:12.5px;font-weight:700;white-space:nowrap}.jtab a:focus-visible{outline:3px solid #4338CA;outline-offset:-3px;border-radius:10px}' +
      '.jtab a svg{width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
      '.jtab a.on{color:#4338CA}.jtab a.on svg{stroke-width:2.3}' +
      'body.jtab-pad{padding-bottom:calc(58px + env(safe-area-inset-bottom))}' +
      '.jdjpwa{bottom:calc(70px + env(safe-area-inset-bottom))!important}' +
      '@media print{.jtab{display:none}}' +
      /* 머리줄 '찾기'(통합 검색 입구): 누르는 칸 44px, 휴대폰은 돋보기만, PC는 글자 함께 */
      '.jtop-s>.brand{margin-right:auto}.jtop-s>.badge{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.jsrch{flex:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:44px;min-height:44px;margin:-4px -6px -4px 0;padding:0 10px;border-radius:12px;color:#333D4B;text-decoration:none;font-size:15px;font-weight:700}' +
      '.jsrch svg{width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round}.jsrch span{position:absolute;left:-9999px}.jsrch:hover{background:#F2F4F6}.jsrch:focus-visible{outline:3px solid #4338CA;outline-offset:-3px}' +
      '@media(max-width:400px){.jtop-s{gap:8px}.jtop-s .jdj-right{gap:4px}}@media(min-width:1024px){.jsrch{margin-right:0;padding:0 14px;background:#F2F4F6}.jsrch span{position:static}.jsrch svg{width:18px;height:18px}}@media print{.jsrch{display:none}}' +
      /* PC(1024px 이상): 아래 탭 대신 머리줄 안 로고 오른쪽에 가로 메뉴(docs/design_guide.md) */
      '@media(min-width:1024px){.jtab{top:0;bottom:auto;left:150px;right:auto;height:68px;padding:0;background:none;border:0;backdrop-filter:none;z-index:45}' +
      '.jtab nav{max-width:none;gap:2px;align-items:center}.jtab a{flex:none;flex-direction:row;gap:6px;min-height:44px;padding:0 12px;border-radius:10px;font-size:15px}' +
      '.jtab a svg{width:18px;height:18px}.jtab a:hover{background:#F2F4F6}.jtab a.on{background:#EEEDFB}' +
      'body.jtab-pad{padding-bottom:0}.jdjpwa{bottom:16px!important}}' +
      '@media(min-width:1024px) and (max-width:1279px){.jtab a svg{display:none}.jtab a{padding:0 10px}}@media print{.jtab{display:none}body.jtab-pad{padding-bottom:0}}';
    document.head.appendChild(st);
    var w = document.createElement('div'); w.className = 'jtab';
    w.innerHTML = '<nav aria-label="주요 화면">' + T.map(function (t) {
      var on = t[0] === cur;
      return '<a href="' + B + t[0] + '" data-track="' + t[3] + '"' + (on ? ' class="on" aria-current="page"' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true">' + t[2] + '</svg>' + t[1] + '</a>';
    }).join('') + '</nav>';
    document.body.appendChild(w);
    /* 첫 화면은 맨 위 찾기 칸이 이미 있고, 지도는 머리줄이 꽉 차 있어 넣지 않음 */
    var hd = document.querySelector('header.top');
    if (hd && p !== B && !document.body.classList.contains('jm-full') && !hd.querySelector('.jsrch')) {
      var a = document.createElement('a');
      a.className = 'jsrch'; a.href = gon() ? B + 'solve/' : B + '#q'; a.setAttribute('data-track', 'top_search'); a.setAttribute('aria-label', '단지·고민 찾기');
      a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg><span>찾기</span>';
      hd.classList.add('jtop-s'); hd.appendChild(a);
    }
    if (!document.body.classList.contains('jm-full')) document.body.classList.add('jtab-pad');
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
/* 'NEW'·'새로' 배지 14일 자동 만료(docs/design_guide.md 16): <span class="newb" data-new="2026-11-19">새로</span>
   출시일 + 14일이 지나면 배지를 숨긴다(날짜 없는 배지는 그대로). 나중에 그려지는 배지는 window.JDJ_NEW.fresh('2026-11-19') 로 그릴지 정한다. */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var DAYS = 14;
  function fresh(d) { var t = Date.parse(String(d || '') + 'T00:00:00+09:00'); return !isNaN(t) && Date.now() < t + DAYS * 864e5; }
  function sweep() { Array.prototype.forEach.call(document.querySelectorAll('[data-new]'), function (el) { if (!fresh(el.getAttribute('data-new'))) el.hidden = true, el.style.display = 'none'; }); }
  window.JDJ_NEW = { fresh: fresh, sweep: sweep, DAYS: DAYS };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sweep); else sweep();
})();
