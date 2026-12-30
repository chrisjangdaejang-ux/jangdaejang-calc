/* 매물 가격 확인: 오피스텔·빌라 후보가 하나뿐이고 이름(글에 동이 있으면 동도)이 맞으면 바로 열기 — 12/30 화면 실사용 시험
   (오피스텔·빌라 글 44건 중 39건이 후보 1개인데도 직접 눌러야 했음 → 고친 뒤 check-kinds-sweep 60개 × 2화면 '직접 고름' 85 → 18, 바로 그 건물 확인 통과)
   실행: node tools/check-one-cand-1230-test.js */
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'check', 'index.html'), 'utf8');
let pass = 0, fail = 0; const check = (n, ok) => { ok ? pass++ : fail++; console.log((ok ? '  ✓ ' : '  ✗ ') + n); };
const i = src.indexOf('CANDS = findBld(S.doc, q);'), blk = i >= 0 ? src.slice(i, src.indexOf('\n}', i)) : '';
check('findBld 뒤 후보 처리 자리가 있음', !!blk);
check('후보가 딱 하나일 때만 바로 엶', /CANDS\.length === 1 \? CANDS\[0\] : null/.test(blk) && /choose\(0\)/.test(blk));
check('이름이 맞아야 엶(검색어가 건물 이름에 들어 있음)', /normN\(one\.n \|\| ''\)\.includes\(nq\)/.test(blk) && /nq\.length >= 2/.test(blk));
check('글에 동이 있으면 동도 맞아야 엶', /!pd \|\| CK\.dongHit\(one\.d, pd\)/.test(blk));
/* 동 맞추기 규칙(check-core.dongHit) */
const CK = require(path.join(__dirname, '..', 'assets', 'check-core.js'));
check("dongHit: '구서동' = '구서동'", CK.dongHit('구서동', '구서동'));
check("dongHit: '전동면 노장리' = '전동면 노장리'", CK.dongHit('전동면 노장리', '전동면 노장리'));
check("dongHit: '부곡동' ≠ '구서동'(다른 동 하나뿐인 후보는 바로 열지 않음)", !CK.dongHit('부곡동', '구서동'));
console.log(`check-one-cand-1230: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
