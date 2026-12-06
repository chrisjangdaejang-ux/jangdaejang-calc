// 전월세 화면: 집을 고르면 결과가 첫 화면 맨 위(engine #49 대표 12/6 화면 배열 원칙) — 구조 회귀 검사
const fs = require('fs'), path = require('path');
const s = fs.readFileSync(path.join(__dirname, '..', 'jeonse', 'index.html'), 'utf8');
let ok = 0, bad = 0;
const t = (name, c) => { if (c) ok++; else { bad++; console.log('FAIL', name); } };
t('소개·찾기 칸 접는 규칙', /body\.dj main\.wrap>h1[^{]*body\.dj #findSec\{display:none!important\}/.test(s));
t('아파트·빌라·오피스텔 결과 맨 위 [다른 집 찾기]', s.includes("$('res').innerHTML = djBar() + `\n  <div class=\"panel\">\n    <div class=\"dhead\">"));
t('단독·다가구 결과에도', (s.match(/innerHTML = djBar\(\) \+/g) || []).length === 2);
t('결과를 그린 뒤 djOn 두 곳', (s.match(/\$\('res'\)\.hidden = false; djOn\(\);/g) || []).length === 2);
t('종류 바꾸면 접기 해제', s.includes("CUR = null; document.body.classList.remove('dj');"));
t('다른 집 찾기 = 접기 해제 + 찾기 칸', /b\.onclick = \(\) => \{ document\.body\.classList\.remove\('dj'\); \$\('findSec'\)\.scrollIntoView/.test(s));
t('처음 열 때만 맨 위로(평형 바꿀 때 제자리)', /const fresh = !document\.body\.classList\.contains\('dj'\);[\s\S]{0,80}if \(fresh\) window\.scrollTo\(0, 0\)/.test(s));
console.log(`jeonse-dj-test ${ok}/${ok + bad}`); if (bad) process.exit(1);
