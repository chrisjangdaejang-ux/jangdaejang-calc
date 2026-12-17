/* 내 비서 청약 여정 자동 확인(engine #172 — 비공개 엔진 docs/collab/39-total-solution-journeys.md 2-A) — 실행: node tools/assistant-cy-test.js </dev/null
   ① 가점 계산 뒤 비서가 먼저 제안('당첨 가능성이 있는 단지를 알려 드릴까요? [네]') — 길잡이 대화·청약 가점 화면(이 기기 저장값) 둘 다
   ② [네] → 지금 넣을 수 있는 공고(접수 예정·접수 중)만, 내 시·도, 집이 있으면 공공분양 제외, 접수일 순(가능성 순위 없음), 과거 당첨 가점 범위 + '검증 전', 자료 없는 칸은 비움
   ③ 일반 vs 특별공급: 필요한 조건만 되묻기(이미 아는 값·집 있는 세대는 묻지 않음) → 자격별 판단(집 있음·자격 없음·신생아·가점 높음)
   ④ 가점 시나리오: 숫자가 cy-engine CY.total 직접 계산과 같음(1년·3년 뒤·결혼·출산·부모 부양), 다음에 오르는 날
   ⑤ 매수 전환: 3년 동안 오를 점수 ≤ 4점이고 과거 범위 아래쪽과 8점 이상 차이일 때만 → 길잡이 '예산 맞춤 목록'(budget_apts)로 분류되는 문장
   ⑥ [챙겨 줘]: 청약 일정은 일주일 전·하루 전만(내 일정 rd), 오늘 뒤 날짜만, 같은 날 중복 없음
   ⑦ 화면 문구: 단정·권유·순위 말 없음, '기억'·다른 서비스 이름 없음, 글자 가리기 · 화면 연결(미리 보기만, ASSISTANT_ENABLED=false)
   자료: cy/notices.json(청약홈 공고 — 공개 자료) + 시험용 공고 2개(과거 자료 없는 공고·마감 공고) */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => { try { return fs.readFileSync(path.join(ROOT, p), 'utf8'); } catch (e) { return ''; } };
const ACY = require('../assets/assistant-cy.js'), CYE = require('../chungyak/cy-engine.js'), AS = require('../assets/assistant-core.js');
const G = require('../assets/guide-core.js');
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 700) : ''); } }

const TODAY = '2026-12-05';
const REAL = JSON.parse(read('cy/notices.json')).rows || [];
/* 시험용: 경기 과거 자료 없는 민영 공고(칸 비움) · 이미 마감된 공고(빠져야 함) */
const NOCUT = { no: 'T0001', n: '시험 자료없음 단지', sd: '경기도', g: '용인시 처인구', ad: '경기도 용인시 처인구 시험동', k: '민영', pb: '20261201', sp: ['20261220', '20261220'], r1: ['20261221', '20261221'], rc: ['20261220', '20261222'], pw: '20261229', f: [], ty: [['084.0000A', 84.0, 10, 5, 50000]], cut: [{ band: 1, insufficient: true, nCx: 0, nRows: 0 }] };
const DONE = { no: 'T0002', n: '시험 마감 단지', sd: '경기도', g: '용인시 처인구', ad: '경기도 용인시 처인구 시험동', k: '민영', pb: '20261101', sp: ['20261110', '20261110'], r1: ['20261111', '20261111'], rc: ['20261110', '20261112'], pw: '20261120', f: [], ty: [['059.0000A', 59.0, 10, 5, 40000]], cut: [{ band: 0, lo: 30, hi: 40, avg: 35, scope: '같은 시', nCx: 5, nRows: 9, from: '202501', to: '202610' }] };
const ROWS = REAL.concat([NOCUT, DONE]);
check('자료: 청약홈 공고 20곳 이상', REAL.length >= 20, REAL.length);

