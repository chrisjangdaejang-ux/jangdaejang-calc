/* 알림 번호가 바뀐 기기(웹 주소 바뀜 · 앱 토큰 바뀜) — 실제 서버 전체(gs-harness)에 실제 요청만 넣어 봄. 시트·시계만 가짜, 실제 발송 0. 실행: node tools/push-moved-test.js
   지킬 것: 옮긴 기기의 늦은 보고는 받음 · 끈 기기·탈퇴·남의 번호·지난 번호는 받지 않음 · 번호만 바뀐 기기에 같은 소식을 또 보내지 않음 · 예전 번호를 남기지 않음 */
'use strict';
const crypto = require('crypto'); let pass = 0, fail = 0; const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 900)); } };
const sha = s => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex'), id = e => sha(e).slice(0, 32), DAY = '2027-01-03', at = s => Date.parse(DAY + 'T' + s + '+09:00'), TOK = 'T'.repeat(32), MID = 'daily-20270103-v1', H = 'b'.repeat(64);
const key = () => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return { p: e.getPublicKey().toString('base64url'), a: crypto.randomBytes(16).toString('base64url') }; };
const ADDR = { web: x => 'https://fcm.googleapis.com/fcm/send/' + x, app: x => 'https://fcm.googleapis.com/zyapp/' + x + 'x'.repeat(30) };
function world(kind, second) {
  const E = require('./gs-harness')({ now: DAY + 'T07:00:00+09:00' }); Object.assign(E.props, { PUSH_TOKEN: TOK, PUSH_OPEN: '1', APP_PUSH_ON: '1', BRIEF_ADMIN_IDS: '["ADMIN"]' }, second ? { PUSH_SECOND: 'all' } : {});
  const S = n => (E.sheets[n] || { rows: [] }).rows.slice(1), A = ADDR[kind], K = {}, dev = n => ({ e: A(n), k: K[n] = K[n] || key() });
  const on = (n, x) => E.post(Object.assign({ action: 'pushSub', m: 1, pv: 1, dg: 'cr120|app' }, dev(n), x));
  /* 번호만 바뀜: 화면 없이(chg) 예전 번호의 증명으로. 앱은 키가 그대로, 웹은 새 키 */
  const move = (a, b, x) => { const k = K[a]; if (kind === 'app') K[b] = k; const d = dev(b); return E.post(Object.assign({ action: 'pushSub', chg: 1, e: d.e, k: d.k, prev: id(A(a)), pf: sha(k.a + '|' + d.e) }, x)); };
  const claim = (r, lim) => E.post({ action: 'pushDailyTargets', tok: TOK, proto: 2, request: r, limit: lim || 5, mid: MID, msha: H, day: DAY });
  const send = r => { const c = claim(r); const res = E.post({ action: 'pushDailyLedger', tok: TOK, proto: 2, mid: MID, msha: H, day: DAY, request: r, results: (c.items || []).map(t => [t.id, 'accepted']), res: (c.items || []).map(t => [t.id, 'accepted']) }); return { c, res }; };
  const ack = (n, x) => E.post(Object.assign({ action: 'pushAck', t: 'dy', id: id(A(n)), mid: MID, msha: H }, x));
  return { E, S, A, on, move, claim, send, ack, arr: () => S('아침도착기록').map(r => r[1]), all: () => JSON.stringify([S('알림신청'), S('아침도착기록'), E.props]), off: n => E.post({ action: 'pushUnsub', e: A(n) }), go: t => { E.now = at(t); } };
}
for (const kind of ['web', 'app']) { const P = kind === 'web' ? '웹' : '앱';
  const ready = () => { const w = world(kind); const q = w.on('a'); if (!q.ok) throw Error(JSON.stringify(q)); w.go('08:30:05'); const s = w.send('aaaaaaaa-aaaaaaaa'); if ((s.c.items || []).length !== 1) throw Error(JSON.stringify(s)); w.go('08:33:00'); return w; };
  { const w = ready(), m = w.move('a', 'b'); w.go('08:42:00'); const r = w.ack('a', { late: 11.5, fe: 'net' }), rep = w.S('아침도착기록');
    check(P + ' 번호를 옮긴 뒤 온 늦은 보고를 받음(지금 번호 · 일어난 시각으로)', m.ok && r.ok && r.saved === true && rep.length === 1 && rep[0][1] === 'k' + id(w.A('b')) && rep[0][3] === at('08:30:30'), [m, r, rep]);
    check(P + ' 같은 보고가 또 오면 한 줄', w.ack('a', { late: 11.5 }).saved === false && w.arr().length === 1); check(P + ' 예전 번호·주소를 신청 줄과 보고에 남기지 않음', !w.all().includes(id(w.A('a'))) && !w.all().includes(w.A('a')), w.all().slice(0, 300));
    w.off('b'); check(P + ' 그 뒤 끄면 줄·보고 0', w.S('알림신청').length === 0 && w.arr().length === 0); const z = w.ack('a', { late: 12 }); check(P + ' 끈 기기의 늦은 보고는 받지 않음', z.ok && z.saved === false && w.arr().length === 0, z);
    w.on('c'); check(P + ' 끄고 다시 켠 뒤에도 예전 번호의 보고는 받지 않음', w.ack('a', { late: 12 }).saved === false && w.ack('b', { late: 12 }).saved === false && w.arr().length === 0); }
  { const w = ready(); w.move('a', 'b'); w.go('08:36:00'); w.move('b', 'c'); w.go('08:38:00'); w.move('c', 'd'); const r = w.ack('a', { late: 7 }); check(P + ' 세 번 바뀌어도 첫 번호의 보고를 받음', r.saved === true && w.arr().join() === 'k' + id(w.A('d')), [r, w.arr()]); }
  { const w = ready(), q = w.move('a', 'b', { pf: 'f'.repeat(64) }); check(P + ' 증명이 틀리면 옮기지 않음', q.code === 'unproven'); check(P + ' 안 옮긴 기기의 보고는 지금처럼', w.ack('a').saved === true && w.arr().join() === 'k' + id(w.A('a'))); }
  { const w = ready(); w.move('a', 'b'); check(P + ' 보낸 적 없는 번호·남의 번호의 보고는 받지 않음', w.ack('zz').saved === false && w.arr().length === 0); check(P + ' 보내기 전 시각의 보고는 받지 않음', w.ack('a', { late: 30 }).saved === false && w.arr().length === 0); }
  { const w = ready(); w.move('a', 'b'); const row = w.E.sheets['알림신청'].rows[1]; row[9] = w.E.ctx.hashOf('push|M1').slice(0, 25); w.E.ctx.pushUserGone('M1'); const r = w.ack('a', { late: 3 }); check(P + ' 탈퇴하면 표식을 지워 늦은 보고를 받지 않음', r.saved === false && !/"m":/.test(row[7]) && row[9] === '' && w.arr().length === 0, [r, row]); }
  { const w = ready(); w.move('a', 'b'); w.E.now = at('08:33:00') + 2 * 864e5 + 1000; check(P + ' 이틀이 지나면 표식을 쓰지 않음', w.ack('a', { late: 1439 }).saved === false); w.E.ctx.pushPrune(new Date(w.E.now)); check(P + ' 정리 때 지난 표식을 지움(줄은 그대로)', w.S('알림신청').length === 1 && !/"m":/.test(w.S('알림신청')[0][7]), w.S('알림신청')); }
  { const w = ready(); w.move('a', 'b'); w.on('b'); w.ack('a', { late: 3 }); check(P + ' 앱·화면을 다시 열어 신청해도 표식이 남아 보고를 받음', w.arr().length === 1, w.S('알림신청')); }
  { const w = ready(); w.move('a', 'b'); w.go('08:40:05'); const c = w.claim('bbbbbbbb-bbbbbbbb'); check(P + ' 오늘 받은 기기는 번호만 바뀌면 또 보내지 않음', c.ok && c.items.length === 0, c); w.on('new'); const d = w.claim('cccccccc-cccccccc'); check(P + ' 새로 켠 다른 기기는 그대로 받음', d.items.length === 1 && d.items[0].id === id(w.A('new')), d); }
  { const w = world(kind, true); w.on('a'); w.on('x'); w.go('08:30:05'); w.send('aaaaaaaa-aaaaaaaa'); w.go('08:33:00'); w.move('a', 'b'); w.go('08:41:00'); const c = w.E.post({ action: 'pushSecond', tok: TOK, step: 'claim', req: 'c'.repeat(24), day: DAY, dy: { mid: MID, msha: H } });
    check(P + ' 둘째 길: 번호가 바뀐 기기에는 안 보내고, 그대로인 기기에는 보냄', c.ok && c.items.map(t => t.id).join() === id(w.A('x')), c); }
  { const w = world(kind); w.on('a'); w.on('b'); w.go('08:30:05'); w.send('aaaaaaaa-aaaaaaaa'); w.go('08:33:00'); w.ack('b'); const q = w.E.post(Object.assign({ action: 'pushSub', chg: 1, e: w.A('b'), prev: id(w.A('a')) }, {})); check(P + ' 증명 없는 합치기는 거절, 보고 그대로', q.ok === false && w.arr().length === 1, q); }
}
console.log(`번호가 바뀐 기기: ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
