/* 2026.12.22 공포 세법(소득세법 법률 제22151호·종합부동산세법 법률 제22153호) 원문 대조 경계 시험 + 계산 과정 줄(steps) 시험
   근거: 국가법령정보센터 시행 예정 본문·개정문(2026-12-26 확인) — docs/tax_reform_2026_law.md. 손계산 값은 각 줄 주석. */
'use strict';
const path = require('path'), ROOT = path.join(__dirname, '..');
const T = require(path.join(ROOT, 'tax/tax-engine.js'));
let pass = 0, fail = 0; const E = 1e8;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('FAIL', n, got === undefined ? '' : JSON.stringify(got)); } };
const ct = (pr, o) => T.compTax(Object.assign({ prices: pr.map(x => x * E) }, o || {}));
/* ---- 종부세 제7조 기준선·제8조 공제 ---- */
check('1주택 비거주 공시 12.5억(2027) 0원 — 지금 법(2026)이면 과세', ct([12.5], { one: true, year: 2027, resident: false }).total === 0 && ct([12.5], { one: true }).total > 0);
check('1주택 비거주 14억 정확히 0원, 14억 100만 원은 12억 공제로 과세표준 (2.01억)×70% = 1억 4,070만', ct([14], { one: true, year: 2027, resident: false }).total === 0 && ct([14.01], { one: true, year: 2027, resident: false }).base === 140700000);
check('1주택 거주 14억 100만 원: 공제 14억 → 과세표준 70만', ct([14.01], { one: true, year: 2027, resident: true }).base === 700000);
check('다주택 합계 9억 이하 0원(2027)', ct([4, 5], { year: 2027 }).total === 0);
check('다주택 합계 10억·사는 집 없음: 공제 4억 → 과세표준 6억×70% = 4.2억', ct([5, 5], { year: 2027 }).ded === 4 * E && ct([5, 5], { year: 2027 }).base === 4.2 * E);
check('다주택 10억·5억 집에 삶: 공제 4억 + 5억×5/10 = 6.5억', ct([5, 5], { year: 2027, residPrice: 5 * E }).ded === 6.5 * E);
check('2026년분 다주택은 그대로 9억 공제', ct([5, 5]).ded === 9 * E);
/* ---- 제9조 세율표(원문 누진 금액) ---- */
const tb = (b, o) => ct([4 + b / 0.7], Object.assign({ year: 2027 }, o)).calc;   // 다주택 공제 4억 → 과세표준 b억
check('2027 2주택 이하 과세표준 25억 → 3,090만(원문)', Math.abs(tb(25) - 3090e4) <= 2, tb(25));
check('2027 2주택 이하 50억 → 8,090만 · 94억 → 1억 9,970만', Math.abs(tb(50) - 8090e4) <= 2 && Math.abs(tb(94) - 19970e4) <= 2, [tb(50), tb(94)]);
const t3 = b => T.compTax({ prices: [1 * E, 1 * E, (2 + b / 0.7) * E], year: 2027 }).calc;
check('2027 3주택 이상 = 2028 단일표: 25억 → 3,740만 · 50억 → 1억 1,240만', Math.abs(t3(25) - 3740e4) <= 2 && Math.abs(t3(50) - 11240e4) <= 2, [t3(25), t3(50)]);
check('2028 2주택도 단일표: 94억 → 2억 8,840만', Math.abs(ct([4 + 94 / 0.7], { year: 2028 }).calc - 28840e4) <= 2);
check('법인 2027 2주택 3.5% · 2028 5.0%', ct([10], { corp: true, year: 2027 }).corpRate === 0.035 && ct([10], { corp: true, year: 2028 }).corpRate === 0.05 && ct([10], { corp: true }).corpRate === 0.027);
/* ---- 제9조 세액공제 ---- */
const c27 = (o) => ct([30], Object.assign({ one: true, year: 2027, resident: true, age: 0 }, o));
check('2027 보유 15년·거주 5년: 보유 25% vs 거주 20% → 25%', c27({ years: 15, residYears: 5 }).creditRate === 0.25);
check('2027 보유 10년·거주 10년: 거주 40%', c27({ years: 10, residYears: 10 }).creditRate === 0.40);
check('2028 보유 15년·거주 0년: 0%(거주만)', ct([30], { one: true, year: 2028, resident: false, years: 15, age: 0 }).creditRate === 0);
check('2027 나이 70 + 거주 15년 = 90% → 80% 한도', c27({ age: 70, years: 15, residYears: 15 }).creditRate === 0.8);
/* ---- 양도세 ---- */
const cg = p => T.calcCGT(Object.assign({ expenses: 0, residMonths: 0, houses: 1, acqAdj: false, saleAdj: false }, p));
const hv = (d, hs) => cg({ acqDate: '2020-01-01', acqPrice: 5 * E, saleDate: d, salePrice: 8 * E, houses: hs, saleAdj: true });
/* 부칙 제14조 제2항 — 기준은 양도한 달이 아니라 2027.1.1 이후 실제 예정·확정신고(ChatGPT #742 C·D 반례: 2026.10.15 양도·2027.5.15 확정신고 → +5%p 118,783,500원 / 2026.11.15 양도·2026.12.15 신고 → +20%p 167,871,000원) */
const hf = (d, hs, f) => cg({ acqDate: '2020-01-01', acqPrice: 5 * E, saleDate: d, salePrice: 8 * E, houses: hs, saleAdj: true, fileAfter2027: f });
check('C: 2026-10-15 양도 + 2027년 신고 → +5%p, 합계 118,783,500원', (r => r.heavy === 0.05 && r.total === 118783500)(hf('2026-10-15', 2, true)));
check('D: 2026-11-15 양도 + 2026년 신고 → +20%p, 합계 167,871,000원', (r => r.heavy === 0.2 && r.total === 167871000)(hf('2026-11-15', 2, false)));
check('신고 시점 모름 → 원래 중과로 계산 + 2027년 신고 금액(alt)을 함께, 차액 49,087,500원', (r => r.heavy === 0.2 && r.alt && r.alt.total === 118783500 && r.alt.diff === 49087500)(hf('2026-11-15', 2, undefined)));
['2026-05-10', '2026-10-31', '2026-11-01', '2026-12-31'].forEach(d => check('경계 ' + d + ': 2027 신고 2주택 +5%p·3주택 +10%p / 2026 신고 +20·30%p', hf(d, 2, true).heavy === 0.05 && hf(d, 3, true).heavy === 0.1 && hf(d, 2, false).heavy === 0.2 && hf(d, 3, false).heavy === 0.3));
check('2026-05-09 양도는 신고 시점과 관계없이 한시 배제(0)', hf('2026-05-09', 2, true).heavy === 0 && hf('2026-05-09', 2, false).heavy === 0 && !hf('2026-05-09', 2).alt);
check('2027-01-01 양도는 제104조 제8항 +5%p(신고 시점 무관) · 보유 2년은 시행령 전 가정으로 표시', hf('2027-01-01', 2).heavy === 0.05 && /시행령/.test(hf('2027-01-01', 2).notes.join()));
check('보유 2년 미만이면 2026 갭 완화 없음(가정)', cg({ acqDate: '2025-06-01', acqPrice: 5 * E, saleDate: '2026-11-15', salePrice: 8 * E, houses: 2, saleAdj: true, fileAfter2027: true }).heavy === 0.2);
check('소급 금지: law=current 면 2026년 양도에 개정 규정을 쓰지 않음', cg({ acqDate: '2020-01-01', acqPrice: 5 * E, saleDate: '2026-11-15', salePrice: 8 * E, houses: 2, saleAdj: true, fileAfter2027: true, law: 'current' }).heavy === 0.2);
check('계산 과정 줄: 신고 시점 모르면 \'참고: 2027년 이후 신고하면\' 줄과 부칙 조문', T.cgtSteps(hf('2026-11-15', 2), { salePrice: 8 * E, acqPrice: 5 * E, saleDate: '2026-11-15' }).some(x => /^참고: 2027년/.test(x.k) && /부칙 제14조 제2항/.test(x.law)));
const bd = d => cg({ acqDate: '2015-01-01', acqPrice: 10 * E, saleDate: d, salePrice: 20 * E, residMonths: 130 }).basicDed;
check('기본공제 2,500만: 2026-12-31 250만 → 2027-01-01 2,500만(부칙 제13조)', bd('2026-12-31') === 2500000 && bd('2027-01-01') === 25000000);
check('기본공제 2,500만: 양도가 30억 정확히는 받음, 30억 1만 원은 250만', cg({ acqDate: '2015-01-01', acqPrice: 10 * E, saleDate: '2027-06-01', salePrice: 30 * E, residMonths: 130 }).basicDed === 25000000 && cg({ acqDate: '2015-01-01', acqPrice: 10 * E, saleDate: '2027-06-01', salePrice: 30 * E + 10000, residMonths: 130 }).basicDed === 2500000);
const cap = (d, gainE) => cg({ acqDate: '2010-01-01', acqPrice: 1 * E, saleDate: d, salePrice: (1 + gainE) * E, houses: 2, residMonths: 200 });
check('공제 한도: 2027년 한도 없음 · 2028년 20억 · 2029년 10억(제95조 제5항)', !cap('2027-06-01', 100).ltdCapped && cap('2028-06-01', 100).ltd === 20 * E && cap('2029-06-01', 100).ltd === 10 * E);
check('공제 한도 경계: 2028년 공제액이 정확히 20억 이하이면 그대로', (r => !r.ltdCapped && r.ltd <= 20 * E)(cap('2028-06-01', 66)));
/* ---- 계산 과정 줄 ---- */
const P = { acqDate: '2016-01-01', acqPrice: 10 * E, saleDate: '2026-12-26', salePrice: 20 * E, expenses: 1118e4, residMonths: 60, houses: 1, acqAdj: true, saleAdj: true };
const r = T.calcCGT(P), S = T.cgtSteps(r, P);
check('양도세 줄: 마지막 줄 = 납부할 세금, 모든 줄에 조문(마지막 제외)', S[S.length - 1].v === r.total && S.slice(0, -1).every(x => x.law), S.map(x => x.k));
check('양도세 줄: 차익 → 공제 → 과세표준 → 산출세액 → 지방세 순서', ['양도차익', '장기보유특별공제', '양도소득금액', '기본공제', '과세표준', '산출세액', '감면', '지방소득세', '납부할 세금'].every((k, i, a) => { const at = S.findIndex(x => x.k.indexOf(k) === 0); return at >= 0 && (i === 0 || at > S.findIndex(x => x.k.indexOf(a[i - 1]) === 0)); }));
check('양도세 줄: 산출세액 = 과세표준 × 세율 − 누진공제(손계산 1억 5,571만×38%−1,994만)', /× 38% − 누진공제 1,994만 원/.test(S.find(x => /^산출세액/.test(x.k)).f));
const c = ct([20], { one: true, year: 2027, resident: true, age: 65, years: 10 }), CS = T.cptSteps(c);
check('종부세 줄: 납부할 세금 = 합계, 공제 14억·제8조', CS.find(x => x.k === '납부할 세금').v === c.total && CS.some(x => x.k === '공제액' && x.v === 14 * E && /제8조/.test(x.law)));
check('종부세 줄: 비거주 13억은 기준선 안내 한 줄로 0원', (s => s[s.length - 1].v === 0 && /14억 원 이하/.test(s[s.length - 1].f))(T.cptSteps(ct([13], { one: true, year: 2027, resident: false }))));
const a = T.acqTax({ price: 7 * E, houses: 1 }), AS = T.acqSteps(a, 7 * E);
check('취득세 줄: 합계 = acqTax total · 6억~9억 산식 표시', AS[AS.length - 1].v === a.total && /2 ÷ 3억 − 3/.test(AS[1].f));
const pr = T.propertyTax({ price: 8 * E, one: true }), PS = T.propSteps(pr, 8 * E);
check('재산세 줄: 합계 = propertyTax total', PS[PS.length - 1].v === pr.total);
const g = T.giftTax({ value: 5 * E, rel: 'child' }), GS = T.giftSteps(g, 5 * E);
check('증여세 줄: 마지막 = 증여세', GS[GS.length - 1].v === g.tax);
check('stepRows: 빼는 줄에 −, 더하는 줄에 +', T.stepRows(S).some(x => /^−/.test(x.value)) && T.stepRows(S).some(x => /^\+/.test(x.value)));
/* E: 기본공제 2,500만 — 특수관계인 양도 제외·공동소유 안분·250만 초과분은 그 집 양도소득에서만 */
const be = o => cg(Object.assign({ acqDate: '2015-01-01', acqPrice: 10 * E, saleDate: '2027-06-01', salePrice: 20 * E, residMonths: 130 }, o));
check('E: 특수관계인에게 양도 → 250만(제103조 제1항 단서)', be({ relatedParty: true }).basicDed === 2500000 && be({ relatedParty: false }).basicDed === 25000000);
check('E: 지분 50% 공동소유 → 250만 + 2,250만×50% = 1,375만', be({ share: 0.5 }).basicDed === 13750000);
{ const a = be({}), b = cg({ acqDate: '2015-01-01', acqPrice: 5 * E, saleDate: '2027-09-01', salePrice: 6 * E, houses: 2 }), it = [{ r: a }, { r: b }]; T.combineYear(it);
  check('E: 같은 해 두 건 — 늘어난 2,250만은 장기거주주택에서만, 250만은 한 번', it[0].base === a.income - 25000000 && it[1].base === b.income, [it[0].base, a.income, it[1].base, b.income]); }
