/* 집예보 대표값 공용 계산(rep-core) — 대표 원칙 '입력 검색·지도·AI 가 같은 계산'(12/27 메인 기준안).
   지도 말풍선·카드·거래 목록·AI 도구(comm_price·area_trades·market_lookup·villa_gap)가 같은 지역·종류에서 같은 숫자를 내도록 정의를 이 파일 하나로 둬요.
   · 기간(SSOT): 시·군·구 공개 자료의 마지막 계약일(이번 달 신고분 포함)부터 최근 3개월. 값에 쓴 거래가 5건 미만이면 '최근 1년'으로 이름 붙여서.
     3년 값은 흐름 참고만. 날짜 계산은 trade-list·bldmap-core periodFrom 과 같아요(끝 날 포함, N개월 전 같은 날의 다음 날부터, 말일 보정).
   · 전세·월세 대표값은 신규 계약만. 갱신까지 넣은 값은 참고(ref)로 따로.
   · 상가: 구분상가·사무실은 전용 3.3㎡당. 통건물·공장은 대지 3.3㎡당이 기본이고, 연면적 3.3㎡당도 함께 내요. 어느 면적 기준인지 늘 basis 로 돌려줘요.
   · 지분 거래: 총액 가운데값에서는 늘 빼요. 면적당 값에는 거래 면적이 산 몫일 때만 넣어요(통건물·공장 대지, 토지). 구분상가 전용·통건물 연면적에서는 빼요(trade-list SHARE_UNIT 와 같은 규칙).
   · 3.3㎡ 상수 규칙(메인 12/27): 거래에서 3.3㎡당을 새로 계산하거나 ㎡↔평을 바꾸는 곳(이 파일·거래 목록·지도 상가 등) = 400/121(3.305785).
     엔진이 낸 평당가(엔진 scripts 는 3.3058)를 금액으로 되돌리는 곳(mine-core toPrice·지도 아파트 그래프·길잡이 예시 금액) = 엔진과 같은 3.3058 — 왕복 계산이 원래 금액과 같게.
     파일 분류는 tools/py-rule-test.js. 한 건씩 반올림하지 않고, 가운데값을 낸 뒤 마지막에 한 번만 반올림해요.
   · 같은 묶음 숫자: pick 은 건수·가운데값·총액 가운데값·기간(from·to)을 한 묶음으로 돌려줘요. 다른 묶음 숫자를 이어 붙이지 않게 하려는 것이에요.
   · 거래량(건수 — AI trade_volume·통계·지도 거래량, 12/27 정한 정의): ① 기본 비교값 = 신고가 끝난 최근 3개월(period-core closedMonth — 끝 달은 신고 중이라 빼요) 매매 신고 건수,
     직거래 포함·해제 신고 제외·분양권/입주권 전매 제외(아파트), 1년 전 같은 3개월과 비교. 표기는 달이 아니라 실제 날짜('2026.08.01~2026.10.31 계약').
     ② '요즘 몇 건'처럼 최근 값을 말할 때는 기간 SSOT 창(마지막 계약일부터 3개월, 신고 중 포함)의 건수를 '신고 중 포함'이라고 밝혀 함께 — 두 값을 한 기간처럼 잇지 않아요.
     (4회차 s020: 정답 881건 = ①, AI 734건 = ②, 321건 = 한 달 — 같은 이름으로 다른 기간을 셌던 것)
   행 모양 = trade-list txRow: { date 'YYYYMMDD', dong, area(전용·연면적 ㎡), land(대지 ㎡), amt(만원), dep, mon(만원), renew '신규'|'갱신'|'', share 0|1, direct }
   window.JDJ_REP = { PY, MIN, periodFrom, lastDay, window, inWin, median, pick, commPpy, rentRep, basisText, label, span }
   시험: tools/rep-core-test.js */
