/* 자동결제(빌링) 카드 등록 창 — 동네 파트너(dongne/)·모닝 브리핑(brief/manage/)이 함께 써요. window.JDJ_BILL
   결제대행사는 NHN KCP 하나(대표 결정 2026-12-08 12:40). NHN KCP 는 자동결제를 제공하지 않기로 해(심사 때 거절) 카드 등록 창은 열지 않아요.
   서버(tools/agent-backend.gs)도 BILLING_OPEN=false 라 고객키를 주지 않아요. 동네 파트너·모닝 브리핑은 '기간을 직접 구매'(자동 연장 없음)로 운영.
   back() 은 예전에 열린 카드 등록에서 돌아온 주소(?bill=…)를 지우는 데만 써요. */
(function (root) {
  'use strict';
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  /** 카드 등록 창 열기 — 자동결제를 제공하지 않아 늘 안내 오류로 끝나요(외부 결제 스크립트를 부르지 않음) */
  function cardAuth(customerKey, clientKey, back, opt) {
    return Promise.reject(new Error('자동 결제는 제공하지 않아요. 이용 기간을 골라 한 번에 결제해 주세요.'));
  }
  /** 돌아온 주소 읽기: { ok, authKey, customerKey, msg } 또는 null. 읽은 뒤 주소에서 지움(새로 고침에 다시 안 보내게) */
  function back() {
    if (typeof location === 'undefined') return null;
    var q = new URLSearchParams(location.search), b = q.get('bill'); if (!b) return null;
    var r = b === 'ok' ? { ok: true, authKey: q.get('authKey') || '', customerKey: q.get('customerKey') || '' } : { ok: false, msg: q.get('message') || '카드 등록을 마치지 못했어요.' };
    ['bill', 'authKey', 'customerKey', 'code', 'message'].forEach(function (k) { q.delete(k); });
    try { history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch (e) {}
    return r;
  }
  var api = { cardAuth: cardAuth, back: back };
  root.JDJ_BILL = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