const store = o => ({ getItem: k => o[k] == null ? null : JSON.stringify(o[k]) });
const textOf = msgs => msgs.map(m => m.cy ? ACY.html(m.cy, { esc: AS.esc }) : m.care ? JSON.stringify(m.care) : String(m.t || '')).join('\n');
const flow = (P, pick) => {   // [네] → 되묻기에 pick(key) 답으로 끝까지
  let r = ACY.start(P, ROWS, CYE, TODAY), all = r.msgs.slice(), asked = [];
  for (let i = 0; i < 12; i++) {
    const q = r.msgs.filter(m => m.cy && m.cy.k === 'ask').pop(); if (!q) break;
    asked.push(q.cy.key); const v0 = pick(q.cy.key, q.cy.o), v = q.cy.o.some(o => o[0] === v0) ? v0 : q.cy.o[q.cy.o.length - 1][0]; r = ACY.answer(r.P, q.cy.key, v, ROWS, CYE, TODAY); all = all.concat(r.msgs);
  }
  return { all, asked, P: r.P, get: k => all.filter(m => m.cy && m.cy.k === k), cares: all.filter(m => m.care) };
};

/* ---------- ① 가점 계산 뒤 먼저 제안 ---------- */
const GA = { birth: '1990-03-01', married: 'n', homeown: 'n', deps: '0', accd: '2018-05-01', csido: '경기도', region: { name: '용인시 처인구', sido: '경기도' } };
const P1 = ACY.profileFromGuide(GA, CYE, TODAY);
check('① 길잡이 답 → 가점(무주택 14 + 부양 5 + 통장 10 = 29점)', P1 && P1.my === 29 && P1.my === CYE.CY.total(P1.A, TODAY).sum, P1);
const OF = ACY.offer(P1), ofH = ACY.html(OF.cy, { esc: AS.esc });
check('① 제안 문장 "이 가점으로 당첨 가능성이 있는 단지를 알려 드릴까요?" + [네]', /이 가점\(29점\)으로 당첨 가능성이 있는 단지를 알려 드릴까요\?/.test(ofH) && /data-cy="go"[^>]*>네</.test(ofH), ofH);
const PQ = ACY.profileFromGuide({ myscore: '41', homeown: 'n', csido: '서울특별시' }, CYE, TODAY);
check('① 가점만 넣어도 제안(41점, 항목 모름)', PQ && PQ.my === 41 && PQ.A === null);
const PS = ACY.profileFrom(store({ jdj_cy: { birth: '1990-03-01', married: false, own: false, deps: 0, accDate: '2018-05-01' }, jdj_cy_e: { kids: '0', old: 'n', ever: 'y', tax: 'y', head: 'y', win: 'u' }, jdj_cy_m: { mySido: '경기도', mySgg: '용인시 처인구' } }), CYE, TODAY);
check('① 청약 가점 화면 저장값(jdj_cy·jdj_cy_e·jdj_cy_m) → 같은 가점·지역·답', PS && PS.my === 29 && PS.sido === '경기도' && PS.e.kids === '0' && PS.e.win == null, PS);
check('① 저장값 없으면 제안 안 함', ACY.profileFrom(store({}), CYE, TODAY) === null && ACY.profileFrom(null, CYE, TODAY) === null);

