/* 땅 위험 신호 체크: [위험 신호 확인하기] 결과 → 결과 먼저 보기(engine #49 화면 배열 원칙) 정적 점검.
   Playwright 390px 용인 처인구 포곡읍: 결과 시작 1,620 → 293px(360·412·1280px 확인), [조건 바꾸기]·[다른 땅]·'이미 샀어요' 확인 */
const fs = require('fs'), path = require('path');
const h = fs.readFileSync(path.join(__dirname, '..', 'land/index.html'), 'utf8');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
ok(h.includes('body.rtop #app>h1,body.rtop #app>.lead,body.rtop #app>.tabs,body.rtop #inBox{display:none}'), '결과 먼저: 소개·상황 탭·입력 칸 접기');
ok(h.includes('<section class="panel" id="inBox" aria-labelledby="inT">'), '입력 칸 묶음 id');
ok(/id="lSum" hidden><span id="lSumT"><\/span><button type="button" id="lEdit">조건 바꾸기<\/button><button type="button" id="lNew">다른 땅<\/button><\/div>\s*<section class="panel" id="res"/.test(h), '입력 요약 한 줄 + [조건 바꾸기]·[다른 땅]이 결과 바로 위');
ok(h.includes('.lSum[hidden]{display:none}'), '결과 없을 때 요약 줄 숨김');
ok(/\$\('lSumT'\)\.textContent = sumText\(d, emd\);\s*showTop\(true\);/.test(h), '결과가 그려진 뒤에만 결과 먼저');
ok(!/\$\('res'\)\.scrollIntoView\(\{ behavior: 'smooth'/.test(h), '입력 칸 아래로 미끄러지는 스크롤 대신 맨 위');
ok(/\$\('lEdit'\)\.addEventListener\('click', function \(\) \{ showTop\(false\); \$\('inBox'\)\.scrollIntoView/.test(h), '[조건 바꾸기] → 입력 칸 다시(결과 유지)');
ok(/\$\('lNew'\)\.addEventListener\('click', function \(\) \{ showTop\(false\); \$\('res'\)\.hidden = true;/.test(h), '[다른 땅] → 처음 입력');
ok(/\.lSum button\{[^}]*min-height:44px/.test(h), '단추 누르는 칸 44px');
console.log(fail ? `land-result-first-test: ${fail} FAIL` : 'land-result-first-test: ok');
process.exit(fail ? 1 : 0);
