/* 집예보 비서 캐릭터(대표 12/11 14:21 최종 8가지 상태 디자인 그대로) — SVG+CSS 만(그림 파일·AI·서버 비용 0). 색 #4338CA·#3730A3·#EEF2FF·램프 #22D3EE.
   표정은 실제 작동에만: 계산 중 = '.atyp' 떠 있는 동안 · 완료 = 내 질문 뒤 답이 그려짐 · 확인 필요 = 위험·손실·확인 필요 답(웃지 않음)
   · 새 소식 = 이 기기에 처음 들어온 소식만 · 입력 중 = 글 쓰는 동안 · 음성 = voice.js 마이크(.jv-mic.on)가 듣는 동안(새 권한 요청 없음).
   화면 밖·백그라운드·움직임 끄기는 멈춤, 동작 줄이기는 깜빡임만. 이름: 이 기기에만, 최대 10자, 기호 지우고 글자로만.
   window.JDJ_BOT / node require(시험: node tools/asst-character-test.js) */
(function (root) {
  'use strict';
  var NK = 'jdj_bot_name', MK = 'jdj_bot_motion', HK = 'jdj_bot_hello', SK = 'jdj_bot_seen';
  /* 기본 이름은 assets/brand.js CHAR_NAME 한 곳에서만(바꾸면 한 줄로 전체 반영) — 이용자가 지어 준 이름이 있으면 그 이름 먼저 */
  var BR = root.JDJ_BRAND || (typeof module !== 'undefined' && module.exports && typeof require === 'function' ? (function () { try { return require('./brand.js'); } catch (e) { return null; } })() : null);
  var DEF = (BR && BR.CHAR_NAME) || '내 비서', MAX = 10;
  var STATES = ['idle', 'listen', 'voice', 'think', 'happy', 'alert', 'serious'];

  /* ---------- 이름 ---------- */
  function cleanName(s) {
    s = String(s == null ? '' : s);
    try { s = s.normalize('NFC'); } catch (e) {}
    s = s.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2060-\u206F\uFEFF]/g, '')   // 제어·보이지 않는 글자
      .replace(/[<>&"'`\\/{}\[\]=;$%^*|~#@+]/g, '')                                                    // HTML·스크립트에 쓰이는 기호
      .replace(/\s+/g, ' ').trim();
    var a = Array.from ? Array.from(s) : s.split('');
    return a.slice(0, MAX).join('').trim();
  }
  function ls() { try { return root.localStorage || null; } catch (e) { return null; } }
  function get(k) { var l = ls(); try { return l ? l.getItem(k) : null; } catch (e) { return null; } }
  function set(k, v) { var l = ls(); try { if (l) { if (v == null) l.removeItem(k); else l.setItem(k, v); return true; } } catch (e) {} return false; }
  function name() { var n = cleanName(get(NK)); return n || DEF; }
  function setName(n) { var c = cleanName(n); set(NK, c && c !== DEF ? c : null); return c || DEF; }

  /* ---------- 위험·손실·확인 필요 답(웃는 표정 금지) — ChatGPT 독립 검토 대상(engine docs/collab/57) ---------- */
  var RISK = new RegExp([
    '위험', '손실', '손해', '주의(?!\\s*깊)', '경고', '조심',
    '확인(이)?\\s*필요', '확인하(지\\s*못|기\\s*어려)', '확인할\\s*수\\s*없', '확인되지\\s*않', '확인 중',
    '자료(가)?\\s*(없|부족)', '자료 없음', '불러오지\\s*못', '찾지\\s*못', '알아듣지\\s*못', '오류', '실패',
    '공포\\s*전', '시행\\s*전', '확정(되지\\s*않|\\s*전)', '아직\\s*(정해지|발표되|확정되)지\\s*않',
    '하락', '떨어(졌|질|지)', '깡통', '경매', '압류', '근저당', '연체', '체납', '초과', '부족',
    '사기', '걱정', '불안', '역전세', '돌려받지\\s*못', '미분양', '소송', '분쟁', '과태료', '가산세', '중과', '불가', '어려워요', '어렵습니다'
  ].join('|'));
  function riskOf(t) { return RISK.test(String(t || '')); }

  /* ---------- 그림(디자인 원본 그대로) ---------- */
  var EYES = '<circle cx="48.5" cy="75" r="7.2" fill="#FFFFFF"/><circle cx="71.5" cy="75" r="7.2" fill="#FFFFFF"/>';
  var PUP = '<circle cx="48.5" cy="75" r="5" fill="#3730A3"/><circle cx="71.5" cy="75" r="5" fill="#3730A3"/><circle cx="48.5" cy="75" r="2.6" fill="#191F28"/><circle cx="71.5" cy="75" r="2.6" fill="#191F28"/><circle cx="50.3" cy="73.2" r="1.7" fill="#FFFFFF"/><circle cx="73.3" cy="73.2" r="1.7" fill="#FFFFFF"/><circle cx="47.2" cy="76.6" r=".8" fill="#FFFFFF"/><circle cx="70.2" cy="76.6" r=".8" fill="#FFFFFF"/>';
  var BODY = '<path d="M18 57 L60 23 L102 57" fill="none" stroke="#3730A3" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<rect x="23" y="46" width="74" height="60" rx="27" fill="#4338CA"/>'
    + '<path d="M33 56 Q60 50 87 56" fill="none" stroke="#6366F1" stroke-width="3" stroke-linecap="round" opacity=".7"/>'
    + '<rect x="32" y="58" width="56" height="37" rx="16" fill="#EEF2FF"/>';
  var MOUTH = '<path class="mo" d="M55 87 Q60 90.5 65 87" fill="none" stroke="#4338CA" stroke-width="2.5" stroke-linecap="round"/>';
  var CHEEK = '<g class="ck"><circle cx="40" cy="86" r="3.2" fill="#A5B4FC" opacity=".8"/><circle cx="80" cy="86" r="3.2" fill="#A5B4FC" opacity=".8"/></g>';
  var LAMP = '<circle class="lp" cx="87" cy="33" r="6.5" fill="#22D3EE"/>';
  /** 움직이는 비서(상태 클래스로 표정이 바뀜) — 대화창 아래 입력줄 옆·첫 화면 큰 비서 */
  function liveSvg(label) {
    return '<svg class="bot-svg" viewBox="8 4 112 112" role="img" aria-label="' + esc(label || DEF) + '" focusable="false">'
      + '<g class="wv" fill="none" stroke-width="2"><circle cx="60" cy="72" r="44" stroke="#22D3EE"/><circle cx="60" cy="72" r="44" stroke="#818CF8"/></g>'
      + '<ellipse class="sh" cx="60" cy="111" rx="30" ry="5" fill="#312E81" opacity=".16"/>'
      + '<g class="b">' + BODY
      + '<g class="ey">' + EYES + '<g class="pu">' + PUP + '</g></g>'
      + '<g class="br" stroke="#3730A3" stroke-width="2.4" stroke-linecap="round"><path d="M42 65.5 L54 66.5"/><path d="M66 66.5 L78 65.5"/></g>'
      + MOUTH + '<path class="ms" d="M55.5 88 L64.5 88" stroke="#4338CA" stroke-width="2.5" stroke-linecap="round"/>'
      + '<g class="hp" fill="none" stroke="#4338CA" stroke-width="3" stroke-linecap="round"><path d="M43 76 Q48.5 69.5 54 76"/><path d="M66 76 Q71.5 69.5 77 76"/><path d="M53 85.5 Q60 92.5 67 85.5"/></g>'
      + CHEEK + LAMP
      + '<g class="th" fill="#6366F1"><circle cx="97" cy="22" r="2.5"/><circle cx="105" cy="16" r="3"/><circle cx="114" cy="9" r="3.5"/></g>'
      + '<g class="al"><circle cx="99" cy="48" r="9" fill="#F59E0B" stroke="#FFFFFF" stroke-width="2"/><path d="M99 43v6M99 52.5v.5" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/></g>'
      + '</g></svg>';
  }
  /** 대화 속 작은 얼굴(평상시 표정 그대로, 움직이지 않음) — 한 번 정의한 그림(symbol)을 다시 씀 */
  var SYM = '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><symbol id="jbotS" viewBox="13 13 94 94">'
    + BODY + '<g class="fe">' + EYES + PUP + '</g>' + MOUTH + CHEEK + LAMP + '</symbol></svg>';
  function face() { return '<svg class="bot-face" viewBox="13 13 94 94" focusable="false"><use href="#jbotS" xlink:href="#jbotS"/></svg>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* 상태 CSS(대표 12/12 07:51 '움직임이 작다' → 한눈에): 평상시 둥실 화면 3~4px(--bob 은 그림 단위라 크기별로)·갸웃·램프·3~5초 깜빡.
     transform·opacity 만. 새 소식 1~2번만. .paused·.still 은 모두 멈춤, 동작 줄이기는 깜빡임만 */
  var CSS = ''
    + '.jbot{position:relative;display:inline-block;line-height:0;-webkit-tap-highlight-color:transparent;--bob:9px;--tl:3deg}'
    + '.jbot-hero,.jbot-mini{cursor:pointer}.jbot-hero{--bob:5px;--tl:2.5deg}.jbot-mini{width:34px;height:34px;--bob:10px}.jbot-mini .bot-svg{filter:none!important}'
    + '.jbot .bot-svg{width:100%;height:100%;overflow:visible;display:block;filter:drop-shadow(0 0 1.2px rgba(255,255,255,.95))}'   // 어두운 바탕(삼성 인터넷 강제 어둡게 등)에서도 지붕 윤곽이 보이게
    + '.jbot .b{transform-box:view-box;transform-origin:60px 72px;transition:transform .25s ease}'
    + '.jbot .sh{transform-box:view-box;transform-origin:60px 111px}'
    + '.jbot .ey{transform-box:view-box;transform-origin:60px 75px;transition:transform .08s}'
    + '.jbot .pu{transform-box:view-box;transition:transform .3s}'
    + '.jbot .lp{transform-box:fill-box;transform-origin:center;transition:fill .3s}'
    + '.jbot .hp,.jbot .th,.jbot .al,.jbot .wv,.jbot .br,.jbot .ms{opacity:0;transition:opacity .2s}'
    + '.jbot.blink .ey{transform:scaleY(.1)}'
    /* ① 평상시: 눈동자 천천히 좌우 + 둥실(위아래 3~4px)·고개 갸웃 + 지붕 램프 천천히 깜빡 */
    + '.jbot.live .b{animation:jb-fl var(--fl,3.4s) ease-in-out var(--fd,0s) infinite}.jbot.live .sh{animation:jb-sh var(--fl,3.4s) ease-in-out var(--fd,0s) infinite}'
    + '.jbot.live .lp{animation:jb-lp 2.4s ease-in-out infinite}'
    + '.jbot.live .pu{transform:translate(var(--px,0px),var(--py,0px));transition:transform var(--pt,.6s) ease-in-out}'
    /* ② 입력 중: 입력칸 쪽을 보고 살짝 다가감(data-look r = 오른쪽 입력칸 · d = 아래 입력칸) */
    + '.jbot.st-listen .pu{animation:none;transform:translate(2.6px,1.2px)}.jbot.st-listen[data-look="d"] .pu{transform:translate(0,2.6px)}'
    + '.jbot.st-listen .b{animation:jb-lr 1.3s ease-in-out infinite}.jbot.st-listen[data-look="d"] .b{animation-name:jb-ld}'
    /* ③ 음성 듣기: 파동(말소리가 들어올 때 --lv 로 조금 더 크게) */
    + '.jbot.st-voice .wv{opacity:1}.jbot.st-voice .wv circle{transform-box:view-box;transform-origin:60px 72px;animation:jb-wx 1.4s ease-out infinite}.jbot.st-voice .wv circle+circle{animation-delay:.5s}'
    + '.jbot.st-voice .wv{transform-box:view-box;transform-origin:60px 72px;transform:scale(calc(1 + var(--lv,0) * .12));transition:transform .15s}'
    + '.jbot.st-voice .b{animation:jb-nd 1.1s ease-in-out infinite}.jbot.st-voice .pu{animation:none}'
    /* ④ 계산 중: 고개를 기울여 생각(좌우로 천천히) */
    + '.jbot.st-think .b{animation:jb-tk 2s ease-in-out infinite}'
    /* ④ 계산 중: 위를 보며 생각 + 램프 점 */
    + '.jbot.st-think .lp{animation:jb-pl .9s ease-in-out infinite}.jbot.st-think .th{opacity:1}.jbot.st-think .th circle{transform-box:fill-box;animation:jb-db 1s infinite}'
    + '.jbot.st-think .th circle:nth-child(2){animation-delay:.2s}.jbot.st-think .th circle:nth-child(3){animation-delay:.4s}.jbot.st-think .pu{animation:jb-lk 1.8s ease-in-out infinite}'
    /* ⑤ 답변 완료: 눈웃음 + 한 번 폴짝(1번만) */
    + '.jbot.st-happy .ey,.jbot.st-happy .mo{opacity:0}.jbot.st-happy .hp{opacity:1}.jbot.st-happy .b{animation:jb-hb 1.1s ease 1}'
    /* ⑥ 새 소식: 주황 램프·표시 — 1~2번만 움직이고 멈춤 */
    + '.jbot.st-alert .lp{fill:#F59E0B;animation:jb-pl .7s ease-in-out 2}.jbot.st-alert .al{opacity:1}.jbot.st-alert .b{animation:jb-wg .9s ease-in-out 2}'
    /* ⑦ 확인 필요: 진지한 표정(눈썹·일자 입, 볼 홍조 없음) — 불안하지 않게 천천히 */
    + '.jbot.st-serious .br,.jbot.st-serious .ms{opacity:1}.jbot.st-serious .mo,.jbot.st-serious .ck{opacity:0}.jbot.st-serious .pu{animation:none}.jbot.st-serious .lp{fill:#A5B4FC}'
    + '.jbot.st-serious .b{animation:jb-sr 6s ease-in-out infinite}.jbot.st-serious .sh{animation:none}'
    /* ⑧ 누름: 0.25초 눌렸다 복귀 + 짧은 눈웃음(확인 필요·계산 중엔 깜빡임만) */
    + '.jbot.tap .b{animation:none!important;transform:scale(.9) translateY(2px)}.jbot.smile .ey,.jbot.smile .mo{opacity:0}.jbot.smile .hp{opacity:1}'
    /* 멈춤: 화면 밖·백그라운드·움직임 끄기·기기 동작 줄이기 */
    /* 12/19 대화 속 얼굴도 깜빡 */
    + '#jbotS .fe{transform-box:view-box;transform-origin:60px 75px;animation:jb-fb 4.6s ease-in-out infinite}.jbot-still-faces #jbotS .fe{animation:none}'
    + '@keyframes jb-fb{0%,92%,100%{transform:scaleY(1)}94.5%{transform:scaleY(.1)}}@media (prefers-reduced-motion:reduce){#jbotS .fe{animation:none}}'
    + '.jbot.paused *{animation-play-state:paused!important}'
    + '.jbot.still *{animation:none!important;transition:none!important}'
    + '@media (prefers-reduced-motion:reduce){.jbot *{animation:none!important;transition:none!important}}'
    + '@keyframes jb-fl{0%,100%{transform:translateY(0) rotate(0)}25%{transform:translateY(calc(var(--bob,9px) * -.55)) rotate(var(--tl,3deg))}50%{transform:translateY(calc(var(--bob,9px) * -1)) rotate(0)}75%{transform:translateY(calc(var(--bob,9px) * -.55)) rotate(calc(var(--tl,3deg) * -1))}}'
    + '@keyframes jb-sh{50%{transform:scale(.82);opacity:.09}}@keyframes jb-lp{50%{transform:scale(1.3);opacity:.55}}'
    + '@keyframes jb-sr{50%{transform:translateY(calc(var(--bob,9px) * -.4))}}'
    + '@keyframes jb-lr{0%,100%{transform:translate(calc(var(--bob,9px) * .35),0) scale(1.06) rotate(4deg)}50%{transform:translate(calc(var(--bob,9px) * .35),calc(var(--bob,9px) * .3)) scale(1.06) rotate(7deg)}}'
    + '@keyframes jb-ld{0%,100%{transform:translateY(calc(var(--bob,9px) * .2)) scale(1.06)}50%{transform:translateY(calc(var(--bob,9px) * .55)) scale(1.06) rotate(-3deg)}}'
    + '@keyframes jb-tk{0%,100%{transform:rotate(-7deg) translateY(calc(var(--bob,9px) * -.3))}50%{transform:rotate(-2deg) translateY(calc(var(--bob,9px) * -.6))}}'
    + '@keyframes jb-nd{35%{transform:rotate(-5deg)}70%{transform:rotate(5deg)}}'
    + '@keyframes jb-wx{0%{transform:scale(.85);opacity:.7}100%{transform:scale(1.3);opacity:0}}@keyframes jb-lk{0%,100%{transform:translate(-1.5px,-2.5px)}50%{transform:translate(1.5px,-2.5px)}}'
    + '@keyframes jb-pl{50%{transform:scale(1.35);opacity:.6}}@keyframes jb-db{50%{transform:translateY(-3px)}}'
    + '@keyframes jb-hb{0%,100%{transform:none}35%{transform:translateY(calc(var(--bob,9px) * -2.2)) scale(1.08)}70%{transform:translateY(calc(var(--bob,9px) * .25)) scale(1.02,.96)}}'
    + '@keyframes jb-wg{25%{transform:rotate(-8deg) translateY(calc(var(--bob,9px) * -.8))}75%{transform:rotate(8deg) translateY(calc(var(--bob,9px) * -.8))}}';

  function motionOff() { return get(MK) === 'off'; }
  function setMotion(on) { set(MK, on ? null : 'off'); try { root.document.documentElement.classList.toggle('jbot-still-faces', !on); } catch (e) {} BOTS.forEach(function (b) { b.motion(); }); }
  function reduced() { try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }

  /* ---------- 한 마리 = 상태 표시 하나(같은 상태를 여러 그림에 함께) ---------- */
  var BOTS = [];
  var CUR = { base: 'idle', over: '', why: '' };
  function cls() { return CUR.over || CUR.base; }
  var SUBS = [], LASTS = '';
  function paintAll() {
    BOTS.forEach(function (b) { b.paint(); });
    var s = cls(); if (s !== LASTS) { LASTS = s; SUBS.forEach(function (f) { try { f(s, CUR.why || s); } catch (e) {} }); }
  }

  function makeBot(el, look) {
    var doc = el.ownerDocument, vis = true, tmr = 0, gtm = 0, io = null;
    el.classList.add('jbot', 'live'); if (look) el.setAttribute('data-look', look);
    /* 평상시 몸 움직임도 그림마다 속도·시작점을 조금씩 다르게(기계적인 같은 박자 반복 없게) */
    el.style.setProperty('--fl', (3.6 + Math.random() * 1.8).toFixed(2) + 's'); el.style.setProperty('--fd', (-Math.random() * 4).toFixed(2) + 's');
    el.innerHTML = liveSvg(name());
    var B = {
      el: el,
      paint: function () {
        var s = cls(), k = 'st-' + s;
        STATES.forEach(function (x) { if (x !== s) el.classList.remove('st-' + x); });
        if (!el.classList.contains(k)) el.classList.add(k);
        el.setAttribute('data-st', s);
      },
      motion: function () {
        var mo = motionOff(), red = reduced(), off = mo || red;   // 기기 '동작 줄이기' = 몸 움직임은 멈추고 눈 깜빡임만(움직임 끄기 설정은 모두 멈춤)
        el.classList.toggle('still', off);
        el.classList.toggle('paused', !off && (!vis || doc.hidden));
        clearTimeout(tmr); tmr = 0; clearTimeout(gtm); gtm = 0;
        if (!mo && vis && !doc.hidden) { blinkLater(); if (!red) glanceLater(); }
      },
      alive: function () { return el.isConnected !== false && !!el.parentNode; },
      stop: function () { clearTimeout(tmr); tmr = 0; clearTimeout(gtm); gtm = 0; if (io) io.disconnect(); }
    };
    /* 눈동자: 2.5~7초 무작위로 바로 전과 다른 곳을 봄 */
    var GL = [[0, 0], [-2.4, 0.4], [2.4, 0], [-1.6, -1], [1.4, -0.8], [0, 0.6], [-2.6, 0.2], [2, 0.5]], gLast = 0;
    function glanceLater() {
      gtm = setTimeout(function () {
        if (!B.alive()) return B.stop();
        var k = gLast; while (k === gLast) k = Math.floor(Math.random() * GL.length); gLast = k;
        if (cls() === 'idle') { el.style.setProperty('--pt', (0.45 + Math.random() * 0.5).toFixed(2) + 's'); el.style.setProperty('--px', GL[k][0] + 'px'); el.style.setProperty('--py', GL[k][1] + 'px'); el.setAttribute('data-gl', String(k)); }
        glanceLater();
      }, 2500 + Math.random() * 4500);
    }
    /* 깜빡임: 3~5초 사이 무작위(같은 간격 반복 안 함 — 대표 12/12 '한눈에 보이게') */
    function blinkLater() {
      tmr = setTimeout(function () {
        if (!B.alive()) return B.stop();
        B.blink(); if (Math.random() < 0.18) setTimeout(B.blink, 260);   // 가끔 두 번 깜빡
        B.blinks = (B.blinks || 0) + 1; blinkLater();
      }, 3000 + Math.random() * 2000);
    }
    B.blink = function () { el.classList.add('blink'); setTimeout(function () { el.classList.remove('blink'); }, 140); };
    if (root.IntersectionObserver) {
      io = new root.IntersectionObserver(function (es) { es.forEach(function (e) { vis = e.isIntersecting; }); B.motion(); });
      io.observe(el);
    }
    /* ⑧ 누름 */
    el.addEventListener('pointerdown', function () { tap(B); });
    BOTS.push(B); B.paint(); B.motion();
    return B;
  }
  var TAPT = 0;
  function tap(B) {
    var el = B.el; el.classList.add('tap'); clearTimeout(TAPT);
    var s = cls(), soft = s === 'serious' || s === 'think' || s === 'alert' || s === 'voice';
    setTimeout(function () {
      el.classList.remove('tap');
      if (soft || motionOff() || reduced()) { B.blink(); return; }
      BOTS.forEach(function (b) { b.el.classList.add('smile'); });
      TAPT = setTimeout(function () { BOTS.forEach(function (b) { b.el.classList.remove('smile'); }); }, 700);
    }, 250);
  }
  if (root.document) root.document.addEventListener('visibilitychange', function () { BOTS = BOTS.filter(function (b) { return b.alive() || (b.stop(), false); }); BOTS.forEach(function (b) { b.motion(); }); });

  /* ---------- 상태 바꾸기(실제 작동에서만 부름) ---------- */
  var OT = 0, ST = { think: false, voice: false, input: false, serious: 0 };
  function base() {
    if (ST.voice) return 'voice';
    if (ST.think) return 'think';
    if (ST.input) return 'listen';
    if (ST.serious > Date.now()) return 'serious';
    return 'idle';
  }
  function upd() { CUR.base = base(); if (CUR.over && (CUR.base === 'think' || CUR.base === 'voice')) CUR.over = ''; paintAll(); }
  function over(s, ms, why) {
    clearTimeout(OT); CUR.over = s; CUR.why = why || s; paintAll();
    OT = setTimeout(function () { CUR.over = ''; CUR.why = ''; upd(); }, ms);
  }
  var API = {
    STATES: STATES, DEF: DEF, MAX: MAX, cleanName: cleanName, riskOf: riskOf, liveSvg: liveSvg, face: face, SYM: SYM, CSS: CSS,
    name: name, setName: setName, motionOff: motionOff, setMotion: setMotion,
    state: function () { return cls(); },
    /** 상태가 바뀔 때마다 f(상태, 이유) — 돌려받은 함수로 끊음 */
    onState: function (f) { if (typeof f !== 'function') return function () {}; SUBS.push(f); try { f(cls(), CUR.why || cls()); } catch (e) {} return function () { SUBS = SUBS.filter(function (x) { return x !== f; }); }; },
    /** 공용 setState(아래 typing·think·… 의 줄임) */
    setState: function (name, o) {
      o = o || {};
      switch (name) {
        case 'listen': return API.typing(o.on !== false);
        case 'voice': return API.voice(o.on !== false, o.lv);
        case 'think': return API.think(o.on !== false);
        case 'happy': case 'done': return API.answered(o.text || '', o.q || '');
        case 'alert': return API.news();
        case 'serious': return API.serious(o.ms);
        case 'idle': return API._reset();
      }
      return false;
    },
    /** ② 입력 중 */ typing: function (on) { if (ST.input === !!on) return; ST.input = !!on; if (on) { ST.serious = 0; CUR.over = ''; } upd(); },   // 글을 쓰기 시작하면 인사·완료 눈웃음보다 '듣는 표정'이 먼저
    /** ③ 음성 듣기(실제 듣는 동안만) · lv 0~1 말소리 세기(있을 때만) */
    voice: function (on, lv) { ST.voice = !!on; BOTS.forEach(function (b) { b.el.style.setProperty('--lv', on ? String(Math.max(0, Math.min(1, +lv || 0))) : '0'); }); upd(); },
    /** ④ 계산 중(답 준비 표시가 떠 있는 동안만) */ think: function (on) { if (ST.think === !!on) return; ST.think = !!on; if (on) ST.serious = 0; upd(); },
    /** ⑤·⑦ 답이 그려졌을 때: 위험·확인 필요 글이면 진지한 표정(웃지 않음), 아니면 한 번 눈웃음 뒤 1.6초에 평상시 */
    answered: function (text, q) {
      ST.think = false; ST.input = false;
      if (riskOf(text)) { ST.serious = Date.now() + 6000; clearTimeout(OT); CUR.over = ''; upd(); setTimeout(upd, 6100); return 'serious'; }
      ST.serious = 0; CUR.base = base();
      if (riskOf(q)) { clearTimeout(OT); CUR.over = ''; upd(); BOTS.forEach(function (b) { b.blink(); }); return 'calm'; }   // 위험을 묻는 질문엔 답이 순해도 웃지 않음(깜빡임만)
      over('happy', 1600, 'done'); return 'happy';
    },
    /** ⑦ 확인 필요(자료를 못 불러옴·오류) */ serious: function (ms) { ST.serious = Date.now() + (ms || 6000); upd(); setTimeout(upd, (ms || 6000) + 100); },
    /** ⑥ 새 소식(실제로 새로 들어온 것만) — 1~2번 움직이고 멈춤 */
    news: function () { if (ST.think || ST.voice || ST.input) return false; over('alert', 1900, 'news'); return true; },
    /** 아침 첫 접속 인사: 하루 한 번만 눈웃음(같은 인사 반복 안 함 — 글은 기존 오늘 톡·인사 그대로) */
    hello: function (day) { if (!day || get(HK) === day) return false; set(HK, day); if (ST.think || ST.input) return false; over('happy', 1600, 'hello'); return true; },
    /** 소식 id 중 이 기기에서 처음 보는 것이 있나(있으면 기억) */
    fresh: function (ids) {
      ids = (ids || []).filter(Boolean); if (!ids.length) return false;
      var old = []; try { old = JSON.parse(get(SK) || '[]') || []; } catch (e) { old = []; }
      var first = !get(SK), nw = ids.filter(function (x) { return old.indexOf(x) < 0; });
      if (!nw.length) return false;
      set(SK, JSON.stringify(old.concat(nw).slice(-80)));
      return !first;   // 처음 연 기기는 지난 소식을 '새 소식'으로 알리지 않음(기억만)
    },
    mount: mountBot,
    attach: attach,
    _reset: function () { ST = { think: false, voice: false, input: false, serious: 0 }; CUR = { base: 'idle', over: '', why: '' }; clearTimeout(OT); paintAll(); }
  };

  function css(doc) {
    if (doc.getElementById('jbotCss')) return;
    var s = doc.createElement('style'); s.id = 'jbotCss'; s.textContent = CSS; doc.head.appendChild(s);
    if (motionOff()) doc.documentElement.classList.add('jbot-still-faces');
    var d = doc.createElement('div'); d.innerHTML = SYM; doc.body.insertBefore(d.firstChild, doc.body.firstChild);
  }
  function mountBot(el, look) { css(el.ownerDocument); return makeBot(el, look); }

  /* ---------- 대화창에 붙이기: 입력줄 옆 작은 비서 + 첫 화면 큰 비서 + 실제 상태 연결 ---------- */
  function attach(o) {
    var doc = (o && o.doc) || root.document, chat = o && o.chat; if (!doc || !chat) return null;
    var NEWS = o.news === true, VOICE = o.voice === true;   // 1차(대표 12/11 15:15): 새 소식·음성 연결은 2차 PR 에서 켬
    var form = chat.querySelector('.gch-in'), input = chat.querySelector('#gcIn'), log = chat.querySelector('.gch-log');
    if (!form || !input || !log) return null;
    css(doc);
    var dock = doc.createElement('button'); dock.type = 'button'; dock.className = 'jbot-dock';
    var TIP = '비서 이름·움직임';
    dock.setAttribute('aria-label', name() + ' — ' + TIP); dock.title = TIP;
    form.insertBefore(dock, input);
    var D = mountBot(dock, 'r');
    /* 누르면 '비서 이름·움직임' 설정(o.onOpen, 대표 12/12 07:54). 글 쓰는 중엔 인사만 — 입력칸 포커스·키보드 유지 */
    function writing() { return !!String(input.value || '').trim(); }
    function opener(el) {
      el.title = TIP;
      el.addEventListener('click', function (e) { if (typeof o.onOpen !== 'function' || writing()) return; e.preventDefault(); setTimeout(function () { try { o.onOpen(); } catch (x) {} }, 260); });
    }
    dock.addEventListener('mousedown', function (e) { if (doc.activeElement === input) e.preventDefault(); });
    opener(dock);
    var hero = null, mini = null, meN = -1, waitAns = false, ready = false;
    /* 대화 속 얼굴은 가장 최근 비서 말 하나만 움직임(대표 12/12 07:51), 지난 얼굴은 멈춘 그림. 첫 화면은 큰 비서 */
    function heroRow() {
      var has = !!log.querySelector('.gb.me'), r = has ? null : log.querySelector('.arow');
      var cur = log.querySelector('.arow.hero');
      if (cur && cur !== r) { cur.classList.remove('hero'); var a0 = cur.querySelector('.av'); if (a0) a0.innerHTML = face(); }
      if (r && !r.classList.contains('hero')) {
        r.classList.add('hero'); var av = r.querySelector('.av');
        if (av) { var h = doc.createElement('span'); h.className = 'jbot-hero'; av.innerHTML = ''; av.appendChild(h); hero = mountBot(h, 'd'); opener(h); }
      }
      var last = null;
      if (!r) for (var c = log.lastElementChild; c; c = c.previousElementSibling) {
        if (c.classList && c.classList.contains('arow') && !c.classList.contains('cont')) { last = c; break; }
      }
      var m0 = log.querySelector('.av > .jbot-mini'), m0r = m0 && m0.closest('.arow');
      if (m0 && m0r !== last) { m0.parentNode.innerHTML = face(); mini = null; }
      if (last && !(m0 && m0r === last)) {
        var av2 = last.querySelector('.av');
        if (av2) { var mm = doc.createElement('span'); mm.className = 'jbot-mini'; av2.innerHTML = ''; av2.appendChild(mm); mini = mountBot(mm, 'd'); opener(mm); }
      }
      BOTS = BOTS.filter(function (b) { return b.alive() || (b.stop(), false); });
    }
    function textAfterMe() {
      var mes = log.querySelectorAll('.gb.me'), me = mes[mes.length - 1]; if (!me) return '';
      var t = '', n = me.nextElementSibling;
      while (n) { if (!/\bafb\b|\bqs2\b|gfb/.test(n.className || '')) t += ' ' + (n.innerText != null ? n.innerText : n.textContent); n = n.nextElementSibling; }
      return t;
    }
    function newsIds() {
      var out = []; Array.prototype.forEach.call(log.querySelectorAll('.gb.bot.am,.gb.bot.om'), function (b) {
        var r = b.closest('[data-id]'); if (r) out.push(r.getAttribute('data-id'));
      });
      return out;
    }
    function scan() {
      heroRow();
      var typ = !!log.querySelector('.atyp,.gtyping');
      var n = log.querySelectorAll('.gb.me').length;
      if (meN >= 0 && n > meN) { waitAns = true; API.typing(false); }   // 방금 보냄(입력칸은 비워짐)
      if (n < meN) waitAns = false;                    // 대화 지움
      meN = n;
      API.think(typ);
      if (waitAns && !typ) {
        var mes = log.querySelectorAll('.gb.me'), me = mes[mes.length - 1], nx = me && me.nextElementSibling;
        if (nx) { waitAns = false; API.answered(textAfterMe(), me.innerText != null ? me.innerText : me.textContent); }
      }
      if (NEWS && ready && API.fresh(newsIds())) API.news();
    }
    var mo = root.MutationObserver ? new root.MutationObserver(scan) : null;
    if (mo) mo.observe(log, { childList: true });
    scan();
    /* ② 입력 중 */
    function inp() { API.typing(doc.activeElement === input && !!String(input.value || '').trim()); }
    input.addEventListener('input', inp); input.addEventListener('focus', inp); input.addEventListener('blur', function () { API.typing(false); });
    form.addEventListener('submit', function () { API.typing(false); });
    /* ③ voice.js 마이크(.jv-mic.on)를 따라감(새 권한 없음). 받아 적은 글이 늘 때만 파동을 잠깐 키움 */
    var vT = 0, vLen = 0, vWas = false;
    function micOn() { var m = form.querySelector('.jv-mic'); return !!(m && m.classList.contains('on')); }
    function vChk() {
      var on = micOn(); if (on === vWas) return; vWas = on;   // 마이크 상태가 실제로 바뀔 때만(다른 표시 바뀜에는 반응 안 함)
      API.voice(on, 0); vLen = String(input.value || '').length;
      clearInterval(vT); vT = 0;
      if (on) vT = setInterval(function () {
        if (!micOn()) { clearInterval(vT); vT = 0; API.voice(false); return; }
        var l = String(input.value || '').length; API.voice(true, l > vLen ? 1 : 0); vLen = l;
      }, 180);
    }
    if (VOICE && root.MutationObserver) new root.MutationObserver(vChk).observe(form, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
    return {
      dock: dock, bot: D, hero: function () { return hero; }, mini: function () { return mini; }, scan: scan,
      ready: function (day) {   // 첫 화면 뒤 한 번: 아침 인사(하루 한 번) → 처음 들어온 소식 표시
        ready = true; if (!NEWS) return { hello: false, news: false };
        var hi = API.hello(day), nw = API.fresh(newsIds());
        if (nw) setTimeout(function () { API.news(); }, hi ? 1800 : 0);
        return { hello: hi, news: nw };
      },
      rename: function () { var n = name(); dock.setAttribute('aria-label', n + ' — ' + TIP); BOTS.forEach(function (b) { var s = b.el.querySelector('svg'); if (s) s.setAttribute('aria-label', n); }); }
    };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_BOT = API;
})(typeof window !== 'undefined' ? window : globalThis);