/* ---------- ② 공고 + 과거 범위 ---------- */
const M1 = ACY.matches(P1, ROWS, CYE, TODAY);
check('② 경기도 공고만', M1.list.length >= 3 && M1.list.every(x => CYE.noticeSido(x.n) === '경기도'), M1.list.map(x => x.n.sd));
check('② 마감 공고 빠짐 · 지금 넣을 수 있는 것만', !M1.list.some(x => x.n.no === 'T0002') && M1.list.every(x => ACY.openNow(x.n, TODAY)));
check('② 순서 = 접수일 순(가능성 순위 아님)', M1.list.every((x, i, a) => !i || String(a[i - 1].first) <= String(x.first)), M1.list.map(x => x.first));
const nc = M1.list.find(x => x.n.no === 'T0001');
check('② 과거 자료 없는 칸은 비움(숫자 없음)', nc && nc.bands[0].mode === 'none' && nc.bands[0].lo == null);
const cutB = []; M1.list.forEach(x => x.bands.forEach(b => { if (b.mode === 'cut') cutB.push([x.n, b]); }));
check('② 과거 범위 = notices.json cut 그대로(cy-engine cutOf)', cutB.length >= 3 && cutB.every(([n, b]) => { const p = CYE.cutOf(n, b.band); return p.lo === b.lo && p.hi === b.hi && p.nCx === b.nCx; }));
check('② 내 가점과 차이 문장(위·안·아래)', cutB.every(([, b]) => (b.gap.w === 'down' && b.lo - 29 === b.gap.n) || (b.gap.w === 'in' && b.hi - 29 === b.gap.n) || (b.gap.w === 'up' && 29 - b.hi === b.gap.n)));
const MH = ACY.html(ACY.matchMsg(P1, M1, TODAY).cy, { esc: AS.esc });
check('② 화면: 과거 실제 당첨 가점 + 검증 전 표시 + 근거(지역·단지 수·기간) + 기준일', /과거 당첨 가점 \d+~\d+점 <i class="cyj-v">검증 전<\/i>/.test(MH) && /과거 \d+개 단지·\d+개 주택형\(20\d\d\.\d\d~20\d\d\.\d\d\)/.test(MH) && /공고 2026\.12\.05 기준/.test(MH) && /검증하는 중이라 참고로만/.test(MH), MH.slice(0, 400));
check('② 화면: 순위·가능성 판정 말 없음', !/(가능성 높음|경합|1위|2위|추천 순|당첨 확률)/.test(MH) && /당첨 가능성 순위가 아니에요/.test(MH));
check('② 화면: 자료 없는 칸은 비운다고 표시', /과거 자료가 모자라 범위를 비워 뒀어요/.test(MH));
const POWN = Object.assign({}, P1, { own: true, A: Object.assign({}, P1.A, { own: true }) });
const MO = ACY.matches(POWN, ROWS, CYE, TODAY);
check('② 집이 있으면 공공분양(국민주택) 일반공급 제외 + 이유 표시', !MO.list.some(x => x.n.k === '국민') && MO.nOut.length === 1 && M1.list.some(x => x.n.k === '국민'));
check('② 해당지역 판정(같은 시 → 해당지역, 다른 시 → 시·군 확인)', M1.list.filter(x => /용인시/.test(x.n.g)).every(x => x.area === 'here') && M1.list.filter(x => /의왕시/.test(x.n.g)).every(x => x.area === 'chk'));
const PN = Object.assign({}, P1, { sido: '' });
const R0 = ACY.start(PN, ROWS, CYE, TODAY);
check('② 지역을 모르면 지역부터 물음(공고 있는 시·도 + 전국)', R0.msgs.length === 1 && R0.msgs[0].cy.key === 'sido' && R0.msgs[0].cy.o.some(o => o[0] === 'all'));

