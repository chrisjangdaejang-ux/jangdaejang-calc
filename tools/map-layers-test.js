/* 지도 통계 층 요약 파일 시험(tools/map-layers-build.js → region/maplayers.json · assets/map-stats.js 'ml' 층)
   ① 고르기 함수: AI 도구 결과 글자를 그대로 옮기고(새 계산 없음), 계산 못 한 값('-')·시·도 값으로 대신한 상권은 비움
   ② 지도 층 값 = 파일 글자 그대로, 시·도 단위(분양가·청약 가점)는 시·도에만
   ③ 화면·통계 모음 연결 · 설치용 작업 파일(map-layers.workflow.yml) 모양
   node tools/map-layers-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const B = require('./map-layers-build.js'), C = require('../assets/stats-catalog.js');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };

(async () => {
  /* ① 고르기 — region_lease 결과 모양(stats-catalog model 을 거친 nums) */
  const lease = C.model({ ok: true, value: { head: '서울 강남구 빌라 매매·전월세 중간값(최근 1년)', rows: ['매매 중간값 — 5억 5,000만 원 — 1052건', '전세 중간값 — 3억 원 — 2672건', '월세(보증금·월세) 중간값 — 4,000만 원 · 월 75만 원 — 4962건', '전세가율(같은 건물 짝) — 55.9% — 짝 357곳', '단순 수익률(연, 같은 건물 짝) — 2.1% — 짝 329곳'] },
    basis: ['서울 강남구 빌라(연립·다세대) 최근 1년(2025.12.25~) 국토교통부 매매·전월세 실거래 중간값 — …'] });
  const L = B.pickLease(lease);
  check('전세가율·수익률 글자 그대로', L && L.jr[0] === '55.9%' && L.jr[1] === '짝 357곳' && L.yl[0] === '2.1%' && L.per === '1년(2025.12.25~', L);
  const L0 = B.pickLease(C.model({ ok: true, value: { head: 'x', rows: ['매매 중간값 — 6,200만 원 — 29건', '전세가율(같은 건물 짝) — - — 짝 0곳', '단순 수익률(연, 같은 건물 짝) — - — 짝 0곳'] } }));
  check("짝이 없어 '-' 인 곳은 비움(0으로 바꾸지 않음)", L0 === null, L0);
  const cv = { rone: [{ area: '서울 › 강남', how: '이 시·군·구 이름이 들어간 상권', items: [{ type: '소규모상가', metric: '공실률', value: '4.0%', raw: 3.985, at: '2026년 3분기' }, { type: '중대형상가', metric: '공실률', value: '11.3%', raw: 11.271, at: '2026년 3분기' }, { type: '중대형상가', metric: '임대료', value: '㎡당 65,776원', raw: 65.776, at: '2026년 3분기' }] }] };
  const c = B.pickComm(cv);
  check('상가: 중대형상가 먼저, 값·분기 그대로', c && c.vac[1] === '11.3%' && c.vac[3] === '2026년 3분기' && c.rent[1] === '㎡당 65,776원', c);
  check('상가: 시·군·구 상권이 없어 시·도 값으로 대신한 곳은 구에 쓰지 않음', B.pickComm({ rone: [{ area: '전남', how: '시·도 전체', items: cv.rone[0].items }] }) === null);
  check('신축 현장: 곳 수·단계 글 그대로', JSON.stringify(B.pickNew({ newbuild: { n: 137, by: ['공사 중 66곳·401세대'] } })) === JSON.stringify({ n: 137, by: ['공사 중 66곳·401세대'] }));
  check('청약 가점: 도구 머리글의 가운데 값만', JSON.stringify(B.pickCy({ head: '서울특별시 … 단지별 최저 가점의 가운데 값 59점' })) === JSON.stringify({ mid: '59점', head: '서울특별시 … 단지별 최저 가점의 가운데 값 59점' }) && B.pickCy({ head: '자료 없음' }) === null);

  /* ② 지도 층 = 파일 글자 */
  const FX = JSON.parse(read('tools/fixtures/map-layers-sample.json'));
  const MST = require('../assets/map-stats.js'); MST.setFetch(async u => /maplayers\.json$/.test(u) ? FX : null);
  const g = FX.g['11680'];
  const v = await MST.get('vjr', '11680', ''), o = await MST.get('oyl', '11680', ''), cvac = await MST.get('cvac', '11680', ''), nb = await MST.get('nb', '11680', '');
  check('빌라 전세가율 = 파일 글자', v && v.main === g.lv.jr[0] && v.sub === g.lv.jr[1] && /국토교통부 실거래/.test(v.asOf) && /집예보 계산 2026\.12\.25/.test(v.asOf), v);
  check('오피스텔 수익률 = 파일 글자', o && o.main === g.lo.yl[0], o);
  check('상가 공실률 = 파일 글자(상권·종류·분기)', cvac && cvac.main === g.c.vac[1] && cvac.nums[0].k.indexOf(g.c.area) === 0, cvac);
  check('신축 현장 곳 수', nb && nb.main === g.nb.n.toLocaleString('ko-KR') + '곳', nb);
  check('값이 없는 구는 null(장흥군 빌라 전세가율 짝 없음)', (await MST.get('vjr', '12770', '')) === null);
  const bp = await MST.get('bp', 's00', ''), cy = await MST.get('cy', 's00', '');
  check('시·도 단위: 분양가·청약 가점은 시·도 코드로만', bp && bp.main === FX.sd.s00.bp[0][1] && cy && cy.main === FX.sd.s00.cy.mid && (await MST.get('bp', '11680', '')) === null, [bp && bp.main, cy && cy.main]);
  { const D2 = { v: 1, at: '2026-12-25', k: ['{g} 근로자 1인당 평균 급여(2024년 귀속)', '매매가격지수(2025년 11월→2026년 11월)', '전세가격지수(2025년 11월→2026년 11월)'], asOf: {}, src: {}, g: { '11680': { inc: [[0, '8,932만 원', '서울 25곳 중 2위']], rix: [[1, '-2.0%', '지수 97.54 → 95.546'], [2, '+3.9%', '지수 97.233 → 101.02']] } }, sd: {} };
    const M2 = require('../assets/map-stats.js'); M2.setFetch(async () => D2);
    const inc = await M2.get('inc', '11680', '강남구'), rix = await M2.get('rix', '11680', '강남구');
    check('이름표 번호 → 글(시·군·구 이름 채움)', inc && inc.nums[0].k === '강남구 근로자 1인당 평균 급여(2024년 귀속)' && inc.main === '8,932만 원', inc);
    check('부동산원 층은 전세가격지수(매매지수는 가격 변화 층에 이미 있음)', rix && rix.main === '+3.9%', rix);
    M2.setFetch(async u => /maplayers\.json$/.test(u) ? FX : null); }
  check('파일에 있는 층만 보임(has)', (await MST.has('vjr')) && (await MST.has('bp')) && !(await MST.has('pop')));
  check('공개 파일이 없으면 사이트 사본(만든 날짜 표시)', await (async () => { MST.setFetch(async u => /assets\/map-layers\.json$/.test(u) ? JSON.parse(JSON.stringify(FX)) : null); const x = await MST.get('vjr', '11680', ''); return x && /사이트 사본/.test(x.asOf); })());

  /* ③ 연결 */
  const map = read('map/index.html'), wf = read('tools/map-layers.workflow.yml');
  check('지도: 시·도 단위 층은 시·도 점에만(구 동그라미 안 그림)', /if \(lv === 'sido' \|\| xSido\(\)\)/.test(map) && /if \(xSido\(\)\) return IX\.sido\.map/.test(map));
  check('지도: 파일에 값이 있는 층만 칩으로', /const XHAS = new Set/.test(map) && /XHAS\.has\(i\.id\)/.test(map));
  check('통계 모음 → 지도 층 바로가기(빌라·오피스텔·상가·신축·분양가·청약)', ['lease_villa', 'lease_offi', 'commmkt', 'supply', 'bp', 'cyscore'].every(id => /ri=/.test(C.mapHrefOf(C.ITEMS.find(i => i.id === id), null, null))));
  check('작업 파일: 생성기 받기·한 파일만 올림·강제 push 없음·추가 비용 없음', /tools\/map-layers-build\.js/.test(wf) && /data\/region\/maplayers\.json/.test(wf) && !/--force|-f origin/.test(wf) && /추가 API 비용 없음/.test(wf));
  check('사이트 사본 있음(모양 같음)', (() => { try { const d = JSON.parse(read('assets/map-layers.json')); return d.v === 1 && d.g && Object.keys(d.g).length > 200 && d.sd; } catch (e) { return false; } })());
  console.log(`지도 통계 층 요약 파일: ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})();
