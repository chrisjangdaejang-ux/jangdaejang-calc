/* 주변 교통·생활 공통 계산 — 단지 상세(/mine/)·지도 단지 카드(/map/)·빌라·오피스텔 상세·내 비서가 '같은 함수, 같은 숫자'를 쓴다(대표 12/10 10:07 지시 3·4번, engine 52 문서).
   자료: 공개 data/bus/index.json · data/bus/t/{조각}.json (engine scripts/bus_tiles.py — 국토교통부 전국 버스정류장 위치정보 15067528, 좌표만)
         지하철역은 assets/station-near.js(JDJ_STN) 그대로, 학군·생활은 data/life/{시·도}.json(JDJ_LIFE) 그대로.
   거리 구분(지어내지 않음):
     · 직선 거리 = 두 점 사이 하버사인 거리(10m 단위). 화면에 '직선'이라고 씀.
     · 걸어서 몇 분 = 추정(직선 × 1.3 ÷ 분당 67m) — 실제 길 찾기 결과가 아니라 '추정'이라고 씀.
     · 위치: exact(공공 좌표·단지 좌표) / dong(건물 좌표가 없어 같은 동 아파트 단지 위치의 가운데로 어림 — '동 가운데 기준 추정'이라고 씀).
     · 버스 자료가 없는 시·군·구(index.miss — TAGO 연계 안 된 곳)에선 '0곳' 대신 '자료 미확인'.
   12/10 오후: 지나는 버스 노선(data/bus 조각 rt·rs — 국토부 경유정류장, 정류장 이름으로 맞춤), 지하철 출구(data/subway/exit.json — 출구 수·출구 주변 버스, 출구 좌표 없어 거리는 역 중심),
   미세먼지(data/air/now.json — 에어코리아 원래 측정값·측정 시각, 공개 승인 뒤에만 파일이 생김. 없으면 칸을 숨김). 배차 간격·첫차·막차는 공공 자료에 없어 '미확인'.
   window.JDJ_NEAR = { R, walkEst, mTxt, bus, busLine, routeLine, routeNos, routeSrc, exits, exitOf, exitLine, air, airLine, airSrc, dongCenter, sdOf, around, html, css, setFetch, SRC } · node require 됨(시험 tools/near-core-test.js) */
