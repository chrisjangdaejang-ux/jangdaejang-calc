/* 집예보 하단 탭(휴대폰·PC 공통): 홈 · 지도 · [내 비서] · 내 집 · 전체 (5개를 넘기지 않음)
   대표 결정(2026-12-07 18:35 'AI 비서 톡을 찾기 어렵다 → 홈페이지 안에 두되 어디서든 한 번에'): 가운데 칸을 '내 비서'로 고정(보라 동그라미로 살짝 강조) +
   오늘 안 읽은 비서 톡 수 빨간 배지(이 기기 안 기록 기준 — 서버로 보내지 않음, 0이면 없음). '미래가치'는 '전체'(all/) 맨 위 큰 칸·홈 바로가기 첫 줄로 옮김
   (단지 상세·비교 화면의 미래가치 링크는 그대로 — tools/tabbar-test.js 가 미래가치로 가는 길 3곳 이상을 확인).
   내 비서는 아직 일반 공개 전(assets/config.js ASSISTANT_ENABLED=false — 공개는 대표 승인): 켜졌거나 이 기기 미리 보기(jdj_assistant_preview)일 때만
   가운데가 '내 비서'이고, 그 전에는 가운데가 예전처럼 '미래가치'(value/ 모음 화면)예요 — 준비 중 화면으로 가는 칸을 모두에게 보이지 않게.
   UI/UX 1차 개편(대표 승인 2026-11-30, engine #49 계획서 4장): '고민 찾기'는 모든 화면 머리줄 오른쪽 '찾기' 버튼(돋보기)으로 — 누르면 첫 화면 찾기 칸(./#q, 길잡이가 켜지면 solve/)으로.
   <script src="assets/tabbar.js?v=11" defer></script> 만 넣으면 휴대폰은 화면 맨 아래, PC(1024px 이상)는 왼쪽 세로 메뉴가 된다(지금 화면 탭은 보라).
   PC 세로 메뉴(#49 ③, 계획서 '왼쪽 세로 메뉴(접기 가능)'): 1024~1279px은 좁은 줄(그림 위 글자, 76px), 1280px 이상은 넓은 메뉴(200px)이고
   맨 아래 '메뉴 접기'로 좁은 줄로 바꿀 수 있다(이 기기에만 기억 — localStorage jdj_side_c). 본문은 body 왼쪽 여백만큼 오른쪽으로 비켜난다.
   머리줄 '찾기'는 PC에서 검색창 모양(돋보기 + '단지·고민 찾기')으로 넓힌다 — 누르면 휴대폰과 같은 곳으로 간다.
   본문이 탭에 가리지 않게 body 아래 여백을 탭 높이만큼 더한다. 지도 화면은 body.jm-full 로 여백 대신 지도 높이에서 뺀다. */
