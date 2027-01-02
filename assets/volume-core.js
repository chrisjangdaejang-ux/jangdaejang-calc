/* 단독·다가구·분양권·입주권 거래량 공용(engine docs/collab/43-volume-house-presale.md — 대표 지시 2026-12-05 17:49 '거래량이 있어야 전문적인 상담')
   자료(공개, 엔진 scripts/volume_feed.py — 국토교통부 실거래가 공개시스템 원자료를 세기만):
     data/house/index.json   {v, to, ok, m0, kr:{nm, t[], r[]}, sid:{sNN:{nm, t[], r[]}}, g:{시군구:{nm, sid, from, t[25], r[25]}}}   t 매매 · r 전월세(월별 건수, 마지막 칸 = to)
     data/presale/index.json {… b[] 분양권 · i[] 입주권 …}
     data/house/{시군구}.json   t:{n,d,g,p,pp} r:{n,j,w,dp} e:{동:{t12,t12b,r12,r12b,p36,pp36}} rt rr (최근 거래)
     data/presale/{시군구}.json s:{b,i,p,pp} e:{동:{b12,i12,b12b,i12b}} cx:[단지 묶음] rt
   비교 기준 달 ok = to 의 전달(계약 뒤 30일 안 신고라 가장 최근 달은 아직 늘어나는 중). 비교는 'ok 까지 최근 n개월' vs '1년 전 같은 n개월'.
   원칙: 숫자는 파일 값 그대로(더하기·나누기만). 거래가 늘거나 줄었다는 사실만 — 값이 오른다·내린다·사라·팔라는 말 없음.
   화면(시장 온도 assets/temp-view.js·첫 화면 오늘의 집값 소식)·내 비서 도구(assets/assistant-tools.js trade_volume)·tools/volume-test.js 가 함께 씀. window.JDJ_VOL / node require */
