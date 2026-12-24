/* 가입 동의 화면(대표 12/15 08:33) — 첫 카카오 로그인 때 한 번, 이미 가입한 회원은 다음 방문 때 한 번(아래에서 올라오는 창).
   - 필수: 회원 서비스 이용(이미 있는 것). 선택 3개: 비서 기록을 내 계정에 저장 · 대화 기록을 내 계정에 저장 · 혜택·이벤트 알림(광고성 정보 수신 — 정보통신망법, 부동산 소식 알림과 분리). 중개사 연결(제3자 제공)은 받는 중개사가 정해질 때 그 자리에서 따로 묻는다(받는 자·항목·기간을 알려야 해서 가입 때 미리 받지 않음) — 선택 항목은 처음에 체크하지 않아요(따로 보여 줌).
   - [전체 동의하고 시작하기] = 한 번에 모두 체크해 시작 · [선택하고 시작하기] = 체크한 것만. 선택 항목을 안 해도 로그인·이용은 그대로예요. 창에서는 [나중에] = 선택 항목 모두 끔.
   - 저장·확인은 assets/acct-sync.js(JDJ_ASYNC.needsConsent·saveConsent). 이 파일은 화면만.
   window.JDJ_ACONSENT = { VER, html, screen, sheetIfNeeded } */
