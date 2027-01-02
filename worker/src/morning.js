/* 발송 시각 08:30(대표 2026-12-30 20:03 '아침에 최신 뉴스를 확인하고 보내야지 … 보내는 시간을 아침 8시30분으로 하자') — 아래 설명의 08:00 은 예전 기록. 시각은 SEND_FROM·SEND_TO 한 곳에서만 정함. */
/* 대표 아침 비서톡 08:00 발송 — Cloudflare 예약 실행(10분마다 도는 scheduled 안)에서 직접 보내요.
   대표 12/18 11:37 '사슬이 너무 길다 — 알림이 매일 확실히 와야 사람들이 연다(뮤즈·피클처럼)'.
   예전 길: GitHub 예약(자주 늦거나 빠짐) → 40분 검사 → 08:00 대기 → 서버 → 고정 기기 1대 → 내용 없는 깨우기 → 기기가 서버에 다시 묻기 → 원고 받기 → 해시 확인 → 표시.
   새 길: ① main 의 내 비서 원고 파일 owner-msg.json(ChatGPT 원고, 글 검사는 여기서 다시) ② 08:00~08:59 사이 첫 예약 실행이 보냄
          ③ 알림에 원고 제목·첫 줄·id·해시를 직접 실어(웹 푸시 암호화 aes128gcm + VAPID) — 기기가 서버에 다시 묻지 않음
          ④ 대표 기기 전부(서버 pushOmTargets: 대표 카카오 운영자 계정으로 켠 기기 + 예전 고정 대표 번호) → 결과를 서버 발송 기록에(pushOmLedger)
   07:00 점검: 대표 기기(공개 키 있는)가 0대면 그 자리에서 운영 메일(서버 pushTestNote → 보류 메일).
   12/22 22:00·07:00 대표 기기 사전 점검: 서버 ownerDeviceCheck(v196) — 아침 켠 대표 기기가 정확히 1대가 아니면 운영 메일 + 대표 안내 메일.
   비밀값: VAPID_PUBLIC_KEY·VAPID_PRIVATE_KEY·PUSH_TOKEN(배포 워크플로가 넣음) — 하나라도 없으면 아무것도 하지 않음(예전 GitHub 길이 그대로 보냄). */

const RAW = 'https://raw.githubusercontent.com/chrisjangdaejang-ux/' + 'jangdaejang-calc' + '/main/' + ['assistant', 'owner-msg.json'].join('/');   // (사이트 링크 검사가 이 파일을 화면 링크로 오해하지 않게 나눠 씀)
const SITE = 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/';
const MID_RE = /^owner-(\d{8})-v\d{1,3}$/;
const DAILY_RE = /^daily-(\d{8})-v\d{1,3}$/;
const RAW_DAILY = RAW.replace(/owner-msg\.json$/, 'daily-msg.json');   // 모든 사용자 공용 원고(ChatGPT, engine #132 — 대표 12/18 13:02)
const enc = new TextEncoder();

/* ---------- 바이트·base64url ---------- */
export function b64u(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function unb64u(s) {
  s = String(s || '').replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
  const bin = atob(s), out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out;
}
const cat = (...a) => { const n = a.reduce((x, y) => x + y.length, 0), o = new Uint8Array(n); let i = 0; a.forEach(x => { o.set(x, i); i += x.length; }); return o; };
const kstNow = now => new Date(now + 9 * 3600e3);
export const kstDay = now => kstNow(now).toISOString().slice(0, 10);
export const kstMin = now => { const k = kstNow(now); return k.getUTCHours() * 60 + k.getUTCMinutes(); };

/* ---------- VAPID(RFC 8292) — ES256 서명 ---------- */
async function vapidKey(pub, priv) {
  const P = unb64u(pub);
  if (P.length !== 65 || P[0] !== 4) throw Error('vapid_pub');
  return crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: b64u(P.slice(1, 33)), y: b64u(P.slice(33, 65)), d: String(priv), ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
}
export async function vapidAuth(endpoint, pub, priv, now, subject) {
  const aud = new URL(endpoint).origin;
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject || SITE })));
  const k = await vapidKey(pub, priv);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, enc.encode(head + '.' + body));
  return 'vapid t=' + head + '.' + body + '.' + b64u(sig) + ', k=' + pub;
}

/* ---------- 내용 암호화(RFC 8291 aes128gcm) ---------- */
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
/** text(UTF-8) → 암호문 몸통. p256dh·auth = 기기 공개 키(base64url). 시험용으로 eph(임시 키 쌍)·salt 를 넘길 수 있어요 */
export async function encryptPayload(text, p256dh, auth, eph, salt) {
  const ua = unb64u(p256dh), au = unb64u(auth);
  if (ua.length !== 65 || au.length < 16) throw Error('bad_keys');
  const kp = eph || await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, kp.privateKey, 256));
  const ikm = await hkdf(au, shared, cat(enc.encode('WebPush: info\0'), ua, asPub), 32);
  const s = salt || crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(s, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(s, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(enc.encode(text), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);   // 기록 크기 4096
  return cat(s, rs, new Uint8Array([asPub.length]), asPub, ct);
}
const PUSH_HOSTS = /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com|[a-z0-9.-]+\.push\.apple\.com)\//;
/** 한 기기에 보내기 → { ok, gone, code } (gone = 404·410 만료) */
/* 12/24 wk14 대표 아침 원고(om) 발송 머리 — 대표 12/23·12/24 '08:00 첫 발송만 휴대폰에 안 옴(08:20 다시 보낸 것·낮 시험 알림은 바로 옴)'.
   세 길(08:01 첫 발송·08:20 다시 보냄·시험 알림)의 요청은 TTL 3600·Urgency high·Topic 'jdjom'·같은 기기 줄로 똑같았어요 → 차이는 휴대폰 상태(밤새 절전 뒤 첫 메시지).
   ① Topic 없음(OM_TOPIC = '') — Topic 이 같으면 푸시 서비스가 아직 휴대폰에 못 건넨 메시지를 새 메시지로 '바꿔치기'(RFC 8030 5.4)해서,
      08:01 첫 발송이 절전 휴대폰에 대기 중일 때 08:20 다시 보냄이 그것을 지워 '첫 발송이 왔는지'조차 알 수 없었고, 접기 키(collapse key)는 기기당 4개까지만 보관 보장(FCM).
      하루 한 번 원고라 바꿔치기가 필요 없고, 같은 원고가 두 번 와도 서비스 워커가 같은 id 면 소리 없이 같은 자리만 바꿈(sw.js dup).
   ② TTL 4시간(OM_TTL) — 휴대폰이 아침에 늦게 연결돼도 버려지지 않게(예전 1시간). Urgency high 는 그대로.
   ③ 알림 내용에 몇 번째 발송인지(sq: a=08:00 첫 발송 · r=다시 보냄)와 보낸 시각(st, 분)을 실어 서비스 워커 '도착' 신호가 어느 것이 몇 분 늦게 왔는지 서버 기록에 남김 */
