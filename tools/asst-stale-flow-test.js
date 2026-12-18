/* 길잡이가 묻는 중 새 질문(대표 12/8 — 아침 '전세 만기 재계약' 날짜 질문에 멈춘 채 저녁에 홈 질문 칸 ?q=·입력칸으로 '잠실엘스 시세'를 물으면
   날짜 답으로 받아 '제가 잘 못 알아들었어요') — node tools/asst-stale-flow-test.js </dev/null
   ① 묻는 상태 만료(guide-core askStale): 2시간이 지나거나 한국 날짜가 바뀌면 만료
   ② 답 형식 미리 보기(chatTry): 묻는 칸(날짜·금액·예/아니요·고르기)이 채워졌는지 — 다른 칸만 채워진 '은마 34평 얼마예요?'는 맞지 않음
   ③ 새 질문 판단(ownQ): 시세·생활·통계·다른 상담 말·묻는 말투 → 새 질문, '음'·'2027년 3월'은 아님
   ④ 같은 유형 흐름: 대출·청약·세금(양도세·종부세) 되묻기도 같은 판단 — 종부세 공시가격 되묻기의 단지 이름(gsLook)은 그대로, 세금과 관계없는 '잠실엘스 시세'만 놓아줌
   ⑤ 화면 연결(guide.js·assistant): 끊을 때 첫 말풍선 없이 새 질문에 바로 답하고, 답 맨 아래 작은 단추 [아까 ○○ 이어서 하기](^rs:) 한 줄(대표 12/14) · 물은 때 기록(askAt) · 되물은 단지·지역 합치기도 새 질문·만료면 안 합침
   ⑥ 혼합 경로(assistant-hybrid): 되묻던 것(need)도 2시간·날짜가 바뀌었거나 새 질문이면 이어 받지 않음, 종부세 단지 후보 고르기는 그대로
   화면 확인(Playwright 390px)은 아래 ⑦ — playwright 가 없으면 건너뜀 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const G = require('../assets/guide-core.js');
const SC = JSON.parse(read('assets/guide/scenarios.json')), LEX = JSON.parse(read('assets/guide/lexicon.json'));
const D = { sc: SC.sc, lex: LEX, q: SC.q, narrow: SC.narrow };
const CTX = { sgg: [{ code: '11680', name: '강남구', sido: '서울특별시', short: '서울' }, { code: '11710', name: '송파구', sido: '서울특별시', short: '서울' }], today: '2026-12-08' };
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } }
const K = iso => Date.parse(iso);

/* ① 만료 */
check('만료: 물은 때 없음 → 만료 아님', G.askStale(0, K('2026-12-08T19:44:00+09:00')) === false);
check('만료: 1시간 59분 → 아님', G.askStale(K('2026-12-08T08:10:00+09:00'), K('2026-12-08T10:09:00+09:00')) === false);
check('만료: 2시간 넘음 → 만료', G.askStale(K('2026-12-08T08:10:00+09:00'), K('2026-12-08T10:11:00+09:00')) === true);
check('만료: 아침 → 같은 날 저녁(재현) → 만료', G.askStale(K('2026-12-08T08:10:00+09:00'), K('2026-12-08T19:44:00+09:00')) === true);
check('만료: 23:50 → 00:10(한국 날짜 바뀜) → 만료', G.askStale(K('2026-12-08T23:50:00+09:00'), K('2026-12-09T00:10:00+09:00')) === true);
check('만료: 한국 날짜 기준(UTC 날짜 바뀜은 아님) 08:30 → 09:30', G.askStale(K('2026-12-08T08:30:00+09:00'), K('2026-12-08T09:30:00+09:00')) === false);

