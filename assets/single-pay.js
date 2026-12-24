/* 집예보 단건 결제(1건씩 카드 결제) — 화면 도우미 window.JDJ_SP
   ─────────────────────────────────────────────────────────────
   대표 2026-12-08 14:09: 충전형(하트 묶음·이사 포인트) 판매를 보류해도 유료 기능은 1건씩 결제할 수 있게.
   - 상품: 전문가 상담 제안 1건(3,900원) · 1:1 상담 요청 수락 1건(3,900원) · 이사 고객 연락처 열람 1건(규모별 기존 값).
     금액은 화면 표시용이고 실제 결제 금액은 늘 서버(tools/agent-backend.gs spPrice)가 정하고 세 번 대조해요(주문·결제창·승인 응답).
   - 흐름: start() → 서버 spOrder(대상·자격 확인, 같은 건 결제 대기 주문은 다시 써서 두 번 결제되지 않음) → NHN KCP 결제창(assets/pay.js, kind 'single')
           → 완료 화면 pay/single/ → confirm()(서버 spConfirm: 승인 기록 대조 → 제안 전달·채팅 시작·연락처 공개)
   - 결제는 화면·서버 PAID_OPEN 과 서버 KCP 정식 판매 설정이 모두 켜져야 열려요. 그 전에는 pay.js 가 '준비 중'으로 끝나요(돈이 오가지 않음).
   - 이용 기간 없음(1회 제공), 자동 결제 없음. 결제 전 안내(담긴 것·받는 방식·환불)는 assets/products.js(cs_offer·cs_accept·move_open) 한 곳. */
(function (root) {
  'use strict';
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }, R = ''; if (typeof window !== 'undefined') { window.JDJ_BASE = b; if (R && window.fetch && !window.JDJ_R2 && typeof location !== 'undefined' && /^(chrisjangdaejang-ux\.github\.io|(www\.)?zipyebo\.com)$/.test(location.hostname)) (function (F, P, n) { var off = false; try { off = sessionStorage.getItem('jdj_r2_off') === '1'; } catch (e) {} var bad = function () { if (++n >= 2 && !off) { off = true; try { sessionStorage.setItem('jdj_r2_off', '1'); } catch (e) {} } }; window.JDJ_R2 = { base: R, from: P, off: function () { return off; } }; window.fetch = function (u, o) { var a = ''; try { if (!off && (typeof u === 'string' || u instanceof URL)) a = new URL(u, location.href).href; } catch (e) {} if (a.indexOf(P + 'data/') !== 0) return F.apply(window, arguments); var bk = function () { return F.call(window, a, o); }; return F.call(window, R + a.slice(P.length), o).then(function (x) { if (x.ok) return x; if (x.status !== 404) bad(); return bk(); }, function (e) { if (o && o.signal && o.signal.aborted) throw e; bad(); return bk(); }); }; })(window.fetch, new URL(b.DATA, location.href).href, 0); } return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  var CS = function () { return root.JDJ_CSCORE || {}; };
  var NAME = { offer: '상담 제안 1건', accept: '1:1 상담 요청 수락 1건', move: '이사 고객 연락처 열람 1건' };
  /* 상품 안내(담긴 것·받는 방식·기간·환불)는 assets/products.js 한 곳(cs_offer·cs_accept·move_open) — 화면마다 문장이 달라지지 않게 */
  var PID = { offer: 'cs_offer', accept: 'cs_accept', move: 'move_open' };
  function won(n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; }
  function price(use) { var s = CS().SINGLE || {}; return use === 'offer' || use === 'accept' ? (s[use] || {}).won || 0 : 0; }
  function sess() { try { var j = JSON.parse(root.localStorage.getItem('jdj_auth') || 'null'); return j && /^[0-9a-f]{64}$/.test(String(j.s || '')) ? j.s : ''; } catch (e) { return ''; } }
  function api() { return (root.JDJ_AGENTS && root.JDJ_AGENTS.api) || ''; }
  function post(body) {
    if (!api()) return Promise.reject(new Error('서버가 아직 연결되지 않았어요.'));
    var b = Object.assign({}, body), s = sess(); if (s && !b.s) b.s = s;
    return fetch(api(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(b) })
      .then(function (r) { return r.json(); }).then(function (j) {
        if (!j || !j.ok) { var t = (j && j.err) || '', e = new Error(/[가-힣]/.test(t) ? t : '잠시 뒤 다시 시도해 주세요. 계속되면 카카오톡 상담으로 알려 주세요.'); e.code = (j && j.code) || ''; e.refunded = !!(j && j.refunded); throw e; }
        return j;
      }, function (e) { if (e && e.code) throw e; throw new Error('인터넷 연결을 확인하고 잠시 뒤 다시 시도해 주세요.'); });
  }
  function loadPay() {
    if (root.JDJ_PAY) return Promise.resolve(root.JDJ_PAY);
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = JB.SITE + 'assets/pay.js?v=16'; s.onload = function () { ok(root.JDJ_PAY); }; s.onerror = function () { no(new Error('결제창을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.')); }; document.head.appendChild(s); });
  }
  /** 결제 시작: use(offer|accept|move) · id(질문 id·방 id·요청 id) · text(제안 첫 메시지) · from(돌아갈 화면 경로) */
  function start(use, id, text, from) {
    var done = JB.SITE + 'pay/single/', P;
    return loadPay().then(function (p) { P = p; return post({ action: 'spOrder', use: use, id: id, text: text, agree: true }); }).then(function (o) {
      var back = location.origin + done + '?u=' + encodeURIComponent(use) + (from ? '&from=' + encodeURIComponent(from) : '');
      if (o.paid) { location.href = back + '&paymentKey=' + encodeURIComponent(o.paymentKey) + '&orderId=' + encodeURIComponent(o.orderId) + '&amount=' + o.amount; return new Promise(function () {}); }   // 이미 승인된 주문(창을 닫았다 다시 누름)
      return P.open(o, { kind: 'single', back: back, fail: back + '&fail=1' });
    });
  }
  function confirm(q) { return post({ action: 'spConfirm', paymentKey: q.paymentKey, orderId: q.orderId, amount: Number(q.amount) }); }
  /** 결제 전 안내 한 칸(결제 금액·받는 방식·이용 기간 없음·환불) — assets/products.js 상품 안내를 그대로 씀 */
  function infoHtml(use) { var P = root.JDJ_PRODUCTS; return P && PID[use] ? P.box(PID[use], { mode: 'info', cls: 'sp-info' }) : ''; }
  var CSS = '.jpt.sp-info{margin:10px 0 0}.jpt.sp-info .jpt-ey{display:none}';
  function style() { if (typeof document === 'undefined' || document.getElementById('spCss')) return; var s = document.createElement('style'); s.id = 'spCss'; s.textContent = CSS; document.head.appendChild(s); }
  root.JDJ_SP = { NAME: NAME, PID: PID, price: price, won: won, post: post, start: start, confirm: confirm, infoHtml: infoHtml, style: style };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.JDJ_SP;
})(typeof window !== 'undefined' ? window : globalThis);
