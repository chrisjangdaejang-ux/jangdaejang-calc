/* 공매 공고(온비드) — 지도 '지역 분석' 한 줄 + 내 비서 공매 질문(engine 44 문서 81번, 대표 12/7 19:52 활용신청).
   자료: 공개 data/region/onbid.json (엔진 scripts/newapis.py build_onbid) =
     { at, from, to, n(입찰 진행·예정 부동산 공고 수), n_region, src, url, g: { 시군구 코드: [공고 수, 매각, 임대, [[공고명, 기관, 재산 종류, 입찰 마감 YYYYMMDDHHmm, 공고 번호]…5]] } }
   시군구는 공고명에 적힌 주소(시·도 + 시·군·구)로만 나눔 — 주소가 없는 공고는 지역에 넣지 않음(짐작 안 함).
   공고 하나에 물건이 여럿일 수 있어 '공고 n건'으로만 말함. 법원 경매는 공식 개방 자료가 없어 안내만. 사라·팔라는 말 없음.
   window.JDJ_ONBID = { load, setFetch, get, card, say, URL } / node require — 시험 tools/kcost-test.js */
(function (root) {
  'use strict';
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }, R = ''; if (typeof window !== 'undefined') { window.JDJ_BASE = b; if (R && window.fetch && !window.JDJ_R2 && typeof location !== 'undefined' && /^(chrisjangdaejang-ux\.github\.io|(www\.)?zipyebo\.com)$/.test(location.hostname)) (function (F, P, n) { var off = false; try { off = sessionStorage.getItem('jdj_r2_off') === '1'; } catch (e) {} var bad = function () { if (++n >= 2 && !off) { off = true; try { sessionStorage.setItem('jdj_r2_off', '1'); } catch (e) {} } }; window.JDJ_R2 = { base: R, from: P, off: function () { return off; } }; window.fetch = function (u, o) { var a = ''; try { if (!off && (typeof u === 'string' || u instanceof URL)) a = new URL(u, location.href).href; } catch (e) {} if (a.indexOf(P + 'data/') !== 0) return F.apply(window, arguments); var bk = function () { return F.call(window, a, o); }; return F.call(window, R + a.slice(P.length), o).then(function (x) { if (x.ok) return x; if (x.status !== 404) bad(); return bk(); }, function (e) { if (o && o.signal && o.signal.aborted) throw e; bad(); return bk(); }); }; })(window.fetch, new URL(b.DATA, location.href).href, 0); } return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const URL = JB.DATA + 'data/region/onbid.json';
  const ONBID = 'https://www.onbid.co.kr';
  const COURT = 'https://www.courtauction.go.kr';
  let FETCH = typeof fetch === 'function' ? (u => fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null)) : (() => Promise.resolve(null));
  let P = null;
  function setFetch(f) { FETCH = f; P = null; }
  function load() { return P || (P = Promise.resolve(FETCH(URL)).then(d => (d && d.g ? d : null), () => null)); }
  const n0 = v => Math.round(+v || 0).toLocaleString('ko-KR');
  const dt = s => { s = String(s || ''); return s.length >= 8 ? `${+s.slice(4, 6)}월 ${+s.slice(6, 8)}일` : ''; };
  const isoKo = s => { s = String(s || ''); return /^\d{4}-\d\d-\d\d/.test(s) ? `${s.slice(0, 4)}년 ${+s.slice(5, 7)}월 ${+s.slice(8, 10)}일` : s; };
  /** 시군구 코드 → { n, sale, lease, items:[{t, org, kind, end, no}], at, all } | { n:0 } | null(자료 없음) */
  async function get(code) {
    const D = await load(); if (!D) return null;
    const g = D.g[code];
    const base = { at: D.at, all: D.n, src: D.src || '한국자산관리공사 온비드 공고목록', url: D.url || ONBID };
    if (!g) return Object.assign({ n: 0, sale: 0, lease: 0, items: [] }, base);
    return Object.assign({ n: g[0], sale: g[1], lease: g[2], items: (g[3] || []).map(x => ({ t: x[0], org: x[1], kind: x[2], end: x[3], no: x[4] })) }, base);
  }
  /** 비서 한 문단 */
  function say(r, name, court) {
    if (!r) return '공매 공고 자료를 아직 불러오지 못했어요. 잠시 뒤 다시 물어봐 주세요.';
    const lead = r.n
      ? `${name} 주소가 적힌 부동산 공매 공고는 지금 ${n0(r.n)}건이 입찰 중이거나 곧 입찰해요(매각 ${n0(r.sale)}건 · 임대 ${n0(r.lease)}건).`
      : `지금 입찰 중·예정인 부동산 공매 공고 가운데 공고명에 ${name} 주소가 적힌 건은 없어요.`;
    return lead + ' 공고 하나에 물건이 여러 개일 수 있고, 권리관계(세입자·체납)는 공고문과 등기부로 꼭 확인해야 해요.'
      + (court ? ' 법원 경매는 공식 개방 자료가 없어 대법원 법원경매정보에서 직접 확인해 주세요.' : '');
  }
  /** 지도 '지역 분석' 한 줄 + 더 보기(접기) — rs-card 모양(region-stats-core 와 같은 디자인) */
  async function card(code, name, esc) {
    esc = esc || (s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]));
    const r = await get(code); if (!r) return '';
    const list = r.items.map(x => `<li><div class="rs-row"><span>${esc(x.t)}</span><b>${esc(dt(x.end))} 마감</b></div><small>${esc(x.org)} · ${esc(x.kind)}</small></li>`).join('');
    return `<div class="rs-card ob-card"><p class="rs-k">${esc(name || '')} 공매 물건</p>
      <p class="rs-main"><span>입찰 중·예정 공고</span> <b>${n0(r.n)}건</b></p><p class="rs-sub">${r.n ? `매각 ${n0(r.sale)} · 임대 ${n0(r.lease)} · ` : ''}${esc(isoKo(r.at))} 온비드 기준</p>
      <details class="rs-more"><summary>더 보기</summary>${list ? `<ul>${list}</ul>` : '<p class="rs-src">공고명에 이 지역 주소가 적힌 공고가 지금은 없어요.</p>'}
      <p class="rs-src">출처: <a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.src)}</a>. 공고명에 적힌 주소로만 지역을 나눠요(주소 없는 공고는 빠짐). 공고 하나에 물건이 여럿일 수 있어요. 법원 경매는 <a href="${COURT}" target="_blank" rel="noopener">대법원 법원경매정보</a>에서 확인해 주세요.</p></details></div>`;
  }
  const API = { URL, ONBID, COURT, load, setFetch, get, say, card, dt };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ONBID = API;
})(typeof window !== 'undefined' ? window : globalThis);
