/* 내 비서 알림 — '깨우기 신호' 보내기(GitHub Actions 에서 하루 1~2번). engine #162, 엔진 docs/collab/37-ai-assistant-launch.md 10장.
   - 문장을 보내지 않아요: 웹 푸시 내용(payload) 없이 신호만 → 휴대폰의 서비스 워커(sw.js push)가 공개 자료 + 기기 안 관심 정보로 알림 문장을 직접 만들어요.
     그래서 서버·푸시 중계·GitHub 어디에도 관심 단지나 알림 문장이 남지 않아요.
   - 품질검사(data/brief/qa.json)가 '차단'이거나 오늘 자료가 아직 없으면 보내지 않아요(36-incident-qa-policy.md). 같은 날 같은 종류는 푸시 중계의 topic 으로 하나만 남아요.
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
/** 중요 알림 대상 시·군·구: 오늘 브리핑 목록에서 신고가가 나온 곳(실패 지역 제외) */
function urgentCodes(ix, qa) {
  const fail = new Set(((qa && qa.areas_fail) || []).map(String));
  return ((ix && ix.areas) || []).filter(a => /^\d{5}$/.test(String(a.g)) && +a.hi > 0 && !fail.has(String(a.g))).map(a => String(a.g));
}
/** 푸시 한 번의 설정 — 내용(payload)은 늘 null */
function sendArgs(item, mode, keys) {
  return [{ endpoint: item.e }, null, { vapidDetails: { subject: SUBJECT, publicKey: keys.pub, privateKey: keys.priv }, TTL: 6 * 3600, urgency: 'normal', topic: 'jdj-asst-' + mode }];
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
  const mode = (process.argv.find(a => a.startsWith('--mode=')) || '--mode=m').slice(7) === 'u' ? 'u' : 'm';
  const tok = process.env.PUSH_TOKEN || '', keys = { pub: process.env.VAPID_PUBLIC_KEY || '', priv: process.env.VAPID_PRIVATE_KEY || '' };
  if (!tok || !keys.pub || !keys.priv) { console.log('준비 안 됨: GitHub Secrets PUSH_TOKEN·VAPID_PUBLIC_KEY·VAPID_PRIVATE_KEY 가 필요해요. 보내지 않고 끝.'); return; }
  const today = todayKST(), qa = await J(DATA_BASE + 'qa.json'), g = gate(qa, today);
  console.log(`모드 ${mode === 'm' ? '아침' : '중요'} · ${today} · 품질검사: ${g.why}`);
  if (!g.go) return;
  let codes = [];
  if (mode === 'u') { codes = urgentCodes(await J(DATA_BASE + 'index.json'), qa); console.log(`중요 알림 지역 ${codes.length}곳`); if (!codes.length) return; }
  const api = apiUrl(); if (!api) { console.log('서버 주소 없음 — 끝'); return; }
  const webpush = require('web-push');
  const acc = { ok: [], gone: [], err: 0 }; let off = 0, total = 0;
  for (;;) {
    const L = await post(api, { action: 'pushList', tok, mode, g: codes.slice(0, 50), off, n: 1000 });
    if (!L || !L.ok) { console.log('목록 읽기 실패: ' + (L && L.err || '응답 없음')); break; }
    total = L.total; const items = L.items || []; if (!items.length) break;
    for (let i = 0; i < items.length; i += 20) {
      await Promise.all(items.slice(i, i + 20).map(it => webpush.sendNotification(...sendArgs(it, mode, keys)).then(r => sortResult(it.id, r.statusCode, acc)).catch(e => sortResult(it.id, e && e.statusCode, acc))));
    }
    off += items.length; if (off >= total) break;
  }
  for (let i = 0; i < Math.max(acc.ok.length, acc.gone.length); i += 500) await post(api, { action: 'pushDone', tok, ok: acc.ok.slice(i, i + 500), gone: acc.gone.slice(i, i + 500) }).catch(() => null);
  console.log(`대상 ${total} · 도착 ${acc.ok.length} · 만료 지움 ${acc.gone.length} · 이번 실패 ${acc.err}`);
}
module.exports = { gate, urgentCodes, sendArgs, sortResult, todayKST };
if (require.main === module) main().catch(e => { console.log('멈춤: ' + String(e && e.message || e).slice(0, 200)); process.exitCode = 1; });