/* ---------- ③ 일반 vs 특별공급 ---------- */
const F1 = flow(P1, k => ({ kids: '0', old: 'n', ever: 'y', tax: 'y', head: 'y', inc: '100', mar: 'no' })[k]);
check('③ 필요한 것만 되묻기(미혼·자녀 없음 → 신생아 안 물음)', F1.asked.indexOf('baby') < 0 && F1.asked.indexOf('kids') === 0 && F1.asked.indexOf('mar') < 0, F1.asked);
const FS = ACY.profileFrom(store({ jdj_cy: { birth: '1990-03-01', married: false, own: false, deps: 0, accDate: '2018-05-01' }, jdj_cy_e: { kids: '0', old: 'n', ever: 'y', tax: 'y', head: 'y' }, jdj_cy_m: { mySido: '경기도', mySgg: '용인시 처인구' } }), CYE, TODAY);
const F1b = flow(FS, () => '100');
check('③ 이미 아는 값은 다시 묻지 않음(소득만 물음)', F1b.asked.join() === 'inc', F1b.asked);
const S1 = F1.get('supply')[0];
check('③ 미혼·자녀 없음·생애최초 가능 → 표에 일반 가점제·추첨제·신혼·생애최초·다자녀·노부모·신생아', S1 && ['일반공급 가점제', '일반공급 추첨제', '신혼부부 특별공급', '생애최초 특별공급', '다자녀가구 특별공급', '노부모 부양 특별공급', '신생아 특별공급'].every(t => S1.cy.rows.some(r => r.t === t)), S1 && S1.cy.rows.map(r => r.t));
check('③ 유형마다 뽑는 방식(가점·추첨·자녀 수 등)', S1.cy.rows.every(r => r.how && r.how.length > 4) && /추첨/.test(S1.cy.rows.find(r => r.t === '생애최초 특별공급').how));
check('③ 신혼부부: 미혼이면 어려움', S1.cy.rows.find(r => r.t === '신혼부부 특별공급').g === 'no');
check('③ 판단 문장 + 이유 + 주의 + 근거(규칙 조문)', S1.cy.head && S1.cy.why.length && S1.cy.warn.length >= 3 && /제1635호/.test(S1.cy.law), S1.cy);
check('③ 가점 낮고 생애최초 가능 → 생애최초 특별공급 쪽(추첨이라 가점 무관)', /생애최초 특별공급이 유리해 보여요/.test(S1.cy.head) && /추첨/.test(S1.cy.why.join(' ')), S1.cy.head);
// 집 있음
const FO = flow(POWN, () => 'n');
check('③ 집 있는 세대: 되묻지 않고 특별공급 어려움 → 일반(추첨) 안내', FO.asked.length === 0 && /특별공급은 어려워요/.test(FO.get('supply')[0].cy.head), FO.asked);
// 특공 자격 없음(과거 집 있었음·자녀 없음·부모 부양 없음)
const FN = flow(P1, k => ({ kids: '0', old: 'n', ever: 'n', head: 'y', inc: 'u' })[k]);
check('③ 특별공급 자격 없음 → 일반공급', /일반공급이 맞아요/.test(FN.get('supply')[0].cy.head) && FN.asked.indexOf('tax') < 0, [FN.get('supply')[0].cy.head, FN.asked]);
// 신혼 + 2세 미만 자녀
const GB = { birth: '1993-06-10', married: 'y', marDate: '2024-04-20', homeown: 'n', deps: '2', accd: '2019-01-15', csido: '경기도', region: { name: '용인시 처인구', sido: '경기도' } };
const PB = ACY.profileFromGuide(GB, CYE, TODAY);
const FB = flow(PB, k => ({ kids: '1', baby: 'y', old: 'n', ever: 'y', tax: 'y', head: 'y', inc: '140' })[k]);
const SB = FB.get('supply')[0].cy;
check('③ 신혼·2세 미만 자녀 → 신생아·신혼 특별공급 해당 가능, 판단은 특별공급 쪽', SB.rows.find(r => r.t === '신생아 특별공급').g !== 'no' && SB.rows.find(r => r.t === '신혼부부 특별공급').g !== 'no' && /특별공급이 유리해 보여요/.test(SB.head), SB.head);
check('③ 소득 기준 문장(규칙 비율) 함께', SB.rows.some(r => /140% 이하/.test(r.inc || '')));
const FB2 = flow(PB, k => ({ kids: '1', baby: 'y', old: 'n', ever: 'y', tax: 'y', head: 'y', inc: 'over' })[k]);
check('③ 소득이 기준보다 많으면 우선 물량에서 빠진다고 주의', FB2.get('supply')[0].cy.rows.some(r => /우선 물량에서 빠지고/.test(r.me)));
// 가점 높음(다자녀)
const GH = { birth: '1975-02-01', married: 'y', marDate: '2001-05-01', homeown: 'n', deps: '4', accd: '2004-03-01', csido: '경기도', region: { name: '용인시 처인구', sido: '경기도' } };
const PH = ACY.profileFromGuide(GH, CYE, TODAY);
const FH = flow(PH, k => ({ kids: '3', baby: 'n', old: 'n', ever: 'y', tax: 'y', head: 'y', inc: '160' })[k]);
check('③ 가점이 과거 범위 위쪽 이상 → 일반 가점제로도 겨뤄 볼 만 + 특공 함께·평생 한 번 주의', PH.my >= 70 && /겨뤄 볼 만해요/.test(FH.get('supply')[0].cy.head) && /평생 한 번/.test(FH.get('supply')[0].cy.why.join(' ')), [PH.my, FH.get('supply')[0].cy.head]);

