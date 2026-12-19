/* 등기 바로 확인(유료 열람 1,500원) 출시 차단 결함 5가지 재시험 — 실행: node tools/guard-p0-test.js
   engine #279 · #86 (ChatGPT 독립 QA 2026-12-19 02:35·02:46Z) 지적을 그대로 재현해요. 실제 결제·실제 업체 과금·실제 개인정보 없음
   (가짜 시트·가짜 NHN KCP·가짜 업체 응답, 이름·번호는 모두 지어낸 값).
   ① 업체 공식 응답 구조(parsedData.section_a·section_b·rank_no·received_date·rights_notes·cancelled)를 읽음 — 갑구 1·을구 근저당 4.8억이 빈 배열(=안전)로 나오지 않음
      · 모르는 구조·갑구 없음·금액 못 읽음 = '분석할 수 없음'(결과를 보여 주지 않고 결제 취소)
   ② 결제 취소가 실제 NHN KCP 취소 API 로 가고 결과를 확인 · 실패하면 '취소 대기' + 운영 알림 + 재시도 · 화면 문구가 실제 상태와 같음
   ③ 같은 주문은 업체 열람 요청 1번(두 번 누름·새로 고침·네트워크 재시도에도) — 업체 조회 번호로 다시 조회만
   ④ 비동기: 업체 처리 중이면 '조회 중'으로 바로 돌려주고 화면이 서버에 다시 물음(84초 걸려도 됨) · 너무 오래 걸리면 업체 취소 + 결제 취소
   ⑤ 열람(참고용)과 정식 발급을 문구로 구분 · 지금은 issueType '1'(열람)만
   ⑥ 안전 스위치 GUARD_ENABLED·PAID_OPEN 은 저장소에서 false 그대로 */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const check = (m, c, x) => { if (c) pass++; else { fail++; console.log('  실패:', m, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } };
const G = require('../assets/guard-core.js');
const GS = read('tools/agent-backend.gs');
const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const SITE_CD = (/const KCP_SITE_CD_EXPECT = '([A-Za-z0-9]+)';/.exec(GS) || [])[1];

/* 업체 공식 가이드 예시와 같은 모양의 합성 응답(이름·생년은 지어낸 값) */
const PD_OK = {
  title_section: [{ display_no: '1', cancelled: false, location_building: '가상시 가상구 가상동 1', building_details: '철근콘크리트조' }],
  section_a: [
    { rank_no: '1', purpose: '소유권보존', received_date: '2015년3월12일\n제4521호', cause: '', cancelled: false, rights_notes: '소유자 강가상 920208-2******\n' },
    { rank_no: '2', purpose: '소유권이전', received_date: '2020년6월3일\n제1234호', cause: '2020년5월1일\n매매', cancelled: false, rights_notes: '소유자 정허구 570518-1******\n매매금액 금850,000,000원' }
  ],
  section_b: [
    { rank_no: '1', purpose: '근저당권설정', cancelled: false, rights_notes: '채권최고액 금480,000,000원\n근저당권자 주식회사가상은행' },
    { rank_no: '2', purpose: '근저당권설정', cancelled: false, rights_notes: '채권최고액 금100,000,000원\n근저당권자 가상저축은행' },
    { rank_no: '3', purpose: '2번근저당권설정등기말소', cancelled: false, rights_notes: '' }
  ],
  summary_ownership: [{ name: '정허구', share: '1/1' }]
};
/* ChatGPT 재현 그대로: 갑구 1건 · 을구 근저당 4.8억 1건 */
const PD_CHATGPT = { section_a: [{ rank_no: '1', purpose: '소유권이전', received_date: '2021년1월5일\n제100호', cause: '2020년12월1일\n매매', cancelled: false, rights_notes: '소유자 이가짜 800101-1******' }],
  section_b: [{ rank_no: '1', purpose: '근저당권설정', cancelled: false, rights_notes: '채권최고액 금480,000,000원\n근저당권자 가상은행' }] };

function boot(o) {
  o = o || {};
  let tno = 26121900000001, qn = 0;
  const st = { kcp: [], dg: [], cancel: 'ok', inq: {}, mode: o.mode || 'done', pd: 'pd' in o ? o.pd : PD_OK, postFail: o.postFail || '', getN: 0 };
  const E = require('./gs-harness')({
    now: '2026-12-19T12:00:00+09:00', cache: true,
    patch: g => g.replace('const GUARD_ENABLED = false;', 'const GUARD_ENABLED = true;').replace('const PAID_OPEN = false;', 'const PAID_OPEN = true;'),
    fetch: (url, opt) => {
      const send = (code, j) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(j) });
      const body = opt.payload ? JSON.parse(opt.payload) : {};
      if (url === 'https://pg.test/v1/payments/confirm') { const r = E.ctx.kcpConfirmOf(body); return send(r.code, r.j); }   // 완료 화면 확인 = 실제 서버처럼 KCP 승인 기록 대조
      if (/pg\.test/.test(url)) { st.kcp.push({ url, body, fake: true }); return send(503, { code: 'PG_NOT_READY' }); }
      if (/\/gw\/enc\/v1\/payment$/.test(url)) { st.kcp.push({ k: 'approve', body }); return send(200, { res_cd: '0000', res_msg: '정상처리', tno: String(tno++), amount: String(body.ordr_mony), card_name: '시험카드' }); }
      if (/\/gw\/mod\/v1\/cancel$/.test(url)) { st.kcp.push({ k: 'cancel', body }); return st.cancel === 'ok' ? send(200, { res_cd: '0000', res_msg: '정상처리', tno: body.tno }) : send(200, { res_cd: '9999', res_msg: '취소 실패(시험)' }); }
      if (/kcp\.co\.kr/.test(url)) throw new Error('모르는 KCP 주소 ' + url);
      if (/^https:\/\/deunggigo\.kr\/api\/v1/.test(url)) {
        const p = url.replace('https://deunggigo.kr/api/v1', '');
        st.dg.push({ m: opt.method, p, body, h: opt.headers });
        if (opt.method === 'post' && p === '/inquiries') {
          if (st.postFail === 'net') throw new Error('네트워크 끊김(시험)');
          if (st.postFail === '402') return send(402, { error: '크레딧이 부족합니다.' });
          const id = 'INQ' + (++qn); st.inq[id] = { n: 0 };
          return send(200, { message: '등기부등본 조회를 시작합니다.', inquiry: { id, uniqueNumber: body.uniqueNo, issueType: body.issueType, status: st.mode === 'instant' ? 'completed' : 'pending', cost: 1190 } });
        }
        const m = /^\/inquiries\/(INQ\d+)(\/cancel)?$/.exec(p);
        if (m && m[2]) { st.inq[m[1]].cancelled = true; return send(202, { message: 'cancel_requested' }); }
        if (m && opt.method === 'get') {
          st.getN++; const q = st.inq[m[1]]; q.n++;
          let status = st.mode === 'failed' ? 'failed' : st.mode === 'slow' && q.n < (st.slowN || 3) ? 'processing' : st.mode === 'stuck' ? 'processing' : 'completed';
          if (q.cancelled) status = 'cancelled';
          return send(200, { inquiry: Object.assign({ id: m[1], uniqueNumber: '12345678901234', issueType: '1', status, cost: 1190, createdAt: '2026-12-19T03:00:00.000Z' },
            status === 'completed' ? { completedAt: '2026-12-19T03:01:24.000Z', parsedData: st.pd } : {}) });
        }
        return send(404, { error: 'not found' });
      }
      return null;
    }
  });
  E.ctx.Utilities.computeRsaSha256Signature = (s, key) => Array.from(crypto.sign('sha256', Buffer.from(s, 'utf8'), key)).map(b => b > 127 ? b - 256 : b);
  Object.assign(E.props, { KCP_SITE_CD: SITE_CD, KCP_CERT_INFO: '-----BEGIN CERTIFICATE-----\nZmFrZQ==\n-----END CERTIFICATE-----', KCP_LIVE_OPEN: 'true', DEUNGGIGO_API_KEY: 'dgg_test_fake' },
    o.noKey ? {} : { KCP_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }) });
  E.st = st;
  /* 손님 여정: 주문 → NHN KCP 승인(kind guard) → 완료 화면이 readRegistry */
  E.buy = () => {
    const ord = E.post({ action: 'guardOrder', product: 'read', items: [{ no: '1234-5678-901234' }], agree: true });
    if (!ord.ok) return { ord };
    const a = E.post({ action: 'kcpApprove', kind: 'guard', orderId: ord.orderId, enc_data: 'ENCDATA', enc_info: 'ENCINFO', tran_cd: '00100000' });
    return { ord, a, body: { action: 'readRegistry', paymentKey: a.tno, orderId: ord.orderId, amount: ord.amount } };
  };
  E.row = id => E.sheets['지킴이'].rows.find(r => r[1] === id);
  E.posts = () => E.st.dg.filter(c => c.m === 'post' && c.p === '/inquiries').length;
  E.cancels = () => E.st.kcp.filter(c => c.k === 'cancel').length;
  return E;
}

