/* 내 집 마련 계산기: 질문 끝 [결과 보기] → 결과 먼저 보기(engine #49 화면 배열 원칙) 정적 점검.
   '질문 없이 한 화면에서 모두 입력하기'는 입력 칸을 그대로 둠(직접 고치려는 사용자) */
const fs = require('fs'), path = require('path');
const h = fs.readFileSync(path.join(__dirname, '..', 'buy/index.html'), 'utf8');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
ok(/body\.rtop \.hero,body\.rtop #form,body\.rtop \[data-gask\]\{display:none\}/.test(h), '결과 먼저: 소개·입력 칸 접기');
ok(/id="rSum" hidden><span id="rSumT"><\/span><button type="button" id="rEdit"[^>]*>조건 바꾸기<\/button>/.test(h), '입력 요약 한 줄 + [조건 바꾸기]');
ok(h.indexOf('id="rSum"') > 0 && h.indexOf('id="rSum"') < h.indexOf('id="maxP"'), '요약 줄이 핵심 숫자 바로 위');
ok(/if \(step<N\) show\(step\+1\); else finish\(true\);/.test(h), '마지막 질문 [결과 보기] → 결과 먼저');
ok(/\$\('wSkip'\)[\s\S]{0,200}finish\(\);/.test(h), '한 화면 입력 선택은 입력 칸 유지');
ok(/if \(top\) \{ showTop\(true\); return; \}/.test(h), 'finish(top) 처리');
ok(/\$\('rEdit'\)\.addEventListener\('click', \(\) => showTop\(false\)\)/.test(h), '[조건 바꾸기] → 입력 칸 다시');
const helper = h.indexOf('function showTop('), wiz = h.indexOf('const N=4; let step=1;');
ok(helper > 0 && helper < wiz, 'showTop 이 질문 흐름보다 먼저 정의');
console.log(fail ? `buy-result-first-test: ${fail} FAIL` : 'buy-result-first-test: ok');
process.exit(fail ? 1 : 0);
