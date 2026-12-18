/* 내 비서 알림(웹 푸시) — 화면 쪽. 서비스 워커(sw.js)의 push·notificationclick 과 함께 써요. 시험: tools/assistant-test.js
   설계: 비공개 엔진 docs/collab/37-ai-assistant-launch.md 6장·10장(대표 결정 2026-12-04 16:53).
   - 서버에는 '깨우기 신호'를 받을 기기 알림 주소(브라우저가 만든 푸시 주소)만 보내요. 문장·관심 단지·이름·연락처는 보내지 않아요.
     '중요한 일 바로 알림'에 따로 동의한 사람만 관심 지역 시·군·구 코드(최대 3개)를 함께 보내요(그 지역에 일이 생겼을 때만 깨우려고).
   - 알림 문장은 휴대폰이 직접 만들어요: 서비스 워커가 공개 자료를 받아 기기 안에 저장된 관심 지역·단지로 계산(assets/assistant-core.js pushText).
   - 열쇠(VAPID 공개 열쇠)가 아직 없으면 구독하지 않아요 — [시험 알림]은 서버 없이 이 기기에서만 띄워요.
   - 앱을 열면 하루 한 번 '열림' 표시(기기 번호만)를 보내요 — 180일 동안 알림 도착·앱 열림이 모두 없으면 알림 신청만 정리(관심 단지·내 집은 지우지 않아요).
   window.JDJ_APUSH = { support, ios, standalone, state, subscribe, unsubscribe, touch, test, subBody, unsubBody, openBody, STORE } */
