/* '알려주세요' — 고객 제보(오류·개선 의견) + 닉네임(호칭) 공용 스크립트 (engine #410 1단계, 대표 12/18 14:47·14:57·15:21)
   - 모든 화면: 하단 탭(assets/tabbar.js)이 이 파일을 불러와 오른쪽 아래에 작은 둥근 '의견 보내기' 단추를 붙여요(12/20 대표 09:26 — 세로 '알려주세요' 손잡이는
     무슨 뜻인지 안 읽혀서 바꿈). 하단 탭·입력줄·'맨 아래로' 단추 위 빈자리를 찾아 앉고, 누르면 바로 두 가지: '틀린 정보 알리기'(지금 보던 화면·답을 함께 — 보낼지 직접 고름) / '원하는 기능 요청'.
     처음 방문 한 번만 짧은 안내 말풍선. 내 비서 답 아래 👎 도 같은 '틀린 정보 알리기'를 그 답을 붙여 열어요(내 비서 화면).
   - 보내는 것: 고른 유형 · 적은 글 · (선택) 캡처 사진(이 기기에서 줄여서 400KB 아래) · 화면 경로 · 앱 버전 · 화면 폭 ·
     (피드백 질문 글 동의 기기만) 마지막 질문 글 · 기기 가명(이 기기에서 만든 무작위 값). 이름·연락처는 받지 않아요.
   - 서버가 돌려준 접수번호·회신 열쇠는 이 기기에만(jdj_rp_mine). 두 AI 교차 검증을 통과한 회신만 비서톡(내 비서 대화)으로 와요.
   - 닉네임: 이 기기에만(jdj_nick + IndexedDB jdj_asst/kv/nick — 알림 화면도 '○○님'으로). 서버로 보내지 않아요.
   window.JDJ_REPORT = { open, close, nick: { get, set, clear, check, suggest }, poll, CAT, _t } */
