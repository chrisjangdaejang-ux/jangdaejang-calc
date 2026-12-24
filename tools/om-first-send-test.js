/* 대표 아침 비서톡 '08:00 첫 발송만 휴대폰에 안 옴' 회귀 시험 — 실행: node tools/om-first-send-test.js
   12/23·12/24: 08:01 첫 발송 접수 1/1(푸시 서비스 받음)인데 서비스 워커 도착(rx)·수신 확인 없음 → 08:20 다시 보낸 것은 08:20 도착·08:21 표시, 14:20 시험 알림은 바로 도착.
   세 길의 요청 머리는 TTL 3600·Urgency high·Topic 'jdjom'·같은 기기 줄로 똑같았음 → 서버 요청의 차이가 아니라 '밤새 절전한 휴대폰에 가는 첫 메시지'.
   같은 Topic 이면 푸시 서비스가 아직 못 건넨 08:01 메시지를 08:20 다시 보냄으로 바꿔치기(RFC 8030 5.4)해서, 첫 발송이 늦게라도 왔는지조차 알 수 없었음.
   고친 것(wk14·sw v855·서버 v211):
   ① 대표 원고 08:00 첫 발송·다시 보냄: Topic 머리 없음(바꿔치기 안 됨) · TTL 4시간 · Urgency high · 기기마다 응답 번호(codes)
   ② 알림 내용에 sq(a=첫 발송·r=다시 보냄)·st(보낸 시각, 분) → 서비스 워커 도착 신호 q·dl·mid → 서버가 대표 발송 로그에 'rx:번호:a|r:+N분'
   ③ 미수신 판단 8분(서버 'early' 8분과 같음) → 08:01 접수면 08:10 실행이 다시 보냄(예전 08:20)
   ④ 시험 알림·고객 회신은 예전 머리 그대로(Topic jdjom·jdjrp, TTL 1시간) */
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 500)); } };
const sha = s => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex');
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

