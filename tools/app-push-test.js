/* 안드로이드 앱 알림(FCM) — 앱 기기가 웹과 같은 명단·기록을 쓰고, 보내는 길만 다른지. 실제 서버 함수(agent-backend.gs)·실제 morning.js, 구글은 가짜(네트워크 없음) */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0; const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const sha = s => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex'), GS = fs.readFileSync(path.join(ROOT, 'tools', 'agent-backend.gs'), 'utf8');
const fn = n => { const m = new RegExp('^(?:function|const|var) ' + n + '\\b[\\s\\S]*?(?=^(?:function |const |var |let |\\/\\*|\\/\\/))', 'm').exec(GS); if (!m) throw Error('원문 없음: ' + n); return m[0]; };
(async () => {
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'app-')); fs.copyFileSync(path.join(ROOT, 'worker/src/morning.js'), path.join(TMP, 'm.mjs')); const M = await import(path.join(TMP, 'm.mjs'));
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), T0 = Date.parse('2026-12-29T08:30:00+09:00');
  const env = { FCM_SA_JSON: JSON.stringify({ client_email: 'x@p.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }), project_id: 'zy-test' }), GAS_URL: 'https://x', PUSH_TOKEN: 'k', VAPID_PUBLIC_KEY: 'p', VAPID_PRIVATE_KEY: 'q' };
  /* 휴대폰 흉내: 비밀 키를 가진 쪽만 여는지(RFC 8291) — 진짜 앱 코드와의 맞춤은 engine app/tests/seal-test.mjs */
  const PH = crypto.createECDH('prime256v1'); PH.generateKeys(); const AU = crypto.randomBytes(16), hk = (s, k, i, n) => Buffer.from(crypto.hkdfSync('sha256', k, s, i, n));
  const unseal = c => { const b = Buffer.from(c, 'base64url'), as = b.subarray(21, 86), ikm = hk(AU, PH.computeSecret(as), Buffer.concat([Buffer.from('WebPush: info\0'), PH.getPublicKey(), as]), 32), d = crypto.createDecipheriv('aes-128-gcm', hk(b.subarray(0, 16), ikm, 'Content-Encoding: aes128gcm\0', 16), hk(b.subarray(0, 16), ikm, 'Content-Encoding: nonce\0', 12)); d.setAuthTag(b.subarray(-16)); const t = Buffer.concat([d.update(b.subarray(86, -16)), d.final()]); return t.subarray(0, t.lastIndexOf(2)).toString(); };
  const tok = i => 'dGVzdC10b2tlbg' + i + ':APA91b' + 'x'.repeat(120), ep = i => M.APP_PUSH + tok(i), dev = i => ({ id: sha(ep(i)).slice(0, 32), e: ep(i), p: PH.getPublicKey().toString('base64url'), a: AU.toString('base64url') });
  let calls = [], how = () => [200, { name: 'projects/zy-test/messages/1' }], auth = 200;
  const google = async (u, o) => { calls.push({ u, o }); await new Promise(r => setImmediate(r)); if (/oauth2/.test(u)) return new Response(JSON.stringify(auth === 200 ? { access_token: 'AT', expires_in: 3599 } : {}), { status: auth }); const r = how(u, o); if (r === 'throw') throw Error('timeout'); return new Response(JSON.stringify(r[1] || {}), { status: r[0] }); };
  const txt = JSON.stringify({ t: 'dy', mid: 'daily-20261229-v1', msha: 'a'.repeat(64), day: '2026-12-29', ti: '제목', bd: '둘째 줄', st: 29000000 });
  const one = async (e, x) => { M.fcmReset(); calls = []; try { return await M.sendOne(dev(1), txt, e, T0, google, '', 14400); } catch (z) { return 'throw'; } };

  let r = await one(env), m = JSON.parse(calls[1].o.body).message, jwt = decodeURIComponent(/assertion=([^&]+)/.exec(calls[0].o.body)[1]).split('.'), v = crypto.createVerify('RSA-SHA256'); v.update(jwt[0] + '.' + jwt[1]);
  check('① 접수', r.ok === true && r.code === 200, r); check('① 서명이 서비스 계정 키로 맞음', v.verify(publicKey, Buffer.from(jwt[2], 'base64url')));
  check('① 우선순위 높음 · 4시간 보관 · 알림 칸 없음(앱이 직접 띄움) · 바꿔치기 없음', m.android.priority === 'HIGH' && m.android.ttl === '14400s' && !m.notification && !m.android.collapse_key && m.token === tok(1), m);
  check('① 구글로 나가는 칸은 v·c 둘뿐 · 제목·내용·원고 번호가 보이지 않음', Object.keys(m.data).sort().join() === 'c,v' && m.data.v === '1' && !/제목|둘째 줄|daily-2026|aaaaaaaa/.test(calls[1].o.body), m.data);
  check('① 그 휴대폰의 비밀 키로 열면 웹 알림과 똑같은 내용', unseal(m.data.c) === txt);
  for (const [nm, t] of [['키 없음', { p: '', a: '' }], ['깨진 키', { p: 'P', a: 'A' }]]) { M.fcmReset(); calls = []; const z = await M.sendOne(Object.assign(dev(1), t), txt, env, T0, google, '', 60); check('① ' + nm + ' → 잠그지 않은 채 보내지 않음 · 그 기기만 실패', calls.length === 0 && M.dailyClass(z) === 'bad', z); }
  for (const [nm, h, cls, a] of [['만료', () => [404, { error: { details: [{ errorCode: 'UNREGISTERED' }] } }], 'gone'], ['404 인데 토큰 만료라는 말이 없음(설정 오류)', () => [404, { error: { status: 'NOT_FOUND', message: 'Requested entity was not found' } }], 'held'], ['본문 없는 404', () => [404, {}], 'held'], ['권한 없음 403', () => [403, {}], 'held'], ['다른 앱의 토큰(그 기기만)', () => [403, { error: { details: [{ errorCode: 'SENDER_ID_MISMATCH' }] } }], 'bad'], ['한도', () => [429, {}], 'rej'], ['구글 장애', () => [503, {}], 'unk'], ['내용 거절', () => [400, { error: { status: 'INVALID_ARGUMENT' } }], 'bad'], ['응답 없음', () => 'throw', 'throw'], ['인증 실패(안 나감)', () => [200, {}], 'held', 401]]) { how = h; auth = a || 200; r = await one(env); check('② ' + nm + ' → ' + cls, (r === 'throw' ? 'throw' : M.dailyClass(r)) === cls, r); }
  how = () => [200, {}]; auth = 200; r = await one({}); check('② 비밀값이 없으면 호출 0 · 보낼 수 없음', calls.length === 0 && r.code === 'rest', r);
  { M.fcmReset(); calls = []; await Promise.all([1, 2, 3, 4, 5].map(i => M.sendOne(dev(i), txt, env, T0, google, '', 14400))); check('③ 5대를 동시에 보내도 구글 인증은 한 번', calls.filter(c => /oauth2/.test(c.u)).length === 1 && calls.length === 6, calls.length); }
  { let web = 0; try { await M.sendOne({ e: 'https://fcm.googleapis.com/fcm/send/abc', p: 'x', a: 'y' }, txt, env, T0, async u => { web++; }, '', 1); } catch (e) {} check('③ 웹 기기는 앱 길로 가지 않음', !M.isAppPush('https://fcm.googleapis.com/fcm/send/abc') && !calls.some(c => /fcm\/send\/abc/.test(c.u)) && web === 0); }

  /* 서버 명단: 앱 기기 줄 = 웹 기기 줄과 같은 모양 */
  const S = new Function('Utilities', 'safeEq', 'BigInt', [fn('PUSH_HOSTS'), fn('pushKeyCell'), 'const hex = b => Buffer.from(b).toString("hex");', fn('pushProofOk'), fn('pushB64Bytes'), fn('pushKeyUsable'), 'const DYC_TRY = 3;', fn('pushDailyTargetsPlan'), fn('PUSH_ACCT'), fn('pushAcctBest'), fn('pushOmPick')].join('\n') + '\nreturn { PUSH_HOSTS, pushKeyCell, pushProofOk, pushKeyUsable, pushDailyTargetsPlan, pushOmPick };')
    ({ DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, computeDigest: (a, s) => crypto.createHash('sha256').update(s, 'utf8').digest() }, (a, b) => a === b, BigInt);
  const key = () => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return { p: e.getPublicKey().toString('base64url'), a: crypto.randomBytes(16).toString('base64url') }; };
  const row = (e, k, o) => Object.assign(['k' + sha(e).slice(0, 32), "'" + e, 1, '', '2026-12-28', '', '2026-12-28', S.pushKeyCell(k), '', ''], o || {}), AC = 'h' + 'a'.repeat(24), W = 'https://fcm.googleapis.com/fcm/send/web1';
  const k1 = key(), k2 = key(), opt = { claims: [], run: 'r', limit: 50, lat: {}, now: T0 };
  check('④ 앱 주소를 서버가 받아 줌 · 키 모양 통과', S.PUSH_HOSTS.test(ep(1)) && S.pushKeyUsable(k1.p, k1.a) && !!S.pushKeyCell(k1) && ep(1).length <= 800);
  let p = S.pushDailyTargetsPlan([row(W, k1, { 9: AC, 6: '2026-12-27' }), row(ep(1), k2, { 9: AC })], '', [], '', '', opt); check('④ 같은 계정이 웹과 앱에서 모두 켜도 한 대만(나중에 쓴 앱)', p.items.length === 1 && p.items[0].e === ep(1) && p.dup === 1, p);
  p = S.pushDailyTargetsPlan([row(W, k1, { 9: AC, 8: 1 }), row(ep(1), k2, { 9: AC })], '', [], '', '', opt); check('④ 대표 계정은 공용 원고를 앱으로도 겹쳐 받지 않음', p.items.length === 0, p);
  p = S.pushOmPick([row(ep(1), k2, { 8: 1 })], ''); check('④ 대표 기기가 앱이면 대표 원고 대상 = 앱 한 대', p.items.length === 1 && p.items[0].e === ep(1), p);
  check('⑤ 토큰이 바뀌면 예전 줄의 증명값으로 같은 기기 확인 · 남의 증명은 거절', S.pushProofOk(row(ep(1), k1), ep(2), sha(k1.a + '|' + ep(2))) && !S.pushProofOk(row(ep(1), k1), ep(2), sha(k2.a + '|' + ep(2))) && !S.pushProofOk(row(ep(1), k1), ep(3), sha(k1.a + '|' + ep(2))));
  { let sent = 0; const P = require('./push-owner-test.js'), day = '2026-12-29', rec = []; const z = await P.run({ sha: 'a'.repeat(40), request: '123-1', now: () => T0 + 60000, msg: { mid: 'owner-20261229-v1', msha: 'b'.repeat(64), mday: day }, claim: async () => ({ ok: true, item: { e: ep(1) } }), send: async () => { sent++; return { statusCode: 404 }; }, done: async b => { rec.push(b.status); return { ok: true }; } });
    check('⑥ GitHub 예비 길은 앱 기기에 보내지 않고 실패(안 나감)로 기록', sent === 0 && rec.join() === 'failed', [z, rec]); }
  /* ⑦ 스위치(APP_PUSH_ON) 기본 꺼짐 · 웹 푸시로만 보내는 길이 앱 줄을 지우지 않음 — 실제 서버 함수 + 가짜 시트 */
  { const NAMES = ['PUSH_HOSTS', 'APP_PUSH_RE', 'isAppRow', 'appPushOpen', 'pushKeyCell', 'pushB64Bytes', 'pushKeyUsable', 'pushProofOk', 'pushCodes', 'pushSub', 'pushOmPick', 'pushOmTargets', 'pushList', 'opsAlertClaim', 'pushDailyTargetsPlan', 'PUSH_ACCT', 'pushAcctBest'];
    const G0 = { opened: 0 }; const mk = (on, rows, x) => { const P = Object.assign({ PUSH_TEST_ENABLED: '1' }, on == null ? {} : { APP_PUSH_ON: on }, x || {}), R = rows.map(r => r.slice());
      const sh = { getRange: (r, c, n, m) => ({ setValue: v => { R[r - 2][c - 1] = v; }, setValues: v => v.forEach((a, i) => a.forEach((z, j) => { R[r - 2 + i][c - 1 + j] = z; })) }), appendRow: l => R.push(l), deleteRow: i => R.splice(i - 2, 1) }, prop = { getProperty: k => P[k] == null ? null : P[k], setProperty: (k, v) => { P[k] = String(v); } };
      const env2 = { PropertiesService: { getScriptProperties: () => prop }, pushSheet: () => { G0.opened++; return sh; }, pushRows: () => R.map(r => r.slice()), book: () => ({ getSheetByName: () => sh }), SH_PUSH: 'x', uKey: v => 'k' + v, cellSafe: v => "'" + v, pushId: e => sha(e).slice(0, 32), ymd: () => '2026-12-29', pushGoneHas: () => false, pushOwnerOf: b => b.s === 'own' ? 1 : null, pushAcctOf: b => b.s ? AC : '',
        pushIsOpen: () => true, PUSH_MAX: 5000, PUSH_PV_MAX: 20, DYC_TRY: 3, pushHeadFix: () => {}, pushDgSave: () => {}, pushTraceDrop: () => true, pushStalePlan: () => ({ stale: 0 }), pushDailyLedgerGet: () => [], ownerTestLedger: () => [], ownerCurBind: id => { P.PUSH_TEST_DEVICE_ID = id; }, pushPrune: () => {}, pushSentMap: () => ({}), parseJ: (t, d) => { try { return JSON.parse(t) || d; } catch (e) { return d; } }, safeEq: (a, b) => a === b, hex: b => Buffer.from(b).toString('hex'),
        Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, computeDigest: (a, z) => crypto.createHash('sha256').update(z, 'utf8').digest() } };
      return Object.assign(new Function(...Object.keys(env2), NAMES.map(fn).join('\n') + '\nreturn { pushSub, pushOmTargets, pushList, opsAlertClaim, appPushOpen };')(...Object.values(env2)), { P, R }); };
    const webRow = row(W, k1, { 8: 1, 9: AC, 3: '11680' }), appRow = row(ep(1), k2, { 8: 1, 9: AC, 3: '11680' }), idOf = r => String(r[0]).slice(1);
    for (const on of [null, '0', 'true']) { const G = mk(on, [webRow], { PUSH_TEST_DEVICE_ID: idOf(webRow) }), before = JSON.stringify([G.P, G.R]); G0.opened = 0;
      let q = G.pushSub({ e: ep(1), k: k2, m: 1, s: 'own' }); check('⑦ 스위치 ' + on + ': 앱 신청을 받지 않고 대표 웹 연결도 그대로', q.ok === false && q.code === 'app_off' && JSON.stringify([G.P, G.R]) === before, q);
      q = G.pushSub({ e: ep(2), k: k2, m: 1, prev: idOf(webRow), pf: sha(k1.a + '|' + ep(2)), chg: 1 }); check('⑦ 스위치 ' + on + ': 주소 바뀜 요청으로도 앱으로 옮기지 않음', q.code === 'app_off' && JSON.stringify([G.P, G.R]) === before, q); check('⑦ 스위치 ' + on + ': 거절할 때 시트를 열지도(없으면 만들지도) 않음', G0.opened === 0, G0.opened);
      q = G.pushSub({ e: W + 'b', k: k2, m: 1 }); check('⑦ 스위치 ' + on + ': 웹 신청은 지금처럼 됨', q.ok === true && G.R.length === 2 && !G.appPushOpen(), q); }
    { const G = mk('1', [webRow], { PUSH_TEST_DEVICE_ID: idOf(webRow) }), q = G.pushSub({ e: ep(1), k: k2, m: 1, s: 'own' }); check('⑦ 켜면 앱 신청을 받고 대표 기기가 앱으로 바뀜', q.ok && q.o === 1 && G.appPushOpen() && G.P.PUSH_TEST_DEVICE_ID === q.id && G.pushOmTargets().items.length === 1 && G.pushOmTargets().items[0].e === ep(1), q); }
    { const G = mk(null, [webRow, appRow], { PUSH_TEST_DEVICE_ID: idOf(appRow) }), t = G.pushOmTargets(); check('⑦ 켰다가 다시 끄면 대표 원고는 웹 기기로', t.items.length === 1 && t.items[0].e === W, t); }
    { const G = mk('1', [webRow, appRow]), t = G.pushList({ mode: 'u', g: ['11680'] }), z = G.pushList({ mode: 'm' }); check('⑦ 웹 푸시 깨우기 명단에 앱 기기를 넣지 않음(404 로 신청 줄이 지워지지 않게)', t.total === 1 && t.items[0].e === W && z.total === 1, [t, z]); }
    { const Q = JSON.stringify([{ st: 'new', ts: 1 }]), G = mk('1', [appRow], { PUSH_TEST_DEVICE_ID: idOf(appRow), OPS_ALERT_Q: Q }), c = G.opsAlertClaim(); check('⑦ 운영 알림: 대표 기기가 앱이면 웹 푸시로 부르지 않고 대기 줄도 그대로', c.ok && c.n === 0 && !c.item && G.P.OPS_ALERT_Q === Q, c);
      const H = mk('1', [webRow], { PUSH_TEST_DEVICE_ID: idOf(webRow), OPS_ALERT_Q: Q }), d = H.opsAlertClaim(); check('⑦ 운영 알림: 웹 기기는 지금처럼', d.ok && d.n === 1 && d.item.e === W, d); }
    check('⑦ 공개 열쇠 답에 앱 알림 열림 여부가 실림', /act === 'pushKey'\) return out\(\{ ok: true, key: [^\n]+ app: appPushOpen\(\) \? 1 : 0 \}\)/.test(GS)); }
  /* ⑧ 한 휴대폰에 두 번 오는 일(#1017): 계정 표식이 둘 다 있으면 한 대, 한쪽이 로그인 전이면 같은 사람인지 알 수 없어 두 대 → 그쪽에서 로그인하면 바로 한 대 */
  { const t = (wac, aac) => S.pushDailyTargetsPlan([row(W, k1, { 9: wac }), row(ep(1), k2, { 9: aac })], '', [], '', '', opt).items.length;
    check('⑧ 앱·웹 모두 로그인 → 한 대', t(AC, AC) === 1); check('⑧ 앱만 로그인·웹은 로그인 전 → 두 대(#1017 에서 [여기서는 그만 받기]로 다룸)', t('', AC) === 2); check('⑧ 다른 계정은 각각 한 대', t('h' + 'b'.repeat(24), AC) === 2); }

  console.log('안드로이드 앱 알림: ' + pass + '개 통과, ' + fail + '개 실패'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
