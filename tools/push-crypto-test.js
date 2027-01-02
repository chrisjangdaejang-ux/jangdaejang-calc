/* 웹 푸시 암호화 왕복 시험(대표 12/23 '비서톡 알림 안 왔는데?' — 푸시 서비스 접수 1/1, 휴대폰 표시·수신 확인 없음) — 실행: node tools/push-crypto-test.js
   Cloudflare 가 실제로 쓰는 함수(worker/src/morning.js encryptPayload·vapidAuth·sendOne·payloadOf·testPayload·dailyPayloadOf)로 암호화하고,
   브라우저처럼 만든 기기 키(P-256 + 16바이트 auth)로 '다른 구현'(node:crypto — ECDH·HKDF·AES-128-GCM, RFC 8291)이 풀어 봄.
   ① 대표 원고(om)·시험 알림(omt)·공용 원고(dy) 모두 풀리고 글자가 같음 · 기록 크기 4096 · 끝 구분 바이트 2 · 키 길이 65 · 4096 바이트 안
   ② 풀린 내용을 실제 서비스 워커(sw.js omPayload)가 받아 들임(모양 검사 통과) — 서버·서비스 워커 모양이 어긋나면 여기서 걸림
   ③ 요청 머리: aes128gcm · TTL · Urgency high · Topic · Authorization 'vapid t=…, k=…' · JWT aud = 푸시 주소 출처 · exp 24시간 안 · sub https/mailto · ES256 서명이 공개 키로 확인됨
   ④ 다른 기기 키로는 풀리지 않음(엉뚱한 줄 키를 쓰면 휴대폰이 조용히 버림 — 그 경우를 가려내는 기준)
   비밀값·실제 기기 키·주소는 쓰지 않음(시험 안에서 만든 키만) */
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const b64u = b => Buffer.from(b).toString('base64url');

/* 브라우저 쪽 복호화(RFC 8291 + RFC 8188, 다른 구현) */
function decrypt(body, dev) {
  const salt = body.subarray(0, 16), rs = body.readUInt32BE(16), idlen = body[20], asPub = body.subarray(21, 21 + idlen), ct = body.subarray(21 + idlen);
  const shared = dev.ecdh.computeSecret(asPub);
  const info = Buffer.concat([Buffer.from('WebPush: info\0'), dev.pub, asPub]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', shared, dev.auth, info, 32));
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce);
  d.setAuthTag(ct.subarray(ct.length - 16));
  const pt = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  let end = pt.length - 1; while (end >= 0 && pt[end] === 0) end--;
  return { rs, idlen, delim: pt[end], text: pt.subarray(0, end).toString('utf8') };
}
function device() {
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  return { ecdh, pub: ecdh.getPublicKey(), auth: crypto.randomBytes(16) };
}

