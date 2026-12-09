/* #86 결제 대행사(NHN KCP) 재심사 — '파는 모든 기간 상품 최대 90일' 확인 시험. 실행: node tools/kcp-90days-test.js
   ① 7·14·30·60·90일 가격(30일 단가 상품)  ② 1·2·4·8·12주 가격(주 단위 상품 — 이슈 #86 표 그대로)  ③ 지역 제휴 중개사 30·90일·창립 90일
   ④ 부가세(VAT)  ⑤ 끝나는 날(시작일 포함)  ⑥ 일할 환불  ⑦ 90일 초과·잘못된 기간·할인 두 개 거절(화면·서버)
   ⑧ 서버(tools/agent-backend.gs)를 가짜 시트 위에서 돌려 분양 광고 신청·광고 문의·제휴 신청·동네 파트너·지킴이의 90일 제한 확인
   ⑨ 기존 상품 회귀(리포트 9,900·29,000원, 모닝 브리핑 3,900·5,900·4,900·9,900원 30일, 유료 잠금 PAID_OPEN=false 그대로)
   ⑩ 화면 글에 90일 넘는 판매 기간 표현(6개월·1년·12개월·연간·3회 이용권·장기 할인)이 남아 있지 않음
   실제 구글 서버·결제에는 접속하지 않아요. */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const P = require('../assets/ad-prices.js');
const A = require('../assets/ad-plan-core.js');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } }

/* ① 30일 단가 상품: 7일 30% · 14일 55% · 30일 · 60일 ×2×95% · 90일 ×3×90% (천 원 반올림) — 이슈 예시: 결과 하단 전국 15만/27.5만/50만/95만/135만 */
{
  const nat = P.PRICES.native.tiers[0].month, row = P.PERIODS.map(x => P.periodPrice(nat, x.id).total);
  check('① 결과 아래 카드 전국: 7일 15만·14일 27.5만·30일 50만·60일 95만·90일 135만', row.join() === '150000,275000,500000,950000,1350000', row);
  check('① 기간은 7·14·30·60·90일 다섯 개뿐(모두 90일 이하)', P.PERIODS.map(x => x.days).join() === '7,14,30,60,90' && P.MAX_DAYS === 90);
  check('① 60일 = 30일 × 2 × 95%, 90일 = 30일 × 3 × 90%(여러 단가)', [150000, 300000, 600000, 800000, 1500000].every(m => P.periodPrice(m, 'm2').total === P.rnd(m * 2 * 0.95) && P.periodPrice(m, 'm3').total === P.rnd(m * 3 * 0.9)));
  check('① 모든 기간 금액 천 원 단위', P.PERIODS.every(x => [90000, 150000, 300000, 500000, 800000, 1100000, 123456].every(m => P.periodPrice(m, x.id).total % 1000 === 0)));
  check('① 6개월·1년·3개월(달력) 기간 이름 없음 → null', ['m6', 'y1', 'm12', 'd120'].every(id => P.periodPrice(500000, id) === null));
  check('① 런칭가는 기간 할인 없이 × 30일 수(할인은 하나만): 마커 49만 → 60일 98만·90일 147만', P.launchPeriod(490000, 'm2').total === 980000 && P.launchPeriod(490000, 'm3').total === 1470000);
}

