/* 개별 부동산 조회 한 곳(대표 2026-12-26 05:20·05:28 — "전국 모든 부동산을 개별 지번과 도로명주소로 검색", "입력형 검색·지도·AI 검색이 같은 데이터")
   입력: 지번('○○동 123-4'·'○○면 ○○리 산 12')·도로명('○○로 12')·지도에서 누른 자리({ xy: [경도, 위도] })
   → 필지·건물 식별(서버 landAddr full=1: 카카오 주소 검색·좌표 → 필지 고유번호 → 건축HUB 건축물대장·공시 자료)
   → 상세 묶음 하나: 주소·공적 정보(대장·토지특성·공시지가 연도별·토지이용계획·건폐율·용적률) · 이 건물 확정 실거래 · 이 동네 같은 종류 거래 · 추정 · 주변 교통·개발 계획.
   쓰는 곳: 필지 상세 화면(parcel/ — 입력형 검색·지도 누르기·길잡이가 모두 여기로) · 내 비서 parcel_info(asst-parcel.js build — 같은 서버 조회·같은 비교 거래·같은 추정)
   ★ 확정 실거래와 추정 구분(대표 12/26 05:20 3번·05:28):
     · '이 건물 실거래' = 국토교통부가 지번을 공개하는 종류(아파트·오피스텔·연립·다세대·구분상가)에서 시·군·구 + 읍·면·동(리) + 지번이 정확히 같은 거래만.
     · 통건물·단독·다가구·공장·창고·토지 거래는 국토교통부가 지번을 가려 공개 → 이 필지 거래로 붙이지 않고 '이 동네 같은 종류 거래(주변 실거래)'로 따로. 가린 지번을 되살리지 않음.
   개인정보: 사용자가 적은 주소는 조회에만 — 저장·기록·주소창 없음. 소유자 등 개인 정보는 다루지 않음.
   브라우저 window.JDJ_PROP · node require(시험 tools/prop-core-test.js) */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const AP = () => root.JDJ_APARCEL || req('./asst-parcel.js');
  const API0 = () => (root.JDJ_AGENTS && root.JDJ_AGENTS.api) || 'https://script.google.com/macros/s/AKfycbyFwqwleAfwHoVSfWHyFVnszvc0fCjsG-WcEVkxRqUz_FmmL4bL-RymfPc3Eh_aNcrRpQ/exec';
  const WK = () => String((root.JDJ_SITE && root.JDJ_SITE.AI_WORKER_URL) || 'https://jipyebo-ai.chrisjangdaejang.workers.dev').replace(/\/+$/, '');
  const PY = 3.305785;
  const med = a => { const b = a.filter(x => Number.isFinite(x)).sort((x, y) => x - y), k = b.length >> 1; return !b.length ? null : b.length % 2 ? b[k] : (b[k - 1] + b[k]) / 2; };
  const SIDO_RX = /^(전남광주통합특별시|[가-힣]+특별시|[가-힣]+광역시|[가-힣]+특별자치시|[가-힣]+특별자치도|[가-힣]+도)\s+/;

  /* ---------- 1. 입력 알아보기 ---------- */
  /** '@xy:127.1,37.5'·{xy} → 좌표 · 그 밖에는 asst-parcel parse(지번·도로명) */
  function parseQ(q) {
    if (q && typeof q === 'object' && Array.isArray(q.xy)) return okXY(q.xy) ? { xy: q.xy.map(Number), kind: 'xy' } : null;
    const s = String(q || '').trim();
    const m = /^@xy:\s*(\d{3}\.\d+)\s*,\s*(\d{2}\.\d+)$/.exec(s);
    if (m) return okXY([+m[1], +m[2]]) ? { xy: [+m[1], +m[2]], kind: 'xy' } : null;
    const A = AP(); const p = A && A.parse(s);
    return p ? { addr: p.addr, kind: p.kind } : null;
  }
  const okXY = xy => Array.isArray(xy) && xy.length >= 2 && +xy[0] > 124 && +xy[0] < 132 && +xy[1] > 32 && +xy[1] < 39.5;

  /** 필지 고유번호(19자리) → { bjd, sgg, san, bun, ji, jibun:'산12-3' } */
  function pnuParts(pnu) {
    const p = String(pnu || ''); if (!/^\d{19}$/.test(p)) return null;
    const san = p[10] === '2', bun = +p.slice(11, 15), ji = +p.slice(15, 19);
    return { bjd: p.slice(0, 10), sgg: p.slice(0, 5), san, bun, ji, jibun: (san ? '산' : '') + bun + (ji ? '-' + ji : '') };
  }
  const normJ = j => { const m = /(산\s*)?(\d{1,5})(?:\s*-\s*(\d{1,4}))?/.exec(String(j || '')); return m ? (m[1] ? '산' : '') + (+m[2]) + (m[3] && +m[3] ? '-' + (+m[3]) : '') : ''; };
  /** 공개 자료의 동 칸('역삼동'·'가평읍 달전리') ↔ 이 필지(읍·면·동 emd, 리 ri) */
  function dongOk(d, emd, ri) {
    const w = String(d || '').trim().split(/\s+/), last = w[w.length - 1] || '';
    if (ri) return last === ri && (w.length < 2 || !emd || w[0] === emd);
    return !!emd && last === emd;
  }

  /* ---------- 2. 서버 조회 ---------- */
  async function serverGet(P, E) {
    if (P.xy) {
      if (E && typeof E.landXY === 'function') return E.landXY(P.xy);
      if (typeof fetch !== 'function' || typeof window === 'undefined') return null;
      const r = await fetch(API0() + '?action=landAddr&full=1&xy=' + (+P.xy[0]).toFixed(6) + ',' + (+P.xy[1]).toFixed(6)).catch(() => null);
      return r && r.ok ? r.json().catch(() => null) : null;
    }
    return AP().lookup(P.addr, E);
  }
  /** 필지 경계(연속지적도 — 새 서버 /vw/bound, 브이월드 키가 들어간 뒤부터) */
  async function bound(pnu, E) {
    if (E && typeof E.vwBound === 'function') return E.vwBound(pnu);
    if (typeof fetch !== 'function' || typeof window === 'undefined' || !/^\d{19}$/.test(String(pnu || ''))) return null;
    const u = WK(); if (!/^https:\/\/[a-z0-9.-]+\.workers\.dev$/.test(u)) return null;
    const ac = typeof AbortController === 'function' ? new AbortController() : null, tm = ac ? setTimeout(() => ac.abort(), 7000) : 0;
    try { const r = await fetch(u + '/vw/bound?pnu=' + pnu, ac ? { signal: ac.signal } : {}); return r.ok ? await r.json() : null; } catch (e) { return null; } finally { if (tm) clearTimeout(tm); }
  }

  /* ---------- 3. 이 건물 확정 실거래(지번 공개 종류만) ---------- */
  /* 공개 자료(jangdaejang-data): villa b[].tr 매매 [계약일, 금액, 전용, 대지권, 층, …] · rent/v·rent/o·rent units[10] 전월세 [계약일, 전용, 층, 보증금, 월세, 0 신규·1 갱신, …]
     offi units t 매매 [계약일, 전용, 층, 금액, ·, 표시] · wr 전월세 · comm units t 구분상가 매매 [계약일, 전용, 층, 금액, ·, 표시(1 직거래·2 지분)] */
  async function exactTrades(E, code, emd, ri, jib) {
    if (!E || !E.loadNR || !/^\d{5}$/.test(String(code || '')) || !jib) return null;
    const load = f => Promise.resolve(E.loadNR(f, code)).catch(() => null);
    const [VB, RV, RO, RA, OF, CM] = await Promise.all(['villa', 'rent/v', 'rent/o', 'rent', 'offi', 'comm'].map(load));
    const hit = (d, j) => dongOk(d, emd, ri) && normJ(j) === jib;
    const rows = [], names = {}, kinds = {};
    const nm = (n, k) => { const x = String(n || '').replace(/\(\s*(산\s*)?\d+(-\d+)?\s*\)$/, '').trim(); if (x && !/^(산\s*)?\d+(-\d+)?$/.test(x)) names[x] = (names[x] || 0) + 1; kinds[k] = 1; };
    const S = (t, x) => rows.push(Object.assign({ kind: t }, x));
    if (VB && Array.isArray(VB.b)) VB.b.forEach(v => { if (!v || !hit(v.d, v.j)) return; nm(v.n, '연립·다세대'); (v.tr || []).forEach(t => { if (Array.isArray(t) && +t[1] > 0) S('연립·다세대', { deal: '매매', date: String(t[0]), amt: +t[1], area: +t[2] || null, floor: t[4] != null && t[4] !== '' ? String(t[4]) : '' }); }); });
    const rent = (doc, k) => { if (!doc || !Array.isArray(doc.units)) return; doc.units.forEach(u => { if (!Array.isArray(u) || !hit(u[0], u[3])) return; nm(u[1], k);
      (Array.isArray(u[10]) ? u[10] : []).forEach(c => { if (!Array.isArray(c) || !(+c[3] > 0)) return; S(k, { deal: +c[4] > 0 ? '월세' : '전세', date: String(c[0]), dep: +c[3], rent: +c[4] || 0, area: +c[1] || null, floor: c[2] != null ? String(c[2]) : '', renew: +c[5] === 1 }); }); }); };
    rent(RV, '연립·다세대'); rent(RO, '오피스텔'); rent(RA, '아파트');
    if (OF && Array.isArray(OF.units)) OF.units.forEach(u => { if (!u || !hit(u.d, u.j)) return; nm(u.n, '오피스텔');
      (u.t || []).forEach(t => { if (Array.isArray(t) && +t[3] > 0) S('오피스텔', { deal: '매매', date: String(t[0]), amt: +t[3], area: +t[1] || null, floor: t[2] != null ? String(t[2]) : '' }); }); });
    if (CM && Array.isArray(CM.units)) CM.units.forEach(u => { if (!u || !hit(u.d, u.j)) return; kinds['구분상가·사무실'] = 1;
      (u.t || []).forEach(t => { if (Array.isArray(t) && +t[3] > 0) S('구분상가·사무실', { deal: '매매', date: String(t[0]), amt: +t[3], area: +t[1] || null, floor: t[2] != null ? String(t[2]) : '', direct: !!(+t[5] & 1), share: !!(+t[5] & 2), use: u.u || '' }); }); });
    /* 같은 거래가 두 자료에 겹치면(오피스텔 전월세가 rent/o 와 offi wr 둘 다) 한 줄로 */
    const seen = new Set(), out = [];
    rows.sort((a, b) => b.date.localeCompare(a.date)).forEach(r => { const k = [r.deal, r.date, r.amt || r.dep, r.rent || 0, r.area, r.floor].join('|'); if (!seen.has(k)) { seen.add(k); out.push(r); } });
    const name = Object.keys(names).sort((a, b) => names[b] - names[a])[0] || '';
    return { rows: out, name, kinds: Object.keys(kinds), to: String((RV && RV.to) || (RA && RA.to) || (OF && OF.to) || (CM && CM.to) || '') };
  }

  /** 확정 매매 → 연도별 3.3㎡당 가운데값(그래프) */
  function saleTrend(rows) {
    const g = {};
    (rows || []).filter(r => r.deal === '매매' && r.amt > 0 && r.area > 0 && !r.share).forEach(r => { const y = r.date.slice(0, 4); (g[y] = g[y] || []).push(r.amt * PY / r.area); });
    return Object.keys(g).sort().map(y => [y, g[y].length, Math.round(med(g[y]))]);
  }

  /* ---------- 4. 주변 교통·개발 계획(집예보 미래 계획 자료 — 좌표가 있을 때만) ---------- */
  function nearPlans(D, xy) {
    const FC = root.JDJ_FUT_CORE || req('./future-core.js');
    if (!FC || !D || !okXY(xy)) return null;
    const n = FC.near(D, xy);
    let st = null;   // 가까운 운행 중 역(직선거리)
    (D.lines || []).forEach(L => (L.stations || []).forEach(s => { if (!s.xy || !(s.st === 'open' || L.stage === 'open')) return; const dm = hav(xy, s.xy); if (!st || dm < st.dm) st = { n: s.n, line: L.name, dm }; }));
    return { station: st && st.dm <= 3000 ? Object.assign(st, { walk: FC.walkMin(st.dm) }) : null,
      lines: n.lines.map(x => ({ name: x.L.name, stage: FC.stageKo(D, x.L), st: x.st ? x.st.n : '', dm: x.dm, walk: x.walk, due: x.L.due ? x.L.due.say : '' })),
      areas: n.areas.map(x => ({ name: x.A.name, kind: x.A.kind || '', stage: FC.stageKo(D, x.A), dm: x.dm })), checked: D.checked || '' };
  }
  function hav(a, b) { const t = x => x * Math.PI / 180, dLa = t(b[1] - a[1]), dLo = t(b[0] - a[0]); const h = Math.sin(dLa / 2) ** 2 + Math.cos(t(a[1])) * Math.cos(t(b[1])) * Math.sin(dLo / 2) ** 2; return Math.round(2 * 6371000 * Math.asin(Math.sqrt(h))); }

  /* ---------- 5. 한 번에 ---------- */
  /** q(지번·도로명 글 또는 {xy}) → 상세 묶음. E: loadNR(공개 자료) · ixP · today · landAddrFull/landXY/vwLand/vwBound(시험) · future(미래 계획 자료 D) */
  async function get(q, E) {
    E = E || {};
    const P = parseQ(q); if (!P) return { ok: false, why: 'parse' };
    let j0 = null; try { j0 = await serverGet(P, E); } catch (e) { j0 = null; }
    if (!j0) return { ok: false, why: 'down' };
    if (!j0.ok) return { ok: false, why: j0.err === 'nolot' ? 'nolot' : j0.err === 'notfound' || j0.err === 'addr' ? 'notfound' : 'down', label: j0.label || '' };
    const A = AP(), E2 = Object.assign({}, E, { landAddrFull: async () => j0 });
    const label = String(j0.label || P.addr || '');
    let B = null; try { B = await A.build(label + ' 시세', E2); } catch (e) { B = null; }
    const j = (B && B.j) || j0, pp = pnuParts(j.pnu), sgg = (pp && pp.sgg) || j.sgg || '';
    const out = { ok: true, label: label.replace(SIDO_RX, ''), full: label, road: String(j.road || '').replace(SIDO_RX, ''), pnu: pp ? j.pnu : '', jibun: pp ? pp.jibun : '', sgg, emd: j.emd || '', ri: j.ri || '',
      xy: okXY(j.xy) ? j.xy : (P.xy || null), asOf: j.asOf || '', many: !!j.many };
    /* 공적 정보 */
    const bx = j.bx || {}, b = bx.main || j.bld || null, f = j.feat || {};
    out.bld = b ? { name: (bx.apt && bx.apt.name) || b.name || '', use: b.use || '', useEtc: b.useEtc || '', struct: b.struct || '', area: +bx.tot || +b.area || null, plat: +bx.plat || +b.plat || null, arch: +b.arch || null,
      bc: +b.bc || null, vl: +b.vl || null, year: b.year || null, day: b.day || '', floors: b.floors || null, under: b.under || null, park: +bx.park || null, hh: +bx.hh || null, n: +bx.n || 1,
      dongs: (bx.dongs || []).filter(d => d && d[2] > 0), floorUse: (bx.floors || []).slice(0, 12), zones: (bx.zones || []).map(z => z[0]) } : null;
    out.land = (f.area || f.jimok || f.zone || f.lp) ? { area: +f.area || null, jimok: f.jimok || '', zone: f.zone || '', use: f.use || '', road: f.road || '', shape: f.shape || '', height: f.height || '', year: f.year || '' } : null;
    out.atch = (bx.atch || []).map(a => ({ jibun: (a.san ? '산' : '') + a.bun + (a.ji ? '-' + a.ji : ''), area: +a.area || null, jimok: a.jimok || '' }));
    out.lp = (j.price || []).filter(x => x && +x[1] > 0).map(x => [String(x[0]), +x[1]]);
    out.rules = (j.rules || []).map(x => ({ name: x[0], how: x[1] || '' }));
    if (!out.land && !out.lp.length && out.bld && out.bld.zones.length) out.zoneFromBld = out.bld.zones.find(z => /지역$/.test(z) && !/지구|구역/.test(z)) || '';
    out.stdval = j.stdval && +j.stdval.total > 0 ? { total: Math.round(j.stdval.total / 10000), year: j.stdval.year, assumed: !!j.stdval.locAssumed } : null;
    /* 종류 */
    const kindAP = A.kindOf(j);
    const useAll = b ? String(b.use + ' ' + (b.useEtc || '')) : '';
    out.kind = kindAP === 'bldg' && /오피스텔/.test(useAll) ? 'offi' : kindAP;
    /* 이 건물 확정 실거래 */
    const ex = pp ? await exactTrades(E, sgg, out.emd, out.ri, pp.jibun).catch(() => null) : null;
    out.exact = ex && ex.rows.length ? ex : null;
    if (out.exact && !(out.bld && out.bld.name) && ex.name) out.name = ex.name;
    else out.name = out.bld ? out.bld.name : '';
    out.trend = out.exact ? saleTrend(out.exact.rows) : [];
    if (out.exact) { const ks = out.exact.kinds; out.kind = ks.indexOf('아파트') >= 0 ? 'apt' : ks.indexOf('오피스텔') >= 0 ? 'offi' : ks.indexOf('연립·다세대') >= 0 ? 'villa' : out.kind === 'bldg' ? 'store' : out.kind; }
    /* 아파트 단지는 단지 화면이 더 정확(같은 평형) — 이어 볼 질문 */
    out.danjiAsk = B && B.rewrite ? B.rewrite : '';
    /* 이 동네 같은 종류 거래(지번 가린 종류 — 이 필지 거래 아님)·추정: 집합 건물(아파트·빌라·오피스텔·구분상가)에는 통건물 비교·추정을 붙이지 않음 */
    const unitBld = out.kind === 'apt' || out.kind === 'villa' || out.kind === 'offi' || !!out.exact;   // 지번이 공개되는 거래가 이 지번에 있으면 집합 건물(한 칸씩 사고파는 건물)
    out.area = null; out.est = null; out.yield = null;
    if (B && B.msgs && !unitBld) {
      const T = (B.msgs[0].hy.tradeTables || []).slice(1);   // [0] 은 필지·건물 정보 표(위 칸들로 따로 보여 줌)
      out.area = T.filter(t => !/추정|참고 범위|임대료/.test(t.cap)).map(t => ({ cap: t.cap, head: t.head, rows: t.rows, note: t.note || '' }));
      const et = T.find(t => /추정|참고 범위/.test(t.cap) && !/임대료/.test(t.cap)); if (et && B.est) out.est = { cap: et.cap, rows: et.rows, mid: B.est.mid, lo: B.est.lo, hi: B.est.hi };
      const yt = T.find(t => /임대료/.test(t.cap)); if (yt) out.yield = { cap: yt.cap, head: yt.head, rows: yt.rows };
      out.summary = String(B.msgs[0].hy.t || '').split(/\n{2,}/)[0] || '';
      out.areaLink = (B.msgs[0].hy.links || []).find(l => l && !/^https?:/.test(l.href)) || null;
    }
    out.areaKind = unitBld ? '' : ({ bldg: '상업·업무용 건물(통건물)', house: '단독·다가구', indu: '공장·창고', land: '토지' })[kindAP] || '';
    out.src = (B && B.msgs ? B.msgs[0].hy.src : []).concat(out.exact ? [{ t: '국토교통부 실거래가(지번 공개 — 이 건물)' }] : []);
    out.official = A.officialLinks(out.pnu);
    /* 주변 교통·개발 */
    const FD = E.future && (E.future.D || (E.future.load ? await Promise.resolve(E.future.load()).catch(() => null) : null));
    out.near = out.xy ? nearPlans(FD, out.xy) : null;
    return out;
  }

  /** 상세 묶음 → AI·다른 화면에 넘길 짧은 근거(지번·도로명 번호 없음 — asst-parcel 의 AI 근거 규칙과 같게) */
  function brief(o) {
    if (!o || !o.ok) return null;
    const ex = o.exact ? o.exact.rows : [];
    return { 지역: String(o.label || '').replace(/\s*(산\s*)?\d.*$/, '') + '(번지 가림)', 종류: o.kind, 건물: o.bld ? { 주용도: o.bld.use, 연면적: o.bld.area, 대지: o.bld.plat, 건폐율: o.bld.bc, 용적률: o.bld.vl, 사용승인: o.bld.year, 층: o.bld.floors } : null,
      이_건물_확정_실거래: ex.slice(0, 8).map(r => ({ 구분: r.deal, 계약일: r.date, 금액: r.amt || null, 보증금: r.dep || null, 월세: r.rent || null, 전용: r.area })),
      공시지가: o.lp.slice(-5), 주의: '통건물·단독·공장·토지의 주변 거래는 이 필지 거래가 아님(국토교통부가 지번을 가림)' };
  }

  const API = { parseQ, pnuParts, normJ, dongOk, exactTrades, saleTrend, nearPlans, bound, get, brief };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_PROP = API;
})(typeof window !== 'undefined' ? window : globalThis);
