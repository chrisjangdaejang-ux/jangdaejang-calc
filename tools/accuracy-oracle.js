/* 집예보 계산 정확성 전수 검증 — 독립 정답 계산기(oracle)
   ───────────────────────────────────────────────────────────────────────────
   이 파일은 tax/tax-engine.js · assets/loan-core.js · chungyak/cy-engine.js 코드를 한 줄도 쓰지 않고,
   법령 조문 문언을 그대로 옮겨 따로 계산한다(세율표는 '누적세액 + 초과분 × 세율' 방식, 엔진은 '과표 × 세율 − 누진공제' 방식).
   tools/accuracy-audit-test.js 가 수천 가지 경우를 만들어 엔진 결과와 원 단위로 맞춰 본다.

   근거 조문(국가법령정보센터 https://www.law.go.kr, 확인 기준일 2026-12-10 — 엔진 기준일 2026-11-21 이후 개정 없음을 같은 날 확인한 항목만):
   [취득세]   지방세법 제11조 제1항 제7호 나목(주택 외 유상 4%)·제7호 가목(농지 유상 3%)·제8호(주택 1~3%, 6억~9억 구간 산식, 소수점 다섯째 자리 반올림)
             제13조의2(주택 다주택·법인 중과 8%·12%), 제151조 제1항 제1호(지방교육세), 농어촌특별세법 제5조 제1항 제6호(취득세 2% 기준 10%)·제1호(감면세액 20%)
             지방세특례제한법 제36조의3(생애최초 12억 이하, 200만·300만 한도), 지방세법 제15조 제1항(상속 1가구1주택 특례)
   [양도세]   소득세법 제55조 제1항(기본세율), 제89조 제1항 제3호·시행령 제154조·제156조·제160조(1세대1주택·12억 초과분 안분),
             제95조 제2항 표1·표2(장기보유특별공제), 제103조(기본공제 250만), 제104조 제1항 제1호~제3호·제8호(비사업용 토지 +10%p)·제7항(다주택 중과)
             지방세법 제103조의3(지방소득세 10%)
   [재산세]   지방세법 제110조·시행령 제109조(공정시장가액비율 주택 60%, 1세대1주택 43·44·45%, 토지·건축물 70%), 제111조(세율), 제111조의2(1주택 특례),
             제112조(도시지역분 0.14%), 제151조 제1항 제6호(지방교육세 20%)
   [종부세]   종합부동산세법 제8조(주택 공제 12억·9억·법인 0), 제9조(세율·세액공제), 제13조·제14조(토지 종합합산 5억·별도합산 80억 공제, 세율),
             시행령 제2조의4(공정시장가액비율 주택 60%, 토지 100%)
   [증여·상속] 상속세 및 증여세법 제26조(세율), 제53조(증여재산공제), 제55조(과세최저한 50만), 제57조(세대생략 30·40%), 제69조(신고세액공제 3%),
             제18조~제22조(기초·일괄·배우자·금융재산 공제)
   [중개보수] 공인중개사법 시행규칙 제20조 제1항·제4항(오피스텔 0.5%·0.4%, 주택 외 0.9% 이내), 서울특별시 주택 중개보수 등에 관한 조례 별표(2021.10.19)
   [전월세]   주택임대차보호법 시행령 제9조(연 10%와 기준금리 + 2%p 중 낮은 비율), 상가건물 임대차보호법 시행령 제5조(연 12%와 기준금리 × 4.5배 중 낮은 비율)
   [청약]     주택공급에 관한 규칙 별표 1(가점제: 무주택 32·부양가족 35·통장 17)
   [대출]     원리금 균등상환 공식(연금 현가) — 은행업감독규정 DSR 산식 */
'use strict';
const EOK = 1e8;
const floorWon = v => Math.floor(v + 1e-6);
/** 누적 방식 누진세: steps = [[구간 상한, 세율], …] — 낮은 구간부터 구간별 세액을 더한다 */
function cum(base, steps, add) {
  if (!(base > 0)) return 0;
  let tax = 0, lo = 0;
  for (const [hi, r] of steps) { const part = Math.min(base, hi) - lo; if (part <= 0) break; tax += part * (r + (add || 0)); lo = hi; }
  return tax;
}

