/* 집예보 분양권·입주권 계산 공용 함수 — 입력형 검색·지도·AI 비서·유료 리포트(화면·PDF)가 모두 이 함수와 같은 공개 파일을 써요(계산만, 화면 없음).
   calc #419 · 대표 2026-12-20 19:23 '분양권은 최초 분양가·실제 거래가격·프리미엄·중도금 승계·잔금·인근 신축 아파트 실거래 비교까지'
   · 대표 19:32 '최근 3년으로 자르지 말고 2007년 이후 전체, 기본은 최근 거래·고객이 기간 선택'
   ─────────────────────────────────────────────────────────────
   자료(공개 jangdaejang-data data/ — 엔진 scripts/presale.py):
     silv/index.json            시군구 목록·연도별 건수·매칭률
     silv/{구}/index.json       단지 목록 c[] = { id, nm, dong, pj 공고번호, nq 이름 매칭, n 건수(해제 제외), nb 분양권, ni 입주권, nx 해제, first, last, ys {연도: 건수} }
                                pj[공고번호] = { nm, dong, pb 모집공고일, ct [계약 시작, 끝], mv 입주예정월, hh 세대, url 모집공고문, ty [[주택형, 전용㎡, 공급㎡, 일반, 특별, 분양 최고금액(만원)]…] }
                                years[] = { y, n, raw 원자료 줄 수, bad 금액·면적 없는 줄 } (원자료 대조)
     silv/{구}/{연도}.json      rows = [단지 id, 계약일, 전용㎡, 층, 금액(만원), 'b' 분양권·'i' 입주권, 해제 1, 0 중개·1 직거래·2 미기재, 주택형 번호, 웃돈(만원), 'e' 정확·'a' 근사]
                                → 기간을 고르면 그 연도 파일만 받으면 돼요(yearsFor).
     price/{구}.json · rent/{구}.json · {시·도}_xy.json   아파트 매매·준공 연도·좌표(단지 리포트와 같은 파일) — 인근 신축 비교
   원칙
     - 분양가 = 청약홈 주택형 '분양 최고금액'. 같은 주택형도 층·동에 따라 더 낮을 수 있고 발코니 확장·옵션은 빠져 있어요.
       그래서 웃돈은 '거래가 − 주택형 최고 분양가'라는 계산값이고(basis), 실제 프리미엄으로 단정하지 않아요.
     - 계약금·중도금·잔금 비율은 청약홈 API에 없어요. 모집공고문 값을 넣으면 그 값, 없으면 일반적 예시 10%/60%(6회)/30% + assumed=true.
     - 입주권은 조합원 분양가가 달라 웃돈을 계산하지 않아요(pm 없음).
     - 숫자는 고르기·세기·중간값·더하기·빼기만. 새 점수·예측 없음.
   window.JDJ_PRESALE = { DEFAULT_RATIO, bandOf, findComplex, yearsFor, rowsOf, summary, typeOf, premiumOf, payPlan, nearNew, load } · node require 됨 */
