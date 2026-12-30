/* 대표 비서톡 발송 예행연습(P0 #132 12/14) — node tools/owner-send-rehearsal-test.js
   실제 발송 스크립트(tools/push-owner-test.js 의 main 그대로)를 06:35 1차 · 07:45 최종 · 08:03·08:19 예비(PR #198 — 워크플로에서는 최종과 같은 'final' 단계) 시각에 차례로 돌려요.
   - 서버: tools/owner-server-sim.js(agent-backend.gs 의 실제 pushTestStatus·pushTestClaim·pushTestDone·pushTestNote) — 같은 기록(ledger)을 이어서 씀
   - 알림 중계(web-push)·GitHub·사이트 확인은 흉내(실제로 아무것도 보내지 않음, 네트워크 안 씀). 시계는 가짜(기다림은 바로 지나감)
   확인: 하루에 딱 한 번만 보냄(중복 발송 없음) · 07:45 이 빠진 날은 08:03 이 보냄 · 관문 실패면 보내지 않고 보류 · 서버도 같은 원고 재접수를 거절 */
'use strict';
const fs = require('fs'), path = require('path');
const SIM = require('./owner-server-sim.js'), OM = require('../assets/owner-msg.js'), G = require('./owner-gate.js'), P = require('./push-owner-test.js');
let ok = 0, bad = 0; const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 400) : ''); } };

/* 가짜 시계(이 시험 프로세스 안에서만) */
const RealDate = Date; let NOW = 0;
class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const kst = (day, hm) => RealDate.parse(`${day}T${hm}+09:00`);
const SRC = fs.readFileSync(path.join(__dirname, 'push-owner-test.js'), 'utf8');

/** 발송 스크립트 main 한 번 실행 → { exitCode, sends, log } */
async function runOnce(sim, cfg, env, extra) {
  extra = extra || {};
  const sends = [], log = [], gateJson = extra.gateJson || '';
  const fakeFs = Object.assign({}, fs, { readFileSync: (f, e) => {
    const s = String(f);
    if (/assistant[\\/]owner-msg\.json$/.test(s)) return JSON.stringify(cfg);
    if (gateJson && s === (env.OWNER_GATE_JSON || 'gate-out/gate.json')) return gateJson;
    return fs.readFileSync(f, e);
  } });
  const SHA = 'c'.repeat(40), SITE = 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/';
  const resp = (j, st) => ({ ok: (st || 200) < 300, status: st || 200, json: async () => j, text: async () => typeof j === 'string' ? j : JSON.stringify(j) });
  const fakeFetch = async (u, opt) => {
    u = String(u);
    if (/api\.github\.com\/repos\/[^/]+\/[^/]+\/commits\/main/.test(u)) return resp({ sha: SHA });
    if (/pages\/builds\/latest/.test(u)) { if (extra.slow) { NOW += extra.slow; extra.slow = 0; } return resp({ status: 'built', commit: SHA }); }
    if (/raw\.githubusercontent\.com/.test(u) || u.startsWith(SITE) && /owner-test=/.test(u)) return resp('same:' + u.replace(/^.*?(assistant|sw|assets)/, '$1').split('?')[0]);
    if (u.startsWith(SITE + 'assistant/owner-msg.json?owner-send=')) return resp(cfg);
    if (/^https:\/\/script\.google\.com\//.test(u)) {
      if (!opt || opt.method !== 'POST') return resp({ ok: true, v: 'v136' });
      return resp(sim.post(JSON.parse(opt.body)));
    }
    throw Error('예행연습에서 예상하지 못한 주소: ' + u);
  };
  const fakeSetTimeout = (fn, ms) => { NOW += Math.max(0, +ms || 0); Promise.resolve().then(fn); return 0; };
  const webpush = { sendNotification: async (sub) => { sends.push({ at: NOW, e: sub.endpoint }); return { statusCode: 201 }; } };
  const req = m => m === 'web-push' ? webpush : m === 'node:fs' || m === 'fs' ? fakeFs : m.startsWith('.') ? require(path.join(__dirname, m)) : require(m);
  const proc = { env: Object.assign({ GITHUB_REPOSITORY: 'chrisjangdaejang-ux/jangdaejang-calc', GITHUB_REF: 'refs/heads/main', GITHUB_EVENT_NAME: 'schedule', GITHUB_ACTOR: 'chrisjangdaejang-ux', GITHUB_TRIGGERING_ACTOR: 'chrisjangdaejang-ux',
    GH_TOKEN: 'x', PUSH_TOKEN: sim.token, VAPID_PUBLIC_KEY: 'x', VAPID_PRIVATE_KEY: 'x', GITHUB_RUN_ID: String(extra.run || 49200000000 + (NOW % 1e6)), GITHUB_RUN_ATTEMPT: '1' }, env), exitCode: undefined };
  const con = { log: (...a) => log.push(a.join(' ')) };
  const main = new Function('require', 'module', 'exports', '__dirname', 'process', 'fetch', 'setTimeout', 'console', SRC + '\nreturn main;')(req, {}, {}, __dirname, proc, fakeFetch, fakeSetTimeout, con);
  await main();
  return { exitCode: proc.exitCode, sends, log };
}

