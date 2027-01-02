/* 집예보 공통: 숫자 입력칸 관문 — 맞지 않는 글자를 말없이 지우고 계산하지 않게(engine #109, 2027-01-02).
   예전에는 화면마다 숫자 아닌 글자를 지워서 읽어 −3.9 → 3.9, 60000.5 → 600005, 3억 → 3 으로 계산했음. 이제 모든 숫자 칸(inputmode numeric·decimal, type=number)이 이 파일 한 곳을 지남.
   ① judge: 넣은 글자 하나를 보고 맞는지·왜 안 맞는지(쉬운 말) 정함 — 고쳐 읽지 않음(세 자리마다 찍은 쉼표와 그 칸의 단위만 떼고 읽음 — '30,00,0'·'1 2'·'4.5,2' 는 알림, #1090)
   ② 맞지 않는 동안: 화면 코드가 그 칸을 읽으면 '마지막으로 맞았던 값'만 보임 · 그때 다시 쓰인 결과 자리는 숨김 · 칸 아래에 까닭 · 보내기·저장·계산 단추와 제출은 멈추고 그 칸으로 데려감
   ③ 고치면 곧바로 다시 계산되고 결과가 보임
   칸에 적는 표시(필요할 때만): data-num="kr" 3억 5,000만 같은 글도 그 화면이 읽음 · "signed" 음수가 정상 · "dec" 소수 가능 · "id" 번호(전화·등록번호 — 보지 않음)
   입력한 숫자는 어디로도 보내지 않음. window.JDJ_NUM = { judge, read } / node require — 시험 tools/num-in-test.js, tools/num-in-screen-test.js */
