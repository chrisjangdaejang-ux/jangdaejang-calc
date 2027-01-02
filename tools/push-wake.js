/* 내 비서 알림 — '깨우기 신호' 보내기(GitHub Actions 에서 하루 1~2번). engine #162, 엔진 docs/collab/37-ai-assistant-launch.md 10장.
   - 문장을 보내지 않아요: 웹 푸시 내용(payload) 없이 신호만 → 휴대폰의 서비스 워커(sw.js push)가 공개 자료 + 기기 안 관심 정보로 알림 문장을 직접 만들어요.
     그래서 서버·푸시 중계·GitHub 어디에도 관심 단지나 알림 문장이 남지 않아요.
   - 품질검사(data/brief/qa.json)가 '차단'이면 보내지 않아요(36-incident-qa-policy.md). 같은 날 같은 종류는 푸시 중계의 topic 으로 하나만 남아요.
   - (v86 — 2026-12-05 '자료 미확보로 중단·재시도 없음' 고침) 오늘 자료(qa)가 아직 없으면 바로 끝내지 않고 최대 15분 동안 2분 30초마다 다시 확인해요(워크플로 제한 20분 안).
     그래도 없으면 끝내고, 구글 감시(서버 pushWatch — 30분마다)가 자료가 준비된 뒤 이 작업을 다시 실행시켜요.
   - 하루 한 번: 다 보낸 뒤 서버에 '오늘 보냄'(pushDone fin:1 — 대상·도착·만료·실패 숫자)을 남기고, 서버가 오늘 이미 보냈다고 하면(pushList sent) 보내지 않아요(--force 로만 다시).
   - 모드: --mode=m 아침(아침 알림 켠 기기 전부) · --mode=u 중요(오늘 신고가가 나온 시·군·구 코드와 겹치는 기기만 — 중요 알림 따로 동의한 기기).
   - 기록(로그)에는 건수만 — 기기 알림 주소는 찍지 않아요.
   필요(환경 변수 — GitHub Secrets): PUSH_TOKEN, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY. 선택: PUSH_API(없으면 assets/agents.js 주소), VAPID_SUBJECT, DATA_BASE.
   실행: npm install --no-save web-push@3.6.7 && node tools/push-wake.js --mode=m
   시험: node tools/assistant-test.js (이 파일의 순수 함수와 '내용 없음' 규칙을 검사) */
'use strict';
const fs = require('fs'), path = require('path');
const DATA_BASE = process.env.DATA_BASE || 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/brief/';
const SUBJECT = process.env.VAPID_SUBJECT || 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/';
const todayKST = ms => new Date((ms == null ? Date.now() : ms) + 9 * 3600e3).toISOString().slice(0, 10);

/** 보내도 되는 날인지: qa.json 이 오늘이고 차단이 아니어야 함 → {go, why} */
function gate(qa, today) {
  if (!qa || !qa.date) return { go: false, why: 'qa 없음(오늘 자료를 아직 못 만듦)' };
  if (qa.date !== today) return { go: false, why: `오늘 자료 아직 없음(qa ${qa.date})` };
  if (qa.mode === 'hold') return { go: false, why: '품질검사 차단 — 보내지 않음' };
  return { go: true, why: qa.mode === 'supplement' ? '보완(기기에서 기준일을 밝혀 만듦)' : '정상' };
}
/** v86 오늘 자료가 생길 때까지 기다리기: 'qa 없음'·'오늘 자료 아직 없음'만 다시 확인(차단은 바로 끝) → {g, qa, tries}
    o: { tries(기본 7 = 처음 + 6번 · 2분 30초 간격 → 최대 15분), gapMs, sleep(ms), log } */
