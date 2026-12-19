/* 고객 제보 회신 알림(engine #410 1단계 — 대표 12/18 15:21)
   10분 예약 실행마다(09:00~20:59 KST만 — 밤에는 알림을 보내지 않음): 서버(GAS rptReplyTargets, PUSH_TOKEN)가 준 '보낼 회신'
   — 두 AI 교차 검증을 통과해 cv=1 로 넣은 것만 서버가 내줌 — 을 제보한 기기에 알림으로 보내고(rptReplyDone) 기록.
   알림 내용 {t:'rp', rid, ti, bd} — 서비스 워커가 내 비서 대화 줄(inbox)에 넣고 닉네임으로 부름. 알림을 끈 기기는 앱을 열면 rptGet 으로 같은 회신을 받음. */
import { sendOne, ready, kstMin } from './morning.js';

export const RID_RE = /^r[a-f0-9]{14}$/;
export function rpPhase(now) { const m = kstMin(now); return m >= 540 && m < 1260; }
/** 알림에 싣는 값(본문 160자 — 전체 글은 화면이 rptGet 으로) */
export function rpPayload(x) {
  const re = String(x && x.re || '').replace(/\{name\}(,\s*|\s+)?/g, '').replace(/\s+/g, ' ').trim();
  return { t: 'rp', rid: String(x.rid), ti: '보내 주신 의견을 확인했어요', bd: re.slice(0, 160), re: re.slice(0, 600) };
}
async function gas(env, body, ms) {
  try {
    const r = await fetch(env.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ tok: env.PUSH_TOKEN }, body)), redirect: 'follow', signal: AbortSignal.timeout(ms || 20000) });
    return r.ok ? await r.json() : null;
  } catch (e) { return null; }
}
export async function replies(env, now, deps) {
  deps = deps || {}; now = now || Date.now();
  if (!ready(env)) return { act: 'skip', why: 'no_secrets' };
  if (!(deps.phase != null ? deps.phase : rpPhase(now))) return { act: 'skip', why: 'night' };
  const call = deps.gas || ((b, ms) => gas(env, b, ms));
  const tg = await call({ action: 'rptReplyTargets' });
  if (!tg || !tg.ok || !Array.isArray(tg.items)) return { act: 'skip', why: 'server' };
  const items = tg.items.filter(x => x && RID_RE.test(String(x.rid || ''))).slice(0, 20);
  if (!items.length) return { act: 'skip', why: 'none' };
  const done = [];
  for (const x of items) {
    let r; try { r = await (deps.sendOne || sendOne)(x, JSON.stringify(rpPayload(x)), env, now, deps.fetch, 'jdjrp'); } catch (e) { r = { ok: false }; }
    if (r && r.ok) done.push(x.rid);
  }
  const led = done.length ? await call({ action: 'rptReplyDone', done }, 30000) : null;
  return { act: 'send', n: items.length, okN: done.length, recorded: !!(led && led.ok) };
}
