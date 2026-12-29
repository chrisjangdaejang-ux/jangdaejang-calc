/* 암호화할 수 없는 알림 키는 신청도 발송 대상도 되지 않음 — node tools/push-badkey-1229-test.js
   12/29 ChatGPT 반례(#341): 곡선 밖 키·60바이트 키·12바이트 auth 로도 '신청 완료'가 되고 발송 대상에 들어가 한 번도 못 받음 */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), vm = require('vm'), assert = require('assert');
const gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8'), cut = (a, b) => { const i = gs.indexOf(a), j = gs.indexOf(b, i); assert(i >= 0 && j > i, a); return gs.slice(i, j); };
const key = () => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return { p: e.getPublicKey().toString('base64url'), a: crypto.randomBytes(16).toString('base64url') }; };
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 32);
const H = 'https://fcm.googleapis.com/fcm/send/'; let ROWS = [];
const sheet = { getRange: (r, c, n, m) => ({ setValue: v => { ROWS[r - 2][c - 1] = v; }, setValues: v => v[0].forEach((x, k) => { ROWS[r - 2][c - 1 + k] = x; }), getValues: () => [['키', '대표']] }), appendRow: l => ROWS.push(l.slice()), deleteRow: r => ROWS.splice(r - 2, 1) };
const ctx = { console, BigInt, PUSH_HOSTS: /^https:\/\/fcm\.googleapis\.com\//, PUSH_MAX: 500, PUSH_PV_MAX: 10, DYC_TRY: 5, ymd: () => '2026-12-29', uKey: x => 'k' + x, cellSafe: x => x, pushId: sha, pushSheet: () => sheet, pushRows: () => ROWS.map(r => r.slice()),
  pushOwnerOf: () => null, pushAcctOf: () => '', pushProofOk: () => false, pushCodes: () => [], pushTraceDrop: () => true, pushHeadFix: () => {}, pushDgSave: () => true, pushStalePlan: () => ({ stale: 0 }), pushDailyLedgerGet: () => [], ownerTestLedger: () => [], ownerCurBind: () => {}, pushIsOpen: () => true, pushGoneHas: () => false, bOps: () => {},
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => '', setProperty: () => {} }) } };
vm.runInNewContext(cut('function pushKeyCell', '/** 대표 표시') + cut('function pushB64Bytes', '/** 옮기지 않고') + cut('function pushSub(b)', '/* v206 기기 진단 한 줄') + cut('function pushDailyTargetsPlan', 'function pushDailyLedgerGet') + ';this.sub=pushSub;this.plan=pushDailyTargetsPlan;', ctx);
let ok = 0; const T = (n, f) => { try { f(); ok++; } catch (e) { console.log('실패', n, e.message); process.exitCode = 1; } };
const g = key(), raw = Buffer.from(g.p, 'base64url'), off = Buffer.from(raw); off[64] ^= 1;
const BAD = { '곡선 밖 65바이트': { p: off.toString('base64url'), a: g.a }, '공개 키 60바이트': { p: raw.subarray(0, 60).toString('base64url'), a: g.a }, 'auth 12바이트': { p: g.p, a: crypto.randomBytes(12).toString('base64url') }, 'auth 없음': { p: g.p }, '공개 키 없음': { a: g.a } };
T('정상 키는 신청·발송 대상', () => { ROWS = []; const r = ctx.sub({ e: H + 1, k: g, m: 1 }); assert(r.ok && r.k); const p = ctx.plan(ROWS, ''); assert.deepStrictEqual([p.items.length, p.badKey], [1, 0]); });
for (const [n, k] of Object.entries(BAD)) {
  T(n + ': 신청을 받지 않고 새로 연결하게', () => { ROWS = []; const r = ctx.sub({ e: H + 2, k, m: 1 }); assert(r.ok === false && r.gone === 1 && r.code === 'badkey'); assert.strictEqual(ROWS.length, 0); });
  T(n + ': 이미 저장된 정상 키를 덮어쓰지 않음', () => { ROWS = []; ctx.sub({ e: H + 3, k: g, m: 1 }); const b = JSON.stringify(ROWS); assert(!ctx.sub({ e: H + 3, k, m: 1 }).ok); assert.strictEqual(JSON.stringify(ROWS), b); });
}
T('예전에 저장된 깨진 키는 발송 대상에서 빠지고 수를 셈', () => { const row = (i, k) => ['k' + sha(i), H + i, 1, '', '', '', '', JSON.stringify(k), '']; const p = ctx.plan([row(1, g), row(2, BAD['곡선 밖 65바이트']), row(3, BAD['auth 12바이트']), row(4, key())], ''); assert.deepStrictEqual([p.items.length, p.badKey, p.withKey], [2, 2, 4]); });
T('키를 안 보내는 옛 화면은 그대로 받음', () => { ROWS = []; const r = ctx.sub({ e: H + 5, m: 1 }); assert(r.ok && !r.k); });
T('화면은 gone 이면 한 번만 새로 연결', () => assert(/return res && res\.gone && !again \? send\(/.test(fs.readFileSync(path.join(__dirname, '..', 'assets', 'asst-push.js'), 'utf8'))));
console.log(`깨진 알림 키: 통과 ${ok}`);
