/* 면적 조건 계약·자료 종류 표시 시험(assets/asst-req.js) — v2 질문 해결 판정 10회차 + ChatGPT HOLD #934(면적 11조건 · 화면 일치 · 포함 요청 6문장 · 실자료 2곳 모양)
   A. 면적: 질문의 경계(대·미만·초과·이상·이하·범위) = 도구 인자 = 거르기 = 근거 주소 = 검색 화면. AI 가 다른 면적을 넣으면 부르지 않고 다시 부르게
   B. 종류: 질문의 부정어로 조회를 막거나 결과를 빼지 않음 — 자료 종류(data_kind)와 안내문을 AI 에 주고 AI 가 고름
   가짜 자료(실제 지번·거래 아님). 실행: node tools/v2-req-match-test.js */
'use strict';
require('./cond-obey.js').wire(require('../assets/llm-gateway.js'));   // 돌려준 호출은 안내대로 고쳐 다시 부르는 가짜 AI
const AQ = require('../assets/asst-req.js');
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js');
const AV = require('../assets/asst-view.js'), NR = require('../assets/asst-nonres.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };

/* 대화 한 턴: AI 가 calls 를 차례로 부름(한 번에 하나씩) → 도구 실행 기록(seen)과 AI 에 돌아간 결과(outs) */
async function talk(q, calls, prev, runFn) {
  const seen = [], outs = [], ctxs = []; let k = 0;
  const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => { seen.push({ tool: c.tool, args: c.args }); return runFn ? runFn(c) : { ok: true, value: { head: 'h' } }; } };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    if (b.start) ctxs.push(JSON.stringify(b.start));
    (b.items || []).filter(it => it && it.type === 'function_call_output').forEach(it => outs.push(String(it.output || '')));
    if (k < calls.length) { const c = calls[k++]; return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c' + k, name: c[0], arguments: JSON.stringify(c[1]) }] }; }
    return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '답' }; } });
  const turns = []; (prev || []).forEach(p => { turns.push({ r: 'u', t: p }); turns.push({ r: 'b', t: '앞 답 ' + p.slice(0, 6) }); });
  const msg = await V2.create({ gw, E: {}, TL }).handle(q, null, { turns, users: prev || [] });
  return { seen, outs, ctxs, hy: msg && msg.msgs && msg.msgs[0] && msg.msgs[0].hy };
}