(async () => {
  global.Date = FakeDate;
  try {
    const day = '2026-12-15';
    const cfg = await G.loadMsg(path.join(__dirname, 'fixtures', 'owner-msg-clean.json'), day);
    check('합성 원고: 오늘(12/15) 원고·자동 검사 통과', cfg.id === 'owner-20261215-v1' && OM.check(cfg, day, { send: true }).length === 0 && (await OM.sha(cfg.text)) === cfg.sha256);
    /* 1) 발송 시각 판단(gatePlan) — 워크플로 단계 이름 그대로 */
    const gp = (ph, hm) => P.gatePlan({ phase: ph, gate: 'success', mode: 'message', now: kst(day, hm) });
    check('06:35 check: 보내지 않고 대기', gp('check', '06:35:20').act === 'skip');
    const w = gp('final', '08:15:30'); check('08:15 final: 08:30 까지 기다렸다 발송(약 14.5분)', w.act === 'wait' && w.ms > 14 * 60e3 && w.ms <= 15 * 60e3, w);
    check('07:45 final: 보내지 않고 대기(08:03 뒤 실행이 맡음)', gp('final', '07:45:30').act === 'skip');
    check('08:35 예비(final): 바로 진행 · 09:00 뒤 자동 발송 없음', gp('final', '08:35:40').act === 'go' && gp('final', '09:00:00').act === 'skip' && gp('push', '09:20:00').act === 'skip');

    /* 2) 보통 날: 06:35 → 08:03(08:30 발송) → 08:19 → 08:35 — 딱 한 번 */
    let now0 = kst(day, '06:35:20'); NOW = now0;
    let sim = SIM.make({ now: () => NOW });
    const env = ph => ({ OWNER_GATE: 'success', OWNER_PHASE: ph, OWNER_GATE_JSON: 'gate-out/gate.json', OWNER_RETRY_ID: '' });
    let r = await runOnce(sim, cfg, env('check'));
    check('보통 날 06:35: 보내지 않음', r.sends.length === 0 && !r.exitCode && /08:30 발송 대기/.test(r.log.join(' ')), r.log);
    NOW = kst(day, '08:03:40'); r = await runOnce(sim, cfg, env('final'));
    const L1 = sim.ledger();
    check('보통 날 08:03: 08:30 에 한 번 보냄·서버 기록 accepted', r.sends.length === 1 && new RealDate(r.sends[0].at + 9 * 3600e3).toISOString().slice(11, 16) === '08:30' && L1.length === 1 && L1[0].status === 'accepted' && L1[0].mid === cfg.id && L1[0].msha === cfg.sha256 && !r.exitCode, [r.sends, L1, r.log]);
    NOW = kst(day, '08:19:40'); r = await runOnce(sim, cfg, env('final'));
    check('보통 날 08:19 예비: 이미 보낸 원고라 다시 안 보냄', r.sends.length === 0 && /이미 보낸 원고/.test(r.log.join(' ')) && !r.exitCode, r.log);
    NOW = kst(day, '08:35:40'); r = await runOnce(sim, cfg, env('final'));
    check('보통 날 08:35 예비: 이미 보낸 원고라 다시 안 보냄', r.sends.length === 0 && /이미 보낸 원고/.test(r.log.join(' ')) && sim.ledger().length === 1, r.log);
    /* 서버도 같은 원고 재접수 거절(스크립트 확인이 빠져도) */
    const cl = sim.post({ action: 'pushTestClaim', tok: sim.token, request: '1-1', sha: 'c'.repeat(40), at: NOW, mid: cfg.id, msha: cfg.sha256, mday: cfg.date });
    check('서버: 같은 원고 다시 접수 요청 → message_already_sent', cl.ok === false && cl.err === 'message_already_sent', cl);

    /* 3) 08:03 이 빠진 날(12/14): 06:35 → 08:19(보냄) → 08:35(안 보냄) */
    NOW = kst(day, '06:35:20'); sim = SIM.make({ now: () => NOW });
    r = await runOnce(sim, cfg, env('check')); const s0 = r.sends.length;
    NOW = kst(day, '08:19:40'); r = await runOnce(sim, cfg, env('final')); const s1 = r.sends.length;
    NOW = kst(day, '08:35:40'); r = await runOnce(sim, cfg, env('final')); const s2 = r.sends.length;
    check('08:03 누락 날: 08:19 가 한 번 보내고 08:35 는 안 보냄', s0 === 0 && s1 === 1 && s2 === 0 && sim.ledger().length === 1, [s0, s1, s2, sim.ledger()]);

    /* 4) 06:35 관문 실패(보류·경보) → 고친 뒤 08:03 통과 → 08:30 한 번 */
    NOW = kst(day, '06:35:20'); sim = SIM.make({ now: () => NOW });
    r = await runOnce(sim, cfg, Object.assign(env('check'), { OWNER_GATE: 'failure' }), { gateJson: JSON.stringify({ rows: [{ id: '⑦ 대표 실제 화면 경로 (c)', ok: false }] }) });
    const note = JSON.parse(sim.prop('OWNER_SEND_LOG') || '[]').pop() || {};
    check('06:35 관문 실패: 보내지 않음·보류 기록(⑦ 이름 포함)·실패 종료', r.sends.length === 0 && r.exitCode === 1 && /^hold:gate_failed:⑦/.test(note.result || ''), [note, r.log]);
    NOW = kst(day, '08:03:40'); r = await runOnce(sim, cfg, env('final'));
    check('관문 실패 뒤 08:03 통과: 08:30 에 한 번', r.sends.length === 1 && sim.ledger().length === 1, r.log);
    NOW = kst(day, '08:19:40'); r = await runOnce(sim, cfg, Object.assign(env('final'), { OWNER_GATE: 'failure' }), { gateJson: JSON.stringify({ rows: [] }) });
    check('이미 보낸 뒤 08:19 관문이 실패해도: 다시 안 보내고 경보 메일도 없음', r.sends.length === 0 && !r.exitCode && /이미 보낸 원고/.test(r.log.join(' ')), r.log);

    /* 5) 08:03 실행이 08:30 까지 기다리는 사이 08:19 예비가 줄 서 있음(같은 동시 실행 묶음 — 끝난 뒤 차례로) → 결과는 한 번 */
    NOW = kst(day, '08:03:40'); sim = SIM.make({ now: () => NOW });
    r = await runOnce(sim, cfg, env('final')); const a1 = r.sends.length; NOW = Math.max(NOW, kst(day, '08:19:40'));
    r = await runOnce(sim, cfg, env('final'));
    check('08:03 기다림 뒤 바로 이어진 08:19: 한 번만', a1 === 1 && r.sends.length === 0, [a1, r.log]);
    /* 7) 12/20·12/21 실제 사례: GitHub 예약 4개가 모두 빠지고 서버 대신 깨우기(workflow_dispatch)만 07:38·08:08·08:38 → 07:38 이 08:30 에 한 번 */
    NOW = kst(day, '07:38:40'); sim = SIM.make({ now: () => NOW });
    const envD = () => Object.assign(env('workflow_dispatch'), { GITHUB_EVENT_NAME: 'workflow_dispatch' });
    r = await runOnce(sim, cfg, envD()); const d0 = r.sends.length;
    NOW = kst(day, '08:10:57'); r = await runOnce(sim, cfg, envD()); const d1 = r.sends;
    NOW = Math.max(NOW, kst(day, '08:38:10')); r = await runOnce(sim, cfg, envD()); const d2 = r.sends.length;
    check('예약 전부 빠진 날: 07:38 대신 실행은 대기·08:08 대신 실행이 08:30 에 한 번·08:38 은 안 보냄', d0 === 0 && d1.length === 1 && new RealDate(d1[0].at + 9 * 3600e3).toISOString().slice(11, 16) === '08:30' && d2 === 0 && sim.ledger().length === 1, [d0, d1, d2, sim.ledger()]);
    /* 8) ChatGPT #996 반례 A·B: 09시 뒤에는 어느 길로도(서버가 대신 깨운 실행 포함) 안 나감 · 09시 전에 시작해 배포 확인이 길어져도 안 나감 */
    for (const [ph, hm] of [['workflow_dispatch', '09:00:00'], ['workflow_dispatch', '09:10:00'], ['workflow_dispatch', '12:00:00'], ['workflow_dispatch', '20:59:00'], ['final', '09:00:00'], ['push', '09:00:00']]) { NOW = kst(day, hm); sim = SIM.make({ now: () => NOW }); r = await runOnce(sim, cfg, env(ph)); check(`${hm} ${ph}: 안 보냄`, r.sends.length === 0 && !sim.ledger().length, [r.log]); }
    for (const [ph, hm] of [['final', '08:59:30'], ['push', '08:59:40'], ['workflow_dispatch', '08:59:30']]) { NOW = kst(day, hm); sim = SIM.make({ now: () => NOW }); r = await runOnce(sim, cfg, env(ph), { slow: 60e3 }); check(`${hm} ${ph} 시작 + 배포 확인 60초: 안 보냄`, r.sends.length === 0 && !sim.ledger().some(x => x.status === 'accepted'), [r.log, sim.ledger()]); }
    NOW = kst(day, '08:58:00'); sim = SIM.make({ now: () => NOW }); r = await runOnce(sim, cfg, env('final'), { slow: 60e3 }); check('08:58 시작 + 60초: 09시 전이라 한 번 보냄(대조)', r.sends.length === 1, r.log);
    /* 6) 어제 원고가 그대로면(오늘 새 원고 없음) 아무 단계도 보내지 않음 */
    NOW = kst(day, '08:03:40'); sim = SIM.make({ now: () => NOW });
    const yc = await G.loadMsg(path.join(__dirname, 'fixtures', 'owner-msg-clean.json'), '2026-12-14');
    r = await runOnce(sim, yc, env('final'));
    check('어제 원고뿐이면: 보내지 않고 보류', r.sends.length === 0 && r.exitCode === 1, r.log);
  } finally { global.Date = RealDate; }
  console.log(`owner-send-rehearsal(발송 시각·중복 발송 예행연습): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})().catch(e => { global.Date = RealDate; console.log('예행연습 오류: ' + (e && e.stack || e)); process.exitCode = 1; });