/* ---------- 취득세 ---------- */
/** 주택 유상거래 표준세율 — 6억 초과 9억 이하: (가액 × 2/3억 − 3) × 1/100, 소수점 이하 다섯째 자리에서 반올림 */
function houseStdRate(P) {
  if (P <= 6 * EOK) return 0.01;
  if (P > 9 * EOK) return 0.03;
  const r = (P * 2 / (3 * EOK) - 3) / 100;
  return Math.round(r * 1e4) / 1e4;
}
/** o: { kind: house|offi|comm|building|land|farmland, price, houses(취득 뒤 세대 주택 수), adj, temp, over85, first, firstSmall, corp } */
function acq(o) {
  const P = o.price, kind = o.kind || 'house';
  let rate, edu, farm;
  if (kind !== 'house') {
    rate = kind === 'farmland' ? 0.03 : 0.04;
    return { rate, acq: floorWon(P * rate), edu: floorWon(P * (rate - 0.02) * 0.2), farm: floorWon(P * 0.02 * 0.1), relief: 0,
      get total() { return this.acq + this.edu + this.farm; } };
  }
  const n = Math.min(4, Math.max(1, o.houses || 1));
  const first = !!o.first && !o.corp && P <= 12 * EOK;
  let heavy = false;
  if (o.corp) { rate = 0.12; heavy = true; }
  else if (first || n === 1) rate = houseStdRate(P);
  else if (n === 2) { if (o.adj && !o.temp) { rate = 0.08; heavy = true; } else rate = houseStdRate(P); }
  else if (n === 3) { rate = o.adj ? 0.12 : 0.08; heavy = true; }
  else { rate = 0.12; heavy = true; }
  const A = floorWon(P * rate);
  // 지방교육세: 중과는 (4% − 2%) × 20%, 유상 주택 특례세율은 그 세율 × 50% × 20%
  edu = floorWon(P * (heavy ? 0.02 * 0.2 : rate * 0.5 * 0.2));
  // 농어촌특별세(전용 85㎡ 초과만): 중과는 (중과세율 − 2%) × 10%(지방세법 제13조의2에 따른 표준세율 − 2%를 기준), 아니면 2% × 10%
  farm = o.over85 ? floorWon(P * (heavy ? (rate - 0.02) * 0.1 : 0.02 * 0.1)) : 0;
  let relief = 0;
  if (first) { relief = Math.min(A, o.firstSmall ? 3e6 : 2e6); if (o.over85) farm += floorWon(relief * 0.2); }
  return { rate, acq: A, edu, farm, relief, heavy, total: A - relief + edu + farm };
}

/* ---------- 양도소득세 ---------- */
const CGT_STEPS = [[14e6, 0.06], [50e6, 0.15], [88e6, 0.24], [150e6, 0.35], [300e6, 0.38], [500e6, 0.40], [1000e6, 0.42], [Infinity, 0.45]];
/** 만 연수: 취득일의 n년 뒤 같은 날이 양도일 이전·같으면 n년 */
function yearsBetween(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number);
  let y = y2 - y1; if (m2 < m1 || (m2 === m1 && d2 < d1)) y--; return Math.max(0, y);
}
/** 주택 양도 — 2026년 양도분(현행 법, 중과 유예 종료 뒤) 기준.
 *  o: { acqDate, saleDate, acqPrice, salePrice, residMonths, houses, acqAdj, saleAdj } */