(function (root) {
  'use strict';
  var API0 = 'https://script.google.com/macros/s/AKfycbyFwqwleAfwHoVSfWHyFVnszvc0fCjsG-WcEVkxRqUz_FmmL4bL-RymfPc3Eh_aNcrRpQ/exec';   // assets/agents.js 와 같은 값(시험이 확인)
  var CONSENT_VER = 'p62-2026-12';   // assets/asst-consent.js VER 와 같게(시험이 확인)
  var MINE = 'jdj_rp_mine', DEV = 'jdj_rp_dev', NICK = 'jdj_nick', POLL = 'jdj_rp_poll';
  var CAT = [
    ['wrong', '잘못된 정보가 나와요', '어떤 정보가 틀렸나요? 맞는 내용을 아시면 함께 적어 주세요.'],
    ['broken', '기능이 정상적으로 작동하지 않아요', '어떤 화면에서 무엇을 눌렀을 때 그랬나요?'],
    ['ux', '사용하기 불편해요', '어떤 고민이 해결되지 않았나요?'],
    ['feature', '이런 기능이 추가되면 좋겠어요', '어떤 기능이 있으면 좋을까요?']
  ];
  var BAD = /(씨\s*발|시\s*발|ㅅ\s*ㅂ|병\s*신|ㅂ\s*ㅅ|개\s*새|좆|존\s*나|지\s*랄|미\s*친|꺼\s*져|섹\s*스|fuck|shit|bitch|sex|운영자|관리자|admin|\uC9D1\uC608\uBCF4|\uC7A5\uB300\uC7A5|대표)/i;   // 서비스·회사 이름 사칭 막기(글자는 유니코드로 — 화면 문구 검사에 안 걸리게)
  var SUG = ['새싹 집주인', '똑똑한 내집러', '청약 꿈나무', '발품 탐험가', '동네 산책러', '시세 탐정', '이사 준비생', '알뜰 살림꾼', '내집 마련 꿈나무', '부동산 새내기'];

  function ls() { try { return root.localStorage || null; } catch (e) { return null; } }
  function lget(k) { var s = ls(); try { return s ? s.getItem(k) : null; } catch (e) { return null; } }
  function lset(k, v) { var s = ls(); try { if (!s) return false; if (v == null) s.removeItem(k); else s.setItem(k, v); return true; } catch (e) { return false; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api() { var A = root.JDJ_AGENTS; return A && /^https:\/\/script\.google\.com\//.test(A.api || '') ? A.api : API0; }
  function post(body, ms) {
    if (typeof fetch !== 'function') return Promise.resolve({ ok: false, err: 'net' });
    /* 12/27 실사용(아이폰 카카오톡 안 브라우저 — 접수가 안 됨): 끝없이 '보내는 중'에 머물지 않게 시간 제한(기본 30초) · 실패 이유를 나눠 돌려줌 */
    var ac = typeof root.AbortController === 'function' ? new root.AbortController() : null, tm = null, lim = ms || 30000;
    var to = new Promise(function (res) { tm = setTimeout(function () { try { if (ac) ac.abort(); } catch (e) {} res({ ok: false, err: 'timeout' }); }, lim); });
    var go = fetch(api(), Object.assign({ method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }, ac ? { signal: ac.signal } : {}))
      .then(function (r) { return r.ok ? r.json().catch(function () { return { ok: false, err: 'bad' }; }) : { ok: false, err: 'http' + r.status }; })
      .catch(function () { return { ok: false, err: (typeof navigator !== 'undefined' && navigator.onLine === false) ? 'offline' : 'net' }; });
    return Promise.race([go, to]).then(function (r) { clearTimeout(tm); return r; });
  }
  /** 실패 이유 → 쉬운 말 */
  function failText(r) {
    var e = String((r && r.err) || '');
    if (/[가-힣]/.test(e)) return e;
    if (e === 'old') return '접수 창을 새로 바꾸는 중이라 지금은 보낼 수 없어요. 잠시 뒤 [다시 보내기]를 눌러 주세요(쓴 글·사진·고른 유형은 그대로 있어요).';
    if (e === 'offline') return '인터넷이 끊겨 있어 보내지 못했어요. 연결된 뒤 [다시 보내기]를 눌러 주세요.';
    if (e === 'timeout') return '서버 답이 30초 넘게 오지 않아 멈췄어요. [다시 보내기]를 눌러 주세요(같은 내용이 두 번 접수되지는 않아요).';
    if (/^http/.test(e)) return '서버가 잠시 응답하지 않았어요(' + e.replace('http', '오류 ') + '). [다시 보내기]를 눌러 주세요.';
    return '연결이 불안정해 보내지 못했어요. [다시 보내기]를 눌러 주세요.';
  }
  function hex(n) { var a = new Uint8Array(n), c = root.crypto; if (c && c.getRandomValues) c.getRandomValues(a); else for (var i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256); return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function dev() { var d = lget(DEV); if (!/^[a-f0-9]{32}$/.test(d || '')) { d = hex(16); lset(DEV, d); } return d; }

  /* ---------- 닉네임 ---------- */
  function clean(n) { return String(n == null ? '' : n).replace(/[<>&"'{}\\/]/g, '').replace(/\s+/g, ' ').trim().replace(/\s*님$/, ''); }
  /** 닉네임 확인 → '' 이면 사용 가능, 아니면 안내 문장 */
  function check(n) {
    var c = clean(n);
    if (!c) return '닉네임을 적어 주세요.';
    if (c.length > 10) return '10자 안으로 적어 주세요.';
    if (!/^[가-힣a-zA-Z0-9 ]+$/.test(c)) return '한글·영문·숫자만 쓸 수 있어요.';
    if (/^[0-9 ]+$/.test(c)) return '글자를 한 자 이상 넣어 주세요.';
    if (BAD.test(c.replace(/\s/g, '')) || BAD.test(c)) return '다른 닉네임으로 적어 주세요.';
    return '';
  }
  function getNick() { var n = clean(lget(NICK) || ''); return check(n) ? '' : n; }
  function idbPut(k, v) {
    try {
      var rq = root.indexedDB.open('jdj_asst', 1);
      rq.onupgradeneeded = function () { try { rq.result.createObjectStore('kv'); } catch (e) {} };
      rq.onsuccess = function () { try { var db = rq.result, tx = db.transaction('kv', 'readwrite'); if (v == null) tx.objectStore('kv').delete(k); else tx.objectStore('kv').put(v, k); tx.oncomplete = function () { db.close(); }; tx.onerror = function () { db.close(); }; } catch (e) {} };
    } catch (e) {}
  }
  function setNick(n) { var c = clean(n); if (check(c)) return false; lset(NICK, c); idbPut('nick', c); return true; }
  function clearNick() { lset(NICK, null); idbPut('nick', null); }
  /** 추천 3개(겹치지 않게, 매번 조금씩 다르게) */
  function suggest(seed) {
    var s = seed == null ? Math.floor(Math.random() * 1e6) : seed, a = SUG.slice(), out = [];
    while (out.length < 3 && a.length) { s = (s * 9301 + 49297) % 233280; out.push(a.splice(s % a.length, 1)[0]); }
    return out;
  }

  /* ---------- 맥락(자동으로 붙는 것) ---------- */
  function consentQ() {
    try { var C = root.JDJ_CONSENT; if (C && C.has) return C.has(ls(), 'fbtext'); } catch (e) {}
    try { var o = JSON.parse(lget('jdj_consent') || 'null'), x = o && o.it && o.it.fbtext; return !!(x && x.on && x.ver === CONSENT_VER); } catch (e) { return false; }
  }
  function lastQ() {
    try { var j = JSON.parse(lget('jdj_asst_thread') || 'null'), lg = j && Array.isArray(j.log) ? j.log : []; for (var i = lg.length - 1; i >= 0; i--) if (lg[i] && lg[i].who === 'me' && lg[i].t) return String(lg[i].t).slice(0, 200); } catch (e) {}
    return '';
  }
  function base() { var B = root.JDJ_BASE; return B && B.SITE || '/'; }
  /** o.pair = true: 답 하나에 묶은 접수(오류·의견 보내기) — 마지막 질문(lastQ)을 쓰지 않고 o.q(고른 답의 질문)만, 사용자가 '함께 보내기'를 끄면 o.q = ''(질문 칸 없음).
      12/28 독립 QA 반례 4·5: 질문 A 답에 접수했는데 마지막 질문 B 가 질문 칸에 들어가던 것 */
  function ctx(o) {
    var p = ''; try { p = String(root.location.pathname || ''); var b = base(); if (p.indexOf(b) === 0) p = p.slice(b.length); p = p.replace(/[^\w\-\/.%~]/g, '').slice(0, 120); } catch (e) {}
    var qc = consentQ(), q = o && o.pair ? maskC(String(o.q || '').replace(/\s+/g, ' ').trim()).slice(0, 200) : qc ? lastQ() : '';
    var src = []; try { src = (root.JDJ_SRC || []).map(String).slice(0, 5); } catch (e) {}
    return { p: p, q: q, qc: q ? 1 : 0, v: String(root.JDJ_APPV || '').slice(0, 24), src: src, w: Math.round((root.innerWidth || 0)) };
  }
  function pid() { try { var s = JSON.parse(lget('jdj_apush') || 'null'); return s && /^[a-f0-9]{32}$/.test(String(s.id || '')) ? String(s.id) : ''; } catch (e) { return ''; } }
  function mine() { try { var a = JSON.parse(lget(MINE) || '[]'); return Array.isArray(a) ? a.filter(function (x) { return x && /^r[a-f0-9]{14}$/.test(x.id) && /^[a-f0-9]{32}$/.test(x.rk); }) : []; } catch (e) { return []; } }
  function keep(id, rk) { var a = mine().filter(function (x) { return x.id !== id; }); a.push({ id: id, rk: rk, t: Date.now() }); lset(MINE, JSON.stringify(a.slice(-20))); }

  /* ---------- 캡처 줄이기(긴 변 1280px · JPEG, 400KB 아래) ---------- */
  function shrink(file) {
    return new Promise(function (res) {
      if (!file || !/^image\//.test(file.type || '')) return res('');
      var fr = new FileReader();
      fr.onload = function () {
        var im = new Image();
        im.onload = function () {
          var q = 0.72, m = 1280, out = '';
          for (var i = 0; i < 5; i++) {
            var s = Math.min(1, m / Math.max(im.width, im.height)), c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(im.width * s)); c.height = Math.max(1, Math.round(im.height * s));
            c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
            out = c.toDataURL('image/jpeg', q).split(',')[1] || '';
            if (out.length <= 390000) break;
            q -= 0.12; m = Math.round(m * 0.8);
          }
          res(out.length <= 390000 ? out : '');
        };
        im.onerror = function () { res(''); };
        im.src = fr.result;
      };
      fr.onerror = function () { res(''); };
      fr.readAsDataURL(file);
    });
  }

  /* ---------- 캡처 여러 장(12/28 대표 승인 — 10장까지, 장마다 따로 저장): 고를 때 장마다 이 기기에서 줄이고(긴 변 1280px·400KB 아래),
     보낼 때 모두 합쳐 3.1MB 를 넘으면 큰 장부터 더 줄여요(서버 상한: 장당 400KB·합계 3.2MB). 서버에는 사진 칸(imgs)으로 장마다 */
  var SHOT_MAX = 10, SHOT_TOTAL = 3100000;
  function loadImg(b64) { return new Promise(function (res) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = 'data:image/jpeg;base64,' + b64; }); }
  function reshrink(b64, lim) {
    if (b64.length <= lim) return Promise.resolve(b64);
    return loadImg(b64).then(function (im) {
      if (!im) return '';
      var m = Math.max(im.width, im.height), q = 0.66, out = b64;
      for (var i = 0; i < 6 && out.length > lim; i++) {
        m = Math.round(m * 0.82); var s0 = Math.min(1, m / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * s0)); c.height = Math.max(1, Math.round(im.height * s0)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        out = c.toDataURL('image/jpeg', q).split(',')[1] || ''; if (q > 0.5) q -= 0.06;
      }
      return out.length <= lim ? out : '';
    });
  }
  /** 보낼 사진 목록: 합계가 넘치면 장당 몫(합계 ÷ 장 수)보다 큰 장만 줄임 → 배열 | null(못 줄임) */
  function prepare(list) {
    list = (list || []).filter(Boolean).slice(0, SHOT_MAX);
    var sum = list.reduce(function (a, x) { return a + x.length; }, 0); if (sum <= SHOT_TOTAL) return Promise.resolve(list);
    var per = Math.floor(SHOT_TOTAL / list.length);
    return Promise.all(list.map(function (x) { return reshrink(x, per); })).then(function (a) { return a.every(Boolean) ? a : null; });
  }
  /* ---------- 접수 보내기(두 접수 창 공통 — 12/28 ChatGPT 독립 QA 반례 1~8 반영) ----------
     ① 서버가 새 접수 방식(질문·답 저장·사진 한 장씩·요청 번호·합계 상한)을 아는지 먼저 확인(rptCaps) — 모르는 서버(예전 배포)면 보내지 않고 글·사진·유형을 그대로 둠
     ② 접수(rptAdd, 사진 없이): 창을 열 때 만든 요청 번호 rq·회신 열쇠 rk — 다시 보내도 같은 접수(응답만 끊긴 경우 포함), 다른 제보는 글이 같아도 새 접수
     ③ 사진은 합계 상한에 맞게 줄인 뒤 장 번호를 붙여 한 장씩(rptShot) — 서버가 이미 받은 장은 건너뜀, 실패한 장만 다시
     ④ 서버 조회(rptGet)로 실제 저장된 장 번호·질문·답 저장 여부를 원래 수와 맞춰 본 뒤에만 '완료' */
  var CAPS_NEED = ['att', 'shot', 'rq', 'sum'];
  function capsOk(c) { return Array.isArray(c) && CAPS_NEED.every(function (x) { return c.indexOf(x) >= 0; }); }
  function caps(S) {   // 제보마다 한 번(서버를 되돌린 경우도 잡게 — 기기에 오래 기억하지 않음)
    if (S.caps) return Promise.resolve({ ok: true });
    return post({ action: 'rptCaps' }, 15000).then(function (r) {
      if (r && r.ok && capsOk(r.caps)) { S.caps = 1; return { ok: true }; }
      if (r && /^(net|timeout|offline|http\d*)$/.test(String(r.err || ''))) return r;
      return { ok: false, err: 'old' };
    });
  }
  function Sender() { this.rq = hex(16); this.rk = hex(16); this.sent = null; }
  /** B = 접수 몸통(사진 없이), pics = [{ b, st, k, why }] — 같은 배열을 계속 씀, say(글) = 진행 안내
      → { ok(모두 확인됨), stage: 'add'(접수 전 실패) | 'shot'(사진 일부 실패) | 'done', r, okN, bad, cf } */
  Sender.prototype.go = function (B, pics, say) {
    var S = this;
    return caps(S).then(function (c) {
      if (!c.ok) return { ok: false, stage: 'add', r: c };
      if (S.sent) return null;
      return (pics.length ? prepare(pics.map(function (p) { return p.b; })) : Promise.resolve([])).then(function (L) {
        if (!L) return { ok: false, stage: 'add', r: { ok: false, err: '사진을 줄이지 못했어요. 사진 수를 줄여 다시 보내 주세요.' } };
        L.forEach(function (b, i) { pics[i].b = b; });
        delete B.img; delete B.imgs; B.rq = S.rq; B.rk = S.rk; LASTBODY = B; say('보내는 중이에요…');
        return post(B).then(function (r) {
          if (!(r && r.ok && /^r[a-f0-9]{14}$/.test(String(r.id || '')))) return { ok: false, stage: 'add', r: r };
          if (!capsOk(r.caps)) { S.caps = 0; return { ok: false, stage: 'add', r: { ok: false, err: 'old' } }; }   // 확인 뒤 사이에 예전 서버로 바뀐 경우 — 완료로 보이지 않음
          S.sent = { id: r.id, rk: S.rk, again: !!r.again, qaWant: !!B.att, qa: !!r.qa, n: pics.length }; keep(r.id, S.rk);
          (r.ks || []).forEach(function (k) { pics.forEach(function (p) { if (p.k === k) p.st = 'ok'; }); });
          return null;
        });
      });
    }).then(function (res) {
      if (res) return res;
      var used = {}; pics.forEach(function (p) { if (p.k) used[p.k] = 1; });
      pics.forEach(function (p) { if (!p.k) { for (var k = 1; k <= SHOT_MAX; k++) if (!used[k]) { p.k = k; used[k] = 1; break; } } });
      var todo = pics.filter(function (p) { return p.st !== 'ok'; });
      return todo.reduce(function (pr, p, j) { return pr.then(function () {
        say('사진 ' + (j + 1) + '/' + todo.length + ' 보내는 중이에요…');
        return post({ action: 'rptShot', id: S.sent.id, rk: S.sent.rk, k: p.k, img: p.b }, 30000).then(function (r) { p.st = r && r.ok ? 'ok' : 'fail'; p.why = r && r.ok ? '' : failText(r); });
      }); }, Promise.resolve()).then(function () { return S.check(pics); });
    });
  };
  /** 서버 조회: 실제 저장된 장 번호·질문·답 저장 여부 → 원래 수와 맞는지(못 찾은 장은 실패로 되돌림) */
  Sender.prototype.check = function (pics) {
    var x = this.sent;
    return post({ action: 'rptGet', items: [{ id: x.id, rk: x.rk }] }, 15000).then(function (g) {
      var it = g && g.ok && Array.isArray(g.items) ? g.items.filter(function (y) { return y && y.id === x.id; })[0] : null;
      if (it && Array.isArray(it.ks)) pics.forEach(function (p) { if (it.ks.indexOf(p.k) >= 0) p.st = 'ok'; else if (p.st === 'ok') { p.st = 'fail'; p.why = '서버에서 이 사진을 찾지 못했어요.'; } });
      x.cf = it ? 1 : g && g.ok ? 2 : 0; if (it) x.qa = !!it.qa;
      var okN = pics.filter(function (p) { return p.st === 'ok'; }).length, bad = pics.filter(function (p) { return p.st !== 'ok'; });
      return { ok: !!it && !bad.length && (!x.qaWant || x.qa), stage: bad.length ? 'shot' : 'done', okN: okN, bad: bad, cf: x.cf };
    });
  };
  /** 끝 화면 글(두 접수 창 공통): 접수번호 · 실제 저장된 사진 n/N · 질문·답 저장 여부 · 서버 확인 */
  function doneNote(x, pics, okN) {
    return '<p class="note">접수번호 ' + esc(x.id) + (pics.length ? ' · 사진 ' + (okN === pics.length ? okN + '장' : okN + '/' + pics.length + '장') + ' 저장됨' : '') + (x.qaWant ? x.qa ? ' · 질문·답 함께 저장됨' : ' · 질문·답 저장 확인 안 됨' : '') + '</p>' +
      '<p class="note cf' + (x.cf === 1 ? ' okc' : '') + '" aria-live="polite">' + (x.cf === 1 ? '서버에 접수된 것을 확인했어요.' : x.cf === 2 ? '접수 확인이 아직 안 돼요. 잠시 뒤 다시 확인해 주세요.' : '접수 확인을 하지 못했어요(연결 불안정). [다시 확인]을 눌러 주세요.') + '</p>';
  }
  /* ---------- 키보드가 떠도 [보내기]가 보이게(visualViewport) · 쓰던 글 지키기 ---------- */
  var VV = null;
  function vvFit() {
    var bg = document.getElementById('jrp-bg'), el = bg && bg.querySelector('#jrp'), v = root.visualViewport; if (!bg || !el) return;
    if (v) { bg.style.top = Math.max(0, v.offsetTop) + 'px'; bg.style.height = v.height + 'px'; bg.style.bottom = 'auto'; el.style.maxHeight = Math.max(240, v.height - 8) + 'px'; }
    bg.setAttribute('data-vvt', String(Date.now()));
    var a = document.activeElement; if (a && el.contains(a) && /^(TEXTAREA|INPUT)$/.test(a.tagName)) { try { a.scrollIntoView({ block: 'center' }); } catch (e) {} }
  }
  function vvOn() {
    var v = root.visualViewport; if (VV || !v) { vvFit(); return; }
    VV = function () { vvFit(); }; v.addEventListener('resize', VV); v.addEventListener('scroll', VV); vvFit();
  }
  function vvOff() { var v = root.visualViewport; if (VV && v) { v.removeEventListener('resize', VV); v.removeEventListener('scroll', VV); } VV = null; }
  var DRAFT = 'jdj_rp_draft';
  function draftKey(o) { return String((o && (o.rs || '') + '|' + (o.mid || '') + '|' + (o.cat || '')) || ''); }
  function draftGet(o) { try { var d = JSON.parse(root.sessionStorage.getItem(DRAFT) || 'null'); return d && d.k === draftKey(o) && Date.now() - d.t < 3600e3 ? String(d.v || '') : ''; } catch (e) { return ''; } }
  function draftPut(o, v) { try { if (v) root.sessionStorage.setItem(DRAFT, JSON.stringify({ k: draftKey(o), v: String(v).slice(0, 1000), t: Date.now() })); else root.sessionStorage.removeItem(DRAFT); } catch (e) {} }
  /** 첨부 칸·보내기 단추를 한 번에 엮기(두 접수 창 공통) — body() 는 보낼 몸통(없으면 null), ok(r) 는 접수 확인 뒤 화면 */
  function wire(el, opt, body, ok) {
    var ta = el.querySelector('#jrp-t'), fin = el.querySelector('input[type=file]'), pv = el.querySelector('.pv'), msg = el.querySelector('.msg'), go = el.querySelector('.go'), imgs = [];
    var d0 = draftGet(opt); if (d0 && ta && !ta.value) ta.value = d0;
    if (ta) ta.addEventListener('input', function () { draftPut(opt, ta.value); });
    function draw() {
      pv.innerHTML = imgs.map(function (b, i) { return '<span class="th"><img alt="첨부할 캡처 ' + (i + 1) + '" src="data:image/jpeg;base64,' + b + '"><button type="button" class="rm" data-i="' + i + '" aria-label="캡처 ' + (i + 1) + ' 빼기">빼기</button></span>'; }).join('');
      var lb = el.querySelector('.shot .pick b'); if (lb) lb.textContent = imgs.length ? '📷 캡처 더 넣기 (' + imgs.length + '/' + SHOT_MAX + ')' : '📷 화면 캡처 첨부 (선택 · 10장까지)';
      var lab = el.querySelector('.shot .pick'); if (lab) lab.hidden = imgs.length >= SHOT_MAX;
    }
    pv.addEventListener('click', function (e) { var b = e.target.closest('.rm'); if (!b || sending || (SD && SD.sent)) return; imgs.splice(+b.getAttribute('data-i'), 1); draw(); });   // 보내는 중·접수 뒤에는 사진을 빼지 않음
    fin.addEventListener('change', function () {
      if (sending || (SD && SD.sent)) { fin.value = ''; return; }
      var fs = Array.prototype.slice.call(fin.files || []), room = SHOT_MAX - imgs.length, over = fs.length > room; fs = fs.slice(0, Math.max(0, room));
      msg.className = 'msg'; msg.textContent = fs.length ? '사진을 줄이는 중이에요…' : '';
      Promise.all(fs.map(shrink)).then(function (bs) {
        var bad = bs.filter(function (b) { return !b; }).length; bs.forEach(function (b) { if (b) imgs.push(b); }); fin.value = ''; draw();
        msg.textContent = bad ? bad + '장은 첨부할 수 없어요. 다른 사진으로 골라 주세요.' : over ? '캡처는 ' + SHOT_MAX + '장까지 넣을 수 있어요.' : '';
        if (bad) msg.className = 'msg err';
      });
    });
    draw();
    /* 12/28 독립 QA 반례 7: 공용 접수 창도 같은 보내기(서버 확인 → 접수 → 사진 한 장씩 → 저장 수 확인). 일부 사진이 실패하면 완료로 보이지 않고 실패한 장만 다시 */
    var sending = false, SD = new Sender(), pics = null, say = function (t) { msg.className = 'msg'; msg.textContent = t; };
    function marks() { Array.prototype.forEach.call(pv.querySelectorAll('.th'), function (th, i) { var p = pics && pics[i]; th.className = 'th' + (p && p.st === 'fail' ? ' bad' : p && p.st === 'ok' ? ' ok' : ''); }); }
    go.addEventListener('click', function () {
      if (sending) return;
      var B = null;
      if (!SD.sent) { B = body(imgs.length); if (!B) return; pics = imgs.map(function (b) { return { b: b, st: '' }; }); }
      sending = true; go.disabled = true;
      SD.go(B, pics, say).then(function (res) {
        sending = false;
        if (res.stage === 'add') { go.disabled = false; go.textContent = '다시 보내기'; msg.className = 'msg err'; msg.textContent = failText(res.r); if (res.r && res.r.code === 'img') { imgs = []; draw(); } return; }
        draftPut(opt, ''); imgs = pics.map(function (p) { return p.b; }); draw(); marks();
        var x = SD.sent;
        if (res.stage === 'shot') { go.disabled = false; go.textContent = '실패한 사진만 다시 보내기'; msg.className = 'msg err'; msg.textContent = '접수번호 ' + x.id + ' · 사진 ' + res.okN + '/' + pics.length + '장 저장됨 — ' + res.bad.length + '장을 보내지 못했어요. ' + (res.bad[0].why || ''); return; }
        ok({ id: x.id, rk: x.rk, again: x.again });
        var dn = el.querySelector('.dn'); if (dn) dn.innerHTML = doneNote(x, pics, res.okN);
      });
    });
  }

  /* ---------- 화면 ---------- */
  var CSS = '#jrp-tab{position:fixed;right:12px;bottom:16px;z-index:9990;display:inline-flex;align-items:center;gap:6px;height:44px;padding:0 14px 0 11px;border:1px solid #B8DDD0;border-radius:999px;background:#fff;color:#096F55;font:800 13.5px/1 system-ui,sans-serif;letter-spacing:-.2px;box-shadow:0 4px 14px rgba(25,31,40,.16);cursor:pointer;white-space:nowrap;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:opacity .16s,transform .16s}' +
    '#jrp-tab svg{width:18px;height:18px;flex:none}#jrp-tab:hover{border-color:#087F60}#jrp-tab:active{transform:scale(.97)}#jrp-tab.jrp-min{opacity:.35}' +
    '#jrp-tab.jrp-ico{width:44px;height:44px;padding:0;justify-content:center;gap:0}#jrp-tab.jrp-ico span{display:none}#jrp-tab.jrp-ico svg{width:20px;height:20px}' +   /* 휴대폰 스크롤 중: 글자 없이 아이콘만(대표 12/21 16:39, calc #481) */
    '@media(prefers-reduced-motion:reduce){#jrp-tab{transition:none}}' +
    '#jrp-tab:focus-visible{outline:3px solid #ffb000}@media print{#jrp-tab,#jrp-bg,#jrp-hint{display:none!important}}' +
    'body.jdjpwa-on #jrp-tab,body.jdjpwa-on #jrp-hint,body.jrp-hinting #jrp-tab{display:none!important}#jrp-hint{cursor:pointer}' +   /* 한 번에 하나만(전체 점검 12/25 P1): 홈 화면 추가 안내가 떠 있으면 단추·말풍선 숨김, 말풍선이 떠 있으면 단추 숨김 */
    '#jrp-tab.jrp-map{width:40px;height:40px;padding:0;justify-content:center;gap:0;opacity:.92}#jrp-tab.jrp-map span{display:none}#jrp-tab.jrp-map svg{width:19px;height:19px}' +   /* 지도: 글자 없는 작은 아이콘 */
    '#jrp-hint{position:fixed;right:12px;z-index:9991;max-width:250px;min-height:44px;box-sizing:border-box;padding:10px 40px 10px 12px;border-radius:12px;background:#096F55;color:#fff;font:600 13.5px/1.45 system-ui,sans-serif;box-shadow:0 6px 18px rgba(25,31,40,.22)}' +
    '#jrp-hint:after{content:"";position:absolute;right:26px;bottom:-6px;border:6px solid transparent;border-bottom:0;border-top-color:#096F55}#jrp-hint button{position:absolute;right:0;top:0;width:44px;height:44px;border:0;background:none;color:#fff;font-size:18px;line-height:1;padding:0;cursor:pointer;opacity:.85;border-radius:12px}' +
    '#jrp .pick2{display:grid;gap:10px;margin:12px 0 6px}#jrp .pick2 button{display:flex;flex-direction:column;align-items:flex-start;gap:3px;text-align:left;width:100%;box-sizing:border-box;padding:14px 14px;border:1px solid #B8DDD0;border-radius:14px;background:#F7F9F8;color:#1b1d22;font:inherit;cursor:pointer}' +
    '#jrp .pick2.rsn{grid-template-columns:1fr 1fr}#jrp .pick2.rsn button{min-height:56px;justify-content:center;padding:10px 12px}#jrp .pick2.rsn button b{font-size:15px}#jrp .pick2 button b{font-size:16px;color:#096F55}#jrp .pick2 button span{font-size:13.5px;color:#555}#jrp .pick2 button:hover{border-color:#087F60;background:#E5F5EF}#jrp .other{border:0;background:none;color:#555;font:inherit;font-size:13.5px;text-decoration:underline;cursor:pointer;padding:6px 0}' +
    '#jrp .att{margin:10px 0 2px;padding:10px 12px;border-radius:10px;background:#F4F6FA;font-size:13.5px;color:#333}#jrp .att label{display:flex;gap:8px;align-items:flex-start;cursor:pointer}#jrp .att q{display:block;margin-top:4px;color:#555;quotes:none;overflow-wrap:anywhere}#jrp .att small{display:block;color:#777;margin-top:2px}' +
    '#jrp-bg{position:fixed;inset:0;z-index:9995;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center}' +
    '#jrp{background:#fff;color:#1b1d22;width:100%;max-width:520px;max-height:92vh;overflow:auto;border-radius:18px 18px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom));box-sizing:border-box;font:15px/1.5 system-ui,sans-serif}' +
    '@media(min-width:700px){#jrp-bg{align-items:center}#jrp{border-radius:18px}}' +
    '#jrp h2{font-size:18px;margin:0 0 6px;display:flex;justify-content:space-between;align-items:center}#jrp .x{border:0;background:none;font-size:22px;line-height:1;cursor:pointer;color:#555;padding:4px 8px}' +
    '#jrp .lead{margin:0 0 10px;color:#444}#jrp .blue{background:#E5F5EF;color:#087F60;border-radius:10px;padding:10px 12px;font-size:14px;margin:0 0 12px}' +
    '#jrp label.c{display:flex;gap:8px;align-items:center;padding:7px 2px;cursor:pointer}#jrp textarea{width:100%;box-sizing:border-box;min-height:96px;border:1px solid #cfd5df;border-radius:10px;padding:10px;font:inherit;resize:vertical;margin-top:6px}' +
    '#jrp .shot{display:flex;gap:10px;align-items:center;margin:10px 0;flex-wrap:wrap}#jrp .shot img{max-width:120px;max-height:120px;border-radius:8px;border:1px solid #ddd}#jrp .shot button,#jrp .pick{border:1px solid #cfd5df;background:#fff;border-radius:10px;padding:8px 12px;font:inherit;cursor:pointer}' +
    '#jrp .go{width:100%;border:0;border-radius:12px;background:#087F60;color:#fff;font:700 16px system-ui,sans-serif;padding:14px;margin-top:8px;cursor:pointer;position:sticky;bottom:0;z-index:2;box-shadow:0 -8px 12px #fff}#jrp .go[disabled]{opacity:.55}' +   /* 12/27 키보드가 떠도 늘 보이게 */
    '#jrp .lead5{margin:4px 0 8px;font-weight:800}#jrp .k5{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}#jrp .k5 button{min-height:44px;padding:0 14px;border:1.5px solid #B8DDD0;border-radius:999px;background:#fff;color:#1b1d22;font:inherit;font-weight:700;cursor:pointer}#jrp .k5 button[aria-checked=true]{background:#087F60;border-color:#087F60;color:#fff}' +
    '#jrp label.with{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:12px;background:#E5F5EF;cursor:pointer;margin:0 0 6px}#jrp label.with input{width:20px;height:20px;margin-top:2px;accent-color:#087F60}#jrp label.with small{display:block;color:#3d6b5c;font-size:13px}' +
    '#jrp details.attp{margin:0 0 8px;font-size:13px;color:#555}#jrp details.attp summary{cursor:pointer;min-height:32px;display:inline-flex;align-items:center}#jrp details.attp pre{white-space:pre-wrap;max-height:160px;overflow:auto;background:#F4F6FA;border-radius:8px;padding:8px;font:12.5px/1.5 system-ui,sans-serif}' +
    '#jrp .shot .th .big{padding:0;border:0;background:none;cursor:zoom-in}#jrp .shot .th.bad img{outline:3px solid #c62828}#jrp .shot .th.ok img{outline:2px solid #087F60}' +
    '#jrp-zoom{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.85);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px}#jrp-zoom img{max-width:100%;max-height:78vh;border-radius:8px}#jrp-zoom .zb{display:flex;gap:10px}#jrp-zoom button{min-height:44px;padding:0 16px;border:0;border-radius:10px;font:700 15px system-ui,sans-serif;cursor:pointer}#jrp-zoom .zd{background:#c62828;color:#fff}' +
    '#jrp .shot .th{position:relative;display:inline-flex;flex-direction:column;align-items:center;gap:4px}#jrp .shot .th img{max-width:72px;max-height:110px}#jrp .shot .th .rm{padding:4px 10px;min-height:32px;font-size:13px}#jrp .note.okc{color:#087F60}' +
    'html.jrp-open,html.jrp-open body{overflow:hidden!important;overscroll-behavior:none}html.jrp-open #jrp-tab{display:none!important}#jrp{overscroll-behavior:contain;-webkit-overflow-scrolling:touch}' +
    '#jrp .msg{margin:10px 0 0;font-size:14px;color:#087F60}#jrp .msg.err{color:#c62828}#jrp .note{font-size:12px;color:#777;margin:8px 0 0}' +
    '#jrp .chips{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}#jrp .chips button{border:1px solid #cfd5df;background:#fff;border-radius:999px;padding:8px 12px;font:inherit;cursor:pointer}#jrp input.nk{width:100%;box-sizing:border-box;border:1px solid #cfd5df;border-radius:10px;padding:10px;font:inherit}';
  function style() { if (document.getElementById('jrp-css')) return; var s = document.createElement('style'); s.id = 'jrp-css'; s.textContent = CSS; document.head.appendChild(s); }
  function close() { var z0 = document.getElementById('jrp-zoom'); if (z0) z0.remove(); var b = document.getElementById('jrp-bg'); if (b) b.remove(); vvOff(); try { document.documentElement.classList.remove('jrp-open'); } catch (e) {} try { if (LAST && LAST.focus) LAST.focus({ preventScroll: true }); } catch (e) {} }
  var LAST = null;
  function sheet(html) {
    style(); close(); LAST = document.activeElement;
    var bg = document.createElement('div'); bg.id = 'jrp-bg';
    bg.innerHTML = '<div id="jrp" role="dialog" aria-modal="true" aria-labelledby="jrp-h">' + html + '</div>';
    /* 바깥(어두운 곳)을 눌러 닫는 것은 쓴 글·캡처가 없을 때만, 그리고 키보드가 오르내린 직후(0.8초)는 무시 — 12/27 아이폰 카카오톡 안 브라우저에서 키보드가 뜨며 화면이 밀려 [보내기] 대신 바깥이 눌려 창이 닫히던 것 */
    var downIn = false;
    bg.addEventListener('pointerdown', function (e) { downIn = e.target !== bg; }, true);
    bg.addEventListener('click', function (e) {
      if (e.target.closest('.x')) { close(); return; }
      if (e.target !== bg || downIn) return;
      var ta = bg.querySelector('#jrp-t'), busy = (ta && ta.value.trim()) || bg.querySelector('.pv img'), vt = +bg.getAttribute('data-vvt') || 0;
      if (busy || Date.now() - vt < 800) return;
      close();
    });
    bg.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    document.body.appendChild(bg);
    try { document.documentElement.classList.add('jrp-open'); } catch (e) {}
    vvOn();
    var f = bg.querySelector('input,textarea,button.go'); try { if (f) f.focus({ preventScroll: true }); } catch (e) {}
    return bg.querySelector('#jrp');
  }
  /* 12/20 '의견 보내기' 첫 단계: 두 가지 중 고르기(+ 작은 글씨로 불편·작동 안 함) */
  var PICK = [['wrong', '틀린 정보 알리기', '숫자나 내용이 이상해요 — 지금 보던 화면·답을 함께 보내요'], ['feature', '원하는 기능 요청', '이런 기능이 있었으면 좋겠어요']];
  function open(opt) {
    opt = opt || {};
    if (!opt.cat) {
      var el0 = sheet('<h2 id="jrp-h">의견 보내기<button type="button" class="x" aria-label="닫기">×</button></h2>' +
        '<p class="lead">틀린 내용이나 원하는 기능을 알려 주시면 확인해서 비서톡으로 답장 드려요.</p>' +
        '<div class="pick2">' + PICK.map(function (c) { return '<button type="button" data-cat="' + c[0] + '"><b>' + esc(c[1]) + '</b><span>' + esc(c[2]) + '</span></button>'; }).join('') + '</div>' +
        '<button type="button" class="other" data-cat="broken">사용이 불편하거나 작동하지 않아요</button>');
      el0.addEventListener('click', function (e) { var b = e.target.closest('[data-cat]'); if (b) form(Object.assign({}, opt, { cat: b.getAttribute('data-cat') })); });
      return el0;
    }
    return form(opt);
  }
  /* 12/22 대표 09:05: 내 비서 답마다 아래 '틀린 내용이 있나요? [오류·의견 ›]' 줄 → 그 답 하나에 1:1로 묶어 먼저 이유 고르기 → (선택) 글 → 보내기.
     이유는 cat(기존 4가지 안)으로 맞추고, 이유 코드(rs)·답 번호(mid)는 기존 칸 ctx.src('자료' 칸)에 'rs:…'·'mid:…' 로 + 글 앞에 [이유] 로 — 서버(rptAdd) 바꾸지 않음 */
  var REASON = [['num', '숫자·가격이 틀려요', 'wrong'], ['place', '단지·지역이 달라요', 'wrong'], ['unclear', '설명이 헷갈려요', 'ux'], ['etc', '기타 의견', 'ux']];
  function safeId(x) { return String(x == null ? '' : x).replace(/[^\w\-.:]/g, '').slice(0, 36); }
  /** 답 하나에 대한 오류·의견: opt = { mid: 답 번호, q: 질문 번호, ans: 그 답 글 } */
  /* 12/28 대표 승인(#410) 오류·의견 보내기 — 두세 번 터치로 끝: 유형 칩 하나 → [의견 보내기].
     '지금 질문과 답변 함께 보내기'(기본 켬): 그 답의 질문·답 전문·화면 정보·판(v1/v2·앱 판)을 붙여, 따로 캡처하지 않아도 확인 가능(전화·메일·주민번호 등은 이 기기와 서버에서 가림).
     사진은 선택·10장까지, 장마다 따로 저장(접수 뒤 한 장씩 rptShot — 실패한 사진만 다시 보냄). 접수번호와 실제 저장된 사진 수를 보여 줌.
     처리 결과 회신: 접수 자료에 'rp:talk'(비서톡 회신 대상) 표시만 — 회신 보내기는 비서톡 전담 흐름(rptReplyTargets) */
  var KIND5 = [['num', '정보·수치 오류', 'wrong'], ['place', '지역·단지 오류', 'wrong'], ['odd', '답변이 이상해요', 'wrong'], ['screen', '화면이 불편해요', 'ux'], ['idea', '개선 제안', 'feature']];
  function maskC(t) { return String(t || '').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[메일]').replace(/\d{6}\s*-\s*\d{7}/g, '[번호]').replace(/(01[016789]|0\d{1,2})[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '[전화]').replace(/\d{9,}/g, '[번호]'); }
  /** 판: 내 비서 화면이 실제로 쓰는 경로(opt.ver — 화면의 v2On(), 12/28 #910 기본 v2)를 그대로. 다른 화면은 같은 규칙(?v2·기기 jdj_v2 → 서버 설정 ASST_V2 === false → 기본 v2) */
  function verOf(o) {
    var v = o && /^v[12]$/.test(String(o.ver || '')) ? String(o.ver) : '';
    if (!v) { var v2 = true; try { var S = root.JDJ_SITE || root.JDJ_CFG || {}, l = lget('jdj_v2'); v2 = l === '1' ? true : l === '0' ? false : S.ASST_V2 !== false; } catch (e) {} v = v2 ? 'v2' : 'v1'; }
    return v + (root.JDJ_APPV ? ' · ' + String(root.JDJ_APPV).slice(0, 24) : '');
  }
  var ATT_Q = 600, ATT_A = 3000;
  /** 함께 보낼 내용: 고른 답의 질문(600자)·답 전문(3,000자 — 넘으면 앞부분과 끝부분을 남기고 가운데를 줄였다고 적음)·화면 정보·판 */
  function attText(opt) {
    var c = ctx({ pair: true, q: '' }), lines = [];
    var q0 = String(opt.qt || '').replace(/\s+/g, ' ').trim();
    if (q0) lines.push('[질문] ' + (q0.length > ATT_Q ? q0.slice(0, ATT_Q) + ' …(뒤 ' + (q0.length - ATT_Q) + '자 생략)' : q0));
    else if (opt.om) lines.push('[질문] 없음(아침 비서톡 원고)');
    var a0 = String(opt.full || opt.ans || '').replace(/\*\*/g, '').trim();
    if (a0) lines.push('[답] ' + (a0.length > ATT_A ? a0.slice(0, ATT_A - 600) + '\n…(가운데 ' + (a0.length - ATT_A + 20) + '자 생략)…\n' + a0.slice(a0.length - 580) : a0));
    lines.push('[화면] ' + (where() || '') + ' · ' + (c.p || '') + ' · 폭 ' + c.w + 'px · 판 ' + verOf(opt) + (opt.mid ? ' · 답 번호 ' + safeId(opt.mid) : '') + (opt.q ? ' · 질문 번호 ' + safeId(opt.q) : ''));
    return maskC(lines.join('\n')).slice(0, 4000);
  }
  var BIG = null;
  function answer(opt) {
    opt = opt || {};
    var nk = getNick(), mid = safeId(opt.mid), hasAns = !!(opt.full || opt.ans || opt.qt), kind = null, pics = [], sent = null, busy = false, att = hasAns ? attText(opt) : '';
    var el = sheet('<h2 id="jrp-h">오류·의견 보내기<button type="button" class="x" aria-label="닫기">×</button></h2>' +
      '<p class="lead5">어떤 부분이 불편하셨나요?</p>' +
      '<div class="k5" role="radiogroup" aria-label="어떤 부분이 불편하셨나요">' + KIND5.map(function (k) { return '<button type="button" role="radio" aria-checked="false" data-k5="' + k[0] + '">' + esc(k[1]) + '</button>'; }).join('') + '</div>' +
      (hasAns ? '<label class="with"><input type="checkbox" class="atc" checked><span><b>지금 질문과 답변 함께 보내기</b><small>별도로 캡처하지 않아도 확인할 수 있어요</small></span></label>' +
        '<details class="attp"><summary>보낼 내용 보기</summary><pre>' + esc(att) + '</pre></details>' : '') +
      '<textarea id="jrp-t" maxlength="680" aria-label="추가 내용(선택)" placeholder="추가 내용(선택)"></textarea>' +
      '<div class="shot"><label class="pick"><b>📷 사진 추가 (선택 · 최대 10장)</b><input type="file" accept="image/*" multiple hidden></label><span class="pv"></span></div>' +
      '<p class="msg" aria-live="polite"></p><button type="button" class="go" disabled>의견 보내기</button>' +
      '<p class="note">접수 후 처리 결과를 비서톡에서 알려드려요. 이름·연락처는 받지 않아요. 보낸 글·사진은 확인과 회신을 위해 90일 보관한 뒤 지워요 · <a href="' + base() + 'privacy/#report">개인정보처리방침</a></p>');
    var ta = el.querySelector('#jrp-t'), fin = el.querySelector('input[type=file]'), pv = el.querySelector('.pv'), msg = el.querySelector('.msg'), go = el.querySelector('.go');
    var d0 = draftGet(opt); if (d0) ta.value = d0; ta.addEventListener('input', function () { draftPut(opt, ta.value); });
    function draw() {
      pv.innerHTML = pics.map(function (p, i) { return '<span class="th' + (p.st === 'fail' ? ' bad' : p.st === 'ok' ? ' ok' : '') + '"><button type="button" class="big" data-i="' + i + '" aria-label="사진 ' + (i + 1) + ' 크게 보기"><img alt="" src="data:image/jpeg;base64,' + p.b + '"></button>' + (sent ? '' : '<button type="button" class="rm" data-i="' + i + '" aria-label="사진 ' + (i + 1) + ' 삭제">삭제</button>') + '</span>'; }).join('');
      var lb = el.querySelector('.shot .pick b'); if (lb) lb.textContent = pics.length ? '📷 사진 더 넣기 (' + pics.length + '/' + SHOT_MAX + ')' : '📷 사진 추가 (선택 · 최대 10장)';
      var lab = el.querySelector('.shot .pick'); if (lab) lab.hidden = pics.length >= SHOT_MAX || !!sent;
    }
    el.addEventListener('click', function (e) {
      var k = e.target.closest('[data-k5]');
      if (k && !sent) { kind = k.getAttribute('data-k5'); el.querySelectorAll('[data-k5]').forEach(function (b) { b.setAttribute('aria-checked', b === k ? 'true' : 'false'); }); go.disabled = false; msg.textContent = ''; return; }
      var rm = e.target.closest('.rm'); if (rm) { if (!busy && !sent) { pics.splice(+rm.getAttribute('data-i'), 1); draw(); } return; }   // 보내는 중에는 사진을 빼지 않음(장 번호가 어긋나지 않게)
      var bg = e.target.closest('.big'); if (bg) { var p0 = pics[+bg.getAttribute('data-i')]; if (p0) zoom(p0, +bg.getAttribute('data-i')); }
    });
    function zoom(p0, i) {   /* 장별 크게 보기(삭제 가능) */
      var z = document.createElement('div'); z.id = 'jrp-zoom'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-label', '사진 ' + (i + 1) + ' 크게 보기');
      z.innerHTML = '<img alt="" src="data:image/jpeg;base64,' + p0.b + '"><div class="zb">' + (sent ? '' : '<button type="button" class="zd">이 사진 삭제</button>') + '<button type="button" class="zx">닫기</button></div>';
      z.addEventListener('click', function (e) { if (e.target.closest('.zd')) { if (!busy && !sent) { pics.splice(pics.indexOf(p0), 1); draw(); } z.remove(); } else if (e.target.closest('.zx') || e.target === z) z.remove(); });
      document.body.appendChild(z); BIG = z;
    }
    fin.addEventListener('change', function () {
      if (busy || sent) { fin.value = ''; return; }
      var fs = Array.prototype.slice.call(fin.files || []), room = SHOT_MAX - pics.length, over = fs.length > room; fs = fs.slice(0, Math.max(0, room));
      msg.className = 'msg'; msg.textContent = fs.length ? '사진을 줄이는 중이에요…' : '';
      Promise.all(fs.map(shrink)).then(function (bs) {
        var bad = bs.filter(function (b) { return !b; }).length; bs.forEach(function (b) { if (b) pics.push({ b: b, st: '' }); }); fin.value = ''; draw();
        msg.textContent = bad ? bad + '장은 넣을 수 없어요. 다른 사진으로 골라 주세요.' : over ? '사진은 ' + SHOT_MAX + '장까지 넣을 수 있어요.' : ''; if (bad) msg.className = 'msg err';
      });
    });
    draw();
    var SD = new Sender(), say = function (t) { msg.className = 'msg'; msg.textContent = t; };   // busy 는 위(창 만들 때)에서 선언
    function doneView(res) {
      sent = SD.sent;
      var bad = res.bad || [], h = '<h2 id="jrp-h">' + esc(nk ? nk + '님, 고마워요' : '고마워요') + '<button type="button" class="x" aria-label="닫기">×</button></h2>' +
        '<p class="lead">' + (bad.length ? '접수는 됐어요. 사진 ' + bad.length + '장은 아직 저장되지 않았어요.' : '잘 받았어요. 접수 후 처리 결과를 비서톡에서 알려드려요.') + '</p>' + doneNote(sent, pics, res.okN);
      if (bad.length) {
        el.innerHTML = h + '<p class="msg err">사진 ' + bad.length + '장을 보내지 못했어요. ' + esc(bad[0].why || '') + '</p><div class="shot"><span class="pv"></span></div><button type="button" class="go">실패한 사진만 다시 보내기</button><button type="button" class="pick x">사진 없이 마치기</button>';
        pv = el.querySelector('.pv'); msg = el.querySelector('.msg'); go = el.querySelector('.go'); draw();
        go.addEventListener('click', function () { go.disabled = true; SD.go(null, pics, say).then(doneView); });
      } else if (sent.cf !== 1) {
        el.innerHTML = h + '<button type="button" class="go">다시 확인</button><button type="button" class="pick x">닫기</button>';
        go = el.querySelector('.go'); go.addEventListener('click', function () { go.disabled = true; SD.check(pics).then(doneView); });
      } else el.innerHTML = h + '<button type="button" class="go x">확인</button>';
    }
    go.addEventListener('click', function () {
      if (busy || sent) return;
      if (!kind) { msg.className = 'msg err'; msg.textContent = '어떤 부분이 불편하셨는지 하나 골라 주세요.'; return; }
      var K = KIND5.filter(function (k) { return k[0] === kind; })[0], u = ta.value.trim(), w = el.querySelector('.atc'), withA = !!(hasAns && w && w.checked);
      /* 질문 칸·함께 보내는 내용 모두 '고른 답의 질문'만 — 끄면 둘 다 없음(이 기기의 다른 대화·마지막 질문은 보내지 않음) */
      var c = ctx({ pair: true, q: withA ? opt.qt : '' }); c.src = ['rs:' + kind, 'rp:talk'].concat(mid ? ['mid:' + mid] : [], opt.q ? ['q:' + safeId(opt.q)] : [], c.src || []).slice(0, 5);
      var B = { action: 'rptAdd', dev: dev(), cat: K[2], rs: kind, mid: mid, rp: 1, t: '[유형] ' + K[1] + (u ? '\n' + u : '') + (pics.length ? '\n[사진 ' + pics.length + '장]' : ''), ctx: c }, p = pid(); if (p) B.pid = p;
      if (withA) B.att = attText(opt);
      busy = true; go.disabled = true;
      SD.go(B, pics, say).then(function (res) {
        busy = false;
        if (res.stage === 'add') { go.disabled = false; go.textContent = '다시 보내기'; msg.className = 'msg err'; msg.textContent = failText(res.r); return; }   // 글·사진·고른 유형은 그대로
        draftPut(opt, '');
        try { root.dispatchEvent(new root.CustomEvent('jdj-rp-sent', { detail: { id: SD.sent.id, mid: mid, rs: kind } })); } catch (e) {}
        doneView(res);
      });
    });
    return el;
  }
  /** 지금 보던 답(내 비서 대화의 마지막 비서 답 글 — 이 기기 안). 화면에 미리 보여 주고 보낼지 직접 고름 */
  function lastAns() {
    try { var j = JSON.parse(lget('jdj_asst_thread') || 'null'), lg = j && Array.isArray(j.log) ? j.log : []; for (var i = lg.length - 1; i >= 0; i--) { var m = lg[i]; if (!m || m.who !== 'bot' || m.om) continue; var t = typeof m.t === 'string' && m.t ? m.t : m.hy && typeof m.hy.t === 'string' ? m.hy.t : ''; if (t.replace(/\s/g, '').length >= 10) return t; } } catch (e) {}
    return '';
  }
  /** 함께 보낼 답 요약: 답의 첫 문단 글자만(표·목록 숫자가 이어 붙어 '4억 원 6억 원 4억 원…'처럼 깨지던 것 — 12/27 실사용). 표 줄(|)·제목 기호는 빼요 */
  function ansCut(t) {
    var lines = String(t || '').replace(/\*\*/g, '').split(/\n/), para = [];
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i].trim();
      if (/^\|/.test(ln) || /^[-:| ]{3,}$/.test(ln)) { if (para.length) break; continue; }
      if (!ln) { if (para.join('').replace(/\s/g, '').length >= 10) break; continue; }
      para.push(ln.replace(/^#{1,6}\s*/, '').replace(/^[-*•]\s+/, ''));
    }
    var out = para.join(' ').replace(/\s+/g, ' ').trim();
    if (out.replace(/\s/g, '').length < 10) out = String(t || '').replace(/\*\*/g, '').replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
    /* 같은 낱말 묶음이 연달아 되풀이되면 한 번만 */
    out = out.replace(/((?:\S+\s){1,4}?\S+)(?:\s\1){1,}/g, '$1');
    return out.slice(0, 300);
  }
  function where() { var t = ''; try { t = String(document.title || '').split(/\s[|·-]\s/)[0].trim().slice(0, 40); } catch (e) {} return t; }
  function form(opt) {
    opt = opt || {};
    var nk = getNick(), cat0 = opt.cat && CAT.some(function (c) { return c[0] === opt.cat; }) ? opt.cat : 'wrong';
    var RS = opt.rs ? REASON.filter(function (r) { return r[0] === opt.rs; })[0] || null : null, mid = safeId(opt.mid);
    if (RS) { var ans1 = ansCut(opt.ans || ''); return formRs(opt, RS, mid, ans1, nk); }
    var ans = cat0 === 'wrong' ? ansCut(typeof opt.ans === 'string' ? opt.ans : (root.JDJ_ATHREAD && document.getElementById('chat')) ? lastAns() : '') : '';
    var el = sheet('<h2 id="jrp-h">' + esc(nk ? nk + '님, 알려주세요' : '알려주세요') + '<button type="button" class="x" aria-label="닫기">×</button></h2>' +
      '<p class="lead">잘못된 정보나 불편한 점을 알려주시면 확인해서 고객님의 부동산 고민을 해결해 드릴게요.</p>' +
      '<p class="blue">확인이 끝나면 바로잡은 정보와 해결 방법을 비서톡으로 먼저 보내 드려요.</p>' +
      '<div role="radiogroup" aria-label="어떤 내용인가요">' + CAT.map(function (c) { return '<label class="c"><input type="radio" name="jrp-cat" value="' + c[0] + '"' + (c[0] === cat0 ? ' checked' : '') + '> ' + esc(c[1]) + '</label>'; }).join('') + '</div>' +
      '<textarea id="jrp-t" maxlength="680" aria-label="자세한 내용"></textarea>' +
      (cat0 === 'wrong' ? '<div class="att">' + (where() ? '<small>지금 보던 화면: ' + esc(where()) + '</small>' : '') + (ans ? '<label><input type="checkbox" class="atc" checked> <span>이 답도 함께 보내기<q>' + esc(ans.length > 160 ? ans.slice(0, 160) + '…' : ans) + '</q></span></label>' : '') + '</div>' : '') +
      '<div class="shot"><label class="pick"><b>📷 화면 캡처 첨부 (선택 · 10장까지)</b><input type="file" accept="image/*" multiple hidden></label><span class="pv"></span></div>' +
      '<p class="msg" aria-live="polite"></p><button type="button" class="go">의견 보내고 도움받기</button>' +
      '<p class="note">이름·연락처는 받지 않아요. 캡처는 보내기 전에 지금 보이는 사진으로 확인해 주세요(개인정보가 보이면 다른 사진으로). 보낸 글·캡처는 확인과 회신을 위해 90일 보관한 뒤 지워요 · <a href="' + base() + 'privacy/#report">개인정보처리방침</a></p>');
    var ta = el.querySelector('#jrp-t'), msg = el.querySelector('.msg');
    function ph() { var v = (el.querySelector('input[name=jrp-cat]:checked') || {}).value || 'wrong'; CAT.forEach(function (c) { if (c[0] === v) ta.placeholder = c[2]; }); }
    ph(); el.querySelectorAll('input[name=jrp-cat]').forEach(function (r) { r.addEventListener('change', ph); });
    if (opt.text) ta.value = String(opt.text).slice(0, 1000);
    wire(el, opt, function (nImg) {
      var cat = (el.querySelector('input[name=jrp-cat]:checked') || {}).value || 'wrong', t = ta.value.trim();
      var atc0 = el.querySelector('.atc'), withAns = !!(ans && atc0 && atc0.checked && cat === 'wrong');
      if (withAns && t.replace(/\s/g, '').length < 2) t = '이 답이 틀린 것 같아요';   // 👎 로 열고 글 없이 답만 보낼 때
      if (t.replace(/\s/g, '').length < 2 && !nImg) { msg.className = 'msg err'; msg.textContent = '내용을 조금 더 적어 주세요.'; ta.focus(); return null; }
      if (withAns) t = t + '\n\n[보던 답] ' + ans;   // 보이는 미리 보기 그대로 · 서버가 한 번 더 가림(rptMask)
      if (t.replace(/\s/g, '').length < 2) t = '캡처를 확인해 주세요';
      var body = { action: 'rptAdd', dev: dev(), cat: cat, t: t, ctx: ctx() }, p = pid(); if (p) body.pid = p;
      return body;
    }, function (r) {
      el.innerHTML = '<h2 id="jrp-h">' + esc(nk ? nk + '님, 고마워요' : '고마워요') + '<button type="button" class="x" aria-label="닫기">×</button></h2>' +
        '<p class="lead">' + '잘 받았어요. ' + '확인이 끝나면 비서톡으로 알려 드릴게요.</p><div class="dn"></div>' +
        '<button type="button" class="go x">확인</button>';
    });
    return el;
  }
  function formRs(opt, RS, mid, ans, nk) {
    var el = sheet('<h2 id="jrp-h">' + esc(RS[1]) + '<button type="button" class="x" aria-label="닫기">×</button></h2>' +
      '<p class="lead">' + esc(RS[0] === 'etc' ? '어떤 의견인지 적어 주세요.' : '어디가 틀렸는지 적어 주시면 더 빨리 고칠 수 있어요(적지 않아도 보낼 수 있어요).') + '</p>' +
      '<textarea id="jrp-t" maxlength="680" aria-label="자세한 내용(선택)" placeholder="' + esc(RS[0] === 'num' ? '예: 실제 거래가는 12억이에요' : RS[0] === 'place' ? '예: 물어본 곳은 ○○동이에요' : RS[0] === 'unclear' ? '예: 이 부분이 무슨 뜻인지 모르겠어요' : '자유롭게 적어 주세요') + '"></textarea>' +
      (ans ? '<div class="att"><label><input type="checkbox" class="atc" checked> <span>이 답을 함께 보내기<q>' + esc(ans.length > 160 ? ans.slice(0, 160) + '…' : ans) + '</q></span></label></div>' : '') +
      '<div class="shot"><label class="pick"><b>📷 화면 캡처 첨부 (선택 · 10장까지)</b><input type="file" accept="image/*" multiple hidden></label><span class="pv"></span></div>' +
      '<p class="msg" aria-live="polite"></p><button type="button" class="go">보내기</button>' +
      '<p class="note">이름·연락처는 받지 않아요. 캡처에 개인정보가 보이면 다른 사진으로 골라 주세요. 보낸 글·캡처는 확인과 회신을 위해 90일 보관한 뒤 지워요 · <a href="' + base() + 'privacy/#report">개인정보처리방침</a></p>');
    var ta = el.querySelector('#jrp-t'), msg = el.querySelector('.msg');
    wire(el, opt, function (nImg) {
      var u = ta.value.trim(), atc = el.querySelector('.atc'), withAns = !!(ans && atc && atc.checked);
      if (RS[0] === 'etc' && u.replace(/\s/g, '').length < 2 && !nImg) { msg.className = 'msg err'; msg.textContent = '의견을 조금 적어 주세요.'; ta.focus(); return null; }
      var t = '[이유] ' + RS[1] + (u ? '\n' + u : '') + (withAns ? '\n\n[보던 답] ' + ans : '');
      var c = ctx({ pair: true, q: withAns ? opt.qt : '' }); c.src = ['rs:' + RS[0]].concat(mid ? ['mid:' + mid] : [], opt.q ? ['q:' + safeId(opt.q)] : [], c.src || []).slice(0, 5);
      var body = { action: 'rptAdd', dev: dev(), cat: RS[2], rs: RS[0], mid: mid, t: t, ctx: c }, p = pid(); if (p) body.pid = p;
      return body;
    }, function (r) {
      el.innerHTML = '<h2 id="jrp-h">' + esc(nk ? nk + '님, 고마워요' : '고마워요') + '<button type="button" class="x" aria-label="닫기">×</button></h2>' +
        '<p class="lead">' + '잘 받았어요. ' + '이 답을 확인해서 바로잡은 내용을 비서톡으로 알려 드릴게요.</p><div class="dn"></div>' +
        '<button type="button" class="go x">확인</button>';
      try { root.dispatchEvent(new root.CustomEvent('jdj-rp-sent', { detail: { id: r.id, mid: mid, rs: RS[0] } })); } catch (e) {}
    });
    return el;
  }
  var LASTBODY = null;   // 시험용: 마지막으로 보낸 몸통(화면 확인 — 답 번호가 붙었는지)
  /** 닉네임 정하기 창(내 비서 첫 방문·⚙) — 직접 입력 또는 추천 3개 중 하나, 건너뛰기 가능 */
  function nickSheet(opt) {
    opt = opt || {}; var cur = getNick(), sug = suggest();
    var el = sheet('<h2 id="jrp-h">어떻게 불러 드릴까요?<button type="button" class="x" aria-label="닫기">×</button></h2>' +
      '<p class="lead">정해 주시면 비서톡에서 이름처럼 다정하게 불러 드려요. 이 휴대폰에만 저장돼요.</p>' +
      '<div class="chips">' + sug.map(function (s) { return '<button type="button" data-n="' + esc(s) + '">' + esc(s) + '님</button>'; }).join('') + '</div>' +
      '<input class="nk" maxlength="12" placeholder="직접 적기(10자 안)" aria-label="닉네임 직접 적기" value="' + esc(cur) + '">' +
      '<button type="button" class="go">이렇게 불러 주세요</button><p class="msg" aria-live="polite"></p>' +
      '<p class="note">' + (cur ? '<button type="button" class="pick nkoff">호칭 없이 부르기</button> ' : '') + '<button type="button" class="pick skip">다음에 할게요</button></p>');
    var inp = el.querySelector('input.nk'), msg = el.querySelector('.msg');
    function done(n) { if (typeof opt.onDone === 'function') { try { opt.onDone(n); } catch (e) {} } close(); }
    el.querySelectorAll('.chips button').forEach(function (b) { b.addEventListener('click', function () { inp.value = b.getAttribute('data-n'); inp.focus(); }); });
    el.querySelector('.go').addEventListener('click', function () { var w = check(inp.value); if (w) { msg.className = 'msg err'; msg.textContent = w; return; } setNick(inp.value); done(getNick()); });
    el.querySelector('.skip').addEventListener('click', function () { lset('jdj_nick_ask', String(Date.now())); done(getNick()); });
    var off = el.querySelector('.nkoff'); if (off) off.addEventListener('click', function () { clearNick(); done(''); });
    return el;
  }

  /* ---------- 회신 확인(알림이 꺼진 기기도 앱을 열면 비서톡에) ---------- */
  function inboxAdd(items) {
    return new Promise(function (res) {
      try {
        var rq = root.indexedDB.open('jdj_asst', 1);
        rq.onupgradeneeded = function () { try { rq.result.createObjectStore('kv'); } catch (e) {} };
        rq.onsuccess = function () { try { var db = rq.result, tx = db.transaction('kv', 'readwrite'), kv = tx.objectStore('kv'), g = kv.get('inbox'); g.onsuccess = function () { var a = Array.isArray(g.result) ? g.result : []; items.forEach(function (it) { a = a.filter(function (x) { return x && x.id !== it.id; }); a.push(it); }); kv.put(a.slice(-20), 'inbox'); }; tx.oncomplete = function () { db.close(); res(true); }; tx.onerror = function () { db.close(); res(false); }; } catch (e) { res(false); } };
        rq.onerror = function () { res(false); };
      } catch (e) { res(false); }
    });
  }
  /** 회신 글 → 대화 줄 항목. {name} 은 닉네임으로(없으면 지움) */
  function replyItem(x, nk) {
    var body = String(x.re || '').replace(/\{name\}(,\s*|\s+)?/g, function (m, sep) { return nk ? nk + '님' + (sep || '') : ''; });
    return { id: 'rp:' + x.id, t: x.at || Date.now(), kind: 'reply', head: x.st === 'fixed' ? (nk ? nk + '님, 덕분에 고쳤어요' : '보내 주신 의견 덕분에 고쳤어요') : (nk ? nk + '님, 확인해 보니 이렇습니다' : '확인해 보니 이렇습니다'), body: body, why: '접수번호 ' + x.id };
  }
  /** 아직 회신을 못 받은 내 제보가 있으면 10분마다, 다 받았으면 3시간마다 확인(12/19 — 앱을 열었는데 회신이 늦게 뜨던 문제) */
  function waiting(m) { var seen = {}; try { seen = JSON.parse(lget('jdj_rp_seen') || '{}') || {}; } catch (e) {} return m.some(function (x) { return !seen[x.id] && Date.now() - (+x.t || 0) < 30 * 864e5; }); }
  function poll(force) {
    var m = mine(); if (!m.length) return Promise.resolve(0);
    var last = +lget(POLL) || 0; if (!force && Date.now() - last < (waiting(m) ? 600e3 : 3 * 3600e3)) return Promise.resolve(0);
    lset(POLL, String(Date.now()));
    return post({ action: 'rptGet', items: m.map(function (x) { return { id: x.id, rk: x.rk }; }) }).then(function (r) {
      var got = (r && r.ok && Array.isArray(r.items) ? r.items : []).filter(function (x) { return x && x.re; });
      var seen = {}; try { seen = JSON.parse(lget('jdj_rp_seen') || '{}') || {}; } catch (e) {}
      var nk = getNick(), add = got.filter(function (x) { return !seen[x.id]; }).map(function (x) { return replyItem(x, nk); });
      if (!add.length) return 0;
      got.forEach(function (x) { seen[x.id] = 1; }); lset('jdj_rp_seen', JSON.stringify(seen));
      return inboxAdd(add).then(function () { try { root.dispatchEvent(new root.CustomEvent('jdj-rp-reply', { detail: { n: add.length } })); } catch (e) {} return add.length; });   // 내 비서 화면이 열려 있으면 바로 대화에 넣음
    });
  }

  /* ---------- 오른쪽 아래 '의견 보내기' 단추(12/20 — 예전 세로 '알려주세요' 손잡이 대신) ---------- */
  /** 순수 계산(시험용): 막힌 줄(6px 간격) 표 → 손잡이 위쪽 위치(px) 또는 -1. 처음 자리(want)에서 가까운 곳부터 */
  function freeTop(blocked, y0, step, h, want) {
    var n = Math.ceil(h / step) + 1, best = -1, bd = 1e9;
    for (var i = 0; i + n <= blocked.length; i++) {
      var ok = true; for (var j = i; j < i + n; j++) if (blocked[j]) { ok = false; break; }
      if (!ok) continue; var t = y0 + i * step, d = Math.abs(t - want); if (d < bd) { bd = d; best = t; }
    }
    return best;
  }
  /* 12/20 오른쪽 아래 '의견 보내기' 단추 자리: 화면 아래쪽에 붙어 있는 것(하단 탭·입력줄·'맨 아래로' 단추 등 고정된 것)을 오른쪽 두 줄(x)에서 아래부터 훑어
     그 위 빈자리(단추 높이 + 여유)에 앉힘. 고정된 것이 없으면 아래에서 16px */
  function fixedAt(x, y, me) {
    var els = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [];
    for (var i = 0; i < els.length; i++) {
      var e = els[i]; if (e === me || (me && me.contains(e)) || e.id === 'jrp-hint') continue;
      for (var k = 0, a = e; a && a !== document.body && k < 8; k++, a = a.parentElement) { var ps = root.getComputedStyle(a).position; if (ps === 'fixed' || ps === 'sticky') { var q = a.getBoundingClientRect(); if (q.height < root.innerHeight * 0.5 && q.top > root.innerHeight * 0.4) return true; } }   // 아래쪽에 붙은 것만(12/20 운영: PC 전월세 오른쪽 따라오는 칸을 아래 막대로 보고 단추가 위로 뜸)   // 화면 절반보다 큰 고정 칸(PC 옆 칸)은 아래 막대가 아님
    }
    return false;
  }
  /** 순수 계산(시험용): 아래에서부터 막힘 표(step 간격) → 아래 여백(px). 막힘이 끝나고 need(px) 이상 비어 있는 첫 자리 */
  function fabBottom(blocked, step, need, base) {
    var top = -1, free = 0;
    for (var i = 0; i < blocked.length; i++) { if (blocked[i]) { top = i; free = 0; } else if (top >= 0) { free += step; if (free >= need) break; } }
    return top < 0 ? base : (top + 1) * step + 8;
  }
  /* 다른 상세 창(aria-modal — 분양 상세 등)이 떠 있으면 '의견' 단추·안내 말풍선을 숨김: 창 아래쪽 글자를 가리지 않게(제미나이 T-1 B03·B07, calc #481) */
  function modalOpen() {
    var ms = document.querySelectorAll('[aria-modal="true"]');
    for (var i = 0; i < ms.length; i++) { var m = ms[i]; if (m.id === 'jrp-bg' || (m.closest && m.closest('#jrp-bg'))) continue; if (!m.hidden && m.getClientRects().length && root.getComputedStyle(m).visibility !== 'hidden') return true; }
    return false;
  }
  function place() {
    var b = document.getElementById('jrp-tab'); if (!b || b.hidden || document.getElementById('jrp-bg')) return;
    var mo = modalOpen(); b.style.display = mo ? 'none' : ''; var h0 = document.getElementById('jrp-hint'); if (h0) h0.style.display = mo ? 'none' : ''; if (mo) return;
    var vw = document.documentElement.clientWidth || root.innerWidth, vh = root.innerHeight, step = 6, bl = [], lim = Math.round(vh * 0.55);
    b.style.visibility = 'hidden';
    for (var d = 2; d <= lim; d += step) bl.push(fixedAt(vw - 24, vh - d, b) || fixedAt(vw - 110, vh - d, b));
    b.style.visibility = '';
    var bt = fabBottom(bl, step, 52, 16);
    /* 지도: 확대·축소·내 위치 단추 묶음(.mside) 바로 위에 작은 아이콘으로 — 지도 조작 단추·메뉴를 가리지 않게(전체 점검 12/25 P1) */
    var ms = mapSide();
    b.classList.toggle('jrp-map', !!ms);
    if (ms) { var q = ms.getBoundingClientRect(); if (q.height && q.top > 0) bt = Math.max(bt, Math.round(vh - q.top + 8)); b.style.right = Math.max(12, Math.round(vw - q.right) + 2) + 'px'; }
    else b.style.right = '';
    b.style.bottom = 'calc(' + bt + 'px + env(safe-area-inset-bottom, 0px))';
    var lab = b.querySelector('span'); if (lab) lab.textContent = vw < 400 ? '의견' : '의견 보내기';
    var h = document.getElementById('jrp-hint'); if (h) h.style.bottom = 'calc(' + (bt + 50) + 'px + env(safe-area-inset-bottom, 0px))';
  }
  function mapSide() { var m = document.querySelector('.mside'); return m && m.getClientRects().length ? m : null; }
  var HINT = 'jdj_fb_hint';
  /* 처음 방문 한 번만 짧은 안내 말풍선. 한 번에 하나만(전체 점검 12/25 P1): 말풍선이 떠 있는 동안 단추는 숨기고 말풍선을 누르면 의견 창이 열림.
     홈 화면 추가 안내·다른 창이 떠 있거나 지도 화면이면 띄우지 않음 */
  function hint() {
    if (lget(HINT) || document.getElementById('jrp-hint')) return;
    if (document.querySelector('.jdjpwa') || document.getElementById('jrp-bg') || modalOpen() || mapSide()) return;
    lset(HINT, '1');
    var h = document.createElement('div'); h.id = 'jrp-hint'; h.setAttribute('role', 'button'); h.setAttribute('tabindex', '0');
    h.innerHTML = '틀린 내용이나 원하는 기능을 알려 주시면 고쳐서 답장 드려요<button type="button" aria-label="안내 닫기">×</button>';
    var bd = document.body;
    function done() { if (h.parentNode) h.remove(); bd.classList.remove('jrp-hinting'); try { place(); } catch (e) {} }
    h.querySelector('button').addEventListener('click', function (e) { e.stopPropagation(); done(); });
    h.addEventListener('click', function () { done(); open(); });
    bd.appendChild(h); bd.classList.add('jrp-hinting'); try { place(); } catch (e) {}
    setTimeout(done, 9000);
  }
  function tab() {
    if (document.getElementById('jrp-tab') || root.JDJ_REPORT_NOTAB) return;
    style();
    var b = document.createElement('button'); b.id = 'jrp-tab'; b.type = 'button';
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M12 8v4"/><path d="M12 15.5h.01"/></svg><span>의견 보내기</span>';
    b.setAttribute('aria-label', '의견 보내기 — 틀린 정보 알리기·원하는 기능 요청');
    b.addEventListener('click', function () { var h = document.getElementById('jrp-hint'); if (h) h.remove(); document.body.classList.remove('jrp-hinting'); open(); });
    document.body.appendChild(b);
    var st = 0;
    function later(ms) { clearTimeout(st); st = setTimeout(function () { try { place(); } catch (e) {} }, ms); }
    /* 대표 12/21 16:39: 휴대폰(600px 이하)에서 화면을 내리는 동안에는 글자 없이 작은 아이콘(44px)만, 멈추고 약 0.8초 뒤 '의견' 글자 다시. PC는 그대로 */
    var it = 0;
    function shrink() {
      if ((document.documentElement.clientWidth || root.innerWidth) > 600) { b.classList.remove('jrp-ico'); return; }
      b.classList.add('jrp-ico'); clearTimeout(it); it = setTimeout(function () { b.classList.remove('jrp-ico'); }, 800);
    }
    root.addEventListener('scroll', function () { shrink(); later(160); }, { passive: true });
    root.addEventListener('resize', function () { later(160); });
    try { if (root.MutationObserver) var mf = function () { later(40); }; new root.MutationObserver(mf).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden', 'aria-modal'] }); new root.MutationObserver(mf).observe(document.body, { childList: true }); } catch (e) {}   // 상세 창이 열리고 닫힐 때(B03)
    try { var te = document.getElementById('toEnd'); if (te && root.MutationObserver) new root.MutationObserver(function () { later(30); }).observe(te, { attributes: true, attributeFilter: ['hidden', 'style', 'class'] }); } catch (e) {}   // 내 비서 '맨 아래로' 단추가 나타나고 사라질 때
    later(300); setTimeout(function () { later(0); }, 1800);
    setTimeout(function () { try { hint(); } catch (e) {} }, 2500);   // 처음 방문 한 번만
    /* 글자 입력 중(휴대폰 자판)에는 숨김 */
    document.addEventListener('focusin', function (e) { if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !e.target.closest('#jrp')) { b.hidden = true; var h = document.getElementById('jrp-hint'); if (h) h.remove(); document.body.classList.remove('jrp-hinting'); } });
    document.addEventListener('focusout', function () { setTimeout(function () { var a = document.activeElement; if (!a || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { b.hidden = false; later(0); } }, 120); });
  }
  function start() {
    try { tab(); } catch (e) {} try { poll(false); } catch (e) {}
    try { document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') poll(false); }); } catch (e) {}   // 앱을 다시 앞으로 가져올 때도
  }

  var API = { open: open, answer: answer, REASON: REASON, last: function () { return LASTBODY; }, form: form, close: close, nickSheet: nickSheet, nick: { get: getNick, set: setNick, clear: clearNick, check: check, suggest: suggest }, poll: poll, CAT: CAT,
    _t: { failText: failText, SHOT_MAX: SHOT_MAX, SHOT_TOTAL: SHOT_TOTAL, prepare: prepare, freeTop: freeTop, fabBottom: fabBottom, place: place, lastAns: lastAns, ansCut: ansCut, waiting: waiting, clean: clean, check: check, suggest: suggest, ctx: ctx, replyItem: replyItem, mine: mine, keep: keep, dev: dev, API0: API0, CONSENT_VER: CONSENT_VER } };
  root.JDJ_REPORT = API;
  if (typeof document !== 'undefined' && document.addEventListener) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  }
})(typeof window !== 'undefined' ? window : this);