(async () => {
  /* ---------- ① 조건 읽기 ---------- */
  const AREA_Q = ['서울 강북구 수유동', '부산 사하구 다대동', '대구 달서구 월성동', '인천 계양구 계산동', '대전 유성구 관평동', '세종특별자치시 조치원읍', '강원특별자치도 춘천시 온의동', '충청북도 제천시 장락동', '충청남도 아산시 배방읍', '전라남도 목포시 옥암동', '제주특별자치도 서귀포시 동홍동']
    .map(r => `${r} 전용 59㎡대 아파트 매매 최근 6개월 실거래, 중간값하고 가장 최근 계약 보여줘.`);
  const rg = R => R && [R.lo || 0, R.loEx || 0, R.hi || 0, R.hiEx || 0].join('/');
  AREA_Q.forEach(q => { const L = AQ.areasOf(q, 'apt'); t(L.length === 1 && rg(L[0]) === '55/0/65/1' && L[0].sure, 'A 59㎡대 → 전용 55 이상 65 미만: ' + q.slice(0, 14), L); });
  [['60㎡ 미만', '0/0/60/1'], ['60㎡ 초과', '60/1/0/0'], ['10㎡ 미만', '0/0/10/1'], ['59~84㎡', '59/0/84/0'], ['59㎡~84㎡', '59/0/84/0'], ['59㎡부터 84㎡까지', '59/0/84/0'], ['60㎡ 초과 85㎡ 이하', '60/1/85/0'], ['60㎡ 이상이고 85㎡ 미만', '60/0/85/1'],
    ['59㎡대~84㎡대', '55/0/90/1'], ['301㎡ 이상', '301/0/0/0'], ['1,000㎡ 이상', '1000/0/0/0'], ['59.5㎡ 이하', '0/0/59.5/0'], ['85㎡ 넘는 집', '85/1/0/0'], ['국평', '80/0/90/1'], ['30평대', '65/0/90/1'], ['34평', '80/0/90/1']]
    .forEach(([q, w]) => { const L = AQ.areasOf(q + ' 아파트 매매', 'apt'); t(L.length === 1 && rg(L[0]) === w, `경계 읽기: ${q}`, L); });
  t(AQ.areasOf('59㎡대와 84㎡대 비교', 'apt').length === 2, '두 면적은 두 조건', AQ.areasOf('59㎡대와 84㎡대 비교', 'apt'));
  ['이 억이면 몇 평 살 수 있어?', '상가 3.3㎡당 얼마야?', '2억~3억 아파트', '전체면적으로 보여줘', '최근 1~3년 거래'].forEach(q => t(!AQ.areasOf(q, 'apt').length, '면적 조건이 아님: ' + q, AQ.areasOf(q, 'apt')));

  /* ---------- ② 종류: 막지 않음(ChatGPT 6문장 + 변형) ---------- */
  const TR = (k, o) => ['area_trades', Object.assign({ kind: k, deal: 'sale', region: '시험구', months: 6 }, o || {})];
  for (const [q, ks] of [['빌라 매매에서 단독을 빼지 말고 같이 비교해줘', ['villa', 'house']], ['빌라와 단독 모두 포함해서 매매를 비교해줘. 단독을 제외하지 마.', ['villa', 'house']], ['빌라랑 단독 비교해줘. 단독을 제외하지 말고 보여줘', ['villa', 'house']], ['빌라 매매에 단독도 빼지 않고 같이 보여줘', ['villa', 'house']], ['단독주택 매매와 빌라를 비교해줘. 단독의 오래된 거래만 제외해줘.', ['house', 'villa']],
    ['아파트 매매와 오피스텔 비교해줘. 아파트 전세는 제외.', ['apt', 'offi']], ['분양권만 최근 거래. 입주권 제외.', ['presale']], ['입주권은 빼지 않고 포함해줘', ['presale']],
    ['오피스텔이랑 빌라 둘 다. 오피스텔 월세는 빼고 매매로.', ['offi', 'villa']], ['상가도 빼먹지 말고 건물이랑 같이 봐줘', ['shop', 'building']], ['토지와 공장 매매, 창고는 빼고', ['land', 'factory']], ['연립·다세대 매매 최근 1년, 단독은 빼줘', ['villa']]]) {
    const X = await talk(q, ks.map(k => TR(k)));
    t(ks.every(k => X.seen.some(s => s.args.kind === k)) && !X.outs.some(o => /excluded_kind|kind_conflict/.test(o)), `AI 가 고른 종류를 그대로 실행(${ks.join('·')}): ${q}`, [X.seen.map(s => s.args.kind), X.outs]);
    t(X.outs.every(o => /data_kind/.test(o)) && !(X.hy || {}).req_drop, `결과마다 자료 종류 표시·결과를 빼지 않음: ${q}`, X.outs); }
  { const X = await talk('빌라 볼 때 단독은 제외하지 말고 같이 봐줘', [TR('house'), TR('house')]); t(X.seen.length === 1 && X.seen[0].args.kind === 'house', "'제외하지 말고'(부정의 부정) — 한 번 확인 뒤 같은 호출이면 그대로 실행", [X.seen, X.outs]); }
  { const X = await talk('수성구 아파트 말고 빌라 매매', [TR('apt'), TR('villa')]); t(!X.seen.some(s => s.args.kind === 'apt') && X.seen.some(s => s.args.kind === 'villa'), "'아파트 말고 빌라' — 아파트는 확인을 거침(예전 동작 유지)", X.seen); }
  { const X = await talk('경주 황성동 땅 평당 얼마?', [TR('apt'), TR('apt')], ['경주 아파트 시세']); t(!X.seen.length, '이번 말에 없는 종류는 되풀이해도 부르지 않음(예전 동작 유지)', X.seen); }
  { const X = await talk('다대동 연립·다세대 매매 최근 1년, 단독은 빼줘', [TR('villa')]); t(X.ctxs.some(c => /빼 달라고 한 종류는 부르지도 쓰지도/.test(c) && /함께 보자는 뜻/.test(c)), '제외·포함은 AI 안내문으로', X.ctxs[0] && X.ctxs[0].slice(0, 300)); }
  { const X = await talk('천안시 서북구 공장 십억에 나왔는데 싼 거야?', [['price_check', { kind: 'comm', region: '천안시 서북구', price: 100000 }], TR('factory')]); t(X.outs.some(o => /상가·사무실/.test(o)) && X.seen.some(s => s.args.kind === 'factory'), '공장 질문에 상가 자료를 부르면 자료 종류를 알려 줌(막지 않음)', X.outs); }

  /* ---------- ②-2 면적: AI 가 넣은 칸과 대조 ---------- */
  const A0 = { kind: 'apt', deal: 'sale', region: '강북구', dong: '수유동', months: 6 }, AR = o => ['area_trades', Object.assign({}, A0, o || {})], aa = X => X.seen.map(s => { const o = {}; Object.keys(s.args).filter(k => /^area/.test(k)).forEach(k => { o[k] = s.args[k]; }); return JSON.stringify(o); });
  { const X = await talk(AREA_Q[0], [AR()]); t(aa(X)[0] === '{"area_min":55,"area_under":65}' && /area_free/.test(X.outs[0]), 'AI 가 비우면 말한 면적대로 채우고 알림', [aa(X), X.outs]); }
  { const X = await talk(AREA_Q[0], [AR({ area: 59 })]); t(aa(X)[0] === '{"area_min":55,"area_under":65}', 'area 59 도 같은 범위', aa(X)); }
  for (const [n, o] of [['area 84', { area: 84 }], ['area_min 55 만', { area_min: 55 }], ['area_max 65(65 포함)', { area_min: 55, area_max: 65 }], ['area_under 60', { area_min: 55, area_under: 60 }]]) {
    const X = await talk(AREA_Q[0], [AR(o)]); t(!X.seen.length && /area_mismatch/.test(X.outs[0]) && /area_min 55 · area_under 65/.test(X.outs[0]) && !((X.hy || {}).tradeTables || []).length, `59㎡대 질문에 ${n} → 부르지 않고 다시 부르게`, [X.seen, X.outs]);
    const Y = await talk(AREA_Q[0], [AR(o), AR({ area_min: 55, area_under: 65 })]); t(Y.seen.length === 1 && aa(Y)[0] === '{"area_min":55,"area_under":65}', `${n} → 고쳐 부르면 실행`, aa(Y)); }
  { const X = await talk(AREA_Q[0], [AR({ area: 84 }), AR({ area: 84 })]); t(!X.seen.length, '같은 틀린 면적을 되풀이해도 표를 내지 않음', X.outs); }
  { const X = await talk('수유동 59㎡대와 84㎡대 아파트 비교 최근 6개월', [AR(), AR({ area: 59 }), AR({ area: 84 })]); t(X.seen.length === 2 && aa(X).join() === '{"area":59},{"area":84}' && /면적마다 따로/.test(X.outs[0]), '두 면적 비교 — 한 번에 부르면 나눠 부르게, 각각은 실행', [aa(X), X.outs[0]]); }
  { const X = await talk('수유동 59㎡대 시세 보고 한 단계 큰 평형도 알려줘', [AR({ area: 59 }), AR({ area: 74 })]); t(X.seen.length === 2, '말한 면적을 먼저 본 뒤 AI 가 더 견주는 면적은 허용(옳은 답을 막지 않음)', X.outs); }
  { const X = await talk('우리 집은 59㎡대인데 수유동 전체 면적 거래를 보여줘', [AR(), AR({ area_free: 'y' })]); t(X.seen.length === 2 && aa(X)[1] === '{}', 'AI 가 전체 면적이 맞다고 하면(area_free) 그대로', aa(X)); }
  { const X = await talk('수유동 전용 84㎡ 아파트 실거래', [AR({ area: 84 })]); t(aa(X)[0] === '{"area":84}', '숫자만 말한 면적은 AI 값 그대로', aa(X)); }
  { const X = await talk('수유동 전용 84㎡ 아파트 실거래', [AR({ area_min: 84, area_max: 85 })]); t(X.seen.length === 1, '숫자만 말했으면 AI 가 정한 범위 허용', X.outs); }
  { const X = await talk('수유동 전용 84㎡ 아파트 실거래', [AR()]); t(aa(X)[0] === '{}' && /전체 면적이에요/.test(X.outs[0]), '숫자만 말하고 AI 가 비우면 짐작해 채우지 않고 알림', X.outs); }
  { const X = await talk('최근 1년으로', [AR()], [AREA_Q[0]]); t(aa(X)[0] === '{}' && /앞에서 말한 면적\(전용 59㎡대\)/.test(X.outs[0]), '이어 묻기 — 앞 면적은 알려만 줌(AI 가 판단)', X.outs); }
  { const X = await talk('전체로 다시', [AR()], [AREA_Q[0]]); t(aa(X)[0] === '{}' && X.seen.length === 1, "'전체로 다시' — 앞 면적을 억지로 붙이지 않음", X.seen); }
  { const X = await talk('강북구 수유동 빌라 매매 최근 거래', [TR('villa')]); t(aa(X)[0] === '{}' && !/area_note/.test(X.outs[0]), '면적을 말하지 않으면 그대로', X.outs); }
  { const X = await talk('시험구 500㎡ 이상 토지 거래', [TR('land'), TR('land', { area_min: 300 })]); t(aa(X)[0] === '{"area_min":500}', '토지는 경계 말이 있으면 토지면적으로', [aa(X), X.outs]); }
  { const X = await talk('시험구 대지 100㎡ 이상 건물 매매', [TR('building')]); t(aa(X)[0] === '{}', '통건물은 대지·연면적이 섞여 채우지 않음', aa(X)); }
  { const X = await talk('구미시 아파트 전세 60㎡ 미만', [['budget_search', { region: '구미시', kind: 'apt', deal: 'jeonse', area: 60 }]]); t(aa(X)[0] === '{"area_under":60}', '후보 찾기도 미만은 끝값을 뺌', aa(X)); }

  /* ---------- ③ 도구: 면적대 거래만으로 표·대표값·건수 (가짜 아파트 자료) ---------- */
  { const tr = []; for (let i = 0; i < 40; i++) { const d = new Date(Date.UTC(2026, 11, 18) - i * 864e5 * 4).toISOString().slice(0, 10).replace(/-/g, ''); tr.push([d, [16.8, 59.9, 84.9, 134.4][i % 4], 5, [10500, 71500, 53000, 76000][i % 4], 0, 0]); }
    const data = { units: [['99999', '시험동', '가단지', 0, 0, 0, 0, 0, '1', 0, 0, tr]] };
    const E = { ix: { sgg: { '99999': { name: '시험구', sido: '서울특별시' } } }, loadAux: async p => (p === 'price/99999' ? data : null) };
    const G = await AV.tradesFor('apt', { code: '99999', months: 6, amin: 55, amax: 64.99, alabel: '전용 59㎡대' }, E);
    const st = (G || []).find(g => g && Array.isArray(g.months)), tb = (G || []).find(g => g && g.sum);
    t(tb && tb.rows.length && tb.rows.every(r => /59\.9/.test(String(r[2]))), '③ 최근 계약 표는 59㎡대 거래만', tb && tb.rows.map(r => r[2]));
    t(st && /전용 59㎡대/.test(st.cap) && /전용 59㎡대/.test(tb.cap), '③ 표 제목에 면적대', [st && st.cap, tb && tb.cap]);
    const all = await AV.tradesFor('apt', { code: '99999', months: 6 }, E), st0 = all.find(g => g && Array.isArray(g.months));
    const n = g => +String(g.rows[0][1]).replace(/[^\d].*$/s, '');
    t(st && st0 && n(st) * 4 <= n(st0) + 4 && n(st) > 0, '③ 기간 표 건수도 그 면적 기준(전체의 약 1/4)', [st && st.rows[0], st0 && st0.rows[0]]);
    t(tb && tb.sum && tb.sum.med === 71500, '③ 대표값(가운데값)도 그 면적 거래로', tb && tb.sum);
    t(tb && /a=55-64\.99/.test(tb.href || ''), '③ [최근 거래 더 보기]도 같은 면적 조건', tb && tb.href);
    const none = await AV.tradesFor('apt', { code: '99999', months: 6, amin: 100, amax: 104.99 }, E);
    t(Array.isArray(none) && !none.length && none.areaNone && none.areaNone.other > 0, '③ 그 면적 거래가 없으면 빈 묶음 + 다른 면적 거래 수(대신 보여 주지 않음)', none && none.areaNone);
    /* area_trades 도구: 없으면 없다고 */
    const save = globalThis.JDJ_AVIEW; globalThis.JDJ_AVIEW = { tradesFor: (k, q) => AV.tradesFor(k, Object.assign({}, q, { code: '99999' }), E) };
    const r = await AT.TOOLS.area_trades.run({ kind: 'apt', deal: 'sale', region: '시험구', area_min: 100, area_max: 104.99, months: 6 }, E);
    t(r && !r.ok && r.value && /없어요/.test(r.value.head) && r.value.area_none, '③ area_trades — 그 면적 거래 없음을 그대로(다른 면적 값 없음)', r);
    const r2 = await AT.TOOLS.area_trades.run({ kind: 'apt', deal: 'sale', region: '시험구', area: 59, months: 6 }, E);
    t(r2 && r2.ok && (r2.tradeTables || []).some(g => g.area_band && g.area_band.lo === 55), '③ area_trades area 59 → 59㎡대 표 + 면적대 표시', r2 && (r2.tradeTables || []).map(g => g.area_band));
    AQ.meta('area_trades', { kind: 'apt', area: 59 }, r2);
    t(r2.meta && r2.meta.kind === 'apt' && r2.meta.area && r2.meta.area.lo === 55 && r2.meta.area.hi === 65 && r2.meta.area.hiEx && r2.value.data_kind === '아파트', '③ 결과 표시(meta): 종류·면적대', r2.meta);
    globalThis.JDJ_AVIEW = save; }

  /* ---------- ③-2 ChatGPT 22행 — 질문 → v2 → area_trades → 표 → 근거 주소 → 검색 화면 거르기까지 같은 건수·가운데값 ---------- */
  { const TL = require('../assets/trade-list.js'), fs = require('fs'), path = require('path');
    const pageSrc = fs.readFileSync(path.join(__dirname, '..', 'trades', 'index.html'), 'utf8');
    t(/T\.areaIn\(q\.get\('a'\), q\.get\('ae'\)\)/.test(pageSrc) && /\[am\.amin, am\.amax\]/.test(pageSrc), '③ 검색 화면이 같은 면적 읽기(areaIn)를 씀');
    const med = v => { const a = v.slice().sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
    const world = (areas, day) => { const tr = areas.map((ar, i) => [day || '20261218', ar, 5, (i + 1) * 10000, 0, 0]), data = { units: [['99999', '시험동', '가단지', 0, 0, 0, 0, 0, '1', 0, 0, tr]] };
      return { rows: areas.map((ar, i) => ({ ar, amt: (i + 1) * 10000 })), data, E: { ix: { sgg: { '99999': { name: '시험구', sido: '서울특별시' } } }, loadAux: async p => (p === 'price/99999' ? data : null) } }; };
    const flow = async (W, q, o, prev) => { const save = globalThis.JDJ_AVIEW; globalThis.JDJ_AVIEW = Object.assign({}, AV, { tradesFor: (k, a0) => AV.tradesFor(k, Object.assign({}, a0, { code: '99999' }), W.E) });
      try { return await talk(q, [['area_trades', Object.assign({ kind: 'apt', deal: 'sale', region: '시험구', dong: '시험동', months: 6 }, o || {})]], prev, async c => { const r = await AT.run(c, W.E); W.last = r; return r; }); } finally { globalThis.JDJ_AVIEW = save; } };
    const W22 = world([9, 10, 16, 45, 54.9, 55, 58, 59, 59.5, 59.99, 60, 64.99, 65, 70, 80, 84, 85, 90, 100, 150, 200, 301]);
    const check = async (W, name, q, o, f, prev) => { W.last = null; const X = await flow(W, q, o, prev), exp = W.rows.filter(f), r = W.last, G = (r && r.tradeTables) || [], st = G.find(g => Array.isArray(g.months)), tb = G.find(g => g.sum), n = st ? +String(st.rows[0][1]).replace(/건[\s\S]*$/, '').replace(/,/g, '') : -1;
      t(r && r.ok && n === exp.length && tb.sum.med === med(exp.map(z => z.amt)), `③ ${name}: ${exp.length}건·가운데값`, { n, med: tb && tb.sum.med, want: [exp.length, med(exp.map(z => z.amt))], outs: X.outs });
      /* 근거 주소를 검색 화면이 읽는 그대로 */
      if (tb && exp.length > TL.LATEST) { const u = new URLSearchParams(String(tb.href).split('?')[1]), am = TL.areaIn(u.get('a'), u.get('ae')), all = TL.rowsOf('apt', W.data), got = TL.filter(all, { dong: u.get('d'), from: u.get('from'), to: u.get('to'), amin: am ? am.amin : '', amax: am ? am.amax : '' });
        t(TL.HREF_RE.test(tb.href) && got.length === exp.length, `③ ${name}: [최근 거래 더 보기] 화면도 ${exp.length}건`, [tb.href, got.length]); } };
    const B = (lo, hi) => z => z.ar >= lo && z.ar < hi;
    await check(W22, '59㎡대', '시험구 시험동 전용 59㎡대 아파트 최근 6개월', {}, B(55, 65));
    await check(W22, '전체면적', '시험구 시험동 아파트 전체면적 최근 6개월', {}, () => true);
    await check(W22, '전체로 다시', '전체로 다시', {}, () => true, ['시험구 시험동 전용 59㎡대 아파트 최근 6개월']);
    await check(W22, '150㎡ 이상', '시험구 시험동 150㎡ 이상 아파트 최근 6개월', {}, z => z.ar >= 150);
    await check(W22, '60㎡ 미만', '시험구 시험동 60㎡ 미만 아파트 최근 6개월', {}, z => z.ar < 60);
    await check(W22, '60㎡ 초과', '시험구 시험동 60㎡ 초과 아파트 최근 6개월', {}, z => z.ar > 60);
    await check(W22, '10㎡ 미만', '시험구 시험동 10㎡ 미만 아파트 최근 6개월', {}, z => z.ar < 10);
    await check(W22, '59~84㎡', '시험구 시험동 59~84㎡ 아파트 최근 6개월', {}, z => z.ar >= 59 && z.ar <= 84);
    await check(W22, '301㎡ 이상', '시험구 시험동 301㎡ 이상 아파트 최근 6개월', {}, z => z.ar >= 301);
    await check(W22, '60㎡ 이하', '시험구 시험동 60㎡ 이하 아파트 최근 6개월', {}, z => z.ar <= 60);
    await check(W22, '60㎡ 초과 85㎡ 이하', '시험구 시험동 60㎡ 초과 85㎡ 이하 아파트 최근 6개월', {}, z => z.ar > 60 && z.ar <= 85);
    await check(W22, '85㎡ 이상 150㎡ 미만', '시험구 시험동 85㎡ 이상 150㎡ 미만 아파트 최근 6개월', {}, z => z.ar >= 85 && z.ar < 150);
    await check(W22, 'AI 가 직접 넣은 미만', '시험구 시험동 60㎡ 미만 아파트 최근 6개월', { area_under: 60 }, z => z.ar < 60);
    for (const [n, o] of [['area 84', { area: 84 }], ['area_min 55 만', { area_min: 55 }]]) { W22.last = null; const X = await flow(W22, '시험구 시험동 전용 59㎡대 아파트 최근 6개월', o); t(!W22.last && /area_mismatch/.test(X.outs[0]), `③ 59㎡대에 ${n} → 다른 면적 표를 내지 않고 다시 부르게`, X.outs); }
    /* ----- 2차 HOLD 반례 ----- */
    for (const q of ['시험구 시험동 전용 60㎡ 미만 말고 84㎡대 아파트 매매', '시험구 시험동 59㎡대 대신 84㎡대 아파트 매매', '시험구 시험동 아파트, 60㎡ 이하가 아니라 84㎡대', '시험구 시험동 85㎡ 초과는 빼고 84㎡대 아파트']) await check(W22, `부정·정정 — AI 의 84 그대로: ${q}`, q, { area: 84 }, B(80, 90));
    await check(W22, '부정 한 조건 — AI 가 고른 60 이상 그대로', '시험구 시험동 60㎡ 미만 말고 아파트 매매', { area_min: 60 }, z => z.ar >= 60);
    for (const q of ['시험구 시험동 전용 85㎡ 이하이고 60㎡ 초과인 아파트 매매', '시험구 시험동 전용 85㎡ 이하, 60㎡ 초과 아파트 매매', '시험구 시험동 60㎡ 초과 85㎡ 이하 아파트 매매']) { await check(W22, `역순 범위·AI 정확: ${q}`, q, { area_over: 60, area_max: 85 }, z => z.ar > 60 && z.ar <= 85); await check(W22, `역순 범위·AI 비움: ${q}`, q, {}, z => z.ar > 60 && z.ar <= 85); }
    /* 통합본 #941·#934 3차 HOLD: '또는'·'각각'은 한 범위가 아님 — 두 조회 모두 실행 */
    for (const q of ['시험구 시험동 전용 85㎡ 이하 또는 60㎡ 초과인 아파트 매매를 각각 보여줘 최근 6개월', '시험구 시험동 전용 60㎡ 초과 혹은 85㎡ 이하 아파트 매매 최근 6개월', '시험구 시험동 85㎡ 이하, 60㎡ 초과 아파트를 각각 보여줘']) { await check(W22, `합집합·각각(85 이하): ${q}`, q, { area_max: 85 }, z => z.ar <= 85); await check(W22, `합집합·각각(60 초과): ${q}`, q, { area_over: 60 }, z => z.ar > 60); }
    await check(W22, '겹치지 않는 두 조건은 AI 칸 그대로', '시험구 시험동 60㎡ 미만 또는 85㎡ 초과 아파트', { area_over: 85 }, z => z.ar > 85);
    for (const [q, o, fix, f] of [['60㎡ 이하', { area_max: 59.99 }, { area_max: 60 }, z => z.ar <= 60], ['60㎡ 미만', { area_under: 60.01 }, { area_under: 60 }, z => z.ar < 60], ['60㎡ 미만', { area_max: 60 }, { area_under: 60 }, z => z.ar < 60], ['60㎡ 이상', { area_over: 60 }, { area_min: 60 }, z => z.ar >= 60]]) {
      W22.last = null; const X = await flow(W22, `시험구 시험동 ${q} 아파트 매매`, o); t(!W22.last && /area_mismatch/.test(X.outs[0]), `③ 경계 정확 비교: ${q} 에 ${JSON.stringify(o)} → 다시 부르게`, X.outs); await check(W22, `${q} 고친 인자`, `시험구 시험동 ${q} 아파트 매매`, fix, f); }
    { const save = globalThis.JDJ_AVIEW; globalThis.JDJ_AVIEW = Object.assign({}, AV, { tradesFor: (k, a0) => AV.tradesFor(k, Object.assign({}, a0, { code: '99999' }), W22.E) }); const Z = { kind: 'apt', deal: 'sale', region: '시험구', dong: '시험동', months: 6 }, c = a => ['area_trades', Object.assign({}, Z, a)], run = async x => AT.run(x, W22.E);
      const X = await talk('시험구 시험동 59㎡대와 84㎡대 아파트 매매 최근 6개월 비교', [c({ area: 59 }), c({ area: 84 })], [], run), G = X.hy.tradeTables || [], st = G.filter(g => Array.isArray(g.months)), tb = G.filter(g => g.sum);
      t(st.length === 2 && tb.length === 2 && tb[0].sum.med === 90000 && tb[1].sum.med === 160000 && /59㎡대/.test(st[0].cap) && /84㎡대/.test(st[1].cap), '③ 두 면적 비교 — 두 표 모두(7건·3건)', G.map(g => [g.cap, g.sum && g.sum.med]));
      t(/a=55-65&ae=u/.test(tb[0].href), '③ 두 면적 비교 — 표마다 제 근거 주소', tb.map(g => g.href)); t(/"area_applied":"전용 59㎡대"/.test(X.outs.join()) && /"area_applied":"전용 84㎡대"/.test(X.outs.join()), '③ 결과에 실제 적용한 면적', X.outs);
const RS = [59, 84].map(a => ({ tool: 'area_trades', args: Object.assign({}, Z, { area: a }), r: { ok: true, tradeTables: [{ cap: String(a) }] } })), caps = q => AQ.areaTables(RS, RS[1].r.tradeTables, q).map(g => g.cap).join();
      t(caps('59㎡대 말고 84㎡대 아파트') === '84' && caps('59㎡대와 84㎡대 비교') === '59,84' && caps('84㎡대 아파트') === '84', '③ 부정이면 앞 면적 표를 덧붙이지 않음(붙이는 함수)', caps('59㎡대 말고 84㎡대 아파트')); globalThis.JDJ_AVIEW = save; }
    /* 실자료 2곳(수유동·월성동)과 같은 모양: 소수 둘째~넷째 자리 면적이 경계에 몰린 자료, 수십 건 */
    for (const [nm, mod] of [['수유동 모양', [59.4, 59.98, 84.97, 114.84, 54.99, 64.9999, 65, 49.77, 59.76, 84.9]], ['월성동 모양', [59.9972, 84.9886, 59.91, 101.98, 55.0001, 54.9999, 72.5, 65.0001, 84.71, 134.99]]]) {
      const W = world(Array.from({ length: 112 }, (_, i) => mod[i % 10])); await check(W, nm + ' 59㎡대', '시험구 시험동 전용 59㎡대 아파트 최근 6개월', {}, B(55, 65)); await check(W, nm + ' 전체', '시험구 시험동 아파트 최근 6개월', {}, () => true); await check(W, nm + ' 84.9㎡ 이하', '시험구 시험동 84.9㎡ 이하 아파트 최근 6개월', {}, z => z.ar <= 84.9); }
  }

  /* ---------- ④ 통건물·상가 순위에서 공장·창고 빼기(가짜 상가·건물 자료) ---------- */
  { const g = [['20261110', '하기동', '', '창고시설', '', 99.4, 198, null, 6100, 0], ['20261105', '봉명동', '', '제2종근린생활시설', '', 300, 200, null, 90000, 0], ['20261001', '관평동', '', '공장', '', 500, 600, null, 2950000, 0], ['20261002', '구암동', '', '업무시설', '', 400, 220, null, 80000, 0]];
    const doc = { to: '202612', tr: { g, c: [['20261120', '중동', '1', '공장', '', 104, 0, 3, 45000, 0], ['20261121', '중동', '2', '제2종근린생활시설', '', 31.4, 0, 1, 46659, 0]] } };
    const R = NR.rank([{ code: '99999', name: '시험구', doc }], { kind: 'building', metric: 'lo', n: 10, regionName: '시험구' });
    const txt = JSON.stringify(R.rows || []) + JSON.stringify(R.lines || []);
    t(!/창고|공장/.test(txt), '④ 통건물 순위에 공장·창고 거래 없음(l051 하기동 창고시설·qa0506 295억 공장)', R.lines);
    t(/공장·창고 용도 거래 2건/.test(R.basis || ''), '④ 뺀 건수를 기준에 밝힘', R.basis);
    const S = NR.rank([{ code: '99999', name: '시험구', doc }], { kind: 'shop', metric: 'hi', n: 10, regionName: '시험구' });
    t(!/공장/.test(JSON.stringify(S.lines || [])), '④ 구분상가 순위에도 공장 호실 없음(c3 재송동 공장)', S.lines); }
  { const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'assets', 'asst-tool-comm.js'), 'utf8');
    t(/const recent = P\.filter\(d => !\(C\.isInd && C\.isInd\(d\)\) && !\/\(공장\|창고\)\//.test(src), '④ 상가 시세(comm_price) 근거 사례에서 공장·창고 뺌'); }

  { const h = require('fs').readFileSync(require('path').join(__dirname, '..', 'assistant', 'index.html'), 'utf8');
    t(/<script src="\.\.\/assets\/asst-req\.js\?v=\w+"><\/script>/.test(h), '내 비서 화면이 asst-req.js 를 불러옴'); }
  console.log(`v2-req-match: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
