/* 집예보 계산기 공통 '한 질문씩 입력' 틀 (선택형 — 직접 입력 화면은 그대로)
   사용법: 입력 칸 묶음에 data-wiz="화면키" (data-wiz-res="#결과" 선택),
           질문이 될 바로 아래 칸에 data-wiz-step="1" data-wiz-q="질문 문구"
           필수면 data-wiz-need="입력id[,입력id]" data-wiz-msg="빈칸일 때 안내".
   같은 번호를 여러 칸에 붙이면 한 질문에 함께 보여요. 번호 없는 칸은 질문하는 동안만 숨기고, 끝나면 그대로 다시 보여요.
   입력 칸이 여러 묶음(STEP 1·2 패널 등)에 나뉘어 있으면 바깥 묶음에 data-wiz-deep 을 붙여요 — 안쪽 어디에 있는 칸이든 질문이 돼요.
   계산은 화면의 원래 입력 칸 값만 써요(이 파일은 보이기·숨기기만 함 — 값·계산식을 바꾸지 않음). */
(function () {
  'use strict';
  var box = document.querySelector('[data-wiz]');
  if (!box || box.__wiz) return;
  box.__wiz = 1;
  var KEY = box.getAttribute('data-wiz') || 'calc';
  var DEEP = box.hasAttribute('data-wiz-deep');
  var parts = [].slice.call(box.querySelectorAll(DEEP ? '[data-wiz-step]' : ':scope > [data-wiz-step]'));
  var nums = parts.map(function (p) { return +p.getAttribute('data-wiz-step'); })
    .filter(function (n, i, a) { return n > 0 && a.indexOf(n) === i; }).sort(function (a, b) { return a - b; });
  var N = nums.length;
  if (!N) return;
  var idx = 0, on = false;

  var css = document.createElement('style');
  css.textContent = [
    '.wiz-start{display:flex;align-items:center;gap:10px;width:100%;margin:0 0 18px;padding:12px 14px;min-height:56px;border:1.5px solid var(--blue,#087F60);border-radius:14px;background:var(--blue-l,#E5F5EF);color:var(--brand-strong,#096F55);font:inherit;font-size:15.5px;font-weight:700;text-align:left;cursor:pointer;line-height:1.35}',
    '.wiz-start small{display:block;font-size:13px;font-weight:500;color:var(--sub2,#4E5968);margin-top:2px}',
    '.wiz-start .go{margin-left:auto;font-size:20px}',
    '.wiz-head,.wiz-nav,.wiz-err,.wiz-tip{display:none}',
    '[data-wiz]:not([data-wiz-deep]).wiz-on>*:not(.wiz-head):not(.wiz-nav):not(.wiz-err):not(.wiz-tip):not(.wiz-cur){display:none!important}',
    '[data-wiz].wiz-on{background:var(--gray,#F2F4F6);border-color:transparent}',
    '[data-wiz].wiz-on .wiz-head,[data-wiz].wiz-on .wiz-tip{display:block}',
    '[data-wiz].wiz-on .wiz-nav{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}',
    '[data-wiz].wiz-on .chips button,[data-wiz].wiz-on .quick button{background:#fff}',
    '[data-wiz].wiz-on .wiz-err:not(:empty){display:block;font-size:14px;font-weight:700;color:var(--neg,#C2410C);margin:4px 0 2px}',
    '.wiz-head .meta{display:flex;justify-content:space-between;font-size:14px;color:var(--sub2,#4E5968);margin-bottom:8px}',
    '.wiz-head .meta b{color:var(--blue,#087F60)}',
    '.wiz-head .bar{height:6px;border-radius:99px;background:#fff;overflow:hidden}',
    '.wiz-head .bar i{display:block;height:100%;background:var(--blue,#087F60);border-radius:99px;transition:width .2s}',
    '.wiz-head .q{font-size:22px;font-weight:700;letter-spacing:-.4px;line-height:1.35;margin:16px 0 12px;color:var(--text,#191F28);outline:0}',
    '.wiz-tip{font-size:13.5px;color:var(--sub2,#4E5968);line-height:1.55;margin:2px 0 0}',
    '.wiz-tip:empty{display:none!important}',
    '.wiz-nav button{min-height:56px;border-radius:16px;font:inherit;font-size:17px;font-weight:700;cursor:pointer;border:1.5px solid var(--line,#E5E8EB);background:#fff;color:var(--text,#191F28)}',
    '.wiz-nav .prev{flex:0 0 96px}',
    '.wiz-nav .next{flex:1;background:var(--blue,#087F60);border-color:var(--blue,#087F60);color:#fff}',
    '.wiz-nav .all{flex:1 0 100%;min-height:48px;font-size:15px;background:transparent;border:0;color:var(--blue,#087F60);text-decoration:underline;text-underline-offset:3px}',
    '[data-wiz].wiz-on .wiz-cur .inp input{font-size:22px}',
    '[data-wiz].wiz-on .wiz-hide{display:none!important}',
    '.wiz-start[hidden]{display:none!important}',
    '[data-wiz][data-wiz-deep].wiz-on{border-radius:16px;padding:16px}',
    '[data-wiz][data-wiz-deep].wiz-on .wiz-path{background:transparent;border:0;box-shadow:none;padding:0;margin:0}'
  ].join('\n');
  document.head.appendChild(css);

  function go(t) { var y = t.getBoundingClientRect().top + (window.scrollY || 0) - 84; window.scrollTo(0, Math.max(0, y)); }   // 위 고정 머리줄에 가리지 않게
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  var first = parts[0];
  var start = el('button', 'wiz-start', '<span>한 번에 하나씩 물어보며 입력하기<small>질문 ' + N + '개 · 약 1분. 아래에 바로 입력하셔도 돼요.</small></span><span class="go" aria-hidden="true">›</span>');
  start.type = 'button';
  start.setAttribute('data-track', KEY + '_wizard_start');
  var head = el('div', 'wiz-head', '<div class="meta"><b class="no"></b><span>약 1분</span></div><div class="bar" role="progressbar" aria-valuemin="1" aria-valuemax="' + N + '" aria-label="질문 진행"><i></i></div><h3 class="q" tabindex="-1" aria-live="polite"></h3>');
  var err = el('div', 'wiz-err'); err.setAttribute('role', 'alert');
  var tip = el('p', 'wiz-tip');
  var nav = el('div', 'wiz-nav', '<button type="button" class="prev">이전</button><button type="button" class="next">다음</button><button type="button" class="all">질문 없이 한 화면에서 모두 입력하기</button>');
  var at = DEEP ? box.firstChild : first;   // 여러 묶음이면 맨 위에
  box.insertBefore(start, at);
  box.insertBefore(head, at);
  box.appendChild(err); box.appendChild(tip); box.appendChild(nav);
  var bPrev = nav.querySelector('.prev'), bNext = nav.querySelector('.next'), bAll = nav.querySelector('.all');

  function track(name) { try { if (window.JDJ && JDJ.track) JDJ.track(KEY + '_wizard_' + name, { step: idx + 1, of: N }); } catch (e) {} }
  function stepEls(n) { return parts.filter(function (p) { return +p.getAttribute('data-wiz-step') === n; }); }
  function filled(id) {
    var f = document.getElementById(id);
    if (!f || f.disabled) return true;                        // 없는 칸·잠긴 칸(예: 시·군·구가 하나뿐)은 묻지 않음
    if (f.tagName === 'SELECT') return f.value !== '';   // 목록을 불러오는 중(빈 선택지만)도 '아직 안 고름'
    var v = parseFloat(String(f.value || '').replace(/[^0-9.]/g, ''));
    return isFinite(v) && v > 0;
  }
  function missing(at) {
    var need = [];
    stepEls(nums[at == null ? idx : at]).forEach(function (p) { var s = p.getAttribute('data-wiz-need'); if (s) need = need.concat(s.split(',')); });
    for (var i = 0; i < need.length; i++) if (!filled(need[i].trim())) return need[i].trim();
    return '';
  }
  function msgOf(at) {
    var m = ''; stepEls(nums[at == null ? idx : at]).forEach(function (p) { m = m || p.getAttribute('data-wiz-msg') || ''; });
    return m || '이 질문에 답해 주시면 다음으로 넘어갈 수 있어요.';
  }
  var UI = [start, head, err, tip, nav];
  function unhide() { [].forEach.call(box.querySelectorAll('.wiz-hide,.wiz-path'), function (e) { e.classList.remove('wiz-hide', 'wiz-path'); }); }
  function hideRest(cur) {   // 여러 묶음 모드: 지금 질문 칸과 그 바깥 묶음만 남기고 숨김
    unhide();
    (function walk(node) {
      [].forEach.call(node.children, function (c) {
        if (UI.indexOf(c) >= 0 || cur.indexOf(c) >= 0) return;
        if (cur.some(function (p) { return c.contains(p); })) { c.classList.add('wiz-path'); walk(c); }
        else c.classList.add('wiz-hide');
      });
    })(box);
  }
  function show(n, focus) {
    idx = Math.max(0, Math.min(N - 1, n));
    var cur = stepEls(nums[idx]);
    parts.forEach(function (p) { p.classList.toggle('wiz-cur', cur.indexOf(p) >= 0); });
    if (DEEP) hideRest(cur);
    head.querySelector('.no').textContent = '질문 ' + (idx + 1) + ' / ' + N;
    var bar = head.querySelector('.bar'); bar.setAttribute('aria-valuenow', idx + 1); bar.firstChild.style.width = ((idx + 1) / N * 100) + '%';
    head.querySelector('.q').textContent = cur[0].getAttribute('data-wiz-q') || '';
    var t = ''; cur.forEach(function (p) { t = t || p.getAttribute('data-wiz-tip') || ''; });
    tip.textContent = t;
    bPrev.style.visibility = idx > 0 ? 'visible' : 'hidden';
    bNext.textContent = idx < N - 1 ? '다음' : '결과 보기';
    err.textContent = '';
    if (focus) {
      var r = box.getBoundingClientRect();
      if (r.top < 70 || r.top > window.innerHeight * 0.6) go(box);
      var f = cur[0].querySelector('input:not([type=checkbox]),select,.seg button.on,button');
      if (f && f.focus) f.focus({ preventScroll: true });
    }
  }
  function open() {
    on = true; box.classList.add('wiz-on'); start.hidden = true;
    show(0, true);
  }
  function close(done) {
    on = false; box.classList.remove('wiz-on'); start.hidden = false;
    parts.forEach(function (p) { p.classList.remove('wiz-cur'); });
    if (DEEP) unhide();
    err.textContent = '';
    if (done) {
      track('done');
      var sel = box.getAttribute('data-wiz-res'), res = sel && document.querySelector(sel);
      if (res) go(res);
    } else {
      track('all');
      go(box);
    }
  }
  start.addEventListener('click', open);
  bPrev.addEventListener('click', function () { show(idx - 1, true); });
  bAll.addEventListener('click', function () { close(false); });
  bNext.addEventListener('click', function () {
    var miss = missing();
    if (miss) { err.textContent = msgOf(); var f = document.getElementById(miss); if (f && !f.disabled) f.focus(); return; }
    if (idx < N - 1) { show(idx + 1, true); return; }
    for (var k = 0; k < N; k++) if (missing(k)) { show(k, true); err.textContent = msgOf(k); return; }   // 끝내기 전에 앞 질문도 다시 확인
    close(true);
  });
  box.addEventListener('keydown', function (e) {
    if (!on) return;
    if (e.key === 'Escape') { close(false); return; }
    if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') { e.preventDefault(); bNext.click(); }
  });
  box.addEventListener('input', function () { if (on && !missing()) err.textContent = ''; });
  box.addEventListener('change', function () { if (on && !missing()) err.textContent = ''; });
  try { if (new URLSearchParams(location.search).get('wiz') === '1') open(); } catch (e) {}
  window.JDJ_WIZ = { open: open, close: close };
})();