(function (root) {
  'use strict';
  var TOP = 1e15;   // 금액 칸의 가장 큰 값(원) = 1,000조 원 — 만 원으로 바꿨다가 되돌려도 1원까지 그대로인 범위
  var BIG = 9007199254740991;   // 이보다 크면 컴퓨터가 정확히 셀 수 없음
  var MINUS = /^[-\u2010-\u2015\u2212\uFF0D\u25B3\u25B2\u25BD\u25BC(]/, KR = /[억만천백]/;
  var M = {
    neg: '0보다 작은 수는 넣을 수 없어요. 앞의 빼기(−) 표시를 지워 주세요.',
    dot: '이 칸은 소수점 없이 넣어 주세요.', dots: '소수점은 한 번만 찍어 주세요.', comma: '소수점은 쉼표(,)가 아니라 점(.)으로 찍어 주세요.',
    big: '숫자가 너무 커요. 자릿수를 확인해 주세요.', sep: '쉼표 자리를 확인해 주세요. 30,000처럼 세 자리마다 찍거나, 쉼표 없이 숫자만 넣어 주세요.', gap: '숫자 사이가 떨어져 있어요. 붙여서 넣어 주세요.',
    man: '1만 원보다 작은 돈은 빼고 넣어 주세요.', won: '1원보다 작은 돈은 넣을 수 없어요.', amt: '금액을 정확히 읽지 못했어요. 30000(만 원 단위)이나 ‘3억 5,000만’처럼 넣어 주세요.', range: '숫자 하나만 넣어 주세요. ‘30~40’처럼 두 숫자를 함께 넣을 수 없어요.', word: '숫자만 넣어 주세요.'
  };
  /* 돈 글자 → 만 원 단위 수 | null. 화면의 금액 칸은 모두 이 함수 하나로 읽음(JDJ_NUM.money) — 관문과 화면이 서로 다르게 읽는 일이 없게(#1090)
     '3억 5,000만'·'3억5천'·'3억 2천500만'·'3천5백'·'1.23456억'(1원까지 정확) · '300000원'은 30만 원 · 뜻이 둘인 글('5천원'·'3억 5000원')은 null */
  var N = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)', KM = new RegExp('^(?:' + N + '\\s*억\\s*)?(?:' + N + '\\s*천\\s*)?(?:' + N + '\\s*백\\s*)?(?:' + N + '\\s*)?(만)?\\s*(원)?$'), PL = /^(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)$/;
  /* 소수 글자 x 를 10의 p 제곱 배 한 정수(1원보다 잘면 NaN) — 글자로 옮겨 오차가 없음 */
  function shift(x, p) { var a = x.replace(/,/g, '').split('.'), d = (a[1] || '').replace(/0+$/, ''); if (d.length > p) return NaN; var v = +(a[0] + d + '00000000'.slice(0, p - d.length)); return v <= TOP ? v : NaN; }
  function krMan(s) {
    s = String(s).trim(); var m = KM.exec(s), w = 0, k; if (!m || !(m[1] || m[2] || m[3] || m[4]) || m[1] && !m[2] && !m[3] && !m[4] && m[5]) return null;
    var unit = m[1] || m[2] || m[3]; if (m[6] && !m[5] && (m[2] || m[3] || m[1] && m[4])) return null;   // '5천원'·'3억 5000원'은 천 원인지 천만 원인지 알 수 없음
    for (k = 1; k < 5; k++) if (m[k]) w += shift(m[k], k === 1 ? 8 : k === 2 ? 7 : k === 3 ? 6 : m[6] && !m[5] && !unit ? 0 : 4);
    return w <= TOP ? w / 1e4 : null;
  }
  /* 컴퓨터가 그대로 셀 수 있는 수인가(끝자리가 반올림되면 아님) */
  function exact(n) { var t = n.replace(/\.$/, '').replace(/^0+(?=\d)/, ''); if (t.indexOf('.') >= 0) t = t.replace(/\.?0+$/, ''); return t.charAt(0) === '.' ? String(+n) === '0' + t : String(+n) === (t || '0'); }
  /** 금액 칸의 글 → 만 원 단위 수 | null(못 읽음 · 1원보다 잘거나 1,000조 원 넘음). 단위가 없으면 만 원.
      eok: 단위 없이 이 수 이하로 적으면 억으로 봄(예산 '9' = 9억 · 분양가 '4.98' = 4억 9,800만). 단위를 적은 글('900만')은 적은 그대로 — 화면이 따로 다시 짐작하지 않게 여기서만 함 */
  function money(raw, eok) {
    var s = String(raw == null ? '' : raw).trim(), neg = /^[-\u2212]/.test(s), t = s.replace(/^[-+\u2212]\s*/, ''), v, w;
    if (PL.test(t)) { w = shift(t, 4); v = w <= TOP ? w / 1e4 : null; if (v && eok && v <= eok) v = shift(t, 8) / 1e4; } else v = krMan(t);
    return v == null || v !== v ? null : neg ? -v : v;
  }
  /** raw 넣은 글자 · o = { dec 소수 가능, signed 음수 가능, kr 억·만 글 가능, unit 칸 옆 단위 글, min, max } → { ok, empty, v, msg } */
  function judge(raw, o) {
    o = o || {}; var s = String(raw == null ? '' : raw).trim(), unit = String(o.unit || '').replace(/\s/g, ''), bad = function (m) { return { ok: false, empty: false, v: NaN, msg: m }; };
    if (!s) return { ok: true, empty: true, v: NaN, msg: '' };
    var neg = MINUS.test(s); if (neg && !(o.signed && /^[-\u2212]/.test(s))) return bad(M.neg);
    var t = neg ? s.slice(1).trim() : s.replace(/^\+\s*/, '');
    if (o.kr) {   // 금액을 글로도 읽는 칸: 화면이 쓰는 money 가 읽은 수 그대로. 못 읽으면 아래에서 까닭만 고름
      var k0 = money(t); if (k0 != null) return !o.dec && k0 % 1 ? bad(M.man) : { ok: true, empty: false, v: neg ? -k0 : k0, msg: '' };
      if (KR.test(t) || /원$/.test(t)) return bad(M.amt);
    }
    var u = /\s*(%|％|개월|년|세|살|㎡|점|명|층|회|분|km|만\s*원|만|원)$/.exec(t);   // 그 칸의 단위를 함께 적은 것은 떼고 읽음(다른 단위면 아래에서 걸림)
    if (u && /\d/.test(t)) { var w = u[1].replace(/\s/g, '').replace('％', '%').replace('살', '세'), man = unit.indexOf('만') >= 0; if (!KR.test(t.slice(0, u.index)) && (w === '만원' || w === '만' ? man : w === '원' ? unit.indexOf('원') >= 0 && !man : unit.indexOf(w) >= 0)) t = t.slice(0, u.index); }
    if (KR.test(t) || /원$/.test(t)) {
      var k = krMan(t); return bad(unit.indexOf('만') >= 0 && k != null && KR.test(t) ? '만 원 단위 숫자로 넣어 주세요. ‘' + s + '’은 ' + k.toLocaleString('ko-KR') + '이에요.' : M.word);
    }
    if (o.dec && /^\d{1,3},\d{1,2}$/.test(t)) return bad(M.comma);
    var n = t.replace(/[\s,]/g, ''); t = t.trim();
    if (!/^[\d.]+$/.test(n)) return bad(/\d\s*[-~\u2212\u2013]\s*\d/.test(t) ? M.range : M.word);
    if ((n.match(/\./g) || []).length > 1) return bad(M.dots);
    if (n === '.') return bad(M.word);
    if (/\s/.test(t)) return bad(M.gap);
    if (/,/.test(t) && !/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(t)) return bad(M.sep);
    if (!o.dec && /\.\d/.test(n)) return bad(M.dot);   // '60000.0' 도 정수만 읽는 화면에서는 열 배가 됨
    if (o.kr) return bad(/\.\d{5}/.test(n) ? M.won : M.big);
    var v = (neg ? -1 : 1) * parseFloat(n); if (!isFinite(v) || Math.abs(v) > BIG || !exact(n)) return bad(M.big);
    if (o.min != null && v < o.min && !(o.min > 0)) return bad(v < 0 ? M.neg : o.min.toLocaleString('ko-KR') + ' 이상으로 넣어 주세요.');
    return { ok: true, empty: false, v: v, msg: '' };
  }
  var API = { judge: judge, krMan: krMan, money: money, MSG: M, read: function (el) { var r = judge(el && nget(el), opts(el)); return r.ok && !r.empty ? r.v : NaN; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.JDJ_NUM = API;
  if (typeof document === 'undefined' || typeof HTMLInputElement === 'undefined') return;

  var D = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'), ST = new WeakMap(), BAD = [], STALE = [], until = 0, watch = null;
  function nget(el) { return D ? D.get.call(el) : el.value; }
  function label(el) { var l = el.labels && el.labels[0]; return [l ? l.textContent : '', el.getAttribute('aria-label') || '', el.placeholder || ''].join(' '); }
  function isNum(el) {
    if (!el || el.nodeName !== 'INPUT' || el.readOnly || el.disabled) return false; var d = el.getAttribute('data-num') || '', t = el.type;
    if (d === 'id' || t === 'tel' || !(t === 'text' || t === 'number') || !(t === 'number' || /^(numeric|decimal)$/.test(el.getAttribute('inputmode') || ''))) return false;
    /* 번호 칸은 이름표가 이어져 있지 않아도 모양으로 앎: 자동 완성이 전화·인증번호 · 예시가 000-00-00000, 1234-5678-…(‘5-10’ 같은 범위 예시는 숫자 칸) */
    if (/^(tel|one-time-code|postal-code|cc-)/.test(el.getAttribute('autocomplete') || '') || /^\s*(예:?\s*)?(\d{3,}-\d{2,}|\d+-\d+-\d)/.test(el.placeholder || '')) return false;
    return !/번호|지번|전화|인증|사업자/.test(label(el));
  }
  function opts(el) {
    if (!el) return {}; var s = ST.get(el); if (s && s.o) return s.o; var d = (el.getAttribute('data-num') || '').split(' '), has = function (x) { return d.indexOf(x) >= 0; }, mi = el.getAttribute('min');
    var near = [el.nextElementSibling, el.parentElement && el.parentElement.nextElementSibling].map(function (n) { return n && /^(SPAN|EM|I|B|SMALL)$/.test(n.nodeName) ? n.textContent.slice(0, 12) : ''; }).join(' ');
    return { dec: el.type === 'number' || el.getAttribute('inputmode') === 'decimal' || has('dec'), signed: has('signed') || mi != null && +mi < 0 || /±/.test(el.placeholder || ''), kr: has('kr') || /(또는|예:?)\s*[\d.,]+\s*(억|천만)/.test(el.placeholder || ''), unit: near + ' ' + label(el), min: mi != null && mi !== '' && isFinite(+mi) && +mi <= 0 ? +mi : null };
  }
  /* 칸마다 한 번: 읽으면 '맞는 값'만 보이게, 화면 코드가 값을 넣으면 다시 봄 */
  function hook(el) {
    var s = ST.get(el); if (s) return s; var r = judge(nget(el), s = { good: '', bad: false, lock: 0, note: null, o: null }); s.o = opts(el); r = judge(nget(el), s.o); s.good = r.ok ? nget(el) : ''; ST.set(el, s);
    Object.defineProperty(el, 'value', { configurable: true, enumerable: true, get: function () { return s.bad ? s.good : D.get.call(el); },
      set: function (v) { if (s.bad && s.lock) return; D.set.call(el, v); var q = judge(D.get.call(el), s.o); if (q.ok) { s.good = D.get.call(el); if (s.bad) clear(el, s); } } });
    return s;
  }
  function css() {
    if (document.getElementById('jnum-css')) return; var s = document.createElement('style'); s.id = 'jnum-css';
    s.textContent = '.jnum-msg{display:block;flex-basis:100%;margin:6px 0 0;font-size:14px;line-height:1.5;font-weight:700;color:#B42318;text-align:left;white-space:normal;word-break:keep-all}.jnum-stale{display:none!important}.jnum-bad{outline:2px solid #B42318!important;outline-offset:1px}'; (document.head || document.documentElement).appendChild(s);
  }
  /* 알림 글 자리: 입력칸과 단위만 든 상자면 그 상자 바로 아래. 단추나 다른 칸이 함께 든 줄(지울 수 있는 목록 등)이면 그 줄 안 —
     줄 사이에 끼워 넣으면 줄을 세는 화면 코드(세금 공시가격 목록)가 글을 한 줄로 잘못 읽음 */
  function put(el, n, s) {
    var p = el.parentElement, c = getComputedStyle(p), row = /flex/.test(c.display) && !/column/.test(c.flexDirection), solo = row && p.querySelectorAll('input,select,textarea,button').length === 1 && p.parentElement, at = solo ? p : el, q = at.parentElement, d = getComputedStyle(q);
    s.box = solo ? p : el; if (/flex/.test(d.display) && !/column/.test(d.flexDirection)) { s.wrap = [q, q.style.flexWrap]; q.style.flexWrap = 'wrap'; q.appendChild(n); return; }
    if (/grid/.test(d.display)) n.style.gridColumn = '1 / -1'; q.insertBefore(n, at.nextSibling);
  }
  function say(el, s, m) {
    css(); var n = s.note; if (!n || !n.isConnected) { n = s.note = document.createElement('small'); n.className = 'jnum-msg'; n.setAttribute('role', 'alert'); n.id = 'jnum' + Math.random().toString(36).slice(2, 8); put(el, n, s); }
    if (n.textContent !== m) n.textContent = m; if (!s.bad) { s.desc = el.getAttribute('aria-describedby'); el.setAttribute('aria-describedby', n.id); } el.setAttribute('aria-invalid', 'true'); s.box.classList.add('jnum-bad');
  }
  function clear(el, s) {
    s.bad = false; if (s.note) s.note.remove(); s.note = null; if (s.wrap) { s.wrap[0].style.flexWrap = s.wrap[1]; s.wrap = null; } el.removeAttribute('aria-invalid'); if (s.box) s.box.classList.remove('jnum-bad'); if (s.desc) el.setAttribute('aria-describedby', s.desc); else el.removeAttribute('aria-describedby');
    BAD = BAD.filter(function (x) { return x !== el; }); live(); if (!BAD.length) { STALE.forEach(function (n) { n.classList.remove('jnum-stale'); }); STALE = []; if (watch) { watch.disconnect(); watch = null; } }
  }
  function live() { BAD = BAD.filter(function (x) { return x.isConnected; }); return BAD; }
  /* 맞지 않는 칸이 있는 동안 화면이 다시 쓴 자리 = 그 칸을 쓰는 결과 → 숨김(입력칸이 든 자리는 숨기지 않고 그 안에서 새로 쓰인 것만) */
  function hide(n) {
    if (!n || n.nodeType !== 1 || !n.isConnected || n === document.body || /^(HTML|HEAD|MAIN|STYLE|SCRIPT|OPTION|SELECT|DATALIST|INPUT|TEXTAREA)$/.test(n.nodeName) || n.closest('.jnum-msg,.jnum-stale,nav,header')) return false;
    if (n.querySelector('input:not([type=hidden]),select,textarea')) return false; n.classList.add('jnum-stale'); STALE.push(n); return true;
  }
  function look() {
    if (watch || !root.MutationObserver) return; watch = new MutationObserver(function (ms) {
      if (Date.now() > until || !live().length) return;
      ms.forEach(function (m) { var t = m.type === 'characterData' ? m.target.parentNode : m.target; if (!hide(t)) Array.prototype.forEach.call(m.addedNodes || [], function (n) { if (!hide(n) && n.nodeType === 1 && n.querySelectorAll) Array.prototype.forEach.call(n.children, hide); }); });
    }); watch.observe(document.body, { childList: true, characterData: true, subtree: true });
  }
  function toast(m) { css(); var n = document.createElement('div'); n.className = 'jnum-msg'; n.setAttribute('role', 'alert'); n.style.cssText = 'position:fixed;left:16px;right:16px;bottom:88px;z-index:99999;background:#fff;border:2px solid #B42318;border-radius:14px;padding:12px 14px;max-width:520px;margin:0 auto'; n.textContent = m; document.body.appendChild(n); setTimeout(function () { n.remove(); }, 6000); }
  /* 30,000 에서 한 글자를 더하거나 지우면 잠깐 30,00 · 30,0000 이 됨 — 쉼표만 다시 맞춤(숫자와 커서는 그대로). 붙여 넣은 글·직접 찍은 쉼표는 건드리지 않음 */
  function regroup(el, e) {
    var s = ST.get(el), a = s && s.last, v = nget(el), c = function (x) { return x.split(',').length; }; if (!a || !e || e.type !== 'input' || !/^(insertText|insertCompositionText|delete(Content|Word|SoftLine|HardLine)\w*|deleteByCut)$/.test(e.inputType || '') || !/^\d{1,3}(,\d{3})+$/.test(a) || !/^[\d,]+$/.test(v) || c(v) > c(a) || /,/.test(e.data || '')) return;
    var d = v.replace(/,/g, ''), w = d.replace(/\B(?=(\d{3})+$)/g, ','); if (w === v) return; var p = el.selectionStart, k = v.slice(0, p == null ? v.length : p).replace(/,/g, '').length, q = 0;
    D.set.call(el, w); while (k > 0 && q < w.length) { if (w[q] !== ',') k--; q++; } try { el.setSelectionRange(q, q); } catch (x) {}
  }
  function check(el, e) {
    if (!isNum(el)) return null; regroup(el, e); var s = hook(el), raw = s.last = nget(el), r = el.type === 'number' && !raw && el.validity && el.validity.badInput ? { ok: false, msg: M.word } : judge(raw, s.o);
    if (r.ok) { s.good = raw; if (s.bad) clear(el, s); return s; }
    say(el, s, r.msg); if (!s.bad) { s.bad = true; BAD.push(el); } s.raw = raw; s.why = r.msg; look(); until = Date.now() + 1500; return s;
  }
  function onEdit(e) {
    var el = e.target, s = check(el, e); if (live().length) until = Date.now() + 1500; if (!s || !s.bad) return;
    if (e.type !== 'input') { e.stopImmediatePropagation(); return; }   // 칸을 떠날 때 화면이 값을 다듬어 덮어쓰지 않게
    s.lock = 1; var raw = s.raw, why = s.why; setTimeout(function () { s.lock = 0; if (!el.isConnected) toast('‘' + raw + '’은 넣을 수 없어 앞의 숫자로 되돌렸어요. ' + why); }, 0);
  }
  ['input', 'change', 'blur', 'focusout', 'keyup'].forEach(function (t) { root.addEventListener(t, onEdit, true); });
  root.addEventListener('focusin', function (e) { if (isNum(e.target)) hook(e.target).last = nget(e.target); }, true);
  function stop(e) { e.preventDefault(); e.stopImmediatePropagation(); var b = live()[0]; if (b) { b.focus(); if (b.scrollIntoView) b.scrollIntoView({ block: 'center' }); } }
  function shown(el) { return !!(el.offsetWidth || el.offsetHeight); }
  /* 보내기·저장·계산·다음 단추: 같은 칸 묶음에 맞지 않는 칸이 있으면 멈춤. 고르기 단추(알약·탭)와 닫기·이전은 그대로 */
  function mine(b) { return live().some(function (x) { if (!shown(x)) return false; var f = x.closest('form,[role=dialog],section,.card,.q,.sec,main') || document.body; return f.contains(b) || !!(x.form && x.form === b.form); }); }
  root.addEventListener('click', function (e) {
    if (!live().length) return; until = Date.now() + 1500; var b = e.target && e.target.closest ? e.target.closest('button,input[type=submit],input[type=button],[role=button]') : null; if (!b || !mine(b)) return;
    var t = (b.textContent || b.value || '') + ' ' + (b.getAttribute('aria-label') || ''); if (b.hasAttribute('aria-pressed') || b.hasAttribute('aria-selected') || b.hasAttribute('aria-expanded') || /이전|닫기|취소|처음|지우기|초기화|되돌|삭제|빼기/.test(t)) return;
    if (b.type === 'submit' && (b.form || b.nodeName === 'INPUT') || /계산|저장|보내|신청|등록|추가|적용|다음|확인|비교|찾기|만들|보기|받기|넣기|고르기|점검|분석|결제/.test(t)) stop(e);
  }, true);
  root.addEventListener('submit', function (e) { if (live().some(function (x) { return x.form === e.target && shown(x); })) stop(e); }, true);
  root.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && live().indexOf(e.target) >= 0) stop(e); }, true);
  /* 처음부터 들어 있던 값(주소·저장된 값)도 봄 */
  function first() { Array.prototype.forEach.call(document.querySelectorAll('input'), function (el) { if (!isNum(el) || !nget(el)) return; var s = check(el); if (s && s.bad) { s.lock = 1; until = Date.now() + 1500; el.dispatchEvent(new Event('input', { bubbles: true })); } }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', first); else first();
})(typeof window !== 'undefined' ? window : globalThis);
