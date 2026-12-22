/* 원룸·투룸 계산 규칙(assets/oneroom-core.js) + 연결(홈 11칸·sw 캐시·사이트맵·전체 기능) 빠른 시험 — 바깥 자료 없이 CI 에서 돈다.
   화면 끝까지 시험은 tools/oneroom-e2e-test.js(직접 실행). */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const O = require('../assets/oneroom-core.js');
let bad = 0; const check = (nm, ok, info) => { console.log((ok ? '통과 ' : '실패 ') + nm + (ok ? '' : ' ← ' + JSON.stringify(info))); if (!ok) bad++; };

/* 크기 구분 경계 */
check('크기: 33㎡ 원룸 · 33.01㎡ 투룸 · 60㎡ 투룸 · 60.01㎡ 제외 · 값 없음 제외',
  [O.bandOfArea(33), O.bandOfArea(33.01), O.bandOfArea(60), O.bandOfArea(60.01), O.bandOfArea(null), O.bandOfArea(0)].join(',') === '1,2,2,,,', null);
/* 분위수(엑셀 PERCENTILE.INC 와 같은 값) */
const d = O.dist([10, 20, 30, 40]);
check('중간값·사분위 [10,20,30,40] → 25 · 17.5 · 32.5', d.med === 25 && d.p25 === 17.5 && d.p75 === 32.5, d);
check('빈 목록은 n 0', O.dist([]).n === 0, O.dist([]));

/* 가짜 자료: 기준 달 202611, 12개월 = 202512~202611 */
const U = (dong, name, deals) => [dong, name, '40㎡ 이하', '1-1', 20, 0, 0, null, null, null, deals, {}];
const files = { v: { to: '202611', m0: '202311', units: [U('가동', 'A빌라', [
  [20261101, 20, 3, 1000, 50, 0], [20261001, 20, 3, 1000, 60, 1],        // 갱신은 시세에서 뺌
  [20260901, 25, 2, 15000, 0, 0], [20251130, 20, 2, 1000, 99, 0],         // 기간 밖(11월 30일 2025)
  [20260801, 45, 2, 3000, 70, 0]])] },                                     // 투룸
  o: { to: '202611', m0: '202311', units: [U('나동', 'B오피스텔', [[20260701, 30, 9, 500, 70, 2], [20260601, 18, 5, 17000, 0, 0]])] } };
const one = O.rentDeals(files, { band: '1', to: '202611' }), st = O.rentStats(one, '202611', 12);
check('원룸 계약 모으기(투룸 빼고 최신순)', one.map(x => x.ymd).join() === '20261101,20261001,20260901,20260701,20260601,20251130', one.map(x => x.ymd));
check('월세 중간값 = 신규·미기재만, 기간 안(50·70 → 60)', st.wolse.n === 2 && st.wolse.rent.med === 60, st.wolse);
check('전세 중간값(15000·17000 → 16000)', st.jeonse.n === 2 && st.jeonse.dep.med === 16000, st.jeonse);
check('뺀 갱신 1건', st.renew === 1, st.renew);
check('동 고르기', O.rentDeals(files, { band: '1', to: '202611', dong: '나동' }).length === 2, null);
check('투룸', O.rentStats(O.rentDeals(files, { band: '2', to: '202611' }), '202611', 12).wolse.rent.med === 70, null);
const m = O.monthly(one, '202311', '202611', 1);
check('월별 흐름: 3개월 묶음(202611 = 9~11월 신규 월세 50 하나)', m.rent[m.months.indexOf('202611')] === 50, m.rent.slice(-3));
check('월별 흐름: 3건 미만이면 비움(기본)', O.monthly(one, '202311', '202611').rent.every(v => v == null), null);
check('전환율 = 월세×12 ÷ (전세 − 월세 보증금)', O.convRate(16000, 1000, 50) === 4 && O.convRate(1000, 1000, 50) === null, O.convRate(16000, 1000, 50));
/* 매매: 직거래 포함(대표 12/21 '모든 거래 그대로') */
const vh = { ta: { '가동|1-1|A빌라': [[20261001, 20, 3, 10000, 0], [20260901, 20, 3, 5000, 1], [20260801, 50, 3, 30000, 0]] } };
const of = { units: [{ d: '나동', j: '2', n: 'B', t: [[20260501, 25, 4, 12000, 0, 0]] }] };
const sd = O.saleDeals(vh, of, { band: '1', to: '202611' }), ss = O.saleStats(sd, '202611', 12);
check('매매: 원룸 크기·직거래 포함 중간값(5000·10000·12000 → 10000), 직거래 수 1', ss.n === 3 && ss.amt.med === 10000 && ss.direct === 1, ss);
/* 단독·다가구: 계약면적대 그대로 읽기 */
const df = { rm: '201101', m0: '202311', units: [['가동', '30㎡ 미만', 3, 9, [0, 9000, 9500], [0, 500], [0, 40, 45], 19], ['가동', '50~85㎡', 1, 1, [0, 1], [0, 1], [0, 1], 60]] };
const hr = O.houseRows(df, '1');
check('단독·다가구 원룸 = 30㎡ 미만 행만, 마지막 값과 달', hr.length === 1 && hr[0].j.v === 9500 && hr[0].j.at === '201102' && hr[0].wr.v === 45 && hr[0].wr.at === '202312', hr);
check('계약일 표시(날 00 이면 달까지만)', O.ymdDot(20261100) === '26.11' && O.ymdDot(20261105) === '26.11.05', [O.ymdDot(20261100)]);
check('금액 표시', O.won(18630) === '1억 8,630만 원' && O.won(500) === '500만 원' && O.won(20000) === '2억 원', [O.won(18630), O.won(20000)]);

/* 연결 */
const h2 = rd('assets/home2.js'), kinds = (h2.match(/var KINDS = \[([\s\S]*?)\n  \];/) || [])[1] || '';
check('홈 종류 11칸 · 원룸·투룸 → oneroom/', (kinds.match(/\['/g) || []).length === 11 && /\['oneroom\/', 'oneroom', '원룸·투룸'\]/.test(kinds), kinds.slice(-120));
check('홈 줄 맞춤 규칙(휴대폰 마지막 칸 가로 전체 · 640~ 4·4·3)', /last-child:nth-child\(odd\) \{ grid-column: 1 \/ -1; \}/.test(rd('assets/home2.css')) && /nth-child\(n\+9\) \{ grid-column: span 4; \}/.test(rd('assets/home2.css')), null);
const sw = rd('sw.js');
check('sw 캐시에 화면·계산 파일', sw.includes("'./oneroom/'") && sw.includes("'./assets/oneroom-core.js?v=5'"), null);
check('사이트맵·전체 기능·돌아가기 이름', /jangdaejang-calc\/oneroom\/</.test(rd('sitemaps/pages.xml')) && rd('all/index.html').includes('href="../oneroom/"') && rd('assets/back.js').includes("'oneroom/': ['원룸·투룸']"), null);
const pg = rd('oneroom/index.html');
check('화면이 같은 계산 파일을 씀', pg.includes('../assets/oneroom-core.js?v=5'), null);
check("화면 문구에 '실시간'·미래가치 점수 없음", !/실시간|미래가치 점수/.test(pg), null);
console.log(bad ? `실패 ${bad}개` : '모두 통과'); process.exit(bad ? 1 : 0);
