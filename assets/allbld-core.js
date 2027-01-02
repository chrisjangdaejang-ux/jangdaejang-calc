/* 전국 모든 건물(거래가 없는 건물 포함) — 지도 칸·검색 색인을 읽고 계산하는 부분(화면 그리기는 assets/allbld.js)
   대표 2026-12-30 '거래가 있는 곳만이 아니라 모든 건물이 지도와 검색에 나와야 한다' · 2027-01-01 '전국 모든 건물이 들어간 뒤 출시'
   자료(엔진 scripts/master_bld.py — 국토교통부 GIS건물통합정보, CC BY):
     t/14/{x}/{y}.json.gz  지도 칸 {k:[칸 이름], r:[건물…]} — 모양 p 는 칸 안 0~4096 정수(칸 경계에 걸친 건물은 그 밖으로도 나감), q 1 = 모양이 깨져 자리만 · 2 = 눈금(약 0.5m)보다 작아 점으로 맞음
                           m = 나머지 고리 [[x,y,…],…](떨어진 동·안쪽 구멍, 없을 수 있음) — p 와 m 을 짝수-홀수 규칙으로 함께 봄
     s/{시군구}.json.gz    검색 색인 [[건물 번호, 법정동코드, 지번, 이름, 경도, 위도, 유형]…]
                           여덟째 값(있을 때만) = 없어진 법정동코드 건물의 원본 법정동명
     n/index.json · n/{묶음}.json.gz  전국 이름 찾기(tools/allbld-names-build.js 가 s·u 로 만듦) — 아래 '전국 이름 찾기'
     count.json            시·군·구별 집계 — 파일이 없을 때 원래 빈 곳인지 못 받은 것인지 가리는 데 씀
     u/{시군구}.json.gz    위치 미확인 건물 [[건물 번호, 법정동코드, 지번, 이름, 유형, 까닭]…] — 지도에 찍지 않음
   지키는 것: ① 값은 원본 그대로, 빈칸은 '확인 중'(짐작해 채우지 않음) ② 기존 거래 표시와는 공식 필지번호(법정동코드 + 산 여부 + 본번 + 부번)가 똑같을 때만 잇고, 이름·거리로 잇지 않음
             ③ 가려진 지번(1**)은 읽지도 되살리지도 않음
   자료 주소·켜기는 assets/config.js 한 곳(ALLBLD_ENABLED · ALLBLD_DATA). window.JDJ_ALLBLDC / node require — 시험 tools/allbld-test.js */
