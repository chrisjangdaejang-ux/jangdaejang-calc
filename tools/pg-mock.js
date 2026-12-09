/* 시험 전용: 서버(tools/agent-backend.gs)의 결제대행사 호출 pgCall·pgBill 을 가짜 주소(https://pg.test/…)로 보내는 함수로 바꿔 끼워요.
   실제 서버의 pgCall·pgBill 은 NHN KCP 연결 전이라 외부 호출 없이 '준비 중'으로 끝나요(tools/pg-kcp-only-test.js 가 확인).
   주문·금액 대조·지급·환불 흐름은 이 가짜 응답 위에서 검증해요(각 시험의 UrlFetchApp 흉내가 https://pg.test/ 주소를 받아 응답). */
'use strict';
const CALL = `function pgCall(path, payload, idem) {
  const opt = { method: payload ? 'post' : 'get', muteHttpExceptions: true, headers: {} };
  if (payload) { opt.contentType = 'application/json'; opt.payload = JSON.stringify(payload); }
  if (idem) opt.headers['Idempotency-Key'] = idem;
  const res = UrlFetchApp.fetch('https://pg.test/v1/payments/' + path, opt);
  let j = {}; try { j = JSON.parse(res.getContentText()); } catch (e) {}
  return { code: res.getResponseCode(), j: j };
}`;
const BILL = `function pgBill(path, body) {
  const r = UrlFetchApp.fetch('https://pg.test/v1/' + path, { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: {}, payload: JSON.stringify(body) });
  let j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) {}
  return { code: r.getResponseCode(), j: j };
}`;
module.exports = function pgMock(gs) {
  const a = gs.replace(/function pgCall\(path, payload, idem\) \{\n[^]*?\n\}\n/, CALL + '\n');
  const b = a.replace(/function pgBill\(path, body\) \{[^\n]*\}\n/, BILL + '\n');
  if (a === gs || b === a) throw new Error('pg-mock: 서버의 pgCall·pgBill 모양이 바뀌었어요 — tools/pg-mock.js 를 맞춰 주세요');
  return b;
};
