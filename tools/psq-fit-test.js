/* 지번·도로명 주소 찾기 칸(.psq) — 큰 글씨(130·160%)에서 입력칸이 화면 오른쪽 밖으로 나가던 것(12/22 화면 잘림 검사: 내 집·전월세 360px 130% 오른쪽 끝 380px)
   원인: 입력칸(input)은 글자 수만큼 최소 폭을 고집(min-width:auto) → flex 칸이 줄어들지 못함. min-width:0 로 막음.
   실행: node tools/psq-fit-test.js */
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'assets', 'parcel-search.js'), 'utf8');
const m = /\.psq input\{([^}]*)\}/.exec(src);
assert(m, '.psq input 규칙이 있어야 함');
assert(/min-width:0/.test(m[1]), '.psq input 에 min-width:0 이 있어야 큰 글씨에서 화면 밖으로 안 나감');
assert(/max-width:100%/.test(m[1]), '.psq input 은 칸 폭을 넘지 않아야 함');
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log('psq-fit: 규칙 검사 통과 (playwright 없어 화면 검사 건너뜀)'); process.exit(0); }
(async () => {
  const b = await pw.chromium.launch(); let bad = 0;
  for (const W of [360, 390]) for (const S of [1, 1.3, 1.6]) {
    const p = await b.newPage({ viewport: { width: W, height: 700 } });
    await p.setContent('<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><body style="margin:0"><main style="padding:0 16px"><div id=ps></div></main></body>');
    await p.addScriptTag({ content: src });
    const r = await p.evaluate(S => {
      try { window.JDJ_PSEARCH.mount(document.getElementById('ps'), {}); } catch (e) { return { err: String(e) }; }
      document.querySelectorAll('*').forEach(e => { const f = parseFloat(getComputedStyle(e).fontSize); e.style.fontSize = (f * S) + 'px'; });
      const i = document.querySelector('.psq input'); if (!i) return { err: '입력칸 없음' };
      return { right: i.getBoundingClientRect().right, docW: document.documentElement.scrollWidth };
    }, S);
    if (r.err || r.right > W + 1 || r.docW > W + 1) { bad++; console.log('✗', W, S, JSON.stringify(r)); }
    await p.close();
  }
  await b.close();
  if (bad) { console.log('psq-fit: 실패 ' + bad); process.exit(1); }
  console.log('psq-fit: 360·390px × 글자 100·130·160% 모두 화면 안 — 통과');
})().catch(e => { console.error(e); process.exit(1); });
