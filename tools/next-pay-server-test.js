/* 추가 상품 결제(광고·중개사 제휴·모닝 브리핑) 서버 연동·환불 시험 — 실행: node tools/next-pay-server-test.js
   (대표 2026-12-09 14:59 지시 3·4·5번, engine #258 — 브랜치 next/products 전용, 서버 표기 next-20261209)
   실제 KCP·구글 서버에는 접속하지 않아요(가짜 시트·가짜 KCP 응답·시험용 열쇠).
   ① 서버 가격표 = 화면 가격표(assets/ad-prices.js PRICE-CORE 글자 그대로) · 서버 견적 = 견적 모듈(tools/kcp-next-quote.js) 전 조합 일치
   ② 기본 꺼짐(NEXT_PRODUCTS_OPEN=false)·카드사 심사 모드에서는 리포트만 · 정식 판매에서도 스위치 꺼지면 안 열림
   ③ 운영자 결제 요청: 운영자만·500만 원 이상 '심사 보류'(요청 안 만듦, 인하·분할 없음)·판매 전 상품·확인 항목 누락 거절
   ④ 결제 흐름(요청 → 주문 → KCP 승인(서버 금액) → 완료 확인) · 중복 결제 방지 · 금액 위조·승인 금액 불일치·종류 바꿔치기·만료·열쇠 틀림 거절
   ⑤ 모닝 브리핑 이용권 KCP 연결(기존 구독 주문) · 금액 위조 거절
   ⑥ 환불: 제휴·광고 공통 = 실제 결제금액(VAT 포함·할인 반영) × 남은 일수 ÷ 계약 일수(1원 미만 올림, refundOf)·시작 전 전액·위약금 없음, 광고 검수 미통과 전액·위반 0 · 운영자 확인 금액 대조 · 전액 = KCP 취소 API 또는 상점관리자(B안) · 부분 = 상점관리자(B안) */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const check = (m, c, x) => { if (c) pass++; else { fail++; console.log('  실패:', m, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } };

const GS = read('tools/agent-backend.gs'), AD = read('assets/ad-prices.js');
const ad = require('../assets/ad-prices.js'), { quote } = require('./kcp-next-quote.js');
const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const SITE_CD = (/const KCP_SITE_CD_EXPECT = '([A-Za-z0-9]+)';/.exec(GS) || [])[1];
const CERT = '-----BEGIN CERTIFICATE-----\nZmFrZQ==\n-----END CERTIFICATE-----';

function boot(opt) {
  opt = opt || {};
  let tno = 26121000000001;
  const st = { calls: [], cancel: 'ok', amount: null };
  const E = require('./gs-harness')({
    now: '2026-12-10T10:00:00+09:00', cache: true,
    patch: gs => {
      let g = gs;
      if (opt.paid !== false) g = g.replace('const PAID_OPEN = false;', 'const PAID_OPEN = true;');
      if (opt.np !== false) g = g.replace('const NEXT_PRODUCTS_OPEN = false;', 'const NEXT_PRODUCTS_OPEN = true;');
      return g;
    },
    fetch: (url, o) => {
      const send = (code, j) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(j) });
      const body = o.payload ? JSON.parse(o.payload) : {};
      st.calls.push({ url, body });
      if (url === 'https://pg.test/v1/payments/confirm') { const r = E.ctx.kcpConfirmOf(body); return send(r.code, r.j); }
      if (/\/gw\/enc\/v1\/payment$/.test(url)) return send(200, { res_cd: '0000', res_msg: '정상처리', tno: String(tno++), amount: String(st.amount != null ? st.amount : body.ordr_mony), card_name: '시험카드' });
      if (/\/std\/tradeReg\/register$/.test(url)) return send(200, { Code: '0000', approvalKey: 'AK', PayUrl: 'https://testsmpay.kcp.co.kr/pay/mobileGW.kcp', traceNo: 'T1' });
      if (/\/gw\/mod\/v1\/cancel$/.test(url)) return st.cancel === 'ok' ? send(200, { res_cd: '0000', res_msg: '정상처리', tno: body.tno }) : send(200, { res_cd: '9999', res_msg: '취소 실패' });
      if (/kcp\.co\.kr/.test(url)) throw new Error('모르는 KCP 주소 ' + url);
      return null;
    }
  });
  E.ctx.HtmlService.createHtmlOutput = h => ({ s: h, setTitle() { return this; } });
  E.ctx.Utilities.computeRsaSha256Signature = (s, key) => Array.from(crypto.sign('sha256', Buffer.from(s, 'utf8'), key)).map(b => b > 127 ? b - 256 : b);
  Object.assign(E.props, { KCP_SITE_CD: SITE_CD, KCP_CERT_INFO: CERT, BRIEF_ADMIN_IDS: '["kADM"]' }, opt.review ? { KCP_REVIEW_OPEN: 'true' } : { KCP_LIVE_OPEN: 'true' },
    opt.noKey ? {} : { KCP_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }) }, opt.props || {});
  vm.runInContext('globalThis.__N = { NPC, NP_ST, SH_NP, OH, OC, SH_O, ST, BRIEF_PRICE, KC, SH_KCP, NP_AMOUNT_LIMIT, npQuoteOf, npOn, npFind, kcpPublicConfig, orderSheet, NP_AD, PAID_ACTIONS, KCP_REVIEW_ACTIONS };', E.ctx);
  E.N = E.ctx.__N; E.st = st;
  E.adm = E.member('ADM'); E.usr = E.member('USR');
  return E;
}
const enc = { enc_data: 'ENCDATA', enc_info: 'ENCINFO', tran_cd: '00100000' };
const tokOf = link => (/[?&]t=([0-9a-f]+)/.exec(link || '') || [])[1];
function offer(E, o) { return E.post(Object.assign({ action: 'npOffer', s: E.adm, buyer: '예시분양대행', contact: 'ad@example.com' }, o)); }
function payFlow(E, of, opt) {
  opt = opt || {};
  const r = of.orderId, t = tokOf(of.link);
  const o = E.post({ action: 'npOrder', r, t, agree: true });
  if (!o.ok) return { o };
  const a = E.post({ action: 'kcpApprove', kind: opt.kind || 'ad', orderId: o.orderId, ...enc });
  if (!a.ok) return { o, a };
  const c = E.post({ action: 'npConfirm', r, t, paymentKey: a.tno, orderId: o.orderId, amount: opt.amount != null ? opt.amount : o.amount });
  return { o, a, c };
}
const npRow = (E, id) => { const x = E.N.npFind(id); return x ? Object.fromEntries(Object.keys(E.N.NPC).map(h => [h, x.r[E.N.NPC[h]]])) : null; };

