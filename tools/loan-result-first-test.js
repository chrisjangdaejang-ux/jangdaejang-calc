/* 대출 한도: 결과 먼저 보기(engine #49 화면 배열 원칙) + 지역 파일 실패 시 '서울 전 지역' 규제지역 판정 정적·단위 점검 */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const h = fs.readFileSync(path.join(ROOT, 'loan/index.html'), 'utf8');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
ok(/body\.rtop \.hero,body\.rtop #form\{display:none\}/.test(h), '결과 먼저: 소개·입력 칸 접기');
ok(/id="rSum" hidden><span id="rSumT"><\/span><button type="button" id="rEdit"[^>]*>조건 바꾸기<\/button>/.test(h), '입력 요약 한 줄 + [조건 바꾸기]');
ok(h.indexOf('id="rSum"') < h.indexOf('id="res"'), '요약 줄이 결과 위');
ok(/\$\('mini'\)\.addEventListener\('click'/.test(h), '[결과 보기] 누르면 결과 먼저');
ok(/'결과 보기'\) return;[\s\S]{0,200}showTop\(true\)/.test(h), '질문 끝(결과 보기)도 결과 먼저');
ok(/<details class="panel sec more" id="calcBox">\s*<summary>계산 내역 보기<\/summary>/.test(h), '계산 내역은 접기');
const big = h.indexOf('<div class="big">'), bars = h.indexOf('가지 한도 중 가장 작은 금액'), tbl = h.indexOf('계산 내역 보기');
ok(big > 0 && big < bars && bars < tbl, '순서: 핵심 숫자 → 한도 비교 → 계산 내역');
ok(/R\.groupOf\(code === '11000' \? '11110' : code\)/.test(h), "지역 파일 실패 시 '서울(전 지역)'은 규제지역으로");
/* 실제 규칙으로: 11000 그대로면 capfree(잘못), 서울 구 코드는 reg */
global.window = global; global.self = global;
require(path.join(ROOT, 'assets/reg-zones.js')); require(path.join(ROOT, 'assets/loan-rules.js'));
const R = Object.values(global).find(v => v && typeof v.groupOf === 'function');
ok(R && R.groupOf('11110') === 'reg', '서울 대표 구 코드 규제지역');
const fbSeoul = /<option value="11000">서울\(전 지역 규제지역\)<\/option>/.test(h);
ok(!fbSeoul || R.groupOf('11110') === 'reg', '대체 목록 문구와 판정 일치');
console.log(fail ? `loan-result-first-test: ${fail} FAIL` : 'loan-result-first-test: ok');
process.exit(fail ? 1 : 0);
