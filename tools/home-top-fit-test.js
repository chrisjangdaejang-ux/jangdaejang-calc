/* 홈 '이번 주 가장 많이 오른 단지' 한 줄(.h2-top) — 12/24 화면 잘림 검사: 360px 보통 글자에서 '대우월드마크마포 114㎡대'의 면적이 … 로 잘림.
   원인: 이름 칸(.nm)이 한 줄 고정(nowrap + ellipsis). → 두 줄 허용, 면적(small)은 한 덩어리로.
   실행: node tools/home-top-fit-test.js */
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), assert = require('assert');
const css = fs.readFileSync(path.join(__dirname, '..', 'assets', 'home2.css'), 'utf8');
const m = /\.h2-top \.nm \{([^}]*)\}/.exec(css);
assert(m, '.h2-top .nm 규칙이 있어야 함');
assert(!/nowrap|ellipsis/.test(m[1]), '.h2-top .nm 은 한 줄 고정(… 잘림)이면 안 됨 — 긴 단지 이름이면 면적이 안 보임');
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log('home-top-fit: 규칙 검사 통과 (playwright 없어 화면 검사 건너뜀)'); process.exit(0); }
(async () => {
  const b = await pw.chromium.launch(); let bad = 0;
  for (const W of [360, 390]) for (const S of [1, 1.3, 1.6]) {
    const p = await b.newPage({ viewport: { width: W, height: 700 } });
    await p.setContent('<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><style>' + css + '</style><body style="margin:0"><main style="padding:0 16px"><section id="h2News" style="padding:0 16px"><div id="h2NB">' +
      '<a class="h2-top" href="#"><span class="tg">많이 오름</span><span class="nm">힐스테이트 레이크송도 더테라스 센트럴파크 3단지 <small>114⁠㎡⁠대</small></span><span class="v">12.3억 <small>+8.1%</small></span></a></div></section></main></body>');
    const r = await p.evaluate(S => {
      document.querySelectorAll('*').forEach(e => { const f = parseFloat(getComputedStyle(e).fontSize); e.style.fontSize = (f * S) + 'px'; });
      const out = []; for (const e of document.querySelectorAll('.h2-top, .h2-top *')) { const b = e.getBoundingClientRect(); if (b.right > innerWidth + 1) out.push(e.className + ' ' + Math.round(b.right)); if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') out.push('잘림 ' + e.className); }
      return { out, docW: document.documentElement.scrollWidth };
    }, S);
    if (r.out.length || r.docW > W + 1) { bad++; console.log('✗', W, S, JSON.stringify(r)); }
    await p.close();
  }
  await b.close();
  if (bad) { console.log('home-top-fit: 실패 ' + bad); process.exit(1); }
  console.log('home-top-fit: 360·390px × 글자 100·130·160% 긴 단지 이름 + 면적 모두 보임 — 통과');
})().catch(e => { console.error(e); process.exit(1); });
