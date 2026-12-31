/* 결과 화면 큰 글씨 검사(tools/page-sweep/fit.js)가 검사를 못 했을 때 통과로 두지 않는지 — 실행: node tools/fit-errors-1231-test.js
   ChatGPT 독립 QA #1007(HOLD): 글자 키우기·재기·되돌리기 오류를 무시해 실패 목록이 비면 '합격'이 되던 것.
   브라우저 없이 page.evaluate 만 흉내 내서 시나리오별로 rec.fails 를 봄. */
process.env.FIT = '1'; process.env.FIT_N = '99'; delete process.env.FIT_SCALES;
const { bigFit, SCALES } = require('./page-sweep/fit.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
/* 흉내 페이지: 함수 이름으로 무엇을 부르는지 앎(SCALE·MEASURE·OPEN·CLOSE, 이름 없는 것은 화면 폭) */
const page = (h = {}) => { let calls = { SCALE: 0, MEASURE: 0 }; return { calls, evaluate: async (fn, arg) => {
  const nm = fn.name || '';
  if (nm === 'SCALE') { const i = calls.SCALE++; if (h.scale) return h.scale(arg, i); return arg === 1 ? { n: 50, left: 0 } : { n: 50, ratio: arg }; }
  if (nm === 'MEASURE') { const i = calls.MEASURE++; if (h.measure) return h.measure(arg, i); return { fails: [], warns: [] }; }
  if (nm === 'OPEN') { if (h.open) return h.open(); return 0; }
  if (nm === 'CLOSE') return true;
  if (h.width) return h.width(); return 360;
} }; };
const reject = m => { throw new Error(m); };
let tagN = 0;
const go = async (h, w = 360) => { const p = page(h), rec = { fails: [] }; await bigFit(p, w, rec, 'qa' + (tagN++)); return { rec, p }; };
const cnt = rec => rec.fails.length, cntBad = rec => rec.fails.filter(s => /검사 못 함/.test(s)).length;
(async () => {
  ok(SCALES.join(',') === '1.3,1.6', '기본 배율 130·160% — ' + SCALES);
  /* 1) 정상 측정: 실패 0 · 두 배율 모두 잼 */
  { const { rec, p } = await go({}); ok(cnt(rec) === 0 && p.calls.MEASURE === 2 && rec.fit.filter(x => x.ok).length === 2, '정상: 실패 0·측정 2 — ' + JSON.stringify(rec)); }
  /* 2) 실제 화면 실패 반환: 배율마다 1건 = 2건 */
  { const { rec } = await go({ measure: () => ({ fails: [{ t: '① 칸이 화면 밖', el: 'table.vs', txt: '26억', right: 397, W: 360 }], warns: [] }) }); ok(cnt(rec) === 2 && cntBad(rec) === 0, '화면 실패 2건 — ' + JSON.stringify(rec.fails)); }
  /* 3) 재기(MEASURE) 두 번 오류 → 검사 못 함 2건 */
  { const { rec } = await go({ measure: () => reject('measurement rejected') }); ok(cntBad(rec) === 2, '재기 오류 2번 → 2건 — ' + JSON.stringify(rec.fails)); }
  /* 4) 글자 키우기(SCALE) 두 번 오류 → 2건 이상(되돌리기도 오류면 더) */
  { const { rec } = await go({ scale: (sc) => sc === 1 ? { n: 50, left: 0 } : reject('scale rejected') }); ok(cntBad(rec) === 2, '키우기 오류 2번 → 2건 — ' + JSON.stringify(rec.fails)); }
  /* 5) 되돌리기 오류 → 1건 */
  { const { rec } = await go({ scale: (sc) => sc === 1 ? reject('restore rejected') : { n: 50, ratio: sc } }); ok(cntBad(rec) === 1 && /되돌리기/.test(rec.fails[0]), '되돌리기 오류 → 1건 — ' + JSON.stringify(rec.fails)); }
  /* 5b) 되돌렸는데 남은 요소가 있음 → 1건 */
  { const { rec } = await go({ scale: (sc) => sc === 1 ? { n: 50, left: 3 } : { n: 50, ratio: sc } }); ok(cntBad(rec) === 1, '되돌리기 남음 → 1건 — ' + JSON.stringify(rec.fails)); }
  /* 6) 재기 한 번만 오류 → 1건(다른 배율은 정상 측정) */
  { const { rec } = await go({ measure: (W, i) => i === 0 ? reject('once') : { fails: [], warns: [] } }); ok(cntBad(rec) === 1 && rec.fit.filter(x => x.ok).length === 1, '재기 오류 1번 → 1건 — ' + JSON.stringify(rec)); }
  /* 7) 배율이 안 먹음(바뀐 요소 0 · 배율 1) → 배율마다 1건 · 재지 않음 */
  { const { rec, p } = await go({ scale: (sc) => sc === 1 ? { n: 50, left: 0 } : { n: 0, ratio: 1 } }); ok(cntBad(rec) === 2 && p.calls.MEASURE === 0, '배율 안 먹음 → 2건·측정 0 — ' + JSON.stringify(rec.fails)); }
  /* 8) 재기 결과가 이상한 모양 → 검사 못 함 */
  { const { rec } = await go({ measure: () => null }); ok(cntBad(rec) === 2, '재기 결과 없음 → 2건 — ' + JSON.stringify(rec.fails)); }
  /* 9) 재기 안에서 ④ 검사 오류 → 검사 못 함 */
  { const { rec } = await go({ measure: () => ({ fails: [{ t: '④ 검사 오류', el: '', txt: 'x is null' }], warns: [] }) }); ok(cntBad(rec) === 2, '④ → 검사 못 함 2건 — ' + JSON.stringify(rec.fails)); }
  /* 10) 화면 폭을 못 읽음 → 1건 · 재지 않음 */
  { const { rec, p } = await go({ width: () => reject('closed') }); ok(cntBad(rec) === 1 && p.calls.MEASURE === 0, '폭 오류 → 1건 — ' + JSON.stringify(rec.fails)); }
  /* 11) PC 폭(1280)은 건너뜀 · 끄면 아무것도 안 함 */
  { const { rec, p } = await go({}, 1280); ok(cnt(rec) === 0 && p.calls.SCALE === 0, 'PC 폭은 안 봄'); }
  console.log(`fit-errors-1231: ${pass} 통과 · ${fail} 실패`);
  process.exitCode = fail ? 1 : 0;
})();
