/* 집예보 '전월세 갈아타는 타이밍'(switch/timing/) 계산 — 화면과 tools/tmove-test.js 가 함께 써요. 브라우저 window.JDJ_TMV, node require 둘 다.
   비교: 오늘부터 같은 24개월 동안 ① 재계약 ② 만기 이사 ③ 지금 이사 의 총 주거비(만원).
     · 월 지출: 월세 + 관리비 + 대출이자(대출 잔액 × 연 금리 ÷ 12). 사용자가 '월 부담'을 직접 넣으면 그 값을 먼저 써요.
     · 일회 비용: 새 집 중개보수 · 이사비 · (지금 이사만) 합의된 조기 종료 비용. 만기 이사는 살던 집 쪽 비용 0원.
       중개보수를 넣지 않으면 법정 상한 요율(공인중개사법 시행규칙 제20조·시·도 조례, assets/loan-core.js brokerLease — 부가세 10% 포함 최대)로 어림하고 '어림'이라고 적어요.
     · 조기 종료 비용이 미정이면: 부담 없을 때 / 예상 비용을 낼 때 두 결과를 같이 보여 줘요.
     · 월세가 겹치는 경우(지금 이사인데 살던 집 월 부담이 몇 달 더 나감): 겹치는 개월 × 살던 집 월 부담을 지금 이사에 더해요.
   보증금 원금은 주거비에 넣지 않고 '필요한 자금'으로 따로 계산해요. 기존 보증금 반환일이 새 집 잔금일보다 늦으면 그 사이 모자라는 돈을 알려 줘요.
   추정·예측 없음 — 사용자가 넣은 값의 산수와 공개 실거래 집계만 해요. */