(async () => {
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'pcry-'));
  fs.copyFileSync(path.join(ROOT, 'worker', 'src', 'morning.js'), path.join(TMP, 'morning.mjs'));
  const M = await import(path.join(TMP, 'morning.mjs'));
  const dev = device(), other = device();
  const now = Date.parse('2026-12-22T23:00:00Z');   // 12/23 08:00 KST
  const text = '**장대장님, 좋은 아침이에요 — 오늘 서울 아파트 흐름**\n서울 아파트값이 3주 연속 올랐어요. 강남·서초·송파가 0.2% 올랐고 대출 규칙은 그대로예요. 눌러서 자세히 확인해 보세요.\n셋째 줄';
  const om = { id: 'owner-20261223-v1', sha256: crypto.createHash('sha256').update(text).digest('hex'), date: '2026-12-23', text };
  const dy = { id: 'daily-20261223-v1', sha256: 'c'.repeat(64), day: '2026-12-23', text: '{name}, 좋은 아침이에요\n오늘은 전국 아파트 거래량을 짚어 볼게요. 지난주보다 늘었어요.' };
  const cases = [['om', M.payloadOf(om)], ['omt', M.testPayload(now)], ['dy', M.dailyPayloadOf(dy)]];

  /* 실제 서비스 워커의 omPayload */
  const SW = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), ev = {};
  const ctx = { console, URL, TextEncoder, crypto: crypto.webcrypto, AbortSignal, setTimeout, clearTimeout, location: new URL('https://chrisjangdaejang-ux.github.io/jangdaejang-calc/sw.js'), importScripts(u) { if (/ack-queue/.test(u)) vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/ack-queue.js'), 'utf8'), ctx); }, caches: {}, indexedDB: {}, fetch: async () => ({ ok: false }) };
  ctx.self = { location: ctx.location, addEventListener: (n, f) => { ev[n] = f; }, registration: {}, clients: {} };
  vm.createContext(ctx); vm.runInContext(SW + '\n;globalThis.__omPayload = omPayload;', ctx);

  for (const [k, p] of cases) {
    const js = JSON.stringify(p);
    const body = Buffer.from(await M.encryptPayload(js, b64u(dev.pub), b64u(dev.auth)));
    let r = null; try { r = decrypt(body, dev); } catch (e) { r = { err: String(e.message) }; }
    check('① ' + k + ': 다른 구현으로 풀림 · 글자 같음', r && r.text === js, r);
    check('① ' + k + ': 기록 크기 4096 · 키 길이 65 · 끝 구분 바이트 2 · 4096 바이트 안', r && r.rs === 4096 && r.idlen === 65 && r.delim === 2 && body.length <= 4096, [r && r.rs, r && r.idlen, r && r.delim, body.length]);
    const got = ctx.__omPayload({ data: { json: () => JSON.parse(r.text) } });
    check('② ' + k + ': 서비스 워커 omPayload 가 받아 들임(t 같음)', got && got.t === k, got);
    let bad = null; try { decrypt(body, other); bad = 'decrypted'; } catch (e) { bad = 'fail'; }
    check('④ ' + k + ': 다른 기기 키로는 안 풀림', bad === 'fail', bad);
  }

  /* ③ 요청 머리 · VAPID */
  const vk = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = vk.privateKey.export({ format: 'jwk' }), vpub = b64u(Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]));
  const env = { VAPID_PUBLIC_KEY: vpub, VAPID_PRIVATE_KEY: jwk.d };
  let req = null;
  const ep = 'https://fcm.googleapis.com/fcm/send/test-device-token';
  const r = await M.sendOne({ id: 'a'.repeat(32), e: ep, p: b64u(dev.pub), a: b64u(dev.auth) }, JSON.stringify(cases[1][1]), env, now, async (u, o) => { req = { u, o }; return { status: 201 }; });
  check('③ 201 → ok · 응답 번호', r.ok === true && r.code === 201, r);
  const h = req && req.o.headers || {};
  check('③ 머리: Content-Encoding aes128gcm · application/octet-stream · TTL 숫자 · Urgency high · Topic 32자 안 URL 안전 글자', h['Content-Encoding'] === 'aes128gcm' && h['Content-Type'] === 'application/octet-stream' && /^\d+$/.test(h.TTL) && +h.TTL > 0 && h.Urgency === 'high' && /^[A-Za-z0-9_-]{1,32}$/.test(h.Topic), h);
  const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=([A-Za-z0-9_-]+)$/.exec(String(h.Authorization || ''));
  check('③ Authorization: vapid t=…, k=…(k = VAPID 공개 키)', m && m[4] === vpub, h.Authorization);
  const jh = JSON.parse(Buffer.from(m[1], 'base64url')), jb = JSON.parse(Buffer.from(m[2], 'base64url'));
  check('③ JWT: ES256 · aud = 푸시 주소 출처 · exp 지금부터 24시간 안 · sub https/mailto', jh.alg === 'ES256' && jb.aud === 'https://fcm.googleapis.com' && jb.exp > now / 1000 && jb.exp <= now / 1000 + 24 * 3600 && /^(https:|mailto:)/.test(jb.sub), [jh, jb]);
  const okSig = crypto.verify('sha256', Buffer.from(m[1] + '.' + m[2]), { key: vk.publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(m[3], 'base64url'));
  check('③ JWT 서명이 VAPID 공개 키로 확인됨', okSig === true);
  const body = Buffer.from(req.o.body);
  check('③ 실제 보낸 몸통도 기기 키로 풀림', decrypt(body, dev).text === JSON.stringify(cases[1][1]));
  const r404 = await M.sendOne({ id: 'a'.repeat(32), e: ep, p: b64u(dev.pub), a: b64u(dev.auth) }, '{}', env, now, async () => ({ status: 410 }));
  check('③ 410 → gone', r404.ok === false && r404.gone === true && r404.code === 410, r404);
  const rh = await M.sendOne({ id: 'a'.repeat(32), e: 'https://evil.example/x', p: b64u(dev.pub), a: b64u(dev.auth) }, '{}', env, now, async () => ({ status: 201 }));
  check('③ 푸시 서비스가 아닌 주소는 보내지 않음', rh.ok === false && rh.code === 'host', rh);

  /* wk13 시험 알림 응답 번호 */
  const calls = [];
  const t = await M.omTest({ GAS_URL: 'x', PUSH_TOKEN: 't', VAPID_PUBLIC_KEY: 'p', VAPID_PRIVATE_KEY: 'k' }, now, { gas: async b => { calls.push(b); return b.action === 'omTestTake' ? { ok: true, take: true, single: 1, req: 1, items: [{ id: '1b00f6' + 'a'.repeat(26) }] } : { ok: true }; }, sendOne: async () => ({ ok: true, code: 201 }) });
  const done = calls.find(c => c.action === 'omTestDone');
  check('wk13 시험 알림: 기기마다 푸시 서비스 응답 번호(번호 앞 6자:응답) → omTestDone', t.okN === 1 && done && JSON.stringify(done.codes) === '["1b00f6:201"]', [t, done]);

  console.log(`push-crypto(웹 푸시 암호화 왕복): ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('오류', e); process.exit(1); });