/* ---------- ④ 가점 시나리오 ---------- */
const SC1 = ACY.scenarios(Object.assign({}, P1, { today: TODAY }), CYE, TODAY);
const T = (o, d) => CYE.CY.total(Object.assign({}, P1.A, o || {}), d || TODAY).sum;
const rowOf = t => SC1.rows.find(r => r.t.indexOf(t) === 0);
check('④ 지금 29점', rowOf('지금').sum === 29);
check('④ 1년 뒤 = CY.total(1년 뒤) = 32점', rowOf('1년 뒤').sum === T(null, '2027-12-05') && rowOf('1년 뒤').sum === 32, rowOf('1년 뒤'));
check('④ 3년 뒤 = CY.total(3년 뒤)', rowOf('3년 뒤').sum === T(null, '2029-12-05'));
check('④ 결혼하면 = 배우자 부양가족 +1(34점)', rowOf('결혼하면').sum === T({ married: true, marDate: TODAY, deps: 1 }) && rowOf('결혼하면').sum === 34);
check('④ 아이가 생기면 = 부양가족 +1', rowOf('아이가 생기면').sum === T({ deps: 1 }));
check('④ 부모님 3년 = 부양가족 +2, 3년 뒤', rowOf('부모님').sum === T({ deps: 2 }, '2029-12-05'));
check('④ 다음에 오르는 날 = 무주택 7년 되는 2027-03-01(31점)', SC1.next && SC1.next.d === '2027-03-01' && SC1.next.sum === 31, SC1.next);
check('④ 기혼이면 결혼 줄 없음', !ACY.scenarios(Object.assign({}, PB), CYE, TODAY).rows.some(r => /결혼/.test(r.t)));
const SH = ACY.html(F1.get('scen')[0].cy, { esc: AS.esc });
check('④ 화면 표: 경우·가점·바뀌는 것 + 근거(별표 1) + 기준일', /<th scope="col">경우<\/th><th scope="col">가점<\/th>/.test(SH) && /별표 1/.test(SH) && /기준일 2026-12-05/.test(SH) && /\+3점/.test(SH));
check('④ 결혼·출산을 권하지 않는 문장', /가점 때문에 정할 일이 아니라/.test(SH));
check('④ 가점만 넣은 경우: 시나리오 대신 질문에 답하라는 안내', (() => { const f = flow(PQ, () => 'n'); return !f.get('scen').length && f.all.some(m => m.cy && m.cy.k === 'lead' && /청약 가점 화면에서 질문에 답하시면/.test(m.cy.t)); })());
check('④ 법 규칙표는 cy-engine 그대로(무주택 15년 32점·부양 6명 35점·통장 15년 17점)', CYE.CY.accScore(180) === 17 && CYE.CY.dependents(6, new Date('2026-12-05')).pts === 35 && CYE.CY.homeless({ birth: '1970-01-01' }, new Date('2026-12-05')).pts === 32);

