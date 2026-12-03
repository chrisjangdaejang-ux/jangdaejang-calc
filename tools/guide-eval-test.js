/* 자체 AI 채점기(tools/guide-eval.js) 확인 — 실행: node tools/guide-eval-test.js </dev/null
   ① 문항 파일 모양(id 겹침 없음·고민 id 가 시나리오에 있음·값 이름이 채점 가능한 것)
   ② 씨앗 문항이 길잡이 학습 예문(tools/guide-test.js)을 그대로 베끼지 않음
   ③ 채점 규칙 자체(가짜 문항으로 맞음·되묻기·값 틀림 구분)
   ④ 동네 이름 사전이 다른 낱말에 잘못 걸리지 않음('이 문제'·'성수기'·'옥수수'·'부동산 중계')
   ⑤ 씨앗 문항 처리 비율이 85% 아래로 떨어지지 않음(개선 뒤 기준 — 공식 300+ 문항(#143)은 따로 잼) */
'use strict';
const fs = require('fs'), path = require('path');
const E = require('./guide-eval.js'), G = require('../assets/guide-core.js');
const { D, ctx } = E.loadData();
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } }
const KEYS = ['region', 'sido', 'cash', 'income', 'price', 'dep', 'wdep', 'wrent', 'acqp', 'salep', 'pub', 'area', 'own', 'houses', 'kids', 'newly', 'myscore', 'endMonth', 'stage'];
const ids = new Set(D.sc.map(s => s.id)), seen = new Set(), guideSrc = fs.readFileSync(path.join(__dirname, 'guide-test.js'), 'utf8');
for (const s of E.sets()) for (const it of s.items) {
  check(`${s.name}/${it.id}: id 겹침 없음`, !seen.has(it.id)); seen.add(it.id);
  check(`${it.id}: 질문 글이 있음`, typeof it.q === 'string' && it.q.length >= 2);
  check(`${it.id}: 정답 고민이 시나리오에 있음(또는 null)`, it.sc === null || ids.has(it.sc), it.sc);
  check(`${it.id}: 함께 맞게 보는 고민도 시나리오에 있음`, (it.ok || []).every(x => ids.has(x)), it.ok);
  check(`${it.id}: 값 이름이 채점 가능한 것`, Object.keys(it.slots || {}).every(k => KEYS.indexOf(k) >= 0), it.slots);
  if (s.name === 'seed') check(`${it.id}: 학습 예문을 그대로 쓰지 않음`, guideSrc.indexOf("'" + it.q + "'") < 0, it.q);
}
check('씨앗 문항 50개 이상', E.sets('seed')[0].items.length >= 50);

/* ③ 채점 규칙 */
const r1 = E.grade({ id: 'z1', cat: 'z', q: '연봉 8천인데 대출 한도는', sc: 'loan_limit', slots: { income: 8000 } }, D, ctx);
check('맞는 문항 → 처리', r1.intent && r1.slotsOk && r1.handled, r1);
const r2 = E.grade({ id: 'z2', cat: 'z', q: '연봉 8천인데 대출 한도는', sc: 'acq_tax', slots: { income: 8000 } }, D, ctx);
check('고민이 다르면 → 처리 아님', !r2.intent && !r2.handled);
const r3 = E.grade({ id: 'z3', cat: 'z', q: '연봉 8천인데 대출 한도는', sc: 'loan_limit', slots: { income: 9000 } }, D, ctx);
check('값이 다르면 → 처리 아님(고민은 맞음)', r3.intent && !r3.handled && r3.slotBad.length === 1 && r3.slotBad[0].got === 8000, r3.slotBad);
const r4 = E.grade({ id: 'z4', cat: 'z', q: '오늘 날씨 좋네요', sc: null }, D, ctx);
check('관계없는 말을 못 알아들으면 → 맞음', r4.intent && r4.handled);
check('되묻기는 맞음에 넣지 않음', E.run([{ id: 'z5', cat: 'z', q: '다음 달 이사인데 뭐부터 준비해야 해요', sc: 'move_time' }], D, ctx).handled === 0);
check('지역은 끝 낱말로도 비교', E.slotOk('region', '분당구', { region: { name: '성남시 분당구' } }) && !E.slotOk('region', '중구', { region: { name: '강남구' } }));

