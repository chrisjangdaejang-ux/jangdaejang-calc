/* 내 비서 상담 채점용 '따로 계산기'(engine 이슈 [교차검증] 비서 상담 300문항, docs/collab/41-assistant-eval.md)
   목적: 앱 계산 코드(tax/tax-engine.js·assets/loan-core.js·chungyak/cy-engine.js)를 한 줄도 쓰지 않고, 법 조문·공식 안내의 숫자만으로
         다시 계산해 '기대값'을 만듭니다. 앱과 같은 답이 나오면 두 계산이 서로를 확인한 것이고, 다르면 어느 쪽이 틀렸는지 조문으로 판정해요.
   계산 방식도 일부러 다르게 했어요:
     - 누진세: 앱은 '과표 × 세율 − 누진공제', 여기는 구간마다 잘라 더하기(조문 문언 그대로)
     - 보유·거주 기간: 앱은 응당일 더하기, 여기는 (연·월·일) 비교
     - 대출 원금: 앱은 연금 현가 공식, 여기는 매달 갚을 돈을 맞추는 이분 탐색
   단위: 세금은 원, 대출·중개보수는 만 원. 근거는 함수 머리말. 기준일 2026-12-05.
   세제개편(2026.12.2 국회 통과·공포 전)은 엔진 docs/collab/38-tax-reform-2026.md 표의 숫자를 그대로 옮겼어요(같은 보도·입법예고 근거). */
'use strict';
const EOK = 1e8;

/* ---------- 누진세(구간 잘라 더하기) ---------- */
function slices(base, caps, rates, add) {
  let tax = 0, lo = 0;
  for (let i = 0; i < caps.length; i++) {
    const hi = caps[i];
    if (base > lo) tax += (Math.min(base, hi) - lo) * (rates[i] + (add || 0));
    lo = hi;
  }
  return tax;
}
const INF = Number.POSITIVE_INFINITY;
/* 소득세법 제55조 제1항(2023.1.1 이후) */
const INC_CAPS = [14e6, 50e6, 88e6, 150e6, 300e6, 500e6, 1000e6, INF], INC_RATES = [0.06, 0.15, 0.24, 0.35, 0.38, 0.40, 0.42, 0.45];

/* ---------- 날짜 ---------- */
const ymd = s => s.split('-').map(Number);
/** 만 나이처럼 센 햇수: b 날짜가 a 의 같은 월·일에 닿으면 한 해 */
function fullY(a, b) { const [y1, m1, d1] = ymd(a), [y2, m2, d2] = ymd(b); let n = y2 - y1; if (m2 < m1 || (m2 === m1 && d2 < d1)) n--; return Math.max(0, n); }
function fullM(a, b) { const [y1, m1, d1] = ymd(a), [y2, m2, d2] = ymd(b); let n = (y2 - y1) * 12 + (m2 - m1); if (d2 < d1) n--; return Math.max(0, n); }

/* ---------- 조정대상지역(서울) — 공개 발표 이력으로 따로 적음 ----------
   2016.11.3 서울 25개 구 전역 지정(11·3 대책) → 2023.1.5 강남·서초·송파·용산만 남기고 해제(국토교통부 2023.1.2 발표) → 2025.10.16 서울 전역 다시 지정(10·15 대책) */
const KEEP4 = ['강남구', '서초구', '송파구', '용산구'];
function seoulAdj(gu, date) {
  if (date < '2016-11-03') return false;
  if (date < '2023-01-05') return true;
  if (KEEP4.indexOf(gu) >= 0) return true;
  return date >= '2025-10-16';
}