/* ---------- ① 가격표·견적 일치 ---------- */
(function prices() {
  const core = s => { const a = s.indexOf('/* PRICE-CORE:START'), b = s.indexOf('/* PRICE-CORE:END */'); return a >= 0 && b > a ? s.slice(a, b) : null; };
  check('서버 NP_AD 가격표 = 화면 assets/ad-prices.js PRICE-CORE(글자 그대로)', core(AD) && core(GS) === core(AD));
  check('서버 PRICE-CORE 는 한 곳(NP_AD 안)만', GS.split('/* PRICE-CORE:START').length === 2);
  check('기본 꺼짐: NEXT_PRODUCTS_OPEN = false', /const NEXT_PRODUCTS_OPEN = false;/.test(GS));
  check('500만 원 기준 = 견적 모듈 LIMIT', /const NP_AMOUNT_LIMIT = 5000000;/.test(GS) && require('./kcp-next-quote.js').LIMIT === 5000000);
  check('서버 표기 next-20261209(정식 번호는 main 머지 때)', /next-20261209/.test(GS));
  const E = boot();
  const DAYS = [0, 7, 14, 28, 29, 30, 56, 60, 84, 85, 90, 91], DISC = [undefined, [], ['period'], ['launch'], ['found'], ['first'], ['period', 'launch'], ['']];
  let n = 0, same = 0;
  for (const id of Object.keys(ad.PRICES).concat(['brief', 'brief_plus', 'brief_pro', 'brief_pro_plus', 'heart', 'single', '__proto__'])) {
    const p = ad.PRICES[id] || {};
    const tiers = p.plans ? p.plans.map(x => x.id).concat(['gold']) : p.tiers ? p.tiers.map((_, i) => i).concat([-1, 1.5, '0', undefined]) : [undefined, 0];
    for (const days of DAYS) for (const tier of tiers) for (const ds of DISC) {
      n++;
      const q = { id, days, ...(tier === undefined ? {} : { tier }), ...(ds === undefined ? {} : { discounts: ds }) };
      const a = quote(q), b = E.N.npQuoteOf(JSON.parse(JSON.stringify(q)));
      const ok = a === null ? b === null : (b && a.gross === b.gross && a.net === b.net && a.amountHold === b.amountHold && JSON.stringify(a.conditions) === JSON.stringify(b.conditions));
      if (ok) same++; else if (n - same < 10) check(`서버 견적 ≠ 견적 모듈 ${JSON.stringify(q)}`, false, { a, b });
    }
  }
  check(`서버 견적 = 견적 모듈 전 조합 ${n}건`, same === n, { same, n });
  const q = E.post({ action: 'npQuote', id: 'native', days: 30, tier: 0 });
  check('npQuote: 결과 하단 카드 전국 30일 550,000원(VAT 50,000)·결제 허용 표시 없음', q.ok && q.quote.gross === 550000 && q.quote.vat === 50000 && q.paymentAllowed === false && q.quote.kind === 'ad', q);
  const h = E.post({ action: 'npQuote', id: 'pkg_found', days: 90, tier: 0 });
  check('npQuote: 창립 패키지 90일 11,880,000원 심사 보류·결제 불가(금액 그대로)', h.ok && h.quote.gross === 11880000 && h.quote.amountHold === true && h.payable === false, h);
  check('npQuote: 잘못된 조합 거절', E.post({ action: 'npQuote', id: 'native', days: 28, tier: 0 }).ok === false);
})();