/* ② 주 단위 상품: 이슈 #86 표 그대로 */
{
  const W = (k, n) => P.weeksPrice(P.PRICES[k], n);
  const T = {
    home_top: [[4, 1500000], [8, 2850000], [12, 4050000]],
    cat_top: [[4, 800000], [8, 1520000], [12, 2160000]],
    cat_top_bun: [[4, 900000], [8, 1710000], [12, 2430000]],
    brief_ad: [[4, 800000], [8, 1520000], [12, 2160000]],
    bunyang: [[1, 300000], [2, 500000], [4, 900000], [8, 1710000], [12, 2430000]]
  };
  for (const k in T) check(`② ${k} 표 가격`, T[k].every(([n, v]) => W(k, n) === v), T[k].map(([n]) => [n, W(k, n)]));
  check('② 8주 = 4주 × 2 × 95%, 12주 = 4주 × 3 × 90%', Object.keys(T).every(k => W(k, 8) === Math.round(P.PRICES[k].weeks[4] * 2 * 0.95) && W(k, 12) === Math.round(P.PRICES[k].weeks[4] * 3 * 0.9)));
  check('② 13주(91일)·26주·52주는 팔지 않음(null)', Object.keys(T).every(k => [13, 16, 26, 52].every(n => W(k, n) === null)));
  check('② 원래 없던 주 수는 새로 만들지 않음(분양 집중 패키지는 4주 묶음만)', W('pkg_bunyang', 4) === 1500000 && W('pkg_bunyang', 8) === null && W('pkg_bunyang', 12) === null);
  check('② 분양 창립 광고주 50%: 4주 45만, 8주·12주는 묶음 할인 없이 4주×묶음의 50%(90만·135만)', P.launchWeeks(P.PRICES.bunyang, 4) === 450000 && P.launchWeeks(P.PRICES.bunyang, 8) === 900000 && P.launchWeeks(P.PRICES.bunyang, 12) === 1350000);
  check('② 3회 이용권·장기 할인 설정 없음', !('pass3' in P.PRICES.bunyang) && !P.PRICES.longWeeks && !('m6' in P.PRICES.period) && !('y1' in P.PRICES.period));
  check('② 광고 설계 도우미: 고르는 기간 1·2·4·8·12주, 모든 자리 13주 이상 금액 없음', JSON.stringify(A.PERIODS) === '[1,2,4,8,12]' && A.ITEMS.every(it => A.priceOf(it, 13) == null && A.priceOf(it, 52) == null));
  let over = null;
  for (const I of A.INDUSTRIES) for (const U of A.PURPOSES) for (const b of [30, 300, 3000, 30000]) for (const w of A.PERIODS) {
    const r = A.plan({ industry: I.id, purpose: U.id, totalMan: b, weeks: w }, {});
    (r.plans || []).forEach(p => (p.items || []).forEach(x => { if (x.weeks * 7 > 90) over = over || [I.id, U.id, b, w, x]; }));
    if (r.kind === 'broker' && r.pick && r.pick.days > 90) over = over || ['broker', r.pick];
  }
  check('② 광고 설계 도우미 모든 조합: 84일(12주)을 넘는 구성 없음', !over, over);
}