export const OM_TTL = 4 * 3600, OM_TOPIC = '';
export function pushHeaders(auth, opt) {
  const o = opt || {}, h = { 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(o.ttl || 3600), Urgency: 'high', Authorization: auth };
  const tp = o.topic === '' ? '' : o.topic || 'jdjom';   // '' = Topic 머리 없음(바꿔치기 안 됨)
  if (tp) h.Topic = tp;
  return h;
}
/** topic: 문자열이면 그 Topic · '' 이면 Topic 없음 · 없으면 'jdjom'. ttl: 초(없으면 3600) */
export async function sendOne(t, text, env, now, fetchF, topic, ttl) {
  if (!PUSH_HOSTS.test(String(t.e || ''))) return { ok: false, code: 'host' };
  if (isAppPush(t.e)) return sendApp(t, text, env, now, fetchF, ttl);   // 안드로이드 앱 기기 — 같은 명단·기록, 보내는 길만 다름
  const body = await encryptPayload(text, t.p, t.a);
  const auth = await vapidAuth(t.e, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY, now);
  const r = await (fetchF || fetch)(t.e, { method: 'POST', headers: pushHeaders(auth, { topic, ttl }), body, signal: AbortSignal.timeout(15000) });
  return { ok: [200, 201, 202].includes(r.status), gone: r.status === 404 || r.status === 410, code: r.status };
}
/** wk15 전송 결과 나누기: ok(접수) · rej(푸시 서비스가 응답 번호로 거절 — 휴대폰에 안 감이 확실) · unk(응답을 못 받음 — 시간 초과·연결 끊김, 휴대폰에 갔을 수도 있음).
    unk 가 하나라도 있으면 서버 기록은 '불명(unknown)' — 그 원고는 다시 보내지 않음(engine #132 안전 조건) */
export function sendClass(r) { return r && r.ok ? 'ok' : r && (Number.isInteger(r.code) || r.code === 'host' || r.code === 'rest') ? 'rej' : 'unk'; }

/* ---------- 원고 검사(GitHub 관문과 같은 최소 조건 — 날짜·형식·해시) ---------- */
export async function sha256hexBytes(s) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(s)))); return [...h].map(b => b.toString(16).padStart(2, '0')).join(''); }
export async function checkMsg(om, day) {
  if (!om || om.v !== '2' && om.v !== 2) return 'v';
  if (om.send !== true) return 'send';
  if (om.date !== day || om.from > day || om.to < day) return 'date';
  const m = MID_RE.exec(String(om.id || '')); if (!m || m[1] !== day.replace(/-/g, '')) return 'id';
  if (typeof om.text !== 'string' || om.text.length < 40) return 'text';
  if (!/^[a-f0-9]{64}$/.test(String(om.sha256 || ''))) return 'sha';
  if (await sha256hexBytes(om.text) !== om.sha256) return 'sha_mismatch';
  return '';
}
/** 알림에 싣는 것: 제목(첫 줄)·두 번째 줄·id·해시·날짜 — 기기는 이것만으로 알림을 띄우고, 누르면 화면이 같은 원고(사이트 파일, 해시 확인)를 보여 줘요 */
export function payloadOf(om, sq, now) {
  const ln = String(om.text || '').split('\n').map(x => x.replace(/\*\*/g, '').trim()).filter(Boolean);
  const ti = (ln[0] || '집예보 비서').slice(0, 60), bd = ln.slice(1).find(x => x.length > 4) || '';
  const p = { t: 'om', mid: String(om.id), msha: String(om.sha256), day: String(om.date), ti, bd: bd.slice(0, 160) };
  if (sq === 'a' || sq === 'r') { p.sq = sq; p.st = Math.floor((now || Date.now()) / 60000); }   // wk14 몇 번째 발송·보낸 시각(분) — 도착 지연 기록용
  return p;
}

/* ---------- 08:00 발송 · 07:00 점검 ---------- */
async function gas(env, body, ms) {
  try {
    const r = await fetch(env.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ tok: env.PUSH_TOKEN }, body)), redirect: 'follow', signal: AbortSignal.timeout(ms || 20000) });
    return r.ok ? await r.json() : null;
  } catch (e) { return null; }
}
export function ready(env) { return !!(env && env.GAS_URL && env.PUSH_TOKEN && env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY); }
/** 발송 08:30~08:59(09:00 이후 뒤늦은 발송 없음) · 원고 점검 07:50(고칠 시간 40분)·08:20(발송 직전). 당일 아침 뉴스를 넣어 원고가 늦게 확정되므로 06:40·07:30 점검은 없앰(12/30) */
export const SEND_FROM = 510, SEND_TO = 540;
/** 이번 예약 실행에서 할 일: 'send'(08:30~08:59, 오늘 아직 안 보냄) · 'check'(07:00~07:09) · 'pre'(07:50·08:20) · '' */
export function phaseOf(now) { const m = kstMin(now); return m >= SEND_FROM && m < SEND_TO ? 'send' : m >= 420 && m < 430 ? 'check' : m >= 470 && m < 480 ? 'pre' : m >= 500 && m < 510 ? 'pre' : m >= 1320 && m < 1330 ? 'night' : ''; }   // v172 pre = 07:30 원고 점검 · wk15 06:40 에도 한 번 더 먼저(ChatGPT 원고 목표 06:30 바로 뒤 — 두 AI 가 고칠 시간 50분 더) · 12/22 night = 22:00 대표 기기 사전 점검(내일 아침 대비)

async function fetchJson(url, now) { try { const r = await fetch(url + '?t=' + now, { cf: { cacheTtl: 0 }, signal: AbortSignal.timeout(15000) }); return r.ok ? await r.json() : null; } catch (e) { return null; } }
/** v172 이 원고를 이번 실행에서 보내지 않을 이유: 이미 받음(accepted) · 10분 안에 다른 실행이 보내는 중(claimed) · 원고 내용 검사(owner-gate)의 보류.
    예전엔 '보내는 중'이면 몇 시간이 지나도 막았고(예전 GitHub 길이 칸만 잡고 못 보내면 그날 끝), 서버·기기 문제로 남은 보류 기록(server_…)도 새 길을 막았어요 */
/* wk16(12/26 ChatGPT #132 반례 2): 원장 줄 하나라도 모양이 틀리면([{}]·null·모르는 상태) 원장을 믿지 않고 보내지 않음 — 서버 v234 와 같은 기준(혼합 배포에도 안전) */
const LEDGER_ST = ['failed', 'accepted', 'unknown', 'claimed'];
export function ledgerRowOk(x) { return !!x && typeof x === 'object' && !Array.isArray(x) && LEDGER_ST.indexOf(x.status) >= 0 && typeof x.at === 'number' && isFinite(x.at) && x.at > 0 && (x.day === undefined || /^\d{4}-\d{2}-\d{2}$/.test(String(x.day)))
  && ((typeof x.mid === 'string' && /^owner-\d{8}-v\d{1,3}$/.test(x.mid) && typeof x.msha === 'string' && /^[a-f0-9]{64}$/.test(x.msha)) || (x.mid === undefined && x.msha === undefined && typeof x.request === 'string' && !!x.request && typeof x.sha === 'string' && !!x.sha)); }   // wk17 서버 v235 와 같은 기준(ChatGPT #696 반례 ①)
