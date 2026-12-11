/* 내 비서 아래 입력줄 위치 회귀 시험(engine #162 대표 12/9 15:01 실기기 '아래 두 줄이 바닥에서 떠 본문을 가림') — 실행: node tools/asst-bottom-bar-test.js </dev/null
   원인: 입력줄을 'bottom: 58px'(아래 메뉴 높이)로 고정 → 메뉴가 안 보이는 상태(숨김·상담 창 안·예전 판)에서는 58px 공중에 떠 그 아래로 대화가 비침.
   고친 것: 스크립트가 지금 실제로 보이는 아래 메뉴 윗변까지 거리(없으면 0, 키보드가 열리면 키보드 높이)를 --gch-b 로, 입력줄 높이를 --gch-h 로 넣고 CSS 가 그 값을 씀.
   실제 화면 확인(Playwright 360·390·412px, 메뉴 보임/숨김, 긴 대화 30줄): 고치기 전 메뉴 숨김 3/3 에서 58px 뜸 → 고친 뒤 6/6 바닥·메뉴에 붙고 마지막 말풍선이 입력줄 위. */
'use strict';
const fs = require('fs'), path = require('path');
const H = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8');
let ok = 0, bad = 0;
const check = (n, c) => { if (c) ok++; else { bad++; console.log('  실패: ' + n); } };
check('입력줄 bottom 이 고정 58px 이 아니라 --gch-b 변수', /#chat \.gch-in\{bottom:var\(--gch-b,/.test(H) && !/#chat \.gch-in\{bottom:calc\(58px/.test(H));
check('본문 아래 여백도 입력줄 실제 높이(--gch-h)+거리(--gch-b)', /\.wrap\{padding-bottom:calc\(var\(--gch-h,\d+px\) \+ var\(--gch-b,/.test(H));
check('스크립트: 아래 메뉴가 실제 보일 때만 그 높이(display·position·화면 맨 아래 확인)', /function tabTop\(\)/.test(H) && /cs\.display === 'none'/.test(H) && /r\.bottom < innerHeight - 2/.test(H));
check('스크립트: 키보드가 열리면 키보드 위(visualViewport — 키보드 여부는 innerHeight - vv.height, 12/11 화면이 밀려도 메뉴 자리로 안 돌아감)', /innerHeight - vv\.height - vv\.offsetTop/.test(H) && /kh = vv \? Math\.round\(innerHeight - vv\.height\)/.test(H) && /kh > 80 \? kb : tabTop\(\)/.test(H));
check('스크립트: 크기·메뉴 변화·포커스·페이지 복귀 때 다시 잼', /ResizeObserver/.test(H) && /MutationObserver/.test(H) && /'pageshow'/.test(H) && /focusout/.test(H));
check('예전 판 화면 새로 받기 표시(jdj-asst-v) 올림', /name="jdj-asst-v" content="(\d+)"/.test(H) && +/name="jdj-asst-v" content="(\d+)"/.exec(H)[1] >= 7);
console.log(`내 비서 아래 입력줄 위치: ${ok}/${ok + bad} 통과`);
process.exit(bad ? 1 : 0);
