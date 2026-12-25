/* ChatGPT 판정 반례(engine #333 12/25) — 질문 의도·숫자 정합 · node tools/v2-intent-card-test.js
   ① 수익률 질문('월세 얼마 받아야 5%')에 임대료 증액 카드가 숫자(750만)만 같아서 붙지 않음 · 증액을 물으면 붙음
   ② 취득세 포함 수익률 = 연 임대료 ÷ (매매가 − 보증금 + 취득세) — 725 ÷ (15,000 − 500 + 690) ≈ 4.77% · '월세 60만 4천' = 60.4만
   ③ 상권 근거 줄은 최근 조사 상권부터(본문 2026Q3인데 근거 줄 2023Q3만 나오던 것) */
'use strict';
const V2 = require('../assets/assistant-v2.js'), AT = require('../assets/assistant-tools.js'), R = require('../assets/asst-rule-tools.js'), MK = require('../assets/asst-tool-market.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } else console.log('✓ ' + k); };
const E = { L: require('../assets/loan-core.js'), T: require('../tax/tax-engine.js'), today: '2026-12-25' };
(async () => {
  const card = { title: '집주인이 보증금(월세)을 올려 달래요', result: { label: '한 번에 올릴 수 있는 최대(보증금)', value: '750만 원', note: '1억 5,000만 원 × 5%' }, inputs: [{ label: '지금 보증금', value: '1억 5,000만 원' }] };
  const TL = { NAMES: AT.NAMES, TOOLS: AT.TOOLS, run: async () => ({ ok: true, value: { head: '증액 상한', calcView: card }, calcView: card }) };
  const go = async (q, txt) => (await V2.create({ gw: { chat: async (req, run) => ({ ok: true, text: txt, results: [{ tool: 'calc_card', args: { q }, r: await run('calc_card', { q }) }] }) }, E, TL }).handle(q, null, {})).msgs[0].hy || {};
  const a = await go('1억 5천짜리 사면 월세 얼마 받아야 5% 나와?', '연 5%면 연 임대료 750만 원, 월 62만 5천 원이에요.');
  const b = await go('집주인이 보증금 1억 5천을 올려 달래요 얼마까지 올릴 수 있어?', '최대 750만 원까지 올릴 수 있어요.');
  check('① 수익률 질문에는 증액 카드 없음(숫자 750만이 같아도)', !(a.calcViews || []).some(v => /올려/.test(v.title)), a.calcViews);
  check('① 증액을 물으면 증액 카드 붙음', (b.calcViews || []).some(v => /올려/.test(v.title)), { b: b.calcViews, keys: Object.keys(b) });
  const y = R.mathCard('오피스텔 매매가 1억 5천, 보증금 500만, 월세 60만 4천, 취득세 690만 포함하면 실투자금 수익률은?');
  check('② 취득세 포함 실투자금 수익률 725 ÷ 15,190 = 4.77%', y && y.value.nums[0].v === '4.77%' && /725만/.test(y.value.head) && /1억 5,190만/.test(y.value.head), y && y.value);
  const y2 = R.mathCard('오피스텔 1억 5천에 사고 보증금 500만 월세 60만이면 취득세 포함 수익률?');
  check('② 오피스텔 취득세 금액을 안 주면 4.6%(690만) 어림이라 밝히고 포함', y2 && /4\.6% 어림/.test(y2.value.nums[0].s) && /1억 5,190만/.test(y2.value.head), y2 && y2.value);
  const y3 = R.mathCard('아파트 3억에 사서 보증금 2천만 월세 100만이면 취득세 포함 수익률?');
  check('② 주택은 취득세를 어림하지 않고 금액을 달라고 밝힘', y3 && !/취득세까지/.test(y3.value.head) && /취득세 금액/.test(JSON.stringify(y3)), y3);
  const DOC = { rone: [['옛상권A', 'a', { '집합상가|inc': [1.1, '2023Q3', '%', '2023Q3'] }], ['옛상권B', 'a', { '집합상가|vac': [9.1, '2023Q3', '%', '2023Q3'] }], ['새상권', 'a', { '집합상가|inc': [0.9, '2026Q3', '%', '2026Q3'] }]] };
  const r3 = await MK.commMarket({ code: '99999' }, Object.assign({}, E, { loadAux: async () => DOC }));
  check('③ 근거 줄 첫 줄이 최근 조사(2026Q3) 상권 · 기준 시점도 2026Q3', r3.ok && /^새상권\(2026Q3/.test(r3.basis[0]) && /2026Q3/.test(r3.asOf), r3.basis);
  /* ④ 'N억대' 가격대 — AI 가 상한만 넣어도 하한·상한을 그 가격대로(engine #333 N-7#1 순천 '1억대'에 5,600만 원) */
  const seen = []; const TLb = { NAMES: AT.NAMES, TOOLS: AT.TOOLS, run: async c => { seen.push(c.args); return { ok: true, value: { head: '후보', items: [] } }; } };
  const goB = async (q, args) => { seen.length = 0; await V2.create({ gw: { chat: async (req, run) => ({ ok: true, text: '네.', results: [{ tool: 'budget_search', args, r: await run('budget_search', args) }] }) }, E, TL: TLb }).handle(q, null, {}); return seen[0] || {}; };
  const b1 = await goB('전남 순천 아파트 1억대', { deal: 'sale', region: '전라남도 순천시', max: 19999 });
  check('④ 1억대 + AI 상한만 → 하한 1억·상한 1억 9,999만', b1.min === 10000 && b1.max === 19999, b1);
  const b2 = await goB('구미 아파트 5천만 원대 매매', { deal: 'sale', region: '경상북도 구미시' });
  check('④ 5천만 원대 → 5,000만~5,999만', b2.min === 5000 && b2.max === 5999, b2);
  const b3 = await goB('순천 아파트 1억대인데 3억까지도 볼게', { deal: 'sale', region: '전라남도 순천시', max: 30000 });
  check('④ AI 상한이 가격대 밖(3억)이면 건드리지 않음', b3.min == null && b3.max === 30000, b3);
  const b4 = await goB('순천 아파트 2억 이하', { deal: 'sale', region: '전라남도 순천시', max: 20000 });
  check('④ 가격대를 말하지 않으면 그대로', b4.min == null && b4.max === 20000, b4);
  /* ⑤ 숫자 참조 역할 대조(engine #333 8059818470 ④) */
  const LG = require('../assets/llm-gateway.js'), RS = [{ tool: 'budget_search', r: { ok: true, value: { items: [{ apt: '가상A', price: 35000, jeonse: 27500, gap: 7500 }] } } }];
  const q1 = LG.numRefs('가상A 매매가는 {{r1.items.0.jeonse|won}}이에요. 다른 말이에요.', RS), q2 = LG.numRefs('가상A 매매가는 {{r1.items.0.price|won}}, 전세는 {{r1.items.0.jeonse|won}}, 갭은 {{r1.items.0.gap|won}}이에요.', RS), q3 = LG.numRefs('취득세는 {{r1.items.0.gap|won}}이에요.', RS);
  check('⑤ 매매가 자리에 전세 칸 참조 → 그 문장 뺌', q1.bad.length === 1 && !/2억 7,500만/.test(q1.text) && /다른 말/.test(q1.text), q1);
  check('⑤ 역할이 맞으면 그대로(매매·전세·갭)', !q2.bad.length && /3억 5,000만 원, 전세는 2억 7,500만 원, 갭은 7,500만 원/.test(q2.text), q2);
  check('⑤ 취득세 자리에 갭 칸 → 뺌', q3.bad.length === 1, q3);
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
