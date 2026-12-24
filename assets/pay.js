/* 집예보 유료 상품 결제 — 공용 설정·도우미 (premium/ 아래 모든 페이지와 하트·지킴이·충전·이용권 결제 화면에서 사용)
   ─────────────────────────────────────────────────────────────
   ★ 결제대행사(PG)는 NHN KCP 하나만 써요(대표 결정 2026-12-08 12:40 — 다른 결제대행사는 쓰지 않음). 리포트·광고·제휴·하트·충전 모두 같은 길.
     - PG        : 결제대행사 이름(화면·바닥글 표기와 같게).
     - PG_READY  : 화면 기본값(false). 실제로 결제창을 열 수 있는지는 서버 kcpConfig 가 알려 줘요(사이트 코드·인증서가 서버 스크립트 속성에 들어가고
                   판매(KCP_LIVE_OPEN + PAID_OPEN) 또는 카드사 심사 모드(KCP_REVIEW_OPEN + 이 화면 config PAY_REVIEW)가 켜졌을 때만 ready).
                   준비 전에는 JDJ_PAY.open() 이 늘 '준비 중' 안내로 끝나요(결제창·청구 없음).
     - 카드 결제를 붙인 상품: 프리미엄 리포트(open 의 opt.kind = 'report'). 그 밖의 상품은 kind 가 없어 '준비 중'.
     - TEST_MODE : true 이면 화면 위에 '테스트 결제 · 실제 청구 없음' 배지. 서버가 운영 결제창을 열어 두면(ready·운영 서버) 배지를 떼요.
     실제 판매는 assets/config.js PAID_OPEN 과 서버 tools/agent-backend.gs PAID_OPEN 이 둘 다 켜져야 해요(지금은 둘 다 false).
     KCP 사이트 코드·인증서·개인키 같은 비밀값은 이 파일에 넣지 않아요(서버 스크립트 속성에만).
   NHN KCP 표준결제(공식 개발자센터 문서): PC = kcp_spay_hub.js 의 KCP_Pay_Execute_Web(양식) → m_Completepayment 로 인증 결과(enc_data·enc_info·tran_cd)
     → 서버 kcpApprove(승인 API) → 완료 화면(confirmPayment). 모바일 = 서버 kcpRegister(거래등록) → 결제창(PayUrl)으로 이동 → KCP 가 서버(Ret_URL)로 결과 → 승인 → 완료 화면.
   서버 주소는 assets/agents.js 의 Apps Script 웹 앱 주소(API)를 그대로 써요.
   가격은 화면 표시용이고, 실제 결제 금액은 서버(tools/agent-backend.gs 의 PRICE)가 정하고 대조해요.
   ───────────────────────────────────────────────────────────── */
