/* 질문 조건의 출처(대표 2027-01-02 '제주도에서 가장 비싼 아파트는?'에 프로그램이 앞에서 말한 84㎡·5억 이하를 넣어 13억 대신 5억을 1위로 답함)
   실행: node tools/rank-carry-test.js   (기본은 시·도마다 12개·시·군·구마다 1개 조합을 돌아가며, ALL=1 이면 모든 지역에 모든 조합, FEW=1 이면 시·도만, ONLY=지역 이름이면 그곳만 모든 조합)
   17개 시·도와 모든 시·군·구 × 종류 × 거래 × 조건(금액·면적·기간·신규/갱신) × 말의 꼴(새 질문·이어 묻기·정정·부정). AI 는 가짜라 유료 호출 없음.
   AI 가 바르게 부른 경우와 잘못 부른 경우를 따로 세고, 도구에 실제로 들어간 칸을 정답 칸과 견줌. 자료 값의 맞고 틀림은 이 시험의 범위가 아님 */
'use strict';
const path = require('path'), DIR = process.env.ASSETS || path.join(__dirname, '..', 'assets'), A = f => require(path.join(DIR, f)), B = global.JDJ_BJD = A('bjd.json');
const V2 = A('assistant-v2.js'), T = A('assistant-tools.js'), LLM = A('llm-gateway.js'), G = A('guide-core.js'), TAX = require(path.join(DIR, '..', 'tax', 'tax-engine.js')), ADJ = require(path.join(DIR, '..', 'tax', 'adjusted-areas.js'));
const S = Object.keys(B.g).map(c => { const sd = B.sd[c.slice(0, 2)] || []; return { code: c, name: B.g[c], sido: sd[0], short: sd[1] || '' }; }).filter(x => x.sido), SD = [...new Map(S.map(x => [x.sido, { name: x.sido, short: x.short }])).values()];
let ok = 0, bad = 0; const C = { right: [0, 0], wrong: [0, 0], carry: [0, 0], leak: 0, none: 0 }, t = (c, n, x) => { if (c) ok++; else { bad++; if (bad <= (+process.env.SHOW || 20)) console.log('실패 ' + n, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } return !!c; };
const ASOF = '최근 3개월(2026.10.01~2026.12.31 계약 — 그 기간에 실제 계약이 있는 단지) 국토교통부 실거래(집예보 집계)';
/** turns: [{ q, calls: [[도구, 칸], …차례대로], say }] → 마지막 턴에 실제로 실행된 도구 칸 */
async function talk(TURNS) { const turns = [], users = []; let step = 0, cur = null, k = 0;
  const TL = { NAMES: Object.keys(T.TOOLS), TOOLS: T.TOOLS, lifeArea: T.lifeArea, checkCall: T.checkCall, run: async c => { cur.ran.push([c.tool, JSON.parse(JSON.stringify(c.args))]); return { ok: true, tool: c.tool, value: { head: '결과', rows: ['1. 가동 가나아파트 — 139.5㎡ 13억 원 (2026.10.24 계약)', '2. 나동 다라아파트 — 126㎡ 11억 9,000만 원 (2026.10.12 계약)'], total: 40, sort_basis: '최근 거래가(총액) 높은 순' }, asOf: ASOF, basis: [] }; } };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; (b.items || []).forEach(i => { if (i && i.type === 'function_call_output') cur.outs.push(String(i.output || '')); }); const c = cur.calls[step++];
    return c ? { ok: true, live: true, tier: 'luna', model: 'x', won: 0, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c' + (++k), name: c[0], args: JSON.parse(JSON.stringify(c[1])), arguments: JSON.stringify(c[1]) }] } : { ok: true, live: true, tier: 'luna', model: 'x', won: 0, step: 'final', text: cur.say || '1위는 가나아파트 13억 원이에요.' }; } });
  const v = V2.create({ gw, retryMs: 0, E: { G, sggList: S, sidoList: SD, today: '2027-01-02', T: TAX, ADJ, L: A('loan-core.js') }, TL });
  for (const x of TURNS) { cur = { ran: [], outs: [], calls: x.calls || [], say: x.say }; step = 0; const r = await v.handle(x.q, null, { turns: turns.slice(), users: users.slice() }); cur.text = (r && r.msgs && r.msgs[0].hy && r.msgs[0].hy.t) || ''; turns.push({ r: 'u', t: x.q }, { r: 'b', t: cur.text }); users.push(x.q); } return cur; }
/* 종류별 순위 도구와 말 */
const KINDS = [['아파트', 'region_rank', {}], ['빌라', 'nonres_rank', { kind: 'villa' }], ['오피스텔', 'nonres_rank', { kind: 'offi' }], ['단독주택', 'nonres_rank', { kind: 'house' }], ['상가', 'nonres_rank', { kind: 'shop' }], ['건물', 'nonres_rank', { kind: 'building' }], ['토지', 'nonres_rank', { kind: 'land' }]].filter(x => T.TOOLS[x[1]] && (!x[2].kind || !(T.TOOLS[x[1]].args.kind || {}).in || T.TOOLS[x[1]].args.kind.in.indexOf(x[2].kind) >= 0));
const TR = [['매매', 'rank', {}], ['매매 거래', 'area_trades', { deal: 'sale' }], ['전세', 'area_trades', { deal: 'rent', lease: 'jeonse' }], ['월세', 'area_trades', { deal: 'rent', lease: 'wolse' }]], AK = { 아파트: 'apt', 빌라: 'villa', 오피스텔: 'offi', 단독주택: 'house', 상가: 'shop', 건물: 'building', 토지: 'land' };
/* 조건: [이름, 앞 말의 조건 글, 칸, 새로 정정한 글, 정정한 칸] */
const CONDS = [['금액 상한', '5억 이하', { hi: 50000 }, '3억 이하', { hi: 30000 }], ['금액 하한', '3억 이상', { lo: 30000 }, '7억 이상', { lo: 70000 }], ['면적', '전용 84㎡', { area: 84 }, '전용 59㎡', { area: 59 }], ['면적과 금액', '전용 84㎡ 5억 이하', { area: 84, hi: 50000 }, '전용 59㎡ 3억 이하', { area: 59, hi: 30000 }], ['기간', '최근 1년', { months: 12 }, '최근 6개월', { months: 6 }], ['신규 계약', '신규 계약', { renew: 'new' }, '갱신 계약', { renew: 'renew' }]];
const colsOf = (tool, c) => { const a = (T.TOOLS[tool] || {}).args || {}, o = {}, first = L => L.find(k => a[k]); for (const k of Object.keys(c)) { const c0 = k === 'hi' ? first(['price_max', 'max']) : k === 'lo' ? first(['price_min', 'min']) : k === 'area' ? first(['area']) : a[k] ? k : null; if (!c0) return null; o[c0] = c[k]; } return o; };
const WATCH = ['area', 'area_min', 'area_max', 'price_min', 'price_max', 'min', 'max', 'months', 'renew', 'near'], pick = a => { const o = {}; WATCH.forEach(k => { if (a && a[k] != null) o[k] = a[k]; }); return JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]])); };
async function one(rg, [kw, rt, kx], [tw, tt, tx], [cn, cq, cx, nq, nx]) {
  const tool = tt === 'rank' ? rt : 'area_trades', base = tt === 'rank' ? Object.assign({ region: rg, metric: 'hi' }, kx) : Object.assign({ region: rg, kind: AK[kw] }, tx), old = colsOf(tool, cx), neu = colsOf(tool, nx); if (!old || !neu) return 0;
  const a0 = (T.TOOLS[tool].args || {}), fits = (T.TOOLS[tool].args.kind && T.TOOLS[tool].args.kind.in) ? T.TOOLS[tool].args.kind.in.indexOf(base.kind) >= 0 : true; if (!fits) return 0; if (cn === '신규 계약' && !/전세|월세/.test(tw)) return 0;
  const pre = { q: `서울 마포구 ${kw} ${tw === '매매 거래' ? '매매' : tw} ${cq}`, calls: [[tool, Object.assign({}, base, { region: '서울 마포구' }, old)]] }, w = tw === '매매 거래' ? '매매' : tw, tag = `${rg} ${kw} ${tw} · ${cn}`, P = x => [tool, Object.assign({}, base, x)];
  const ask = async (form, q, want, rightCalls, wrongCalls, type) => { for (const [who, calls] of [['바르게', rightCalls], ['잘못', wrongCalls]]) { if (!calls) continue; const r = await talk([pre, { q, calls }]), L = r.ran.filter(x => x[0] === tool), key = type === 'carry' && who === '바르게' ? 'carry' : who === '바르게' ? 'right' : 'wrong'; C[key][1]++;
      const leak = L.filter(x => pick(x[1]) !== pick(want)); let good; if (who === '바르게') good = L.length > 0 && !leak.length; else { good = !leak.length; if (!L.length) C.none++; } if (leak.length) C.leak++; if (good) C[key][0]++;
      t(good, `${tag} · ${form} · AI 가 ${who} 부름 — ${q}`, [want, L.map(x => x[1]), (r.outs.join(' ').match(/"ok":false.{0,300}/) || [''])[0]]); } };
  const carr = (x, said) => Object.assign({}, x, { carry_said: said }), sq = tt === 'rank' ? `${rg}에서 가장 비싼 ${kw}는?` : `${rg} ${kw} ${w} 시세 알려줘`;
  await ask('새 질문', sq, {}, [P({})], [P(old), P({})]);
  await ask('새 질문(앞 조건을 우김)', sq, {}, null, [P(old), P(old), P(old)]);
  await ask('이어 묻기', `같은 조건으로 ${rg}는?`, old, [P(carr(old, '같은 조건으로'))], [P(old), P(carr(old, '같은 조건으로'))], 'carry');
  await ask('대상만 바꿈', `${rg}는?`, old, [P(carr(old, `${rg}는?`))], [P({}), P(carr(old, `${rg}는?`))], 'carry');
  await ask('정정', `${rg} ${kw} ${w} ${cq} 말고 ${nq}`, neu, [P(neu)], [P(old), P(neu)]);
  await ask('부정', `${rg} ${kw} ${w} ${cq} 말고 전체에서`, {}, [P({})], [P(old), P({})]);
  await ask('이번 말의 조건', `${rg} ${kw} ${w} ${nq}`, neu, [P(neu)], [P(old), P(neu)]);
  return 1; }
