/* 매물 가격 확인: [평가하기]·[글 읽기] 결과 → 결과 먼저 보기(engine #49 화면 배열 원칙) 정적 점검.
   Playwright 390px 잠실엘스 84㎡: 결과 시작 1,287 → 289px(360·412·1280px 확인), 붙여 넣기 흐름·[다른 매물] 확인 */
const fs = require('fs'), path = require('path');
const h = fs.readFileSync(path.join(__dirname, '..', 'check/index.html'), 'utf8');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
ok(h.includes('body.rtop #app>h1,body.rtop #app>.lead,body.rtop #tps,body.rtop #inBox,body.rtop #formBox{display:none}'), '결과 먼저: 소개·종류·입력 칸 접기');
ok(/id="ckSum" hidden><span id="ckSumT"><\/span><button type="button" id="ckEdit">조건 바꾸기<\/button><button type="button" id="ckNew">다른 매물<\/button><\/div>\s*<section id="res"/.test(h), '입력 요약 한 줄 + [조건 바꾸기]·[다른 매물]이 결과 바로 위');
ok(h.includes('.ckSum[hidden]{display:none}'), '결과 없을 때 요약 줄 숨김');
ok(/\$\('ckSumT'\)\.textContent = sumText\(base, o\);\s*showTop\(true\);/.test(h), '결과가 그려진 뒤(afterRender)에만 결과 먼저');
ok(!/\$\('res'\)\.scrollIntoView\(\{ behavior: 'smooth'/.test(h), '입력 칸 아래로 미끄러지는 스크롤 대신 맨 위');
ok(/\$\('ckEdit'\)\.addEventListener\('click', \(\) => \{ showTop\(false\); ckLeave\(\(\) => \$\('formBox'\)\.scrollIntoView/.test(h), '[조건 바꾸기] → 입력 칸 다시(결과 유지)');
/* 12/23 대표 지시(뒤로가기 위치 불일치): 결과를 띄우면 기록 한 칸('매물 넣기') — 위 '←'·휴대폰 뒤로 가기가 홈이 아니라 입력으로 */
ok(/history\.pushState\(JDJ_BACK\.st\(\{ ckr: 1 \}, '매물 넣기'\)/.test(h) && /if \(!fromPop && !ckState\(\)/.test(h), '결과 뜰 때 한 번만 기록 쌓기(다시 평가해도 더 쌓지 않음)');
ok(/addEventListener\('popstate', \(\) => \{\s*if \(ckState\(\)\) return;[\s\S]{0,200}showTop\(false, true\)/.test(h), '뒤로 가기 → 결과 먼저 풀고 입력으로');
ok(/\$\('ckNew'\)\.addEventListener\('click', \(\) => \{ showTop\(false\); \$\('res'\)\.innerHTML = '';/.test(h), '[다른 매물] → 처음 입력');
ok(/if \(!keep\) \{ \$\('res'\)\.innerHTML = ''; if \(\$\('ckSum'\)\) showTop\(false\); \}/.test(h), '종류 바꾸면 결과 먼저 풀기');
console.log(fail ? `check-result-first-test: ${fail} FAIL` : 'check-result-first-test: ok');
process.exit(fail ? 1 : 0);
