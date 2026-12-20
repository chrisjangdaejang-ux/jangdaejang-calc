/* NHN KCP 표준결제 연동(서버 v91 · assets/pay.js) 시험 — 실행: node tools/kcp-live-test.js   (engine #86, 대표 2026-12-08 13:10)
   실제 KCP·구글 서버에는 접속하지 않아요. KCP 주소로 가는 요청은 가짜 응답, 사이트 코드·인증서·개인키도 시험용 가짜 값.
   ① 키 없음: 화면 설정 ready:false('준비 중')·외부 호출 0·결제 잠금 그대로
   ② 심사 모드(스크립트 속성 KCP_REVIEW_OPEN): 리포트 주문 → 승인 API(금액 = 서버 가격) → 완료 화면 confirmPayment → 열람 토큰
   ③ 위조 금액 거절(완료 화면 금액·KCP 응답 금액·다른 거래번호) · 기간 90일/84일 검증(kcpTermCheck) · 리포트 열람 기간 90일 이하
   ④ 모바일 거래등록·결과 주소(Ret_URL) · 운영자 전용 취소(서명 site_cd^거래번호^STSC)
   ⑤ 비밀값 미노출(응답·화면 파일·저장소) ⑥ 화면 pay.js: 준비 전 '준비 중', 심사 모드는 화면 PAY_REVIEW 도 켜져야, PC 결제창·모바일 이동 */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const check = (m, c, x) => { if (c) pass++; else { fail++; console.log('  실패:', m, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } };

/* ---------- 가짜 구글 서비스 ---------- */
function makeSheet() {
  const rows = [];
  const sh = { rows, getDataRange() { return { getValues: () => rows.map(r => r.slice()) }; }, getLastRow() { return rows.length; }, appendRow(r) { rows.push(r.slice()); }, setFrozenRows() {},
    getRange(r, c, nr, nc) { const rg = {
      setValues(v) { v.forEach((line, i) => line.forEach((x, j) => { (rows[r - 1 + i] = rows[r - 1 + i] || [])[c - 1 + j] = x; })); return rg; },
      setValue(x) { (rows[r - 1] = rows[r - 1] || [])[c - 1] = x; return rg; }, getValue() { return (rows[r - 1] || [])[c - 1]; },
      getValues() { return [(rows[r - 1] || []).slice(c - 1, c - 1 + (nc || 1))]; },
      setFontWeight() { return rg; }, setBackground() { return rg; }, setFontColor() { return rg; }, setNumberFormat() { return rg; }, insertCheckboxes() { return rg; } }; return rg; } };
  return sh;
}
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const FAKE = {
  KCP_SITE_CD: 'AM5HY',
  KCP_CERT_INFO: '-----BEGIN CERTIFICATE-----\nZmFrZS1jZXJ0LWZvci10ZXN0LW9ubHk=SECRETCERTBODY\n-----END CERTIFICATE-----',
  KCP_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' })
};
function boot(opt) {
  opt = opt || {};
  const sheets = {}, props = Object.assign({}, opt.props || {}), cache = new Map(), mails = [], calls = [];
  const book = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = makeSheet()), getUrl: () => 'https://docs.google.com/spreadsheets/d/TEST', getSheets: () => Object.values(sheets), deleteSheet() {} };
  sheets['중개사'] = makeSheet(); sheets['로그'] = makeSheet();
  const st = { mode: 'ok', amount: null, tno: '26120812345678', payUrl: 'https://testsmpay.kcp.co.kr/pay/mobileGW.kcp' };
  const ctx = {
    console, Math, JSON, Date,
    SpreadsheetApp: { getActive: () => book, openById: () => book },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] == null ? null : props[k], setProperty: (k, v) => { props[k] = v; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache.has(k) ? cache.get(k) : null, put: (k, v) => cache.set(k, v), remove: k => cache.delete(k), removeAll: ks => ks.forEach(k => cache.delete(k)) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    MailApp: { sendEmail: (...a) => mails.push(a) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }) },
    ScriptApp: { getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/TESTDEPLOY/exec' }) },
    ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
    HtmlService: { createHtmlOutput: h => ({ html: h, setTitle() { return this; } }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      formatDate: (d, tz, f) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d).map(x => [x.type, x.value]));
        return f.replace('yyyy', p.year).replace('yy', p.year.slice(2)).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour === '24' ? '00' : p.hour).replace('hh', p.hour).replace('mm', p.minute); },
      computeDigest: (alg, s) => Array.from(crypto.createHash('sha256').update(s, 'utf8').digest()).map(b => b > 127 ? b - 256 : b),
      computeRsaSha256Signature: (s, key) => Array.from(crypto.sign('sha256', Buffer.from(s, 'utf8'), key)).map(b => b > 127 ? b - 256 : b),
      base64Encode: v => Buffer.from(Array.isArray(v) ? v.map(b => b & 255) : v).toString('base64'),
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }
    },
    UrlFetchApp: { fetch(url, o) {
      const body = o && o.payload ? JSON.parse(o.payload) : {};
      calls.push({ url, body });
      const send = j => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify(j) });
      if (/\/gw\/enc\/v1\/payment$/.test(url)) {
        if (st.mode === 'reject') return send({ res_cd: '8128', res_msg: '거래 거절' });
        return send({ res_cd: '0000', res_msg: '정상처리', tno: st.tno, amount: String(st.amount != null ? st.amount : body.ordr_mony), pay_method: 'PACA', card_name: '시험카드' });
      }
      if (/\/std\/tradeReg\/register$/.test(url)) return send({ Code: '0000', Message: 'Success', approvalKey: 'AK123', PayUrl: st.payUrl, traceNo: 'TR1' });
      if (/\/gw\/mod\/v1\/cancel$/.test(url)) return send({ res_cd: '0000', res_msg: '정상처리', tno: body.tno });
      throw new Error('모르는 주소 ' + url);
    } }
  };
  vm.createContext(ctx);
  let src = read('tools/agent-backend.gs');
  if (opt.viewDays) src = src.replace(/const VIEW_DAYS = \d+;/, 'const VIEW_DAYS = ' + opt.viewDays + ';');
  if (opt.paidOpen) src = src.replace('const PAID_OPEN = false;', 'const PAID_OPEN = true;');
  /* 리포트 결제 흐름(심사·판매)은 단지 리포트·비교 패키지가 열린 2차 출시 상태(v184 FUTURE_SALE_OPEN)로 검증 — 닫힘(1차)은 tools/fv-sale-gate-test.js */
  if (opt.fvClosed !== true) src = src.replace('const FUTURE_SALE_OPEN = false;', 'const FUTURE_SALE_OPEN = true;');
  vm.runInContext(src + '\n;globalThis.__T = { OC, KC, ST, kcpTermCheck, pgCall, kcpMode, kcpOrderIdOf, VIEW_DAYS, kcpGoodExpr };', ctx);
  ctx.bIsAdmin = k => k === 'ADMIN'; ctx.sessionUser = s => (s === 'adm' ? { k: 'ADMIN' } : s === 'usr' ? { k: 'U1' } : null);
  const post = b => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(b) } }).s);
  return { ctx, T: ctx.__T, post, sheets, props, mails, calls, st };
}
const K = (sd, code, dong, apt, band) => [sd, code, dong, apt, band].map(v => encodeURIComponent(v).replace(/~/g, '%7E').replace(/!/g, '%21')).join('~');
const k1 = K('s00', '11710', '가락동', '헬리오시티', '84㎡대'), k2 = K('s00', '11680', '대치동', '은마', '84㎡대');
const GS = read('tools/agent-backend.gs');
const VD = +(/const VIEW_DAYS = (\d+);/.exec(GS) || [])[1];
const secretIn = s => /SECRETCERTBODY|BEGIN CERTIFICATE|BEGIN PRIVATE KEY/.test(s);