(function (root) {
  'use strict';
  /* 신고 끝난 달(완결월) 공용 규칙 — assets/period-core.js(지도·통계·원룸이 같은 함수). 화면에서는 이 파일보다 먼저 실음 */
  const PC = (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? require('./period-core.js') : root.JDJ_PERIOD;
  const closedOf = to => PC ? PC.closedMonth(to) : ymAdd(to, -1);   // period-core 를 못 실은 화면(비서 등)도 같은 규칙 — tools/period-core-test.js 가 두 값을 대조
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const DATA = JB.DATA + 'data/';
  /* 종류: f 파일 폴더 · k 월별 칸(여럿이면 더함) · nm 화면 이름 */
  const KINDS = {
    house: { f: 'house', k: ['t'], fk: ['t', 'n'], nm: '단독·다가구 매매' },
    house_rent: { f: 'house', k: ['r'], fk: ['r', 'n'], nm: '단독·다가구 전월세' },
    presale: { f: 'presale', k: ['b', 'i'], fk: ['s', 'b', 'i'], nm: '분양권·입주권' },
    bunyang: { f: 'presale', k: ['b'], fk: ['s', 'b'], nm: '분양권' },
    ipju: { f: 'presale', k: ['i'], fk: ['s', 'i'], nm: '입주권' },
    /* 토지(대표 12/14 09:57 실기기 '세종시 토지거래는 요즘 많이 거래되?' → 단독·다가구로 답한 오답): data/land/{시군구}.json s.n(월별 토지 매매 건수 — 엔진 scripts/land_feed.py).
       시·도는 그 안 시군구 파일을 더함. 전국 합계 파일은 없어 지역을 되물음 */
    land: { f: 'land', k: ['n'], fk: ['s', 'n'], nm: '토지 매매' },
    /* 아파트·빌라·오피스텔·상가·건물·공장(대표 12/14 — '세종시 아파트 거래량' 등 종류가 없어 답을 못 하던 것): 시군구 파일에서 월별 매매 계약 건수를 세는 종류 — queryX.
       x = 종류 이름 · f 'x' 는 위 load 가 받지 않는 칸(동 찾기용 파일 없음) · short 되묻는 말에 쓰는 이름 */
    apt: { f: 'x', k: [], fk: [], x: 'apt', short: '아파트', nm: '아파트 매매' },   // 직거래 포함(대표 12/21 21:30) — 자료가 직거래를 못 나누는 넓은 지역만 이름 뒤에 '(직거래 제외)'
    villa: { f: 'x', k: [], fk: [], x: 'villa', short: '빌라', nm: '빌라(연립·다세대) 매매' },
    off: { f: 'x', k: [], fk: [], x: 'off', short: '오피스텔', nm: '오피스텔 매매' },
    shop: { f: 'x', k: [], fk: [], x: 'shop', short: '상가·사무실', nm: '구분상가·사무실 매매(직거래·지분 제외)' },
    building: { f: 'x', k: [], fk: [], x: 'building', short: '건물', nm: '일반건축물 매매 신고(직거래·지분 표시 제외)' },
    factory: { f: 'x', k: [], fk: [], x: 'factory', short: '공장·창고', nm: '공장·창고 매매' }
  };
  const SRC = { t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' };
  /* 시·도 id(sNN) — 엔진 common.SIDO 순서(공개 index.json sid 와 같음) */
  /** 시군구들이 모두 한 시·도면 그 이름 — '중구'·'북구'처럼 같은 이름의 구를 그래프에서 구별(12/29) */
  const sdOf = (codes, I) => { const h = {}; ((I && I.sido) || []).forEach(sd => (sd.g || []).forEach(g => { if ((codes || []).indexOf(g.c) >= 0) h[sd.n] = 1; })); const k = Object.keys(h); return k.length === 1 ? k[0] : ''; };
  const SIDO = ['서울특별시', '부산광역시', '대구광역시', '인천광역시', '전남광주통합특별시', '대전광역시', '울산광역시', '세종특별자치시', '경기도', '강원특별자치도', '충청북도', '충청남도', '전북특별자치도', '경상북도', '경상남도', '제주특별자치도'];
  const SIDO_SHORT = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '경북', '경남', '제주'];
  /** 시·도 이름(긴·짧은) → 'sNN' | '' */
  function sidOf(name) { const f = String(name || '').replace(/\s/g, ''); let i = SIDO.findIndex(x => f.indexOf(x) >= 0); if (i < 0) i = SIDO_SHORT.findIndex(x => f.indexOf(x) >= 0); if (i < 0 && /전남|전라남도/.test(f)) i = 4; return i >= 0 ? `s${String(i).padStart(2, '0')}` : ''; }
  let fetchJ = (u) => (typeof fetch === 'function' ? fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null) : Promise.resolve(null));
  const C = {};
  /** 파일 받기(한 번만): f 'house'|'presale', name 'index'|시군구 코드 */
  function load(f, name) {
    if (!/^(house|presale|land)$/.test(f) || !/^(index|\d{5})$/.test(String(name))) return Promise.resolve(null);
    const u = DATA + f + '/' + name + '.json';
    return C[u] || (C[u] = fetchJ(u).then(j => { if (!j) delete C[u]; return j; }));
  }
  /** 시험·서버용: 받는 함수 바꾸기(node) */
  function setFetch(fn) { fetchJ = fn; Object.keys(C).forEach(k => delete C[k]); }

  const ymAdd = (ym, n) => { let y = +String(ym).slice(0, 4), m = +String(ym).slice(4, 6) + n; while (m > 12) { y++; m -= 12; } while (m < 1) { y--; m += 12; } return `${y}${String(m).padStart(2, '0')}`; };
  const ymKo = ym => ym ? `${String(ym).slice(0, 4)}년 ${+String(ym).slice(4, 6)}월` : '';
  /** '2026년 8~10월' / '2025년 12월~2026년 2월' */
  function span(a, b) {
    if (!a || !b) return ymKo(a || b);
    return a === b ? ymKo(a) : String(a).slice(0, 4) === String(b).slice(0, 4) ? `${String(a).slice(0, 4)}년 ${+String(a).slice(4)}~${+String(b).slice(4)}월` : `${ymKo(a)}~${ymKo(b)}`;
  }
  const n0 = v => Math.round(+v || 0).toLocaleString('ko-KR');
  const won = m => { m = Math.round(+m || 0); const e = Math.floor(m / 10000), r = m % 10000; return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`; };

  /** 월별 배열 합(같은 길이, 칸 이름 여럿). null(모름 — 엔진 #74: 못 읽은 달·일부 시군구만 받은 달)은 0으로 바꾸지 않고 그 칸을 null 로 */
  function addArr(o, ks) {
    const a = ks.map(k => o && o[k]).filter(Array.isArray); if (!a.length) return null;
    const L = Math.max(...a.map(x => x.length)), out = new Array(L).fill(0);
    a.forEach(x => { const off = L - x.length; x.forEach((v, i) => { out[off + i] = out[off + i] == null || v == null ? null : out[off + i] + (+v || 0); }); });
    return out;
  }
  /** index.json 안의 지역 칸: 'kr' · 'sNN' · 시군구 5자리 */
  function node(I, code) {
    if (!I) return null;
    if (!code || code === 'kr' || code === '00') return I.kr || null;
    if (/^s\d\d$/.test(code)) return (I.sid || {})[code] || null;
    return (I.g || {})[code] || null;
  }
  /** 월별 배열(마지막 칸 = to) 에서 ok 달까지 최근 n개월 vs 1년 전 같은 n개월 vs 바로 앞 n개월
      → {now, yago, prev, pct(1년 전 대비 %, 1년 전이 0이면 null), from, to(=ok), yfrom, yto, few} */
  function cmp(arr, to, ok, n) {
    n = Math.max(1, Math.min(12, n || 3));
    if (!Array.isArray(arr) || !arr.length || !to) return null;
    const back = Math.max(0, (+String(to).slice(0, 4) * 12 + +String(to).slice(4)) - (+String(ok || to).slice(0, 4) * 12 + +String(ok || to).slice(4)));
    const j = arr.length - 1 - back, i = j - n + 1;
    if (i < 0) return null;
    const sum = (a, b) => { if (a < 0) return null; const w = arr.slice(a, b + 1); return w.some(v => v == null) ? null : w.reduce((s, v) => s + (+v || 0), 0); };
    const now = sum(i, j), yago = sum(i - 12, j - 12), prev = sum(i - n, j - n);
    if (now == null || yago == null) return null;   // 비교 기간에 모르는 달(null)이 있으면 비교하지 않음 — 부분합·0건으로 보여 주지 않기(엔진 #74)
    const pct = yago ? Math.round((now - yago) / yago * 100) : null;
    const okm = ymAdd(to, -back);
    return { now, yago, prev, pct, n, from: ymAdd(okm, -(n - 1)), to: okm, yfrom: ymAdd(okm, -(n - 1) - 12), yto: ymAdd(okm, -12), few: (now || 0) + (yago || 0) < 10 };
  }
  /** 달력 기간(작년·올해·작년 상반기 — 오늘 기준으로 정해진 from·to 'YYYYMM')의 건수 → { from, to, n(모두 아는 때만), yago(1년 앞 같은 달들), upto, say }.
      못 받은 달·자료 시작 전 달이 섞이면 합계를 내지 않고 그 달을 밝힘. 아직 신고 전인 달은 빼고 어디까지 센 것인지 밝힘 — 0건이라고 하지 않음 */
  function calCount(arr, to, ok, from, till) {
    if (!Array.isArray(arr) || !arr.length || !/^\d{6}$/.test(String(to)) || !/^\d{6}$/.test(String(from)) || !/^\d{6}$/.test(String(till)) || from > till) return null;
    const ix = m => +String(m).slice(0, 4) * 12 + +String(m).slice(4, 6), at = m => { const k = arr.length - 1 - (ix(to) - ix(m)); return k < 0 || k >= arr.length ? undefined : arr[k]; };
    const ms = (a, b) => { const r = []; for (let m = a; m <= b && r.length < 240; m = ymAdd(m, 1)) r.push(m); return r; }, sum = L => (L.length && L.every(m => at(m) != null) ? L.reduce((s, m) => s + (+at(m) || 0), 0) : null);
    const lab = span(from, till), out = { from, to: till, n: null, yago: null, upto: '' };
    if (from > to) { out.say = `${lab} 거래는 아직 셀 수 없어요 — 신고 자료가 ${ymKo(to)} 계약까지 들어와 있어요(0건이라는 뜻이 아니에요)`; return out; }
    const end = till > to ? to : till, L = ms(from, end), bad = L.filter(m => at(m) == null), runs = []; bad.forEach(m => { const r = runs[runs.length - 1]; if (r && ymAdd(r[1], 1) === m) r[1] = m; else runs.push([m, m]); });
    if (bad.length) { out.miss = bad; out.say = `${lab} 건수는 낼 수 없어요 — ${runs.map(r => span(r[0], r[1])).join('·')} 자료가 없어요(${ymAdd(to, 1 - arr.length) > bad[bad.length - 1] ? `달별 건수는 ${ymKo(ymAdd(to, 1 - arr.length))}부터 있어요 · ` : ''}0건이라는 뜻이 아니에요)`; return out; }
    out.n = sum(L); out.upto = end; const C = ok ? L.filter(m => m <= ok) : L, cn = sum(C), cy = sum(C.map(m => ymAdd(m, -12)));   // 신고가 덜 들어온 달은 1년 앞과 견주지 않음(12월 일부 ↔ 지난해 12월 전체)
    if (C.length === L.length) out.yago = cy; else if (cn != null && cy != null) out.closed = { from: C[0], to: C[C.length - 1], n: cn, yago: cy };
    const open = ok && end > ok ? `${span(from > ok ? from : ymAdd(ok, 1), end)}은 신고(계약 뒤 30일 안)가 아직 들어오는 중이라 늘 수 있어요` : '';
    out.say = `${lab} 계약 ${n0(out.n)}건` + (end < till ? `(신고 자료가 ${ymKo(end)} 계약까지라 ${span(from, end)}만 센 값)` : '') + (out.yago != null ? ` — 1년 앞 같은 달들(${span(ymAdd(from, -12), ymAdd(end, -12))}) ${n0(out.yago)}건` : '') + (open ? ` · ${open}` : '') + (out.closed ? ` · 신고가 끝난 달끼리 견주면 ${span(out.closed.from, out.closed.to)} ${n0(out.closed.n)}건, 1년 앞 ${n0(out.closed.yago)}건` : '');
    return out;
  }
  /** 결과에 말한 기간 건수를 붙임 — o.from·o.to 'YYYY-MM'·'YYYYMM'·'YYYY'(끝은 그 해 12월) */
  function withPeriod(r, arr, to, ok, o, subj) {
    const d = (v, end) => { const x = String(v || '').replace(/\D/g, ''); return x.length >= 6 ? x.slice(0, 6) : x.length === 4 ? x + (end ? '12' : '01') : ''; }, f = d(o.from), t = d(o.to, 1) || todayYm();
    const p = f ? calCount(arr, to, ok, f, t) : null; if (!p) return r;
    if (o.dong) p.say += ` · ${r.value.area} 전체 값이에요(${o.dong}만 따로 나눈 달별 자료는 없어요)`;
    p.use = '물어본 기간의 답은 이 줄이에요(n 이 null 이면 건수를 말하지 말고 이유를 그대로 — 더 앞 기간은 area_trades from·to 로 다시 확인). now·yago 는 신고가 끝난 최근 달 비교라 따로 이름을 붙여 쓰세요';
    r.value.period = p; r.basis.unshift(`${subj} ${p.say}`); return r;
  }
  /** 늘었어요/줄었어요/비슷해요(±10% 안) — 1년 전이 0이면 null */
  function dirKo(c) {
    if (!c || c.yago == null) return '';
    if (!c.yago) return c.now ? '1년 전 같은 때는 거래가 없었어요' : '1년 전과 같이 거래가 없어요';
    if (c.pct >= 10) return `1년 전 같은 때보다 ${c.pct}% 많아요`;
    if (c.pct <= -10) return `1년 전 같은 때보다 ${-c.pct}% 적어요`;
    return '1년 전 같은 때와 비슷해요';
  }
  const pctTxt = c => c && c.pct != null ? `${c.pct > 0 ? '+' : c.pct < 0 ? '−' : ''}${Math.abs(c.pct)}%` : '-';

  /** 지역 요약 한 줄(시장 온도 mini·지역 분석) — IH/IP = house·presale index.json. 자료가 없으면 '' */
  function line(IH, IP, code, n) {
    n = n || 3;
    const parts = [];
    const h = node(IH, code), p = node(IP, code);
    const ch = h && cmp(h.t, IH.to, IH.ok, n), cp = p && cmp(addArr(p, ['b', 'i']), IP.to, IP.ok, n);
    if (ch) parts.push(`단독·다가구 매매 ${n0(ch.now)}건(1년 전 ${n0(ch.yago)}건)`);
    if (cp && (cp.now || cp.yago)) parts.push(`분양권·입주권 ${n0(cp.now)}건(1년 전 ${n0(cp.yago)}건)`);
    if (!parts.length) return '';
    return `최근 ${n}개월(${span((ch || cp).from, (ch || cp).to)}) ${parts.join(' · ')}`;
  }
  /** 지역 상세 줄(시장 온도 전체 칸) → [{t, v, s}] */
  function rows(IH, IP, code, n) {
    n = n || 3;
    const out = [];
    const h = node(IH, code), p = node(IP, code);
    const put = (I, arr, nm) => { const c = arr && cmp(arr, I.to, I.ok, n); if (c && (c.now || c.yago)) out.push({ t: nm, v: `${n0(c.now)}건`, s: `${span(c.from, c.to)} 계약 · ${dirKo(c)}(1년 전 ${n0(c.yago)}건)${c.few ? ' · 거래가 적어 한두 건으로도 비율이 크게 바뀌어요' : ''}` }); };
    if (h) { put(IH, h.t, '단독·다가구 매매'); put(IH, h.r, '단독·다가구 전월세'); }
    if (p) { put(IP, p.b, '아파트 분양권 전매'); put(IP, p.i, '아파트 입주권 전매'); }
    return out;
  }

  /* ---------- 내 비서 거래량 조회(assistant-tools trade_volume) ---------- */
  /** 문장 속 동 이름 → 파일 e 의 열쇠(가장 긴 것) */
  function dongIn(text, file) {
    const f = String(text || '').replace(/\s/g, ''); let best = '';
    Object.keys((file && file.e) || {}).forEach(d => {
      const bare = d.replace(/(동|가|리|읍|면)$/, '').replace(/\d+$/, '');
      if ((f.indexOf(d) >= 0 || (bare.length >= 2 && f.indexOf(bare + '동') >= 0)) && d.length > best.length) best = d;
    });
    return best;
  }
  /** 문장 → 종류(house·house_rent·presale·bunyang·ipju·land·apt·villa·off·shop·building·factory) 또는 '' */
  /* 명시적으로 제외·정정한 종류는 종류 판별에 쓰지 않는다.
     '공장 건물'은 공장, '아파트 단지 내 구분상가'는 호실, 대지면적은 토지라는 별도 거래 유형이 아니다. */
  function kindText(text) {
    return String(text || '').replace(/\s/g, '')
      .replace(/(?:구분상가|집합상가|상가|사무실|점포|통건물|일반건물|꼬마빌딩|빌딩|건물|오피스텔|빌라|연립|다세대|단독주택|단독|다가구|공장|창고|토지|땅|아파트|분양권|입주권)(?:은|는|이|가|을|를)?(?:말고|말구|아니고|아니라|빼고|제외하고)/g, '')
      .replace(/(?:아파트)?단지(?:내)?(?=(?:구분|집합)?상가)/g, '')
      .replace(/(오피스텔|공장|창고|물류센터)(?:건물|빌딩)/g, '$1')
      .replace(/대지면적/g, '');
  }
  function kindOf(text) {
    const f = kindText(text);
    const b = /분양권/.test(f), i = /입주권/.test(f);
    if (b && !i) return 'bunyang';
    if (i && !b) return 'ipju';
    if (b || i || /전매/.test(f)) return 'presale';
    if (/(단독|다가구|단독주택|주택매매)/.test(f)) return /(전세|월세|전월세|임대|세입자)/.test(f) ? 'house_rent' : 'house';
    if (LANDW.test(f)) return 'land';
    return newKindOf(text, f);
  }
  /* 아파트·빌라·오피스텔·상가·건물·공장 말(위 분양권·입주권·단독·다가구·토지가 아닐 때만). 구체적인 종류를 먼저 보고 '아파트'는 맨 뒤('아파트형 공장'은 공장).
     전월세 질문·순위/단지 질문은 이 거래량 종류가 아님('' → 다른 도구가 답함) */
  const NEWW = [['off', /오피스텔/], ['villa', /(빌라|연립|다세대)/], ['shop', /(상가|사무실|점포|근린|근생)/], ['building', /(통건물|꼬마빌딩|빌딩|건물)/], ['factory', /(공장|창고|물류센터|지식산업센터)/], ['apt', /아파트/]];
  const NEW_RENT = /(전세|월세|전월세|임대|세입자|보증금)/, NEW_NOT = /(순위|랭킹|top|가장|제일|1위|몇위|단지|어느아파트|어떤아파트|(?:이|우리|내|저|그)아파트)/i;
  function newKindOf(text, f) {
    f = kindText(f || text);
    if (NEW_RENT.test(f) || NEW_NOT.test(f)) return '';
    const hit = NEWW.find(x => x[1].test(f));
    return hit ? hit[0] : '';
  }
  /* 토지 말(띄어쓰기 없앤 문장 기준): 토지·땅·임야·농지·논밭·전답·나대지·잡종지·맹지·필지·산(임야) 땅. '대지지분'(아파트 땅 몫)·'논현동'은 토지 질문이 아님 */
  const LANDW = /(토지|땅|임야|농지|논밭|전답|밭|나대지|잡종지|맹지|필지|과수원|목장용지|공장용지|창고용지|(?<![가-힣])논(?![가-힣])|논(?:을|이|은|거래|매매|값)|대지(?!지분))/;
  /** 문장 속 지목(땅 종류) → 'farm'(농지 = 전·답·과수원) | 지목 이름 | '' */
  function jimokOf(text) {
    const f = String(text || '').replace(/\s/g, '');
    if (/(농지|논밭|전답)/.test(f)) return 'farm';
    if (/(임야|산땅|산지|야산)/.test(f)) return '임야';
    if (/밭/.test(f)) return '전';
    if (/(?<![가-힣])논(?![가-힣])|논(?:을|이|은|거래|매매|값)/.test(String(text || '')) || /논(?:을|이|은|거래|매매|값)/.test(f)) return '답';
    if (/과수원/.test(f)) return '과수원';
    if (/잡종지/.test(f)) return '잡종지';
    if (/공장용지/.test(f)) return '공장용지';
    if (/창고용지/.test(f)) return '창고용지';
    if (/(나대지|집터|대지(?!지분))/.test(f)) return '대';
    return '';
  }
  const JIMOK_KO = { farm: '농지(밭·논·과수원)', 대: '대지(집·건물 지을 땅)', 전: '밭', 답: '논', 임야: '임야(산)', 과수원: '과수원', 잡종지: '잡종지', 공장용지: '공장용지', 창고용지: '창고용지' };
  const RURAL = ['임야', '전', '답', '과수원', '목장용지', '잡종지'];
  /** 월별 배열 여럿을 끝(가장 최근 달)에 맞춰 더함 */
  function addTail(list) {
    const a = list.filter(Array.isArray); if (!a.length || a.length < list.length) return null;   // 한 곳이라도 칸이 없으면 합계가 아님
    const L = Math.max(...a.map(x => x.length)), out = new Array(L).fill(0);
    a.forEach(x => { const off = L - x.length; for (let i = 0; i < off; i++) out[i] = null;   /* 그 지역 자료가 시작되기 전 달은 0건이 아니라 모름 */ x.forEach((v, i) => { out[off + i] = out[off + i] == null || v == null ? null : out[off + i] + (+v || 0); }); });
    return out;
  }
  /** 토지 거래량 — o {code(시군구 5자리 | 'sNN' | 'kr'), dong, months, jimok} · 다른 종류와 같은 결과 모양 + share(지분 거래)·rural(임야·논밭 등)·years(지목별 연도 건수)·prices(지목별 ㎡당 가운데값) */
  /** 여러 시·군·구 가운데 못 받은 곳이 있을 때 할 말(합계를 0건·일부 건수로 말하지 않음) */
  const partSay = (area, need, names) => { const L = (names || []).filter(Boolean); return `${area} 시·군·구 ${need}곳 가운데 ${L.length ? `${L.slice(0, 3).join('·')}${L.length > 3 ? ` 외 ${L.length - 3}곳` : ''} ` : '일부 '}자료를 지금 받지 못했거나 자료 끝 달이 달라 합계를 내지 않았어요(0건이 아니에요). 잠시 뒤 다시 물어봐 주세요`; };
  async function queryLand(o) {
    let code = o.code || 'kr'; const n = Math.max(1, Math.min(12, o.months || 3));
    const I = await load('land', 'index');
    if (!I || !Array.isArray(I.sido)) return { ok: false, why: 'nodata' };
    const all = []; I.sido.forEach(sd => (sd.g || []).forEach(g => all.push({ c: g.c, n: g.n, sd: sd.n })));
    let code0 = code;
    /* 지역 이름만 온 경우(구가 있는 시 '수원시'·'성남' 처럼 시군구 목록에서 못 찾은 이름): 토지 목록 이름으로 찾음 — 다른 시·도에 같은 이름이 여럿이면 되물음 */
    if ((!code0 || code0 === 'kr') && o.region) {
      const f = String(o.region).replace(/\s/g, '').replace(/(특별자치시|특별자치도|특별시|광역시)$/, '');
      const hit = f.length >= 2 ? all.filter(x => { const n = x.n.replace(/\s/g, ''); return n === f || n.indexOf(f) === 0 || n.indexOf(f.replace(/[시군구]$/, '')) === 0 && f.replace(/[시군구]$/, '').length >= 2; }) : [];
      const cities = new Set(hit.map(x => x.sd + ' ' + x.n.split(' ')[0]));
      if (hit.length && cities.size === 1) { code0 = hit.length === 1 ? hit[0].c : 'L:' + hit.map(x => x.c).join(','); }
    }
    code = code0;
    if (!code || code === 'kr' || code === '00') return { ok: false, why: 'need', need: ['region'], ask: { t: '토지 거래량은 시·도나 시·군·구별로 보여 드려요. 어느 지역이 궁금하세요?', why: '이걸 여쭤보는 이유: 토지 거래는 지역마다 숫자가 크게 달라서, 지역을 알아야 정확한 건수를 보여 드려요' } };
    let codes = [], area = '';
    if (/^L:/.test(code)) { codes = code.slice(2).split(','); area = (all.find(x => x.c === codes[0]) || { n: '' }).n.split(' ')[0]; }
    else if (/^s\d\d$/.test(code)) {
      const nm = SIDO[+code.slice(1)], sd = I.sido.find(x => x.n === nm);
      if (!sd) return { ok: false, why: 'noregion', value: { code } };
      codes = (sd.g || []).map(g => g.c); area = nm;
    } else if (/^\d{5}$/.test(code)) {
      const g = all.find(x => x.c === code);
      if (g) { codes = [code]; area = g.n; }
      else { const kids = all.filter(x => x.c.slice(0, 4) === code.slice(0, 4) && code[4] === '0'); codes = kids.map(x => x.c); area = kids.length ? kids[0].n.split(' ')[0] : ''; }   // 구가 있는 시(수원시 41110 → 장안구·권선구…)
    }
    if (!codes.length) return { ok: false, why: 'noregion', value: { code } };
    const got = await Promise.all(codes.map(c => load('land', c))), Fs = got.filter(Boolean);
    if (!Fs.length) return { ok: false, why: 'nodata' };
    const to = I.to || Fs[0].to, ok = closedOf(to);
    /* 여러 시군구를 더할 때 한 곳이라도 못 받았거나 자료 끝 달이 다르면 합계·증감률을 내지 않음
       (engine #239 ChatGPT 재현: 서울 25곳 중 2곳만 받아도 '서울특별시 497건'으로 답하던 것) */
    const miss = codes.filter((c, i) => !got[i] || String(got[i].to || to) !== String(to));
    if (miss.length) return { ok: false, why: 'partial', value: { area, need: codes.length, got: codes.length - miss.length, miss: miss.slice(0, 5), say: partSay(area, codes.length, miss.map(c => (all.find(x => x.c === c) || {}).n)) } };
    const F1 = Fs.length === 1 ? Fs[0] : null;
    if (F1 && F1.n) area = F1.n;   // 가장 최근 달은 신고(계약 뒤 30일 안)가 아직 들어오는 중 — 다른 종류와 같은 기준
    const arr = addTail(Fs.map(F => F.s && F.s.n)), c = cmp(arr, to, ok, n);
    if (!c) return { ok: false, why: 'nodata' };
    const hs = cmp(addTail(Fs.map(F => F.s && F.s.h)), to, ok, n);
    const ru = cmp(addTail(Fs.map(F => F.s && F.s.a && F.s.a.n)), to, ok, n);
    /* 읍·면·동: 같은 n개월 비교(시군구 파일 하나일 때만) */
    let dsum = null, dong = '';
    if (F1 && o.dong) {
      dong = F1.e && F1.e[o.dong] ? o.dong : dongIn(o.dong, F1);
      const e = dong && F1.e[dong], dc = e && cmp(e.n, to, ok, n);
      if (dc) dsum = { dong, now: dc.now, yago: dc.yago, pct: dc.pct, from: dc.from, to: dc.to, months: n };
    }
    /* 말한 읍·면·동을 자료에서 못 찾으면 시군구 전체 숫자라는 걸 밝힘(조용히 바꿔 답하지 않음 — engine #239) */
    const dongMiss = o.dong && !dsum ? String(o.dong) : '';
    /* 지목(땅 종류)별 연도 건수 — 월별은 없어 연도 합계만(올해는 자료 마지막 달까지) */
    const jm = o.jimok || '', jks = jm === 'farm' ? ['전', '답', '과수원'] : jm ? [jm] : [];
    let years = null;
    if (jks.length) {
      const by = {}; Fs.forEach(F => jks.forEach(k => ((F.y || {})[k] || []).forEach(r => { by[r[0]] = (by[r[0]] || 0) + (+r[1] || 0); })));
      const ys = Object.keys(by).map(Number).sort((a, b) => a - b).slice(-3);
      if (ys.length) years = ys.map(y => ({ y, n: by[y], part: String(y) === String(to).slice(0, 4) ? +String(to).slice(4) : 0 }));
    }
    /* 읍·면·동 지목별 연도 건수(시군구 파일 하나·읍면동 자료가 있을 때만) — 엔진 land_feed.py years(emd) 그대로.
       12/15 시험(S13881): '옥천면 논밭 몇 건' 에 자료가 있는데도 '확인 안 됨'으로 끝내던 것 */
    let dongYears = null;
    if (jks.length && F1 && dsum && F1.e[dsum.dong] && F1.e[dsum.dong].y) {
      const ey = F1.e[dsum.dong].y, by = {};
      jks.forEach(k => (ey[k] || []).forEach(r => { by[r[0]] = (by[r[0]] || 0) + (+r[1] || 0); }));
      const ys = Object.keys(by).map(Number).sort((a, b) => a - b).slice(-3);
      if (ys.length) dongYears = ys.map(y => ({ y, n: by[y], part: String(y) === String(to).slice(0, 4) ? +String(to).slice(4) : 0 }));
    }
    /* 연도 건수 글 — 올해는 '1~N월 잠정 누계'(N월 = 자료 끝 달, 신고 중). 지분 거래·면적·금액 없는 거래는 엔진이 세지 않음(값 계산용 일반 거래만) */
    const fy = String((F1 || Fs[0]).from || ''), fyY = +fy.slice(0, 4), fyM = +fy.slice(4, 6);
    [years, dongYears].forEach(a => a && a.forEach(x => { if (x.y === fyY && fyM > 1) x.head = fyM; }));
    const yTxt = ys => ys.map(x => `${x.y}년${x.head ? ` ${x.head}~${x.part || 12}월(자료 시작 달부터)` : x.part ? ` 1~${x.part}월(${x.part}월은 신고 중 잠정)` : ''} ${n0(x.n)}건`).join(' · ');
    const YNOTE = '지목별 건수는 지분 거래를 뺀 일반 거래만 센 연도 합계예요. 월별이 없어 전년 같은 기간(1~N월) 비교는 할 수 없고, 위의 전체 토지 월별 건수(지분 거래 포함)와 더하거나 빼서 비교하면 안 돼요';
    /* 지목별 ㎡당 가운데 거래가(최근 36개월 일반 거래 — 시군구 하나일 때만, 자료 값 그대로) */
    let prices = [];
    if (F1 && F1.pj) {
      const ks = jks.length ? jks : Object.keys(F1.pj).sort((a, b) => ((F1.pj[b] || [])[0] || 0) - ((F1.pj[a] || [])[0] || 0)).slice(0, 3);
      prices = ks.map(k => { const p = F1.pj[k]; return p && p[2] ? { jimok: k, n: p[0], med: p[2] } : null; }).filter(Boolean);
    }
    const monthly = [];
    for (let k = Math.min(12, arr.length) - 1; k >= 0; k--) monthly.push([ymAdd(to, -k), arr[arr.length - 1 - k]]);
    const KO = KINDS.land.nm;
    const value = { kind: 'land', kindKo: KO, area, sd: sdOf(codes, I), code: /^L:/.test(code) ? '' : code, dong: dsum ? dong : '', months: n, now: c.now, yago: c.yago, prev: c.prev, pct: c.pct, from: c.from, to: c.to, few: c.few,
      say: dirKo(c), monthly, med: null, recent: [], top: [], dongSum: dsum,
      share: hs ? { now: hs.now, yago: hs.yago } : null, rural: ru ? { now: ru.now, yago: ru.yago, pct: ru.pct, say: dirKo(ru) } : null,
      jimok: jm, jimokKo: JIMOK_KO[jm] || jm, years, dongYears, prices, nFiles: Fs.length, sgg: F1 ? String(F1.c || codes[0]) : '', dongMiss };
    const basis = [`${area} ${KO} ${span(c.from, c.to)} 계약 ${n0(c.now)}건 — 1년 전 같은 때(${span(c.yfrom, c.yto)}) ${n0(c.yago)}건`];
    if (hs) basis.push(`그중 지분 거래(땅 일부만 사고판 것) ${n0(hs.now)}건(1년 전 ${n0(hs.yago)}건)`);
    if (ru && jm && jm !== '대') basis.push(`임야·논밭 등(임야·밭·논·과수원·목장용지·잡종지를 모두 합친 것${jm === 'farm' ? ' — 농지(밭·논·과수원)만 센 숫자가 아님' : ''}) ${span(ru.from, ru.to)} ${n0(ru.now)}건 — 1년 전 ${n0(ru.yago)}건`);
    if (dsum) basis.push(`${dong} ${span(dsum.from, dsum.to)} ${n0(dsum.now)}건 — 1년 전 같은 때 ${n0(dsum.yago)}건`);
    if (years) basis.push(`${area} ${JIMOK_KO[jm] || jm} 연도별 일반 거래(지분 거래 뺌): ${yTxt(years)}`);
    if (dongYears) basis.push(`${dsum.dong} ${JIMOK_KO[jm] || jm} 연도별 일반 거래(지분 거래 뺌): ${yTxt(dongYears)}`);
    if (years || dongYears) basis.push(YNOTE);
    prices.forEach(p => basis.push(`${p.jimok} ㎡당 가운데 거래가 ${n0(p.med)}원(3.3㎡당 약 ${won(Math.round(p.med * 400 / 121 / 10000))}, 최근 3년 일반 거래 ${n0(p.n)}건)`));
    return withPeriod({ ok: true, value, basis, asOf: `${ymKo(c.to)} 계약까지(자료 ${String(I.v || Fs[0].v || '').replace(/-/g, '.')})`,
      assume: [dongMiss ? `'${dongMiss}'은(는) 토지 자료에서 찾지 못해 ${area} 전체 숫자예요` : '', `가장 최근 달(${ymKo(to)})은 신고(계약 뒤 30일 안)가 아직 들어오는 중이라 비교에서 뺐어요`, '계약 해제된 거래는 뺐어요', c.few ? '거래가 적어 한두 건으로도 비율이 크게 바뀌어요' : '', '거래 건수는 값이 오르거나 내린다는 뜻이 아니에요'].filter(Boolean),
      src: [{ t: '국토교통부 토지 매매 실거래가(공공데이터포털)', url: 'https://rt.molit.go.kr/' }] }, arr, to, ok, o, `${area} ${KO}`);
  }
  /* ---------- 아파트·빌라·오피스텔·상가·건물·공장 거래량(queryX) ----------
     전부 '월별 매매 계약 건수'를 공개 파일에서 그대로 읽어 더함(새로 모으거나 추정하지 않음). 종류별 자료(엔진 scripts/ 의 만드는 쪽 설명 그대로):
       apt      data/index.json sgg[시군구].ca(직거래 포함, 엔진 화면용 칸 — 있을 때) · 없으면 price/{시군구}.json 개별 거래를 셈(8곳 이하) · 넓은 지역은 c(해제·직거래 뺀 시세용 건수)로 하고 밝힘
       off      data/offi/{시군구}.json units[].tc = 건물별 월별 매매 건수 [시작 칸(hm 기준), 값…](offi.month_counts — 해제만 뺌, 직거래 포함). 최근 36달 안 거래가 있는 건물만 실려 있어 최근 36달은 빠짐없음
       shop     data/comm/{시군구}.json n.c = 구분상가·사무실 월별 건수 [시작 칸(hm 기준), 값…] — 해제·직거래·지분 거래 뺀 건수(commercial.series 가 시세 못 쓰는 거래를 뺌)
       building data/comm/{시군구}.json n.g = 통건물 월별 건수 — 위와 같고 대지면적 없는 거래도 뺌
       villa    data/villa/h/{시군구}.json ta = 건물별 모든 매매(해제 제외, 직거래 포함) 최신순 — 건물마다 상한이 있어 잘린 건물의 가장 오래된 달 이전은 모름(null)
       factory  data/comm/{시군구}.json ind.tr.c·g = 공장·창고 최근 거래 줄(해제 제외, 직거래·지분 포함) — 구·종류마다 줄 수 상한. 36달 건수(ind.n[k][1])보다 줄이 적으면 잘린 것 → 줄 가장 오래된 달 이전은 모름
     모르는 달(null)이 비교 기간에 있으면: 1년 전만 모르면 now 만 주고 yago null(지어내지 않음) · 지금 기간이 모르면 자료 없음.
     시·도·구 있는 시는 시군구 파일을 모두 받아 더하고, 하나라도 못 받았거나 끝 달이 다르면 partial(일부만 더한 숫자를 보여 주지 않음). 지역→시군구 목록은 data/land/index.json(256곳, 이름 포함) */
  const XPATH = /^(index|land\/index|offi\/(index|\d{5})|comm\/(index|\d{5})|villa\/index|villa\/h\/\d{5}|price\/\d{5})$/;
  /** x 종류용 파일 받기(한 번만) — name 'index'(= data/index.json) · 'land/index' · 'offi/11680' · 'comm/index' · 'villa/h/11680' */
  function loadX(name) {
    if (!XPATH.test(String(name))) return Promise.resolve(null);
    const u = DATA + name + '.json';
    return C[u] || (C[u] = fetchJ(u).then(j => { if (!j) delete C[u]; return j; }));
  }
  /* 오늘(KST) 달 — 빌라 자료는 이번 달(신고 중) 파일까지 들어 있어 '지난달'로 끝 달을 맞추는 데만 씀. 시험에서 바꿀 수 있음 */
  let todayYm = () => { const d = new Date(Date.now() + 9 * 3600e3); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
  function setToday(v) { todayYm = typeof v === 'function' ? v : () => String(v); }
  const mIdx = ym => +String(ym).slice(0, 4) * 12 + +String(ym).slice(4, 6);
  /** [시작 칸, 값…] → 길이 L 월 칸(칸 0 = 자료 첫 달) 합 배열 */
  function unpackTo(a, p, L) { if (Array.isArray(p)) for (let i = 1; i < p.length; i++) { const k = (+p[0] || 0) + i - 1; if (k >= 0 && k < L) a[k] += +p[i] || 0; } return a; }
  /** 월 칸 배열(끝 칸 = to) 의 끝 36달(자료가 모자라면 앞은 null = 모름) */
  function tail36(a) { return a.length >= 36 ? a.slice(a.length - 36) : new Array(36 - a.length).fill(null).concat(a); }
  /** 거래 줄(첫 칸 = 계약일 YYYYMMDD) → 끝 달(to) 기준 36달 월별 건수. 모르는 달(floor 이하)은 null */
  function countRows(rows, to, floor) {
    const a = new Array(36).fill(0), base = mIdx(to) - 35;
    rows.forEach(d => { const k = mIdx(String(Math.floor(d / 100))) - base; if (k >= 0 && k < 36) a[k]++; });
    if (floor) for (let k = 0; k < 36; k++) if (mIdx(ymAdd(to, k - 35)) <= mIdx(floor)) a[k] = null;
    return a;
  }
  /** 파일 하나 → { to, arr(36달, 끝 칸 = to), v } 또는 null(모양이 안 맞음) */
  function serX(kd, F, I) {
    if (!F) return null;
    if (kd === 'villa') {
      if (!F.ta || !/^\d{6}$/.test(String(F.to))) return null;
      const now = todayYm(), to = mIdx(F.to) > mIdx(now) - 1 ? ymAdd(now, -1) : String(F.to);   // 끝 달 = 지난달(이번 달 파일은 신고가 막 시작이라 뺌)
      const lists = Object.keys(F.ta).map(k => F.ta[k]).filter(Array.isArray);
      /* 건물마다 줄 수 상한 — 이 파일에서 가장 긴 목록과 같은 길이면 잘렸을 수 있어, 그 건물 가장 오래된 달(그 달 포함) 이전은 모름 */
      const mx = Math.max(0, ...lists.map(x => x.length)); let floor = '';
      lists.forEach(x => { if (x.length && x.length === mx) { const o = String(Math.min(...x.map(r => +r[0]))).slice(0, 6); if (o > floor) floor = o; } });
      const rows = []; lists.forEach(x => x.forEach(r => rows.push(+r[0])));
      return { to, arr: countRows(rows, to, floor), v: I && I.updated };
    }
    if (!/^\d{6}$/.test(String(F.to))) return null;
    if (kd === 'factory') {
      const ind = F.ind; if (!ind) return { to: String(F.to), arr: new Array(36).fill(0), v: F.v };   // 공장·창고 거래가 36달 동안 없는 구는 칸이 없음(만드는 쪽: ind_doc 이 거래 없으면 None)
      let floor = ''; const rows = [];
      ['c', 'g'].forEach(k => {
        const tr = ((ind.tr || {})[k]) || [], n36 = (((ind.n || {})[k]) || [])[1];
        if (!tr.length) return;
        tr.forEach(r => rows.push(+r[0]));
        if (!(n36 >= 0) || tr.length < n36) { const o = String(Math.min(...tr.map(r => +r[0]))).slice(0, 6); if (o > floor) floor = o; }   // 줄이 36달 건수보다 적으면 잘린 것
      });
      return { to: String(F.to), arr: countRows(rows, String(F.to), floor), v: F.v };
    }
    if (!/^\d{6}$/.test(String(F.hm))) return null;
    const L = mIdx(F.to) - mIdx(F.hm) + 1; if (L < 1) return null;
    const a = new Array(L).fill(0);
    if (kd === 'off') { if (!Array.isArray(F.units)) return null; F.units.forEach(u => unpackTo(a, u && u.tc, L)); }
    else { if (!F.n || typeof F.n !== 'object') return null;   /* 월별 건수 칸이 없는 파일은 0건이 아니라 모름 */ unpackTo(a, F.n[kd === 'shop' ? 'c' : 'g'], L); }
    return { to: String(F.to), arr: tail36(a), v: F.v };
  }
  /** 비교 — 모든 칸이 있으면 cmp 와 같고, 1년 전 기간만 모르면 now 만(yago·pct null) */
  function cmpX(arr, to, ok, n) {
    const c = cmp(arr, to, ok, n); if (c) return c;
    n = Math.max(1, Math.min(12, n || 3));
    const back = Math.max(0, mIdx(to) - mIdx(ok || to)), j = arr.length - 1 - back, i = j - n + 1;
    if (i < 0) return null;
    const w = arr.slice(i, j + 1); if (w.some(v => v == null)) return null;
    const now = w.reduce((s, v) => s + (+v || 0), 0), okm = ymAdd(to, -back);
    const pv = i - n >= 0 ? arr.slice(i - n, j - n + 1) : null;
    return { now, yago: null, prev: pv && !pv.some(v => v == null) ? pv.reduce((s, v) => s + (+v || 0), 0) : null, pct: null, n, from: ymAdd(okm, -(n - 1)), to: okm, yfrom: ymAdd(okm, -(n - 1) - 12), yto: ymAdd(okm, -12), few: now < 10 };
  }
  /** 지역 → 시군구 코드 목록 { codes, area, code } | { err } — LI = land/index.json, all = [{c, n, sd}] */
  function regionX(o, kd, LI, all) {
    const K = KINDS[kd], need = { ok: false, why: 'need', need: ['region'], ask: { t: `${K.short} 거래량은 시·도나 시·군·구별로 보여 드려요. 어느 지역이 궁금하세요?`, why: '이걸 여쭤보는 이유: 지역마다 거래 숫자가 크게 달라서, 지역을 알아야 정확한 건수를 보여 드려요' } };
    let code = o.code || 'kr';
    if ((code === 'kr' || code === '00') && o.region) {   // 이름만 온 경우(구가 있는 시 '수원시' 등): 시군구 목록 이름으로 찾음 — 다른 시·도에 같은 이름이 여럿이면 되물음
      const f = String(o.region).replace(/\s/g, '').replace(/(특별자치시|특별자치도|특별시|광역시)$/, ''), f2 = f.replace(/[시군구]$/, '');
      const hit = f.length >= 2 ? all.filter(x => { const m = x.n.replace(/\s/g, ''); return m === f || m.indexOf(f) === 0 || (f2.length >= 2 && m.indexOf(f2) === 0); }) : [];
      const cities = new Set(hit.map(x => x.sd + ' ' + x.n.split(' ')[0]));
      if (hit.length && cities.size === 1) return { codes: hit.map(x => x.c), area: hit.length === 1 ? hit[0].n : hit[0].n.split(' ')[0], code: hit.length === 1 ? hit[0].c : '' };
      if (hit.length || !/(전국|우리나라|대한민국)/.test(f)) return { err: need };   // 여러 곳이거나 못 찾은 이름은 전국으로 바꿔 답하지 않고 되물음
    }
    if (code === 'kr' || code === '00') return kd === 'apt' ? { codes: all.map(x => x.c), area: '전국', code: 'kr' } : { err: need };   // 아파트만 전국 합계(파일 하나 — data/index.json), 나머지는 시군구 파일을 수백 개 받아야 해 지역을 되물음
    if (/^s\d\d$/.test(code)) {
      const nm = SIDO[+code.slice(1)], sd = LI.sido.find(x => x.n === nm);
      return sd && (sd.g || []).length ? { codes: sd.g.map(g => g.c), area: nm, code } : { err: { ok: false, why: 'noregion', value: { code } } };
    }
    if (/^\d{5}$/.test(code)) {
      const g = all.find(x => x.c === code);
      if (g) return { codes: [code], area: g.n, code };
      const kids = code[4] === '0' ? all.filter(x => x.c.slice(0, 4) === code.slice(0, 4)) : [];   // 구가 있는 시(화성시 41590 → 만세구·효행구·병점구·동탄구)
      if (kids.length) return { codes: kids.map(x => x.c), area: kids[0].n.split(' ')[0], code };
    }
    return { err: { ok: false, why: 'noregion', value: { code } } };
  }
  /** 이 종류 자료가 있는 시군구(파일을 받아야 하는 곳) → { 코드: true } */
  function haveX(kd, I) {
    const h = {};
    if (kd === 'apt') Object.keys(I.sgg || {}).forEach(c => { h[c] = true; });
    else if (kd === 'off') Object.keys(I.sgg || {}).forEach(c => { if (I.sgg[c] && I.sgg[c].n > 0) h[c] = true; });   // 칸에 n(건물 수)이 없는 구는 오피스텔 파일이 없음(36달 안 매매·전월세 거래 없음)
    else if (kd === 'villa') (I.sido || []).forEach(sd => (sd.g || []).forEach(g => { h[g.c] = true; }));
    else Object.keys(I.sgg || {}).forEach(c => { h[c] = true; });
    return h;
  }
  const XSRC = {
    apt: { t: '국토교통부 아파트 매매 실거래가(공공데이터포털)' }, villa: { t: '국토교통부 연립·다세대 매매 실거래가(공공데이터포털)' }, off: { t: '국토교통부 오피스텔 매매 실거래가(공공데이터포털)' },
    shop: { t: '국토교통부 상업업무용 부동산 매매 실거래가(공공데이터포털)' }, building: { t: '국토교통부 상업업무용 부동산 매매 실거래가(공공데이터포털)' }, factory: { t: '국토교통부 공장 및 창고 등 부동산 매매 실거래가(공공데이터포털)' }
  };
  const XNOTE = {
    apt: ['직거래는 세지 않았고(중개 거래만), 분양권·입주권 전매는 아파트 매매에 넣지 않았어요'],
    villa: ['연립·다세대(빌라) 매매이고 직거래도 포함한 신고 건수예요(단독·다가구는 따로 세요)'],
    off: ['직거래도 포함한 오피스텔 매매 신고 건수예요'],
    shop: ['구분 소유 상가·사무실(호실 단위) 매매이고, 직거래와 건물 일부 지분만 사고판 거래는 세지 않았어요'],
    building: ['일반건축물로 신고된 매매이고, 토지 포함 여부와 건물 전체 소유권 이전 여부는 이 자료만으로 확인할 수 없어요. 직거래·지분 표시 거래·대지면적이 없는 거래는 세지 않았어요'],
    factory: ['공장·창고 등 매매(구분 소유와 통건물 합산)이고 직거래·지분 거래도 포함한 신고 건수예요']
  };
  /** 아파트·빌라·오피스텔·상가·건물·공장 거래량 — o {kind, code(시군구 5자리 | 'sNN' | 'kr'), region(이름만 온 경우), months} · 다른 종류와 같은 결과 모양 */
  async function queryX(o) {
    const kd = o.kind, K = KINDS[kd], n = Math.max(1, Math.min(12, o.months || 3));
    const LI = await loadX('land/index');
    if (!LI || !Array.isArray(LI.sido)) return { ok: false, why: 'nodata' };
    const all = []; LI.sido.forEach(sd => (sd.g || []).forEach(g => all.push({ c: g.c, n: g.n, sd: sd.n })));
    const R = regionX(o, kd, LI, all); if (R.err) return R.err;
    const I = await loadX(kd === 'apt' ? 'index' : kd === 'villa' ? 'villa/index' : (kd === 'off' ? 'offi' : 'comm') + '/index');
    if (!I) return { ok: false, why: 'nodata' };
    /* 아파트 직거래 포함(calc #488 대표 12/21 21:30 '고객에게 보이는 거래량은 직거래 포함'): ① index.json sgg.ca(엔진 화면용 칸 — 직거래 포함, cd = 그중 직거래)
       ② 그 칸이 아직 없으면 지역이 작을 때(시군구 8곳 이하) 단지 시세 파일 price/{시군구}.json 의 개별 거래(직거래 포함, 해제 제외)를 달마다 셈 — 'c'(직거래 제외)와 '전체 − 직거래 = c' 로 맞는 것을 확인함
       ③ 넓은 지역에서 ①이 없으면 예전 c(직거래 제외)로 하고 그렇다고 밝힘 */
    let aptMode = '', aptDir = null;
    const M0 = I.months || [], dto0 = String(I.dataTo || M0[M0.length - 1] || '');
    if (kd === 'apt') aptMode = R.codes.every(c => I.sgg[c] && Array.isArray(I.sgg[c].ca)) && R.codes.some(c => I.sgg[c]) ? 'ca' : R.codes.length <= 8 ? 'price' : 'c';
    let PF = null;
    if (aptMode === 'price') { PF = await Promise.all(R.codes.map(c => loadX('price/' + c))); if (PF.some(F => !F || !Array.isArray(F.units))) { aptMode = 'c'; PF = null; } }   // 단지 파일을 못 받으면 예전 건수(직거래 제외, 밝힘)
    const H = haveX(kd, I), have = kd === 'apt' && aptMode === 'price' ? R.codes.slice() : R.codes.filter(c => H[c]), absent = R.codes.filter(c => have.indexOf(c) < 0);
    if (!have.length) return { ok: false, why: 'nodata' };
    let sers;
    if (kd === 'apt' && aptMode === 'price') {
      const Fs = PF;
      aptDir = new Array(M0.length).fill(0);
      sers = Fs.map(F => { if (!F || !Array.isArray(F.units)) return null; const ix = {}; M0.forEach((m, i) => { ix[m] = i; }); const a = new Array(M0.length).fill(0);
        F.units.forEach(u => (Array.isArray(u && u[11]) ? u[11] : []).forEach(r => { const i = ix[String(r[0]).slice(0, 6)]; if (i != null && r[3] > 0) { a[i]++; if (r[4] === 1) aptDir[i]++; } }));
        return { to: dto0, arr: a, v: I.updated }; });
    } else if (kd === 'apt') {
      const M = M0, dto = dto0, col = aptMode === 'ca' ? 'ca' : 'c';
      if (aptMode === 'ca') { aptDir = new Array(M.length).fill(0); have.forEach(c => (I.sgg[c].cd || []).forEach((v, i) => { aptDir[i] += +v || 0; })); }
      sers = have.map(c => { const a = I.sgg[c] && I.sgg[c][col]; return Array.isArray(a) && a.length === M.length && M[M.length - 1] === dto ? { to: dto, arr: a.slice(), v: I.updated } : null; });
    } else {
      const Fs = await Promise.all(have.map(c => loadX(kd === 'villa' ? `villa/h/${c}` : `${kd === 'off' ? 'offi' : 'comm'}/${c}`)));
      sers = Fs.map(F => serX(kd, F, I));
    }
    const got = sers.filter(Boolean);
    const nmOf = c => (all.find(a => a.c === c) || {}).n;
    if (got.length < have.length) return have.length > 1 ? { ok: false, why: 'partial', value: { area: R.area, need: have.length, got: got.length, say: partSay(R.area, have.length, have.filter((c, i) => !sers[i]).map(nmOf)) } } : { ok: false, why: 'nodata' };
    const to = got.map(s => s.to).sort().pop(), same = got.filter(s => s.to === to);
    if (same.length < got.length) return { ok: false, why: 'partial', value: { area: R.area, need: have.length, got: same.length, say: partSay(R.area, have.length, have.filter((c, i) => sers[i].to !== to).map(nmOf)) } };   // 끝 달이 다른 파일이 섞이면 더하지 않음
    const arr = addTail(got.map(s => s.arr)), ok = closedOf(to), c = arr && cmpX(arr, to, ok, n);
    if (!c) return { ok: false, why: 'nodata' };
    const area = R.area || '전국', F1 = have.length === 1;
    const monthly = [];
    for (let k = Math.min(12, arr.length) - 1; k >= 0; k--) monthly.push([ymAdd(to, -k), arr[arr.length - 1 - k]]);
    const say = c.yago == null ? '1년 전 같은 때 건수는 공개 자료에 다 들어 있지 않아 비교하지 않았어요' : dirKo(c);
    /* 아파트: 비교 기간 안 직거래 건수(직거래 포함으로 센 경우) */
    let nDir = null;
    if (kd === 'apt' && aptDir) { const i1 = M0.indexOf(c.from), i2 = M0.indexOf(c.to); if (i1 >= 0 && i2 >= i1) nDir = aptDir.slice(i1, i2 + 1).reduce((x, y) => x + y, 0); }
    const kindKo = kd === 'apt' && aptMode === 'c' ? '아파트 매매(직거래 제외)' : K.nm;
    const value = { kind: kd, kindKo, area, sd: sdOf(R.codes, LI), code: R.code, dong: '', months: n, now: c.now, yago: c.yago, prev: c.prev, pct: c.pct, from: c.from, to: c.to, few: c.few, nDir, direct: kd === 'apt' ? aptMode !== 'c' : undefined,
      say, monthly, med: null, recent: [], top: [], dongSum: null, nFiles: have.length, sgg: F1 ? have[0] : '' };
    const names = absent.map(x => (all.find(a => a.c === x) || {}).n).filter(Boolean);
    const basis = [`${area} ${kindKo} ${span(c.from, c.to)} 계약 ${n0(c.now)}건${nDir ? `(직거래 ${n0(nDir)}건 포함)` : ''}` + (c.yago == null ? '' : ` — 1년 전 같은 때(${span(c.yfrom, c.yto)}) ${n0(c.yago)}건`)];
    const ver = String(got[0].v || I.v || I.updated || '').replace(/-/g, '.').split('/')[0];
    return withPeriod({ ok: true, value, basis, asOf: `${ymKo(c.to)} 계약까지(자료 ${ver})`,
      assume: [`가장 최근 달(${ymKo(to)})은 신고(계약 뒤 30일 안)가 아직 들어오는 중이라 비교에서 뺐어요`, '계약 해제된 거래는 뺐어요'].concat(kd === 'apt' ? [aptMode === 'c' ? '이 합계는 아직 직거래를 따로 나눠 세지 못해 중개 거래만 셌어요(직거래 포함 건수는 자료 갱신 뒤 함께 보여 드려요). 분양권·입주권 전매는 아파트 매매에 넣지 않았어요' : `직거래도 빼지 않고 모든 매매 신고를 셌어요${nDir ? `(이 기간 직거래 ${n0(nDir)}건 포함)` : ''}. 분양권·입주권 전매는 아파트 매매에 넣지 않았어요`] : XNOTE[kd],
        c.yago == null ? ['1년 전 같은 때와 견줄 수 있는 건수가 공개 자료에 다 들어 있지 않아, 이 지역은 최근 건수만 보여 드려요'] : [],
        o.dong ? [`이 종류 거래량은 동별로 나뉘어 있지 않아 '${o.dong}'이 아니라 ${area} 전체 숫자예요`] : [],
        names.length ? [`${names.slice(0, 3).join('·')}${names.length > 3 ? ' 등' : ''}은(는) 이 종류 자료에 없어 합계에 넣지 못했어요`] : [],
        [c.few ? '거래가 적어 한두 건으로도 비율이 크게 바뀌어요' : '', '거래 건수는 값이 오르거나 내린다는 뜻이 아니에요'].filter(Boolean)),
      src: [{ t: XSRC[kd].t, url: 'https://rt.molit.go.kr/' }] }, arr, to, ok, o, `${area} ${kindKo}`);
  }
  /** 거래량 조회 — o {kind, code(시군구 5자리 | 'sNN' | 'kr'), dong, months} · 돌려줌 { ok, value, basis, asOf, assume, src } (assistant-tools 결과 모양) */
  async function query(o) {
    o = o || {};
    if (o.kind === 'land') return queryLand(o);
    if (KINDS[o.kind] && KINDS[o.kind].x) return queryX(o);
    const K = KINDS[o.kind]; if (!K) return { ok: false, why: 'args', need: ['kind'] };
    const n = Math.max(1, Math.min(12, o.months || 3));
    const code = o.code || 'kr';
    const I = await load(K.f, 'index');
    if (!I) return { ok: false, why: 'nodata' };
    const nd = node(I, code);
    const nm = nd ? nd.nm : '';
    let arr = null, F = null, dong = '', dsum = null;
    if (/^\d{5}$/.test(code)) {
      F = await load(K.f, code);
      if (!F && !nd) return { ok: false, why: 'noregion', value: { code } };
      if (F) {
        const base = K.fk[0] === 's' ? F.s : F[K.fk[0]];
        arr = K.fk.length > 2 ? addArr(base, K.fk.slice(1)) : base && base[K.fk[1]];
        if (o.dong) { dong = F.e && F.e[o.dong] ? o.dong : dongIn(o.dong, F); }
      }
    }
    if (!arr) { if (!nd) return { ok: false, why: 'noregion', value: { code } }; arr = addArr(nd, K.k); }
    const to = (F && F.to) || I.to, ok = (F && F.ok) || I.ok;
    const c = cmp(arr, to, ok, n);
    if (!c) return { ok: false, why: 'nodata' };
    const area = nm || (F && F.nm) || '전국';
    /* 동: 최근 12개월 vs 그 전 12개월(동 칸이 그 기간만 있음) */
    if (dong && F && F.e[dong]) {
      const e = F.e[dong];
      const ks = K.f === 'house' ? (o.kind === 'house_rent' ? ['r12', 'r12b'] : ['t12', 't12b']) : o.kind === 'bunyang' ? [['b12'], ['b12b']] : o.kind === 'ipju' ? [['i12'], ['i12b']] : [['b12', 'i12'], ['b12b', 'i12b']];
      const g = k => (Array.isArray(k) ? k : [k]).reduce((s, x) => s == null || e[x] == null ? null : s + (+e[x] || 0), 0);   // null(모름)이 섞이면 null
      const now = g(ks[0]), yago = g(ks[1]);
      if (now != null && yago != null) dsum = { dong, now, yago, pct: yago ? Math.round((now - yago) / yago * 100) : null, from: ymAdd(ok, -11), to: ok, p36: e.p36 != null ? e.p36 : null, pp36: e.pp36 != null ? e.pp36 : null };
    }
    const monthly = [];
    for (let k = Math.min(12, arr.length) - 1; k >= 0; k--) { const idx = arr.length - 1 - k; monthly.push([ymAdd(to, -k), arr[idx]]); }
    /* 가운데 거래가(시군구 파일만 — 최근 n개월 월별 가운데값 중 가장 최근 값) */
    let med = null;
    if (F && o.kind !== 'house_rent') {
      const P = K.f === 'house' ? F.t : F.s, back = Math.max(0, (+String(to).slice(0, 4) * 12 + +String(to).slice(4)) - (+String(ok).slice(0, 4) * 12 + +String(ok).slice(4)));
      for (let k = 0; k < n + 2 && P && P.p; k++) { const v = P.p[P.p.length - 1 - back - k]; if (v != null) { med = { v, pp: P.pp ? P.pp[P.pp.length - 1 - back - k] : null, ym: ymAdd(ok, -k) }; break; } }
    }
    const recent = F ? ((K.f === 'house' && Array.isArray(F.ta) ? F.ta : F.rt) || []).filter(r => K.f === 'house' ? o.kind !== 'house_rent' : (o.kind === 'presale' || (o.kind === 'bunyang' ? r[7] === '분' : r[7] === '입'))).filter(r => !dong || r[1] === dong).slice(0, 3)
      .map(r => K.f === 'house' ? { date: r[0], dong: r[1], type: r[2], area: r[4], land: r[5], amt: r[7] } : { date: r[0], dong: r[1], apt: r[2], area: r[4], floor: r[5], amt: r[6], kind: r[7] === '입' ? '입주권' : '분양권' }) : [];
    const rrent = F && o.kind === 'house_rent' ? (F.rr || []).filter(r => !dong || r[1] === dong).slice(0, 3).map(r => ({ date: r[0], dong: r[1], type: r[2], area: r[3], dep: r[4], rent: r[5] })) : [];
    const tk = o.kind === 'ipju' ? x => x.i12 : o.kind === 'bunyang' ? x => x.b12 : x => x.b12 + x.i12;   // 물어본 종류 거래가 많은 단지 순
    const top = F && K.f === 'presale' ? (F.cx || []).filter(x => (!dong || x.e === dong) && tk(x) > 0).sort((a, b) => tk(b) - tk(a)).slice(0, 3).map(x => ({ apt: x.a, dong: x.e, b12: x.b12, i12: x.i12 })) : [];
    const value = { kind: o.kind, kindKo: K.nm, area, sd: ((I.sid || {})[((I.g || {})[code] || {}).sid] || {}).nm || '', code, dong: dsum ? dong : '', months: n, now: c.now, yago: c.yago, prev: c.prev, pct: c.pct, from: c.from, to: c.to, few: c.few,
      say: dirKo(c), monthly, med, recent: recent.concat(rrent), top, dongSum: dsum };
    const basis = [`${area} ${K.nm} ${span(c.from, c.to)} 계약 ${n0(c.now)}건 — 1년 전 같은 때(${span(c.yfrom, c.yto)}) ${n0(c.yago)}건`];
    if (dsum) basis.push(`${dong} 최근 12개월(${span(dsum.from, dsum.to)}) ${n0(dsum.now)}건 — 그 전 12개월 ${n0(dsum.yago)}건`);
    if (med) basis.push(`가운데 거래가 ${won(med.v)}(${ymKo(med.ym)} 계약${K.f === 'presale' ? ', 크기 섞임' : ', 집 크기 섞임'})`);
    return withPeriod({ ok: true, value, basis, asOf: `${ymKo(c.to)} 계약까지(자료 ${String((F && F.v) || I.v || '').replace(/-/g, '.')})`,
      assume: [o.dong && !dsum ? `'${o.dong}'만의 건수는 자료에서 찾지 못해 ${area} 전체 숫자예요` : '', `가장 최근 달(${ymKo(to)})은 신고(계약 뒤 30일 안)가 아직 들어오는 중이라 비교에서 뺐어요`, '계약 해제된 거래는 뺐어요', c.few ? '거래가 적어 한두 건으로도 비율이 크게 바뀌어요' : '', '거래 건수는 값이 오르거나 내린다는 뜻이 아니에요'].filter(Boolean),
      src: [SRC] }, arr, to, ok, o, `${area} ${K.nm}`);
  }

  const API = { calCount, closedOf, DATA, KINDS, SRC, SIDO, sidOf, load, setFetch, node, cmp, addArr, dirKo, pctTxt, line, rows, span, ymKo, ymAdd, n0, won, dongIn, kindOf, newKindOf, loadX, setToday, jimokOf, JIMOK_KO, LANDW, query };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_VOL = API;
})(typeof window !== 'undefined' ? window : globalThis);

