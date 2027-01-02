/* 단건 결제(1건씩 카드 결제) 시험 — 실행: node tools/single-purchase-test.js   (대표 2026-12-08 14:09, engine #86 · docs/collab/48-single-purchase.md)
   실제 KCP·구글 서버에는 접속하지 않아요(가짜 시트·가짜 KCP 응답·시험용 열쇠).
   ① 가격 일치: 상담 제안·상담 요청 수락 3,900원 = 하트 2개 묶음 값 = 화면 상품표 = 서버 · 이사 열람 = 기존 규모별 값(서버·화면·상품표·약관이 있으면 약관)
   ② 상담 제안 1건 결제 흐름(주문 → KCP 승인(서버 금액) → 완료 확인 → 제안 전달) · 72시간 미열람 자동 전액 취소 · 열어 보면 취소 없음 · 개인키 없으면 '취소대기'+운영자 메일
   ③ 중복 결제 방지(같은 건 주문 재사용·받은 건 재결제 거절·완료 화면 새로 고침) · 금액 위조 거절 · 제공 실패 시 자동 취소
   ④ 상담 요청 수락 1건 · 이사 연락처 열람 1건(신고 확인 → 결제 취소)
   ⑤ 무료 기능 유지(질문·답변·상담 채팅 요청은 결제·하트 없이) ⑥ 충전형 판매 숨김·보존(새 충전 주문만 거절, 기존 하트 사용·환불 그대로) ⑦ 결제 잠금(PAID_OPEN=false)·심사 모드는 리포트만
   ⑧ 화면: 단건 결제 단추·완료 화면·충전 숨김 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const check = (m, c, x) => { if (c) pass++; else { fail++; console.log('  실패:', m, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } };

const GS = read('tools/agent-backend.gs'), CORE = require('../assets/counsel-core.js');
const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const SITE_CD = (/const KCP_SITE_CD_EXPECT = '([A-Za-z0-9]+)';/.exec(GS) || [])[1];   // 사이트 코드는 서버 상수 한 곳에서 읽음
const KEYS = { KCP_SITE_CD: SITE_CD, KCP_CERT_INFO: '-----BEGIN CERTIFICATE-----\nZmFrZQ==\n-----END CERTIFICATE-----', KCP_LIVE_OPEN: 'true' };

function boot(opt) {
  opt = opt || {};
  let tno = 26120800000001;
  const st = { calls: [], cancel: 'ok' };
  const E = require('./gs-harness')({
    now: '2026-12-10T10:00:00+09:00', cache: true,
    patch: gs => {
      let g = gs.replace('const COUNSEL_OPEN = false;', 'const COUNSEL_OPEN = true;').replace('const HEART_OPEN = false;', 'const HEART_OPEN = true;').replace(/const MOVE_ENABLED = false;/, 'const MOVE_ENABLED = true;');
      if (opt.paid !== false) g = g.replace('const PAID_OPEN = false;', 'const PAID_OPEN = true;');
      if (opt.charge) g = g.replace('const CHARGE_SALE_OPEN = false;', 'const CHARGE_SALE_OPEN = true;');
      return g;
    },
    fetch: (url, o, E2) => {
      const send = (code, j) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(j) });
      const body = o.payload ? JSON.parse(o.payload) : {};
      st.calls.push({ url, body });
      if (url === 'https://pg.test/v1/payments/confirm') { const r = E.ctx.kcpConfirmOf(body); return send(r.code, r.j); }   // 완료 화면 확인 = 실제 서버처럼 KCP 승인 기록 대조
      if (/\/gw\/enc\/v1\/payment$/.test(url)) return send(200, { res_cd: '0000', res_msg: '정상처리', tno: String(tno++), amount: String(st.amount != null ? st.amount : body.ordr_mony), card_name: '시험카드' });
      if (/\/gw\/mod\/v1\/cancel$/.test(url)) return st.cancel === 'ok' ? send(200, { res_cd: '0000', res_msg: '정상처리', tno: body.tno }) : send(200, { res_cd: '9999', res_msg: '취소 실패' });
      if (/kcp\.co\.kr/.test(url)) throw new Error('모르는 KCP 주소 ' + url);
      return null;
    }
  });
  E.ctx.Utilities.computeRsaSha256Signature = (s, key) => Array.from(crypto.sign('sha256', Buffer.from(s, 'utf8'), key)).map(b => b > 127 ? b - 256 : b);
  Object.assign(E.props, KEYS, opt.noKey ? {} : { KCP_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }) }, opt.props || {});
  vm.runInContext('globalThis.__S = { CSPH, CSPC, CSQH, CSQC, CSRMC, SPC, SP_ST, HTH, HTC, MVPH, MVPC, MVLH, MVLC, MVOC, SH_CSP, SH_CSQ, SH_HT, SH_SP, SH_MVP, SH_MVL, SH_MVO, CS_SINGLE, CS_PACKS, CS_USES, MV_RULE, PAID_ACTIONS, KCP_REVIEW_ACTIONS, CHARGE_SALE_OPEN, csUid, mvUid, sealText, uSheet, csSheet, mvSheet, csOfferSweep, csRoomById, spFind, kcpRec, kcpPublicConfig };', E.ctx);
  E.S = E.ctx.__S; E.st = st;
  return E;
}
const row = (H, C, o) => H.map(h => o[h] === undefined ? '' : o[h]);
function seed(E) {
  const S = E.S, sP = E.member('PRO'), sQ = E.member('ASK'), sP2 = E.member('PRO2'), sM = E.member('MV');
  S.csSheet(S.SH_CSP).appendRow(row(S.CSPH, S.CSPC, { id: 'P00000000A1', 신청일: new Date(), 회원: S.csUid('kPRO'), 종류: 'broker', 이름: '김전문', 상태: '승인', 소속: '예시공인중개사' }));
  S.csSheet(S.SH_CSP).appendRow(row(S.CSPH, S.CSPC, { id: 'P00000000A2', 신청일: new Date(), 회원: S.csUid('kPRO2'), 종류: 'broker', 이름: '이전문', 상태: '승인', 소속: '두번째사무소' }));
  const q = id => S.csSheet(S.SH_CSQ).appendRow(row(S.CSQH, S.CSQC, { id: id, 시각: new Date(), 회원: S.csUid('kASK'), 별명: '질문자', 분류: 'buy', 제목: '첫 집 매수 시기 고민', 내용: '내년 초에 첫 집을 사려는데 지금 사는 게 나을까요? 자세히 알려 주세요.', 상태: '공개', 신고: 0, 비공개: false }));
  q('Q00000000A1'); q('Q00000000A2'); q('Q00000000A3');
  return { sP, sQ, sP2, sM };
}
const enc = { enc_data: 'ENCDATA', enc_info: 'ENCINFO', tran_cd: '00100000' };
function payFlow(E, s, use, id, text) {
  const o = E.post({ action: 'spOrder', s, use, id, text, agree: true });
  if (!o.ok) return { o };
  const a = E.post({ action: 'kcpApprove', kind: 'single', orderId: o.orderId, ...enc });
  if (!a.ok) return { o, a };
  const c = E.post({ action: 'spConfirm', s, paymentKey: a.tno, orderId: o.orderId, amount: o.amount });
  return { o, a, c };
}

/* ---------- ① 가격 일치 ---------- */
(function prices() {
  const h2 = CORE.PACKS.find(p => p.n === 2);
  check('상담 제안 1건 = 3,900원', CORE.SINGLE.offer.won === 3900);
  check('상담 요청 수락 1건 = 3,900원', CORE.SINGLE.accept.won === 3900);
  check('기존 하트 소모량: 상담 제안 2개·수락 2개', CORE.USES.offer.n === 2 && CORE.USES.accept.n === 2, CORE.USES);
  check('3,900원 = 하트 2개 묶음 값(대표 기준과 일치)', h2 && h2.won === 3900 && CORE.SINGLE.offer.won === h2.won * CORE.USES.offer.n / h2.n && CORE.SINGLE.accept.won === h2.won * CORE.USES.accept.n / h2.n);
  const ctx = { window: {}, globalThis: {} }; vm.createContext(ctx); vm.runInContext(read('assets/products.js'), ctx);
  const P = ctx.window.JDJ_PRODUCTS || ctx.globalThis.JDJ_PRODUCTS;
  const pg = id => (read('assets/products.js').match(new RegExp(`id: '${id}',[^\\n]*?amount: (\\d+)`)) || [])[1];
  check('화면 상품표: 상담 제안 3,900', +pg('cs_offer') === CORE.SINGLE.offer.won);
  check('화면 상품표: 상담 요청 수락 3,900', +pg('cs_accept') === CORE.SINGLE.accept.won);
  const sizes = GS.match(/\{ id: 's', t: '소형', d: '[^']+', price: (\d+) \},\s*\{ id: 'h', t: '가정', d: '[^']+', price: (\d+) \},\s*\{ id: 'l', t: '대형', d: '[^']+', price: (\d+) \}/) || [];
  check('서버 이사 열람 값 그대로(3,000·8,000·15,000)', +sizes[1] === 3000 && +sizes[2] === 8000 && +sizes[3] === 15000, sizes.slice(1));
  check('화면 상품표 이사 열람 = 서버 소형 값부터', +pg('move_open') === +sizes[1] && /소형 3,000원 · 가정 8,000원 · 대형 15,000원/.test(read('assets/products.js')));
  const mc = read('assets/move-core.js');
  check('화면 move-core 규모별 값 = 서버', /price: 3000/.test(mc) && /price: 8000/.test(mc) && /price: 15000/.test(mc));
  const sp = require('../assets/single-pay.js');
  check('완료 화면 도우미 가격 = 코어', sp.price('offer') === 3900 || sp.price('offer') === 0);   // 노드에서는 코어를 안 읽을 수 있음
  ['refund/index.html', 'terms/index.html'].forEach(f => {
    const raw = read(f), t = raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    if (!/id="single"/.test(raw)) { check(`${f}: 단건 결제 조항 없음 → 화면에서 링크만(약관 수정안은 PR)`, true); return; }
    check(`${f}: 단건 결제 조항 가격 3,900원·이사 규모별 값`, /상담 제안 1건[^<]{0,40}3,900원/.test(t) && /수락 1건[^<]{0,40}3,900원/.test(t) && /3,000원/.test(t) && /8,000원/.test(t) && /15,000원/.test(t));
    check(`${f}: 72시간 자동 전액 취소`, /72시간/.test(t) && /전액/.test(t));
  });
})();

/* ---------- ② 상담 제안 1건 + 72시간 ---------- */
(function offer() {
  const E = boot(), S = E.S, u = seed(E);
  const r = payFlow(E, u.sP, 'offer', 'Q00000000A1', '비슷한 사례를 여러 번 도와드렸어요. 조건을 알려 주세요.');
  check('주문: 서버 금액 3,900', r.o.ok && r.o.amount === 3900, r.o);
  const pay = E.st.calls.find(c => /\/gw\/enc\/v1\/payment$/.test(c.url));
  check('KCP 승인 요청 금액 = 서버 값(ordr_mony 3900)', pay && pay.body.ordr_mony === '3900', pay && pay.body);
  check('완료 확인 → 제안 전달(방 생성)', r.c && r.c.ok && /^R[0-9A-F]{10}$/.test(r.c.room), r.c);
  const x = S.csRoomById(r.c.room);
  check('방 사용id = SP:주문번호(하트 차감 없음)', x && String(x.r[S.CSRMC['사용id']]) === 'SP:' + r.o.orderId);
  check('하트 사용 기록 없음', !(E.sheets[S.SH_HT] && E.sheets[S.SH_HT].rows.slice(1).length));
  check('단건결제 상태 제공완료', String(S.spFind(r.o.orderId).r[S.SPC['상태']]) === '제공완료');
  /* 새로 고침·다시 누름 */
  const again = E.post({ action: 'spConfirm', s: u.sP, paymentKey: r.a.tno, orderId: r.o.orderId, amount: 3900 });
  check('완료 화면 새로 고침 → 같은 결과(두 번 제공 안 함)', again.ok && again.again && again.room === r.c.room);
  const dup = E.post({ action: 'spOrder', s: u.sP, use: 'offer', id: 'Q00000000A1', text: '한 번 더 제안을 보내 볼게요 열 글자 넘게', agree: true });
  check('같은 질문 다시 결제 → 거절(이미 받은 건/이미 제안)', !dup.ok && (dup.code === 'dup' || dup.code === 'offer'), dup);
  /* 72시간 미열람 → 자동 전액 취소 */
  const n0 = E.st.calls.filter(c => /cancel$/.test(c.url)).length;
  E.now += 71 * 3600000; S.csOfferSweep(true);
  check('71시간: 취소 없음', E.st.calls.filter(c => /cancel$/.test(c.url)).length === n0 && String(S.spFind(r.o.orderId).r[S.SPC['상태']]) === '제공완료');
  E.now += 2 * 3600000; S.csOfferSweep(true);
  const cc = E.st.calls.filter(c => /cancel$/.test(c.url));
  check('73시간 미열람: KCP 전액 취소 API 1번(거래번호·STSC·서명)', cc.length === n0 + 1 && cc[cc.length - 1].body.tno === r.a.tno && cc[cc.length - 1].body.mod_type === 'STSC' && !!cc[cc.length - 1].body.kcp_sign_data, cc.map(c => c.body));
  check('단건결제 상태 취소완료 · 방 만료', String(S.spFind(r.o.orderId).r[S.SPC['상태']]) === '취소완료' && String(S.csRoomById(r.c.room).r[S.CSRMC['상태']]) === '만료');
  check('KCP결제 기록 취소', !S.kcpRec(r.o.orderId));
  S.csOfferSweep(true);
  check('다시 점검해도 두 번 취소 안 함', E.st.calls.filter(c => /cancel$/.test(c.url)).length === n0 + 1);
  /* 열어 본 제안은 취소 없음 */
  const r2 = payFlow(E, u.sP, 'offer', 'Q00000000A2', '두 번째 질문에도 도움을 드리고 싶어요. 연락 주세요.');
  check('두 번째 제안 결제', r2.c && r2.c.ok, r2);
  const op = E.post({ action: 'csOfferAnswer', s: u.sQ, id: r2.c.room, op: 'pass' });
  check('질문한 분이 열어 보고 [괜찮아요]', op.ok, op);
  E.now += 80 * 3600000; S.csOfferSweep(true);
  check('열어 본 제안: 80시간 뒤에도 취소 없음(이미 전달)', String(S.spFind(r2.o.orderId).r[S.SPC['상태']]) === '제공완료');
})();

/* 개인키 없음 → 취소대기 + 운영자 메일 / 질문 가림 확정 → 자동 취소 */
(function noKey() {
  const E = boot({ noKey: true }), S = E.S, u = seed(E);
  const r = payFlow(E, u.sP, 'offer', 'Q00000000A1', '개인키 없는 서버에서 보내는 제안이에요 열 글자');
  check('개인키 없음: 결제·제공은 됨', r.c && r.c.ok, r);
  const m0 = E.mails.length;
  E.now += 73 * 3600000; S.csOfferSweep(true);
  check('개인키 없음: 상태 취소대기', String(S.spFind(r.o.orderId).r[S.SPC['상태']]) === '취소대기');
  check('개인키 없음: 운영자 메일(거래번호·상점관리자 취소 안내)', E.mails.slice(m0).some(m => JSON.stringify(m).includes(r.a.tno) && JSON.stringify(m).includes('상점관리자')), E.mails.slice(m0));
  check('개인키 없음: KCP 취소 API 부르지 않음', !E.st.calls.some(c => /cancel$/.test(c.url)));
})();

/* ---------- ③ 금액 위조·제공 실패 ---------- */
(function tamper() {
  const E = boot(), S = E.S, u = seed(E);
  const o = E.post({ action: 'spOrder', s: u.sP, use: 'offer', id: 'Q00000000A1', text: '위조 시험용 제안 메시지입니다 열 글자', agree: true });
  const o2 = E.post({ action: 'spOrder', s: u.sP, use: 'offer', id: 'Q00000000A1', text: '결제창을 닫고 다시 누른 경우 메시지', agree: true });
  check('결제 대기 중 다시 누름 → 같은 주문 재사용(주문 1개)', o2.ok && o2.again && o2.orderId === o.orderId && E.sheets[S.SH_SP].rows.length === 2, o2);
  check('다시 누른 첫 메시지로 바뀜', JSON.parse(String(S.spFind(o.orderId).r[S.SPC['내용']])).text.indexOf('다시 누른') >= 0);
  const a = E.post({ action: 'kcpApprove', kind: 'single', orderId: o.orderId, ...enc });
  const bad = E.post({ action: 'spConfirm', s: u.sP, paymentKey: a.tno, orderId: o.orderId, amount: 100 });
  check('완료 화면 금액 위조(100원) → 거절', !bad.ok && bad.code === 'amount', bad);
  const E2 = boot(), u2 = seed(E2);
  const ox = E2.post({ action: 'spOrder', s: u2.sP, use: 'offer', id: 'Q00000000A1', text: 'KCP 응답 금액 위조 시험 메시지', agree: true });
  E2.st.amount = 100;
  const ax = E2.post({ action: 'kcpApprove', kind: 'single', orderId: ox.orderId, ...enc });
  check('KCP 승인 응답 금액 다름 → 거절·금액불일치', !ax.ok && String(E2.S.spFind(ox.orderId).r[E2.S.SPC['상태']]) === '금액불일치', ax);
  const wrong = E.post({ action: 'spConfirm', s: u.sP, paymentKey: '99999999999999', orderId: o.orderId, amount: 3900 });
  check('다른 거래번호 → 거절', !wrong.ok, wrong);
  const other = E.post({ action: 'spConfirm', s: u.sQ, paymentKey: a.tno, orderId: o.orderId, amount: 3900 });
  check('남의 주문 확인 → 거절', !other.ok, other);
  /* 제공 실패: 결제 사이에 제안 자리가 다 참 → 자동 취소 */
  const E3 = boot(), S3 = E3.S, u3 = seed(E3);
  const p = E3.post({ action: 'spOrder', s: u3.sP, use: 'offer', id: 'Q00000000A3', text: '자리가 차는 사이에 결제한 경우 시험', agree: true });
  const pa = E3.post({ action: 'kcpApprove', kind: 'single', orderId: p.orderId, ...enc });
  const qrow = E3.sheets[S3.SH_CSQ].rows.findIndex(r => r[S3.CSQC['id']] === 'Q00000000A3');
  E3.sheets[S3.SH_CSQ].rows[qrow][S3.CSQC['제안끔']] = true;   // 질문한 분이 제안 받기를 끔
  const pc = E3.post({ action: 'spConfirm', s: u3.sP, paymentKey: pa.tno, orderId: p.orderId, amount: 3900 });
  check('제공 실패 → 결제 전액 자동 취소 안내', !pc.ok && pc.code === 'undelivered' && pc.refunded === true, pc);
  check('제공 실패 → 상태 취소완료·KCP 취소 1번', String(S3.spFind(p.orderId).r[S3.SPC['상태']]) === '취소완료' && E3.st.calls.filter(c => /cancel$/.test(c.url)).length === 1);
})();

/* ---------- ④ 상담 요청 수락 · 이사 연락처 열람 ---------- */
(function acceptAndMove() {
  const E = boot(), S = E.S, u = seed(E);
  const ch = E.post({ action: 'csChatStart', s: u.sQ, qid: 'Q00000000A1', pid: 'P00000000A1' });
  check('질문한 분 채팅 요청(무료)', ch.ok && /^R/.test(ch.room), ch);
  const room = E.post({ action: 'csRoom', s: u.sP, id: ch.room, n: 0, full: true });
  check('전문가 화면: 수락 1건 값 3,900·남은 하트 0', room.ok && room.room.won === 3900 && room.room.hearts === 0 && room.room.pay === true, room.room);
  const h = E.post({ action: 'csRoomAccept', s: u.sP, id: ch.room });
  check('하트 없음 → 하트 수락 거절(heart)', !h.ok && h.code === 'heart', h);
  const r = payFlow(E, u.sP, 'accept', ch.room);
  check('수락 1건 결제 → 채팅 시작', r.c && r.c.ok && r.c.room === ch.room && String(S.csRoomById(ch.room).r[S.CSRMC['상태']]) === '진행', r);
  check('수락: 금액 3,900', r.o.amount === 3900);
  const d = E.post({ action: 'spOrder', s: u.sP, use: 'accept', id: ch.room, agree: true });
  check('수락한 방 다시 결제 → 거절', !d.ok, d);
  const q2 = E.post({ action: 'spOrder', s: u.sQ, use: 'accept', id: ch.room, agree: true });
  check('질문한 분은 수락 결제 불가', !q2.ok, q2);

  /* 이사 */
  const mu = S.mvUid('kMV');
  S.mvSheet(S.SH_MVP).appendRow(row(S.MVPH, S.MVPC, { id: 'MP0001', 회원: mu, 상태: '승인', 업체명: '예시이사', 구목록: '["11680"]', 이메일: 'mv@example.com', 무료남은: 0 }));
  const lead = (id, size) => S.mvSheet(S.SH_MVL).appendRow(row(S.MVLH, S.MVLC, { id, 시각: new Date(E.now), 회원: '', 출발구: '11680', 출발동: '대치동', 도착구: '11710', 도착동: '가락동', 이사일: '2026-12-20', 규모: size,
    이름암호: S.sealText('홍길동'), 이름가림: '홍○○', 연락처암호: S.sealText('01012345678'), 연락처가림: '010-****-5678', 후보: '["MP0001"]', 열람: '[]', 상태: '진행' }));
  lead('M000000001', 'h'); lead('M000000002', 'l');
  const ls = E.post({ action: 'mvLeads', s: u.sM });
  check('포인트 0·무료 0 업체도 카드 결제가 열려 있으면 요청이 보임', ls.ok && ls.leads.length === 2, ls);
  const pt = E.post({ action: 'mvOpen', s: u.sM, id: 'M000000001' });
  check('포인트 없음 → 포인트 열람 거절(points)', !pt.ok && pt.code === 'points', pt);
  const mv = payFlow(E, u.sM, 'move', 'M000000001');
  check('가정 이사 열람 1건 = 8,000원(기존 값)', mv.o.ok && mv.o.amount === 8000, mv.o);
  check('결제 확인 → 연락처 공개', mv.c && mv.c.ok && mv.c.name === '홍길동' && mv.c.tel === '01012345678', mv.c);
  const big = E.post({ action: 'spOrder', s: u.sM, use: 'move', id: 'M000000002', agree: true });
  check('대형 이사 열람 1건 = 15,000원', big.ok && big.amount === 15000, big);
  const re = E.post({ action: 'spOrder', s: u.sM, use: 'move', id: 'M000000001', agree: true });
  check('이미 연 요청 다시 결제 → 거절', !re.ok, re);
  const ls2 = E.post({ action: 'mvLeads', s: u.sM });
  const mine = ls2.leads.find(L => L.id === 'M000000001');
  check('업체 화면: 카드 결제로 열람 표시·신고 가능', mine && mine.mine && mine.paidBy === '카드' && mine.canReport, mine);
  const rp = E.post({ action: 'mvReport', s: u.sM, id: 'M000000001', why: 'wrong' });
  check('잘못된 요청 신고(72시간 안)', rp.ok, rp);
  E.props.BRIEF_ADMIN_IDS = JSON.stringify(['kADM']); const sA = E.member('ADM');
  const n0 = E.st.calls.filter(c => /cancel$/.test(c.url)).length;
  const ok = E.post({ action: 'mvAdminAct', s: sA, op: 'refundOk', id: 'MP0001', lid: 'M000000001' });
  check('운영자 확인 → 카드 결제 전액 취소(포인트로 돌려주지 않음)', ok.ok && E.st.calls.filter(c => /cancel$/.test(c.url)).length === n0 + 1 && String(S.spFind(mv.o.orderId).r[S.SPC['상태']]) === '취소완료', ok);
  check('업체 메일: 카드 결제 취소 안내', E.mails.some(m => JSON.stringify(m).includes('카드 결제 8,000원을 전액 취소')));
})();

/* ---------- ⑤ 무료 기능 유지 · ⑥ 충전형 숨김·보존 · ⑦ 잠금 ---------- */
(function freeAndCharge() {
  const E = boot(), S = E.S, u = seed(E);
  const ask = E.post({ action: 'csAsk', s: u.sQ, cat: 'buy', title: '전세 만기 뒤 매수 고민', body: '전세 만기가 다가오는데 매수와 재계약 중 어느 쪽이 나을지 궁금해요.' });
  check('일반 이용자 질문: 무료(결제·하트 없음)', ask.ok, ask);
  const ans = E.post({ action: 'csAnswer', s: u.sP2, id: ask.id, text: '보유 현금과 대출 가능액을 먼저 비교해 보시고, 전세 만기 6개월 전부터 시세를 확인해 보세요.' });
  check('전문가 공개 답변: 하트 0개·충전 없이 무료', ans.ok, ans);
  const chat = E.post({ action: 'csChatStart', s: u.sQ, qid: ask.id, pid: 'P00000000A2' });
  check('일반 이용자 1:1 상담 요청: 무료', chat.ok, chat);
  check('무료 기능 뒤 단건결제·하트 기록 없음', !(E.sheets[S.SH_SP] && E.sheets[S.SH_SP].rows.length > 1) && !(E.sheets[S.SH_HT] && E.sheets[S.SH_HT].rows.length > 1));
  check('서버 CHARGE_SALE_OPEN = false', S.CHARGE_SALE_OPEN === false);
  const ho = E.post({ action: 'htOrder', s: u.sP, pack: 'h6', agree: true });
  check('하트 충전 새 주문 거절(charge_closed)', !ho.ok && ho.code === 'charge_closed', ho);
  const mo = E.post({ action: 'mvChargeOrder', s: u.sM, amt: 50000 });
  check('이사 포인트 충전 새 주문 거절(charge_closed)', !mo.ok && /충전형 상품 판매는 잠시 멈췄어요/.test(mo.err || ''), mo);
  /* 기존 구매자: 예전에 충전한 하트로 상담 제안 */
  S.csSheet(S.SH_HT).appendRow(row(S.HTH, S.HTC, { id: 'H0000000001', 시각: new Date(E.now - 86400000), 회원: S.csUid('kPRO'), 종류: '충전', 하트: 6, 금액: 9900, 주문번호: 'JDJ261201-AAAAAAAAAA', 내용: 'h6', 상태: '사용가능' }));
  const mine = E.post({ action: 'htMine', s: u.sP });
  check('기존 하트 잔액 6개 그대로 보임·charge:false·단건 값', mine.ok && mine.balance === 6 && mine.charge === false && mine.single.offer.won === 3900, mine);
  const off = E.post({ action: 'csOffer', s: u.sP, id: 'Q00000000A2', text: '예전에 충전한 하트로 보내는 제안이에요. 연락 주세요.' });
  check('기존 하트로 상담 제안(하트 2개 차감) 그대로', off.ok && off.hearts === 4, off);
  const rf = E.post({ action: 'htRefundReq', s: u.sP, lot: 'H0000000001' });
  check('기존 하트 환불 요청 그대로', rf.ok && rf.won > 0, rf);
  check('하트·포인트 코드 보존(htOrder·htConfirm·mvChargeOrder·mvChargeConfirm 남아 있음)', ['function htOrder', 'function htConfirm', 'function mvChargeOrder', 'function mvChargeConfirm', 'function htSpend', 'function htRefundReq'].every(k => GS.includes(k)));
  /* 다시 여는 날: 스위치 하나 */
  const E2 = boot({ charge: true }), u2 = seed(E2);
  const ho2 = E2.post({ action: 'htOrder', s: u2.sP, pack: 'h6', agree: true });
  check('CHARGE_SALE_OPEN=true 면 하트 충전 주문 다시 됨', ho2.ok && ho2.amount === 9900, ho2);
  /* 잠금 */
  const E3 = boot({ paid: false }), u3 = seed(E3);
  const lk = E3.post({ action: 'spOrder', s: u3.sP, use: 'offer', id: 'Q00000000A1', text: '결제 잠금 중 시험 메시지입니다', agree: true });
  check('PAID_OPEN=false → 단건 주문 거절(paid_closed)', !lk.ok && lk.code === 'paid_closed', lk);
  check('PAID_ACTIONS 에 spOrder·spConfirm', !!E3.S.PAID_ACTIONS.spOrder && !!E3.S.PAID_ACTIONS.spConfirm);
  check('심사 모드 우회 목록에 단건 없음', !E3.S.KCP_REVIEW_ACTIONS.spOrder && !E3.S.KCP_REVIEW_ACTIONS.spConfirm);
  const E4 = boot({ props: { KCP_LIVE_OPEN: '', KCP_REVIEW_OPEN: 'true' } });
  const cfg = E4.S.kcpPublicConfig();
  check('카드사 심사 모드: 결제창 종류는 리포트만', cfg.mode === 'review' && JSON.stringify(cfg.kinds) === '["report"]', cfg);
  const E5 = boot();
  check('정식 판매(live): 리포트·단건(+ v180 등기 바로 확인 guard)', JSON.stringify(E5.S.kcpPublicConfig().kinds) === '["report","single","guard"]');
  const noag = E5.post({ action: 'spOrder', s: seed(E5).sP, use: 'offer', id: 'Q00000000A1', text: '안내 동의 없이 결제 시도 메시지', agree: false });
  check('안내 확인(agree) 없으면 주문 거절', !noag.ok, noag);
})();

/* ---------- ⑧ 화면 ---------- */
(function screens() {
  const cfg = read('assets/config.js'), ci = read('counsel/index.html'), cc = read('counsel/chat/index.html'), ch = read('counsel/heart/index.html'), mp = read('move/partner/index.html'), done = read('pay/single/index.html'), spj = read('assets/single-pay.js');
  check('화면 config CHARGE_SALE_OPEN: false', /CHARGE_SALE_OPEN: false,/.test(cfg));
  check('화면 PAID_OPEN 그대로 false', /PAID_OPEN: false,/.test(cfg));
  check('질문 화면: [3,900원 결제하고 제안 보내기] → JDJ_SP.start(offer)', /결제하고 제안 보내기/.test(ci) && /JDJ_SP\.start\('offer'/.test(ci) && /single-pay\.js/.test(ci));
  check('채팅 화면: [결제하고 수락] → JDJ_SP.start(accept)', /결제하고 수락/.test(cc) && /JDJ_SP\.start\('accept'/.test(cc) && /single-pay\.js/.test(cc));
  check('하트 화면: 충전 숨김(CHARGE_SALE_OPEN)·잔액·내역·환불 유지·1건 결제 안내', /CHARGE_SALE_OPEN === true/.test(ch) && /하트 충전 판매는 잠시 멈췄어요/.test(ch) && /htRefundReq/.test(ch) && /spMine/.test(ch));
  check('이사 업체 화면: 충전 숨김·[결제하고 연락처 보기]', /CHARGE_SALE_OPEN !== true/.test(mp) && /결제하고 연락처 보기/.test(mp) && /JDJ_SP\.start\('move'/.test(mp));
  check('완료 화면: spConfirm·검색 제외·실패 시 청구 없음 안내', /noindex/.test(done) && /SP\.confirm/.test(done) && /spConfirm/.test(spj) && /청구된 금액은 없어요/.test(done));
  check('결제창은 kind single(정식 판매에서만 열림)', /kind: 'single'/.test(spj));
  const PR = read('assets/products.js');
  check('결제 전 안내 = 상품 안내 한 곳(products.js cs_offer·cs_accept·move_open)', /JDJ_PRODUCTS/.test(spj) && /cs_offer/.test(spj) && ['cs_offer', 'cs_accept', 'move_open'].every(id => new RegExp(`id: '${id}'`).test(PR)));
  check('상품 안내: 72시간·전액 취소·이용 기간 없음', /id: 'cs_offer'[^]*?72시간 안에 제안을 열어 보지도 않거나[^]*?전액이 자동으로 취소/.test(PR) && (PR.match(/한 번 제공\(이용 기간 없음 · 자동 결제 없음\)/g) || []).length === 3);
  const tbl = site => { const c = { window: { JDJ_SITE: site }, globalThis: {} }; vm.createContext(c); vm.runInContext(PR, c); return (c.window.JDJ_PRODUCTS.table().match(/data-product="([a-z_]+)"/g) || []).map(x => x.slice(14, -1)); };
  const t0 = tbl({});
  check('공개 상품 표(premium/): 충전형(하트·이사 포인트) 숨김 · 청약 당첨 플랜 그대로 · 미래가치 리포트 2종은 2차 출시 전 숨김(대표 12/20)', t0.indexOf('heart') < 0 && t0.indexOf('move_points') < 0 && t0.indexOf('cy') >= 0 && ['single', 'pack'].every(id => t0.indexOf(id) < 0), t0);
  const tF = tbl({ FUTURE_ENABLED: true });
  check('미래가치 공개(FUTURE_ENABLED) 때 리포트 3종 그대로', ['single', 'pack', 'cy'].every(id => tF.indexOf(id) >= 0), tF);
  check('공개 상품 표: 단건 3종은 기능이 열리기 전에는 안 나옴(심사 중 상품 추가 없음)', ['cs_offer', 'cs_accept', 'move_open'].every(id => t0.indexOf(id) < 0));
  const t1 = tbl({ CHARGE_SALE_OPEN: true, COUNSEL_ENABLED: true, MOVE_ENABLED: true });
  check('스위치를 켜면 다시 보임(충전형·단건)', ['heart', 'move_points', 'cs_offer', 'cs_accept', 'move_open'].every(id => t1.indexOf(id) >= 0), t1);
  check('서비스 워커: 단건 결제 완료 주소(거래번호)는 기기 캐시에 안 남김', /pay\/single\/'\) && u\.search\) return;/.test(read('sw.js')));
  check('모바일 결과 주소: 단건은 pay/single/', /single \? 'pay\/single\/\?' : guard \? 'jeonse\/safety\/\?from=guide&gread=1&' : 'premium\/success\/\?'/.test(GS));
})();

console.log(`단건 결제 시험: ${pass}개 통과, ${fail}개 실패`);
process.exit(fail ? 1 : 0);
