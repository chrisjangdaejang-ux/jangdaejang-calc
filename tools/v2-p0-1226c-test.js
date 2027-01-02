/* v2 P0 반례 3차(ChatGPT #612 12/26 12:08Z·12:36Z) — 부정어·하한 누락·금액 역할
   ① '대구 수성구 아파트 말고 빌라 매매' → 아파트 도구 막음(빌라만) · 비교·둘 다 말함은 통과 · 'X에서 Y로 바꿔' 는 Y
   ② '5억 이상' → min 50000 · '2억 이상 3억 이하' → 양쪽
   ③ '2억에 샀고 대출이 1억' → salep 1억 막음 · '같은 가격에 팔면' → salep = 산 값 유지 · '4억에 팔면' 유지 · 산 값 역할 바로잡기 */
require('./cond-obey.js').wire(require('../assets/llm-gateway.js'));   // 돌려준 호출은 안내대로 고쳐 다시 부르는 가짜 AI
const fs = require('fs'), path = require('path');
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js');
const IX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gwangju-index.json'), 'utf8'));
const sggList = Object.keys(IX.sgg).map(c => { const g = IX.sgg[c], sd = IX.sido.find(x => x.name === g.sido) || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; })
  .concat([{ code: '50110', name: '제주시', sido: '제주특별자치도', short: '제주' }, { code: '50130', name: '서귀포시', sido: '제주특별자치도', short: '제주' }, { code: '11470', name: '양천구', sido: '서울특별시', short: '서울' }, { code: '27260', name: '수성구', sido: '대구광역시', short: '대구' }]);
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const DJ_JEJU = { code: '50110', dong: '외도일동', apt: '부영(2차)' }, DJ_MOK = { code: '11470', dong: '목동', apt: '부영2' };
async function go(q, turns, calls, opt) { opt = opt || {}; const seen = []; let k = 0, out = [];
  const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => { seen.push([c.tool, JSON.parse(JSON.stringify(c.args))]);
    if (c.tool === 'danji_find') return opt.find ? opt.find(c.args) : { ok: true, value: Object.assign({}, DJ_JEJU) };
    return { ok: true, value: { head: 'ok', rows: ['1. 가'], items: [{ apt: '가', dong: '나', code: '27260', price: 40000 }] }, tbl: { cap: '대구 수성구 표', head: ['단지', '값'], rows: [['1. 범어아이파크', '1억']] } }; } };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    if (k < calls.length) { const c = calls[k++]; return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c' + k, name: c[0], arguments: JSON.stringify(c[1]) }] }; }
    out = (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output)); return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '범어아이파크 1억이에요.' }; } });
  const E = { G, sggList, sidoList: IX.sido }; if (opt.findDanji !== false) E.findDanji = async () => null;
  const r = await V2.create({ gw, E, TL }).handle(q, null, { turns }); return { seen, out, tbl: r && r.msgs && r.msgs[0] && r.msgs[0].hy.tbl }; }
