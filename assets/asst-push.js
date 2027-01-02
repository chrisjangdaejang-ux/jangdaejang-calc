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
  /* 알림에 원고를 직접 실어 보내려면(대표 12/18 '사슬을 줄여라' — 기기가 서버에 다시 묻지 않게) 기기 공개 암호 키 두 개가 필요해요.
     브라우저가 만든 공개 키(p256dh·auth)만 — 개인을 알아볼 수 있는 값이 아니에요. 모양이 맞을 때만 보냄 */
  function sessOf() { try { var A = root.JDJ_AUTH; return A && A.sessTok ? String(A.sessTok() || '') : ''; } catch (e) { return ''; } }
  function keysOf(sub) {
    try { var j = sub && sub.toJSON ? sub.toJSON() : null, k = j && j.keys; if (k && /^[A-Za-z0-9_-]{80,100}$/.test(String(k.p256dh || '')) && /^[A-Za-z0-9_-]{16,32}$/.test(String(k.auth || ''))) return { p: String(k.p256dh), a: String(k.auth) }; } catch (e) {}
    return null;
  }
  function subBody(endpoint, opt, pv, prev, keys, dg) {
    opt = opt || {};
    var g = opt.urgent ? (opt.codes || []).map(String).filter(function (c, i, a) { return CODE.test(c) && a.indexOf(c) === i; }).slice(0, 3) : [];
    var b = { action: 'pushSub', e: String(endpoint || ''), m: opt.morning === false ? 0 : 1, g: g, pv: pv ? 1 : 0 };
    if (/^[a-f0-9]{32}$/.test(String(prev || ''))) b.prev = String(prev);
    if (keys && /^[A-Za-z0-9_-]{80,100}$/.test(String(keys.p || '')) && /^[A-Za-z0-9_-]{16,32}$/.test(String(keys.a || ''))) b.k = { p: String(keys.p), a: String(keys.a) };   // 원고를 알림에 직접 실을 때 쓰는 공개 키
    var st = sessOf();   // 12/18 20:14 대표 시험: 대표 휴대폰이 '미리 보기' 기기가 아니어서 세션을 안 보냄 → 서버가 대표 기기로 표시 못 함(보낼 대표 기기 0대).
    if (typeof dg === 'string' && /^[a-z0-9|.:_-]{3,80}$/.test(dg)) b.dg = dg;   // 12/23 v206 기기 진단 한 줄(dgOf — 브라우저 종류·판·앱/탭·서비스 워커 판·알림 허용, 개인 정보 없음)
    if (/^[0-9a-f]{64}$/.test(st)) b.s = st;   // 카카오 로그인한 기기면 세션을 보내고, 서버가 운영자 계정인지 직접 확인해 '대표 기기'로 표시(대표가 아닌 계정은 0 — 기기 번호 자동 재지정 아님, v168 보안 원칙 그대로)   // 미리 보기 기기만: 카카오 로그인 세션 → 서버가 대표 운영자 계정인지 확인해 '대표 기기'로 표시(기기 번호 자동 재지정 대신 — ChatGPT 보안 검토 v168)   // #196 예전 기기 번호(주소가 바뀌었을 때 대표 기기 연결을 서버가 옮기도록 — 번호만)
    return b;
  }
  /* 12/23 v206 기기 진단(대표 12/23 '비서톡 알림 안 왔는데?' — 푸시 서비스는 받았다는데 휴대폰은 조용함): 어느 브라우저(삼성 인터넷 sb·크롬 cr + 큰 판 번호)인지,
     홈 화면 앱(app)인지 탭(tab)인지, 이 기기에서 실제로 돌고 있는 서비스 워커 판(저장소 이름 jdj-v…), 서비스 워커 상태(a 실행 중·w 대기·i 설치 중), 알림 허용(n:)·푸시 허용(p:)만.
     → 'sb31|tab|v837|a1w0i0|n:granted|p:granted'. 알림 주소·키·이름·위치는 넣지 않아요 */
  function dgOf(r) {
    try {
      var ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '', m = /SamsungBrowser\/(\d+)/.exec(ua) || null, c = m ? null : /Chrome\/(\d+)/.exec(ua);
      var br = m ? 'sb' + m[1] : c ? 'cr' + c[1] : /Firefox\/(\d+)/.test(ua) ? 'ff' : /Safari\//.test(ua) ? 'sf' : 'ot';
      var st = r ? 'a' + (r.active ? 1 : 0) + 'w' + (r.waiting ? 1 : 0) + 'i' + (r.installing ? 1 : 0) : 'r0';
      var n = typeof Notification !== 'undefined' ? String(Notification.permission) : 'none';
      var cv = root.caches && root.caches.keys ? root.caches.keys().then(function (ks) { return ks.filter(function (k) { return /^jdj-v\d+$/.test(k); }).map(function (k) { return k.slice(4); }).sort().slice(-2).join('.') || 'v0'; }).catch(function () { return 'v0'; }) : Promise.resolve('v0');
      var pp = r && r.pushManager && r.pushManager.permissionState ? r.pushManager.permissionState({ userVisibleOnly: true }).then(String).catch(function () { return 'err'; }) : Promise.resolve('none');
      return Promise.all([cv, pp]).then(function (a) { return [br, standalone() ? 'app' : 'tab', a[0], st, 'n:' + n, 'p:' + a[1]].join('|').toLowerCase().replace(/[^a-z0-9|.:_-]/g, '').slice(0, 80); }).catch(function () { return ''; });
    } catch (e) { return Promise.resolve(''); }
  }
  var PREV = 'jdj_apush_prev';   // 알림을 끈 뒤 다시 켤 때 쓰는 예전 기기 번호(32자 해시만)
  function prevId() { var s = load(); return s.id || ls.get(PREV) || ''; }
  function unsubBody(endpoint) { return { action: 'pushUnsub', e: String(endpoint || '') }; }
  function openBody(id) { return { action: 'pushOpen', id: String(id || '').replace(/[^a-f0-9]/g, '').slice(0, 40) }; }
  /** 1/2 알림 켜기가 어느 단계인지 숫자만 — 아이폰인지(w)와 단계 이름(s) 두 칸뿐. 기기 번호·주소·계정 없음 */
  function stepBody(isIos, s) { return { action: 'pushStep', w: isIos ? 'ios' : 'etc', s: String(s || '').replace(/[^a-z]/g, '').slice(0, 5) }; }
  function step(isIos, s) { return post(stepBody(isIos, s)); }
  function post(body) {
    if (!api()) return Promise.resolve({ ok: false, err: 'noapi' });
    return fetch(api(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined }).then(function (r) { return r.ok === false ? { ok: false, err: 'http' } : r.json(); }).catch(function () { return { ok: false, err: 'net' }; });
  }

  /* ---------- 한 번에 하나(#1030 8308566390·8310346695) ----------
     켜기·끄기·저절로 다시 연결(여기)과 주소 바뀜·[여기서는 그만 받기](sw.js)는 같은 자물쇠(jdj_push)를 쥔 동안에만 구독·서버 줄·기록을 바꿈. 자물쇠 밖에서 바꾸는 길은 없음.
     25초 안에 차례가 안 오면: 켜기·다시 연결은 하지 않음. 끄기(keep)는 '나중에'라고 답하되 차례가 오면 반드시 함.
     끄기를 누른 뜻(jdj_apush_want = 누른 시각)은 차례를 기다리기 전에 먼저 적음 → 앞의 일이 끝나며 이것을 보고 스스로 멈추고, 이 창이 닫혀도 다음에 열 때 끔 */
  var turn = Promise.resolve(), WANT = 'jdj_apush_want';
  function locks() { try { return navigator.locks && typeof navigator.locks.request === 'function' ? navigator.locks : null; } catch (e) { return null; } }
  function one(fn, busy, keep) {
    var got = false, gone = false, c = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var run = function () { if (gone) return null; got = true; return fn(); };
    var job = turn.then(function () { if (gone) return null; var L = locks(); return L ? L.request('jdj_push', c ? { signal: c.signal } : {}, run) : run(); });
    turn = job.catch(function () {});
    return new Promise(function (ok, no) {
      setTimeout(function () { if (got) return; if (!keep) { gone = true; if (c) c.abort(); } ok(busy()); }, 25000);
      job.then(ok, function (e) { if (!gone) no(e); });
    });
  }
  /* 누른 차례(1/3 8311529324): 켜기·끄기를 누를 때마다 번호표(jdj_apush_tick)를 하나씩 — 시각을 쓰되 앞 번호보다 반드시 큼(같은 1/1000초에 눌러도, 휴대폰 시계를 뒤로 돌려도 차례가 섞이지 않음).
     끄기 = jdj_apush_want 와 kv/pstop 두 곳에 번호(한 곳을 못 적어도 다른 곳으로 앎) · 켜기 = 기록의 on 과 kv/pon(서비스 워커가 봄). 번호를 지우는 일은 없음 — 늦게 끝난 지우기가 새 번호를 없애지 않게, 크기만 견줌 */
  var TICK = 'jdj_apush_tick', tk = 0;
  function tick() { tk = Math.max(Date.now(), tk + 1, +(ls.get(TICK) || 0) + 1, +(ls.get(WANT) || 0) + 1); ls.set(TICK, String(tk)); return tk; }
  function kvPut(k, v) { try { var T = root.JDJ_ATHREAD; return T && T.kvSet ? Promise.race([Promise.resolve(T.kvSet(k, v)), new Promise(function (y) { setTimeout(function () { y(false); }, 1500); })]).then(function (r) { return r === true; }).catch(function () { return false; }) : Promise.resolve(false); } catch (e) { return Promise.resolve(false); } }
  /** 이 번호 뒤에 (이 브라우저의 어느 창에서든) 끄기를 눌렀나 */
  function wantOff(since) { return +(ls.get(WANT) || 0) > since; }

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

  /** 지금 상태: {support, perm, on, m, u, bad} — hold = 다시 연결하는 사이 '그만 받기'를 눌렀는지 읽지 못해 등록을 거둠(켜졌다고 하지 않고, 다음에 열 때 다시 확인) · bad = 서버가 이 기기 등록을 받아 주지 않았거나 열쇠가 없어 보낼 수 없음(통신이 끊긴 것만으로는 bad 아님) */
  function state() {
    var s = load();
    return { support: support(), perm: typeof Notification !== 'undefined' ? Notification.permission : 'default', on: !!s.id && !s.hold, m: !!s.m, u: !!s.u, bad: !!s.id && (!!s.bad || !s.kv), ios: ios(), standalone: standalone() };
  }
  /* 한 번 켜면 계속(대표 12/27·12/29): 이 기기 브라우저가 만든 구독의 auth 를 이 기기에만 기억해 두고, 알림 주소가 바뀌면 SHA-256(예전 auth | 새 주소)로 '같은 기기'임을 서버에 증명.
     서비스 워커(kv/pset)도 같은 값을 써서 앱을 열지 않아도 주소 바뀜을 스스로 알림. auth 자체는 다시 보내지 않음 */
  function hexOf(t) { try { return root.crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(t))).then(function (h) { return Array.prototype.map.call(new Uint8Array(h), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }).catch(function () { return ''; }); } catch (e) { return Promise.resolve(''); } }
  function proof(a, ep) { return /^[A-Za-z0-9_-]{16,32}$/.test(String(a || '')) ? hexOf(a + '|' + ep) : Promise.resolve(''); }
  function proofOff(a, id) { return proof(a, 'off|' + id); }
  function keep(id, a, k) { try { var T = root.JDJ_ATHREAD; if (T && T.kvSet) T.kvSet('pset', id && a ? { id: id, a: a, vk: String(k || '') } : null); } catch (e) {} }
  /** 구독 얻기: 있으면 그대로, 다른 열쇠로 만든 옛 구독이거나 renew 면 끊고 새로 */
  function take(r, k, renew) {
    return r.pushManager.getSubscription().then(function (old) {
      var bad = !!renew;
      try { var ok = old && old.options && old.options.applicationServerKey; if (ok) { var x = new Uint8Array(ok), y = b64u(k); if (x.length !== y.length || Array.prototype.some.call(x, function (v, i) { return v !== y[i]; })) bad = true; } } catch (e) {}
      if (old && !bad) return { sub: old, made: false };
      return (old ? old.unsubscribe().catch(function () { return false; }) : Promise.resolve(true)).then(function () { return r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(k) }); }).then(function (n) { return { sub: n, made: true }; });
    });
  }
  /** 서버에 신청. 서버가 '만료된 주소(gone)'라 하면 딱 한 번 새로 구독해 다시 */
  function send(r, k, opt, pv, prev, a, renew, again, guard) {
    /* guard(저절로 다시 연결할 때만): 구독을 만들기 직전과 서버에 올리기 직전에 '그만 받기'를 다시 봄. 그사이 눌렀으면 방금 만든 구독을 걷고 멈춤 */
    var ask = guard || function () { return Promise.resolve(''); };
    return ask().then(function (h) { return h ? { halt: h } : take(r, k, renew).then(function (t) { return Promise.all([dgOf(r), proof(a, t.sub.endpoint)]).then(function (v) { return ask().then(function (h2) {
      if (h2) return (t.made ? t.sub.unsubscribe().catch(function () {}) : Promise.resolve()).then(function () { return { halt: h2 }; });
      return Promise.resolve().then(function () {
        var b = subBody(t.sub.endpoint, opt, pv, prev, keysOf(t.sub), v[0]); if (b.prev && v[1]) b.pf = v[1];
        return post(b);
      }).then(function (res) { return res && res.gone && !again ? send(r, k, opt, pv, prev, a, true, true, guard) : { res: res, sub: t.sub, made: t.made || !!renew }; });
    }); }); }); });
  }
  /** 알림 받기 → {ok, why:'support'|'ios'|'denied'|'nokey'|'server'} */
  function subscribe(opt, pv) {
    var t0 = tick(); kvPut('ptk', t0);   // ptk: 서비스 워커의 번호도 이보다 크게. 누른 바로 그때(허용 창을 오래 띄워 둔 사이 껐으면 끄기가 이김)
    if (!support()) return subscribe1(opt, pv, t0);
    return Notification.requestPermission().then(function (g) { if (g === 'granted') kvPut('pon', t0); return one(function () { return subscribe1(opt, pv, t0); }, function () { return { ok: false, why: 'server' }; }); }).catch(function () { return { ok: false, why: 'server' }; });   // 허용 묻는 창은 자물쇠 밖에서(답을 오래 안 해도 다른 일이 밀리지 않게)
  }
  /* t0 = 켜기를 누른 시각. 그 뒤에 끄기를 눌렀으면 등록이 늦게 끝나도 켜지지 않음(나중에 누른 쪽이 이김) */
  function subscribe1(opt, pv, t0) {
    if (!support()) return Promise.resolve({ ok: false, why: ios() && !standalone() ? 'ios' : 'support' });
    return Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') return { ok: false, why: 'denied' };
      return stopSince(t0).then(function (h0) { if (h0) return { ok: false, why: h0 };   // 껐다는 표시를 지우기 전에 봄
      return key().then(function (k) {
        if (!k) return { ok: false, why: 'nokey' };
        return reg().then(function (r) {
          if (!r) return { ok: false, why: 'support' };
          return offMark(0).then(function () { ls.del(OFFP); ls.del(OFFR); return send(r, k, opt, pv, prevId(), load().a); }).then(function (z) {
              var sub = z.sub, late = function (w) { offSave(offList().concat([{ e: String(sub.endpoint || '') }])); return unsub1().then(function () { return { ok: false, why: w }; }); };
              if (wantOff(t0)) return late('off');
              return Promise.resolve(z.res).then(function (res) {
                if (!res || !res.ok || !res.id || !keysOf(sub) || res.k === false) return { ok: false, why: 'server' };   // 12/29 열쇠가 없으면 서버가 아침 원고를 보낼 수 없음 → 켜졌다고 하지 않음
                keep(res.id, keysOf(sub).a, k);
                ls.set(STORE, JSON.stringify({ a: keysOf(sub).a, kv: keysOf(sub) ? 1 : 0, id: res.id, m: opt && opt.morning === false ? 0 : 1, u: opt && opt.urgent ? 1 : 0, g: (opt && opt.urgent ? (opt.codes || []) : []).map(String).filter(function (c) { return CODE.test(c); }).slice(0, 3), pv: pv ? 1 : 0, t: today(), h: today(), on: t0 || Date.now(), ep: String(sub.endpoint || '').slice(-24), os: sessMark(), o: res.o ? 1 : 0 })); ls.del(PREV);
                offFlush({ e: String(sub.endpoint || ''), id: res.id });
                return stopSince(t0).then(function (h) { if (h) return late(h); return { ok: true, o: res.o ? 1 : 0, k: res.k ? 1 : 0 }; });
              });
            });
        });
      }); });
    }).catch(function () { return { ok: false, why: 'server' }; });
  }
  /* 끈 알림 가운데 서버가 '지웠다'고 답하지 않은 것(최근 5개) — 앱을 열 때마다 다시 지워 달라고 함. 한 줄 = {e: 주소} 또는 {id, pd: 증명}(주소를 잃었을 때).
     '목록이 비었다'가 아니라 '서버가 하나하나 지웠다고 답했다'만 완료로 봄(ChatGPT #881) */
  var OFFQ = 'jdj_apush_off', OFFP = 'jdj_apush_offp', OFFR = 'jdj_apush_offr';   // OFFR: 서버가 '줄은 없는데 옛 기록이 남았다'고 답함 — 다시 켜기 전까지 지웠다고 하지 않음
  //   // OFFP: 끄는 순간 기기 저장소(pset)를 못 읽어 서비스 워커가 바꿔 둔 주소가 있는지 아직 모름
  /** kv/poff = 1: 사용자가 껐음 — 서비스 워커의 자동 이어받기보다 끄기가 먼저(sw.js) */
  function offMark(v) { try { var T = root.JDJ_ATHREAD; return T && T.kvSet ? Promise.race([T.kvSet('poff', v || null), new Promise(function (y) { setTimeout(y, 1500); })]).catch(function () {}) : Promise.resolve(); } catch (e) { return Promise.resolve(); } }
  function offOk(x) { return !!x && typeof x === 'object' && (typeof x.e === 'string' && /^https:\/\//.test(x.e) && x.e.length <= 800 || /^[a-f0-9]{32}$/.test(String(x.id || '')) && /^[a-f0-9]{64}$/.test(String(x.pd || ''))); }
  function offList() { try { var a = JSON.parse(ls.get(OFFQ) || '[]'); return Array.isArray(a) ? a.filter(offOk) : []; } catch (e) { return []; } }
  /** 저장 → 정말 저장됐는지(저장 공간이 꽉 차면 false) */
  function offSave(a) { if (a.length) ls.set(OFFQ, JSON.stringify(a.slice(-5))); else ls.del(OFFQ); return offList().length === Math.min(5, a.length); }
  var offRun = Promise.resolve(), offRest = false;   // offRest: 서버가 '줄은 없는데 기록이 남았다'고 답함
  /** 서비스 워커가 앱을 열지 않은 사이 새 주소로 바꿔 두었을 수 있음(kv/pset) → {id, a} */
  function psetOf() { return peekOf('pset').then(function (P) { return P === undefined ? undefined : peekOf('pmv').then(function (t) { return t === undefined || Date.now() - (+t || 0) < 120000 ? undefined : P; }); }); }   // pmv: 서비스 워커가 지금 주소를 옮기는 중(2분) — 끝날 때까지 모름
  function peekOf(k) { try { var T = root.JDJ_ATHREAD; if (!T || !T.kvPeek) return Promise.resolve(null); return Promise.race([T.kvPeek(k), new Promise(function (y) { setTimeout(function () { y(undefined); }, 1500); })]).catch(function () { return undefined; }); } catch (e) { return Promise.resolve(null); } }
  function offKey(x) { return x.e || x.id; }
  /** 목록의 것을 하나씩 서버에 요청 → 서버가 지웠다고 답하지 않은 것들 */
  function offSend(a) {
    return a.reduce(function (p, x) { return p.then(function (left) { return post(x.e ? unsubBody(x.e) : { action: 'pushUnsub', id: x.id, pd: x.pd }).then(function (r) { if (r && r.ok && r.left) { offRest = true; ls.set(OFFR, '1'); } return r && r.ok ? left : left.concat([x]); }); }); }, Promise.resolve([]));
  }
  /** 밀린 삭제 다시 요청. live = 지금 받고 있는 주소·번호(지우지 않음) → 남은 수 */
  function offFlush(live) {
    offRun = offRun.then(function () {
      var a = offList().filter(function (x) { return !live || x.e !== live.e && x.id !== live.id; }); offSave(a);
      return a.length ? offSend(a).then(function (left) { offSave(left); return left.length; }) : 0;
    }).catch(function () { return offList().length; });
    return offRun;
  }
  /** 알림 끄기: 이 기기에서 바로 끊고 서버에서도 지움 → {ok, srv, later} — srv: 서버가 모두 지웠다고 답함 · later: 아직이지만 다음에 앱을 열 때 저절로 다시 함 */
  function unsubscribe() {
    var at = tick(), put; ls.set(WANT, String(at)); put = wantOff(at - 1) ? kvPut('pstop', at) : peekOf('ptk').then(function (k) { return kvPut('pstop', Math.max(at, (+k || 0) + 1)); }); offMark(1);   // 번호표를 창끼리 나누지 못했으면(저장 꽉 참) 앞서 누른 켜기의 번호를 기기 저장소에서 보고 더 크게   // 뜻을 먼저 두 곳에 적음
    return one(function () { return unsub1().then(function (r) { return put.then(function (w) { return w || wantOff(at - 1) ? r : { ok: r.ok, srv: false, later: false }; }); }); }, function () {   // 두 곳 모두 못 적었으면 다 껐다고 하지 않음(먼저 시작한 켜기가 모르고 이을 수 있음). 차례가 아직 — 이 브라우저의 구독만 먼저 끊어 보고(되살아나면 앞의 일이 위의 뜻을 보고 다시 끔), 나머지는 차례가 오면
      reg().then(function (r) { return r ? r.pushManager.getSubscription() : null; }).then(function (x) { if (x) return x.unsubscribe(); }).catch(function () {});
      return { ok: true, srv: false, later: true };
    }, true);
  }
  function unsub1() {
    var s = load(), id = /^[a-f0-9]{32}$/.test(String(s.id || '')) ? String(s.id) : '';
    return offRun.then(function () { return offMark(1); }).then(function () { return reg(); }).then(function (r) { return r ? r.pushManager.getSubscription() : null; }).catch(function () { return null; }).then(function (sub) {
      var e = sub ? String(sub.endpoint || '') : '';
      return Promise.all([e ? idOf(e) : '', id ? proofOff(s.a, id) : '', psetOf()]).then(function (v) {
        var P = v[2], pid = P && /^[a-f0-9]{32}$/.test(String(P.id || '')) && P.id !== id && P.id !== v[0] ? String(P.id) : '';
        return (pid ? proofOff(P.a, pid) : Promise.resolve('')).then(function (pp) { v.push(pid, pp); return v; });
      }).then(function (v) {
        var q = offList(), lost = v[2] === undefined; offRest = ls.get(OFFR) === '1';   // pset 을 읽지 못했으면 다른 주소가 있는지 모름 → 지웠다고 하지 않음
        if (v[3]) { if (v[4]) q.push({ id: v[3], pd: v[4] }); else lost = true; }
        if (id && v[0] !== id) { if (v[1]) q.push({ id: id, pd: v[1] }); else lost = true; }   // 서버에 올린 번호가 지금 주소와 다르거나 주소를 잃음 → 예전 줄도 증명으로 지움. 증명값이 없는 옛 기기면 지웠다고 하지 않음
        /* 지금 주소는 맨 나중에: 서비스 워커가 '예전→지금'으로 옮기는 요청과 겹쳐도, 예전 줄을 먼저 지우면 옮기기가 거절되고 이미 옮겨졌으면 마지막에 지금 줄이 지워짐 */
        if (e) q.push({ e: e });
        var seen = {}; q = q.filter(function (x) { var k = offKey(x); if (seen[k]) return false; seen[k] = 1; return true; });
        if (id) ls.set(PREV, id);
        ls.del(STORE); if (v[2] === undefined) ls.set(OFFP, '1'); else { ls.del(OFFP); keep('', ''); }   // 못 읽은 값은 지우지 않고 남겨 다음에 다시 확인
        offSave(q);   // 먼저 적어 두고 끊음(중간에 앱이 닫혀도 남게). 못 적어도 아래에서 바로 서버에 요청
        return (sub ? sub.unsubscribe().catch(function () {}) : Promise.resolve()).then(function () { return offSend(q); }).then(function (left) { var kept = offSave(left); return { ok: true, srv: !left.length && !lost && !offRest, later: (!!left.length && kept || ls.get(OFFP) === '1') && !offRest && !(lost && v[2] !== undefined) }; });
      });
    }).catch(function () { ls.del(STORE); return { ok: true, srv: false, later: offList().length > 0 }; });
  }
  /** 앱을 열었다는 표시(하루 한 번, 기기 번호만) */
  function touch() {
    var s = load(); if (!s.id || s.t === today()) return Promise.resolve(false);
    s.t = today(); ls.set(STORE, JSON.stringify(s));
    return post(openBody(s.id)).then(function () { return true; });
  }
  /** 알림 신청 되살리기(대표 12/18 '뮤즈·피클처럼 알림이 와야 열어 본다' — 12/18 대표 휴대폰 알림 주소가 바뀌어 서버에서 지워진 뒤 아무도 몰랐음).
      알림을 켠 적 있는 기기(이 기기에 번호가 있음)이고 휴대폰 알림 허용이 그대로면, 앱을 열 때마다:
      ① 브라우저 구독이 사라졌으면 조용히 다시 만들고(허용이 이미 있어 묻지 않음) ② 알림 주소가 바뀌었거나 오늘 아직 안 알렸으면 서버에 다시 알려요(예전 번호 함께 → 대표 기기 연결도 옮김).
      서버가 지운 줄도 이걸로 다시 생겨요. 허용을 끈 기기는 건드리지 않아요. → {ok, act:'none'|'resub'|'sync', why} */
  function sessMark() { var t = sessOf(); return /^[0-9a-f]{64}$/.test(t) ? t.slice(0, 8) : ''; }
  /* 12/23 v204(대표 08:44 '한 달째 아침 알림이 안 온다'): 대표=1 표시가 예전 알림 줄(다른 기기 번호)에 남고, 휴대폰의 지금 알림 줄은 대표로 이어지지 않았음.
     그래서 앱을 열 때마다: ① 지금 알림 주소의 기기 번호(SHA-256 앞 32자 — 서버·서비스 워커와 같은 계산)가 저장된 번호와 다르면 바로 다시 알림
     ② 이 기기에 번호 기록이 없어도(저장소가 지워졌는데 알림 구독은 살아 있는 경우) 카카오 로그인 상태면 지금 알림 주소를 서버에 알림
     ③ 로그인 상태인데 서버가 이 기기를 대표 기기로 확인해 주지 않았으면(o≠1) 10분에 한 번까지 다시 알림 — 서버가 세션으로 대표 계정인지 직접 확인(v168 그대로) */
  function idOf(ep) {
    try { if (!root.crypto || !root.crypto.subtle || typeof TextEncoder === 'undefined') return Promise.resolve(''); return root.crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(ep))).then(function (h) { return Array.prototype.map.call(new Uint8Array(h), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('').slice(0, 32); }).catch(function () { return ''; }); } catch (e) { return Promise.resolve(''); }
  }
  /** 알림의 [여기서는 그만 받기](kv/pstop = 누른 시각)를 따라야 하나: 'stop' 눌렀음 · 'unknown' 표시를 읽지 못함('안 눌렀다'고 보지 않음) · '' 아님. 누른 뒤에 직접 다시 켰으면(s.on 이 더 늦음) 따르지 않음.
      자물쇠가 있으면 그사이 눌릴 수 없음. 자물쇠 없는 브라우저를 위해 다시 연결하는 길(heal)은 구독 직전·서버에 올리기 직전·올린 뒤에도 이 하나로 다시 봄 */
  function halted() { if (wantOff(+load().on || 0)) return Promise.resolve('stop'); return peekOf('pstop').then(function (t) { stopNo(t); return t === undefined ? 'unknown' : +t > (+load().on || 0) ? 'stop' : ''; }); }
  /** 켜기를 누른(t0) 뒤에 껐나(다른 창의 끄기 · 알림의 그만 받기) → 'off' · '' 아님 · 'server' 읽지 못함(한 번 더 읽어 보고, 그래도 모르면 켜졌다고 하지 않음).
      읽은 번호는 다음 번호표에 반영 → 시계를 뒤로 돌린 휴대폰에서 한 번 못 켜져도 다시 누르면 켜짐(되살리는 쪽으로는 틀리지 않음) */
  function stopNo(t) { if (+t > tk) tk = +t; return t; }
  function stopSince(t0) { if (wantOff(t0)) return Promise.resolve('off'); return peekOf('pstop').then(function (t) { return t === undefined ? peekOf('pstop') : t; }).then(function (t) { stopNo(t); return wantOff(t0) || +t > t0 ? 'off' : t === undefined ? 'server' : ''; }); }
  /* renew: 지금 구독을 끊고 새 주소로(며칠째 도착 기록이 없을 때). 결과 stale: 서버가 '보낸 날 3일 이상 도착 기록 없음'이라 함 */
  function heal(force, renew) { return one(function () { return heal1(force, renew); }, function () { return { ok: false, act: 'none', why: 'busy' }; }).catch(function () { return { ok: false, act: 'none', why: 'error' }; }); }
  function heal1(force, renew) {
    var s = load();
    if (!support() || typeof Notification === 'undefined' || Notification.permission !== 'granted') return Promise.resolve({ ok: true, act: 'none' });
    if (!s.id && !sessMark()) return Promise.resolve({ ok: true, act: 'none' });   // 알림을 켠 적 없고 로그인도 안 한 기기는 건드리지 않음
    return key().then(function (k) {
      if (!k) return { ok: false, act: 'none', why: 'nokey' };
      return reg().then(function (r) {
        if (!r) return { ok: false, act: 'none', why: 'support' };
        return r.pushManager.getSubscription().then(function (old) {
          if (!old && !s.id) return { ok: true, act: 'none' };   // 기록도 구독도 없음 = 알림을 켠 적 없음(로그인만으로 새로 구독하지 않음)
          return idOf(old ? old.endpoint : '').then(function (cur) {
            var ep = old ? String(old.endpoint || '').slice(-24) : '', moved = !old || !s.id || !!(s.ep && s.ep !== ep) || !!(cur && cur !== s.id);
            var kk = old ? keysOf(old) : null, needKeys = !!kk && !s.kv;   // 예전에 켠 기기: 공개 키를 아직 안 보냈으면 한 번 보냄(12/18)
            if (kk && !moved && s.a !== kk.a) { s.a = kk.a; ls.set(STORE, JSON.stringify(s)); keep(s.id, kk.a, k); }   // 증명값을 아직 안 남긴 예전 기기: 이 기기 안에만 남김(서버는 부르지 않음)
            var sm = sessMark(), needOwn = !!sm && (s.os !== sm || (s.o !== 1 && Date.now() - (+s.hs || 0) > 10 * 60e3));   // 로그인 세션이 새로 생겼거나 바뀌었거나, 아직 대표 기기 확인 전이면 다시 알림
            if (!force && !moved && !needKeys && !needOwn && !s.hold && s.h === today()) return { ok: true, act: 'none' };
            if (!force && s.u && !(s.g && s.g.length) && !moved && !needKeys && !needOwn && !s.hold) { s.h = today(); ls.set(STORE, JSON.stringify(s)); return { ok: true, act: 'none', why: 'keep-urgent' }; }   // 예전 판 기기: 관심 지역을 몰라 '중요 알림' 지역이 지워지지 않게 주소가 그대로면 건너뜀
            if (sm) s.hs = Date.now();
            return send(r, k, { morning: s.m !== 0, urgent: !!s.u, codes: s.g || [] }, !!s.pv, s.id, s.a, renew, false, halted).then(function (z) {
              var wait = function () { s.hold = 1; s.h = ''; if (s.id) ls.set(STORE, JSON.stringify(s)); return { ok: false, act: 'none', why: 'unknown' }; };
              if (z.halt) return z.halt === 'stop' ? unsub1().then(function () { return { ok: true, act: 'none' }; }) : wait();
              return halted().then(function (h) { if (h === 'stop') { offSave(offList().concat([{ e: String(z.sub.endpoint || '') }])); return unsub1().then(function () { return { ok: true, act: 'none' }; }); }   // 올리는 사이에 눌렀음 → 방금 만든 줄(주소로)까지 지움
              if (h && !locks()) { var ne = String(z.sub.endpoint || ''); offSave(offList().concat([{ e: ne }])); return offSend([{ e: ne }]).then(function (left) { if (!left.length) offSave(offList().filter(function (x) { return x.e !== ne; })); return z.sub.unsubscribe().catch(function () {}); }).then(wait); }   // 자물쇠 없는 브라우저에서 올리는 사이 눌렀는지 읽지 못함 → 방금 올린 것을 거두고 켜졌다고 하지 않음(다음에 열 때 다시 확인)
              var res = z.res, ks = keysOf(z.sub);
              /* 서버가 거절했거나 열쇠를 못 받았으면 '받는 중'으로 두지 않음(ChatGPT #953) · 통신이 끊긴 것(net·noapi)이면 그대로 두고 다음에 다시 */
              var no = res && !/^(net|noapi)$/.test(String(res.err || '')) && (!res.ok || !res.id), nk = res && res.ok && (!ks || res.k === false || res.k === 0);
              if (no || nk) { s.bad = 1; if (nk) s.kv = 0; s.h = ''; ls.set(STORE, JSON.stringify(s)); return { ok: false, act: z.made ? 'resub' : 'sync', why: 'server', bad: 1 }; }
              if (!res || !res.ok || !res.id) { var nu = z.made || moved; if (nu) { s.bad = 1; s.h = ''; } if (sm || nu) ls.set(STORE, JSON.stringify(s)); return { ok: false, act: z.made ? 'resub' : 'sync', why: 'net' }; }   // 새 주소로 바꿨는데 서버에 아직 못 알림 = 받는 중이 아님(다음에 열 때 다시)
              s.bad = 0; s.hold = 0;
              s.id = res.id; s.ep = String(z.sub.endpoint || '').slice(-24); s.h = today(); if (ks) { s.kv = 1; s.a = ks.a; keep(res.id, ks.a, k); } if (sm) s.os = sm; s.o = res.o ? 1 : 0; if (s.m == null) s.m = 1; if (!s.t) s.t = today(); ls.set(STORE, JSON.stringify(s));
              return { ok: true, act: renew ? 'renew' : z.made ? 'resub' : 'sync', o: res.o ? 1 : 0, k: res.k ? 1 : 0, stale: res.stale ? 1 : 0 }; });
            });
          });
        });
      });
    }).catch(function () { return { ok: false, act: 'none', why: 'error' }; });
  }
  /** 앱을 열 때: 조용히 확인하고, 며칠째 도착 기록이 없으면 묻지 않고 새 주소로 다시 연결(7일에 한 번까지). 아이폰은 새 구독이 막힐 수 있어 스스로 끊지 않고 결과만 알림 */
  function tend() { return one(tend0, function () { return { ok: false, act: 'none', why: 'busy' }; }); }
  function tend0() {
    /* 알림의 [여기서는 그만 받기]를 누른 기기(kv/pstop = 누른 시각): 허용이 그대로여도 다시 연결하지 않고 남은 기록만 지움. 그 뒤에 직접 다시 켰으면(s.on 이 더 늦음) 따르지 않음 */
    return halted().then(function (h) { var none = function () { return { ok: true, act: 'none' }; }; if (!h) return tend1(); if (h !== 'stop') return none();
      return load().id || ls.get(OFFP) === '1' ? unsub1().then(none) : peekOf('pset').then(function (P) { return P ? unsub1() : offFlush(null); }).then(none); });   // 이미 꺼진 기기도 남은 줄·밀린 삭제는 마저
  }
  function tend1() {
    /* 껐는데 확인이 덜 됐거나, 끈 뒤 서비스 워커가 늦게 옮긴 주소(pset)가 남았으면 마저 지움(새로 구독하지 않음) */
    if (!load().id) return (ls.get(OFFP) === '1' ? Promise.resolve(1) : peekOf('poff').then(function (o) { return o === 1 ? peekOf('pset') : null; })).then(function (z) { return z ? unsub1().then(function () { return { ok: true, act: 'none' }; }) : tend2(); });
    return tend2();
  }
  function tend2() {
    return reg().then(function (r) { return r ? r.pushManager.getSubscription() : null; }).catch(function () { return null; }).then(function (sub) { var id = load().id; return id ? { e: sub ? String(sub.endpoint || '') : '-', id: id } : null; }).then(offFlush).then(function () { return heal1(); }).then(function (r) {
      if (!r || !r.stale) return r;
      var s = load(); if (ios()) return { ok: true, act: r.act, stale: 1, ask: 1 };
      if (Date.now() - (+s.rn || 0) < 7 * 864e5) return r;
      s.rn = Date.now(); ls.set(STORE, JSON.stringify(s));
      return heal1(true, true);
    });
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

  var API = { dgOf: dgOf, idOf: idOf, STORE: STORE, support: support, ios: ios, standalone: standalone, state: state, subscribe: subscribe, keysOf: keysOf, unsubscribe: unsubscribe, touch: touch, heal: heal, tend: tend, offLeft: function () { return offList().length; }, proof: proof, test: test, subBody: subBody, unsubBody: unsubBody, openBody: openBody, step: step, stepBody: stepBody };
  root.JDJ_APUSH = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