export function sendSkip(st, om, now) {
  if (!Array.isArray(st.ledger) || !st.ledger.every(ledgerRowOk)) return 'ledger_invalid';
  const same = x => x && (x.mid === om.id || (x.msha === om.sha256 && x.day === om.date));   // wk15 같은 id 또는 같은 원문 해시(새 id 로 같은 글 우회 금지)
  if (st.ledger.some(x => same(x) && x.status === 'accepted')) return 'already_sent';
  /* wk15(12/25 engine #132 안전 조건): 결과 불명(unknown)·보내는 중(claimed — 시간이 지나도)이면 다시 보내지 않음. 예전(wk7)엔 10분 지난 '보내는 중'은 막지 않았어요 */
  if (st.ledger.some(x => same(x) && x.status === 'unknown')) return 'unknown';
  if (st.ledger.some(x => same(x) && x.status === 'claimed')) return 'busy';
  if (st.ledger.filter(x => same(x) && x.status === 'failed').length >= 3) return 'retry_limit';
  /* 원고 내용 검사(owner-gate)가 보류한 원고만. 12/22: 이 원고의 '마지막' 관문 기록이 보류일 때만 막음 — 06:35 1차 실패 뒤 고쳐서 07:45 최종 통과(서버 v196 gate:ok)면 08:00 에 보냄 */
  const gateRec = (Array.isArray(st.log) ? st.log : []).filter(e => e && e.mid === om.id && (/^gate:ok/.test(String(e.result || '')) || (/^hold:/.test(String(e.result || '')) && !/^hold:server_|automatic_requires|not_deployed|status_unverified/.test(String(e.result)))));
  if (gateRec.length && /^hold:/.test(String(gateRec[gateRec.length - 1].result))) return 'gate_hold';
  return '';
}
async function ownerMorning(env, now, deps) {
  deps = deps || {};
  now = now || Date.now();
  if (!ready(env)) return { act: 'skip', why: 'no_secrets' };
  /* 실제 시계(12/30 ChatGPT #996 반례 C): 예약 실행이 늦게 돌면 now(예약된 시각)는 08:50 인데 실제로는 09시가 넘었을 수 있음 → 시작·칸 잡기 직전·네트워크로 나가기 직전에 실제 시각으로 다시 봄 */
  const live = deps.clock || deps.dailyNow, open = () => !live || phaseOf(live()) === 'send';
  const ph = deps.phase || phaseOf(now), day = kstDay(now), call = deps.gas || ((b, ms) => gas(env, b, ms));
  if (!ph) return { act: 'skip', why: 'not_time' };
  /* 12/22 대표 기기 사전 점검(대표 10:08 '비서톡이 조용히 안 가는 날을 막기' — 12/22 아침 대표 기기 0대로 안 감): 22:00(내일 아침 대비)·07:00.
     서버 v196 ownerDeviceCheck 가 아침 켠 대표 기기가 정확히 1대인지 보고, 아니면 운영 메일 + 대표 안내 메일(점검마다 한 번, 자동 재지정 없음 — v168).
     예전 서버(v195 이하 — unknown)면 07:00 은 예전 점검(pushOmTargets) 그대로 */
  if (ph === 'night' || ph === 'check') {
    const dc = await call({ action: 'ownerDeviceCheck', slot: ph === 'night' ? 'night' : 'morning' });
    if (dc && dc.ok) return { act: ph, why: dc.check ? 'ok' : dc.why || 'bad', n: dc.n, fixedOk: !!dc.fixedOk, mailed: dc.mailed || null };
    if (ph === 'night') return { act: 'night', why: 'server' };
  }
  if (ph === 'check') {
    const t = await call({ action: 'pushOmTargets' });
    if (!t || !t.ok) return { act: 'check', why: 'server' };
    if (!t.items.length) { await call({ action: 'pushTestNote', mid: 'device', reason: '07:00 점검: 원고를 실어 보낼 대표 기기 0대(대표 기기 ' + (t.own || 0) + '대 · 공개 키 없는 기기 ' + (t.noKey || 0) + '대) — 휴대폰 내 비서 → ⚙ → 알림 설정 → 휴대폰 알림 켜기(대표 카카오 로그인 상태)' }); return { act: 'check', why: 'no_target', own: t.own || 0 }; }
    return { act: 'check', why: 'ok', n: t.items.length };
  }
  if (ph === 'pre') {
    const hm = kstMin(now) < 490 ? '07:50' : '08:20';   // 12/30 07:50 · 08:20 두 번(예전 06:40 · 07:30)
    let om0 = deps.om, dy0 = deps.dy;
    if (om0 === undefined) om0 = await fetchJson(RAW, now);
    const bad0 = await checkMsg(om0, day);
    if (bad0) await call({ action: 'pushTestNote', mid: 'premsg', reason: hm + ' 점검: 오늘 대표 원고(owner-msg.json)가 없거나 검사에 걸림(' + bad0 + ') — 08:30 전에 고쳐 올리지 않으면 오늘 비서톡은 보내지 않아요(대체물 없음)' });
    if (dy0 === undefined && !('om' in deps)) dy0 = await fetchJson(RAW_DAILY, now);
    const badD = dy0 === undefined ? '' : await checkDaily(dy0, day);
    if (badD) await call({ action: 'pushTestNote', mid: 'predaily', reason: hm + ' 점검: 오늘 공용 원고(daily-msg.json)가 없거나 검사에 걸림(' + badD + ') — 08:30 전에 올리지 않으면 지인·사용자 비서톡은 보내지 않아요' });
    return { act: 'pre', om: bad0 || 'ok', dy: badD || (dy0 === undefined ? 'skip' : 'ok') };
  }
  /* 발송 */
  if (!open()) return { act: 'skip', why: 'late' };
  let om = deps.om;
  if (!om) om = await fetchJson(RAW, now);
  const bad = await checkMsg(om, day);
  if (bad) return { act: 'skip', why: 'msg_' + bad };   // 원고가 없거나 오늘 것이 아니면 보내지 않음(대체물 없음 — 대표 12/14)
  const st = await call({ action: 'pushTestStatus' });
  if (!st || !st.ok || !Array.isArray(st.ledger)) return { act: 'skip', why: 'status' };
  const skip = sendSkip(st, om, now);
  if (skip) return { act: 'skip', why: skip };
  const tg = await call({ action: 'pushOmTargets' });
  if (!tg || !tg.ok) return { act: 'skip', why: 'targets' };
  /* wk15 단일 기기 강제: 새 서버(v220 — single:1 표시, 1대 고르기·재청구 금지가 들어간 서버)가 정확히 1대를 정해 줬을 때만 보냄.
     예전 서버(single 없음 — 1대여도 10분 지난 칸을 다시 잡게 함)·0대·2대 이상이면 칸도 잡지 않고 안 보냄(혼합 배포 안전 — ChatGPT #625 반례 4) */
  if (tg.single !== 1 || !Array.isArray(tg.items) || tg.items.length !== 1) return { act: 'skip', why: 'targets_not_one', n: Array.isArray(tg.items) ? tg.items.length : 0, srv: tg.why || '' };
  /* v172 보내기 전 '보내는 중' 칸 — 예전 GitHub 길·다음 10분 실행과 겹쳐 보내지 않게. 칸을 못 만들면 보내지 않음(다음 10분 실행이 다시) */
  if (!open()) return { act: 'skip', why: 'late' };
  const cl = await call({ action: 'pushOmLedger', claim: true, mid: om.id, msha: om.sha256, day }, 30000);
  if (!cl || !cl.ok || !cl.request) return { act: 'skip', why: 'claim_' + ((cl && cl.err) || 'server') };
  const text = JSON.stringify(payloadOf(om, 'a', now)), gone = [], to = [], codes = [];
  let okN = 0, unk = 0;
  for (const t of tg.items.slice(0, 1)) {   // wk15 정확히 1대(위에서 확인) — 기기 접수 기록(to)
    let r; try { r = open() ? await (deps.sendOne || sendOne)(t, text, env, now, live ? (u, o) => { if (!open()) throw Object.assign(Error('late'), { late: 1 }); return fetch(u, o); } : null, OM_TOPIC, OM_TTL) : { ok: false, code: 'host', late: 1 }; } catch (e) { r = e && e.late ? { ok: false, code: 'host', late: 1 } : { ok: false, code: 'err' }; }   // late = 나가지 않은 것이 확실(불명 아님) · wk14 Topic 없음·TTL 4시간
    const c = sendClass(r);
    if (c === 'ok') { okN++; to.push(t.id); } else if (c === 'unk') unk++; else if (r.gone) gone.push(t.id);
    codes.push(String(t.id || '').slice(0, 6) + ':' + String(r.code || '-'));
  }
  let led = null;
  for (let i = 0; i < 3 && !(led && led.ok); i++) led = await call({ action: 'pushOmLedger', request: cl.request, mid: om.id, msha: om.sha256, day, n: 1, okN, unk, gone, to }, 30000);   // 결과 기록은 세 번까지 — 끝내 못 쓰면 칸이 '보내는 중'으로 남아 그 원고는 다시 안 보냄(wk15 중복 방지)
  return { act: 'send', n: 1, okN, unk, gone: gone.length, recorded: !!(led && led.ok), codes };
}

