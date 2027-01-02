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
    const isJ = r => +r.mon === 0 && pos(r.dep), isW = r => pos(r.mon), isNew = r => r.renew !== '갱신';
    const J = (rows || []).filter(isJ), W = (rows || []).filter(isW);
    const jv = r => +r.dep, wv = r => +r.mon, amt0 = () => false;
    const j = pick(J.filter(isNew), win, Object.assign({}, opt, { val: jv, amtOk: amt0 })), jr = pick(J, win, Object.assign({}, opt, { val: jv, amtOk: amt0 }));
    const w = pick(W.filter(isNew), win, Object.assign({}, opt, { val: wv, amtOk: amt0 })), wr = pick(W, win, Object.assign({}, opt, { val: wv, amtOk: amt0 }));
    const depOf = (p, list) => p && p.lead ? median(inWin(list, p.from, p.to).map(r => +r.dep).filter(v => isFinite(v))) : null;
    if (j) j.ref = jr;
    if (w) { w.dep = depOf(w, W.filter(isNew)); w.ref = wr; if (wr) wr.dep = depOf(wr, W); }
    /* 신규 계약이 3개월에 없지만 갱신 계약은 있으면 '거래가 없어'가 아니라 그대로 밝힘(#927 독립 QA) */
    for (const [p, r] of [[j, jr], [w, wr]]) if (p && p.why && p.m3 && !p.m3.n && r && r.m3 && r.m3.n) p.why = `최근 3개월은 신규 계약이 없어(갱신 ${r.m3.n}건) 최근 1년 값이에요`;
    return { j, w, basis: '신규 계약' };
  }
  /** 면적 기준 글자(늘 함께 보이기) — '전용 3.3㎡당'·'대지 3.3㎡당'·'연면적 3.3㎡당'·'토지 3.3㎡당'·'신규 계약' */
  function basisText(r) { if (!r) return ''; if (r.basis === '신규 계약') return '신규 계약 기준'; return r.basis ? `${r.basis} 3.3㎡당` : ''; }
  /* ---------- 아파트 단지·평형 대표값(지도 말풍선·카드 · 내 집 · 매물 확인 · 예산 리포트 · 갈아타기 · 길잡이가 모두 이 세 함수) ---------- */
  /** 개별 거래 [[계약일, 전용, 층, 금액, …]…] 의 최근 months 개월(끝 날 to = 시·군·구 마지막 계약일, 양 끝 포함) → { n, from, to, med, ppy, lo, hi } | null(끝 날을 모름) */
  function dealWin(deals, to, months) {
    const t = ymd(to); if (!t) return null;
    const from = periodFrom(t, months), R = (deals || []).filter(x => Array.isArray(x) && String(x[0]) >= from && String(x[0]) <= t && +x[3] > 0), amts = R.map(x => +x[3]), P = R.filter(x => +x[1] > 0);
    return { n: R.length, from, to: t, med: R.length ? Math.round(median(amts)) : 0, ppy: P.length ? Math.round(median(P.map(x => +x[3] / +x[1] * PY))) : 0, lo: R.length ? Math.min.apply(null, amts) : 0, hi: R.length ? Math.max.apply(null, amts) : 0 };
  }
  /** 3개월 창 r3 과 1년 창 → 대표값 { …창, m(3|12), lab, why, few, n3 } | null. 3개월 5건부터 3개월, 아니면 1년(이름·까닭을 붙여), 1년에도 없으면 null. y 는 값이나 함수(필요할 때만 셈) */
  function choose(r3, y) {
    if (!r3) return null;
    if (r3.n >= MIN && r3.med > 0) return Object.assign({}, r3, { m: 3, lab: label(3), why: '', few: false, n3: r3.n });
    const r12 = typeof y === 'function' ? y() : y;
    if (r12 && r12.n > 0 && r12.med > 0) return Object.assign({}, r12, { m: 12, lab: label(12), why: ` — 최근 3개월 거래가 ${r3.n ? r3.n + '건뿐이라' : '없어'} 1년 값`, few: r12.n < MIN, n3: r3.n });
    return r3.n > 0 && r3.med > 0 ? Object.assign({}, r3, { m: 3, lab: label(3), why: '', few: true, n3: r3.n }) : null;
  }
  /** 엔진이 미리 센 평형 칸 q = [3개월 수, 1년 수, 3개월 3.3㎡당, 3개월 금액, 1년 3.3㎡당, 1년 금액](pmap/{구} 7번째 칸 · price/rep/{시·도}) + 기간 pr{to, f3, f12} → choose 와 같은 대표값 */
  function fromBand(q, pr) {
    if (!Array.isArray(q) || !pr || !ymd(pr.to) || !ymd(pr.f3)) return null;
    const w = (n, p, m, f) => ({ n: +n || 0, med: +m || 0, ppy: +p || 0, from: String(f || ''), to: String(pr.to) });
    return choose(w(q[0], q[2], q[3], pr.f3), q.length >= 6 && ymd(pr.f12) ? w(q[1], q[4], q[5], pr.f12) : null);
  }
  /* ---------- 매매-전세 차이(갭)·전세가율·월세 수익률 — 아파트·오피스텔·빌라 공통 한 계산(대표 2027-01-02, 지도 카드·내 집·내 비서가 모두 이 함수) ----------
     같은 건물·같은 전용면적대·같은 기간의 매매 가운데값과 '신규' 전세 가운데값으로만. 기간은 대표값 규칙 그대로: 둘 다 3개월 5건부터면 3개월, 아니면 둘 다 1년. 끝 날(to)은 부르는 쪽이 정한 매매 기준일을 그대로 쓰고 전월세도 같은 날로 자름
     (전세만 보는 화면의 대표값은 전월세 자료의 끝 날을 써서 하루 이틀 창이 달라 값이 조금 다를 수 있음).
     한쪽이 없거나 두 쪽의 전용면적 가운데값이 다르면(3㎡ 또는 6% 넘게) 숫자를 만들지 않고 까닭(why)만. 월세 수익률 = 같은 기간 신규 월세 계약마다 (월세 × 12) ÷ (매매 가운데값 − 보증금)의 가운데값(세금·관리비·공실 빼기 전) */
  const AREA_BANDS = [[0, 45, '40㎡ 이하'], [45, 55, '49㎡대'], [55, 65, '59㎡대'], [65, 80, '74㎡대'], [80, 90, '84㎡대'], [90, 105, '99㎡대'], [105, 125, '114㎡대'], [125, 150, '135㎡대'], [150, 1e9, '150㎡ 이상']];   // 엔진 BINS 와 같은 칸
  const areaBand = a => { const x = AREA_BANDS.find(b => +a >= b[0] && +a < b[1] && +a > 0); return x ? x[2] : ''; };
  const areaFar = (a, b) => Math.abs(a - b) > Math.max(3, Math.max(a, b) * 0.06);
  /** sale [[계약일, 전용, 층, 금액, …]] · rent [{date, area, dep, mon, renew}](둘 다 그 건물·그 면적대 것만) · to = 매매 기준일
      → { ok, band, m(3|12), from, to, sale, ns, sa, jeonse, nj, ja, gap, r, few, why, yld, nw, wdep, wmon, yfew, ywhy } — ok 가 아니면 gap·r 은 null */
  function gapOf(o) {
    const W = window_(o && o.to), sale = (o && o.sale) || [], rent = (o && o.rent) || [], out = { ok: false, band: (o && o.band) || '', m: 0, from: '', to: W ? W.to : '', sale: null, ns: 0, sa: null, jeonse: null, nj: 0, ja: null, gap: null, r: null, few: false, why: '', yld: null, nw: 0, wdep: null, wmon: null, yfew: false, ywhy: '' };
    if (!W) { out.why = '매매 자료의 마지막 계약일을 몰라 기간을 정하지 못했어요'; return out; }
    const isNew = r => r.renew !== '갱신', J = rent.filter(r => +r.mon === 0 && pos(r.dep) && isNew(r)), M = rent.filter(r => pos(r.mon) && isNew(r));
    const s3 = dealWin(sale, W.to, 3), m = s3.n >= MIN && inWin(J, W.f3, W.to).length >= MIN ? 3 : 12, from = m === 3 ? W.f3 : W.f12, s = m === 3 ? s3 : dealWin(sale, W.to, 12), j = inWin(J, from, W.to), w = inWin(M, from, W.to);
    const sArea = median(sale.filter(x => Array.isArray(x) && String(x[0]) >= from && String(x[0]) <= W.to && +x[3] > 0 && +x[1] > 0).map(x => +x[1])), jArea = median(j.map(r => +r.area).filter(v => v > 0));
    Object.assign(out, { m, from, ns: s.n, sale: s.n ? s.med : null, sa: sArea, nj: j.length, jeonse: j.length ? Math.round(median(j.map(r => +r.dep))) : null, ja: jArea, nw: w.length });
    const old = inWin(rent.filter(r => +r.mon === 0 && pos(r.dep) && !isNew(r)), from, W.to).length, r1 = v => Math.round(v * 10) / 10;
    if (!s.n && !j.length) out.why = '최근 1년 매매와 신규 전세 계약이 모두 없어요';
    else if (!s.n) out.why = `최근 1년 매매가 없어요(신규 전세는 ${j.length}건)`;
    else if (!j.length) out.why = `최근 1년 신규 전세 계약이 없어요(매매는 ${s.n}건${old ? `, 갱신 전세만 ${old}건` : ''})`;
    else if (!(sArea > 0) || !(jArea > 0)) out.why = '전용면적을 몰라 같은 크기인지 확인하지 못했어요';
    else if (areaFar(sArea, jArea)) out.why = `매매(전용 ${r1(sArea)}㎡)와 신규 전세(전용 ${r1(jArea)}㎡)의 크기가 달라 빼지 않았어요`;
    else Object.assign(out, { ok: true, gap: out.sale - out.jeonse, r: out.jeonse / out.sale, few: s.n < MIN || j.length < MIN });
    if (w.length) { out.wdep = Math.round(median(w.map(r => +r.dep || 0))); out.wmon = Math.round(median(w.map(r => +r.mon))); }
    if (!s.n) out.ywhy = '최근 1년 매매가 없어요';
    else if (!w.length) out.ywhy = `${label(m)} 신규 월세 계약이 없어요`;
    else { const q = w.filter(r => pos(r.area) && sArea > 0 && !areaFar(+r.area, sArea) && s.med > (+r.dep || 0));
      if (q.length) { out.yld = median(q.map(r => +r.mon * 12 / (s.med - (+r.dep || 0)))); out.nw = q.length; out.yfew = q.length < MIN || s.n < MIN; } else out.ywhy = '매매와 월세의 전용면적이 달라 계산하지 않았어요'; }
    return out;
  }
  const unitKey = u => [u[1], u[8] == null ? '' : u[8], u[2]].join('|');
  const mEnd = ym => { const s = String(ym || ''); return /^\d{6}$/.test(s) ? s + String(new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6), 0)).getUTCDate()).padStart(2, '0') : ''; };
  /** 내 집과 같은 거래 묶음(price-sheet withRecent·sggLast 와 같은 규칙): 시세 파일 price/{구} 의 개별 거래 + 그 뒤 이번 달 신고분 price_recent/{구}(해제 제외)
      → { pr: {to, f3, f12}, r: { '동|지번|표시명': { 평형: [3개월 수, 1년 수, 3개월 평당, 3개월 금액, 1년 평당, 1년 금액] } } } | null. 단지 이름까지 맞춰 묶으므로 같은 지번의 다른 단지가 섞이지 않음 */
  function cellsOf(price, recent) {
    if (!price || !Array.isArray(price.units)) return null;
    const ms = price.months || [], rec = recent && recent.u ? recent : { u: {} }, a = mEnd(ms[ms.length - 1]), b = mEnd(rec.to), cut = a > b ? a : b;
    let last = ymd(rec.last);
    for (const u of price.units) for (const t of (Array.isArray(u[11]) ? u[11].slice(0, 1) : [])) { const d = ymd(t[0]); if (d > last) last = d; }
    const W = window_(last); if (!W) return null;
    const r = {};
    for (const u of price.units) {
      const L = rec.u[unitKey(u)], add = (Array.isArray(L) ? L : []).filter(t => Array.isArray(t) && t[6] !== 1 && t[5] === u[3] && ymd(t[0]) > cut && +t[3] > 0 && +t[1] > 0);
      const D = add.concat(Array.isArray(u[11]) ? u[11] : []), y = dealWin(D, last, 12); if (!y.n) continue;
      const q = dealWin(D, last, 3); (r[unitKey(u)] = r[unitKey(u)] || {})[u[3]] = [q.n, y.n, q.ppy || null, q.med || null, y.ppy || null, y.med];
    }
    return { pr: { to: W.to, f3: W.f3, f12: W.f12 }, r };
  }
  /* 미리 센 칸을 쓰는 조건 = 판 표시(ed)가 지금 공개 자료의 판(price_recent/index.json 의 'v/to' — 시세 파일과 한 번에 만들어짐)과 같을 때만.
     표시가 없거나(예전 엔진: 읍·면 단지가 빠지고 같은 지번 단지가 섞임) 다르면 쓰지 않고, 내 집과 같은 원래 파일에서 바로 셈. 그것도 못 받으면 'lost' */
  const GU = {}, SDF = {}, RAW = {}; let EDP = null;
  const edNow = getJ => EDP || (EDP = getJ('price_recent/index.json').then(j => j && j.v && j.to ? `${j.v}/${j.to}` : '').catch(() => { EDP = null; return ''; }));
  const miss = e => { if (e && e.status === 404) return null; throw e; };
  /** 원래 파일(price/{구} + price_recent/{구})에서 센 칸. 이번 달 파일은 404(없음)일 때만 빈 것으로 — 통신 실패면 던짐 */
  function rawCells(g, getJ) {
    return RAW[g] || (RAW[g] = Promise.all([getJ('price/' + g + '.json'), getJ('price_recent/' + g + '.json').catch(miss)]).then(([p, q]) => { const c = cellsOf(p, q); if (!c) throw new Error('price ' + g); return c; }).catch(e => { delete RAW[g]; throw e; }));
  }
  function guOf(c) { return { st: 'ok', pr: c.pr, get: u => { const b = c.r[unitKey(u)]; return fromBand(b && b[u[3]], c.pr); } }; }
  /** 구 하나의 대표값: price/rep/{시·도}.json(판이 맞을 때만) → 원래 파일에서 셈 → { st 'ok', pr, get(행) } | { st 'lost' } — 부르는 쪽은 예전 값으로 메우지 말고 못 받았다고 알려요 */
  function loadGu(g, sd, getJ) {
    if (GU[g]) return GU[g];
    const pre = sd ? edNow(getJ).then(ed => !ed ? null : (SDF[sd] || (SDF[sd] = getJ('price/rep/' + sd + '.json').catch(e => { if (!e || e.status !== 404) delete SDF[sd]; return null; }))).then(j => {
      const q = j && j.ed && j.ed[g] === ed && j.pr && j.pr[g]; return Array.isArray(q) && ymd(q[0]) && ymd(q[1]) && ymd(q[2]) && j.r && j.r[g] ? { pr: { to: q[0], f3: q[1], f12: q[2] }, r: j.r[g] } : null; })) : Promise.resolve(null);
    return (GU[g] = pre.then(c => c || rawCells(g, getJ)).then(guOf, () => ({ st: 'lost' })).then(v => { if (v.st !== 'ok') delete GU[g]; return v; }));
  }
  /** 지도 파일 pmap/{구}.json 의 평형 칸(7번째)·기간을 믿을 수 있는 것으로: 판 표시가 맞으면 그대로, 아니면 원래 파일에서 센 칸으로 바꿈(단지 행·좌표는 그대로). 못 받으면 던짐 */
  async function freshMap(doc, g, getJ) {
    if (!doc || !Array.isArray(doc.d)) return doc;
    const ed = await edNow(getJ); if (ed && doc.ed === ed && doc.pr) return doc;
    const c = await rawCells(g, getJ), fix = L => (L || []).map(d => { const e = d.slice(0, 6), q = c.r[[d[0], d[2] == null ? '' : d[2], d[1]].join('|')]; if (q) e[6] = q; return e; });
    return Object.assign({}, doc, { pr: c.pr, d: fix(doc.d) }, doc.nx ? { nx: fix(doc.nx) } : {});
  }
  /** 대표값 근거 한 줄: '최근 3개월(2026.09.30~12.29 계약) 10건 가운데값' · 1년이면 까닭, 5건보다 적으면 '거래가 적어 참고용' */
  const repText = (r, short) => r ? `${r.lab}${short ? '' : `(${span(r.from, r.to)})`} ${r.n.toLocaleString('ko-KR')}건 가운데값${short ? '' : r.why}${r.few ? ' · 거래가 적어 참고용' : ''}` : '';
  /** 공개 자료 주소에서 JSON 받기(attach·loadGu 에 넘길 것) — 404 는 status 404 로 던짐 */
  const webJ = base => p => fetch(base + p, { cache: 'no-cache' }).then(r => { if (!r.ok) throw Object.assign(new Error(p), { status: r.status }); return r.json(); });
  /** 단지 행들(units: 시세·점수 파일 행)에 대표값을 붙임 u.rep = 대표값 | null(1년 안 거래 없음). codes 의 구만. getJ(경로) → Promise(JSON, 404 는 status 404 로 던짐). 한 번에 6곳씩
      → { lost: [못 받은 구] } — 못 받은 구의 행은 rep = null · repLost = true(다음에 부르면 다시 받음) */
  async function attach(units, codes, sdOf, getJ) {
    const L = Array.from(new Set(codes)), R = {}, lost = []; let i = 0;
    await Promise.all(Array.from({ length: Math.min(6, L.length) }, async () => { while (i < L.length) { const g = L[i++]; R[g] = await loadGu(g, sdOf ? sdOf(g) : '', getJ); if (R[g].st !== 'ok') lost.push(g); } }));
    for (const u of units || []) { const G = R[u[0]]; if (G && (u.rep === undefined || u.repLost)) { u.repLost = G.st !== 'ok'; u.rep = G.st === 'ok' ? G.get(u) : null; } }   // 못 받은 구는 값 없음(예전 계산 값으로 메우지 않음)
    return { lost };
  }
  const API = { gapOf, areaBand, AREA_BANDS, dealWin, choose, fromBand, cellsOf, freshMap, attach, repText, webJ, loadGu, unitKey, PY, MIN, periodFrom, lastDay, window: window_, inWin, median, pick, commPpy, rentRep, basisText, label, span };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_REP = API;
})(typeof self !== 'undefined' ? self : this);
