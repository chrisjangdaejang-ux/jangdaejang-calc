/* 서버(Apps Script) 자동 배포(대표 2026-12-10 13:11 ⑥ '서버를 고칠 때마다 대표가 직접 배포·휴대폰 시험 버튼을 누르는 구조 개선', engine 47 문서 19장)
   어디서: GitHub Actions '서버 자동 배포'(.github/workflows/server-deploy.yml) — main 의 tools/agent-backend.gs 가 바뀌고 전체 시험이 통과했을 때만, 또는 수동 실행.
   하는 일(Apps Script API — 대표가 한 번 만든 자격 증명, 비밀값은 GitHub 환경 'jipyebo-ops' 에만):
     ① 자격 증명(GAS_CREDS = clasp 로그인 파일 .clasprc.json 내용) → 접근 토큰
     ② 지금 배포(GAS_DEPLOYMENT_ID)의 버전 번호 = 되돌릴 곳 · 지금 코드(HEAD) 보관
     ③ 프로젝트의 서버 파일 하나만 새 코드로 바꿈(appsscript.json·다른 파일 그대로). 서버 파일은 '장대장 공인중개사 제휴 — 구글 시트 + Apps Script 백엔드' 머리글로 찾음(다른 프로젝트에 잘못 올리지 않게)
     ④ 새 버전 만들기 → 같은 배포 ID 를 새 버전으로(웹 앱 주소 그대로)
     ⑤ 확인: 웹 앱 GET ?action=ping 이 새 SERVER_VERSION(배포가 매긴 번호 — 저장소 번호는 손으로 올리지 않음)을 돌려줄 때까지(최대 약 1분)
     ⑥ 실패하면 배포를 이전 버전으로, 코드(HEAD)도 이전 것으로 되돌리고 실패로 끝냄(이전 버전 유지)
   --rollback=N : 배포만 N 번 버전으로 되돌림(코드 안 바꿈) · --dry : 확인만(바꾸지 않음)
   로그에는 버전 번호·결과만(토큰·주소 열쇠 없음). */
'use strict';
const fs = require('fs'), path = require('path');
const API = 'https://script.googleapis.com/v1/projects/';
const MARK = '장대장 공인중개사 제휴 — 구글 시트 + Apps Script 백엔드';

/* clasp 공개 기본 OAuth 클라이언트(clasp 3.4.1 build/src/auth/oauth_client.js — 소스에 '공개된 값'이라고 적힌 값). 옛 전역 파일(V1: 맨 위 refresh_token 만)일 때만 씀 */
const CLASP_CLIENT = { id: '1072944905499-vm2v2i5dvn0a0d2o4ca36i1vge8cvbn0.apps.googleusercontent.com', secret: 'v6V3fKV_zWU7iw1DrpO1rknX' };
/** ~/.clasprc.json 읽기 — clasp 3.x(@google/clasp 3.4.1 file_credential_store.js): { tokens: { default: { client_id, client_secret, type:'authorized_user', refresh_token, access_token, expiry_date? } } }
    · clasp 2.x 프로젝트 파일(V1 local): { token: { refresh_token, … }, oauth2ClientSettings: { clientId, clientSecret } }
    · clasp 2.x 전역 파일(V1 global): { refresh_token, access_token, … } → clasp 기본 클라이언트 · 직접 { client_id, client_secret, refresh_token } */
function credsOf(raw) {
  let j; try { j = typeof raw === 'string' ? JSON.parse(String(raw).trim()) : raw; } catch (e) { return null; }
  if (!j || typeof j !== 'object') return null;
  const toks = j.tokens && typeof j.tokens === 'object' ? j.tokens : null;
  const t3 = toks ? ((toks.default && toks.default.refresh_token) ? toks.default : Object.values(toks).find(t => t && t.refresh_token)) : null;
  const c = t3 ? { id: t3.client_id, secret: t3.client_secret, refresh: t3.refresh_token }
    : j.token && j.oauth2ClientSettings ? { id: j.oauth2ClientSettings.clientId, secret: j.oauth2ClientSettings.clientSecret, refresh: j.token.refresh_token }
    : j.client_id ? { id: j.client_id, secret: j.client_secret, refresh: j.refresh_token }
    : j.refresh_token ? { id: CLASP_CLIENT.id, secret: CLASP_CLIENT.secret, refresh: j.refresh_token } : {};
  return c.id && c.secret && c.refresh ? c : null;
}
function versionOf(src) { const m = /const SERVER_VERSION = '(v\d+)'/.exec(String(src || '')); return m ? m[1] : ''; }
/* 12/26 대표 '불필요한 절차 다 고쳐' — PR 마다 SERVER_VERSION 을 손으로 올리던 일(충돌·번호 겹침의 원인)을 없앰.
   저장소의 SERVER_VERSION 은 기준 번호일 뿐이고, 운영 번호는 배포가 정함: max(저장소 번호, 운영 번호+1, 올라가 있는 코드 번호+1).
   '같은 코드인가'는 SERVER_VERSION 한 줄을 뺀 나머지로 비교해요(배포가 번호만 바꿔 올린 코드와 저장소 코드가 같으면 할 일 없음). */
