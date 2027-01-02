/* 부르는 이름과 구글 서버가 받는 이름이 어긋나지 않는지 — 실행: node tools/gas-actions-test.js
   12/22 에 넣은 '대표 기기 사전 점검'(ownerDeviceCheck)이 처리 줄만 있고 받는 목록(PUSH_ACTIONS)에 없어, 1/2 까지 한 번도 돌지 않았음. 함수만 떼어 본 시험은 통과했음.
   ① Cloudflare 서버(worker/src)와 우리 화면·도구가 부르는 모든 이름 ② 서버 코드에 처리 줄이 있는 모든 이름을, 실제 서버 입구(doPost)에 하나씩 보내 '모르는 이름(unknown)'이라고 하지 않는지 봄. 실제 네트워크·메일 0 */
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), MK = require('./gs-harness');
let pass = 0, fail = 0; const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 600)); } };
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), from = {}, add = (n, f) => { (from[n] = from[n] || []).push(f); };
const walk = d => { const p = path.join(ROOT, d); if (!fs.existsSync(p)) return []; return [].concat(...fs.readdirSync(p, { withFileTypes: true }).map(e => e.isDirectory() ? (e.name === 'vendor' || e.name === 'node_modules' ? [] : walk(d + '/' + e.name)) : /\.(js|html)$/.test(e.name) && !/-test\.js$/.test(e.name) ? [d + '/' + e.name] : [])); };
const RE = /\baction['"]?\s*:\s*(['"])([A-Za-z_]\w{1,30})\1/g;
const wk = walk('worker/src'); wk.concat(walk('assets'), walk('assistant'), walk('tools')).forEach(f => { for (const m of read(f).matchAll(RE)) add(m[2], f); });
/* Cloudflare 서버는 이름을 글자 그대로 적어야 함 — 변수로 부르면 이 시험이 볼 수 없음 */
wk.forEach(f => { const loose = (read(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').match(/\baction\s*:\s*[^'"\s]\S{0,30}/g) || []); check(f + ': 부르는 이름을 글자 그대로 적음', !loose.length, loose); });
/* 아직 켜지 않은 기능(화면 스위치가 꺼져 있어 부르지 않음) — 켤 때 서버 처리와 함께 여기서 뺌 */
const OFF = { asstSync: ['assets/taskboard-core.js', /SYNC_ENABLED\s*=\s*false/] };
const NOTI = { a0: 'assets/asst-tailor.js' };   // 휴대폰 알림 단추 이름(서버로 보내지 않음)
const ask = n => { const E = MK({ now: '2027-01-02T22:00:04+09:00' }); try { return E.post({ action: n }); } catch (e) { return { thrown: String(e && e.message || e).slice(0, 80) }; } }, unknown = r => !!r && r.err === 'unknown';
check('(대조) 없는 이름은 unknown 이라고 답함', unknown(ask('noSuchAction')), ask('noSuchAction'));
const calls = Object.keys(from).sort(), W = calls.filter(n => from[n].some(f => /^worker\//.test(f)));
check('Cloudflare 서버가 부르는 이름을 찾음(15개 이상)', W.length >= 15, W);
calls.forEach(n => { if (NOTI[n]) return check(n + ': 알림 단추 이름', from[n].every(f => f === NOTI[n]), from[n]); if (OFF[n]) return check(n + ': 꺼진 기능이라 아직 부르지 않음', from[n].every(f => f === OFF[n][0]) && OFF[n][1].test(read(OFF[n][0])), from[n]); check('부르는 이름을 서버가 받음: ' + n + ' (' + from[n][0] + ')', !unknown(ask(n)), from[n]); });
const gs = read('tools/agent-backend.gs'), has = Array.from(new Set(Array.from(gs.matchAll(/\b(?:b|p)\.action === '(\w+)'/g)).map(m => m[1]))).sort();
check('서버의 처리 줄을 찾음(200개 이상)', has.length >= 200, has.length);
has.forEach(n => check('처리 줄이 있는 이름에 실제로 닿음: ' + n, !unknown(ask(n))));
/* 기기 점검: 실제 입구로 불러 기록이 남는지 */
{ const E = MK({ now: '2027-01-02T22:00:04+09:00' }), T = 'T'.repeat(32); Object.assign(E.props, { PUSH_TOKEN: T, PUSH_TEST_ENABLED: '1' }); const no = E.post({ action: 'ownerDeviceCheck', slot: 'night' }), r = E.post({ action: 'ownerDeviceCheck', slot: 'night', tok: T }); check('대표 기기 사전 점검: 토큰 없으면 거절 · 있으면 돌고 기록이 남음', no.ok === false && no.err === 'auth' && r.ok === true && r.check === false && /check:night:none:0/.test(E.props.OWNER_SEND_LOG || ''), [no, r, E.props.OWNER_SEND_LOG]); }
console.log('부르는 이름 ' + calls.length + '개(Cloudflare ' + W.length + ') · 서버 처리 ' + has.length + '개: ' + pass + '개 통과, ' + fail + '개 실패'); process.exit(fail ? 1 : 0);
