/* 사실표(숫자 묶기 — 메인 12/27): 도구 결과 → 사실 묶음 · AI 의 {{F번호}} 를 화면이 묶음 값으로 채움 · 못 찾은 자리표시 문장은 뺌 · 쓰는 중에는 '…' */
const AF = require('../assets/asst-facts.js'), LLM = require('../assets/llm-gateway.js'), V2 = require('../assets/assistant-v2.js'), AT = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };
const AREA = { ok: true, value: { head: '서구 · 빌라 기간별', rows: ['r'] }, tradeTables: [{ cap: '서구 · 빌라(연립·다세대) 기간별 거래 수·중간값', months: [3, 12], head: ['기간(계약일)', '거래 수', '거래가 중간값', '전용면적 3.3㎡당 중간값'],
  rows: [['최근 3개월\n2026.08.24~11.23', '10건\n직거래 3건 포함', '7,500만 원\n10건 기준', '832만 원'], ['최근 1년\n2025.11.24~2026.11.23', '40건', '1억 1,000만 원\n40건 기준', '860만 원']] }] };
(async () => {
  /* ① 묶음 모양 */
  const fs = AF.factsOf('area_trades', AREA);
  const f0 = fs.find(f => /최근 3개월 거래가 가운데값/.test(f.t));
  t(f0 && f0.v === '7,500만 원' && f0.s === '2026.08.24~2026.11.23 계약 · 10건', '기간 줄 → 묶음(값·실제 날짜·건수)', fs);
  const fu = fs.find(f => /최근 3개월 전용면적 3\.3㎡당 가운데값/.test(f.t));
  t(fu && fu.v === '832만 원' && fu.basis === '전용면적 3.3㎡당', '3.3㎡당 묶음 · 면적 기준(basis)', fs);
  t(fs.some(f => f.t === '최근 1년 거래 수' && f.v === '40건'), '거래 수 묶음');
  const C = AF.factsOf('comm_price', { ok: true, value: { place: '세종시', kind_t: '구분상가', unit_basis: '전용', periods: { m3: { from: '20260916', to: '20261215', n: 56, unit_med: 1537, total_med: 32000, total_n: 56 } } } });
  t(C[0] && C[0].t === '최근 3개월 전용 3.3㎡당 가운데값' && C[0].v === '1,537만 원' && C[0].s === '2026.09.16~2026.12.15 계약 · 56건', 'comm_price 묶음', C);
  const M = AF.factsOf('market_lookup', { ok: true, value: { head: '강남구 아파트 전세', nums: [{ k: '전세 중간값(신규 계약)', v: '9억 4,500만 원', s: '2026.09.24~12.23 신규 계약 1,200건' }, { k: '안내', v: '없음' }] } });
  t(M.length === 1 && M[0].v === '9억 4,500만 원', 'market_lookup nums 묶음(숫자 없는 칸 제외)', M);
  /* ② 채우기 */
  const F = [{ id: 'F1', t: 'x', v: '7,500만 원', s: '2026.08.24~2026.11.23 계약 · 10건' }];
  let r = AF.fill('광주 서구 빌라는 {{F1}}이에요. 값만 {{F1.v}}. 없는 {{F9}} 문장이에요. 끝이에요.', F);
  t(r.text === '광주 서구 빌라는 7,500만 원(2026.08.24~2026.11.23 계약 · 10건)이에요. 값만 7,500만 원. 끝이에요.' && r.n === 2 && r.bad.length === 1, '채우기 · 못 찾은 자리표시 문장은 뺌', r);
  t(LLM.liveText('강남은 {{F3}}이에요. 다음 {{F4', ['x']) === '강남은 …이에요. 다음 …', "쓰는 중에는 '…'");
  /* ③ 게이트웨이: 도구 결과에 facts 를 붙여 AI 에 보내고, 최종 답의 자리표시를 채움 */
  let sent = null; let k = 0;
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    if (k++ === 0) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c1', name: 'area_trades', arguments: JSON.stringify({ kind: 'villa', region: '광주 서구' }) }] };
    sent = (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output))[0];
    return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '국토교통부 실거래 기준 광주 서구 빌라 매매 가운데값은 {{F1}}이에요.' }; } });
  const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async () => AREA };
  const H = V2.create({ gw, E: { G }, TL }), out = await H.handle('광주 서구 빌라 시세 어때?', null, { turns: [] });
  t(sent && Array.isArray(sent.facts) && sent.facts[0].id === 'F1' && /자리표시/.test(sent.facts_use || ''), 'AI 에 보내는 도구 결과 맨 앞에 facts·사용법', sent && Object.keys(sent));
  const body = out && out.msgs && out.msgs[0].hy.t;
  t(/7,500만 원\(2026\.08\.24~2026\.11\.23 계약 · 10건\)이에요/.test(body || '') && !/\{\{/.test(body || ''), '최종 답: 자리표시가 묶음 값으로 채워지고 숫자 검사도 통과', body);
  /* ④ facts 에 없는 번호 → 한 번 다시 쓰게(fix) — 다시 쓴 답을 보여 줌 */
  { let n = 0, fixSeen = null;
    const gw2 = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
      n++; if (b.fix) fixSeen = b.fix;
      if (n === 1) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c1', name: 'area_trades', arguments: JSON.stringify({ kind: 'villa', region: '광주 서구' }) }] };
      if (n === 2) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '국토교통부 실거래 기준 가운데값은 {{F9}}이에요.' };
      return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '국토교통부 실거래 기준 가운데값은 {{F1}}이에요.' }; } });
    const H2 = V2.create({ gw: gw2, E: { G }, TL }), o2 = await H2.handle('광주 서구 빌라 시세 어때?', null, { turns: [] });
    t(fixSeen && /없는 자리표시/.test(fixSeen.prev) && /7,500만 원\(/.test(o2.msgs[0].hy.t), 'facts 에 없는 번호 → 한 번 다시 쓰게 → 채운 답', [fixSeen, o2.msgs[0].hy.t]); }
  /* ⑤ 도구별 묶음: 순위 줄 · 거래량 */
  { const NR = AF.factsOf('nonres_rank', { ok: true, value: { rows: ['1. 사하구 다대동 — 창고 — 대지 4,072.1㎡ — 72억 원 (대지 3.3㎡당 585만 원) — 2024.12.26 계약'], total: 14 }, asOf: '최근 2년 2024.12.01~2026.11.12 계약' });
    t(NR.some(f => f.v === '72억 원' && f.s === '2024.12.26 계약') && NR.some(f => f.v === '585만 원' && /대지 3\.3㎡당/.test(f.basis)) && NR.some(f => f.v === '14건'), '순위 줄 묶음(거래가·대지 3.3㎡당·전체 건수)', NR);
    const TV = AF.factsOf('trade_volume', { ok: true, value: { area: '수성구', kindKo: '아파트 매매', now: 881, yago: 1218, pct: -28, from: '202608', to: '202610' } });
    t(TV[0].v === '881건' && /2026\.08\.01~2026\.10\.31 계약/.test(TV[0].s) && TV.some(f => f.v === '-28%'), '거래량 묶음', TV); }
  /* ⑥ 값 뒤 같은 단위를 한 번 더 붙인 것(P0 qa0408 '0건(…)건') */
  { const ff = [{ id: 'F1', v: '0건', s: '2023.12.10~2026.12.09 계약' }, { id: 'F2', v: '3억 원', s: '최근 1년' }];
    t(AF.fill('계약은 {{F1}}건이라', ff).text === '계약은 0건(2023.12.10~2026.12.09 계약)이라' && AF.fill('{{F2.v}}원', ff).text === '3억 원' && AF.fill('{{F1}}건수', ff).text === '0건(2023.12.10~2026.12.09 계약)건수', '단위 겹침 지움(건수는 그대로)'); }
  { const ff = [{ id: 'F1', v: '2억 6,179만 원', s: '최근 3년 · 154건' }];
    t(AF.fill('가운데값 {{F1.v}}이에요({{F1}}).', ff).text === '가운데값 2억 6,179만 원(최근 3년 · 154건)이에요.' && AF.fill('{{F1.v}}였어요', ff).text === '2억 6,179만 원이었어요', '값 겹침·받침 정리'); }
  { const RL = AF.factsOf('region_lease', { ok: true, tbl: { cap: '광주 서구 빌라 매매·전월세 대표값', rows: [['매매 가운데값', '7,500만 원', '10건 · 최근 3개월 2026.08.24~11.23 계약'], ['전세', '1억', '3건 · 최근 3개월 2025.12.01~02.28 계약']] } });
    t(RL[0].s === '2026.08.24~2026.11.23 계약 · 10건' && /2025\.12\.01~2026\.02\.28/.test(RL[1].s), '기간 끝 날에 해 붙이기(해 넘김 포함)', RL); }
  { const ff = [{ id: 'F1', v: '10건', s: '2026.08.24~2026.11.23 계약' }, { id: 'F2', v: '7,500만 원', s: '2026.08.24~2026.11.23 계약 · 10건' }];
    t(AF.fill('최근 3개월 거래 {{F1}}의 가운데값은 {{F2}}이에요.', ff).text === '최근 3개월 거래 10건(2026.08.24~2026.11.23 계약)의 가운데값은 7,500만 원(10건)이에요.', '한 문장 같은 기간 괄호는 한 번만'); }
  /* ⑦ 세금·비용 묶음(5회차 qb10-4 — AI 가 사례별 취득세를 직접 곱함): 사례별 값 = 같은 도구 한 건씩 = 세금 화면 함수(kind-tax acqTaxKind) */
  { const AT = require('../assets/assistant-tools.js'), TX = require('../tax/tax-engine.js'), ADJ = require('../tax/adjusted-areas.js'), E = { T: TX, ADJ, today: '2026-12-27' };
    const r = await AT.TOOLS.acq_tax.run({ price: 16000, kind: 'offi', prices: '10000, 9000' }, E), fx = AF.factsOf('acq_tax', r);
    const one = await AT.TOOLS.acq_tax.run({ price: 9000, kind: 'offi' }, E), scr = TX.acqTaxKind({ kind: 'offi', price: 9000e4 });
    t(r.ok && r.value.by_price.map(x => x.total).join() === '736,460,414' && one.value.total === 414 && Math.round(scr.total / 1e4) === 414 && fx.some(f => f.v === '414만 원' && /9,000만 원/.test(f.t)), '취득세 사례별 = 한 건씩 = 세금 화면(414만)', r.value && r.value.by_price);
    const tt = AF.factsOf('transfer_tax', await AT.TOOLS.transfer_tax.run({ kind: 'land', acqp: 15000, salep: 24000, hold_months: 96, hh: 1, exp: 800 }, E));
    t(tt[0].v === '1,119만 원' && /조건 판 값 2억 4,000만 원/.test(tt[0].t) && !tt[0].s && tt.some(f => f.t === '입력 — 필요경비' && f.v === '800만 원') && tt.some(f => f.t === '양도차익' && f.v === '8,200만 원' && !f.s) && tt.some(f => /비사업용/.test(f.t) && f.v === '1,849만 원'), '양도세 묶음(조건은 결과 이름에, 입력은 따로, 과정 줄은 값만)', tt);
    const cc = AF.factsOf('closing_costs', await AT.TOOLS.closing_costs.run({ side: 'buy', price: 10000, own: 'none', area: 39 }, E));
    t(cc.some(f => f.t === '취득세·부대비용 합계' && f.v === '195만 원') && cc.some(f => f.t === '중개보수' && f.v === '55만 원'), '부대비용 묶음', cc);
    const ck = AF.factsOf('calc_card', { ok: true, value: { head: '상가 3억 원 취득세 등 1,380만 원', nums: [{ k: '취득세', v: '1,200만 원', s: '4%' }] } });
    t(ck[0] && ck[0].v === '1,200만 원' && ck[0].s === '4%', '계산 카드 nums 묶음', ck); }
  t(AF.fill('취득세 {{F1}}가 들어요. {{F1.v}}는 별도.', [{ id: 'F1', v: '644만 원', s: '' }]).text === '취득세 644만 원이 들어요. 644만 원은 별도.', '받침 단위 뒤 조사');
  t(AF.fill('수익률은 {{해당 결과에 facts 번호가 없어 직접 표기: 5.3%}}예요.', []).text === '수익률은 5.3%예요.' && !/\{\{/.test(AF.fill('값은 {{모름}}이에요. 끝.', []).text), 'F번호 아닌 중괄호는 값만 남기거나 문장째 뺌(6회차 s063-1)');
  { const cf = AF.factsOf('acq_tax', { ok: false, why: 'need', value: { cases: [{ houses: 1, total: 198, rate: 0.01 }, { houses: 2, total: 1512, rate: 0.08 }] } });
    t(cf.some(f => f.v === '1,314만 원' && /1주택보다/.test(f.t)), '집 수별 취득세 차이 묶음(6회차 m08-4)', cf); }
  { const pf = AF.factsOf('price_check', { ok: true, value: { kind: 'villa', cmp: { basis: '전용면적 3.3㎡당', mine: 1322, med: 5324, n: 191, diff_pct: -75.2, diff_amt: 4002, period: '최근 3개월 2026.09.13~2026.12.12 계약' }, rows: ['강남구 · 빌라 기간별 거래 수·중간값\n최근 3개월 2026.09.13~12.12 · 191건 직거래 13건 포함 · 5억 4,500만 원 191건 기준 · 5,324만 원 · 8,791만 원'] } });
    t(pf.some(f => /이 매물/.test(f.t) && f.v === '1,322만 원') && pf.some(f => /3\.3㎡당 차이/.test(f.t) && f.v === '4,002만 원') && pf.some(f => /지역 대표값/.test(f.t) && f.v === '5억 4,500만 원' && /2026\.09\.13~2026\.12\.12 계약 · 191건/.test(f.s)), '매물 가격 판단 묶음(매물 3.3㎡당·차이·지역 대표값 — 6회차 s001)', pf); }
  { const ix = require('./fixtures/owner-seq/index.json'), G = require('../assets/guide-core.js'), sido = (ix.sido || []).map(x => ({ id: x.id, name: x.name, short: x.short }));
    t(!G.extract('계산동 아파트 전용 84㎡대 전세 신규 2억 8천 이하', { sgg: [], sido }).sido && G.extract('대전 아파트 30평대 전세', { sgg: [], sido }).sido === '대전광역시', "'84㎡대 전세'는 대전이 아님(6회차 qb04)"); }
  t(AF.fill('양도차익은 **{{F5.v}}**예요. 세금은 **{{F5.v}}**로 봐요.', [{ id: 'F5', v: '7,400만 원', s: '' }]).text === '양도차익은 **7,400만 원**이에요. 세금은 **7,400만 원**으로 봐요.', '굵게 표시 뒤 조사(6회차 LOCAL qb17-5)');
  /* 8회차 l133-1: 3.3㎡당 묶음은 값 앞에 기준을 붙여 거래가 가운데값과 같은 기간 대표값 두 개로 읽히지 않게(앞에 이미 3.3㎡당이면 그대로) */
  { const fx = [{ id: 'F2', t: '비교 기준 전용면적 3.3㎡당 가운데값', v: '1,184만 원', s: '최근 3개월 2026.09.24~2026.12.23 계약 · 42건', basis: '전용면적 3.3㎡당' }, { id: 'F5', t: '최근 3개월 거래가 가운데값', v: '1억 9,952만 원', s: '2026.09.24~2026.12.23 계약 · 42건', basis: '' }];
    t(AF.fill('42건의 같은 기준 가운데값인 {{F2}}보다 높아요.', fx).text === '42건의 같은 기준 가운데값인 전용면적 3.3㎡당 1,184만 원(최근 3개월 2026.09.24~2026.12.23 계약 · 42건)보다 높아요.', '3.3㎡당 묶음 앞에 기준', AF.fill('42건의 같은 기준 가운데값인 {{F2}}보다 높아요.', fx).text);
    t(AF.fill('전용면적 3.3㎡당 가운데값은 {{F2.v}}이고 거래가 가운데값은 {{F5.v}}예요.', fx).text === '전용면적 3.3㎡당 가운데값은 1,184만 원이고 거래가 가운데값은 1억 9,952만 원이에요.', '앞에 3.3㎡당이 있으면 다시 붙이지 않음 · 총액 묶음은 그대로'); }
  console.log(`asst-facts: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
