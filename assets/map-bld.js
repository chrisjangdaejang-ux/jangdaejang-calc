/* 집예보 지도 '상가·건물·토지' 동 요약과 찾기 — 아파트 지도(map/ 종류 줄 '전체·상가·건물·토지')와 상가·건물·땅 지도(map/?k=bld·?k=land)가 함께 쓴다.
   대표 12/25 08:18 '건물 지도에서 검색하려고 했는데 안 나오네? 모든 통계가 지도로도 나와야 하는데'.
   자료: jangdaejang-data data/bmap/index.json · bmap/{구}.json(엔진 scripts/bldmap.py — 최근 5년, 지번 없음), assets/bjd.json(법정동 이름: 행정안전부 법정동코드).
   숫자는 상가·건물·땅 지도와 같은 계산(assets/bldmap-core.js filter·byDong·stat·landRows)만 쓴다 — 두 화면의 동 말풍선 숫자가 같다.
   위치 원칙(bldmap-core 와 같음): 지번은 자료에 없고 되살리지 않는다. 동 요약은 동 가운데 한 점(정확한 위치가 아니라 동네 위치).
   window.JDJ_MAPB / node require — 시험 tools/map-bld-test.js */
(function (root) {
  'use strict';
  const B = () => root.JDJ_BMAPC || (typeof require === 'function' ? require('./bldmap-core.js') : null);
  const YR = 3;                                          // 상가·건물·땅 지도 기본 기간(최근 3년)과 같게
  const KIND = {
    bld: { id: 'bld', t: '상가·건물', tag: '상', c: '#1F4E8C' },
    land: { id: 'land', t: '토지', tag: '땅', c: '#2E7D4F' }
  };

  /* ---------- 동 가운데 ---------- */
  /** ① 공동주택 동 가운데(assets/dong) ② 구 파일 dc ③ dc 의 '읍·면 ○○리' 점들 가운데(땅 묶음은 읍·면 단위) ④ 구 가운데 둘레 → {lat, lng, src} | null */
  function centerOf(g, dong, rows, dc, gc, i, n) {
    const c = B().dongCenter(g, dong, rows, dc); if (c) return c;
    const pre = String(dong || '') + ' ', pts = Object.keys(dc || {}).filter(k => k.indexOf(pre) === 0).map(k => dc[k]).filter(Array.isArray);
    if (pts.length) return { lng: pts.reduce((a, p) => a + p[0], 0) / pts.length, lat: pts.reduce((a, p) => a + p[1], 0) / pts.length, src: 'adm' };
    if (gc) { const p = B().ring(gc, g + dong, i || 0, Math.max(8, n || 8), 900); return { lat: p.lat, lng: p.lng, src: 'sgg' }; }
    return null;
  }

  /* ---------- 동 요약 항목 ---------- */
  /** 상가·건물 구 파일 → 동 요약 [{kind:'bld', zone, code, key, name, dong, lat, lng, n, nk:{c,g}, med(총액 가운데), last, list, to}] — 상가·건물 지도 동 말풍선과 같은 값 */
  function bldItems(doc, g, deals, rows, gc) {
    if (!doc) return [];
    const C = B(), to = doc.to || '', list = C.filter(deals || C.decode(doc), { types: { c: true, g: true }, years: YR, to });
    const groups = C.byDong(list, 't', 'l');
    return groups.map((o, i) => { const c = centerOf(g, o.dong, rows, doc.dc, gc, i, groups.length); if (!c) return null;
      return { kind: 'bld', zone: true, code: g, key: 'bld|' + g + '|' + o.dong, name: o.dong + ' 상가·건물', dong: o.dong, lat: c.lat, lng: c.lng, approx: c.src === 'sgg',
        n: o.n, nk: o.nk, med: o.med, last: o.last, list: o.list, to }; }).filter(Boolean);
  }
  /** 땅 묶음 → 동 요약 [{kind:'land', zone, code, key, name, dong, lat, lng, n, h, r, pj, top:{j, v}, to}] */
  function landItems(doc, g, rows, gc) {
    if (!doc || !doc.l) return [];
    const C = B(), lr = C.landRows(doc.l, YR, '');
    return lr.map((o, i) => { const c = centerOf(g, o.dong, rows, doc.dc, gc, i, lr.length); if (!c) return null;
      return { kind: 'land', zone: true, code: g, key: 'land|' + g + '|' + o.dong, name: o.dong + ' 토지', dong: o.dong, lat: c.lat, lng: c.lng, approx: c.src === 'sgg',
        n: o.n, h: o.h, r: o.r, pj: o.pj, top: topJimok(o.pj), to: doc.l.to || doc.to || '' }; }).filter(Boolean);
  }
  /** 거래가 가장 많고 가격(가운데)이 있는 지목 */
  function topJimok(pj) {
    const ks = Object.keys(pj || {}).filter(j => pj[j] && pj[j][2] != null).sort((a, b) => (pj[b][0] || 0) - (pj[a][0] || 0));
    return ks.length ? { j: ks[0], v: pj[ks[0]][2], n: pj[ks[0]][0] } : null;
  }
  /** 말풍선 글자 {main, old, at, v} — 상가·건물: 'n건 · 총액 가운데'(상가·건물 지도 동 말풍선과 같은 숫자) · 토지: 'n건 · 지목 3.3㎡당 가운데'. 상가·건물·토지는 매매만 */
  function valueOf(it, deal) {
    const none = { main: '', old: '', at: '', v: 0 };
    if (deal && deal !== 's') return none;
    const C = B();
    if (it.kind === 'bld') return { main: `${it.n.toLocaleString('ko-KR')}건${it.med != null ? ' ' + C.shortWon(it.med) : ''}`, old: '', at: '', v: it.med || 0 };
    if (it.kind === 'land') return { main: `${it.n.toLocaleString('ko-KR')}건${it.top ? ` ${it.top.j} ${C.landPrice(it.top.v, 'p')}` : ''}`, old: '', at: '', v: it.top ? it.top.v : 0 };
    return none;
  }
  /** 시·군·구 거래 수(최근 3년) — index.json 칸 [1년, 3년, 5년] (상가·건물 지도 시·군·구 말풍선과 같은 값) */
  function sggCount(idx, g, kind) {
    const e = (idx && idx.sgg && idx.sgg[g]) || {}, i = 1;
    return kind === 'land' ? (e.l ? e.l[i] : 0) : (e.c ? e.c[i] : 0) + (e.g ? e.g[i] : 0);
  }
  /** 상가·건물·땅 지도(같은 동 카드)로 가는 주소(사이트 안 경로 — 앞에 사이트 주소를 붙이는 건 화면) */
  function detailQuery(it, q) {
    const p = new URLSearchParams(); p.set('k', it.kind === 'land' ? 'land' : 'bld'); p.set('g', it.code); p.set('sel', it.code + '|' + it.dong);
    if (q && q.use && it.kind === 'bld') p.set('us', q.use);
    if (q && q.ty && it.kind === 'bld') p.set('ty', q.ty);
    if (q && q.jimok && it.kind === 'land') p.set('jm', q.jimok);
    p.set('lat', it.lat.toFixed(4)); p.set('lng', it.lng.toFixed(4)); p.set('z', '15');
    return p.toString();
  }

  /* ---------- 찾기 ---------- */
  const USEW = [['n', /근린\s*생활|근생|근린/], ['o', /업무\s*시설|업무용|업무|사무실|사무소|오피스(?!텔)/], ['s', /판매\s*시설|판매|매장/], ['h', /숙박\s*시설|숙박|호텔|모텔|여관/], ['f', /공장|창고|지식\s*산업\s*센터|지산/]];
  const TYW = [['g', /통\s*건물|꼬마\s*빌딩|빌딩|건물\s*통째/], ['c', /구분\s*상가|상가\s*호실|사무실/]];   // '상가'만 적으면 상가·건물 전체(구분상가·통건물)
  const JIMOK = ['대', '전', '답', '임야', '잡종지', '공장용지', '과수원', '목장용지', '도로', '주차장', '주유소용지', '창고용지', '하천', '구거', '유지', '제방', '대지'];
  const LANDW = /토지|땅|농지|논밭|전답/;
  const JIMOKW = /(임야|잡종지|공장용지|과수원|목장용지|주유소용지|창고용지)/;
  const BLDW = /상가|건물|빌딩|사무실|근린|업무|판매|숙박|공장|창고|지식\s*산업|오피스(?!텔)|호텔|모텔/;
  const SIDO = [['11', /서울/], ['26', /부산/], ['27', /대구/], ['28', /인천/], ['12', /광주|전남|전라남/], ['30', /대전/], ['31', /울산/], ['36', /세종/], ['41', /경기/], ['43', /충북|충청북/], ['44', /충남|충청남/], ['52', /전북|전라북/], ['47', /경북|경상북/], ['48', /경남|경상남/], ['50', /제주/], ['51', /강원/]];
  const norm = s => String(s || '').replace(/\s+/g, '');
  /** 찾는 말 나누기 → {use, ty, kind('bld'|'land'|''), jimok, addr(지번·도로명을 적었는지), sido(코드 앞 두 자리), place:[낱말], raw} */
  function parse(text) {
    let t = String(text || '').trim().slice(0, 60);
    const q = { use: '', ty: '', kind: '', jimok: '', addr: false, sido: '', place: [], raw: t };
    if (!t) return q;
    /* 지번·도로명: 끝의 번지(123, 123-4, 산12)·'○○로 12'·'○○길' — 국토교통부가 상가·건물·땅 거래 지번을 가려 공개하므로 번지는 버리고 동으로만 찾음 */
    if (/(^|\s)(산\s*)?\d+(-\d+)?\s*(번지)?(\s|$)/.test(t) || /[가-힣]+(로|길)\s*\d/.test(t)) { q.addr = true; t = t.replace(/(^|\s)(산\s*)?\d+(-\d+)?\s*(번지)?(?=\s|$)/g, ' ').replace(/([가-힣0-9]+(로|길))\s*\d+(-\d+)?/g, '$1'); }
    for (const [id, rx] of USEW) if (rx.test(t)) { q.use = id; t = t.replace(rx, ' '); break; }
    for (const [id, rx] of TYW) if (rx.test(t)) { q.ty = id; t = t.replace(rx, ' '); break; }
    { const m = JIMOKW.exec(t); if (m) { q.jimok = m[1]; q.kind = 'land'; t = t.replace(JIMOKW, ' '); } }
    if (LANDW.test(t)) { q.kind = 'land'; t = t.replace(LANDW, ' '); }
    const toks = t.split(/\s+/).filter(Boolean), rest = [];
    for (const w of toks) {
      if (JIMOK.indexOf(w) >= 0) { q.jimok = w === '대지' ? '대' : w; q.kind = 'land'; continue; }   // 한 글자 지목(전·답·대)은 따로 적은 낱말일 때만
      if (/^(상가|건물|시세|실거래|실거래가|거래|가격|매매|지도|찾기|동네|근처|주변|요약|통계)$/.test(w)) continue;
      const sd = SIDO.find(s => s[1].test(w) && w.replace(s[1], '').replace(/(특별자치도|특별자치시|특별시|광역시|도|시)$/, '') === '');
      if (sd) { q.sido = sd[0]; continue; }
      rest.push(w);
    }
    if (!q.kind && (q.use || q.ty || BLDW.test(String(text || '')))) q.kind = 'bld';
    q.place = rest.filter(w => w.length >= 2 || /[동읍면리가]$/.test(w));
    return q;
  }
  /** 이 찾는 말이 상가·건물·토지를 찾는 말인지(아파트 지도에서 결과를 위에 올릴지) */
  const wants = q => !!(q && (q.kind || q.use || q.ty || q.jimok));
  /** 시·군·구 이름 맞추기: '강남구'·'강남'·'수원시 영통구'·'영통구'·'장흥군'·'장흥' */
  function sggHits(bjd, w, sido) {
    const t = norm(w), out = [];
    if (t.length < 2) return out;
    for (const code in (bjd && bjd.g) || {}) {
      if (sido && code.slice(0, 2) !== sido) continue;
      const nm = bjd.g[code], full = norm(nm), parts = nm.split(' '), last = parts[parts.length - 1], first = parts[0];
      const base = s => s.replace(/(시|군|구)$/, '');
      if (t === full || t === last || t === first || (t.length >= 2 && (base(last) === t || base(first) === t))) out.push(code);
    }
    return out;
  }
  /** 동·읍·면 이름 맞추기 → [{g, dong}] ('청담'·'청담동'·'관산읍'·'관산') — gs 를 주면 그 시·군·구 안에서만 */
  function dongHits(bjd, w, gs, sido) {
    const t = norm(w), out = [];
    if (t.length < 2 && !/[동읍면]$/.test(t)) return out;
    const keep = gs && gs.length ? new Set(gs) : null;
    for (const code in (bjd && bjd.d) || {}) {
      if (keep && !keep.has(code)) continue;
      if (sido && code.slice(0, 2) !== sido) continue;
      for (const d of bjd.d[code]) { const n = norm(d);
        if (n === t || n === t + '동' || n === t + '읍' || n === t + '면' || (t.length >= 2 && /\d?가$/.test(n) && n.indexOf(t) === 0) || (/^[가-힣]+동$/.test(n) && n.replace(/\d+동$/, '동') === t)) out.push({ g: code, dong: d }); }
    }
    return out;
  }
  /** 찾는 말 → 찾을 곳 {gs:[시·군·구], dongs:[{g, dong}], sggOnly:bool} */
  function places(bjd, q) {
    let gs = [], dongs = [];
    for (const w of q.place) { const h = sggHits(bjd, w, q.sido); if (h.length) gs = gs.concat(h); }
    const dw = q.place.filter(w => !sggHits(bjd, w, q.sido).length);
    for (const w of dw) dongs = dongs.concat(dongHits(bjd, w, gs, q.sido));
    if (!dongs.length && gs.length === 0) for (const w of dw) dongs = dongs.concat(dongHits(bjd, w, null, q.sido));
    const seen = new Set(); dongs = dongs.filter(x => { const k = x.g + '|' + x.dong; if (seen.has(k)) return false; seen.add(k); return true; });
    return { gs: [...new Set(gs.concat(dongs.map(x => x.g)))], dongs, sggOnly: !!gs.length && !dongs.length };
  }
  /** 항목 하나가 찾는 조건(용도·종류·지목)에 맞는 거래 수 */
  function countFor(it, q) {
    if (it.kind === 'land') { if (q.jimok) { const v = it.pj && it.pj[q.jimok]; return v ? v[0] || 0 : 0; } return it.n; }
    if (!q.use && !q.ty) return it.n;
    const C = B(); return it.list.filter(d => (!q.ty || d.k === q.ty) && (!q.use || C.useGroup(d) === q.use)).length;
  }
  /** 받아 둔 동 요약 items 에서 찾기 → [{it, n(조건 맞는 거래 수), why}] 많은 순.
      P = places() 결과. 동을 적었으면 그 동(읍·면이면 그 안 ○○리 거래까지), 시·군·구만 적었으면 그 안 동들, 아무 곳도 없으면 items 전체(지금 화면) */
  function find(items, q, P, limit) {
    const kinds = q.kind ? [q.kind] : ['bld', 'land'];
    const dkey = new Set((P.dongs || []).map(x => x.g + '|' + x.dong)), gset = new Set(P.gs || []);
    const inDong = it => dkey.has(it.code + '|' + it.dong) || dkey.has(it.code + '|' + String(it.dong).split(' ')[0]);
    const raw = (q.place || []).map(norm).filter(Boolean);
    const out = [];
    for (const it of items || []) {
      if (kinds.indexOf(it.kind) < 0) continue;
      let ok;
      if (dkey.size) ok = inDong(it) || raw.some(w => norm(it.dong).indexOf(w) >= 0 && gset.has(it.code));
      else if (gset.size) ok = gset.has(it.code);
      else ok = !raw.length || raw.some(w => norm(it.dong).indexOf(w) >= 0);
      if (!ok) continue;
      const n = countFor(it, q); if (!(n > 0)) continue;
      out.push({ it, n });
    }
    return out.sort((a, b) => (inDong(b.it) - inDong(a.it)) || b.n - a.n).slice(0, limit || 12);
  }
  /** 글자 사이 거리(짧은 이름용) */
  function lev(a, b) { const m = a.length, n = b.length, d = []; for (let i = 0; i <= m; i++) { d[i] = [i]; } for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
  /** 한글 음절 → 자모 글자열(초성·중성·종성) */
  function jamo(w) { let o = ''; for (const ch of String(w)) { const c = ch.charCodeAt(0) - 0xAC00; if (c < 0 || c > 11171) { o += ch; continue; } o += String.fromCharCode(0x1100 + Math.floor(c / 588), 0x1161 + Math.floor((c % 588) / 28)) + (c % 28 ? String.fromCharCode(0x11A7 + c % 28) : ''); } return o; }
  /** 결과가 없을 때 비슷한 동 이름 → [{g, dong}] 최대 5 */
  function similar(bjd, q, limit) {
    const out = [];
    for (const w of q.place) { const sf = (/(동|읍|면)$/.exec(norm(w)) || [])[1] || '', t = norm(w).replace(/(동|읍|면)$/, ''); if (t.length < 2) continue;
      for (const code in (bjd && bjd.d) || {}) { if (q.sido && code.slice(0, 2) !== q.sido) continue;
        for (const d of bjd.d[code]) { const n = norm(d).replace(/(동|읍|면)$/, ''); if (n === t) continue;
          const s = lev(n, t); if (s <= 1 || (t.length >= 2 && n.indexOf(t) === 0)) out.push({ g: code, dong: d, s, j: lev(jamo(n), jamo(t)) + (sf && !norm(d).endsWith(sf) ? 1 : 0) }); } } }
    return out.sort((a, b) => a.s - b.s || a.j - b.j).slice(0, limit || 5);   // 글자 거리가 같으면 자모 거리(청단→청담이 청운보다 먼저)
  }
  const USE_T = { n: '근린생활', o: '업무', s: '판매', h: '숙박', f: '공장·창고' };
  const TY_T = { c: '구분상가·사무실', g: '통건물' };
  /** 찾은 조건 글자: '근린생활 · 통건물' */
  const condText = q => [q.use ? USE_T[q.use] : '', q.ty ? TY_T[q.ty] : '', q.jimok ? '지목 ' + q.jimok : ''].filter(Boolean).join(' · ');

  const API = { KIND, YR, centerOf, bldItems, landItems, topJimok, valueOf, sggCount, detailQuery, parse, wants, sggHits, dongHits, places, countFor, find, similar, lev, condText, USE_T, TY_T };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_MAPB = API;
})(typeof window !== 'undefined' ? window : globalThis);
