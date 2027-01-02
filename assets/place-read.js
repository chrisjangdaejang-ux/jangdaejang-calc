/* 지역 이름 읽는 순서 한 곳(2027-01-02 — '보령시 청라면 신산리'가 인천 청라동으로, '강릉시 사천면 판교리'가 분당 판교로 읽히던 것).
   ① 공식 행정구역(시·도 → 시·군·구 → 읍·면·동 → 리)을 글 전체에서 가장 길게 이어지는 이름으로 먼저 맞춤. 앞에 말한 시·군·구가 있으면 그 안에서만 찾음
   ② 공식 이름으로 맞은 글자는 별칭(생활권 이름)이 다시 쓰지 못함  ③ 별칭은 남은 낱말이 통째로 같을 때만  ④ 그래도 둘 이상이면 부르는 쪽이 되물음
   부르는 곳: guide-core(placeOf·extract) · asst-rank regionOf · asst-market regionFind · ask-core regionOf · asst-req. 이름표는 assets/bjd.json·ri.json(행정안전부 법정동코드)
   window.JDJ_PLACE = { official, one, alias } */
(function (root) {
  'use strict';
  const N = s => String(s == null ? '' : s).replace(/\s+/g, ''), nodeReq = p => (typeof window === 'undefined' && typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const SEP = /[\s,，、·/|()[\]{}<>"'“”‘’!?？！.:;~]/;
  /* 이름 바로 뒤에 붙어도 이름이 끝난 것으로 보는 말: 조사 · 자리 말 · 부동산 말 */
  const JO = '(?:에서는|에서|에는|에게|에|의|은|는|이랑|이나|이고|이야|이에요|예요|이|가|도|만|을|를|과|와|랑|나|으로|로|부터|까지|쪽|요)';
  const LAND = '(?:역|근처|주변|인근|부근|일대|동네|역세권|상권|지역|안|내|아파트|오피스텔|빌라|연립|다세대|단독|다가구|주택|상가|사무실|원룸|투룸|전세|월세|전월세|매매|시세|집값|땅|토지|대지|건물|통건물|꼬마빌딩|공장|창고|분양권|입주권|분양|청약|재개발|재건축|투자|매물|집|거래|실거래)';
  const TAIL = new RegExp(`^(?:$|${JO}(?![가-힣])|${LAND})`);
  let BC = null, IXC = new Map();
  function dict(o) {
    const b = (o && o.bjd && o.bjd.d && o.bjd) || (o && o.BJD && o.BJD.d && o.BJD) || (root.JDJ_BJD && root.JDJ_BJD.d ? root.JDJ_BJD : null) || nodeReq('./bjd.json'), r = (root.JDJ_RI && root.JDJ_RI.g) || (nodeReq('./ri.json') || {}).g || {};
    if (!b) return null; if (BC && BC.b === b && BC.r === r) return BC;
    const sd = Object.entries(b.sd || {}).map(([c, L]) => [c, [...new Set([].concat(L, [].concat(L).filter(n => /^(서울|부산|대구|인천|광주|대전|울산|세종)$/.test(n)).map(n => n + '시')))].map(N).sort((x, y) => y.length - x.length)]);
    const gu = Object.entries(b.g || {}).map(([c, n]) => { const P = String(n).split(/\s+/), last = P[P.length - 1], city = P.length > 1 ? P[0] : ''; const stem = x => x.replace(/[시군구]$/, '');
      return { c, full: N(n), names: [...new Set([N(n), last].concat(city ? [city, stem(city) + last] : []))], bare: [stem(last), stem(city)].filter(x => x.length >= 2) }; });
    BC = { b, r, sd, gu, at: {} }; IXC = new Map(); return BC;
  }
  /** 시·군·구 하나의 읍·면·동 이름(긴 것 먼저)과 리 이름 */
  const emds = (D, c) => D.at[c] || (D.at[c] = [...new Set([].concat(D.b.d[c] || [], Object.keys(D.r[c] || {})))].sort((x, y) => y.length - x.length).map(e => ({ e, ri: D.r[c] && D.r[c][e] ? String(D.r[c][e]).split(' ').map(x => x + '리').sort((x, y) => y.length - x.length) : [] })));
  /** 글 → 이어진 공식 이름들 [{ codes, sido, gu(시·군·구를 말했는지), emd, ri, a, b(글자 자리) }] — 글 차례대로, 서로 겹치지 않게, 가장 긴 것 */
  function official(text, o) { const D = dict(o), t = String(text || ''); if (!D || !/[가-힣]/.test(t)) return []; let v = IXC.get(t); if (!v) { v = official0(t, D); if (IXC.size > 200) IXC.clear(); IXC.set(t, v); } return v.map(h => Object.assign({}, h, { codes: h.codes.slice() })); }   // 한 글을 여러 함수가 이어 읽으므로 최근 200개를 기억
  function official0(raw, D) {
    const S = [], P = [], st = []; let sep = true; for (let i = 0; i < raw.length; i++) { if (SEP.test(raw[i])) { sep = true; continue; } S.push(raw[i]); P.push(i); st.push(sep); sep = false; } const s = S.join('');
    const ok = e => e >= s.length || st[e] || TAIL.test(restTok(e)), restTok = e => { let k = e; while (k < s.length && (k === e || !st[k])) k++; return s.slice(e, k); };
    const from = p => { let best = null; const put = x => { if (x.b > p && ok(x.b) && (!best || x.b > best.b || (x.b === best.b && x.codes.length < best.codes.length))) best = x; };
      const heads = [[p, null, false]]; for (const [c, L] of D.sd) for (const n of L) if (s.startsWith(n, p)) { heads.push([p + n.length, c, true]); break; }
      for (const [q, sd] of heads) {
        if (sd && ok(q)) put({ codes: [], sido: sd, gu: '', emd: '', ri: '', b: q });
        const G = new Map(); for (const g of D.gu) { if (sd && g.c.slice(0, 2) !== sd) continue; for (const n of g.names) if (s.startsWith(n, q)) { const k = q + n.length; if (!G.has(k)) G.set(k, { L: [], bare: false }); G.get(k).L.push(g.c); } for (const n of g.bare) if (s.startsWith(n, q)) { const k = q + n.length; if (!G.has(k)) G.set(k, { L: [], bare: true }); G.get(k).L.push(g.c); } }
        if (sd === '36') G.set(q, { L: ['36110'], bare: false });
        for (const [k, { L, bare }] of G) { const cs = [...new Set(L)], hit = new Map(); if (!bare && k > q) put({ codes: cs, sido: sd || '', gu: s.slice(q, k), emd: '', ri: '', b: k });
          for (const c of cs) for (const { e, ri } of emds(D, c)) { if (!s.startsWith(e, k)) continue; const k2 = k + e.length, r = ri.find(x => s.startsWith(x, k2) && ok(k2 + x.length)); for (const [kk, rr] of [[k2, '']].concat(r ? [[k2 + r.length, r]] : [])) { const id = kk + '|' + e + '|' + rr; if (!hit.has(id)) hit.set(id, { codes: [], sido: sd || '', gu: s.slice(q, k) || '세종', emd: e, ri: rr, b: kk }); hit.get(id).codes.push(c); } }
          hit.forEach(put); } }
      return best && Object.assign(best, { a: p }); };
    const out = []; for (let p = 0; p < s.length;) { const h = st[p] ? from(p) : null; if (h) { out.push(h); p = h.b; while (p < s.length && !st[p]) p++; } else { p++; while (p < s.length && !st[p]) p++; } }
    /* 시·도만 따로 말한 것 뒤의 시·군·구('경남, 창원시')와 앞 시·군·구 뒤의 읍·면·동('제주시의 애월읍')은 위에서 이어 읽지 못함 → 시·도로 뒤 후보를 좁힘 */
    return out.map(h => Object.assign(h, { a: P[h.a], b: P[h.b - 1] + 1 }));
  }
  /** 시·군·구와 읍·면·동(리)까지 이어 말했고 한 곳으로 정해지면 { code, emd, ri } — 지역을 읽는 함수들이 맨 먼저 봄. 아니면 null(시·군·구까지만 말한 것·여러 곳은 부르는 쪽 규칙대로) */
  function one(text, o) { const H = official(text, o).filter(h => h.emd), cs = [...new Set(H.map(h => h.codes.join()))]; if (!H.length || cs.length !== 1 || H[0].codes.length !== 1) return null;
    const others = official(text, o).filter(h => !h.emd && h.gu && h.codes.indexOf(H[0].codes[0]) < 0); return others.length ? null : { words: H.map(h => String(text).slice(h.a, h.b)).join(' ').split(/\s+/), code: H[0].codes[0], a: H[0].a, b: H[0].b, sido: H[0].sido, emd: H.length === 1 ? H[0].emd : '', ri: H.length === 1 ? H[0].ri : '' }; }
  /** 여러 곳을 한 번에 말한 글('제주시 애월읍 하귀1리와 하귀2리'·'제주시 애월읍 하귀1리, 서귀포시 대정읍 신도리') → [{ codes, emd, ri }] 말한 차례대로. 뒤에 시·군·구나 읍·면을 빼고 이어 말한 것은 앞 것을 이어받음 */
  function areas(text, o) {
    const D = dict(o), t = String(text || ''), H = D ? official(t, o).filter(h => h.emd) : []; if (!H.length) return [];
    const out = [], J = new RegExp(`(?:${JO})$`), W = s => s.split(SEP).filter(Boolean);
    H.forEach((h, i) => { out.push({ codes: h.codes, emd: h.emd, ri: h.ri }); let last = h; const ws = W(t.slice(h.b, i + 1 < H.length ? H[i + 1].a : t.length));
      for (let k = 0; k < ws.length; k++) { const E = h.codes.length === 1 ? emds(D, h.codes[0]) : [], hit = w => { const e = E.find(x => x.e === w); if (e) { const n = ws[k + 1] && [ws[k + 1], ws[k + 1].replace(J, '')].find(z => e.ri.indexOf(z) >= 0); if (n) k++; return { emd: w, ri: n || '' }; } const p = E.find(x => x.e === last.emd); return p && p.ri.indexOf(w) >= 0 ? { emd: last.emd, ri: w } : null; };
        const r = hit(ws[k]) || hit(ws[k].replace(J, '')); if (r) { last = r; out.push({ codes: h.codes, emd: r.emd, ri: r.ri }); continue; }
        /* 말한 시·군·구에 없는 이름('장안구 정자동 영통동'의 영통동)도 빠뜨리지 않음 — 같은 시에 있으면 그곳만 */
        const b = /[가-힣0-9]{2,}(동|읍|면|가)$/.test(ws[k].replace(J, '')) ? bare(ws[k], o) || bare(ws[k].replace(J, ''), o) : null; if (b && !b.sido) { const ct = c => String(D.b.g[c] || '').split(' '), near = h.codes.length === 1 && ct(h.codes[0]).length > 1 ? b.codes.filter(c => ct(c)[0] === ct(h.codes[0])[0]) : []; out.push({ codes: near.length ? near : b.codes, emd: b.emd, ri: b.ri }); } } });
    const seen = new Set(); return out.filter(x => { const k = [x.codes.join(), x.emd, x.ri].join('|'); return !seen.has(k) && seen.add(k); });
  }
  /** 시·군·구를 말하지 않고 읍·면·동(리) 이름만 온 짧은 글('신사동'·'서울 신사동'·'서면') → { name, emd, ri, sido, codes } | null. '금호동'은 '금호동1가'처럼 가로 나뉜 곳도 같은 이름으로 봄. 글 전체가 이름일 때만(문장에는 쓰지 않음) */
  function bare(text, o) {
    const D = dict(o), t0 = N(text); if (!D || !t0) return null;
    const find = (t, sd) => { const codes = []; let emd = '', ri = ''; for (const g of D.gu) { if (sd && g.c.slice(0, 2) !== sd) continue; for (const x of emds(D, g.c)) { const r = x.ri.find(y => x.e + y === t); if (x.e === t || r || (/동$/.test(t) && x.e.startsWith(t) && /^\d+가$/.test(x.e.slice(t.length)))) { codes.push(g.c); emd = r ? x.e : t; ri = r || ''; break; } } }
      return codes.length ? { name: ri ? `${emd} ${ri}` : emd, emd, ri, sido: sd, codes, gu: D.gu.some(g => g.bare.indexOf(t) >= 0) } : null; };   // gu: 시·군·구 이름이기도 함('영동'=영동군)
    const w = find(t0, ''); if (w) return w;   // 글 전체가 이름인 것 먼저('대구면'을 대구 + 면으로 자르지 않게)
    for (const [c, L] of D.sd) for (const n of L) if (t0.startsWith(n) && t0.length > n.length) { const r = find(t0.slice(n.length), c); if (r) return r; }
    return null;
  }
  /** 별칭 표 T([{ w:[…], o:[{code}], no, old, map }])에서 글에 있는 것 하나 → { P, w } | null. ctx: map 별칭은 뒤 글이 이 꼴일 때만 */
  function alias(text, T, o, ctx) {
    const raw = String(text || ''), whole = (w, i) => { const pre = raw.slice(0, i), post = raw.slice(i + w.length); return (!pre || SEP.test(pre[pre.length - 1]) || /(^|[^가-힣])(광주|성남|분당|수원|용인|하남|송파|인천|화성|서구|서해구)$/.test(pre)) && (!post || SEP.test(post[0]) || TAIL.test((/^[가-힣A-Za-z0-9]+/.exec(post) || [''])[0])); };
    for (const P of T) if (P.old) for (const w of P.w) for (let i = raw.indexOf(w); i >= 0; i = raw.indexOf(w, i + 1)) if (whole(w, i)) return { P, w };   // 바뀌기 전 공식 구 이름('인천 서구')도 공식 이름 — 먼저 봄
    const H = official(raw, o).filter(h => h.gu || h.emd), said = [...new Set([].concat(...H.map(h => h.codes)))];
    for (const P of T) if (!P.old) for (const w of P.w) for (let i = raw.indexOf(w); i >= 0; i = raw.indexOf(w, i + 1)) {
      const post = raw.slice(i + w.length); if (!whole(w, i) || (P.no && P.no.test(post)) || (P.map && ctx && !ctx.test(post))) continue;
      if (H.some(h => i < h.b && i + w.length > h.a && h.emd)) continue;                                   // ② 공식 이름이 쓴 글자
      if (said.length && !P.o.some(x => said.indexOf(String(x.code)) >= 0)) continue;                       // ① 말한 시·군·구 밖의 생활권은 아님
      return { P, w }; }
    return null;
  }
  const API = { official, one, areas, bare, alias }; root.JDJ_PLACE = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
