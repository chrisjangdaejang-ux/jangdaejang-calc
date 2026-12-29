/* 내 비서 출시 전 보완 P0 재현 시험(engine #168 — 2026-12-06 대표 휴대폰 실사용 캡처 5장 중 1·2·3번) — 실행: node tools/asst-p0-168-test.js </dev/null
   ① 종부세 공시가격: 단지 이름 + 평형으로 물으면 공시가격을 묻지 않고 자동 조회 → 최소 질문(6/1 집 수·실거주·명의·나이·보유 기간) → 세액
      재현한 원인: (b) 공시가격을 묻는 중(되묻기 대기)·이미 한 번 찾아 본 뒤(gsDone)엔 새 단지 이름을 다시 찾지 않음, 길잡이가 다른 고민으로 넘어갈 때 질문 문장(gsQ)을 안 남김
                  (c) 실제 AI 연결이 없거나 길잡이가 묻는 중이면 규칙 경로로 빠짐 → 이제 '종부세 + 단지 이름'은 혼합 경로(공시가격 자동 조회)
                  (d) 평형·이름 읽기 실패('34평인데'·'34평이요'·'은마34평'·'34py'·'국평'·'전용 84'·'우리집 은마'), 한 지번 여러 단지의 공시 이름 짝 못 찾음
      자료가 없으면 이유(불러오지 못함·단지 짝 없음·평형 없음 → 있는 평형 단추)와 공식 알리미 — 시세를 공시가격으로 쓰지 않음, 여러 채면 한 채로 확정하지 않음
   ② 공식 발표 카드 단추: 교통 → 지도(노선·역 주변)·관련 지역·원문 / 세제 → 세금 / 금융 → 대출 / 청약 → 공고·자격 · 제목 기준 단계(확정·추진)
   ③ 반복 알림: 같은 발표·공고·거래·금리 달이면 목록 순서·날짜·다시 접속·[대화 지우기]와 상관없이 같은 열쇠 → 다시 보내지 않음(대화 줄·알림 모두)
   자료: 공개 단지(은마·청담 이편한세상 — tools/fixtures/assistant-hybrid.json 국토교통부 공개 자료 일부)와 가상 지역(99110)만. 사용자 개인 정보 없음 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const AC = require('../assets/ask-core.js'), GS = require('../assets/gongsi.js'), TL = require('../assets/assistant-tools.js'), HYB = require('../assets/assistant-hybrid.js');
const G = require('../assets/guide-core.js'), M = require('../assets/mine-core.js'), T = require('../tax/tax-engine.js'), A = require('../assets/assistant-core.js'), TH = require('../assets/asst-thread.js');
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 700) : ''); } }

/* ---------- ① (d) 이름·평형 읽기 ---------- */
const NT = [['청담대리이편한세상1차 34평 가지고 있는데 올해 종부세 얼마 나오지?', '청담대리이편한세상1차', 84], ['은마 34평인데 올해 종부세 얼마예요', '은마', 84], ['올해 종부세 은마 34평이요', '은마', 84],
  ['은마34평 종부세', '은마', 84], ['반포자이 34py 보유세', '반포자이', 84], ['잠실엘스 전용 84 종부세 얼마', '잠실엘스', 84], ['우리집 은마 34평인데 종부세 얼마야', '은마', 84], ['은마 국평 종부세', '은마', 84],
  ['은마 76㎡대 종부세', '은마', 76], ['잠실주공5단지 34평 종부세', '잠실주공5단지', 84], ['공시 16억 종부세 얼마', '', null]];
NT.forEach(([q, n, a]) => { const r = AC.nameText(q); check(`이름·평형 읽기: ${q}`, r.name === n && ((r.hint && r.hint.area) || null) === a, r); });

/* ---------- ① (d) 한 지번 여러 단지: 공시 이름과 실거래 이름이 달라도 한 곳으로 좁혀지면 그 단지 ---------- */
const FILE = { y: 2026, d: '2026-01-01', u: { '99110|가동|12|삼익대청아파트': [['84㎡대', 90000, 10, 85000, 95000, 86000, 90000, 94000, 84.9]], '99110|가동|12|성원대치2단지아파트': [['59㎡대', 60000, 8, 58000, 62000, 0, 0, 0, 59.8]],
  '99110|가동|30|경남1': [['84㎡대', 70000, 5, 0, 0, 0, 0, 0, 84.5]], '99110|가동|30|경남2차': [['84㎡대', 72000, 5, 0, 0, 0, 0, 0, 84.5]], '99110|가동|40': [['59㎡대', 50000, 3, 0, 0, 0, 0, 0, 59.9], ['74㎡대', 60000, 9, 0, 0, 0, 0, 0, 74.2]] } };
