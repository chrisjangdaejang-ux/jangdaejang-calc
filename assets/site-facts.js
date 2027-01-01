/* 건물·입지 정보 한 묶음(통건물·구분상가·땅 거래 한 건) — 내 비서 순위·비교 답, 지도 카드가 '같은 함수, 같은 숫자'로 붙이는 공용 계산(화면 없음).
   대표 12/26 21:21 'ChatGPT식 대화에 숫자는 집예보 자료' — 거래 한 건에 준공 연도·연면적·용도지역·가까운 역·개발 계획을 자료 그대로 붙인다.
   자료(모두 공개 파일, 지번 없음 — 가려진 지번은 되살리지 않는다):
     · 거래 줄: comm/{구}.json tr.g·tr.c [계약일, 동, 가린 지번, 용도, 용도지역, 연면적(구분=전용), 대지, 층, 금액, 표시, 준공 연도, (추정 위치)]
               bmap/{구}.json 을 bldmap-core decode 한 줄 · trade-list txRow(tx/bldg·comm·indu·land) — 어느 모양이든 norm 으로 같게
     · 건축물대장 맞춤(엔진 scripts/estbld.py — 공개 건축물대장 표제부와 대지·연면적·준공 연도가 한 건물만 맞을 때): [경도, 위도(셋째 자리, 약 100m), 등급, 주용도, 연면적, 준공 연도, p|m]
     · 용도지역: 국토교통부 실거래 신고 원자료 칸 그대로(통건물·상가·땅 모두 신고서에 적힌 용도지역)
     · 가까운 역: places/near.json(엔진 life.py — 역 s 줄 [종류, 이름, 경도, 위도, 노선]) · 없으면 poi/{시·도}.json st (assets/station-near.js 와 같은 계산)
     · 개발 계획: plans/future-plans.json (assets/future-core.js near — 철도 2km·개발 3km·정비구역 1km)
     · 위치 기준: 건축물대장 맞춤 추정 위치가 있으면 그것(약 100m), 없으면 bmap dc 동 가운데(동 단위 어림) — 어느 쪽인지 basis 로 꼭 밝힘.
   없는 것은 지어내지 않음: 층수(건물 전체 층수)는 공개 맞춤 결과에 칸이 없어 null + 이유. 위치를 모르면 역·계획도 null + 이유.
   브라우저 window.JDJ_SITEF · node require. 시험: node tools/site-facts-test.js */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const STN = () => root.JDJ_STN || req('./station-near.js');
  const FUT = () => root.JDJ_FUT_CORE || req('./future-core.js');
  const PY = 400 / 121;
  const num = v => (v != null && v !== '' && isFinite(+v) ? +v : null);
  const pos = v => (num(v) > 0 ? +v : null);
  const comma = v => Math.round(v).toLocaleString('ko-KR');
  /** ㎡ → '7,183㎡(2,173평)' — 공통 규칙 '면적은 ㎡(평)' */
  const areaTxt = m => (pos(m) ? `${comma(m)}㎡(${comma(m / PY)}평)` : '');
  function hav(a, b) { const t = x => x * Math.PI / 180, dLa = t(b[1] - a[1]), dLo = t(b[0] - a[0]); const h = Math.sin(dLa / 2) ** 2 + Math.cos(t(a[1])) * Math.cos(t(b[1])) * Math.sin(dLo / 2) ** 2; return Math.round(2 * 6371000 * Math.asin(Math.sqrt(h))); }
  const okXY = xy => Array.isArray(xy) && isFinite(xy[0]) && isFinite(xy[1]) && xy[0] > 124 && xy[0] < 132 && xy[1] > 33 && xy[1] < 39;
  const mTxt = (m, rough) => { if (rough) m = Math.round(m / 100) * 100; return m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${Math.max(10, Math.round(m / 10) * 10)}m`; };

  /* ---------- 1. 거래 줄 → 같은 모양 ---------- */
  function estOf(e) {
    if (!e) return null;
    if (Array.isArray(e)) return okXY([+e[0], +e[1]]) ? { xy: [+e[0], +e[1]], grade: +e[2] || null, use: e.length > 6 ? String(e[3] || '') : '', garea: e.length > 6 ? pos(e[4]) : null, year: e.length > 6 ? pos(e[5]) : null } : null;
    if (typeof e === 'object' && okXY([+e.lng, +e.lat])) return { xy: [+e.lng, +e.lat], grade: +e.grade || null, use: e.use || '', garea: pos(e.garea), year: pos(e.year) };
    return null;
  }
  /** r: comm tr 줄(배열) · bmap decode 줄({k,…}) · txRow({sub,…}) · o.k 'g' 통건물 | 'c' 구분상가·사무실 | 'l' 땅(모르면 모양으로 어림) */
  function norm(r, o) {
    o = o || {};
    if (!r) return null;
    if (Array.isArray(r)) {
      const k = o.k || (pos(r[6]) ? 'g' : 'c');
      return { k, date: String(r[0] || ''), dong: r[1] || '', use: r[3] || '', zone: r[4] || '', area: pos(r[5]), land: pos(r[6]), floor: num(r[7]), amt: pos(r[8]),
        by: pos(r[10]), est: estOf(r[11]) };
    }
    const k = o.k || r.k || (r.kind === 'land' || (!r.land && r.floor == null && /^(대|전|답|임야|잡종지|과수원|도로|공장용지|창고용지|목장용지|주차장|유지|하천|구거)$/.test(r.sub || '')) ? 'l' : pos(r.land) ? 'g' : 'c');
    return { k, date: String(r.date || ''), dong: r.dong || '', use: r.use || r.sub || '', zone: r.zone || '', area: pos(r.area), land: k === 'l' ? null : pos(r.land), floor: num(r.floor),
      amt: pos(r.amt), by: pos(r.by), est: estOf(r.est), jimok: k === 'l' ? (r.sub || r.jimok || '') : '' };
  }

  /* ---------- 2. 용도지역 쉬운 말 ---------- */
  const ZONE = [
    [/중심상업/, '상업', '도심 한가운데 상업지역 — 가장 높고 크게 지을 수 있어요'],
    [/일반상업/, '상업', '상가·업무 건물이 모이는 일반 상업지역 — 높게 지을 수 있어요'],
    [/근린상업/, '상업', '동네 상가가 모이는 상업지역'],
    [/유통상업/, '상업', '시장·물류 같은 유통 시설 중심 상업지역'],
    [/준주거/, '주거', '주거와 상업이 섞인 지역 — 주거지역 가운데 가장 높게 지을 수 있어요'],
    [/제1종\s*전용/, '주거', '단독주택 위주 조용한 주거지역 — 낮게만 지을 수 있어요'],
    [/제2종\s*전용/, '주거', '공동주택 위주 조용한 주거지역'],
    [/제1종\s*일반/, '주거', '저층 주택 위주 주거지역(대체로 4층 이하)'],
    [/제2종\s*일반/, '주거', '중층 주택 위주 주거지역'],
    [/제3종\s*일반/, '주거', '중·고층 주택이 들어서는 주거지역'],
    [/주거/, '주거', '주거지역'],
    [/준공업/, '공업', '공장과 주택·상가가 섞일 수 있는 공업지역'],
    [/공업/, '공업', '공장 위주 공업지역'],
    [/녹지/, '녹지', '녹지를 지키는 지역 — 건물을 크게 짓기 어려워요'],
    [/관리/, '관리', '도시 밖 관리지역 — 개발 정도가 제한돼요'],
    [/농림/, '농림', '농사·산림을 위한 지역'],
    [/자연환경/, '보전', '자연환경 보전지역 — 개발이 매우 제한돼요'],
    [/개발제한/, '녹지', '그린벨트 — 새로 짓기가 매우 어려워요']
  ];
  function zoneOf(z) {
    let s = String(z || '').trim(); if (!s || s === '-') return null;
    if (!/(지역|구역)$/.test(s)) s += '지역';
    const hit = ZONE.find(x => x[0].test(s));
    return { name: s, group: hit ? hit[1] : '', easy: hit ? hit[2] : '' };
  }

  /* ---------- 3. 위치 기준 ---------- */
  /** 추정 위치(약 100m) > 동 가운데(bmap dc) — { xy, basis 'est'|'dong', say } | null */
  function locOf(d, ctx) {
    if (d.est && okXY(d.est.xy)) return { xy: d.est.xy, basis: 'est', grade: d.est.grade, say: '공개 건축물대장으로 맞춘 추정 위치(약 100m 오차)' };
    const dc = ctx && ctx.dc, f = String(d.dong || '').trim();
    const a = dc && (dc[f] || dc[f.split(' ')[0]] || dc[f.split(' ').slice(-1)[0]]);
    if (Array.isArray(a) && okXY([+a[0], +a[1]])) return { xy: [+a[0], +a[1]], basis: 'dong', say: `${f} 가운데 기준 어림(정확한 자리를 몰라 동 단위)` };
    return null;
  }

  /* ---------- 4. 가까운 역 ---------- */
  /** places/near.json 역 줄 + poi st → station-near 와 같은 모양 { st: [[이름, 경도, 위도, 노선]] } */
  function stations(ctx) {
    const st = [], seen = {};
    const add = (n, x, y, ln) => { if (!n || !isFinite(x) || !isFinite(y)) return; const k = String(n).replace(/역$/, '') + '|' + (+x).toFixed(3) + '|' + (+y).toFixed(3); if (seen[k]) return; seen[k] = 1; st.push([String(n).replace(/역$/, ''), +x, +y, ln || '']); };
    const N = ctx && ctx.near; if (N && Array.isArray(N.rows)) N.rows.forEach(r => { if (r && r[0] === 's') add(r[1], r[2], r[3], r[4]); });
    const P = ctx && ctx.poi; [].concat(P || []).forEach(p => { if (p && Array.isArray(p.st)) p.st.forEach(s => s && add(s[0], s[1], s[2], s[3])); });
    return st.length ? { st } : null;
  }
  function stationOf(loc, ctx) {
    const S = STN(), P = stations(ctx);
    if (!loc) return { none: 'loc', say: '건물 자리를 알 수 없어 가까운 역 거리를 재지 않았어요' };
    if (!S || !P) return { none: 'data', say: '역 위치 자료를 받지 못했어요' };
    const rough = loc.basis === 'dong';
    let L = S.nearest(P, loc.xy, { n: 2 }), far = false;
    if (!L.length) { L = S.nearest(P, loc.xy, { n: 1, max: 5000 }); far = true; }
    if (!L.length) return { none: 'far', say: `${rough ? '동 가운데에서 ' : ''}직선 5km 안에 지하철역이 없어요` };
    const x = L[0], walk = rough ? null : S.walkMin(x.m);
    return { name: x.n, line: x.ln, m: x.m, walk, far, rough, list: L.map(y => ({ name: y.n, line: y.ln, m: y.m })),
      say: `${x.n}${x.ln ? `(${x.ln})` : ''} 직선 ${rough ? '약 ' : ''}${mTxt(x.m, rough)}${far || rough ? '' : ` · 걸어서 약 ${walk}분`}${far ? ' — 1.5km 안에는 역이 없어요' : ''}${rough ? '(동 가운데 기준)' : ''}` };
  }

  /* ---------- 5. 개발 계획 ---------- */
  function plansOf(loc, ctx) {
    const F = FUT(), D = ctx && ctx.fp;
    if (!loc) return { none: 'loc', list: [], say: '건물 자리를 알 수 없어 주변 개발 계획을 찾지 않았어요' };
    if (!F || !D) return { none: 'data', list: [], say: '개발 계획 자료를 받지 못했어요' };
    const n = F.near(D, loc.xy), rough = loc.basis === 'dong', list = [];
    n.lines.forEach(x => list.push({ name: x.L.name, kind: '철도', stage: F.stageKo(D, x.L), now: x.L.stageSay || '', station: x.st && x.st.n ? x.st.n + '역' : '', m: x.dm, opened: !!x.opened, due: x.L.due ? x.L.due.say : null }));
    n.areas.forEach(x => list.push({ name: x.A.name, kind: x.A.zone ? '정비구역' : (x.A.kind || '개발'), stage: F.stageKo(D, x.A), now: x.A.stageSay || '', m: x.dm, due: x.A.due ? x.A.due.say : null }));
    list.sort((a, b) => a.m - b.m);
    const top = list.slice(0, 3);
    return { list: top, n: list.length, checked: D.checked || '', rough,
      say: top.length ? top.map(p => `${p.name}${p.station ? `(${p.station})` : ''} ${p.stage}${p.due ? ` · ${p.due}` : ''} · 직선 ${rough ? '약 ' : ''}${mTxt(p.m, rough)}`).join(' / ')
        : '반경 안에서 확인된 철도·개발 계획이 없어요(철도 2km·개발 3km·정비구역 1km)' };
  }

  /* ---------- 6. 한 묶음 ---------- */
  /** r 거래 한 건, ctx { dc 동 가운데(bmap dc), near(places/near.json), poi(poi/{시·도}.json, 여러 개 가능), fp(future-plans.json) }
      → { k, built, garea, land, area, floors, dealFloor, zone, loc, station, plans, lines[], src[], asOf } — 숫자는 자료 그대로, 없는 칸은 null + why */
  function facts(r, ctx, o) {
    const d = norm(r, o); if (!d) return null;
    ctx = ctx || {};
    const E = d.est || {}, out = { k: d.k, dong: d.dong, date: d.date };
    if (d.k !== 'l') {
      const year = d.by || E.year || null;
      out.built = year ? { year, age: d.date.length >= 4 ? Math.max(0, +d.date.slice(0, 4) - year) : null, src: d.by ? '실거래 신고(건축년도)' : '건축물대장 맞춤' } : null;
      const ga = d.k === 'g' ? (d.area || E.garea) : null;
      out.garea = ga ? { m2: ga, say: areaTxt(ga) } : null;
      out.land = d.k === 'g' && d.land ? { m2: d.land, say: areaTxt(d.land) } : null;
      out.area = d.k === 'c' && d.area ? { m2: d.area, say: areaTxt(d.area) } : null;
      out.dealFloor = d.k === 'c' && d.floor != null ? d.floor : null;
      out.floors = null;
      out.floorsWhy = '건물 전체 층수는 공개 자료(실거래 신고·건축물대장 맞춤 결과)에 칸이 없어요';
      out.use = E.use || d.use || '';
    } else {
      out.area = d.area ? { m2: d.area, say: areaTxt(d.area) } : null;
      out.jimok = d.jimok || d.use || '';
    }
    out.zone = zoneOf(d.zone);
    const loc = locOf(d, ctx);
    out.loc = loc;
    out.station = stationOf(loc, ctx);
    out.plans = plansOf(loc, ctx);
    const L = [];
    if (out.built) L.push(`준공 ${out.built.year}년${out.built.age != null ? `(거래 때 ${out.built.age}년 차)` : ''}`);
    if (out.garea) L.push(`연면적 ${out.garea.say}`);
    if (out.land) L.push(`대지 ${out.land.say}`);
    if (out.area) L.push(`${d.k === 'l' ? '땅' : '전용'} ${out.area.say}`);
    if (out.dealFloor != null) L.push(`거래한 층 ${out.dealFloor < 0 ? '지하 ' + -out.dealFloor : out.dealFloor}층`);
    if (out.jimok) L.push(`땅 종류(지목) ${out.jimok}`);
    if (out.zone) L.push(`${out.zone.name}${out.zone.easy ? ` — ${out.zone.easy}` : ''}`);
    L.push(`가까운 역: ${out.station.say}`);
    L.push(`개발 계획: ${out.plans.say}`);
    if (loc) L.push(`위치 기준: ${loc.say}`);
    out.lines = L;
    out.src = ['국토교통부 실거래가 신고 자료(준공 연도·면적·용도지역)'].concat(d.est ? ['국토교통부 건축물대장 표제부(공개)로 맞춘 추정 건물'] : [], out.station.name ? ['역 위치: 공공 역사 정보'] : [], out.plans.list.length ? ['철도·개발 계획: 공식 발표·공공기관 발표 보도'] : []);
    out.asOf = [d.date ? `계약일 ${d.date.slice(0, 4)}.${d.date.slice(4, 6)}.${d.date.slice(6, 8)}` : '', out.plans.checked ? `개발 계획 확인일 ${out.plans.checked}` : ''].filter(Boolean).join(' · ');
    return out;
  }
  /** 여러 거래(순위·비교 답) — 같은 ctx 로 한 번에. 비교표에 바로 쓸 짧은 칸 */
  function many(rows, ctx, o) {
    return (rows || []).map(r => facts(r, ctx, o)).filter(Boolean).map(f => Object.assign(f, {
      short: [f.built ? `${f.built.year}년 준공` : '', f.zone ? f.zone.name : '', f.station && f.station.name ? `${f.station.name} ${f.station.rough ? '약 ' : ''}${mTxt(f.station.m, f.station.rough)}` : '', f.plans && f.plans.n ? `개발 계획 ${f.plans.n}건` : ''].filter(Boolean).join(' · ') }));
  }

  /** 자료 받기 — get(p): 공개 자료 이름(확장자 없음, 비서 E.loadAux 와 같은 꼴: 'bmap/11680' · 'places/near' · 'poi/s00') → JSON
      sd: 시·도 id('s00'), g: 시·군·구 5자리. fp(미래 계획)는 비서 E.future.D 처럼 이미 받은 것을 넘기면 다시 안 받음 */
  async function loadCtx(get, o) {
    o = o || {};
    const safe = p => Promise.resolve().then(() => get(p)).catch(() => null);
    const [bm, near, poi] = await Promise.all([o.g ? safe('bmap/' + o.g) : null, safe('places/near'), o.sd ? safe('poi/' + o.sd) : null]);
    return { dc: (bm && bm.dc) || o.dc || null, near, poi, fp: o.fp || (o.getFp ? await Promise.resolve().then(o.getFp).catch(() => null) : null) };
  }

  const API = { PY, norm, estOf, zoneOf, locOf, stations, stationOf, plansOf, facts, many, loadCtx, areaTxt, mTxt, hav };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_SITEF = API;
})(typeof window !== 'undefined' ? window : globalThis);