function cgtHouse(o) {
  const gain = o.salePrice - o.acqPrice;
  const hold = yearsBetween(o.acqDate, o.saleDate), residY = Math.floor((o.residMonths || 0) / 12);
  const needRes = o.acqAdj && o.acqDate >= '2017-08-03';
  const exempt = o.houses === 1 && hold >= 2 && (!needRes || (o.residMonths || 0) >= 24);
  if (gain <= 0) return { tax: 0, local: 0, total: 0, exempt };
  let taxable = gain;
  if (exempt) { if (o.salePrice <= 12 * EOK) return { tax: 0, local: 0, total: 0, exempt, full: true }; taxable = floorWon(gain * (o.salePrice - 12 * EOK) / o.salePrice); }
  const inGrace = o.saleDate >= '2022-05-10' && o.saleDate <= '2026-05-09';
  /* 개정 소득세법(법률 제22151호, 2026.12.22 공포) 부칙 제14조 제2항: 2026.5.10~12.31 양도분은 2027.1.1 이후 실제로 예정·확정신고할 때만
     기본세율 + 5%p(3주택 이상 10%p) — 신고 시점을 모르면 원래 중과 — 2년 이상 보유(시행령 전 가정). 2027년 양도분(제104조 제8항)도 같은 가산율 */
  const eased = o.law !== 'current' && ((o.saleDate >= '2027-01-01' && o.saleDate <= '2027-12-31') || (o.fileAfter2027 === true && o.saleDate >= '2026-05-10' && o.saleDate <= '2026-12-31')) && hold >= 2;   // 2026년 양도분은 2027년 이후 실제 신고(fileAfter2027)일 때만
  const heavy = !exempt && o.houses >= 2 && o.saleAdj && !inGrace ? (o.houses >= 3 ? (eased ? 0.10 : 0.30) : (eased ? 0.05 : 0.20)) : 0;
  let ltdRate = 0;
  if (!heavy && hold >= 3) {
    if (exempt && residY >= 2) ltdRate = Math.min(hold, 10) * 0.04 + (residY >= 3 ? Math.min(residY, 10) * 0.04 : 0.08);
    else ltdRate = Math.min(hold, 15) * 0.02;
  }
  ltdRate = Math.round(ltdRate * 100) / 100;
  const income = taxable - floorWon(taxable * ltdRate);
  /* 같은 법 제103조 제1항 단서·부칙 제13조: 2027.1.1 이후 양도, 보유 중 10년 이상 거주·양도가액 30억 원 이하 1세대1주택이면 기본공제 2,500만 원 */
  const basicDed = o.law !== 'current' && exempt && o.saleDate >= '2027-01-01' && residY >= 10 && o.salePrice <= 30 * EOK ? 25e6 : 2.5e6;
  const base = Math.max(0, income - basicDed);
  let tax;
  const general = cum(base, CGT_STEPS, heavy);
  if (hold < 1) tax = Math.max(base * 0.7, heavy ? general : 0);
  else if (hold < 2) tax = Math.max(base * 0.6, heavy ? general : 0);
  else tax = general;
  tax = floorWon(tax);
  const local = floorWon(tax * 0.1);
  return { tax, local, total: tax + local, exempt, heavy, ltdRate, base };
}
/** 토지·건물(상가·오피스텔(업무용)·건물) 양도 — 소득세법 제104조 제1항 제1호(기본)·제2호(1~2년 40%)·제3호(1년 미만 50%)·제8호(비사업용 토지 +10%p),
 *  제95조 제2항 표1(보유 3년 이상 연 2%, 15년 30%). o: { acqDate, saleDate, acqPrice, salePrice, expenses, nonBiz } */
function cgtNonHouse(o) {
  const gain = o.salePrice - o.acqPrice - (o.expenses || 0);
  if (gain <= 0) return { tax: 0, local: 0, total: 0 };
  const hold = yearsBetween(o.acqDate, o.saleDate);
  const ltdRate = hold >= 3 ? Math.round(Math.min(hold, 15) * 0.02 * 100) / 100 : 0;
  const income = gain - floorWon(gain * ltdRate);
  const base = Math.max(0, income - 2.5e6);
  const add = o.nonBiz ? 0.10 : 0;
  const general = cum(base, CGT_STEPS, add);
  let tax;
  if (hold < 1) tax = Math.max(base * 0.5, o.nonBiz ? general : 0);
  else if (hold < 2) tax = Math.max(base * 0.4, o.nonBiz ? general : 0);
  else tax = general;
  tax = floorWon(tax);
  const local = floorWon(tax * 0.1);
  return { tax, local, total: tax + local, ltdRate, base };
}