const ran = (r, tool) => r.seen.filter(x => x[0] === tool);
(async () => {
  /* ① 부정어 */
  let r = await go('대구 수성구 아파트 말고 빌라 매매 찾아줘', [], [['budget_search', { region: '대구 수성구', kind: 'apt', deal: 'sale' }]]);
  t(!ran(r, 'budget_search').length && r.out.some(o => o.why === 'kind_conflict' && /빌라/.test(o.value.said)), "'아파트 말고 빌라' → 아파트 검색 막음", r.out);
  r = await go('대구 수성구 아파트 말고 빌라 매매 찾아줘', [], [['nonres_rank', { region: '대구 수성구', kind: 'villa' }]]);
  t(ran(r, 'nonres_rank').length === 1, "'아파트 말고 빌라' → 빌라 도구 통과", r.out);
  for (const q of ['수성구 아파트 빼고 빌라 보여줘', '아파트 대신 오피스텔로 수성구 찾아줘', '수성구 아파트는 제외하고 빌라만', '분양권 말고 빌라 매매 수성구'])
  { r = await go(q, [], [['budget_search', { region: '대구 수성구', kind: 'apt', deal: 'sale' }]]); t(!ran(r, 'budget_search').length, `부정어 '${q}' → 아파트 막음`, r.out); }
  r = await go('수성구 아파트에서 빌라로 바꿔서 보여줘', [], [['budget_search', { region: '대구 수성구', kind: 'apt', deal: 'sale' }]]);
  t(!ran(r, 'budget_search').length, "'아파트에서 빌라로 바꿔' → 아파트 막음", r.out);
  r = await go('수성구 아파트랑 빌라 매매 비교해줘', [], [['budget_search', { region: '대구 수성구', kind: 'apt', deal: 'sale' }]]);
  t(ran(r, 'budget_search').length === 1, '비교(아파트랑 빌라)는 아파트도 통과', r.out);
  r = await go('수성구 아파트 매매 찾아줘', [], [['budget_search', { region: '대구 수성구', kind: 'apt', deal: 'sale' }]]);
  t(ran(r, 'budget_search').length === 1, '부정어 없는 아파트 질문은 그대로', r.out);
  /* ② 하한 */
  r = await go('대구 수성구 아파트 5억 이상 찾아줘', [], [['budget_search', { region: '대구 수성구', kind: 'apt', deal: 'sale' }]]);
  t(ran(r, 'budget_search')[0] && ran(r, 'budget_search')[0][1].min === 50000 && ran(r, 'budget_search')[0][1].max == null, "'5억 이상' → min 50000(상한 없음)", r.seen);
  r = await go('대구 수성구 빌라 2억 이상 3억 이하 찾아줘', [], [['nonres_rank', { region: '대구 수성구', kind: 'villa', price_max: 30000, metric: 'hi' }]]);
  t(ran(r, 'nonres_rank')[0] && ran(r, 'nonres_rank')[0][1].price_min === 20000 && ran(r, 'nonres_rank')[0][1].price_max === 30000, "'2억 이상 3억 이하' → 양쪽", r.seen);
  r = await go('대구 수성구 빌라 2억 이상 3억 이하 찾아줘', [], [['nonres_rank', { region: '대구 수성구', kind: 'villa' }]]);
  t(ran(r, 'nonres_rank')[0] && ran(r, 'nonres_rank')[0][1].price_min === 20000 && ran(r, 'nonres_rank')[0][1].price_max === 30000, '둘 다 빠져도 양쪽 채움', r.seen);
  r = await go('대구 수성구 아파트 5억 이하 추천', [], [['budget_search', { region: '대구 수성구', kind: 'apt', deal: 'sale' }]]);
  t(ran(r, 'budget_search')[0] && ran(r, 'budget_search')[0][1].min == null && ran(r, 'budget_search')[0][1].max === 50000, "'5억 이하'는 하한을 만들지 않음", r.seen);
  /* ③ 금액 역할 */
  r = await go('2억에 샀고 대출이 1억인데 나중에 팔면 양도세는?', [], [['transfer_tax', { acq: '2021-05', acqp: 20000, salep: 10000, hh: 1 }]]);
  t(ran(r, 'transfer_tax').every(x => x[1].salep !== 10000), "대출 1억은 판 값이 아님 → salep 뺌(매도가별 경우로)", r.seen);
  r = await go('2억에 사서 같은 가격에 팔면 양도세는?', [], [['transfer_tax', { acq: '2021-05', acqp: 20000, salep: 20000, hh: 1 }]]);
  t(ran(r, 'transfer_tax').some(x => x[1].salep === 20000), "'같은 가격에 팔면' → 판 값 = 산 값 유지", r.seen);
  r = await go('2억에 사서 같은 가격에 팔면 양도세는?', [], [['transfer_tax', { acq: '2021-05', acqp: 20000, hh: 1 }]]);
  t(ran(r, 'transfer_tax').some(x => x[1].salep === 20000), "'같은 가격에 팔면' AI 가 빼도 산 값으로", r.seen);
  r = await go('2억에 사서 4억에 팔면 양도세는?', [], [['transfer_tax', { acq: '2021-05', acqp: 20000, salep: 40000, hh: 1 }]]);
  t(ran(r, 'transfer_tax').some(x => x[1].salep === 40000), '4억에 팔면 → 유지', r.seen);
  r = await go('2억에 샀고 나중에 팔면 양도세는?', [], [['transfer_tax', { acq: '2021-05', acqp: 20000, salep: 20000, hh: 1 }]]);
  t(ran(r, 'transfer_tax').every(x => x[1].salep !== 20000), '지어낸 판 값(산 값과 같음) 뺌(매도가별 경우로)', r.seen);
  r = await go('대출 1억 끼고 3억에 샀는데 5억에 팔면 양도세', [], [['transfer_tax', { acq: '2021-05', acqp: 10000, salep: 50000, hh: 1 }]]);
  t(ran(r, 'transfer_tax').some(x => x[1].acqp === 30000 && x[1].salep === 50000), '산 값 역할 바로잡기(대출 1억 → 3억)', r.seen);
  r = await go('3억에 산 집 팔 때 5억이면 양도세', [], [['transfer_tax', { acq: '2021-05', acqp: 30000, salep: 50000, hh: 1 }]]);
  t(ran(r, 'transfer_tax').some(x => x[1].salep === 50000), "역할 말이 없는 금액('팔 때 5억')은 그대로", r.seen);
  r = await go('전세 보증금 2억 끼고 4억에 산 상가 6억에 팔면 정산', [], [['sell_settle', { acqp: 40000, salep: 20000 }]]);
  t(ran(r, 'sell_settle').every(x => x[1].salep !== 20000), 'sell_settle 도 같은 규칙(보증금 2억은 판 값 아님)', r.seen);
  /* 운영 12/26 화순 10턴: '대지 3.3㎡당 낮은 순으로'의 '대지'를 땅으로 읽어 건물 순위를 막던 것 */
  r = await go('대지 3.3㎡당 낮은 순으로', [{ r: 'u', t: '화순군 꼬마빌딩 추천해줘' }, { r: 'b', t: '후보예요' }], [['nonres_rank', { region: '화순군', kind: 'building', metric: 'pplo' }]]);
  t(ran(r, 'nonres_rank').length === 1, "'대지 3.3㎡당'은 땅 종류가 아님 — 건물 순위 통과", r.out);
  r = await go('대지 면적 넓은 건물로', [{ r: 'u', t: '화순군 꼬마빌딩 추천해줘' }, { r: 'b', t: '후보예요' }], [['nonres_rank', { region: '화순군', kind: 'building' }]]);
  t(ran(r, 'nonres_rank').length === 1, "'대지 면적'도 땅 종류가 아님", r.out);
  r = await go('화순 대지 시세', [], [['nonres_rank', { region: '화순군', kind: 'building' }]]);
  t(!ran(r, 'nonres_rank').length, "'대지 시세'는 땅 — 건물 순위 막음", r.out);
  /* 범위 = 단순 필터, '비슷한 가격'만 가까운 순(운영 12/26 구미 '2억 이상 3억 이하 빌라는?'이 가운데에 가까운 순) */
  r = await go('대구 수성구 빌라 2억 이상 3억 이하 보여줘', [], [['nonres_rank', { region: '대구 수성구', kind: 'villa', price_min: 20000, price_max: 30000, near: 'y' }]]);
  t(ran(r, 'nonres_rank')[0] && ran(r, 'nonres_rank')[0][1].near == null, '말한 범위에는 near 를 빼서 단순 필터', r.seen);
  r = await go('주변에 비슷한 가격의 빌라도 보여줘', [{ r: 'u', t: '대구 수성구 빌라 2억 5천 매물 어때' }, { r: 'b', t: '네' }], [['nonres_rank', { region: '대구 수성구', kind: 'villa', price_min: 20000, price_max: 30000, near: 'y', carry_said: '비슷한 가격' }]]);
  t(ran(r, 'nonres_rank')[0] && ran(r, 'nonres_rank')[0][1].near === 'y' && ran(r, 'nonres_rank')[0][1].price_min === 20000, "'비슷한 가격'은 앞 금액 둘레로 이어받고 near y 그대로", r.seen);
  console.log(`v2-p0-1226c: ${ok} ok, ${bad} fail`); if (bad) process.exit(1);
})();