/* ---------- ② 잠금 ---------- */
(function locks() {
  const off = boot({ np: false });
  const adm = offer(off, { id: 'native', days: 30, tier: 0, checks: { contract: true } });
  check('스위치 꺼짐: 운영자 결제 요청도 안 만듦', !adm.ok && adm.code === 'closed', adm);
  check('스위치 꺼짐: 정식 판매(live)여도 화면 설정에 ad·partner·brief 없음', JSON.stringify(off.N.kcpPublicConfig().kinds) === JSON.stringify(['report', 'single']), off.N.kcpPublicConfig());
  check('스위치 꺼짐: kcpRegister kind ad → 준비 중', off.post({ action: 'kcpRegister', kind: 'ad', orderId: 'JDJ261210-ABCDEF1234' }).code === 'pg_not_ready');
  const rv = boot({ review: true, paid: false });
  check('카드사 심사 모드: 화면 설정은 리포트만', JSON.stringify(rv.N.kcpPublicConfig().kinds) === JSON.stringify(['report']), rv.N.kcpPublicConfig());
  check('카드사 심사 모드: npOn 꺼짐', rv.N.npOn() === false);
  const ro = rv.post({ action: 'npOrder', r: 'JDJ261210-ABCDEF1234', t: 'x'.repeat(64), agree: true });
  check('카드사 심사 모드: npOrder 잠금(PAID_OPEN=false)', !ro.ok && ro.code === 'paid_closed', ro);
  for (const k of ['ad', 'partner', 'brief']) check('카드사 심사 모드: kcpRegister ' + k + ' → 준비 중', rv.post({ action: 'kcpRegister', kind: k, orderId: 'JDJ261210-ABCDEF1234' }).code === 'pg_not_ready');
  check('npOrder·npConfirm 은 결제 잠금(PAID_ACTIONS), 심사 우회 목록 밖', rv.N.PAID_ACTIONS.npOrder && rv.N.PAID_ACTIONS.npConfirm && !rv.N.KCP_REVIEW_ACTIONS.npOrder && !rv.N.KCP_REVIEW_ACTIONS.npConfirm);
  const np = boot({ paid: false });
  check('PAID_OPEN=false 면 스위치 켜도 npOn 꺼짐', np.N.npOn() === false);
  const on = boot();
  check('스위치·PAID_OPEN·정식 판매 셋 다면 npOn', on.N.npOn() === true && on.N.kcpPublicConfig().kinds.join() === 'report,single,ad,partner,brief');
})();