/* ② 답 형식 미리 보기 */
const st = (id, key, a) => ({ id, a: Object.assign({}, a || {}), from: {}, skip: [], asked: { key, nf: 0, ext: 0 } });
const tryOf = (id, key, t, a) => G.chatTry(st(id, key, a), t, D, CTX);
const J = st('jeonse_renew', 'end'); const J0 = JSON.stringify(J); G.chatTry(J, '2027년 3월', D, CTX);
check('미리 보기는 상태를 바꾸지 않음', JSON.stringify(J) === J0);
['2027년 3월', '내년 3월이요', '2027.3.20', '3월 15일', '모르겠어요'].forEach(t => check(`전세 만기일 답 맞음: ${t}`, tryOf('jeonse_renew', 'end', t).fit, tryOf('jeonse_renew', 'end', t)));
['잠실엘스 시세', '은마 34평 얼마예요?', '송파구 1인가구 비율', '음', 'ㅁㄴㅇㄹ', '대출 얼마나 나와요?'].forEach(t => check(`전세 만기일 답 아님: ${t}`, !tryOf('jeonse_renew', 'end', t).fit, tryOf('jeonse_renew', 'end', t)));
check('종부세 얼마? → 다른 고민(switched)은 그대로', tryOf('jeonse_renew', 'end', '종부세 얼마나 나와요?').r.switched === 'prop_tax');

/* ③ 새 질문 */
['잠실엘스 시세', '은마 34평 얼마예요?', '송파구 1인가구 비율', '대출 얼마나 나와요?', '헬리오시티 관리비', '오늘 브리핑', '근처 지하철역 어디예요?', '이 단지 어때요?', '청약 넣어도 될까요?'].forEach(t => check(`새 질문: ${t}`, G.ownQ(t), t));
['음', '2027년 3월', '3억이요', '네', '아니요', '모르겠어요', '잠실엘스', '84㎡', 'ㅁㄴㅇㄹ', '집이 두 채예요'].forEach(t => check(`새 질문 아님: ${t}`, !G.ownQ(t), t));

/* ④ 같은 유형 흐름 — 대출·청약·세금 되묻기 */
const scOf = id => SC.sc.find(s => s.id === id);
const qTypes = {};
SC.sc.forEach(s => (s.ask || []).forEach(k => { const ty = SC.q[k] && SC.q[k].type; if (ty && !qTypes[ty]) qTypes[ty] = { id: s.id, k }; }));
check('묻는 형식(날짜·금액·예/아니요·고르기) 모두 시나리오에 있음', ['date', 'money', 'yesno', 'choice'].every(t => qTypes[t]), Object.keys(qTypes));
Object.keys(qTypes).forEach(ty => {
  const { id, k } = qTypes[ty];
  check(`${ty}(${id}.${k}) 질문에 '잠실엘스 시세'는 맞지 않고 새 질문`, !tryOf(id, k, '잠실엘스 시세').fit && G.ownQ('잠실엘스 시세'));
  check(`${ty}(${id}.${k}) 질문에 '모르겠어요'는 넘김(맞음)`, tryOf(id, k, '모르겠어요').fit);
});
const loan = SC.sc.find(s => /loan/.test(s.id) && (s.ask || []).some(k => SC.q[k].type === 'money'));
if (loan) { const k = loan.ask.find(k => SC.q[k].type === 'money'); check(`대출(${loan.id}.${k}) '7억이요' 맞음`, tryOf(loan.id, k, '7억이요').fit); check(`대출(${loan.id}.${k}) '잠실엘스 시세' 아님`, !tryOf(loan.id, k, '잠실엘스 시세').fit); }
else check('대출 시나리오(금액 질문) 있음', false);
const cy = scOf('cy_where'); check('청약 시나리오 있음', !!cy);
if (cy) { const k = cy.ask[0], q = SC.q[k]; const good = q.type === 'money' ? '3000만원' : q.type === 'num' ? '3명' : q.type === 'date' ? '2015년 3월' : q.type === 'yesno' || q.type === 'yesno3' ? '네' : q.opts ? String(q.opts[0][1]) : '모르겠어요';
  check(`청약(${k}:${q.type}) '${good}' 맞음`, tryOf('cy_where', k, good).fit, tryOf('cy_where', k, good)); check(`청약(${k}) '잠실엘스 시세' 아님`, !tryOf('cy_where', k, '잠실엘스 시세').fit); }