async function waitGate(getQa, today, o) {
  o = Object.assign({ tries: 7, gapMs: 150000, sleep: ms => new Promise(r => setTimeout(r, ms)), log: () => {} }, o || {});
  let qa = null, g = null;
  for (let i = 0; i < o.tries; i++) {
    qa = await getQa(); g = gate(qa, today);
    if (g.go || /차단/.test(g.why)) return { g, qa, tries: i + 1 };
    if (i < o.tries - 1) { o.log(`품질검사: ${g.why} — ${Math.round(o.gapMs / 1000)}초 뒤 다시 확인(${i + 1}/${o.tries - 1})`); await o.sleep(o.gapMs); }
  }
  return { g, qa, tries: o.tries };
}
/** 중요 알림 대상 시·군·구: 오늘 브리핑 목록에서 신고가가 나온 곳(실패 지역 제외) */
function urgentCodes(ix, qa) {
  const fail = new Set(((qa && qa.areas_fail) || []).map(String));
  return ((ix && ix.areas) || []).filter(a => /^\d{5}$/.test(String(a.g)) && +a.hi > 0 && !fail.has(String(a.g))).map(a => String(a.g));
}
/** 푸시 한 번의 설정 — 내용(payload)은 늘 null */
function sendArgs(item, mode, keys) {
  /* urgency high(12/15): 'normal' 이면 안드로이드 절전(Doze) 중 알림이 몇 분 늦게 옴 — 12/15 대표 휴대폰 08:00 발송이 08:08 도착. 아침 소식은 사람이 바로 보는 알림이라 high */
  return [{ endpoint: item.e }, null, { vapidDetails: { subject: SUBJECT, publicKey: keys.pub, privateKey: keys.priv }, TTL: 6 * 3600, urgency: 'high', topic: 'jdj-asst-' + mode }];
}
/** 결과 나누기: 201·200 = 도착, 404·410 = 만료(지움), 나머지 = 이번엔 실패(그대로 둠) */
function sortResult(id, code, acc) { if (code === 200 || code === 201 || code === 202) acc.ok.push(id); else if (code === 404 || code === 410) acc.gone.push(id); else acc.err++; return acc; }