/* ---------- ③ 운영자 결제 요청 ---------- */
(function offers() {
  const E = boot();
  check('운영자 아니면 거절', E.post({ action: 'npOffer', s: E.usr, id: 'native', days: 30, tier: 0, buyer: 'x', checks: { contract: true } }).code === 'admin');
  const before = (E.sheets[E.N.SH_NP] || { rows: [] }).rows.length;
  const h = offer(E, { id: 'pkg_found', days: 60, tier: 0, checks: { contract: true } });
  check('500만 원 이상(창립 패키지 60일 8,360,000원) → 심사 보류, 요청 안 만듦', !h.ok && h.code === 'amount_hold' && /8,360,000원/.test(h.err) && /가격 인하·나눠 결제 없음/.test(h.err), h);
  check('심사 보류는 시트에 행을 남기지 않음', (E.sheets[E.N.SH_NP] || { rows: [] }).rows.length === before);
  const h2 = offer(E, { id: 'pkg_found', days: 30, tier: 0, checks: { contract: true } });
  check('창립 패키지 30일 4,400,000원(500만 미만) → 요청 가능, 금액 그대로', h2.ok && h2.amount === 4400000 && h2.net === 4000000, h2);
  check('판매 전 상품(시·군·구 우선 노출) 거절', offer(E, { id: 'agent_top', days: 30, tier: 0, checks: { contract: true } }).code === 'not_on_sale');
  const m = offer(E, { id: 'native', days: 30, tier: 0 });
  check('자리·계약 확인 없으면 거절', !m.ok && m.code === 'checks' && /자리\(재고\)·계약 확인/.test(m.err), m);
  const m2 = offer(E, { id: 'agent', days: 90, tier: 'basic', discounts: ['found'], checks: { broker: true } });
  check('창립 제휴는 창립 자격 확인도 필요', !m2.ok && /창립 자격 확인/.test(m2.err), m2);
  check('브리핑은 결제 요청 대상 아님', offer(E, { id: 'brief', days: 30, checks: {} }).code === 'field');
  check('없는 조합 거절', offer(E, { id: 'native', days: 28, tier: 0, checks: { contract: true } }).code === 'field');
  check('지난 시작일 거절', offer(E, { id: 'native', days: 30, tier: 0, checks: { contract: true }, start: '2026-12-01' }).code === 'field');
  check('받는 분 없으면 거절', E.post({ action: 'npOffer', s: E.adm, id: 'native', days: 30, tier: 0, checks: { contract: true } }).code === 'field');
  const ok = offer(E, { id: 'home_top', days: 84, checks: { contract: true }, start: '2026-12-15' });
  check('홈 상단 배너 12주 4,455,000원 요청 · 링크 pay/next/ + 열쇠', ok.ok && ok.amount === 4455000 && /pay\/next\/\?r=JDJ\d{6}-[0-9A-F]{10}&t=[0-9a-f]{64}$/.test(ok.link), ok);
  const row = npRow(E, ok.orderId);
  check('시트: 결제요청·열쇠는 해시만·시작 12/15 끝 3/8(84일)', row && row.상태 === '결제요청' && row.열쇠 !== tokOf(ok.link) && /^h/.test(row.열쇠) && row.시작일 === '2026-12-15' && row.종료일 === '2027-03-08', row);
})();

