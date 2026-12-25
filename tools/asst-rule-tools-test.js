/* 내 비서 — 모든 자료·계산기를 실제 AI 도구로(대표 2026-12-10 10:41 ①②, engine #239 · 47 문서 11·12장) + 대량 시험에서 찾아 고친 오류 회귀
   node tools/asst-rule-tools-test.js — 바깥 호출 없음(가짜 AI·고정 자료), 비용 0원 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const R = require('./assistant-eval/run.js'), TL = require('../assets/assistant-tools.js'), LLM = require('../assets/llm-gateway.js'), HYB = require('../assets/assistant-hybrid.js');
const AN = require('../assets/asst-news.js'), RT = require('../assets/asst-rule-tools.js'), ACTX = require('../assets/asst-ctx.js'), HQ = require('../assets/home-query.js'), AT = require('../assets/asst-topics.js'), AM = require('../assets/asst-market.js');
const NF = require('./fixtures/asst-news.json');
let ok = 0, bad = 0;
const check = (name, cond, info) => { if (cond) ok++; else { bad++; console.log('  실패:', name, info !== undefined ? JSON.stringify(info).slice(0, 400) : ''); } };

(async () => {
  /* ① 오늘 뉴스·금리·오늘 거래(대표 12/10 실기기 P0) */
  const NE = { today: NF.today, news: async () => NF.news, market: async () => NF.market, loanRates: async () => NF.loanRates };
  const P0 = ['오늘 부동산 가장 중요한 뉴스는 뭐야?', '오늘 부동산 뉴스 알려줘', '오늘 집값 관련 주요 뉴스 정리해줘', '오늘 가장 중요한 부동산 소식은?', '요즘 부동산 이슈 뭐 있어?'];
  P0.forEach(q => check(`뉴스 질문 알아듣기: ${q}`, AN.topicOf(q) === 'news'));
  ['금리 오르면 집값 떨어질까?', '금리 5%면 대출 얼마', '모닝 브리핑 구독 가격', '은마 재건축 언제 돼?', '뉴스레터 알림 끄기'].forEach(q => check(`뉴스·금리 아님: ${q}`, !AN.topicOf(q), AN.topicOf(q)));
  const n1 = await AN.answer(P0[0], NE);
  check('뉴스 카드: 여러 언론이 다룬 순 첫 기사·언론사 수·원문 링크', n1 && /가장 많이 다룬/.test(n1.card.head) && n1.card.nums[0].v === '22곳' && n1.links.some(l => /^https:\/\//.test(l.href)), n1 && n1.card);
  check('뉴스 카드: 무관 기사(공공기관 IT 인증) 뺌 — 아침 소식과 같은 규칙', !JSON.stringify(n1.card.ex2).includes('IT 서비스관리'));
  check('뉴스 카드: 정부 발표 원문(국토부) 함께 · 오른쪽 칸은 짧게(390px 넘침 방지)', n1.card.ex2.some(r => /국토부/.test(r[1])) && n1.card.ex2.every(r => r[1].length <= 14), n1.card.ex2);
  check('뉴스 카드 제목 조사: 받침 있으면 이에요', /4만2511건’이에요$/.test(n1.card.head), n1.card.head);
  const stale = await AN.answer('오늘 부동산 뉴스', Object.assign({}, NE, { today: '2026-12-20' }));
  check('뉴스 파일이 오래되면 지난 기사를 오늘 뉴스처럼 말하지 않음(지어내지 않음)', stale.none && /아직 모으지 못했어요/.test(stale.card.head), stale.card);
  const r1 = await AN.answer('기준금리 지금 얼마야?', NE);
  check('금리 카드: 기준금리 3.25%(2026년 11월) · 주담대 평균 4.98%(10월) — 값마다 기준 달', /3\.25%/.test(r1.card.head) && r1.card.nums[1].v === '4.98%' && /2026년 10월/.test(r1.card.nums[1].k), r1.card);
  const j1 = await AN.answer('전세대출 금리 은행별로 알려줘', NE);
  check('전세대출 금리: 은행별 평균(30건 이상만)·출처', j1.kind === 'jrate' && j1.card.ex2.length >= 3 && /한국주택금융공사/.test(j1.card.asOf), j1.card);
  const d1 = await AN.answer('오늘 신고가 많이 나왔어?', NE);
  check('오늘 거래: 전국 새 매매 1,296건·신고가 115건(market.json 그대로)', /1,296건/.test(d1.card.head) && /115건/.test(d1.card.head), d1.card.head);
  const d0 = await AN.answer('오늘 신고가 많이 나왔어?', Object.assign({}, NE, { market: async () => null }));
  check('오늘 거래 자료가 없으면 0건이라 하지 않음', d0.none && /0건으로 보지 말고/.test(d0.card.ex), d0.card);
  /* 규칙 경로(내 비서 화면 순서) — 대표 원문 질문이 메뉴 카드가 아니라 뉴스로 */
  for (const q of P0.concat(['기준금리 지금 얼마야?'])) { const a = await R.converse([q], R.envOf()); check(`규칙 경로: '${q}' → 뉴스·금리 카드(메뉴·되묻기 아님)`, /^news_/.test(a.route) && !/바로 계산하지 못해요/.test(a.text), a.route); }
  check('화면 guide.js: 뉴스 경로(asst-news.js)가 청약 공고·시세보다 먼저 · 공개 news.json·brief/market.json·loan_rates.json', /JDJ_ANEWS/.test(read('assets/guide.js')) && /DATA \+ 'news\.json'/.test(read('assets/guide.js')) && /brief\/market\.json/.test(read('assets/guide.js')) && read('assets/guide.js').indexOf('JDJ_ANEWS') < read('assets/guide.js').indexOf("script('assets/asst-notice.js"));

  /* ② 규칙 상담 모듈 도구 9종 */
  const E = Object.assign(R.envOf(), { rules: R.rulesOf() });
  check('도구 목록: 기존 14 + 규칙 상담 9 + 필지·공식 통계 2 + 지역 순위 1 + 비주거 순위 1 + 빌라 갭 1 + 살 수 있는 집값 1 + 예산·통근 찾기 1 + 모든 자료 연결 3(미래가치 근거·공급·단지 시설) + 지역 집값 흐름 1 + 재개발 구역 1 + 재건축 투자 어림 1 + 청약 당첨 가점 1 + 재개발 구역 추천 1 + 청약 진행·예정 공고·비교군 2 + 도구 층 v2 23(12/24) = 66', TL.NAMES.length === 70 && Object.keys(TL.RULE_KINDS).every(n => TL.NAMES.indexOf(n) >= 0), TL.NAMES);
  const gsSrc = read('tools/agent-backend.gs'), m = /const LLM_TOOL_NAMES = (\[[^\]]+\])/.exec(gsSrc);
  check('서버 허용 도구 = 화면 도구 목록(40)', m && JSON.stringify(eval(m[1]).sort()) === JSON.stringify(TL.NAMES.slice().sort()));
  const defs = LLM.toolDefs(TL);
  check('도구 설명: 40개 모두 600자 안(서버 자름 기준)·q 는 문자열', defs.length === 70 && defs.every(d => d.description.length <= 600) && defs.find(d => d.name === 'calc_card').parameters.properties.q.type === 'string');
  const T = async (tool, q) => TL.run({ tool, args: { q } }, E);
  let x = await T('calc_card', '증여세 10억 아파트 성년 자녀 한 명');
  check('calc_card 증여세: 2억 1,825만 원(길잡이 계산기와 같은 엔진)', x.ok && /2억 1,825만 원/.test(x.value.head) && x.value.calc === 'gift_when', x.value);
  x = await T('calc_card', '중개보수 매매 10억');
  check('calc_card 중개보수: 최대 550만 원·법 조문 출처', x.ok && /550만 원/.test(x.value.head) && x.src.some(s => /공인중개사법/.test(s.t)), x);
  x = await T('calc_card', '취득세 10억 아파트 1주택');
  check('calc_card 취득세: 3,300만 원', x.ok && /3,300만 원/.test(x.value.head), x.value.head);
  x = await T('market_lookup', '잠실엘스 84 전세 시세');
  check('market_lookup 단지 전세: 13억 5,000만 원·전세가율 42.1%', x.ok && /13억 5,000만 원/.test(x.value.head) && x.value.nums.some(n => n.v === '42.1%'), x.value);
  x = await T('market_lookup', '송파구 아파트 월세 시세');
  check('market_lookup 지역 월세: 보증금·월세 중간값', x.ok && /월세/.test(x.value.head) && x.value.nums.length >= 2, x.value);
  x = await T('market_lookup', '잠실엘스 시세');
  check('market_lookup 단지 매매는 nomatch → danji_find·recent_trades 안내(같은 단지 시세 경로)', !x.ok && x.why === 'nomatch' && /recent_trades/.test(x.hint), x);
  x = await T('consult_topic', '마포구 상가 8억 월세 300 수익률');
  check('consult_topic 상가 수익률 4.5%', x.ok && /4\.5%/.test(x.value.head), x.value);
  x = await T('near_station', '해운대 두산위브더제니스 근처 지하철역');
  check('near_station: 가까운 역·직선 거리·걸어서(추정)', x.ok && /역/.test(x.value.head) && /걸어서/.test(JSON.stringify(x.value.nums)), x.value);
  x = await T('home_search', '청담동 방 4개 아파트');
  check('home_search: 거래 종류 되묻기(이유 한 줄) — need', !x.ok && x.why === 'need' && /이걸 여쭤보는 이유/.test(x.ask.why), x);
  x = await T('news_rates', '기준금리 얼마');
  check('news_rates: 기준금리 3.25%', x.ok && /3\.25%/.test(x.value.head), x.value);
  x = await T('presale_notice', '없는단지이름 청약 언제');
  check('presale_notice: 공고 목록에 없으면 지어내지 않고 nodata + 이유', !x.ok && x.why === 'nodata' && /찾지 못했어요/.test(x.value.note), x);
  x = await TL.run({ tool: 'calc_card', args: { q: '<script>' } }, E);
  check('q 모양 확인: 꺾쇠·빈 글 거부', !x.ok && x.why === 'args', x);

  /* ③ 실제 AI 먼저(guide.js) + q 속 숫자 근거 확인 + 숫자 검증 */
  const gjs = read('assets/guide.js');
  check('guide.js: 실제 AI 먼저(o.llmFirst) — 규칙 경로보다 앞, 단추·묻는 중·조건 찾기 되묻기 제외, 실패하면 규칙 경로', /o\.llmFirst && t && qv === undefined && !btn && !MPEND && !\(ST && ST\.id && !ST\.done && ST\.asked\)/.test(gjs) && gjs.indexOf('o.llmFirst()') < gjs.indexOf("if (!root.JDJ_ANEWS)") && /stat\('guide_ai1', \{ v: (H && H\.fallback === 'wait' \? 'wait' : )?'fb' \}\)/.test(gjs));
  check('guide.js toolEnv: 규칙 상담 모듈 창구(같은 공개 자료·계산)', /async function toolEnv\(\)/.test(gjs) && /JDJ_RTOOLS\.make\(/.test(gjs) && /toolEnv, newsEnv \}/.test(gjs));
  const ah = read('assistant/index.html');
  check('내 비서 화면: HYE.rules = guide toolEnv · llmFirst 는 실제 AI 연결 + 동의(스위치 켠 뒤) 때만', /HYE\.rules = function \(\) \{ return G && G\.toolEnv/.test(ah) && /llmFirst: HY \? function \(\) \{ return !!\(HY\.live && HY\.live\(\)\) && \(HYLIVE \|\| HYPUB\)/.test(ah));
  /* 가짜 서버(실제 AI 흉내): calc_card 를 부르되 한 번은 사용자가 말하지 않은 금액(12억)을 q 에 넣음 → 실행 안 하고 ask_user */
  const seen = []; let k = 0;
  const post = async b => { seen.push(b); if (b.action === 'llmStatus') return { ok: true, live: true };
    k++;
    if (k === 1) return { ok: true, step: 'tool', tier: 'luna', model: 'gpt-6-luna', won: 0.3, calls: [{ call_id: 'a', name: 'calc_card', arguments: JSON.stringify({ q: '증여세 10억 아파트 성년 자녀 한 명' }) }, { call_id: 'b', name: 'calc_card', arguments: JSON.stringify({ q: '증여세 12억 아파트 성년 자녀 한 명' }) }], items: [{ role: 'user', content: 'x' }] };
    if (k === 2) { const o = b.items.filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output)); return { ok: true, step: 'final', tier: 'luna', model: 'gpt-6-luna', won: 0.4, text: `증여세는 ${o[0].value.nums[0].v}예요. 다른 금액은 9억 원이면 증여세는 1억 7천만 원쯤이에요.` }; }
    return { ok: true, step: 'final', tier: 'luna', model: 'gpt-6-luna', won: 0.2, text: '증여세는 2억 1,825만 원이에요. 다른 금액도 계산해 볼까요?' };
  };
  const gw = LLM.create({ on: true, provider: 'server', mockFallback: true, code: 'jdj-test-2026', dev: 'abcdefgh12345678', post });
  gw.state.srvLive = true;
  const HY = HYB.create({ gw, E });
  const out = await HY.handle('부모님이 10억 아파트를 성인 아들한테 증여하면 세금 얼마나 돼?', null, { first: 1, live: true, turns: [] });
  const ai = out && out.msgs && out.msgs[0];
  check('실제 AI 먼저: 계획 단계 없이 바로 도구 왕복(plan 요청 없음)', !seen.some(b => b.kind === 'plan') && seen[0].kind === 'chat', seen.map(b => b.kind));
  const outs = (seen[1].items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output));
  check('q 속 숫자 근거: 사용자가 말한 10억은 실행, 말하지 않은 12억은 실행 안 하고 ask_user', outs[0].ok === true && /2억 1,825만/.test(outs[0].value.head) && outs[1].why === 'ask_user', outs);
  check('숫자 검증: 근거 없는 숫자(9억·1억 7천)를 잡아 한 번 다시 요청 → 고친 답', out.trace.fixed === 1 && seen[2] && seen[2].fix && seen[2].fix.bad.length >= 1 && /2억 1,825만 원/.test(ai.hy.t) && !/1억 7천/.test(ai.hy.t), { t: ai && ai.hy.t, tr: out.trace });
  check('답 링크: 계산기 열기(규칙 상담 도구 → 기존 화면)', ai.hy.links.some(l => l.href === 'solve/'), ai.hy.links);

  /* ④ 대량 시험에서 찾아 고친 오류 회귀 */
  check('단지 이름 속 구조 낱말은 조건 찾기 아님: 우방1·라테라스청담·연세리버테라스·펜트힐캐스케이드', ['우방1 시세', '라테라스청담 시세', '연세리버테라스 요즘 얼마예요?', '펜트힐캐스케이드 시세'].every(q => !HQ.detect(q)));
  check('진짜 구조 조건은 그대로: 방 4개·테라스 있는·복층·펜트하우스·정원 딸린', ['청담동 방 4개 아파트', '테라스 있는 빌라 찾아줘', '복층 오피스텔 성수동', '펜트하우스 있는 아파트', '정원 딸린 단독주택 찾아줘'].every(q => HQ.detect(q)));
  check("단지 이름 속 '상가동'·'주상복합'은 상가 수익률 아님", AT.topicOf('대아(제101상가동)시세') !== 'yield' && AT.topicOf('상가8억월세300수익률') === 'yield');
  const mk0 = await AM.answer('서초구 아파트 전세 시세', Object.assign({}, R.MKE, { loadRent: async () => null }), null);
  check('자료 파일을 못 받으면 0건이라 하지 않음(불러오지 못했어요)', mk0 && mk0.kind === 'region_nodata' && /불러오지 못했어요/.test(mk0.card.head) && !/없어요$/.test(mk0.card.head), mk0 && mk0.card);
  const pk = await AM.answer('코오롱아파트 84㎡ 전세 시세', R.MKE, null);
  check('같은 이름 단지 후보 단추에 동 이름(눌러도 같은 되묻기 반복 없음)', pk && pk.ask && pk.ask.quick.every(q => /^~\S+동 /.test(q[0])), pk && pk.ask && pk.ask.quick);
  const dn = await AM.answer('방이동 코오롱아파트 84㎡ 전세 시세', R.MKE, null);
  check("동 이름이 함께 있으면 그 동 단지로('방이동 코오롱아파트 전세')", dn && dn.card && /코오롱/.test(dn.card.head), dn && (dn.card ? dn.card.head : dn.ask));
  const lg = [{ who: 'me', t: '현대3차 시세', at: Date.now() - 1000 }, { who: 'bot', t: '혹시 이 단지인가요?', at: Date.now() - 900, quick: [['~현대3차 시세', '거여동 현대3차'], ['~현대3차(61~64동) 시세', '압구정동 현대3차(61~64동)']] }];
  const pf = ACTX.pickFollow('그럼 전세는?', lg);
  check("후보 되묻기 뒤 '그럼 전세는?' → 그 후보들의 전세 단추로 다시(대상을 지어내지 않음)", pf && /전세 시세를 볼까요/.test(pf.ask.t) && pf.ask.quick.length === 2 && /거여동 현대3차 전세 시세/.test(pf.ask.quick[0][0]), pf);
  check('후보 되묻기가 아니면 pickFollow 없음', !ACTX.pickFollow('그럼 전세는?', [{ who: 'bot', t: '잠실엘스', at: Date.now() }]));
  const cv = await R.converse(['잠실엘스 시세', '그럼 전세는?'], R.envOf());
  check("이어 묻기에 동 이름: '그럼 전세는?' → '잠실동 잠실엘스 84㎡ 전세 시세'(13억 5,000만 원)", /13억 5,000만 원/.test(cv.text), cv.text.slice(0, 200));

  const AL = require('../assets/asst-life.js'), ACo = require('../assets/ask-core.js');
  check("생활 질문 단지 이름: 조사만 낱말 끝에서 지움('은마'·'은행주공'·'월드메르디앙'·'가락쌍용'이 잘리던 것)", ['은마 관리비 얼마예요?', '은행주공 관리비', '월드메르디앙 관리비', '가락쌍용 관리비', '헬리오시티는 관리비가 얼마예요?'].map(q => AL.danjiName(q, ACo).name).join('|') === '은마|은행주공|월드메르디앙|가락쌍용|헬리오시티');
  /* 3차 매트릭스: '분양권 팔면 양도세는?' — 세금 엔진 지원 범위 문구(세율 1년 미만 70%, 그 밖 60%) 그대로 */
  { const r = await TL.run({ id: 'x', tool: 'rule_info', args: { q: '분양권 팔면 양도세는?' } }, E);
    check('분양권 양도세: 세금 엔진 SCOPE 문구 그대로(70%·60%)', r.ok && /분양권을 팔 때 양도세/.test(r.value.head) && /1년 미만 70%, 그 밖 60%/.test(r.value.lines[0]), r); }
  console.log(`asst-rule-tools: ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
