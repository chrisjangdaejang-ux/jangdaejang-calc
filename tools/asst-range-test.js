/* 달력 기간('1월부터 12월까지'·'작년')으로 부른 거래 도구가 그 대상·기간·거래 방식 그대로 답하는지(대표 12/31 15:51 — 외부 개발사 통화, ChatGPT 독립 QA 12/31 반례 포함).
   질문 글자를 다시 읽지 않고 AI 가 넘긴 칸만 따름. 합성 자료만 씀 · node tools/asst-range-test.js */
'use strict';
const L = require('../assets/trade-list.js'), V = require('../assets/asst-view.js'), TL = require('../assets/assistant-tools.js'), GW = require('../assets/llm-gateway.js'), zlib = require('zlib');
let ok = 0, bad = 0; const is = (n, c, x) => { if (c) ok++; else { bad++; console.log('실패', n, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
const R = (f, t, d) => { const r = L.rangeOf(f, t, d || '20261231'); return r ? r.from + '~' + r.to : null; };
[[['2026-01', '2026-12'], '20260101~20261231'], [['2025', '2026'], '20250101~20261231'], [['2025', '2025'], '20250101~20251231'], [['2024-02', '2024-02'], '20240201~20240229'], [['2026-03'], '20260301~20261231'], [['2026-05-03', '2026-05-10'], '20260503~20260510'],
  [['2026-05', '2026-03'], null], [['2027-01', '2027-03'], null], [['2026-10', '2027-03'], '20261001~20261231']].forEach(([a, w]) => is('기간 ' + a, R(...a) === w, R(...a)));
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
  r = await run('area_trades', { kind: 'apt', region: '시험구', dong: '시험동', name: '가람' }); is('이름만 있고 기간이 없으면 단지 도구로 안내', !r.ok && /recent_trades/.test(r.value.msg));
  /* 전월세: 전세·월세, 신규·갱신 따로 */
  const rr = [[20260205, 84, 3, 60000, 0, 1], [20260210, 84, 4, 55000, 0, 2], [20260212, 84, 4, 10000, 80, 1], [20260305, 84, 4, 10000, 70, 2]], rentRows = rr.map(t => ({ date: String(t[0]), dong: '시험동', name: '가람', jibun: '1', area: t[1], floor: t[2], dep: t[3], mon: t[4], renew: t[5] === 1 ? '신규' : '갱신' })).sort((a, b) => b.date.localeCompare(a.date));
  const T0 = L.rowsOf, one = async a => { L.rowsOf = () => rentRows; try { return await run('area_trades', A(Object.assign({ deal: 'rent', name: '가람' }, a)), E({ loadAux: async p => (/^tx\//.test(p) ? null : {}) })); } finally { L.rowsOf = T0; } };
  r = await one({}); v = r.value && r.value.range; const feb = v && v.months[1];
  is('전월세 전체: 신규·갱신 따로', v && v.n === 4 && feb.jeonse_new.n === 1 && feb.jeonse_new.med === 60000 && feb.jeonse_renew.med === 55000 && feb.wolse_new.mon === 80 && v.months[2].wolse_renew.mon === 70 && v.sum.jeonse_new.n === 1 && v.sum.wolse_renew.n === 1, r);
  is('표 칸도 네 개로 나눔', r.tradeTables[0].head.join() === '계약한 달,전세 신규,전세 갱신,월세 신규,월세 갱신' && /6억/.test(r.tradeTables[0].rows[1][1]) && /5억 5,000/.test(r.tradeTables[0].rows[1][2]), r.tradeTables[0]);
  r = await one({ lease: 'jeonse' }); is('전세만', r.value.range.n === 2 && r.tradeTables[0].head.length === 3 && r.tradeTables[1].rows.length === 2 && /중 전세/.test(r.tradeTables[0].cap), r);
  r = await one({ lease: 'wolse' }); is('월세만', r.value.range.n === 2 && /중 월세/.test(r.tradeTables[0].cap), r);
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
