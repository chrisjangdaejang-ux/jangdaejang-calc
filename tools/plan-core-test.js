// 내 집 마련 플래너 공용 계산(assets/plan-core.js) + 계산기 숫자 대조(engine #239, 대표 2026-12-10 13:40)
//   ① 네 가구 사례(조선비즈 2026-12-10 조건) — 대출·월 상환·경계선 범위(결과 보기 전 기사 숫자로 정함, 금리 4.5~5% 가정)
//   ② 같은 함수: 플래너 은행 한도 = 대출 한도 계산기(loan-core limit) · 정책 대출 = loan-core policyLoans 상품 한도
//   ③ 화면에 손으로 적힌 규칙 문구(buy/·loan/·guide-budget)가 규칙 파일(loan-rules.js)과 같은지 — 다르면 '계산기 불일치'
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const P = require('../assets/plan-core.js'), L = require('../assets/loan-core.js'), R = require('../assets/loan-rules.js');
let ok = 0, bad = 0;
const check = (m, c, x) => { if (c) ok++; else { bad++; console.log('  ✗ ' + m + (x != null ? ' — ' + x : '')); } };
const inR = (v, lo, hi) => v >= lo && v <= hi;

console.log('① 네 가구');
{ // 1 노원 상계동 1인: 생애최초 · 현금 2억 · 연봉 5,500만 · 49㎡ 5억 8천
  const h = { cash: 20000, income: 5500, own: 'first', code: '11350', price: 58000, rate: 4.5 };
  const r = P.plan(h), b = r.at.best;
  check('1: 보금자리론이 가장 큰 대출', b.id === 'bogeum', b.name);
  check('1: 대출 3.8~4.2억(기사: 4억 가까이)', inR(b.L, 38000, 42000), b.L);
  check('1: 월 원리금 180~240만(기사: 190만 원대 — 공사 금리 5.4% 30년 기준이라 조금 높음)', inR(b.pay, 180, 240), Math.round(b.pay));
  const x = r.bounds.find(z => z.b === 60000);
  check('1: 6억 경계선 — 넘으면 은행 주담대로 바뀌고 현금 더 필요', x && x.below.id === 'bogeum' && x.above.id === 'bank' && x.dNeed > 5000, x && x.dNeed);
  const r59 = P.plan(Object.assign({}, h, { price: 63000 }));
  check('1: 59㎡(6억 3천)은 보금자리론 안 됨', r59.at.policy.find(p => p.id === 'bogeum').ok === false);
}
{ // 2 마포 전세 맞벌이: 생애최초 · 부부 1억 500만 · 현금 3억 3천 · 창동 9억
  const h = { cash: 33000, income: 10500, own: 'first', code: '11320', price: 90000, rate: 4.5, dual: 1 };
  const T = P.rateTypes(90000, P.norm(h)), v = T.find(x => x.rtype === 'var'), c = T.find(x => x.rtype === 'cyc');
  check('2: 변동 한도 4.6~5.4억(기사: 스트레스 금리로 5억 안팎)', inR(v.L, 46000, 54000), v.L);
  check('2: 주기형 한도 6억(15억 이하 최대)', c.L === 60000 && c.by === 'CAP', `${c.L} ${c.by}`);
  check('2: 주기형 월 원리금 280~320만(기사: 300만 원 안팎)', inR(c.pay, 280, 320), Math.round(c.pay));
  check('2: 스트레스 금리 변동 3%p · 주기형 1.2%p', v.stress === 3 && c.stress === 1.2, `${v.stress} ${c.stress}`);
}
{ // 3 봉천동 신혼: 생애최초 · 11억 5천 · 현금 6억 · 소득 1억 2천 · 금리 5%
  const h = { cash: 60000, income: 12000, own: 'first', newly: 1, code: '11620', price: 115000, rate: 5 };
  const b = P.plan(h).at.best;
  check('3: 대출 6억(기사: 6억 가까이)', b.L === 60000, b.L);
  check('3: 월 원리금 310~335만(기사: 320만 원대)', inR(b.pay, 310, 335), Math.round(b.pay));
  const bs = P.boundaries(P.norm(h), 115000), x = bs.find(z => z.b === 150000);
  check('3: 15억 경계선 — 넘으면 대출 2억 줄어듦', x && x.dL === -20000, x && x.dL);
}
{ // 4 홍제동 전세: 현금(보증금) 5억 · 연봉 5천 — DSR 한도 4억 미만
  const h = { cash: 50000, income: 5000, own: 'none', code: '11410', rate: 4.5 };
  const r = P.plan(h);
  const bank = r.routes.filter(x => x.id === 'bank' && x.rtype !== 'fixed');
  check('4: 은행 주담대 한도(변동·혼합·주기형) 모두 4억 미만(DSR)', bank.every(x => x.at && x.at.L < 40000 && x.at.by === 'DSR'), bank.map(x => x.at && x.at.L).join(','));
  const Ls = P.lease(h, { kind: 'jeonse', dep: 50000, ask: 5000 }, 3.25);
  check('4: 갱신요구권이면 보증금 5% = 2,500만 원까지', Ls.capUp === 2500 && Ls.renew.dep === 52500 && Ls.askOver === true);
  check('4: 전월세 전환율 상한 = 기준금리 + 2%p', Ls.conv === 5.25);
}

