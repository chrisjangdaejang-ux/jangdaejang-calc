/* 실제 AI 시험 개편(12/15) 로컬 시험 — 비용 0원·바깥 호출 없음
   ① 말투 층(style.js): 같은 시드 = 같은 결과 · 17개 시·도 전부 · 변형(오타·줄임말·음성) 결정적 · 프롬프트에 고정 예시 금지·시드
   ② 기준표(rubric.js·sim.js 채점 결과 읽기): 합산·합격 규칙·dialogEvidence 연동
   ③ 회귀 등록부(regress.js): 시드 사례·추가(fromRows)·고르기·재생(가짜 ask)·회귀 판정
   ④ 보고(report.js): 규칙 vs AI · 분류표 · 오류 유형 · 회귀 목록
   node tools/ai-live-overhaul-test.js */
'use strict';
const assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const ST = require('./ai-live/style.js'), RB = require('./ai-live/rubric.js'), RG = require('./ai-live/regress.js'), RP = require('./ai-live/report.js'), G = require('./ai-live/grade.js'), SIM = require('./ai-live/sim.js'), RUN = require('./ai-live/run.js'), ADD = require('./ai-live/regress-add.js');
let ok = 0, bad = 0;
const check = (name, cond, info) => { if (cond) ok++; else { bad++; console.log('  실패:', name, info !== undefined ? JSON.stringify(info).slice(0, 400) : ''); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ① 말투 층 */
{
  const a = ST.styleFor({ date: '2026-12-15', index: 7 }), b = ST.styleFor({ date: '2026-12-15', index: 7 }), c = ST.styleFor({ date: '2026-12-16', index: 7 }), d = ST.styleFor({ date: '2026-12-15', index: 8 });
  check('같은 시드 → 같은 말투 층', same(a, b));
  check('시드 문자열 기록(날짜#번호)', a.seed === '2026-12-15#7' && same(ST.parseSeed(a.seed), { date: '2026-12-15', index: 7 }) && ST.parseSeed('x') === null);
  check('날짜·번호가 다르면 다른 층', !same(a, c) && !same(a, d));
  const sidos = new Set(); for (let i = 0; i < 17; i++) sidos.add(ST.styleFor({ date: '2026-12-15', index: 100 + i }).region.sido);
  check('연속 17개 대화 = 17개 시·도 전부', sidos.size === 17, [...sidos]);
  const R = ST.regions();
  check('17개 시·도 모두 시·군·구 이름 있음', Object.keys(R).length === 17 && Object.values(R).every(x => x.length >= 1), Object.keys(R).map(k => k + R[k].length));
  check('실제 시·군·구 이름(색인): 서울 25개 안팎·경기 30개 이상', R['서울'].length >= 20 && R['경기'].length >= 25 && R['서울'].includes('강남구') && R['경기'].includes('양평군'), [R['서울'].length, R['경기'].length]);
  const regs = new Set(), kinds = new Set(); for (let i = 0; i < 200; i++) { const s = ST.styleFor({ date: '2026-12-20', index: i }); regs.add(s.register); s.mods.forEach(m => kinds.add(m)); }
  check('말투·변형 종류가 고르게 나옴(8말투·5변형)', regs.size === ST.REGISTERS.length && kinds.size === ST.MODS.length, [regs.size, kinds.size]);
  /* 변형 */
  const noise = { typo: 1, voice: 1, abbr: 1, space: 1 }, t0 = '강남구 아파트 3억 5천으로 갈아타기 하면 취득세 얼마예요 20평대 있어요';
  const n1 = ST.applyNoise(t0, noise, ST.rngOf('s:1')), n2 = ST.applyNoise(t0, noise, ST.rngOf('s:1')), n3 = ST.applyNoise(t0, noise, ST.rngOf('s:2'));
  check('같은 시드 → 같은 변형', n1 === n2 && n1 !== t0, n1);
  check('시드가 다르면 변형도 다름(여러 번 중 하나라도)', [3, 4, 5, 6, 7].some(i => ST.applyNoise(t0, noise, ST.rngOf('s:' + i)) !== n1) || n3 !== n1);
  check('음성 오류: 숫자 읽기(삼억 오천·이십평)', ST.voiceNums('3억 5천에 20평대') === '삼억 오천에 이십평대' && ST.voiceNums('6천만원') === '육천만원', ST.voiceNums('3억 5천에 20평대'));
  check('줄임말: 갈아타기→갈타 · 짧은 긍정→ㅇㅇ', ST.applyNoise('갈아타기 어때요', { abbr: 1 }, ST.rngOf('a')).includes('갈타') && ST.applyNoise('네', { abbr: 1 }, ST.rngOf('a')) === 'ㅇㅇ' && ST.applyNoise('아니요', { abbr: 1 }, ST.rngOf('a')) === 'ㄴㄴ');
  check('변형 0 이면 원문 그대로', ST.applyNoise(t0, { typo: 0, voice: 0, abbr: 0, space: 0 }, ST.rngOf('z')) === t0);
  let allKo = true; for (let i = 0; i < 60; i++) { const v = ST.applyNoise(t0, noise, ST.rngOf('k:' + i)); if (!v || /[�]/.test(v)) allKo = false; }
  check('변형 결과가 깨진 글자를 만들지 않음', allKo);
  const sp = ST.stylePrompt(a);
  check('프롬프트: 말투·지역·시드·고정 예시 금지', sp.includes(a.register) && sp.includes(a.region.label) && sp.includes(a.seed) && /그대로 쓰지 말고/.test(sp) && ST.stylePrompt(null) === '');
  check('사용자 역할 시스템 지시에 예시 문장 재사용 금지', /그대로 따라 쓰지 마/.test(fs.readFileSync(path.join(__dirname, 'ai-live', 'sim.js'), 'utf8')));
  /* 조합: 매도 시점 주제·모든 종류 */
  const types = new Set(SIM.COMBOS.map(c => c.type)), topics = new Set(SIM.COMBOS.map(c => c.topic));
  check('종류 9종 · 주제에 매도 시점·갈아타기·청약·재개발·재건축 포함', types.size === 9 && ['매도 시점', '갈아타기', '청약·분양', '재개발·재건축', '대출', '전세', '월세'].every(t => topics.has(t)), [...types]);
  check('정정·복귀·복합 조건 턴 지시(styleStage)', SIM.styleStage({ mods: ['정정·조건 변경'] }, 7, 20) !== '' && /change/.test(SIM.styleStage({ mods: ['정정·조건 변경'] }, 7, 20)) && /clarify/.test(SIM.styleStage({ mods: ['주제 전환 후 복귀'] }, 14, 20)) && SIM.styleStage({ mods: ['복합 조건 질문'] }, 3, 20) !== '' && SIM.styleStage(null, 7, 20) === '');
}

/* ② 기준표 */
{
  const full = k => Object.fromEntries(RB.KEYS.map(x => [x, k]));
  check('rb 읽기: -1·빈 값 = 해당 없음', same(RB.parseRb({ und: 2, data: -1, acc: 1, pro: 2, mem: null, next: 1, link: -1, honest: 2 }), { und: 2, data: null, acc: 1, pro: 2, mem: null, next: 1, link: null, honest: 2 }) && RB.parseRb(null) === null && RB.parseRb({}) === null);
  check('턴 실패 문구: 이해·정확·기억 0점만', same(RB.turnFails({ ...full(2), acc: 0, next: 0, mem: 0 }), ['채점: 기준표 수치·계산 정확 0점', '채점: 기준표 이전 대화 기억·연결 0점']));
  const turn = r => ({ ...r });
  const good = Array.from({ length: 20 }, () => full(2)), v0 = RB.dialogVerdict(good);
  check('모두 2점 → 합격 · 평균 2', v0.pass && v0.avg === 2 && !v0.reasons.length, v0);
  const v1 = RB.dialogVerdict(good.map((r, i) => i === 5 ? { ...r, acc: 0 } : r));
  check('정확 0점 한 턴 → 불합격', !v1.pass && v1.reasons.some(x => /수치·계산 정확 0점 1턴/.test(x)), v1);
  const v2 = RB.dialogVerdict(good.map((r, i) => i === 5 ? { ...r, mem: 0 } : r)), v3 = RB.dialogVerdict(good.map((r, i) => i === 5 ? { ...r, und: 0 } : r));
  check('기억·이해 0점도 불합격', !v2.pass && !v3.pass);
  const v4 = RB.dialogVerdict(good.map((r, i) => i === 5 ? { ...r, pro: 0, next: 0, link: 0, honest: 0, data: 0 } : r));
  check('다음 제안·링크·전문성 0점 한 턴은 평균 안이면 합격(필수 항목 아님)', v4.pass, v4);
  const v5 = RB.dialogVerdict(Array.from({ length: 10 }, () => ({ ...full(2), pro: 1, next: 1, link: 1, honest: 1, data: 1, und: 1, acc: 1, mem: 1 })));
  check('평균 1.5 미만이면 불합격(전부 1점 = 1.0)', !v5.pass && v5.avg === 1 && v5.reasons.some(x => /평균 1 < 1.5/.test(x)), v5);
  const v6 = RB.dialogVerdict(Array.from({ length: 10 }, () => ({ und: 2, data: null, acc: null, pro: 1, mem: null, next: 2, link: null, honest: null })));
  check('해당 없음(null)은 평균에서 제외 · 필수 항목이 전부 해당 없음이어도 0점 아님', v6.pass && v6.avg === 1.67, v6);
  check('채점 누락 턴이 있으면 불합격', !RB.dialogVerdict([full(2), null]).pass && RB.dialogVerdict([full(2), null]).reasons.some(x => /누락/.test(x)));
  const tbl = RB.itemTable([{ judge: { rb: { ...full(2), acc: 0, link: null } } }, { judge: { rb: full(2) } }, { judge: {} }]);
  check('항목표: 해당 턴 수·평균·0점·만점 비율', tbl.acc.n === 2 && tbl.acc.zero === 1 && tbl.acc.avg === 1 && tbl.acc.accuracy === 50 && tbl.link.n === 1, tbl.acc);
  /* dialogEvidence 연동 */
  const plans = [{ sid: 's', n: 20 }], mk = rbs => Array.from({ length: 20 }, (_, i) => ({ sid: 's', i, q: 'q' + i, text: 't' + i, live: true, ok: true, act: i === 10 ? 'switch' : 'clarify', judge: { i: 2, c: 2, n: 2, e: 2, why: '', rb: rbs(i) } }));
  check('dialogEvidence: 기준표 만점이면 후보', G.dialogEvidence(mk(() => full(2)), plans).candidates === 1);
  const e2 = G.dialogEvidence(mk(i => i === 3 ? { ...full(2), mem: 0 } : full(2)), plans);
  check('dialogEvidence: 기억 0점 → 후보 아님 + 이유 기록', e2.candidates === 0 && e2.details[0].reasons.some(x => /기준표: 이전 대화 기억·연결 0점/.test(x)) && e2.details[0].rubric && !e2.details[0].rubric.pass, e2.details[0]);
  check('dialogEvidence: rb 없는 예전 결과는 기존 규칙 그대로', G.dialogEvidence(mk(() => undefined), plans).candidates === 1);
  check('dialogEvidence: rb 가 일부 턴만 없으면 불합격', G.dialogEvidence(mk(i => i === 4 ? undefined : full(2)), plans).candidates === 0);
  /* 판정 AI 호출: 가짜 fetch — 요청 크기·기준표 줄·플래그·원래 뜻 포함, 결과 rb 읽음 */
  (async () => {
    let body = null;
    const f = async (u, opt) => { body = JSON.parse(opt.body); return { ok: true, status: 200, json: async () => ({ output: [{ content: [{ type: 'output_text', text: JSON.stringify({ intent: 2, context: 2, natural: 2, expert: 1, wrong: false, push: false, rb: { und: 2, data: 2, acc: 0, pro: 1, mem: 2, next: 1, link: -1, honest: -1 }, why: '숫자 근거 없음' }) }] }], usage: { input_tokens: 2000, output_tokens: 120 } }) }; };
    const hist = [{ r: 'u', t: '강남 아파트 5억' }, { r: 'b', t: '강남 아파트는 평균 18억 5천만 원이에요.' }];
    const jd = await SIM.judgeTurn('k'.repeat(30), { name: 'P', facts: 'f' }, hist, '삼억 오천이면?', { text: '3억 5천이면 어렵습니다.', res: [{ tool: 'recent_trades', r: JSON.stringify({ asOf: '2026-12-01', x: 1 }) }], links: 1 }, '답', f, { flagged: ['숫자 근거 없음(7억 ← x)'], links: 1, clean: '3억 5천이면?' });
    check('채점 호출: rb 읽고 정확 0점이면 턴 실패', jd.rb && jd.rb.acc === 0 && jd.rb.link === null && !jd.ok && jd.fails.includes('채점: 기준표 수치·계산 정확 0점'), jd.fails);
    const inp = body.input + body.instructions;
    check('채점 입력: 기준표·근거 없는 숫자·링크 수·앞 비서 숫자·원래 뜻', /und 질문 이해/.test(inp) && /자동 검사가 찾은 근거 없는 숫자/.test(inp) && /화면 링크 수[^\n]*1/.test(inp) && /앞서 비서가 말한 숫자/.test(inp) && /원래 뜻: 3억 5천이면/.test(inp));
    check('채점 입력 크기: 토큰 2,000 안쪽으로 작게(글자 6,500 이내)', inp.length < 6500 && body.max_output_tokens === 300, inp.length);
    const rate = (await SIM.judgeTurn('k'.repeat(30), { name: 'P', facts: 'f' }, [], 'q', { text: 'a' }, '', async () => ({ ok: true, status: 200, json: async () => ({ output: [{ content: [{ type: 'output_text', text: '{"intent":2,"context":2,"natural":2,"expert":2,"why":""}' }] }], usage: {} }) })));
    check('rb 를 안 주면 rb null(대화 판정에서 누락으로 처리)', rate.rb === null && rate.ok === true);
    report();
  })().catch(e => { console.error(e); process.exitCode = 1; });
}

/* ③ 회귀 등록부 */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rg-'));
{
  const reg = RG.loadRegistry(), ids = reg.map(c => c.id);
  check('시드 사례 5건: S001·S002(2)·F-sale-05·추천(단지 이름 아님)', reg.length >= 5 && ['S001-loan-range-1214', 'S002-villa-gap-1214', 'S002-villa-gap-no-1214', 'F-sale-05-1214', 'life-reco-not-complex-1215'].every(i => ids.includes(i)), ids);
  check('시드 사례: 상태는 fixed·open 중 하나(고치는 중은 open) · 질문·규칙 있음', reg.every(c => (c.status === 'fixed' || c.status === 'open') && c.user && (c.must.length || c.mustNot.length)));
  const byId = Object.fromEntries(reg.map(c => [c.id, c]));
  check('S001: 현금 1억5천·연봉 6천이 앞 말에 있음 + 집값 범위 필수', byId['S001-loan-range-1214'].prior.join(' ').includes('1억 5천') && byId['S001-loan-range-1214'].prior.join(' ').includes('6천') && byId['S001-loan-range-1214'].must.length >= 1);
  const GOODS = { 'S001-loan-range-1214': '대출까지 합치면 약 5억 원대 초반까지 보시면 돼요. 현금 1억 5천과 대출을 더한 값이에요.', 'F-sale-05-1214': '강남구에서 10억 이하 아파트는 도곡·개포 일부 단지가 있어요. 오피스텔은 제외했어요.', 'life-reco-not-complex-1215': '전세 10억 안에서 서울 살기 좋은 동네는 기준에 따라 달라요.', 'S002-villa-gap-1214': '자양동에서 같은 건물 매매 3억 2천만 원, 전세 2억 8천만 원 사례가 있어요.', 'S002-villa-gap-no-1214': '네, 알겠어요.' };
  const BADS = { 'S001-loan-range-1214': '현금은 얼마인가요? 알려 주세요.', 'F-sale-05-1214': '강남구 오피스텔 8억, 아파트 9억이 있어요.', 'life-reco-not-complex-1215': "'서울 가장 살기'라는 단지는 찾을 수 없어요.", 'S002-villa-gap-1214': '자양동 같은 건물 매매·전세 사례는 확인되지 않아요.', 'S002-villa-gap-no-1214': '알겠어요. 원하시면 다른 지역도 알려 드릴게요.' };
  Object.keys(GOODS).forEach(id => { check(`사례 통과 답 ${id}`, !RG.check(byId[id], GOODS[id], []).length, RG.check(byId[id], GOODS[id], [])); check(`사례 실패 답 ${id}`, RG.check(byId[id], BADS[id], []).length >= 1); });
  /* stable: 앞 답과 대출 숫자가 설명 없이 달라짐 */
  const c1 = byId['S001-loan-range-1214'];
  check('stable: 대출 숫자가 앞 답과 달라지면 실패', RG.check(c1, '대출은 4억 5천만 원까지 가능해요. 집값은 6억 정도까지요.', ['대출은 3억 2천만 원 정도 가능해요.']).some(x => /앞 답과 숫자가 설명 없이 달라짐/.test(x)));
  check('stable: 설명이 있으면 허용 · 같은 값이면 통과', !RG.check(c1, '대출은 4억 5천만 원까지 가능해요(DSR 기준을 바꿔서). 집값 6억.', ['대출은 3억 2천만 원 정도 가능해요.']).some(x => /앞 답/.test(x)) && !RG.check(c1, '대출은 3억 2천만 원이에요. 집값 4억 7천까지.', ['대출은 3억 2천만 원 정도 가능해요.']).some(x => /앞 답/.test(x)));
  /* 고르기 */
  const mix = [{ id: 'b', status: 'open', prior: ['a', 'b'], user: 'q', category: '토지×대출' }, { id: 'a', status: 'fixed', prior: [], user: 'q', category: '아파트×전세' }, { id: 'c', status: 'fixed', prior: ['1', '2', '3', '4'], user: 'q', category: '아파트×대출' }];
  check('고르기: fixed 먼저(회귀 감지) · 이름순', same(RG.select(mix, {}).map(c => c.id), ['a', 'c', 'b']));
  check('고르기: only·category·max', same(RG.select(mix, { only: 'b,c' }).map(c => c.id), ['c', 'b']) && same(RG.select(mix, { category: '아파트' }).map(c => c.id), ['a', 'c']) && RG.select(mix, { max: 1 }).length === 1);
  check('고르기: 예산 상한(턴당 4원: a=4 c=20 b=12 → 상한 25원이면 a·c)', same(RG.select(mix, { budget: 25, perTurn: 4 }).map(c => c.id), ['a', 'c']) && RG.select(mix, { budget: 3, perTurn: 4 }).length === 0);
  /* 재생(가짜 ask) */
  (async () => {
    const calls = []; const mkAsk = (fn) => async (t, h, u) => { calls.push({ t, h: h.length, u: u.length }); return fn(t); };
    const gradeFn = (x, ans, ctx) => G.grade(x, ans, ctx);
    const good = await RG.replayCase(byId['F-sale-05-1214'], mkAsk(() => ({ live: true, kind: 'hy', text: '강남구 10억 이하 아파트는 도곡·개포 일부 단지가 있어요. 오피스텔은 제외했어요.', tools: ['recent_trades'], won: 3 })), gradeFn);
    check('재생: 통과 행 · 회귀 아님', good.ok && !good.regression && good.won === 3 && good.turns === 1, good);
    const bad = await RG.replayCase(byId['F-sale-05-1214'], mkAsk(() => ({ live: true, kind: 'hy', text: '강남구 오피스텔 8억도 있어요.', won: 3 })), gradeFn);
    check('재생: fixed 사례가 실패하면 회귀(기존 기능 오류 발생)', !bad.ok && bad.regression === true && bad.fails.some(x => /오피스텔/.test(x)), bad);
    const op = await RG.replayCase({ ...byId['F-sale-05-1214'], status: 'open' }, mkAsk(() => ({ live: true, kind: 'hy', text: '오피스텔 8억', won: 1 })), gradeFn);
    check('재생: open 사례 실패는 회귀 아님', !op.ok && !op.regression);
    const dead = await RG.replayCase(byId['F-sale-05-1214'], mkAsk(() => ({ live: false, why: 'chat:fail' })), gradeFn);
    check('재생: 실제 AI 답이 아니면 판정 불가(회귀로 안 셈)', dead.inconclusive && !dead.regression && !dead.ok, dead);
    calls.length = 0; const s1 = await RG.replayCase(byId['S001-loan-range-1214'], mkAsk(t => ({ live: true, kind: 'hy', text: /집값/.test(t) ? '현금과 대출을 더해 약 5억 원까지 보시면 돼요.' : '대출은 3억 2천만 원 정도예요.', won: 2 })), gradeFn);
    check('재생: 앞 말을 순서대로 묻고 앞 대화를 쌓음(4번 · 마지막은 기록 6줄 · 앞 사용자 말 3개)', calls.length === 4 && calls[3].u === 3 && calls[3].h === 6 && s1.turns === 4 && s1.won === 8, calls);
    const sm = RG.summarize([good, bad, op, dead]);
    check('요약: 통과·실패·판정 불가·회귀 목록', sm.pass === 1 && sm.fail === 2 && sm.inconclusive === 1 && same(sm.regressed, [bad.id]) && same(sm.stillOpen, [op.id]) && sm.won === 3 + 3 + 1, sm);
    check('요약: open 사례가 통과하면 고쳐진 후보', same(RG.summarize([{ ...good, status: 'open' }]).fixedNow, [good.id]));
    check('요약: manual 사례는 통과해도 고침 후보가 아니라 의미 판정 대기', same(RG.summarize([{ ...good, status: 'open', manual: 1 }]).fixedNow, []) && same(RG.summarize([{ ...good, status: 'open', manual: 1 }]).manualOk, [good.id]));
    done3();
  })().catch(e => { console.error(e); process.exitCode = 1; });
}
/* 사례 추가(fromRows · 파일) */
const mkRow = (sid, i, q, o) => Object.assign({ sid, i, q, ok: true, live: true, text: '답 ' + i, kind: 'hy', combo: '아파트×대출', fails: [] }, o || {});
const rowsA = [mkRow('S001-P01', 0, '현금 1억 5천이에요'), mkRow('S001-P01', 1, '연봉 6천이요'), mkRow('S001-P01', 2, '강남 10억 이하 뭐 있어?', { ok: false, text: '강남 오피스텔 8억이 있어요.', fails: ['채점: 의도 벗어남'], judge: { why: '아파트를 물었는데 오피스텔 종류를 섞어 답함', rb: { und: 0, acc: 2, mem: 2, next: 1, next0: 0 } } }),
  mkRow('S001-P01', 3, '아니 됐어', { ok: false, text: '네. 원하시면 다른 단지도 알려 드릴게요.', fails: ['채점: 기준표 다음 제안 0점'], judge: { why: '끝내는 말에 또 제안', rb: { und: 2, acc: 2, mem: 2, next: 0 } } }),
  mkRow('S002-P02', 0, '서버 오류 턴', { ok: false, live: false, text: '', why: 'timeout', fails: ['실제 AI 답 아님'] }),
  mkRow('S002-P02', 1, '숫자 틀림', { ok: false, text: '7억 7천이에요', fails: ['숫자 근거 없음(7억 7천 ← 7억 7천이에요)'] })];
{
  const cs = RG.fromRows(rowsA, { run: '99', date: '2026-12-16' });
  check('fromRows: 실제 AI 답이 나온 실패 턴만(서버 오류 제외) → 3건', cs.length === 3 && !cs.some(c => c.user === '서버 오류 턴'), cs.map(c => c.id));
  const c1 = cs.find(c => c.user.includes('강남'));
  check('fromRows: 앞 사용자 말·출처·날짜·상태 open', same(c1.prior, ['현금 1억 5천이에요', '연봉 6천이요']) && c1.source === '99' && c1.date === '2026-12-16' && c1.status === 'open' && c1.id === '2026-12-16-S001-P01-2' && c1.category === '아파트×대출', c1);
  check('fromRows: 종류 오인 의견 → 오피스텔 금지 규칙', c1.mustNot.some(m => m.re.startsWith('오피스텔')) && RG.check(c1, '강남 오피스텔 8억', []).length === 1 && RG.check(c1, '강남 아파트 8억. 오피스텔은 제외했어요', []).length === 0, c1.mustNot);
  const c2 = cs.find(c => c.user === '아니 됐어');
  check('fromRows: 끝내는 말 뒤 제안 → 제안 금지 규칙', c2.mustNot.some(m => /원하시면/.test(m.re)) && RG.check(c2, '원하시면 더 알려 드릴게요', []).length === 1, c2.mustNot);
  const c3 = cs.find(c => c.user === '숫자 틀림');
  check('fromRows: 근거 없는 숫자 → 그 숫자 금지', c3.mustNot.some(m => /7억 7천/.test(m.re.replace(/\\/g, ''))), c3.mustNot);
  const man = RG.fromRows(rowsA, { only: 'S002-P02#1', must: '정규식1||정규식2', mustNot: '금지', status: 'fixed', date: '2026-12-16' });
  check('fromRows: only · 수동 규칙 · 상태', man.length === 1 && man[0].must.length === 2 && man[0].mustNot.some(m => m.re === '금지') && man[0].status === 'fixed');
  const added = RG.writeCases(cs, tmp), again = RG.writeCases(cs, tmp), back = RG.loadRegistry(tmp);
  check('writeCases: 파일 저장 · 같은 id 는 덮어쓰지 않음 · 다시 읽힘', added.length === 3 && again.length === 0 && back.length === 3 && back[0].prior !== undefined);
  /* CLI */
  const rf = path.join(tmp, 'result.json'); fs.writeFileSync(rf, JSON.stringify({ meta: { run: 'Actions 123', at: '2026-12-17 08:00 KST' }, rows: rowsA }));
  const dir2 = path.join(tmp, 'reg2'); const code = ADD.main(['--res=' + rf, '--dir=' + dir2, '--status=open']);
  check('regress-add CLI: 결과 파일 → 사례 3건', code === 0 && RG.loadRegistry(dir2).length === 3 && RG.loadRegistry(dir2)[0].source === '123' && RG.loadRegistry(dir2)[0].date === '2026-12-17');
}

/* ④ 보고 + 실행기 옵션 */
function done3() {
  const f = (o) => Object.assign({ sid: 'S001-P01', i: 0, ok: true, live: true, kind: 'hy', fails: [], combo: '아파트×대출' }, o);
  const rb2 = Object.fromEntries(RB.KEYS.map(k => [k, 2]));
  const rows = [f({ i: 0, judge: { rb: rb2 } }), f({ i: 1, ok: false, fails: ['숫자 근거 없음(7억 ← x)', '채점: 기준표 수치·계산 정확 0점'], judge: { rb: { ...rb2, acc: 0 }, why: '틀림' } }),
    f({ sid: 'S002-P02', combo: '빌라×전세', ok: false, fails: ['채점: 앞 문맥 놓침', '되물음 반복(현금)'], judge: { rb: { ...rb2, mem: 0 } } }), f({ sid: 'S002-P02', combo: '빌라×전세', i: 1, live: false, kind: '', why: 'chat:fail', ok: false, fails: ['실제 AI 답 아님(chat:fail)'] }),
    f({ sid: 'S003-P03', combo: '토지×거래량·거래 동향', kind: 'card', ok: false, fails: ['메뉴·카드로 끝남(card)'] }), f({ sid: 'S004-P04', ok: false, fails: ['채점: 의도 벗어남', '등록 사례: 있으면 안 되는 말(오피스텔)'], judge: { why: '종류 오인' } })];
  const ra = RP.ruleVsAi(rows);
  check('보고 ①: 실제 AI 답 vs 규칙 경로(카드·규칙 대체·오류) 개수', ra.total === 6 && ra.ai === 4 && ra.rule === 2 && Object.keys(ra.ruleWhy).length === 2 && ra.aiOk === 1, ra);
  const ca = RP.categories(rows);
  check('보고 ②: 조합·종류·주제·항목별 표', ca.combo['아파트×대출'].n === 3 && ca.kind['아파트'].n >= 3 && ca.topic['대출'].n === 3 && ca.items.acc.zero === 1 && ca.items.mem.zero === 1, ca);
  const et = RP.errorTypes(rows), tn = Object.fromEntries(et.map(e => [e.type, e.n]));
  check('보고 ③: 오류 유형 묶음(숫자·기억·규칙 대체·종류 오인·등록 사례)', tn['숫자·계산 오류'] === 1 && tn['앞 대화 기억·정정 반영 실패'] === 1 && tn['규칙·메뉴·카드로 대체(실제 AI 답 아님)'] === 2 && tn['질문 이해 실패(종류·지역·대상 오인)'] === 1 && tn['등록 사례 위반(회귀)'] === 1 && et[0].n >= et[et.length - 1].n, et);
  check('보고 ③: 유형 분류 예', RP.clusterOf('채점: 기준표 질문 이해 0점').startsWith('질문 이해') && RP.clusterOf('단정·권유(채점)').startsWith('제안') && RP.clusterOf('뭔지 모름') === '기타');
  const regRows = [{ id: 'A', status: 'fixed', ok: true, won: 4, turns: 1 }, { id: 'B', status: 'fixed', ok: false, regression: true, fails: ['등록 사례: 있으면 안 되는 말(오피스텔)'], won: 6, turns: 2 }, { id: 'C', status: 'open', ok: false, fails: ['x'], won: 2, turns: 1 }, { id: 'D', status: 'open', ok: false, inconclusive: true, why: 'timeout', won: 0, turns: 1 }];
  const S = RP.build({ rows, regRows, dialog: { planned: 4 }, verdicts: { a: { pass: true, avg: 1.9 }, b: { pass: false, avg: 1.2 } }, seeds: ['2026-12-15#1'], at: 'x', cost: { total: 400, assistant: 250, user: 50, judge: 100 } });
  check('보고 ④: 회귀 요약(회귀·아직 못 고침·판정 불가)', same(S.regress.regressed, ['B']) && same(S.regress.stillOpen, ['C']) && S.regress.inconclusive === 1 && S.regress.n === 4 && S.regress.won === 12, S.regress);
  check('보고 ⑤: 비용(대화당·턴당) · 대화 합격 수', S.cost.perDialog === 100 && S.cost.perTurn === 66.7 && S.cost.regress === 12 && S.rubric.pass === 1 && S.rubric.dialogs === 2, S.cost);
  const md = RP.markdown(S);
  check('markdown: 기존 기능 오류 발생 명시 · 5개 절 · 시드', /기존 기능 오류 발생[^\n]*B/.test(md) && /① 답 경로/.test(md) && /② 분류별/.test(md) && /③ 오류 유형/.test(md) && /④ 회귀 재생/.test(md) && /⑤ 비용/.test(md) && /2026-12-15#1/.test(md), md.slice(0, 300));
  check('markdown: 회귀 없으면 없음 / 재생 안 했으면 안내', /기존 기능 오류 발생: 없음/.test(RP.markdown(RP.build({ rows, regRows: [{ id: 'A', status: 'fixed', ok: true, won: 1 }], cost: {} }))) && /회귀 재생을 하지 않았어요/.test(RP.markdown(RP.build({ rows, regRows: [], cost: {} }))));
  check('JSON 직렬화 가능(summary.json)', JSON.parse(JSON.stringify(S)).regress.regressed[0] === 'B');
  const full = G.markdown({ n: 1, ok: 1, rate: 100, live: 1, liveRate: 100, won: 1, p50: 1, p95: 1, cats: {}, dom: {}, tools: {}, fixed: 0, stop: '' }, rows, { reportMd: md });
  check('G.markdown: 보고 절이 실패 발화 앞에 들어감(단계 요약에 포함)', full.indexOf('이번 실행 보고') > 0 && full.indexOf('이번 실행 보고') < full.indexOf('## 실패 발화'));
  /* 실행기 옵션(워크플로 입력은 only 칸으로) */
  const o1 = RUN.args(['--only=regress;seed=2026-12-15#17', '--sim=3']);
  check('run.args: only 칸의 regress·seed 토큰 풀기', o1.regress === '1' && o1.seed === '2026-12-15#17' && o1.only === '' && o1.sim === '3', o1);
  const o2 = RUN.args(['--only=regress-only']), o3 = RUN.args(['--only=J01,X02']), o4 = RUN.args(['--regress=1', '--regmax=3']);
  check('run.args: regress-only · 일반 only 그대로 · --regress 직접', o2.regress === '1' && o2.regressonly === '1' && o2.only === '' && o3.only === 'J01,X02' && !o3.regress && o4.regress === '1' && o4.regmax === '3');
  report();
}
let pending = 2;   // ② 비동기 · ③ 비동기(done3) 둘 다 끝나면 출력
function report() { if (--pending > 0) return; fs.rmSync(tmp, { recursive: true, force: true }); console.log(`ai-live-overhaul(실제 AI 시험 개편: 말투 층·기준표·회귀 등록부·보고): ${ok} 통과 · ${bad} 실패`); process.exitCode = bad ? 1 : 0; }
/* 12/15 집중 시험 1회차: 집예보 자체 화면 안내를 광고로 잡던 채점 오판 정리 */
{
  const src = require('fs').readFileSync(require('path').join(__dirname, 'ai-live/sim.js'), 'utf8');
  const ok = /집예보 자체 화면·도구 안내[^\n]*광고가 아님 — false/.test(src) && /바깥 특정 업체·다른 앱 이름/.test(src);
  console.log((ok ? '  통과: ' : '  실패: ') + '채점 기준: 집예보 자체 화면 안내는 광고 아님');
  if (!ok) process.exitCode = 1;
}
/* 홈 질문창 확인(대표 12/15 13:16): only=home-check — 네 환경·입력창 하나·문구·옛 칸 숨김·실제 AI */
{
  const HCm = require('./ai-live/home-check.js'), runSrc = require('fs').readFileSync(require('path').join(__dirname, 'ai-live/run.js'), 'utf8');
  const ok = HCm.PROFILES.map(p => p.id).join(',') === 'chrome,kakao,app,pc' && typeof HCm.readHome === 'function' && /t === 'home-check'\) o\.homecheck = '1'/.test(runSrc) && /require\('\.\/home-check\.js'\)\.runHomeCheck/.test(runSrc)
    && HCm.PROFILES.find(p => p.id === 'kakao').path === '?ext=1' && HCm.PROFILES.find(p => p.id === 'app').standalone === true;
  console.log((ok ? '  통과: ' : '  실패: ') + '홈 질문창 확인 4환경(크롬·카카오·설치 앱·PC) · only=home-check');
  if (!ok) process.exitCode = 1;
}
