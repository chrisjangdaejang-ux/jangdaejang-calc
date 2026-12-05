/* 집예보 '미래 계획' 계산(engine #42 — 대표 지시 2026-12-05 10:29 'GTX-B 역이 아직 개통 전인데 집을 팔려고 하면…')
   자료: data/plans/future-plans.json(철도·개발 계획 — 공식 발표·발표 보도로 확인한 단계·목표·지연 이력·출처·확인일)
        data/plans/station-prices.json(역 800m 안 단지 84㎡대 최근 실거래 시세 — 대안 지역 찾기)
   하는 일(계산·규칙만, 말투는 assets/assistant-future.js):
     find*  : 글에서 노선·역·개발·구역 이름 찾기(띄어쓰기·'지티엑스'·한 글자 오타 허용) · 확인 못 한 계획 · 없는 노선
     near   : 좌표 → 반경 안 계획(가까운 역, 직선거리, 걸어서·차로 어림 분)
     cautions: 주의사항 규칙 — 착공 전 지연·취소 가능 · 과거 지연 이력 · 목표는 목표일 뿐 · 실제 도보 거리 · 가격 선반영 가능성 · 공사 불편 · 출처·확인일
     alts   : 비슷한 시세에서 이미 개통했거나 목표가 확실한 역 주변 2~3곳(단지 상세 링크용 단지 포함)
     claims : 매물·분양 광고 글의 교통 호재 주장 ↔ 자료 대조
   원칙: 목표 연도는 자료에 있는 것만(없으면 '공식 목표 없음'), 오른다·내린다 단정·투자 권유 없음.
   브라우저 window.JDJ_FUT_CORE, node require 둘 다. 시험: node tools/future-plans-test.js */
