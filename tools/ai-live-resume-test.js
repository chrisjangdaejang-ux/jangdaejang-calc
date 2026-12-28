/* 멈춘 상담형 시험 이어 하기(engine #367 대표 12/29) — 유료 호출 0: 브라우저·AI·네트워크 모두 가짜로 두고 run.js 를 통째로 돌려 779턴이 빠짐·겹침 없이 이어지는지 · 실행: node tools/ai-live-resume-test.js */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), Module = require('module');
const RS = require('./ai-live/resume.js'), SIM = require('./ai-live/sim.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'ai-live-resume-1229.json'), 'utf8'));
FX.rows.forEach(r => { r.q = `앞 질문 ${r.sid}#${r.i}`; r.text = `**앞 답** ${r.sid}#${r.i} ` + '가'.repeat(260); r.res = [{ tool: 'acq_tax', args: {}, r: JSON.stringify({ ok: true, value: r.i }) }, { tool: 'x', args: {}, r: JSON.stringify({ ok: false }) }]; });
FX.meta.run = 'Actions 52354666153';
const ID0 = '2026-12-29/52354666153', files = { [ID0]: FX }, realFetch = global.fetch, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rs-'));
let asked = [], perTurn = 1, dieAt = Infinity, launched = 0, users = 0;
const pageOf = () => ({ on() {}, goto: async () => {}, waitForFunction: async () => {}, close: async () => {}, evaluate: async (fn, a) => { const s = String(fn);
  if (/\.ask\(/.test(s)) { if (asked.length >= dieAt) { return { live: false, why: 'chat:budget' }; } const [q, hist, u] = a; asked.push({ q, hist, u }); return { live: true, text: '답 ' + q, won: perTurn, tools: [], res: [], kind: 'ai', model: 'gpt-6-luna' }; }
  if (/status\(\)/.test(s)) return { ok: true, live: true }; if (/usage\(\)/.test(s)) return { ok: true, v: 'v-test', test: { total: { won: 0 }, today: { won: 0 } }, main: { left: 1, pct: 1, next7: 1 } }; return null; } });
const PW = { chromium: { launch: async () => { launched++; return { newContext: async () => ({ addInitScript: async (f, a) => { PW.init = a; }, newPage: async () => pageOf() }), close: async () => {} }; } } };
const load0 = Module._load; Module._load = function (r) { return r === 'playwright' ? PW : load0.apply(this, arguments); };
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
  /* ⑤ 정기 상담형 시험도 기본은 일반 방문자와 같은 모델, mixed 를 적을 때만 섞음 */
  { await run('2026-12-29/900000032', 'resume=' + ID0, 5); t(PW.init[4] === true, '적지 않아도 luna'); await run('2026-12-29/900000033', 'mixed;resume=' + ID0, 5); t(PW.init[4] === false, 'mixed 면 섞음'); }
  global.fetch = realFetch; fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`ai-live-resume: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