/* ④ 동네 이름 사전 */
const reg = q => (G.extract(q, ctx).region || {}).name || null;
check('목동 → 양천구', reg('목동 아파트 시세') === '양천구');
check('판교 → 성남시 분당구', reg('판교 30평대 얼마') === '성남시 분당구');
check('구 이름이 있으면 그 구가 먼저(송파구 + 목동 → 송파구)', reg('송파구랑 목동 중 어디') === '송파구');
for (const q of ['이 문제 좀 풀어 주세요', '성수기에 이사하면 비싸요', '옥수수 가격', '부동산 중계 수수료']) check(`'${q}' 는 지역으로 읽지 않음`, reg(q) === null, reg(q));
check("'12억짜리' 는 집값(앞에 연소득이 있어도)", G.extract('연소득 9천에 12억짜리 사면', ctx).money.price === 120000);
/* Codex P2(웹 PR #27) 4건 */
check("'월세 80만원짜리' 는 월세 · '매수가 6억짜리' 는 산 값", G.extract('월세 80만원짜리 원룸', ctx).money.wrent === 80 && G.extract('매수가 6억짜리 집 팔면', ctx).money.acqp === 60000);
check("'집 두 채 가격 합산 15억' 은 소득이 아님 · '부부합산 8천' 은 소득", G.extract('집 두 채 가격 합산 15억 종부세', ctx).money.income === undefined && G.extract('부부합산 8천 디딤돌', ctx).money.income === 8000);
check("'디딤돌 대출 질문 정리해 주세요' 의 '문정' 은 지역 아님", reg('디딤돌 대출 질문 정리해 주세요') === null, reg('디딤돌 대출 질문 정리해 주세요'));
check("'부산 송도' 는 인천 연수구가 아님 · '인천 송도' 는 연수구", reg('부산 송도 아파트 취득세 얼마') === null && reg('인천 송도 아파트 취득세') === '연수구');
check("'아파트 8억 정도로 알아보는데' 는 집값 · '4억 정도로 재개발' 은 현금", (m => m.cash === 30000 && m.price === 80000)(G.extract('현금 3억 있어요. 서울 송파구 아파트 8억 정도로 알아보는데 대출 한도는?', ctx).money) && G.extract('4억 정도로 재개발 들어갈 곳', ctx).money.cash === 40000);
{ const C2 = Object.assign({}, ctx, { sgg: ctx.sgg.concat([{ code: '41111', name: '수원시 장안구', sido: '경기도', short: '경기' }]) });
  const rg = q => (G.extract(q, C2).region || {}).name || null;
  check("'수원 정자동' 은 성남시 분당구가 아님 · '수원 판교' 같은 다른 시 이름이면 비움", rg('경기 수원 정자동 아파트 5억 디딤돌 되나요') !== '성남시 분당구' && rg('수원 판교 아파트') === null && rg('판교 아파트') === '성남시 분당구'); }
{ const cp = require('child_process'); let code = 0; try { cp.execFileSync('node', [path.join(__dirname, 'guide-eval.js'), '--set=없는묶음', '--min=0.9'], { stdio: 'ignore' }); } catch (e) { code = e.status; }
  check('없는 묶음을 채점하면 실패로 끝남(빈 채점이 통과로 보이지 않게)', code === 1, code); }
check("'결혼 3년차' 는 신혼, '결혼 10년차' 는 아님", G.extract('결혼 3년차 디딤돌', ctx).newly === 'y' && G.extract('결혼 10년차 디딤돌', ctx).newly === undefined);

/* ⑤ 처리 비율 바닥 */
const R = E.run(E.sets('seed')[0].items, D, ctx);
check(`씨앗 문항 처리 비율 85% 이상(지금 ${R.rate.handled}%)`, R.rate.handled >= 85, R.misses.map(m => m.id));
check('씨앗 문항 값 읽기 95% 이상', R.rate.slots >= 95, R.rate);

console.log(`\n자체 AI 채점기: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
