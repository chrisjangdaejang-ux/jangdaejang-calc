/* #86 카드사·NHN KCP 심사 홈페이지 보완(대표 12/8 11:05) 회귀 시험. 실행: node tools/kcp-cardreview-test.js
   ① 84·85·90·91일 경계(주 단위·30일 단가·분양 신청 서버)  ② 잘못된 달력 날짜(2/30 등) 거절  ③ 소수 기간·소수 사용일·모르는 할인·같은 할인 두 번 거절(화면·서버)
   ④ 지킴이 3.4개월 반올림 거절  ⑤ 정책 전 계약(90일 초과) 일할 환불 권리  ⑥ 광고 설계 도우미 ↔ 문의 신청서 ↔ 서버 기간 일치(4주 칸 = 30일 상품 표시)
   ⑦ 상품별 기간(문의 폼·서버)  ⑧ 결제 잠금·결제대행사 NHN KCP 하나(대표 12/8 12:40 — #75 예전 결제대행사 안내 제거)·사업자 정보 바닥글 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const P = require('../assets/ad-prices.js');
const A = require('../assets/ad-plan-core.js');
const G = require('../assets/guard-core.js');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 500) : ''); } }

const E = require('./gs-harness')({ now: '2026-12-08T10:00:00+09:00', patch: g => g.replace(/\.insertCheckboxes\(\)/g, '') });
const ctx = E.ctx, post = b => E.post(b), gs = read('tools/agent-backend.gs');
const srvErr = o => { try { ctx.kcpTermCheck(o); return ''; } catch (e) { return String(e.message); } };

/* ① 경계 */
{
  check('① 30일 단가 상품: 90일 통과·91일 거절(화면)', P.checkOrder({ days: 90, prod: 'native' }).ok && !P.checkOrder({ days: 91, prod: 'native' }).ok);
  check('① 주 단위 상품(배너·분양 단지·브리핑): 84일 통과, 85·90·91일 거절(화면)', ['bunyang', 'home_top', 'cat_top', 'cat_top_bun', 'brief_ad'].every(k => P.checkOrder({ days: 84, prod: k }).ok && [85, 90, 91].every(d => !P.checkOrder({ days: d, prod: k }).ok)));
  check('① 주 단위 상품은 7·14·28·56·84일만, 30일 단가는 7·14·30·60·90일만, 제휴 30·90일', P.allowedDays('bunyang').join() === '7,14,28,56,84' && P.allowedDays('native').join() === '7,14,30,60,90' && P.allowedDays('agent').join() === '30,90'
    && !P.checkOrder({ days: 30, prod: 'home_top' }).ok && !P.checkOrder({ days: 28, prod: 'native' }).ok && !P.checkOrder({ days: 60, prod: 'agent' }).ok);
  check('① 서버 kcpTermCheck 상품별 이용권(allow)', srvErr({ days: 84, allow: [7, 14, 28, 56, 84] }) === '' && /골라 주세요/.test(srvErr({ days: 90, allow: [7, 14, 28, 56, 84] })) && /최대 90일/.test(srvErr({ days: 91 })));
  const day = n => { const d = new Date(Date.parse('2026-12-08T00:00:00+09:00') + n * 86400000); return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(d); };
  let biz = '';
  for (let i = 0; i < 10 && !biz; i++) { const d = '123456789' + i, w = [1, 3, 7, 1, 3, 7, 1, 3, 5]; let s = 0; for (let k = 0; k < 9; k++) s += +d[k] * w[k]; s += Math.floor(+d[8] * 5 / 10); if ((10 - s % 10) % 10 === +d[9]) biz = d; }
  let seq = 0;
  const ap = o => post(Object.assign({ action: 'adApply', company: '(주)시험개발', biz, manager: '김담당', phone: '010-1234-5678', danji: '시험단지' + (++seq), sido: '서울특별시', sgg: '강동구', kind: '아파트', hh: '500',
    approved: 'y', pdate: day(-3), url: 'https://example.com/notice', pos: ['bunyang'], start: day(1), prod: ['top'], dev: '시험시행', bld: '시험건설', agree: { label: true, score: true, stop: true, legal: true } }, o));
  const r84 = ap({ end: day(84) }), r85 = ap({ end: day(85) }), r90 = ap({ end: day(90) }), r91 = ap({ end: day(91) });
  check('① 서버 분양 신청(목록 상단 카드): 84일 통과 · 85·90일 거절(12주) · 91일 거절', r84.ok && !r85.ok && /84일/.test(r85.err) && !r90.ok && /84일/.test(r90.err) && !r91.ok, [r84, r85, r90, r91]);
  const p90 = ap({ end: day(90), prod: ['pin'] }), p91 = ap({ end: day(91), prod: ['pin'] }), tp90 = ap({ end: day(90), prod: ['top', 'pin'] }), t30 = ap({ end: day(30), prod: ['top'] }), tp30 = ap({ end: day(30), prod: ['top', 'pin'] });
  check('① 서버 분양 신청: 마커(30일 단가)만 90일 통과·91일 거절, 목록 상단 카드가 들어가면 90일 거절, 목록 상단 카드만 30일 거절(4주=28일)·마커와 함께면 30일 통과',
    p90.ok && !p91.ok && !tp90.ok && !t30.ok && /28/.test(t30.err) && tp30.ok, [p90, p91, tp90, t30, tp30]);
  /* ② 잘못된 날짜 */
  const bad = ap({ end: '2027-02-30' }), bad2 = ap({ start: '2026-13-01', end: day(28) });
  check('② 서버 분양 신청: 2/30·13월 같은 없는 날짜는 고쳐 맞추지 않고 거절', !bad.ok && /올바른 날짜/.test(bad.err) && !bad2.ok, [bad, bad2]);
  check('② 화면 endDate: 2/30·2/29(평년)·4/31·13월은 빈 값, 2028-02-29(윤년)는 계산', P.endDate('2027-02-30', 7) === '' && P.endDate('2027-02-29', 7) === '' && P.endDate('2026-04-31', 7) === '' && P.endDate('2026-13-01', 7) === '' && P.endDate('2028-02-29', 7) === '2028-03-06');
  check('② 화면 endDate: 소수 일수는 빈 값', P.endDate('2026-12-01', 30.5) === '' && P.endDate('2026-12-01', 84) === '2027-02-22');
  /* ③ 소수·모르는 할인·중복 */
  const co = o => P.checkOrder(o);
  check('③ 화면: 소수 기간·소수 사용일 거절', !co({ days: 30.5 }).ok && !co({ days: 90, usedDays: 3.5 }).ok && /정수/.test(co({ days: 90, usedDays: 3.5 }).err) && co({ days: 90, usedDays: 7 }).ok);
  check('③ 화면: 모르는 할인 종류 거절(명시 오류)', !co({ days: 30, discounts: ['vip'] }).ok && /알 수 없는 할인/.test(co({ days: 30, discounts: ['vip'] }).err) && !co({ days: 30, discounts: 'first' }).ok);
  check('③ 화면: 할인 중복(다른 두 개·같은 것 두 번) 거절', /한 가지만/.test(co({ days: 7, discounts: ['first', 'first'] }).err) && /한 가지만/.test(co({ days: 7, discounts: ['launch', 'first'] }).err) && co({ days: 7, discounts: ['first', ''] }).ok);
  check('③ 서버 kcpTermCheck: 소수 사용일·모르는 할인·중복 거절', /정수/.test(srvErr({ days: 90, usedDays: 3.5 })) && /알 수 없는 할인/.test(srvErr({ days: 30, discounts: ['vip'] })) && /한 가지만/.test(srvErr({ days: 30, discounts: ['found', 'found'] })) && /다시 골라/.test(srvErr({ days: 30.5 })));
  const dv = ap({ end: day(84), disc: ['vip'] }), dd = ap({ end: day(84), founding: true, disc: ['launch'] });
  check('③ 서버 분양 신청: 모르는 할인 · 창립 할인 두 번 거절', !dv.ok && /알 수 없는 할인/.test(dv.err) && !dd.ok && /한 가지만/.test(dd.err), [dv, dd]);
  const ag = o => post(Object.assign({ action: 'apply', reg: '11680-2020-' + String(10000 + (++seq)).padStart(5, '0'), office: '시험공인중개사사무소', ceo: '김대표', phone: '010-1111-2222', og: '11680', ogName: '강남구', sido: '서울특별시', extras: [], danji: [], agree: true, plan: 'basic' }, o));
  const g1 = ag({ term: 30.5 }), g2 = ag({ term: 30, disc: ['coupon'] }), g3 = ag({ term: 90, disc: ['period'] });
  check('③ 서버 제휴 신청: 소수 기간·모르는 할인·기간 할인 두 번 거절', !g1.ok && !g2.ok && /알 수 없는 할인/.test(g2.err) && !g3.ok && /한 가지만/.test(g3.err), [g1, g2, g3]);
}

