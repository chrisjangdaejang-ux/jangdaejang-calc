/* 내 비서 화면 정리 7가지(assets/asst-tidy.js — 대표 12/28 08:30 승인) 확인: node tools/asst-tidy-test.js
   실제 화면 확인(412·390·1440, 운영 화면에 덧붙여)은 PR 본문 사진 */
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0; const check = (n, c) => { if (c) pass++; else { fail++; console.log('  실패:', n); } };
const src = fs.readFileSync(path.join(ROOT, 'assets/asst-tidy.js'), 'utf8'), idx = fs.readFileSync(path.join(ROOT, 'assistant/index.html'), 'utf8');
global.window = undefined; const T = require('../assets/asst-tidy.js');
check('내 비서 화면이 불러옴', /<script src="\.\.\/assets\/asst-tidy\.js\?v=\d+" defer><\/script>/.test(idx));
check('① 휴대폰 위쪽 줄 48px · 공유는 설정 안으로', /min-height:48px/.test(T.CSS) && /\.jsh-btn,html\.tdy header\.top \.jsh-grp\{display:none!important\}/.test(T.CSS) && /이 화면 공유하기/.test(src));
check('② 맞춤 소식 줄은 설정 칸이 닫혀 있을 때만 접힘', /html\.tdy #side:not\(\.open\) #setbar\{display:none\}/.test(T.CSS));
check('③ 오류·의견 줄 숨기고 ⚑ 가 같은 단추를 누름', /\.erl\.tdy-x\{display:none!important\}/.test(T.CSS) && /erb\.click\(\)/.test(src) && /g\.e\.length === 1/.test(src) && /aria-label', '이 답의 오류·의견 보내기'/.test(src));
check('③ 도움 줄 하나에 오류 줄 하나일 때만 합침(답 여러 개·도움 줄 없음·펼침은 그대로)', /one = !!a && g\.e\.length === 1 && !a\.classList\.contains\('open'\)/.test(src));
check('④ 외부 AI 한 줄 + 자세히(원래 문구 전체 그대로 보관)', /질문은 답을 위해 외부 AI\(OpenAI, 미국\)로 전달돼요/.test(src) && /개인정보처리방침<\/a>/.test(src) && /<span class="tdy-full" hidden>' \+ full \+ '<\/span>/.test(src));
check('⑤ 대화가 있으면 빠른 단추 접기', /@media\(max-width:1023px\)\{html\.tdy\.tdc #chat \.gch-in \.tb-qb\{display:none!important\}\}/.test(T.CSS));
check('⑥ 입력칸 왼쪽 얼굴 빼기(휴대폰)', /\.jbot-dock\{display:none!important\}/.test(T.CSS));
check('⑦ 키보드로 화면 높이가 줄 때만 하단 메뉴 숨김', /html\.tdy\.tdk \.jtab\{display:none!important\}/.test(T.CSS) && /MAXH - ih > 120/.test(src));
check('휴대폰 규칙은 1023px 아래만(PC 그대로)', /@media\(max-width:1023px\)\{html\.tdy header\.top/.test(T.CSS));
check('끄기 ?tidy=0', /tidy=\(\[01\]\)/.test(src));
console.log(`내 비서 화면 정리: 통과 ${pass} · 실패 ${fail}`); process.exit(fail ? 1 : 0);
