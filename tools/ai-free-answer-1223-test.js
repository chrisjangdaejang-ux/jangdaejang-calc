/* 대표 12/23 22:42·22:46 — '결혼 2년, 청약저축 본인 7년2개월, 성남 분당, 어떤 청약?' 답이 결론 상자·핵심 수치 칸·'가점 9점' 카드로 양식화되고
   집예보 청약 예정 단지·주변 경쟁률/커트라인은 안 나오던 것.
   ① AI 답 본문 그대로: 결론 상자(hy-lead)·핵심 수치 타일(kpis) 없음, 계산 카드는 계산을 물었을 때만(CALC_Q)
   ② 청약 가점: 세 항목 중 빠진 게 있으면 일부 점수를 내지 않고 빠진 항목만 한 번에 물음(왜 묻는지·'대충' 선택) — 대충이면 범위
   ③ 청약 질문 + 지역 → cy_notices(그 시·군·구에 없으면 같은 시·도 — 밝힘)·cy_nearby 를 미리 붙임(cyPre)
   실행: node tools/ai-free-answer-1223-test.js (자료는 tools/fixtures/cy 사본 — 없으면 ③ 건너뜀 표시) */
'use strict';
const fs = require('fs'), path = require('path');
const AT = require('../assets/assistant-tools.js'), H = require('../assets/assistant-hybrid.js'), AS = require('../assets/answer-schema.js'), AR = require('../assets/answer-render.js'), CY = require('../assets/asst-cy-notices.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } else console.log('✓ ' + k); };
(async () => {
  /* ① 화면 구조 */
  const S = AS.build({ kind: 'ai', t: '분당구에는 지금 공고가 없어요. 신혼부부 특공을 먼저 보세요.\n\n본문 설명이에요.', nums: [{ what: '가입 개수', value: '1인 1계좌', basis: 'x' }] });
  const h = AR.body(S, { esc: s => String(s) });
  check('① 결론 문단은 상자(hy-lead) 없이 본문 그대로 · 핵심 수치 타일 없음', !/hy-lead/.test(h) && /분당구에는 지금 공고가 없어요/.test(h) && S.kpis.length === 0 && !/hy-k/.test(h.replace(/hy-ai|hy-explain|hy-evidence/g, '')), h.slice(0, 300));
  const calcQ = ['서울 강남구 상가 12억 사면 취득세?', '월세 60이면 수익률 다시 계산해줘', '공실 3개월 가정하면?', '팔 때 양도세는? 5년 보유 후 6억에 판다면', '제주 계획관리지역 1000㎡ 땅에 몇 평까지 지어?', '무주택 5년 부양가족 3명이면 가점 몇 점?'];
  const plainQ = ['결혼 2년, 청약저축 본인 7년2개월, 성남 분당, 어떤 청약?', '신혼부부 특공 조건이 뭐야?', '마포 아파트 시세', '청약통장 은행 바꿀 수 있어?'];
  check('① 계산 카드는 계산을 물었을 때만(금액·세금·수익률·가점·~이면?) — 제도·자격·시세 질문엔 안 붙임', calcQ.every(q => H.CALC_Q.test(q)) && plainQ.every(q => !H.CALC_Q.test(q)), { calc: calcQ.filter(q => !H.CALC_Q.test(q)), plain: plainQ.filter(q => H.CALC_Q.test(q)) });
  const HS = fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-hybrid.js'), 'utf8');
  check('① 앞 계산 질문을 이어 바꾸는 짧은 말(\'해운대 말고 수영구는?\')은 계산 카드 유지', /말고\|는\\s\*\[\?？\]\?\$/.test(HS) && /CALC_Q\.test\(lastU\)/.test(HS));
  const S2 = AS.build({ kind: 'ai', t: '답', tbl: { cap: '예정 공고', head: ['단지'], rows: [['A']] }, tbl2: { cap: '비교군 지난 청약 결과 — 최근 모집공고 순', head: ['단지', '경쟁률'], rows: [['B', '7.3:1']] } });
  check('③ 청약 예정 공고 표 아래 주변 지난 당첨 결과 표(tbl2)도 화면 표로', S2.tables.length === 2 && S2.tables[1].rows[0][1] === '7.3:1' && /hy\.tbl2 = \{ cap: v\.tbl\.cap/.test(HS), S2.tables.map(t => t.cap));
  /* 주제 바뀜(ChatGPT 12/23 운영 재현: 집합건물·월세 대화 뒤 청약 질문이 '토지를 월세 150만 원에 임차' 조건표를 끌고 옴) */
  const U = ['서울 마포구 공덕동 오피스텔 호실 시세 얼마야? 월세 150 받을 수 있어?', '그 호실 대지권은 어떻게 확인해?'];
  check('④ 새 주제(청약) 질문은 앞 대화 조건(월세 150)을 끌고 오지 않음 · \'그 집 팔면\'·\'세금까지 생각하면?\'·\'5년 보유 후 6억에 판다면\' 같은 이어 묻기는 유지',
    H.topicSwitch('결혼한 지 2년 됐고 청약저축 내 명의로 7년 2개월 납입했고 경기도 성남시 분당구에 거주 중인데 어떤 청약 넣으면 좋을까?', { users: U }) === true
    && H.topicSwitch('그 집 팔면 양도세는 얼마나 나와? 5년 보유', { users: ['마포 래미안 시세 얼마야?'] }) === false
    && H.topicSwitch('세금까지 생각하면?', { users: ['그럼 상가 5억에 월세 250이면?'] }) === false
    && H.topicSwitch('팔 때 양도세는? 5년 보유 후 6억에 판다면', { users: ['대출 3억 받으면 수익률은? 금리 4.5%', '세금까지 생각하면?'] }) === false);
  { const T = require('../tax/tax-engine.js'), E0 = { T, today: '2026-12-24' };
    const a1 = await H.acqPre('전북 전주 상가 2억 사면 취득세랑 농특세 다 합치면?', E0), a2 = await H.acqPre('마포 아파트 9억 취득세', E0), a3 = await H.acqPre('상가 5억에 사서 6억에 팔면 양도세', E0);
    const cvd = H.calcViewsOf([{ tool: 'acq_tax', r: a1.r }, { tool: 'acq_tax', r: Object.assign({}, a1.r, { assume: ['가정: 개인 매수'] }) }]);
    check('① 같은 계산표가 두 번(미리 계산 + AI 재호출) 나오지 않음 — 한 장, 가정 줄은 합침', cvd.length === 1 && cvd[0].assume.indexOf('가정: 개인 매수') >= 0, cvd.length);
    check('① 주택 외 취득세 + 금액 → acq_tax 계산표를 후보로 먼저(AI 가 규칙 안내만 불러 계산표가 빠지던 것) · 주택·양도세는 아님', a1 && a1.args.kind === 'comm' && a1.r.value.total === 920 && a1.r.value.calcView && a2 == null && a3 == null, a1 && a1.args); }
  /* 독립 검증 12/24 02:33 HOLD 변형 대량 — 부정·정정·해지·없음·모름·미혼·이혼·사별·범위 초과 · 짧은 주제 전환 · 총점 상충 */
  { const Fx = (...t) => H.cyFacts(t);
    const CASES = [
      [['배우자 통장은 없어요', '배우자 통장 12년, 본인 통장 7년'], f => f.spouse_acc_months === 'none' && f.acc_months === 84],
      [['아내는 청약통장 안 만들었어', '아내 통장 3년'], f => f.spouse_acc_months === 'none'],
      [['남편 통장은 해지했어요', '남편 통장 5년'], f => f.spouse_acc_months === 'none'],
      [['배우자 통장은 잘 모르겠어', '배우자 통장 2년'], f => f.spouse_acc_months_unknown === true && f.spouse_acc_months == null],
      [['청약통장 7년이 아니라 해지했어요', '본인 통장 7년'], f => f.acc_months === 'none'],
      [['청약통장은 없어요', '통장 10년'], f => f.acc_months === 'none'],
      [['통장은 가입 안 했어요'], f => f.acc_months === 'none'],
      [['통장 기간은 잘 모르겠어요', '통장 10년'], f => f.acc_months_unknown === true],
      [['무주택 기간은 몰라요', '무주택 5년'], f => f.nohome_years_unknown === true && f.nohome_years == null],
      [['부양가족은 잘 몰라', '부양가족 2명'], f => f.deps_unknown === true],
      [['부양가족 10명으로 정정', '부양가족 2명'], f => f.deps === 6],
      [['부양가족 없어요', '부양가족 3명'], f => f.deps === 0],
      [['무주택 7년이 아니라 3년'], f => f.nohome_years === 3],
      [['무주택 5년 아니고 4년이야'], f => f.nohome_years === 4],
      [['통장 12년이 아니라 9년'], f => f.acc_months === 108],
      [['무주택 4년으로 할게', '무주택 3년이고 부양가족 1명'], f => f.nohome_years === 4 && f.deps === 1],
      [['아내 통장 2년 6개월이야', '통장 7년'], f => f.spouse_acc_months === 30 && f.acc_months === 84],
    ];
    const badF = CASES.filter(([t, ok]) => !ok(Fx(...t))).map(([t]) => [t[0], Fx(...t)]);
    check(`④ 청약 사실 부정·정정·해지·없음·모름·범위 초과 변형 ${CASES.length}개 — 최근 말의 상태(없음·모름)가 앞 숫자를 이김`, !badF.length, badF);
    const W = [['결혼 안 했어요. 미혼입니다', 'n'], ['미혼이에요', 'n'], ['아직 결혼 전이에요', 'n'], ['이혼했어요', 'n'], ['사별했어요', 'n'], ['돌싱이에요', 'n'], ['결혼 3년 차예요', 'y'], ['아내랑 둘이 살아요', 'y'], ['신혼부부예요', 'y']];
    const badW = W.filter(([t, w]) => H.cyFix({ args: {}, miss: ['married'] }, [t]).args.married !== w).map(([t]) => [t, H.cyFix({ args: {}, miss: ['married'] }, [t]).args.married]);
    check(`④ 결혼 여부: 미혼·이혼·사별·'결혼 안 했어요'를 기혼보다 먼저(${W.length}개)`, !badW.length, badW);
    const n1 = await AT.TOOLS.chungyak.run(H.cyFix({ args: { acc_months: 84, nohome_years: 5, deps: 2 }, miss: [] }, ['청약통장 7년이 아니라 해지했어요', '본인 통장 7년, 무주택 5년, 부양가족 2명']).args, {});
    const n2 = await AT.TOOLS.chungyak.run(H.cyFix({ args: { married: 'y', spouse_acc_months: 144, acc_months: 84, nohome_years: 5, deps: 2 }, miss: [] }, ['배우자 통장은 없어요', '배우자 통장 12년, 본인 통장 7년, 무주택 5년, 부양가족 2명']).args, {});
    const n3 = await AT.TOOLS.chungyak.run(H.cyFix({ args: { acc_months: 84, nohome_years: 5, deps: 2 }, miss: [] }, ['무주택 기간은 몰라요', '본인 통장 7년, 무주택 5년, 부양가족 2명']).args, {});
    check('④ 해지 → 통장 0점(가점제 불가 안내) · 배우자 통장 없음 → 배우자 점수·\'최대 3점 더\' 없음 · 무주택 모름 → 확정 점수 대신 물음', n1.ok && n1.value.total === 27 && /통장 없음/.test(n1.value.head) && n2.ok && n2.value.total === 36 && !/배우자/.test(n2.value.head) && !n3.ok && /무주택 기간/.test(n3.ask.t), [n1.value && n1.value.head, n2.value && n2.value.head, n3.ask]);
    const P = ['상가 건물 월세 150만원 임차할까?'], SW = [['이제 대전 청약 알려줘', P, true], ['서울 아파트 청약은?', P, true], ['이번에는 청약 가점 계산해줘', P, true], ['다른 질문인데 양도세 알려줘', P, true], ['세금은?', ['마포 래미안 시세 얼마야?'], false], ['양도세는?', ['마포 아파트 9억 사면 취득세?'], false], ['대출은 얼마나 돼?', ['마포 아파트 9억 사면 취득세?'], false], ['청약 가점은?', ['대전 청약 예정인 곳'], false], ['그 집 팔면 양도세는?', ['마포 래미안 시세?'], false]];
    const badS = SW.filter(([t, u, e]) => H.topicSwitch(t, { users: u }) !== e).map(([t]) => t);
    check(`④ 짧은 말도 새 주제를 밝히면 전환(이제·이번에는·다른·자기 지역) · 같은 주제·짧은 이어 묻기는 유지(${SW.length}개)`, !badS.length, badS);
    const L = require('../assets/llm-gateway.js'), R = [{ tool: 'chungyak', r: { ok: true, value: { total: 29, head: '무주택 기간 4년 → 10점(최대 32점) · 부양가족 1명 → 10점(최대 35점) · 청약통장 가입 7년 2개월 → 9점(최대 17점) — 청약 가점 총점 29점(만점 84점)' } } }];
    const TB = [['청약 가점은 29점입니다. 총점은 27점입니다.', [27]], ['27점입니다. 청약 가점을 다시 확인해 보세요.', [27]], ['총점은 27점입니다.', [27]], ['청약 가점은 29점이에요. 무주택 10점, 부양 10점, 통장 9점이에요.', []], ['분당 비교 단지 최저 당첨 가점은 37점이었어요. 내 가점은 29점이에요.', []], ['가점은 29점(무주택 4년 10점)이에요.', []]];
    const badT = TB.filter(([t, e]) => JSON.stringify(L.cyTotalBad(t, R)) !== JSON.stringify(e)).map(([t]) => [t, L.cyTotalBad(t, R)]);
    const fixed = L.cyTotalFix('청약 가점은 29점입니다. 총점은 27점입니다. 신혼부부 특공을 보세요.', R);
    check(`④ 총점 검증: 상충(29·27)·단독 '27점입니다'·비교 단지 점수 구분(${TB.length}개) · 다시 써도 틀리면 틀린 문장을 빼고 도구 결과로`, !badT.length && !/27점/.test(fixed) && /총점 29점/.test(fixed), [badT, fixed]); }
  { const IXF = { ixP: () => Promise.resolve(JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'cy', 'index.json'), 'utf8'))) };
    const G1 = await H.needGate('acq_tax', { price: 60000, houses: 2 }, ['6억 집 사면 2주택 되는데 취득세?'], IXF), G2 = await H.needGate('acq_tax', { price: 60000, houses: 2, gu: '마포구' }, ['마포 6억 집 2주택 취득세'], IXF), G7 = await H.needGate('acq_tax', { price: 60000, houses: 2, kind: 'apt', gu: '강남구', code: '11680' }, ['6억 집 사면 2주택 되는데 취득세?'], IXF),
      G3 = await H.needGate('acq_tax', { price: 30000, kind: 'offi' }, ['오피스텔 3억 취득세'], {}), G4 = await H.needGate('loan_limit', { price: 60000, income: 6000 }, ['연봉 6천인데 6억 집 대출 얼마나 돼?'], {}),
      G5 = await H.needGate('loan_limit', { price: 60000 }, ['6억 집 대출 대충 얼마야?'], {}), G6 = await H.needGate('afford', { income: 6000, cash: 20000 }, ['연봉 6천 현금 2억이면 서울에서 얼마짜리 집 살 수 있어?'], {});
    check('⑤ 되묻기(세금·대출): 2주택 취득세 지역 모름(AI 가 지어 넣은 강남구 코드는 근거 아님) → 지역 물음 · 지역 있으면 계산 · 주택 외는 집 수·지역 안 물음(#569) · 대출 지역·집 보유 모름 → 한 번에 물음(이유·단추) · \'대충\'이면 계산 · 지역 말하면 무주택 기준 계산',
      G1 && G1.need.join() === 'region' && /조정대상지역/.test(G1.ask.why) && G2 == null && G3 == null && G4 && G4.need.join() === 'own,region' && G4.ask.opts.indexOf('대충 계산해 줘') >= 0 && G5 == null && G6 == null && G7 && G7.need.join() === 'region', [G1 && G1.need, G2, G3, G4 && G4.need, G5, G6, G7]); }
  { const ADJ = require('../tax/adjusted-areas.js'), T = require('../tax/tax-engine.js'), FXI = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'cy', 'index.json'), 'utf8'));
    const E1 = { T, ADJ, today: '2026-12-24', ixP: () => Promise.resolve(FXI) };
    const c1 = await H.guCode('마포구', ['마포구야'], E1), c2 = await H.guCode('중구', ['아파트'], E1), c3 = await H.guCode('분당구', ['아파트'], E1);
    const r1 = await AT.run({ id: 'x', tool: 'acq_tax', args: { price: 60000, houses: 2, gu: '마포구', code: c1 } }, E1);
    const gk = await H.needGate('acq_tax', { price: 60000, houses: 2, kind: 'apt' }, ['6억 집 사면 2주택 되는데 취득세?'], E1), ce = await AT.TOOLS.chungyak.run({}, {});
    check('⑤ 운영 시험 TX1: 구 이름만 있으면 지역 코드를 찾아 조정대상지역 반영(마포 2주택 6억 → 8% 5,040만 원, 전에는 660만 원) · 같은 이름 구(중구)는 찾지 않음 · AI 가 kind apt 를 넣어도 주택이면 지역 물음 · 가점 항목 없이 \'가점 계산해줘\' → 생년월일 대신 세 항목을 물음',
      c1 === '11440' && c2 === '' && c3 === '41135' && r1.value.total === 5040 && gk && gk.need.join() === 'region' && /을 알려 주세요/.test(gk.ask.t) && !ce.ok && /무주택 기간.*부양가족.*통장/.test(ce.ask.t), [c1, c2, c3, r1.value && r1.value.total, gk && gk.ask.t, ce.ask]); }
  /* ② 청약 가점 */
  const a1 = await AT.TOOLS.chungyak.run({ acc_years: 7 }, {}), a2 = await AT.TOOLS.chungyak.run({ acc_years: 7, rough: 'y' }, {}), a3 = await AT.TOOLS.chungyak.run({ nohome_years: 5, deps: 3, acc_years: 10 }, {});
  check('② 통장 7년만 → 일부 점수(9점) 안 내고 무주택 기간·부양가족 수를 한 번에 물음(왜 묻는지·대충 선택)', !a1.ok && a1.need.join() === 'nohome_years,deps' && /무주택 기간.*부양가족 수.*를 함께 알려 주세요/.test(a1.ask.t) && /이걸 여쭤보는 이유/.test(a1.ask.why) && a1.ask.opts.indexOf('대충 범위로 알려 줘') >= 0, a1);
  check('② \'대충\'(rough y)이면 빠진 항목은 최저~최고 범위로(14~76점 — 무주택은 0점부터)와 가정을 밝힘 · 세 항목 다 있으면 총점 44점', a2.ok && a2.value.range.join() === '14,76' && /대충/.test(a2.value.calcView.result.label) && a3.ok && a3.value.total === 44 && a3.value.calcView.result.value === '44점', [a2.value && a2.value.range, a3.value && a3.value.total]);
  check('② 도구 설명: 일부 점수만 내지 말고 그 질문을 · 대충이면 rough y', /일부 점수만 내지 말고 그 질문을 하세요/.test(AT.TOOLS.chungyak.d) && /rough y/.test(AT.TOOLS.chungyak.d) && AT.TOOLS.chungyak.d.length <= 600);
  const b1 = await AT.TOOLS.chungyak.run({ acc_months: 86, nohome_years: 3, deps: 1 }, {}), b2 = await AT.TOOLS.chungyak.run({ acc_months: 86, deps: 1, homeown: 'y' }, {}), b3 = await AT.TOOLS.chungyak.run({ acc_months: 86, nohome_years: 3, deps: 1, spouse_acc_months: 30 }, {});
  check('② 통장 7년 2개월(86개월) → 9점(공용 청약 엔진 점수표) · 집 있음 → 무주택 0점(물을 필요 없음) · 배우자 통장 2년 6개월 → +3점(17점 한도)', b1.ok && b1.value.total === 27 && /7년 2개월/.test(b1.value.head) && b2.ok && b2.value.total === 19 && b3.ok && b3.value.total === 30, [b1.value && b1.value.head, b2.value && b2.value.total, b3.value && b3.value.total]);
  /* 독립 검증 12/24 P1①: 역할(본인/배우자)·정정('A가 아니라 B')·달만 말한 통장 */
  const F = (...t) => H.cyFacts(t);
  check('② 청약 사실 읽기: 배우자 12년·본인 7년 → 본인 84개월·배우자 144개월 · \'무주택 7년이 아니라 3년\'→3 · \'부양가족 3명이 아니라 1명\'→1 · \'청약통장 8개월\'→8개월 · 최근 말이 이김',
    F('배우자 통장 12년, 본인 통장 7년').acc_months === 84 && F('배우자 통장 12년, 본인 통장 7년').spouse_acc_months === 144 && F('본인 통장 7년, 배우자 통장 12년').acc_months === 84
    && F('무주택 7년이 아니라 3년').nohome_years === 3 && F('부양가족 3명이 아니라 1명이야').deps === 1 && F('청약통장 8개월').acc_months === 8
    && F('무주택 4년으로 할게', '무주택 3년이고 부양가족 1명').nohome_years === 4, [F('배우자 통장 12년, 본인 통장 7년'), F('무주택 4년으로 할게', '무주택 3년이고 부양가족 1명')]);
  { const T = ['아 무주택 3년이 아니라 4년이야', '결혼 2년, 청약저축 본인 7년2개월, 성남 분당, 어떤 청약?', '무주택 3년이고 부양가족은 아내 1명이야'];
    const x = H.cyFix(H.groundArgs('chungyak', { nohome_years: 3, deps: 1, acc_months: 86, married: '2024', homeown: 'n' }, T, [], { today: '2026-12-24' }), T);
    const T5 = ['배우자 통장 12년, 본인 통장 7년, 무주택 5년, 부양가족 2명이면 청약 가점 몇 점?'], y = H.cyFix(H.groundArgs('chungyak', { nohome_years: 5, deps: 2, acc_years: 12, homeown: 'n', spouse_acc_months: 144 }, T5, [], { today: '2026-12-24' }), T5);
    const yr = await AT.TOOLS.chungyak.run(y.args, {});
    check('② 운영 시험 R1·R5: AI 인자가 사용자 말과 다르면 사용자 말로 바로잡아 계산(정정 4년·결혼=기혼 · 배우자 12년은 배우자 칸, 본인 7년) — 되묻기로 막혀 AI 가 점수를 지어 쓰지 않게', x.miss.length === 0 && x.args.nohome_years === 4 && x.args.married === 'y' && y.miss.length === 0 && y.args.acc_months === 84 && y.args.spouse_acc_months === 144 && yr.ok && yr.value.total === 39, [x, y, yr.value && yr.value.head]); }
  { const T = ['결혼 2년, 청약저축 본인 7년2개월, 성남 분당, 어떤 청약?'], g = H.groundArgs('chungyak', { married: '2024-12-24', homeown: 'n', nohome_years: 2, acc_months: 86, rough: 'y' }, T, [], { today: '2026-12-24' }), x = H.cyFix(g, T);
    const LGs = fs.readFileSync(path.join(__dirname, '..', 'assets', 'llm-gateway.js'), 'utf8');
    check('② \'대충\'은 사용자가 말했을 때만(AI 가 rough y·결혼 2년→무주택 2년을 넣어도 빼고 도구가 물음) · 도구 총점과 다른 총점을 말하면 한 번 다시 쓰게', x.miss.length === 0 && x.args.rough == null && x.args.nohome_years == null && x.args.acc_months === 86 && /cyTotalBad\(raw, results\)/.test(LGs), x); }
  const w1 = await AT.TOOLS.chungyak.run({ acc_months: 86, nohome_years: 3, deps: 1, married: '2024-12-23' }, {});
  check('② 기혼인데 배우자 통장을 모르면 \'최대 3점 더\'를 밝힘(점수는 지어 넣지 않음 — 27점 그대로)', w1.ok && w1.value.total === 27 && /배우자 통장이 있으면 최대 3점 더/.test(w1.value.head), w1.value && w1.value.head);
  /* ② 근거: '결혼 2년'의 2 를 무주택 2년으로 넣거나 부양가족 0명을 지어 넣지 않음 — 가점 항목은 그 말 가까이의 숫자만 */
  const g1 = H.groundArgs('chungyak', { nohome_years: 2, deps: 0, acc_years: 7 }, ['결혼 2년, 청약저축 본인 7년2개월, 성남 분당, 어떤 청약?'], [], { today: '2026-12-23' });
  const g2 = H.groundArgs('chungyak', { nohome_years: 3, deps: 1, acc_years: 7 }, ['무주택 3년이고 부양가족은 아내 1명이야', '결혼 2년, 청약저축 본인 7년2개월, 성남 분당, 어떤 청약?'], [], { today: '2026-12-23' });
  check('② 청약 가점 항목 근거: \'결혼 2년\'→무주택 2년·부양가족 0명은 막고 통장 7년만 통과 · \'무주택 3년·부양가족 1명\'은 통과', g1.miss.join() === 'nohome_years,deps' && g1.args.acc_years === 7 && g2.miss.length === 0, [g1, g2.miss]);
  check('② 가정(assume)으로 청약 가점 항목을 채우지 않음 · 빠지면 도구의 되묻기(규칙 50 \'흔한 값 넣고 다시\' 안 붙임)', /chungyak: \{ nohome_years: 1, deps: 1, acc_years: 1 \}/.test(HS) && /res\.ask\.key === 'cy_score'\) res = Object\.assign\(\{\}, res, \{ retry: '규칙 50\(청약 가점\)/.test(HS));
  /* ③ 청약 공고·주변 결과 */
  const FX = path.join(__dirname, 'fixtures', 'cy'), get = p => { try { return JSON.parse(fs.readFileSync(path.join(FX, p.replace(/\//g, '_') + '.json'), 'utf8')); } catch (e) { return null; } };
  const J = get('chungyak/notices'), ix = get('index');
  if (!J) { console.log('… ③ 공고 자료 사본 없음 — 건너뜀'); }
  else {
    const o = CY.notices({ region: '경기 성남시 분당구' }, J, '2026-12-23', ix);
    check('③ 자료 사본: 분당구는 진행·예정 공고 0곳(사본 기준)', o.ok && o.value.n === 0);
    const E = { today: '2026-12-23', loadAux: p => Promise.resolve(get(p)), ixP: () => Promise.resolve(ix) };
    const w = await CY.runNotices({ region: '경기 성남시 분당구' }, E);
    check('③ 시·군·구에 공고가 없으면 같은 시·도(경기) 실제 공고를 \'없음 → 대신\'으로 밝혀 보여 줌', w.ok && w.value.n > 0 && /분당구에는 지금/.test(w.value.head) && /대신 같은 시·도\(경기\)/.test(w.value.head) && /분당구에는 없음 →/.test(w.tbl.cap) && w.value.items.every(x => x.sido === '경기도'), w.value && w.value.head);
    const nb = await CY.runNearby({ region: '경기 성남시 분당구' }, E);
    check('③ 주변 지난 당첨 결과: 수정구가 섞이면 이름표도 \'같은 시(성남시)\'(분당구라고 하지 않음)', nb.ok && nb.value.n > 0 && (nb.value.items.every(c => /분당구/.test(c.gu)) ? /분당구/.test(nb.value.scope) : /같은 시\(성남시\)/.test(nb.value.scope)), nb.value && nb.value.scope);
    const c = await H.cyPre('결혼 2년, 청약저축 본인 7년2개월, 성남 분당, 어떤 청약?', E);
    check('③ cyPre: \'성남 분당\' → 분당구로 좁혀 cy_notices + cy_nearby 를 미리 붙임', Array.isArray(c) && c.length === 2 && c[0].tool === 'cy_notices' && /분당구/.test(c[0].args.region) && c[1].tool === 'cy_nearby', c && c.map(x => [x.tool, x.args]));
    const cf = await H.cyPre('무주택 3년이고 부양가족은 아내 1명이야', E, { turns: [{ r: 'u', t: '결혼 2년, 청약저축 본인 7년2개월, 성남 분당, 어떤 청약?' }] });
    check('③ 이어 묻기(가점 항목만 말함)도 앞 청약 질문의 지역(분당구)으로 공고·주변 결과를 붙임(앞 답에 표가 있으니 꼭 보이기는 안 함)', Array.isArray(cf) && cf.length === 2 && /분당구/.test(cf[0].args.region) && cf.every(x => !x.show), cf && cf.map(x => x.args));
    const cl = await H.cyPre('이제 대출 상담할게. 소득 6000만원', E, { turns: [{ r: 'u', t: '결혼 2년, 청약저축 본인 7년2개월, 성남 분당, 어떤 청약?' }] });
    check('③ 주제를 바꾼 말(\'이제 대출 상담할게. 소득 6000만원\')에는 앞 청약 지역 공고를 붙이지 않음', cl == null, cl && cl.map(x => x.tool));
    const c2 = await H.cyPre('신혼부부 특공 조건이 뭐야?', E), c3 = await H.cyPre('마포 아파트 시세', E);
    check('③ cyPre: 지역 없는 청약 질문·청약 아닌 질문은 붙이지 않음', c2 == null && c3 == null, [c2, c3]);
  }
  console.log(`\n${n - fail}/${n} 통과`);
  process.exit(fail ? 1 : 0);
})();