/* ---------- 양도소득세 ----------
   소득세법 제89조(1세대1주택 비과세·12억), 시행령 제154조(2년 보유, 2017.8.3 이후 조정지역 취득은 2년 거주), 제160조(고가주택 안분),
   제95조 표1·표2(장기보유특별공제), 제103조(기본공제 250만), 제104조(단기 70·60%, 조정지역 다주택 +20·30%p, 2022.5.10~2026.5.9 한시 배제),
   지방세법 제103조의3(지방소득세 10%).
   개정(38 문서 2장): 2027 중과 +5·10%p · 2028 +10·15%p(2년 이상 보유), 2029 원래대로 / 2028 1주택 보유2%+거주6%·일반 보유1%(15%)·거주2%(30%) 중 큰 것, 한도 20억 /
   2029~ 1주택 거주8%·일반 거주2%(30%), 한도 10억 / 2027~ 10년 거주·30억 이하 1주택 기본공제 2,500만(법률 제22151호 부칙 제13조), 2026.5.10~12.31 양도분은 2027년 이후 신고 시에만 중과 +5·10%p(부칙 제14조 제2항).
   p: { acq, sale(YYYY-MM-DD), acqP, saleP(원), hh(1|2|3), residM, acqAdj, saleAdj, exp } → { total, tax, local, base, taxable, ltdRate, exempt, heavy } */
function cgt(p) {
  const hold = fullY(p.acq, p.sale), resY = Math.floor((p.residM || 0) / 12), gain = p.saleP - p.acqP - (p.exp || 0);
  const yr = +p.sale.slice(0, 4);
  let exempt = 'none';
  const one = p.hh === 1;
  const okOne = one && hold >= 2 && (!(p.acqAdj && p.acq >= '2017-08-03') || (p.residM || 0) >= 24);
  if (gain <= 0) return { total: 0, tax: 0, local: 0, exempt: okOne ? 'full' : 'none', ltdRate: 0, heavy: 0, base: 0, taxable: 0 };
  let taxable = gain;
  if (okOne) {
    if (p.saleP <= 12 * EOK) return { total: 0, tax: 0, local: 0, exempt: 'full', ltdRate: 0, heavy: 0, base: 0, taxable: 0 };
    exempt = 'partial';
    taxable = Math.floor(gain * (p.saleP - 12 * EOK) / p.saleP);
  }
  /* 중과 */
  let heavy = 0;
  if (!okOne && p.hh >= 2 && p.saleAdj && !(p.sale >= '2022-05-10' && p.sale <= '2026-05-09')) {
    heavy = p.hh >= 3 ? 0.30 : 0.20;
    if (hold >= 2 && (yr === 2027 || (p.fileAfter2027 === true && p.sale >= '2026-05-10' && yr === 2026))) heavy = p.hh >= 3 ? 0.10 : 0.05;   // 2026.5.10~12.31 양도분은 2027.1.1 이후 실제 신고할 때만(법률 제22151호 부칙 제14조 제2항 — 신고 시점을 모르면 원래 중과)
    if (hold >= 2 && yr === 2028) heavy = p.hh >= 3 ? 0.15 : 0.10;
  }
  /* 장기 공제 */
  let rate = 0, cap = INF;
  if (!heavy && hold >= 3) {
    if (yr <= 2027) {
      if (okOne && resY >= 2) rate = 0.04 * Math.min(hold, 10) + (resY >= 3 ? 0.04 * Math.min(resY, 10) : 0.08);
      else rate = 0.02 * Math.min(hold, 15);
    } else if (yr === 2028) {
      cap = 20 * EOK;
      if (okOne && resY >= 2) rate = Math.min(0.8, 0.02 * Math.min(hold, 10) + 0.06 * Math.min(resY, 10));
      else rate = Math.max(Math.min(0.01 * Math.min(hold, 15), 0.15), resY >= 2 ? Math.min(0.02 * Math.min(resY, 15), 0.30) : 0);
    } else {
      cap = 10 * EOK;
      if (okOne && resY >= 2) rate = Math.min(0.8, 0.08 * Math.min(resY, 10));
      else rate = resY >= 2 ? Math.min(0.02 * Math.min(resY, 15), 0.30) : 0;
    }
  }
  rate = Math.round(rate * 100) / 100;
  const ltd = Math.min(Math.floor(taxable * rate), cap);
  const basic = yr >= 2027 && okOne && resY >= 10 && p.saleP <= 30 * EOK ? 25e6 : 2.5e6;
  const base = Math.max(0, taxable - ltd - basic);
  let tax = slices(base, INC_CAPS, INC_RATES, heavy);
  if (hold < 1) tax = Math.max(base * 0.7, heavy ? tax : 0);
  else if (hold < 2) tax = Math.max(base * 0.6, heavy ? tax : 0);
  tax = Math.floor(tax + 1e-6);
  const local = Math.floor(tax * 0.1 + 1e-6);
  return { total: tax + local, tax, local, base, taxable, ltdRate: rate, exempt, heavy, hold, resY };
}