/* ---------- 모든 사용자 공용 아침 원고(daily-msg.json — 대표 12/18 13:02) ----------
   대표 원고 발송(위)은 그대로 두고, 같은 08:00 실행에서 대표가 아닌 기기(아침 켬·공개 키)에 공용 원고를 보내요.
   오늘 공용 원고가 없거나 검사에 걸리면 아무것도 안 보냄(대체물 없음). */
export async function checkDaily(dy, day) {
  if (!dy || dy.day !== day) return 'date';
  const m = DAILY_RE.exec(String(dy.id || '')); if (!m || m[1] !== day.replace(/-/g, '')) return 'id';
  if (typeof dy.text !== 'string' || dy.text.length < 40) return 'text';
  if (/대표님/.test(dy.text)) return 'owner_word';   // 공용 원고에 대표 호칭 금지
  if (!/^[a-f0-9]{64}$/.test(String(dy.sha256 || ''))) return 'sha';
  if (await sha256hexBytes(dy.text) !== dy.sha256) return 'sha_mismatch';
  return '';
}
export function dailyPayloadOf(dy, now) {
  const p = payloadOf({ id: dy.id, sha256: dy.sha256, date: dy.day, text: String(dy.text).replace(/\{name\}(,\s*|\s+)?/g, '') });   // 호칭 자리 {name} 은 알림에서 지움(닉네임은 기기 안에만)
  p.t = 'dy'; if (now) p.st = Math.floor(now / 60000);   // 12/29 보낸 시각(분) — 휴대폰이 스스로 '몇 분 늦었는지' 알고 설정 방법을 안내
  return p;
}
/* #341(12/28) 기기별 선점 발송 — 서버(proto 2)가 잠금 안에서 '보내는 중' 줄을 저장한 기기만 보냄(두 실행이 겹쳐도 한 기기 한 번).
   5대 잡기 → 5대 동시에 보내기 → 결과 기록과 함께 다음 5대 잡기. 잡을 때마다 서버가 명단을 새로 읽어 아침 끔·탈퇴·대표 전환·키 변경이 다음 5대부터 바로 반영됨.
   요청 수·시간 한도 전에 멈춰 남은 기기는 다음 실행이 이어 감(more). 선점 응답이 없으면 같은 요청 번호로 한 번 더 물음(같은 기기를 돌려줌).
   429 와 시작도 안 한 기기만 다음 실행에서 다시, 불명·확정 실패·만료는 다시 안 보냄. 결과 저장에 실패하면 서버에 '보내는 중'으로 남아 다시 안 보냄.
   예전 서버(proto 없음)면 한 대도 보내지 않음. */