/* ---------- 재산세 ---------- */
const ten = v => Math.floor(v / 10 + 1e-6) * 10;
const PT_HOUSE = [[60e6, 0.001], [150e6, 0.0015], [300e6, 0.0025], [Infinity, 0.004]];
const PT_HOUSE_ONE = [[60e6, 0.0005], [150e6, 0.001], [300e6, 0.002], [Infinity, 0.0035]];
/** 주택(공시가격 p, 1세대1주택 one) — 상한제·세부담상한 없이 */
function propHouse(price, one) {
  const ratio = !one ? 0.6 : price <= 3 * EOK ? 0.43 : price <= 6 * EOK ? 0.44 : 0.45;
  const base = floorWon(price * ratio);
  const tax = ten(cum(base, one && price <= 9 * EOK ? PT_HOUSE_ONE : PT_HOUSE));
  const urban = ten(base * 0.0014), edu = ten(tax * 0.2);
  return { base, tax, urban, edu, total: tax + urban + edu };
}
/** 건축물(상가 등, 일반 0.25%)과 부속토지(별도합산 0.2·0.3·0.4%) 또는 나대지(종합합산 0.2·0.3·0.5%) — 공정시장가액비율 70% */
const PT_LAND_SEP = [[2e8, 0.002], [10e8, 0.003], [Infinity, 0.004]];
const PT_LAND_GEN = [[5e7, 0.002], [1e8, 0.003], [Infinity, 0.005]];
function propNonHouse(o) {
  const bBase = floorWon((o.bldg || 0) * 0.7), lBase = floorWon((o.land || 0) * 0.7);
  const bTax = ten(bBase * 0.0025), lTax = ten(cum(lBase, o.landKind === 'gen' ? PT_LAND_GEN : PT_LAND_SEP));
  const urban = ten((bBase + lBase) * 0.0014), edu = ten((bTax + lTax) * 0.2);
  return { bTax, lTax, urban, edu, total: bTax + lTax + urban + edu };
}

/* ---------- 종합부동산세(주택, 2026년분) ---------- */
const CPT_2 = [[3e8, 0.005], [6e8, 0.007], [12e8, 0.010], [25e8, 0.013], [50e8, 0.015], [94e8, 0.020], [Infinity, 0.027]];
const CPT_3 = [[3e8, 0.005], [6e8, 0.007], [12e8, 0.010], [25e8, 0.020], [50e8, 0.030], [94e8, 0.040], [Infinity, 0.050]];
/** 산출세액(재산세 공제 전)만: { prices, one, corp } */
function cptCalc(o) {
  const sum = o.prices.reduce((s, x) => s + x, 0), n = o.prices.length;
  const one = !o.corp && o.one && n === 1;
  const ded = o.corp ? 0 : one ? 12 * EOK : 9 * EOK;
  const base = Math.max(0, floorWon((sum - ded) * 0.6));
  if (o.corp) return { base, calc: floorWon(base * (n >= 3 ? 0.05 : 0.027)) };
  return { base, calc: floorWon(cum(base, n >= 3 ? CPT_3 : CPT_2)) };
}
/** 토지분 종부세 산출세액(재산세 공제 전): 종합합산(공시 합계 − 5억) × 100% · 1/2/3%, 별도합산(− 80억) × 100% · 0.5/0.6/0.7% */
function cptLand(o) {
  if (o.landKind === 'gen') { const b = Math.max(0, o.land - 5 * EOK); return { base: b, calc: floorWon(cum(b, [[15e8, 0.01], [45e8, 0.02], [Infinity, 0.03]])) }; }
  const b = Math.max(0, o.land - 80 * EOK); return { base: b, calc: floorWon(cum(b, [[200e8, 0.005], [400e8, 0.006], [Infinity, 0.007]])) };
}

