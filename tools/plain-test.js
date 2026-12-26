/* 리포트 '쉬운 말' 문구 도우미(assets/plain-words.js) 검증: node tools/plain-test.js */
require('../assets/plain-words.js');
const P = globalThis.JDJ_PLAIN;
let ok = 0, bad = 0;
const eq = (a, b, m) => { if (a === b) ok++; else { bad++; console.log('FAIL', m, '\n  got:', a, '\n  exp:', b); } };
const has = (a, b, m) => eq(String(a).includes(b), true, m + ' — "' + b + '" in "' + a + '"');
const not = (a, b, m) => eq(String(a).includes(b), false, m + ' — no "' + b + '" in "' + a + '"');

eq(P.won(392705), '39억 2,705만원', '금액 한국식');
/* 연차: 아실 방식 '올해 − 준공 연도'(화면 표기 공용) */
eq(P.ageOf(2005, 2026), 21, '연차 숫자: 올해 − 준공 연도');
eq(P.ageOf(2028, 2026), -2, '연차 숫자: 미래 연도는 음수(입주 예정)');
eq(P.ageOf(1800, 2026), null, '연차 숫자: 이상한 연도는 null');
eq(P.ageOf(0, 2026), null, '연차 숫자: 0은 null');
eq(P.ageText(2005, 2026), '2005년(21년차)', '연차 표기 기본');
eq(P.ageText(2005, 2026, '준공'), '2005년 준공(21년차)', '연차 표기 준공');
eq(P.ageText(1990, 2026, '건축'), '1990년 건축(36년차)', '연차 표기 건축(빌라)');
eq(P.ageText(2026, 2026, '준공'), '2026년 준공(올해 입주)', '올해 준공');
eq(P.ageText(2028, 2026, '준공'), '2028년 입주 예정', '미래 연도는 입주 예정');
eq(P.ageLabel(2016, 2026), '10년차', '연차 이름표');
eq(P.ageLabel(2027, 2026), '입주 예정', '연차 이름표 미래');
eq(P.ageText(null, 2026), '', '연도 없으면 빈 문자열');
/* 학군 한 줄(fx.sc) */
eq(P.scText(['해누리중학교', 2.3, 2024, 2026, 2, 29, '11710', 500], '송파구'), '해누리중학교(약 500m), 최근 3년 전입이 전출보다 많아요(한 해 평균 순전입 +2.3%) — 송파구 중학교 29곳 중 순전입 상위 7% · 학교알리미 2024~2026년 공시', '학군: 전입 많음·상위');
eq(P.scText(['신천중학교', -2.4, 2024, 2026, 27, 29, '11710', 300], '송파구'), '신천중학교(약 300m), 최근 3년 전출이 전입보다 많아요(한 해 평균 순전입 −2.4%) — 송파구 중학교 29곳 중 순전입 하위 11% · 학교알리미 2024~2026년 공시', '학군: 전출 많음·하위');
eq(P.scParts(['가중학교', 0, 2026, 2026, 1, 2, '1', 1200], '가구').rank, '', '학군: 구 안 3곳 미만이면 순위 없음');
eq(P.scParts(['가중학교', 0, 2026, 2026, 1, 2, '1', 1200], '가구').dist, '약 1.2km', '학군: km 표기');
eq(P.scParts(['가중학교', 0.02, 2026, 2026, 1, 2, '1', 1200], '가구').move, '최근 3년 전입과 전출이 비슷해요(한 해 평균 순전입 0%)', '학군: 비슷');
eq(P.scParts(['가중학교', -0.1, 2024, 2026, 1, 2, '1', 1200], '가구').move, '최근 3년 전입과 전출이 비슷해요(한 해 평균 순전입 −0.1%)', '학군: 0에 가까운 −0.1%는 비슷해요(값은 그대로)');
eq(P.scParts(['가중학교', -1.2, 2024, 2026, 1, 2, '1', 1200], '가구').move, '최근 3년 전출이 전입보다 많아요(한 해 평균 순전입 −1.2%)', '학군: 뚜렷한 순전출');
eq(P.schText(-0.001, ['신천중학교']), '가까운 중학교(신천중학교)는 전학 온 학생과 떠난 학생이 비슷해요. 순전입률 -0.1%', '학군(옛 자료): −0.1%는 비슷해요');
eq(P.scText(null, '송파구'), '', '학군: 자료 없으면 빈 문자열');
/* 화면 코드에서 연차를 따로 계산하지 않는다(모두 ageOf/ageText 사용) */
{
  const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
  const files = ['mine/index.html', 'buy/report/index.html', 'switch/index.html', 'ask/index.html', 'villa/index.html',
    'assets/premium-report.js', 'assets/offi-view.js', 'assets/mine-core.js', 'assets/ask-core.js'];
  for (const f of files) {
    const src = fs.readFileSync(path.join(R, f), 'utf8');
    eq(/getFullYear\(\)\s*-\s*\w*\.?by\b|\bY\s*-\s*\w*\.?f?\.?by\b|년차\)`/.test(src), false, '연차 직접 계산 없음: ' + f);
  }
}
eq(P.won(390000), '39억원', '금액 억 단위');
eq(P.won(8500), '8,500만원', '금액 만원');
eq(P.eokR(392705), '39억', '대략 금액 10억 이상');
eq(P.eokR(53450), '5억 3,000만원', '대략 금액 10억 미만');
eq(P.rank(80), '상위 20%', '점수 상위(기준 없음)');
eq(P.rank(38), '하위 38%', '점수 하위(기준 없음)');
eq(P.rank(100), '상위 1%', '점수 최고');
eq(P.rank(null, { name: '서울 아파트' }), '', '점수 없으면 빈 문자열');
/* 순위에는 비교 대상(이름·곳 수)을 붙인다 */
eq(P.rank(95, { name: '서울 아파트', n: 4094 }), '서울 아파트 4,094곳 중 상위 5%', '비교 대상 + 곳 수');
eq(P.rank(90, { name: '송파구 아파트' }), '송파구 아파트 중 상위 10%', '곳 수 없으면 이름만(숫자 지어내지 않음)');
eq(P.rank(30, '전국 재건축 단지'), '전국 재건축 단지 중 하위 30%', '문자열 기준');
not(P.rank(95, { name: '서울 아파트', n: 4094 }), '등쯤', '옛 표기 없음');
not(P.rank(95, { name: '서울 아파트', n: 4094 }), '100곳', '옛 표기 없음(100곳)');
eq(P.J('송파구', '은', '는'), '송파구는', '조사 받침 없음');
eq(P.J('양천구청', '은', '는'), '양천구청은', '조사 받침 있음');
eq(P.J('청백4', '은', '는'), '청백4는', '조사: 숫자 끝(사)');
eq(P.J('래미안3', '은', '는'), '래미안3은', '조사: 숫자 끝(삼)');
eq(P.more(1.6), '1.6%p 더', '%p 더');
eq(P.more(-0.5), '0.5%p 덜', '%p 덜');
const r = P.regionRank(14, 25); eq(r.r, 22, '구 순위'); eq(r.pos, '하위권', '하위권');
eq(P.regionRank(94, 25).pos, '상위권', '상위권');

const IX = { sido: [{ name: '서울특별시', short: '서울' }], sgg: {} };
['11110', '11140', '11170', '11710', '11680'].forEach((c, i) => IX.sgg[c] = { sido: '서울특별시', name: ['종로구', '중구', '용산구', '송파구', '강남구'][i] });
const G = P.gloss();
const rg = P.regionText({ gs: 14, pg: -0.0094, un: 0.0, jb: -0.003, sup: 0.01 }, IX, '11710', G);
eq(rg.fact, '송파구는 앞으로 2년 지역 흐름 점수가 서울 5개 구 중 약 5위예요(하위권).', '지역 흐름 사실: 주어 먼저 + 비교 대상(곳 수를 목록에서 세면 약)');
has(rg.mean, '하위권은 송파구 앞으로 2년 오름폭이', '지역 흐름 해석(주어)');
not(rg.why.join(' '), '재고 대비', '내부 기준 표현 없음');
has(rg.why.join(' '), '송파구 인구가 최근 1년 0.9% 줄었어요', '인구 동사형 + 주어');

const G2 = P.gloss();
const jt = P.jrText({ jr: 0.12, rz: { lv: 5 } }, 392705, { rz: [0.26, 273], all: 0.47 }, '서울', G2, 1978);
has(jt, '이 단지 전세가율(집값 대비 전셋값 비율)은 12%예요', '전세가율 첫 풀이 + 주어');
has(jt, '이 단지는 서울 재건축 단지 중에서는 낮은 편이에요', '비교 문장 주어 + 비교 대상');
has(jt, '재건축 단지는 건물이 낡아 전셋값이 낮은 편이에요', '재건축 맥락');
has(jt, '39억 2,705만원 중 약 34억 5,600만원을 내 돈과 대출로 마련해야 해요', '내 돈 몫 — 억 자리올림 없이 만원 단위(12/23 대표)');
has(jt, '서울 재건축 단지 273곳(평형별)의 전세가율 중간값(', '재건축 중간값 비교 + 중간값 첫 풀이');
eq(G2('전세가율'), '전세가율', '두 번째부터는 풀이 없음');
eq(P.gloss()('3.3㎡당'), '3.3㎡당(전용면적 1평 기준)', '3.3㎡당 첫 1회 병기');

eq(P.hzLabel({ oos_all: [1, 2, 3, 4], oos_hit: 4, oos_avg: 1.09 }), '과거 4번 중 4번 맞음', '판정 기준 충족');
eq(P.hzLabel({ oos_all: [1, 2, 3, 4, 5, 6, 7, 8], oos_hit: 2, oos_avg: 0.25 }), '과거 8번 중 2번만 맞음 · 참고만', '평균 +여도 절반 미만 적중이면 참고만');
eq(P.hzLabel({ oos_all: [1, 2, 3, 4], oos_hit: 2, oos_avg: 0.5 }), '과거 4번 중 2번 맞음', '절반 맞으면 사용');
eq(P.hzLabel({ oos_all: [1, 2, 3, 4], oos_hit: 1, oos_avg: -0.39 }), '과거 4번 중 1번만 맞음 · 참고만', '미달 참고만');
eq(P.hzLabel({ oos_all: [1], oos_hit: 1, oos_avg: 4.9 }), '과거 결과 1번뿐 · 참고만', '1번뿐');
/* 과거 성적 문구(대표 확정 11/20): 시작월은 data_from, 없으면 생략 */
{
  const m = { data_from: '2010-01', oos_all: [{ t0: '201710', top20: 3.1 }, { t0: '201810', top20: -0.4 }, { t0: '201910', top20: 1.2 }], oos_hit: 2, oos_avg: 1.3 };
  eq(P.trackHead(m, 2), '이 예측 방법을 과거에 그대로 써 봤더니 3번 중 2번 맞았어요. (예: 2010년 1월~2019년 자료만으로 2021년을 예측 → 실제로 점수 상위 20% 단지가 같은 구 평균보다 더 올랐어요)', '첫 줄(가장 최근 맞은 회차 예)');
  eq(P.trackHead(Object.assign({}, m, { data_from: null }), 2), '이 예측 방법을 과거에 그대로 써 봤더니 3번 중 2번 맞았어요. (예: ~2019년 자료만으로 2021년을 예측 → 실제로 점수 상위 20% 단지가 같은 구 평균보다 더 올랐어요)', '시작월 없으면 생략');
  eq(P.trackRuns(m, 2).map(P.trackRow).join(' | '), ['2010.01~2017.10 자료 → 2019.10: 맞음 +3.1%p', '2010.01~2018.10 자료 → 2020.10: 틀림 −0.4%p', '2010.01~2019.10 자료 → 2021.10: 맞음 +1.2%p'].join(' | '), '회차별 결과표');
  eq(P.trackRef({ oos_all: [1, 2, 3, 4, 5, 6, 7, 8], oos_hit: 2, oos_avg: 0.25 }, 1), '1년 전망: 과거에 써 봤을 때 8번 중 2번만 맞아 참고로만 보여 드려요.', '결론에서 뺀 기간');
  eq(P.trackHead({ data_from: '200601', oos_all: [{ t0: '202310', top20: 2 }], oos_hit: 1, oos_avg: 2 }, 3, { unit: '오피스텔', base: '같은 시·군·구 평균' }), '이 예측 방법을 과거에 그대로 써 봤더니 1번 중 1번 맞았어요. (예: 2006년 1월~2023년 자료만으로 2026년을 예측 → 실제로 점수 상위 20% 오피스텔이 같은 시·군·구 평균보다 더 올랐어요)', '오피스텔·200601');
  for (const w of ['시험', '통과', '표본 외']) eq(P.checkText(m, 2).includes(w), false, `checkText '${w}' 안 씀`);
}
const ck = P.checkText({ oos_all: [{ t0: '202110' }, { t0: '202210' }, { t0: '202310' }, { t0: '202410' }], oos_hit: 4, oos_avg: 1.09 }, 2, P.gloss());
has(ck, '이 예측 방법을 과거에 그대로 써 봤더니 4번 중 4번 맞았어요.', '과거 성적 첫 줄');
has(ck, '평균으로는 1.1%p', '평균 차이');
has(ck, '시장 전체가 내리면 점수가 높은 단지도 내릴 수 있어요', '정보성 문장');
not(ck, '반드시 오른다는 뜻은 아니에요', '변명성 반복 없음');
eq(P.ddText(0.14), '이 단지는 최근 3년 하락기에 구 평균보다 14%p 덜 내렸어요', '하락기 동사형 + 주어');
eq(P.ddText(0.14, null, ''), '최근 3년 하락기에 구 평균보다 14%p 덜 내렸어요', '표 칸용(주어 생략)');
eq(P.rcText(-0.05), '이 단지는 직전 최고가에서 내린 뒤 구 평균보다 5%p 덜 회복했어요', '고점 회복 동사형 + 주어');
has(P.momText(0.02), '이 단지 3.3㎡당', '6개월 시세 주어');
not(P.momText(0.12), '추격', '권유성 표현 없음');
has(P.schText(-0.021, ['잠신중학교'], P.gloss()), '떠난 학생이 전학 온 학생보다 많아요. 순전입률(', '학군 쉬운 말');


/* 지역 흐름: index.json sgg[구].r 의 up/down 을 실제 이유로 (공개 자료 생성 뒤) */
const IX2 = JSON.parse(JSON.stringify(IX));
IX2.sido[0].r = { mom: 9.5, jr: 51.9, rz: 3.1 };
IX2.sgg['11710'].r = { mom: 26.8, jr: 36.5, rz: 16.3, rzn: 22, apts: 135, up: ['인구 증가', '미분양 물량(재고 대비)'], down: ['구 시세 최근 1년 흐름', '구 전세가율'] };
const f2 = { gs: 14, pg: 0.002, un: 0.0, jb: -0.01, sup: 0.0 };
const rg2 = P.regionText(f2, IX2, '11710', P.gloss());
eq(rg2.real, true, '실제 이유 모드');
eq(rg2.why[0], '송파구 전체 시세가 최근 1년 +26.8%로 이미 많이 올랐어요(서울 구 중간값 +9.5%).', '하위권 첫 이유 = 내린 항목(시세 1년)');
has(rg2.why[1], '36.5%로 낮아요(서울 중간값 51.9%)', '구 전세가율 비교');
has(rg2.why[1], '다만 송파구처럼 재건축 단지가 많은 구(재건축 단계 단지 16.3%, 서울 중간값 3.1%)는 전세가율이 낮게 나오기 쉬워요', '재건축 맥락');
has(rg2.mean, '최근 많이 오른 만큼', '해석 한 줄(많이 오른 구)');
has(rg2.other, '반대로 송파구 점수를 받쳐 준 쪽: 송파구 인구가 최근 1년 0.2% 늘었어요', '올린 항목은 뒤에');
eq(rg2.ref.join(' '), '송파구 새 아파트 입주 물량은 앞으로 2년 거의 없어요. 송파구 일자리가 1년 새 1% 줄었어요.', 'up/down 에 없는 지표만 참고 지표');
const line2 = P.regionLine(rg2, '');
eq(line2.indexOf('이미 많이 올랐어요') < line2.indexOf('살기 좋은 정도와는') && line2.indexOf('살기 좋은 정도와는') < line2.indexOf('참고 지표:'), true, '순서: 이유 → 해석 → 참고 지표');
not(line2, '중간값(여러 값을', '괄호 안 이중 풀이 없음');
const line1 = P.regionLine(P.regionText(f2, IX, '11710', P.gloss()), '');
has(line1, '참고 지표: 송파구 새 아파트 입주 물량은 앞으로 2년 거의 없어요.', 'r 없을 때(배포 전) 예전 동작');
not(line1, '이미 많이 올랐어요', 'r 없을 때 이유 문장 없음');
IX2.sgg['11710'].r.up = []; IX2.sgg['11710'].r.down = [];
eq(P.regionText(f2, IX2, '11710', P.gloss()).real, false, 'up/down 비면 예전 동작');
IX2.sgg['11110'].r = { mom: 1.0, jr: 60, rz: 0, up: ['구 시세 최근 1년 흐름'], down: ['일자리 밀집도(인구 대비)'] };
const rg3 = P.regionText({ gs: 95 }, IX2, '11110', P.gloss());
eq(rg3.pos, '상위권', '상위권');
has(rg3.why[0], '+1.0%로 덜 올랐어요', '상위권 이유 = 올린 항목');
has(rg3.other, '다만 종로구 점수를 낮춘 쪽: 종로구 인구 대비 일자리 수가 서울 다른 구와 비교해 점수를 낮췄어요', '상위권 반대쪽(주어 + 같은 시·도 비교)');

/* 비교 기준(rankBase)·지역 실제 등수(regionPlace): 엔진이 내보낸 곳 수(nfv·nfvg·nlrk·nrbp·ngs)만 씀 */
const IX3 = { sido: [{ name: '서울특별시', short: '서울', nfv: 4094, ngs: 25 }, { name: '경기도', short: '경기' }], stats: { nrbp: 812 }, sgg: {} };
for (let i = 0; i < 25; i++) IX3.sgg['11' + String(i).padStart(3, '0')] = { sido: '서울특별시', name: i === 7 ? '송파구' : `시험${i}구`, nfvg: 312, nlrk: 41 };
['수원시 장안구', '성남시', '가평군'].forEach((n, i) => IX3.sgg['41' + i] = { sido: '경기도', name: n });
eq(P.rank(95, P.rankBase(IX3, '11007', 'fv')), '서울 아파트 4,094곳 중 상위 5%', '단지: 같은 시·도 아파트');
eq(P.rank(90, P.rankBase(IX3, '11007', 'fvg')), '송파구 아파트 312곳 중 상위 10%', '단지: 같은 구 아파트');
eq(P.rank(70, P.rankBase(IX3, '11007', 'lrk')), '송파구 재건축 단지 41곳 중 상위 30%', '재건축: 같은 구 재건축 단지');
eq(P.rank(88, P.rankBase(IX3, '11007', 'rbp')), '전국 재건축 단지 812곳 중 상위 12%', '재건축 사업성: 전국');
eq(P.rank(95, P.rankBase(IX3, '410', 'fv')), '경기 아파트 중 상위 5%', '곳 수 없는 시·도는 이름만');
eq(P.regionPlace(IX3, '11007', 86).text, '서울 25개 구 중 4위', '지역 실제 등수(엔진 곳 수 → 약 없음)');
eq(P.regionPlace(IX3, '410', 50).text, '경기 3개 시·군·구 중 약 2위', '곳 수를 목록에서 세면 약');
eq(P.regionPlace(IX3, '11007', null), null, '점수 없으면 없음');
const rg4 = P.regionText({ gs: 86, pg: 0.003 }, IX3, '11007', P.gloss());
eq(rg4.fact, '송파구는 앞으로 2년 지역 흐름 점수가 서울 25개 구 중 4위예요(상위권).', '지역 흐름 사실(정확한 등수)');
has(rg4.mean, '송파구 전체 흐름이 이 단지 가격을', '상위권 해석 주어');

/* 인구 구조 문장(index.json sgg[구].r.pp · sido[i].r.pp): 주어 + 비교 기준 항상, 자료 없으면 안 나옴 */
const IX4 = JSON.parse(JSON.stringify(IX3));
IX4.sido[0].r = { pp: { a3049: 0.4, a65: 18.5, nm: -800, nm3049: 120, h12: 66.0 } };
IX4.sgg['11007'].r = { mom: 3.0, pp: { a3049: { v: 2.1, rk: 3, of: 25 }, a65: { v: 17.2, c: 2.0, rk: 12, of: 25 }, nm: { v: 3200, rk: 5, of: 25 },
  nm3049: { v: -1100, rk: 20, of: 25 }, h12: { v: 63.5, rk: 18, of: 25 } }, up: ['30~40대 인구 증감(3년)'], down: [] };
const pl = P.popLines(IX4.sgg['11007'].r, IX4.sido[0].r, P.regionInfo(IX4, '11007'));
eq(pl.a3049, '송파구는 최근 3년 30~40대 인구가 2.1% 늘었어요 — 서울 25개 구 중 3위(많이 늘어난 순).', '30~40대 3년 증감 + 순위');
eq(pl.a65, '송파구는 65세 이상 비중이 17.2%로 3년 새 2.0%p 높아졌어요 — 서울 25개 구 중 12위(높은 순).', '고령화 + 순위');
eq(pl.nm, '송파구는 최근 1년 전입이 전출보다 3,200명 많았어요 — 서울 25개 구 중 5위(순유입 많은 순).', '순이동');
eq(pl.nm3049, '송파구는 최근 1년 30~40대가 1,100명 순유출됐어요 — 서울 25개 구 중 20위(순유입 많은 순).', '30~40대 순이동(유출)');
eq(pl.h12, '송파구는 1·2인 세대가 전체 세대의 63.5%예요 — 서울 구 중간값 66.0%.', '1·2인 세대 + 시·도 중간값');
eq(Object.keys(P.popLines({}, {}, P.regionInfo(IX4, '11007'))).length, 0, '자료 없으면 문장 없음');
eq(P.popLines({ pp: { a3049: { v: -0.6 } } }, IX4.sido[0].r, P.regionInfo(IX4, '11007')).a3049, '송파구는 최근 3년 30~40대 인구가 0.6% 줄었어요 — 서울 구 중간값 0.4%.', '순위 없으면 중간값 비교');
const rg5 = P.regionText({ gs: 86 }, IX4, '11007', P.gloss());
eq(rg5.why[0], pl.a3049, '검증 통과해 점수에 들어간 인구 항목은 실제 이유');
eq(rg5.ref.filter(t => /30~40대 인구가/.test(t)).length, 0, '이유로 쓴 인구 문장은 참고 지표에 중복 없음');
has(rg5.ref.join(' '), pl.nm, '나머지 인구 문장은 참고 지표');
const rg6 = P.regionText({ gs: 86 }, Object.assign({}, IX4, { sgg: Object.assign({}, IX4.sgg, { '11007': Object.assign({}, IX4.sgg['11007'], { r: { pp: IX4.sgg['11007'].r.pp } }) }) }), '11007', P.gloss());
has(rg6.why.join(' '), pl.h12, '배포 전(up/down 없음)에도 인구 문장은 참고 지표로');

/* 근거 등급 */
const EV = { sido: { s00: {
  jr: { '0': { n: 1406, ex: 2.26, hit: 57, per: [['202410', 622, 4.79, 66], ['202310', 480, 4.2, 60], ['202210', 304, -5.6, 30]] } },
  sch: { '2': { n: 4000, ex: 0.6, hit: 52, per: [['202410', 1000, 0.6, 52]] } },
  rel: { '4': { n: 1973, ex: 2.8, hit: 60, per: [['202410', 633, 4.6, 70], ['202310', 488, 7.5, 80], ['202210', 312, 0.7, 50], ['202110', 540, -2.1, 30]] } },
  mom: { '4': { n: 120, ex: -3.0, hit: 40, per: [['202410', 40, -3, 40], ['202310', 40, -3, 40], ['202210', 40, -3, 40]] } },
  dd: { '1': { n: 2000, ex: -0.02, hit: 50, per: [] } } } } };
const eb = { jr: 0, sch: 2, rel: 4, mom: 4, dd: 1 };
const ej = P.evid(EV, 's00', eb, 'jr', '서울', P.gloss());
eq(ej.text, '과거 같은 조건(전세가율 서울 단지 중 가장 낮은 20%) 단지 1,406건이 2년 뒤 같은 구 평균보다 평균 2.3%p(퍼센트포인트: 두 비율의 차이) 더 올랐어요(10건 중 6건 더 오름).', '근거 한 줄');
eq(ej.grade, '근거 보통', '시기 방향 엇갈림(2/3) → 보통');
eq(P.evid(EV, 's00', eb, 'sch', '서울').grade, '영향 작음', '|ex|<1 → 영향 작음');
eq(P.evid(EV, 's00', eb, 'rel', '서울').grade, '근거 강함', '4시기 중 3시기 같은 방향 + n 충분 → 기준 경계(75%) 통과');
eq(P.evid(EV, 's00', eb, 'mom', '서울').grade, '근거 보통', '사례 수 적으면 강함 아님');
has(P.evid(EV, 's00', eb, 'dd', '서울').text, '같은 구 평균보다 거의 같게 올랐어요', '차이 0 문구');
eq(P.evid(EV, 's00', eb, 'rail', '서울'), null, '구간 없으면 없음');
eq(P.evid(null, 's00', eb, 'jr', '서울'), null, '자료 없으면 없음(배포 전)');
const eh = P.evHtml(ej, false), ehf = P.evHtml(ej, true);
has(eh, '근거 보통', '무료: 등급'); not(eh, 'jp-per', '무료: 시기별 없음');
has(ehf, '2022년 10월부터 2년: 304건, 5.6%p 덜', '프리미엄: 시기별');
not(ehf + eh, '300', '등급 기준 숫자 노출 없음'); not(ehf + eh, '75%', '등급 기준 비율 노출 없음');

/* 일정 지연 문구(엔진 schedule.py 와 같은 규칙) */
eq(P.delayText({ orig: '202412', cur: '202709', orig_s: '2024', cur_s: '2027-09', delay: 33, state: 'postponed' }, '개통'), '당초 2024년 개통 목표 → 현재 2027년 9월 예정(약 2년 9개월 늦어짐)', '연기 발표');
eq(P.delayText({ orig: '202512', cur: '202512', orig_s: '2025', cur_s: '2025', delay: 10, state: 'overdue' }), '당초 2025년 목표 → 아직 공식 기록이 없어요(목표보다 약 10개월 지남)', '목표 경과 자동 지연');
eq(P.delayText({ orig: '202106', cur: '202106', orig_s: '2021-06', cur_s: '2021-06', actual: '202307', delay: 25, state: 'done_late' }, '개통'), '당초 2021년 6월 개통 목표 → 실제 2023년 7월(약 2년 늦어짐)', '실제 지연');
eq(P.delayText({ orig: null, cur: '202711', cur_s: '2027-11', state: 'planned' }), '2027년 11월 예정(당초 목표 미확인)', '당초 모름');
eq(P.delayText({ state: 'cancel' }, '개통'), '개통 공식 취소', '취소');
eq(P.unitsKo(38000), '3만 8천', '가구 수'); eq(P.unitsKo(9000), '9천', '가구 수 천'); eq(P.unitsKo(74736), '약 7만 5천', '가구 수 반올림');

/* 생활권 대규모 공급 문구 */
const SPD = { zones: { changneung: { n: '고양창릉(3기 신도시)', u: 38000, st: 2, h: [['201905', 'ann'], ['202003', 'desig'], ['202112', 'sale']], plan: '202712',
    dl: { orig: '202710', cur: '202712', orig_s: '2027-10', cur_s: '2027-12', actual: null, delay: 2, state: 'postponed' }, src: ['https://example.org/a'] },
  daegok: { n: '고양대곡역세권 공공주택지구', u: 9000, st: 1, h: [['202411', 'ann']], plan: '2031', src: ['https://example.org/b'] } },
  ring: { life: { sale: { n: 12, ex: -1.4, sig: false } }, near: { ann: { n: 20, ex: 0.6, sig: false } } } };
const sl = P.supplyLines({ sl: [['daegok', 'n', 0], ['changneung', 'l', 0]] }, SPD, null);
eq(sl.length, 2, '공급 두 줄');
eq(sl[1][1], '같은 생활권 대규모 공급: 고양창릉(3기 신도시) 3만 8천 가구 — 2019년 발표 → 2020년 지구 지정 → 2021년 첫 분양·사전청약 → 첫 입주: 당초 2027년 10월 목표 → 현재 2027년 12월 예정(약 2개월 늦어짐). 과거 비슷한 단계(분양·착공)의 대규모 공급 같은 생활권에 있던 단지는 이후 2년 같은 구 평균보다 평균 1.4%p 덜 올랐어요(사례 12건, 차이가 뚜렷하지는 않아요). 점수에는 아직 넣지 않았어요(과거 영향이 뚜렷하지 않아서) · 참고 정보.', '생활권 문구(강선마을 예)');
has(sl[0][1], '가까운 공공택지 공급: 고양대곡역세권 공공주택지구 9천 가구 — 2024년 발표 → 첫 입주 목표 2031년.', '가까운 소규모 지구');
not(sl.map(x => x[1]).join(' '), 'km', '거리 숫자 없음');
has(P.supplyLines({ sl: [['changneung', 'n', 1]] }, SPD, null)[0][1], '점수에 반영돼요', '점수 반영 표시');
eq(P.supplyLines({ sl: [['nope', 'n', 0]] }, SPD, null).length, 0, '모르는 지구 무시');

/* 1기 신도시 정비 선도지구 */
const RN = { renewal: { labels: { select: '선도지구 선정', zone: '특별정비구역 지정', impl: '사업시행계획 인가' },
  zones: { is_hugok: { town: '일산', n: '후곡마을 3·4·10·15단지', hh: 2564, st: 'select', h: [['202411', 'select']], next: 'zone', far: 300, v: { select: 'official' }, done: '2030',
    dl: { orig: '202512', cur: '202512', orig_s: '2025', cur_s: '2025', delay: 10, state: 'overdue' } } },
  stats: { ilsan: { town: '일산', n_sel: 6, n_oth: 300, sel: 3.1, oth: 1.2, from: '202411', to: '202610' } } } };
const rn = P.renewalLine({ nr: 'is_hugok', vl: 190 }, RN, null, null);
eq(rn.text, '일산 노후계획도시 정비 — 이 단지는 후곡마을 3·4·10·15단지 선도지구에 포함돼요(2024년 11월 선정, 공식 확인됨) · 현재 단계: 선도지구 선정 · 다음 단계 특별정비구역 지정: 당초 2025년 목표 → 아직 공식 기록이 없어요(목표보다 약 10개월 지남) · 정부 목표 입주 2030년 · 일산 기준용적률 300%(보도로 확인), 이 단지 지금 용적률 약 190%. 선정(2024년 11월) 이후 2026년 10월까지 일산 선도지구 단지는 평균 +3.1%, 같은 도시 선정 안 된 노후 단지는 +1.2% 움직였어요(단지·평형 6곳 vs 300곳, 사실 통계 · 점수에는 넣지 않았어요).', '선도지구 문구');
eq(P.renewalLine({}, RN, null, null), null, '선도지구 아님');

/* 점수를 움직인 요인(whyItems): 숫자 근거·비교 기준·방향, 점수 낮으면 내린 요인 먼저, 통계 방향 다르면 설명·통계 생략 */
{
  const EVW = { sido: { s00: { mom: { '0': { n: 1392, ex: 2.66, hit: 59, per: [['202410', 300, 1.1, 55], ['202310', 300, 2.0, 58], ['202210', 300, 3.5, 62]] } },
    jr: { '1': { n: 1395, ex: 0.67, hit: 52, per: [] } } } } };
  const IXW = { sgg: { '11710': { sido: '서울특별시', name: '송파구' } }, sido: [{ name: '서울특별시', short: '서울', id: 's00', ngs: 25 }] };
  for (let i = 0; i < 24; i++) IXW.sgg['11' + String(100 + i)] = { sido: '서울특별시', name: i + '구' };
  const o = { h: '2', apt: '잠실엘스', dong: '잠실동', sgg: '송파구', sido: '서울', sid: 's00', ev: EVW, regionUsed: true, year: 2026, rp: P.regionPlace(IXW, '11710', 14) };
  /* 예전 자료: why 에 지역 흐름이 없고 fv(28) ≪ fvg(65) → 지역 흐름을 내린 요인으로 맨 앞 */
  const f0 = { fv: 28, fvg: 65, gs: 14, mom: -0.003, eb: { mom: 0 }, why: { '2': ['mom+'] } };
  const r0 = P.whyItems(f0, o);
  eq(r0.items.map(x => x.dir + ':' + x.k).join(','), 'dn:reg,up:mom', '점수 28점: 내린 요인(지역 흐름) 먼저');
  eq(P.whyLine(r0.items[0]), '내린 요인 · 지역 흐름: 송파구는 앞으로 2년 지역 흐름 점수가 서울 25개 구 중 22위예요. 잠실엘스 자체는 송파구 안에서 상위 35%지만, 미래가치 점수는 지역 흐름까지 더해 서울 전체 단지와 비교해요. → 2년 점수를 낮췄어요.', '지역 흐름 문장');
  eq(P.whyLine(r0.items[1]), '올린 요인 · 최근 6개월 가격 흐름: 잠실엘스는 최근 6개월 3.3㎡당 시세가 그 전 6개월보다 거의 그대로예요(−0.3%) — 서울 단지 중 상승 폭 가장 낮은 20%. 덜 오른 단지는 이후 따라 오르는 경우가 많았어요. → 2년 점수를 올렸어요.', '최근 흐름: 값·위치·이유·방향');
  eq(r0.items[1].ev && r0.items[1].ev.n, 1392, '과거 같은 조건 통계(방향 같음) 붙음');
  /* 새 자료: wf 사실값(값·같은 구 중간값·시·도 백분위) */
  const f1 = { fv: 28, gs: 14, fvg: 65, jr: 0.38, eb: { jr: 1 }, hh: 5678, why: { '2': ['size+', 'reg-', 'jr-', 'liq-'] }, wf: { jr: [0.38, 0.52, 21], size: [5678, 880, 99] } };
  const r1 = P.whyItems(f1, o);
  eq(r1.items.map(x => x.dir + ':' + x.k).join(','), 'dn:reg,dn:jr,up:size', '사실값 없는 요인(거래량)은 빼고, 내린 요인 먼저');
  eq(P.whyLine(r1.items[1]), '내린 요인 · 전세가율: 잠실엘스는 전세가율이 38%예요 — 송파구 단지 중간값 52%, 서울 단지 중 전세가율 하위 21%. → 2년 점수를 낮췄어요.', '과거 통계 방향이 반대면 통계·설명 없이 사실만');
  eq(r1.items[1].ev, null, '방향 반대 통계는 안 붙임');
  eq(/가중|계수|임계/.test(r1.items.map(x => x.t).join(' ')), false, '가중치·계수 문구 없음');
  const tb = P.whyTable(f1, r1, { sgg: '송파구', sido: '서울' });
  eq(tb.includes('<td>전세가율</td><td>내림</td><td class="num">38%</td><td class="num">52%</td><td class="num">하위 21%</td>'), true, '프리미엄 표: 이 단지 값·구 중간값·위치');
  eq(P.whyItems({ why: { '2': ['liq+'] } }, o).items.length, 0, '사실값이 하나도 없으면 문장 없음(이름만 나열 안 함)');
  /* 새 이름 whyv(엔진 2026-11-22~) — 예전 이름 wf 와 같은 문장·표 */
  const f2 = Object.assign({}, f1, { whyv: f1.wf }); delete f2.wf;
  eq(P.whyItems(f2, o).items.map(x => x.t).join('|'), r1.items.map(x => x.t).join('|'), 'whyv 도 wf 와 같은 문장');
  eq(P.whyTable(f2, P.whyItems(f2, o), { sgg: '송파구', sido: '서울' }), tb, 'whyv 도 같은 프리미엄 표');
}
/* 대규모 공급: 같은 조건 지구 여러 곳은 한 줄로, 과거 통계 한 번만 */
{
  const SPW = { zones: { a: { n: 'A지구', u: 20000, st: 1, h: [['2024', 'ann']], plan: '2031' }, b: { n: 'B지구', u: 18500, st: 1, h: [['2023', 'ann']] } },
    ring: { life: { ann: { n: 23, ex: 3.8, sig: 0 } } } };
  const L = P.supplyLines({ sl: [['a', 'l', 0], ['b', 'l', 0]] }, SPW, null);
  eq(L.length, 1, '공급 두 곳 → 한 줄');
  eq((L[0][1].match(/사례 23건/g) || []).length, 1, '과거 통계 문장 한 번만');
  eq(L[0][1].startsWith('같은 생활권 대규모 공급 2곳: A지구 2만 가구'), true, '두 지구 이름 함께');
}

/* 보유 기간별 순위가 크게 엇갈릴 때 이유 한 줄(확인되는 이유만) */
{
  const IXH = { sgg: { '11710': { sido: '서울특별시', name: '송파구' } }, sido: [{ name: '서울특별시', short: '서울', id: 's00', ngs: 25 }] };
  for (let i = 0; i < 24; i++) IXH.sgg['11' + String(100 + i)] = { sido: '서울특별시', name: i + '구' };
  const oh = { apt: '잠실엘스', sgg: '송파구', sido: '서울', rp: P.regionPlace(IXH, '11710', 14), year: 2026 };
  eq(P.hzGapLine({ fv: 28, fvg: 65, gs: 14, fh: { 1: 55, 3: 78 }, why: { '2': ['mom+'], '3': ['spa+'] } }, oh),
    '잠실엘스는 2년 기준 서울 하위 28%, 3년 기준 상위 22%로 순위가 크게 달라요. 2년 점수에는 송파구 지역 흐름(서울 25개 구 중 22위)이 더해져 낮아졌고, 3년 점수는 단지 자체 요인으로만 매겨요.', '기간별 차이: 지역 흐름(2년만 반영)');
  eq(P.hzGapLine({ fv: 30, fvg: 30, gs: 60, mom: 0.12, fh: { 3: 75 }, hh: 3000, why: { '2': ['mom-'], '3': ['size+'] } }, oh),
    '잠실엘스는 2년 기준 서울 하위 30%, 3년 기준 상위 25%로 순위가 크게 달라요. 최근 6개월 시세가 12% 올라 2년 안에는 쉬어 갈 가능성이 크게 잡혔어요. 3년으로 보면 \'단지 규모\'가 점수를 올리는 쪽으로 더 크게 작용해요.', '기간별 차이: 단기 급등 + 장기 요인');
  eq(P.hzGapLine({ fv: 30, fvg: 30, gs: 60, fh: { 3: 75 }, why: { '2': ['liq-'], '3': ['liq+'] } }, oh), '', '확인되는 이유가 없으면 문장 생략');
  eq(P.hzGapLine({ fv: 50, fh: { 3: 70 } }, oh), '', '차이가 작으면 생략');
}

/* 괄호 겹침 방지(2026-11-26): 이미 괄호 안에 있는 용어에는 풀이를 또 붙이지 않음 — 빌라 화면 '입주권(현금청산(…)) 위험' */
{
  const v = '입주권(현금청산) 위험 · 현금청산 기준';
  eq(P.inParen(v, v.indexOf('현금청산')), true, '괄호 안 용어는 풀이 대상 아님');
  eq(P.inParen(v, v.lastIndexOf('현금청산')), false, '괄호 밖 다음 등장에 풀이');
}
/* 어색한 순위 표현('줄 세워·줄 세웠어요') 화면 문구 재발 방지 — 화면 파일 글자(주석 제외)에 없어야 함 */
{
  const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '');
  ['rank/index.html', 'track/index.html', 'guide/terms/index.html', 'assets/broker-tools.js', 'map/index.html', 'index.html', 'mine/index.html', 'weekly/index.html'].forEach(f => {
    const s = strip(fs.readFileSync(path.join(R, f), 'utf8'));
    eq(/줄\s?세[워웠우]/.test(s), false, f + ' 화면 문구에 줄 세우기 표현 없음');
  });
}

console.log(`쉬운 말 문구 검증: ${ok}개 통과, ${bad}개 실패`);
process.exit(bad ? 1 : 0);
