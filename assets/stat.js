/* ===== 집예보 익명 이용 통계 (광고 영업용 집계) =====
   - 회원가입이 없으므로 개인을 식별하지 않는 '구간(밴드)' 값만 GA4 맞춤 이벤트로 보냅니다.
   - 사용법: jdjStat('feature_use', {feature:'report'})
             jdjStat('interest_profile', {sido:'서울', sgg:'강남구', budget_band:jdjStat.band(95000), hold_band:jdjStat.hold(5), home_own:jdjStat.own('none')})
   - 아래 허용 목록에 없는 이벤트·파라미터, 형식이 맞지 않는 값(정확한 금액·주소·이름·자유 입력 등)은 전송 전에 버립니다.
   - 같은 이벤트·같은 값은 한 페이지에서 한 번만 보냅니다(이벤트별 상한도 있음).
   - GA4 로딩은 assets/track.js 가 합니다(각 페이지 JDJ_CONFIG.GA4_ID). 운영자가 ID를 바꿀 때는 아래 GA4_ID 상수 하나만 고치면
     JDJ_CONFIG에 ID가 없는 새 페이지(예: tax/)에서도 이 상수로 GA4가 켜집니다.
   - 운영자 안내: tools/stats-guide.md */
(function(){
  const GA4_ID = 'G-V2VR9VL7EM';            // ← GA4 측정 ID (공개되어도 되는 값)
  const C = window.JDJ_CONFIG = window.JDJ_CONFIG || {};
  const PAGE = C.tool || (location.pathname.split('/').filter(Boolean)[1] || 'home');

  /* GA4가 아직 없으면(새 페이지가 track.js 없이 stat.js만 넣은 경우) 직접 켭니다 */
  if (!window.gtag && GA4_ID && !C.NO_GA){
    const s = document.createElement('script'); s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(GA4_ID);
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function(){ dataLayer.push(arguments); };
    gtag('js', new Date());
    const clean = window.JDJ_CLEAN_URL ? window.JDJ_CLEAN_URL(location.href) : location.origin+location.pathname;
    gtag('set', {page_location: clean, page_referrer: ''});
    gtag('config', GA4_ID, {page_location: clean});
  }

  /* ---------- 구간 만들기 ---------- */
  const OWN = {none:'무주택', first:'생애최초', one:'1주택', multi:'다주택', own:'유주택', '0':'무주택', '1':'1주택', '2':'다주택'};
  const RG = {seoul:'서울', ggreg:'경기 규제지역', capfree:'비규제 수도권', local:'지방 비규제', reg:'규제지역'};
  const SIDO_SHORT = {'서울특별시':'서울','부산광역시':'부산','대구광역시':'대구','인천광역시':'인천','광주광역시':'광주','전남광주통합특별시':'전남광주',
    '대전광역시':'대전','울산광역시':'울산','세종특별자치시':'세종','경기도':'경기','강원특별자치도':'강원','강원도':'강원','충청북도':'충북','충청남도':'충남',
    '전북특별자치도':'전북','전라북도':'전북','전라남도':'전남','경상북도':'경북','경상남도':'경남','제주특별자치도':'제주',
    '지역 상관없음':'상관없음','전국':'상관없음'};   /* 내 집 마련 '지역 상관없음' 선택 */
  const SIDO_OK = new Set(Object.values(SIDO_SHORT));
  /* 예산·금액(만원) → 1억 단위 구간 */
  function band(man){ man = +man; if (!isFinite(man) || man <= 0) return '없음'; const e = Math.floor(man/10000);
    return e < 1 ? '1억 미만' : e >= 30 ? '30억 이상' : `${e}~${e+1}억`; }
  /* 예상 보유 기간(년) → 구간 */
  function hold(y){ y = +y; if (!isFinite(y) || y <= 0) return ''; return y <= 2 ? '2년 이하' : y <= 5 ? '3~5년' : y <= 9 ? '6~9년' : '10년 이상'; }
  /* 청약 가점(0~84) → 10점 구간 */
  function score(p){ p = Math.round(+p); if (!isFinite(p) || p < 0) return ''; if (p >= 80) return '80~84점'; const b = Math.floor(p/10)*10; return `${b}~${b+9}점`; }
  const own = v => OWN[v] || '';
  const sido = v => { v = String(v||'').trim(); return SIDO_SHORT[v] || (SIDO_OK.has(v) ? v : ''); };
  const regionGroup = v => RG[v] || '';

  /* ---------- 허용 목록 ---------- */
  const EV = {feature_use:6, interest_profile:15, chungyak_result:3, report_share:5, compare_use:3, ad_view:6, ad_click:10, share_click:10, share_visit:1, ask_use:8, nar_open:12, brief_cta:12, join_cta:20, ask_n:5};   // join_cta = 가치 순간 가입 권유(자리·보임/누름/닫기/완료) · ask_n = 이번 방문 질문 수(1·3·5·10번째에 한 번씩) // 이벤트별 페이지당 상한
  const FEATURES = ['buy','report','switch','redev','villa','chungyak','tax','compare','consult','premium','mine','bunyang','ad_apply','price_sheet','agent_chat','jeonse','ad_inquiry','jeonse_checklist','ask'];
  const SPOTS = ['report_top','report_rank','report_near','report_compare','report_leader','switch_top','switch_compare','switch_pick','bunyang_deal','premium','mine'];
  const PAGES = ['home','buy','report','switch','villa','chungyak','tax','agent','calc','mine','bunyang','bunyang_apply','jeonse','ad','ask','assistant','solve','login','safety','refi','calendar'];   // assistant·solve = 내 비서·고민 해결(그동안 page 값이 버려지던 곳)
  const SHARE_TOOLS = ['chungyak','report','mine','switch','jeonse','checklist','tax','villa','ask','rank','home','page','brief_card'];   // home·page = 머리줄 '공유' 단추·첫 화면 소개 칸(assets/share-head.js)
  const P = {
    feature:     v => FEATURES.includes(v) || /^[a-z][a-z0-9_]{1,30}$/.test(v),                      // 코드가 정한 기능 이름(영문 소문자)만 — 사람이 쓴 글은 못 지나감(길잡이·내 비서 guide_topic 등이 그동안 버려지던 것)
    k:           v => /^[a-z][a-z0-9_]{0,30}$/.test(v),                                             // 기능 안 갈래(예: 내 비서 답 종류 refi·news_rate) — 영문 소문자 코드만
    trig:        v => ['jeonse_alert','home','tax_cal','value_alert','chat_save','fav','compare'].includes(v),   // 가입 권유 자리(assets/join-nudge.js)
    page:        v => PAGES.includes(v),
    from:        v => PAGES.includes(v) || v === 'compare',
    sido:        v => SIDO_OK.has(v),
    sgg:         v => /^[가-힣]{1,6}(시|군|구)( [가-힣]{1,5}구)?$/.test(v),
    region_group:v => Object.values(RG).includes(v),
    budget_band: v => /^(없음|1억 미만|30억 이상|([1-9]|[12][0-9])~([2-9]|[1-3][0-9])억)$/.test(v),
    hold_band:   v => ['2년 이하','3~5년','6~9년','10년 이상'].includes(v),
    home_own:    v => Object.values(OWN).includes(v),
    score_band:  v => /^(80~84점|[0-7]0~[0-7]9점|0~9점)$/.test(v),
    method:      v => ['share','copy','image','link','kakao'].includes(v),                                // link = 휴대폰 공유창으로 링크 · kakao = 카카오톡으로 보내기
    tool:        v => SHARE_TOOLS.includes(v),                                                      // 공유한 결과 화면(assets/share.js)
    place:       v => ['top','mid','bottom','header','home_cta','card'].includes(v),               // 공유 단추 위치: 상단 아이콘·중간 카드·아래 단추·모든 화면 머리줄·첫 화면 소개 칸·중개사 손님 카드
    mode:        v => ['summary','detail'].includes(v),                                             // 공유 방식: 요약(개인 숫자 없음)·가족과 자세히(값 자체는 보내지 않음)
    n:           v => Number.isInteger(v) && v >= 0 && v <= 10,                                     // ask_n: 1·3·5·10
    danji:       v => /^\d{5}\|[^|]{1,20}\|[^|]{1,60}$/.test(v),                                    // '단지 이름으로 물어보기'로 찾은 공개 단지(구코드|동|단지명)만 — 내 집·주소·금액은 보내지 않음
    spot:        v => SPOTS.includes(v),                                                            // 시세 흐름 보기 단추 위치
    slot:        v => ['bunyang','buy','switch','villa','chungyak','tax'].includes(v),              // 분양 광고 노출 위치
    line:        v => ['r1','r2','r3','price','watch','fit','all','trust','term','jr','jflow','hug','jw','jgu','jsup','jmig','jpol','zone','land','age','right','deal','yield','rate','dem','osup','score','cgt','loan','cost','top','cut','pick','past','time'].includes(v),                     // 분석 설명 '자세히 보기'를 연 줄 종류(assets/narrative.js) — 단지·금액 없음
    cta_at:      v => ['home_card','mine_res','buy_res','ta_done','watch_star','strip'].includes(v) || /^slot_[a-z][a-z_]{2,30}$/.test(v),   // 모닝 브리핑 권유 자리(assets/brief-cta.js · 광고 칸의 집예보 소식 slot_칸이름)
    act:         v => ['view','click','close','sub','done'].includes(v),                               // done = 가입·로그인 완료(join_cta)                                     // 권유: 보임·누름·닫기·체험 시작(구독 화면)
    ad_kind:     v => ['아파트','오피스텔','도시형생활주택','민간임대','무순위·잔여세대','기타'].includes(v)
  };
  function clean(params){
    const out = {};
    for (const [k, v] of Object.entries(params||{})){
      if (v === '' || v == null) continue;
      if (P[k] && P[k](v)) out[k] = v;
      else if (window.JDJ_DEBUG) console.warn('[jdjStat] 버린 값', k, v);
    }
    return out;
  }

  const sent = new Set(), cnt = {}, timers = {};
  function jdjStat(ev, params){
    try{
      if (!EV[ev]) { if (window.JDJ_DEBUG) console.warn('[jdjStat] 허용되지 않은 이벤트', ev); return false; }
      const p = clean(Object.assign({page: PAGE}, params));
      if (Object.keys(p).length < 2) return false;               // 쓸 만한 값이 하나도 안 남으면 보내지 않음
      const need = {join_cta:'trig', ask_n:'n'}[ev]; if (need && p[need] == null) return false;   // 꼭 있어야 하는 값이 버려졌으면 보내지 않음
      const key = ev + '|' + JSON.stringify(Object.keys(p).sort().map(k=>[k,p[k]]));
      if (sent.has(key) || (cnt[ev]||0) >= EV[ev]) return false;
      sent.add(key); cnt[ev] = (cnt[ev]||0) + 1;
      if (window.gtag) gtag('event', ev, p);
      if (ev === 'feature_use' && p.feature) count('f:' + p.feature); else if (ev === 'join_cta') count('j:' + p.trig + ':' + p.act);   // 우리 서버 하루 합계에도(아래 count)
      (window.JDJ_STAT_LOG = window.JDJ_STAT_LOG || []).push([ev, p]);
      if (window.JDJ_DEBUG) console.log('[jdjStat]', ev, p);
      return true;
    }catch(_){ return false; }
  }
  /* 입력이 멈춘 뒤(ms) 한 번 보내기: 계산 결과가 자주 바뀌는 화면용 */
  jdjStat.later = (id, fn, ms) => { clearTimeout(timers[id]); timers[id] = setTimeout(()=>{ try{ fn(); }catch(_){} }, ms||2500); };
  /* ---------- 우리 서버 하루 합계(대표 2026-12-12 09:32 — 광고 영업용, 개인 식별자 없음) ----------
     이 기기에서 센 숫자만 모아(localStorage jdj_use — 날짜·열쇠·횟수) 화면을 떠날 때·5분마다 서버(action=useStat)로 보내고 비움.
     dau = 이 기기 오늘 첫 방문이면 1(기기 번호·해시를 만들거나 보내지 않음) · ses = 방문(탭) 시작 · q 질문 · ai/rule 답 종류 · f:기능 · j:자리:행동
     질문 글·금액·주소는 여기로 오지 않음(열쇠 형식으로 막음). 서버 주소가 없는 화면에서는 모아 두었다가 다음 화면에서 보냄 */
  const UK = 'jdj_use', UKEY = /^(dau|ses|q|ai|rule|f:[a-z][a-z0-9_]{1,30}|j:(jeonse_alert|home|tax_cal|value_alert|chat_save|fav|compare):(view|click|close|done))$/;
  const kst = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const uget = () => { try { const o = JSON.parse(localStorage.getItem(UK) || 'null'); return o && o.d && o.c ? o : null; } catch (_) { return null; } };
  const uset = o => { try { localStorage.setItem(UK, JSON.stringify(o)); } catch (_) {} };
  function count(k, n){
    try {
      if (!UKEY.test(String(k))) return false;
      const d = kst(); let o = uget();
      if (o && o.d !== d) { flush(); o = uget(); }
      if (!o || o.d !== d) o = { d, c: {} };
      if (Object.keys(o.c).length >= 60 && o.c[k] == null) return false;
      o.c[k] = Math.min(500, (o.c[k] || 0) + (n || 1)); uset(o); return true;
    } catch (_) { return false; }
  }
  function flush(){
    try {
      const o = uget(); if (!o || !Object.keys(o.c).length) return false;
      const api = (window.JDJ_AGENTS && window.JDJ_AGENTS.api) || ((window.JDJ_SITE || {}).API) || '';
      if (!/^https:\/\//.test(api)) return false;
      const body = JSON.stringify({ action: 'useStat', d: o.d, c: o.c });
      const ok = navigator.sendBeacon ? navigator.sendBeacon(api, body) : (fetch(api, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' } }), true);
      if (ok) { try { localStorage.removeItem(UK); } catch (_) {} }
      return ok;
    } catch (_) { return false; }
  }
  jdjStat.count = count; jdjStat.flush = flush;
  /* 오늘 첫 방문·이번 방문 시작 */
  try {
    const d = kst();
    if (localStorage.getItem('jdj_use_day') !== d) { localStorage.setItem('jdj_use_day', d); count('dau'); }
    if (!sessionStorage.getItem('jdj_use_ses')) { sessionStorage.setItem('jdj_use_ses', '1'); count('ses'); }
  } catch (_) {}
  try { document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); }); addEventListener('pagehide', flush); setInterval(flush, 300000); } catch (_) {}
  Object.assign(jdjStat, {band, hold, score, own, sido, regionGroup});
  window.jdjStat = jdjStat;

  /* 공유 링크로 들어온 방문(assets/share.js 가 붙이는 utm_source=share&utm_campaign=화면) — 화면 이름·공유 방식만, 개인정보 없음 */
  try{ const q = new URLSearchParams(location.search);
    if (q.get('utm_source') === 'share') jdjStat('share_visit', {tool: q.get('utm_campaign') || '', mode: window.JDJ_SHARED_IN ? 'detail' : 'summary'}); }catch(_){}

  /* 상담 신청 버튼(data-track 에 consult 가 들어간 링크)은 모든 페이지에서 공통으로 집계 */
  document.addEventListener('click', e=>{
    const t = e.target.closest && e.target.closest('[data-track]');
    if (t && /consult/.test(t.dataset.track)) jdjStat('feature_use', {feature:'consult', from: PAGE});
  }, true);
})();
