/* 첫 실제 AI 시험(Actions '실제 AI 시험' 48487261205, 2026-12-10 15:31 KST — 30발화 정상 23·p50 12.3초·p95 24.7초) 후속 회귀(engine #239)
   ① 실패 7건 원인별: 도구 질문 숫자 확인(단위 없이 말한 월세·'두 달')·전월세+현금·분양가−현금·일반공급 가점/추첨·갈아타기 세금·재개발 빌라 이어받기·되물음(집 수)
   ② 속도: 미리 계산(규칙 도구 결과를 첫 요청에 붙여 서버 왕복 1번 생략)·도구 동시 실행·숫자 검증 재시도는 크게 깨질 때만·'빌라'만으로 Sol 안 감
   ③ 사이트 화면 자동 점검(12/10 05:45Z) 실패: 공개 전 자료(지하철 출구·미세먼지) 404 · 음성 답 방식 단추 44px
   node tools/asst-speed-live-test.js — 바깥 호출 없음(가짜 서버·고정 자료), 비용 0원 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const R = require('./assistant-eval/run.js'), TL = require('../assets/assistant-tools.js'), LLM = require('../assets/llm-gateway.js'), HYB = require('../assets/assistant-hybrid.js');
const G = require('../assets/guide-core.js'), AT = require('../assets/asst-topics.js'), CY = require('../chungyak/cy-engine.js'), EVL = require('../assets/asst-llm-eval.js'), GR = require('./ai-live/grade.js');
let ok = 0, bad = 0;
const check = (name, cond, info) => { if (cond) ok++; else { bad++; console.log('  실패:', name, info !== undefined ? JSON.stringify(info).slice(0, 400) : ''); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const E = Object.assign(R.envOf(), { rules: R.rulesOf() });
  const T = async (tool, q) => TL.run({ tool, args: { q } }, E);
  const card = h => ({ r: 'b', k: 'card', t: h }), U = t => ({ r: 'u', t });

  /* ---------- ① 실패 7건 ---------- */
  /* J07·J10: 단위 없이 말한 값('월세 1억에 150'·'월세 300')을 실제 AI 가 '150만 원'으로 옮긴 도구 질문, '두 달' → '2개월' — 예전엔 ask_user(q)로 막혀 되물음 */
  let g = HYB.groundArgs('consult_topic', { q: '상가 8억 원, 월세 300만 원, 공실 2개월 가정 수익률' }, ['공실 두 달 가정', '월세 300 받을 상가 8억이면?'], [], { today: '2026-12-10' });
  check('J10 도구 질문: 월세 300 → 300만 원 · 두 달 → 2개월 은 사용자 값', !g.miss.length && g.args.q, g);
  g = HYB.groundArgs('consult_topic', { q: '전세 5억과 보증금 1억 월세 150만 원 비교, 현금 4억 있어' }, ['현금 4억 있어', '전세 5억 월세 1억에 150 비교'], [], { today: '2026-12-10' });
  check('J07 도구 질문: 월세 150 → 150만 원 은 사용자 값', !g.miss.length, g);
  g = HYB.groundArgs('consult_topic', { q: '상가 8억 월세 300만 원 공실 5개월' }, ['월세 300 받을 상가 8억이면?'], [], { today: '2026-12-10' });
  check('지어낸 조건(말하지 않은 공실 5개월)은 그대로 막음', g.miss.indexOf('q') >= 0, g);
  g = HYB.groundArgs('consult_topic', { q: '상가 8억 월세 400만 원' }, ['월세 300 받을 상가 8억이면?'], [], { today: '2026-12-10' });
  check('말하지 않은 금액(400만 원)은 그대로 막음', g.miss.indexOf('q') >= 0, g);
  let x = await T('consult_topic', '상가 8억 원, 월세 300만 원, 공실 두 달 가정 수익률');
  check("J10 '8억 원,'(원 뒤 쉼표)도 매매가 — 공실 2달 3,000만 원·3.75%", x.ok && /3,000만 원/.test(x.value.head) && /3\.75%/.test(x.value.head), x.value);
  const yq = AT.answer('월세 300 받는 상가', null, { last: null, log: [] });
  check("수익률 되묻기 조사: '과 매매가을' → '매매가를'", yq && yq.ask && yq.ask.t === '매매가를 알려 주세요.', yq && yq.ask);
  x = await T('consult_topic', '전세 5억 월세 1억에 150 비교 현금 4억 있어');
  check('J07 전월세 비교 + 현금 4억 → 전세대출 1억 원(같은 전월세 상담 계산)', x.ok && /대출 1억 원/.test(x.value.head), x.value);
  x = await T('consult_topic', '전세 5억 월세 1억에 150 비교 현금 4억 있어 대출 이자 바뀌면?');
  check("J07 '대출 이자 바뀌면?' → 금리별 비교(현금이 함께 있어도)", x.ok && /금리가 바뀌면/.test(x.value.head) && /\d%/.test(JSON.stringify(x.value)), x.value);
  x = await T('consult_topic', '디에이치 반포124 일반분양가 3.3㎡당 9,768만 원…전용 84㎡ 33억 원대 무주택이고 현금 20억 있어');
  check("J01 분양가 33억 원대 − 현금 20억 → 약 13억 모자람(3.3㎡당 값은 집값으로 안 봄·'원대'는 어림)", x.ok && /약 13억 원이 모자라요/.test(x.value.head) && /약 33억/.test(x.value.head) && /^디에이치 반포124 분양가/.test(x.value.head), x.value);
  x = await T('consult_topic', '현금 3억으로 서울 집 살까');
  check('분양·청약 말이 없으면 모자라는 돈 카드 안 만듦', !x.ok || !/모자라요/.test(x.value.head), x);
  x = await T('rule_info', '일반공급은?');
  check('J02 일반공급 → 가점제·추첨제 비율(rule_info)', x.ok && /가점제와 추첨제/.test(x.value.head) && /추첨제 60%/.test(JSON.stringify(x.value.nums)), x.value);
  const lt = (fl, b) => CY.lottery(fl, b, '서울특별시').txt.replace(/\s/g, '');
  const nums = ((G.infoAnswer('일반공급은?', { tool: true }) || {}).nums || []).map(n => ({ k: n.k, v: n.v.replace(/\s/g, '') }));
  check('일반공급 비율 = 청약 엔진(cy-engine lottery)과 같은 값', nums[0].v.indexOf(lt(['투기과열지구'], 0)) >= 0 && nums[0].v.indexOf(lt(['투기과열지구'], 1)) >= 0 && nums[0].v.indexOf(lt(['투기과열지구'], 2)) >= 0
    && nums[1].v.indexOf(lt(['조정대상지역'], 2)) >= 0, [nums[0].v, nums[1].v, lt(['투기과열지구'], 2), lt(['조정대상지역'], 2)]);
  x = await T('rule_info', '은마 팔고 잠실주공5 사면? 대출 3억 남았어 세금까지 빼면?');
  check('J04 갈아타기 세금 → 양도세·취득세 두 가지(rule_info)', x.ok && /양도세/.test(x.value.head) && /취득세/.test(x.value.head), x.value);
  check('새 안내 2개는 실제 AI 도구에서만(규칙 경로 고민 고르기는 그대로 — 300문항 갈아타기 계산)', !G.infoAnswer('일반공급은?') && !G.infoAnswer('20억에 팔고 25억 집 사요 세금은?'));
  x = await T('consult_topic', '이 구역 언제 입주해? 빌라 매수 생각 중');
  check('J09 재개발 구역 이야기 뒤 빌라 매수 → 입주권 나오는 집인지(앞 말 붙인 미리 계산 질문)', x.ok && /입주권/.test(x.value.head), x.value);

  /* ---------- ② 미리 계산·기억한 조건 ---------- */
  const S = JSON.parse(read('assistant/llm-sample.json')), TS = EVL.turnsOf(S).slice(0, 30);
  const hits = {}; let hist = [], n = 0;
  for (const t of TS) {
    if (t.first) hist = (t.log || []).map(c => card(c.head));
    const pre = await HYB.preTools(t.t, { turns: hist.slice(-6) }, E); if (pre.length) n++;
    hits[t.sid + '#' + t.i] = pre.map(p => p.r.value.head).join(' / ');
    hist.push(U(t.t)); hist.push({ r: 'b', t: '(답)' });
  }
  check('실제 AI 표본 30발화 중 미리 계산 붙는 발화 18개 이상(서버 왕복 1번 생략)', n >= 18, n);
  check('미리 계산: J01#1 모자라는 돈 · J07#1 전세대출 1억 · J10#1 공실 3.75% · J09#1 입주권 · J02#2 일반공급 · J04#2 갈아타기 세금',
    /13억/.test(hits['J01#1']) && /대출 1억/.test(hits['J07#1']) && /3\.75%/.test(hits['J10#1']) && /입주권/.test(hits['J09#1']) && /일반공급/.test(hits['J02#2']) && /양도세/.test(hits['J04#2']), hits);
  check("미리 계산: 짧은 이어지는 말은 계산기 혼자 읽지 않음('현금 4억 있어'를 집 예산으로 · '대출 4억이면?'을 4억 집 담보로 X)", !/집까지 볼 수/.test(hits['J07#1']) && !/담보 기준/.test(hits['J10#2']), [hits['J07#1'], hits['J10#2']]);
  const pq = async (t, turns) => (await HYB.preTools(t, { turns: turns || [] }, E)).map(p => p.tool + ':' + p.r.value.head).join(' | ');
  check('미리 계산: 뉴스·금리·청약 일정·지역/단지 전월세 시세(해당 질문일 때만)', /news_rates:.*3\.25%/.test(await pq('기준금리 지금 얼마야?')) && /market_lookup:.*13억 5,000만/.test(await pq('잠실엘스 84 전세 시세 얼마야?'))
    && /presale_notice:/.test(await pq('서초 롯데캐슬 아트팰리스 청약 언제야?')) && !/market_lookup/.test(await pq('송파구 아파트 요즘 거래 많이 돼?')) && !/news_rates|market_lookup|presale_notice/.test(await pq('두 채 중 뭐부터 팔아?')));
  const kn = HYB.knownOf('한 채는 임대 중', { turns: [U('두 채 중 뭐부터 팔아?')] });
  check("기억한 조건: '두 채 중' → 집 수 2채('한 채는 임대 중'이 집 수를 1채로 덮지 않음)", /집 수 2채/.test(kn) && /임대/.test(kn), kn);
  check('기억한 조건: 현금·월세(단위 없이)·공실', /현금 20억/.test(HYB.knownOf('무주택이고 현금 20억 있어', {})) && /월세 1억에 150/.test(HYB.knownOf('전세 5억 월세 1억에 150 비교', {})) && /공실 두 달/.test(HYB.knownOf('공실 두 달 가정', {})));

  /* 창구: 미리 계산이 있으면 첫 요청이 round 2 + [사용자 글, 도구 부름, 도구 결과] — 서버 v101 이 그대로 받는 모양(llmItems) */
  const posts = [];
  const mk = fn => LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefabcdef1234', post: async b => { posts.push(JSON.parse(JSON.stringify(b))); return fn(b, posts.length); } });
  const preR = { tool: 'consult_topic', args: { q: '월세 300 받을 상가 8억이면? 공실 두 달 가정' }, r: await T('consult_topic', '월세 300 받을 상가 8억이면? 공실 두 달 가정') };
  let gw = mk(() => ({ ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.4, step: 'final', text: '공실 2달이면 1년 임대료는 3,000만 원, 수익률은 3.75%예요. 대출 조건도 볼까요?' }));
  let r = await gw.chat({ text: '공실 두 달 가정', turns: [U('월세 300 받을 상가 8억이면?')], today: '2026-12-10', known: '월세 300 · 공실 두 달', pre: [preR], preMs: 3 }, async () => { throw new Error('도구를 다시 부르면 안 됨'); });
  const p0 = posts[0];
  check('미리 계산: 서버 1번 왕복으로 최종 답(도구 고르기 왕복 생략)', r.ok && posts.length === 1 && r.rounds === 1 && r.lat.srv.length === 1 && r.lat.preN === 1, { r, n: posts.length });
  check('미리 계산 요청 모양: round 2 · items[0]=사용자 글(서버 llmUserMsg 와 같은 틀 + 기억한 조건) · function_call·function_call_output 짝(call_id 같음)',
    p0.round === 2 && !p0.start && p0.items[0].role === 'user' && /^<오늘>2026-12-10<\/오늘>\n<대화>\n사용자: 월세 300 받을 상가 8억이면\?\n<\/대화>\n<상태>없음<\/상태>\n<기억한 조건>월세 300 · 공실 두 달<\/기억한 조건>\n<새 문장>\n공실 두 달 가정\n<\/새 문장>$/.test(p0.items[0].content)
    && p0.items[1].type === 'function_call' && p0.items[1].name === 'consult_topic' && p0.items[2].type === 'function_call_output' && p0.items[2].call_id === p0.items[1].call_id, p0.items && p0.items.slice(0, 2));
  check('미리 계산 결과도 숫자 근거(3,000만·3.75%가 빠지지 않음)·결과 목록에 pre 표시', /3,000만 원/.test(r.text) && /3\.75%/.test(r.text) && r.results[0].pre === 1);
  const gsrc = read('tools/agent-backend.gs');
  check('서버 v101 도 받는 모양: round>1 은 items 그대로(llmItems 가 user·function_call·function_call_output 허용)', /if \(kind === 'plan' \|\| round === 1 \|\| \(fx && !Array\.isArray\(b\.items\)\)\) input = \[llmUserMsg/.test(gsrc) && /x\.type === 'function_call' && LLM_TOOL_NAMES\.indexOf\(x\.name\) >= 0/.test(gsrc) && /x\.role === 'user' && typeof x\.content === 'string'/.test(gsrc));
  check('서버 v102: <기억한 조건>(가림·300자) · 규칙 27(다시 묻지 않기·pre_ 결과로 바로 답·600자)', /const kn = s\.known \? aiMask\(String\(s\.known\), 300\)/.test(gsrc) && /<기억한 조건>\$\{kn\}<\/기억한 조건>/.test(gsrc) && /'27\. <기억한 조건>/.test(gsrc));
  /* 미리 계산 요청이 거절되면(bad) 붙이지 않은 보통 경로로 다시 — 답이 안 나오는 일 없음 */
  posts.length = 0;
  gw = mk((b, k) => k === 1 ? { ok: false, why: 'bad' } : { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'final', text: '조건을 알려 주세요.' });
  r = await gw.chat({ text: '공실 두 달 가정', turns: [], today: '2026-12-10', pre: [preR] }, async () => ({ ok: false }));
  check('미리 계산 거절(bad) → 보통 경로(round 1·start)로 다시 · 답 나옴', r.ok && posts.length === 2 && posts[1].round === 1 && posts[1].start && r.lat.preFail === 'bad', posts.map(p => p.round));
  /* Sol 은 미리 계산 안 붙임(추론 항목 모양) */
  posts.length = 0;
  gw = mk(() => ({ ok: true, live: true, tier: 'sol', model: 'gpt-6.2-sol', won: 1, step: 'final', text: '답이에요.' }));
  await gw.chat({ text: '양도세랑 대출 둘 다 알려줘 10억 팔고 12억 사요', turns: [], today: '2026-12-10', pre: [preR] }, async () => ({ ok: false }));
  check('Sol 질문은 미리 계산을 붙이지 않음(지금처럼 round 1)', posts[0].tier === 'sol' && posts[0].round === 1 && posts[0].start, posts[0] && posts[0].round);

  /* 여러 도구 동시 실행 */
  posts.length = 0;
  gw = mk((b, k) => k === 1 ? { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'tool', items: [{ role: 'user', content: 'x' }], calls: [{ call_id: 'a', name: 'danji_find', arguments: '{"name":"은마"}' }, { call_id: 'b', name: 'danji_find', arguments: '{"name":"잠실주공5단지"}' }, { call_id: 'c', name: 'rule_info', arguments: '{"q":"갈아타기 세금"}' }] }
    : { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'final', text: '두 단지를 찾았어요.' });
  const t0 = Date.now();
  r = await gw.chat({ text: '은마 팔고 잠실주공5 사면?', turns: [], today: '2026-12-10' }, async (name, a) => { await sleep(300); return { ok: true, value: { head: name + ' ' + JSON.stringify(a) } }; });
  const el = Date.now() - t0;
  check('여러 도구 동시 실행(300ms × 3 → 약 300ms) · 결과는 부른 순서대로', r.ok && el < 700 && r.lat.tool < 700 && posts[1].items.filter(i => i.type === 'function_call_output').map(i => i.call_id).join() === 'a,b,c', { el, tool: r.lat.tool });

  /* 숫자 검증 재시도: 한 문장만 빠지면 재시도 없이 그 문장만 뺌 · 크게 깨지면 지금처럼 한 번 더 */
  posts.length = 0;
  gw = mk(() => ({ ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'final', text: '전세로 가면 대출 1억 원이 필요해요. 전세 보증금은 돌려받지 못할 위험도 함께 봐야 하고, 보증보험 가입 여부를 계약 전에 확인하는 것이 좋아요. 월세는 연말정산 월세 세액공제를 받을 수 있는지도 확인해 보세요. 요즘 평균 금리는 4.2%예요. 다른 금리로도 볼까요?' }));
  r = await gw.chat({ text: '현금 4억 있어', turns: [U('전세 5억 월세 1억에 150 비교')], today: '2026-12-10' }, async () => ({ ok: false }));
  check('근거 없는 문장 1개(4.2%) → 재시도 없이 그 문장만 빼고 바로 답(서버 1번)', r.ok && posts.length === 1 && !r.fixed && !/4\.2%/.test(r.text) && /대출 1억 원/.test(r.text) && r.dropped.length === 1, { n: posts.length, text: r.text });
  posts.length = 0;
  gw = mk((b, k) => ({ ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'final', text: k === 1 ? '분담금은 2억 원이에요. 공사비가 7% 오르면 3억 원이 돼요. 확인해 볼까요?' : '분담금은 공사비·일반분양가로 정해져요. 확인해 볼까요?' }));
  r = await gw.chat({ text: '분담금 얼마나 나올까', turns: [], today: '2026-12-10' }, async () => ({ ok: false }));
  check('근거 없는 문장 2개 이상 → 지금처럼 숫자 검증 재시도 1번', r.ok && posts.length === 2 && posts[1].fix && r.fixed === 1, posts.length);

  /* 모델 나누기: '빌라'만으로 재개발로 세지 않음(J06 '이 빌라 전세 안전해?'가 Sol 약 54원·22초) */
  check("'이 빌라 전세 안전해?' → Luna", LLM.pickModel({ text: '이 빌라 전세 안전해?' }, 'chat').tier === 'luna');
  check("'재개발 구역 전세 끼고 사도 돼?' → 그대로 Sol(두 고민)", LLM.pickModel({ text: '재개발 구역 전세 끼고 사도 돼?' }, 'chat').tier === 'sol');

  /* 실제 AI 시험 결과에 속도 나눠 보기 */
  const sm = GR.summary([{ live: true, ok: true, ms: 4200, lat: { srv: [3900] }, pre: 1, won: 0.3, tools: [] }, { live: true, ok: true, ms: 8800, lat: { srv: [4100, 4300] }, pre: 0, won: 0.5, tools: [] }], {});
  check('시험 요약: 발화당 서버 왕복 평균·서버 1번 중간값·미리 계산 발화·5초 안 비율', sm.roundsAvg === 1.5 && sm.srvP50 === 4100 && sm.preN === 1 && sm.in5s === 50, sm);
  check('시험 실행기·화면 시험 고리: 서버 왕복별 ms·미리 계산 수를 결과에 남김', /lat: ans\.lat && typeof ans\.lat === 'object'/.test(read('tools/ai-live/run.js')) && /lat: tr\.lat \|\| \(r && r\.lat\) \|\| null, pre: tr\.pre \|\| 0/.test(read('assistant/index.html')));

  /* ---------- ③ 사이트 화면 자동 점검 ---------- */
  const N = require('../assets/near-core.js'), urls = [];
  N.setFetch(async u => { urls.push(u); return /bus\/index\.json$/.test(u) ? { t: {}, at: '20261109' } : null; });
  global.window = {};
  try {
    await N.air([127.05, 37.5], '/d/'); await N.exits('/d/');
    check('공개 전 자료(미세먼지 air/now.json·지하철 출구 subway/exit.json)는 화면에서 요청하지 않음(콘솔 404 → 자동 점검 실패)', !urls.some(u => /air\/now|subway\/exit/.test(u)), urls);
    N.setFetch(async u => { urls.push(u); return /bus\/index\.json$/.test(u) ? { t: {}, opt: { air: 1, exit: 1 } } : null; }); urls.length = 0;
    await N.air([127.05, 37.5], '/d/'); await N.exits('/d/');
    check('수집 쪽이 bus/index.json opt 를 붙이면 그때부터 요청', urls.some(u => /air\/now\.json$/.test(u)) && urls.some(u => /subway\/exit\.json$/.test(u)), urls);
  } finally { delete global.window; }
  const vs = read('assets/voice.js');
  check("음성 '소리+글로 답하기'·'글로만 답하기'·'읽기 멈추기' 누르는 칸 44px 이상", /\.jv-seg button\{[^}]*min-height:44px/.test(vs) && /\.jv-stop\{[^}]*min-height:44px/.test(vs) && !/min-height:36px/.test(vs));

  console.log(`asst-speed-live(실제 AI 시험 실패 7건·속도·화면 자동 점검): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.log('  실패: 실행 오류', e && e.stack); process.exitCode = 1; });
