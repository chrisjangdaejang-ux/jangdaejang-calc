/* 대표 원고 둘째 길(1/2 대표 지시 — 구글은 접수했는데 휴대폰에 안 온 날) — 실제 서버 전체(gs-harness) + 실제 Worker(morning.js: 암호화·서명까지), 시트·푸시 서비스·시계만 가짜. 실제 발송 0: node tools/owner-second-test.js */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0; const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 900)); } };
const sha = s => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex'), TOK = 'T'.repeat(32), W = 'https://fcm.googleapis.com/fcm/send/', DAY = '2027-01-03', at = s => Date.parse(DAY + 'T' + s + '+09:00'), id = e => sha(e).slice(0, 32), MIN = 60000;
const key = () => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return { p: e.getPublicKey().toString('base64url'), a: crypto.randomBytes(16).toString('base64url') }; };
const A = W + 'chrome', B = W + 'samsung', F1 = W + 'friend1', F2 = W + 'friend2', KEY = Object.fromEntries([A, B, F1, F2].map(e => [e, key()])), GS = 'const OM_SECOND = { on: false, ids: [] };';
const VP = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey.export({ format: 'jwk' }), env = { GAS_URL: 'https://gas.test', PUSH_TOKEN: TOK, VAPID_PUBLIC_KEY: Buffer.concat([Buffer.from([4]), Buffer.from(VP.x, 'base64url'), Buffer.from(VP.y, 'base64url')]).toString('base64url'), VAPID_PRIVATE_KEY: VP.d };
const omOf = (v, x) => { const text = '대표님, 좋은 아침입니다.\n오늘 챙길 소식 ' + v + ' 입니다. 시험용 원고라 내용은 없습니다.\n본문이 이어집니다. ' + (x || ''); return { v: '2', id: 'owner-' + DAY.replace(/-/g, '') + '-v' + v, date: DAY, from: DAY, to: DAY, send: true, text, sha256: sha(text) }; };
const DT = '오늘의 공용 소식입니다.\n둘째 줄 내용입니다. 시험용 원고라서 실제 내용은 없습니다. 글자 수를 채웁니다.', DY = { id: 'daily-' + DAY.replace(/-/g, '') + '-v1', day: DAY, text: DT, sha256: sha(DT) };
(async () => {
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'os-')); fs.copyFileSync(path.join(ROOT, 'worker/src/morning.js'), path.join(TMP, 'm.mjs')); const M = await import(path.join(TMP, 'm.mjs'));
  check('기본값: 꺼져 있고 등록 기기 없음', fs.readFileSync(path.join(ROOT, 'tools/agent-backend.gs'), 'utf8').split(GS).length === 2);
  /* o: on·ids·off(급히 끄기)·first/second {code, d(몇 분 뒤 도착, null 안 옴), ack(표시 보고가 도착 뒤 몇 분, null 유실), only('rx'|'clk'|'pv')} · lose(b, n) 답 유실 · kill 'claim'|'sent' · daily 공용도 보냄 · om · pre(E) · ev [[시각, f]] */
  const day = async o => {
    o = Object.assign({ on: true, ids: [id(B).slice(0, 6)], first: { d: null }, second: { d: 0, ack: 0 } }, o);
    const E = require('./gs-harness')({ now: DAY + 'T07:00:00+09:00', patch: s => s.replace(GS, 'const OM_SECOND = ' + JSON.stringify({ on: o.on, ids: o.ids }) + ';') });
    Object.assign(E.props, { PUSH_TOKEN: TOK, PUSH_TEST_ENABLED: '1', PUSH_TEST_DEVICE_ID: id(A) }, o.off ? { OM_SECOND_OFF: '1' } : {});
    for (const e of [A, B, F1, F2]) E.post({ action: 'pushSub', e, k: KEY[e], m: 1 });
    const R = () => E.sheets['알림신청'].rows.slice(1), row = e => R().find(r => String(r[1]).replace(/^'/, '') === e); row(A)[8] = 1; if (o.pre) o.pre(E, row);
    const Q = [], rings = { [A]: 0, [B]: 0, [F1]: 0, [F2]: 0 }, sent = [], out = []; let calls = 0, dead = false, om = o.om || omOf(1);
    const ack = (e, t, b, late) => Q.push([t, () => E.post(Object.assign({ action: 'pushAck', id: id(e) }, b, late ? { late, fe: 'net' } : {}))]);
    globalThis.fetch = async (u, x) => { u = String(u); if (!rings.hasOwnProperty(u)) throw Error('막음 ' + u); if (dead) throw Error('꺼짐');
      const sec = u === B && o.on && !o.daily || u === B && sent.length && sent.some(s => s[0] === A); const c = u === A ? o.first : sec ? o.second : { d: 0, ack: 0 }; if (u === B && o.kill === 'claim') { dead = true; throw Error('꺼짐'); }
      if (c.net) throw Error('timeout'); const code = c.code || 201; sent.push([u, E.now]); if (code >= 300) return new Response('', { status: code });
      if (c.d != null) Q.push([E.now + c.d * MIN, () => { rings[u]++; const mid = om.id, msha = om.sha256, now = E.now; if (u !== A && u !== B) return; if (c.ack == null) return; const t = now + c.ack * MIN, l = c.ack;
        if (c.only === 'pv') return Q.push([t, () => E.post({ action: 'pushTestShown', pv: 1, mid, msha })]); if (c.only !== 'clk') ack(u, t, { t: 'rx', k: 'om', q: u === B ? 'r' : 'a', mid, dl: c.d }, l); if (c.only === 'clk') ack(u, t, { t: 'clk', k: 'om', mid }); if (!c.only) ack(u, t, { t: 'om', mid, msha }, l); }]);
      if (u === B && o.kill === 'sent') dead = true; return new Response('', { status: code }); };
    const gas = async b => { calls++; if (dead) return null; const drop = o.lose && o.lose(b, calls, E); if (drop === 'before') return null; const r = E.post(Object.assign({ tok: TOK }, b)); return drop ? null : r; };
    (o.ev || []).forEach(([t, f]) => Q.push([at(t), () => f(E, x => { om = x; })]));
    for (let t = at('08:20:04'); t <= at('10:50:04'); t += 10 * MIN) Q.push([t, async () => { dead = false; const sch = E.now - 4000, dp = { om, dy: o.daily ? DY : null, gas, dailyNow: () => E.now, clock: () => E.now };
      const z = await Promise.all([M.morning(env, sch, dp).catch(e => ({ err: String(e) })), M.omAckCheck(env, sch, { gas }).catch(e => ({ err: String(e) })), M.omSecond(env, sch, dp).catch(e => ({ err: String(e) }))]); out.push([new Date(t + 324e5).toISOString().slice(11, 16), z[2]]); }, 1]);
    while (Q.length) { Q.sort((a, b) => a[0] - b[0] || (a[2] || 0) - (b[2] || 0)); const [t, f] = Q.shift(); E.now = Math.max(E.now, t); await f(); }
    const L = JSON.parse(E.props.PUSH_TEST_LEDGER || '[]'), log = JSON.parse(E.props.OWNER_SEND_LOG || '[]').map(x => x.result);
    return { E, rings, L, log, out, sent: e => sent.filter(s => s[0] === e).length, when: e => sent.filter(s => s[0] === e).map(s => new Date(s[1] + 324e5).toISOString().slice(11, 16)).join(), mine: rings[A] + rings[B], noany: log.filter(x => /^noany/.test(x)).length, mail: E.mails.filter(m => /도착 확인 없는 날/.test(JSON.stringify(m))).length };
  };
  const brief = z => [z.when(A), z.when(B), z.rings, z.out.filter(x => x[1].act !== 'skip'), z.log];
  /* ① 켜짐: 확인이 언제 오는지에 따라 */
  for (const [nm, first, sec, ring, no] of [
    ['제때 도착·확인(08:30)', { d: 0, ack: 0 }, 0, 1, 0], ['5분 뒤 도착, 확인도 바로', { d: 5, ack: 0 }, 0, 1, 0], ['늦은 확인이 08:39', { d: 3, ack: 6 }, 0, 1, 0], ['늦은 확인이 08:41(첫 알림은 08:35)', { d: 5, ack: 6 }, 1, 2, 0],
    ['늦은 확인이 09:01(첫 알림은 08:52)', { d: 22, ack: 9 }, 1, 2, 0], ['첫 알림은 떴는데 확인 유실', { d: 1, ack: null }, 1, 2, 0], ['첫 알림이 끝내 안 옴(12/31·1/2)', { d: null }, 1, 1, 0], ['도착(rx)만 확인', { d: 1, ack: 0, only: 'rx' }, 0, 1, 0], ['누름만 확인', { d: 1, ack: 3, only: 'clk' }, 0, 1, 0], ['앱에서 직접 봄', { d: 1, ack: 2, only: 'pv' }, 0, 1, 0]]) {
    const z = await day({ first }); check('① ' + nm + ' → 둘째 ' + sec + '번 · 울림 ' + ring, z.sent(B) === sec && z.mine === ring && z.sent(A) === 1 && z.noany === no && (!sec || z.when(B) === '08:40'), brief(z)); }
  /* ② 둘째도 문제 */
  for (const [nm, second, st] of [['접수됐는데 안 옴', { d: null }, 'accepted'], ['만료 410', { code: 410 }, 'failed'], ['서버 오류 500', { code: 500 }, 'failed'], ['응답 없음', { net: 1 }, 'unknown'], ['왔는데 확인 유실', { d: 0, ack: null }, 'accepted']]) {
    const z = await day({ second }); check('② 둘째도 ' + nm + ' → 다시 안 보냄 · 결과 ' + st + ' · 확인 없는 날 기록·메일 한 번', z.sent(B) <= 1 && z.L[0].b2.st === st && z.noany === 1 && z.mail === 1, brief(z)); }
  /* ③ 도중에 꺼짐·답 유실 */
  for (const [nm, o, max] of [['칸을 잡고 보내기 직전에 꺼짐', { kill: 'claim' }, 0], ['보낸 직후 꺼져 결과를 못 적음', { kill: 'sent' }, 1], ['잡은 답이 한 번 유실', { lose: (b, n) => b.action === 'pushOmSecond' && b.claim && !(o1.n = (o1.n || 0) + 1, o1.n > 1) }, 1], ['잡은 답이 계속 유실', { lose: b => b.action === 'pushOmSecond' && b.claim }, 0], ['결과 기록이 계속 유실', { lose: b => b.action === 'pushOmSecond' && !b.claim }, 1], ['첫째 길 결과 기록이 계속 유실', { lose: b => b.action === 'pushOmLedger' && !b.claim }, 1]]) {
    const z = await day(o); check('③ ' + nm + ' → 둘째 ' + max + '번(그날 다시 시작 안 함)', z.sent(B) === max && z.L.filter(x => x.b2).length === 1, brief(z)); }
  /* ④ 시각: 원고가 늦게 나간 날 */
  { const late = async t => day({ om: null, ev: [[t, (E, set) => set(omOf(1))]] }); let z = await late('08:35:00'); check('④ 첫째가 08:40 에 나가면 둘째는 08:50', z.when(A) === '08:40' && z.when(B) === '08:50', brief(z)); z = await late('08:45:00'); check('④ 첫째가 08:50 이면 09:00 이후라 둘째 0 · 확인 없는 날로 기록', z.when(A) === '08:50' && z.sent(B) === 0 && z.noany === 1, brief(z));
    z = await day({ lose: (b, n, E) => { if (b.action === 'pushOmSecond' && b.claim) { E.now = Math.max(E.now, at('09:00:01')); } return false; } }); check('④ 칸을 잡는 사이 09시가 되면 보내지 않음', z.sent(B) === 0, brief(z)); }
  /* ⑤ 공용 원고가 나가는 날 */
  for (const [nm, first, second, mine] of [['첫째 정상', { d: 0, ack: 0 }, { d: 0, ack: 0 }, 1], ['첫째 안 옴', { d: null }, { d: 0, ack: 0 }, 1], ['첫째 늦음', { d: 21, ack: 0 }, { d: 0, ack: 0 }, 2]]) { const z = await day({ daily: 1, first, second }), dy = (z.E.sheets['공용발송기록'] || { rows: [] }).rows.map(r => String(r[1])); check('⑤ 공용도 나가는 날 · ' + nm + ' → 대표 ' + mine + '통 · 지인 각 1통 · 공용 대상에 대표 두 구독 없음', z.mine === mine && z.rings[F1] === 1 && z.rings[F2] === 1 && !dy.includes('k' + id(A)) && !dy.includes('k' + id(B)), [brief(z), dy]); }
  { const z = await day({ daily: 1, on: false, first: { d: 0, ack: 0 } }); check('⑤ (대조) 꺼 두면 지금처럼 로그인 안 한 둘째 구독이 공용을 받아 대표 2통', z.mine === 2, brief(z)); }
  /* ⑥ 꺼짐·등록 */
  for (const [nm, o] of [['기본(꺼짐)', { on: false, ids: [] }], ['급히 끄기 속성', { off: 1 }], ['등록 번호가 명단에 없음', { ids: ['abcdef'] }], ['등록도 계정도 없음', { ids: [] }], ['번호가 둘', { ids: [id(B).slice(0, 6), id(F1).slice(0, 6)] }], ['첫째 기기를 둘째로 등록', { ids: [id(A).slice(0, 6)] }], ['둘째 기기가 아침을 끔', { pre: (E, row) => { row(B)[2] = 0; } }], ['둘째 키가 깨짐', { pre: (E, row) => { row(B)[7] = '{"p":"x","a":"y"}'; } }], ['앞자리가 같은 줄이 둘', { pre: E => { const r = E.sheets['알림신청'].rows[3].slice(); r[0] = 'k' + id(B).slice(0, 6) + 'f'.repeat(26); r[1] = W + 'other'; E.sheets['알림신청'].rows.push(r); } }]]) { const z = await day(o); check('⑥ ' + nm + ' → 둘째 0 · 확인 없는 날은 기록', z.sent(B) === 0 && z.sent(F1) === 0 && z.noany === 1, brief(z)); }
  { const AC = 'h' + 'a'.repeat(24), z = await day({ ids: [], pre: (E, row) => { row(A)[9] = AC; row(B)[9] = AC; } }); check('⑥ 번호 등록이 없어도 같은 로그인 계정 기기가 하나면 둘째로', z.sent(B) === 1 && z.mine === 1, brief(z)); const y = await day({ ids: [], pre: (E, row) => { [A, B, F1].forEach(e => { row(e)[9] = AC; }); } }); check('⑥ 같은 계정 기기가 둘이면 고르지 않음', y.sent(B) + y.sent(F1) === 0, brief(y)); }
  { const B2 = W + 'samsung-new', z = await day({ on: true, first: { d: 0, ack: 0 } }), E = z.E; E.props.OM_SECOND_PIN = JSON.stringify({ pre: id(B).slice(0, 6), id: id(B) }); const r = E.post({ action: 'pushSub', e: B2, k: KEY[B], m: 1, chg: 1, prev: id(B), pf: sha(KEY[B].a + '|' + B2) }); check('⑥ 둘째 기기의 주소가 바뀌면(증명 있음) 등록이 따라감', r.ok && JSON.parse(E.props.OM_SECOND_PIN).id === id(B2), [r, E.props.OM_SECOND_PIN]); const q = E.post({ action: 'pushSub', e: W + 'thief', k: key(), m: 1, prev: id(B2), pf: sha('x') }); check('⑥ 증명이 없으면 따라가지 않음', JSON.parse(E.props.OM_SECOND_PIN).id === id(B2), q); }
  /* ⑦ 하루 한 번 */
  { const z = await day({ ev: [['08:45:00', (E, set) => set(omOf(2))]] }); check('⑦ 둘째를 쓴 날 새 원고(v2)가 올라와도 첫째·둘째 모두 더 안 보냄', z.sent(B) === 1 && z.sent(A) === 1, brief(z)); const y = await day({ first: { d: 0, ack: 0 }, ev: [['08:35:00', (E, set) => set(omOf(2))]] }); check('⑦ 오늘 이미 확인된 원고가 있으면 v2 확인이 없어도 둘째 0', y.sent(B) === 0, brief(y)); }
  { const z = await day({}), E = z.E, om = omOf(1), q = () => E.post({ action: 'pushOmSecond', tok: TOK, claim: true, mid: om.id, msha: om.sha256, day: DAY, req: crypto.randomBytes(8).toString('hex') }); E.now = at('08:55:00'); check('⑦ 다른 실행이 새 번호로 물어도 안 내줌', q().skip === 'used'); check('⑦ 열쇠 없이는 거절', E.post({ action: 'pushOmSecond', claim: true }).err === 'auth'); }
  { const L = Array.from({ length: 60 }, (_, i) => ({ request: 'cf-' + i, sha: 'cf', at: at('08:30:00') - (60 - i) * 864e5, done: 1, day: '2026-11-01', mid: 'owner-20261101-v1', msha: 'a'.repeat(64), shownSha: 'a'.repeat(64), status: 'accepted', via: 'cf', n: 1, okN: 1, to: ['abcdef'], recvBy: ['abcdef'] })), z = await day({ pre: E => { E.props.PUSH_TEST_LEDGER = JSON.stringify(L); } }); check('⑦ 장부가 길어도 속성 한 칸(9KB) 안 · 오늘 칸은 남음', z.E.props.PUSH_TEST_LEDGER.length < 9000 && z.sent(B) === 1 && z.L.some(x => x.b2), z.E.props.PUSH_TEST_LEDGER.length); }
  /* ⑧ 아무렇게나 섞은 하루 300번 */
  { let bad = [], used = 0, two = 0, zero = 0; const P = a => a[Math.floor(Math.random() * a.length)]; for (let i = 0; i < 300; i++) { const o = { daily: P([0, 1]), kill: P(['', '', '', 'claim', 'sent']), first: { d: P([null, 0, 4, 9, 11, 22, 40]), ack: P([null, 0, 5, 12, 30]), code: P([201, 201, 201, 201, 410, 500]), only: P(['', '', 'rx', 'clk', 'pv']) }, second: { d: P([null, 0, 3]), ack: P([null, 0, 2]), code: P([201, 201, 410, 429]), net: P([0, 0, 0, 1]) }, lose: () => Math.random() < .12 && P(['before', 'after']) }, z = await day(o);
      const s = z.sent(B), u = z.L.filter(x => x.b2).length, dy = (z.E.sheets['공용발송기록'] || { rows: [] }).rows.some(r => [id(A), id(B)].includes(String(r[1]).slice(1))); used += s; if (z.mine === 2) two++; if (!z.mine) zero++; if (s > 1 || u > 1 || s > u || z.mine > (s ? 2 : 1) || z.rings[F1] > 1 || z.rings[F2] > 1 || dy || z.sent(B) && z.when(B) >= '09:00') bad.push([o, brief(z)]); }
    check('⑧ 무작위 300일: 둘째 많아야 1 · 둘째를 안 쓴 날 많아야 1통, 쓴 날 많아야 2통 · 지인 많아야 1통 · 공용 대상에 대표 없음 · 09시 뒤 0', !bad.length, bad.slice(0, 1)); console.log('  (무작위 300일: 둘째 길 ' + used + '일, 두 번 울림 ' + two + '일, 한 번도 안 옴 ' + zero + '일)'); }
  console.log('대표 원고 둘째 길: ' + pass + '개 통과, ' + fail + '개 실패'); process.exit(fail ? 1 : 0);
})();
const o1 = {};
