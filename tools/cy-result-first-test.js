// 청약 가점 화면: 결과가 나오면 첫 화면 맨 위(engine #49 대표 12/6 화면 배열 원칙) — 구조 회귀 검사
const fs = require('fs'), path = require('path');
const s = fs.readFileSync(path.join(__dirname, '..', 'chungyak', 'index.html'), 'utf8');
let ok = 0, bad = 0;
const t = (name, c) => { if (c) ok++; else { bad++; console.log('FAIL', name); } };
t('소개·안내 접는 규칙', /body\.cyr \.wrap>h1[^{]*body\.cyr #areaStrip\{display:none!important\}/.test(s));
t('결과를 그리면 결과 모드', s.includes("$('wiz').hidden = true; $('result').hidden = false; cyMode(true);"));
t('다시 입력·뒤로 가기는 결과 모드 해제', (s.match(/\$\('result'\)\.hidden = true; cyMode\(false\);/g) || []).length === 2);
t('질문 다 답하면 맨 위로', s.includes("if (scroll) { window.scrollTo(0, 0);"));
t('점수만 넣으면 단지별 진단으로', /quickGo[\s\S]{0,600}\$\('gen'\)\.scrollIntoView\(\{ block: 'start' \}\);/.test(s));
t('알림 받기 줄은 지우지 않고 단지별 진단 아래로 옮김', /function cyMode\(on\)[\s\S]{0,400}g\.parentNode\.insertBefore\(al, g\.nextSibling\)[\s\S]{0,80}st\.parentNode\.insertBefore\(al, st\.nextSibling\)/.test(s));
t('알림 받기 줄 1개 유지', (s.match(/href="..\/my\/alerts\/#cyT"/g) || []).length === 1);
console.log(`cy-result-first-test ${ok}/${ok + bad}`); if (bad) process.exit(1);
