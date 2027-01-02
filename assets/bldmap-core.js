/* 상가·건물·땅 실거래 지도(map/?k=bld · ?k=land) 계산 규칙 — 화면(assets/bldmap.js)과 검사(tools/bldmap-test.js)가 같이 쓴다.
   자료: jangdaejang-data data/bmap/index.json, bmap/{구}.json (엔진 scripts/bldmap.py — 최근 5년, 지번 없음)
     c 구분상가·사무실 줄 [동, 계약일, 용도, 용도지역, 전용㎡, 층, 금액(만원), 표시(1 직거래·2 지분·4 공장·창고 자료)]
     b 통건물 줄         [동, 계약일, 용도, 용도지역, 연면적㎡, 대지㎡, 금액, 표시(, 추정 위치 번호)]
     e 추정 위치 [경도, 위도, 등급, p|m] · dc 동 가운데 대신 값 · l 땅 묶음 {e:{읍·면·동: [1·3·5년 거래, 1·3·5년 지분거래, {지목: [건수, 25%, 가운데, 75%]}]}}
   위치 원칙(대표 2027-01-02): 지번은 이 자료에 없고 되살리지 않는다. 자리를 모르는 거래를 지도에 늘어놓지 않는다 — 동 하나의 '동 묶음' 점과 그 동의 거래 목록으로만.
     구분상가 가운데 국토교통부가 지번을 공개했고(comm) 그 지번의 자리가 이미 공개된 것만 그 지번 근처에 찍는다(place). 통건물 추정 위치(공개 건축물대장 대조, 약 100m)는 그 점에 둔다.
   window.JDJ_BMAPC */
