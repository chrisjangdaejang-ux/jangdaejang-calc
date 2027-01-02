/* 집예보 '단지 시세 한눈에' 공용 시트 — 어느 화면에서든 단지 시세를 바로 보여 준다.
   사용: <script src="assets/mine-core.js?v=20"></script> 다음에 이 파일을 불러오고
         JDJ_PRICE.open({sd:'s00', sgg:'11680', dong:'청담동', apt:'청담4차이-편한세상', band:'84㎡대', jibun:'28-20'(선택)})
   모바일(폭 640px 이하)은 아래에서 올라오는 시트, PC는 가운데 창으로 열린다.
     ① 최근 시세·1년/3년 변동 + 역대·최근 1년 최고가 ② 가격 추이(전체 기간 price/h 가 있으면 매매·전세 두 선 + 1년/3년/5년/전체, 없으면 최근 3년 3.3㎡당 가격) ③ 최근 실거래(신고가 배지, 최신 10건, 더보기) ④ '내 집 시세에서 자세히 보기'
   자료: jangdaejang-data data/price/{구코드}.json (거래가 1건이라도 있는 모든 단지·평형, 개별 실거래 포함)
         — 아직 없으면 점수용 sNN.json 으로 대신 보여 준다(개별 거래 없이 월별 요약).
   계산은 assets/mine-core.js(JDJ_MINE) 함수를 그대로 쓴다. 다른 화면용 공개 함수: open·close·btn(단추 HTML)·loadSgg·scoreUnits·findUnit·tradesHtml */
