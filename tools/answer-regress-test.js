/* 상설 회귀 판정 시험(CI — 실제 AI 호출 없음, 대표 12/22 22:08 ⑦)
   ① 저장된 운영 답(tools/fixtures/regress-live-1223.json — 12/22~23 운영 실제 AI 답 + 412px 화면 점검)이 상설 사례(tools/ai-live/regress/*.json)를 모두 통과
   ② 일부러 틀린 답(표 빠짐·카드 과다·숫자 틀림·날짜 빠짐·정렬 뒤집힘·가로 넘침·경쟁사 이름·출처 없는 시세)은 판정이 잡아냄
   ③ 상설 세트가 14개 범주(아파트·빌라·오피스텔·단독·상가·건물·토지·분양권·청약·세금·대출·전월세·재개발·지번)를 모두 덮음
   실행: node tools/answer-regress-test.js · 운영 결과 판정: node tools/answer-regress.js 결과.json */
'use strict';
const R = require('./answer-regress.js'), F = require('./fixtures/regress-live-1223.json');
let fail = 0, n = 0;
const check = (name, ok, extra) => { n++; if (!ok) { fail++; console.log('✗ ' + name, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } else console.log('✓ ' + name); };
const cases = R.loadCases();
const J = R.judge(F, cases), bad = J.filter(x => x.fails.length);
check(`① 저장된 운영 답 ${J.length}턴 모두 통과(사례 맞춘 턴 ${J.filter(x => x.case).length})`, !bad.length, bad.slice(0, 5));
const ST = cases.filter(c => /^ST-/.test(c.id));
['아파트', '빌라', '오피스텔', '단독', '상가', '건물', '토지', '분양권', '청약', '세금', '대출', '전월세', '재개발', '지번'].forEach(k => check(`③ 상설 세트 범주: ${k}`, ST.some(c => c.category.indexOf(k) === 0)));
const pick = id => { const c = cases.find(x => x.id === id); const r = F.find(x => x.turns[0].q.replace(/\s/g, '') === c.user.replace(/\s/g, '')); return { c, t: r && JSON.parse(JSON.stringify(r.turns[0])) }; };
const mut = (id, fn) => { const { c, t } = pick(id); if (!t) return null; fn(t); return R.judgeTurn(t, c); };
let f;
f = mut('ST-CY-low', t => { t.ui.tables = 0; }); check('② 표 빠짐 → 표 누락', f && f.some(x => /표 누락/.test(x)), f);
f = mut('ST-CY-low', t => { t.a = t.a.replace(/(\d{4}년\s*\d{1,2}월)\s*\d{1,2}일/g, '$1').replace(/(\d{4})\.(\d{1,2})\.\d{1,2}/g, '$1.$2'); }); check('② 모집공고일 빠짐 → 잡힘', f && f.some(x => /모집공고일/.test(x)), f);
f = mut('ST-CY-low', t => { const ks = (t.a.match(/\d{1,2}~\d{1,2}점/g) || []).slice(0, 3); if (ks.length === 3) { t.a = t.a.replace(ks[0], '@@').replace(ks[2], ks[0]).replace('@@', ks[2]); } }); check('② 낮은 순이 뒤집힘 → 정렬 오류', f && f.some(x => /정렬 오류/.test(x)), f);
f = mut('ST-LAND-zone', t => { t.a = t.a.replace(/80\s*%/g, '100%'); }); check('② 조례 용적률 숫자 틀림 → 잡힘', f && f.some(x => /용적률/.test(x)), f);
f = mut('ST-TREND', t => { t.ui.ovf = true; t.ui.cards = 3; }); check('② 412px 가로 넘침 → 잡힘', f && f.some(x => /412px/.test(x)), f);
f = mut('ST-TAX-acq', t => { t.a += '\n참고로 직방 시세도 비슷해요.'; }); check('② 경쟁사 이름 → 잡힘', f && f.some(x => /경쟁사/.test(x)), f);
f = mut('ST-TAX-acq', t => { t.a += '\n이 동네 시세는 평당 3,000만 원 정도예요.'; }); check('② 출처 없는 지역 시세 → 잡힘', f && f.some(x => /출처 없는 시세/.test(x)), f);
f = R.judgeTurn({ q: 'x', a: '답', tr: [{ live: true }], ui: { cards: 2 } }, { ui: { cards: 0 } }); check('② 불필요한 카드 → 잡힘', f.some(x => /불필요한 카드/.test(x)), f);
f = R.judgeTurn({ q: 'x', a: '기준이 없는 답', tr: [{ live: true }], ui: {} }, { ui: { date: true } }); check('② 날짜 누락 → 잡힘', f.some(x => /날짜 누락/.test(x)), f);
/* ④ 앞 말이 있는 사례는 같은 앞 말일 때만(ChatGPT calc #1002 8239870992 — 마지막 말만 같은 다른 대화에 규칙 강제 5/8 거짓 실패) */
{ const live = a => [{ live: true }], C = { id: 'X-ctx', user: '관리비까지 하면 한 달에 얼마쯤 들어요?', prior: ['군산시 아파트 월세 보증금 1천만 원에 월 40만', '아 월세는 70만 원까지예요'], must: [{ re: '(8\\d|9\\d)\\s*만', why: '월 85만~95만' }], mustNot: [] };
  const C0 = { id: 'X-noprior', user: '그냥 질문', prior: [], must: [{ re: '꼭', why: '꼭' }], mustNot: [] };
  const conv = (prior, a) => ({ id: 'r', turns: prior.map(q => ({ q, a: '앞 답 2026년 12월', tr: live() })).concat([{ q: C.user, a, tr: live() }]) });
  const j1 = R.judge([conv(['월세 120만 원 원룸이에요', '관리비는 10만 원이래요'], '월세 120만 원에 관리비 10만 원을 더하면 한 달에 130만 원이에요.')], [C]).pop();
  check('④ 같은 마지막 말 · 다른 앞 말 → 사례 규칙 안 씀(정답 130만 통과)', !j1.case && !j1.fails.length, j1);
  const j2 = R.judge([conv(C.prior, '관리비 자료가 없어 월 총액을 특정하기 어려워요.')], [C]).pop();
  check('④ 같은 마지막 말 · 같은 앞 말 → 사례 규칙 씀(옛 실패 답 잡힘)', j2.case === 'X-ctx' && j2.fails.length > 0, j2);
  const j3 = R.judge([conv(['다른 말', '군산시 아파트 월세 보증금 1천만 원에 월 40만', '아 월세는 70만 원까지예요'], '관리비 15만 원을 더하면 한 달에 약 85만 원이에요.')], [C]).pop();
  check('④ 앞 말 끝부분이 같으면(더 긴 대화) 사례 규칙 씀 · 정답 통과', j3.case === 'X-ctx' && !j3.fails.length, j3);
  check('④ prior 없는 사례는 예전처럼 마지막 말만으로', R.pickCase([C0], ['아무 말']) === C0 && R.pickCase([C, C0].filter(c => c.user === C0.user), []) === C0);
  check('④ 같은 말 사례 여럿이면 앞 말 맞는 것 먼저(덮어쓰기 없음)', R.pickCase([Object.assign({}, C0, { user: C.user }), C], C.prior) === C); }
console.log(`\n${n - fail}/${n} 통과`);
process.exit(fail ? 1 : 0);
