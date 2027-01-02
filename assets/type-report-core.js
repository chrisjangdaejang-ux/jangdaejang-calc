/* 집예보 '유형별 리포트(검증 자료)' — 아파트 말고 다른 부동산 유형의 리포트 숫자를 모으는 곳(견본 PDF 만들기·시험이 같은 함수를 씀)
   대표 2026-12-20(calc #419): '유료 상품은 자료를 정말 잘 만들어야 한다 — 가상 시안 말고 실제 집예보 데이터로 고객 주문처럼 유형별 PDF'.
   ─────────────────────────────────────────────────────────────
   ★ 이 파일은 미래가치 점수·예측·순위·전망을 읽지도 쓰지도 않아요(엔진의 착공 예상 연도 sp, 점수 sc 칸도 읽지 않음).
   ★ 숫자는 공개 자료 값 그대로이거나 그 고르기·세기·중간값·단위 환산(3.3㎡ = 3.3058㎡)뿐이에요. 자료가 없는 칸은 '자료 부족'으로 적어요(짐작해 채우지 않음).
   ★ 지번은 어디에도 쓰지 않아요(건물 이름이 지번 꼴이면 '동 + 유형'으로 부름). 토지는 개별 거래를 싣지 않고 읍·면·동 집계만 써요(land_feed 공개 규칙).
   면적 기준(대표 12/20): 오피스텔·빌라·구분상가 = 전용 · 재개발 = 대지지분 · 단독·다가구·통건물 = 대지(+ 연면적 함께) · 토지 = 토지 면적.
   기간은 달 이름이 아니라 실제 계약 날짜로(assets/period-core.js: '2025년 12월 1일 ~ 2026년 11월 30일 계약 · 12월 20일까지 신고된 거래 기준').
   자료(모두 공개 jangdaejang-data data/ — 필드 설명은 각 화면 코어 파일 머리말과 같음):
     offi/{구}.json(assets/offi-core.js) · villa/{구}.json · villa/h/{구}.json(assets/villa-core.js) · rent/v|o|d/{구}.json(assets/oneroom-core.js)
     house/{구}.json(assets/volume-core.js) · comm/{구}.json(assets/comm-core.js) · bmap/{구}.json(assets/bldmap-core.js) · land/{구}.json(assets/land-core.js)
     presale/{구}.json(assets/volume-core.js) · bunyang/notices.json · redev/zone/{id}.json · index.json(시·군·구 인구 r.pp) · life/{시·도}.json · poi/{시·도}.json · {시·도}_xy.json
   window.JDJ_TRPT = { build, KINDS, NO_FV, util } · node require 됨 */
