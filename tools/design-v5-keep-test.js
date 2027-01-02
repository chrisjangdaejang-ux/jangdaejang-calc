/* 디자인 v5 를 입히며 있던 기능이 빠지지 않았는지 — 실행: node tools/design-v5-keep-test.js (브라우저 없이)
   총괄 2027-01-02 '시안에 없다고 뺀 것 중 운영에 있던 것은 없어야 한다'. 연결 전 화면의 단추·링크·입력칸 목록(tools/fixtures/controls-before-v5.json, 연결 전 main 의 visible-controls.json 그대로)과
   지금 목록(tools/visible-controls.json — 실제 화면과 같은지는 visible-controls-test 가 브라우저로 확인)을 하나씩 짝지음. 이름이 바뀐 것은 같은 목적지로 가는 새 링크가 있을 때만 인정 */
'use strict';
const A = require('./fixtures/controls-before-v5.json'), B = require('./visible-controls.json');
const REN = { 'button:질문 보내기': 'button:전송', 'a:오늘의 비서톡› → /assistant/': '#h2Talk' };   // 이름만 바뀐 것(같은 칸의 같은 동작 · 비서톡 보기)
const dest = s => { const i = s.lastIndexOf(' → '); return i < 0 ? '' : s.slice(i + 3).replace(/ #\d+$/, ''); }, bare = s => s.replace(/ #\d+$/, '');
/** → {same, renamed, lost:[…]} */
function compare(a, b) {
  const r = { n: 0, same: 0, renamed: 0, joined: [], lost: [] };
  for (const pg in a) { const left = (b[pg] || []).slice(), miss = []; for (const x of a[pg]) { r.n++; const i = left.indexOf(x); if (i >= 0) { left.splice(i, 1); r.same++; } else miss.push(x); }
    for (const x of miss) { const i = left.findIndex(y => REN[bare(x)] === bare(y) || (dest(x) && dest(x) === dest(y))); if (i >= 0) { left.splice(i, 1); r.renamed++; } else if (dest(x) && b[pg] && b[pg].some(y => dest(y) === dest(x))) r.joined.push(pg + ' ' + x);   // 한 화면에 같은 곳으로 가는 링크가 둘이던 것이 하나로
      else r.lost.push(pg + ' ' + x); } }
  return r;
}
let pass = 0, fail = 0; const check = (t, ok, x) => { ok ? pass++ : (fail++, console.log('  실패: ' + t + (x === undefined ? '' : ' ' + JSON.stringify(x)))); };
const r = compare(A, B);
check(`연결 전 화면 ${Object.keys(A).length}가지의 기능 ${r.n}개 가운데 빠진 것 0`, r.n > 2000 && !r.lost.length, r.lost.slice(0, 20));
check('하나로 합친 중복 링크는 홈의 두 가지(내 집 마련 · 전세 안전)뿐', r.joined.length === 6 && r.joined.every(x => /^홈 .*(\/buy\/|\/jeonse\/safety\/)$/.test(x)), r.joined);
/* 시험이 정말 잡는지: 링크 하나·단추 하나·화면 하나를 빼 봄 */
{ const k = Object.keys(B)[0], C = JSON.parse(JSON.stringify(B)), i = C[k].findIndex(x => dest(x) && C[k].filter(y => dest(y) === dest(x)).length === 1); C[k].splice(i, 1); check('링크 하나를 빼면 잡음', compare(A, C).lost.length >= 1);
  const D = JSON.parse(JSON.stringify(B)); for (const p in D) D[p] = D[p].filter(x => bare(x) !== 'button:전송'); check('전송 단추를 빼면 잡음', compare(A, D).lost.length >= 1); const E = Object.assign({}, B); delete E[k]; check('화면 하나가 통째로 없으면 잡음', compare(A, E).lost.length === A[k].length, compare(A, E).lost.length); }
console.log(`design-v5-keep: ${pass} 통과 · ${fail} 실패 — 연결 전 ${r.n}개: 그대로 ${r.same} · 같은 곳으로 이름만 바뀜 ${r.renamed} · 중복 링크를 하나로 ${r.joined.length} · 빠짐 ${r.lost.length}`); process.exit(fail ? 1 : 0);
