/* 12/28 화면 실사용 시험에서 찾은 것 회귀 — node tools/bigfont-num-search-test.js
   ① 갈아타기 타이밍(switch/timing/) '24개월 총 주거비' 카드: 휴대폰 글자 160%에서 '2,97 / 5만 원'처럼 숫자가 쪼개짐 → 숫자는 한 덩어리, 좁으면 카드가 두 줄
      (화면 검사는 tools/screen-fit-test.js ⑥ '숫자가 두 줄로 쪼개짐')
   ② 전월세 단지 찾기: 이름을 쓰는 중인 글 '계림아이파크에'(계림아이파크에스케이뷰)가 0건 — 꼴 바꾸기 전 이름에 글자 그대로 들어 있으면 찾음
   ③ 전월세 빌라 찾기: '범서읍 굴화리 세영빌라'·'설악면 송산리 청아빌라'가 0건 — 읍·면 이름은 떼고 찾음 */
'use strict';
const fs = require('fs'), path = require('path');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('실패', m, x === undefined ? '' : JSON.stringify(x)); } };
const tm = fs.readFileSync(path.join(__dirname, '..', 'switch/timing/index.html'), 'utf8');
t(/\.cards\{display:grid;grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,6em\),1fr\)\)/.test(tm), '① 카드 칸 = 글자 크기 기준(6em) — 큰 글씨면 두 줄');
t(/\.cd \.v \.nw,\.cd \.v small\{white-space:nowrap\}/.test(tm) && /<div class="v"><span class="nw">\$\{n0\(x\.v\)\}<\/span>/.test(tm), '① 숫자는 한 덩어리(nowrap)');
const M = require('../assets/mine-core.js'); global.window = { JDJ_MINE: M }; const R = require('../assets/rent-core.js');
const d = { apt: '계림아이파크에스케이뷰', dong: '계림동', jibun: '1', al: [], n: 5, bands: [] };
t(M.matchDanji(d, '계림아이파크에') != null && M.matchDanji(d, '계림아이파크') != null, '② 쓰는 중인 이름도 찾음');
t(M.matchDanji({ apt: '래미안', dong: '대치동', jibun: '1', al: [], n: 1, bands: [] }, '래미안에스') == null, '② 이름보다 긴 글은 안 맞음');
const g = new Map([['a', { key: 'a', dong: '범서읍 굴화리', jibun: '1', name: '세영빌라', bands: [], n: 3 }], ['b', { key: 'b', dong: '설악면 송산리', jibun: '2', name: '청아빌라', bands: [], n: 3 }], ['c', { key: 'c', dong: '범서읍 구영리', jibun: '3', name: '세영빌라', bands: [], n: 9 }]]);
const nm = q => R.searchBld(g, q).map(x => x.dong + ' ' + x.name);
t(JSON.stringify(nm('범서읍 굴화리 세영빌라')) === JSON.stringify(['범서읍 굴화리 세영빌라']), '③ 읍·면 + 리 + 이름 → 그 리 건물', nm('범서읍 굴화리 세영빌라'));
t(JSON.stringify(nm('설악면 송산리 청아빌라')) === JSON.stringify(['설악면 송산리 청아빌라']), '③ 설악면 송산리 청아빌라', nm('설악면 송산리 청아빌라'));
t(nm('범서읍 세영빌라').length === 2, '③ 읍·면 + 이름 → 그 이름 건물 모두', nm('범서읍 세영빌라'));
console.log(`큰 글씨 숫자·전월세 찾기 시험: 통과 ${ok} · 실패 ${bad}`);
process.exit(bad ? 1 : 0);
