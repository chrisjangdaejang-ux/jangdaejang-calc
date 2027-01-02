/* 집예보 '원룸·투룸' 계산 규칙 — 화면(oneroom/)·시험(tools/oneroom-core-test.js · tools/oneroom-e2e-test.js)이 같이 쓴다.
   대표 지시 2026-12-19 21:20 '1차 출시 전에 원룸·투룸 만들어'(engine #381).
   자료(모두 이미 공개 중인 jangdaejang-data 파일 — 새 유료 자료·손으로 적은 숫자 없음, 국토교통부 실거래 그대로):
     rent/v/{구}.json  빌라(연립·다세대) 전월세 · rent/o/{구}.json 오피스텔 전월세 — units 행 [0 동, 1 이름, 2 평형, 3 지번, …, 10 계약 목록]
                       계약 = [연월일, 전용, 층, 보증금, 월세, 0 신규·1 갱신·2 미기재, …] (assets/rent-core.js 설명)
     rent/d/{구}.json  단독·다가구 — 건물별 계약이 아니라 [동, 계약면적대, 3년 전세 수, 3년 월세 수, J(기준 rm), WD, WR(기준 m0), 계약면적 중앙]
                       묶음 자료뿐이라 위 계약 중간값에 섞지 않고 따로 보여 준다(계약면적대 경계가 33㎡·60㎡와 달라서).
     villa/h/{구}.json 빌라 매매 ta:{'동|지번|이름': [계약일, 전용, 층, 금액, 직거래 1/0]…} · offi/{구}.json 오피스텔 매매 units[].t [계약일, 전용, 층, 금액, 신고가, 직거래]
   크기 구분(방 개수는 실거래 신고 항목에 없어서 전용면적으로 나눈 대략적 구분):
     원룸 = 전용 33㎡(약 10평) 이하 · 투룸 = 전용 33㎡ 초과 60㎡(약 18평) 이하
   여기서는 고르기·중간값·사분위·단순 산수만 한다(추정·예측·점수 없음). 금액 단위: 만원. */