(function (root) {
  'use strict';
  const manK = v => { v = Math.round(+v || 0); const e = Math.floor(Math.abs(v) / 10000), r = Math.abs(v) % 10000; return (v < 0 ? '-' : '') + (e ? e.toLocaleString('ko-KR') + '억' + (r ? ' ' + r.toLocaleString('ko-KR') + '만' : '') : r.toLocaleString('ko-KR') + '만'); };   // 3.3㎡당 만 원 → '1억 2,999만'(1억 넘으면 억 단위, 사용자 점검 12/26)
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const DATA = JB.DATA + 'data/';
  const MINE = JB.SITE + 'mine/';
  const LOAN = JB.SITE + 'loan/';
  /** '이 집 대출 한도 계산하기' 주소: 집값(만원)·시·군·구 코드·단지·평형·전용면적을 대출 한도 계산기에 채워 넘김(공개 시세만, 개인 값 없음) */
  function loanHref(o) {
    o = o || {}; const q = new URLSearchParams();
    if (o.src) q.set('src', o.src);
    if (o.price > 0) q.set('p', String(Math.round(o.price)));
    if (/^\d{5}$/.test(String(o.code || ''))) q.set('g', String(o.code));
    if (o.apt) q.set('n', String(o.apt).slice(0, 40));
    if (o.band) q.set('b', String(o.band).slice(0, 12));
    if (o.area > 0) q.set('a', String(o.area));
    if (/^(none|first|one|multi)$/.test(o.own || '')) q.set('o', o.own);
    return LOAN + (q.toString() ? '?' + q : '');
  }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = {};                                    // 불러온 자료(약속) 보관
  const get = (k, url, pick) => C[k] || (C[k] = fetch(url, { cache: 'no-cache' }).then(r => { if (!r.ok) throw Object.assign(new Error(url), { status: r.status }); return r.json(); }).then(pick)
    .catch(e => { delete C[k]; throw e; }));
  const M = () => root.JDJ_MINE || (typeof require === 'function' ? require('./mine-core.js') : null);

  /** index.json (자료 기간 months·구 시계열 sgg) */
  const index = () => get('ix', DATA + 'index.json', j => j);
  /** 점수용 시·도 자료 units (점수·근거는 여기에만 있음) */
  const scoreUnits = sd => get('s' + sd, DATA + sd + '.json', j => j.units || []);
  /* 평형(공급면적) — 대표 2026-12-20 13:12 "평당가는 평형 기준으로 말하니 평형을 전용 앞에, 평당가는 평형·전용 두 기준".
     엔진 supply/{구}.json(건축물대장 전용 + 주거공용) 값 그대로, 거래 전용면적과 0.005㎡ 안으로 하나만 맞을 때만(assets/trade-list.js supOf 와 같은 규칙). 없으면 '평형 확인 중' */
  const SUPX = {};
  /* 전국 수집 중이라 아직 파일이 없는 구(supply/index.json 의 files:false)는 받지 않고 바로 '평형 확인 중' — 콘솔 404 없이(제미나이 T-1 B01, calc #481) */
  const supHave = sgg => get('spi', DATA + 'supply/index.json', j => j).then(j => { const e = j && j.sgg && j.sgg[sgg]; return !(e && e.files === false); }).catch(() => true);
  const supLoad = sgg => /^\d{5}$/.test(String(sgg || '')) ? supHave(sgg).then(h => h ? get('sp' + sgg, DATA + 'supply/' + sgg + '.json', j => (SUPX[sgg] = j && j.u ? j : { u: {} })) : null).catch(() => null) : Promise.resolve(null);
  /* 이번 달(신고 중) 아파트 매매 계약 — 대표 반복 지시(12/20) '거래 목록은 실제 마지막 계약일까지'. 엔진 scripts/apt_recent.py 의 price_recent/{구}.json.
     시세(중간값)·점수에는 쓰지 않고 개별 거래 목록에만 더함. 규칙은 assets/trade-list.js recentOf 와 같음(시세 파일 끝 달 다음 날부터, 같은 평형 구간, 해제 제외) */
  const RECX = (root.JDJ_REP && root.JDJ_REP.RECS) || {}, PTO = {};   // 이번 달 신고분은 rep-core 와 같은 곳에
  const recLoad = sgg => /^\d{5}$/.test(String(sgg || '')) ? get('pr' + sgg, DATA + 'price_recent/' + sgg + '.json', j => (RECX[sgg] = j && j.u ? j : { u: {} })).catch(() => null).then(v => (root.JDJ_TLIST && root.JDJ_TLIST.primeEnds ? root.JDJ_TLIST.primeEnds().then(() => v) : v)) : Promise.resolve(null);
  const mEnd = ym => { ym = String(ym || ''); return /^\d{6}$/.test(ym) ? ym + String(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(4, 6), 0)).getUTCDate()).padStart(2, '0') : ''; };
  function withRecent(u) {
    const base = Array.isArray(u && u[11]) ? u[11] : [], g = u && String(u[0]), rec = RECX[g], TL = root.JDJ_TLIST;
    if (!rec) return u;
    let add;
    if (TL && TL.recentOf) add = TL.recentOf(rec, u[1], String(u[8] == null ? '' : u[8]), u[2], u[3], PTO[g]);
    else {
      const L = rec.u && rec.u[`${u[1]}|${u[8] == null ? '' : u[8]}|${u[2]}`], a = mEnd(PTO[g]), b = mEnd(rec.to), cut = a > b ? a : b;
      add = (Array.isArray(L) ? L : []).filter(t => Array.isArray(t) && t[6] !== 1 && t[5] === u[3] && /^\d{8}$/.test(String(t[0])) && String(t[0]) > cut && +t[3] > 0 && +t[1] > 0)
        .map(t => [+t[0], +t[1], t[2] == null ? null : +t[2], +t[3], t[4] === 1 ? 1 : t[4] === 0 ? 0 : 2, 0]);
    }
    if (!add.length) return u;
    const v = u.slice(); v[11] = add.concat(base).sort((x, y) => y[0] - x[0] || y[3] - x[3]); v.pend = String(add[add.length - 1][0]).slice(0, 6); return v;
  }
  /* 기간 기준 하나(메인 12/26): '최근 3개월'·'1년' = 그 시·군·구 공개 자료의 마지막 계약일부터 거꾸로(단지별 마지막 계약일 아님) — 거래 목록(trade-list periodFrom)과 같은 날짜.
     구 마지막 계약일 = 이번 달 신고분(price_recent last)과 시세 파일 개별 거래 중 늦은 날 */
  const TLS = () => { const t = (root && root.JDJ_TLIST) || (typeof window === 'undefined' && typeof require === 'function' ? require('./trade-list.js') : null); return t && t.periodEnd ? t : null; };
  /** 그 종류(tx 이름) 전국 마지막 계약일을 기다려 받음 — 계산하는 곳은 이것을 기다린 뒤 셈(#1069 담당과 맞춤). 못 받으면 '' */
  const endAll = (k, getJ) => { const t = TLS(); return t && t.allEnd ? t.allEnd(k, getJ || (p => get('te' + p, DATA + p + '.json', j => j))).catch(() => '') : Promise.resolve(''); };
  function sggLast(g, units, eAll) {
    g = String(g || ''); const r = RECX[g]; let m = r && /^\d{8}$/.test(String(r.last)) ? String(r.last) : '';
    for (const u of units || []) { if (String(u && u[0]) === g) for (const t of Array.isArray(u[11]) ? u[11] : []) { const d = String(t[0]); if (/^\d{8}$/.test(d) && d > m) m = d; } }
    /* 끝 날은 trade-list periodEnd 한 곳(총괄 1/2 확정): L 이 그 종류 전국 끝(E)에서 석 달 안이면 L, 아니면 E. 전국 끝을 아직 못 받았으면 price_recent 의 E, 그것도 없으면 자료 마지막 달의 말일 */
    const T = TLS(), e = T ? eAll || T.endNow(['apt']) || (r && r.E) || [mEnd(PTO[g]), mEnd(r && r.to)].sort().pop() : ''; return m && T ? T.periodEnd(m, e).to : m;
  }
  /** 단지·평형(u) 최근 months 개월 실거래(구 마지막 계약일 기준, 이번 달 신고분 포함) → {n, from, to, med(금액 가운데), ppy(전용 3.3㎡당 가운데)} | null */
  const REP = () => root.JDJ_REP || (typeof window === 'undefined' && typeof require === 'function' ? require('./rep-core.js') : null);
  function bandRecent(u, months, units) {
    const R = REP(); if (!u || !R) return null;
    return R.dealWin(withRecent(u)[11], sggLast(u[0], units && units.length ? units : [u]), months);
  }
  /* 대표값 기간 공통 규칙 — 계산은 공용 파일 하나(assets/rep-core.js choose): 시·군·구 마지막 계약일부터 3개월 5건이면 3개월, 아니면 최근 1년.
     내 집·매물 확인·주간 성적표·지도 카드가 이 함수, 지도 말풍선·예산 리포트·갈아타기·길잡이는 같은 규칙의 fromBand 를 씀 → {n, med, ppy, lo, hi, from, to, m(3|12), lab, why, few, n3} */
  const REP_MIN = 5;
  function bandRep(u, units, r3) { const R = REP(); return R ? R.choose(r3 || bandRecent(u, 3, units), () => bandRecent(u, 12, units)) : null; }
  /* 전세가율·갭·월세 수익률 하나(대표 원칙 '모든 화면 숫자 같게' 12/26 · 갭 2027-01-02): 계산은 공용 파일 하나(assets/rep-core.js gapOf) — 같은 건물·같은 평형·같은 기간의 매매 가운데값과 신규 전세 가운데값.
     지도 카드·내 집·내 비서가 모두 이 아래 함수만 씀. jrows = 공개 전월세 개별 계약(rent/{구}.json 행 칸 10: [계약일, 전용, 층, 보증금, 월세, 0 신규·1 갱신·2 미기재, …]) */
  const JR_MIN = 5;   // rep-core MIN 과 같음(3개월 값을 쓰는 최소 건수)
  /* 전월세 행의 계약 목록 — 요약 건수는 있는데 목록이 비었으면(옛 파일·덜 받은 파일) null = '받지 못함'. 빈 목록으로 넘기면 '전세 계약이 없어요'라는 거짓말이 됨 */
  const rentList = u => { const L = Array.isArray(u && u[10]) ? u[10] : null; return !u ? [] : L && (L.length || !((+u[5] || 0) + (+u[6] || 0))) ? L : null; };
  const rentOf = L => L === null ? null : (L || []).filter(t => Array.isArray(t) && /^\d{8}$/.test(String(t[0])) && +t[3] >= 0).map(t => ({ date: String(t[0]), area: +t[1] || 0, dep: +t[3] || 0, mon: +t[4] || 0, renew: t[5] === 1 ? '갱신' : t[5] === 0 ? '신규' : '' }));
  /* 엔진 BINS 와 같은 면적대 [최소, 최대 미만, 이름] — 오피스텔·빌라 건물을 면적대로 나눌 때 gapOf 의 band 로 넘김 */
  const GAP_BANDS = [[0, 45, '40㎡ 이하'], [45, 55, '49㎡대'], [55, 65, '59㎡대'], [65, 80, '74㎡대'], [80, 90, '84㎡대'], [90, 105, '99㎡대'], [105, 125, '114㎡대'], [125, 150, '135㎡대'], [150, 1e9, '150㎡ 이상']];
  const gapBandOf = a => (GAP_BANDS.find(b => +a > 0 && +a >= b[0] && +a < b[1]) || [])[2] || '';
  /** gapOf 결과 {gap, yld} 를 화면·내 비서가 읽는 한 줄로(숫자는 그대로 옮기기만): ok·gap·r·기간·건수·면적 = 갭 짝, y* = 수익률 짝(기간이 다를 수 있음) */
  function gapFlat(z, band) {
    const a = z.gap, b = z.yld; return { band: band || '', ok: a.ok, gap: a.v, r: a.r, m: a.m, from: a.from, to: a.to, sale: a.sale, ns: a.ns, sa: a.sa, jeonse: a.jeonse, nj: a.nj, ja: a.ja, few: a.few, why: a.why,
      yld: b.ok ? b.v : null, ywhy: b.why, yfew: b.few, ym: b.m, yfrom: b.from, yto: b.to, ysale: b.sale, yns: b.ns, dep: b.dep, mon: b.mon, nw: b.nw, wa: b.wa };
  }
  /** 아파트 평형 행 u + 전월세 계약 행 → gapFlat(값이 없으면 ok:false 와 까닭). u = 단지·지번·평형 한 줄이라 같은 건물·같은 면적대 */
  const openJ = j => /^(산\s*)?\d+(-\d+)?$/.test(jbn(j)), DOUBT = '전월세 자료에서 같은 건물·같은 면적의 계약인지 하나로 확인하지 못해 계산하지 않았어요';
  /** 전월세 파일의 줄들에서 이 단지·평형의 계약 목록 → { list, why }. 같은 이름인데 지번이 다르거나 같은 줄이 둘 이상이면 '계약 없음'이 아니라 확인 못 함 */
  function rentPick(rows, dong, name, band, jibun) {
    if (!Array.isArray(rows)) return { list: null, why: '' }; const same = rows.filter(x => x && x[0] === dong && x[1] === name && x[2] === band), me = same.filter(x => jbn(x[3]) === jbn(jibun));
    return me.length === 1 ? { list: rentList(me[0]), why: '' } : same.length ? { list: null, why: DOUBT } : { list: [], why: '' };
  }
  function gapCalc(u, units, jrows, eAll) {
    const R = REP(); if (!u || !R) return null; const K = jrows && !Array.isArray(jrows) && typeof jrows === 'object' ? jrows : { list: jrows, why: '' };
    const v = gapFlat(R.gapOf({ sale: Array.isArray(u[11]) ? withRecent(u)[11] || [] : null, rent: rentOf(K.list === undefined ? null : K.list), to: sggLast(u[0], units && units.length ? units : [u], eAll), same: openJ(u[8]) }), u[3]); if (K.why && openJ(u[8])) v.why = v.ywhy = K.why; return v;
  }
  const jrFrom = v => (v && v.ok ? Object.assign({}, v, { months: v.m }) : null);
  function jrCalc(u, units, jrows) { return jrFrom(gapCalc(u, units, jrows)); }
  /** 단지·평형(시세 파일 행 u) → gapCalc (Promise → 결과 | { lost: true } 전월세 자료를 못 받음 | null) */
  function gapRecent(u, units) {
    const id = rentIdentity(u); if (!id) return Promise.resolve(null);
    return Promise.all([loadRentFor(id), endAll('apt')]).then(([d, e]) => (Array.isArray(d && d.units) ? gapCalc(u, units, rentPick(d.units, id[1], id[2], id[3], id[4]), e) : { lost: true })).catch(() => ({ lost: true }));
  }
  function jrRecent(u, units) { return gapRecent(u, units).then(v => jrFrom(v && !v.lost ? v : null)); }
  /* 오피스텔·빌라 건물: 지도 카드 '실거래 한 건씩'·내 집과 같은 공개 파일(offi/{구} · villa/h/{구}, 없으면 villa/{구} · rent/o·v/{구})의 그 건물 거래를 면적대로 나눠 같은 계산 */
  const jbn = x => String(x == null ? '' : x).trim().replace(/^0+(?=\d)/, '').replace(/-0*$/, '');
  const bnz = n => String(n || '').replace(/\s+/g, '').replace(/\((산)?[\d-]+\)$/, '').replace(/(아파트|오피스텔)$/, '');   // 건물 이름 견주기: 띄어쓰기·뒤에 붙은 (지번)·'아파트/오피스텔'만 무시
  /* 이름이 없는 건물을 화면은 '청담동 46-3'처럼 동·지번으로 부름 → 이름 없음으로 봄 */
  const nameless = id => { const j = jbn(id.jibun), L = String(id.dong || '').split(' ').concat([String(id.dong || '').replace(/\s+/g, '')]); let n = String(id.name || '').replace(/\s+/g, ''); if (!j || n.indexOf(j) < 0) return !n; n = n.replace(j, ''); L.filter(Boolean).sort((a, b) => b.length - a.length).forEach(d => { n = n.replace(d, ''); }); return /^[()번지]*(오피스텔|건물)?$/.test(n); };
  /** kind 'o'|'v' · docs { offi | villa, vh, rent } · id { dong, jibun, name } → { to, bands: [gapOf 결과 — 매매나 전월세가 1년 안에 있는 면적대만] } */
  function gapBands(kind, docs, id) {
    const R = REP(); if (!R) return null; let sale = [], to = ''; const up = d => { const t = String(d || ''); if (/^\d{8}$/.test(t) && t > to) to = t; }, jb = jbn(id.jibun), lot = []; let bn = nameless(id) ? '' : bnz(id.name), other = 0, lotX = false;   // lot = 그 지번의 매매 건물들 · bn = 이 건물 이름(한 지번에 건물이 여럿이면 이름이 같은 것만)
    if (kind === 'o') { for (const u of (docs.offi && docs.offi.units) || []) { for (const t of u.t || []) up(t[0]); if (u.d === id.dong && jb && jbn(u.j) === jb) lot.push(u); } const nm = new Set(lot.map(u => bnz(u.n))); if (lot.length) { if (nm.size === 1 && !bn) bn = bnz(lot[0].n); else if (!nm.has(bn)) lotX = true; for (const u of lot) if (bnz(u.n) === bn) sale = sale.concat((u.t || []).map(t => [t[0], t[1], t[2], t[3]])); } }
    else { const ta = docs.vh && docs.vh.ta;
      if (ta && Object.keys(ta).length) { for (const k in ta) { const q = k.split('|'), L = ta[k] || []; for (const t of L) up(t[0]); if (q[0] === id.dong && jbn(q[1]) === jb && q.slice(2).join('|') === (id.name || '')) sale = sale.concat(L.map(t => [t[0], t[1], t[2], t[3]])); } }
      else for (const b of (docs.villa && docs.villa.b) || []) { for (const t of b.tr || []) up(t[0]); if (b.d === id.dong && jbn(b.j) === jb && (b.n || '') === (id.name || '')) sale = sale.concat((b.tr || []).map(t => [String(t[0]), t[2], t[4], t[1]])); } }
    let rent = docs.rent && Array.isArray(docs.rent.units) ? [] : null, hit = 0; for (const u of (docs.rent && docs.rent.units) || []) if (Array.isArray(u) && u[0] === id.dong && jb && jbn(u[3]) === jb && (kind === 'o' || (u[1] || '') === (id.name || ''))) { if (kind === 'o' && bnz(u[1]) !== bn) { other++; continue; } hit++; const q = rentOf(rentList(u)); rent = q && rent ? rent.concat(q) : null; }
    const mix = lotX || (other > 0 && !hit); if (mix) { rent = null; if (lotX) sale = []; }   // 같은 지번의 전월세가 모두 다른 이름으로 적힘 → 같은 건물인지 모름('계약 없음'이라고 하지 않음)
    /* 지번이 가려진 줄은 이름이 같아도 같은 건물인지 알 수 없음 → gapOf 가 계산하지 않고 까닭만. 끝 날 = trade-list periodEnd(그 시·군·구·종류의 마지막 계약일 · 그 종류 전국 마지막 계약일) */
    const open1 = /^(산\s*)?\d+(-\d+)?$/.test(jb), E = mEnd(docs.rent && docs.rent.to), T9 = TLS(), E9 = docs.end || E, end = to && T9 ? T9.periodEnd(to, E9).to : E9, Z = b => R.gapOf({ sale, rent, to: end, band: b, same: open1 }); if (!open1) return { to: end, bands: [], why: Z([0, 1e9]).gap.why };
    return { to: end, bands: GAP_BANDS.map(b => gapFlat(Z([b[0], b[1]]), b[2])).filter(v => v.ns || v.nj || v.nw), why: mix ? '같은 지번의 거래가 다른 건물 이름으로 적혀 있어, 같은 건물인지 확인하지 못해 계산하지 않았어요' : rent === null ? Z([0, 1e9]).gap.why : '' };
  }
  /** 공식 목록 x 에서 시·군·구 g 의 그 종류가 정말 0인지: z 'offi'(매매) | 'o'·'v'(전월세) */
  function emptyIn(x, g, z) { const s = x && /^\d{6}$/.test(String(x.to || '')) && x.sgg && typeof x.sgg === 'object' ? x.sgg[g] : null; if (!s || typeof s !== 'object') return false;
    if (z === 'offi') return s.n === 0 && !!x.status && x.status.trade === 'ok';   // 0 이라고 적힌 때만. 빠졌거나 이상한 값은 '거래 없음'이 아니라 '모름'
    /* 전월세 목록은 0인 종류를 적지 않음: 그 종류를 세는 목록이고(kinds), 그 시·군·구의 다른 종류 수가 모두 제대로 적혀 있을 때만 0 */
    const k = s.k, V = k && typeof k === 'object' && !Array.isArray(k) ? Object.keys(k) : []; return !!(x.kinds && x.kinds[z]) && V.length > 0 && V.every(q => Number.isInteger(k[q]) && k[q] >= 0) && (!(z in k) || k[z] === 0); }
  /** 건물 하나 → gapBands (Promise → 결과 | { lost: true }) */
  function gapBldg(kind, g, id) {
    const J0 = p => get('gp' + p, DATA + p, j => j), soft = p => J0(p).catch(() => null);
    /* 404 는 그 자체로 '거래 없음'이 아님: 공식 목록(offi/index · rent/index)에 그 시·군·구가 있고 그 종류의 수가 비어 있을 때만 0, 아니면 받지 못한 것 */
    const J = (p, z) => J0(p).catch(e => { if (!e || e.status !== 404 || !z) throw e; return J0(z === 'offi' ? 'offi/index.json' : 'rent/index.json').then(x => { if (!emptyIn(x, g, z)) throw e; return { units: [], b: [], to: x.to || '' }; }); });
    return (kind === 'o' ? Promise.all([J('offi/' + g + '.json', 'offi'), J('rent/o/' + g + '.json', 'o')]).then(a => ({ offi: a[0], rent: a[1] }))
      : Promise.all([soft('villa/h/' + g + '.json'), J('rent/v/' + g + '.json', 'v')]).then(a => (a[0] && a[0].ta && Object.keys(a[0].ta).length ? { vh: a[0], rent: a[1] } : J('villa/' + g + '.json').then(v => ({ villa: v, rent: a[1] })))))
      .then(d => endAll(kind === 'o' ? 'offi' : 'villa').then(end => Object.assign(d, { end })))   // 전국 마지막 계약일을 받은 뒤에 셈(먼저 그린 칸과 나중 칸의 끝 날이 갈리지 않게)
      .then(d => gapBands(kind, d, id)).catch(() => ({ lost: true }));
  }
  /** 면적대 여럿 가운데 먼저 보일 것: 값이 있는 것 → 계약 많은 것 */
  const gapPick = L => (L || []).slice().sort((a, b) => (b.ok - a.ok) || ((b.yld != null) - (a.yld != null)) || (b.ns + b.nj - a.ns - a.nj))[0] || null;
  const perT = (m, f, t) => `${m === 3 ? '최근 3개월' : '최근 1년'}(${rangeTxt(f, t)} 계약)`, pc1 = x => (Math.round(x * 1000) / 10).toFixed(1).replace(/\.0$/, '') + '%';
  /** 화면·내 비서가 같이 쓰는 글: { gap, r, y } 각각 { v 큰 글자(없으면 ''), s 근거나 까닭 } */
  function gapSay(v) {
    const w = x => M().won(Math.abs(x)), A = a => (a > 0 ? `, 전용 ${Math.round(a * 10) / 10}㎡` : ''), few = ' · 거래가 적어 참고용', no = s => ({ v: '', s });
    if (!v) return null; if (v.lost) return { gap: no('전월세 자료를 지금 받지 못했어요. 거래가 없다는 뜻이 아니에요'), r: no(''), y: no('') };
    const bd = v.band ? v.band.replace('40㎡ 이하', '45㎡ 미만') + ' ' : '', base = `${bd}${perT(v.m, v.from, v.to)} 매매 가운데값 ${v.sale != null ? w(v.sale) : '-'}(${v.ns}건${A(v.sa)}) · 신규 전세 가운데값 ${v.jeonse != null ? w(v.jeonse) : '-'}(${v.nj}건${A(v.ja)})`;
    return { gap: v.ok ? { v: v.gap >= 0 ? w(v.gap) : `전세가 ${w(v.gap)} 더 높음`, s: base + (v.few ? few : '') } : no(`${bd}${v.why}`),
      r: v.ok ? { v: Math.round(v.r * 100) + '%', s: '신규 전세 ÷ 매매(위와 같은 거래)' + (v.few ? few : '') } : no(''),
      y: v.yld != null ? { v: '연 ' + pc1(v.yld), s: `${bd}${perT(v.ym, v.yfrom, v.yto)} 신규 월세 ${v.nw}건(보증금 ${w(v.dep)} · 월 ${v.mon.toLocaleString('ko-KR')}만원${A(v.wa)}), 매매 ${v.yns}건 가운데값 ${w(v.ysale)} 기준 · 월세 × 12 ÷ (매매 − 보증금). 세금·수리비·공실을 빼지 않은 값${v.yfew ? few : ''}` } : no(v.ywhy ? bd + v.ywhy : '') };
  }
  /** 지도 카드·내 집 <dl> 줄들 */
  function gapRows(v) {
    const s = gapSay(v); if (!s) return ''; const row = (k, x, n) => (x.v || (n && x.s) ? `<dt data-gap>${k}</dt><dd data-gap>${x.v ? `<b>${esc(x.v)}</b>` : n}${x.s ? `<small>${esc(x.s)}</small>` : ''}</dd>` : '');
    return row('매매-전세 차이', s.gap, '계산하지 않았어요') + row('전세가율', s.r, '') + row('월세 수익률', s.y, '계산하지 않았어요');
  }
  /** 내 집 상세 칸(면적대마다) — 값이 있는 면적대를 먼저, 나머지는 까닭과 함께 접어 둠 */
  /* warn = { one(r) 전세가율 높은 면적의 주의 글 · top([{bd, r}]) 접힌 다른 면적 가운데 높은 곳을 맨 위에 · tag(r) 줄 표시 } — 모두 rent-core(세입자 보호 문구) */
  function gapPanel(res, warn) {
    warn = warn || {};
    if (!res) return ''; if (res.lost) return `<p class="jps-note">${esc(gapSay(res).gap.s)}</p>`;
    const L = res.bands || [], top = gapPick(L); if (!top && res.why) return `<p class="jps-note">${esc(res.why)}.</p>`; if (!top) return '<p class="jps-note">최근 1년 매매와 전월세 계약이 없어 매매-전세 차이를 낼 수 없어요.</p>';
    const one = v => `<dl class="jps-gap">${gapRows(v)}</dl>${warn.one && v.ok && v.r >= 0.8 ? warn.one(v.r) || '' : ''}`, rest = L.filter(x => x !== top);
    return `<style>.jps-gap{margin:0;display:grid;grid-template-columns:minmax(92px,auto) 1fr;gap:10px 12px;align-items:start}.jps-gap dt{font-weight:700;font-size:14px;color:var(--text-sub,#4A5E63)}.jps-gap dd{margin:0;font-size:15px;color:var(--text,#192D32);word-break:keep-all}.jps-gap b{font-size:18px}.jps-gap small{display:block;font-size:13px;color:var(--text-sub,#4A5E63);margin-top:2px}.jps-gapd summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:700}</style>${warn.top ? warn.top(rest.filter(v => v.ok).map(v => ({ bd: v.band, r: v.r }))) || '' : ''}${one(top)}`
      + (rest.length ? `<details class="jps-gapd"><summary>다른 면적 ${rest.length}개도 보기${rest.some(v => v.ok) ? `<span style="font-weight:400;font-size:13px;margin-left:8px">${rest.filter(v => v.ok).map(v => `${esc(v.band.replace('40㎡ 이하', '45㎡ 미만'))} 전세가율 ${Math.round(v.r * 100)}%${warn.tag ? warn.tag(v.r) || '' : ''}`).join(' · ')}</span>` : ''}</summary>${rest.map(one).join('<hr>')}</details>` : '');
  }
  /** 전세가율 근거 한 줄(화면·내 비서 같은 글): '최근 3개월(2026.09.22~12.21 계약) 신규 전세 가운데값 6억(5건) ÷ 매매 가운데값 31억 3,000만(33건)' */
  function jrSay(v) {
    if (!v) return ''; const w = x => M().won(x);
    return `${v.months === 3 ? '최근 3개월' : '최근 3개월 거래가 적어 최근 1년'}(${rangeTxt(v.from, v.to)} 계약) 신규 전세 가운데값 ${w(v.jeonse)}(${v.nj}건) ÷ 매매 가운데값 ${w(v.sale)}(${v.ns}건)${v.few ? ' · 거래가 적어 참고용' : ''}`;
  }
  /** 관심 목록·성적표처럼 단지 정보({code, sd, dong, jibun, apt, band})만 있는 화면용: 구 시세 파일을 받아 같은 함수로 → {r3: bandRecent 3개월, jr: jrCalc} (없으면 null 칸) */
  function unitStats(p) {
    if (!p || !/^\d{5}$/.test(String(p.code || ''))) return Promise.resolve(null);
    return loadSgg(String(p.code), p.sd).then(g => {
      const u = findUnit(g.units || [], { sgg: String(p.code), dong: p.dong, apt: p.apt, band: p.band, jibun: p.jibun || '' }); if (!u) return null;
      /* 최근 계약 = 거래 목록(tx)·지도 카드와 같은 최신 자료(시세 파일 개별 거래 + 이번 달 신고 중 계약, 해제 제외) — 신고가 = 그 전 3년 자료의 최고가를 넘은 거래 */
      const L = ((withRecent(u) || u)[11] || []).filter(t => Array.isArray(t) && +t[3] > 0 && /^\d{8}$/.test(String(t[0])));
      const last = L.slice(0, 8).map((t, i) => ({ dt: String(t[0]), f: t[2] == null ? null : t[2], p: +t[3], x: t[4] === 1, hi: L.slice(i + 1).length >= 3 && +t[3] > Math.max.apply(null, L.slice(i + 1).map(z => +z[3])) }));
      return jrRecent(u, g.units || []).then(jr => { const r3 = bandRecent(u, 3, g.units || []); return { r3, rep: bandRep(u, g.units || [], r3), jr, last }; });
    }).catch(() => null);
  }
  /** '2026.09.22~12.21'(같은 해면 뒤 연도 생략) */
  function rangeTxt(from, to) { const a = String(from || ''), b = String(to || ''); if (!/^\d{8}$/.test(a) || !/^\d{8}$/.test(b)) return ''; const f = t => `${t.slice(4, 6)}.${t.slice(6, 8)}`; return `${a.slice(0, 4)}.${f(a)}~${a.slice(0, 4) === b.slice(0, 4) ? '' : b.slice(0, 4) + '.'}${f(b)}`; }
  function supAt(u, area) {
    const TL = root.JDJ_TLIST; if (TL && TL.SUP && TL.SUP[u[0]]) return TL.supOf(u[0], u[1], String(u[8] == null ? '' : u[8]), u[2], area);
    const S = SUPX[u[0]], L = S && S.u && S.u[`${u[1]}|${u[8] == null ? '' : u[8]}|${u[2]}`];
    if (!Array.isArray(L) || !(+area > 0)) return null;
    const h = L.filter(x => Array.isArray(x) && Math.abs(+x[0] - +area) < 0.005 && +x[1] > 0);
    return h.length === 1 ? +h[0][1] : null;
  }
  /** 구 시세 자료 units: price/{구}.json, 없으면 점수용 sNN 에서 그 구만 */
  function loadSgg(sgg, sd) {
    return C['g' + sgg] || (C['g' + sgg] = Promise.all([get('pg' + sgg, DATA + 'price/' + sgg + '.json', j => { if (j.hist && j.hist.to) PTO[sgg] = String(j.hist.to); return { units: j.units || [], price: true, hist: j.hist || null }; }), supLoad(sgg), recLoad(sgg)]).then(a => { const R = root.JDJ_REP; if (R && R.ENDG) R.ENDG[sgg] = R.endOf(sgg, a[0].units); return a[0]; })
      .catch(() => {
        if (!sd) throw new Error('no data');
        return scoreUnits(sd).then(us => ({ units: us.filter(u => u[0] === sgg), price: false }));
      }).catch(e => { delete C['g' + sgg]; throw e; }));
  }
  /** 전체 기간 월별 시세 price/h/{구}.json (hist.file). 없거나 못 받으면 null(예전 화면 그대로) */
  function loadHist(g) {
    const f = g && g.hist && g.hist.file; if (!f || !/^price\/h\/\d{5}\.json$/.test(f)) return Promise.resolve(null);
    return get('h' + f, DATA + f, j => j).catch(() => null);
  }
  /** u 의 전체 기간 시세(금액). g = loadSgg 결과, h = loadHist 결과 */
  function histOf(g, h, u) {
    const m = M(); if (!h || !u) return null;
    const row = m.histRow(h, u, g && g.units ? g.units.indexOf(u) : -1, g && g.hist ? g.hist.v : null);
    return row ? m.histSeries(h, row, u[4]) : null;
  }
  const baseName = s => String(s || '').replace(/\s*\([^()]*\d+\s*동[^()]*\)\s*$/, '');
  /** 단지·평형 찾기: 지번까지 맞으면 그것, 아니면 같은 동·이름(괄호 동 표기 차이 허용) 중 거래 많은 것 */
  function findUnit(units, q) {
    const same = u => u[0] === q.sgg && u[1] === q.dong && u[3] === q.band;
    let c = units.filter(u => same(u) && u[2] === q.apt);
    if (!c.length) c = units.filter(u => same(u) && baseName(u[2]) === baseName(q.apt));
    if (q.jibun) { const j = c.find(u => u[8] === q.jibun); if (j) return j; }
    return c.sort((a, b) => b[5] - a[5])[0] || null;
  }

  /* ---------- 개별 거래 표 (mine/ 화면도 같이 씀) ---------- */
  /** u 의 개별 거래 표 HTML. 개별 거래가 없는 자료면 월별 요약으로 대신. opts.show: 처음 보일 건수(기본 10) */
  /* 기본 실거래 금액은 언제나 그대로 보여 줌(대표 12/13 #109 '그래 없애자' 재확인 — ChatGPT 독립 검토 지적): 예전엔 오늘의 '집값 맞혀 보기'
     문제 거래를 풀기 전까지 '?'로 가렸으나 기본 조회를 막지 않는 원칙과 충돌해 없앰. 맞혀 보기는 quiz/ 화면 안에서만 */
  /* 대표 2026-12-11 밤(engine #109): "모든 거래내역 누구든 조회하면 볼수 있어야지" — 기본 실거래(매매·전세·월세)와 3년 이전 시세는
     로그인 없이 전부 보여 줌. 예전 '비회원 5건' 잠금은 TRADE_LOCK 하나로 꺼 둠(다시 켜려면 대표 결정 필요). 로그인 단추·잠금 상자 코드는 그대로 둠 */
  const TRADE_LOCK = false;
  const FREE_TRADES = 5;                            // TRADE_LOCK 이 켜졌을 때만: 로그인 없이 보여 주는 최근 실거래 건수
  const auth = () => root.JDJ_AUTH && root.JDJ_AUTH.on() ? root.JDJ_AUTH : null;
  const locked = () => { if (!TRADE_LOCK) return false; const a = auth(); return !!(a && !a.user()); };
  function saleTradesHtml(u, months, opts) {
    const ur = withRecent(u), m = M(), list = m.trades(ur), lock = locked() && list.length > FREE_TRADES;
    const show = lock ? FREE_TRADES : (opts && opts.show) || 10;
    if (!list.length) {
      const md = m.monthDeals(u, months).slice(0, 12);
      if (!md.length) return '<p class="jps-note">최근 3년 거래가 없어요.</p>';
      return `<div class="jps-tbl"><table><thead><tr><th>월</th><th class="n">거래</th><th class="n">3.3㎡당 가격</th><th class="n">환산</th></tr></thead><tbody>${md.map(x =>
        `<tr><td>${m.ymLabel(x.at)}</td><td class="n">${x.n}건</td><td class="n">${x.ppy ? manK(x.ppy) : '-'}</td><td class="n">${x.price ? m.won(x.price) : '-'}</td></tr>`).join('')}</tbody></table></div>`;
    }
    /* 좁은 화면: 계약일 앞 '20' 을 숨겨(26.10.22) 네 칸이 가로 스크롤 없이 들어가게. 신고가·직거래 표시는 금액 아래 줄 */
    const dt = d => /^20\d\d\./.test(d) ? `<span class="jps-yy">20</span>${esc(d.slice(2))}` : esc(d);
    const PYc = 3.305785, sups = list.map(t => supAt(u, t.area)), anySup = sups.some(Boolean);
    const unitOf = (amt, a) => amt > 0 && a > 0 ? Math.round(amt * PYc / a) : 0;
    const row = (t, i) => { const sp = sups[i], su = sp ? unitOf(t.amt, sp) : 0, dc = t.type === '직거래' ? ' jps-dirrow' : ''; return `<tr data-ar="${+t.area}"${i >= show ? ` class="jps-more${dc}" hidden` : dc ? ` class="${dc.trim()}"` : ''}><td class="jps-dt">${dt(t.date)}</td><td class="n">${sp ? `<b class="jps-pyh">${Math.round(sp / PYc)}평형</b><br><small>공급 ${Math.round(sp * 10) / 10}㎡ · 전용 ${t.area}㎡</small>` : (frozenPage() ? `전용 ${t.area}㎡<br><small>평형 확인 중</small>` : `전용 ${t.area}㎡`)}${t.floor != null ? `<br><small>${t.floor}층</small>` : ''}</td><td class="n"><b>${m.won(t.amt)}</b>${t.hi || t.type === '직거래' ? '<br>' : ''}${t.hi ? '<span class="jps-new" title="그 전까지 같은 평형·같은 전용면적 최고가보다 높은 거래">신고가</span>' : ''}${t.type === '직거래' ? `${t.hi ? ' ' : ''}<small class="jps-dir">직거래</small>` : ''}${su ? `<br><small class="jps-pp">평형 기준 3.3㎡당 ${manK(su)}</small>` : ''}${t.ppy > 0 ? `<br><small class="jps-pp">전용 기준 3.3㎡당 ${manK(t.ppy)}</small>` : ''}</td></tr>`; };
    /* 직거래 포함/빼고 보기(대표 12/21: 모든 거래 그대로 + 직거래 표기 → 기본은 '포함', 끄면 목록에서만 숨김. 시세 계산·신고가 비교에는 직거래도 들어감 — engine #451) */
    const nDir = list.filter(t => t.type === '직거래').length;
    const ownSw = typeof document !== 'undefined' && document.getElementById && document.getElementById('dirCard');   // 화면이 자기 직거래 스위치를 두면(내 집 시세 — 제미나이 #552) 목록 스위치는 그리지 않음
    const dirSw = nDir && !ownSw ? `<label class="jps-dirsw"><input type="checkbox" data-jps-dir checked> 직거래 포함해서 보기 <small>(${nDir}건)</small></label>` : '';
    /* 같은 평형대 안 전용면적 칩(engine #403·12/23 대표): 84㎡대에 84.8·84.88·84.97㎡처럼 다른 타입이 섞이면 칩으로 한 타입만 보게.
       opts.ar(고른 전용면적) → 그 칩, opts.fixArea(지도 핀) → 거래가 가장 많은 타입으로 처음부터 고정, 그 밖엔 '전체' */
    const arN = new Map(); list.forEach(t => { const a = +t.area; if (a > 0) arN.set(a, (arN.get(a) || 0) + 1); });
    let arChips = '';
    if (arN.size > 1 && !lock) {
      const ars = [...arN.keys()].sort((a, b) => a - b), want = opts && +opts.ar > 0 ? ars.reduce((x, a) => Math.abs(a - opts.ar) < Math.abs(x - opts.ar) ? a : x, ars[0]) : 0;
      const top = [...arN.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
      const on = want && Math.abs(want - opts.ar) < 0.6 ? want : opts && opts.fixArea ? top : 0;
      arChips = `<div class="jps-archips" role="group" aria-label="전용면적 고르기" data-jps-ar0="${on}" data-jps-show="${show}"><button type="button" data-jps-ar="0" aria-pressed="${!on}">전체 <small>${list.length}</small></button>${ars.map(a => `<button type="button" data-jps-ar="${a}" aria-pressed="${a === on}">전용 ${a}㎡ <small>${arN.get(a)}</small></button>`).join('')}</div>`;
    }
    return arChips + dirSw + `<div class="jps-tbl"><table><thead><tr><th>계약일</th><th class="n">평형·전용·층</th><th class="n">거래금액</th></tr></thead><tbody>${(lock ? list.slice(0, show) : list).map(row).join('')}</tbody></table></div>`
      + (lock ? auth().gate(`최근 거래 ${show}건을 보여 드렸어요. 나머지 <b>${list.length - show}건</b>과 3년보다 이전 시세는 <b>무료 로그인하면 전부 볼 수 있어요</b>. 결제는 필요 없어요.`, '카카오 간편 로그인(무료)하고 전부 보기', 'trades')
        : list.length > show ? `<button type="button" class="jps-morebtn" data-jps-more>더보기 (${list.length - show}건 더)</button>` : '')
      + `<p class="jps-note">3.3㎡당 가격은 보통 평형(공급면적)으로 말해요. 같은 집이라도 전용면적으로 나누면 더 높게 나와요. ${anySup ? '평형은 건축물대장 공급면적 기준이라 분양 때 부르던 평형과 1평 안팎 다를 수 있어요. 평형 기준 3.3㎡당 = 거래금액 × 3.3058 ÷ 공급면적. ' : ''}${sups.some(x => !x) ? (frozenPage() ? '평형 확인 중 = 건축물대장에서 이 면적의 공급면적을 아직 확인하지 못한 거래예요(짐작해서 채우지 않아요). ' : '건축물대장에서 공급면적을 찾지 못한 거래는 전용면적만 적었어요(짐작해서 채우지 않아요). ') : ''}국토교통부 실거래 신고 기준, 해제(취소) 신고 거래는 뺐어요. 전용 기준 3.3㎡당 = 거래금액 × 3.3058 ÷ 전용면적. 직거래도 목록과 시세 계산에 모두 넣고, 목록에는 '직거래'로 표시해요.${ur.pend ? ` ${+ur.pend.slice(4, 6)}월 계약은 아직 신고 기간(계약 뒤 30일)이라 앞으로 더 들어올 수 있어요(시세 계산에는 아직 넣지 않았어요).` : ' 실거래는 계약 뒤 30일 안에 신고하므로 최근 한 달 계약은 앞으로 더 들어올 수 있어요.'}${list.some(t => t.hi) ? ' <span class="jps-new">신고가</span> = 그 전날까지 같은 평형·같은 전용면적에서 가장 높았던 값보다 비싸게 거래된 경우(수집 자료 기준, 직거래 포함).' : ''}</p>`;
  }
  // #109 공용 실거래: 기존 공개 전월세 개별 계약을 같은 목록에 연결.
  function rentIdentity(u) {
    if (!u || !/^\d{5}$/.test(String(u[0])) || !u[1] || !u[2] || !u[3] || !u[8]) return null;
    return [String(u[0]), String(u[1]), String(u[2]), String(u[3]), String(u[8])];
  }
  function rentRows(data,id,kind) {
    if (!id || !Array.isArray(data && data.units) || !['jeonse','monthly'].includes(kind)) return null;
    const ms=data.units.filter(u=>u[0]===id[1] && u[1]===id[2] && u[2]===id[3] && String(u[3])===id[4]);
    if(ms.length!==1 || !Array.isArray(ms[0][10])) return null;
    return ms[0][10].filter(t=>Array.isArray(t)&&t.length>=5&&/^\d{8}$/.test(String(t[0]))&&Number.isFinite(t[1])&&t[1]>0&&Number.isFinite(t[3])&&t[3]>=0&&Number.isFinite(t[4])&&t[4]>=0&&(kind==='jeonse'?t[4]===0:t[4]>0)).slice().sort((a,b)=>b[0]-a[0]);
  }
  function rentHref(id) {
    return JB.SITE+'jeonse/?k=a&g='+encodeURIComponent(id[0])+'&d='+encodeURIComponent([id[0],id[1],id[4],id[2]].join('|'))+'&b='+encodeURIComponent(id[3]);
  }
  /* 갱신 계약: 국토교통부 전월세 신고의 종전 보증금·월세(t[7]·t[8])와 비교한 인상률(대표 12/12 11:03) — 갱신이고 종전 값이 있을 때만, 신고 값 그대로 나누기만 */
  function renewTxt(t,kind,m){
    if(!t||t[5]!==1)return '';
    const pre=t[7],preR=t[8],pct=(a,b)=>{const v=Math.round((a/b-1)*1000)/10;return (v>0?'+':'')+v+'%';};
    if(kind==='monthly'){
      if(preR>0&&t[4]>0)return '종전 월 '+preR.toLocaleString()+'만원 → '+pct(t[4],preR)+(pre>0&&pre!==t[3]?' · 보증금 '+pct(t[3],pre):'');
      return pre>0?'종전 보증금 '+m.won(pre):'';
    }
    return pre>0&&t[3]>0?'종전 '+m.won(pre)+' → '+pct(t[3],pre):'';
  }
  function rentTableHtml(rows,id,kind,opts) {
    const label=kind==='jeonse'?'전세':'월세';
    const note='<p class="jps-note">최근 3년 개별 계약 자료 기준이에요. 이전 개별 계약은 아직 이 목록에 연결되지 않았어요. <a href="'+esc(rentHref(id))+'">전월세 시세 자세히 보기</a></p>';
    if(rows===null)return '<p class="jps-note">이 단지·평형의 '+label+' 개별 자료를 확인하지 못했어요. 거래가 없다는 뜻은 아니에요.</p>'+note;
    if(!rows.length)return '<p class="jps-note">확보한 최근 3년 자료에서 '+label+' 계약이 확인되지 않았어요.</p>'+note;
    const lock=locked()&&rows.length>FREE_TRADES,show=lock?FREE_TRADES:(opts&&opts.show)||10,m=M();
    const row=(t,i)=>{
      const d=String(t[0]),date=d.slice(0,4)+'.'+d.slice(4,6)+(d.slice(6,8)==='00'?'':'.'+d.slice(6,8)),type=['신규','갱신'][t[5]]||'',rn=frozenPage()?'':renewTxt(t,kind,m);
      return '<tr'+(i>=show?' class="jps-more" hidden':'')+'><td class="jps-dt">'+esc(date)+(type?'<br><small>'+type+'</small>':'')+(rn?'<br><small class="jps-rn">'+esc(rn)+'</small>':'')+'</td><td class="n">'+esc(t[1])+'㎡'+(t[2]!=null?'<br><small>'+esc(t[2])+'층</small>':'')+'</td><td class="n"><b>'+esc(t[3]===0?'0원':m.won(t[3]))+'</b>'+(kind==='monthly'?'<br><small>월 '+esc(t[4].toLocaleString())+'만원</small>':'')+'</td></tr>';
    };
    return '<div class="jps-tbl"><table><thead><tr><th>계약일</th><th class="n">전용·층</th><th class="n">'+(kind==='monthly'?'보증금 / 월세':'전세보증금')+'</th></tr></thead><tbody>'+(lock?rows.slice(0,show):rows).map(row).join('')+'</tbody></table></div>'
      +(lock?auth().gate('최근 계약 '+show+'건을 보여 드렸어요. 나머지 <b>'+(rows.length-show)+'건</b>은 무료 로그인하면 볼 수 있어요. 결제는 필요 없어요.','카카오 간편 로그인(무료)하고 더 보기','trades'):rows.length>show?'<button type="button" class="jps-morebtn" data-jps-more>더보기 ('+(rows.length-show)+'건 더)</button>':'')+note;
  }
  /* 카드사 심사 중(engine #86·#258)에는 리포트 상품 화면(/premium/)의 표시 내용을 바꾸지 않음 — 등록 끝나면 이 줄 삭제 */
  const frozenPage = () => typeof location !== 'undefined' && /\/premium\//.test(location.pathname || '');
  /** 단지 하나의 전월세 행: 조각 rent/q/{구}/{(동|이름) 해시 % 8}.json(수백 KB) 먼저, 없거나 실패하면 구 파일(최대 3MB).
      asst-card.js rentQ 와 같은 식(엔진 rent_site.py q_bucket) — 휴대폰에서 탭 누른 뒤 기다리는 시간 줄이기 */
  function rentQPath(code, dong, apt) { let h = 0; for (const ch of `${dong}|${apt}`) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0; return `rent/q/${code}/${h % 8}.json`; }
  function loadRentFor(id) {
    const full = () => get('rent' + id[0], DATA + 'rent/' + id[0] + '.json', j => j);
    if (C['rent' + id[0]]) return full();
    const p = rentQPath(id[0], id[1], id[2]);
    return get('rq' + p, DATA + p, j => { if (!j || !Array.isArray(j.units)) throw new Error('rq'); return j; })
      .then(j => j.units.some(r => r && r[0] === id[1] && r[1] === id[2] && (!id[4] || jbn(r[3]) === jbn(id[4]))) ? j : full())   // 조각에 이 단지(같은 지번까지)가 없을 때만 구 파일로
      .catch(() => full());
  }
  function tradesHtml(u,months,opts) {
    const sale=saleTradesHtml(u,months,opts),id=rentIdentity(u);
    if(!id||frozenPage())return sale;
    /* opts.kind('jeonse'·'monthly'): 조건 검색(전세·월세)에서 온 지도 핀 → 그 탭으로 바로 열기(engine #168 · 12/23 — 검색→지도→단지에서 월세 조건이 사라지던 것) */
    const k0=opts&&/^(jeonse|monthly)$/.test(opts.kind||'')?opts.kind:'';
    return '<div data-jps-trade-tabs="'+esc(JSON.stringify(id))+'" data-jps-show="'+esc((opts&&opts.show)||10)+'"'+(k0?' data-jps-kind0="'+k0+'"':'')+'><div class="jps-seg" role="group" aria-label="실거래 유형"><button type="button" data-jps-kind="sale" class="on" aria-pressed="true">매매</button><button type="button" data-jps-kind="jeonse" aria-pressed="false">전세</button><button type="button" data-jps-kind="monthly" aria-pressed="false">월세</button></div><div data-jps-trade-body>'+sale+'<p class="jps-note">개별 매매 목록은 최근 3년치예요.</p></div></div>';
  }
  function wireTradeTabs(box) {
    box.querySelectorAll('[data-jps-trade-tabs]').forEach(w=>{
      if(w.dataset.jpsWired)return;w.dataset.jpsWired='1';
      let id;try{id=JSON.parse(w.dataset.jpsTradeTabs);}catch(e){return;}
      if(!Array.isArray(id)||id.length!==5||!/^\d{5}$/.test(id[0]))return;
      const body=w.querySelector('[data-jps-trade-body]');if(!body)return;
      const sale=body.innerHTML,opts={show:+w.dataset.jpsShow||10};let seq=0;
      w.querySelectorAll('[data-jps-kind]').forEach(btn=>btn.onclick=async()=>{
        const kind=btn.dataset.jpsKind,n=++seq;
        w.querySelectorAll('[data-jps-kind]').forEach(t=>{const on=t===btn;t.classList.toggle('on',on);t.setAttribute('aria-pressed',String(on));});
        if(kind==='sale'){body.innerHTML=sale;wireMore(body);return;}
        body.innerHTML='<p class="jps-note" role="status">전월세 계약을 불러오는 중이에요…</p>';
        try{
          const data=await loadRentFor(id);
          if(n!==seq||!w.isConnected)return;
          body.innerHTML=rentTableHtml(rentRows(data,id,kind),id,kind,opts);wireMore(body);
        }catch(e){
          if(n!==seq||!w.isConnected)return;
          body.innerHTML='<p class="jps-note" role="status">전월세 자료를 불러오지 못했어요. 거래가 없다는 뜻은 아니에요. <a href="'+esc(rentHref(id))+'">전월세 화면에서 다시 확인</a></p>';
        }
      });
      const k0=w.dataset.jpsKind0,b0=k0&&w.querySelector('[data-jps-kind="'+k0+'"]');if(b0)b0.click();
    });
  }
  /** 3년보다 이전 연도별 매매 시세: t = histOf 결과(월별 시세), before = 이 연월(YYYYMM)보다 앞만. 로그인 잠금이면 빈 문자열 */
  function pastYearsHtml(t, before) {
    if (!t || !t.months || locked()) return '';
    const by = {};
    t.months.forEach((ym, i) => { if (ym >= before) return; const y = ym.slice(0, 4), v = t.s[i], j = t.j ? t.j[i] : 0; const o = by[y] || (by[y] = { s: [], j: [] }); if (v > 0) o.s.push(v); if (j > 0) o.j.push(j); });
    const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length / 100) * 100 : 0;
    const ys = Object.keys(by).filter(y => by[y].s.length).sort().reverse();
    if (!ys.length) return '';
    const m = M();
    return `<details class="jps-past"><summary>3년보다 이전 시세 보기 (연도별, ${ys.length > 1 && ys[ys.length - 1] !== ys[0] ? ys[ys.length - 1] + '~' + ys[0] : ys[0]}년)</summary><div class="jps-tbl"><table><thead><tr><th>연도</th><th class="n">매매 시세</th><th class="n">전세 시세</th></tr></thead><tbody>`
      + ys.map(y => `<tr><td class="jps-dt">${y}년<br><small>${by[y].s.length}개월</small></td><td class="n"><b>${tv(m.won(avg(by[y].s)))}</b></td><td class="n">${by[y].j.length ? tv(m.won(avg(by[y].j))) : '-'}</td></tr>`).join('')
      + `</tbody></table></div><p class="jps-note">국토교통부 실거래 월별 시세(그 달까지 3개월 중간값 × 전용면적)를 연도마다 평균 낸 값이에요(연도 아래 숫자 = 시세가 있는 달 수). 개별 거래 목록은 최근 3년치만 있어요.</p></details>`;
  }
  function wireMoreBtn(b) {
    b.onclick = () => {
      const t = b.previousElementSibling, rest = [...t.querySelectorAll('tr.jps-more')].filter(r => !r.classList.contains('jps-arout'));
      rest.slice(0, 20).forEach(r => { r.hidden = false; r.classList.remove('jps-more'); });
      const left = rest.length - 20;
      if (left > 0) b.textContent = `더보기 (${left}건 더)`; else b.remove();
    };
  }
  /** tradesHtml 의 '더보기' 단추 연결 */
  function wireMore(box) {
    wireTradeTabs(box);
    box.querySelectorAll('.jps-archips').forEach(g => {
      let t = g.nextElementSibling; while (t && !t.classList.contains('jps-tbl')) t = t.nextElementSibling;
      if (!t) return;
      const show = +g.dataset.jpsShow || 10;
      const apply = a => {
        g.querySelectorAll('[data-jps-ar]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.jpsAr === a)));
        const rows = [...t.querySelectorAll('tbody tr')]; let k = 0;
        rows.forEach(r => { const hit = !a || +r.dataset.ar === a; r.classList.toggle('jps-arout', !hit); if (hit) { const more = k >= show; r.hidden = more; r.classList.toggle('jps-more', more); k++; } });
        let mb = t.nextElementSibling && t.nextElementSibling.matches('[data-jps-more]') ? t.nextElementSibling : null;
        const left = Math.max(0, k - show);
        if (left && !mb) { mb = document.createElement('button'); mb.type = 'button'; mb.className = 'jps-morebtn'; mb.setAttribute('data-jps-more', ''); t.after(mb); wireMoreBtn(mb); }
        if (mb) { if (left) mb.textContent = `더보기 (${left}건 더)`; else mb.remove(); }
      };
      g.querySelectorAll('[data-jps-ar]').forEach(b => b.onclick = () => apply(+b.dataset.jpsAr));
      const a0 = +g.dataset.jpsAr0 || 0; if (a0) apply(a0);
    });
    box.querySelectorAll('[data-jps-dir]').forEach(c => c.onchange = () => {
      const w = c.closest('label'), t = w && w.nextElementSibling; if (t) t.classList.toggle('jps-nodir', !c.checked);
    });
    box.querySelectorAll('[data-jps-more]').forEach(wireMoreBtn);
  }

  /* ---------- 작은 차트 ---------- */
  /** 값 선 그리기: 실제 값이 있는 달끼리는 실선, 거래 없는 구간은 앞뒤 실제 값을 옅은 점선으로 잇기만(사이 달 값·툴팁 없음).
      a = 값 배열(0 = 거래 없음), x·y = 좌표 함수, c = 색, w = 굵기 */
  function linePaths(a, x, y, c, w, maxGap) {
    const p = M().lineParts(a), pt = i => x(i).toFixed(1) + ' ' + y(a[i]).toFixed(1);
    const sd = p.solid.map(g => g.map((i, k) => (k ? 'L' : 'M') + pt(i)).join('')).join('');
    /* maxGap(개월): 이보다 긴 거래 공백은 점선으로 잇지 않음(지금 쓰는 화면 없음 — 1/1부터 모두 옅은 점선으로 잇고 긴 공백은 글로 적음) */
    const gd = p.gaps.filter(g => !(maxGap > 0) || g[1] - g[0] <= maxGap).map(g => 'M' + pt(g[0]) + 'L' + pt(g[1])).join('');
    return (gd ? `<path d="${gd}" fill="none" stroke="${c}" stroke-opacity=".45" stroke-width="${Math.max(1.4, w - 0.8)}" stroke-dasharray="3 4" stroke-linecap="round" class="gap"/>` : '')
      + (sd ? `<path d="${sd}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>` : '');
  }
  const SPARSE = '<p class="jps-note jps-sp">거래가 드문 단지라 추이는 참고로 봐 주세요</p>';
  /* 거래가 드문 평형(전체 기간 차트): 매매는 실제 거래가 있었던 달만 진한 점, 점 사이는 옅은 점선(대표 1/1 09:11 '좋아' — 비워 두지 않고 이어 보이되 값은 만들지 않음) */
  const SPARSE_PTS = '<p class="jps-note jps-sp">거래가 드문 평형이에요. 진한 점 = 실제 매매, 옅은 점선 = 점과 점을 이은 선</p>';
  const GAP_MIN = 12;   // 거래 없는 기간이 이 개월 수 이상이면 점선 위에 '1년 7개월 동안 거래 없음' 글씨(가장 긴 곳 한 군데)
  function miniChart(u, sgg, months, W) {
    const m = M(), n = months.length, me = u[6] || [], gs = (sgg && sgg.s) || [];
    W = Math.max(260, Math.round(W || 480)); const H = 170, L = 48, R = 10, T = 12, B = 22;
    const vals = me.concat(gs).filter(v => v > 0);
    if (!vals.length) return '<p class="jps-note">차트로 보여 드릴 거래가 없어요.</p>';
    let lo = Math.min(...vals), hi = Math.max(...vals); const pad = (hi - lo) * 0.12 || hi * 0.05; lo = Math.max(0, lo - pad); hi += pad;
    const x = i => L + (n === 1 ? 0 : i * (W - L - R) / (n - 1)), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
    const path = a => { let d = '', on = false; a.forEach((v, i) => { if (v > 0) { d += (on ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); on = true; } else on = false; }); return d; };
    const ticks = [lo, (lo + hi) / 2, hi].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="#E5E8EB"/><text x="${L - 5}" y="${(y(v) + 4).toFixed(1)}" font-size="12" fill="#4E5968" text-anchor="end">${Math.round(v).toLocaleString()}</text>`).join('');
    const dots = me.map((v, i) => v > 0 ? `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="2.4" fill="#087F60"><title>${m.ymLabel(months[i])} 3.3㎡당 ${manK(v)}</title></circle>` : '').join('');
    const xl = [0, Math.floor((n - 1) / 2), n - 1].map((i, k) => `<text x="${x(i).toFixed(1)}" y="${H - 5}" font-size="12" fill="#4E5968" text-anchor="${k === 0 ? 'start' : k === 2 ? 'end' : 'middle'}">${m.ymLabel(months[i])}</text>`).join('');
    return `${m.isSparse(me) ? SPARSE : ''}<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="월별 3.3㎡당 가격 추이">${ticks}<path d="${path(gs)}" fill="none" stroke="#8B95A1" stroke-width="1.8" stroke-dasharray="5 3"/>${linePaths(me, x, y, '#087F60', 2.4)}${dots}${xl}</svg>`;
  }

  /* ---------- 공용 추이 차트: 그리기 + 안내선(세로선·점·말풍선, 호갱노노처럼) ----------
     sp = {months, lines:[{a, c, w}], fmtY, h(본 그래프 높이), L(왼쪽 최소 여백 — 눈금 글자가 길면 넓힘), fs(글자), xLab(연월 → 글자), noFill(거래 없는 달은 점·값 없이 '거래 없음'),
           sub:{a, c, label, fmt}(아래 얇은 보조 그래프 — 같은 세로선 공유, 평균 점선), tip(i) → 말풍선 내용, empty, min, aria}
     plot() 은 SVG 문자열과 좌표(model)를 돌려주고, mount() 가 el 에 넣고 안내선을 연결한다 */
  const eok = v => v >= 10000 ? (Math.round(v / 1000) / 10).toString().replace(/\.0$/, '') + '억' : Math.round(v).toLocaleString() + '만';
  /** 세로축 눈금 금액: 0.1억 단위로 떨어지면 '52.5억', 아니면 '1억 500만'(만 단위까지 그대로) */
  const eokAxis = v => { v = Math.round(v); return v >= 10000 && v % 1000 ? Math.floor(v / 10000) + '억 ' + (v % 10000).toLocaleString() + '만' : eok(v); };
  /** 둥근 눈금: lo~hi 안에 1·2·2.5·5 × 10^k 간격으로 3~4개(안 되면 5개·2개) (예: 30억·40억·50억). 값이 하나뿐이면 그 값 하나 */
  function niceTicks(lo, hi) {
    const span = hi - lo; if (!(span > 0)) return [lo];
    const mag = Math.pow(10, Math.floor(Math.log10(span / 3))), all = [1, 2, 2.5, 5, 10, 20].filter(f => f !== 2.5 || mag >= 10000 || (mag >= 10 && hi < 10000)).map(f => {
      const st = f * mag, out = [];
      for (let k = Math.ceil(lo / st - 1e-9); k * st <= hi + 1e-9; k++) out.push(+(k * st).toPrecision(12));
      return out;
    });
    return all.find(o => o.length >= 3 && o.length <= 4) || all.find(o => o.length === 5) || all.find(o => o.length === 2) || all.find(o => o.length === 6) || [lo, hi];
  }
  /** 글자 폭 어림(한글 1칸, 숫자·기호 0.6칸) — 세로축 글자가 왼쪽 여백을 넘지 않게 */
  const textW = (t, fs) => [...String(t)].reduce((w, ch) => w + (/[가-힣]/.test(ch) ? fs : fs * 0.6), 0);
  function plot(sp, W) {
    const m = M(), fs = sp.fs || 12.5, months = sp.months || [], n = months.length;
    W = Math.max(260, Math.round(W || 480));
    const R = 12, T = 12, B = 24, PH = (sp.h || 190) - T - B;
    const vals = [].concat(...sp.lines.map(l => l.a)).filter(v => v > 0);
    if (vals.length < (sp.min == null ? 2 : sp.min)) return { html: `<p class="jps-note">${sp.empty || '차트로 보여 드릴 거래가 없어요.'}</p>` };
    let lo = Math.min(...vals), hi = Math.max(...vals); const pad = (hi - lo) * (sp.pad || 0.1) || hi * 0.05; lo = Math.max(0, lo - pad); hi += pad;
    /* 12/20 운영 점검(전월세 360px — 세로축 '1.5억' 두 번): 화면이 준 눈금 글자가 겹치면(반올림으로 같은 글자) 억·만 단위를 정확히 쓰는 eokAxis 로, 그래도 겹치면 같은 글자 눈금은 하나만 */
    const fmt0 = !sp.fmtY || sp.fmtY === eok ? eokAxis : sp.fmtY, live = !!sp.tip, tk0 = niceTicks(lo, hi);
    const dupOf = f => tk0.map(v => f(v)).some((t, i, a) => a.indexOf(t) !== i);
    const exact = v => { v = Math.round(v); return v >= 10000 ? Math.floor(v / 10000) + '억' + (v % 10000 ? ' ' + (v % 10000).toLocaleString() + '만' : '') : v.toLocaleString() + '만'; };   // 1억 4,800만 · 1억 5,000만 · 2억
    const fmtY = dupOf(fmt0) && tk0.every(v => v >= 1000) && !dupOf(exact) ? exact : fmt0;
    const ticks = tk0.filter((v, i) => tk0.findIndex(w => fmtY(w) === fmtY(v)) === i);
    const L = Math.max(sp.L || 54, Math.ceil(Math.max(...ticks.map(v => textW(fmtY(v), fs))) + 9));
    const sv = sp.sub && sp.sub.a ? sp.sub.a.filter(v => v > 0) : [], sub = sv.length ? sp.sub : null;
    const SG = sub ? 14 : 0, SH = sub ? (sp.subH || 44) : 0, H = T + PH + SG + SH + B, s0 = T + PH + SG;
    const x = i => L + (n === 1 ? 0 : i * (W - L - R) / (n - 1)), y = v => T + (hi - v) / (hi - lo) * PH;
    const grid = ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="#E5E8EB"/><text x="${L - 5}" y="${(y(v) + 4).toFixed(1)}" font-size="${fs}" fill="#4E5968" text-anchor="end">${fmtY(v)}</text>`).join('');
    /* 실제 값이 있는 달의 작은 점: 기간이 짧으면(5년 이하) 모든 달, 길면 거래 공백 앞뒤·외딴 달만 */
    const dots = (a, c, yy) => a.map((v, i) => v > 0 && (n <= 60 || !(a[i - 1] > 0) || !(a[i + 1] > 0)) ? `<circle cx="${x(i).toFixed(1)}" cy="${yy(v).toFixed(1)}" r="${sp.noFill && (!(a[i - 1] > 0) || !(a[i + 1] > 0)) ? 3 : n <= 60 ? 2 : 2.2}" fill="${c}"/>` : '').join('');
    const last = (a, c) => { for (let i = a.length - 1; i >= 0; i--) if (a[i] > 0) return `<circle cx="${x(i).toFixed(1)}" cy="${y(a[i]).toFixed(1)}" r="4" fill="${c}">${live ? '' : `<title>${m.ymLabel(months[i])} ${fmtY(a[i])}</title>`}</circle>`; return ''; };
    const pts = sp.lines.map(l => ({ a: l.a, c: l.c, y, raw: !!sp.noFill || !!l.pts }));
    let subSvg = '';
    if (sub) {
      let a = Math.min(...sv), b = Math.max(...sv); const p2 = (b - a) * 0.15 || 2; a -= p2; b += p2;
      const y2 = v => s0 + (b - v) / (b - a) * SH, avg = sv.reduce((q, v) => q + v, 0) / sv.length, f2 = sub.fmt || (v => Math.round(v) + '%');
      subSvg = `<rect x="${L}" y="${s0}" width="${W - L - R}" height="${SH}" fill="#F7F8FA" rx="4"/>`
        + `<line x1="${L}" x2="${W - R}" y1="${y2(avg).toFixed(1)}" y2="${y2(avg).toFixed(1)}" stroke="${sub.c}" stroke-opacity=".7" stroke-dasharray="4 3"/>`
        + `<text x="${W - R - 4}" y="${(s0 + 12).toFixed(1)}" font-size="${fs - 1}" fill="#4E5968" text-anchor="end">평균 ${f2(avg)}</text>`
        + `<text x="${L - 5}" y="${(s0 + SH / 2 - 2).toFixed(1)}" font-size="${fs - 1}" fill="#4E5968" text-anchor="end">${esc(sub.label || '')}</text>`
        + `<text x="${L - 5}" y="${(s0 + SH / 2 + fs - 1).toFixed(1)}" font-size="${fs - 1}" fill="#4E5968" text-anchor="end">${f2(sv[sv.length - 1])}</text>`
        + linePaths(sub.a, x, y2, sub.c, 1.8, sp.maxGap);
      pts.push({ a: sub.a, c: sub.c, y: y2, raw: !!sp.noFill });
    }
    const xLab = sp.xLab || ((ym, short) => n > 36 ? (short ? "'" + String(ym).slice(2, 4) + '년' : String(ym).slice(0, 4) + '년') : short ? "'" + String(ym).slice(2, 4) + '.' + String(ym).slice(4, 6) : m.ymLabel(ym));
    const xl = m.xTicks(n, W - L - R, fs, x, months, (ym, short) => xLab(ym, short)).map(t => `<text x="${t.x.toFixed(1)}" y="${H - 5}" font-size="${fs}" fill="#4E5968" text-anchor="${t.a}">${t.t}</text>`).join('');
    const over = live ? `<g class="jhv-o" style="display:none" pointer-events="none"><line x1="0" x2="0" y1="${T - 4}" y2="${s0 + SH}" stroke="#4E5968" stroke-opacity=".7" stroke-width="1" stroke-dasharray="3 3" shape-rendering="crispEdges"/>${pts.map(p => `<circle r="4.2" stroke="#fff" stroke-width="2" fill="${p.c}"/>`).join('')}</g>` : '';
    /* dash = 비교선(구 전체 등): 회색 점선 한 줄, 점·끝점 없음 */
    const dashP = l => { let d = '', on = false; l.a.forEach((v, i) => { if (v > 0) { d += (on ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); on = true; } else on = false; });
      return d ? `<path d="${d}" fill="none" stroke="${l.c}" stroke-width="${l.w || 1.8}" stroke-dasharray="5 3" class="cmp"/>` : ''; };
    /* 참고 구간(sp.ref = {n: 앞쪽 달 수, label}): 예측에 쓰지 않는 옛 기록(2010년 이전 매매)을 연한 회색 칸 + '참고' 글씨로 */
    const rn = sp.ref && sp.ref.n > 0 && n > 1 ? Math.min(sp.ref.n, n - 1) : 0;
    const refSvg = rn ? `<rect class="ref" x="${L}" y="${T}" width="${(x(rn) - L).toFixed(1)}" height="${PH}" fill="#F2F4F6"/><text x="${L + 4}" y="${T + fs}" font-size="${fs - 1}" fill="#6B7684">${esc(sp.ref.label || '참고')}</text>` : '';
    /* pts = 진한 점(거래가 드문 평형의 매매 — 실제 거래가 있었던 달) + 점 사이 옅은 점선(값이 아니라 이음선) */
    const ptsP = l => { const k = l.a.map((v, i) => v > 0 ? i : -1).filter(i => i >= 0);
      return (k.length > 1 ? `<path d="${k.map((i, q) => (q ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(l.a[i]).toFixed(1)).join('')}" fill="none" stroke="${l.c}" stroke-opacity=".45" stroke-width="1.8" stroke-dasharray="3 4" stroke-linecap="round" class="gap"/>` : '')
        + k.map(i => `<circle cx="${x(i).toFixed(1)}" cy="${y(l.a[i]).toFixed(1)}" r="4.5" fill="${l.c}" stroke="#fff" stroke-width="1.5" class="deal">${live ? '' : `<title>${m.ymLabel(months[i])} ${fmtY(l.a[i])}</title>`}</circle>`).join(''); };
    /* 거래 없는 긴 기간(GAP_MIN 개월 이상, 차트 처음·끝 포함 — 짧은 기간을 고르면 그 절반)을 글로: 가운데 공백은 점선 위에 '1년 7개월 동안 매매 거래 없음', 처음·끝은 빈자리 가운데에.
       가장 긴 곳 한 군데, 글자가 들어갈 폭일 때만. 대상 = 드문 평형의 매매 점 또는 sp.gapK(거래 종류)를 준 그래프의 마지막 선 */
    let gapSvg = '';
    const pl = sp.lines.find(l => l.pts) || (sp.gapK ? sp.lines[sp.lines.length - 1] : null), gk = sp.gapK || '매매';
    if (pl && n > 1) {
      const idx = pl.a.map((v, i) => v > 0 ? i : -1).filter(i => i >= 0), edges = [-1].concat(idx, [n]), need = Math.min(GAP_MIN, Math.max(3, Math.ceil(n / 2)));
      /* pl.unk[i] = 그 달 거래 여부를 모름(월별 건수가 없는 옛 기간) — 그 달이 낀 공백은 거래가 없던 것이 확실한 연속 구간 길이만 말함(ChatGPT #1019) */
      const sure = (a0, b0) => { let mx = 0, r = 0; for (let i = a0 + 1; i < b0; i++) { r = pl.unk && pl.unk[i] ? 0 : r + 1; if (r > mx) mx = r; } return mx; };
      let best = null;
      for (let k = 1; k < edges.length; k++) { const a0 = edges[k - 1], b0 = edges[k], len = sure(a0, b0); if (len >= need && (!best || len > best.len)) best = { a0, b0, len }; }
      if (best) { const mid = best.a0 >= 0 && best.b0 < n, xa = best.a0 < 0 ? L : x(best.a0), xb = best.b0 >= n ? W - R : x(best.b0), yr = Math.floor(best.len / 12), mo = best.len % 12;
        const len = [yr ? yr + '년' : '', mo ? mo + '개월' : ''].filter(Boolean).join(' ');
        const tx = (mid ? [`${len} 동안 ${gk} 거래 없음`, `${len} 거래 없음`, '거래 없음'] : [`${len} 동안 ${gk} 거래 없음`, `${len} 거래 없음`, '거래 없음']).find(t => xb - xa > textW(t, fs - 1) + (mid ? -24 : 10));   // 좁으면 짧게
        const ya = mid ? y(pl.a[best.a0]) : 0, yb = mid ? y(pl.a[best.b0]) : 0, wide = tx && xb - xa < textW(tx, fs - 1) + 16;   // 글씨가 양 끝 점에 닿을 폭이면 두 점보다 위로
        const ty = mid ? Math.max(T + fs - 2, wide ? Math.min(ya, yb) - 12 : (ya + yb) / 2 - 8) : T + PH / 2;
        if (tx) gapSvg = `<text class="nogap" x="${((xa + xb) / 2).toFixed(1)}" y="${ty.toFixed(1)}" font-size="${fs - 1}" fill="#6B7684" text-anchor="middle" stroke="#fff" stroke-width="5" stroke-linejoin="round" paint-order="stroke">${tx}</text>`; }
    }
    const svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(sp.aria || '추이 그래프')}">${refSvg}${grid}${sp.lines.map(l => l.dash ? dashP(l) : l.pts ? ptsP(l) : `${linePaths(l.a, x, y, l.c, l.w, sp.maxGap)}${dots(l.a, l.c, y)}${last(l.a, l.c)}`).join('')}${gapSvg}${subSvg}${xl}${over}</svg>`;
    return { html: svg, model: { W, H, L, R, n, x, pts, top: T, months } };
  }
  /** 말풍선 내용 만들기(공용). o = {months, rows:[{k, sk(요약 줄용 짧은 이름), a, c, fmt, ex}], gap:[매매 a, 전세 a] (선택), cnt: Map(연월 → 건수, 선택), cntK: '매매',
      vs: {a: 이 단지, b: 구 전체} (선택 — 두 값이 모두 그 달 실제 값일 때만 '이 단지가 ○% 높아요/낮아요')}
      각 줄: 실제 값 → 금액, 거래 없는 점선 구간 → '약 …' + '거래 없음(앞뒤 거래로 이은 값)', 자료 밖 → '거래 없음' */
  function tipFn(o) {
    const m = M(), fm = o.fmt || m.won;
    return i => {
      const ym = o.months[i], out = { head: m.ymLabel(ym) + (o.ref && String(ym) < String(o.ref) ? ' · 참고 기록' : ''), rows: [], extra: [], gapOn: !!o.gap, vsOn: !!o.vs, cntOn: !!o.cnt, cntK: o.cntK || '' }, say = [out.head];
      o.rows.forEach(r => {
        let p = m.valAt(r.a, i); const f = r.fmt || fm, mid = p && !p.real;
        const unk = !!(r.unk && r.unk[i] && !(r.a[i] > 0));   // 그 달 거래 여부 미확인
        if (o.noFill && mid || unk) p = null;                       // noFill: 거래 없는 달은 이은 값('약 …')을 보여 주지 않고 '거래 없음'
        let v, fill = false;
        if (!p) { const k = r.a.findIndex(x => x > 0); v = unk ? r.unkV || '이 달 거래 여부 확인 안 됨' : k > i ? `자료 없음(${m.ymLabel(o.months[k])}부터)` : mid ? '이 달 거래 없음' : '최근 거래 없음'; }
        else if (p.real) v = f(p.v) + (r.ex ? r.ex(i) : '');
        else { v = '약 ' + f(r.fmt ? p.v : m.r100(p.v)); fill = true; }
        /* o.prev: 첫 줄의 값이 모두 '그 달 실제 거래'일 때만 켬 — 거래 없는 달에 직전 실제 값과 그 달을 알려 줌(3개월 가운데값이 이어진 자료에 켜면 달이 틀림, ChatGPT #1019) */
        if (o.prev && o.noFill && !p && !unk && r === o.rows[0]) { let q = i - 1; while (q >= 0 && !(r.a[q] > 0) && !(r.unk && r.unk[q])) q--; if (q >= 0 && r.a[q] > 0) out.prev = `직전 ${m.ymLabel(o.months[q])} ${f(r.a[q])}`; }
        out.rows.push({ k: r.k, sk: r.sk, c: r.c, v, fill, none: !p, unk, unkS: r.unkS, prev: o.prev && !p && r === o.rows[0] && out.prev ? f(r.a.slice(0, i).reverse().find(x => x > 0)) : '' });
        say.push(`${r.k} ${fill ? v + '(거래 없음, 앞뒤 거래로 이은 값)' : v}`);
      });
      if (o.gap) {
        const s = m.valAt(o.gap[0], i), j = m.valAt(o.gap[1], i), g = s && j && s.real && j.real ? m.gapOf(s.v, j.v) : null;
        if (g) {
          out.gap = { v: fm(g.gap), pct: Math.round(g.pct * 100), jr: Math.round(g.jr * 100) };
          say.push(`갭 ${out.gap.v}, 매매가의 ${out.gap.pct}%`, `전세가율 ${out.gap.jr}%`);
        }
      }
      if (o.vs) {
        const p = m.valAt(o.vs.a, i), q = m.valAt(o.vs.b, i), c = p && q && p.real && q.real ? m.vsSgg(p.v, q.v) : null;
        if (c) { const txt = o.vs.me ? c.txt.replace('이 단지가', o.vs.me + '가') : c.txt; out.vs = { pct: Math.round(c.pct * 100), txt }; say.push(txt); }
      }
      const fl = out.rows.filter(r => r.fill).map(r => r.sk || r.k);
      if (fl.length) out.extra.push(`${fl.join('·')} 거래 없음 — 앞뒤 거래로 이은 값이에요`);
      if (o.cnt && o.cnt.has(ym)) { const c = o.cnt.get(ym); out.cnt = c; const t = c ? `이 달 ${o.cntK || '매매'} 신고 ${c}건` : `이 달 ${o.cntK || '매매'} 신고 없음 · 값은 앞 3개월 거래 기준`; out.extra.push(t); say.push(t); }
      out.say = say.join(', ');
      /* 모든 줄이 '거래 없음'(자료 시작 전 제외)이고 그 달 신고도 없으면 값 칸은 한 줄('거래가 없던 달이에요')로 */
      if (out.rows.length && out.rows.every(r => r.none && !r.unk && !/^자료 없음/.test(r.v)) && !out.cnt) { out.empty = true; out.say = `${out.head}, 거래가 없던 달이에요${out.prev ? ', ' + out.prev : ''}`; }
      return out;
    };
  }
  /** 전체 기간 매매·전세(histSeries 결과)용 말풍선. cnt = Map(연월 → 매매 건수) 선택 */
  function histTip(t, cnt, gu, noFill, ref, prev, unk) {
    const rows = [{ k: '매매', a: t.s, c: '#087F60', unk }], two = t.j.some(v => v > 0);
    if (two) rows.push({ k: '전세', a: t.j, c: '#14A06B' });
    if (gu) rows.push({ k: `${gu.name} 전체(같은 면적 환산)`, sk: `${gu.name} 전체`, a: gu.a, c: GRAY });
    return tipFn({ months: t.months, rows, gap: two ? [t.s, t.j] : null, cnt, vs: gu ? { a: t.s, b: gu.a, me: gu.me } : null, noFill, ref, prev });
  }
  /** 최근 3년 월별 매매 건수(u[7]) → Map(연월 → 건수) */
  function cntMap(u, months) {
    const c = M().counts(u && u[7]), mp = new Map();
    (months || []).forEach((ym, i) => { if (i < c.length) mp.set(ym, c[i]); });
    return mp;
  }
  const GRAY = '#8B95A1';
  /* 값 칸(그래프 위 고정, /ask/ 단지 비교와 같은 방식): 날짜 1줄 + [색 점 · 이름 … 값(오른쪽 정렬, 굵게)] 한 줄씩.
     평소엔 가장 최근 달, 그래프를 움직이거나 누르면 그 달. 줄 구성은 달마다 바뀌지 않게(높이 고정) 값이 없으면 '-'·'거래 없음' */
  const tv = v => String(v).replace(/억원$/, '억').replace(/만원$/, '만');
  const rRow = (c, k, v, cls) => `<div class="r${cls ? ' ' + cls : ''}"><span><i${c ? ` style="background:${c}"` : ' class="o"'}></i>${esc(k)}</span><b>${v}</b></div>`;
  const NA = '<small>-</small>';
  const rdHtml = (o, latest, fillOn) => {
    if (o.empty) return `<div class="d e">${esc(o.head)} · 거래가 없던 달이에요${o.prev ? `<small>${esc(tv(o.prev))}</small>` : ''}</div>`;
    const rs = o.rows.map(r => r.none ? rRow(r.c, r.sk || r.k, `<small>${r.unk ? esc(r.unkS || '확인 안 됨') : /^자료 없음/.test(r.v) ? '자료 없음' : '거래 없음' + (r.prev ? ' · 직전 ' + esc(tv(r.prev)) : '')}</small>`, 'f')
      : rRow(r.c, r.sk || r.k, esc(tv(r.v)), r.fill ? 'f' : ''));
    if (o.gapOn) { const g = o.gap; rs.push(rRow('', '갭', g ? esc(tv(g.v)) : NA), rRow('', '갭 비율', g ? g.pct + '%' : NA), rRow('', '전세가율', g ? g.jr + '%' : NA)); }
    if (o.cntOn || o.cnt != null) rs.push(rRow('', `거래${o.cntK ? '(' + o.cntK + ')' : ''}`, o.cnt == null ? NA : o.cnt ? o.cnt + '건' : '<small>없음</small>', o.cnt ? '' : 'f'));
    return `<div class="d">${esc(o.head)}${latest ? '<small>가장 최근 · 그래프를 누르면 그 달 값</small>' : ''}</div><div class="t">${rs.join('')}</div>`
      + (o.vsOn ? `<div class="g"><span>비교</span><span>${o.vs ? esc(o.vs.txt) : '-'}</span></div>` : '')
      + (fillOn ? `<div class="x"${o.rows.some(r => r.fill) ? '' : ' style="visibility:hidden"'}>약 = 거래 없는 달(앞뒤 거래로 이은 값)</div>` : '');
  };
  /** el 에 차트를 그리고 안내선 연결. 반환: plot 결과 */
  function mount(el, sp) {
    if (!el) return null;
    const r = plot(sp, el.clientWidth || 480);
    if (!r.model || !sp.tip) { el.innerHTML = (sp.pre || '') + r.html; return r; }
    el.innerHTML = `${sp.pre || ''}<div class="jhv" tabindex="0" role="group" aria-roledescription="차트" aria-label="${esc((sp.aria || '추이 그래프') + ' — 왼쪽·오른쪽 화살표 키로 달을 옮기며 값을 들을 수 있어요')}">`
      + `<div class="jhv-rd" aria-hidden="true"></div><div class="jhv-in">${r.html}</div><div class="jhv-sr" aria-live="polite"></div></div>`;
    wire(el.querySelector('.jhv'), r.model, sp.tip);
    return r;
  }
  function wire(box, md, tip) {
    const inr = box.querySelector('.jhv-in'), svg = inr.querySelector('svg'), g = svg.querySelector('.jhv-o'), ln = g.querySelector('line'),
      cs = [...g.querySelectorAll('circle')], rd = box.querySelector('.jhv-rd'), sr = box.querySelector('.jhv-sr'), m = M();
    let lastI = md.n - 1; while (lastI > 0 && !md.pts.some(p => p.a[lastI] > 0)) lastI--;
    let fillOn = false; for (let i = 0; i < md.n && !fillOn; i++) fillOn = tip(i).rows.some(r => r.fill);   // '약' 안내 줄 자리를 미리 잡아 높이가 달마다 바뀌지 않게
    let cur = -1, pin = false, touch = null, raf = 0, want = -1, pt = 'mouse', fade = 0;
    const idle = () => { const o = tip(lastI); rd.innerHTML = rdHtml(o, true, fillOn); box._say = o.say; };
    const show = i => {
      i = Math.max(0, Math.min(md.n - 1, i)); if (i === cur) return; cur = i;
      const x = md.x(i).toFixed(1); g.style.display = ''; ln.setAttribute('x1', x); ln.setAttribute('x2', x);
      cs.forEach((c, k) => { const p = md.pts[k], v = p.raw ? (p.a[i] > 0 ? { v: p.a[i], real: true } : null) : m.valAt(p.a, i);
        if (!v) { c.style.display = 'none'; return; }
        c.style.display = ''; c.setAttribute('cx', x); c.setAttribute('cy', p.y(v.v).toFixed(1)); c.setAttribute('fill', v.real ? p.c : '#fff'); c.setAttribute('stroke', v.real ? '#fff' : p.c); });
      const o = tip(i); rd.innerHTML = rdHtml(o, false, fillOn); box._say = o.say;
    };
    const hide = () => { clearTimeout(fade); fade = 0; cur = -1; pin = false; box.classList.remove('pin'); g.style.display = 'none'; idle(); };
    const say = () => { if (box._say) sr.textContent = box._say; };
    const at = cx => { const r = svg.getBoundingClientRect(), vx = (cx - r.left) * md.W / (r.width || 1); return md.ix ? md.ix(vx) : Math.round((vx - md.L) / (md.W - md.L - md.R) * (md.n - 1)); };
    const later = i => { want = i; if (!raf) raf = requestAnimationFrame(() => { raf = 0; show(want); }); };
    const setPin = v => { pin = v; box.classList.toggle('pin', v); };
    inr.addEventListener('pointerdown', e => {
      pt = e.pointerType || 'mouse'; if (pt === 'mouse') return;
      clearTimeout(fade); touch = true; show(at(e.clientX));
    });
    inr.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') { if (!pin) later(at(e.clientX)); return; }
      if (touch) later(at(e.clientX));
    });
    /* 모바일: 손가락을 떼면 1.5초 뒤 가장 최근 달로 */
    inr.addEventListener('pointerup', e => { if (e.pointerType === 'mouse' || !touch) return; touch = null; say(); clearTimeout(fade); fade = setTimeout(hide, 1500); });
    /* 세로로 문지르면 브라우저가 스크롤로 가져가며 pointercancel — 스크롤을 막지 않고 1.5초 뒤 되돌림 */
    inr.addEventListener('pointercancel', () => { if (!touch) return; touch = null; clearTimeout(fade); fade = setTimeout(hide, 1500); });
    inr.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !pin) hide(); });
    inr.addEventListener('click', e => { if (pt !== 'mouse' || touch) return;
      if (pin) { setPin(false); cur = -1; show(at(e.clientX)); } else { show(at(e.clientX)); setPin(true); say(); } });
    box.addEventListener('keydown', e => {
      const k = e.key, base = cur < 0 ? lastI : cur;
      if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Home' || k === 'End') {
        e.preventDefault(); show(k === 'ArrowLeft' ? (cur < 0 ? lastI : base - 1) : k === 'ArrowRight' ? (cur < 0 ? lastI : base + 1) : k === 'Home' ? 0 : md.n - 1); setPin(true); say();
      } else if (k === 'Escape' && cur >= 0) { e.preventDefault(); hide(); }
    });
    box.addEventListener('focusout', e => { if (!box.contains(e.relatedTarget)) hide(); });
    box._jhvHide = hide; box._md = md;
    /* 값 칸 높이 고정: 값이 있는 달 기준으로 한 번 재고(거래 없던 달은 한 줄이라 그래프가 위아래로 움직이지 않게) */
    let full = lastI; for (let i = md.n - 1; i >= 0 && tip(full).empty; i--) full = i;
    rd.innerHTML = rdHtml(tip(full), true, fillOn); if (rd.offsetHeight) rd.style.minHeight = rd.offsetHeight + 'px';
    idle();
  }
  /* 차트 바깥을 누르면 고정된 안내선 풀기 (차트마다 문서 이벤트를 달지 않도록 한 번만) */
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('pointerdown', e => {
    document.querySelectorAll('.jhv.pin').forEach(b => { if (!b.contains(e.target) && b._jhvHide) b._jhvHide(); });
  }, true);

  /* ---------- 전체 기간 차트: 매매·전세 두 선(금액) 또는 전세가율 ---------- */
  /** t = histSeries(또는 histWindow) 결과 → plot 설명서. opts.jr = 전세가율 선만, opts.fs = 글자 크기, opts.h = 높이,
      opts.sub = 아래에 전세가율 보조 그래프, opts.tip = 안내선 연결(mountHist), opts.cnt = Map(연월 → 매매 건수),
      opts.sparse = 거래가 드문 단지 안내 한 줄(기간 단추와 무관하게 전체 자료로 판단해 넘겨 줌),
      opts.gu = {name, s, months, area} 구 전체 비교선(guOf: price/h sgg 전체 기간, 없으면 index.json sgg[].s·months 를 이 평형 전용면적으로 환산, 회색 점선 — t 의 달에 맞춰 자르므로 기간 단추와 함께 움직임) */
  /** 참고 구간 길이: months 중 ref(YYYYMM, 공개 자료 hist.mf — 예측 모델 자료 시작 달)보다 앞선 달 수. ref 없으면 0 */
  function refCut(months, ref) {
    if (!/^\d{6}$/.test(String(ref || '')) || !months || !months.length) return 0;
    let k = 0; while (k < months.length && String(months[k]) < String(ref)) k++;
    return k;
  }
  function histSpec(t, opts) {
    opts = opts || {};
    if (opts.jr && t) { const k = t.jr.findIndex(v => v > 0); if (k > 0) t = Object.assign({}, t, { months: t.months.slice(k), jr: t.jr.slice(k), s: t.s.slice(k), j: t.j.slice(k) }); }   // 전세가율은 전세 자료가 있는 달부터
    const jr = t.jr.map(v => v * 100);
    /* opts.deals(거래가 드문 평형, t.months 와 같은 칸 — JDJ_MINE.dealSeries): 매매는 실제 거래가 있었던 달만 점, 말풍선도 그 달만 값(나머지 '거래 없음'),
       점 사이·전세 공백은 옅은 점선으로만 이음, 1년 넘는 공백엔 '1년 7개월 동안 매매 거래 없음' 글씨 */
    const pts = !opts.jr && Array.isArray(opts.deals) && opts.deals.length === t.months.length;
    /* 월별 거래 건수(cnt)가 없는 옛 기간: 3개월 가운데값이 0이면 그 3개월에 거래가 없던 것이 확실, 값이 있는데 새로 시작한 달이 아니면 그 달 거래 여부는 모름 */
    const unk = pts ? t.months.map((ym, i) => !(opts.deals[i] > 0) && t.s[i] > 0 && !(opts.cnt && opts.cnt.has(ym))) : null;
    if (pts) t = Object.assign({}, t, { s: opts.deals });
    const sp = { months: t.months, fs: opts.fs || 12.5, h: opts.h || 190, L: opts.jr ? 44 : 54, min: pts ? 1 : 2,
      lines: opts.jr ? [{ a: jr, c: '#0E7A4F', w: 2.4 }] : [{ a: t.j, c: '#14A06B', w: 2.2 }, { a: t.s, c: '#087F60', w: 2.6, pts, unk }],
      fmtY: opts.jr ? (v => Math.round(v) + '%') : eok, aria: opts.jr ? '전세가율 추이' : pts ? '매매 실거래(점)·전세 시세 추이' : '매매·전세 시세 추이',
      empty: opts.jr ? '전세가율을 계산할 달(매매·전세 거래가 모두 있는 달)이 적어요.' : pts ? (unk.some(Boolean) ? '이 기간엔 그래프로 그릴 수 있는 거래값이 없어요. 기간 단추에서 더 긴 기간을 눌러 보세요.' : '이 기간엔 거래가 없었어요. 기간 단추에서 더 긴 기간을 눌러 보세요.') : t.s.concat(t.j).some(v => v > 0) ? '이 기간에 그래프로 그릴 수 있는 시세가 한 달치뿐이라 추이 그래프를 그릴 수 없어요. 아래 거래 목록을 봐 주세요.' : '차트로 보여 드릴 거래가 없어요.',
      pre: pts ? SPARSE_PTS : opts.sparse ? SPARSE : '' };
    if (pts) { sp.noFill = true; opts = Object.assign({}, opts, { noFill: true }); }
    let gu = null;
    if (opts.gu && !opts.jr) { const a = M().sggLine(opts.gu.s, opts.gu.months, t.months, opts.gu.area); if (a.some(v => v > 0)) { gu = { name: opts.gu.name || '구', a, me: opts.gu.me || (pts ? '같은 면적이면 이 단지 실거래' : '') }; /* 드문 평형: 실거래 값과 구 전체 3개월 중간값을 같은 전용면적 금액(= 3.3㎡당 가격)으로 비교한다는 것을 말로 */ sp.lines.unshift({ a, c: GRAY, w: 1.8, dash: true }); } }
    if (opts.sub && !opts.jr && jr.some(v => v > 0)) sp.sub = { a: jr, c: '#0E7A4F', label: '전세가율' };
    if (opts.noFill) sp.noFill = true;
    if (opts.aria) sp.aria = opts.aria;
    const ref = refCut(t.months, opts.ref);
    if (ref) sp.ref = { n: ref, label: '참고' };
    if (opts.tip) sp.tip = opts.jr ? tipFn({ months: t.months, rows: [{ k: '전세가율', a: jr, c: '#0E7A4F', fmt: v => Math.round(v) + '%' }], noFill: opts.noFill }) : histTip(t, opts.cnt, gu, opts.noFill, ref ? opts.ref : '', pts, unk);
    return sp;
  }
  /** 구 전체 비교선 자료 {name, s, months, area}: price/h/{구}.json 의 sgg(전체 기간, 기준 달 hm)가 있으면 그것,
      없으면 index.json sgg[].s·months(최근 3년)로 대신. 값이 하나도 없으면 null */
  function guOf(h, sgg, ixMonths, area, name) {
    const m = M(), nm = name || (sgg && sgg.name) || '구';
    if (h && Array.isArray(h.sgg) && h.sgg.length > 1 && h.hm) {
      const mp = m.decodeSeries(h.sgg, h.hm);
      if (mp.size) {
        const ks = [...mp.keys()].sort(), to = h.to && h.to > ks[ks.length - 1] ? h.to : ks[ks.length - 1], months = [];
        for (let ym = ks[0]; ym <= to; ym = m.ymAdd(ym, 1)) months.push(ym);
        return { name: nm, s: months.map(ym => mp.get(ym) || 0), months, area };
      }
    }
    return sgg && sgg.s && sgg.s.some(v => v > 0) && ixMonths ? { name: nm, s: sgg.s, months: ixMonths, area } : null;
  }
  /** 구 전체 비교선 설명 한 줄. gu = histSpec opts.gu, shown = 보이는 첫 달(그보다 구 자료가 늦게 시작하면 시작 달 안내) */
  function guNote(gu, shown) {
    if (!gu || !gu.s || !gu.months || !gu.months.length) return '';
    const m = M(), k = gu.s.findIndex(v => v > 0), from = k >= 0 ? gu.months[k] : '';
    return `회색 점선 = ${gu.name} 안 모든 아파트의 3개월 실거래 3.3㎡당 가격 중간값 × 이 평형 전용 ${gu.area}㎡ ÷ 3.3058(같은 면적이면 ${gu.name} 아파트 시세가 얼마인지).${from && (!shown || shown < from) ? ` ${gu.name} 전체 자료는 ${m.ymKo(from)}부터 있어요.` : ''}`;
  }
  /* ---------- 예비 차트: 최근 3년 평당가(전체 기간 자료가 없을 때) — 같은 안내선·말풍선 ----------
     t = JDJ_MINE.trend 결과 {months, ppy, sgg, cnt}, opts = {name(구 이름), h, fs, sparse} */
  const ppyFmt = v => manK(v);
  function ppySpec(t, opts) {
    opts = opts || {};
    const nm = opts.name || '구', has = (t.sgg || []).some(v => v > 0), cnt = new Map();
    t.months.forEach((ym, i) => { if (t.cnt && i < t.cnt.length) cnt.set(ym, t.cnt[i] || 0); });
    const rows = [{ k: '이 단지 3.3㎡당 가격', sk: '이 단지', a: t.ppy, c: '#087F60', fmt: ppyFmt }];
    if (has) rows.push({ k: `${nm} 전체 3.3㎡당 가격`, sk: `${nm} 전체`, a: t.sgg, c: GRAY, fmt: ppyFmt });
    return { months: t.months, fs: opts.fs || 12.5, h: opts.h || 190, L: opts.L || 54, min: 1, pad: 0.12,
      lines: (has ? [{ a: t.sgg, c: GRAY, w: 2, dash: true }] : []).concat([{ a: t.ppy, c: '#087F60', w: 2.5 }]),
      fmtY: v => Math.round(v).toLocaleString(), aria: '월별 3.3㎡당 가격 추이(만 원)', empty: '이 기간에 거래가 없어요.', pre: opts.sparse ? SPARSE : '',
      tip: tipFn({ months: t.months, rows, cnt, vs: has ? { a: t.ppy, b: t.sgg } : null }) };
  }
  /** el 에 예비 평당가 차트 + 안내선 */
  function mountPpy(el, t, opts) { return mount(el, ppySpec(t, opts));
  }
  /** SVG 문자열만(예전 방식, 안내선 없음) */
  function histChart(t, W, opts) {
    const sp = histSpec(t, Object.assign({}, opts, { tip: false })), r = plot(sp, W);
    return (r.model ? sp.pre : '') + r.html;
  }
  /** el 에 전체 기간 차트 + 안내선(세로선·말풍선·전세가율 보조 그래프) */
  function mountHist(el, t, opts) { return mount(el, histSpec(t, Object.assign({ tip: true }, opts))); }
  /** 월별 막대(거래 건수 등) + 같은 안내선·작은 말풍선. o = {months, a, c, h, L, fs, k(말풍선 이름), unit('건'), aria} */
  function mountBars(el, o) {
    if (!el) return null;
    const m = M(), months = o.months || [], a = o.a || [], n = a.length, W = Math.max(280, Math.round(el.clientWidth || 600)), fs = o.fs || 13.5;
    const H = o.h || 160, L = o.L || 56, R = 12, T = 12, B = 26, mx = Math.max(1, ...a), st = Math.max(1, Math.ceil(mx / 3)), top = st * Math.ceil(mx / st);
    const y = v => T + (top - v) / top * (H - T - B), slot = (W - L - R) / Math.max(1, n), bw = Math.max(2, slot * 0.66), x = i => L + i * slot + slot / 2, c = o.c || '#9DB8FF', u = o.unit || '건';
    let grid = ''; for (let v = 0; v <= top; v += st) grid += `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="#E5E8EB"/><text x="${L - 6}" y="${(y(v) + 4).toFixed(1)}" font-size="${fs}" fill="#4E5968" text-anchor="end">${v}</text>`;
    const bars = a.map((v, i) => v > 0 ? `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${y(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${(y(0) - y(v)).toFixed(1)}" rx="2" fill="${c}"/>` : '').join('');
    const xl = m.xTicks(n, W - L - R, fs, x, months).map(t => `<text x="${t.x.toFixed(1)}" y="${H - 6}" font-size="${fs}" fill="#4E5968" text-anchor="${t.a}">${t.t}</text>`).join('');
    const over = `<g class="jhv-o" style="display:none" pointer-events="none"><line x1="0" x2="0" y1="${T - 4}" y2="${H - B}" stroke="#4E5968" stroke-opacity=".7" stroke-width="1" stroke-dasharray="3 3" shape-rendering="crispEdges"/><circle r="4.2" stroke="#fff" stroke-width="2" fill="#087F60"/></g>`;
    const aria = o.aria || '월별 거래 건수';
    el.innerHTML = `<div class="jhv" tabindex="0" role="group" aria-roledescription="차트" aria-label="${esc(aria + ' — 왼쪽·오른쪽 화살표 키로 달을 옮기며 값을 들을 수 있어요')}"><div class="jhv-rd" aria-hidden="true"></div>`
      + `<div class="jhv-in"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(aria)}">${grid}${bars}${xl}${over}</svg></div><div class="jhv-sr" aria-live="polite"></div></div>`;
    const k = o.k || '거래', tip = i => { const v = a[i] || 0, head = m.ymLabel(months[i]);
      return { head, rows: [{ k, c: '#087F60', v: v ? v + u : '거래 없음', none: !v }], extra: [], empty: !v, say: v ? `${head}, ${k} ${v}${u}` : `${head}, 거래가 없던 달이에요` }; };
    const md = { W, H, L, R, n, x, top: T, months, pts: [{ a, c: '#087F60', y, raw: true }], ix: vx => Math.floor((vx - L) / slot) };
    wire(el.querySelector('.jhv'), md, tip);
    return { model: md };
  }
  /** 기간 단추 HTML (data-hspan) */
  const spanBtns = (t, cur, cls) => `<div class="${cls || 'jps-seg'}" role="group" aria-label="기간">${M().histSpans(t).map(b => `<button type="button" data-hspan="${b.span}" class="${b.span === cur ? 'on' : ''}" aria-pressed="${b.span === cur}">${b.label}</button>`).join('')}</div>`;
  /** 차트 아래 자료 기간 문구: 수집 시작 달(cover)을 실제 값으로 */
  function histNote(hist, t) {
    const m = M(), a = hist && (hist.cover || hist.hm), b = hist && (hist.rcover || hist.rm);
    const mf = hist && /^\d{6}$/.test(String(hist.mf || '')) ? String(hist.mf) : '', first = (t && t.from) || a;
    const refY = mf.slice(4) === '01' ? `${mf.slice(0, 4)}년` : m.ymKo(mf);
    const ref = mf && first && String(first) < mf ? ` ${refY} 이전 시세는 지난 흐름을 보여 드리는 참고 기록이에요(그래프에서 회색 칸). 미래가치 점수는 ${m.ymKo(mf)} 이후 자료로만 계산해요.` : '';
    return `${a ? `매매 ${m.ymKo(a)}부터` : ''}${b ? ` · 전세 ${m.ymKo(b)}부터` : ''} 국토교통부 실거래 자료${t && t.from && a && t.from > a ? ` · 이 평형 첫 매매 시세 ${m.ymKo(t.from)}` : ''}. 각 달 값 = 그 달까지 3개월 실거래 3.3㎡당 가격 중간값 × 전용면적 ÷ 3.3058(전세는 월세 없는 순수 전세만). 거래가 없던 기간은 점선으로 이어 표시해요.${ref}`;
  }
  /** 최고가 요약 상자 HTML (역대·최근 1년). h = M().highs 결과 */
  function highsHtml(h, cls) {
    if (!h || !h.hi) return '';
    const m = M(), vs = v => v == null ? '' : Math.abs(v) < 0.0005 ? ' · 최근 시세와 같아요' : ` · 최근 시세는 이보다 <b class="${v < 0 ? 'dn' : 'up'}">${(Math.abs(v) * 100).toFixed(1)}% ${v < 0 ? '낮아요' : '높아요'}</b>`;
    const box = (k, x, extra) => x ? `<div><div class="k">${esc(k)}</div><div class="v">${m.won(x.amt)}</div><div class="d">${x.ymd ? m.ymdLabel(x.ymd) : m.ymLabel(x.at)} · 전용 ${x.area}㎡${vs(x.vs)}${extra ? '<br>' + esc(extra) : ''}</div></div>` : '';
    /* 역대 최고가가 최근 1년 안이면 같은 값이 두 번 나와요 → 한 칸으로(대표 12/6: 같은 내용 반복 금지) */
    const same = h.hi1 && h.hi1.amt === h.hi.amt && String(h.hi1.at) === String(h.hi.at);
    return `<div class="${cls || 'jps-hi'}">${box(same ? `${h.label} · 최근 1년 안` : h.label, h.hi, h.note)}${same ? '' : box('최근 1년 최고가', h.hi1)}</div>`;
  }

  /* ---------- 시트 ---------- */
  const CSS = `.jps-ov{position:fixed;inset:0;background:rgba(17,24,39,.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px}
.jps{background:#fff;color:#191F28;border-radius:20px;width:100%;max-width:560px;max-height:88vh;overflow:auto;-webkit-overflow-scrolling:touch;box-shadow:0 10px 40px rgba(0,0,0,.2);font-family:inherit;box-sizing:border-box}
.jps *{box-sizing:border-box}
.jps-h{position:sticky;top:0;background:#fff;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;padding:16px 18px 10px;border-bottom:1px solid #F2F4F6;z-index:1}
.jps-h b{font-size:18px;font-weight:900;line-height:1.35;word-break:keep-all}
.jps-h small{display:block;font-size:13.5px;color:#4E5968}
.jps-x{flex:none;font:inherit;font-size:22px;line-height:1;width:44px;height:44px;border:0;border-radius:12px;background:#F2F4F6;color:#3E4754;cursor:pointer}
.jps-b{padding:12px 18px 20px}
.jps-st{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:4px 0 8px}
.jps-st>div{background:#F2F4F6;border-radius:12px;padding:9px 10px;min-width:0}
.jps-st>div:first-child{background:var(--brand-soft,#E5F5EF)}
.jps-st .k{font-size:13px;color:#4E5968;font-weight:700}
.jps-st .v{font-size:17px;font-weight:900;letter-spacing:-.3px;word-break:keep-all}
.jps-st .d{font-size:12.5px;color:#4E5968}
.jps h4{font-size:16px;font-weight:900;margin:16px 0 6px}
.jps-lg{display:flex;gap:12px;flex-wrap:wrap;font-size:13px;color:#4E5968}
.jps-lg i{display:inline-block;width:16px;height:3px;background:var(--brand,#087F60);vertical-align:middle;margin-right:4px}
.jps-lg i.g{background:repeating-linear-gradient(90deg,#8B95A1 0 5px,transparent 5px 8px)}
.jps-tbl{overflow-x:auto}
.jps-pyh{font-size:15.5px;font-weight:800;color:#191F28}
.jps-tbl table{width:100%;border-collapse:collapse;font-size:14.5px}
.jps-tbl th{text-align:left;font-size:13px;color:#4E5968;font-weight:700;padding:7px 5px;border-bottom:2px solid #E5E8EB;white-space:nowrap}
.jps-tbl td{padding:8px 5px;border-bottom:1px solid #E5E8EB;font-variant-numeric:tabular-nums}
.jps-tbl .n{text-align:right;white-space:nowrap}
.jps-dt{white-space:nowrap}.jps-tbl td small{color:#6B7684;font-size:12.5px;font-weight:500}
@media(max-width:520px){.jps-yy{display:none}.jps-tbl table{font-size:14px}.jps-tbl th,.jps-tbl td{padding-left:4px;padding-right:4px}}
.jps-dir{font-size:12px;color:#8A6D17;font-weight:700}
.jps-new{display:inline-block;font-size:11px;font-weight:800;line-height:16px;padding:0 5px;border-radius:5px;background:#FDECEC;color:#C81E1E;vertical-align:1px;white-space:nowrap}
.jps-hi{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 8px}
.jps-hi>div{border:1px solid #E5E8EB;border-radius:12px;padding:9px 10px;min-width:0}
.jps-hi .k{font-size:13px;color:#4E5968;font-weight:700}.jps-hi .v{font-size:16.5px;font-weight:900;word-break:keep-all}.jps-hi .d{font-size:12.5px;color:#4E5968;line-height:1.5;overflow-wrap:anywhere}
.jps-hi .up{color:#C2410C}.jps-hi .dn{color:#1D63D8}
.jps-seg{display:inline-flex;gap:3px;background:#F2F4F6;border-radius:10px;padding:3px;flex-wrap:wrap}
.jps-seg button{font:inherit;font-size:13.5px;font-weight:700;border:0;background:transparent;color:#4E5968;min-height:44px;min-width:44px;padding:0 10px;border-radius:8px;cursor:pointer}
.jps-seg button.on{background:#fff;color:var(--brand-strong,#096F55);box-shadow:0 1px 3px rgba(0,0,0,.08)}
.jps-ch{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:16px 0 6px}.jps-ch h4{margin:0}
.jps-lg i.j{background:#14A06B}
.jps-past{margin-top:12px}.jps-past summary{cursor:pointer;font-weight:700;font-size:15px;min-height:44px;display:flex;align-items:center}
.jps-archips{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 6px}.jps-archips button{font:inherit;font-size:13.5px;min-height:36px;padding:4px 11px;border:1px solid #D1D6DB;border-radius:999px;background:#fff;color:#3E4754;cursor:pointer}.jps-archips button small{color:#5F6B7A;font-size:12px;margin-left:2px}.jps-archips button[aria-pressed="true"]{border-color:var(--brand,#087F60);color:var(--brand-strong,#096F55);font-weight:700;background:var(--brand-soft,#E5F5EF)}.jps-tbl tr.jps-arout{display:none}.jps-dirsw{display:inline-flex;align-items:center;gap:6px;font-size:13.5px;color:#4E5968;margin:2px 0 6px;min-height:32px;cursor:pointer}.jps-dirsw input{width:18px;height:18px;margin:0;accent-color:var(--brand,#087F60)}.jps-nodir .jps-dirrow{display:none}.jps-morebtn{font:inherit;font-size:14px;font-weight:700;width:100%;min-height:44px;margin-top:8px;border:1px solid #E5E8EB;border-radius:12px;background:#fff;color:#3E4754;cursor:pointer}
.jps-note{font-size:13px;color:#4E5968;line-height:1.6;margin:6px 0 0}
.jps-sp{margin:0 0 6px;padding:6px 10px;border-radius:8px;background:#FFF7E6;color:#8A5A00;font-weight:700}
.jps-loan{display:flex;align-items:center;justify-content:center;min-height:48px;margin-top:8px;border-radius:14px;background:var(--brand-soft,#E5F5EF);color:var(--brand-strong,#096F55)!important;font-weight:700;font-size:15.5px;text-decoration:none}
.jps-go{display:flex;align-items:center;justify-content:center;min-height:50px;margin-top:16px;border-radius:14px;background:var(--brand,#087F60);color:#fff!important;font-weight:700;font-size:16px;text-decoration:none}
.jps-load{padding:30px 0;text-align:center;color:#4E5968}
.jps-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 14px;border:1.5px solid var(--brand,#087F60);border-radius:12px;background:#fff;color:var(--brand-strong,#096F55)!important;font:inherit;font-size:14.5px;font-weight:700;line-height:1.2;cursor:pointer;white-space:nowrap;text-decoration:none;vertical-align:middle;box-sizing:border-box;max-width:100%}
.jps-btn:hover{background:var(--brand-soft,#E5F5EF)}.jps-btn:focus-visible{outline:3px solid var(--brand,#087F60);outline-offset:2px}.jps-btn svg{flex:none}
.jps-btn.sm{padding:0 10px;font-size:13.5px;min-height:44px}.jps-btn.blk{display:flex;width:100%;margin-top:8px}
.jhv{position:relative;outline:none;border-radius:10px}.jhv:focus-visible{box-shadow:0 0 0 3px var(--brand-line,#B8DDD0)}
.jhv-in{position:relative;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;cursor:crosshair}
.jhv-in svg{display:block}
.jhv-rd{border:1px solid #E5E8EB;border-radius:12px;padding:9px 12px;margin:0 0 6px;font-variant-numeric:tabular-nums;background:#fff}
.jhv-rd .d{font-size:12.5px;font-weight:700;color:#6B7684;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.jhv-rd .d small{font-weight:500;margin-left:6px}
.jhv-rd .t{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));column-gap:24px}
.jhv-rd .r{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:14px;line-height:1.6;min-width:0}
.jhv-rd .r span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#3E4754}
.jhv-rd .r b{font-weight:800;color:#191F28;white-space:nowrap}.jhv-rd .r.f b{font-weight:500;color:#6B7684}
.jhv-rd i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;vertical-align:0}.jhv-rd i.o{background:transparent}
.jhv-rd small{font-size:12px;font-weight:500;color:#8B95A1}
.jhv-rd .g{font-size:12.5px;color:#6B7684;margin-top:2px;display:flex;justify-content:space-between;gap:10px}.jhv-rd .g span:last-child{font-weight:700;color:var(--brand-strong,#096F55);text-align:right}
.jhv-rd .x{font-size:11.5px;color:#8B95A1;margin-top:1px}
.jhv-rd .d.e{font-size:14px;color:#4E5968;white-space:normal;margin:0}
.jps-jrc{border:1px solid #F3D19C;background:#FFF8EC;border-radius:14px;padding:10px 14px;margin:10px 0;font-size:14px;line-height:1.6;color:#3E4754}
.jps-jrc b{display:block;color:#8A5A00;font-size:15px}.jps-jrc b small{font-weight:500;color:#6B7684;font-size:12.5px}
.jps-jrc p{margin:4px 0 6px}
.jps-jrc a{display:inline-flex;align-items:center;min-height:44px;font-weight:700;color:var(--brand-strong,#096F55);text-decoration:none}
.jps-jrc.jrm{border-color:#D5DCE6;background:#F7F9FC}.jps-jrc.jrm b{color:#3E4754}
.jr-tag{display:inline-block;font-size:12.5px;font-weight:800;line-height:1.5;padding:0 7px;border-radius:999px;margin-left:4px;vertical-align:1px;white-space:nowrap}.jr-tag.hi{background:#FDECEC;color:#C81E1E}.jr-tag.mid{background:#F2F4F6;color:#3E4754}
.jhv.pin .jhv-rd{border-color:var(--brand-line,#B8DDD0)}
.jhv-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media print{.jps-btn{display:none!important}}
@media(max-width:400px){.jps-hi{grid-template-columns:1fr}}
@media(max-width:640px){.jps-ov{align-items:flex-end;padding:0}.jps{border-radius:20px 20px 0 0;max-width:none;max-height:90vh}.jps-st{grid-template-columns:1fr 1fr}.jps-st>div:first-child{grid-column:1/-1}}`;
  let ov = null, lastFocus = null, keyH = null, bodyOv = '', pushed = false, backing = false;
  /* 모바일 뒤로가기 = 시트만 닫기: 열 때 기록 한 칸(history state)을 쌓고, 닫을 때 그 칸을 되돌린다 */
  function pushState() {
    if (pushed || backing || !root.history || !history.pushState) return;
    try { history.pushState({ jps: 1 }, ''); pushed = true; } catch (e) {}
  }
  function closeDom() {
    if (!ov) return;
    ov.remove(); ov = null; document.body.style.overflow = bodyOv;
    if (keyH) { document.removeEventListener('keydown', keyH, true); keyH = null; }
    const f = lastFocus; lastFocus = null;
    if (f && f.focus && document.contains(f)) try { f.focus({ preventScroll: true }); } catch (e) {}
  }
  /** 시트 닫기(닫기 단추·바깥 누르기·Esc). 쌓아 둔 기록 칸도 함께 되돌린다 */
  function close() {
    if (!ov) return;
    closeDom();
    if (pushed) { pushed = false; backing = true; try { history.back(); } catch (e) { backing = false; } }
  }
  if (typeof addEventListener === 'function' && typeof document !== 'undefined') addEventListener('popstate', () => {
    if (backing) { backing = false; if (ov) pushState(); return; }   // 닫기 단추로 되돌린 칸 — 그사이 새 시트가 열렸으면 칸을 다시 쌓음
    if (ov) { pushed = false; closeDom(); }                          // 뒤로가기로 닫음
  });
  function shell(title, sub) {
    injectCss();
    closeDom();
    lastFocus = document.activeElement; bodyOv = document.body.style.overflow; document.body.style.overflow = 'hidden';
    ov = document.createElement('div'); ov.className = 'jps-ov';
    ov.innerHTML = `<div class="jps" role="dialog" aria-modal="true" aria-labelledby="jpsT"><div class="jps-h"><div><b id="jpsT">${esc(title)}</b><small>${esc(sub)}</small></div><button type="button" class="jps-x" aria-label="닫기">×</button></div><div class="jps-b"><div class="jps-load">시세를 불러오는 중이에요…</div></div></div>`;
    ov.addEventListener('click', e => {
      if (e.target === ov) return close();
      const a = e.target.closest && e.target.closest('a.jps-go');
      /* '내 집 시세에서 자세히 보기': 시트 기록 칸을 새 화면으로 바꿔 끼워, 그 화면에서 뒤로 가면 바로 원래 화면으로 */
      if (a && pushed && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button)) { e.preventDefault(); pushed = false; location.replace(a.href); }
    });
    ov.querySelector('.jps-x').onclick = close;
    keyH = e => { if (e.key === 'Escape' && ov && !(e.target && e.target.closest && e.target.closest('.jhv.pin'))) { e.stopPropagation(); e.stopImmediatePropagation(); close(); } };
    document.addEventListener('keydown', keyH, true);
    document.body.appendChild(ov);
    pushState();
    ov.querySelector('.jps-x').focus({ preventScroll: true });
    return ov.querySelector('.jps-b');
  }
  /** 시세 시트 열기. q = {sd, sgg, dong, apt, band, jibun?, at?(통계용 위치)} */
  async function open(q) {
    q = q || {};
    const box = shell(q.apt || '단지 시세', [q.dong, q.band].filter(Boolean).join(' · '));
    const mine = ov;
    try {
      const [ix, g] = await Promise.all([index(), loadSgg(q.sgg, q.sd)]);
      if (ov !== mine) return;
      const u = findUnit(g.units, q);
      if (!u) { box.innerHTML = '<p class="jps-note" style="font-size:15px">최근 3년 동안 이 단지·평형의 거래 기록을 찾지 못했어요.</p>'; return; }
      box.innerHTML = body(u, ix, q, g);
      const sgg = ix.sgg && ix.sgg[u[0]], pc = box.querySelector('.jps-pc');
      if (pc) mountPpy(pc, M().trend(u, sgg, ix.months, 36), { name: sgg && sgg.name, sparse: M().isSparse(u[6]) });
      mine.querySelector('#jpsT').textContent = u[2];
      wireMore(box);
      /* 전체 기간 시세(price/h)가 있으면 차트를 매매·전세 두 선 + 기간 단추로 바꾼다. 없으면 최근 3년 차트 그대로 */
      loadHist(g).then(h => {
        const t = histOf(g, h, u), sec = box.querySelector('.jps-hsec');
        if (ov !== mine || !t || !sec) return;
        const pw = box.querySelector('.jps-pastw'); if (pw) pw.innerHTML = pastYearsHtml(t, ix.months[0]);
        let span = 36;
        const cnt = cntMap(u, ix.months), gu = guOf(h, sgg, ix.months, u[4]);
        const draw = () => {
          const w = M().histWindow(t, span), W = Math.min(520, (sec.clientWidth || 480)), sps = M().isSparse(t.s);
          sec.innerHTML = `<div class="jps-ch"><h4>가격 추이 (매매·전세)</h4>${spanBtns(t, span)}</div><div class="jps-hc" style="max-width:${W}px"></div>
            <div class="jps-lg"><span><i></i>${sps ? '매매 실거래(점)' : '매매 시세'}</span>${t.j.some(v => v > 0) ? '<span><i class="j"></i>전세 시세</span>' : ''}${gu ? `<span><i class="g"></i>${esc(gu.name)} 아파트 같은 면적 환산</span>` : ''}<span>${esc(u[3])} · 전용 ${u[4]}㎡ 환산</span>${w.jr.some(v => v > 0) ? '<span>아래 띠 = 전세가율(점선 = 평균)</span>' : ''}</div>
            ${gu ? `<p class="jps-note">${esc(guNote(gu, w.months[0]))}</p>` : ''}<p class="jps-note">${esc(histNote(g.hist, t))}</p>`;
          mountHist(sec.querySelector('.jps-hc'), w, { sparse: sps, deals: sps ? M().dealSeries(t, u, ix.months).slice(-w.months.length) : null, sub: true, cnt, gu, ref: g.hist && g.hist.mf });
          sec.querySelectorAll('[data-hspan]').forEach(b => b.onclick = () => { span = +b.dataset.hspan; draw(); });
        };
        draw();
      });
      if (root.jdjStat) try { root.jdjStat('feature_use', { feature: 'price_sheet', spot: q.at || '' }); } catch (e) {}
    } catch (e) {
      if (ov === mine) box.innerHTML = '<p class="jps-note" style="font-size:15px">시세 자료를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.</p>';
    }
  }
  function injectCss() {
    if (typeof document === 'undefined' || document.getElementById('jps-css')) return;
    const st = document.createElement('style'); st.id = 'jps-css'; st.textContent = CSS; (document.head || document.documentElement).appendChild(st);
  }
  const ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 6-7"/></svg>';
  /** '시세 흐름 보기' 단추 HTML. q = open() 과 같은 값, at = 통계용 위치 이름, opts.cls = 'sm'·'blk' 등 */
  function btn(q, at, opts) {
    opts = opts || {};
    const d = { sd: q.sd || '', sgg: q.sgg || '', dong: q.dong || '', apt: q.apt || '', band: q.band || '' };
    if (q.jibun) d.jibun = String(q.jibun);
    const lbl = opts.label || '시세 흐름 보기';
    return `<button type="button" class="jps-btn${opts.cls ? ' ' + opts.cls : ''}" data-jps="${esc(JSON.stringify(d))}" data-jps-at="${esc(at || '')}" aria-label="${esc((q.apt || '') + ' ' + (q.band || '') + ' ' + lbl)}">${ICON}<span>${esc(lbl)}</span></button>`;
  }
  /* 어느 화면이든 data-jps 단추를 누르면 시트를 연다(카드 자체의 클릭 동작보다 먼저) */
  if (typeof document !== 'undefined' && document.addEventListener) {
    injectCss();
    document.addEventListener('click', e => {
      const b = e.target && e.target.closest && e.target.closest('[data-jps]'); if (!b) return;
      e.preventDefault(); e.stopPropagation();
      let q = null; try { q = JSON.parse(b.getAttribute('data-jps')); } catch (x) {}
      if (q) open(Object.assign(q, { at: b.getAttribute('data-jps-at') || '' }));
    }, true);
  }
  function body(u, ix, q, g) {
    const isPrice = !!(g && g.price);
    const m = M(), months = ix.months, sm = m.bandSummary(u, months, g && g.units), last0 = m.lastDeal(u, months), last = last0 && last0.real ? last0 : null, few = m.isFew(u);
    const pct = c => c ? `<span style="color:${c.pct > 0.0005 ? '#C2410C' : c.pct < -0.0005 ? '#1D63D8' : 'inherit'}">${m.pctTxt(c.pct)}</span>` : '<span style="font-size:13px;font-weight:600;color:#6B7684">비교 거래 없음</span>';
    let k = '최근 시세', v = sm.price ? m.won(sm.price) : '-', d = sm.basis;
    if (sm.price) { /* 대표값(내 집·지도와 같은 값) — 거래가 적으면 basis 에 참고용이라고 적힘 */ }
    else if (few && last) { k = '최근 거래'; v = m.won(last.price); d = `${m.monthDays(u, last.at)} 거래${last.n > 1 ? ` ${last.n}건` : ''} · 최근 3년 ${u[5]}건`; }
    else if (!sm.price && last) { k = '마지막 실거래'; v = m.won(last.price); d = `${m.monthDays(u, last.at)} 거래 · 그 뒤 거래 없음`; }
    const sgg = ix.sgg && ix.sgg[u[0]], link = `${MINE}?sd=${encodeURIComponent(q.sd || '')}&d=${encodeURIComponent([u[0], u[1], u[8], u[2]].join('|'))}&b=${encodeURIComponent(u[3])}`;
    return `<div class="jps-st"><div><div class="k">${k} · ${esc(u[3])}</div><div class="v">${v}</div><div class="d">${esc(d)}</div></div>
      <div><div class="k">1년 변동</div><div class="v">${pct(sm.ch1)}</div><div class="d">3.3㎡당 가격 기준</div></div>
      <div><div class="k">3년 변동</div><div class="v">${pct(sm.ch3)}</div><div class="d">3.3㎡당 가격 기준</div></div></div>
    ${highsHtml(m.highs(u, g && g.hist, sm.price || (last ? last.price : 0)))}
    ${!m.hasScore(u) ? `<p class="jps-note">최근 3년 거래 ${u[5]}건 기준이에요. 거래가 적어 한두 건 가격에 따라 시세가 크게 달라질 수 있어요.</p>` : ''}
    <div class="jps-hsec"><h4>가격 추이 (3.3㎡당 가격, 최근 3년)</h4>
    <div class="jps-pc"></div>
    <div class="jps-lg"><span><i></i>이 단지 ${esc(u[3])}</span><span><i class="g"></i>${esc((sgg && sgg.name) || '')} 아파트 전체</span></div>
    <p class="jps-note">단위: 3.3㎡당 만 원 · 각 달 값 = 그 달까지 3개월 실거래 3.3㎡당 가격 중간값. 거래가 없던 기간은 점선으로 이어 표시해요.</p></div>
    <h4>${isPrice ? '최근 실거래' : '월별 실거래 요약'}</h4>
    ${tradesHtml(u, months, { show: 10 })}
    <div class="jps-pastw"></div>
    <a class="jps-go" href="${esc(link)}">내 집 시세에서 자세히 보기 →</a>
    ${(sm.price || (last && last.price)) ? `<a class="jps-loan" href="${esc(loanHref({ src: 'sheet', price: sm.price || last.price, code: u[0], apt: u[2], band: u[3], area: u[4] }))}" data-track="sheet_to_loan">이 집 대출 한도 계산하기 →</a>` : ''}`;
  }

  /* ---------- 전세가율 주의 칩(아파트·오피스텔 공용) ----------
     기준은 전월세 화면(assets/rent-core.js JDJ_RENT.HUG.ratio)과 같은 HUG 전세보증금반환보증 가입 기준 90% — 공식으로 확인한 기준이 이것 하나라서 이 값만 써요.
     문구는 전세 계약 체크리스트(jeonse/checklist/) 1번 항목 '왜 중요해요?'와 전월세 화면 위험 안내 그대로. r = 0~1, at = 연월, href = 체크리스트 주소 */
  const jrLimit = () => (root.JDJ_RENT && root.JDJ_RENT.HUG && root.JDJ_RENT.HUG.ratio) || 0.9;
  function jrChip(r, at, href) {
    if (!(r >= jrLimit())) return '';
    const pct = Math.round(r * 100), lim = Math.round(jrLimit() * 100);
    return `<div class="jps-jrc" role="note"><b>전세가율 ${pct}%${at ? ` <small>(${esc(M().ymLabel(at))} 기준)</small>` : ''} · 전셋값이 집값에 가까워요</b>`
      + `<p>전셋값이 집값에 가까우면 집값이 조금만 내려도 집을 팔아 보증금을 다 돌려받기 어려울 수 있어요(깡통전세). 주택도시보증공사(HUG) 전세보증금반환보증은 보증금과 선순위채권(근저당 등)을 더한 금액이 주택가격의 ${lim}% 이내여야 가입할 수 있어요. 이 값은 실거래 시세로 계산한 것이라, 실제 계약하는 집의 가격·근저당은 따로 확인해야 해요.</p>`
      + `<a href="${esc(href || '../jeonse/checklist/')}" data-track="jr_chip_to_checklist">전세 계약 전 체크리스트 보기 →</a></div>`;
  }
  const API = { RECX, PTO, recLoad, withRecent, sggLast, endAll, bandRecent, bandRep, REP_MIN, rangeTxt, GAP_BANDS, gapBandOf, gapFlat, rentList, rentPick, emptyIn, gapCalc, gapRecent, gapBands, gapBldg, gapPick, gapSay, gapRows, gapPanel, jrCalc, jrRecent, jrSay, JR_MIN, unitStats, SUPX, supAt, supLoad, rentIdentity, rentRows, rentTableHtml, renewTxt, rentHref, rentQPath, jrChip, jrLimit, niceTicks, eokAxis, open, close, btn, loanHref, loadSgg, loadHist, histOf, scoreUnits, findUnit, tradesHtml, pastYearsHtml, wireMore, miniChart, histChart, histNote, linePaths, mountBars, SPARSE, SPARSE_PTS, GAP_MIN, highsHtml, spanBtns, baseName, plot, mount, tipFn, histTip, histSpec, refCut, mountHist, cntMap, eok, guOf, guNote, ppySpec, mountPpy };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_PRICE = API;
})(typeof self !== 'undefined' ? self : this);