(function (root) {
  'use strict';
  const PY = 400 / 121;
  const DEFAULT_RATIO = { dep: 10, mid: 60, bal: 30, midN: 6 };      // 일반적 예시(가정) — 공고문 값 우선
  const median = a => { const s = a.filter(v => isFinite(v)).slice().sort((x, y) => x - y), n = s.length; if (!n) return null; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const rnd = v => v == null ? null : Math.round(v);
  const norm = s => String(s || '').replace(/[\s·.,\-_()[\]]+/g, '').toLowerCase();
  /** 전용㎡ → 전용대(0: 60㎡ 이하 · 1: 60~85㎡ · 2: 85㎡ 초과) — 청약 분양가 분석(cy_price)과 같은 구간 */
  const bandOf = a => !(a > 0) ? -1 : a <= 60 ? 0 : a <= 85 ? 1 : 2;
  const BAND_NAME = ['60㎡ 이하', '60~85㎡', '85㎡ 초과'];

  /** 단지 목록(silv/{구}/index.json)에서 단지 찾기: 같은 동·같은 이름 → 표기만 다른 이름 */
  function findComplex(ix, nm, dong) {
    const c = (ix && ix.c) || [];
    return c.find(x => x.nm === nm && (!dong || x.dong === dong)) || c.find(x => norm(x.nm) === norm(nm) && (!dong || x.dong === dong)) || c.find(x => norm(x.nm) === norm(nm)) || null;
  }
  /** 기간(YYYYMMDD~YYYYMMDD)에 필요한 연도 파일 — 단지가 있으면 그 단지 거래가 있는 연도만. 기간이 없으면 최근 거래 연도 하나(기본 화면) */
  function yearsFor(ix, from, to, cx) {
    const have = cx && cx.ys ? Object.keys(cx.ys) : ((ix && ix.years) || []).filter(y => y.n > 0 || y.raw > 0).map(y => String(y.y));
    const ys = have.map(String).sort();
    if (!from && !to) return ys.length ? [ys[ys.length - 1]] : [];
    const f = String(from || '00000000').slice(0, 4), t = String(to || '99999999').slice(0, 4);
    return ys.filter(y => y >= f && y <= t);
  }
  /** 연도 파일 rows → 거래 객체. opt: { id 단지, kind 'b'|'i', live(해제 빼기, 기본 true), area(전용 ±0.5㎡), since/until YYYYMMDD } — 최근 계약 순 */
  function rowsOf(rows, opt) {
    opt = opt || {}; const live = opt.live !== false;
    return (rows || []).filter(r => opt.id == null || r[0] === opt.id)
      .map(r => ({ id: r[0], ymd: String(r[1]), area: +r[2], floor: r[3], amt: +r[4], kind: r[5], cancel: !!r[6], deal: r[7] === 1 ? '직거래' : r[7] === 0 ? '중개거래' : '미기재', ty: r[8], pm: r[9] == null ? null : +r[9], mq: r[10] || '' }))
      .filter(t => (!live || !t.cancel) && (!opt.kind || t.kind === opt.kind) && (!(opt.area > 0) || Math.abs(t.area - opt.area) <= 0.5)
        && (!opt.since || t.ymd >= opt.since) && (!opt.until || t.ymd <= opt.until))
      .sort((a, b) => b.ymd.localeCompare(a.ymd));
  }
  /** 거래 묶음 요약: 건수·금액 중간값·최고·최저·웃돈 중간값(웃돈 있는 거래만)·마지막 거래·직거래 수 */
  function summary(rows) {
    const a = rows || [], pm = a.filter(t => t.pm != null).map(t => t.pm);
    const last = a.slice().sort((x, y) => y.ymd.localeCompare(x.ymd))[0] || null;
    return { n: a.length, med: rnd(median(a.map(t => t.amt))), hi: a.length ? Math.max(...a.map(t => t.amt)) : null, lo: a.length ? Math.min(...a.map(t => t.amt)) : null,
      pmN: pm.length, pmMed: rnd(median(pm)), pmHi: pm.length ? Math.max(...pm) : null, pmLo: pm.length ? Math.min(...pm) : null,
      direct: a.filter(t => t.deal === '직거래').length, last, basis: '웃돈 = 신고 거래가 − 주택형 최고 분양가(옵션·확장 미포함, 실제 프리미엄 단정 아님)' };
  }
  /** 공고(pj)의 주택형 번호 → { ty, area, sup, hh, top } */
  function typeOf(pj, i) {
    const t = pj && pj.ty && pj.ty[i]; if (!t) return null;
    return { ty: t[0], area: +t[1] || null, sup: t[2] > 0 ? +t[2] : null, hh: (+t[3] || 0) + (+t[4] || 0), top: t[5] > 0 ? +t[5] : null };
  }
  /** 거래가 − 분양가(만원). 분양가 모르면 null */
  const premiumOf = (amt, price) => (amt > 0 && price > 0) ? Math.round(amt - price) : null;

  /** 분양권 매수에 필요한 돈 나누기(만원).
      in: { price 분양가, amt 매수 금액(분양권 거래가) 또는 premium 웃돈, ratio {dep, mid, bal, midN}(모집공고문 값, 없으면 가정 10/60/30·6회),
            paidN 지금까지 낸 중도금 회차(기본 0), midCash 그중 매도인이 현금으로 낸 돈(기본 0 — 나머지는 중도금 대출로 봄), opt 옵션·확장 값(기본 0) }
      out: { assumed, ratio, deposit 계약금, mid 중도금 합계, midEach 회차당, paidMid 낸 중도금, loanTake 승계할 중도금 대출, midLeft 남은 중도금,
             balance 잔금, premium 웃돈, cashNow 지금 매도인에게 줄 돈(계약금+웃돈+현금 낸 중도금), atMoveIn 입주 때까지 더 필요한 돈(잔금+남은 중도금+승계 대출 갚기·전환),
             total 총 취득가(분양가+옵션+웃돈), notes } */
  function payPlan(p) {
    p = p || {};
    const price = Math.round(+p.price || 0); if (!(price > 0)) return { err: 'price', msg: '분양가가 없어 계산할 수 없어요(모집공고문 확인 필요).' };
    const r0 = p.ratio && p.ratio.dep >= 0 && p.ratio.mid >= 0 && p.ratio.bal >= 0 && Math.abs(p.ratio.dep + p.ratio.mid + p.ratio.bal - 100) < 0.01 ? p.ratio : null;
    const ratio = r0 ? { dep: +r0.dep, mid: +r0.mid, bal: +r0.bal, midN: Math.max(1, +r0.midN || DEFAULT_RATIO.midN) } : Object.assign({}, DEFAULT_RATIO);
    const premium = p.premium != null ? Math.round(+p.premium) : (p.amt > 0 ? Math.round(+p.amt - price) : 0);
    const opt = Math.max(0, Math.round(+p.opt || 0));
    const deposit = Math.round(price * ratio.dep / 100), mid = Math.round(price * ratio.mid / 100), balance = price - deposit - mid;
    const midEach = Math.round(mid / ratio.midN), paidN = Math.min(ratio.midN, Math.max(0, Math.floor(+p.paidN || 0)));
    const paidMid = paidN >= ratio.midN ? mid : midEach * paidN;
    const midCash = Math.min(paidMid, Math.max(0, Math.round(+p.midCash || 0)));
    const loanTake = paidMid - midCash, midLeft = mid - paidMid;
    const notes = [];
    if (!r0) notes.push('납부 비율은 일반적 예시(계약금 10%·중도금 60%(6회)·잔금 30%)로 계산했어요. 실제 비율·회차는 모집공고문을 확인하세요.');
    notes.push('분양가는 주택형 최고 분양가 기준이에요. 실제 계약서 분양가·옵션이 다르면 다시 계산해야 해요.');
    if (loanTake > 0) notes.push('중도금 대출 승계는 은행·시행사 동의가 필요하고 매수인 대출 심사 결과에 따라 달라요.');
    return { assumed: !r0, ratio, price, opt, deposit, mid, midEach, paidN, paidMid, midCash, loanTake, midLeft, balance, premium,
      cashNow: deposit + premium + midCash, atMoveIn: balance + midLeft + loanTake, total: price + opt + premium, notes };
  }

  /* ---------- 인근 신축 비교 ---------- */
  function hav(a, b) { const t = x => x * Math.PI / 180, dLa = t(b[1] - a[1]), dLo = t(b[0] - a[0]); const h = Math.sin(dLa / 2) ** 2 + Math.cos(t(a[1])) * Math.cos(t(b[1])) * Math.sin(dLo / 2) ** 2; return Math.round(2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)))); }
  const ymdAdd = (s, months) => { const y = +s.slice(0, 4), m = +s.slice(4, 6), d = +s.slice(6, 8), t = y * 12 + (m - 1) + months, py = Math.floor(t / 12), pm = t % 12 + 1, last = new Date(Date.UTC(py, pm, 0)).getUTCDate(); return `${py}${String(pm).padStart(2, '0')}${String(Math.min(d, last)).padStart(2, '0')}`; };
  const nextDay = s => { const t = new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8) + 1)); return t.toISOString().slice(0, 10).replace(/-/g, ''); };
  /** 같은 구(또는 중심 좌표가 있으면 직선 radius m) 준공 maxAge년 이내 아파트의 같은 전용대 최근 months개월 매매 실거래 중간값·건수.
      D: { price, rent, xy } (단지 리포트와 같은 공개 파일) · q: { code, area, center [경도, 위도], radius(기본 2000), maxAge(기본 5), months(기본 12), end YYYYMMDD(없으면 파일 마지막 계약일) }
      직거래도 그대로 넣고 수(nx)를 함께 돌려줘요(대표 12/21 '모든 거래 그대로' — 화면이 'N건(직거래 M건 포함)'으로 밝힘). 해제 신고는 원자료에서 이미 빠짐. 준공 연도를 모르는 단지는 넣지 않고 noBuilt 로 셉니다. */
  function nearNew(D, q) {
    D = D || {}; q = q || {};
    const units = (D.price && D.price.units) || [], band = bandOf(+q.area);
    if (band < 0) return { err: 'area', msg: '전용면적이 없어 비교할 수 없어요.' };
    const radius = q.radius > 0 ? +q.radius : 2000, maxAge = q.maxAge > 0 ? +q.maxAge : 5, months = q.months > 0 ? +q.months : 12;
    const rentU = (D.rent && D.rent.units) || [], xyMap = (D.xy && D.xy.xy) || {};
    const byOf = u => { const r = rentU.find(x => x[0] === u[1] && x[1] === u[2] && x[2] === u[3] && String(x[3]) === String(u[8])) || rentU.find(x => x[0] === u[1] && x[1] === u[2] && String(x[3]) === String(u[8]) && x[11] && x[11].by); const e = r && r[11] && typeof r[11] === 'object' ? r[11] : {}; return e.by > 1900 ? +e.by : null; };
    let end = /^\d{8}$/.test(String(q.end || '')) ? String(q.end) : '';
    if (!end) units.forEach(u => (Array.isArray(u[11]) ? u[11] : []).forEach(t => { const d = String(t[0]); if (/^\d{8}$/.test(d) && d > end) end = d; }));
    if (!end) return { err: 'data', msg: '비교할 실거래 자료가 없어요.' };
    const from = nextDay(ymdAdd(end, -months)), minYear = +end.slice(0, 4) - maxAge;
    const useXy = Array.isArray(q.center) && q.center.length === 2;
    const list = [], all = [];
    let noBuilt = 0;
    for (const u of units) {
      if (q.code && u[0] !== q.code && !useXy) continue;
      if (bandOf(+u[4]) !== band) continue;
      const xy = xyMap[`${u[0]}|${u[1]}|${u[8]}`] || null;
      let dist = null;
      if (useXy) { if (!xy) continue; dist = hav(q.center, xy); if (dist > radius) continue; }
      const tr = (Array.isArray(u[11]) ? u[11] : []).filter(t => { const d = String(t[0]); return d >= from && d <= end && t[3] > 0 && t[1] > 0; });   // 직거래 포함(t[4] === 1 이면 직거래)
      if (!tr.length) continue;
      const by = byOf(u);
      if (!by) { noBuilt++; continue; }
      if (by < minYear) continue;
      list.push({ apt: u[2], dong: u[1], band: u[3], area: +u[4], built: by, dist, n: tr.length, nx: tr.filter(t => t[4] === 1).length, med: rnd(median(tr.map(t => t[3]))), ppa: rnd(median(tr.map(t => t[3] / t[1] * PY))) });
      tr.forEach(t => all.push(t));
    }
    list.sort((a, b) => b.n - a.n || a.apt.localeCompare(b.apt));
    return { scope: useXy ? `직선 ${radius >= 1000 ? radius / 1000 + 'km' : radius + 'm'} 안` : '같은 구', band: BAND_NAME[band], win: { from, to: end }, minYear, maxAge,
      n: all.length, nx: all.filter(t => t[4] === 1).length, med: rnd(median(all.map(t => t[3]))), ppa: rnd(median(all.map(t => t[3] / t[1] * PY))), list, noBuilt,
      basis: `준공 ${minYear}년 이후 아파트 · 전용 ${BAND_NAME[band]} · 직거래 포함${all.some(t => t[4] === 1) ? `(${all.filter(t => t[4] === 1).length}건)` : ''} · 3.3㎡당은 전용 기준` };
  }

  /* ---------- 브라우저에서 받기(기간에 필요한 연도 파일만) ---------- */
  const CACHE = {};
  function getJ(u) { if (!CACHE[u]) CACHE[u] = fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null).then(j => { if (!j) delete CACHE[u]; return j; }); return CACHE[u]; }
  /** { base(…/data/), code, nm, dong, from, to, kind } → { ix, cx, pj, rows } — 기간이 없으면 최근 거래 연도만 */
  async function load(q) {
    const B = q.base || ((root.JDJ_BASE && root.JDJ_BASE.DATA) ? root.JDJ_BASE.DATA + 'data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/');
    const ix = await getJ(`${B}silv/${q.code}/index.json`); if (!ix) return { err: 'data', msg: '분양권·입주권 거래 자료를 불러오지 못했어요.' };
    const cx = q.nm ? findComplex(ix, q.nm, q.dong) : null;
    const ys = yearsFor(ix, q.from, q.to, cx);
    const files = await Promise.all(ys.map(y => getJ(`${B}silv/${q.code}/${y}.json`)));
    const raw = [].concat(...files.filter(Boolean).map(f => f.rows || []));
    return { ix, cx, pj: cx && cx.pj ? (ix.pj || {})[cx.pj] || null : null, years: ys, missing: ys.filter((y, i) => !files[i]),
      rows: rowsOf(raw, { id: cx ? cx.id : null, kind: q.kind, since: q.from, until: q.to }) };
  }

  const API = { PY, DEFAULT_RATIO, BAND_NAME, bandOf, findComplex, yearsFor, rowsOf, summary, typeOf, premiumOf, payPlan, nearNew, load, median };
  if (typeof module === 'object' && module.exports) module.exports = API;
  if (typeof window !== 'undefined') window.JDJ_PRESALE = API;
})(typeof window !== 'undefined' ? window : this);
