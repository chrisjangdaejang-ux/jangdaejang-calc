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
  /** 필지 경계(연속지적도): ① 사용자 브라우저가 브이월드에 직접(asst-parcel vwBoundDirect — 12/26 09:18) → ② 새 서버 /vw/bound → 둘 다 없으면 null(화면은 칸 숨김) */
  async function bound(pnu, E) {
    if (!/^\d{19}$/.test(String(pnu || ''))) return null;
    const A = AP(); let d = null;
    try { d = A && A.vwBoundDirect ? await A.vwBoundDirect(pnu, E) : null; } catch (e) { d = null; }
    if (d && d.ok) return d;
    if (E && typeof E.vwBound === 'function') return E.vwBound(pnu);
    if (typeof fetch !== 'function' || typeof window === 'undefined') return null;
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
    const S = (t, x) => rows.push(Object.assign({ kind: t, loc: 'exact' }, x));   // loc: exact 국토교통부가 지번을 공개한 거래(이 지번과 같음)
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

  /* ---------- 3-2. 위치가 확인된 거래(실거래 위치 확인율 연구 담당이 채우는 자리 — 대표 12/26 06:17) ----------
     지번이 가려진 거래(통건물·단독·공장·토지) 중 '정당하게 확보한 공적 자료'로 거래 대상 필지가 확인된 것만 공개 자료 txloc/{구}.json 에 넣으면
     이 모듈이 자동으로 '이 건물 실거래'에 합쳐서 보여 줌(상세·내 비서 근거·그래프 모두). 형식(제안):
       { v, src: [출처 이름…], rows: { 필지고유번호19자리: [[거래 종류('매매'), 계약일 YYYYMMDD, 금액(만 원), 연면적㎡|null, 대지㎡|null, 층|null, 근거 코드], …] } }
     근거 코드는 연구 담당이 정함(예: 'pub' 공적 자료로 대상 확인). 추정(후보 하나로 좁힌 것)은 여기 넣지 않고 bmap e(추정 위치)로만 — 화면이 '추정 위치'로 따로 보여 줌(대표 12/26 06:27 — 덧붙임 없이 '추정 위치'만).
     data/index.json 의 txloc 칸에 그 시·군·구가 없으면(지금) 파일을 묻지도 않음. */
  async function confirmedTrades(E, code, pnu) {
    if (!E || !E.loadNR || !/^\d{5}$/.test(String(code || '')) || !/^\d{19}$/.test(String(pnu || ''))) return [];
    /* 파일이 있는 시·군·구만 받음(없는 파일을 매번 물어 404·콘솔 오류가 나지 않게): 공개 자료 색인 data/index.json 의 txloc 칸(시·군·구 코드 목록 또는 {코드: 건수})에 있을 때만.
       연구 담당이 txloc/{구}.json 을 만들 때 index.json 에 txloc 칸도 함께 채우면 됨 */
    let IX = null; try { IX = E.ix || (E.ixP ? await E.ixP() : null); } catch (e) { IX = null; }
    const TL = IX && IX.txloc, has = Array.isArray(TL) ? TL.indexOf(String(code)) >= 0 : !!(TL && typeof TL === 'object' && TL[code]);
    if (!has) return [];
    const doc = await Promise.resolve(E.loadNR('txloc', code)).catch(() => null);
    const L = doc && doc.rows && Array.isArray(doc.rows[pnu]) ? doc.rows[pnu] : [];
    return L.filter(r => Array.isArray(r) && +r[2] > 0).map(r => ({ kind: '지번 가림 거래', loc: 'confirmed', how: String(r[6] || ''), deal: String(r[0] || '매매'), date: String(r[1]), amt: +r[2], area: +r[3] || null, land: +r[4] || null, floor: r[5] != null ? String(r[5]) : '' }));
  }

  /* ---------- 3-3. 이 근처 같은 종류 거래 — 거래 위치가 공개 자료 기반 추정인 것(지도 담당 #680 과 같은 자료·같은 표현) ----------
     bmap/{구}.json b 줄 중 추정 위치(e — 엔진 estbld 가 후보 하나·검증 정밀도 기준을 넘긴 것만, 약 100m)가 이 필지에서 r m 안인 최근 3년 거래.
     거래 금액·면적·용도는 국토교통부 신고 값 그대로(확정), 위치만 추정 — 이 필지 거래로 붙이지 않음. */
  /* 기간(공통 규칙 SSOT, 대표 12/26 22:33 '300m 거래가 최근 3년'): 시·군·구 공개 자료의 마지막 계약일(end)부터 최근 3개월, 그 안에 5건 미만이면 최근 1년.
     3년은 흐름 참고라 이 표에는 쓰지 않음. 결과 배열에 per {months, from, to, label} 를 붙여 화면이 실제 날짜로 적게 */
  const NEAR_MIN = 5;
  function pFrom(to, months) {
    const TL = root.JDJ_TLIST || req('./trade-list.js');
    if (TL && TL.periodFrom) return TL.periodFrom(to, months);
    const y = +to.slice(0, 4), m = +to.slice(4, 6) - 1, d = +to.slice(6, 8) || 1, st = new Date(Date.UTC(y, m - months, d + 1));
    return String(st.getUTCFullYear()) + String(st.getUTCMonth() + 1).padStart(2, '0') + String(st.getUTCDate()).padStart(2, '0');
  }
  function nearEst(doc, xy, r, to) {
    if (!doc || !Array.isArray(doc.b) || !okXY(xy)) return [];
    const all = nearEst3(doc, xy, r, to);
    let end = /^\d{8}$/.test(String(doc.toDay || '')) ? +doc.toDay : 0;
    for (const x of doc.b) if (Array.isArray(x) && +x[1] > end) end = +x[1];
    for (const x of doc.c || []) if (Array.isArray(x) && +x[1] > end) end = +x[1];
    if (!end) return all;
    const E8 = String(end), f3 = pFrom(E8, 3), f12 = pFrom(E8, 12);
    let months = 3, from = f3, L = all.filter(x => x.date >= f3 && x.date <= E8);
    if (L.length < NEAR_MIN) { months = 12; from = f12; L = all.filter(x => x.date >= f12 && x.date <= E8); }
    L.per = { months, from, to: E8, label: months === 3 ? '최근 3개월' : '최근 1년', n3: all.filter(x => x.date >= f3).length };
    return L;
  }
  function nearEst3(doc, xy, r, to) {
    const D = doc.d || [], U = doc.u || [], Z = doc.z || [], EE = doc.e || [], end = String(doc.to || to || ''), y0 = /^\d{6}/.test(end) ? String(+end.slice(0, 4) - 3) + end.slice(4, 6) + '01' : '0';
    const out = [];
    doc.b.forEach(x => { if (!Array.isArray(x) || x.length < 9) return; const e = EE[x[8]]; if (!e || !(+e[0] > 0)) return; if (String(x[1]) < y0) return;
      const dm = hav(xy, [+e[0], +e[1]]); if (dm > (r || 300)) return;
      out.push({ loc: 'est', dong: D[x[0]] || '', date: String(x[1]), use: U[x[2]] || '', zone: Z[x[3]] || '', area: +x[4] || null, land: +x[5] || null, amt: +x[6], direct: !!(+x[7] & 1), share: !!(+x[7] & 2), grade: +e[2] || 0, dm }); });
    return out.sort((a, b) => b.date.localeCompare(a.date));
  }
  const LOC_T = { exact: '국토교통부가 지번까지 공개한 거래', confirmed: '공적 자료로 거래 위치 확인', est: '추정 위치', area: '거래 위치: 동 단위 공개(지번 일부 가림)' };
  const AMT_T = '국토교통부 신고 실거래';

  /** 확정 매매 → 연도별 3.3㎡당 가운데값(그래프) */
  const UNIT_T = { apt: '아파트', offi: '오피스텔', villa: '연립·다세대', store: '구분상가·사무실', etc: '지번 가림 거래' };      // exactTrades 의 종류 이름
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

  /* ---------- 4-2. 이 동네 토지 거래 묶음(공개 land/{구}.json — 읍·면·동 × 지목, 거래 한 건씩 아님) ----------
     y[지목] = [[연도, 거래 수, ㎡당 가운데값]] · pj[지목] = 최근 3년 [일반 거래 수, 25%, 가운데, 75%, 90%, 지분 거래 수, 지분 가운데](원/㎡, 거래 적으면 null) */
  async function landArea(E, code, emd, jimok) {
    if (!E || !E.loadNR || !/^\d{5}$/.test(String(code || '')) || !emd) return null;
    const doc = await Promise.resolve(E.loadNR('land', code)).catch(() => null);
    const e = doc && doc.e && doc.e[emd]; if (!e) return null;
    const pj = e.pj || {}, ks = Object.keys(pj).filter(k => Array.isArray(pj[k]) && pj[k][2] > 0).sort((a, b) => pj[b][0] - pj[a][0]);
    const jm = jimok && (e.y || {})[jimok] ? jimok : '';
    const ser = jm ? (e.y[jm] || []).filter(r => Array.isArray(r) && r[2] > 0 && r[1] >= 3).slice(-10).map(r => [String(r[0]), r[1], r[2]]) : [];
    return { emd, jimok: jm, series: ser, rows: ks.slice(0, 6).map(k => ({ jimok: k, n: pj[k][0], q1: pj[k][1], med: pj[k][2], q3: pj[k][3] })), from: String(doc.pfrom || ''), to: String(doc.to || ''), src: doc.src || '국토교통부 토지 매매 실거래' };
  }

  /* ---------- 4-3. 생활시설(공개 poi/sNN.json — 지하철역·중학교 위치) ---------- */
  async function nearLife(E, sid, xy) {
    if (!E || !E.loadAux || !/^s\d\d$/.test(String(sid || '')) || !okXY(xy)) return null;
    const d = await Promise.resolve(E.loadAux('poi/' + sid)).catch(() => null); if (!d) return null;
    const nn = (L, n, r) => (L || []).filter(x => Array.isArray(x) && +x[1] > 0).map(x => ({ n: x[0], line: x[3] || '', dm: hav(xy, [+x[1], +x[2]]) })).filter(x => x.dm <= r).sort((a, b) => a.dm - b.dm).slice(0, n);
    const st = nn(d.st, 3, 3000), sc = nn(d.sc, 2, 3000);
    return st.length || sc.length ? { st, sc, at: d.at || {}, src: d.src || {} } : null;
  }

  /* ---------- 4-4. 건물 에너지(서버 bldEnergy — 건축HUB 건물에너지정보, 최근 6개월 전기·가스) ---------- */
  async function energy(pnu, E) {
    if (E && typeof E.bldEnergy === 'function') return E.bldEnergy(pnu);
    if (typeof fetch !== 'function' || typeof window === 'undefined' || !/^\d{19}$/.test(String(pnu || ''))) return null;
    const r = await fetch(API0() + '?action=bldEnergy&pnu=' + pnu).catch(() => null);
    const j = r && r.ok ? await r.json().catch(() => null) : null;
    return j && j.ok && (j.elec || j.gas) ? j : null;
  }

  /* ---------- 4-5. 토지이용계획확인서와 같은 구성(대표 12/26 22:33 '토지이용계획확인서는 왜 안 나오지?') ----------
     브이월드 토지이용계획(getLandUseAttr) 줄을 확인서 칸처럼 셋으로: ① 「국토의 계획 및 이용에 관한 법률」 지역·지구 등(용도지역·용도지구·용도구역·지구단위계획·도시계획시설)
     ② 다른 법령 등에 따른 지역·지구 등 ③ 「토지이용규제 기본법 시행령」 제9조제4항 해당 사항(토지거래계약 허가구역 등).
     코드가 있으면 코드 앞자리(UQ = 국토계획법 도시관리계획), 없으면 이름으로 나눔 — 집예보가 나눈 참고 구분이고, 법적 효력은 정부 발급 확인서에만 있음 */
  const LU_LAW = /(주거지역|상업지역|공업지역|녹지지역|관리지역|농림지역|자연환경보전지역|용도지역|경관지구|고도지구|방화지구|방재지구|보호지구|취락지구|개발진흥지구|특정용도제한지구|복합용도지구|미관지구|용도지구|시가화조정구역|수산자원보호구역|입지규제최소구역|도시혁신구역|복합용도구역|지구단위계획|도시계획시설|도시·군계획시설|^도로$|^광장$|^공원$|^녹지$|^철도$|^지하도로$|^주차장$|^학교$|^공공청사$|^유원지$|^하천$|^유수지$|^시장$|^운동장$|^공공공지$|^자동차정류장$|^문화시설$|^사회복지시설$|^방송통신시설$|^전기공급설비$|^수도공급설비$|^궤도$|^운하$)/;
  const LU_DEC = /(토지거래계약에\s*관한\s*허가구역|토지거래허가구역|영농여건불리농지)/;
  function luseGroups(rules) {
    const g = { law: [], other: [], dec: [] };
    (rules || []).forEach(r => { if (!r || !r.name) return; const c = String(r.code || '');
      const k = LU_DEC.test(r.name) ? 'dec' : /^UQ/i.test(c) || (!c && LU_LAW.test(r.name)) ? 'law' : 'other'; g[k].push(r); });
    return g;
  }

  /* ---------- 5. 한 번에 ---------- */
  /** q(지번·도로명 글 또는 {xy}) → 상세 묶음. E: loadNR(공개 자료) · ixP · today · landAddrFull/landXY/vwLand/vwBound/vwKey·jsonp(시험 — 브이월드 직접 조회 가상 응답) · future(미래 계획 자료 D) */
  async function get(q, E) {
    E = E || {};
    const P = parseQ(q); if (!P) return { ok: false, why: 'parse' };
    let j0 = null; try { j0 = await serverGet(P, E); } catch (e) { j0 = null; }
    if (!j0) return { ok: false, why: 'down' };
    if (!j0.ok) return { ok: false, why: j0.err === 'nolot' ? 'nolot' : j0.err === 'notfound' || j0.err === 'addr' ? 'notfound' : 'down', label: j0.label || '' };
    const A = AP(), E2 = Object.assign({}, E, { landAddrFull: async () => j0 });
    const label = String(j0.label || P.addr || '');
    let B = null; try { B = await A.build(label + ' 시세', E2, { noProp: 1 }); } catch (e) { B = null; }   // noProp: 이 건물 실거래는 아래에서 직접(두 번 읽지 않게)
    const j = (B && B.j) || j0, pp = pnuParts(j.pnu), sgg = (pp && pp.sgg) || j.sgg || '';
    const out = { ok: true, label: label.replace(SIDO_RX, ''), full: label, road: String(j.road || '').replace(SIDO_RX, ''), pnu: pp ? j.pnu : '', jibun: pp ? pp.jibun : '', sgg, emd: j.emd || '', ri: j.ri || (String(j.label || '').split(/\s+/).filter(w => /^[가-힣][가-힣0-9]*리$/.test(w)).pop() || ''),   // '창선1리'처럼 숫자가 든 리(서버 ri 는 글자만 받음 — 전국 시험 충남 서천)
      xy: okXY(j.xy) ? j.xy : (P.xy || null), asOf: j.asOf || '', many: !!j.many };
    /* 공적 정보 */
    const bx = j.bx || {}, b = bx.main || j.bld || null, f = j.feat || {};
    out.bld = b ? { name: (bx.apt && bx.apt.name) || b.name || '', use: b.use || '', useEtc: b.useEtc || '', struct: b.struct || '', area: +bx.tot || +b.area || null, plat: +bx.plat || +b.plat || null, arch: +b.arch || null,
      bc: +b.bc || null, vl: +b.vl || null, year: b.year || null, day: b.day || '', floors: b.floors || null, under: b.under || null, park: +bx.park || null, hh: +bx.hh || null, n: +bx.n || 1,
      dongs: (bx.dongs || []).filter(d => d && d[2] > 0), floorUse: (bx.floors || []).slice(0, 12), zones: (bx.zones || []).map(z => z[0]) } : null;
    out.land = (f.area || f.jimok || f.zone || f.lp) ? { area: +f.area || null, jimok: f.jimok || '', zone: f.zone || '', use: f.use || '', road: f.road || '', shape: f.shape || '', height: f.height || '', year: f.year || '' } : null;
    out.atch = (bx.atch || []).map(a => ({ jibun: (a.san ? '산' : '') + a.bun + (a.ji ? '-' + a.ji : ''), area: +a.area || null, jimok: a.jimok || '' }));
    out.lp = (j.price || []).filter(x => x && +x[1] > 0).map(x => [String(x[0]), +x[1]]);
    out.rules = (j.rules || []).map(x => ({ name: x[0], how: x[1] || '', code: x[2] || '' }));
    out.luse = luseGroups(out.rules);
    if (!out.land && !out.lp.length && out.bld && out.bld.zones.length) out.zoneFromBld = out.bld.zones.find(z => /지역$/.test(z) && !/지구|구역/.test(z)) || '';
    out.stdval = j.stdval && +j.stdval.total > 0 ? { total: Math.round(j.stdval.total / 10000), year: j.stdval.year, assumed: !!j.stdval.locAssumed } : null;
    /* 종류 */
    const kindAP = A.kindOf(j);
    const useAll = b ? String(b.use + ' ' + (b.useEtc || '')) : '';
    out.kind = kindAP === 'bldg' && /오피스텔/.test(useAll) ? 'offi' : kindAP;
    /* 이 건물 확정 실거래 */
    let ex = pp ? await exactTrades(E, sgg, out.emd, out.ri, pp.jibun).catch(() => null) : null;
    const cf = pp ? await confirmedTrades(E, sgg, j.pnu).catch(() => []) : [];
    if (cf.length) { ex = ex || { rows: [], name: '', kinds: [], to: '' }; ex.rows = ex.rows.concat(cf).sort((a, b) => b.date.localeCompare(a.date)); if (ex.kinds.indexOf('지번 가림 거래') < 0) ex.kinds.push('지번 가림 거래'); ex.confirmed = cf.length; }
    out.exact = ex && ex.rows.length ? ex : null;
    if (out.exact && !(out.bld && out.bld.name) && ex.name) out.name = ex.name;
    else out.name = out.bld ? out.bld.name : '';
    /* 한 지번에 종류가 여럿이면(상가가 있는 아파트·오피스텔 등 — 전국 구분상가 지번의 절반쯤) 누르고 들어온 종류(E.want)를 그대로 지킴. 종류를 모르고 들어왔을 때만 아파트 → 오피스텔 → 빌라 → 구분상가 차례 */
    { const ks = out.exact ? out.exact.kinds : [], want = E && E.want !== 'etc' && UNIT_T[E.want] ? E.want : ''; out.units = ['apt', 'offi', 'villa', 'store'].filter(k => ks.indexOf(UNIT_T[k]) >= 0);
      if ((out.units.length || want) && ks.indexOf(UNIT_T.etc) >= 0) out.units.push('etc');      // 위치만 확인되고 종류가 적히지 않은 거래는 어느 종류에도 섞지 않고 따로

      if (want) { out.kind = want; out.miss = out.units.indexOf(want) < 0; }      // 그 종류 거래를 확인하지 못해도 다른 종류로 바꿔 열지 않음 — 화면이 밝히고 다른 종류는 고르게 함
      else if (out.units.length) out.kind = out.units[0]; }
    /* 연도별 가운데값은 한 종류 안에서만(아파트와 상가 매매가 한 선에 섞이지 않게) */
    out.trend = out.exact ? saleTrend(UNIT_T[out.kind] ? out.exact.rows.filter(r => r.kind === UNIT_T[out.kind]) : out.exact.rows) : [];
    /* 아파트 단지는 단지 화면이 더 정확(같은 평형) — 이어 볼 질문 */
    out.danjiAsk = B && B.rewrite ? B.rewrite : '';
    /* 이 동네 같은 종류 거래(지번 가린 종류 — 이 필지 거래 아님)·추정: 집합 건물(아파트·빌라·오피스텔·구분상가)에는 통건물 비교·추정을 붙이지 않음 */
    const unitBld = out.kind === 'apt' || out.kind === 'villa' || out.kind === 'offi' || out.kind === 'store' || !!(out.exact && out.exact.rows.some(r => r.loc === 'exact'));   // 지번이 공개되는 거래가 이 지번에 있으면 집합 건물(한 칸씩 사고파는 건물)
    out.area = null; out.est = null; out.yield = null;
    if (B && B.msgs && !unitBld) {
      const T = (B.msgs[0].hy.tradeTables || []).slice(1);   // [0] 은 필지·건물 정보 표(위 칸들로 따로 보여 줌)
      out.area = T.filter(t => !/추정|참고 범위|임대료/.test(t.cap)).map(t => ({ cap: t.cap, head: t.head, rows: t.rows, note: t.note || '' }));
      const et = T.find(t => /추정|참고 범위/.test(t.cap) && !/임대료/.test(t.cap)); if (et && B.est) out.est = { cap: et.cap, rows: et.rows, mid: B.est.mid, lo: B.est.lo, hi: B.est.hi };
      const yt = T.find(t => /임대료/.test(t.cap)); if (yt) out.yield = { cap: yt.cap, head: yt.head, rows: yt.rows };
      out.summary = String(B.msgs[0].hy.t || '').split(/\n{2,}/)[0] || '';
      out.areaLink = (B.msgs[0].hy.links || []).find(l => l && !/^https?:/.test(l.href)) || null;
    }
    out.hard = (B && B.msgs && B.msgs[0].hy.hard) || '';   // 거래 사례로 추정하기 어려운 건물(공공청사 등) — 화면은 추정·수익률 칸 대신 이 까닭
    out.areaKind = unitBld ? '' : ({ bldg: '상업·업무용 건물(통건물)', house: '단독·다가구', indu: '공장·창고', land: '토지' })[kindAP] || '';
    out.src = (B && B.msgs ? B.msgs[0].hy.src : []).concat(out.exact ? [{ t: '국토교통부 실거래가(지번 공개 — 이 건물)' }] : []);
    out.official = A.officialLinks(out.pnu);
    /* 주변 교통·개발 */
    const FD = E.future && (E.future.D || (E.future.load ? await Promise.resolve(E.future.load()).catch(() => null) : null));
    out.near = out.xy ? nearPlans(FD, out.xy) : null;
    /* 이 근처 같은 종류 거래(거래 위치 추정) — 통건물·공장 등 지번 가림 종류의 필지일 때만 */
    out.nearEst = [];
    if (out.xy && !unitBld && /^(bldg|indu|land|house)$/.test(kindAP) && E.loadNR) { const bd = await Promise.resolve(E.loadNR('bmap', sgg)).catch(() => null); out.nearEst = nearEst(bd, out.xy, 300); }
    out.LOC_T = LOC_T; out.AMT_T = AMT_T;
    /* 이 동네 토지 거래 묶음(땅·건물 필지 — 지목을 알면 그 지목, 건물이면 '대') · 생활시설 */
    out.landArea = (!unitBld || kindAP === 'land') ? await landArea(E, sgg, out.emd, (out.land && out.land.jimok) || (kindAP === 'land' ? '' : '대')).catch(() => null) : null;
    let sid = ''; try { const IX = E.ix || (E.ixP ? await E.ixP() : null), g = IX && IX.sgg && IX.sgg[sgg], sd = g && (IX.sido || []).find(x => x.name === g.sido); sid = sd ? sd.id : ''; } catch (e) {}
    out.life = out.xy ? await nearLife(E, sid, out.xy).catch(() => null) : null;
    return out;
  }

  /** 상세 묶음 → AI·다른 화면에 넘길 짧은 근거(지번·도로명 번호 없음 — asst-parcel 의 AI 근거 규칙과 같게) */
  function brief(o) {
    if (!o || !o.ok) return null;
    const all = o.exact ? o.exact.rows : [], t0 = UNIT_T[o.kind], ex = t0 ? all.filter(r => r.kind === t0) : all, etc = {}; all.forEach(r => { if (ex.indexOf(r) < 0) etc[r.kind] = (etc[r.kind] || 0) + 1; });      // 다른 종류의 거래를 이 종류처럼 섞어 넘기지 않음
    return { 지역: String(o.label || '').replace(/\s*(산\s*)?\d.*$/, '') + '(번지 가림)', 종류: o.kind, 종류_확인: o.miss ? `이 지번에서 ${UNIT_T[o.kind]} 실거래를 확인하지 못함(없다고 단정하지 말 것)` : undefined, 같은_지번의_다른_종류_거래수: Object.keys(etc).length ? etc : undefined, 건물: o.bld ? { 주용도: o.bld.use, 연면적: o.bld.area, 대지: o.bld.plat, 건폐율: o.bld.bc, 용적률: o.bld.vl, 사용승인: o.bld.year, 층: o.bld.floors } : null,
      이_건물_확정_실거래: ex.slice(0, 8).map(r => ({ 부동산_종류: r.kind, 구분: r.deal, 계약일: r.date, 금액: r.amt || null, 보증금: r.dep || null, 월세: r.rent || null, 전용: r.area, 위치: LOC_T[r.loc] || '' })),
      근처_추정_위치_거래: (o.nearEst || []).slice(0, 5).map(r => ({ 계약일: r.date, 금액: r.amt, 대지: r.land, 연면적: r.area, 용도: r.use, 거리_m: r.dm, 금액_구분: '국토교통부 신고 실거래', 위치_구분: '추정 위치(이 필지 거래로 붙이지 않음)' })),
      공시지가: o.lp.slice(-5),
      동네_토지_거래_묶음: o.landArea && o.landArea.rows.length ? { 범위: o.landArea.emd + ' 최근 3년(거래 한 건씩 아님)', 단위: '원/㎡', 지목별: o.landArea.rows.map(r => ({ 지목: r.jimok, 거래: r.n, 가운데: r.med })) } : null,
      가까운_역: o.life && o.life.st.length ? o.life.st.map(x => ({ 역: x.n, 노선: x.line, 직선_m: x.dm })) : null, 주의: '통건물·단독·공장·토지의 주변 거래는 이 필지 거래가 아님(국토교통부가 지번을 가림)' };
  }

  const API = { luseGroups, LU_LAW, NEAR_MIN, parseQ, pnuParts, normJ, dongOk, exactTrades, confirmedTrades, nearEst, landArea, nearLife, energy, UNIT_T, saleTrend, nearPlans, bound, get, brief, LOC_T, AMT_T };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_PROP = API;
})(typeof window !== 'undefined' ? window : globalThis);