/* ④ 지킴이 */
{
  check('④ 화면 지킴이 jgPrice: 3개월 2,700원 · 3.4개월·2.5개월은 0(반올림 안 함)', G.price(3) === 2700 && G.price(3.4) === 0 && G.price(2.5) === 0);
  check('④ 서버 지킴이 jgPrice 같은 규칙', ctx.jgPrice(3) === 2700 && ctx.jgPrice(3.4) === 0 && ctx.jgPrice(4) === 0);
  check('④ 서버 지킴이 주문·무료 등록: 소수 달 수 거절(Number.isInteger)', /const months = product === 'watch' \? Number\(b\.months\)/.test(gs) && /Number\.isInteger\(months\) && months >= 1 && months <= JG_PRICE\.maxMonths/.test(gs) && /Number\.isInteger\(months\) && months >= 1 && months <= JG_PRICE\.freeMaxMonths/.test(gs));
}

/* ⑤ 기존 계약 환불 */
{
  check('⑤ 정책 전 1년 계약(348,000원) 60일 사용 → 348,000 × 305 ÷ 365 = 290,794.5 → 290,795원(0원 아님 · 개정 전 정가 공제 290,000원보다 많음)', P.refundOf({ paid: 348000, usedDays: 60, days: 365 }) === 290795 && P.refundOf({ paid: 348000, legacyMonth: 29000, usedDays: 60, days: 365 }) === 290795);
  check('⑤ 6개월(182일) 계약 시작 전 → 전액', P.refundOf({ paid: 174000, month: 29000, usedDays: 0, days: 182 }) === 174000);
  check('⑤ 새 상품 90일: 78,300 × 60 ÷ 90 = 52,200(실제 결제금액 일할)', P.refundOf({ paid: 78300, usedDays: 30, days: 90 }) === 52200);
  check('⑤ 잘못된 값(소수 사용일·1년 초과·음수)은 0원이 아니라 null(계산 불가)', P.refundOf({ paid: 78300, month: 29000, usedDays: 3.5, days: 90 }) === null && P.refundOf({ paid: 78300, month: 29000, usedDays: 1, days: 400 }) === null && P.refundOf({ paid: 78300, month: 29000, usedDays: -1, days: 90 }) === null);
}