(function () {
  'use strict';
  /* 밝은 화면만(대표 12/7 '밝은색 바탕으로'): 모든 화면에 color-scheme 'only light' — 휴대폰 어두운 모드·삼성 인터넷 강제 어둡게에도 밝게 */
  try { if (!document.querySelector('meta[name="color-scheme"]')) { const cm = document.createElement('meta'); cm.name = 'color-scheme'; cm.content = 'only light'; document.head.appendChild(cm); } } catch (e) {}
  /* 비서 화면 예전 판 바꾸기(대표 12/7 12:24 '바탕색만 바뀌고 나머지는 그대로'): 휴대폰에 예전 비서 화면(HTML)이 남아 있으면 — 새 판에는 jdj-asst-v 표시가 있음 —
     기기 안 보관본(캐시)에서 비서(assistant) 화면만 지우고 서비스 워커를 새로 받은 뒤 한 번 새로 불러와요(같은 탭에서 한 번만, 알림 구독은 그대로) */
  try {
    if (/\/assistant\/$/.test(location.pathname) && !document.querySelector('meta[name="jdj-asst-v"]') && !sessionStorage.getItem('jdjAsstFix')) {
      sessionStorage.setItem('jdjAsstFix', '1');
      const go = () => { const q = new URLSearchParams(location.search); q.set('r', String(Date.now())); location.replace(location.pathname + '?' + q.toString() + location.hash); };
      const wipe = (window.caches ? caches.keys().then(ks => Promise.all(ks.map(k => caches.open(k).then(c => c.keys().then(rs => Promise.all(rs.filter(r => /\/assistant\/(index\.html)?$/.test(new URL(r.url).pathname)).map(r => c.delete(r)))))))) : Promise.resolve());
      const upd = navigator.serviceWorker && navigator.serviceWorker.getRegistration ? navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => null) : Promise.resolve();
      Promise.race([Promise.all([wipe, upd]), new Promise(r => setTimeout(r, 2500))]).then(go, go);
    }
  } catch (e) {}
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }, R = ''; if (typeof window !== 'undefined') { window.JDJ_BASE = b; if (R && window.fetch && !window.JDJ_R2 && typeof location !== 'undefined' && /^(chrisjangdaejang-ux\.github\.io|(www\.)?zipyebo\.com)$/.test(location.hostname)) (function (F, P, n) { var off = false; try { off = sessionStorage.getItem('jdj_r2_off') === '1'; } catch (e) {} var bad = function () { if (++n >= 2 && !off) { off = true; try { sessionStorage.setItem('jdj_r2_off', '1'); } catch (e) {} } }; window.JDJ_R2 = { base: R, from: P, off: function () { return off; } }; window.fetch = function (u, o) { var a = ''; try { if (!off && (typeof u === 'string' || u instanceof URL)) a = new URL(u, location.href).href; } catch (e) {} if (a.indexOf(P + 'data/') !== 0) return F.apply(window, arguments); var bk = function () { return F.call(window, a, o); }; return F.call(window, R + a.slice(P.length), o).then(function (x) { if (x.ok) return x; if (x.status !== 404) bad(); return bk(); }, function (e) { if (o && o.signal && o.signal.aborted) throw e; bad(); return bk(); }); }; })(window.fetch, new URL(b.DATA, location.href).href, 0); } return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  if (typeof document === 'undefined' || document.querySelector('.jtab')) return;
  var B = JB.SITE;
  /* 길잡이 켜짐: assets/config.js GUIDE_ENABLED 와 같은 값(설정 파일을 싣지 않는 화면 — 세금·청약·내 집 마련 등 — 도 같게. tools/guide-test.js 가 두 값을 대조) */
  var GUIDE_LIVE = true;
  function gon() { try { var S = window.JDJ_SITE; return (S ? S.GUIDE_ENABLED === true : GUIDE_LIVE) || localStorage.getItem('jdj_guide_preview') === '1'; } catch (e) { return GUIDE_LIVE; } }
  /* 내 비서 켜짐: assets/config.js ASSISTANT_ENABLED 와 같은 값(tools/tabbar-test.js 가 대조) 또는 이 기기 미리 보기(운영자 미리 보기 주소로 한 번 열면 켜짐) */
  var ASSIST_LIVE = true;
  function aon() { try { var S = window.JDJ_SITE; return (S ? S.ASSISTANT_ENABLED === true : ASSIST_LIVE) || localStorage.getItem('jdj_assistant_preview') === '1'; } catch (e) { return ASSIST_LIVE; } }
  var MID_ASST = ['assistant/', '내 비서', '<path d="M5 4.5h14a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-6.5L8 20.5V17H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z"/><path d="m12 7.6.95 2.15 2.15.95-2.15.95-.95 2.15-.95-2.15-2.15-.95 2.15-.95z"/>', 'tab_asst'];
  var MID_VALUE = ['value/', '미래가치', '<path d="M3.5 17.5 9 12l3.5 3.5L20 8"/><path d="M14.5 8H20v5.5"/>', 'tab_value'];
  var T = [
    ['', '홈', '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>', 'tab_home'],
    ['map/', '지도', '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>', 'tab_map'],
    MID_VALUE,   // 가운데 칸 — start() 에서 내 비서가 켜져 있으면 MID_ASST 로 바꿔요
    ['mine/', '내 집', '<path d="M6.5 4h11a1.5 1.5 0 0 1 1.5 1.5V20l-7-3.6L5 20V5.5A1.5 1.5 0 0 1 6.5 4z"/><path d="M12 13s-2.4-1.5-2.4-3a1.3 1.3 0 0 1 2.4-.6 1.3 1.3 0 0 1 2.4.6c0 1.5-2.4 3-2.4 3z"/>', 'tab_mine'],
    ['all/', '전체', '<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>', 'tab_all']
  ];
  /* '내 비서' 새 소식 배지 — 오늘(한국 시각) 비서 톡 중 아직 안 본 것의 수. 이 기기 안 기록만 봐요(서버 전송 없음):
     ① 대화 줄(localStorage jdj_asst_thread)에 오늘 쌓인 비서 메시지 중 마지막으로 내 비서를 본 때(jdj_asst_seen) 뒤의 것
     ② 휴대폰 알림으로 와서 아직 대화 줄에 안 옮긴 것(IndexedDB jdj_asst/kv/inbox) 중 오늘 것
     ③ 둘 다 0인데 내 비서를 써 본 기기이고 오늘(아침 6시 이후) 아직 안 열었으면 '오늘 아침 소식' 한 묶음 = 1
     내 비서 화면에서는 본 때를 적고 배지를 지워요. 다른 탭에서 대화가 바뀌거나 화면으로 돌아오면 다시 셉니다. */
  var SEEN = 'jdj_asst_seen';
  function kday(now) { var k = now + 9 * 36e5; return { start: k - (k % 864e5) - 9 * 36e5, h: Math.floor((k % 864e5) / 36e5) }; }
  function seenAt(log) {
    var v = 0; try { v = +localStorage.getItem(SEEN) || 0; } catch (e) {}
    if (!v) log.forEach(function (m) { if (m && +m.at > v) v = +m.at; });   // 처음(배지 생기기 전 기록): 대화 줄에 있는 건 본 것으로
    return v;
  }
  function inbox(cb) {
    try {
      if (!window.indexedDB) return cb([]);
      var rq = indexedDB.open('jdj_asst', 1), done = false, fin = function (a) { if (!done) { done = true; cb(a); } };
      rq.onupgradeneeded = function () { try { rq.result.createObjectStore('kv'); } catch (e) {} };
      rq.onsuccess = function () { try { var db = rq.result, g = db.transaction('kv', 'readonly').objectStore('kv').get('inbox'); g.onsuccess = function () { db.close(); fin(Array.isArray(g.result) ? g.result : []); }; g.onerror = function () { db.close(); fin([]); }; } catch (e) { fin([]); } };
      rq.onerror = function () { fin([]); };
      setTimeout(function () { fin([]); }, 1500);
    } catch (e) { cb([]); }
  }
  function asstCount(cb) {
    var log = []; try { var j = JSON.parse(localStorage.getItem('jdj_asst_thread') || 'null'); log = j && Array.isArray(j.log) ? j.log : []; } catch (e) {}
    var now = Date.now(), d = kday(now), s = seenAt(log);
    var n = log.filter(function (m) { return m && m.who === 'bot' && !m.qrow && !m.typing && +m.at >= d.start && +m.at > s && +m.at <= now + 6e4; }).length;
    inbox(function (a) {
      n += a.filter(function (x) { var t = +(x && x.t) || 0; return t >= d.start && t > s; }).length;
      if (!n && log.length && s < d.start && d.h >= 6) n = 1;
      cb(Math.min(n, 99));
    });
  }
  function badge(a, here) {
    if (!a) return;
    var b = a.querySelector('.jt-b');
    function show(n) { b.hidden = !n; b.textContent = n > 9 ? '9+' : String(n || ''); a.setAttribute('aria-label', '내 비서' + (n ? ', 안 읽은 새 소식 ' + n + '개' : '')); }
    function mark() { try { localStorage.setItem(SEEN, String(Date.now())); } catch (e) {} show(0); }
    function upd() { if (here) mark(); else asstCount(show); }
    upd();
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') upd(); else if (here) mark(); });
    window.addEventListener('pagehide', function () { if (here) mark(); });
    window.addEventListener('storage', function (e) { if (!here && (e.key === 'jdj_asst_thread' || e.key === SEEN)) upd(); });
  }
  function start() {
    if (/[?&]embed=1(&|$)/.test(location.search) && window.top !== window) return;   // 다른 화면 위 상담 창(iframe) 안에서는 탭·머리줄을 만들지 않음
    /* 12/18 engine #410: 모든 화면에 '알려주세요'(고객 제보)·닉네임 공용 스크립트 — 한 번만, 늦게 불러 첫 화면을 막지 않음 */
    try { if (!window.JDJ_REPORT && !document.getElementById('jrp-js')) { var rs = document.createElement('script'); rs.id = 'jrp-js'; rs.src = JB.SITE + 'assets/report.js?v=9'; rs.defer = true; document.head.appendChild(rs); } } catch (e) {}
    try { if (!window.JDJ_TFIT && !document.getElementById('jtf-js')) { var tf = document.createElement('script'); tf.id = 'jtf-js'; tf.src = JB.SITE + 'assets/table-fit.js?v=1'; tf.defer = true; document.head.appendChild(tf); } } catch (e) {}   // 휴대폰 표: 숫자 중간 끊김 막기·옆으로 밀기 안내(calc #481 B04)
    var ASST = aon();
    if (ASST) T[2] = MID_ASST;
    var p = location.pathname.replace(/index\.html$/, ''), cur = '';
    T.forEach(function (t) { if (t[0] && p.indexOf(B + t[0]) === 0) cur = t[0]; });
    var rel = p.slice(B.length);
    if (!cur && /^(value|factors|track|rank|temp|guide\/method|guide\/terms)\//.test(rel)) cur = ASST ? 'all/' : 'value/';   // 미래가치 모음 화면에 든 화면(내 비서가 가운데면 미래가치는 '전체' 안)
    if (!cur && /^ask\//.test(rel)) cur = 'all/';   // 단지 비교는 '전체' 안의 화면
    if (!cur && p !== B) cur = '-';
    var st = document.createElement('style');
    st.textContent = '.jtab{position:fixed;left:0;right:0;bottom:0;z-index:60;display:flex;justify-content:center;background:rgba(255,255,255,.97);border-top:1px solid var(--line,#E1E8E5);padding:0 0 env(safe-area-inset-bottom);backdrop-filter:saturate(1.4) blur(8px)}' +
      '.jtab nav{display:flex;width:100%;max-width:560px}' +
      '.jtab a{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:58px;color:var(--text-sub,#4A5E63);text-decoration:none;font-size:12.5px;font-weight:700;white-space:nowrap}.jtab a:focus-visible{outline:3px solid var(--brand,#087F60);outline-offset:-3px;border-radius:10px}' +
      '.jtab a svg{width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
      '.jtab a.on{color:var(--brand-strong,#096F55)}.jtab a.on svg{stroke:var(--brand,#087F60);stroke-width:2.3}' +
      /* 가운데 '내 비서': 브랜드 진한 민트 동그라미(CSS 변수 전환 지원) + 안 읽은 톡 수 배지 */
      '.jtab a.jt-c{justify-content:flex-end;padding-bottom:8px}.jtab .jt-o{position:relative;display:flex;align-items:center;justify-content:center;width:48px;height:48px;margin-top:-22px;border-radius:50%;background:#4338CA;background:var(--jtab-acc,var(--brand,#087F60));box-shadow:0 0 0 4px #fff,0 6px 14px rgba(8,127,96,.28)}' +
      '.jtab .jt-o svg{width:25px;height:25px;stroke:#fff;stroke-width:2}.jtab a.jt-c.on .jt-o{background:var(--brand-strong,#096F55);box-shadow:0 0 0 4px #fff,0 0 0 6px var(--brand-line,#B8DDD0),0 6px 14px rgba(8,127,96,.28)}.jtab a.jt-c:active .jt-o{transform:scale(.95)}' +
      /* 내 비서 화면 안(jt-here): 이미 와 있으니 동그라미를 줄 안에 납작하게 — 바로 위 입력 칸을 가리지 않게 */
      '@media(max-width:1023px){.jtab.jt-here .jt-o{width:31px;height:31px;margin-top:0;box-shadow:none}.jtab.jt-here a.jt-c.on .jt-o{box-shadow:0 0 0 3px var(--brand-line,#B8DDD0)}.jtab.jt-here .jt-o svg{width:19px;height:19px}}' +
      '.jtab .jt-b{position:absolute;top:-5px;right:-9px;box-sizing:border-box;min-width:21px;height:21px;padding:0 5px;border:2px solid #fff;border-radius:11px;background:#E5484D;background:var(--up,#C92A2A);color:#fff;font-size:12px;font-style:normal;font-weight:800;line-height:17px;text-align:center;letter-spacing:-.2px}.jtab .jt-b[hidden]{display:none}' +
      'body.jtab-pad{padding-bottom:calc(58px + env(safe-area-inset-bottom))}' +
      '.jdjpwa{bottom:calc(70px + env(safe-area-inset-bottom))!important}' +
      '.jside-t{display:none}@media print{.jtab{display:none}}' +
      /* 머리줄 '찾기'(통합 검색 입구): 누르는 칸 44px, 휴대폰은 돋보기만, PC는 글자 함께 */
      '.jtop-s>.brand{margin-right:auto}.jtop-s>.badge{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.jsrch{flex:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:44px;min-height:44px;margin:-4px -6px -4px 0;padding:0 10px;border-radius:12px;color:var(--sub,#32464B);text-decoration:none;font-size:15px;font-weight:700}' +
      '.jsrch svg{width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round}.jsrch span{position:absolute;left:-9999px}.jsrch:hover{background:var(--surface-muted,#F1F5F3)}.jsrch:focus-visible{outline:3px solid var(--brand,#087F60);outline-offset:-3px}' +
      '@media(max-width:400px){.jtop-s{gap:8px}.jtop-s .jdj-right{gap:4px}}@media(min-width:1024px){.jsrch{margin-right:0;padding:0 14px;background:var(--surface-muted,#F1F5F3)}.jsrch span{position:static}.jsrch svg{width:18px;height:18px}}@media print{.jsrch{display:none}}' +
      /* PC(1024px 이상): 아래 탭 대신 왼쪽 세로 메뉴. --jsw = 메뉴 폭(본문 왼쪽 여백과 같음) */
      '@media(min-width:1024px){:root{--jsw:76px}.jtab{top:0;bottom:0;right:auto;width:var(--jsw);flex-direction:column;justify-content:flex-start;padding:12px 8px;background:var(--surface,#fff);border-top:0;border-right:1px solid var(--line,#E1E8E5);backdrop-filter:none;z-index:45;overflow-y:auto;overscroll-behavior:contain}' +
      '.jtab nav{flex-direction:column;max-width:none;gap:4px}.jtab a{flex:none;min-height:60px;padding:6px 2px;border-radius:12px;font-size:12.5px;gap:4px}' +
      '.jtab a svg{width:22px;height:22px}.jtab a:hover{background:var(--surface-muted,#F1F5F3)}.jtab a.on{background:var(--brand-soft,#E5F5EF);color:var(--brand-strong,#096F55);box-shadow:inset 3px 0 0 var(--brand,#087F60)}' +
      '.jtab a.jt-c{justify-content:center;padding-bottom:6px}.jtab .jt-o{width:34px;height:34px;margin:0;box-shadow:none}.jtab a.jt-c.on .jt-o{box-shadow:none}.jtab .jt-o svg{width:20px;height:20px}.jtab .jt-b{top:-6px;right:-10px}' +
            'body.jtab-pad,body.jm-full{padding-bottom:0;padding-left:var(--jsw)}.jdjpwa{bottom:16px!important}' +
      '.jsrch{min-width:240px;justify-content:flex-start;gap:8px;padding:0 16px;border:1px solid var(--line,#E1E8E5);border-radius:999px;background:var(--surface-muted,#F1F5F3);color:var(--text-sub,#4A5E63);font-weight:500}.jsrch:hover{background:var(--brand-soft,#E5F5EF);border-color:var(--brand-line,#B8DDD0)}}' +
      '@media(min-width:1280px){:root{--jsw:200px}.jtab{padding:12px}.jtab a{flex-direction:row;justify-content:flex-start;min-height:48px;padding:0 14px;gap:12px;font-size:15.5px}' +
      '.jside-t{display:flex;align-items:center;gap:10px;margin-top:auto;min-height:44px;padding:0 14px;border:0;border-radius:12px;background:none;color:var(--text-sub,#4A5E63);font:inherit;font-size:14px;font-weight:700;cursor:pointer;text-align:left}' +
      '.jside-t:hover{background:var(--surface-muted,#F1F5F3)}.jside-t:focus-visible{outline:3px solid var(--brand,#087F60);outline-offset:-3px}.jside-t svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}' +
      '.jtab a.jt-c{justify-content:flex-start;padding:0 8px}.jtab .jt-o{width:32px;height:32px}' +
      'html.jside-c .jtab a.jt-c{justify-content:center;padding:6px 2px}html.jside-c{--jsw:76px}html.jside-c .jtab{padding:12px 8px}html.jside-c .jtab a{flex-direction:column;justify-content:center;min-height:60px;padding:6px 2px;gap:4px;font-size:12.5px}' +
      'html.jside-c .jside-t{justify-content:center;padding:0}html.jside-c .jside-t span{position:absolute;left:-9999px}html.jside-c .jside-t svg{transform:scaleX(-1)}}' +
      '@media print{.jtab{display:none}body.jtab-pad,body.jm-full{padding-bottom:0;padding-left:0}}';
    document.head.appendChild(st);
    var w = document.createElement('div'); w.className = 'jtab' + (ASST && cur === MID_ASST[0] ? ' jt-here' : '');
    w.innerHTML = '<nav aria-label="주요 화면">' + T.map(function (t) {
      var on = t[0] === cur, c = t === MID_ASST, ic = '<svg viewBox="0 0 24 24" aria-hidden="true">' + t[2] + '</svg>';
      return '<a href="' + B + t[0] + '" data-track="' + t[3] + '"' + (on || c ? ' class="' + (c ? 'jt-c' : '') + (on ? (c ? ' on' : 'on') : '') + '"' : '') + (on ? ' aria-current="page"' : '') + '>' + (c ? '<span class="jt-o">' + ic + '<i class="jt-b" hidden></i></span>' : ic) + t[1] + '</a>';
    }).join('') + '</nav>' +
      '<button type="button" class="jside-t" data-track="side_toggle"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 7-5 5 5 5"/><path d="M19 5v14"/></svg><span>메뉴 접기</span></button>';
    document.body.appendChild(w);
    if (ASST) badge(w.querySelector('a.jt-c'), cur === MID_ASST[0]);
    /* PC 넓은 화면: 메뉴 접기·펼치기(이 기기에만 기억) */
    var R = document.documentElement, tg = w.querySelector('.jside-t');
    function side(c) { R.classList.toggle('jside-c', c); tg.setAttribute('aria-expanded', c ? 'false' : 'true'); tg.setAttribute('aria-label', c ? '메뉴 펼치기' : '메뉴 접기'); tg.querySelector('span').textContent = c ? '메뉴 펼치기' : '메뉴 접기'; }
    var sc = false; try { sc = localStorage.getItem('jdj_side_c') === '1'; } catch (e) {}
    side(sc);
    tg.addEventListener('click', function () { var c = !R.classList.contains('jside-c'); side(c); try { localStorage.setItem('jdj_side_c', c ? '1' : '0'); } catch (e) {}
      /* 본문 폭이 바뀌므로 지도(map/ 의 resize → MAP.relayout)·그래프가 크기를 다시 재게 창 크기 바뀜 알림 */
      try { window.dispatchEvent(new Event('resize')); } catch (e) {} });
    /* 첫 화면은 맨 위 찾기 칸이 이미 있고, 지도는 머리줄이 꽉 차 있어 넣지 않음 */
    var hd = document.querySelector('header.top');
    if (hd && p !== B && !document.body.classList.contains('jm-full') && !hd.querySelector('.jsrch')) {
      var a = document.createElement('a');
      a.className = 'jsrch'; a.href = gon() ? B + 'solve/' : B + '#q'; a.setAttribute('data-track', 'top_search'); a.setAttribute('aria-label', '단지·고민 찾기');
      a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg><span>단지·고민 찾기</span>';
      hd.classList.add('jtop-s'); hd.appendChild(a);
    }
    if (!document.body.classList.contains('jm-full')) document.body.classList.add('jtab-pad');
    if (gon() && p !== B && !/^solve\//.test(rel) && !document.documentElement.hasAttribute('data-no-ai-top')) aiTop(hd, rel);   // 화면 안에 이미 대화창이 있으면(data-no-ai-top) 맨 위 질문 칸·옆 창을 만들지 않음 — 질문창 하나로
  }
  /* 모든 주요 화면 맨 위 'AI 상담'(대표 지시 2026-12-03, engine #49): 머리줄 바로 아래 질문 칸 → 같은 화면 위에 상담 창(길잡이 대화 solve/?chat=1)을 띄움.
     휴대폰은 전체 화면 시트, PC(1024px 이상)는 오른쪽 패널. 닫으면 보던 화면·스크롤·입력값이 그대로(새 화면으로 넘어가지 않음).
     답의 숫자는 늘 집예보 계산기 결과(길잡이 규칙 엔진 — AI_ENABLED 이면 못 알아들은 문장만 AI 가 해석). 대화의 '자세히 보기'·계산기 단추는 창 밖(이 탭)에서 열림.
     기존 직접 입력·메뉴는 그대로 둠(대체하지 않음). 지도는 머리줄이 꽉 차 있어 질문 칸 대신 머리줄 단추로. 길잡이가 꺼져 있으면 아무것도 만들지 않음. */
  function aiTop(hd, rel) {
    var map = document.body.classList.contains('jm-full'), sb = hd && hd.querySelector('.jsrch');
    var st = document.createElement('style');
    st.textContent = '.jai{display:flex;align-items:center;gap:8px;max-width:960px;margin:10px auto 0;padding:0 16px}' +
      '.jai form{flex:1;display:flex;align-items:center;gap:8px;min-width:0;min-height:52px;padding:4px 4px 4px 14px;border:1.5px solid var(--brand-line,#B8DDD0);border-radius:16px;background:var(--surface,#fff);box-shadow:0 2px 10px rgba(8,127,96,.06)}' +
      '.jai form:focus-within{border-color:var(--brand,#087F60)}.jai svg{flex:none;width:20px;height:20px;stroke:var(--brand,#087F60);fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
      '.jai input{flex:1;min-width:0;min-height:44px;border:0;outline:0;font:inherit;font-size:16px;color:var(--text,#192D32);background:none}.jai input::placeholder{color:var(--text-sub,#4A5E63)}' +
      '.jai button{flex:none;min-height:44px;min-width:44px;padding:0 16px;border:0;border-radius:12px;background:var(--brand,#087F60);color:#fff;font:inherit;font-size:15px;font-weight:800;cursor:pointer}.jai button:hover{background:var(--brand-strong,#096F55)}.jai button:focus-visible,.jaip-x:focus-visible{outline:3px solid var(--brand,#087F60);outline-offset:2px}' +
      '@media(max-width:400px){.jai{padding:0 12px}.jai button{padding:0 12px}}@media print{.jai,.jaip{display:none!important}}' +
      '.jaip{position:fixed;inset:0;z-index:90;display:flex;flex-direction:column;background:var(--surface,#fff)}.jaip[hidden]{display:none}' +
      '.jaip-h{flex:none;display:flex;align-items:center;gap:8px;min-height:52px;padding:0 6px 0 16px;border-bottom:1px solid var(--line,#E1E8E5);padding-top:env(safe-area-inset-top)}.jaip-h b{flex:1;font-size:16px;font-weight:900;color:var(--text,#192D32)}' +
      '.jaip-x{min-width:44px;min-height:44px;border:0;border-radius:12px;background:none;color:var(--sub,#32464B);font-size:24px;line-height:1;cursor:pointer}.jaip-x:hover{background:var(--surface-muted,#F1F5F3)}' +
      '.jaip iframe{flex:1;width:100%;border:0}.jai-bg{display:none}html.jai-lock,html.jai-lock body{overflow:hidden}' +
      '@media(min-width:1024px){.jaip{left:auto;width:440px;border-left:1px solid var(--line,#E1E8E5);box-shadow:-8px 0 30px rgba(25,45,50,.12)}html.jai-lock,html.jai-lock body{overflow:auto}}';
    document.head.appendChild(st);
    var P = null, fr = null;
    function close(back) { if (!P || P.hidden) return; P.hidden = true; document.documentElement.classList.remove('jai-lock'); if (back !== false && history.state && history.state.jai) { P._ign = true; history.back(); } if (P._from && P._from.focus) try { P._from.focus({ preventScroll: true }); } catch (e) {} }   // 닫아도 보던 자리 그대로(스크롤 이동 없음)
    function open(text, from) {
      /* 내 비서가 켜져 있으면 질문은 내 비서(실제 AI)로 바로 — 길잡이 규칙 대화창 대신(대표 12/15 10:30) */
      var S1 = window.JDJ_SITE || {};
      if (S1.ASSISTANT_ENABLED === true) { location.href = B + MID_ASST[0] + (text ? '?q=' + encodeURIComponent(String(text).slice(0, 200)) : ''); return; }
      try { if (text) sessionStorage.setItem('jdj_guide_chat_in', text); } catch (e) {}
      if (!P) {
        P = document.createElement('div'); P.className = 'jaip'; P.setAttribute('role', 'dialog'); P.setAttribute('aria-modal', 'true'); P.setAttribute('aria-label', '집예보 상담');
        P.innerHTML = '<div class="jaip-h"><b>집예보 상담</b><button type="button" class="jaip-x" aria-label="상담 닫기" data-track="ai_top_close">×</button></div>';
        document.body.appendChild(P);
        P.querySelector('.jaip-x').addEventListener('click', function () { close(); });
        P.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
        window.addEventListener('popstate', function () { if (P._ign) { P._ign = false; return; } close(false); });   // 뒤로 가기 = 상담 창 닫기(닫기 단추가 부른 back 은 건너뜀)
      }
      if (!fr || text) {
        if (fr) fr.remove();
        fr = document.createElement('iframe'); fr.title = '집예보 상담 대화'; fr.setAttribute('allow', 'microphone; autoplay');
        fr.src = B + 'solve/?chat=1&embed=1&from=' + encodeURIComponent((rel.split('/')[0] || 'home').slice(0, 20));
        P.appendChild(fr);
      }
      P._from = from; P.hidden = false; document.documentElement.classList.add('jai-lock');
      try { history.pushState({ jai: 1 }, ''); } catch (e) {}
      P.querySelector('.jaip-x').focus();
    }
    window.JDJ_AI_TOP = { open: open, close: close };
    if (map) {   // 지도: 머리줄 단추가 상담 창을 엶
      if (!hd) return;
      var mb = document.createElement('button'); mb.type = 'button'; mb.className = 'jsrch jai-map'; mb.setAttribute('aria-label', '집예보에 물어보기'); mb.setAttribute('data-track', 'ai_top_map');
      mb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 13.8 9l5.7 1.8-5.7 1.9L12 18.5l-1.8-5.8L4.5 10.8 10.2 9z"/></svg><span>물어보기</span>';
      mb.style.cssText = 'border:0;background:none;cursor:pointer;font:inherit;color:#4338CA';
      hd.classList.add('jtop-s'); hd.appendChild(mb); mb.addEventListener('click', function () { open('', mb); });
      return;
    }
    if (sb) sb.remove();   // 질문 칸이 머리줄 바로 아래에 있으니 머리줄 '찾기'는 하나로(단지 이름도 이 칸에서)
    var w = document.createElement('div'); w.className = 'jai';
    w.innerHTML = '<form role="search" novalidate><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 13.8 9l5.7 1.8-5.7 1.9L12 18.5l-1.8-5.8L4.5 10.8 10.2 9z"/></svg>' +
      '<label for="jaiQ" style="position:absolute;left:-9999px">집예보에 물어보기</label><input id="jaiQ" type="search" enterkeyhint="send" autocomplete="off" placeholder="' + (window.matchMedia && matchMedia('(max-width:599px)').matches ? '집예보 비서에게 무엇이든 물어보세요' : '집예보 비서에게 무엇이든 물어보세요 · 예: 현금 3억, 연봉 7천이면 얼마짜리 집까지?') + '">' +
      '<button type="submit" data-track="ai_top_ask">물어보기</button></form>';
    function place() { if (hd && hd.parentNode) { if (hd.nextElementSibling !== w) hd.parentNode.insertBefore(w, hd.nextSibling); } else if (!w.parentNode) document.body.insertBefore(w, document.body.firstChild); }
    place(); window.addEventListener('load', place);   // 뒤로 가기 줄(back.js)이 나중에 머리줄 밑에 들어와도 상담 칸이 늘 머리줄 바로 아래
    var f = w.querySelector('form'), q = w.querySelector('input');
    f.addEventListener('submit', function (e) { e.preventDefault(); var t = q.value.trim(); q.value = ''; open(t, q); });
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
