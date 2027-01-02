/* 새 홈(미리 보기) — 대표 지시 2026-12-05 10:07 "홈 화면에 글씨가 너무 많으면 계속 보려는 마음이 안 생긴다"(엔진 docs/collab/00-PRIORITIES.md 1-2 · 40-home-simplify.md · #49)
   켜는 조건(index.html 머리의 작은 스크립트가 이 파일을 실음): assets/config.js HOME2_ENABLED === true 또는 이 기기 미리 보기(주소 끝 ?preview=home2, 끄기 ?preview=off).
   꺼져 있으면 이 파일은 실리지도 않아요 — 지금 홈 그대로.
   구성(휴대폰 390×844 첫 화면): ① 한 줄 인사·브랜드 ② 무엇이든 물어보세요(질문을 들고 내 비서로) ③ 오늘 나에게 중요한 것 1장 ④ 바로가기 8개 + 전체 기능
     스크롤 아래: 오늘의 집값 소식 요약(숫자 3개 + 한 줄, [더 보기]를 누르면 지금 홈의 소식·우리 지역 지금 카드를 그대로 펼침) · 모닝 브리핑·알림 띠 · 바닥(사업자 정보는 접기)
   2027-01-02 합격 디자인 v5 2단계(engine #15): 배치를 ① 통합 검색 ② 내 관심 부동산·맞춤 소식 ③ 전략 4 ④ 핵심 기능 ⑤ 종류 ⑥ 모은 자료 ⑦ 주간 브리핑 ⑧ 오늘의 집값 소식(운영에만 있던 칸) 한 줄 순서로.
     시안의 가상 숫자는 쓰지 않아요(tools/design-sample-leak-test.js). 링크·입력칸 id·자료 계산은 그대로(tools/design-v5-home-test.js).
   기능은 하나도 없애지 않아요: 지금 홈의 나머지(상황별로 찾기·소개 글·상가·빌라 시세 줄 등)는 전체 기능(all/)·하단 메뉴·내 비서에서 찾을 수 있어요(tools/home2-test.js 가 확인).
   숫자는 공개 자료(jangdaejang-data) 그대로 — 자료가 없으면 숫자를 지어내지 않고 '아직 받지 못했어요'로. */
