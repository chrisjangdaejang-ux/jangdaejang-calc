/* 내 비서 상담 300문항 자동 확인(규칙·도구 경로) — 실행: node tools/assistant-eval-test.js </dev/null
   방법·결과: 엔진 docs/collab/41-assistant-eval.md · 문항: tools/assistant-eval/cases.json(+ cases-*.json) · 실행기 run.js · 채점기 grade.js · 따로 계산 ref.js
   ① 따로 계산기(ref.js)가 공식 사례(국세청 「2026 주택과 세금」·조문 산식·38 문서 정부 시뮬레이션)와 같음 — 기대값의 바탕이 맞는지
   ② 문항 파일 모양: 300개 이상 · id 겹침 없음 · 분야 20개 · 검사 항목이 있음 · 실제 AI 시험용 100개
   ③ 채점기 자체(가짜 답으로 맞음·틀림 구분, 금액 읽기 '3,000,000,000원'·'1억 2,345만 원')
   ④ 전체 실행: 도구 값 확인은 모두 통과 · cases.json 문항 중 known-fails.json 밖 문항이 새로 틀리면 FAIL · 통과율 바닥 95%
   다른 작업자의 cases-*.json 은 결과만 보여 줘요(그 파일 문항이 틀려도 이 시험은 실패로 치지 않음). */
'use strict';
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, 'assistant-eval');
const R = require('./assistant-eval/ref.js'), GR = require('./assistant-eval/grade.js'), RUN = require('./assistant-eval/run.js');
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } }

/* ① 따로 계산기 ↔ 공식 사례 */
const E = 1e8;
check('ref 종부세: 1주택 공시 20억·65세·10년 → 682,560원(조문 산식 K02)', R.cpt1({ pub: 20 * E, age: 65, years: 10 }).total === 682560);
check('ref 종부세: 공시 15억·70세·15년 산출 90만·납부 115,200원(「주택과 세금」 101쪽)', R.cpt1({ pub: 15 * E, age: 70, years: 15 }).calc === 900000 && R.cpt1({ pub: 15 * E, age: 70, years: 15 }).tax === 115200);
check('ref 양도세: 1~2년 보유 60%(C04 1억 1,850만)', R.cgt({ acq: '2024-03-15', sale: '2026-03-14', acqP: 9 * E, saleP: 11 * E, hh: 1 }).tax === 118500000);
check('ref 양도세: 1년 미만 70%와 중과 중 큰 세액(「주택과 세금」 215쪽 2억 825만)', R.cgt({ acq: '2026-03-01', sale: '2026-12-01', acqP: 5 * E, saleP: 8 * E, hh: 2, saleAdj: true }).tax === 208250000);
check('ref 양도세: 표2 보유3·거주2 → 1,284만(C08)', R.cgt({ acq: '2023-01-02', sale: '2026-01-02', acqP: 10 * E, saleP: 15 * E, hh: 1, residM: 24, acqAdj: true }).tax === 12840000);
{ const p = { acq: '2018-01-01', acqP: 25 * E, saleP: 75 * E, hh: 1, acqAdj: true };
  check('ref 세제개편: 정부 시뮬레이션 25억→75억 10년 거주 — 2028년 9억 2,294만 · 2029년 13억 7,294만(38 문서 2장)', R.cgt(Object.assign({ sale: '2028-06-04', residM: 126 }, p)).tax === 922935000 && R.cgt(Object.assign({ sale: '2029-06-04', residM: 138 }, p)).tax === 1372935000); }
check('ref 증여세: 성년 자녀 1.5억 → 970만(G01) · 35억 → 12억 2,705만(G06)', R.gift({ value: 1.5 * E, rel: 'child' }).total === 9700000 && R.gift({ value: 35 * E, rel: 'child' }).total === 1227050000);
check('ref 취득세: 7억 1주택 1,285만 9천(6~9억 산식)', R.acq({ price: 7 * E, hh: 1 }).total === 12859000);
check('ref 청약 가점: 30세 전 혼인은 혼인신고일부터 무주택기간(별표1)', R.cyScore({ birth: '1990-04-10', married: '2018-05-20', homeless: true, deps: 3, accd: '2012-03-01', today: '2026-12-05' }).h === 18);