check('공시 짝: 실거래 이름 대청 → 삼익대청아파트', (GS.pick(FILE, { code: '99110', dong: '가동', jibun: '12', apt: '대청', area: 84 }) || {}).v === 90000);
check('공시 짝: 경남1차 → 경남1(경남2차 아님, 숫자로 좁힘)', (GS.pick(FILE, { code: '99110', dong: '가동', jibun: '30', apt: '경남1차', area: 84 }) || {}).v === 70000);
check('공시 짝: 이름이 여럿에 걸리면 고르지 않음(지어내지 않음)', GS.pick(FILE, { code: '99110', dong: '가동', jibun: '30', apt: '경남', area: 84 }) === null);
(async () => {
  const E0 = { gongsi: { load: async () => FILE, pick: GS.pick, rowsOf: GS.rowsOf } };
  const nb = await TL.gongsiTry(E0, { code: '99110', dong: '가동', jibun: '40', apt: '가상' }, 149);
  check('못 찾은 이유: 평형 없음 → 있는 평형 목록(호 수 많은 순)', !nb.gs && nb.why === 'noband' && nb.bands.map(b => b.band).join() === '74㎡대,59㎡대', nb);
  check('못 찾은 이유: 단지 짝 없음', (await TL.gongsiTry(E0, { code: '99110', dong: '가동', jibun: '99', apt: '없는단지' }, 84)).why === 'nodanji');
  check('못 찾은 이유: 자료를 못 받음', (await TL.gongsiTry({ gongsi: { load: async () => null, pick: GS.pick } }, { code: '99110', dong: '가동', jibun: '40', apt: '가상' }, 84)).why === 'load');

  /* ---------- ① 혼합 경로(실제 계산 — tools/assistant-hybrid-test.js 와 같은 공개 자료 일부) ---------- */
  const FX = JSON.parse(read('tools/fixtures/assistant-hybrid.json')), SC = JSON.parse(read('assets/guide/scenarios.json'));
  const GR = new Map(); for (const [k, d] of M.groupDanji(FX.list.map(M.listRow))) { d.sd = 's00'; GR.set('s00|' + k, d); }
  const E = { T, L: require('../assets/loan-core.js'), ADJ: require('../tax/adjusted-areas.js'), REG: require('../assets/reg-zones.js'), M, A: AC, G, SC: SC.sc, today: '2026-12-06', months: FX.months, dataAt: FX.cut,
    sggName: c => (FX.sgg[c] || {}).name || '',
    findDanji: async n => { const r = AC.parse(n, GR); let s = r.segs.find(x => x.pick || (x.cands || []).length); if (!s) s = AC.loose(GR, n); return s ? { pick: s.pick, cands: s.cands, dominant: s.dominant, loose: !!s.loose } : null; },
    gongsi: { load: async c => (FX.gongsi || {})[c] || null, pick: GS.pick, rowsOf: GS.rowsOf }, loadUnits: async c => FX.units.filter(u => u[0] === c), cmpHref: () => 'ask/?k=test' };
  const LLM = require('../assets/llm-gateway.js');
  const HY = HYB.create({ gw: LLM.create({ on: true, provider: 'mock' }), E });
  const findHy = (msgs, kind, tag) => ((msgs || []).find(m => m.hy && m.hy.kind === kind && (!tag || m.hy.tag === tag)) || {}).hy;
  const txt = msgs => JSON.stringify((msgs || []).map(m => m.hy));
  const PUB = 160100, Q = '청담대리이편한세상1차 34평 가지고 있는데 올해 종부세 얼마 나오지?';
  const vtx = d => d.base <= 0 ? '없음' : `${d.lowerBound ? '적어도 ' : ''}${TL.won(Math.round(d.total / 1e4))}`;

  /* (c) 고르기: 연결 안 됨·길잡이가 공시가격을 묻는 중이어도 '종부세 + 단지 이름'은 혼합 경로 */
  check('(c) 연결 안 됨 + 규칙이 종부세로 알아들음 → 혼합 경로', HYB.route(Q, null, { ruleTop: 'prop_tax' }));
  check('(c) 길잡이가 공시가격을 묻는 중(되묻기 대기)이어도 → 혼합 경로', HYB.route(Q, null, { ruleTop: 'prop_tax', guideBusy: true }) && HYB.route('은마 34평 종부세', null, { guideBusy: true, live: true }));
  check('(c) 길잡이가 묻는 중 단순 금액 답(16억이요)은 그대로 길잡이', !HYB.route('16억이요', null, { guideBusy: true }));

  /* (b) 되묻기 대기 상태에서 단지 이름 → 공시가격 자동 */
  const w0 = await HY.handle('살고 있는데 내년 종부세 얼마나 나와요', null, { ruleTop: 'prop_tax' });
  check('(b) 준비: 단지 이름 없이 물으면 단지 이름·평형부터(공시가격 금액 단추 없음)', w0 && (w0.hst.need || []).indexOf('pub') >= 0 && /단지 이름과 평형/.test(txt(w0.msgs)) && !/3억|15억/.test(JSON.stringify((findHy(w0.msgs, 'ask') || {}).quick || [])), w0 && txt(w0.msgs).slice(0, 300));
  const w1 = await HY.handle(Q, w0.hst, { ruleTop: 'prop_tax', guideBusy: true });
  const c1 = findHy(w1 && w1.msgs, 'card', '종부세');
  check('(b) 되묻기 대기 중 단지 이름 → 공시가격 자동(청담대림이-편한세상 84㎡대 중간값)·공시가격을 다시 묻지 않음', c1 && w1.hst.slots.pub === PUB && !/공시가격은 얼마/.test(txt(w1.msgs)), w1 && txt(w1.msgs).slice(0, 500));
  check('① 공시가격 표시: 같은 평형 중간값·범위·기준일·호별 실제 값 아님', /84㎡대 150호 중간값/.test(txt(w1.msgs)) && /층에 따라/.test(txt(w1.msgs)) && /2026년 1월 1일 기준/.test(txt(w1.msgs)) && /호별 실제 공시가격과 다를 수 있어요/.test(txt(w1.msgs)));
  check('① 2026년분 = tax-engine compTax(공시가격 1채)', c1 && (c1.nums.find(n => /^2026년분/.test(n.k)) || {}).v === vtx(T.compTax({ prices: [PUB * 1e4], one: true, year: 2026 })), c1 && c1.nums);
  const a1 = findHy(w1.msgs, 'ask');
  check('① 최소 질문: 6월 1일 기준 집 수·명의·나이·보유 기간(실거주는 이미 말함)', a1 && /6월 1일 기준/.test(a1.t) && /부부 공동명의/.test(a1.t) && /나이와 가진 기간/.test(a1.t) && !/살고 계신가요/.test(a1.t), a1);
  check('① 집 수를 모르면 한 채 금액을 확정처럼 보이지 않음(머리에 "1세대 1주택이라면")', /^1세대 1주택이라면/.test(c1.head) && (w1.hst.need || []).indexOf('hh') >= 0, c1.head);
  const w2 = await HY.handle('네, 이 집 하나예요', w1.hst, {});
  const c2 = findHy(w2 && w2.msgs, 'card', '종부세');
  check('① "이 집 하나예요" → 같은 공시가격·머리 확정', c2 && w2.hst.slots.hh === 1 && w2.hst.slots.pub === PUB && !/^1세대 1주택이라면/.test(c2.head), w2 && txt(w2.msgs).slice(0, 300));
  const w3 = await HY.handle('67세고 12년 보유했어요', w2.hst, {});
  const c3 = findHy(w3 && w3.msgs, 'card', '종부세');
  check('① 나이·보유 기간 → 세액공제 반영(엔진 값 그대로)', c3 && (c3.nums.find(n => /^2026년분/.test(n.k)) || {}).v === vtx(T.compTax({ prices: [PUB * 1e4], one: true, year: 2026, age: 67, years: 12 })), c3 && c3.nums);
  /* 공동명의 */
  const j1 = await HY.handle('은마 34평 부부 공동명의인데 올해 종부세 얼마예요', null, { ruleTop: 'prop_tax' });
  const cj = findHy(j1 && j1.msgs, 'card', '종부세'), pubE = j1 && j1.hst.slots.pub;
  const half = T.compTax({ prices: [Math.round(pubE / 2) * 1e4], one: false, year: 2026 }), sumE = half.base <= 0 ? '없음' : TL.won(Math.round(half.total * 2 / 1e4));
  check('① 부부 공동명의: 각자 9억 원 공제 합계(엔진 값 × 2) + 1주택 특례와 비교 안내', cj && (cj.nums.find(n => /부부 공동명의/.test(n.k)) || {}).v === sumE && /9월 16~30일/.test(JSON.stringify(cj.basis)), cj && [cj.nums, sumE]);
  /* 여러 채 */
  const m1 = await HY.handle('은마 34평이랑 다른 집도 있어요 종부세 얼마예요', null, { ruleTop: 'prop_tax' });
  check('① 여러 채: 한 채만으로 계산·확정하지 않음', m1 && !findHy(m1.msgs, 'card', '종부세') && /여러 채/.test(txt(m1.msgs)));
  /* 시세를 공시가격으로 쓰지 않음 */
  const s1 = await HY.handle('시세 20억 집 살고 있는데 내년 종부세', null, { ruleTop: 'prop_tax' });
  check('① 시세만 말하면 공시가격으로 쓰지 않음', s1 && !findHy(s1.msgs, 'card', '종부세') && /시세라서 공시가격을 짐작해 계산하지 않을게요/.test(txt(s1.msgs)));
  /* 평형 없음 → 있는 평형 단추 → 고르면 계산 */
  const nb1 = await HY.handle('은마 60평 종부세 얼마예요', null, { ruleTop: 'prop_tax' });
  const anb = findHy(nb1 && nb1.msgs, 'ask');
  check('① 평형 없음: 이유 + 있는 평형 단추 + 공식 알리미(공시가격을 지어내지 않음)', anb && /말씀하신 평형\(전용 약 149㎡\)이 없어요/.test(anb.t) && anb.quick.length >= 1 && /realtyprice/.test(txt(nb1.msgs)) && !findHy(nb1.msgs, 'card', '종부세'), nb1 && txt(nb1.msgs).slice(0, 400));
  const nb2 = anb ? await HY.handle(anb.quick[0][0].slice(1), nb1.hst, { btn: true }) : null;
  check('① 평형 단추를 누르면 그 평형 공시가격으로 계산', nb2 && findHy(nb2.msgs, 'card', '종부세') && nb2.hst.slots.pub > 0, nb2 && txt(nb2.msgs).slice(0, 300));
  /* 자료를 못 받음 */
  const HYx = HYB.create({ gw: LLM.create({ on: true, provider: 'mock' }), E: Object.assign({}, E, { gongsi: { load: async () => null, pick: GS.pick, rowsOf: GS.rowsOf } }) });
  const ld = await HYx.handle('은마 34평 올해 종부세', null, { ruleTop: 'prop_tax' });
  check('① 공시가격 자료를 못 받으면 그 이유 + 알리미(직접 입력은 보조)', ld && /불러오지 못했어요/.test(txt(ld.msgs)) && /realtyprice/.test(txt(ld.msgs)) && !findHy(ld.msgs, 'card', '종부세'), ld && txt(ld.msgs).slice(0, 300));

  /* ---------- ① 규칙 경로(길잡이) ---------- */
  check('규칙: 공시가격을 묻는 중 단지 이름 → 다시 찾기(gsLook)', G.gsLook({ id: 'prop_tax', a: {} }, '은마 34평이요', AC) && !G.gsLook({ id: 'prop_tax', a: { pub: 160000 } }, '은마 34평', AC) && !G.gsLook({ id: 'prop_tax', a: {} }, '16억이요', AC) && !G.gsLook({ id: 'cgt', a: {} }, '은마 34평', AC));
  check('규칙: 공시가격 질문 문장 — 단지 이름·평형 먼저, 못 찾은 이유', /단지 이름과 평형/.test(G.gsAsk('')) && /불러오지 못했어요/.test(G.gsAsk('load')) && /짝을 찾지 못했어요/.test(G.gsAsk('nodanji')) && /시간이 오래 걸려/.test(G.gsAsk('timeout')));
  const gj = read('assets/guide.js');
  check('규칙: 다른 고민으로 넘어갈 때도 질문 문장(gsQ)을 남김', /if \(r\.switched\) \{ ST = C\(\)\.chatStart\(t, D, ctx, mem\); ST\.gsQ = t;/.test(gj) && /ST = aiStart\(P, t, D, ctx, mem\); ST\.gsQ = t; const sc = D\.sc\.find\(x => x\.id === ST\.id\); bot\(`다른 고민이네요/.test(gj));
  check('규칙: 되묻기 대기 중 단지 이름이면 찾기를 처음부터(gsDone=0)', /C\(\)\.gsLook\(ST, t, root\.JDJ_ASK_CORE\)/.test(gj) && /ST\.gsQ = t; ST\.gsDone = 0; ST\.gsPick = null;/.test(gj));
  check('규칙: 공시가격 질문에 금액 단추(3·5·10·15억)를 붙이지 않음', /sc\.id === 'prop_tax' && nx\.key === 'pub' && C\(\)\.gsAsk/.test(gj) && /bot\(C\(\)\.gsAsk\(ST\.gsWhy \|\| ''\), \{ why: why \|\| undefined \}\)/.test(gj));
  check('규칙: 단지 찾기 기다림 15초·못 찾은 이유 기록', /setTimeout\(\(\) => \{ late = true; r\(null\); \}, 15000\)/.test(gj) && /ST\.gsWhy = late \? 'timeout' : 'notfound'/.test(gj));

  /* ---------- ② 공식 발표 카드 단추 ---------- */
  const F = JSON.parse(read('tools/fixtures/assistant-brief.json'));
  const PR = { areas: [{ g: '99110', n: '가나구', sd: '가상' }], topics: [] }, BR = { '99110': F.areas['99110'] };
  const mk = (items, o) => A.proactive(Object.assign({ today: '2026-12-04', briefs: BR, prefs: PR, plans: [], watch: [], homes: [], mem: {}, M: Object.assign({}, F.market, { pnews: { items } }), wks: {} }, o || {}));
  const IT = [{ t: '가상시, GTX-가상 노선 연장 추진 발표', d: '2026-12-05', org: '국토교통부', u: 'https://example.org/p/gtx', c: '교통', rg: '가상' },
    { t: '종합부동산세 공정시장가액비율 조정안', d: '2026-12-05', org: '기획재정부', u: 'https://example.org/p/tax', c: '정책', rg: '전국' },
    { t: '스트레스 DSR 3단계 시행', d: '2026-12-05', org: '금융위원회', u: 'https://example.org/p/loan', c: '정책', rg: '전국' },
    { t: '신혼부부 특별공급 청약 제도 개선', d: '2026-12-05', org: '국토교통부', u: 'https://example.org/p/cy', c: '정책', rg: '전국' }];
  const P = mk(IT).filter(m => m.kind === 'policy');
  const pOf = re => P.find(m => re.test(m.head)) || {};
  const hrefs = m => (m.links || []).map(l => l.href);
  check('② 교통 발표: 세금·대출 단추 없음 · 지도(노선·역 주변)·관련 지역·원문', !hrefs(pOf(/GTX/)).some(h => /^(tax|loan)\//.test(h)) && hrefs(pOf(/GTX/)).indexOf('map/?fu=1') >= 0 && hrefs(pOf(/GTX/)).indexOf('brief/?d=99110') >= 0 && hrefs(pOf(/GTX/)).indexOf('https://example.org/p/gtx') >= 0, pOf(/GTX/).links);
  check('② 교통 발표: 제목 기준 단계(추진 → 아직 확정 아님) · 과장 없음', /추진·검토 단계예요 — 아직 확정이 아니라/.test(pOf(/GTX/).body) && !/(오릅|상승|호재|수혜)/.test(JSON.stringify(pOf(/GTX/))), pOf(/GTX/).body);
  check('② 세제 발표 → 세금 계산', hrefs(pOf(/종합부동산세/))[0] === 'tax/');
  check('② 금융 발표 → 대출 계산', hrefs(pOf(/DSR/))[0] === 'loan/');
  const Pc = mk(IT.slice(3)).filter(m => m.kind === 'policy')[0] || {};
  check('② 청약 발표 → 청약 공고·자격', hrefs(Pc)[0] === 'cy/' && hrefs(Pc).indexOf('chungyak/') >= 0, Pc.links);
  check('② 확정 단계: 고시·착공 제목은 확정·진행', A.policyStage('시험선 철도 기본계획 고시') === 'done' && A.policyStage('GTX 연장 추진') === 'plan' && A.policyStage('주택시장 동향') === '');
  check('② 픽스처 교통 고시(가상시 시험선) → 지도 단추', (A.proactive({ today: '2026-12-04', briefs: BR, prefs: PR, M: F.market, wks: {} }).find(m => m.kind === 'policy') || {}).links[0].href === 'map/?fu=1');

  /* ---------- ③ 반복 알림 ---------- */
  const ids = L => L.map(m => A.msgKey(m, '2026-12-04')).filter(k => /^p:off-/.test(k)).sort().join();
  const I3 = IT.slice(0, 3), day1 = mk(I3), day2 = mk(I3.slice().reverse(), { today: '2026-12-05', M: Object.assign({}, F.market, { date: '2026-12-05', pnews: { items: I3.slice().reverse() } }) });
  check('③ 같은 발표·공고·금리: 목록 순서·날짜가 바뀌어도 같은 열쇠', ids(day1) === ids(day2) && ids(day1).length > 0, [ids(day1), ids(day2)]);
  check('③ 청약 공고: 확인 날짜(M.date)가 바뀌어도 같은 열쇠', (() => { const k = L => L.filter(m => m.kind === 'cy').map(m => m.id).join(); return k(day1) === k(day2) && k(day1); })());
  const rate2 = mk(IT, { M: Object.assign({}, F.market, { pnews: { items: IT }, rate: { base: { ym: '202612', v: 3.25, prev: 3.25, pym: '202611', chg: 0 }, mort: { ym: '202611', v: 4.9, prev: 4.98, pym: '202610', chg: -0.08 } } }) });
  check('③ 금리: 새 달 자료면 새 소식 · 대출 금리는 이전 달 대비', (day1.find(m => m.kind === 'rate') || {}).id !== (rate2.find(m => m.kind === 'rate') || {}).id && /10월보다 −0\.08%p/.test((rate2.find(m => m.kind === 'rate') || {}).body), (rate2.find(m => m.kind === 'rate') || {}).body);
  Object.values(BR).forEach(S => (S && S.trades || []).concat(S && S.rents || []).forEach(t => { if (!t.j) t.j = '12'; }));   // 실제 공개 자료처럼 지번을 넣음
  const S1 = Object.assign({}, BR['99110']), BRd = { '99110': Object.assign({}, S1, { date: '2026-12-05' }) };
  const w = [{ code: '99110', dong: '가동', apt: '시험숲마을', band: '84㎡대' }];
  const trK = L => L.filter(m => /^(hi|trade)$/.test(m.kind)).map(m => m.id).join();
  check('③ 같은 거래가 다음 날 자료에 다시 실려도 같은 열쇠', trK(mk(IT, { watch: w })) === trK(mk(IT, { watch: w, briefs: BRd, today: '2026-12-05' })) && trK(mk(IT, { watch: w })));
  /* 대화 줄 + 보낸 기록: [대화 지우기]·다시 접속 뒤에도 다시 넣지 않음 */
  const key = m => A.msgKey(m, '2026-12-04'), meta = {};
  const r1 = TH.mergeMsgs([], day1, key, 1e12, 3, meta); TH.seenAdd(meta, r1.reduce((a, r) => a.concat(r.ids || [], r.am ? [r.id] : []), []), 1e12);
  const r2 = TH.mergeMsgs([], day2, m => A.msgKey(m, '2026-12-05'), 1e12 + 864e5, 3, meta);
  check('③ 대화를 지운 뒤 다음 날 다시 접속해도 같은 소식은 다시 넣지 않음', r1.length > 0 && r2.filter(r => r.am && /^p:off-/.test(r.id)).length === 0 && !r2.some(r => r.more && r.ids.some(i => /^p:off-/.test(i))), r2.map(r => r.id));
  const meta2 = JSON.parse(JSON.stringify(meta)); TH.seenAdd(meta2, [], 1e12 + 200 * 864e5);
  check('③ 보낸 기록은 120일 지나면 정리', Object.keys(meta2.seen).length === 0);
  /* 알림(서비스 워커) — 같은 기준 */
  const seen = Object.keys(meta.seen);
  const pp1 = A.pushPick(day1, seen, [], '2026-12-04');
  check('③ 알림: 이미 대화 줄로 보낸 소식은 다시 알리지 않음', !pp1.m || seen.indexOf(A.msgKey(pp1.m, '2026-12-04')) < 0, pp1);
  const all = day1.map(key), pp2 = A.pushPick(day1, all, [], '2026-12-04');
  check('③ 알림: 새 소식이 없으면 "새로 바뀐 소식은 없어요"(같은 소식 되풀이 없음)', pp2.none === true && pp2.m === null && /새로 바뀐 소식은 없어요/.test(pp2.body), pp2);
  const sw = read('sw.js'), page = read('assistant/index.html');
  check('③ 서비스 워커: 보낸 기록(seen·sent)으로 고르고, 보낸 열쇠를 남김', /A\.pushPick\(msgs, seen, sent, today\)/.test(sw) && /asstPut\('sent'/.test(sw));
  check('③ 화면: 대화 줄 합칠 때 보낸 기록을 함께 보고 남김 · 알림용으로 기기 안에 복사', /TH\.mergeMsgs\(log, MSGS, function \(m\) \{ return A\.msgKey\(m, TODAY\); \}, Date\.now\(\), (3|TOPN), TS\.meta\)/.test(page) && /TH\.seenAdd\(TS\.meta/.test(page) && /TH\.seenMirror\(TS\.meta\)/.test(page));

  /* ---------- ④ 나와 관련된 이유(개인화 — 기기 안 동의 범위만, 지어내지 않음) ---------- */
  const IT4 = [{ t: '가나구 시험선 연장 추진 발표', d: '2026-12-05', org: '가상시', u: 'https://example.org/p/r1', c: '교통', rg: '가상' },
    { t: '다른도 먼곳선 철도 기본계획 고시', d: '2026-12-05', org: '다른도', u: 'https://example.org/p/r2', c: '교통', rg: '다른' },
    { t: '종합부동산세 공정시장가액비율 조정안', d: '2026-12-05', org: '기획재정부', u: 'https://example.org/p/r3', c: '정책', rg: '전국' }];
  const PR2 = { areas: [{ g: '99110', n: '가나구', sd: '가상' }, { g: '98110', n: '먼곳시', sd: '다른' }], topics: [] };
  const base4 = o => mk(IT4, Object.assign({ prefs: PR2 }, o || {})).filter(m => m.kind === 'policy');
  const P4 = base4(), q = re => P4.find(m => re.test(m.head)) || {};
  check('④ 교통: 관심 지역 이름이 제목에 있으면 이유 + 다음 행동(지도 거리)', /관심 지역 가나구 이름이 발표 제목에 나와요/.test(q(/시험선/).why) && /지도에서 내 단지와 예정 노선/.test(q(/시험선/).tip), q(/시험선/));
  check('④ 교통: 시·도만 같으면 "직접 해당하는지는 원문 확인 필요"(과장 없음)', /먼곳시가 속한 다른 발표예요 — 먼곳시에 직접 해당하는지는 원문에서 확인이 필요해요/.test(q(/먼곳선/).why), q(/먼곳선/).why);
  check('④ 세금: 겹치는 것이 없으면 이유를 지어내지 않음(전국 공통이라고만, 순서 뒤로)', /전국 공통 발표예요 — 관심 지역·단지와 직접 연결은 확인되지 않았어요/.test(q(/종합부동산세/).why) && q(/종합부동산세/).pri < q(/시험선/).pri);
  const P4h = base4({ homes: [{ code: '99110', dong: '가동', apt: '시험숲마을', band: '84㎡대' }] });
  check('④ 세금: 내 집이 있으면 내 집 기준 이유·다음 행동', /내 집\(시험숲마을\)을 가진 분께/.test((P4h.find(m => /종합부동산세/.test(m.head)) || {}).why) && /시험숲마을 기준으로 다시 계산/.test((P4h.find(m => /종합부동산세/.test(m.head)) || {}).tip));
  const P4q = base4({ mem: { qs: [{ t: '종부세 얼마 나와요', at: 1e12 }] }, now: 1e12 + 864e5 });
  check('④ 최근 질문(기기 안 가린 문장 30일)으로 이유', /최근 세금을 물어보셨어요/.test((P4q.find(m => /종합부동산세/.test(m.head)) || {}).why));
  const P4o = base4({ mem: { qs: [{ t: '종부세 얼마 나와요', at: 1e12 }] }, now: 1e12 + 40 * 864e5 });
  check('④ 30일 지난 질문은 쓰지 않음', !/최근 세금/.test((P4o.find(m => /종합부동산세/.test(m.head)) || {}).why));
  const R4 = mk(IT4, { plans: [{ d: '2026-12-20', k: 'jeonse', g: '', n: '' }] }).find(m => m.kind === 'rate') || {};
  check('④ 금리: 전세 만기 일정(세입자)이 있으면 이유', /12월 20일.*전세 만기.*전세대출 조건/.test(R4.why || ''), R4.why);
  check('④ 화면: 이유 한 줄 · 새 소식이 없으면 빈 인사를 보내지 않음(#132 12/7)', /나와 관련된 이유/.test(page) && !/A\.opener\(\[\]\)/.test(page) && A.opener([]) === '');
  /* ---------- ⑤ 위쪽 정리: [대화 지우기]는 설정 안 · 휴대폰 대화창 머리 숨김 ---------- */
  check('⑤ [대화 지우기]는 설정 안(대화창 머리에서 뺌) · 휴대폰은 대화창 머리 제목 숨김', /<button type="button" class="clrb" data-clr="1">대화 지우기<\/button>/.test(page) && !/head: '<button type="button" class="clr"/.test(page) && /\$\('side'\)\.addEventListener\('click'/.test(page) && /@media\(max-width:999px\)\{#chat \.gch-hd\{display:none\}\}/.test(page));
  /* ---------- 모닝 브리핑 메일(서버 v88): 앞선 날 보낸 같은 발표·정책·금리는 다시 안 보냄 ---------- */
  const GSE = require('./gs-harness')({ now: '2026-12-06T07:10:00+09:00' });
  const MK = d => ({ date: d, lines: [], kr: {}, seoul: {}, cy: {}, rate: { base: { ym: '202611', v: 3.25, pym: '202610', chg: 0.25 }, mort: { ym: '202610', v: 4.98, pym: '202609', chg: 0.1 } },
    pnews: { n: 1, items: [{ t: '가나구 시험선 연장 추진 발표', d: '2026-12-05', org: '가상시', u: 'https://example.org/p/r1', c: '교통' }] }, policy: [{ name: '시험 정책', stage: '시행', d: '2026-12-10', scope: '전국' }] });
  const h1 = GSE.ctx.briefMarketHtml(MK('2026-12-06'), null), h1b = GSE.ctx.briefMarketHtml(MK('2026-12-06'), null), h2 = GSE.ctx.briefMarketHtml(MK('2026-12-07'), null);
  check('메일 v88: 첫날은 발표·정책·금리(기준월 표기) 그대로, 같은 날 다른 받는 분도 그대로', /시험선 연장/.test(h1) && /시험 정책/.test(h1) && /기준금리 3\.25% \(2026\.11 기준\) · 10월보다 \+0\.25%p/.test(h1) && /2026\.10에 새로 나간 대출 기준, 다음 달 발표/.test(h1) && /시험선 연장/.test(h1b), h1.slice(0, 200));
  check('메일 v88: 다음 날엔 같은 발표·정책을 빼고 금리는 "새 발표 없음" 한 줄', !/시험선 연장/.test(h2) && !/시험 정책/.test(h2) && /금리: 새 발표 없음 — 지난 브리핑과 같아요/.test(h2) && !/10월보다 \+0\.25%p/.test(h2));
  const M3 = MK('2026-12-08'); M3.rate.base = { ym: '202612', v: 3.0, pym: '202611', chg: -0.25 };
  check('메일 v88: 새 금리 달이면 그 값만 이전 대비', /기준금리 3% \(2026\.12 기준\) · 11월보다 -0\.25%p/.test(GSE.ctx.briefMarketHtml(M3, null)));
  check('메일 v88: 맨 위 요약 한 줄', /^ \* v88 변경 요약 한 줄: 모닝 브리핑 메일/m.test(read('tools/agent-backend.gs')));

  console.log(`내 비서 P0(engine #168): ${pass} 통과 · ${fail} 실패`);
  if (fail) process.exitCode = 1;
})().catch(e => { console.log('  오류:', e && e.stack || e); process.exitCode = 1; });
