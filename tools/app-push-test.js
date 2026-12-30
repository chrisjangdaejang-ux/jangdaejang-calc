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
  const tok = i => 'dGVzdC10b2tlbg' + i + ':APA91b' + 'x'.repeat(120), ep = i => M.APP_PUSH + tok(i), dev = i => ({ id: sha(ep(i)).slice(0, 32), e: ep(i), p: 'P', a: 'A' });
  let calls = [], how = () => [200, { name: 'projects/zy-test/messages/1' }], auth = 200;
  const google = async (u, o) => { calls.push({ u, o }); await new Promise(r => setImmediate(r)); if (/oauth2/.test(u)) return new Response(JSON.stringify(auth === 200 ? { access_token: 'AT', expires_in: 3599 } : {}), { status: auth }); const r = how(u, o); if (r === 'throw') throw Error('timeout'); return new Response(JSON.stringify(r[1] || {}), { status: r[0] }); };
  const txt = JSON.stringify({ t: 'dy', mid: 'daily-20261229-v1', msha: 'a'.repeat(64), day: '2026-12-29', ti: '제목', bd: '둘째 줄', st: 29000000 });
  const one = async (e, x) => { M.fcmReset(); calls = []; try { return await M.sendOne(dev(1), txt, e, T0, google, '', 14400); } catch (z) { return 'throw'; } };

  let r = await one(env), m = JSON.parse(calls[1].o.body).message, jwt = decodeURIComponent(/assertion=([^&]+)/.exec(calls[0].o.body)[1]).split('.'), v = crypto.createVerify('RSA-SHA256'); v.update(jwt[0] + '.' + jwt[1]);
  check('① 접수', r.ok === true && r.code === 200, r); check('① 서명이 서비스 계정 키로 맞음', v.verify(publicKey, Buffer.from(jwt[2], 'base64url')));
  check('① 우선순위 높음 · 4시간 보관 · 알림 칸 없음(앱이 직접 띄움) · 바꿔치기 없음', m.android.priority === 'HIGH' && m.android.ttl === '14400s' && !m.notification && !m.android.collapse_key && m.token === tok(1), m);
  check('① 내용은 웹 알림과 같은 칸, 값은 모두 글자', JSON.stringify(m.data) === JSON.stringify({ t: 'dy', mid: 'daily-20261229-v1', msha: 'a'.repeat(64), day: '2026-12-29', ti: '제목', bd: '둘째 줄', st: '29000000' }), m.data);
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
  console.log('안드로이드 앱 알림: ' + pass + '개 통과, ' + fail + '개 실패'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