(async () => {
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'omfs-'));
  fs.copyFileSync(path.join(ROOT, 'worker', 'src', 'morning.js'), path.join(TMP, 'morning.mjs'));
  const M = await import(path.join(TMP, 'morning.mjs'));
  const MID = 'owner-20261224-v1', txt = '대표님 좋은 아침이에요\n오늘 서울 아파트 매매가 소폭 하락했고 전세는 올랐어요. 자세한 내용은 눌러서 확인해 보세요.';
  const om = { v: '2', send: true, date: '2026-12-24', from: '2026-12-24', to: '2026-12-24', id: MID, text: txt, sha256: sha(txt) };
  const ID = '1b00f6' + 'a'.repeat(26);
  /* 실제 VAPID 키·기기 키(시험용으로 지금 만듦) */
  const vk = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }), vj = vk.privateKey.export({ format: 'jwk' });
  const vpub = b64u(Buffer.concat([Buffer.from([4]), Buffer.from(vj.x, 'base64url'), Buffer.from(vj.y, 'base64url')]));
  const dk = crypto.createECDH('prime256v1'); dk.generateKeys();
  const dev = { id: ID, e: 'https://fcm.googleapis.com/fcm/send/test-device', p: b64u(dk.getPublicKey()), a: b64u(crypto.randomBytes(16)) };
  const env = { GAS_URL: 'https://script.google.com/x', PUSH_TOKEN: 't'.repeat(30), VAPID_PUBLIC_KEY: vpub, VAPID_PRIVATE_KEY: vj.d };
  const T0 = Date.parse('2026-12-24T08:01:10+09:00');

  /* ① 08:00 첫 발송 — 실제 sendOne 으로 푸시 서비스에 가는 머리 */
  const hits = [], calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, o) => { hits.push({ u: String(u), h: o.headers, n: o.body.length }); return { status: 201 }; };
  const gas = async b => {
    calls.push(b);
    if (b.action === 'pushTestStatus') return { ok: true, ledger: [], log: [{ mid: MID, result: 'gate:ok:other' }] };
    if (b.action === 'pushOmTargets') return { ok: true, items: [dev] };
    if (b.action === 'pushOmLedger') return b.claim ? { ok: true, request: 'cf-1' } : { ok: true };
    return { ok: true };
  };
  let r;
  try { r = await M.morning(env, T0, { phase: 'send', om, gas }); } finally { globalThis.fetch = realFetch; }
  const h = hits[0] && hits[0].h;
  check('① 08:00 첫 발송: 1/1 접수 · 응답 번호 기록(1b00f6:201)', r.act === 'send' && r.okN === 1 && JSON.stringify(r.codes) === '["1b00f6:201"]', r);
  check('① Topic 머리 없음(다시 보냄이 대기 중인 첫 발송을 바꿔치기하지 않게)', h && !('Topic' in h), h);
  check('① TTL 4시간 · Urgency high · aes128gcm · VAPID', h && h.TTL === String(4 * 3600) && h.Urgency === 'high' && h['Content-Encoding'] === 'aes128gcm' && /^vapid t=[^.]+\.[^.]+\.[^,]+, k=/.test(h.Authorization), h);
  check('① 알림 크기는 웹 푸시 한도(4096바이트) 안', hits[0] && hits[0].n < 4096, hits[0] && hits[0].n);
  /* 첫 발송 내용: sq=a·st=보낸 분 */
  const pa = M.payloadOf(om, 'a', T0);
  check('② 첫 발송 내용 sq=a · st=보낸 시각(분) · id·해시 그대로', pa.sq === 'a' && pa.st === Math.floor(T0 / 60000) && pa.mid === MID && pa.msha === om.sha256 && pa.t === 'om', pa);
  check('② sq 없이 부르면 예전 모양 그대로(sq·st 없음)', !('sq' in M.payloadOf(om)) && !('st' in M.payloadOf(om)));

  /* ③ 미수신 판단 8분 → 08:10 실행이 다시 보냄(Topic 없음·TTL 4시간·sq=r) */
  check('③ 미수신 판단 8분', M.NOACK_MS === 8 * 60000);
  const led = [{ day: '2026-12-24', status: 'accepted', mid: MID, msha: om.sha256, at: T0, done: T0 + 20000 }];
  const T10 = Date.parse('2026-12-24T08:10:00+09:00');
  check('③ 08:01 접수 → 08:10 실행에서 미수신 대상', M.noAckDue({ ok: true, ledger: led }, '2026-12-24', T10).length === 1);
  check('③ 7분 지난 것은 아직 아님', M.noAckDue({ ok: true, ledger: led }, '2026-12-24', T0 + 7 * 60000).length === 0);
  const s2 = [];
  r = await M.omAckCheck(env, T10, { om, gas: async b => b.action === 'pushTestStatus' ? { ok: true, ledger: led } : b.action === 'pushOmNoAck' ? { ok: true, alerted: true, resend: [dev] } : { ok: true },
    sendOne: async (t, body, e, now, f, topic, ttl) => { s2.push({ body: JSON.parse(body), topic, ttl }); return { ok: true }; } });
  check('③ 다시 보냄: Topic 없음("") · TTL 4시간 · sq=r · 같은 id·해시', s2.length === 1 && s2[0].topic === '' && s2[0].ttl === 4 * 3600 && s2[0].body.sq === 'r' && s2[0].body.mid === MID && s2[0].body.msha === om.sha256 && r.r.indexOf('resent:1/1') >= 0, { r, s2 });

  /* ④ 다른 알림은 예전 머리 그대로 */
  const hd = M.pushHeaders('vapid t=x, k=y');
  check('④ 기본(시험 알림 omt): Topic jdjom · TTL 3600', hd.Topic === 'jdjom' && hd.TTL === '3600' && hd.Urgency === 'high', hd);
  const hr = M.pushHeaders('vapid t=x, k=y', { topic: 'jdjrp' });
  check('④ 고객 회신: Topic jdjrp 그대로', hr.Topic === 'jdjrp' && hr.TTL === '3600', hr);

  /* ⑤ 서비스 워커: 도착 신호에 q·dl·mid */
  const SW = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const rxs = [], ev = {};
  const ctx = {
    self: null, console, URL, TextEncoder, crypto: crypto.webcrypto, AbortSignal, setTimeout, clearTimeout,
    location: new URL('https://chrisjangdaejang-ux.github.io/jangdaejang-calc/sw.js'), importScripts() {}, caches: { open: async () => ({}), keys: async () => [] },
    indexedDB: { open() { const rq = {}; setTimeout(() => { const store = { put() {}, get() { const g = {}; setTimeout(() => { g.result = null; g.onsuccess && g.onsuccess(); }); return g; } }; rq.result = { transaction: () => { const tx = { objectStore: () => store }; setTimeout(() => tx.oncomplete && tx.oncomplete()); return tx; }, close() {} }; rq.onsuccess && rq.onsuccess(); }); return rq; } },
    fetch: async (u, o) => {
      if (/agents\.js$/.test(String(u))) return { text: async () => "const API = 'https://script.google.com/macros/s/TEST/exec';" };
      const bb = o && o.body ? JSON.parse(o.body) : null; if (bb && bb.t === 'rx') rxs.push(bb);
      return { ok: true, json: async () => ({ ok: true }) };
    }
  };
  ctx.self = { location: ctx.location, addEventListener: (n, f) => { ev[n] = f; }, registration: { showNotification: async () => {}, pushManager: { getSubscription: async () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/owner-phone' }) } }, clients: { claim() {}, matchAll: async () => [] }, skipWaiting() {} };
  vm.createContext(ctx); vm.runInContext(SW, ctx);
  const push = async j => { let w = null; ev.push({ data: { json: () => j }, waitUntil: p => { w = p; } }); await w; };
  const late = Object.assign({}, pa, { st: Math.floor(Date.now() / 60000) - 19 });
  await push(late);
  check('⑤ 서비스 워커 도착 신호: k=om · q=a · dl=19분 · mid', rxs.length === 1 && rxs[0].k === 'om' && rxs[0].q === 'a' && rxs[0].dl >= 19 && rxs[0].dl <= 20 && rxs[0].mid === MID, rxs);
  await push(M.payloadOf(om));
  check('⑤ sq 없는 예전 모양은 q·dl 없이 예전 도착 신호', rxs.length === 2 && !('q' in rxs[1]) && !('dl' in rxs[1]) && rxs[1].k === 'om', rxs[1]);
  await push(M.testPayload(Date.now()));
  check('⑤ 시험 알림(omt) 도착 신호는 예전 그대로', rxs.length === 3 && rxs[2].k === 'omt' && !('q' in rxs[2]), rxs[2]);
  check('⑤ sw 캐시 판 v855 이상', +((/const V = 'jdj-v(\d+)'/.exec(SW) || [])[1] || 0) >= 855);

  /* ⑥ 서버 v211: 도착 신호 → 대표 발송 로그 'rx:번호:a|r:+N분' */
  const gs = fs.readFileSync(path.join(ROOT, 'tools', 'agent-backend.gs'), 'utf8');
  const fn = /function pushRxNote\(b, id6\) \{[\s\S]*?\n\}/.exec(gs);
  check('⑥ 서버에 pushRxNote 있음', !!fn);
  const sc = {}; vm.createContext(sc); vm.runInContext('const OWNER_MID = /^owner-(\\d{8})-v\\d{1,3}$/;\n' + (fn ? fn[0] : '') + '\n;globalThis.N = pushRxNote;', sc);
  const N = sc.N;
  const n1 = N && N({ k: 'om', q: 'a', dl: 19, mid: MID }, '1b00f6');
  check('⑥ 첫 발송 19분 늦게 → rx:1b00f6:a:+19m', n1 && n1.mid === MID && n1.result === 'rx:1b00f6:a:+19m', n1);
  check('⑥ 다시 보냄 → rx:…:r:+0m', N && N({ k: 'om', q: 'r', dl: 0, mid: MID }, '1b00f6').result === 'rx:1b00f6:r:+0m');
  check('⑥ 예전 모양·시험 알림·이상한 값은 로그 없음', N && N({ k: 'om' }, 'x') === null && N({ k: 'omt', q: 'a', dl: 1, mid: MID }, 'x') === null && N({ k: 'om', q: 'z', dl: 1, mid: MID }, 'x') === null && N({ k: 'om', q: 'a', dl: -1, mid: MID }, 'x') === null && N({ k: 'om', q: 'a', dl: 3, mid: 'evil' }, 'x') === null);
  check('⑥ pushAck rx 가 b 를 넘기고 pushRxSave 가 로그를 남김 · v211 요약 줄', /if \(b\.t === 'rx'\) return pushRxSave\(P, id, b\.k, now, b\);/.test(gs) && /const nt = pushRxNote\(b, id\.slice\(0, 6\)\); if \(nt\) ownerSendNote\(P, nt\);/.test(gs) && /const SERVER_VERSION = 'v(21[1-9]|2[2-9]\d)';/.test(gs) && gs.indexOf('v211 변경 요약') > 0 && gs.indexOf('v211 변경 요약') < gs.indexOf('v209 변경 요약'));
  const idx = fs.readFileSync(path.join(ROOT, 'worker', 'src', 'index.js'), 'utf8');
  check('⑥ Cloudflare 판 wk14 이상', /const WK_VERSION = 'wk(1[4-9]|[2-9]\d)';/.test(idx));

  console.log(`대표 아침 첫 발송 회귀 시험: 통과 ${pass} · 실패 ${fail}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('오류', e); process.exit(1); });
