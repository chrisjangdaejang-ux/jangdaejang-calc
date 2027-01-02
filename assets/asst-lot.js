/* 지번으로 건물 찾기 — 대표 12/25 13:17 "빌라 이름이 없으면 지번으로 표기하고, 그 지번으로 검색되게"
   찾기 함수 find(E, q) 는 AI 비서 도구(lot_lookup)와 지도·검색창이 함께 쓰도록 화면 의존 없이(자료 창구 E.loadNR 만).
     q = { code: 시·군·구 코드 5자리, dong: '상계동', main: 본번, sub: 부번(없으면 ''), san: 산 지번 여부 }
     자료: 같은 시·군·구의 연립·다세대 전월세(rent/v) · 오피스텔 전월세(rent/o) · 아파트 전월세(rent) · 연립·다세대 매매 건물 카드(villa b[])
     → { exact: [건물…], same_main: [부번만 다른 건물…] } — 부번까지 맞으면 exact, 본번만 말했으면 same_main 후보(되묻기용)
   건물 하나: { kind, dong, jibun, name(이름이 없으면 ''), label('동 + 지번' 또는 '동 + 이름(지번)'), area_bands[], jeonse{v,n,from,to}, wolse{dep,rent,n}, sale{v,n,last}, at }
   금액 만 원. 전세 대표값은 최근 6개월 월세 0 이 명시된 신규 계약 2건 이상일 때만(1건이면 사례로만) — 매매 후보 전세와 같은 기준. 실제 지번은 코드에 고정하지 않음(시험은 가상 지번).
   브라우저 window.JDJ_XLOT · node require. 시험: node tools/asst-lot-test.js */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const won = m => { m = Math.round(+m || 0); const e = Math.floor(m / 1e4), r = m % 1e4; return !m ? '0원' : e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`; };
  const med = a => { const b = a.slice().sort((x, y) => x - y), k = b.length >> 1; return !b.length ? null : b.length % 2 ? b[k] : Math.round((b[k - 1] + b[k]) / 2); };
  const dKo = d => { const s = String(d || ''); return /^\d{8}$/.test(s) ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}` : s; };

  /** '123-45'·'123번지'·'산 23-1'·'123' → { main, sub, san } | null */
  function parseJibun(s) {
    const m = /(산\s*)?(\d{1,5})(?:\s*-\s*(\d{1,4}))?\s*(?:번지)?/.exec(String(s || ''));
    if (!m) return null;
    return { san: !!m[1], main: String(+m[2]), sub: m[3] ? String(+m[3]) : '' };
  }
  /** 사용자 글에서 '동 이름 + 지번' 찾기('○○동 123-45 전세' → { dong:'○○동', main:'123', sub:'45' }) — 동 바로 뒤 지번만(층·호·금액과 헷갈리지 않게) */
  function lotInText(t) {
    const m = /([가-힣0-9]{1,10}(?:동|가|리|읍|면))\s*(산\s*)?(\d{1,5})(?:\s*-\s*(\d{1,4}))?(?:\s*번지)?(?![\d억만천원평㎡층호]|\s*(?:억|만|천|원|평|㎡|층|호|동\b))/.exec(String(t || ''));
    if (!m) return null;
    return { dong: m[1], san: !!m[2], main: String(+m[3]), sub: m[4] ? String(+m[4]) : '' };
  }
  const normJ = j => { const p = parseJibun(j); return p ? (p.san ? '산' : '') + p.main + (p.sub && p.sub !== '0' ? '-' + p.sub : '') : ''; };
  const mainOf = j => { const p = parseJibun(j); return p ? (p.san ? '산' : '') + p.main : ''; };

  /** 전월세 계약 목록 u[10] = [계약일, 전용, 층, 보증금, 월세, 0 신규·1 갱신·2 미기재, …] → 최근 6개월 전세 대표값·월세 */
  function leaseOf(list, to) {
    if (!Array.isArray(list) || !/^\d{6}$/.test(String(to || ''))) return {};
    const y = +String(to).slice(0, 4), m = +String(to).slice(4, 6), from = (m > 5 ? y * 100 + m - 5 : (y - 1) * 100 + m + 7) * 100 + 1, toN = +to * 100 + 31;
    const z = x => x !== null && x !== '' && x !== undefined && Number.isFinite(+x) && +x === 0;
    const rec = list.filter(c => Array.isArray(c) && +c[0] >= from && +c[0] <= toN && +c[3] > 0);
    const js = rec.filter(c => z(c[4])), nw = js.filter(c => +c[5] === 0 && c[5] !== null && c[5] !== ''), ws = rec.filter(c => +c[4] > 0);
    const out = {};
    if (nw.length >= 2) out.jeonse = { v: med(nw.map(c => +c[3])), n: nw.length, from: String(Math.min(...nw.map(c => +c[0]))), to: String(Math.max(...nw.map(c => +c[0]))) };
    else if (nw.length === 1) out.jeonse_one = { dep: +nw[0][3], date: String(nw[0][0]) };
    if (js.length && !out.jeonse) out.jeonse_all = { v: med(js.map(c => +c[3])), n: js.length, note: '신규·갱신·미기재가 섞인 전세 계약 — 대표값 아님' };
    if (ws.length) out.wolse = { dep: med(ws.map(c => +c[3])), rent: med(ws.map(c => +c[4])), n: ws.length };
    out.last = rec.length ? String(Math.max(...rec.map(c => +c[0]))) : '';
    return out;
  }

  const realName = (name, jibun) => { const n = String(name || '').replace(/\(\s*(산\s*)?\d+(-\d+)?\s*\)$/, '').trim(); return n && n !== jibun && !/^(산\s*)?\d+(-\d+)?$/.test(n) ? n : ''; };   // 이름 칸이 '(33-5)'처럼 괄호 지번이거나 끝에 '(지번)'이 붙은 것도 지번으로(villa-core nameOf 와 같은 규칙)   // 엔진은 이름 없는 건물의 이름 칸에 지번을 넣음
  /** 같은 동·지번의 목록 L 에서 찾은 건물 b 와 같은 건물 하나 | null — 원문 이름이 똑같은 것이 하나 → 정리한 이름이 똑같은 것이 하나 → 한쪽에 이름이 없고 후보가 하나.
      같은 지번에 여럿인데 이름으로 가려지지 않으면 첫 줄을 고르지 않고 null(ChatGPT #1072) */
  function oneOf(L, nameOf, b) {
    const raw = (b.raw || []).map(r => r[2]), e = L.filter(x => raw.includes(String(nameOf(x) || ''))); if (e.length) return e.length === 1 ? e[0] : null;
    const rn = x => realName(nameOf(x), b.jibun), m = L.filter(x => b.name && rn(x) === b.name); if (m.length) return m.length === 1 ? m[0] : null;
    return L.length === 1 && (!b.name || !rn(L[0])) ? L[0] : null;
  }
  /** 다른 화면으로 넘길 단지 열쇠: 화면에 보이는 정리한 이름이 아니라 자료에 적힌 원문 그대로 */
  const rawKey = b => (b.raw && b.raw[0] || [b.dong, b.jibun, b.name || '']).join('|');

  async function find(E, q) {
    if (!E || !E.loadNR || !q || !/^\d{5}$/.test(String(q.code || '')) || (!q.main && !q.name)) return { ok: false, why: 'args' };
    const want = q.main ? (q.san ? '산' : '') + String(+q.main) + (q.sub && q.sub !== '0' ? '-' + String(+q.sub) : '') : '', wantMain = q.main ? (q.san ? '산' : '') + String(+q.main) : '';
    /* 건물 이름으로 찾기(대표 12/27 — 구분상가 시세를 건물 이름이나 지번으로): 이름이 들어 있는 건물의 지번을 먼저 모아 그 지번들로 찾음 */
    const nq = q.name ? String(q.name).replace(/\s+/g, '').replace(/(상가|건물|빌딩)$/, '') : '';
    const dongOk = d => !q.dong || String(d || '') === q.dong || String(d || '').replace(/\d+가$/, '') === String(q.dong).replace(/\d+가$/, '');
    const load = f => Promise.resolve(E.loadNR(f, q.code)).catch(() => null);
    const [RV, RO, RA, VB, CM] = await Promise.all([load('rent/v'), load('rent/o'), load('rent'), load('villa'), load('comm')]);
    let nameJ = null; if (nq && !want) { nameJ = new Set(); const hit = (nm, d, j) => { const x = String(nm || '').replace(/\s+/g, ''); if (x && dongOk(d) && x.indexOf(nq) >= 0 && normJ(j)) nameJ.add(d + '|' + normJ(j)); };
      [RV, RO, RA].forEach(doc => doc && Array.isArray(doc.units) && doc.units.forEach(u => Array.isArray(u) && hit(u[1], u[0], u[3]))); if (VB && Array.isArray(VB.b)) VB.b.forEach(v => v && hit(v.n, v.d, v.j)); }
    const jOk = (d, j) => { const x = normJ(j); if (!x) return false; if (nameJ) return nameJ.has(d + '|' + x); return x === want || mainOf(x) === wantMain; };
    const B = new Map();
    const put = (kind, dong, jibun, name) => { const nm = realName(name, jibun), k = [kind, dong, normJ(jibun), nm].join('|'); if (!B.has(k)) B.set(k, { kind, dong, jibun: normJ(jibun), name: nm, bands: [], raw: [] }); const b = B.get(k), w = [dong, jibun, name].map(x => String(x == null ? '' : x)); if (!b.raw.some(x => x.join('|') === w.join('|'))) b.raw.push(w); return b; };
    const scanRent = (doc, kind) => { if (!doc || !Array.isArray(doc.units)) return; const to = String(doc.to || '');
      doc.units.forEach(u => { if (!Array.isArray(u) || !dongOk(u[0])) return; if (!jOk(u[0], u[3])) return;
        const b = put(kind, u[0], u[3], u[1]); b.bands.push({ band: u[2], area: +u[4] || undefined, lease: leaseOf(u[10], to) }); }); };
    scanRent(RV, '연립·다세대'); scanRent(RO, '오피스텔'); scanRent(RA, '아파트');
    if (VB && Array.isArray(VB.b)) VB.b.forEach(v => { if (!v || !dongOk(v.d)) return; if (!jOk(v.d, v.j)) return;
      const b = put('연립·다세대', v.d, v.j, v.n); const tr = Array.isArray(v.tr) ? v.tr.filter(t => Array.isArray(t) && +t[1] > 0) : [];
      /* 매매는 전용면적대별로(운영 시험 JB-1#2: 22.7㎡ 전세 옆에 57㎡ 매매 2억과 여러 면적이 섞인 중간값 9,250만이 함께 나오던 것) — 면적 ±10% 묶음, 묶음마다 마지막 거래·최근 1년 중간값 */
      const groups = []; tr.forEach(t => { const a = +t[2] || 0; let g = groups.find(x => a && Math.abs(x.area - a) <= x.area * 0.1); if (!g) { g = { area: a, tr: [] }; groups.push(g); } g.tr.push(t); });
      const lastY = tr.length ? +String(tr.map(t => +t[0]).sort((p, q) => q - p)[0]).slice(0, 4) : 0;
      b.sale_by_area = groups.map(g => { const ts = g.tr.slice().sort((p, q) => +q[0] - +p[0]), rec = ts.filter(t => +String(t[0]).slice(0, 4) >= lastY - 1);
        return { area: g.area || undefined, last: { date: String(ts[0][0]), price: +ts[0][1], floor: ts[0][4] }, n: ts.length, med_recent: rec.length >= 2 ? med(rec.map(t => +t[1])) : undefined, recent_n: rec.length }; });
      b.sale = { n: tr.length, last_date: tr.length ? String(Math.max(...tr.map(t => +t[0]))) : '', built: v.y || undefined, type: v.t || undefined }; });
    /* 구분상가·사무실(집합 건물의 한 칸) — comm/{구}.json units. 건물 값 계산은 지도 건물 카드·comm_price bldg 와 같은 assets/comm-bldg.js 한 곳(buildings·stat·rows)에서만
       (시세 = 최근 3년 지분 뺀 거래 전용 3.3㎡당 가운데값, 3건부터 · 통건물·공장·토지는 지번이 가려져 여기 없음) */
    const CB = (E && E.CBLD) || root.JDJ_CBLD || req('./comm-bldg.js');
    if (CM && CB && CB.buildings) CB.buildings(CM, q.code, null).forEach(cb => { if (!dongOk(cb.dong) || !jOk(cb.dong, cb.jibun)) return; const b = put('구분상가·사무실', cb.dong, cb.jibun, cb.name || '');
      const st = cb.st, rs = CB.rows(cb), one = x => ({ date: String(x.date), area: x.area, floor: x.floor, amt: x.amt, ppy: x.up != null ? Math.round(x.up) : null, direct: x.direct, share: x.share });
      b.comm = { use: cb.use, zone: cb.zone_t, built: cb.by || undefined, n: st.n, n3: st.np, ppy_med: st.rp && st.rp.um != null ? Math.round(st.rp.um) : undefined, ppy_label: st.rp && st.rp.um != null ? st.rp.label : undefined, ppy_n: st.rp ? st.rp.n : undefined, ppy_from: st.rp && st.rp.from ? String(st.rp.from) : undefined, ppy_to: st.rp ? String(st.rp.to || '') : undefined, ppy_why: st.rp && st.rp.why ? st.rp.why : undefined, ppy_med_3y: st.um != null ? Math.round(st.um) : undefined, from: st.first ? String(st.first) : '', to: st.last ? String(st.last) : '',   /* 대표 시세 = 지도 건물 카드와 같은 st.rp(3개월 5건부터·아니면 1년) · 3년은 ppy_med_3y */
        last: rs[0] ? one(rs[0]) : null, recent: rs.slice(0, 5).map(one), data_to: String(CM.to || '') }; });
    /* 같은 동·지번에 이름이 있는 건물(오피스텔·아파트 등)이 있으면 구분상가 칸에도 그 이름 */
    [...B.values()].forEach(b => { if (b.name || !b.comm) return; const o = [...B.values()].find(x => x !== b && x.name && x.dong === b.dong && x.jibun === b.jibun); if (o) b.name = o.name; });
    const all = [...B.values()].map(b => { const label = `${b.dong} ${b.name ? `${b.name}(${b.jibun})` : b.jibun}`; return Object.assign(b, { label, no_name: !b.name }); });
    const exact = nameJ ? all : all.filter(b => b.jibun === want), same = nameJ ? [] : all.filter(b => b.jibun !== want && mainOf(b.jibun) === wantMain);
    return { ok: true, want: want || q.name, exact, same_main: same, to: String((RV && RV.to) || (RA && RA.to) || '') };
  }

  /* ---------- AI 비서 도구 ---------- */
  const rowOf = b => {
    const bs = b.bands.map(x => { const L = x.lease || {}, parts = [];
      if (L.jeonse) parts.push(`전세 신규 ${L.jeonse.n}건 중간값 ${won(L.jeonse.v)}(${dKo(L.jeonse.from)}~${dKo(L.jeonse.to)})`);
      else if (L.jeonse_one) parts.push(`전세 신규 1건 ${won(L.jeonse_one.dep)}(${dKo(L.jeonse_one.date)} — 사례)`);
      else if (L.jeonse_all) parts.push(`전세 ${L.jeonse_all.n}건 ${won(L.jeonse_all.v)}(신규·갱신 섞임 — 대표값 아님)`);
      if (L.wolse) parts.push(`월세 ${L.wolse.n}건 보증금 ${won(L.wolse.dep)}·월 ${L.wolse.rent}만 원(중간값)`);
      return `${x.band}${x.area ? `(전용 ${x.area}㎡)` : ''}: ${parts.join(' · ') || '최근 6개월 전월세 계약 없음'}`; });
    const s = Array.isArray(b.sale_by_area) && b.sale_by_area.length ? '매매 ' + b.sale_by_area.slice(0, 4).map(g => `전용 ${g.area || '?'}㎡: 마지막 ${dKo(g.last.date)} ${won(g.last.price)}${g.med_recent ? ` · 최근 1년 ${g.recent_n}건 중간값 ${won(g.med_recent)}` : ` · ${g.n}건`}`).join(' / ') : '';
    if (b.comm) { const c = b.comm, L = c.last, tr = x => `${dKo(x.date)} ${x.floor != null ? x.floor + '층 ' : ''}전용 ${x.area}㎡ ${won(x.amt)}(3.3㎡당 ${won(x.ppy)})${x.direct ? ' 직거래' : ''}${x.share ? ' 지분' : ''}`;
      return `${b.label} [${b.kind}${c.use ? ' · ' + c.use : ''}${c.built ? ` · ${c.built}년 준공` : ''}${b.no_name ? ' · 건물 이름 없음 — 지번으로 표시' : ''}] ${c.ppy_med != null ? `최근 3년(${dKo(c.from)}~${dKo(c.to)} 계약) 지분 뺀 ${c.n3}건 전용 3.3㎡당 가운데값 ${won(c.ppy_med)}` : `최근 3년 지분 뺀 거래 ${c.n3}건이라 가운데값은 내지 않았어요(3건 미만)`} · 최근 거래 ${L ? tr(L) : '없음'}${c.recent.length > 1 ? ` / 그 전: ${c.recent.slice(1, 4).map(tr).join(' · ')}` : ''}`; }
    return `${b.label} [${b.kind}${b.no_name ? ' · 건물 이름 없음 — 지번으로 표시' : ''}] ${bs.join(' / ')}${s ? ' / ' + s : ''}`;
  };
  async function lotLookup(a, E) {
    const X = root.JDJ_ADATA || req('./asst-data-tools.js');
    const IX = E && (E.ix || (E.ixP ? await E.ixP().catch(() => null) : null));
    const R = X && X.regionOf ? X.regionOf({ region: [a.region, a.dong].filter(Boolean).join(' '), code: a.code }, E, IX) : (a.code ? { code: a.code } : null);
    if (!R || !R.code) return { ok: false, why: 'need', need: ['region'], ask: { key: 'region', t: '어느 시·군·구의 지번인가요? (예: 노원구 상계동)', why: '이걸 여쭤보는 이유: 같은 동 이름·같은 지번이 다른 구에도 있어요' } };
    const J = a.jibun ? parseJibun(a.jibun) : null; if (!J && a.name) { const r0 = await find(E, { code: R.code, dong: a.dong || '', name: a.name }); if (!r0.ok) return { ok: false, why: 'nodata' };
      const where0 = `${R.name || ''} ${a.dong || ''} ${a.name}`.replace(/\s+/g, ' ').trim();
      if (!r0.exact.length) return { ok: false, why: 'nomatch', value: { head: `${where0} — 집예보 실거래 자료에서 이 이름의 건물을 찾지 못했어요. 구분상가는 자료에 건물 이름이 없어 지번(○○동 123-4)으로 찾을 수 있어요` }, ask: { key: 'jibun', t: '건물 지번(번지)을 알려 주시면 그 건물 거래로 찾아볼게요. 예: ○○동 123-4', why: '이걸 여쭤보는 이유: 상가 실거래 신고에는 건물 이름이 없고 지번만 있어요' } };
      return { ok: true, value: { head: `${where0} — 이름으로 찾은 건물 ${r0.exact.length}곳`, rows: r0.exact.slice(0, 6).map(rowOf), items: r0.exact.slice(0, 6).map(b => ({ label: b.label, kind: b.kind, name: b.name, no_name: b.no_name, comm: b.comm, sale: b.sale })) }, basis: r0.exact.slice(0, 6).map(rowOf), src: [{ t: '국토교통부 실거래가 공개시스템(상업업무용·연립·다세대·오피스텔·아파트)', url: 'https://rt.molit.go.kr/' }] }; }
    if (!J) return { ok: false, why: 'need', need: ['jibun'], ask: { key: 'jibun', t: '지번(번지)을 알려 주세요. 예: ○○동 123-4', why: '이걸 여쭤보는 이유: 같은 동 안에서도 번지마다 건물이 달라요' } };
    const r = await find(E, { code: R.code, dong: a.dong || '', main: J.main, sub: J.sub, san: J.san });
    if (!r.ok) return { ok: false, why: 'nodata' };
    const where = `${R.name || ''} ${a.dong || ''} ${r.want}`.replace(/\s+/g, ' ').trim();
    /* 본번만 말했는데 같은 본번 건물이 여럿이면(정확히 본번만인 건물이 있어도) 후보를 보여 주고 되묻기 — 운영 시험 JB-2: '1117 빌라'에 본번만인 건물 하나로 답하던 것 */
    if (!J.sub && r.same_main.length && (r.exact.length + r.same_main.length) >= 2) { const cs = r.exact.concat(r.same_main);
      return { ok: false, why: 'need', need: ['pick'], value: { head: `${where} — 같은 본번(${mainOf(r.want)}) 건물이 ${cs.length}곳 있어요`, candidates: cs.slice(0, 10).map(b => ({ label: b.label, kind: b.kind, no_name: b.no_name })) },
        ask: { key: 'pick', t: `${mainOf(r.want)}번지에 건물이 여러 곳이에요. 어느 건물인가요? ${cs.slice(0, 5).map(b => b.label).join(' · ')}`, why: '이걸 여쭤보는 이유: 부번(○○-△△의 △△)마다 다른 건물이라 전세·매매 금액이 달라요' } }; }
    if (r.exact.length) return { ok: true, value: { head: `${where} — 집예보 실거래 자료에서 찾은 건물 ${r.exact.length}곳`, items: r.exact.map(b => ({ label: b.label, kind: b.kind, name: b.name, no_name: b.no_name, bands: b.bands, sale: b.sale, sale_by_area: b.sale_by_area, comm: b.comm })), rows: r.exact.map(rowOf), other_lots: r.same_main.length ? r.same_main.slice(0, 8).map(b => b.label) : undefined },
      basis: r.exact.map(rowOf).slice(0, 6), asOf: [r.to ? `전월세 ${r.to.slice(0, 4)}년 ${+r.to.slice(4, 6)}월까지` : '', (() => { const d = r.exact.map(b => b.sale && b.sale.last_date).filter(Boolean).sort().pop(); return d ? `매매 마지막 계약 ${dKo(d)}` : ''; })()].filter(Boolean), src: [{ t: '국토교통부 실거래가 공개시스템(연립·다세대·오피스텔·아파트 전월세·매매)', url: 'https://rt.molit.go.kr/' }],
      assume: ['전세 대표값은 최근 6개월 신규 계약(월세 0) 2건 이상일 때만이에요 — 1건이면 사례, 갱신이 섞이면 대표값 아님', '실거래 신고 자료라 지금 나와 있는 매물·호가와 달라요'] };
    if (r.same_main.length) return { ok: false, why: 'need', need: ['pick'], value: { head: `${where} — 부번까지 맞는 건물은 없고, 같은 본번(${mainOf(r.want)}) 건물이 ${r.same_main.length}곳 있어요`, candidates: r.same_main.slice(0, 10).map(b => ({ label: b.label, kind: b.kind, no_name: b.no_name })) },
      ask: { key: 'pick', t: `같은 본번(${mainOf(r.want)}번지)에 건물이 여러 곳이에요. 어느 건물인가요? ${r.same_main.slice(0, 5).map(b => b.label).join(' · ')}`, why: '이걸 여쭤보는 이유: 부번(○○-△△의 △△)마다 다른 건물이라 전세·매매 금액이 달라요' } };
    return { ok: false, why: 'gap', value: { head: `${where} — 집예보 실거래 자료(연립·다세대·오피스텔·아파트 전월세·매매)에 이 지번 건물이 없어요`, next: '단독·다가구라면 단독·다가구 시세(house_lease)로, 땅·건물 공적 정보는 parcel_info 로 확인할 수 있어요' } };
  }
  const DEFS = {
    lot_lookup: { t: '지번·건물 이름으로 건물 찾기(전월세·매매·구분상가 실거래)', d: '지번(번지)·건물 이름으로 건물을 물을 때("○○동 123-45 전세"·"○○동 123 상가 시세"). region 시·군·구, dong 동, jibun 사용자 지번 그대로(본번-부번·산), 이름만이면 name. 본번만 맞으면 후보(need pick)를 보여 주고 되물으세요. 이름 없는 건물은 label(동 + 지번)로. 직전 목록의 “지번건물N”은 jibun 에 그 표 그대로.',
      args: { region: { type: 'str' }, dong: { type: 'str' }, jibun: { type: 'str' }, name: { type: 'str', max: 30 }, code: { type: 'code' } }, run: lotLookup }
  };
  const API = { DEFS, find, oneOf, rawKey, realName, parseJibun, lotInText, leaseOf, lotLookup, normJ };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_XLOT = API;
})(typeof window !== 'undefined' ? window : globalThis);
