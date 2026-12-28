/* 지도 찾기: 단지 이름 속 낱말을 다른 뜻으로 읽던 것 — node tools/map-search-name-word-test.js
   12/28 화면 실사용 시험(tools/page-sweep/map-sweep.js 70 2026-12-28):
   ① '지산서한이다음'(대구 지산동)·'제주 지산19차위더스빌' → '지산'을 지식산업센터로 읽어 공장·창고 거래만 찾음 → '지산'은 낱말 하나(또는 '지산센터')일 때만
   ② '힐스테이트사하역' → '…역'을 역 이름으로 읽어 지하철 승하차 통계만 보이고 단지는 안 나옴 → 역 이름 낱말 하나뿐이면 단지도 찾고,
      이름이 똑같은 단지가 있으면 단지 먼저('강남역'처럼 똑같은 단지가 없으면 예전처럼 통계가 위) */
'use strict';
const fs = require('fs'), path = require('path');
const MB = require('../assets/map-bld.js'), X = require('../assets/stats-index.js'), C = require('../assets/stats-catalog.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('실패', m, x === undefined ? '' : JSON.stringify(x)); } };
/* ① */
for (const q of ['지산서한이다음', '제주 지산19차위더스빌', '지산동 아파트', '수성구 지산동', '지산타운']) { const p = MB.parse(q); t(!MB.wants(p), `'${q}' → 단지 찾기(상가·건물로 안 읽음)`, p); }
for (const q of ['지산 매물', '성수 지산센터', '지식산업센터', '공장 매매', '창고']) { const p = MB.parse(q); t(p.use === 'f' && MB.wants(p), `'${q}' → 공장·창고`, p); }
/* ② */
const E = X.build(C), F = X.find('힐스테이트사하역', { C, R: X.regions({ sido: [], sgg: {} }), E });
t(F.station && !(F.words || []).length, "'힐스테이트사하역' = 역 낱말 하나뿐(st)", { st: F.station, w: F.words });
const F2 = X.find('서면역 승하차', { C, R: X.regions({ sido: [], sgg: {} }), E });
t(F2.station && (F2.words || []).length > 0, "'서면역 승하차' = 통계 말 있음(예전처럼 통계만)", { st: F2.station, w: F2.words });
const mp = fs.readFileSync(path.join(__dirname, '..', 'map/index.html'), 'utf8');
t(/st: !!\(F\.station && !\(F\.words \|\| \[\]\)\.length\)/.test(mp), 'statRows 가 st 를 알려 줌');
t(/if \(sx && sx\.only && !sx\.st\)/.test(mp), '역 낱말 하나뿐이면 통계만 보이고 끝내지 않음');
t((mp.match(/withSt\(/g) || []).length >= 2, '단지 결과에 통계 줄을 함께(똑같은 이름이면 단지 먼저)');
console.log(`지도 찾기 이름 낱말 시험: 통과 ${ok} · 실패 ${bad}`);
process.exit(bad ? 1 : 0);