(function (root) {
  'use strict';
  const PY = 3.305785;
  const TYPES = {
    c: { id: 'c', name: '구분상가·사무실', short: '구분상가', color: '#7B3FC4', area: '전용' },
    g: { id: 'g', name: '통건물', short: '통건물', color: '#1F4E8C', area: '연면적' },
    l: { id: 'l', name: '땅', short: '땅', color: '#2E7D4F', area: '토지' }
  };
  /* 용도(원자료 건물 주용도) → 거르기 묶음 */
  const USES = [{ id: '', t: '모든 용도' }, { id: 'n', t: '근린생활' }, { id: 'o', t: '업무' }, { id: 's', t: '판매' }, { id: 'h', t: '숙박' }, { id: 'f', t: '공장·창고' }, { id: 'x', t: '그 밖' }];
  /* 공장·창고 = 국토교통부 '공장 및 창고 등 매매' 자료에서 온 거래(엔진 표시 비트 4) — 지식산업센터·창고·자동차 관련 시설 등 */
  const isInd = d => !!(d && (+d.flag & 4));
  function useGroup(u) {
    if (u && typeof u === 'object') return isInd(u) ? 'f' : useGroup(u.use);
    u = String(u || '');
    if (/근린생활/.test(u)) return 'n';
    if (/업무/.test(u)) return 'o';
    if (/판매/.test(u)) return 's';
    if (/숙박/.test(u)) return 'h';
    return 'x';
  }
  /** 말풍선 위 작은 이름표(용도 줄임) — 근린·업무·판매·숙박, 그 밖은 구분상가 '상가' · 통건물 '기타' */
  const useTag = d => isInd(d) ? (/창고/.test(d.use || '') ? '창고' : /공장/.test(d.use || '') ? '공장' : '공장 등')
    : ({ n: '근린', o: '업무', s: '판매', h: '숙박' })[useGroup(d.use)] || (d.k === 'c' ? '상가' : '기타');
  /** 계약일 → 'YY.MM' (말풍선 아래 줄) */
  const ymShort = v => { const s = String(v || ''); return s.length >= 6 ? s.slice(2, 4) + '.' + s.slice(4, 6) : ''; };
  const YEARS = [1, 3, 5];
  /* 금액 범위(만원) — 총액 기준 */
  const PRICES = [{ id: '', t: '모든 금액' }, { id: 'p1', t: '3억 이하', lo: 0, hi: 30000 }, { id: 'p2', t: '3억~10억', lo: 30000, hi: 100000 },
    { id: 'p3', t: '10억~30억', lo: 100000, hi: 300000 }, { id: 'p4', t: '30억~100억', lo: 300000, hi: 1000000 }, { id: 'p5', t: '100억 넘게', lo: 1000000, hi: Infinity }];
  /* 면적 범위(㎡) — 구분상가 = 전용, 통건물 = 고른 기준(대지·연면적) */
  const AREAS = [{ id: '', t: '모든 면적' }, { id: 'a1', t: '50㎡ 이하', lo: 0, hi: 50 }, { id: 'a2', t: '50~165㎡', lo: 50, hi: 165 },
    { id: 'a3', t: '165~330㎡', lo: 165, hi: 330 }, { id: 'a4', t: '330~1,000㎡', lo: 330, hi: 1000 }, { id: 'a5', t: '1,000㎡ 넘게', lo: 1000, hi: Infinity }];

  const ymd = v => String(v || '');
  const fmtDate = v => { const s = ymd(v); return s.length === 8 ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}` : s; };
  const ymAdd = (ym, n) => { let y = +String(ym).slice(0, 4), m = +String(ym).slice(4, 6) + n; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return '' + y + String(m).padStart(2, '0'); };
  /** 기간 시작(계약일 YYYYMMDD 숫자) — 자료 끝 달 to 포함 최근 y년 */
  const since = (to, y) => +(ymAdd(to, -(12 * y - 1)) + '00');
  function median(a) {
    const s = a.filter(v => v != null && isFinite(v)).sort((x, y) => x - y), n = s.length;
    if (!n) return null; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2;
  }

  /** 구 파일 → 거래 목록(화면에서 쓰기 좋은 꼴). 지번은 원래 없음 */
  function decode(doc) {
    if (!doc) return [];
    const D = doc.d || [], U = doc.u || [], Z = doc.z || [], E = doc.e || [], out = [];
    (doc.c || []).forEach((r, i) => out.push({ id: 'c' + i, k: 'c', dong: D[r[0]] || '', date: r[1], use: U[r[2]] || '', zone: Z[r[3]] || '', area: r[4], land: null, floor: r[5], amt: r[6], flag: r[7] || 0, est: null }));
    (doc.b || []).forEach((r, i) => { const e = r.length > 8 ? E[r[8]] : null;
      out.push({ id: 'g' + i, k: 'g', dong: D[r[0]] || '', date: r[1], use: U[r[2]] || '', zone: Z[r[3]] || '', area: r[4], land: r[5], floor: null, amt: r[6], flag: r[7] || 0,
        est: e ? { lng: e[0], lat: e[1], grade: e[2], src: e[3] } : null }); });
    return out;
  }
  /** 단가(만원/㎡ 또는 만원/3.3㎡). unit 'm'|'p', basis 'l' 대지 | 'b' 연면적(통건물만) — 계산할 수 없으면 null */
  function unitPrice(d, unit, basis) {
    let a = d.k === 'g' ? (basis === 'b' ? d.area : d.land) : d.area;
    if (!(a > 0) || !(d.amt > 0)) return null;
    const v = d.amt / a; return unit === 'p' ? v * PY : v;
  }
  /** 면적 거르기 기준 값 */
  const areaOf = (d, basis) => d.k === 'g' ? (basis === 'b' ? d.area : d.land) : d.area;
  /** F = {types:{c,g}, years, price, area, use, basis, to} */
  function filter(list, F) {
    const t0 = since(F.to, F.years || 5), pr = PRICES.find(p => p.id === F.price) || PRICES[0], ar = AREAS.find(a => a.id === F.area) || AREAS[0];
    return list.filter(d => {
      if (F.types && !F.types[d.k]) return false;
      if (d.date < t0) return false;
      if (pr.id && !(d.amt > pr.lo && d.amt <= pr.hi)) return false;
      if (ar.id) { const a = areaOf(d, F.basis); if (!(a > ar.lo && a <= ar.hi)) return false; }
      if (F.use && useGroup(d) !== F.use) return false;
      if (F.xi && F.use !== 'f' && isInd(d)) return false;   // xi: 공장·창고 자료 줄 빼기(지도 '구분상가'·'통건물' 칩에서 넘어올 때 — 같은 종류 조건 유지, 12/26 #797 QA)
      return true;
    });
  }
  /** 시세에 쓰는 거래 = 지분 거래가 아닌 것(직거래 포함 — 대표 12/21 '모든 거래 그대로', 상가·건물 탭과 같은 기준) */
  const plain = d => !(d.flag & 2);

  /* ---------- 글자 ---------- */
  /** 만원 → 지도 말풍선용 짧은 금액: 125000 → '12.5억', 9500 → '9,500만' */
  function shortWon(man) {
    man = Math.round(+man || 0);
    if (man >= 10000) { const e = man / 10000; return (e >= 100 ? Math.round(e).toLocaleString('ko-KR') : (Math.round(e * 10) / 10).toString()) + '억'; }
    return man.toLocaleString('ko-KR') + '만';
  }
  /** 만원 → '12억 3,400만 원' */
  function won(man) {
    man = Math.round(+man || 0); const e = Math.floor(man / 10000), r = man % 10000;
    return man ? (e ? e.toLocaleString('ko-KR') + '억' : '') + (r ? (e ? ' ' : '') + r.toLocaleString('ko-KR') + '만' : '') + ' 원' : '0원';
  }
  /** 말풍선 값: mode 't' 총액 · 'm' ㎡당 · 'p' 평당 */
  function label(d, mode, basis) {
    if (mode === 't') return shortWon(d.amt);
    const v = unitPrice(d, mode, basis); return v == null ? '-' : shortWon(v);
  }
  const modeName = (mode, basis, k) => mode === 't' ? '총액' : (k === 'g' ? (basis === 'b' ? '연면적 ' : '대지 ') : '') + (mode === 'p' ? '3.3㎡당' : '㎡당');
  const flagText = f => [f & 1 ? '직거래' : '', f & 2 ? '지분 거래' : ''].filter(Boolean).join(' · ');
  const areaText = d => d.k === 'g' ? `연면적 ${fmtArea(d.area)}${d.land ? ` · 대지 ${fmtArea(d.land)}` : ''}` : `전용 ${fmtArea(d.area)}`;
  function fmtArea(a) { return a == null ? '-' : (Math.round(a * 10) / 10).toLocaleString('ko-KR') + '㎡'; }

  /* ---------- 묶기 ---------- */
  /** 동별 묶음: [{dong, n, nk:{c,g}, med(단가 가운데 — 직거래 포함·지분 제외), tmed(총액 가운데), last, list}] — 거래 많은 순 */
  function byDong(list, mode, basis) {
    const M = new Map();
    list.forEach(d => { let o = M.get(d.dong); if (!o) M.set(d.dong, o = { dong: d.dong, n: 0, nk: { c: 0, g: 0 }, list: [], last: 0 }); o.n++; o.nk[d.k]++; o.list.push(d); if (d.date > o.last) o.last = d.date; });
    const out = [...M.values()];
    out.forEach(o => { o.list.sort((a, b) => b.date - a.date || b.amt - a.amt); o.med = stat(o.list, mode, basis); });
    return out.sort((a, b) => b.n - a.n || (a.dong < b.dong ? -1 : 1));
  }
  /** 가운데값(말풍선·카드): 총액이면 총액 가운데, 단가면 단가 가운데 — 직거래 포함, 지분 거래는 뺌. 3건 미만이면 null(한두 건 값이 그대로 드러나 대표값으로 쓰기 어려움) */
  /* 지분 거래를 면적당 값에 넣을지(대표 12/26 08:18 '지분 거래를 왜 제외하지?') — 국토교통부 원자료 표본(64개 시·군·구, 2024~)으로 확인:
     · 토지·통건물 대지면적: 지분 거래 면적이 '산 몫의 면적'(같은 동·종류 일반 거래 면적의 0.32·0.37배, ㎡당 값은 0.92·0.97배) → 넣음
     · 구분상가 전용면적·통건물 연면적: 호실·건물 전체 면적이 그대로 와서(면적 0.71·0.63배, ㎡당 값 0.62·0.56배) → 빼요
     총액 가운데값은 어느 종류든 지분 거래를 빼요(일부 지분 값이라). trade-list.js SHARE_UNIT 과 같은 규칙(시험이 둘을 맞춰 봐요) */
  const shareInUnit = (k, basis) => k === 'g' && basis !== 'b';
  /** 가운데값에 쓰는 거래: mode 't' 총액 = 지분 뺌 · 면적당 = 지분은 산 몫 면적일 때만 */
  function unitRows(list, mode, basis) {
    return (list || []).filter(d => mode === 't' ? plain(d) && d.amt > 0 : unitPrice(d, mode, basis) != null && (plain(d) || shareInUnit(d.k, basis)));
  }
  function stat(list, mode, basis) {
    const ok = unitRows(list, mode, basis).map(d => mode === 't' ? d.amt : unitPrice(d, mode, basis));
    return ok.length >= 3 ? median(ok) : null;
  }
  /** 가운데값 건수 안내: 5건 미만이면 '○건 기준이라 참고용' */
  const fewNote = n => n > 0 && n < 5 ? `${n}건 기준이라 참고용이에요` : '';

  /* ---------- 시세 기간 하나 규칙(12/26 메인 결정 — 상가·통건물도 다른 화면과 같게) ----------
     '시세' = 시·군·구 마지막 계약일부터 3개월(거래 목록 trade-list periodFrom 과 같은 날짜 계산: 끝 날 포함 N개월 전 다음 날부터).
     3개월 동안 가운데값에 쓴 거래가 5건 미만이면 '최근 1년' 값을 이름 붙여 보여 주고, 3년은 흐름(건수·그래프)에만 써요.
     지도 동 말풍선·동 카드·구분상가 건물(comm-bldg)·내 비서 comm_price 가 모두 이 함수 하나를 써요(시험 tools/comm-recent-test.js). */
  const RECENT_MIN = 5;
  function periodFrom(to, months) {
    const t = String(to || '').replace(/\D/g, '').slice(0, 8); if (t.length < 8) return '';
    const y = +t.slice(0, 4), m = +t.slice(4, 6) - 1, d = +t.slice(6) || 1, eom = new Date(Date.UTC(y, m + 1, 0)).getUTCDate() === d;
    const st = new Date(Date.UTC(y, m - months, 1)), last = new Date(Date.UTC(st.getUTCFullYear(), st.getUTCMonth() + 1, 0)).getUTCDate();
    st.setUTCDate((eom ? last : Math.min(d, last)) + 1);
    return String(st.getUTCFullYear()) + String(st.getUTCMonth() + 1).padStart(2, '0') + String(st.getUTCDate()).padStart(2, '0');
  }
  /** 시·군·구 마지막 계약일(YYYYMMDD 숫자) — 이번 달 이어 붙인 toDay, 구 파일 모든 상가·건물 거래 중 가장 늦은 날 중 큰 값 */
  function lastDay(doc, deals) {
    let m = /^\d{8}$/.test(String((doc && doc.toDay) || '')) ? +doc.toDay : 0;
    for (const d of deals || (doc ? decode(doc) : [])) if (d && +d.date > m) m = +d.date;
    return m;
  }
  /** 한 기간 값 {months, from, to, n(가운데값에 쓴 건수), cnt(그 기간 전체 거래), v(가운데값 | null — 3건부터)} */
  function periodStat(list, end, months, mode, basis) {
    const fr = +periodFrom(end, months) || 0, e = +end || 0, L = (list || []).filter(d => +d.date >= fr && (!e || +d.date <= e));
    return { months, from: fr ? String(fr) : '', to: e ? String(e) : '', n: unitRows(L, mode, basis).length, cnt: L.length, v: stat(L, mode, basis) };
  }
  /** 대표 시세: {lead(m3 | y1 | null), m3, y1, label('최근 3개월'|'최근 1년'|''), why} — 3개월이 5건 이상이면 3개월, 아니면 1년(값이 있을 때), 둘 다 없으면 null */
  /* 대표값 공용 계산(assets/rep-core.js JDJ_REP — 지도·거래 목록·AI 같은 함수, 메인 12/27): 있으면 그 pick 으로 고르고, 없으면(예전 화면) 아래 예전 계산 */
  const REP = () => root.JDJ_REP || (typeof require === 'function' ? (() => { try { return require('./rep-core.js'); } catch (e) { return null; } })() : null);
  function recent(list, end, mode, basis) {
    mode = mode || 'p'; basis = basis || 'l';
    const R = REP(), win = R && R.pick && end ? R.window(String(end)) : null;
    if (win) {
      const val = d => unitRows([d], mode, basis).length ? (mode === 't' ? d.amt : unitPrice(d, mode, basis)) : null;
      const p = R.pick(list || [], win, { val, amtOk: d => plain(d) && d.amt > 0, min: RECENT_MIN, minV: 3 });   // 가운데값은 3건부터(예전 stat 과 같음)
      const cv = x => ({ months: x.m, from: x.from, to: x.to, n: x.n, cnt: x.cnt, v: x.v }), m3 = cv(p.m3), y1 = cv(p.y1), lead = p.lead ? (p.lead.m === 3 ? m3 : y1) : null;
      return { lead, m3, y1, label: lead ? periodName(lead.months) : '', why: p.why };
    }
    const m3 = periodStat(list, end, 3, mode, basis), y1 = periodStat(list, end, 12, mode, basis);
    const lead = m3.v != null && m3.n >= RECENT_MIN ? m3 : y1.v != null ? y1 : null;
    return { lead, m3, y1, label: lead ? periodName(lead.months) : '', why: lead && lead !== m3 ? `최근 3개월은 ${m3.n ? '거래 ' + m3.n + '건뿐이라' : m3.cnt ? '값을 낼 거래가 없어(지분 거래 등 ' + m3.cnt + '건 빼고)' : '거래가 없어'} 최근 1년 값이에요` : '' };
  }
  /** 거르기 지도(map/?k=bld) '최근 3개월(적으면 1년)' 기간: 동마다 recent 로 3개월 | 1년을 골라 그 기간 거래만 → {deals, per: Map(동 → recent 결과), end}
      deals = 이미 금액·면적·용도·종류로 거른 거래(2년 안이면 충분), mode·basis = 말풍선 값 기준(S.lb·S.bs) */
  function recentDeals(deals, end, mode, basis) {
    const by = new Map(), out = [], per = new Map(), f12 = +periodFrom(end, 12) || 0;
    for (const d of deals || []) { if (+d.date < f12 || +d.date > +end) continue; (by.get(d.dong) || by.set(d.dong, []).get(d.dong)).push(d); }
    for (const [dong, L] of by) { const r = recent(L, end, mode === 't' ? 't' : mode, basis); per.set(dong, r);
      const P = r.lead && r.lead.months === 3 ? r.lead : r.y1; for (const d of L) if (+d.date >= +P.from) out.push(d); }
    return { deals: out, per, end };
  }
  /* ---------- 토지 시세(기간 하나 규칙 — 12/26) ----------
     자료: 공개 원자료 tx/land/{구}/{연도}.json.gz 거래 한 건씩(trade-list loadTx('land') → {date, dong('읍·면 리'까지), jibun(국토교통부가 가린 그대로 — 쓰지 않음), sub 지목, area 거래 면적(지분이면 산 몫), amt 만원, share, direct}).
     3.3㎡당 = 금액 ÷ 면적 × 3.305785(만원) — 지분 거래도 산 몫 면적이라 넣어요(엔진 land_feed pjv 2·통건물 대지와 같은 규칙). 지도 땅 카드·말풍선·내 비서 토지 순위가 이 함수만 써요 */
  const landDeal = r => ({ k: 'g', date: +String(r.date).replace(/\D/g, '').slice(0, 8), dong: String(r.dong || '').split(' ')[0], ri: String(r.dong || '').split(' ').slice(1).join(' '), jimok: r.sub || '', area: +r.area || 0, land: +r.area || 0, amt: +r.amt || 0, flag: (r.direct ? 1 : 0) | (r.share ? 2 : 0) });
  /** 토지 원자료 줄 → 시·군·구 마지막 계약일(YYYYMMDD 숫자) */
  function landLastDay(rows) { let m = 0; for (const r of rows || []) { const d = +String((r && r.date) || '').replace(/\D/g, '').slice(0, 8); if (d > m) m = d; } return m; }
  /** 토지 원자료 줄 → 읍·면·동(·지목)별 대표 3.3㎡당 — {end, rows:[{dong, jimok, lead, m3, y1, label, why, v(만원/3.3㎡ | null), n}]} (값 큰 순, 값 없는 곳은 뒤)
      opt.dong · opt.jimok 으로 좁힘, opt.byJimok 이면 동 × 지목마다, 아니면 동마다(모든 지목) */
  function landRecent(rows, opt) {
    opt = opt || {}; const end = opt.end || landLastDay(rows), f12 = +periodFrom(end, 12) || 0, G = new Map();
    for (const r of rows || []) { const d = landDeal(r); if (!d.date || d.date < f12 || d.date > end || !(d.area > 0) || !(d.amt > 0)) continue;
      if (opt.dong && d.dong !== opt.dong) continue; if (opt.jimok && d.jimok !== opt.jimok) continue;
      const k = d.dong + (opt.byJimok ? '|' + d.jimok : ''); (G.get(k) || G.set(k, []).get(k)).push(d); }
    const out = [];
    for (const [k, L] of G) { const [dong, jm] = k.split('|'), r = recent(L, end, 'p', 'l');
      out.push({ dong, jimok: opt.byJimok ? jm : (opt.jimok || ''), lead: r.lead, m3: r.m3, y1: r.y1, label: r.label, why: r.why, v: r.lead ? r.lead.v : null, n: r.lead ? r.lead.n : r.y1.n }); }
    out.sort((a, b) => (b.v == null ? -1 : b.v) - (a.v == null ? -1 : a.v) || b.n - a.n);
    return { end, rows: out };
  }
  const periodName = mo => mo === 3 ? '최근 3개월' : mo === 12 ? '최근 1년' : mo === 36 ? '최근 3년' : `최근 ${mo}개월`;
  /** 기간 글자 '2026.09.26~2026.12.25 계약' */
  const periodSpan = p => p && p.from && p.to ? `${fmtDate(+p.from)}~${fmtDate(+p.to)} 계약` : '';
  /** 같은 동 가운데 둘레 자리(해바라기 꼴, 겹치지 않게) — i번째/n개, 반지름은 거래 수에 따라 120~450m. 같은 입력이면 늘 같은 자리 */
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
  function ring(c, key, i, n, rMax) {
    const R = rMax || Math.min(450, 120 + 28 * Math.sqrt(n)), a = i * 2.399963 + hash(key) * 6.283185, r = R * Math.sqrt((i + 0.6) / (n + 0.6));
    const dLat = r * Math.cos(a) / 111320, dLng = r * Math.sin(a) / (111320 * Math.cos(c.lat * Math.PI / 180));
    return { lat: c.lat + dLat, lng: c.lng + dLng };
  }
  /** 동 가운데: ① 공동주택 동 가운데 점(assets/dong/{시·도}.json) ② 구 파일 dc(행정동 경계 가운데·추정 위치 가운데) ③ 없으면 null(구 가운데 둘레) */
  function dongCenter(g, dong, rows, dc) {
    const f = String(dong || '').split(' ')[0], a = rows && rows[g + '|' + f];
    if (Array.isArray(a)) return { lng: a[0], lat: a[1], src: 'apt' };
    const b = dc && dc[dong];
    if (Array.isArray(b)) return { lng: b[0], lat: b[1], src: b[2] === 'e' ? 'est' : 'adm' };
    return null;
  }

  /** 단가 분포 점 그림(SVG 글자): 가로 = 계약일, 세로 = 단가 — 거래 한 점씩, 색 = 종류. 직거래 포함, 지분 거래는 뺌. 점이 3개보다 적으면 '' */
  function scatter(list, mode, basis, W, H) {
    W = W || 340; H = H || 170;
    const pts = list.filter(plain).map(d => ({ d, v: unitPrice(d, mode === 't' ? 'm' : mode, basis) })).filter(o => o.v != null);
    if (pts.length < 3) return '';
    const tx = v => { const s = String(v); return +s.slice(0, 4) + (+s.slice(4, 6) - 1) / 12 + (+s.slice(6, 8) || 1) / 365; };
    const xs = pts.map(o => tx(o.d.date)), vs = pts.map(o => o.v).sort((a, b) => a - b);
    const x0 = Math.min(...xs), x1 = Math.max(...xs, x0 + 0.5), hi = vs[Math.min(vs.length - 1, Math.floor(vs.length * 0.97))] * 1.08 || 1;
    const L = 44, B = 20, px = x => L + (x - x0) / (x1 - x0) * (W - L - 8), py = v => 6 + (1 - Math.min(v, hi) / hi) * (H - B - 6);
    let g = '';
    [0, 0.5, 1].forEach(f => { const v = hi * f, y = py(v); g += `<line x1="${L}" x2="${W - 4}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#E5E8EB"/><text x="${L - 4}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#6B7684">${shortWon(v)}</text>`; });
    for (let y = Math.ceil(x0); y <= Math.floor(x1); y++) g += `<text x="${px(y).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="10.5" fill="#6B7684">${String(y).slice(2)}년</text>`;
    pts.forEach((o, i) => { g += `<circle cx="${px(xs[i]).toFixed(1)}" cy="${py(o.v).toFixed(1)}" r="3.6" fill="${TYPES[o.d.k].color}" fill-opacity=".75"${o.v > hi ? ' stroke="#191F28"' : ''}/>`; });
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="거래 ${pts.length}건의 단가 분포">${g}</svg>`;
  }

  /* ---------- 땅(읍·면·동 묶음 숫자만) ---------- */
  const YI = { 1: 0, 3: 1, 5: 2 };
  /** 땅 묶음 → [{dong, n, h, r(지분 비율), pj:{지목: [건수, 25%, 가운데, 75%]}}] (기간 y년) — 지목을 고르면 그 지목 3년 거래가 있는 곳만 */
  function landRows(l, y, jimok) {
    if (!l || !l.e) return [];
    const i = YI[y] == null ? 2 : YI[y];
    return Object.keys(l.e).map(k => { const v = l.e[k]; return { dong: k, n: v[i], h: v[3 + i], r: v[i] ? v[3 + i] / v[i] : null, pj: v[6] || {} }; })
      .filter(o => o.n > 0 && (!jimok || (o.pj[jimok] && o.pj[jimok][0] > 0)))
      .sort((a, b) => b.n - a.n || (a.dong < b.dong ? -1 : 1));
  }
  /** 땅 지목 목록(이 구 3년 거래 많은 순) */
  function jimoks(l) {
    const c = {}; Object.values((l && l.e) || {}).forEach(v => Object.keys(v[6] || {}).forEach(j => { c[j] = (c[j] || 0) + ((v[6][j] || [])[0] || 0); }));
    return Object.keys(c).sort((a, b) => c[b] - c[a]);
  }
  /** 원/㎡ → 지도·표 글자(㎡당 or 3.3㎡당) */
  function landPrice(wonPerM2, unit) {
    if (wonPerM2 == null) return null;
    const man = wonPerM2 / 10000 * (unit === 'p' ? PY : 1);
    return man >= 1 ? shortWon(man) : Math.round(man * 10000).toLocaleString('ko-KR') + '원';
  }

  /* ---------- 주소 ---------- */
  const KS = ['k', 'ty', 'lb', 'bs', 'yr', 'pr', 'ar', 'us', 'jm'];
  /** 기간 기본값: 상가·건물 0(최근 3개월, 적으면 1년) · 땅 3년 */
  const defYr = k => k === 'land' ? 3 : 0;
  /** 기간 이름 */
  const yrName = y => y === 0 ? '최근 3개월(적으면 1년)' : `최근 ${y}년`;
  /** 지도 상태 → 주소 뒤 값(공유·새로 고침). 지번·이름 같은 값은 없음 */
  function toQuery(S, view) {
    const q = new URLSearchParams();
    q.set('k', S.k === 'land' ? 'land' : 'bld');
    const ty = (S.types.c ? 'c' : '') + (S.types.g ? 'g' : ''); if (S.k !== 'land' && ty !== 'cg') q.set('ty', ty || 'c');
    if (S.lb !== 't') q.set('lb', S.lb); if (S.bs === 'b') q.set('bs', 'b'); if (S.yr !== defYr(S.k)) q.set('yr', String(S.yr));
    if (S.pr) q.set('pr', S.pr); if (S.ar) q.set('ar', S.ar); if (S.us) q.set('us', S.us); if (S.jm) q.set('jm', S.jm); if (S.xi && S.k !== 'land') q.set('xi', '1');
    if (view) { q.set('lat', view.lat.toFixed(4)); q.set('lng', view.lng.toFixed(4)); q.set('z', String(view.zoom)); }
    if (/^\d{5}$/.test(S.g || '')) q.set('g', S.g);
    if (S.sel) q.set('sel', S.sel);
    return q.toString();
  }
  /* 구·동 시세 화면의 기존 mapjump 주소를 거래 지도 주소로 해석한다.
     개별 지번/좌표로 이동하는 기존 위치 표시 링크는 그대로 둔다. */
  function routeQuery(input) {
    const q = new URLSearchParams(input);
    const kind = q.get('fk'), g = q.get('fg') || '', dong = q.get('fd') || '';
    if (!q.has('k') && q.get('f') === '1' && /^[cg]$/.test(kind || '') && /^\d{5}$/.test(g)
        && !q.get('fj') && !q.get('fl') && !q.get('fe')) {
      q.set('k', 'bld'); q.set('ty', kind); q.set('g', g);
      if (/^[^|<>"]{1,30}$/.test(dong)) q.set('sel', g + '|' + dong);
    }
    return q;
  }
  function fromQuery(q) {
    if (typeof q === 'string') q = new URLSearchParams(q);
    const k = q.get('k') === 'land' ? 'land' : 'bld', ty = q.get('ty') || 'cg';
    const pick = (v, arr) => arr.some(x => x.id === v) ? v : '';
    const yr0 = k === 'land' ? 3 : 0, yv = q.get('yr'), yr = yv != null && yv !== '' && (YEARS.includes(+yv) || (+yv === 0 && k !== 'land')) ? +yv : yr0;   // 상가·건물 기본 = 0(최근 3개월, 5건 미만이면 1년 — 기간 하나 규칙 12/26), 땅은 3년 묶음 숫자라 3
    const g = q.get('g') || '';
    const sel = q.get('sel') || '';
    return { k, types: { c: ty.indexOf('c') >= 0 || !/[cg]/.test(ty), g: ty.indexOf('g') >= 0 }, lb: ['t', 'm', 'p'].includes(q.get('lb')) ? q.get('lb') : 't',
      bs: q.get('bs') === 'b' ? 'b' : 'l', yr, pr: pick(q.get('pr'), PRICES), ar: pick(q.get('ar'), AREAS), us: pick(q.get('us'), USES),
      jm: (q.get('jm') || '').slice(0, 10), xi: q.get('xi') === '1' && k !== 'land', g: /^\d{5}$/.test(g) ? g : '', sel: /^\d{5}\|[^|<>"]{1,30}$/.test(sel) ? sel : '' };
  }

  /* ---------- 최신 거래 이어 붙이기(12/26 값 일치 점검 D — 상가·건물 지도 파일 bmap 은 지난달까지 월 단위, 원자료 tx 는 이번 달 신고분까지 일 단위라
     지도·상가 화면에 이번 달 거래가 빠지던 것: 논현동 통건물 12월 2건 등) ----------
     bmap 끝 달(to) 다음 달 1일부터의 원자료 거래(trade-list txRow: comm 구분 · bldg 통건물 · indu 공장·창고)를 bmap 줄 모양으로 붙여 새 문서로.
     공장·창고는 bmap 과 같게 대지면적이 있으면 통건물 줄, 없으면 구분 줄. 해제 거래는 원자료 단계에서 빠져 있어요. 지번은 붙이지 않음(bmap 처럼).
     to 는 새 거래가 있는 마지막 달로, toDay 는 실제 마지막 계약일로 → 최근 3년 창도 같이 한 달 옮겨요(거래 목록·내 비서와 같은 기간) */
  /** 한 동의 거래 목록 → {at: [{key, lat, lng, jibun, name, list}…] 자리를 아는 것(지번마다 하나, 추정 위치는 한 건씩), rest: 자리를 모르는 거래}. spot(x) → {lat, lng, jibun, name} | null.
      모든 거래는 둘 중 한 곳에 꼭 한 번 들어감 */
  function place(list, spot) {
    const M = new Map(), at = [], rest = [];
    for (const x of list || []) {
      if (x.est) { at.push({ key: 'e' + x.id, lat: x.est.lat, lng: x.est.lng, est: true, jibun: '', name: '', list: [x] }); continue; }
      const p = spot ? spot(x) : null; if (!p || typeof p.lat !== 'number' || typeof p.lng !== 'number' || !p.jibun) { rest.push(x); continue; }
      let b = M.get(p.jibun); if (!b) { b = { key: 'j' + p.jibun, lat: p.lat, lng: p.lng, jibun: p.jibun, name: p.name || '', list: [] }; M.set(p.jibun, b); at.push(b); } b.list.push(x);
    }
    return { at, rest };
  }
  function recentFrom(doc) { const t = String((doc && doc.to) || ''); return /^\d{6}$/.test(t) ? ymAdd(t, 1) + '01' : ''; }
  function mergeTx(doc, tx) {
    if (!doc || !tx) return doc;
    const from = recentFrom(doc); if (!from) return doc;
    const D = (doc.d || []).slice(), U = (doc.u || []).slice(), Z = (doc.z || []).slice(), c = (doc.c || []).slice(), b = (doc.b || []).slice();
    const ix = (arr, v) => { v = String(v || ''); let i = arr.indexOf(v); if (i < 0) { arr.push(v); i = arr.length - 1; } return i; };
    const fl = r => (r.direct ? 1 : 0) | (r.share ? 2 : 0);
    let last = '', n = 0;
    for (const kind of ['comm', 'bldg', 'indu']) for (const r of tx[kind] || []) {
      if (!r || !r.date || String(r.date) < from || !(r.amt > 0)) continue;
      const d = +String(r.date).slice(0, 8), g = kind === 'bldg' || (kind === 'indu' && r.land > 0);
      if (g) b.push([ix(D, r.dong), d, ix(U, r.sub), ix(Z, r.zone), r.area || 0, r.land || 0, r.amt, fl(r)]);
      else c.push([ix(D, r.dong), d, ix(U, r.sub), ix(Z, r.zone), r.area || 0, r.floor == null ? null : r.floor, r.amt, fl(r)]);
      if (String(d) > last) last = String(d); n++;
    }
    if (!n) return Object.assign({}, doc, { toDay: doc.toDay || '' });
    return Object.assign({}, doc, { d: D, u: U, z: Z, c, b, to: last.slice(0, 6) > String(doc.to) ? last.slice(0, 6) : doc.to, toDay: last, recent: n, bto: doc.to });
  }
  /** 원자료(tx) 받아 이어 붙이기 — TL = trade-list(JDJ_TLIST). 받지 못하면 bmap 그대로 */
  async function withRecent(doc, g, TL, o) {
    const from = recentFrom(doc); if (!doc || !from || !TL || !TL.loadTx) return doc;
    const kinds = ['comm', 'bldg', 'indu'], parts = await Promise.all(kinds.map(k => TL.loadTx(k, g, Object.assign({ from }, o || {})).catch(() => null)));
    const tx = {}; kinds.forEach((k, i) => { tx[k] = parts[i] || []; });
    return mergeTx(doc, tx);
  }

  const API = { PY, TYPES, USES, YEARS, isInd, useTag, ymShort, scatter, PRICES, AREAS, KS, useGroup, since, ymAdd, median, decode, unitPrice, areaOf, filter, plain, shortWon, won, label, modeName, flagText, areaText, fmtArea,
    fmtDate, byDong, stat, ring, place, hash, dongCenter, landRows, jimoks, landPrice, toQuery, fromQuery, routeQuery, recentFrom, mergeTx, withRecent, shareInUnit, unitRows, fewNote,
    RECENT_MIN, periodFrom, lastDay, periodStat, recent, periodName, periodSpan, defYr, yrName, recentDeals, landDeal, landLastDay, landRecent };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_BMAPC = API;
})(typeof window !== 'undefined' ? window : globalThis);