(function (root) {
  'use strict';
  const RANK = { plan: 1, prelim: 2, basic: 3, start: 4, part: 5, open: 6, zone: 1, union: 2, permit: 3, move: 4 };
  const WALK = 67, CAR = 400, DETOUR_W = 1.3, DETOUR_C = 1.4;   // 걷기 분당 67m(시속 4km) · 차 분당 400m(시속 24km, 도심 어림) · 직선 → 실제 길 어림 배수

  /* ---------- 글 다듬기 ---------- */
  const KO_LETTER = { '에이': 'a', '비': 'b', '씨': 'c', '시': 'c', '디': 'd', '이': 'e', '에프': 'f' };
  function norm(s) {
    let t = String(s || '').toLowerCase().replace(/\s+/g, '');
    t = t.replace(/지티엑스|지티x|gtx-?/g, 'gtx');
    t = t.replace(/gtx(에이|비|씨|시|디|이|에프)/g, (m, k) => 'gtx' + KO_LETTER[k]);
    t = t.replace(/[‐-―–—~∼·・,.!?()\[\]'"’“”]/g, '');
    return t;
  }
  /** 편집 거리(두 글자 자리 바뀜도 1 — '신안선산' ↔ '신안산선') */
  function lev(a, b) {
    if (a === b) return 0; const m = a.length, n = b.length; if (!m || !n) return m || n;
    const d = Array.from({ length: m + 1 }, (_, i) => [i].concat(Array(n).fill(0))); for (let j = 0; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[m][n];
  }
  function hav(a, b) { const t = x => x * Math.PI / 180, dLa = t(b[1] - a[1]), dLo = t(b[0] - a[0]); const h = Math.sin(dLa / 2) ** 2 + Math.cos(t(a[1])) * Math.cos(t(b[1])) * Math.sin(dLo / 2) ** 2; return Math.round(2 * 6371000 * Math.asin(Math.sqrt(h))); }
  const walkMin = m => Math.max(1, Math.round(m * DETOUR_W / WALK));
  const carMin = m => Math.max(1, Math.round(m * DETOUR_C / CAR));
  const km = m => m >= 1000 ? `${(Math.round(m / 100) / 10).toLocaleString('ko-KR')}km` : `${Math.round(m / 10) * 10}m`;

  /* ---------- 찾기 ---------- */
  function lineKeys(L) { return [L.name, L.name.replace(/\(.*?\)/g, '')].concat(L.alias || []).map(norm).filter((k, i, a) => k.length >= 2 && a.indexOf(k) === i); }
  /** 글 속 노선(여럿) — 이름·별칭이 글에 들어 있거나(정확), 'gtx○' 꼴 */
  function findLines(D, text) {
    const f = norm(text), out = [];
    (D.lines || []).forEach(L => { if (lineKeys(L).some(k => f.indexOf(k) >= 0)) out.push(L); });
    /* 'GTX B랑 C'·'GTX-B, C' 처럼 글자만 이어 쓴 것 */
    const mm = /gtx([a-f])((?:(?:이랑|랑|와|과|하고|및|vs|or|\/|&)[a-f](?![a-z]))+)/.exec(f);
    if (mm) (mm[2].match(/[a-f](?![a-z])/g) || []).forEach(ch => { const L = (D.lines || []).find(x => x.id === 'gtx_' + ch); if (L && out.indexOf(L) < 0) out.push(L); });
    /* 'GTX' 만 있고 글자가 없으면 → 모든 GTX(되묻기용) */
    return out.filter((L, i) => out.indexOf(L) === i);
  }
  /** 'GTX-Z'·'GTX-G' 처럼 없는 GTX 글자 */
  function unknownGtx(D, text) {
    const f = norm(text), m = /gtx([a-z])(?![a-z])/.exec(f);
    if (!m) return null;
    return (D.lines || []).some(L => L.id === 'gtx_' + m[1]) ? null : 'GTX-' + m[1].toUpperCase();
  }
  /** 'N호선 연장'·'○○선' 처럼 노선처럼 보이는데 자료에 없는 이름 */
  function unknownLine(D, text) {
    const g = unknownGtx(D, text); if (g) return g;
    if (findLines(D, text).length || findUnverified(D, text) || fuzzyLine(D, text)) return null;
    const f0 = norm(text), ex0 = EXIST.find(n => f0.indexOf(norm(n)) >= 0);
    if (ex0 && /연장/.test(f0)) return ex0 + ' 연장';   // 운행 중인 노선의 연장 — 확인 목록에 없으면
    const m = /([가-힣A-Za-z0-9]{2,12}?)(선|노선|호선\s*연장|트램|경전철)(?=$|[\s은는이가을를도의에,.?!]|\s*(?:개통|착공|언제|생기|들어))/.exec(String(text || ''));
    if (!m) return null;
    const nm = (m[1] + m[2]).replace(/\s+/g, '');
    if (/^(노선|철도|지하철|전철|경전철|트램|호선|이노선|그노선|어느노선|무슨노선|새노선|신설노선|교통노선|역세권노선)$/.test(nm) || /^(우선|노선|최선|차선|직선|곡선|당선|예선|본선|간선|지선|지하선|위선|순선|광역선)$/.test(nm)) return null;
    if (/^\d{1,2}호선$/.test(nm) || EXIST.indexOf(nm) >= 0) return null;   // 기존 지하철 노선 이름
    return nm;
  }
  /* 이미 운행 중인 노선(새 계획이 아님) */
  const EXIST = ['신림선', '우이신설선', '신분당선', '수인분당선', '분당선', '경의중앙선', '중앙선', '경춘선', '공항철도선', '서해선', '김포골드라인', '골드라인', '의정부경전철', '용인경전철', '에버라인', '인천1호선', '인천2호선', '경강선', '별내선', '진접선', '수인선', '경부선', '경인선', '안산선', '과천선', '일산선', '동해선', '부산김해경전철'];
  function existLine(text) { const f = norm(text); return EXIST.find(n => f.indexOf(norm(n)) >= 0 && !/연장|연결|신설/.test(f)) || null; }
  function findUnverified(D, text) { const f = norm(text); return (D.unverified || []).find(u => [u.name].concat(u.alias || []).map(norm).some(k => k.length >= 2 && f.indexOf(k) >= 0)) || null; }
  /** 개발·신도시·구역 — 이름·짧은 이름이 글에 있으면 */
  function findAreas(D, text) {
    const f = norm(text), out = [];
    (D.areas || []).forEach(A => {
      const inner = [A.name].concat(A.alias || []).map(n => (/\(([^)]{3,})\)/.exec(String(n)) || [])[1]).filter(x => x && !/3기 신도시|국제교류|글로벌|광역복합|용산 서울코어|창동/.test(x));
      const keys = [A.name].concat(A.alias || []).map(n => norm(String(n).replace(/\(.*?\)/g, ''))).concat(inner.map(norm)).concat([norm(A.name.replace(/\(.*?\)/g, '').replace(/(주택정비형|도시정비형|공동주택|아파트지구|단독주택)?\s*(재개발|재건축|신속통합기획)$/, ''))]);
      const k3 = keys.filter(k => k.length >= 3);
      if (k3.some(k => f.indexOf(k) >= 0)) out.push(A);
    });
    /* 3기 신도시 지역 이름만('왕숙'·'교산'·'계양 신도시') */
    const SHORT = { 왕숙: 'sup_wangsuk', 교산: 'sup_gyosan', 계양신도시: 'sup_gyeyang', 인천계양: 'sup_gyeyang', 창릉: 'sup_changneung', 부천대장: 'sup_daejang', 대장신도시: 'sup_daejang', 광명시흥: 'sup_gmsh', 서리풀: 'sup_seoripul', 용산국제업무: 'dev_yongsan_ibd', 용산정비창: 'dev_yongsan_ibd', 영동대로: 'dev_yeongdong', gbc: 'dev_gbc', 현대차신사옥: 'dev_gbc', 잠실마이스: 'dev_jamsil_mice', 잠실mice: 'dev_jamsil_mice', 반도체국가산단: 'dev_yongin_semi', 용인반도체: 'dev_yongin_semi', 수서역세권: 'dev_suseo', 광운대역세권: 'dev_gwangun', 서울역북부: 'dev_seoul_north', 서울아레나: 'dev_seoul_arena' };
    if (/신도시/.test(f)) [['계양', 'sup_gyeyang'], ['왕숙', 'sup_wangsuk'], ['교산', 'sup_gyosan'], ['창릉', 'sup_changneung'], ['대장', 'sup_daejang'], ['광명시흥', 'sup_gmsh']].forEach(([k, id]) => { if (f.indexOf(k) >= 0) SHORT[k + '@'] = id; });
    Object.keys(SHORT).forEach(k => { if (/@$/.test(k) || f.indexOf(k) >= 0) { const A = (D.areas || []).find(a => a.id === SHORT[k]); if (A && out.indexOf(A) < 0) out.push(A); } });
    return out;
  }
  /** 역 이름 — 자료 속 노선 정거장 + 이미 운행 중인 역 목록. 정확 → 그 역, 한 글자 다름(3글자 이상) → fuzzy */
  function stationIndex(D) {
    if (D._sx) return D._sx;
    const ix = {};
    (D.stations || []).forEach(([n, x, y]) => { ix[n] = { n, xy: [x, y], lines: [] }; });
    (D.lines || []).forEach(L => (L.stations || []).forEach(s => { const k = s.n; if (!ix[k]) ix[k] = { n: k, xy: s.xy, lines: [] }; if (!ix[k].xy && s.xy) ix[k].xy = s.xy; ix[k].lines.push({ L, st: s.st }); }));
    Object.defineProperty(D, '_sx', { value: ix, enumerable: false });
    return ix;
  }
  const STOP_W = /^(역세권|역근처|역까지|역에서|역과|지하철역|기차역|새역|신설역|무슨역|어느역|이역|그역|가까운역|역)$/;
  function findStation(D, text) {
    const ix = stationIndex(D), raw = String(text || '');
    const words = (raw.match(/[가-힣A-Za-z0-9]{2,12}역/g) || []).map(w => w.replace(/역$/, '')).filter(w => !STOP_W.test(w + '역'));
    for (const w of words) if (ix[w]) return { s: ix[w], fuzzy: false, said: w };
    /* '역' 없이 쓴 이름: 노선 정거장 이름만(흔한 낱말과 겹치지 않게 3글자 이상) */
    const f = norm(raw);
    const lineSt = Object.keys(ix).filter(n => ix[n].lines.length && n.length >= 3).sort((a, b) => b.length - a.length);
    for (const n of lineSt) if (f.indexOf(n) >= 0) return { s: ix[n], fuzzy: false, said: n };
    for (const w of words) {
      if (w.length < 2) continue;
      let best = null, bd = 9;
      Object.keys(ix).forEach(n => { if (Math.abs(n.length - w.length) > 1) return; const d = lev(n, w); if (d < bd || (d === bd && best && ix[n].lines.length > ix[best].lines.length)) { bd = d; best = n; } });
      if (best && bd === 1) return { s: ix[best], fuzzy: true, said: w };
    }
    return null;
  }
  /** 노선 이름 오타('신안선산'·'월곶판고선') — 한두 글자 다름 */
  function fuzzyLine(D, text) {
    const ws = (String(text || '').match(/[가-힣A-Za-z0-9-]{3,14}/g) || []).map(w => w.replace(/(은|는|이|가|을|를|도|의|에|이요|요)$/, '')).filter(w => /선/.test(w) && w.length >= 3);
    for (const w0 of ws) {
      const w = norm(w0);
      let best = null, bd = 9;
      if (w.length < 4) continue;
      (D.lines || []).forEach(L => lineKeys(L).forEach(k => { if (k.length < 4 || k[0] !== w[0] || Math.abs(k.length - w.length) > 1) return; const d = lev(k, w); if (d < bd) { bd = d; best = L; } }));
      if (best && bd === 1) return { L: best, said: w0 };
    }
    return null;
  }

  /* ---------- 단계·확실성 ---------- */
  function stageKo(D, it) { return (D.stageKo || {})[it.stage] || it.stage; }
  /** 확실성: 개통 > 공사 중(목표 있음·지연 적음) > 공사 중 > 착공 전 */
  function certainty(it) {
    const r = RANK[it.stage] || 1;
    if (it.type === 'area' && it.zone) return r >= 4 ? '중간' : '낮음';
    if (r >= 6) return '높음';
    if (r === 5) return it.due ? '중간~높음' : '중간';
    if (r === 4) return it.due && (it.delays || []).length < 2 ? '중간' : '중간~낮음';
    return '낮음';
  }
  function srcList(it, keys) { return (keys || Object.keys(it.src || {})).map(k => it.src[k]).filter(Boolean); }
  /** 한 줄 상태: '공사 중 · 2031년 개통 목표(보도) · 지연 1번' */
  function statusLine(D, it) {
    const due = it.due ? `${it.due.say}${(it.src[it.due.src] || {}).basis === 'press' ? '(공공기관 발표 보도 기준)' : ''}` : '공식 목표 시기 없음';
    return `${it.stageSay || stageKo(D, it)} · ${due}${(it.delays || []).length ? ` · 일정이 미뤄진 적 ${it.delays.length}번` : ''}`;
  }

  /* ---------- 가까운 계획 ---------- */
  /** xy → { lines:[{L, st, dm, walk, car}], areas:[{A, dm}] } · opt { rLine(m), rArea, rZone } */
  function near(D, xy, opt) {
    opt = Object.assign({ rLine: 2000, rArea: 3000, rZone: 1000 }, opt || {});
    if (!xy || !isFinite(xy[0]) || !isFinite(xy[1])) return { lines: [], areas: [] };
    const lines = [];
    (D.lines || []).forEach(L => {
      let best = null;
      (L.stations || []).forEach(s => { if (!s.xy || s.st === 'open' && L.stage === 'open') return; const dm = hav(xy, s.xy); if (!best || dm < best.dm) best = { L, st: s, dm }; });
      /* 이미 운행 중인 역(open)만 가까우면 그 노선의 '새 계획'이 아님 — 공사 중·예정 정거장만 */
      if (best && best.st.st === 'open') {
        const pend = (L.stations || []).filter(s => s.xy && s.st !== 'open').map(s => ({ L, st: s, dm: hav(xy, s.xy) })).sort((a, b) => a.dm - b.dm)[0];
        best = pend && pend.dm <= opt.rLine ? pend : (best.dm <= 800 ? Object.assign(best, { opened: true }) : null);
      }
      if (best && best.dm <= opt.rLine) lines.push(Object.assign(best, { walk: walkMin(best.dm), car: carMin(best.dm) }));
    });
    const areas = [];
    (D.areas || []).forEach(A => { if (!A.at) return; const dm = hav(xy, A.at), r = A.zone ? opt.rZone : opt.rArea; if (dm <= r) areas.push({ A, dm, walk: walkMin(dm), car: carMin(dm) }); });
    lines.sort((a, b) => a.dm - b.dm); areas.sort((a, b) => (a.A.zone - b.A.zone) || a.dm - b.dm);
    return { lines: lines.slice(0, 5), areas: areas.slice(0, 6) };
  }

  /* ---------- 주의사항 규칙 ---------- */
  /** it(노선·개발), ctx { dm 역까지 직선 m, st 역, D } → [{ k, t }] (k: pre·delay·target·walk·priced·noise·src·risk·nodue) */
  function cautions(D, it, ctx) {
    ctx = ctx || {}; const out = [], r = RANK[it.stage] || 1, H = D.hist || null;
    const add = (k, t) => { if (t && !out.some(x => x.t === t)) out.push({ k, t }); };
    if (it.type === 'line' && r <= 3) add('pre', '아직 착공 전 계획이에요. 예산·설계 단계에서 늦어지거나, 노선·역이 바뀌거나, 취소될 수도 있어요.');
    if (it.type === 'area' && it.zone && r <= 3) add('pre', '정비사업은 조합 설립·사업시행·관리처분 인가를 거쳐야 해서 단계마다 몇 년씩 걸리거나 멈출 수 있어요.');
    (it.delays || []).forEach(d => add('delay', `일정이 미뤄진 적이 있어요: ${d.from} → ${d.to}${d.why ? `(${d.why})` : ''}.`));
    if (it.due) add('target', `‘${it.due.say}’는 목표일 뿐 확정이 아니에요. 공사·예산·안전 점검에 따라 바뀔 수 있어요.`);
    else add('nodue', it.dueNote || '공식 목표 시기가 발표되지 않았어요. 연도를 단정하는 말은 믿기 어려워요.');
    if (ctx.dm != null && ctx.st) {
      add('walk', `가까운 ${ctx.st.n}역까지 직선 ${km(ctx.dm)}예요. 실제 걷는 길은 보통 더 길어서 걸어서 약 ${walkMin(ctx.dm)}분(어림)이에요${ctx.dm > 1000 ? ' — 1km가 넘으면 버스·자전거를 함께 타야 할 수 있어요' : ''}. 출입구 위치는 아직 정해지지 않았을 수 있어요.`);
      if (ctx.st.xy && ctx.st.basis === 'press') add('stsrc', `${ctx.st.n}역은 공개 노선도 기준이에요 — 실시설계에서 위치가 바뀔 수 있어요.`);
    }
    if (it.type === 'line' && r >= 2 && r <= 5 && H && H.start && H.open) add('priced', `발표·착공 소식은 이미 가격에 반영됐을 수 있어요. 집예보가 수도권 철도 사업을 분석해 보니, 착공 전후로 역 근처(700m) 아파트값이 같은 구 다른 곳보다 평균 ${H.start.after18}%p 더 올랐고(역 ${H.start.n18}곳), 개통 뒤 1년 반 동안은 평균 ${H.open.after18}%p였어요(역 ${H.open.n18}곳). 평균일 뿐이고 통계적으로 확실한 효과로 확인되지는 않았어요.`);
    if (it.type === 'area' && !it.zone && r >= 1) add('priced', '큰 개발 소식은 발표 때 이미 가격에 반영됐을 수 있어요. 완공 시기·실제 입주 업체·교통 대책이 확정되는지 함께 보세요.');
    if (r === 4 || (it.type === 'line' && r === 5)) add('noise', '공사 기간에는 소음·먼지·교통 통제로 불편할 수 있어요. 공사장(역·환기구·출입구)과 가까울수록 더해요.');
    if (it.kind === '공공주택지구·신도시') add('supply', '신도시 입주가 한꺼번에 시작되면 주변 전세·매매 물량이 늘어 한동안 가격이 약할 수 있어요. 교통망이 입주보다 늦게 열리는 경우도 많아요.');
    (it.risks || []).forEach(t => add('risk', t));
    const s0 = srcList(it, [].concat(it.stageSrc || [], it.due ? [it.due.src] : [])).filter((s, i, a) => a.findIndex(x => x.url === s.url) === i);
    if (s0.length) add('src', `출처: ${s0.map(s => `${s.org} ‘${s.title}’`).join(' · ')} — 집예보 확인일 ${String(it.checked || D.checked || '').replace(/-/g, '.')}`);
    return out;
  }

  /* ---------- 대안 지역 ---------- */
  /** 역 이름 → 그 역이 걸린 계획(노선) 상태: 'open'(이미 개통·운행), 'firm'(공사 중·목표 있음), 'plan', 'none' */
  function stationPlan(D, n) {
    const s = stationIndex(D)[n]; if (!s || !s.lines.length) return { kind: 'open0', say: '이미 운행 중인 역' };
    const L = s.lines.map(x => x).sort((a, b) => (RANK[b.L.stage] || 0) - (RANK[a.L.stage] || 0))[0];
    if (L.st === 'open' && (RANK[L.L.stage] || 0) >= 5) return { kind: 'open', L: L.L, say: `${L.L.name} 이미 개통` };
    if (L.st === 'open') return { kind: 'open0', L: null, say: `이미 운행 중인 역(${L.L.name} ${stageKo(D, L.L)})` };
    if ((RANK[L.L.stage] || 0) >= 4 && L.L.due) return { kind: 'firm', L: L.L, say: `${L.L.name} 공사 중 · ${L.L.due.say}` };
    return { kind: 'plan', L: L.L, say: `${L.L.name} ${stageKo(D, L.L)}` };
  }
  /** SP(station-prices) · o { price(만원), home xy, commute xy, exclude 노선 id[], n } → 2~3곳 */
  function alts(D, SP, o) {
    o = o || {}; if (!SP || !SP.rows || !(o.price > 0)) return [];
    /* 예산이면 예산 이하 쪽(−20%~+5%), 지금 집 시세면 ±15% */
    const lo = o.price * (o.budget ? 0.8 : 1 - (o.tol || 0.15)), hi = o.price * (o.budget ? 1.05 : 1 + (o.tol || 0.15)), ex = o.exclude || [];
    let c = SP.rows.filter(r => r[3] >= lo && r[3] <= hi && r[4] >= 3).map(r => {
      const p = stationPlan(D, r[0]);
      const sc = (p.kind === 'open' ? 3 : p.kind === 'firm' ? 2 : p.kind === 'open0' ? 1 : 0) + (o.commute ? Math.max(0, 2 - hav(o.commute, [r[1], r[2]]) / 10000) : o.home ? Math.max(0, 1.5 - hav(o.home, [r[1], r[2]]) / 10000) : 0) - Math.abs(r[3] - o.price) / o.price;
      const top = r[6].slice().sort((a, b) => Math.abs(a[5] - o.price) - Math.abs(b[5] - o.price));   // 예산(시세)에 가장 가까운 단지부터
      return { n: r[0], xy: [r[1], r[2]], price: r[3], cnt: r[4], band: r[5], top, plan: p, sc, dHome: o.home ? hav(o.home, [r[1], r[2]]) : null, dWork: o.commute ? hav(o.commute, [r[1], r[2]]) : null };
    }).filter(x => x.plan.kind !== 'plan' && !(x.plan.L && ex.indexOf(x.plan.L.id) >= 0) && (x.dHome == null || x.dHome > 1500));
    if (o.commute) c = c.filter(x => x.dWork <= 25000);
    else if (o.home && c.filter(x => x.dHome <= 30000).length >= 2) c = c.filter(x => x.dHome <= 30000);
    c.sort((a, b) => b.sc - a.sc);
    const pick = [];
    for (const x of c) { if (pick.length >= (o.n || 3)) break; if (pick.some(p => hav(p.xy, x.xy) < 3000)) continue; pick.push(x); }
    /* 세 곳 모두 기존 역이면, 새 노선이 이미 개통했거나 목표가 확실한 역 한 곳을 마지막 자리에(있을 때만) */
    if (pick.length >= 2 && !pick.some(x => x.plan.kind === 'open' || x.plan.kind === 'firm')) {
      const f = c.find(x => (x.plan.kind === 'open' || x.plan.kind === 'firm') && !pick.some(p => hav(p.xy, x.xy) < 3000));
      if (f) pick[pick.length - 1] = f;
    }
    return pick;
  }

  /* ---------- 광고 글 대조 ---------- */
  /** 매물·분양 광고 글 → [{ claim, verdict: 'ok'|'diff'|'unknown'|'warn', t }] */
  function claims(D, text) {
    const raw = String(text || ''), out = [];
    const Ls = findLines(D, raw);
    Ls.forEach(L => {
      const re = new RegExp(`(20\\d\\d)\\s*년?\\s*(상반기|하반기|말|초)?\\s*(개통|완공|준공)`, 'g'); let m; const ys = [];
      while ((m = re.exec(raw))) ys.push(+m[1]);
      ys.forEach(y => {
        if (L.due && L.due.y === y) out.push({ claim: `${L.name} ${y}년 개통`, verdict: 'ok', t: `자료와 같아요 — ${L.due.say}. 다만 목표일 뿐이에요.` });
        else if (L.due) out.push({ claim: `${L.name} ${y}년 개통`, verdict: 'diff', t: `자료와 달라요 — 확인된 목표는 ‘${L.due.say}’예요.` });
        else out.push({ claim: `${L.name} ${y}년 개통`, verdict: 'unknown', t: `공식 개통 목표가 발표되지 않았어요(${L.stageSay}). 광고 속 연도는 근거를 확인해 주세요.` });
      });
      if (!ys.length) out.push({ claim: `${L.name} 호재`, verdict: 'warn', t: `지금 단계: ${statusLine(D, L)}.` });
      if (/확정/.test(raw) && (RANK[L.stage] || 1) <= 3) out.push({ claim: `${L.name} ‘확정’`, verdict: 'diff', t: `아직 착공 전(${stageKo(D, L)})이라 ‘확정’이라고 하기 어려워요.` });
    });
    const wk = /(도보|걸어서)\s*(\d{1,2})\s*분/.exec(raw);
    if (wk) out.push({ claim: `역 도보 ${wk[2]}분`, verdict: 'warn', t: '광고의 도보 시간은 보통 단지 정문에서 가장 가까운 출입구 기준이에요. 아직 출입구가 정해지지 않은 새 역이면 실제와 다를 수 있어요 — 지도로 직접 재 보세요.' });
    if (/(무조건|반드시|100%|확실히|틀림없이)\s*(오른|오르|오릅|상승|수익|뜹|뜬)|(\d+)\s*억\s*(이상\s*)?(오른|상승|프리미엄)/.test(raw)) out.push({ claim: '가격 상승 장담', verdict: 'diff', t: '가격이 오른다고 장담하는 말은 근거가 없어요. 교통 호재는 발표·착공 때 이미 가격에 반영되는 경우가 많아요.' });
    const U = findUnverified(D, raw); if (U) out.push({ claim: U.name, verdict: 'unknown', t: `집예보가 아직 공식 원문으로 확인하지 못한 계획이에요(${U.why}).` });
    const Z = unknownLine(D, raw); if (Z) out.push({ claim: Z, verdict: 'unknown', t: `${Z}은(는) 집예보가 확인한 공식 계획 목록에 없어요.` });
    return out;
  }

  const API = { RANK, EXIST, existLine, norm, lev, hav, walkMin, carMin, km, findLines, unknownGtx, unknownLine, findUnverified, findAreas, findStation, fuzzyLine, stationIndex, stageKo, certainty, statusLine, srcList, near, cautions, stationPlan, alts, claims };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_FUT_CORE = API;
})(typeof window !== 'undefined' ? window : globalThis);