/* ⑥ 설계 ↔ 신청 ↔ 서버 */
{
  let bad = null, n = 0;
  const srvSeen = {};
  for (const I of A.INDUSTRIES) for (const U of A.PURPOSES) for (const b of [30, 100, 300, 1000, 5000]) for (const w of A.PERIODS) for (const sc of [{}, { sido: '서울특별시' }, { sido: '서울특별시', sgg: '강남구' }]) {
    const q = Object.assign({ industry: I.id, purpose: U.id, totalMan: b, weeks: w }, sc), r = A.plan(q, {});
    (r.plans || []).forEach(p => {
      (p.items || []).forEach(x => {
        n++;
        const it = A.ITEMS.find(i => i.id === x.id), al = P.allowedDays(it.key);
        if (al.indexOf(x.days) < 0) bad = bad || ['days', I.id, U.id, b, w, x];
        if (x.cost !== A.priceOf(it, x.weeks, A.scopeOf(q))) bad = bad || ['price', x];
        if (it.kind === 'tier') { const t = P.PRICES[it.key].tiers.find(t => P.tierWeeks(t.month, x.weeks) === x.cost); if (!t || P.periodPrice(t.month, { 7: 'w1', 14: 'w2', 30: 'm1', 60: 'm2', 90: 'm3' }[x.days]).total !== x.cost) bad = bad || ['tierprice', x]; }
        if (it.kind === 'tier' && x.weeks >= 4 && /주/.test(x.term)) bad = bad || ['label', x];
        if (it.kind === 'weeks' && x.term !== x.weeks + '주(' + (x.weeks * 7) + '일)') bad = bad || ['wlabel', x];
      });
      const f = A.formFill(q, Object.assign({ kind: r.kind, adTarget: r.adTarget }, p));
      if (!P.inquiryTermCheck(f.prods, f.period).ok) bad = bad || ['inq', I.id, U.id, w, f.prods, f.period];
      const key = f.prods.join() + '|' + f.period;
      if (!srvSeen[key]) { srvSeen[key] = 1; const s = post({ action: 'adInquiry', type: 'inquiry', company: '(주)시험', manager: '김담당', contact: '010-9876-5432', products: f.prods, region: f.region, period: f.period, memo: f.memo, agree: { privacy: true } }); if (!s.ok) bad = bad || ['srv', key, s]; }
      (p.items || []).forEach(x => { if (f.memo.indexOf(x.name + ' · ' + x.term) < 0) bad = bad || ['memo', x.term, f.memo]; });
    });
    if (r.kind === 'broker' && r.pick) { const f = A.formFill(q, r); if (!P.inquiryTermCheck(['agent'], f.period).ok) bad = bad || ['broker', f.period]; }
  }
  check(`⑥ 광고 설계 도우미 모든 조합(${n}개 자리): 실제 일수가 그 상품 이용권, 30일 단가 자리는 '30·60·90일'로 표시·가격 일치, 문의 신청서 기간이 화면·서버 검사 통과(${Object.keys(srvSeen).length}가지 서버 실행), 문의 내용에 자리별 기간`, !bad, bad);
  const r = A.plan({ industry: 'move', purpose: 'consult', totalMan: 300, weeks: 12 }, {});
  check("⑥ 예: 이사·상담·300만·12주 → 결과 아래 카드는 '90일 135만 원', 배너는 '12주(84일)'", r.plans.some(p => p.items.some(x => x.term === '90일' && x.cost === 1350000)) && r.plans.some(p => p.items.some(x => x.term === '12주(84일)')) && r.plans.every(p => !/최대 12주 동안/.test(p.head) || p.items.every(x => x.days === 84)), r.plans.map(p => [p.head, p.items.map(x => x.term)]));
  check("⑥ 설계 화면은 term(실제 일수)을 보여 줌", /\$\{esc\(x\.term \|\| x\.weeks \+ '주'\)\}/.test(read('ad/plan/index.html')));
}

