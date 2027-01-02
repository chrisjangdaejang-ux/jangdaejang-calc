/* 요청한 지번을 지킴(engine #508) — 단지 열쇠 '시군구|동|지번|이름'이 목록에 없을 때, 이름이 같다는 것만으로 다른 지번의 단지를 말없이 열지 않음.
   쓰는 곳: 내 집 시세(mine/) · 전월세(jeonse/). window.JDJ_LOTKEEP / node require — 시험 tools/lot-keep-test.js */
(function (root) {
  'use strict';
  const base = n => String(n || '').replace(/\s*\([^()]*\d+\s*동[^()]*\)\s*$/, '').trim(), esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  /** 열쇠 · 목록(열쇠 → {al}) · mv(price/h 의 '동|지번|이름' → [대표 지번, 이름]) →
      {st:'same', key} 같은 지번에서 이름 표기만 바뀐 단지 · {st:'main', key, lot, main} 공개 자료가 대표 지번으로 묶은 단지(밝히고 엶) · {st:'none', lot, here:[같은 지번 단지], other:[이름이 같은 다른 지번 단지]} */
  function find(key, G, mv) {
    const [g, d, j, n] = String(key || '').split('|'), b = base(n), L = [...G.keys()].map(k => ({ k, p: k.split('|'), al: (G.get(k) || {}).al || [] })).filter(x => x.p[0] === g && x.p[1] === d), named = x => x.p[3] === n || x.p[3] === b || x.al.indexOf(n) >= 0;
    const here = L.filter(x => x.p[2] === j), s = here.filter(named); if (s.length === 1) return { st: 'same', key: s[0].k };
    const m = mv && mv[[d, j, n].join('|')]; if (m) { const k = [g, d, String(m[0]), m[1]].join('|'); if (G.has(k)) return String(m[0]) === j ? { st: 'same', key: k } : { st: 'main', key: k, lot: j, main: String(m[0]) }; }
    return { st: 'none', lot: j, dong: d, here: here.map(x => x.k), other: L.filter(x => x.p[2] !== j && named(x)).map(x => x.k) };
  }
  /** 오피스텔·빌라 열쇠 '동|지번|이름'이 목록에 없을 때 → {key} 같은 지번에서 이름이 같은 것 하나(또는 한쪽에 이름이 없고 후보가 하나) · {lot, dong, here} 가릴 수 없음 — 같은 지번 첫 건물을 자동으로 열지 않음 */
  const plain = (n, j) => { const s = String(n || '').replace(/\(\s*(산\s*)?\d+(-\d+)?\s*\)$/, '').replace(/\s+/g, ''); return s === String(j) || /^(산\s*)?\d+(-\d+)?$/.test(s) ? '' : s; };
  function pick(key, keys) {
    const [d, j, n] = String(key || '').split('|'), L = [...keys].filter(k => k.startsWith(d + '|' + j + '|')), w = plain(n, j), nm = k => plain(k.split('|').slice(2).join('|'), j), m = L.filter(k => nm(k) === w);
    if (m.length === 1) return { key: m[0] }; if (!m.length && L.length === 1 && (!w || !nm(L[0]))) return { key: L[0] };
    return { st: 'none', dong: d, lot: j, here: L, other: [] };
  }
  const mainSay = r => `신고된 지번은 ${r.lot}이고, 대표 지번 ${r.main}으로 묶어 보여 드려요.`;
  /** 못 찾았을 때 안내(고를 단추는 data-lk="열쇠"). what: '매매' | '전월세' */
  function noneHtml(r, what, off) {      // off = 열쇠 앞에 시군구가 있으면 1(아파트, 기본), 없으면 0
    const btn = (k, t) => `<button type="button" class="btn" data-lk="${esc(k)}" style="min-height:48px;margin:6px 6px 0 0">${esc(t)}</button>`, nm = k => off === 0 ? [''].concat(k.split('|')) : k.split('|');
    return `<b>${esc([r.dong, r.lot].filter(Boolean).join(' '))}의 ${esc(what)} 자료를 찾지 못했어요</b><span>최근 3년 ${esc(what)} 실거래가 없거나 단지 이름이 바뀌었을 수 있어요.</span>`
      + (r.here.length ? `<p style="margin:10px 0 0">같은 지번의 단지</p>` + r.here.map(k => btn(k, nm(k)[3] || `${nm(k)[1]} ${nm(k)[2]}`)).join('') : '')
      + (r.other.length ? `<p style="margin:10px 0 0">이름이 같은 다른 지번의 단지예요. 같은 단지인지는 확인되지 않았어요.</p>` + r.other.map(k => btn(k, `${nm(k)[3]} (${nm(k)[1]} ${nm(k)[2]})`)).join('') : '');
  }
  const API = { base, find, pick, mainSay, noneHtml };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.JDJ_LOTKEEP = API;
})(typeof window !== 'undefined' ? window : globalThis);
