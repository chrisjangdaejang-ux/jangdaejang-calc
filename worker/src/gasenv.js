/* 구글 서버 전용 기능을 새 서버(장부 Durable Object) 안에서 대신 주는 곳.
   구글 서버의 예산 규칙 코드(llmReserve·llmAdd·betaReserve·betaAfter… — gas.gen.js)를 글자 그대로 돌리기 위한 얇은 껍데기예요.
   - 스크립트 속성 → 장부에 저장한 값(props). 비밀값(키·토큰)은 장부에 저장하지 않고 '있음' 표시만.
   - 잠금(withLock) → 장부는 한 번에 한 요청만 처리(Durable Object) — 그대로 실행.
   - 메일(MailApp) → 알림 대기열(alerts). 구글 서버가 받아 기존 운영 알림 경로(메일 + 대표 휴대폰)로 보냄(worker/src/index.js sync).
   - 날짜(Utilities.formatDate) → 한국 시간(UTC+9, 서머타임 없음)으로 직접 계산. */
import { sha256hex } from './sha256.js';
import { makeGas } from './gas.gen.js';

const KST = 9 * 3600e3;
const pad = n => String(n).padStart(2, '0');
export function formatKst(d, fmt) {
  const k = new Date((d instanceof Date ? d.getTime() : Number(d)) + KST);
  return String(fmt).replace("'T'", 'T').replace('yyyy', k.getUTCFullYear()).replace('MM', pad(k.getUTCMonth() + 1)).replace('dd', pad(k.getUTCDate()))
    .replace('HH', pad(k.getUTCHours())).replace('mm', pad(k.getUTCMinutes())).replace('ss', pad(k.getUTCSeconds()));
}

/** props: 장부 값(객체 — 바뀐 열쇠는 dirty 에 모음) · secretProps: 저장하지 않는 값 · cache: 짧은 기억(Map) · alerts: 알림 대기열(배열) · salt: 기기 번호 바꾸기용 */
export function makeEnv({ props, secretProps, dirty, cache, alerts, salt }) {
  const P = {
    getProperty: k => (secretProps && secretProps[k] != null ? secretProps[k] : props[k] != null ? props[k] : null),
    setProperty: (k, v) => { props[k] = String(v); dirty.add(k); },
    deleteProperty: k => { delete props[k]; dirty.add(k); }
  };
  const C = {
    get: k => { const x = cache.get(k); if (!x) return null; if (x.exp < Date.now()) { cache.delete(k); return null; } return x.v; },
    put: (k, v, sec) => { cache.set(k, { v: String(v), exp: Date.now() + (Number(sec) || 600) * 1000 }); if (cache.size > 5000) cache.delete(cache.keys().next().value); },
    remove: k => { cache.delete(k); }
  };
  const G = {
    PropertiesService: { getScriptProperties: () => P },
    CacheService: { getScriptCache: () => C },
    Utilities: { formatDate: (d, tz, f) => formatKst(d, f), getUuid: () => crypto.randomUUID() },
    MailApp: { sendEmail: (to, sub, body) => { alerts.push({ at: Date.now(), sub: String(sub).slice(0, 200), body: String(body || '').slice(0, 2000), phone: 0 }); if (alerts.length > 50) alerts.shift(); } },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'owner' }) },
    withLock: fn => fn(),
    hashOf: s => 'h' + sha256hex(salt + '|' + s),
    /* aiAlert 가 메일 다음에 부름 → 방금 넣은 알림을 '대표 휴대폰에도' 표시 */
    opsAlertQueue: () => { const a = alerts[alerts.length - 1]; if (a) a.phone = 1; return 'queued'; }
  };
  const S = makeGas(G);
  S._hash = G.hashOf;
  return S;
}
