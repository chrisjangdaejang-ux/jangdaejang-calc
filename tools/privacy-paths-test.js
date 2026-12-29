/* 개인정보처리방침 ↔ 실제 처리 경로 대조(12/25 calc #654 개인정보 처리 경로 전수 점검 — 대표 지시 21:38 '안내 한 줄만 고치지 말고 모든 경로를 확인해 일치')
   코드에서 확인한 실제 경로를 방침 문장으로 묶어 둔 시험. 코드가 바뀌어 이 시험이 깨지면 방침도 함께 고쳐야 한다는 신호예요.
   실행: node tools/privacy-paths-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const pv = rd('privacy/index.html');
let ok = 0, bad = 0;
const check = (name, cond) => { if (cond) ok++; else { bad++; console.log('  실패: ' + name); } };
const sec = id => { const i = pv.indexOf('id="' + id + '"'); return i < 0 ? '' : pv.slice(i, pv.indexOf('</section>', i) > 0 ? pv.indexOf('</section>', i) : i + 4000); };

/* 1) 말로 묻기 — 이미 공개(config VOICE_ENABLED)라 '검토 중·여는 날부터' 표시 없음, 홈·내 비서는 내 비서 AI 상담(OpenAI)으로, 길잡이는 기기 안 */
const v = sec('voice');
check('음성 항목 제목에 검토 중·여는 날부터 표시 없음', /<h2>말로 묻기·소리로 답하기<\/h2>/.test(v) && !/변호사/.test(v));
check('음성: 홈·내 비서 질문은 내 비서 AI 상담(OpenAI)으로 전달', /홈 질문 칸·내 비서/.test(v) && /OpenAI, 미국/.test(v));
check('음성: 길잡이·단지 찾기는 기기 안·외부 AI로 보내지 않음', /고민 해결 길잡이·단지 찾기/.test(v) && /외부 AI로 보내지 않습니다/.test(v));
check('음성: 없어진 길잡이 AI 항목을 가리키는 문장 없음', !/길잡이 AI 알아듣기를 연 뒤/.test(v) && !/아래 AI 항목/.test(v));
check('음성: 한 번 동의하면 다시 묻지 않음(바뀐 안내만 한 번 더)', /한 번 동의하면 그 기기에서는 다시 묻지 않습니다/.test(v));
check('음성: 내 비서 대화 기기 500개·180일', /최근 500개·180일/.test(v));
check('음성 동의 기록 키는 기기에만(voice.js) — 방침 문장과 같음', /동의 여부와 '소리\+글\/글만' 선택은 이용자 기기에만 기억/.test(v));

/* 2) 내 비서 AI 상담 — 첨부(사진·PDF)는 기기 안에서만 읽음(assets/doc-attach.js·doc-read.js 에 네트워크 전송 없음) */
const a = sec('asstai');
check('#asstai: 첨부에서 읽은 글을 이전 항목에 넣지 않음', !/첨부에서 읽은 글/.test(a) && /사진·PDF 첨부는 이용자 기기 안에서만 읽고 OpenAI 로 보내지 않습니다/.test(a));
const da = rd('assets/doc-attach.js') + rd('assets/doc-read.js');
check('첨부 코드에 서버·외부 전송 없음(fetch·sendBeacon·XMLHttpRequest)', !/\bfetch\(|sendBeacon|XMLHttpRequest/.test(da.replace(/\/\*[\s\S]*?\*\//g, '')));
check('#asstai: OpenAI 응답 저장 끔(store:false) — 서버 코드와 같음', /store:false/.test(a) && /store: false/.test(rd('tools/agent-backend.gs')));

/* 3) 의견 보내기(assets/report.js → 서버 rptAdd 90일, 개발 저장소 사본) */
check('1장: 의견 보내기 행', /<tr id="report">/.test(pv) && /기기 가명/.test(pv) && /화면 캡처 사진/.test(pv));
const gs = rd('tools/agent-backend.gs');
const keep = (/RPT_KEEP_DAYS = (\d+)/.exec(gs) || [])[1];
check('2장: 의견 보내기 보관 기간 = 서버 RPT_KEEP_DAYS(' + keep + '일)', keep && new RegExp('의견 보내기: 받은 날부터 ' + keep + '일').test(pv));
check('3장: 의견 보내기 보관(Google)', /의견 보내기 글·캡처 사진 보관/.test(pv));
check('2장: 개발 저장소에는 접수번호·유형·화면 이름만(대표 12/26 05:02) — tools/report-sync.js 이슈 글과 같음', /개발 저장소\(GitHub\)에는 오류 확인 작업을 위해 접수번호·유형·화면 이름만 옮기고/.test(pv) && !/reports\/shots/.test(rd('tools/report-sync.js')) && !/x\.t\b|x\.q\b/.test(rd('tools/report-sync.js').replace(/\/\*[\s\S]*?\*\//g, '')));

/* 4) 접속 기록 — GitHub Pages·Cloudflare Workers */
check('3장: Cloudflare 접속 정보 처리', /<td>Cloudflare, Inc\.<\/td>/.test(pv) && /자동 호출 기록을 꺼 두고/.test(pv));

/* 5) 9장 변경 이력·맨 위 공지 */
check('맨 위 시행일(12/29 휴대폰 알림)·개정 안내(12/26 공지·같은 날 시행)', /시행일: 2026년 12월 29일/.test(pv) && /개정 안내\(2026년 12월 26일 공지 · 같은 날 시행/.test(pv) && /공지한 날 바로 시행합니다/.test(pv));
check('9장 변경 이력(12/26 · 바로 시행 이유)', /변경 이력: 2026년 12월 26일 공지·시행 — 새로 모으는 항목·새로 보내는 곳이 없는/.test(pv));

/* 6) 공개 화면 글에 '변호사 검토 중' 없음(숨긴 초안 칸·내부 주석은 그대로 — 기능을 열기 전 검토 표시) */
const shown = pv.replace(/<!--[\s\S]*?-->/g, '').replace(/<section[^>]*\bhidden\b[^>]*>[\s\S]*?<\/section>/g, '');
check('보이는 방침 글에 변호사 검토 표시 없음', !/변호사/.test(shown));

console.log(`privacy-paths: ${ok} 통과 · ${bad} 실패`);
if (bad) process.exit(1);
