/* 전세 안전 점검: [위험 신호 점검하기] 결과 → 결과 먼저 보기(engine #49 화면 배열 원칙) 정적 점검.
   Playwright 390px 잠실엘스 84㎡·보증금 9억: 결과 시작 약 1,817 → 295px(360 317·412 295·1280 302px), 칸 고치는 중 자동 다시 계산은 자리 안 옮김, [조건 바꾸기]·[다른 집] 확인 */
const fs = require('fs'), path = require('path');
const h = fs.readFileSync(path.join(__dirname, '..', 'jeonse/safety/index.html'), 'utf8');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
ok(h.includes('body.rtop .wrap>.tag,body.rtop .wrap>h1,body.rtop .wrap>.lead,body.rtop .wrap>.priv,body.rtop #findSec,body.rtop #moneySec{display:none}'), '결과 먼저: 소개·집 고르기·보증금 칸 접기');
ok(/id="jSum" hidden><span id="jSumT"><\/span><button type="button" id="jEdit">조건 바꾸기<\/button><button type="button" id="jNew">다른 집<\/button><\/div>\s*<section id="res"/.test(h), '입력 요약 한 줄 + [조건 바꾸기]·[다른 집]이 결과 바로 위');
ok(h.includes('.jSum[hidden]{display:none}'), '결과 없을 때 요약 줄 숨김');
ok(/\$\('run'\)\.onclick = \(\) => run\(true\);/.test(h), '단추로 점검할 때만 결과 먼저');
ok(/if \(top\)\{ showTop\(true\); window\.scrollTo\(0, 0\); \}/.test(h), '결과 그린 뒤 맨 위');
ok(!/\$\('res'\)\.scrollIntoView\(\{ behavior: 'smooth'/.test(h), '입력 칸 아래로 미끄러지는 스크롤 없음');
ok(/function clearRes\(\)\{[^}]*showTop\(false\); \}/.test(h), '결과 지우면 입력 칸 다시');
ok(/\$\('jEdit'\)\.onclick = \(\) => \{ showTop\(false\); \$\('findSec'\)\.scrollIntoView/.test(h), '[조건 바꾸기] → 입력 칸 다시(결과 유지)');
ok(/\$\('jNew'\)\.onclick = \(\) => \{ clearRes\(\);/.test(h), '[다른 집] → 처음 입력');
ok(/await run\(true\); \}/.test(h), '길잡이에서 금액 들고 오면 결과 먼저');
ok(!/sumText[\s\S]{0,400}(location|history|jdjStat)/.test(h.slice(h.indexOf('function sumText'), h.indexOf('function sumText') + 600)), '요약 줄 금액은 화면에만(주소·집계에 안 넣음)');
ok(/\.jSum button\{[^}]*min-height:44px/.test(h), '단추 누르는 칸 44px');
console.log(fail ? `jsafe-result-first-test: ${fail} FAIL` : 'jsafe-result-first-test: ok');
process.exit(fail ? 1 : 0);
