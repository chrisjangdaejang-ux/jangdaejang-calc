/* 12/16 03:08 실제 AI 시험(49611138560): ① trade_volume months 12('최근 1년')가 '지어낸 숫자'로 막혀 9번 ask_user ② '사억 삼천만 원 예산'·'삼억이면'·'이억 안쪽' 한글 금액을 못 읽어 budget_search·future_plans 금액이 6번 막힘
   기간(months)은 도구 범위 안이면 통과, 한글 숫자+억은 돈 말 없이도 금액. 말하지 않은 사실(통근 120분·면적)은 계속 막음 */
const path = require('path'); const H = require(path.join(__dirname, '../assets/assistant-hybrid.js')), G = require(path.join(__dirname, '../assets/guide-core.js'));
let pass = 0, fail = 0; const check = (n, c, i) => { if (c) pass++; else { fail++; console.log('  실패: ' + n, JSON.stringify(i || '')); } };
const q1 = ['아, 자료가 제각각이라 좀 답답하네. 함평군 토지 거래량을 최근 1년 기준으로 읍면별로 비교해줘. 농지·대지는 나눠서 건수랑 전년 대비 증감도 보고 싶어.'];
const g1 = H.groundArgs('trade_volume', { kind: 'land', region: '함평군', jimok: 'farm', months: 12 }, q1, [], {});
check('months 12(최근 1년) 통과', g1 && !g1.miss.length && g1.args.months === 12, g1);
const g1b = H.groundArgs('trade_volume', { kind: 'house_rent', region: '태백시', months: 6 }, ['태백 월세 거래 동별로 볼 수 있어?'], [], {});
check('months 6 통과', g1b && !g1b.miss.length && g1b.args.months === 6, g1b);
const g1c = H.groundArgs('trade_volume', { kind: 'land', region: '함평군', months: 36 }, q1, [], {});
check('범위 밖 months 36 은 막음', g1c && g1c.miss.indexOf('months') >= 0, g1c);
const q2 = ['역은 아직 정하지 못했어요 강서구 출퇴근을 생각하면 화곡이나 마곡 쪽으로 보고 싶은데 사억 삼천만 원 예산으로 실제 살 만한 아파가 있을까요'];
const g2 = H.groundArgs('budget_search', { deal: 'sale', max: 43000, region: '강서구', kind: 'apt', n: 'all' }, q2, [], {});
check('사억 삼천만 → max 43000 통과', g2 && g2.miss.indexOf('max') < 0 && g2.args.max === 43000, g2);
const g3 = H.groundArgs('budget_search', { deal: 'sale', max: 15000, region: '강서구', commute_to: '강서구', commute_max: 120, kind: 'apt' }, ['연봉 육천에 현금 일억 오천으로 강서구 출퇴근할 첫 아파를 알아보는데'], [], {});
check('말하지 않은 통근 120분은 계속 막음', g3 && g3.miss.indexOf('commute_max') >= 0, g3);
const mv = t => G.moneys(String(t).toLowerCase()).map(m => m.v);
check('삼억이면 → 30000', JSON.stringify(mv('삼억이면 태백에서 어느 동부터')) === '[30000]', mv('삼억이면'));
check('이억 안쪽 → 20000', JSON.stringify(mv('이억 안쪽으로 내년에 농지')) === '[20000]', mv('이억 안쪽'));
check('기억·추억·억울은 금액 아님', !mv('기억이 안 나').length && !mv('추억 삼아').length && !mv('이억울하다').length && !mv('억대 연봉').length);
check('이천(지역) 은 금액 아님', JSON.stringify(mv('이천 아파트 4억')) === '[40000]', mv('이천 아파트 4억'));
console.log(`asst-ground-months-hanmoney: ${pass} 통과 · ${fail} 실패`); if (fail) process.exitCode = 1;
