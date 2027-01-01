/* 달력 기간('1월부터 12월까지'·'작년')으로 부른 거래 도구가 그 대상·기간·거래 방식 그대로 답하는지(대표 12/31 15:51 — 외부 개발사 통화, ChatGPT 독립 QA 12/31 반례 포함).
   질문 글자를 다시 읽지 않고 AI 가 넘긴 칸만 따름. 합성 자료만 씀 · node tools/asst-range-test.js */
'use strict';
const L = require('../assets/trade-list.js'), V = require('../assets/asst-view.js'), TL = require('../assets/assistant-tools.js'), GW = require('../assets/llm-gateway.js'), zlib = require('zlib');
let ok = 0, bad = 0; const is = (n, c, x) => { if (c) ok++; else { bad++; console.log('실패', n, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
const R = (f, t, d) => { const r = L.rangeOf(f, t, d || '20261231'); return r ? r.from + '~' + r.to : null; };
[[['2026-01', '2026-12'], '20260101~20261231'], [['2025', '2026'], '20250101~20261231'], [['2025', '2025'], '20250101~20251231'], [['2024-02', '2024-02'], '20240201~20240229'], [['2026-03'], '20260301~20261231'], [['2026-05-03', '2026-05-10'], '20260503~20260510'],
  [['2026-05', '2026-03'], null], [['2026-02-30', '2026-03-31'], null], [['2024-02-29', '2024-03-01'], '20240229~20240301'], [['2025-02-29'], null], [['2027-01', '2027-03'], null], [['2026-10', '2027-03'], '20261001~20261231']].forEach(([a, w]) => is('기간 ' + a, R(...a) === w, R(...a)));
const u = (nm, j, tr, ar, dong) => ['11111', dong || '시험동', nm, (ar || 84) + '㎡대', ar || 84, tr.length, [], [], j, null, null, tr], tr = [];
for (let m = 1; m <= 12; m++) if (m !== 3) tr.push([20260000 + m * 100 + 5, 84.5, m, 100000 + m * 1000, 0]);
tr.push([20251220, 84.5, 3, 90000, 0], [20240110, 84.5, 3, 80000, 0]); tr.sort((a, b) => b[0] - a[0]);
const price = { units: [u('가람', '1', tr), u('가람', '1', [[20260610, 59.9, 3, 50000, 0]], 59), u('가람2차', '2', [[20260515, 84.5, 3, 500000, 0]]), u('나래', '3', [[20260701, 84.5, 3, 70000, 0]]), u('한빛', '4', [[20260701, 84.5, 3, 1, 0]]), u('한빛', '5', [[20260702, 84.5, 3, 2, 0]], 84, '다른동')], hist: { to: 202612 } };
const ix = { sgg: { 11111: { name: '시험구', sido: '시험시' } }, sido: [] };
const E = x => Object.assign({ today: '2026-12-31', ix, loadAux: async p => (p === 'price/11111' ? price : null), sggList: [], sidoList: [] }, x);
const run = (tool, args, e) => TL.run({ id: 't', tool, args }, e || E()), A = x => Object.assign({ kind: 'apt', region: '시험구', dong: '시험동', from: '2026-01', to: '2026-12' }, x);
(async () => {
  /* AI 가 칸을 볼 수 있는지 */
  const D = GW.toolDefs(TL), pr = n => D.find(d => d.name === n).parameters.properties;
  is('AI 도구 설명에 기간·이름·거래 방식 칸', ['from', 'to', 'name', 'lease'].every(k => pr('area_trades')[k]) && /2026-01/.test(pr('area_trades').from.description) && ['from', 'to', 'deal'].every(k => pr('recent_trades')[k]));
  let r = await run('area_trades', A({ name: '가람아파트' })), v = r.value.range;
  is('이름이 정확히 맞는 단지만(2차·다른 단지 섞지 않음)', v.scope === '시험구 시험동 가람아파트' && v.n === 12, v);
  is('달마다 12줄, 거래 없는 달은 0건', v.months.length === 12 && v.months[2].n === 0 && v.months[0].n === 1 && v.months[11].med === 112000 && v.complete, v.months);
  is('최근 N개월 값이 함께 전달되지 않음', !r.value.head && !r.value.rows && Object.keys(r.value).join() === 'range', Object.keys(r.value));
  is('표 두 개 · 목록 5줄 펼치고 접음 · 전체 목록 주소에 기간', r.tradeTables.length === 2 && r.tradeTables[0].rows.length === 12 && r.tradeTables[1].fold === 5 && /from=20260101&to=20261231/.test(r.tradeTables[1].href));
  r = await run('area_trades', A({ name: '가람', area_min: 83, area_max: 85 })); is('AI 가 정한 면적 유지(59㎡ 섞지 않음)', r.value.range.n === 11 && !!r.value.range.cond, r.value.range);
  r = await run('recent_trades', { danji: { code: '11111', dong: '시험동', apt: '가람', jibun: '1' }, area: 84, from: '2026-01', to: '2026-12' }); is('단지 도구도 같은 값', r.ok && r.value.range.n === 11, r);
  /* 못 찾음·여럿: 다른 대상으로 바꾸지 않음 */
  r = await run('area_trades', A({ name: '없는아파트' })); is('없는 단지 → 지역 전체로 바꾸지 않고 되물음', !r.ok && r.need[0] === 'name' && !r.tradeTables, r);
  r = await run('area_trades', A({ name: '가람3차' })); is('비슷한 이름은 후보로만', !r.ok && r.value.options.includes('시험동 가람'), r.value);
  r = await run('area_trades', { kind: 'apt', region: '시험구', name: '한빛', from: '2026' }); is('같은 이름이 두 동 → 어느 동인지', !r.ok && r.need[0] === 'dong' && r.value.options.length === 2, r);
  r = await run('area_trades', A({ dong: '없는동' })); is('없는 동 → 구 전체로 바꾸지 않음', !r.ok && !r.tradeTables, r);
  r = await run('area_trades', A({ from: '2026-12', to: '2026-01' })); is('거꾸로 된 기간은 다시', !r.ok && r.why === 'args');
  r = await run('area_trades', { kind: 'apt', region: '시험구', dong: '시험동', name: '가람' }); is('기간을 말하지 않으면 최근 1년(오늘부터 거꾸로)', r.ok && r.value.range.from === '20251231' && r.value.range.n === 12, r.value);
  /* 같은 동·같은 이름, 다른 지번 */
  price.units.push(u('동명', '4', [[20260701, 84, 3, 10000, 0]]), u('동명', '5', [[20260702, 84, 3, 90000, 0]]), u('섞임', '7', [[20260701, 84, 3, 10000, 0]]), u('섞임', '', [[20260702, 84, 3, 90000, 0]]));
  r = await run('area_trades', A({ name: '동명' })); is('같은 이름 다른 지번 → 합치지 않고 물음', !r.ok && r.need[0] === 'jibun' && r.value.options.length === 2, r);
  r = await run('area_trades', A({ name: '동명', jibun: '4' })); is('지번을 고르면 그곳만', r.value.range.n === 1 && r.value.range.med === 10000, r);
  r = await run('area_trades', A({ name: '섞임' })); is('지번이 안 적힌 거래도 묶지 않음', !r.ok && r.need[0] === 'jibun', r); r = await run('area_trades', A({ name: '섞임', jibun: '7' })); is('지번을 고르면 안 적힌 거래는 뺌', r.value.range.n === 1);
  /* 가격·층·직거래·정렬·없는 조건 */
  price.units.push(u('조건', '9', [[20260101, 84, 1, 50000, 0], [20260102, 84, 5, 60000, 1], [20260103, 84, 15, 70000, 0], [20260104, 84, null, 80000, null]]));
  const B = x => run('area_trades', A(Object.assign({ name: '조건' }, x))), n = r => r.ok && r.value.range.n;
  r = await B({ price_min: 60000, price_max: 70000 }); is('가격 범위(끝 포함)', n(r) === 2 && /거래가 6억 원~7억 원/.test(r.value.range.cond), r); is('조건이 풀린 전체 목록으로 보내지 않음', r.tradeTables.every(g => !g.href));
  r = await B({ floor_min: 5 }); is('층 조건 · 층이 안 적힌 거래는 빼고 밝힘', n(r) === 2 && /층·직거래 등 그 칸이 안 적힌 거래 1건/.test(r.value.range.unknown), r);
  r = await B({ direct: 'exclude' }); is('직거래 빼고(모르는 거래 밝힘)', n(r) === 2 && /1건/.test(r.value.range.unknown), r); r = await B({ direct: 'only' }); is('직거래만', n(r) === 1);
  r = await B({ order: 'low' }); is('싼 순', r.value.range.top[0].amt === 50000 && /낮은 값 순/.test(r.tradeTables[1].cap) && r.value.range.n === 4, r); r = await B({ order: 'high' }); is('비싼 순', r.value.range.top[0].amt === 80000);
  r = await B({ other: '남향' }); is('자료에 없는 조건은 적용 못 했다고', /남향/.test(r.value.range.not_applied) && /먼저 밝/.test(r.value.range.not_applied));
  r = await B({ price_min: 70000, price_max: 60000 }); is('거꾸로 된 가격', !r.ok && r.why === 'args');
  r = await B({ price_max: 100 }); is('맞는 거래가 없으면 0건(다른 값으로 대신하지 않음)', n(r) === 0 && r.tradeTables.length === 1, r);
  /* 준공연도·세대수(대표 12/31 17:25) */
  { const D = { 'price/11111': price, 'rent/11111': { units: [['시험동', '조건', '84㎡대', '9', 84, { by: 2018 }], ['시험동', '가람', '84㎡대', '1', 84, { by: 1999 }]] }, s99: { units: [['11111', '시험동', '나래', '84㎡대', 84, 0, [], '', '3', { by: 2020, hh: 300 }]] }, 'fac/s99': { u: { '11111|시험동|3': { pk: [300, 1, 300, 1] }, '11111|시험동|9': { pk: [100, 1, 1, 0.1] }, '11111|시험동|1': { pk: [2000, 0, 1500, 1.3] } } } };
    const e = () => E({ ix: { sgg: ix.sgg, sido: [{ id: 's99', name: '시험시' }] }, loadAux: async p => D[p] || null }), q = x => run('area_trades', A(x), e());
    r = await q({ built_min: 2015 }); is('2015년 이후 준공(조건 4건 + 나래 1건), 모르는 거래 수 밝힘', r.value.range.n === 5 && /2015년 이후 준공/.test(r.value.range.cond) && /준공연도가 확인되지 않은 거래 \d+건/.test(r.value.range.unknown) && /뺐어요/.test(r.tradeTables[0].note), r);
    r = await q({ built_max: 2000 }); is('오래된 곳', r.value.range.n === 12, r.value); r = await q({ hh_min: 1000 }); is('1,000세대 이상', r.value.range.n === 12 && /1,000세대 이상/.test(r.value.range.cond), r.value);
    r = await q({ hh_min: 200, hh_max: 500, built_min: 2015 }); is('세대수·준공 함께', r.value.range.n === 1, r.value);
    r = await run('area_trades', { kind: 'land', region: '시험구', built_min: 2015, from: '2026' }, E({ loadAux: async p => null })); is('토지는 준공 조건을 걸 수 없음(0건이라고 하지 않음)', !r.ok, r); }
  /* 원자료에 있는 나머지 칸: 용도·용도지역·대지·3.3㎡당·지분·신규갱신(대표 12/31 17:28) */
  { const LX = L.loadTx, tx = (k, rows) => { L.loadTx = async () => { const o = rows.slice(); o.tx = { idx: {}, years: ['2026'], fail: [], first: '20060101', last: '20261229' }; return o; }; }, go = (kind, x) => run('area_trades', Object.assign({ kind, region: '시험구', from: '2026-01', to: '2026-12' }, x)), N = r => r.ok ? r.value.range.n : r.why;
    tx('bldg', [['20260301', '업무', '일반상업', 300, 100, 100000, 1990, 0], ['20260302', '제2종근린생활', '제2종일반주거', 200, 50, 30000, 2010, 0], ['20260303', '제1종근린생활', '제3종일반주거', 200, null, 30000, '', 1]].map(t => ({ date: t[0], dong: '시험동', name: '', jibun: '1**', sub: t[1], zone: t[2], area: t[3], land: t[4], amt: t[5], by: t[6], share: t[7], direct: 0 })));
    is('용도: 업무만', N(await go('building', { use: '업무시설' })) === 1); is('용도: 근린생활은 1·2종 모두', N(await go('building', { use: '근린생활' })) === 2); is('용도: 제2종근린생활만', N(await go('building', { use: '제2종근린생활시설' })) === 1);
    is('용도지역', N(await go('building', { zone: '일반상업지역' })) === 1 && N(await go('building', { zone: '일반주거' })) === 2);
    r = await go('building', { land_min: 80 }); is('대지면적 · 안 적힌 거래 밝힘', N(r) === 1 && /1건/.test(r.value.range.unknown), r); r = await go('building', { ppy_max: 2500 }); is('통건물 3.3㎡당은 대지 기준', N(r) === 1 && /대지 3.3㎡당/.test(r.value.range.cond), r);
    is('지분거래 빼고', N(await go('building', { share: 'exclude' })) === 2);
    tx('bldg', [0, null, 1].map((x, i) => ({ date: '2026030' + (i + 1), dong: '시험동', name: '', sub: '업무', area: 10, amt: 10, share: x }))); r = await go('building', { share: 'exclude' }); is('지분 여부가 안 적힌 거래는 모름으로', N(r) === 1 && /1건/.test(r.value.range.unknown), r);
    r = await go('building', { use: '숙박' }); is('그 지역에 없는 용도는 0건', N(r) === 0, r);
    tx('land', [{ date: '20260301', dong: '시험동', name: '', sub: '대', zone: '계획관리', area: 330.5785, amt: 10000, share: 1 }, { date: '20260302', dong: '시험동', name: '', sub: '임야', zone: '보전관리', area: 100, amt: 10, share: 0 }]);
    is('토지: 용도지역+지목', N(await go('land', { zone: '계획관리', jimok: '대' })) === 1 && N(await go('land', { ppy_min: 90, ppy_max: 110 })) === 1); L.loadTx = LX;
    tx('hrent', [['다가구', 2015, '신규'], ['단독', '', '갱신']].map((t, i) => ({ date: '2026030' + (i + 1), dong: '시험동', name: '', sub: t[0], area: 30, dep: 1000, mon: 50, by: t[1], renew: t[2] })));
    r = await run('area_trades', { kind: 'house', deal: 'rent', region: '시험구', dong: '시험동', from: '2026-01', built_min: 2010 }); is('단독·다가구 전월세 준공연도(모르는 거래 밝힘)', N(r) === 1 && /1건/.test(r.value.range.unknown), r);
    r = await run('area_trades', { kind: 'house', deal: 'rent', region: '시험구', dong: '시험동', from: '2026-01', use: '다가구', renew: 'new' }); is('다가구 신규 계약만', N(r) === 1, r); L.loadTx = LX;
    /* 전세·월세 × 신규·갱신: 표의 건수와 '알 수 없는 거래' 수가 같은 쪽만 셈 (ChatGPT QA 12/31) */
    { const RW = []; [[0, '신규', 2], [0, '갱신', 3], [0, '', 1], [50, '신규', 4], [50, '갱신', 5], [null, '신규', 1]].forEach(([mon, renew, n], j) => { for (let i = 0; i < n; i++) ['', 2015].forEach(by => RW.push({ date: '202603' + (10 + j), dong: '시험동', name: '', sub: '단독', area: 30, dep: 1000, mon, by, renew })); }); tx('hrent', RW);
      for (const [q, n, by, etc] of [[{ lease: 'jeonse' }, 6, 6, 2], [{ lease: 'wolse' }, 9, 9, 2], [{ lease: 'jeonse', renew: 'new' }, 2, 2, 4], [{ lease: 'wolse', renew: 'renew' }, 5, 5, 0], [{}, 16, 16, 0]]) { const o = await run('area_trades', Object.assign({ kind: 'house', deal: 'rent', region: '시험구', dong: '시험동', from: '2026-01', built_min: 2010 }, q)), u = o.value.range.unknown || '', g = re => +((re.exec(u) || [0, 0])[1]); is('전월세 조합: 건수·준공연도 모름·칸 없음 ' + JSON.stringify(q), N(o) === n && g(/확인되지 않은 거래 (\d+)건/) === by && g(/안 적힌 거래 (\d+)건/) === etc, [N(o), u]); } L.loadTx = LX; }
    r = await run('area_trades', A({ zone: '일반상업' })); is('그 종류에 없는 칸은 걸 수 없다고(조건을 버리지 않음)', !r.ok && /칸이 없어요/.test(r.value.msg), r);
    const cg = GW.toolDefs(TL).find(d => d.name === 'area_trades'); is('도구 설명이 서버 한도 안', JSON.stringify(cg.parameters).length < 3000 && cg.description.length <= 600, JSON.stringify(cg.parameters).length); }
  r = await run('area_trades', A({ name: '조건', ppy_max: 3000 })); is('공급면적이 덜 모인 아파트: 버리지 않고 전용 기준으로 + 기준 밝힘', r.value.range.n === 3 && /전용면적 3.3㎡당/.test(r.value.range.cond) && /전용면적으로 계산/.test(r.value.range.ppy_basis) && /전용면적 기준/.test(r.tradeTables[0].note), r);
  /* 같은 지번 다른 단지(ChatGPT QA 12/31) · 못 거는 조건은 버리지 않음 */
  { const pu = { units: [u('가람', '1', [[20260101, 84, 3, 1000, 0]]), u('나래', '1', [[20260102, 84, 3, 2000, 0]]), u('다온', '2', [[20260103, 84, 3, 3000, 0]])], hist: { to: 202612 } }, S = h => ({ units: h ? [['11111', '시험동', '가람', '', 84, 0, [], '', '1', { by: 2020, hh: 1400 }], ['11111', '시험동', '나래', '', 84, 0, [], '', '1', { by: 1999, hh: 50 }]] : [['11111', '시험동', '가람', '', 84, 0, [], '', '1', {}]] });
    const e = h => { const D = { 'price/11111': pu, s99: S(h), 'fac/s99': { u: Object.assign({ '11111|시험동|2': { pk: [1, 1, 700, 1] } }, h ? { '11111|시험동|1|가람': { pk: [1, 1, 1400, 1] }, '11111|시험동|1|나래': { pk: [1, 1, 50, 1] } } : { '11111|시험동|1': { pk: [1, 1, 1450, 1] } }) } }; D['rent/11111'] = { units: [['시험동', '가람', '', '1', 84, {}]] }; return E({ ix: { sgg: ix.sgg, sido: [{ id: 's99', name: '시험시' }] }, loadAux: async p => D[p] || null }); }, N = async (x, h) => { const o = await run('area_trades', A(x), e(h)); return o.ok ? o.value.range.n : o.why; };
    is('같은 지번 두 단지: 이름으로 구분', await N({ name: '가람', hh_min: 1000 }, 1) === 1 && await N({ name: '가람', hh_max: 100 }, 1) === 0 && await N({ name: '가람', built_min: 2015, hh_min: 1000 }, 1) === 1 && await N({ name: '나래', hh_max: 100 }, 1) === 1);
    { const D = { 'price/11111': { units: [u('가람', '1', [[20260101, 84, 3, 1000, 0]])], hist: { to: 202612 } }, s99: { units: [['11111', '시험동', '가람', '', 84, 0, [], '', '1', { hh: 0 }], ['11111', '시험동', '나래', '', 84, 0, [], '', '1', { hh: 0 }]] }, 'fac/s99': { u: { '11111|시험동|1': { pk: [1, 1, 1450, 1] } } } }, o = await run('area_trades', A({ name: '가람', hh_min: 1000 }), E({ ix: { sgg: ix.sgg, sido: [{ id: 's99', name: '시험시' }] }, loadAux: async p => D[p] || null }));
      is('거래 없는 옆 단지가 목록에 있으면 세대수를 붙이지 않음', o.value.range.n === 0 && /1건/.test(o.value.range.unknown), o); }
    for (const [n1, bad] of [['점수', 's99'], ['전월세', 'rent/11111']]) for (const how of ['오류', '빈 응답', '모양 틀림', '객체', '객체 줄', '빈 배열', '빈 줄', '섞인 줄', '문자']) for (const where of ['s99', 'rent/11111']) {   // 단지 목록을 못 받으면 '다른 단지 없음'으로 보지 않음(ChatGPT QA)
      const D = { 'price/11111': { units: [u('가람', '1', [[20260101, 84, 3, 1000, 0]])], hist: { to: 202612 } }, s99: { units: [['11111', '시험동', '가람', '', 84, 0, [], '', '1', {}]] }, 'rent/11111': { units: [['시험동', '가람', '', '1', 84, { by: 2000 }]] }, 'fac/s99': { u: { '11111|시험동|1': { pk: [1, 1, 1450, 1] } } } };
      if (where === 's99') D.s99.units.push(['11111', '시험동', '나래', '', 84, 0, [], '', '1', {}]); else D['rent/11111'].units.push(['시험동', '나래', '', '1', 84, {}]);
      const go2 = f => run('area_trades', A({ name: '가람', hh_min: 1000 }), E({ ix: { sgg: ix.sgg, sido: [{ id: 's99', name: '시험시' }] }, loadAux: async p => { if (f && p === bad) { if (how === '오류') throw new Error('x'); const U = D[p].units; return { '빈 응답': null, '모양 틀림': { x: 1 }, 객체: { units: {} }, '객체 줄': { units: Object.assign({}, U) }, '빈 배열': { units: [] }, '빈 줄': { units: [null] }, '섞인 줄': { units: [U[0], null, 5] }, 문자: { units: 'x' } }[how]; } return D[p] || null; } }));
      const o = await go2(1); if (!(o.ok && o.value.range.n === 0 && /1건/.test(o.value.range.unknown) && /받지 못해/.test(o.value.range.partial))) is(`${n1} 목록 ${how}(옆 단지는 ${where})`, false, o); else ok++; }
    { const base = () => ({ 'price/11111': { units: [u('가람', '1', [[20260101, 84, 3, 1000, 0]])], hist: { to: 202612 } }, s99: { units: [['11111', '시험동', '가람', '', 84, 0, [], '', '1', {}]] }, 'rent/11111': { units: [['시험동', '가람', '', '1', 84, { by: 2000 }]] }, 'fac/s99': { u: { '11111|시험동|1': { pk: [1, 1, 1450, 1] } } } });
      const go3 = async (f, x) => { const D = base(); f(D); const o = await run('area_trades', A(Object.assign({ name: '가람' }, x || { hh_min: 1000 })), E({ ix: { sgg: ix.sgg, sido: [{ id: 's99', name: '시험시' }] }, loadAux: async p => D[p] || null })); return !o.ok ? 'fail' : o.value.range.n + (o.value.range.unknown ? 'u' : '') + (o.value.range.partial ? 'p' : ''); }, nr = c => [c, '시험동', '나래', '', 84, 0, [], '', '1', {}];
      is('구코드가 수여도 같은 단지 목록', await go3(D => D.s99.units.push(nr(11111))) === '0u' && await go3(D => { D.s99.units[0][0] = 11111; D.s99.units.push(nr(11111)); }) === '0u' && await go3(D => { D.s99.units[0][0] = 11111; }) === '1');
      const BADV = [[1450], true, {}, 'Infinity', NaN, Infinity, 1450.5, -3, '1,450', ' 1450', 999999];
      for (const v of BADV) { is('시설 세대수 틀린 값 ' + String(v), await go3(D => { D['fac/s99'].u['11111|시험동|1'].pk[2] = v; }) === '0up'); is('점수 세대수 틀린 값 ' + String(v), await go3(D => { D.s99.units[0][9] = { hh: v }; }) === '0up'); is('준공 틀린 값 ' + String(v), await go3(D => { D['rent/11111'].units[0][5] = { by: v }; }, { built_min: 1950 }) === '0up'); }
      is('같은 지번 여러 단지: 시설 파일의 이름으로 맞춤', await go3(D => { D['fac/s99'].u = { '11111|시험동|1|가람아파트': { pk: [1, 1, 1450, 1] }, '11111|시험동|1|나래': { pk: [1, 1, 50, 1] } }; D.s99.units.push(nr('11111')); }) === '1' && await go3(D => { D['fac/s99'].u = { '11111|시험동|1|가람아파트': { pk: [1, 1, 50, 1] }, '11111|시험동|1|나래': { pk: [1, 1, 1450, 1] } }; }) === '0');
      const hc = (sv, nv, lv) => D => { D.s99.units[0][9] = sv ? { hh: sv } : {}; D['fac/s99'].u = Object.assign({}, nv ? { '11111|시험동|1|가람': { pk: [1, 1, nv, 1] }, '11111|시험동|1|나래': { pk: [1, 1, 1060, 1] } } : {}, lv ? { '11111|시험동|1': { pk: [1, 1, lv, 1] } } : {}); };
      is('세대수 자료가 서로 다르면: 조건이 갈릴 때만 모름', await go3(hc(1060, 900)) === '0u' && await go3(hc(1060, 900), { hh_min: 800 }) === '1' && await go3(hc(1060, 900), { hh_min: 1100 }) === '0' && await go3(hc(1060, 900), { hh_max: 950 }) === '0u');
      is('지번 값과 점수 값이 다를 때도 같음', await go3(hc(1000, 0, 1200), { hh_min: 1100 }) === '0u' && await go3(hc(1000, 0, 1200), { hh_min: 900 }) === '1' && await go3(hc(1200, 0, 1200), { hh_min: 1100 }) === '1');
      is('K-apt 단지가 여럿인 지번인데 이 단지 값이 없으면 점수 값도 믿지 않음', await go3(D => { D.s99.units[0][9] = { hh: 1060 }; D['fac/s99'].u = { '11111|시험동|1|나래': { pk: [1, 1, 1060, 1] } }; }) === '0u');
      is('숫자 글자는 받음', await go3(D => { D['fac/s99'].u['11111|시험동|1'].pk[2] = '1450'; }) === '1'); is('0·빈 값은 모름(틀린 파일 아님)', await go3(D => { D['fac/s99'].u['11111|시험동|1'].pk[2] = 0; }) === '0u'); is('틀린 줄이 섞인 파일은 받은 값도 확정에 쓰지 않음', await go3(D => { D.s99.units[0][9] = { hh: 1200 }; D.s99.units.push(null); }) === '0up'); }
    is('지번만 아는 세대수는 한 지번 한 단지일 때만', await N({ hh_min: 1 }, 0) === 1); }
  /* 실제 화면의 자료 창구 그대로(loadAux 허용 목록 · 점수 파일은 loadSido) + 어느 파일이 빠져도 다른 답으로 확정하지 않음(ChatGPT QA 12/31: 시설 파일만 못 받으면 옆 단지 세대수로 되돌아감) */
  { const RE = require('../assets/asst-data-tools.js').AUX_RE, D = { 'price/11111': { units: [u('가람', '1', [[20260101, 84, 3, 1000, 0]]), u('나래', '1', [[20260102, 84, 3, 1000, 0]]), u('다솜', '2', [[20260103, 84, 3, 1000, 0]])], hist: { to: 202612 } },
      s99: { units: [['11111', '시험동', '가람', '', 84, 0, [], '', '1', { hh: 1060, by: 1999 }], ['11111', '시험동', '나래', '', 84, 0, [], '', '1', { hh: 1060, by: 1999 }], ['11111', '시험동', '다솜', '', 84, 0, [], '', '2', { hh: 500, by: 2010 }]] },
      'rent/11111': { units: [['시험동', '가람', '', '1', 84, { by: 1998 }], ['시험동', '나래', '', '1', 84, { by: 1999 }], ['시험동', '다솜', '', '2', 84, { by: 2010 }]] }, 'fac/s99': { u: { '11111|시험동|1|가람': { pk: [1, 1, 900, 1] }, '11111|시험동|1|나래': { pk: [1, 1, 1060, 1] }, '11111|시험동|2': { pk: [1, 1, 500, 1] } } } };
    is('점수 파일은 화면 허용 목록에 없음(loadSido 로 받아야 함)', !!RE && !RE.test('s99') && RE.test('fac/s99'));
    const scr = bad => E({ ix: { sgg: ix.sgg, sido: [{ id: 's99', name: '시험시' }] }, loadAux: async p => (RE.test(p) && bad.indexOf(p) < 0 ? D[p] || null : null), loadSido: async s => (bad.indexOf(s) < 0 ? D[s].units : []) });
    const st = async (n, c, bad) => { const o = await run('area_trades', A(Object.assign({ name: n }, c)), scr(bad)); return !o.ok ? 'fail' : o.value.range.n ? '맞음' : o.value.range.unknown ? '모름' + (bad.length && !o.value.range.partial ? '(안내 없음)' : '') : '아님'; };
    is('화면 창구로 세대수·준공이 붙음', await st('다솜', { hh_min: 400 }, []) === '맞음' && await st('다솜', { hh_min: 600 }, []) === '아님' && await st('가람', { hh_min: 1000 }, []) === '모름' && await st('가람', { built_min: 1999 }, []) === '모름' && await st('나래', { built_min: 1999 }, []) === '맞음');
    const F = ['s99', 'rent/11111', 'fac/s99'], sub = []; for (let i = 1; i < 8; i++) sub.push(F.filter((x, j) => i >> j & 1));
    for (const n of ['가람', '나래', '다솜']) for (const c of [{ hh_min: 1000 }, { hh_max: 1000 }, { hh_min: 800 }, { hh_min: 501 }, { hh_max: 499 }, { built_min: 1999 }, { built_max: 1998 }, { built_min: 2005 }, { hh_min: 400, built_min: 2000 }]) { const w = await st(n, c, []);
      for (const b of sub) { const g = await st(n, c, b); is(`못 받은 파일 ${b.join('+')}: ${n} ${JSON.stringify(c)} ${w}→${g}`, g === w || g === '모름' || (w === '모름' && /^모름/.test(g))); } }
    for (const [n, c, w] of [['가람', { hh_min: 1000 }, '모름'], ['다솜', { hh_min: 400 }, '모름']]) is('시설 파일만 못 받음: ' + n, await st(n, c, ['fac/s99']) === w); is('다시 받으면 그대로', await st('다솜', { hh_min: 400 }, []) === '맞음');
    /* HTTP 200 인데 비었거나 그 지번만 빠진 시설 파일(ChatGPT QA 12/31): 점수 값만으로 확정하지 않음 */
    { const F0 = D['fac/s99'].u, part = async (u, n, c) => { D['fac/s99'].u = u; try { return await st(n, c, []); } finally { D['fac/s99'].u = F0; } }, no1 = Object.fromEntries(Object.entries(F0).filter(([k]) => !/\|1\|/.test(k)));
      is('빈 시설 파일: 확정하지 않고 못 받음으로', /^모름/.test(await part({}, '가람', { hh_min: 1000 })) && /^모름/.test(await part({}, '다솜', { hh_min: 400 })));
      is('그 지번 열쇠만 빠진 시설 파일: 옆 단지 값으로 확정하지 않음', /^모름/.test(await part(no1, '가람', { hh_min: 1000 })) && await part(no1, '다솜', { hh_min: 400 }) === '맞음'); is('되돌아오면 정상', await st('나래', { hh_min: 1000 }, []) === '맞음');
      { D['fac/s99'].u = no1; const o = await run('area_trades', A({ name: '가람', hh_min: 1000 }), scr([])), x = await run('area_trades', A({ name: '가람', hh_min: 2000 }), scr([])); D['fac/s99'].u = F0; is('확정하지 못해 뺀 단지를 이름·건수·참고 세대수로 알려 줌(건수에는 넣지 않음)', o.value.range.n === 0 && /1곳\(거래 1건\): 시험동 1 가람 1건\(참고 1,060세대\)/.test(o.value.range.hh_maybe) && !x.value.range.hh_maybe, o.value.range); }
      /* 다른 조건에 이미 안 맞는 거래는 '모름'·참고 단지에 넣지 않음(ChatGPT QA 12/31: 10억 이하인데 모두 10억 넘는 단지를 후보로 안내) */
      { D['fac/s99'].u = no1; const q = async c => { const o = await run('area_trades', A(Object.assign({ name: '가람', hh_min: 1000 }, c)), scr([])); return [o.value.range.n, !!o.value.range.unknown, !!o.value.range.hh_maybe].join(); };
        const G = [await q({}), await q({ price_max: 999 }), await q({ price_max: 1000 }), await q({ floor_min: 200 }), await q({ direct: 'only' }), await q({ built_min: 2020 }), await q({ built_min: 1990, price_max: 1 })]; D['fac/s99'].u = F0;
        is('후보·모름은 나머지 조건에 모두 맞는 거래만', G.join('|') === '0,true,true|0,false,false|0,true,true|0,false,false|0,false,false|0,false,false|0,false,false', G); }
      /* 개수가 색인과 다르면 다 받은 것이 아님(청담2차이-편한세상: 한 면적군 줄만 빠진 응답) + 기억을 버리고 다시 받음 */
      { const R0 = D['rent/11111'], u4 = [['시험동', '다솜', '84', '2', 84, { by: 2006 }], ['시험동', '다솜', '135', '2', 135, { by: 2005 }]], full = { units: R0.units.filter(x => x[1] !== '다솜').concat(u4) }, S0 = D.s99, mem = {}, gone = []; let nIdx = full.units.length, now = full, sN = S0.units.length;
        S0.units[2][9].by = 2006; const e2 = () => Object.assign(scr([]), { ix: { sgg: ix.sgg, sido: [{ id: 's99', name: '시험시', units: sN }] }, loadAux: async p => (p === 'rent/11111' ? (mem[p] = mem[p] || now) : D[p] || null), loadNR: async f => (f === 'rent' ? { sgg: { 11111: { k: { a: nIdx } } } } : null), forget: p => { gone.push(p); delete mem[p]; } });
        const t = async c => { const o = await run('area_trades', A(Object.assign({ name: '다솜' }, c)), e2()); return o.value.range.n + (o.value.range.unknown ? 'u' : '') + (o.value.range.partial ? 'p' : ''); }, r = [];
        r.push(await t({ built_min: 2006 })); delete mem['rent/11111']; now = { units: full.units.filter(x => x[4] !== 135) }; r.push(await t({ built_min: 2006 })); now = full; r.push(await t({ built_min: 2006 }), await t({ built_min: 2000 })); delete mem['rent/11111'];
        now = { units: full.units.filter(x => x[4] === 135 || x[1] !== '다솜') }; r.push(await t({ built_max: 2005 })); now = full; r.push(await t({ built_max: 2005 })); sN = 99; r.push(await t({ built_max: 2020, hh_max: 1 })); S0.units[2][9].by = 2010;
        is('준공 갈리는 단지: 정상 모름 · 한 줄 빠지면 못 받음 · 되돌아오면 같은 화면에서 회복', r.slice(0, 6).join() === '0u,0up,0u,1,0up,0u' && gone.includes('rent/11111'), [r, gone]); }
      /* 화면 창구 함수 그대로: 빈 응답은 기억하지 않음 */
      const H = require('fs').readFileSync(require('path').join(__dirname, '../assistant/index.html'), 'utf8'), pick = n => { const i = H.indexOf('      ' + n + ': function'); return H.slice(i, H.indexOf('\n', i)).replace(/\/\*[^\n]*\*\/\s*$/, ''); }; let body = null, hit = 0;
      const W = new Function('J', 'RAW', 'window', 'var UNITS = {}; return {' + pick('loadSido') + '\n' + pick('loadAux') + '\n};')(async () => { hit++; return body; }, '', { JDJ_ADATA: { AUX_RE: RE } });
      for (const [f, p, bad, good] of [['loadAux', 'fac/s99', { v: 1, u: {} }, { v: 1, u: F0 }], ['loadSido', 's99', { units: [] }, D.s99], ['loadAux', 'rent/11111', { units: [] }, D['rent/11111']], ['loadAux', 'fac/s98', {}, { u: F0 }], ['loadAux', 'fac/s97', null, { u: F0 }]]) { hit = 0; body = bad; await W[f](p); body = good; const x = await W[f](p); await W[f](p); is(`${f} ${p}: 빈 응답 뒤 다시 받고, 받은 것은 기억`, hit === 2 && JSON.stringify(x).length > 20, [hit, x]); } }
    /* 오피스텔이 원래 없는 군: 색인으로 구분 */
    const O = { units: [{ d: '시험동', j: '7', n: '해오름', by: 2015 }] }, off = (idx) => E({ ix, loadAux: async p => (p === 'offi/11111' ? O : null), loadNR: async (f, c) => (c !== 'index' ? null : f === 'rent' ? idx : f === 'offi' ? { sgg: { 11111: { n: 1 } } } : null) }), T1 = L.rowsOf; L.rowsOf = () => [{ date: '20260101', dong: '시험동', name: '해오름', jibun: '7', area: 30, floor: 2, amt: 1000 }];
    try { const q = async idx => { const o = await run('area_trades', A({ kind: 'offi', name: '해오름', built_min: 2010 }), off(idx)); return !o.ok ? 'fail' : o.value.range.n + (o.value.range.unknown ? 'u' : ''); }; const a = await q({ sgg: { 11111: { k: { a: 3 } } } }), b = await q({ sgg: { 11111: { k: { a: 3, o: 2 } } } }), c = await q(null); is('원래 없는 파일은 못 받음이 아님', a === '1' && b === '0u' && c === '0u', [a, b, c]); } finally { L.rowsOf = T1; } }
  for (const x of [{ rent_max: 100 }, { lease: 'jeonse' }, { renew: 'new' }]) { r = await run('area_trades', A(x)); is('매매에 전월세 조건 ' + Object.keys(x)[0], !r.ok && /칸이 없어요/.test(r.value.msg), r); }
  /* 일부만 있는 달 */
  { const O = L.rangeTables('apt', [{ date: '20260620', dong: '시험동', name: '가람', area: 84, amt: 1000 }], { from: '20260601', to: '20260630', loadedFrom: '20260615', last: '20261231' }); is('일부만 있는 달은 전체라고 하지 않음', O.value.complete === false && O.value.months[0].state === '일부만 있음' && /전체 건수라고 하지 말고/.test(O.value.use), O.value); }
  /* 전월세: 전세·월세, 신규·갱신 따로 */
  const rr = [[20260420, 84, 4, 70000, 0, 0], [20260421, 84, 4, 20000, 150, 0], [20260205, 84, 3, 60000, 0, 1], [20260210, 84, 4, 55000, 0, 2], [20260212, 84, 4, 10000, 80, 1], [20260305, 84, 4, 10000, 70, 2]], rentRows = rr.map(t => ({ date: String(t[0]), dong: '시험동', name: '가람', jibun: '1', area: t[1], floor: t[2], dep: t[3], mon: t[4], renew: t[5] === 1 ? '신규' : t[5] === 2 ? '갱신' : '' })).sort((a, b) => b.date.localeCompare(a.date));
  const T0 = L.rowsOf, one = async a => { L.rowsOf = () => rentRows; try { return await run('area_trades', A(Object.assign({ deal: 'rent', name: '가람' }, a)), E({ loadAux: async p => (/^tx\//.test(p) ? null : {}) })); } finally { L.rowsOf = T0; } };
  r = await one({}); v = r.value && r.value.range; const feb = v && v.months[1];
  is('전월세 전체: 신규·갱신 따로', v && v.n === 6 && feb.jeonse_new.n === 1 && feb.jeonse_new.med === 60000 && feb.jeonse_renew.med === 55000 && feb.wolse_new.mon === 80 && v.months[2].wolse_renew.mon === 70 && v.sum.jeonse_new.n === 1 && v.sum.jeonse_new.med === 60000 && v.sum.wolse_new.mon === 80 && v.sum.jeonse_unmarked.med === 70000 && v.sum.wolse_unmarked.n === 1, r);
  is('표 칸도 신규·갱신·구분 없음으로', r.tradeTables[0].head.join() === '계약한 달,전세 신규,전세 갱신,전세 구분 없음,월세 신규,월세 갱신,월세 구분 없음' && /6억/.test(r.tradeTables[0].rows[1][1]) && /5억 5,000/.test(r.tradeTables[0].rows[1][2]), r.tradeTables[0]);
  r = await one({ lease: 'jeonse' }); is('전세만', r.value.range.n === 3 && r.tradeTables[0].head.length === 4 && r.tradeTables[1].rows.length === 3 && /중 전세/.test(r.tradeTables[0].cap), r);
  r = await one({ lease: 'wolse', rent_max: 100, price_max: 10000 }); is('보증금·월세 함께', r.value.range.n === 2 && /보증금 1억 원 이하 · 월세 100만 원 이하/.test(r.value.range.cond), r);
  r = await one({ lease: 'wolse' }); is('월세만', r.value.range.n === 3 && /중 월세/.test(r.tradeTables[0].cap), r);
  for (const [n0, x] of [['직거래', { direct: 'only' }], ['3.3㎡당', { ppy_max: 100 }]]) { r = await one(x); is('전월세 ' + n0 + ' 조건은 걸 수 없다고', !r.ok && /칸이 없어요/.test(r.value.msg), r); }
  /* 연도별 파일: 받지 못한 해는 0건이 아님 · 지목 유지 */
  const land = y => zlib.gzipSync(JSON.stringify([])), LX = L.loadTx;
  L.loadTx = async (k, g, o) => { const out = [{ date: '20260301', dong: '시험동', name: '', sub: '대', amt: 5, area: 10 }, { date: '20260201', dong: '시험동', name: '', sub: '임야', amt: 3, area: 10 }, { date: '20240301', dong: '시험동', name: '', sub: '대', amt: 4, area: 10 }]; out.tx = { idx: {}, years: ['2026', '2024'], fail: ['2025'], first: '20200101', last: '20261229' }; return out; };
  r = await run('area_trades', { kind: 'land', region: '시험구', dong: '시험동', jimok: '대', from: '2024', to: '2026' }); L.loadTx = LX; v = r.value && r.value.range;
  is('지목 유지', v && v.n === 2, r); is('받지 못한 해: 0건이 아니라 못 받음 + 전체라고 하지 않음', v && v.months.filter(m => /^2025/.test(m.ym)).every(m => m.n === null && m.state === '자료 못 받음') && v.complete === false && /2025년 자료는 지금 받지 못/.test(r.tradeTables[0].note) && /빠진 해/.test(v.use), v && v.months.slice(10, 14));
  L.loadTx = async (k, g, o) => { L.loadTx.k = k; const out = [{ date: '20260301', dong: '시험동', name: '', amt: 5, area: 10 }]; out.tx = { idx: {}, years: ['2026'], fail: [], first: '20200101', last: '20261229' }; return out; }; const lt = L.loadTx;
  r = await run('area_trades', { kind: 'factory', region: '시험구', from: '2026' }); L.loadTx = LX; is('공장도 달력 기간 12달', lt.k === 'indu' && r.ok && r.value.range.months.length === 12, r);
  r = await run('area_trades', A(), E({ loadAux: async () => { throw new Error('x'); } })); is('자료 오류는 0건이 아니라 못 받음', !r.ok && /받지 못/.test(r.value.msg), r);
  r = await run('area_trades', { kind: 'apt', region: '시험구', dong: '시험동', months: 12 }); is('최근 N개월은 예전 그대로', r.ok && r.value.head && !r.value.range && !r.range1);
  /* 두 대상·두 거래 방식: 모두 붙임, 확인용(show n)은 뺌 */
  const a1 = await run('area_trades', A({ name: '가람' })), a2 = await run('area_trades', A({ name: '나래' })), S = (r, x) => ({ tool: 'area_trades', args: x || {}, r });
  is('두 단지 비교 → 표 4개', V.rangeTablesOf([S(a1), S(a2)]).length === 4); is('같은 부름 두 번은 한 번만', V.rangeTablesOf([S(a1), S(a1)]).length === 2);
  is('확인용은 뺌', V.rangeTablesOf([S(a1), S(a2, { show: 'n' })]).length === 2); is('기간 표가 없으면 예전 길', V.rangeTablesOf([S({ ok: true, tradeTables: [{ cap: 'x' }] })]) === null);
  const src = ['assistant-hybrid.js', 'assistant-v2.js', 'assistant-tools.js', 'asst-view.js'].map(f => require('fs').readFileSync(__dirname + '/../assets/' + f, 'utf8')).join('');
  is('질문 글자로 기간·대상을 덮어쓰는 길 없음', !/qText|rangeFill|rangeSaid/.test(src));
  console.log(`달력 기간 시험 ${ok}/${ok + bad}`); process.exit(bad ? 1 : 0);
})();
