/* 단지 관리비 — 지도 단지 카드·내 집 시세·내 비서가 같이 쓰는 표시(engine 44 문서 78번, 대표 12/7 19:52 활용신청).
   자료: 공개 data/kcost/{시·도 id}.json (엔진 scripts/newapis.py build_cost) =
     { ym: 'YYYYMM', src, note, g: { 시군구 코드: { 부과 달 YYYYMM: [㎡당 가운데값, 단지 수] } } — 같은 달 단지가 5곳 이상일 때만,
       u: { '시군구|동|지번'(한 지번에 단지가 여럿이면 '…|단지명'): [㎡당 월 관리비(공용+개별), 공용, 개별, 장기수선충당금 ㎡당, 기준 연월, 전용면적 합, [[큰 항목, ㎡당]…], K-apt 이름] } }
   숫자는 관리사무소가 K-apt 에 공개한 단지 전체 금액 ÷ 전용면적 합(원). 집마다 면적·사용량에 따라 달라요 — '어림'으로만 말함.
   계산은 곱하기·나누기만(새 점수·판정 없음). 자료가 없으면 칸을 숨김.
   window.JDJ_KCOST = { load, unit, setFetch, est, line, html, say, css } / node require — 시험 tools/kcost-test.js */
(function (root) {
  'use strict';
  const C = {};
  let FETCH = typeof fetch === 'function' ? (u => fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null)) : (() => Promise.resolve(null));
  function setFetch(f) { FETCH = f; for (const k in C) delete C[k]; }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n0 = v => Math.round(+v || 0).toLocaleString('ko-KR');
  const ymKo = ym => { const s = String(ym || ''); return s.length >= 6 ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월` : ''; };
  /* 만 원 단위 어림: 23만 원 · 9천 원 */
  const manWon = w => { w = Math.round(+w || 0); if (w >= 10000) { const m = Math.round(w / 1000) / 10; return `${Number.isInteger(m) ? m : m.toFixed(1)}만 원`; } return `${Math.round(w / 1000) || 1}천 원`; };
  function load(base, sd) {
    if (!sd) return Promise.resolve(null);
    if (!C[sd]) C[sd] = Promise.resolve(FETCH(base + 'kcost/' + sd + '.json')).then(j => (j && j.u ? j : null), () => null);
    return C[sd];
  }
  /* key: '시군구|동|지번', apt: 우리 단지 이름 → { t, c, i, l, ym, area, big, nm, code } | null */
  function unit(F, key, apt) {
    if (!F || !F.u || !key) return null;
    const r = (apt && F.u[key + '|' + apt]) || F.u[key];
    if (!r || !(r[0] > 0)) return null;
    return { t: r[0], c: r[1], i: r[2], l: r[3], ym: r[4], area: r[5], big: r[6] || [], nm: r[7] || '', code: String(key).split('|')[0] };
  }
  /* 면적(전용 ㎡)을 넣으면 한 달 어림 — 면적을 모르면 84㎡ 로 */
  /* 대표 12/26 13:03: 3.3㎡당으로(㎡당 × 3.305785, 원 단위는 백 원 단위 반올림 — assets/unit-py.js wonText 와 같은 규칙), K-apt 공식 ㎡당은 괄호 */
  const py = w => { const v = Math.round((+w || 0) * 3.305785 / 100) * 100; return v >= 1e4 ? `${Math.floor(v / 1e4).toLocaleString('ko-KR')}만${v % 1e4 ? ' ' + (v % 1e4).toLocaleString('ko-KR') : ''}원` : `${v.toLocaleString('ko-KR')}원`; };
  function est(o, area) { const a = +area > 10 && +area < 400 ? +area : 84; return { a: Math.round(a), w: o.t * a, l: o.l ? o.l * a : null }; }
  /* 같은 지역, 같은 부과 달 단지들의 가운데값과 비교 → '2026년 10월에 부과된 송파구 단지 40곳의 가운데값…' | null.
     달마다 난방·전기 요금이 달라 다른 달과는 비교하지 않음(engine #316). 그 달 단지가 5곳이 안 되거나, 달을 나누지 않은 예전 파일이면 비교를 보여 주지 않음 */
  function cmp(o, F, gu) {
    const G = F && F.g && F.g[o.code], g = G && !Array.isArray(G) && typeof G === 'object' ? G[o.ym] : null; if (!Array.isArray(g) || !(+g[1] >= 5) || !(g[0] > 0)) return null;
    const p = Math.round((o.t / g[0] - 1) * 100), who = `${ymKo(o.ym)}에 부과된 ${gu || '이 지역'} 단지 ${n0(g[1])}곳의 가운데값(3.3㎡당 ${py(g[0])})`;
    return { med: g[0], n: +g[1], ym: o.ym, p, t: Math.abs(p) < 5 ? `${who}과 비슷해요` : `${who}보다 ${Math.abs(p)}% ${p > 0 ? '높아요' : '낮아요'}` };
  }
  /* 자료가 없는 단지의 어림 기준: 같은 동, 없으면 같은 지역. 둘 다 '같은 달 단지 5곳 이상'일 때만, 가장 최근 달로 → { per, n, ym, dong } | null */
  function around(F, code, dong) {
    const by = {}, pre = `${code}|${dong}|`, med = a => { const x = a.slice().sort((p, q) => p - q), k = x.length; return k % 2 ? x[(k - 1) / 2] : Math.round((x[k / 2 - 1] + x[k / 2]) / 2); };
    Object.keys(F && F.u || {}).forEach(k => { const r = F.u[k]; if (k.indexOf(pre) === 0 && r && r[0] > 0 && /^\d{6}$/.test(String(r[4]))) (by[r[4]] = by[r[4]] || []).push(r[0]); });
    const d = Object.keys(by).filter(m => by[m].length >= 5).sort().pop(); if (d) return { per: med(by[d]), n: by[d].length, ym: d, dong: 1 };
    const G = F && F.g && F.g[code]; if (!G || Array.isArray(G) || typeof G !== 'object') return null;
    const m = Object.keys(G).filter(x => /^\d{6}$/.test(x) && Array.isArray(G[x]) && +G[x][1] >= 5 && G[x][0] > 0).sort().pop(); return m ? { per: G[m][0], n: +G[m][1], ym: m, dong: 0 } : null;
  }
  const winter = ym => /(11|12|01|02|03)$/.test(String(ym || ''));
  /* 카드 한 줄: { v: '전용 84㎡ 월 약 23만 원', s: '㎡당 2,750원 · 2026년 10월 · K-apt' } */
  function line(o, area) {
    if (!o) return null;
    const e = est(o, area);
    return { v: `전용 ${e.a}㎡ 월 약 ${manWon(e.w)}`, s: `3.3㎡당 ${py(o.t)}(㎡당 ${n0(o.t)}원) · ${ymKo(o.ym)} 부과분 · 단지 평균` };
  }
  /* 더 보기(접기) 안쪽 */
  function html(o, F, area, gu) {
    if (!o) return '';
    const e = est(o, area), c = cmp(o, F, gu);
    const rows = [
      ['공용 관리비(3.3㎡당)', `${py(o.c)}(㎡당 ${n0(o.c)}원)`, '인건비·청소·경비·승강기 등 단지 전체가 함께 내는 몫'],
      ['개별 사용료(3.3㎡당)', `${py(o.i)}(㎡당 ${n0(o.i)}원)`, '난방·전기·수도·가스 등 쓴 만큼'],
    ];
    if (o.l) rows.push(['장기수선충당금(3.3㎡당)', `${py(o.l)}(㎡당 ${n0(o.l)}원)`, `전용 ${e.a}㎡면 월 약 ${manWon(e.l)} — 관리비와 따로 쌓는 큰 수리 대비 돈(세입자가 냈으면 이사 갈 때 집주인에게 돌려받아요)`]);
    if (c) rows.push(['같은 지역과 비교', c.p > 0 ? `+${c.p}%` : `${c.p}%`, c.t]);
    const big = (o.big || []).map(b => `${esc(b[0])} ${py(b[1])}`).join(' · ');
    return `<dl class="jkc">${rows.map(r => `<div><dt>${esc(r[0])}</dt><dd><b>${esc(r[1])}</b><small>${esc(r[2])}</small></dd></div>`).join('')}</dl>`
      + (big ? `<p class="jkc-big">가장 큰 항목(3.3㎡당): ${big}</p>` : '')
      + `<p class="jkc-src">출처: ${esc((F && F.src) || '국토교통부 공동주택관리정보시스템(K-apt)')} · ${esc(ymKo(o.ym))} 부과분. 단지 전체 금액 ÷ 전용면적 합이라 집마다 면적·사용량에 따라 달라요.${winter(o.ym) ? ' 겨울 달은 난방비 때문에 더 나와요.' : ' 겨울(11~3월)엔 난방비로 더 나와요.'}</p>`;
  }
  /* 비서 한 문단 */
  function say(o, F, area, apt, gu) {
    const e = est(o, area), c = cmp(o, F, gu);
    return `${apt || o.nm} 관리비는 ${ymKo(o.ym)} 부과분 기준 전용 3.3㎡당 월 ${py(o.t)}(㎡당 ${n0(o.t)}원)이에요(공용 관리비 ${py(o.c)} + 개별 사용료 ${py(o.i)}, 3.3㎡당). `
      + `전용 ${e.a}㎡면 한 달 약 ${manWon(e.w)} 정도예요.`
      + (o.l ? ` 이와 별도로 장기수선충당금이 3.3㎡당 ${py(o.l)}(전용 ${e.a}㎡ 월 약 ${manWon(e.l)}) 쌓여요.` : '')
      + (c ? ` ${c.t}.` : '')
      + ` 단지 전체 금액을 면적으로 나눈 평균이라 집마다 다르고, ${winter(o.ym) ? '이 달은 겨울이라 난방비가 들어 있어요' : '겨울엔 난방비로 더 나와요'}.`;
  }
  function css() {
    if (typeof document === 'undefined' || document.getElementById('jkc-css')) return;
    const s = document.createElement('style'); s.id = 'jkc-css';
    s.textContent = '.jkc{margin:6px 0 0;display:grid;gap:6px}.jkc>div{display:grid;grid-template-columns:minmax(96px,38%) 1fr;gap:8px;align-items:baseline}.jkc dt{font-size:13px;color:var(--sub,#4E5968);margin:0}.jkc dd{margin:0;font-size:14px}.jkc dd small{display:block;font-size:12px;color:var(--sub2,#6B7684);line-height:1.45;margin-top:1px}.jkc-big{font-size:12.5px;color:var(--sub,#4E5968);margin:8px 0 0;line-height:1.5}.jkc-src{font-size:12px;color:var(--sub2,#6B7684);margin:6px 0 0;line-height:1.5}details.jkc-more>summary{cursor:pointer;color:var(--blue,#3182F6);font-size:13px;font-weight:700;list-style:none;min-height:32px;display:inline-flex;align-items:center}details.jkc-more>summary::-webkit-details-marker{display:none}';
    document.head.appendChild(s);
  }
  const API = { load, unit, setFetch, est, cmp, around, line, html, say, css, manWon, ymKo };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_KCOST = API;
})(typeof window !== 'undefined' ? window : globalThis);
