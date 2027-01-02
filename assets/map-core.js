/* 집예보 '지도' 화면(map/) 공통 계산 — 화면과 tools/map-test.js 가 함께 쓴다. 지도 엔진(카카오·Leaflet)과는 상관없는 순수 계산만.
   자료: jangdaejang-data data/sNN.json units (assets/mine-core.js 설명과 같은 모양) + sNN_xy.json {xy: {'구코드|동|지번': [경도, 위도]}}
   - 단지 묶기는 mine-core 의 groupDanji(같은 키 규칙)를 그대로 쓴다 → [시세·전망 보기] 주소가 내 집 시세 화면과 맞는다.
   - 숫자는 공개 자료 값을 그대로(최근 3.3㎡당 가격 = 그 달까지 3개월 실거래 3.3㎡당 가격 중간값, 미래가치 점수 fx.fv, 전세가율은 화면(map/)이 price/h 로 내 집 시세와 같은 기준 값(mine-core jrNow)으로 바꿔 씀 — 여기 fx.jr 는 받기 전 자리값)
     또는 단순 평균만 쓴다. 자료가 없으면 빈칸(추정으로 메우지 않음).
   window.JDJ_MAPC = { ... } (아래 API) */
(function (root) {
  'use strict';
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const M = () => root.JDJ_MINE || (typeof require === 'function' ? require('./mine-core.js') : null);

  /* ---------- 확대 단계 (Leaflet 줌 숫자 기준, 카카오는 20 − 레벨로 바꿔서 같은 숫자) ---------- */
  const LV = { sido: 8, sgg: 12, dong: 13 };   // 이 줌 이하이면 그 단계
  function level(z) { return z <= LV.sido ? 'sido' : z <= LV.sgg ? 'sgg' : z <= LV.dong ? 'dong' : 'danji'; }
  const kakaoToZoom = lv => 20 - lv;
  const zoomToKakao = z => Math.max(1, Math.min(14, Math.round(20 - z)));

  /* ---------- 평형·가격 필터 ---------- */
  const SIZES = [{ id: '', t: '전체 평형' }, { id: 's', t: '소형', d: '전용 60㎡ 미만' }, { id: 'm', t: '중형', d: '전용 60~85㎡' }, { id: 'l', t: '대형', d: '전용 85㎡ 초과' }];
  /** 전용㎡ → 's'|'m'|'l'. 전용 85㎡까지 중형, 85㎡ 초과 대형 */
  const sizeOf = a => !(a > 0) ? '' : a < 60 ? 's' : a <= 85 ? 'm' : 'l';
  /* 가격대(만원). 15억·25억은 주택담보대출 한도가 바뀌는 금액 */
  const PRICES = [{ id: '', t: '전체 가격' }, { id: 'p6', t: '6억 이하', lo: 0, hi: 60000 }, { id: 'p9', t: '6억~9억', lo: 60000, hi: 90000 },
    { id: 'p15', t: '9억~15억', lo: 90000, hi: 150000 }, { id: 'p25', t: '15억~25억', lo: 150000, hi: 250000 }, { id: 'p99', t: '25억 초과', lo: 250000, hi: Infinity }];
  /* 직접 고른 범위: 'r{넘는 금액}-{이하 금액}'(만원, 비우면 끝없음) — 길잡이 '같은 조건으로 지도에서 보기'가 이 꼴로 넘겨요 */
  const RANGE_RX = /^r(\d*)-(\d*)$/;
  function priceOf(id) {
    const p = PRICES.find(x => x.id === id); if (p) return p;
    const m = RANGE_RX.exec(String(id || '')); if (!m || (!m[1] && !m[2])) return null;
    const lo = +m[1] || 0, hi = m[2] ? +m[2] : Infinity, e = v => { const k = Math.floor(v / 10000), r = v % 10000; return (k ? k + '억' : '') + (r ? (k ? ' ' : '') + r.toLocaleString('ko-KR') + '만' : ''); };
    return { id, lo, hi, t: !lo ? `${e(hi)} 이하` : hi === Infinity ? `${e(lo)} 넘게` : `${e(lo)}~${e(hi)}` };
  }
  /** [lo, hi](만원, hi 없음 = 끝없음) → 가격대 id: 고정 칸과 같으면 그 칸, 아니면 'r…-…' */
  function priceId(lo, hi) {
    lo = +lo || 0; const h = hi == null || !isFinite(hi) ? Infinity : +hi;
    const p = PRICES.find(x => x.id && x.lo === lo && x.hi === h); if (p) return p.id;
    return 'r' + (lo || '') + '-' + (h === Infinity ? '' : h);
  }
  function priceOk(id, man) {
    const p = priceOf(id); if (!p || !p.id) return true;
    return man > 0 && man > p.lo && man <= p.hi;     // 경계 금액은 아래 칸(예: 정확히 9억 → 6억~9억)
  }
  /* 신축(준공 N년 이내)·역 거리(도보 N분 이내) — 단지 단위 조건. year = 준공 연수 기준 해(자료 갱신 해) */
  const AGES = [{ id: 0, t: '준공 전체' }, { id: 5, t: '5년 이내 신축' }, { id: 10, t: '10년 이내' }];
  const STATION = 10;
  /* 세대수(단지 전체, K-apt·건축물대장 값 fx.hh) — 값이 없는 단지는 조건을 고르면 빠져요 */
  const HHS = [{ id: 0, t: '세대수 전체' }, { id: 300, t: '300세대 이상' }, { id: 500, t: '500세대 이상' }, { id: 1000, t: '1,000세대 이상' }];
  /* 전세가율 구간(0~1, 내 집 시세와 같은 기준 jrNow — 화면이 구 파일을 받아 opt.jrOf 로 넘겨 줌). 80% 이상은 깡통전세 주의 구간 */
  const JRS = [{ id: '', t: '전세가율 전체' }, { id: 'j60', t: '전세가율 60% 미만', lo: 0, hi: 0.6 }, { id: 'j6080', t: '전세가율 60~80%', lo: 0.6, hi: 0.8 }, { id: 'j80', t: '전세가율 80% 이상', lo: 0.8, hi: Infinity }];
  /** 전세가율 v(0~1, 모르면 null·undefined)가 구간 id 에 드는지 — 구간을 안 골랐으면 늘 true, 골랐는데 값을 모르면 false(추정으로 메우지 않음) */
  function jrOk(id, v) {
    const r = JRS.find(x => x.id === id); if (!r || !r.id) return true;
    return typeof v === 'number' && v > 0 && v >= r.lo && v < r.hi;
  }
  function danjiOk(d, opt) {
    if (opt.age > 0 && !(d.by && (opt.year || 0) - d.by <= opt.age)) return false;
    if (opt.hh > 0 && !(d.hh >= opt.hh)) return false;
    if (opt.station > 0 && !(d.sub != null && d.sub <= opt.station)) return false;
    return true;
  }
  const MODES = [{ id: 'price', t: '시세' }, { id: 'fv', t: '미래가치' }, { id: 'jr', t: '전세가율' }, { id: 'reg', t: '지역 분석' }];   // reg: 구별 지표(assets/region-core.js)

  /* ---------- 단지 목록 ---------- */
  /** sNN.json units + xy → 지도에 올릴 단지 [{key, sd, code, dong, apt, jibun, lat, lng, bands, n, by, hh}] (좌표 없는 단지는 뺌) */
  function danjiList(units, xy, sd) {
    const out = [], g = M().groupDanji(units || []);
    for (const d of g.values()) {
      const p = xy && (xy[d.key] || xy[[d.code, d.dong, d.jibun].join('|')]);      // 이름까지 맞춘 자리(구 파일) 먼저, 없으면 지번 자리(점수 자료)
      if (!Array.isArray(p) || !isFinite(p[0]) || !isFinite(p[1])) continue;
      const f = (d.bands.find(u => u[9] && typeof u[9] === 'object') || [])[9] || {};
      out.push({ key: d.key, sd, code: d.code, dong: d.dong, apt: d.apt, jibun: d.jibun, lng: p[0], lat: p[1], bands: d.bands, n: d.n,
        by: f.by || null, hh: f.hh || null, sub: f.sub != null ? f.sub : null, subs: f.subs || '' });
    }
    return out;
  }
  /** 한 평형의 지도용 숫자: {u, band, area, ppy, price, at, fv, jr, last} — 최근 3개월 안 실거래가 없으면 ppy·price = 0,
      그때 last = 마지막 거래 {at(연월), price(만원)} — 내 집 시세와 같은 함수(mine-core lastDeal·monthDeals: 그 달 실제 거래 금액 중앙값 또는 환산)로, 참고용 */
  /** 기간 공통 규칙(SSOT): 엔진 평형 칸 q = [3개월 수, 1년 수, 3개월 3.3㎡당, 3개월 금액, 1년 3.3㎡당, 1년 금액](engine #559 뒤 두 칸) · pr = {to, f3, f12}
      → 3개월 거래 5건부터 3개월 값 · 아니면 1년 값('최근 1년') · 1년 칸이 없는 예전 파일이면 3개월 값에 few(거래 적음) · 둘 다 없으면 null
      {n, med, ppy, from, to, m(3|12), few} — 말풍선·카드 큰 숫자가 같은 값 */
  const PERIOD_MIN = 5;
  const REP = () => root.JDJ_REP || (typeof require === 'function' ? require('./rep-core.js') : null);
  function periodPick(q, pr) { return prOk(pr) ? REP().fromBand(q, pr) : null; }   // 계산은 공용 파일 하나(rep-core)
  /** 엔진 문서 pr = {to, f3, f12}(YYYYMMDD) 모양 확인 */
  function prOk(p) { return !!(p && /^\d{8}$/.test(p.to) && /^\d{8}$/.test(p.f3)); }
  function bandInfo(u, months) {
    /* 말풍선·카드 큰 숫자 = 대표값 하나(구 파일의 평형 칸 q3, 또는 rep-core attach 가 붙인 rep — 내 집·AI 와 같은 실거래 금액 가운데값).
       아직 못 받았으면 pend(확인 중), 받았는데 1년 안 거래가 없으면 마지막 거래. 월별 시세(3.3㎡당 값 × 면적)로 메우지 않음 — mprice 는 '월별 시세'라고 적는 작은 글자에만 */
    const q = u.q3 && u.q3.med > 0 ? u.q3 : u.rep && u.rep.med > 0 ? u.rep : null, none = !q && (u.noRep || (u.rep === null && !u.repLost));
    const s = u[6] || [], li = none ? -1 : M().lastIdx(s), mppy = li >= 0 ? s[li] : 0, f = (u[9] && typeof u[9] === 'object') ? u[9] : {};
    const ld = none && u[7] && months ? M().lastDeal(u.lx || u, months) : null;   // u.lx = 구 파일의 마지막 거래 달 칸(점수 단지 행에 붙임)
    return { u, band: u[3], area: u[4], ppy: q ? q.ppy || 0 : 0, price: q ? q.med : 0, src: q ? 'deal' : ld && ld.price > 0 ? 'last' : '', pend: !q && !none, q3: q, mprice: M().toPrice(mppy, u[4]), mppy, at: li >= 0 && months ? months[li] : '',
      fv: f.fv != null ? f.fv : null, jr: f.jr != null ? f.jr : null, n: u[5] || 0, last: ld && ld.price > 0 ? lastReal(u.lx || u, ld) : null };
  }
  /** 마지막 거래 = 그 달 실제 계약 가운데 가장 늦은 한 건 {at(연월), price, d(연월일), area, to(자료 마지막 계약일)} — 말풍선·목록·카드가 같은 값·실제 날짜
      (대표 '기간은 달이 아니라 실제 날짜' 12/26, 오피스텔·빌라·단독 마지막 매매와 같은 방식). 그 달 개별 거래가 없으면 예전처럼 달·그 달 값(d = 0) */
  function lastReal(src, ld) {
    const at = String(ld.at), to = src && /^\d{8}$/.test(String(src.pto || '')) ? String(src.pto) : '';
    const tr = src && Array.isArray(src[11]) ? src[11].filter(x => Array.isArray(x) && String(Math.floor(+x[0] / 100)) === at && +x[3] > 0) : [];
    if (!tr.length) return { at, price: ld.price, d: 0, to };
    const t = tr.reduce((a, b) => (+b[0] > +a[0] ? b : a));
    return { at, price: Math.round(+t[3]), d: +t[0], area: t[1], to };
  }
  /** 'YYYYMMDD' → 'YY.MM.DD' (말풍선 작은 글자 — 실제 계약일) */
  const ymdShort = d => { const t = String(d || ''); return /^\d{8}$/.test(t) ? `${t.slice(2, 4)}.${t.slice(4, 6)}.${t.slice(6, 8)}` : ''; };
  /** 마지막 거래 날짜 말풍선 글자: 실제 계약일이 있으면 'YY.MM.DD', 없으면 'YY.M월' */
  const lastAt = l => (l && ymdShort(l.d)) || (l ? ymShort(l.at) : '');
  /** 최근 시세가 없을 때 말풍선 금액(마지막 거래, 참고) — 없으면 '' */
  const oldText = b => b && !(b.price > 0) && b.last ? eokShort(b.last.price) : '';
  /** '202602' → '26.2월' (말풍선 작은 글자) */
  const ymShort = ym => { const t = String(ym || ''); return /^\d{6}$/.test(t) ? `${t.slice(2, 4)}.${+t.slice(4, 6)}월` : ''; };
  /** 마지막 거래 뒤 거래가 없던 기간을 사실대로: months = 자료 달 목록(마지막 = 자료 끝 달). '최근 9개월 거래 없음' · '최근 1년 넘게 거래 없음' */
  function quietText(b, months) {
    if (!b || b.price > 0) return '';
    if (b.pend) return '시세 확인 중';
    const end = months && months.length ? String(months[months.length - 1]) : '';
    if (!b.last || !end) return '최근 3년 거래 없음';
    const g = M().ymDiff(b.last.at, end);
    return g >= 12 ? `최근 ${Math.floor(g / 12)}년 넘게 거래 없음` : g >= 1 ? `최근 ${g}개월 거래 없음` : '최근 거래 없음';
  }
  /** 단지에서 지금 필터에 맞는 대표 평형 하나. opt = {size, price, band(이 평형을 먼저), age·year(신축), station(역 도보 분), hh(세대수 이상), jr·jrOf(d, band)(전세가율 구간)} — 맞는 평형(또는 단지 조건)이 없으면 null
      대표: 고른 평형 → (전체 평형이면) 최근 시세 있는 평형 중 전용 84㎡에 가장 가까운 것 → 거래 많은 것 */
  function pick(d, months, opt) {
    opt = opt || {};
    if (!danjiOk(d, opt)) return null;
    let c = d.bands.map(u => bandInfo(u, months));
    if (opt.model) c = c.filter(b => b.u[9] !== 0);     // 미래가치 보기: 점수 모델 평형만(시세 목록에서 더한 평형 u[9] = 0 은 빼서 예전과 같게)
    if (opt.size) c = c.filter(b => sizeOf(b.area) === opt.size);
    if (opt.price) c = c.filter(b => priceOk(opt.price, b.price));
    if (opt.jr) {
      if (typeof opt.jrOf !== 'function') return null; // 선택한 조건의 자료가 없으면 통과시키지 않음
      c = c.filter(b => jrOk(opt.jr, opt.jrOf(d, b.band)));
    }
    if (!c.length) return null;
    if (opt.band) { const b = c.find(x => x.band === opt.band); if (b) return b; }
    const priced = c.filter(b => b.price > 0), pool = priced.length ? priced : c;
    const score = b => opt.size ? -b.n : Math.abs(b.area - 84);
    return pool.slice().sort((a, b) => score(a) - score(b) || b.n - a.n)[0];
  }

  /* ---------- 단지 위치: 처음 여는 자리·핀·카드가 모두 이 규칙 하나 ----------
     단지는 이름까지('구|동|지번|이름') 같아야 같은 단지 — 지번만 같은 다른 건물의 자리를 쓰지 않음. 한 이름에 자리가 둘이면 어느 것인지 모르므로 쓰지 않음.
     나라 안이어도 그 구 밖이면 쓰지 않음: 구 기준점에서 60km, 같은 동 단지들(3곳부터)의 가운데에서 8km(전국 39,414곳 실제 가장 먼 것 45km · 5.4km, 1/3 잼) */
  const okXY = p => Array.isArray(p) && typeof p[0] === 'number' && typeof p[1] === 'number' && p[0] > 124 && p[0] < 132 && p[1] > 32.5 && p[1] < 39;
  const kmXY = (a, b) => Math.hypot((a[0] - b[0]) * 88, (a[1] - b[1]) * 111), midXY = L => { const m = i => { const q = L.map(p => p[i]).sort((a, b) => a - b), n = q.length; return n % 2 ? q[n >> 1] : (q[n / 2 - 1] + q[n / 2]) / 2; }; return [m(0), m(1)]; };
  const nearGu = (p, ctr) => okXY(p) && (!okXY(ctr) || kmXY(p, ctr) <= 60);
  /** 구 파일 j, 구 코드 g, 구 기준점 ctr [경도, 위도](없으면 그 파일 단지들의 가운데) → {at: {열쇠: [경도, 위도]}, known: 파일에 있는 이름 열쇠(위치 없는 nx 포함)} */
  function guPlaces(j, g, ctr) {
    const at = {}, known = new Set(), no = new Set(), D = {}, rows = (j && Array.isArray(j.d) ? j.d : []).filter(Array.isArray), key = r => [g, r[0], r[2], r[1]].join('|'), all = rows.map(r => [r[3], r[4]]).filter(okXY), base = okXY(ctr) ? ctr : all.length > 2 ? midXY(all) : null;
    for (const r of rows) { const p = [r[3], r[4]]; if (nearGu(p, base)) (D[r[0]] = D[r[0]] || []).push(p); }
    for (const d in D) D[d] = D[d].length > 2 ? midXY(D[d]) : null;
    for (const r of rows) { const k = key(r), p = [r[3], r[4]]; known.add(k); if (!nearGu(p, base) || (D[r[0]] && kmXY(p, D[r[0]]) > 8)) continue; if (at[k] && (at[k][0] !== p[0] || at[k][1] !== p[1])) no.add(k); at[k] = p; }
    for (const k of no) delete at[k];
    for (const r of j && Array.isArray(j.nx) ? j.nx : []) if (Array.isArray(r)) known.add(key(r));
    return { at, known };
  }
  /** 시세 목록 전체 단지(pmap/{구}.json, 엔진 scripts/pmap.py) 를 시·도 지도 자료 s = {units(점수 단지 원래 행), list, byKey} 에 더한다.
      j = {g, d: [[동, 이름, 지번, 경도, 위도, 평형 칸…]]}, nm = 자료 달 수(index.json months 길이). 평형 칸은 map-kinds aptU 로 mine-core 행 모양으로 되살림.
      점수 단지 평형은 원래 행에 lx(마지막 거래 달 칸)만 붙이고(마지막 거래 = 내 집 시세 lastDeal 과 같은 값),
      점수 없는 평형은 이미 있는 단지면 평형으로 더하고, 없으면 새 단지(좌표 있는 것만)로.
      새 단지에 점수 평형이 하나도 없으면 x = true(미래가치 보기에서 뺌). → 더한 단지 수 */
  function mergeGu(s, j, sd, nm, ctr) {
    if (!s || !j || !Array.isArray(j.d)) return 0;
    const K = root.JDJ_MAPK || (typeof require === 'function' ? require('./map-kinds.js') : null), code = String(j.g || '');
    const uk = u => [u[0], u[1], u[8], u[2], u[3]].join('|'), ui = new Map();
    for (const u of (s.units || [])) ui.set(uk(u), u);
    for (const d of s.list) for (const u of d.bands) ui.set(uk(u), u);
    const fresh = [], PL = guPlaces(j, code, ctr).at;
    for (const r of j.d) {
      if (!Array.isArray(r) || r.length < 6 || !Array.isArray(r[5])) continue;
      const [dong, apt, jibun] = r, key = [code, dong, jibun, apt].join('|'), o = s.byKey.get(key);
      if (o && PL[key]) { o.lng = PL[key][0]; o.lat = PL[key][1]; }              // 점수 자료의 자리는 지번까지만 맞춘 것 — 이름까지 맞춘 자리가 있으면 그것
      const qm = r[6] && typeof r[6] === 'object' && !Array.isArray(r[6]) && prOk(j.pr) ? r[6] : null;   // 엔진 평형 칸 {평형: [3개월 수, 1년 수, 3개월 3.3㎡당 가운데, 3개월 금액 가운데]}(구 마지막 계약일부터)
      for (const b of r[5]) {
        const u = K.aptU(code, dong, apt, jibun, b, nm), mu = ui.get(uk(u)), q = qm && qm[b[0]];
        const q3 = periodPick(q, j.pr);
        if (q3) { u.q3 = q3; if (mu) mu.q3 = q3; } else if (j.rep) { u.noRep = true; if (mu) { mu.noRep = true; mu.q3 = null; } }   // 온전한 대표값 묶음에 칸이 없음 = 1년 안 거래 없음 → 월별 추정으로 채우지 않음
        if (prOk(j.pr)) u.pto = j.pr.to;                                   // 자료 마지막 계약일(카드 '실거래 자료 ○○ 계약분까지')
        if (mu) { mu.lx = u; if (o && o.bands.includes(mu)) continue; }
        const v = mu || u;
        if (o) { if (!o.bands.some(x => x[3] === v[3])) { o.bands.push(v); o.n += v[5] || 0; o.bands.sort((a, b2) => a[4] - b2[4]); } continue; }
        fresh.push(v);
      }
    }
    if (j.rep) for (const u of ui.values()) if (u[0] === code && !u.q3) u.noRep = true;   // 온전한 구 파일에 줄이 없는 점수 평형 = 1년 안 거래 없음
    let n = 0;
    for (const d of danjiList(fresh, PL, sd)) {
      if (s.byKey.has(d.key)) continue;
      d.x = !d.bands.some(u => u[9] !== 0);
      s.list.push(d); s.byKey.set(d.key, d); n++;
    }
    return n;
  }
  /** 구 상자 색인(pmap/index.json g: {구: [서, 남, 동, 북, 단지 수]}) 에서 화면 상자 bb 와 겹치는 구 */
  function gusIn(ix, bb, pad) {
    if (!ix || typeof ix !== 'object') return [];
    const px = (bb.e - bb.w) * (pad || 0), py = (bb.n - bb.s) * (pad || 0), out = [];
    for (const g in ix) { const b = ix[g]; if (Array.isArray(b) && !(b[2] < bb.w - px || b[0] > bb.e + px || b[3] < bb.s - py || b[1] > bb.n + py)) out.push(g); }
    return out;
  }

  /* ---------- 묶음(구·동) ---------- */
  const mean = a => { const v = a.filter(x => typeof x === 'number' && isFinite(x)); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
  /** 단지 + 대표 평형 목록 [{d, b}] → 묶음 [{k, name, n, lat, lng, ppy(평균 평당가), fv(평균 점수), jr(평균 전세가율), gs}]
      by = 'dong' | 'sgg' — 평균은 값이 있는 단지만으로(단순 평균) */
  function groups(items, by) {
    const m = new Map();
    for (const it of items) {
      const k = by === 'dong' ? it.d.code + '|' + it.d.dong : it.d.code;
      let g = m.get(k); if (!g) { g = { k, code: it.d.code, dong: by === 'dong' ? it.d.dong : '', items: [] }; m.set(k, g); }
      g.items.push(it);
    }
    return [...m.values()].map(g => {
      const f0 = g.items.map(x => x.b.u[9]).find(f => f && typeof f === 'object' && f.gs != null);
      return { k: g.k, code: g.code, dong: g.dong, n: g.items.length,
        lat: mean(g.items.map(x => x.d.lat)), lng: mean(g.items.map(x => x.d.lng)),
        ppy: mean(g.items.map(x => x.b.ppy > 0 ? x.b.ppy : null)), fv: mean(g.items.map(x => x.b.fv)),
        jr: mean(g.items.map(x => x.b.jr)), gs: f0 ? f0.gs : null };
    });
  }

  /* ---------- 겹침 묶기(화면 좌표 칸 나누기) ---------- */
  /** pts = [{x, y, w(무게: 거래 수 등), ...}] → [{x, y, list}] 칸(cw×ch px)마다 하나. 칸 안이 1개면 단지, 여러 개면 묶음 */
  function cluster(pts, cw, ch) {
    const cells = new Map();
    for (const p of pts) {
      const k = Math.floor(p.x / cw) + ',' + Math.floor(p.y / ch);
      let c = cells.get(k); if (!c) { c = { list: [] }; cells.set(k, c); }
      c.list.push(p);
    }
    return [...cells.values()].map(c => {
      c.list.sort((a, b) => (b.w || 0) - (a.w || 0));
      c.x = mean(c.list.map(p => p.x)); c.y = mean(c.list.map(p => p.y));
      return c;
    });
  }

  /** 겹치는 말풍선 숨기기: boxes = [{x, y(가운데), w, h, p(높을수록 먼저)}] → 겹치지 않게 남길 것만(우선순위 순서로 자리 차지) */
  function declutter(boxes, gap) {
    gap = gap == null ? 4 : gap;
    const kept = [];
    for (const b of boxes.slice().sort((a, c) => (c.p || 0) - (a.p || 0))) {
      const hit = kept.some(k => Math.abs(k.x - b.x) * 2 < k.w + b.w + gap * 2 && Math.abs(k.y - b.y) * 2 < k.h + b.h + gap * 2);
      if (!hit) kept.push(b);
    }
    return kept;
  }
  /** 겹침 묶기(욕심 방식): pts = [{x, y, w(무게)}] 무게 큰 것부터 자리를 잡고, 이미 잡은 상자(bw×bh px)와 겹치면 그 상자에 들어간다.
      → [{x, y, list(첫째 = 대표)}]. 칸 나누기와 달리 칸 경계에서 말풍선끼리 겹치지 않는다 */
  function gather(pts, bw, bh) {
    const out = [];
    for (const p of pts.slice().sort((a, b) => (b.w || 0) - (a.w || 0))) {
      let best = null, bd = Infinity;
      for (const g of out) { const dx = Math.abs(g.x - p.x), dy = Math.abs(g.y - p.y); if (dx < bw && dy < bh) { const dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = g; } } }
      if (best) best.list.push(p); else out.push({ x: p.x, y: p.y, list: [p] });
    }
    return out;
  }
  /** 묶음 말풍선 크기 어림(px): 글자 수 × 글자 폭 + 여백 */
  const boxSize = (lines, fs) => ({ w: Math.max(...lines.map(t => String(t || '').length)) * (fs || 13) * 0.95 + 20, h: lines.filter(Boolean).length * (fs || 13) * 1.35 + 12 });
  /** 글자 폭 어림(px, 굵은 Noto Sans KR): 한글 1글자 = 글자 크기, 숫자·영문은 약 0.56, 빈칸·쉼표·점은 약 0.3 */
  function textW(s, fs) {
    let w = 0;
    for (const ch of String(s == null ? '' : s)) w += /[ᄀ-ᇿ㄰-㆏가-힯㎡]/.test(ch) ? fs : /[\s.,·:]/.test(ch) ? fs * 0.32 : /[%~+\-]/.test(ch) ? fs * 0.7 : fs * 0.56;
    return w;
  }
  /** 큰 글씨 배율(12/28 화면 실사용 시험: 휴대폰 글자 크기 130~160%에서 말풍선끼리 겹쳐 값이 가려짐 — 자리 어림이 보통 글자 기준이라).
      말풍선과 같은 지도 칸(host) 안 숨은 13px 굵은 글자 한 줄의 실제 폭 ÷ 어림 폭. 보통 글씨(1.15배 미만)는 1(지금 화면 그대로), 키웠으면 여유 6% 더함(4배까지) */
  const FS_T = '가나다라마바사아자차3,456만';
  function fontScale(host) {
    try {
      if (typeof document === 'undefined') return 1;
      host = host || document.body;
      let p = host.querySelector(':scope > .jm-fsprobe');
      if (!p) { p = document.createElement('span'); p.className = 'jm-fsprobe'; p.setAttribute('aria-hidden', 'true'); p.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;font-weight:800;font-size:13px;pointer-events:none'; p.textContent = FS_T; host.appendChild(p); }
      const r = p.offsetWidth / textW(FS_T, 13);
      return r >= 1.15 ? Math.min(r, 4) * 1.06 : 1;   // 아주 큰 글씨(300%↑)도 1로 돌아가지 않게 위를 4배로만 묶음(#930 독립 QA)
    } catch (e) { return 1; }
  }
  const hit = (a, b, gap) => a.l - gap < b.r && b.l - gap < a.r && a.t - gap < b.b && b.t - gap < a.b;
  /** 말풍선 겹침 정리: items = [{box:{l,t,r,b}(화면 px), p(높을수록 먼저), list?}], walls = 말풍선을 두면 안 되는 칸(조작 버튼·안내·지도 로고 등).
      우선순위 순서로 자리를 잡고, 벽에 걸리면 숨김, 이미 자리 잡은 말풍선과 겹치면 숨기고 그 list 를 자리 잡은 쪽 list 뒤에 붙인다(+N 으로 보이게). → 남길 것만 */
  function settle(items, walls, gap) {
    gap = gap == null ? 4 : gap; walls = walls || [];
    const kept = [];
    for (const it of items.slice().sort((a, b) => (b.p || 0) - (a.p || 0))) {
      if (walls.some(w => hit(w, it.box, gap))) continue;
      const k = kept.find(k => hit(k.box, it.box, gap));
      if (k) { if (k.list && it.list) k.list.push(...it.list); continue; }
      kept.push(it);
    }
    return kept;
  }

  /* ---------- 보이는 시·도 ---------- */
  /** geo = map-geo.json, bb = {w, s, e, n} → 상자가 겹치는 시·도 id (geo 가 없으면 null = 모름) */
  function sidosIn(geo, bb) {
    if (!geo || !geo.sido) return null;
    return Object.keys(geo.sido).filter(id => { const b = geo.sido[id].b; return !(b[2] < bb.w || b[0] > bb.e || b[3] < bb.s || b[1] > bb.n); });
  }
  const inBox = (bb, lat, lng, pad) => { pad = pad || 0; const dx = (bb.e - bb.w) * pad, dy = (bb.n - bb.s) * pad;
    return lat >= bb.s - dy && lat <= bb.n + dy && lng >= bb.w - dx && lng <= bb.e + dx; };

  /* ---------- 말 ---------- */
  const n0 = v => Math.round(v).toLocaleString('ko-KR');
  /** 만원 → 말풍선용 짧은 금액: 11.4억, 9,800만 */
  function eokShort(man) {
    if (!(man > 0)) return '';
    if (man < 10000) return n0(Math.round(man / 100) * 100) + '만';
    const e = man / 10000; return (e >= 100 ? Math.round(e) : Math.round(e * 10) / 10).toString() + '억';
  }
  /** 평당가(만원/3.3㎡) → '평당 4,520만' */
  const ppyText = ppy => { if (!(ppy > 0)) return ''; const v = Math.round(ppy), e = Math.floor(v / 10000), r = v % 10000; return `3.3㎡당 ${e ? e.toLocaleString('ko-KR') + '억' + (r ? ' ' + n0(r) + '만' : '') : n0(r) + '만'}`; };
  const pct = v => v == null ? '' : Math.round(v * 100) + '%';
  /** 미래가치 점수 → 색 단계 (assets/narrative.js 의 말과 같은 구간: 70·55·45·30) */
  function tone(fv) { return fv == null ? 'na' : fv >= 70 ? 't5' : fv >= 55 ? 't4' : fv > 45 ? 't3' : fv > 30 ? 't2' : 't1'; }
  const TONES = [['t5', '평균보다 더 오를 가능성이 커요', '70점 이상'], ['t4', '평균보다 더 오를 쪽', '55~69점'], ['t3', '평균과 비슷', '46~54점'],
    ['t2', '평균보다 덜 오를 쪽', '31~45점'], ['t1', '평균보다 덜 오를 가능성이 커요', '30점 이하']];
  /** 말풍선 큰 글자(모드별) — 자료 없으면 '' */
  function mainText(mode, b) {
    if (!b) return '';
    if (mode === 'fv') return b.fv != null ? b.fv + '점' : '';
    if (mode === 'jr') return b.jr != null ? '전세 ' + pct(b.jr) : '';
    return b.pend ? '확인 중' : eokShort(b.price);
  }
  /* ---------- 시·도·구·동 요약 말풍선: 고른 거래(매매·전세·월세)·종류·평형을 그대로 따름. 엔진 pmap/sum 의 칸만 쓰고, 값이 없으면 다른 값으로 메우지 않고 까닭을 적음 ---------- */
  /** 받은 요약 파일이 약속한 모양인지(k = 'index' 또는 구 코드). 전국 {s: {시·도: {pr, c}}, g: {구: {pr, c}}} · 구 {g: 구 코드, pr, d: {동: c}}.
      비었거나 모양이 다르거나 다른 구의 파일이면 받은 것으로 치지 않음(1분 뒤 다시 받음) */
  function sumOk(j, k) {
    const ob = x => !!x && typeof x === 'object' && !Array.isArray(x), all = (m, f) => ob(m) && Object.keys(m).every(x => f(m[x])), box = b => ob(b) && ob(b.pr) && ob(b.c), some = m => ob(m) && Object.keys(m).length > 0;
    if (!ob(j)) return false;
    return k === 'index' ? some(j.s) && some(j.g) && all(j.s, box) && all(j.g, box) : String(j.g) === String(k) && ob(j.pr) && all(j.d, ob);
  }
  /** box = pmap/sum 의 {pr, c}(시·도·구) 또는 동의 {pr, c}, o = {kd, dl, size} → {v(글자), num(정렬용), n, m} | null */
  function sumValue(box, o) {
    const k = o.kd === 'all' ? 'a' : o.kd, kd = k + o.dl, q = box && box.c && box.c[kd] && box.c[kd][o.size || ''], p = box && box.pr && box.pr[kd]; if (!Array.isArray(q) || !Array.isArray(p)) return null;
    /* 말이 안 되는 칸(건수가 정수가 아님, 3개월이 1년보다 많음, 금액이 0 이하·무한대, 없는 날짜)은 값으로 쓰지 않음 */
    const nn = v => Number.isInteger(v) && v >= 0, mm = v => typeof v === 'number' && isFinite(v) && v > 0, dd = v => typeof v === 'number' && isFinite(v) && v >= 0, W = REP().window(p[0]);
    if (!W || !REP().real(p[0]) || String(p[1]) !== W.f3 || String(p[2]) !== W.f12 || !nn(q[0]) || !nn(q[1]) || q[0] > q[1] || (q[0] > 0 && !mm(q[2])) || (q[1] > 0 && !mm(q[3])) || (o.dl === 'w' && ((q[0] > 0 && !dd(q[4])) || (q[1] > 0 && !dd(q[5]))))) return null;
    const R = REP(), w = (n, v, d, f) => ({ n: +n || 0, med: +v || 0, dep: d, from: f, to: p[0] }), r = R.choose(w(q[0], q[2], q[4], p[1]), w(q[1], q[3], q[5], p[2])); if (!r) return null;
    return { v: o.dl === 'w' ? `월세 ${eokShort(r.dep) || 0}/${r.med.toLocaleString('ko-KR')}만` : (o.dl === 'j' ? '전세 ' : '') + ppyText(r.med), num: r.med, n: r.n, m: r.m };
  }
  /** 이 단계에서 요약 값을 못 내는 까닭('' = 낼 수 있음). 평형만 요약 자료가 나눠 세고, 나머지 조건은 단지를 하나씩 봐야 걸러짐 */
  function sumWhy(o) {
    if (o.kd === 'bld' || o.kd === 'land') return 'kind';
    if (o.mode === 'jr' && o.size) return 'size';
    return o.price || o.age || o.hh || o.jg || o.stn || o.hq ? 'cond' : '';
  }
  const SUM_WHY = { cond: '가격대·준공·세대수·역 거리 같은 조건은 단지까지 확대해야 걸러져요. 그래서 지금 단계에서는 값을 비워 뒀어요.', size: '평형별 전세가율은 단지까지 확대하면 보여요. 지금 단계 값은 모든 평형을 합친 것이라 비워 뒀어요.', none: '고른 거래·종류의 지역 요약 자료가 아직 없어 값을 비워 뒀어요. 단지·동까지 확대하면 보여요.' };
  function groupText(mode, g) {
    if (mode === 'fv') return g.fv != null ? `평균 ${Math.round(g.fv)}점` : '';
    if (mode === 'jr') return g.jr != null ? `전세 ${pct(g.jr)}` : '';
    return ppyText(g.ppy);
  }

  /* ---------- 주소 ---------- */
  const BASE = JB.SITE;
  /** 내 집 시세 화면 주소 (mine/ 의 ?sd=&d=&b=) */
  function mineUrl(d, band) {
    const q = new URLSearchParams(); q.set('sd', d.sd); q.set('d', d.key); if (band) q.set('b', band);
    return BASE + 'mine/?' + q.toString();
  }
  /* 비교함: 최대 3곳(단지 비교 화면 한도). 저장은 이 기기 sessionStorage 만 */
  const CMP_KEY = 'jdj_map_cmp', CMP_MAX = 3;
  const cmpId = x => [x.sd, x.code, x.dong, x.jibun, x.apt].join('|');
  function cmpAdd(list, x) {
    const id = cmpId(x), l = (list || []).filter(y => cmpId(y) !== id);
    l.push({ sd: x.sd, code: x.code, dong: x.dong, jibun: x.jibun, apt: x.apt, band: x.band || '' });
    return l.slice(-CMP_MAX);
  }
  /** 단지 비교 화면 주소 (ask/ 의 ?k=…&b=…, assets/ask-core.js packList·keyOf 와 같은 형식) */
  function askUrl(list) {
    const pk = a => a.map(x => String(x == null ? '' : x).replace(/%/g, '%25').replace(/!/g, '%21')).join('!');
    const q = new URLSearchParams(); q.set('k', pk(list.map(cmpId)));
    if (list.some(x => x.band)) q.set('b', pk(list.map(x => x.band || '')));
    return BASE + 'ask/?' + q.toString();
  }

  /** 지역 분석 구 동그라미 자리(지도 좌표 px): 지름 d — 겹침 정리(settle)용 */
  const circleBox = (x, y, d) => ({ l: x - d / 2, t: y - d / 2, r: x + d / 2, b: y + d / 2 });
  /** 동그라미 안 구 이름: '수원시 장안구' → '장안구'(같은 시·도 안에서 보므로) */
  const shortGu = n => { const t = String(n || '').split(' '); return t.length > 1 ? t[t.length - 1] : t[0]; };

  const API = { circleBox, shortGu, gather, declutter, settle, textW, fontScale, boxSize, LV, level, kakaoToZoom, zoomToKakao, SIZES, sizeOf, PRICES, priceOf, priceId, priceOk, AGES, STATION, HHS, JRS, jrOk, danjiOk, MODES, danjiList, bandInfo, pick, mergeGu, guPlaces, okXY, nearGu, periodPick, PERIOD_MIN, gusIn, oldText, ymShort, ymdShort, lastAt, lastReal, quietText, groups, cluster, sidosIn, inBox,
    eokShort, ppyText, pct, tone, TONES, mainText, groupText, sumValue, sumOk, sumWhy, SUM_WHY, mineUrl, CMP_KEY, CMP_MAX, cmpId, cmpAdd, askUrl, mean };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_MAPC = API;
})(typeof window !== 'undefined' ? window : globalThis);
