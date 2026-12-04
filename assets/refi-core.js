/* 대출 갈아타기 손익 계산(대환) — 화면 없음. /loan/refi/ 가 써요.
   금액 단위: 원. 입력값은 이 기기 안에서만 계산하고 어디로도 보내지 않아요.
   · 중도상환수수료: 상환금액 × 수수료율 × (수수료 기간 중 남은 개월 / 수수료 기간). 수수료 기간 기본 36개월
     (금융소비자보호법 제20조 제1항 제4호 나목: 대출일부터 3년 안에 갚을 때만 받을 수 있음).
     2025년 1월 13일 새로 맺은 대출부터 은행은 실제 드는 비용 안에서만 받아요(금융위원회 2025.1.9 보도자료).
     정확한 수수료율·계산법은 대출 약정서·은행 앱에 적힌 값이 기준이에요.
   · 인지세: 인지세법 제3조 제1항 제2호(금융기관과의 금전소비대차 증서) — 제1호 구간 세액. 은행과 반씩 내는 것이 보통이라
     내 몫은 절반으로 계산해요(정확한 금액은 은행 확인).
   · 이자: 매달 남은 원금 × 연 금리 ÷ 12. 상환 방식은 원리금균등·원금균등·만기일시.
   window.JDJ_REFI */
