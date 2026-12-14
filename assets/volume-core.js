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
    land: { f: 'land', k: ['n'], fk: ['s', 'n'], nm: '토지 매매' }
  };
  const SRC = { t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' };
  /* 시·도 id(sNN) — 엔진 common.SIDO 순서(공개 index.json sid 와 같음) */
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
  /** 문장 → 종류(house·house_rent·presale·bunyang·ipju) 또는 '' */
  function kindOf(text) {
    const f = String(text || '').replace(/\s/g, '');
    const b = /분양권/.test(f), i = /입주권/.test(f);
    if (b && !i) return 'bunyang';
    if (i && !b) return 'ipju';
    if (b || i || /전매/.test(f)) return 'presale';
    if (/(단독|다가구|단독주택|주택매매)/.test(f)) return /(전세|월세|전월세|임대|세입자)/.test(f) ? 'house_rent' : 'house';
    if (LANDW.test(f)) return 'land';
    return '';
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
    const a = list.filter(Array.isArray); if (!a.length) return null;
    const L = Math.max(...a.map(x => x.length)), out = new Array(L).fill(0);
    a.forEach(x => { const off = L - x.length; x.forEach((v, i) => { out[off + i] = out[off + i] == null || v == null ? null : out[off + i] + (+v || 0); }); });
    return out;
  }
  /** 토지 거래량 — o {code(시군구 5자리 | 'sNN' | 'kr'), dong, months, jimok} · 다른 종류와 같은 결과 모양 + share(지분 거래)·rural(임야·논밭 등)·years(지목별 연도 건수)·prices(지목별 ㎡당 가운데값) */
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
    const to = I.to || Fs[0].to, ok = ymAdd(to, -1);
    /* 여러 시군구를 더할 때 한 곳이라도 못 받았거나 자료 끝 달이 다르면 합계·증감률을 내지 않음
       (engine #239 ChatGPT 재현: 서울 25곳 중 2곳만 받아도 '서울특별시 497건'으로 답하던 것) */
    const miss = codes.filter((c, i) => !got[i] || String(got[i].to || to) !== String(to));
    if (miss.length) return { ok: false, why: 'partial', value: { area, need: codes.length, got: codes.length - miss.length, miss: miss.slice(0, 5) } };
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
    /* 지목별 ㎡당 가운데 거래가(최근 36개월 일반 거래 — 시군구 하나일 때만, 자료 값 그대로) */
    let prices = [];
    if (F1 && F1.pj) {
      const ks = jks.length ? jks : Object.keys(F1.pj).sort((a, b) => ((F1.pj[b] || [])[0] || 0) - ((F1.pj[a] || [])[0] || 0)).slice(0, 3);
      prices = ks.map(k => { const p = F1.pj[k]; return p && p[2] ? { jimok: k, n: p[0], med: p[2] } : null; }).filter(Boolean);
    }
    const monthly = [];
    for (let k = Math.min(12, arr.length) - 1; k >= 0; k--) monthly.push([ymAdd(to, -k), arr[arr.length - 1 - k]]);
    const KO = KINDS.land.nm;
    const value = { kind: 'land', kindKo: KO, area, code: /^L:/.test(code) ? '' : code, dong: dsum ? dong : '', months: n, now: c.now, yago: c.yago, prev: c.prev, pct: c.pct, from: c.from, to: c.to, few: c.few,
      say: dirKo(c), monthly, med: null, recent: [], top: [], dongSum: dsum,
      share: hs ? { now: hs.now, yago: hs.yago } : null, rural: ru ? { now: ru.now, yago: ru.yago, pct: ru.pct, say: dirKo(ru) } : null,
      jimok: jm, jimokKo: JIMOK_KO[jm] || jm, years, prices, nFiles: Fs.length, sgg: F1 ? String(F1.c || codes[0]) : '', dongMiss };
    const basis = [`${area} ${KO} ${span(c.from, c.to)} 계약 ${n0(c.now)}건 — 1년 전 같은 때(${span(c.yfrom, c.yto)}) ${n0(c.yago)}건`];
    if (hs) basis.push(`그중 지분 거래(땅 일부만 사고판 것) ${n0(hs.now)}건(1년 전 ${n0(hs.yago)}건)`);
    if (ru && jm && jm !== '대') basis.push(`임야·논밭 등(임야·밭·논·과수원·목장용지·잡종지) ${span(ru.from, ru.to)} ${n0(ru.now)}건 — 1년 전 ${n0(ru.yago)}건`);
    if (dsum) basis.push(`${dong} ${span(dsum.from, dsum.to)} ${n0(dsum.now)}건 — 1년 전 같은 때 ${n0(dsum.yago)}건`);
    if (years) basis.push(`${JIMOK_KO[jm] || jm} 연도별 거래: ${years.map(x => `${x.y}년${x.part ? `(${x.part}월까지)` : ''} ${n0(x.n)}건`).join(' · ')}`);
    prices.forEach(p => basis.push(`${p.jimok} ㎡당 가운데 거래가 ${n0(p.med)}원(평당 약 ${won(Math.round(p.med * 3.305785 / 10000))}, 최근 3년 일반 거래 ${n0(p.n)}건)`));
    return { ok: true, value, basis, asOf: `${ymKo(c.to)} 계약까지(자료 ${String(I.v || Fs[0].v || '').replace(/-/g, '.')})`,
      assume: [dongMiss ? `'${dongMiss}'은(는) 토지 자료에서 찾지 못해 ${area} 전체 숫자예요` : '', `가장 최근 달(${ymKo(to)})은 신고(계약 뒤 30일 안)가 아직 들어오는 중이라 비교에서 뺐어요`, '계약 해제된 거래는 뺐어요', c.few ? '거래가 적어 한두 건으로도 비율이 크게 바뀌어요' : '', '거래 건수는 값이 오르거나 내린다는 뜻이 아니에요'].filter(Boolean),
      src: [{ t: '국토교통부 토지 매매 실거래가(공공데이터포털)', url: 'https://rt.molit.go.kr/' }] };
  }
  /** 거래량 조회 — o {kind, code(시군구 5자리 | 'sNN' | 'kr'), dong, months} · 돌려줌 { ok, value, basis, asOf, assume, src } (assistant-tools 결과 모양) */
  async function query(o) {
    o = o || {};
    if (o.kind === 'land') return queryLand(o);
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
    const recent = F ? (F.rt || []).filter(r => K.f === 'house' ? o.kind !== 'house_rent' : (o.kind === 'presale' || (o.kind === 'bunyang' ? r[7] === '분' : r[7] === '입'))).filter(r => !dong || r[1] === dong).slice(0, 3)
      .map(r => K.f === 'house' ? { date: r[0], dong: r[1], type: r[2], area: r[4], land: r[5], amt: r[7] } : { date: r[0], dong: r[1], apt: r[2], area: r[4], floor: r[5], amt: r[6], kind: r[7] === '입' ? '입주권' : '분양권' }) : [];
    const rrent = F && o.kind === 'house_rent' ? (F.rr || []).filter(r => !dong || r[1] === dong).slice(0, 3).map(r => ({ date: r[0], dong: r[1], type: r[2], area: r[3], dep: r[4], rent: r[5] })) : [];
    const tk = o.kind === 'ipju' ? x => x.i12 : o.kind === 'bunyang' ? x => x.b12 : x => x.b12 + x.i12;   // 물어본 종류 거래가 많은 단지 순
    const top = F && K.f === 'presale' ? (F.cx || []).filter(x => (!dong || x.e === dong) && tk(x) > 0).sort((a, b) => tk(b) - tk(a)).slice(0, 3).map(x => ({ apt: x.a, dong: x.e, b12: x.b12, i12: x.i12 })) : [];
    const value = { kind: o.kind, kindKo: K.nm, area, code, dong: dsum ? dong : '', months: n, now: c.now, yago: c.yago, prev: c.prev, pct: c.pct, from: c.from, to: c.to, few: c.few,
      say: dirKo(c), monthly, med, recent: recent.concat(rrent), top, dongSum: dsum };
    const basis = [`${area} ${K.nm} ${span(c.from, c.to)} 계약 ${n0(c.now)}건 — 1년 전 같은 때(${span(c.yfrom, c.yto)}) ${n0(c.yago)}건`];
    if (dsum) basis.push(`${dong} 최근 12개월(${span(dsum.from, dsum.to)}) ${n0(dsum.now)}건 — 그 전 12개월 ${n0(dsum.yago)}건`);
    if (med) basis.push(`가운데 거래가 ${won(med.v)}(${ymKo(med.ym)} 계약${K.f === 'presale' ? ', 크기 섞임' : ', 집 크기 섞임'})`);
    return { ok: true, value, basis, asOf: `${ymKo(c.to)} 계약까지(자료 ${String((F && F.v) || I.v || '').replace(/-/g, '.')})`,
      assume: [`가장 최근 달(${ymKo(to)})은 신고(계약 뒤 30일 안)가 아직 들어오는 중이라 비교에서 뺐어요`, '계약 해제된 거래는 뺐어요', c.few ? '거래가 적어 한두 건으로도 비율이 크게 바뀌어요' : '', '거래 건수는 값이 오르거나 내린다는 뜻이 아니에요'].filter(Boolean),
      src: [SRC] };
  }

  const API = { DATA, KINDS, SRC, SIDO, sidOf, load, setFetch, node, cmp, addArr, dirKo, pctTxt, line, rows, span, ymKo, ymAdd, n0, won, dongIn, kindOf, jimokOf, JIMOK_KO, LANDW, query };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_VOL = API;
})(typeof window !== 'undefined' ? window : globalThis);