(function (root) {
  'use strict';
  const R = [300, 500, 1000], DETOUR = 1.3, WALK = 67;
  const SRC = { t: '국토교통부 전국 버스정류장 위치정보', url: 'https://www.data.go.kr/data/15067528/fileData.do' };
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }, R = ''; if (typeof window !== 'undefined') { window.JDJ_BASE = b; if (R && window.fetch && !window.JDJ_R2 && typeof location !== 'undefined' && /^(chrisjangdaejang-ux\.github\.io|(www\.)?zipyebo\.com)$/.test(location.hostname)) (function (F, P, n) { var off = false; try { off = sessionStorage.getItem('jdj_r2_off') === '1'; } catch (e) {} var bad = function () { if (++n >= 2 && !off) { off = true; try { sessionStorage.setItem('jdj_r2_off', '1'); } catch (e) {} } }; window.JDJ_R2 = { base: R, from: P, off: function () { return off; } }; window.fetch = function (u, o) { var a = ''; try { if (!off && (typeof u === 'string' || u instanceof URL)) a = new URL(u, location.href).href; } catch (e) {} if (a.indexOf(P + 'data/') !== 0) return F.apply(window, arguments); var bk = function () { return F.call(window, a, o); }; return F.call(window, R + a.slice(P.length), o).then(function (x) { if (x.ok) return x; if (x.status !== 404) bad(); return bk(); }, function (e) { if (o && o.signal && o.signal.aborted) throw e; bad(); return bk(); }); }; })(window.fetch, new URL(b.DATA, location.href).href, 0); } return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const DATA = () => JB.DATA + 'data/';
  let FETCH = typeof fetch === 'function' ? (u => fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null)) : (() => Promise.resolve(null));
  const C = {};
  function setFetch(f) { FETCH = f; for (const k in C) delete C[k]; }
  const get = u => C[u] || (C[u] = Promise.resolve(FETCH(u)).then(j => { if (!j) delete C[u]; return j; }, () => { delete C[u]; return null; }));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function hav(lat1, lng1, lat2, lng2) { const t = x => x * Math.PI / 180, dLa = t(lat2 - lat1), dLo = t(lng2 - lng1); const h = Math.sin(dLa / 2) ** 2 + Math.cos(t(lat1)) * Math.cos(t(lat2)) * Math.sin(dLo / 2) ** 2; return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h))); }
  /** 걸어서 몇 분(추정) — 직선 × 1.3 ÷ 분당 67m (station-near.js·asst-life.js 와 같은 값) */
  const walkEst = m => Math.max(1, Math.round(m * DETOUR / WALK));
  const mTxt = m => m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${Math.round(m / 10) * 10}m`;
  const tkey = (lat, lng) => `${Math.floor(lat * 10)}_${Math.floor(lng * 10)}`;

  /** xy = [경도, 위도], g = 시군구 코드(자료 미확인 판정용) → { n3, n5, m(1km 안 가장 가까운 직선 m | null), w(추정 분), at, miss } | null(자료를 못 불러옴) */
  async function bus(xy, g, base) {
    if (!xy || !isFinite(xy[0]) || !isFinite(xy[1])) return null;
    base = base || DATA();
    const ix = await get(base + 'bus/index.json'); if (!ix || !ix.t) return null;
    const at = ix.at || '', miss = !!(g && (ix.miss || []).indexOf(String(g)) >= 0);
    const lng = +xy[0], lat = +xy[1], dLa = R[2] / 111000, dLo = R[2] / (111000 * Math.cos(lat * Math.PI / 180));
    const keys = new Set();
    for (const a of [lat - dLa, lat + dLa]) for (const o of [lng - dLo, lng + dLo]) keys.add(tkey(a, o));
    keys.add(tkey(lat, lng));
    const want = [...keys].filter(k => ix.t[k]);
    const tiles = await Promise.all(want.map(k => get(base + 'bus/t/' + k + '.json')));
    if (tiles.some(t => !t)) return null;                        // 조각 하나라도 못 받으면 '0곳'이라 말하지 않음
    let n3 = 0, n5 = 0, best = null, bestR = null;
    const hasR = !!ix.routes, rset = new Set(); let k5 = 0, u5 = 0;
    for (const t of tiles) { const p = t.p || [], rs = t.rs, rt = t.rt || []; for (let i = 0; i + 1 < p.length; i += 2) {
      const la = p[i] / 1e4, lo = p[i + 1] / 1e4; if (Math.abs(la - lat) > dLa || Math.abs(lo - lng) > dLo) continue;
      const d = hav(lat, lng, la, lo), r = hasR && rs ? rs[i / 2] : null;
      if (d <= R[0]) n3++;
      if (d <= R[1]) { n5++; if (hasR) { if (r) { k5++; r.forEach(x => rset.add(rt[x])); } else u5++; } }
      if (d <= R[2] && (best == null || d < best)) { best = d; bestR = r ? r.map(x => rt[x]) : null; } } }
    const m = best == null ? null : Math.round(best / 10) * 10;
    const rts = hasR ? { n5: rset.size, k5, u5, list: [...rset].sort((a, b) => (parseInt(a, 10) || 1e9) - (parseInt(b, 10) || 1e9) || String(a).localeCompare(String(b))), near: bestR, at: ix.routes.at || '' } : null;
    return { n3, n5, m, w: m == null ? null : walkEst(m), at, miss: miss && !n5 && m == null, rt: rts };
  }
  /** 지나는 버스 노선 한 줄(국토부 버스노선별 경유정류장 — 정류장 이름으로 맞춘 값). 노선 자료가 아직 공개 전이면 '' */
  function routeLine(b) {
    if (!b || !b.rt || b.miss || b.m == null) return '';
    const r = b.rt;
    if (!r.k5 && !r.near) return '지나는 노선 미확인(정류장을 노선 자료와 맞추지 못했어요)';
    const near = r.near ? `가장 가까운 정류장 ${r.near.length}개 노선` : '가장 가까운 정류장 노선 미확인';
    return (r.k5 ? `직선 500m 안 정류장을 지나는 노선 ${r.list.length}개${r.u5 ? `(정류장 ${r.u5}곳은 미확인)` : ''} · ` : '') + near;
  }
  const routeNos = (b, n) => (b && b.rt && b.rt.list.length ? b.rt.list.slice(0, n || 6).join(' · ') + (b.rt.list.length > (n || 6) ? ' 등' : '') : '');
  const routeSrc = b => b && b.rt ? `국토교통부 버스노선별 경유정류장${b.rt.at ? ' ' + ymd(b.rt.at) + ' 운행일' : ''}(정류장 이름으로 맞춤) · 배차 간격·첫차·막차는 공공 자료에 없어 미확인` : '';

  /* ---- 지하철 출구(국토교통부 TAGO 지하철정보 — 출구 번호별 주변 시설·버스, 출구 좌표 없음) ---- */
  const stKey = n => String(n || '').replace(/\([^)]*\)/g, '').replace(/역$/, '').trim();
  /* 공개 전 선택 자료(지하철 출구 subway/exit.json · 미세먼지 air/now.json): 파일이 아직 없으면 요청하지 않아요 — 없는 파일을 부르면 브라우저 콘솔에 404 가 남아
     사이트 화면 자동 점검(12/10 05:45Z)이 모든 단지 상세·지도 여정에서 실패했어요. 켜는 법(자료가 공개되면): config.js NEAR_EXIT·NEAR_AIR 를 true 로,
     또는 수집 쪽이 bus/index.json 에 opt: { exit: 1, air: 1 } 를 붙이면 바로. node 시험(화면 아님)은 그대로 부름 */
  async function optOn(k, base) {
    if (typeof window === 'undefined') return true;
    const S = root.JDJ_SITE; if (S && S['NEAR_' + k.toUpperCase()] === true) return true;
    const ix = await get((base || DATA()) + 'bus/index.json'); return !!(ix && ix.opt && ix.opt[k]);
  }
  async function exits(base) { return (await optOn('exit', base)) ? get((base || DATA()) + 'subway/exit.json') : null; }
  /** E(exit.json)·역 이름 → { x: 출구 수, b: 출구 주변 버스 노선 수 } | null(자료 없음 = 미확인) */
  function exitOf(E, name) { const v = E && E.s && E.s[stKey(name)]; return v ? { x: v[0], b: v[1] } : null; }
  const exitLine = x => x ? `출구 ${x.x}개${x.b ? ` · 출구 주변 버스 노선 ${x.b}개` : ''}` : '';
  const EXIT_NOTE = '역까지 거리는 역 중심 기준이에요(출구 위치 자료가 없어 출구 기준 거리는 미확인)';

  /* ---- 미세먼지(한국환경공단 에어코리아 — 측정소의 원래 측정값 그대로, 측정 시각 표시) ---- */
  /** xy → { n, sido, d, prec('e'|'n'), t, p10, p25, g10, g25, f10, f25 } | null(자료 없음) — 가장 가까운 측정소(국가배경·항만 측정소 뺌) */
  async function air(xy, base) {
    if (!xy || !isFinite(xy[0])) return null;
    if (!(await optOn('air', base))) return null;
    const A = await get((base || DATA()) + 'air/now.json'); if (!A || !A.s) return null;
    const L = [];
    for (const s of A.s) { if (/국가배경|항만/.test(s[5] || '')) continue; L.push({ s, d: hav(+xy[1], +xy[0], s[2], s[3]) }); }
    L.sort((a, b) => a.d - b.d);
    if (!L.length || L[0].d > 20000) return null;
    // 가장 가까운 측정소가 장비 점검·통신 장애로 값이 없으면, 그보다 3km 안쪽으로 더 먼 측정소 중 값이 있는 곳(없으면 가장 가까운 곳 그대로 '미확인')
    const okv = x => x.s[7] != null && !x.s[11];
    const pick = okv(L[0]) ? L[0] : (L.find(x => okv(x) && x.d <= L[0].d + 3000) || L[0]);
    const s = pick.s;
    return { n: s[0], sido: s[1], d: Math.round(pick.d / 100) * 100, prec: s[4], t: s[6], p10: s[7], p25: s[8], g10: s[9], g25: s[10], f10: s[11], f25: s[12],
      alt: pick !== L[0] ? { n: L[0].s[0], why: L[0].s[11] || '값 없음' } : null, usual: null };
  }
  const airV = (x, g, f) => x == null || f ? `미확인${f ? `(${f})` : ''}` : `${Math.round(x)}㎍/㎥${g ? ' ' + g : ''}`;
  /** '27㎍/㎥ 좋음 · 초미세먼지 14㎍/㎥ 보통' (앞에 '미세먼지' 없이 — 칸 이름이 미세먼지일 때) */
  const airVal = a => a ? `${airV(a.p10, a.g10, a.f10)} · 초미세먼지 ${airV(a.p25, a.g25, a.f25)}` : '';
  const airWhere = a => a ? `${a.n} 측정소(직선 약 ${mTxt(a.d)}${a.prec === 'n' ? ', 측정소 위치 추정' : ''}${a.alt ? `, 더 가까운 ${a.alt.n} 측정소는 ${a.alt.why}` : ''}) · 측정 시각 ${a.t}` : '';
  function airLine(a) { return a ? `미세먼지 ${airVal(a)} — ${airWhere(a)}` : ''; }
  const AIR_USUAL = '평소 수준은 미확인(측정값을 모으는 중이에요)';
  const airSrc = a => a ? '한국환경공단 에어코리아 대기오염정보(실시간 측정값은 확정 전 자료라 바뀔 수 있어요)' : '';
  /** 한 줄: '직선 300m 안 4곳 · 500m 안 9곳 · 가장 가까운 정류장 직선 120m(걸어서 약 2분, 추정)' */
  function busLine(b) {
    if (!b) return '';
    if (b.miss) return '이 지역은 공공 버스정류장 자료가 아직 없어 확인하지 못했어요(미확인)';
    if (b.m == null) return `직선 ${mTxt(R[2])} 안에 버스정류장이 없어요`;
    return `직선 ${R[0]}m 안 ${b.n3}곳 · ${R[1]}m 안 ${b.n5}곳 · 가장 가까운 정류장 직선 ${mTxt(b.m)}(걸어서 약 ${b.w}분, 추정)`;
  }
  const ymd = v => { const t = String(v || '').replace(/[^0-9]/g, ''); return t.length >= 8 ? `${t.slice(0, 4)}.${t.slice(4, 6)}.${t.slice(6, 8)}` : ''; };
  const busSrc = b => `${SRC.t}${b && b.at ? ' ' + ymd(b.at) + ' 판' : ''}`;

  /** 시군구 코드 → 시·도 id('s00') — 공개 index.json(sgg[].sido 이름 ↔ sido[].name) */
  async function sdOf(g, base) {
    const ix = await get((base || DATA()) + 'index.json'); if (!ix) return null;
    const sg = ix.sgg && ix.sgg[String(g)]; if (!sg) return null;
    const s = (ix.sido || []).find(x => x.name === sg.sido); return s ? s.id : null;
  }
  /** 같은 법정동 아파트 단지 좌표의 가운데(건물 좌표가 없을 때의 어림) → [경도, 위도, 단지 수] | null */
  async function dongCenter(sd, g, dong, base) {
    if (!sd || !g || !dong) return null;
    const X = await get((base || DATA()) + sd + '_xy.json'); const xy = X && X.xy; if (!xy) return null;
    const pre = `${g}|${dong}|`; let sx = 0, sy = 0, n = 0;
    for (const k in xy) if (k.indexOf(pre) === 0) { const p = xy[k]; if (p && isFinite(p[0]) && isFinite(p[1])) { sx += +p[0]; sy += +p[1]; n++; } }
    return n ? [sx / n, sy / n, n] : null;
  }
  /** o = { g, dong, sd?, xy?([경도, 위도] 건물·단지 좌표) } → { prec: 'exact'|'dong', xy, n(동 단지 수), bus, st:[역…], stAsOf } | null(위치 미확인) */
  async function around(o, base) {
    o = o || {}; base = base || DATA();
    const sd = o.sd || await sdOf(o.g, base);
    let xy = Array.isArray(o.xy) && isFinite(o.xy[0]) ? [+o.xy[0], +o.xy[1]] : null, prec = 'exact', n = 0;
    if (!xy) { const c = await dongCenter(sd, o.g, o.dong, base); if (!c) return null; xy = [c[0], c[1]]; prec = 'dong'; n = c[2]; }
    const S = root.JDJ_STN || (typeof require === 'function' ? require('./station-near.js') : null);
    const [b, P, E, a] = await Promise.all([bus(xy, o.g, base), S && sd ? S.load(base, sd, u => get(u)) : null, exits(base), air(xy, base)]);
    const st = (P && S ? S.nearest(P, xy, { n: 2 }) : []).map(x => Object.assign({}, x, { ex: exitOf(E, x.n) }));
    return { prec, xy, n, sd, bus: b, st, stAsOf: P && S ? S.asOf(P) : '', air: a, exAt: E ? E.at : '' };
  }
  /** 빌라·오피스텔·건물 상세 칸 — '주변 교통(지하철·버스)' */
  function html(r, label) {
    if (!r) return '';
    const what = label || '이 건물';
    const lead = r.prec === 'dong' ? `건물 위치 좌표가 아직 없어 같은 동 아파트 ${r.n}곳 위치의 가운데를 기준으로 어림했어요(추정)` : `${what} 위치에서 잰 거리예요`;
    const rows = [], dg = r.prec === 'dong';     // 동 가운데 어림이면 거리를 100m 단위 '약'으로(건물 위치가 아니라서 10m 단위는 지나치게 정확해 보임)
    const dm = m => dg ? `약 ${m >= 1000 ? (m / 1000).toFixed(1) + 'km' : Math.max(100, Math.round(m / 100) * 100) + 'm'}` : mTxt(m);
    if (r.st && r.st.length) rows.push(['가까운 지하철역', r.st.map(x => `${x.n}${x.ln ? `(${x.ln})` : ''} 직선 ${dm(x.m)} · 걸어서 약 ${walkEst(dg ? Math.max(100, Math.round(x.m / 100) * 100) : x.m)}분(추정)${x.ex ? ' · ' + exitLine(x.ex) : ''}`).join('<br>')]);
    else if (r.sd) rows.push(['가까운 지하철역', `직선 1.5km 안에 지하철역이 없어요`]);
    if (r.bus) rows.push(['버스정류장', esc(dg && r.bus.m != null && !r.bus.miss ? `직선 500m 안 ${r.bus.n5}곳 · 가장 가까운 정류장 직선 ${dm(r.bus.m)}(추정)` : busLine(r.bus))]);
    const rl = routeLine(r.bus);
    if (rl) rows.push(['지나는 버스 노선', esc(rl + (routeNos(r.bus) ? ` (${routeNos(r.bus)})` : ''))]);
    if (r.air) rows.push(['미세먼지', esc(airVal(r.air)) + `<br><small>${esc(airWhere(r.air))} · ${esc(AIR_USUAL)}</small>`]);
    if (!rows.length) return '';
    return `<h2>주변 교통<small>${esc(lead)}</small></h2><dl class="jnr">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${/^가까운 지하철역/.test(k) ? v.split('<br>').map(esc).join('<br>') : v}</dd></div>`).join('')}</dl>`
      + `<p class="jnr-src">거리는 직선 거리이고, 걷는 시간은 추정(직선 × 1.3 ÷ 분당 67m)이라 실제 길은 더 걸릴 수 있어요.${r.st && r.st.some(x => x.ex) ? ' ' + esc(EXIT_NOTE) + '.' : ''} 출처: ${esc(busSrc(r.bus))}${rl ? ' · ' + esc(routeSrc(r.bus)) : ''}${r.stAsOf ? ' · ' + esc(r.stAsOf) + '(지하철역)' : ''}${r.st && r.st.some(x => x.ex) ? ' · 국토교통부 TAGO 지하철정보(출구)' : ''}${r.air ? ' · ' + esc(airSrc(r.air)) : ''}</p>`;
  }
  function css(doc) {
    doc = doc || (typeof document !== 'undefined' ? document : null);
    if (!doc || doc.getElementById('jnr-css')) return;
    const s = doc.createElement('style'); s.id = 'jnr-css';
    s.textContent = '.jnr{margin:8px 0 0}.jnr>div{display:grid;grid-template-columns:118px 1fr;gap:10px;padding:10px 0;border-top:1px solid #F0F1F3}.jnr>div:first-child{border-top:0}'
      + '.jnr dt{font-weight:700;color:#4E5968;font-size:14.5px}.jnr dd{margin:0;font-size:15px;color:#191F28;line-height:1.55;font-weight:600}.jnr dd small{font-size:12.5px;color:#5F6B7A;font-weight:500}'
      + '.jnr-src{font-size:12.5px;color:#5F6B7A;margin:10px 0 0;line-height:1.6}@media(max-width:420px){.jnr>div{grid-template-columns:1fr;gap:2px}}';
    doc.head.appendChild(s);
  }
  const API = { R, walkEst, mTxt, hav, tkey, bus, busLine, busSrc, routeLine, routeNos, routeSrc, exits, exitOf, exitLine, EXIT_NOTE, air, airLine, airVal, airWhere, airSrc, AIR_USUAL,
    sdOf, dongCenter, around, html, css, setFetch, SRC };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_NEAR = API;
})(typeof window !== 'undefined' ? window : globalThis);
