/* 비서톡 알림 길에 자동 뉴스 카드 없음 · 부동산 아닌 제목은 소식 아님 — 실행: node tools/push-no-hot-test.js
   대표 12/14 08:26 '원고 대신 뜨는 자동 뉴스 카드 없애' → 화면만 고쳐서 알림 길(sw.js)엔 남아 있었음 → 12/18 아침 '이슈·알림 지금은 구조대가 없다'(대표 10:43) */
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0; const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got)); } };
const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
check('알림 길(sw.js asstMsgs): 자동 뉴스(hot) 거름', /const msgs = \(msgs0 \|\| \[\]\)\.filter\(m => m && m\.kind !== 'hot'\);/.test(sw) && /const msgs0 = A\.proactive\(/.test(sw));
const pg = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8');
check('화면 길: 자동 뉴스(hot) 거름 유지', /MSGS = MSGS\.filter\(function \(m\) \{ return m\.kind !== 'hot'; \}\);/.test(pg));
global.window = global; const A = require('../assets/assistant-core.js'); const off = A.offTopic || (window.JDJ_ASST && window.JDJ_ASST.offTopic);
const NC = require('./news-collect.js');
[['지금은 구조대가 없다', true], ['LH, 청약플러스까지 IT 서비스관리 국제표준 인증 확대', true], ['서울 아파트값 3주 연속 하락', false], ['디에이치 반포124 입주자모집공고', false], ['기준금리 동결', false], ['청라 7호선 개통 지연', false], ['전세사기 피해 지원 확대', false]]
  .forEach(([t, w]) => { check(`화면·알림 소식 거름: '${t}' → ${w ? '뺌' : '남김'}`, off(t) === w, off(t)); check(`모으는 쪽 거름: '${t}' → ${w ? '뺌' : '남김'}`, NC.isOff(t) === w, NC.isOff(t)); });
console.log(`비서톡 자동 뉴스 카드 없음: ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
