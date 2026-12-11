/* 지역 안 단지 순위 질문 회귀(대표 12/12 08:03 휴대폰 P0 — '대구에서 가장 비싼 아파트는?' → '가장동 삼성래미안1'·증평·전주 후보 되묻기) — 실행: node tools/asst-rank-test.js
   ① 의도: 시·도(별칭 포함) × '가장/제일/젤/최고' × '비싼/싼/거래 많은/평당' × 말끝 변형 — 모두 순위 의도 + 말한 시·도
   ② 모든 시·군·구 이름 × 같은 질문 — 그 구(같은 이름 구가 여러 시·도면 되묻기 amb, 시·도를 같이 말하면 그 시·도 안)
   ③ 이름 충돌: '가장동·제일동·신동·중동' 단지 질문, 단지 안 평형 비교는 순위 의도 아님
   ④ 순위 계산(공개 실거래 일부 tools/fixtures/asst-rank.json): 대구 1위·지역 밖 단지 없음 ⑤ 화면 연결(guide.js 가 단지 찾기 전에 순위·후보를 말한 지역으로 좁힘) */
'use strict';
const fs = require('fs'), path = require('path');
const R = require('../assets/asst-rank.js'), M = require('../assets/mine-core.js');
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'asst-rank.json'), 'utf8'));
const IX = { sido: FX.sido, sgg: FX.sgg, months: FX.months };
let ok = 0, bad = 0; const fails = {};
const check = (n, c, d) => { if (c) ok++; else { bad++; const k = n.split(':')[0]; fails[k] = (fails[k] || 0) + 1; if (fails[k] <= 5) console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 300) : ''); } };

/* ① 시·도 */
const SD = { s00: ['서울', '서울시'], s01: ['부산', '부산광역시'], s02: ['대구', '대구광역시', '대구시'], s03: ['인천'], s04: ['광주', '전남'], s05: ['대전'], s06: ['울산'], s07: ['세종'], s08: ['경기', '경기도'], s09: ['강원', '강원도'], s10: ['충북'], s11: ['충남', '충청남도'], s12: ['전북'], s13: ['경북', '경상북도'], s14: ['경남'], s15: ['제주', '제주도'] };
const MET = [['가장 비싼', 'hi'], ['제일 비싼', 'hi'], ['젤 비싼', 'hi'], ['최고로 비싼', 'hi'], ['가장 싼', 'lo'], ['제일 저렴한', 'lo'], ['젤 싼', 'lo'], ['거래 제일 많은', 'vol'], ['가장 많이 거래된', 'vol'], ['거래량 젤 많은', 'vol'], ['평당가 제일 비싼', 'pp'], ['3.3㎡당 가장 비싼', 'pp']];
const TAIL = ['아파트는?', '아파트 어디야', '아파트 알려줘', '아파트가 어디예요?', '단지 top 5', '아파트 어디에요ㅋ', '아파트'];
const PART = ['', '에서', '에서는', '에'];
let nQ = 0;
for (const [id, names] of Object.entries(SD)) for (const nm of names) for (const [w, m] of MET) for (const tl of TAIL) for (const pt of PART) {
  const q = `${nm}${pt} ${w} ${tl}`; nQ++;
  const it = R.intent(q), rg = R.regionOf(q, IX);
  check(`시도 의도: ${q}`, it && it.metric === m, it);
  check(`시도 지역: ${q}`, rg && rg.kind === 'sido' && rg.id === id, rg);
}
/* 말 순서 바꿈·띄어쓰기 없음 */
[['가장 비싼 아파트 대구에서 어디야', 's02', 'hi'], ['대구가장비싼아파트', 's02', 'hi'], ['비싼 아파트 순위 부산', 's01', 'hi'], ['서울 대장 아파트 어디예요', 's00', 'hi'], ['경기도에서 거래량 많은 단지 탑10', 's08', 'vol']]
  .forEach(([q, id, m]) => { nQ++; const it = R.intent(q), rg = R.regionOf(q, IX); check(`어순: ${q}`, it && it.metric === m && rg && rg.id === id, { it, rg }); });

/* ② 모든 시·군·구 */
const byName = {}; Object.entries(FX.sgg).forEach(([c, g]) => { (byName[g.name] = byName[g.name] || []).push(c); });
const short = s => (FX.sido.find(x => x.name === s) || {}).short || s;
for (const [code, g] of Object.entries(FX.sgg)) {
  const q = `${g.name}에서 가장 비싼 아파트는?`; nQ++;
  const rg = R.regionOf(q, IX), dup = byName[g.name].length > 1, one = Object.values(FX.sgg).filter(x => x.sido === g.sido).length === 1, sdId = (FX.sido.find(x => x.name === g.sido) || {}).id;
  if (one) { check(`구 하나뿐인 시·도: ${q}`, rg && (rg.id === sdId), rg); continue; }
  if (dup) check(`구 같은 이름 되묻기: ${q}`, rg && (rg.kind === 'amb' || (rg.kind === 'sido')) , rg);
  else check(`구 지역: ${q}`, rg && rg.kind === 'sgg' && rg.codes.indexOf(code) >= 0 && rg.codes.every(c => FX.sgg[c].sido === g.sido), rg);
  const q2 = `${short(g.sido)} ${g.name} 제일 싼 아파트`; nQ++;
  const r2 = R.regionOf(q2, IX);
  check(`시도+구: ${q2}`, r2 && r2.kind === 'sgg' && r2.codes.indexOf(code) >= 0 && r2.codes.every(c => FX.sgg[c].sido === g.sido), r2);
}

