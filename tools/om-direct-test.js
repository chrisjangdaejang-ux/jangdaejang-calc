/* 대표 아침 비서톡 직접 발송(원고를 알림에 실어 08:00 — worker/src/morning.js, 서버 v169, sw.js) — 실행: node tools/om-direct-test.js
   대표 12/18 11:37 '사슬이 너무 길다 — 알림이 매일 확실히 와야 연다'. 아무것도 실제로 보내지 않아요(가짜 서버·가짜 푸시 중계).
   ① 암호화: 휴대폰(받는 쪽)이 RFC 8291 대로 풀 수 있는지 node crypto 로 직접 풀어 봄 ② VAPID 서명 검증 ③ 원고 검사·알림 내용
   ④ 08:00 발송 흐름(보냄·이미 보냄·검사 보류·원고 없음·비밀값 없음·만료 기기)·07:00 점검 ⑤ 서버 대표 기기 고르기·발송 기록 ⑥ 화면 알림 신청(공개 키·운영자 세션은 미리 보기 기기만) ⑦ 서비스 워커 */
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');

(async () => {
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'omd-'));
  fs.copyFileSync(path.join(ROOT, 'worker', 'src', 'morning.js'), path.join(TMP, 'morning.mjs'));
  const M = await import(path.join(TMP, 'morning.mjs'));

  /* ① 암호화 → 받는 쪽이 풀기 */
  const ua = crypto.createECDH('prime256v1'); ua.generateKeys();
  const uaPub = ua.getPublicKey(), auth = crypto.randomBytes(16);
  const text = JSON.stringify({ t: 'om', mid: 'owner-20261218-v2', ti: '좋은 아침이에요', bd: '서울 매매 3주 연속 하락, 전세는 상승' });
  const body = Buffer.from(await M.encryptPayload(text, b64u(uaPub), b64u(auth)));
  const salt = body.slice(0, 16), rs = body.readUInt32BE(16), idl = body[20], asPub = body.slice(21, 21 + idl), ct = body.slice(21 + idl);
  const shared = ua.computeSecret(asPub);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', shared, auth, Buffer.concat([Buffer.from('WebPush: info\0'), uaPub, asPub]), 32));
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  let plain = '';
  try { const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce); d.setAuthTag(ct.slice(-16)); const pt = Buffer.concat([d.update(ct.slice(0, -16)), d.final()]); plain = pt.slice(0, pt.lastIndexOf(2)).toString('utf8'); } catch (e) { plain = 'ERR ' + e.message; }
  check('① 암호화(aes128gcm): 휴대폰이 풀면 보낸 글 그대로 · 머리(소금 16·기록 4096·키 65)', plain === text && rs === 4096 && idl === 65 && asPub[0] === 4, [plain.slice(0, 60), rs, idl]);
  check('① 매번 다른 소금·임시 키(같은 글도 다른 암호문)', Buffer.compare(Buffer.from(await M.encryptPayload(text, b64u(uaPub), b64u(auth))), body) !== 0);
  let badKey = ''; try { await M.encryptPayload(text, 'abc', b64u(auth)); } catch (e) { badKey = e.message; }
  check('① 모양이 틀린 공개 키는 보내지 않음', badKey === 'bad_keys', badKey);

  /* ② VAPID 서명 */
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = privateKey.export({ format: 'jwk' }), pub = b64u(Buffer.concat([Buffer.from([4]), unb(jwk.x), unb(jwk.y)]));
  const ah = await M.vapidAuth('https://fcm.googleapis.com/fcm/send/abc', pub, jwk.d, Date.parse('2026-12-18T23:00:00Z'));
  const tk = (/vapid t=([^,]+), k=(.+)$/.exec(ah) || []);
  const [h, c, sg] = String(tk[1] || '').split('.');
  const claims = JSON.parse(unb(c || '').toString() || '{}');
  const okSig = !!tk[1] && crypto.verify('sha256', Buffer.from(h + '.' + c), { key: publicKey, dsaEncoding: 'ieee-p1363' }, unb(sg));
  check('② VAPID: ES256 서명 검증됨 · aud=중계 주소 출처 · 12시간 · k=공개 키', okSig && claims.aud === 'https://fcm.googleapis.com' && claims.exp === Math.floor(Date.parse('2026-12-18T23:00:00Z') / 1000) + 43200 && tk[2] === pub, claims);

  /* ③ 원고 검사·알림 내용 */
  const day = '2026-12-19', om = { v: '2', id: 'owner-20261219-v1', date: day, from: day, to: day, send: true, text: '좋은 아침이에요! 12월 19일 토요일입니다. 오늘 챙길 소식이에요.\n\n**서울 매매 3주 연속 하락, 전세는 상승**\n본문이 이어져요. 숫자와 출처가 있어요.' };
  om.sha256 = await M.sha256hexBytes(om.text);
  check('③ 오늘 원고 통과', (await M.checkMsg(om, day)) === '');
  check('③ 어제 원고·send 꺼짐·해시 다름·id 날짜 다름은 막음', (await M.checkMsg(om, '2026-12-20')) === 'date' && (await M.checkMsg(Object.assign({}, om, { send: false }), day)) === 'send' && (await M.checkMsg(Object.assign({}, om, { text: om.text + '!' }), day)) === 'sha_mismatch' && (await M.checkMsg(Object.assign({}, om, { id: 'owner-20261218-v1' }), day)) === 'id' && (await M.checkMsg(null, day)) === 'v');
  const pl = M.payloadOf(om);
  check('③ 알림 내용: 원고 id·해시·날짜 + 첫 줄·핵심 제목(굵게 표시 없앰)', pl.t === 'om' && pl.mid === om.id && pl.msha === om.sha256 && pl.day === day && /^좋은 아침이에요/.test(pl.ti) && pl.bd === '서울 매매 3주 연속 하락, 전세는 상승', pl);
  check('③ 알림 몸통 크기(웹 푸시 4KB 안)', Buffer.byteLength(JSON.stringify(pl)) < 1500);

  /* ④ 08:00 발송 흐름 */
  const env = { GAS_URL: 'https://x', PUSH_TOKEN: 't', VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: jwk.d };
  const T0 = Date.parse('2026-12-18T23:00:00Z');   // 12/19 08:00 KST
  check('④ 08:00~08:59 발송 · 07:00~07:09 점검 · 그 밖은 없음', M.phaseOf(T0) === 'send' && M.phaseOf(T0 + 59 * 6e4) === 'send' && M.phaseOf(T0 + 60 * 6e4) === '' && M.phaseOf(T0 - 60 * 6e4) === 'check' && M.phaseOf(T0 - 50 * 6e4) === '' && M.phaseOf(T0 - 30 * 6e4) === 'pre' && M.phaseOf(T0 - 20 * 6e4) === '');
  const fake = (o) => { const calls = []; return { calls, gas: async b => { calls.push(b); if (b.action === 'pushTestStatus') return { ok: true, ledger: o.ledger || [], log: o.log || [] }; if (b.action === 'pushOmTargets') return { ok: true, items: o.items || [], own: (o.items || []).length, noKey: 0 }; if (b.action === 'pushOmLedger') return b.claim ? { ok: true, request: 'cf-1' } : { ok: true }; if (b.action === 'pushTestNote') return { ok: true }; return null; } }; };
  const T = [{ id: 'a'.repeat(32), e: 'https://fcm.googleapis.com/fcm/send/1', p: b64u(uaPub), a: b64u(auth) }, { id: 'b'.repeat(32), e: 'https://fcm.googleapis.com/fcm/send/2', p: b64u(uaPub), a: b64u(auth) }];
  let f = fake({ items: T }), sent = [];
  let r = await M.morning(env, T0, { om, gas: f.gas, sendOne: async (t, txt) => { sent.push([t.id, JSON.parse(txt).mid]); return t.id[0] === 'a' ? { ok: true } : { ok: false, gone: true }; } });
  const led = f.calls.find(x => x.action === 'pushOmLedger' && !x.claim);
  check('④ 보냄: 대표 기기 2대 중 1대 성공 · 만료 1대는 지우라고 알림 · 발송 기록 남김', r.act === 'send' && r.okN === 1 && r.gone === 1 && sent.length === 2 && sent.every(s => s[1] === om.id) && led && led.mid === om.id && led.msha === om.sha256 && led.day === day && led.okN === 1 && led.n === 2 && led.gone.join() === 'b'.repeat(32), [r, led]);
  f = fake({ items: T, ledger: [{ mid: om.id, msha: om.sha256, status: 'accepted' }] }); sent = [];
  r = await M.morning(env, T0 + 10 * 6e4, { om, gas: f.gas, sendOne: async () => { sent.push(1); return { ok: true }; } });
  check('④ 이미 보낸 원고(옛 GitHub 길이 먼저 보냈어도)는 다시 안 보냄', r.why === 'already_sent' && !sent.length, r);
  f = fake({ items: T, log: [{ mid: om.id, result: 'hold:gate_failed:⑤ 금지 문구' }] }); sent = [];
  r = await M.morning(env, T0, { om, gas: f.gas, sendOne: async () => { sent.push(1); return { ok: true }; } });
  check('④ GitHub 검사가 보류한 원고는 안 보냄', r.why === 'gate_hold' && !sent.length, r);
  f = fake({ items: T }); sent = [];
  r = await M.morning(env, T0, { om: Object.assign({}, om, { date: '2026-12-18', from: '2026-12-18', to: '2026-12-18' }), gas: f.gas, sendOne: async () => { sent.push(1); return { ok: true }; } });
  check('④ 오늘 원고가 없으면 아무것도 안 보냄(자동 뉴스 같은 대체물 없음)', r.act === 'skip' && /^msg_/.test(r.why) && !sent.length && !f.calls.length, r);
  r = await M.morning({ GAS_URL: 'x' }, T0, { om });
  check('④ 비밀값이 없으면 아무것도 안 함(예전 GitHub 길이 그대로)', r.why === 'no_secrets');
  f = fake({ items: [] });
  r = await M.morning(env, T0 - 60 * 6e4, { gas: f.gas });
  const note = f.calls.find(x => x.action === 'pushTestNote');
  check('④ 07:00 점검: 원고를 실을 대표 기기 0대면 운영 메일(사유에 버튼 이름)', r.act === 'check' && r.why === 'no_target' && note && /07:00 점검/.test(note.reason) && /휴대폰 알림 켜기/.test(note.reason), [r, note]);
  f = fake({ items: T }); r = await M.morning(env, T0 - 60 * 6e4, { gas: f.gas });
  check('④ 07:00 점검: 대표 기기 있으면 조용히', r.why === 'ok' && r.n === 2 && !f.calls.some(x => x.action === 'pushTestNote'));
  const hits = []; const s1 = await M.sendOne(T[0], text, env, T0, async (u, o) => { hits.push([u, o.headers, o.body.length]); return { status: 201 }; });
  check('④ 중계로 보내는 요청: aes128gcm·Urgency high·TTL·VAPID 머리', s1.ok && hits[0][1]['Content-Encoding'] === 'aes128gcm' && hits[0][1].Urgency === 'high' && hits[0][1].TTL === '3600' && /^vapid t=/.test(hits[0][1].Authorization) && hits[0][2] > 100, hits[0] && hits[0][1]);
  check('④ 정해진 중계 주소만', (await M.sendOne(Object.assign({}, T[0], { e: 'https://evil.example/x' }), text, env, T0, async () => ({ status: 201 }))).code === 'host');

  /* ⑤ 서버(v169): 대표 기기 고르기·발송 기록 */
  const gs = fs.readFileSync(path.join(ROOT, 'tools', 'agent-backend.gs'), 'utf8');
  const cut = (a, b) => gs.slice(gs.indexOf(a), gs.indexOf(b, gs.indexOf(a)));
  const pick = new Function(cut('function pushOmTargetsPlan', 'function pushOmTargets()') + '\nreturn pushOmTargetsPlan;')();
  const ky = JSON.stringify({ p: b64u(uaPub), a: b64u(auth) });
  const rows = [['k' + 'a'.repeat(32), 'https://fcm.googleapis.com/1', 1, '', '', '', '', ky, 1], ['k' + 'b'.repeat(32), 'https://fcm.googleapis.com/2', 1, '', '', '', '', ky, ''], ['k' + 'c'.repeat(32), 'https://fcm.googleapis.com/3', 1, '', '', '', '', '', 1], ['k' + 'd'.repeat(32), 'https://fcm.googleapis.com/4', 0, '', '', '', '', ky, 1], ['k' + 'e'.repeat(32), "'https://fcm.googleapis.com/5", 1, '', '', '', '', ky, '']];
  const pk = pick(rows, 'e'.repeat(32));
  check('⑤ 대표 기기: 운영자 계정으로 켠 기기 + 예전 고정 대표 번호 · 아침 끈 기기·공개 키 없는 기기·지인 기기(대표 표시 없음)는 제외', pk.map(x => x.id[0]).join() === 'a,e' && pk[1].e === 'https://fcm.googleapis.com/5' && pk[0].p === b64u(uaPub), pk.map(x => x.id[0]));
  const OWNER_MID = (/const OWNER_MID = (\/[^;]+\/);/.exec(gs) || [])[1];
  const lp = new Function('OWNER_MID', cut('function pushOmLedgerPlan', 'function pushOmLedger(b)') + '\nreturn pushOmLedgerPlan;')(eval(OWNER_MID));
  const NOW = Date.parse('2026-12-18T23:01:00Z'), B = { mid: 'owner-20261219-v1', msha: 'f'.repeat(64), day: '2026-12-19', n: 2, okN: 1 };
  const e1 = lp([], B, NOW);
  check('⑤ 발송 기록: 앱·표시 확인이 쓰는 모양(mid·msha·day·accepted)', e1.entry && e1.entry.status === 'accepted' && e1.entry.mid === B.mid && e1.entry.day === '2026-12-19' && e1.entry.via === 'cf' && Number.isFinite(e1.entry.at), e1);
  check('⑤ 0대 성공은 failed(다음 예약 실행이 다시 시도) · 이미 accepted 면 거절 · 날짜 다르면 거절', lp([], Object.assign({}, B, { okN: 0 }), NOW).entry.status === 'failed' && lp([e1.entry], B, NOW).err === 'message_already_sent' && lp([], Object.assign({}, B, { day: '2026-12-18' }), NOW).err === 'message_invalid');
  const ownOf = new Function('sessionUser', 'bIsAdmin', cut('function pushOwnerOf', 'function pushHeadFix') + '\nreturn pushOwnerOf;');
  const po = ownOf(s => { if (s === 'good') return { k: '777' }; if (s === 'other') return { k: '888' }; throw Error('auth'); }, k => k === '777');
  check('⑤ 대표 표시: 운영자 카카오 세션이면 1 · 다른 회원 0 · 세션 없음·틀림은 그대로(null)', po({ s: 'good' }) === 1 && po({ s: 'other' }) === 0 && po({}) === null && po({ s: 'bad' }) === null);
  const keyCell = new Function(cut('function pushKeyCell', 'function pushOwnerOf') + '\nreturn pushKeyCell;')();
  check('⑤ 공개 키 칸: 모양 맞을 때만 저장', keyCell({ p: b64u(uaPub), a: b64u(auth) }) === ky && keyCell({ p: 'x', a: 'y' }) === '' && keyCell(null) === '');
  check('⑤ 서버 판 v170 · 새 요청은 PUSH_TOKEN 인증', /const SERVER_VERSION = 'v(?:1(?:7[0-9]|[89][0-9])|[2-9]\d\d)';/.test(gs) && /pushOmTargets'\) return pushTok\(b\) \?/.test(gs) && /pushOmLedger'\) return pushTok\(b\) \?/.test(gs));

  /* ⑥ 화면 알림 신청 */
  global.window = global; global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  global.JDJ_AUTH = { sessTok: () => 'a'.repeat(64) };
  const AP = require('../assets/asst-push.js');
  const keys = { p: b64u(uaPub), a: b64u(auth) };
  const s0 = AP.subBody('https://fcm.googleapis.com/x', {}, false, '', keys), s1b = AP.subBody('https://fcm.googleapis.com/x', {}, true, '', keys);
  check('⑥ 신청: 공개 키는 함께 · 카카오 로그인 세션은 미리 보기 여부와 상관없이 보냄(12/18 20:14 대표 휴대폰이 미리 보기 기기가 아니라 대표 기기 0대)', s0.k && s0.k.p === keys.p && s0.s === 'a'.repeat(64) && s1b.s === 'a'.repeat(64));
  global.JDJ_AUTH = { sessTok: () => '' };
  check('⑥ 로그인 안 한 기기: 세션 없음', !('s' in AP.subBody('https://fcm.googleapis.com/x', {}, false, '', keys)));
  global.JDJ_AUTH = { sessTok: () => 'a'.repeat(64) };
  check('⑥ 모양 틀린 키는 안 보냄', !('k' in AP.subBody('https://fcm.googleapis.com/x', {}, false, '', { p: 'x', a: 'y' })));
  check('⑥ 브라우저 구독에서 공개 키 꺼내기', JSON.stringify(AP.keysOf({ toJSON: () => ({ keys: { p256dh: keys.p, auth: keys.a } }) })) === JSON.stringify(keys) && AP.keysOf({}) === null);

  /* ⑦ 서비스 워커 */
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const omP = new Function(sw.slice(sw.indexOf('function omPayload'), sw.indexOf('async function omShow')) + '\nreturn omPayload;')();
  const ev = j => ({ data: { json: () => j } });
  check('⑦ 실려 온 원고: 모양 맞으면 바로 띄움 · 틀리면 예전 길', !!omP(ev(pl)) && omP(ev(pl)).bd === pl.bd && omP(ev(Object.assign({}, pl, { mid: 'owner-20261218-v1' }))) === null && omP(ev({ t: 'x' })) === null && omP({}) === null);
  check('⑦ 실려 온 원고는 서버에 다시 묻지 않음(omShow 는 기기 저장만)', /const om = omPayload\(e\)(, rp = om \? null : rpPayload\(e\))?;/.test(sw) && /\(om \? omShow\(om\) : (rp \? rpShow\(rp\) : )?asstText\(\)\)/.test(sw) && !/fetch|J\(/.test(sw.slice(sw.indexOf('async function omShow'), sw.indexOf("self.addEventListener('push'"))));

  /* 배포 */
  const wf = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'worker-deploy.yml'), 'utf8'), idx = fs.readFileSync(path.join(ROOT, 'worker', 'src', 'index.js'), 'utf8');
  check('배포: 새 서버에 기존 알림 열쇠·서버 토큰(새 비밀값 없음) · 예약 실행에서 morning', /PUSH_TOKEN: \$\{\{ secrets\.PUSH_TOKEN \}\}/.test(wf) && /VAPID_PRIVATE_KEY:String\(process\.env\.VAPID_PRIVATE_KEY/.test(wf) && /morning\(env, ev && ev\.scheduledTime/.test(idx));
  console.log(`대표 아침 비서톡 직접 발송: ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('시험 오류', e && e.stack); process.exit(1); });
