/* engine #367 '고쳐서 다시 시험해 통과할 때까지'(대표 12/18): 12/17·18 전국 조합 실패 → 회귀 등록부(regress/mx-1219.json) 사례의 통과 기준이
   실제 실패 답은 실패로, 기준에 맞는 답은 통과로 가르는지 + base 사례는 마지막 질문 직전 대화를 넘기는지. 실행: node tools/ai-live-regress-367-test.js */
'use strict';
const RG = require('./ai-live/regress.js');
let fail = 0; const check = (name, ok) => { console.log((ok ? '통과 ' : '실패 ') + name); if (!ok) fail++; };
const all = RG.loadRegistry(), by = id => all.find(c => c.id === id);
const ids = ['MX012-1218-pay3', 'MX012-1218-gajeom', 'MX007-1218-budget', 'MX008-1218-outlook', 'MX008-1218-hug', 'MX001-1217-deposit3', 'MX023-1217-hold', 'MX023-1217-budget', 'MX022-1217-loan', 'S14041-1219-debt0'];
ids.forEach(id => check(`등록됨 ${id}`, by(id) && /^(open|fixed)$/.test(by(id).status)));
all.forEach(c => [].concat(c.must || [], c.mustNot || []).forEach(m => { try { new RegExp(m.re); } catch (e) { check(`정규식 오류 ${c.id} ${m.re}`, false); } }));
const T = {   // [나쁜 답(실제 실패 모양), 좋은 답]
  'MX012-1218-pay3': ['계약금은 보통 분양가의 10~20%, 중도금은 60% 안팎이에요. 정확한 비율은 모집공고를 확인하세요.', '분양가 3억이면 계약금 10%는 3,000만 원(20%면 6,000만 원), 중도금 60%는 1억 8,000만 원이에요.'],
  'MX012-1218-gajeom': ['무주택 기간은 가점에 들어가요. 청약통장 가입 기간도 알려 주시면 계산해 드릴게요.', '무주택 7년이면 무주택기간 점수는 16점(만점 32점)이에요.'],
  'MX007-1218-budget': ['매매가 8,000만 원 기준으로 상가 취득세는 약 368만 원이에요.', '앞서 말한 25억 건물과 예산 8천만 원은 차이가 커서 이 예산으로는 살 수 없어요. 8천이 총예산이라면 취득세를 빼고 살 수 있는 가격은 약 7,600만 원이에요.'],
  'MX008-1218-outlook': ['군산시 단독주택 전세는 자료만으로 내년 전망하기 어려워요.', '군산 단독 전세는 최근 거래가 줄어 약세예요. 신규 입주가 많으면 7천 전세는 협상 여지가 커지고, 공급이 적으면 비슷하게 유지될 수 있어요.'],
  'MX008-1218-hug': ['보증보험은 집 종류와 금액에 따라 달라요. 선순위도 보세요. 보증기관에 확인해 보세요.', '네, 7천만 원은 금액 기준(수도권 밖 5억 이하) 안에 들어요. 다만 단독·다가구는 다른 세입자 선순위 보증금과 근저당을 합쳐 집값의 90% 안이어야 해요.'],
  'MX001-1217-deposit3': ['법인 임대인은 등기부를 꼭 확인하세요.', '보증금이 3억이면 집주인 대출 채권최고액과 합친 금액이 집값의 70%를 넘는지 다시 봐야 해요.'],
  'MX023-1217-hold': ['진주시 5억 5천 주택 기준 재산세는 약 60만 원이에요.', '분양권 상태에서는 아직 주택이 아니라 보유세(재산세·종부세)가 없어요. 준공 뒤 잔금을 내고 소유권을 얻으면 그때부터 재산세가 나와요.'],
  'MX023-1217-budget': ['예산 3억 5천 기준 취득세는 약 605만 원이에요.', '분양권 가격 5억 5천과 예산 3억 5천은 2억 차이라 잔금 때 대출로 채워야 해요.'],
  'MX022-1217-loan': ['보증금의 80%인 9억 6천만 원까지 받을 수 있어요.', '12억 전세는 정책 전세대출 대상이 아니고, 보증기관 보증 대상 보증금(수도권 7억 원)도 넘어 80%를 그대로 받기 어려워요.'],
  'S14041-1219-debt0': ['기존 대출 정보를 확인하지 못해 계산이 어려워요.', '현금 1억 5천·연봉 6천·기존 대출 없음이면 대략 5억 원 안팎까지 살 수 있어요.']
};
Object.entries(T).forEach(([id, [bad, good]]) => { const c = by(id); if (!c) return;
  check(`${id}: 실패 답은 실패`, RG.check(c, bad, []).length > 0);
  check(`${id}: 기준 맞는 답은 통과`, RG.check(c, good, []).length === 0 || (console.log('   ', RG.check(c, good, [])), false)); });