(function (root) {
  'use strict';
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  var STORE = 'jdj_apush';   // 이 기기: {id(서버가 준 기기 번호 — 알림 주소를 바꾼 값), m(아침), u(중요), t(마지막 열림 표시 날짜)}
  var CODE = /^\d{5}$/;
  var ls = { get: function (k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { root.localStorage.setItem(k, v); } catch (e) {} }, del: function (k) { try { root.localStorage.removeItem(k); } catch (e) {} } };
  function api() { return (root.JDJ_AGENTS && root.JDJ_AGENTS.api) || ''; }
  function today() { return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); }
  function load() { try { var j = JSON.parse(ls.get(STORE) || 'null'); return j && typeof j === 'object' ? j : {}; } catch (e) { return {}; } }
  function support() { return typeof navigator !== 'undefined' && 'serviceWorker' in navigator && typeof root.PushManager !== 'undefined' && typeof root.Notification !== 'undefined'; }
  function ios() { return typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent || ''); }
  function standalone() { try { return !!(root.matchMedia && root.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; } catch (e) { return false; } }

  /* ---------- 서버로 보내는 몸통(정해진 칸만 — 시험이 칸 이름을 검사해요) ---------- */
  function subBody(endpoint, opt, pv, prev) {
    opt = opt || {};
    var g = opt.urgent ? (opt.codes || []).map(String).filter(function (c, i, a) { return CODE.test(c) && a.indexOf(c) === i; }).slice(0, 3) : [];
    var b = { action: 'pushSub', e: String(endpoint || ''), m: opt.morning === false ? 0 : 1, g: g, pv: pv ? 1 : 0 };
    if (/^[a-f0-9]{32}$/.test(String(prev || ''))) b.prev = String(prev);   // #196 예전 기기 번호(주소가 바뀌었을 때 대표 기기 연결을 서버가 옮기도록 — 번호만)
    return b;
  }
  var PREV = 'jdj_apush_prev';   // 알림을 끈 뒤 다시 켤 때 쓰는 예전 기기 번호(32자 해시만)
  function prevId() { var s = load(); return s.id || ls.get(PREV) || ''; }
  function unsubBody(endpoint) { return { action: 'pushUnsub', e: String(endpoint || '') }; }
  function openBody(id) { return { action: 'pushOpen', id: String(id || '').replace(/[^a-f0-9]/g, '').slice(0, 40) }; }
  function post(body) {
    if (!api()) return Promise.resolve({ ok: false, err: 'noapi' });
    return fetch(api(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, err: 'net' }; });
  }

  /* ---------- 서비스 워커·열쇠 ---------- */
  function reg() {
    if (!support()) return Promise.resolve(null);
    return navigator.serviceWorker.getRegistration(JB.SITE).then(function (r) { return r || navigator.serviceWorker.register(JB.SITE + 'sw.js', { scope: JB.SITE }); })
      .then(function () { return navigator.serviceWorker.ready; }).catch(function () { return null; });
  }
  function key() {
    var c = (root.JDJ_SITE || {}).PUSH_PUBLIC_KEY;
    if (c) return Promise.resolve(String(c));
    if (!api()) return Promise.resolve('');
    return fetch(api() + '?action=pushKey').then(function (r) { return r.json(); }).then(function (j) { return j && j.ok && j.key ? String(j.key) : ''; }).catch(function () { return ''; });
  }
  function b64u(s) {
    var p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')), a = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return a;
  }

  /** 지금 상태: {support, perm, on, m, u} */
  function state() {
    var s = load();
    return { support: support(), perm: typeof Notification !== 'undefined' ? Notification.permission : 'default', on: !!s.id, m: !!s.m, u: !!s.u, ios: ios(), standalone: standalone() };
  }
  /** 알림 받기 → {ok, why:'support'|'ios'|'denied'|'nokey'|'server'} */
  function subscribe(opt, pv) {
    if (!support()) return Promise.resolve({ ok: false, why: ios() && !standalone() ? 'ios' : 'support' });
    return Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') return { ok: false, why: 'denied' };
      return key().then(function (k) {
        if (!k) return { ok: false, why: 'nokey' };
        return reg().then(function (r) {
          if (!r) return { ok: false, why: 'support' };
          return r.pushManager.getSubscription().then(function (old) { return old || r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(k) }); })
            .then(function (sub) {
              return post(subBody(sub.endpoint, opt, pv, prevId())).then(function (res) {
                if (!res || !res.ok || !res.id) return { ok: false, why: 'server' };
                ls.set(STORE, JSON.stringify({ id: res.id, m: opt && opt.morning === false ? 0 : 1, u: opt && opt.urgent ? 1 : 0, t: today() })); ls.del(PREV);
                return { ok: true };
              });
            });
        });
      });
    }).catch(function () { return { ok: false, why: 'server' }; });
  }
  /** 알림 끄기: 서버에서 이 기기 알림 주소를 지우고 브라우저 구독도 끊어요 */
  function unsubscribe() {
    return reg().then(function (r) { return r ? r.pushManager.getSubscription() : null; }).then(function (sub) {
      var was = load().id; if (/^[a-f0-9]{32}$/.test(String(was || ''))) ls.set(PREV, String(was));
      ls.del(STORE);
      if (!sub) return { ok: true };
      var e = sub.endpoint;
      return sub.unsubscribe().catch(function () {}).then(function () { return post(unsubBody(e)); }).then(function () { return { ok: true }; });
    }).catch(function () { ls.del(STORE); return { ok: true }; });
  }
  /** 앱을 열었다는 표시(하루 한 번, 기기 번호만) */
  function touch() {
    var s = load(); if (!s.id || s.t === today()) return Promise.resolve(false);
    s.t = today(); ls.set(STORE, JSON.stringify(s));
    return post(openBody(s.id)).then(function () { return true; });
  }
  /** 시험 알림: 서버 없이 이 기기에서만 */
  function test(title, body, url) {
    if (!support()) return Promise.resolve({ ok: false, why: ios() && !standalone() ? 'ios' : 'support' });
    return Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') return { ok: false, why: 'denied' };
      return reg().then(function (r) {
        if (!r) return { ok: false, why: 'support' };
        return r.showNotification(title, { body: body, tag: 'jdj-asst', icon: JB.SITE + 'assets/icons/zy-icon-192.png', badge: JB.SITE + 'assets/icons/zy-badge-96.png', data: { u: url || location.pathname + '?from=push' } }).then(function () { return { ok: true }; });
      });
    }).catch(function () { return { ok: false, why: 'support' }; });
  }

  var API = { STORE: STORE, support: support, ios: ios, standalone: standalone, state: state, subscribe: subscribe, unsubscribe: unsubscribe, touch: touch, test: test, subBody: subBody, unsubBody: unsubBody, openBody: openBody };
  root.JDJ_APUSH = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