/* ---------- 취득세(주택 유상) ----------
   지방세법 제11조 제1항 제8호: 6억 이하 1%, 9억 초과 3%, 그 사이 (취득가액 × 2/3억 − 3) × 1/100(소수점 다섯째 자리 반올림)
   제13조의2: 조정지역 2주택 8%(일시적 2주택 제외)·3주택 12%, 비조정 3주택 8%·4주택 12%
   제151조 지방교육세: 표준세율 적용분은 세율×1/2×20%, 중과는 (4%−2%)×20%=0.4%
   농어촌특별세법 제5조: 85㎡ 초과 — 표준 0.2%, 8% 중과 0.6%, 12% 중과 1.0%
   지방세특례제한법 제36조의3 생애최초: 12억 이하, 200만 원 한도 감면
   a: { price(원), hh(취득 후 주택 수), adj, temp, over85, first } → { total, rate } */
function acq(a) {
  const P = a.price;
  const std = P <= 6 * EOK ? 0.01 : P > 9 * EOK ? 0.03 : Math.round((P * 2 / (3 * EOK) - 3) * 100) / 1e4;
  let r = std, hv = false;
  if (!(a.first && P <= 12 * EOK)) {
    if (a.hh === 2 && a.adj && !a.temp) { r = 0.08; hv = true; }
    else if (a.hh === 3) { r = a.adj ? 0.12 : 0.08; hv = true; }
    else if (a.hh >= 4) { r = 0.12; hv = true; }
  }
  const t = Math.floor(P * r + 1e-6);
  const edu = Math.floor(P * (hv ? 0.004 : r / 10) + 1e-6);
  let farm = a.over85 ? Math.floor(P * (hv ? (r === 0.12 ? 0.01 : 0.006) : 0.002) + 1e-6) : 0;
  let relief = 0;
  if (a.first && P <= 12 * EOK) { relief = Math.min(t, 2e6); if (a.over85) farm += Math.floor(relief * 0.2); }
  return { total: t - relief + edu + farm, rate: r, heavy: hv };
}

/* ---------- 재산세(주택) — 지방세법 제110·111조, 시행령 제109조(1주택 3억 이하 43%·6억 이하 44%·초과 45%, 그 밖 60%) ---------- */
const PT_CAPS = [6e7, 15e7, 30e7, INF], PT_RATES = [0.001, 0.0015, 0.0025, 0.004];
const ten = v => Math.floor(v / 10 + 1e-6) * 10;
function ptRatioRef(pub, one) { return !one ? 0.6 : pub <= 3 * EOK ? 0.43 : pub <= 6 * EOK ? 0.44 : 0.45; }

/* ---------- 종합부동산세(주택, 1세대1주택) ----------
   종합부동산세법 제8조(공제 12억, 공정시장가액비율 60%), 제9조 제1항 세율(3억 0.5%·6억 0.7%·12억 1.0%·25억 1.3%·50억 1.5%·94억 2.0%·초과 2.7%),
   제9조 제3항·시행령 제4조의3 재산세 중복분 공제(재산세 × 종부세 과표분 재산세 ÷ 재산세 표준세율 세액), 제9조 제6·8·9항 고령·장기보유 세액공제(합 80%),
   농어촌특별세 20%.
   2027년분(38 문서 6장 — 국회 통과·공포 전): 실거주 14억·비거주 12억, 비율 70%(법정 하한), 6~12억 구간 1.3%, 최고 3.5%, 세액공제 한도 800만 → '적어도'(하한).
   p: { pub(원), year, resident(bool), age, years } → { total, lowerBound } */
