/* 12/29 03:09 실제 AI 시험(219턴)에서 나온 답 오류 회귀 — node tools/v2-live-1229-test.js (AI 답은 모의, 유료 호출 없음)
   ① 사용자가 '매매가'라고 하지 않은 금액('월 순수익 80만 원')이 매매가로 기억되던 것
   ② 긴 답이 화면 처리에서 잘리지 않음(시험의 '끊김'은 채점 AI 가 앞 1,500자만 본 것 — 실제 답은 끝까지 있음)
   ③ 상가 종류별 값(집합상가 12.1%·소규모상가 10.6%)이 공개 자료와 같고, 물은 종류가 근거 줄에 나옴
   ④ 종류를 바꿔 붙이거나 지어낸 값은 도구 결과와 대조해 다시 쓰게·뺌, 같은 '최근 1년'인데 건수가 둘이면 실제 날짜를 붙임 */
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
  /* ② 긴 답이 잘리지 않음 — 시험에서 '끊겼다'고 채점된 답 원문 */
  for (const [id, at] of [['21', '소득·'], ['85', '확인하세요'], ['154', '임대 중인']]) { const src = FX.ans[id], tail = src.trim().split('\n').filter(l => l.trim() && !/^출처·기준일/.test(l)).pop().trim();
    t(src.slice(0, 1500).replace(/\s+/g, ' ').trim().length >= 1400 && src.length > 1800 && src.indexOf(at) >= 0, `${id}번 답 원문은 1,500자보다 길고 끝까지 있음`, src.length);
    const x = await go('이어서 자세히 설명해 줘', {}, [], null, [src]); t(x.text.indexOf(tail.slice(-40)) >= 0, `${id}번 답: 화면까지 마지막 문장이 남음`, x.text.slice(-200)); }
  /* ③ 상가 종류별 값 */
  const D = await cm('27230', '집합상가', 15000), its = D.value.rone[0].items, val = (ty, me) => (its.find(i => i.type === ty && i.metric === me) || {}).value;
  t(val('집합상가', '공실률') === '12.1%' && val('소규모상가', '공실률') === '10.6%' && /최근 1년 3\.75%/.test(val('집합상가', '소득수익률')) && /7만 5,400원/.test(val('집합상가', '임대료')), '대구: 집합상가 12.1%·3.75%·7만 5,400원, 소규모상가 10.6%', its);
  t(/집합상가 공실률 12\.1%/.test(D.basis[0]) && !/소규모상가/.test(D.basis[0]), '집합상가를 물으면 근거 줄도 집합상가(시·도 평균만 있는 구)', D.basis[0]);
  { const S = await cm('44210', '집합상가'), N = await cm('52130', ''); t(JSON.stringify(S.value.rone).indexOf('최근 1년 2.46%') >= 0, '서산터미널 집합상가 투자수익률 2.46%는 도구에 있음');
    t(/중대형상가","metric":"공실률","value":"21.3%/.test(JSON.stringify(N.value.rone)) && /17.4%/.test(JSON.stringify(N.value.rone)) && /소규모상가/.test(N.basis[0]), '군산 21.3%·17.4%는 도구에 있음 · 종류를 말하지 않으면 근거 줄은 전과 같음', N.basis[0]);
    /* ④ 옳은 답은 걸리지 않음 */
    t(!LLM.statMis(FX.ans[4], [{ tool: 'comm_market', r: D }], []).length && !LLM.statMis(FX.ans[170], [{ tool: 'comm_market', r: D }], []).length && !LLM.statMis(FX.ans[45], [{ tool: 'comm_market', r: N }], []).length && !LLM.statMis(FX.ans[21], [{ tool: 'comm_market', r: N }], []).length, '실제 답 4건(집합상가 12.1% 등)은 그대로 통과'); }
  const RC = [{ tool: 'comm_market', r: D }], mis = (s, al) => LLM.statMis(s, RC, al || []);
  for (const s of ['대구 소규모상가 공실률은 12.1%예요.', '대구 공실률은 소규모상가 12.1%, 집합상가 10.6%예요.', '집합상가 임대료는 3.3㎡당 6만 7,900원이에요.', '대구 **집합상가 공실률은 19.6%**였어요.', '중대형상가 공실률은 23.4%예요.', '| 종류 | 공실률 |\n|---|---|\n| 집합상가 | 10.6% |'])
    t(mis(s).length > 0, `어긋난 값 잡음: ${s.slice(0, 30)}`, mis(s));
  for (const s of ['대구 공실률은 소규모상가 10.6%, 집합상가 12.1%였어요.', '집합상가 공실률은 12.1%로 소규모상가(10.6%)보다 높아요.', '공실률이 10.6%인 소규모상가와 달리 집합상가는 12.1%예요.', '집합상가 임대료는 3.3㎡당 7만 5,400원, 최근 1년 소득수익률은 3.75%예요.', '집합상가 공실률은 12.1%이고 취득세는 4.6%예요.', '집합상가 공실률을 5%로 가정하면 월 3만 원을 빼요.', '집합상가 공실률은 소규모상가보다 1.5%p 높아요.', '오피스텔 공실률은 따로 조사하지 않아요.', '| 종류 | 공실률 | 임대료 |\n|---|---:|---:|\n| 집합상가 | 12.1% | 3.3㎡당 7만 5,400원 |\n| 소규모상가 | 10.6% | 3.3㎡당 6만 7,900원 |'])
    t(!mis(s).length, `옳은 답 통과: ${s.slice(0, 30)}`, mis(s));
  /* ChatGPT #946(12/29 08:27Z): 띄어쓰기·시점 말·음수·정정문 */
  for (const s of ['소규모 상가 공실률 12.1%입니다.', '소규모상가의 공실률은 현재 12.1%입니다.', '소규모상가 공실률 -10.6%입니다.', '소규모상가 공실률은 2026년 3분기 기준 12.1%예요.', '소규모 상가 공실률은 한국부동산원 조사에서 12.1%예요.', '소규모상가 공실률은 10.6%가 아니라 12.1%예요.', '집합 상가의 공실률은 지금 10.6%예요.', '공실률은 소규모 상가 12.1%, 집합 상가 10.6%예요.'])
    t(mis(s).length > 0, `어긋난 값 잡음: ${s}`, mis(s));
  for (const s of ['소규모 상가 공실률은 12.1%가 아니라 10.6%입니다.', '소규모상가 공실률은 현재 10.6%입니다.', '소규모상가 공실률 - 10.6%', '소규모상가 공실률: 10.6%', '소규모상가 공실률은 12.1%가 아니에요.', '집합 상가 공실률은 2026년 3분기 기준 12.1%예요.', '공실률은 소규모 상가 10.6%, 집합 상가 12.1%예요.'])
    t(!mis(s).length, `옳은 답 통과: ${s}`, mis(s));
  { const two = [{ tool: 'comm_market', args: { region: '대구 북구' }, r: { ok: true, value: { rone: [{ items: [{ type: '소규모상가', metric: '공실률', value: '10.6%' }] }] } } }, { tool: 'comm_market', args: { region: '군산시' }, r: { ok: true, value: { rone: [{ items: [{ type: '소규모상가', metric: '공실률', value: '17.4%' }] }] } } }], m2 = s => LLM.statMis(s, two, []);
    t(m2('북구 소규모상가 공실률은 17.4%예요.').length === 1 && m2('군산시 소규모상가 공실률은 10.6%예요.').length === 1 && m2('북구 소규모상가 공실률은 17.4%, 군산시 소규모상가 공실률은 10.6%예요.').length === 2 && !m2('북구 소규모상가 공실률은 10.6%, 군산시 소규모상가 공실률은 17.4%예요.').length && !m2('군산시 소규모상가 공실률은 17.4%예요.').length, '두 지역을 조회했으면 말한 지역의 값하고만 대조'); }
  t(!mis('인천 집합상가 공실률은 11.9%예요.', ['앞 답: 인천 집합상가 공실률 11.9%']).length, '앞 대화에 나온 다른 지역 값은 지어낸 값으로 보지 않음');
  { const z = await RT.zordCard('증평군 용도지역별 건폐율·용적률', {}), RZ = [{ tool: 'rule_info', r: z }];
    t(z && z.ok && LLM.statFacts(RZ).some(f => f.type === '일반상업지역' && f.metric === '용적률' && f.v === '1300%') && !LLM.statMis(FX.ans[75], RZ, []).length, '증평 일반상업지역 1,300%는 조례 표에 있고 실제 답의 표 10줄이 모두 맞음', z && z.value && z.value.rows);
    t(LLM.statMis('| 용도지역 | 건폐율 | 용적률 |\n|---|---|---|\n| 준주거지역 | 70% | 1,300% |', RZ, []).length === 1, '용도지역을 바꿔 붙인 용적률은 잡음'); }
  { const bad1 = '대구 소규모상가 공실률은 12.1%예요. 개별 점포 값은 아니에요.', x = await go('대구 북구 상가 공실률 알려줘', {}, [['comm_market', { region: '대구 북구' }]], () => D, [bad1, '대구 소규모상가 공실률은 10.6%예요. 개별 점포 값은 아니에요.']);
    const fx = x.bodies.filter(b => b.fix); t(fx.length === 1 && /자료 대조/.test(fx[0].fix.prev) && /소규모상가 공실률은 10\.6%/.test(fx[0].fix.prev) && /10\.6%/.test(x.text) && !/12\.1%/.test(x.text), '바꿔 붙인 값 → 맞는 값을 알려 한 번 다시 씀', [x.text, fx[0] && fx[0].fix.prev]);
    const y = await go('대구 북구 상가 공실률 알려줘', {}, [['comm_market', { region: '대구 북구' }]], () => D, [bad1]); t(!/12\.1%/.test(y.text) && /개별 점포 값은 아니에요/.test(y.text) && y.bodies.filter(b => b.fix).length === 1, '다시 써도 틀리면 그 문장만 빠짐(다시 쓰기는 한 번)', y.text);
    for (const w of ['소규모 상가 공실률 12.1%입니다.', '소규모상가의 공실률은 현재 12.1%입니다.', '소규모상가 공실률 -10.6%입니다.']) { const z = await go('대구 북구 상가 공실률 유형별 비교해줘', {}, [['comm_market', { region: '대구 북구' }]], () => D, [w + ' 개별 점포 값은 아니에요.']); t(z.text.indexOf(w) < 0 && /소규모상가 공실률은 자료에서 10\.6%예요/.test(z.text) && /개별 점포 값은 아니에요/.test(z.text), `최종 답: 틀린 문장 대신 자료 값 — ${w}`, z.text); }
    /* ChatGPT #946 2차(12/29 09:17Z): 상권·시도 평균을 서로 바꿔 쓴 값, 표현이 다른 오답, 한 줄 오답 */
    { const N9 = await cm('52130', ''), gN = f => go('군산과 전북 소규모상가 공실률 상권별 비교해줘', {}, [['comm_market', { region: '군산시' }]], () => N9, [f + ' 개별 점포 값은 아니에요.']);
      for (const f of ['군산원도심 소규모상가 공실률은 1.5%입니다.', '군산수송동조촌동 소규모상가 공실률은 17.4%입니다.', '전북 평균 소규모상가 공실률은 17.4%입니다.', '원도심의 소규모 상가 공실률은 현재 9%입니다.', '소규모상가 공실률은 원도심 17.4%, 전북 평균 소규모상가 공실률은 1.5%입니다.']) { const z = await gN(f); t(z.text.indexOf(f) < 0 && /개별 점포/.test(z.text), `상권 바꿔 쓴 값: ${f}`, z.text); }
      for (const f of ['군산원도심 소규모상가 공실률은 17.4%입니다.', '군산수송동조촌동 소규모상가 공실률은 1.5%입니다.', '전북 평균 소규모상가 공실률은 9.0%입니다.', '군산 소규모상가 공실률은 원도심이 17.4%, 전북 평균은 9.0%입니다.']) { const z = await gN(f); t(z.text.indexOf(f) >= 0, `상권 맞는 값 그대로: ${f}`, z.text); }
      const rs = [{ tool: 'comm_market', args: { region: '대구 북구' }, r: D }, { tool: 'comm_market', args: { region: '군산시' }, r: N9 }];
      t(LLM.statMis('대구 소규모상가 공실률은 17.4%, 군산 소규모상가 공실률은 10.6%예요.', rs, []).length === 2 && !LLM.statMis('대구 소규모상가 공실률은 10.6%, 군산 원도심 소규모상가 공실률은 17.4%예요.', rs, []).length, '두 지역 조회: 말한 지역 값하고만', LLM.statMis('대구 소규모상가 공실률은 10.6%, 군산 원도심 소규모상가 공실률은 17.4%예요.', rs, [])); }
    for (const f of ['공실률은 12.1%(소규모상가), 10.6%(집합상가)입니다.', '소규모상가 공실률은 마이너스 10.6%입니다.', '소규모상가 공실률은 약 12.1퍼센트입니다.', '소규모상가 공실률은 10.6%가 아닙니다.', '| 종류 | 공실률 |\n|---|---|\n| 소규모 상가 | 12.1% |', '| 종류 | 공실률 |\n|---|---|\n| 소규모상가 | -10.6% |']) t(LLM.statMis(f, RC, []).length > 0, `표현이 다른 오답: ${f.replace(/\n/g, ' ')}`, LLM.statMis(f, RC, []));
    for (const f of ['공실률은 10.6%(소규모상가), 12.1%(집합상가)입니다.', '소규모상가 공실률은 10.6퍼센트입니다.', '소규모상가 공실률은 12.1%가 아닙니다.', '| 종류 | 공실률 |\n|---|---|\n| 소규모 상가 | 10.6% |']) t(!LLM.statMis(f, RC, []).length, `표현이 다른 정답: ${f.replace(/\n/g, ' ')}`, LLM.statMis(f, RC, []));
    for (const f of ['소규모상가 공실률은 12.1%입니다.\n개별 점포 값은 아니에요.', '소규모상가 공실률은 12.1%입니다.']) { const z = await go('대구 북구 상가 공실률 유형별 비교해줘', {}, [['comm_market', { region: '대구 북구' }]], () => D, [f]); t(/소규모상가 공실률은 자료에서 10\.6%예요/.test(z.text) && !/소규모상가 공실률은 12\.1%/.test(z.text), `한 줄 오답도 자료 값으로 대체: ${f.replace(/\n/g, ' / ')}`, z.text); }
    for (const q of ['연간 임대료 1억', '취득세로 1억 납부했어요', '취득세 1억 납부했어요', '양도세 2억 내야 해요', '건물 월 임대료 1500만 원', '공사비 5000만원짜리 인테리어', '토지 평당 매매가 800만원']) t(!roles(q).some(r => r[0] === 'price'), `#946 2차 매매가 아님: ${q}`, roles(q));
    t(roles('평당 800만원, 매매가 9억').some(r => r[0] === 'price' && r[1] === 90000) && roles('취득세 10억 아파트').some(r => r[0] === 'price'), '#946 2차 대조: 총 매매가는 그대로', roles('취득세 10억 아파트'));
    { const mk = (rg, a, b, c) => [{ tool: 'trade_volume', args: { kind: 'villa', region: rg, months: 12 }, r: { ok: true, value: { months: 12, now: 46, from: a[0], to: a[1] } } }, { tool: 'area_trades', args: { kind: 'villa', deal: 'sale', region: rg, months: 12 }, r: { ok: true, value: {}, tradeTables: [{ months: [12], rows: [[`최근 1년\n${b}`, '41건', '1억']] }] } }], o = V2.datedCounts('광주 북구 최근 1년 빌라 매매 거래량 46건, 실거래 목록 41건입니다. 창원시 마산합포구 최근 1년 빌라 매매 거래량 46건, 실거래 목록 41건입니다.', mk('창원시 마산합포구', ['202511', '202610'], '2025.12.12~2026.12.11').concat(mk('광주 북구', ['202510', '202609'], '2025.12.20~2026.12.19')));
      t(/광주 북구[^.]*46건\(2025년 10월~2026년 9월 계약\)[^창]*41건\(2025\.12\.20~2026\.12\.19 계약\)[^창]*창원시[^(]*46건\(2025년 11월~2026년 10월 계약\)[^(]*41건\(2025\.12\.12~2026\.12\.11 계약\)/.test(o), '두 지역 건수가 같아도 각자 날짜', o); }
    { const w = '소규모상가 공실률은 12.1%가 아니라 10.6%입니다.', z = await go('대구 북구 상가 공실률 유형별 비교해줘', {}, [['comm_market', { region: '대구 북구' }]], () => D, [w + ' 개별 점포 값은 아니에요.']); t(z.text.indexOf(w) >= 0, '최종 답: 맞게 정정한 문장은 그대로', z.text); }
    const g = await go('대구 북구 상가 공실률 알려줘', {}, [['comm_market', { region: '대구 북구' }]], () => D, ['대구 소규모상가 공실률은 10.6%, 집합상가 공실률은 12.1%예요.']); t(!g.bodies.some(b => b.fix) && /12\.1%/.test(g.text), '옳은 답은 다시 쓰지 않음(추가 비용 없음)', g.text); }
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
  console.log(`v2-live-1229: 통과 ${ok} · 실패 ${bad}`); process.exit(bad ? 1 : 0);
})();