/* ---------- ④ 결제 흐름 ---------- */
(function flow() {
  const E = boot();
  const of = offer(E, { id: 'native', days: 30, tier: 0, checks: { contract: true } });
  const v = E.post({ action: 'npView', r: of.orderId, t: tokOf(of.link) });
  check('npView: 받는 분이 금액·상품 확인', v.ok && v.amount === 550000 && v.net === 500000 && v.label === '결과 하단 카드 · 전국' && v.status === '결제요청' && v.open === true, v);
  check('npView: 열쇠 틀리면 거절', E.post({ action: 'npView', r: of.orderId, t: 'f'.repeat(64) }).code === 'auth');
  check('npOrder: 동의 없으면 거절', E.post({ action: 'npOrder', r: of.orderId, t: tokOf(of.link) }).code === 'field');
  const calls0 = E.st.calls.length;
  const f = payFlow(E, of);
  check('주문 → 승인 → 완료: 결제완료·550,000원', f.c && f.c.ok && f.c.paid && f.c.amount === 550000, f);
  const pay = E.st.calls.slice(calls0).find(c => /\/gw\/enc\/v1\/payment$/.test(c.url));
  check('KCP 승인 요청 금액 = 서버 금액 550000', pay && pay.body.ordr_mony === '550000', pay && pay.body);
  const row = npRow(E, of.orderId);
  check('시트: 결제완료·거래번호·시작 오늘·끝 30일째', row.상태 === '결제완료' && row.KCP거래번호 === f.a.tno && row.시작일 === '2026-12-10' && row.종료일 === '2027-01-08', row);
  check('운영자 메일: 결제 완료·소재 검수 안내', E.mails.some(m => /결제 완료/.test(m.subject) && /소재 검수/.test(m.body)));
  const again = E.post({ action: 'npConfirm', r: of.orderId, t: tokOf(of.link), paymentKey: f.a.tno, orderId: of.orderId, amount: 550000 });
  check('완료 화면 새로 고침: 같은 결과(again)', again.ok && again.again === true);
  check('다른 거래번호로 확인 거절', E.post({ action: 'npConfirm', r: of.orderId, t: tokOf(of.link), paymentKey: '999999999', orderId: of.orderId, amount: 550000 }).code === 'dup');
  check('결제한 요청 다시 주문 거절(중복 결제 방지)', E.post({ action: 'npOrder', r: of.orderId, t: tokOf(of.link), agree: true }).code === 'dup');
  const n0 = E.st.calls.length, a2 = E.post({ action: 'kcpApprove', kind: 'ad', orderId: of.orderId, ...enc });
  check('같은 주문 승인 두 번 → KCP 다시 안 부름', a2.ok && a2.again && !E.st.calls.slice(n0).some(c => /payment$/.test(c.url)), a2);

  /* 금액 위조(완료 화면 금액) */
  const of2 = offer(E, { id: 'native', days: 30, tier: 2, checks: { contract: true } });
  const f2 = payFlow(E, of2, { amount: 1000 });
  check('완료 화면 금액 위조 → 거절·금액불일치', f2.c && !f2.c.ok && f2.c.code === 'amount' && npRow(E, of2.orderId).상태 === '금액불일치', f2.c);
  /* KCP 승인 응답 금액이 다름 */
  const of3 = offer(E, { id: 'jeonse', days: 30, tier: 0, checks: { contract: true } });
  E.post({ action: 'npOrder', r: of3.orderId, t: tokOf(of3.link), agree: true }); E.st.amount = 1100; const m0 = E.mails.length;
  const a3 = E.post({ action: 'kcpApprove', kind: 'ad', orderId: of3.orderId, ...enc }); E.st.amount = null;
  check('KCP 승인 금액 불일치 → 거절·금액불일치·운영자 메일', !a3.ok && npRow(E, of3.orderId).상태 === '금액불일치' && E.mails.length > m0, a3);
  /* 종류 바꿔치기 */
  const of4 = offer(E, { id: 'cat_top', days: 7, checks: { contract: true } });
  E.post({ action: 'npOrder', r: of4.orderId, t: tokOf(of4.link), agree: true });
  const a4 = E.post({ action: 'kcpApprove', kind: 'partner', orderId: of4.orderId, ...enc });
  check('광고 주문을 제휴(partner)로 승인 요청 → 거절', !a4.ok, a4);
  const a4b = E.post({ action: 'kcpApprove', kind: 'report', orderId: of4.orderId, ...enc });
  check('광고 주문을 리포트로 승인 요청 → 거절', !a4b.ok, a4b);
  /* 시트 금액을 누가 고침 */
  const x = E.N.npFind(of4.orderId); E.sheets[E.N.SH_NP].rows[x.row - 1][E.N.NPC['금액']] = 1000;
  const a5 = E.post({ action: 'kcpApprove', kind: 'ad', orderId: of4.orderId, ...enc });
  check('시트 금액이 가격표와 다르면 결제창·승인 거절', !a5.ok, a5);
  const r5 = E.post({ action: 'kcpRegister', kind: 'ad', orderId: of4.orderId });
  check('시트 금액이 가격표와 다르면 모바일 거래등록도 거절', !r5.ok, r5);
  /* 모바일 거래등록 금액 = 서버 금액 */
  const of6 = offer(E, { id: 'end_card', days: 60, tier: 1, checks: { contract: true } });
  E.post({ action: 'npOrder', r: of6.orderId, t: tokOf(of6.link), agree: true });
  const n6 = E.st.calls.length, r6 = E.post({ action: 'kcpRegister', kind: 'ad', orderId: of6.orderId });
  const reg = E.st.calls.slice(n6).find(c => /tradeReg/.test(c.url));
  check('모바일 거래등록: 금액 = 서버(페이지 끝 카드 시·도 60일 627,000원)·결과 주소 kind ad', r6.ok && reg && reg.body.good_mny === '627000' && /k=ad/.test(reg.body.Ret_URL), { r6, b: reg && reg.body });
  const ret = E.ctx.kcpReturn({ k: 'ad', o: of6.orderId, res_cd: '0000', ...enc });
  check('모바일 결과: 승인 뒤 pay/next/ 완료 화면으로', /pay\/next\/\?paymentKey=\d+&amp;orderId=|pay\/next\/\?paymentKey=\d+&orderId=/.test(ret.s), ret.s.slice(0, 300));
  const retF = E.ctx.kcpReturn({ k: 'ad', o: of6.orderId, res_cd: '3001' });
  check('모바일 결과: 취소 → pay/next/?fail=1', /pay\/next\/\?fail=1&amp;code=3001|pay\/next\/\?fail=1&code=3001/.test(retF.s));
  /* 만료 */
  const of7 = offer(E, { id: 'native', days: 7, tier: 1, checks: { contract: true } });
  E.now += 8 * 86400000;
  const o7 = E.post({ action: 'npOrder', r: of7.orderId, t: tokOf(of7.link), agree: true });
  check('요청 7일 지나면 주문 거절·요청만료', !o7.ok && o7.code === 'expired' && npRow(E, of7.orderId).상태 === '요청만료', o7);
})();

