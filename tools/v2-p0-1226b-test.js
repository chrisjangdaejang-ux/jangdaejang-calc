/* v2 P0 반례(ChatGPT #612 07:36Z·08:35Z, 12/26) — 모든 도구 공통 인자 검사(guardArgs)
   d14 제주 외도일동 부영(2차) → 서울 목동 code 11470 으로 계산(지역 다른 단지 막기 · 단지 찾기 결과에 없는 단지 막기)
   m02 수성구 빌라 → '전세는?'에 아파트 전세 순위(nonres_rank kind=jeonse) — 부동산 종류는 따로 지킴
   금액 조건: 1% 오차 없이(50400 → 50000) · 상한 누락 채움 · 매매가·보증금 역할 따로
   장소 근처: 지역 전체 순위는 막음 · 빈 dongs([]·'')는 좁힌 것 아님 · 동 목록 근사 표는 동 목록·실제 거리 미확인 밝힘 */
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
  /* d14 */
  let r = await go('제주시 외도일동 부영(2차) 84㎡ 시세', [], [['danji_find', { name: '부영(2차)', region: '제주시 외도일동' }], ['recent_trades', { danji: DJ_MOK, area: 84 }]]);
  t(!ran(r, 'recent_trades').length, 'd14 제주 질문에 서울 목동 단지(11470)로 recent_trades 를 실행하지 않음', r.seen);
  t(r.out.some(o => o.why === 'danji_unfound' || o.why === 'danji_region_conflict'), 'd14 → 다시 찾게 안내(danji_unfound·danji_region_conflict)', r.out);
  r = await go('제주시 외도일동 부영(2차) 84㎡ 시세', [], [['danji_find', { name: '부영(2차)', region: '제주시 외도일동' }], ['recent_trades', { danji: DJ_JEJU, area: 84 }]]);
  t(ran(r, 'recent_trades').length === 1 && ran(r, 'recent_trades')[0][1].danji.code === '50110', 'd14 단지 찾기 결과(제주 50110)를 그대로 넣으면 통과', r.seen);
  r = await go('제주시 외도일동 부영(2차) 매물 4억 7천 적당해?', [], [['danji_find', { name: '부영(2차)' }], ['price_check', { danji: DJ_MOK, price: 47000, area: 84 }]], { find: () => ({ ok: true, value: Object.assign({}, DJ_MOK) }) });
  t(!ran(r, 'price_check').length && r.out.some(o => o.why === 'danji_region_conflict'), 'd14 단지 찾기가 다른 지역 단지를 줘도 제주 질문이면 price_check 막음(지역 대조)', r.out);
  r = await go('부영(2차) 시세', [{ r: 'u', t: '제주시 외도일동 아파트 알아보는 중' }, { r: 'b', t: '네' }], [['recent_trades', { danji: DJ_MOK }]]);
  t(!ran(r, 'recent_trades').length && r.out.some(o => o.why === 'danji_unfound'), 'd14 단지 찾기 없이 지어낸 단지(목동) → 한 번 찾아 같은 단지 아니면 막음', r.out);
  r = await go('양천구 목동 부영2 와 제주시 외도일동 부영(2차) 비교', [], [['danji_find', { name: '부영2', region: '양천구' }], ['recent_trades', { danji: DJ_MOK }]], { find: () => ({ ok: true, value: Object.assign({}, DJ_MOK) }) });
  t(ran(r, 'recent_trades').length === 1, '비교 질문에서 사용자가 직접 말한 지역(양천구) 단지는 통과', r.out);
  /* m02 */
  r = await go('전세는?', [{ r: 'u', t: '대구 수성구 빌라 시세' }, { r: 'b', t: '수성구 빌라 매매 중간값은 2억이에요' }], [['nonres_rank', { region: '대구 수성구', kind: 'jeonse' }]]);
  t(!ran(r, 'nonres_rank').length && r.out.some(o => o.why === 'kind_conflict' && /빌라/.test(o.value.said)), 'm02 빌라 대화의 전세 질문에 아파트 전세 순위(kind=jeonse) 막음', r.out);
  r = await go('전세는?', [{ r: 'u', t: '대구 수성구 빌라 시세' }, { r: 'b', t: '네' }], [['region_lease', { region: '대구 수성구', kind: 'villa' }]]);
  t(ran(r, 'region_lease').length === 1, 'm02 빌라 전세(region_lease kind=villa)는 통과', r.seen);
  r = await go('수성구 아파트랑 빌라 전세 비교', [], [['nonres_rank', Object.assign({ region: '대구 수성구', kind: 'jeonse' }, AT.TOOLS.nonres_rank.args.house_type ? { house_type: 'apt' } : {})]]);
  t(ran(r, 'nonres_rank').length === (AT.TOOLS.nonres_rank.args.house_type ? 1 : 0), '두 종류를 함께 말하면 종류마다 따로 통과(집 종류 칸이 없으면 섞인 순위라 막음)', r.out);
  r = await go('황성동 땅 평당 얼마야', [{ r: 'u', t: '경주 아파트 2억대로 볼만한 곳' }, { r: 'b', t: '후보예요' }], [['area_trades', { region: '대구 수성구', kind: 'apt' }]]);
  t(!ran(r, 'area_trades').length && r.out.some(o => o.why === 'kind_conflict'), '앞 대화에 아파트가 있어도 이번에 땅을 물으면 아파트 거래 표 막음', r.out);
  r = await go('양평 땅 2억에 2021년 5월에 샀는데 나중에 팔면 양도세 얼마야?', [], [['transfer_tax', { acq: '2021-05', acqp: 20000, salep: 20000, hh: 1, kind: 'land' }]]);
  t(!ran(r, 'transfer_tax').some(x => x[1].salep === 20000 && x[1].acqp === 20000 && !x[1].times), '판 값을 산 값과 같게 지어낸 값은 뺌(매도가별 경우로)', r.seen);
  r = await go('2억에 사서 3억에 팔면 양도세는?', [], [['transfer_tax', { acq: '2021-05', acqp: 20000, salep: 30000, hh: 1 }]]);
  t(ran(r, 'transfer_tax').some(x => x[1].salep === 30000), '말한 판 값은 그대로', r.seen);
  /* 금액 조건 */
  r = await go('대구 수성구 아파트 5억 이하 추천', [], [['budget_search', { region: '대구 수성구', kind: 'apt', deal: 'sale', max: 50400 }], ['budget_search', { region: '대구 수성구', kind: 'apt', deal: 'sale', max: 50000 }]]);
  t(ran(r, 'budget_search').length === 1 && ran(r, 'budget_search')[0][1].max === 50000, '상한 50400 은 조회하지 않고 다시 부르게 → 5억으로 한 번만 조회', r.seen);
  r = await go('대구 수성구 아파트 5억 이하 추천', [], [['budget_search', { region: '대구 수성구', kind: 'apt', deal: 'sale' }], ['budget_search', { region: '대구 수성구', kind: 'apt', deal: 'sale', max: 50000 }]]);
  t(ran(r, 'budget_search').length === 1 && ran(r, 'budget_search')[0][1].max === 50000, '상한 누락 → 알려 주고 다시 부르게(코드가 넣지 않음)', r.seen);
  r = await go('대구 수성구 아파트 5억 이상', [], [['budget_search', { region: '대구 수성구', kind: 'apt', deal: 'sale', min: 30000 }], ['budget_search', { region: '대구 수성구', kind: 'apt', deal: 'sale', min: 50000 }]]);
  t(ran(r, 'budget_search').length === 1 && ran(r, 'budget_search')[0][1].min === 50000, '하한 30000 → 다시 부르게 → 5억', r.seen);
  r = await go('대구 수성구 아파트 전세 보증금 2억 이하', [], [['budget_search', { region: '대구 수성구', kind: 'apt', deal: 'jeonse', max: 25000 }], ['budget_search', { region: '대구 수성구', kind: 'apt', deal: 'jeonse', max: 20000 }]]);
  t(ran(r, 'budget_search').length === 1 && ran(r, 'budget_search')[0][1].max === 20000, '전세 보증금 상한 2억 5천 → 다시 부르게 → 2억', r.seen);
  /* 예산 상한 가까운 순 */
  r = await go('대구 수성구 빌라 1억 5천 이하 있어?', [], [['nonres_rank', { region: '대구 수성구', kind: 'villa', price_max: 15000, metric: 'lo' }]]);
  t(ran(r, 'nonres_rank')[0] && ran(r, 'nonres_rank')[0][1].metric === 'lo', '순서도 코드가 바꾸지 않음(AI 가 정한 순서 그대로)', r.seen);
  r = await go('대구 수성구 빌라 1억 5천 이하 제일 싼 곳', [], [['nonres_rank', { region: '대구 수성구', kind: 'villa', price_max: 15000, metric: 'lo' }]]);
  t(ran(r, 'nonres_rank')[0] && ran(r, 'nonres_rank')[0][1].metric === 'lo', "'제일 싼'을 물으면 낮은 순 그대로", r.seen);
  /* 장소 근처 */
  r = await go('경북대 근처 가장 비싼 아파트', [], [['region_rank', { region: '대구', metric: 'hi' }]]);
  t(!ran(r, 'region_rank').length && r.out.some(o => o.why === 'near_scope') && !r.tbl, '대학 근처 + 지역 전체 순위 → 막고 표 없음', r.out);
  r = await go('수성구청 근처 아파트 순위', [], [['region_rank', { region: '대구 수성구', dongs: [], metric: 'hi' }]]);
  t(!ran(r, 'region_rank').length, '관공서 근처 + 빈 dongs([]) → 막음', r.out);
  r = await go('범어공원 주변 아파트 시세 순위', [], [['region_rank', { region: '대구 수성구', dongs: '범어동,만촌동', metric: 'hi' }]]);
  t(ran(r, 'region_rank').length === 1 && r.tbl && /근처 동\(범어동·만촌동\)으로 찾은 표 — 실제 거리는 재지 않았어요/.test(r.tbl.cap || ''), '공원 주변 동 목록 근사 → 동 목록·실제 거리 미확인 표시', r.tbl);
  r = await go('대구 수성구에서 가장 비싼 아파트', [], [['region_rank', { region: '대구 수성구', metric: 'hi' }]]);
  t(ran(r, 'region_rank').length === 1, '근처를 묻지 않으면 지역 순위 그대로', r.out);
  console.log(`v2-p0-1226b: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
