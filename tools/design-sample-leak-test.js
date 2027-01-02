/* 합격 디자인 v5(2단계 홈·공통, 3단계 지도) 시안의 가상 자료가 제품 파일에 섞이지 않았는지 — 대표 2027-01-02 '시안의 가상 데이터는 운영 서비스에 사용하지 말 것'.
   시안의 자료 상수(가상 건물·거래·소식·통계·지역)에서 뽑은 이름·주소·식별 번호는 제품 파일 전부에서,
   가상 숫자는 디자인을 입힌 파일에서 찾아요(같은 숫자가 다른 화면의 법령·설명에 우연히 있을 수 있어 범위를 나눔).
   실행: node tools/design-sample-leak-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const S = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/design-v5-sample.json'), 'utf8'));
/* 디자인을 입힌 파일 — 새로 입히면 여기에 더하기 */
const DESIGNED = ['index.html', 'map/index.html', 'assets/aplus.css', 'assets/layout.css', 'assets/tabbar.js', 'assets/home2.js', 'assets/home2.css', 'assets/map-engine.js', 'assets/map-kinds.js', 'assets/map-bld.js', 'assets/map-stats.js', 'assets/bldmap.js', 'assets/bldmap-core.js', 'assets/map-v5.css'];
const ids = new RegExp(S.ids);
const findPlaces = t => S.places.filter(x => t.includes(x)).concat((ids.exec(t) || []).slice(0, 1));
/* 숫자는 앞뒤가 숫자가 아닐 때만(1,280㎡ 가 11,280㎡ 에 걸리지 않게) */
const findNums = t => S.numbers.filter(x => { for (let i = t.indexOf(x); i >= 0; i = t.indexOf(x, i + 1)) { const a = t[i - 1] || '', b = t[i + x.length] || ''; if (!/[\d.,]/.test(a) && !(/\d$/.test(x) && /[\d.,]/.test(b))) return true; } return false; });

let fail = 0;
const bad = m => { fail++; console.log('  실패: ' + m); };
/* 도구 스스로 점검: 일부러 넣은 가상 자료는 반드시 잡음 */
if (!findPlaces('<b>' + S.places[0] + ' 단지</b>').length || !findPlaces('예시-101-0001').length || !findPlaces('서울 예시구 예시동 101').length || !findNums('값 ' + S.numbers[0]).length) bad('가상 자료를 넣어도 못 찾음(시험 도구 오류)');
if (S.places.length < 20 || S.numbers.length < 200) bad('대조할 가상 자료가 너무 적음 ' + S.places.length + '·' + S.numbers.length);

let n = 0;
(function walk(d) {
  for (const f of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
    const rel = d ? d + '/' + f.name : f.name;
    if (!d && /^(\.git|node_modules|tools|docs|PROGRESS\.md)$/.test(f.name)) continue;
    if (/^(apt|villa\/z|sitemaps)$/.test(rel)) continue;   // 공공 실거래로 자동으로 만든 단지·구역 화면 — 사람이 쓴 글이 아니고, 실제 건물 이름이 우연히 같을 수 있음
    if (f.isDirectory()) { walk(rel); continue; }
    if (!/\.(html|js|css|json|webmanifest|txt|xml|svg)$/.test(f.name)) continue;
    n++; const hit = findPlaces(fs.readFileSync(path.join(ROOT, rel), 'utf8')); if (hit.length) bad(rel + ' 에 시안의 가상 건물·지역: ' + hit.join(', '));
  }
})('');
for (const f of DESIGNED) {
  if (!fs.existsSync(path.join(ROOT, f))) { bad('디자인을 입힌 파일이 없음: ' + f); continue; }
  const hit = findNums(fs.readFileSync(path.join(ROOT, f), 'utf8')); if (hit.length) bad(f + ' 에 시안의 가상 숫자: ' + hit.join(', '));
}
console.log(`design-sample-leak-test: 제품 파일 ${n}개 × 이름·지역 ${S.places.length}종 + 식별 번호, 디자인 파일 ${DESIGNED.length}개 × 숫자 ${S.numbers.length}종 대조, ${fail} 실패`);
process.exit(fail ? 1 : 0);
