/* 갈아타기 계산기: 한 질문씩 입력 끝 [결과 보기] → 결과 먼저 보기(engine #49 화면 배열 원칙) 정적 점검.
   '질문 없이 한 화면에서 모두 입력하기'는 입력 칸 그대로(마지막 [결과 보기] 단추만 잡음). Playwright 390px: 결과 시작 3,657 → 333px */
const fs = require('fs'), path = require('path');
const h = fs.readFileSync(path.join(__dirname, '..', 'switch/index.html'), 'utf8');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
ok(h.includes('body.rtop .hero,body.rtop .swtabs,body.rtop .jas-top,body.rtop [data-wiz]{display:none}'), '결과 먼저: 소개·탭·입력 칸 접기');
ok(h.includes('body.rtop .grid{grid-template-columns:minmax(0,1fr)}'), 'PC 결과 한 칸');
ok(/id="rSum" hidden><span id="rSumT"><\/span><button type="button" id="rEdit"[^>]*>조건 바꾸기<\/button>/.test(h), '입력 요약 한 줄 + [조건 바꾸기]');
ok(h.indexOf('id="rSum"') > 0 && h.indexOf('id="rSum"') < h.indexOf('id="maxP"'), '요약 줄이 핵심 숫자 바로 위');
ok(/closest\('\.wiz-nav \.next'\); if \(!b \|\| b\.textContent\.trim\(\) !== '결과 보기'\) return;/.test(h), '마지막 [결과 보기]만');
ok(/if \(!box\.classList\.contains\('wiz-on'\)\) showTop\(true\)/.test(h), '빈칸이 남아 질문이 계속되면 결과 먼저 안 함');
ok(/\$\('rEdit'\)\.addEventListener\('click', \(\) => showTop\(false\)\)/.test(h), '[조건 바꾸기] → 입력 칸 다시');
ok(/data-wiz="switch" data-wiz-deep data-wiz-res="\.result\.rf-v"/.test(h), '한 질문씩 입력 틀 그대로');
console.log(fail ? `switch-result-first-test: ${fail} FAIL` : 'switch-result-first-test: ok');
process.exit(fail ? 1 : 0);
