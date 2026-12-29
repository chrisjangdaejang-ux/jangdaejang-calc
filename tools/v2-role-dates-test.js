/* 12/29 실제 AI 시험 후속(#946 에서 검증된 부분만) — 금액 역할·건수 날짜·상가 종류 근거 줄·지목 안내. node tools/v2-role-dates-test.js (유료 호출 없음)
   ① 사용자가 매매가라고 하지 않은 금액이 매매가로 기억되지 않음 ② 물은 상가 종류가 근거 줄에 ③ 같은 최근 1년인데 건수가 둘이면 실제 날짜 ④ 지목만 센 값이라고 알림 */
const fs = require('fs'), path = require('path'), A = '../assets/';
const V2 = require(A + 'assistant-v2.js'), LLM = require(A + 'llm-gateway.js'), AT = require(A + 'assistant-tools.js'), G = require(A + 'guide-core.js'), XM = require(A + 'asst-tool-market.js'), COMM = require(A + 'comm-core.js'), RT = require(A + 'asst-rule-tools.js'), DS = require(A + 'asst-deal-scope.js');
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'v2-live-1229.json'), 'utf8')), IX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gwangju-index.json'), 'utf8'));
const sggList = Object.keys(IX.sgg).map(c => { const g = IX.sgg[c], sd = IX.sido.find(x => x.name === g.sido) || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; })
  .concat([{ code: '52130', name: '군산시', sido: '전북특별자치도', short: '전북' }, { code: '27230', name: '북구', sido: '대구광역시', short: '대구' }]);
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
const cm = (code, type, price) => XM.commMarket({ code, type, price }, { COMM, loadAux: async p => (/^comm\/\d/.test(p) ? FX.comm[p.slice(5)] || null : null) });
async function go(q, info, calls, res, finals) { const bodies = [], seen = []; let k = 0, f = 0;
  const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => { seen.push([c.tool, JSON.parse(JSON.stringify(c.args))]); return JSON.parse(JSON.stringify(res(c))); } };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; bodies.push(b);
    if (k < calls.length) { const cs = [calls[k++]]; return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: cs.map((c, i) => ({ call_id: `c${k}_${i}`, name: c[0], arguments: JSON.stringify(c[1]) })) }; }
    return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: finals[Math.min(f++, finals.length - 1)] }; } });
  const r = await V2.create({ gw, E: { G, sggList, sidoList: IX.sido, today: '2026-12-29' }, TL }).handle(q, null, info || {});
  return { bodies, seen, r, text: r && r.msgs && r.msgs[0] && r.msgs[0].hy ? r.msgs[0].hy.t : '', ctx: String(((bodies.find(b => b.start) || {}).start || {}).ctx || '') }; }
