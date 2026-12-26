/* v2 는 v1(assets/assistant-hybrid.js — 미리 분류·미리 답·강제 카드·규칙 대체)을 부르지 않음(대표 12/26 '정상 질문을 가로채는 기존 규칙 완전 제거')
   ① 소스: assistant-v2.js·asst-view.js·assistant-tools.js 에 assistant-hybrid.js·JDJ_HYBRID·v1 규칙 함수 이름이 없음
   ② 실행: assistant-hybrid.js 를 불러오면 바로 실패하게 막고(require·root.JDJ_HYBRID 모두) v2 정상 경로(도구·표·계산 카드·최근 거래 표)와 실패 경로(시간 초과·한도·빈 답)를 돌림
   ③ 실패 경로: v1 답(legacy.handle)을 넘겨줘도 부르지 않음 · 'AI 답을 만들지 못했어요' + [다시 시도] + 바로가기 · 규칙이 만든 숫자 없음
   ④ 정상 답 끝에 주제 바로가기(시세 → 내 집 시세·지도 · 세금 → 계산기 · 매물 → 매물 가격 확인 · 청약 · 상가) */
const fs = require('fs'), path = require('path'), Module = require('module');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const R = f => fs.readFileSync(path.join(__dirname, '..', 'assets', f), 'utf8');
/* ① */
const V1_NAMES = /\b(assistant-hybrid|JDJ_HYBRID|groundArgs|needGate|preTools|siseLead|preCard|cyRulesPre|acqPre|leasePre|fundsPre|cyPre|gwangjuAsk|ambReply|FRAG|fragMsg|handle0|chatAnswer)\b/;
for (const f of ['assistant-v2.js', 'asst-view.js', 'assistant-tools.js']) { const code = R(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');   // 설명 글(주석)은 빼고 코드만
  const m = V1_NAMES.exec(code); t(!m, `① ${f} 코드에 v1 이름 없음`, m && code.slice(Math.max(0, m.index - 80), m.index + 60)); }
t(!/legacy\s*\.\s*handle/.test(R('assistant-v2.js')), '① v2 에 legacy.handle 호출 없음');
/* ② v1 을 부르면 실패하게 */
const hits = [];
const load0 = Module._load; Module._load = function (req, parent, isMain) { if (/assistant-hybrid(\.js)?$/.test(String(req))) { hits.push(req); throw new Error('v1 불러옴: ' + req); } return load0.apply(this, arguments); };
Object.defineProperty(globalThis, 'JDJ_HYBRID', { configurable: true, get() { hits.push('root.JDJ_HYBRID'); throw new Error('v1 읽음: root.JDJ_HYBRID'); } });
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js');
const sggList = [{ code: '27260', name: '수성구', sido: '대구광역시', short: '대구' }, { code: '11680', name: '강남구', sido: '서울특별시', short: '서울' }];
const legacy = { handle: async () => { hits.push('legacy.handle'); return { msgs: [{ who: 'bot', hy: { kind: 'card', head: 'v1 규칙 답 3억 2천' } }] }; } };
function gwOf(calls, text, toolRes) { let k = 0;
  return LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    if (k < calls.length) { const c = calls[k++]; return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c' + k, name: c[0], arguments: JSON.stringify(c[1]) }] }; }
    return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text }; } }); }