export const DAILY_BATCH = 5, DAILY_REQ = 50, DAILY_MS = 240000;   // Cloudflare 무료 요금제: 한 실행에 외부 요청 50번(넘김 주소도 셈) · 유료로 바꾸면 변수 DAILY_MAX_REQ. 5대 = Cloudflare 가 동시에 응답을 기다리는 연결(6개) 안
export const dailyRid = () => { const b = crypto.getRandomValues(new Uint8Array(8)); return [...b].map(x => x.toString(16).padStart(2, '0')).join(''); };
/** 응답 → 'ok' 접수 · 'gone' 만료(404·410) · 'rej' 429(다음 실행에서 다시) · 'bad' 그 밖의 4xx·보낼 수 없는 주소(확정 실패, 다시 안 보냄) · 'unk' 불명(408·5xx·정의 안 된 응답 — 갔을 수도 있어 다시 안 보냄) */
export function dailyClass(r) {
  if (r && r.ok) return 'ok';
  if (r && r.code === 'rest') return 'held';   // 앱 발송 설정 문제로 안 나감 — 기기 탓이 아니므로 실패 횟수를 쓰지 않음
  const c = r && r.code;
  if (r && r.gone || c === 404 || c === 410) return 'gone';
  return c === 429 ? 'rej' : c === 'host' || Number.isInteger(c) && c >= 400 && c < 500 && c !== 408 ? 'bad' : 'unk';
}
/** 한 기기. open() 이 거짓이면(09:00 마감·시간 한도) 시작하지 않고 'held' — 부르기 직전과, 암호화가 끝나 네트워크로 나가기 직전에 다시 봄 */
/* 12/29 공용 원고도 4시간 보관·바꿔치기 없음(OM_TTL·OM_TOPIC) — 예전엔 12/24 에 대표 원고만 고쳐, 고객 휴대폰이 1시간 넘게 끊겨 있으면 그날 알림이 버려졌음 */
async function dailyOne(t, text, env, now, deps, open) {
  if (!open()) return 'held';
  let out = false, held = false;
  const net = (u, o) => { if (!open()) { held = true; throw Error('held'); } out = true; return (deps.fetch || fetch)(u, o); };
  try { const r = await (deps.sendOne || sendOne)(t, text, env, now, net, OM_TOPIC, OM_TTL); return held ? 'held' : dailyClass(r); }
  catch (e) {
    if (held || /too many subrequests/i.test(String(e && e.message))) return 'held';   // 요청이 나가지 않음
    return deps.sendOne || out ? 'unk' : 'rej';   // 암호화·서명 단계에서 멈춤 = 확실히 안 나감
  }
}
export async function dailyMorning(env, now, deps) {
  deps = deps || {};
  const day = kstDay(now), call = deps.gas || ((b, ms) => gas(env, b, ms)), clock = deps.clock || Date.now, t0 = clock();
  let dy = deps.dy, net = false;
  if (dy === undefined) { try { const r = await (deps.fetch || fetch)(RAW_DAILY + '?t=' + now, { cf: { cacheTtl: 0 }, signal: AbortSignal.timeout(15000) }); dy = r.ok ? await r.json() : null; net = !r.ok; } catch (e) { dy = null; net = true; } }
  if (net) return { act: 'skip', why: 'msg_net', more: true, retry: 1, pend: deps.pend };   // 원고를 받지 못함(연결 문제) — 원고가 없는 것과 구분해 조금 뒤 다시
  const bad = await checkDaily(dy, day);
  if (bad) return { act: 'skip', why: 'msg_' + bad };
  const msg = { proto: 2, mid: dy.id, msha: dy.sha256, day }, run = deps.run || dailyRid(), text = JSON.stringify(dailyPayloadOf(dy, now)), textNa = JSON.stringify(Object.assign(dailyPayloadOf(dy, now), { na: 1 }));   // na: 로그인 표식이 없는 기기 → 알림에 [여기서는 그만 받기] 단추(#1017)
 
  const max = deps.maxReq || Number(env && env.DAILY_MAX_REQ) || DAILY_REQ, sum = { n: 0, okN: 0, rej: 0, bad: 0, unk: 0, gone: 0, held: 0 };
  const open = () => { const el = clock() - t0; return el <= DAILY_MS && phaseOf(now + el) === 'send'; };   // 08:30~08:59 · 한 실행 240초
  let noapp = env && env.FCM_SA_JSON && fcmResting(now) ? 1 : 0, rest = 0;
  let used = env && env.FCM_SA_JSON ? 2 : 1, more = false, recorded = true, why = '', tg = null, request = deps.pend || run + '-' + dailyRid(), retry = 0, pend;
  if (max < 16 || !open()) return { act: 'skip', why: 'limit', more: true, held: 0, total: 0, withKey: 0 };
  let root = deps.pend;
  const ask = async () => { tg = null; for (let i = 0; i < 2 && !tg; i++) { tg = await call(Object.assign({ action: 'pushDailyTargets', request, limit: DAILY_BATCH }, msg, noapp ? { noapp: 1 } : {}, root ? { free: root } : {}), 40000); used += 2; if (tg && tg.err === 'server') tg = null; } };
  let moved = 0;
  await ask();
  /* 기억해 둔 번호(한 대도 시작하지 않은 것이 확실)를 원고가 새 판으로 바뀌어 더 쓸 수 없으면(request_done): 그 번호와 거기서 갈라진 번호가 잡아 둔 기기를 같은 잠금 안에서 놓아주고 새 원고로 다시 잡음(free — #978).
     새 번호 = 기억한 번호 + v + (원고 번호:본문 지문)의 지문 16자(서버가 원고를 구분하는 기준과 같음 — 본문이 같은 새 판도 다른 번호) → 같은 원고면 늘 같은 번호라, 이 답까지 유실되거나 원고가 몇 번을 바뀌어도(되돌아가도) 다음 알람이 그대로 이어 감 */
  if (root && tg && tg.err === 'request_done') { request = root + 'v' + (await sha256hexBytes(dy.id + ':' + dy.sha256)).slice(0, 16); await ask();
    if (tg && tg.err === 'request_done') { request = run + '-' + dailyRid(); await ask(); } }   // 그래도 쓸 수 없는 번호면 완전히 새 번호로(앞 번호가 잡아 둔 기기는 free 로 놓아줌) — '보낼 곳 없음'으로 끝내지 않음
  if (tg) root = '';   // 답을 받았으면 앞 번호는 정리됨 — 이 뒤로 답을 못 받으면 그때의 번호를 기억
  for (;;) {
    /* 명단 답을 끝내 못 받음(연결 문제): 서버는 이 번호로 기기를 잡아 뒀을 수 있지만 여기서는 한 대도 시작하지 않았으니, 번호를 기억했다가 다음 알람이 '같은 번호'로 물음
       → 잡아 둔 기기를 그대로(그사이 계정이 바뀐 기기는 놓아주고) 돌려받아 빠짐도 중복도 없음(#978 — 답이 두 번 유실) */
    if (!tg) { why = 'targets'; more = true; retry = 1; pend = root || request; break; }
    if (!tg.ok) { why = 'targets'; more = sum.n > 0; break; }
    const items = tg.items;
    if (tg.proto !== 2 || tg.request !== request) { why = 'server_old'; break; }
    if (!Array.isArray(items) || items.length > DAILY_BATCH || new Set(items.map(t => t && t.id)).size !== items.length) { why = 'targets_bad'; break; }
    /* 답이 유실된 사이 잡은 기기를 모두 놓아줬는데(계정이 바뀜 등) 보낼 기기가 남아 있음 → 새 번호로 다시 잡음(#978). 예전 번호로는 다시 보내지 않아 중복이 없음.
       한 실행에 두 번까지, 09:00·요청 한도 안에서만 — 못 하면 more 로 남겨 다음 실행이 이어 감 */
    if (!items.length && tg.left > 0 && !tg.hold && !tg.sent) {
      if (moved < 2 && open() && used + 15 <= max) { moved++; request = run + '-' + dailyRid(); await ask(); continue; }   // 15 = 최악 셈: 다시 묻기 두 번 4 + 5대 5 + 결과 세 번 6
      more = true; why = 'moved'; break;
    }
    if (!items.length) { more = false; why = rest ? 'app_rest' : sum.n ? '' : tg.hold || (tg.sent ? 'already_sent' : 'no_target'); break; }
    const res = await Promise.all(items.map(async t => [t.id, await dailyOne(t, t.na === 1 ? textNa : text, env, now, deps, open)]));   // 잡은 5대를 한꺼번에 시작 — 잡아 놓고 기다리는 기기 없음
    const cnt = k => res.filter(x => x[1] === k).length, held0 = cnt('held');
    if (held0 && !noapp && open() && fcmResting(now)) { noapp = 1; rest = items.filter(t => isAppPush(t.e)).length; }   // 이 묶음에서 앱 설정 고장을 알게 됨 → 놓아주고 웹 기기로 이어 감
    const held = noapp && rest ? res.filter((x, i) => x[1] === 'held' && !isAppPush(items[i].e)).length : held0, off = held0 - held;
    used += items.length;
    sum.n += items.length - held0; sum.held += held0; sum.okN += cnt('ok'); sum.rej += cnt('rej'); sum.bad += cnt('bad'); sum.unk += cnt('unk'); sum.gone += cnt('gone');
    more = tg.left > 0 || held > 0;
    const go = (tg.left > 0 || off > 0) && !held && open() && used + 17 <= max;   // 17 = 최악 셈: 이번 결과 세 번 6 + 다음 5대 5 + 그 결과 세 번 6 — 답이 계속 유실돼도 한도를 넘지 않음(#939 반례)
    const body = Object.assign({ action: 'pushDailyLedger', request, res }, msg); if (go) body.next = Object.assign({ request: run + '-' + dailyRid(), limit: DAILY_BATCH }, noapp ? { noapp: 1 } : {});
    let led = null;
    for (let i = 0; i < 3 && !(led && led.ok); i++) { led = await call(body, 40000); used += 2; }
    if (!(led && led.ok)) { recorded = false; why = 'ledger'; if (more && (!led || led.err === 'server')) { retry = 1; if (go) pend = body.next.request; } break; }   // 서버가 저장을 못 하는 상태 — 더 잡지 않고 다음 실행에
    if (!go) { if (more) why = 'limit'; break; }
    request = body.next.request; tg = led.next;
  }
  const swOff = !!(tg && tg.appOff), wt = noapp && !swOff ? Math.max(0, tg && tg.napp >= 0 ? Number(tg.napp) : rest) : 0;   // 앱 발송 설정이 고장 나 아직 못 보낸 앱 기기 수 — ledger.js 알람이 쉬는 시간이 끝나면 다시 봄(09:00 전에만)
  const tail = Object.assign({ total: tg && tg.total || 0, withKey: tg && tg.withKey || 0, badKey: tg && tg.badKey || 0, dup: tg && tg.dup || 0 }, swOff && tg.napp > 0 ? { appOff: Number(tg.napp) } : {});   // appOff = 서버의 앱 알림 스위치(APP_PUSH_ON)가 꺼져 있어 보내지 않은 앱 기기 수(고장이 아니므로 다시 시도하지 않음)
    // badKey = 암호화할 수 없는 키라 보내지 못한 기기 수(1/1 성공처럼 보이지 않게 — #977)
  const rt = Object.assign(retry ? { retry, pend } : {}, wt ? { wait: wt } : {});   // 연결 문제로 멈춤 — ledger.js 알람이 조금 뒤 이어 감(pend = 답을 못 받은 번호)
  if (!sum.n) return Object.assign({ act: 'skip', why, more, held: sum.held }, rt, tail);
  return Object.assign({ act: 'send' }, sum, { recorded, more, why }, rt, tail);
}