/* ---------- ① 공식 응답 구조 ---------- */
{
  const E = boot();
  const b = E.buy();
  check('준비: 1,500원 주문 → NHN KCP 승인(kind guard)', b.ord && b.ord.ok && b.ord.amount === 1500 && b.a && b.a.ok && b.a.amount === 1500, b);
  const r = E.post(b.body);
  check('① 공식 구조: 갑구 2줄·을구 3줄을 읽음(빈 배열 아님)', r.ok && r.reg && r.reg.gap.length === 2 && r.reg.eul.length === 3, r);
  const s = r.ok ? G.parseReg(r.reg) : {};
  check('① 근저당 4.8억 = 48,000만원 · 말소된 2번(1억)은 빼고 · 말소 등기 자체는 빚이 아님', s.senior === 48000 && s.liens && s.liens.length === 1, s);
  check('① 순위·접수일·원인·말소 여부를 옮김', r.ok && r.reg.gap[1].no === '2' && r.reg.gap[1].at === '2020-06-03' && r.reg.gap[1].cause === '매매' && r.reg.eul[1].cancelled === true && r.reg.eul[0].amount.replace(/,/g, '') === '480000000', r.reg);
  check('① 지금 집주인 = 마지막 소유권이전(이름 가림) · 날짜', s.owner === '정*구' && s.ownerAt === '2020-06-03', [s.owner, s.ownerAt]);
  check('① 권리자 이름 가림 · 은행은 그대로', r.ok && r.reg.eul[0].holder === '주식회사가상은행' && r.reg.gap[0].holder === '강*상', r.reg);
  check('① 결과에 생년월일·주민번호 앞자리·전체 이름 없음', r.ok && !/920208|570518|\d{6}-[\d*]{7}|강가상|정허구/.test(JSON.stringify(r)), r);
  check('① 기준일은 업체 완료 시각(한국 날짜)', r.ok && r.reg.asof === '2026-12-19', r.reg && r.reg.asof);
  check('① 시트에 이름·금액·생년 없음', !/정허구|강가상|480,000,000|570518/.test(JSON.stringify(E.sheets)));
}
{
  const E = boot({ pd: PD_CHATGPT });
  const r = E.post(E.buy().body);
  check('① ChatGPT 재현(갑구 1·을구 근저당 4.8억) → 빈 배열(안전)로 나오지 않음', r.ok && r.reg.gap.length === 1 && r.reg.eul.length === 1 && G.parseReg(r.reg).senior === 48000, r);
}
const unknown = [['모르는 구조(gapgu 등 옛 추측 이름)', { gapgu: [{ purpose: '소유권이전' }], eulgu: [] }], ['parsedData 없음', null], ['갑구 빈 배열', { section_a: [], section_b: [] }],
  ['을구 칸 자체가 없음', { section_a: PD_OK.section_a }], ['근저당인데 금액을 못 읽음', { section_a: PD_OK.section_a, section_b: [{ rank_no: '1', purpose: '근저당권설정', cancelled: false, rights_notes: '근저당권자 가상은행' }] }],
  ['줄에 등기 목적이 없음', { section_a: [{ rank_no: '1', rights_notes: '소유자 가상' }], section_b: [] }]];
