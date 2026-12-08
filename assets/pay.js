/* 집예보 유료 상품 결제 — 공용 설정·도우미 (premium/ 아래 모든 페이지와 하트·지킴이·충전·이용권 결제 화면에서 사용)
   ─────────────────────────────────────────────────────────────
   ★ 결제대행사(PG)는 NHN KCP 하나만 써요(대표 결정 2026-12-08 12:40 — 다른 결제대행사는 쓰지 않음). 리포트·광고·제휴·하트·충전 모두 같은 길.
     - PG        : 결제대행사 이름(화면·바닥글 표기와 같게).
     - PG_READY  : NHN KCP 결제창 연결이 끝났는지. 연결 전(false)에는 JDJ_PAY.open() 이 늘 '준비 중' 안내로 끝나요(결제창·청구 없음).
     - TEST_MODE : true 이면 화면 위에 '테스트 결제 · 실제 청구 없음' 배지를 보여 줘요. 실제 결제 시작 때 false.
     실제 판매는 assets/config.js PAID_OPEN 과 서버 tools/agent-backend.gs PAID_OPEN 이 둘 다 켜져야 해요(지금은 둘 다 false).
     KCP 사이트 코드·인증서 같은 비밀값은 이 파일에 넣지 않아요(서버 스크립트 속성에만).
   서버 주소는 assets/agents.js 의 Apps Script 웹 앱 주소(API)를 그대로 써요.
   가격은 화면 표시용이고, 실제 결제 금액은 서버(tools/agent-backend.gs 의 PRICE)가 정하고 대조해요.
   ───────────────────────────────────────────────────────────── */
(function () {
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const TEST_MODE = true;
  const PG = 'NHN KCP', PG_READY = false;   // NHN KCP 결제창 연결 전 — 연결하는 날 open() 안을 채우고 true 로

  const ROOT = JB.SITE + 'premium/';
  const P = window.JDJ_PAY = {
    TEST_MODE, PG, PG_READY, ROOT,
    /* 결제창 열기 — 모든 상품이 이 한 곳만 불러요(상품별로 다른 결제대행사로 나누지 않음).
       o: 서버가 만든 주문 { orderId, orderName, amount } · opt: { back(돌아올 주소), fail(실패 주소), email, phone }
       NHN KCP 결제창 연결 전에는 외부 스크립트를 부르지 않고 '준비 중' 오류로 끝나요(돈이 오가지 않음). */
    async open(o, opt) {
      const e = new Error('카드 결제(' + PG + ') 연결을 준비하고 있어요. 결제는 진행되지 않았어요.');
      e.code = 'pg_not_ready'; throw e;
    },
    DATA: JB.DATA + 'data/',
    PRODUCTS: {
      single: { name: '단지 리포트', amount: 9900, min: 1, max: 1, desc: '관심 단지 1곳' },
      pack: { name: '비교 패키지', amount: 29000, min: 2, max: 3, desc: '후보 단지 2~3곳' },
      cy: { name: '청약 당첨 플랜', amount: 9900, min: 1, max: 1, desc: '청약 공고 1곳 · 당첨되면 내 돈 계획표·청약 전략표·입주 때 영향을 준 요인' }   // 키 평형 자리 'cy'+공고번호(assets/cy-price.js)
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

  /* 테스트 모드 배지 */
  function badge() {
    if (!TEST_MODE || document.getElementById('payTest')) return;
    const b = document.createElement('div');
    b.id = 'payTest'; b.className = 'paytest'; b.setAttribute('role', 'note');
    b.textContent = '테스트 결제 · 실제 청구 없음';
    const top = document.querySelector('.top');
    if (top && top.parentNode) top.parentNode.insertBefore(b, top.nextSibling); else document.body.prepend(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', badge); else badge();
})();
