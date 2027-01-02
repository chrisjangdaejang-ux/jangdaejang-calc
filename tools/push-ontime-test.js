/* 아침 알림이 늦는 문제 재발 방지(대표 12/29 09:19) — 실행: node tools/push-ontime-test.js
   ① 대표 기기: 제때 받는 브라우저에서 늦게 받는 브라우저로 넘어가지 않음 · 새 휴대폰은 넘어감 · 대표 카카오 확인 없이는 넘어가지 않음
   ② 공용 원고도 4시간 보관(예전 1시간) ③ 휴대폰이 지연 분을 스스로 앎 ④ 10분 이상 늦은 날만 화면 안내 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), { pathToFileURL } = require('url');
const ROOT = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const crypto = require('crypto'), POOL = Array.from({ length: 40 }, () => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return { p: e.getPublicKey().toString('base64url'), a: crypto.randomBytes(16).toString('base64url') }; }); let ki = 0; const REAL = () => POOL[ki++ % 40];   // 실제로 만든 키
let pass = 0, fail = 0; const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, JSON.stringify(got)); } };
(async () => {
  const gs = rd('tools/agent-backend.gs'), cut = (a, b) => { const i = gs.indexOf(a), j = gs.indexOf(b, i); if (i < 0 || j < 0) throw Error('못 찾음 ' + a); return gs.slice(i, j); };
  const SB = '3934f8' + '1'.repeat(26), CR = '1b00f6' + '2'.repeat(26), NEW = 'abcdef' + '3'.repeat(26), now = Date.now(), D = 864e5;
  const sha = t => crypto.createHash('sha256').update(t).digest('hex'), AO = 'h' + sha('push|OWNER').slice(0, 24);   // 운영자 계정 표식
  const mk = (cur, lat, log, rows) => {
    const props = { PUSH_TEST_ENABLED: '1', PUSH_TEST_DEVICE_ID: cur }; if (lat !== undefined) props.PUSH_LAT = typeof lat === 'string' ? lat : JSON.stringify(lat); if (log) props.OWNER_SEND_LOG = JSON.stringify(log);
    const P = { getProperty: k => props[k] == null ? null : props[k], setProperty: (k, v) => { props[k] = v; } }, notes = [];
    const src = gs.match(/^const PUSH_HOSTS = .*$/m)[0] + '\nconst ownerTestLedger = P => JSON.parse(P.getProperty("PUSH_TEST_LEDGER") || "[]");\n' + cut('function pushKeyCell', '/** 대표 표시:') + cut('const LAT_KEEP_DAYS', 'function ownerStalePlan') + cut('function pushRxPlan', '/** v206 진단(pushDiag)') + cut('function ownerAdminAccts', 'function pushOmTargets()') + 'const PUSH_ACCT = /^h[0-9a-f]{24}$/, hashOf = t => "h" + sha(t), bAdminIds = () => ["OWNER"];\n';
    const api = new Function('PropertiesService', 'ownerSendNote', 'OWNER_MID', 'sha', 'pushSentTo', 'kDay', 'pushCntBad', src + '\nreturn { ownerCurBind, pushRxSave, pushLatPlan, pushLatGet, ownerBindKeep, pushOmPick };')({ getScriptProperties: () => P }, (_, o) => notes.push(o.result), /^owner-(\d{8})-v\d{1,3}$/, sha, () => [{ ref: 'owner-20261229-v1:' + 'a'.repeat(64), at: now - 60000 }], t => new Date(t + 324e5).toISOString().slice(0, 10), () => {});
    return Object.assign(api, { props, notes, P, rows: rows || [row(SB, 1), row(CR, 1)] });
  };
  const row = (id, own, m, key, ep) => ['k' + id, ep || 'https://fcm.googleapis.com/x', m === undefined ? 1 : m, '', '', '', '', key === undefined ? JSON.stringify(REAL()) : key, own, AO];
  const L = (sb, cr, a1, a2) => ({ [SB]: [[now - (a1 || 0.1) * D, sb]], [CR]: [[now - (a2 || 0.1) * D, cr]] });
  let S = mk(SB, L(1, 21)); S.ownerCurBind(CR, S.rows);
  check('제때 받는 삼성 인터넷이 대표일 때 늦는 크롬을 열어도 그대로', S.props.PUSH_TEST_DEVICE_ID === SB, S.props);
  check('그때 08:00 원고는 정확히 1대(삼성 인터넷)', S.pushOmPick(S.rows, S.props.PUSH_TEST_DEVICE_ID).items.map(x => x.id).join() === SB);
  S = mk(CR, { [CR]: [[now, 21]] }); S.ownerCurBind(SB, S.rows); check('지금 상황: 늦는 크롬 → 로그인한 삼성 인터넷으로 옮김', S.props.PUSH_TEST_DEVICE_ID === SB);
  S = mk(SB, L(1, 21)); S.ownerCurBind(NEW, S.rows.concat([row(NEW, 1)])); check('기록 없는 새 휴대폰은 예전처럼 옮김', S.props.PUSH_TEST_DEVICE_ID === NEW);
  S = mk(SB, L(1, 2)); S.ownerCurBind(CR, S.rows); check('둘 다 제때면 지금 연 기기로(예전 그대로)', S.props.PUSH_TEST_DEVICE_ID === CR);
  S = mk(SB, L(30, 21)); S.ownerCurBind(CR, S.rows); check('지금 기기도 늦으면 붙잡지 않음', S.props.PUSH_TEST_DEVICE_ID === CR);
  S = mk(SB, L(1, 21, 4)); S.ownerCurBind(CR, S.rows); check('지금 기기의 제때 기록이 3일 넘으면 붙잡지 않음', S.props.PUSH_TEST_DEVICE_ID === CR);
  for (const [n, rows] of [['대표 표시 없음', [row(SB, 0), row(CR, 1)]], ['아침 끔', [row(SB, 1, 0), row(CR, 1)]], ['지워진 줄', [row(CR, 1)]]]) { S = mk(SB, L(1, 21), null, rows); S.ownerCurBind(CR, rows); check('지금 기기를 못 쓰면 옮김: ' + n, S.props.PUSH_TEST_DEVICE_ID === CR); }
  /* ChatGPT #951 반례: 대표 인증 3대 · 지금 기기 A 의 키·주소가 못 쓰는 모양 → 새로 연 B 로 옮겨 1대 발송(0대 금지) */
  const K = { p: 'P'.repeat(87), a: 'A'.repeat(22) }, one = x => x.pushOmPick(x.rows, x.props.PUSH_TEST_DEVICE_ID).items.map(t => t.id).join();
  for (const [n, a] of [['{}', row(SB, 1, 1, '{}')], ['{', row(SB, 1, 1, '{')], ['a 없음', row(SB, 1, 1, '{"p":"P"}')], ['짧은 키', row(SB, 1, 1, '{"p":"P","a":"A"}')], ['빈 키', row(SB, 1, 1, '')], ['곡선 밖 공개 키', row(SB, 1, 1, JSON.stringify({ p: Buffer.from([4, ...Array(64).fill(0)]).toString('base64url'), a: 'A'.repeat(22) }))], ['60바이트 공개 키', row(SB, 1, 1, JSON.stringify({ p: 'A'.repeat(80), a: 'A'.repeat(22) }))], ['12바이트 auth', row(SB, 1, 1, JSON.stringify({ p: POOL[0].p, a: 'A'.repeat(16) }))], ['다른 주소', row(SB, 1, 1, undefined, 'https://evil.example/x')], ['아침 끔', row(SB, 1, 0)]]) {
    S = mk(SB, L(1, 21, 1, 1), null, [a, row(CR, 1), row(NEW, 1)]); S.ownerCurBind(CR, S.rows); check('A 못 씀(' + n + ') → B 1대로 발송', S.props.PUSH_TEST_DEVICE_ID === CR && one(S) === CR, one(S)); }
  S = mk(SB, L(1, 21), null, [row(SB, 1), row(CR, 1), row(NEW, 1)]); S.ownerCurBind(CR, S.rows); check('3대 모두 정상: A 지킴 · 정확히 1대', one(S) === SB);
  S = mk(SB, L(1, 21), null, [row(SB, 1), row(CR, ''), row(NEW, 1)]); S.ownerCurBind(CR, S.rows); check('방금 확인된 B(표시 반영 전 줄)여도 1대', one(S) === SB);
  const led = (recvBy, ago) => [{ status: 'accepted', at: now - ago * 60000, done: now - ago * 60000, to: [SB], recvBy }];
  for (const [n, l, want] of [['최근 발송 못 받음 → 옮김', led([], 60), CR], ['최근 발송 받음 → 지킴', led([SB], 60), SB], ['보낸 지 10분 안 → 아직 판단 안 함', led([], 5), SB]]) { S = mk(SB, L(1, 21)); S.props.PUSH_TEST_LEDGER = JSON.stringify(l); S.ownerCurBind(CR, S.rows); check(n, one(S) === want, one(S)); }
  /* 무작위 3대 4,000가지: 대표 확인된 새 기기를 쓸 수 있으면 어떤 상태에서도 발송 대상은 정확히 1대 */
  let zero = 0; const pickR = a => a[Math.floor(Math.random() * a.length)], keys = [undefined, undefined, JSON.stringify({ p: 'A'.repeat(80), a: 'A'.repeat(22) }), '{}', '{', '', '{"p":"P"}', '{"p":"P","a":"A"}'];
  for (let i = 0; i < 4000; i++) { const lat = {}; [SB, CR, NEW].forEach(x => { if (Math.random() < .7) lat[x] = [[now - Math.random() * 9 * D, pickR([0, 1, 5, 6, 10, 21, 90])]]; });
    S = mk(pickR([SB, NEW, 'zz', '']), lat, null, [row(SB, pickR([0, 1]), pickR([0, 1]), pickR(keys)), row(CR, 1), row(NEW, pickR([0, 1]), pickR([0, 1]), pickR(keys))]); S.props.PUSH_TEST_LEDGER = JSON.stringify(pickR([[], led([], 60), led([SB], 60)])); S.ownerCurBind(CR, S.rows); if (S.pushOmPick(S.rows, S.props.PUSH_TEST_DEVICE_ID).items.length !== 1) zero++; }
  check('무작위 4,000가지에서 0대 발송 0번', zero === 0, zero);
  for (const bad of ['{', '[]', 'null', `{"${SB}":"x","${CR}":[[]]}`, `{"${SB}":[[1,"a"]],"${CR}":[null]}`]) { S = mk(SB, bad); S.ownerCurBind(CR, S.rows); check('기록이 깨져도 멈추지 않고 예전처럼 ' + bad, S.props.PUSH_TEST_DEVICE_ID === CR); }
  S = mk(SB, { [SB]: [[now, 1]], '1b00f6': [[now, 21]] }, [{ at: now, mid: 'x', result: 'rx:1b00f6:a:+21m' }]); S.ownerCurBind(CR, S.rows); check('1/2 앞 6자로만 적힌 옛 지연 기록·발송 로그는 쓰지 않음(다른 기기와 겹칠 수 있음)', S.props.PUSH_TEST_DEVICE_ID === CR);
  S = mk(SB, { [SB]: [[now, 1]], ['1b00f6' + '9'.repeat(26)]: [[now, 21]] }); S.ownerCurBind(CR, S.rows); check('1/2 앞 6자만 같은 다른 기기의 지연은 이 기기 것이 아님', S.props.PUSH_TEST_DEVICE_ID === CR);
  { const R0 = [row(SB, 1), row(CR, 1)]; R0[0][9] = 'h' + '0'.repeat(24); S = mk(SB, L(1, 21), null, R0); S.ownerCurBind(CR, R0); check('1/2 지금 기기가 더는 운영자 계정이 아니면 붙잡지 않음', S.props.PUSH_TEST_DEVICE_ID === CR); }
  S = mk(SB); for (let i = 0; i < 7; i++) S.pushRxSave(S.P, SB, 'om', now, { t: 'rx', k: 'om', q: 'a', dl: i, mid: 'owner-20261229-v1' });
  check('도착 지연은 기기마다 최근 5개', JSON.parse(S.props.PUSH_LAT)[SB].map(x => x[1]).join() === '2,3,4,5,6', S.props.PUSH_LAT);
  S = mk(SB); S.pushRxSave(S.P, SB, 'omt', now, { t: 'rx', k: 'omt', q: 'a', dl: 30, mid: 'owner-20261229-v1' }); check('시험 알림은 지연 기록에 섞지 않음', !S.props.PUSH_LAT);
  let m = {}; for (let i = 0; i < 14; i++) m = S.pushLatPlan(m, (0xa00000 + i).toString(16) + '0'.repeat(26), 1, now + i); check('기기 최대 10대', Object.keys(m).length === 10);
  check('대표 표시는 대표 카카오 확인 때만(부르는 조건 그대로)', (gs.match(/ownerCurBind\(/g) || []).length === 3 && /if \(own === 1\) \{ try[^\n]*ownerCurBind/.test(gs) && /if \(own === 1\) ownerCurBind/.test(gs));

  const M = await import(pathToFileURL(path.join(ROOT, 'worker/src/morning.js')).href), T0 = Date.parse('2026-12-29T08:31:00+09:00'), text = '가'.repeat(60) + '\n' + '나'.repeat(30);
  const dy = { v: 2, day: '2026-12-29', id: 'daily-20261229-v1', text, sha256: await M.sha256hexBytes(text) }, calls = [];
  let n = 0; await M.dailyMorning({}, T0, { dy, clock: () => T0, gas: async b => b.action === 'pushDailyTargets' ? { ok: true, proto: 2, request: b.request, items: n++ ? [] : [{ id: SB }], left: 0 } : { ok: true }, sendOne: async (...a) => { calls.push(a); return { ok: true, code: 201 }; } });
  check('공용 원고: 4시간 보관·바꿔치기 없음', calls.length === 1 && calls[0][5] === '' && calls[0][6] === 4 * 3600, calls.map(c => c.slice(5)));
  check('공용 원고에 보낸 시각이 실림', JSON.parse(calls[0][1]).st === Math.floor(T0 / 60000));

  /* 서버의 키 판정이 Worker 의 실제 암호화 결과와 같은지(정상 40·한 글자 바꾼 키 120·모양 틀린 키) */
  const usable = new Function(cut('function pushB64Bytes', '/** 옮기지 않고') + 'return pushKeyUsable;')(), enc = async k => { try { await M.encryptPayload('x', k.p, k.a); return true; } catch (e) { return false; } };
  const bads = [].concat(...POOL.map(k => [1, 30, 70].map(i => ({ p: k.p.slice(0, i) + (k.p[i] === 'A' ? 'B' : 'A') + k.p.slice(i + 1), a: k.a })))), odd = [{ p: 'A'.repeat(80), a: POOL[0].a }, { p: POOL[0].p, a: 'A'.repeat(16) }, { p: POOL[0].p, a: 'A'.repeat(21) }, { p: Buffer.from([4, ...Array(64).fill(0)]).toString('base64url'), a: POOL[0].a }, { p: Buffer.from([4, ...Array(64).fill(255)]).toString('base64url'), a: POOL[0].a }];
  let over = 0, goodOk = 0; for (const k of POOL) if (usable(k.p, k.a) && await enc(k)) goodOk++; for (const k of bads.concat(odd)) if (usable(k.p, k.a) && !(await enc(k))) over++;
  check('쓸 수 있다고 본 키는 모두 실제로 암호화됨', goodOk === 40 && over === 0, [goodOk, over]);

  const sw = rd('sw.js'), kv = {}, ctx = vm.createContext({ Date, Math, Number, String, JSON, Promise, setTimeout, Array, kvGet: async () => null, asstPut: async (k, v) => { kv[k] = v; return true; }, self: { registration: { getNotifications: async () => [] } } });
  vm.runInContext(sw.slice(sw.indexOf('function omPayload('), sw.indexOf('/* 12/18 engine #410 고객 제보')) + ';this.p=omPayload;this.s=omShow;', ctx);
  const ev = x => ({ data: { json: () => Object.assign({ t: 'dy', mid: dy.id, msha: dy.sha256, day: dy.day, ti: 'a', bd: 'b' }, x) } });
  let o = ctx.p(ev({ st: Math.floor(Date.now() / 60000) - 21 })); const sh = await ctx.s(o);
  check('휴대폰이 21분 늦은 것을 기기 안에 남기고 알림은 그대로 뜸', JSON.stringify(kv.lat) === '["2026-12-29",21]' && sh.body === 'b', kv);
  delete kv.lat; o = ctx.p(ev({})); await ctx.s(o); check('시각 없는 예전 알림은 기록 없이 정상', !!o && !kv.lat);
  o = ctx.p(ev({ st: Math.floor(Date.now() / 60000) + 9 })); check('휴대폰 시계가 느려도 음수 없음', o.lat === 0);

  /* 대표 12/29 11:43 '고객에게 크롬 배터리 제한 해제나 절전 모드 해제를 요구하는 방식으로 해결하지 말 것' — 고객 화면 어디에도 그 안내가 없어야 함 */
  const walk = d => fs.readdirSync(path.join(__dirname, '..', d), { withFileTypes: true }).flatMap(e => { const p = d ? d + '/' + e.name : e.name; return e.isDirectory() ? /^(\.git|node_modules|tools|docs|comm|vendor|worker)$/.test(e.name) ? [] : walk(p) : /\.(html|js)$/.test(e.name) ? [p] : []; });
  const bad = walk('').filter(p => rd(p).split('\n').some(l => /(배터리|절전)[^\n]{0,60}(제한 없음|꺼 주세요|끄세요|해제|바꿔 주세요)/.test(l) && !/^\s*(\/\*|\/\/|\*)/.test(l) && !/하라고 하지 않음|바꾸라고 하지 않음/.test(l)));
  check('고객 화면에 배터리·절전 설정을 바꾸라는 안내 없음', !bad.length, bad);
  console.log(`push-ontime: ${pass} 통과 · ${fail} 실패`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