unknown.forEach(([nm, pd]) => {
  const E = boot({ pd });
  const b = E.buy(), r = E.post(b.body);
  check(`① ${nm} → '분석할 수 없음'(ok 아님 · 결과 없음) · 결제 취소`, !r.ok && !r.reg && r.code === 'noparse' && r.refund === 'done' && /분석할 수 없/.test(r.err) && E.cancels() === 1, r);
});

/* ---------- ② 실제 취소 ---------- */
{
  const E = boot({ mode: 'failed' });
  const b = E.buy(), r = E.post(b.body);
  const c = E.st.kcp.find(x => x.k === 'cancel');
  check('② 업체 실패 → NHN KCP 취소 API 실제 호출(같은 거래번호 · 전액 STSC)', c && c.body.tno === b.a.tno && c.body.mod_type === 'STSC', E.st.kcp);
  check('② 취소 성공을 확인한 뒤에만 "취소했어요" · 상태 = 환불 완료', !r.ok && r.refund === 'done' && /취소했어요/.test(r.err) && E.row(b.ord.orderId)[10] === '등록 실패·환불', [r, E.row(b.ord.orderId)[10]]);
  check('② KCP결제 시트도 취소로', (E.sheets['KCP결제'] || { rows: [] }).rows.some(x => x[1] === b.ord.orderId && x[6] === '취소'));
  const r2 = E.post(b.body);
  check('② 다시 열어도 취소 다시 안 함 · 같은 안내', !r2.ok && r2.refund === 'done' && E.cancels() === 1, r2);
}
{
  const E = boot({ mode: 'failed' }); E.st.cancel = 'fail';
  const m0 = E.mails.length, b = E.buy(), r = E.post(b.body);
  check('② KCP 취소 실패 → "취소했어요"라고 하지 않음 · 취소 대기 안내', !r.ok && r.refund === 'wait' && !/취소했어요/.test(r.err) && /취소 대기/.test(r.err), r);
  check('② 주문 상태 = 취소 대기', E.row(b.ord.orderId)[10] === '취소 대기', E.row(b.ord.orderId)[10]);
  check('② 운영 알림: 메일 + 대표 휴대폰 알림 대기열(개인정보 없이 주문번호·금액)', E.mails.length > m0 && /취소/.test(E.props.OPS_ALERT_Q || '') && !/1234-5678-901234|12345678901234/.test(E.props.OPS_ALERT_Q || ''), [E.mails.length - m0, E.props.OPS_ALERT_Q]);
  E.st.cancel = 'ok'; E.now += 3600000;
  E.ctx.guardDaily();
  check('② 재시도(매일 확인 트리거): 취소 성공 → 환불 완료', E.row(b.ord.orderId)[10] === '등록 실패·환불' && E.cancels() === 2, [E.row(b.ord.orderId)[10], E.cancels()]);
  E.ctx.guardDaily();
  check('② 이미 취소된 건은 다시 취소하지 않음', E.cancels() === 2);
  const r3 = E.post(b.body);
  check('② 화면에서 다시 열면 실제 상태(취소 완료)', !r3.ok && r3.refund === 'done', r3);
}
{
  const E = boot({ mode: 'failed' }); E.st.cancel = 'fail';
  const b = E.buy(); E.post(b.body);
  E.st.cancel = 'ok'; E.now += 11 * 60000;
  const r = E.post(b.body);
  check('② 손님이 다시 열면(10분 뒤) 그 자리에서 취소 재시도 → 실제 상태', !r.ok && r.refund === 'done' && E.cancels() === 2, r);
}
{
  const E = boot({ mode: 'failed', noKey: true });
  const b = E.buy(), r = E.post(b.body);
  check('② KCP 개인키가 없으면(자동 취소 불가) 취소 대기 + 알림 · 거짓 "취소했어요" 없음', !r.ok && r.refund === 'wait' && !/취소했어요/.test(r.err) && E.row(b.ord.orderId)[10] === '취소 대기', r);
}
check('② 서버 어디에도 "결제는 자동으로 취소했어요"를 확인 없이 쓰지 않음(jgCancel 이 pgCall 취소를 부르지 않음)', !/pgCall\(encodeURIComponent\(paymentKey\) \+ '\/cancel'/.test(GS) && !/'등기부를 열지 못했어요\. 결제는 자동으로 취소했어요/.test(GS));

/* ---------- ③ 주문당 업체 요청 1번 ---------- */
{
  const E = boot();
  const b = E.buy();
  const r1 = E.post(b.body), r2 = E.post(b.body);
  check('③ 같은 주문 두 번(새로 고침) → 업체 열람 요청 1번 · 두 번째는 다시 조회만', r1.ok && r2.ok && E.posts() === 1 && G.parseReg(r2.reg).senior === 48000, [E.posts(), r2]);
  check('③ 업체 조회 번호를 시트에 저장(개인정보 아님)', E.row(b.ord.orderId)[16] === 'INQ1', E.row(b.ord.orderId)[16]);
  const r3 = E.post(b.body); E.post(b.body);
  check('③ 여러 번 열어도 업체 요청은 그대로 1번', E.posts() === 1 && (r3.ok || /이미/.test(r3.err)), r3);
}
{
  const E = boot({ mode: 'slow' }); E.st.slowN = 50;
  const b = E.buy();
  const p1 = E.post(b.body), p2 = E.post(b.body), p3 = E.post(b.body);
  check('③ 처리 중 두 번 누름·재시도 → 업체 요청 1번', p1.pending && p2.pending && p3.pending && E.posts() === 1, [p1, E.posts()]);
}
{
  const E = boot({ postFail: 'net' });
  const b = E.buy(), r1 = E.post(b.body);
  E.st.postFail = '';
  const r2 = E.post(b.body);
  check('③ 업체 요청 중 네트워크 끊김 → 다시 요청하지 않음(두 번 과금 방지) · 결제 취소', !r1.ok && !r2.ok && E.posts() === 1 && E.cancels() === 1 && r1.refund === 'done', [r1, r2, E.posts()]);
}
{
  const E = boot();
  const b = E.buy();
  E.post(Object.assign({}, b.body, { paymentKey: '99999999999999' }));
  check('③ 다른 결제 번호로는 업체 호출 없음', E.posts() === 0);
}

/* ---------- ④ 비동기 ---------- */
{
  const E = boot({ mode: 'slow' }); E.st.slowN = 6;
  const b = E.buy();
  const p = E.post(b.body);
  check('④ 업체 처리 중이면 바로 "조회 중"(오류·취소 아님) · 다시 물을 간격', p.ok && p.pending === true && p.retryMs >= 2000 && !p.reg && E.cancels() === 0, p);
  check('④ 한 번 요청에 업체 조회는 몇 번만(서버 오래 붙잡지 않음)', E.st.getN <= 3, E.st.getN);
  E.now += 84000;
  let r = p, n = 0;
  while (r.pending && n < 20) { r = E.post(b.body); n++; }
  check('④ 84초 뒤 완료 → 결과(추가 결제·추가 업체 요청 없음)', r.ok && r.reg && E.posts() === 1 && E.st.kcp.filter(x => x.k === 'approve').length === 1, [r, n]);
}
{
  const E = boot({ mode: 'stuck' });
  const b = E.buy(); E.post(b.body);
  E.now += 5 * 60000; const p = E.post(b.body);
  check('④ 5분까지는 계속 "조회 중"', p.pending === true && E.cancels() === 0, p);
  E.now += 11 * 60000; const r = E.post(b.body);
  check('④ 너무 오래(15분 넘게) 끝나지 않으면 업체 취소 요청 + 결제 취소 · 실제 상태 안내', !r.ok && r.refund === 'done' && E.st.dg.some(c => /\/inquiries\/INQ1\/cancel$/.test(c.p)) && E.cancels() === 1, [r, E.st.dg.map(c => c.p)]);
}
{
  const PG = read('jeonse/safety/index.html');
  check('④ 화면: "조회 중"이면 서버에 다시 물음(몇 분까지) · 새로 고침해도 이어서', /pending/.test(PG) && /retryMs/.test(PG) && /jdj_gread/.test(PG) && !/30초쯤 걸려요/.test(PG), '');
  check('④ 화면: 서버가 준 실제 상태 문구를 보여 줌("결제는 자동으로 취소돼요" 고정 문구 없음)', !/결제는 자동으로 취소돼요/.test(PG));
  check('④ 화면: 결제창에 kind guard 로(NHN KCP 결제 연결)', /JDJ_PAY\.open\(o, \{ kind: 'guard'/.test(PG));
}

/* ---------- ⑤ 열람 vs 발급 ---------- */
{
  const E = boot();
  const b = E.buy(); E.post(b.body);
  const q = E.st.dg.find(c => c.m === 'post' && c.p === '/inquiries');
  check('⑤ 업체 요청은 열람(issueType 1)만 · 고유번호 숫자만', q && q.body.issueType === '1' && q.body.uniqueNo === '12345678901234', q && q.body);
  check('⑤ 주문 이름에 "열람"', /열람/.test(b.ord.orderName), b.ord.orderName);
  const PG = read('jeonse/safety/index.html'), PR = read('assets/products.js');
  check('⑤ 화면: 열람용(참고용)이고 정식 발급본(제출용)이 아님을 밝힘', /열람/.test(PG) && /정식 발급/.test(PG) && /제출/.test(PG));
  check('⑤ 상품 안내: 열람(참고용) · 정식 발급 아님', /id: 'read'[^]*?열람[^]*?정식 발급/.test(PR));
}
{
  const E = boot();
  const c = E.post({ action: 'guardOrder', product: 'corp', items: [{ no: '1101111234567' }], agree: true });
  check('⑤ 법인등기 확인은 결과 구조 확인 전이라 판매하지 않음', !c.ok && c.code === 'soon', c);
}

/* ---------- ⑥ 안전 스위치 ---------- */
check('⑥ 저장소의 GUARD_ENABLED = false · PAID_OPEN = false 그대로', /const GUARD_ENABLED = false;/.test(GS) && /const PAID_OPEN = false;/.test(GS));
check('⑥ 업체 키·KCP 비밀값이 코드에 없음', !/dgg_(live|test)_[A-Za-z0-9]{6,}/.test(GS) && !/-----BEGIN PRIVATE KEY-----\n[A-Za-z0-9+/]{20}/.test(GS));
{
  const E = boot(); E.props.KCP_LIVE_OPEN = '';
  const ord = E.post({ action: 'guardOrder', product: 'read', items: [{ no: '1234-5678-901234' }], agree: true });
  const a = E.post({ action: 'kcpApprove', kind: 'guard', orderId: ord.orderId, enc_data: 'E', enc_info: 'I', tran_cd: '00100000' });
  check('⑥ 정식 판매(KCP_LIVE_OPEN) 전에는 지킴이 결제 승인 안 함', !a.ok && !E.st.kcp.some(x => x.k === 'approve'), a);
}

console.log(`\n등기 바로 확인 출시 차단 결함 재시험: ${pass}개 통과, ${fail}개 실패`);
process.exitCode = fail ? 1 : 0;
