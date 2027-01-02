/* 전국 모든 건물 — 지도에 건물 모양 그리기 · 건물 카드 · 지번·이름 찾기(계산은 assets/allbld-core.js)
   켜기: assets/config.js ALLBLD_ENABLED: true + ALLBLD_DATA 주소. 꺼져 있으면 map/index.html 이 이 파일을 아예 받지 않음(화면·통신 그대로).
   지도 화면(map/index.html)이 start(H) 로 부름. H = {MAP, $, S, DATA, items(bb) → 기존 거래 표시 [{code, dong, jibun, t, open}], select(o), sel(), sheet(제목, 안쪽 글, 처음인가), box() → 카드가 들어가는 칸, search(q), lotRows(q) → 거래로 이미 찾은 같은 지번 수, here() → 시·군·구 코드, reveal(위도, 경도)}
   items 가 없으면(상가·땅 지도 — 그 거래는 지번이 가려져 동네 위치뿐) 어느 건물과도 잇지 않고 모두 같은 색으로 그림
   겹침 막기: 모든 건물은 말풍선 없이 바닥 모양만 그림 → 거래 말풍선과 같은 건물이 두 번 나오지 않음. 같은 필지번호의 거래 표시가 있으면 초록으로 잇고, 카드에서 그 시세 카드로 감
   window.JDJ_ALLBLD */
