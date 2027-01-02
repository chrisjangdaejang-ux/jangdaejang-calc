/* 지역 이름 읽는 순서 한 곳(2027-01-02 — '보령시 청라면 신산리'가 인천 청라동으로, '강릉시 사천면 판교리'가 분당 판교로 읽히던 것).
   ① 공식 행정구역(시·도 → 시·군·구 → 읍·면·동 → 리)을 글 전체에서 가장 길게 이어지는 이름으로 먼저 맞춤. 앞에 말한 시·군·구가 있으면 그 안에서만 찾음
   ② 공식 이름으로 맞은 글자는 별칭(생활권 이름)이 다시 쓰지 못함  ③ 별칭은 남은 낱말이 통째로 같을 때만  ④ 그래도 둘 이상이면 부르는 쪽이 되물음
   부르는 곳: guide-core(placeOf·extract) · asst-rank regionOf · asst-market regionFind · ask-core regionOf · asst-req. 이름표는 assets/bjd.json·ri.json(행정안전부 법정동코드)
   시·군·구를 말하지 않은 글은 scan 으로(낱말 통째로, 여러 곳이면 모두)
   window.JDJ_PLACE = { official, one, areas, bare, scan, alias } */
(function (root) {
  'use strict';
  const N = s => String(s == null ? '' : s).replace(/\s+/g, ''), nodeReq = p => (typeof window === 'undefined' && typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const SEP = /[\s,，、·/|()[\]{}<>"'“”‘’!?？！.:;~]/;
  /* 이름 바로 뒤에 붙어도 이름이 끝난 것으로 보는 말: 조사 · 자리 말 · 부동산 말 */
  const JO = '(?:에서는|에서|에는|에게|에|의|은|는|이랑|이나|이고|이야|이에요|예요|이|가|도|만|을|를|과|와|랑|나|으로|로|부터|까지|쪽|요)';
  const LAND = '(?:역|근처|주변|인근|부근|일대|동네|역세권|상권|지역|안|내|아파트|오피스텔|빌라|연립|다세대|단독|다가구|주택|상가|사무실|원룸|투룸|전세|월세|전월세|매매|시세|집값|땅|토지|대지|건물|통건물|꼬마빌딩|공장|창고|분양권|입주권|분양|청약|재개발|재건축|투자|매물|집|거래|실거래|말고|빼고|빼|제외|아니고|아닌)';
  const TAIL = new RegExp(`^(?:$|${JO}(?![가-힣])|${LAND})`);
  let BC = null, IXC = new Map();
  function dict(o) {
    const b = (o && o.bjd && o.bjd.d && o.bjd) || (o && o.BJD && o.BJD.d && o.BJD) || (root.JDJ_BJD && root.JDJ_BJD.d ? root.JDJ_BJD : null) || nodeReq('./bjd.json'), r = (root.JDJ_RI && root.JDJ_RI.g) || (nodeReq('./ri.json') || {}).g || {};
    if (!b) return null; if (BC && BC.b === b && BC.r === r) return BC;
    const sd = Object.entries(b.sd || {}).map(([c, L]) => [c, [...new Set([].concat(L, [].concat(L).filter(n => /^(서울|부산|대구|인천|광주|대전|울산|세종)$/.test(n)).map(n => n + '시')))].map(N).sort((x, y) => y.length - x.length)]);
    const gu = Object.entries(b.g || {}).map(([c, n]) => { const P = String(n).split(/\s+/), last = P[P.length - 1], city = P.length > 1 ? P[0] : ''; const stem = x => x.replace(/[시군구]$/, '');
      return { c, full: N(n), names: [...new Set([N(n), last].concat(city ? [city, stem(city) + last] : []))], bare: [stem(last), stem(city)].filter(x => x.length >= 2) }; });
    const gi = new Map(); for (const g of gu) for (const [L, bare] of [[g.names, false], [g.bare, true]]) for (const n of L) { if (!gi.has(n[0])) gi.set(n[0], []); gi.get(n[0]).push([n, g.c, bare]); }   // 첫 글자로 묶은 시·군·구 이름(낱말마다 256곳을 모두 견주지 않게)
    BC = { b, r, sd, gu, gi, at: {} }; IXC = new Map(); return BC;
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
        const G = new Map(); for (const [n, c, bare] of D.gi.get(s[q]) || []) { if ((sd && c.slice(0, 2) !== sd) || !s.startsWith(n, q)) continue; const k = q + n.length; if (!G.has(k)) G.set(k, { L: [], bare }); G.get(k).L.push(c); }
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
  function one(text, o) { const H = official(text, o).filter(h => h.emd), cs = [...new Set(H.map(h => h.codes.join()))]; if (!H.length) { const w = where(text, o); return w && w.code ? w : null; } if ( cs.length !== 1 || H[0].codes.length !== 1) return null;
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
  /* 동 이름이면서 보통 말이기도 한 것('가격 변동'·'서면 계약') — 바로 뒤가 부동산 말이거나 글이 거기서 끝날 때만. 앞 것은 글 맨 앞이거나 시·도 바로 뒤(또는 시·군·구가 정해진 때)일 때만 지역으로 봄 */
  const WORD1 = /^(이동|수동|작동|전동|합동|행동|변동|연동|유동|부동|구동|시동|파동|능동|화동|추동|선동|항동|대동|원동)$/, WORD2 = /^(서면|내면|전면|상면|상동)$/;
  const LAND2 = /^(?:에서|의|에)?(?:근처|주변|일대|아파트|오피스텔|빌라|연립|다세대|단독|다가구|주택|상가|사무실|원룸|투룸|전월세|(?:전세|월세|매매)(?!계약)|시세|집값|땅|토지|건물|통건물|꼬마빌딩|공장|창고|분양|재개발|재건축|매물|실거래)/;
  const NEG = /^\s*(?:은|는|을|를)?\s*(?:말고|빼고|빼|제외|아니고|아닌)/;
  /** 시·군·구를 말하지 않아도 글 속 공식 이름을 모두 읽음 → 말한 차례대로 [{ codes, emd, ri, gu, sido, a, b, stem, neg }]
      시·군·구부터 이어 말한 것은 official 그대로. 나머지 낱말은 읍·면+리, 읍·면·동을 낱말 통째로 맞춤(긴 것 먼저). 후보가 여럿이면 codes 에 모두 — 앞에 말한 시·도, 시·군·구가 있으면 그 안으로 좁힘
      stem = 꼬리 뗀 시·군·구와도 같은 이름('영동' = 영동군)일 때 그 코드. 정하지 말고 그곳을 첫 후보로 물을 것 · neg = 1 '말고·빼고'가 붙음
      o.codes = 이미 정해진 시·군·구: 그 안의 이름만 찾고, 리만 말한 것도 읽음('하귀리' → ri '하귀리', 읍·면이 하나면 emd) */
  function scan(text, o) {
    const D = dict(o), raw = String(text || ''); if (!D || !/[가-힣]/.test(raw)) return [];
    if (!D.E) { const E = D.E = new Map(), put = (k, e, c, r) => { const L = E.get(k) || []; if (!L.length) E.set(k, L); if (!L.some(x => x.c === c)) L.push({ c, e, r }); }; for (const g of D.gu) for (const x of emds(D, g.c)) { put(x.e, x.e, g.c, ''); const m = /^(.+동)\d+가$/.exec(x.e); if (m) put(m[1], m[1], g.c, ''); x.ri.forEach(r => put(x.e + r, x.e, g.c, r)); }
      D.len = Math.max(...[...E.keys()].map(k => k.length)); D.stem = new Map(); for (const g of D.gu) for (const w of g.bare) if (E.has(w)) D.stem.set(w, [...new Set((D.stem.get(w) || []).concat(g.c))]); }
    const IN = o && Array.isArray(o.codes) && o.codes.length ? o.codes.map(String) : null, RL = new Map();
    if (IN) for (const c of IN) for (const x of emds(D, c)) for (const r of x.ri) for (const k of new Set([r, r.replace(/\d+리$/, '리')])) { const L = RL.get(k) || []; RL.set(k, L); if (!L.some(y => y.c === c && y.e === x.e)) L.push({ c, e: x.e, r: k }); }
    const H = official(raw, o).map(h => ({ codes: h.codes, emd: h.emd, ri: h.ri, gu: h.gu, sido: h.sido, a: h.a, b: h.b, stem: [] })), S = [], P = [], st = []; let sep = true;
    for (let i = 0; i < raw.length; i++) { if (SEP.test(raw[i])) { sep = true; continue; } S.push(raw[i]); P.push(i); st.push(sep); sep = false; }
    const s = S.join(''), tok = e => { let k = e; while (k < s.length && (k === e || !st[k])) k++; return s.slice(e, k); }, ok = e => e >= s.length || st[e] || TAIL.test(tok(e));
    for (let p = 0; p < s.length; p++) {
      const sd = H.find(h => h.sido && !h.gu && !h.emd && h.b === P[p - 1] + 1), at = P[p], own = st[p] && H.find(h => h.a === at && !h.emd); if (!(st[p] || sd) || (!own && H.some(h => at >= h.a && at < h.b))) continue;   // own: '세종로'(종로구)를 '세종' + '로'로 읽은 것 — 더 긴 공식 이름이 이김
      for (let n = Math.min(D.len, s.length - p); n >= 2; n--) { const w = s.slice(p, p + n); let L = D.E.get(w); if (IN) { L = (L || []).filter(x => IN.indexOf(x.c) >= 0); if (!L.length) L = RL.get(w); } if (!L || !L.length || !ok(p + n)) continue; if (own && P[p + n - 1] + 1 <= own.b) break; if (own) H.splice(H.indexOf(own), 1);
        if (!L[0].r && p + n < s.length && (WORD1.test(w) || WORD2.test(w)) && !LAND2.test(s.slice(p + n)) && !NEG.test(s.slice(p + n))) break; if (WORD1.test(w) && p > 0 && !sd && !(IN && p + n < s.length)) break;
        const b = P[p + n - 1] + 1, pre = H.filter(h => h.b <= at), inn = [...new Set(L.map(x => x.c))], G = pre.filter(h => h.gu && h.codes.length), z = sd ? sd.sido : ''; let codes = inn, stem = IN ? [] : (D.stem.get(w) || []).slice(), gu = '';
        for (const h of G.slice().reverse()) { const c = inn.filter(x => h.codes.indexOf(x) >= 0); if (c.length) { codes = c; stem = []; gu = h.gu; break; } }
        if (!gu && z) { const c = inn.filter(x => x.slice(0, 2) === z), t = stem.filter(x => x.slice(0, 2) === z); if (c.length || t.length) { codes = c; stem = t; } }
        const a = sd && !gu ? sd.a : at, es = [...new Set(L.map(x => x.e))]; if (sd && !gu) H.splice(H.indexOf(sd), 1);
        H.push(codes.length ? { codes, emd: es.length === 1 ? es[0] : '', ri: L[0].r, gu, sido: z, a, b, stem } : { codes: stem, emd: '', ri: '', gu: w, sido: z, a, b, stem: [] }); break; } }
    return H.sort((x, y) => x.a - y.a).map(h => Object.assign(h, { neg: NEG.test(raw.slice(h.b)) ? 1 : 0 }));
  }
  /* 여러 곳에 있는 이름: SEOUL 은 서울로 보고 그렇다고 밝힘(총괄 1/2), FIRST 는 되물을 때 첫 후보(서면 = 부산 부전동·전포동) */
  const SEOUL = { 목동: '11470', 창동: '11320' }, FIRST = { 금호동: '11200', 서면: '26230' };
  /* 꼬리 뗀 시·군·구와 읍·면·동이 같은 이름(전국 7개: 성동·강동·안동·남동·일산동·영동·하동) — 이 셋은 시·군·구로 답하고 그 기준을 밝힘, 나머지는 되묻되 시·군·구가 첫 후보(총괄 1/2) */
  const GU1 = { 안동: '47170', 강동: '11740', 성동: '11200' };
  /** 시·군·구를 말하지 않은 글의 읍·면·동(리)이 가리키는 곳 — 한 곳이면 { code, words, a, b, sido, emd, ri }(one 과 같은 모양), 여러 곳이면 { amb: [코드…], name, a, b }, 해당 없으면 null.
      시·군·구를 어디든 말했으면(꼬리 뗀 이름도) null — 그쪽 규칙이 정함. '평창동 시세'를 평창군으로, '개포면 황산리'를 강남구로 읽던 것(1/2) */
  function where(text, o) {
    const H = scan(text, o), D = dict(o), raw = String(text || ''); if (!D || !H.some(h => h.emd)) return null; if (H.some(h => h.gu)) return null;
    const F = H.filter(h => h.emd && !h.neg); if (!F.length) return null;
    const rest = raw.split('').map((c, i) => (H.some(h => i >= h.a && i < h.b) ? ' ' : c)).join('').split(SEP).filter(Boolean);
    if (!D.B2) { D.B2 = [...new Set([].concat(...D.gu.map(g => g.bare)))]; } if (rest.some(w => D.B2.some(n => w.startsWith(n) && TAIL.test(w.slice(n.length)) && !(D.E.get(n) && WORD1.test(n))))) return null;
    let cs = F[0].codes; F.slice(1).forEach(h => { cs = cs.filter(c => h.codes.indexOf(c) >= 0); }); if (!cs.length) return null;
    { const z = H.map(h => h.sido).find(Boolean); if (z) { cs = cs.filter(c => c.slice(0, 2) === z); if (!cs.length) return null; } }   // 말한 시·도에 없는 이름('부산 서면')은 여기서 정하지 않음
    const f = F[0], sd = F.map(h => h.sido).find(Boolean) || '', name = f.ri ? `${f.emd} ${f.ri}` : f.emd, stem = F.length === 1 ? f.stem : [], hit = c => ({ words: F.map(h => raw.slice(h.a, h.b)).join(' ').split(/\s+/), code: c, a: f.a, b: f.b, sido: sd, emd: F.length === 1 ? f.emd : '', ri: F.length === 1 ? f.ri : '' });
    if (stem.length && stem.indexOf(GU1[name]) >= 0) return Object.assign(hit(GU1[name]), { emd: '', ri: '', gu1: name });
    if (!stem.length && cs.length === 1) return hit(cs[0]); if (!sd && F.length === 1 && cs.indexOf(SEOUL[name]) >= 0) return hit(SEOUL[name]);
    const f1 = sd || F.length > 1 ? '' : FIRST[name] || ''; return { amb: [...new Set([].concat(stem, f1 ? [f1] : [], cs))], stem, name, a: f.a, b: f.b };
  }
  const COMMON = /^(토지|대지|임대|투자|공장|주택|상가|건물|원룸|전세|월세|매매)$/;   // 꼬리 뗀 동 이름과 같아도 부동산 말로 봄('구례군 토지' = 토지면이 아니라 땅)
  const stems = D => D.at0 || (D.at0 = new Set([].concat(...D.gu.map(g => [].concat(g.bare, emds(D, g.c).map(x => x.e.replace(/\d+가$/, '').replace(/(동|읍|면|로)$/, '')))))));
  /* 지역 칸에 섞여 와도 지역 이름이 아닌 말 — '찾지 못했다'고 하지 않음 */
  const NOTP = new RegExp(`^(?:${LAND.slice(3, -1)}|전체|전부|모든|기준|일원|소재|위치|권역|권|시내|도심|외곽|투자|급매|급매물|추천|유망|저평가|신축|구축|준신축|대단지|소형|중형|대형|중소형|학군|초품아|역세권|갭|갭투자|실거주|임대|수익형|최고가|최저가|순위|평균|가격|금액|예산|평형|평|억|억대|이하|이상|미만|대|등|및|또는|와|과|의|에|도|시|군|구|동|대한민국|한국|전국|수도권|\\d[\\d.,~-]*(?:억|만|천|평|평대|㎡|평형|년|개월|대|원)*)+$`);
  /** 지역 칸 글에서 공식 이름·시·군·구를 뺀 뒤 남은 낱말을 풂 → { codes(그 시·군·구 또는 시·도 안 전부), wide(지금 기준이 되는 곳 글자), hit:{ w, code, dong } | null, many:{ w, L:[{code, dong}] } | null, left:[못 읽은 낱말] } · 시·도, 시·군·구를 하나도 말하지 않았으면 null
      '유성구 도룡'처럼 꼬리 뗀 읍·면·동(리)은 그 안에 하나뿐일 때만 hit, 여럿이면 many. left 가 있으면 부르는 쪽은 넓힌 것을 꼭 밝힘(말없이 넓히지 않음, 1/2) */
  function rest(text, o) {
    const D = dict(o), raw = String(text || ''); if (!D || !/[가-힣]/.test(raw)) return null; let H = scan(raw, Object.assign({}, o, { codes: null }));
    H.forEach(h => { if (h.sido && h.emd && !h.gu && !h.codes.some(c => c.slice(0, 2) === h.sido)) { const n = D.sd.find(x => x[0] === h.sido)[1].find(x => raw.slice(h.a).startsWith(x)) || ''; Object.assign(h, { codes: [], emd: '', ri: '', stem: [], b: h.a + n.length }); } });   // 말한 시·도에 없는 동('부산 청담동'·'세종 연동')은 시·도만 읽힌 것 — 동은 아래에서 다시 풀거나 못 찾았다고 밝힘
    { const s36 = H.find(h => h.sido === '36'), g0 = H.find(h => h.gu) || s36, gc = g0 ? (g0.codes.length ? g0.codes : g0 === s36 ? ['36110'] : []) : []; if (g0) H = H.filter(h => h === g0 || h.gu || (h.emd ? !gc.length || h.codes.some(c => gc.indexOf(c) >= 0) : h.a < g0.a)); }   // 시·군·구 뒤의 '대전·부산'은 시·도가 아니라 그 군의 면(담양군 대전면·장흥군 부산면)
    const g1 = [...new Set([].concat(...H.filter(h => h.gu).map(h => h.codes)))], inG = b => g1.some(c => emds(D, c).some(x => x.e.replace(/(동|읍|면)$/, '') === b));   // '중앙로'의 '로'는 말한 시·군·구에 중앙동이 있을 때만 조사로 봄
    const ws = raw.split('').map((c, i) => (H.some(h => i >= h.a && i < h.b) ? ' ' : c)).join('').split(SEP).filter(Boolean).map(w => w.replace(new RegExp(`(?<=[가-힣]{2})${JO}$`), (m, i) => { const b = w.slice(0, i); return !stems(D).has(w) && ((m === '로' ? inG(b) : stems(D).has(b)) || NOTP.test(b) || D.gu.some(g => g.names.indexOf(b) >= 0)) ? '' : m; })), G = H.filter(h => h.gu && h.codes.length), sd = (H.find(h => h.sido) || {}).sido || ''; let codes = G.length ? [...new Set([].concat(...G.map(h => h.codes)))] : [], wide = G.map(h => raw.slice(h.a, h.b)).join(' '); if (!codes.length && sd === '36') { codes = ['36110']; wide = '세종'; }
    const left0 = [], inn = w => codes.length && codes.length < 20 && codes.some(c => emds(D, c).some(x => x.e.replace(/\d+가$/, '').replace(/(동|읍|면|로)$/, '') === w)); for (const w of ws) { if ((G.length || sd === '36') && inn(w) && !COMMON.test(w)) { left0.push(w); continue; } const g = D.gu.filter(x => x.bare.indexOf(w) >= 0 && (!sd || x.c.slice(0, 2) === sd)).map(x => x.c), both = codes.filter(c => g.indexOf(c) >= 0); if (g.length && (!codes.length || both.length)) { codes = both.length ? both : g; wide = (wide + ' ' + w).trim(); } else if (!NOTP.test(w)) left0.push(w); }
    if (!codes.length && sd) { codes = D.gu.filter(x => x.c.slice(0, 2) === sd).map(x => x.c); wide = D.sd.find(x => x[0] === sd)[1].slice().sort((x, y) => x.length - y.length)[0]; } if (!codes.length) return null;
    const emd = H.filter(h => h.emd), out = { codes, wide, emd: emd.length ? raw.slice(emd[0].a, emd[0].b) : '', hit: null, many: null, left: [] };
    for (const w of left0) { const L = []; for (const c of codes) for (const x of emds(D, c)) { const e = x.e; if (emd.length) { if (x.e === emd[0].emd && !emd[0].ri) { const R = [...new Set(x.ri.filter(r => r.replace(/\d*리$/, '') === w).map(r => r.replace(/\d+리$/, '리')))]; R.forEach(r => L.push({ code: c, dong: `${e} ${r}` })); } continue; }
        const m = /^(.+동)\d+가$/.exec(e), f = m ? m[1] : e; if (f.replace(/(동|읍|면)$/, '') === w || (/\d+가$/.test(e) && !m && e.replace(/(로)?\d+가$/, '') === w)) { if (!L.some(y => y.code === c && y.dong === f)) L.push({ code: c, dong: f }); } }
      if (L.length === 1 && !out.hit && !out.many) out.hit = Object.assign({ w }, L[0]); else if (L.length > 1 && !out.hit && !out.many) out.many = { w, L }; else out.left.push(w); }
    return out;
  }
  /** 문장에서 시·군·구 바로 뒤에 온 꼬리 뗀 읍·면·동('강남구 대치 아파트 시세 알려줘') → rest 의 hit·many 모양 | null. 문장의 나머지 말은 지역으로 보지 않음 */
  function next(text, o) {
    const raw = String(text || ''), h = scan(raw, o).filter(x => x.gu && !x.emd).pop(); if (!h) return null; const w = (raw.slice(h.b).replace(/^(?:의|에|에서)?\s+/, ' ').trim().split(SEP)[0] || ''); if (!/^[가-힣]{2,6}$/.test(w) || !/^(?:의|에|에서)?\s/.test(raw.slice(h.b))) return null;
    const R = rest(raw.slice(h.a, h.b) + ' ' + w, o); return R && !R.left.length && (R.hit || R.many) ? { hit: R.hit, many: R.many, a: h.a, b: raw.indexOf(w, h.b) + w.length } : null;
  }
  /** '성수동' → 그 구의 ['성수동1가','성수동2가'] · 가로 나뉘지 않은 동은 그대로 */
  function family(c, emd, o) { const D = dict(o), L = D ? emds(D, c).map(x => x.e).filter(e => e === emd || (/동$/.test(emd) && e.startsWith(emd) && /^\d+가$/.test(e.slice(emd.length)))).sort() : []; return L.length ? L : [emd]; }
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
  const API = { official, one, areas, bare, scan, where, rest, next, family, SEOUL, FIRST, GU1, alias }; root.JDJ_PLACE = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
