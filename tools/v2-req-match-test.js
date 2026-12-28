/* 요청 조건 계약 시험(assets/asst-req.js) — v2 질문 해결 판정 10회차 즉시 실패 ①(다른 종류 자료)·④(면적 조건 무시) 턴을 가짜 자료로 고정
   A. 면적: '전용 59㎡대 아파트 최근 6개월'(qa0000·qa0100·qa0200·qa0300·qa0500·qa0700·qa0900·qa1000·qa1100·qa1300·qa1600 — 11턴) → 도구 인자에 면적대, 그 면적 거래만으로 표·대표값·건수
   B. 종류: '단독은 빼줘'(qa0101·qa0801·qa1001·qa1101) · '건물 전체 거래 제외'(qa0505·qa0805·qa1105·qa1505) · '건물 전체 가격 아니고 한 호실'(qb06 3~5턴)
            · 공장 질문에 아파트·상가 자료(s112·l042·l092·s132) · 통건물 후보에 공장·창고(s151·l051·l061·l101·l161·qa0506) · 상가 시세 사례에 공장(c3)
   가짜 자료(실제 지번·거래 아님). 실행: node tools/v2-req-match-test.js */
'use strict';
const AQ = require('../assets/asst-req.js');
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js');
const AV = require('../assets/asst-view.js'), NR = require('../assets/asst-nonres.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };

/* 대화 한 턴: AI 가 calls 를 차례로 부름(한 번에 하나씩) → 도구 실행 기록(seen)과 AI 에 돌아간 결과(outs) */
async function talk(q, calls, prev, runFn) {
  const seen = [], outs = []; let k = 0;
  const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => { seen.push({ tool: c.tool, args: c.args }); return runFn ? runFn(c) : { ok: true, value: { head: 'h' } }; } };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    (b.items || []).filter(it => it && it.type === 'function_call_output').forEach(it => outs.push(String(it.output || '')));
    if (k < calls.length) { const c = calls[k++]; return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c' + k, name: c[0], arguments: JSON.stringify(c[1]) }] }; }
    return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '답' }; } });
  const turns = []; (prev || []).forEach(p => { turns.push({ r: 'u', t: p }); turns.push({ r: 'b', t: '앞 답 ' + p.slice(0, 6) }); });
  const msg = await V2.create({ gw, E: {}, TL }).handle(q, null, { turns, users: prev || [] });
  return { seen, outs, msg };
}

