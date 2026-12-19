/* 내 비서 첫 화면 위치(대표 12/7 19:41·12/8 10:34 '다시해') — node tools/asst-first-screen-test.js
   어떤 길로 열든(아래 메뉴 '내 비서'·홈 아이콘 바로가기 ?go=asst·알림·주소 직접·새로 고침) 오늘 새 소식이 있으면 오늘 첫인사(오늘 날짜 구분선)가 맨 위,
   없으면 가장 최근 대화 끝. 이번에 질문을 보냈거나(홈 질문 칸 ?q=) 글을 쓰는 중이면 그대로. 처음 열 때만(사용자가 끌어 올린 자리는 덮어쓰지 않음).
   위쪽 정리: '← 홈으로/내 비서로' 줄 없음(data-noback), 운영자 미리 보기 띠는 설정 안, 머리줄 AI 연결 점(초록 = 실제 AI, 회색 = 규칙 답 — 글자 설명 aria-label).
   실제 함수(anchorEl·typing)를 화면 소스에서 떼어 가짜 화면(mock DOM)으로 돌려요. 휴대폰 캡처 확인은 Playwright(경로별 360·390·412px)로 따로 했어요. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const h = fs.readFileSync(path.join(__dirname, '../assistant/index.html'), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

/* ---------- 1. 기준점 고르기(anchorEl) — 실제 소스 ---------- */
const a0 = h.indexOf('  function anchorEl() {'), a1 = h.indexOf('  /* 첫인사를 맨 위로 올릴 만큼');
ok(a0 > 0 && a1 > a0, 'anchorEl·typing 소스 찾음');
const SRC = h.slice(a0, a1);
const TODAY = '2026-12-08';
function world(o) {
  const day = { classList: { contains: k => k === 'gday' }, id: 'day' };
  const hello = o.hello ? { previousElementSibling: day, querySelector: q => (q === '.hi0' && o.hi0 ? {} : null), id: 'hello' } : null;
  const push = { previousElementSibling: { classList: { contains: () => false } }, id: 'push' };
  const inp = { value: o.typed || '' };
  const log = { querySelector: q => (q === '[data-mid="hello@' + TODAY + '"]' ? hello : null), querySelectorAll: q => ({ length: q === '.gb.me' ? o.me : 0 }) };
  const document = { activeElement: o.focus ? inp : null, querySelector: q => (q === '#chat .gch-log' ? log : null), getElementById: id => (id === 'gcIn' ? inp : null) };
  const CHAT = { log: () => [] };
  const todayEntries = () => (o.pushToday ? { count: 1, rows: [{ id: 'p:x' }] } : { count: 0, rows: [] });
  const omEl = { previousElementSibling: day, querySelector: () => null, id: 'om' };
  const morningTarget = id => (id === 'p:x' ? push : id === 'om:1' ? omEl : null);
  const omRow = () => (o.om ? { id: 'om:1' } : null);
  return new Function('document', 'CHAT', 'TODAY', 'ME0', 'todayEntries', 'morningTarget', 'omRow', 'NEWB', SRC + '\nreturn { anchorEl, typing };')(document, CHAT, TODAY, o.me0, todayEntries, morningTarget, omRow, !!o.newb);
}
/* 오늘 아침 소식 + 그 뒤 내가 이미 대화(예전엔 기준점이 없어져 맨 아래로 갔음) → 다시 열면 오늘 날짜 구분선 */
ok(world({ hello: 1, me: 3, me0: 3 }).anchorEl().id === 'day', '오늘 아침에 대화를 나눴어도 다시 열면 오늘 날짜 구분선부터');
ok(world({ hello: 1, me: 0, me0: 0 }).anchorEl().id === 'day', '오늘 소식만 있을 때 오늘 날짜 구분선');
ok(world({ hello: 1, me: 2, me0: -1 }).anchorEl().id === 'day', '첫 그리기(열 때 내 말 수 세기 전)에도 오늘 날짜 구분선');
/* 이번에 열고 나서 질문을 보냄(홈 질문 칸 ?q=·직접 입력) → 기준점 없음(질문·답이 보이게) */
ok(world({ hello: 1, me: 4, me0: 3 }).anchorEl() === null, '이번에 보낸 질문이 있으면 그대로(질문·답)');
/* 오늘 새 소식이 없던 날 인사(.hi0)·인사 없음 → 기준점 없음(가장 최근 대화 끝) */
ok(world({ hello: 1, hi0: 1, me: 1, me0: 1 }).anchorEl() === null, '오늘 소식 없는 날 인사는 기준점 아님 → 가장 최근 대화 끝');
/* 2026-12-09 공개 직후: 관심 정보가 없는 첫 방문자는 소식으로 옮기지 않고 첫인사·시작 질문이 맨 위 */
ok(world({ newb: 1, pushToday: 1, me: 0, me0: 0 }).anchorEl() === null, '첫 방문자(관심 정보 없음)는 오늘 소식으로 옮기지 않음');
ok(world({ newb: 1, hello: 1, me: 0, me0: 0 }).anchorEl() === null, '첫 방문자는 인사가 있어도 맨 위 그대로');
ok(/NEWB = !codes\.length && !plans\.length && !omRow\(\);/.test(h), '첫 방문자 판정: 관심 지역·단지·일정 없음 + 대표 원고 없음');
ok(/if \(NEWB && !document\.querySelector\('#chat \.gb\.me'\)\) \{ try \{ window\.scrollTo\(0, 0\);/.test(h), '첫 방문(대화 없음): 맨 위로');
ok(/rows\.length && NEWB\) \{[\s\S]{0,700}m\.kind === 'hot'/.test(h) && /more: \[nb1\], ids: \[A\.msgKey\(nb1, TODAY\)\], nb: 1/.test(h), '첫 방문자 오늘 소식: 전국 큰 이슈 1개(오늘 것은 펼친 카드 — 대표 12/13 P0)');
ok(world({ hello: 0, me: 1, me0: 1 }).anchorEl() === null, '오늘 인사가 없으면 가장 최근 대화 끝');
/* 오늘 소식이 알림으로 먼저 왔으면(인사 없이) 그 첫 소식 */
ok(world({ hello: 0, me: 1, me0: 1, pushToday: 1 }).anchorEl().id === 'push', '알림으로 먼저 온 오늘 소식이 있으면 그 첫 소식');
/* 대표 전용 첫 아침 톡(assets/owner-msg.js)이 오늘 첫 말풍선이면 그 날짜 구분선 — 그 뒤 대화를 나눴어도 다시 열면 여기부터, 이번에 질문을 보냈으면 그대로 */
ok(world({ hello: 0, om: 1, me: 2, me0: 2 }).anchorEl().id === 'day' && world({ hello: 0, om: 1, me: 3, me0: 2 }).anchorEl() === null, '대표 첫 아침 톡이 있는 날도 같은 규칙');
/* 글을 쓰는 중이면 화면을 옮기지 않음 */
ok(world({ hello: 1, me: 0, me0: 0, typed: '잠실' }).typing() === true && world({ hello: 1, me: 0, me0: 0, focus: 1 }).typing() === true && world({ hello: 1, me: 0, me0: 0 }).typing() === false, '입력 칸에 글이 있거나 키보드가 올라와 있으면 typing');

/* ---------- 2. 여는 순서(firstView)·처음 열 때만 ---------- */
const fv = h.slice(h.indexOf('  function firstView(hid) {'), h.indexOf('  /* ---------- 하나의 대화창'));
const runFirst = (hid, opt={}) => { const calls=[]; const f=new Function('updateTodayTalk','entryInteracted','typing','pushEntry','bottom','anchorEl','jump','ME0','document','NEWB','window','goMsg','showTodayTalk',fv+'\nreturn firstView;')(()=>{},!!opt.interacted,()=>!!opt.typing,()=>!!opt.push,()=>calls.push('bottom'),()=>(opt.noAnchor?null:{id:'today'}),()=>calls.push('today'),0,{querySelectorAll:()=>[],querySelector:()=>null},false,{},()=>(calls.push('old'),true),()=>(opt.talk?(calls.push('talk'),true):false)); f(hid);return calls.join(','); };
/* 대표 12/19 08:14 '창을 열면 제일 하단 글씨가 보여 — 오늘 날짜부터 상단에': 아침 원고 알림(om:/dy:)·알림 진입도 오늘 날짜 줄부터, 특정 소식 알림은 그 소식, 오늘 새 소식이 없을 때만 맨 아래 */
ok(runFirst('om:20261219')==='today' && runFirst('dy:d1')==='today' && runFirst('',{push:true})==='today' && runFirst('p:latest')==='old' && runFirst('',{push:true,noAnchor:true,talk:true})==='talk' && runFirst('',{push:true,noAnchor:true})==='bottom' && runFirst('p:latest',{typing:true})==='' && runFirst('',{interacted:true})==='' && runFirst('')==='today', '알림 진입도 오늘 날짜부터(특정 소식은 그 소식, 오늘 소식 없으면 맨 아래), 입력·수동 읽기 보호, 일반 진입 기준 유지');
/* 화면을 톡 건드린 것만으로 '움직였다'가 되지 않음(자료 받는 동안 탭 → 12/5 옛 대화에 머물던 문제) */
const ev = /\[([^\]]+)\]\.forEach\(function \(ev\) \{\s*window\.addEventListener\(ev, function \(\) \{ entryInteracted = true; \}/.exec(h);
ok(ev && !/pointerdown|touchstart/.test(ev[1]) && /touchmove/.test(ev[1]) && /wheel/.test(ev[1]), "'움직였다'는 끌기·휠·키만(톡 건드림 아님)");
ok(/closest\('#chat button, #chat a, #chat summary, #side button, #side a, #side input'\)\) entryInteracted = true/.test(h), '대화·설정 안 단추를 누르면 그 뒤로는 자리 유지');
ok(/history\.scrollRestoration = 'manual'/.test(h), '새로 고침 때 브라우저가 예전 스크롤 자리로 되돌리지 않음');
ok(/ME0 = document\.querySelectorAll\('#chat \.gb\.me'\)\.length;/.test(h) && h.indexOf('ME0 = document.querySelectorAll') > h.indexOf('var CHAT = G && G.mountChat(') && h.indexOf('ME0 = document.querySelectorAll') < h.indexOf("/[?&]q=/.test(location.search)"), '열 때 내 말 수는 ?q= 질문 보내기 전에 셈');
ok(/jdjpwa:slot', function \(\) \{ if \(READY && !entryInteracted && !typing\(\)\)/.test(h), '홈 추가 안내 줄이 늦게 생겨도 처음 열 때만 다시 맞춤');
ok(h.includes('else if (!entryInteracted) { if (pushEntry()) bottom(); else { var a0 = anchorEl(); if (a0) jump(a0); } }'), '늦게 온 아침 소식은 알림 진입 하단, 일반 진입 기존 기준');

/* ---------- 3. 위쪽 정리 ---------- */
ok(/<body data-noback>/.test(h), "'← 홈으로'·'← 내 비서로' 줄 없음(data-noback)");
const sb = h.indexOf('id="sbody"'), pv = h.indexOf('<div id="pv" class="pvbar"'), aside = h.indexOf('</aside>');
ok(sb > 0 && pv > sb && pv < aside, '운영자 미리 보기 띠는 설정 안(첫 화면에서 빠짐)');
ok(h.indexOf('<div data-pwa-slot></div><div id="chat"></div>') > 0 && h.indexOf('id="setbar"') > h.indexOf('id="chat"'), "맞춤 소식 줄(설정)은 대화 위에 두지만 열면 오늘 첫인사로 내려가 첫 화면에서 빠짐");
const hd = h.slice(h.indexOf('<header class="top"'), h.indexOf('</header>'));
ok(/<span class="aidot" id="aiDot" role="img" aria-label="AI 연결 상태: [^"]+" title="[^"]+"><\/span>/.test(hd), '머리줄 AI 연결 점(글자 설명 aria-label)');
ok(/\.aidot\{[^}]*background:#B0B8C1/.test(h) && /\.aidot\.on\{background:#14A06B/.test(h), '점 색: 회색(규칙 답·확인 중) / 초록(실제 AI)');
ok(/function aiDot\(live, t\)/.test(h) && /aiDot\(live, live \? '' : '규칙 답\(/.test(h) && /aiDot\(false, '확인 중'\)/.test(h) && /aiDot\(lv\);/.test(h), '점은 서버 확인·실제 답 결과로 바뀜');
ok(!/← 내 비서로/.test(h.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '')), "화면 안 '← 내 비서로' 단추 없음(설명 글 빼고)");
/* ---------- 4. 오래 둔 탭 새 판 ---------- */
ok(/name="jdj-asst-v" content="(\d+)"/.test(h) && +/name="jdj-asst-v" content="(\d+)"/.exec(h)[1] >= 6, '화면 판 표시 6 이상(오래 열어 둔 탭은 새 판으로 한 번 새로 불러옴)');

console.log('asst-first-screen: ' + n + ' checks passed');