/* ① 키 없음 */
{ const E = boot();
  const c = E.post({ action: 'kcpConfig' });
  check('① 키 없음: kcpConfig ready:false·mode off·사이트 코드 안 보냄', c.ok && c.ready === false && c.mode === 'off' && !c.siteCd && /준비/.test(c.msg), c);
  const a = E.post({ action: 'kcpApprove', kind: 'report', orderId: 'JDJ261208-ABCDEF1234', enc_data: 'x', enc_info: 'y', tran_cd: '00100000' });
  check('① 키 없음: 승인 요청은 결제 잠금으로 거절', !a.ok && a.code === 'paid_closed', a);
  check('① 키 없음: createOrder 도 잠금(PAID_OPEN=false)', E.post({ action: 'createOrder', product: 'single', keys: [k1], contact: '01012345678', agree: true }).code === 'paid_closed');
  const r = E.T.pgCall('confirm', { orderId: 'X', paymentKey: '1', amount: 9900 });
  check('① 키 없음: pgCall confirm = PG_NOT_READY', r.code !== 200 && r.j.code === 'PG_NOT_READY', r);
  check('① 키 없음: 외부 호출 0', E.calls.length === 0, E.calls);
  /* 키만 있고 심사·판매 스위치 없음 → 여전히 꺼짐 */
  const E2 = boot({ props: { KCP_SITE_CD: FAKE.KCP_SITE_CD, KCP_CERT_INFO: FAKE.KCP_CERT_INFO } });
  check('① 키만 넣고 스위치 없음: 여전히 준비 중', E2.post({ action: 'kcpConfig' }).ready === false);
  const E3 = boot({ props: { KCP_SITE_CD: FAKE.KCP_SITE_CD, KCP_CERT_INFO: FAKE.KCP_CERT_INFO, KCP_LIVE_OPEN: 'true' } });
  check('① KCP_LIVE_OPEN 만 켜고 PAID_OPEN=false: 판매 안 열림', E3.post({ action: 'kcpConfig' }).ready === false && E3.T.kcpMode() === 'off');
  const E4 = boot({ props: { KCP_SITE_CD: 'T0000', KCP_CERT_INFO: 'not-a-cert', KCP_REVIEW_OPEN: 'true' } });
  check('① 인증서 형식이 아니면 준비 중', E4.post({ action: 'kcpConfig' }).ready === false);
  const E5 = boot({ props: { KCP_SITE_CD: 'ZZ9ZZ', KCP_CERT_INFO: FAKE.KCP_CERT_INFO, KCP_REVIEW_OPEN: 'true' } });
  check('① 스크립트 속성 사이트 코드가 운영 코드(AM5HY)와 다르면 준비 중(외부 호출 0)', E5.post({ action: 'kcpConfig' }).ready === false && E5.calls.length === 0);
  const E6 = boot({ props: { KCP_SITE_CD: 'T0000', KCP_CERT_INFO: FAKE.KCP_CERT_INFO, KCP_REVIEW_OPEN: 'true' } });
  const E7 = boot({ props: { KCP_SITE_CD: 'T0000', KCP_CERT_INFO: FAKE.KCP_CERT_INFO, KCP_REVIEW_OPEN: 'true', KCP_ENV: 'test' } });
  check('① 시험 코드 T0000 은 KCP_ENV=test 일 때만', E6.post({ action: 'kcpConfig' }).ready === false && E7.post({ action: 'kcpConfig' }).ready === true);
}