(function () {
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }, R = ''; if (typeof window !== 'undefined') { window.JDJ_BASE = b; if (R && window.fetch && !window.JDJ_R2 && typeof location !== 'undefined' && /^(chrisjangdaejang-ux\.github\.io|(www\.)?zipyebo\.com)$/.test(location.hostname)) (function (F, P, n) { var off = false; try { off = sessionStorage.getItem('jdj_r2_off') === '1'; } catch (e) {} var bad = function () { if (++n >= 2 && !off) { off = true; try { sessionStorage.setItem('jdj_r2_off', '1'); } catch (e) {} } }; window.JDJ_R2 = { base: R, from: P, off: function () { return off; } }; window.fetch = function (u, o) { var a = ''; try { if (!off && (typeof u === 'string' || u instanceof URL)) a = new URL(u, location.href).href; } catch (e) {} if (a.indexOf(P + 'data/') !== 0) return F.apply(window, arguments); var bk = function () { return F.call(window, a, o); }; return F.call(window, R + a.slice(P.length), o).then(function (x) { if (x.ok) return x; if (x.status !== 404) bad(); return bk(); }, function (e) { if (o && o.signal && o.signal.aborted) throw e; bad(); return bk(); }); }; })(window.fetch, new URL(b.DATA, location.href).href, 0); } return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const TEST_MODE = true;
  const PG = 'NHN KCP', PG_READY = false;   // NHN KCP 결제창 연결 전 — 연결하는 날 open() 안을 채우고 true 로
  /* NHN KCP 운영 사이트 코드(대표 상점관리자 기본정보 2026-12-08 13:38 — 운영·사용 가능). 비밀값이 아니에요(결제창 양식에 들어가는 값).
     서버도 스크립트 속성 KCP_SITE_CD 가 이 값과 같을 때만 결제창을 열어요(다르면 '준비 중'). 인증서·개인키는 여기에 넣지 않아요. */
  const KCP_SITE_CD = 'AM5HY';
  const VIEW_DAYS = 90;   // 프리미엄 리포트 열람 기간(결제일부터) — 서버 tools/agent-backend.gs VIEW_DAYS 와 같게(결제창 제공기간 표시용)

  const ROOT = JB.SITE + 'premium/';
  const P = window.JDJ_PAY = {
    TEST_MODE, PG, PG_READY, ROOT, KCP_SITE_CD,
    /* 결제창 열기 — 모든 상품이 이 한 곳만 불러요(상품별로 다른 결제대행사로 나누지 않음).
       o: 서버가 만든 주문 { orderId, orderName, amount } · opt: { kind('report'), back(완료 주소), fail(실패 주소), email, phone }
       서버가 '준비됨'이라고 하지 않으면 외부 스크립트를 부르지 않고 '준비 중' 오류로 끝나요(돈이 오가지 않음). */
    async open(o, opt) {
      opt = opt || {};
      const c = opt.kind ? await P.gate() : null;
      if (!c || !c.open || (c.kinds || []).indexOf(opt.kind) < 0) {
        const e = new Error('카드 결제(' + PG + ') 연결을 준비하고 있어요. 결제는 진행되지 않았어요.');
        e.code = 'pg_not_ready'; throw e;
      }
      return P.mobile() ? P._mobilePay(o, opt, c) : P._pcPay(o, opt, c);
    },
    /* 서버 설정(한 번만 물음) — { ready, mode: off|review|live, env, siteCd, js, kinds } · 인증서·개인키는 오지 않아요 */
    config() {
      if (!P._kc) P._kc = (P.api() ? P.post('kcpConfig', {}) : Promise.resolve({ ready: false })).catch(() => ({ ready: false }));
      return P._kc;
    },
    /* 결제 단추를 열어도 되는지: 정식 판매(화면·서버 PAID_OPEN + 서버 live) 또는 카드사 심사 모드(화면 PAY_REVIEW + 서버 review) */
    async gate() {
      const c = await P.config(), S = window.JDJ_SITE || {};
      const open = !!(c && c.ready && c.siteCd === KCP_SITE_CD && ((c.mode === 'live' && S.PAID_OPEN) || (c.mode === 'review' && S.PAY_REVIEW)));   // 서버 사이트 코드가 화면 값과 다르면 열지 않음
      return Object.assign({}, c, { open: open, review: open && c.mode === 'review' });
    },
    /* 결제창 '제공기간'(good_expr — NHN KCP 표준결제 주문요청 파라미터 '상품 제공기간'): 리포트 = '1:결제일YYYYMMDD+90일 뒤YYYYMMDD', 단건 = '0'(1회 제공).
       서버(kcpConfig expr·kcpRegister goodExpr)가 준 값을 먼저 쓰고, 예전 서버면 같은 계산(한국 시간, 90일)으로 */
    goodExpr(kind, c, now) {
      const s = c && c.expr && c.expr[kind];
      if (typeof s === 'string' && /^(0|1:\d{16})$/.test(s)) return s;
      if (kind !== 'report') return '0';
      const t = now == null ? Date.now() : +now, f = ms => new Date(ms + 9 * 3600000).toISOString().slice(0, 10).replace(/-/g, '');
      return '1:' + f(t) + f(t + VIEW_DAYS * 86400000);
    },
    mobile() { return typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || ''); },
    ordNo: id => String(id || '').replace(/-/g, ''),   // KCP 주문번호(영문·숫자만)
    _form(action, fields) {
      const f = document.createElement('form'); f.method = 'post'; f.name = 'kcp_order_info'; f.acceptCharset = 'UTF-8'; f.style.display = 'none';
      if (action) f.action = action;
      Object.keys(fields).forEach(k => { const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = fields[k] == null ? '' : String(fields[k]); f.appendChild(i); });
      document.body.appendChild(f); return f;
    },
    _go(back, a) { location.href = back + (back.indexOf('?') >= 0 ? '&' : '?') + 'paymentKey=' + encodeURIComponent(a.tno) + '&orderId=' + encodeURIComponent(a.orderId) + '&amount=' + a.amount; },
    /* PC: 결제창(레이어) → m_Completepayment(이름 바꾸면 안 됨, 결제창 스크립트보다 먼저 선언) → 서버 승인 */
    _pcPay(o, opt, c) {
      return new Promise((resolve, reject) => {
        const f = P._form('', { site_cd: KCP_SITE_CD, ordr_idxx: P.ordNo(o.orderId), good_name: o.orderName, good_mny: o.amount, good_expr: P.goodExpr(opt.kind, c), pay_method: '100000000000', currency: '410',
          shop_user_id: '', buyr_name: opt.name || '', buyr_mail: opt.email || '', buyr_tel2: opt.phone || '', quotaopt: '12',
          res_cd: '', res_msg: '', enc_info: '', enc_data: '', ret_pay_method: '', tran_cd: '', use_pay_method: '' });
        window.m_Completepayment = function (F, closeEvent) {
          const v = n => (F && F[n] && F[n].value != null) ? String(F[n].value) : (F && typeof F[n] === 'string' ? F[n] : '');
          try { if (typeof closeEvent === 'function') closeEvent(); } catch (e) {}
          const rc = v('res_cd');
          if (rc !== '0000') { const e = new Error(rc === '3001' ? '결제를 취소했어요.' : '결제가 완료되지 않았어요' + (v('res_msg') ? ': ' + v('res_msg') : '.')); e.code = rc === '3001' ? 'user_cancel' : 'kcp_' + rc; reject(e); return; }
          P.post('kcpApprove', { kind: opt.kind, orderId: o.orderId, enc_data: v('enc_data'), enc_info: v('enc_info'), tran_cd: v('tran_cd') })
            .then(a => { P._go(opt.back, a); resolve(a); }, reject);
        };
        const run = () => { try { window.KCP_Pay_Execute_Web(f); } catch (e) { const er = new Error('결제창을 열지 못했어요. 잠시 뒤 다시 시도해 주세요.'); er.code = 'kcp_open'; reject(er); } };
        if (window.KCP_Pay_Execute_Web) return run();
        const s = document.createElement('script'); s.src = c.js; s.onload = run;
        s.onerror = () => { const er = new Error('결제창을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'); er.code = 'kcp_js'; reject(er); };
        document.head.appendChild(s);
      });
    },
    /* 모바일: 서버 거래등록 → 결제창(PayUrl)으로 이동. 결과는 KCP 가 서버(Ret_URL)로 보내고, 서버 화면의 단추로 완료 화면에 와요 */
    async _mobilePay(o, opt, c) {
      const r = await P.post('kcpRegister', { kind: opt.kind, orderId: o.orderId });
      const act = r.payUrl.substring(0, r.payUrl.lastIndexOf('/')) + '/jsp/encodingFilter/encodingFilter.jsp';
      P._form(act, { site_cd: KCP_SITE_CD, ordr_idxx: r.ordrNo, good_name: r.name, good_mny: r.amount, good_expr: P.goodExpr(opt.kind, { expr: { [opt.kind]: r.goodExpr } }), pay_method: 'CARD', ActionResult: 'card', currency: '410',
        Ret_URL: r.retUrl, approval_key: r.approvalKey, PayUrl: r.payUrl, traceNo: r.traceNo, encoding_trans: 'UTF-8', shop_user_id: '',
        buyr_name: opt.name || '', buyr_mail: opt.email || '', buyr_tel2: opt.phone || '' }).submit();
      return new Promise(() => {});   // 결제창으로 넘어가요
    },
    DATA: JB.DATA + 'data/',
    PRODUCTS: {
      single: { name: '단지 리포트', amount: 9900, min: 1, max: 1, desc: '관심 단지 1곳' },
      pack: { name: '비교 패키지', amount: 29000, min: 2, max: 3, desc: '후보 단지 2~3곳' },
      /* 1차 유료 상품(대표 2026-12-20 10:12): 검증된 공공 자료만으로 만든 단지 리포트 + PDF 내려받기 — 미래가치 점수 없음(미래가치 상품 single 과 따로). 서버 PRICE.danji 와 같게 */
      danji: { name: '단지 리포트(검증 자료)', amount: 9900, min: 1, max: 1, desc: '관심 단지 1곳 · 평형 1개' },
      /* 1차 유료 상품 둘째(대표 2026-12-20 17:23 '비교 패키지 1차에 팔자', 가격 29,000원 그대로): 검증된 공공 자료로 단지 2~3곳을 나란히 놓은 PDF — 미래가치 점수 없음(미래가치 상품 pack 과 따로). 서버 PRICE.danji_pack 과 같게 */
      danji_pack: { name: '단지 비교 패키지(검증 자료)', amount: 14900, tiers: { 2: 14900, 3: 19900 }, min: 2, max: 3, desc: '후보 단지 2곳 14,900원 · 3곳 19,900원 · 단지마다 평형 1개' },   // 대표 12/20 18:16 '바꿔' — 서버 PRICE.danji_pack.tiers(v189)와 같게
      cy: { name: '청약 당첨 플랜', amount: 9900, min: 1, max: 1, desc: '청약 공고 1곳 · 당첨되면 내 돈 계획표·청약 전략표·입주 때 영향을 준 요인' }   // 키 평형 자리 'cy'+공고번호(assets/cy-price.js)
    },
    /* 미래가치 상품(단지 리포트·비교 패키지)은 2차 출시 — 대표 12/04·12/18 · 12/20 08:02 '지금 숨겨도 될 듯'(카드사 심사용으로 열어 두지 않음).
       assets/config.js FUTURE_ENABLED(또는 이 기기 미리 보기 ?preview=fv · jdj_fv_preview=1)가 아니면 상품 안내·결제 화면이 결제로 이어지지 않고 아래 안내만 보여요.
       서버(tools/agent-backend.gs FUTURE_SALE_OPEN)도 같은 상품의 주문을 거절해요. 이미 산 리포트 다시 보기(premium/view)는 그대로 열려요. */
    FV_PLANS: ['single', 'pack'],
    isFvPlan(p) { return P.FV_PLANS.indexOf(String(p || '')) >= 0; },
    fvOpen() {
      try {
        if (typeof window.JDJ_FV_ON === 'function') return window.JDJ_FV_ON() === true;
        if ((window.JDJ_SITE || {}).FUTURE_ENABLED === true) return true;
        return /[?&]preview=fv(&|$)/.test(location.search || '') || localStorage.getItem('jdj_fv_preview') === '1';
      } catch (e) { return false; }
    },
    /** 지금 팔 수 있는 상품인지(미래가치 상품은 2차 출시 전에는 아님) */
    /* 단지 수에 따라 값이 다른 상품(tiers): 고른 단지 수의 값, 없으면 기본값 — 서버 priceFor 와 같게 */
    amountFor(p, n) { const pr = P.PRODUCTS[p]; if (!pr) return 0; return pr.tiers ? (pr.tiers[n] || pr.amount) : pr.amount; },
    priceLabel(p) { const pr = P.PRODUCTS[p]; if (!pr) return ''; return pr.tiers ? Object.keys(pr.tiers).map(n => n + '곳 ' + P.won(pr.tiers[n])).join(' · ') : P.won(pr.amount); },
    sellable(p) { return !!P.PRODUCTS[p] && (!P.isFvPlan(p) || P.fvOpen()); },
    /** 미래가치 상품 '2차 출시 때 열려요' 안내(결제 단추 없음) */
    fvClosedHtml() {
      return '<div class="msg info" id="fvClosed" role="status" style="margin:16px 0"><b>미래가치 상세 리포트·비교 패키지는 2차 출시 때 열려요.</b><br>'
        + '단지의 앞날을 점수로 보여 드리는 기능이라, 과거 자료로 충분히 맞는지 확인을 마친 뒤 열어 드릴게요. 지금은 결제할 수 없고, 돈이 나가지 않아요.<br>'
        + '시세·실거래·대출·세금 계산과 전세 안전 점검은 지금 모두 무료로 쓸 수 있어요.</div>';
    },
    /* 예전 상품 이름 → 지금 이름(2026-11-27 청약 상품 이름 변경, 키 cy 그대로). 서버 재배포 전 주문·예전 주문도 새 이름으로 보이게 */
    LEGACY: { '청약 분양가 리포트': '청약 당첨 플랜' },
    prodName(s) { s = String(s == null ? '' : s); Object.keys(P.LEGACY).forEach(function (o) { s = s.split(o).join(P.LEGACY[o]); }); return s; },
    api() { return (window.JDJ_AGENTS && window.JDJ_AGENTS.api) || ''; },
    async post(action, body) {
      const api = P.api();
      if (!api) throw new Error('결제 서버가 아직 연결되지 않았어요.');
      let j;
      try {
        const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(Object.assign({ action }, body || {})) });
        j = await r.json();
      } catch (e) {
        const er = new Error('서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.'); er.net = true; throw er;
      }
      if (!j || !j.ok) { const t = (j && j.err) || ''; const er = new Error(/[가-힣]/.test(t) ? t : '잠시 뒤 다시 시도해 주세요. 계속되면 카카오톡 상담으로 알려 주세요.'); er.raw = t; er.code = j && j.code; throw er; }
      return j;
    },
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    won: n => Number(n || 0).toLocaleString('ko-KR') + '원',
    /* 단지 키: 리포트 단지 비교와 같은 형식 (시도id~구코드~동~단지~평형) */
    keyOf: p => [p.sd, p.code, p.dong, p.apt, p.band].map(v => encodeURIComponent(v).replace(/~/g, '%7E').replace(/!/g, '%21')).join('~'),
    keyParse(k) {
      const a = String(k || '').split('~'); if (a.length !== 5) return null;
      try { const [sd, code, dong, apt, band] = a.map(decodeURIComponent);
        if (!/^s\d{2}$/.test(sd) || !/^\d{5}$/.test(code) || !apt || !band) return null;
        return { sd, code, dong, apt, band }; } catch (e) { return null; }
    },
    keysFromUrl(q) { return String(q.get('k') || '').split('!').filter(Boolean).filter(k => P.keyParse(k)).slice(0, 3); },
    /* 이 기기에서 산 주문(주문번호·열람 토큰) — 다른 사람에게 보내지 않는 기기 안 저장 */
    orders() { try { const a = JSON.parse(localStorage.getItem('jdj_orders') || '[]'); return Array.isArray(a) ? a.map(o => (o && o.product ? Object.assign({}, o, { product: P.prodName(o.product) }) : o)) : []; } catch (e) { return []; } },
    saveOrder(o) {
      try { const a = P.orders().filter(x => x.o !== o.o); a.unshift(o); localStorage.setItem('jdj_orders', JSON.stringify(a.slice(0, 10))); } catch (e) {}
    },
    viewUrl: (o, t) => ROOT + 'view/?o=' + encodeURIComponent(o) + '&t=' + encodeURIComponent(t),
    /* 단지 데이터(공개 실거래 자료) */
    _ix: null, _sd: {},
    async index() { if (!P._ix) P._ix = fetch(P.DATA + 'index.json').then(r => { if (!r.ok) throw new Error('index'); return r.json(); }); return P._ix; },
    async sido(id) { if (!P._sd[id]) P._sd[id] = fetch(P.DATA + id + '.json').then(r => { if (!r.ok) throw new Error(id); return r.json(); }).then(j => j.units); return P._sd[id]; },
    stat() { try { if (window.jdjStat) window.jdjStat('feature_use', { feature: 'premium' }); } catch (e) {} }
  };

  /* 테스트 모드 배지 — 서버가 운영 결제창을 열어 두면(ready·운영 서버) 떼요(실제 청구가 되는데 '청구 없음'이라고 쓰지 않게) */
  function badge() {
    if (!TEST_MODE || document.getElementById('payTest')) return;
    const b = document.createElement('div');
    b.id = 'payTest'; b.className = 'paytest'; b.setAttribute('role', 'note');
    b.textContent = '테스트 결제 · 실제 청구 없음';
    const top = document.querySelector('.top');
    if (top && top.parentNode) top.parentNode.insertBefore(b, top.nextSibling); else document.body.prepend(b);
    if (P.api()) P.gate().then(g => { if (g.open && g.env !== 'test') b.remove(); }).catch(() => {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', badge); else badge();
})();
