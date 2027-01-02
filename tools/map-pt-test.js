/* 지도 점 층(미세먼지 측정소 · 지하철역 승하차) 시험 — 공개 자료(data/air/now.json · data/subway/ride.json · data/poi/*.json)를 그대로 읽어 확인해요.
   실제 측정소·역 이름이나 숫자를 시험 파일에 적지 않아요(공개 파일에서 꺼내 비교). 공개 자료를 받지 못하면(네트워크 없음) 그 부분만 건너뛰어요. */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const DATA = 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/';
const J = async u => { try { const r = await fetch(u); return r.ok ? await r.json() : null; } catch (e) { return null; } };
let fail = 0, n = 0;
const check = (name, ok, info) => { n++; if (ok) console.log('ok  ' + name); else { fail++; console.log('XX  ' + name, info === undefined ? '' : JSON.stringify(info).slice(0, 400)); } };

(async () => {
  const M = require('../assets/map-stats.js');
  check('점 층 두 가지가 층 목록에 있음(air·ride, kind pt)', M.isPt('air') && M.isPt('ride') && !M.isPt('hh'));
  check('통계 모음 항목(cat)과 같은 id', M.layerOf('air').cat === 'air' && M.layerOf('ride').cat === 'ride');

  /* 화면 연결: 지도·통계 모음·찾기 색인 */
  const map = read('map/index.html'), sw = read('sw.js'), cat = read('assets/stats-catalog.js'), six = read('assets/stats-index.js');
  check('지도: 점 층 그리기·패널·범례 연결', /function renderPt\(/.test(map) && /if \(isPt\(REG\.ind\)\) return renderPt\(/.test(map) && /if \(isPt\(REG\.ind\)\) return ptPanel\(/.test(map) && /REG\.ind === 'air' && MST/.test(map));
  check('지도: 미세먼지는 가나다 순 목록(순위를 만들지 않음)', /id === 'air' \? all\.slice\(\)\.sort\(\(a, b\) => ptShort\(a\)\.localeCompare/.test(map));
  check('지도·sw 판 같음(map-stats v2 · stats-catalog v9 · stats-index v2)', /map-stats\.js\?v=3/.test(map) && sw.includes("'./assets/map-stats.js?v=3'") && sw.includes("'./assets/stats-catalog.js?v=10'") && sw.includes("'./assets/stats-index.js?v=3'") && /stats-catalog\.js\?v=10/.test(six));
  check('통계 모음 항목에 지도 층(ml) 연결', /v: 'air', ml: 'air'/.test(cat) && /v: 'ride', ml: 'ride'/.test(cat));

  /* 찾기 색인: '미세먼지'·'승하차 ○○역' → 첫 단추는 통계 모음 바로 보기, 둘째로 지도 */
  global.window = undefined;
  const C = require('../assets/stats-catalog.js'), X = require('../assets/stats-index.js');
  const bjd = JSON.parse(read('assets/bjd.json')), geo = JSON.parse(read('assets/map-geo.json'));
  const R = X.regions(bjd), E = X.build(C);
  const sdName = Object.values(bjd.sd || {})[0][1];   // 공개 법정동 사전의 첫 시·도 이름
  const f1 = X.find(sdName + ' 미세먼지', { C, R, E }), r1 = X.rows(f1, { C, geo });
  const a = r1.find(r => r.it.id === 'air');
  check('미세먼지 찾기 → 지도에서 보기 주소(ri=air)', !!(a && /^map\/\?m=reg&ri=air/.test(a.map)), r1.map(r => [r.it.id, r.href, r.map]));

  /* 공개 자료로 확인 */
  const A = await J(DATA + 'air/now.json'), RD = await J(DATA + 'subway/ride.json');
  if (!A || !RD) { console.log('--  공개 자료를 받지 못해 자료 확인은 건너뛰어요'); }
  else {
    M.setFetch(u => J(/^https?:/.test(u) ? u : 'https://chrisjangdaejang-ux.github.io' + u));
    const P = await M.ptLoad('air');
    const withPos = A.s.filter(r => r[2] != null && r[3] != null && isFinite(r[2]) && isFinite(r[3]));
    check('미세먼지: 위치 있는 측정소 수 = 점 수, 위치 없는 수 = miss', P && P.pts.length === withPos.length && P.miss === A.s.length - withPos.length, P && [P.pts.length, withPos.length, P.miss]);
    const r0 = withPos.find(r => r[7] != null && !r[11]);
    const p0 = r0 && P.pts.find(p => p.name === r0[0] + ' 측정소' && p.lat === +r0[2]);
    check('미세먼지: 측정값·등급 그대로 · 측정 시각은 같은 시각을 읽기 쉬운 표기로(near-core airTime: 24:00 → 다음 날 00:00, 12/27)', !!(p0 && p0.v === +r0[7] && p0.sub === (r0[9] || '') && p0.nums[2].v === require('../assets/near-core.js').airTime(r0[6])), p0);
    check('미세먼지: 등급 색이 에어코리아 등급 글자 그대로', !p0 || !r0[9] || p0.color === M.AIR_COL[r0[9]]);
    const line = M.ptSrcLine(P);
    check('미세먼지 출처 줄: 공공누리 제3유형 · 측정 시각', /공공누리 제3유형/.test(line) && line.indexOf('측정 시각 ' + require('../assets/near-core.js').airTime(A.at)) >= 0, line);
    check('미세먼지: 2차 가공(평균·순위) 값 없음', P.pts.every(p => !('avg' in p) && !('rank' in p)));

    const Q = await M.ptLoad('ride');
    check('승하차: 점이 있음', !!(Q && Q.pts.length > 0), Q && Q.pts.length);
    const names = Object.keys(RD.s), last = RD.months.length - 1;
    const nm = names.find(k => Array.isArray(RD.s[k][1][last]) && Q.pts.some(p => p.st === k.replace(/\([^)]*\)/g, '').replace(/역$/, '').trim()));
    const q0 = nm && Q.pts.find(p => p.st === nm.replace(/\([^)]*\)/g, '').replace(/역$/, '').trim());
    const mm = nm && RD.s[nm][1][last];
    check('승하차: 가장 최근 달 승차·하차 값 그대로', !!(q0 && q0.v === (+mm[0] || 0) + (+mm[1] || 0) && q0.nums[0].v === (+mm[0]).toLocaleString('ko-KR') + '명'), q0);
    check('승하차: 점 + 위치 못 찾은 역 = 자료 역 수', Q.pts.length + Q.miss === names.filter(k => RD.s[k][1].some(x => Array.isArray(x))).length, [Q.pts.length, Q.miss, names.length]);
    check('승하차 출처 줄: 서울 열린데이터광장 · 기준 달', /서울 열린데이터광장/.test(M.ptSrcLine(Q)) && /\d{4}년 \d+월까지/.test(M.ptSrcLine(Q)), M.ptSrcLine(Q));
    check('has(): 두 층 모두 자료 있음', (await M.has('air')) && (await M.has('ride')));
  }
  console.log(`\n${n - fail}/${n} 통과`);
  process.exit(fail ? 1 : 0);
})();
