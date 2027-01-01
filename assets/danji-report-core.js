/* 집예보 '단지 리포트(검증 자료)' — 공공 자료 파일에서 리포트 숫자를 모으는 곳(화면·PDF·시험이 같은 함수를 씀)
   대표 2026-12-20 10:12 결정: 미래가치는 2차 출시(숨김), 1차 유료 상품은 '검증된 자료만'으로 만든 단지 리포트 + PDF 다운로드(가격 9,900원 그대로).
   ─────────────────────────────────────────────────────────────
   ★ 이 파일은 미래가치 점수·예측·순위를 읽지도 쓰지도 않아요. 점수 자료 파일(sNN.json)·점수 칸(fx)·전망 문구는 쓰지 않고,
     시험(tools/danji-report-test.js)이 결과 안에 '미래가치·점수·예측·전망' 같은 글자가 없는지, 결과 칸 이름이 정해진 목록뿐인지 검사해요.
   자료(모두 공개 jangdaejang-data data/ — 숫자는 파일 값 그대로, 여기서는 고르기·세기·중간값·단위 환산만):
     price/{구}.json   매매 실거래(assets/mine-core.js 설명): u = [구, 동, 단지, 평형, 대표 전용㎡, 3년 거래수, 월별 3.3㎡당 가격 36개(3개월 중간값),
                       월별 거래수 문자열, 지번, 점수 표시(안 씀), 거래 달 3.3㎡당 가격, 개별 거래 [[계약일, 전용㎡, 층, 금액(만원), 0 중개·1 직거래·2 미기재, 신고가 1/0]…], 전체 기간 요약{f, hi, hi1}]
     rent/{구}.json(또는 조각 rent/q/{구}/{n}.json)  전월세: [동, 단지, 평형, 지번, 전용, 3년 전세 수, 3년 월세 수, J, WD, WR, 계약 [[계약일, 전용, 층, 보증금, 월세, 0 신규·1 갱신·2 미기재, 기간, 종전 보증금, 종전 월세]…], {jr 전세가율, by 준공}]
     index.json        자료 기간(months)·시·도/구 이름·구 전체 아파트 3개월 중간 3.3㎡당 가격(sgg.s)·구 거래수(sgg.c)
     rent/index.json   구별 입주 예정(sgg.sup — 청약홈 분양정보)
     {시·도}_xy.json   단지 좌표 · poi/{시·도}.json 지하철역 · life/{시·도}.json 학교·병원·공원·대형마트 · redev/zones.json 서울 정비사업 단계
   기간은 달 이름만 쓰지 않고 실제 날짜로(대표 12/20 08:02): assets/period-core.js(JDJ_PERIOD) 그대로.
   window.JDJ_DRPT = { build, load, keyParse, fileName, html, FIELDS, NO_FV, PY } · node require 됨 */
