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
  const AVG = /(월|주|하루)\s*평균|평균\s*(약\s*)?\d+\s*건/;   // '월평균 약 1건' — 계산한 평균이라 다른 기간 줄의 건수와 견주지 않음
  function crossRows(text, results) {
    const AP = mod('JDJ_APERIOD', './asst-period.js'), AQ = mod('JDJ_AREQ', './asst-req.js'), Q = queriesOf(results).filter(isAT), out = []; if (!Q.some(x => x.r.ok)) return out;
    const extra = nz(JSON.stringify((results || []).filter(x => x && x.r && x.r.ok && !isAT(x)).map(x => x.r.value))), put = (o, v, lab, none) => { if (!out.some(z => z.s === o.s)) out.push({ s: o.s, said: v, kinds: o.kinds, lab, none, cross: 1 }); };
    attribute(text, Q).forEach(o => { if (/^\s*\|/.test(o.c)) return; const ok = o.fit.filter(x => x.r.ok && statOf(x)); if (!ok.length) return;
      const rows = [].concat(...ok.map(x => statOf(x).rows.map(r => ({ x, mo: moOf(S(r[0]).split('\n')[0]), v: rowVals(r) }))));
      const judge = (mine, lab, none) => { const own = [].concat(...rows.filter(mine).map(r => r.v)); rows.filter(r => !mine(r)).forEach(r => r.v.forEach(v => { if (/건$/.test(v) && AVG.test(o.c)) return; if (inText(v, o.B) && own.indexOf(v) < 0 && !inText(v, extra)) put(o, v, lab, none); })); };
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
    const out = []; for (const m of S(text).matchAll(/(?<![\d.])(\d[\d,]*)\s*건/g)) { const n = +m[1].replace(/,/g, ''); if (/^\s*(?:이|가|은|는)?\s*(?:아니|아닌|아닙|이상|이하|미만|초과|넘)/.test(S(text).slice(m.index + m[0].length))) continue;   /* 부정·부등식의 숫자와 소수('0.03건')는 합계 주장이 아님 — 아래 wrongRows 가 따로 대조 */
      if ((/^\s*(더|덜|차이|늘|줄|많|적|가량\s*[많적])/.test(S(text).slice(m.index + m[0].length)) || /(차이|격차|차)\s*(는|은|가|이)?\s*(약\s*)?$/.test(S(text).slice(0, m.index))) && [...own].some(q => own.has(q + n))) continue;   /* 두 조회 건수의 차이('3건 많아요')는 합계가 아님 */
      if (!own.has(n) && bad.has(n) && !out.some(o => o.n === n)) out.push({ n, said: m[0], parts: bad.get(n) }); }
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
  /** 표의 한 줄을 그대로 한 문장으로: 열 이름(전세 보증금 중간값(신규 계약) 등)과 칸의 작은 줄(1건 기준·갱신 포함 참고·○월 ○일부터 센 값·공개 목록 한도)을 하나도 버리지 않음 — 정의와 범위가 바뀌지 않게(12/29 ChatGPT #943 B) */
  function rowLine(g, r) { if (!g || !r) return ''; const h = (g.head || []).map(S), lab = S(r[0]).split('\n'), place = S(g.cap).replace(/\s*기간별.*$/, '').replace(/\s+·\s+/g, ' ').trim();
    const cellSay = i => { const p = S(r[i]).split('\n').map(z => z.trim()).filter(Boolean); return p.length && p[0] !== '-' ? `${h[i] || ''} ${p[0]}${p.length > 1 ? `(${p.slice(1).join(' · ')})` : ''}`.trim() : ''; };
    const L = [1, 2].concat(/월세/.test(h[3] || '') ? [3] : []).map(cellSay).filter(Boolean); return L.length ? `${place} ${lab[0].trim()}${lab[1] ? `(${lab.slice(1).join(' ').trim()})` : ''} 자료예요: ${L.join(', ')}.` : ''; }
  const rowsMo = g => g.rows.map((r, i) => ({ r, mo: Array.isArray(g.months) && g.months.length === g.rows.length ? g.months[i] : moOf(S(r[0]).split('\n')[0]) }));
  /** 조회 하나의 요약 문장 — mo 를 주면 그 기간 줄만(없으면 빈 글 — 다른 기간 줄로 대신하지 않음), 안 주면 부른 기간의 줄 */
  function sumLine(x, mo) { const g = statOf(x); if (!g) return ''; const own = m => (rowsMo(g).find(z => z.mo === m) || {}).r; const a = x.args || {}, ex = [a.jimok && `지목 ${a.jimok}`, a.use && `용도 ${a.use}`].filter(Boolean).join(' · '), l = mo ? rowLine(g, own(mo)) : rowLine(g, own(+a.months) || g.rows[0]); return l && ex ? `[${ex}] ${l}` : l; }   // '공장·창고'처럼 제목에 두 용도가 다 있어도 어느 쪽인지 언제나 밝힘
  /** 사용자가 원한 기간(want, 개월들)과 답 문장을 '표의 실제 줄'로 대조(12/29 ChatGPT #943 C·#944) → 바꿀 문장들
      값이 같은지가 아니라 문장이 말한 기간 이름으로 먼저 가름(두 기간의 건수가 우연히 같아도, 0건이어도 가려냄):
      · 이름 없음 = 물어본 기간의 말 → 그 줄 값이 아니면 바꿈 · 다른 기간 이름 → 그 기간 줄 값이 맞고, 물어본 기간 값을 말한 문장이 따로 있을 때만 그대로 */
  /* 한 문장에 기간이 둘 이상이면 '어느 기간의 값인지'를 놓인 차례로 짝지음(12/29 ChatGPT #944 — 3개월 2건·6개월 5건을 '3개월 5건 및 6개월 2건'으로 뒤바꿔 씀. 값이 어느 줄엔가 있는지만 보면 못 가려냄).
     '기간들 → 값들' 묶음마다 기간이 하나면 그 줄의 값, 여럿이면 같은 단위 값이 기간 수만큼 차례대로(또는 하나가 모든 기간에 맞음). 괄호로 값이 먼저 오면('2건(최근 3개월)') 거꾸로 짝지음. 짝이 정해지지 않으면 틀린 것으로 봄 */
  function pairOk(c, hits, vals, of) {
    let B = ''; const at = []; [...S(c)].forEach((ch, i) => { if (!/[\s,*]/.test(ch)) { for (let k = 0; k < ch.length; k++) at.push(i); B += ch; } });
    const cu = []; { let i = 0; [...S(c)].forEach(ch => { cu.push(i); i += ch.length; }); }
    const V = [], hit = (i, j) => V.some(z => i < z.e && j > z.b); vals.slice().sort((x, y) => y.length - x.length).forEach(v => { let i = -1; while ((i = B.indexOf(v, i + 1)) >= 0) if (!/[\d.억만]/.test(B[i - 1] || '') && !hit(i, i + v.length)) V.push({ b: i, e: i + v.length, i: cu[at[i]], v }); });
    const T = hits.map(h => ({ i: h.i, p: h.v })).concat(V).sort((x, y) => x.i - y.i), blk = []; T.forEach(z => { const l = blk[blk.length - 1]; if (z.p) { if (l && !l.v.length) l.p.push(z.p); else blk.push({ p: [z.p], v: [] }); } else if (l) l.v.push(z.v); else blk.push({ p: [], v: [z.v] }); });
    const one = (P0, L) => { const P = P0.filter((m, i) => P0.indexOf(m) === i); if (P.length === 1) return L.every(v => of(P[0]).has(v)); const U = new Map(); L.forEach(v => { const k = /건$/.test(v) ? '건' : /%/.test(v) ? '%' : '원'; U.set(k, (U.get(k) || []).concat(v)); });
      return [...U.values()].every(A => (A.length === 1 && P.every(m => of(m).has(A[0]))) || (A.length % P.length === 0 && A.every((v, i) => of(P[i % P.length]).has(v)))); };
    if (blk[0] && !blk[0].p.length) { const last = blk[blk.length - 1]; if (!last.v.length) return blk.slice(1).every((z, i) => z.p.length === 1 && blk[i].v.every(v => of(z.p[0]).has(v)));   // 값(기간) 값(기간)
      return blk.slice(1).every(z => one(z.p, z.v)) && blk[0].v.every(v => hits.some(h => of(h.v).has(v))); }
    return blk.every(z => one(z.p, z.v)); }
  function wrongRows(text, results, want, said) {
    const AP = mod('JDJ_APERIOD', './asst-period.js'), Q = queriesOf(results).filter(x => isAT(x) && x.r.ok && statOf(x)); if (!AP || !Q.length) return []; want = want || [];
    const vals = r => r.slice(1).map(cell).filter(v => /\d/.test(v) && v.length >= 2), daysOf = r => { const m = /(\d{4})\.(\d{1,2})\.(\d{1,2})\s*~\s*(?:(\d{4})\.)?(\d{1,2})\.(\d{1,2})/.exec(S(r[0])); if (!m) return 0; const y2 = m[4] || (+m[5] < +m[2] ? +m[1] + 1 : m[1]), n = (Date.UTC(+y2, m[5] - 1, +m[6]) - Date.UTC(+m[1], m[2] - 1, +m[3])) / 864e5 + 1; return n > 0 && n < 4000 ? n : 0; },   // 표 첫 칸의 실제 기간(양 끝 포함)
    rows0 = [].concat(...Q.map((x, qi) => rowsMo(statOf(x)).map(z => ({ mo: z.mo, v: vals(z.r), q: qi, days: daysOf(z.r) })))).filter(z => z.mo);
    /* 지역·동·종류가 다른 조회를 함께 받았으면, 문장이 말한 조회의 줄하고만 대조(12/29 ChatGPT #944 7차 — '북구 6개월 8건'이 서구 줄에 있다고 통과). 조회끼리 다른 낱말만 이름표로 씀(공통인 '광주'는 뺌) */
    const KW = { apt: ['아파트'], offi: ['오피스텔'], villa: ['빌라', '연립', '다세대'], house: ['단독', '다가구', '주택'], land: ['토지', '땅'], shop: ['상가', '점포'], comm: ['상가', '점포'], factory: ['공장', '창고'] }, JM = { 대: ['대지'], 전: ['밭'], 답: ['논'] }, DW = { sale: ['매매'], rent: ['전월세', '전세', '월세'], jeonse: ['전세'], wolse: ['월세'] };
    /* 면적만 다른 조회도 이름표로(#944 10차 — '전용 59㎡와 84㎡ … 각각'): 59 → '59㎡'·'59㎡대', 범위 → '60~85㎡', 평형대 → '30평대' */
    const arTag = a => { const o = [], lo = +a.area_min || +a.area_over || 0, hi = +a.area_max || +a.area_under || 0; if (+a.area > 0) o.push(`${+a.area}㎡`); if (lo && hi) o.push(`${lo}~${hi}㎡`, `${lo}㎡~${hi}㎡`); else if (lo) o.push(`${lo}㎡이상`, `${lo}㎡초과`); else if (hi) o.push(`${hi}㎡이하`, `${hi}㎡미만`); if (+a.pyeong > 0) o.push(`${+a.pyeong}평대`); return o; };
    const tagOf = x => { const a = x.args || {}; return new Set(S(a.region).split(/\s+/).concat(S(a.dong).split(/\s+/), a.use ? [] : KW[a.kind] || [], DW[a.deal] || [], JM[S(a.jimok)] || S(a.jimok).split(/[\s,·]+/), S(a.use).split(/[\s,·]+/), arTag(a)).map(nz).filter(w => w.length >= 2)); }, TG = Q.map(tagOf), DT = TG.map(g => [...g].filter(w => !TG.every(h => h.has(w))));
    const tagsIn = B => { const o = []; [...new Set([].concat(...DT))].forEach(w => { let i = -1; while ((i = B.indexOf(w, i + 1)) >= 0) if (!(/^\d/.test(w) && /[\d.]/.test(B[i - 1] || ''))) o.push({ i, e: i + w.length, w }); }); return o.sort((x, y) => x.i - y.i); };
    /** 낱말들이 가리키는 조회 번호들(가장 많이 맞는 조회) — 없으면 null */
    const pickQ = W => { if (!W.length) return null; const n = DT.map(g => W.filter(w => g.indexOf(w) >= 0).length), mx = Math.max(...n); return mx ? new Set(n.map((k, i) => (k === mx ? i : -1)).filter(i => i >= 0)) : null; };
    let SEL = null; const rows = { filter: f => rows0.filter(z => (!SEL || SEL.has(z.q)) && f(z)), map: f => rows0.filter(z => !SEL || SEL.has(z.q)).map(f) }, of = f => new Set([].concat(...rows.filter(f).map(z => z.v)));
    const all = [...of(() => true)], wv = of(z => want.indexOf(z.mo) >= 0), byMo = m => of(z => z.mo === m), on = wv.size > 0;
    const extra = nz(JSON.stringify((results || []).filter(x => x && x.r && x.r.ok && !isAT(x)).map(x => x.r.value))), P = S(text).split(/(?<=[.!?。])\s+|\n+/).filter(z => z.trim() && !/^\s*\|/.test(z));
    /* 표에 있는 건수와 그 차이·합이 아니고, 다른 자료·앞 대화에도 없는 'N건' — 기간 이름을 달고 쓴 문장만(평균·비율 계산은 제외) */
    /* 실거래 조회는 표의 칸만 읽음 — AI 에게 주는 안내글(lead)의 '0건이면 …'이나 날짜와 건수가 붙은 '12.28 2건'(282건)을 표의 값으로 세던 것 */
    const cellsOf = x => [].concat(...((x.r.tradeTables || []).concat(statOf(x) || [])).map(g => (g.rows || []).map(r => (Array.isArray(r) ? r : [r]).map(z => nz(z)).join('|')))).join('|');
    const src = (results || []).map(x => !x || !x.r ? '' : isAT(x) && x.r.ok ? cellsOf(x) + '|' + nz(JSON.stringify(Object.assign({}, x.r.value, { lead: '', rows: '' }))) : nz(JSON.stringify([x.r.value, x.r.tradeTables]))).join('|') + '|' + nz(said), cn = [...new Set((src.match(/\d+(?=건)/g) || []).map(Number))].slice(0, 80);
    /* 문장의 'N건'마다 무엇을 주장하는지 먼저 가른 뒤 표의 줄로 계산해 맞을 때만 통과(12/29 ChatGPT #944 6차 — 문구를 하나씩 막지 않고 주장 종류별로):
       평균(월·하루) → 그 기간 건수 ÷ 개월 · 차이(더 많아요·적어요·차이) → 말한 두 기간 건수의 차, 어느 쪽이 기준인지(보다·대비·비해·비교하면·기준으로)와 방향까지 · 합계 → 겹치는 기간끼리는 불가 · 부정('3건이 아니라') → 주장 아님 · 나머지 → 표나 다른 자료에 있는 건수.
       사용자가 말한 숫자('99건인가요?')는 확인된 값이 아니라 근거로 쓰지 않음(said 에는 앞에서 비서가 답한 글만 옴) */
    const cntOf = m => rows.filter(z => z.mo === m).map(z => +((z.v.find(v => /^\d+건$/.test(v)) || '').slice(0, -1) || NaN)).filter(n => n >= 0), MO = [...new Set(rows.map(z => z.mo))];
    const ov = new Set(); MO.forEach((p, i) => MO.forEach((q, j) => { if (i < j) cntOf(p).forEach(x => cntOf(q).forEach(y => ov.add(x + y))); }));
    const UP = /^(?:이|가|만큼|정도|쯤)?(?:더)?(?:많|늘|증가|높|웃도)/, DN = /^(?:이|가|만큼|정도|쯤)?(?:더)?(?:적|덜|줄|감소|낮|모자|부족|밑도)/, DF = /^(?:이|가|만큼|정도|쯤)?(?:의)?(?:차이|차가|차예|격차)/, DB = /(?:차이|격차|증가폭|감소폭|차)(?:는|은|가|이)?(?:약)?$/;
    const SUMB = /(?:합쳐|합쳐서|합하면|합치면|합계|합|더하면|모두합해)(?:는|은|가|이)?(?:약|총|모두)?$/, AVB = /(?:(월|하루|일|주)평균|(한달|매달|매월|하루|매일)(?:에|평균)?|평균)(?:은|는|으로|이|로)?(?:거래|계약)?(?:량|수|건수)?(?:은|는|이)?(?:약|대략|거의)?$/, REF = /^(?:의|거래|계약|건수|량|수|\d+건|\([^)]*\))*(?:보다|대비|에비해|에비하면|에비교해|에비교하면|과비교하면|와비교하면|과비교해|와비교해|과견주면|와견주면|을기준으로|기준으로|기준)/;
    const near = (x, n, ap) => Math.abs(x - n) < 1e-9 || (ap && Math.abs(x - n) <= Math.max(x, n) * 0.1);
    /** 문장 c 의 'N건'이 틀렸는지 — lab: 이 문장이 말하는 기간(없으면 앞 문장·물어본 기간) */
    let SEL0 = null; const claimBad = (c, hits, lab) => { if (!hits.length && !/(거래|계약|신고|건수|총|모두|차이|평균)/.test(c)) return false;
      const pos = []; { let k = 0; [...S(c)].forEach((ch, i0) => { if (nz(ch)) { for (let q = 0; q < nz(ch).length; q++) pos.push(k); } k += ch.length; }); }
      const B = nz(c), H = hits.map(h => { let b = pos.findIndex(p => p >= h.i); return { v: h.v, b: b < 0 ? B.length : b, e: 0 }; }).sort((x, y) => x.b - y.b);
      H.forEach((h, i) => { const w = /^(?:최근|지난)?(?:\d+|[일한두세석네넉다섯여섯육십이반]+)(?:개월|년|달|해|분기)(?:간|동안|치)?/.exec(B.slice(h.b)); h.e = h.b + (w ? w[0].length : 0); });
      const named = [...new Set(H.map(h => h.v))], refH = H.filter(h => REF.test(B.slice(h.e))).pop();
      return [...B.matchAll(/(약|대략|거의)?(?<![\d.])(\d+(?:\.\d+)?)(여)?건(?!당|기준)/g)].some(m => { const n = +m[2], ap = !!(m[1] || m[3]), pre = B.slice(0, m.index), post = B.slice(m.index + m[0].length);
const T0 = tagsIn(pre), last = T0.length ? T0[T0.length - 1] : null, W1 = last ? T0.filter(z => last.i - z.e <= 6 || z === last).map(z => z.w) : []; SEL = pickQ(W1) || SEL0;
        const labN = H.filter(h => h.b < m.index).map(h => h.v).slice(-1).concat(H.length ? [] : lab), cur = [].concat(...labN.map(cntOf));
        if (/^(?:이라는말|이라는얘기|으로알려|이라고(?:들|하|말))/.test(post)) return false;
        /* '5건이 아니에요': 표 값이 정말 5건이면 틀린 말 */
        if (/^(?:이|가|은|는)?(?:아니|아닌|아닙|아녜)/.test(post)) return cur.length > 0 && cur.every(x => x === n);
        /* '5건 미만이에요': 부등식을 계산. '20건 이상이면 활발한 편'처럼 기준을 말하는 문장은 뺌 */
        { const q = /^(이상|이하|미만|초과|넘[게는어었습]|을넘|이넘)(.{0,6})/.exec(post); if (q) { if (/^(?:이?면|일때|인곳|인지역|인달|인경우|이어야|은되어야|이?라면)/.test(q[2])) return false; if (!cur.length) return false; const f = q[1] === '이상' ? x => x >= n : q[1] === '이하' ? x => x <= n : q[1] === '미만' ? x => x < n : x => x > n; return !cur.some(f); } }
        const av = AVB.exec(pre), per = /^(?:씩|꼴)/.test(post) && /(한달|매달|월|하루|매일)/.exec(pre); if (av || per) { const day = /하루|매일|^일/.test((av && (av[1] || av[2])) || (per && per[1]) || ''), wk = av && av[1] === '주', P0 = (H.filter(h => h.b < m.index).map(h => h.v).slice(-1).concat(lab)).filter((x, i, A) => i === 0 || !H.length), P1 = P0.length ? P0 : MO;
          return !P1.some(mo => rows.filter(z => z.mo === mo).some(z => { const x = +((z.v.find(v => /^\d+건$/.test(v)) || '').slice(0, -1) || NaN), dn = z.days; if (!(x >= 0) || ((day || wk) && !dn)) return false; const r = x / (day ? dn : wk ? dn / 7 : mo); const dg = (m[2].split('.')[1] || '').length; return Math.abs(r - n) <= 0.5 * Math.pow(10, -dg) + (ap ? r * 0.05 : 0) + 1e-9; })) && !(cn.length && extra.indexOf(m[0]) >= 0); }
        const up = UP.test(post), dn = DN.test(post), df = DF.test(post) || DB.test(pre);
        if (up || dn || df) { const two = named.length === 2 ? named : named.length === 1 && lab.length + want.length > 0 ? [...new Set(named.concat(want, lab))].slice(0, 2) : !named.length && want.length === 2 ? want : [];
          if (two.length === 2 && two.every(x => cntOf(x).length)) { const R = refH && refH.b < m.index + 1 ? refH.v : null; if (df && !up && !dn) return !cntOf(two[0]).some(x => cntOf(two[1]).some(y => near(Math.abs(x - y), n, ap)));
            if (R == null || two.indexOf(R) < 0) return true;   // 어느 쪽이 기준인지 모르면 방향을 확인할 수 없음 → 표의 줄로
            const Q1 = two.find(x => x !== R); return !cntOf(Q1).some(x => cntOf(R).some(y => near((x - y) * (up ? 1 : -1), n, ap))); }
          return !cn.some((q, i) => cn.some((w, j) => i !== j && near(Math.abs(q - w), n, ap))); }   // 기간이 아닌 비교(지역·종류) — 두 건수의 차이인지만
        if (SUMB.test(pre)) return cn.indexOf(n) < 0 && (ov.has(n) || !cn.some((q, i) => cn.some((w, j) => i < j && near(q + w, n, ap))));
        if (T0.length && SEL && SEL.size < Q.length) { const mine = [].concat(...(named.length ? named : lab).map(cntOf)); if (mine.length) return !mine.some(q => near(q, n, ap)); }   // 숫자 바로 앞에 말한 지역의 줄에 있어야 함
        return cn.indexOf(n) < 0 && !(ap && cn.some(q => near(q, n, 1))); }); };
    let ctx = [], good = false; const bad = [], other = [];
    /* 'A와 B … 각각 X, Y' · 'A와 B … 모두 N'(12/29 ChatGPT #944 9차): 대상 차례대로 그 조회의 줄 값과 맞춤. 대상 수와 숫자 수가 다르거나 기간이 둘이라 짝이 하나로 정해지지 않으면 틀린 것으로 봄(표의 줄로 바꿈) */
    const eachBad = (c, lab) => { const B = nz(strip(c)), KW0 = /각각|순서대로|차례대로|차례로|순으로|모두|둘다|똑같이|동일하게|같은/.exec(B), ea = !KW0 || /각각|순서|차례|순으로/.test(KW0[0]); const TS = []; tagsIn(B).forEach(z => { const g = pickQ([z.w]); if (!g || g.size >= Q.length) return; const k = [...g].join(); if (!TS.some(x => x.k === k)) TS.push({ k, g, i: z.i, e: z.e }); });
      if (TS.length < 2 || TS.some((t, i) => i && /\d+건/.test(B.slice(TS[i - 1].e, t.i)))) return false;   // 대상마다 숫자를 붙여 쓴 문장은 아래 claimBad 가 봄
      const tail = B.slice(TS[TS.length - 1].e), U = [(tail.match(/(?<![\d.])\d+건(?!당|기준)/g) || []), (tail.match(/(?<![\d.])(?:\d+억)?(?:\d+만)?\d*원/g) || []).filter(v => /\d/.test(v))], keep = SEL;
      const has = (t, v) => { SEL = t.g; const ok = rows.filter(z => lab.indexOf(z.mo) >= 0).some(z => z.v.some(y => y === v || y.indexOf(v) === 0)); SEL = keep; return ok; };
      if (/차이|더|보다|평균/.test(tail)) return false; if (!KW0 && !U.some(L => L.length === TS.length)) return false;   // 'A와 B는 5건, 8건' — 말이 없어도 수가 맞으면 차례대로 읽음
      const ps = [...new Set(AP.read(c).hits.map(h => h.v))]; if (ps.length > 1) return U.some(L => L.length > 0);
      return U.some(L => L.length > 0 && (ea ? !(L.length === TS.length ? L.every((v, i) => has(TS[i], v)) : L.length === 1 && TS.every(t => has(t, L[0]))) : !L.every(v => TS.every(t => has(t, v))))); };
    let selCtx = null;
    P.forEach(c => { SEL = null; { const tg = tagsIn(nz(strip(c))).map(z => z.w), g = pickQ(tg); if (g) selCtx = g; SEL = SEL0 = g || selCtx; }
      const hits = AP.read(c).hits, n = [...new Set(hits.map(h => h.v))]; if (n.length) ctx = n; const B = nz(strip(c)), V = all.filter(v => inText(v, B) && !inText(v, extra) && !(/건$/.test(v) && AVG.test(c) && !wv.has(v)));
      if (eachBad(c, n.length ? n : ctx.length ? ctx : want)) { bad.push(c); return; }
      const cb = claimBad(c, hits, n.length ? n : ctx.length ? ctx : want); SEL = SEL0; if (cb) { bad.push(c); return; } if (!V.length) return;
      if (n.length > 1 && !pairOk(c, hits, V, byMo)) { bad.push(c); return; } if (!on) return;
      const lab = n.length ? n : ctx, inW = !lab.length || lab.some(m => want.indexOf(m) >= 0);
      if (inW) { const okV = lab.length ? of(z => lab.indexOf(z.mo) >= 0) : wv; if (V.every(v => okV.has(v))) good = good || V.some(v => wv.has(v)); else bad.push(c); return; }
      const mine = of(z => lab.indexOf(z.mo) >= 0); (V.every(v => mine.has(v)) ? other : bad).push(c); });
    return good ? bad : bad.concat(other); }
  /** 문장들이 말한 기간(개월) — 물어본 기간을 모를 때 그 기간들의 줄로 바꾸려고 */
  const monthsIn = L => { const AP = mod('JDJ_APERIOD', './asst-period.js'); return AP ? [...new Set([].concat(...L.map(c => AP.read(c).hits.map(h => h.v))))] : []; };
  /** 글에 그 조회들에만 있는 값(건수·금액)이 있는지 — keep 에도 있는 값은 빼고 봄 */
  function hasOnly(text, items, keep) { const B = nz(strip(text)), K = new Set([].concat(...keep.map(valuesOf))); return items.some(x => valuesOf(x).some(v => !K.has(v) && inText(v, B))); }
  const API = { sumLine, wrongRows, monthsIn, hasOnly, pick, idOf, failedQueries, misattributed, sayMis, fixMis, mixedSums, sayMix, dropMix, noteOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_ATABLES = API;
})(typeof window !== 'undefined' ? window : globalThis);
