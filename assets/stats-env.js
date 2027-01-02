/* 집예보 통계 모음(/stats/) — AI 비서 도구를 화면에서 그대로 부르기 위한 '자료 창구'(E).
   대표 12/24 22:18 '집예보가 보유한 모든 통계를 고객들이 볼 수 있도록' · 계산은 반드시 AI 도구와 같은 함수(assets/assistant-tools.js run).
   여기서는 계산하지 않아요: 비서 화면(내 비서 화면의 HYE)과 같은 공개 자료 파일 경로만 열어 주고, 숫자는 도구가 만든 값을 그대로 보여 줘요.
   브라우저 window.JDJ_STATS_ENV, node require 둘 다(시험: tools/stats-hub-test.js). */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  /* 자료 주소: 다른 화면과 같은 규칙(window.JDJ_BASE — 운영은 같은 주인의 jangdaejang-data, 다른 주소에서는 공개 자료 주소) */
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const DATA = typeof window !== 'undefined' ? JB.DATA + 'data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/';
  /* 비서와 같은 허용 목록(assets/asst-data-tools.js AUX_RE) + 지역 통계 파일 */
  const NR_RE = /^(comm|land|offi|villa|house|rent|rent\/v|rent\/o|rent\/d)$/;
  function make(o) {
    o = o || {};
    const base = o.base || DATA, J = o.json, cache = {};
    if (typeof J !== 'function') throw Error('json');
    const get = p => cache[p] || (cache[p] = Promise.resolve().then(() => J(base + p)).then(j => { if (!j) delete cache[p]; return j || null; }, () => { delete cache[p]; return null; }));
    const ADT = o.ADT || root.JDJ_ADATA || req('./asst-data-tools.js');
    const AUX_RE = (ADT && ADT.AUX_RE) || /^(poi\/s\d\d|s\d\d_xy)$/;
    const E = {
      G: o.G || root.JDJ_GUIDE_CORE || req('./guide-core.js'), RSTAT: o.RSTAT || root.JDJ_RSTAT || req('./region-stats-core.js'),
      today: o.today || new Date().toISOString().slice(0, 10), months: [], dataAt: '', ix: null, sggList: [], sidoList: [], SC: [],
      sggName: c => ((E.ix && E.ix.sgg) || {})[c] ? E.ix.sgg[c].name : '',
      loadAux: p => AUX_RE.test(String(p)) ? get(p + '.json') : Promise.resolve(null),
      loadNR: (f, code) => NR_RE.test(String(f)) && /^(\d{5}|index)$/.test(String(code)) ? get(f + '/' + code + '.json') : Promise.resolve(null),
      repJ: p => get(String(p)).then(j => { if (!j) throw Object.assign(new Error(p), { status: 0 }); return j; }),   // 단지 대표값 붙이기(rep-core attachE)
      loadSido: sid => /^s\d\d$/.test(String(sid)) ? get(sid + '.json').then(j => (j && j.units) || []) : Promise.resolve([]),
      loadUnits: code => /^\d{5}$/.test(String(code)) ? (R => R && R.withRec ? R.withRec(code, get('price/' + code + '.json'), get) : get('price/' + code + '.json'))(root.JDJ_REP || req('./rep-core.js')).then(j => (j && j.units) || []) : Promise.resolve([]),
      loadRent: code => /^\d{5}$/.test(String(code)) ? get('rent/' + code + '.json') : Promise.resolve(null),
      wide: () => get('region/wide.json')
    };
    E.loadRentDj = code => E.loadRent(code);
    /* index.json(시·군·구 이름·자료 달) — 비서 화면 hyIx 와 같은 모양 */
    E.ixP = () => get('index.json').then(ix => {
      if (!ix) return null;
      if (!E.ix) {
        E.ix = ix; E.months = ix.months || []; E.dataAt = ix.updated || '';
        E.sggList = Object.keys(ix.sgg || {}).map(c => { const g = ix.sgg[c], sd = (ix.sido || []).filter(x => x.name === g.sido)[0] || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; });
        E.sidoList = (ix.sido || []).map(x => ({ name: x.name, short: x.short, id: x.id }));
      }
      return ix;
    });
    E.ready = () => E.ixP().then(() => E);
    E.file = get;
    return E;
  }
  const API = { make, DATA };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_STATS_ENV = API;
})(typeof window !== 'undefined' ? window : globalThis);
