const assert = require('assert'); const { plan } = require('./owner-shown-check.js');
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
t(plan(om, st([{ mid: om.id, msha: 'b', status: 'accepted', shown: T, shownSha: 'b', at: T - 60 * M }]), d, T, 600, T - 70 * M), true); // 표시 확인
t(plan(om, st([{ mid: om.id, msha: 'b', status: 'accepted', shown: T, shownSha: 'x', at: T - 60 * M }]), d, T, 600, T - 70 * M), false); // 다른 글이 표시됨
{ // 12/14 오표기 회귀: peek 는 시각(ms) — '가져간 횟수 1797204846569번'처럼 시각을 횟수로 쓰지 않음
  const P = 1797204846569, c = plan(om, st([{ mid: om.id, msha: 'b', status: 'accepted', peek: P, at: T - 40 * M }]), d, T, 600, T - 50 * M);
  t(c, false); assert.ok(!/횟수|1797204846569번/.test(c.why) && /08:34 KST/.test(c.why) && c.peekAt === P, c.why); n++;
  const z = plan(om, st([{ mid: om.id, msha: 'b', status: 'accepted', at: T - 40 * M }]), d, T, 600, T - 50 * M);
  t(z, false); assert.ok(/가져간 기록 없음/.test(z.why), z.why); n++; }
console.log('owner-shown-check ' + n + '/' + n);
