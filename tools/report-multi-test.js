/* 오류 의견 접수 고침(12/27 실사용 — 아이폰 카카오톡 안 브라우저) 확인: node tools/report-multi-test.js
   ① 캡처 여러 장(12/28 대표 승인 10장까지 · 장마다 따로 보냄 · 합계가 넘치면 큰 장부터 더 줄임) ② 키보드가 떠도 [보내기](visualViewport·붙박이 단추·바깥 눌림 무시)
   ③ 함께 보내는 답 요약은 첫 문단만(표 숫자 되풀이 없음) ④ 실패 이유·[다시 보내기]·서버 접수 확인(rptGet)
   실제 화면 확인은 playwright(아이폰 390·카카오톡 UA, 안드로이드 412) — 결과는 PR 본문 */
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
global.window = undefined;
let pass = 0, fail = 0; const check = (n, c, x) => { if (c) pass++; else { fail++; console.log('  실패:', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const src = fs.readFileSync(path.join(ROOT, 'assets/report.js'), 'utf8');
const box = {}; new Function('window', 'globalThis', 'self', src + '\n;return 0;')(box, box, box);
const R = box.JDJ_REPORT, T = R._t;
const md = '대출 한도 계산 결과예요. 연소득 6,000만 원이면 4억 원까지예요.\n\n| 구분 | 한도 |\n|---|---|\n| 4억 원 | 6억 원 |\n| 4억 원 | 6억 원 |\n\n- 참고';
check('요약: 첫 문단만', T.ansCut(md) === '대출 한도 계산 결과예요. 연소득 6,000만 원이면 4억 원까지예요.', T.ansCut(md));
check('요약: 되풀이 묶음은 한 번', T.ansCut('대출 한도 계산 4억 원 6억 원 4억 원 6억 원 4억 원 6억 원') === '대출 한도 계산 4억 원 6억 원', T.ansCut('대출 한도 계산 4억 원 6억 원 4억 원 6억 원 4억 원 6억 원'));
check('요약: 표로 시작해도 글이 나옴', /4억/.test(T.ansCut('| 4억 원 | 6억 원 |\n\n한도는 4억 원이에요. 소득 기준이에요.')), T.ansCut('| 4억 원 | 6억 원 |\n\n한도는 4억 원이에요. 소득 기준이에요.'));
check('캡처 10장까지', T.SHOT_MAX === 10 && (src.match(/accept="image\/\*" multiple hidden/g) || []).length >= 2 && /10장까지/.test(src));
check('여러 장은 장마다(접수 뒤 장 번호로 한 장씩 rptShot — 12/28 독립 QA) · 접수 몸통에는 사진 없음 · 합계 3.1MB 넘으면 장당 몫으로 줄임', /action: 'rptShot', id: S\.sent\.id, rk: S\.sent\.rk, k: p\.k, img: p\.b/.test(src) && /delete B\.img; delete B\.imgs;/.test(src) && T.SHOT_TOTAL === 3100000 && /var per = Math\.floor\(SHOT_TOTAL \/ list\.length\)/.test(src) && !/function combine\(/.test(src));
check('키보드: visualViewport 로 창 높이 맞춤', /visualViewport/.test(src) && /bg\.style\.height = v\.height \+ 'px'/.test(src));
check('키보드: [보내기]는 창 아래에 붙박이', /#jrp \.go\{[^']*position:sticky;bottom:0/.test(src));
check('바깥 눌림: 쓴 글·캡처가 있으면 안 닫힘·키보드 직후 0.8초 무시', /if \(busy \|\| Date\.now\(\) - vt < 800\) return;/.test(src));
check('실패 이유 나눔', /끊겨/.test(T.failText({ err: 'offline' })) && /30초/.test(T.failText({ err: 'timeout' })) && /오류 500/.test(T.failText({ err: 'http500' })) && T.failText({ err: '잠시 뒤 다시 보내 주세요.' }) === '잠시 뒤 다시 보내 주세요.');
check('실패하면 [다시 보내기]', /go\.textContent = '다시 보내기'/.test(src));
check('접수 뒤 서버 확인(rptGet — 실제 저장된 장 번호·질문·답 저장 여부)', /action: 'rptGet', items: \[\{ id: x\.id, rk: x\.rk \}\]/.test(src) && /it\.ks\.indexOf\(p\.k\)/.test(src) && /서버에 접수된 것을 확인했어요/.test(src));
check('접수번호 모양이 맞을 때만 성공', /\/\^r\[a-f0-9\]\{14\}\$\/\.test\(String\(r\.id/.test(src));
check('쓰던 글 지키기(카카오톡 안 브라우저가 사진 고른 뒤 다시 불러와도)', /sessionStorage\.setItem\(DRAFT/.test(src));
const idx = fs.readFileSync(path.join(ROOT, 'assistant/index.html'), 'utf8');
check('내 비서: 답 요약은 첫 문단(표·접수 줄 제외)', /closest\('\.erl,table,\.tbl,\.qs2'\)/.test(idx) && !/querySelectorAll\('p,li,h3,td'\)/.test(idx));
console.log(`오류 의견 접수 고침: 통과 ${pass} · 실패 ${fail}`);
process.exit(fail ? 1 : 0);