(function (root) {
  'use strict';
  const Z = 14, EXT = 4096, N = 2 ** Z, PY = 3.305785;
  const ZOOM = 17;                                       // 이보다 멀면 건물이 점처럼 작아 그리지도 받지도 않음
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  /* ---------- 켜기·주소(한 곳) ---------- */
  /** 설정 → 자료 주소(끝에 / 포함) | ''(꺼짐). 스위치가 꺼졌거나(미리 보기 기기 pv 는 예외) 주소가 비었거나 이상하면 꺼짐 */
  function base(cfg, pv) {
    const u = String((cfg && cfg.ALLBLD_DATA) || '').trim();
    if (!cfg || (cfg.ALLBLD_ENABLED !== true && pv !== true) || !(/^https:\/\/[a-z0-9.-]+(:\d+)?\/[^?#]*$/i.test(u) || /^\/(?!\/)[^?#]*$/.test(u))) return '';
    return u.replace(/\/*$/, '/');
  }
  /** 가리키는 파일 current.json {v: 판 이름} → 그 판 폴더 주소 | '' — 새 자료를 다 올린 뒤 이 파일 하나만 바꾸면 한 번에 바뀜(엔진 scripts/bld_upload.py) */

  /* ---------- 자리 계산 ---------- */
  const wx = lng => (lng + 180) / 360 * N;
  const wy = lat => { const s = Math.min(Math.max(Math.sin(lat * Math.PI / 180), -.9999), .9999); return (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * N; };
  /** 칸 (x, y) 안 (px, py) → {lat, lng} */
  const toLL = (x, y, px, py) => ({ lng: (x + px / EXT) / N * 360 - 180, lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + py / EXT) / N))) * 180 / Math.PI });
  const keyOf = (x, y) => x + '/' + y;
  /** 화면 상자에 걸친 칸 [{x, y, key}] — 가운데에서 가까운 순. 경계 밖으로 조금 나온 건물까지(약 100m) */
  function tilesIn(bb, max) {
    const m = .04, x0 = Math.floor(wx(bb.w) - m), x1 = Math.floor(wx(bb.e) + m), y0 = Math.floor(wy(bb.n) - m), y1 = Math.floor(wy(bb.s) + m), out = [];
    if (![x0, x1, y0, y1].every(Number.isFinite) || (x1 - x0 + 1) * (y1 - y0 + 1) > (max || 30)) return [];
    const cx = (wx(bb.w) + wx(bb.e)) / 2 - .5, cy = (wy(bb.n) + wy(bb.s)) / 2 - .5;
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.push({ x, y, key: keyOf(x, y), d: (x - cx) ** 2 + (y - cy) ** 2 });
    return out.sort((a, b) => a.d - b.d);
  }

  /* ---------- 지번·필지번호 ---------- */
  /** 필지번호 19자리 → {bjd, san, main, sub, lot} | null(빈칸·일반 지번도 산도 아닌 특수 지번은 지번 글자를 만들지 않음) */
  function parsePnu(p) {
    const m = /^(\d{10})([12])(\d{4})(\d{4})$/.exec(String(p || '')); if (!m || !+m[3]) return null;
    const o = { bjd: m[1], san: m[2] === '2', main: +m[3], sub: +m[4] }; o.lot = (o.san ? '산' : '') + o.main + (o.sub ? '-' + o.sub : ''); return o;
  }
  /** 지번 글자 → '135-9'·'산10-2' | ''(가린 지번 '1**'·블록 등은 읽지 않음) */
  function normLot(s) {
    const m = /^(산)?\s*(\d{1,4})(?:\s*-\s*(\d{1,4}))?\s*(?:번지)?$/.exec(String(s == null ? '' : s).trim());
    return m && +m[2] ? (m[1] ? '산' : '') + +m[2] + (+m[3] ? '-' + +m[3] : '') : '';
  }
  /** 주소 상태(엔진 scripts/master_bld.py STATES): '1' 일반 · '2' 산(원본 칸끼리 맞아 확인됨) · '3'~'9' 특수지(블록·가지번 등, 글자가 같아도 다른 땅) · 그 밖은 확인 안 됨 */
  const sure = st => st === '1' || st === '2', special = st => /^[3-9]$/.test(st || '');
  /** 색인·지도 줄 → 필지번호. 찾기·지도·거래 연결이 모두 이 열쇠 하나를 씀. 확인된 일반·산 번지가 아니면 '' → 아무 거래와도 잇지 않음(엔진 key_of 와 같은 규칙) */
  function rowKey(bjd, st, lot) { const l = normLot(lot); return sure(st) && l && (l[0] === '산') === (st === '2') ? pnuOf(bjd, l) : ''; }
  /** 지도에서 온 건물 b{pnu, st, lot}와 색인 줄 {bjd(원본 코드), st, lot}의 주소가 똑같은가 — 번호만 같고 주소가 어긋나면 어느 쪽도 확정하지 않음 */
  /** 시·군·구 색인 줄 → Map(필지번호 → 그 필지 건물들의 자리) — 주소가 확인된 건물만 */
  function lotSpots(S) { const M = new Map(); for (const r of S || []) { const k = rowKey(r[1], r[8], r[2]); if (!k) continue; const p = { lat: +r[5], lng: +r[4] }; if (!(p.lat && p.lng)) continue; const a = M.get(k); if (a) a.push(p); else M.set(k, [p]); } return M; }
  const same = (b, r) => sure(b.st) ? !!b.pnu && b.pnu === rowKey(r.bjd, r.st, r.lot) : !sure(r.st) && b.st === r.st && String(b.lot || '') === String(r.lot || '');
  /** count.json 의 시·군·구 집계 → {ok, u} | null(믿을 수 없음). 엔진은 0인 칸을 적지 않으므로, 칸이 없을 때는 원본 줄 수(src)가 나머지 합과 똑같을 때만 0으로 봄 */
  function tally(e) {
    if (!e || typeof e !== 'object' || Array.isArray(e)) return null; const I = v => Number.isInteger(v) && v >= 0, x = Object.keys(e).filter(k => k.startsWith('x:')).map(k => e[k]), ok = e.ok === undefined ? 0 : e.ok, u = e.u === undefined ? 0 : e.u;
    if (!I(ok) || !I(u) || !x.every(I)) return null; if (e.src === undefined) return e.ok === undefined || e.u === undefined ? null : { ok, u };
    return I(e.src) && e.src === ok + u + x.reduce((a, b) => a + b, 0) ? { ok, u } : null;
  }
  /** 색인 두 목록의 건물 번호가 모두 적혀 있고 하나씩인가(겹치면 어느 건물인지 알 수 없음) */
  function uniq(S, U) { const I = new Set(); for (const L of [S || [], U || []]) for (const r of L) { const k = Array.isArray(r) && typeof r[0] === 'string' ? r[0].trim() : ''; if (!k || I.has(k)) return false; I.add(k); } return true; }
  /** 번지 숫자만 견주기('산 10-2임'·'10-2' → '10-2') — 확인 안 된 건물을 '같은 글자'로 따로 보여 줄 때만 씀 */
  const digits = t => { const m = /^\s*(?:산)?\s*(\d+)(?:\s*-\s*(\d+))?/.exec(String(t || '')); return m ? +m[1] + (+m[2] ? '-' + +m[2] : '') : ''; };
  /** 법정동코드 10자리 + 지번 글자 → 필지번호 | '' */
  function pnuOf(bjd, lot) {
    const t = normLot(lot), m = /^(산)?(\d+)(?:-(\d+))?$/.exec(t); if (!/^\d{10}$/.test(bjd || '') || !m) return '';
    return bjd + (m[1] ? '2' : '1') + m[2].padStart(4, '0') + String(m[3] || 0).padStart(4, '0');
  }

  /* ---------- 법정동 이름표(assets/bjd-code.json) ---------- */
  const flat = s => String(s || '').replace(/\s+/g, '');
  function names(T) {
    const by = {}, rev = {};
    const load = g => { if (by[g]) return by[g]; const a = by[g] = new Map(), r = rev[g] = new Map();
      for (const x of String((T.c && T.c[g]) || '').split('|')) if (x) { const c = g + x.slice(0, 5), n = x.slice(5), k = flat(n); a.set(c, n); r.set(k, r.has(k) ? '' : c); }   // 같은 시·군·구에 같은 이름이 둘이면 잇지 않음
      return a; };
    const sdOf = g => (T.sd && T.sd[g.slice(0, 2)]) || '';
    return {
      T, sggs: Object.keys(T.g || {}),
      sgg: g => T.g[g] || '',
      /** 시·군·구 전체 이름 '서울특별시 강남구'(세종은 한 번만) */
      place: g => { const s = sdOf(g), n = T.g[g] || ''; return n && n !== s ? (s + ' ' + n).trim() : s; },
      list: g => load(g),
      /** 법정동코드 → '청담동' | ''(없어진 코드는 이름을 짐작하지 않음) */
      dong: c => load(String(c).slice(0, 5)).get(String(c)) || '',
      /** 시·군·구 + 동 이름(글자가 똑같을 때만) → 법정동코드 | '' */
      code: (g, dong) => { load(g); return rev[g].get(flat(dong)) || ''; }
    };
  }
  /** 기존 거래 항목(시·군·구 코드·동 이름·공개된 지번) → 필지번호 | '' */
  const pnuFor = (NM, code, dong, jibun) => NM ? pnuOf(NM.code(String(code || ''), dong), jibun) : '';

  /* ---------- 칸 풀기 ---------- */
  const NEED = ['id', 'pnu', 'k', 'nm', 'use', 'p'];
  /** 건물 줄 → 고리 목록 [p, …m]. 칸 자리는 늘 이름(k)으로 찾고, m 칸이 없거나 비었으면 p 하나 */
  const ringsOf = (row, c) => { const m = c.m == null ? null : row[c.m]; return Array.isArray(m) && m.length ? [row[c.p]].concat(m.filter(a => Array.isArray(a) && a.length >= 6)) : [row[c.p]]; };
  /** 칸 문서 → {x, y, n, r(건물 줄), c(칸 이름 → 자리), box(Int32 왼·위·오·아래)} — 모양이 다르면 멈춤(엉뚱한 값을 보여 주지 않음) */
  function decode(doc, x, y, tidy) {
    if (!doc || !Array.isArray(doc.k) || !Array.isArray(doc.r) || NEED.some(k => doc.k.indexOf(k) < 0)) throw new Error('건물 칸 모양이 다름');
    const c = {}; doc.k.forEach((k, i) => { c[k] = i; });
    const r = doc.r, n = r.length, bad = strict(r, c), box = new Int32Array(n * 4);
    for (let i = 0; i < n; i++) {
      let a = 1e9, b = 1e9, d = -1e9, e = -1e9;
      for (const p of ringsOf(r[i], c)) for (let j = 0; j + 1 < p.length; j += 2) { const u = p[j], v = p[j + 1]; if (u < a) a = u; if (u > d) d = u; if (v < b) b = v; if (v > e) e = v; }
      box[i * 4] = a; box[i * 4 + 1] = b; box[i * 4 + 2] = d; box[i * 4 + 3] = e;
      if (tidy && String(r[i][c.nm]).indexOf('(') >= 0) r[i][c.nm] = tidy(r[i][c.nm]);
    }
    return { x, y, n, r, c, box, bad };
  }
  /** 지도 줄의 필지번호와 주소 상태가 서로 맞을 때만 확인된 주소로 남김 — 받자마자 한 번에 정리해 색칠·카드·거래·땅 정보가 모두 같은 값을 보게 함. 어긋나면 상태 x · 필지번호 빈칸 → 어긋난 줄 수 */
  function strict(r, c) {
    let n = 0; for (const a of r) { const st = c.st == null ? 'x' : a[c.st], p = parsePnu(a[c.pnu]); if (sure(st) && p && p.san === (st === '2')) continue; if (sure(st) || a[c.pnu]) { if (c.st != null) n++; } if (c.st != null && (sure(st) || !special(st))) a[c.st] = 'x'; a[c.pnu] = ''; }
    return n;
  }
  /** 건물 줄 → 이름 붙은 칸 */
  const rowOf = (t, i) => { const o = { _i: i }; for (const k in t.c) o[k] = t.r[i][t.c[k]]; return o; };
  function inside(px, py, p) {
    let r = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const y1 = p[i + 1], y2 = p[j + 1]; if ((y1 > py) !== (y2 > py) && px < (p[j] - p[i]) * (py - y1) / (y2 - y1) + p[i]) r = !r; }
    return r;
  }
  function edge2(px, py, p) {
    let m = Infinity; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const dx = p[i] - p[j], dy = p[i + 1] - p[j + 1], q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((px - p[j]) * dx + (py - p[j + 1]) * dy) / q)) : 0, a = p[j] + t * dx - px, b = p[j + 1] + t * dy - py, d = a * a + b * b; if (d < m) m = d; }
    return m;
  }
  const areaOf = p => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return Math.abs(a / 2); };
  /** 여러 고리를 함께 본 안쪽(짝수-홀수) · 가장 가까운 가장자리 · 넓이(구멍은 뺌) */
  const insideR = (px, py, R) => R.reduce((s, p) => s !== inside(px, py, p), false);
  const edgeR = (px, py, R) => R.reduce((m, p) => Math.min(m, edge2(px, py, p)), Infinity);
  const areaR = R => R.length === 1 ? areaOf(R[0]) : R.reduce((s, p, i) => s + areaOf(p) * (R.reduce((n, o, j) => n + (j !== i && inside(p[0], p[1], o) ? 1 : 0), 0) % 2 ? -1 : 1), 0);
  /** 눈금보다 작아 납작해진 건물(q 2)의 점을 찍을 자리: 모양의 한가운데에서 가장 가까운 테두리 위(첫 꼭짓점에 찍으면 긴 건물은 점이 한쪽 끝으로 몰림) */
  function dotOf(p) {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity, b = [p[0], p[1]], m = Infinity; for (let i = 0; i + 1 < p.length; i += 2) { x1 = Math.min(x1, p[i]); x2 = Math.max(x2, p[i]); y1 = Math.min(y1, p[i + 1]); y2 = Math.max(y2, p[i + 1]); }
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    for (let i = 0, j = p.length - 2; i + 1 < p.length; j = i, i += 2) { const ex = p[i] - p[j], ey = p[i + 1] - p[j + 1], n = ex * ex + ey * ey, t = n ? Math.max(0, Math.min(1, ((cx - p[j]) * ex + (cy - p[j + 1]) * ey) / n)) : 0, x = p[j] + t * ex, y = p[j + 1] + t * ey, d = Math.hypot(x - cx, y - cy); if (d < m) { m = d; b = [x, y]; } }
    return b;
  }
  /** 누른 자리의 건물: 품은 건물 가운데 가장 작은 것, 없으면 tol(칸 단위) 안에서 가장 가까운 것 → {t, i} | null */
  function hit(tiles, lat, lng, tol) {
    let best = null, near = null; tol = tol || 0;
    for (const t of tiles) {
      const px = (wx(lng) - t.x) * EXT, py = (wy(lat) - t.y) * EXT, B = t.box;
      for (let i = 0; i < t.n; i++) {
        const k = i * 4; if (px < B[k] - tol || px > B[k + 2] + tol || py < B[k + 1] - tol || py > B[k + 3] + tol) continue;
        const R = ringsOf(t.r[i], t.c);
        if (insideR(px, py, R)) { const a = areaR(R); if (!best || a < best.a) best = { t, i, a }; }
        else if (!best) { const d = edgeR(px, py, R); if (d <= tol * tol && (!near || d < near.d)) near = { t, i, d }; }
      }
    }
    const h = best || near; return h ? { t: h.t, i: h.i } : null;
  }

  /* ---------- 받기: 묶음(gzip) 풀기 · 취소 · 다시 시도 · 한정된 보관 ---------- */
  async function unzip(buf) {
    const u = new Uint8Array(buf);
    if (u[0] === 0x1f && u[1] === 0x8b) {
      if (typeof DecompressionStream === 'function') return JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
      const e = new Error('이 브라우저는 묶음 자료를 풀지 못함'); e.final = true; throw e;
    }
    return JSON.parse(new TextDecoder('utf-8').decode(u));      // 서버가 이미 풀어 보낸 경우
  }
  /** 파일 하나 → 문서 | null(그 파일이 없음 = 404). 그 밖의 실패는 오류(빈 자료로 보지 않음) */
  /** 파일 → 몇 번째 묶음에 있나. 이름에 적힌 번호만으로 정함(목록을 따로 받지 않음) — 만드는 쪽 엔진 scripts/bld_upload.py part() 와 같은 규칙 */
  const part = (path, n) => { let m = /^t\/\d+\/(\d+)\/(\d+)\./.exec(path); if (m) return (+m[1] + +m[2]) % n; m = /^[sun]\/(\d+)\./.exec(path); return m ? +m[1] % n : 0; };
  /** 묶음 주소 틀: {g} 자리(a·b), {i} 묶음 번호. 틀이 이상하면 '' */
  function tplOf(cfg) { const u = String((cfg && cfg.ALLBLD_PARTS) || '').trim(), x = u.replace('{g}', 'a').replace('{i}', '0'); return /\{g\}/.test(u) && /\{i\}/.test(u) && (/^https:\/\/[a-z0-9.-]+(:\d+)?\/[^?#{}]*$/i.test(x) || /^\/(?!\/)[^?#{}]*$/.test(x)) ? u.replace(/\/*$/, '/') : ''; }
  /** 지금 판 {v, g, n} → 파일 받는 곳. 묶음이 여러 주소에 나뉘어 있어 한쪽만 새 판일 수 있음 → '없음(404)'은 그 묶음이 같은 판이라고 확인될 때만 없음으로 치고, 아니면 오류(stale). 건물이 없는 동네로 잘못 보이지 않게 */
  function source(tpl, j) {
    if (!tpl || !j || !/^[A-Za-z0-9_-]{1,40}$/.test(String(j.v || '')) || !/^[ab]$/.test(j.g) || !Number.isInteger(j.n) || j.n < 1 || j.n > 9) return null;
    const host = i => tpl.replace('{g}', j.g).replace('{i}', i) + j.v + '/', OK = new Map();
    const same = i => { if (!OK.has(i)) OK.set(i, fetch(host(i) + 'ok.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(k => { if (!(k && k.v === j.v && k.i === i && k.n === j.n)) throw new Error('판'); }).catch(e => { OK.delete(i); throw Object.assign(e, { stale: true }); })); return OK.get(i); };
    const miss = async p => { await same(part(p, j.n)); return null; };
    return { v: j.v, g: j.g, n: j.n, url: p => host(part(p, j.n)) + p,
      gz: async function (p, sig, ms) { const d = await getGz(this.url(p), sig, ms); return d === null ? miss(p) : d; },
      json: async function (p) { const r = await fetch(this.url(p)); if (r.status === 404) return miss(p); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); } };
  }
  async function getGz(url, signal, ms) {
    const ac = new AbortController(), off = () => ac.abort(), t = setTimeout(off, ms || 20000);
    if (signal) { if (signal.aborted) ac.abort(); else signal.addEventListener('abort', off, { once: true }); }
    try {
      const r = await fetch(url, { signal: ac.signal }); if (r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await unzip(await r.arrayBuffer());
    } finally { clearTimeout(t); if (signal) signal.removeEventListener('abort', off); }
  }
  /** 지도 칸 창고. o = {get(key, signal) → 문서|null, decode(doc, key), onChange, conc(동시에), maxTiles, maxRows, tries, wait(ms)} */
  function store(o) {
    const M = new Map(), conc = o.conc || 4, tries = o.tries || 3, wait = o.wait || (n => 800 * 2 ** n);
    let want = [], set = new Set(), run = 0, clock = 0;
    const tell = () => { if (o.onChange) o.onChange(); };
    function trim() {
      const ok = () => [...M].filter(([, v]) => v.st === 'ok' || v.st === 'none'), rows = a => a.reduce((s, [, v]) => s + (v.t ? v.t.n : 0), 0);
      let a = ok(), n = rows(a); const old = a.filter(([k]) => !set.has(k)).sort((p, q) => p[1].used - q[1].used);      // 지금 보는 칸은 지우지 않음
      for (const [k, v] of old) { if (a.length <= (o.maxTiles || 12) && n <= (o.maxRows || 60000)) break; n -= v.t ? v.t.n : 0; M.delete(k); a = ok(); }
    }
    function pump() {
      for (const k of want) {
        if (run >= conc) return;
        const v = M.get(k); if (v) continue;
        const e = { st: 'wait', ac: new AbortController(), n: 0, used: ++clock }; M.set(k, e); load(k, e);
      }
    }
    async function load(k, e) {
      run++;
      try {
        const d = await o.get(k, e.ac.signal); if (M.get(k) !== e) return;
        if (d === null) e.st = 'none'; else { e.t = o.decode(d, k); e.st = 'ok'; }
      } catch (err) {
        if (M.get(k) !== e || e.ac.signal.aborted) { if (M.get(k) === e) M.delete(k); return; }      // 이동해서 취소한 것은 실패가 아님
        if (!err.final && ++e.n < tries) { e.st = 'again'; e.tm = setTimeout(() => { if (M.get(k) !== e) return; if (!set.has(k)) { M.delete(k); return; } e.st = 'wait'; load(k, e); }, wait(e.n - 1)); }
        else { e.st = 'err'; e.final = !!err.final; }
      } finally { run--; if (M.get(k) === e) { e.used = ++clock; trim(); tell(); } pump(); }
    }
    return {
      /** 지금 필요한 칸(가까운 순). 필요 없어진 칸은 받기를 그만둠 */
      want(keys) {
        want = keys.slice(); set = new Set(want);
        for (const [k, v] of M) { if (set.has(k)) { v.used = ++clock; continue; } if (v.st === 'wait') { M.delete(k); v.ac.abort(); } else if (v.st === 'again') { clearTimeout(v.tm); M.delete(k); } else if (v.st === 'err') M.delete(k); }
        trim(); pump();
      },
      /** 판이 바뀌면 모두 비움(옛 판과 섞이지 않게) */
      clear() { for (const v of M.values()) { v.ac.abort(); clearTimeout(v.tm); } M.clear(); },
      get: k => M.get(k) || null,
      tiles: () => want.map(k => M.get(k)).filter(v => v && v.t).map(v => v.t),
      /** 못 받은 칸 다시 받기. key 를 주면 그 칸은 '없음(404)'이었어도 다시 물음(있어야 할 건물이 있는 칸) */
      retry(key) { for (const k of key ? want.concat(key) : want) { const v = M.get(k); if (v && (v.st === 'err' || (k === key && v.st === 'none'))) M.delete(k); } pump(); tell(); },
      stat: () => { const c = { want: want.length, wait: 0, err: 0, none: 0, ok: 0, kept: 0, rows: 0, old: false }; for (const k of want) { const v = M.get(k), s = v ? v.st : 'wait'; c[s === 'again' ? 'wait' : s]++; if (v && v.final) c.old = true; } for (const v of M.values()) if (v.t) { c.kept++; c.rows += v.t.n; } return c; }
    };
  }

  /* ---------- 찾기 ---------- */
  const LOT_END = /(?:^|\s|(?<=[동리가로읍면]))(산\s*)?(\d{1,4})(?:\s*-\s*(\d{1,4}))?\s*(?:번지)?$/;
  const SFX = /(특별자치시|특별자치도|특별시|광역시|시|군|구)$/;
  /** 찾는 말 → {lot, gs:[시·군·구], codes: Map(시·군·구 → Set(법정동코드)|null=전체), name(남은 말), raw}
      lot 이 있는데 동·리 이름을 알아듣지 못하면 이름으로 봄('은마 12'처럼) */
  function parse(text, NM) {
    const raw = String(text || '').trim().replace(/\s+/g, ' ').slice(0, 60), m = LOT_END.exec(raw), lot = m ? normLot((m[1] ? '산' : '') + m[2] + (m[3] ? '-' + m[3] : '')) : '';
    const read = s => place(s, NM), A = lot ? read(raw.slice(0, m.index).trim()) : null;
    if (A && !A.rest.length) return { lot, gs: A.gs, codes: A.codes, name: '', raw, here: !A.any, dong: A.dong };
    const B = read(raw); return { lot: '', gs: B.gs, codes: B.codes, name: B.rest.join(' '), raw, here: !B.any, dong: B.dong };
  }
  function place(s, NM) {
    const go = useSido => {
      let gs = NM.sggs, codes = null, any = false, dong = false; const rest = [], q = s ? s.split(' ') : [];
      const sidoOf = w => Object.keys(NM.T.sd).filter(k => { const f = NM.T.sd[k]; return f === w || f.replace(/(특별자치시|특별자치도|통합특별시|특별시|광역시|도)$/, '') === w || (SIDO[k] || []).includes(w); });
      while (q.length) {
        const w = q.shift();
        if (useSido && !any) { const k = sidoOf(w); if (k.length) { gs = gs.filter(g => k.includes(g.slice(0, 2))); any = true; continue; } }
        if (!dong) { const h = gs.filter(g => { const n = NM.sgg(g); return flat(n) === w || n.split(' ').some(p => p === w || (p.length >= 3 && p.replace(SFX, '') === w)); });
          if (h.length) { gs = h; any = true; continue; } }
        const D = new Map(); for (const g of gs) { const prev = codes && codes.get(g), set = new Set(); for (const [c, n] of NM.list(g)) if ((!prev || prev.has(c)) && (flat(n) === w || n.split(' ').includes(w))) set.add(c); if (set.size) D.set(g, set); }
        if (D.size) { codes = D; gs = [...D.keys()]; any = true; dong = true; continue; }
        /* 붙여 쓴 말('강남구청담동'): 앞쪽이 시·군·구나 읍·면 이름이면 떼어 다시 봄 */
        const cut = [...w.matchAll(/[시군구읍면](?=.{2,})/g)].map(x => x.index + 1).find(i => { const a = w.slice(0, i), b = w.slice(i); return gs.some(g => (NM.sgg(g).split(' ').includes(a) || flat(NM.sgg(g)) === a || [...NM.list(g).values()].some(n => n.split(' ')[0] === a)) && (/[동리가로읍면구군]$/.test(b))); });
        if (cut) { q.unshift(w.slice(0, cut), w.slice(cut)); continue; }
        rest.push(w);
      }
      return { gs: any ? gs : [], codes, rest, any, dong };
    };
    const a = go(true); if (!a.rest.length || !a.any) return a;
    const b = go(false); return b.any && b.rest.length < a.rest.length ? b : a;      // '광주 오포읍'처럼 시·도와 이름이 같은 시
  }
  const SIDO = { 12: ['광주', '전남', '광주광역시', '전라남도'], 43: ['충북'], 44: ['충남'], 47: ['경북'], 48: ['경남'], 51: ['강원도'], 52: ['전북', '전라북도'], 50: ['제주도'] };
  const normNm = s => flat(s).toLowerCase();
  /** 원본 법정동명 '인천광역시 중구 중앙동1가' → '중앙동1가'(앞의 시·도·시·군·구만 뗌. 읍·면은 남김) */
  function dongTail(s) { const w = String(s || '').trim().split(/\s+/).filter(Boolean); while (w.length > 1 && /(시|도|군|구)$/.test(w[0])) w.shift(); return w.join(' '); }
  /** 색인 줄의 지금 법정동코드와 동 이름 {bjd, dong}. 없어진 코드(여덟째 값이 있는 줄)는 이어받은 시·군·구 g 에 글자가 똑같은 동이 하나 있을 때만 지금 코드로, 없으면 원본 이름만 */
  function dongOf(r, g, NM) {
    if (r.length < 8 || !r[7]) return { bjd: r[1], dong: '' }; const d = dongTail(r[7]); return { bjd: (NM && NM.code(g, d)) || r[1], dong: d };
  }

  /* ---------- 전국 이름 찾기(지역을 안 적었을 때) ----------
     이름마다 어느 시·군·구에 몇 동인지만 적어 작은 묶음으로 나눔. 열쇠 = 이름 전체와 띄어쓴 낱말의 앞 두 글자, 한 열쇠가 너무 크면 세·네 글자로 더 나눔(n/index.json split).
     묶음 번호 = 열쇠 글자로 계산 → 찾는 말 하나에 파일 하나만 받음. 이름 앞부분이나 낱말 앞부분이 맞아야 나옴(가운데 글자만 적은 말은 지역을 함께 적어 찾음) */
  const baseNm = s => String(s || '').trim().replace(/\s+(제?\s*\d{1,4}|[가-하A-Za-z])\s*동$/, '').replace(/\s+/g, ' ');      // '가짜아파트 101동' → '가짜아파트'(동마다 한 줄씩 늘지 않게)
  const PLAIN = /^(제?\d+|[가-하a-z])?(동|호|호동)$|^(주택|건물|본관|별관|창고|단독주택|근린생활시설|상가|주|부속|부속건물|본동|미상|무명|없음|\d+)$/;      // 이름이라고 할 수 없는 말 — 전국 찾기에 싣지 않음(지역 안에서는 찾아짐)
  const heads = nm => { const a = [normNm(nm)].concat(String(nm).split(/\s+/).map(normNm)); return [...new Set(a.filter(x => x.length >= 2))]; };
  const bucketOf = (key, b) => { let h = 2166136261; for (const c of key) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % b; };
  const MAXK = 4;
  /** 찾는 말 → {key, b} | {more:true}(글자를 더 적어야 함). ix = {b: 묶음 수, split:[더 나눈 열쇠]} */
  function nameKey(q, ix) {
    const s = normNm(q), sp = ix._s || (ix._s = new Set(ix.split || [])); let n = 2; if (s.length < 2) return { more: true };
    while (n < MAXK && sp.has(s.slice(0, n))) { if (s.length <= n) return { more: true }; n++; } const key = s.slice(0, n); return { key, b: bucketOf(key, ix.b) };
  }
  /** 묶음 문서에서 찾기 → {n(이름 수), list:[{nm, at:[[시·군·구, 동 수]…], c(전체 동 수)}]} — 똑같은 이름, 앞이 맞는 이름, 낱말 앞이 맞는 이름 차례 */
  function findNames(doc, key, q, lim) {
    const s = normNm(q), out = [[], [], []]; if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw new Error('이름 묶음 모양이 다름');
    for (const r of doc[key] || []) { const x = normNm(r[0]), k = x === s ? 0 : x.startsWith(s) ? 1 : heads(r[0]).some(w => w.startsWith(s)) || String(r[0]).split(/\s+/).some((_, i, a) => normNm(a.slice(i).join('')).startsWith(s)) ? 2 : -1; if (k < 0) continue;
      const at = []; for (let i = 1; i + 1 < r.length; i += 2) at.push([String(r[i]), r[i + 1]]); out[k].push({ nm: r[0], at, c: at.reduce((a, v) => a + v[1], 0) }); }
    for (const a of out) a.sort((x, y) => y.c - x.c || (x.nm < y.nm ? -1 : 1)); return { n: out[0].length + out[1].length + out[2].length, list: [].concat(...out).slice(0, lim || 12) };
  }

  /* ---------- 도로명 주소 ---------- */
  /** '서울 강남구 테헤란로 152' → {head:'서울 강남구', tail:'테헤란로152'} — 앞쪽의 아는 지역 이름만 뗌 */
  function roadParts(s, NM) { const w = String(s || '').trim().split(/\s+/); let i = 0; while (i < w.length - 1 && !/(로|길)$/.test(w[i]) && !/\d/.test(w[i])) { const p = parse(w.slice(0, i + 1).join(' '), NM); if (p.name || p.here) break; i++; } return { head: w.slice(0, i).join(' '), tail: w.slice(i).join('') }; }
  /** 주소 서버 답이 적은 주소 하나로 확정되는지. 도로 이름과 건물 번호가 글자까지 같고, 후보가 여럿(many)이면 적은 지역이 시·군·구 하나이며 답도 그곳일 때만(도로 이름은 한 시·군·구 안에서 겹치지 않음) */
  function roadSure(rd, j, NM) {
    const p = j && parsePnu(j.pnu); if (!p || !j.road) return false; const a = roadParts(rd, NM), b = roadParts(j.road, NM); if (!a.tail || a.tail !== b.tail) return false;
    const g = p.bjd.slice(0, 5), gs = a.head ? parse(a.head, NM).gs : []; if (a.head && !gs.includes(g)) return false; return !j.many || (gs.length === 1 && gs[0] === g);
  }
  /** '테헤란로 152'·'강남구 봉은사로12길 7-3' → 글자 | '' — 법정동 '세종로 1-68'처럼 동 이름으로 읽히는 것은 지번이 먼저 */
  function road(text, NM) { const s = String(text || '').trim().replace(/\s+/g, ' ').slice(0, 60); if (!/[가-힣0-9]+(?:로|길)\s*\d+(?:\s*번?\s*길\s*\d+)?(?:\s*-\s*\d+)?$/.test(s)) return ''; return NM && parse(s, NM).lot ? '' : s; }
  /** 한 시·군·구 색인에서 찾기 → {list:[{id, bjd, lot, nm, lng, lat, k, why, lotless}], n(전체 수)} — S = s/ 줄, U = u/ 줄(위치 미확인) */
  function find(S, U, q, g, lim, NM) {
    const cs = q.codes && q.codes.get(g), nq = normNm(q.name), out = [[], [], [], []], un = []; let n = 0; lim = lim || 12;
    const main = q.lot && q.lot.indexOf('-') < 0 ? q.lot + '-' : '';
    const see = (r, u) => {
      const st = (u ? r[6] : r[8]) || 'x', o = !u ? dongOf(r, g, NM) : null; if (cs && !cs.has(o ? o.bjd : r[1])) return;
      let rank;
      if (q.lot) { if (!rowKey(r[1], st, r[2])) { if (digits(r[2]) === digits(q.lot)) un.push([0, r, u]); return; } const l = normLot(r[2]); rank = l === q.lot ? 0 : main && l.startsWith(main) ? 2 : -1; }
      else if (nq) { const x = normNm(r[3]); rank = !x ? -1 : x === nq ? 0 : x.startsWith(nq) ? 1 : x.indexOf(nq) > 0 ? 2 : -1; }
      else rank = -1;
      if (rank < 0) return;
      n++; const m = /^(산)?(\d+)(?:-(\d+))?/.exec(normLot(r[2])) || []; out[rank].push([(+m[2] || 0) * 1e4 + (+m[3] || 0), r, u]);      // 전체를 세고 끝까지 볼 수 있게(줄만 가리키고 보여 줄 때 풂)
    };
    for (const r of S || []) see(r, false); for (const r of U || []) see(r, true);
    const exact = q.lot && out[0].length; if (exact) { out[2].length = 0; n = out[0].length; }      // 부번까지 맞는 건물이 있으면 그것만(기존 지번 찾기와 같은 규칙)
    for (const a of out) a.sort((x, y) => x[0] - y[0]);
    const show = ([, r, u]) => u ? { id: r[0], bjd: r[1], lot: r[2], nm: r[3], lng: null, lat: null, k: r[4], why: r[5], st: r[6] || 'x', bjd0: r[1] } : Object.assign({ id: r[0], bjd: r[1], lot: r[2], nm: r[3], lng: r[4], lat: r[5], k: r[6], st: r[8] || 'x', bjd0: r[1] }, r[7] ? dongOf(r, g, NM) : null);
    return { n, list: [].concat(...out).slice(0, lim).map(show), un: un.slice(0, lim).map(show), unN: un.length };      // un = 번지 글자는 같지만 특수지이거나 주소를 확인하는 중인 건물(찾은 건물로 세지 않음)
  }

  /* ---------- 글자 ---------- */
  const KIND = { apt: '아파트', villa: '빌라(연립·다세대)', offi: '오피스텔', house: '단독·다가구', fac: '공장·창고', multi: '공동주택', bld: '상가·업무 등 건물', etc: '그 밖의 건물', none: '' };
  const WAIT = '용도 확인 중';
  const kindT = k => KIND[k] || WAIT;
  const int = v => v != null && isFinite(v) && v > 0 ? Math.round(v) : 0;
  const m2 = v => v > 0 ? `${(Math.round(v * 10) / 10).toLocaleString('ko-KR')}㎡(약 ${Math.max(.1, v / PY >= 10 ? Math.round(v / PY) : Math.round(v / PY * 10) / 10).toLocaleString('ko-KR')}평)` : '';
  /** 지번 주소 {full, short, ok} — 이름표에 없는 코드(없어진 법정동)면 동 이름을 비워 두고 밝힘. g = 지금 시·군·구(색인 파일 이름) */
  /** st 를 안 주면 공식 필지번호에서 온 주소(도로명 답 등) */
  function addr(NM, bjd, lot, g, dn, st) {
    const sg = g || String(bjd || '').slice(0, 5), dong = (NM ? NM.dong(bjd) : '') || dn || '', pl = NM ? NM.place(sg) : '', ok = st === undefined || !!rowKey(bjd, st, lot), raw = String(lot || '').trim(), l = ok ? normLot(lot) || raw : special(st) ? (raw ? '특수지 ' + raw : '특수지') : raw ? raw + '(지번 확인 중)' : '';
    return { full: [pl, dong || '법정동 이름 확인 중', l || '지번 확인 중'].filter(Boolean).join(' '), short: [dong, l].filter(Boolean).join(' '), ok: !!(ok && pl && NM.dong(bjd) && normLot(lot)) };      // ok = 지금 쓰는 공식 주소로 확인됨(없어진 동 이름이면 땅 정보 등으로 넘기지 않음)
  }
  /** 비어 있는 칸이 둘 이상이면 한 줄로 모음(용도가 빈 건물이 절반이 넘어 '확인 중'만 네 줄 되풀이되던 것). 상세를 받는 중이면 그대로 둠 */
  const blank = part => (out, r, i, all) => { const e = x => x[1] === WAIT || x[1] === '확인 중', L = part ? [] : all.filter(e); if (L.length < 2 || !e(r)) out.push(r); else if (r === L[L.length - 1]) out.push(['확인 중', L.map(x => x[0]).join('·'), '공식 건물 자료에 비어 있는 칸이에요']); return out; };
  /** 찾기 목록의 둘째 줄: 이름이 있거나 용도가 비었으면 전체 주소, 용도를 알면 용도도 함께. 줄마다 '용도 확인 중'을 되풀이하지 않음 */
  const sub = (r, a) => [r.nm || !KIND[r.k] ? a.full : '', KIND[r.k] || ''].filter(Boolean).join(' · ');
  /** 건물 카드 내용 {title, where, rows:[[이름, 값, 덧붙임]], note} — b = 지도 칸 줄 또는 색인 줄(loc 'no' = 위치 확인 중, part = 상세를 아직 못 받음) */
  function card(b, NM, g) {
    const p = parsePnu(b.pnu), A = addr(NM, b.bjd || (p && p.bjd) || '', b.lot || (p && p.lot) || '', g, b.dong, b.st || 'x'), W = b.part ? '불러오는 중이에요' : '확인 중', use = String(b.use || '').trim();
    const up = int(b.fu), dn = int(b.fd), ar = [['연면적', m2(b.tot), '모든 층을 더한 넓이'], ['건축면적', m2(b.ba), '건물이 땅을 차지한 넓이'], ['대지면적', m2(b.plat), '건물이 있는 땅 넓이']].filter(x => x[1]);
    const nm = String(b.nm || '').trim();
    return { title: nm || A.short || '이름 없는 건물', where: A, rows: [
      ['지번 주소', A.full, ''],
      ['위치', b.loc === 'no' ? '위치 확인 중' : '', b.loc === 'no' ? '공식 자료의 좌표가 주소와 맞지 않아 지도에는 아직 표시하지 않았어요' : ''],
      ['용도', use || (KIND[b.k] || (b.part ? W : WAIT)), use && KIND[b.k] && b.k !== 'etc' && use !== KIND[b.k] ? KIND[b.k] : use || b.k !== 'multi' ? '' : '아파트인지 빌라인지 확인 중'],
      ['준공연도', b.yr ? b.yr + '년' : W, ''],
      ['층수', up || dn ? [up ? `지상 ${up}층` : '', dn ? `지하 ${dn}층` : ''].filter(Boolean).join(' · ') : W, '']
    ].concat(ar.length ? ar : [['면적', W, '']]).filter(r => r[1]).reduce(blank(b.part), []), note: +b.q === 2 ? '아주 작은 건물이라 지도에는 점으로 표시했어요.' : b.q ? '건물 모양 자료가 없어 지도에는 자리만 점으로 표시했어요.' : '' };
  }
  /* ---------- 이 지번의 거래 ----------
     공개된 실거래 7갈래를 모두 봐야 '찾지 못했다'고 말할 수 있음. 지번은 온전히 적힌 것만(normLot — '9003*'·'9003 외'는 잇지 않음), 동 이름은 글자가 똑같을 때만, 실제 계약 줄이 있을 때만 거래로 셈 */
  const ymdOk = d => /^(19|20)\d{6}$/.test(String(d)), T3 = (a, i) => (Array.isArray(a) ? a : []).filter(x => Array.isArray(x) && ymdOk(x[0]) && +x[i] > 0).map(x => +x[0]);
  const rentRows = u => (Array.isArray(u[10]) ? u[10] : []).filter(x => Array.isArray(x) && ymdOk(x[0]) && (+x[3] > 0 || +x[4] > 0)).map(x => +x[0]);
  const units = (d, k) => d && Array.isArray(d[k]) ? d[k] : null, arr = u => Array.isArray(u), obj = u => u && typeof u === 'object' && !Array.isArray(u);
  const SRC = [
    { f: 'price', t: '아파트', d: '매매', rows: d => units(d, 'units'), one: u => arr(u) && [u[1], u[8], u[2], T3(u[11], 3)] },
    { f: 'offi', t: '오피스텔', d: '매매', rows: d => units(d, 'units'), one: u => obj(u) && [u.d, u.j, u.n, T3(u.t, 3)] },
    { f: 'villa', t: '빌라(연립·다세대)', d: '매매', rows: d => units(d, 'b'), one: u => obj(u) && [u.d, u.j, u.n, T3(u.tr, 1)] },
    { f: 'comm', t: '구분상가·사무실', d: '매매', rows: d => units(d, 'units'), one: u => obj(u) && [u.d, u.j, '', T3(u.t, 3)] },
    { f: 'rent', t: '아파트', d: '전월세', rows: d => units(d, 'units'), one: u => arr(u) && [u[0], u[3], u[1], rentRows(u)] },
    { f: 'rent/o', t: '오피스텔', d: '전월세', rows: d => units(d, 'units'), one: u => arr(u) && [u[0], u[3], u[1], rentRows(u)] },
    { f: 'rent/v', t: '빌라(연립·다세대)', d: '전월세', rows: d => units(d, 'units'), one: u => arr(u) && [u[0], u[3], u[1], rentRows(u)] }
  ];
  /** 파일이 없을 때(404) '원래 거래가 없는 곳'인지 '못 받은 것'인지 — 그 갈래의 공개 목록(index.json)이 있고 이 시·군·구가 거기 없을 때만 참 */
  const CAT = { price: 'index.json', offi: 'offi/index.json', comm: 'comm/index.json', villa: 'villa/index.json', rent: 'rent/index.json', 'rent/o': 'rent/index.json', 'rent/v': 'rent/index.json' };
  function reallyNone(f, j, g) {
    if (!j) return false;
    if (f === 'villa') return Array.isArray(j.sido) && j.sido.length > 0 && !j.sido.some(s => (s.g || []).some(x => String(x.c) === g && +x.b > 0));
    if (!obj(j.sgg) || !Object.keys(j.sgg).length) return false; const e = j.sgg[g]; if (!e) return true;
    if (f === 'offi') return obj(j.status) && j.status.trade === 'ok' && !('n' in e);      // 오피스텔 건물이 한 곳도 없는 군은 건물 수(n) 칸 없이 다른 통계만 적혀 있음(옥천·영양·울릉 등 21곳)
    return /^rent/.test(f) && obj(e.k) ? !(+e.k[{ rent: 'a', 'rent/o': 'o', 'rent/v': 'v' }[f]] > 0) : false;
  }
  /** docs = {갈래: 문서 | 'none'(목록으로 확인한 빈 곳) | null(못 받음)} → {list:[{t, s}], miss:[못 확인한 갈래 이름]} */
  function dealsAt(docs, dong, lot) {
    const B = new Map(), miss = [], dn = flat(dong), want = normLot(lot), dt = v => { const s = String(v); return `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6)}`; };
    for (const s of SRC) {
      const d = docs[s.f]; if (d === 'none') continue; const L = s.rows(d); if (!L) { miss.push(s.t + ' ' + s.d); continue; }
      for (const u of L) { const o = s.one(u); if (!o || !want || flat(o[0]) !== dn || normLot(o[1]) !== want || !o[3].length) continue;
        const nm = String(o[2] || '').replace(/\(\s*(산\s*)?\d+(-\d+)?\s*\)$/, '').trim(), k = s.t + '|' + (normLot(nm) ? '' : nm), b = B.get(k) || B.set(k, { t: (s.t + ' ' + (normLot(nm) ? '' : nm)).trim(), d: {} }).get(k); b.d[s.d] = Math.max(b.d[s.d] || 0, ...o[3]); }
    }
    /* 살아 있는 거래가 없을 때만: 이 지번의 매매 신고가 모두 해제된 갈래(엔진 void_lots.py 가 공개 파일에 붙인 vd {'동|지번': [해제 수, 늦은 계약일]}) — 금액은 자료에도 없음 */
    const gone = []; if (!B.size && want) for (const s of SRC) { const v = obj(docs[s.f]) && obj(docs[s.f].vd) ? docs[s.f].vd : null; if (v) for (const k in v) { const i = k.lastIndexOf('|'), x = v[k]; if (flat(k.slice(0, i)) === dn && normLot(k.slice(i + 1)) === want && Array.isArray(x) && +x[0] > 0 && ymdOk(x[1])) gone.push({ t: s.t, n: +x[0], d: dt(x[1]) }); } }
    return { gone, list: [...B.values()].map(b => ({ t: b.t, s: Object.keys(b.d).map(k => `${k}(마지막 ${dt(b.d[k])} 계약)`).join('·') })), miss };
  }
  /** 거래 유무 문장. st: 'wait' | 'err'(자료를 다 확인하지 못함 — miss 에 못 받은 갈래) | 'old'(예전 행정구역 코드라 견줄 수 없음) | 'ok' + list[{t, s}].
      지번이 같다고 이 건물 거래인 것은 아니어서 늘 '이 지번'으로 말함 */
  function dealText(st, list, miss, gone) {
    const mask = '단독·다가구·통건물·공장 매매는 국토교통부가 지번을 가려 공개해서, 이 건물 거래인지 확인할 수 없어요.';
    if (st === 'wait') return { t: '확인하고 있어요…', s: '' };
    if (st === 'hold') return { t: '확인 중', s: '이 건물은 지번을 확인하는 중이라 거래와 잇지 않았어요. 번지 글자가 같은 다른 땅의 거래를 보여 드리지 않기 위해서예요.' };
    if (st === 'part') return { t: '확인 중', s: '건물 상세와 주소가 같은지 확인한 뒤에 거래를 찾아 드려요.' };
    if (st === 'special') return { t: '확인 중', s: '블록·가지번처럼 일반 번지가 아닌 특수지예요. 같은 번지 글자의 일반 땅과 달라서 거래와 잇지 않았어요.' };
    if (st === 'old') return { t: '확인 중', s: '주소가 바뀐 곳이라 공식 주소가 확인된 뒤에 거래를 찾아 드려요.' };
    const no = miss && miss.length ? `아직 확인하지 못한 자료: ${miss.join(', ')}` : '';
    if (list && list.length) return { t: '이 지번에 신고된 거래가 있어요', s: list.slice(0, 6).map(x => x.t + (x.s ? ' ' + x.s : '')).join(' / ') + (list.length > 6 ? ` 외 ${list.length - 6}곳` : '') + '. 지번까지만 맞춰 본 것이라, 같은 지번의 다른 건물 거래일 수도 있어요.' + (no ? ' ' + no : ''), yes: true, retry: !!no };
    if (st === 'err') return { t: '거래를 다 확인하지 못했어요', s: no ? no + '. 그래서 거래가 없다고 말할 수 없어요.' : '', retry: true };
    if (gone && gone.length) return { t: '신고됐던 매매가 모두 해제됐어요', s: gone.map(x => `${x.t} 매매 신고 ${x.n.toLocaleString('ko-KR')}건 해제(마지막 계약일 ${x.d})`).join(' / ') + '. 해제된 금액은 시세가 아니어서 보여 드리지 않아요. ' + mask };
    return { t: '이 지번으로 신고된 거래를 찾지 못했어요', s: '공개된 최근 실거래(아파트·오피스텔·빌라·구분상가) 기준이에요. ' + mask };
  }

  const API = { Z, EXT, ZOOM, esc, base, part, tplOf, source, wx, wy, toLL, keyOf, tilesIn, parsePnu, normLot, pnuOf, sure, special, rowKey, lotSpots, same, tally, uniq, digits, names, pnuFor, decode, ringsOf, rowOf, inside, insideR, hit, dotOf, unzip, getGz, store, parse, find, dongTail, dongOf, baseNm, PLAIN, heads, bucketOf, nameKey, findNames, road, roadParts, roadSure, MAXK, SRC, CAT, reallyNone, dealsAt, KIND, WAIT, kindT, m2, addr, sub, card, dealText };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ALLBLDC = API;
})(typeof window !== 'undefined' ? window : globalThis);
