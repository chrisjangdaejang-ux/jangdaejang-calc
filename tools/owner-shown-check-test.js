const assert = require('assert'); const { plan, verdict } = require('./owner-shown-check.js');
const M = 60000, T = 1e12, d = '2026-12-11', om = { v: 2, send: true, date: d, id: 'owner-20261211-v2', sha256: 'b' };
const st = l => ({ ok: true, ledger: l }); let n = 0; const t = (c, ok) => { assert.strictEqual(c.ok, ok, c.why); n++; };
t(plan(om, null, d, T, 600, T), false);                                         // 서버 확인 실패
t(plan(null, st([]), d, T, 8 * 60, 0), true);                                   // 09시 전 원고 없음
t(plan(null, st([]), d, T, 9 * 60 + 1, 0), false);                              // ① 09시 지나 원고 없음
t(plan({ ...om, date: '2026-12-10' }, st([]), d, T, 600, 0), false);            // ① 어제 원고만 있음
t(plan(om, st([]), d, T, 600, T - 10 * M), true);                               // 원고 올라온 지 10분, 발송 대기
t(plan(om, st([]), d, T, 600, T - 31 * M), false);                              // ① 원고 있는데 발송 기록 없음
t(plan(om, st([{ mid: om.id, msha: 'b', status: 'failed', at: T - 40 * M }]), d, T, 600, T - 50 * M), false);   // ② 실패 기록만
t(plan(om, st([{ mid: 'owner-20261211-v1', msha: 'a', shownSha: 'a', status: 'accepted', shown: T, at: T - 90 * M },
              { mid: om.id, msha: 'b', status: 'accepted', at: T - 31 * M }]), d, T, 600, T - 40 * M), false); // ③ 예전 원고만 표시
t(plan(om, st([{ mid: om.id, msha: 'b', status: 'accepted', at: T - 5 * M }]), d, T, 600, T - 10 * M), true);     // 접수 5분, 대기
t(plan(om, st([{ mid: om.id, msha: 'b', status: 'accepted', shown: T, shownSha: 'b', recv: T - 59 * M, at: T - 60 * M }]), d, T, 600, T - 70 * M), true); // 표시 확인 + 휴대폰 수신 확인(12/20 v185)
t(plan(om, st([{ mid: om.id, msha: 'b', status: 'accepted', shown: T, shownSha: 'b', at: T - 60 * M }]), d, T, 600, T - 70 * M), false); // 12/20: 화면 표시만 있고 휴대폰 수신 확인 없음 → 실패
t(plan(om, st([{ mid: om.id, msha: 'b', status: 'accepted', shown: T, shownSha: 'x', at: T - 60 * M }]), d, T, 600, T - 70 * M), false); // 다른 글이 표시됨
{ // 12/14 오표기 회귀: peek 는 시각(ms) — '가져간 횟수 1797204846569번'처럼 시각을 횟수로 쓰지 않음
  const P = 1797204846569, c = plan(om, st([{ mid: om.id, msha: 'b', status: 'accepted', peek: P, at: T - 40 * M }]), d, T, 600, T - 50 * M);
  t(c, false); assert.ok(!/횟수|1797204846569번/.test(c.why) && /08:34 KST/.test(c.why) && c.peekAt === P, c.why); n++;
  const z = plan(om, st([{ mid: om.id, msha: 'b', status: 'accepted', at: T - 40 * M }]), d, T, 600, T - 50 * M);
  t(z, false); assert.ok(/가져간 기록 없음/.test(z.why), z.why); n++; }
