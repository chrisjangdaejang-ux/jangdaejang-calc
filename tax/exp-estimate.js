/* 양도세 필요경비 추정 — 공용 하나(대표 2026-12-24 10:50 결정: "필요경비를 물어보고, 모르면 추정값으로 계산하되 추정이라고 밝힌다").
   세금 계산 화면(tax/tax-ui.js)·갈아타기 화면(switch/switch-core.js expEstimate)·AI 도구(transfer_tax·sell_settle)가 모두 이 함수를 써요.
   추정 = 산 가격·산 날 기준 1주택 취득세(그때 세율 — tax-engine acqTaxHouseAt) + 그때 중개보수 상한(loan-core brokerSaleAt, 부가세 포함 최대).
   85㎡ 초과 농특세·법무사·자본적 지출(샷시·확장 등)은 빠진 값 — 실제 영수증 금액을 넣으면 그 값을 써요.
   estimate(acq 만 원, acqDate) → { rate, tax(만 원), broker(만 원), total(만 원), basis, approx, brokerEra, brokerUpTo } · note(e) → 화면·도구 안내 한 줄
   window.JDJ_EXPEST · node require */
(function (root) {
  'use strict';
  const TAX = () => root.JDJ_TAX || (typeof require === 'function' ? require('./tax-engine.js') : null);
  const LOAN = () => root.JDJ_LOAN || (typeof require === 'function' ? require('../assets/loan-core.js') : null);
  const W = 10000;
  function estimate(acq, acqDate) {
    if (!acq) return { rate: 0, tax: 0, broker: 0, total: 0 };
    const T = TAX(), L = LOAN();
    const t = T.acqTaxHouseAt ? T.acqTaxHouseAt(acq * W, acqDate) : T.acqTax({ price: acq * W, houses: 1 });
    const b = L.brokerSaleAt ? L.brokerSaleAt(acq, acqDate) : L.brokerSale(acq);
    const tax = t.total / W, broker = b.broker;
    return { rate: t.rate, tax, broker, total: tax + broker, basis: t.basis || '', approx: !!t.approx, brokerEra: b.era || '', brokerUpTo: !!b.upTo };
  }
  const man = v => { v = Math.round(+v || 0); const e = Math.floor(v / 1e4), r = v % 1e4; return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`; };
  /** 결과에 붙이는 한 줄(화면·AI 같은 문장) */
  function note(e) { return `필요경비는 추정값 ${man(Math.round(e.total))}(취득세 ${man(Math.round(e.tax))}·중개보수 ${man(Math.round(e.broker))})으로 계산했어요 — 실제 영수증 금액을 넣으면 더 정확해요`; }
  const API = { estimate, note };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_EXPEST = API;
})(typeof window !== 'undefined' ? window : globalThis);
