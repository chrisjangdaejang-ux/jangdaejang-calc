/* 주변 교통·생활 공통 계산 — 단지 상세(/mine/)·지도 단지 카드(/map/)·빌라·오피스텔 상세·내 비서가 '같은 함수, 같은 숫자'를 쓴다(대표 12/10 10:07 지시 3·4번, engine 52 문서).
   자료: 공개 data/bus/index.json · data/bus/t/{조각}.json (engine scripts/bus_tiles.py — 국토교통부 전국 버스정류장 위치정보 15067528, 좌표만)
         지하철역은 assets/station-near.js(JDJ_STN) 그대로, 학군·생활은 data/life/{시·도}.json(JDJ_LIFE) 그대로.
   거리 구분(지어내지 않음):
     · 직선 거리 = 두 점 사이 하버사인 거리(10m 단위). 화면에 '직선'이라고 씀.
     · 걸어서 몇 분 = 추정(직선 × 1.3 ÷ 분당 67m) — 실제 길 찾기 결과가 아니라 '추정'이라고 씀.
     · 위치: exact(공공 좌표·단지 좌표) / dong(건물 좌표가 없어 같은 동 아파트 단지 위치의 가운데로 어림 — '동 가운데 기준 추정'이라고 씀).
     · 버스 자료가 없는 시·군·구(index.miss — TAGO 연계 안 된 곳)에선 '0곳' 대신 '자료 미확인'.
   window.JDJ_NEAR = { R, walkEst, mTxt, bus, busLine, dongCenter, sdOf, around, html, css, setFetch, SRC } · node require 됨(시험 tools/near-core-test.js) */
(function (root) {
  'use strict';
  const R = [300, 500, 1000], DETOUR = 1.3, WALK = 67;
  const SRC = { t: '국토교통부 전국 버스정류장 위치정보', url: 'https://www.data.go.kr/data/15067528/fileData.do' };
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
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
    let n3 = 0, n5 = 0, best = null;
    for (const t of tiles) { const p = t.p || []; for (let i = 0; i + 1 < p.length; i += 2) {
      const la = p[i] / 1e4, lo = p[i + 1] / 1e4; if (Math.abs(la - lat) > dLa || Math.abs(lo - lng) > dLo) continue;
      const d = hav(lat, lng, la, lo); if (d <= R[0]) n3++; if (d <= R[1]) n5++; if (d <= R[2] && (best == null || d < best)) best = d; } }
    const m = best == null ? null : Math.round(best / 10) * 10;
    return { n3, n5, m, w: m == null ? null : walkEst(m), at, miss: miss && !n5 && m == null };
  }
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
    const [b, P] = await Promise.all([bus(xy, o.g, base), S && sd ? S.load(base, sd, u => get(u)) : null]);
    const st = P && S ? S.nearest(P, xy, { n: 2 }) : [];
    return { prec, xy, n, sd, bus: b, st, stAsOf: P && S ? S.asOf(P) : '' };
  }
  /** 빌라·오피스텔·건물 상세 칸 — '주변 교통(지하철·버스)' */
  function html(r, label) {
    if (!r) return '';
    const what = label || '이 건물';
    const lead = r.prec === 'dong' ? `건물 위치 좌표가 아직 없어 같은 동 아파트 ${r.n}곳 위치의 가운데를 기준으로 어림했어요(추정)` : `${what} 위치에서 잰 거리예요`;
    const rows = [], dg = r.prec === 'dong';     // 동 가운데 어림이면 거리를 100m 단위 '약'으로(건물 위치가 아니라서 10m 단위는 지나치게 정확해 보임)
    const dm = m => dg ? `약 ${m >= 1000 ? (m / 1000).toFixed(1) + 'km' : Math.max(100, Math.round(m / 100) * 100) + 'm'}` : mTxt(m);
    if (r.st && r.st.length) rows.push(['가까운 지하철역', r.st.map(x => `${x.n}${x.ln ? `(${x.ln})` : ''} 직선 ${dm(x.m)} · 걸어서 약 ${walkEst(dg ? Math.max(100, Math.round(x.m / 100) * 100) : x.m)}분(추정)`).join('<br>')]);
    else if (r.sd) rows.push(['가까운 지하철역', `직선 1.5km 안에 지하철역이 없어요`]);
    if (r.bus) rows.push(['버스정류장', esc(dg && r.bus.m != null && !r.bus.miss ? `직선 500m 안 ${r.bus.n5}곳 · 가장 가까운 정류장 직선 ${dm(r.bus.m)}(추정)` : busLine(r.bus))]);
    if (!rows.length) return '';
    return `<h2>주변 교통<small>${esc(lead)}</small></h2><dl class="jnr">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${/^가까운 지하철역/.test(k) ? v.split('<br>').map(esc).join('<br>') : v}</dd></div>`).join('')}</dl>`
      + `<p class="jnr-src">거리는 직선 거리이고, 걷는 시간은 추정(직선 × 1.3 ÷ 분당 67m)이라 실제 길은 더 걸릴 수 있어요. 출처: ${esc(busSrc(r.bus))}${r.stAsOf ? ' · ' + esc(r.stAsOf) + '(지하철역)' : ''}</p>`;
  }
  function css(doc) {
    doc = doc || (typeof document !== 'undefined' ? document : null);
    if (!doc || doc.getElementById('jnr-css')) return;
    const s = doc.createElement('style'); s.id = 'jnr-css';
    s.textContent = '.jnr{margin:8px 0 0}.jnr>div{display:grid;grid-template-columns:118px 1fr;gap:10px;padding:10px 0;border-top:1px solid #F0F1F3}.jnr>div:first-child{border-top:0}'
      + '.jnr dt{font-weight:700;color:#4E5968;font-size:14.5px}.jnr dd{margin:0;font-size:15px;color:#191F28;line-height:1.55;font-weight:600}'
      + '.jnr-src{font-size:12.5px;color:#5F6B7A;margin:10px 0 0;line-height:1.6}@media(max-width:420px){.jnr>div{grid-template-columns:1fr;gap:2px}}';
    doc.head.appendChild(s);
  }
  const API = { R, walkEst, mTxt, hav, tkey, bus, busLine, busSrc, sdOf, dongCenter, around, html, css, setFetch, SRC };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_NEAR = API;
})(typeof window !== 'undefined' ? window : globalThis);
