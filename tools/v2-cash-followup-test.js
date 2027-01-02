/* v2 '전세 끼고 사면 얼마?' → '취득세까지 포함하면?' 이어 묻기 구조 시험(독립 판정 12/25 07:33 — 6차 재확인 J4#3·M3-10-apt#3)
   ① closing_costs: jeonse(승계 전세)를 주면 도구가 gap·cash_with_acq·cash_with_all 을 계산(AI 가 더하지 않게) — 값 = 매매가 − 전세 + 취득세 항목
   ② closing_costs·acq_tax: area(전용㎡)를 주면 85㎡ 초과 여부를 그 값으로(142.1㎡ → 농어촌특별세 포함, 84.9㎡ → 없음) · 사용자가 over85 를 말하면 그 값
   ③ 직전 답 자료(ctx): 후보 3곳 부대비용 + 검색 + 거래 조회 5개 결과도 빠지지 않고 cash 값이 남음
   ④ budget_search 매매 후보 전세 조회: 시·군·구 개수로 자르지 않음(12곳) · 못 불러온 구 fail · 시간 안에 못 온 구 pending(자료 없음과 구분)
   실행: node tools/v2-cash-followup-test.js */
'use strict';
const AT = require('../assets/assistant-tools.js'), T = require('../tax/tax-engine.js'), L = require('../assets/loan-core.js'), C = require('../assets/closing-core.js');
const ADJ = require('../tax/adjusted-areas.js'), V2 = require('../assets/assistant-v2.js'), BS = require('../assets/asst-budget-search.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 700) : ''); } else console.log('✓ ' + k); };
const E = { L, T, ADJ, today: '2026-12-25' };
const call = (tool, args) => AT.run({ id: 'x', tool, args }, E);

(async () => {
  /* ① 전세 끼고 필요한 현금 */
  const a = await call('closing_costs', { price: 60800, own: 'none', code: '27260', area: 84.9, jeonse: 30250, apt: '가상단지A' });
  const acq = a.ok && a.value.items.find(x => x.name === '취득세');
  check('① closing_costs jeonse: gap = 매매가 − 전세(30,550만)', a.ok && a.value.cash && a.value.cash.gap === 30550, a.value);
  check('① cash_with_acq = gap + 취득세 항목(도구 계산)', a.ok && acq && a.value.cash.cash_with_acq === 30550 + Math.round(acq.won / 1e4) && a.value.acq_total === Math.round(acq.won / 1e4), a.value && a.value.cash);
  check('① cash_with_all = gap + 부대비용 전체', a.ok && a.value.cash.cash_with_all === 30550 + a.value.total, a.value && a.value.cash);
  check('① basis 첫 줄에 단지 이름·차액·취득세 포함 금액', a.ok && /가상단지A 매매가 6억 800만 원 − 전세 3억 250만 원 = 3억 550만 원/.test(a.basis[0]) && /\+ 취득세/.test(a.basis[0]), a.basis && a.basis[0]);
  const a0 = await call('closing_costs', { price: 60800, own: 'none', code: '27260' });
  check('① jeonse 없으면 cash 없음(기존 결과 그대로)', a0.ok && !a0.value.cash && a0.value.total === a.value.total, a0.value && a0.value.total);
  const aBad = await call('closing_costs', { price: 30000, own: 'none', jeonse: 35000 });
  check('① 전세가 매매가 이상이면 cash 를 만들지 않음', aBad.ok && !aBad.value.cash, aBad.value && aBad.value.cash);
  const aNeed = await call('closing_costs', { price: 60800, area: 84.9, jeonse: 30250 });
  /* 대표 12/26('전세 끼고 사면 얼마 필요해?'에 숫자 없이 끝나던 것): 전세 끼고 사는 현금은 되묻기로 끝내지 않고 무주택 가정을 밝혀 계산 + 집이 있을 때 취득세를 함께 */
  check('① 집 수(own)가 없으면 무주택 가정을 밝히고 계산 + 집 있을 때 취득세', aNeed.ok && aNeed.value.own_assumed && aNeed.value.acq_if_have_home && /무주택으로 보고/.test((aNeed.assume || [])[0] || ''), aNeed);

  /* ② 전용면적 → 85㎡ 초과 */
  const big = await call('acq_tax', { price: 78900, houses: 1, area: 142.1 }), small = await call('acq_tax', { price: 78900, houses: 1, area: 84.9 }), said = await call('acq_tax', { price: 78900, houses: 1, area: 142.1, over85: 'n' });
  const ref = await call('acq_tax', { price: 78900, houses: 1, over85: 'y' }), ref0 = await call('acq_tax', { price: 78900, houses: 1, over85: 'n' });
  check('② acq_tax area 142.1 → 85㎡ 초과 계산(= over85 y)', big.ok && big.value.total === ref.value.total && big.value.total > ref0.value.total, [big.value && big.value.total, ref.value.total, ref0.value.total]);
  check('② acq_tax area 84.9 → 85㎡ 이하(= over85 n)', small.ok && small.value.total === ref0.value.total, small.value && small.value.total);
  check('② 사용자가 over85 를 말하면 그 값', said.ok && said.value.total === ref0.value.total, said.value && said.value.total);
  check('② 계산표 입력 줄도 면적 기준(142.1㎡ → 예)', big.ok && big.value.calcView && big.value.calcView.inputs.some(x => /85㎡ 초과/.test(x.label) && x.value === '예'), big.value && big.value.calcView && big.value.calcView.inputs);
  const cb = await call('closing_costs', { price: 78900, own: 'none', area: 142.1 }), cy = await call('closing_costs', { price: 78900, own: 'none', over85: 'y' });
  check('② closing_costs area 142.1 = over85 y 결과', cb.ok && cb.value.total === cy.value.total && cb.value.input.large === true, [cb.value && cb.value.total, cy.value && cy.value.total]);

  /* ③ ctx 에 후보 3곳 cash 가 모두 남음 — v2 handle 을 가짜 AI 로 */
  const calls = [['budget_search', null], ['recent_trades', null], ['closing_costs', { price: 60800, own: 'none', area: 84.9, jeonse: 30250, apt: '가상A' }], ['closing_costs', { price: 59500, own: 'none', area: 85, jeonse: 33500, apt: '가상B' }], ['closing_costs', { price: 55700, own: 'none', area: 84.9, jeonse: 31000, apt: '가상C' }]];
  const TL = { TOOLS: Object.assign({}, AT.TOOLS, { budget_search: { args: {}, run: () => ({ ok: true, value: { head: '후보', items: [{ apt: '가상A', area: 84.9, price: 60800, jeonse_med: 30250, gap_real: 30550 }] } }) }, recent_trades: { args: {}, run: () => ({ ok: true, value: { head: '거래', price: 55700 } }) } }), NAMES: AT.NAMES,
    run: (c, E2) => TL.TOOLS[c.tool].args && Object.keys(TL.TOOLS[c.tool].args).length ? AT.run(c, E2) : Promise.resolve(TL.TOOLS[c.tool].run(c.args, E2)) };
  let sent = [];
  const gw = { chat: async (req, run) => { sent.push(req); const results = []; if (sent.length === 1) for (const [t, a2] of calls) { const r = await run(t, a2 || {}); results.push({ tool: t, args: a2 || {}, r }); } return { ok: true, text: sent.length === 1 ? '후보 세 곳의 필요한 현금을 정리했어요.' : '이어서 답해요.', results: sent.length === 1 ? results : [] }; } };
  const A = V2.create({ gw, E, TL });
  const r1 = await A.handle('지금 집은 없어요. 전세 끼고 사면 얼마 필요해?', null, { turns: [] });
  await A.handle('취득세까지 포함하면?', null, { turns: [{ r: 'u', t: '전세 끼고 사면 얼마 필요해?' }, { r: 'b', t: r1.msgs[0].hy.t }] });
  const ctx = sent[1] && sent[1].ctx || '';
  check('③ 다음 턴 ctx 에 후보 3곳 closing_costs 가 모두(4개로 자르던 것)', (ctx.match(/closing_costs/g) || []).length >= 3, ctx.slice(0, 600));
  check('③ ctx 에 가상C 의 cash_with_acq 값', /가상C[^\n]*cash_with_acq/.test(ctx), ctx.split('\n').filter(l => /가상C/.test(l)));

  /* ④ budget_search 매매 후보 전세 조회 — 시·군·구 개수 제한 없음 · fail · pending */
  const codes = Array.from({ length: 12 }, (_, i) => String(11110 + i * 10));
  const top = codes.map((c, i) => ({ code: c, dong: '가동', apt: '단지' + i, jibun: '', band: '84', price: 50000 + i }));
  /* 실제 run 을 부르려면 단지 파일이 필요 — 여기서는 불러오기 함수와 같은 흐름(loadRentAll)을 run 밖에서 확인할 수 없어 소스 확인 + 가짜 loadNR 로 시간 안/밖 */
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'assets', 'asst-budget-search.js'), 'utf8');
  check('④ 매매 후보 전세 조회에 시·군·구 개수 자르기(slice) 없음', !/new Set\(top\.map\(r => r\.code\)\)\]\.slice\(/.test(src) && !/gus\.slice\(0, MAXGU\)/.test(src));
  check('④ 후보별 jeonse_status(ok·one·renew_only·none·nounit·fail·pending)를 결과에 넣음', /jeonse_status: deal === 'sale' && r\.jst/.test(src) && /r\.jst = 'pending'/.test(src) && /r\.jst = 'fail'/.test(src));
  if (BS.loadRentAll) {
    let asked = 0; const E3 = { loadNR: (f, g) => { asked++; return g === codes[3] ? Promise.reject(new Error('x')) : g === codes[11] ? new Promise(res => setTimeout(() => res({ units: [] }), 400)) : Promise.resolve({ units: [], to: '202612' }); } };
    const LR = await BS.loadRentAll(E3, codes, 200);
    check('④ 12개 시·군·구를 모두 요청(자르지 않음)', asked === 12, asked);
    check('④ 못 불러온 구는 null(fail) · 시간 밖은 pending', LR.docs[codes[3]] === null && LR.pending.indexOf(codes[11]) >= 0 && LR.docs[codes[0]] && Object.keys(LR.docs).length === 11, { pend: LR.pending, keys: Object.keys(LR.docs).length });
  } else check('④ loadRentAll 공개(API)', false);
  /* ⑤ 집 수를 말하지 않았으면 AI 가 넣은 집 수를 쓰지 않음 → 취득세 1·2·3주택 / 부대비용 없음·1채·2채 이상 경우별 · 말했으면 그 값 */
  { const seen = []; const TLh = { NAMES: AT.NAMES, TOOLS: AT.TOOLS, run: async (c, E2) => { if (c.id !== 'v2c') seen.push(Object.assign({ tool: c.tool }, c.args)); return AT.run(c, E2); } };
    const go = async (q, calls) => { seen.length = 0; const out = []; const gw2 = { chat: async (req, run) => { for (const [t, a2] of calls) out.push({ tool: t, args: a2, r: await run(t, a2) }); return { ok: true, text: '정리했어요.', results: out }; } };
      await V2.create({ gw: gw2, E, TL: TLh }).handle(q, null, { turns: [] }); return out; };
    const o1 = await go('전세 끼고 사면 취득세까지 얼마?', [['acq_tax', { price: 60800, houses: 1 }], ['closing_costs', { price: 60800, own: 'none', jeonse: 30250, apt: '가상A' }]]);
    check('⑤ 집 수 말 안 함: acq_tax 는 경우별(1·2·3주택) 되묻기', !o1[0].r.ok && o1[0].r.why === 'need' && o1[0].r.value && o1[0].r.value.cases.length === 3, o1[0].r);
    check('⑤ 집 수 말 안 함: closing_costs 는 없음·1채·2채 이상 경우별(cash_with_acq 포함) 되묻기', !o1[1].r.ok && o1[1].r.value && o1[1].r.value.cases.length === 3 && o1[1].r.value.cases.every(x => x.cash_with_acq > 30550), o1[1].r);
    const o2 = await go('무주택이에요. 전세 끼고 사면 취득세까지 얼마?', [['acq_tax', { price: 60800, houses: 1 }], ['closing_costs', { price: 60800, own: 'none', jeonse: 30250 }]]);
    check('⑤ 무주택이라고 말함: 그 값으로 계산', o2[0].r.ok && o2[1].r.ok && o2[1].r.value.cash.gap === 30550, [o2[0].r.why, o2[1].r.why]);
    const o3 = await go('취득세까지 포함하면? 2주택이 돼', [['acq_tax', { price: 37400, houses: 2, gu: '노원구' }]]);
    check('⑥ gu 만 온 취득세(노원구 2주택) → 코드 채움(11350) · 8% 중과 3,142만 원', seen[0] && seen[0].code === '11350' && o3[0].r.ok && o3[0].r.value.total === 3142, { seen, total: o3[0].r.value && o3[0].r.value.total });
    const o4 = await go('대구 중구 아파트 2주택 취득세', [['acq_tax', { price: 37400, houses: 2, gu: '중구' }]]);
    check('⑥ 같은 이름 구(중구)는 질문의 시·도(대구)로 가림', seen[0] && String(seen[0].code || '').slice(0, 2) === '27', seen);
    const o5 = await go('중구 아파트 2주택 취득세', [['acq_tax', { price: 37400, houses: 2, gu: '중구' }]]);
    check('⑥ 시·도를 모르는 중구는 코드를 지어 넣지 않음', seen[0] && !seen[0].code, seen); void o4; void o5; }
  /* ⑦ 독립 QA 08시: 빌라·오피스텔·단독/다가구·월세 경로(MAXGU_R 5)도 자르지 않음 · 시간 밖 남은 묶음은 한꺼번에가 아니라 6곳씩 차례로 */
  check('⑦ 비아파트 전월세 경로에 5개 구 자르기(MAXGU_R·codes.slice) 없음', !/MAXGU_R/.test(src) && !/codes = codes\.slice\(0,/.test(src));
  if (BS.loadRentAll) { const c14 = Array.from({ length: 14 }, (_, i) => String(41110 + i * 10)); let live = 0, peak = 0; const fs2 = [];
    const E4 = { loadNR: (f, g) => { fs2.push(f); live++; peak = Math.max(peak, live); return new Promise(res => setTimeout(() => { live--; res({ units: [] }); }, 30)); } };
    const LR4 = await BS.loadRentAll(E4, c14, 1, 'rent/v'); await new Promise(r => setTimeout(r, 300));
    check('⑦ 종류별 파일(rent/v)로 요청 · 시간 밖 구는 pending · 뒤에서 14곳 모두 요청하되 동시에는 6곳까지', fs2.every(f => f === 'rent/v') && LR4.pending.length > 0 && fs2.length >= 14 && peak <= 6, { n: fs2.length, peak, pend: LR4.pending.length }); }
  /* ⑧ 독립 검증 08:33 V-G4#2: 갭 순위는 도구가 — 대표값(신규 2건 이상) 있는 후보만, 사례 1건 제외 · 다음 턴 ctx 에 순위 */
  check('⑧ budget_search 가 gap_rank(대표값 있는 후보만 순위·제외 수) 를 돌려줌', /gap_rank: gapRank/.test(src) && /r\.jeon && r\.jeon\.v != null/.test(src) && /one_case_n/.test(src));
  { const TLg = { TOOLS: Object.assign({}, AT.TOOLS, { budget_search: { args: {}, run: () => ({ ok: true, value: { head: '서울 갭', items: [{ apt: 'A', price: 41000 }], gap_rank: { ranked_n: 12, of: 30, total_found: 221, one_case_n: 5, none_n: 13, top: [{ apt: '가상갭최소', area: 44, price: 41000, jeonse_med: 36500, jeonse_n: 2, gap_real: 4500 }] } } }) } }), NAMES: AT.NAMES, run: c => Promise.resolve(TLg.TOOLS[c.tool].run(c.args)) };
    const sentG = []; const gwG = { chat: async (req, run) => { sentG.push(req); const results = []; if (sentG.length === 1) results.push({ tool: 'budget_search', args: {}, r: await run('budget_search', { max: 60000 }) }); return { ok: true, text: '30곳이에요.', results }; } };
    const AG = V2.create({ gw: gwG, E, TL: TLg }); const g1 = await AG.handle('서울 6억 이하 갭 작은 곳 30곳', null, { turns: [] });
    await AG.handle('그중 전세 끼고 제일 적게 드는 곳은?', null, { turns: [{ r: 'u', t: '서울 6억 이하 갭 작은 곳 30곳' }, { r: 'b', t: g1.msgs[0].hy.t }] });
    check('⑧ 다음 턴 ctx 에 갭 순위(ranked_n·of·가상갭최소 gap_real)', /갭 순위[^\n]*"ranked_n":12[^\n]*"of":30[^\n]*가상갭최소[^\n]*"gap_real":4500/.test(sentG[1].ctx || ''), (sentG[1].ctx || '').slice(0, 400)); }
  /* ⑨ 8차 운영 V-I2: 같은 평형 전세 계약이 3억·18억처럼 크게 엇갈리면 대표값이 아니라 참고용(뒤로) + 안내 */
  check('⑨ 전세 계약 금액이 2.5배 넘게 엇갈리면 mixed → thin(참고용) · 안내 문장 · 결과 칸', /deps\[deps\.length - 1\] \/ deps\[0\] > 2\.5/.test(src) && /thin: cons\.length < 2 \|\| mixed/.test(src) && /대표값으로 보지 않고 '참고용'/.test(src) && /mixed: r\.mixed \? \[r\.lo, r\.hi\]/.test(src));
  void top;
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