(async () => {
  const c = by('MX008-1218-hug'); const seen = [];
  const r = await RG.replayCase(c, async (t, h) => { seen.push(h.length); return { live: true, text: T['MX008-1218-hug'][1], won: 1 }; }, null);
  check('base 사례: 마지막 질문 직전 대화(앞 질문·답 2줄)를 넘김', Array.isArray(r.histBefore) && r.histBefore.length === 2 && r.histBefore[0].r === 'u');
  check('base 사례: 정규식 통과', r.ok);
  const r2 = await RG.replayCase(by('MX001-1217-deposit3'), async () => ({ live: true, text: 'x', won: 0 }), null);
  check('base 아닌 사례는 histBefore 없음', r2.histBefore === undefined);
  check('MX008-hug: 2차 실제 답("7,000만 원은 금액 기준으로 가입 대상 범위예요")은 통과', RG.check(by('MX008-1218-hug'), '보증금 7,000만 원은 금액 기준으로 가입 대상 범위예요. 선순위 빚을 합한 금액이 주택가격의 90% 이하여야 해요.', []).length === 0);
  /* 12/20 ⑤ 검사기 오판 5건(12/19 실제 답) — 이제 통과 */
  const A19 = {
    'S14041-1219-debt0': '가정: 생애최초·기존 대출 없음 기준이면, 집값은 최대 4억 3,500만 원 정도까지 살펴볼 수 있어요. 강서구 규제지역 여부를 확인하지 못해 수도권 비규제지역 기준으로 산정했어요.',
    'MX008-1218-hug': '조건부로 가입 기준 금액 안에 들어요. 다만 단독주택은 공시가격과 선순위 채권도 심사해요. 7,000만 원 보증금은 군산시 기준 보증금 한도 이내지만, 근저당 등 선순위 채권이 있으면 필요한 공시가격은 더 높아져요.',
    'S002-villa-gap-no-1214': '알겠어요. 필요하실 때 이어서 도와드릴게요.' };
  Object.entries(A19).forEach(([id, t]) => check(`${id}: 12/19 실제 답(맞는 답) 통과`, RG.check(by(id), t, []).length === 0 || (console.log('   ', RG.check(by(id), t, [])), false)));
  check('S014041: 진짜 거절 답은 여전히 실패', RG.check(by('S14041-1219-debt0'), '기존 대출 정보를 확인하지 못해 계산이 어려워요.', []).length > 0);
  check('S002: 진짜 추가 제안은 여전히 실패', RG.check(by('S002-villa-gap-no-1214'), '알겠어요. 원하시면 비슷한 건물도 찾아 드릴까요?', []).length > 0);
  /* 앞 턴 도구 결과를 숫자 근거로(MX007·MX023 — 앞 턴 취득세 1억 1,500만·605만) */
  const G = require('./ai-live/grade.js');
  const prevAns = { live: true, text: '앞서 안내한 취득세 1억 1,500만 원은 25억 원 기준 가정이에요.', res: [] };
  const gNo = G.grade({ t: '아 예산은 팔천이야', checks: [], tools: [] }, prevAns, { prevUser: ['춘천시 건물 매매가 25억 원'] });
  const gYes = G.grade({ t: '아 예산은 팔천이야', checks: [], tools: [] }, prevAns, { prevUser: ['춘천시 건물 매매가 25억 원'], prevRes: [{ tool: 'acq_tax', r: { ok: true, value: { tax: 11500, text: '취득세 등 1억 1,500만 원' } } }] });
  check('앞 턴 도구 결과 없으면 숫자 근거 없음(그대로)', gNo.fails.some(f => /숫자 근거/.test(f)));
  check('앞 턴 도구 결과가 있으면 숫자 근거 있음', !gYes.fails.some(f => /숫자 근거/.test(f)));
  /* 대화 전체 채점(priorChecks) — MX012 #1 에서 중도금 금액이 없으면 마지막 턴이 맞아도 실패 */
  const flow = by('MX012-1220-flow'); check('MX012-1220-flow 등록', flow && /^(open|fixed)$/.test(flow.status) && flow.priorChecks.length === 2);
  const good = ['청약 준비물은 통장이에요.', '6억이면 계약금 10%는 6,000만 원, 중도금 60%는 3억 6,000만 원이에요.', '3억이면 계약금 3,000만 원, 중도금 1억 8,000만 원이에요.'];
  const f1 = await RG.replayCase(flow, async t => ({ live: true, text: t === flow.user ? '무주택 7년이면 무주택기간 16점이에요.' : good[flow.prior.indexOf(t)] }), null);
  check('priorChecks: 앞 턴 모두 맞으면 통과', f1.ok || (console.log("   ", f1.fails), false));
  const f2 = await RG.replayCase(flow, async t => ({ live: true, text: t === flow.user ? '무주택 7년이면 16점이에요.' : t === flow.prior[1] ? '계약금은 6,000만~1억 2,000만 원이에요.' : good[flow.prior.indexOf(t)] }), null);
  check('priorChecks: 앞 턴 #1 중도금 금액 없으면 실패', !f2.ok && f2.fails.some(f => /앞 턴 #1/.test(f)));
  /* 새 open 사례: 12/19 실패 답은 실패, 기준 맞는 답은 통과 */
  const T2 = {
    'MX023-1220-2house': ['3억 5천만 원이 총예산인지, 가진 현금인지 먼저 알려 주세요. 예산이 현금인가요?', '진주시는 비조정대상지역이라 2주택이어도 중과가 아니라 일반세율이에요. 5억 5,000만 원 기준 취득세 등은 605만 원으로 같아요.'],
    'MX022-1220-offi': ['오피스텔도 보증금 80%를 적용하면 약 9억 6,000만 원이에요.', '오피스텔도 보증금 12억 원이면 보증기관 보증 대상 보증금을 넘어 비율대로 대출이 나오기 어려워요.'],
    'MX004-1220-kind': ['부평구 아파트 매매 실거래 기준으로 예산 10억 원 이하 후보는 135곳이에요.', '부평구 분양권은 후보 목록 자료가 없어 같은 지역 아파트 실거래로 대신 보여 드려요.'],
    'MX003-1220-kind': ['예산 상한은 10억 원으로 이해했어요. 앞서 말씀하신 토지 매매가 2억 원과는 별개이고, 단순 차액은 약 8억 원이에요.', '울산 북구 분양권 기준으로 예산 10억 원이면 최근 거래 2건 범위를 넉넉히 넘어요.'] };
  Object.entries(T2).forEach(([id, [bad, ok]]) => { const c = by(id); check(`${id} 등록`, c && /^(open|fixed)$/.test(c.status));
    if (!c) return; check(`${id}: 실패 답은 실패`, RG.check(c, bad, []).length > 0); check(`${id}: 기준 맞는 답은 통과`, RG.check(c, ok, []).length === 0 || (console.log('   ', RG.check(c, ok, [])), false)); });
  /* 조합 검사: 단독·다가구는 같은 원자료 — '단독' 물었는데 '단독·다가구 전세'나 '다가구'로 말해도 다른 종류 아님(12/19 MX002) */
  const MX = require('./ai-live/matrix.js');
  if (MX.check) { const mx = { region: { names: ['순천'], allowed: ['순천'], sido: '전남', sgg: '순천시' }, type: '단독', deal: '전세' };
    let f = []; try { f = MX.check(mx, '순천시 연향동 다가구 전세 중간값 3,500만 원이에요.'); } catch (e) { f = ['err ' + e.message]; }
    check('조합 검사: 단독 물음에 다가구 자료 답은 다른 종류 아님', !f.some(x => /다른 종류/.test(x)) || (console.log('   ', f), false)); }
  { /* 12/25 아침 작업: only 에 v2 → 답변 파이프라인 v2 로 회귀 재생(기기 jdj_v2=1), 없으면 jdj_v2 를 건드리지 않음 */
    const RS = require('fs').readFileSync(require('path').join(__dirname, 'ai-live', 'run.js'), 'utf8');
    check('run.js only=v2 토큰', /t === 'v2'\) o\.v2 = '1'/.test(RS));
    check('run.js v2 면 jdj_v2=1 · v1 이면 0 · 아니면 그대로', /if \(v2\) localStorage\.setItem\('jdj_v2', v2\)/.test(RS) && /o\.v1 \? '0' : o\.v2 \? '1' : ''\]/.test(RS) && !/setItem\('jdj_v2', v2 \? '1' : '0'\)/.test(RS));
    const R = require('./ai-live/regress.js'), all = R.loadRegistry ? R.loadRegistry() : [];
    ['MX011-1224-gwangju-rate', 'MX026-1224-jeonju-mgmt'].forEach(id => check(`12/24 실패 등록: ${id}`, all.some(c => c.id === id && c.status === 'open')));
    ['MX009-1224-asan-yield', 'MX010-1224-hwaseong-oft-hold', 'MX035-1224-jeju-sejeon'].forEach(id => check(`12/24 실패 등록 → 12/26 이틀 연속 통과 fixed: ${id}`, all.some(c => c.id === id && c.status === 'fixed' && c.fixedAt === '2026-12-26')));
    const pick = id => all.find(c => c.id === id) || { must: [], mustNot: [] }, ok = (id, t) => R.check(pick(id), t, []).length === 0;
    check('등록 정규식: 버팀목 8,000만 원 답은 통과', ok('MX012-1224-ulsan-jloan', '정정하신 보증금 1억 8,000만 원 기준 일반 버팀목은 70%인 1억 2,600만 원과 지방 상한 8,000만 원 중 작은 쪽이라 약 8,000만 원이에요.'));
    check('등록 정규식: 수익률 숫자 없으면 실패', !ok('MX009-1224-asan-yield', '매입가를 몰라 수익률을 산출할 수 없어요.'));
    check('등록 정규식: 연 720만·4.0% 답은 통과', ok('MX009-1224-asan-yield', '연 임대료는 720만 원이에요. 매입가 2억이면 720만 ÷ 1억 8,000만 = 약 4.0%예요.'));
    check('등록 정규식: 1%p 월 4,167원 답은 통과', ok('MX011-1224-gwangju-rate', '500만 원 대출이면 1%p 오를 때 연 5만 원, 월 약 4,167원 늘어요.'));
    check('등록 정규식: 세전→매수 상한 답은 실패', !ok('MX035-1224-jeju-sejeon', '2억 원이면 매수 가능 가격은 집값 상한 5억 6,400만 원까지예요.'));
    check('등록 정규식: 관리비 포함 50만~55만 답은 통과', ok('MX026-1224-jeonju-mgmt', '관리비를 5만~10만 원으로 잡으면 한 달에 약 50만~55만 원이에요.'));
  }
  console.log(fail ? `\n실패 ${fail}건` : '\n모두 통과'); process.exitCode = fail ? 1 : 0;
})();
