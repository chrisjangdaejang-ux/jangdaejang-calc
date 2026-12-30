/* 매물 가격 확인: 오피스텔·빌라 후보가 하나뿐일 때 바로 열어도 되는지(oneSure) — 12/30 화면 실사용 시험 + 같은 날 ChatGPT 독립 QA(#993) 반례
   적은 이름이 건물 이름과 글자 그대로 같고(괄호 속 지번·동·차수 포함) 글에 동이 있으면 동도 같을 때만 바로 엶. 실행: node tools/check-one-cand-1230-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'check', 'index.html'), 'utf8');
let pass = 0, fail = 0; const check = (n, ok, info) => { ok ? pass++ : fail++; console.log((ok ? '  ✓ ' : '  ✗ ') + n + (ok || info === undefined ? '' : ' ' + JSON.stringify(info))); };
const grab = re => { const m = re.exec(src); return m ? m[0] : ''; };
const fnSrc = grab(/function oneSure\(u, q, pd\) \{[\s\S]*?\n\}/), bnSrc = grab(/const bldName = u => \{[^\n]*?\};/);
check('oneSure·bldName 이 화면에 있음', !!fnSrc && !!bnSrc);
check('후보가 딱 하나일 때만 oneSure 로 바로 엶', /CANDS\.length === 1 && oneSure\(CANDS\[0\], q, S\.parsed && S\.parsed\.dong\)\) choose\(0\)/.test(src));
const CK = require(path.join(__dirname, '..', 'assets', 'check-core.js'));
const ctx = { CK }; vm.createContext(ctx); vm.runInContext(bnSrc + '\n' + fnSrc + '\nthis.oneSure = oneSure;', ctx);
const S = (n, d, j) => ({ n, d, j: j || '1-1' });
/* 바로 열어야 하는 것(원래 불편 — 이름 그대로 적음) */
for (const [u, q, pd] of [[S('스카이탑', '운서동'), '스카이탑', ''], [S('힐링 골든뷰', '광안동'), '힐링 골든뷰', ''], [S('태수빌라', '전동면 노장리'), '태수빌라', '전동면 노장리'], [S('성림맨션', '구서동'), '성림맨션', '구서동'], [S('오피앙(1258)', '상계동'), '오피앙', '상계동'], [S('한빛빌라(3동)', '상계동'), '한빛빌라(3동)', '']])
  check(`바로 엶: '${q}' → '${u.n}'`, ctx.oneSure(u, q, pd) === true);
/* 다른 물건 — 바로 열면 안 됨(#993 QA 반례) */
for (const [u, q, pd] of [[S('한빛10빌라', '상계동'), '한빛1빌라', ''], [S('한빛빌라(2동)', '상계동'), '한빛빌라(3동)', ''], [S('한빛빌라(B동)', '상계동'), '한빛빌라(A동)', ''], [S('한빛빌라(101-3)', '상계동'), '한빛빌라(102-4)', ''],
  [S('오피앙(1258)', '상계동'), '오피앙(1259)', ''], [S('개나리빌라(371-2)', '공릉동'), '개나리빌라(371-3)', ''], [S('당산역해링턴타워(9-3)', '당산동5가'), '당산역해링턴타워(9-4)', ''], [S('효성럭스빌(1205-3)', '개포동'), '효성럭스빌(1205-4)', ''],
  [S('성림맨션', '부곡동'), '성림맨션', '구서동'], [S('스카이탑2차', '운서동'), '스카이탑', ''], [S('(123-4)', '역삼동'), '123-4', ''], [S('', '역삼동'), '역삼동', '']])
  check(`바로 열지 않음: '${q}'${pd ? '(' + pd + ')' : ''} → '${u.n || '(이름 없음)'}'`, ctx.oneSure(u, q, pd) === false);
console.log(`check-one-cand-1230: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
