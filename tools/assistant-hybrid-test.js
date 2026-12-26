/* 내 비서 혼합형 1단계 자동 확인(engine #141·#142·#162) — 실행: node tools/assistant-hybrid-test.js </dev/null
   ① 연결 창구(assets/llm-gateway.js): 꺼짐·키 없음·승인 없음·한도 초과·하루 비용·시간 초과·이상한 응답이면 보내지 않거나 버림, 실제 공급자는 빈 껍데기(바깥으로 보내는 코드 없음)
   ② 개인정보 가리기: 이름·전화·주민번호·주소 번지·동호수·메일 — 창구가 실제로 넘긴 글(mock.last)에 남지 않음
   ③ 허용 도구 목록(assets/assistant-tools.js): 목록 밖 도구·이상한 인자·필수 인자 없음은 거부
   ④ 복합 대화 3개(모의 계획): 은마 팔고 잠실주공5단지 사기(정보 먼저 → 필수 조건만 묻기 → 양도세·순자금·비교·놓친 변수·다음 행동·[챙겨 줘])
      / '9억 집 사려는데 연봉 7천이면 대출 얼마?'(집값·연봉 역할) / '아 거주는 5년이었어'(정정 → 다시 계산) — 숫자는 tax-engine·loan-core·mine-core 직접 호출값과 같아야 함
   ⑤ 실패 시 자체 경로 대체, 단순 질문은 혼합 경로로 가지 않음
   ⑥ 언어모델이 숫자를 지어내면 버림: 숫자 든 문장·문장에 없는 금액·목록 밖 도구 — 답의 금액은 모두 도구 결과에서 나온 값(금액 감사)
   ⑦ 화면 조각: 글자 가리기(escape)·표 머리·'기억'·다른 서비스 이름 없음 · 내 비서 화면 연결(미리 보기만, ASSISTANT_ENABLED=false)
   ⑧ #143 ChatGPT 독립 문항(tools/guide-eval/set-chatgpt-*.json 이 있을 때만): 자체 경로 처리 수와 혼합 경로로 넘길 문항 수를 보여 줌(학습에 쓴 u4-09 는 독립 개선으로 세지 않음)
   자료: tools/fixtures/assistant-hybrid.json(공개 실거래 자료 일부 — 강남구·송파구 목록, 은마·잠실 주공5단지 평형) */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => { try { return fs.readFileSync(path.join(ROOT, p), 'utf8'); } catch (e) { return ''; } };
const LLM = require('../assets/llm-gateway.js'), HYB = require('../assets/assistant-hybrid.js'), TL = require('../assets/assistant-tools.js');
const G = require('../assets/guide-core.js'), M = require('../assets/mine-core.js'), AC = require('../assets/ask-core.js');
const GS = require('../assets/gongsi.js'), T = require('../tax/tax-engine.js'), L = require('../assets/loan-core.js'), ADJ = require('../tax/adjusted-areas.js'), REG = require('../assets/reg-zones.js'), AS = require('../assets/assistant-core.js');
const FX = JSON.parse(read('tools/fixtures/assistant-hybrid.json'));
const SC = JSON.parse(read('assets/guide/scenarios.json')), LEX = JSON.parse(read('assets/guide/lexicon.json'));
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 700) : ''); } }

const TODAY = '2026-12-04';
const GR = new Map(); for (const [k, d] of M.groupDanji(FX.list.map(M.listRow))) { d.sd = 's00'; GR.set('s00|' + k, d); }
const E = { T, L, ADJ, REG, M, A: AC, G, SC: SC.sc, RD: require('../assets/redev-core.js'), CY: require('../chungyak/cy-engine.js'), today: TODAY, months: FX.months, dataAt: FX.cut,
  sggName: c => (FX.sgg[c] || {}).name || '',
  /* 화면(assistant/index.html)과 같게: ask.js find — 이름이 맞는 단지가 없으면 가장 비슷한 단지(ask-core loose) */
  findDanji: async n => { const r = AC.parse(n, GR); let s = r.segs.find(x => x.pick || (x.cands || []).length); if (!s) s = AC.loose(GR, n); return s ? { pick: s.pick, cands: s.cands, dominant: s.dominant, loose: !!s.loose } : null; },
  gongsi: { load: async c => (FX.gongsi || {})[c] || null, pick: GS.pick },
  loadUnits: async c => FX.units.filter(u => u[0] === c), cmpHref: () => 'ask/?k=test' };
