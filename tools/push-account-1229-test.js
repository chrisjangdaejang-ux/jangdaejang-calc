/* 같은 카카오 계정에는 아침 비서톡을 한 대에만 — node tools/push-account-1229-test.js (대표 12/29 11:43 '중복 발송되지 않도록' · 21:22 승인) */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), vm = require('vm'), assert = require('assert');
const gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8'), cut = (a, b) => { const i = gs.indexOf(a), j = gs.indexOf(b, i); assert(i >= 0 && j > i, a); return gs.slice(i, j); };
const key = () => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return { p: e.getPublicKey().toString('base64url'), a: crypto.randomBytes(16).toString('base64url') }; };
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex'), H = 'https://fcm.googleapis.com/fcm/send/', KA = 'a'.repeat(64), KB = 'b'.repeat(64);
let ROWS = [];
const sheet = { getRange: (r, c) => ({ setValue: v => { ROWS[r - 2][c - 1] = v; }, setValues: v => v[0].forEach((x, k) => { if (r > 1) ROWS[r - 2][c - 1 + k] = x; }), getValues: () => [['', '', '']] }), appendRow: l => ROWS.push(l.slice()), deleteRow: r => ROWS.splice(r - 2, 1) };
const ctx = { console, BigInt, PUSH_HOSTS: /^https:\/\/fcm\./, PUSH_MAX: 500, PUSH_PV_MAX: 10, DYC_TRY: 5, SH_PUSH: 'x', ymd: () => '2026-12-29', uKey: x => 'k' + x, cellSafe: x => x, pushId: e => sha(e).slice(0, 32), pushSheet: () => sheet, book: () => ({ getSheetByName: () => sheet }), pushRows: () => ROWS.map(r => r.slice()),
  hashOf: s => 'h' + sha('salt|' + s), sessionUser: s => { if (s === KA) return { k: 'k111' }; if (s === KB) return { k: 'k222' }; throw Error('auth'); }, bIsAdmin: () => false, pushProofOk: () => true, pushCodes: () => [], pushTraceDrop: () => true, pushDgSave: () => true, pushStalePlan: () => ({ stale: 0 }), pushDailyLedgerGet: () => [], ownerTestLedger: () => [], ownerCurBind: () => {}, pushIsOpen: () => true, pushGoneHas: () => false, bOps: () => {},
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => '', setProperty: () => {} }) } };
vm.runInNewContext(cut('function pushKeyCell', '/** 대표 원고를 받을 기기') + cut('function pushB64Bytes', '/** 옮기지 않고') + cut('function pushSub(b)', '/* v206 기기 진단 한 줄') + cut('function pushDailyTargetsPlan', 'function pushDailyLedgerGet') + ';this.sub=pushSub;this.plan=pushDailyTargetsPlan;this.gone=pushUserGone;', ctx);
let ok = 0; const T = (n, f) => { try { f(); ok++; } catch (e) { console.log('실패', n, e.message); process.exitCode = 1; } };
const id = i => sha(H + i).slice(0, 32), on = (i, s, x) => ctx.sub(Object.assign({ e: H + i, k: key(), m: 1 }, s ? { s } : {}, x || {})), NOW = Date.parse('2026-12-30T08:00:00+09:00');
const go = (o, fixed) => { const p = ctx.plan(ROWS, fixed || '', [], '', '', Object.assign({ claims: [], run: 'r2', limit: 50, now: NOW }, o || {})); return { ids: Array.from(p.items, t => t.id), dup: p.dup }; };
T('표식은 회원번호를 담지 않는 해시', () => { ROWS = []; on(1, KA); assert(/^h[0-9a-f]{24}$/.test(ROWS[0][9])); assert(!/111/.test(ROWS[0].join('|').replace(ROWS[0][7], '').replace(ROWS[0][0], '').replace(ROWS[0][9], ''))); });
T('같은 계정 3대 → 1대, 다른 계정·로그인 안 한 기기는 그대로', () => { ROWS = []; on(1, KA); on(2, KA); on(3, KA); on(4, KB); on(5); on(6); const r = go(); assert.strictEqual(r.ids.length, 4); assert.strictEqual(r.dup, 2); assert([4, 5, 6].every(i => r.ids.includes(id(i)))); });
T('제때 도착한 기기를 고름', () => { ROWS = []; on(1, KA); on(2, KA); ROWS[1][6] = '2026-12-29'; ROWS[0][6] = '2026-12-01'; assert.deepStrictEqual(go({ lat: { [id(1).slice(0, 6)]: [[NOW - 864e5, 1]] } }).ids, [id(1)]); });
T('도착 기록이 없으면 최근에 연 기기', () => { ROWS = []; on(1, KA); on(2, KA); ROWS[0][6] = '2026-12-29'; ROWS[1][6] = '2026-12-10'; assert.deepStrictEqual(go().ids, [id(1)]); });
T('아침을 끈 기기·깨진 키 기기는 후보가 아님 → 남은 한 대가 받음', () => { ROWS = []; on(1, KA); on(2, KA); on(3, KA); ROWS[0][2] = 0; ROWS[1][7] = JSON.stringify({ p: 'x', a: 'y' }); assert.deepStrictEqual(go().ids, [id(3)]); });
T('오늘 이미 한 대에 보냈으면(접수·불명·보내는 중) 다른 기기에 또 보내지 않음', () => { ROWS = []; on(1, KA); on(2, KA); ROWS[1][6] = '2026-12-31'; for (const st of ['accepted', 'unknown', 'claimed']) assert.deepStrictEqual(go({ claims: [{ k: 'k' + id(1), st, req: 'r1-1' }] }).ids, [], st); });
T('만료·확정 실패면 다른 기기로', () => { ROWS = []; on(1, KA); on(2, KA); for (const st of ['gone', 'failed']) assert.deepStrictEqual(go({ claims: [{ k: 'k' + id(1), st, req: 'r1-1' }] }).ids, [id(2)], st); });
T('대표 계정의 다른 기기에는 공용 원고를 보내지 않음(대표 원고를 받음)', () => { ROWS = []; on(1, KA); on(2, KA); ROWS[0][8] = 1; assert.deepStrictEqual(go().ids, []); ROWS[0][8] = ''; assert.deepStrictEqual(go({}, id(1)).ids, []); });
T('대표 기기가 꺼져 있으면 다른 기기가 공용 원고를 받음', () => { ROWS = []; on(1, KA); on(2, KA); ROWS[0][8] = 1; ROWS[0][2] = 0; assert.deepStrictEqual(go().ids, [id(2)]); });
T('로그아웃·끝난 세션이면 표식을 지움, 서비스 워커가 알린 주소 바뀜은 표식을 이어 감', () => { ROWS = []; on(1, KA); const a = ROWS[0][9]; on(9, '', { prev: id(1), chg: 1, pf: 'x' }); assert.strictEqual(ROWS.length, 1); assert.strictEqual(ROWS[0][9], a); on(9, 'c'.repeat(64)); assert.strictEqual(ROWS[0][9], ''); });
T('탈퇴하면 그 회원 표식만 지움', () => { ROWS = []; on(1, KA); on(2, KB); ctx.gone('k111'); assert.strictEqual(ROWS[0][9], ''); assert(ROWS[1][9]); });
T('예전 줄(계정 칸 없음)은 지금 그대로', () => { ROWS = []; on(1); on(2); ROWS.forEach(r => { r.length = 9; }); assert.strictEqual(go().ids.length, 2); });
T('처리방침에 적음', () => assert(/카카오 회원번호를 알아볼 수 없게 바꾼 표식/.test(fs.readFileSync(path.join(__dirname, '..', 'privacy/index.html'), 'utf8'))));
console.log(`계정마다 한 대: 통과 ${ok}`);