/* ---------- ⑤ 모닝 브리핑 KCP 연결 ---------- */
(function brief() {
  const E = boot(), N = E.N;
  const mk = (pk, amt) => { const id = 'JDJ261210-' + crypto.randomBytes(5).toString('hex').toUpperCase(), r = N.OH.map(() => ''); r[N.OC['주문번호']] = id; r[N.OC['생성시각']] = new Date(); r[N.OC['상품']] = N.BRIEF_PRICE[pk].name; r[N.OC['금액']] = amt; r[N.OC['상태']] = N.ST.wait; r[N.OC['열람횟수']] = 0; N.orderSheet().appendRow(r); return id; };
  for (const pk of ['brief', 'brief_plus', 'brief_pro', 'brief_pro_plus']) {
    const id = mk(pk, N.BRIEF_PRICE[pk].amount), n = E.st.calls.length;
    const a = E.post({ action: 'kcpApprove', kind: 'brief', orderId: id, ...enc });
    const pay = E.st.calls.slice(n).find(c => /payment$/.test(c.url));
    check(`브리핑 ${pk} KCP 승인: 금액 = 요금제 ${N.BRIEF_PRICE[pk].amount}`, a.ok && pay && pay.body.ordr_mony === String(N.BRIEF_PRICE[pk].amount), a);
  }
  const bad = mk('brief', 1000);
  check('브리핑 주문 금액 위조 → 승인 거절', !E.post({ action: 'kcpApprove', kind: 'brief', orderId: bad, ...enc }).ok);
  const id = mk('brief_plus', 5900), ret = E.ctx.kcpReturn({ k: 'brief', o: id, res_cd: '0000', ...enc });
  check('브리핑 모바일 결과 → brief/paid/ 완료 화면', /brief\/paid\/\?paymentKey=/.test(ret.s), ret.s.slice(0, 300));
  const rv = boot({ review: true, paid: false }), id2 = (function () { const r = rv.N.OH.map(() => ''); const i = 'JDJ261210-ABCDEF0001'; r[rv.N.OC['주문번호']] = i; r[rv.N.OC['상품']] = rv.N.BRIEF_PRICE.brief.name; r[rv.N.OC['금액']] = 3900; r[rv.N.OC['상태']] = rv.N.ST.wait; rv.N.orderSheet().appendRow(r); return i; })();
  check('카드사 심사 모드: 브리핑 승인 안 열림', rv.post({ action: 'kcpApprove', kind: 'brief', orderId: id2, ...enc }).code === 'pg_not_ready');
})();