(function (root) {
  'use strict';
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const req = n => (typeof require === 'function' ? require('./' + n) : null);
  const PER = () => root.JDJ_PERIOD || req('period-core.js');
  const TLS = () => root.JDJ_TLIST || req('trade-list.js');      // 이번 달(신고 중) 매매 계약 더하기 규칙(recentOf) — 거래 목록·건수만, 시세 흐름 그래프·점수와 무관
  const STN = () => root.JDJ_STN || req('station-near.js');
  const LIFE = () => root.JDJ_LIFE || req('life-view.js');
  const PY = 400 / 121;
  const PRODUCT = { id: 'danji', name: '단지 리포트(검증 자료)', amount: 9900 };
  /* 결과(R) 맨 위 칸 이름 — 이 목록 밖의 칸은 만들지 않아요(시험이 확인) */
  const FIELDS = ['miss', 'v', 'product', 'issued', 'danji', 'period', 'recent', 'periods', 'sum12', 'pop', 'allTime', 'jr', 'rent', 'trend', 'comps', 'life', 'redev', 'supply', 'regulated', 'checklist', 'sources', 'limits', 'appendix', 'notes'];
  /* 리포트 어디에도 나오면 안 되는 글자(미래가치 상품과 섞이지 않게) */
  const NO_FV = /미래\s*가치|미래가치|점수|예측|전망|오를\s*이유|적중|시나리오|상승\s*여력|저평가|고평가|추천\s*단지|매수\s*추천|매도\s*추천/;

  /* ---------- 작은 도우미 ---------- */
  const counts = s => { const o = []; for (const ch of String(s || '')) o.push(Math.max(0, ch.charCodeAt(0) - 48)); return o; };
  const median = a => { const s = a.filter(v => isFinite(v)).slice().sort((x, y) => x - y), n = s.length; if (!n) return 0; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const r1 = v => Math.round(v * 10) / 10;
  const ppaOf = (amt, area) => (amt > 0 && area > 0) ? Math.round(amt / area * PY) : 0;   // 3.3㎡당(만원) = 금액 ÷ 전용㎡ × 3.305785
  const pyOf = a => a > 0 ? r1(a / PY) : 0;                                                 // 전용 평 = 전용㎡ ÷ 3.305785
  const ymdDot = d => { const s = String(d); return s.length >= 8 ? `${s.slice(0, 4)}.${s.slice(4, 6)}` + (s.slice(6, 8) !== '00' ? '.' + s.slice(6, 8) : '') : s; };
  const ymDot = ym => { const s = String(ym || ''); return s.length >= 6 ? `${s.slice(0, 4)}.${s.slice(4, 6)}` : ''; };
  const ymKo = ym => { const s = String(ym || ''); return s.length >= 6 ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월` : ''; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /** 금액(만원) → '34억 9,900만 원' · 0 → '0원' */
  function won(man) {
    man = Math.round(+man || 0); if (man <= 0) return '0원';
    const e = Math.floor(man / 10000), r = man % 10000;
    return e ? `${e}억${r ? ' ' + r.toLocaleString('ko-KR') + '만' : ''} 원` : `${r.toLocaleString('ko-KR')}만 원`;
  }
  const manTxt = v => { v = Math.round(v); const e = Math.floor(Math.abs(v) / 10000), r = Math.abs(v) % 10000; return (v < 0 ? '-' : '') + (e ? `${e.toLocaleString('ko-KR')}억${r ? ' ' + r.toLocaleString('ko-KR') + '만' : ''} 원` : `${r.toLocaleString('ko-KR')}만 원`); };   // 3.3㎡당 값도 1억 넘으면 '1억 1,534만 원'(사용자 점검 12/26)
  const norm = s => String(s || '').replace(/\s+|아파트|\(.*?\)|[·.,\-]/g, '').toLowerCase();
  /** 한국 시각 'YYYY-MM-DD HH:mm' · 'YYYYMMDD' */
  function kst(now) {
    const t = new Date((now ? +now : Date.now()) + 9 * 3600000).toISOString();
    return { text: `${t.slice(0, 10)} ${t.slice(11, 16)}`, ymd: t.slice(0, 10).replace(/-/g, ''), ko: `${t.slice(0, 4)}년 ${+t.slice(5, 7)}월 ${+t.slice(8, 10)}일 ${t.slice(11, 16)}` };
  }
  /** 주문 단지 키(시도id~구코드~동~단지~평형, assets/pay.js keyOf) → {sd, code, dong, apt, band} | null */
  function keyParse(k) {
    const a = String(k || '').split('~'); if (a.length !== 5) return null;
    try { const [sd, code, dong, apt, band] = a.map(decodeURIComponent); if (!/^s\d{2}$/.test(sd) || !/^\d{5}$/.test(code) || !dong || !apt || !band || /^cy\d+$/.test(band)) return null; return { sd, code, dong, apt, band }; }
    catch (e) { return null; }
  }
  /** 내려받는 파일 이름: 집예보_단지리포트_단지명_YYYYMMDD.pdf (파일 이름에 못 쓰는 글자는 뺌) */
  function fileName(apt, ymd) { return `집예보_단지리포트_${String(apt || '단지').replace(/[\\/:*?"<>|\s]+/g, '').slice(0, 40) || '단지'}_${ymd}.pdf`; }
  const baseName = s => String(s || '').replace(/\s*\([^()]*\d+\s*동[^()]*\)\s*$/, '');
  /** 단지·평형 찾기(assets/price-sheet.js findUnit 과 같은 규칙): 같은 구·동·평형에서 이름이 같은 것, 없으면 괄호 동 표기를 뗀 이름, 여럿이면 거래 많은 것 */
  function findUnit(units, q) {
    const same = u => u[0] === q.code && u[1] === q.dong && u[3] === q.band;
    let c = units.filter(u => same(u) && u[2] === q.apt);
    if (!c.length) c = units.filter(u => same(u) && baseName(u[2]) === baseName(q.apt));
    if (q.jibun) { const j = c.find(u => u[8] === q.jibun); if (j) return j; }
    return c.sort((a, b) => (b[5] || 0) - (a[5] || 0))[0] || null;
  }
  const rentRowOf = (rent, u) => (rent && Array.isArray(rent.units) ? rent.units.find(r => r[0] === u[1] && r[1] === u[2] && r[2] === u[3] && String(r[3]) === String(u[8])) : null) || null;
  /** 마지막 3개월 안의 값(3개월 중간 평당가) — 없으면 0 */
  function lastIn3(s) { for (let i = s.length - 1; i >= Math.max(0, s.length - 3); i--) if (s[i] > 0) return { v: s[i], i }; return { v: 0, i: -1 }; }
  function hav(a, b) { const t = x => x * Math.PI / 180, dLa = t(b[1] - a[1]), dLo = t(b[0] - a[0]); const h = Math.sin(dLa / 2) ** 2 + Math.cos(t(a[1])) * Math.cos(t(b[1])) * Math.sin(dLo / 2) ** 2; return Math.round(2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)))); }
  function inPoly(pt, poly) {
    let ins = false; const ring = poly && poly[0]; if (!Array.isArray(ring)) return false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi || 1e-12) + xi)) ins = !ins; }
    return ins;
  }

  /* ---------- 평형(공급면적) — 대표 12/20 13:12·평형 정수 결정(calc #433·#436, assets/trade-list.js 와 같은 규칙) ----------
     공급면적 = 엔진이 건축물대장(전용 + 주거공용)에서 계산해 공개한 supply/{구}.json 값 그대로, 거래 전용면적이 대장 타입과 0.005㎡ 안으로 하나만 맞을 때만.
     평형 = 공급㎡ ÷ 3.305785 정수 반올림('34평형'), 3.3㎡당 가격(평형 기준) = 금액 × 3.305785 ÷ 공급㎡. 없으면 '평형 확인 중'(비율로 짐작하지 않음) */
  const PYC = 400 / 121;
  const PYEONG_SAY = '3.3㎡당 가격은 보통 평형(공급면적)으로 말해요. 같은 집이라도 전용면적으로 나누면 더 높게 나와요.';
  const SUP_SRC = '평형은 건축물대장 공급면적(전용 + 계단·복도·승강기·벽체 같은 주거공용) 기준이라 분양 때 부르던 평형과 1평 안팎 다를 수 있어요.';
  function supOf(SUP, dong, jibun, name, area) {
    const L = SUP && SUP.u && SUP.u[`${dong}|${jibun}|${name}`];
    if (!Array.isArray(L) || !(area > 0)) return null;
    const h = L.filter(x => Array.isArray(x) && Math.abs(+x[0] - +area) < 0.005 && +x[1] > 0);
    return h.length === 1 ? +h[0][1] : null;
  }
  const pyeongOf = sup => sup > 0 ? Math.round(sup / PYC) : null;
  const ppaSupOf = (amt, sup) => amt > 0 && sup > 0 ? Math.round(amt * PYC / sup) : 0;

  /* ---------- 1) 매매 실거래 ---------- */
  function tradeRow(x, sup) {
    return { ymd: String(x[0]), date: ymdDot(x[0]), area: +x[1], py: pyOf(+x[1]), floor: x[2] == null ? null : +x[2], amt: +x[3], ppa: ppaOf(+x[3], +x[1]),
      sup: sup || null, pyeong: pyeongOf(sup), ppaSup: ppaSupOf(+x[3], sup),
      type: ['중개', '직거래', ''][x[4]] || '', direct: x[4] === 1, hi: x[5] === 1 };
  }

  /** D = { ix, price, rent, rentIx, life, poi, xy, zones, supply, recent(price_recent/{구}.json — 이번 달 신고 중 계약) } · key = {sd, code, dong, apt, band} · opt = { now } → R(리포트 숫자 묶음) | { err } */
  function build(D, key, opt) {
    opt = opt || {}; D = D || {};
    const P = PER(), ix = D.ix || {}, I = kst(opt.now);
    const units = (D.price && D.price.units) || [];
    const u = findUnit(units, key || {});
    if (!u) return { err: 'nounit', msg: '이 단지·평형의 실거래 자료를 찾지 못했어요.' };
    const months = (D.price && D.price.months) || ix.months || [];
    const sg = (ix.sgg || {})[u[0]] || {}, sido = sg.sido || '';
    const got = P.ymdOf((D.price && D.price.hist && D.price.hist.v) || ix.updated || '');
    const to = String((D.price && D.price.hist && D.price.hist.to) || ix.dataTo || months[months.length - 1] || '');
    /* 기간 끝 = 이 공개 자료에 실제로 들어 있는 마지막 계약일(같은 구 파일 전체의 개별 거래 날짜) — 달 단위로 끊지 않음(대표 12/20 '실제 자료가 있는 날짜까지').
       자료 끝 달·받은 날(coverEnd)을 넘지 않게. 개별 거래가 없으면 coverEnd */
    /* 이번 달(신고 중) 계약(price_recent/{구}.json, 엔진 apt_recent.py) — 대표 반복 지시(12/20) '지난달에서 끊지 말고 실제 마지막 계약일까지'.
       시세 파일 끝 달(to) 다음 날부터의 계약만 같은 평형 줄에 더함(해제 제외). 끝 달은 그 파일 마지막 계약일의 달 */
    const REC = D.recent && D.recent.u ? D.recent : null, TL = REC ? TLS() : null;
    const trOf = x => TL && TL.tradesWithRecent ? TL.tradesWithRecent(x, to, REC) : (Array.isArray(x[11]) ? x[11] : []);
    const rl = REC && P.okYmd(String(REC.last)) && String(REC.last) > P.monthEnd(to) ? String(REC.last) : '';
    const toR = rl ? rl.slice(0, 6) : to;
    const cap = rl ? P.coverEnd(toR, got, rl) : P.coverEnd(to, got); let last = '';
    units.forEach(x => trOf(x).forEach(t => { const d = String(t[0]); if (P.okYmd(d) && d <= cap && d > last) last = d; }));
    const end = last || cap;
    const win = P.priceWin(end, 12);
    const SUPD = D.supply && D.supply.u ? D.supply : null, supFor = a => supOf(SUPD, u[1], String(u[8] == null ? '' : u[8]), u[2], a);
    const all = trOf(u).map(x => tradeRow(x, supFor(+x[1]))).sort((a, b) => b.ymd.localeCompare(a.ymd));
    const in12 = all.filter(t => win && t.ymd >= win.from && t.ymd <= win.to);
    const st12 = in12;   // 시세 계산은 직거래까지 모든 거래(대표 지시 12/21 '모든 거래 그대로') — 직거래는 목록·최고·최저에 '직거래' 표시
    const R = { v: 1, product: PRODUCT.id, notes: [] };
    R.issued = { text: I.text, ymd: I.ymd, ko: I.ko };
    const rr = rentRowOf(D.rent, u), ext = rr && rr[11] && typeof rr[11] === 'object' ? rr[11] : {};
    R.danji = { apt: u[2], dong: u[1], code: u[0], sgg: sg.name || '', sido, addr: [sido, sg.name, u[1]].filter(Boolean).join(' '), band: u[3], area: +u[4], py: pyOf(+u[4]), jibun: u[8] || '',
      built: ext.by > 1900 ? +ext.by : null, bands: units.filter(x => x[0] === u[0] && x[1] === u[1] && x[2] === u[2]).sort((a, b) => a[4] - b[4]).map(x => ({ band: x[3], area: +x[4], n: +x[5] || 0 })),
      file: fileName(u[2], I.ymd) };
    { const cnt = new Map(); all.forEach(t => { if (t.sup) cnt.set(t.sup, (cnt.get(t.sup) || 0) + 1); }); const top = [...cnt.entries()].sort((x, y) => y[1] - x[1])[0];
      R.danji.sup = top ? top[0] : null; R.danji.pyeong = pyeongOf(R.danji.sup); R.danji.supKinds = cnt.size; R.danji.supSay = PYEONG_SAY; R.danji.supSrc = SUP_SRC; R.danji.supAt = D.supply && D.supply.at ? String(D.supply.at) : ''; }
    const lag = got && end && P.dayAdd(end, 1) <= got ? `이 공개 실거래 자료에 들어 있는 마지막 계약일은 ${P.dayKo(end)}이에요. ${P.mdKo(P.dayAdd(end, 1), got)} 이후 계약은 다음 자료 갱신 때 더해져요.` : '';
    R.period = { got, end, to: toR, from3: months[0] ? months[0] + '01' : '', win, label: P.priceLabel(win, got), note: [P.recentNote(win, got), lag].filter(Boolean).join(' '), lag,
      gotKo: P.dayKo(got), endKo: P.dayKo(end), span3: months.length ? `${P.dayKo(months[0] + '01')} ~ ${P.dayKo(end)} 계약` : '' };
    R.recent = all.slice(0, 10);   // 대표 12/20(#419): 유료 PDF 최신 실거래 10건(같은 평형·매매, 자료가 적으면 실제 건수)
    /* 기간별(마지막 계약일 기준 최근 1·3·6·12개월, 날짜 단위): 건수·중간값·3.3㎡당 중간값(직거래 포함, nDirect = 그중 직거래 수) — 표본 수를 함께 */
    R.periods = [1, 3, 6, 12].map(m => {
      const w = P.priceWin(end, m), tt = all.filter(t => w && t.ymd >= w.from && t.ymd <= w.to), st = tt;
      const ss = st.filter(t => t.ppaSup > 0);
      return { m, from: w ? w.from : '', to: w ? w.to : '', span: w ? `${P.dayKo(w.from)} ~ ${P.dayKo(w.to)}` : '', n: st.length, nDirect: tt.filter(t => t.direct).length,
        med: Math.round(median(st.map(t => t.amt))), medPpa: Math.round(median(st.map(t => t.ppa))), nSup: ss.length, medPpaSup: ss.length ? Math.round(median(ss.map(t => t.ppaSup))) : 0 };
    });
    /* 최근 1년 요약: 건수·중간값·3.3㎡당 중간값·최고·최저(직거래 포함) */
    const hiT = st12.slice().sort((a, b) => b.amt - a.amt || b.ymd.localeCompare(a.ymd))[0] || null;
    const loT = st12.slice().sort((a, b) => a.amt - b.amt || b.ymd.localeCompare(a.ymd))[0] || null;
    const ss12 = st12.filter(t => t.ppaSup > 0);
    R.sum12 = { n: st12.length, nDirect: in12.filter(t => t.direct).length, med: Math.round(median(st12.map(t => t.amt))), medPpa: Math.round(median(st12.map(t => t.ppa))),
      nSup: ss12.length, medPpaSup: ss12.length ? Math.round(median(ss12.map(t => t.ppaSup))) : 0,
      hi: hiT, lo: loT, label: R.period.label, few: st12.length < 3 };
    const H = u[12] && typeof u[12] === 'object' ? u[12] : null;
    R.allTime = H && Array.isArray(H.hi) ? { amt: +H.hi[0], ymd: String(H.hi[1]), date: ymdDot(H.hi[1]), area: +H.hi[2], ppa: ppaOf(+H.hi[0], +H.hi[2]), from: String(H.f || ''), fromKo: ymKo(H.f) } : null;
    /* 전세가율: 전월세 자료(rent) 덧붙임 jr = { r 비율, at 기준 달, s 매매 3개월 중간값, j 전세 3개월 중간값 } 그대로 */
    const J = ext.jr;
    R.jr = J && J.r > 0 && J.s > 0 && J.j > 0 ? { r: +J.r, pct: r1(J.r * 100), at: String(J.at || ''), atKo: ymKo(J.at), s: +J.s, j: +J.j } : null;
    /* 최근 전월세 */
    if (rr && Array.isArray(rr[10])) {
      const rgot = P.ymdOf((D.rent && D.rent.v) || '') || got, rcap = P.coverEnd(String((D.rent && D.rent.to) || to), rgot);
      let rlast = P.okYmd(String((D.rent && D.rent.last) || '')) && String(D.rent.last) <= rcap ? String(D.rent.last) : '';   // 엔진 #433 'last'(있으면)
      if (!rlast) (D.rent.units || []).forEach(x => (Array.isArray(x[10]) ? x[10] : []).forEach(t => { const d = String(t && t[0]); if (P.okYmd(d) && d <= rcap && d > rlast) rlast = d; }));
      const rend = rlast || rcap, rwin = P.priceWin(rend, 12);
      const rows = rr[10].filter(t => Array.isArray(t) && /^\d{8}$/.test(String(t[0])) && t[3] >= 0 && t[4] >= 0)
        .map(t => ({ ymd: String(t[0]), date: ymdDot(t[0]), area: +t[1], py: pyOf(+t[1]), floor: t[2] == null ? null : +t[2], dep: +t[3], mon: +t[4], kind: t[4] > 0 ? '월세' : '전세',
          type: ['신규', '갱신'][t[5]] || '', term: t[6] || '', prevDep: t[7] > 0 ? +t[7] : null, prevMon: t[8] > 0 ? +t[8] : null }))
        .sort((a, b) => b.ymd.localeCompare(a.ymd));
      const r12 = rows.filter(t => rwin && t.ymd >= rwin.from && t.ymd <= rwin.to), j12 = r12.filter(t => t.kind === '전세' && t.dep > 0), m12 = r12.filter(t => t.kind === '월세');
      R.rent = { recent: rows.slice(0, 5), win: rwin, label: P.priceLabel(rwin, rgot), n12: r12.length, nJ: j12.length, nM: m12.length,
        medJ: Math.round(median(j12.map(t => t.dep))), medMd: Math.round(median(m12.map(t => t.dep))), medMm: Math.round(median(m12.map(t => t.mon))),
        newN: r12.filter(t => t.type === '신규').length, renewN: r12.filter(t => t.type === '갱신').length, all12: r12,
        /* 전세 보증금 중간값을 신규·갱신 따로(단지 비교 패키지 — 갱신은 인상 상한이 있어 섞으면 시세가 낮게 보임) */
        jNew: (a => ({ n: a.length, med: Math.round(median(a)) }))(j12.filter(t => t.type === '신규').map(t => t.dep)), jRenew: (a => ({ n: a.length, med: Math.round(median(a)) }))(j12.filter(t => t.type === '갱신').map(t => t.dep)) };
    } else R.rent = null;
    /* 월별 추이(최근 3년): 3개월 중간 평당가·그 달 거래수·표본 적은 달(3개월 거래 3건 미만)·구 전체 중간값 */
    const c = counts(u[7]), s = Array.isArray(u[6]) ? u[6].slice() : [];
    const few = s.map((v, i) => v > 0 && ((c[i] || 0) + (c[i - 1] || 0) + (c[i - 2] || 0)) < 3);
    R.trend = { months: months.slice(), ppa: s, cnt: c, few, sgg: Array.isArray(sg.s) ? sg.s.slice(-months.length) : [], sggName: sg.name || '',
      total: c.reduce((a, b) => a + b, 0), n12: c.slice(-12).reduce((a, b) => a + b, 0), prev12: c.length >= 24 ? c.slice(-24, -12).reduce((a, b) => a + b, 0) : null,
      pending: P.isPending(months[months.length - 1], to) ? months[months.length - 1] : '' };
    /* 같은 동네 비교 단지: 같은 동·같은 평형, 최근 1년 거래 있는 곳(거래 많은 순). 3곳이 안 되면 같은 구 같은 평형 중 가까운 곳(좌표 있을 때) */
    const xyMap = (D.xy && D.xy.xy) || {}, myXy = xyMap[`${u[0]}|${u[1]}|${u[8]}`] || null;
    const comp = x => {
      const cc = counts(x[7]), n12 = cc.slice(-12).reduce((a, b) => a + b, 0), L = lastIn3(Array.isArray(x[6]) ? x[6] : []), rx = rentRowOf(D.rent, x), ex = rx && rx[11] && typeof rx[11] === 'object' ? rx[11] : {};
      const xy = xyMap[`${x[0]}|${x[1]}|${x[8]}`] || null;
      return { apt: x[2], dong: x[1], band: x[3], area: +x[4], jibun: x[8] || '', ppa: L.v, at: L.i >= 0 ? months[L.i] : '', n12, jr: ex.jr && ex.jr.r > 0 ? r1(ex.jr.r * 100) : null, jrAt: ex.jr ? String(ex.jr.at || '') : '',
        built: ex.by > 1900 ? +ex.by : null, dist: myXy && xy ? hav(myXy, xy) : null, same: x[1] === u[1], xy };
    };
    const me = comp(u); me.self = true;
    let pool = units.filter(x => x !== u && x[0] === u[0] && x[1] === u[1] && x[3] === u[3] && x[2] !== u[2]).map(comp).filter(x => x.n12 > 0 && x.ppa > 0).sort((a, b) => b.n12 - a.n12 || a.apt.localeCompare(b.apt));
    let compNote = `같은 ${u[1]}의 ${u[3]} 단지 중 최근 1년 거래가 있는 곳(거래 많은 순)`;
    if (pool.length < 3 && myXy) {
      const more = units.filter(x => x[0] === u[0] && x[1] !== u[1] && x[3] === u[3]).map(comp).filter(x => x.n12 > 0 && x.ppa > 0 && x.dist != null && x.dist <= 3000).sort((a, b) => a.dist - b.dist);
      if (more.length) { pool = pool.concat(more.slice(0, 5 - pool.length)); compNote += `, 모자라 같은 ${sg.name || '구'}에서 직선 3km 안 가까운 같은 평형 단지를 더했어요`; }
    }
    const list = pool.slice(0, 5), Sn = STN();
    [me].concat(list).forEach(x => {
      x.diff = !x.self && x.ppa > 0 && me.ppa > 0 ? { man: x.ppa - me.ppa, pct: Math.round((x.ppa - me.ppa) / me.ppa * 1000) / 10 } : null;   // 이 단지 대비 3.3㎡당 차이(원·%)
      const st = Sn && D.poi && x.xy ? Sn.nearest(D.poi, x.xy, { n: 1 })[0] : null; x.st = st ? { n: st.n, m: st.m } : null; delete x.xy;
    });
    R.comps = { me, list, note: compNote, sggPpa: lastIn3(R.trend.sgg).v };
    /* 지역 인구·수요(시·군·구 단위 — 단지 주민 통계 아님): 공개 index.json sgg.r.pp(통계청 국내인구이동·행정안전부 주민등록인구, 엔진 kosis_demo 요약) 그대로 */
    const pp = (sg.r && sg.r.pp) || null, ppv = k => pp && pp[k] && pp[k].v != null ? pp[k] : null;
    R.pop = { area: [sido, sg.name].filter(Boolean).join(' '), unit: '시·군·구',
      a3049: ppv('a3049') ? { pct: +pp.a3049.v, n: +pp.a3049.n || null, from: String(pp.a3049.y0 || ''), to: String(pp.a3049.ym || ''), fromKo: ymKo(pp.a3049.y0), toKo: ymKo(pp.a3049.ym), rk: pp.a3049.rk || null, of: pp.a3049.of || null } : null,
      a65: ppv('a65') ? { pct: +pp.a65.v, chg: pp.a65.c != null ? +pp.a65.c : null, atKo: ymKo(pp.a65.ym), rk: pp.a65.rk || null, of: pp.a65.of || null } : null,
      nm: ppv('nm') ? { n: Math.round(+pp.nm.v), atKo: ymKo(pp.nm.ym), rk: pp.nm.rk || null, of: pp.nm.of || null } : null,
      nm3049: ppv('nm3049') ? { n: Math.round(+pp.nm3049.v), atKo: ymKo(pp.nm3049.ym) } : null,
      pending: ['최근 12개월 월별 전입·전출·순이동', '최근 3년 연간 전입·전출 추이', '연령대별 인구 구성 전체', '1·2인 가구', '읍·면·동 단위 인구'] };
    R.pop.any = !!(R.pop.a3049 || R.pop.a65 || R.pop.nm);
    /* 생활환경(보유 자료만): 지하철역(직선·걸어서 추정), 학교·병원·공원·대형마트(직선) */
    const S = STN(), L = LIFE();
    let xy = myXy, prec = myXy ? 'exact' : null;
    if (!xy) { let sx = 0, sy = 0, n = 0; const pre = `${u[0]}|${u[1]}|`; for (const k in xyMap) if (k.indexOf(pre) === 0) { sx += +xyMap[k][0]; sy += +xyMap[k][1]; n++; } if (n) { xy = [sx / n, sy / n]; prec = 'dong'; } }
    const life = { prec, rows: [], st: [], stFar: null, stSrc: '', lifeSrc: '', miss: [] };
    if (S && D.poi && xy) {
      life.st = S.nearest(D.poi, xy, { n: 2 });
      if (!life.st.length) { const f = S.nearest(D.poi, xy, { n: 1, max: 5000 }); life.stFar = f[0] || null; }
      life.stSrc = S.asOf(D.poi);
    } else life.miss.push('지하철역');
    const lo = L && D.life ? L.unit(D.life, `${u[0]}|${u[1]}|${u[8]}`) : null;
    if (lo) { life.rows = L.rows(lo, D.life).map(r => ({ k: r.k, v: r.v, s: r.s })); life.lifeSrc = L.srcText(D.life, life.rows.map(r => r.s).filter(Boolean)); }
    ['배정 초등학교', '가까운 중학교', '가까운 고등학교', '병원·의원', '공원', '대형마트·백화점'].forEach(k => { if (!life.rows.some(r => r.k === k)) life.miss.push(k); });
    life.miss.push('버스 정류장');   // 이 리포트에는 넣지 않았어요(지도 화면에서 확인)
    R.life = life;
    /* 재건축·정비 단계: 서울시 정비사업 추진현황(서울만) — 같은 구에서 이름이 같거나 구역 경계 안에 단지 좌표가 있는 곳 */
    const Z = D.zones, seoul = String(u[0]).slice(0, 2) === '11';
    let zone = null;
    if (Z && Array.isArray(Z.z)) zone = Z.z.find(z => z.g === u[0] && ((z.umd === u[1] && norm(z.n) === norm(u[2])) || (myXy && z.poly && inPoly(myXy, z.poly)))) || null;
    R.miss = D.miss || {};
    R.redev = { miss: !!R.miss.zones, covered: seoul && !!Z, found: !!zone, asof: Z ? String(Z.asof || '') : '', asofKo: Z ? ymKo(Z.asof) : '', src: Z && Z.src && Z.src.stage ? Z.src.stage[0] : '',
      zone: zone ? { name: zone.n, type: (Z.types || {})[zone.t] || '', st: zone.st, stName: zone.sn || (Z.stages || {})[zone.st] || '', hist: (zone.h || []).slice().sort((a, b) => String(a[1]).localeCompare(String(b[1]))).map(h => ({ st: h[0], name: (Z.stages || {})[h[0]] || '', ym: String(h[1]), ko: ymKo(h[1]) })),
        old: zone.old || null, nw: zone.new || null, by: zone.poly && myXy && inPoly(myXy, zone.poly) ? 'poly' : 'name' } : null };
    /* 입주 예정(같은 시·군·구, 청약홈 공고) */
    const RI = D.rentIx, sup = RI && RI.sgg && RI.sgg[u[0]] && RI.sgg[u[0]].sup;
    R.supply = RI ? { rows: sup && Array.isArray(sup.rows) ? sup.rows.filter(r => r && r[1] > 0).slice().sort((a, b) => String(a[2]).localeCompare(String(b[2]))).map(r => ({ name: r[0], n: +r[1], ym: String(r[2]), ko: ymKo(r[2]) })) : [],
      total: sup ? +sup.n || 0 : 0, src: (RI.src && RI.src.sup) || '청약홈 분양정보(한국부동산원)', to: String(RI.to || ''), toKo: ymKo(RI.to) } : null;
    /* 규제지역(오늘 기준, assets/reg-zones.js) — 화면에 실려 있을 때만 */
    const REG = root.JDJ_REG; R.regulated = REG && typeof REG.regulated === 'function' ? { on: REG.regulated(String(u[0])) === true } : null;
    R.checklist = CHECK.slice();
    /* 출처·기준일 */
    const src = [];
    src.push({ t: '국토교통부 아파트 매매 실거래가(공공데이터포털)', at: got ? `${P.dayKo(got)}까지 신고된 거래` : '', use: '최근 거래·중간값·최고/최저·월별 추이·비교 단지' });
    if (R.rent) src.push({ t: '국토교통부 아파트 전월세 실거래가(공공데이터포털)', at: R.rent.label ? P.dayKo(P.ymdOf((D.rent && D.rent.v) || '') || got) + '까지 신고된 계약' : '', use: '최근 전월세·전세가율' });
    if (life.stSrc) src.push({ t: S.SRC.t, at: life.stSrc, use: '가까운 지하철역(직선 거리)' });
    if (life.lifeSrc) src.push({ t: life.lifeSrc.replace(/^출처:\s*/, ''), at: '', use: '학교·병원·공원·대형마트(직선 거리)' });
    if (R.redev.covered) src.push({ t: R.redev.src || '서울시 정비사업 추진현황', at: R.redev.asofKo ? R.redev.asofKo + ' 기준' : '', use: '재건축·재개발 단계' });
    if (R.supply) src.push({ t: R.supply.src, at: R.supply.toKo ? R.supply.toKo + ' 자료 기준' : '', use: '입주 예정 물량' });
    if (R.pop.any) src.push({ t: '통계청 국내인구이동통계(시군구별 이동자수) · 행정안전부 주민등록인구(시군구 5세별)', at: [R.pop.a3049 && R.pop.a3049.toKo, R.pop.nm && R.pop.nm.atKo].filter(Boolean)[0] ? [R.pop.a3049 && R.pop.a3049.toKo, R.pop.nm && R.pop.nm.atKo].filter(Boolean)[0] + ' 기준' : '', use: '지역 인구·수요(시·군·구 단위)' });
    src.push({ t: '구 전체 아파트 3.3㎡당 중간값: 같은 국토교통부 실거래가로 집예보가 집계', at: got ? `${P.dayKo(got)}까지 신고분` : '', use: '구 평균과 비교' });
    R.sources = src;
    R.limits = LIMITS.slice();
    if (life.prec === 'dong') R.notes.push('이 단지의 정확한 좌표가 자료에 없어 같은 동 아파트 단지들의 가운데 위치로 거리를 어림했어요.');
    if (!life.prec) R.notes.push(R.miss.xy ? '위치 자료를 불러오지 못해 생활환경 거리를 계산하지 못했어요. 리포트를 다시 열면 들어갈 수 있어요.' : '이 단지의 위치 자료가 없어 생활환경 거리를 계산하지 못했어요.');
    R.appendix = { trades12: in12, rents12: R.rent ? R.rent.all12.slice(0, 80) : [] };
    if (R.rent) delete R.rent.all12;
    return R;
  }

  const CHECK = [
    { t: '등기부등본(등기사항전부증명서)', d: '계약 직전에 다시 떼어 소유자·근저당·압류·가압류·신탁이 있는지 확인해요. 잔금 날에도 한 번 더 봐요.', link: 'jeonse/safety/', lk: '집예보 등기부 쉽게 읽기(직접 뗀 PDF는 무료)', ext: 'https://www.iros.go.kr/', ek: '인터넷등기소' },
    { t: '건축물대장', d: '전용면적·용도·위반건축물 표시가 있는지 확인해요.', ext: 'https://www.gov.kr/', ek: '정부24' },
    { t: '실제 거래와 매물 가격 비교', d: '이 리포트의 최근 거래·3.3㎡당 값과 지금 나온 매물 가격의 차이를 확인해요. 같은 단지라도 층·동·향·수리 상태에 따라 차이가 커요.' },
    { t: '대출 한도·이자', d: '내 소득·주택 수로 실제 한도가 달라져요. 은행 상담 전에 집예보 대출 계산기로 미리 확인해요.', link: 'loan/', lk: '집예보 대출 한도 계산' },
    { t: '세금', d: '취득세·재산세·종부세·양도세는 주택 수와 지역에 따라 달라져요.', link: 'tax/', lk: '집예보 세금 계산' },
    { t: '관리비·장기수선충당금', d: '공동주택관리정보시스템(K-apt)에서 이 단지 관리비 수준을 확인해요.', ext: 'https://www.k-apt.go.kr/', ek: 'K-apt' },
    { t: '규제·허가 여부', d: '규제지역(조정대상지역·투기과열지구)과 토지거래허가구역이면 대출·실거주 조건이 달라져요. 토지이음에서 확인해요.', ext: 'https://www.eum.go.kr/', ek: '토지이음' },
    { t: '전세를 끼고 사거나 전세를 줄 때', d: '전세가율과 최근 전세 계약을 보고 보증금 반환 위험을 따져요. 세입자가 있으면 임대차 계약서와 확정일자를 확인해요.' },
    { t: '재건축·재개발 단지', d: '조합원 지위 양도 제한, 분담금, 이주 시기를 조합·구청에 확인해요.' }
  ];
  const LIMITS = [
    '국토교통부 실거래는 계약 뒤 30일 안에 신고돼요. 가장 최근 달은 신고가 더 들어올 수 있어 건수·중간값이 바뀔 수 있어요.',
    '해제(취소) 신고된 거래는 뺐어요. 직거래는 빼지 않고 목록·중간값·최고·최저·월별 시세 계산에 모두 넣었고, 목록과 최고·최저에 직거래라고 표시했어요.',
    '3.3㎡당 가격은 두 가지로 적었어요: 평형 기준 = 금액 × 3.305785 ÷ 공급면적(건축물대장), 전용 기준 = 금액 × 3.305785 ÷ 전용면적. 같은 집이라도 전용 기준이 더 높게 나와요. 공급면적을 확인하지 못한 거래는 \'평형 확인 중\'으로 두고 전용 기준만 적었어요.',
    '평형은 건축물대장 공급면적 ÷ 3.305785를 반올림한 정수예요. 분양 때 부르던 평형과 1평 안팎 다를 수 있어요.',
    '월별 시세는 그 달까지 3개월 실거래 3.3㎡당 값의 중간값이에요. 3개월 거래가 3건 미만인 달은 표본이 적다고 표시했어요.',
    '거리는 모두 직선 거리예요. 걸어서 몇 분은 직선 거리 × 1.3 ÷ 분당 67m로 어림한 값이라 실제 길과 달라요.',
    '정비사업 단계는 서울시 자료만 있어요. 다른 지역은 시·군·구청 안내에서 확인해 주세요.',
    '이 리포트는 공공 자료를 정리한 참고 자료예요. 앞으로의 가격을 말하지 않으며, 사고팔기를 권하지 않아요.'
  ];

  /* ---------- 2) 화면(웹 열람) HTML — PDF 와 같은 내용·같은 순서 ---------- */
  function html(R) {
    if (!R || R.err) return `<div class="msg err">${esc((R && R.msg) || '리포트를 만들지 못했어요.')}</div>`;
    const d = R.danji, s = R.sum12, tbl = (head, rows) => `<div class="drw"><table class="drt"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
    const tr = cells => `<tr>${cells.map((c, i) => `<td${i ? ' class="n"' : ''}>${c}</td>`).join('')}</tr>`;
    const fl = f => f == null ? '-' : f + '층';
    const tradeRows = list => list.map(t => tr([esc(t.date), esc(fl(t.floor)), t.pyeong ? `<b>${t.pyeong}평형</b><small>공급 ${Math.round(t.sup * 10) / 10}㎡ · 전용 ${t.area}㎡</small>` : `평형 확인 중<small>전용 ${t.area}㎡</small>`, `<b>${esc(won(t.amt))}</b>${t.direct ? '<small>직거래</small>' : ''}${t.hi ? '<small>신고가</small>' : ''}`, t.ppaSup ? `${esc(manTxt(t.ppaSup))}<small>전용 기준 ${esc(manTxt(t.ppa))}</small>` : `${esc(manTxt(t.ppa))}<small>전용 기준</small>`]));
    const rentRows = list => list.map(t => tr([esc(t.date) + (t.type ? `<small>${t.type}</small>` : ''), esc(fl(t.floor)), `${t.area}㎡`, t.kind === '전세' ? `전세 <b>${esc(won(t.dep))}</b>` : `보증금 ${esc(won(t.dep))}<br>월 <b>${t.mon.toLocaleString('ko-KR')}만 원</b>`,
      esc(t.type === '갱신' && (t.prevDep || t.prevMon) ? `종전 ${t.prevDep ? won(t.prevDep) : ''}${t.prevMon ? ' · 월 ' + t.prevMon + '만' : ''}` : '-')]));
    const out = [];
    out.push(`<section class="drs drs-cover"><div class="dr-ey">단지 리포트(검증 자료)</div><h2>${esc(d.apt)}</h2><p>${esc(d.addr)} · ${d.pyeong ? `${d.pyeong}평형(공급 ${Math.round(d.sup * 10) / 10}㎡ · 전용 ${d.area}㎡)` : `${esc(d.band)} · 전용 ${d.area}㎡ · 평형 확인 중`}${d.built ? ` · ${d.built}년 준공` : ''}</p><p class="dr-sub">발행 ${esc(R.issued.ko)}(한국 시간) · ${esc(R.period.gotKo)}까지 신고된 실거래 기준</p></section>`);
    out.push(`<section class="drs"><h3>1. 한눈에 요약</h3><dl class="drk">
      <div><dt>최근 1년 거래 중간값</dt><dd>${s.n ? esc(won(s.med)) : '거래 없음'}<small>${s.n}건 · 3.3㎡당 가격 ${s.nSup ? '평형 ' + esc(manTxt(s.medPpaSup)) + ' · ' : ''}전용 ${s.n ? esc(manTxt(s.medPpa)) : '-'}</small></dd></div>
      <div><dt>최근 1년 최고가</dt><dd>${s.hi ? esc(won(s.hi.amt)) : '-'}<small>${s.hi ? esc(s.hi.date + ' · ' + fl(s.hi.floor) + (s.hi.direct ? ' · 직거래' : '')) : ''}</small></dd></div>
      <div><dt>최근 1년 최저가</dt><dd>${s.lo ? esc(won(s.lo.amt)) : '-'}<small>${s.lo ? esc(s.lo.date + ' · ' + fl(s.lo.floor) + (s.lo.direct ? ' · 직거래' : '')) : ''}</small></dd></div>
      <div><dt>전세가율</dt><dd>${R.jr ? R.jr.pct + '%' : R.miss && R.miss.rent ? '확인 못 함' : '자료 없음'}<small>${R.jr ? esc(`${R.jr.atKo} 기준 · 매매 ${won(R.jr.s)} · 전세 ${won(R.jr.j)}`) : ''}</small></dd></div></dl>
      <p class="dr-note">기간: ${esc(s.label)}${s.nDirect ? ` · 직거래 ${s.nDirect}건 포함` : ''}${R.period.note ? ' · ' + esc(R.period.note) : ''}</p>
      ${R.allTime ? `<p class="dr-note">자료에 있는 가장 높은 거래(${esc(R.allTime.fromKo)}부터): ${esc(won(R.allTime.amt))} · ${esc(R.allTime.date)} · 전용 ${R.allTime.area}㎡</p>` : ''}
      <h4>기간별 매매 거래(같은 평형, 직거래 포함)</h4>${tbl(['기간', '건수', '중간값', '3.3㎡당 가격(평형/전용)'], R.periods.map(p => tr([`최근 ${p.m}개월<small>${esc(p.span)}</small>`, p.n + '건' + (p.nDirect ? `<small>직거래 ${p.nDirect}건 포함</small>` : ''), p.n ? `<b>${esc(won(p.med))}</b>` : '거래 없음', p.n ? `${p.nSup ? esc(manTxt(p.medPpaSup)) : '평형 확인 중'}<small>전용 기준 ${esc(manTxt(p.medPpa))}</small>` : '-'])))}
      <h4>최신 매매 실거래 ${R.recent.length}건</h4>${R.recent.length ? tbl(['계약일', '층', '평형(공급·전용)', '거래 금액', '3.3㎡당 가격(평형/전용)'], tradeRows(R.recent)) + `<p class="dr-note">${esc(PYEONG_SAY)} ${esc(SUP_SRC)}</p>` : '<p class="dr-note">최근 3년 개별 거래가 없어요.</p>'}</section>
      <section class="drs"><h3>2. 전세·월세</h3>${R.jr ? `<p>전세가율 <b>${R.jr.pct}%</b> — ${esc(R.jr.atKo)} 기준 3개월 중간값: 매매 ${esc(won(R.jr.s))} · 전세 ${esc(won(R.jr.j))} · 차이 ${esc(won(R.jr.s - R.jr.j))}</p>` : ''}${R.rent && R.rent.recent.length ? tbl(['계약일', '층', '전용', '보증금·월세', '갱신 전'], rentRows(R.rent.recent.slice(0, 5))) + `<p class="dr-note">${esc(R.rent.label)} · 전세 ${R.rent.nJ}건(중간값 ${R.rent.nJ ? esc(won(R.rent.medJ)) : '-'}) · 월세 ${R.rent.nM}건 · 신규 ${R.rent.newN}건 · 갱신 ${R.rent.renewN}건</p>` : R.miss && R.miss.rent ? '<p class="dr-note">전월세 자료를 불러오지 못했어요. 계약이 없다는 뜻이 아니에요. 리포트를 다시 열면 들어갈 수 있어요.</p>' : '<p class="dr-note">확보한 자료에서 이 평형의 전월세 계약을 찾지 못했어요(계약이 없다는 뜻은 아니에요).</p>'}</section>`);
    out.push(`<section class="drs"><h3>3. 가격·거래량 흐름(최근 3년)</h3>${svgTrend(R)}${svgVol(R)}<p class="dr-note">${esc(R.period.span3)} · 선 = 그 달까지 3개월 실거래 3.3㎡당 중간값, 빈 동그라미 = 3개월 거래 3건 미만(표본 적음) · 점선 = ${esc(R.trend.sggName)} 전체 아파트${R.trend.pending ? ` · ${esc(ymKo(R.trend.pending))}은 아직 신고 중` : ''}</p></section>`);
    const cr = [R.comps.me].concat(R.comps.list);
    out.push(`<section class="drs"><h3>4. 같은 동네 비교 단지</h3>${R.comps.list.length ? tbl(['단지', '3.3㎡당', '차이', '전세가율', '1년 거래', '준공'], cr.map(x => tr([`${x.self ? '<b>' : ''}${esc(x.apt)}${x.self ? '(이 단지)</b>' : ''}<small>${esc(x.dong)}${x.dist != null && !x.self ? ' · 직선 ' + (x.dist >= 1000 ? (x.dist / 1000).toFixed(1) + 'km' : Math.round(x.dist / 10) * 10 + 'm') : ''}${x.st ? ' · ' + esc(x.st.n) : ''}</small>`, x.ppa ? esc(manTxt(x.ppa)) : '-', x.self ? '기준' : x.diff ? `${x.diff.pct > 0 ? '+' : ''}${x.diff.pct}%` : '-', x.jr != null ? x.jr + '%' : '-', x.n12 + '건', x.built ? x.built + '년' : '-']))) + `<p class="dr-note">${esc(R.comps.note)} · 3.3㎡당 = 최근 3개월 실거래 중간값${R.comps.sggPpa ? ` · ${esc(R.trend.sggName)} 전체 아파트 ${esc(manTxt(R.comps.sggPpa))}` : ''}</p>` : '<p class="dr-note">같은 동네에서 최근 1년 같은 평형 거래가 있는 다른 단지를 찾지 못했어요.</p>'}</section>`);
    const Pp = R.pop, pl = [];
    if (Pp.a3049) pl.push(['30~40대 인구', `${Pp.a3049.n ? Pp.a3049.n.toLocaleString('ko-KR') + '명 · ' : ''}${Pp.a3049.fromKo}~${Pp.a3049.toKo} ${Pp.a3049.pct > 0 ? '+' : ''}${Pp.a3049.pct}%`]);
    if (Pp.a65) pl.push(['65세 이상 비중', `${Pp.a65.pct}% · ${Pp.a65.atKo}`]);
    if (Pp.nm) pl.push(['최근 1년 순이동(전입-전출)', `${Pp.nm.n > 0 ? '+' : ''}${Pp.nm.n.toLocaleString('ko-KR')}명 · ${Pp.nm.atKo}까지`]);
    if (Pp.nm3049) pl.push(['그중 30~40대', `${Pp.nm3049.n > 0 ? '+' : ''}${Pp.nm3049.n.toLocaleString('ko-KR')}명`]);
    out.push(`<section class="drs"><h3>5. 지역 인구·수요(${esc(Pp.area)} · 시·군·구 단위)</h3>${pl.length ? `<dl class="drl">${pl.map(r => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl>` : '<p>미확인</p>'}<p class="dr-note">단지 주민 통계가 아니라 시·군·구 전체 통계예요(행정안전부 주민등록인구·통계청 국내인구이동). 준비 중: ${esc(Pp.pending.join(' · '))}</p></section>`);
    const L = R.life, lrows = [];
    L.st.forEach(x => lrows.push([`지하철역`, `${esc(x.n)}${x.ln ? `(${esc(x.ln)})` : ''} 직선 ${x.m >= 1000 ? (x.m / 1000).toFixed(1) + 'km' : Math.round(x.m / 10) * 10 + 'm'} · 걸어서 약 ${x.w}분(추정)`]));
    if (!L.st.length && L.stFar) lrows.push(['지하철역', `직선 1.5km 안에 없어요 — 가장 가까운 곳 ${esc(L.stFar.n)} 직선 ${(L.stFar.m / 1000).toFixed(1)}km`]);
    L.rows.forEach(r => lrows.push([esc(r.k), esc(r.v)]));
    out.push(`<section class="drs"><h3>6. 생활환경(보유 자료)</h3>${lrows.length ? `<dl class="drl">${lrows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}</dl>` : ''}<p class="dr-note">미확인: ${esc(L.miss.join(' · '))} · 거리는 직선 거리, 걸어서 몇 분은 어림값이에요.${R.notes.length ? ' ' + esc(R.notes.join(' ')) : ''}</p></section>`);
    const Z = R.redev;
    out.push(`<section class="drs"><h3>7. 재건축·정비 단계와 입주 예정</h3><p>${Z.found ? `<b>${esc(Z.zone.name)}</b> ${esc(Z.zone.type)} — 지금 <b>${esc(Z.zone.stName)}</b> 단계(10단계 중 ${Z.zone.st}단계)${Z.zone.hist.length ? ' · ' + esc(Z.zone.hist.map(h => `${h.name} ${h.ko}`).join(' → ')) : ''}${Z.zone.old && Z.zone.nw ? ` · 기존 ${Z.zone.old.toLocaleString('ko-KR')}세대 → 계획 ${Z.zone.nw.toLocaleString('ko-KR')}세대` : ''}` : Z.covered ? '서울시 정비사업 추진현황에 이 단지 이름·구역이 없어요(진행 중인 정비사업 없음으로 확인됨).' : (Z.miss ? '정비사업 단계 자료를 불러오지 못해 확인하지 못했어요. 진행 중인 사업이 없다는 뜻이 아니에요.' : '정비사업 단계 자료는 지금 서울시 자료만 있어요. 이 지역은 미확인이에요 — 시·군·구청 정비사업 안내에서 확인해 주세요.')}</p>
      <p>${R.supply ? (R.supply.rows.length ? `${esc(d.sgg)} 입주 예정(청약홈 공고): ${R.supply.rows.map(r => `${esc(r.name)} ${r.n.toLocaleString('ko-KR')}세대(${esc(r.ko)})`).join(' · ')}` : `${esc(d.sgg)}: 청약홈 공고 기준 앞으로 24개월 안 입주 예정 단지가 자료에 없어요.`) : '입주 예정 자료: 미확인'}</p></section>`);
    out.push(`<section class="drs"><h3>8. 계약 전 확인할 점</h3><ol class="drc">${R.checklist.map(c => `<li><b>${esc(c.t)}</b> ${esc(c.d)}${c.link ? ` <a href="${esc(JB.SITE + c.link)}">${esc(c.lk)}</a>` : ''}${c.ext ? ` <a href="${esc(c.ext)}" target="_blank" rel="noopener">${esc(c.ek)}</a>` : ''}</li>`).join('')}</ol></section>`);
    out.push(`<section class="drs"><h3>9. 자료 출처·기준일·한계</h3><ul class="drsrc">${R.sources.map(x => `<li><b>${esc(x.t)}</b>${x.at ? ' · ' + esc(x.at) : ''} — ${esc(x.use)}</li>`).join('')}</ul><ul class="drlim">${R.limits.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>`);
    return `<div class="drpt">${out.join('')}</div>`;
  }
  /* 화면용 SVG(가격 흐름) — PDF 는 같은 숫자로 assets/danji-report-pdf.js 가 그림 */
  function svgTrend(R) {
    const T = R.trend, v = T.ppa.map((y, i) => [i, y]).filter(p => p[1] > 0);
    if (v.length < 2) return '<p class="dr-note">거래가 적어 가격 흐름 그래프를 그리지 않았어요.</p>';
    const W = 640, H = 190, Lm = 52, Rm = 10, Tm = 12, Bm = 26, n = T.ppa.length - 1;
    const sg = T.sgg.map((y, i) => [i, y]).filter(p => p[1] > 0), ys = v.map(p => p[1]).concat(sg.map(p => p[1]));
    const y0 = Math.min(...ys) * 0.96, y1 = Math.max(...ys) * 1.04, sx = x => Lm + x / n * (W - Lm - Rm), sy = y => Tm + (1 - (y - y0) / (y1 - y0 || 1)) * (H - Tm - Bm);
    const path = a => a.map((p, i) => (i ? 'L' : 'M') + sx(p[0]).toFixed(1) + ' ' + sy(p[1]).toFixed(1)).join(' ');
    const ticks = [y0, (y0 + y1) / 2, y1].map(y => `<text x="${Lm - 6}" y="${sy(y) + 4}" text-anchor="end">${Math.round(y).toLocaleString('ko-KR')}</text><line x1="${Lm}" x2="${W - Rm}" y1="${sy(y)}" y2="${sy(y)}" stroke="#E5E8EB"/>`).join('');
    const xl = [0, Math.round(n / 2), n].map(i => `<text x="${sx(i)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === n ? 'end' : 'middle'}">${ymDot(T.months[i])}</text>`).join('');
    const dots = v.map(p => `<circle cx="${sx(p[0]).toFixed(1)}" cy="${sy(p[1]).toFixed(1)}" r="3" fill="${T.few[p[0]] ? '#fff' : '#4338CA'}" stroke="#4338CA" stroke-width="1.5"/>`).join('');
    return `<svg class="dr-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 3년 3.3㎡당 실거래 중간값(만원)"><g font-size="11" fill="#6B7684">${ticks}${xl}</g>${sg.length > 1 ? `<path d="${path(sg)}" fill="none" stroke="#9AA4B2" stroke-width="1.5" stroke-dasharray="4 3"/>` : ''}<path d="${path(v)}" fill="none" stroke="#4338CA" stroke-width="2"/>${dots}</svg>`;
  }
  function svgVol(R) {
    const T = R.trend, W = 640, H = 110, Lm = 52, Rm = 10, Tm = 8, Bm = 22, n = T.cnt.length, mx = Math.max(1, ...T.cnt);
    if (!T.total) return '';
    const bw = (W - Lm - Rm) / n;
    const bars = T.cnt.map((c, i) => c > 0 ? `<rect x="${(Lm + i * bw + 1).toFixed(1)}" y="${(Tm + (1 - c / mx) * (H - Tm - Bm)).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${((c / mx) * (H - Tm - Bm)).toFixed(1)}" fill="${T.pending && T.months[i] === T.pending ? '#C7CCF5' : '#6E78D8'}"/>` : '').join('');
    return `<svg class="dr-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="월별 매매 거래 건수"><g font-size="11" fill="#6B7684"><text x="${Lm - 6}" y="${Tm + 8}" text-anchor="end">${mx}건</text><text x="${Lm - 6}" y="${H - Bm}" text-anchor="end">0</text><text x="${Lm}" y="${H - 6}">${ymDot(T.months[0])}</text><text x="${W - Rm}" y="${H - 6}" text-anchor="end">${ymDot(T.months[n - 1])}</text></g><line x1="${Lm}" x2="${W - Rm}" y1="${H - Bm}" y2="${H - Bm}" stroke="#D1D6DB"/>${bars}</svg>`;
  }

  /* ---------- 3) 브라우저에서 자료 모으기 ---------- */
  const CACHE = {};
  /* BAD: 파일이 없는 것(404)이 아니라 연결·서버 오류로 못 받은 주소 — 리포트에 '없어요'가 아니라 '불러오지 못해 확인 못 함'으로 적기 위함(2027-01-02) */
  const BAD = {};
  function getJ(u) { if (!CACHE[u]) CACHE[u] = fetch(u, { cache: 'no-cache' }).then(r => { delete BAD[u]; if (r.ok) return r.json(); if (r.status !== 404) BAD[u] = 1; return null; }).catch(() => { BAD[u] = 1; return null; }).then(j => { if (!j) delete CACHE[u]; return j; }); return CACHE[u]; }
  function rentQPath(code, dong, apt) { let h = 0; for (const ch of `${dong}|${apt}`) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0; return `rent/q/${code}/${h % 8}.json`; }
  /** key(문자열 또는 {sd, code, dong, apt, band}) → Promise<R> */
  async function load(key, opt) {
    const k = typeof key === 'string' ? keyParse(key) : key; if (!k) return { err: 'key', msg: '단지 정보를 읽지 못했어요.' };
    const B = (opt && opt.base) || JB.DATA + 'data/';
    const [ix, price] = await Promise.all([getJ(B + 'index.json'), getJ(B + 'price/' + k.code + '.json')]);
    if (!ix || !price) return { err: 'data', msg: '실거래 자료를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.' };
    const u = findUnit(price.units || [], k), aptName = u ? u[2] : k.apt;
    /* 전월세는 구 파일 전체(비교 단지 전세가율까지 같은 파일에서) — 못 받으면 이 단지 조각이라도 */
    let rent = await getJ(B + 'rent/' + k.code + '.json');
    if (!rent) rent = await getJ(B + rentQPath(k.code, k.dong, aptName));
    const [rentIx, life, poi, xy, zones, supply, recent] = await Promise.all([getJ(B + 'rent/index.json'), getJ(B + 'life/' + k.sd + '.json'), getJ(B + 'poi/' + k.sd + '.json'), getJ(B + k.sd + '_xy.json'), String(k.code).slice(0, 2) === '11' ? getJ(B + 'redev/zones.json') : null, getJ(B + 'supply/index.json').then(j => { const e = j && j.sgg && j.sgg[k.code]; return e && e.files === false ? null : getJ(B + 'supply/' + k.code + '.json'); }), getJ(B + 'price_recent/' + k.code + '.json')]);
    const bad = p => !!BAD[B + p], miss = { rent: !rent && (bad('rent/' + k.code + '.json') || bad(rentQPath(k.code, k.dong, aptName))), zones: !zones && String(k.code).slice(0, 2) === '11' && bad('redev/zones.json'), xy: !xy && bad(k.sd + '_xy.json') };
    return build({ ix, price, rent, rentIx, life, poi, xy, zones, supply, recent, miss }, k, opt);
  }

  const API = { supOf, pyeongOf, ppaSupOf, PYC, PYEONG_SAY, SUP_SRC, build, load, keyParse, fileName, findUnit, html, won, manTxt, ymDot, ymKo, kst, FIELDS, NO_FV, PY, PRODUCT, CHECK, LIMITS, ppaOf, pyOf, median, counts };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_DRPT = API;
})(typeof window !== 'undefined' ? window : globalThis);