(function (root) {
  'use strict';
  const H = 24;
  const LOAN = () => root.JDJ_LOAN || (typeof require === 'function' ? require('./loan-core.js') : null);
  const num = v => { if (v === '' || v == null) return null; const n = Number(String(v).replace(/,/g, '')); return isFinite(n) && n >= 0 ? n : null; };
  const r1 = v => Math.round(v * 10) / 10;
  const okD = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !isNaN(Date.parse(s + 'T00:00:00Z'));
  const days = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);

  /** 만기까지 남은 개월(0~24, 정수) — 만기일이 지났으면 0 */
  function monthsLeft(today, end) {
    if (!okD(today) || !okD(end)) return null;
    const d = days(today, end); if (d <= 0) return 0;
    return Math.min(H, Math.round(d / 30.4375));
  }

  /** 한 집의 월 부담: 직접 넣은 월 부담 > (월세 + 관리비 + 대출이자) → {v, parts, direct} */
  function monthly(x) {
    x = x || {};
    const tot = num(x.total);
    const rent = num(x.rent) || 0, fee = num(x.fee) || 0, loan = num(x.loan) || 0, rate = num(x.rate) || 0;
    const intr = r1(loan * rate / 100 / 12);
    if (tot != null) return { v: tot, direct: true, rent, fee, intr };
    return { v: r1(rent + fee + intr), direct: false, rent, fee, intr };
  }

  /** 새 집 중개보수: 넣은 값 > 법정 상한 어림 → {v, est, base} */
  function broker(nw) {
    const b = num(nw && nw.broker);
    if (b != null) return { v: b, est: false };
    const L = LOAN(); const dep = num(nw && nw.dep) || 0, rent = num(nw && nw.rent) || 0;
    if (!L || !(dep + rent > 0)) return { v: 0, est: true, none: true };
    const f = L.brokerLease(dep, rent);
    return { v: Math.round(f.fee), est: true, base: f.base, rate: f.rate, cap: f.cap };
  }

  /** 계산. inp = {today, end|m, cur:{kind,dep,rent,fee,loan,rate,total}, ren:{…}, nw:{…, broker, move}, early:{st:'agreed'|'none'|'unknown', amt}, overlap, ret, pay, cash}
      → {m, C, R, N, B, M, E, rows:{renew, expiry, now, nowHi?}, best, diff, why, funds, delay, warn[]} */
  function calc(inp) {
    inp = inp || {};
    const warn = [];
    let m = num(inp.m);
    if (m == null) m = monthsLeft(inp.today, inp.end);
    if (m == null) { warn.push('만기일(또는 만기까지 남은 개월)을 넣어 주세요'); m = 0; }
    m = Math.min(H, Math.max(0, Math.round(m)));
    const C = monthly(inp.cur), R = monthly(inp.ren && hasAny(inp.ren) ? inp.ren : inp.cur), N = monthly(inp.nw);
    if (!(inp.ren && hasAny(inp.ren))) warn.push('갱신 후 조건을 넣지 않아 지금 조건 그대로 재계약한다고 봤어요');
    const B = broker(inp.nw);
    const mv = num(inp.nw && inp.nw.move); const M = mv == null ? 0 : mv;
    if (mv == null) warn.push('이사비를 넣지 않아 0원으로 계산했어요');
    const ea = inp.early || {}, est = ea.st === 'agreed' || ea.st === 'none' || ea.st === 'unknown' ? ea.st : 'none';
    const eAmt = num(ea.amt);
    const E = est === 'agreed' ? (eAmt || 0) : 0;
    const EHi = est === 'unknown' ? eAmt : null;
    if (est === 'unknown' && EHi == null) warn.push('조기 종료 비용이 미정이에요 — 예상 금액을 넣으면 낼 때 결과도 같이 보여 드려요');
    if (est === 'agreed' && eAmt == null) warn.push('합의한 조기 종료 비용 금액을 넣어 주세요');
    const k = Math.min(H, Math.max(0, Math.round(num(inp.overlap) || 0)));

    const renew = r1(m * C.v + (H - m) * R.v);
    const expiry = r1(m * C.v + (H - m) * N.v + B.v + M);
    const nowBase = r1(H * N.v + B.v + M + k * C.v);
    const now = r1(nowBase + E), nowHi = EHi != null ? r1(nowBase + EHi) : null;
    const rows = {
      renew: { v: renew, after: R.v, one: 0, parts: [[`지금 집 ${m}개월`, r1(m * C.v)], [`갱신 후 ${H - m}개월`, r1((H - m) * R.v)]] },
      expiry: { v: expiry, after: N.v, one: r1(B.v + M), parts: [[`지금 집 ${m}개월`, r1(m * C.v)], [`새 집 ${H - m}개월`, r1((H - m) * N.v)], ['새 집 중개보수', B.v], ['이사비', M], ['살던 집 조기 종료', 0]] },
      now: { v: now, after: N.v, one: r1(B.v + M + E), parts: [[`새 집 ${H}개월`, r1(H * N.v)], ['새 집 중개보수', B.v], ['이사비', M], ['살던 집 조기 종료', E]].concat(k ? [[`살던 집 월 부담 겹침 ${k}개월`, r1(k * C.v)]] : []) }
    };
    if (nowHi != null) rows.nowHi = { v: nowHi, after: N.v, one: r1(B.v + M + EHi), parts: rows.now.parts.map(p => p[0] === '살던 집 조기 종료' ? [p[0] + '(예상)', EHi] : p) };
    const list = [['renew', renew], ['expiry', expiry], ['now', now]];
    const best = list.slice().sort((a, b) => a[1] - b[1])[0][0];
    /* 지금 이사 vs 만기 이사 차이 설명: 만기 이사 − 지금 이사 = 남은 m개월 × (지금 집 − 새 집) − 조기 종료 − 겹침 */
    const diff = r1(expiry - now), why = [];
    if (m && C.v >= N.v) why.push(`월 부담 ${fmt(r1(C.v - N.v))} × ${m}개월`);
    else if (m) why.push(`새 집 월 부담이 ${fmt(r1(N.v - C.v))} 더 많음 × ${m}개월`);
    if (E) why.push(`조기 종료 비용 ${fmt(E)}`);
    if (k) why.push(`겹치는 월 부담 ${fmt(r1(k * C.v))}`);
    const diffHi = nowHi != null ? r1(expiry - nowHi) : null;

    /* 보증금 원금(주거비와 따로) */
    const dep0 = num(inp.cur && inp.cur.dep) || 0, loan0 = num(inp.cur && inp.cur.loan) || 0;
    const depR = num(inp.ren && inp.ren.dep), loanR = num(inp.ren && inp.ren.loan);
    const dep2 = num(inp.nw && inp.nw.dep) || 0, loan2 = num(inp.nw && inp.nw.loan) || 0;
    const cash = num(inp.cash);
    const back = Math.max(0, dep0 - loan0), need2 = Math.max(0, dep2 - loan2);
    const funds = {
      renewAdd: depR == null ? 0 : r1(Math.max(0, (depR - dep0) - Math.max(0, (loanR == null ? loan0 : loanR) - loan0))),
      back, need2, net: r1(need2 - back),          // + 이면 더 필요, − 이면 남음
      cash
    };
    /* 반환일 vs 잔금일 */
    let delay = null;
    if (okD(inp.ret) && okD(inp.pay)) {
      const g = days(inp.pay, inp.ret);
      if (g > 0) {
        const have = cash == null ? null : cash;
        delay = { late: true, days: g, needAtPay: need2, short: have == null ? null : r1(Math.max(0, need2 - have)) };
        if (k === 0 && C.v > 0) warn.push('보증금을 늦게 돌려받는 동안 살던 집 월세·이자가 계속 나가면 "월 부담이 겹치는 개월"에 넣어 주세요');
      } else delay = { late: false, days: -g };
    } else if (dep2 > 0 && dep0 > 0) delay = { unknown: true };
    return { H, m, k, C, R, N, B, M, E, EHi, est, rows, best, diff, diffHi, why, funds, delay, warn };
  }
  function hasAny(x) { return ['dep', 'rent', 'fee', 'loan', 'rate', 'total'].some(k => num(x[k]) != null); }
  /** 만원 → '40만 원' · '1억 2,000만 원' */
  function fmt(v) {
    v = Math.round(+v || 0); const s = v < 0 ? '-' : ''; v = Math.abs(v);
    if (!v) return '0원';
    const e = Math.floor(v / 10000), r = v % 10000;
    if (e) return `${s}${e}억${r ? ' ' + r.toLocaleString('ko-KR') + '만' : ''} 원`;
    return `${s}${v.toLocaleString('ko-KR')}만 원`;
  }

  /* ---------- 동네 시세(전월세 실거래 계약 목록) ----------
     units 행: [0 동, 1 이름, 2 평형, 3 지번, 4 전용 중앙, …, 10 계약 목록] · 계약 = [연월일, 전용, 층, 보증금, 월세, 0 신규·1 갱신·2 미기재, …]
     q = {dong, aLo, aHi(전용㎡), dLo, dHi(보증금 만원), mode:'w'(월세 중간값)|'j'(전세 보증금 중간값), to:'YYYYMM'(자료 마지막 달)}
     → {med, n, nNew, prev, pn, chg, from, to} — 최근 3개월(자료 마지막 달 포함) vs 그 직전 3개월. 2건 미만이면 med 0 */
  function ym(n) { const y = Math.floor(n / 100), mo = n % 100; return y * 12 + mo - 1; }
  function med(a) { const v = a.slice().sort((x, y) => x - y), n = v.length; return n ? (n % 2 ? v[(n - 1) / 2] : Math.round((v[n / 2 - 1] + v[n / 2]) / 2)) : 0; }
  function market(units, q) {
    q = q || {};
    const to = ym(+String(q.to || '').slice(0, 6)); if (!isFinite(to)) return { med: 0, n: 0 };
    const mode = q.mode === 'j' ? 'j' : 'w';
    const aLo = num(q.aLo) || 0, aHi = num(q.aHi) || 1e9, dLo = num(q.dLo) || 0, dHi = num(q.dHi) == null ? 1e12 : num(q.dHi);
    const cur = [], prev = []; let nNew = 0;
    (units || []).forEach(u => {
      if (q.dong && u[0] !== q.dong) return;
      (Array.isArray(u[10]) ? u[10] : []).forEach(c => {
        const at = ym(Math.floor(c[0] / 100)), a = +c[1], dep = +c[3], w = +c[4];
        if (!(a >= aLo && a <= aHi)) return;
        if (mode === 'w') { if (!(w > 0) || dep < dLo || dep > dHi) return; } else if (w > 0) return;
        const v = mode === 'w' ? w : dep, off = to - at;
        if (off >= 0 && off < 3) { cur.push(v); if (c[5] === 0) nNew++; } else if (off >= 3 && off < 6) prev.push(v);
      });
    });
    const m = cur.length >= 2 ? med(cur) : 0, p = prev.length >= 2 ? med(prev) : 0;
    const lab = i => { const y = Math.floor(i / 12), mo = i % 12 + 1; return `${y}.${String(mo).padStart(2, '0')}`; };
    return { med: m, n: cur.length, nNew, prev: p, pn: prev.length, chg: m && p ? m - p : null, from: lab(to - 2), to: lab(to), mode };
  }

  const API = { H, calc, monthly, broker, monthsLeft, market, fmt, num };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_TMV = API;
})(typeof window !== 'undefined' ? window : this);