(function (root) {
  'use strict';
  const PY = 400 / 121;                     // 3.3㎡(1평) = 3.305785㎡
  const MIN = 5;                            // 3개월 값에 쓴 거래가 이보다 적으면 최근 1년
  const pos = v => typeof v === 'number' ? v > 0 : +v > 0;
  const ymd = d => { const s = String(d == null ? '' : d).replace(/\D/g, '').slice(0, 8); return s.length === 8 ? s : ''; };
  /** 끝 날 포함 최근 N개월의 시작일(YYYYMMDD) — trade-list·bldmap-core periodFrom 과 같은 규칙 */
  function periodFrom(to, months) {
    const t = ymd(to); if (!t) return '';
    const y = +t.slice(0, 4), m = +t.slice(4, 6) - 1, d = +t.slice(6) || 1, eom = new Date(Date.UTC(y, m + 1, 0)).getUTCDate() === d;
    const st = new Date(Date.UTC(y, m - months, 1)), last = new Date(Date.UTC(st.getUTCFullYear(), st.getUTCMonth() + 1, 0)).getUTCDate();
    st.setUTCDate((eom ? last : Math.min(d, last)) + 1);
    return String(st.getUTCFullYear()) + String(st.getUTCMonth() + 1).padStart(2, '0') + String(st.getUTCDate()).padStart(2, '0');
  }
  /** 행들 가운데 가장 늦은 계약일(YYYYMMDD) — 시·군·구 자료 전체를 넘겨야 '시·군·구 마지막 계약일'이 돼요 */
  function lastDay(rows) { let m = ''; for (const r of rows || []) { const d = ymd(r && r.date); if (d > m) m = d; } return m; }
  /** 기간 창: { to, f3, f12, f36 } */
  function window_(to) { const t = ymd(to); return t ? { to: t, f3: periodFrom(t, 3), f12: periodFrom(t, 12), f36: periodFrom(t, 36) } : null; }
  /** 기간의 끝 날(1/2 확정, 순위·시세·지도·내 집 공통 — trade-list periodEnd 와 같은 값). L = 그 시·군·구·종류의 마지막 계약일, E = 그 종류 전국 마지막 계약일.
      L 이 E 에서 3개월 안이면 L, 더 오래됐으면 E(몇 해 전 거래를 '최근'이라고 하지 않게) */
  /* 규칙이 있는 곳은 trade-list periodEnd 하나(#1069) — 그 파일이 실린 화면은 그것을 부르고, 안 실린 화면만 같은 식을 씀(rep-same-test 가 둘이 같은지 봄) */
  function periodEnd(L, E) { const T = root.JDJ_TLIST, x = T && typeof T.periodEnd === 'function' ? T.periodEnd(L, E) : null; if (x && x.to !== undefined) return ymd(x.to); const l = ymd(L), e = [l, ymd(E)].sort().pop(); return l && l >= periodFrom(e, 3) ? l : e; }
  function inWin(rows, from, to) { const f = ymd(from), t = ymd(to); return (rows || []).filter(r => { const d = ymd(r && r.date); return d && (!f || d >= f) && (!t || d <= t); }); }
  function median(a) {
    const s = (a || []).filter(v => v != null && isFinite(v)).sort((x, y) => x - y), n = s.length;
    return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : null;
  }
  const dot = d => { const s = ymd(d); return s ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}` : ''; };
  /** '2026.09.25~12.24 계약'(같은 해면 끝은 월.일만) */
  function span(from, to) { const f = ymd(from), t = ymd(to); if (!f || !t) return ''; return `${dot(f)}~${f.slice(0, 4) === t.slice(0, 4) ? dot(t).slice(5) : dot(t)} 계약`; }
  const label = m => m === 3 ? '최근 3개월' : m === 12 ? '최근 1년' : m === 36 ? '최근 3년' : `최근 ${m}개월`;
  /** 한 기간 묶음: rows(그 기간) · val(행 → 값|null) · amtOk(총액에 넣을 행) → { m, from, to, cnt, n, v, amt, amtN } */
  function block(rows, m, from, to, val, amtOk, minV) {
    const vs = [], am = [];
    for (const r of rows) { const v = val(r); if (v != null && isFinite(v)) vs.push(v); if (amtOk(r)) am.push(+r.amt); }
    return { m, from, to, cnt: rows.length, n: vs.length, v: vs.length >= (minV || 1) ? median(vs) : null, amt: am.length ? median(am) : null, amtN: am.length };
  }
  /** 대표값 고르기(기간 SSOT) — rows 는 그 종류·지역 행 전체(3년치면 충분), win = window(lastDay(시·군·구 전체 행)).
      opt.val(r) → 대표값(없으면 null, 기본: 총액) · opt.amtOk(r) → 총액 가운데값에 넣을 행(기본: 지분 아닌 매매) · opt.min(기본 5)
      opt.minV: 값을 내는 최소 건수(기본 1 · 상가·건물·토지 지도·comm_price 는 3 — bldmap-core recent 가 이 함수를 써요)
      → { lead(m3 | y1 | null), m3, y1, m(3|12|0), label, period('2026.09.25~12.24 계약'), why, n, v, amt, amtN, from, to } — lead 의 숫자는 한 묶음 */
  function pick(rows, win, opt) {
    opt = opt || {}; if (!win || !win.to) return null;
    const val = opt.val || (r => (!r.share && pos(r.amt) ? +r.amt : null)), amtOk = opt.amtOk || (r => !r.share && pos(r.amt)), min = opt.min || MIN, minV = opt.minV || 1;
    const m3 = block(inWin(rows, win.f3, win.to), 3, win.f3, win.to, val, amtOk, minV), y1 = block(inWin(rows, win.f12, win.to), 12, win.f12, win.to, val, amtOk, minV);
    const lead = m3.v != null && m3.n >= min ? m3 : y1.v != null ? y1 : null;
    const out = { lead, m3, y1, m: lead ? lead.m : 0, label: lead ? label(lead.m) : '', period: lead ? span(lead.from, lead.to) : '',
      why: lead && lead !== m3 ? `최근 3개월은 ${m3.n ? '거래 ' + m3.n + '건뿐이라' : m3.cnt ? '값을 낼 거래가 없어(지분 거래 등 ' + m3.cnt + '건 빼고)' : '거래가 없어'} 최근 1년 값이에요` : '' };
    return Object.assign(out, lead ? { n: lead.n, cnt: lead.cnt, v: lead.v, amt: lead.amt, amtN: lead.amtN, from: lead.from, to: lead.to } : { n: 0, cnt: 0, v: null, amt: null, amtN: 0, from: '', to: '' });
  }
  /** 상가·건물 3.3㎡당 — kind 'c' 구분상가·사무실(전용) | 'g' 통건물 · 'f' 공장·창고(대지 기본 + 연면적 함께) | 'l' 토지(거래 면적)
      → pick 결과 + { basis: '전용'|'대지'|'연면적'|'토지', unit: '만원/3.3㎡', floor: 통건물·공장의 연면적 기준 pick | null } — v 는 만원/3.3㎡(반올림 전) */
  function commPpy(rows, kind, win, opt) {
    opt = opt || {};
    const per = (amt, a) => pos(amt) && pos(a) ? +amt * PY / +a : null;
    if (kind === 'g' || kind === 'f') {
      const main = pick(rows, win, Object.assign({}, opt, { val: r => per(r.amt, r.land) }));                     // 대지: 지분 거래도 산 몫 대지라 넣어요
      const floor = pick(rows, win, Object.assign({}, opt, { val: r => (r.share ? null : per(r.amt, r.area)) }));  // 연면적: 지분은 빼요
      if (floor) Object.assign(floor, { basis: '연면적', unit: '만원/3.3㎡' });
      return main && Object.assign(main, { basis: '대지', unit: '만원/3.3㎡', floor });
    }
    if (kind === 'l') { const r = pick(rows, win, Object.assign({}, opt, { val: x => per(x.amt, x.area) })); return r && Object.assign(r, { basis: '토지', unit: '만원/3.3㎡', floor: null }); }
    const r = pick(rows, win, Object.assign({}, opt, { val: x => (x.share ? null : per(x.amt, x.area)) }));          // 구분상가 전용: 지분은 빼요
    return r && Object.assign(r, { basis: '전용', unit: '만원/3.3㎡', floor: null });
  }
  /** 전세·월세 대표값 — 신규 계약만(갱신 포함 값은 ref 로 참고). 전세 = 월세 0, 월세 = 월세 > 0.
      → { j: pick(전세 보증금, 신규) + { ref: pick(갱신 포함) }, w: pick(월세, 신규) + { dep: 같은 기간·같은 행 보증금 가운데값, ref } }
      renew 표시가 없는 예전 자료(renew '')는 신규로 봐요(국토교통부 2021.6 이전 계약은 구분 칸이 없음) */
  function rentRep(rows, win, opt) {
    opt = opt || {};
    const isJ = r => +r.mon === 0 && pos(r.dep), isW = r => pos(r.mon), isNew = r => r.renew === '신규' || r.renew === 0;
    const J = (rows || []).filter(isJ), W = (rows || []).filter(isW);
    const jv = r => +r.dep, wv = r => +r.mon, amt0 = () => false;
    const j = pick(J.filter(isNew), win, Object.assign({}, opt, { val: jv, amtOk: amt0 })), jr = pick(J, win, Object.assign({}, opt, { val: jv, amtOk: amt0 }));
    const w = pick(W.filter(isNew), win, Object.assign({}, opt, { val: wv, amtOk: amt0 })), wr = pick(W, win, Object.assign({}, opt, { val: wv, amtOk: amt0 }));
    const depOf = (p, list) => p && p.lead ? median(inWin(list, p.from, p.to).map(r => +r.dep).filter(v => isFinite(v))) : null;
    if (j) j.ref = jr;
    if (w) { w.dep = depOf(w, W.filter(isNew)); w.ref = wr; if (wr) wr.dep = depOf(wr, W); }
    /* 신규 계약이 3개월에 없지만 갱신·구분이 안 적힌 계약은 있으면 '거래가 없어'가 아니라 그대로 밝힘(#927 독립 QA) */
    for (const [p, r, L] of [[j, jr, J], [w, wr, W]]) if (p && p.why && p.m3 && !p.m3.n && r && r.m3 && r.m3.n) { const q = inWin(L, r.m3.from, r.m3.to), o = q.filter(x => x.renew === '갱신' || x.renew === 1).length, u = q.filter(x => !isNew(x)).length - o; p.why = `최근 3개월은 신규 계약이 없어(${[o ? `갱신 ${o}건` : '', u ? `신규인지 갱신인지 안 적힌 ${u}건` : ''].filter(Boolean).join(', ')}) 최근 1년 값이에요`; }
    return { j, w, basis: '신규 계약' };
  }
  /** 면적 기준 글자(늘 함께 보이기) — '전용 3.3㎡당'·'대지 3.3㎡당'·'연면적 3.3㎡당'·'토지 3.3㎡당'·'신규 계약' */
  function basisText(r) { if (!r) return ''; if (r.basis === '신규 계약') return '신규 계약 기준'; return r.basis ? `${r.basis} 3.3㎡당` : ''; }
  /** 엔진이 센 매매 칸 [3개월 건수, 1년 건수, 3개월 금액 가운데, 1년 금액 가운데](오피스텔 건물 등) + 기간 → choose 와 같은 대표값 | null */
  function fromCell(c, pr) { return Array.isArray(c) ? fromBand([c[0], c[1], 0, c[2], 0, c[3]], pr) : null; }
  /* ---------- 아파트 단지·평형 대표값(지도 말풍선·카드 · 내 집 · 매물 확인 · 예산 리포트 · 갈아타기 · 길잡이가 모두 이 세 함수) ---------- */
  /** 개별 거래 [[계약일, 전용, 층, 금액, …]…] 의 최근 months 개월(끝 날 to = 시·군·구 마지막 계약일, 양 끝 포함) → { n, from, to, med, ppy, lo, hi } | null(끝 날을 모름) */
  function dealWin(deals, to, months) {
    const t = ymd(to); if (!t) return null;
    const from = periodFrom(t, months), R = (deals || []).filter(x => Array.isArray(x) && ymd(x[0]) >= from && ymd(x[0]) <= t && goodRow(x)), amts = R.map(x => +x[3]), P = R.filter(x => +x[1] > 0);
    return { n: R.length, from, to: t, med: R.length ? Math.round(median(amts)) : 0, ppy: P.length ? Math.round(median(P.map(x => +x[3] / +x[1] * PY))) : 0, lo: R.length ? Math.min.apply(null, amts) : 0, hi: R.length ? Math.max.apply(null, amts) : 0 };
  }
  /** 셀 수 있는 거래 줄: 달력에 있는 날짜, 금액과 면적이 0보다 큰 숫자 */
  function goodRow(x) { const a = +x[1], p = +x[3]; return real(x[0]) && isFinite(p) && p > 0 && isFinite(a) && a > 0; }
  /** 3개월 창 r3 과 1년 창 → 대표값 { …창, m(3|12), lab, why, few, n3 } | null. 3개월 5건부터 3개월, 아니면 1년(이름·까닭을 붙여), 1년에도 없으면 null. y 는 값이나 함수(필요할 때만 셈) */
  function choose(r3, y) {
    if (!r3) return null;
    if (r3.n >= MIN && r3.med > 0) return Object.assign({}, r3, { m: 3, lab: label(3), why: '', few: false, n3: r3.n, src: 'deal' });
    const r12 = typeof y === 'function' ? y() : y;
    if (r12 && r12.n > 0 && r12.med > 0) return Object.assign({}, r12, { m: 12, lab: label(12), why: ` — 최근 3개월 거래가 ${r3.n ? r3.n + '건뿐이라' : '없어'} 1년 값`, few: r12.n < MIN, n3: r3.n, src: 'deal' });
    return r3.n > 0 && r3.med > 0 ? Object.assign({}, r3, { m: 3, lab: label(3), why: '', few: true, n3: r3.n, src: 'deal' }) : null;
  }
  /** 엔진이 미리 센 평형 칸 q = [3개월 수, 1년 수, 3개월 3.3㎡당, 3개월 금액, 1년 3.3㎡당, 1년 금액](pmap/{구} 7번째 칸 · price/rep/{시·도}) + 기간 pr{to, f3, f12} → choose 와 같은 대표값 */
  function fromBand(q, pr) {
    if (!Array.isArray(q) || !pr || !ymd(pr.to) || !ymd(pr.f3)) return null;
    const w = (n, p, m, f) => ({ n: +n || 0, med: +m || 0, ppy: +p || 0, from: String(f || ''), to: String(pr.to) });
    return choose(w(q[0], q[2], q[3], pr.f3), q.length >= 6 && ymd(pr.f12) ? w(q[1], q[4], q[5], pr.f12) : null);
  }
  const unitKey = u => [u[1], u[8] == null ? '' : u[8], u[2]].join('|');
  const mEnd = ym => { const s = String(ym || ''); return /^\d{6}$/.test(s) ? s + String(new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6), 0)).getUTCDate()).padStart(2, '0') : ''; };
  /** 내 집과 같은 거래 묶음(price-sheet withRecent·sggLast 와 같은 규칙): 시세 파일 price/{구} 의 개별 거래 + 그 뒤 이번 달 신고분 price_recent/{구}(해제 제외)
      → { pr: {to, f3, f12}, r: { '동|지번|표시명': { 평형: [3개월 수, 1년 수, 3개월 평당, 3개월 금액, 1년 평당, 1년 금액] } } } | null. 단지 이름까지 맞춰 묶으므로 같은 지번의 다른 단지가 섞이지 않음 */
  function cellsOf(price, recent) {
    if (!price || !Array.isArray(price.units)) return null;
    const ms = price.months || [], rec = recent && recent.u ? recent : { u: {} }, a = mEnd(ms[ms.length - 1]), b = mEnd(rec.to), cut = a > b ? a : b;
    let last = ymd(rec.last);
    for (const u of price.units) for (const t of (Array.isArray(u[11]) ? u[11] : [])) { const d = ymd(t[0]); if (d > last && goodRow(t)) last = d; }
    /* E = 아파트 전국 마지막 계약일(엔진이 price_recent 에 적음). 없는 예전 파일이면 자료 마지막 달의 말일 */
    const W = last ? window_(periodEnd(last, rec.E || cut)) : null; if (!W) return null;
    const r = {};
    for (const u of price.units) {
      const L = rec.u[unitKey(u)], add = (Array.isArray(L) ? L : []).filter(t => Array.isArray(t) && t[6] !== 1 && t[5] === u[3] && ymd(t[0]) > cut && +t[3] > 0 && +t[1] > 0);
      const D = add.concat(Array.isArray(u[11]) ? u[11] : []), y = dealWin(D, W.to, 12); if (!y.n) continue;   // 글자로 적는 기간(W)과 같은 창으로 셈
      const q = dealWin(D, W.to, 3); (r[unitKey(u)] = r[unitKey(u)] || {})[u[3]] = [q.n, y.n, q.ppy || null, q.med || null, y.ppy || null, y.med];
    }
    return { pr: { to: W.to, f3: W.f3, f12: W.f12 }, r };
  }
  /** 실제 있는 날짜인지(20261399 같은 값을 거름) */
  const real = d => { const s = ymd(d); return !!s && ymd(new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6))).toISOString()) === s; };
  const prOk = p => !!p && real(p.to) && String(p.f3) === periodFrom(p.to, 3) && String(p.f12) === periodFrom(p.to, 12);
  const int = v => Number.isInteger(v) && v >= 0;
  /** 평형 칸 하나가 말이 되는지: 건수는 정수, 3개월 ≤ 1년, 1년 1건 이상, 건수가 있으면 금액도 있음 */
  const num = v => typeof v === 'number' && isFinite(v) && v > 0;
  const cellOk = q => Array.isArray(q) && q.length >= 6 && int(q[0]) && int(q[1]) && q[1] > 0 && q[0] <= q[1] && num(q[5]) && num(q[4]) && (q[0] === 0 || (num(q[3]) && num(q[2])));
  /** 열쇠 묶음의 [개수, 합 지문] — 열쇠(UTF-8)마다 FNV-1a 32비트를 더한 값(순서와 상관없음). 엔진 period_stats.key_sum 과 같은 값 */
  function keySum(keys) { const E = new TextEncoder(); let n = 0, s = 0; for (const k of keys) { let h = 0x811c9dc5; for (const b of E.encode(k)) h = Math.imul(h ^ b, 0x01000193) >>> 0; n++; s = (s + h) >>> 0; } return [n, s]; }
  /** 구 하나의 칸 묶음이 온전한지: 기간이 맞고, 칸이 모두 말이 되고, 평형 열쇠의 수·지문이 공개 색인의 nk(엔진이 지도·대표값 파일과 따로 시세 파일에서 센 것)와 같음
      — 파일 스스로 밝힌 수는 믿지 않음. 단지·평형이 빠지거나 다른 것으로 바뀐 파일을 '거래 없음'으로 읽지 않게 */
  function setOk(c, nk) { if (!c || !prOk(c.pr) || !Array.isArray(nk) || !int(nk[0]) || !int(nk[1])) return false; const K = []; for (const k in c.r) for (const b in c.r[k]) { if (!cellOk(c.r[k][b])) return false; K.push(k + '|' + b); } const s = keySum(K); return s[0] === nk[0] && s[1] === nk[1]; }
  /* 미리 센 칸을 쓰는 조건(모두): ① 그 칸을 센 시세 파일의 내용 지문(ed)이 지금 공개 중인 시세 파일의 지문(price_recent/index.json fp[구])과 같음 — 날짜가 아니라 내용이라 같은 날 다시 만든 것도 알아봄
     ② 칸 묶음이 온전함(setOk — 색인 nk 와 대조). 하나라도 아니면 쓰지 않고, 내 집과 같은 원래 파일에서 바로 셈. 그것도 못 받으면 'lost' */
  const GU = {}, SDF = {}, RAW = {}; let EDP = null;
  const fpAll = getJ => EDP || (EDP = getJ('price_recent/index.json').then(j => { if (!j || !j.v) { EDP = null; return {}; } return { fp: j.fp || {}, nk: j.nk || {} }; }).catch(() => { EDP = null; return {}; }));   // 빈 내용·실패는 기억하지 않고 다음에 다시 받음
  const edNow = (getJ, g) => fpAll(getJ).then(f => ({ ed: String((f.fp || {})[g] || ''), nk: (f.nk || {})[g] }));
  const miss = e => { if (e && e.status === 404) return null; throw e; };
  /** 원래 파일(price/{구} + price_recent/{구})에서 센 칸. 이번 달 파일은 404(없음)일 때만 빈 것으로 — 통신 실패면 던짐 */
  function rawCells(g, getJ) {
    return RAW[g] || (RAW[g] = Promise.all([getJ('price/' + g + '.json'), getJ('price_recent/' + g + '.json').catch(miss)]).then(([p, q]) => { const c = cellsOf(p, q); if (!c) throw new Error('price ' + g); return c; }).catch(e => { delete RAW[g]; throw e; }));
  }
  function guOf(c) { return { st: 'ok', pr: c.pr, get: u => { const b = c.r[unitKey(u)]; return fromBand(b && b[u[3]], c.pr); } }; }
  /** 구 하나의 대표값: price/rep/{시·도}.json(판이 맞을 때만) → 원래 파일에서 셈 → { st 'ok', pr, get(행) } | { st 'lost' } — 부르는 쪽은 예전 값으로 메우지 말고 못 받았다고 알려요 */
  function loadGu(g, sd, getJ) {
    if (GU[g]) return GU[g];
    const pre = sd ? edNow(getJ, g).then(({ ed, nk }) => !ed ? null : (SDF[sd] || (SDF[sd] = getJ('price/rep/' + sd + '.json').catch(e => { if (!e || e.status !== 404) delete SDF[sd]; return null; }))).then(j => {
      const q = j && j.ed && j.ed[g] === ed && j.pr && j.pr[g], c = Array.isArray(q) && j.r && j.r[g] ? { pr: { to: q[0], f3: q[1], f12: q[2] }, r: j.r[g] } : null; return setOk(c, nk) ? c : null; })) : Promise.resolve(null);
    return (GU[g] = pre.then(c => c || rawCells(g, getJ)).then(guOf, () => ({ st: 'lost' })).then(v => { if (v.st !== 'ok') { delete GU[g]; EDP = null; if (sd) delete SDF[sd]; } return v; }));   // 못 받으면 색인·시·도 파일까지 잊고 다음에 처음부터
  }
  /** 지도 파일 pmap/{구}.json 의 평형 칸(7번째)·기간을 믿을 수 있는 것으로: 판 표시가 맞으면 그대로, 아니면 원래 파일에서 센 칸으로 바꿈(단지 행·좌표는 그대로). 못 받으면 던짐 */
  async function freshMap(doc, g, getJ) {
    if (!doc || !Array.isArray(doc.d)) return doc;
    const { ed, nk } = await edNow(getJ, g); if (ed && doc.ed === ed) { const r = {}; for (const d of doc.d.concat(doc.nx || [])) if (d[6] && typeof d[6] === 'object') r[[d[0], d[2] == null ? '' : d[2], d[1]].join('|')] = d[6]; if (setOk({ pr: doc.pr, r }, nk)) return Object.assign({}, doc, { rep: 1 }); }
    const c = await rawCells(g, getJ).catch(e => { EDP = null; throw e; }), fix = L => (L || []).map(d => { const e = d.slice(0, 6), q = c.r[[d[0], d[2] == null ? '' : d[2], d[1]].join('|')]; if (q) e[6] = q; return e; });
    return Object.assign({}, doc, { rep: 1, pr: c.pr, d: fix(doc.d) }, doc.nx ? { nx: fix(doc.nx) } : {});
  }
  /* ---------- 단지·평형 한 줄 → 대표값: 모든 화면·도구가 이 함수 하나(mine-core bandSummary 도 이것을 부름) ----------
     RECS[구] = 이번 달 신고분(price_recent/{구}) · ENDS = 구 전체 거래의 마지막 계약일. 시세 파일을 직접 받는 곳은 withRec 으로 감싸 둘을 채움 */
  const RECM = {}, RECS = {}, ENDG = {}, ENDW = typeof WeakMap === 'function' ? new WeakMap() : null;
  function endOf(g, units) {
    g = String(g || ''); const c = ENDW && Array.isArray(units) ? ENDW.get(units) : null; if (c && c.n === units.length && c.d[g] !== undefined) return c.d[g];
    let m = ''; for (const u of units || []) if (u && String(u[0]) === g) for (const t of Array.isArray(u[11]) ? u[11] : []) { const d = ymd(t[0]); if (d > m && goodRow(t)) m = d; }
    if (ENDW && Array.isArray(units)) ENDW.set(units, { n: units.length, d: Object.assign({}, c && c.n === units.length ? c.d : null, { [g]: m }) }); return m;
  }
  /** 시세 파일(price/{구}) 받기에 이번 달 신고분을 함께: withRec(구, 시세 파일 약속, getJ) → 시세 파일(그대로). 이번 달 파일이 없거나 못 받으면 시세 파일만으로 */
  function withRec(g, price, getJ) {
    /* 부를 때마다 새로 받음(고쳐진 신고분이 다시 올라온 것을 놓치지 않게). 404 = 이번 달 파일이 없음, 그 밖의 실패 = 못 받음(RECM). 어느 쪽이든 전에 받아 둔 신고분은 버림(옛 판을 말없이 계속 쓰지 않게) → 값 옆에 '이번 달 신고분은 빠져 있음'을 적음 */
    return Promise.all([price, Promise.resolve().then(() => getJ('price_recent/' + g + '.json')).then(j => { if (!j || !j.u) throw new Error('recent ' + g); RECS[g] = j; delete RECM[g]; }).catch(e => { delete RECS[g]; if (e && e.status === 404) delete RECM[g]; else RECM[g] = 1; })]).then(([p]) => { const U = Array.isArray(p) ? p : p && p.units; if (Array.isArray(U)) { if (ENDW) ENDW.delete(U); const e = endOf(g, U); if (e) ENDG[g] = e; } return p; });
  }
  /** u = 시세·점수 파일의 한 줄. 붙여 둔 값(u.rep — attach)이 있으면 그것, 개별 거래(u[11])가 있으면 거기서 셈, 둘 다 없으면 null(추정으로 메우지 않음).
      units = 그 구의 모든 줄(기간 끝 날을 정함, 없으면 전에 받은 구 파일의 것) · months = 자료 달 목록 */
  function repOf(u, units, months) {
    if (!u) return null; if (u.rep !== undefined) return u.rep; if (!Array.isArray(u[11])) return null;
    const g = String(u[0]), TL = root.JDJ_TLIST, rec = RECS[g] || (TL && TL.REC && TL.REC[g]) || null, mo = mEnd((months || [])[(months || []).length - 1]), rc = rec ? mEnd(rec.to) : '', cut = mo > rc ? mo : rc;
    let L = (Array.isArray(units) && units.length > 1 ? endOf(g, units) : '') || ENDG[g] || endOf(g, [u.base || u]); const rl = rec ? ymd(rec.last) : ''; if (rl > L) L = rl; if (!L) return null;
    const A = rec && rec.u ? rec.u[unitKey(u)] : null, add = (Array.isArray(A) ? A : []).filter(t => Array.isArray(t) && t[6] !== 1 && t[5] === u[3] && ymd(t[0]) > cut && +t[3] > 0 && +t[1] > 0 && (u.ar === undefined || Math.abs(+t[1] - +u.ar) < 0.5));
    const D = add.length ? add.concat(u[11]) : u[11], to = periodEnd(L, (rec && rec.E) || cut); const c0 = choose(dealWin(D, to, 3), () => dealWin(D, to, 12)); return c0 && RECM[g] ? Object.assign(c0, { part: true }) : c0;
  }
  /** 대표값 근거 한 줄: '최근 3개월(2026.09.30~12.29 계약) 10건 가운데값' · 1년이면 까닭, 5건보다 적으면 '거래가 적어 참고용' */
  const repText = (r, short) => r ? `${r.lab}${short ? '' : `(${span(r.from, r.to)})`} ${r.n.toLocaleString('ko-KR')}건 가운데값${short ? '' : r.why}${r.few ? ' · 거래가 적어 참고용' : ''}${r.part ? ' · 이번 달 신고분은 받지 못해 빠져 있음' : ''}` : '';
  /** 공개 자료 주소에서 JSON 받기(attach·loadGu 에 넘길 것) — 404 는 status 404 로 던짐 */
  const webJ = base => p => fetch(base + p, { cache: 'no-cache' }).then(r => { if (!r.ok) throw Object.assign(new Error(p), { status: r.status }); return r.json(); });
  /** 단지 행들(units: 시세·점수 파일 행)에 대표값을 붙임 u.rep = 대표값 | null(1년 안 거래 없음). codes 의 구만. getJ(경로) → Promise(JSON, 404 는 status 404 로 던짐). 한 번에 6곳씩
      → { lost: [못 받은 구] } — 못 받은 구의 행은 rep = null · repLost = true(다음에 부르면 다시 받음) */
  async function attach(units, codes, sdOf, getJ) {
    const L = Array.from(new Set(codes)), R = {}, lost = []; let i = 0;
    await Promise.all(Array.from({ length: Math.min(6, L.length) }, async () => { while (i < L.length) { const g = L[i++]; R[g] = await loadGu(g, sdOf ? sdOf(g) : '', getJ); if (R[g].st !== 'ok') lost.push(g); } }));
    for (const u of units || []) { const G = R[u[0]]; if (G) { u.repLost = G.st !== 'ok'; u.rep = G.st === 'ok' ? G.get(u) : null; } }   // 못 받은 구는 값 없음 — 전에 붙어 있던 값도 지움
    return { lost };
  }
  /** 비서·길잡이 도구용: E.repJ(경로 → JSON, 실패는 던짐)가 있으면 attach, 없으면 off(그때 부르는 쪽은 값을 내지 않거나 '추정'이라고 밝힘) */
  function attachE(units, codes, E) {
    if (!E || typeof E.repJ !== 'function') return Promise.resolve({ lost: [], off: true });
    const ix = E.ix || {}, sdOf = g => { const n = ((ix.sgg || {})[g] || {}).sido, s = (ix.sido || []).find(x => x.name === n); return s ? s.id : ''; };
    return attach(units, codes, sdOf, E.repJ);
  }
  /* 화면 금액의 구분(대표 1/2 '실제 거래가격과 추정 시세를 구분'): deal 기간 안 실거래 금액의 가운데값 · last 마지막 실거래가 · est 추정(면적당 값 × 면적 — 대표값으로 쓰지 않음) */
  const SRC_TXT = { deal: '실거래 금액 가운데값', last: '마지막 실거래가', est: '추정 시세(면적당 값 × 면적)' };
  /** 갭·전세가율·월세 수익률 — 같은 건물·같은 면적대·같은 기간의 실거래로만. 못 내면 숫자 없이 까닭(why).
      o.sale [[계약일, 전용, 층, 금액(만원)]…] · o.rent [{date, area, dep, mon, renew}]… 또는 공개 계약 칸 [계약일, 전용, 층, 보증금, 월세, 0 신규·1 갱신·2 미기재] · o.to 매매 기간의 끝 날
      o.band [최소, 최대 미만] 전용면적(평형별로 이미 나눈 줄이면 생략) · o.same true = 지번까지 같은 한 건물의 줄(동 요약·지번이 가려진 거래는 false → 계산 안 함)
      기간은 짝마다: 두 쪽 모두 3개월 5건부터면 3개월, 아니면 둘 다 1년. 전월세는 신규 계약만.
      → { gap: {ok, v, r, m, from, to, sale, ns, sa, jeonse, nj, ja, few, why}, yld: {ok, v, m, from, to, sale, ns, sa, dep, mon, nw, wa, few, why} } — sa·ja·wa = 쓴 매매·전세·월세의 전용 가운데값(㎡).
      같은 면적대라도 매매와 전월세의 전용 가운데값이 3㎡와 6% 가운데 큰 쪽보다 더 벌어지면 계산하지 않음('40㎡ 이하'의 22㎡ 매매와 44㎡ 전세를 견주지 않게). 수익률 = 월세 × 12 ÷ (매매 − 보증금), 세금·수리비·공실은 빼지 않음 */
  function gapOf(o) {
    o = o || {}; const g0 = { ok: false, v: null, r: null, m: 0, from: '', to: '', sale: null, ns: 0, sa: null, jeonse: null, nj: 0, ja: null, few: false, why: '' }, y0 = { ok: false, v: null, m: 0, from: '', to: '', sale: null, ns: 0, sa: null, dep: null, mon: null, nw: 0, wa: null, few: false, why: '' };
    const none = w => ({ gap: Object.assign({}, g0, { why: w }), yld: Object.assign({}, y0, { why: w }) });
    if (o.same !== true) return none('여러 건물이 섞였거나 지번이 가려진 거래라 같은 건물끼리 견줄 수 없어 계산하지 않았어요');
    const to = ymd(o.to); if (!to || !real(to)) return none('자료의 마지막 계약일을 몰라 계산하지 않았어요');
    if (!Array.isArray(o.sale) || !Array.isArray(o.rent)) return none(`${!Array.isArray(o.sale) ? '매매' : '전월세'} 자료를 받지 못해 계산하지 않았어요`);
    /* 말이 안 되는 줄(달력에 없는 날짜, 무한대·숫자 아님, 0 이하 매매가, 음수 보증금·월세)은 세지 않음 */
    const fin = v => v !== null && v !== '' && typeof v !== 'boolean' && isFinite(+v), won = v => v == null || v === '' ? true : fin(v) && +v >= 0, sz0 = v => v == null || v === '' || (fin(v) && +v >= 0);
    const B = o.band, inB = a => !B || (+a > 0 && +a >= +B[0] && +a < +B[1]);
    const S = o.sale.filter(t => Array.isArray(t) && real(t[0]) && fin(t[3]) && +t[3] > 0 && sz0(t[1]) && inB(t[1])).map(t => ({ date: ymd(t[0]), v: +t[3], a: +t[1] || 0 }));
    const Q0 = o.rent.map(t => Array.isArray(t) ? { date: t[0], area: t[1], dep: t[3], mon: t[4], renew: t[5] } : t).filter(t => t && real(t.date) && won(t.dep) && won(t.mon) && sz0(t.area) && inB(t.area)).map(t => ({ date: ymd(t.date), dep: +t.dep || 0, mon: +t.mon || 0, a: +t.area || 0, old: t.renew === '갱신' || t.renew === 1, isN: t.renew === '신규' || t.renew === 0 })), Q = Q0.filter(t => t.isN);   // '신규'라고 적힌 계약만. 구분이 안 적힌 계약(최근 1년 약 1.5%)은 새로 맺은 값인지 알 수 없어 섞지 않고 건수만 까닭에 적음(1/2 독립 검증)
    const isJ = t => t.mon === 0 && t.dep > 0, isW = t => t.mon > 0, J = Q.filter(isJ), W = Q.filter(isW), ren = (f, nm) => { const c = g => inWin(Q0.filter(t => f(t) && g(t)), periodFrom(to, 12), to).length, n = c(t => t.old), k = c(t => !t.old && !t.isN), z = [n ? `갱신 ${nm} ${n}건` : '', k ? `신규인지 갱신인지 안 적힌 ${nm} ${k}건` : ''].filter(Boolean); return z.length ? `(${z.join('과 ')}은 빼요)` : ''; };
    const sz = L => { const z = L.map(t => t.a).filter(v => v > 0); return z.length ? Math.round(median(z) * 100) / 100 : null; }, far = (x, y) => x != null && y != null && Math.abs(x - y) > Math.max(3, x * 0.06);
    const pair = (R, nm, f) => { let c = null; for (const m of [3, 12]) { const from = periodFrom(to, m), s = inWin(S, from, to), q = inWin(R, from, to); c = { m, from, to, s, q }; if (s.length >= MIN && q.length >= MIN) break; }
      c.why = !c.s.length && !c.q.length ? `최근 1년에 이 면적의 매매와 신규 ${nm} 계약이 모두 없어요${ren(f, nm)}` : !c.s.length ? '최근 1년에 이 면적의 매매가 없어요' : !c.q.length ? `최근 1년에 이 면적의 신규 ${nm} 계약이 없어요${ren(f, nm)}` : ''; c.sa = sz(c.s); c.qa = sz(c.q); if (!c.why && far(c.sa, c.qa)) c.why = `매매(전용 ${c.sa}㎡)와 ${nm}(전용 ${c.qa}㎡)의 크기가 달라 견주지 않았어요`; return c; };
    const head = c => ({ m: c.m, from: c.from, to: c.to, ns: c.s.length, sa: c.sa, few: c.s.length < MIN || c.q.length < MIN }), md = (L, k) => Math.round(median(L.map(t => t[k])));
    const a = pair(J, '전세', isJ), b = pair(W, '월세', isW); let gap, yld;
    if (a.why) gap = Object.assign({}, g0, head(a), { nj: a.q.length, ja: a.qa, few: false, why: a.why });
    else { const sale = md(a.s, 'v'), jeonse = md(a.q, 'dep'); gap = Object.assign({}, g0, head(a), { ok: true, sale, jeonse, nj: a.q.length, ja: a.qa, v: sale - jeonse, r: jeonse / sale }); }
    if (b.why) yld = Object.assign({}, y0, head(b), { nw: b.q.length, wa: b.qa, few: false, why: b.why });
    else { const sale = md(b.s, 'v'), dep = md(b.q, 'dep'), mon = median(b.q.map(t => t.mon)); yld = Object.assign({}, y0, head(b), { nw: b.q.length, wa: b.qa, sale, dep, mon });
      if (sale > dep) Object.assign(yld, { ok: true, v: mon * 12 / (sale - dep) }); else Object.assign(yld, { few: false, why: '보증금이 매매가와 같거나 더 커서 수익률을 낼 수 없어요' }); }
    return { gap, yld };
  }
  const _reset = () => { EDP = null; for (const o of [GU, SDF, RAW]) for (const k in o) delete o[k]; };   // 시험용: 받은 것 잊기
  const API = { RECS, ENDG, endOf, withRec, repOf, _reset, keySum, gapOf, SRC_TXT, periodEnd, fromCell, dealWin, choose, fromBand, cellsOf, freshMap, attach, attachE, real, goodRow, RECM, repText, webJ, loadGu, unitKey, PY, MIN, periodFrom, lastDay, window: window_, inWin, median, pick, commPpy, rentRep, basisText, label, span };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_REP = API;
})(typeof self !== 'undefined' ? self : globalThis);