/* A·B·F: 종부세 */
check('A: 2027 2주택 5억·5억, 한 집 거주 → 공제 6.5억·과표 2.45억·산출 1,225,000원·합계 1,015,546원', (r => r.ded === 6.5 * E && r.base === 245000000 && r.calc === 1225000 && r.total === 1015546)(ct([5, 5], { year: 2027, residPrice: 5 * E })));
check('B: 2028 40억 1주택 50세·보유 15년·거주 1년 → 세액공제 0·합계 24,628,800원', (r => r.credit === 0 && r.total === 24628800)(ct([40], { one: true, year: 2028, resident: true, age: 50, years: 15, residYears: 1 })));
check('B: 거주 기간 모르면 보유=거주로 짐작하지 않음(0년) + 쭉 살았으면 17,428,800원(alt)', (r => r.total === 24628800 && r.alt && r.alt.total === 17428800)(ct([40], { one: true, year: 2028, resident: true, age: 50, years: 15 })));
check('F: 2027 공동명의 20억(지분 10억) 실거주 공제 9억·과표 0.7억 / 비거주 6억·과표 2.8억', (a => a.ded === 9 * E && a.base === 70000000)(ct([10], { joint: true, year: 2027, resident: true })) && (b => b.ded === 6 * E && b.base === 280000000)(ct([10], { joint: true, year: 2027, resident: false })));
check('공정시장가액비율 시나리오: 2028 3주택은 80%(계획)와 70%를 함께', (r => r.fmr === 0.8 && r.fmrAlt && r.fmrAlt.fmr === 0.7)(ct([10, 10, 10], { year: 2028 })));
console.log(`tax-law-2026-test: ${pass} 통과, ${fail} 실패`);
process.exitCode = fail ? 1 : 0;