/* ③ 기간 검증(kcpTermCheck — 판매 상품 이용 기간 90일 이하, 주 단위 84일) */
{ const E = boot(), t = E.T.kcpTermCheck, ok = o => { try { t(o); return true; } catch (e) { return false; } };
  check('③ 기간: 90일 통과·91일 거절', ok({ days: 90 }) && !ok({ days: 91 }));
  check('③ 기간: 주 단위 상품 84일 통과·90일 거절', ok({ days: 84, allow: [7, 14, 28, 56, 84] }) && !ok({ days: 90, allow: [7, 14, 28, 56, 84] }));
  check('③ 기간: 소수·0·글자 거절', !ok({ days: 30.5 }) && !ok({ days: 0 }) && !ok({ days: '삼십' }));
  console.log('  (리포트 열람 기간 서버 VIEW_DAYS=' + VD + '일)');
  if (VD > 90) {
    const R = boot({ props: { KCP_SITE_CD: FAKE.KCP_SITE_CD, KCP_CERT_INFO: FAKE.KCP_CERT_INFO, KCP_REVIEW_OPEN: 'true' } });
    const o = R.post({ action: 'createOrder', product: 'single', keys: [k1], contact: '01012345678', agree: true });
    const a = R.post({ action: 'kcpApprove', kind: 'report', orderId: o.orderId, enc_data: 'ENC', enc_info: 'INF', tran_cd: '00100000' });
    check('③ 열람 기간이 90일을 넘으면 승인 요청 전에 거절(외부 호출 0)', !a.ok && /90일/.test(a.err) && !R.calls.length, a);
  }
}

/* ② 심사 모드 전체 흐름 */
const REV = { KCP_SITE_CD: FAKE.KCP_SITE_CD, KCP_CERT_INFO: FAKE.KCP_CERT_INFO, KCP_REVIEW_OPEN: 'true' };
const E = boot({ props: REV, viewDays: VD > 90 ? 90 : 0 });
{ const c = E.post({ action: 'kcpConfig' });
  check('② 심사 모드: ready·review·운영 결제창 스크립트·사이트 코드', c.ready && c.mode === 'review' && c.env === 'prod' && c.js === 'https://spay.kcp.co.kr/plugin/kcp_spay_hub.js' && c.siteCd === 'AM5HY' && c.kinds.join() === 'report', c);
  check('⑤ kcpConfig 응답에 인증서·개인키 없음', !secretIn(JSON.stringify(c)) && !('cert' in c));
}
let o = E.post({ action: 'createOrder', product: 'single', keys: [k1], contact: '010-1234-5678', agree: true, amount: 100 });
check('② 심사 모드: 리포트 주문 생성(PAID_OPEN=false 여도) · 금액은 서버 가격', o.ok && o.amount === 9900, o);
check('② 심사 모드여도 다른 유료 요청(브리핑 이용권)은 잠금', E.post({ action: 'briefOrder' }).code === 'paid_closed');
{ const bad = E.post({ action: 'kcpApprove', kind: 'report', orderId: o.orderId, enc_data: 'ENC', enc_info: 'INF', tran_cd: 'abc' });
  check('② 잘못된 tran_cd → 외부 호출 없이 거절', !bad.ok && E.calls.length === 0, bad);
  const ad = E.post({ action: 'kcpApprove', kind: 'ad', orderId: o.orderId, enc_data: 'ENC', enc_info: 'INF', tran_cd: '00100000' });
  check('② 카드 결제를 붙이지 않은 상품 종류(ad) → 준비 중', !ad.ok && ad.code === 'pg_not_ready' && E.calls.length === 0, ad); }