/** 08:00 실행: 대표 원고(예전과 똑같이) → 공용 원고. 시험에서 대표 원고만 넣으면(deps.om 만) 공용 원고는 건너뜀 */
export async function morning(env, now, deps) {
  deps = deps || {};
  now = now || Date.now();
  const r = await ownerMorning(env, now, deps);
  if (!ready(env) || (deps.phase || phaseOf(now)) !== 'send') return r;
  if (deps.om !== undefined && !('dy' in deps)) return r;
  /* #341 공용 원고는 따로 도는 실행(ledger.js 의 알람)에 맡김 — 한 실행 요청 50번 한도 때문에 한 번에 25대쯤, 1초 안팎 간격으로 이어 보냄. 못 맡기면 여기서 조금만 보내고 나머지는 다음 10분 실행 */
  let dd = deps;
  if (deps.dailyArm) { try { await deps.dailyArm(); return Object.assign({}, r, { dy: { act: 'queued' } }); } catch (e) { dd = Object.assign({}, deps, { maxReq: 30 }); } }
  let dy; try { const at = deps.dailyNow ? deps.dailyNow() : now; dy = await dailyMorning(env, at, dd); } catch (e) { dy = { act: 'skip', why: 'err' }; }
  return Object.assign({}, r, { dy });
}

/* ---------- v172 대표 휴대폰 시험 알림(대표 12/18 16:35 '내일 비서톡은 더 이상 오류 없이') ----------
   대표가 내 비서 ⚙ → 알림 설정 [대표 휴대폰 시험 알림 보내기]를 누르면 서버에 요청만 남고, 이 10분 예약 실행이 가져가
   08:00 과 똑같은 길(대표 기기 목록 → 원고를 알림에 실어 암호화 → 같은 서비스 워커)로 '시험 알림'을 보내요. 발송 기록·원고 표시 기록은 건드리지 않음 */
export function testPayload(now, req) { const o = { t: 'omt', day: kstDay(now), ti: '집예보 비서 시험 알림', bd: '아침 8시 30분 비서톡이 이 휴대폰으로 갑니다' }; if (Number.isSafeInteger(req) && req > 0) o.req = req; return o; }   // wk16 요청 번호(req) — 휴대폰 수신 확인을 이 요청에 묶음(ChatGPT #132 반례 3)
export async function omTest(env, now, deps) {
  deps = deps || {};
  now = now || Date.now();
  if (!ready(env)) return { act: 'skip', why: 'no_secrets' };
  const call = deps.gas || ((b, ms) => gas(env, b, ms));
  const tk = await call({ action: 'omTestTake' });
  if (!tk || !tk.ok || !tk.take) return { act: 'skip', why: tk && tk.ok ? 'none' : 'server' };
  /* wk15 시험 알림도 단일 기기: 새 서버(single:1)가 정확히 1대를 줬을 때만(예전 서버가 2대를 주면 한 대에도 안 보냄 — ChatGPT #625 반례 4). 결과 불명이어도 다시 보내지 않음(take 는 한 번만) */
  if (tk.single !== 1 || !Array.isArray(tk.items) || tk.items.length !== 1) { await call({ action: 'omTestDone', req: tk.req, n: 0, okN: 0, gone: 0, own: tk.own || 0, noKey: tk.noKey || 0, codes: [] }); return { act: 'skip', why: 'test_targets_not_one', n: Array.isArray(tk.items) ? tk.items.length : 0 }; }
  const items = tk.items.slice(0, 1), text = JSON.stringify(testPayload(now, Number(tk.req)));
  let okN = 0, gone = 0;
  const codes = [];   // wk13 기기마다 푸시 서비스 응답 번호(201 등 — 대표 12/23 '접수 1/1'만으로는 어디서 막혔는지 몰랐음)
  for (const t of items) {
    let r; try { r = await (deps.sendOne || sendOne)(t, text, env, now); } catch (e) { r = { ok: false, code: 'err' }; }
    if (r.ok) okN++; else if (r.gone) gone++;
    codes.push(String(t.id || '').slice(0, 6) + ':' + String(r.code || '-'));
  }
  await call({ action: 'omTestDone', req: tk.req, n: items.length, okN, gone, own: tk.own || 0, noKey: tk.noKey || 0, codes });
  return { act: 'test', n: items.length, okN, gone, codes };
}

/* ---------- wk9 기기 수신 확인 점검(대표 12/20 09:00 '비서톡으로는 안 왔고 앱에 들어가니 와 있네') ----------
   08:30 발송은 푸시 서비스가 받았다(1/1)는 기록뿐이었고 휴대폰이 실제로 띄웠는지는 아무도 몰랐어요.
   서비스 워커가 원고 알림을 띄우면 서버에 수신 확인(pushAck → 기록 recv)을 남기고, 여기(10분 실행, 08:00~10:59)는
   오늘 접수된 대표 원고 중 8분(wk14, 예전 10분) 넘게 수신 확인이 없는 것을 서버에 알려 원고마다 한 번 운영 메일(pushOmNoAck). 대체 글은 보내지 않음 */
/* wk14: 미수신 판단 10분 → 8분(서버 pushOmNoAck 의 'early' 기준 8분과 같음). 08:01 접수면 08:10 예약 실행이 바로 다시 보냄(예전엔 08:10 실행이 9분이라 못 하고 08:20) */
export const NOACK_MS = 8 * 60000;
export function noAckDue(st, day, now) {
  if (!st || !st.ok || !Array.isArray(st.ledger)) return [];
  return st.ledger.filter(x => x && x.day === day && x.status === 'accepted' && /^owner-\d{8}-v\d{1,3}$/.test(String(x.mid || '')) && !x.recv && !x.noack
    && now - (+x.done || +x.at || 0) >= NOACK_MS && now - (+x.done || +x.at || 0) < 3 * 3600e3);
}
export async function omAckCheck(env, now, deps) {
  deps = deps || {};
  now = now || Date.now();
  if (!ready(env)) return { act: 'skip', why: 'no_secrets' };
  const m = kstMin(now);
  if (!deps.force && (m < SEND_FROM || m >= 660)) return { act: 'skip', why: 'not_time' };
  const call = deps.gas || ((b, ms) => gas(env, b, ms));
  const st = await call({ action: 'pushTestStatus' });
  const due = noAckDue(st, kstDay(now), now);
  if (!due.length) return { act: 'skip', why: st && st.ok ? 'none' : 'status' };
  const out = [];
  for (const x of due.slice(0, 3)) {
    const r = await call({ action: 'pushOmNoAck', mid: x.mid, msha: x.msha });
    out.push(r && r.ok ? (r.alerted ? 'alerted' : r.skip || 'ok') : 'err');
    /* wk15(12/25 engine #132 안전 조건 · 대표 승인 '접수/불명 재전송 금지'): 미수신 경보만 — 같은 원고를 자동으로 다시 보내지 않음.
       예전 wk12~wk14 는 서버가 준 resend 목록으로 한 번 다시 보냈어요. 서버가 목록을 주더라도(예전 서버) 여기서는 보내지 않음 */
  }
  return { act: 'noack', n: due.length, r: out };
}