/* ⑦ 상품별 문의 기간 */
{
  const inq = (prods, p) => P.inquiryTermCheck(prods, p).ok;
  check('⑦ 화면: 결과 아래 카드 + 12주(84일) 거절 · 상단 배너 + 90일 거절 · 제휴 + 60일 거절 · 섞으면 통과 · 미정 통과', !inq(['native'], '12주(84일)') && !inq(['home_top'], '90일') && !inq(['agent'], '60일') && inq(['native', 'home_top'], '90일') && inq(['native'], '미정·협의') && inq(['etc'], '12주(84일)'));
  const aq = (prods, p) => post({ action: 'adInquiry', type: 'inquiry', company: '(주)시험', manager: '김담당', contact: '010-9876-5432', products: prods, region: '', period: p, memo: '', agree: { privacy: true } });
  const s1 = aq(['native'], '12주(84일)'), s2 = aq(['home_top'], '90일'), s3 = aq(['agent'], '60일'), s4 = aq(['bunyang', 'etc'], '12주(84일)');
  check('⑦ 서버 adInquiry 같은 규칙(명시 오류)', !s1.ok && /7·14·30·60·90일/.test(s1.err) && !s2.ok && /1·2·4·8·12주/.test(s2.err) && !s3.ok && s4.ok, [s1, s2, s3, s4]);
  check('⑦ /ad/ 문의 폼이 보내기 전에 같은 검사', /inquiryTermCheck\(prods\(\), \$\('period'\)\.value\)/.test(read('ad/index.html')));
  const srvTerm = gs.match(/const AQ_TERM = \{[\s\S]*?\n\};/)[0];
  check('⑦ 서버 AQ_TERM 과 화면 INQ_TERM 상품·기간 목록 같음', Object.keys(P.INQ_TERM).every(k => srvTerm.includes(JSON.stringify(P.INQ_TERM[k].prods).replace(/"/g, "'").replace(/,/g, ', ')) && srvTerm.includes(JSON.stringify(P.INQ_TERM[k].periods).replace(/"/g, "'").replace(/,/g, ', '))));
}

/* ⑧ 결제 잠금·안내·바닥글 */
{
  check('⑧ 결제 잠금 그대로: 서버 PAID_OPEN=false · BILLING_OPEN=false · 화면 PAID_OPEN false', /^const PAID_OPEN = false;/m.test(gs) && /^const BILLING_OPEN = false;/m.test(gs) && /PAID_OPEN:\s*false/.test(read('assets/config.js')));
  const pages = ['ad/index.html', 'agent/index.html', 'bunyang/apply/index.html', 'dongne/index.html'];
  const old = pages.filter(f => /토스|PG 서비스를 이용하지/.test(read(f)));
  check('⑧ 대표 12/8 12:40: 광고·제휴·분양 신청·동네 파트너 화면에 예전 결제대행사 안내 없음', !old.length, old);
  check('⑧ 광고 결제 방법 표: 결제대행: NHN KCP', /<tr><th>결제 방법<\/th><td>[^\n]*결제대행: NHN KCP/.test(read('ad/index.html')));
  check('⑧ 동네 파트너: 자동 결제 안내는 결제가 열린 뒤(cfg.billing)에만', /\(cfg\.billing \? '<p>가입할 때 카드를 등록하고/.test(read('dongne/index.html')));
  const biz = read('assets/biz.js');
  check('⑧ 사업자 정보: 상호·대표·사업자등록번호·통신판매업 신고번호·주소·전화·이메일 + 이용약관·개인정보처리방침·환불정책 링크', ["name: '(주)장대장부동산그룹'", "ceo: '장용석'", "bizNo: '114-87-22721'", "mailOrderNo: '제2026-서울강남-06774호'", "addr: '서울특별시 강남구", "tel: '02-3444-5008'", "email: 'chris9387@hanmail.net'"].every(x => biz.includes(x))
    && /terms\/">이용약관/.test(biz) && /privacy\/"><b>개인정보처리방침/.test(biz) && /refund\/">환불정책/.test(biz));
  const pub = ['index.html', 'premium/index.html', 'brief/index.html', 'ad/index.html', 'ad/plan/index.html', 'agent/index.html', 'bunyang/apply/index.html', 'dongne/index.html', 'jeonse/guard/index.html', 'terms/index.html', 'refund/index.html', 'privacy/index.html',
    'check/index.html', 'land/index.html', 'solve/index.html', 'temp/index.html', 'lab/index.html', 'dongne/terms/index.html', 'move/terms/index.html', 'premium/sample/index.html', 'villa/z/index.html', 'villa/calc/index.html'];
  const miss = pub.filter(f => !/assets\/biz\.js\?v=\d+/.test(read(f)));
  check('⑧ 판매·약관·주요 공개 화면에 사업자 정보 바닥글(biz.js)', !miss.length, miss);
}

console.log(`\n카드사·KCP 심사 보완 회귀 시험: ${pass}개 통과, ${fail}개 실패`);
process.exit(fail ? 1 : 0);