/* ③ 지역 제휴 중개사: 30일 19,000/29,000/49,000 · 90일 51,300/78,300/132,300 · 창립 처음 90일 39,900/60,900/102,900 */
{
  const ag = P.PRICES.agent.plans, by = id => ag.find(p => p.id === id);
  check('③ 30일 소속·기본·프리미엄 = 19,000·29,000·49,000원', ['member', 'basic', 'premium'].map(id => by(id).month).join() === '19000,29000,49000');
  check('③ 90일 = 30일 × 3 × 90% = 51,300·78,300·132,300원', ['member', 'basic', 'premium'].every(id => by(id).d90 === Math.round(by(id).month * 3 * 0.9)) && ['member', 'basic', 'premium'].map(id => by(id).d90).join() === '51300,78300,132300');
  check('③ 창립 제휴 처음 90일 = 30일 × 3 × 70% = 39,900·60,900·102,900원(90일 10%와 겹치지 않음)', ['member', 'basic', 'premium'].every(id => by(id).found90 === Math.round(by(id).month * 3 * 0.7)) && ['member', 'basic', 'premium'].map(id => by(id).found90).join() === '39900,60900,102900');
  const page = read('agent/index.html');
  check('③ agent/ 표·화면 숫자가 같은 값', ['29,000원', '49,000원', '19,000원', '78,300원', '132,300원', '51,300원', '60,900원', '102,900원', '39,900원'].every(x => page.includes(x))
    && /basic:\{name:'기본', d30:29000, d90:78300, found:60900\}/.test(page) && /premium:\{name:'프리미엄', d30:49000, d90:132300, found:102900\}/.test(page) && /member:\{name:'소속 상담', d30:19000, d90:51300, found:39900\}/.test(page));
  check('③ agent/ 에 연간 결제·1년 금액 없음', !/연간|1년|348,000|588,000|228,000|243,600|411,600|159,600/.test(page.replace(/<script[^>]*src=[^>]*><\/script>/g, '')));
  check('③ /ad/ 단가표 제휴 칸에 "30일·90일 이용권" 안내', /key === 'agent' \? '30일·90일 이용권 요금이에요/.test(read('ad/index.html')));
  check('③ agent/ 신청 때 이용 기간(30·90일) 함께 보냄', /name="term" value="30"/.test(page) && /name="term" value="90"/.test(page) && /term:termVal\(\)/.test(page));
}

/* ④ 부가세 */
{
  check('④ 부가세 10%: 78,300 → 86,130 · 102,900 → 113,190 · 135만 → 148.5만', P.withVat(78300) === 86130 && P.withVat(102900) === 113190 && P.withVat(1350000) === 1485000);
  const page = read('agent/index.html');
  check('④ agent/ 입금 금액은 부가세 포함(× 1.1)', /won\(Math\.round\(amt\*1\.1\)\)/.test(page) && /won\(Math\.round\(p\.found\*1\.1\)\)/.test(page));
  check('④ /ad/ 금액은 모두 VAT 별도 표시', /모든 금액은 VAT 별도예요/.test(read('ad/index.html')));
}

/* ⑤ 끝나는 날(시작일 포함) */
{
  check('⑤ 12/1 시작 30일 → 12/30 · 60일 → 1/29 · 90일 → 2/28', P.endDate('2026-12-01', 30) === '2026-12-30' && P.endDate('2026-12-01', 60) === '2027-01-29' && P.endDate('2026-12-01', 90) === '2027-02-28');
  check('⑤ 12주(84일) → 2/22 · 달력 3개월(12/1~3/1, 91일)은 만들 수 없음', P.endDate('2026-12-01', 84) === '2027-02-22' && P.endDate('2026-12-01', 91) === '');
}

/* ⑥ 일할 환불(지역 제휴 중개사 중도 해지) */
{
  check('⑥ 시작 전(0일 사용)이면 전액', P.refundOf({ paid: 78300, month: 29000, usedDays: 0, days: 90 }) === 78300);
  check('⑥ 기본 90일 78,300원 중 30일 사용 → 78,300 × 60 ÷ 90 = 52,200원', P.refundOf({ paid: 78300, usedDays: 30, days: 90 }) === 52200);
  check('⑥ 창립 60,900원 중 45일 사용 → 60,900 × 45 ÷ 90 = 30,450원(할인 결제금액 기준 — 정가 공제 없음)', P.refundOf({ paid: 60900, usedDays: 45, days: 90 }) === 30450);
  check('⑥ 70일 사용해도 남은 20일만큼 환불(60,900 × 20 ÷ 90 = 13,533.3 → 13,534) · 다 쓰면 0원', P.refundOf({ paid: 60900, usedDays: 70, days: 90 }) === 13534 && P.refundOf({ paid: 29000, usedDays: 30, days: 30 }) === 0);
  check('⑥ 정책 전 맺은 90일 넘는 계약(예: 1년 348,000원 중 60일 사용)도 같은 일할 규칙으로 환불 권리 유지(#86 12/8)', P.refundOf({ paid: 348000, usedDays: 60, days: 365 }) === 290795 && P.refundOf({ paid: 100000, usedDays: 10, days: 120 }) === 91667);
  check('⑥ agent/ 환불 규정이 실제 결제금액 × 남은 이용일수 ÷ 전체 계약일수 기준(정가 기준 문구 없음)', /실제 결제금액\(할인 적용 후\) × 남은 이용일수 ÷ 전체 계약일수/.test(read('agent/index.html')) && !/30일 정가의 하루 금액/.test(read('agent/index.html')));
}

/* ⑦ 주문 확인 규칙(화면) */
{
  const ok = o => P.checkOrder(o).ok;
  check('⑦ 1~90일은 통과', [1, 7, 14, 28, 30, 56, 60, 84, 90].every(d => ok({ days: d })));
  check('⑦ 91일·120일·365일 거절', [91, 92, 120, 182, 365].every(d => !ok({ days: d })) && /최대 90일/.test(P.checkOrder({ days: 91 }).err));
  check('⑦ 잘못된 기간(0·음수·소수·글자) 거절', [0, -7, 1.5, 'abc', null, undefined].every(d => !ok({ days: d })));
  check('⑦ 할인 두 개(창립 + 첫 주) 거절 · 하나는 통과', !ok({ days: 7, discounts: ['launch', 'first'] }) && ok({ days: 7, discounts: ['first'] }) && /한 가지만/.test(P.checkOrder({ days: 30, discounts: ['found', 'period'] }).err));
  check('⑦ 첫 주 결제액 차감 연장: 첫 7일 포함 90일까지만', P.extendPrice(300000, 'm3', 45000) === 765000 && P.extendPrice(300000, 'm3', 45000, 90) === null && P.extendPrice(300000, 'y1', 45000) === null && P.extendPrice(300000, 'w1', 45000) === null);
  check('⑦ 이미 쓴 날이 기간보다 길면 거절', !ok({ days: 30, usedDays: 30 }) && ok({ days: 90, usedDays: 7 }));
}

/* ⑧ 서버 — 가짜 시트 위에서 */
{
  const E = require('./gs-harness')({ now: '2026-12-03T10:00:00+09:00', patch: g => g.replace(/\.insertCheckboxes\(\)/g, '') });   // 가짜 시트에는 체크박스가 없어서
  const ctx = E.ctx || null;
  const gs = read('tools/agent-backend.gs');
  check('⑧ 서버 공통 검사 kcpTermCheck · KCP_MAX_DAYS = 90', /const KCP_MAX_DAYS = 90;/.test(gs) && /function kcpTermCheck\(o\)/.test(gs));
  check('⑧ 서버 분양 광고 최대 노출 90일(30일 단가 상품만)·목록 상단 카드 84일(예전 366)', /const AD_MAX_DAYS = 90;/.test(gs) && /const AD_WEEK_MAX_DAYS = 84;/.test(gs) && !/AD_MAX_DAYS = 366/.test(gs));
  check('⑧ 서버 광고 문의 희망 기간에 3개월·6개월·1년 없음(거절 목록에만)', (() => { const m = gs.match(/const AQ_PERIOD = \[([^\]]*)\]/); return m && !/3개월|6개월|1년/.test(m[1]) && /'90일'/.test(m[1]) && /'12주\(84일\)'/.test(m[1]); })());
  check('⑧ 서버 제휴 이용 기간 30·90일 · 가격표가 화면과 같음', /const AGENT_TERMS = \[30, 90\];/.test(gs) && /기본: \{ d30: 29000, d90: 78300, found90: 60900 \}/.test(gs) && /프리미엄: \{ d30: 49000, d90: 132300, found90: 102900 \}/.test(gs) && /'소속 상담': \{ d30: 19000, d90: 51300, found90: 39900 \}/.test(gs));
  check('⑧ 서버 지킴이 돈 내는 기간 최대 3개월', /JG_PRICE = \{[^}]*maxMonths: 3,/.test(gs));
  /* 실제로 돌려 보기 */
  const day = n => { const d = new Date(Date.parse('2026-12-03T00:00:00+09:00') + n * 86400000); return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(d); };
  const BIZ = '1234567891';
  const base = () => ({ action: 'adApply', company: '(주)시험개발', biz: BIZ, manager: '김담당', phone: '010-1234-5678', danji: '시험단지', sido: '서울특별시', sgg: '강동구', kind: '아파트', hh: '500',
    approved: 'y', pdate: day(-3), url: 'https://example.com/notice', pos: ['bunyang'], start: day(1), end: day(84), prod: ['top'], dev: '시험시행', bld: '시험건설',
    agree: { label: true, score: true, stop: true, legal: true } });
  const post = b => E.post(b);
  /* 사업자번호 검증식에 맞는 번호 찾기 */
  let biz = '';
  for (let i = 0; i < 10 && !biz; i++) { const d = '123456789' + i, w = [1, 3, 7, 1, 3, 7, 1, 3, 5]; let s = 0; for (let k = 0; k < 9; k++) s += +d[k] * w[k]; s += Math.floor(+d[8] * 5 / 10); if ((10 - s % 10) % 10 === +d[9]) biz = d; }
  const B = o => Object.assign(base(), { biz }, o);
  const a90 = post(B({}));
  check('⑧ 분양 광고 신청: 목록 상단 카드 시작일 포함 84일(12주) 통과', a90.ok, a90);
  const a91 = post(B({ danji: '시험단지2', end: day(91) }));
  check('⑧ 분양 광고 신청: 91일 거절', !a91.ok && /최대 90일/.test(a91.err), a91);
  const a365 = post(B({ danji: '시험단지3', end: day(366) }));
  check('⑧ 분양 광고 신청: 1년 거절', !a365.ok && /최대 90일/.test(a365.err), a365);
  const aDisc = post(B({ danji: '시험단지4', founding: true, disc: ['first'] }));
  check('⑧ 분양 광고 신청: 창립 광고주 + 다른 할인 같이 → 거절', !aDisc.ok && /한 가지만/.test(aDisc.err), aDisc);
  const aFound = post(B({ danji: '시험단지5', founding: true }));
  check('⑧ 분양 광고 신청: 창립 광고주 하나만은 통과', aFound.ok, aFound);
  const aq = (p, prods) => post({ action: 'adInquiry', type: 'inquiry', company: '(주)시험', manager: '김담당', contact: '010-9876-5432', products: prods || ['native'], region: '', period: p, memo: '', agree: { privacy: true } });
  check('⑧ 광고 문의: 30일 단가 상품 7·14·30·60·90일, 주 단위 상품 1·2·4·8·12주, 섞으면 둘 다 통과', ['1주(7일)', '2주(14일)', '30일', '60일', '90일', '미정·협의', ''].every(p => aq(p).ok)
    && ['1주(7일)', '2주(14일)', '4주(28일)', '8주(56일)', '12주(84일)'].every(p => aq(p, ['cat_top']).ok) && ['4주(28일)', '90일'].every(p => aq(p, ['cat_top', 'native']).ok));
  check('⑧ 광고 문의: 3개월·6개월·1년 거절(최대 90일)', ['3개월', '6개월', '1년'].every(p => { const r = aq(p); return !r.ok && /최대 90일/.test(r.err); }));
  check('⑧ 광고 문의: 잘못된 기간 거절', ['10년', '91일', '13주'].every(p => !aq(p).ok));
  const ap = o => post(Object.assign({ action: 'apply', reg: '11680-2020-' + String(Math.floor(Math.random() * 1e5)).padStart(5, '0'), office: '시험공인중개사사무소', ceo: '김대표', phone: '010-1111-2222', og: '11680', ogName: '강남구', sido: '서울특별시', extras: [], danji: [], agree: true, plan: 'basic' }, o));
  const t30 = ap({}), t90 = ap({ term: 90 }), t90f = ap({ term: 90, founding: true });
  check('⑧ 제휴 신청: 기간 없음(예전 화면) = 30일, 30·90일 통과, 창립 90일 통과', t30.ok && t30.term === 30 && t30.amount === 29000 && t90.ok && t90.term === 90 && t90.amount === 78300 && t90f.ok && t90f.amount === 60900, [t30, t90, t90f]);
  const t365 = ap({ term: 365 }), t60 = ap({ term: 60 }), tbad = ap({ term: 'abc' }), tf30 = ap({ term: 30, founding: true }), tdup = ap({ term: 90, founding: true, disc: ['first'] });
  check('⑧ 제휴 신청: 365일·60일·글자 거절', !t365.ok && !t60.ok && !tbad.ok && /최대 90일/.test(t365.err), [t365, t60, tbad]);
  check('⑧ 제휴 신청: 창립 할인은 90일에만 · 다른 할인과 같이 거절', !tf30.ok && /90일 이용권에만/.test(tf30.err) && !tdup.ok && /한 가지만/.test(tdup.err), [tf30, tdup]);
  const rows = (E.sheets['중개사'] || { rows: [] }).rows;
  check('⑧ 제휴 신청 시트 메모에 이용 기간·금액 기록', rows.some(r => /이용 기간 90일 · 78,300원/.test(String(r[17] || ''))), rows.map(r => r[17]));
  check('⑧ 유료 잠금 PAID_OPEN=false 그대로', /^const PAID_OPEN = false;/m.test(gs));
}

