/* 대표 기기 사전 점검·관문 기록·아침 보고 한 줄(대표 12/22 10:08 '비서톡이 조용히 안 가는 날을 막기') — node tools/owner-device-precheck-test.js
   ① 서버 v196 ownerDevicePlan·ownerDeviceCheck(0대·1대·2대·키 없음·고정 번호 다름 · 메일 점검마다 한 번 · 자동 재지정 없음)
   ② Cloudflare 22:00 night·07:00 check 가 ownerDeviceCheck 를 부르고, 예전 서버면 07:00 은 예전 점검 그대로
   ③ 08:00 막음은 이 원고의 '마지막' 관문 기록이 보류일 때만(06:35 실패 → 07:45 통과면 보냄)
   ④ 관문 실패가 실행 화면 주석(::error)·운영 메일에 실패 검사 이름과 07:45 마감으로 남음 ⑤ 아침 보고 한 줄(dayLine)
   ⑦ 예비 GitHub 길(pushTestClaim·ownerTestPlan): 고정 번호 줄이 없거나 꺼졌으면 대표=1·아침 켬·키 있는 기기가 정확히 1대일 때만 그 기기(대표 12/22 11:02 승인), 0대·2대·대표 아닌 기기는 거절 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };
(async () => {
  const gs = fs.readFileSync(path.join(ROOT, 'tools', 'agent-backend.gs'), 'utf8');
  const cut = (a, b) => gs.slice(gs.indexOf(a), gs.indexOf(b, gs.indexOf(a)));
  /* ① 서버 */
  const src = cut('function ownerDevicePlan', '/* v97 점검용 상태') + cut('function ownerAdminAccts', 'function pushOmTargets()') + 'const PUSH_ACCT = /^h[0-9a-f]{24}$/, hashOf = t => "h" + sha(t), bAdminIds = () => globalThis.__ADM;\n';   // v220 사전 점검이 08:00 발송과 같은 1대 고르기를 씀
  const sha = t => require('crypto').createHash('sha256').update(t).digest('hex'), AO = 'h' + sha('push|OWNER').slice(0, 24); globalThis.__ADM = ['OWNER'];
  const ky = JSON.stringify({ p: 'P', a: 'A' }), K = c => 'k' + c.repeat(32);
  const row = (c, m, key, own) => [K(c), 'https://fcm.googleapis.com/' + c, m, '', '', '', '', key ? ky : '', own ? 1 : '', own ? AO : ''];
  const mk = (rows, fixed, bad) => {
    const props = { PUSH_TEST_ENABLED: '1', PUSH_TEST_DEVICE_ID: fixed || '' }, mails = [], ops = [], notes = [];
    let blind = 0; const P = { getProperty: k => { if (k === 'OWNER_DEV_MAIL' && blind) { blind = 0; if (bad.once0 === '읽기 오류') throw Error('읽기'); return null; } return props[k] == null ? null : props[k]; }, setProperty: (k, v) => { if (bad && k === 'OWNER_DEV_MAIL') { if (bad.once) { props[k] = String(v); bad.once0 = bad.once; bad.once = ''; if (bad.once0 === '적고 나서 오류') throw Error('답 유실'); blind = 1; return; } if (bad.undoOff) throw Error('걷기 실패'); } if (bad && bad.propFail === k) throw Error('속성'); if (bad && bad.mute && k === 'OWNER_DEV_MAIL') return; if (bad && bad.undoFail && k === 'OWNER_DEV_MAIL' && props[k] && bad.mailFail === 0 && bad.undoFail-- > 0) throw Error('걷기 실패'); props[k] = String(v); } };
    const f = new Function('PropertiesService', 'book', 'pushRows', 'SH_PUSH', 'ymd', 'ownerSendNote', 'bOps', 'MailApp', 'Session', 'SITE_NAME', 'WEB_ROOT', 'sha', 'Utilities', 'parseJ', src + '\nreturn { ownerDevicePlan, ownerDeviceCheck };')(
      { getScriptProperties: () => P }, () => ({ getSheetByName: () => ({}) }), () => rows, '알림신청', () => '2026-12-22',
      (P, o) => { if (bad && bad.real) return new Function('P', 'o', 'parseJ', bad.real)(P, o, (v, d) => { try { return v ? JSON.parse(v) : d; } catch (e) { return d; } }); if (bad && bad.noLog) return; notes.push(o); props.OWNER_SEND_LOG = JSON.stringify(notes.map((x, i) => Object.assign({ at: i + 1 }, x))); }, (key, d, sub, lines) => { ops.push({ key, sub, lines }); return true; },
      { sendEmail: (to, sub, body) => { if (bad && bad.mailFail && bad.mailFail--) throw Error('메일'); mails.push({ to, sub, body }); } }, { getEffectiveUser: () => ({ getEmail: () => 'owner@example.invalid' }) }, '집예보', 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/', sha, { getUuid: () => crypto.randomUUID() }, (v, d) => { try { return v ? JSON.parse(v) : d; } catch (e) { return d; } });
    return Object.assign(f, { props, mails, ops, notes });
  };
  let S = mk([row('a', 1, 1, 1)], 'a'.repeat(32));
  let r = S.ownerDeviceCheck({ slot: 'night' });
  check('① 대표 기기 1대(대표=1·고정 번호 같음·키 있음) → 정상, 메일 없음', r.check && r.n === 1 && r.fixedOk && !S.mails.length && !S.ops.length, r);
  check('① 점검 기록은 남김(check: — 메일 없는 기록)', S.notes.length === 1 && /^check:night:ok:1$/.test(S.notes[0].result), S.notes);
  S = mk([row('a', 0, 1, 1), row('b', 1, 1, 0)], 'a'.repeat(32));
  r = S.ownerDeviceCheck({ slot: 'morning' });
  check('① 12/22 상황: 대표 줄은 아침 꺼짐·대표 아닌 기기만 켜짐 → 0대(아침 켠 일반 기기를 대표로 세지 않음)', !r.check && r.n === 0 && r.why === 'none', r);
  check('① 0대 → 메일은 대표 안내 한 통(주소·버튼 이름 그대로, 점검 기록 한 줄 함께)', S.ops.length === 0 && S.mails.length === 1 && /점검 기록 07:00: none/.test(S.mails[0].body) && /휴대폰 알림 켜기/.test(S.mails[0].body) && /\[알림 설정\]/.test(S.mails[0].body) && S.mails[0].body.indexOf('https://chrisjangdaejang-ux.github.io/jangdaejang-calc/assistant/') >= 0 && /집예보에 로그인한 휴대폰에서/.test(S.mails[0].body) && !/카카오/.test(S.mails[0].body), S.mails[0]);
  check('① 자동 재지정 없음(고정 번호 그대로)', S.props.PUSH_TEST_DEVICE_ID === 'a'.repeat(32));
  r = S.ownerDeviceCheck({ slot: 'morning' });
  check('① 같은 점검(같은 날·같은 칸)은 대표 메일 한 번만', S.mails.length === 1, S.mails.length);
  r = S.ownerDeviceCheck({ slot: 'night' });
  check('① 같은 날 22:00 점검도 실패해도 메일은 하루 한 통 · 기록은 점검마다', S.mails.length === 1 && S.notes.length === 3, [S.mails.length, S.notes]);
  S.props.OWNER_DEV_MAIL = '2026-12-21|night'; r = S.ownerDeviceCheck({ slot: 'morning' }); check('① 다음 날이면 다시 한 통', S.mails.length === 2 && /^2026-12-22\|morning\|/.test(S.props.OWNER_DEV_MAIL), S.props);
  { const F = mk([row('a', 0, 1, 1)], 'a'.repeat(32), { mailFail: 1 }); F.ownerDeviceCheck({ slot: 'morning' }); const n1 = F.mails.length; F.ownerDeviceCheck({ slot: 'night' }); F.ownerDeviceCheck({ slot: 'night' }); check('① 메일이 실패하면 다음 점검 때 다시(보낸 뒤에는 그날 더 안 보냄)', n1 === 0 && F.mails.length === 1, F.mails.length);
    /* 8307957803: 메일도 실패하고 '보냈다' 표시를 걷는 것도 실패 → 운영 기록의 실패 줄을 보고 다음 점검 때 다시 · 메일은 갔으면 어떤 경우에도 그날 더 안 보냄 */
    for (const n of [1, 3]) { const H = mk([row('a', 0, 1, 1)], 'a'.repeat(32), { mailFail: 1, undoFail: n }); H.ownerDeviceCheck({ slot: 'morning' }); H.ownerDeviceCheck({ slot: 'night' }); H.ownerDeviceCheck({ slot: 'night' }); check('① 메일 실패 + 표시 걷기 ' + n + '번 실패 → 다음 점검 때 한 통', H.mails.length === 1, [H.mails.length, H.props, H.notes]); }
    { const H = mk([row('a', 1, 1, 1)], 'a'.repeat(32), { noLog: 1 }), z = H.ownerDeviceCheck({ slot: 'night' }); check('① 점검 기록을 못 남기면 남겼다고 하지 않음', z.ok === true && z.noted === false && mk([row('a', 1, 1, 1)], 'a'.repeat(32)).ownerDeviceCheck({ slot: 'night' }).noted === true, z); }
    /* 8308187248: 같은 결과의 점검을 다시 할 때 새 줄이 안 남았는데 앞 점검의 같은 글자를 보고 남겼다고 함 */
    for (const slot of ['night', 'morning']) { const bad = {}, H = mk([row('a', 1, 1, 1)], 'a'.repeat(32), bad), a = H.ownerDeviceCheck({ slot }); bad.noLog = 1; const b = H.ownerDeviceCheck({ slot }); bad.noLog = 0; const c = H.ownerDeviceCheck({ slot }); check('① 같은 결과를 다시 점검하다 기록을 못 남기면 앞 기록을 이번 것으로 보지 않음 ' + slot, a.noted === true && b.noted === false && c.noted === true && H.notes.length === 2, [a.noted, b.noted, c.noted, H.notes]); }
    /* 8308567644: 운영 기록이 깨져 있어도(배열이 아님) 점검·안내 메일은 그대로 하고 기록을 새로 시작 · 같은 시각에 같은 결과가 또 적혀도 새 줄로 셈 */
    const note = gs.match(/function ownerSendNote\(P, o\) \{\n  try \{\n([\s\S]*?setProperty\('OWNER_SEND_LOG'[^\n]*)/)[1];
    for (const raw of ['{}', '"broken"', '7', 'true', 'null', '{깨짐', '[null,1,{"mid":"device"}]']) for (const slot of ['night', 'morning']) { const H = mk([row('a', 0, 1, 1)], 'a'.repeat(32), { real: note }); H.props.OWNER_SEND_LOG = raw; let z; try { z = H.ownerDeviceCheck({ slot }); } catch (e) { z = { err: String(e) }; }
      check('① 운영 기록이 깨져 있어도 점검·안내·기록을 그대로 함 ' + raw + ' ' + slot, z.ok === true && z.why === 'none' && z.noted === true && H.mails.length === 1 && Array.isArray(JSON.parse(H.props.OWNER_SEND_LOG)), [z, H.mails.length, H.props.OWNER_SEND_LOG]); }
    { const H = mk([row('a', 1, 1, 1)], 'a'.repeat(32), { real: note }), N0 = Date.now; Date.now = () => 1798932660000; const z = [1, 2].map(() => H.ownerDeviceCheck({ slot: 'night' }).noted); Date.now = N0; check('① 같은 시각·같은 결과가 두 번 적혀도 둘 다 남긴 것으로 봄', z.every(x => x === true) && JSON.parse(H.props.OWNER_SEND_LOG).length === 2, [z, H.props]); }
    /* 8308964050: 보냈다는 표시가 오류 없이 안 적혀도(다시 읽으면 없음) 보내지 않음 → 적히면 그때 한 통 */
    for (const log of [0, 1]) for (const slot of ['night', 'morning']) { const bad = { mute: 1, noLog: log }, H = mk([row('a', 0, 1, 1)], 'a'.repeat(32), bad), z = [1, 2].map(() => H.ownerDeviceCheck({ slot })), n = H.mails.length; bad.mute = 0; H.ownerDeviceCheck({ slot }); H.ownerDeviceCheck({ slot }); check('① 보냈다는 표시가 조용히 안 적히면 메일 0 → 적히면 한 통 ' + slot + (log ? ' · 기록도 안 적힘' : ''), n === 0 && !z.some(x => x.mailed.owner) && H.mails.length === 1, [n, H.mails.length, z]); }
    /* 8309316315: 표시는 적혔는데 다시 읽기·쓰기 답만 한 번 실패 → 메일을 부르지 않은 것이 확실하므로 다음 점검 때 한 통(빠뜨리지도 겹치지도 않음) */
    for (const how of ['읽기 오류', '옛 값 읽힘', '적고 나서 오류']) for (const undo of [0, 1]) for (const slot of ['night', 'morning']) { const bad = { once: how, undoOff: undo }, H = mk([row('a', 0, 1, 1)], 'a'.repeat(32), bad); H.ownerDeviceCheck({ slot }); const n = H.mails.length; bad.undoOff = 0; for (let i = 0; i < 3; i++) H.ownerDeviceCheck({ slot }); check('① 표시는 적혔는데 ' + how + (undo ? ' · 표시 걷기도 실패' : '') + ' → 이번엔 안 보내고 다음 점검 때 한 통 ' + slot, n === 0 && H.mails.length === 1, [n, H.mails.length, H.props, H.notes]); }
    const G = mk([row('a', 0, 1, 1)], 'a'.repeat(32), { propFail: 'OWNER_DEV_MAIL' }); G.ownerDeviceCheck({ slot: 'morning' }); check('① 보냈다는 표시를 못 적으면 보내지 않음', G.mails.length === 0); }
  S = mk([row('a', 1, 1, 1), row('c', 1, 1, 1)], '');
  r = S.ownerDeviceCheck({ slot: 'morning' });
  check('① v220 대표 기기 2대(둘 다 대표)인데 고정 번호 없음 → 받을 1대를 못 정함(multi) · 대표 안내 메일 한 통(전날 22:00·07:00 에 미리)', !r.check && r.why === 'multi' && r.n === 2 && S.mails.length === 1 && S.ops.length === 0 && /2대/.test(S.mails[0].body), r);
  S = mk([row('a', 1, 1, 1), row('c', 1, 1, 1)], 'c'.repeat(32));
  r = S.ownerDeviceCheck({ slot: 'morning' });
  check('① v220 대표 기기 2대 중 하나가 고정 번호 → 그 1대로 정상(08:00 발송 대상과 같음)·메일 없음', r.check && r.why === '' && r.n === 2 && r.fixedOk && S.mails.length === 0, r);
  /* 1/2 #1074 지적 1: 발송 길과 같은 권한 확인 — 대표=1·고정 번호가 남아도 지금 운영자 계정이 아니면 미리 경보 */
  for (const [n, f] of [['계정 표식 없음', r0 => { r0[9] = ''; }], ['다른 계정', r0 => { r0[9] = 'h' + '1'.repeat(24); }], ['운영자 목록 비움', () => { globalThis.__ADM = []; }]]) {
    const r0 = row('a', 1, 1, 1); f(r0); S = mk([r0], 'a'.repeat(32)); r = S.ownerDeviceCheck({ slot: 'night' }); globalThis.__ADM = ['OWNER'];
    check('① 1/2 권한 확인 안 됨(' + n + ') → 정상 아님(auth)·대표 안내 메일에 할 일', !r.check && r.why === 'auth' && S.mails.length === 1 && /로그인/.test(S.mails[0].body), [r, S.mails]); }
  S = mk([row('a', 1, 0, 1)], '');
  r = S.ownerDeviceCheck({ slot: 'morning' });
  check('① 1대인데 공개 키 없음 → 실패(no_key)', !r.check && r.why === 'no_key' && S.mails.length === 1, r);
  S = mk([row('a', 1, 1, 1)], 'f'.repeat(32));
  r = S.ownerDeviceCheck({ slot: 'night' });
  check('① 1대 정상이지만 고정 번호(예비 길)와 다름 → 기록만(메일 없음 — 대표가 고칠 수 없는 일)', r.check && !r.fixedOk && !S.ops.length && !S.mails.length && /fixed_diff/.test(S.notes[0].result), r);
  check('① 응답·메일에 알림 주소·키·번호 전체 없음', !JSON.stringify(r).includes('fcm.googleapis') && !JSON.stringify(S.ops).includes('a'.repeat(32)) && !JSON.stringify(r).includes('a'.repeat(32)));
  check('① 서버 v196 · PUSH_TOKEN 인증 · 요약 줄 · pushTestClaim 의 v168 규칙(대표=1 아닌 기기 자동 재지정 끔) 그대로', +((/const SERVER_VERSION = 'v(\d+)';/.exec(gs) || [])[1] || 0) >= 196 && /'ownerDeviceCheck'\) return pushTok\(b\) \? ownerDeviceCheck\(b\)/.test(gs) && gs.indexOf('v196 변경 요약') < gs.indexOf('v195 변경 요약') && /const o=err\('device_not_unique_or_inactive'\); o\.d=ownerDeviceDiag/.test(gs));
  const note = new Function('PropertiesService', 'ownerSendNote', cut('function pushTestNote', '/* ===================== v196 대표 기기') + '\nreturn pushTestNote;');
  const got = []; const PT = note({ getScriptProperties: () => ({}) }, (_, o) => got.push(o.result));
  PT({ mid: 'owner-20261222-v1', ok: true, phase: 'final' }); PT({ mid: 'owner-20261222-v1', reason: 'gate_failed:⑥' });
  check('① 관문 통과 기록 gate:ok(메일 없는 기록) · 보류는 예전처럼 hold:', got[0] === 'gate:ok:final' && got[1] === 'hold:gate_failed:⑥', got);
  check('① 관문 실패 운영 메일: 실패 검사·07:45 마감·경보 이슈 주석 안내', /gateF \? '대표 비서톡 검증 관문 실패'/.test(gs) && /08:20 전까지 고쳐 올리면/.test(gs) && /Annotations/.test(gs));

  /* ② Cloudflare */
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'odp-'));
  fs.copyFileSync(path.join(ROOT, 'worker', 'src', 'morning.js'), path.join(TMP, 'morning.mjs'));
  const M = await import(path.join(TMP, 'morning.mjs'));
  const T22 = Date.parse('2026-12-22T13:00:00Z'), T7 = Date.parse('2026-12-22T22:00:00Z');
  check('② 22:00~22:09 = night · 22:10 은 아님 · 07:00 = check 그대로', M.phaseOf(T22) === 'night' && M.phaseOf(T22 + 9 * 6e4) === 'night' && M.phaseOf(T22 + 10 * 6e4) === '' && M.phaseOf(T7) === 'check');
  const env = { GAS_URL: 'x', PUSH_TOKEN: 'y'.repeat(30), VAPID_PUBLIC_KEY: 'p', VAPID_PRIVATE_KEY: 'q' };
  const calls = [], gas = (ans) => async b => { calls.push(b); return ans(b); };
  r = await M.morning(env, T22, { gas: gas(b => b.action === 'ownerDeviceCheck' ? { ok: true, check: false, why: 'none', n: 0, mailed: { ops: true, owner: true } } : null) });
  check('② 22:00 → ownerDeviceCheck(slot night) 한 번, 발송·원고 받기 없음', r.act === 'night' && r.why === 'none' && calls.length === 1 && calls[0].action === 'ownerDeviceCheck' && calls[0].slot === 'night', [r, calls]);
  calls.length = 0;
  r = await M.morning(env, T7, { gas: gas(b => b.action === 'ownerDeviceCheck' ? { ok: true, check: true, why: '', n: 1, fixedOk: true } : null) });
  check('② 07:00 → ownerDeviceCheck(slot morning) · 정상이면 예전 점검 안 함(메일 두 번 안 감)', r.act === 'check' && r.why === 'ok' && calls.length === 1 && calls[0].slot === 'morning', [r, calls]);
  calls.length = 0;
  r = await M.morning(env, T7, { gas: gas(b => b.action === 'ownerDeviceCheck' ? { ok: false, err: 'unknown' } : b.action === 'pushOmTargets' ? { ok: true, items: [], own: 0, noKey: 0 } : { ok: true }) });
  check('② 예전 서버(unknown)면 07:00 은 예전 점검(pushOmTargets → 0대 보류 메일) 그대로', r.why === 'no_target' && calls.some(x => x.action === 'pushOmTargets') && calls.some(x => x.action === 'pushTestNote' && x.mid === 'device'), [r, calls]);
  /* 8308187248: 기록이 안 남은 점검은 한 번만 다시 묻고, 그래도 안 남으면 noted:false 를 그대로 알림 */
  for (const [nm, ans, want, n] of [['계속 못 남김', [false, false], false, 2], ['다시 하니 남음', [false, true], true, 2], ['처음부터 남음', [true], true, 1], ['예전 서버(값 없음)', [undefined], true, 1]]) for (const T of [T22, T7]) {
    let c = 0; const z = await M.morning(env, T, { gas: async b => b.action === 'ownerDeviceCheck' ? { ok: true, check: false, why: 'none', n: 0, noted: ans[c++], mailed: { ops: false, owner: c === 1 } } : { ok: false } });
    check('② 점검 기록이 안 남으면 숨기지 않음: ' + nm, z.noted === want && c === n && z.why === 'none' && z.mailed.owner === true, [z, c]);
  }

  /* ③ 08:00 막음 */
  const om = { id: 'owner-20261222-v1', sha256: 'a'.repeat(64) }, st = log => ({ ledger: [], log });
  check('③ 06:35 관문 실패만 있으면 막음', M.sendSkip(st([{ mid: om.id, result: 'hold:gate_failed:⑥' }]), om, T7) === 'gate_hold');
  check('③ 06:35 실패 뒤 07:45 통과(gate:ok)면 보냄', M.sendSkip(st([{ mid: om.id, result: 'hold:gate_failed:⑥' }, { mid: om.id, result: 'gate:ok:final' }]), om, T7) === '');
  check('③ 통과 뒤 다시 실패면 막음', M.sendSkip(st([{ mid: om.id, result: 'gate:ok:check' }, { mid: om.id, result: 'hold:gate_failed:⑦' }]), om, T7) === 'gate_hold');
  check('③ 서버·기기 보류·다른 원고 기록은 그대로 막지 않음', M.sendSkip(st([{ mid: om.id, result: 'hold:server_device_not_unique_or_inactive' }, { mid: 'owner-20261221-v1', result: 'hold:x' }]), om, T7) === '');

  /* ④ 실행 화면 주석 */
  const pot = fs.readFileSync(path.join(ROOT, 'tools', 'push-owner-test.js'), 'utf8'), og = fs.readFileSync(path.join(ROOT, 'tools', 'owner-gate.js'), 'utf8');
  check('④ 보류: ::error 주석에 원고·사유·06:35 이면 07:45 마감 · 관문 통과면 gate:ok 기록', /::error title=대표 비서톡 보류\('\+\(ph0==='check'\?'1차 검증 — 08:20 전까지/.test(pot) && /post\('pushTestNote',\{mid:cfg\.id,ok:true/.test(pot));
  check('④ 관문: 실패 검사 이름·이유를 ::error 주석으로(최대 8개)', /::error title=검증 관문 실패::/.test(og) && /r\.fails\.slice\(0, 8\)/.test(og));

  /* ⑤ 아침 보고 한 줄 */
  const { dayLine } = require('./owner-shown-check.js');
  const today = '2026-12-22', at = h => Date.parse(today + 'T' + h + ':00+09:00'), O = { id: om.id, sha256: om.sha256, date: today };
  check('⑤ 접수·수신(ACK)·화면 표시 시각', dayLine(O, { ok: true, ledger: [{ mid: om.id, msha: om.sha256, status: 'accepted', at: at('08:00'), done: at('08:00'), n: 1, okN: 1, recv: at('08:01'), shown: at('08:05') }], log: [] }, today) === '대표 원고 오늘: owner-20261222-v1 접수 08:00(기기 1/1) · 휴대폰 수신(ACK) 08:01 · 화면 표시 08:05');
  const l2 = dayLine(O, { ok: true, ledger: [], log: [{ at: at('06:40'), mid: om.id, result: 'hold:gate_failed:⑥ 가상 사용자' }, { at: at('09:15'), mid: om.id, result: 'server:device_not_unique_or_inactive' }] }, today);
  check('⑤ 안 갔으면 마지막 사유와 시각', /보내지 않음 — 사유: server:device_not_unique_or_inactive \(09:15\)$/.test(l2), l2);
  const l3 = dayLine(O, { ok: true, ledger: [], log: [{ at: at('07:00'), mid: 'device', result: 'check:morning:none:0' }] }, today);
  check('⑤ 원고 기록이 없으면 대표 기기 점검 실패를 사유로', /사유: check:morning:none:0 \(07:00\)/.test(l3), l3);
  check('⑤ 오늘 원고 없음 · 서버 응답 없음', /오늘\(2026-12-22\) 원고가 main 에 없음/.test(dayLine({ id: 'owner-20261221-v1', date: '2026-12-21' }, { ok: true, ledger: [] }, today)) && /확인 못 함/.test(dayLine(O, null, today)));

  /* ⑥ 서버 일일 보고(opsStat.owner.line) — 원고 id 를 서버 기록에서 찾음 */
  const dsrc = cut('function ownerDayPlan', '/* v97 점검용 상태');
  const ODP = new Function(dsrc + '\nreturn ownerDayPlan;')();
  const d1 = ODP([{ mid: om.id, status: 'accepted', at: at('08:00'), done: at('08:00'), n: 1, okN: 1, recv: at('08:01'), shown: at('08:05') }], [], today);
  check('⑥ 서버 한 줄: 접수·ACK·표시', d1.st === 'ack' && d1.line === '대표 원고 오늘: owner-20261222-v1 접수 08:00(기기 1/1) · 휴대폰 수신(ACK) 08:01 · 화면 표시 08:05', d1);
  const d2 = ODP([{ mid: om.id, status: 'accepted', at: at('08:00'), done: at('08:00'), n: 1, okN: 1 }], [], today);
  check('⑥ 서버 한 줄: 접수만(ACK 없음)', d2.st === 'accepted' && /휴대폰 수신\(ACK\) 없음 · 화면 표시 없음$/.test(d2.line), d2);
  const d3 = ODP([{ mid: 'owner-20261221-v1', status: 'accepted', at: at('08:00') - 864e5 }], [{ at: at('07:00'), mid: 'device', result: 'check:morning:none:0' }, { at: at('08:00'), mid: om.id, result: 'server:device_not_unique_or_inactive' }], today);
  check('⑥ 서버 한 줄: 어제 원고는 무시 · 오늘 사유', d3.st === 'not_sent' && /owner-20261222-v1 보내지 않음 — 사유: server:device_not_unique_or_inactive \(08:00\)$/.test(d3.line), d3);
  const d4 = ODP([], [{ at: at('07:00'), mid: 'device', result: 'check:morning:many:2' }], today);
  check('⑥ 서버 한 줄: 원고 기록 없으면 기기 점검 사유', /원고 기록 없음 보내지 않음 — 사유: check:morning:many:2 \(07:00\)$/.test(d4.line), d4);
  check('⑥ opsStat 에 owner 줄 연결', /owner: \(function \(\) \{ try \{ return ownerDayPlan\(ownerLedgerSeen\(P\)/.test(gs));


  /* ⑦ 예비 GitHub 길 — 대표=1 기기 1대일 때만(대표 12/22 11:02 승인 '원고 다시 보내', 안 A) */
  {
    const tp0 = gs.indexOf('function ownerTestPlan('), tp1 = gs.indexOf('function ownerTestLedger(', tp0);
    const hosts = gs.split('\n').find(x => x.startsWith('const PUSH_HOSTS = ')), omid = gs.split('\n').find(x => x.startsWith('const OWNER_MID = '));
    const TP = new Function(hosts + '\n' + omid + '\n' + gs.slice(tp0, tp1) + '\nreturn ownerTestPlan;')();
    const now7 = Date.parse('2026-12-22T11:10:00+09:00'), fixed = 'a'.repeat(32), cfg7 = { enabled: '1', id: fixed, open: false };
    const rq = { request: '777-1', sha: 'b'.repeat(40), at: now7 };
    const go = rows => TP(rq, cfg7, rows, [], now7, '2026-12-22');
    const g1 = go([row('2', 1, 1, 1)]);
    check('⑦ 고정 줄 없음 + 대표=1 기기 1대 → 그 기기로(번호 옮김)', g1.ok && g1.rebind === '2'.repeat(32) && g1.item.e === 'https://fcm.googleapis.com/2' && g1.entry.rebind === 1, g1);
    const g2 = go([row('a', 0, 1, 0), row('2', 1, 1, 1)]);
    check('⑦ 고정 줄 꺼짐 + 대표=1 기기 1대 → 그 기기로', g2.ok && g2.rebind === '2'.repeat(32), g2);
    check('⑦ 대표=1 기기 0대(대표 아닌 아침 켠 기기만) → 거절', go([row('3', 1, 1, 0)]).err === 'device_not_unique_or_inactive' && go([row('3', 1, 1, 0)]).rebind === undefined);
    check('⑦ 대표=1 기기 2대 → 거절', go([row('2', 1, 1, 1), row('3', 1, 1, 1)]).err === 'device_not_unique_or_inactive');
    check('⑦ 대표=1 이지만 아침 꺼짐·키 없음 → 거절', go([row('2', 0, 1, 1)]).err === 'device_not_unique_or_inactive' && go([row('2', 1, 0, 1)]).err === 'device_not_unique_or_inactive');
    const g3 = go([row('a', 1, 1, 0), row('2', 1, 1, 1)]);
    check('⑦ 고정 줄이 켜져 있으면 예전처럼 고정 줄(옮기지 않음)', g3.ok && !g3.rebind && g3.item.e === 'https://fcm.googleapis.com/a', g3);
    check('⑦ pushTestClaim 이 옮긴 기기 번호를 확인·기록(device:owner1)', /if\(p\.rebind\)\{[\s\S]{0,200}pushId\(p\.item\.e\)!==p\.rebind[\s\S]{0,200}device:owner1/.test(gs));
  }

  console.log(`대표 기기 사전 점검·관문 기록·아침 보고 한 줄: ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})();