(function (root) {
  'use strict';
  const C = root.JDJ_ALLBLDC, D = root.document, esc = C.esc;
  const CSS = `.ab-cv{position:absolute;pointer-events:none;max-width:none!important;max-height:none!important}
.ab-note{position:absolute;left:calc(var(--ml,0px) + 12px);bottom:calc(var(--mb,0px) + 26px);z-index:24;max-width:calc(100% - var(--ml,0px) - 84px);box-sizing:border-box;background:rgba(255,255,255,.94);border:1px solid var(--line,#DDE5E2);border-radius:10px;padding:5px 9px;font-size:12px;line-height:1.45;color:var(--sub,#43565B);display:flex;flex-wrap:wrap;gap:1px 9px;align-items:center;word-break:keep-all}
.ab-note[hidden]{display:none}.ab-note span{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}.ab-note button[data-ab-list]~span{white-space:normal}.ab-note i{width:11px;height:11px;border-radius:3px;border:1.5px solid #66757C;background:rgba(102,117,124,.22)}.ab-note i.y{border-color:#087F60;background:rgba(8,127,96,.3)}
.ab-note button{font:inherit;font-weight:800;color:var(--brand-strong,#096F55);background:var(--brand-soft,#E5F5EF);border:1px solid var(--brand-line,#B8DDD0);border-radius:999px;min-height:44px;padding:0 14px;cursor:pointer}
.mwrap:has(.ab-note:not([hidden])) .legend{bottom:calc(var(--mb,0px) + 34px + var(--abh,28px))}body.ab-on .legend{max-width:calc(100% - var(--ml,0px) - 84px)}
body.ab-on .mwrap:has(.sres>li) .mtop{z-index:36}
@media(max-width:899px){body.has-sheet .ab-note{display:none}body.has-sheet .mwrap .legend{bottom:calc(var(--shh,0px) + 12px)}}
:is(.sheet,.bm-body) .kv dd b.ab-v{font-size:16px;white-space:normal;word-break:keep-all;overflow-wrap:anywhere;line-height:1.45}:is(.sheet,.bm-body) .kv dd b.ab-w{font-size:15px;font-weight:700;color:var(--sub2,#5A6B70)}
:is(.sheet,.bm-body) .kv.ab small{word-break:keep-all;line-height:1.5}:is(.sheet,.bm-body) .ab-go{display:block;width:100%;min-height:46px;margin:8px 0 0;padding:8px 12px;border:1.5px solid var(--brand,#087F60);border-radius:12px;background:#fff;color:var(--brand-strong,#096F55);font:inherit;font-size:15px;font-weight:800;text-align:left;cursor:pointer;word-break:keep-all}
.sheet .hd h2.ab-h{word-break:keep-all;overflow-wrap:anywhere}.sres .ab-tag{display:inline-block;font-size:11.5px;font-weight:800;color:#7A4B00;background:#FFF3D6;border-radius:6px;padding:1px 6px;margin-left:4px;vertical-align:1px}
.bm-body .kv.ab{margin:12px 0 0;display:grid;grid-template-columns:auto 1fr;gap:10px 14px;align-items:baseline}.bm-body .kv.ab dt{font-size:14px;color:var(--sub2);font-weight:700;white-space:nowrap}.bm-body .kv.ab dd{margin:0;font-size:15px;line-height:1.55;min-width:0}.bm-body .kv.ab dd small{display:block;font-size:13px;color:var(--sub2);margin-top:2px}.bm-body .ab-in .meta{margin:10px 0 0;font-size:14px;color:var(--sub2)}.bm-body .ab-in .note{margin:10px 0 0;font-size:13px;color:var(--sub2);line-height:1.55}.bm-body .ab-in .acts{margin:12px 0 0}.bm-body .ab-in .acts button{width:100%;min-height:48px;border-radius:14px;border:1.5px solid var(--brand,#087F60);background:#fff;color:var(--brand-strong,#096F55);font:inherit;font-size:15.5px;font-weight:800;cursor:pointer}`;

  function start(H) {
    const MAP = H.MAP, $ = H.$, ROOT = C.base(root.JDJ_SITE, H.preview === true), TPL = C.tplOf(root.JDJ_SITE), phone = Math.min(root.innerWidth, root.innerHeight) < 600 || (root.navigator.deviceMemory || 8) <= 4;
    if (!ROOT || !TPL || !MAP) return null;
    /* 지금 판(current.json)을 먼저 읽음 — 한 번 연 화면은 끝까지 같은 판만 씀. 그 판이 서버에서 사라졌으면(오래 열어 둔 화면) 받아 둔 것을 모두 비우고 새 판으로 옮김 — 섞이지 않게 */
    let SRC = null, boot = '';      // '' = 아직 묻지 않음 — 건물이 보일 만큼 확대했거나 찾기를 쓸 때 처음 물음(멀리서만 보는 사람은 서버 요청 0)
    const now = () => fetch(ROOT + 'current.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(j => { const x = C.source(TPL, j); if (!x) throw new Error('판'); return x; });
    let moved = 0; const move = () => { if (Date.now() - moved < 10000) return; moved = Date.now(); now().then(x => { if (x.v === SRC.v && x.g === SRC.g) return; SRC = x; ST.clear(); for (const v of IX.values()) v.ac.abort(); IX.clear(); CNT = null; NX = null; NB.clear(); refresh(); later(0); }).catch(() => {}); };
    const from = (how, ...a) => SRC[how](...a).catch(e => { if (e.stale) move(); throw e; });
    const begin = () => { boot = 'wait'; now().then(x => { SRC = x; boot = 'ok'; }).catch(() => { boot = 'err'; }).then(() => { refresh(); later(0); }); };
    const tidy = (root.JDJ_NMT && root.JDJ_NMT.tidyName) || null;
    { const st = D.createElement('style'); st.textContent = CSS; D.head.appendChild(st); }
    const note = D.createElement('div'); note.className = 'ab-note'; note.id = 'abNote'; note.hidden = true; $('mwrap').appendChild(note);
    D.body.classList.add('ab-on');

    /* ---------- 이름표(법정동) — 처음 필요할 때 한 번 ---------- */
    let NM = null, nmP = null;
    const ready = () => NM ? Promise.resolve(NM) : nmP || (nmP = fetch(H.SITE + 'assets/bjd-code.json').then(r => { if (!r.ok) throw new Error('bjd'); return r.json(); }).then(j => { NM = C.names(j); refresh(); return NM; }).catch(e => { nmP = null; throw e; }));

    /* ---------- 칸 창고 ---------- */
    const ST = C.store({ conc: phone ? 2 : 4, maxTiles: phone ? 6 : 14, maxRows: phone ? 30000 : 90000,
      get: (k, sig) => from('gz', 't/' + C.Z + '/' + k + '.json.gz', sig), decode: (d, k) => { const [x, y] = k.split('/').map(Number); return C.decode(d, x, y, tidy); },
      onChange: () => { refresh(); pend(); } });

    /* ---------- 그리기: 화면보다 조금 넓은 그림판 한 장(건물마다 지도 요소를 만들지 않음 — 수천 동이어도 휴대폰에서 버팀) ---------- */
    const wrap = D.createElement('div'), cv = D.createElement('canvas'); wrap.style.cssText = 'position:relative;width:0;height:0'; cv.className = 'ab-cv'; cv.setAttribute('aria-hidden', 'true'); wrap.appendChild(cv);
    let layer = null, raf = 0, shown = [], LINK = new Map(), PIN = '', perf = { draw: 0, n: 0 };
    const on = () => H.S.mode !== 'reg' && MAP.zoom() >= C.ZOOM;
    function refresh() { if (!raf) raf = root.requestAnimationFrame(() => { raf = 0; draw(); }); }
    function links(bb) {
      LINK = new Map(); if (!NM || !H.items) return;
      for (const it of H.items(bb)) { if (it._pnu === undefined) it._pnu = C.pnuFor(NM, it.code, it.dong, it.jibun); if (!it._pnu) continue; const a = LINK.get(it._pnu); if (a) { if (!a.some(x => x.key === it.key)) a.push(it); } else LINK.set(it._pnu, [it]); }
    }
    function draw() {
      const s = SEL && H.sel() === SEL.o ? SEL : (SEL = null);
      if (on() && !boot) begin();
      if (!on() || !SRC) { shown = []; ST.want(PIN ? [PIN] : []); cv.style.display = 'none'; if (on() && boot === 'err') foot(-1); else note.hidden = true; flip(); return; }
      const bb = MAP.bounds(), keys = C.tilesIn(bb).map(t => t.key); if (PIN && !keys.includes(PIN)) keys.push(PIN);
      ST.want(keys); ready().catch(() => {}); links(bb);
      const t0 = root.performance.now(), sz = MAP.size(), c = MAP.center(), p0 = MAP.project(c.lat, c.lng), px = Math.round(sz.w * .25), py = Math.round(sz.h * .25), W = sz.w + 2 * px, Hh = sz.h + 2 * py, R = Math.min(root.devicePixelRatio || 1, 2);
      if (cv.width !== Math.round(W * R) || cv.height !== Math.round(Hh * R)) { cv.width = Math.round(W * R); cv.height = Math.round(Hh * R); cv.style.width = W + 'px'; cv.style.height = Hh + 'px'; }
      cv.style.left = -(p0.x + px) + 'px'; cv.style.top = -(p0.y + py) + 'px'; cv.style.display = '';
      if (layer) layer.move(c.lat, c.lng); else layer = MAP.add(c.lat, c.lng, wrap, -2000000);      // 말풍선보다 아래
      const g = cv.getContext('2d'); g.setTransform(R, 0, 0, R, px * R, py * R); g.clearRect(-px, -py, W, Hh); g.lineJoin = 'round';
      shown = ST.tiles(); let n = 0;
      for (const t of shown) {
        const q = (a, b) => { const l = C.toLL(t.x, t.y, a, b); return MAP.project(l.lat, l.lng); }, a = q(0, 0), b = q(C.EXT, 0), d = q(0, C.EXT);
        const ax = (b.x - a.x) / C.EXT, ay = (b.y - a.y) / C.EXT, bx = (d.x - a.x) / C.EXT, by = (d.y - a.y) / C.EXT;      // 카카오 지도는 칸이 살짝 기울어 세 귀퉁이로 맞춤
        t.m = { ox: a.x, oy: a.y, ax, ay, bx, by };
        const B = t.box, gray = [], green = [];
        for (let i = 0; i < t.n; i++) {
          const k = i * 4, x1 = a.x + B[k] * ax + B[k + 1] * bx, y1 = a.y + B[k] * ay + B[k + 1] * by, x2 = a.x + B[k + 2] * ax + B[k + 3] * bx, y2 = a.y + B[k + 2] * ay + B[k + 3] * by;
          if (Math.max(x1, x2) < -px || Math.min(x1, x2) > sz.w + px || Math.max(y1, y2) < -py || Math.min(y1, y2) > sz.h + py) continue;
          (LINK.size && LINK.has(t.r[i][t.c.pnu]) ? green : gray).push(i);
        }
        n += gray.length + green.length;
        paint(g, t, gray, 'rgba(102,117,124,.16)', '#66757C', 1); paint(g, t, green, 'rgba(8,127,96,.24)', '#087F60', 1.4);
      }
      if (s && s.t && shown.includes(s.t)) paint(g, s.t, [s.i], 'rgba(8,127,96,.34)', '#064F3D', 3.5);
      perf = { draw: Math.round((root.performance.now() - t0) * 10) / 10, n };
      foot(n); flip();
    }
    /** 지금 화면에 건물이 하나하나 그려졌나 — 지도의 동 묶음·추정 위치 말풍선을 걷어도 되는 때(건물 자료를 못 받았거나 건물이 없으면 예전 말풍선 그대로) */
    const each = () => on() && boot === 'ok' && cv.style.display !== 'none' && perf.n > 0 && !ST.stat().err;
    /* 답이 바뀔 때마다 화면에 알려 말풍선을 다시 그리게 함. 확대하는 동안 그림판을 감춘 사이(hid)에는 화면이 '아니오'를 듣고 동 묶음을 찍으므로, 건물이 다시 그려지면 답이 전과 같아도 꼭 알림 — 묶음이 남지 않게(1/2 실제 화면 검사에서 찾음) */
    let was = false, hid = false; const flip = () => { const e = each(); if (e !== was || (e && hid)) { was = e; hid = false; if (H.changed) H.changed(); } };
    /** 화면 가운데에서 가장 가까운 건물의 법정동 {g, dong} — 이름표로 확인되는 필지번호만 */
    function dongAt() {
      if (!NM || !each()) return null; const c = MAP.center(), X = C.wx(c.lng), Y = C.wy(c.lat); let m = Infinity, p = '';
      for (const t of shown) { const x = (X - t.x) * C.EXT, y = (Y - t.y) * C.EXT, B = t.box; for (let i = 0; i < t.n; i++) { const k = i * 4, dx = Math.max(B[k] - x, 0, x - B[k + 2]), dy = Math.max(B[k + 1] - y, 0, y - B[k + 3]), d = dx * dx + dy * dy; if (d < m && t.r[i][t.c.pnu]) { m = d; p = t.r[i][t.c.pnu]; } } }
      const d = p && NM.dong(p.slice(0, 10)); return d ? { g: p.slice(0, 5), dong: d } : null;
    }
    /* 고리가 하나인 건물은 한 번에 300동씩 나눠 칠함(큰 길 하나에 수천 동을 담으면 오히려 느림).
       떨어진 동·구멍이 있는 건물(m)은 건물마다 짝수-홀수로 따로 칠함 — 여러 건물을 한 길에 담아 짝수-홀수로 칠하면 겹친 이웃 건물끼리 서로 지워짐 */
    function paint(g, t, L, fill, line, w) {
      const m = t.m, q = t.c.q, many = []; g.fillStyle = fill; g.strokeStyle = line; g.lineWidth = w;
      const ring = p => { for (let i = 0; i + 1 < p.length; i += 2) { const x = m.ox + p[i] * m.ax + p[i + 1] * m.bx, y = m.oy + p[i] * m.ay + p[i + 1] * m.by; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); };
      for (let s = 0; s < L.length; s += 300) {
        g.beginPath();
        for (let j = s; j < Math.min(L.length, s + 300); j++) {
          const r = t.r[L[j]], p = r[t.c.p];
          if (q != null && r[q]) { const two = +r[q] === 2, d = two ? C.dotOf(p) : p, x = m.ox + d[0] * m.ax + d[1] * m.bx, y = m.oy + d[0] * m.ay + d[1] * m.by; if (two) ring(p); g.moveTo(x + 4, y); g.arc(x, y, 4, 0, 6.3); continue; }
          const R = C.ringsOf(r, t.c); if (R.length > 1) many.push(R); else ring(p);
        }
        g.fill(); g.stroke();
      }
      for (const R of many) { g.beginPath(); R.forEach(ring); g.fill('evenodd'); g.stroke(); }
    }
    function foot(n) {
      const s = ST.stat(); let h = '';
      if (n < 0) h = '<span>건물 자료를 아직 받을 수 없어요</span><button type="button" data-ab-retry>다시 시도</button>';
      else if (s.err) h = s.old ? '<span>이 브라우저에서는 건물 모양을 볼 수 없어요</span>' : `<span>건물 일부를 불러오지 못했어요</span><button type="button" data-ab-retry>다시 시도</button>`;
      else if (s.wait) h = '<span role="status">건물을 불러오는 중이에요…</span>';
      else if (n) h = `<span><i></i>건물</span>${H.items ? '<span><i class="y"></i>거래 표시가 있는 지번</span>' : ''}<span>자료: 국토교통부</span>${H.preview ? '<span>미리 보기</span>' : ''}`;
      const M = n > 0 && H.more ? H.more(dongAt()) : null; if (M && h.indexOf('data-ab-retry') < 0) h += `<button type="button" data-ab-list>${esc(M.t)}</button><span>${esc(M.s)}</span>`;
      if (note._h !== h) { note.innerHTML = h; note._h = h; } note.hidden = !h; const th = h ? note.offsetHeight + 'px' : ''; if (note._t !== th) { note._t = th; $('mwrap').style.setProperty('--abh', th || '28px'); }
    }
    note.addEventListener('click', e => { if (e.target.closest('[data-ab-list]')) { const M = H.more && H.more(dongAt()); if (M) M.go(); return; } if (e.target.closest('[data-ab-retry]')) { if (boot === 'err') begin(); else ST.retry(); } });
    if (MAP.onZoomStart) MAP.onZoomStart(() => { if (cv.style.display !== 'none') hid = true; cv.style.display = 'none'; });      // 확대하는 동안 크기가 안 맞는 그림을 보이지 않음(멈추면 다시 그림)

    /* ---------- 건물 카드 ---------- */
    let SEL = null, seq = 0, want = null;
    const loaded = (t, i, g) => { const b = C.rowOf(t, i), p = C.parsePnu(b.pnu); b.st = p && C.sure(b.st) ? b.st : C.sure(b.st) ? 'x' : b.st || 'x'; if (!C.sure(b.st)) b.pnu = ''; b.bjd = p && b.pnu ? p.bjd : ''; b.lot = b.pnu ? p.lot : String(b.lt || ''); b.g = g || ''; return b; };
    function open(b, at, t, i) {
      const o = { ab: true, key: 'ab|' + b.id, zone: b.loc === 'no', lat: at ? at.lat : null, lng: at ? at.lng : null }; SEL = { o, t: t || null, i, b };
      H.select(o); show(b, { st: b.part ? 'part' : 'wait' }, true); if (at && b.loc !== 'no') H.reveal(at.lat, at.lng);
      if (!b.part) look(b);      // 찾기에서 고른 건물은 지도 칸의 주소와 같은지 본 뒤에(pend) 거래를 찾음
    }
    function show(b, d, first) {
      const X = C.card(b, NM, b.g), pnu = b.pnu || C.rowKey(b.bjd, b.st, b.lot), near = (!b.part && !b.fail && pnu && LINK.get(pnu)) || [], T = C.dealText(d.st, d.list, d.miss, d.gone);
      const dd = (v, s) => `<b class="ab-v${/확인 중$|불러오는/.test(v) ? ' ab-w' : ''}">${esc(v)}</b>${s ? `<small>${esc(s)}</small>` : ''}`;
      const go = near.slice(0, 4).map((x, i) => `<button type="button" class="ab-go" data-ab-near="${i}">${esc(x.t)} 시세·거래 보기 ›</button>`).join('') || (T.yes && X.where.ok ? '<button type="button" class="ab-go" data-ab-find>이 지번의 거래 찾아보기 ›</button>' : '') + (T.retry ? '<button type="button" class="ab-go" data-ab-again>거래 자료 다시 불러오기</button>' : '');
      const html = `<p class="meta">${esc(b.nm ? X.where.short || X.where.full : C.KIND[b.k] || '건물 정보')}</p>
        <dl class="kv ab">${X.rows.map(r => `<dt>${esc(r[0])}</dt><dd>${dd(r[1], r[2])}</dd>`).join('')}<dt>거래</dt><dd id="abDeal">${dd(T.t, T.s)}${go}</dd></dl>
        ${b.fail ? '<p class="note stale">건물 상세를 불러오지 못했어요. <button type="button" class="ab-go" data-ab-more>다시 불러오기</button></p>' : ''}
        ${X.note ? `<p class="note">${esc(X.note)}</p>` : ''}<p class="note">건물 자료: 국토교통부 GIS건물통합정보. 비어 있는 칸은 짐작하지 않고 '확인 중'으로 적었어요.</p>
        ${X.where.ok && root.JDJ_PSEARCH ? '<div class="acts" style="grid-template-columns:1fr"><button type="button" data-ab-land>땅 정보 보기(공시지가·용도지역)</button></div>' : ''}`;
      const el = H.box(), keep = first ? 0 : el.scrollTop; H.sheet(X.title, html, first); if (!first) el.scrollTop = keep;
      el.querySelectorAll('[data-ab-near]').forEach(z => { z.onclick = () => near[+z.dataset.abNear].open(); });
      const on1 = (s, f) => { const z = el.querySelector(s); if (z) z.onclick = f; };
      on1('[data-ab-find]', () => H.search(X.where.full)); on1('[data-ab-land]', () => root.JDJ_PSEARCH.go(X.where.full)); on1('[data-ab-again]', () => { LF.clear(); show(b, { st: 'wait' }); look(b); });
      on1('[data-ab-more]', () => { b.fail = false; b.part = true; show(b, d); want = { b, at: { lat: b.lat, lng: b.lng } }; ST.retry(PIN); ST.want([PIN]); refresh(); });
    }

    /* ---------- 거래 유무: 공개 실거래 7갈래(assets/allbld-core.js SRC)를 모두 확인. 하나라도 못 받으면 '없다'고 하지 않음 ---------- */
    const LF = new Map(), json = p => { if (LF.has(p)) return LF.get(p); const q = fetch(H.DATA + p).then(r => { if (r.status === 404) return null; if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).catch(e => { LF.delete(p); throw e; }); LF.set(p, q); while (LF.size > 18) LF.delete(LF.keys().next().value); return q; };
    async function one(f, g) { try { const d = await json(f + '/' + g + '.json'); if (d) return d; return C.CAT[f] && C.reallyNone(f, await json(C.CAT[f]), g) ? 'none' : null; } catch (e) { return null; } }
    /** 없어진 법정동코드 건물을 지도에서 눌렀을 때: 지도 칸에는 동 이름이 없으므로, 가까운 건물들의 시·군·구 색인에서 같은 건물 번호를 찾아 원본 법정동명을 씀(거리로 짐작하는 것은 '어느 색인을 볼지'뿐, 이름은 건물 번호가 똑같을 때만) */
    function oldName(b) {
      const t = SEL && SEL.t, i = SEL && SEL.i; if (!t || i == null) return Promise.resolve(null); const B = t.box, x = B[i * 4], y = B[i * 4 + 1]; let g = '', m = Infinity;
      for (let j = 0; j < t.n; j++) { const c = String(t.r[j][t.c.pnu] || '').slice(0, 5); if (!NM.sgg(c)) continue; const d = (B[j * 4] - x) ** 2 + (B[j * 4 + 1] - y) ** 2; if (d < m) { m = d; g = c; } }
      if (!g) g = H.here(); if (!g || !NM.sgg(g)) return Promise.resolve(null);
      return new Promise(ok => { const t0 = Date.now(); (function w() { const X = index(g); if (X.st === 'ok') { const r = (X.s || []).find(z => z[0] === b.id); return ok(r && C.same(b, { bjd: r[1], st: r[8] || 'x', lot: r[2] }) ? Object.assign({ g }, C.dongOf(r, g, NM)) : null); } if (X.st === 'err' || Date.now() - t0 > 45000) return ok(null); setTimeout(w, 200); })(); });
    }
    /** 이름표를 받은 뒤 거래 확인 — 그사이 다른 카드로 바뀌었으면 아무것도 하지 않음(늦게 온 답이 다른 카드를 덮지 않게) */
    function look(b) {
      const n = ++seq, o = SEL && SEL.o, alive = () => n === seq && !!SEL && SEL.o === o && SEL.b === b && H.sel() === o;
      return ready().then(async () => { if (!alive()) return; const dong = NM.dong(b.bjd), lot = C.normLot(b.lot), g = b.bjd.slice(0, 5), off = C.special(b.st) ? 'special' : C.sure(b.st) ? '' : 'hold'; if (!dong && !b.tried && b.loc !== 'no') { b.tried = true; const o = await oldName(b); if (!alive()) return; if (o) { b.g = o.g; b.dong = o.dong; b.bjd = o.bjd; if (NM.dong(b.bjd)) return look(b); } }
        if (off) return show(b, { st: off });
        if (!dong || !lot) return show(b, { st: 'old' });
        const D1 = await Promise.all(C.SRC.map(s => one(s.f, g))); if (!alive()) return; const docs = {}; C.SRC.forEach((s, i) => { docs[s.f] = D1[i]; }); const r = C.dealsAt(docs, dong, lot); show(b, { st: r.miss.length ? 'err' : 'ok', list: r.list, miss: r.miss, gone: r.gone });
      }).catch(() => { if (alive()) show(b, { st: 'err' }); });
    }

    /* ---------- 누르기 ---------- */
    function tap(ll) {
      if (!ll || !on() || !shown.length || cv.style.display === 'none') return false;
      const m = shown[0].m, tol = m ? (phone ? 14 : 6) / Math.max(1e-6, Math.hypot(m.ax, m.ay)) : 0, h = C.hit(shown, ll.lat, ll.lng, tol); if (!h) return false;
      want = null; PIN = ''; const B = h.t.box, k = h.i * 4, at = C.toLL(h.t.x, h.t.y, (B[k] + B[k + 2]) / 2, (B[k + 1] + B[k + 3]) / 2); open(loaded(h.t, h.i), at, h.t, h.i); return true;
    }
    /** 찾기에서 고른 건물: 그 칸을 받은 뒤 자세한 내용으로 바꿈 */
    function pend() {
      if (!want) return; const w = want, v = ST.get(PIN); if (!SEL || SEL.b !== w.b || H.sel() !== SEL.o) { want = null; PIN = ''; return; } if (!v || v.st === 'wait' || v.st === 'again') return;
      if (v.st === 'ok') { const i = v.t.r.findIndex(r => r[v.t.c.id] === w.b.id); if (i >= 0) { const b = loaded(v.t, i, w.b.g); if (C.same(b, { bjd: w.b.bjd0, st: w.b.st, lot: w.b.lot })) { b.bjd = w.b.bjd; b.dong = w.b.dong; } else { b.st = 'x'; b.pnu = b.bjd = b.lot = b.dong = ''; b.tried = true; }      // 지도와 색인의 주소가 다르면 확인 안 된 건물로 둠(색인 값으로 되살리지 않음)
        want = null; PIN = ''; SEL.t = v.t; SEL.i = i; SEL.b = b; refresh(); show(b, { st: 'wait' }); look(b); return; } }
      want = null; w.b.fail = true; w.b.part = false; w.b.lat = w.at.lat; w.b.lng = w.at.lng; show(w.b, { st: 'part' });
    }
    function pick(r, g) {
      $('sres').innerHTML = ''; $('q').blur(); const b = Object.assign({ g }, r);
      if (r.lat == null) { b.loc = 'no'; want = null; PIN = ''; open(b, null); return; }
      b.part = true; PIN = C.keyOf(Math.floor(C.wx(r.lng)), Math.floor(C.wy(r.lat))); want = { b, at: { lat: r.lat, lng: r.lng } }; MAP.setView(r.lat, r.lng, 18); open(b, want.at); refresh(); pend();
    }

    /* ---------- 찾기: 기존 찾기 결과 아래(또는 위)에 덧붙임 — 시·군·구 색인은 하나만, 필요할 때만 받음 ---------- */
    const IX = new Map(); let job = null, enter = '', go = '', more = 0, tm = 0;
    let CNT = null; const count = () => CNT || (CNT = from('json', 'count.json').then(j => { if (!j) throw new Error('count'); return j; }).catch(e => { CNT = null; throw e; }));
    function index(g) {
      for (const [k, v] of IX) if (k !== g && v.st === 'wait') { v.ac.abort(); IX.delete(k); }
      const h = IX.get(g); if (h) { IX.delete(g); IX.set(g, h); return h; }
      const v = { st: 'wait', ac: new AbortController() }; IX.set(g, v);
      const part = async p => { for (let i = 0; ; i++) try { return await from('gz', p + '/' + g + '.json.gz', v.ac.signal, 45000); } catch (e) { if (v.ac.signal.aborted || e.final || i >= 2) throw e; await new Promise(o => setTimeout(o, 700 * 2 ** i)); } };
      Promise.all([part('s'), part('u').catch(e => { if (v.ac.signal.aborted) throw e; return 'bad'; })]).then(async ([s, u]) => {
        if (s !== null && !Array.isArray(s)) throw new Error('색인 모양');
        /* 파일이 없을 때 원래 빈 곳인지 못 받은 것인지는 자료와 함께 나온 집계(count.json)로만 가림 */
        /* 200 으로 왔어도 줄 수가 집계와 다르면 잘린 것 — '찾지 못했어요'라고 하지 않고 못 받은 것으로 침(집계를 못 받아도 확인할 수 없으므로 같음) */
        const c = await count(), e = C.tally(c && c.sgg && c.sgg[g]); if (!e || (s ? s.length : 0) !== e.ok) throw new Error('색인 줄 수'); if (u !== 'bad' && (!(u === null || Array.isArray(u)) || (u ? u.length : 0) !== e.u)) u = 'bad'; if (!C.uniq(s, u === 'bad' ? null : u)) throw new Error('건물 번호가 겹침');
        s = e.ok || e.u ? s || [] : null;      // 지도에 있는 건물이 없어도 위치 미확인 건물이 있으면 그것을 찾아 줌
        v.ubad = !Array.isArray(u) && u !== null; v.s = s; v.u = Array.isArray(u) ? u : [];
        if (tidy) for (const a of [v.s || [], v.u]) for (const r of a) if (String(r[3]).indexOf('(') >= 0) r[3] = tidy(r[3]);
        v.st = 'ok'; while (IX.size > (phone ? 1 : 2)) IX.delete(IX.keys().next().value); later(0);
      }).catch(() => { if (v.ac.signal.aborted) return; v.st = 'err'; later(0); });
      return v;
    }
    const later = ms => { clearTimeout(tm); tm = setTimeout(append, ms); };
    const li = (attr, t, s) => `<li data-ab-row><button type="button" ${attr}><b>${t}</b><small>${s}</small></button></li>`, msg = t => `<li class="msg" data-ab-row>${t}</li>`, head = t => `<li class="bhd" data-ab-row>${t}</li>`;
    async function append() {
      const out = $('sres'), v = $('q').value.trim(); if (!v || !out.children.length) return;
      try { await ready(); } catch (e) { return; } if ($('q').value.trim() !== v || !out.children.length) return;
      if (!SRC) { if (!boot) begin(); if (boot === 'wait') return later(300); if (enter === v && (C.parse(v, NM).lot || C.road(v, NM)) && root.JDJ_PSEARCH) { enter = ''; root.JDJ_PSEARCH.tryGo(v); } return; }      // 건물 자료를 못 받으면 예전 찾기 그대로(지번 Enter 는 필지 상세로)
      const q = C.parse(v, NM), busy = [...out.querySelectorAll('li.msg:not([data-ab-row])')].some(x => /중이에요|받고 있어요/.test(x.textContent)), own = out.querySelectorAll('li:not([data-ab-row]) button:not([data-parcel])').length;
      if (!q.lot && normLen(q.name) < 2) return;
      const rd = C.road(v, NM); if (rd) return roadRows(rd, out);
      if (q.here && q.name && !region) { const d = nation(q.name, busy, own); if (d) { paintRows(d, out, own, false); job = { v, N: d.N }; enter = ''; return; } }      // 지역을 안 적은 이름은 전국에서(묶음이 아직 없으면 지금 보는 시·군·구에서)
      const gs = q.here ? [H.here()].filter(g => g && NM.sgg(g)) : q.gs, hk = v + '|' + gs.join(); let h = '', R = null;
      if (!gs.length) return;
      if (gs.length > 1) {
        if (!q.lot && !q.dong) return;      // '중구 ○○'처럼 지역이 여럿인 이름 찾기는 기존 결과만
        const say = (q.lot || q.name) ? gs.slice(0, 12).map(g => li(`data-ab-q="${esc(NM.place(g) + ' ' + dongsOf(q, g) + ' ' + (q.lot || q.name))}"`, esc(`${NM.place(g)} ${dongsOf(q, g)}`), '이 지역의 건물 찾기')).join('') : '';
        if (!say) return; h = head('같은 이름의 동네가 여러 곳이에요 — 지역을 골라 주세요') + say + (gs.length > 12 ? msg(`모두 ${gs.length}곳이에요. 시·군·구 이름을 함께 적으면 바로 찾아요.`) : '');
      } else {
        const g = gs[0], have = IX.get(g), auto = q.lot || go === hk || (have && have.st === 'ok') || (!busy && !own);
        if (!auto) h = li(`data-ab-go="${esc(hk)}"`, esc(`'${q.name}' 건물 더 찾기`), esc(`${NM.place(g)}의 모든 건물에서 찾아요(거래가 없는 건물 포함)`));
        else {
          const X = index(g), pl = NM.place(g);
          if (X.st === 'wait') h = msg(`${esc(pl)}의 건물 목록을 받는 중이에요…`);
          else if (X.st === 'err') h = `<li class="msg" data-ab-row>건물 목록을 받지 못했어요.</li>` + li(`data-ab-re="${g}"`, '다시 시도', esc(pl) + '의 건물 목록');
          else if (X.s === null) h = msg(`${esc(pl)}의 건물 자료는 아직 준비 중이에요.`);
          else {
            R = C.find(X.s, X.u, q, g, 12 + more, NM); const ex = q.lot && !busy && own ? H.lotRows(v) : 0;
            if (!R.n && X.ubad) h = msg(`${esc(pl)}의 건물 가운데 위치를 확인하는 중인 건물 목록을 받지 못했어요. 그래서 이 건물이 없다고 말할 수 없어요.`) + li(`data-ab-re="${g}"`, '다시 시도', esc(pl) + '의 건물 목록');
            else if (!R.n) h = own && !q.lot ? '' : msg(`${esc(pl)}에서 '${esc(q.lot ? [dongsOf(q, g), q.lot].filter(Boolean).join(' ') : q.name)}' 건물을 찾지 못했어요. 번지나 이름을 다시 확인해 주세요.`);
            else if (ex && more < 1) h = li('data-ab-more', `이 지번의 건물 ${R.n.toLocaleString('ko-KR')}동 보기`, '용도·준공연도·층수·면적');      // 거래로 이미 찾은 지번 — 같은 건물을 두 줄로 보여 주지 않음
            else h = head(`${esc(pl)}에서 찾은 건물 ${R.n.toLocaleString('ko-KR')}동`) + R.list.map((r, i) => { const a = C.addr(NM, r.bjd, r.lot, g, r.dong, r.st); return li(`data-ab-i="${i}"`, esc(r.nm || a.short || '이름 없는 건물') + (r.lat == null ? '<i class="ab-tag" style="font-style:normal">위치 확인 중</i>' : ''), esc(C.sub(r, a))); }).join('')
              + (R.n > R.list.length ? li('data-ab-more', `${(R.n - R.list.length).toLocaleString('ko-KR')}동 더 보기`, '동·번지나 이름을 더 적으면 빨리 찾아요') : '');
            if (R.unN) h += `<li class="msg" data-ab-row>번지 글자는 같지만 특수지이거나 지번을 확인하는 중인 건물 ${R.unN.toLocaleString('ko-KR')}동 — 찾으신 번지의 건물이 아닐 수 있어요.</li>` + R.un.map((r, i) => { const a = C.addr(NM, r.bjd, r.lot, g, r.dong, r.st); return li(`data-ab-u="${i}"`, esc(r.nm || a.short || '이름 없는 건물'), esc(C.sub(r, a))); }).join('');
            if (X.ubad && R.n) h += msg('위치 확인 중인 건물 목록은 받지 못했어요.');
            if (q.here && q.name) h += msg('지금 보는 시·군·구만 찾아봤어요. 다른 지역은 지역 이름을 함께 적어 주세요(예: ○○구 ○○빌딩).');
          }
        }
      }
      if (R && !R.n && IX.get(gs[0]) && IX.get(gs[0]).ubad) R = null;      // 다 확인하지 못한 0건은 결과로 치지 않음(Enter 로 필지 상세에 넘기지 않음)
      job = { v, g: gs[0], R, hk }; const ex = q.lot && own ? H.lotRows(v) : 0; paintRows({ h }, out, own, q.lot && !ex); fin(q, busy, ex, R, v);
    }
    function paintRows(d, out, own, top) {
      const old = out.querySelectorAll('[data-ab-row]'), sig = d.h + '|' + own; if (old.length && out._ab === sig) return; old.forEach(x => x.remove()); out._ab = sig; if (d.h) out.insertAdjacentHTML(top ? 'afterbegin' : 'beforeend', d.h);
    }
    /* ---------- 전국 이름 찾기: 찾는 말 하나에 작은 묶음 하나만 ---------- */
    let NX = null, region = '', all = false, only = ''; const NB = new Map();
    const names = () => NX || (NX = { st: 'wait', p: from('json', 'n/index.json').then(j => { if (!j) { NX.st = 'none'; return; } if (!(j.b > 0) || !Array.isArray(j.split)) throw new Error('n'); NX.ix = j; NX.st = 'ok'; }).catch(() => { NX.st = 'err'; }).then(() => later(0)) });
    function nation(name, busy, own) {
      const X = names(); if (X.st === 'none') return null; if (X.st === 'wait') return { h: msg('건물 이름을 찾는 중이에요…') };
      const again = li('data-ab-names', '다시 시도', '전국 건물 이름'), here = H.here(), near = here && NM.sgg(here) ? li('data-ab-near-go', esc(`'${name}' 지금 보는 지역에서 찾기`), esc(`${NM.place(here)} — 이름 가운데 글자로도 찾아요`)) : '';
      if (X.st === 'err') return { h: msg('전국 건물 이름을 받지 못했어요.') + again + near };
      if (!all && (busy || own)) return { h: li('data-ab-all', esc(`'${name}' 건물 더 찾기`), '전국의 모든 건물에서 찾아요(거래가 없는 건물 포함)') + near };
      const k = C.nameKey(name, X.ix); if (k.more) return { h: msg('이 이름으로 시작하는 건물이 아주 많아요. 이름을 한 글자 더 적거나 지역을 함께 적어 주세요.') + near };
      let B = NB.get(k.b); if (!B) { NB.set(k.b, B = { st: 'wait' }); while (NB.size > 6) NB.delete(NB.keys().next().value); from('gz', 'n/' + k.b + '.json.gz').then(d => { if (!d) throw new Error('n'); B.d = d; B.st = 'ok'; }).catch(() => { B.st = 'err'; }).then(() => later(0)); }
      if (B.st === 'err') return { h: msg('전국 건물 이름을 받지 못했어요. 그래서 이 이름의 건물이 없다고 말할 수 없어요.') + again + near };      // 실패를 남겨 두고 [다시 시도]를 눌렀을 때만 다시 받음(끝없이 되풀이하지 않게)
      if (B.st === 'wait') return { h: msg('전국 건물 이름에서 찾는 중이에요…') }; let N; try { N = C.findNames(B.d, k.key, name, only ? 1e9 : 10 + more); } catch (e) { return { h: msg('전국 건물 이름을 읽지 못했어요.') + again + near }; }
      if (!N.n) return { h: msg(`'${esc(name)}'(으)로 시작하는 건물을 전국에서 찾지 못했어요. 이름 가운데 글자라면 지역을 함께 적어 주세요(예: ○○구 ○○빌딩).`) + near };
      if (only) { N.list = N.list.filter(r => r.nm === only); N.n = N.list.length; } const one = N.list.length === 1 && N.n === 1, lim = one ? 20 + more : 4, rows = [];      // 이름 하나만 볼 때는 그 이름이 있는 지역을 끝까지
      for (const r of N.list) { const at = r.at.slice().sort((a, b) => (b[0] === here) - (a[0] === here) || b[1] - a[1]); at.slice(0, lim).forEach(([g, c]) => rows.push({ nm: r.nm, g, c })); if (at.length > lim) rows.push({ nm: r.nm, left: at.length - lim }); }
      return { N: { rows }, h: head(`전국에서 찾은 건물 이름 ${N.n.toLocaleString('ko-KR')}가지`) + rows.map((r, i) => r.left ? (one ? li('data-ab-more', `다른 지역 ${r.left.toLocaleString('ko-KR')}곳 더 보기`, esc(r.nm)) : li(`data-ab-only="${i}"`, esc(`'${r.nm}' 다른 지역 ${r.left.toLocaleString('ko-KR')}곳 더 보기`), '이 이름이 있는 시·군·구를 모두 보여 드려요')) : li(`data-ab-nm="${i}"`, esc(r.nm), esc(`${NM.place(r.g) || '지역 확인 중'} · ${r.c.toLocaleString('ko-KR')}동`))).join('') + (N.n > N.list.length ? li('data-ab-more', `이름 ${(N.n - N.list.length).toLocaleString('ko-KR')}가지 더 보기`, '이름이나 지역을 더 적으면 빨리 찾아요') : '') + near };
    }
    /* ---------- 도로명 주소: 누르거나 Enter 를 쳤을 때만 주소 찾기(필지 상세와 같은 서버)에 물어 공식 필지번호를 받고, 그 지번의 건물을 보여 줌. 적는 동안에는 묻지 않고 주소를 저장하지 않음 ---------- */
    let RD = null;
    const askRoad = rd => { const X = RD = { rd, st: 'wait' }; later(0); const have = root.JDJ_APARCEL ? Promise.resolve() : new Promise((ok, no) => { const s = D.createElement('script'); s.src = H.SITE + 'assets/asst-parcel.js'; s.onload = ok; s.onerror = no; D.head.appendChild(s); });
      have.then(() => root.JDJ_APARCEL.lookup(rd)).then(j => { const p = j && j.ok && C.parsePnu(j.pnu); if (p && !C.roadSure(rd, j, NM)) { X.st = 'many'; X.road = j.road || ''; } else if (p) { X.st = 'ok'; X.p = p; X.road = j.road || rd; } else X.st = j && (j.err === 'notfound' || j.err === 'nolot') ? 'none' : 'err'; }).catch(() => { X.st = 'err'; }).then(() => { if (RD === X) later(0); }); };
    function roadRows(rd, out) {
      if (enter && enter.replace(/\s+/g, ' ') === rd) { enter = ''; if (!RD || RD.rd !== rd || RD.st === 'err') askRoad(rd); }
      const X = RD && RD.rd === rd ? RD : null, own = 0; let h = '', R = null, g = ''; const parcel = root.JDJ_PSEARCH ? li('data-ab-parcel', '땅·건물 상세 화면에서 보기', '공시지가·용도지역 등') : '';
      if (!X) h = li('data-ab-road', esc(`'${rd}' 도로명 주소로 건물 찾기`), '공식 주소로 바꿔 그 지번의 건물을 보여 드려요');
      else if (X.st === 'wait') h = msg('도로명 주소를 찾는 중이에요…');
      else if (X.st === 'none') h = msg(`'${esc(rd)}' 도로명 주소를 찾지 못했어요. 시·군·구 이름과 건물 번호를 함께 적어 주세요(예: ○○구 ○○로 12).`);
      else if (X.st === 'many') h = msg('이 도로명 주소가 여러 곳에 있거나 한 곳으로 확정되지 않았어요. 시·군·구 이름을 함께 적어 주세요(예: ○○구 ○○로 12).') + (X.road && C.road(X.road, NM) && X.road !== rd ? li(`data-ab-road="${esc(X.road)}"`, esc(X.road), '혹시 이 주소인가요? 누르면 이 주소로 찾아요') : '') + parcel;
      else if (X.st === 'err') h = msg('주소를 찾는 서버에서 답을 받지 못했어요.') + li('data-ab-road', '다시 시도', esc(rd)) + parcel;
      else { g = X.p.bjd.slice(0, 5); const I = NM.dong(X.p.bjd) ? index(g) : { st: 'err' };
        if (I.st === 'wait') h = msg(`${esc(NM.place(g))}의 건물 목록을 받는 중이에요…`); else if (I.st === 'err' || I.s === null) h = msg('이 주소의 건물 목록을 받지 못했어요.') + (NM.sgg(g) ? li(`data-ab-re="${g}"`, '다시 시도', esc(NM.place(g)) + '의 건물 목록') : '') + parcel;
        else { R = C.find(I.s, I.u, { lot: X.p.lot, codes: new Map([[g, new Set([X.p.bjd])]]) }, g, 12 + more, NM); const exact = R.list.filter(r => C.normLot(r.lot) === X.p.lot); if (exact.length !== R.list.length) R = { n: exact.length, list: exact };
          const A = C.addr(NM, X.p.bjd, X.p.lot, g); h = head(`${esc(X.road)} = ${esc(A.short)}`) + (R.n ? R.list.map((r, i) => li(`data-ab-i="${i}"`, esc(r.nm || A.short) + (r.lat == null ? '<i class="ab-tag" style="font-style:normal">위치 확인 중</i>' : ''), esc([A.full, C.KIND[r.k]].filter(Boolean).join(' · ')))).join('') + (R.n > R.list.length ? li('data-ab-more', `${(R.n - R.list.length).toLocaleString('ko-KR')}동 더 보기`, '같은 지번의 건물') : '') : msg(I.ubad ? '위치를 확인하는 중인 건물 목록을 받지 못해, 이 지번에 건물이 없다고 말할 수 없어요.' : '이 지번의 건물을 건물 자료에서 찾지 못했어요.')) + parcel; } }
      job = { v: $('q').value.trim(), g, R, rd }; paintRows({ h }, out, own, true);
    }
    /** Enter 로 지번을 찾았을 때: 건물이 하나면 바로 열고, 하나도 없으면 예전처럼 필지 상세로 */
    function fin(q, busy, ex, R, v) { if (enter !== v || !q.lot || busy || !R) return; enter = ''; if (ex) return; if (R.n === 1) pick(R.list[0], job.g); else if (!R.n && root.JDJ_PSEARCH) root.JDJ_PSEARCH.tryGo(v); }
    const normLen = s => String(s || '').replace(/\s+/g, '').length;
    const dongsOf = (q, g) => { const s = q.codes && q.codes.get(g); return s && s.size === 1 ? NM.dong([...s][0]) : s ? [...s].map(c => NM.dong(c).split(' ').pop())[0] : ''; };
    new MutationObserver(() => { const out = $('sres'); if (out.children.length && !out.querySelector('[data-ab-row]')) later(0); }).observe($('sres'), { childList: true });
    $('q').addEventListener('input', () => { more = 0; go = ''; enter = ''; region = ''; all = false; only = ''; });
    $('q').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { enter = $('q').value.trim(); later(80); } });
    /* 도로명 주소 Enter: 필지 상세로 바로 가지 않고 건물부터(못 찾으면 목록의 단추로 필지 상세). 다른 Enter 처리보다 먼저 받음 */
    D.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing || e.target !== $('q') || !C.road($('q').value, NM)) return; e.preventDefault(); e.stopImmediatePropagation(); enter = $('q').value.trim(); later(0); }, true);
    $('sres').addEventListener('click', e => {
      const b = e.target.closest('[data-ab-row] button'); if (!b) return; const d = b.dataset;
      if (d.abI != null && job && job.R) pick(job.R.list[+d.abI], job.g); else if (d.abU != null && job && job.R) pick(job.R.un[+d.abU], job.g);
      else if (d.abNm != null && job && job.N) { const r = job.N.rows[+d.abNm]; go = NM.place(r.g) + ' ' + r.nm + '|' + r.g; H.search(NM.place(r.g) + ' ' + r.nm); } else if (d.abAll != null) { all = true; append(); } else if (d.abNearGo != null) { region = 1; go = $('q').value.trim() + '|' + H.here(); append(); } else if (d.abNames != null) { NX = null; NB.clear(); append(); } else if (d.abOnly != null && job && job.N) { only = job.N.rows[+d.abOnly].nm; more = 0; append(); } else if (d.abRoad) { $('q').value = d.abRoad; askRoad(C.road(d.abRoad, NM)); H.search(d.abRoad); } else if (d.abRoad != null) askRoad(job.rd); else if (d.abParcel != null) root.JDJ_PSEARCH.tryGo($('q').value);
      else if (d.abQ) H.search(d.abQ); else if (d.abGo) { go = d.abGo; append(); } else if (d.abMore != null) { more = more * 2 + 30; append(); } else if (d.abRe) { IX.delete(d.abRe); CNT = null; append(); }
    });
    /* 지번 → 그 지번에 선 건물들의 자리(거래 지도가 위치 없는 줄을 채울 때, assets/map-live.js). [] = 자료를 다 받았고 확인된 건물이 없음 · null = 못 받음.
       색인은 한 번에 한 시·군·구씩 차례로 받고, 사람이 찾는 중인 색인을 끊지 않음. 공식 필지번호가 똑같을 때만 */
    const LS = new Map(), nap = ms => new Promise(r => setTimeout(r, ms)); let chain = Promise.resolve();
    async function spotsOf(g) {
      const t0 = Date.now(), late = () => Date.now() - t0 > 45000; if (!boot) begin(); while (boot === 'wait' && !late()) await nap(60); if (boot !== 'ok') return null;
      const v = SRC.v + '|' + SRC.g, h = LS.get(g); if (h && h.v === v) return h.m;
      /* 받은 색인(X)은 직접 쥐고 기다림 — 찾기 창고(휴대폰은 한 칸)에서 밀려나도 다시 받지 않음. 찾기가 이 색인을 끊었을 때만 찾기가 끝난 뒤 다시 */
      for (let X = null; ;) {
        if (late()) return null;
        if (!X || X.ac.signal.aborted && X.st !== 'ok') { X = null; if ([...IX].some(([k, x]) => k !== g && x.st === 'wait')) { await nap(120); continue; } X = index(g); }
        if (X.st === 'err') return null; if (X.st !== 'ok') { await nap(60); continue; }
        if (SRC.v + '|' + SRC.g !== v) return null;
        const m = C.lotSpots(X.s); LS.delete(g); LS.set(g, { v, m }); while (LS.size > (phone ? 1 : 2)) LS.delete(LS.keys().next().value); return m;
      }
    }
    root.JDJ_LOTXY = q => { const g = String(q && q.code || ''); if (!/^\d{5}$/.test(g)) return Promise.resolve(null);
      const run = chain.then(async () => { const nm = await ready(), k = C.pnuFor(nm, g, q.dong, q.jibun); if (!k) return []; const m = await spotsOf(g); return m ? (m.get(k) || []).map(p => ({ lat: p.lat, lng: p.lng })) : null; }).catch(() => null); chain = run; return run; };
    refresh();
    return { refresh, tap, each, zoom: C.ZOOM, stat: () => Object.assign({}, perf, ST.stat(), { link: LINK.size, ix: [...IX.keys()], sel: SEL && SEL.b && SEL.b.id || '' }) };
  }
  root.JDJ_ALLBLD = { start };
})(window);