/* ⑨ 기존 상품 회귀 — 이번 변경 범위 밖(값 그대로) */
{
  const gs = read('tools/agent-backend.gs');
  check('⑨ 리포트 9,900원·비교 패키지 29,000원·청약 9,900원 그대로', /single: \{ name: '단지 리포트', amount: 9900/.test(gs) && /pack: +\{ name: '비교 패키지', amount: 29000/.test(gs) && /cy: +\{ name: '청약 당첨 플랜', amount: 9900/.test(gs));
  check('⑨ 모닝 브리핑 3,900·5,900·4,900·9,900원 · 30일', /id: 'brief', [^\n]*amount: 3900/.test(gs) && /id: 'brief_plus', [^\n]*amount: 5900/.test(gs) && /id: 'brief_pro', [^\n]*amount: 4900/.test(gs) && /id: 'brief_pro_plus', [^\n]*amount: 9900/.test(gs) && /Object\.assign\(\{ days: 30 \}, t\)/.test(gs));
  check('⑨ 화면 유료 잠금 그대로(config PAID_OPEN false)', /PAID_OPEN:\s*false/.test(read('assets/config.js')));
  check('⑨ 첫 광고 첫 주 50% 할인·분양 런칭가 그대로', P.PRICES.guide.firstWeekOff === 50 && P.PRICES.bunyang.launchOff === 50 && P.PRICES.bunyang_pin.launch === 490000 && P.PRICES.pkg_found.launch === 1290000);
}

/* ⑩ 화면 글에 90일 넘는 판매 기간 표현이 남아 있지 않음 */
{
  const files = ['ad/index.html', 'ad/plan/index.html', 'agent/index.html', 'bunyang/apply/index.html', 'assets/ad-prices.js', 'assets/ad-plan-core.js'];
  const strip = s => s.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');
  /* 판매 기간이 아닌 줄(개인정보 보관·거래 통계 기간)은 빼고 봄 */
  const notSale = /보관|파기|최근 12개월|실거래|거래 금액 합계|국세기본법|5년/;
  const BAD = /6개월|1년|12개월|연간|장기 할인|3회 이용권|26주|52주|연 [0-9]|년 결제/;
  const hits = [];
  files.forEach(f => strip(read(f)).split('\n').forEach((l, i) => { if (BAD.test(l) && !notSale.test(l)) hits.push(f + ':' + (i + 1) + ' ' + l.trim().slice(0, 80)); }));
  check('⑩ 광고·제휴·분양 신청 화면에 90일 넘는 판매 기간 표현 없음', !hits.length, hits.slice(0, 8));
  check('⑩ 동네 파트너 신청 화면에 연간 선택 없음', !/data-p="y"/.test(read('dongne/index.html')) && !/연간 · 12개월/.test(read('dongne/index.html')));
  check('⑩ 서버: 동네 파트너 연간 새 가입·바꾸기 거절', (read('tools/agent-backend.gs').match(/if \(b\.plan === 'y'\) throw new Error\('연간 요금제는 팔지 않아요/g) || []).length === 2);
  check('⑩ 자동 결제(정기 결제) 새로 넣지 않음 — 광고·제휴 화면에 자동 결제 안내는 "없음"만', ['ad/index.html', 'agent/index.html'].every(f => (read(f).match(/자동 결제[^<]{0,24}/g) || []).every(x => /없|않/.test(x))), ['ad/index.html', 'agent/index.html'].map(f => read(f).match(/자동 결제[^<]{0,24}/g)));
  check('⑩ sw.js 캐시 번호 jdj-v391 이상 · 바뀐 파일 번호', /const V = 'jdj-v(39[1-9]|[4-9]\d\d)'/.test(read('sw.js')) && /ad-prices\.js\?v=([5-9]|\d\d)/.test(read('sw.js')) && /ad-plan-core\.js\?v=(9|\d\d)/.test(read('sw.js')));
}

console.log(`\nKCP 최대 90일 확인: ${pass}개 통과, ${fail}개 실패`);
process.exit(fail ? 1 : 0);