/* 집예보 안드로이드 앱 알림(FCM HTTP v1) 보내기 — morning.js sendOne 이 앱 기기일 때만 씀. 웹 기기 길은 그대로.
   - 앱 기기도 웹과 같은 '알림 신청' 한 줄: 주소 = APP_PUSH + FCM 토큰, 번호 = 그 주소의 SHA-256 앞 32자, 키 칸 = 앱이 만든 공개 키·증명값(내용을 잠그고, 주소가 바뀔 때 같은 기기임을 증명하는 데 씀. 여는 비밀 키는 그 휴대폰에만 있음).
     → 명단·한 계정 한 대·대표 기기·발송 기록·수신 확인·끄기를 서버가 웹과 똑같이 처리(중복 발송 없음)
   - 비밀값 FCM_SA_JSON(Firebase 서비스 계정 키 JSON)이 없으면 한 대도 보내지 않음
   - 데이터 메시지(notification 칸 없음) + 우선순위 HIGH + ttl. 칸은 {v:'1', c: 잠근 내용} 둘뿐 — 웹 푸시와 같은 방식(aes128gcm)으로 잠가 구글은 제목·내용·원고 번호를 볼 수 없음. 앱이 열어 직접 띄우고 수신 확인을 보냄.
     잠글 수 없는 키면 잠그지 않은 채 보내지 않고 '보낼 수 없음(bad)'
   - 결과 code: 'ok' | 'gone' 토큰 만료 | 'retry' 429·5xx | 'net' 응답을 못 받음(갔을 수도) | 'bad' 400 등 | 'auth' 구글 인증 실패(안 나감) | 'nokey' 비밀값 없음(안 나감) */
export const APP_PUSH = 'https://fcm.googleapis.com/zyapp/';
export const isAppPush = e => String(e || '').indexOf(APP_PUSH) === 0;
const b64uStr = s => b64u(enc.encode(s));
export const FCM_REST = 60000;   // 설정·권한 문제가 나면 1분 동안 구글을 다시 부르지 않음(기기마다 인증을 다시 받아 외부 요청 50번 한도를 넘지 않게 — ChatGPT #998)
let fcmBad = null, fcmTok = null, wait = null;   // { tok, exp, pid } · 동시에 5대를 보내도 토큰은 한 번만 받음(외부 요청 한도)

export function parseSA(json) {
  const sa = typeof json === 'string' ? JSON.parse(json) : json;
  if (!sa || !sa.client_email || !sa.private_key || !sa.project_id) throw Error('fcm_sa');
  return sa;
}

async function rsaKey(pem) {
  const der = Uint8Array.from(atob(String(pem).replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), c => c.charCodeAt(0));
  return crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
}

export function fcmAccess(env, now, fetchF) {
  const t = now || Date.now();
  if (fcmTok && fcmTok.exp > t + 60e3) return Promise.resolve(fcmTok);
  if (!wait) { const w = newToken(env, t, fetchF).finally(() => { if (wait === w) wait = null; }); wait = w; }
  return wait;
}
async function newToken(env, t, fetchF) {
  const sa = parseSA(env.FCM_SA_JSON);
  const iat = Math.floor(t / 1000);
  const head = b64uStr(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64uStr(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600 }));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', await rsaKey(sa.private_key), enc.encode(head + '.' + claim));
  const r = await (fetchF || fetch)('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + head + '.' + claim + '.' + b64u(sig),
    signal: AbortSignal.timeout(15000)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw Error('fcm_auth_' + r.status);
  fcmTok = { tok: j.access_token, exp: t + Math.min(50 * 60e3, (j.expires_in || 3600) * 1000), pid: sa.project_id };
  return fcmTok;
}

/** 앱 발송 설정이 고장 나 쉬는 중인가 — 쉬는 동안 앱 기기는 명단에서 빼고(실패로 적지 않음) 웹 기기는 그대로 보냄. 다음 10분 실행이 다시 시도 */
export function fcmResting(now) { return !!fcmBad && now >= fcmBad.at && now - fcmBad.at < FCM_REST; }
export function fcmReset() { fcmTok = null; wait = null; fcmBad = null; }

export const FCM_MAX = 3800;   // 잠근 내용 길이 한도(구글 한도 4,096바이트에서 칸 이름 등 여유를 뺌)
/** data: 글자 칸 객체(sendApp 이 {v, c} 로 줌). opt: { ttl(초), collapse(같은 원고 다시 보냄이 첫 발송을 바꿔치기하지 않게 기본 없음) } */
export async function fcmSend(env, token, data, opt, fetchF, now) {
  if (!env || !env.FCM_SA_JSON) { fcmBad = { at: now || Date.now(), why: 'nokey' }; return { ok: false, code: 'nokey' }; }
  if (!/^[A-Za-z0-9_:\-]{20,4096}$/.test(String(token || ''))) return { ok: false, code: 'bad', why: 'token' };
  const t0 = now || Date.now(); if (fcmBad && t0 - fcmBad.at < FCM_REST && t0 >= fcmBad.at) return { ok: false, code: 'auth', why: 'rest' };
  let a;
  try { a = await fcmAccess(env, now, fetchF); } catch (e) { if (!/held|late/.test(String(e && e.message))) fcmBad = { at: t0, why: 'token' }; return { ok: false, code: 'auth', why: String(e.message || e).slice(0, 40) }; }
  const d = {};
  Object.keys(data || {}).forEach(k => { if (/^[a-z]{1,8}$/.test(k) && data[k] != null) d[k] = String(data[k]).slice(0, k === 'c' ? FCM_MAX : 700); });
  const android = { priority: 'HIGH', ttl: Math.max(0, Math.min(2419200, (opt && opt.ttl) || 4 * 3600)) + 's' };
  if (opt && opt.collapse) android.collapse_key = String(opt.collapse).slice(0, 60);
  if (opt && opt.notice) android.notification = { title: opt.notice.title, body: opt.notice.body, channel_id: 'asst', tag: 'jdj-asst', icon: 'ic_stat_zy', notification_priority: 'PRIORITY_HIGH' };
  const r = await (fetchF || fetch)('https://fcm.googleapis.com/v1/projects/' + encodeURIComponent(a.pid) + '/messages:send', {
    method: 'POST', headers: { Authorization: 'Bearer ' + a.tok, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: { token, data: d, android } }), signal: AbortSignal.timeout(15000)
  }).catch(() => null);
  if (!r) return { ok: false, code: 'net' };
  const j = await r.json().catch(() => ({}));
  if (r.ok) return { ok: true, code: 'ok', name: String(j.name || '').split('/').pop().slice(0, 40) };
  const st = (j.error && j.error.details || []).map(x => x && x.errorCode).filter(Boolean)[0] || (j.error && j.error.status) || '';
  if (st === 'UNREGISTERED') return { ok: false, code: 'gone', gone: true };   // FCM 이 '이 토큰은 끝났다'고 밝힌 것만 신청 줄을 지움. 그냥 404(프로젝트·주소 설정 오류)로 멀쩡한 기기를 지우지 않음(ChatGPT #998)
  if (st === 'SENDER_ID_MISMATCH' || st === 'INVALID_ARGUMENT') return { ok: false, code: 'bad', why: st };   // 이 기기 한 대만의 문제 — 다른 기기까지 멈추지 않음(ChatGPT #998)
  if (r.status === 401 || r.status === 403 || r.status === 404) { if (r.status === 401) fcmTok = null; fcmBad = { at: now || Date.now(), why: st || String(r.status) }; return { ok: false, code: 'auth', why: st }; }   // 설정·권한 문제 = 안 나감이 확실
  if (r.status === 429 || r.status >= 500) return { ok: false, code: 'retry', why: st || String(r.status) };
  return { ok: false, code: 'bad', why: st || String(r.status) };
}