/* ③ 이름 충돌 — 단지·평형 질문은 순위 아님 */
['가장동 삼성래미안1 시세', '가장동 아파트 시세', '제일동 아파트 얼마', '신동 래미안 실거래', '중동 아파트 전세', '은마에서 가장 비싼 평형', '헬리오시티 제일 비싼 층', '강남구 가장 비싼 빌라', '가장 좋은 대출 상품', '제일 중요한 게 뭐예요?', '최고 금리 얼마예요']
  .forEach(q => { nQ++; check(`의도 아님: ${q}`, !R.intent(q), R.intent(q)); });
check('cleanName: 의도 말 지움', R.cleanName('대구에서 가장 비싼 아파트') === '대구 아파트', R.cleanName('대구에서 가장 비싼 아파트'));
check('지역 없음: 순위 의도만(화면이 지역을 물음)', R.intent('가장 비싼 아파트 어디야') && !R.regionOf('가장 비싼 아파트 어디야', IX));
check('경기 광주 → 경기 광주시(전남광주 아님)', (R.regionOf('경기 광주 가장 비싼 아파트', IX) || {}).id === 's08');
check('광주 → 광역(전남광주)', (R.regionOf('광주에서 제일 비싼 아파트', IX) || {}).id === 's04');
check('수원 → 수원시 4개 구', ((R.regionOf('수원 가장 비싼 아파트', IX) || {}).codes || []).length === 4);

/* ④ 순위 계산 — 대구 */
const D = R.regionOf('대구에서 가장 비싼 아파트는?', IX), gu = c => (FX.sgg[c] || {}).name;
const hi = R.rank(FX.units, FX.months, M, { metric: 'hi' });
check('대구 가장 비싼 1위: 수성구 두산위브더제니스', hi.rows[0] && hi.rows[0].apt === '두산위브더제니스', hi.rows[0]);
check('가격 내림차순', hi.rows.every((r, i) => !i || hi.rows[i - 1].price >= r.price));
const pp = R.rank(FX.units, FX.months, M, { metric: 'pp' }); check('3.3㎡당 1위: 수성범어W', pp.rows[0] && pp.rows[0].apt === '수성범어W', pp.rows[0]);
const lo = R.rank(FX.units, FX.months, M, { metric: 'lo' }); check('가장 싼 1위: 달성군 평광현대4(전용 40㎡ 이상)', lo.rows[0] && lo.rows[0].apt === '평광현대4' && lo.rows.every(r => r.area >= 40), lo.rows[0]);
const vol = R.rank(FX.units, FX.months, M, { metric: 'vol' }); check('거래 많은 1위: 대구월배2차아이파크', vol.rows[0] && vol.rows[0].apt === '대구월배2차아이파크', vol.rows[0]);
const su = R.rank(FX.units, FX.months, M, { metric: 'hi', codes: ['27260'] }); check('수성구로 좁히면 수성구 단지만', su.rows.length && su.rows.every(r => r.code === '27260'));
const C = R.card(hi, D, 'hi', gu);
check('카드: 지역·기준 기간·출처·호가 구분', /대구광역시/.test(C.head) && /2026년 \d+월~2026년 \d+월 계약 국토교통부 실거래/.test(C.asOf) && /호가/.test(C.ex) && C.ex2.length === hi.rows.length && /수성구 범어동 두산위브더제니스/.test(C.ex2[0][0]), C);
check('카드: 가장동 단지 후보 없음', !JSON.stringify(C).includes('가장동'));
check('카드(거래 많은): 최근 1년', /최근 1년/.test(R.card(vol, D, 'vol', gu).asOf));

/* ⑤ 화면 연결 */
const GJ = fs.readFileSync(path.join(__dirname, '..', 'assets', 'guide.js'), 'utf8');
check('guide.js: 순위 의도를 단지 이름 찾기·실제 AI 먼저보다 앞에서', GJ.indexOf("script('assets/asst-rank.js?v=1')") > 0 && GJ.indexOf('JDJ_ARANK') < GJ.indexOf('const aiFirstOn') && GJ.indexOf("stat('guide_rank'") > 0);
check('guide.js: 후보 단추는 말한 지역 안에서만(narrowC)', /말한 지역 밖 후보는 내지 않음/.test(GJ) && /if \(!cs\.length\) cs = null;/.test(GJ));

console.log(`asst-rank(지역 순위·의도 말·이름 충돌): 질문 ${nQ}개 · ${ok} 통과 · ${bad} 실패`);
if (bad) { console.log('실패 갈래:', JSON.stringify(fails)); process.exitCode = 1; }
