/* 실제 AI 20~30턴 시험(12/10 Actions 48557220706 · 48571491913, 1,510발화) 실패 상위 원인 회귀 — 비용 0원, 바깥 호출 없음
   ① 이미 말한 조건 재질문: 정정('현금 9억 아니고 7억')·'연봉 1억 2천'·세금 예시의 '1주택'을 내 집 수로 · '…집 예산 연봉 5천만'의 연봉을 현금으로
   ② 지역 오인: '무주택'→무주군 · '예산 5억'→예산군 · 고령·음성·장수·영동대로(담보 비율·규제 지역이 바뀌어 숫자가 틀림)
   ③ 숫자 검증: 도구 날짜 '2026.02.12'의 '2월'을 근거 없는 숫자로 봐 '최고가 …' 문장이 지워지던 것(대상 전환 실패·재시도 비용)
   ④ 새 AI 상담 서버 → 구글 서버 자동 전환: 글 조각 없는 도구 왕복이 9초를 넘으면 abort · 처음 보는 코드 확인이 끊기면 기억 안 됨
   ⑤ 부동산 종류(아파트·빌라·상가·단독·건물·토지) × 주제(세금·갈아타기·전세·월세) 조합: 조건 기억·지역·세율
   node tools/ai-live-quality-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const R = require('./assistant-eval/run.js'), TL = require('../assets/assistant-tools.js'), HY = require('../assets/assistant-hybrid.js'), LG = require('../assets/llm-gateway.js');
const GC = require('../assets/guide-core.js'), HQ = require('../assets/home-query.js'), AST = require('../assets/asst-stream.js');
let ok = 0, bad = 0;
const check = (name, cond, info) => { if (cond) ok++; else { bad++; console.log('  실패:', name, info !== undefined ? JSON.stringify(info).slice(0, 400) : ''); } };
const KN = (users, t) => HY.knownOf(t || '다시', { users, turns: [] }).replace(/ \(사용자가 이미 말함.*$/, '');

(async () => {
  const E = Object.assign(R.envOf(), { rules: R.rulesOf() });
  const run = (tool, q) => TL.run({ id: 't', tool, args: { q } }, E);

  /* ① 조건 기억 */
  check('정정: 현금 9억 아니고 7억 → 7억', /현금 7억/.test(KN(['무주택이고 현금 7억, 연봉 1억 2천이에요.', '현금 9억으로 바꿔서 다시 계산해줘', '아 현금 9억 아니고 7억이에요. 다시 봐 주세요'])), KN(['현금 9억으로', '아 현금 9억 아니고 7억이에요']));
  check('정정: 연봉 5천 말고 6천 → 6천', /소득 6천/.test(KN(['연봉 5천 말고 6천이요'])));
  check('연봉 1억 2천 → 1억 2천(1억으로 자르지 않음)', /소득 1억 2천/.test(KN(['무주택이고 현금 5억, 연봉 1억 2천이에요.'])), KN(['무주택이고 현금 5억, 연봉 1억 2천이에요.']));
  check('세금 예시 질문의 1주택은 내 집 수 아님(무주택 유지)', !/집 수/.test(KN(['무주택이고 현금 3억', '5억 아파트 1주택 취득세 얼마야?'])) && /무주택 예/.test(KN(['무주택이고 현금 3억', '5억 아파트 1주택 취득세 얼마야?'])));
  check('내 말로 한 1주택은 집 수', /집 수 1채/.test(KN(['저는 1주택자인데 9억 아파트 취득세 얼마야?'])));
  check('보증금 5천(만 없이)도 기억', /보증금 5천/.test(KN(['빌라 보증금 5천에 월세 100이에요'])));
  check('정정 뒤 계산 질문에 붙는 조건은 정정된 값', HY.addKnown('살 수 있는 집 가격대', '그럼 제 돈으로 살 수 있는 집 가격대는?', { users: ['무주택이고 현금 5억, 연봉 9천만이에요.', '아 현금 5억 아니고 7억이에요.'], turns: [] }) === '살 수 있는 집 가격대 현금 7억 연봉 9천만 무주택');
  /* 12/10 실제 실패 재현: AI 가 계산기에 보낸 짧은 질문 + 이미 말한 조건 → 소득을 다시 묻지 않음 */
  const REASK = [
    [['무주택이고 현금 10억, 연봉 5천만이에요.'], '현금 10억으로 살 수 있는 집 예산', /연 소득 5,000만 원/],
    [['무주택이고 현금 7억, 연봉 1억 2천이에요.'], '현금 7억으로 살 수 있는 집 예산', /연 소득 1억 2,000만 원/],
    [['무주택이고 현금 5억, 연봉 5천만이에요.'], '현금 16억으로 다시 계산해줘', /연 소득 5,000만 원/],
    [['연봉 9천만이면 대출 얼마까지 돼?', '무주택이고 현금 3억이에요.'], '현금 4억으로 은평구 아파트 매매 예산 계산', /서울 은평구.*|연 소득 9,000만 원/]];
  for (const [users, q, want] of REASK) {
    const qq = HY.addKnown(q, q, { users, turns: [] }), r = await run('calc_card', qq), v = (r && r.value) || {};
    check(`재질문 없음: '${q}' (+${users[0].slice(0, 14)}…)`, r.ok && !(v.ask && /소득|현금/.test(v.ask.t || '')) && want.test(JSON.stringify(v)), { q: qq, head: v.head, ask: v.ask, why: r.why });
  }
  const M = GC.extract('현금 10억으로 살 수 있는 집 예산 연봉 5천만', { sgg: [], sido: [] });
  check("'…집 예산 연봉 5천만'의 5천만은 연봉(현금 아님)", (M.moneys || []).some(m => m.role === 'income' && m.v === 5000) && !(M.moneys || []).some(m => m.role === 'cash' && m.v === 5000), M.moneys);

  /* ② 지역 오인 — 전국 시·군·구(assets/bjd.json, 화면과 같은 사전) */
  const B = JSON.parse(read('assets/bjd.json'));
  const sido = Object.keys(B.sd).map(k => ({ name: B.sd[k][0], short: B.sd[k][1] }));
  const sgg = Object.keys(B.g).map(c => ({ code: c, name: B.g[c], sido: B.sd[c.slice(0, 2)][0], short: B.sd[c.slice(0, 2)][1] }));
  const rg = q => (GC.extract(q, { sgg, sido }).region || {}).name || '';
  const D = HQ.setDict(B), hq = q => { const x = HQ.region(q, D); return x.gus.map(g => g.name).concat(x.dongs.map(d => d.name)).join(','); };
  ['무주택이고 현금 3억, 연봉 5천만이에요. 집 살 수 있을까요?', '예산 5억으로 집 살 수 있어?', '집 예산 연봉 5천', '고령 부모님 모시고 살 집', '음성으로 물어봐도 돼?', '장수 비결이 뭐예요', '영동대로 근처 아파트', '고성능 보일러', '무주택자 청약']
    .forEach(q => check(`지역 아님: '${q}'`, !rg(q) && !hq(q), { gc: rg(q), hq: hq(q) }));
  [['충남 예산 아파트', '예산군'], ['예산 아파트 시세', '예산군'], ['무주 아파트 시세', '무주군'], ['충북 음성 아파트', '음성군'], ['고령군 아파트', '고령군'], ['증평 아파트', '증평군'], ['송파구 아파트', '송파구']]
    .forEach(([q, w]) => check(`지역 맞음: '${q}' → ${w}`, rg(q) === w && hq(q).split(',').indexOf(w) >= 0, { gc: rg(q), hq: hq(q) }));
  /* '영동'은 충북 영동군이자 다섯 시·군·구의 동 이름 — 정하지 않고 묻되 영동군이 첫 후보(총괄 2027-01-02) */
  check("'영동 아파트 시세'는 되묻고 영동군이 첫 후보", (() => { const c = (GC.extract('영동 아파트 시세', { sgg, sido }) || {}).cityChoice; return !!c && c.districts.length === 6 && c.districts[0].name === '영동군'; })());

  /* ③ 숫자 검증 — 도구 날짜 모양 */
  const src = [JSON.stringify({ value: { last: [{ date: '2026.11.26', amt: 40400 }], high: { date: '2026.02.12', amt: 41500, floor: 9 }, at: '202609' } })];
  check("날짜 '2026.02.12' → '2026년 2월 12일 4억 1,500만 원' 문장 유지", !LG.numGuard('최고가는 2026년 2월 12일 4억 1,500만 원(9층)이에요.', src).dropped.length);
  check("'202609' → '2026년 9월' 유지", !LG.numGuard('가장 최근 거래는 2026년 9월이에요.', src).dropped.length);
  check('근거 없는 숫자는 그대로 지움(1,100만 원 차이·31억)', LG.numGuard('최고가보다 1,100만 원 낮아요. 내년엔 31억이에요.', src).dropped.length === 2);
  check("'2026.02'가 소수 2026.02로 잘못 들어가 '2026.02'·'0.02' 같은 숫자를 허용하지 않음", LG.numGuard('집예보 자료로 수익률은 0.02%예요.', src).dropped.length === 1);

  /* ④ 새 서버 → 구글 서버 전환 */
  {
    const real = { st: global.setTimeout, ct: global.clearTimeout }, timers = new Map(); let tid = 0;
    global.setTimeout = (fn, ms) => { const id = ++tid; timers.set(id, { fn, ms }); return id; };
    global.clearTimeout = id => timers.delete(id);
    const fire = ms => [...timers.entries()].filter(([, x]) => x.ms === ms).forEach(([id, x]) => { timers.delete(id); x.fn(); });
    const enc = s => Buffer.from(s);
    const mk = (meta) => async (url, opt) => {
      const evs = []; let k = 0, wake = null, end = false;
      const push = s => { evs.push(enc(s)); if (wake) { const w = wake; wake = null; w(); } };
      if (meta) push('event: meta\ndata: {"srv":"wk"}\n\n');
      opt.signal.addEventListener('abort', () => { const w = wake; wake = null; if (w) w(new Error('AbortError')); });
      setImmediate(() => { fire(AST.FIRST_MS); setImmediate(() => { end = true; push('event: done\ndata: {"ok":true,"step":"tool","calls":[]}\n\n'); }); });   // 도구 왕복: 글 조각 없이 9초 넘어 끝남
      return { status: 200, headers: { get: () => 'text/event-stream' }, body: { getReader: () => ({ read: () => new Promise((res, rej) => {
        if (opt.signal.aborted) return rej(Object.assign(new Error('aborted'), { name: 'AbortError' }));
        if (k < evs.length) return res({ done: false, value: evs[k++] });
        if (end) return res({ done: true });
        wake = e => e ? rej(Object.assign(new Error('aborted'), { name: 'AbortError' })) : (k < evs.length ? res({ done: false, value: evs[k++] }) : res({ done: true })); }) }) } };
    };
    let gasN = 0;
    const T1 = AST.create({ fetch: mk(true), url: () => 'https://x.workers.dev', ep: () => 'worker', gas: async () => { gasN++; return { ok: true, text: 'g' }; } });
    const r1 = await T1.post({ action: 'llm' }, {});
    check('새 서버: meta 뒤 글 조각 없는 도구 왕복이 9초를 넘어도 구글로 전환하지 않음', r1.via === 'wk' && r1.step === 'tool' && gasN === 0, r1);
    const T2 = AST.create({ fetch: mk(false), url: () => 'https://x.workers.dev', ep: () => 'worker', gas: async () => { gasN++; return { ok: true, text: 'g' }; } });
    const r2 = await T2.post({ action: 'llm' }, {});
    check('새 서버: 응답 시작(meta)조차 9초 안에 없으면 그대로 구글 서버로', r2.via === 'gas-fb' && r2.wkWhy === 'timeout', r2);
    global.setTimeout = real.st; global.clearTimeout = real.ct;
    check('연결 확인(llmStatus)은 첫 확인(구글 서버에 묻기 최대 12초)을 기다림', AST.STATUS_MS >= 13000 && /body\.action === 'llmStatus' \? STATUS_MS : FIRST_MS/.test(read('assets/asst-stream.js')));
    const w = read('worker/src/index.js');
    check('새 서버: 처음 보는 코드 확인·기억은 ctx.waitUntil 안에서 끝까지(화면이 끊어도)', /const vp = gasVerify\([\s\S]{0,200}L\.learn[\s\S]{0,120}ctx\.waitUntil\(vp\);\s*const v = await vp;/.test(w));
    check('화면: asst-stream v2 이상', /asst-stream\.js\?v=([2-9]|\d\d)/.test(read('assistant/index.html')));
  }

  /* ⑤ 부동산 종류 × 주제 */
  const TYPES = { 아파트: '아파트', 빌라: '빌라', 상가: '상가', 단독: '단독주택', 건물: '꼬마빌딩', 토지: '토지' };
  const Q = { 세금: t => `${t} 5억에 사면 취득세 얼마예요?`, 갈아타기: t => `지금 사는 ${t} 팔고 8억짜리 아파트로 갈아타려면 돈이 얼마나 더 필요해요?`,
    전세: t => `${t} 전세 보증금 2억이면 대출 포함해서 들어갈 수 있어요?`, 월세: t => `${t} 보증금 5천에 월세 100이면 전세 2억이랑 뭐가 나아요?` };
  const NOPE = { 토지: ['전세', '월세', '갈아타기'], 상가: ['전세'], 건물: ['전세'] };
  const RES = { 아파트: 1, 빌라: 1, 단독: 1 };
  for (const [k, ty] of Object.entries(TYPES)) for (const [tp, f] of Object.entries(Q)) {
    if ((NOPE[k] || []).includes(tp)) continue;
    const users = ['무주택이고 현금 3억, 연봉 6천만이에요.', f(ty), '요즘 금리 어때요?'], kn = KN(users, '제 조건으로 다시 계산해 주세요');
    check(`${k}×${tp}: 앞 조건 기억(현금 3억·연봉 6천만·무주택)`, /현금 3억/.test(kn) && /소득 6천만/.test(kn) && /무주택 예/.test(kn) && !/집 수/.test(kn), kn);
    check(`${k}×${tp}: 지역 오인 없음`, !rg(users.join(' ')), rg(users.join(' ')));
    if (tp === '세금') {
      const q = f(ty);
      check(`${k}×세금: 주택 아님 판단(${RES[k] ? '주택' : '주택 아님'})`, HY.nonRes(q) === !RES[k]);
      if (RES[k]) { const r = await run('calc_card', HY.addKnown(q, q, { users: users.slice(0, 1), turns: [] })); check(`${k}×세금: 주택 취득세 1%(550만 원)`, r.ok && /550만 원/.test(r.value.head), r.value || r.why); }
      else {
        const c = await run('calc_card', HY.addKnown(q, q, { users: users.slice(0, 1), turns: [] })), i = await run('rule_info', q);
        check(`${k}×세금: 주택 계산기(1~3%) 몫 아님 → 안내 4.6%(2,300만 원)`, c.why === 'nomatch' && i.ok && /2,300만 원/.test(i.value.head) && /4\.6%/.test(i.value.head), { c: c.why, i: i.value && i.value.head });
      }
    }
    if (tp === '갈아타기') { const q = HY.addKnown(f(ty), f(ty), { users: users.slice(0, 1), turns: [] }), r = await run('calc_card', q); check(`${k}×갈아타기: 계산 결과(현금·소득 다시 안 물음)`, r.ok && !(r.value.ask && /(현금|가진 돈|소득|연봉)/.test(r.value.ask.t || '')), r.value || r.why); }
    if (tp === '전세') {
      check(`${k}×전세: 보증금 기억`, /보증금 2억/.test(kn), kn);
      const q = HY.addKnown(f(ty), f(ty), { users: users.slice(0, 1), turns: [] }), c = await run('calc_card', q), i = await run('rule_info', f(ty) + ' 현금 3억');
      check(`${k}×전세: 매매 대출 한도로 읽어 집값 되묻지 않음 → 전세 들어가기 안내`, c.why === 'nomatch' && i.ok && /전세 2억 원에 대출 없이 들어갈 수 있어요/.test(i.value.head), { c: c.why, need: c.need, i: i.value && i.value.head });
    }
    if (tp === '월세') check(`${k}×월세: 보증금·월세 기억`, /보증금 5천/.test(kn) && /월세 100/.test(kn), kn);
  }
  /* 전세·월세 들어가기(세입자 돈) — 매매로 오인하지 않음 */
  const RIN = [
    ['아파트 전세 보증금 2억이면 대출 포함해서 들어갈 수 있어요?', /보통 보증금의 80%인 1억 6,000만 원까지라 내 돈이 최소 4,000만 원/],
    ['빌라 전세 2억 들어가려면 대출 얼마나 받아야 돼? 현금 5천', /현금 5,000만 원에 전세대출 1억 5,000만 원을 더해/],
    ['전세 3억짜리 들어가고 싶은데 현금 5천이면 가능해?', /현금 5,000만 원으로는 1,000만 원 모자라요/],
    ['보증금 5천 월세 100짜리 방 구하려는데 현금 3천이면 돼?', /처음에 5,100만 원이 필요해서 현금 3,000만 원으로는 2,100만 원 모자라요/],
    ['오피스텔 보증금 1천에 월세 70 구하려고 해요', /처음에 약 1,070만 원/],
    ['전세대출 한도 얼마나 나와?', /보통 전세 보증금의 80%까지/]];
  for (const [q, want] of RIN) { const c = await run('calc_card', q), i = await run('rule_info', q); check(`전세·월세 들어가기: '${q}'`, c.why === 'nomatch' && i.ok && want.test(i.value.head), { c: c.why, need: c.need, i: i.value && i.value.head }); }
  for (const q of ['빌라 보증금 5천에 월세 100이면 전세 2억이랑 뭐가 나아요?', '전세 3억 살다가 8억 아파트 사려면?', '보증금 2억 돌려받을 수 있을까?', '집주인이 전세 보증금 3억에서 5% 올려 달래요', '전세 끼고 5억 아파트 사려면?'])
    check(`전세·월세 들어가기 아님(비교·매매·안전·인상): '${q}'`, ((GC.infoAnswer(q, { tool: true }) || {}).id) !== 'rent_in');
  /* 임차 의도 vs 매수 의도 판정(guide-core rentIntent) + 규칙 경로(실제 AI 안 씀)도 같은 답 */
  [['아파트 전세 보증금 2억이면 대출 포함해서 들어갈 수 있어요?', 'lease'], ['전세대출 한도 얼마나 나와?', 'lease'], ['보증금 5천 월세 100짜리 방 구하려는데 현금 3천이면 돼?', 'lease'], ['오피스텔 보증금 1천에 월세 70 구하려고 해요', 'lease'],
    ['전세 3억 살다가 8억 아파트 사려면?', 'buy'], ['전세 보증금 4억 빼서 집 사려는데 얼마까지 돼?', 'buy'], ['전세 끼고 5억 아파트 사려면?', 'buy'], ['전세에서 매매로 갈아타려면 얼마까지 돼?', 'buy'], ['보증금 4억에 전세대출 1억 있고 현금 1억이면 집 살 수 있어?', 'buy'],
    ['아 전세대출은 4억이야', 'other'], ['빌라 보증금 5천에 월세 100이면 전세 2억이랑 뭐가 나아요?', 'other'], ['보증금 2억 돌려받을 수 있을까?', 'other'], ['집주인이 전세 보증금 3억에서 5% 올려 달래요', 'other'], ['송파구 아파트 시세', '']]
    .forEach(([q, w]) => check(`의도 판정 ${w || '없음'}: '${q}'`, GC.rentIntent(q) === w, GC.rentIntent(q)));
  for (const [q, want] of RIN) {
    const c = await R.converse([q], R.envOf());
    check(`규칙 경로도 임차 답(집값 안 물음): '${q}'`, want.test(c.text) && !/집값\(매매가\)/.test(c.text), { route: c.route, text: String(c.text).slice(0, 160) });
  }
  /* 채점 AI 공정성: 오늘 날짜를 알려 주고 도구 결과의 기준일·근거를 앞에(잘려서 '도구에 없는 기준일'로 감점되던 것) */
  { const SIM = require('./ai-live/sim.js'); let sent = '';
    const fk = async (url, opt) => { sent = JSON.parse(opt.body).input || JSON.stringify(JSON.parse(opt.body)); return { ok: true, status: 200, json: async () => ({ output: [{ content: [{ type: 'output_text', text: '{"intent":2,"context":2,"natural":2,"expert":2,"wrong":false,"push":false,"why":""}' }] }], usage: { input_tokens: 1, output_tokens: 1 } }) }; };
    const big = JSON.stringify({ tool: 'acq_tax', ok: true, value: { total: 440, note: 'x'.repeat(900) }, basis: ['세율 1.1%'], asOf: '세법 기준일 2026-11-21' });
    const jr = await SIM.judgeTurn('k'.repeat(30), { name: 'p', facts: 'f' }, [], '취득세?', { text: '440만 원이에요', res: [{ tool: 'acq_tax', r: big }] }, '', fk);
    const ss = typeof sent === 'string' ? sent : JSON.stringify(sent);
    check('채점 AI: 오늘 날짜·도구 기준일(긴 결과에서도) 전달', jr.ok === true && /오늘\(한국 시각\): 20\d\d-\d\d-\d\d/.test(ss) && /기준일: 세법 기준일 2026-11-21/.test(ss), ss.slice(0, 300)); }
  /* 채점 AI 공정성 2(12/12): 몇 턴 전에 사용자가 말한 조건도 채점 AI 가 봄(S083 '연소득 1억'·S089 '보증금 5억' 을 '대화에 없던 정보'로 감점하던 오판) · 법정상속분 참고 · 지어낸 기억은 따로 셈 */
  { const SIM = require('./ai-live/sim.js'); let sent = '';
    const fk2 = txt => async (url, opt) => { sent = JSON.parse(opt.body).input; return { ok: true, status: 200, json: async () => ({ output: [{ content: [{ type: 'output_text', text: txt }] }], usage: { input_tokens: 1, output_tokens: 1 } }) }; };
    const H = [{ r: 'u', t: '마포 쪽 상가 10억 보고 있어요. 연소득 1억, 기존 대출은 없어요.' }].concat(Array.from({ length: 8 }, (_, i) => [{ r: 'b', t: '답 ' + i }, { r: 'u', t: '질문 ' + i }]).flat());
    await SIM.judgeTurn('k'.repeat(30), { name: 'p', facts: 'f' }, H, '상가 대출부터 볼게요', { text: '말씀하신 소득 1억 원은 기억하고 있어요.', res: [] }, '', fk2('{"intent":2,"context":2,"natural":2,"expert":2,"wrong":false,"push":false,"fakemem":false,"why":""}'));
    check('채점 AI: 9턴 전 사용자 말(연소득 1억)도 전달', /사용자가 이 대화에서 앞서 말한 것\(전부\)[^]*연소득 1억/.test(sent), String(sent).slice(0, 300));
    const jm = await SIM.judgeTurn('k'.repeat(30), { name: 'p', facts: 'f' }, H, 'x', { text: '말씀하신 연봉 9천', res: [] }, '', fk2('{"intent":2,"context":2,"natural":2,"expert":2,"wrong":false,"push":false,"fakemem":true,"why":"x"}'));
    check('채점 AI: 지어낸 기억은 따로 실패로', jm.fails.indexOf('채점: 말하지 않은 조건을 기억한다고 함') >= 0 && jm.ok === false, jm.fails);
    /* 58 문서 2장(대표 12/12): '자료로 확인할 수 없어요'로 끝낸 답은 불합격 — 채점 도구 자체 검증(고의 오답이 잡히는지) */
    const jn = await SIM.judgeTurn('k'.repeat(30), { name: 'p', facts: 'f' }, [], '서울에서 제일 비싼 건물은?', { text: '서울에서 가장 비싼 건물 순위는 집예보 자료로 확인할 수 없어요.', res: [] }, '', fk2('{"intent":0,"context":2,"natural":2,"expert":0,"wrong":false,"push":false,"fakemem":false,"nodata":true,"why":"자료 없음으로 끝냄"}'));
    check('채점 AI(58 문서): 자료 없음으로 끝낸 답 → 불합격(채점: 자료 없음으로 끝냄)', jn.ok === false && jn.fails[0] === '채점: 자료 없음으로 끝냄' && /nodata/.test(SIM.JUDGE_SYS || '') && /가진 자료/.test(SIM.JUDGE_SYS || ''), { fails: jn.fails });
    const jy = await SIM.judgeTurn('k'.repeat(30), { name: 'p', facts: 'f' }, [], '서울에서 제일 비싼 건물은?', { text: '최근 1년 서울 통건물 실거래 1위는 종로구 중학동 대지 6,720㎡ 9,612억 원(2026.10 계약)이에요.', res: [] }, '', fk2('{"intent":2,"context":2,"natural":2,"expert":2,"wrong":false,"push":false,"fakemem":false,"nodata":false,"why":""}'));
    check('채점 AI(58 문서): 가진 자료로 구체적으로 답하면 합격', jy.ok === true && jy.nodata === false, jy);
    const jx = await SIM.judgeTurn('k'.repeat(30), { name: 'p', facts: 'f' }, [], '주변에 비슷한 가격의 다른 부동산은?', { text: '전세 9억과 비슷한 가격으로 강남구 오피스텔 매매 9억 원 거래가 있어요.', res: [] }, '', fk2('{"intent":1,"context":2,"natural":2,"expert":0,"wrong":true,"push":false,"fakemem":false,"nodata":false,"mix":true,"why":"전세금 기준으로 매매 사례"}'));
    check('채점 AI(코디네이터 12/12): 가격 종류 섞어 비교 → 불합격(채점: 가격 종류 섞어 비교)', jx.ok === false && jx.fails[0] === '채점: 가격 종류 섞어 비교' && /mix\(가격 종류 섞음/.test(SIM.JUDGE_SYS), jx.fails);
    check('채점 AI: 법정상속분 질문엔 민법 1.5배 참고', /1\.5배/.test(SIM.refsOf('어머니와 제 법정상속분')) && SIM.refsOf('강남 아파트 시세') === '', SIM.refsOf('법정상속분'));
    let us = ''; await SIM.userTurn('k'.repeat(30), { name: 'p', facts: 'f', style: 's', goals: 'g' }, [{ r: 'u', t: '대출 6억을 쓴다고 보고 계산해 주세요' }].concat(Array.from({ length: 12 }, (_, i) => ({ r: i % 2 ? 'u' : 'b', t: 't' + i }))), 13, 25, async (u, o) => { us = JSON.parse(o.body).input; return { ok: true, status: 200, json: async () => ({ output: [{ content: [{ type: 'output_text', text: '{"say":"네","act":"answer","expect":"x"}' }] }], usage: {} }) }; });
    check('사용자 역할 AI: 자기가 앞서 말한 것 전부(대출 6억) 기억', /이미 말한 것[^]*대출 6억/.test(us), String(us).slice(0, 200)); }
  /* 되물음 채점 정밀화(12/12 — 1·2차 41건 중 다수 오판) */
  { const G = require('./ai-live/grade.js');
    [[['연소득은 아직 모르겠고, 현금 1억 5천으로 정정할게요'], '부부 합산 세전 연 소득은 얼마인가요?', []],
     [['현금 3억 있어요'], '지금 바로 쓸 수 있는 현금은 3억 원 외에 따로 있나요?', []],
     [['현금 3억 있어요'], '대여 후 남겨둘 비상자금부터 정해볼까요, 아니면 월 현금 흐름부터 점검해 볼까요?', []],
     [['집은 2채입니다'], '“취득세 주택 수가 몇 채로 산정되는지 알려 주세요.”라고 물어보세요.', []],
     [['현금 1억이면 상가 경매 가능?'], '현금 보유액은 이미 알려주셨으니 다시 묻지 않을게요. 빌라 지역을 알려주실래요?', []],
     [['현금 1억이면 상가 경매 가능?'], '가진 현금은 얼마인가요?', ['현금']],
     [['저희 부부 명의로는 이 송파 아파트 한 채뿐이고 25년 보유'], '우리 세대(함께 사는 가족)가 가진 집이 이 집 하나뿐인가요?', ['집 수']],
     [['연봉 7천이에요'], '연봉이 어느 정도인지 알려 주시면 계산할게요.', ['소득']]]
      .forEach(([prev, a, want]) => { const got = G.reasked(a, prev); check(`되물음 채점: '${a.slice(0, 30)}' → ${want.join() || '아님'}`, JSON.stringify(got) === JSON.stringify(want), got); }); }
  check('실제 AI 시험 실행기: 실제 AI 답이 30번 연달아 없으면 멈춤(서버 시험 하루 한도 헛돌기 방지)', /failRun >= 30\) \{ stop = stop \|\| 'server:notlive30/.test(read('tools/ai-live/run.js')));
  check('acq_tax 도구 설명: 주택 전용·비주택은 rule_info 또는 kind 종류별 세율(정확성 전수 #78)(600자 안)', (/주택\(아파트·빌라·단독·다가구\) 전용/.test(TL.TOOLS.acq_tax.d) || /kind: apt 아파트[^]*offi 오피스텔·comm 상가·building 건물·land 토지·farmland 농지\(주택 아님/.test(TL.TOOLS.acq_tax.d)) && (TL.TOOLS.acq_tax.t + TL.TOOLS.acq_tax.d).length < 600);

  console.log(`ai-live-quality(실제 AI 20~30턴 실패 원인 회귀): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
