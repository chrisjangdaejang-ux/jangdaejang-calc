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
  console.log(`asst-post-err: ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exit(1);
})();
