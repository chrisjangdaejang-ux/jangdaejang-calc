/* 결과 화면 큰 글씨 검사(tools/page-sweep/fit.js)가 검사를 못 했을 때 통과로 두지 않는지 — 실행: node tools/fit-errors-1231-test.js
   ChatGPT 독립 QA #1007(HOLD): 글자 키우기·재기·되돌리기 오류를 무시해 실패 목록이 비면 '합격'이 되던 것.
   브라우저 없이 page.evaluate 만 흉내 내서 시나리오별로 rec.fails 를 봄. */
process.env.FIT = '1'; process.env.FIT_N = '99'; delete process.env.FIT_SCALES;
const { bigFit, SCALES } = require('./page-sweep/fit.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
/* 흉내 페이지: 함수 이름으로 무엇을 부르는지 앎(SCALE·MEASURE·OPEN·CLOSE, 이름 없는 것은 화면 폭) */
const page = (h = {}) => { let calls = { SCALE: 0, MEASURE: 0 }; return { calls, evaluate: async (fn, arg) => {
  const nm = fn.name || '';
  if (nm === 'SCALE') { const i = calls.SCALE++; if (h.scale) return h.scale(arg, i); return arg === 1 ? { n: 50, left: 0 } : { n: 50, off: 0, ratio: arg }; }
  if (nm === 'DONE') { if (h.done) return h.done(); return { left: 0 }; }
  if (nm === 'APPLY') { if (h.apply) return h.apply(arg); return { n: 50, fresh: 0, off: 0, ratio: arg }; }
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
  { const { rec } = await go({ scale: (sc) => sc === 1 ? reject('restore rejected') : { n: 50, off: 0, ratio: sc } }); ok(cntBad(rec) === 1 && /되돌리기/.test(rec.fails[0]), '되돌리기 오류 → 1건 — ' + JSON.stringify(rec.fails)); }
  /* 5b) 되돌렸는데 남은 요소가 있음 → 1건 */
  { const { rec } = await go({ scale: (sc) => sc === 1 ? { n: 50 } : { n: 50, off: 0, ratio: sc }, done: () => ({ left: 3, ex: 'a.brand 0/17px' }) }); ok(cntBad(rec) === 1, '되돌리기 남음 → 1건 — ' + JSON.stringify(rec.fails)); }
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
  /* 7b) 일부 글자만 배율이 안 먹음(off) → 배율마다 1건 · 재지 않음 */
  { const { rec, p } = await go({ scale: (sc) => sc === 1 ? { n: 50, left: 0 } : { n: 50, off: 1, ex: 'small.basis 13/16.9px', ratio: 0 } }); ok(cntBad(rec) === 2 && p.calls.MEASURE === 0 && /basis/.test(rec.fails[0]), '일부 글자 안 커짐 → 2건 — ' + JSON.stringify(rec.fails)); }
  /* 5c) 되돌린 뒤 확인 자체가 오류 → 1건 */
  { const { rec } = await go({ done: () => reject('done rejected') }); ok(cntBad(rec) === 1 && /되돌리기 확인/.test(rec.fails[0]), '되돌리기 확인 오류 → 1건 — ' + JSON.stringify(rec.fails)); }
  /* 7c) 다시 그린 뒤 새 글자가 안 커짐 → 배율마다 1건 · 재지 않음 */
  { const { rec, p } = await go({ apply: () => ({ n: 50, fresh: 3, off: 3, ex: 'text 12.5/16.3px' }) }); ok(cntBad(rec) === 2 && p.calls.MEASURE === 0 && /다시 그린/.test(rec.fails[0]), '다시 그린 글자 안 커짐 → 2건 — ' + JSON.stringify(rec.fails)); }
  /* 12) 실제 브라우저: CSS '!important' 로 고정된 글자(매물 확인 .basis 13px 같은)도 130·160% 로 커지고, 끝나면 인라인 값·우선순위까지 원래대로 */
  let pw = null; try { pw = require('playwright'); } catch (e) {}
  if (pw) {
    const br = await pw.chromium.launch(), pg = await br.newPage({ viewport: { width: 360, height: 700 } });
    await pg.setContent('<style>body{font-size:16px}.basis{font-size:13px!important}</style><p>보통 글</p><small class="basis">근거 글</small><span id="inl" style="font-size:11px !important">인라인 글</span><details><summary>접힘</summary><b>속 글</b></details>');
    const seen = []; const real = pg.evaluate.bind(pg);
    const spy = { evaluate: async (fn, arg) => { const r = await real(fn, arg); if (fn.name === 'MEASURE') seen.push(await real(() => [parseFloat(getComputedStyle(document.querySelector('.basis')).fontSize), parseFloat(getComputedStyle(document.getElementById('inl')).fontSize), document.querySelector('details').open])); return r; } };
    const rec = { fails: [] }; await bigFit(spy, 360, rec, 'real');
    ok(rec.fails.length === 0 && rec.fit.filter(x => x.ok).length === 2, '실제 화면: 검사 2번 모두 됨 — ' + JSON.stringify(rec));
    ok(JSON.stringify(seen) === JSON.stringify([[16.9, 14.3, true], [20.8, 17.6, true]]), '!important 글자도 130·160% · 접힌 칸 펼침 — ' + JSON.stringify(seen));
    const after = await real(() => [getComputedStyle(document.querySelector('.basis')).fontSize, document.getElementById('inl').getAttribute('style').replace(/\s+/g, ''), document.querySelector('details').open, document.querySelector('p').getAttribute('style')]);
    ok(JSON.stringify(after) === JSON.stringify(['13px', 'font-size:11px!important;', false, null]) || JSON.stringify(after) === JSON.stringify(['13px', 'font-size:11px!important;', false, '']), '끝나면 원래대로(13px · 인라인 11px !important · 접힘 · 인라인 없음) — ' + JSON.stringify(after));
    /* 12b) 크기 바뀜(resize) 120ms 뒤 그림을 새로 그리는 화면(매물 확인 가격 분포 mountDots 와 같은 방식) — 새 글자도 키운 상태에서 잼 */
    const pg2 = await br.newPage({ viewport: { width: 360, height: 700 } });
    await pg2.setContent('<div id="dots"></div><script>const draw=()=>{document.getElementById("dots").innerHTML=\'<svg width="300" height="40"><text x="0" y="20" style="font-size:12.5px">1억 2,000</text><text x="150" y="20" style="font-size:13px">최근</text></svg>\';};draw();let t;addEventListener("resize",()=>{clearTimeout(t);t=setTimeout(draw,120);});</script>');
    const seen2 = []; const real2 = pg2.evaluate.bind(pg2);
    const spy2 = { evaluate: async (fn, arg) => { if (fn.name === 'MEASURE') seen2.push(await real2(() => [...document.querySelectorAll('#dots text')].map(t => parseFloat(getComputedStyle(t).fontSize)))); return real2(fn, arg); } };
    const rec2 = { fails: [] }; await bigFit(spy2, 360, rec2, 'redraw');
    ok(rec2.fails.length === 0 && JSON.stringify(seen2) === JSON.stringify([[16.25, 16.9], [20, 20.8]]), '다시 그린 그림 글자도 130·160% 로 잼 — ' + JSON.stringify({ seen2, f: rec2.fails }));
    /* 12c) 다시 그린 새 글자가 부모 크기를 물려받는 경우(ChatGPT 재QA #1007) — 16px → 20.8·25.6px 한 번만, 끝나면 16px */
    const pg3 = await br.newPage({ viewport: { width: 360, height: 700 } });
    await pg3.setContent('<style>body{font-size:16px}</style><div id="box"><span>상속 글</span></div><p id="fix" style="font-size:12px">고정 글</p><script>let t;addEventListener("resize",()=>{clearTimeout(t);t=setTimeout(()=>{document.getElementById("box").innerHTML="<span>새 상속 글</span><b><i>중첩 새 글</i></b>";},120);});</script>');
    const seen3 = []; const real3 = pg3.evaluate.bind(pg3);
    const spy3 = { evaluate: async (fn, arg) => { if (fn.name === 'MEASURE') seen3.push(await real3(() => ['#box span', '#box i', '#fix'].map(q => parseFloat(getComputedStyle(document.querySelector(q)).fontSize)))); return real3(fn, arg); } };
    const rec3 = { fails: [] }; await bigFit(spy3, 360, rec3, 'inherit');
    const after3 = await real3(() => ['#box span', '#box i', '#fix'].map(q => getComputedStyle(document.querySelector(q)).fontSize));
    ok(rec3.fails.length === 0 && JSON.stringify(seen3) === JSON.stringify([[20.8, 20.8, 15.6], [25.6, 25.6, 19.2]]) && JSON.stringify(after3) === JSON.stringify(['16px', '16px', '12px']), '물려받는 새 글자도 한 번만(20.8·25.6) · 끝나면 16px — ' + JSON.stringify({ seen3, after3, f: rec3.fails }));
    await br.close();
  } else console.log('  (playwright 없음 — 실제 브라우저 확인 건너뜀)');
  console.log(`fit-errors-1231: ${pass} 통과 · ${fail} 실패`);
  process.exitCode = fail ? 1 : 0;
})();