let a = E.post({ action: 'kcpApprove', kind: 'report', orderId: o.orderId, enc_data: 'ENCDATA123', enc_info: 'ENCINFO', tran_cd: '00100000' });
const call0 = E.calls[0] || { body: {} };
check('② 승인 API 호출: 운영 주소·서버 금액·인증서·주문번호(하이픈 뺀 값)', call0.url === 'https://spl.kcp.co.kr/gw/enc/v1/payment' && call0.body.ordr_mony === '9900'
  && call0.body.site_cd === 'AM5HY' && call0.body.kcp_cert_info === FAKE.KCP_CERT_INFO && call0.body.enc_data === 'ENCDATA123' && call0.body.tran_cd === '00100000' && call0.body.pay_type === 'PACA' && call0.body.ordr_no === o.orderId.replace('-', ''), call0);
check('② 승인 성공 → 거래번호·금액, 응답에 비밀값 없음', a.ok && a.tno === '26120812345678' && a.amount === 9900 && !secretIn(JSON.stringify(a)), a);
const kRows = () => E.sheets['KCP결제'].rows.slice(1);
check('② KCP결제 시트에 승인 기록(인증서 안 남김)', kRows().length === 1 && kRows()[0][E.T.KC['상태']] === '승인' && !secretIn(JSON.stringify(E.sheets['KCP결제'].rows)));
check('② 같은 주문 다시 승인 요청 → 새로 부르지 않고 같은 거래번호', (() => { const n = E.calls.length, r = E.post({ action: 'kcpApprove', kind: 'report', orderId: o.orderId, enc_data: 'E', enc_info: 'I', tran_cd: '00100000' }); return r.ok && r.again && r.tno === a.tno && E.calls.length === n; })());
{ const f = E.post({ action: 'confirmPayment', paymentKey: a.tno, orderId: o.orderId, amount: 100 });
  check('③ 위조 금액(완료 화면 100원) 거절', !f.ok, f);
  const ord = () => E.sheets['주문'].rows.find(r => r[E.T.OC['주문번호']] === o.orderId);
  check('③ 위조 금액 → 주문 금액불일치 기록', ord()[E.T.OC['상태']] === E.T.ST.bad);
}
/* 새 주문으로 정상 완료 */
o = E.post({ action: 'createOrder', product: 'pack', keys: [k1, k2], contact: 'buyer@example.com', agree: true });
E.st.tno = '26120899990001';
a = E.post({ action: 'kcpApprove', kind: 'report', orderId: o.orderId, enc_data: 'ENC2', enc_info: 'INF2', tran_cd: '00100000' });
check('② 비교 패키지 승인 29,000원', a.ok && a.amount === 29000, a);
check('③ 다른 거래번호로 완료 확인 → 거절', !E.post({ action: 'confirmPayment', paymentKey: '11111111111111', orderId: o.orderId, amount: 29000 }).ok);
let cf = E.post({ action: 'confirmPayment', paymentKey: a.tno, orderId: o.orderId, amount: 29000 });
check('② 완료 화면 confirmPayment → 결제완료·열람 토큰', cf.ok && cf.token && cf.token.length >= 32 && cf.amount === 29000, cf);
{ const row = E.sheets['주문'].rows.find(r => r[E.T.OC['주문번호']] === o.orderId);
  check('② 주문 시트: 결제완료·결제키=KCP 거래번호·결제수단 카드', row[E.T.OC['상태']] === '결제완료' && row[E.T.OC['결제키']] === a.tno && /카드/.test(row[E.T.OC['결제수단']]), row); }
/* KCP 가 다른 금액으로 승인 응답 */
o = E.post({ action: 'createOrder', product: 'single', keys: [k2], contact: '01022223333', agree: true });
E.st.amount = 100; E.st.tno = '26120800000077';
a = E.post({ action: 'kcpApprove', kind: 'report', orderId: o.orderId, enc_data: 'ENC3', enc_info: 'INF3', tran_cd: '00100000' });
E.st.amount = null;
check('③ KCP 응답 금액(100원) ≠ 주문 금액 → 거절·금액불일치·운영자 메일', !a.ok && /운영자/.test(a.err) && E.sheets['주문'].rows.find(r => r[E.T.OC['주문번호']] === o.orderId)[E.T.OC['상태']] === E.T.ST.bad && E.mails.length === 1, a);
check('③ 금액불일치 주문은 완료 확인도 거절', !E.post({ action: 'confirmPayment', paymentKey: '26120800000077', orderId: o.orderId, amount: 9900 }).ok);
/* 카드 거절 */
o = E.post({ action: 'createOrder', product: 'single', keys: [k1], contact: '01044445555', agree: true });
E.st.mode = 'reject';
a = E.post({ action: 'kcpApprove', kind: 'report', orderId: o.orderId, enc_data: 'ENC4', enc_info: 'INF4', tran_cd: '00100000' });
E.st.mode = 'ok';
check('② 카드사 거절 → 승인 안 됨·메시지', !a.ok && /승인이 되지 않았어요/.test(a.err) && a.code === 'kcp_8128', a);
check('② 거절된 주문은 완료 확인 안 됨', !E.post({ action: 'confirmPayment', paymentKey: '26120812345678', orderId: o.orderId, amount: 9900 }).ok);

