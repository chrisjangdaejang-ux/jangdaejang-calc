/* '놓치기 쉬운 점:' 줄을 접힌 '설명 더 보기' 밖에 보이게(12/15 13:10 실화면 — 규칙 44가 챙긴 HUG 전세보증 한도가 접힌 칸에 들어가 사용자에게 안 보임)
   실행: node tools/asst-miss-line-test.js  ① 서버 규칙 44 문구·v145 머리말 ② 화면 assistant-hybrid html: 어디에 있든 첫 문단 바로 아래(접힌 칸 앞)에 ③ 목록·굵게 표기도 ④ 없으면 예전 모양 그대로 ⑤ 화면 파일 버전 */
'use strict';
const fs = require('fs'), path = require('path');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const HYB = require('../assets/assistant-hybrid.js');
let ok = 0, bad = 0;
const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 600) : ''); } };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const H = t => HYB.html({ kind: 'ai', t, asOf: [], src: [] }, { esc, href: x => x, row: 1 });
const before = (h, a, b) => h.indexOf(a) >= 0 && (h.indexOf(b) < 0 || h.indexOf(a) < h.indexOf(b));

const gs = read('tools/agent-backend.gs');
check('① 규칙 44(v196 대표 12/22): 주의점은 본문에 자연스럽게 — 한 줄 형식·접힌 칸 없음', /'44\. 먼저 챙겨 주는 비서[^\n]*본문의 주의할 점에 자연스럽게/.test(gs) && !/'44\.[^\n]*설명 더 보기/.test(gs));
check('① 서버 버전 v145 그대로·머리말에 보강 한 줄', /const SERVER_VERSION = 'v(?:1(?:4[6-9]|[5-9]\d)|[2-9]\d\d)';/.test(gs) && /\* v146 변경 요약 한 줄[^\n]*규칙 44 보강/.test(gs));
try { new Function(gs); check('① 서버 파일 문법', true); } catch (e) { check('① 서버 파일 문법', false, e.message); }

const T1 = '10억 전세면 강남구 84㎡대 단지 여러 곳이 후보예요.\n\n후보 설명이 길게 이어져요. 역까지 거리와 학군 이야기.\n\n놓치기 쉬운 점: HUG 전세보증은 수도권 보증금 7억 원까지라 10억 전세는 가입할 수 없어요.\n\n실거주 예정이세요?';
let h = H(T1);
check('② 가운데 문단에 있어도 첫 문단 아래·접힌 칸 앞에 보임', /<p class="hy-miss">놓치기 쉬운 점: HUG 전세보증/.test(h) && before(h, 'hy-miss', 'hy-explain') && h.indexOf('10억 전세면') < h.indexOf('hy-miss'), h);
check('② 경고는 한번만, 나머지 설명 처음부터 공개', (h.split('HUG 전세보증').length === 2) && /<div class="hy-explain">[\s\S]*역까지 거리/.test(h) && !/<details/.test(h), h);
check('② 끝 질문은 그대로 맨 아래 보임', /실거주 예정이세요\?<\/p><\/div><\/div>$/.test(h.replace(/\s+$/, '')) && h.indexOf('역까지 거리') < h.indexOf('실거주 예정이세요?') && !/<details/.test(h), h.slice(-200));
h = H('결론이에요.\n\n- 설명 하나\n- **놓치기 쉬운 점:** 일시적 2주택 처분 기한 3년 · 취득세 중과 여부\n- 설명 둘');
check('③ 목록 속·굵게 표기도 꺼내서 보임(글머리표 없이)', /<p class="hy-miss"><b>놓치기 쉬운 점:<\/b> 일시적 2주택/.test(h) && before(h, 'hy-miss', 'hy-explain') && /<div class="hy-explain">[\s\S]*설명 하나[\s\S]*설명 둘/.test(h), h);
h = H('짧은 답이에요.\n\n놓치기 쉬운 점: 규제지역이라 대출 한도가 줄어요.');
check('③ 나머지가 없으면 접힌 칸 없이 보임', /hy-miss/.test(h) && !/설명 더 보기/.test(h), h);
h = H('답이에요.\n\n설명이에요.');
check('④ 경고 없는 일반 설명도 기본 공개', !/hy-miss/.test(h) && /hy-explain/.test(h) && !/<details/.test(h), h);
check('⑤ 화면 파일 버전 assistant-hybrid v36 이상', +((/assistant-hybrid\.js\?v=(\d+)/.exec(read('assistant/index.html')) || [])[1] || 0) >= 36);
console.log(`asst-miss-line('놓치기 쉬운 점' 보이게): ${ok} 통과 · ${bad} 실패`);
process.exit(bad ? 1 : 0);