function cpt1(p) {
  const year = p.year || 2026, nx = year >= 2027;
  const ded = nx && p.resident === true ? 14 * EOK : 12 * EOK, fmr = nx ? 0.7 : 0.6;
  /* 종합부동산세법 제7조(법률 제22153호): 2027년분부터 1주택은 공시 14억 원 초과일 때만 납세의무 */
  const base = nx && p.pub <= 14 * EOK ? 0 : Math.max(0, Math.floor((p.pub - ded) * fmr));
  if (!base) return { total: 0, base: 0, lowerBound: false };
  const caps = [3e8, 6e8, 12e8, 25e8, 50e8, 94e8, INF];
  const rates = !nx ? [0.005, 0.007, 0.010, 0.013, 0.015, 0.020, 0.027] : (year >= 2028 ? [0.005, 0.007, 0.013, 0.020, 0.030, 0.040, 0.05] : [0.005, 0.007, 0.013, 0.015, 0.020, 0.027, 0.035])   // 제9조 제1항 원문 표;
  const calc = Math.floor(slices(base, caps, rates) + 1e-6);
  const pr = ptRatioRef(p.pub, true), pBase = Math.floor(p.pub * pr);
  const pStd = ten(slices(pBase, PT_CAPS, PT_RATES));
  const pTax = p.pub <= 9 * EOK ? ten(slices(pBase, PT_CAPS, PT_RATES.map(r => r - 0.0005))) : pStd;
  const pDed = Math.min(calc, pTax, Math.floor(pTax * (base * pr * 0.004) / pStd));
  const after = calc - pDed;
  const a = p.age || 0, y = p.years || 0;
  const ry = p.resident === true ? y : 0, rc = ry >= 15 ? 0.5 : ry >= 10 ? 0.4 : ry >= 5 ? 0.2 : 0, hc27 = y >= 15 ? 0.25 : y >= 10 ? 0.2 : y >= 5 ? 0.1 : 0;
  /* 제9조 제5항~제11항: 2027년분 보유(10·20·25%)·거주(20·40·50%) 중 큰 것, 2028년분~ 거주만 — 거주 연수는 실거주면 보유 연수로 봄 */
  const stay = !nx ? (y >= 15 ? 0.5 : y >= 10 ? 0.4 : y >= 5 ? 0.2 : 0) : year === 2027 ? Math.max(hc27, rc) : rc;
  const cr = Math.min(0.8, (a >= 70 ? 0.4 : a >= 65 ? 0.3 : a >= 60 ? 0.2 : 0) + stay);
  let credit = Math.floor(after * cr);
  if (nx) credit = Math.min(credit, year >= 2028 ? 600e4 : 800e4);
  const tax = after - credit;
  return { total: tax + Math.floor(tax * 0.2), tax, base, calc, pDed, lowerBound: nx };
}

/* ---------- 증여세 — 상속세 및 증여세법 제53조(배우자 6억·성년 자녀 5천만·미성년 2천만), 제26조 세율, 제69조 신고세액공제 3% ---------- */
function gift(p) {
  const DED = { spouse: 6 * EOK, child: 5e7, minor: 2e7, parent: 5e7, relative: 1e7 };
  let base = Math.max(0, p.value - (DED[p.rel] || 0) - (p.marriage ? 1e8 : 0));
  if (base < 5e5) base = 0;
  const calc = Math.floor(slices(base, [1e8, 5e8, 10e8, 30e8, INF], [0.1, 0.2, 0.3, 0.4, 0.5]) + 1e-6);
  return { total: calc - Math.floor(calc * 0.03), base };
}

/* ---------- 대출(주택담보, 만 원) ----------
   금융위원회 2025.6.27·10.15 대책: 규제지역 LTV 무주택·처분조건 1주택 40%, 생애최초 70% / 비규제 수도권 70% / 지방 무주택 70%·생애최초 80%
   수도권·규제지역 집값별 최대: 15억 이하 6억, 25억 이하 4억, 초과 2억 / DSR 40%(은행), 모든 대출 1억 이하면 DSR 보지 않음
   스트레스 금리(변동형): 수도권·규제지역 3.0%p(3단계 100%), 지방 1.5%p × 50%(2026.12.31까지) / DTI: 규제지역 40%, 비규제 수도권 60%
   o: { price, income, own('none'|'first'|'one'), g('reg'|'capfree'|'local'), rate(%) , term(년) } → { max } */
