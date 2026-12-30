/* 내 비서 대화 모양(대표 2026-12-07 09:10 삼성 인터넷·다크 모드 캡처 — '열자마자 제일 하단', '채팅창 느낌이 없음', '색이 눈에 안 들어옴', 새 판이 예전처럼 다 펼쳐져 보임)
   원인: 새 판 전에 저장된 오늘 소식·알림으로 먼저 들어온 소식(짧은 제목 없음)이 예전 모양으로 굳고, 열 때 맨 아래로 내려감. 시험: node tools/asst-chat-view-test.js */
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const page = read('assistant/index.html'), sw = read('sw.js'), gd = read('assets/guide.js');
let ok = 0, bad = 0; const check = (n, c) => { if (c) ok++; else { bad++; console.log('  실패: ' + n); } };
check('① 열자마자: 오늘 첫인사(날짜 구분선)를 맨 위로 — 소식 뒤에 내가 말을 걸었으면 마지막 대화', /function anchorEl\(\)/.test(page) && /'\[data-mid="hello@' \+ TODAY \+ '"\]'/.test(page) && /\.gb\.me/.test(page) && /scroll: scrollHook/.test(page) && /if \(o\.scroll\) \{ if \(!noScroll\) o\.scroll\(last, painted\+\+\); return; \}/.test(gd));
check('① 알림을 누르면 오늘 날짜부터(대표 12/19)', page.includes('goneTo = id;\n    if (!typing()) pushView(id);') && page.includes('if (hid || pushEntry()) { if (showTodayTalk()) return; bottom(); return; }') && /firstView\(hid\)/.test(page));
check('① 알림 소식은 자료 계산 뒤에(새 모양으로) — 먼저 넣지 않음', /function addInbox\(items\)/.test(page) && /INB = (FRESH\.then\(function \(\) \{ return )?TH\.inboxTake\(\)/.test(page) && /then\(function \(\) \{ return INB; \}\)\.then\(addInbox\)/.test(page));
check('① 예전 모양으로 저장된 오늘 소식·인사도 새 모양으로 다시 그림', /!r\.am\.short && byKey\[r\.id\]/.test(page) && /hl\.v !== 2/.test(page) && /sortByTime\(\)/.test(gd));
check('② 채팅: 왼쪽 비서 얼굴·이름 + 말풍선, 이어지는 말은 얼굴 자리만', /function row\(inner, cont\)/.test(page) && /class="av"/.test(page) && /class="nm"/.test(page) && /\.arow\.cont \.av\{visibility:hidden/.test(page));
check('② 소식 말풍선 = 종류 꼬리표 + 제목 1줄 + 큰 숫자 + 나와 관련 꼬리표, 나머지는 [더 보기]', /class="ct"/.test(page) && /class="nv/.test(page) && /class="tg"/.test(page) && /<details class="dm"><summary>/.test(page) && /\.nb \.ct\{[^}]*-webkit-line-clamp:2/.test(page));   // 제목은 두 줄까지(대표 12/8 '잘림') — 짧은 제목은 assistant-core hotShort
check('② 고른 소식은 모두 바로(대표 12/30 10:48) + 마지막은 질문 말풍선과 질문 단추 2개', /var TOPN = Math\.max\(1, fresh\.length\)/.test(page) && /A\.pickNews\(fresh\)/.test(page) && /A\.asksOf\(shown, 2\)/.test(page) && /이 중에 더 궁금한 거 있으세요\?/.test(page) && /rows\.push\(\{ who: 'bot', qrow: qs, qt: ASKQ/.test(page));
check('② 첫인사: 이름은 기기에 저장된 호칭이 있을 때만', /function myName\(\)/.test(page) && /jdj_asst_name/.test(page) && /function helloText\(shown, ms\)/.test(page) && /눈여겨볼 소식 ' \+ n \+ '가지 골라 왔어요/.test(page));
check('③ 밝은 화면만(대표 12/7 10:25) — 휴대폰 어두운 모드·브라우저 강제 어둡게에도 밝게 + 종류별 색', /<meta name="color-scheme" content="only light">/.test(page) && /color-scheme:only light/.test(page) && !/@media[^{]*prefers-color-scheme:\s*dark/.test(page) && ['hot', 'deal', 'tax', 'rate', 'cy', 'plan'].every(k => new RegExp('\\.k-' + k + '\\{').test(page)));
check('③ 아래 버튼 줄·입력칸 낮게', /#chat \.gch-in input\{min-height:44px/.test(page) && /\.tb-qb a\{min-height:34px/.test(page));
check('④ 새 판 바로 적용: 서비스 워커 skipWaiting·clients.claim + 화면 controllerchange 한 번 새로 고침', /self\.skipWaiting\(\)/.test(sw) && /self\.clients\.claim\(\)/.test(sw) && /addEventListener\('controllerchange'/.test(page) && /jdj_sw_rl/.test(page));
check('④ 알림 소식도 짧은 제목·숫자·꼬리표를 함께 남김(서비스 워커)', /short: String\(m\.short \|\| ''\)/.test(sw) && /num: String\(m\.num \|\| ''\)/.test(sw));
check('④ 파일 번호: guide v82 · assistant-core v22', /guide\.js\?v=(10[5-9]|1[1-9]\d)/.test(page) && /guide\.js\?v=(10[5-9]|1[1-9]\d)/.test(sw) && /assistant-core\.js\?v=(2[2-9]|[3-9]\d)/.test(page) && /assistant-core\.js\?v=(2[2-9]|[3-9]\d)/.test(sw));
check('⑤ 관심 단지가 있으면 첫 3개 = 1위 전국 이슈 · 비슷한 가격대(또는 내 단지 새 거래) · 내 단지 세금, 없으면 계산 순서 그대로', /function pinMine\(L\)/.test(page) && /MSGS = pinMine\(/.test(page) && /m\.ty === 'sim'/.test(page) && /m\.kind === 'tax'/.test(page) && /var b = BASE; if \(!b \|\| !b\.apt\) return L;/.test(page));
check('⑤ 질문 단추도 관심 단지 기준(비교·지금 팔면 세금)', /function mineAsks\(shown\)/.test(page) && /' vs ' \+ shortApt\(sim\.apt\) \+ ' 비교'/.test(page) && /지금 팔면 세금은\?/.test(page) && /var qs = mineAsks\(shown\) \|\|/.test(page));
check('⑤ 이슈 숫자가 없으면(곳 보도) 관심 지역 한국부동산원 주간 변동 + 출처 한 줄', /function hotNum\(m, briefs\)/.test(page) && /B\.rone/.test(page) && /numSrc/.test(page) && /한국부동산원/.test(page));
check('⑥ 알림으로 들어온 소식이 맨 끝이어도 화면 맨 위로(goMsg → jump)', /function goMsg[\s\S]{0,600}jump\(el\)/.test(page));
const pw = read('assets/pwa.js');
check('⑦ 홈 화면 추가 안내: 내 비서는 대화 맨 위 작은 한 줄(입력칸 위 고정 막대 아님) · 닫으면 다시 안 뜸(#654 P1)', /<div data-pwa-slot><\/div><div id="chat">/.test(page) && /document\.querySelector\('\[data-pwa-slot\]'\)/.test(pw) && /close\(FOREVER\); ga\('pwa_dismiss', \{ slot: 1 \}\)/.test(pw) && /addEventListener\('jdjpwa:slot'/.test(page) && /pwa\.js\?v=5/.test(page) && /pwa\.js\?v=5/.test(read('sw.js')));
console.log(`asst-chat-view: ${ok} 통과, ${bad} 실패`);
if (bad) process.exit(1);