(function (root) {
  'use strict';
  const req = n => (typeof require === 'function' ? require('./' + n) : null);
  const PER = () => root.JDJ_PERIOD || req('period-core.js');
  const REG = () => root.JDJ_REG || req('reg-zones.js');
  const PY = 3.3058;
  const NO_FV = /미래\s*가치|점수|예측|전망|오를\s*이유|적중|상승\s*여력|저평가|고평가|추천\s*(단지|매물)|매수\s*추천|매도\s*추천|실시간/;
  const KINDS = {
    offi: { name: '오피스텔', basis: '전용면적' }, villa: { name: '빌라(연립·다세대)', basis: '전용면적' }, redev: { name: '재개발 구역', basis: '대지지분' },
    house: { name: '단독·다가구', basis: '대지면적(연면적 함께)' }, shop: { name: '구분상가', basis: '전용면적' }, bldg: { name: '통건물(꼬마빌딩)', basis: '대지면적(연면적 함께)' },
    land: { name: '토지', basis: '토지 면적' }, oneroom: { name: '원룸·투룸(전월세)', basis: '전용면적' }, presale: { name: '아파트 분양권', basis: '전용면적' }
  };

  /* ---------- 작은 도우미 ---------- */
  const median = a => { const s = a.filter(v => isFinite(v) && v != null).slice().sort((x, y) => x - y), n = s.length; if (!n) return null; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const r1 = v => Math.round(v * 10) / 10;
  const ppaOf = (amt, area) => (amt > 0 && area > 0) ? Math.round(amt / area * PY) : 0;   // 3.3㎡당(만원)
  const pyOf = a => a > 0 ? r1(a / PY) : 0;
  const n0 = v => Math.round(+v || 0).toLocaleString('ko-KR');
  function won(man) {
    man = Math.round(+man || 0); if (man <= 0) return '0원';
    const e = Math.floor(man / 10000), r = man % 10000;
    return e ? `${e.toLocaleString('ko-KR')}억${r ? ' ' + r.toLocaleString('ko-KR') + '만' : ''} 원` : `${r.toLocaleString('ko-KR')}만 원`;
  }
  const man = v => v == null ? '-' : `${n0(v)}만 원`;
  const dotDate = d => { const s = String(d); return `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}`; };
  const ymDot = ym => `${String(ym).slice(0, 4)}.${String(ym).slice(4, 6)}`;
  const ymKo = ym => { const s = String(ym || ''); return s.length >= 6 ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월` : ''; };
  const m2 = a => `${r1(a)}㎡`;
  const isJibunName = n => !n || /^\(?\s*(산\s*)?[\d\-\s,]+\)?$/.test(String(n).trim()) || /\(\s*[\d\-]+\s*\)\s*$/.test(String(n));
  const fl = f => f == null || f === '' ? '-' : +f < 0 ? `지하 ${-f}층` : `${f}층`;
  function kst(now) { const t = new Date((now ? +now : Date.now()) + 9 * 3600000).toISOString(); return { text: `${t.slice(0, 10)} ${t.slice(11, 16)}`, ymd: t.slice(0, 10).replace(/-/g, ''), ko: `${t.slice(0, 4)}년 ${+t.slice(5, 7)}월 ${+t.slice(8, 10)}일 ${t.slice(11, 16)}` }; }
  function monthsBack(endYm, n) { const P = PER(), out = []; for (let i = n - 1; i >= 0; i--) out.push(P.ymAdd(endYm, -i)); return out; }
  const inWin = (t, w) => w && t.ymd >= w.from && t.ymd <= w.to;
  /** bmap 줄의 동·용도·용도지역 칸은 색인(bm.d·bm.u·bm.z) → 글자로 */
  const bmRows = (bm, kk) => ((bm && bm[kk]) || []).map(r => { const x = r.slice(); x[0] = bm.d[r[0]]; x[2] = bm.u[r[2]]; x[3] = bm.z[r[3]]; return x; });

  /** 기간 끝: 자료(같은 파일)에 실제로 있는 마지막 계약일 — 자료 끝 달 마지막 날·받은 날을 넘지 않게 */
  function endOf(dates, to, got) {
    const P = PER(), cap = P.coverEnd(to, got); let last = '';
    dates.forEach(d => { d = String(d); if (P.okYmd(d) && d <= cap && d > last) last = d; });
    return last || cap;
  }
  /** 기간 묶음: 1·3·6·12개월(마지막 계약일 기준, 날짜 단위) */
  function periodsOf(trades, end, opt) {
    const P = PER(); opt = opt || {};
    return [1, 3, 6, 12].map(m => {
      const w = P.priceWin(end, m), tt = trades.filter(t => inWin(t, w)), st = tt.filter(t => !t.excl);
      return { m, span: w ? `${P.dayKo(w.from)} ~ ${P.dayKo(w.to)}` : '', n: st.length, nx: tt.length - st.length,
        med: median(st.map(t => t.amt)), medPpa: median(st.map(t => t.ppa).filter(v => v > 0)), medPpa2: opt.ppa2 ? median(st.map(t => t.ppa2).filter(v => v > 0)) : null };
    });
  }
  /** 월별: 건수(모든 신고) · 그 달까지 3개월 3.3㎡당 중간값(제외 거래 빼고) — 거래가 없는 달은 null(0원으로 그리지 않음) */
  function monthly(trades, months, valKey) {
    valKey = valKey || 'ppa';
    const byM = {}; trades.forEach(t => { const ym = t.ymd.slice(0, 6); (byM[ym] = byM[ym] || []).push(t); });
    const cnt = months.map(ym => (byM[ym] || []).length);
    const val = [], few = [];
    months.forEach((ym, i) => {
      const P = PER(), w = [P.ymAdd(ym, -2), P.ymAdd(ym, -1), ym], s = [];
      w.forEach(m => (byM[m] || []).forEach(t => { if (!t.excl && t[valKey] > 0) s.push(t[valKey]); }));
      val.push(s.length ? Math.round(median(s)) : null); few.push(s.length > 0 && s.length < 3);
    });
    return { months, cnt, val, few };
  }
  function regBlock(code, kind, date) {
    const R = REG(); if (!R) return [];
    const s = R.status(code, date), rows = [];
    const yn = v => v === true ? '지정' : v === false ? '아님' : '일부 지역(확인 필요)';
    rows.push(['조정대상지역', yn(s.adj)]); rows.push(['투기과열지구', yn(s.ovh)]);
    const thp = R.thpRows(code, date) || {}, thAll = (s.rows || []).find(r => r.t === 'thp' && r.k === 'all');
    let th;
    if (thAll) th = `지정(구 전체, ${thAll.f.replace(/-/g, '.')}부터${thAll.until ? ` · 지정 기간 ${thAll.until.replace(/-/g, '.')}까지` : ''})`;
    else if (thp.apt) th = `구 안 아파트만 지정(${thp.apt.f.replace(/-/g, '.')}부터${thp.apt.until ? ` · ${thp.apt.until.replace(/-/g, '.')}까지` : ''})` + (kind === 'presale' ? ' — 분양권은 아파트 허가 대상인지 구청 확인' : kind === 'redev' ? ' — 구역 안 빌라·단독은 이 지정의 대상이 아님(구역 단위 별도 지정은 확인 필요)' : ` — ${KINDS[kind].name}은(는) 이 지정의 대상이 아님`);
    else if (s.thp === 'ask' || thp.any || thp.dong) th = '일부 지역 지정 — 이 위치 포함 여부는 토지이음에서 확인';
    else th = '이 시·군·구 전체·아파트 지정 없음';
    rows.push(['토지거래허가구역', th]);
    rows.push(['분양가상한제(민간택지)', yn(s.cap)]);
    return { rows, basis: R.basis(), note: '재개발·신속통합기획 후보지처럼 구역 단위로 따로 지정된 토지거래허가구역은 이 표의 구 단위 정보에 다 담기지 않을 수 있어요. 계약 전 토지이음(eum.go.kr) 토지이용계획에서 지번으로 확인하세요.' };
  }
  function popBlock(ix, code) {
    const sg = ((ix || {}).sgg || {})[code] || {}, pp = (sg.r || {}).pp || {}, rows = [];
    const ok = k => pp[k] && pp[k].v != null && isFinite(+pp[k].v);
    if (ok('a3049')) rows.push(['30~40대 인구', `${pp.a3049.n ? n0(pp.a3049.n) + '명 · ' : ''}${ymKo(pp.a3049.y0)} → ${ymKo(pp.a3049.ym)} ${+pp.a3049.v > 0 ? '+' : ''}${pp.a3049.v}%`, pp.a3049.rk ? `시·도 안 ${pp.a3049.of}곳 중 ${pp.a3049.rk}위(증가율)` : '']);
    if (ok('a65')) rows.push(['65세 이상 비중', `${pp.a65.v}% · ${ymKo(pp.a65.ym)} 기준${pp.a65.c != null ? ` (3년 전보다 ${+pp.a65.c > 0 ? '+' : ''}${pp.a65.c}%p)` : ''}`, '']);
    if (ok('nm')) rows.push(['최근 12개월 순이동(전입−전출)', `${+pp.nm.v > 0 ? '+' : ''}${n0(pp.nm.v)}명 · ${ymKo(pp.nm.ym)}까지 12개월`, pp.nm.rk ? `시·도 안 ${pp.nm.of}곳 중 ${pp.nm.rk}위` : '']);
    if (ok('nm3049')) rows.push(['그중 30~40대 순이동', `${+pp.nm3049.v > 0 ? '+' : ''}${n0(pp.nm3049.v)}명 · ${ymKo(pp.nm3049.ym)}까지 12개월`, '']);
    return { area: [sg.sido, sg.name].filter(Boolean).join(' '), rows, at: ok('a3049') ? ymKo(pp.a3049.ym) : ok('nm') ? ymKo(pp.nm.ym) : '' };
  }
  /** 생활환경: 정확한 위치 키(구|동|지번)가 있으면 그 값, 없으면 같은 동 아파트 단지 위치들의 범위(이 건물 위치가 아님을 밝힘) */
  function lifeBlock(life, poi, xy, code, dong, center) {
    const U = (life && life.u) || {}, rows = [], keys = Object.keys(U).filter(k => k.startsWith(`${code}|${dong}|`));
    const mt = m => m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${Math.round(m / 10) * 10}m`;
    let c = center;
    if (!c && xy && xy.xy) { const pts = Object.keys(xy.xy).filter(k => k.startsWith(`${code}|${dong}|`)).map(k => xy.xy[k]); if (pts.length) c = [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length]; }
    if (c && poi && Array.isArray(poi.st)) {
      const hv = (a, b) => { const t = x => x * Math.PI / 180, dLa = t(b[1] - a[1]), dLo = t(b[0] - a[0]); const h = Math.sin(dLa / 2) ** 2 + Math.cos(t(a[1])) * Math.cos(t(b[1])) * Math.sin(dLo / 2) ** 2; return Math.round(2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)))); };
      const st = poi.st.map(s => ({ n: s[0], ln: s[3] || '', m: hv(c, [s[1], s[2]]) })).sort((a, b) => a.m - b.m).filter(s => s.m <= 3000).slice(0, 3);
      rows.push(['지하철역(동 중심에서 직선)', st.length ? st.map(s => `${s.n}${s.ln ? `(${s.ln})` : ''} ${mt(s.m)}`).join(' · ') : '동 중심 3km 안에 없어요']);
    }
    if (keys.length) {
      const L = keys.map(k => U[k]), uniq = a => [...new Set(a.filter(Boolean))];
      const el = uniq(L.flatMap(x => x.e || [])); if (el.length) rows.push(['배정 초등학교(같은 동 아파트 기준)', el.slice(0, 5).join(' · ') + (el.length > 5 ? ` 외 ${el.length - 5}곳` : '')]);
      const ms = uniq(L.map(x => x.sc && x.sc[0] && x.sc[0][0])); if (ms.length) rows.push(['가장 가까운 중학교(단지마다)', ms.slice(0, 5).join(' · ')]);
      const hs = uniq(L.map(x => x.h && x.h[1])); if (hs.length) rows.push(['가장 가까운 종합병원', hs.slice(0, 3).join(' · ')]);
      const hn = L.map(x => x.h && x.h[0]).filter(v => v >= 0); if (hn.length) rows.push(['1km 안 병·의원 수(범위)', `${Math.min(...hn)} ~ ${Math.max(...hn)}곳`]);
      const mk = uniq(L.map(x => x.m && x.m[1])); if (mk.length) rows.push(['가까운 대형마트·백화점', mk.slice(0, 3).join(' · ')]);
      const ac = L.map(x => x.a && x.a[1]).filter(v => v >= 0); if (ac.length) rows.push(['1km 안 학원·교습소(범위)', `${Math.min(...ac)} ~ ${Math.max(...ac)}곳`]);
    }
    return { rows, n: keys.length, note: keys.length ? `같은 동(${dong}) 아파트 단지 ${keys.length}곳의 위치를 기준으로 한 범위예요 — 이 건물 위치에서 잰 값이 아니에요. 거리는 모두 직선 거리예요. 학교는 위치 기준이며 실제 배정은 교육청 통학구역으로 확인하세요.` : `이 동에는 생활환경 자료(학교·병원·마트)를 계산한 위치가 없어요 — 자료 부족.`, src: life && life.src ? life.src : null, at: life && life.at ? life.at : null };
  }
  const SRC_LIFE = '학교알리미(한국교육학술정보원)·병원정보서비스(건강보험심사평가원)·대규모점포(행정안전부)·역 위치(서울 열린데이터광장·행정안전부)';
  const CHECK = {
    common: ['등기부등본(갑구·을구)으로 소유자·근저당·압류를 확인해요.', '건축물대장으로 용도·위반건축물 표시를 확인해요(용도와 실제 쓰임이 다르면 대출·임대에 문제가 생겨요).', '토지이음(eum.go.kr) 토지이용계획으로 용도지역·지구단위계획·각종 규제를 확인해요.'],
    offi: ['오피스텔은 주거용·업무용 신고 여부에 따라 세금(취득세·양도세 주택 수)이 달라요.', '관리비·공실 기간을 관리사무소와 같은 건물 매물로 확인해요.'],
    villa: ['빌라는 같은 건물이라도 호실마다 대지권·전용이 달라요 — 등기부 대지권 비율을 확인해요.', '전세 끼고 살 때는 보증금이 매매가에 가까운지(전세가율) 보증보험 가입 가능 여부를 확인해요.'],
    redev: ['권리산정기준일·조합원 지위 양도 제한(투기과열지구) 여부를 조합·구청에 확인해요.', '분담금·이주 시기·감정평가는 조합 공개 자료(정비사업 정보몽땅)로 확인해요.', '같은 구역이라도 무허가·도로·뚜껑 물건은 입주권이 안 나올 수 있어요.'],
    house: ['단독·다가구는 같은 동네라도 대지 모양·도로 접함·노후도로 가격 차이가 커요 — 현장 확인이 필요해요.', '다가구는 세입자 보증금 합계(선순위 보증금)를 확인해요.'],
    shop: ['구분상가는 같은 건물이라도 층·위치(동선)에 따라 값이 크게 달라요.', '현재 임대차 계약서(보증금·월세·기간)와 관리비 체납 여부를 확인해요.'],
    bldg: ['통건물은 임대 현황(렌트롤)·공실·건물 노후도·위반건축물 여부를 따로 확인해요.', '대지 3.3㎡당 값은 도로 접함·용도지역에 따라 크게 달라요.'],
    land: ['지분 거래(여러 사람이 함께 소유하는 땅)는 따로 팔거나 개발하기 어려워요.', '맹지(도로에 닿지 않은 땅) 여부와 개발행위허가 가능 여부를 시·군청에 확인해요.'],
    oneroom: ['보증금이 집값에 비해 큰지(깡통전세) 등기부·공시가격으로 확인해요.', '전입신고와 확정일자를 계약 당일 받고, 보증보험 가입 가능 여부를 확인해요.'],
    presale: ['분양권은 전매 제한 기간·중도금 대출 승계 가능 여부를 시행사·은행에 확인해요.', '거래 금액에는 분양가와 웃돈이 섞여 있어요 — 계약서의 분양가와 프리미엄을 따로 확인해요.']
  };

  /* ============ 유형별 만들기 ============ */
  const B = {};

  /* ---- 오피스텔: 건물 하나(offi/{구}.json units) ---- */
  B.offi = function (D, k) {
    const f = D.file, u = (f.units || []).find(x => x.d === k.dong && (x.n === k.name)); if (!u) return { err: '건물을 찾지 못했어요.' };
    const P = PER(), got = P.ymdOf(f.v), to = String(f.to);
    const tr = (u.t || []).map(t => ({ ymd: String(t[0]), area: +t[1], floor: t[2], amt: +t[3], hi: t[4] === 1, direct: !!(t[5] & 1), share: !!(t[5] & 2) }))
      .map(t => Object.assign(t, { ppa: ppaOf(t.amt, t.area), excl: t.direct || t.share })).sort((a, b) => b.ymd.localeCompare(a.ymd));
    const end = endOf((f.units || []).flatMap(x => (x.t || []).map(t => t[0])), to, got);
    const name = isJibunName(u.n) ? `${u.d} 오피스텔` : u.n;
    const M = head(D, k, 'offi', name, [u.by ? `${u.by}년 준공` : '', `대표 전용 ${m2(u.a)}(${pyOf(u.a)}평)`], end, got);
    const w12 = P.priceWin(end, 12), t12 = tr.filter(t => inWin(t, w12)), s12 = t12.filter(t => !t.excl);
    const per = periodsOf(tr, end);
    const months = monthsBack(end.slice(0, 6), 36), mo = monthly(tr, months);
    /* 같은 동 다른 오피스텔(최근 1년 거래가 있는 곳) */
    const comps = (f.units || []).filter(x => x.d === u.d).map(x => {
      const tt = (x.t || []).map(t => ({ ymd: String(t[0]), amt: +t[3], area: +t[1], ex: !!(t[5] & 3) })).filter(t => inWin(t, w12) && !t.ex);
      return { self: x === u, name: isJibunName(x.n) ? `${x.d} 오피스텔(이름 없음)` : x.n, by: x.by, a: x.a, n: tt.length, ppa: median(tt.map(t => ppaOf(t.amt, t.area))) };
    }).filter(x => x.self || x.n >= 3).sort((a, b) => (b.self - a.self) || b.n - a.n).slice(0, 9);
    /* 전월세(wr: [계약일, 전용, 층, 보증금, 월세, 갱신 1]) — 최근 1년 */
    /* 월세 wr [계약일, 전용, 층, 보증금, 월세, 0 신규·1 갱신] · 전세 jl [계약일, 전용, 층, 보증금, 0 신규·1 갱신](최근 30건만 공개 — 1년 건수는 nj) */
    const rents = (u.wr || []).map(r => ({ ymd: String(r[0]), area: +r[1], floor: r[2], dep: +r[3], mon: +r[4], renew: r[5] === 1 }))
      .concat((u.jl || []).map(r => ({ ymd: String(r[0]), area: +r[1], floor: r[2], dep: +r[3], mon: 0, renew: r[4] === 1 }))).sort((a, b) => b.ymd.localeCompare(a.ymd));
    const r12 = rents.filter(r => inWin(r, w12)), rjL = r12.filter(r => !r.mon), rw = r12.filter(r => r.mon > 0), nj = +u.nj || rjL.length, rj = rjL;
    const near = x => Math.abs(x.area - u.a) <= u.a * 0.1;
    const sMain = s12.filter(near), wMain = rw.filter(near);
    const yieldTxt = sMain.length >= 3 && wMain.length >= 3 ? (() => { const sp = median(sMain.map(t => t.amt)), dp = median(wMain.map(r => r.dep)), mr = median(wMain.map(r => r.mon)); return sp > dp ? { sp, dp, mr, y: r1(mr * 12 / (sp - dp) * 100), ns: sMain.length, nw: wMain.length } : null; })() : null;
    M.sum = [
      { k: '최근 1년 매매 중간값', v: s12.length ? won(median(s12.map(t => t.amt))) : '거래 없음', d: s12.length ? `${s12.length}건 · 전용 3.3㎡당 ${man(median(s12.map(t => t.ppa)))}(면적 섞임)` : '', key: true },
      { k: '전용 3.3㎡당 중간값(최근 1년)', v: s12.length ? man(median(s12.map(t => t.ppa))) : '-', d: `직거래·지분 거래 ${t12.length - s12.length}건 제외` },
      { k: '최근 1년 전세 · 월세 계약', v: `${nj}건 · ${rw.length}건`, d: `전세 건수는 ${P.dayKo(P.ymAdd(to, -11) + '01')} ~ ${P.dayKo(P.monthEnd(to))} 계약(엔진 집계)` },
      { k: '단순 임대수익률(대표 면적)', v: yieldTxt ? `연 ${yieldTxt.y}%` : '자료 부족', d: yieldTxt ? `월세 ${n0(yieldTxt.mr)}만×12 ÷ (매매 ${won(yieldTxt.sp)} − 보증금 ${won(yieldTxt.dp)})` : '대표 면적 매매·월세가 각 3건 이상일 때만 계산' }
    ];
    M.sec.push(secSummary(M, per, tr.slice(0, 10).map(t => [{ t: dotDate(t.ymd), sub: t.direct ? '직거래' : t.share ? '지분 거래' : t.hi ? '그때까지 최고가' : '' }, fl(t.floor), `${m2(t.area)}(${pyOf(t.area)}평)`, { t: won(t.amt), bold: true }, man(t.ppa)]),
      [{ h: '계약일', w: 1.1 }, { h: '층', w: 0.5, al: 'r' }, { h: '전용면적', w: 1.25, al: 'r' }, { h: '거래 금액', w: 1.35, al: 'r' }, { h: '전용 3.3㎡당', w: 1.15, al: 'r' }],
      '이 건물 매매 실거래', '직거래·지분 거래는 표에는 싣되 중간값 계산에서는 뺐어요. 3.3㎡당 = 거래 금액 ÷ 전용면적 × 3.3058. 이 건물은 면적이 여러 가지라 금액 중간값보다 3.3㎡당 값을 함께 보세요.'));
    M.sec.push(secTrend(M, mo, '전용 3.3㎡당(만 원)', `${name} 매매`));
    M.sec.push({ t: `같은 동(${u.d}) 오피스텔 비교`, blocks: [
      { type: 'table', cols: [{ h: '건물', w: 2.4 }, { h: '준공', w: 0.6, al: 'r' }, { h: '대표 전용', w: 0.9, al: 'r' }, { h: '최근 1년 거래', w: 0.9, al: 'r' }, { h: '전용 3.3㎡당 중간값', w: 1.3, al: 'r' }],
        rows: comps.map(x => { const r = [{ t: x.name + (x.self ? ' (이 건물)' : ''), bold: x.self }, x.by ? x.by + '년' : '-', m2(x.a), x.n + '건', x.ppa ? man(x.ppa) : '-']; r.hl = x.self; return r; }) },
      { type: 'para', t: `${M.period.label} · 같은 동에서 최근 1년 매매가 3건 이상인 오피스텔만 실었어요(직거래·지분 거래 제외). 광고·제휴 여부는 고르는 데 쓰지 않았어요.`, note: 1 }] });
    M.sec.push({ t: '전세·월세(이 건물)', blocks: r12.length ? [
      { type: 'table', cols: [{ h: '계약일', w: 1.1 }, { h: '구분', w: 0.9, al: 'c' }, { h: '층', w: 0.5, al: 'r' }, { h: '전용', w: 0.9, al: 'r' }, { h: '보증금 · 월세', w: 1.9, al: 'r' }],
        rows: rents.slice(0, 10).map(r => [dotDate(r.ymd), (r.mon ? '월세' : '전세') + (r.renew ? '·갱신' : ''), fl(r.floor), m2(r.area), { t: r.mon ? `${won(r.dep)} / 월 ${n0(r.mon)}만 원` : won(r.dep), bold: true }]) },
      { type: 'para', t: `${M.period.label} · 전세 ${nj}건(공개된 최근 전세 ${rj.length}건의 보증금 중간값 ${rj.length ? won(median(rj.map(r => r.dep))) : '-'}) · 월세 ${rw.length}건(보증금 중간값 ${rw.length ? won(median(rw.map(r => r.dep))) : '-'}, 월세 중간값 ${rw.length ? n0(median(rw.map(r => r.mon))) + '만 원' : '-'}). 면적이 섞여 있어 같은 면적끼리 비교하세요.`, note: 1 }
    ] : [{ type: 'para', t: '최근 1년 이 건물의 전월세 신고 계약이 없어요(자료 부족).' }] });
    tail(M, D, k, 'offi', ['국토교통부 오피스텔 매매·전월세 실거래가(공공데이터포털)', f.v]);
    return M;
  };

  /* ---- 빌라: 건물 하나(villa/{구}.json 건물 카드 + villa/h/{구}.json 전체 거래) ---- */
  B.villa = function (D, k) {
    const f = D.file, H = D.hist, b = (f.b || []).find(x => x.d === k.dong && x.n === k.name && String(x.j) === String(k.j)); if (!b) return { err: '건물을 찾지 못했어요.' };
    const P = PER(), got = P.ymdOf(D.ixv.updated), to = String(H.to);
    const key = `${b.d}|${b.j}|${b.n}`;
    const landOf = {}; (b.tr || []).forEach(t => { landOf[`${t[0]}|${t[1]}`] = +t[3]; });
    const mk = (t, kk) => { const x = { ymd: String(t[0]), area: +t[1], floor: t[2], amt: +t[3], direct: t[4] === 1 }; x.ppa = ppaOf(x.amt, x.area); x.excl = x.direct; x.land = landOf[`${x.ymd}|${x.amt}`] || null; x.ppa2 = x.land ? ppaOf(x.amt, x.land) : 0; x.k = kk; return x; };
    const tr = (H.ta[key] || []).map(t => mk(t, key)).sort((a, c) => c.ymd.localeCompare(a.ymd));
    const dongT = Object.keys(H.ta).filter(kk => kk.startsWith(b.d + '|')).flatMap(kk => H.ta[kk].map(t => mk(t, kk)));
    const end = endOf(Object.values(H.ta).flatMap(a => a.map(t => t[0])), to, got);
    const name = isJibunName(b.n) ? `${b.d} ${b.t || '빌라'}` : b.n;
    const M = head(D, k, 'villa', name, [b.t || '', b.y ? `${b.y}년 준공` : '', b.l ? `대지권 ${m2(+b.l)}(최근 거래 호실)` : ''], end, got);
    const w12 = P.priceWin(end, 12), s12 = tr.filter(t => inWin(t, w12) && !t.excl), d12 = dongT.filter(t => inWin(t, w12) && !t.excl);
    const per = periodsOf(tr, end, { ppa2: 1 }), months = monthsBack(end.slice(0, 6), 36), mo = monthly(dongT, months), moB = monthly(tr, months);
    M.sum = [
      { k: '이 건물 최근 1년 매매', v: s12.length ? `${s12.length}건 · 중간값 ${won(median(s12.map(t => t.amt)))}` : '최근 1년 거래 없음', d: `3년 동안 이 건물 거래 ${tr.filter(t => t.ymd >= P.priceWin(end, 36).from).length}건`, key: true },
      { k: '이 건물 전용 3.3㎡당(최근 1년)', v: s12.length ? man(median(s12.map(t => t.ppa))) : '-', d: s12.length ? '직거래 제외' : '' },
      { k: `${b.d} 빌라 전용 3.3㎡당(최근 1년)`, v: d12.length ? man(median(d12.map(t => t.ppa))) : '-', d: `${b.d} 빌라 매매 ${n0(d12.length)}건(직거래 제외)` },
      { k: '대지지분 3.3㎡당(최근 거래)', v: tr.find(t => t.ppa2) ? man(tr.find(t => t.ppa2).ppa2) : '자료 부족', d: tr.find(t => t.ppa2) ? `${dotDate(tr.find(t => t.ppa2).ymd)} 거래 · 대지권 ${m2(tr.find(t => t.ppa2).land)}` : '' }
    ];
    const rec = tr.slice(0, 10);
    M.sec.push(secSummary(M, per, rec.map(t => [{ t: dotDate(t.ymd), sub: t.direct ? '직거래' : '' }, fl(t.floor), `${m2(t.area)}(${pyOf(t.area)}평)`, { t: won(t.amt), bold: true }, man(t.ppa), t.ppa2 ? { t: man(t.ppa2), sub: `대지권 ${m2(t.land)}` } : '-']),
      [{ h: '계약일', w: 1.05 }, { h: '층', w: 0.45, al: 'r' }, { h: '전용면적', w: 1.15, al: 'r' }, { h: '거래 금액', w: 1.25, al: 'r' }, { h: '전용 3.3㎡당', w: 1.05, al: 'r' }, { h: '대지지분 3.3㎡당', w: 1.15, al: 'r' }],
      `이 건물 매매 실거래${rec.length < 10 ? `(자료에 있는 전부 ${rec.length}건)` : ''}`, '대지지분 3.3㎡당은 국토교통부 자료에 그 거래의 대지권 면적이 함께 실린 거래만 계산했어요(없으면 -). 직거래는 중간값에서 뺐어요.', 1));
    M.sec.push(secTrend(M, mo, '전용 3.3㎡당(만 원)', `${b.d} 빌라 전체`, moB));
    const byB = {}; d12.forEach(t => { (byB[t.k] = byB[t.k] || []).push(t); });
    const card = {}; (f.b || []).forEach(x => { card[`${x.d}|${x.j}|${x.n}`] = x; });
    const comps = Object.entries(byB).filter(([kk, a]) => a.length >= 3 || kk === key).map(([kk, a]) => { const c = card[kk] || {}; return { self: kk === key, name: isJibunName(c.n || kk.split('|')[2]) ? `${b.d} ${c.t || '빌라'}(이름 없음)` : (c.n || kk.split('|')[2]), y: c.y, t: c.t, n: a.length, ppa: median(a.map(t => t.ppa)) }; })
      .sort((x, y) => (y.self - x.self) || y.n - x.n).slice(0, 9);
    if (!comps.some(x => x.self)) comps.unshift({ self: true, name, y: b.y, t: b.t, n: s12.length, ppa: s12.length ? median(s12.map(t => t.ppa)) : null });
    const ds = H.ds && H.ds[b.d];
    M.sec.push({ t: `같은 동(${b.d}) 빌라 비교`, blocks: [
      { type: 'table', cols: [{ h: '건물', w: 2.4 }, { h: '유형', w: 0.7, al: 'c' }, { h: '준공', w: 0.6, al: 'r' }, { h: '최근 1년 거래', w: 0.9, al: 'r' }, { h: '전용 3.3㎡당 중간값', w: 1.3, al: 'r' }],
        rows: comps.map(x => { const r = [{ t: x.name + (x.self ? ' (이 건물)' : ''), bold: x.self }, x.t || '-', x.y ? x.y + '년' : '-', x.n + '건', x.ppa ? man(x.ppa) : '-']; r.hl = x.self; return r; }) },
      { type: 'para', t: `${M.period.label} · 최근 1년 매매가 3건 이상인 건물만(직거래 제외). ${b.d} 전체: 최근 1년 ${n0(d12.length)}건 · 전용 3.3㎡당 중간값 ${d12.length ? man(median(d12.map(t => t.ppa))) : '-'}${ds ? ` (엔진 집계: 1년 ${n0(ds[0])}건 · 금액 중간값 ${won(ds[2])} · 거래 건물 ${n0(ds[3])}곳)` : ''}.`, note: 1 }] });
    const RV = D.rent && D.rent.units ? D.rent.units.find(r => r[0] === b.d && String(r[3]) === String(b.j) && r[1] === b.n) : null;
    const rc = RV && Array.isArray(RV[10]) ? RV[10].map(r => ({ ymd: String(r[0]), area: +r[1], floor: r[2], dep: +r[3], mon: +r[4], type: ['신규', '갱신', ''][r[5]] || '' })).sort((x, y) => y.ymd.localeCompare(x.ymd)) : [];
    const r12 = rc.filter(r => inWin(r, w12)), dj = (f.djl || {})[b.d];
    M.sec.push({ t: '전세·월세', blocks: [
      rc.length ? { type: 'table', cols: [{ h: '계약일', w: 1.1 }, { h: '구분', w: 0.9, al: 'c' }, { h: '층', w: 0.5, al: 'r' }, { h: '전용', w: 0.9, al: 'r' }, { h: '보증금 · 월세', w: 1.9, al: 'r' }],
        rows: rc.slice(0, 8).map(r => [dotDate(r.ymd), (r.mon ? '월세' : '전세') + (r.type ? '·' + r.type : ''), fl(r.floor), m2(r.area), { t: r.mon ? `${won(r.dep)} / 월 ${n0(r.mon)}만 원` : won(r.dep), bold: true }]) } : { type: 'para', t: '이 건물의 전월세 신고 계약을 찾지 못했어요(자료 부족).' },
      { type: 'para', t: [rc.length ? `이 건물 최근 1년 전월세 ${r12.length}건(전세 ${r12.filter(r => !r.mon).length} · 월세 ${r12.filter(r => r.mon).length}).` : '', dj ? `${b.d} 빌라 전세가율(엔진 계산, ${ymKo(dj.at)}까지 3개월): ${Math.round(dj.r * 1000) / 10}% — 전세 ${dj.nj}건 · 매매 ${dj.ns}건 기준.` : ''].filter(Boolean).join(' '), note: 1 }] });
    tail(M, D, k, 'villa', ['국토교통부 연립·다세대 매매·전월세 실거래가(공공데이터포털)', D.ixv.updated]);
    return M;
  };

  /* ---- 재개발 구역: 구역 안 빌라(villa/{구}.json b.z 관계 0 구역 안 · 1 구역 대표 지번) — 대지지분 3.3㎡당 ---- */
  B.redev = function (D, k) {
    const f = D.file, H = D.hist, Z = D.zone, zi = (f.z || []).findIndex(z => z.n === k.zone); if (zi < 0 || !Z) return { err: '구역을 찾지 못했어요.' };
    const zz = f.z[zi], P = PER(), got = P.ymdOf(D.ixv.updated), to = String(H.to);
    const inB = (f.b || []).filter(b => (b.z || []).some(x => x[0] === zi && (x[1] === 0 || x[1] === 1)));
    const outB = (f.b || []).filter(b => (b.z || []).some(x => x[0] === zi && x[1] === 3));
    const withLand = bs => bs.flatMap(b => (b.tr || []).map(t => { const x = { ymd: String(t[0]), amt: +t[1], area: +t[2], land: +t[3], floor: t[4], b }; x.ppa = ppaOf(x.amt, x.land); x.ppaA = ppaOf(x.amt, x.area); x.excl = !(x.land > 0); return x; }));
    const tIn = withLand(inB).sort((a, c) => c.ymd.localeCompare(a.ymd)), tOut = withLand(outB);
    const allIn = inB.flatMap(b => (H.ta[`${b.d}|${b.j}|${b.n}`] || []).map(t => ({ ymd: String(t[0]), amt: +t[3], area: +t[1], excl: true })));
    const end = endOf(Object.values(H.ta).flatMap(a => a.map(t => t[0])), to, got);
    const st = Z.st || {}, area = Z.biz && Z.biz.area;
    const M = head(D, k, 'redev', `${Z.n} ${Z.tn || zz.t}`, [`${st.v || zz.lv}단계 ${st.nm || zz.st}`, area ? `구역 면적 ${n0(area.v)}㎡` : '', `구역 안 빌라 ${inB.length}동`], end, got, { dong: (Z.addr && Z.addr.v || '').split(' ')[0] });
    const w12 = P.priceWin(end, 12), s12 = tIn.filter(t => inWin(t, w12) && !t.excl), o12 = tOut.filter(t => inWin(t, w12) && !t.excl);
    const per = periodsOf(tIn, end).map(p => { const w = P.priceWin(end, p.m); p.nAll = allIn.filter(t => inWin(t, w)).length; return p; });
    const months = monthsBack(end.slice(0, 6), 36), mo = monthly(tIn, months), moAll = monthly(allIn, months), moOut = monthly(tOut, months);
    mo.cnt = moAll.cnt;
    M.sum = [
      { k: '구역 안 대지지분 3.3㎡당(최근 1년)', v: s12.length ? man(median(s12.map(t => t.ppa))) : '자료 부족', d: `${s12.length}건(대지권이 실린 거래)`, key: true },
      { k: '같은 동 구역 밖 빌라(최근 1년)', v: o12.length ? man(median(o12.map(t => t.ppa))) : '-', d: `${o12.length}건 · 대지지분 3.3㎡당` },
      { k: '구역 안 거래 금액 중간값(최근 1년)', v: s12.length ? won(median(s12.map(t => t.amt))) : '-', d: s12.length ? `대지권 중간값 ${m2(median(s12.map(t => t.land)))}` : '' },
      { k: '사업 단계', v: `${st.v || zz.lv}/10 ${st.nm || zz.st}`, d: st.d ? `${ymKo(st.d)} ${st.s === 'seoul_file' ? '서울시 정비사업 추진현황' : ''}` : '' }
    ];
    const pTab = { type: 'table', cols: [{ h: '기간', w: 0.8 }, { h: '계약일 범위', w: 2.1 }, { h: '거래 신고(전체)', w: 0.9, al: 'r' }, { h: '대지권 실린 거래', w: 0.95, al: 'r' }, { h: '금액 중간값', w: 1.2, al: 'r' }, { h: '대지지분 3.3㎡당', w: 1.2, al: 'r' }],
      rows: per.map(p => [`최근 ${p.m}개월`, p.span, p.nAll + '건', p.n + '건', p.n ? { t: won(p.med), bold: true } : '-', p.n ? man(p.medPpa) : '-']) };
    M.sec.push({ t: '한눈에 요약', newPage: true, blocks: [{ type: 'stats', items: M.sum }, { type: 'h3', t: '기간별 구역 안 빌라 매매' }, pTab, { type: 'para', t: `${M.period.label} · 대지지분 3.3㎡당 = 거래 금액 ÷ 대지권 면적 × 3.3058. 국토교통부 자료에 대지권 면적이 함께 실린 거래(건물 카드 최근 10건)만 계산했고, 거래 신고(전체) 건수는 모든 거래를 셌어요.`, note: 1 },
      { type: 'h3', t: `구역 안 최근 거래 ${Math.min(10, tIn.length)}건` },
      { type: 'table', cols: [{ h: '계약일', w: 1.05 }, { h: '건물(유형·준공)', w: 1.9 }, { h: '층', w: 0.45, al: 'r' }, { h: '전용 · 대지권', w: 1.3, al: 'r' }, { h: '거래 금액', w: 1.2, al: 'r' }, { h: '대지지분 3.3㎡당', w: 1.1, al: 'r' }],
        rows: tIn.slice(0, 10).map(t => [dotDate(t.ymd), { t: isJibunName(t.b.n) ? `${t.b.d} ${t.b.t || '빌라'}` : t.b.n, sub: `${t.b.t || ''}${t.b.y ? ' · ' + t.b.y + '년' : ''}` }, fl(t.floor), `${m2(t.area)} · ${m2(t.land)}`, { t: won(t.amt), bold: true }, man(t.ppa)]) },
      { type: 'para', t: '구역 안 건물은 엔진이 서울시 정비구역 경계와 건물 위치를 맞춰 본 결과(구역 안·구역 대표 지번)예요. 무허가 건물·토지만 거래·도로 지분은 이 표에 없어요.', note: 1 }] });
    M.sec.push(secTrend(M, mo, '대지지분 3.3㎡당(만 원)', `${Z.n} 구역 안`, null, moOut, `${zz.n} 같은 동 구역 밖`));
    /* 사업 개요·단계 이력 */
    const bz = Z.biz || {}, brow = [];
    const bv = (k2, lab, unit) => { if (bz[k2] && bz[k2].v != null) brow.push([lab, `${typeof bz[k2].v === 'number' ? n0(bz[k2].v) : bz[k2].v}${unit || bz[k2].u || ''}`]); };
    bv('area', '구역 면적', '㎡'); bv('gfa', '계획 연면적', '㎡'); bv('far', '용적률', '%'); bv('bcr', '건폐율', '%'); bv('height', '최고 높이', 'm'); bv('rental_rt', '임대주택 비율', '%');
    bv('hh', '계획 세대(전체)', '세대'); bv('sale', '그중 분양', '세대'); bv('rental', '그중 임대', '세대'); bv('old_hh', '기존 세대', '세대');
    if (bz.floor && bz.floor.v) brow.push(['층수(지하/지상)', String(bz.floor.v)]);
    if (bz.zone_prev && bz.zone_prev.v) brow.push(['용도지역(변경 전 → 후)', `${bz.zone_prev.v} → ${(bz.zone_after && bz.zone_after.v) || '-'}`]);
    M.sec.push({ t: '사업 단계·개요(공식 자료)', blocks: [
      { type: 'table', cols: [{ h: '단계', w: 2.4 }, { h: '날짜', w: 1 }], rows: (Z.hist || []).map(h => [`${h.lv}단계 ${h.nm}`, ymKo(h.ym)]) },
      brow.length ? { type: 'table', cols: [{ h: '항목', w: 1.4 }, { h: '값', w: 2 }], rows: brow } : { type: 'para', t: '사업 개요(면적·용적률 등) 자료 부족.' },
      { type: 'para', t: `위치: ${Z.addr && Z.addr.v ? Z.addr.v.replace(/\s*[\d\-]+(\s*번지)?\s*일대/, ' 일대') : '-'} · 단계 출처: 서울 열린데이터광장 「서울시 정비사업 추진현황」 · 개요 출처: 서울시 정비계획 공개 자료. 권리산정기준일은 공식 발표값을 이 자료에서 확인하지 못했어요 — 구청·조합에 꼭 확인하세요.`, note: 1 },
      (Z.gosi || []).length ? { type: 'table', cols: [{ h: '고시일', w: 0.9 }, { h: '고시 내용', w: 3.4 }], rows: Z.gosi.slice(0, 6).map(g => [g.d.replace(/-/g, '.'), { t: g.t, sub: g.no }]) } : { type: 'para', t: '관련 고시 자료 없음.' }
    ] });
    /* 같은 구 다른 구역(엔진 집계 pin: 그해 구역 안 대지지분 3.3㎡당·건수) */
    const zr = (f.z || []).map(z => z.pin ? [z.n + (z === zz ? ' (이 구역)' : ''), `${z.lv}단계 ${z.st}`, `${man(z.pin[0])} (${z.pin[1]}건)`, z.pout ? `${man(z.pout[0])} (${z.pout[1]}건)` : '-', z === zz] : null).filter(Boolean);
    M.sec.push({ t: `같은 구(${D.sgName}) 정비구역 비교`, blocks: [
      { type: 'table', cols: [{ h: '구역', w: 2 }, { h: '단계', w: 1.3 }, { h: '구역 안(올해)', w: 1.3, al: 'r' }, { h: '같은 동 구역 밖(올해)', w: 1.4, al: 'r' }], rows: zr.map(r => { const x = r.slice(0, 4); x.hl = r[4]; return x; }) },
      { type: 'para', t: `엔진 집계값(2026년 1월 1일 이후 계약 · 대지지분 3.3㎡당 중간값)이에요. 구역 경계 자료가 있는 구역만 실었어요. 건수가 10건 미만이면 값이 크게 흔들려요.`, note: 1 }] });
    tail(M, D, k, 'redev', ['국토교통부 연립·다세대 매매 실거래가 · 서울시 정비사업 추진현황(서울 열린데이터광장) · 국토교통부 토지이음 고시', D.ixv.updated]);
    return M;
  };

  /* ---- 단독·다가구: 동 단위(house/{구}.json — 개별 거래는 구 최근 신고 30건뿐) ---- */
  B.house = function (D, k) {
    const f = D.file, e = (f.e || {})[k.dong]; if (!e) return { err: '동을 찾지 못했어요.' };
    const P = PER(), got = P.ymdOf(f.v), to = String(f.to);
    const rt = (f.rt || []).map(r => ({ ymd: String(r[0]), dong: r[1], kind: r[2], gfa: +r[4], land: +r[5], by: r[6], amt: +r[7], how: r[8] })).map(t => Object.assign(t, { ppa: ppaOf(t.amt, t.land), ppa2: ppaOf(t.amt, t.gfa), excl: t.how === '직거래' }));
    const end = endOf(rt.map(t => t.ymd), to, got);
    const M = head(D, k, 'house', `${k.dong} 단독·다가구`, [`최근 1년 매매 ${e.t12}건`, `전월세 ${n0(e.r12)}건`], end, got);
    const mon = n => { const a = []; for (let i = 0; i < n; i++) a.push(P.ymAdd(f.from, i)); return a; };
    const allM = mon(f.t.n.length), ok = String(f.ok), iOk = allM.indexOf(ok);
    const sumM = (arr, k2) => arr.slice(Math.max(0, iOk - k2 + 1), iOk + 1).reduce((a, v) => a + (+v || 0), 0);
    const spanM = k2 => `${P.dayKo(P.ymAdd(ok, -(k2 - 1)) + '01')} ~ ${P.dayKo(P.monthEnd(ok))}`;
    const dRt = rt.filter(t => t.dong === k.dong).sort((a, b) => b.ymd.localeCompare(a.ymd));
    M.period.label = `${spanM(12)} 계약(신고 끝난 달까지) · ${P.mdKo(got, end)}까지 신고된 거래 기준`;
    M.sum = [
      { k: `${k.dong} 최근 1년 매매`, v: `${e.t12}건`, d: `그 전 1년 ${e.t12b}건 · ${spanM(12)}`, key: true },
      { k: `${k.dong} 대지 3.3㎡당 중간값(3년)`, v: e.pp36 ? man(e.pp36) : '자료 부족', d: e.p36 ? `금액 중간값 ${won(e.p36)} · 최근 36개월` : '' },
      { k: `${D.sgName} 최근 1년 매매`, v: `${n0(sumM(f.t.n, 12))}건`, d: `단독 ${n0(sumM(f.t.d, 12))} · 다가구 ${n0(sumM(f.t.g, 12))}` },
      { k: `${k.dong} 최근 1년 전월세`, v: `${n0(e.r12)}건`, d: `그 전 1년 ${n0(e.r12b)}건` }
    ];
    const rows = [1, 3, 6, 12].map(m => [`최근 ${m}개월`, spanM(m), `${n0(sumM(f.t.n, m))}건`, `${n0(sumM(f.t.d, m))} / ${n0(sumM(f.t.g, m))}`, m === 1 ? (f.t.pp[iOk] ? man(f.t.pp[iOk]) : '-') : '월별 값만 있음']);
    M.sec.push({ t: '한눈에 요약', newPage: true, blocks: [{ type: 'stats', items: M.sum }, { type: 'h3', t: `기간별 ${D.sgName} 단독·다가구 매매(신고 끝난 달까지)` },
      { type: 'table', cols: [{ h: '기간', w: 0.8 }, { h: '계약일 범위', w: 2.1 }, { h: '건수', w: 0.7, al: 'r' }, { h: '단독 / 다가구', w: 1, al: 'r' }, { h: '대지 3.3㎡당 중간값', w: 1.3, al: 'r' }], rows },
      { type: 'para', t: `공개 자료는 구 전체 월별 건수·월별 중간값과 동별 1년 건수·3년 중간값까지예요. 여러 달을 묶은 중간값은 공개 자료로 다시 계산할 수 없어 '월별 값만 있음'으로 두었어요(아래 월별 표 참고). ${ymKo(P.ymAdd(ok, 1))} 계약은 신고 기한이 남아 건수 비교에서 뺐어요.`, note: 1 },
      { type: 'h3', t: `${k.dong} 최근 매매 실거래(공개된 ${D.sgName} 최근 신고 30건 중 ${dRt.length}건${dRt.length < 5 ? ' — 자료 부족' : ''})` },
      dRt.length ? { type: 'table', cols: [{ h: '계약일', w: 1 }, { h: '유형', w: 0.6, al: 'c' }, { h: '대지 · 연면적', w: 1.4, al: 'r' }, { h: '준공', w: 0.55, al: 'r' }, { h: '거래 금액', w: 1.15, al: 'r' }, { h: '대지 3.3㎡당', w: 1, al: 'r' }, { h: '연면적 3.3㎡당', w: 1, al: 'r' }],
        rows: dRt.slice(0, 10).map(t => [{ t: dotDate(t.ymd), sub: t.how === '직거래' ? '직거래' : '' }, t.kind, `${m2(t.land)} · ${m2(t.gfa)}`, t.by || '-', { t: won(t.amt), bold: true }, man(t.ppa), man(t.ppa2)]) } : { type: 'para', t: '이 동의 개별 거래가 공개 범위(구 최근 30건)에 없어요 — 자료 부족.' },
      { type: 'h3', t: `참고: ${D.sgName} 최근 신고 거래(다른 동 포함, 최근 순 10건)` },
      { type: 'table', cols: [{ h: '계약일', w: 1 }, { h: '동', w: 0.9 }, { h: '유형', w: 0.6, al: 'c' }, { h: '대지 · 연면적', w: 1.4, al: 'r' }, { h: '거래 금액', w: 1.15, al: 'r' }, { h: '대지 3.3㎡당', w: 1, al: 'r' }],
        rows: rt.slice().sort((a, b) => b.ymd.localeCompare(a.ymd)).slice(0, 10).map(t => [dotDate(t.ymd), t.dong, t.kind, `${m2(t.land)} · ${m2(t.gfa)}`, won(t.amt), man(t.ppa)]) },
      { type: 'para', t: '대지 3.3㎡당 = 거래 금액 ÷ 대지면적 × 3.3058, 연면적 3.3㎡당 = 거래 금액 ÷ 연면적 × 3.3058. 지번은 싣지 않았어요.', note: 1 }] });
    /* 3년 월별(구): 건수·대지 3.3㎡당(엔진 월별 중간값) */
    const months = monthsBack(end.slice(0, 6), 36), idx = months.map(m => allM.indexOf(m));
    const mo = { months, cnt: idx.map(i => i >= 0 ? +f.t.n[i] || 0 : 0), val: idx.map(i => i >= 0 && f.t.pp[i] > 0 && f.t.n[i] > 0 ? +f.t.pp[i] : null), few: idx.map(i => i >= 0 && f.t.n[i] > 0 && f.t.n[i] < 3), monthOnly: 1 };
    M.sec.push(secTrend(M, mo, '대지 3.3㎡당(만 원)', `${D.sgName} 단독·다가구(월별 중간값)`));
    const er = Object.entries(f.e).filter(([, x]) => x.t12 + x.t12b > 0).sort((a, b) => b[1].t12 - a[1].t12).slice(0, 10);
    M.sec.push({ t: `같은 구 동별 비교`, blocks: [
      { type: 'table', cols: [{ h: '동', w: 1.3 }, { h: '최근 1년 매매', w: 0.9, al: 'r' }, { h: '그 전 1년', w: 0.8, al: 'r' }, { h: '3년 금액 중간값', w: 1.2, al: 'r' }, { h: '3년 대지 3.3㎡당', w: 1.2, al: 'r' }, { h: '1년 전월세', w: 0.9, al: 'r' }],
        rows: er.map(([d, x]) => { const r = [{ t: d + (d === k.dong ? ' (이 동)' : ''), bold: d === k.dong }, x.t12 + '건', x.t12b + '건', x.p36 ? won(x.p36) : '-', x.pp36 ? man(x.pp36) : '-', n0(x.r12) + '건']; r.hl = d === k.dong; return r; }) },
      { type: 'para', t: `1년 = ${spanM(12)} 계약 · 3년 값은 최근 36개월 계약의 중간값(엔진 집계)이에요. 동마다 땅 크기·도로 사정이 달라 3.3㎡당 차이를 그대로 시세 차이로 보면 안 돼요.`, note: 1 }] });
    const rr = (f.rr || []).filter(r => r[1] === k.dong).map(r => ({ ymd: String(r[0]), kind: r[2], area: +r[3], dep: +r[4], mon: +r[5], type: r[6] })).sort((a, b) => b.ymd.localeCompare(a.ymd));
    const RD = D.rent && D.rent.units ? D.rent.units.filter(r => r[0] === k.dong) : [];
    M.sec.push({ t: '전세·월세', blocks: [
      rr.length ? { type: 'table', cols: [{ h: '계약일', w: 1 }, { h: '유형', w: 0.7, al: 'c' }, { h: '계약 면적', w: 0.9, al: 'r' }, { h: '보증금 · 월세', w: 1.9, al: 'r' }, { h: '구분', w: 0.6, al: 'c' }], rows: rr.slice(0, 10).map(r => [dotDate(r.ymd), r.kind, m2(r.area), { t: r.mon ? `${won(r.dep)} / 월 ${n0(r.mon)}만 원` : `전세 ${won(r.dep)}`, bold: true }, r.type]) } : { type: 'para', t: '이 동의 개별 전월세 계약이 공개 범위(구 최근 30건)에 없어요.' },
      RD.length ? { type: 'table', cols: [{ h: '계약 면적대', w: 1 }, { h: '3년 전세', w: 0.8, al: 'r' }, { h: '3년 월세', w: 0.8, al: 'r' }, { h: '계약 면적 중간값', w: 1.1, al: 'r' }], rows: RD.map(r => [r[1], n0(r[2]) + '건', n0(r[3]) + '건', r[7] ? m2(+r[7]) : '-']) } : null,
      { type: 'para', t: '단독·다가구 전월세는 호실(방) 단위 계약이라 건물 매매가와 바로 비교할 수 없어요. 면적대 표는 최근 3년 계약 수(엔진 집계)예요.', note: 1 }].filter(Boolean) });
    tail(M, D, k, 'house', ['국토교통부 단독·다가구 매매·전월세 실거래가(공공데이터포털)', f.v]);
    return M;
  };

  /* ---- 구분상가: 건물 하나(comm/{구}.json units — 지번은 싣지 않음) ---- */
  B.shop = function (D, k) {
    const f = D.file, u = (f.units || []).find(x => x.d === k.dong && String(x.j) === String(k.j)); if (!u) return { err: '건물을 찾지 못했어요.' };
    const P = PER(), got = P.ymdOf(f.v), to = String(f.to);
    const tr = (u.t || []).map(t => ({ ymd: String(t[0]), area: +t[1], floor: t[2], amt: +t[3], hi: t[4] === 1, direct: !!(t[5] & 1), share: !!(t[5] & 2) })).map(t => Object.assign(t, { ppa: ppaOf(t.amt, t.area), excl: t.direct || t.share })).sort((a, b) => b.ymd.localeCompare(a.ymd));
    const end = endOf(((f.tr || {}).c || []).map(t => t[0]).concat(tr.map(t => t.ymd)), to, got);
    const M = head(D, k, 'shop', `${u.d} ${u.u} 집합건물`, [u.lu ? u.lu + '지역' : '', u.by ? `${u.by}년 준공` : '', `대표 전용 ${m2(u.a)}`], end, got);
    const w12 = P.priceWin(end, 12), s12 = tr.filter(t => inWin(t, w12) && !t.excl), per = periodsOf(tr, end);
    const B3 = bmRows(D.bm, 'c').filter(r => r[0] === u.d).map(r => ({ ymd: String(r[1]), use: r[2], lu: r[3], area: +r[4], floor: r[5], amt: +r[6], direct: !!(r[7] & 1), share: !!(r[7] & 2) })).map(t => Object.assign(t, { ppa: ppaOf(t.amt, t.area), excl: t.direct || t.share }));
    const d12 = B3.filter(t => inWin(t, w12) && !t.excl), sameUse = d12.filter(t => t.use === u.u);
    M.sum = [
      { k: '이 건물 최근 1년 거래', v: `${s12.length}건`, d: `직거래·지분 ${tr.filter(t => inWin(t, w12)).length - s12.length}건 제외 · 3년 ${tr.filter(t => t.ymd >= P.priceWin(end, 36).from).length}건`, key: true },
      { k: '이 건물 전용 3.3㎡당(최근 1년)', v: s12.length ? man(median(s12.map(t => t.ppa))) : '자료 부족', d: s12.length ? `금액 중간값 ${won(median(s12.map(t => t.amt)))}` : '' },
      { k: `${u.d} 구분상가 전용 3.3㎡당`, v: d12.length ? man(median(d12.map(t => t.ppa))) : '-', d: `최근 1년 ${d12.length}건(모든 용도)` },
      { k: `${u.d} 같은 용도(${u.u})`, v: sameUse.length ? man(median(sameUse.map(t => t.ppa))) : '-', d: `최근 1년 ${sameUse.length}건` }
    ];
    M.sec.push(secSummary(M, per, tr.slice(0, 10).map(t => [{ t: dotDate(t.ymd), sub: t.direct ? '직거래' : t.share ? '지분 거래' : t.hi ? '그때까지 최고가' : '' }, fl(t.floor), m2(t.area), { t: won(t.amt), bold: true }, man(t.ppa)]),
      [{ h: '계약일', w: 1.1 }, { h: '층', w: 0.5, al: 'r' }, { h: '전용면적', w: 1, al: 'r' }, { h: '거래 금액', w: 1.4, al: 'r' }, { h: '전용 3.3㎡당', w: 1.2, al: 'r' }], '이 건물 매매 실거래',
      '구분상가는 같은 건물에서도 층·위치에 따라 값 차이가 커요. 지분 거래(한 칸을 여럿이 나눠 산 거래)와 직거래는 중간값에서 뺐어요. 지번은 싣지 않았어요.'));
    const months = monthsBack(end.slice(0, 6), 36);
    M.sec.push(secTrend(M, monthly(B3, months), '전용 3.3㎡당(만 원)', `${u.d} 구분상가 전체`, monthly(tr, months)));
    const byD = {}; bmRows(D.bm, 'c').forEach(r => { const t = { ymd: String(r[1]), amt: +r[6], area: +r[4], ex: !!(r[7] & 3) }; if (inWin(t, w12) && !t.ex) (byD[r[0]] = byD[r[0]] || []).push(ppaOf(t.amt, t.area)); });
    const dr = Object.entries(byD).filter(([, a]) => a.length >= 5).sort((a, b) => b[1].length - a[1].length).slice(0, 10);
    M.sec.push({ t: `같은 구(${D.sgName}) 동별 구분상가 비교`, blocks: [
      { type: 'table', cols: [{ h: '동', w: 1.4 }, { h: '최근 1년 거래', w: 1, al: 'r' }, { h: '전용 3.3㎡당 중간값', w: 1.4, al: 'r' }], rows: dr.map(([d, a]) => { const r = [{ t: d + (d === u.d ? ' (이 동)' : ''), bold: d === u.d }, a.length + '건', man(median(a))]; r.hl = d === u.d; return r; }) },
      { type: 'para', t: `${M.period.label} · 직거래·지분 거래 제외, 최근 1년 5건 이상인 동만. 숙박(생활형 숙박시설)·판매·근린생활이 섞여 있어요.`, note: 1 }] });
    M.sec.push(rentRone(f.rone, D.sgName));
    tail(M, D, k, 'shop', ['국토교통부 상업업무용 부동산 매매 실거래가 · 한국부동산원 상업용부동산 임대동향', f.v]);
    return M;
  };
  function rentRone(rone, sgName) {
    const rows = [];
    (rone || []).filter(r => r[1] === 'sgg' || r[1] === 'sido').forEach(r => {
      Object.entries(r[2] || {}).forEach(([kk, x]) => { const [typ, met] = kk.split('|'); if (+String(x[1]).slice(0, 4) < 2025) return;
        const v = met === 'vac' ? `공실률 ${(+x[0]).toFixed(1)}%` : met === 'rent' ? `임대료 ㎡당 ${n0(x[0] * 1000)}원/월` : met === 'inc' ? `소득수익률 분기 ${(+x[0]).toFixed(2)}%${x[4] != null ? ` · 최근 1년 ${(+x[4]).toFixed(2)}%` : ''}` : `투자수익률 분기 ${(+x[0]).toFixed(2)}%${x[4] != null ? ` · 최근 1년 ${(+x[4]).toFixed(2)}%` : ''}`;
        rows.push([String(r[0]).split('>').filter(Boolean).join(' › '), typ, v, x[3]]); });
    });
    rows.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
    return { t: '임대 시장(한국부동산원 임대동향)', blocks: rows.length ? [
      { type: 'table', cols: [{ h: '상권·지역', w: 1.5 }, { h: '종류', w: 1 }, { h: '값', w: 2.3 }, { h: '기준', w: 0.9 }], rows: rows.slice(0, 18) },
      { type: 'para', t: `한국부동산원 표본 조사 값이에요(이 건물의 실제 임대료가 아님). 상업용 임대차는 국토교통부 실거래 신고 대상이 아니라 건물별 임대료 자료가 없어요 — 현재 임대차 계약서로 꼭 확인하세요.`, note: 1 }] : [{ type: 'para', t: `${sgName} 상가 임대 통계 자료 부족 — 상업용 임대료는 실거래 신고 대상이 아니에요.` }] };
  }

  /* ---- 통건물: 동 단위(bmap/{구}.json b — 지번 없음, 최근 5년) ---- */
  B.bldg = function (D, k) {
    const f = D.bm, P = PER(), got = P.ymdOf(f.v), to = String(f.to);
    const all = bmRows(f, 'b').map(r => ({ dong: r[0], ymd: String(r[1]), use: r[2], lu: r[3], gfa: +r[4], land: +r[5], amt: +r[6], direct: !!(r[7] & 1), share: !!(r[7] & 2) }))
      .map(t => Object.assign(t, { ppa: ppaOf(t.amt, t.land), ppa2: ppaOf(t.amt, t.gfa), excl: t.direct || t.share || !(t.land > 0) }));
    const tr = all.filter(t => t.dong === k.dong).sort((a, b) => b.ymd.localeCompare(a.ymd)); if (!tr.length) return { err: '이 동의 통건물 거래가 없어요.' };
    const end = endOf(all.map(t => t.ymd), to, got);
    const M = head(D, k, 'bldg', `${k.dong} 통건물(꼬마빌딩)`, [`최근 5년 거래 ${tr.length}건`, '지번 없는 동 단위 자료'], end, got);
    const w12 = P.priceWin(end, 12), s12 = tr.filter(t => inWin(t, w12) && !t.excl), g12 = all.filter(t => inWin(t, w12) && !t.excl);
    const per = periodsOf(tr, end, { ppa2: 1 });
    M.sum = [
      { k: `${k.dong} 최근 1년 통건물 매매`, v: `${s12.length}건`, d: s12.length ? `금액 중간값 ${won(median(s12.map(t => t.amt)))}` : '', key: true },
      { k: '대지 3.3㎡당 중간값(최근 1년)', v: s12.length ? man(median(s12.map(t => t.ppa))) : '자료 부족', d: s12.length ? `연면적 3.3㎡당 ${man(median(s12.map(t => t.ppa2)))}` : '' },
      { k: `${D.sgName} 대지 3.3㎡당(최근 1년)`, v: g12.length ? man(median(g12.map(t => t.ppa))) : '-', d: `${D.sgName} ${g12.length}건` },
      { k: '최근 3년 이 동 거래', v: `${tr.filter(t => t.ymd >= P.priceWin(end, 36).from).length}건`, d: '직거래·지분 포함 신고 건수' }
    ];
    M.sec.push(secSummary(M, per, tr.slice(0, 10).map(t => [{ t: dotDate(t.ymd), sub: t.direct ? '직거래' : t.share ? '지분 거래' : '' }, { t: t.use, sub: t.lu ? t.lu + '지역' : '' }, `${m2(t.land)} · ${m2(t.gfa)}`, { t: won(t.amt), bold: true }, man(t.ppa), man(t.ppa2)]),
      [{ h: '계약일', w: 1 }, { h: '용도 · 용도지역', w: 1.5 }, { h: '대지 · 연면적', w: 1.35, al: 'r' }, { h: '거래 금액', w: 1.2, al: 'r' }, { h: '대지 3.3㎡당', w: 1, al: 'r' }, { h: '연면적 3.3㎡당', w: 1, al: 'r' }], `${k.dong} 통건물 매매 실거래`,
      '통건물은 거래마다 땅 크기·도로·건물 상태가 달라 중간값은 참고용이에요. 대지 3.3㎡당 = 금액 ÷ 대지면적 × 3.3058. 지번은 공개 자료에 없고 싣지 않았어요.', 1));
    const months = monthsBack(end.slice(0, 6), 36);
    M.sec.push(secTrend(M, monthly(all, months), '대지 3.3㎡당(만 원)', `${D.sgName} 통건물 전체`, monthly(tr, months)));
    const byD = {}; all.filter(t => inWin(t, w12) && !t.excl).forEach(t => (byD[t.dong] = byD[t.dong] || []).push(t));
    const dr = Object.entries(byD).sort((a, b) => b[1].length - a[1].length).slice(0, 10);
    M.sec.push({ t: `같은 구(${D.sgName}) 동별 통건물 비교`, blocks: [
      { type: 'table', cols: [{ h: '동', w: 1.3 }, { h: '최근 1년 거래', w: 0.9, al: 'r' }, { h: '금액 중간값', w: 1.2, al: 'r' }, { h: '대지 3.3㎡당', w: 1.1, al: 'r' }, { h: '연면적 3.3㎡당', w: 1.1, al: 'r' }],
        rows: dr.map(([d, a]) => { const r = [{ t: d + (d === k.dong ? ' (이 동)' : ''), bold: d === k.dong }, a.length + '건', won(median(a.map(t => t.amt))), man(median(a.map(t => t.ppa))), man(median(a.map(t => t.ppa2)))]; r.hl = d === k.dong; return r; }) },
      { type: 'para', t: `${M.period.label} · 직거래·지분 거래 제외. 건수가 5건 미만인 동은 값이 크게 흔들려요.`, note: 1 }] });
    M.sec.push(rentRone(D.file && D.file.rone, D.sgName));
    tail(M, D, k, 'bldg', ['국토교통부 상업업무용 부동산 매매 실거래가 · 한국부동산원 상업용부동산 임대동향', f.v]);
    return M;
  };

  /* ---- 토지: 읍·면·동 집계만(land/{구}.json — 개별 거래 비공개 규칙) ---- */
  B.land = function (D, k) {
    const f = D.file, e = (f.e || {})[k.dong]; if (!e) return { err: '읍·면·동을 찾지 못했어요.' };
    const P = PER(), got = P.ymdOf(D.ixv.v || D.ixv.updated || ''), to = String(f.to);
    const allM = []; for (let ym = f.from; ym <= f.to; ym = P.ymAdd(ym, 1)) allM.push(ym);
    const ok = P.closedMonth(to), iOk = allM.indexOf(ok), sum = (a, m) => a.slice(Math.max(0, iOk - m + 1), iOk + 1).reduce((x, v) => x + (+v || 0), 0);
    const spanM = m => `${P.dayKo(P.ymAdd(ok, -(m - 1)) + '01')} ~ ${P.dayKo(P.monthEnd(ok))}`;
    const end = P.monthEnd(ok);
    const M = head(D, k, 'land', `${k.dong} 토지`, [`${f.sd} ${f.n}`, '읍·면·동 집계(개별 거래 비공개)'], end, got || P.monthEnd(to));
    M.period.label = `${spanM(12)} 계약(신고 끝난 달까지) · ${got ? P.mdKo(got, end) + '까지 신고된 거래 기준' : ''}`;
    const pj = e.pj || {}, jm = Object.entries(pj).filter(([, v]) => v && v[0] > 0).sort((a, b) => b[1][0] - a[1][0]);
    const n12 = sum(e.n, 12), h12 = sum(e.h, 12), sn12 = sum(f.s.n, 12), sh12 = sum(f.s.h, 12);
    const top = jm[0];
    M.sum = [
      { k: `${k.dong} 최근 1년 토지 매매`, v: `${n0(n12)}건`, d: `그 전 1년 ${n0(e.n.slice(Math.max(0, iOk - 23), iOk - 11).reduce((x, v) => x + (+v || 0), 0))}건 · ${spanM(12)}`, key: true },
      { k: '그중 지분 거래', v: `${n0(h12)}건(${n12 ? Math.round(h12 / n12 * 1000) / 10 : 0}%)`, d: `${f.n} 전체 ${sn12 ? Math.round(sh12 / sn12 * 1000) / 10 : 0}%` },
      { k: top ? `가장 많이 거래된 지목: ${top[0]}` : '지목별 값', v: top && top[1][2] ? `3.3㎡당 ${n0(top[1][2] * PY / 10000)}만 원` : '자료 부족', d: top ? `㎡당 ${n0(top[1][2])}원 · 최근 36개월 ${n0(top[1][0])}건(지분 제외)` : '' },
      { k: '거래 급증 신호(지분)', v: e.fz ? `${e.fz}단계` : '없음', d: '최근 6개월 지분 거래가 평소보다 크게 늘었는지(엔진 판정)' }
    ];
    const rows = [1, 3, 6, 12].map(m => [`최근 ${m}개월`, spanM(m), n0(sum(e.n, m)) + '건', n0(sum(e.h, m)) + '건', n0(sum(f.s.n, m)) + '건']);
    const pr = [P.ymAdd(f.pfrom, 0), to]; const pspan = `${P.dayKo(f.pfrom + '01')} ~ ${P.dayKo(P.monthEnd(to))} 계약`;
    const tbl = (obj) => Object.entries(obj || {}).filter(([, v]) => v && v[0] > 0).sort((a, b) => b[1][0] - a[1][0]).slice(0, 8).map(([j, v]) => [j, n0(v[0]) + '건', v[2] ? n0(v[1]) + ' / ' + n0(v[2]) + ' / ' + n0(v[3]) : '표본 적음', v[2] ? man(Math.round(v[2] * PY / 10000)) : '-', v[5] ? `${n0(v[5])}건${v[6] ? ' · ' + n0(v[6]) + '원' : ''}` : '-']);
    const TC = [{ h: '구분', w: 1.3 }, { h: '일반 거래', w: 0.8, al: 'r' }, { h: '㎡당 25% / 가운데 / 75% (원)', w: 2, al: 'r' }, { h: '3.3㎡당 가운데', w: 1.05, al: 'r' }, { h: '지분 거래(㎡당 가운데)', w: 1.3, al: 'r' }];
    M.sec.push({ t: '한눈에 요약', newPage: true, blocks: [{ type: 'stats', items: M.sum }, { type: 'h3', t: '기간별 토지 매매 건수(신고 끝난 달까지)' },
      { type: 'table', cols: [{ h: '기간', w: 0.8 }, { h: '계약일 범위', w: 2.1 }, { h: `${k.dong}`, w: 0.8, al: 'r' }, { h: '그중 지분', w: 0.8, al: 'r' }, { h: `${f.n} 전체`, w: 0.9, al: 'r' }], rows },
      { type: 'h3', t: `지목별 ㎡당 가격 분포(${pspan})` }, { type: 'table', cols: TC, rows: tbl(pj) },
      { type: 'h3', t: '용도지역별 ㎡당 가격 분포(같은 기간)' }, { type: 'table', cols: TC, rows: tbl(e.pu) },
      { type: 'para', t: '토지는 필지마다 모양·도로·경사가 달라 개별 거래를 그대로 비교하기 어렵고, 개인 땅이 드러나지 않게 집예보는 토지 개별 거래(지번·금액)를 싣지 않아요. 대신 읍·면·동 단위 분포(25%·가운데·75% 지점)를 보여 드려요. 지분 거래는 일반 거래 분포에서 뺐어요.', note: 1 }] });
    const months = monthsBack(ok, 36), idx = months.map(m => allM.indexOf(m));
    const mo = { months, cnt: idx.map(i => i >= 0 ? +e.n[i] || 0 : 0), val: months.map(() => null), few: months.map(() => false), cnt2: idx.map(i => i >= 0 ? +e.h[i] || 0 : 0) };
    const yb = []; Object.entries(e.y || {}).slice(0, 3).forEach(([j, arr]) => (arr || []).filter(x => +x[0] >= +to.slice(0, 4) - 5).forEach(x => yb.push([j, String(x[0]) + (String(x[0]) === to.slice(0, 4) ? `년(1~${+to.slice(4, 6)}월)` : '년'), n0(x[1]) + '건', x[2] ? n0(x[2]) + '원' : '-', x[2] ? man(Math.round(x[2] * PY / 10000)) : '-'])));
    M.sec.push({ t: '거래량 흐름(최근 3년)', newPage: true, blocks: [
      { type: 'para', t: `${P.dayKo(months[0] + '01')} ~ ${P.dayKo(P.monthEnd(ok))} 계약 · 월별 토지 매매 건수(파란 막대 = 전체, 주황 막대 = 그중 지분 거래). 토지는 월별 가격선을 그리지 않아요 — 달마다 팔린 땅의 종류가 달라 값이 흔들려서예요.`, note: 1 },
      { type: 'vol', mo, stack: 1 },
      yb.length ? { type: 'h3', t: '연도별 지목 ㎡당 가운데 값' } : null,
      yb.length ? { type: 'table', cols: [{ h: '지목', w: 0.9 }, { h: '연도', w: 0.7 }, { h: '거래', w: 0.7, al: 'r' }, { h: '㎡당 가운데', w: 1.1, al: 'r' }, { h: '3.3㎡당 가운데', w: 1.1, al: 'r' }], rows: yb.slice(0, 24) } : { type: 'para', t: '연도별 지목 가격 자료 부족.' }
    ].filter(Boolean) });
    const er = Object.entries(f.e).map(([d, x]) => { const n = sum(x.n, 12), h = sum(x.h, 12), j = (x.pj || {})[top ? top[0] : '전']; return { d, n, h, j }; }).filter(x => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 12);
    M.sec.push({ t: `같은 시(${f.n}) 읍·면·동 비교`, blocks: [
      { type: 'table', cols: [{ h: '읍·면·동', w: 1.2 }, { h: '1년 매매', w: 0.8, al: 'r' }, { h: '지분 비율', w: 0.8, al: 'r' }, { h: `${top ? top[0] : '전'} ㎡당 가운데(36개월)`, w: 1.5, al: 'r' }, { h: '3.3㎡당', w: 1, al: 'r' }],
        rows: er.map(x => { const r = [{ t: x.d + (x.d === k.dong ? ' (이곳)' : ''), bold: x.d === k.dong }, n0(x.n) + '건', x.n ? (Math.round(x.h / x.n * 1000) / 10) + '%' : '-', x.j && x.j[2] ? n0(x.j[2]) + '원' : '표본 적음', x.j && x.j[2] ? man(Math.round(x.j[2] * PY / 10000)) : '-']; r.hl = x.d === k.dong; return r; }) },
      { type: 'para', t: `1년 = ${spanM(12)} 계약. 지분 비율이 시 전체보다 크게 높으면 여러 사람에게 쪼개 파는 거래(기획부동산 의심)가 섞였는지 살펴보세요.`, note: 1 }] });
    tail(M, D, k, 'land', ['국토교통부 토지 매매 실거래가(공공데이터포털) — 읍·면·동 집계', D.ixv.v || '']);
    return M;
  };

  /* ---- 원룸·투룸: 동 단위 전월세(rent/v·rent/o — 전용 33㎡ 이하 원룸, 33~60㎡ 투룸) ---- */
  B.oneroom = function (D, k) {
    const P = PER(), got = P.ymdOf(D.rv.v), to = String(D.rv.to);
    const pull = (F, kind) => (F.units || []).flatMap(u => (Array.isArray(u[10]) ? u[10] : []).map(r => ({ dong: u[0], name: u[1], kind, ymd: String(r[0]), area: +r[1], floor: r[2], dep: +r[3], mon: +r[4], type: ['신규', '갱신', ''][r[5]] || '' })));
    const all = pull(D.rv, '빌라').concat(pull(D.ro, '오피스텔')).filter(t => t.area > 0 && t.area <= 60).map(t => Object.assign(t, { band: t.area <= 33 ? '원룸' : '투룸' }));
    const end = endOf(all.map(t => t.ymd), to, got);
    const tr = all.filter(t => t.dong === k.dong).sort((a, b) => b.ymd.localeCompare(a.ymd));
    const M = head(D, k, 'oneroom', `${k.dong} 원룸·투룸 전월세`, ['빌라·오피스텔', '원룸 = 전용 33㎡ 이하 · 투룸 = 33~60㎡'], end, got);
    const w12 = P.priceWin(end, 12), t12 = tr.filter(t => inWin(t, w12));
    const grp = (a, band, wol) => a.filter(t => t.band === band && (wol ? t.mon > 0 : !t.mon) && t.type !== '갱신');
    const o1 = grp(t12, '원룸', 1), o2 = grp(t12, '투룸', 1), j1 = grp(t12, '원룸', 0), j2 = grp(t12, '투룸', 0);
    const wtxt = a => a.length ? `보증금 ${won(median(a.map(t => t.dep)))} / 월 ${n0(median(a.map(t => t.mon)))}만 원` : '자료 부족';
    M.sum = [
      { k: '원룸 월세 중간값(신규, 최근 1년)', v: o1.length ? `월 ${n0(median(o1.map(t => t.mon)))}만 원` : '자료 부족', d: o1.length ? `보증금 ${won(median(o1.map(t => t.dep)))} · ${o1.length}건` : '', key: true },
      { k: '투룸 월세 중간값(신규, 최근 1년)', v: o2.length ? `월 ${n0(median(o2.map(t => t.mon)))}만 원` : '자료 부족', d: o2.length ? `보증금 ${won(median(o2.map(t => t.dep)))} · ${o2.length}건` : '' },
      { k: '원룸 전세 중간값(신규)', v: j1.length ? won(median(j1.map(t => t.dep))) : '자료 부족', d: `${j1.length}건` },
      { k: '투룸 전세 중간값(신규)', v: j2.length ? won(median(j2.map(t => t.dep))) : '자료 부족', d: `${j2.length}건` }
    ];
    const rows = [1, 3, 6, 12].map(m => { const w = P.priceWin(end, m), a = tr.filter(t => inWin(t, w)); const ow = grp(a, '원룸', 1), tw = grp(a, '투룸', 1);
      return [`최근 ${m}개월`, w ? `${P.dayKo(w.from)} ~ ${P.dayKo(w.to)}` : '', a.length + '건', `${a.filter(t => t.band === '원룸').length} / ${a.filter(t => t.band === '투룸').length}`, ow.length ? `월 ${n0(median(ow.map(t => t.mon)))}만(${ow.length})` : '-', tw.length ? `월 ${n0(median(tw.map(t => t.mon)))}만(${tw.length})` : '-']; });
    M.sec.push({ t: '한눈에 요약', newPage: true, blocks: [{ type: 'stats', items: M.sum },
      { type: 'h3', t: '기간별 전월세 계약' },
      { type: 'table', cols: [{ h: '기간', w: 0.8 }, { h: '계약일 범위', w: 2 }, { h: '계약', w: 0.6, al: 'r' }, { h: '원룸 / 투룸', w: 0.85, al: 'r' }, { h: '원룸 신규 월세', w: 1.05, al: 'r' }, { h: '투룸 신규 월세', w: 1.05, al: 'r' }], rows },
      { type: 'para', t: `${M.period.label} · 방 개수는 실거래 신고 항목에 없어 전용면적으로 나눈 대략적 구분이에요. 중간값은 신규 계약만(갱신 계약은 인상 상한이 있어 따로).`, note: 1 },
      { type: 'h3', t: '최근 계약 10건' },
      { type: 'table', cols: [{ h: '계약일', w: 1 }, { h: '건물', w: 1.7 }, { h: '크기', w: 0.55, al: 'c' }, { h: '층', w: 0.45, al: 'r' }, { h: '전용', w: 0.75, al: 'r' }, { h: '보증금 · 월세', w: 1.75, al: 'r' }],
        rows: tr.slice(0, 10).map(t => [{ t: dotDate(t.ymd), sub: t.type }, { t: isJibunName(t.name) ? `${t.dong} ${t.kind}` : t.name, sub: t.kind }, t.band, fl(t.floor), m2(t.area), { t: t.mon ? `${won(t.dep)} / 월 ${n0(t.mon)}만 원` : `전세 ${won(t.dep)}`, bold: true }]) }] });
    const months = monthsBack(end.slice(0, 6), 36);
    const asT = a => a.map(t => Object.assign({}, t, { ppa: t.mon, excl: t.type === '갱신' }));
    const moO = monthly(asT(tr.filter(t => t.band === '원룸' && t.mon > 0)), months), moT = monthly(asT(tr.filter(t => t.band === '투룸' && t.mon > 0)), months);
    moO.cnt = monthly(tr, months).cnt;
    M.sec.push(secTrend(M, moO, '신규 월세(만 원/월)', '원룸 월세', null, moT, '투룸 월세', '선 = 그 달까지 3개월 신규 월세 중간값(보증금 크기와 무관하게 월세만), 막대 = 그 달 원룸·투룸 전월세 계약 수(갱신 포함).'));
    const ds = {}; all.filter(t => inWin(t, w12) && t.band === '원룸' && t.mon > 0 && t.type !== '갱신').forEach(t => (ds[t.dong] = ds[t.dong] || []).push(t));
    const dr = Object.entries(ds).filter(([, a]) => a.length >= 20).sort((a, b) => b[1].length - a[1].length).slice(0, 10);
    M.sec.push({ t: `같은 구(${D.sgName}) 동별 원룸 월세 비교`, blocks: [
      { type: 'table', cols: [{ h: '동', w: 1.2 }, { h: '원룸 신규 월세 계약', w: 1.1, al: 'r' }, { h: '보증금 중간값', w: 1.2, al: 'r' }, { h: '월세 중간값', w: 1, al: 'r' }],
        rows: dr.map(([d, a]) => { const r = [{ t: d + (d === k.dong ? ' (이 동)' : ''), bold: d === k.dong }, a.length + '건', won(median(a.map(t => t.dep))), `월 ${n0(median(a.map(t => t.mon)))}만 원`]; r.hl = d === k.dong; return r; }) },
      { type: 'para', t: `${M.period.label} · 신규 계약 20건 이상인 동만. 보증금이 크면 월세가 낮아지니 두 값을 함께 보세요.`, note: 1 }] });
    const RD = D.rd && D.rd.units ? D.rd.units.filter(r => r[0] === k.dong && /^(30㎡ 미만|30~50㎡)$/.test(r[1])) : [];
    M.sec.push({ t: '단독·다가구 원룸(참고)', blocks: RD.length ? [{ type: 'table', cols: [{ h: '계약 면적대', w: 1 }, { h: '3년 전세', w: 0.8, al: 'r' }, { h: '3년 월세', w: 0.8, al: 'r' }], rows: RD.map(r => [r[1], n0(r[2]) + '건', n0(r[3]) + '건']) },
      { type: 'para', t: '단독·다가구 전월세는 건물별 계약이 아니라 동·면적대별 묶음 자료만 있어 위 중간값에 섞지 않았어요(면적대 경계도 30㎡·50㎡로 달라요).', note: 1 }] : [{ type: 'para', t: '이 동의 단독·다가구 전월세 묶음 자료 없음.' }] });
    tail(M, D, k, 'oneroom', ['국토교통부 연립·다세대·오피스텔·단독·다가구 전월세 실거래가(공공데이터포털)', D.rv.v]);
    return M;
  };

  /* ---- 분양권: 단지 하나(presale/{구}.json cx 단지 묶음 · rt 구 최근 30건 · 분양 공고) ---- */
  B.presale = function (D, k) {
    const f = D.file, c = (f.cx || []).find(x => x.a === k.name); if (!c) return { err: '단지를 찾지 못했어요.' };
    const P = PER(), got = P.ymdOf(f.v), to = String(f.to);
    const rt = (f.rt || []).map(r => ({ ymd: String(r[0]), dong: r[1], name: r[2], blk: r[3], area: +r[4], floor: r[5], amt: +r[6], kind: r[7] === '입' ? '입주권' : '분양권', how: r[8] })).map(t => Object.assign(t, { ppa: ppaOf(t.amt, t.area), excl: t.how === '직거래' }));
    const end = endOf(rt.map(t => t.ymd), to, got), my = rt.filter(t => t.name === k.name).sort((a, b) => b.ymd.localeCompare(a.ymd));
    const N = (D.notices || []).filter(x => x.g === f.c && x.src === 'apt' && x.n === k.name)[0] || null;
    const M = head(D, k, 'presale', k.name, [c.e, N && N.hh ? `${n0(N.hh)}세대` : '', N && N.mv ? `입주 예정 ${ymKo(N.mv)}` : ''], end, got);
    const allM = []; for (let ym = f.from; ym <= f.to; ym = P.ymAdd(ym, 1)) allM.push(ym);
    const ok = String(f.ok), iOk = allM.indexOf(ok), sumM = (a, m) => (a || []).slice(Math.max(0, iOk - m + 1), iOk + 1).reduce((x, v) => x + (+v || 0), 0);
    const spanM = m => `${P.dayKo(P.ymAdd(ok, -(m - 1)) + '01')} ~ ${P.dayKo(P.monthEnd(ok))}`;
    M.sum = [
      { k: '이 단지 최근 1년 분양권 거래', v: `${n0(c.b12)}건`, d: `입주권 ${n0(c.i12)}건 · 최근 3년 ${n0(c.n36)}건(엔진 집계)`, key: true },
      { k: '전용 3.3㎡당 중간값(최근 36개월)', v: c.pp36 ? man(c.pp36) : '자료 부족', d: '분양권 거래 금액 기준(엔진 집계)' },
      { k: '가장 최근 거래', v: c.last ? won(c.last[1]) : '-', d: c.last ? `${dotDate(c.last[0])} · 전용 ${m2(c.last[2])}` : '' },
      { k: `${f.nm} 최근 1년 분양권 거래`, v: `${n0(sumM(f.s.b, 12))}건`, d: `${spanM(12)}` }
    ];
    const ty = N && Array.isArray(N.ty) ? N.ty.filter(t => +t[1] > 0) : [];
    M.sec.push({ t: '한눈에 요약', newPage: true, blocks: [{ type: 'stats', items: M.sum },
      { type: 'h3', t: `이 단지 최근 분양권 실거래${my.length < 5 ? `(공개된 시 최근 신고 30건 중 ${my.length}건 — 자료 부족)` : ''}` },
      my.length ? { type: 'table', cols: [{ h: '계약일', w: 1 }, { h: '구분', w: 0.7, al: 'c' }, { h: '층', w: 0.5, al: 'r' }, { h: '전용', w: 0.8, al: 'r' }, { h: '거래 금액', w: 1.3, al: 'r' }, { h: '전용 3.3㎡당', w: 1.1, al: 'r' }],
        rows: my.slice(0, 10).map(t => [{ t: dotDate(t.ymd), sub: t.how === '직거래' ? '직거래' : '' }, t.kind, fl(t.floor), m2(t.area), { t: won(t.amt), bold: true }, man(t.ppa)]) } : { type: 'para', t: '이 단지의 개별 거래가 공개 범위에 없어요 — 자료 부족.' },
      { type: 'para', t: `공개 자료는 단지별 1년·3년 건수와 3년 중간값, 그리고 시 전체 최근 신고 30건까지예요. 단지별 거래 목록 전체는 아직 공개 자료에 없어 기간별(1·3·6개월) 단지 중간값을 낼 수 없어요(자료 부족). 거래 금액은 분양가 + 웃돈(프리미엄)이 합쳐진 값이에요.`, note: 1 },
      ty.length ? { type: 'h3', t: `분양 공고 분양가(청약홈 · ${N.pb ? P.dayKo(N.pb) : ''} 공고)` } : null,
      ty.length ? { type: 'table', cols: [{ h: '주택형', w: 1.2 }, { h: '전용', w: 0.8, al: 'r' }, { h: '공급 세대', w: 0.8, al: 'r' }, { h: '분양가(최고)', w: 1.3, al: 'r' }, { h: '전용 3.3㎡당', w: 1.1, al: 'r' }], rows: ty.map(t => [t[0], m2(t[1]), n0(t[2]) + '세대', t[3] ? won(t[3]) : '-', t[3] ? man(ppaOf(t[3], t[1])) : '-']) } : { type: 'para', t: N ? `청약홈 분양 공고(${N.pb ? P.dayKo(N.pb) : ''} 공고)는 있지만 주택형별 분양가가 공개 자료에 실려 있지 않아요 — 분양가 대비 웃돈은 계산하지 않았어요(자료 부족).` : '이 단지의 분양 공고를 찾지 못했어요(자료 부족).' }
    ].filter(Boolean) });
    const months = monthsBack(end.slice(0, 6), 36), idx = months.map(m => allM.indexOf(m));
    const mo = { months, cnt: idx.map(i => i >= 0 ? +f.s.b[i] || 0 : 0), val: idx.map(i => i >= 0 && f.s.pp && f.s.pp[i] > 0 && f.s.b[i] > 0 ? +f.s.pp[i] : null), few: idx.map(i => i >= 0 && f.s.b[i] > 0 && f.s.b[i] < 3), monthOnly: 1 };
    M.sec.push(secTrend(M, mo, '전용 3.3㎡당(만 원)', `${f.nm} 분양권 전체(월별 중간값)`));
    const cx = (f.cx || []).filter(x => x.e === c.e || x.b12 >= 50).sort((a, b) => b.b12 - a.b12).slice(0, 10);
    if (!cx.includes(c)) cx.unshift(c);
    M.sec.push({ t: '같은 지역 분양권 단지 비교', blocks: [
      { type: 'table', cols: [{ h: '단지', w: 2.3 }, { h: '읍·면·동', w: 0.9 }, { h: '1년 분양권 거래', w: 0.9, al: 'r' }, { h: '3년 전용 3.3㎡당', w: 1.2, al: 'r' }, { h: '가장 최근 거래', w: 1.4, al: 'r' }],
        rows: cx.map(x => { const r = [{ t: x.a + (x === c ? ' (이 단지)' : ''), bold: x === c }, x.e, n0(x.b12) + '건', x.pp36 ? man(x.pp36) : '-', x.last ? { t: won(x.last[1]), sub: `${dotDate(x.last[0])} · ${m2(x.last[2])}` } : '-']; r.hl = x === c; return r; }) },
      { type: 'para', t: `1년 = ${spanM(12)} 계약(엔진 집계). 같은 읍·면·동이거나 1년 50건 이상인 단지만 실었어요. 공급 시기·브랜드·입지가 달라 3.3㎡당 차이를 그대로 비교하면 안 돼요.`, note: 1 }] });
    tail(M, D, k, 'presale', ['국토교통부 아파트 분양권전매 실거래가(공공데이터포털) · 청약홈 분양 공고(한국부동산원)', f.v]);
    return M;
  };

  /* ---------- 공통 머리·꼬리 ---------- */
  function head(D, k, kind, title, chips, end, got, o) {
    const P = PER(), I = kst(D.now), w12 = P.priceWin(end, 12);
    return { v: 1, kind, kindName: KINDS[kind].name, basis: KINDS[kind].basis, title, code: k.code, dong: (o && o.dong) || k.dong || '', addr: [D.sdName, D.sgName, (o && o.dong) || k.dong].filter(Boolean).join(' '), chips: chips.filter(Boolean),
      issued: I, period: { got, end, gotKo: P.dayKo(got), endKo: P.dayKo(end), win: w12, label: P.priceLabel(w12, got), note: P.recentNote(w12, got), span3: `${P.dayKo(P.ymAdd(end.slice(0, 6), -35) + '01')} ~ ${P.dayKo(end)} 계약` },
      sec: [], sum: [], sources: [], limits: [] };
  }
  function secSummary(M, per, rows, cols, title, note, ppa2) {
    return { t: '한눈에 요약', newPage: true, blocks: [{ type: 'stats', items: M.sum }, { type: 'h3', t: `기간별 매매 거래(${M.basis} 기준)` },
      { type: 'table', cols: [{ h: '기간', w: 0.8 }, { h: '계약일 범위', w: 2.1 }, { h: '건수', w: 0.95, al: 'r' }, { h: '금액 중간값', w: 1.25, al: 'r' }, { h: `${M.kind === 'bldg' ? '대지' : '전용'} 3.3㎡당`, w: 1.1, al: 'r' }].concat(ppa2 ? [{ h: M.kind === 'bldg' ? '연면적 3.3㎡당' : '대지지분 3.3㎡당', w: 1.1, al: 'r' }] : []),
        rows: per.map(p => [`최근 ${p.m}개월`, p.span, p.n + '건' + (p.nx ? `(+제외 ${p.nx})` : ''), p.n ? { t: won(p.med), bold: true } : '거래 없음', p.n && p.medPpa ? man(p.medPpa) : '-'].concat(ppa2 ? [p.medPpa2 ? man(p.medPpa2) : '-'] : [])) },
      { type: 'para', t: `${M.period.label}${M.period.note ? ' · ' + M.period.note : ''} · 건수가 적으면 중간값이 크게 흔들려요.`, note: 1 },
      { type: 'h3', t: `${title}${rows.length < 10 && !/전부/.test(title) ? `(최근 ${rows.length}건)` : ` 최근 ${rows.length}건`}` },
      { type: 'para', t: note, note: 1 },
      rows.length ? { type: 'table', cols, rows } : { type: 'para', t: '최근 3년 개별 거래가 없어요.' }] };
  }
  function secTrend(M, mo, valLab, nameLab, dots, mo2, name2, why) {
    const P = PER(), pend = P.isPending(mo.months[mo.months.length - 1], M.period.end.slice(0, 6)) || (P.dayAdd(M.period.end, 30) > M.period.got) ? mo.months[mo.months.length - 1] : '';
    const n12 = mo.cnt.slice(-12).reduce((a, v) => a + v, 0), prev = mo.cnt.slice(-24, -12).reduce((a, v) => a + v, 0);
    return { t: '가격·거래량 흐름(최근 3년)', newPage: true, blocks: [
      { type: 'para', t: `${M.period.span3} · ${why || (mo.monthOnly ? '선 = 그 달 거래의 중간값(엔진 월별 집계)' : '선 = 그 달까지 3개월 실거래 3.3㎡당 중간값(직거래·지분 등 제외)')}. 거래가 없는 달은 점을 찍지 않고 선을 끊었어요(0원으로 그리지 않음). 빈 동그라미 = 표본 3건 미만.`, note: 1 },
      { type: 'chart', mo, valLab, nameLab, dots: dots || null, dotsLab: M.kind === 'bldg' ? `${M.dong}(그 달까지 3개월 중간값)` : '이 건물(그 달까지 3개월 중간값)', mo2: mo2 || null, name2: name2 || '' },
      { type: 'h3', t: `월별 거래 건수 · 최근 12개월 ${n0(n12)}건 (그 전 12개월 ${n0(prev)}건)` },
      { type: 'vol', mo, pending: pend },
      pend ? { type: 'para', t: `${ymKo(pend)} 계약은 신고 기한(계약 뒤 30일)이 남아 연한 막대로 표시했어요. 건수가 더 늘 수 있어요.`, note: 1 } : null,
      { type: 'months', mo, valLab }
    ].filter(Boolean) };
  }
  function tail(M, D, k, kind, src) {
    const P = PER();
    const reg = regBlock(k.code, kind, P.dayKo(M.period.got) ? `${M.period.got.slice(0, 4)}-${M.period.got.slice(4, 6)}-${M.period.got.slice(6, 8)}` : undefined);
    const pop = popBlock(D.ix, k.code);
    M.sec.push({ t: `지역 인구·수요(${pop.area || D.sgName} · 시·군·구 단위)`, blocks: pop.rows.length ? [
      { type: 'table', cols: [{ h: '지표', w: 1.6 }, { h: '값·기준', w: 2.6 }, { h: '비교', w: 1.3 }], rows: pop.rows.map(r => [{ t: r[0], bold: true }, r[1], r[2]]) },
      { type: 'para', t: `이 건물·동네 주민 통계가 아니라 ${pop.area || D.sgName} 전체 통계예요. 출처: 행정안전부 주민등록인구 · 통계청 국내인구이동통계. 읍·면·동 단위 인구와 월별 전입·전출 표는 아직 공개 자료에 없어요(자료 부족).`, note: 1 }] : [{ type: 'para', t: '이 시·군·구의 인구·이동 자료를 확인하지 못했어요(자료 부족).' }] });
    if (D.lifeOn !== false) {
      const L = lifeBlock(D.life, D.poi, D.xy, k.code, M.dong, D.center);
      M.sec.push({ t: '생활환경(보유 자료)', blocks: L.rows.length ? [{ type: 'table', cols: [{ h: '항목', w: 1.4 }, { h: '내용', w: 3.6 }], rows: L.rows.map(r => [{ t: r[0], bold: true }, r[1]]) }, { type: 'para', t: L.note, note: 1 }] : [{ type: 'para', t: L.note }] });
      if (L.rows.length) M.sources.push({ t: SRC_LIFE, at: D.life && D.life.at ? Object.values(D.life.at).sort().slice(-1)[0] : '', use: '생활환경' });
    }
    M.sec.push({ t: '규제(기준일 현재)', blocks: [{ type: 'table', cols: [{ h: '규제', w: 1.4 }, { h: '이 시·군·구', w: 3.6 }], rows: reg.rows.map(r => [{ t: r[0], bold: true }, r[1]]) }, { type: 'para', t: `${reg.basis}. ${reg.note}`, note: 1 }] });
    M.sec.push({ t: '계약 전 확인할 점', blocks: [{ type: 'check', items: CHECK.common.concat(CHECK[kind] || []) }] });
    M.sources.unshift({ t: src[0], at: P.dayKo(P.ymdOf(src[1])) || String(src[1] || ''), use: '거래·가격·건수' });
    M.sources.push({ t: '행정안전부 주민등록인구 · 통계청 국내인구이동통계', at: pop.at ? pop.at + ' 기준' : '', use: '지역 인구·수요' });
    M.sources.push({ t: '집예보 규제지역 표(국토교통부·서울시·경기도 공고)', at: (REG() && REG().CHECKED) || '', use: '규제' });
    M.limits.push('공공 자료를 정리한 참고 자료예요. 앞으로의 가격을 말하지 않고, 사거나 팔라고 권하지 않아요.');
    M.limits.push('실거래는 계약 뒤 30일 안에 신고돼요 — 가장 최근 달은 건수가 더 늘 수 있어요. 해제(취소) 신고된 거래는 원자료에서 빠져 있어요.');
    M.limits.push('지번·개인을 알아볼 수 있는 정보는 싣지 않았어요.');
  }

  function build(D, kind, key) {
    if (!B[kind]) return { err: '모르는 유형' };
    const M = B[kind](D, key || {});
    if (M && !M.err) { const txt = JSON.stringify(M); const hit = NO_FV.exec(txt); if (hit) M.fvHit = hit[0]; }
    return M;
  }
  const API = { build, KINDS, NO_FV, util: { median, won, man, ppaOf, pyOf, n0, dotDate, ymDot, ymKo, m2, isJibunName, monthly, periodsOf, endOf, regBlock, popBlock, lifeBlock } };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_TRPT = API;
})(typeof window !== 'undefined' ? window : globalThis);