const VER_RE = /const SERVER_VERSION = '(v\d+)'/;
function verNum(v) { const m = /^v(\d+)$/.exec(String(v || '')); return m ? +m[1] : 0; }
function stampVersion(src, v) { return String(src || '').replace(VER_RE, "const SERVER_VERSION = '" + v + "'"); }
function sameCode(a, b) { return stampVersion(a, 'v0') === stampVersion(b, 'v0'); }
function nextVersion(src, live, deployedSrc) { return 'v' + Math.max(verNum(versionOf(src)), verNum(live) + 1, verNum(versionOf(deployedSrc)) + 1); }
/** 프로젝트 파일 중 서버 파일 고르기 */
function pickFile(files, name) {
  const js = (files || []).filter(f => f.type === 'SERVER_JS');
  if (name) return js.find(f => f.name === name) || null;
  const hit = js.filter(f => String(f.source || '').indexOf(MARK) >= 0);
  return hit.length === 1 ? hit[0] : null;
}
function replaceFile(files, target, src) { return files.map(f => f.name === target.name && f.type === target.type ? Object.assign({}, f, { source: src }) : f); }

async function deploy(o) {
  const log = o.log || console.log, F = o.fetch, sleep = o.sleep || (ms => new Promise(r => setTimeout(r, ms)));
  const c = credsOf(o.creds);
  if (!c) throw new Error('creds');
  if (!/^[A-Za-z0-9_-]{20,}$/.test(o.scriptId || '') || !/^[A-Za-z0-9_-]{20,}$/.test(o.deploymentId || '')) throw new Error('ids');
  const tk = await F('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: c.id, client_secret: c.secret, refresh_token: c.refresh, grant_type: 'refresh_token' }).toString() });
  const tj = await tk.json().catch(() => ({}));
  if (!tk.ok || !tj.access_token) throw new Error('token:' + (tj.error || tk.status));
  const H = { Authorization: 'Bearer ' + tj.access_token, 'Content-Type': 'application/json' };
  const call = async (m, u, b) => { const r = await F(API + o.scriptId + u, { method: m, headers: H, body: b ? JSON.stringify(b) : undefined }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`${m} ${u.split('?')[0].replace(/\/[A-Za-z0-9_-]{20,}/g, '/…')} ${r.status} ${(j.error && j.error.status) || ''}`); return j; };
  const dep = await call('GET', '/deployments/' + o.deploymentId);
  const prev = dep.deploymentConfig && dep.deploymentConfig.versionNumber, web = ((dep.entryPoints || []).find(e => e.entryPointType === 'WEB_APP') || {}).webApp;
  const url = web && web.url;
  log(`지금 배포 버전: ${prev || '(HEAD)'}`);
  const ping = async () => { try { const r = await F(url + '?action=ping', { redirect: 'follow' }); const j = await r.json(); return j && j.ok ? String(j.v || '') : ''; } catch (e) { return ''; } };
  if (o.rollback) {
    await call('PUT', '/deployments/' + o.deploymentId, { deploymentConfig: { scriptId: o.scriptId, versionNumber: +o.rollback, manifestFileName: 'appsscript', description: `되돌리기 → ${o.rollback}` } });
    log(`배포를 ${o.rollback} 번 버전으로 되돌렸어요.`); return { ok: true, rolledBack: +o.rollback };
  }
  if (!versionOf(o.src)) throw new Error('no SERVER_VERSION in source');
  const cont = await call('GET', '/content');
  const tgt = pickFile(cont.files, o.fileName);
  if (!tgt) throw new Error('server file not found (머리글 확인 — GAS_FILE 로 파일 이름 지정 가능)');
  const live = url ? await ping() : '';
  if (sameCode(tgt.source, o.src) && versionOf(tgt.source) && live === versionOf(tgt.source)) { log(`이미 같은 코드가 배포돼 있어요(${live}) — 할 일 없음.`); return { ok: true, same: true, v: live }; }
  const want = nextVersion(o.src, live, tgt.source), src = stampVersion(o.src, want);   // 운영 번호는 배포가 매김(PR 이 손으로 올리지 않음)
  log(`프로젝트 서버 파일: ${tgt.name} · 지금 웹 앱 버전: ${live || '확인 안 됨'} · 저장소 기준 ${versionOf(o.src)} → 올릴 버전: ${want}`);
  if (o.dry) { log('확인만(--dry) — 바꾸지 않았어요.'); return { ok: true, dry: true, v: want }; }
  const oldFiles = cont.files;
  await call('PUT', '/content', { files: replaceFile(oldFiles, tgt, src) });
  let ver = 0;
  try {
    const v = await call('POST', '/versions', { description: `${want} ${String(o.sha || '').slice(0, 7)} 자동 배포(GitHub Actions)` });
    ver = v.versionNumber;
    await call('PUT', '/deployments/' + o.deploymentId, { deploymentConfig: { scriptId: o.scriptId, versionNumber: ver, manifestFileName: 'appsscript', description: `${want} ${String(o.sha || '').slice(0, 7)}` } });
    log(`새 버전 ${ver} 배포 — 확인 중…`);
    let got = '';
    for (let i = 0; i < (o.tries || 6) && got !== want; i++) { if (i) await sleep(o.wait || 10000); got = url ? await ping() : ''; }
    if (got !== want) throw new Error(`ping ${got || '응답 없음'} ≠ ${want}`);
    log(`확인 끝: 웹 앱이 ${want} 로 답해요(버전 ${ver}).`);
    if (o.smoke && url) {   // v109 배포 뒤 공개 조회 하나 더(값 없이 건수만 — 실패해도 배포는 그대로): 필지 자료를 법정동 코드 앞자리로 묻기가 되는지
      try { const r = await F(url + '?action=apiProbe', { redirect: 'follow' }); log('활용신청 자료 확인(apiProbe — 상태·칸 이름만): ' + JSON.stringify(await r.json()).slice(0, 1500)); } catch (e) { log('활용신청 자료 확인 건너뜀: ' + String(e.message).slice(0, 80)); }
      for (const pnu of ['1114010300', '11140']) {   // 법정동 10자리 · 시군구 5자리(대량 수집 parcel_bulk 가 쓰는 단위)
        try { const r = await F(url + '?action=landProbe&pnu=' + pnu + (pnu.length === 10 ? '&fresh=1' : ''), { redirect: 'follow' }); log(`필지 자료 확인(landProbe ${pnu} — 건수만): ` + JSON.stringify(await r.json()).slice(0, 900)); } catch (e) { log('필지 자료 확인 건너뜀: ' + String(e.message).slice(0, 80)); }
      }
    }
    return { ok: true, version: ver, prev, v: want };
  } catch (e) {
    log(`배포 확인 실패(${String(e.message).slice(0, 120)}) — 이전 버전으로 되돌려요.`);
    try { if (prev) await call('PUT', '/deployments/' + o.deploymentId, { deploymentConfig: { scriptId: o.scriptId, versionNumber: prev, manifestFileName: 'appsscript', description: `자동 되돌리기 → ${prev}` } }); } catch (x) { log('배포 되돌리기 실패 — 대표 확인 필요: Apps Script → 배포 관리에서 이전 버전 선택'); }
    try { await call('PUT', '/content', { files: oldFiles }); } catch (x) { log('코드(HEAD) 되돌리기 실패 — 정기 트리거가 새 코드로 돌 수 있어요'); }
    throw new Error('rolled back');
  }
}
/** 배포 ID 를 따로 넣지 않으면 화면이 부르는 웹 앱 주소(assets/agents.js — 이미 공개된 값)의 /macros/s/<배포 ID>/exec 에서 읽음(대표 설정 하나 줄임) */
function depFromSite(root) { try { const m = /script\.google\.com\/macros\/s\/([A-Za-z0-9_-]{20,})\/exec/.exec(fs.readFileSync(path.join(root, 'assets', 'agents.js'), 'utf8')); return m ? m[1] : ''; } catch (e) { return ''; } }
module.exports = { depFromSite, credsOf, versionOf, verNum, stampVersion, sameCode, nextVersion, pickFile, replaceFile, deploy, MARK };
if (require.main === module) {
  const a = {}; process.argv.slice(2).forEach(x => { const m = /^--([a-z]+)(?:=(.*))?$/.exec(x); if (m) a[m[1]] = m[2] == null ? true : m[2]; });
  const ROOT = path.join(__dirname, '..');
  deploy({ fetch: globalThis.fetch, creds: process.env.GAS_CREDS || '', scriptId: process.env.GAS_SCRIPT_ID || '', deploymentId: process.env.GAS_DEPLOYMENT_ID || depFromSite(ROOT), fileName: process.env.GAS_FILE || '',
    src: fs.readFileSync(path.join(ROOT, 'tools', 'agent-backend.gs'), 'utf8'), sha: process.env.GITHUB_SHA || '', rollback: a.rollback || 0, dry: !!a.dry, smoke: true })
    .then(r => { if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- 서버 자동 배포: ${r.same ? '이미 최신' : r.dry ? '확인만' : r.rolledBack ? '버전 ' + r.rolledBack + ' 로 되돌림' : '버전 ' + r.version + '(' + r.v + ') 배포·확인 끝'}\n`); })
    .catch(e => { console.log('서버 자동 배포 실패: ' + String(e && e.message || e).slice(0, 200)); if (process.env.GITHUB_STEP_SUMMARY) try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '- 서버 자동 배포 실패 — 이전 버전 유지: ' + String(e.message).slice(0, 120) + '\n'); } catch (x) {} process.exitCode = 1; });
}
