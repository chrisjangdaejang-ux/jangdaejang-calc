/* 자료 칸의 네 상태를 한 모양·한 말로 — 불러오는 중(load) · 못 불러옴(fail) · 계산 못 함(calc) · 정말 없음(none).
   왜(2027-01-02 ChatGPT #1078, 총괄): 지역 자료가 늦거나 계산이 멈췄는데도 '새 소식이 없어요'로 보였음. '없음'은 필요한 자료를 모두 받아 확인했을 때만 씀.
   쓰는 법: el.innerHTML = JDJ_STATE.html('fail', {t:'제목', p:'설명', retry:'id'}) → 단추에 JDJ_STATE.onRetry(el, 함수). 모양은 assets/aplus.css .jst
   여러 자료를 함께 볼 때: JDJ_STATE.judge([{st:'ok'|'wait'|'err'|'late'|'bad'}], 결과 수) → 'load'|'fail'|'calc'|'none'|'' ('' = 보여 줄 것이 있음) */
(function (root) {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var TXT = {
    load: ['불러오는 중이에요…', ''],
    fail: ['자료를 불러오지 못했어요', '없다는 뜻이 아니에요. 잠시 뒤 다시 눌러 주세요.'],
    calc: ['계산을 마치지 못했어요', '없다는 뜻이 아니에요. 다시 눌러 주세요.'],
    none: ['해당하는 자료가 없어요', '']
  };
  function html(kind, o) {
    o = o || {}; var d = TXT[kind] || TXT.fail, k = TXT[kind] ? kind : 'fail', again = (k === 'fail' || k === 'calc') && o.retry !== false;
    var p = o.p == null ? d[1] : o.p;
    return '<div class="jst jst-' + k + '" data-state="' + k + '" role="status"><b>' + esc(o.t || d[0]) + '</b>' + (p ? '<p>' + esc(p) + '</p>' : '') + (o.btn || '') + (again ? '<button type="button" class="jst-re">다시 불러오기</button>' : '') + '</div>';
  }
  /** 자료마다의 상태와 결과 수로 판단 — 결과가 있으면 '', 하나라도 못 받았으면 절대 none 이 아님 */
  function judge(list, n) {
    if (n > 0) return '';
    var has = function (s) { return list.some(function (x) { return x && x.st === s; }); };
    if (has('wait')) return 'load'; if (has('err') || has('late')) return 'fail'; if (has('bad')) return 'calc';
    return list.length && list.every(function (x) { return x && x.st === 'ok'; }) ? 'none' : 'fail';   // 무엇을 받았는지 모르면 없음이라고 하지 않음
  }
  /** 다시 불러오기: 누르는 동안 잠그고, 끝나면 그 칸으로 초점을 돌려줌. fn 은 Promise 를 돌려주면 좋음 */
  function onRetry(el, fn) {
    var b = el && el.querySelector('.jst-re'); if (!b) return;
    b.addEventListener('click', function () {
      b.disabled = true; b.textContent = '불러오는 중…';
      Promise.resolve().then(fn).catch(function () {}).then(function () {
        var n = el.querySelector('.jst-re'); if (n === b) { b.disabled = false; b.textContent = '다시 불러오기'; }
        n = n || el; if (n === el && !el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1'); try { n.focus({ preventScroll: true }); } catch (e) {}
      });
    });
  }
  /** 받은 지도 자료가 제 모양인지 — 필수 목록이 없는 {} 같은 응답을 '거래 0건'으로 읽지 않게(빈 목록 [] 은 정상 0건).
      필수 목록은 2027-01-02 공개 자료의 모든 구 파일 1,769개(a 255·o 235·v 256·d 256·r 255·bmap 256·comm 256)에 예외 없이 있는 것만 */
  var NEED = { a: ['d'], r: ['d'], o: ['b'], v: ['dn'], d: ['dn'], bmap: ['d', 'u', 'z', 'c', 'b'], comm: ['units'] };
  function whole(kind, j) { return !!(j && typeof j === 'object' && NEED[kind] && NEED[kind].every(function (k) { return Array.isArray(j[k]); }) && (kind !== 'bmap' || (j.l && typeof j.l === 'object'))); }
  var API = { html: html, judge: judge, whole: whole, onRetry: onRetry, KINDS: Object.keys(TXT) };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.JDJ_STATE = API;
})(typeof window !== 'undefined' ? window : globalThis);
