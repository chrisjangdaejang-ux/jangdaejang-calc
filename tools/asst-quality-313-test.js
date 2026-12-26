/* AI 비서 집중 개선(engine #313, 대표 12/12 06:37 '빠르고 정확하게') — 매 회차 실제 AI 시험(110조합)에서 나온 실제 오류의 회귀.
   ① 부담부증여 양도세 안분(S059 — 빚 2억을 양도가, 취득가 5억 전부로 넣어 '차익 -3억·0원') ② '한 채뿐'·'집은 2채입니다' 를 집 수로 읽음(S016·S041·S005·S100 — '이 집 하나뿐인가요?' 재질문) */
'use strict';
const TL = require('../assets/assistant-tools.js');
const T = require('../tax/tax-engine.js');
const H = require('../assets/assistant-hybrid.js');
let ok = 0, bad = 0;
const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n + (d !== undefined ? ' — ' + JSON.stringify(d).slice(0, 400) : '')); } };
(async () => {
  const EV = { T, today: '2026-12-12', ADJ: { isAdjusted: () => false } };
  /* ① 부담부증여 — 상가 시가 8억·빚 2억·2012년 5억 취득: 양도가 2억, 취득가 5억×2/8 = 1억 2,500만, 차익 7,500만 */
  { const r = await TL.run({ tool: 'transfer_tax', args: { acq: '2012', acqp: 50000, salep: 80000, gift_debt: 20000, hh: 1, kind: 'comm' } }, EV);
    const want = T.cgtNonHouse({ kind: 'comm', acqDate: '2012-12-31', saleDate: '2026-12-12', acqPrice: 1.25e8, salePrice: 2e8, expenses: 0 }).total;
    check('부담부증여 상가: 취득가 안분 1억 2,500만·차익 7,500만', r.ok && r.value.gift_debt && r.value.gift_debt.acq === 12500 && r.value.gift_debt.gain === 7500 && r.value.gain === 7500 && r.value.total_won === want && want > 0, r);
    check('부담부증여 상가: 근거 줄에 안분 식', r.ok && /부담부증여 안분: 양도가액 = 넘기는 빚 2억 원 · 취득가액 = 5억 원 × 2억 원 ÷ 8억 원\(빚 비율 25%\) = 1억 2,500만 원/.test(r.basis[0]), r.basis); }
  { const r = await TL.run({ tool: 'transfer_tax', args: { acq: '2015-03', acqp: 60000, salep: 100000, gift_debt: 40000, hh: 2, rs_months: 0 } }, EV);
    check('부담부증여 주택 2주택: 양도가 4억·취득가 2억 4,000만으로 계산', r.ok && r.value.gift_debt && r.value.gift_debt.acq === 24000 && r.value.gift_debt.sale === 40000, r); }
  { const r = await TL.run({ tool: 'transfer_tax', args: { acq: '2010', acqp: 50000, salep: 150000, gift_debt: 30000, hh: 1, rs_months: 120 } }, EV);
    check('12억 넘는 1세대 1주택 부담부증여 → 금액 안 냄(세무사 확인)', !r.ok && r.why === 'unsure', r); }
  { const r = await TL.run({ tool: 'transfer_tax', args: { acq: '2012', acqp: 50000, salep: 20000, gift_debt: 30000, hh: 1, kind: 'comm' } }, EV);
    check('빚이 시가보다 크면 계산 안 함', !r.ok, r); }
  { const r = await TL.run({ tool: 'transfer_tax', args: { acq: '2012', acqp: 50000, salep: 80000, hh: 1, kind: 'comm' } }, EV);
    check('부담부증여 아님(gift_debt 없음) → 그대로', r.ok && r.value.gain === 30000 && !r.value.gift_debt, r); }
  check('transfer_tax 설명에 부담부증여 사용법(600자 안)', /gift_debt/.test(TL.TOOLS.transfer_tax.d) && ('양도세 — 집예보 계산 도구(공개 자료·법령 규칙). 결과의 value·basis·asOf·assume 만 근거로 써요. ' + TL.TOOLS.transfer_tax.d).length <= 600);
  /* ② 집 수 읽기 */
  const got = u => H.knownGot('양도세는요?', { users: [u] })['집 수'] || '';
  [['네, 저희 부부 명의로는 이 송파 아파트 한 채뿐이고 25년 보유·거주했습니다.', '1채'], ['예, 저희 세대 집은 수성구 아파트 한 채뿐입니더.', '1채'], ['제 집 한채뿐이구요', '1채'],
    ['집은 2채입니다.', '2채'], ['집이 하나뿐이에요', '1채'], ['1세대 1주택이에요', '1채'], ['한 채는 임대 중이에요', ''], ['5억 아파트 1주택 취득세 얼마야?', ''], ['두 채 사면 어때요?', '']]
    .forEach(([u, w]) => check(`집 수 읽기: '${u}' → ${w || '없음'}`, got(u) === w, got(u)));
  check('계산 도구 질문에 1주택 붙임(이미 말한 조건 — 다시 안 묻게)', /1주택/.test(H.addKnown('20억에 팔면 양도세?', '20억에 팔면 양도세?', { users: ['송파 아파트 한 채뿐이고 25년 살았어요'] })));
  /* ③ 1회차(48882063348) 계산 회피 — 사용자가 준 숫자로 하는 계산 2(asst-rule-tools mathCard ⑦~⑪). q 는 실제 AI 가 도구에 넣은 문장 그대로 */
  { const RT = require('../assets/asst-rule-tools.js'), mc = q => RT.mathCard(q), has = (r, re) => !!r && re.test(JSON.stringify(r.value));
    [['2억 ÷ 200만 원은 몇 개월?', /약 100개월\(약 8년 4개월\)/], ['병원비와 수리비로 1억은 남겨두고 싶습니다. 나머지 2억으로 생활비 부족분 월 200만 원을 메우면 약 8년 4개월 맞나요?', /약 100개월\(약 8년 4개월\)/],
     ['월세 1,200만원, 대지 48평, 매도 희망가 72억인 성수동 꼬마빌딩 단순 수익률 계산', /단순 수익률 2%/], ['10억에 연세 3천이면 수익률', /단순 수익률 3%/], ['보증금 1억 월세 300만 원 상가 매매가 8억이면 수익률', /4\.5%[^]*5\.14%/],
     ['전용 10평은 몇 ㎡인가요?', /약 33\.06㎡/], ['84㎡는 몇 평이에요?', /약 25\.41평/], ['1평을 3.3058㎡로 환산할 때 100평의 ±10% 면적 범위는 얼마인가요?', /약 330\.58㎡[^]*297\.5~363\.6㎡/],
     ['현금 2억5천만 원, 자기자금 60%에 세금·복비 2.2%를 더할 때 매매가 상한은 얼마인가요?', /약 4억 193만 원/], ['LTV 40%에 취득비 3%, 예산 2억 5천이면 매입가 상한 얼마', /약 3억 9,683만 원/],
     ['전세 13억 5천만 원을 보증금 1억 원으로 바꾸면 연 4%와 5%에서 월세가 얼마인가요?', /월 약 417만 원[^]*월 약 521만 원/], ['4억−1억6천+440만+176만이면 얼마', /약 2억 4,616만 원/],
     /* 2회차 S001 — 실제 AI 가 식만 넣은 도구 질문(계산 말 없음) */
     ['50000만 원 + 350만 원 + 220만 원 + 2000만 원 - 15000만 원 - 30061만 원', /약 7,509만 원/], ['5억 + 350만 + 220만 - 3억 61만 - 1억 3천만', /약 7,509만 원/], ['6천만 + 8천만 + 5천만 + 1억 합계', /약 2억 9,000만 원/],
     /* 3회차 S002 — 비용 비율 여럿·현금만 */
     ['현금 3억, 1주택·전용 85㎡ 이하, 취득세 1.1%랑 중개보수 0.44% 넣으면 집값 상한 얼마', /약 2억 9,545만 원/]]
      .forEach(([q, re]) => { const r = mc(q); check(`계산 2: ${q.slice(0, 40)}`, has(r, re), r && r.value); });
    /* 가로채지 않음(순부족액 모름·숫자 없음·다른 도구 몫) */
    ['2억-3억', '2026-12-12', '84-59', '연금 200만 원, 부부 생활비 월 400만 원, 현금 3억으로 월세 없이 생활하면 얼마나 버티나요?', '수익률 몇 %부터 괜찮아?', '송파구 84㎡ 아파트 시세 얼마', '월세 100만 원 받으면 몇 년이면 본전?', '자기자금 60%면 얼마까지 살 수 있어?', '전세 끼고 5억 아파트 사려면?']
      .forEach(q => check(`계산 2 가로채지 않음: ${q}`, !mc(q), mc(q) && mc(q).value.head));
    const LG = require('../assets/llm-gateway.js'), c = (LG.toolDefs(TL) || []).find(x => x.name === 'calc_card');
    check('calc_card 설명에 새 계산(기간·수익률·평·월세 전환) — 서버 600자 안', c && /버틸 기간/.test(c.description) && /월세 전환/.test(c.description) && c.description.length <= 600, c && c.description.length); }
  /* ④ 시험 정답 계산(oracle) 오판: 현금·세액을 집값으로 다시 계산하지 않음 */
  { const S = require('./ai-live/sim.js');
    check('oracle: 현금 4억은 집값 아님', S.oracleChecks('무주택 15년인데, 현금 4억으로 단독주택을 사면 취득세가 얼마나 나올까요?').length === 0);
    check('oracle: 세액 6,600만원쯤 맞나요는 집값 아님', S.oracleChecks('친구 조건이면 취득세 6,600만원쯤 맞나요? 아파트').length === 0);
    check('oracle: 6억 아파트 취득세는 그대로', S.oracleChecks('6억 아파트 사면 취득세 얼마예요?').length === 1); }
  /* ⑤ AI 장애 안내(12/12 08:18~ OpenAI 429 — 규칙 답으로 몰래 바뀌던 것): 실패면 화면에서 한 번만 안내 */
  { const GJ = require('fs').readFileSync(require('path').join(__dirname, '..', 'assets', 'guide.js'), 'utf8');
    check('AI 장애·늦음 안내: 카드 없이 규칙 답으로 바뀔 때는 매번(두 번째부터 짧게) · 카드 없는 질문은 40초까지 기다림', /!preM && \(!H \|\| H\.fallback\)\) \{/.test(GJ) && /AI 연결이 잠시 원활하지 않아/.test(GJ) && /AI 답이 늦어 이번에도/.test(GJ) && /AI_WAIT_LONG = 40000/.test(GJ));
    check('58 문서 2순위: 장애·시간 초과는 규칙 답 대신 상태 안내 + [다시 시도](같은 질문을 AI 로) · 한도·예산만 기본 답', /if \(canRetry && !preM\) \{ retryMsg\(\);/.test(GJ) && /\['\^ai:' \+ t\.slice\(0, 300\), '다시 시도'\]/.test(GJ) && /\^\\\^ai:/.test(GJ) && /budget\|limit\|pubcap/.test(GJ)); }
  /* 12/12 실제 화면 시험(일반 질문 '재산세는 언제 내요?' 확인처만 · 대구·부산 순위 카드 기준 설명 혼재) */
  { const GC = require('../assets/guide-core.js'), RK = require('../assets/asst-rank.js');
    const pd = GC.infoAnswer('재산세는 언제 내요?', { tool: true });
    check('재산세 납기: 주택 7월·9월 절반씩 · 건물 7월 · 땅 9월 · 6월 1일 기준 · 지방세법 제115조', pd && pd.id === 'prop_due' && /7월 16~31일에 절반 · 9월 16~30일에 절반/.test(JSON.stringify(pd.nums)) && /6월 1일/.test(pd.head) && pd.src.indexOf('prop115') >= 0, pd);
    const r3 = GC.infoAnswer('임대차 3법이 뭐였죠?', { tool: true });
    check('임대차 3법: 계약갱신청구권·전월세상한제 5%·전월세신고제 · 주택임대차보호법 출처', r3 && r3.id === 'rent3' && /5%/.test(JSON.stringify(r3.nums)) && r3.src.indexOf('lease63') >= 0, r3);
    const c1 = GC.infoAnswer('주택 청약통장은 하나만 가질 수 있어요?', { tool: true });
    check('청약통장 개수: 1인 1계좌(모든 금융기관 합쳐서)', c1 && c1.id === 'cy_one' && /1인 1계좌/.test(JSON.stringify(c1.nums)), c1);
    check('재산세 얼마(계산)는 납기 안내로 가지 않음', !(GC.infoAnswer('재산세 얼마 나와요?', { tool: true }) || {}).id || GC.infoAnswer('재산세 얼마 나와요?', { tool: true }).id !== 'prop_due');
    const R = { rows: [{ code: '27260', dong: '범어동', apt: 'A', area: 84, price: 160000, ppy: 6200, at: '202610', n6: 3 }], from: '202606', to: '202611', off: 0, opt: {} };
    const ch = RK.card(R, { name: '대구광역시' }, 'hi', () => '수성구'), cp = RK.card(R, { name: '대구광역시' }, 'pp', () => '수성구');
    check('순위 카드 기준 설명: 총액 순에는 3.3㎡당 설명을 섞지 않음 · 3.3㎡당 순에만 전용면적 설명', !/3\.3㎡당/.test(ch.ex) && /총액 순/.test(ch.ex) && /공급면적 (평당가|3\.3㎡당 가격)보다/.test(cp.ex), { hi: ch.ex, pp: cp.ex }); }
  /* 새 질문 상담형 시험 48982337722(58 문서 8-3): calc_card 가 식만 있는 계산을 nomatch·ask_user 로 놓치던 것 */
  { const H = require('../assets/assistant-hybrid.js'), RT = require('../assets/asst-rule-tools.js'), GC2 = require('../assets/guide-core.js');
    const T = ['현재 다른 대출은 없어요. 대출 한도가 1억 500만 원이면', '연봉 6천에 현금 1억 5천'];
    check('계산 인자: 맨 숫자로 옮긴 사용자 금액(15000 + 10500 · 150000000+105000000)은 통과', !H.groundArgs('calc_card', { q: '15000 + 10500' }, T, [], {}).miss.length && !H.groundArgs('calc_card', { q: '150000000+105000000' }, T, [], {}).miss.length);
    check('계산 인자: 말하지 않은 숫자(99999)는 여전히 막음', H.groundArgs('calc_card', { q: '99999 + 1' }, T, [], {}).miss[0] === 'q');
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'assets', 'assistant-hybrid.js'), 'utf8');
    check('식만 있는 계산은 아는 값을 덧붙이지 않음(덧붙이면 계산 카드 nomatch)', /식만 있는 계산[^]*return String\(q \|\| ''\);/.test(src) && !!RT.mathCard('1억 5천만 원 + 1억 500만 원', GC2)); }
  /* 58 문서 8장 rule_info 초안(검증 전 '확인 중' 표시) */
  { const GC3 = require('../assets/guide-core.js');
    const a = GC3.infoAnswer('주거용으로 임대한 오피스텔이 취득세 주택 수에 포함되나요?', { tool: true }), b = GC3.infoAnswer('전세 만기 3개월 남았는데 보증금 반환이 늦어질 때 준비할 절차', { tool: true }), c = GC3.infoAnswer('전세계약 만기 전에 갱신하지 않겠다고 임대인에게 통지하는 기한', { tool: true });
    check('초안: 주거용 오피스텔 주택 수(2020.8.12 이후) · 확인 중 표시 · 지방세법 시행령 출처', a && a.id === 'offi_count' && /2020년 8월 12일/.test(a.head) && /확인 중/.test(a.ex) && a.src.indexOf('acq_offi') >= 0, a && a.id);
    check('초안: 만기 통지(세입자 2개월 전·집주인 6~2개월)·임차권등기명령 · 확인 중 표시', b && b.id === 'lease_end' && c && c.id === 'lease_end' && /임차권등기명령/.test(JSON.stringify(b.nums)) && /확인 중/.test(b.ex), [b && b.id, c && c.id]);
    check('초안: 중도 퇴거 질문은 만기 안내로 가지 않음', !(GC3.infoAnswer('전세 만기 전에 이사 나가려면 어떻게 해요?', { tool: true }) || {}).id || GC3.infoAnswer('전세 만기 전에 이사 나가려면 어떻게 해요?', { tool: true }).id !== 'lease_end'); }
  /* 3회차 49039834238 자료 없음 상위 초안(확인 중) */
  { const GC4 = require('../assets/guide-core.js'), q = t => GC4.infoAnswer(t, { tool: true }) || {};
    const a = q('도시지역분 0.14%는 재산세 과세표준에 곱하는 건가요, 본세에 곱하는 건가요?');
    check('초안: 도시지역분 = 과세표준 × 0.14%(조례 0.23% 이내) · 지방세법 제112조 · 확인 중', a.id === 'prop_city' && /과세표준/.test(a.head) && /0\.23%/.test(JSON.stringify(a.nums)) && a.src.indexOf('lt112') >= 0 && /확인 중/.test(a.ex), a.id);
    const b = q('상가 매입가 10억, 월세 500이면 임대수익 기준으로 대출 한도는 얼마나 잡아요?'), b2 = q('RTI가 뭐예요?');
    check('초안: 임대업 RTI(주택 1.25·비주택 1.5배) · 확인 중', b.id === 'rti' && b2.id === 'rti' && /1\.5배/.test(JSON.stringify(b.nums)) && /확인 중/.test(b.ex), [b.id, b2.id]);
    const c = q('5억 일반 토지 소유권이전등기 비용은 항목별로 얼마예요?');
    check('초안: 토지 등기 비용 항목(세금·채권·수수료·보수) · 확인 중', c.id === 'land_reg' && /국민주택채권/.test(JSON.stringify(c.nums)) && /확인 중/.test(c.ex), c.id);
    check('초안 기존 질문 흔들림 없음: 아파트 취득세·전세 만기', q('주거용으로 임대한 오피스텔이 취득세 주택 수에 포함되나요?').id === 'offi_count'); }
  /* 12/14 새 질문 시험 49184745110 '자료 없음으로 끝냄' 최다 — 상속·증여 법정 기준 초안 4건(확인 중) */
  { const G = require('../assets/guide-core.js'), q = t => G.infoAnswer(t, { tool: true }) || {}, J = x => JSON.stringify(x.nums || []);
    const a = q('상증세법 시행령 제49조 기준으로 기간·감정기관 수를 정리해 주세요');
    check('초안: 평가기간(상속 전후 6개월·증여 전 6개월~후 3개월)·감정 둘 이상(10억 이하 하나) · 확인 중', a.id === 'gift_valtime' && /전후 각 6개월/.test(J(a)) && /뒤 3개월/.test(J(a)) && /둘 이상/.test(J(a)) && /10억 원 이하/.test(J(a)) && a.src.indexOf('gift_v49') >= 0 && /확인 중/.test(a.ex), a);
    const b = q('부모님 두 분이 반반 증여하면 공제는 어떻게 돼요?');
    check('초안: 증여재산공제(배우자 6억·성년 5천만·미성년 2천만·기타 친족 1천만)·부모 합산(제47조②) · 확인 중', b.id === 'gift_ded' && /6억/.test(J(b)) && /5천만/.test(J(b)) && /2천만/.test(J(b)) && /1천만/.test(J(b)) && /한 사람/.test(J(b)) && /확인 중/.test(b.ex), b);
    const c = q('저는 혼자 살고 자식은 없는데요, 조카한테 물려주면 4억 빌라도 상속세가 많이 나오나여?');
    check('초안: 상속 순위·조카 대습상속·유증 공제 한도·할증 없음 · 확인 중', c.id === 'heir_order' && /형제자매/.test(J(c)) && /대습상속/.test(J(c)) && /제24조/.test(J(c)) && /할증/.test(J(c)) && /확인 중/.test(c.ex), c);
    const d = q('손자에게 증여하면 할증 있나요');
    check('초안: 세대생략 할증 30%·미성년 20억 초과 40% · 확인 중', d.id === 'gen_skip' && /30%/.test(J(d)) && /40%/.test(J(d)) && /확인 중/.test(d.ex), d);
    check('Codex 지적: 손자녀가 증여받은 집 양도(이월과세)는 carryover 유지', q('조부모에게 증여받은 집을 손자가 5년 만에 팔면 이월과세가 적용되나요?').id === 'carryover');
    check('Codex 지적: 상속 할증은 손자녀 몫 비율만큼', /몫/.test(J(d)) && /제27조/.test(J(d)));
    const sc = require('../assets/guide/scenarios.json').src;
    check('초안 출처 5개 등록', ['gift_v49', 'gift57', 'inh27', 'inh24', 'civ1000'].every(k => sc[k] && /^https:\/\/www\.law\.go\.kr\//.test(sc[k].url)));
    check('초안 기존 흔들림 없음: 상속세 일반·이월과세·규칙 경로', q('아버지가 돌아가셨는데 상속세 얼마나 나와요').id === 'inherit' && q('증여받은 집 팔면 양도세는?').id === 'carryover' && !G.infoAnswer('부모님 두 분이 반반 증여하면 공제는 어떻게 돼요?')); }
  console.log(`asst-quality-313(AI 비서 집중 개선 회귀): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