/** 알림형(변수 FCM_FORM='notice' 일 때만, 기본은 데이터형): 앱이 깨어나지 못해도 휴대폰이 바로 띄움. 대신 앱이 안 깨면 '도착' 확인이 없음(누르면 확인됨).
    구글을 지나는 제목·글은 늘 정해진 안내 문장뿐 — 원고 내용은 어느 종류든 잠근 칸(c)에만 있고, 눌러서 앱이 열 때 보임(#1054 지적). 사람마다 다른 소식(제보 회신·중요 소식)은 늘 데이터형 */
export function noticeOf(text, env) {
  if (!env || env.FCM_FORM !== 'notice') return null;
  let t; try { t = JSON.parse(text).t; } catch (e) { return null; }
  return t === 'om' || t === 'dy' ? { title: '집예보 비서', body: '오늘 아침 소식이 왔어요. 눌러서 확인해 보세요.' } : t === 'omt' ? { title: '집예보 비서 시험 알림', body: '이 휴대폰으로 알림이 잘 와요.' } : null;
}
/** morning.js 가 아는 결과 모양 {ok, gone, code(번호)} 로 — 안 나간 것이 확실하면 429(다시 해도 됨)·host(보낼 수 없음), 갔을 수도 있으면 예외(불명) */
export async function sendApp(t, text, env, now, fetchF, ttl) {
  if (env && env.FCM_SA_JSON && fcmResting(now || Date.now())) return { ok: false, code: 'rest' };
  let c = '';
  if (env && env.FCM_SA_JSON) { try { c = b64u(await encryptPayload(text, t.p, t.a)); } catch (e) {} if (!c || c.length > FCM_MAX) return { ok: false, code: 400 }; }   // 잠그지 못하거나 너무 길면 보내지 않음(내용을 그대로 내보내지 않음)
  const r = await fcmSend(env, String(t.e).slice(APP_PUSH.length), { v: '1', c }, { ttl, notice: noticeOf(text, env) }, fetchF, now);
  if (r.code === 'net') throw Error('fcm_net');
  const code = { ok: 200, gone: 404, bad: 400, auth: 'rest', nokey: 'rest' }[r.code];
  return { ok: r.ok, gone: r.code === 'gone', code: code !== undefined ? code : r.why === '429' || r.why === 'QUOTA_EXCEEDED' || r.why === 'RESOURCE_EXHAUSTED' ? 429 : 503 };
}

/* ---------- 1/2 둘째 길 — 모든 사람 공통(서버 속성 PUSH_SECOND 가 켜졌을 때만, 기본 꺼짐) ----------
   누구에게·어느 길로 보낼지는 서버(pushSecond)가 잠금 안에서 정하고 사람×날짜 줄을 먼저 적음. 여기서는 받은 것만 한 번씩 보냄. 08:39~08:59.
   잡은 답이 유실되면 같은 번호로 다시 물음(보내기 전이라 안전, 끝내 못 받으면 pend 로 남겨 다음 실행이 이어 감). 보낸 뒤에는 결과가 무엇이든 다시 보내지 않음.
   09:10~10:59: 확인 없는 날 기록과 도착률 계산을 서버에 맡김(둘째 길이 꺼져 있어도) */
export const SECOND_TTL = 3600, SECOND_FROM = SEND_FROM + 9, SECOND_MAX = 5;
export async function secondMorning(env, now, deps) {
  deps = deps || {}; now = now || Date.now();
  if (!ready(env)) return { act: 'skip', why: 'no_secrets' };
  const t0 = Date.now(), clock = deps.clock || (() => now + Date.now() - t0), m = kstMin(now), day = kstDay(now), call = deps.gas || ((b, ms) => gas(env, b, ms));
  if (m >= 550 && m < 660) { const r = await call({ action: 'pushSecond', step: 'sum' }, 40000); return { act: 'sum', r: r && r.ok ? { noany: r.noany || 0, rate: r.rate === undefined ? r.skip || '' : r.rate } : 'err' }; }
  if (!(m >= SECOND_FROM && m < SEND_TO)) return { act: 'skip', why: 'not_time' };
  const open = () => phaseOf(clock()) === 'send' && clock() - now <= DAILY_MS, max = deps.maxReq || Number(env.DAILY_MAX_REQ) || DAILY_REQ, sum = { n: 0, okN: 0, unk: 0, bad: 0, late: 0 };
  const om = 'om' in deps ? deps.om : await fetchJson(RAW, now), dy = 'dy' in deps ? deps.dy : await fetchJson(RAW_DAILY, now), text = {}, msg = {};
  if (!await checkMsg(om, day)) { msg.om = { mid: om.id, msha: om.sha256 }; text.om = JSON.stringify(payloadOf(om, 'r', now)); }
  if (!await checkDaily(dy, day)) { msg.dy = { mid: dy.id, msha: dy.sha256 }; text.dy = JSON.stringify(dailyPayloadOf(dy, now)); }
  if (!msg.om && !msg.dy) return { act: 'skip', why: 'msg' };
  let used = 2, req = deps.pend || dailyRid(), why = '', more = false, recorded = true, pend = '';
  while (open() && used + 17 <= max) {   // 17 = 최악 셈: 묻기 세 번 6 + 5대 5 + 결과 세 번 6
    let c = null; for (let i = 0; i < 3 && !(c && c.ok); i++) { c = await call(Object.assign({ action: 'pushSecond', step: 'claim', req, day }, msg), 40000); used += 2; if (c && !c.ok && c.err !== 'server') break; }
    if (!c || !c.ok) { why = c ? c.err || 'server' : 'server'; if (!c || c.err === 'server') pend = req; break; }
    const L = Array.isArray(c.items) ? c.items : []; more = c.left > 0; if (c.skip && !L.length) { why = c.skip; break; }
    if (L.length > SECOND_MAX || L.some(t => !t || !text[t.kind])) { why = 'targets_bad'; break; }
    /* 보내기 직전에 '이 번호로 시작함'을 저장소에 먼저 남김(begin) — 도중에 꺼졌다 같은 번호로 되살아나도 다시 보내지 않음. 못 남기면 보내지 않음(#1067 지적 2) */
    if (L.length && deps.begin) { try { await deps.begin(req); } catch (e) { why = 'begin'; pend = req; break; } }
    const res = await Promise.all(L.map(async t => { let out = false; const net = (u, o) => { if (!open()) throw Error('late'); out = true; return (deps.fetch || fetch)(u, o); };
      try { if (!open()) return [t.id, 'late']; const r = await (deps.sendOne || sendOne)(t, text[t.kind], env, now, net, OM_TOPIC, SECOND_TTL), k = sendClass(r); return [t.id, k === 'ok' ? 'accepted' : k === 'rej' ? 'failed' : 'unknown']; } catch (e) { return [t.id, out ? 'unknown' : 'late']; } }));
    used += L.length; res.forEach(x => { sum.n++; sum[{ accepted: 'okN', unknown: 'unk', failed: 'bad', late: 'late' }[x[1]]]++; });
    if (L.length) { let d = null; for (let i = 0; i < 3 && !(d && d.ok); i++) { d = await call({ action: 'pushSecond', step: 'done', req, res }, 40000); used += 2; } if (!d || !d.ok) { recorded = false; why = 'ledger'; break; } }
    if (!more) break; req = dailyRid();
  }
  const go = (more && recorded && why !== 'targets_bad' || !!pend) && open();   // 남은 사람은 다음 알람(요청 한도 새로)이 이어 감
  return Object.assign({ act: sum.n ? 'second' : 'skip', why }, sum, { recorded, more: go }, pend ? { pend } : {});
}
