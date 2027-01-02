/* 회원 탈퇴 — 서버가 끝까지 지우는지(대표 2026-12-31, calc #1009 독립 검증 반례 4가지) — 실행: node tools/withdraw-test.js
   구글 서버(agent-backend.gs)는 가짜 시트·드라이브 위에서, 대화 기록 서버(worker)는 가짜 저장소 위에서 실제 코드를 그대로 돌림. 바깥 서버에는 접속하지 않음. */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), Mod = require('module');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const check = (n, c, x) => { if (c) pass++; else { fail++; console.log('  실패:', n, x !== undefined ? JSON.stringify(x).slice(0, 700) : ''); } };
const GS = read('tools/agent-backend.gs');

function world() {
  const head = read('tools/auth-test.js'), cut = head.slice(0, head.indexOf('\nconst rows = [];'));
  const names = [...new Set([...GS.matchAll(/^const .*?\b(SH_[A-Z0-9]+) *= *'/gm)].flatMap(m => [...m[0].matchAll(/\b(SH_[A-Z0-9]+)/g)].map(x => x[1])))];
  const more = cut.replace("globalThis.__T = { UC, SC, ALC, KAKAO_REDIRECTS, cleanUserData };", "globalThis.__T = { UC, SC, ALC, KAKAO_REDIRECTS, cleanUserData, wdStores, SPC, SPH, HTC, HTH, OH, DPAH, DPBH, MVAH, BLH, LDKH, CSRH, wdIds, DPPH, MVPC, CSPC, wdAudit, wdAlert, wdTick, wdFind, WDC, chatUid, hashOf, uKey, cmUid, csUid, dpUid, mvUid, ptUid, baUid, CMPC, CMVC, CSRMC, CSMC, DPC, BRAC, BC, LDLC, LDAC, JGC, JGH, jgMemId };")
    .replace("getSheets: () => Object.values(sheets)", "getSheets: () => Object.entries(sheets).map(([n, s]) => Object.assign(s, { getName: () => n }))")
    .replace("setProperty: (k, v) => { props[k] = v; } })", "setProperty: (k, v) => { props[k] = v; }, getProperties: () => Object.assign({}, props), deleteProperty: k => { if (W.failProp && W.failProp(k)) throw new Error('속성 오류'); delete props[k]; } })");
  const W = { failProp: null }, files = {}, mails = [];
  const H = new Function('require', '__dirname', 'W', more + '\n;return { post, ctx, T, R, sheets, props, calls, makeSheet, setUser: u => { kakaoUser = u; } };')(require, path.join(ROOT, 'tools'), W);
  H.ctx.ACCT_FROM_MS = 0; H.ctx.console = { log() {} };
  H.ctx.DriveApp = { getFileById(id) { const f = files[id]; if (!f || f.erased || f.noPerm || W.authDown) throw new Error('No item with the given ID could be found, or you do not have permission to access it.'); return { setTrashed(v) { if (f.fail) throw new Error('Service error: Drive'); f.trashed = v; } }; } };
  const folder = id => ({ getId: () => id, createFile(b) { if (W.mk === 'fail') throw new Error('드라이브 오류'); const f = 'UP' + Object.keys(files).length; files[f] = { name: b.name, dir: id }; if (W.mk === 'lost') throw new Error('응답 없음'); return { getId: () => f }; }, getFiles() { const L = Object.keys(files).filter(f => files[f].dir === id && !files[f].erased && !files[f].trashed); return { hasNext: () => L.length > 0, next: () => { const f = L.shift(); return { getId: () => f }; } }; }, getFilesByName(n) { if (W.dirDown) throw new Error('폴더 오류'); const L = Object.keys(files).filter(f => files[f].name === n && files[f].dir === id && !files[f].erased && !files[f].trashed && !files[f].noPerm); return { hasNext: () => L.length > 0, next: () => { const f = L.shift(); return { getId: () => f }; } }; } });
  H.ctx.Utilities.base64Decode = x => Array.from(Buffer.from(x, 'base64')); H.ctx.DriveApp.createFolder = n => folder('DIR_' + n); H.ctx.DriveApp.getFolderById = id => { if (!id) throw new Error('없음'); return folder(id); }; H.ctx.Utilities.newBlob = (bytes, type, name) => ({ bytes, type, name });
  H.ctx.ScriptApp = { getOAuthToken: () => 'TOKEN' }; const uf = H.ctx.UrlFetchApp.fetch;
  H.ctx.UrlFetchApp.fetch = (u, o) => { const send = (c, j) => ({ getResponseCode: () => c, getContentText: () => JSON.stringify(j || {}) }), m = /googleapis\.com\/drive\/v3\/files\/([^?]+)/.exec(u);
    if (/drive\/v3\/about/.test(u)) return send(W.api403 || W.authDown ? 403 : 200);
    if (m && o.method === 'get') { const f = files[m[1]]; return send(W.api403 ? 403 : !f || f.erased || f.noPerm ? 404 : 200); }
    if (m) { const f = files[m[1]]; if (o.method !== 'delete' || o.headers.Authorization !== 'Bearer TOKEN') throw new Error('잘못된 요청'); if (W.api403) return send(403); if (!f || f.erased) return send(404); if (f.fail) return send(500); f.erased = true; return send(204); }
    if (/\/hist\/gone$/.test(u)) { if (!W.worker) throw new Error('못 닿음'); return send(200, W.worker(JSON.parse(o.payload))); } return uf(u, o); };
  H.ctx.MailApp.sendEmail = (a, b, c) => mails.push([a, b, c]); H.ctx.MailApp.getRemainingDailyQuota = () => 100;
  H.ctx.Utilities.computeHmacSha256Signature = (s, k) => Array.from(require('crypto').createHmac('sha256', String(k)).update(String(s)).digest()).map(b => b > 127 ? b - 256 : b);
  return Object.assign(H, { W, files, mails, names });
}
const KID = 4012345678, OID = 5099999999;
/* 회원 자료가 있는 모든 표에 두 사람(탈퇴할 사람·다른 회원) 줄을 채움 */
function fill(H) {
  const login = () => H.post({ action: 'kakaoLogin', code: 'abcDEF1234567890_-xyz', redirectUri: H.R });
  const a1 = login(), a2 = login(); H.setUser({ id: OID, kakao_account: { profile: { nickname: '다른회원' } } }); const o = login(); H.setUser({ id: KID, kakao_account: { profile: { nickname: '장대장' } } });
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  H.post({ action: 'userSave', s: a1.s, data: { homes: [], cs: { v: 'v1', at: today, asst: '', chat: today } } });
  for (const id of [KID, OID]) { const k = H.T.uKey(id); H.T.wdStores(k).forEach((t, i) => {
    if (t.n === '회원' || t.n === '세션') return;
    const sh = H.sheets[t.n] || (H.sheets[t.n] = H.makeSheet()); if (!sh.rows.length) sh.appendRow(Array.from({ length: 48 }, (_, j) => '머리' + j));
    const r = Array.from({ length: 48 }, () => ''); if (t.c !== 0) r[0] = 'R' + i + '_' + id; r[t.c] = t.id; (t.blank || []).forEach(c => { if (c !== t.c) r[c] = '개인정보' + id; });
    (t.file || []).forEach(c => { const f = 'F' + i + '_' + id; H.files[f] = { trashed: false }; r[c] = f; }); sh.appendRow(r); }); }
  return { a1, a2, o };
}
const left = (H, id) => H.T.wdStores(H.T.uKey(id)).map(t => [t.n, H.T.wdFind(t).length]).filter(x => x[1]);
const photos = (H, id) => Object.entries(H.files).filter(([f, x]) => f.endsWith('_' + id) && !x.erased).length;
const wd = H => (H.sheets['탈퇴처리'] ? H.sheets['탈퇴처리'].rows.slice(1) : []);
const age = (H, min) => wd(H).forEach(r => { r[H.T.WDC['시작']] = new Date(Date.now() - min * 60e3); if (r[H.T.WDC['마지막']]) r[H.T.WDC['마지막']] = new Date(Date.now() - 6 * 60e3); });
const TT = 'T'.repeat(32);
const queue = (H, id) => (H.sheets['사진삭제대기'] ? H.sheets['사진삭제대기'].rows.slice(1) : []).filter(r => (id === undefined || r[1] === id) && r[4] !== '삭제됨');
const jobs = (H, L) => L.map(u => (typeof u === 'string' ? { u, at: +new Date((wd(H).find(r => r[H.T.WDC['카카오id']]) || [0, 0])[1]) } : u));   // 해시만 주면 지금 탈퇴의 시각을 붙임
const sync = (H, gone) => H.post(gone ? { action: 'wkGone', code: TT, gone: jobs(H, gone) } : { action: 'wkSync', code: TT });
const failOnce = (sh, op, when) => { const f = sh[op]; let n = 0; sh[op] = function (...a) { if (!n && (!when || when(a))) { n = 1; throw new Error('시트 오류'); } return f.apply(this, a); }; };

(async () => {
  /* ① 정상 흐름 */
  { const H = world(), S = fill(H); H.props.AI_TEST_TOKEN = TT; H.props.KAKAO_ADMIN_KEY = 'A';
    check('시작 전: 두 회원 자료가 표마다 있음', left(H, KID).length >= 28 && photos(H, KID) >= 4, left(H, KID).length);
    const before = left(H, OID), r = H.post({ action: 'userDelete', s: S.a1.s });
    check('탈퇴: 모든 표에서 지움 · 사진은 영구 삭제(휴지통에도 없음)', r.ok && left(H, KID).length === 0 && photos(H, KID) === 0, [r, left(H, KID)]);
    check('아직 완료라고 하지 않음(대화 기록 서버 답·10분 뒤 확인 전)', r.done === false && r.checking === true && r.left === 0, r);
    check('모든 기기 로그인 무효(다른 기기 포함)', ['userLoad', 'chatAuth', 'userSave'].every(a => [S.a1, S.a2].every(x => H.post({ action: a, s: x.s, data: {} }).code === 'auth')));
    check('다른 회원은 그대로', H.post({ action: 'userLoad', s: S.o.s }).ok && JSON.stringify(left(H, OID)) === JSON.stringify(before) && photos(H, OID) >= 4);
    check('같은 요청이 다시 와도 오류 아님(응답 유실)', H.post({ action: 'userDelete', s: S.a1.s }).ok === true && wd(H).length === 1);
    let q = sync(H); const u = H.T.chatUid(H.T.uKey(KID)); check('대화 기록 서버에 지울 회원 해시만 넘김(회원번호 없음)', q.ok && q.gone.length === 1 && q.gone[0].u === u && q.gone[0].at === +new Date(wd(H)[0][1]) && !JSON.stringify(q).includes(String(KID)), q);
    check('지우는 중 재가입은 잠시 막음', /지우는 중/.test(H.post({ action: 'kakaoLogin', code: 'abcDEF1234567890_-xyz', redirectUri: H.R }).err || ''));
    sync(H, ['f'.repeat(32), 'x', { u, at: 12345 }, { u }]); check('엉뚱한 해시·다른 탈퇴(시각이 다름)의 답은 무시', wd(H)[0][H.T.WDC['상태']] === '진행' && /대화/.test(wd(H)[0][H.T.WDC['남은곳']]));
    sync(H, [u]); check('답이 와도 10분 전이면 진행 중', wd(H)[0][H.T.WDC['상태']] === '진행');
    /* 처리 중이던 저장이 뒤늦게 들어옴 */
    const t = H.T.wdStores(H.T.uKey(KID)).find(x => x.n === '커뮤니티글'), late = Array.from({ length: 48 }, () => ''); late[0] = 'LATE'; late[t.c] = t.id; t.blank.forEach(c => { late[c] = '뒤늦은 글'; }); H.sheets['커뮤니티글'].appendRow(late);
    age(H, 11); sync(H); const z = wd(H)[0];
    check('10분 뒤 확인에서 뒤늦게 들어온 것도 지우고 완료 · 회원번호와 세션 표시를 지움', z[H.T.WDC['상태']] === '완료' && z[H.T.WDC['카카오id']] === '' && z[H.T.WDC['세션해시']] === '' && left(H, KID).length === 0, [z, left(H, KID)]);
    check('완료 뒤 어느 시트에도 회원번호가 없음', !JSON.stringify(Object.values(H.sheets).map(s => s.rows)).includes('k' + KID));
    check('완료 뒤 다시 가입 가능', H.post({ action: 'kakaoLogin', code: 'abcDEF1234567890_-xyz', redirectUri: H.R }).ok === true);
    wd(H)[0][H.T.WDC['끝남']] = new Date(Date.now() - 31 * 864e5); H.T.wdTick(1); check('처리 기록도 30일 뒤 지움', wd(H).length === 0); }
  /* 시작 줄을 못 적으면 아무것도 지우지 않음 */
  { const H = world(), S = fill(H), b = left(H, KID).length; H.sheets['탈퇴처리'] = H.makeSheet(); H.sheets['탈퇴처리'].appendRow(['x']); failOnce(H.sheets['탈퇴처리'], 'appendRow');
    const r = H.post({ action: 'userDelete', s: S.a1.s }); check('시작을 못 적으면 오류 · 아무것도 안 지움 · 다시 누를 수 있음', r.ok === false && left(H, KID).length === b && H.post({ action: 'userDelete', s: S.a1.s }).ok, r); }
  /* 반례 1: 세션 줄 삭제 실패 */
  { const H = world(), S = fill(H); H.props.AI_TEST_TOKEN = TT; const sh = H.sheets['세션'], f = sh.deleteRow; sh.deleteRow = () => { throw new Error('시트 오류'); };
    const r = H.post({ action: 'userDelete', s: S.a1.s }); check('반례 1: 세션 줄이 남아도 모든 기기 로그인은 막힘', r.ok && r.left > 0 && H.post({ action: 'userLoad', s: S.a2.s }).code === 'auth', r);
    check('반례 1: 다시 눌러도 인증 오류가 아님', H.post({ action: 'userDelete', s: S.a1.s }).ok === true); sh.deleteRow = f; age(H, 11); sync(H, [H.T.chatUid(H.T.uKey(KID))]);
    check('반례 1: 사용자가 없어도 서버가 이어서 완료', wd(H)[0][H.T.WDC['상태']] === '완료' && left(H, KID).length === 0, [wd(H)[0], left(H, KID)]); }
  /* 반례 2: 드라이브 사진 삭제 실패 */
  { const H = world(), S = fill(H); H.props.AI_TEST_TOKEN = TT; Object.keys(H.files).filter(f => f.endsWith('_' + KID)).forEach(f => { H.files[f].fail = 1; });
    const r = H.post({ action: 'userDelete', s: S.a1.s }); check('반례 2: 사진이 남으면 완료가 아니고 파일 번호를 잃지 않음', r.done === false && r.checking && queue(H, wd(H)[0][0]).length === photos(H, KID) && photos(H, KID) >= 4, [r, H.props]);
    age(H, 11); sync(H, [H.T.chatUid(H.T.uKey(KID))]); check('반례 2: 계속 실패하면 계속 진행 중', wd(H)[0][H.T.WDC['상태']] === '진행' && /사진/.test(wd(H)[0][H.T.WDC['남은곳']]));
    Object.values(H.files).forEach(f => { f.fail = 0; }); age(H, 11); sync(H); check('반례 2: 드라이브가 돌아오면 사진까지 지우고 완료', photos(H, KID) === 0 && H.sheets['사진삭제대기'].rows.length === 1 && wd(H)[0][H.T.WDC['상태']] === '완료', wd(H)[0]);
    check('반례 2: 다른 회원 사진은 그대로', photos(H, OID) >= 4); }
  /* 반례 3: 상담방 열람 기록 삭제 실패 */
  { const H = world(), S = fill(H); H.props.AI_TEST_TOKEN = TT; const C = H.T.CSRMC, rm = H.sheets['상담채팅방'].rows.find(r => r[C['회원']] === H.T.csUid(H.T.uKey(KID))); rm[C['id']] = 'ROOM1';
    for (const [n, col] of [['상담채팅', H.T.CSMC['방id']], ['상담채팅열람', 1]]) { const sh = H.sheets[n] = H.makeSheet(); sh.appendRow(['머리']); for (const id of ['ROOM1', 'ROOM2']) { const r = Array.from({ length: 12 }, () => ''); r[0] = 'x' + id; r[col] = id; sh.appendRow(r); } }
    const V = H.sheets['상담채팅열람'], f = V.deleteRow; V.deleteRow = () => { throw new Error('시트 오류'); };
    const r = H.post({ action: 'userDelete', s: S.a1.s }); check('반례 3: 열람 기록이 남으면 방 줄도 남겨 다시 찾을 수 있음', r.done === false && r.left > 0 && H.sheets['상담채팅방'].rows.some(x => x[C['id']] === 'ROOM1'), r);
    V.deleteRow = f; age(H, 11); sync(H, [H.T.chatUid(H.T.uKey(KID))]); check('반례 3: 다음에 열람 기록까지 지움 · 다른 방은 그대로', wd(H)[0][H.T.WDC['상태']] === '완료' && V.rows.length === 2 && V.rows[1][1] === 'ROOM2' && H.sheets['상담채팅'].rows.length === 2, [wd(H)[0], V.rows]); }
  /* 모든 표에서 한 번씩 실패 */
  { const base = world(); const names = [...new Set(base.T.wdStores('k1').map(t => t.n))]; let bad = [];
    for (const n of names) for (const op of ['deleteRow', 'getRange']) { const H = world(), S = fill(H); H.props.AI_TEST_TOKEN = TT; failOnce(H.sheets[n], op); const r = H.post({ action: 'userDelete', s: S.a1.s }); if (!r.ok && !wd(H).length) { bad.push([n, op, 'start', r.err]); continue; }
      const clean = left(H, KID).length === 0; if (r.ok && !clean && r.left === 0) bad.push([n, op, '남았는데 0', left(H, KID)]);
      age(H, 11); sync(H, [H.T.chatUid(H.T.uKey(KID))]); age(H, 11); sync(H); if (wd(H)[0][H.T.WDC['상태']] !== '완료' || left(H, KID).length || photos(H, KID)) bad.push([n, op, wd(H)[0][H.T.WDC['남은곳']], left(H, KID), photos(H, KID)]); }
    check(`표 ${names.length}곳 × 줄 지우기·칸 비우기 실패: 모두 서버가 이어서 끝냄`, !bad.length, bad); }
  /* 자동결제 열쇠 */
  { const H = world(), S = fill(H), k = H.T.uKey(KID); H.props.AI_TEST_TOKEN = TT; const dp = H.sheets['동네파트너'].rows.find(r => r[H.T.DPC['회원']] === H.T.dpUid(k)), key = 'BK_DP_' + dp[0], key2 = 'BK_BR_' + H.T.baUid(k); H.props[key] = '{}'; H.props[key2] = '{}'; H.W.failProp = x => x === key;
    const r = H.post({ action: 'userDelete', s: S.a1.s }); check('결제 열쇠를 못 지우면 완료가 아님', r.left > 0 && !(key2 in H.props) && key in H.props, r); H.W.failProp = null; age(H, 11); sync(H, [H.T.chatUid(k)]); check('다음에 결제 열쇠까지 지움', !(key in H.props) && wd(H)[0][H.T.WDC['상태']] === '완료', wd(H)[0]); }
  /* 지킴이: 무료는 멈추고 연락처 지움, 결제한 것·다른 회원 것은 그대로 */
  { const H = world(), S = fill(H), J = H.T.JGC, sh = H.sheets['지킴이'] = H.makeSheet(); sh.appendRow(H.T.JGH); const row = (id, kind, k) => { const r = H.T.JGH.map(() => ''); r[J['id']] = id; r[J['상품']] = kind; r[J['상태']] = '지켜보는 중'; r[J['이메일']] = 'sealed'; r[J['이메일가림']] = 'a***'; r[J['휴대폰']] = 'sealed'; r[J['회원']] = H.T.jgMemId(H.T.uKey(k)); sh.appendRow(r); };
    row('G1', 'free', KID); row('G2', 'm6', KID); row('G3', 'free', OID); H.post({ action: 'userDelete', s: S.a1.s }); const g = i => sh.rows.find(r => r[J['id']] === i);
    check('지킴이: 무료는 멈추고 연락처 지움 · 결제한 것과 다른 회원은 그대로', g('G1')[J['상태']] === '중지' && !g('G1')[J['이메일']] && !g('G1')[J['휴대폰']] && !g('G1')[J['이메일가림']] && g('G2')[J['이메일']] === 'sealed' && g('G2')[J['상태']] === '지켜보는 중' && g('G3')[J['이메일']] === 'sealed', sh.rows); }
  /* 하루 넘게 못 끝냄 → 운영자 메일(회원 정보 없음) */
  { const H = world(), S = fill(H); H.post({ action: 'userDelete', s: S.a1.s }); check('하루 전에는 메일 없음', H.T.wdAlert() === 0); age(H, 25 * 60); H.T.wdAlert(); const m = JSON.stringify(H.mails); check('하루 넘으면 운영자 메일: 건수·남은 곳만', /1건/.test(m) && /대화/.test(m) && !m.includes(String(KID)), m); }
  /* 휴지통까지만 가고 영구 삭제 권한이 없으면(Drive API 꺼짐) 완료가 아님 */
  { const H = world(), S = fill(H), u = H.T.chatUid(H.T.uKey(KID)); H.props.AI_TEST_TOKEN = TT; H.W.api403 = 1; H.post({ action: 'userDelete', s: S.a1.s }); age(H, 11); sync(H, [u]);
    check('휴지통에만 있으면 완료가 아님', Object.values(H.files).filter(f => f.trashed && !f.erased).length >= 4 && wd(H)[0][H.T.WDC['남은곳']] === '사진' && !!wd(H)[0][H.T.WDC['카카오id']], wd(H)[0]);
    H.W.api403 = 0; age(H, 11); sync(H); check('영구 삭제가 되면 완료 · 다른 회원 파일은 그대로', photos(H, KID) === 0 && photos(H, OID) >= 4 && wd(H)[0][H.T.WDC['상태']] === '완료'); }
  /* 구글이 '없음 또는 권한 없음'이라고 답함: 계정 자체가 막힌 때는 지운 것으로 보지 않음 */
  { const H = world(), S = fill(H), u = H.T.chatUid(H.T.uKey(KID)); H.props.AI_TEST_TOKEN = TT; H.W.authDown = 1; H.post({ action: 'userDelete', s: S.a1.s }); age(H, 11); sync(H, [u]); const z = wd(H)[0];
    check('권한이 막혀 파일이 안 보이는 때: 완료가 아니고 파일 번호를 보존', photos(H, KID) >= 4 && z[H.T.WDC['남은곳']] === '사진' && queue(H, z[0]).length === photos(H, KID), z); H.W.authDown = 0; age(H, 11); sync(H); check('권한이 돌아오면 지우고 완료', photos(H, KID) === 0 && wd(H)[0][H.T.WDC['상태']] === '완료', wd(H)[0]);
    /* 파일 하나만 안 보임(계정은 정상): 404 만으로 지웠다고 하지 않음 */
    for (const how of ['noPerm', 'erased']) { const H2 = world(), S2 = fill(H2), mine = Object.keys(H2.files).filter(f => f.endsWith('_' + KID)); H2.props.AI_TEST_TOKEN = TT; mine.forEach(f => { H2.files[f][how] = true; }); const go = () => { age(H2, 11); sync(H2, [H2.T.chatUid(H2.T.uKey(KID))]); };
      H2.post({ action: 'userDelete', s: S2.a1.s }); go(); go(); const id = wd(H2)[0][0]; check(`지운 증거 없이 안 보이는 파일(${how}): 완료가 아니고 번호 보존`, wd(H2)[0][H2.T.WDC['남은곳']] === '사진' && queue(H2, id).length === mine.length, wd(H2)[0]);
      age(H2, 25 * 60); H2.T.wdAlert(); const m = H2.mails.pop(); check('운영자에게 파일 번호로 확인 부탁(회원 정보 없음)', mine.every(f => m[2].includes(f)) && !m[2].includes('k' + KID), m);
      H2.post({ action: 'wdFileOk', code: TT, fid: 'OTHER' }); H2.post({ action: 'wdFileOk', fid: mine[0] }); go(); check('엉뚱한 번호·토큰 없는 확인은 통하지 않음', wd(H2)[0][H2.T.WDC['상태']] === '진행'); mine.forEach(f => H2.post({ action: 'wdFileOk', code: TT, fid: f })); go(); check('운영자가 확인하면 완료 · 적어 둔 것도 지움', wd(H2)[0][H2.T.WDC['상태']] === '완료' && H2.sheets['사진삭제대기'].rows.length === 1, [wd(H2)[0], H2.sheets['사진삭제대기'].rows]); }
    /* 답을 못 받음: 지워졌는지(lost) 보내지도 못했는지(pre) 알 수 없음 → 둘 다 완료하지 않고 운영자 확인. 거절(deny)도 같음 (ChatGPT QA 12/31) */
    for (const w of ['lost', 'pre', 'deny']) { const H3 = world(), S3 = fill(H3); H3.props.AI_TEST_TOKEN = TT; const uf = H3.ctx.UrlFetchApp.fetch; let on = 1; H3.ctx.UrlFetchApp.fetch = (x, o) => { if (on && o.method === 'delete') { const f = H3.files[/files\/([^?]+)/.exec(x)[1]]; if (w === 'lost') { uf(x, o); throw new Error('응답 없음'); } f.noPerm = true; if (w === 'pre') throw new Error('보내기 전 끊김'); return { getResponseCode: () => 403, getContentText: () => '' }; } return uf(x, o); };
      H3.post({ action: 'userDelete', s: S3.a1.s }); on = 0; const go = () => { age(H3, 11); sync(H3, [H3.T.chatUid(H3.T.uKey(KID))]); }; go(); go(); const n = photos(H3, KID); check(`영구 삭제를 확인하지 못함(${w}): 완료하지 않고 번호 보존`, wd(H3)[0][H3.T.WDC['상태']] === '진행' && wd(H3)[0][H3.T.WDC['남은곳']] === '사진' && queue(H3).length >= 4 && queue(H3).every(r => r[4] === '확인필요') && (w === 'lost' ? n === 0 : n >= 4), [wd(H3)[0], queue(H3)]);
      if (w !== 'lost') { Object.values(H3.files).forEach(f => { f.noPerm = false; }); go(); check(`권한이 돌아오면 실제로 지우고 완료(${w})`, photos(H3, KID) === 0 && wd(H3)[0][H3.T.WDC['상태']] === '완료', wd(H3)[0]); } } }
  /* 탈퇴와 상관없는 사진: 대기 목록이 아무리 길어도 번호를 잃지 않음 · 못 적으면 원래 칸에 그대로 */
  for (const [n, fail] of [[199, 0], [200, 0], [600, 0], [0, 1]]) { const H = world(); fill(H); const T = H.T, V = H.sheets['커뮤니티인증'], q = H.sheets['사진삭제대기'] = H.makeSheet(); q.appendRow(['파일번호', '탈퇴', '시각', '마지막', '상태', '회원']); for (let i = 0; i < n; i++) q.appendRow(['OLD' + i, '', new Date(), new Date(), '확인필요']);
    const rows = V.rows.slice(1), CD = require('vm').isContext(H.ctx) ? require('vm').runInContext('Date', H.ctx) : Date, old = new CD(Date.now() - 15 * 864e5); rows.forEach((r, i) => { r[T.CMVC['상태']] = '대기'; r[T.CMVC['시각']] = old; r[T.CMVC['파일']] = 'NP' + i; H.files['NP' + i] = { noPerm: true }; }); if (fail) failOnce(q, 'appendRow');
    const k = H.ctx.cmVerifyCleanup(), lost = rows.filter((r, i) => r[T.CMVC['파일']] !== 'NP' + i && !queue(H).some(x => x[0] === 'NP' + i)).length; check(`검토 안 된 사진 정리(대기 ${n}개${fail ? ' · 적기 실패 1번' : ''}): 어느 파일 번호도 잃지 않음`, lost === 0 && k === rows.length - fail && (!fail || rows[0][T.CMVC['파일']] === 'NP0'), [k, lost, queue(H).slice(-2)]);
    if (n === 600) { q.rows.slice(1).forEach(r => { r[2] = new Date(Date.now() - 2 * 864e5); }); H.T.wdAlert(); const m = H.mails.pop(); check('탈퇴가 없어도 오래 못 지운 사진은 운영자에게 알림', m && /사진 60\d개/.test(m[1]), m); } }
  /* 분양 상담 철회: 증빙·알림·지우기의 모든 쓰기를 한 번씩 실패 */
  { let bad = []; for (let n = 1; n <= 12; n++) { const H = world(), S = fill(H), L = H.T.LDLC, A = H.T.LDAC, u = H.T.chatUid(H.T.uKey(KID)); H.props.AI_TEST_TOKEN = TT; const adv = H.sheets['분양리드광고주'].rows.find(r => r[A['회원']] === H.T.csUid(H.T.uKey(OID))); adv[A['알림메일']] = 'adv@example.com';
      const row = H.sheets['분양리드'].rows.find(r => r[L['회원']] === H.T.csUid(H.T.uKey(KID))); row[L['광고주id']] = adv[A['id']]; row[L['id']] = 'LD1'; const K = H.sheets['분양리드동의'] = H.makeSheet(); K.appendRow(['머리']); let c = 0; const boom = f => function (...a) { if (++c === n) throw new Error('쓰기 오류'); return f.apply(this, a); };
      K.appendRow = boom(K.appendRow); const g = H.sheets['분양리드'].getRange; H.sheets['분양리드'].getRange = function (...a) { const r = g.apply(this, a); r.setValue = boom(r.setValue); return r; };
      H.post({ action: 'userDelete', s: S.a1.s }); for (let i = 0; i < 4; i++) { age(H, 11); sync(H, [u]); } const ev = K.rows.filter(r => r[1] === 'LD1').map(r => r[8]).sort().join(), mails = H.mails.filter(m => m[0] === 'adv@example.com').length;
      if (ev.replace(/,?철회 알림/, '') !== '철회' || mails !== 1 || row[L['연락처']] || !row[L['철회']] || wd(H)[0][H.T.WDC['상태']] !== '완료') bad.push([n, ev, mails, row[L['연락처']], row[L['철회']], wd(H)[0]]); }
    check('분양 상담: 어느 쓰기가 실패해도 철회 증빙 1건 · 광고주 메일 1통 · 연락처 지움 뒤 완료', !bad.length, bad.slice(0, 3)); }
  /* 처리 장부 자체의 쓰기 실패: 몇 번째 쓰기가 실패해도 '완료인데 번호가 남은 줄'도 '번호 없는 진행 줄'도 없음 */
  { let bad = []; for (const when of ['앞', '뒤']) for (let n = 1; n <= 8; n++) { const H = world(), S = fill(H), u = H.T.chatUid(H.T.uKey(KID)); H.props.AI_TEST_TOKEN = TT; const sh = H.sheets['탈퇴처리'] = H.makeSheet(); sh.appendRow(['머리']); let c = 0;
      const boom = f => function (...a) { if (++c === n) { if (when === '뒤') f.apply(this, a); throw new Error('장부 오류'); } return f.apply(this, a); }; sh.appendRow = boom(sh.appendRow); const g = sh.getRange; sh.getRange = function (...a) { const r = g.apply(this, a); r.setValues = boom(r.setValues); r.setValue = boom(r.setValue); return r; };
      const inv = () => wd(H).filter(r => (r[H.T.WDC['상태']] === '완료') !== (r[H.T.WDC['카카오id']] === '')).length; let r = H.post({ action: 'userDelete', s: S.a1.s }); if (inv()) bad.push([when, n, '시작', wd(H)]); if (!r.ok) r = H.post({ action: 'userDelete', s: S.a1.s });
      for (let i = 0; i < 5; i++) { age(H, 11); sync(H, [u]); if (inv()) bad.push([when, n, i, wd(H)]); } if (!r.ok || wd(H).some(x => x[H.T.WDC['상태']] !== '완료') || !wd(H).length || left(H, KID).length || JSON.stringify(wd(H)).includes('k' + KID)) bad.push([when, n, '끝', r, wd(H)]); }
    check('처리 장부의 1~8번째 쓰기가 실패(또는 쓰고 나서 응답 유실)해도 끝까지 가고 회원번호가 남지 않음', !bad.length, bad.slice(0, 3)); }
  /* 옛 판에서 '완료'인데 번호가 남은 줄도 다시 처리 */
  { const H = world(), S = fill(H); H.props.AI_TEST_TOKEN = TT; H.post({ action: 'userDelete', s: S.a1.s }); wd(H)[0][H.T.WDC['상태']] = '완료'; age(H, 11); sync(H, [H.T.chatUid(H.T.uKey(KID))]); check("'완료'라고 적혔어도 번호가 남아 있으면 이어서 처리", wd(H)[0][H.T.WDC['카카오id']] === '' && H.post({ action: 'userLoad', s: S.a2.s }).code === 'auth'); }
  /* 분양 광고주에게 '연락처를 지워 달라'는 메일이 실패 */
  { const H = world(), S = fill(H), L = H.T.LDLC, A = H.T.LDAC; H.props.AI_TEST_TOKEN = TT; const adv = H.sheets['분양리드광고주'].rows.find(r => r[A['회원']] === H.T.csUid(H.T.uKey(OID))); adv[A['알림메일']] = 'adv@example.com'; const x = H.sheets['분양리드'].rows.find(r => r[L['회원']] === H.T.csUid(H.T.uKey(KID))); x[L['광고주id']] = adv[A['id']];
    const f = H.ctx.MailApp.sendEmail; H.ctx.MailApp.sendEmail = () => { throw new Error('메일 한도'); }; const r = H.post({ action: 'userDelete', s: S.a1.s }); check('광고주에게 못 알렸으면 완료가 아님(연락처는 지움)', r.left > 0 && /분양상담/.test(wd(H)[0][H.T.WDC['남은곳']]) && x[L['연락처']] === '', [r, wd(H)[0]]);
    H.ctx.MailApp.sendEmail = f; age(H, 11); sync(H, [H.T.chatUid(H.T.uKey(KID))]); check('다시 보내고 완료 · 한 번만', H.mails.filter(m => m[0] === 'adv@example.com').length === 1 && wd(H)[0][H.T.WDC['상태']] === '완료', [H.mails, wd(H)[0]]); }
  /* 예전 탈퇴자 점검: 세기만 */
  { const H = world(), S = fill(H), k = H.T.uKey(KID); H.props.AI_TEST_TOKEN = TT; const C = H.sheets['상담채팅'] = H.makeSheet(); C.appendRow(['머리']); const cr = Array.from({ length: 12 }, () => ''); cr[0] = 'M1'; cr[H.T.CSMC['방id']] = '없는방'; C.appendRow(cr);
    H.files.LOST = {}; H.files.USED = {}; H.props.CM_VERIFY_FOLDER = 'FD'; const vt = H.T.wdStores(k).find(t => t.n === '커뮤니티인증'); H.sheets['커뮤니티인증'].rows.find(r => r[vt.c] === H.T.cmUid(H.T.uKey(OID)))[vt.file[0]] = 'USED'; H.ctx.DriveApp.getFolderById = () => { const L = ['LOST', 'USED']; return { getFiles: () => ({ hasNext: () => L.length > 0, next: () => { const i = L.shift(); return { getId: () => i }; } }) }; };
    check('점검: 회원이 모두 살아 있으면 의심 줄 0', Object.keys(H.T.wdAudit().rows).length === 0, H.T.wdAudit()); H.sheets['회원'].rows.splice(H.sheets['회원'].rows.findIndex(r => r[0] === k), 1); const snap = JSON.stringify([H.sheets, H.files]), a = H.post({ action: 'wdAudit', code: TT });
    check('점검: 표마다 의심 줄 수(같은 줄은 한 번) · 부모 없는 줄 · 가리키는 곳 없는 사진 · 법정 보관은 따로 · 못 세는 곳을 밝힘', a.ok && Object.keys(a.rows).length >= 22 && Object.values(a.rows).every(n => n >= 1 && n <= 2) && a.child['상담채팅'].lost === 1 && a.child['상담채팅'].gone === 0 && a.files['실거주 인증 사진'] === 1 && a.keep['하트내역'] >= 1 && a.unknown.length >= 3, a);
    check('점검: 아무것도 바꾸지 않음 · 회원 정보 없음 · 토큰 없으면 거절', JSON.stringify([H.sheets, H.files]) === snap && !/개인정보|4012345678|k40/.test(JSON.stringify(a)) && H.post({ action: 'wdAudit' }).ok === false); check('점검은 저절로 돌지 않음', !/wdAudit/.test(GS.slice(GS.indexOf('function alertsDaily()'), GS.indexOf('\n}\n', GS.indexOf('function alertsDaily()')))) && (GS.match(/wdAudit(?=[()])/g) || []).length <= 3); void S; }
  /* 부모 줄이 남아 있어도 그 회원이 떠났으면 딸린 자료를 셈 (ChatGPT QA 12/31) */
  { const H = world(), S = fill(H), T = H.T, k = T.uKey(KID); H.props.AI_TEST_TOKEN = TT; const idOf = (n, uid, c) => H.sheets[n].rows.slice(1).find(r => r.includes(uid))[c], add = (n, rows) => { const sh = H.sheets[n] = H.makeSheet(); sh.appendRow(['머리']); rows.forEach(r => sh.appendRow(r)); }, row = (c, v) => { const r = Array.from({ length: 24 }, () => ''); r[0] = 'x'; r[c] = v; return r; };
    const rm = u => idOf('상담채팅방', T.csUid(T.uKey(u)), T.CSRMC['id']), ax = u => idOf('알림구독', T.uKey(u), 0), dp = u => idOf('동네파트너', T.dpUid(T.uKey(u)), T.DPC['id']); H.sheets['알림구독'].rows.slice(1).forEach((r, i) => { r[0] = 'AX' + i; });
    add('상담채팅', [rm(KID), rm(KID), rm(OID), '없는방'].map(v => row(T.CSMC['방id'], v))); add('알림기록', [ax(KID), ax(KID), ax(OID), '없음'].map(v => row(1, v))); add('동네한마디', [dp(KID), dp(OID), '없음'].map(v => row(T.DPPH.indexOf('파트너'), v))); add('프로도구로고', [row(0, dp(KID)), row(0, dp(OID))]);
    const g = a => ['상담채팅', '알림기록', '동네한마디', '프로도구로고'].map(n => (a.child[n] ? a.child[n].gone + '/' + a.child[n].lost : '-')).join(' '); check('딸린 자료: 모두 회원이면 부모 없는 것만', g(T.wdAudit()) === '0/1 0/1 0/1 -', T.wdAudit().child);
    H.sheets['회원'].rows.splice(H.sheets['회원'].rows.findIndex(r => r[0] === k), 1); const snap = JSON.stringify(H.sheets), a = H.post({ action: 'wdAudit', code: TT }); check('딸린 자료: 전 회원 것 / 부모 없는 것을 나눠 셈 · 지금 회원 것은 빼고 · 바꾸지 않음', g(a) === '2/1 2/1 1/1 1/0' && JSON.stringify(H.sheets) === snap, a.child);
    const W2 = world(), S2 = fill(W2), PR = W2.sheets['상담전문가'].rows.slice(1).find(r => r.includes(W2.T.csUid(k))), R2 = W2.sheets['상담채팅방'].rows.slice(1).find(r => r.includes(W2.T.csUid(T.uKey(OID)))); R2[T.CSRMC['전문가id']] = PR[T.CSPC['id']]; W2.sheets['회원'].rows.splice(W2.sheets['회원'].rows.findIndex(r => r[0] === k), 1); const M2 = W2.sheets['상담채팅'] = W2.makeSheet(); M2.appendRow(['머리']); M2.appendRow(row(T.CSMC['방id'], R2[T.CSRMC['id']]));
    const a2 = W2.T.wdAudit().child; check('상담방: 전문가 쪽이 탈퇴한 방과 그 메시지도 셈', a2['상담채팅'].gone === 1 && a2['상담채팅방(질문한 분은 회원)'].gone === 1, a2);
    R2[T.CSRMC['전문가id']] = '없는전문가'; const a3 = W2.T.wdAudit().child; check('상담방: 전문가 줄이 없으면 알 수 없음으로 따로', a3['상담채팅'].unknown === 1 && a3['상담채팅'].gone === 0 && a3['상담채팅방(질문한 분은 회원)'].unknown === 1, a3); void S; void S2; }
  /* 사진 조사: 올리는중 줄은 파일이 아님 · 같은 파일을 두 번 세지 않음 */
  for (const [how, mk, wait, loose] of [['정상 올리기', '', 0, 0], ['만들기 실패', 'fail', 0, 0], ['만든 뒤 답 유실', 'lost', 0, 1], ['찾았지만 못 지움', 'lost', 1, 0]]) { const H = world(), S = fill(H); H.ctx.cmGate = () => {}; H.ctx.cmLimit = () => {}; H.ctx.cmNotify = () => {}; H.W.mk = mk; H.post({ action: 'cmVerify', s: S.a1.s, pid: 'a|11680|청담동|합성단지', img: 'data:image/jpeg;base64,' + Buffer.alloc(3000, 65).toString('base64') }); H.W.mk = '';
    if (wait) { const f = Object.keys(H.files).find(x => /^UP/.test(x)); H.W.api403 = 1; queue(H).forEach(r => { r[2] = new Date(Date.now() - 11 * 60e3); }); H.T.wdTick(1); void f; } const a = H.T.wdAudit().files; check('사진 조사 · ' + how, (a['삭제 대기 중인 사진'] || 0) === wait && (a['실거주 인증 사진'] || 0) === loose, [a, queue(H)]); }
  /* 법으로 남기는 기록과 지울 자료를 구분 · 딸린 표 · 회원과 이을 수 없는 표 · 대화 조사용 해시 */
  { const H = world(), S = fill(H), k = H.T.uKey(KID), T = H.T, y = n => { const d = new Date(); d.setFullYear(d.getFullYear() - n); return d; }; H.props.AI_TEST_TOKEN = TT; H.props.PUSH_TOKEN = 'P'.repeat(30); const add = (n, head, L) => { const sh = H.sheets[n] = H.makeSheet(); sh.appendRow(head); L.forEach(o => sh.appendRow(head.map(h => (h in o ? o[h] : '')))); };
    const dp = u => H.sheets['동네파트너'].rows.slice(1).find(r => r.includes(T.dpUid(T.uKey(u))))[T.DPC['id']];
    add('단건결제', T.SPH, [{ '회원': T.csUid(k), '시각': y(1) }, { '회원': T.mvUid(k), '시각': y(6) }, { '회원': T.csUid(T.uKey(OID)), '시각': y(6) }, { '회원': '', '시각': y(1) }]);
    add('하트내역', T.HTH, [{ '회원': '', '시각': y(7) }, { '회원': '탈퇴', '시각': y(7) }, { '회원': '', '시각': y(1) }]);
    add('동네파트너결제', T.DPBH, [{ '시각': y(6), '파트너': dp(KID) }, { '시각': y(1), '파트너': dp(OID) }, { '시각': y(1), '파트너': '없는번호' }]); add('동네파트너동의', T.DPAH, [{ '시각': y(1), '파트너': dp(KID), '회원': T.dpUid(k) }]);
    add('상담신고', T.CSRH, [{ '시각': y(2), '신고자': T.csUid(k) }]); add('분양리드동의', T.LDKH, [{ '시각': y(2), '회원': T.csUid(k) }]); add('새로생긴표', ['가', '나'], [{ '가': 1 }, { '가': 2 }]);
    add('지킴이', T.JGH, [{ '회원': T.jgMemId(k), '상품': 'free', '이메일': 'x' }, { '회원': T.jgMemId(k), '상품': 'jg12', '생성시각': y(1), '이메일': 'x' }, { '회원': T.jgMemId(k), '상품': 'free' }]); add('주문', T.OH, [{ '연락처': 'enc' }, {}]);
    const a0 = T.wdAudit().law; check('보관 구분: 회원이 있으면 이어지지 않는 줄 0(이미 끊긴 줄만 따로)', a0['단건결제'].n === 0 && a0['단건결제'].blank === 1 && !a0['지킴이'] && a0['동네파트너결제'].n === 0 && a0['동네파트너결제'].lost === 1, a0);
    H.sheets['회원'].rows.splice(H.sheets['회원'].rows.findIndex(r => r[0] === k), 1); const snap = JSON.stringify(H.sheets), a = H.post({ action: 'wdAudit', code: TT }), L = a.law;
    check('보관 구분: 결제 5년 · 기간 지난 줄은 따로 · 유료 지킴이는 보관, 무료 연락처는 지울 자료', L['단건결제'].n === 2 && L['단건결제'].over === 1 && L['단건결제'].yr === 5 && L['지킴이'].n === 1 && L['무료 지킴이 연락처(지울 자료)'].n === 1 && a.noMember['주문'].n === 1, a);
    check('회원 칸이 이미 빈 오래된 결제 기록도 기간이 지났다고 셈', L['하트내역'].blank === 3 && L['하트내역'].blankOver === 2, L['하트내역']);
    check('파트너 번호로 이어진 결제 기록 · 동의 기록은 약관대로 지울 자료 · 신고 1년 · 기간이 안 정해진 것은 그렇게 밝힘', L['동네파트너결제'].n === 1 && L['동네파트너결제'].over === 1 && L['동네파트너결제'].lost === 1 && a.rows['동네파트너동의'] === 1 && L['상담신고'].yr === 1 && L['상담신고'].over === 1 && L['분양리드동의'].yr === null && L['분양리드동의'].over === null, a);
    const seen = new Set([a.rows, a.child, a.keep, a.law, a.noLink].flatMap(o => Object.keys(o))); check('처음 보는 표도 빠뜨리지 않고 회원과 이을 수 없는 표로 밝힘', a.noLink['새로생긴표'] === 2 && Object.keys(H.sheets).filter(n => H.sheets[n].rows.length > 1).every(n => seen.has(n) || ['회원', '세션', '탈퇴처리', '사진삭제대기'].includes(n)), Object.keys(H.sheets).filter(n => !seen.has(n)));
    const c = H.post({ action: 'wdChatLive', tok: H.props.PUSH_TOKEN }); check('대화 조사용 회원 해시: 서버끼리의 열쇠로만', c.ok && c.live.length === 1 && c.live[0] === T.chatUid(T.uKey(OID)) && !/k?40\d{8}/.test(JSON.stringify(c)) && JSON.stringify(H.sheets) === snap, c);
    check('시험 토큰·빈 토큰으로는 회원 해시를 받을 수 없음', [{ code: TT }, { tok: TT }, {}, { code: H.props.PUSH_TOKEN }].every(x => { const r = H.post(Object.assign({ action: 'wdChatLive' }, x)); return r.ok === false && !r.live; })); void S; }
  /* 탈퇴 전에 지우기를 기다리던 사진도 그 사람의 탈퇴에 묶임 · 다른 회원 것은 막지 않음 (ChatGPT QA 12/31) */
  { let n = 0; const bad = []; for (let i = GS.indexOf('cmTrash('); i >= 0; i = GS.indexOf('cmTrash(', i + 1)) { let d = 0, two = false, j = i + 7; for (; j < GS.length; j++) { const c = GS[j]; if ('(['.includes(c)) d++; if (')]'.includes(c) && --d === 0) break; if (c === ',' && d === 1) two = true; } n++; if (!two) bad.push(GS.slice(i, j + 1)); } check('사진을 지우는 곳마다 주인을 넘김', n >= 14 && !bad.length, bad); }
  for (const how of ['기간 지난 정리', '운영자 거절', '동네 한마디 지우기', '이사 보험증권', '전문가 증빙']) for (const same of [1, 0]) { const H = world(), S = fill(H), T = H.T, own = T.uKey(same ? KID : OID), CD = require('vm').isContext(H.ctx) ? require('vm').runInContext('Date', H.ctx) : Date; H.props.AI_TEST_TOKEN = TT; H.files.PX = { noPerm: true };
    const V = H.sheets['커뮤니티인증'].rows.slice(1), row = (n, uid) => H.sheets[n].rows.slice(1).find(r => r.includes(uid));
    if (how === '기간 지난 정리') { const r = row('커뮤니티인증', T.cmUid(own)); r[T.CMVC['상태']] = '대기'; r[T.CMVC['시각']] = new CD(Date.now() - 15 * 864e5); r[T.CMVC['파일']] = 'PX'; H.ctx.cmVerifyCleanup(); check(how + ': 원래 칸은 비었고 대기 목록에 주인과 함께 있음', r[T.CMVC['파일']] === '' && queue(H).some(x => x[0] === 'PX' && x[5] === T.cmUid(own)), queue(H)); }
    if (how === '운영자 거절') { const r = row('커뮤니티인증', T.cmUid(own)); r[T.CMVC['상태']] = '대기'; r[T.CMVC['id']] = 'CV1'; r[T.CMVC['파일']] = 'PX'; H.ctx.cmAdminNeed = () => {}; H.ctx.cmAdminVerify({ id: 'CV1', op: 'no' }); }
    if (how === '동네 한마디 지우기') { const p = row('동네파트너', T.dpUid(own)); H.sheets['동네한마디'] = H.sheets['동네한마디'] || H.makeSheet(); const P = H.sheets['동네한마디']; if (!P.rows.length) P.appendRow(T.DPPH); P.appendRow(T.DPPH.map(h => ({ id: 'POST', '파트너': p[T.DPC['id']], '사진': 'PX' }[h] || ''))); H.ctx.dpErasePost({ row: P.rows.length, r: P.rows[P.rows.length - 1].slice() }, '본인 삭제'); }
    if (how === '이사 보험증권') { const r = row('이사업체', T.mvUid(own)); r[T.MVPC['보험파일']] = 'PX'; H.ctx.mvEnd(H.ctx.mvAll().find(p => p.uh === T.mvUid(own)), '해지'); }
    if (how === '전문가 증빙') { const r = row('상담전문가', T.csUid(own)); r[T.CSPC['증빙사진']] = 'PX'; H.ctx.cmTrash('PX', r[T.CSPC['회원']]); r[T.CSPC['증빙사진']] = ''; }
    const q = queue(H).find(x => x[0] === 'PX'); check(`${how}: 지우기 전 주인을 적어 둠`, q && T.wdIds(own).includes(q[5]) && !String(q[5]).includes(String(KID)), q);
    H.post({ action: 'userDelete', s: S.a1.s }); const go = () => { age(H, 11); sync(H, [T.chatUid(T.uKey(KID))]); }; go(); go();
    if (same) { check(`${how}: 전부터 기다리던 사진이 남아 있으면 탈퇴 완료가 아님`, wd(H)[0][T.WDC['상태']] === '진행' && wd(H)[0][T.WDC['남은곳']] === '사진', wd(H)[0]); H.files.PX.noPerm = false; go(); check(`${how}: 실제로 지운 뒤 완료 · 주인 표시도 지움`, H.files.PX.erased && wd(H)[0][T.WDC['상태']] === '완료' && !JSON.stringify(H.sheets['사진삭제대기'].rows).includes('PX'), [wd(H)[0], H.sheets['사진삭제대기'].rows]); }
    else check(`${how}: 다른 회원의 대기 사진은 이 탈퇴를 막지 않고 그대로 남음`, wd(H)[0][T.WDC['상태']] === '완료' && queue(H).some(x => x[0] === 'PX' && x[1] === ''), [wd(H)[0], queue(H)]); void V; }
  { const H = world(), S = fill(H), T = H.T, id = u => H.sheets['동네파트너'].rows.slice(1).find(r => r.includes(T.dpUid(T.uKey(u))))[T.DPC['id']]; const P = H.sheets['프로도구로고'] = H.makeSheet(); P.appendRow(['파트너', '로고', '고친시각']); P.appendRow([id(KID), '내 로고', '']); P.appendRow([id(OID), '남의 로고', '']); H.post({ action: 'userDelete', s: S.a1.s }); check('예전 프로도구 로고도 지움(다른 사무소 것은 그대로)', P.rows.length === 2 && P.rows[1][1] === '남의 로고', P.rows); }
  /* 올리는 도중 끊겨 표에 안 적힌 사진도 주인을 알고 지움 (ChatGPT QA 12/31) */
  { const n = (GS.match(/\.createFile\(/g) || []).length; check('회원 사진은 fileNew 로만 만듦(새 createFile 이 생기면 여기서 막힘: 공통 1 + 운영 보고서 2 + 고객 제보 캡처 1)', n === 4 && (GS.match(/return fileNew\(|= fileNew\(/g) || []).length === 4, n); }
  { const img = 'data:image/jpeg;base64,' + Buffer.alloc(3000, 65).toString('base64'), up = (H, s) => H.post({ action: 'cmVerify', s, pid: 'a|11680|청담동|합성단지', img }), made = H => Object.keys(H.files).filter(f => /^UP/.test(f) && !H.files[f].erased), ready = H => { H.ctx.cmGate = () => {}; H.ctx.cmLimit = () => {}; H.ctx.cmNotify = () => {}; H.props.AI_TEST_TOKEN = TT; };
    const later = (H, m) => { queue(H).forEach(r => { r[2] = new Date(Date.now() - m * 60e3); }); };
    { const H = world(), S = fill(H); ready(H); const r = up(H, S.a1.s), V = H.sheets['커뮤니티인증'].rows, last = V[V.length - 1]; check('올리기 정상: 파일 1 · 표에 적힘', r.ok && made(H).length === 1 && last[H.T.CMVC['파일']] === made(H)[0], [r, made(H)]);
      H.T.wdTick(1); check('10분 전에는 건드리지 않음', made(H).length === 1 && queue(H).length === 1); later(H, 11); H.T.wdTick(1); check('10분 뒤: 표에 잘 적힌 사진은 그대로 두고 올리는중 표시만 끝냄', made(H).length === 1 && queue(H).length === 0, queue(H)); }
    for (const [how, set, files] of [['표에 적기 실패', H => failOnce(H.sheets['커뮤니티인증'], 'appendRow'), 1], ['만들었는데 답을 못 받음', H => { H.W.mk = 'lost'; }, 1], ['만들기 실패', H => { H.W.mk = 'fail'; }, 0], ['시작을 못 적음', H => { const q = H.sheets['사진삭제대기'] = H.makeSheet(); q.appendRow(['파일번호', '탈퇴', '시각', '마지막', '상태', '회원']); failOnce(q, 'appendRow'); }, 0]]) {
      { const H = world(), S = fill(H); ready(H); set(H); const r = up(H, S.a1.s); check(`${how}: 오류 · 파일 ${files}`, r.ok === false && made(H).length === files, [r, made(H)]); H.W.mk = ''; const T = H.T, go = () => { age(H, 11); sync(H, [T.chatUid(T.uKey(KID))]); };
        H.files.KEEP = { name: 'x' }; H.W.dirDown = 1; H.post({ action: 'userDelete', s: S.a1.s }); later(H, 11); go(); if (how !== '시작을 못 적음') check(`${how}: 폴더를 열 수 없으면 완료가 아님`, wd(H)[0][T.WDC['상태']] === '진행' && wd(H)[0][T.WDC['남은곳']] === '사진', wd(H)[0]); H.W.dirDown = 0; go();
        check(`${how}: 탈퇴하면 그 파일까지 지우고 완료`, made(H).length === 0 && wd(H)[0][T.WDC['상태']] === '완료' && !H.files.KEEP.erased && H.sheets['사진삭제대기'].rows.length === 1, [made(H), wd(H)[0], H.sheets['사진삭제대기'].rows]); }
      { const H = world(), S = fill(H); ready(H); set(H); up(H, S.o.s); H.W.mk = ''; H.post({ action: 'userDelete', s: S.a1.s }); age(H, 11); sync(H, [H.T.chatUid(H.T.uKey(KID))]); check(`${how}: 다른 회원의 올리기는 탈퇴를 막지 않음`, wd(H)[0][H.T.WDC['상태']] === '완료', wd(H)[0]); later(H, 11); H.T.wdTick(1); check(`${how}: 탈퇴하지 않아도 10분 뒤 버려진 파일을 지움`, made(H).length === 0 && queue(H).length === 0, [made(H), queue(H)]); } }
    /* 올리다 끊긴 파일을 찾았는데 영구 삭제가 안 됨: 이름이 아니라 파일 번호로 끝까지 (ChatGPT QA 12/31) — 휴지통에 간 파일은 이름으로 다시 찾을 수 없음 */
    for (const code of [403, 500, 0]) for (const pre of [0, 1]) { const H = world(), S = fill(H), T = H.T; ready(H); H.W.mk = 'lost'; up(H, S.a1.s); H.W.mk = ''; const f = made(H)[0], uf = H.ctx.UrlFetchApp.fetch; let on = 1; H.ctx.UrlFetchApp.fetch = (x, o) => { if (on && o.method === 'delete' && x.includes('/' + f + '?')) { if (!code) throw new Error('응답 없음'); return { getResponseCode: () => code, getContentText: () => '' }; } return uf(x, o); }; const go = () => { age(H, 11); sync(H, [T.chatUid(T.uKey(KID))]); };
      later(H, 11); if (pre) H.T.wdTick(1); H.post({ action: 'userDelete', s: S.a1.s }); go(); go(); const nm = `올리다 끊긴 파일 · 영구 삭제 ${code || '응답 없음'} · ${pre ? '정리가 먼저' : '탈퇴 때 처음'}`; check(nm + ': 휴지통에 남아 있으면 완료가 아니고 파일 번호를 보존', H.files[f].trashed && !H.files[f].erased && wd(H)[0][T.WDC['상태']] === '진행' && queue(H).some(r => r[0] === f), [wd(H)[0], queue(H)]);
      on = 0; go(); check(nm + ': 풀리면 실제로 지우고 완료', H.files[f].erased && wd(H)[0][T.WDC['상태']] === '완료', wd(H)[0]); }
    { const H = world(), S = fill(H), T = H.T; ready(H); H.W.mk = 'lost'; up(H, S.a1.s); H.W.mk = ''; later(H, 11); failOnce(H.sheets['사진삭제대기'], 'appendRow', a => /^UP/.test(a[0][0])); H.T.wdTick(1); check('찾은 파일 번호를 못 적으면 지우지 않고 올리는중 줄을 남김', made(H).length === 1 && !H.files[made(H)[0]].trashed && queue(H).length === 1, queue(H)); H.T.wdTick(1); check('다음에 적고 지움', made(H).length === 0 && queue(H).length === 0, queue(H)); void T; }
    /* 그 사이 폴더가 새로 만들어져 설정이 바뀜: 처음 만든 폴더에서 찾음 (ChatGPT QA 1/1) */
    for (const [nm, key, make, uid] of [['실거주 인증', 'CM_VERIFY_FOLDER', (H, w, i) => H.post({ action: 'cmVerify', s: i.s, pid: 'a|11680|청담동|합성단지', img }), 'cmUid'], ['동네 파트너', 'DP_PHOTO_FOLDER', (H, w) => H.ctx.dpSavePhoto(img, 'DPI', w), 'dpUid'], ['이사업체', 'MV_FILE_FOLDER', (H, w) => H.ctx.mvSaveFile(img, w), 'mvUid'], ['전문가', 'CS_PROOF_FOLDER', (H, w) => H.ctx.csProofSave('jpeg', img.split(',')[1], 'CP' + w, w), 'csUid']]) for (const swap of [0, 1]) { const H = world(), S = fill(H), T = H.T; ready(H); H.W.mk = 'lost'; try { make(H, T[uid](T.uKey(KID)), S.a1); } catch (e) {} H.W.mk = ''; const old = H.props[key], a = made(H)[0];
      if (swap) { const g = H.ctx.DriveApp.getFolderById; let n = 0; H.ctx.DriveApp.getFolderById = id => { if (id === old && !n++) throw new Error('일시 오류'); return g(id); }; const c = H.ctx.DriveApp.createFolder; H.ctx.DriveApp.createFolder = x => c(x + '_새'); } make(H, T[uid](T.uKey(OID)), S.o); const b = made(H).find(f => f !== a), D = H.sheets['사진삭제대기'].rows; check(`${nm}: 폴더 ${swap ? '바뀜' : '그대로'}`, a && b && (H.props[key] !== old) === !!swap && (!swap || H.props[key + '_OLD_' + old]), [old, H.props[key]]);
      H.sheets['커뮤니티인증'].rows.slice(1).find(r => r[T.CMVC['회원']] === T.cmUid(T.uKey(OID)))[T.CMVC['파일']] = b;   // B 의 사진은 표에 적힌 정상 사진
      H.W.dirDown = 1; H.post({ action: 'userDelete', s: S.a1.s }); later(H, 11); const go = () => { age(H, 11); sync(H, [T.chatUid(T.uKey(KID))]); }; go(); check(`${nm}: 처음 폴더를 못 열면 진행 중`, wd(H)[0][T.WDC['상태']] === '진행', wd(H)[0]); H.W.dirDown = 0; go(); check(`${nm}: 처음 만든 폴더의 사진을 지우고 완료 · 다른 회원 사진은 그대로`, H.files[a].erased && !H.files[b].erased && !H.files[b].trashed && wd(H)[0][T.WDC['상태']] === '완료', [H.files[a], H.files[b], wd(H)[0], D]); }
    /* 나머지 세 곳(동네 파트너 · 이사업체 · 전문가)도 같은 함수: 표에 안 적힌 채 끝남 */
    for (const [nm, make, uid] of [['동네 파트너', (H, w) => H.ctx.dpSavePhoto(img, 'DPI', w), 'dpUid'], ['이사업체', (H, w) => H.ctx.mvSaveFile(img, w), 'mvUid'], ['전문가', (H, w) => H.ctx.csProofSave('jpeg', img.split(',')[1], 'CP' + w, w), 'csUid']]) { const H = world(), S = fill(H), T = H.T; ready(H); make(H, T[uid](T.uKey(KID))); make(H, T[uid](T.uKey(OID))); check(`${nm}: 주인 없이는 올릴 수 없음`, (() => { try { make(H, ''); return false; } catch (e) { return made(H).length === 2; } })());
      H.post({ action: 'userDelete', s: S.a1.s }); age(H, 11); sync(H, [T.chatUid(T.uKey(KID))]); check(`${nm}: 신청이 저장되지 않은 사진도 탈퇴 때 지움 · 남의 것은 그대로`, made(H).length === 1 && wd(H)[0][T.WDC['상태']] === '완료', [made(H), wd(H)[0]]); } }
  /* 사진 조사: 폴더가 바뀌어도 예전 폴더의 사진을 셈 · 못 열면 밝힘 (ChatGPT QA 1/1) */
  { const H = world(), S = fill(H); H.ctx.cmGate = () => {}; H.ctx.cmLimit = () => {}; H.ctx.cmNotify = () => {}; const up = s => H.post({ action: 'cmVerify', s, pid: 'a|11680|청담동|합성단지', img: 'data:image/jpeg;base64,' + Buffer.alloc(3000, 65).toString('base64') }); H.W.mk = 'lost'; up(S.a1.s); H.W.mk = ''; const old = H.props.CM_VERIFY_FOLDER, g = H.ctx.DriveApp.getFolderById, c = H.ctx.DriveApp.createFolder; let n = 0;
    H.ctx.DriveApp.getFolderById = id => { if (id === old && !n++) throw new Error('일시 오류'); return g(id); }; H.ctx.DriveApp.createFolder = x => c(x + '_새'); up(S.o.s); const N = '실거주 인증 사진', a = H.T.wdAudit(); check('폴더가 바뀐 뒤에도 예전 폴더의 연결 없는 사진 1개를 한 번만 셈 · 새 폴더의 정상 사진은 빼고', H.props.CM_VERIFY_FOLDER !== old && a.files[N] === 1 && !a.unknown.some(x => /열지 못함/.test(x)), a.files);
    H.ctx.DriveApp.getFolderById = id => { if (id === old) throw new Error('권한 없음'); return g(id); }; const z = H.T.wdAudit(); check('예전 폴더를 못 열면 0이라고 하지 않고 밝힘', !z.files[N] && z.unknown.some(x => x === N + ' 폴더 1곳(열지 못함)') && Object.keys(z.files).some(x => /확인이 끝나지 않은/.test(x)), z); }
  for (const n of [49, 50, 51, 300]) { const H = world(); fill(H); const g = H.ctx.DriveApp.getFolderById, c = H.ctx.DriveApp.createFolder; let i = 0, bad = ''; H.ctx.DriveApp.createFolder = x => c(x + '_' + i++); H.ctx.DriveApp.getFolderById = id => { if (id === bad) { bad = ''; throw new Error('일시 오류'); } return g(id); };
    H.files.OLDPIC = { dir: H.ctx.cmFolder().getId(), name: 'x' }; for (let k = 0; k < n; k++) { bad = H.props.CM_VERIFY_FOLDER; H.ctx.cmFolder(); } const a = H.T.wdAudit(); check(`폴더가 ${n}번 바뀌어도 맨 처음 폴더의 사진을 셈`, i === n + 1 && a.files['실거주 인증 사진'] === 1 && !a.unknown.some(x => /열지 못함/.test(x)), [i, a.files]);
    H.props.CM_VERIFY_FOLDER_OLD = JSON.stringify(['DIR_옛방식', H.files.OLDPIC.dir]); H.files.OLD2 = { dir: 'DIR_옛방식', name: 'y' }; check(`예전 방식으로 적힌 폴더도 함께(${n}번) · 겹쳐도 한 번만`, H.T.wdAudit().files['실거주 인증 사진'] === 2); }
  /* 새 시트가 생겼는데 이 표에 없으면 여기서 막힘 */
  { const H = world(), have = new Set(H.T.wdStores('k1').map(t => t.n));
    const KEEP = { '단건결제': '법정 결제 기록', '브리핑자동결제': '법정 결제 기록(열쇠는 지움)', '구매고객체험': '주문에 딸린 기록', '사진삭제대기': '이 기능(trsAdopt)', '분양리드동의': '동의 증빙(해시)', '예측임장모임': '다시 만들 때 비움', '알림신청': 'pushUserGone', '공용발송기록': 'pushUserGone(7일 뒤 삭제)', '탈퇴처리': '이 기능', '지킴이': '무료는 지킴이 단계가 멈춤 · 유료는 산 기간까지' }, ALIAS = { MVLH: '이사견적', MVPH: '이사업체' };
    const found = []; for (const m of GS.matchAll(/const [^\n]*?(\w+H) *= *(\[[^\]]*\])/g)) if (/'회원'|'카카오id'/.test(m[2])) { const line = GS.slice(GS.lastIndexOf('\n', m.index) + 1, GS.indexOf('\n', m.index)); found.push([m[1], line]); }
    const sheetOf = h => { if (ALIAS[h]) return ALIAS[h]; const m = GS.match(new RegExp("uSheet\\((SH_\\w+), " + h + "\\)")) || GS.match(new RegExp("(SH_\\w+) *= *'[^']*', *" + h + "\\b")) || GS.match(new RegExp("\\[(SH_\\w+)\\]: *" + h + "\\b")) || GS.match(new RegExp("(SH_\\w+), *" + h + "\\b")); if (!m) return h; const v = GS.match(new RegExp("\\b" + m[1] + " *= *'([^']+)'")); return v ? v[1] : h; };
    const miss = found.map(x => sheetOf(x[0])).filter(n => !have.has(n) && !KEEP[n]);
    check(`회원 칸이 있는 시트 ${found.length}곳이 모두 지울 표이거나 남기는 까닭이 적혀 있음`, found.length >= 25 && !miss.length, miss); }

  /* 반례 4: 대화 기록 서버 — 다른 기기의 기억된 인증으로 다시 저장 */
  if (typeof Mod.register === 'function') {
    Mod.register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'cloudflare:workers') return { url: 'data:text/javascript,' + encodeURIComponent('export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }'), shortCircuit: true }; return n(s, c); }`));
    const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'wd-')); for (const f of ['chatstore.js', 'sha256.js']) fs.writeFileSync(path.join(TMP, f.replace('.js', '.mjs')), read('worker/src/' + f).replace(/from '\.\/([a-z0-9.]+)\.js'/g, "from './$1.mjs'"));
    const CS = await import(path.join(TMP, 'chatstore.mjs')), CS2 = await import(path.join(TMP, 'chatstore.mjs') + '?2');   // 다른 위치의 서버(기억이 따로)
    const DOS = {}, mk = () => { let T = null, al = null; const R = r => ({ toArray: () => r }), exec = (q, ...p) => { q = q.replace(/\s+/g, ' ');
        if (/^CREATE/.test(q)) { T = T || { m: new Map(), meta: new Map() }; return R([]); } if (/^INSERT INTO msgs/.test(q)) { T.m.set(p[0], { id: p[0], at: p[1], role: p[2], text: p[3], card: p[4], seq: p[5] }); return R([]); } if (/^INSERT INTO meta/.test(q)) { T.meta.set(p[0], p[1]); return R([]); }
        if (/^SELECT v FROM meta/.test(q)) return R(T.meta.has(p[0]) ? [{ v: T.meta.get(p[0]) }] : []); if (/COUNT/.test(q)) return R([{ n: T.m.size }]); if (/^DELETE/.test(q)) return R([]); if (/^SELECT id/.test(q)) return R([...T.m.values()].filter(r => r.seq > p[0])); throw new Error(q); };
      const o = new CS.ChatStore({ storage: { sql: { exec }, transactionSync: f => f(), getAlarm: async () => al, setAlarm: async t => { al = t; }, deleteAlarm: async () => { al = null; }, deleteAll: async () => { if (o.boom) throw new Error('저장소 오류'); T = null; } } }, {}); o.n = () => (T ? T.m.size : 0); o.al = () => al; return o; };
    const env = { GAS_URL: 'https://gas.test', CHATS: { idFromName: n => n, get: n => (DOS[n] = DOS[n] || mk()) } }, H = world(), S = fill(H); H.props.AI_TEST_TOKEN = TT; let asked = 0;
    globalThis.fetch = async (u, o) => { asked++; return new Response(JSON.stringify(H.post(JSON.parse(o.body)))); };
    const msg = i => ({ id: 'm' + i, at: Date.now(), role: 'u', text: '글' + i }), uh = H.T.chatUid(H.T.uKey(KID)), D = () => DOS['chat|' + uh];
    const a = await CS.histOp(env, 'push', { s: S.a1.s, msgs: [msg(1)] }), b = await CS2.histOp(env, 'push', { s: S.a2.s, msgs: [msg(2)] }); check('탈퇴 전: 두 기기 모두 저장됨', a.status === 200 && b.status === 200 && D().n() === 2, [a, b]);
    await CS.histOp(env, 'wipe', { s: S.a1.s }); await CS2.histOp(env, 'push', { s: S.a2.s, msgs: [msg(3)] }); H.post({ action: 'userDelete', s: S.a1.s });
    const c = await CS2.histOp(env, 'push', { s: S.a2.s, msgs: [msg(4)] }), c2 = await CS2.histOp(env, 'pull', { s: S.a2.s, since: 0 }); check('두 서버의 알림이 끊긴 때에도 탈퇴 접수 뒤에는 다른 기기의 저장·받기가 바로 막힘(로그인을 기억하지 않음)', c.status === 401 && c2.status === 401 && !c2.body.msgs, [c, c2]);
    { const f = globalThis.fetch; CS2.authCacheClear(); globalThis.fetch = async () => { throw new Error('끊김'); }; const z = await CS2.histOp(env, 'pull', { s: S.a2.s, since: 0 }); check('구글 서버에 물을 수 없으면 주지 않음(503)', z.status === 503 && !z.body.msgs); globalThis.fetch = f; }
    D().boom = 1; let done = await CS.purgeGone(env, sync(H).gone); check('저장소를 못 지우면 지웠다고 답하지 않음', done.length === 0); D().boom = 0;
    done = await CS.purgeGone(env, sync(H).gone); check('10분 안에 서버가 지움', done.length === 1 && done[0].u === uh && D().n() === 0, done);
    const e1 = await CS2.histOp(env, 'push', { s: S.a2.s, msgs: [msg(5)] }), e2 = await CS2.histOp(env, 'pull', { s: S.a2.s, since: 0 }), e3 = await CS2.histOp(env, 'push', { s: S.a2.s, msgs: [msg(6)] });
    check('반례 4: 기억된 인증으로도 다시 저장·받기 안 됨(로그인 끝남으로 답)', [e1, e2, e3].every(x => x.status === 401) && D().n() === 0, [e1, e2, e3, D().n()]);
    /* 재가입한 사람의 새 대화는 옛 로그인·늦은 일감이 지우지 못함 */
    { const z = mk(), G = Date.now(), m9 = msg(9); await z.push([msg(1)], G, G - 1000); const p1 = await z.purge(G); const old1 = await z.push([m9], G + 5, G - 1000), old2 = await z.wipe(G - 1000), now1 = await z.push([m9], G + 9, G + 7), old3 = await z.wipe(G - 1000), old4 = await z.pull(0, G + 10, G - 1000), late = await z.purge(G), mine = await z.pull(0, G + 11, G + 7);
      check('세대 구분: 옛 로그인의 저장·받기·지우기 거절 · 늦게 온 옛 지우기 일감도 새 대화를 지우지 않음', p1.n === 0 && old1.gone && old2.gone && now1.n === 1 && old3.gone && old4.gone && late.ok && late.newer && z.n() === 1 && mine.msgs.length === 1, [old1, old2, now1, old3, late, z.n()]);
      const w = await z.wipe(G + 7); check('본인(새 가입)이 누른 지우기는 됨 · 그 뒤 새 저장도 됨', w.ok && z.n() === 0 && (await z.push([m9], G + 20, G + 7)).n === 1); const again = await z.purge(G + 50); check('다시 탈퇴하면 새 대화도 지움', again.ok && !again.newer && z.n() === 0 && (await z.push([m9], G + 60, G + 7)).gone); }
    await D().wipe(); check("'지우기'를 해도 탈퇴 표시는 남음", (await D().push([msg(7)], Date.now())).gone === true && D().n() === 0);
    sync(H, done); age(H, 11); sync(H); check('대화 기록까지 지운 뒤에만 완료', wd(H)[0][H.T.WDC['상태']] === '완료', wd(H)[0]);
    const S2 = H.post({ action: 'kakaoLogin', code: 'abcDEF1234567890_-xyz', redirectUri: H.R }), later = Date.now(); H.post({ action: 'userSave', s: S2.s, data: { cs: { v: 'v1', at: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), asst: '', chat: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10) } } });
    const f = await CS.histOp(env, 'push', { s: S2.s, msgs: [msg(8)] }, later); check('다시 가입하면 바로 새로 저장됨 · 예전 대화는 없음', f.status === 200 && D().n() === 1, [f, D().n()]);
    const old = await CS2.histOp(env, 'pull', { s: S.a2.s, since: 0 }); check('다시 가입한 뒤에도 탈퇴 전 기기의 옛 로그인은 막힘', old.status === 401, old);
    /* 탈퇴를 누른 순간 바로 막힘(서버끼리 바로 알림) — /hist/gone 실제 길 */
    { const H2 = world(), T2 = fill(H2), K = H2.T.chatUid(H2.T.uKey(KID)); H2.props.AI_TEST_TOKEN = TT; CS.authCacheClear(); CS2.authCacheClear(); for (const k of Object.keys(DOS)) delete DOS[k]; globalThis.fetch = async (u, o) => new Response(JSON.stringify(H2.post(JSON.parse(o.body))));
      await CS.histOp(env, 'push', { s: T2.a1.s, msgs: [msg(1)] }); await CS2.histOp(env, 'push', { s: T2.a2.s, msgs: [msg(2)] }); let asked2 = null; H2.W.worker = b => { asked2 = b; return { ok: true, done: b.gone }; };
      H2.W.worker = b => { asked2 = b; const o = DOS['chat|' + b.gone[0].u]; o.pg = o.purge(b.gone[0].at); return { ok: true, done: b.gone }; }; const r = H2.post({ action: 'userDelete', s: T2.a1.s }); await DOS['chat|' + K].pg; const p1 = await CS2.histOp(env, 'pull', { s: T2.a2.s, since: 0 }), p2 = await CS2.histOp(env, 'push', { s: T2.a2.s, msgs: [msg(3)] });
      check('탈퇴 접수 응답이 오기 전에 대화 기록 서버가 막음: 다른 기기 읽기·쓰기 모두 401', asked2 && asked2.gone[0].u === K && asked2.code === TT && !/대화/.test(wd(H2)[0][H2.T.WDC['남은곳']]) && p1.status === 401 && p2.status === 401 && !p1.body.msgs && DOS['chat|' + K].n() === 0, [r, p1, p2]);
      H2.W.worker = () => ({ ok: true, done: [] }); const H3 = world(), T3 = fill(H3); H3.props.AI_TEST_TOKEN = TT; H3.W.worker = () => ({ ok: true, done: [] }); H3.post({ action: 'userDelete', s: T3.a1.s }); check('서버가 지웠다고 답하지 않으면 남은 곳에 적어 둠', /대화/.test(wd(H3)[0][H3.T.WDC['남은곳']])); }
    check('/hist/gone 은 시험 토큰을 확인하고 purgeGone 만 부름', /function handleGone[\s\S]{0,420}testTok\(env\)[\s\S]{0,200}403[\s\S]{0,80}purgeGone\(env, b\.gone\)/.test(read('worker/src/index.js')));
    { const z = mk(); await z.purge(Date.now() - 2 * 864e5); await z.alarm(); check('탈퇴 표시도 하루 뒤 알람이 지움', z.al() === null); }
  }
  console.log(`회원 탈퇴: ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log(e); process.exit(1); });