/* ---------- ⑤ 매수 전환 ---------- */
check('⑤ 젊은 무주택(3년 +9점) → 매수 제안 없음', !F1.get('buy').length && SC1.up3 === 9);
const GOLD = { birth: '1960-05-01', married: 'n', homeown: 'n', deps: '0', accd: '2005-01-01', csido: '서울특별시' };
const PG = ACY.profileFromGuide(GOLD, CYE, TODAY);
const FG = flow(PG, k => ({ kids: '0', old: 'n', ever: 'n', head: 'y', inc: 'u' })[k]);
const BG = FG.get('buy')[0];
check('⑤ 기간 점수 최고(무주택 32·통장 17) + 서울 과거 범위와 차이 큼 → 매수 계획 제안', PG.my === 54 && BG && BG.cy.up <= ACY.RULE.upMax && BG.cy.gap >= ACY.RULE.gapMin, [PG.my, BG && BG.cy]);
const BH = ACY.html(BG.cy, { esc: AS.esc });
check('⑤ 제안 문장 "청약 대신 매수 계획을 같이 볼까요?" [네]', /청약 대신 매수 계획을 같이 볼까요\?/.test(BH) && /data-cy="buy"[^>]*>네</.test(BH));
check('⑤ 매수 문장은 예산 맞춤 목록(budget_apts)으로', (() => { const SCJ = JSON.parse(read('assets/guide/scenarios.json')), LEX = JSON.parse(read('assets/guide/lexicon.json')); const r = G.classify(ACY.BUY_Q, Object.assign({}, SCJ, { lex: LEX }), { sgg: [], sido: [{ name: '서울특별시', short: '서울' }], today: TODAY }); return r.top && r.top.id === 'budget_apts'; })());
check('⑤ 오를 여지 있으면(가점 높음·차이 작음) 제안 없음', !FH.get('buy').length);
check('⑤ 과거 범위가 없으면 제안하지 않음', ACY.buyCheck(PG, { up3: 0 }, { list: [] }) === null);

