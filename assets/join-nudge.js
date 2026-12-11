/* 가치 있는 순간에만 '10초 가입' 한 줄(대표 2026-12-12 08:28 — 가입 없이도 최대한 다 보여 주되, 가입은 좋은 서비스로 자연스럽게)
   원칙: 답·화면을 절대 막지 않음 · 가입하지 않아도 이 기기에서 그대로 씀(가입하면 다른 기기 이어 보기·알림·기록) · 카카오 한 번 누름(긴 양식 없음)
         · 같은 자리는 '다음에'를 누르면 7일 동안 다시 안 보임 · 이미 로그인했거나 로그인이 꺼져 있으면(카카오 키 없음) 아무것도 안 그림
   자리(trig): jeonse_alert 전세 만기 알림 · home 내 집 등록 · tax_cal 보유세 달력 · value_alert 가치 변화 알림 · chat_save 대화 3번 이상 도움 된 뒤 · fav 관심 단지 · compare 비교 결과
   통계(assets/stat.js join_cta — 자리·보임/누름/닫기/가입 완료만, 문장·금액·주소 없음) → 가입 전환율을 자리별로 셈
   기기에 남기는 것: 닫은 자리와 날짜(jdj_join_x), 이번 방문 도움 된 답 수(sessionStorage jdj_ans_n) — 개인정보 없음
   window.JDJ_JOIN / node require — 시험 tools/join-moments-test.js */
(function (root) {
  'use strict';
  const TRIG = {
    jeonse_alert: '만기 3개월 전 알림과 등기 변동 소식을 받으려면',
    home: '등록한 내 집을 다른 기기에서도 이어 보고 알림을 받으려면',
    tax_cal: '재산세·종부세 날짜를 다른 기기에서도 보고 미리 알림을 받으려면',
    value_alert: '내 집 공시가격·주변 거래 변화를 알림으로 받으려면',
    chat_save: '지금까지 나눈 상담을 다른 기기에서도 이어 보려면',
    fav: '관심 단지를 휴대폰·PC 어디서든 같이 보려면',
    compare: '비교 결과를 저장해 두고 다시 보려면'
  };
  const XK = 'jdj_join_x', NK = 'jdj_ans_n', SK = 'jdj_join_seen', DAYS = 7;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = k => { try { return k === 's' ? root.sessionStorage : root.localStorage; } catch (e) { return null; } };
  const get = (s, k) => { try { const st = store(s); return st ? st.getItem(k) : null; } catch (e) { return null; } };
  const set = (s, k, v) => { try { const st = store(s); if (st) st.setItem(k, v); } catch (e) {} };
  const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const stat = (trig, act) => { try { if (root.jdjStat) root.jdjStat('join_cta', { trig, act }); } catch (e) {} };
  /* 로그인 기능이 켜져 있는지(카카오 키 + 서버 주소) · 이미 로그인했는지 — auth.js 가 없어도 같은 기준으로 판단 */
  function loginOn() {
    if (root.JDJ_AUTH && root.JDJ_AUTH.on) return !!root.JDJ_AUTH.on();
    const S = root.JDJ_SITE || {}; return !!String(S.KAKAO_JS_KEY || '').trim() && !!((root.JDJ_AGENTS && root.JDJ_AGENTS.api) || S.API);
  }
  function member() {
    if (root.JDJ_AUTH && root.JDJ_AUTH.user) return !!root.JDJ_AUTH.user();
    return !!get('l', 'jdj_auth');
  }
  function dismissed(trig, now) {
    let o = {}; try { o = JSON.parse(get('l', XK) || '{}') || {}; } catch (e) { o = {}; }
    const d = o[trig]; if (!d) return false;
    const n = now || today(); return (Date.parse(n) - Date.parse(d)) / 864e5 < DAYS;
  }
  function dismiss(trig, now) {
    let o = {}; try { o = JSON.parse(get('l', XK) || '{}') || {}; } catch (e) { o = {}; }
    o[trig] = now || today(); set('l', XK, JSON.stringify(o));
  }
  /** 보여 줄지 — 자리 이름이 맞고, 로그인이 켜져 있고, 회원이 아니고, 7일 안에 닫지 않았을 때 */
  function want(trig, now) { return !!TRIG[trig] && loginOn() && !member() && !dismissed(trig, now); }
  /** 상자 HTML(못 보여 주면 ''). base = 사이트 앞머리(예: '/jangdaejang-calc/') */
  function html(trig, base) {
    if (!want(trig)) return '';
    /* 보임은 이번 방문에 자리마다 한 번만 셈 */
    const seen = (get('s', SK) || '').split(',');
    if (seen.indexOf(trig) < 0) { set('s', SK, seen.concat([trig]).filter(Boolean).join(',')); stat(trig, 'view'); }
    return `<div class="jdj-join" data-join-box="${esc(trig)}"><p><b>${esc(TRIG[trig])} 10초 가입</b>하면 돼요. 가입하지 않아도 지금처럼 이 기기에서 그대로 쓸 수 있어요.</p>`
      + `<div class="jdj-join-a"><a class="jdj-join-go" href="${esc((base || '/') + 'login/?from=join_' + trig)}" data-join="${esc(trig)}">카카오로 10초 가입</a><button type="button" data-join-x="${esc(trig)}">다음에</button></div></div>`;
  }
  const CSS = '.jdj-join{margin:10px 0;border:1px solid #E5E8EB;border-radius:14px;padding:12px 14px;background:#FAFBFC}.jdj-join p{margin:0 0 8px;font-size:14px;line-height:1.55;color:#3E4754;word-break:keep-all}'
    + '.jdj-join-a{display:flex;gap:8px;flex-wrap:wrap}.jdj-join-go{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;border-radius:12px;background:#FEE500;color:rgba(0,0,0,.85);font-weight:700;text-decoration:none}'
    + '.jdj-join-a button{min-height:44px;padding:0 14px;border:1px solid #E5E8EB;border-radius:12px;background:#fff;color:#4E5968;font:inherit}';
  function style() {
    if (typeof document === 'undefined' || document.getElementById('jdjJoinCss')) return;
    const x = document.createElement('style'); x.id = 'jdjJoinCss'; x.textContent = CSS; document.head.appendChild(x);
  }
  /** 이번 방문에서 도움 된 답(카드) 하나 더 → 지금까지 수 */
  function answered() { const n = (+get('s', NK) || 0) + 1; set('s', NK, String(n)); return n; }
  if (typeof document !== 'undefined') {
    style();
    document.addEventListener('click', e => {
      const go = e.target.closest && e.target.closest('[data-join]');
      if (go) {
        const trig = go.getAttribute('data-join'); stat(trig, 'click');
        /* 가입 뒤 돌아올 곳 = 지금 화면(auth.js 와 같은 열쇠) · 누른 자리(가입 완료 통계용) */
        set('s', 'jdj_auth_back', location.pathname + location.search + location.hash); set('s', 'jdj_join_from', 'join_' + trig);
        if (root.JDJ_AUTH && root.JDJ_AUTH.on && root.JDJ_AUTH.on()) { e.preventDefault(); root.JDJ_AUTH.login('join_' + trig); }   // 한 번 누르면 바로 카카오
        return;
      }
      const x = e.target.closest && e.target.closest('[data-join-x]');
      if (x) { const trig = x.getAttribute('data-join-x'); dismiss(trig); stat(trig, 'close'); const b = x.closest('.jdj-join'); if (b) b.remove(); }
    });
  }
  const API = { TRIG, want, html, dismiss, dismissed, answered, loginOn, member, CSS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_JOIN = API;
})(typeof window !== 'undefined' ? window : globalThis);
