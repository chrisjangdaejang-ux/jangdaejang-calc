/* 지도 큰 글씨 말풍선 겹침 막기 — node tools/map-fontscale-test.js </dev/null
   12/28 화면 실사용 시험: 휴대폰 글자 130~160%에서 구별·동 말풍선이 서로 덮여 값이 가려짐(자리 어림이 보통 글자 기준).
   ① map-core fontScale: 보통 글씨 = 1(지금 화면 그대로), 글자 1.6배 = 약 1.6배(실제 브라우저 글꼴로 잼), 브라우저 밖(node) = 1
   ② 아파트 지도(map/index.html) 말풍선 자리 어림(gpBox·djBox)과 상가·건물 지도(assets/bldmap.js declutter)가 이 배율을 씀
   실제 지도 화면 겹침은 tools/screen-fit-test.js ⑤(자료가 있을 때 JD_GIT)로 봄 */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('실패', m, x === undefined ? '' : JSON.stringify(x)); } };
const C = require('../assets/map-core.js');
t(typeof C.fontScale === 'function' && C.fontScale() === 1, 'node(문서 없음) → 1');
const M = fs.readFileSync(path.join(ROOT, 'map/index.html'), 'utf8'), B = fs.readFileSync(path.join(ROOT, 'assets/bldmap.js'), 'utf8');
t(/const TW = \(s, fs\) => C\.textW\(s, fs\) \* FSK/.test(M), '아파트 지도 글자 폭 어림 × 배율');
t(/function gpBox[^\n]*\* FSK/.test(M) && /function djBox[\s\S]{0,400}\* FSK;/.test(M), 'gpBox·djBox 높이도 × 배율');
t(/function render\(\)\{\s*if \(!MAP \|\| !IX\) return;\s*fsMeasure\(\);/.test(M), '그릴 때마다 배율 다시 잼');
t(/function declutter[\s\S]{0,400}fontScale\(\$\('map'\)\)/.test(B), '상가·건물 지도 declutter × 배율');
t(/MC\.textW\(txt, 13\) \+ 26/.test(B), '상가·건물 말풍선 폭 = 고정 값과 실제 글 어림 중 큰 쪽(#930 QA 긴 동 이름·값)');
let pw = null; try { pw = require('playwright'); } catch (e) {}
(async () => {
  if (pw) {
    const br = await pw.chromium.launch(), p = await br.newPage();
    await p.setContent('<!doctype html><meta charset="utf-8"><body style="margin:0"><div id="map" style="position:relative;width:360px;height:300px;overflow:hidden"></div></body>');
    await p.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'assets/map-core.js'), 'utf8') });
    const r = await p.evaluate(() => {
      const C = window.JDJ_MAPC, host = document.getElementById('map'), a = C.fontScale(host);
      const probe = host.querySelector('.jm-fsprobe'); probe.style.fontSize = (13 * 1.6) + 'px';   // 휴대폰 글자 160% 흉내
      const b = C.fontScale(host); probe.style.fontSize = (13 * 1.3) + 'px'; const c = C.fontScale(host); probe.style.fontSize = (13 * 5) + 'px'; const big = C.fontScale(host);
      return { a, b, c, big, n: host.querySelectorAll('.jm-fsprobe').length, hidden: getComputedStyle(probe).visibility };
    });
    t(r.a === 1, '보통 글씨 → 1', r);
    t(r.b > 1.4 && r.b < 2.2, '글자 160% → 약 1.6배', r);
    t(r.c >= 1.15 && r.c < r.b, '글자 130% → 1.15배 이상', r);
    t(r.big > 3 && r.big <= 4 * 1.06 + 1e-9, '글자 500% → 1로 돌아가지 않고 4배까지', r);
    t(r.n === 1 && r.hidden === 'hidden', '숨은 재기 글자 하나만', r);
    await br.close();
  } else console.log('playwright 없음 — 브라우저 재기 건너뜀');
  console.log(`지도 큰 글씨 배율 시험: 통과 ${ok} · 실패 ${bad}`);
  process.exit(bad ? 1 : 0);
})();