(function () {
  'use strict';
  if (typeof document === 'undefined' || document.getElementById('home2')) return;
  var S = window.JDJ_SITE || {};
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  var SITE = JB.SITE, DATA = JB.DATA + 'data/';
  var LS = null; try { LS = window.localStorage; } catch (e) { LS = null; }
  var lget = function (k) { try { return LS ? LS.getItem(k) : null; } catch (e) { return null; } };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var J = function (u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); };
  var nf = function (n) { return Number(n || 0).toLocaleString('ko-KR'); };
  var T = function (n, p) { try { if (window.jdjStat) window.jdjStat('feature_use', Object.assign({ feature: n }, p || {})); } catch (e) {} };
  var $ = function (id) { return document.getElementById(id); };

  var ST = window.JDJ_STATE;   // 네 상태 공통 부품(assets/load-state.js)
  /** 칸 하나의 상태 그리기 + 다시 불러오기 */
  function put(el, kind, o, again) { if (!el) return; el.innerHTML = ST.html(kind, o); if (again) ST.onRetry(el, again); }

  /* 미리 보기인지(일반 공개 전) — 미리 보기에서는 내 비서도 미리 보기로 열어요 */
  var PV = S.HOME2_ENABLED !== true;
  function asstOn() { return S.ASSISTANT_ENABLED === true || lget('jdj_assistant_preview') === '1'; }
  /* 12/25 #654 개인정보 처리 경로 전수 점검: 홈 질문은 내 비서로 넘어가 외부 AI(OpenAI)로 답을 만듦 → 입력창 아래 한 줄 안내(내 비서와 같은 말, 처리방침 #asstai).
     내 비서가 꺼져 길잡이(기기 안 계산)로 가면 안내하지 않음(길잡이 화면이 자기 안내를 보여 줌) */
  function extAI() { return (asstOn() || PV) && S.LLM_PUBLIC === true && !!S.ASSISTANT_LLM && S.ASSISTANT_LLM !== 'off'; }
  /** 내 비서 주소(질문 q). 내 비서가 꺼져 있고 새 홈도 일반 공개면 null → 고민 해결 길잡이 대화로 */
  function asstUrl(q) {
    var qs = q ? 'q=' + encodeURIComponent(String(q).slice(0, 200)) : '';
    if (asstOn()) return SITE + 'assistant/' + (qs ? '?' + qs : '');
    if (PV) return SITE + 'assistant/?preview=assistant' + (qs ? '&' + qs : '');
    return null;
  }
  /** 빈 칸으로 보냈을 때 그 자리에서 알려 주기(합격 디자인 v5 — 예시 질문을 대신 보내지 않음) */
  function askErr(on) {
    var e = $('h2Err'), q = $('h2Q'), f = $('h2F'); if (!e || !q || !f) return;
    e.hidden = !on; e.textContent = on ? '건물 이름이나 주소, 질문을 적어 주세요.' : '';
    q.setAttribute('aria-invalid', on ? 'true' : 'false'); f.classList[on ? 'add' : 'remove']('err');
  }
  function ask(q) {
    q = String(q || '').trim(); askErr(!q); if (!q) { $('h2Q').focus(); return; }
    /* 통계만 찾는 말('강남구 미세먼지'·'청약 경쟁률')이면 그 통계 화면으로 바로 — 입력하는 동안 아래 통계 줄(h2Stat)이 찾아 둔 첫 줄 */
    var sb = $('h2Stat'); if (sb && sb._only && sb._only.q === q) { T('home2_stats'); location.href = sb._only.href; return; }
    T('home2_ask', { v: asstOn() || PV ? 'asst' : 'guide' });
    /* 지번·도로명 주소 질문(#493 — 대표 12/21 22:40)은 주소창에 남기지 않게 탭 안(sessionStorage)으로만 넘김 */
    var addrQ = /\d/.test(q) && /[가-힣](동|리|가|로|길)\s*(산\s*)?\d/.test(q);
    if (addrQ && asstUrl('')) { try { sessionStorage.setItem('jdj_asst_ask', q.slice(0, 200)); } catch (e) {} location.href = asstUrl(''); return; }
    /* 질문 글은 주소(?q=)에 싣지 않고 이 탭 안(sessionStorage)으로만 넘김 — 주소는 호스팅 서버 접속 기록·방문 기록에 남을 수 있어서(12/25 #654 전수 점검, 필요한 것만 밖으로).
       탭 저장이 막힌 브라우저(사생활 보호 모드 등)만 예전처럼 ?q= */
    var u0 = asstUrl('');
    if (u0) { var put = false; try { sessionStorage.setItem('jdj_home_ask', q.slice(0, 200)); put = sessionStorage.getItem('jdj_home_ask') === q.slice(0, 200); } catch (e) { put = false; } location.href = put ? u0 : asstUrl(q); return; }
    var u = asstUrl(q);
    if (u) { location.href = u; return; }
    try { sessionStorage.setItem('jdj_guide_chat_in', q); } catch (e) {}
    location.href = SITE + 'solve/?chat=1';
  }

  /* HOME_GREETING_START — 계정 닉네임과 KST 요일·시간, 기기 내 표시 전용 */
  function homeGreeting(ms, user) {
    var d = new Date((ms == null ? Date.now() : ms) + 9 * 3600e3);
    var h = d.getUTCHours(), w = d.getUTCDay(), day = '일월화수목금토'.charAt(w) + '요일';
    var weekend = w === 0 || w === 6;
    var t = h < 5 ? day + '의 시작, 편안히 보내세요'
      : h < 11 ? (weekend ? '여유로운 ' : '좋은 ') + day + ' 아침이에요'
      : h < 17 ? '편안한 ' + day + ' 오후 보내세요'
      : h < 22 ? day + ' 저녁, 오늘도 수고 많으셨어요'
      : day + ' 밤, 편안히 쉬세요';
    var n = user && typeof user.nick === 'string' ? user.nick.trim() : '';
    // 계정 없는 기기·다른 계정의 로컬 별명은 쓰지 않아요. 빈 계정 별명 기본값도 제외.
    if (!n || n === '카카오 회원' || /[<>&\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(n) || !/[\p{L}\p{N}]/u.test(n)) return t;
    n = Array.from(n).slice(0, 12).join('').trim();
    return n + (/님$/.test(n) ? '' : '님') + ', ' + t;
  }
  function greet() {
    var A = window.JDJ_AUTH, u = null;
    try { if (A && typeof A.user === 'function') u = A.user(); } catch (e) {}
    return homeGreeting(Date.now(), u);
  }
  function updateGreeting() {
    var hi = $('h2Hi');
    if (hi) { var next = greet(); if (hi.textContent !== next) hi.textContent = next; }
  }
  function watchGreeting() {
    updateGreeting();
    var A = window.JDJ_AUTH;
    if (A && typeof A.onChange === 'function') A.onChange(updateGreeting);
    window.addEventListener('focus', updateGreeting);
    window.addEventListener('pageshow', updateGreeting);
    window.addEventListener('storage', function (e) { if (!e.key || e.key === 'jdj_auth') updateGreeting(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) updateGreeting(); });
    window.setInterval(function () { if (!document.hidden) updateGreeting(); }, 30000);
  }
  /* HOME_GREETING_END */

  /* 바로가기 8개 + 전체 기능 — 중복 없는 SVG 아이콘으로 구분 */
  var ICON = {
    value: '<path d="M3.5 17.5 9 12l3.5 3.5L20 8"/><path d="M14.5 8H20v5.5"/>',
    stats: '<path d="M4 20V11M10 20V5M16 20v-7M21 20H3"/>',
    map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
    buy: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M12 12.5v4M10 14.5h4"/>',
    jsafe: '<path d="M12 3.5 4.5 6.5v5.5c0 4.4 3.2 7.6 7.5 8.5 4.3-.9 7.5-4.1 7.5-8.5V6.5z"/><path d="m9 12 2 2 4-4"/>',
    cy: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/><path d="m12 12.5.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3z"/>',
    loan: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
    tax: '<path d="M18 6 6 18"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>',
    check: '<path d="M4 7h16M4 12h10M4 17h7"/><circle cx="17.5" cy="16.5" r="3"/><path d="m20 19 2 2"/>',
    all: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>',
    sw: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
    timing: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5v4.5l3 2"/>',
    reg: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7"/>',
    price: '<path d="M3 20h18M4 16l5-5 4 3 7-8M16 6h4v4"/>',
    lease: '<circle cx="8" cy="9" r="4"/><path d="m11 12 10 9m-4-4 3-3m-6 0 3-3"/>',
    guide: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 6-3 6-3 9h18c0-3-3-3-3-9M10 21h4"/>',
    find: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'
  };
  /* 미래가치는 2차 출시(대표 12/04·12/18) — assets/config.js FUTURE_ENABLED 가 true(또는 이 기기 미리 보기 ?preview=fv · jdj_fv_preview=1)일 때만 첫 칸이 미래가치,
     아니면 첫 칸은 부동산 통계(stats/ — 종류별 거래량·월별 흐름, engine #109·calc #380). 지도(map/)와 같은 켜기 값. 미래가치 코드는 지우지 않음 */
  function fvOn() { try { return (window.JDJ_SITE && window.JDJ_SITE.FUTURE_ENABLED === true) || /[?&]preview=fv(&|$)/.test(location.search) || localStorage.getItem('jdj_fv_preview') === '1'; } catch (e) { return false; } }
  var GO = [
    fvOn() ? ['value/', 'value', '미래가치'] : ['stats/', 'stats', '부동산 통계'], ['map/', 'map', '지도·시세'], ['buy/', 'buy', '내 집 마련'],
    ['jeonse/safety/', 'jsafe', '전세 안전'], ['chungyak/', 'cy', '청약·분양'], ['loan/', 'loan', '대출 한도'],
    ['tax/', 'tax', '세금 계산'], ['check/', 'check', '매물 평가'], ['all/', 'all', '전체 기능']
  ];
  /* 핵심 기능 — 합격 디자인 v5 의 9가지 차례 + 운영에만 있던 3가지(전세 안전·매물 평가·전체 기능)를 같은 모양으로 이어서. [열쇠, 이름, 한 줄, 주소(없으면 GO 의 그 열쇠 주소)] */
  var FEATS = [
    ['reg', '등기부 분석', '소유권·근저당·신탁', 'jeonse/guard/#regup'], ['tax', '세금 계산', '살 때·보유·팔 때'], ['loan', '대출 계산', '한도·이자·상환'],
    ['price', '시세·실거래', '단지·건물별 거래', 'mine/'], ['lease', '전월세·계약', '시세·갱신·만기', 'jeonse/'], ['cy', '청약·분양', '가점·일정·분양권'],
    ['map', '부동산 지도', '동네·건물 시세'], [GO[0][1], GO[0][2], '통계 모두 보기'], ['guide', '고민 길잡이', '상황별 안내', 'solve/'],
    ['jsafe', '전세 안전', '보증금 점검'], ['check', '매물 평가', '나온 값 비교'], ['all', '전체 기능', '모든 메뉴']
  ];
  function goOf(k) { for (var i = 0; i < GO.length; i++) if (GO[i][1] === k) return GO[i][0]; return ''; }
  /* 부동산 전략 4가지(합격 디자인 v5) — 상가·건물·토지는 누르면 바로 아래에서 셋 중 하나를 골라요. 예전 네 번째 칸(전세 안전 진단)은 핵심 기능 '전세 안전'으로(같은 주소) */
  var TODAY_T = '오늘 나에게 중요한 것', SET_AREA = '내 동네 정하기', MORE_T = '더 보기', WK_NO = '이번 주 실거래 동향을 아직 불러오지 못했어요.', HI_T = '신고가', UPD_T = ' 갱신';
  var STRATS = [
    ['buy/', 'buy', GO[2][2], '예산·대출·첫 매수 점검', ''],
    ['switch/timing/', 'timing', '전월세 갈아타기 타이밍', '재계약·만기·지금 이사 비교', 'hi'],
    ['switch/', 'sw', '내 집 갈아타기', '파는 때·세금·비용 비교', 'hi']
  ];
  var NONRES = [['mine/?t=c', '상가'], ['mine/?t=c&ck=g', '건물'], ['land/', '토지']];
  /* 어떤 부동산인가요(대표 12/16·12/17·12/19 원룸·투룸 추가 — 11칸, 줄 맞춤은 home2.css) '모든 종류의 부동산 카테고리가 보이게', engine #381) — 누르면 그 종류의 지역 통계 검색 → 그래프 → 지도로 이어지는 화면.
     tools/category-e2e-test.js 가 단추마다 지역 4곳 × 휴대폰·PC 로 끝까지 확인해요. 미래가치 점수는 여기서 보여 주지 않아요(2차). */
  var KINDS = [
    ['mine/', 'apt', '아파트'], ['mine/?t=v', 'villa', '빌라·연립'], ['mine/?t=o', 'offi', '오피스텔'], ['jeonse/?k=d', 'house', '단독·다가구'],
    ['mine/?t=c', 'shop', '구분상가'], ['mine/?t=c&ck=g', 'bld', '통건물'], ['land/', 'land', '토지'], ['bunyang/', 'presale', '분양·분양권'],
    ['villa/zone/', 'redev', '재개발·재건축'], ['jeonse/', 'rent', '전월세'], ['oneroom/', 'oneroom', '원룸·투룸']
  ];
  /* 합격 디자인 v5 에서 새로 보이는 종류 — 거래가 실제로 있는 지도 조건으로(기타 = 근린·업무·판매·숙박이 아닌 상가·건물) */
  var KINDS_MAP = [['map/?kd=bld&bty=f', 'indu', '공장·창고'], ['map/?k=bld&us=h', 'hotel', '숙박시설'], ['map/?k=bld&us=x', 'etc', '기타 부동산']];
  var KORD = ['apt', 'villa', 'offi', 'house', 'presale', 'shop', 'bld', 'indu', 'land', 'hotel', 'etc', 'rent', 'oneroom', 'redev'];
  function kindOf(k) { return KINDS.concat(KINDS_MAP).filter(function (x) { return x[1] === k; })[0]; }
  var EX = ['우리 집 시세', '전세 3억 추천', '양도세 계산', '등기부 확인', '청약 가점'];
  var KAKAO = 'https://pf.kakao.com/_UxnzuV';

  function svg(k, c) { return '<svg' + (c ? ' class="' + c + '"' : '') + ' viewBox="0 0 24 24" aria-hidden="true">' + ICON[k] + '</svg>'; }
  function skel() { return ST.html('load', { t: '맞춤 소식을 불러오는 중이에요…' }); }

  function build() {
    var m = document.createElement('main');
    m.className = 'h2m'; m.id = 'home2';
    var au = asstUrl('') || SITE + 'assistant/';
    m.innerHTML =
      /* ① 통합 검색 */
      '<section class="h2-ask" aria-labelledby="h2T">'
      + '<p class="h2-hi"><span id="h2Hi">' + esc(greet()) + '</span> · 오늘의 집값, 내일의 집예보</p>'
      + '<h1 id="h2T">부동산 무엇이든 물어보세요</h1>'
      + '<p class="h2-sub">건물 이름·지번·도로명 주소나 궁금한 질문을 바로 적어 보세요.</p>'
      + '<form class="h2-f" id="h2F" role="search" novalidate>' + svg('find', 'h2-ai-ic')
      + '<label for="h2Q" style="position:absolute;left:-9999px">질문</label><input id="h2Q" type="search" enterkeyhint="send" autocomplete="off" maxlength="200" aria-invalid="false" aria-describedby="h2Err" placeholder="건물 이름·주소·질문">'
      + '<button type="button" class="h2-clr" id="h2Clr" aria-label="입력 지우기" hidden>×</button>'
      + '<button type="submit" class="h2-send" data-track="home2_ask">전송</button></form>'
      + '<p class="h2-err" id="h2Err" role="alert" hidden></p>'
      + '<div class="h2-ex" role="group" aria-label="이렇게 물어보세요">' + EX.map(function (t) { return '<button type="button" data-ex="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>'
      + (extAI() ? '<p class="h2-ainote">답을 위해 외부 AI(OpenAI, 미국)로 전달돼요 · <a href="' + SITE + 'privacy/#asstai">개인정보처리방침</a></p>' : '')
      + '</section>'
      /* ② 내 관심 부동산 · 맞춤 소식 */
      + '<section class="h2-int" aria-labelledby="h2IT">'
      + '<div class="h2-int-t"><h2 id="h2IT" tabindex="-1">' + svg('bell') + '내 관심 부동산 · 맞춤 소식</h2>'
      + '<a class="h2-talk" id="h2Talk" href="' + esc(au) + '" data-track="home2_my_asst">비서톡 보기 <span aria-hidden="true">›</span></a></div>'
      + '<div id="h2Today" class="h2-today" aria-live="polite" aria-label="' + TODAY_T + '">' + skel() + '</div>'
      + '<div class="h2-cont" id="h2Cont" hidden></div>'
      + '<div class="h2-int-f"><a href="' + esc(SITE + 'my/watch/') + '" data-track="home2_my_watch">내 부동산 관리 <span aria-hidden="true">›</span></a><a href="' + esc(SITE + 'my/alerts/') + '" data-track="home2_alerts">알림 센터 <span aria-hidden="true">›</span></a></div>'
      + '</section>'
      /* ③ 전략 4 */
      + '<section class="h2-sec h2-strat" aria-labelledby="h2StT"><div class="h2-hd"><h2 id="h2StT">나에게 맞는 부동산 전략</h2></div><nav aria-labelledby="h2StT">'
      + STRATS.map(function (s) { return '<a href="' + esc(SITE + s[0]) + '"' + (s[4] ? ' class="' + s[4] + '"' : '') + ' data-track="home2_st_' + s[1] + '"><b>' + esc(s[2]) + '</b><span>' + esc(s[3]) + '</span></a>'; }).join('')
      + '<button type="button" id="h2Nr" aria-expanded="false" aria-controls="h2NrP" data-track="home2_st_nonres"><b>상가·건물·토지</b><span>셋 중에서 골라 보기</span></button>'
      + '</nav><div class="h2-nr" id="h2NrP" role="group" aria-label="상가·건물·토지 고르기" hidden>'
      + NONRES.map(function (n) { return '<a href="' + esc(SITE + n[0]) + '" data-track="home2_st_nonres_go">' + n[1] + '</a>'; }).join('') + '</div></section>'
      /* ④ 핵심 기능 */
      + '<section class="h2-sec h2-go" aria-labelledby="h2GoT"><div class="h2-hd"><h2 id="h2GoT">무엇을 도와드릴까요?</h2></div><nav aria-labelledby="h2GoT">'
      + FEATS.map(function (f, i) { return '<a href="' + esc(SITE + (f[3] || goOf(f[0]))) + '"' + (i === 0 ? ' class="hi"' : '') + ' data-track="home2_go_' + f[0] + '"><span class="ic">' + svg(f[0]) + '</span><span class="tx"><b>' + esc(f[1]) + '</b><small>' + esc(f[2]) + '</small></span></a>'; }).join('')
      + '</nav></section>'
      /* ⑤ 종류 */
      + '<section class="h2-sec h2-kind" aria-labelledby="h2KT" data-cats><div class="h2-hd"><h2 id="h2KT">어떤 부동산인가요?</h2><small>종류별 실거래·그래프·지도</small></div><nav aria-labelledby="h2KT">'
      + KORD.map(kindOf).map(function (k) { return '<a href="' + esc(SITE + k[0]) + '" data-track="home2_kind_' + k[1] + '">' + esc(k[2]) + '</a>'; }).join('')
      + '</nav></section>'
      /* ⑥ 모은 자료 */
      + '<section class="h2-sec h2-dash" id="h2Dash" aria-labelledby="h2DT"><div class="h2-hd"><h2 id="h2DT">집예보가 모은 자료</h2></div><div id="h2DB">' + ST.html('load') + '</div></section>'
      /* ⑦ 주간 브리핑 */
      + '<section class="h2-sec h2-wk" id="h2Wk" aria-labelledby="h2WT"><div class="h2-hd"><h2 id="h2WT">주간 브리핑</h2><small id="h2WAt"></small></div>'
      + '<div class="h2-card"><div class="tx"><b>주간 실거래 동향</b><div class="h2-one h2-wl" id="h2WL">' + ST.html('load') + '</div></div>'
      + '<a class="h2-b2" id="h2WGo" href="' + esc(SITE + 'weekly/') + '" data-track="home2_weekly">주간 동향 보기</a></div></section>'
      /* 운영에만 있던 칸: 오늘의 집값 소식 */
      + '<section class="h2-sec h2-news" id="h2News" aria-labelledby="h2NT">'
      + '<div class="h2-hd"><h2 id="h2NT">오늘의 집값 소식</h2><small id="h2At"></small></div>'
      + '<div class="h2-card"><div id="h2NB">' + ST.html('load') + '</div>'
      + '<button type="button" class="h2-more" id="h2More" aria-expanded="false" aria-controls="h2Pan">' + MORE_T + ' <span aria-hidden="true">▾</span></button>'
      + '<div class="h2-pan" id="h2Pan" hidden></div></div>'
      + '</section>'
      + '<footer class="h2-ft" aria-label="상담·안내">'
      + '<div class="h2-fb"><span>틀린 내용이 있나요?</span><button type="button" id="h2Fb" data-track="home2_feedback">오류·의견 보내기 <span aria-hidden="true">›</span></button></div>'
      + '<div class="h2-ln">'
      + '<a href="' + KAKAO + '" target="_blank" rel="noopener noreferrer" data-kchat="1" data-name="부동산 전문가 상담" data-track="home2_kakao">카카오톡 상담</a>'
      + '<a href="tel:0234445008" data-track="home2_call">전화 상담</a>'
      + '<button type="button" data-jsh="home_cta">친구에게 알리기</button>'
      + (S.PAID_OPEN ? '<a href="' + esc(SITE + 'brief/manage/#inv') + '" data-track="home2_ref">친구 초대 혜택</a>' : '')
      + '<a href="' + esc(SITE + 'agent/') + '" data-track="home2_agent">중개사 제휴</a>'
      + '<a href="' + esc(SITE + 'about/') + '" data-track="home2_about">집예보 소개</a>'
      + '<button type="button" id="h2Pwa">홈 화면에 추가</button>'
      + '</div>'
      + '<p class="src">국토교통부 실거래 등 공공 자료 기준 · 정보 안내이며 투자 권유가 아니에요</p>'
      + '<details id="h2Biz"><summary>사업자 정보</summary></details>'
      + '</footer>';
    var old = document.querySelector('main.wrap');
    if (old) old.parentNode.insertBefore(m, old); else document.body.appendChild(m);

    $('h2F').addEventListener('submit', function (e) { e.preventDefault(); ask($('h2Q').value); });
    $('h2Q').addEventListener('input', function () { $('h2Clr').hidden = !this.value; if (this.value.trim()) askErr(false); });
    $('h2Clr').addEventListener('click', function () { var q = $('h2Q'); q.value = ''; q.dispatchEvent(new Event('input')); askErr(false); q.focus(); });
    $('h2Nr').addEventListener('click', function () { var p = $('h2NrP'); p.hidden = !p.hidden; this.setAttribute('aria-expanded', String(!p.hidden)); });
    $('h2Fb').addEventListener('click', function () { if (window.JDJ_REPORT && window.JDJ_REPORT.open) window.JDJ_REPORT.open(); });
    /* 집예보 통계 찾기(assets/stats-index.js — 통계 모음·지도·전체 기능 찾기 칸과 같은 색인, 대표 12/25 13:18 '모든 통계는 검색 가능해야'):
       통계를 찾는 말이면 질문 칸 아래에 그 통계를 그 지역으로 여는 줄. 찾는 말은 이 기기 안에서만 써요 */
    (function () {
      var f = $('h2F'), q = $('h2Q'); if (!f || !q) return;
      var box = document.createElement('div'); box.id = 'h2Stat'; $('h2Err').insertAdjacentElement('afterend', box);
      var run = 0, tm = 0;
      q.addEventListener('input', function () {
        clearTimeout(tm); var v = q.value.trim(), my = ++run;
        var X = window.JDJ_STATS_IX;   // 색인 파일은 이 파일보다 늦게 실릴 수 있어 쓸 때 찾음
        if (!X || v.replace(/\s/g, '').length < 3) { box.innerHTML = ''; box._only = null; return; }
        tm = setTimeout(function () { X.search(v, SITE, 'home').then(function (o) { if (my !== run) return; box.innerHTML = o ? o.html : ''; var a = o && o.res.only && box.querySelector('a.jsx-a'); box._only = a ? { q: v, href: a.href } : null; }); }, 250);
      });
    })();
    /* 말로 묻기(대표 12/2 결정 1차 포함): 공용 JDJ_VOICE.attach 만 써요 — 스위치(VOICE_ENABLED)·미지원 브라우저면 마이크 단추 자체가 없고,
       처음 한 번은 공용 안내·동의(개인정보처리방침 #voice)를 거친 뒤에만 듣기 시작(ChatGPT 12/23 #537 개인정보 P0). 따로 듣기(listen)·자동 전송 경로를 만들지 않음 */
    var V = window.JDJ_VOICE;
    if (V && typeof V.attach === 'function') {
      try {
        var vh = V.attach({ form: $('h2F'), input: $('h2Q'), from: 'home2', base: SITE, showUnsupported: true, onVoice: function (t) { ask(t); return null; } });
        if (vh && vh.btn) { vh.btn.classList.add('h2-mic'); vh.btn.setAttribute('aria-label', '말로 묻기'); }
        if (vh && vh.bar) vh.bar.classList.add('h2-vbar');
      } catch (e) {}
    }
    m.querySelector('.h2-ex').addEventListener('click', function (e) { var b = e.target.closest('[data-ex]'); if (b) ask(b.getAttribute('data-ex')); });
    $('h2Pwa').addEventListener('click', function () { if (window.JDJ_PWA && window.JDJ_PWA.install) window.JDJ_PWA.install(); });
    $('h2More').addEventListener('click', function () {
      var p = $('h2Pan'), open = p.hidden; p.hidden = !open;
      this.setAttribute('aria-expanded', open ? 'true' : 'false');
      this.innerHTML = open ? '접기 <span aria-hidden="true">▴</span>' : MORE_T + ' <span aria-hidden="true">▾</span>';
      if (open) T('home2_news_more');
      try { window.dispatchEvent(new Event('resize')); } catch (e) {}
    });
    /* 지금 홈의 소식 카드들을 [더 보기] 안으로 옮김(같은 요소·같은 스크립트 — 숫자·계산은 지금 홈과 똑같아요) */
    ['t3', 'pulse'].forEach(function (id) { var el = $(id); if (el) $('h2Pan').appendChild(el); });
    ['[data-dp-best]', '#qzCard', '#pqCard', '[data-ad-slot="home_top"]', '[data-ad-slot="home_end"]'].forEach(function (q) { var el = document.querySelector('main.wrap ' + q); if (el) $('h2Pan').appendChild(el); });
    moveBiz();
  }
  /* 사업자 정보(assets/biz.js 가 바닥에 넣음)를 접기 안으로 — 약관·개인정보처리방침 링크도 함께 */
  function moveBiz() {
    var b = $('bizinfo'), d = $('h2Biz');
    if (b && d && b.parentNode !== d) d.appendChild(b);
  }

  /* ---------- 최근 상담 이어서 보기 · 비서가 먼저 챙긴 내용(대표 12/15 13:16 배치 3번) — 이 기기 대화 줄(jdj_asst_thread)만 읽음, 서버 요청 없음 ---------- */
  function drawCont() {
    var el = $('h2Cont'); if (!el) return;
    var th = null; try { th = JSON.parse(lget('jdj_asst_thread') || 'null'); } catch (e) {}
    var log = th && Array.isArray(th.log) ? th.log : [];
    var me = null, bot = 0, i;
    for (i = log.length - 1; i >= 0; i--) { var m = log[i]; if (!m) continue; if (!me && m.who === 'me' && m.t) me = m; if (m.who === 'bot' && m.am) bot++; }
    var au = asstUrl('') || SITE + 'assistant/';
    if (me) {
      var d = new Date(+me.at || Date.now()), ago = Math.floor((Date.now() - d) / 864e5);
      el.innerHTML = '<div class="h2-lab">최근 상담<small>' + (ago <= 0 ? '오늘' : ago === 1 ? '어제' : ago + '일 전') + '</small></div>'
        + '<p class="h2-head h2-q">“' + esc(String(me.t).slice(0, 60)) + '”</p>'
        + '<a class="h2-b2" href="' + esc(au) + '" data-track="home2_cont">이어서 상담하기</a>';
    } else if (bot) {
      el.innerHTML = '<div class="h2-lab">비서 새 소식</div>'
        + '<p class="h2-head">새 소식 ' + bot + '개를 챙겨 두었어요</p>'
        + '<a class="h2-b2" href="' + esc(au) + '" data-track="home2_cont_bot">비서 소식 보기</a>';
    } else { el.hidden = true; return; }
    el.hidden = false;
  }
  /* ---------- 주간 브리핑(배치 5번) — 공개 자료 data/weekly/latest.json 의 한 줄 그대로(숫자를 새로 만들지 않음) ---------- */
  function drawWeekly() {
    return J(DATA + 'weekly/latest.json').then(function (w) {
      if (!w) { put($('h2WL'), 'fail', { t: WK_NO }, drawWeekly); return; }
      var line = ''; try { line = plainWeek(w) || (w.kr_line ? firstSentence(String(w.kr_line).replace(/^전국 지난주\([^)]*\) /, '전국 ')) : ''); } catch (e) {}
      if (!line) { put($('h2WL'), 'calc', {}, drawWeekly); return; }
      var f = String(w.from || '').slice(5).replace('-', '/'), t = String(w.to || '').slice(5).replace('-', '/');
      $('h2WAt').textContent = f && t ? f + '~' + t + (w.status === 'prov' ? ' · 잠정' : '') : '';
      $('h2WL').textContent = line;
      if (w.w) $('h2WGo').href = SITE + 'weekly/' + encodeURIComponent(w.w) + '/';
    });
  }

  /** 주간 카드 쉬운 말(대표 12/23): '−0.27%(가운데 50% 평균, 중간값 0.00%, 비교 …)' 대신
      '지난주 전국 아파트는 같은 집의 바로 전 거래보다 평균 0.27% 낮게 팔렸어요.' — 숫자는 latest.json rows['00'] 그대로(assets/weekly-core.js plainLine 과 같은 문장, tools/weekly-plain-test.js) */
  function plainWeek(w) {
    var k = w && w.rows && w.rows['00']; if (!k || k.chg == null || !isFinite(k.chg)) return '';
    var a = Math.abs(+k.chg).toFixed(2), u = +a === 0 ? '거의 같은 값에' : '평균 ' + a + '% ' + (k.chg > 0 ? '높게' : '낮게');
    return '지난주 전국 아파트는 같은 집의 바로 전 거래보다 ' + u + ' 팔렸어요.';
  }
  /* ---------- ③ 오늘 나에게 중요한 것 ---------- */
  function shortAt(at) {
    var s = String(at || ''), parts = s.split('·').map(function (x) { return x.trim(); });
    var k = parts.filter(function (x) { return /기준|계산/.test(x); })[0] || '';
    return k.replace(/\(.\)/, '').replace(/^\d{4}년 /, '').slice(0, 24);
  }
  function hrefOf(h) { return /^https?:\/\//.test(h) ? h : SITE + String(h || '').replace(/^\.?\//, ''); }
  /** 단추 글자는 짧게: 'OO 단지 정보 보기' → '단지 정보' */
  function shortLink(t) {
    t = String(t || '');
    if (/단지 정보 보기$/.test(t)) return '단지 정보';
    return t.replace('대출 한도·이자 계산', '대출 계산').replace(/ 다시 보기$| 보기$/, '');
  }
  function firstSentence(t) { var s = String(t || '').trim(), m = /^(.+?[요다]\.)\s/.exec(s + ' '); return m ? m[1] : s; }

  /* 맞춤 소식 한 칸의 갈래 이름 — 비서가 낸 소식 종류(assistant-core proactive 의 kind) 그대로, 모르는 종류는 '소식' */
  var CAT = { hi: '시세·실거래', trade: '시세·실거래', deal: '전국 거래', gap: '시세·실거래', insight: '시세·실거래', mydj: '내 단지', today: '오늘', weekly: '주간', tax: '제도·세금', rent: '전월세', plan: '내 일정', cy: '청약·분양', policy: '제도·세금', rate: '금리', rone: '통계', hot: '뉴스', fail: '자료 확인', hold: '자료 확인' };
  function item(o) {
    return '<article class="h2-item' + (o.warn ? ' warn' : '') + '"><div class="mt"><span class="cat">' + esc(o.cat) + '</span><small>' + esc(o.at || '') + '</small></div>'
      + (o.href ? '<a class="h2-head" href="' + esc(o.href) + '" data-track="' + o.track + '">' + esc(o.head) + '</a>' : '<p class="h2-head">' + esc(o.head) + '</p>')
      + (o.html || '') + (o.body ? '<p class="h2-one">' + esc(o.body) + '</p>' : '') + (o.acts ? '<div class="h2-act">' + o.acts + '</div>' : '') + '</article>';
  }
  function drawMsgs(list, n) {
    var au = asstUrl('');
    $('h2Today').innerHTML = '<div class="h2-items">' + list.slice(0, 3).map(function (m) {
      var nums = (m.nums || []).filter(function (x) { return x && x.v; });
      var link = (m.links || []).filter(function (l) { return l && l.href && !/^#/.test(l.href); })[0];
      var head = String(m.head || ''); if (nums.length && head.indexOf(nums[0].v) > 0) head = head.replace(nums[0].v, '').trim();   // 큰 숫자로 따로 보여 주니 제목에서는 빼요(같은 말 반복 금지)
      return item({ cat: CAT[m.kind] || '소식', warn: /^(plan|policy|fail|hold)$/.test(m.kind), at: shortAt(m.at), head: head, href: au, track: 'home2_today_asst',
        html: nums.length ? '<p class="h2-big"><b>' + esc(nums[0].v) + '</b><small>' + esc(nums[0].k) + '</small></p>' : '', body: firstSentence(m.body),
        acts: link ? '<a href="' + esc(hrefOf(link.href)) + '"' + (link.ext ? ' target="_blank" rel="noopener noreferrer"' : '') + ' data-track="home2_today_link">' + esc(shortLink(link.t)) + ' <span aria-hidden="true">›</span></a>' : '' });
    }).join('') + '</div>';
    if (n > 1) $('h2Talk').innerHTML = '비서톡 모두 보기 · ' + n + '개 <span aria-hidden="true">›</span>';
  }
  /* 관심 등록 전 안내 · 정말 새 소식 없음(필요한 자료를 모두 받았을 때만) */
  function setBtn() { var au = asstUrl(''); return '<a class="h2-b1" href="' + esc(au || SITE + 'my/watch/') + '" data-track="home2_today_set">' + (au ? SET_AREA : '관심 단지 보기') + '</a>'; }
  function regBox() { return ST.html('none', { t: '아직 등록한 관심 부동산이 없어요', p: '내 동네나 관심 단지를 정하면 새 거래와 일정을 먼저 챙겨요.', btn: setBtn() }); }
  function noneBox() { return ST.html('none', { t: '새 소식이 없어요', p: '관심 부동산에 변화가 생기면 여기에 알려 드려요.' }); }
  function reToday() { return J(DATA + 'brief/market.json').then(today); }
  /** 관심 지역마다 자료 상태: ok · err(못 받음·수집 실패) · late(오늘 자료가 아직) — 비서와 같은 판단(assistant-core areaState) */
  function areaSt(A, S, QA, M, td) {
    if (!S) return 'err'; var a = A.areaState ? A.areaState(S, QA, M).st : '';
    if (a === 'missing' || a === 'fail') return 'err'; if (a === 'delay') return 'late';
    return S.date !== td ? 'late' : a ? 'ok' : 'err';
  }
  /* 관심 정보가 없으면: 내 동네(없으면 전국) 시장 온도 한 줄 */
  function myArea() {
    var A = window.JDJ_ASSIST;
    try { if (A) { var p = A.loadPrefs(A.store(LS)); if (p.areas[0]) return p.areas[0].g; } } catch (e) {}
    try { var w = JSON.parse(lget('jdj_areas') || 'null'); var a = w && w.list && w.list.filter(function (x) { return /^\d{5}$/.test(x.g || ''); })[0]; if (a) return a.g; } catch (e) {}
    try { var r = JSON.parse(lget('jdj_home_region') || 'null'); if (r && /^\d{5}$/.test(r.g || '')) return r.g; if (r && /^s\d\d$/.test(r.sd || '') && r.sd !== 's00') return r.sd; } catch (e) {}
    return 'kr';
  }
  /* 시장 온도 기준일(대표 12/23 '12/21 계산'은 갱신이 멈춘 것처럼 보임 · 통계는 실제 자료 날짜로 표기):
     시장 온도는 매주 월요일 한 번 계산(엔진 market_temp.py week_of). 계산일 대신 실제 자료 날짜 —
     부동산원 주간 지수 조사일(wk.wd 또는 rsd.wd) + 실거래 기준 달(lm). 둘 다 없을 때만 계산일. */
  function tempBasis(I, r) {
    var md = function (d) { var m = /^\d{4}-(\d\d)-(\d\d)$/.exec(String(d || '')); return m ? (+m[1]) + '/' + (+m[2]) : ''; };
    var wd = md((r && r.wk && r.wk.wd) || (r && r.rsd && r.rsd.wd)), lm = /^\d{6}$/.test(String((r && r.lm) || (I && I.lm) || '')) ? +String((r && r.lm) || I.lm).slice(4) + '월 거래까지' : '';
    if (wd || lm) return [wd ? '부동산원 ' + wd + ' 주' : '', lm].filter(Boolean).join(' · ');
    return I && I.asof ? md(I.asof) + ' 계산' : '';
  }
  /** 맞춤 소식이 없을 때: 상태 안내(등록 전·정말 없음) + 우리 동네(없으면 전국) 시장 온도 한 칸(실제 자료) */
  function drawTemp(none) {
    var TP = window.JDJ_TEMP, code = myArea(), box = none ? noneBox() : regBox(), T0 = '시장 온도를 ';
    var show = function (h) { $('h2Today').innerHTML = box + h; }, miss = function (k) { show(ST.html(k, { t: T0 + (k === 'calc' ? '계산하지 못했어요' : '불러오지 못했어요') })); ST.onRetry($('h2Today'), function () { return drawTemp(none); }); };
    if (!TP) { miss('calc'); return Promise.resolve(); }
    return J(TP.DATA + 'index.json').then(function (I) {
      if (!I) { miss('fail'); return; }
      try {
        var r = TP.region(I, code) || TP.region(I, 'kr'), s = r && TP.summary(I, r);
        if (!s || s.l == null) { miss('calc'); return; }
        var tu = SITE + 'temp/' + (code !== 'kr' && TP.region(I, code) ? '?g=' + encodeURIComponent(code) : '');
        var bars = ''; for (var i = 0; i < 5; i++) bars += '<i' + (i <= s.l ? ' style="background:' + s.color + '"' : '') + '></i>';
        show('<div class="h2-items">' + item({ cat: '시장 온도', at: tempBasis(I, r), head: r.nm + ' 시장 온도', href: tu, track: 'home2_today_temp',
          html: '<p class="h2-big"><b style="color:' + s.fg + '">' + esc(s.t) + '</b><small>5단계 중 ' + (s.l + 1) + '단계</small></p><div class="h2-meter" aria-hidden="true">' + bars + '</div>',
          body: s.why ? firstSentence(s.why) : '' }) + '</div>');
      } catch (e) { miss('calc'); }
    });
  }
  function today(M) {
    var A = window.JDJ_ASSIST, MEM = window.JDJ_AMEM, WC = window.JDJ_WATCH_CORE;
    if (!A || !A.proactive) { put($('h2Today'), 'calc', { t: '맞춤 소식을 계산하지 못했어요' }, reToday); return Promise.resolve(); }
    var st = A.store(LS), prefs = A.loadPrefs(st), plans = A.loadPlans(st);
    var on = false, sum = { danji: [], areas: [], cmps: [], qs: [] };
    try { on = !!(MEM && MEM.consent(LS) === 'on'); if (on) sum = MEM.summary(LS); } catch (e) {}
    var all = []; try { all = WC ? WC.parse(lget(WC.KEY) || '[]') : []; } catch (e) {}
    var wl = prefs.allApts ? all : all.filter(function (p) { return prefs.apts.indexOf(WC.idOf(p)) >= 0; });
    var hm = []; if (on) try { var j = JSON.parse(lget('jdj_myhome') || 'null'); hm = (j && Array.isArray(j.list) ? j.list : []).map(function (h) { return { code: h.code, dong: h.dong, apt: h.apt, band: h.band, sd: h.sd || '', jibun: h.jibun || '' }; }); } catch (e) {}
    var want = [];
    var add = function (g) { g = String(g || ''); if (/^\d{5}$/.test(g) && want.indexOf(g) < 0 && want.length < 8) want.push(g); };
    prefs.areas.forEach(function (a) { add(a.g); }); plans.forEach(function (p) { add(p.g); });
    hm.forEach(function (d) { add(d.code); }); wl.forEach(function (d) { add(d.code); }); (on ? all : []).forEach(function (d) { add(d.code); });
    (sum.danji || []).forEach(function (d) { add(d.code); }); (sum.cmps || []).forEach(function (c) { (c.ds || []).forEach(function (d) { add(d.code); }); }); (sum.areas || []).forEach(add);
    if (!want.length && !plans.length) return drawTemp();
    var BD = DATA + 'brief/';
    return Promise.all([J(BD + 'index.json'), J(BD + 'qa.json')]).then(function (r) {
      var IX = r[0], QA = r[1], td = A.todayKST(), briefs = {}, el = $('h2Today');
      if (!IX || !Array.isArray(IX.areas)) { put(el, 'fail', { t: '맞춤 소식을 불러오지 못했어요' }, reToday); return; }
      var have = {}; IX.areas.forEach(function (a) { if (a) have[a.g] = 1; });
      return Promise.all(want.map(function (g) { return !have[g] ? null : J(BD + g + '.json').then(function (x) { briefs[g] = x && x.g === g ? x : null; }); })).then(function () {
        var list, broke = false;
        try { list = A.proactive({ today: td, qa: QA, M: M, briefs: briefs, wks: {}, prefs: prefs, plans: plans, watch: on ? all : wl, homes: hm, mem: sum }) || []; } catch (e) { list = []; broke = true; }
        /* '새 소식이 없어요'는 전국 자료·품질 기록·관심 지역을 모두 오늘 것으로 받고 계산도 끝났을 때만 */
        var sts = want.map(function (g) { return { st: areaSt(A, briefs[g], QA, M, td), g: g }; });
        var parts = sts.concat([{ st: !M || !QA ? 'err' : M.date !== td || QA.date !== td ? 'late' : 'ok' }, { st: broke ? 'bad' : 'ok' }]);
        var late = !parts.some(function (x) { return x.st === 'err'; }) && parts.some(function (x) { return x.st === 'late'; });
        var good = list.filter(function (x) { return x.kind !== 'fail' && x.kind !== 'hold'; }), shown = good.length ? good : list;
        if (shown.length) {
          drawMsgs(shown, list.length);
          /* 보여 준 소식과 별개로, 못 받은 자료가 있으면 그대로 밝히고 다시 불러오기 */
          var nb = sts.filter(function (x) { return x.st !== 'ok'; }).length, any = parts.some(function (x) { return x.st !== 'ok'; });
          if (any) { el.insertAdjacentHTML('beforeend', ST.html('fail', { t: nb ? '관심 지역 ' + nb + '곳은 오늘 자료를 아직 확인하지 못했어요' : '일부 자료는 오늘 것을 아직 확인하지 못했어요' })); ST.onRetry(el, reToday); }
          return;
        }
        var k = ST.judge(parts, 0);
        if (k === 'none') return drawTemp(true);
        put(el, k, k === 'calc' ? { t: '맞춤 소식을 계산하지 못했어요' } : { t: late ? '오늘 자료를 아직 확인하지 못했어요' : '맞춤 소식을 불러오지 못했어요', p: late ? '새 자료가 올라오면 바로 보여 드려요. 소식이 없다는 뜻은 아니에요.' : null }, reToday);
      });
    });
  }

  /* ---------- 오늘의 집값 소식(요약 두세 줄) ---------- */
  function loadNews(M) { return Promise.all([J(DATA + 'today/index.json'), J(DATA + 'today/quiz.json')]).then(function (r) { news(M, r[0], r[1]); }); }
  function reNews() { return J(DATA + 'brief/market.json').then(loadNews); }
  function news(M, Tf, Q) {
    var TD = window.JDJ_TODAY, nb = $('h2NB'); if (!nb) return;
    var now = new Date(), td = TD ? TD.kst(now).date : '';
    var c = null; try { c = TD && Tf && TD.dayOk(Tf.date, now) ? TD.scope(Tf, '', Q) : null; } catch (e) {}
    var at = '', n, hi, dr, top = null, kind = '';
    if (c && c.n) { n = c.n; hi = c.nhi; dr = c.ndrop; top = (c.hi || []).filter(function (x) { return x && x.a && x.g && x.p > 0; })[0] || null; kind = 'today'; at = TD.asOf(Tf.at, td); }
    else if (M && M.kr && M.kr.n > 0 && [M.kr.n, M.kr.nhi || 0, M.kr.ndrop || 0].every(function (v) { return Number.isInteger(v) && v >= 0; })) { var k = M.kr; n = k.n; hi = k.nhi || 0; dr = k.ndrop || 0; kind = 'brief'; at = TD ? TD.asOf(M.at || M.date, td) : ''; }
    $('h2At').textContent = at ? (kind === 'brief' ? '아침 브리핑 · ' : '') + at : '';
    if (!kind) {   // 정말 0건 = 오늘 파일을 받았고 그 안의 건수가 0. 아니면 못 받음·계산 못 함
      /* 새벽에는 어제 파일도 읽을 수 있어(today-core dayOk) 날짜까지 오늘인지 봄 — 어제 0건을 '오늘 거래 없음'이라고 하지 않게(ChatGPT #1078) */
      var zero = !!(c && c.n === 0 && Tf.date === td), bad = !zero && !!(Tf && Tf.date === td);   // 오늘 파일은 받았는데 건수를 읽지 못함. 아침 브리핑의 0건만으로는 '오늘 없음'이라고 하지 않음(그 뒤 자료를 못 받은 것)
      put(nb, zero ? 'none' : bad ? 'calc' : 'fail', zero ? { t: '오늘 새로 신고된 거래가 없어요' } : bad ? {} : { t: '오늘 소식을 아직 받지 못했어요', p: '하루 4번 갱신돼요. 거래가 없다는 뜻은 아니에요.' }, reNews); return;
    }
    var row = '';
    if (top && TD) {
      /* 단지 상세: mine/ 은 시·도 없이도 찾아요(engine #176) */
      var href = SITE + 'mine/?d=' + encodeURIComponent([top.g, top.d || '', top.j || '', top.a].join('|')) + (top.b ? '&b=' + encodeURIComponent(top.b) : '');
      row = '<a class="h2-top" href="' + esc(href) + '" data-track="home2_news_top"><span class="tg">' + HI_T + '</span><span class="nm">' + esc(top.a) + ' <small>' + esc(top.b || '') + '</small></span><span class="v">' + esc(TD.eok(top.p)) + (top.up != null ? ' <small style="color:var(--up,#C92A2A)">+' + Number(top.up).toFixed(1) + '%</small>' : '') + '</span></a>';
    }
    nb.innerHTML = '<div class="h2-st"><div><b>' + nf(n) + '</b><small>새 거래</small></div><div><b class="up">' + nf(hi) + '</b><small>' + HI_T + '</small></div><div><b class="dn">' + nf(dr) + '</b><small>큰 하락</small></div></div>' + row;
  }

  /* ---------- 자료 계기판 · 오늘의 통계(engine #381 대표 12/18 15:58·15:59) ----------
     공개 자료 data/site-stats.json(매일 여러 번 자동 집계 — tools/site-stats.js)의 글·숫자만 그대로 보여 줘요. 손으로 적은 숫자 없음.
     갱신 시각은 자료마다 실제로 받은 시각('오늘 05:12 갱신') — '실시간'이라고 쓰지 않아요. 파일을 못 받거나 모양이 다르면 숫자 대신 상태 안내(못 불러옴·계산 못 함)를 보여 줘요.
     고객 고민 해결 건수는 solved_show(1,000건 이상)일 때만. 미래가치 점수는 쓰지 않아요(2차). */
  /* 갱신 시각 글은 보는 시점 기준으로 다시 만들어요(자료 파일의 '오늘'이 다음 날 남아 있지 않게) — updated(한국 시각 ISO) → '오늘 05:12 갱신' */
  function agoK(x) {
    var t = x && x.updated ? Date.parse(x.updated) : NaN; if (!isFinite(t)) return '';
    var K = 9 * 3600e3, a = new Date(t + K), n = new Date(Date.now() + K), day = function (d) { return d.getUTCFullYear() * 400 + d.getUTCMonth() * 32 + d.getUTCDate(); };
    var hm = String(a.getUTCHours()).padStart(2, '0') + ':' + String(a.getUTCMinutes()).padStart(2, '0'), diff = Math.round((Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()) - Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate())) / 864e5);
    return diff <= 0 ? '오늘 ' + hm + UPD_T : diff === 1 ? '어제 ' + hm + UPD_T : (a.getUTCMonth() + 1) + '월 ' + a.getUTCDate() + '일' + UPD_T;
  }
  /* '가장 많이 늘어난/줄어든 곳'은 어느 무리(모집단) 안에서 1등인지 함께 — engine #381 ChatGPT 12/19: '구리시 −71.5%'에 비교 모집단 137개(두 달 모두 100건 이상) 표기 없음.
     전국 합계(kr_total)는 모든 시·군·구를 더한 값이라 모집단 문구를 붙이지 않아요(n_sgg 는 순위용 숫자라 전국 합계와 무관) */
  function popN(ts) {
    var b = ts && ts.basis, n = b && b.n_sgg;
    if (!/^sgg_/.test(String(ts && ts.k || '')) || typeof n !== 'number' || !(n > 0) || n !== Math.floor(n)) return '';
    return ' · 비교 대상: 두 달 모두 거래 100건 이상인 ' + n.toLocaleString('ko-KR') + '개 시·군·구 중';
  }
  function drawDash(d) {
    var el = $('h2Dash'); if (!el) return;
    var box = $('h2DB');
    var ok = function (x) { return x && typeof x.text === 'string' && x.text && !/실시간|NaN|undefined/.test(x.text); };
    if (!d || d.v !== 1 || !ok(d.trades)) { put(box, d ? 'calc' : 'fail', {}, loadDash); return; }
    var cells = [d.trades, d.complexes, d.stat_kinds].filter(ok);
    if (d.solved_show === true && typeof d.solved_text === 'string' && d.solved_text && typeof d.solved === 'number' && d.solved >= 1000) cells.push({ text: d.solved_text, updated_text: '' });
    var cell = function (x) { var m = /^(.*?)\s*([\d,]+\s*\S*)$/.exec(x.text), k = m ? m[1] : '', v = m ? m[2] : x.text;
      return '<div><b>' + esc(v) + '</b><small>' + esc(k) + '</small>' + (agoK(x) ? '<i>' + esc(agoK(x)) + '</i>' : '') + '</div>'; };
    var ts = d.today_stat, tsOk = ts && typeof ts.text === 'string' && ts.text && !/실시간|NaN|undefined/.test(ts.text);
    el.innerHTML = '<div class="h2-hd"><h2 id="h2DT">집예보가 모은 자료</h2>' + (d.period && d.period.text ? '<small>' + esc(d.period.text) + '</small>' : '') + '</div>'
      + '<div class="h2-card"><div class="h2-dg">' + cells.map(cell).join('') + '</div>'
      + (tsOk ? '<div class="h2-ts"><div class="h2-lab">오늘의 통계' + (ts.title ? ' · ' + esc(ts.title) : '') + '<small>' + esc(agoK(ts)) + '</small></div><p>' + esc(ts.text) + '</p>'
        + (ts.basis && ts.basis.source ? '<p class="b">근거: ' + esc(ts.basis.source) + (ts.basis.period ? ' · ' + esc(ts.basis.period) : '') + popN(ts) + '</p>' : '') + '</div>' : '')
      + (d.note ? '<p class="h2-dn">' + esc(d.note) + '</p>' : '')
      /* 통계 모음 바로가기(대표 12/24 22:18 '집예보가 보유한 모든 통계를 고객들이 볼 수 있도록') — 모은 자료를 종류·주제별로 보는 화면 */
      + '<a class="h2-dmore" href="' + esc(SITE + 'stats/') + '" data-track="home2_stats_all">통계 모두 보기 <span aria-hidden="true">›</span></a></div>';
  }
  function loadDash() {
    var el = $('h2Dash'); if (el && !$('h2DB')) return Promise.resolve();
    return J(DATA + 'site-stats.json').then(drawDash).catch(function () { put($('h2DB'), 'calc', {}, loadDash); });
  }

  function start() {
    watchGreeting();
    moveBiz(); drawCont(); drawWeekly();
    loadDash();
    J(DATA + 'brief/market.json').then(function (M) {
      today(M); return loadNews(M);
    });
  }

  build();
  /* 다른 스크립트(오늘 카드 계산·시장 온도·관심 단지)는 이 파일보다 늦게 실려서, 화면을 다 읽은 뒤 채움 */
  if (document.readyState === 'complete' || document.readyState === 'interactive' && window.JDJ_TODAY) start();
  else document.addEventListener('DOMContentLoaded', start);
  window.addEventListener('load', moveBiz);
})();
