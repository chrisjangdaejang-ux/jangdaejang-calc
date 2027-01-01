/* 내 비서 v2 — 한 답에 실거래 자료(area_trades)가 여럿일 때 어느 표를 붙일지 · 서로 다른 자료의 건수를 더한 문장 찾기(12/28 ChatGPT HOLD #919)
   질문 낱말('분양권만'·'각각'·'제외')로 뜻을 짐작하지 않음. 보는 것은 셋뿐:
     ① AI 가 실제로 부른 조회의 종류·거래(도구 인자) ② 그 조회의 성공 여부 ③ AI 가 쓴 답이 어느 조회의 값·이름을 썼는지
   표·숫자의 주인은 '조회 ID'(종류·거래·지역·동·기간·면적 등 전체 조건) — 같은 종류라도 기간·지역이 다르면 다른 조회
   브라우저 window.JDJ_ATABLES · node require · 시험 tools/v2-r10-presale-test.js */
(function (root) {
  'use strict';
  const S = v => String(v == null ? '' : v), nz = v => S(v).replace(/[\s,*]/g, '');
  const isAT = x => !!(x && x.tool === 'area_trades' && x.r);
  const keyOf = x => { const a = x.args || {}; return `${a.kind || 'apt'}|${a.deal || 'sale'}`; };
  const hasTbl = x => !!(x && x.r && x.r.ok && Array.isArray(x.r.tradeTables) && x.r.tradeTables.length);
  /* 자료를 찾지 못한 실패만(조건을 다시 고르라고 돌려준 것·같은 호출 되풀이는 아님) */
  const NODATA = /^(nomatch|nodata|notfound|fail|error|empty|timeout)$/;
  const statOf = x => (x.r.tradeTables || []).find(g => g && Array.isArray(g.months) && Array.isArray(g.rows) && g.rows.length) || null;
  const last = v => S(v).trim().split(/\s+/).pop();
  const EXTRA = ['jimok', 'use', 'area', 'area_min', 'area_over', 'area_max', 'area_under'];
  const condOf = x => { const a = x.args || {}; return [keyOf(x), last(a.region), last(a.dong)].concat(EXTRA.map(k => S(a[k]))).join('|'); };
  /** 조회 ID: 요청 조건 전체 + (받았으면) 실제 표의 범위·맨 위 기간 — 지역 표기만 다른 같은 조회는 하나로 */
  const idOf = x => { const g = x.r.ok ? statOf(x) : null; return g ? [keyOf(x), g.cap, (g.rows[0] || [])[0]].concat(EXTRA.map(k => S((x.args || {})[k]))).join('|') : condOf(x) + '|' + S((x.args || {}).months); };
  /** 자료를 못 받은 조회 — 같은 조건(종류·거래·지역·동·면적, 기간은 같거나 비움)으로 다시 불러 받은 것만 풀림. 다른 종류·다른 지역의 성공으로 상쇄하지 않음 */
  function failedQueries(results) {
    const L = (results || []).filter(isAT), mo = x => S((x.args || {}).months), ok = L.filter(x => x.r.ok);
    return L.filter(x => !x.r.ok && NODATA.test(S(x.r.why)) && !ok.some(y => condOf(y) === condOf(x) && (mo(y) === mo(x) || !mo(x) || !mo(y))));
  }
  /* ---------- 답 문장의 숫자가 어느 조회 것인지 ---------- */
  const NAME = { apt: /아파트/, villa: /빌라|연립|다세대/, offi: /오피스텔/, house: /단독|다가구/, shop: /상가|점포|사무실/, building: /건물|빌딩/, presale: /분양권|입주권/, land: /토지|땅|대지|임야/, factory: /공장|창고/ };
  const KO = { apt: '아파트', villa: '빌라', offi: '오피스텔', house: '단독·다가구', shop: '상가', building: '건물', presale: '분양권·입주권', land: '토지', factory: '공장·창고' };
  const strip = t => S(t).replace(/아파트\s*(?=분양권|입주권)/g, '');
  const kindOf = x => S((x.args || {}).kind || 'apt'), dealOf = x => S((x.args || {}).deal || 'sale');
  const placesOf = x => { const a = x.args || {}, g = x.r.ok ? statOf(x) : null, o = new Set([last(a.region), last(a.dong)]); if (g) S(g.cap).split(/\s+·\s+/)[0].split(/\s+/).forEach(w => o.add(w)); return [...o].filter(w => w.length >= 2); };
  const cell = c => nz(S(c).split('\n')[0]);
  const rowVals = r => (Array.isArray(r) ? r.slice(1) : []).map(cell).filter(v => /\d/.test(v) && !/^0건$/.test(v) && v.length >= 2);
  const valuesOf = x => { const g = x.r.ok ? statOf(x) : null; return g ? [...new Set([].concat(...g.rows.map(rowVals)))] : x.r.ok ? [...new Set(nz(JSON.stringify(x.r.value || {})).match(/\d+건/g) || [])] : []; };
  const topVals = x => { const g = statOf(x); return g ? rowVals(g.rows[0]) : []; };
  const inText = (v, B) => { let i = -1; while ((i = B.indexOf(v, i + 1)) >= 0) if (!/[\d.억만]/.test(B[i - 1] || '')) return true; return false; };
  /* 글 → 마디 [{ s 문장, c 마디 }] — 표 줄은 한 마디 */
  const clausesOf = text => S(text).split('\n').map(l => (/^\s*\|/.test(l) ? [l] : l.split(/(?<=[.!?。])\s+/)).filter(z => z.trim()).map(sn => (/^\s*\|/.test(sn) ? [sn] : sn.split(/(?<!\d),\s*|,\s+|;\s*|(?<=(?:이고|이며|하고|지만|는데|인데|이고요))\s+/)).filter(z => z && z.trim()).map(c => ({ s: sn, c })))).flat(3);
  /** 마디마다 그 마디가 말하는 조회(종류·거래·지역 이름이 맞는 것 — 이름이 없으면 앞 마디를 이어받음) */
  function attribute(text, Q) {
    const K = [...new Set(Q.map(kindOf))], P = [...new Set([].concat(...Q.map(placesOf)))]; let ck = [], cp = [];
    return clausesOf(text).map(o => { const c = strip(o.c), k = K.filter(z => NAME[z] && NAME[z].test(c)), p = P.filter(w => c.indexOf(w) >= 0), d = [/매매/.test(c) ? 'sale' : '', /전세|월세|임대/.test(c) ? 'rent' : ''].filter(Boolean);
      if (k.length) { ck = k; if (!p.length) cp = []; } if (p.length) cp = p;
      return Object.assign({ B: nz(o.c), kinds: ck, fit: Q.filter(x => (!ck.length || ck.indexOf(kindOf(x)) >= 0) && (!cp.length || cp.some(w => placesOf(x).indexOf(w) >= 0)) && (d.length !== 1 || dealOf(x) === d[0])) }, o); });
  }
  const queriesOf = results => (results || []).filter(x => x && x.r && !x.r.dup && (x.tool === 'area_trades' || x.tool === 'trade_volume') && (x.r.ok || NODATA.test(S(x.r.why))));
  /** 주인이 뒤바뀐 숫자 → [{ s 문장, said, kinds, owner, none }] : 문장이 말한 조회들에는 없고 다른 조회에만 있는 건수·금액 */
  function misattributed(text, results) { return misKind(text, results).concat(crossRows(text, results)).filter((m, i, a) => a.findIndex(z => z.s === m.s) === i); }
  function misKind(text, results) {
    const Q = queriesOf(results); if (Q.length < 2) return []; const out = [];
    attribute(text, Q).forEach(o => { const mine = o.fit.filter(x => x.r.ok), rest = Q.filter(x => o.fit.indexOf(x) < 0 && x.r.ok); if (!rest.length || (!o.fit.length && !o.kinds.length)) return;
      const own = nz(JSON.stringify(mine.map(x => [x.r.value, x.r.tradeTables])));
      for (const x of rest) for (const v of valuesOf(x)) if (inText(v, o.B) && !inText(v, own) && !out.some(z => z.s === o.s)) out.push({ s: o.s, said: v, kinds: o.kinds, owner: x, none: !mine.length }); });
    return out;
  }
  /* ---------- 기간·면적이 다른 줄의 숫자를 바꿔 쓴 문장(ChatGPT HOLD #919 4차 — '최근 1년은 33건, 최근 3개월은 101건') ----------
     마디가 말한 기간(하나)·면적(하나)의 줄에는 없고 다른 기간·면적 줄에만 있는 값만 걸음. 뜻을 짐작하지 않고 표의 줄 이름과 맞춰 봄 */
  const mod = (k, f) => root[k] || (typeof require === 'function' ? (() => { try { return require(f); } catch (e) { return null; } })() : null);
  const moOf = lab => { const m = /최근\s*(\d+)\s*(년|개월)/.exec(S(lab)); return m ? +m[1] * (m[2] === '년' ? 12 : 1) : 0; };
  function crossRows(text, results) {
    const AP = mod('JDJ_APERIOD', './asst-period.js'), AQ = mod('JDJ_AREQ', './asst-req.js'), Q = queriesOf(results).filter(isAT), out = []; if (!Q.some(x => x.r.ok)) return out;
    const extra = nz(JSON.stringify((results || []).filter(x => x && x.r && x.r.ok && !isAT(x)).map(x => x.r.value))), put = (o, v, lab, none) => { if (!out.some(z => z.s === o.s)) out.push({ s: o.s, said: v, kinds: o.kinds, lab, none, cross: 1 }); };
    attribute(text, Q).forEach(o => { if (/^\s*\|/.test(o.c)) return; const ok = o.fit.filter(x => x.r.ok && statOf(x)); if (!ok.length) return;
      const rows = [].concat(...ok.map(x => statOf(x).rows.map(r => ({ x, mo: moOf(S(r[0]).split('\n')[0]), v: rowVals(r) }))));
      const judge = (mine, lab, none) => { const own = [].concat(...rows.filter(mine).map(r => r.v)); rows.filter(r => !mine(r)).forEach(r => r.v.forEach(v => { if (inText(v, o.B) && own.indexOf(v) < 0 && !inText(v, extra)) put(o, v, lab, none); })); };
      const hs = AP ? [...new Set(AP.read(o.c).hits.map(h => h.v))] : [];
      if (hs.length === 1 && rows.every(r => r.mo)) judge(r => r.mo === hs[0], AP.label(hs[0]), !rows.some(r => r.mo === hs[0]));
      const as = AQ ? AQ.areasOf(o.c, 'apt').filter(z => !z.approx) : [], rg = x => AQ.rangeOf(x.args, 'apt'), eq = (a, b) => !!a && !!b && Math.abs((a.lo || 0) - (b.lo || 0)) < 0.01 && Math.abs((a.hi || 0) - (b.hi || 0)) < 0.01;
      if (as.length === 1 && o.fit.some(x => eq(rg(x), as[0])) && ok.every(x => rg(x))) judge(r => eq(rg(r.x), as[0]), as[0].label, !ok.some(x => eq(rg(x), as[0]))); });
    return out;
  }
  const capOf = x => { const g = x.r.ok ? statOf(x) : null; return g ? `${S(g.cap).replace(/\s*기간별.*$/, '')} ${S((g.rows[0] || [])[0]).replace(/\n/g, ' ')}` : [last((x.args || {}).region), last((x.args || {}).dong), KO[kindOf(x)]].filter(Boolean).join(' '); };
  const kindKo = M => M.kinds.map(k => KO[k]).filter(Boolean).join('·') || '물어보신 조건의';
  const sayMis = L => L.map(m => m.cross ? `'${m.said}'은(는) ${m.lab} 조회의 값이 아닌데 ${m.lab} 값처럼 썼어요${m.none ? `(${m.lab} 자료는 받지 못했어요)` : ''}` : `'${m.said}'은(는) ${capOf(m.owner)} 조회의 값인데 ${kindKo(m)} 값처럼 썼어요`).join(' · ') + ' — 숫자는 그 조회의 종류·지역·기간 이름과 함께만 쓰고, 자료를 못 받은 조건은 확인하지 못했다고 쓰세요';
  /** 다시 써도 남으면 그 문장만 바꿈: 받은 자료가 없으면 '확인하지 못했어요' */
  function fixMis(text, L) { let t = S(text); const done = new Set();
    L.forEach(m => { const k = m.cross ? [m.kinds.map(z => KO[z]).filter(Boolean).join('·'), m.lab].filter(Boolean).join(' ') : kindKo(m), say = m.none ? `${k} 실거래는 확인하지 못했어요.` : `${k} 실거래는 아래에 조회한 자료 그대로 보여 드려요.`; t = t.replace(m.s, () => (done.has(say) || /^\s*\|/.test(m.s) ? '' : (done.add(say), say))); });
    return t.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim(); }
  /** 붙일 조회 고르기 → { show:[결과…], hide:[결과…], multi, failed }
      · 조회 ID 마다 따로(같은 조회는 마지막 하나). 답이 값을 쓴 조회만 — 맨 위 기간 줄 값을 쓴 조회 먼저, 종류 이름만 말한 조회도 붙임
      · 자료를 못 받은 조회가 있으면 답이 제 이름으로 값을 쓴 조회만(다른 종류·지역 표로 대신하지 않음) · 확인용(show 'n')은 붙이지 않음 */
  function pick(results, body, shown, no) {
    /* AI 가 답 끝 줄에 붙일 표를 적었으면(asst-meta — 번호가 모두 실제 조회일 때만) 그대로. 적지 않은 조회의 값을 답이 제 이름으로 썼으면 어긋난 것이라 아래 규칙으로 */
    if (Array.isArray(no) && no.length) { const G = z => (z === 'building' ? 'shop' : z); results = (results || []).map(x => isAT(x) && no.some(k => G(k) === G(kindOf(x))) ? Object.assign({}, x, { args: Object.assign({}, x.args, { show: 'n' }), _of: x }) : x); }
    const back = P => ({ show: P.show, hide: P.hide.map(x => x._of || x), multi: P.multi, failed: P.failed, meta: P.meta });
    if (Array.isArray(shown)) { const all = (results || []).filter(x => isAT(x) && hasTbl(x)), un = z => z._of || z, show = all.filter(x => shown.indexOf(un(x)) >= 0 && S((x.args || {}).show) !== 'n').slice(0, 4), rest = all.filter(x => show.indexOf(x) < 0);
      const A = attribute(body, queriesOf(results)), own = nz(JSON.stringify(show.map(x => x.r.tradeTables)));
      if (!rest.some(x => S((x.args || {}).show) !== 'n' && A.some(o => o.fit.indexOf(x) >= 0 && topVals(x).some(v => inText(v, o.B) && !inText(v, own))))) return back({ show, hide: rest, multi: show.length > 1, failed: failedQueries(results), meta: 1 }); }
    return back(pickRule(results, body)); }
  function pickRule(results, body) {
    const all = (results || []).filter(x => isAT(x) && hasTbl(x)), F = failedQueries(results), by = new Map();
    all.filter(x => S((x.args || {}).show) !== 'n').forEach(x => { const k = idOf(x); by.delete(k); by.set(k, x); });
    let show = all.filter(x => [...by.values()].indexOf(x) >= 0);
    if (F.length || show.length > 1) { const A = attribute(body, queriesOf(results)), cite = (x, vs) => A.some(o => o.fit.indexOf(x) >= 0 && vs.some(v => inText(v, o.B)));
      const top = show.filter(x => cite(x, topVals(x))), any = show.filter(x => cite(x, valuesOf(x)) && !top.some(y => keyOf(y) === keyOf(x) && placesOf(y).join() === placesOf(x).join())), u = top.concat(any);
      /* 못 받은 조회와 면적·기간만 다른 자료를 둘 이상 받았으면(59·84·114㎡ 비교에서 114만 없음) 받은 표는 그대로 — 표마다 제 면적·기간 이름이 있어 못 받은 것을 대신하지 않음 */
      const base = x => [keyOf(x), last((x.args || {}).region), last((x.args || {}).dong), S((x.args || {}).jimok), S((x.args || {}).use)].join('|'), sib = x => F.some(f => base(f) === base(x)) && show.filter(y => base(y) === base(x)).length >= 2;
      if (F.length) show = show.filter(x => u.indexOf(x) >= 0 || sib(x));
      else { const T = strip(body), v = show.filter(x => u.indexOf(x) >= 0 || (!u.some(y => kindOf(y) === kindOf(x)) && NAME[kindOf(x)] && NAME[kindOf(x)].test(T))); if (v.length) show = v; } }
    show = show.slice(0, 4);
    return { show, hide: all.filter(x => show.indexOf(x) < 0), multi: show.length > 1, failed: F };
  }
  /* ---------- 범위가 다른 자료의 건수 더하기 ---------- */
  const spanOf = s => { const m = /(\d{4}\.\d{2}\.\d{2})\s*~\s*((?:\d{4}\.)?\d{2}\.\d{2})/.exec(S(s)); return m ? m[1] + '~' + (m[2].length === 5 ? m[1].slice(0, 5) + m[2] : m[2]) : ''; };
  function countsOf(x) {
    const g = statOf(x); if (!g) return []; const place = S(g.cap).split(/\s+·\s+/)[0].trim();
    return g.rows.map(r => { const m = /^\s*([\d,]+)\s*건/.exec(S(r[1])); return m ? { n: +m[1].replace(/,/g, ''), place, kind: keyOf(x), span: spanOf(r[0]), cap: S(g.cap).replace(/\s*기간별.*$/, ''), lab: S(r[0]).split('\n')[0] } : null; }).filter(z => z && z.n > 0);
  }
  /* 더해도 되는 것: 실제 계약 기간이 같고 ① 지역이 같거나(종류만 다름) ② 종류가 같고 서로 겹치지 않는 지역 */
  const canAdd = (a, b) => !!a.span && a.span === b.span && (a.place === b.place ? a.kind !== b.kind : a.kind === b.kind && !!a.place && !!b.place && a.place.indexOf(b.place) < 0 && b.place.indexOf(a.place) < 0);
  /** 답 글에서 '서로 다른 자료 건수의 합'인 숫자 찾기 → [{ n, said, parts }] — 도구 결과에 그대로 있는 건수는 걸지 않음 */
  function mixedSums(text, results) {
    const R = (results || []).filter(x => isAT(x) && hasTbl(x)); if (R.length < 2) return [];
    const C = R.map(countsOf), own = new Set(); R.forEach(x => (nz(JSON.stringify([x.r.value, x.r.tradeTables])).match(/\d+(?=건)/g) || []).forEach(v => own.add(+v)));
    const bad = new Map();
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) for (const a of C[i]) for (const b of C[j]) if (!canAdd(a, b)) bad.set(a.n + b.n, bad.get(a.n + b.n) || [a, b]);
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) for (const a of C[i]) for (const b of C[j]) if (canAdd(a, b)) bad.delete(a.n + b.n);
    const out = []; for (const m of S(text).matchAll(/(\d[\d,]*)\s*건/g)) { const n = +m[1].replace(/,/g, ''); if (!own.has(n) && bad.has(n) && !out.some(o => o.n === n)) out.push({ n, said: m[0], parts: bad.get(n) }); }
    return out;
  }
  const sayMix = M => M.map(o => `'${o.said}'은(는) ${o.parts.map(p => `${p.cap} ${p.lab}${p.span ? `(${p.span})` : ''} ${p.n.toLocaleString('ko-KR')}건`).join('과 ')}을 더한 숫자예요`).join(' · ') + ' — 지역·기간·종류가 다른 자료라 더하면 안 돼요. 합계를 쓰지 말고 각각 이름·지역·기간을 붙여 따로 쓰세요';
  const dropMix = (text, M) => S(text).split('\n').map(l => l.split(/(?<=[.!?。])\s+/).filter(s => !M.some(o => nz(s).indexOf(nz(o.said)) >= 0 && !/\d/.test((nz(s)[nz(s).indexOf(nz(o.said)) - 1]) || ''))).join(' ')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  /** 이번 턴에 다른 종류 실거래를 이미 받았으면 AI 에게 알림(막지 않음) */
  function noteOf(name, args, used) {
    if (name !== 'area_trades') return ''; const me = condOf({ args }) + '|' + S(args.months);
    const o = (used || []).filter(x => isAT(x) && x.r.ok && condOf(x) + '|' + S((x.args || {}).months) !== me).pop(); if (!o) return '';
    return `이번 답에서 조건이 다른 실거래를 따로 조회했어요(앞 조회: ${S((o.r.value || {}).head).slice(0, 80)}). 지역·기간이 서로 다를 수 있으니 각각 이름·지역·기간을 붙여 나눠 말하고, 건수·금액을 합치거나 한쪽 값을 다른 쪽 값처럼 쓰지 마세요. 사용자가 한 종류만 원했으면 그 종류로만 답하세요`;
  }
  /** 조회 하나를 표 맨 위 줄 그대로 한 문장으로(값·기간·지역·종류 모두 도구 표 — 지어낸 글 없음) */
  function sumLine(x) { const g = statOf(x); if (!g || !g.rows[0]) return ''; const r = g.rows[0], h = (g.head || []).map(S), lab = S(r[0]).split('\n'), place = S(g.cap).replace(/\s*기간별.*$/, '').replace(/\s+·\s+/g, ' ').trim();
    return `${place} ${lab[0].trim()}${lab[1] ? `(${lab.slice(1).join(' ').trim()})` : ''} 거래는 ${S(r[1]).split('\n')[0].trim()}${r[2] && /중간값|가운데값/.test(h[2] || '') ? `, 거래가 가운데값은 ${S(r[2]).split('\n')[0].trim()}` : ''}이에요.`; }
  /** 글에 그 조회들에만 있는 값(건수·금액)이 있는지 — keep 에도 있는 값은 빼고 봄 */
  function hasOnly(text, items, keep) { const B = nz(strip(text)), K = new Set([].concat(...keep.map(valuesOf))); return items.some(x => valuesOf(x).some(v => !K.has(v) && inText(v, B))); }
  /* ---------- 두 곳 비교·1년 전 비교·'거래 없음'의 답 글을 계산된 값과 맞춤 (1/2 실제 AI 대조: 광교를 영통구 전체 값으로 견줘 결론이 반대 · 전세가율을 한쪽 못 받고 '광교가 더 높다' · '7억 6,850만에서 7억 5,000만으로 2.5% 높아졌다') ----------
     견줄 수 있는 것 = 같은 도구·같은 조건·말한 그곳으로 둘 다 성공한 값. 사용자 질문은 읽지 않고, 도구 결과(표의 칸)와 AI 가 쓴 답만 봄 */
  const manOf = c => { const s = S(c).split('\n')[0], t = /월\s*([\d,]+)\s*만/.exec(s) || /(?:(\d+)\s*억)?\s*(?:([\d,]+)\s*만)?/.exec(s.replace(/^[^\d]*/, '')); if (!t) return 0; return t.length === 2 ? +t[1].replace(/,/g, '') : (+t[1] || 0) * 1e4 + (+S(t[2]).replace(/,/g, '') || 0); };
  const nmOf = h => { const s = S(h); return /전세가율/.test(s) ? '전세가율' : /수익률/.test(s) ? '수익률' : /3\.3/.test(s) ? (/평형|공급/.test(s) ? '공급 3.3㎡당 가격' : /대지권/.test(s) ? '대지권 3.3㎡당 가격' : '전용 3.3㎡당 가격') : /월세/.test(s) ? '월세' : /전세|보증금/.test(s) ? (/갱신 포함/.test(s) ? '' : '전세 보증금') : /거래가|매매/.test(s) ? '매매가' : /(거래|계약)\s*수/.test(s) ? '거래 수' : ''; };
  const LOWP = /(특별자치시|특별자치도|특별시|광역시|시|군|구|동|읍|면|리)$/, shortP = w => { const z = S(w).replace(LOWP, ''); return z.length >= 2 ? z : S(w); };
  /** 조회 하나 → { names 부르는 이름들, place, key 조건, per, vals:[{k, v, say, n}], own 값 글, wide 말한 곳보다 넓은 값, ok } · cond(x) = 지역을 뺀 조건 */
  function pointOf(x, cond) {
    if (!x || !x.r || x.r.dup || x.auto) return null; const a = x.args || {}, r = x.r, v = r.value || {}, pl = (r.place && r.place.args) || a, dn = S(pl.dong).split(',').map(z => z.trim()).filter(Boolean), said = last(S(x.said).trim()).replace(/(이랑|랑|하고|은|는)$/, ''); if (!a.region && !a.dong) return null;
    const names = [...new Set([/^[가-힣0-9·]{2,12}$/.test(said) ? said : '', S(a.dong).indexOf(',') < 0 ? S(a.dong) : '', S(a.place_name || '')].concat(dn.length === 1 ? dn : [], dn.length ? [] : [last(a.region)]).filter(Boolean).concat(0).flatMap(w => (w ? [w, shortP(w)] : [])))].filter(w => w.length >= 2).sort((p, q) => q.length - p.length);
    const P = { tool: x.tool, names, name: [said && dn.length === 1 && S(a.dong) === dn[0] && said.indexOf(shortP(dn[0])) < 0 && dn[0].indexOf(said) < 0 ? `${said} ${dn[0]}` : said, S(a.dong).indexOf(',') < 0 ? S(a.dong) : '', last(a.region)].filter(z => z && z.length <= 12)[0] || names[0] || '', place: [last(pl.region), dn.slice().sort().join('·')].filter(Boolean).join(' '), key: '', per: '', vals: [], own: '', wide: !!x.wide, ok: !!r.ok, why: S(r.why), cur: !!x.cur, fill: !!x.fill, args: a, at: { region: pl.region || a.region, dong: a.dong && S(a.dong).indexOf(',') < 0 ? a.dong : pl.dong || a.dong } };
    const c = cond ? cond(x) : {}; if (!r.ok) { P.key = x.tool + '|' + JSON.stringify(Object.assign({}, c, { months: undefined })); return P; }
    const g = statOf(x), g2 = (r.tradeTables || []).concat(r.tbl || []).find(z => z && Array.isArray(z.head) && /항목/.test(S(z.head[0])) && /값/.test(S(z.head[1])));
    if (g) { const R = g.rows[0] || []; P.per = S(R[0]).split('\n')[0]; (g.head || []).forEach((h, i) => { const k = nmOf(h); if (!k || !i || P.vals.some(z => z.k === k)) return; const s = S(R[i]).split('\n'), val = k === '거래 수' ? +S(s[0]).replace(/[^\d]/g, '') : manOf(s[0]); if (val > 0) P.vals.push({ k, v: val, say: s[0].trim(), n: (/([\d,]+건)/.exec(k === '거래 수' ? s[0] : s.slice(1).join(' ')) || [])[1] || '' }); if (k === '월세' && /·\s*월/.test(s[0])) { const dv = manOf(s[0].split('·')[0]); if (dv > 0) P.vals.push({ k: '월세 보증금', v: dv, say: s[0].split('·')[0].trim(), n: '' }); } }); }
    else if (g2) { (g2.rows || []).forEach(R => { const k = nmOf(R[0]); if (!k || P.vals.some(z => z.k === k)) return; const s = S(R[1]).split('\n')[0], pc = /([\d.]+)\s*%/.exec(s), val = pc ? +pc[1] : manOf(s); if (val > 0) P.vals.push({ k, v: val, say: s.trim(), n: (/([\d,]+(?:건|곳))/.exec(S(R[2])) || [])[1] || '' }); }); P.per = '같은 기간 규칙'; }
    P.key = x.tool + '|' + JSON.stringify(Object.assign({}, c, { months: undefined })) + '|' + P.per; P.own = nz(JSON.stringify([v, r.tradeTables, r.tbl])).slice(0, 60000); P.out = nz(JSON.stringify(P.vals)); return P; }
  const points = (L, cond) => (L || []).map(x => pointOf(x, cond)).filter(Boolean);
  const sameP = (a, b) => a.place === b.place;
  /** 같은 조건으로 두 곳 넘게 성공한 값들 → [{ k, per, L:[{p, v}] 큰 순서 }] */
  function compares(P) { const out = [], ok = P.filter(p => p.ok && !p.wide && p.vals.length), keys = [...new Set(ok.map(p => p.key))];
    keys.forEach(key => { const G = []; ok.filter(p => p.key === key).slice().reverse().forEach(p => { if (!G.some(q => sameP(p, q))) G.push(p); }); if (G.length < 2) return;
      /* 값을 먼저, 거래 수는 맨 뒤(값을 물었는데 건수만 견주던 것) */
      [...new Set(G.flatMap(p => p.vals.map(v => v.k)))].sort((a, b) => (a === '거래 수') - (b === '거래 수')).forEach(k => { if (/^월세/.test(k)) return; const L = G.map(p => ({ p, v: p.vals.find(z => z.k === k) })).filter(z => z.v).sort((a, b) => b.v.v - a.v.v); if (L.length >= 2) out.push({ k, per: G[0].per, key, L }); }); }); return out; }
  const josa = (w, a, b) => { const c = S(w).slice(-1).charCodeAt(0) - 44032; return c >= 0 && c < 11172 && c % 28 > 0 ? a : b; };
  /** 계산된 비교 한 문장 */
  function sayCmp(c) { const A = c.L[0], Z = c.L[c.L.length - 1], one = z => `${z.p.name} ${z.v.say}${z.v.n && c.k !== '거래 수' ? `(${z.v.n})` : ''}`, ga = z => `${z.p.name}${josa(z.p.name, '이', '가')} ${z.v.say}${z.v.n && c.k !== '거래 수' ? `(${z.v.n})` : ''}`, mid = /매매가|보증금|월세|3\.3/.test(c.k) ? ' 가운데값' : '', per = /^최근/.test(c.per) ? c.per + ' ' : '', nn = z => +S(z.v.n).replace(/[^\d]/g, '') || 0, near = /전세가율|수익률/.test(c.k) && A.v.v !== Z.v.v && Math.abs(A.v.v - Z.v.v) <= 2 && Math.min(nn(A), nn(Z)) < 30, eq = A.v.v === Z.v.v, un = josa(c.k + mid, '은', '는');
    return c.L.length === 2 ? `${per}${c.k}${mid}${un} ${ga(A)}, ${ga(Z)}${/[)%]$/.test(one(Z)) && !/\(.*(건|곳)\)$/.test(one(Z)) ? '로' : '으로'} ${near ? `비슷해요(차이 ${Math.round((A.v.v - Z.v.v) * 10) / 10}%p, 견준 단지 수가 적어 순서를 가르기 어려워요)` : eq ? '같아요' : `${A.p.name}${josa(A.p.name, '이', '가')} 더 ${/거래 수/.test(c.k) ? '많아요' : '높아요'}`}.${c.k === '전세가율' ? ' 전세는 갱신 계약도 섞인 값이에요.' : ''}` : `${per}${c.k}${mid} 높은 순서는 ${c.L.map(one).join(', ')}이에요.`; }
  const UPW = /(높|비싸|비싼|비쌌|비쌉|많|(?<![가-힣])크|(?<![가-힣])큰|(?<![가-힣])큽|(?<![가-힣])컸)/, DNW = /(낮|저렴|(?<![가-힣])싸|(?<![가-힣])싼|(?<![가-힣])쌌|(?<![가-힣])쌉|(?<![가-힣])적(?=[은어었습고게])|(?<![가-힣])작(?=[은아았습고게]))/;
  const metOf0 = s => (/전세가?율/.test(s) ? ['전세가율'] : /수익률/.test(s) ? ['수익률'] : /(?<!\d)3\.3(?!\d)|평당/.test(s) ? (/공급|평형/.test(s) ? ['공급 3.3㎡당 가격'] : /대지권/.test(s) ? ['대지권 3.3㎡당 가격'] : /전용/.test(s) ? ['전용 3.3㎡당 가격'] : ['공급 3.3㎡당 가격', '전용 3.3㎡당 가격', '대지권 3.3㎡당 가격']) : /(거래|계약)\s*(수|건수|량|이\s*더)|건수/.test(s) ? ['거래 수'] : /전세|보증금/.test(s) ? ['전세 보증금'] : /월세/.test(s) ? ['월세'] : /매매|거래가|시세|집값|가격|가운데값|중간값/.test(s) ? ['매매가'] : []);
  /* 비교 마디의 지표: 그 형용사와 어울리는 것만. '많다·적다'는 거래 수, '높다·비싸다'는 값 — 괄호 안 건수는 지표가 아님 */
  const metOf = (s, k) => { const pre = S(s).slice(0, k == null ? undefined : k).replace(/\([^)]*\)?/g, ' '), cnt = k != null && /^(많|적)/.test(S(s).slice(k).replace(/^[^가-힣]/, '')); if (cnt) return /(거래|계약|건)/.test(pre) ? ['거래 수'] : []; const P = pre.split(/(?:고|며|지만|는데|은데)\s+|,\s/).reverse(); for (const q of P) { const m = metOf0(q.replace(/(거래|계약)\s*(수|건수|량)|건수/g, ' ')); if (m.length) return m; } return []; };
  const sentsOf = text => S(text).split('\n').flatMap(l => (/^\s*\|/.test(l) ? [] : l.split(/(?<=[.!?。])\s+/))).filter(z => z.trim());
  /** 답의 비교 결론이 계산된 값과 다르거나(dir) 견줄 수 없는데 결론을 낸 것(none), 한 곳의 숫자를 다른 곳 것으로 쓴 것(own) → [{ t, s, line }] */
  function cmpBad(text, P) {
    const out = [], put = o => { if (!out.some(z => z.s === o.s)) out.push(o); }, G = []; P = P.filter(p => p.ok || !P.some(q => q !== p && q.ok && q.names.some(w => p.names.indexOf(w) >= 0))); /* 고쳐 다시 불러 받은 곳의 앞선 실패는 지움 */ P.forEach(p => { const g = G.find(z => sameP(z[0], p)); if (g) g.push(p); else G.push([p]); }); if (G.length < 2) return out;
    const nm = g => [...new Set(g.flatMap(p => p.names))].sort((a, b) => b.length - a.length);
    /* 이름이 둘 이상의 곳에 걸리면(같은 구 안의 두 동을 구 이름으로) 그 이름은 쓰지 않음 */
    const NM = G.map(nm), uniq = NM.map((L, i) => L.filter(w => !NM.some((M, j) => j !== i && M.indexOf(w) >= 0))), at = (s, i) => { let b = null; uniq[i].forEach(w => { let k = s.indexOf(w); while (k >= 0) { if (!b || k < b.k || (k === b.k && w.length > b.w.length)) b = b && b.all ? Object.assign(b, k < b.k ? { k, w } : {}) : { k, w, all: [] }; b.all.push([k, w]); k = s.indexOf(w, k + w.length); } }); return b; }, here = s => G.map((g, i) => ({ i, h: at(s, i) })).filter(z => z.h);
    const C = compares(P), inAll = here(S(text)).map(z => z.i), filled = P.some(p => p.fill); let met = [];
    sentsOf(text).forEach(s0 => { const s = s0.replace(/\*\*/g, ''), H = here(s), mA = metOf(s); if (mA.length) met = mA;
      /* 한 곳만 적은 결론('강남구가 더 비싸요')의 상대 = 이번 턴에 함께 부른 곳 */
      const mate = H.length && inAll.length < 2 ? G.map((g, i) => i).filter(i => i !== H[0].i && G[i].some(p => p.cur || filled)).slice(-1) : []; if (!H.length || (inAll.length < 2 && !mate.length && G[H[0].i][G[H[0].i].length - 1].ok) || /(다면|라면|으면|수도|나요\?|까요\?)/.test(s)) return;
      const adj = []; [[UPW, 1], [DNW, -1]].forEach(([re, d]) => { for (const m of s.matchAll(new RegExp(re.source, 'g'))) if (!/^[가-힣]{0,2}지(는|도|가)?\s*않/.test(s.slice(m.index + 1))) adj.push({ k: m.index, d }); }); if (!adj.length) return; adj.sort((a, b) => a.k - b.k);
      const base = z => /^(?:\s*(?:\([^)]*\)|아파트|빌라|오피스텔|상가|전세|월세|매매|보증금|가운데값|중간값|시세|가격|쪽))*\s*(?:보다|에\s*비해|대비)/, isB = (i, k) => H.find(z => z.i === i).h.all.some(([p, w]) => p <= k && base().test(s.slice(p + w.length)));
      for (const A of adj) { const m0 = metOf(s, A.k), pre = s.slice(0, A.k), L = H.map(z => ({ i: z.i, k: Math.max(...z.h.all.filter(q => q[0] < A.k).map(q => q[0]), -1) })).filter(z => z.k >= 0); if (!L.length) continue;
        if (!/(더|보다|가장|제일|비해|대비|쪽이)/.test(pre.slice(-60) + s.slice(A.k, A.k + 6))) continue; const sb = L.filter(z => !isB(z.i, A.k)).sort((p, q) => q.k - p.k)[0], bs = L.filter(z => isB(z.i, A.k)); if (!sb) continue;
        if (L.length === 1 && /보다|에\s*비해|대비/.test(pre)) continue;   // 다른 것(1년 전·매매가)과 견준 말
        const others = bs.length ? bs.map(z => z.i) : (L.length > 1 ? L.filter(z => z.i !== sb.i).map(z => z.i) : (inAll.length > 1 ? inAll : mate.length ? mate : [sb.i === G.length - 1 ? G.length - 2 : G.length - 1]).filter(i => i !== sb.i)), M0 = m0.length ? m0 : met, PR = ['매매가', '전세 보증금', '월세'].filter(k => P.some(p => p.vals.some(v => v.k === k))), M = (!M0.length && /^(비싸|비싼|비쌌|비쌉|싸|싼|쌌|쌉|저렴)/.test(s.slice(A.k).replace(/^[^가-힣]/, ''))) || (M0[0] === '매매가' && !/매매|거래가/.test(s) && PR.indexOf('매매가') < 0) ? PR.slice(0, 1) : M0.length ? M0 : PR.slice(0, 1);
        if (!m0.length && /(상승|변동|하락|오름|증가|세대|면적|거리|점수|학군|공실|임대료|세금|금리|인구|공급)/.test(s)) continue;
        const hit = C.filter(c => M.indexOf(c.k) >= 0 && c.L.some(z => sameP(z.p, G[sb.i][0]))).filter(c => others.every(i => c.L.some(z => sameP(z.p, G[i][0])))).pop();
        if (!hit) { const need = [sb.i].concat(others); if (!M.length || M.indexOf('월세') >= 0) continue; put({ t: 'none', s: s0, k: M[0], miss: need.filter(i => !G[i].some(p => p.ok && !p.wide && p.vals.some(v => M.indexOf(v.k) >= 0))).map(i => G[i][0].name), places: need.map(i => G[i][0].name), pts: need.map(i => G[i].slice().reverse().find(p => p.cur) || G[i][G[i].length - 1]) }); continue; }
        const v = i => hit.L.find(z => sameP(z.p, G[i][0])).v.v, nOf = i => +S(hit.L.find(z => sameP(z.p, G[i][0])).v.n).replace(/[^\d]/g, '') || 0, bad = others.some(i => (v(sb.i) - v(i)) * A.d <= 0 || (/전세가율|수익률/.test(hit.k) && Math.abs(v(sb.i) - v(i)) <= 2 && Math.min(nOf(sb.i), nOf(i)) < 30 && !/비슷|차이가?\s*(작|적|크지)/.test(s))); if (bad) put({ t: 'dir', s: s0, line: sayCmp(hit), k: hit.k }); } });
    /* 숫자의 주인: 한 곳만 말한 마디(표는 그 줄·그 칸)의 금액·비율이 그곳 자료에는 없고 다른 곳 자료에만 있음 */
    const AMT = /(?:\d+\s*억(?:\s*[\d,]+\s*만)?|[\d,]+\s*만)\s*원|\d+(?:\.\d+)?\s*%|[\d,]+\s*건/g, chk = (i, c, s) => { const own = G[i].map(p => p.own || '').join('|'); if (!own) return; for (const a of S(c).match(AMT) || []) { const v = nz(a), o = G.findIndex((g, j) => j !== i && g.some(p => p.ok && inText(v, p.out || ''))); if (o >= 0 && !inText(v, own)) { put({ t: 'own', s, said: a, place: G[i][0].name, owner: G[o][0].name }); return; } } };
    clausesOf(text).forEach(o => { if (/^\s*\|/.test(o.c)) return; const H = here(o.c); if (H.length === 1) chk(H[0].i, o.c, o.s); });
    let hd = null; S(text).split('\n').forEach(l => { if (!/^\s*\|/.test(l)) { hd = null; return; } const c = l.trim().replace(/^\||\|$/g, '').split('|'); if (/^[\s|:\-]+$/.test(l)) return; if (!hd) { hd = c.map(z => { const H = here(z); return H.length === 1 ? H[0].i : -1; }); return; }
      const H = here(c[0]); if (H.length === 1) chk(H[0].i, c.slice(1).join(' | '), l); else c.forEach((z, j) => { if (hd[j] >= 0) chk(hd[j], z, l); }); });
    /* '같은 수준·비슷하다'는 차이가 10% 안일 때만 */
    sentsOf(text).forEach(s0 => { const s = s0.replace(/\*\*/g, ''), H = here(s); if (!/(같은\s*수준|비슷한?\s*수준|비슷해|비슷하|차이가\s*없)/.test(s) || inAll.length < 2 && H.length < 2) return; const M = /보증금/.test(s) ? ['전세 보증금', '월세 보증금'] : metOf(s), ids = H.length > 1 ? H.map(z => z.i) : inAll, X = ids.map(i => G[i].slice().reverse().find(p => p.ok)).filter(Boolean); if (X.length < 2) return; const D = M.map(k => X.map(p => p.vals.find(v => v.k === k)).filter(Boolean)).filter(L => L.length > 1); if (D.length && D.every(L => { const v = L.map(z => z.v); return Math.max(...v) > Math.min(...v) * 1.1; }) && !/전세가율|수익률/.test(M.join())) put({ t: 'label', s: s0, why: `값이 비슷하지 않아요 — ${D[0].map((z, i) => `${X[i].name} ${z.say}`).join(', ')}` }); });
    return out; }
  /** 두 기간을 견준 문장·표: '가에서 나로' 의 방향·비율, 1년 전 값과 최근 값의 자리. pairs = [{ k, ago, now, pct }](값 글은 도구가 낸 그대로) */
  const TUP = /(높아|올랐|오른|올라|상승|비싸|늘었|늘어|증가)/, TDN = /(낮아|내렸|내린|내려|하락|떨어|줄었|줄어|감소)/, W1 = '((?:\\d+\\s*억(?:\\s*[\\d,]+\\s*만)?|[\\d,]+\\s*만)\\s*원)';
  /** 1년 전과 최근을 견준 표: 칸마다 ① 때(머리 칸이나 줄 이름) ② 곳(줄 이름·머리 칸, 없으면 표 바로 위 글)을 찾아 그 곳의 값과 대조. 곳이 줄에 있든 칸에 있든 같음(1/2 두 지역 표에서 송파구만 1년 전·최근이 뒤집힌 것).
      자리가 바뀐 짝은 두 칸을 맞바꾸고(swap), 다른 곳의 값이거나 오름·내림 칸이 반대면 그 줄을 잡음(trend). 곳을 모르면 두 칸이 함께 정확히 뒤집혔을 때만 */
  const whenOf = z => { const t = S(z); if (/대비|변화|변동|차이|증감|등락|보다/.test(t)) return ''; const a = /1년\s*전|지난해|작년|전년/.test(t), n = /최근|현재|지금|올해/.test(t.replace(/(?:1년\s*전|지난해|작년|전년)[^|]*/g, '')); return a && !n ? 'ago' : n && !a ? 'now' : ''; };
  /** 글·칸 이름이 말하는 지표: 총액(거래가·매매가)인지 면적당 값인지, 면적당이면 전용·공급. 둘 다 있거나 없으면 null */
  const metOfT = t => { const z = S(t), u = /(?<!\d)3\.3(?!\d)|평당|㎡\s*당/.test(z), rest = z.replace(/(?:전용|공급|평형|대지권?)?(?:\s*면적)?\s*(?:기준\s*)?(?:3\.3\s*㎡\s*당|평당|㎡\s*당)\s*(?:거래가|매매가|단가|가격|값)?\s*(?:가운데값|중간값)?/g, ''), tot = /거래가|매매가|총액|집값|매매\s*(?:가운데값|중간값|가격)/.test(rest); return u && tot ? null : u ? { u: 1, sub: /공급|평형/.test(z) && /전용/.test(z) ? '' : /공급|평형/.test(z) ? 's' : /전용/.test(z) ? 'e' : '' } : tot ? { u: 0, sub: '' } : null; },
    metNo = (a, b) => !!a && !!b && (a.u !== b.u || (a.u === 1 && !!a.sub && !!b.sub && a.sub !== b.sub));
  /** 문장 속 금액마다 그 금액이 말하는 지표: 바로 앞 금액부터 그 금액까지의 글 → 없으면 문장 전체가 한 지표일 때만(한 문장에 총액과 3.3㎡당, 전용과 공급을 함께 쓴 맞는 글을 지우던 것) → [[금액, 지표]] */
  const metAmts = s => { const out = []; let from = 0, cur = null; const all = metOfT(s), two = /3\.3|평당/.test(s) && (/공급|평형/.test(s) && /전용/.test(s)); for (const m of s.matchAll(new RegExp(W1, 'g'))) { const mt = metOfT(s.slice(from, m.index)); if (mt) cur = mt; out.push([m[1], mt || cur || (two ? null : all)]); from = m.index + m[0].length; } return out; };
  /** 표의 칸마다 그 칸이 말하는 지표: 칸 글 → 머리 칸 → 줄 이름 → 첫 머리 칸 → 표 바로 위 글 */
  const metCell = (z, h, lab, h0, cap) => [z, h, lab, h0, cap].map(metOfT).find(Boolean) || null;
  function tblCells(text) { const LN = S(text).split('\n'), out = [], split = l => l.trim().replace(/^\||\|$/g, '').split('|'), AMT = /\d\s*(?:억|만|원)/; let hd = null, cap = ''; LN.forEach(l => { if (!/^\s*\|/.test(l)) { hd = null; if (l.trim()) cap = l; return; } if (/^[\s|:\-]+$/.test(l)) return; const c = split(l); if (!hd) { hd = c; return; } const lab = c.filter(z => !AMT.test(z)).join(' '); c.forEach((z, x) => { if (AMT.test(z)) out.push({ l, z, met: metCell(z, hd[x], lab, hd[0], cap) }); }); }); return out; }
  function yoyTable(text, A) { const out = [], LN = S(text).split('\n'), cellsOf = l => l.trim().replace(/^\||\|$/g, '').split('|'), AMT = /\d\s*(?:억|만|원)/, same = (v, c) => !!v && inText(nz(v), nz(c)); if (!A.length) return out;
    const named = (P, t) => { const H = P.map(p => [p, Math.max(0, ...(p.names || []).filter(w => w && t.indexOf(w) >= 0).map(w => w.length))]), m = Math.max(0, ...H.map(h => h[1])); return m ? H.filter(h => h[1] === m).map(h => h[0]) : []; };
    for (let i = 0; i < LN.length; i++) { if (!/^\s*\|/.test(LN[i])) continue; let j = i; while (j < LN.length && /^\s*\|/.test(LN[j])) j++; const hd = cellsOf(LN[i]), B = []; for (let k = i + 1; k < j; k++) if (!/^[\s|:\-]+$/.test(LN[k])) B.push({ l: LN[k], c: cellsOf(LN[k]) });
      const cap = LN.slice(0, i).filter(z => z.trim() && !/^\s*\|/.test(z)).slice(-1)[0] || '', solo = new Set(A.map(p => p.src || '')).size < 2, G = [];
      B.forEach((r, y) => { const lab = r.c.filter((z, x) => !AMT.test(z) && !/%/.test(z) && !whenOf(hd[x])).join(' '); r.c.forEach((z, x) => { const w = whenOf(hd[x]) || (/대비|변화|변동|차이|증감|등락/.test(hd[x]) ? '' : whenOf(lab)); if (!w || !AMT.test(z)) return; let P = named(A, lab + ' ' + hd[x]), sure = P.length > 0; if (!sure) { P = named(A, cap); sure = P.length > 0 && new Set(P.map(p => p.src || '')).size === 1; } if (!sure) P = A;
        /* 칸이 말하는 지표(총액·3.3㎡당)의 값인지: 다른 지표의 값뿐이면 그 줄을 잡음(거래가 칸에 3.3㎡당 값을 쓴 것) */
        const mt = metCell(z, hd[x], lab, hd[0], cap), PM = P.filter(p => !metNo(mt, metOfT(p.k))), has = p => same(p.ago, z) || same(p.now, z); if (mt && PM.length < P.length) { const X = P.filter(has); if (X.length && !X.some(p => PM.indexOf(p) >= 0)) { const q = PM.find(p => p.src === X[0].src); out.push(Object.assign({ t: 'trend', s: r.l }, q ? { pair: q } : { t: 'label', why: `표의 값이 ${X[0].k}인데 다른 지표로 적었어요` })); return; } if (PM.length) P = PM; }
        G.push({ y, x, z, w, P, sure: sure || solo, byRow: !!whenOf(hd[x]) }); }); });
      const done = new Set(), sameP0 = (p, q) => p.length === q.length && p.every(z => q.indexOf(z) >= 0), mate = g => G.filter(h => h.w !== g.w && h.byRow === g.byRow && !done.has(h) && sameP0(h.P, g.P) && (g.byRow ? h.y === g.y : h.x === g.x)).sort((p, q) => Math.abs(p.x - g.x) + Math.abs(p.y - g.y) - Math.abs(q.x - g.x) - Math.abs(q.y - g.y))[0];
      G.forEach(g => { if (done.has(g)) return; const op = g.w === 'ago' ? 'now' : 'ago', h = mate(g), flip = g.P.filter(p => nz(p.ago) !== nz(p.now) && same(p[op], g.z)); if (g.P.some(p => same(p[g.w], g.z)) && !(h && !h.P.some(p => same(p[h.w], h.z) && same(p[g.w], g.z)) && flip.some(p => same(p[g.w], h.z)))) return;
        const both = h && flip.find(p => same(p[g.w], h.z)); if (both) { done.add(g); done.add(h); out.push({ t: 'swap', s: B[g.y].l, s2: B[h.y].l, a: g.x, n: h.x, pair: both }); return; }
        if (!g.sure) return; if (flip.length) { out.push({ t: 'trend', s: B[g.y].l, pair: flip[0] }); return; }
        const far = A.find(p => g.P.indexOf(p) < 0 && same(p[g.w], g.z)); if (far) out.push({ t: 'trend', s: B[g.y].l, pair: g.P.find(p => p.k === far.k) || g.P[0] }); });
      /* 오름·내림 칸: 그 줄의 두 값과 반대 방향이거나 비율이 다름 */
      B.forEach((r, y) => { const gs = G.filter(g => g.y === y && g.byRow), Q = A.filter(p => gs.some(g => g.w === 'ago' && g.P.indexOf(p) >= 0 && same(p.ago, g.z)) && gs.some(g => g.w === 'now' && g.P.indexOf(p) >= 0 && same(p.now, g.z))); if (Q.length) r.c.forEach((z, x) => { if (AMT.test(z) || !/대비|변화|변동|차이|증감|등락|률|방향|비교/.test(hd[x] || '')) return; const m = /([+\-−–▲△▼▽]?)\s*([\d.]+)\s*%/.exec(z), dn = TDN.test(z) || /[▼▽]/.test(z) || (m && /[\-−–]/.test(m[1])), up = TUP.test(z) || /[▲△]/.test(z) || (m && m[1] === '+'); if (!m && up === dn) return; if (!Q.some(p => (up === dn || p.pct * (up ? 1 : -1) > 0) && (!m || Math.abs(Math.abs(p.pct) - +m[2]) <= 0.6))) out.push({ t: 'trend', s: r.l, pair: Q[0] }); }); });
      i = j; }
    return out; }
  function trendBad(text, pairs0) { const srcs = [...new Set((pairs0 || []).map(p => p.src || ''))]; if (srcs.length > 1) pairs0 = pairs0.map(p => (p.who || !(p.place || (p.names || [])[0]) ? p : Object.assign({}, p, { who: p.place || p.names[0] })));   /* 여러 곳이면 고쳐 쓰는 문장에 곳 이름 */ /* 여러 곳을 조회했으면 그 문장이 말한 곳의 값으로만. 어느 곳인지 모르면 방향·비율 셈만 봄 */ const pick = s => (srcs.length < 2 ? pairs0 || [] : (L => (new Set(L.map(p => p.src)).size === 1 ? L : []))((pairs0 || []).filter(p => (p.names || []).some(w => s.indexOf(w) >= 0)))); let P = pairs0 || []; const out = [], put = (s, t, x) => { if (!out.some(z => z.s === s && !(t === 'swap' && z.t === 'swap'))) out.push(Object.assign({ t, s }, x || {})); }, eq = (a, b) => nz(a) === nz(b), find = (a, b) => P.find(p => eq(p.ago, a) && eq(p.now, b)) || (!P.length && !(pairs0 || []).some(p => eq(p.ago, b) && eq(p.now, a)) ? (pairs0 || []).find(p => eq(p.ago, a) && eq(p.now, b)) : undefined);
    sentsOf(text).forEach(s0 => { const s = s0.replace(/\*\*/g, ''); P = pick(s); let any = 0; { const PP = P.length ? P : pairs0 || [], QA = [], MA = metAmts(s); let wrong = null; for (const [v, mt] of MA) { if (!mt) continue; const X = PP.filter(p => eq(p.ago, v) || eq(p.now, v)); if (X.length && X.every(p => metNo(mt, metOfT(p.k)))) wrong = wrong || [v, X[0]]; if (X.length) { const q = PP.find(p => p.src === X[0].src && !metNo(mt, metOfT(p.k))); if (q && QA.indexOf(q) < 0) QA.push(q); } }
      if (wrong) { put(s0, QA.length ? 'trend' : 'label', QA.length ? { pair: QA[0], pairs: QA, why2: `'${wrong[0]}'은(는) ${wrong[1].k}인데 다른 지표로 적었어요` } : { why: `'${wrong[0]}'은(는) ${wrong[1].k}인데 다른 지표로 적었어요` }); return; } } for (const m of s.matchAll(new RegExp(W1 + '(?:\\([^)]*\\))?\\s*(?:에서|→|->)\\s*(?:[^\\d.!?]{0,20})' + W1 + '(?:\\([^)]*\\))?\\s*(?:으로|로)?([^.!?]{0,40})', 'g'))) { any = 1; const a = manOf(m[1]), b = manOf(m[2]), w = m[3], u = w.search(TUP), d = w.search(TDN), dir = u >= 0 && (d < 0 || u < d) ? 1 : d >= 0 ? -1 : 0, pc = /([\d.]+)\s*%/.exec(w);
        if ((dir && (b - a) * dir <= 0) || (pc && dir && a && Math.abs(Math.abs(b / a - 1) * 100 - +pc[1]) > 0.6) || find(m[2], m[1])) { const p = find(m[2], m[1]) || find(m[1], m[2]); put(s0, 'trend', { pair: p }); } }
      /* '1년 전 7억 6,850만 원'처럼 값의 때가 바뀜 */
      if (!any && P.length) for (const c of s.split(/(?<!\d),\s*|(?<=(?:이고|이며|인데|지만|였고|했고))\s+|\s*→\s*/)) { const g = /1년\s*전|지난해|작년/.test(c), n = /최근|현재|지금|올해/.test(c) && !g; if (g === n) continue; const p = P.find(z => !eq(z.now, z.ago) && inText(nz(g ? z.now : z.ago), nz(c)) && !inText(nz(g ? z.ago : z.now), nz(c))); if (p) { put(s0, 'trend', { pair: p }); return; } }
      if (!any && !P.length && srcs.length > 1 && /(1년\s*전|지난해|작년)/.test(s)) s.split(/,\s*|(?<=[가-힣](?:고|며|지만|는데|은데|반면))\s+/).forEach(c => { const L = pick(c), q = L.find(z => /3\.3/.test(z.k) === /(?<!\d)3\.3(?!\d)|평당/.test(c)), u = c.search(TUP), d = c.search(TDN); if (q && (u >= 0) !== (d >= 0) && q.pct * (u >= 0 ? 1 : -1) < 0 && !/않/.test(c)) put(s0, 'trend', { pair: q }); });
      if (any || !P.length || !/(1년\s*전|지난해|작년)/.test(s)) return; const k = /(?<!\d)3\.3(?!\d)|평당/.test(s) ? 1 : 0, p = P.find(z => /3\.3/.test(z.k) === !!k), u = s.search(TUP.source.replace(')', '|높았|높습|높아요|높은)')), d = s.search(TDN.source.replace(')', '|낮았|낮습|낮아요|낮은)')); if (p && (u >= 0) !== (d >= 0) && p.pct * (u >= 0 ? 1 : -1) < 0 && !/않/.test(s)) put(s0, 'trend', { pair: p }); });
    yoyTable(text, pairs0 || []).forEach(o => put(o.s, o.t, o));
    return out; }
  const sayPair = p => `${p.who ? p.who + ' ' : ''}${p.k}${josa(p.k, '은', '는')} 1년 전 같은 기간 ${p.ago}에서 최근 ${p.now}으로 ${p.pct ? `${Math.abs(p.pct)}% ${p.pct > 0 ? '올랐어요' : '내렸어요'}` : '같아요'}.`.replace('원으로 같아요', '원으로 같아요');
  /** 조건을 건 조회의 '거래 없음'을 조건 없이 말한 문장 · N = [{ place, names, say }] */
  const noneBad = (text, N) => (N || []).length ? sentsOf(text).filter(s => /(거래|신고|매매|실거래)[^.!?]{0,14}(없|0\s*건)/.test(s) && !/(뜻은?\s*아니|억|만\s*원|가격|금액|예산|조건|면적|㎡|\d\s*평)/.test(s)).map(s => ({ t: 'zero', s, N: N.find(n => n.names.some(w => s.indexOf(w) >= 0)) || (N.length === 1 ? N[0] : null) })).filter(z => z.N) : [];
  /* ---------- 숫자에 붙인 이름(기간·기준·면적·'최근 계약')이 그 값의 것인지 — 값으로 찾아 대조(1/2 실제 AI: 단지 1년 79건을 '같은 기간(3개월)' · 공급 단가를 '전용' · 전체 면적 값을 '59㎡대 기준' · 1개월 가운데값을 '최근 계약은') ---------- */
  const AMTG = /(?:\d+\s*억(?:\s*[\d,]+\s*만)?|[\d,]+\s*만)\s*원|[\d,]+\s*건/g, moIn = s => [...new Set([...S(s).matchAll(/(?:최근\s*|\()(\d+)\s*(년|개월)(?!\s*전)/g)].map(m => +m[1] * (m[2] === '년' ? 12 : 1)))], HASAREA = a => ['area', 'area_min', 'area_max', 'area_over', 'area_under', 'py', 'pyeong', 'py_min', 'py_max'].some(k => (a || {})[k] != null);
  /** 표의 값 → [{ v, k 기준, per 개월, kind stat|danji|deal }] */
  const d8 = v => { const m = /(\d{4})[.\-](\d{2})[.\-](\d{2})/.exec(S(v)); return m ? m[1] + m[2] + m[3] : ''; }, spanD = v => { const m = /(\d{4})\.(\d{2})\.(\d{2})\s*[~∼]\s*(?:(\d{4})\.)?(\d{2})\.(\d{2})/.exec(S(v)); return m ? [m[1] + m[2] + m[3], (m[4] || m[1]) + m[5] + m[6]] : null; };
  function factsIn(results) { const F = []; let cur = null, span = null, extra = null; const put = (v, k, per, kind) => { const s = nz(v); if (/\d/.test(s)) F.push(Object.assign({ v: s, k, per, kind, span, x: cur }, extra || {})); };
    (results || []).filter(x => x && x.r && x.r.ok && x.r.value && Array.isArray(x.r.value.last)).forEach(x => { cur = x; x.r.value.last.forEach(z => { if (z && z.amt && d8(z.date)) { span = [d8(z.date), d8(z.date)]; const e = Math.floor(z.amt / 1e4), q = z.amt % 1e4; put(`${e ? e + '억' : ''}${q ? q + '만' : ''}원`, '매매가', 0, 'deal'); } }); }); span = null;
    (results || []).filter(x => x && x.r && x.r.ok && !x.r.dup).forEach(x => (x.r.tradeTables || []).forEach(g => { cur = x; span = null; extra = null; if (!g || !Array.isArray(g.rows)) return; const H = g.head || [];
      if (Array.isArray(g.months)) g.rows.forEach(R => { span = spanD(S(R[0])); const per = moOf(S(R[0])); R.forEach((c, i) => { if (!i) return; const k = nmOf(H[i]); S(c).split('\n').forEach((z, j) => (z.match(AMTG) || []).forEach(a => put(a, j ? k + (/갱신 포함/.test(z) ? '(갱신 포함)' : '') : k, per, 'stat'))); }); });
      else if (/단지별/.test(S(g.cap))) g.rows.forEach(R => { (S(R[1]).match(AMTG) || []).forEach(a => (span = (d => (d ? [d, d] : null))(d8(R[1])), put(a, '매매가', 0, 'deal'))); span = spanD(S(g.cap)); (S(R[2]).match(AMTG) || []).forEach(a => put(a, '매매가', 12, 'danji')); });
      else if (/최근 계약|거래/.test(S(g.cap))) g.rows.forEach(R => { const d = d8(R[0]), w = S(R[H.findIndex(z => /^월세/.test(S(z)))] || ''); span = d ? [d, d] : null; extra = { direct: /직거래/.test(S(R[R.length - 1])) ? 1 : /중개/.test(S(R[R.length - 1])) ? 0 : null, wolse: /\d+만/.test(nz(w)) }; R.forEach((c, i) => (S(c).match(AMTG) || []).forEach(a => put(a, nmOf(H[i]), 0, 'deal'))); }); })); return F; }
  /** 값의 지목: 땅 조회에 지목을 넣지 않았으면 '모든 지목' */
  const jimokOf = f => { const a = (f.x && f.x.args) || {}; return a.kind === 'land' && f.x.tool === 'area_trades' ? S(a.jimok || '모든 지목') : ''; }, JIM = [['대', /(?:^|[\s'‘’"“(·])대(?:지)?(?=[\s'’"”)·,의]|$)|건축용\s*땅/], ['임야', /임야/], ['전', /(?:^|[\s'‘"“(])전(?=['’"”)])|(?:^|\s)밭/], ['답', /(?:^|[\s'‘"“(])답(?=['’"”)])|(?:^|\s)논(?=\s)/]];
  function labelBad(text, results, before) { const F = factsIn((before || []).concat(results || [])), out = [], AT = (results || []).filter(x => x && x.r && x.r.ok && x.tool === 'area_trades'), put = (s, why) => { if (!out.some(z => z.s === s)) out.push({ t: 'label', s, why }); };
    /* 가운데값·금액 자리에 건수 */
    sentsOf(text).forEach(s => { if (/(가운데값|중간값|보증금|거래가|매매가)(은|는|이)\s*[\d,]+\s*건(이|입|으로)/.test(s.replace(/\*\*/g, '').replace(/\([^)]*\)/g, ''))) put(s, '가운데값 자리에 건수를 썼어요 — 금액을 쓰세요'); });
    if (F.length) clausesOf(text).forEach(o => { if (/^\s*\|/.test(o.c)) { const J = JIM.filter(z => z[1].test(o.c.split('|')[1] || '')); if (J.length === 1) (o.c.match(AMTG) || []).map(nz).forEach(a => { const L = F.filter(f => f.v === a && jimokOf(f)); if (L.length && L.every(f => jimokOf(f) !== J[0][0])) put(o.s, `'${a}'은(는) ${jimokOf(L[0])} 값인데 지목 '${J[0][0]}' 값으로 썼어요`); }); return; } const c = o.c.replace(/\*\*/g, ''), A = (c.match(AMTG) || []).map(nz), M = moIn(c).length ? moIn(c) : moIn(o.s); let said = M.length === 1 ? M[0] : 0; if (/1년\s*전|지난해|작년/.test(c)) said = 0;
      const sp = spanD(c), J = JIM.filter(z => z[1].test(c)), sups = /(가장|제일)\s*(낮|싸|싼|저렴)/.test(c) ? 1 : 0;
      A.forEach(a => { const L = F.filter(f => f.v === a); if (!L.length) return;
        /* 값과 날짜·기간은 한 묶음: 그 값이 나온 계약일·기간과 다른 기간을 붙이지 못함 */
        if (sp && L.every(f => f.span && (f.span[1] < sp[0] || f.span[0] > sp[1]))) { const q = L[0].span, dd = z => `${z.slice(0, 4)}.${z.slice(4, 6)}.${z.slice(6, 8)}`; put(o.s, `'${a}'은(는) ${q[0] === q[1] ? dd(q[0]) + ' 계약' : `${dd(q[0])}~${dd(q[1])} 계약`} 값인데 다른 기간(${dd(sp[0])}~${dd(sp[1])})을 붙였어요`); }
        /* 값의 지목과 글의 지목 */
        if (J.length === 1 && L.every(f => jimokOf(f) && jimokOf(f) !== J[0][0])) put(o.s, `'${a}'은(는) ${jimokOf(L[0])} 값인데 지목 '${J[0][0]}' 값으로 썼어요 — jimok '${J[0][0]}' 을 넣어 다시 조회하세요`);
        if (L.every(f => f.direct === 0) && /직거래/.test(c) && !/(아니|제외|빼)/.test(c)) put(o.s, `'${a}' 거래는 중개거래인데 직거래라고 썼어요`);
        if (/원$/.test(a) && L.every(f => f.kind === 'deal' && f.wolse) && /전세/.test(c) && !/월세/.test(c)) put(o.s, `'${a}' 계약은 월세인데 전세 사례로 썼어요`);
        if (sups && /원$/.test(a) && !/가운데값|중간값/.test(c)) { const v = manOf(a), K = L[0], low = F.filter(f => f.kind === K.kind && f.k === K.k && /원$/.test(f.v) && manOf(f.v) > 0 && manOf(f.v) < v); if (low.length && !/(평|㎡|아파트만|중에서는)/.test(c)) put(o.s, `가장 낮은 값이 아니에요 — 본 값 가운데 ${low.sort((p, q) => manOf(p.v) - manOf(q.v))[0].v}이 더 낮아요`); }
        if (said && L.every(f => f.per && f.per !== said)) put(o.s, `'${a}'은(는) 최근 ${L[0].per % 12 ? L[0].per + '개월' : L[0].per / 12 + '년'} 값인데 최근 ${said % 12 ? said + '개월' : said / 12 + '년'} 값으로 썼어요`);
        if (/(?<!\d)3\.3(?!\d)|평당/.test(c) && /원$/.test(a)) { const ex = /전용/.test(c), su = /공급|평형/.test(c); if (ex !== su && L.every(f => f.k === (ex ? '공급 3.3㎡당 가격' : '전용 3.3㎡당 가격'))) put(o.s, `'${a}'은(는) ${ex ? '평형(공급)' : '전용'} 기준 3.3㎡당 값인데 ${ex ? '전용' : '공급'} 기준으로 썼어요`); }
        if (/원$/.test(a) && /(가장\s*최근|마지막|최근)\s*(계약|거래)(?:은|는|이|가|액은)\s/.test(c) && !/가운데값|중간값|건/.test(nz(c).slice(0, nz(c).indexOf(a) + a.length)) && L.every(f => f.kind !== 'deal')) put(o.s, `'${a}'은(는) 여러 거래의 가운데값인데 최근 계약 한 건의 값처럼 썼어요`); }); });
    /* 총액(거래가)과 3.3㎡당 값을 서로 바꿔 씀 — 표의 칸과 문장 모두 */
    { const swapM = (l, met, z) => (S(z).replace(/\*\*/g, '').match(AMTG) || []).map(nz).filter(a => /원$/.test(a)).forEach(a => { const L = F.filter(f => f.v === a && metOfT(f.k)); if (L.length && L.every(f => metNo(met, metOfT(f.k)))) put(l, `'${a}'은(는) ${L[0].k} 값인데 ${met.u ? '3.3㎡당 값' : '거래가(총액)'}으로 썼어요`); }); tblCells(text).forEach(o => { if (o.met) swapM(o.l, o.met, o.z); }); clausesOf(text).forEach(o => { if (!/^\s*\|/.test(o.c)) { metAmts(o.c).forEach(([v, mt]) => { if (mt) swapM(o.s, mt, v); }); } }); }
    /* 면적을 걸지 않은 값을 'N㎡대 기준'이라고 함 */
    if (AT.length && AT.every(x => !HASAREA(x.args))) sentsOf(text).forEach(s => { if (/(?:전용\s*|공급\s*)?\d+\s*(?:㎡|평)\s*(?:형|대|형대)?\s*(?:아파트\s*)?(?:기준|만\s*놓고|끼리)/.test(s) && !/(아니|않|못|전체)/.test(s)) put(s, '이번 조회는 면적을 거르지 않은 전체 값이에요 — 면적 기준이라고 쓰려면 area 를 넣어 다시 조회하세요'); });
    /* 전세가율 = 전세 ÷ 매매: 한 문단에 세 값이 하나씩이면 셈이 맞는지 */
    S(text).split(/\n\s*\n/).filter(p => !/^\s*\|/.test(p)).forEach(p => { const q = p.replace(/\*\*/g, ''), R = [...q.matchAll(/전세가?율[^\d.]{0,12}([\d.]+)\s*%/g)], sa = [...q.matchAll(/매매[^.!?]{0,40}?((?:\d+\s*억(?:\s*[\d,]+\s*만)?|[\d,]+\s*만)\s*원)/g)], j = [...q.matchAll(/전세(?!가?율)[^.!?]{0,40}?((?:\d+\s*억(?:\s*[\d,]+\s*만)?|[\d,]+\s*만)\s*원)/g)]; if (R.length !== 1 || sa.length !== 1 || j.length !== 1) return; const a = manOf(sa[0][1]), b = manOf(j[0][1]), v = b / a * 100; if (a > 0 && b > 0 && Math.abs(v - +R[0][1]) > 1) { const sx = (results || []).map(x => x && x.r && x.r.ok && x.r.value && x.r.value.jeonseRatio && x.r.value.jeonseRatio.say).filter(Boolean)[0]; const s = sentsOf(p).find(z => z.replace(/\*\*/g, '').indexOf(R[0][0]) >= 0); if (s) out.push({ t: 'ratio', s, why: `전세가율 ${R[0][1]}%는 함께 쓴 전세 ${j[0][1]} ÷ 매매 ${sa[0][1]}(${Math.round(v * 10) / 10}%)와 맞지 않아요`, line: sx || '' }); } });
    return out; }
  /* ---------- 값이 실제로 센 범위(지역·면적·지목)와 글의 이름표를 맞추는 한 곳(1/2 실제 AI: 84㎡대 307건을 '민락동 전체' · 34평 값을 '전체 면적' · 대만 센 값을 '전체 지목' · 서구 값을 '치평동' 값) ---------- */
  const scopeOf = x => { const a = (x && x.args) || {}, g = statOf(x) || ((x.r || {}).tradeTables || [])[0] || {}, cap = S(g.cap), dg = S(a.dong).trim(), one = dg && dg.indexOf(',') < 0, st = z => z.replace(/(동|읍|면|리|가)$/, '');
    const m = /(?:전용|공급|연면적|대지)?\s*[\d.,]+(?:\s*[~∼]\s*[\d.,]+)?\s*(?:㎡|평형|평)(?:대|형)?(?:\s*(?:이상|이하|미만|초과))?(?:\([^)]*\))?/.exec(cap); return { cap, area: S((g.area_band || {}).label) || (m ? m[0].trim() : ''), jimok: a.kind === 'land' ? S(a.jimok) : '', wide: !!one && !!cap && cap.indexOf(st(dg)) < 0 && !/전체/.test(dg), dong: one ? dg : '', region: last(a.region) }; };
  const AREAW = /\d\s*(?:㎡|평|제곱)|국민\s*평형|면적/, JIMW = /지목|대지|건축용|집\s*지을|['‘’"“(]\s*(?:대|전|답|임야)\s*['’"”)(]|임야|밭|논(?=\s|[은이을])|잡종지/;
  function scopeBad(text, results, before, o) { const out = [], X = (results || []).filter(x => x && !x.auto && !x.fill && x.tool === 'area_trades' && x.r && x.r.ok && !x.r.dup && (x.r.tradeTables || []).length), SC = new Map(X.map(x => [x, scopeOf(x)])); if (!X.length) return out; const F = factsIn(X), put = (s, why, x) => { if (!out.some(z => z.s === s)) out.push({ t: 'scope', s, why, line: sumLine(x) }); };
    sentsOf(text).forEach(s0 => { const s = s0.replace(/\*\*/g, ''), A = (s.match(AMTG) || []).map(nz), HIT = A.map(a => [...new Set(F.filter(f => f.v === a).map(f => f.x))]).filter(L => L.length), W = HIT.length ? HIT.reduce((p, q) => { const z = p.filter(x => q.indexOf(x) >= 0); return z.length ? z : p; }) : /(이번|이)\s*(결과|조회|자료|값|표)/.test(s) ? X : []; if (!W.length) return; const all = f => W.every(x => f(SC.get(x))), c0 = SC.get(W[0]);
      if (all(c => c.area)) { const wh = /(?:전체|모든)\s*(?:면적|평형)|면적을?\s*(?:가리지|구분하지|나누지)\s*않|평형?만?\s*(?:따로\s*)?(?:구분한|나눈)\s*(?:값|자료)[이가은는]?\s*아니/.test(s), pw = HIT.length && !AREAW.test(s) && [c0.dong, c0.region].filter(Boolean).some(w => new RegExp(w + '\\s*(?:아파트|빌라|오피스텔)?\\s*(?:전체|전역)').test(s)); if (wh || pw) return put(s0, `이 값은 전체가 아니라 ${c0.area}만 센 값이에요 — 그렇게 쓰세요`, W[0]); }
      if (all(c => c.jimok) && /(?:전체|모든)\s*지목|지목을?\s*(?:모두\s*|전부\s*)?합친|지목\s*전체/.test(s) && !/(아니|않)/.test(s)) return put(s0, `이 값은 모든 지목이 아니라 지목 '${c0.jimok}'만 센 값이에요 — 그렇게 쓰세요`, W[0]);
      if (HIT.length && all(c => c.wide) && s.indexOf(c0.dong) >= 0 && !/(전체|대신|넓혀|넓힌|포함한)/.test(s)) return put(s0, `이 값은 '${c0.dong}' 값이 아니라 ${c0.cap.split(' ·')[0].trim()} 전체 값이에요 — '${c0.dong}' 값이라고 쓰지 마세요`, W[0]); });
    /* 이번에 새로 조회했는데 글에는 앞에서 본 값만 씀('최근에 팔린 거 보여줘'에 앞 월세 비교를 되풀이) */
    if (!(o && o.many) && !out.length) { const now = nz(JSON.stringify((results || []).filter(x => x && x.r).map(x => [x.r.value, x.r.tradeTables, x.r.tbl]))), FB = factsIn(before || []), M = sentsOf(text).map(s0 => [s0, (s0.replace(/\*\*/g, '').match(AMTG) || []).map(nz).filter(a => /원$/.test(a))]).filter(z => z[1].length); if (M.length && M.every(z => z[1].every(a => now.indexOf(a) < 0)) && M.some(z => z[1].some(a => FB.some(f => f.v === a)))) M.forEach(z => put(z[0], `이번 질문으로 새로 조회한 값(${sumLine(X[X.length - 1]).slice(0, 80)})을 쓰지 않고 앞에서 본 값만 썼어요 — 이번 값으로 답하세요`, X[X.length - 1])); }
    return out; }
  /** 거른 조건을 글이 한 번도 말하지 않았을 때 붙이는 한 줄(면적·지목) */
  function scopeSay(text, results) { const b = S(text).split('\n').filter(l => !/^\s*\|/.test(l)).join('\n'), X = (results || []).filter(x => x && !x.auto && !x.fill && x.tool === 'area_trades' && x.r && x.r.ok && !x.r.dup && (x.r.tradeTables || []).length).map(scopeOf), L = []; if (!/\d/.test(b)) return L; const ar = [...new Set(X.map(c => c.area).filter(Boolean))], jm = [...new Set(X.map(c => c.jimok).filter(Boolean))]; if (ar.length === 1 && X.every(c => c.area) && !AREAW.test(b.replace(/3\.3\s*㎡/g, ''))) L.push(`${ar[0]}만 센 값이에요.`); if (jm.length === 1 && X.every(c => c.jimok) && !JIMW.test(b)) L.push(`지목이 '${jm[0]}'${jm[0] === '대' ? '(건물을 지을 수 있는 땅)' : ''}인 땅만 센 값이에요. 다른 지목까지 보려면 말씀해 주세요.`); return L; }
  /** 조회하지 않은 거래(매매·전세·월세)를 '자료가 없다·나오지 않았다'고 한 문장 */
  function unaskedNone(text, results) { const Q = (results || []).filter(x => x && x.r && !x.r.dup && !x.auto); if (!Q.length || Q.some(x => x.tool !== 'area_trades')) return []; const D = new Set(Q.map(dealOf)); return sentsOf(text).filter(s => { const m = /(매매|전세|월세)[^.!?,]{0,12}(?:자료|값|거래|실거래)[^.!?]{0,16}(?:나오지\s*않|찾지\s*못|없었|없어|없습)/.exec(s); return m && !D.has(m[1] === '매매' ? 'sale' : 'rent') && !/(전세|월세)/.test(m[1] === '매매' ? m[0] : ''); }).map(s => ({ t: 'unasked', s, why: '조회하지 않은 거래를 자료가 없다고 썼어요 — deal 을 맞춰 먼저 조회하세요' })); }
  /** '보증금 · 월세' 한 묶음 값을 보증금 칸과 월세 칸에 똑같이 쓴 표 줄·목록을 나눠 적음(값은 그대로) */
  function splitRent(text) { const P = /^\s*((?:\d+\s*억(?:\s*[\d,]+\s*만)?|[\d,]+\s*만)\s*원)\s*·\s*(월\s*[\d,]+\s*만\s*원)\s*$/; let hd = null; const two = new Map();
    const L = S(text).split('\n').map(l => { if (!/^\s*\|/.test(l)) { hd = null; return l; } if (/^[\s|:\-]+$/.test(l)) return l; const c = l.split('|'); if (!hd) { hd = c; return l; } const i = hd.findIndex(z => /보증금/.test(z) && !/월세/.test(z)), j = hd.findIndex(z => /월세/.test(z) && !/보증금/.test(z)); if (i > 0 && j > 0 && c[i] && c[j] && nz(c[i]) === nz(c[j])) { const m = P.exec(c[i]); if (m) { c[i] = ` ${m[1]} `; c[j] = ` ${m[2]} `; return c.join('|'); } } return l; });
    return L.map((l, i) => { if (!/^\s*\|/.test(l)) return l; const c = l.split('|'), m = c[1] && /보증금|월세/.test(c[1]) && !(/보증금/.test(c[1]) && /월세/.test(c[1])) ? P.exec(c[2] || '') : null; if (!m) return l; const has = L.some((z, k) => k !== i && /^\s*\|/.test(z) && nz(z.split('|')[2]) === nz(c[2]) && /보증금/.test(z.split('|')[1]) !== /보증금/.test(c[1]) && /보증금|월세/.test(z.split('|')[1])); if (!has) return l; c[2] = ` ${/보증금/.test(c[1]) ? m[1] : m[2]} `; return c.join('|'); }).join('\n')
      .replace(/보증금( 가운데값| 중간값)?(은|는|이)?\s*((?:\d+\s*억(?:\s*[\d,]+\s*만)?|[\d,]+\s*만)\s*원)\s*·\s*(월\s*[\d,]+\s*만\s*원)([^.!?\n]{0,24}?월세( 가운데값| 중간값)?(?:은|는|이)?\s*)\3\s*·\s*\4/g, '보증금$1$2 $3$5$4'); }

  const sayBad = L => L.slice(0, 4).map(o => (o.why ? o.why : o.t === 'dir' ? `'${o.s.slice(0, 60)}'은(는) 조회한 값과 반대예요 — 계산된 비교: ${o.line}` : o.t === 'none' ? `${[...new Set(o.places)].join('·')}의 ${o.k}${josa(o.k, '을', '를')} 견준 결론은 쓸 수 없어요 — 같은 도구·같은 조건(종류·면적·기간)·말한 그 지역으로 두 곳 모두 조회한 뒤에만 견주세요${o.miss.length ? `. 아직 못 본 곳: ${[...new Set(o.miss)].join('·')}` : ''}. 다시 불러도 못 보면 무엇을 못 봤는지만 말하세요` : o.t === 'own' ? `'${o.said}'은(는) ${o.owner} 값인데 ${o.place} 값으로 썼어요` : o.t === 'zero' ? `'거래가 없다'만 쓰지 말고 건 조건을 모두 쓰세요: ${o.N.say}` : `${o.why2 || '두 기간의 앞뒤나 방향이 틀렸어요'}${o.pair ? ` — ${(o.pairs || [o.pair]).map(sayPair).join(' ')}` : ''}`)).join(' · ');
  /** 다시 쓴 뒤에도 남은 틀린 문장: 문장은 빼고, 계산된 값으로 만든 문장을 앞에. 자리만 바뀐 표 줄은 두 칸을 바로잡음 */
  function fixBad(text, L) { let b = S(text); const add = []; const MV = new Map(), cur = l => (MV.has(l) ? MV.get(l) : l); L.filter(o => o.t === 'swap').forEach(o => { const one = o.s2 == null || o.s2 === o.s, c = cur(o.s).split('|'), d = one ? c : cur(o.s2).split('|'), at = l => (/^\s*\|/.test(l) ? 1 : 0), i = o.a + at(o.s), j = o.n + at(one ? o.s : o.s2), x = c[i]; c[i] = d[j]; d[j] = x; MV.set(o.s, c.join('|')); if (!one) MV.set(o.s2, d.join('|')); }); b = b.split('\n').map(cur).join('\n');
    L.forEach(o => { if (o.t === 'swap') return; o = MV.has(o.s) ? Object.assign({}, o, { s: cur(o.s) }) : o;
      b = b.split('\n').map(l => (l === o.s ? null : l.indexOf(o.s) >= 0 ? l.split(o.s).join('').replace(/ {2,}/g, ' ').trimEnd() : l)).filter(l => l !== null).join('\n');
      if (o.t === 'dir' || o.t === 'ratio' || o.t === 'scope') { if (o.line) add.push(o.line); } else if (o.why) { /* 이름이 틀린 문장은 빼기만 */ } else if (o.t === 'none') add.push(`${[...new Set(o.places)].join('·')}의 ${o.k}${josa(o.k, '은', '는')} ${o.miss.length ? `${[...new Set(o.miss)].join('·')} 자료를 같은 조건으로 확인하지 못해` : '같은 조건으로 함께 확인하지 못해'} 어디가 더 높은지 말씀드리지 않았어요.`); else if (o.t === 'zero') add.push(o.N.say); else if (o.pair) (o.pairs || [o.pair]).forEach(p => add.push(sayPair(p))); });
    b = b.replace(/(^|\n)[ \t]*\|[^\n]*\n[ \t]*\|[\s:|\-]+\|?[ \t]*(?=\n(?![ \t]*\|)|$)/g, '$1');   // 줄이 모두 빠진 표는 머리만 남기지 않음
    return [[...new Set(add)].filter(x => b.indexOf(x) < 0).join(' '), b.replace(/\n{3,}/g, '\n\n').trim()].filter(Boolean).join('\n\n'); }

  const API = { sumLine, hasOnly, pick, idOf, failedQueries, misattributed, sayMis, fixMis, mixedSums, sayMix, dropMix, noteOf, points, compares, sayCmp, sameP, pointOf, cmpBad, trendBad, sayPair, noneBad, labelBad, unaskedNone, scopeOf, scopeBad, scopeSay, splitRent, sayBad, fixBad };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_ATABLES = API;
})(typeof window !== 'undefined' ? window : globalThis);