(function (root) {
  'use strict';
  var CHECKED = '2026-12-04';
  var SRC = {
    fee: { nm: '금융소비자보호법 제20조 제1항 제4호 나목(대출일부터 3년 안 상환 시에만 중도상환수수료)', url: 'https://www.law.go.kr/법령/금융소비자보호법' },
    feeReform: { nm: '금융위원회 보도자료(2025.1.9) — 1월 13일부터 중도상환수수료 실비용 안에서만', url: 'https://www.fsc.go.kr/edu/news/83839' },
    stamp: { nm: '인지세법 제3조 제1항 제1호·제2호(금전소비대차 증서)', url: 'https://www.law.go.kr/법령/인지세법' }
  };
  var n = function (x) { x = +x; return isFinite(x) ? x : NaN; };

  /* 인지세 전체 금액(은행·고객 합계) */
  function stampTax(amount) {
    amount = n(amount);
    if (!(amount > 1e7)) return 0;
    if (amount <= 3e7) return 20000;
    if (amount <= 5e7) return 40000;
    if (amount <= 1e8) return 70000;
    if (amount <= 1e9) return 150000;
    return 350000;
  }

  /* 중도상환수수료: elapsed(지난 개월), window(수수료 기간, 기본 36) */
  function prepayFee(amount, ratePct, elapsed, window) {
    amount = n(amount); ratePct = n(ratePct); elapsed = Math.max(0, Math.floor(n(elapsed) || 0)); window = Math.round(n(window)) || 36;
    if (!(amount > 0) || !(ratePct > 0)) return { fee: 0, left: Math.max(0, window - elapsed), free: !(ratePct > 0) };
    var left = Math.max(0, window - elapsed);
    return { fee: Math.round(amount * ratePct / 100 * left / window), left: left, free: left === 0 };
  }

  /* 상환 일정: 매달 이자·원금. type: 'eq'(원리금균등) | 'pr'(원금균등) | 'bl'(만기일시) */
  function schedule(P, ratePct, months, type) {
    P = n(P); months = Math.round(n(months)); var r = n(ratePct) / 100 / 12, out = [], bal = P;
    if (!(P > 0) || !(months > 0) || !(r >= 0)) return out;
    var pay = r === 0 ? P / months : P * r / (1 - Math.pow(1 + r, -months));
    for (var m = 1; m <= months; m++) {
      var it = bal * r, pr;
      if (type === 'bl') pr = m === months ? bal : 0;
      else if (type === 'pr') pr = P / months;
      else pr = pay - it;
      if (m === months) pr = bal;
      bal -= pr;
      out.push({ m: m, interest: it, principal: pr, pay: it + pr, bal: Math.max(0, bal) });
    }
    return out;
  }
  var sumI = function (s, h) { var t = 0; for (var i = 0; i < Math.min(h, s.length); i++) t += s[i].interest; return t; };

  /* 갈아타기 손익.
     o = { balance, curRate, newRate, months(남은 기간), type, newMonths(새 대출 기간, 기본 = months), newType(기본 = type),
           feeRate(%), elapsed(개월), feeWindow(36), otherCost(감정평가·말소 등, 원), stampShare(0.5), horizon(얼마나 더 갖고 있을지, 개월) } */
  function calc(o) {
    o = o || {};
    var B = n(o.balance), cr = n(o.curRate), nr = n(o.newRate), M = Math.round(n(o.months));
    if (!(B > 0) || !(cr >= 0) || !(nr >= 0) || !(M > 0)) return null;
    var type = o.type === 'pr' || o.type === 'bl' ? o.type : 'eq';
    var NM = Math.round(n(o.newMonths)) > 0 ? Math.round(n(o.newMonths)) : M;
    var ntype = o.newType === 'pr' || o.newType === 'bl' || o.newType === 'eq' ? o.newType : type;
    var H = Math.round(n(o.horizon)) > 0 ? Math.min(Math.round(n(o.horizon)), Math.max(M, NM)) : Math.min(M, NM);
    var fee = prepayFee(B, o.feeRate, o.elapsed, o.feeWindow);
    var share = o.stampShare == null ? 0.5 : n(o.stampShare);
    var stamp = Math.round(stampTax(B) * share);
    var other = Math.max(0, n(o.otherCost) || 0);
    var cost = fee.fee + stamp + other;
    var S0 = schedule(B, cr, M, type), S1 = schedule(B, nr, NM, ntype);
    var i0 = sumI(S0, H), i1 = sumI(S1, H);
    var saved = i0 - i1, net = saved - cost;
    /* 손익분기: 누적 이자 차이가 비용 이상이 되는 첫 달 */
    var be = null, acc = 0, L = Math.max(S0.length, S1.length);
    for (var k = 0; k < L; k++) {
      acc += (S0[k] ? S0[k].interest : 0) - (S1[k] ? S1[k].interest : 0);
      if (acc >= cost) { be = k + 1; break; }
    }
    var p0 = S0.length ? S0[0].pay : 0, p1 = S1.length ? S1[0].pay : 0;
    var verdict = net > 0 ? 'gain' : 'loss';
    if (Math.abs(net) < Math.max(100000, B * 0.001)) verdict = 'even';
    return {
      fee: fee.fee, feeLeft: fee.left, feeFree: fee.free, stamp: stamp, stampTotal: stampTax(B), other: other, cost: cost,
      horizon: H, interestCur: Math.round(i0), interestNew: Math.round(i1), saved: Math.round(saved), net: Math.round(net),
      payCur: Math.round(p0), payNew: Math.round(p1), monthlyDiff: Math.round(p0 - p1),
      breakEven: be, verdict: verdict,
      waitFree: !fee.free && fee.left > 0 ? fee.left : 0
    };
  }

  /* 수수료가 끝날 때까지 기다리면? — 기다리는 동안 지금 금리 이자를 더 내는 것과 비교 */
  function waitCompare(o) {
    var now = calc(o); if (!now) return null;
    if (!now.waitFree) return { now: now, wait: null };
    var w = now.waitFree, S0 = schedule(n(o.balance), n(o.curRate), Math.round(n(o.months)), o.type);
    if (w >= S0.length) return { now: now, wait: null };
    /* 보유 기간 안에 수수료가 안 끝나면: 기다리는 쪽은 그 기간 안에 갈아타지 못함(손익 0) */
    if (o.horizon && w >= Math.round(n(o.horizon))) return { now: now, wait: { months: w, net: 0, beyond: true, lostSaving: Math.round(sumI(S0, now.horizon) - sumI(schedule(n(o.balance), n(o.newRate), Math.round(n(o.newMonths)) || Math.round(n(o.months)), o.newType || o.type), now.horizon)), feeSaved: now.fee } };
    var balAfter = S0[w - 1].bal;
    var rest = Object.assign({}, o, { balance: balAfter, months: Math.round(n(o.months)) - w, elapsed: (n(o.elapsed) || 0) + w,
      newMonths: o.newMonths ? Math.max(1, Math.round(n(o.newMonths)) - w) : undefined,
      horizon: o.horizon ? Math.max(1, Math.round(n(o.horizon)) - w) : undefined });
    var later = calc(rest);
    /* 지금 갈아탄 경우의 w개월 이자 차이 손실(기다리면 못 아끼는 이자) */
    var S1 = schedule(n(o.balance), n(o.newRate), Math.round(n(o.newMonths)) || Math.round(n(o.months)), o.newType || o.type);
    var lostSaving = sumI(S0, w) - sumI(S1, w);
    return { now: now, wait: later ? { months: w, net: Math.round((later.net || 0)), lostSaving: Math.round(lostSaving), feeSaved: now.fee } : null };
  }

  var api = { CHECKED: CHECKED, SRC: SRC, stampTax: stampTax, prepayFee: prepayFee, schedule: schedule, calc: calc, waitCompare: waitCompare };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.JDJ_REFI = api;
})(typeof window !== 'undefined' ? window : globalThis);