console.log('② 같은 함수');
{ const h = P.norm({ cash: 30000, income: 8000, own: 'none', g: 'reg', rate: 4.2 });
  for (const P0 of [50000, 90000, 150000, 160000, 260000]) {
    for (const rt of ['var', 'mix', 'cyc', 'fixed']) {
      const a = P.bankAt(P0, h, rt), l = L.limit({ price: P0, g: 'reg', own: 'none', income: 8000, debt: 0, rtype: rt, band: '5-9', rate: 4.2, term: 30 });
      check(`은행 ${P0}·${rt}: 플래너 = 대출 한도 계산기`, Math.abs(a.L - l.L) < 1e-6 && a.by === l.by, `${a.L} vs ${l.L}`);
    }
  }
  check('최대 집값 = 내 집 마련 계산기(loan-core maxPrice)', P.bankMax(h, 'cyc') === L.maxPrice(L.ctx({ g: 'reg', own: 'none', rtype: 'cyc', band: '5-9', income: 8000, cash: 30000, debt: 0, rate: 4.2, term: 30 })));
  const pf = P.policyAt(58000, P.norm({ cash: 20000, income: 5500, own: 'first', g: 'reg', rate: 4.5 })).find(x => x.id === 'bogeum');
  check('보금자리론 생애최초 한도 = 규칙 파일(4.2억)', pf.cap === R.POLICY.bogeum.cap.first && pf.cap === 42000);
  check('보금자리론 금리 = 공사 공시 + 규제지역 0.2%p', Math.abs(pf.rate - (R.POLICY.bogeum.rate.v + R.POLICY.bogeum.rate.regPlus)) < 1e-9, pf.rate);
}

console.log('③ 화면 규칙 문구 = 규칙 파일');
{ const buy = read('buy/index.html'), pct = v => Math.round(v * 100) + '%';
  const m = buy.match(/<li>LTV: 규제지역 무주택·처분조건부 1주택 (\d+)%, 생애최초 (\d+)%, 다주택 (\d+)% \/ 비규제지역 (\d+)% \(지방 생애최초 (\d+)%, 다주택 (\d+)%\)<\/li>/);
  check('buy/ LTV 문구가 규칙 파일과 같음', m && +m[1] === R.LTV.reg.none.v * 100 && +m[2] === R.LTV.reg.first.v * 100 && +m[3] === R.LTV.reg.multi.v * 100 && +m[4] === R.LTV.capfree.none.v * 100 && +m[5] === R.LTV.local.first.v * 100 && +m[6] === R.LTV.local.multi.v * 100, m && m.slice(1).join(','));
  check('buy/ 가격대별 한도 문구(15억 6억 · 25억 4억 · 2억)', /시가 15억 이하 6억, 15억 초과~25억 4억, 25억 초과 2억/.test(buy) && R.CAP.v[0].upTo === 150000 && R.CAP.v[0].max === 60000 && R.CAP.v[1].max === 40000 && R.CAP.v[2].max === 20000);
  const sm = buy.match(/수도권·규제지역 ([\d.]+)% × 금리유형 비율\(변동 (\d+)%·혼합 (\d+)%·주기 (\d+)%\), 지방 비규제 ([\d.]+)% × (\d+)%/);
  check('buy/ 스트레스 금리 문구가 규칙 파일과 같음', sm && +sm[1] === R.STRESS.periods[0].rate && +sm[2] === 100 && +sm[3] === R.typeRatio(3, 'mix', '5-9') * 100 && +sm[4] === R.typeRatio(3, 'cyc', '5-9') * 100 && +sm[5] === R.STRESS.periods[1].rate && +sm[6] === R.STRESS.periods[1].base * 100, sm && sm.slice(1).join(','));
  const gb = read('assets/guide-budget.js');
  check("guide-budget '생애최초 LTV 70%' 문구 = 규칙 파일", /생애최초는 담보 비율\(LTV\)이 70%로/.test(gb) && R.LTV.reg.first.v === 0.7);
  const gc = read('assets/guide-core.js');
  check("guide-core '15억 원 이하 6억 · 25억 원 이하 4억 · 그 위 2억' = 규칙 파일", /15억 원 이하 6억 · 25억 원 이하 4억 · 그 위 2억/.test(gc));
  check('guide-core 스트레스 DSR 지방 값은 반올림하지 않음(0.75%p)', /Math\.round\(l \* 100\) \/ 100/.test(gc));
  check('플래너 화면이 같은 계산 파일을 읽음', /plan-core\.js/.test(read('plan/index.html')) && /loan-core\.js/.test(read('plan/index.html')) && /policy-kb\.js/.test(read('plan/index.html')));
  check('플래너 화면: 현금·소득을 주소로 받지 않음', !/Q\.get\('(cash|income|debt|c|i|d)'\)/.test(read('plan/index.html')));
}
console.log(`\n내 집 마련 플래너 시험: 통과 ${ok} · 실패 ${bad}`);
if (bad) process.exitCode = 1;
