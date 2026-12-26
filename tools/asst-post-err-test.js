/* 답 다듬기 오류가 나도 AI 답을 살림(12/26 — 광주 북구·노원구 다가구 질문이 'AI 연결이 잠시 원활하지 않아'로 연속 끝나던 것): node tools/asst-post-err-test.js
   서버 답은 정상인데 화면 쪽 표·조건표 만들기에서 예외가 나면 → AI 글은 그대로 보여 주고 trace.postErr 에 원인을 남김 */
const R = require('./assistant-eval/run.js'), HYB = require('../assets/assistant-hybrid.js');
let ok = 0, bad = 0; const check = (n, c, x) => { if (c) ok++; else { bad++; console.log('✗', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
(async () => {
  const E = Object.assign(R.envOf(), { rules: R.rulesOf() });
  const bomb = { get head() { throw new Error('가짜 오류'); } };
  const gw = { cfg: { on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678' }, adapter: () => ({ ready: () => true }), state: { srvLive: true, live: true },
    chat: async () => ({ ok: true, text: '노원구 다가구 총수익률 가운데값은 연 4.1%예요.', results: [{ tool: 'region_lease', args: { kind: 'house', region: '노원구' }, r: { ok: true, value: bomb, assume: '임대 가능 비율 80% 가정' } }], won: 3, rounds: 2 }) };
  const H = HYB.create({ gw, E });
  let o = null; try { o = await H.handle('노원구 다가구 수익률 어때?', null, { live: true, first: 1, turns: [], users: [], noPre: 1 }); } catch (e) { o = { err: String(e) }; }
  const hy = o && o.msgs ? o.msgs[o.msgs.length - 1].hy : null;
  check('예외가 나도 장애 안내(fallback)로 바꾸지 않음', o && !o.fallback && !o.err, o);
  check('AI 글 그대로', hy && /연 4\.1%/.test(hy.t || ''), hy);
  check('원인 기록(trace.postErr)', o && o.trace && /가짜 오류/.test(o.trace.postErr || ''), o && o.trace);
  /* 굵은 글씨 안 숫자 뒤 '**'는 닫는 표시(특별공급 경쟁률 '**A31** 0.05:1'에 '＊＊'가 남던 것) · 가린 지번 '7**'은 그대로 */
  const A = require('../assets/answer-render.js'), e = x => String(x);
  check("'**A31** 0.05:1, **A34**' 굵은 글씨로", A.md('- **고덕엘리스트 A31** 0.05:1, **A34** 0.08:1', e) === '<ul><li><b>고덕엘리스트 A31</b> 0.05:1, <b>A34</b> 0.08:1</li></ul>', A.md('- **고덕엘리스트 A31** 0.05:1, **A34** 0.08:1', e));
  check("'**7.88:1**, **0.05:1**' 굵은 글씨로", !/＊/.test(A.md('경쟁률은 **7.88:1**, **0.05:1**이에요', e)));
  check("가린 지번 '구로동 7**'은 전각 별표", /7＊＊/.test(A.md('구로동 7** 1.4억', e)) && /<b>구로동 7＊＊<\/b>/.test(A.md('**구로동 7**** 1.4억', e)));
  /* 빌라 질문에 비주거 담보대출 도구(comm_loan)를 부르면 막음(12/26 '강서 가양 빌라'에 '오피스텔 담보대출 일반 범위' 카드) — 상가 질문은 그대로 */
  const gw2 = q => ({ cfg: gw.cfg, adapter: gw.adapter, state: gw.state, chat: async (req, cb) => { const r = await cb('comm_loan', { price: 30000, kind: 'offi' }); return { ok: true, text: '답', results: [{ tool: 'comm_loan', args: { price: 30000, kind: 'offi' }, r }], won: 1, rounds: 1 }; } });
  for (const [q, blocked] of [['강서구 가양동 빌라 3억이면 대출 얼마 나와?', true], ['강남 상가 3억 대출 얼마 나와?', false]]) {
    const o2 = await HYB.create({ gw: gw2(q), E }).handle(q, null, { live: true, first: 1, turns: [], users: [], noPre: 1 }).catch(e => ({ err: String(e) }));
    const rr = o2 && o2.trace && Array.isArray(o2.trace.res) ? o2.trace.res.find(x => x.tool === 'comm_loan') : null;
    check(`${q} → ${blocked ? '비주거 대출 도구 막음' : '그대로'}`, rr && (blocked ? rr.r.why === 'wrong_kind' : rr.r.why !== 'wrong_kind'), rr && rr.r);
  }
  /* 12/26 연속 대화: 가격 하한 0·1은 빼고 부름 · 하한은 이번 말 금액 이하면 통과 */
  { const G = require('../assets/guide-core.js'), T0 = ['광주광역시 오피스텔 2억으로 살 수 있는 곳 추천해줘'];
    const g1 = HYB.groundArgs('nonres_rank', { kind: 'offi', region: '광주광역시', price_min: 1, price_max: 20000 }, T0, [], { G });
    check('하한 1 → 빼고 부름(되묻지 않음)', !g1.miss.length && g1.args.price_min == null && g1.args.price_max === 20000, g1);
    const g2 = HYB.groundArgs('nonres_rank', { kind: 'offi', region: '광주광역시', price_min: 15000, price_max: 20000 }, T0, [], { G });
    check('하한 1억 5천(이번 말 2억 이하) → 통과', !g2.miss.length, g2); }
  /* 12/26 남은 5건: 땅 질문의 다가구 표 막기 · 평당↔㎡당 단위 바꾸기 · 토지 양도세 규칙 안내 → 매도가별 계산 */
  const gw3 = calls => ({ cfg: gw.cfg, adapter: gw.adapter, state: gw.state, chat: async (req, cb) => { const results = []; for (const [n, a] of calls) results.push({ tool: n, args: a, r: await cb(n, a) }); return { ok: true, text: '답', results, won: 1, rounds: 1 }; } });
  const run3 = async (q, calls, turns) => { const o = await HYB.create({ gw: gw3(calls), E }).handle(q, null, { live: true, first: 1, turns: turns || [], users: [], noPre: 1 }).catch(e => ({ err: String(e) })); return (o && o.trace && o.trace.res) || []; };
  { const r = await run3('평당 30만 원이면 싼 거야?', [['region_lease', { kind: 'house', region: '강원 고성군' }], ['calc_card', { q: '평당 30만 원을 3.3㎡당 30만 원으로 보면 ㎡당 얼마인지 계산해줘' }]], [{ r: 'u', t: '고성 땅 시세 알려줘' }, { r: 'b', t: '강원 고성군 땅(대)…' }, { r: 'u', t: '강원' }]);
    const rl = r.find(x => x.tool === 'region_lease'), cc = r.find(x => x.tool === 'calc_card');
    check('땅 질문의 다가구 수익률 표(region_lease house) 막음', rl && rl.r.why === 'wrong_kind', rl && rl.r);
    check("평당 30만 원 → ㎡당 약 9만 원(계산 카드 없이 값만)", cc && cc.r.ok && /㎡당 약 9만 원/.test(cc.r.value.head) && !cc.r.value.calcView, cc && cc.r); }
  { const r = await run3('오년 보유하면 양도세는? 이억에 샀어', [['rule_info', { q: '양평 토지 2억에 사서 5년 보유 후 팔면 양도세는?' }]], [{ r: 'u', t: '양평 토지 평당 얼마야?' }, { r: 'b', t: '양평군 땅…' }]);
    const tt = r.find(x => x.tool === 'transfer_tax' || x.tool === 'rule_info');
    check('토지 양도세(판 값 모름) → 매도가별 계산 3가지', tt && tt.r && tt.r.value && Array.isArray(tt.r.value.cases) && tt.r.value.cases.length === 3 && tt.r.value.cases[0].salep === 24000, tt && tt.r);
    /* 국세청 기준 손계산(소득세법 제95조 장특 5년 10% · 제103조 기본공제 250만 · 제104조 기본세율/비사업용 +10%p · 지방소득세 10%): 필요경비 추정 1,118만
       2.4억: 차익 2,882만 → 과표 2,343.8만 × 15% − 126만 = 225.6만 × 1.1 = 248만 / 비사업용 25% → 506만 · 3억: 1,411만 / 2,263만 · 4억: 4,806만 / 6,647만 */
    const cs = tt && tt.r && tt.r.value && tt.r.value.cases || [], mw = v => Math.round(v);
    check('토지 양도세 숫자 = 국세청 기준 손계산(사업용 248·1,411·4,806만 / 비사업용 506·2,263·6,647만)', cs.length === 3 && [248, 1411, 4806].every((v, i) => Math.abs(mw(cs[i].tax) - v) <= 1) && [506, 2263, 6647].every((v, i) => Math.abs(mw(cs[i].taxNb) - v) <= 1), cs);
    check('계산 기준 한 줄(장특 10%·기본공제 250만·지방소득세 포함)', /장기보유특별공제 10%/.test(tt.r.value.cond_note || '') && /기본공제 250만/.test(tt.r.value.cond_note) && /지방소득세/.test(tt.r.value.cond_note), tt.r.value.cond_note);
    /* 필요경비 없이 손계산(메인 12/26 재검증): 2.4억 차익 4,000만 × 0.9 − 250 = 3,350만 × 15% − 126 = 376.5만 × 1.1 = 414만 / 비사업용 25% → 783만 · 3억 1,676 / 2,639만 · 4억 5,226 / 7,179만 */
    check('필요경비 0원이면 손계산(414·1,676·5,226만 / 783·2,639·7,179만)', [414, 1676, 5226].every((v, i) => Math.abs(mw(cs[i].tax0) - v) <= 1) && [783, 2639, 7179].every((v, i) => Math.abs(mw(cs[i].taxNb0) - v) <= 1), cs.map(c => [c.tax0, c.taxNb0]));
    { const en = String(tt.r.value.exp_note || ''); check('답에 필요경비 가정을 숫자로(취득세 920만·중개보수 198만·합계 1,118만 + 경비 없이 414만)', /취득세 920만/.test(en) && /198만/.test(en) && /1,118만/.test(en) && /414만/.test(en), en); }
    check('놓치기 쉬운 조건(비사업용·농지 자경 감면) 안내', /비사업용/.test(tt.r.value.watch_note || '') && /8년 이상 직접 경작/.test(tt.r.value.watch_note), tt.r.value.watch_note); }
  { const G = require('../assets/guide-core.js'), t = ['오년 보유하면 양도세는? 이억에 샀어', '양평 토지 평당 얼마야?'];
    const g = HYB.groundArgs('transfer_tax', { acqp: 20000, salep: 30000, hh: 1, kind: 'land', hold_months: 60, exp_unknown: 'y' }, t, [], { G, utexts: t });
    check("'오년 보유' → 보유 60개월(한글 숫자) · 판 값만 묻기", g.args.hold_months === 60 && g.miss.join() === 'salep', g); }
  console.log(`asst-post-err: ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exit(1);
})();
