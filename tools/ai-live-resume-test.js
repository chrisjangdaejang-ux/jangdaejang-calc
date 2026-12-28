/* 멈춘 상담형 시험 이어 하기(engine #367 대표 12/29) — 유료 호출 0: 브라우저·AI·네트워크 모두 가짜로 두고 run.js 를 통째로 돌려 779턴이 빠짐·겹침 없이 이어지는지 · 실행: node tools/ai-live-resume-test.js */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), Module = require('module');
const RS = require('./ai-live/resume.js'), SIM = require('./ai-live/sim.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'ai-live-resume-1229.json'), 'utf8'));
FX.rows.forEach(r => { r.eng = 'v2'; r.q = `앞 질문 ${r.sid}#${r.i}`; r.text = `**앞 답** ${r.sid}#${r.i} ` + '가'.repeat(260); r.res = [{ tool: 'acq_tax', args: {}, r: JSON.stringify({ ok: true, value: r.i }) }, { tool: 'x', args: {}, r: JSON.stringify({ ok: false }) }]; });
FX.meta.run = 'Actions 52354666153';
const ID0 = '2026-12-29/52354666153', files = { [ID0]: FX }, realFetch = global.fetch, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rs-'));
let eng = 'v2', asked = [], perTurn = 1, dieAt = Infinity, launched = 0, users = 0;
const pageOf = () => ({ on() {}, goto: async () => {}, waitForFunction: async () => {}, close: async () => {}, evaluate: async (fn, a) => { const s = String(fn);
  if (/\.ask\(/.test(s)) { if (asked.length >= dieAt) { return { live: false, eng, why: 'chat:budget' }; } const [q, hist, u] = a; asked.push({ q, hist, u }); return { live: true, eng, text: '답 ' + q, won: perTurn, tools: [], res: [], kind: 'ai', model: 'gpt-6-luna' }; }
  if (/status\(\)/.test(s)) return { ok: true, live: true }; if (/usage\(\)/.test(s)) return { ok: true, v: 'v-test', test: { total: { won: 0 }, today: { won: 0 } }, main: { left: 1, pct: 1, next7: 1 } }; return null; } });
const PW = { chromium: { launch: async () => { launched++; return { newContext: async () => ({ addInitScript: async (f, a) => { PW.init = a; }, newPage: async () => pageOf() }), close: async () => {} }; } } };
const load0 = Module._load; Module._load = function (r) { return r === 'playwright' ? PW : load0.apply(this, arguments); };
const realSim = { user: SIM.userTurn, judge: SIM.judgeTurn };
SIM.userTurn = async (k, P, h, i, T) => { users++; return { say: `새 질문 ${P.id} ${i}/${T}`, act: 'ask', expect: '', won: 0, hist: h.length }; };
SIM.judgeTurn = async () => ({ ok: true, won: 0, score: 8, intent: 2, context: 2, natural: 2, expert: 2, wrong: false, why: '' });
const run = async (id, only, budget) => { asked = []; const out = path.join(tmp, id.replace('/', '-')); process.argv = ['node', 'run.js', '--site=' + tmp, '--out=' + out, '--raw=' + out + '-raw', '--budget=' + budget, '--sim=40', '--ep=worker', '--only=' + only, '--warm=0']; process.env.AI_TEST_TOKEN = 'x'.repeat(30); process.env.OPENAI_API_KEY = 'y'.repeat(30); process.exitCode = 0; process.env.GITHUB_RUN_ID = id.split('/')[1];
  global.fetch = async u => { const k = String(u).replace(RS.RAW, '').replace(/\.json$/, ''); return files[k] ? { ok: true, json: async () => JSON.parse(JSON.stringify(files[k])) } : { ok: false }; };
  const log = console.log; console.log = () => {}; try { await R.main(); } finally { console.log = log; } const j = JSON.parse(fs.readFileSync(path.join(out, 'result.json'), 'utf8')); files[id] = j; const c = process.exitCode; process.exitCode = 0; return { j, c }; };
const R = require('./ai-live/run.js');
(async () => {
  /* ① 계획 복원 = ChatGPT 가 원본에서 뽑은 목록 */
  const P = RS.planOf([FX], [ID0]), L = RS.leftOf(P.plan); t(P.planned === 998 && P.prior === 219 && P.left === 779, '998 계획 · 219 함 · 779 남음', [P.planned, P.prior, P.left]);
  const want = { 'S14443-P13': [16, 23], 'S14447-P06': [29, 29], 'S14448-P11': [4, 25], 'S14449-P16': [21, 21], 'S14450-P21': [9, 28], 'S14451-P26': [5, 24], 'S14452-P04': [10, 20], 'S14453-P09': [3, 27], 'S14454-P14': [3, 23] };
  t(L.length === 35 && Object.keys(want).every(s => { const z = L.find(q => q.sid === s); return z && z.from === want[s][0] && z.to === want[s][1]; }) && L.filter(z => z.from === 0).length === 26 && L.filter(z => z.from === 0).reduce((a, z) => a + z.to + 1, 0) === 650, '중단 9대화 129턴 · 미착수 26대화 650턴');
  const st = RS.stateOf(P.plan[2].rows); t(st.simHist.length === 32 && st.prevUser.length === 16 && st.prevRes.length === 16 && st.prevRes.every(z => z.r.ok) && st.hist[1].t.length === 200 && !/\*\*/.test(st.hist[1].t), '앞 대화 상태 복원', [st.simHist.length, st.prevRes.length, st.hist[1].t.length]);
  for (const b of ['', ' ', ID0 + '+', '+' + ID0, ID0 + ' ', 'x', '2026-12-29', '2026-12-29/abc', '../2026-12-29/52354666153', ID0 + '+' + ID0]) t(RS.parse(b) === null, '잘못된 번호 거절: ' + b);
  /* ② 자료를 못 읽거나 번호가 틀리면 브라우저도 AI 도 안 부름 */
  { const n = launched, u = users; let r = await run('2026-12-29/900000001', 'luna;resume=2026-12-29/111111111', 9999); t(r.c === 2 && launched === n && users === u && !r.j.rows.length, '자료 없음 → 비용 0'); r = await run('2026-12-29/900000002', 'resume=엉뚱', 9999); t(r.c === 2 && launched === n && users === u, '번호 틀림 → 비용 0'); }
  /* ③ 중간에 멈추고 두 번 더 이어도 779턴이 빠짐·겹침 0 */
  const ids = [ID0], all = []; let left = 779;
  for (const [id, budget] of [['2026-12-29/900000011', 200], ['2026-12-29/900000012', 300], ['2026-12-30/900000013', 5000]]) { const { j } = await run(id, 'luna;resume=' + ids.join('+'), budget); ids.push(id); all.push(...j.rows.map(r => r.sid + '#' + r.i)); left -= j.rows.length;
    t(j.meta.resume.left === left && j.meta.resume.leftTurns.reduce((a, z) => a + z.to - z.from + 1, 0) === left && (budget > 779 || (j.rows.length >= budget && j.rows.length <= budget + 8)), `상한 ${budget}에서 멈추고 남은 턴을 적음`, [j.rows.length, j.meta.resume.left, left]); t(PW.init[4] === true, '일반 사용자와 같은 기본 모델(luna)로 시험', PW.init);
    if (id.endsWith('11')) { const a = asked.find(x => /P13 16\/24/.test(x.q)); t(!!a && a.hist.length === 6 && /S14443-P13#15/.test(a.hist[4].t) && a.u.length === 16, '중단된 대화는 앞 대화를 이어 받고 17번째 턴부터', a && [a.hist.length, a.u.length]); } }
  const prior = new Set(FX.rows.map(r => r.sid + '#' + r.i)); t(left === 0 && all.length === 779 && new Set(all).size === 779 && !all.some(k => prior.has(k)), '세 번 합쳐 779턴 · 겹침 0 · 앞 219턴 다시 묻지 않음', [all.length, new Set(all).size]);
  const fin = files[ids[3]].meta; t(fin.dialog.details.length === 40 && fin.dialog.details.every(d => d.seen === d.planned), '대화 판정은 앞 턴까지 합쳐 40대화 전체로');
  { const u = users, r = await run('2026-12-30/900000014', 'luna;resume=' + ids.join('+'), 5000); t(users === u && !r.j.rows.length, '다 끝난 뒤 다시 실행 → 비용 0'); }
  /* ④ 원래 계획과 어긋나면(시드·턴 수) 묻지 않음 */
  { const X = JSON.parse(JSON.stringify(FX)); X.meta.dialog.details[30].planned = 21; files[ID0] = X; const u = users; let err = ''; try { await run('2026-12-29/900000022', 'resume=' + ID0, 5000); } catch (e) { err = String(e.message); } t(/resume:mismatch/.test(err) && users === u, '턴 수가 지금 계획과 다르면 멈춤 · 비용 0', err); files[ID0] = FX; }
  /* ⑥ 반례 #945(12/29): 번호·계보·줄이 하나라도 어긋나면 브라우저도 AI 도 0 */
  { const zero = async (nm, only, prep) => { const sv = Object.assign({}, files); if (prep) prep(); const n = launched, u = users, r = await run('2026-12-29/900000099', only, 5); t(r.c === 2 && launched === n && users === u && asked.length === 0 && !r.j.rows.length, nm + ' → 비용 0', [r.c, launched - n, users - u]); Object.keys(files).forEach(k => delete files[k]); Object.assign(files, sv); };
    for (const o of ['luna;resume=', 'resume= ', 'resume', 'luna;resume', 'resume=' + ID0 + '+', 'resume=' + ID0 + ';resume=' + ID0, 'resum=' + ID0, 'luna;Resume=' + ID0, 'resume=' + ID0 + ';seed=2026-12-29#1', 'resume=' + ID0 + ';matrix=5']) await zero('잘못된 말: ' + o, o);
    const C = () => JSON.parse(JSON.stringify(FX)), mod = f => () => { const x = C(); f(x); files[ID0] = x; }, L = 'luna;resume=' + ID0;
    await zero('중간 턴 빠짐', L, mod(x => { x.rows = x.rows.filter(r => !(r.sid === 'S14443-P13' && r.i === 5)); })); await zero('같은 턴 두 번', L, mod(x => { x.rows.push(Object.assign({}, x.rows[3])); })); await zero('한 줄 시드 다름', L, mod(x => { x.rows[40].seed = '2026-12-28#14441'; }));
    await zero('한 줄 조합 다름', L, mod(x => { x.rows[40].combo = 'UNRELATED'; })); await zero('계획에 없는 대화', L, mod(x => { x.rows[40].sid = 'S99999-P01'; })); await zero('턴 범위 밖', L, mod(x => { x.rows[20].i = 21; })); await zero('턴 번호가 글자', L, mod(x => { x.rows[20].i = '20'; })); await zero('실행 번호가 주소와 다름', L, mod(x => { x.meta.run = 'Actions 1'; })); await zero('첫 파일이 이어 한 결과임', L, mod(x => { x.meta.resume = { of: ['2026-12-28/111111111'] }; }));
    const S2 = '2026-12-29/900000050', row = Object.assign({}, FX.rows.find(r => r.sid === 'S14443-P13' && r.i === 15), { i: 16 }), two = (m, r) => () => { files[S2] = { meta: Object.assign({ run: 'Actions 900000050', resume: { of: [ID0] } }, m), rows: [Object.assign({}, row, r)] }; };
    await zero('뒤 파일 계보 다름', L + '+' + S2, two({ resume: { of: ['2026-12-28/111111111'] } }, {})); await zero('뒤 파일 계보 없음', L + '+' + S2, two({ resume: undefined }, {})); await zero('뒤 파일 시드 다름', L + '+' + S2, two({}, { seed: '2026-12-28#14442' })); await zero('뒤 파일이 앞 턴을 또 함', L + '+' + S2, two({}, { i: 15 })); await zero('뒤 파일이 턴을 건너뜀', L + '+' + S2, two({}, { i: 17 }));
    two({}, {})(); { const r = await run('2026-12-29/900000051', L + '+' + S2, 9999); t(r.j.rows.length === 778 && r.j.meta.resume.left === 0, '대조: 바르게 이어 한 파일이면 778턴', r.j.rows.length); }
    two({}, { live: false, text: '', why: 'chat:budget' })(); { const r = await run('2026-12-29/900000052', L + '+' + S2, 9999); t(r.j.rows.length === 779, '답을 못 받고 끝난 턴은 다시 시험', r.j.rows.length); } }
  /* ⑦ 반례 #945 2차(12/29): 답 못 받은 마지막 턴은 '했음'이 아님 — 결과 요약과 다음 이어 하기 계산이 같음 · 중간의 답 없는 턴은 따로 · 그날 유효하지 않은 집중 조합 거절 */
  { dieAt = 778; const S9 = '2026-12-29/980000007', r = await run(S9, 'luna;resume=' + ID0, 9999); dieAt = Infinity; const m = r.j.meta.resume, L9 = RS.planOf([FX, r.j], [ID0, S9], { combo: SIM.comboAt, eng: 'v2' });
    t(m.left > 0 && m.left === L9.left && m.done === 778 && m.attempted === r.j.rows.length && m.left === 779 - m.done, '마지막 답을 못 받음: 요약의 남은 턴 = 다음 계획의 남은 턴', [m.attempted, m.done, m.left, L9.left]);
    const r2 = await run('2026-12-29/980000008', 'luna;resume=' + ID0 + '+' + S9, 9999); t(r2.j.rows.length === m.left && r2.j.meta.resume.left === 0, '남은 턴만 다시', r2.j.rows.length); delete files[S9]; delete files['2026-12-29/980000008'];
    const X = JSON.parse(JSON.stringify(FX)), z = X.rows.find(q => q.sid === 'S14443-P13' && q.i === 5); Object.assign(z, { live: false, text: '', why: 'timeout' }); files[ID0] = X; const r3 = await run('2026-12-29/980000009', 'luna;resume=' + ID0, 9999); files[ID0] = FX; t(r3.j.rows.length === 779 && JSON.stringify(r3.j.meta.resume.noAnswer) === '["S14443-P13#5"]', '대화 중간의 답 없는 턴은 검증 못 함으로 따로 적음', r3.j.meta.resume.noAnswer);
    const F0 = SIM.FOCUS[0].key, C = () => JSON.parse(JSON.stringify(FX)), n = launched, Y = C(); Y.rows.filter(q => q.sid === 'S14443-P13').forEach(q => { q.combo = F0; }); files[ID0] = Y; const r4 = await run('2026-12-29/980000010', 'luna;resume=' + ID0, 5); files[ID0] = FX; t(r4.c === 2 && launched === n && !r4.j.rows.length, '기간이 지난 집중 조합 → 비용 0', r4.c);
    t(SIM.comboAt(14440, 0, '2026-12-21') === F0 && SIM.comboAt(14441, 1, '2026-12-21') === SIM.COMBOS[14441 % SIM.COMBOS.length].key && SIM.comboAt(14440, 0, '2026-12-22') === SIM.COMBOS[14440 % SIM.COMBOS.length].key, '집중 조합은 그날 유효할 때 맨 앞 자리만'); }
  /* ⑧ 답 방식: 옛 답(v1)을 잰 결과에 새 답(v2)을 이어 붙이지 않음 · 화면이 다른 방식으로 답하면 바로 멈춤 */
  { const n = launched; files[ID0] = JSON.parse(JSON.stringify(FX)); files[ID0].rows.forEach(q => { delete q.eng; }); const r = await run('2026-12-29/980000011', 'luna;resume=' + ID0, 9999); t(r.c === 2 && launched === n && !r.j.rows.length, '실제 219턴(옛 답)에 새 답을 이어 붙이지 않음 → 비용 0', r.c);
    eng = 'v1'; const r1 = await run('2026-12-29/980000012', 'luna;v1;resume=' + ID0, 9999); t(r1.j.rows.length === 779 && PW.init[5] === '0' && r1.j.meta.eng.v1 === 779, '대조: v1 을 적으면 옛 답끼리는 이어짐', r1.j.rows.length); files[ID0] = FX;
    const r2 = await run('2026-12-29/980000013', 'luna;resume=' + ID0, 9999); t(!r2.j.rows.length && /^engine:v1/.test(r2.j.meta.stopDetail) && asked.length <= 10, '화면이 옛 답을 주면 첫 턴에서 멈춤', [asked.length, r2.j.meta.stopDetail]); eng = 'v2';
    const h = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8'); t(!/[^:] HY\.handle/.test(h) && (h.match(/\(v2On\(\) \? HYV2 : HY\)\.handle/g) || []).length >= 3, '시험 고리·표본 시험이 사람 화면과 같은 답 방식을 씀');
    t(/res: results\.map\(x => \(\{ tool: x\.tool, args: x\.args, r: x\.r,/.test(fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-v2.js'), 'utf8')), '새 답도 채점에 필요한 조건·도구 결과를 돌려줌'); }
  /* ⑨ 채점 AI·손님 역할 AI 가 답을 끝까지 봄(12/29 — 1,500자에서 잘려 '중간에 끊김'으로 감점) */
  { const S0 = realSim, long = '가'.repeat(2400) + ' 끝문장입니다', got = [], F = async (u, o) => { got.push(String((o && o.body) || '')); return { ok: true, json: async () => ({ output: [], usage: {} }) }; };
    await S0.judge('k'.repeat(30), { name: 'x', facts: 'y' }, [], '질문', { text: long, res: [{ tool: 'a', r: JSON.stringify({ ok: true, value: { 집합상가: '12.1%', 메모: '나'.repeat(1300), 소규모: '10.6%' } }) }] }, '', F, {}).catch(() => 0); await S0.user('k'.repeat(30), { name: 'x', facts: 'y', goals: 'z' }, [{ r: 'u', t: '질문' }, { r: 'b', t: long }], 3, 20, F).catch(() => 0);
    t(got.length >= 2 && got.slice(0, 2).every(b => /끝문장입니다/.test(b)) && /집합상가[^]*12\.1%/.test(got[0]) && /10\.6%/.test(got[0]), '채점·손님 역할에 답 전체와 종류별 값이 모두 전달됨', got.map(b => b.length)); }
  /* ⑤ 정기 상담형 시험도 기본은 일반 방문자와 같은 모델, mixed 를 적을 때만 섞음 */
  { await run('2026-12-29/900000032', 'resume=' + ID0, 5); t(PW.init[4] === true, '적지 않아도 luna'); await run('2026-12-29/900000033', 'mixed;resume=' + ID0, 5); t(PW.init[4] === false, 'mixed 면 섞음'); }
  global.fetch = realFetch; fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`ai-live-resume: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