const cgt = SC.sc.find(s => (s.ask || []).indexOf('rs') >= 0);
if (cgt) { check(`양도세(${cgt.id}.rs) '5년 살았어요' 맞음`, tryOf(cgt.id, 'rs', '5년 살았어요').fit); check(`양도세(${cgt.id}.rs) '잠실엘스 시세' 아님`, !tryOf(cgt.id, 'rs', '잠실엘스 시세').fit); }
/* 종부세 공시가격 되묻기(gsLook): 단지 이름은 그대로 공시가격 찾기, 세금과 관계없는 새 질문은 놓아줌 */
const AC = { nameText: t => { const m = /(은마|잠실엘스|헬리오시티|래미안)/.exec(t); return { name: m ? m[1] : '' }; } };
const PT = { id: 'prop_tax', a: {}, from: {}, skip: [], asked: { key: 'pub' } };
check('gsLook: 은마 34평 → 공시가격 찾기(그대로)', G.gsLook(PT, '은마 34평', AC) === true);
check('gsLook: 잠실엘스 종부세 → 그대로', G.gsLook(PT, '잠실엘스 종부세', AC) === true);
check('gsLook: 은마 공시가격 → 그대로', G.gsLook(PT, '은마 공시가격', AC) === true);
check('gsLook: 잠실엘스 시세 → 놓아줌', G.gsLook(PT, '잠실엘스 시세', AC) === false);
check('gsLook: 헬리오시티 관리비 → 놓아줌', G.gsLook(PT, '헬리오시티 관리비', AC) === false);