for (const peek of [0, T - M]) for (const shown of [0, T]) {
  const state = st([{ mid: om.id, msha: 'b', status: 'accepted', at: T - 5*M, peek, shown, shownSha: 'b' }]);
  state.log = [{mid: om.id, result: 'shown:pv', at: T}];
  const c = plan(om, state, d, T, 600, T - 10*M);
  t(c, true);
  assert.strictEqual(c.peekAt, peek);
  assert.strictEqual(c.why.includes('미리 보기'), !!shown);
  assert.strictEqual(c.why.includes('지정 기기 알림 원고 조회'), !!peek);
  assert.ok(c.why.includes('휴대폰 알림 수신 확인 대기'));   // 12/20 v185: 화면 표시와 휴대폰 수신은 따로
  state.log[0].mid = 'other';
  assert.ok(!plan(om, state, d, T, 600, T - 10*M).why.includes('미리 보기'));
}
console.log('owner-shown-check ' + n + '/' + n);
{ // 12/20 진단 출력: 주소·키는 나오지 않고 오늘 것만
  const { diag } = require('./owner-shown-check.js'); const T0 = Date.parse('2026-12-19T23:30:00Z');
  const L = diag({ ok: true, ledger: [{ day: '2026-12-20', at: T0, mid: 'owner-20261220-v1', status: 'accepted' }, { day: '2026-12-19', at: T0 - 864e5, mid: 'x', status: 'accepted' }], log: [{ at: T0, mid: 'owner-20261220-v1', result: 'sent:cf 1/2' }] },
    { ok: true, own: 2, noKey: 0, items: [{ id: 'abcdef0123456789abcdef0123456789', e: 'https://fcm.googleapis.com/fcm/send/SECRET', p: 'PKEY', a: 'AKEY' }] }, '2026-12-20');
  assert.strictEqual(L.length, 3); assert.ok(/08:30 owner-20261220-v1 accepted/.test(L[0]) && /sent:cf 1\/2/.test(L[1]) && /abcdef@fcm\.googleapis\.com/.test(L[2]), L.join('|'));
  assert.ok(!/SECRET|PKEY|AKEY|0123456789/.test(L.join('|'))); n++; }
{ /* 12/27 원고 부재 ↔ 표시 실패 구분(engine #132 8112644443 규칙 5) */
  const K = Date.parse('2026-12-11T00:10:00Z'), hold = { mid: 'premsg', at: Date.parse('2026-12-10T21:40:00Z'), result: 'hold:06:40 점검: 오늘 대표 원고(owner-msg.json)가 없거나 검사에 걸림(date)' };
  const pn = plan(null, st([]), d, K, 9 * 60 + 10, 0);
  assert.strictEqual(pn.ok, false); assert.strictEqual(pn.kind, 'no_msg'); n++;
  let v = verdict(pn, { ok: true, ledger: [], log: [hold] }, d);
  assert.strictEqual(v.code, 0, v.why); assert.ok(/원고 부재/.test(v.label) && /06:40/.test(v.why), v.why); n++;   // 서버가 보류를 기록 → 표시 실패로 세지 않음
  v = verdict(pn, { ok: true, ledger: [], log: [] }, d);
  assert.strictEqual(v.code, 1, v.why); assert.ok(/점검 기록도 없음/.test(v.why)); n++;   // 서버 점검 기록조차 없으면 서버 문제 → 실패
  v = verdict(pn, { ok: true, ledger: [], log: [{ ...hold, at: Date.parse('2026-12-09T21:40:00Z') }] }, d);
  assert.strictEqual(v.code, 1); n++;   // 어제 보류 기록은 오늘 것으로 안 침
  v = verdict(pn, { ok: true, ledger: [], log: [{ ...hold, result: 'gate:ok' }] }, d);
  assert.strictEqual(v.code, 1); n++;   // 보류가 아닌 기록은 안 침
  const pf = plan(null, null, d, K, 600, 0); v = verdict(pf, null, d);
  assert.strictEqual(v.code, 1); assert.strictEqual(v.label, '표시 실패'); n++;   // 서버 상태 확인 실패는 그대로 실패
  const ps = plan(om, st([]), d, T, 600, T - 40 * M); v = verdict(ps, { ok: true, ledger: [], log: [hold] }, d);
  assert.strictEqual(v.code, 1); n++;   // 원고가 있는데 발송 기록 없음 → 보류 기록이 있어도 실패
  assert.strictEqual(verdict({ ok: true, why: 'x' }, null, d).code, 0); n++; console.log('owner-shown-check 원고 부재 구분 8/8'); }

/* 1/2: 시험 알림 줄이 시각만 적어 12/27 시험을 1/1 시험으로 잘못 읽음 → 날짜를 꼭 적고, 오늘 것이 아니면 밝힘 */
{ const { omtLines, diag, rxLines } = require('./owner-shown-check.js'), K = s => Date.parse(s + ':00+09:00'), assert = require('assert'), D = /2026-12-27 17:10/;
  const t = { req: K('2026-12-27T17:04'), taken: K('2026-12-27T17:10'), done: K('2026-12-27T17:10'), ack: 0, r: { okN: 1, n: 1, codes: ['1b00f6:201'] } }, L = omtLines(t, '2027-01-02').join('\n');
  assert.ok(D.test(L) && /오늘 시험 아님 — 2026-12-27/.test(L) && /휴대폰에 안 떴다는 뜻은 아님/.test(L), L); assert.ok(/, 오늘\)/.test(omtLines(t, '2026-12-27')[0])); assert.deepStrictEqual(omtLines(null, '2027-01-02'), []); assert.deepStrictEqual(omtLines({ req: 0 }, '2027-01-02'), []);
  assert.ok(/보냄 2026-12-27 17:10 → 휴대폰 수신 2026-12-27 17:14 \(4분\)/.test(omtLines({ ...t, ack: K('2026-12-27T17:14'), acks: ['1b00f6'] }, '2027-01-02')[0])); assert.ok(/가져감 - · 보냄 - /.test(omtLines({ req: t.req }, '2026-12-27')[0]));
  const out = diag({ ledger: [{ day: '2027-01-02', at: K('2027-01-02T08:30'), mid: 'owner-20270102-v1', status: 'accepted' }], log: [{ at: K('2027-01-02T08:40'), mid: 'x', result: 'noack:1/1' }] }, null, '2027-01-02', 1, null).join('\n') + rxLines({ rx: { '1b00f6': [K('2027-01-01T08:35'), 'om'] }, dg: {} }, '2027-01-02').join('\n');
  assert.ok(/기록 2027-01-02 08:30/.test(out) && /로그 2027-01-02 08:40/.test(out) && /2027-01-01 08:35 om/.test(out), out); console.log('owner-shown-check 날짜 표시 7/7'); }