const unitOf = (apt, dong, band) => FX.units.find(u => u[2] === apt && u[1] === dong && u[3] === band);
const won = TL.won;
const allText = msgs => JSON.stringify(msgs.map(m => m.hy));
const findHy = (msgs, kind, tag) => (msgs.find(m => m.hy && m.hy.kind === kind && (!tag || m.hy.tag === tag)) || {}).hy;
const numOf = (c, k) => ((c && c.nums || []).find(n => n.k === k || n.k.indexOf(k) >= 0) || {}).v;
/** 금액 감사: 답에 나온 'n억 n만 원'·'n만 원'이 모두 도구 결과 값(또는 사용자가 말한 금액)을 같은 규칙으로 쓴 것인지 */
function moneyAudit(msgs, trace, userVals) {
  const ok = new Set();
  const walk = v => { if (typeof v === 'number' && isFinite(v)) { ok.add(won(Math.round(v))); ok.add(won(-Math.round(v)).replace(/^-/, '')); } else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk(trace.vals); (userVals || []).forEach(walk);
  ok.add('12억 원');   // 1세대 1주택 비과세 기준(소득세법 제89조 — 법 숫자)
  ok.add('14억 원');   // 2027년분~ 실거주 1주택 종부세 공제(종합부동산세법 개정 — 법 숫자, 문장은 tax-engine compTax 공제액에서 만듦)
  ok.add('800만 원'); ok.add('600만 원');   // 2027·2028년분 1주택 종부세 세액공제 한도(개정법 숫자 — tax-engine CPT_RULES what 문장 그대로)
  const rx = /(\d+억(?: [\d,]+만)? 원|[\d,]+만 원)/g, bad = [];
  for (const m of msgs) { const s = JSON.stringify(m.hy || {}); let x; while ((x = rx.exec(s))) if (!ok.has(x[1])) bad.push(x[1]); }
  return bad;
}

(async () => {
  /* ---------- ① 연결 창구 ---------- */
  const gsrc = read('assets/llm-gateway.js');
  check('창구: 바깥으로 보내는 코드 없음(fetch·XMLHttpRequest·sendBeacon·WebSocket·import)', !/(fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|import\s*\(|https?:\/\/)/.test(gsrc));
  check('창구: 실제 공급자 a·b 는 빈 껍데기(real) · 기본은 mock', LLM.ADAPTERS.a.real && LLM.ADAPTERS.b.real && !LLM.ADAPTERS.mock.real);
  const req0 = { text: '은마아파트 팔고 잠실주공5단지 사려는데 가능할까?', tools: TL.NAMES, today: TODAY };
  check('창구: 꺼져 있으면 off', (await LLM.create({ on: false }).plan(req0)).why === 'off');
  check('창구: 실제 공급자 키 없으면 nokey', (await LLM.create({ on: true, provider: 'a' }).plan(req0)).why === 'nokey');
  check('창구: 키가 있어도 대표 승인 표시 없으면 nokey', (await LLM.create({ on: true, provider: 'b', key: 'x' }).plan(req0)).why === 'nokey');
  let threw = 0; try { const r = await LLM.create({ on: true, provider: 'a', key: 'x', approved: true }).plan(req0); threw = r.why === 'fail' ? 1 : 0; } catch (e) { threw = 0; }
  check('창구: 승인·키가 있어도 지금은 연결 코드가 없어 fail → 자체 경로', threw === 1);
  check('창구: 입력 토큰 상한 넘으면 limit', (await LLM.create({ on: true, provider: 'mock', limits: { maxIn: 50 } }).plan(req0)).why === 'limit');
  LLM.ADAPTERS.t1 = { id: 't1', ready: () => true, plan: () => Promise.resolve({ goal: 'none' }) }; LLM.PRICE.t1 = { in: 50, out: 50 };
  check('창구: 한 번 비용 상한 넘으면 limit', (await LLM.create({ on: true, provider: 't1', limits: { maxWon: 1 } }).plan(req0)).why === 'limit');
  const gday = LLM.create({ on: true, provider: 't1', limits: { maxWon: 1000, dayWon: 300 } });
  let day = null; for (let i = 0; i < 400 && !day; i++) { const r = await gday.plan(req0); if (!r.ok) day = r.why; }
  check('창구: 하루 비용 상한 넘으면 day', day === 'day', day);
  LLM.ADAPTERS.t2 = { id: 't2', ready: () => true, plan: () => new Promise(() => {}) };
  check('창구: 응답이 늦으면 timeout', (await LLM.create({ on: true, provider: 't2', limits: { ms: 30 } }).plan(req0)).why === 'timeout');
  LLM.ADAPTERS.t3 = { id: 't3', ready: () => true, plan: () => Promise.resolve('이건 계획이 아니에요') };
  check('창구: JSON 이 아닌 응답은 bad', (await LLM.create({ on: true, provider: 't3' }).plan(req0)).why === 'bad');
  LLM.ADAPTERS.t4 = { id: 't4', ready: () => true, plan: () => Promise.resolve({ goal: 'none', say: '가'.repeat(5000) }) };
  check('창구: 출력 토큰 상한 넘으면 limit', (await LLM.create({ on: true, provider: 't4' }).plan(req0)).why === 'limit');

  /* ---------- ② 개인정보 가리기 ---------- */
  const pii = '저는 홍길동입니다. 010-1234-5678, 주민번호 900101-1234567, hong@test.com, 대치동 316-2 은마 31동 1203호 김철수 님 집 팔고 잠실주공5단지 사려는데';
  const mk = LLM.mask(pii);
  check('가리기: 이름·전화·주민번호·메일·번지·동호수가 남지 않음', !/(홍길동|김철수|010-1234|900101|1234567|hong@|316-2|1203)/.test(mk), mk);
  check('가리기: 단지 이름·금액 말은 남음(계획에 필요)', /잠실주공5단지/.test(mk) && /은마/.test(mk), mk);
  const gwM = LLM.create({ on: true, provider: 'mock' }), mock = LLM.ADAPTERS.mock;
  await gwM.plan({ text: pii, turns: [{ r: 'u', t: '제 이름은 박영희예요 02-555-1234' }], tools: TL.NAMES, today: TODAY });
  const sent = JSON.stringify(mock.last);
  check('가리기: 창구가 넘긴 글(문장·지난 대화)에 개인정보 없음', !/(홍길동|김철수|박영희|010-1234|02-555|900101|hong@|1203)/.test(sent), sent);
  check('가리기: 넘기는 칸은 문장·대화·이어 묻는 칸 이름·도구 이름·기준일·집 찾기 조건 한 줄·기억한 조건 한 줄·조건표·참고 후보(v145)뿐(기기 번호·관심 목록 없음)', Object.keys(mock.last).filter(k => k !== 'mode').sort().join(',') === 'cand,ctab,hq,known,pending,text,today,tools,turns' && mock.last.mode === undefined && mock.last.hq === '' && mock.last.known === '' && mock.last.cand === '' && mock.last.ctab === '');   // known: 사용자가 이미 말한 조건 한 줄(가린 뒤 — v13, 실제 AI 시험 12/10 되물음 반복)   // hq: 집 찾기 조건 한 줄(지역·종류·방 수 — 개인정보 없음, engine #168) · 집 찾기 상담이 아니면 빈 글

  /* ---------- ③ 허용 도구 목록 ---------- */
  for (const n of ['danji_find', 'recent_trades', 'danji_compare', 'transfer_tax', 'acq_tax', 'loan_limit', 'switch_funds', 'comp_tax', 'chungyak', 'redev_stage']) check(`도구 목록: ${n}`, TL.NAMES.indexOf(n) >= 0);
  check('도구: 목록 밖 거부(send_email)', TL.checkCall({ tool: 'send_email', args: {} }).why === 'tool');
  check('도구: __proto__·constructor 거부', TL.checkCall({ tool: '__proto__', args: {} }).ok === false && TL.checkCall({ tool: 'constructor', args: {} }).ok === false);
  check('도구: 금액이 글자면 거부', TL.checkCall({ tool: 'loan_limit', args: { price: '9억' } }).why === 'args');
  check('도구: 음수·너무 큰 금액 거부', TL.checkCall({ tool: 'loan_limit', args: { price: -5 } }).ok === false && TL.checkCall({ tool: 'loan_limit', args: { price: 1e9 } }).ok === false);
  check('도구: 필수 인자 없으면 거부', TL.checkCall({ tool: 'transfer_tax', args: { acqp: 90000 } }).why === 'args');
  check('도구: 모르는 인자는 버리고 통과', (() => { const c = TL.checkCall({ tool: 'acq_tax', args: { price: 90000, houses: 1, hack: 'x' } }); return c.ok && !('hack' in c.call.args); })());
  check('도구: 단지 인자는 단지 찾기 결과 모양만', TL.checkCall({ tool: 'recent_trades', args: { danji: '은마' } }).ok === false);
  const rd = await TL.run({ tool: 'redev_stage', args: { stage: '5' } }, E);
  check('도구: 재개발 단계(길잡이 계산 그대로)', rd.ok && /조합설립인가/.test(rd.value.head), rd);

  /* ---------- ④ 흐름 ① 은마 팔고 잠실주공5단지 ---------- */
  const HY = HYB.create({ gw: LLM.create({ on: true, provider: 'mock' }), E });
  const q1 = '은마아파트 팔고 잠실주공5단지 사려는데 가능할까?';
  check('고르기: 팔고 사기 문장은 혼합 경로', HYB.route(q1, null, { ruleTop: 'switch_order' }));
  check('고르기: 단순 질문(취득세 얼마예요)은 자체 경로', !HYB.route('취득세 얼마예요', null, { ruleTop: 'acq_tax' }));
  check('고르기: 길잡이가 되묻는 중이면 자체 경로', !HYB.route('9억 7천', null, { guideBusy: true, ruleTop: 'loan_limit' }));
  const r1 = await HY.handle(q1, null, { ruleTop: 'switch_order' });
  check('흐름①-1: 답이 있음', r1 && r1.msgs && r1.msgs.length >= 3, r1);
  const em = unitOf('은마', '대치동', '84㎡대'), jj = unitOf('주공아파트 5단지', '잠실동', '84㎡대');
  const emP = M.bandSummary(em, FX.months).price, jjP = M.bandSummary(jj, FX.months).price;
  const pre = findHy(r1.msgs, 'card', '먼저 알아본 것');
  check('흐름①-1: 정보 먼저 — 은마 최근 실거래(파는 가격) = mine-core 값', pre && numOf(pre, '은마 최근 실거래') === won(emP), [numOf(pre, '은마 최근 실거래'), won(emP)]);
  check('흐름①-1: 잠실주공5단지 최근 실거래(사는 가격) = mine-core 값', numOf(pre, '잠실주공5단지 최근 실거래') === won(jjP));
  const acq0 = T.acqTax({ price: jjP * 1e4, houses: 1, adj: ADJ.isAdjusted('서울', '송파구', TODAY) === true, over85: false });
  check('흐름①-1: 살 때 취득세 = tax-engine acqTax', numOf(pre, '취득세') === won(Math.round(acq0.total / 1e4)), [numOf(pre, '취득세'), acq0.total]);
  const l0 = L.limit({ price: jjP, code: '11710', own: 'none', income: 0, debt: 0, rate: 4 });
  check('흐름①-1: 대출 최대 = loan-core 담보·가격대 한도 중 작은 값', numOf(pre, '대출 최대') === won(Math.floor(Math.min(l0.a, l0.b))));
  check('흐름①-1: 양도세는 조건을 알기 전에 숫자로 내지 않음', !/양도세\(지방소득세/.test(allText(r1.msgs)));
  const ask1 = findHy(r1.msgs, 'ask');
  check('흐름①-1: 필수 조건만 묻기(산 때·산 가격·집 수·실제로 산 기간)', ask1 && /산 때/.test(ask1.t) && /산 가격/.test(ask1.t) && /집 수/.test(ask1.t) && /실제로 산 기간/.test(ask1.t) && JSON.stringify(r1.hst.need) === '["acq","acqp","hh","rs"]', ask1);
  const und1 = findHy(r1.msgs, 'und');
  check('흐름①-1: 이렇게 이해했어요 — 잠실주공5단지를 송파구 잠실동으로(실거래 신고 이름 함께)', und1 && und1.items.some(x => /송파구 잠실동 잠실주공5단지/.test(x) && /주공아파트 5단지/.test(x)) && und1.items.some(x => /강남구 대치동 은마/.test(x)), und1);
  check('흐름①-1: 첫 문장(언어모델 말)은 숫자 없이', !/\d/.test((findHy(r1.msgs, 'lead') || {}).t.replace(/잠실주공5단지/g, '')));
  check('흐름①-1: 금액 감사(도구 결과 값만)', moneyAudit(r1.msgs, r1.trace).length === 0, moneyAudit(r1.msgs, r1.trace));

  const q2 = '2012년 3월에 9억에 샀고 집은 은마 하나, 쭉 살았어요';
  check('고르기: 이어지는 답은 혼합 경로', HYB.route(q2, r1.hst, {}));
  const r2 = await HY.handle(q2, r1.hst, {});
  check('흐름①-2: 답이 있음', r2 && r2.msgs, r2);
  check('흐름①-2: 조건 채움(산 때·산 가격·1채·쭉 살았음)', r2.hst.slots.acq === '2012-03' && r2.hst.slots.acqp === 90000 && r2.hst.slots.hh === 1 && r2.hst.slots.rs === 'acq' && r2.hst.need.length === 0, r2.hst.slots);
  const adjA = d => ADJ.isAdjusted('서울', '강남구', d) === true;
  const EXP = Math.round(require('../tax/exp-estimate.js').estimate(90000, '2012-03-31').total) * 1e4;   // 대표 12/24 10:50: 필요경비를 말하지 않으면 공용 추정값(세금·갈아타기 화면·도구 같음)
  const cgt = rm => T.calcCGT({ acqDate: '2012-03-31', acqPrice: 90000 * 1e4, price: emP * 1e4, expenses: EXP, residMonths: rm, living: rm > 0, houses: 1, acqAdj: adjA('2012-03-31'), adjAt: adjA, saleDate: TODAY, salePrice: emP * 1e4, saleAdj: adjA(TODAY) });
  const rmAll = Math.floor(Math.round((Date.parse(TODAY) - Date.parse('2012-03-31')) / 864e5) / 30.4375);
  const tx1 = cgt(rmAll), card2 = findHy(r2.msgs, 'card', '갈아타기 계산');
  check('흐름①-2: 양도세 = tax-engine calcCGT(같은 입력)', card2 && numOf(card2, '양도세') === won(Math.round(tx1.total / 1e4)), [numOf(card2, '양도세'), tx1.total]);
  const fsS = L.brokerSale(emP).broker, fsB = L.brokerSale(jjP).broker, net = Math.round(emP - Math.round(tx1.total / 1e4) - fsS), needB = Math.round(jjP + Math.round(acq0.total / 1e4) + fsB);
  const gap1 = Math.round(net + Math.floor(Math.min(l0.a, l0.b)) - needB);
  check('흐름①-2: 손에 남는 돈 = 판 돈 − 양도세 − 중개보수', numOf(card2, '손에 남는 돈') === won(net), [numOf(card2, '손에 남는 돈'), won(net)]);
  check('흐름①-2: 부족/여유 = 손에 남는 돈 + 대출 − (집값 + 취득세 + 중개보수)', numOf(card2, gap1 >= 0 ? '여유' : '부족') === won(Math.abs(gap1)) && card2.head.indexOf(won(Math.abs(gap1))) >= 0, [card2.head, gap1]);
  check('흐름①-2: 근거·기준일·가정 표시', card2.asOf.length >= 2 && card2.assume.length >= 2 && card2.src.length >= 2 && card2.asOf.some(x => /세법 기준일/.test(x)) && card2.asOf.some(x => /실거래/.test(x)));
  const cmp = findHy(r2.msgs, 'cmp');
  check('흐름①-2: 두 단지 비교 카드(같은 기준 줄)', cmp && cmp.rows.some(r => /최근 실거래/.test(r[0]) && r[1] === won(emP) && r[2] === won(jjP)), cmp);
  const vars = findHy(r2.msgs, 'vars');
  { const v8 = vars && vars.items.find(v => /세법 개정/.test(v.t));
    const cgtAt = d => T.calcCGT({ acqDate: '2012-03-31', acqPrice: 90000 * 1e4, price: emP * 1e4, expenses: EXP, residMonths: Math.floor(Math.round((Date.parse(d) - Date.parse('2012-03-31')) / 864e5) / 30.4375), living: true, houses: 1, acqAdj: adjA('2012-03-31'), adjAt: adjA, saleDate: d, salePrice: emP * 1e4, saleAdj: adjA(d) }).total;
    check('흐름①-2: 놓친 변수 — 세법 개정(#166 규칙표): 2028·2029년에 팔 때 양도세 = calcCGT(양도일만 바꿈)·상태 표시', v8 && v8.d.indexOf(won(Math.round(cgtAt('2028-01-01') / 1e4))) >= 0 && v8.d.indexOf(won(Math.round(cgtAt('2029-01-01') / 1e4))) >= 0 && /통과|정부안|확정/.test(v8.t), [v8, cgtAt('2028-01-01'), cgtAt('2029-01-01')]); }
  check('흐름①-2: 놓친 변수 — 갈아타기 순서(먼저 팔기·먼저 사기 대출, 처분 기한)', vars.items.some(v => /먼저 팔까/.test(v.t) && /년 안에 팔아야/.test(v.d)));
  check('흐름①-2: 놓친 변수 — 취득세', vars.items.some(v => /취득세/.test(v.d)));
  check('흐름①-2: 놓친 변수 — 토지거래허가구역(reg-zones 표)', vars.items.some(v => /토지거래허가구역/.test(v.t)));
  check('흐름①-2: 놓친 변수는 4개까지(과잉 정보 방지)', vars.items.length <= 4);
  const nx = r2.msgs.find(m => m.hy && m.hy.kind === 'next');
  check('흐름①-2: 다음 행동 버튼(비교·갈아타기 계산·양도세)', nx && nx.hy.links.length === 5 && nx.hy.links.some(l => l.href === 'switch/'));
  /* engine #176: 두 단지 모두 그 단지 상세 화면(시세·실거래·점수)으로 바로 — 살 집 먼저 */
  check('흐름①-2: 단지 바로가기 — 살 집·파는 집 상세(mine/?d=코드|동|지번|이름&b=평형)', nx.hy.links[0].href.indexOf('mine/?') === 0 && /d=11710\|잠실동\|/.test(decodeURIComponent(nx.hy.links[0].href)) && /d=11680\|대치동\|316\|은마/.test(decodeURIComponent(nx.hy.links[1].href)) && /&b=/.test(nx.hy.links[0].href) && /단지 정보 보기/.test(nx.hy.links[0].t), nx.hy.links);
  check('흐름①-2: 단지 바로가기 화면 그림(HTML)에 링크가 실제로 나옴', (() => { const h = HYB.html(nx.hy, { esc: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;') }); return /href="mine\/\?/.test(h) && /단지 정보 보기/.test(h); })());
  const due = AS.dueFrom(nx.card, TODAY);
  check('흐름①-2: [챙겨 줘] — 내 비서 dueFrom 이 날짜를 찾음(토지거래허가 지정 기한 먼저, 종부세 과세기준일 다음)', due.length === 2 && due[0].d === '2027-06-30' && due[1].d === '2027-06-01' && /종부세/.test(due[1].t), due);
  { const vb = vars.items.find(v => /가진 동안/.test(v.t));
    check('흐름①-2: 놓친 변수 — 종부세 개정(#167): 살 집이 12억 넘으면 실거주 14억·비거주 12억 공제를 짚고 금액은 만들지 않음', vb && /종부세/.test(vb.d) && vb.d.indexOf('14억 원') >= 0 && vb.d.indexOf('12억 원') >= 0 && /공시가격을 알려 주시면/.test(vb.d) && /국회 통과/.test(vb.src), vb); }
  /* comp_tax 도구 = tax-engine compTax 그대로(공시가격은 사용자가 말한 값만) */
  for (const [a, p] of [[{ price: 160000, year: 2027, resident: 'y' }, { year: 2027, resident: true }], [{ price: 160000, year: 2027, resident: 'n' }, { year: 2027, resident: false }], [{ price: 200000, age: 65, years: 10 }, { age: 65, years: 10 }], [{ price: 200000, year: 2027, resident: 'y', age: 65, years: 10 }, { year: 2027, resident: true, age: 65, years: 10 }]]) {
    const r = await TL.run({ tool: 'comp_tax', args: a }, E), d = T.compTax(Object.assign({ prices: [a.price * 1e4], one: true }, p));
    check(`도구: 종부세 comp_tax = compTax (${JSON.stringify(a)})`, r.ok && r.value.total_won === d.total && r.value.lowerBound === !!d.lowerBound, [r.value, d.total]);
  }
  { const r = await TL.run({ tool: 'comp_tax', args: { price: 130000, year: 2027, resident: 'y' } }, E), r2b = await TL.run({ tool: 'comp_tax', args: { price: 150000, year: 2027 } }, E), r2c = await TL.run({ tool: 'comp_tax', args: { price: 130000, year: 2027 } }, E);
    /* 12/26 종합부동산세법 제7조(법률 제22153호): 1주택은 14억 원 넘을 때만 납세의무 — 13억은 사는지 몰라도 0원·되묻지 않음, 15억은 12억 공제로 계산하고 되묻기 */
    check('도구: 종부세 — 공시 13억 실거주는 2027년분 없음, 실거주 모르면(15억) 12억 공제로 계산하고 되묻기 표시 · 13억은 몰라도 0원', r2c.value.total === 0 && !r2c.value.askResident &&, r.ok && r.value.none && r.value.total === 0 && r2b.value.total > 0 && r2b.value.askResident && r2b.value.lowerBound, [r.value, r2b.value]); }
  check('도구: 종부세 — 공시가격도 단지도 없으면 계산하지 않고 공시가격을 물음(시세로 짐작하지 않음)', (await TL.run({ tool: 'comp_tax', args: { year: 2027 } }, E)).why === 'need' && (await TL.run({ tool: 'comp_tax', args: { year: 2027, danji: { code: '11680', dong: '청담동', jibun: '99-99', apt: '없는단지' } } }, E)).why === 'nogongsi');
  check('흐름①-2: 맞춤 소식용 단지(살 집) 표시', nx.dj && nx.dj.code === '11710' && nx.dj.apt === '주공아파트 5단지');
  check('흐름①-2: 금액 감사(도구 결과 값만)', moneyAudit(r2.msgs, r2.trace, [r2.hst.slots]).length === 0, moneyAudit(r2.msgs, r2.trace, [r2.hst.slots]));
  check('흐름①-2: 권유 말 없음', !G.BAD.test(allText(r2.msgs)));

  /* ---------- ④ 흐름 ③ 정정: 거주 5년 ---------- */
  const q3 = '아 거주는 5년이었어';
  check('고르기: 조건 정정은 혼합 경로', HYB.route(q3, r2.hst, {}));
  const r3 = await HY.handle(q3, r2.hst, {});
  const card3 = findHy(r3.msgs, 'card', '갈아타기 계산'), tx3 = cgt(60);
  check('흐름③: 거주 5년으로 다시 계산 — 양도세 = calcCGT(실제로 산 기간 60개월)', card3 && numOf(card3, '양도세') === won(Math.round(tx3.total / 1e4)), [numOf(card3, '양도세'), tx3.total]);
  check('흐름③: 거주 5년이면 세금이 늘어남(장기보유특별공제 거주분 줄어듦)', tx3.total > tx1.total);
  check('흐름③: 바뀐 조건·달라진 결과 표시', card3.changed && /산 날부터 쭉 → 5년/.test(card3.changed[0]) && card3.diff[0] === `양도세 ${won(Math.round(tx1.total / 1e4))} → ${won(Math.round(tx3.total / 1e4))}`, [card3.changed, card3.diff]);
  check('흐름③: 다른 조건(산 때·산 가격·집 수)은 그대로', r3.hst.slots.acq === '2012-03' && r3.hst.slots.acqp === 90000 && r3.hst.slots.hh === 1 && r3.hst.slots.rs_years === 5 && r3.hst.slots.rs == null);
  check('흐름③: 금액 감사', moneyAudit(r3.msgs, r3.trace, [r3.hst.slots, r2.hst.last]).length === 0, moneyAudit(r3.msgs, r3.trace, [r3.hst.slots, r2.hst.last]));
  const r3b = await HY.handle('팔 가격은 32억이에요', r3.hst, {});
  const card3b = r3b && r3b.msgs && findHy(r3b.msgs, 'card', '갈아타기 계산');
  check('흐름③: 파는 가격 정정(사용자 금액 우선)', card3b && numOf(card3b, '은마 판 돈') === won(320000) && r3b.hst.slots.salep === 320000, card3b && card3b.nums);

  /* ---------- ④ 흐름 ② 9억 집 + 연봉 7천 ---------- */
  const q4 = '9억 집 사려는데 연봉 7천이면 대출 얼마?';
  const r4 = await HY.handle(q4, null, { ruleTop: 'loan_limit' });
  check('흐름②: 금액 역할 — 집값 9억·연 소득 7천(연봉 9억 아님)', r4 && r4.hst.slots.price === 90000 && r4.hst.slots.income === 7000, r4 && r4.hst.slots);
  const und4 = findHy(r4.msgs, 'und');
  check('흐름②: 이렇게 이해했어요에 집값·연 소득을 먼저 보여 줌', und4 && und4.items.indexOf('집값: 9억 원') >= 0 && und4.items.indexOf('연 소득: 7,000만 원') >= 0, und4);
  const l4 = L.limit({ price: 90000, g: 'reg', own: 'none', income: 7000, debt: 0, rate: 4 });
  const c4 = findHy(r4.msgs, 'card', '대출 한도');
  check('흐름②: 대출 최대 = loan-core limit', c4 && numOf(c4, '대출 최대') === won(Math.floor(l4.L)), [c4 && c4.nums, l4.L]);
  check('흐름②: 매달 갚을 돈 = loan-core monthly', numOf(c4, '매달 갚을 돈') === won(Math.round(L.monthly(Math.floor(l4.L), 4, l4.term))));
  check('흐름②: 소득 기준으로 지역과 상관없이 같으면 지역을 묻지 않음(필수 조건만)', /지역과 상관없이/.test(c4.head) && !findHy(r4.msgs, 'ask'), c4.head);
  check('흐름②: 금액 감사', moneyAudit(r4.msgs, r4.trace, [r4.hst.slots]).length === 0, moneyAudit(r4.msgs, r4.trace, [r4.hst.slots]));
  const r5 = await HY.handle('집값 9억 연봉 6천만 원 무주택인 경우 주택담보대출 한도', null, { ruleTop: 'loan_limit' });
  check('흐름②: #143 u4-09 문장도 집값 9억·연 소득 6천', r5 && r5.hst.slots.price === 90000 && r5.hst.slots.income === 6000 && r5.hst.slots.own === 'none', r5 && r5.hst.slots);
  const r6 = await HY.handle('8억 집 사려는데 연봉 1억 5천이면 대출 얼마?', null, { ruleTop: 'loan_limit' });
  const c6 = r6 && findHy(r6.msgs, 'card', '대출 한도');
  check('흐름②: 지역에 따라 달라지면 두 경우를 나란히 + 지역만 묻기', c6 && /규제지역이면/.test(c6.head) && findHy(r6.msgs, 'ask') && /어느 지역/.test(findHy(r6.msgs, 'ask').t), c6 && c6.head);
  const r6b = await HY.handle('서울이에요', r6.hst, {});
  const c6b = r6b && findHy(r6b.msgs, 'card', '대출 한도'), l6 = L.limit({ price: 80000, g: 'reg', own: 'none', income: 15000, debt: 0, rate: 4 });
  check('흐름②: 지역 답 → 규제지역 하나로 다시 계산', c6b && numOf(c6b, '대출 최대') === won(Math.floor(l6.L)) && r6b.hst.slots.group === 'reg', c6b && c6b.nums);

  /* ---------- ⑤ 실패 시 자체 경로 ---------- */
  const off = await HYB.create({ gw: LLM.create({ on: false }), E }).handle(q1, null, {});
  check('대체: 창구가 꺼져 있으면 fallback(off) → 화면은 길잡이로', off && off.fallback === 'off' && !off.msgs, off);
  LLM.ADAPTERS.t5 = { id: 't5', ready: () => true, plan: () => Promise.reject(new Error('500')) };
  const bad5 = await HYB.create({ gw: LLM.create({ on: true, provider: 't5' }), E }).handle(q1, null, {});
  check('대체: 공급자 오류면 fallback(fail)', bad5 && bad5.fallback === 'fail');
  const lim = await HYB.create({ gw: LLM.create({ on: true, provider: 'mock', limits: { maxIn: 10 } }), E }).handle(q1, null, {});
  check('대체: 한도 초과면 fallback(limit)', lim && lim.fallback === 'limit');
  const none = await HY.handle('강아지랑 산책하기 좋은 동네 있을까요 요즘', null, { ruleTop: null });
  check('대체: 계획을 못 세우면(none) fallback', none && none.fallback === 'none', none);
  const D = { sc: SC.sc, lex: LEX, q: SC.q, narrow: SC.narrow }, ctx = { sgg: [], sido: [], today: TODAY };
  const st0 = G.chatStart(q1, D, ctx, { m: {}, from: {} });
  check('대체: 같은 문장을 길잡이(자체 규칙)는 갈아타기로 받음', st0 && st0.id === 'switch_order', st0 && st0.id);
  const g2 = read('assets/guide.js');
  check('대체: 대화창이 혼합 경로 답이 없으면 아래 자체 경로로 이어감(guide.js o.hybrid)', /if \(o\.hybrid && t && qv === undefined\)/.test(g2) && /if \(H && H\.msgs && H\.msgs\.length\)/.test(g2));

  /* ---------- ⑥ 지어낸 숫자 버리기 ---------- */
  const fake = LLM.create({ on: true, provider: 'mock' }); LLM.ADAPTERS.mock.script = [{ goal: 'switch', say: '은마는 35억에 팔 수 있어요. 세금은 2억이에요. 무조건 사세요. 두 단지를 계산해 볼게요.',
    slots: { sell_name: '은마', buy_name: '잠실주공5단지', salep: 350000, acqp: 50000, hh: 2, made_up: 1 },
    calls: [{ id: 'x', tool: 'send_email', args: { to: 'a@b.c' } }, { id: 'y', tool: '__proto__', args: {} }, { id: 'tx', tool: 'transfer_tax', args: { acq: '2010-01', acqp: 50000, salep: 350000, hh: 1, live: 'acq' } }, { id: 's', tool: 'danji_find', args: { name: '은마' } }] }];
  const rf = await HYB.create({ gw: fake, E }).handle(q1, null, {});
  LLM.ADAPTERS.mock.script = null;
  check('지어낸 숫자: 숫자·권유 말이 든 문장은 통째로 뺌', rf && findHy(rf.msgs, 'lead') && findHy(rf.msgs, 'lead').t === '두 단지를 계산해 볼게요.', rf && findHy(rf.msgs, 'lead'));
  check('지어낸 숫자: 문장에 없는 금액(35억·5억)·집 수는 버림', !('salep' in rf.hst.slots) && !('acqp' in rf.hst.slots) && !('hh' in rf.hst.slots) && rf.trace.plan.dropped.indexOf('salep') >= 0 && rf.trace.plan.dropped.indexOf('made_up') >= 0, rf.trace.plan);
  check('지어낸 숫자: 목록 밖 도구 거부(send_email·__proto__)', rf.trace.plan.rejected.indexOf('send_email') >= 0 && rf.trace.plan.rejected.indexOf('__proto__') >= 0);
  check('지어낸 숫자: 근거 없는 인자로 부른 양도세는 실행하지 않음', !rf.trace.log.some(x => x.tool === 'transfer_tax' && x.ok) && rf.trace.plan.dropped.some(x => /^transfer_tax\./.test(x)));
  check('지어낸 숫자: 파는 가격은 실거래 값(35억 아님)', numOf(findHy(rf.msgs, 'card', '먼저 알아본 것'), '은마 최근 실거래') === won(emP) && !/35억 원/.test(allText(rf.msgs)));
  check('지어낸 숫자: 금액 감사', moneyAudit(rf.msgs, rf.trace).length === 0, moneyAudit(rf.msgs, rf.trace));
  check('확인: 날짜·집 수·기간은 문장에 있을 때만', HYB.grounded('acq', '2012-03', ['2012년 3월에 샀어요']) && !HYB.grounded('acq', '2011-03', ['2012년 3월에 샀어요']) && HYB.grounded('hh', 1, ['집은 하나예요']) && !HYB.grounded('hh', 2, ['집은 하나예요']) && HYB.grounded('rs_years', 5, ['5년 살았어요']) && !HYB.grounded('rs_years', 7, ['5년 살았어요']));

  /* ---------- ⑦ 화면 조각·연결 ---------- */
  const h = HYB.html({ kind: 'und', items: ['<img src=x onerror=alert(1)>'] }, { esc: AS.esc });
  check('화면: 글자 가리기(escape)', !/<img/.test(h) && /&lt;img/.test(h));
  const ht = HYB.html(cmp, { esc: AS.esc });
  check('화면: 비교 표 머리(scope)·가로 넘침 막는 감싸개', /scope="col"/.test(ht) && /scope="row"/.test(ht) && /class="hy-tw"/.test(ht));
  const screen = r2.msgs.concat(r4.msgs).map(m => HYB.html(m.hy, { esc: AS.esc })).join('') + read('assets/assistant-hybrid.js').replace(/\/\*[\s\S]*?\*\//g, '');
  check("화면: '기억' 표현 없음", !/기억/.test(screen));
  check('화면: 다른 서비스·AI 회사 이름 없음', !/(호갱|직방|아실|리치고|네이버|ChatGPT|GPT|Claude|클로드|Gemini|제미나이|OpenAI|Anthropic)/i.test(screen + read('assets/assistant-tools.js')));
  check('화면: 새 파일에 내 비서 주소(링크) 없음', !/assistant\//.test(read('assets/llm-gateway.js') + read('assets/assistant-tools.js') + read('assets/assistant-hybrid.js')));
  const page = read('assistant/index.html'), cfg = read('assets/config.js');
  check('연결: ASSISTANT_ENABLED=true(일반 공개 2026-12-09) · ASSISTANT_LLM server(v86 — 키·시험 코드 없으면 모의 응답)', /ASSISTANT_ENABLED: true,/.test(cfg) && /ASSISTANT_LLM: 'server',/.test(cfg));
  check('연결: 내 비서 화면이 창구·도구·흐름을 불러옴', /assets\/llm-gateway\.js\?v=\d+/.test(page) && /assets\/assistant-tools\.js\?v=\d+/.test(page) && /assets\/assistant-hybrid\.js\?v=\d+/.test(page));
  check('연결: 혼합형은 누구나(언어모델 자리는 모의) · 실제 AI 는 미리 보기 + server 만(HYLIVE)', /var HYLIVE = preview\(\) && CFG\.ASSISTANT_LLM === 'server';/.test(page) && /if \(HYB && LLMG && ATL && CFG\.ASSISTANT_LLM && CFG\.ASSISTANT_LLM !== 'off'\)/.test(page) && /hybrid: HY \? hybrid : null/.test(page));
  check('연결: 실제 공급자는 키·승인 없이 만듦(key 빈 값·approved false)', /key: '', approved: false/.test(page));
  check('연결: 상담 상태는 대화 줄 meta 에만 · [대화 지우기]가 함께 지움', /TS\.meta\.hy = r\.hst/.test(page) && /TS\.meta\.hy = null; CHAT\.clear\(\)/.test(page));
  check('연결: 비서 메시지 그리기(m.hy)', /if \(m\.hy\) \{ var hh = HYB \? HYB\.html\(m\.hy, \{ esc: esc, href: href, row: 1 \}\) : null; return hh \? row\(hh, cont\)/.test(page));

  /* ---------- ④-2 종부세 흐름(goal hold, engine #167·#141): 2026년분·2027년분 나란히, 숫자는 compTax 그대로 ---------- */
  {
    const cmp = (pub, p) => T.compTax(Object.assign({ prices: [pub * 1e4], one: true }, p));
    const vtx = d => d.base <= 0 ? '없음' : `${d.lowerBound ? '적어도 ' : ''}${won(Math.round(d.total / 1e4))}`;
    const q = '공시 16억 집에 살고 있는데 내년 종부세 얼마나 나와요?';
    check('종부세: 혼합 경로로 감(규칙 경로는 올해분만)', HYB.route(q, null, { ruleTop: 'hold_tax' }));
    check('종부세: 그냥 "종부세 얼마"는 자체 경로 그대로', !HYB.route('공시 16억 종부세 얼마', null, { ruleTop: 'hold_tax' }));
    const h1 = await HY.handle(q, null, { ruleTop: 'hold_tax' });
    const c1 = findHy(h1.msgs, 'card', '종부세');
    const e26 = cmp(160000, { year: 2026 }), e27 = cmp(160000, { year: 2027, resident: true });
    check('종부세①: 2026년분 = compTax(2026)', numOf(c1, '2026년분') === vtx(e26), [numOf(c1, '2026년분'), vtx(e26)]);
    check('종부세①: 2027년분 실거주 = compTax(2027, 실거주) · 하한 표시', numOf(c1, '2027년분 · 실제로 살면') === vtx(e27) && /적어도/.test(vtx(e27)), [numOf(c1, '2027년분'), vtx(e27)]);
    check('종부세①: 살고 있다고 했으니 비거주 줄은 없음 · 되묻지 않음', !c1.nums.some(n => /세를 주면/.test(n.k)) && h1.hst.slots.resident === 'y' && (h1.hst.need || []).indexOf('resident') < 0);
    check('종부세①: 이렇게 이해했어요(공시가격·실거주·1주택 가정)', /공시가격: 16억 원/.test(allText(h1.msgs)) && /1세대 1주택/.test(allText(h1.msgs)));
    check('종부세①: 고쳐 말하기 예시도 종부세에 맞게(사실 세를 줬어요)', /사실 세를 줬어요/.test(HYB.html(h1.msgs.find(m => m.hy && m.hy.kind === 'und').hy, { esc: x => String(x) })));
    check('종부세①: 나이·보유 기간 세액공제 되묻기', /세액공제/.test(allText(h1.msgs)));
    const nx = h1.msgs.find(m => m.hy && m.hy.kind === 'next'), dd = AS.dueFrom(nx.card, TODAY);
    check('종부세①: [챙겨 줘] 2027-06-01 과세기준일', dd.length === 1 && dd[0].d === '2027-06-01', dd);
    check('종부세①: 공포·하한 안내(가정)', /공포/.test(allText(h1.msgs)));
    check('종부세①: 금액 감사(도구 결과 값만)', moneyAudit(h1.msgs, h1.trace, [h1.hst.slots]).length === 0, moneyAudit(h1.msgs, h1.trace, [h1.hst.slots]));
    check('종부세①: 권유 말 없음', !G.BAD.test(allText(h1.msgs)));
    /* 나이·보유 기간 채우기 → 세액공제 반영 */
    const h1b = await HY.handle('67세, 12년 보유했어요', h1.hst, {});
    const c1b = findHy(h1b.msgs, 'card', '종부세'), e27b = cmp(160000, { year: 2027, resident: true, age: 67, years: 12 });
    check('종부세①-2: 나이·보유 기간 채우면 compTax(age, years)와 같음', c1b && numOf(c1b, '2027년분 · 실제로 살면') === vtx(e27b) && h1b.hst.slots.age === 67 && h1b.hst.slots.hold_years === 12, [c1b && numOf(c1b, '2027년분'), vtx(e27b), h1b.hst && h1b.hst.slots]);
    /* 정정: 사실 세 줬어요 → 비거주로 다시 */
    const h1c = await HY.handle('아 사실 세를 줬어요', h1b.hst, {});
    const c1c = findHy(h1c.msgs, 'card', '종부세'), e27c = cmp(160000, { year: 2027, resident: false, age: 67, years: 12 });
    check('종부세①-3: 정정(세 줬어요) → 비거주로 다시 계산 · 바뀐 조건 표시', c1c && numOf(c1c, '2027년분 · 세를 주면') === vtx(e27c) && (c1c.changed || []).some(x => /실제로 사는지/.test(x)), [c1c && c1c.nums, vtx(e27c), c1c && c1c.changed]);
    /* 실거주 모름 → 두 갈래 + 되묻기 */
    const h2 = await HY.handle('공시가격 13억 아파트 2027년 종부세 바뀐다던데', null, { ruleTop: 'hold_tax' });
    const c2 = findHy(h2.msgs, 'card', '종부세');
    check('종부세②: 실거주 모르면 두 갈래(살면 없음·세 주면 compTax 비거주)', c2 && numOf(c2, '2027년분 · 실제로 살면') === '없음' && numOf(c2, '2027년분 · 세를 주면') === vtx(cmp(130000, { year: 2027, resident: false })) && vtx(cmp(130000, { year: 2027, resident: false })) === '없음'   /* 14억 이하라 세를 줘도 0원(제7조) */, c2 && c2.nums);
    check('종부세②: 지금 살고 계신지 되묻기(빠른 답 단추)', (h2.hst.need || []).indexOf('resident') >= 0 && /살고 계신가요/.test(allText(h2.msgs)));
    const h2b = await HY.handle('살고 있어요', h2.hst, {});
    const c2b = findHy(h2b.msgs, 'card', '종부세');
    check('종부세②-2: "살고 있어요" → 2027년분 없음으로 확정', c2b && /2027년분 없음/.test(c2b.head) && h2b.hst.slots.resident === 'y', c2b && c2b.head);
    /* 시세만 말하면 공시가격을 짐작하지 않고 되묻기 */
    const h3 = await HY.handle('시세 25억 아파트 실거주인데 내년 종부세 얼마나 나와요', null, { ruleTop: 'hold_tax' });
    check('종부세③: 시세만 말하면 공시가격을 묻고 금액은 만들지 않음', !findHy(h3.msgs, 'card', '종부세') && /공시가격을 짐작해 계산하지 않을게요/.test(allText(h3.msgs)) && (h3.hst.need || []).indexOf('pub') >= 0, allText(h3.msgs).slice(0, 300));
    const h3b = await HY.handle('18억이요', h3.hst, {});
    const c3b = findHy(h3b.msgs, 'card', '종부세');
    check('종부세③-2: 공시가격 답(18억이요) → 계산', c3b && numOf(c3b, '2027년분 · 실제로 살면') === vtx(cmp(180000, { year: 2027, resident: true })), c3b && c3b.nums);
    /* 나이 숫자가 금액에 붙지 않음(guide-core moneys — '20억 65세') */
    const h4 = await HY.handle('공시가 20억 65세 10년 보유 실거주 내년 종부세', null, { ruleTop: 'hold_tax' });
    const c4 = findHy(h4.msgs, 'card', '종부세');
    check('종부세④: "공시가 20억 65세" → 공시가격 20억·나이 65·보유 10년(2026년분 68만 원 사례와 같음)', h4.hst.slots.pub === 200000 && h4.hst.slots.age === 65 && h4.hst.slots.hold_years === 10 && numOf(c4, '2026년분') === vtx(cmp(200000, { year: 2026, age: 65, years: 10 })), [h4.hst.slots, c4 && c4.nums]);
    check('금액 읽기: "20억 65세"의 65는 나이(20억 65만 원 아님)', G.moneys('공시가 20억 65세').map(m => m.v).join() === '200000' && G.moneys('20억 5000만 원').map(m => m.v).join() === '205000' && G.moneys('3억 5천').map(m => m.v).join() === '35000');
    /* 여러 채면 1주택 계산을 하지 않음 */
    const h5 = await HY.handle('집이 2채인데 공시 10억 실거주 집 내년 종부세', null, { ruleTop: 'hold_tax' });
    check('종부세⑤: 2채면 1주택 공제로 계산하지 않고 계산기로', !findHy(h5.msgs, 'card', '종부세') && /여러 채/.test(allText(h5.msgs)));
  }

  /* ---------- ④-3 실제 AI 연결됨 + 공시가격 자동 조회(engine #162 — 대표 12/5 09:51 '청담대리이편한세상1차 34평 … 올해 종부세 얼마 나오지?' → 공시가격을 물음) ---------- */
  {
    const Q = '청담대리이편한세상1차 34평 가지고 있는데 올해 종부세 얼마 나오지?';
    const PUB = 160100;   // FX.gongsi 11680|청담동|30-33 84㎡대 중간값(국토교통부 2026-01-01) — 청담대림이-편한세상
    const cmp = (pub, p) => T.compTax(Object.assign({ prices: [pub * 1e4], one: true }, p));
    const vtx = d => d.base <= 0 ? '없음' : `${d.lowerBound ? '적어도 ' : ''}${won(Math.round(d.total / 1e4))}`;
    /* 고르기 */
    check('연결됨: 규칙이 알아들은 종부세 질문도 실제 AI 경로로', HYB.route(Q, null, { ruleTop: 'prop_tax', live: true }));
    check('연결 안 됨: 종부세 + 단지 이름이면 혼합 경로(공시가격 자동 조회 — engine #168), 단지 이름 없으면 규칙 경로 그대로', HYB.route(Q, null, { ruleTop: 'prop_tax' }) && HYB.route(Q, null, { ruleTop: 'prop_tax', live: false }) && !HYB.route('종부세 얼마 나와요', null, { ruleTop: 'prop_tax' }));
    check('연결됨: 짧은 인사·맞장구도 AI 가(engine #333 처분 — 로컬 정형 답 0) · 단추는 규칙 경로', HYB.route('안녕하세요', null, { live: true }) && HYB.route('감사합니다!', null, { live: true }) && HYB.route('네', null, { live: true }) && !HYB.route('안녕하세요', null, { live: true, btn: true }));
    check('연결됨: 단추 응답은 규칙 경로', !HYB.route('강남구 청담동 청담2차이-편한세상', null, { live: true, btn: true }));
    check('연결됨: 길잡이가 묻는 중 단순 숫자 답(16억이요·5년)은 규칙 경로, 새 질문은 AI 경로', !HYB.route('16억이요', null, { live: true, guideBusy: true }) && !HYB.route('5년', null, { live: true, guideBusy: true }) && HYB.route('은마 팔고 잠실 사면 양도세 얼마예요?', null, { live: true, guideBusy: true }));
    check('연결됨: 단순 질문(취득세 얼마예요)도 AI 경로 — 품질 우선(00-PRIORITIES 1-1)', HYB.route('취득세 얼마예요', null, { ruleTop: 'acq_tax', live: true }));
    /* 문장에서 단지 이름·평형 */
    const dt = TL.danjiText(Q, AC);
    check('이름 뽑기: 세금·보유·질문 말 빼고 단지 이름만 + 34평 → 전용 84㎡', dt.name === '청담대리이편한세상1차' && dt.hint && dt.hint.area === 84, dt);
    check('단지 찾기: 오타(대리)·1차 덧붙임도 가장 비슷한 단지 한 곳(청담대림이-편한세상)', (await E.findDanji('청담대리이편한세상1차')).pick.apt === '청담대림이-편한세상');
    /* 연결됨(모의 서버 응답 — 계획 goal hold, 공시가격 칸 없음) */
    const posts = [];
    const mkGw = planOf => { const g = LLM.create({ on: true, provider: 'server', mockFallback: true, code: 'jdj-test-2026', dev: 'abcdefabcdef1234', post: async b => { posts.push(b); return b.kind === 'plan' ? { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.2, plan: planOf(b) } : { ok: false, why: 'fail' }; } }); g.state.srvLive = true; return g; };
    const gwL = mkGw(() => ({ goal: 'hold', say: '종부세를 계산해 볼게요.', slots: { area: 34 }, calls: [], ask: ['pub'], conf: 0.9 }));
    const HL = HYB.create({ gw: gwL, E });
    check('연결됨 판단: 서버 창구 + 시험 코드 + 서버 live', HL.live() === true && HYB.gwLive(gwL) && !HYB.gwLive(LLM.create({ on: true, provider: 'mock' })));
    const L1 = await HL.handle(Q, null, { ruleTop: 'prop_tax', guideBusy: false, turns: [] });
    const cL = L1 && L1.msgs && findHy(L1.msgs, 'card', '종부세'), txtL = L1 && L1.msgs ? allText(L1.msgs) : '';
    check('연결됨①: 혼합 경로(실제 AI 계획)로 답함', !!cL && L1.trace.live === true && L1.trace.provider === 'server' && posts.length === 1 && posts[0].kind === 'plan', L1 && (L1.trace || L1));
    check('연결됨①: 공시가격을 묻지 않음', !/공시가격은 얼마|공시가격을 알려 주시면/.test(txtL) && (L1.hst.need || []).indexOf('pub') < 0, txtL.slice(0, 400));
    check('연결됨①: 공시가격 자동 조회 값(84㎡대 중간값 16억 100만 원)으로 계산', L1.hst.slots.pub === PUB && numOf(cL, '공시가격') === won(PUB), [L1.hst.slots, cL && cL.nums]);
    check('연결됨①: 2026년분 = compTax(공시 16억 100만)', numOf(cL, '2026년분') === vtx(cmp(PUB, { year: 2026 })), [numOf(cL, '2026년분'), vtx(cmp(PUB, { year: 2026 }))]);
    check('연결됨①: 2027년분 실거주·비거주 나란히(#167 14억·12억)', numOf(cL, '2027년분 · 실제로 살면') === vtx(cmp(PUB, { year: 2027, resident: true })) && numOf(cL, '2027년분 · 세를 주면') === vtx(cmp(PUB, { year: 2027, resident: false })), cL && cL.nums);
    check('연결됨①: "공시가격은 ○○(평형 중간값, 층에 따라 ○~○)로 계산했어요 — 다르면 알려 주세요"', /공시가격은 16억 100만 원\(84㎡대 150호 중간값, 층에 따라 15억 4,000만 원~16억 2,300만 원\)으로 계산했어요/.test(txtL) && /2026년 1월 1일 기준 국토교통부 공동주택 공시가격/.test(txtL) && /다르면/.test(txtL), txtL.slice(0, 600));
    check('연결됨①: 기준일·출처(부동산공시가격알리미) 표시', cL.asOf.some(a => /공시가격 2026년 1월 1일 기준/.test(a)) && cL.src.some(x => /공시가격/.test(x.t)), [cL.asOf, cL.src]);
    check('연결됨①: 이렇게 이해했어요 — 찾은 단지(말씀하신 이름 함께)·공시가격', /단지: 강남구 청담동 청담대림이-편한세상\(말씀하신 ‘청담대리이편한세상1차’/.test(txtL) && /집예보 공시가격 자료에서 찾았어요/.test(txtL), txtL.slice(0, 500));
    check('연결됨①: 가장 비슷한 단지로 골랐다고 알림', /가장 비슷한/.test(txtL));
    check('연결됨①: 필요한 것만 되묻기(실거주·나이·보유 기간)', /살고 계신가요/.test(txtL) && /나이와 가진 기간/.test(txtL) && (L1.hst.need || []).indexOf('resident') >= 0);
    const nx = findHy(L1.msgs, 'next');
    check('연결됨①: 단지 상세 화면(#176)·종부세 계산기(공시가격 미리 넣기) 링크', nx && nx.links[0].href === TL.danjiHref({ sd: 's00', code: '11680', dong: '청담동', jibun: '30-33', apt: '청담대림이-편한세상' }, '84㎡대') && nx.links.some(l => l.href === `tax/#cpt;std=${PUB};gs=2026-01-01`), nx && nx.links);
    check('연결됨①: 금액 감사(도구 결과 값만)', moneyAudit(L1.msgs, L1.trace, [L1.hst.slots]).length === 0, moneyAudit(L1.msgs, L1.trace, [L1.hst.slots]));
    check('연결됨①: 권유 말 없음', !G.BAD.test(txtL));
    /* 이어서: 살고 있어요 → 공시가격은 다시 찾지 않고 같은 값 */
    const L1b = await HL.handle('지금 살고 있어요', L1.hst, { turns: [] });
    const cL1b = L1b && L1b.msgs && findHy(L1b.msgs, 'card', '종부세'); if (!cL1b) console.log('  L1b:', JSON.stringify(L1b).slice(0, 600));
    check('연결됨①-2: "살고 있어요" → 같은 공시가격으로 2027년분 실거주 확정', cL1b && numOf(cL1b, '2027년분 · 실제로 살면') === vtx(cmp(PUB, { year: 2027, resident: true })) && L1b.hst.slots.resident === 'y' && L1b.hst.slots.pub === PUB, cL1b && cL1b.nums);
    /* 고쳐 말하기: 공시가격 15억 → 그 값으로(자동 값 안내 빠짐) */
    const L1c = await HL.handle('아 공시가격 15억이었어요', L1b.hst, { turns: [] });
    const cL1c = L1c && L1c.msgs && findHy(L1c.msgs, 'card', '종부세');
    check('연결됨①-3: 공시가격을 고치면 그 값으로 다시 계산', cL1c && L1c.hst.slots.pub === 150000 && numOf(cL1c, '2026년분') === vtx(cmp(150000, { year: 2026 })) && !numOf(cL1c, '공시가격(집예보'), cL1c && cL1c.nums);
    /* 후보가 여럿 → 지역과 함께 단추로 되묻기 → 고르면 그 단지 공시가격 */
    const L2 = await HL.handle('청담편한세상 34평 올해 종부세 얼마예요', null, { ruleTop: 'prop_tax', turns: [] });
    const a2 = L2 && L2.msgs && findHy(L2.msgs, 'ask');
    check('후보 여럿: 단추(구·동·단지)로 되묻고 공시가격은 묻지 않음', a2 && a2.quick.length >= 2 && a2.quick.every(q => /^~강남구 청담동 /.test(q[0])) && !/공시가격은 얼마/.test(allText(L2.msgs)) && (L2.hst.need || []).join() === 'danji' && !findHy(L2.msgs, 'card', '종부세'), a2);
    const pick2 = a2.quick.find(q => /청담2차/.test(q[0]));
    const L2b = await HL.handle(pick2[0].slice(1), L2.hst, { turns: [], btn: true });
    const c2b = L2b && L2b.msgs && findHy(L2b.msgs, 'card', '종부세');
    check('후보 고르기: 고른 단지(청담2차 84㎡대 13억 9,300만 원) 공시가격으로 계산 · 계획 요청 없이(비용 0원)', c2b && L2b.hst.slots.pub === 139300 && numOf(c2b, '2026년분') === vtx(cmp(139300, { year: 2026 })) && L2b.trace.provider === 'local', [L2b && (L2b.trace || L2b), c2b && c2b.nums]);
    /* 평형을 말하지 않으면 가장 흔한 평형 + 가정 표시 */
    const L3 = await HL.handle('은마 가지고 있는데 내년 종부세 얼마 나와요', null, { ruleTop: 'prop_tax', turns: [] });
    const c3 = L3 && L3.msgs && findHy(L3.msgs, 'card', '종부세');
    check('평형 모름: 호 수가 가장 많은 평형(은마 74㎡대 23억 5,800만 원) + 가정 표시', c3 && L3.hst.slots.pub === 235800 && /가장 흔한 74㎡대 기준/.test(allText(L3.msgs)), [L3 && L3.hst && L3.hst.slots, c3 && c3.assume]);
    check('2027년분: 올해 공시가격 그대로라고 본 가정 표시', /2027년분도 2026년 공시가격 그대로/.test(allText(L3.msgs)));
    /* 연결 안 됨(모의 응답): 종부세+내년이면 지금처럼 혼합 경로 — 공시가격 자동 조회는 같이 */
    const L4 = await HY.handle('청담대림 34평 살고 있는데 내년 종부세 얼마예요', null, { ruleTop: 'prop_tax' });
    const c4 = L4 && L4.msgs && findHy(L4.msgs, 'card', '종부세');
    check('모의 응답(연결 안 됨)도 공시가격 자동 조회', c4 && L4.hst.slots.pub === PUB && numOf(c4, '2027년분 · 실제로 살면') === vtx(cmp(PUB, { year: 2027, resident: true })), c4 && c4.nums);
    /* 계획이 실패하면 null 이 아니라 fallback(길잡이 대체) */
    const gwF = LLM.create({ on: true, provider: 'server', mockFallback: true, code: 'jdj-test-2026', dev: 'abcdefabcdef1234', post: async () => ({ ok: false, why: 'budget' }) }); gwF.state.srvLive = true;
    const F1 = await HYB.create({ gw: gwF, E }).handle(Q, null, { ruleTop: 'prop_tax' });
    check('연결됨인데 한도 초과 → 길잡이 대체(fallback)', F1 && F1.fallback === 'limit', F1);
    /* 실제 AI 상담(도구 왕복): 계획 none → danji_find(오타 이름) → comp_tax(danji, area 84 — 34평) → 공시가격 자동 */
    let stp = 0; const seen = [];
    const gwC = LLM.create({ on: true, provider: 'server', mockFallback: true, code: 'jdj-test-2026', dev: 'abcdefabcdef1234', post: async b => {
      seen.push(b);
      if (b.kind === 'plan') return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.2, plan: { goal: 'none', say: '', slots: {}, calls: [], ask: [], conf: 0.9 } };
      stp++;
      if (stp === 1) return { ok: true, step: 'tool', tier: 'luna', model: 'gpt-6-luna', won: 0.3, calls: [{ call_id: 'c1', name: 'danji_find', arguments: '{"name":"청담대리이편한세상1차"}' }], items: [{ role: 'user', content: 'x' }] };
      if (stp === 2) { const v = JSON.parse(b.items.filter(x => x.type === 'function_call_output')[0].output).value; return { ok: true, step: 'tool', tier: 'luna', model: 'gpt-6-luna', won: 0.3, calls: [{ call_id: 'c2', name: 'comp_tax', arguments: JSON.stringify({ danji: { code: v.code, dong: v.dong, apt: v.apt, jibun: v.jibun }, area: 84, year: 2026 }) }], items: b.items }; }
      const o = JSON.parse(b.items.filter(x => x.type === 'function_call_output').pop().output);
      return { ok: true, step: 'final', tier: 'luna', model: 'gpt-6-luna', won: 0.4, text: `공시가격 ${won(o.value.price)} 기준으로 2026년분 종부세는 ${won(o.value.total)}이에요.` };
    } }); gwC.state.srvLive = true;
    const C1 = await HYB.create({ gw: gwC, E }).handle('청담대리이편한세상1차 34평 종부세가 궁금해요 어떻게 되나요', null, { ruleTop: 'prop_tax', turns: [] });
    const aiC = C1 && C1.msgs && findHy(C1.msgs, 'ai');
    const ctOut = seen.length >= 3 ? JSON.parse(seen[seen.length - 1].items.filter(x => x.type === 'function_call_output').pop().output) : {};
    check('AI 상담: comp_tax 가 단지·34평(84㎡)만으로 공시가격 자동 조회(사용자에게 묻지 않음)', ctOut.ok && ctOut.value.price === PUB && ctOut.value.pub && ctOut.value.pub.auto, ctOut);
    check('AI 상담: 답 숫자 통과(공시가격·세액이 도구 결과에 있음) + 단지 상세·종부세 계산기 링크', aiC && /16억 100만 원/.test(aiC.t) && aiC.links.some(l => /^mine\/\?/.test(l.href)) && aiC.links.some(l => /종부세 계산기/.test(l.t)), aiC);
    const defs = LLM.toolDefs(TL), dC = defs.find(d => d.name === 'comp_tax');
    /* 화면 연결: 실제 AI 연결됨 표시(srvLive)·공시가격 자료·비슷한 단지 찾기 · 길잡이(대체 경로)도 같은 자동 조회 */
    const pg = read('assistant/index.html'), gj = read('assets/guide.js');
    check('화면: 내 비서가 공시가격 자료(gongsi.js)·비슷한 단지 찾기(ask.js find)를 씀 · 서버 live 면 srvLive', /assets\/gongsi\.js\?v=\d+/.test(pg) && /gongsi: window\.JDJ_GONGSI/.test(pg) && /AK\.find \|\| AK\.ask/.test(pg) && /HYGW\.state\.srvLive = !!\(r && r\.ok && r\.live\)/.test(pg));
    check('길잡이(대체 경로): 재산세·종부세는 공시가격을 묻기 전에 자동 조회 · 후보는 #gsN 단추 · 단추 응답 표시(btn)', /sc\.id === 'prop_tax' && \(ST\.a\.pub == null/.test(gj) && /async function gsAuto/.test(gj) && /AC\.nameText/.test(gj) && /\^#gs\\d\$/.test(gj) && /ruleTop: r0\.top \? r0\.top\.id : null, btn,/.test(gj));
    check('도구 설명: comp_tax 는 공시가격이 선택(단지·평형이면 자동 조회) · 설명 300자 안(서버 자름)', dC && dC.parameters.required.indexOf('price') < 0 && dC.parameters.properties.danji && dC.parameters.properties.area && /묻지 말고/.test(dC.description) && dC.description.length <= 300, dC);
  }

  /* ---------- ⑧ #143 독립 문항(있을 때만) ---------- */
  const EV = require('./guide-eval.js'), sets = fs.readdirSync(path.join(__dirname, 'guide-eval')).filter(f => /^set-chatgpt-[\w-]+\.json$/.test(f));
  if (sets.length) {
    const { D: D2, ctx: ctx2 } = EV.loadData();
    const items = sets.flatMap(f => JSON.parse(fs.readFileSync(path.join(__dirname, 'guide-eval', f), 'utf8')).items);
    const R = EV.run(items, D2, ctx2), LEARNED = new Set(['u4-09']);
    const toHy = R.rows.filter(r => HYB.route(r.q, null, { ruleTop: r.top })), missHy = R.misses.filter(r => HYB.route(r.q, null, { ruleTop: r.top }));
    console.log(`  #143 독립 문항 ${R.n}개: 자체 경로 처리 ${R.handled}/${R.n} (학습에 쓴 문항 ${[...LEARNED].filter(id => R.rows.some(r => r.id === id && r.handled)).length}개 포함 — 독립 개선으로 세지 않음)`);
    console.log(`  혼합 경로로 넘길 문항 ${toHy.length}개 · 그중 자체 경로가 못 맞힌 문항 ${missHy.length}/${R.misses.length}개(실제 언어모델 연결 뒤 다시 잼)`);
    check('#143: u4-09(집값 9억·연봉 6천) 값 읽기 고침', R.rows.find(r => r.id === 'u4-09') && R.rows.find(r => r.id === 'u4-09').slotsOk);
  } else console.log('  #143 독립 문항 파일(tools/guide-eval/set-chatgpt-*.json)이 아직 없어 측정을 건너뛰어요');
  const probes = [['집값 9억 연봉 6천만 원', 90000, 6000], ['집값은 12억 연봉은 9천만 원', 120000, 9000], ['매매가 8억 연봉 7천만원', 80000, 7000], ['연봉 8천만원 집값 9억원', 90000, 8000]];
  for (const [q, p, i] of probes) { const m = G.extract(q, { today: TODAY }).money; check(`금액 역할(자체 경로): ${q}`, m.price === p && m.income === i, m); }

  console.log(`\n내 비서 혼합형: ${pass} 통과 · ${fail} 실패`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