/* ---------- 증여세 ---------- */
const GIFT_STEPS = [[1e8, 0.10], [5e8, 0.20], [10e8, 0.30], [30e8, 0.40], [Infinity, 0.50]];
function gift(o) {
  const dedT = { spouse: 6e8, child: 5e7, minor: 2e7, parent: 5e7, relative: 1e7, other: 0 }[o.rel];
  const marry = o.marriage && (o.rel === 'child' || o.rel === 'minor') ? 1e8 : 0;
  const net = o.value - Math.min(o.debt || 0, o.value);
  let base = Math.max(0, net - Math.min(net, dedT + marry));
  if (base < 5e5) base = 0;
  const calc = floorWon(cum(base, GIFT_STEPS));
  const skip = o.skip && (o.rel === 'child' || o.rel === 'minor') ? (o.rel === 'minor' && o.value > 20 * EOK ? 0.4 : 0.3) : 0;
  const after = calc + floorWon(calc * skip);
  return { base, calc, tax: after - floorWon(after * 0.03) };
}
/** 상속세(단순형): 일괄공제 5억(자녀 있음), 배우자 있으면 최소 5억, 금융재산 공제, 신고세액공제 3% */
function inherit(o) {
  const estate = Math.max(0, o.house + (o.fin || 0) - (o.debt || 0));
  const finDed = !o.fin ? 0 : o.fin <= 2e7 ? o.fin : Math.min(2e8, Math.max(2e7, floorWon(o.fin * 0.2)));
  const ded = Math.min(estate, 5 * EOK + (o.spouse ? 5 * EOK : 0) + finDed);
  let base = estate - ded; if (base < 5e5) base = 0;
  const calc = floorWon(cum(base, GIFT_STEPS));
  return { base, calc, tax: calc - floorWon(calc * 0.03) };
}

/* ---------- 중개보수(만원, 부가세 전 상한) ---------- */
/** kind: house|offi(주거용 85㎡ 이하 요건)|other(상가·토지·건물·업무용 오피스텔), deal: sale|lease, amt: 거래금액(만원) */
function broker(kind, deal, amt) {
  if (kind === 'offi') return { rate: deal === 'sale' ? 0.005 : 0.004, cap: null, fee: amt * (deal === 'sale' ? 0.005 : 0.004) };
  if (kind === 'other') return { rate: 0.009, cap: null, fee: amt * 0.009 };
  const T = deal === 'sale'
    ? [[5000, 0.006, 25], [20000, 0.005, 80], [90000, 0.004, null], [120000, 0.005, null], [150000, 0.006, null], [Infinity, 0.007, null]]
    : [[5000, 0.005, 20], [10000, 0.004, 30], [60000, 0.003, null], [120000, 0.004, null], [150000, 0.005, null], [Infinity, 0.006, null]];
  for (const [lim, r, cap] of T) if (amt < lim) return { rate: r, cap, fee: cap == null ? amt * r : Math.min(amt * r, cap) };
}
/** 임대차 거래금액(만원): 보증금 + 월세 × 100, 그 합이 5천만 원 미만이면 보증금 + 월세 × 70 */
function leaseAmt(dep, rent) { const a = dep + rent * 100; return rent > 0 && a < 5000 ? dep + rent * 70 : a; }

/* ---------- 전월세 전환 상한 ---------- */
function convCap(kind, baseRatePct) { return kind === 'comm' ? Math.min(12, baseRatePct * 4.5) : Math.min(10, baseRatePct + 2); }

/* ---------- 청약 가점 ---------- */
const cyHomeless = years => years < 1 ? 2 : Math.min(32, 2 + 2 * Math.floor(years));
const cyDeps = n => Math.min(35, 5 + 5 * n);
const cyAccount = months => months < 6 ? 1 : months < 12 ? 2 : Math.min(17, 2 + Math.floor(months / 12));

/* ---------- 대출 ---------- */
/** 연 금리 r%, n년 원리금 균등 — 1원(만원)당 매달 갚는 돈의 역수(빌릴 수 있는 원금) */
function pvAnnuity(r, years) { let s = 0; const i = r / 1200; for (let k = 1; k <= years * 12; k++) s += 1 / Math.pow(1 + i, k); return s; }
/** 수도권·규제지역 집값별 주담대 최대(만원): 15억 이하 6억, 25억 이하 4억, 초과 2억 (2025.10.15 대출수요 관리 방안) */
const capByPrice = P => P <= 150000 ? 60000 : P <= 250000 ? 40000 : 20000;

module.exports = { cum, houseStdRate, acq, yearsBetween, cgtHouse, cgtNonHouse, propHouse, propNonHouse, cptCalc, cptLand, gift, inherit,
  broker, leaseAmt, convCap, cyHomeless, cyDeps, cyAccount, pvAnnuity, capByPrice, CGT_STEPS, GIFT_STEPS };
