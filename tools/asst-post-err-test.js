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
  console.log(`asst-post-err: ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exit(1);
})();
