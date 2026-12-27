/* 지도 찾기: '동·구 이름 + 단지 이름'인데 받아 둔 시·도(보통 서울)에 그 단지가 없을 때 — 실행: node tools/map-search-region-hint-test.js </dev/null
   화면 실사용 시험 12/27(tools/page-sweep/map-sweep.js): 서울 지도에서 '학익동 힐스테이트학익'·'가흥동 화성리버빌1'·'교동리 대진그린피아'를 찾으면
   땅·단독 동 줄만 나오고 그 아파트는 안 나왔음(전국 찾기를 결과가 하나도 없을 때만 했기 때문) · '흥덕구 세원'은 그 구 단지가 아래로 밀리고 운천동 '세원'이 5번째.
   ① 코드 확인 ② regionHint 를 떼어 작은 가짜 색인으로 돌려 봄 */
const fs = require('fs'), path = require('path');
const map = fs.readFileSync(path.join(__dirname, '..', 'map/index.html'), 'utf8');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got)); } };
check('검색어의 시·군·구 이름으로 그 시·도를 먼저 받음(hint.ids)', /hint = sq \? \{ ids: \[\], codes: new Set\(\) \} : regionHint\(q\)/.test(map) && /\[\.\.\.new Set\(\[\.\.\.hint\.ids, centerSido\(\)/.test(map));
check('그 구 단지 먼저 · 그 안에서 이름이 똑같은 단지 먼저', /res\.sort\(\(a, b\) => inH\(a\) - inH\(b\) \|\| same\(a\) - same\(b\)\)/.test(map));
check('단지가 안 맞고 동·땅·빌라 줄만 있으면 전국 단지도 찾음(두 낱말 이상, 용도 검색 아님)', /if \(!sq && showAq && !bq\.want && !res\.length && nTok >= 2 && \(regionRows\(q\)\.length \|\| krows0\(kq\) \|\| bq\.list\.length\)\) \{\s*const match = await nationwideAsk\(q\);/.test(map));
check('전국 찾기 결과 시·도 자료를 받고 다시 찾음', (map.match(/const needSd = \[\.\.\.new Set\(res\.filter\(x => !x\.m\)\.map\(x => x\.id\)\)\]/g) || []).length >= 2);
/* ② regionHint 실행 */
const m = /function regionHint\(q\)\{[\s\S]*?\n\}\n/.exec(map);
check('regionHint 함수 있음', !!m);
if (m) {
  const IX = { sido: [{ id: 's08', name: '충청북도' }, { id: 's03', name: '인천광역시' }, { id: 's00', name: '서울특별시' }, { id: 's01', name: '부산광역시' }, { id: 's02', name: '대구광역시' }],
    sgg: { '43113': 1, '28177': 1, '11140': 1, '26110': 1, '27110': 1, '28110': 1 } };
  const NM = { '43113': ['충청북도', '청주시 흥덕구'], '28177': ['인천광역시', '미추홀구'], '11140': ['서울특별시', '중구'], '26110': ['부산광역시', '중구'], '27110': ['대구광역시', '중구'], '28110': ['인천광역시', '중구'] };
  const sggName = c => NM[c] ? NM[c][1] : '', sggOf = c => ({ sido: NM[c] ? NM[c][0] : '' });
  const regionHint = new Function('IX', 'sggName', 'sggOf', m[0] + '; return regionHint;')(IX, sggName, sggOf);
  const a = regionHint('흥덕구 세원');
  check("'흥덕구 세원' → 충북 먼저·흥덕구 코드·남은 이름 '세원'", a.ids.join() === 's08' && a.codes.has('43113') && a.rest === '세원', { ids: a.ids, codes: [...a.codes], rest: a.rest });
  const b = regionHint('중구 현대');
  check("'중구 현대' → 여러 시·도라 시·도는 안 정함(구 코드만)", b.ids.length === 0 && b.codes.size === 4 && b.rest === '현대', { ids: b.ids, n: b.codes.size, rest: b.rest });
  const c = regionHint('흥덕구');
  check("낱말 하나('흥덕구')면 지역 검색이라 안 함", c.ids.length === 0 && c.codes.size === 0);
  const d = regionHint('청주시 흥덕구 세원');
  check("'청주시 흥덕구 세원' → 충북·남은 이름 '세원'", d.ids.join() === 's08' && d.rest === '세원', { ids: d.ids, rest: d.rest });
  const e = regionHint('학익동 힐스테이트학익');
  check("동 이름은 regionHint 대상 아님(전국 찾기로 처리)", e.ids.length === 0 && e.rest === '학익동힐스테이트학익');
}
console.log(`지도 찾기 지역 낱말·전국 찾기 시험: ${pass}개 통과, ${fail}개 실패`);
process.exit(fail ? 1 : 0);