(async () => {
  /* ---------- ① 조건 읽기 ---------- */
  const AREA_Q = ['서울 강북구 수유동', '부산 사하구 다대동', '대구 달서구 월성동', '인천 계양구 계산동', '대전 유성구 관평동', '세종특별자치시 조치원읍', '강원특별자치도 춘천시 온의동', '충청북도 제천시 장락동', '충청남도 아산시 배방읍', '전라남도 목포시 옥암동', '제주특별자치도 서귀포시 동홍동']
    .map(r => `${r} 전용 59㎡대 아파트 매매 최근 6개월 실거래, 중간값하고 가장 최근 계약 보여줘.`);
  AREA_Q.forEach(q => { const R = AQ.reqOf([q]); t(R.area && R.area.lo === 55 && R.area.hi === 65 && R.types[0] === 'apt', 'A 면적대 읽기 59㎡대 → 전용 55~65㎡: ' + q.slice(0, 14), R); });
  { const R = AQ.reqOf(['강남구 30평대 아파트 시세']); t(R.area && R.area.lo === 65 && R.area.hi === 90, "'30평대' 아파트 → 전용 65~90㎡(74·84㎡대)", R); }
  { const R = AQ.reqOf(['송파구 국평 아파트 매매']); t(R.area && R.area.lo === 80 && R.area.hi === 90, "'국평' → 84㎡대", R); }
  { const R = AQ.reqOf(['34평 아파트 실거래']); t(R.area && R.area.lo === 80, "'34평' 아파트 → 84㎡대(공급 평 어림)", R); }
  { const R = AQ.reqOf(['최근 1년으로', '수유동 전용 59㎡대 아파트 매매']); t(R.area && R.area.lo === 55, '이어 묻기(기간만 바꿈)에도 앞 면적 유지', R); }
  { const R = AQ.reqOf(['강북구 빌라는?', '수유동 전용 59㎡대 아파트 매매']); t(!R.area && R.types[0] === 'villa', '다른 종류로 바꾸면 앞 면적을 붙이지 않음', R); }
  { const R = AQ.reqOf(['이 억이면 몇 평 살 수 있어?']); t(!R.area, "'몇 평 살 수'는 면적 조건이 아님", R); }
  { const R = AQ.reqOf(['상가 3.3㎡당 얼마야?']); t(!R.area, "'3.3㎡당'은 면적 조건이 아님", R); }
  ['부산 사하구 다대동', '경기도 평택시 비전동', '충청북도 제천시 장락동', '충청남도 아산시 배방읍'].forEach(r => { const R = AQ.reqOf([`${r} 연립·다세대 매매 2억 7천 이하 최근 1년 거래 중 싼 순으로, 단독은 빼줘.`]);
    t(R.types[0] === 'villa' && R.excl.indexOf('house') >= 0, "B '단독은 빼줘' → 단독 뺌·빌라 요청: " + r, R); });
  ['대전 유성구 관평동', '경기도 평택시 비전동', '충청남도 아산시 배방읍', '경상남도 진주시 평거동'].forEach(r => { const R = AQ.reqOf([`${r} 구분상가 3억 5천 이하 매매 실제 계약, 호실 상가만. 건물 전체 거래 제외.`]);
    t(R.types[0] === 'comm' && R.excl.indexOf('bldg') >= 0, "B '건물 전체 거래 제외' → 통건물 뺌: " + r, R); });
  { const R = AQ.reqOf(['대전 유성구 관평동 통건물 매매 최근 2년, 가격·연면적·대지·준공일 확인되는 값. 구분상가 제외.']); t(R.types[0] === 'bldg' && R.excl.indexOf('comm') >= 0, "'구분상가 제외' → 통건물 요청·상가 뺌(대지는 토지 아님)", R); }
  { const R = AQ.reqOf(['거래가 낮은 순 5개', '건물 전체 가격 아니고 한 호실', '관평동 구분상가 전용면적 50㎡ 이상 3억 2천 이하']); t(R.excl.indexOf('bldg') >= 0 && R.types[0] === 'comm', 'qb06 — 뺀 종류는 다시 말하기 전까지 대화 내내', R); }
  { const R = AQ.reqOf(['다대동 단독 시세는?', '단독은 빼줘', '다대동 빌라']); t(R.excl.indexOf('house') < 0 && R.types[0] === 'house', '뺀 종류를 다시 물으면 다시 넣음', R); }
  { const R = AQ.reqOf(['김해시 공장 매매 창고는 빼고']); t(R.types[0] === 'factory' && R.excl.indexOf('factory') < 0, "'공장 … 창고는 빼고' → 공장은 그대로", R); }
  { const R = AQ.reqOf(['수성구 아파트 말고 빌라 매매']); t(R.types[0] === 'villa' && R.excl.indexOf('apt') >= 0, "'아파트 말고 빌라'", R); }

  /* ---------- ② 부르기 전 계약(v2 대화 — 가짜 AI 가 틀린 종류를 부름) ---------- */
  { const q = '부산 사하구 다대동 연립·다세대 매매 2억 7천 이하 최근 1년 거래 중 싼 순으로, 단독은 빼줘.';
    const X = await talk(q, [['area_trades', { kind: 'house', deal: 'sale', region: '부산 사하구', dong: '다대동', months: 12 }], ['area_trades', { kind: 'villa', deal: 'sale', region: '부산 사하구', dong: '다대동', months: 12 }]]);
    t(!X.seen.some(s => s.args.kind === 'house'), "qa0101 '단독은 빼줘' — 단독 거래 조회를 실행하지 않음", X.seen);
    t(X.seen.some(s => s.args.kind === 'villa'), 'qa0101 — 빌라 조회는 실행', X.seen);
    t(X.outs.some(o => /(excluded_kind|kind_conflict)/.test(o) && /kind='villa'/.test(o)), 'qa0101 — AI 에 빌라로 다시 고르라고 알림', X.outs); }
  { const q = '대전 유성구 관평동 구분상가 3억 5천 이하 매매 실제 계약, 호실 상가만. 건물 전체 거래 제외.';
    const X = await talk(q, [['area_trades', { kind: 'building', deal: 'sale', region: '대전 유성구', dong: '관평동', months: 120 }], ['nonres_rank', { kind: 'shop', region: '대전 유성구', dong: '관평동', price_max: 35000, metric: 'hi', n: 10 }]]);
    t(!X.seen.some(s => s.args.kind === 'building'), "qa0505 '건물 전체 거래 제외' — 통건물 표 조회 안 함", X.seen);
    t(X.seen.some(s => s.tool === 'nonres_rank' && s.args.kind === 'shop'), 'qa0505 — 구분상가 순위는 실행', X.seen); }
  { const X = await talk('취득세 질문인데 주택 수가 필요한지?', [['acq_tax', { price: 29000, kind: 'building' }], ['acq_tax', { price: 29000, kind: 'comm' }]], ['관평동 구분상가 전용면적 50㎡ 이상 3억 2천 이하', '건물 전체 가격 아니고 한 호실', '거래가 낮은 순 5개', '2억 9천으로 정정']);
    t(!X.seen.some(s => s.args.kind === 'building'), "qb06-5 — '건물 전체 아니고 한 호실' 뒤 건물 취득세로 계산하지 않음", X.seen);
    t(X.seen.some(s => s.args.kind === 'comm'), 'qb06-5 — 상가(comm) 취득세는 계산', X.seen); }
  { const X = await talk('천안시 서북구 공장 십억에 나왔는데 싼 거야?', [['price_check', { kind: 'apt', region: '천안시 서북구', price: 100000 }], ['area_trades', { kind: 'factory', deal: 'sale', region: '천안시 서북구' }]]);
    t(!X.seen.some(s => s.tool === 'price_check' && s.args.kind === 'apt'), 's112 공장 질문 — 아파트 가격 비교를 실행하지 않음', X.seen);
    t(X.outs.some(o => /kind_conflict/.test(o) && /공장·창고/.test(o)), 's112 — AI 에 공장 자료로 다시 부르라고', X.outs);
    t(X.seen.some(s => s.tool === 'area_trades' && s.args.kind === 'factory'), 's112 — 공장 거래 조회는 실행', X.seen); }
  { const X = await talk('광주 서구 공장 오 억에 나왔는데 싼 거야?', [['price_check', { kind: 'comm', price: 50000, region: '광주 서구', name: '공장' }]]);
    t(!X.seen.some(s => s.tool === 'price_check'), 'l042 공장 질문 — 구분상가 가격 비교(price_check comm) 안 함', X.seen); }
  { const X = await talk('순천시 공장 임대료 얼마 정도 해?', [['comm_market', { region: '순천시', type: '중대형상가' }], ['public_stats', { topic: 'shop', region: '순천시' }]]);
    t(!X.seen.length, 's132 공장 임대료 — 상가 임대동향으로 대신 답하지 않음', X.seen); }
  { const X = await talk('25억으로 울산 남구 통건물 투자하면 괜찮을까?', [['comm_market', { region: '울산 남구', type: '중대형상가' }]]);
    t(X.seen.length === 1, 'l061 통건물 — 상가·건물 임대동향(같은 묶음)은 그대로 허용', X.seen); }
  /* A: 면적을 말했는데 AI 가 면적 칸을 비움 → 사용자 말 그대로 */
  { const X = await talk(AREA_Q[0], [['area_trades', { kind: 'apt', deal: 'sale', region: '강북구', dong: '수유동', months: 6 }]]);
    const a = (X.seen.find(s => s.tool === 'area_trades') || {}).args || {};
    t(a.area_min === 55 && a.area_max > 64.9 && a.area_max < 65, 'qa0000 — 면적대(전용 55~65㎡)를 area_trades 인자로', a); }
  { const X = await talk('수유동 전용 84㎡ 아파트 실거래', [['area_trades', { kind: 'apt', deal: 'sale', region: '강북구', dong: '수유동', area: 84 }]]);
    const a = (X.seen.find(s => s.tool === 'area_trades') || {}).args || {};
    t(a.area === 84 && a.area_min == null, 'AI 가 넣은 면적은 그대로(덮어쓰지 않음)', a); }
  { const X = await talk('강북구 수유동 빌라 매매 최근 거래', [['area_trades', { kind: 'villa', deal: 'sale', region: '강북구', dong: '수유동' }]]);
    const a = (X.seen.find(s => s.tool === 'area_trades') || {}).args || {};
    t(a.area_min == null && a.area_max == null, '면적을 말하지 않으면 면적 칸을 넣지 않음', a); }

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
    t(tb && /a=55-65/.test(tb.href || ''), '③ [최근 거래 더 보기]도 같은 면적 조건', tb && tb.href);
    const none = await AV.tradesFor('apt', { code: '99999', months: 6, amin: 100, amax: 104.99 }, E);
    t(Array.isArray(none) && !none.length && none.areaNone && none.areaNone.other > 0, '③ 그 면적 거래가 없으면 빈 묶음 + 다른 면적 거래 수(대신 보여 주지 않음)', none && none.areaNone);
    /* area_trades 도구: 없으면 없다고 */
    const save = globalThis.JDJ_AVIEW; globalThis.JDJ_AVIEW = { tradesFor: (k, q) => AV.tradesFor(k, Object.assign({}, q, { code: '99999' }), E) };
    const r = await AT.TOOLS.area_trades.run({ kind: 'apt', deal: 'sale', region: '시험구', area_min: 100, area_max: 104.99, months: 6 }, E);
    t(r && !r.ok && r.value && /없어요/.test(r.value.head) && r.value.area_none, '③ area_trades — 그 면적 거래 없음을 그대로(다른 면적 값 없음)', r);
    const r2 = await AT.TOOLS.area_trades.run({ kind: 'apt', deal: 'sale', region: '시험구', area: 59, months: 6 }, E);
    t(r2 && r2.ok && (r2.tradeTables || []).some(g => g.area_band && g.area_band.lo === 55), '③ area_trades area 59 → 59㎡대 표 + 면적대 표시', r2 && (r2.tradeTables || []).map(g => g.area_band));
    AQ.meta('area_trades', { kind: 'apt', area: 59 }, r2);
    t(r2.meta && r2.meta.kind === 'apt' && r2.meta.area && r2.meta.area.lo === 55, '③ 결과 표시(meta): 종류·면적대', r2.meta);
    globalThis.JDJ_AVIEW = save; }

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

  /* ---------- ⑤ 화면 붙이기 직전 검사 ---------- */
  { const req = AQ.reqOf(['부산 사하구 다대동 연립·다세대 매매 최근 1년, 단독은 빼줘.']);
    const res = [{ tool: 'area_trades', args: { kind: 'house', region: '사하구' }, r: { ok: true, tradeTables: [{ cap: '단독' }] } }, { tool: 'area_trades', args: { kind: 'villa', region: '사하구' }, r: { ok: true, tradeTables: [{ cap: '빌라' }] } }];
    const K = AQ.keep(res, req); t(K.results.length === 1 && K.results[0].args.kind === 'villa' && K.dropped[0].why === 'kind', '⑤ 뺀 종류 결과는 화면 재료에서 뺌', K); }
  { const req = AQ.reqOf([AREA_Q[0]]);
    const res = [{ tool: 'area_trades', args: { kind: 'apt', region: '강북구' }, r: { ok: true, tradeTables: [{ cap: '전체 면적' }] } }, { tool: 'area_trades', args: { kind: 'apt', region: '강북구', area_min: 55, area_max: 64.99 }, r: { ok: true, tradeTables: [{ cap: '59', area_band: { lo: 55, hi: 64.99 } }] } }];
    const K = AQ.keep(res, req); t(K.results.length === 1 && K.results[0].r.tradeTables[0].cap === '59' && K.dropped[0].why === 'area', '⑤ 면적대 없는(모든 면적) 거래 표는 화면에서 뺌', K); }
  { const req = AQ.reqOf(['천안시 서북구 공장 십억에 나왔는데 싼 거야?']);
    const K = AQ.keep([{ tool: 'price_check', args: { kind: 'apt' }, r: { ok: true } }, { tool: 'area_trades', args: { kind: 'factory' }, r: { ok: true } }, { tool: 'comm_loan', args: { kind: 'factory' }, r: { ok: true } }], req);
    t(K.results.length === 2 && K.dropped[0].tool === 'price_check', '⑤ 공장 질문에 아파트 자료는 화면에서 뺌', K); }
  { const req = AQ.reqOf(['해운대구 아파트 시세']); const K = AQ.keep([{ tool: 'calc_card', args: {}, r: { ok: true } }, { tool: 'rule_info', args: {}, r: { ok: true } }], req);
    t(K.results.length === 2, '⑤ 종류가 없는 도구(계산·규정)는 그대로', K); }
  { const h = require('fs').readFileSync(require('path').join(__dirname, '..', 'assistant', 'index.html'), 'utf8');
    t(/<script src="\.\.\/assets\/asst-req\.js\?v=\w+"><\/script>/.test(h), '내 비서 화면이 asst-req.js 를 불러옴'); }
  console.log(`v2-req-match: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
