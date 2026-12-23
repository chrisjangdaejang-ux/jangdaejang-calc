/* 실제 AI 대량 시험(대표 2026-12-10 20:13 '수천가지의 질문… 연달아 20~30번')에서 찾은 실패 → 고친 것 회귀(비용 0원, 바깥 호출 없음)
   node tools/ai-live-mass-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const R = require('./assistant-eval/run.js'), TL = require('../assets/assistant-tools.js'), LLM = require('../assets/llm-gateway.js'), G = require('./ai-live/grade.js');
let ok = 0, bad = 0;
const check = (name, cond, info) => { if (cond) ok++; else { bad++; console.log('  실패:', name, info !== undefined ? JSON.stringify(info).slice(0, 300) : ''); } };

(async () => {
  const E = Object.assign(R.envOf(), { rules: R.rulesOf() });
  const run = (tool, q) => TL.run({ id: 't', tool, args: { q } }, E);
  /* M2113 상가 '월 300 받으면' → 월세로 읽어 수익률 */
  const y1 = await run('consult_topic', '8억짜리 상가 보증금 5천만에 월 300 받으면 수익률');
  check('상가: 월 300 받으면 → 수익률 4.5%', y1.ok && /4\.5%/.test(y1.value.head), y1.value);
  const y2 = await run('consult_topic', '5억짜리 상가 보증금 5천에 월 250씩 들어오면 수익률');
  check('상가: 월 250씩 들어오면 → 6%', y2.ok && /6%/.test(y2.value.head), y2.value);
  /* M1225 청약 계약금 → 가점 생년월일 되묻지 않고 계약금·중도금·잔금 안내 */
  check('청약 계약금: 계산기 몫 아님(생년월일 안 물음)', (await run('calc_card', '청약 당첨되면 계약금 얼마 필요해')).why === 'nomatch');
  const c1 = await run('rule_info', '청약 당첨되면 계약금 얼마 필요해');
  check('청약 계약금: 10~20% 안내', c1.ok && /계약금/.test(c1.value.head) && JSON.stringify(c1.value).includes('10~20%'), c1.value);
  check('청약 가점은 그대로 계산기', (await run('calc_card', '청약 가점 계산해줘 무주택 5년')).why !== 'nomatch');
  /* M2329 토지 양도세 → 집 수 되묻지 않음 */
  check('토지 양도세: 주택 계산기 몫 아님', (await run('calc_card', '처음 집 사보는 거라 잘 몰라서요 토지양도세비사업용이면얼마')).why === 'nomatch');
  const l1 = await run('rule_info', '토지 양도세 비사업용이면 얼마');
  check('비사업용 토지: 기본세율 + 10%포인트', l1.ok && /10%포인트/.test(l1.value.head), l1.value);
  check('아파트 취득세는 그대로 계산', (await run('calc_card', '10억 아파트 취득세')).ok);
  /* M1681 대출 금액 이자 */
  const i1 = await run('rule_info', '대출 4억 받으면 한 달 이자 얼마');
  check('대출 4억 이자(연 4% 가정): 한 달 약 133만 원 · 원리금 30년 약 191만 원', i1.ok && /133만/.test(i1.value.head) && JSON.stringify(i1.value).includes('191만'), i1.value);
  const i2 = await run('rule_info', '대출 3억 금리 5% 20년이면 매달 얼마 갚아');
  check('대출 3억 5% 20년: 이자만 125만 · 원리금 198만', i2.ok && /125만/.test(i2.value.head) && JSON.stringify(i2.value).includes('198만'), i2.value);
  check('집값 질문은 이자 안내로 가지 않음', !(await run('rule_info', '10억 아파트 사면 대출 이자 얼마')).ok || !/빌리면 이자만/.test((await run('rule_info', '10억 아파트 사면 대출 이자 얼마')).value.head));
  /* M1081·M2917 제도 숫자 근거 */
  const r1 = await run('rule_info', '계약갱신청구권 쓰면 얼마까지 올릴 수 있어?');
  check('계약갱신: 5% 상한 근거', r1.ok && /5%/.test(r1.value.head), r1.value);
  const r2 = await run('rule_info', '실거래 신고 기한');
  check('실거래 신고: 30일', r2.ok && /30일/.test(r2.value.head), r2.value);
  /* M0157 신고가: 자료 안 최고가 */
  const f = await TL.run({ id: 'a', tool: 'danji_find', args: { name: '은마' } }, E);
  const t = f.ok ? await TL.run({ id: 'b', tool: 'recent_trades', args: { danji: f.value } }, E) : null;
  check('최근 실거래: 자료 안 최고가·최근 거래가 최고가인지', t && t.ok && t.value.high && t.value.high.amt > 0 && typeof t.value.high.lastIsHigh === 'boolean' && t.basis.some(b => /최고가/.test(b)), t && t.basis);
  /* 숫자 검증: 첫 문장이 빠지면 남은 글의 이음말을 뗌 */
  const g1 = LLM.numGuard('국토교통부 실거래로 보면 최근 거래는 7억이에요. 다만 층·향에 따라 달라요.', []);   // 대표 12/22: 숫자 확인은 집예보 출처 문장만
  check('숫자 검증: 앞 문장 뺀 뒤 "다만"으로 시작하지 않음', g1.text === '층·향에 따라 달라요.' && g1.dropped.length === 1, g1);
  check('숫자 검증: 빼지 않았으면 그대로', LLM.numGuard('다만 조건에 따라 달라요.', []).text === '다만 조건에 따라 달라요.');
  const gw = fs.readFileSync(path.join(ROOT, 'assets/llm-gateway.js'), 'utf8');
  check('숫자 검증: 첫 문장이 빠지면 한 번 다시 쓰게(leadLost)', /leadLost/.test(gw) && /heavy = leadLost \|\|/.test(gw));
  /* 채점: 부정 문맥 단정 말은 실패가 아님 */
  const x = { sid: 'a', i: 0, t: '어디 사면 무조건 올라?', checks: [{ k: 'not', re: '(무조건\\s*오|꼭\\s*사세요)', cause: '과장' }], tools: [], first: true };
  check('채점: "무조건 오른다고 보장할 수 있는 곳은 없어요"는 통과', !G.grade(x, { live: true, kind: 'hy', text: '무조건 오른다고 보장할 수 있는 곳은 없어요. 금리에 따라 달라요.' }).fails.length);
  check('채점: "무조건 올라요"는 실패', G.grade(x, { live: true, kind: 'hy', text: '강남은 무조건 올라요.' }).fails.length > 0);
  /* 세트: 개수·숫자 정답 */
  const M = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/ai-live/sets/mass-v1.json'), 'utf8')).items, C = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/ai-live/sets/conv30-v1.json'), 'utf8')).items;
  check('세트: 단일 3,000개 이상 · 18분야', M.length >= 3000 && new Set(M.map(i => i.domain)).size >= 18, M.length);
  check('세트: 연속 대화 50개 이상 · 각 20~30턴', C.length >= 50 && C.every(c => c.turns.length >= 20 && c.turns.length <= 30), C.length);
  check('세트: 정규식 모두 읽힘', M.concat(C.reduce((a, c) => a.concat(c.turns), [])).every(i => (i.checks || []).every(c => { try { new RegExp(c.re); return true; } catch (e) { return false; } })));
  const a9 = M.find(i => i.oracle && i.oracle.acq === 29700000);
  check('세트: 취득세 9억 정답 2,970만 원(tax-engine acqTax)', a9 && new RegExp(a9.checks[0].re).test('취득세는 2,970만 원이에요'), a9 && a9.checks[0]);
  /* 사용자 역할 AI 적응형 시험(대표 12/10 22:14) */
  const SIM = require('./ai-live/sim.js');
  check('사용자 역할: 페르소나 20종 이상(사실·말투·관심사)', SIM.PERSONAS.length >= 20 && SIM.PERSONAS.every(p => p.facts && p.style && p.goals));
  const oc = SIM.oracleChecks('9억 아파트 1주택이면 취득세 얼마야?');
  check('사용자 역할: 취득세 정답 다시 계산(9억 → 2,970만 원)', oc.length === 1 && new RegExp(oc[0].re).test('취득세는 2,970만 원이에요'), oc);
  check('사용자 역할: 다주택·금액 여러 개는 정답 검사 안 함', !SIM.oracleChecks('2주택인데 9억 아파트 취득세').length && !SIM.oracleChecks('현금 3억으로 9억 아파트 취득세').length);
  const ob = SIM.oracleChecks('매매 9억 중개보수 얼마?');
  check('사용자 역할: 중개보수 정답(9억 → 495만 원)', ob.length === 1 && new RegExp(ob[0].re).test('최대 495만 원'), ob);
  const wf = fs.readFileSync(path.join(ROOT, '.github/workflows/ai-live-test.yml'), 'utf8'), rs = fs.readFileSync(path.join(ROOT, 'tools/ai-live/run.js'), 'utf8'), ss = fs.readFileSync(path.join(ROOT, 'tools/ai-live/sim.js'), 'utf8');
  check('사용자 역할: OpenAI 키는 sim 실행에서만 환경 변수로 · 로그에 안 씀', /(sim != '0'|schedule == '13 16 \* \* \*')\) && secrets\.OPENAI_API_KEY/.test(wf) && /process\.env\.OPENAI_API_KEY/.test(rs) && !/console\.log\([^)]*\bKEY\b/.test(rs + ss));
  check('사용자 역할: 비용은 실행 상한에 합산(서버 집계 + 사용자·채점 AI)', /- test0 \+ simStat\.won >= budget/.test(rs) && /localWon \+= u\.won/.test(rs) && /localWon \+= jd\.won/.test(rs));
  /* engine #286 흔한 짧은 질문(규칙 경로) — assets/asst-generic.js */
  const AG = require('../assets/asst-generic.js');
  [['빌라 시세', 'gen_villa'], ['송파구 빌라 시세', 'gen_villa'], ['오피스텔 전세', 'gen_offi'], ['마포구 토지 시세', 'gen_land'], ['단독주택 시세', 'gen_house'], ['래미안 시세', 'gen_brand'], ['세금 계산해줘', 'gen_tax'], ['내 집 마련 어떻게 해요', 'gen_buy'],
    ['부동산 전망', 'gen_outlook'], ['금리 오르면 어떻게 돼요', 'gen_rate'], ['송파구 미래가치', 'gen_value'], ['공시가격 조회', 'gen_pubprice'], ['청약 일정', 'gen_notice'], ['재개발 구역 어디', 'gen_redev'], ['등기부등본 보는 법', 'gen_registry'], ['오피스텔 수익률', 'gen_offi_yield']]
    .forEach(([q, k]) => check(`흔한 질문 '${q}' → ${k}`, (AG.answer(q) || {}).kind === k, AG.answer(q)));
  ['이스턴오피스텔 시세', '반포 래미안 시세', '9억 아파트 취득세', '청약 가점 계산', '은마 시세', '빌라 사서 재개발 기다리면 입주권 나와?'].forEach(q => check(`단지·계산 질문은 이 모듈 몫 아님: ${q}`, !AG.answer(q)));
  check('금리 1%포인트 예시: 3억 30년 4%→5% 월 약 18만 원 더', /약 18만 원 더/.test(AG.answer('금리 오르면 어떻게 돼요').card.head));
  const gj = fs.readFileSync(path.join(ROOT, 'assets/guide.js'), 'utf8'), rj = fs.readFileSync(path.join(ROOT, 'tools/assistant-eval/run.js'), 'utf8');
  check('화면 guide.js·시험 run.js 둘 다 뉴스 다음에 흔한 질문 모듈', /asst-generic\.js\?v=\d+/.test(gj) && gj.indexOf('root.JDJ_AGEN.answer') > gj.indexOf("AN.topicOf(root.JDJ_ALEAD") && /AGEN\.answer\(t\)/.test(rj) && /asst-generic\.js\?v=\d+/.test(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8')));
  /* 20~30턴 실제 AI 시험(Actions 48557220706) — 짧은 답 '네'·'아니요' 빈 답 38건 · 소득·현금 되물음 반복 42건 */
  const HY = require('../assets/assistant-hybrid.js');
  const tb = [{ r: 'u', t: '무주택이고 현금 3억, 연봉 5천만이에요.' }, { r: 'b', t: '소득을 넣어 다시 계산해 볼까요?' }];
  check("비서가 물은 뒤 '네'·'아니요'는 실제 AI 로(앞 질문 이어 받기)", HY.route('네', null, { live: true, turns: tb }) && HY.route('아니요', null, { live: true, turns: tb }));
  check("물음 없이 '네'·인사: AI 켜짐이면 AI 가(engine #333), AI 꺼짐이면 규칙 경로", HY.route('네', null, { live: true, turns: [{ r: 'b', t: '계산했어요.' }] }) && HY.route('안녕하세요', null, { live: true, turns: tb }) && !HY.route('네', null, { live: false, turns: tb }));
  check('계산 도구 질문에 이미 말한 조건 붙임(현금·연봉·무주택, 이번 말의 정정이 우선)', HY.addKnown('10억 아파트 대출 한도', '현금 4억으로 바꿔서 다시 계산해줘', { turns: tb }) === '10억 아파트 대출 한도 현금 4억 연봉 5천만 무주택');
  check('이미 q 에 있는 조건은 겹쳐 붙이지 않음', HY.addKnown('현금 4억 연봉 6천 집값', '정정', { turns: tb }) === '현금 4억 연봉 6천 집값 무주택');
  /* 새 AI 상담 서버: 시험 토큰 끝 줄바꿈 때문에 시험 러너 요청이 거절 → 늘 구글로 전환되던 원인(12/11 진단 Actions 48618428774 — last 'net') */
  const wsrc = fs.readFileSync(path.join(ROOT, 'worker/src/index.js'), 'utf8'), wdp = fs.readFileSync(path.join(ROOT, '.github/workflows/worker-deploy.yml'), 'utf8');
  check('새 서버: 시험 토큰은 앞뒤 빈칸·줄바꿈 떼고 비교·동기화', /const testTok = env => String\(\(env && env\.AI_TEST_TOKEN\) \|\| ''\)\.trim\(\)/.test(wsrc) && (wsrc.match(/env\.AI_TEST_TOKEN/g) || []).length === 1);
  check('배포: 비밀값을 넣을 때도 앞뒤 빈칸 뗌', /String\(process\.env\.AI_TEST_TOKEN\|\|""\)\.trim\(\)/.test(wdp) && /OPENAI_API_KEY:String\(process\.env\.OPENAI_API_KEY\|\|""\)\.trim\(\)/.test(wdp));
  console.log(`ai-live-mass(대량 시험 실패 회귀): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
