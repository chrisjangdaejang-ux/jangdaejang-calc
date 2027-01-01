/* 휴대폰 표 공통(제미나이 T-1 B04, calc #481 — 대표 12/20 '내 집 시세 전세 표 오른쪽 잘림'과 같은 계열)
   - 가로로 밀어 보는 표(감싼 상자가 overflow-x:auto)는 칸 안 숫자를 중간에서 끊지 않음: '50~85㎡'가 '50~8 / 5㎡'로 갈라지지 않게
     (휴대폰 공통 규칙 body{overflow-wrap:anywhere} 가 표 칸까지 끊던 것 — 밀어 보는 표 안에서만 되돌림)
   - 표가 화면보다 넓으면 위에 '옆으로 밀면 더 보여요 →' 작은 안내 + 오른쪽 끝을 흐리게 해서 잘린 게 아니라 더 있다는 걸 보여 줌. 끝까지 밀면 사라짐
   모든 화면: 하단 탭(assets/tabbar.js)이 이 파일을 불러와요. */
(function (root) {
  'use strict';
  var d = root.document; if (!d || root.JDJ_TFIT) return;
  var MOBILE = 599;
  function css() {
    if (d.getElementById('jtf-css')) return;
    var s = d.createElement('style'); s.id = 'jtf-css';
    var fadeR = 'linear-gradient(to right,#000 calc(100% - 34px),rgba(0,0,0,.28))', fadeL = 'linear-gradient(to right,rgba(0,0,0,.28),#000 34px)', fadeB = 'linear-gradient(to right,rgba(0,0,0,.28),#000 34px,#000 calc(100% - 34px),rgba(0,0,0,.28))';
    s.textContent = '@media(max-width:' + MOBILE + 'px){' +
      '.jtf td,.jtf th{overflow-wrap:normal;word-break:keep-all}' +
      '}@media(max-width:420px){.jtf td,.jtf th{padding-left:4px;padding-right:4px}}' +
      '.jtf.jtf-r{-webkit-mask-image:' + fadeR + ';mask-image:' + fadeR + '}' +
      '.jtf.jtf-l{-webkit-mask-image:' + fadeL + ';mask-image:' + fadeL + '}' +
      '.jtf.jtf-l.jtf-r{-webkit-mask-image:' + fadeB + ';mask-image:' + fadeB + '}' +
      '.jtf.jtf-h.jtf-r:not(.jtf-l)::before{content:"옆으로 밀면 더 보여요 →";display:block;position:sticky;left:0;padding:0 0 4px;font-size:12px;font-weight:600;line-height:1.4;color:#6B7684;white-space:nowrap}';
    (d.head || d.documentElement).appendChild(s);
  }
  function scroller(t) {
    for (var a = t.parentElement, k = 0; a && a !== d.body && k < 4; a = a.parentElement, k++) {
      var ox = root.getComputedStyle(a).overflowX; if (ox === 'auto' || ox === 'scroll') return a;
    }
    return null;
  }
  function edge(w) {
    var more = w.scrollWidth - w.clientWidth > 2, x = Math.abs(w.scrollLeft || 0);
    w.classList.toggle('jtf-r', more && x < w.scrollWidth - w.clientWidth - 2);
    w.classList.toggle('jtf-l', more && x > 2);
  }
  function scan() {
    var wide = (d.documentElement.clientWidth || root.innerWidth) > MOBILE;
    css();
    var ts = d.querySelectorAll(wide ? '#chat .hy-tw table' : 'table');   // PC·태블릿은 비서 답 표만(1/1: 칸이 7개인 거래 표가 안내 없이 끊겨 보이던 것)
    for (var i = 0; i < ts.length; i++) {
      var w = scroller(ts[i]); if (!w) continue;
      if (!w.classList.contains('jtf')) { w.classList.add('jtf'); if (root.getComputedStyle(w).display === 'block') w.classList.add('jtf-h'); w.addEventListener('scroll', (function (el) { return function () { edge(el); }; })(w), { passive: true }); }
      edge(w);
    }
  }
  var tm = 0;
  function later(ms) { clearTimeout(tm); tm = setTimeout(function () { try { scan(); } catch (e) {} }, ms); }
  function start() {
    later(0);
    root.addEventListener('resize', function () { later(150); });
    try { if (root.MutationObserver) new root.MutationObserver(function () { later(200); }).observe(d.body, { childList: true, subtree: true }); } catch (e) {}
  }
  root.JDJ_TFIT = { scan: scan, edge: edge };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : this);