/* ④ 모바일 거래등록·결과 주소 */
{ const M = boot({ props: REV, viewDays: VD > 90 ? 90 : 0 });
  const mo = M.post({ action: 'createOrder', product: 'single', keys: [k1], contact: '01055556666', agree: true });
  const r = M.post({ action: 'kcpRegister', kind: 'report', orderId: mo.orderId });
  const c = M.calls[0] || { body: {} };
  check('④ 거래등록: 운영 주소·서버 금액·카드·Ret_URL(웹 앱 ?kcpret=1)', c.url === 'https://spl.kcp.co.kr/std/tradeReg/register' && c.body.good_mny === '9900' && c.body.pay_method === 'CARD'
    && c.body.Ret_URL === 'https://script.google.com/macros/s/TESTDEPLOY/exec?kcpret=1&k=report&o=' + mo.orderId && c.body.kcp_cert_info === FAKE.KCP_CERT_INFO, c);
  check('④ v99 거래등록: 제공기간 good_expr = 1:오늘(한국 시간)+90일 뒤(약관 결제일부터 90일과 같게)', /^1:\d{16}$/.test(c.body.good_expr) && c.body.good_expr === M.T.kcpGoodExpr('report') && r.goodExpr === c.body.good_expr, c.body.good_expr);
  check('④ 거래등록 응답: 결제창 주소·승인키, 비밀값 없음', r.ok && r.approvalKey === 'AK123' && /kcp\.co\.kr/.test(r.payUrl) && !secretIn(JSON.stringify(r)), r);
  M.st.payUrl = 'https://evil.example.com/pay';
  const r2 = M.post({ action: 'kcpRegister', kind: 'report', orderId: mo.orderId });
  check('④ 결제창 주소가 KCP 가 아니면 거절', !r2.ok, r2);
  const ret = p => M.ctx.doPost({ parameter: Object.assign({ kcpret: '1', k: 'report', o: mo.orderId }, p), postData: { contents: 'res_cd=0000' } }).html;
  const h = ret({ res_cd: '0000', enc_data: 'MENC', enc_info: 'MINF', tran_cd: '00100000' });
  check('④ 결과 주소: 승인 → 완료 화면 단추(거래번호·금액)', /premium\/success\/\?paymentKey=26120812345678&amp;orderId=/.test(h) && /amount=9900/.test(h) && /target="_top"/.test(h) && !secretIn(h), h && h.slice(0, 300));
  check('④ 결과 주소 뒤 완료 확인 → 결제완료', M.post({ action: 'confirmPayment', paymentKey: '26120812345678', orderId: mo.orderId, amount: 9900 }).ok);
  const h2 = ret({ res_cd: '3001' });
  check('④ 결과 주소: 사용자 취소(3001) → 실패 화면·승인 호출 없음', /결제를 취소했어요/.test(h2) && /premium\/fail\//.test(h2) && M.calls.filter(x => /payment$/.test(x.url)).length === 1);
  const K0 = boot();
  const h3 = K0.ctx.doPost({ parameter: { kcpret: '1', k: 'report', o: 'JDJ261208-ABCDEF1234', res_cd: '0000', enc_data: 'a', enc_info: 'b', tran_cd: '00100000' } }).html;
  check('④ 키 없는 서버에 결과가 와도 승인 안 함(외부 호출 0)', /완료되지 않았어요/.test(h3) && K0.calls.length === 0);
  check('④ 주문번호 되돌리기', M.T.kcpOrderIdOf('JDJ261208ABCDEF1234') === 'JDJ261208-ABCDEF1234' && M.T.kcpOrderIdOf('X') === '');
}

/* ④ 운영자 전용 취소 */
{ const C = boot({ props: REV, viewDays: VD > 90 ? 90 : 0 });
  const co = C.post({ action: 'createOrder', product: 'single', keys: [k1], contact: '01077778888', agree: true });
  C.post({ action: 'kcpApprove', kind: 'report', orderId: co.orderId, enc_data: 'E', enc_info: 'I', tran_cd: '00100000' });
  check('④ 취소: 운영자가 아니면 거절', !C.post({ action: 'kcpCancel', s: 'usr', orderId: co.orderId }).ok);
  const n1 = C.post({ action: 'kcpCancel', s: 'adm', orderId: co.orderId });
  check('④ 취소: 개인키 없으면 상점관리자 안내(외부 호출 없음)', !n1.ok && n1.code === 'no_key' && /상점관리자/.test(n1.err) && C.calls.length === 1, n1);
  C.props.KCP_PRIVATE_KEY = FAKE.KCP_PRIVATE_KEY;
  const r = C.post({ action: 'kcpCancel', s: 'adm', orderId: co.orderId, reason: '시험' });
  const cc = C.calls[C.calls.length - 1] || { body: {} };
  const okSig = !!cc.body.kcp_sign_data && crypto.verify('sha256', Buffer.from('AM5HY^26120812345678^STSC'), publicKey, Buffer.from(cc.body.kcp_sign_data, 'base64'));
  check('④ 취소: 서명 site_cd^거래번호^STSC (SHA256withRSA)·전액 취소', r.ok && cc.body.mod_type === 'STSC' && cc.body.tno === '26120812345678' && okSig && /\/gw\/mod\/v1\/cancel$/.test(cc.url), cc.body);
  check('④ 취소: 응답·시트에 개인키 없음, 환불완료 표시', !secretIn(JSON.stringify(r)) && !secretIn(JSON.stringify(C.sheets['KCP결제'].rows)) && C.sheets['주문'].rows.find(x => x[C.T.OC['주문번호']] === co.orderId)[C.T.OC['환불상태']] === '환불완료');
  check('④ 취소 뒤 완료 확인 안 됨(승인 기록 없음)', !C.post({ action: 'confirmPayment', paymentKey: '26120812345678', orderId: co.orderId, amount: 9900 }).ok);
}

/* v99 결제창 제공기간(good_expr) 계산 — 리포트 결제일~결제일+VIEW_DAYS, 단건 1회('0') */
{ const G = boot(), g = G.T.kcpGoodExpr;
  check('v99 제공기간: 한국 시간 기준 결제일·90일 뒤(12/10 00시 KST → 2027-03-10)', g('report', new Date('2026-12-09T15:00:00Z')) === '1:2026121020270310', g('report', new Date('2026-12-09T15:00:00Z')));
  check('v99 제공기간: 18자(공식 string18)·서버 VIEW_DAYS 90', g('report').length === 18 && G.T.VIEW_DAYS === 90);
  check('v99 제공기간: 단건 결제는 1회 제공 \'0\'', g('single') === '0');
  const R = boot({ props: REV }).post({ action: 'kcpConfig' });
  check('v99 kcpConfig: PC 결제창용 제공기간(리포트·단건)', R.expr && R.expr.report === g('report') && R.expr.single === '0', R.expr);
  check('v99 준비 전 kcpConfig 에는 제공기간 없음(그대로)', !G.post({ action: 'kcpConfig' }).expr); }

/* 정식 판매 = PAID_OPEN + KCP_LIVE_OPEN */
{ const L = boot({ paidOpen: true, props: { KCP_SITE_CD: FAKE.KCP_SITE_CD, KCP_CERT_INFO: FAKE.KCP_CERT_INFO, KCP_LIVE_OPEN: 'true' } });
  check('정식 판매: PAID_OPEN + KCP_LIVE_OPEN → live', L.post({ action: 'kcpConfig' }).mode === 'live');
  const T = boot({ props: Object.assign({}, REV, { KCP_ENV: 'test', KCP_SITE_CD: 'T0000' }) }).post({ action: 'kcpConfig' });
  check('KCP_ENV=test → 개발 결제창 스크립트', T.env === 'test' && T.js === 'https://testspay.kcp.co.kr/plugin/kcp_spay_hub.js'); }

/* ⑤ 저장소에 비밀값 없음 — 인증서·개인키 본문(PEM 내용)·사이트 코드 값 */
{ const files = [];
  (function walk(d) { for (const n of fs.readdirSync(path.join(ROOT, d))) { if (/^(\.git|node_modules|data)$/.test(n)) continue; const r = d ? d + '/' + n : n; const s = fs.statSync(path.join(ROOT, r)); if (s.isDirectory()) walk(r); else if (/\.(js|html|gs|json|md|txt)$/.test(n) && r !== 'tools/kcp-live-test.js') files.push(r); } })('');
  const pem = files.filter(f => /-----BEGIN (CERTIFICATE|PRIVATE KEY|ENCRYPTED PRIVATE KEY)-----\s*\n?[A-Za-z0-9+/=]{40,}/.test(read(f)));
  check('⑤ 저장소 어디에도 인증서·개인키 본문 없음', !pem.length, pem);
  const SC = (/const KCP_SITE_CD = '([A-Za-z0-9]+)';/.exec(read('assets/pay.js')) || [])[1], SS = (/const KCP_SITE_CD_EXPECT = '([A-Za-z0-9]+)';/.exec(GS) || [])[1];
  check('⑤ 사이트 코드(비밀값 아님)는 화면 pay.js·서버 상수 한 곳씩, 같은 값', SC === 'AM5HY' && SS === SC, [SC, SS]);
  const sc = files.filter(f => f !== 'assets/pay.js' && f !== 'tools/agent-backend.gs' && /AM5HY/.test(read(f)) && !/^docs\//.test(f));
  check('⑤ 사이트 코드 값을 다른 곳에 흩어 적지 않음', !sc.length, sc);
  check('⑤ 서버 kcpPublicConfig 는 인증서·개인키를 읽지 않음', !/KCP_CERT_INFO|KCP_PRIVATE_KEY/.test((/function kcpPublicConfig\(\) \{[^]*?\n\}/.exec(GS) || [''])[0]));
}

/* ⑥ 화면 pay.js */
const payjs = read('assets/pay.js');
function mkPay(site, cfg, ua) {
  const w = { JDJ_SITE: site, JDJ_AGENTS: { api: 'https://api.test/exec' } }, posts = [], els = [], loc = { pathname: '/jangdaejang-calc/premium/checkout/', origin: 'https://x', href: '' };
  const mkEl = tag => { const e = { tag, children: [], style: {}, appendChild(c) { this.children.push(c); }, submit() { e.submitted = true; }, remove() {} }; els.push(e); return e; };
  const doc = { readyState: 'loading', addEventListener() {}, createElement: mkEl, head: { appendChild(s) { setTimeout(() => s.onload && s.onload(), 0); } }, body: { appendChild() {}, prepend() {} }, querySelector: () => null, getElementById: () => null };
  const fetch = (u, o) => { const b = JSON.parse(o.body); posts.push(b);
    const j = b.action === 'kcpConfig' ? cfg : b.action === 'kcpApprove' ? { ok: true, tno: '26120812345678', orderId: b.orderId, amount: 9900 }
      : b.action === 'kcpRegister' ? { ok: true, approvalKey: 'AK', payUrl: 'https://rsmpay.kcp.co.kr/pay/mobileGW.kcp', traceNo: 'T', retUrl: 'https://script.google.com/x/exec?kcpret=1', ordrNo: 'JDJ261208ABCDEF1234', amount: 9900, name: '집예보 단지 리포트', goodExpr: '1:2026120920270309' } : { ok: false };
    return Promise.resolve({ json: () => Promise.resolve(j) }); };
  vm.runInNewContext(payjs, { window: w, location: loc, document: doc, localStorage: { getItem: () => null }, fetch, navigator: { userAgent: ua || 'Mozilla/5.0 (Windows NT 10.0)' }, setTimeout });
  return { P: w.JDJ_PAY, w, posts, els, loc };
}
const ORD = { orderId: 'JDJ261208-ABCDEF1234', orderName: '집예보 단지 리포트', amount: 9900 };
const READY = { ok: true, ready: true, mode: 'review', env: 'prod', siteCd: 'AM5HY', js: 'https://spay.kcp.co.kr/plugin/kcp_spay_hub.js', kinds: ['report'] };
(async () => {
  { const X = mkPay({ PAID_OPEN: false, PAY_REVIEW: false }, { ok: true, ready: false, mode: 'off' });
    let e = null; await X.P.open(ORD, { kind: 'report', back: 'https://x/s/' }).catch(x => { e = x; });
    check('⑥ 서버 준비 전: open() 준비 중·결제창 스크립트 안 부름', e && e.code === 'pg_not_ready' && !X.els.some(x => x.tag === 'script'), e && e.message); }
  { const X = mkPay({ PAID_OPEN: false, PAY_REVIEW: false }, READY);
    const g = await X.P.gate();
    check('⑥ 서버는 심사 모드여도 화면 PAY_REVIEW=false 면 잠김', g.open === false); }
  { const X = mkPay({ PAID_OPEN: false, PAY_REVIEW: true }, Object.assign({}, READY, { siteCd: 'T0000' }));
    check('⑥ 서버 사이트 코드가 화면 값(AM5HY)과 다르면 열지 않음', (await X.P.gate()).open === false); }
  { const X = mkPay({ PAID_OPEN: true }, Object.assign({}, READY, { mode: 'review' }));
    check('⑥ 화면 PAID_OPEN 만으로 심사 모드 결제창 안 열림(정식은 서버 live 일 때)', (await X.P.gate()).open === false); }
  { const X = mkPay({ PAID_OPEN: false }, READY);
    let e = null; await X.P.open(ORD, { back: 'https://x/s/' }).catch(x => { e = x; });
    check('⑥ 상품 종류(kind) 없는 결제 화면은 준비 중(외부 호출 없음)', e && e.code === 'pg_not_ready' && !X.posts.length); }
  { const X = mkPay({ PAID_OPEN: false, PAY_REVIEW: true }, READY);
    X.w.KCP_Pay_Execute_Web = f => { const v = {}; f.children.forEach(c => { v[c.name] = { value: c.value }; }); X.form = v;
      v.res_cd.value = '0000'; v.enc_data.value = 'ENC'; v.enc_info.value = 'INF'; v.tran_cd.value = '00100000'; setTimeout(() => X.w.m_Completepayment(v, () => { X.closed = true; }), 0); };
    const r = await X.P.open(ORD, { kind: 'report', back: 'https://x/premium/success/', email: 'a@b.c' });
    const ap = X.posts.find(p => p.action === 'kcpApprove');
    check('⑥ PC 결제창 양식: 사이트 코드·주문번호(하이픈 없음)·서버 금액·카드', X.form && X.form.site_cd.value === 'AM5HY' && X.form.ordr_idxx.value === 'JDJ261208ABCDEF1234' && X.form.good_mny.value === '9900' && X.form.pay_method.value === '100000000000', X.form && Object.keys(X.form));
    check('⑥ v99 PC 결제창 양식: 제공기간 good_expr(예전 서버면 화면 계산 1:오늘+90일)', X.form && X.form.good_expr.value === X.P.goodExpr('report', null), X.form && X.form.good_expr);
    check('⑥ PC: m_Completepayment → 서버 승인(enc_data·enc_info·tran_cd) → 완료 화면 주소', ap && ap.enc_data === 'ENC' && ap.tran_cd === '00100000' && ap.kind === 'report' && X.closed && /premium\/success\/\?paymentKey=26120812345678&orderId=JDJ261208-ABCDEF1234&amount=9900$/.test(X.loc.href), [ap, X.loc.href]);
    check('⑥ 화면에 인증서·개인키 없음', !secretIn(JSON.stringify(X.posts)) && !/cert/i.test(JSON.stringify(X.form))); }
  { const X = mkPay({ PAID_OPEN: false, PAY_REVIEW: true }, READY);
    X.w.KCP_Pay_Execute_Web = f => { const v = {}; f.children.forEach(c => { v[c.name] = { value: c.value }; }); v.res_cd.value = '3001'; setTimeout(() => X.w.m_Completepayment(v, () => {}), 0); };
    let e = null; await X.P.open(ORD, { kind: 'report', back: 'https://x/s/' }).catch(x => { e = x; });
    check('⑥ PC: 사용자 취소(3001) → user_cancel, 승인 요청 없음', e && e.code === 'user_cancel' && !X.posts.some(p => p.action === 'kcpApprove')); }
  { const X = mkPay({ PAID_OPEN: false, PAY_REVIEW: true }, READY, 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile');
    X.P.open(ORD, { kind: 'report', back: 'https://x/s/' });
    await new Promise(r => setTimeout(r, 20));
    const f = X.els.find(x => x.tag === 'form'), v = {}; (f ? f.children : []).forEach(c => { v[c.name] = c.value; });
    check('⑥ 모바일: 서버 거래등록 → 결제창(encodingFilter) 양식 제출·Ret_URL·승인키', X.posts.some(p => p.action === 'kcpRegister') && f && f.submitted && f.action === 'https://rsmpay.kcp.co.kr/pay/jsp/encodingFilter/encodingFilter.jsp'
      && v.approval_key === 'AK' && /kcpret=1/.test(v.Ret_URL) && v.pay_method === 'CARD' && v.encoding_trans === 'UTF-8', v);
    check('⑥ v99 모바일 결제창 양식: 서버가 준 제공기간 good_expr 그대로', v.good_expr === '1:2026120920270309', v.good_expr); }
  { const X = mkPay({ PAID_OPEN: false, PAY_REVIEW: true }, READY), g = X.P.goodExpr;
    check('⑥ v99 화면 제공기간: 서버 값 우선·단건 \'0\'·형식 틀린 서버 값은 무시하고 계산', g('report', { expr: { report: '1:2026120920270309' } }) === '1:2026120920270309' && g('single', {}) === '0'
      && g('report', { expr: { report: 'x' } }, Date.parse('2026-12-09T15:00:00Z')) === '1:2026121020270310' && g('report', null, Date.parse('2026-12-09T14:59:00Z')) === '1:2026120920270309'); }

  /* 결제 화면 */
  const co = read('premium/checkout/index.html');
  check('⑥ 리포트 결제 화면: kind report 로 열고, 서버 확인 전 단추는 \'카드 결제 준비 중\'', /P\.open\(o, \{ kind: 'report'/.test(co) && /'카드 결제 준비 중'/.test(co) && /let CARD = false;/.test(co) && /P\.gate\(\)/.test(co));
  check('⑥ 결제 화면: 회원가입 없이 결제(비회원 구매) 안내', co.includes('회원가입 없이 결제해요'));
  check('잠금 그대로: 화면 PAID_OPEN·PAY_REVIEW=false, 서버 PAID_OPEN=false', /PAID_OPEN:\s*false/.test(read('assets/config.js')) && /PAY_REVIEW:\s*true/.test(read('assets/config.js')) && /^const PAID_OPEN = false;/m.test(GS));
  check('서버 맨 위 요약 v91', /백엔드 \((v9[2-9]:[^/]*\/ )*v91: NHN KCP 표준결제/.test(GS.slice(0, 900)) && /\* v91 변경 요약 한 줄/.test(GS));
  console.log(`NHN KCP 표준결제 연동 시험: ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})();