(function (root) {
  'use strict';
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }, R = ''; if (typeof window !== 'undefined') { window.JDJ_BASE = b; if (R && window.fetch && !window.JDJ_R2 && typeof location !== 'undefined' && /^(chrisjangdaejang-ux\.github\.io|(www\.)?zipyebo\.com)$/.test(location.hostname)) (function (F, P, n) { var off = false; try { off = sessionStorage.getItem('jdj_r2_off') === '1'; } catch (e) {} var bad = function () { if (++n >= 2 && !off) { off = true; try { sessionStorage.setItem('jdj_r2_off', '1'); } catch (e) {} } }; window.JDJ_R2 = { base: R, from: P, off: function () { return off; } }; window.fetch = function (u, o) { var a = ''; try { if (!off && (typeof u === 'string' || u instanceof URL)) a = new URL(u, location.href).href; } catch (e) {} if (a.indexOf(P + 'data/') !== 0) return F.apply(window, arguments); var bk = function () { return F.call(window, a, o); }; return F.call(window, R + a.slice(P.length), o).then(function (x) { if (x.ok) return x; if (x.status !== 404) bad(); return bk(); }, function (e) { if (o && o.signal && o.signal.aborted) throw e; bad(); return bk(); }); }; })(window.fetch, new URL(b.DATA, location.href).href, 0); } return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const PRIV = JB.SITE + 'privacy/';
  /** 화면 글(쉬운 말) — 선택 항목은 체크 없이 시작 */
  function html(o) {
    o = o || {}; const later = o.mode === 'sheet';
    return `<div class="jdj-cs" role="group" aria-labelledby="jdjCsT">
<h2 id="jdjCsT">${o.nick ? o.nick + ' 님, ' : ''}시작하기 전에 확인해 주세요</h2>
<div class="jdj-cs-it"><label><input type="checkbox" checked disabled> <b>(필수)</b> 회원 서비스 이용</label> <a href="${PRIV}#member" target="_blank" rel="noopener">보기</a></div>
<div class="jdj-cs-it"><label><input type="checkbox" id="jdjCsAsst"> <b>(선택)</b> 비서 기록·대화 저장 — 기기를 바꿔도 이어져요</label> <a href="${PRIV}#asst" target="_blank" rel="noopener">보기</a></div>
<div class="jdj-cs-it"><label><input type="checkbox" id="jdjCsMk"> <b>(선택)</b> 혜택·이벤트 알림</label> <a href="${PRIV}#ad-consent" target="_blank" rel="noopener">보기</a></div>
<button type="button" class="jdj-cs-all" data-cs="all">전체 동의하고 시작하기</button>
<button type="button" class="jdj-cs-pick" data-cs="pick">선택한 것만 동의하고 시작하기</button>${later ? '\n<button type="button" class="jdj-cs-later" data-cs="later">나중에</button>' : ''}
</div>`;
  }
  const CSS = `.jdj-cs h2{font-size:18px;font-weight:900;margin:0 0 10px;line-height:1.4}.jdj-cs-it{border-top:1px solid #E5E8EB;padding:10px 0}.jdj-cs-it label{font-size:15px;display:flex;align-items:center;gap:8px;min-height:44px}.jdj-cs-it input{width:22px;height:22px}.jdj-cs-it p{margin:0 0 0 30px;font-size:14px;line-height:1.55;color:#4E5968;word-break:keep-all}.jdj-cs-note{font-size:13.5px;color:#4E5968;line-height:1.55;margin:8px 0 12px;word-break:keep-all}.jdj-cs button{display:block;width:100%;min-height:52px;border-radius:12px;font:inherit;font-size:16px;font-weight:800;cursor:pointer;margin-top:8px}.jdj-cs-all{border:0;background:#4338CA;color:#fff}.jdj-cs-pick{border:1px solid #4338CA;background:#fff;color:#4338CA}.jdj-cs-later{border:0;background:transparent;color:#4E5968;font-weight:700}.jdj-cs-sheet{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;background:#fff;border-radius:18px 18px 0 0;box-shadow:0 -6px 24px rgba(0,0,0,.18);padding:16px 16px calc(16px + env(safe-area-inset-bottom));max-height:85vh;overflow:auto;max-width:640px;margin:0 auto}`;
  function style() { if (typeof document === 'undefined' || document.getElementById('jdjCsCss')) return; const s = document.createElement('style'); s.id = 'jdjCsCss'; s.textContent = CSS; document.head.appendChild(s); }
  /** 누른 단추 → 저장할 값 */
  const choice = (which, box) => which === 'all' ? { asst: true, chat: true, mk: true } : which === 'pick' ? { asst: !!(box && box.asst), chat: !!(box && (box.chat != null ? box.chat : box.asst)), mk: !!(box && box.mk) } : { asst: false, chat: false, mk: false };
  /** el 안에 동의 화면을 그리고, 단추를 누르면 저장한 뒤 onDone(결과) — 저장이 안 돼도 onDone 은 부름(로그인은 막지 않음) */
  function mount(el, o, wrapSheet) {
    style(); const Y = root.JDJ_ASYNC; el.innerHTML = html(o);
    let done = false;
    el.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-cs]'); if (!b || done) return; done = true;
      const v = choice(b.getAttribute('data-cs'), { asst: !!el.querySelector('#jdjCsAsst').checked, chat: !!el.querySelector('#jdjCsAsst').checked, mk: !!(el.querySelector('#jdjCsMk') && el.querySelector('#jdjCsMk').checked) });
      Array.prototype.forEach.call(el.querySelectorAll('button'), x => { x.disabled = true; });
      (Y ? Y.saveConsent(null, v) : Promise.resolve({ ok: false })).catch(() => ({ ok: false })).then(r => { try { if (root.JDJ && root.JDJ.track) root.JDJ.track('acct_consent', { a: v.asst ? 1 : 0, c: v.chat ? 1 : 0, w: b.getAttribute('data-cs') }); } catch (er) {} if (wrapSheet) wrapSheet.remove(); if (o && o.onDone) o.onDone(r, v); });
    });
  }
  /** 첫 로그인 화면: 칸(el) 안에 */
  function screen(el, o) { mount(el, Object.assign({ mode: 'screen' }, o)); }
  /** 이미 가입한 회원 — 동의 기록이 없으면 아래에서 올라오는 창을 한 번만(나중에 = 선택 항목 끔으로 기록) */
  function sheetIfNeeded(o) {
    const Y = root.JDJ_ASYNC; if (!Y || typeof document === 'undefined') return Promise.resolve(false);
    return Y.needsConsent().then(need => {
      if (!need || document.getElementById('jdjCsSheet')) return false;
      const w = document.createElement('div'); w.id = 'jdjCsSheet'; w.className = 'jdj-cs-sheet'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'false');
      document.body.appendChild(w); mount(w, Object.assign({ mode: 'sheet' }, o), w); return true;
    }).catch(() => false);
  }
  const API = { VER: 'v1', html, choice, screen, sheetIfNeeded };
  root.JDJ_ACONSENT = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