function apiUrl() {
  if (process.env.PUSH_API) return process.env.PUSH_API;
  const m = /const API = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '..', 'assets', 'agents.js'), 'utf8'));
  return m ? m[1] : '';
}
async function J(u) { try { const r = await fetch(u, { cache: 'no-store' }); return r.ok ? r.json() : null; } catch (e) { return null; } }
async function post(api, body) { const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' }); return r.json(); }

async function main() {
  /* --mode=m2 (또는 u2): 같은 날 한 번 더 보내기(대표가 새 소식으로 다시 보내라고 할 때 — workflow_dispatch inputs.mode). 기기는 이미 보낸 소식(열쇠)을 빼고 새 소식만 알려요 */
  const rawMode = (process.argv.find(a => a.startsWith('--mode=')) || '--mode=m').slice(7), mode = rawMode[0] === 'u' ? 'u' : 'm', again = /^[mu]2$/.test(rawMode);
  const tok = process.env.PUSH_TOKEN || '', keys = { pub: process.env.VAPID_PUBLIC_KEY || '', priv: process.env.VAPID_PRIVATE_KEY || '' };
  if (!tok || !keys.pub || !keys.priv) { console.log('준비 안 됨: GitHub Secrets PUSH_TOKEN·VAPID_PUBLIC_KEY·VAPID_PRIVATE_KEY 가 필요해요. 보내지 않고 끝.'); return; }
  const force = process.argv.indexOf('--force') >= 0 || again, src = process.env.GITHUB_EVENT_NAME === 'workflow_dispatch' ? 'dispatch' : process.env.GITHUB_EVENT_NAME === 'schedule' ? 'schedule' : 'manual';
  const today = todayKST(), api = apiUrl(); if (!api) { console.log('서버 주소 없음 — 끝'); return; }
  const fin = (o) => post(api, Object.assign({ action: 'pushDone', tok, fin: 1, mode, src, ok: [], gone: [] }, o)).catch(() => null);
  /* 12/19 대표 '아침에 비서톡이 3번(08:00 원고 + 08:38 다른 내용 2건)': 아침(m·m2) 깨우기 신호는 기기가 공개 자료로 알림을 직접 만들어
     원고와 다른 '대체 소식'이 가고(대표 12/14 금지), 08:00 Cloudflare 원고 직접 발송과 겹쳐 두 번 감. 아침 알림은 원고 직접 발송(worker morning.js)으로 일원화 —
     여기서는 보내지 않고 '오늘 보냄'만 남겨 구글 감시(pushWatch)가 다시 실행하지 않게 함. 중요 알림(u)은 그대로. */
  if (mode === 'm') { await fin({ total: 0, why: 'morning_wake_off' }); console.log(`아침 깨우기 신호는 보내지 않아요 — 아침 비서톡은 원고 직접 발송(08:00)으로만 가요(${today})`); return; }
  if (!force) { const L0 = await post(api, { action: 'pushList', tok, mode, g: [], off: 0, n: 1 }).catch(() => null); if (L0 && L0.sent === today) { console.log(`오늘(${today}) ${mode === 'm' ? '아침' : '중요'} 알림은 이미 보냈어요 — 건너뜀`); return; } }
  const W = await waitGate(() => J(DATA_BASE + 'qa.json'), today, { log: s => console.log(s), gapMs: +process.env.PUSH_GAP_MS || 150000, tries: +process.env.PUSH_TRIES || 7 }), g = W.g, qa = W.qa;
  console.log(`모드 ${mode === 'm' ? '아침' : '중요'} · ${today} · 품질검사: ${g.why} · 확인 ${W.tries}번`);
  if (!g.go) { console.log('보내지 않고 끝 — 자료가 준비되면 구글 감시(pushWatch)가 이 작업을 다시 실행해요.'); return; }
  let codes = [];
  if (mode === 'u') { codes = urgentCodes(await J(DATA_BASE + 'index.json'), qa); console.log(`중요 알림 지역 ${codes.length}곳`); if (!codes.length) { await fin({ total: 0, why: '오늘 신고가 지역 없음' }); return; } }
  const webpush = require('web-push');
  const acc = { ok: [], gone: [], err: 0 }; let off = 0, total = 0, listed = false;
  for (;;) {
    const L = await post(api, { action: 'pushList', tok, mode, g: codes.slice(0, 300), off, n: 1000 });
    if (!L || !L.ok) { console.log('목록 읽기 실패: ' + (L && L.err || '응답 없음')); break; }
    listed = true; total = L.total; const items = L.items || []; if (!items.length) break;
    for (let i = 0; i < items.length; i += 20) {
      await Promise.all(items.slice(i, i + 20).map(it => webpush.sendNotification(...sendArgs(it, mode, keys)).then(r => sortResult(it.id, r.statusCode, acc)).catch(e => sortResult(it.id, e && e.statusCode, acc))));
    }
    off += items.length; if (off >= total) break;
  }
  for (let i = 0; i < Math.max(acc.ok.length, acc.gone.length); i += 500) await post(api, { action: 'pushDone', tok, ok: acc.ok.slice(i, i + 500), gone: acc.gone.slice(i, i + 500) }).catch(() => null);
  /* 목록을 읽었을 때만 '오늘 보냄'. 목록을 못 읽었거나 하나도 도착하지 않고 실패만 있으면 기록만 남기고(fin:2) 감시가 다시 깨우게 둠 */
  const allFail = total > 0 && !acc.ok.length && acc.err > 0;
  if (listed) await fin({ fin: allFail ? 2 : 1, total, nOk: acc.ok.length, nGone: acc.gone.length, err: acc.err, why: allFail ? '모두 실패 — 다시 시도 대기' : g.why });
  console.log(`대상 ${total} · 도착 ${acc.ok.length} · 만료 지움 ${acc.gone.length} · 이번 실패 ${acc.err}`);
}
module.exports = { gate, waitGate, urgentCodes, sendArgs, sortResult, todayKST, main };
if (require.main === module) main().catch(e => { console.log('멈춤: ' + String(e && e.message || e).slice(0, 200)); process.exitCode = 1; });