(async () => { const T0 = Date.now(), full = [], skip = new Set(); let combos = 0;
  KINDS.forEach(k => TR.forEach(r => CONDS.forEach(c => full.push([k, r, c]))));
  const sg = S.filter(x => !S.some(y => y !== x && y.sido === x.sido && y.name.indexOf(x.name + ' ') === 0)).map(x => x.sido === x.name || /세종/.test(x.sido) ? x.sido : `${x.sido} ${x.name}`);
  const where = SD.map(x => [x.name === '제주특별자치도' ? '제주도' : x.name, 1]).concat(process.env.FEW ? [] : [...new Set(sg)].map(x => [x, 0]));
  if (process.env.PART) { const [i, k] = process.env.PART.split('/').map(Number); where.splice(0, where.length, ...where.filter((x, j) => x[1] && j % k === i)); }   /* 시·도 전체 조합을 나눠 돌림(rank-carry-N-test.js) */
  if (process.env.ONLY) where.splice(0, where.length, ...where.filter(x => x[0].indexOf(process.env.ONLY) >= 0));
  let n = 0; for (const [rg, all] of where) { const L = process.env.ALL || process.env.ONLY || process.env.PART ? full : Array.from({ length: all ? 12 : 1 }, (_, j) => full[(n * 7 + j * 29) % full.length]); n++; for (const [k, r, c] of L) { const y = await one(rg, k, r, c); if (y) combos++; else skip.add(`${k[0]} ${r[0]} ${c[0]}`); } }
  /* 이어받았으면 첫 문장에 밝히고, 아니면 말하지 않음 */
  const PQ = { q: '서울 마포구 전용 84㎡ 아파트 5억 이하 중 비싼 순', calls: [] };
  for (const sd of SD) { const r = await talk([PQ, { q: `같은 예산으로 ${sd.name}에서 가장 비싼 아파트는?`, calls: [['region_rank', { region: sd.name, metric: 'hi', price_max: 50000, carry_said: '같은 예산으로' }]], say: '1위는 가나아파트예요.' }]); t(/5억/.test(r.text.split('\n')[0]), `${sd.short} 이어받은 조건을 첫 문장에`, r.text.slice(0, 200));
    const r2 = await talk([PQ, { q: `${sd.name}에서 가장 비싼 아파트는?`, calls: [['region_rank', { region: sd.name, metric: 'hi' }]] }]); t(r2.ran.length && !/5억|84㎡|앞에서 말씀하신 조건/.test(r2.text), `${sd.short} 새 질문에는 앞 조건을 말하지 않음`, r2.text.slice(0, 200)); }
  /* 글: 기준 문구가 문장 속에 통째로 · 단지 수를 거래 건수로 */
  for (const [say, bads, good] of [[`1위는 가나아파트 13억 원이에요. 총 40건(${ASOF})이 집계됐어요.`, /그 기간에 실제 계약이 있는 단지|집예보 집계|40건/, /단지 40곳/], ['견준 거래는 총 40건이에요. 1위는 13억 원이에요.', /40건/, /단지 40곳/], [`${ASOF} 기준으로 1위는 가나아파트예요.`, /그 기간에 실제 계약이 있는 단지|집예보 집계/, /최근 3개월/]]) { const r = await talk([{ q: '제주도에서 가장 비싼 아파트는?', calls: [['region_rank', { region: '제주도', metric: 'hi' }]], say }]); const p = r.text.split('\n\n')[0]; t(!bads.test(p) && good.test(p), '순위 글 다듬기', r.text.slice(0, 300)); }
  console.log(`지역 ${where.length}곳 · 조합 ${combos}개 · ${Math.round((Date.now() - T0) / 1000)}초. 도구에 그 칸이 없어 만들지 않은 조합(통과로 세지 않음) ${skip.size}종${process.env.SHOW ? ': ' + [...skip].join(', ') : ''}`);
  console.log(`AI 가 바르게 부름 ${C.right[0]}/${C.right[1]} · AI 가 잘못 부름 ${C.wrong[0]}/${C.wrong[1]}(그중 끝까지 조회하지 않음 ${C.none}) · 바른 이어받기 ${C.carry[0]}/${C.carry[1]} · 잘못된 조건으로 조회 ${C.leak}건`);
  console.log(`질문 조건의 출처: 통과 ${ok}, 실패 ${bad}`); process.exit(bad ? 1 : 0); })();
