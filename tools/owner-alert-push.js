/* v101 운영 알림 보내기(대표 2026-12-10 13:23 '사용량 상한에 걸려 지인들이 못 쓰면 안 되니 미리 알려 줘')
   서버(aiAlert → opsAlertQueue)가 예산·지인 베타 상한 알림을 쌓고 GitHub '운영 알림 보내기' 워크플로를 깨우면(GH_WATCH_TOKEN, 10분에 한 번),
   이 파일이 ① 서버 opsAlertClaim(PUSH_TOKEN)으로 대표 기기 알림 주소를 받아 ② 빈 웹 푸시 한 번(글은 보내지 않음 — 대표 기기 서비스 워커가 pushTestPeek 로 서버에서 직접 받아
   '집예보 비서 · 운영 알림'으로 보여 줌) ③ opsAlertDone 으로 결과 기록. 주소·비밀값은 로그에 안 씀. 메일은 서버가 이미 보냄(이건 휴대폰 알림 몫). */
'use strict';
const fs = require('fs'), path = require('path');
const REPO = 'chrisjangdaejang-ux/jangdaejang-calc', SITE = 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/';
const HOSTS = /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com|[a-z0-9.-]+\.push\.apple\.com)\//;
async function run(o) {
  const c = await o.post('opsAlertClaim', {});
  if (!c || c.ok !== true) return { status: 'not_claimed', reason: (c && c.err) || 'server' };
  if (!c.n) return { status: 'nothing' };
  if (!c.item || !HOSTS.test(String(c.item.e || ''))) return { status: 'invalid_target' };
  let status = 'unknown';
  try { const r = await o.send(c.item.e); status = r && [200, 201, 202].includes(r.statusCode) ? 'accepted' : 'failed'; } catch (e) { status = 'failed'; }
  await o.post('opsAlertDone', { status }).catch(() => null);
  return { status, n: c.n };
}
async function main() {
  if (process.env.GITHUB_REPOSITORY !== REPO || process.env.GITHUB_REF !== 'refs/heads/main') throw Error('wrong_context');
  const tok = process.env.PUSH_TOKEN, pub = process.env.VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!tok || !pub || !priv) throw Error('missing_credentials');
  const api = (/const API = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '../assets/agents.js'), 'utf8')) || [])[1];
  if (!api || !/^https:\/\/script\.google\.com\//.test(api)) throw Error('invalid_api');
  const post = (action, b) => fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({}, b, { action, tok })), signal: AbortSignal.timeout(20000) }).then(r => r.ok ? r.json() : null).catch(() => null);
  const webpush = require('web-push');
  const r = await run({ post, send: e => webpush.sendNotification({ endpoint: e }, null, { vapidDetails: { subject: SITE, publicKey: pub, privateKey: priv }, TTL: 3600, urgency: 'high', topic: 'jdj-ops' }) });
  console.log('운영 알림: ' + r.status + (r.n ? ' · ' + r.n + '건' : '') + (r.reason ? ' (' + r.reason + ')' : ''));
  if (process.env.GITHUB_STEP_SUMMARY) try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '- 운영 알림: ' + r.status + (r.reason ? ' · ' + r.reason : '') + '\n'); } catch (e) {}
  if (!['accepted', 'nothing'].includes(r.status)) process.exitCode = 1;
}
module.exports = { run };
if (require.main === module) main().catch(e => { console.log('운영 알림: 사전 확인 실패 ' + String(e && e.message || e).slice(0, 80)); process.exitCode = 1; });