const roles = q => G.extract(q, { sgg: sggList, sido: IX.sido }).moneys.map(m => [m.role, m.v]);
(async () => {
  /* ① 금액 역할 */
  const Q31 = FX.users.find(x => /80만원/.test(x)), Q35 = FX.users[FX.users.length - 1];
  t(/월세랑 관리비합쳐 대략 80만원/.test(Q31) && !roles(Q31).some(r => r[0] === 'price'), "'월세랑 관리비합쳐 대략 80만원' → 매매가 아님", roles(Q31));
  for (const [q, v] of [['서산 2억 무대출 기준 월 순수익 80만 원은 돼야겠네', 80], ['관리·공실 빼고 월 48만 원 남으면 괜찮아?', 48], ['일단 월 20만 원부터 저축해도 돼요?', 20], ['재산세 30만 원은 실제 과표 확인한 수치야?', 30], ['초기비 300만 원이면 상한이 얼마야', 300], ['보유비 120만 원에 재산세도 포함한 거야?', 120], ['대지 단가 238만원이면 건물값은 따로 더해?', 238], ['3.3㎡당 중간값 1,548만 원 기준으로 봐줘', 1548], ['공실 빼고 매달 95만 원은 손에 쥐고 싶어', 95]])
    t(!G.extract(q, { sgg: [], sido: [] }).moneys.some(m => m.v === v && m.role === 'price'), `매매가 아님: ${q}`, roles(q));
  for (const [q, v] of [['주안동 빌라 매매 2억이면 위험해?', 20000], ['매매가 900만 원짜리 땅', 900], ['시세 13억이면 어때', 130000], ['매입가 상한 1억 890만 원이면 맞아?', 10890], ['성북동 10억 이하 빌라', 100000], ['8억짜리 아파트 살까', 80000]])
    t(G.extract(q, { sgg: [], sido: [] }).moneys.some(m => m.v === v && m.role === 'price'), `대조 — 매매가 그대로: ${q}`, roles(q));
  t(G.extract('현금 2억 있는데 500만 원은 남겨둘 거야', {}).money.keep === 500 && G.extract('현금 3억 중 5천만 원은 남겨둘 거야', {}).money.keep === 5000, '대조 — 남겨 둘 돈은 작은 금액도 그대로 읽음');
  for (const [q, v] of [['제주 토지 500만원에 사려는데', 500], ['매매 800만 원 이하 토지', 800], ['시세 800만원', 800], ['매매가 900만원짜리 땅', 900], ['500만원짜리 토지를 찾고 있어', 500], ['땅 700만원에 살까', 700], ['빌라 9천만 원에 나온 거', 9000]]) t(roles(q).some(r => r[0] === 'price' && r[1] === v), `#946 매매가: ${q}`, roles(q));
  for (const q of ['월 순수익 1500만 원 나오는 상가', '공사비 3000만 원 들어요', '수리비 1200만 원', '연간 관리비 1200만 원', '상가 권리금 2000만 원', '매달 1200만 원 남음', '공사비가 3억 드는데', '연 3000만 원 나오는 건물', '토지 세금 300만원', '대출이자 1200만 원']) t(!roles(q).some(r => r[0] === 'price'), `#946 매매가 아님: ${q}`, roles(q));
  t(!DS.amountsOf('이 정도면 월세랑 관리비합쳐 대략 80만원', { moneys: G.moneys, extract: G.extract }).some(a => a.v === 80 && a.role === 'price'), '상담 카드(calc_card)의 금액 구분도 매매가로 읽지 않음');
  { const x = await go(Q35, { turns: [{ r: 'b', t: '안녕하세요' }].concat(FX.users.slice(-6, -1).map(u => ({ r: 'u', t: u }))), users: FX.users }, [], null, ['상가주택은 점포와 주택에서 월세를 받아요.']);
    t(!/매매가 (80|20|238)만 원/.test(x.ctx) && !/매매가 \d/.test(x.ctx), '군산 대화 15번째 질문: 기억 줄에 매매가 없음', x.ctx.slice(0, 700));
    t(/현금 3,000만 원/.test(x.ctx) && /80만원/.test(x.ctx) && /이름을 붙이지 않아요/.test(x.ctx), '말한 현금은 그대로 · 이름 없는 금액은 사용자 말 그대로 넘김', x.ctx.slice(0, 700)); }
  { const x = await go('무대출로 계산 다시 해줘', { turns: [{ r: 'b', t: '네' }], users: ['대구 북구 상가 매매가 1억 5천만 원, 월 순수익 80만 원 목표', '무대출로 계산 다시 해줘'] }, [], null, ['네.']);
    t(/매매가 1억 5,000만 원/.test(x.ctx) && !/매매가 80만/.test(x.ctx), '대조 — 말한 매매가는 기억하고 순수익만 뺌', x.ctx.slice(0, 500)); }
  { const x = await go('대구 북구 상가 2억 이하, 월 순수익 80만 원 나오는 곳 찾아줘', {}, [['nonres_rank', { kind: 'shop', region: '대구 북구', metric: 'hi', price_min: 80, price_max: 20000 }]], () => ({ ok: true, value: { head: '상가', rows: ['1. 가 — 1억 원'], total: 3 } }), ['찾았어요.']);
    const a = (x.seen.find(s => s[0] === 'nonres_rank') || [])[1] || {}; t(a.price_max === 20000 && a.price_min == null, '도구 가격 조건에 순수익 80만 원이 들어가지 않음', a); }
  const D = await cm('27230', '집합상가', 15000), its = D.value.rone[0].items, val = (ty, me) => (its.find(i => i.type === ty && i.metric === me) || {}).value;
  t(val('집합상가', '공실률') === '12.1%' && val('소규모상가', '공실률') === '10.6%' && /최근 1년 3\.75%/.test(val('집합상가', '소득수익률')) && /7만 5,400원/.test(val('집합상가', '임대료')), '대구: 집합상가 12.1%·3.75%·7만 5,400원, 소규모상가 10.6%', its);
  t(/집합상가 공실률 12\.1%/.test(D.basis[0]) && !/소규모상가/.test(D.basis[0]), '집합상가를 물으면 근거 줄도 집합상가(시·도 평균만 있는 구)', D.basis[0]);
    for (const q of ['연간 임대료 1억', '취득세로 1억 납부했어요', '취득세 1억 납부했어요', '양도세 2억 내야 해요', '건물 월 임대료 1500만 원', '공사비 5000만원짜리 인테리어', '토지 평당 매매가 800만원']) t(!roles(q).some(r => r[0] === 'price'), `#946 2차 매매가 아님: ${q}`, roles(q));
    t(roles('평당 800만원, 매매가 9억').some(r => r[0] === 'price' && r[1] === 90000) && roles('취득세 10억 아파트').some(r => r[0] === 'price'), '#946 2차 대조: 총 매매가는 그대로', roles('취득세 10억 아파트'));
    { const mk = (rg, a, b, c) => [{ tool: 'trade_volume', args: { kind: 'villa', region: rg, months: 12 }, r: { ok: true, value: { months: 12, now: 46, from: a[0], to: a[1] } } }, { tool: 'area_trades', args: { kind: 'villa', deal: 'sale', region: rg, months: 12 }, r: { ok: true, value: {}, tradeTables: [{ months: [12], rows: [[`최근 1년\n${b}`, '41건', '1억']] }] } }], o = V2.datedCounts('광주 북구 최근 1년 빌라 매매 거래량 46건, 실거래 목록 41건입니다. 창원시 마산합포구 최근 1년 빌라 매매 거래량 46건, 실거래 목록 41건입니다.', mk('창원시 마산합포구', ['202511', '202610'], '2025.12.12~2026.12.11').concat(mk('광주 북구', ['202510', '202609'], '2025.12.20~2026.12.19')));
      t(/광주 북구[^.]*46건\(2025년 10월~2026년 9월 계약\)[^창]*41건\(2025\.12\.20~2026\.12\.19 계약\)[^창]*창원시[^(]*46건\(2025년 11월~2026년 10월 계약\)[^(]*41건\(2025\.12\.12~2026\.12\.11 계약\)/.test(o), '두 지역 건수가 같아도 각자 날짜', o); }
  /* ④ 빌라 41건·46건: 둘 다 도구 값(세는 날짜가 다름) */
  const TV = { tool: 'trade_volume', args: { kind: 'villa', region: '창원시 마산합포구', months: 12 }, r: { ok: true, value: { months: 12, now: 46, yago: 46, from: '202511', to: '202610' }, asOf: '2026년 10월 계약까지' } };
  const TR = { tool: 'area_trades', args: { kind: 'villa', deal: 'sale', region: '창원시 마산합포구', months: 12 }, r: { ok: true, value: {}, tradeTables: [{ cap: '마산합포구 빌라', months: [3, 12], rows: [['최근 3개월\n2026.09.12~12.11', '12건\n직거래 6건 포함', '5,638만 원'], ['최근 1년\n2025.12.12~2026.12.11', '41건\n직거래 14건 포함', '5,700만 원']] }] } };
  { const o = V2.datedCounts(FX.ans[85], [TV, TR]); t(/41건\(2025\.12\.12~2026\.12\.11 계약\)/.test(o) && /46건\(2025년 11월~2026년 10월 계약\)/.test(o) && (o.match(/계약\)으로|계약\),|계약\)이/g) || []).length >= 1, "마산합포 답: '최근 1년' 46건·41건에 실제 날짜", (/최근 1년 동안[^\n]*/.exec(o) || [])[0]);
    t(o.replace(/\((2025\.12\.12~2026\.12\.11|2025년 11월~2026년 10월) 계약\)/g, '') === FX.ans[85], '날짜 말고 바뀐 글자 없음');
    const s1 = '최근 1년 빌라 매매는 41건이에요.', s2 = '거래량은 2025년 11월~2026년 10월 46건, 실거래 표는 2025.12.12~2026.12.11 41건이에요.';
    t(V2.datedCounts(s1, [TV, TR]) === s1 && V2.datedCounts(s2, [TV, TR]) === s2, '건수가 하나뿐이거나 이미 날짜가 있으면 그대로');
    t(V2.datedCounts('빌라 41건, 아파트 46건이에요.', [Object.assign({}, TV, { args: { kind: 'apt', region: '창원시 마산합포구', months: 12 } }), TR]) === '빌라 41건, 아파트 46건이에요.', '종류가 다르면 붙이지 않음'); }
  /* 북구 밭 40건을 '농지 40건'으로 말한 것: 지목만 센 값이라고 도구 결과에 밝힘 */
  { const AV = require(A + 'asst-view.js'), keep = AV.tradesFor; AV.tradesFor = async () => [{ cap: '북구 · 토지 기간별 거래 수·중간값', months: [12], fold: 1, rows: [['최근 1년\n2025.12.18~2026.12.17', '40건', '7,500만 원']] }];
    try { const E = { G }, a = await AT.TOOLS.area_trades.run({ kind: 'land', region: '광주 북구', jimok: '전', months: 12 }, E), b = await AT.TOOLS.area_trades.run({ kind: 'land', region: '광주 북구', months: 12 }, E);
      t(/지목 '전'/.test(a.value.jimok_note || '') && /농지 전체/.test(a.value.jimok_note) && !b.value.jimok_note, "지목을 고른 토지 거래는 '전' 만 센 값이라고 알림", a.value); } finally { AV.tradesFor = keep; } }
  console.log(`v2-role-dates: 통과 ${ok} · 실패 ${bad}`); process.exit(bad ? 1 : 0);
})();
