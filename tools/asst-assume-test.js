/* 가정하고 먼저 답하기(12/16 일반 AI 비교 시험 — 105개 중 36개에서 일반 AI 가 더 나음, 거의 모두 되묻기·미루기)
   ① 도구 설명에 assume 인자(계산 인자가 있는 도구만, 단지·지역 도구는 없음) ② AI 가 assume 을 밝히고 넣은 계산 값은 근거 확인 통과·결과에 '가정:' 표시
   ③ assume 없으면 예전처럼 ask_user ④ 단지·지역은 assume 이 있어도 막음 ⑤ 서버 규칙 50·규칙 1·25. 실행: node tools/asst-assume-test.js */
const fs = require('fs'), path = require('path');
const R = require('./assistant-eval/run.js'), TL = require('../assets/assistant-tools.js'), LLM = require('../assets/llm-gateway.js'), HYB = require('../assets/assistant-hybrid.js');
const gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
let ok = 0, bad = 0; const check = (n, c, x) => { if (c) ok++; else { bad++; console.log('✗', n, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
(async () => {
  const defs = LLM.toolDefs(TL), D = n => defs.find(d => d.name === n);
  check('도구 설명: 계산 도구(loan_limit·transfer_tax·chungyak·calc_card)에 assume', ['loan_limit', 'transfer_tax', 'chungyak', 'calc_card'].every(n => D(n) && D(n).parameters.properties.assume), defs.filter(d => !d.parameters.properties.assume).map(d => d.name));
  check('도구 설명: 단지 찾기(danji_find)·구역(redev_zone)에는 assume 없음', !D('danji_find').parameters.properties.assume && !D('redev_zone').parameters.properties.assume);
  check('도구 설명 길이: 서버 자름(3000자) 안', defs.every(d => JSON.stringify(d.parameters).length < 3000), defs.map(d => [d.name, JSON.stringify(d.parameters).length]).filter(x => x[1] >= 3000));
  const E = Object.assign(R.envOf(), { rules: R.rulesOf() });
  /* 가짜 창구: AI 가 도구를 한 번 부르고, 그 결과를 돌려받아 끝냄 */
  const mkGw = call => ({ cfg: { on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678' }, adapter: () => ({ ready: () => true }), state: { srvLive: true, live: true },
    chat: async (req, cb) => { const r = await cb(call.name, call.args); return { ok: true, text: '가정: 무주택·연 4.5% 기준이면 …', results: [{ tool: call.name, args: call.args, r }], won: 0.3, tier: 'luna', model: 'gpt-6-luna', rounds: 2 }; } });
  const run = async (q, call) => { const H = HYB.create({ gw: mkGw(call), E }); const o = await H.handle(q, null, { live: true, first: 1, turns: [], users: [] }); return o && o.trace && o.trace.res ? o.trace : o; };
  const q1 = '연봉 7천이면 대출 대충 얼마나 나와요?';
  const t1 = await run(q1, { name: 'loan_limit', args: { price: 80000, income: 7000, own: 'none', rate: 4, assume: '무주택·수도권 8억 아파트·연 4%·40년 만기' } });
  const r1 = t1 && t1.res && t1.res[0] && t1.res[0].r;
  check('assume 있음: 사용자가 말 안 한 집값 8억·금리 4% 통과 → 계산됨(ok)·결과에 가정 표시', r1 && r1.ok === true && /^가정: 무주택/.test(r1.assumed), t1 && t1.res);
  const t2 = await run(q1, { name: 'loan_limit', args: { price: 80000, income: 7000, own: 'none', rate: 4 } });
  const r2 = t2 && t2.res && t2.res[0] && t2.res[0].r;
  check('assume 없음: 예전처럼 ask_user(지어낸 값 막기 유지)', r2 && r2.ok === false && r2.why === 'ask_user', t2 && t2.res);
  const t3 = await run('은마 전세가율 얼마예요', { name: 'danji_compare', args: { a: { code: '11680', dong: '대치동', apt: '은마' }, b: { code: '11680', dong: '대치동', apt: '래미안대치팰리스' }, assume: '비교 대상 가정' } });
  const r3 = t3 && t3.res && t3.res[0] && t3.res[0].r;
  check('단지는 assume 이 있어도 가정 금지(ask_user)', r3 && r3.ok === false && r3.why === 'ask_user', t3 && t3.res);
  /* v156: 연봉만으로 대출 한도(현금 없이) · 금리 소수 · need 면 retry 안내 · calc_card q 에 가정 덧붙임 */
  const a1 = await TL.run({ id: 'x', tool: 'afford', args: { income: 7000 } }, E);
  check('afford: 연봉만 → 소득 기준 대출 원금 한도(현금 되묻지 않음)·가정에 밝힘', a1.ok && a1.value.noCash && a1.value.dsrPrincipal > 30000 && a1.assume.some(x => /현금\(보유 자금\)을 말씀하지 않아/.test(x)), a1);
  const a2 = await TL.run({ id: 'x', tool: 'loan_limit', args: { price: 80000, income: 7000, rate: 4.5 } }, E);
  check('금리 소수(4.5%) 허용', a2.ok && a2.value.rate === 4.5, a2);
  check('도구 설명: 금리는 number(소수 허용)', D('loan_limit').parameters.properties.rate.type === 'number');
  const t4 = await run('무주택 5년 부양가족 3명이면 청약 가점 몇 점?', { name: 'chungyak', args: { homeown: 'n', deps: 3, assume: '혼인 미확인' } });
  const r4 = t4 && t4.res && t4.res[0] && t4.res[0].r;
  check('need 결과에 retry(가정해 다시 부르기) 안내', r4 && !r4.ok && /규칙 50/.test(r4.retry || ''), r4);
  let qSeen = ''; const T0 = TL.TOOLS.calc_card.run; TL.TOOLS.calc_card.run = async a => { qSeen = a.q; return { ok: true, value: { head: 'x' } }; };
  await run('5년 보유한 아파트 3억 차익 나면 양도세는?', { name: 'calc_card', args: { q: '아파트 5년 보유 양도차익 3억 양도세', assume: '1세대 1주택·실거주 2년' } });
  TL.TOOLS.calc_card.run = T0;
  check('calc_card q 에 가정 덧붙임', /\(1세대 1주택·실거주 2년\)/.test(qSeen), qSeen);
  /* 대표 지인 12/27 '성북동 10억이야 빌라' 대출 카드: 도구는 연 4%·30년으로 계산했는데 AI 가정(연소득 6,000만·연 4.5%·40년)이 '계산 가정'에 함께 — 빈 인자를 채우지 않은 가정은 붙이지 않음 */
  const tz5 = await run('성북구 성북동 빌라 10억이야 대출 얼마나 나와?', { name: 'loan_limit', args: { price: 100000, own: 'none', assume: '성북구·무주택·연소득 6,000만 원 가정·기존 대출 없음·연 4.5%·40년 만기' } });
  /* 성북동은 서울 성북구 등 전국 다섯 시·군·구에 있음 — 시·군·구를 말하지 않으면 규제 지역을 정하지 않고 되물음(2027-01-02) */
  { const tz6 = await run('성북동 빌라 10억이야 대출 얼마나 나와?', { name: 'loan_limit', args: { price: 100000, own: 'none' } }), r6 = tz6 && tz6.res && tz6.res[0] && tz6.res[0].r; check("'성북동'만 말하면 숫자 없이 되물음", r6 && !r6.ok && r6.why === 'need' && !/억|만 원/.test(JSON.stringify(r6.value || {})), r6); }
  const rz5 = tz5 && tz5.res && tz5.res[0] && tz5.res[0].r;
  check('채운 인자 없는 AI 가정은 카드에 붙이지 않음(연소득 6,000만·4.5%·40년)', rz5 && rz5.ok && !rz5.assumed, rz5 && { ok: rz5.ok, assumed: rz5.assumed });
  let qz2 = ''; TL.TOOLS.calc_card.run = async a => { qz2 = a.q; return { ok: true, value: { head: 'x' } }; };
  await run('성북동 빌라 10억 원 월 상환액은?', { name: 'calc_card', args: { q: '10억 빌라 대출 월 상환액', assume: '무주택·연소득 6,000만 원·연 4%' } });
  TL.TOOLS.calc_card.run = T0;
  check('계산기 가정에서 사용자가 말하지 않은 소득 금액은 뺌', !/6,000만/.test(qz2) && /무주택/.test(qz2), qz2);
  TL.TOOLS.calc_card.run = async () => ({ ok: true, value: { head: '10억 원을 30년 동안 빌리면 — 연 4% 원리금균등 월 약 477만 원' } });
  const tz6 = await run('성북동 10억이야 빌라 대출은?', { name: 'calc_card', args: { q: '성북동 빌라 매매가 10억 원 대출 한도와 월 상환액' } });
  TL.TOOLS.calc_card.run = T0; const rz6 = tz6 && tz6.res && tz6.res[0] && tz6.res[0].r;
  check('집값을 전부 빌린다고 본 계산기 카드는 쓰지 않음(월 477만)', rz6 && !rz6.ok && rz6.why === 'use_tool', rz6);
  /* v157 */
  const c1 = await TL.run({ id: 'x', tool: 'chungyak', args: { homeown: 'n', deps: 3, nohome_years: 5 } }, E);
  /* 대표 12/23 22:46: 한 항목이라도 빠지면 일부 점수를 내지 않고 빠진 항목만 물음 · '대충'(rough y)이면 범위 · 세 항목 다 있으면 총점 */
  const c1r = await TL.run({ id: 'x', tool: 'chungyak', args: { homeown: 'n', deps: 3, nohome_years: 5, rough: 'y' } }, E), c1a = await TL.run({ id: 'x', tool: 'chungyak', args: { homeown: 'n', deps: 3, nohome_years: 5, acc_years: 10 } }, E);
  check('청약: 무주택 5년·부양가족 3명만 → 통장 기간을 물음(일부 점수 안 냄) · 대충이면 33~49점 범위 · 통장 10년까지 → 44점(생년월일 안 물음)', !c1.ok && c1.need.join() === 'acc_years' && /통장 가입 기간/.test(c1.ask.t) && c1r.ok && c1r.value.range.join() === '33,49' && c1a.ok && c1a.value.total === 44, [c1, c1r.value && c1r.value.range]);
  const t0 = await run('연봉 7천이면 대출 얼마나 나와요?', { name: 'loan_limit', args: { price: 80000, income: 7000, own: 'none', rate: 4, assume: '무주택·수도권 8억 아파트·연 4%' } });
  const r0 = t0 && t0.res && t0.res[0] && t0.res[0].r;
  check('되묻기(대표 12/23 22:46): \'대충\' 없이 집 보유·지역을 말하지 않았으면 가정해서 계산하지 않고 한 번에 물음(이유·선택 단추)', r0 && !r0.ok && r0.ask && r0.ask.key === 'gate' && /가진 집/.test(r0.ask.t) && /지역/.test(r0.ask.t) && /이걸 여쭤보는 이유/.test(r0.ask.why) && r0.ask.opts.indexOf('대충 계산해 줘') >= 0, r0);
  const t5 = await run('연봉 7천이면 대출 대충 얼마나 나와요?', { name: 'afford', args: { income: 7000, region: '서울', rate: 4.5, assume: '무주택·연 4.5%' } });
  const r5 = t5 && t5.res && t5.res[0] && t5.res[0].r;
  check('assume: 사용자가 말 안 한 지역(서울)은 빼고 계산(ok)', r5 && r5.ok === true && r5.value.regionKnown === false, r5);
  /* v158 단지 비교 표 */
  const mkGw2 = () => ({ cfg: { on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678' }, adapter: () => ({ ready: () => true }), state: { srvLive: true, live: true },
    chat: async () => ({ ok: true, text: '비교', results: [{ tool: 'danji_compare', args: {}, r: { ok: true, value: { head: ['은마', '잠실주공5단지'], rows: [['매매(최근 중간값)', '31억', '38억']] } } }, { tool: 'redev_zone', args: {}, r: { ok: true, value: { zones: [{ name: '은마아파트', stage: '조합설립인가(5단계 — 착공은 10단계)', since: '2023년 9월', startEst: '비슷한 구역 흐름대로라면 착공은 2031~2034년 무렵' }] } } }], won: 0.3, tier: 'luna', model: 'gpt-6-luna', rounds: 2 }) });
  const o6 = await HYB.create({ gw: mkGw2(), E }).handle('은마랑 잠실주공5단지 중 어디가 나아?', null, { live: true, first: 1, turns: [], users: [] });
  const tb = o6 && o6.msgs && o6.msgs[0].hy.tbl;
  check('단지 비교 표: 머리줄·실거래 줄·재건축 단계·착공 예상 줄', tb && tb.head.join('|') === '항목|은마|잠실주공5단지' && tb.rows.some(r => r[0] === '재건축 진행 단계' && /조합설립인가/.test(r[1]) && r[2] === '-') && tb.rows.some(r => r[0] === '착공 예상(참고)' && /2031~2034년/.test(r[1])), tb);
  /* 넓은 지역·장소 낱말 뿌리(12/16 일반 AI 비교 — 여의도 30분 전세·LH 공고·동탄 GTX-A) */
  const GX = { G: E.G, ex: { sgg: E.sggList || [], sido: E.sidoList || [] } };
  const g1 = HYB.groundArgs('budget_search', { deal: 'jeonse', max: 50000, region: '서울', commute_to: '여의도역', commute_max: 30, kind: 'apt' }, ['여의도역까지 대중교통 30분 안에 전세 5억 아파트'], [], Object.assign({ today: '2026-12-16' }, GX));
  const g1b = HYB.groundArgs('nonres_rank', { kind: 'building', region: '부산' }, ['강남에서 가장 비싼 빌딩'], [], Object.assign({ today: '2026-12-16' }, GX));
  check('근거 확인: 강남 이야기에 부산은 막음', g1b.miss.indexOf('region') >= 0, g1b);
  check('근거 확인: 사용자 글 지역(여의도역→서울)과 같은 시·도 이름은 통과', g1.miss.length === 0 && g1.args.region === '서울', g1);
  const g2 = HYB.groundArgs('supply_info', { region: '전국' }, ['LH 공고 지금 뭐 나와 있어요'], [], { today: '2026-12-16' });
  check('근거 확인: 전국 통과', g2.miss.length === 0, g2);
  const g3 = HYB.groundArgs('future_plans', { place: '강남역' }, ['GTX-A 개통되면 동탄 집값 어떻게 됐어요'], [], { today: '2026-12-16' });
  check('근거 확인: 말하지 않은 장소(강남역)는 여전히 막음', g3.miss.indexOf('place') >= 0, g3);
  /* 줄임말·오타·평대·후보 단지(12/16 저녁 일반 AI 비교 남은 15건) */
  const GX2 = Object.assign({ today: '2026-12-16' }, { G: E.G, ex: { sgg: E.sggList || [], sido: E.sidoList || [] } }), GA = (n, a, t, p) => HYB.groundArgs(n, a, [t], p || [], GX2);
  check('30평대 → 전용 84㎡ 통과', GA('budget_search', { deal: 'jeonse', max: 80000, region: '송파구', area: 84, kind: 'apt' }, '송파구 30평대 전세 8억 이하로').miss.length === 0);
  check('잠실 → 송파구 통과', GA('price_trend', { region: '송파구' }, 'ㅇㅇ 잠실 집값 요새 어케됨').miss.length === 0);
  check('한 글자 오타(잠싱엘스 → 잠실엘스) 통과 · 다른 이름(래미안)은 막음', GA('danji_find', { name: '잠실엘스' }, '잠싱엘스 시세').miss.length === 0 && GA('danji_find', { name: '래미안' }, '잠싱엘스 시세').miss.length === 1);
  check('지역 말 안 함 + assume 의 서울 가정은 통과 · assume 없으면 막음', GA('budget_search', { deal: 'jeonse', max: 35000, region: '서울', assume: '서울 기준' }, '삼억 오천으로 전세 구할 수 있어?').miss.length === 0 && GA('budget_search', { deal: 'jeonse', max: 35000, region: '서울' }, '삼억 오천으로 전세 구할 수 있어?').miss.length === 1);
  check('같은 이름 후보(many) 중 하나는 통과', GA('recent_trades', { danji: { code: '11680', dong: '대치동', apt: '은마' } }, '은마 전세가율 얼마예요', [{ tool: 'danji_find', r: { ok: false, why: 'many', value: { cands: [{ code: '11680', dong: '대치동', apt: '은마' }] } } }]).miss.length === 0);
  const hy = fs.readFileSync(path.join(__dirname, '../assets/assistant-hybrid.js'), 'utf8'), gw = fs.readFileSync(path.join(__dirname, '../assets/llm-gateway.js'), 'utf8');
  check('결과에 가정 표시(assumed) · AI 에 넘기는 결과(slimOf)에도 포함', /assumed: '가정: ' \+ assumed/.test(hy) && /assumed: out\.assumed \|\| undefined/.test(gw));
  check('서버: 규칙 50(가정하고 먼저 답하기)·규칙 1 가정 허용·규칙 25 가정 값', /'50\. 가정하고 먼저 답하기[^\n]*assume[^\n]*가정:[^\n]*단지·지역·이름은 가정하지 않는다/.test(gs) && /'1\. 집예보 수치 항목[^\n]*규칙 50대로 흔한 경우를 가정\(assume\)/.test(gs) && /'25\.[^\n]*규칙 50의 assume 에 밝힌 가정 값은 넣어도 된다/.test(gs));
  console.log(`asst-assume: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})();