/* ---------- ⑥ 환불 ---------- */
(function refunds() {
  const E = boot();
  const of = offer(E, { id: 'agent', days: 90, tier: 'basic', discounts: ['found'], checks: { broker: true, founding: true }, buyer: '예시공인중개사' });
  check('창립 제휴 기본 90일 = 60,900 + VAT = 66,990원', of.ok && of.amount === 66990, of);
  const f = payFlow(E, of, { kind: 'partner' });
  check('제휴 결제 완료', f.c && f.c.ok && f.c.kind === 'partner', f);
  const q0 = E.post({ action: 'npRefundQuote', s: E.adm, orderId: of.orderId, usedDays: 0 });
  check('제휴 시작 전 → 전액 66,990', q0.ok && q0.refund === 66990 && q0.full, q0);
  const q10 = E.post({ action: 'npRefundQuote', s: E.adm, orderId: of.orderId, usedDays: 10 });
  const exp10 = ad.refundOf({ paid: 66990, usedDays: 10, days: 90 });
  check('제휴 10일 이용 → 실제 결제 66,990 × 남은 80 ÷ 90 = 59,546.7 → 59,547(1원 미만 올림, ad-prices refundOf 그대로 · 정가 공제 없음)', q10.ok && q10.refund === exp10 && exp10 === 59547 && !q10.full && /남은 80일/.test(q10.rule), q10);
  const st0 = String(npRow(E, of.orderId).시작일), addD = (y, n) => new Date(Date.parse(y + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const qd = E.post({ action: 'npRefundQuote', s: E.adm, orderId: of.orderId, requestDate: addD(st0, 10) });
  check('해지 신청일로 계산: 시작일 + 10일에 신청 → 이용 10일(신청일 당일은 남은 날) → 59,547', qd.ok && qd.usedDays === 10 && qd.refund === 59547, qd);
  check('해지 신청일 = 시작일 → 전액 · 시작일 전 신청 → 전액', E.post({ action: 'npRefundQuote', s: E.adm, orderId: of.orderId, requestDate: st0 }).refund === 66990 && E.post({ action: 'npRefundQuote', s: E.adm, orderId: of.orderId, requestDate: addD(st0, -3) }).refund === 66990);
  check('해지 신청일이 마지막 날(시작 + 89일) → 남은 1일 = 66,990 ÷ 90 = 744.3 → 745', E.post({ action: 'npRefundQuote', s: E.adm, orderId: of.orderId, requestDate: addD(st0, 89) }).refund === 745);
  check('넣은 이용일과 신청일로 센 이용일이 다르면 거절', E.post({ action: 'npRefundQuote', s: E.adm, orderId: of.orderId, requestDate: addD(st0, 10), usedDays: 9 }).ok === false);
  check('잘못된 신청일 거절 · 모르는 사유 거절', E.post({ action: 'npRefundQuote', s: E.adm, orderId: of.orderId, requestDate: '2026-02-30' }).ok === false && E.post({ action: 'npRefundQuote', s: E.adm, orderId: of.orderId, reason: 'xx' }).ok === false);
  const qv = E.post({ action: 'npRefundQuote', s: E.adm, orderId: of.orderId, usedDays: 10, reason: 'violation' });
  check('제휴 허위 매물·위반 노출 중지 → 0(기존 규정 그대로)', qv.ok && qv.refund === 0 && /위반/.test(qv.rule), qv);
  check('제휴 90일 다 씀 → 0', E.post({ action: 'npRefundQuote', s: E.adm, orderId: of.orderId, usedDays: 90 }).refund === 0);
  check('소수 이용일 거절', E.post({ action: 'npRefundQuote', s: E.adm, orderId: of.orderId, usedDays: 2.5 }).ok === false);
  check('운영자 아니면 환불 계산 거절', E.post({ action: 'npRefundQuote', s: E.usr, orderId: of.orderId, usedDays: 0 }).code === 'admin');
  const c1 = E.post({ action: 'npCancel', s: E.adm, orderId: of.orderId, usedDays: 10, expect: 56357 });
  check('운영자 확인 금액(예전 정가 공제 56,357)과 계산이 다르면 취소 안 함', !c1.ok && c1.code === 'expect' && c1.refund === 59547, c1);
  const n = E.st.calls.length, c2 = E.post({ action: 'npCancel', s: E.adm, orderId: of.orderId, usedDays: 10, expect: 59547 });
  check('부분 환불 → 상점관리자 수동(B안)·부분취소대기·KCP 취소 API 안 부름 · 시트 환불금액 = 계산 함수 값', c2.ok && c2.manual && !c2.full && c2.refund === 59547 && npRow(E, of.orderId).상태 === '부분취소대기' && npRow(E, of.orderId).환불금액 === 59547 && !E.st.calls.slice(n).some(c => /cancel$/.test(c.url)), c2);
  check('부분 환불 운영자 메일: 금액·거래번호·상점관리자', E.mails.some(m => /부분 취소 필요/.test(m.subject || '') && /59,547원 부분 취소/.test(m.body) && /66,990원 중 59,547원/.test(m.body) && /상점관리자/.test(m.body)));
  check('이미 취소 대기면 다시 취소 안 됨', E.post({ action: 'npCancel', s: E.adm, orderId: of.orderId, usedDays: 10, expect: 59547 }).ok === false);
  const mk = E.post({ action: 'npMarkCancelled', s: E.adm, orderId: of.orderId });
  check('상점관리자 처리 뒤 취소 완료 표시', mk.ok && npRow(E, of.orderId).상태 === '취소완료', mk);

  /* 광고 환불 규정 */
  const oa = offer(E, { id: 'native', days: 30, tier: 1, checks: { contract: true } }); payFlow(E, oa);
  const qa = E.post({ action: 'npRefundQuote', s: E.adm, orderId: oa.orderId, usedDays: 0 });
  check('광고: 노출 시작 전 → 전액 330,000(대표 12/9 15:33 — 예전 "결제 뒤 환불 없음"보다 유리)', qa.ok && qa.refund === 330000 && qa.full, qa);
  const qa10 = E.post({ action: 'npRefundQuote', s: E.adm, orderId: oa.orderId, usedDays: 10 });
  check('광고: 30일 중 10일 노출 → 330,000 × 20 ÷ 30 = 220,000(위약금 없음)', qa10.ok && qa10.refund === 220000 && qa10.refund === ad.refundOf({ paid: 330000, usedDays: 10, days: 30 }), qa10);
  check('광고: 30일 다 씀 → 0', E.post({ action: 'npRefundQuote', s: E.adm, orderId: oa.orderId, usedDays: 30 }).refund === 0);
  check('광고: 허위·과장 노출 중지 → 0 · 환불 0 이면 취소 거절', E.post({ action: 'npRefundQuote', s: E.adm, orderId: oa.orderId, reason: 'violation' }).refund === 0 && E.post({ action: 'npCancel', s: E.adm, orderId: oa.orderId, reason: 'violation', expect: 0 }).code === 'no_refund');
  const n2 = E.st.calls.length, ca = E.post({ action: 'npCancel', s: E.adm, orderId: oa.orderId, reason: 'review_fail', expect: 330000 });
  const cc = E.st.calls.slice(n2).find(c => /cancel$/.test(c.url));
  check('광고 소재 검수 미통과 → 전액 330,000원 KCP 취소 API(개인키 있음)·취소완료', ca.ok && ca.cancelled && cc && cc.body.mod_type === 'STSC' && npRow(E, oa.orderId).상태 === '취소완료', { ca, b: cc && cc.body });
  const kr = E.sheets[E.N.SH_KCP].rows.find(r => r[E.N.KC['주문번호']] === oa.orderId && r[E.N.KC['상태']] === '취소');
  check('KCP결제 시트도 취소·취소시각', kr && kr[E.N.KC['취소시각']]);
  check('취소한 주문 다시 환불 안 됨', E.post({ action: 'npRefundQuote', s: E.adm, orderId: oa.orderId }).ok === false);

  /* 개인키 없음 → 전액도 상점관리자 수동 */
  const K = boot({ noKey: true });
  const ok2 = offer(K, { id: 'native', days: 30, tier: 2, checks: { contract: true } }); payFlow(K, ok2);
  const ck = K.post({ action: 'npCancel', s: K.adm, orderId: ok2.orderId, reason: 'operator_full', expect: 165000 });
  check('개인키 없음 → 취소대기 + 운영자 메일(상점관리자에서 직접 — B안)', ck.ok && ck.manual && npRow(K, ok2.orderId).상태 === '취소대기' && K.mails.some(m => /전액 취소 필요/.test(m.subject || '') && /개인키 없음/.test(m.body)), ck);
  check('상점관리자 처리 뒤 완료 표시 → KCP결제 시트도 취소', K.post({ action: 'npMarkCancelled', s: K.adm, orderId: ok2.orderId }).ok && K.sheets[K.N.SH_KCP].rows.some(r => r[K.N.KC['주문번호']] === ok2.orderId && r[K.N.KC['상태']] === '취소'));
  /* 운영자 일반 취소(kcpCancel)도 추가 상품 시트를 맞춤 */
  const ob = offer(E, { id: 'cat_top', days: 14, checks: { contract: true } }); payFlow(E, ob);
  const kc = E.post({ action: 'kcpCancel', s: E.adm, orderId: ob.orderId, reason: '시험' });
  check('운영자 kcpCancel → 추가 상품 시트 취소완료·환불금액', kc.ok && npRow(E, ob.orderId).상태 === '취소완료' && npRow(E, ob.orderId).환불금액 === 550000, { kc, row: npRow(E, ob.orderId) });
})();

/* ---------- main(리포트 3종) 경로 그대로 ---------- */
(function reportUntouched() {
  check('리포트 가격표 그대로(9,900·29,000·9,900)', /single: \{ name: '단지 리포트', amount: 9900/.test(GS) && /pack:   \{ name: '비교 패키지', amount: 29000/.test(GS) && /cy:     \{ name: '청약 당첨 플랜', amount: 9900/.test(GS));
  check('심사 모드 우회 목록은 리포트 결제만 그대로', /const KCP_REVIEW_ACTIONS = \{ createOrder: 1, confirmPayment: 1, kcpRegister: 1, kcpApprove: 1 \};/.test(GS));
})();

console.log(`추가 상품 결제 서버 시험: ${pass} 통과 · ${fail} 실패`);
if (fail) process.exit(1);
