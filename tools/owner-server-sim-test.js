/* 대표 원고 서버 흉내(tools/owner-server-sim.js) 시험 — node tools/owner-server-sim-test.js
   흉내가 손으로 만든 답이 아니라 agent-backend.gs 실제 함수(doPost 분기 포함)를 돌리는지, 12/14 실패 조건(다른 기기 번호·먼저 표시됨)을 그대로 재현하는지 */
'use strict';
const SIM = require('./owner-server-sim.js');
let ok = 0, bad = 0; const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 300) : ''); } };
let t = Date.parse('2026-12-15T08:29:00+09:00');
const s = SIM.make({ now: () => t }), mid = 'owner-20261215-v1', msha = 'ab'.repeat(32), sha = 'c'.repeat(40);
check('대표 기기 번호 = 실제 pushId(알림 주소) 32자', /^[a-f0-9]{32}$/.test(s.devId) && s.prop('PUSH_TEST_DEVICE_ID') === s.devId);
check('접수 전 ownerToday: 원고 없음', JSON.stringify(s.post({ action: 'ownerToday' })) === '{"ok":true,"fresh":false}');
t = Date.parse('2026-12-15T08:30:20+09:00');
const cl = s.post({ action: 'pushTestClaim', tok: s.token, request: '1-1', sha, at: t, mid, msha, mday: '2026-12-15' });
check('접수(pushTestClaim): 실제 ownerTestPlan 이 대표 기기 주소를 줌', cl.ok === true && cl.item && cl.item.e === s.endpoint, cl);
check('인증 없는 접수 요청은 거절', s.post({ action: 'pushTestClaim', tok: 'x', request: '2-1', sha, at: t, mid, msha, mday: '2026-12-15' }).err === 'auth');
check('pushTestDone accepted', s.post({ action: 'pushTestDone', tok: s.token, request: '1-1', sha, status: 'accepted' }).ok === true);
t += 60e3;
const td = s.post({ action: 'ownerToday' });
check('접수 뒤 ownerToday: 오늘 원고 id·해시·날짜', td.ok && td.fresh && td.mid === mid && td.msha === msha && td.day === '2026-12-15', td);
check('12/14 원인 재현: 다른 기기 번호 pushTestPeek → 빈 답', JSON.stringify(s.post({ action: 'pushTestPeek', id: 'aa11bb22cc33dd44ee55ff6600778899', receiptOnly: true })) === '{"ok":true,"fresh":false}');
const pk = s.post({ action: 'pushTestPeek', id: s.devId, receiptOnly: true });
check('대표 기기 pushTestPeek(화면, receiptOnly): 원고 알려 주고 기록은 안 바꿈', pk.fresh === true && pk.mid === mid && !s.ledger()[0].peek, pk);
const pk2 = s.post({ action: 'pushTestPeek', id: s.devId });
check('대표 기기 pushTestPeek(서비스 워커): 원고 + peek 시각 기록', pk2.fresh === true && s.ledger()[0].peek === t, s.ledger()[0]);
check('다른 기기 번호의 표시 기록은 저장 안 됨', s.post({ action: 'pushTestShown', id: 'aa11bb22cc33dd44ee55ff6600778899', mid, msha }).saved === false);
check('1/2 공개된 원고 번호·지문(ownerToday)만으로는 표시 기록이 안 적힘(로그인 없음·다른 세션)', s.post({ action: 'pushTestShown', pv: 1, mid: td.mid, msha: td.msha }).saved === false && s.post({ action: 'pushTestShown', pv: 1, s: 'f'.repeat(64), mid, msha }).saved === false && !s.ledger()[0].shown);
check('미리 보기 표시 기록(pv:1) 저장 — 운영자 로그인일 때', s.post({ action: 'pushTestShown', pv: 1, s: s.session, mid, msha }).saved === true && (x => x.shownBy === 'pv' && x.shownSha === msha)(s.fn('ownerLedgerSeen')(s.fn('PropertiesService').getScriptProperties())[0]) && !s.ledger()[0].shown);
check('12/14 구멍 재현: 먼저 표시된 뒤 대표 기기 pushTestPeek → 빈 답(그래서 화면은 ownerToday 도 물어야 함)', s.post({ action: 'pushTestPeek', id: s.devId, receiptOnly: true }).fresh === false);
check('먼저 표시된 뒤에도 ownerToday 는 원고를 알려 줌', s.post({ action: 'ownerToday' }).mid === mid);
check('같은 원고 다시 접수 → message_already_sent', s.post({ action: 'pushTestClaim', tok: s.token, request: '3-1', sha, at: t, mid, msha, mday: '2026-12-15' }).err === 'message_already_sent');
{ const s2 = SIM.make({ now: () => t, admin: '' }), c2 = s2.post({ action: 'pushTestClaim', tok: s2.token, request: '1-1', sha, at: t, mid, msha, mday: '2026-12-15' });
  check('1/2 운영자 목록에서 빠지면 예비 길도 접수 거절 · 기록 없음', c2.ok === false && !(s2.ledger() || []).length, c2); }
{ const s3 = SIM.make({ now: () => t }); s3.rows[0][8] = 1; s3.rows[0][9] = ''; const c3 = s3.post({ action: 'pushTestClaim', tok: s3.token, request: '1-1', sha, at: t, mid, msha, mday: '2026-12-15' });
  check('1/2 대표=1 표시만 있고 계정 표식이 없으면 거절(옛 표시는 권한 증거 아님)', c3.ok === false, c3); }
const st = s.post({ action: 'pushTestStatus', tok: s.token });
check('pushTestStatus: 오늘 날짜는 서버 시계(KST) 기준', st.ok && st.today === '2026-12-15' && st.ledger.length === 1, st);
check('원고와 무관한 요청은 서버 함수로 보내지 않음', JSON.stringify(s.post({ action: 'llmStatus' })) === '{"ok":true}');
t = Date.parse('2026-12-16T08:10:00+09:00');
check('다음 날: 어제 원고는 ownerToday 에 안 나옴', s.post({ action: 'ownerToday' }).fresh === false);
console.log(`owner-server-sim(실제 서버 함수 흉내): ${ok} 통과 · ${bad} 실패`);
if (bad) process.exitCode = 1;