/* ---------- ⑥ [챙겨 줘] ---------- */
const C1 = F1.cares;
check('⑥ 답마다 챙길 날(공고 카드·특공 접수·가점 오르는 날)', C1.length >= 3 && C1.some(c => /^care:.*:cy:first$/.test(c.id)) && C1.some(c => /:sp:s$/.test(c.id)) && C1.some(c => /:cy:up$/.test(c.id)), C1.map(c => c.id));
check('⑥ 청약 일정: 일주일 전·하루 전(rd [7,1]) · 종류 cy · 오늘 뒤', C1.every(c => c.care.k === 'cy' && c.care.rd.join() === '7,1' && c.care.d > TODAY));
const firstOpen = M1.list.map(x => x.first).filter(d => d.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3') > TODAY).sort()[0];
check('⑥ 첫 챙길 날 = 맞는 공고 중 가장 가까운 접수일', C1[0].care.d === firstOpen.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3'), [C1[0].care.d, firstOpen]);
check('⑥ 같은 id 중복 없음', new Set(C1.map(c => c.id)).size === C1.length);
const PL = AS.cleanPlans([{ d: '2026-12-14', k: 'cy', t: '1순위 접수', rd: [7, 1] }]);
check('⑥ 내 일정에 rd 저장', PL[0].rd && PL[0].rd.join() === '7,1');
const at = d => AS.proactive({ today: d, plans: PL }).filter(m => m.kind === 'plan');
check('⑥ D-7·D-1에만 먼저 알림(D-30·당일 없음)', at('2026-12-07').length === 1 && at('2026-12-13').length === 1 && at('2026-11-14').length === 0 && at('2026-12-14').length === 0 && at('2026-12-10').length === 0);
check('⑥ rd 없는 일정은 그대로(한 달 전·일주일 전·하루 전·당일)', AS.proactive({ today: '2026-11-14', plans: AS.cleanPlans([{ d: '2026-12-14', k: 'cy', t: 'x' }]) }).filter(m => m.kind === 'plan').length === 1);

/* ---------- ⑦ 화면 문구 ---------- */
const ALL = [F1, FO, FN, FB, FB2, FH, FG].map(f => textOf(f.all)).join('\n') + ofH;
const BAD = /(반드시|확실히|무조건|보장|당첨될 거|당첨돼요|추천해|추천 단지|유망|사세요|넣으세요|투자하세요|가능성 높음|경합)/;
check('⑦ 단정·권유·순위 말 없음', !BAD.test(ALL), (ALL.match(BAD) || [])[0]);
check('⑦ \'기억\' 표현 없음', !/기억/.test(ALL + read('assets/assistant-cy.js').replace(/\/\*[\s\S]*?\*\//g, '')));
check('⑦ 다른 부동산 서비스 이름 없음', !/(직방|호갱노노|리치고|아실|밸류맵|다방|네이버\s*부동산|KB\s*부동산|부동산원 청약홈 앱)/.test(ALL));
check('⑦ 쉬운 ~요체(질문·판단 문장)', [S1.cy.head, SB.head].concat(Object.values(ACY.QS).map(q => q.t)).every(t => /(요|요\?|요\.|세요\?|나요\?|가요\?)/.test(t)));
const XSS = ACY.html({ k: 'ask', key: 'x', t: '<img src=x onerror=alert(1)>', o: [['"><b>', '<b>x</b>']] }, { esc: AS.esc });
check('⑦ 글자 가리기(escape)', !/<img|<b>x/.test(XSS) && /&lt;img/.test(XSS));
check('⑦ 답한 질문은 단추를 닫고 고른 답 표시', /고른 답 ✓/.test(ACY.html({ k: 'ask', key: 'kids', t: 'q', o: [['0', '없어요']], done: '고른 답' }, { esc: AS.esc })) && !/data-cy/.test(ACY.html({ k: 'ask', key: 'kids', t: 'q', o: [['0', '없어요']], done: '고른 답' }, { esc: AS.esc })));
check('⑦ 바깥으로 보내는 코드 없음(fetch·XMLHttpRequest·sendBeacon)', !/(fetch\(|XMLHttpRequest|sendBeacon)/.test(read('assets/assistant-cy.js')));
const page = read('assistant/index.html'), cfg = read('assets/config.js'), cyp = read('chungyak/index.html');
check('⑦ 내 비서 화면이 청약 여정을 불러옴 + 가점 계산 뒤 제안(길잡이 cy_where) + 청약 화면에서 넘어오기(from=cy)', /assets\/assistant-cy\.js\?v=\d+/.test(page) && /S0\.id === 'cy_where' && S0\.done/.test(page) && /from=cy/.test(page) && /data-cy/.test(page));
check('⑦ [챙겨 줘] 일주일 전·하루 전 문장·저장(rd)', /rd: cm\.care\.rd/.test(page) && /'일주일 전' : n === 1 \? '하루 전'/.test(page));
check('⑦ 청약 가점 화면: 이어 가기 링크는 숨김 기본, 미리 보기·켜짐일 때만', /id="toAsst" hidden href="\.\.\/assistant\/\?from=cy"/.test(cyp) && /jdj_assistant_preview/.test(cyp));
check('⑦ 내 비서 일반 공개(ASSISTANT_ENABLED=true, 대표 2026-12-09 09:47)', /ASSISTANT_ENABLED:\s*true/.test(cfg));
check('⑦ 서비스 워커가 새 assistant-core 를 씀', /assistant-core\.js\?v=22/.test(read('sw.js')) && /assistant-core\.js\?v=22/.test(page));

/* 서울 점수 일반 질문과 고양시 종료 공고는 같은 청약홈 과거 자료에서 답해요. */
check('서울 청약 당첨에 필요한 점수 문의', ACY.historyIntent('서울에서 청약 당첨되려면 몇점 정도 되야해?'));
check('고양시 완료 청약 점수 문의', ACY.historyIntent('경기도 고양시 최근 청약 완료된 아파트들 청약 점수 알려줘'));
check('개인 가점 계산은 기존 상담으로', !ACY.historyIntent('무주택 5년이고 청약 가점 몇 점이에요?'));
check('신청 자격 질문은 기존 상담으로', !ACY.historyIntent('생애최초 청약 특별공급 자격 조건 알려주세요'));
const hOpts = { today: '2026-12-17', label: '경기 고양시', sido: '경기도', districts: ['고양시 덕양구', '고양시 일산동구'] };
const scoreRow = (loc, name, area, group, lo, hi, no, ym = '202611') => [loc, name, ym, area, 1, group, lo, (lo + hi) / 2, hi, '', no];
const realGoyang = '2026000585';
const historic = ACY.historyData([
  scoreRow('고양시 덕양구', '고양 한신더휴 퍼스트원', 71, 'h', 48, 63, realGoyang),
  scoreRow('고양시 덕양구', '고양 한신더휴 퍼스트원', 84, 'h', 54, 63, realGoyang),
  scoreRow('고양시 덕양구', '고양 한신더휴 퍼스트원', 84, 'h', 56, 65, realGoyang),
  scoreRow('고양시 덕양구', '기타지역 점수', 84, 'e', 30, 57, realGoyang),
  scoreRow('파주시', '인접 도시', 84, 'h', 20, 84, '2026000901'),
  scoreRow('고양시 일산동구', '과거 단지', 84, 'h', 50, 55, '2026000098', '202605'),
  scoreRow('고양시 일산동구', '기간 지남', 84, 'h', 10, 17, '2024000911', '202511'),
  scoreRow('고양시 덕양구', '가점 없음', 84, 'h', 0, 0, '2026000902'),
  scoreRow('고양시 덕양구', '발표 전', 84, 'h', 33, 66, '2026000903')
], [{ no: realGoyang, pw: '20261209', ty: [['059.8728', 59.87, 7, 19], ['071.9348', 71.93, 21, 24], ['084.9614', 84.96, 13, 18]] }, { no: '2026000903', pw: '20261221' }], hOpts);
check('지역·발표일·공고월·거주구분·유효 점수로 필터', historic.count === 2 && historic.items.map(x => x.name).join() === '고양 한신더휴 퍼스트원,과거 단지', historic);
check('같은 전용면적 주택형을 범위로 합산', historic.items[0].span === '48~65점' && historic.items[0].sizes[1].text === '54~65점' && historic.items[0].sizes[1].types === 2);
const hHTML = ACY.html(historic, {});
check('실제 공급 수와 청약 다음 단계 두 버튼', /특별공급 61세대/.test(hHTML) && /청약 가점 확인하기/.test(hHTML) && /청약 당첨 가능성 확인하기/.test(hHTML));
check('내 55점: 주택형 기준 비교와 청약 진단으로 이동', /최저점보다 7점 높아요/.test(ACY.html(Object.assign({}, historic, { score: 55 }), {})) && /&amp;score=55#gen/.test(ACY.html(Object.assign({}, historic, { score: 55 }), {})));
const rank = require('../assets/asst-rank.js');
const provinceWords = ['서울', '부산', '대구', '인천', '전남광주', '대전', '울산', '세종', '경기도', '강원도', '충북', '충청남도', '전라북도', '경북', '경상남도', '제주도'];
const regions = { sido: CYE.SIDO.map((name, i) => ({ id: `s${String(i).padStart(2, '0')}`, name })), sgg: {} };
provinceWords.forEach((name, i) => {
  const q = `${name} 최근 청약 완료된 아파트들 당첨 가점 알려줘`;
  check(`전국 시·도 청약 조회 — ${name}`, ACY.historyIntent(q) && rank.regionOf(q, regions)?.name === CYE.SIDO[i]);
});
check('대화의 숫자와 일반 날짜를 구분하고 명시적 0을 허용', ACY.historyScore('제 가점은 55점이에요') === 55 && ACY.historyScore('0점') === 0 && ACY.historyScore('55년생이에요') == null);

console.log(`assistant-cy-test: ${pass} 통과, ${fail} 실패`);
if (fail) process.exit(1);