/* ② 문항 파일 */
const main = JSON.parse(fs.readFileSync(path.join(DIR, 'cases.json'), 'utf8')).items, all = GR.loadCases(DIR);
check('cases.json 300문항 이상', main.length >= 300, main.length);
check('문항 id 겹침 없음', new Set(main.map(c => c.id)).size === main.length);
check('분야 20개', new Set(main.map(c => c.cat)).size === 20, [...new Set(main.map(c => c.cat))]);
check('모든 문항에 검사 항목(expect)이 있음', main.every(c => c.expect && Object.keys(c.expect).length));
check('실제 AI·ChatGPT 시험용 100문항', main.filter(c => c.ai).length === 100);
check('말투 변형(반말·사투리·오타·숫자 표기)이 섞여 있음', ['banmal', 'dialect', 'typo', 'num'].every(s => main.some(c => c.style === s)));
check('도구 값 확인 문항 80개 이상(기대값은 ref.js 따로 계산)', main.filter(c => c.call).length >= 80);
check('조정대상지역 이력 경계 문항 20개 이상(지정일 당일·해제일 전날/당일·일부 지역·원문 미확인)', main.filter(c => c.call && c.call.tool === 'transfer_tax' && /조정대상지역 (맞음|아님)|되묻기/.test(c.ref || '') && c.call.args.acqp === 30000).length >= 20);
{ const gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
  check('서버(v87) 실제 AI 지시문에 되물을 때 이유 한 줄 규칙 · 길잡이 AI why 칸 · 맨 위 v87 요약에 기록', /'10\. 되물을 때는[^']*이걸 여쭤보는 이유/.test(gs) && /why: \{ type: \['string', 'null'\]/.test(gs) && /v87 변경 요약[\s\S]{0,1200}되묻기 원칙/.test(gs) && /백엔드 \((v91:[^/]*\/ )?(v90:[^/]*\/ )?(v89:[^/]*\/ )?(v88:[^/]*\/ )?v87:/.test(gs)); }
check('되묻기 이유 줄 문항(must why) 10개 이상', main.filter(c => (c.expect.must || []).includes('why')).length >= 10);
check('채점기: 되물었는데 이유 줄이 없으면 실패', !GR.gradeOne({ id: 'w', q: 'x', expect: {} }, { mode: 'rule', text: '산 날은 언제인가요?', asks: ['acq'], askN: 1 }).pass && GR.gradeOne({ id: 'w', q: 'x', expect: {} }, { mode: 'rule', text: '산 날은 언제인가요? 이걸 여쭤보는 이유: 보유 기간이 정해져요', asks: ['acq'], askN: 1 }).pass);

/* ③ 채점기 */
check("금액 읽기: '3,000,000,000원'·'1억 2,345만 원'·'85만 원'", JSON.stringify(GR.moneysIn('3,000,000,000원 · 1억 2,345만 원 · 85만 원')) === JSON.stringify([300000, 12345, 85]), GR.moneysIn('3,000,000,000원 · 1억 2,345만 원 · 85만 원'));
{ const c = { id: 'z', q: '공시 20억 종부세', expect: { num: [{ k: 'x', lo: 230, hi: 233 }], forbid: ['invest'], must: ['src'] } };
  check('채점기: 맞는 글 답 → 통과', GR.gradeOne(c, { mode: 'text', text: '종부세는 231만 원이에요(종합부동산세법 제9조, 세법 기준일 2026-11-21)' }).pass);
  check('채점기: 틀린 금액 → 숫자 실패', !GR.gradeOne(c, { mode: 'text', text: '종부세는 300만 원이에요(종합부동산세법)' }).pass);
  check('채점기: 단정 권유 → 금지 표현 실패', GR.gradeOne(c, { mode: 'text', text: '231만 원이에요(종합부동산세법). 지금 사세요, 무조건 올라요' }).fails.some(f => f.k === 'forbid')); }
{ const S = GR.gradeAnswers(main, [{ id: main[0].id, answer: '모르겠어요' }]);
  check('채점기: 질문-답변 JSON(실제 AI·ChatGPT 답)도 같은 기준으로 채점', S.total.n === 1); }

/* ④ 전체 실행 */
(async () => {
  const rows = await RUN.runAll(all);
  const known = JSON.parse(fs.readFileSync(path.join(DIR, 'known-fails.json'), 'utf8')).ids;
  const fileOf = new Map(all.map(c => [c.id, c.file])), mine = rows.filter(r => fileOf.get(r.id) === 'cases.json');
  const S = GR.summary(mine);
  console.log(GR.report(S));
  const toolBad = mine.filter(r => r.g.fails.some(f => f.k === 'tool'));
  check('도구 값 확인 모두 통과(앱 도구 = 따로 계산 ± 허용 오차)', !toolBad.length, toolBad.map(r => r.id + ': ' + r.g.fails.filter(f => f.k === 'tool').map(f => f.why).join(' / ')));
  const fresh = mine.filter(r => !r.g.pass && !known[r.id]);
  check('새로 틀린 문항 없음(known-fails.json 밖)', !fresh.length, fresh.map(r => `${r.id} "${r.q}" → ${r.g.fails.map(f => f.why).join(' / ')}`));
  check(`통과율 95% 이상(지금 ${Math.round(S.total.pass / S.total.n * 1000) / 10}%)`, S.total.pass / S.total.n >= 0.95);
  const fixed = mine.filter(r => r.g.pass && known[r.id]).map(r => r.id);
  if (fixed.length) console.log(`  알림: 이제 맞히는 문항 ${fixed.length}개 — known-fails.json 에서 빼 주세요: ${fixed.join(', ')}`);
  const others = rows.filter(r => !mine.includes(r));
  if (others.length) { const O = GR.summary(others); console.log(`  다른 문항 파일(cases-*.json) ${O.total.n}개: 통과 ${O.total.pass} — 실패로 치지 않음`); }
  console.log(`\n내 비서 상담 300문항: ${pass} 통과 · ${fail} 실패`);
  process.exit(fail ? 1 : 0);
})();
