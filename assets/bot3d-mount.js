/* 집예보 비서 3D 캐릭터 붙이기(대표 12/11 15:02 — '사용자와 교감하는 살아 있는 AI 비서', 단 출시·핵심 기능에 지장 없게 가볍게)
   - 3D(WebGL)는 대화가 없는 첫 화면의 큰 비서(.jbot-hero — assets/asst-bot.js 가 만듦) 하나에만. 대화 속 작은 얼굴·입력줄 비서는 평면 그림 그대로.
   - 기본(대표 12/11 15:14): 실시간 3D 꺼짐 → 화면을 다 그린 뒤 한가할 때 미리 그린 3D 정지 그림(assets/bot3d/<상태>-<light|dark>.webp, 상태 7종)으로 바꿈.
     평면 캐릭터가 정한 표정(data-st)이 바뀌면 같은 표정의 정지 그림으로.
   - 실시간 3D 를 켜면(CFG.live 또는 이 기기 jdj_bot3d=on): 처음엔 평면 그림이 바로 보이고, 화면을 다 그린 뒤(load) 1.2초 + 브라우저가 한가할 때(requestIdleCallback)만 three.js(사이트 안 파일)를 실어
     첫 장면이 그려지면 평면 그림 대신 3D를 보여 줌 → 첫 화면 표시·첫 답 시간에 영향 없게. 입력 중이면 더 미룸.
   - 렌더 멈춤: 화면 밖(IntersectionObserver)·다른 앱으로 나감(visibilitychange, 60초 넘으면 정리)·대화 시작(큰 비서가 사라지면 즉시 정리 dispose)
   - 초당 30장 상한 · 화면 배율 최대 2(저사양 1.5) · 그림자 맵 끔
   - 실시간 3D 를 켜도 정지 그림으로 대신하는 경우: WebGL 불가·기기 '동작 줄이기'·'캐릭터 움직임 끄기'·
     데이터 절약(saveData·2G)·첫 로드가 느림(5초 넘음)·three.js 를 5초 안에 못 받음·WebGL 오류
   - 표정 = 평면 캐릭터가 실제 작동에 맞춰 정한 상태(data-st: idle listen voice think happy alert serious)를 그대로 따라감 — 여기서 상태를 새로 만들지 않음
   - 어두운 화면: 실제 바탕색이 어둡거나(밝기 40% 미만) 삼성 인터넷 강제 어둡게(기기 다크 모드)면 어두운 화면용 조명·그림
   브라우저 window.JDJ_BOT3D, node require 둘 다(시험: node tools/bot3d-test.js) */