/* ⑤ 화면 연결 */
const GJ = read('assets/guide.js'), AS = read('assistant/index.html');
check('guide.js: 물은 때 기록(askAt)', /ST\.asked = \{[^}]+\}; ST\.askAt = Date\.now\(\)/.test(GJ));
check('guide.js: 묻는 중 새 질문 판단(chatTry·askStale·ownQ·단지 이름)', /C\(\)\.chatTry\(ST, t, D, ctx\)/.test(GJ) && /C\(\)\.askStale\(lastAt\)/.test(GJ) && /brk = stale \|\| C\(\)\.ownQ\(t\)/.test(GJ) && /dnames\(t\)/.test(GJ.slice(GJ.indexOf('brk = stale'))));
check('guide.js: 판단은 다른 경로(소식 카드·통계·역·관리비·혼합)보다 먼저', GJ.indexOf('C().chatTry(ST, t, D, ctx)') < GJ.indexOf('if (o.ctxAnswer && t'));
check('guide.js: gsLook·다른 고민(switched)은 그대로', /gsKeep = !stale && C\(\)\.gsLook/.test(GJ) && /!\(TR\.r\.switched && !stale\)/.test(GJ));
/* 대표 12/14 09:57 실기기: 분명한 새 질문에 '아까 ○○ 얘기는 잠시 두고 —' 첫 말풍선은 군더더기 → 바로 답하고 맨 아래 작은 단추 한 줄만(pzOnly) */
check("guide.js: '잠시 두고' 첫 말풍선 없음", !/얘기는 잠시 두고 — 새로 물어보신 것부터/.test(GJ));
check('guide.js: 잠시 둔 상태(pz)는 답 뒤 맨 아래 단추 줄(pauseTail · pzOnly)', /PZP = \{ pz, pzw: why, pzt: C\(\)\.shortT\(pz\.id, D\) \}/.test(GJ) && /pzOnly: 1, pz: P\.pz/.test(GJ) && /try \{ pauseTail\(\); \}/.test(GJ));
check('guide.js: 단추 줄은 다른 답의 빠른 단추를 가리지 않음(qLast 건너뜀)', /LOG\[k\]\.care \|\| LOG\[k\]\.pzOnly/.test(GJ));
check('내 비서: 단추 줄(pzOnly) — 말풍선 없이 [아까 ○○ 이어서 하기]', /if \(m\.pzOnly\) return m\.pz \? row\('<div class="qs2 pzq"><button type="button" data-qv="\^rs:'/.test(AS) && /L\[k\]\.care \|\| L\[k\]\.pzOnly/.test(AS));
check('짧은 이름: 모든 고민에 있음 · 전세 만기', SC.sc.every(s => G.shortT(s.id, D) && G.shortT(s.id, D).length <= 12 && !/[?？]/.test(G.shortT(s.id, D))) && G.shortT('jeonse_renew', D) === '전세 만기', SC.sc.map(s => G.shortT(s.id, D)));
check('guide.js: [이어서 하기] 단추(^rs:) — 길잡이 화면', /data-qv="\^rs:\$\{esc\(m\.id/.test(GJ) && / 이어서 하기<\/button>/.test(GJ));
check('guide.js: [이어서 하기] 누르면 그 흐름을 되살려 다시 물음(think)', /\/\^\\\^rs:\/\.test\(String\(qv\)\)/.test(GJ) && /ST = pz; ST\.done = false; ST\.asked = null/.test(GJ));
check('guide.js: 잠시 둔 흐름은 하나만', /LOG\.forEach\(m => \{ if \(m && m\.pz\) delete m\.pz; \}\)/.test(GJ));
check('guide.js: 되물은 단지·지역 합치기 — 새 질문이면 안 합침(4곳)', (GJ.match(/PEND && t && qv === undefined && \(!ST \|\| !ST\.id \|\| ST\.done\) && !C\(\)\.ownQ\(t\)/g) || []).length === 4);
check('guide.js: 되물은 단지·지역도 만료', /C\(\)\.askStale\(PAT\)\) \{ mapSeed = VPEND = RPEND = SPEND = LPEND = ''; \}/.test(GJ));
check('내 비서: [이어서 하기] 단추(^rs:)', /m\.pz \? '<div class="qs2"><button type="button" data-qv="\^rs:'/.test(AS));
check('버전: guide-core v48·guide v82·hybrid v16 이상 (화면·서비스 워커)', ['index.html', 'assistant/index.html', 'solve/index.html', 'sw.js'].every(f => /guide-core\.js\?v=(5[4-9]|[6-9]\d)/.test(read(f)) && /guide\.js\?v=(8[8-9]|9\d|1\d\d)/.test(read(f))) && +(/assistant-hybrid\.js\?v=(\d+)/.exec(AS) || [0, 0])[1] >= 16);   // v101 hybrid v17(도구 결과 res — 두 AI 실제 AI 시험)

/* ⑥ 혼합 경로 */
global.window = undefined;
const HYB = require('../assets/assistant-hybrid.js');
const HB = HYB.create ? HYB : (global.JDJ_HYBRID || HYB);
const hy = HB.create({ gw: { plan: async () => ({ ok: false }) }, E: {} });
const now = Date.now();
const H = (need, at, goal) => ({ goal: goal || 'hold', slots: {}, need, at, texts: [] });
check('혼합: 되묻는 중 금액 답은 이어 받음', hy.route('16억이요', H(['pub'], now - 60e3), {}) === true);
check("혼합: 되묻는 중 '잠실엘스 시세'는 이어 받지 않음", hy.route('잠실엘스 시세', H(['pub'], now - 60e3), {}) === false);
check('혼합: 2시간 지난 되묻기는 이어 받지 않음', hy.route('16억이요', H(['pub'], now - 2 * 3600e3 - 60e3), {}) === false);
check('혼합: 종부세 + 단지 이름은 그대로 혼합 경로', hy.route('은마 34평 종부세', H(['pub'], now - 60e3), { guideBusy: true }) === true);
const HS = read('assets/assistant-hybrid.js');
check('혼합: 종부세 단지 후보 고르기도 새 질문·만료면 건너뜀', /indexOf\('danji'\) >= 0 && !askOff\(t, hst\)/.test(HS));

console.log(`asst-stale-flow 단위: 통과 ${pass} · 실패 ${fail}`);
if (fail) process.exit(1);
