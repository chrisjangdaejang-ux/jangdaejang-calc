/* '알려주세요' — 고객 제보(오류·개선 의견) + 닉네임(호칭) 공용 스크립트 (engine #410 1단계, 대표 12/18 14:47·14:57·15:21)
   - 모든 화면: 하단 탭(assets/tabbar.js)이 이 파일을 불러와 오른쪽 가장자리에 작은 '알려주세요' 손잡이를 붙여요(폭 20px · 글자가 없는 높이를 찾아 자리 잡고, 스크롤 중엔 가는 띠로 접힘 — 12/19).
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
  function post(body) {
    if (typeof fetch !== 'function') return Promise.resolve({ ok: false, err: 'net' });
    return fetch(api(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.ok ? r.json() : { ok: false, err: 'net' }; }).catch(function () { return { ok: false, err: 'net' }; });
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
  function ctx() {
    var p = ''; try { p = String(root.location.pathname || ''); var b = base(); if (p.indexOf(b) === 0) p = p.slice(b.length); p = p.replace(/[^\w\-\/.%~]/g, '').slice(0, 120); } catch (e) {}
    var qc = consentQ(), q = qc ? lastQ() : '';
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

  /* ---------- 화면 ---------- */
  var CSS = '#jrp-tab{position:fixed;right:0;top:58%;z-index:9990;width:20px;padding:8px 0;border:0;border-radius:9px 0 0 9px;background:#2F6BFF;color:#fff;font:700 11px/1.1 system-ui,sans-serif;writing-mode:vertical-rl;letter-spacing:1px;box-shadow:0 2px 6px rgba(0,0,0,.16);cursor:pointer;opacity:.92;overflow:hidden;white-space:nowrap;transition:width .16s,opacity .16s,color .1s}' +
    '#jrp-tab.jrp-min{width:6px;padding:0;height:52px;color:transparent;opacity:.7;box-shadow:none;border-radius:6px 0 0 6px}' +
    '#jrp-tab:focus-visible{outline:3px solid #ffb000}@media print{#jrp-tab,#jrp-bg{display:none!important}}' +
    '#jrp-bg{position:fixed;inset:0;z-index:9995;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center}' +
    '#jrp{background:#fff;color:#1b1d22;width:100%;max-width:520px;max-height:92vh;overflow:auto;border-radius:18px 18px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom));box-sizing:border-box;font:15px/1.5 system-ui,sans-serif}' +
    '@media(min-width:700px){#jrp-bg{align-items:center}#jrp{border-radius:18px}}' +
    '#jrp h2{font-size:18px;margin:0 0 6px;display:flex;justify-content:space-between;align-items:center}#jrp .x{border:0;background:none;font-size:22px;line-height:1;cursor:pointer;color:#555;padding:4px 8px}' +
    '#jrp .lead{margin:0 0 10px;color:#444}#jrp .blue{background:#EEF3FF;color:#1f4fd8;border-radius:10px;padding:10px 12px;font-size:14px;margin:0 0 12px}' +
    '#jrp label.c{display:flex;gap:8px;align-items:center;padding:7px 2px;cursor:pointer}#jrp textarea{width:100%;box-sizing:border-box;min-height:96px;border:1px solid #cfd5df;border-radius:10px;padding:10px;font:inherit;resize:vertical;margin-top:6px}' +
    '#jrp .shot{display:flex;gap:10px;align-items:center;margin:10px 0;flex-wrap:wrap}#jrp .shot img{max-width:120px;max-height:120px;border-radius:8px;border:1px solid #ddd}#jrp .shot button,#jrp .pick{border:1px solid #cfd5df;background:#fff;border-radius:10px;padding:8px 12px;font:inherit;cursor:pointer}' +
    '#jrp .go{width:100%;border:0;border-radius:12px;background:#2F6BFF;color:#fff;font:700 16px system-ui,sans-serif;padding:14px;margin-top:8px;cursor:pointer}#jrp .go[disabled]{opacity:.55}' +
    '#jrp .msg{margin:10px 0 0;font-size:14px;color:#1f4fd8}#jrp .msg.err{color:#c62828}#jrp .note{font-size:12px;color:#777;margin:8px 0 0}' +
    '#jrp .chips{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}#jrp .chips button{border:1px solid #cfd5df;background:#fff;border-radius:999px;padding:8px 12px;font:inherit;cursor:pointer}#jrp input.nk{width:100%;box-sizing:border-box;border:1px solid #cfd5df;border-radius:10px;padding:10px;font:inherit}';
  function style() { if (document.getElementById('jrp-css')) return; var s = document.createElement('style'); s.id = 'jrp-css'; s.textContent = CSS; document.head.appendChild(s); }
  function close() { var b = document.getElementById('jrp-bg'); if (b) b.remove(); try { if (LAST && LAST.focus) LAST.focus(); } catch (e) {} }
  var LAST = null;
  function sheet(html) {
    style(); close(); LAST = document.activeElement;
    var bg = document.createElement('div'); bg.id = 'jrp-bg';
    bg.innerHTML = '<div id="jrp" role="dialog" aria-modal="true" aria-labelledby="jrp-h">' + html + '</div>';
    bg.addEventListener('click', function (e) { if (e.target === bg || e.target.closest('.x')) close(); });
    bg.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    document.body.appendChild(bg);
    var f = bg.querySelector('input,textarea,button.go'); try { if (f) f.focus({ preventScroll: true }); } catch (e) {}
    return bg.querySelector('#jrp');
  }
  function open(opt) {
    opt = opt || {};
    var nk = getNick(), cat0 = opt.cat && CAT.some(function (c) { return c[0] === opt.cat; }) ? opt.cat : 'wrong';
    var el = sheet('<h2 id="jrp-h">' + esc(nk ? nk + '님, 알려주세요' : '알려주세요') + '<button type="button" class="x" aria-label="닫기">×</button></h2>' +
      '<p class="lead">잘못된 정보나 불편한 점을 알려주시면 확인해서 고객님의 부동산 고민을 해결해 드릴게요.</p>' +
      '<p class="blue">확인이 끝나면 바로잡은 정보와 해결 방법을 비서톡으로 먼저 보내 드려요.</p>' +
      '<div role="radiogroup" aria-label="어떤 내용인가요">' + CAT.map(function (c) { return '<label class="c"><input type="radio" name="jrp-cat" value="' + c[0] + '"' + (c[0] === cat0 ? ' checked' : '') + '> ' + esc(c[1]) + '</label>'; }).join('') + '</div>' +
      '<textarea id="jrp-t" maxlength="1000" aria-label="자세한 내용"></textarea>' +
      '<div class="shot"><label class="pick">📷 화면 캡처 첨부 (선택)<input type="file" accept="image/*" hidden></label><span class="pv"></span></div>' +
      '<button type="button" class="go">의견 보내고 도움받기</button><p class="msg" aria-live="polite"></p>' +
      '<p class="note">이름·연락처는 받지 않아요. 캡처는 보내기 전에 지금 보이는 사진으로 확인해 주세요(개인정보가 보이면 다른 사진으로).</p>');
    var ta = el.querySelector('#jrp-t'), img = '', fin = el.querySelector('input[type=file]'), pv = el.querySelector('.pv'), msg = el.querySelector('.msg'), go = el.querySelector('.go');
    function ph() { var v = (el.querySelector('input[name=jrp-cat]:checked') || {}).value || 'wrong'; CAT.forEach(function (c) { if (c[0] === v) ta.placeholder = c[2]; }); }
    ph(); el.querySelectorAll('input[name=jrp-cat]').forEach(function (r) { r.addEventListener('change', ph); });
    if (opt.text) ta.value = String(opt.text).slice(0, 1000);
    fin.addEventListener('change', function () {
      var f = fin.files && fin.files[0]; msg.className = 'msg'; msg.textContent = f ? '사진을 줄이는 중이에요…' : '';
      shrink(f).then(function (b) {
        img = b; msg.textContent = f && !b ? '이 사진은 첨부할 수 없어요. 다른 사진으로 골라 주세요.' : '';
        pv.innerHTML = b ? '<img alt="첨부할 캡처 미리보기" src="data:image/jpeg;base64,' + b + '"> <button type="button" class="rm">빼기</button>' : '';
        var rm = pv.querySelector('.rm'); if (rm) rm.addEventListener('click', function () { img = ''; pv.innerHTML = ''; fin.value = ''; });
      });
    });
    go.addEventListener('click', function () {
      var cat = (el.querySelector('input[name=jrp-cat]:checked') || {}).value || 'wrong', t = ta.value.trim();
      if (t.replace(/\s/g, '').length < 2 && !img) { msg.className = 'msg err'; msg.textContent = '내용을 조금 더 적어 주세요.'; ta.focus(); return; }
      go.disabled = true; msg.className = 'msg'; msg.textContent = '보내는 중이에요…';
      var body = { action: 'rptAdd', dev: dev(), cat: cat, t: t, ctx: ctx() }, p = pid(); if (p) body.pid = p; if (img) body.img = img;
      post(body).then(function (r) {
        if (r && r.ok && r.id) {
          if (r.rk) keep(r.id, r.rk);
          el.innerHTML = '<h2 id="jrp-h">' + esc(nk ? nk + '님, 고마워요' : '고마워요') + '<button type="button" class="x" aria-label="닫기">×</button></h2>' +
            '<p class="lead">' + (r.dup ? '같은 내용을 이미 받았어요. ' : '잘 받았어요. ') + '확인이 끝나면 비서톡으로 알려 드릴게요.</p><p class="note">접수번호 ' + esc(r.id) + '</p>' +
            '<button type="button" class="go x">확인</button>';
        } else { go.disabled = false; msg.className = 'msg err'; msg.textContent = r && /[가-힣]/.test(r.err || '') ? r.err : '지금은 보내지 못했어요. 잠시 뒤 다시 눌러 주세요.'; }
      });
    });
    return el;
  }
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

  /* ---------- 오른쪽 가장자리 손잡이 ---------- */
  /* 12/19 대표 캡처(412px — 손잡이가 카드 글 '같은 단지·평형 직…'을 가림): 손잡이를 폭 20px 로 줄이고, 스크롤하는 동안엔 6px 가는 띠로 접었다가
     멈추면 글자가 없는 높이를 찾아 다시 펼침(화면 22%~82% 사이, 처음 자리 58%에서 가까운 곳부터). 글자를 피할 자리가 없으면 가는 띠로 둠(눌러도 열림). */
  var TAB_H = 0;
  /** (x, y) 에 보이는 글자(글자 줄·입력칸)가 있나 — 손잡이·제보 창은 빼고 겹친 요소 모두 */
  function textAt(x, y, me) {
    var els = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [];
    for (var i = 0; i < els.length; i++) {
      var e = els[i]; if (e === me || (me && me.contains(e))) continue;
      if (e === document.body || e === document.documentElement) break;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)) return true;
      var ns = e.childNodes;
      for (var j = 0; j < ns.length; j++) {
        var n = ns[j]; if (n.nodeType !== 3 || !/\S/.test(n.nodeValue)) continue;
        var rg = document.createRange(); rg.selectNodeContents(n); var rs = rg.getClientRects();
        for (var k = 0; k < rs.length; k++) { var r = rs[k]; if (x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1) return true; }
      }
    }
    return false;
  }
  /** 순수 계산(시험용): 막힌 줄(6px 간격) 표 → 손잡이 위쪽 위치(px) 또는 -1. 처음 자리(want)에서 가까운 곳부터 */
  function freeTop(blocked, y0, step, h, want) {
    var n = Math.ceil(h / step) + 1, best = -1, bd = 1e9;
    for (var i = 0; i + n <= blocked.length; i++) {
      var ok = true; for (var j = i; j < i + n; j++) if (blocked[j]) { ok = false; break; }
      if (!ok) continue; var t = y0 + i * step, d = Math.abs(t - want); if (d < bd) { bd = d; best = t; }
    }
    return best;
  }
  function place() {
    var b = document.getElementById('jrp-tab'); if (!b || b.hidden || document.getElementById('jrp-bg')) return;
    var vw = document.documentElement.clientWidth || root.innerWidth, vh = root.innerHeight, step = 6;
    if (!TAB_H) { var was = b.className; b.className = ''; TAB_H = b.offsetHeight || 80; b.className = was; }
    var y0 = Math.round(vh * 0.22), y1 = Math.round(vh * 0.82);
    function scan(xs) { var bl = []; for (var y = y0; y <= y1; y += step) { var hit = false; for (var q = 0; q < xs.length && !hit; q++) hit = textAt(xs[q], y, b); bl.push(hit); } return bl; }
    var t = freeTop(scan([vw - 2, vw - 8, vw - 14, vw - 19]), y0, step, TAB_H, Math.round(vh * 0.58));
    if (t >= 0) { b.style.top = t + 'px'; b.style.visibility = ''; b.classList.remove('jrp-min'); return; }
    var t2 = freeTop(scan([vw - 2, vw - 5]), y0, step, 52, Math.round(vh * 0.58));
    b.classList.add('jrp-min');
    if (t2 >= 0) { b.style.top = t2 + 'px'; b.style.visibility = ''; } else b.style.visibility = 'hidden';   // 가장자리까지 글자가 꽉 찬 화면: 잠깐 숨김(스크롤하면 다시 찾음 · 내 비서 ⚙ 에도 '알려주세요')
  }
  function tab() {
    if (document.getElementById('jrp-tab') || root.JDJ_REPORT_NOTAB) return;
    style();
    var b = document.createElement('button'); b.id = 'jrp-tab'; b.type = 'button'; b.textContent = '알려주세요'; b.setAttribute('aria-label', '알려주세요 — 잘못된 정보나 불편한 점 보내기');
    b.addEventListener('click', function () { open(); });
    document.body.appendChild(b);
    var st = 0;
    function later(ms) { clearTimeout(st); st = setTimeout(function () { try { place(); } catch (e) {} }, ms); }
    root.addEventListener('scroll', function () { b.classList.add('jrp-min'); later(220); }, { passive: true });   // 접힌 띠(숨김이었으면 숨김 그대로)
    root.addEventListener('resize', function () { TAB_H = 0; later(220); });
    later(400); setTimeout(function () { later(0); }, 1800);   // 처음 그려진 뒤·늦게 그려지는 카드 뒤 한 번 더
    /* 글자 입력 중(휴대폰 자판)에는 숨김 */
    document.addEventListener('focusin', function (e) { if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !e.target.closest('#jrp')) b.hidden = true; });
    document.addEventListener('focusout', function () { setTimeout(function () { var a = document.activeElement; if (!a || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) b.hidden = false; }, 120); });
  }
  function start() {
    try { tab(); } catch (e) {} try { poll(false); } catch (e) {}
    try { document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') poll(false); }); } catch (e) {}   // 앱을 다시 앞으로 가져올 때도
  }

  var API = { open: open, close: close, nickSheet: nickSheet, nick: { get: getNick, set: setNick, clear: clearNick, check: check, suggest: suggest }, poll: poll, CAT: CAT,
    _t: { freeTop: freeTop, place: place, waiting: waiting, clean: clean, check: check, suggest: suggest, ctx: ctx, replyItem: replyItem, mine: mine, keep: keep, dev: dev, API0: API0, CONSENT_VER: CONSENT_VER } };
  root.JDJ_REPORT = API;
  if (typeof document !== 'undefined' && document.addEventListener) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  }
})(typeof window !== 'undefined' ? window : this);