const TLx = res => ({ NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async c => JSON.parse(JSON.stringify(res(c))) });
const E = { G, sggList, sidoList: [], today: '2026-12-26' };
(async () => {
  try {
    /* 정상: 순위 표 */
    let r = await V2.create({ gw: gwOf([['region_rank', { region: '대구 수성구', metric: 'hi' }]], '범어아이파크가 15억이에요.'), E, TL: TLx(() => ({ ok: true, value: { head: 'h', rows: ['1. 범어아이파크'] }, tbl: { cap: '대구 수성구 최근 거래가 높은 아파트', head: ['단지', '값'], rows: [['1. 범어아이파크', '15억']] } })), legacy }).handle('대구 수성구 가장 비싼 아파트', null, { turns: [] });
    const h = r && r.msgs && r.msgs[0] && r.msgs[0].hy;
    t(h && h.v2 === 1 && h.tbl && /범어아이파크/.test(h.t), '② 정상 경로(순위 표) — v1 없이 답', h);
    t(h && (h.links || []).some(l => /^mine\//.test(l.href)) && (h.links || []).some(l => /^map\//.test(l.href)), '④ 시세 답 끝 바로가기: 내 집 시세·지도', h && h.links);
    /* 정상: 계산 카드(세금) */
    r = await V2.create({ gw: gwOf([['acq_tax', { price: 50000, houses: 1, code: '11680', over85: 'n', first: 'y', kind: 'apt', area: 84 }]], '취득세는 1,650만 원이에요.'), E, TL: TLx(c => AT.TOOLS.acq_tax ? { ok: true, value: { total: 1650 }, calcView: { title: '취득세', result: { label: '합계', value: '1,650만 원' }, rows: [{ label: '세율', value: '3.3%' }] } } : {}), legacy }).handle('강남구 아파트 5억 무주택이고 처음 사는 1주택, 전용 84㎡ 취득세 얼마야?', null, { turns: [] });
    const h2 = r && r.msgs && r.msgs[0] && r.msgs[0].hy;
    t(h2 && h2.calcViews && h2.calcViews.length === 1, '② 정상 경로(계산 카드 — 공용 asst-view calcViewsOf)', h2);
    t(h2 && (h2.links || []).some(l => /^tax\/#acq/.test(l.href)), '④ 세금 답 끝: 취득세 계산기', h2 && h2.links);
    /* 정상: 시세 도구(최근 거래 표 자동 — 공용 autoTrades) */
    r = await V2.create({ gw: gwOf([['market_lookup', { q: '수성구 아파트 시세' }]], '수성구 아파트 시세예요.'), E, TL: TLx(() => ({ ok: true, value: { head: 'h' } })), legacy }).handle('수성구 아파트 시세', null, { turns: [] });
    t(r && r.msgs && r.msgs[0].hy.v2 === 1, '② 정상 경로(시세 도구 — 최근 거래 표 자동)', r && r.msgs);
    /* 매물·청약·상가 바로가기 */
    const one = async (q, call, txt) => ((await V2.create({ gw: gwOf([call], txt), E, TL: TLx(() => ({ ok: true, value: { head: 'h' } })), legacy }).handle(q, null, { turns: [] })).msgs[0].hy.links || []);
    t((await one('수성구 아파트 84㎡ 5억에 나왔는데 적당해?', ['price_check', { kind: 'apt', region: '대구 수성구', price: 50000, area: 84 }], '비슷해요.')).some(l => /^check\/\?t=apt&g=27260/.test(l.href)), '④ 매물 판단 → 매물 가격 확인(유형·지역)');
    t((await one('청약 가점 계산해 줘', ['chungyak', { nohome_years: 3 }], '가점은 20점이에요.')).some(l => /^chungyak\//.test(l.href)), '④ 청약 → 청약');
    t((await one('수성구 상가 시세', ['comm_price', { region: '대구 수성구' }], '상가 시세예요.')).some(l => /^map\/\?kd=bld/.test(l.href)), '④ 상가 → 상가·건물 지도');
    { const AVx = require('../assets/asst-view.js'), L = AVx.shortcuts([{ tool: 'loan_limit', args: { price: 30000 }, r: { ok: false, why: 'gap', value: { kind: '상가' } } }], '기존 대출 3천 있어', E);
      t(!L.some(l => /^(loan|buy)\//.test(l.href)) && L.some(l => /kd=bld/.test(l.href)), '④ 상가 대출(주택 대출 계산 막힘) → 주택 대출 계산기 대신 상가 화면', L); }
    { const LL = await V2.create({ gw: gwOf([['loan_limit', { price: 50000, income: 6000, own: 'none', code: '11680', assume: '금리 4%' }]], '대출은 3억 5천까지예요.'), E, TL: TLx(() => ({ ok: true, value: { max: 35000 } })), legacy }).handle('강남구 5억 집 연봉 6천 무주택인데 대출 얼마 나와?', null, { turns: [] });
      const cd = LL && LL.msgs && LL.msgs[0].hy.cond;
      t(cd && /^loan\/\?p=50000&o=none&g=11680#i=6000$/.test(cd.href) && cd.sum.indexOf('집값 5억 원') >= 0 && cd.sum.indexOf('무주택') >= 0 && !cd.sum.some(x => /금리/.test(x)), "④ '이렇게 이해했어요' 조건 줄·[조건 직접 입력해서 찾기] — 사용자 말 값만(가정 금리 뺌)", cd); }
    /* ⑤ v1 에만 있던 답 다듬기가 v2 에도(12/26 기능 대조 — 대표 지시 기능이 v2 전환 뒤 사라지지 않게) */
    { const one2 = async (q, call, res, txt) => (await V2.create({ gw: gwOf([call], txt), E, TL: TLx(() => res), legacy }).handle(q, null, { turns: [] })).msgs[0].hy;
      let h = await one2('대구 수성구 상가 최고가 순위', ['nonres_rank', { region: '대구 수성구', kind: 'shop' }], { ok: true, value: { head: 'h', rows: ['1. 범어동 가 10억'], noteHead: '이런 거래도 있었어요(순위에서 뺀 거래)', notes: ['범어동 1억 — 지분 거래'] }, tbl: { cap: 'c', head: ['순위·대상', '값'], rows: [['1. 범어동 가', '10억']], hrefs: ['check/?t=comm&g=27260'] } }, '범어동 가가 10억이에요.');
      t(/이런 거래도 있었어요/.test(h.t) && /지분 거래/.test(h.t), '⑤ 비주거 순위 참고 칸(이런 거래도 있었어요)', h.t);
      t(h.tbl && Array.isArray(h.tbl.hrefs) && h.tbl.hrefs[0] === 'check/?t=comm&g=27260', '⑤ 표 이름 누르면 그 화면으로(도구 표 hrefs 그대로)', h.tbl);
      h = await one2('은마랑 래미안 비교', ['danji_compare', { a: { code: '11680', dong: '대치동', apt: '은마' }, b: { code: '11680', dong: '대치동', apt: '래미안' } }], { ok: true, value: { head: ['은마', '래미안'], rows: [['매매', '30억', '28억']] } }, '은마가 비싸요.');
      t(h.tbl && /단지 비교/.test(h.tbl.cap) && h.tbl.head[1] === '은마', '⑤ 단지 비교 표', h.tbl);
      { const AVx = require('../assets/asst-view.js'), m = { hy: { t: '팔 값에 따라 달라요.', links: [] } };
        AVx.v1extras(m, [{ tool: 'transfer_tax', args: {}, r: { ok: false, why: 'need', value: { acqp: 20000, cases: [{ salep: 24000, times: 1.2, gain: 3500, tax: 500 }, { salep: 30000, times: 1.5, gain: 9500, tax: 2000 }], watch_note: '비사업용 토지면 10%p 더해요' } } }], '양도세는?');
        t(m.hy.tbl && /예상 매도가별 양도세/.test(m.hy.tbl.cap) && m.hy.tbl.rows.length === 2 && /비사업용/.test(m.hy.t), '⑤ 예상 매도가별 양도세 표·놓치기 쉬운 조건(공용 v1extras)', m.hy);
        t(/v1extras\(msg, results, t\)/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'assets', 'assistant-v2.js'), 'utf8')), '⑤ v2 답이 v1extras 를 부름'); } }
    /* ③ 실패 경로 */
    for (const why of ['timeout', 'empty', 'error', 'rounds']) {
      const gw = { chat: async () => ({ ok: false, why }) };
      const r2 = await V2.create({ gw, E, TL: AT, legacy, retryMs: 0 }).handle('대구 수성구 빌라 전세 시세', null, {});
      const m = r2 && r2.msgs && r2.msgs[0];
      t(m && r2.msgs.length === 1 && m.hy.fail === 1 && /AI 답을 만들지 못했어요/.test(m.hy.t) && m.hy.quick && /^\^ai:/.test(m.hy.quick[0][0]) && (m.hy.links || []).some(l => /^jeonse\/\?k=v&g=27260/.test(l.href)) && !/\d억|\d천만|\d+만\s*원/.test(m.hy.t), `③ 실패(${why}) → 안내 + [다시 시도] + 바로가기(빌라 전월세 수성구) · 숫자 없음`, m); }
    const r3 = await V2.create({ gw: { chat: async () => ({ ok: false, why: 'day' }) }, E, TL: AT, legacy, retryMs: 0 }).handle('강남구 아파트 시세', null, {});
    t(r3.msgs[0].hy.fail === 1 && !r3.msgs[0].hy.quick && /한도/.test(r3.msgs[0].hy.t), '③ 하루 한도 → 한도 안내(다시 시도 없음)', r3.msgs[0]);
  } catch (e) { t(false, '실행 중 오류(v1 을 불렀을 수 있음): ' + e.message); }
  t(!hits.length, '② v2 정상·실패 경로에서 v1(assistant-hybrid.js·root.JDJ_HYBRID·legacy.handle)을 한 번도 부르지 않음', hits);
  console.log(`v2-no-v1: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