function pmt(L, ratePct, n) { const i = ratePct / 1200; return i === 0 ? L / n : L * i / (1 - Math.pow(1 + i, -n)); }
function principalFor(payment, ratePct, n) { let lo = 0, hi = 1e7; for (let k = 0; k < 80; k++) { const mid = (lo + hi) / 2; if (pmt(mid, ratePct, n) > payment) hi = mid; else lo = mid; } return lo; }
function loan(o) {
  const g = o.g, own = o.own || 'none', rate = o.rate || 4, n = (o.term || 30) * 12;
  const LTV = { reg: { none: 0.4, one: 0.4, first: 0.7 }, capfree: { none: 0.7, one: 0.7, first: 0.7 }, local: { none: 0.7, one: 0.7, first: 0.8 } };
  const a = o.price * LTV[g][own];
  const b = g === 'local' ? INF : o.price <= 150000 ? 60000 : o.price <= 250000 ? 40000 : 20000;
  const ab = Math.min(a, b);
  if (!o.income) return { max: Math.floor(ab), by: b < a ? 'CAP' : 'LTV' };
  const stress = g === 'local' ? 0.75 : 3.0;
  const dsr = ab <= 10000 ? INF : principalFor(o.income * 0.4 / 12, rate + stress, n);
  const dtiR = g === 'reg' ? 0.4 : g === 'capfree' ? 0.6 : null;
  const dti = dtiR == null ? INF : principalFor(o.income * dtiR / 12, rate, n);
  const L = Math.min(ab, dsr, dti);
  return { max: Math.floor(L), by: L === ab ? (b < a ? 'CAP' : 'LTV') : L === dsr ? 'DSR' : 'DTI', ltvAmt: Math.floor(a), dsr: Math.floor(dsr) };
}

/* ---------- 중개보수(매매, 만 원) — 공인중개사법 시행규칙 제20조, 서울시 조례 상한: 5천 미만 0.6%(25만), 2억 미만 0.5%(80만), 9억 미만 0.4%, 12억 미만 0.5%, 15억 미만 0.6%, 그 이상 0.7% + 부가세 10% ---------- */
function brokerSale(P) {
  const T = [[5000, 0.006, 25], [20000, 0.005, 80], [90000, 0.004, null], [120000, 0.005, null], [150000, 0.006, null], [INF, 0.007, null]];
  for (const [u, r, c] of T) if (P < u) { const b = c == null ? P * r : Math.min(P * r, c); return b * 1.1; }
  return 0;
}

/* ---------- 청약 가점(민영 일반공급) — 주택공급에 관한 규칙 별표1 ----------
   무주택 기간 32점(1년 미만 2점, 1년마다 2점, 15년 이상 32점 — 만 30세 또는 혼인신고일 중 늦은 날부터, 만 30세 전 혼인이면 혼인일),
   부양가족 35점(0명 5점, 1명마다 5점, 6명 이상 35점), 청약통장 가입 17점(6개월 미만 1점, 6개월~1년 2점, 그 뒤 1년마다 1점, 15년 이상 17점)
   p: { birth, married(혼인신고일 또는 ''), homeless(bool), deps, accd(가입일), today } → { total, h, d, a } */
function cyScore(p) {
  const today = p.today;
  let h = 0;
  if (p.homeless) {
    const [by, bm, bd] = ymd(p.birth), at30 = `${by + 30}-${String(bm).padStart(2, '0')}-${String(bd).padStart(2, '0')}`;
    let start = at30;
    if (p.married && p.married < at30) start = p.married;
    if (start <= today) { const y = fullY(start, today); h = y >= 15 ? 32 : 2 + 2 * y; }
    else h = 0;
  }
  const d = Math.min(35, 5 + 5 * Math.max(0, p.deps || 0));
  const m = fullM(p.accd, today), ay = fullY(p.accd, today);
  const a = m < 6 ? 1 : m < 12 ? 2 : Math.min(17, ay + 2);
  return { total: h + d + a, h, d, a };
}

module.exports = { slices, fullY, fullM, seoulAdj, cgt, acq, cpt1, gift, loan, brokerSale, cyScore, ptRatioRef };
