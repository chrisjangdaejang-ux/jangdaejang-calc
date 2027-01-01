/* 앱 기기의 '중요한 소식 바로 알림'(18:10~20:49 KST) — 웹 기기는 지금처럼 GitHub 깨우기 신호(tools/push-wake.js --mode=u)가 보내고, 여기는 앱 기기만.
   웹은 휴대폰 화면 코드가 알림 글을 만들지만 앱은 꺼져 있을 때 그 코드를 돌릴 수 없어, 서버가 시·군·구 이름과 건수만으로 짧은 글을 만듦(관심 단지는 서버가 모름).
   - 두 가지가 모두 있어야 보냄: Worker 비밀값 FCM_SA_JSON · 구글 서버 스위치 APP_PUSH_ON='1'(기본 꺼짐 → 서버가 한 대도 내주지 않음)
   - 오늘 품질검사가 차단이면 보내지 않음. 기기마다 하루 한 번: 서버가 먼저 '보내는 중'으로 적고 내줌 → 갔을 수도 있는 것은 다시 안 보냄. 안 나간 것이 확실한 것만 놓아줌 */
import { ready, kstMin, kstDay, sendOne, dailyClass, dailyRid, fcmResting } from './morning.js';

const DATA = 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/brief/';
export const UR_BATCH = 20, UR_FROM = 18 * 60 + 10, UR_TO = 20 * 60 + 50;
export const urPhase = now => { const m = kstMin(now); return m >= UR_FROM && m < UR_TO; };
const ST = { ok: 'accepted', gone: 'gone', held: 'released', rej: 'released', bad: 'failed', unk: 'unknown' };

/** 오늘 신고가가 나온 시·군·구(자료를 못 받은 곳 제외) → {코드: {name, hi}} */
export function urAreas(ix, qa) {
  const bad = new Set(((qa && qa.areas_fail) || []).map(String)), o = {};
  ((ix && ix.areas) || []).forEach(a => { const g = String(a.g); if (/^\d{5}$/.test(g) && +a.hi > 0 && !bad.has(g) && a.name) o[g] = { name: [a.sd, a.name].filter(Boolean).join(' ').slice(0, 24), hi: Math.floor(+a.hi) }; });
  return o;
}
export function urPayload(gs, areas, day) {
  const L = (gs || []).map(g => areas[g]).filter(Boolean); if (!L.length) return null;
  return { t: 'ur', day, ti: '집예보 비서', bd: '관심 지역에 신고가 소식이 있어요: ' + L.slice(0, 3).map(a => a.name + ' ' + a.hi + '건').join(', ') + '. 눌러서 확인해 보세요.' };
}
async function gas(env, body, ms) {
  try { const r = await fetch(env.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ tok: env.PUSH_TOKEN }, body)), redirect: 'follow', signal: AbortSignal.timeout(ms || 30000) }); return r.ok ? await r.json() : null; } catch (e) { return null; }
}
/** 한 번 실행 = 최대 20대(외부 요청 50번 한도 안: 자료 2 · 명단 4 · 인증 1 · 발송 20 · 결과 6). more = 이어서 · wait = 구글 설정 문제로 쉬는 중 */
export async function urgentApp(env, now, deps) {
  deps = deps || {}; now = now || Date.now();
  if (!ready(env) || !env.FCM_SA_JSON) return { act: 'skip', why: 'off' };
  if (!urPhase(now)) return { act: 'skip', why: 'time' };
  if (fcmResting(now)) return { act: 'skip', why: 'app_rest', wait: 1 };
  const J = deps.json || (async f => { try { const r = await fetch(DATA + f, { cache: 'no-store', signal: AbortSignal.timeout(15000) }); return r.ok ? await r.json() : null; } catch (e) { return null; } });
  const day = kstDay(now), [qa, ix] = await Promise.all([J('qa.json'), J('index.json')]);
  if (!qa || !ix || qa.date !== day || ix.date !== day) return { act: 'skip', why: 'no_data', wait: 1 };
  if (qa.mode === 'hold') return { act: 'skip', why: 'hold' };
  const areas = urAreas(ix, qa), g = Object.keys(areas); if (!g.length) return { act: 'skip', why: 'none' };
  const call = deps.gas || ((b, ms) => gas(env, b, ms)), request = dailyRid() + '-' + dailyRid();
  let tg = null; for (let i = 0; i < 2 && !(tg && tg.ok); i++) tg = await call({ action: 'pushAppUrgent', day, g, request, limit: UR_BATCH });   // 답이 유실되면 같은 번호로 한 번 더(같은 기기를 그대로 돌려줌)
  if (!tg || !tg.ok || !Array.isArray(tg.items)) return { act: 'skip', why: tg && tg.err || 'server' };
  if (!tg.items.length) return { act: 'skip', why: tg.appOff ? 'app_off' : 'no_target' };
  const res = await Promise.all(tg.items.slice(0, UR_BATCH).map(async t => {
    const p = urPayload(t.g, areas, day); if (!p || !urPhase(Date.now() - (deps.clock ? Date.now() - deps.clock() : 0))) return [t.id, 'released'];
    try { return [t.id, ST[dailyClass(await (deps.sendOne || sendOne)(t, JSON.stringify(p), env, now, deps.fetch, '', 6 * 3600))] || 'unknown']; } catch (e) { return [t.id, 'unknown']; }
  }));
  let led = null; for (let i = 0; i < 3 && !(led && led.ok); i++) led = await call({ action: 'pushAppUrgentDone', day, request, res });
  const n = k => res.filter(x => x[1] === k).length, back = n('released');
  return Object.assign({ act: 'send', n: res.length - back, okN: n('accepted'), gone: n('gone'), unk: n('unknown'), back, recorded: !!(led && led.ok), more: !!(led && led.ok) && !back && tg.left > 0 }, back && led && led.ok ? { wait: 1 } : {});
}