(function (root) {
  'use strict';
  const BANDS = [
    { id: '1', label: '원룸', min: 0, max: 33, desc: '전용 33㎡(약 10평) 이하' },
    { id: '2', label: '투룸', min: 33, max: 60, desc: '전용 33㎡ 초과 ~ 60㎡(약 18평) 이하' }
  ];
  /* 단독·다가구 계약면적대 → 가까운 크기(경계가 달라 '가까운'으로만 표시) */
  const D_BAND = { '1': '30㎡ 미만', '2': '30~50㎡' };
  const KL = { v: '빌라', o: '오피스텔', d: '단독·다가구' };
  const bandOf = id => BANDS.find(b => b.id === String(id)) || BANDS[0];
  /** 전용면적(㎡) → '1' 원룸 · '2' 투룸 · '' 그 밖(60㎡ 초과·값 없음) */
  function bandOfArea(a) { a = +a; if (!(a > 0)) return ''; if (a <= 33) return '1'; if (a <= 60) return '2'; return ''; }

  function ymAdd(ym, n) { const s = String(ym), t = +s.slice(0, 4) * 12 + (+s.slice(4, 6) - 1) + n; return String(Math.floor(t / 12)) + String(t % 12 + 1).padStart(2, '0'); }
  function monthsFrom(a, b) { const out = []; if (!a || !b) return out; for (let ym = String(a); ym <= String(b); ym = ymAdd(ym, 1)) out.push(ym); return out; }
  /** 분위수(선형 보간, 엑셀 PERCENTILE.INC 와 같음) */
  function q(sorted, p) {
    if (!sorted.length) return null; const h = (sorted.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (h - lo);
  }
  /** 숫자 목록 → {n, med, p25, p75, min, max} (값은 그대로 — 화면에서 반올림) */
  function dist(vals) {
    const s = vals.filter(v => isFinite(v)).sort((a, b) => a - b);
    if (!s.length) return { n: 0 };
    return { n: s.length, med: q(s, 0.5), p25: q(s, 0.25), p75: q(s, 0.75), min: s[0], max: s[s.length - 1] };
  }
  /** 기간 시작 연월일(숫자): 기준 달 to 에서 months 개월(그 달 포함) */
  const fromYmd = (to, months) => Number(ymAdd(to, -(months - 1)) + '01');
  /** to 달 마지막 날 다음(그 달까지만 셈) — 신고 중인 달을 빼려면 to 에 완결월을 넘김 */
  const toYmdEnd = to => Number(ymAdd(to, 1) + '01');
  /* 신고 끝난 달(완결월): assets/period-core.js 공용 규칙(지도·통계와 같은 정의) — 화면은 이 파일보다 먼저 실음 */
  const PC = (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? require('./period-core.js') : root.JDJ_PERIOD;
  /** 자료 끝 달 → 신고 끝난 마지막 달(거래량 비교용 — 시세는 아래 날짜 창) */
  const closedTo = to => PC ? PC.closedMonth(to) : ymAdd(to, -1);
  /** 시세 기간(대표 2026-12-20 08:02 '통계가 있는 날짜로'): 자료가 덮는 마지막 계약일(= min(자료 끝 달 말일, 자료를 받은 날))까지 최근 12개월, 날짜 단위.
      files = 이 시세에 쓰는 파일들(to 'YYYYMM', last 'YYYYMMDD' 있으면 그날까지 — 엔진이 이번 달 계약까지 실을 때), got = 자료를 받은 날('2026-12-19…'). 파일마다 끝이 다르면 가장 이른 끝(모든 파일이 같은 기간을 덮도록)
      → { from:'YYYYMMDD', to:'YYYYMMDD', got:'YYYYMMDD' } | null */
  function priceWindow(files, got, months) {
    if (!PC) return null;
    const ends = (files || []).filter(f => f && /^\d{6}$/.test(String(f.to))).map(f => PC.coverEnd(f.to, got, f.last)).filter(Boolean).sort();
    if (!ends.length) return null;
    const w = PC.priceWin(ends[0], months || 12); if (!w) return null;
    w.got = PC.ymdOf(got); return w;
  }
  /** 시세 창 → 계산 범위 [lo, hi) — win 이 {from,to}(날짜)면 그대로, 'YYYYMM' 이면 그 달까지 months 개월(예전 방식) */
  function range(to, months) {
    if (to && typeof to === 'object') return { lo: +to.from, hi: PC ? +PC.dayAdd(String(to.to), 1) : +to.to + 1, from: String(to.from), to: String(to.to) };
    months = months || 12; return { lo: fromYmd(to, months), hi: toYmdEnd(to), from: ymAdd(to, -(months - 1)), to: String(to) };
  }

  /** 동 이름 견주기(trade-list dongIs 한 곳 — '애월읍'은 그 안의 리를 모두). 그 파일을 쓰지 않는 화면은 목록에서 고른 이름 그대로 */
  const sameD = (d, w) => { const T = (root.JDJ_TLIST || (typeof require === 'function' ? (() => { try { return require('./trade-list.js'); } catch (e) { return null; } })() : null)); return T && T.dongIs ? T.dongIs(d, w) : d === w; };
  /** 전월세 계약 모으기 — files {v, o}(rent/v·rent/o 파일, 없으면 null), o {band, dong, to, months(기본 36 = 자료 창 전체)}
      → 최신순 [{k, dong, name, jibun, ymd, area, floor, dep, rent, ct(0 신규·1 갱신·2 미기재)}] */
  function rentDeals(files, o) {
    o = o || {}; const out = [], band = String(o.band || '1'), lo = o.to ? fromYmd(o.to, o.months || 36) : 0;
    ['v', 'o'].forEach(k => {
      const f = files && files[k]; if (!f || !Array.isArray(f.units)) return;
      for (const u of f.units) {
        if (o.dong && !sameD(u[0], o.dong)) continue;
        for (const t of (Array.isArray(u[10]) ? u[10] : [])) {
          if (!(t[0] >= lo) || bandOfArea(t[1]) !== band || !(t[3] >= 0)) continue;
          out.push({ k, dong: u[0], name: u[1], jibun: u[3], ymd: t[0], area: t[1], floor: t[2], dep: +t[3] || 0, rent: +t[4] || 0, ct: t[5] });
        }
      }
    });
    return out.sort((a, b) => b.ymd - a.ymd || b.dep - a.dep);
  }
  /** 시세 계산에 쓰는 계약: 갱신(ct 1)은 법정 5% 상한 때문에 새로 구하는 집 시세와 달라 뺀다 */
  const isNew = d => d.ct !== 1;
  /** 기간 안 신규·미기재 계약 → {wolse:{n, dep, rent}, jeonse:{n, dep}, renew(뺀 갱신 수), from, to}
      to = 날짜 창 {from,to}(priceWindow — 화면이 씀, from·to 는 'YYYYMMDD') 또는 'YYYYMM'(그 달까지 months 개월, from·to 는 'YYYYMM') */
  function rentStats(deals, to, months) {
    const R0 = range(to, months), lo = R0.lo, hi = R0.hi, w = [], j = []; let renew = 0;
    for (const d of deals) {
      if (d.ymd < lo || d.ymd >= hi) continue;
      if (!isNew(d)) { renew++; continue; }
      if (d.rent > 0) w.push(d); else if (d.dep > 0) j.push(d);
    }
    return { wolse: { n: w.length, dep: dist(w.map(d => d.dep)), rent: dist(w.map(d => d.rent)) }, jeonse: { n: j.length, dep: dist(j.map(d => d.dep)) },
      renew, from: R0.from, to: R0.to, byKind: ['v', 'o'].map(k => ({ k, w: dist(w.filter(d => d.k === k).map(d => d.rent)), wd: dist(w.filter(d => d.k === k).map(d => d.dep)), j: dist(j.filter(d => d.k === k).map(d => d.dep)) })) };
  }
  /** 월별 추이 — 그 달까지 3개월(신규·미기재) 계약의 중간값. 3건 미만인 달은 null(점 안 찍음)
      → {months, rent:[…], jeon:[…], nr:[…], nj:[…]} */
  function monthly(deals, m0, to, minN) {
    minN = minN || 3; const months = monthsFrom(m0, to), idx = new Map(months.map((m, i) => [m, i]));
    const W = months.map(() => []), J = months.map(() => []);
    for (const d of deals) {
      if (!isNew(d)) continue; const i = idx.get(String(d.ymd).slice(0, 6)); if (i == null) continue;
      if (d.rent > 0) W[i].push(d.rent); else if (d.dep > 0) J[i].push(d.dep);
    }
    const roll = A => months.map((_, i) => [].concat(A[i] || [], A[i - 1] || [], A[i - 2] || []));
    const rw = roll(W), rj = roll(J);
    const med = a => a.length >= minN ? q([...a].sort((x, y) => x - y), 0.5) : null;
    return { months, rent: rw.map(med), jeon: rj.map(med), nr: rw.map(a => a.length), nj: rj.map(a => a.length) };
  }
  /** 전월세 전환율(연 %) = 월세 × 12 ÷ (전세 − 월세 보증금) × 100 — 계산이 안 되면 null */
  function convRate(jeon, wDep, wRent) {
    jeon = +jeon || 0; wDep = +wDep || 0; wRent = +wRent || 0;
    if (!(jeon > wDep) || !(wRent > 0)) return null;
    return Math.round(wRent * 12 / (jeon - wDep) * 1000) / 10;
  }
  /** 매매 모으기 — vh(villa/h 파일)·of(offi 파일) → 최신순 [{k, dong, name, jibun, ymd, area, floor, amt, direct}] */
  function saleDeals(vh, of, o) {
    o = o || {}; const out = [], band = String(o.band || '1'), lo = o.to ? fromYmd(o.to, o.months || 36) : 0;
    if (vh && vh.ta) for (const key of Object.keys(vh.ta)) {
      const p = key.split('|'); if (o.dong && !sameD(p[0], o.dong)) continue;
      for (const t of vh.ta[key] || []) if (t[0] >= lo && bandOfArea(t[1]) === band && t[3] > 0)
        out.push({ k: 'v', dong: p[0], jibun: p[1], name: p.slice(2).join('|'), ymd: t[0], area: t[1], floor: t[2], amt: t[3], direct: t[4] === 1 });
    }
    if (of && Array.isArray(of.units)) for (const u of of.units) {
      if (o.dong && !sameD(u.d, o.dong)) continue;
      for (const t of u.t || []) if (t[0] >= lo && bandOfArea(t[1]) === band && t[3] > 0)
        out.push({ k: 'o', dong: u.d, jibun: u.j, name: u.n, ymd: t[0], area: t[1], floor: t[2], amt: t[3], direct: t[5] === 1 });
    }
    return out.sort((a, b) => b.ymd - a.ymd || b.amt - a.amt);
  }
  /** 기간 안 매매(직거래 포함 — 대표 12/21 '모든 거래 그대로', 수는 direct 로 따로) → {n, amt, direct} — to 는 rentStats 와 같음(날짜 창 또는 'YYYYMM') */
  function saleStats(deals, to, months) {
    const R0 = range(to, months), s = deals.filter(d => d.ymd >= R0.lo && d.ymd < R0.hi);
    return { n: s.length, amt: dist(s.map(d => d.amt)), direct: s.filter(d => d.direct).length, from: R0.from, to: R0.to };
  }
  /** 단독·다가구(rent/d 파일) — 크기에 가까운 계약면적대 행: 동마다 최근 값 [{dong, area, nj, nw, j:{v, at}, wd:{v, at}, wr:{v, at}}]
      값은 엔진이 만든 '그 달까지 3개월 계약 중간값'을 그대로 읽기만(여러 동을 다시 평균 내지 않음) */
  function houseRows(f, band, dong) {
    const want = D_BAND[String(band)] || ''; if (!f || !Array.isArray(f.units) || !want) return [];
    const last = (a, base) => {
      if (!Array.isArray(a) || a.length < 2) return null;
      for (let k = a.length - 1; k >= 1; k--) if (a[k] > 0) return { v: a[k], at: ymAdd(base, a[0] + k - 1) };
      return null;
    };
    return f.units.filter(u => u[1] === want && (!dong || sameD(u[0], dong))).map(u => ({ dong: u[0], area: u[7], nj: u[2], nw: u[3],
      j: last(u[4], f.rm), wd: last(u[5], f.m0), wr: last(u[6], f.m0) })).sort((a, b) => (b.nj + b.nw) - (a.nj + a.nw));
  }
  /** 동 목록(빌라·오피스텔·단독 파일 합침, 가나다순) */
  function dongs(files) {
    const s = new Set();
    ['v', 'o'].forEach(k => { const f = files && files[k]; if (f && Array.isArray(f.units)) f.units.forEach(u => u[0] && s.add(u[0])); });
    if (files && files.d && Array.isArray(files.d.units)) files.d.units.forEach(u => u[0] && s.add(u[0]));
    return [...s].sort((a, b) => a.localeCompare(b, 'ko'));
  }
  /** 만원 → '1억 2,000만 원' · '500만 원' */
  function won(man) {
    man = Math.round(+man || 0); const e = Math.floor(man / 10000), r = man % 10000;
    if (!man) return '0원';
    return (e ? e.toLocaleString('ko-KR') + '억' : '') + (r ? (e ? ' ' : '') + r.toLocaleString('ko-KR') + '만' : '') + ' 원';
  }
  const ymKo = ym => ym ? `${String(ym).slice(0, 4)}년 ${parseInt(String(ym).slice(4, 6), 10)}월` : '';
  const ymdDot = ymd => { const s = String(ymd); return `${s.slice(2, 4)}.${s.slice(4, 6)}` + (s.length >= 8 && s.slice(6, 8) !== '00' ? '.' + s.slice(6, 8) : ''); };

  const API = { closedTo, priceWindow, BANDS, D_BAND, KL, bandOf, bandOfArea, ymAdd, monthsFrom, q, dist, rentDeals, isNew, rentStats, monthly, convRate, saleDeals, saleStats, houseRows, dongs, won, ymKo, ymdDot };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ONEROOM = API;
})(typeof window !== 'undefined' ? window : this);