(function (root) {
  'use strict';
  var doc = root.document;
  var me = doc && doc.currentScript && doc.currentScript.src;
  var BASE = me ? me.replace(/[^\/]*$/, '') : '';
  var F = { three: 'vendor/three/three.min.js?v=r128', core: 'bot3d.js?v=1', v: 1 };
  var STATES = ['idle', 'listen', 'voice', 'think', 'happy', 'alert', 'serious'];
  function img(st, dark) { if (STATES.indexOf(st) < 0) st = 'idle'; return BASE + 'bot3d/' + st + '-' + (dark ? 'dark' : 'light') + '.webp?v=' + F.v; }
  /* live: 실시간 3D(WebGL) 스위치 — 기본 꺼짐(대표 12/11 15:14: 성능 기준[첫 화면 +100ms 이내·첫 답 영향 0] 통과 확인 뒤에만 켬).
     꺼져 있으면 미리 그린 3D 정지 그림(상태 7종)만. 이 기기에서만 미리 켜 보기: localStorage jdj_bot3d = 'on' */
  var CFG = { live: false, stillDelay: 0, delay: 1200, idleMax: 2500, loadMax: 5000, slowNav: 5000, hiddenMax: 60000, maxFps: 30, dpr: 2, dprLow: 1.5, typingRetry: 1500, zoom: 1.25, lookY: 0.55 };   // zoom·lookY = 정지 그림(tools/bot3d-still.js)과 같은 구도
  var MK = 'jdj_bot_motion';

  function lsGet(k) { try { return root.localStorage ? root.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function mm(q) { try { return !!(root.matchMedia && root.matchMedia(q).matches); } catch (e) { return false; } }
  function nowMs() { return root.performance && root.performance.now ? root.performance.now() : Date.now(); }

  /* ---------- 조건 ---------- */
  var GL = null;
  function webgl() {
    if (GL !== null) return GL;
    try { var c = doc.createElement('canvas'), g = c.getContext('webgl') || c.getContext('experimental-webgl'); GL = !!g; if (g && g.getExtension('WEBGL_lose_context')) g.getExtension('WEBGL_lose_context').loseContext(); } catch (e) { GL = false; }
    return GL;
  }
  function slowNav() {
    try {
      var n = root.performance.getEntriesByType('navigation')[0];
      if (n) return (n.loadEventEnd || n.domContentLoadedEventEnd || 0) > CFG.slowNav;
      var t = root.performance.timing; return t && t.loadEventEnd && t.navigationStart ? t.loadEventEnd - t.navigationStart > CFG.slowNav : false;
    } catch (e) { return false; }
  }
  /** 3D 대신 정지 그림을 쓰는 까닭('' = 3D 가능) */
  function why() {
    if (lsGet('jdj_bot3d') === 'off') return 'off';
    if (mm('(prefers-reduced-motion: reduce)')) return 'reduced';
    if (lsGet(MK) === 'off') return 'motionoff';
    var c = root.navigator && root.navigator.connection;
    if (c && (c.saveData || /(^|-)2g$/.test(String(c.effectiveType || '')))) return 'savedata';
    if (slowNav()) return 'slowload';
    if (!webgl()) return 'nowebgl';
    return '';
  }
  function liveOn() { var v = lsGet('jdj_bot3d'); return v === 'on' || (CFG.live === true && v !== 'off'); }
  function lowSpec() {
    var n = root.navigator || {};
    return (n.deviceMemory && n.deviceMemory <= 4) || (n.hardwareConcurrency && n.hardwareConcurrency <= 4);
  }
  function lum(rgb) {
    var m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(rgb || ''); if (!m || (m[4] != null && +m[4] < 0.5)) return -1;
    return (0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) / 255;
  }
  /** 어두운 화면인가: 실제로 칠해진 바탕색(가장 가까운 불투명 바탕) 밝기 + 삼성 인터넷 강제 어둡게 */
  function isDark(el) {
    if (/SamsungBrowser/i.test((root.navigator && root.navigator.userAgent) || '') && mm('(prefers-color-scheme: dark)')) return true;
    try {
      for (var n = el; n && n.nodeType === 1; n = n.parentElement) { var l = lum(root.getComputedStyle(n).backgroundColor); if (l >= 0) return l < 0.4; }
      var b = lum(root.getComputedStyle(doc.documentElement).backgroundColor); if (b >= 0) return b < 0.4;
    } catch (e) {}
    return mm('(prefers-color-scheme: dark)');
  }

  /* ---------- 파일 싣기(한 번만) ---------- */
  var LOADING = null;
  function script(src) {
    return new Promise(function (ok, no) { var s = doc.createElement('script'); s.src = src; s.async = true; s.onload = ok; s.onerror = no; doc.head.appendChild(s); });
  }
  function load3d() {
    if (root.THREE && root.JDJ_BOT3D_CORE) return Promise.resolve();
    if (!LOADING) {
      var t0 = nowMs();
      LOADING = (root.THREE ? Promise.resolve() : script(BASE + F.three)).then(function () { return root.JDJ_BOT3D_CORE ? null : script(BASE + F.core); })
        .then(function () { INFO.loadMs = Math.round(nowMs() - t0); if (!root.THREE || !root.JDJ_BOT3D_CORE) throw new Error('load'); });
      LOADING.catch(function () { LOADING = null; });
    }
    return Promise.race([LOADING, new Promise(function (ok, no) { setTimeout(function () { no(new Error('slow3d')); }, CFG.loadMax); })]);
  }

  var CSS = '.jbot-hero.b3-on{position:relative}'
    + '.jbot-hero .b3-cv,.jbot-hero .b3-img{position:absolute;left:0;top:0;width:100%!important;height:100%!important;display:block}'
    + '.jbot-hero .b3-img{pointer-events:none;-webkit-user-select:none;user-select:none}'
    + '.jbot-hero.b3-on>.bot-svg{visibility:hidden}'
    /* 중요한 알림(새 소식)은 잠깐 조금 크게 · 첫 방문은 큰 비서를 조금 크게(84→96px, PC 104→120px — 붙일 때 바로 정해 화면이 밀리지 않음) */
    + '.jbot-hero .b3-img{transition:transform .35s ease}.jbot-hero[data-st="alert"] .b3-img{transform:scale(1.08)}'
    + '.arow.hero .av .jbot-hero.b3-first{width:96px;height:96px}@media(min-width:900px){.arow.hero .av .jbot-hero.b3-first{width:120px;height:120px}}'
    + '@media (prefers-reduced-motion:reduce){.jbot-hero .b3-img{transition:none}}'
    /* 정지 그림도 살아 있게(대표 12/12 07:51 '위에 캐릭터는 안 움직이네'): 그림+눈꺼풀+램프 빛을 한 겹(.b3-mv)으로 묶어 함께 움직임.
       평상시 = 위아래 3.5px 둥실·고개 갸웃(±2.5도) · 3~5초마다 눈 깜빡(평면 비서의 .blink 를 그대로 — 눈 위치가 같은 평상시·확인 필요 그림만) · 지붕 램프 빛이 천천히.
       상태(입력 중·계산 중·완료·새 소식)는 움직임을 다르게. transform·opacity 만, 멈춤(.paused·.still·동작 줄이기)은 평면 비서 규칙(.jbot *)이 그대로 적용 */
    + '.jbot-hero .b3-mv{position:absolute;left:0;top:0;width:100%;height:100%;transform-origin:50% 70%;pointer-events:none}'
    + '.jbot-hero.b3-on>.bot-svg *{animation:none!important}'
    + '.jbot-hero .b3-lid,.jbot-hero .b3-gl{position:absolute;left:0;top:0;width:100%;height:100%;opacity:0;pointer-events:none}'
    + '.jbot-hero.blink[data-st="idle"] .b3-lid,.jbot-hero.blink[data-st="serious"] .b3-lid{opacity:1}'
    + '.jbot-hero.live .b3-mv{animation:b3-fl var(--fl,3.4s) ease-in-out var(--fd,0s) infinite}'
    + '.jbot-hero.live[data-st="idle"] .b3-gl,.jbot-hero.live[data-st="listen"] .b3-gl,.jbot-hero.live[data-st="happy"] .b3-gl{animation:b3-gw 2.4s ease-in-out infinite}'
    + '.jbot-hero[data-st="listen"] .b3-mv{animation:b3-ls 1.3s ease-in-out infinite}'
    + '.jbot-hero[data-st="think"] .b3-mv{animation:b3-tk 2s ease-in-out infinite}'
    + '.jbot-hero[data-st="voice"] .b3-mv{animation:b3-nd 1.1s ease-in-out infinite}'
    + '.jbot-hero[data-st="happy"] .b3-mv{animation:b3-hb 1.1s ease 1}'
    + '.jbot-hero[data-st="alert"] .b3-mv{animation:b3-wg .9s ease-in-out 2}'
    + '.jbot-hero[data-st="serious"] .b3-mv{animation:b3-sr 6s ease-in-out infinite}'
    + '.jbot-hero.tap .b3-mv{animation:none!important;transform:scale(.92) translateY(2px)}'
    + '@keyframes b3-fl{0%,100%{transform:translateY(0) rotate(0)}25%{transform:translateY(-2px) rotate(2.5deg)}50%{transform:translateY(-3.5px) rotate(0)}75%{transform:translateY(-2px) rotate(-2.5deg)}}'
    + '@keyframes b3-gw{50%{opacity:.85}}@keyframes b3-sr{50%{transform:translateY(-1.5px)}}'
    + '@keyframes b3-ls{0%,100%{transform:translateY(1px) scale(1.05)}50%{transform:translateY(3px) scale(1.05) rotate(-3deg)}}'
    + '@keyframes b3-tk{0%,100%{transform:rotate(-6deg) translateY(-1px)}50%{transform:rotate(-2deg) translateY(-2.5px)}}'
    + '@keyframes b3-nd{35%{transform:rotate(-4deg)}70%{transform:rotate(4deg)}}'
    + '@keyframes b3-hb{0%,100%{transform:none}35%{transform:translateY(-9px) scale(1.06)}70%{transform:translateY(1px) scale(1.02,.96)}}'
    + '@keyframes b3-wg{25%{transform:rotate(-7deg) translateY(-3px)}75%{transform:rotate(7deg) translateY(-3px)}}';
  /* 눈꺼풀(정지 그림 320×320 기준 눈 위치 128.7·188.7, 198.7 / 반지름 14) · 지붕 램프 빛(232.5, 42.5) */
  var LID = '<svg class="b3-lid" viewBox="0 0 320 320" aria-hidden="true" focusable="false"><g fill="#FFFFFF"><circle cx="128.7" cy="198.7" r="16.5"/><circle cx="188.7" cy="198.7" r="16.5"/></g>'
    + '<g fill="none" stroke="#3730A3" stroke-width="5" stroke-linecap="round"><path d="M115 199 Q128.7 207 142.4 199"/><path d="M175 199 Q188.7 207 202.4 199"/></g></svg>'
    + '<svg class="b3-gl" viewBox="0 0 320 320" aria-hidden="true" focusable="false"><defs><radialGradient id="b3g"><stop offset="0" stop-color="#A5F3FC" stop-opacity=".95"/><stop offset=".45" stop-color="#22D3EE" stop-opacity=".5"/><stop offset="1" stop-color="#22D3EE" stop-opacity="0"/></radialGradient></defs><circle cx="232.5" cy="42.5" r="30" fill="url(#b3g)"/></svg>';
  function css() { if (doc.getElementById('b3Css')) return; var s = doc.createElement('style'); s.id = 'b3Css'; s.textContent = CSS; doc.head.appendChild(s); }

  var FIRST = (function () { var v = lsGet('jdj_bot3d_seen'); if (!v) { try { root.localStorage.setItem('jdj_bot3d_seen', '1'); } catch (e) {} } return !v; })();   // 이 기기 첫 방문(이번에 연 동안 계속)
  var INFO = { mode: 'none', why: '', loadMs: 0, mounts: 0, disposes: 0, stills: 0 };
  var CUR = null;   // 지금 붙어 있는 큰 비서 하나 { host, bot, img, io, mo, vis, ht, tm, dark }

  function hostSize(h) { var r = h.getBoundingClientRect(); return { w: Math.round(r.width) || 84, h: Math.round(r.height) || 84 }; }
  function still(c, w) {
    INFO.mode = 'still'; INFO.why = w; INFO.stills++;
    var src = img(c.host.getAttribute('data-st') || 'idle', c.dark);
    if (c.img) { if (c.img.getAttribute('src') !== src) c.img.src = src; return; }
    var im = new root.Image(); im.className = 'b3-img'; im.alt = ''; im.setAttribute('aria-hidden', 'true'); im.decoding = 'async'; im.draggable = false;
    im.onload = function () {
      if (CUR !== c || !c.host.isConnected || c.img !== im) return;
      if (!im.parentNode) {
        if (!c.mv) { c.mv = doc.createElement('span'); c.mv.className = 'b3-mv'; c.mv.setAttribute('aria-hidden', 'true'); }
        c.mv.innerHTML = ''; c.mv.appendChild(im); c.mv.insertAdjacentHTML('beforeend', LID);
        if (!c.mv.parentNode) c.host.appendChild(c.mv);
      }
      c.host.classList.add('b3-on');
      if (!c.pre) { c.pre = true; prefetch(c); }
    };
    im.onerror = function () { if (c.img !== im) return; if (im.parentNode) im.parentNode.removeChild(im); if (c.mv && c.mv.parentNode) c.mv.parentNode.removeChild(c.mv); c.mv = null; c.img = null; c.host.classList.remove('b3-on'); INFO.mode = 'svg'; };   // 그림을 못 받으면 평면 그림 그대로
    c.img = im; im.src = src;
  }
  /* 다른 표정 그림은 첫 그림이 뜬 뒤 한가할 때 미리 받아 둠(표정이 바뀔 때 늦지 않게) — 데이터 절약이면 받지 않음(그때그때) */
  function prefetch(c) {
    var cn = root.navigator && root.navigator.connection; if (cn && cn.saveData) return;
    var f = function () { STATES.forEach(function (st) { if (CUR === c) { var i = new root.Image(); i.src = img(st, c.dark); } }); };
    if (root.requestIdleCallback) root.requestIdleCallback(f, { timeout: 4000 }); else setTimeout(f, 1000);
  }
  function drop3d(c) {
    if (c.bot) { c.bot.dispose(); c.bot = null; INFO.disposes++; }
    if (!c.img) c.host.classList.remove('b3-on');
    if (INFO.mode === '3d') INFO.mode = 'none';
  }
  function dropImg(c) { if (c.img) { if (c.img.parentNode) c.img.parentNode.removeChild(c.img); c.img = null; } if (c.mv) { if (c.mv.parentNode) c.mv.parentNode.removeChild(c.mv); c.mv = null; } if (!c.bot) c.host.classList.remove('b3-on'); }
  function run(c) {
    if (!c.bot) return;
    if (c.vis && !doc.hidden) c.bot.start(); else c.bot.stop();
  }
  function go3d(c) {
    INFO.mode = 'loading';
    load3d().then(function () {
      if (CUR !== c || !c.host.isConnected || c.bot) return;
      var w0 = why(); if (w0) { still(c, w0); return; }
      var s = hostSize(c.host);
      c.bot = root.JDJ_BOT3D_CORE.make(c.host, {
        width: s.w, height: s.h, dark: c.dark, maxFps: CFG.maxFps, zoom: CFG.zoom, lookY: CFG.lookY, dpr: lowSpec() ? CFG.dprLow : CFG.dpr,
        onFirst: function () { if (CUR !== c) return; dropImg(c); c.host.classList.add('b3-on'); }
      });
      c.bot.setState(c.host.getAttribute('data-st') || 'idle');
      INFO.mode = '3d'; INFO.why = ''; INFO.mounts++;
      run(c);
    }).catch(function (e) {
      if (CUR !== c || !c.host.isConnected) return;
      if (c.bot) drop3d(c);
      still(c, e && e.message === 'slow3d' ? 'slow3d' : 'glerror');
    });
  }
  function busy(c) {   // 입력 중이면 무거운 파일 싣기를 미룸(글자 입력이 끊기지 않게)
    var a = doc.activeElement; return !!(a && c.chat && c.chat.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName));
  }
  function decide(c) {
    if (CUR !== c || !c.host.isConnected) return;
    if (!liveOn()) { still(c, 'live-off'); return; }   // 기본: 정지 그림(실시간 3D 꺼짐)
    var w = why();
    if (w) { still(c, w); return; }
    if (busy(c)) { c.tm = setTimeout(function () { decide(c); }, CFG.typingRetry); return; }
    go3d(c);
  }
  function schedule(c) {
    function idle() {
      if (CUR !== c) return;
      if (root.requestIdleCallback) root.requestIdleCallback(function () { decide(c); }, { timeout: CFG.idleMax });
      else c.tm = setTimeout(function () { decide(c); }, 50);
    }
    function after() { c.tm = setTimeout(idle, liveOn() ? CFG.delay : CFG.stillDelay); }
    if (doc.readyState === 'complete') after(); else root.addEventListener('load', after, { once: true });
  }
  function attachHost(host, chat) {
    css();
    if (FIRST) host.classList.add('b3-first');
    var c = { host: host, chat: chat, bot: null, img: null, vis: true, ht: 0, tm: 0, dark: isDark(host) };
    CUR = c;
    if (root.IntersectionObserver) {
      c.io = new root.IntersectionObserver(function (es) { es.forEach(function (e) { c.vis = e.isIntersecting; }); run(c); });
      c.io.observe(host);
    }
    /* 평면 캐릭터가 정한 상태(data-st)·움직임 끄기(still) 따라가기 */
    c.mo = new root.MutationObserver(function () {
      if (CUR !== c) return;
      var off = host.classList.contains('still');
      if (off && c.bot) { drop3d(c); still(c, 'motionoff'); return; }
      if (!off && c.img && !c.bot && INFO.why === 'motionoff' && liveOn() && !why()) { go3d(c); return; }
      if (c.bot) c.bot.setState(host.getAttribute('data-st') || 'idle');
      else if (c.img) { var src = img(host.getAttribute('data-st') || 'idle', c.dark); if (c.img.getAttribute('src') !== src) c.img.src = src; }   // 정지 그림도 표정(상태)을 따라감
    });
    c.mo.observe(host, { attributes: true, attributeFilter: ['class', 'data-st'] });
    schedule(c);
    return c;
  }
  function detach(c) {
    if (!c) return;
    clearTimeout(c.tm); clearTimeout(c.ht);
    if (c.io) c.io.disconnect(); if (c.mo) c.mo.disconnect();
    drop3d(c); dropImg(c);
    if (CUR === c) { CUR = null; INFO.mode = 'none'; }
  }

  /* 다른 앱으로 나감: 바로 멈춤, 60초 넘으면 정리(돌아오면 다시 붙임) */
  if (doc && doc.addEventListener) doc.addEventListener('visibilitychange', function () {
    var c = CUR; if (!c) return;
    clearTimeout(c.ht);
    if (doc.hidden) { run(c); if (c.bot) c.ht = setTimeout(function () { if (CUR === c && doc.hidden && c.bot) { drop3d(c); c.parked = true; } }, CFG.hiddenMax); return; }
    if (c.parked) { c.parked = false; if (!c.bot && !c.img) { if (liveOn() && !why()) go3d(c); else still(c, why() || 'live-off'); } return; }
    run(c);
  });
  /* 밝은/어두운 바뀜 */
  function reDark() {
    var c = CUR; if (!c) return; var d = isDark(c.host); if (d === c.dark) return; c.dark = d;
    if (c.bot) c.bot.setDark(d); if (c.img) c.img.src = img(c.host.getAttribute('data-st') || 'idle', d);
  }
  try { if (root.matchMedia) { var q = root.matchMedia('(prefers-color-scheme: dark)'); if (q.addEventListener) q.addEventListener('change', reDark); else if (q.addListener) q.addListener(reDark); } } catch (e) {}
  try { if (root.matchMedia) { var q2 = root.matchMedia('(prefers-reduced-motion: reduce)'); var rm = function () { var c = CUR; if (c && c.bot && q2.matches) { drop3d(c); still(c, 'reduced'); } }; if (q2.addEventListener) q2.addEventListener('change', rm); else if (q2.addListener) q2.addListener(rm); } } catch (e) {}

  /** 대화창에 붙이기: 큰 비서(.jbot-hero)가 생기면 붙이고, 사라지면(대화 시작) 바로 정리 */
  function auto(chat) {
    if (!doc || !chat || !root.MutationObserver) return null;
    var log = chat.querySelector('.gch-log') || chat;
    function sync() {
      var h = log.querySelector('.jbot-hero');
      if (CUR && (CUR.host !== h || !CUR.host.isConnected)) detach(CUR);
      if (h && !CUR) attachHost(h, chat);
      else if (CUR && CUR.bot) { var s = hostSize(CUR.host); CUR.bot.resize(s.w, s.h); }
    }
    new root.MutationObserver(sync).observe(log, { childList: true, subtree: true });
    var rs = 0; root.addEventListener('resize', function () { clearTimeout(rs); rs = setTimeout(function () { if (CUR && CUR.bot) { var s = hostSize(CUR.host); CUR.bot.resize(s.w, s.h); } reDark(); }, 200); });
    sync();
    return { sync: sync };
  }

  var API = {
    auto: auto, why: why, liveOn: liveOn, img: img, isDark: isDark, lowSpec: lowSpec, CFG: CFG, F: F,
    info: function () {
      var c = CUR, s = c && c.bot ? c.bot.stats() : null;
      return { first: FIRST, mode: INFO.mode, why: INFO.why, loadMs: INFO.loadMs, mounts: INFO.mounts, disposes: INFO.disposes, stills: INFO.stills,
        running: !!(c && c.bot && c.bot.running()), dark: c ? c.dark : null, stats: s, state: c && c.bot ? c.bot.state() : null, three: !!root.THREE };
    },
    _lum: lum
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_BOT3D = API;
})(typeof window !== 'undefined' ? window : globalThis);
