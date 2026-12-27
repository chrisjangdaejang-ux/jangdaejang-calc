/* 맞춤형 비서톡(assets/asst-tailor.js) 자동 확인 — 실행: node tools/asst-tailor-test.js
   ① 누구 이야기인지(내 집 > 관심 단지 > 관심 지역 > 이전 질문 주제) ② '왜' 한 줄: 실제 날짜 범위·근거 있는 말만·미래 예측 없음
   ③ 다음 질문: 그 사람에게 쓸모 있는 것 먼저(내 집 → 세금, 전세가율 → 보증보험), 단추 값은 '^q:'(손으로 친 질문과 같은 경로 = v2)
   ④ 알림 한 벌(단추 2개·길이) ⑤ 광고성·자동 뉴스 빼기 ⑥ 이전 질문은 주제 이름만 ⑦ 스위치 기본 꺼짐 ⑧ 서버로 보내는 코드 없음
   여러 조합(관심 단지·보유 부동산·이전 질문 주제·일정)을 실제 소식 계산(assistant-core proactive)과 함께 돌려요. */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const T = require('../assets/asst-tailor.js'), A = require('../assets/assistant-core.js');
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } }

const TODAY = '2026-12-27';
const R0 = { g: '26320', d: '구포동', a: '가상숲아파트', b: '59㎡대', py: 25, hh: 1176, chg: 21.6, prev: -6.6, n3: 5, sd: '부산', w: [['4~6월', 14350, 8], ['7~9월', 13400, 7], ['10~12월', 16300, 5]], low: 1 };
const R1 = Object.assign({}, R0, { a: '가상내림단지', d: '연산동', g: '26470', chg: -8.2, w: [['4~6월', 50000, 20], ['7~9월', 50000, 22], ['10~12월', 45900, 18]] });
const M = { date: TODAY, status: 'ok', rise: [R0, R1], rate: null };
const DJ0 = { code: R0.g, dong: R0.d, apt: R0.a, band: R0.b }, DJ1 = { code: R1.g, dong: R1.d, apt: R1.a, band: R1.b };
const cards = watch => A.proactive({ today: TODAY, now: Date.parse(TODAY + 'T09:00:00+09:00'), qa: null, M, briefs: {}, news: null, f: {}, prefs: { areas: [], topics: [] }, plans: [], watch });
const NOW = Date.parse(TODAY + 'T09:00:00+09:00');

/* ---------- 기간 이름 → 실제 날짜 ---------- */
check('진행 중 칸은 확인일까지', T.periodKo('10~12월', TODAY) === '2026년 10월 1일~12월 27일', T.periodKo('10~12월', TODAY));
check('끝난 칸은 그 달 마지막 날', T.periodKo('7~9월', TODAY) === '2026년 7월 1일~9월 30일', T.periodKo('7~9월', TODAY));
check('해 넘김: 1월 확인 때 10~12월은 지난해', T.periodKo('10~12월', '2027-01-05') === '2026년 10월 1일~12월 31일', T.periodKo('10~12월', '2027-01-05'));
check('해 넘김: 1월 확인 때 1~3월은 올해 그날까지', T.periodKo('1~3월', '2027-01-05') === '2027년 1월 1일~1월 5일', T.periodKo('1~3월', '2027-01-05'));
check('2월 마지막 날(윤년 아님)', T.periodKo('1~2월', '2027-05-01') === '2027년 1월 1일~2월 28일', T.periodKo('1~2월', '2027-05-01'));
check('모르는 이름은 빈칸(지어내지 않음)', T.periodKo('최근', TODAY) === '' && T.periodKo('10~12월', '') === '');

/* ---------- 실제 소식 계산과 함께: 조합별 ---------- */
const all = [];
function run(name, watch, ctx) {
  const msgs = cards(watch), t = T.tailor(msgs, ctx), p = T.push(t);
  all.push({ name, t, p });
  return { msgs, t, p };
}
/* 1 내 집이 값이 오른 단지 */
let r = run('내 집', [DJ0], { homes: [DJ0], watch: [], topics: [] });
check('내 집: 맨 앞이 내 집 소식', r.t && r.t.role === 'own' && r.t.m.cx.apt === R0.a, r.t && r.t.role);
check('내 집: 왜 한 줄에 내 집·실제 날짜 범위·건수', /^내 집 가상숲아파트는 실거래 중간값이 2026년 7월 1일~9월 30일 1억 3,400만 원\(7건\)에서 2026년 10월 1일~12월 27일 1억 6,300만 원\(5건\)으로 21\.6% 올랐어요/.test(r.t.why), r.t.why);
check('내 집: 거래가 적으면 그렇다고 밝힘', /거래가 적어/.test(r.t.why), r.t.why);
check('내 집: 첫 질문은 세금', r.t.asks[0][1] === '지금 팔면 세금은?' && /양도세/.test(r.t.asks[0][0]), r.t.asks);
check('내 집: 질문에 단지 이름·평형이 들어가 혼자 읽어도 뜻이 통함', r.t.asks.every(a => a[0].indexOf(R0.a) >= 0), r.t.asks);
check('알림 제목: 내 집 소식', r.p.title === '집예보 비서 · 내 집 소식', r.p.title);
check('알림 본문: 짧은 한 줄(해 빼고 실제 날짜)', r.p.body === '내 집 가상숲아파트 59㎡대: 10월 1일~12월 27일 실거래 중간값 1억 6,300만 원(5건), 7월 1일~9월 30일보다 21.6% 올랐어요.', r.p.body);
check('알림 단추 2개(짧은 글)', r.p.actions.length === 2 && r.p.actions.every(x => x.title.length <= 20) && r.p.actions[0].action === 'a0', r.p.actions);
/* 2 관심 단지(오름) + 이전 질문 대출 */
r = run('관심 단지 + 대출 질문', [DJ0], { homes: [], watch: [DJ0], topics: T.topicsOf([{ t: '부산 아파트 대출 한도 얼마나 나와요?', at: NOW - 3 * 864e5 }], NOW) });
check('관심 단지: 역할', r.t.role === 'watch', r.t.role);
check('관심 단지: 왜 한 줄', /^관심 단지 가상숲아파트는 실거래 중간값이/.test(r.t.why), r.t.why);
check('관심 단지 오름: 왜 올랐어요 먼저, 대출 질문을 물었던 분께 대출 한도 둘째', r.t.asks[0][1] === '왜 올랐어요?' && r.t.asks[1][1] === '대출 한도는?', r.t.asks);
check('관심 단지: 세금 권유 문장 없음(내 집 아님)', !/팔거나 갈아탈/.test(r.t.why), r.t.why);
/* 3 관심 단지(내림) + 세금 질문 */
r = run('관심 단지 내림 + 세금 질문', [DJ1], { homes: [], watch: [DJ1], topics: ['tax'] });
check('내림: 내렸어요·취득세 둘째', /8\.2% 내렸어요/.test(r.t.why) && r.t.asks[0][1] === '왜 내렸어요?' && r.t.asks[1][1] === '취득세는?', [r.t.why, r.t.asks]);
/* 4 내 집이 관심 단지보다 앞(중요도가 낮아도) */
r = run('내 집 우선', [DJ0, DJ1], { homes: [DJ1], watch: [DJ0], topics: [] });
check('내 집이 관심 단지보다 앞', r.t.role === 'own' && r.t.m.cx.apt === R1.a, r.t && [r.t.role, r.t.m.cx && r.t.m.cx.apt]);
/* 5 같은 구에 내 집이 있는 다른 단지 → 내 동네 */
r = run('내 동네', [DJ0], { homes: [{ code: R0.g, dong: R0.d, apt: '가상다른단지', band: '84㎡대' }], watch: [], topics: [], areas: [] });
check('같은 구 내 집 → 내 동네 소식', r.t.role === 'area' && r.p.title === '집예보 비서 · 내 동네 소식', r.t.role);
/* 6 관련 없음 → 소식 카드의 원래 이유(지어내지 않음) */
r = run('관련 없음', [], { homes: [], watch: [], topics: [] });
check('관련 없음: 역할 없음·오늘 챙길 소식', r.t && r.t.role === '' && r.p.title === '집예보 비서 · 오늘 챙길 소식', r.t && r.t.role);
check('관련 없음: 왜는 비어 있거나 카드 원래 이유', !r.t.why || r.t.why === r.t.m.why, [r.t.why, r.t.m.why]);

/* ---------- 알림 센터 사건 모양(alerts-core) ---------- */
const JW = { code: '11650', dong: '가상동', apt: '가상전세단지', band: '84㎡대' };
let t = T.tailor([{ k: 'jeonse', apt: JW.apt, code: JW.code, dong: JW.dong, band: JW.band, jr: 82, jr0: 76, t: '전세가율이 76%에서 82%로 6%p 올랐어요', pri: 50 }], { watch: [JW], homes: [], topics: [] });
check('전세가율 오름(관심 단지): 보증보험 질문 먼저', t.asks[0][1] === '보증보험 들 수 있어?', t.asks);
check('전세가율 80% 이상이면 주의 한 줄', /80% 이상이면/.test(t.why), t.why);
t = T.tailor([{ k: 'jeonse', apt: JW.apt, code: JW.code, dong: JW.dong, band: JW.band, jr: 62, jr0: 58, t: '전세가율이 58%에서 62%로 4%p 올랐어요' }], { homes: [JW], watch: [], topics: [] });
check('전세가율(내 집): 집주인 쪽 질문', t.role === 'own' && /보증금/.test(t.asks[0][1]) && !/80% 이상/.test(t.why), [t.asks, t.why]);
t = T.tailor([{ k: 'high', apt: JW.apt, code: JW.code, t: '신고가 거래가 나왔어요: 12월 20일 계약 15층 21억 원', pri: 70 }], { homes: [JW], watch: [], topics: [] });
check('신고가(내 집): 계약일 그대로·세금 질문', /12월 20일 계약/.test(t.why) && t.asks[0][1] === '지금 팔면 세금은?', [t.why, t.asks]);
t = T.tailor([{ k: 'drop', apt: JW.apt, code: JW.code, t: '급매 수준 거래가 나왔어요: 12월 18일 계약 3층 15억 원' }], { watch: [JW], homes: [], topics: [] });
check('급매(관심 단지): 급매인지 확인 질문', t.asks[0][1] === '급매인지 확인', t.asks);
t = T.tailor([{ k: 'reg', where: '강남구 가상동', t: '내 동네 규제 소식' }], { homes: [], watch: [], topics: [] });
check('규제 변화: 대출 한도·세금·실거주 질문', t.role === 'area' && t.asks.map(a => a[1]).join() === '대출 한도 변화는?,세금 변화는?,실거주 의무는?', t.asks);
t = T.tailor([{ k: 'zone', t: '따라보는 구역 가상1구역(가상구 가상동)이 다음 단계로 넘어갔어요: 관리처분인가' }], {});
check('구역 단계: 구역 이름으로 묻는 질문', t.asks.length === 2 && /^\^q:가상1구역\(가상구 가상동\) 다음 단계/.test(t.asks[0][0]), t.asks);
t = T.tailor([{ kind: 'tax', head: '종부세 고지', pri: 40 }], { homes: [JW], topics: ['tax'] });
check('세금 소식 + 내 집: 내 집 보유세 질문', t.asks[0][1] === '내 집 보유세는?' && t.asks[0][0].indexOf(JW.apt) >= 0, t.asks);
t = T.tailor([{ kind: 'rate', head: '대출 금리 소식', pri: 30 }], { topics: ['loan'] });
check('금리 소식 + 대출 질문했던 분: 이전 질문 주제로 연결', t.role === 'topic' && /대출·금리에 대해 물어보셔서/.test(t.why) && t.asks[0][1] === '내 이자 변화는?', [t.role, t.why, t.asks]);

/* ---------- 광고성·자동 뉴스·자료 확인 중 빼기 ---------- */
t = T.tailor([{ kind: 'hot', head: '뉴스', pri: 999 }, { kind: 'web', ad: 1, head: '광고', pri: 998 }, { kind: 'hold', head: '확인 중', pri: 997 }], {});
check('광고·자동 뉴스·확인 중만 있으면 알림 없음', t === null, t);
t = T.tailor([{ kind: 'hot', head: '뉴스', pri: 999 }, { kind: 'rate', head: '대출 금리 소식', pri: 1 }], {});
check('정보 알림만 고름', t && t.m.kind === 'rate' && t.cls === 'info', t && t.m.kind);

/* ---------- 이전 질문: 주제 이름만, 30일 안, 앞날짜 제외 ---------- */
const tp = T.topicsOf([{ t: '잠실 가상 아파트 양도세 얼마?', at: NOW - 864e5 }, { t: '전세 보증보험 되나요', at: NOW - 40 * 864e5 }, { t: '청약 가점', at: NOW + 864e5 }, { t: '대출 한도', at: NOW - 2 * 864e5 }], NOW);
check('주제 이름만(문장 없음)·30일 지난 것·앞날짜 뺌', JSON.stringify(tp) === JSON.stringify(['tax', 'loan']), tp);
check('주제 값은 정해진 낱말만', tp.every(k => Object.keys(T.TOPIC_RX).indexOf(k) >= 0));

/* ---------- 모든 조합 공통 규칙 ---------- */
const outs = all.concat([]).filter(x => x.t);
outs.forEach(x => {
  const txt = [x.t.why].concat(x.t.asks.map(a => a[0] + ' ' + a[1]), [x.p.title, x.p.body]).join(' ');
  check(`${x.name}: 미래 예측·수익률 말 없음`, !T.NO_FUTURE.test(txt), txt);
  check(`${x.name}: '평당' 없음`, !/평당/.test(txt), txt);
  check(`${x.name}: '실시간' 없음`, !/실시간/.test(txt), txt);
  check(`${x.name}: 단추 값은 모두 ^q:(v2 경로)`, x.t.asks.every(a => /^\^q:/.test(a[0])), x.t.asks);
  check(`${x.name}: 질문 2~3개`, x.t.asks.length >= 2 && x.t.asks.length <= 3, x.t.asks);
  check(`${x.name}: 알림 본문 140자 이하·문장 중간에서 안 끊김`, x.p.body.length <= 140 && x.p.body.length > 0 && /(요\.|요|가지)$/.test(x.p.body), x.p.body);
  check(`${x.name}: 근거 줄 200자 이하`, x.t.basis.length <= 200, x.t.basis);
  check(`${x.name}: 달만 적은 기간 없음('10~12월' 단독)`, !/(^|[^일])\b\d{1,2}~\d{1,2}월/.test(x.t.why), x.t.why);
});
const b = all[0].t.basis;
check('근거 줄: 내 집 표시·숫자·실제 날짜(다음 턴 AI 가 그 숫자를 이어 받음)', /사용자의 내 집/.test(b) && /1억 6,300만 원/.test(b) && /2026년 10월 1일~12월 27일/.test(b), b);

/* ---------- 스위치·개인정보 ---------- */
const mem = v => ({ getItem: k => (k === T.PV ? v : null) });
check('스위치 기본 꺼짐', T.on({}, mem(null)) === false && T.on(null, null) === false);
check('설정 ASST_TAILOR=true 면 켜짐', T.on({ ASST_TAILOR: true }, mem(null)) === true);
check('이 기기 미리 보기면 켜짐', T.on({}, mem('1')) === true);
const src = fs.readFileSync(path.join(ROOT, 'assets/asst-tailor.js'), 'utf8');
check('서버로 보내는 코드 없음(fetch·XHR·sendBeacon·localStorage 쓰기)', !/(fetch\(|XMLHttpRequest|sendBeacon|setItem\()/.test(src));
const cfg = fs.existsSync(path.join(ROOT, 'assets/config.js')) ? fs.readFileSync(path.join(ROOT, 'assets/config.js'), 'utf8') : '';
check('운영 설정에서 켜 두지 않음', !/ASST_TAILOR\s*:\s*true/.test(cfg));


/* ---------- 기기 저장본(amem.snap): 스위치 켠 기기만 내 집·질문 주제 이름 ---------- */
const MEMJ = require('../assets/amem.js');
const sOff = MEMJ.snap({ areas: [] }, { areas: [], danji: [] }, [], [DJ0], 0, { own: true });
check('스위치 끔: 저장본에 내 집·질문 주제 없음(지금 그대로)', !('homes' in sOff) && !('tq' in sOff) && !('tl' in sOff), Object.keys(sOff));
const sOn = MEMJ.snap({ areas: [] }, { areas: [], danji: [] }, [], [DJ0], 0, { own: true, tl: true, homes: [Object.assign({ jibun: '123-4', sd: '부산' }, DJ0)], tq: ['tax', 'loan', '양도세 얼마예요?', 'X'] });
check('스위치 켬: 내 집은 단지 칸만(지번 없음)', sOn.tl === 1 && sOn.homes.length === 1 && !('jibun' in sOn.homes[0]) && sOn.homes[0].apt === R0.a, sOn.homes);
check('스위치 켬: 질문 주제는 낱말 이름만(문장 버림)', JSON.stringify(sOn.tq) === JSON.stringify(['tax', 'loan']), sOn.tq);

/* ---------- 서비스 워커(sw.js): 알림 문장·단추·눌렀을 때 주소 ---------- */
const vm = require('vm');
function swBox() {
  const ev = {}, shown = [], opened = [], kept = [], kv = {};
  const ctx = { console, URL, URLSearchParams, TextEncoder, Promise, Date, Math, JSON, Set, setTimeout, AbortSignal,
    location: new URL('https://chrisjangdaejang-ux.github.io/jangdaejang-calc/sw.js'), caches: { open: async () => ({}), keys: async () => [] },
    fetch: async () => ({ ok: false, json: async () => null }), indexedDB: { open: () => ({}) }, importScripts: () => {} };
  ctx.self = ctx; ctx.globalThis = ctx;
  ctx.addEventListener = (k, f) => { ev[k] = f; };
  ctx.registration = { showNotification: async (t, o) => { shown.push({ t, o }); }, pushManager: { getSubscription: async () => null } };
  ctx.clients = { matchAll: async () => [], openWindow: async u => { opened.push(u); return null; } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), ctx);
  ctx.JDJ_ASSIST = A; ctx.JDJ_ATAILOR = T;
  ctx.asstGet = async k => kv[k] || null; ctx.asstPut = async (k, v) => { kv[k] = v; }; ctx.asstKeep = async it => { kept.push(it); return true; };
  return { ctx, ev, shown, opened, kept, kv };
}
const J = async u => /market\.json$/.test(u) ? M : null;
(async () => {
  let B = swBox();
  const qa = null;
  A.todayKST = () => TODAY;
  let p0 = await B.ctx.asstMsgs(A, { areas: [], danji: [DJ0], plans: [], f: {} }, qa, J, false);
  check('sw 스위치 끔: 지금 알림 그대로(단추 없음)', /^집예보 비서 · 오늘 소식/.test(p0.title) && !p0.actions, p0);
  check('sw 스위치 끔: 남긴 카드는 원래 질문(~)', B.kept[0] && (B.kept[0].ask || []).every(a => a[0][0] === '~') && !B.kept[0].tl, B.kept[0]);
  B = swBox();
  let p1 = await B.ctx.asstMsgs(A, { areas: [], danji: [DJ0], plans: [], f: {}, tl: 1, homes: [DJ0], tq: ['tax'] }, qa, J, false);
  check('sw 스위치 켬 + 내 집: 제목·짧은 본문·단추 2개', p1.title === '집예보 비서 · 내 집 소식' && /^내 집 가상숲아파트 59㎡대: 10월 1일~12월 27일/.test(p1.body) && p1.actions.length === 2 && p1.q.length === 3 && p1.q.every(x => /^\^q:/.test(x)), p1);
  check('sw: 남긴 카드에 맞춤 질문(^q:)·왜·근거 줄', B.kept[0] && B.kept[0].tl === 1 && B.kept[0].ask[0][0].indexOf('^q:') === 0 && /2026년 10월 1일~12월 27일/.test(B.kept[0].bs) && /^내 집/.test(B.kept[0].why), B.kept[0]);
  check('sw: 보낸 기록에 남김(같은 소식 다시 안 보냄)', Array.isArray(B.kv.sent) && B.kv.sent.length === 1, B.kv.sent);
  /* 같은 소식은 다시 알리지 않음 */
  const p2 = await B.ctx.asstMsgs(A, { areas: [], danji: [DJ0], plans: [], f: {}, tl: 1, homes: [DJ0] }, qa, J, false);
  check('sw: 두 번째 깨우기에서 같은 내 집 소식을 또 고르지 않음', !(p2.title === '집예보 비서 · 내 집 소식' && p2.id === p1.id), [p1.id, p2.id, p2.title]);
  /* 알림 띄우기: 단추·질문 값 */
  await B.ctx.pushShow(Object.assign({ id: p1.id }, p1));
  const sh = B.shown[0];
  check('알림 띄우기: 단추 2개·data.q', sh && sh.o.actions && sh.o.actions.length === 2 && sh.o.data.q.length === 2 && sh.o.data.q[0] === p1.q[0], sh && sh.o);
  await B.ctx.pushShow({ title: '집예보 비서', body: '오늘 소식', id: 'x' });
  check('알림 띄우기: 기본 알림엔 단추 없음', B.shown[1] && !B.shown[1].o.actions && !B.shown[1].o.data.q, B.shown[1] && B.shown[1].o);
  /* 알림 단추 누름 → #m=…&ask=^q:… */
  let opened = '';
  B.ctx.asstOpen = u => { opened = u; return Promise.resolve(); };
  const click = act => B.ev.notificationclick({ action: act, notification: { close() {}, data: sh.o.data }, waitUntil() {} });
  click('a0');
  const mA = /#m=([^&]+)&ask=([^&]+)$/.exec(opened);
  check('단추 누름: 그 소식으로 + 질문 붙임', mA && decodeURIComponent(mA[2]) === p1.q[0], opened);
  click('');
  check('알림 본문 누름: 질문 없이 그 소식으로(지금 그대로)', !/ask=/.test(opened) && /#m=/.test(opened), opened);
  click('a9');
  check('모르는 단추: 질문 없이', !/ask=/.test(opened), opened);

  /* ---------- 내 비서 화면(assistant/index.html) ---------- */
  const IDX = fs.readFileSync(path.join(ROOT, 'assistant/index.html'), 'utf8');
  check('화면: 맞춤형 비서톡 파일을 불러옴', /<script src="\.\.\/assets\/asst-tailor\.js\?v=\d+"><\/script>/.test(IDX));
  check('화면: v2 켜졌을 때만 ~ 단추를 ^q: 로(캡처 단계)', /closest\('#chat \[data-qv\]'\) : null; if \(!b \|\| !v2On\(\)\) return;/.test(IDX) && /addEventListener\('click', function \(e\) \{[\s\S]{0,400}'\^q:' \+ v\.slice\(1\)\);\s*\}, true\);/.test(IDX));
  check('화면: 알림 질문은 스위치 켠 기기만·^q: 모양만·주소 끝 지움', /if \(!\/\^\\\^q:\[\\s\\S\]\{2,200\}\$\/\.test\(q\) \|\| !CHAT \|\| !tailorOn\(\)\) return false;/.test(IDX) && /history\.replaceState\(null, '', location\.pathname \+ location\.search \+ location\.hash\.replace\(/.test(IDX), 'askFromHash');
  check('화면: 첫 화면을 그린 뒤에 질문 보냄(카드가 대화 줄에 먼저)', /firstView\(hid\);\n\s*try \{ askFromHash\(\); \}/.test(IDX));
  check('화면: 저장본에 내 집·질문 주제는 스위치 켠 기기만', /tl: tailorOn\(\), homes: tailorOn\(\) \? hm : \[\], tq: tailorOn\(\) && TLR \? TLR\.topicsOf\(sum\.qs \|\| \[\], Date\.now\(\)\) : \[\]/.test(IDX));

  /* ---------- 연속 상담: 알림 카드 근거 줄이 여러 턴 뒤에도 AI 대화 기록 맨 앞에 ---------- */
  const ACARD = require('../assets/asst-card.js');
  const fnSrc = /function tlTurns\(L, out\) \{[\s\S]*?\n  \}\n/.exec(IDX);
  check('화면: tlTurns 있음', !!fnSrc);
  const tlTurns = fnSrc ? new Function(fnSrc[0] + '; return tlTurns;')() : (L, o) => o;
  const k0 = B.kept[0], at0 = Date.now() - 60e3;
  const LOG = [{ who: 'bot', push: 1, id: k0.id, at: at0, am: { kind: k0.kind, head: k0.head, body: k0.body, at: k0.at, why: k0.why, short: k0.short, num: k0.num, tag: k0.tag, nums: [], links: [], ask: k0.ask, bs: k0.bs } }];
  const turnsAt = (L, q) => tlTurns(L, ACARD.turnsOf(L, q, 6));
  let tr = turnsAt(LOG, '지금 팔면 세금은?');
  check('1턴: 카드 줄 = 근거 줄(내 집·숫자·실제 날짜)', tr.some(x => x.k === 'card' && x.t === k0.bs), tr);
  for (let i = 0; i < 8; i++) { LOG.push({ who: 'me', t: ['보유 3년이에요', '1주택이에요', '그럼 갈아탈 곳은?', '전세는?', '대출은?', '취득세는?', '그 단지 말고 다른 곳', '처음 그 집 기준으로 다시'][i], id: 'u' + i, at: at0 + i * 2 + 1 }); LOG.push({ who: 'bot', hy: { t: '답 ' + i }, id: 'b' + i, at: at0 + i * 2 + 2 }); }
  tr = turnsAt(LOG, '처음 알림 숫자 다시 알려줘');
  check('9턴 뒤에도 알림 근거 줄이 대화 기록에 남음(맨 앞)', tr[0] && tr[0].k === 'card' && tr[0].t === k0.bs && /1억 6,300만 원/.test(tr[0].t), tr.slice(0, 2));
  check('대화 기록 줄 수는 그대로(6줄 안)', tr.length <= 6, tr.length);
  const plain = [{ who: 'bot', push: 1, id: 'p1', at: at0, am: { kind: 'rate', head: '대출 금리 소식', body: '금리 변화', ask: [] } }];
  check('근거 줄 없는 예전 카드는 지금 그대로', JSON.stringify(turnsAt(plain, '이자?')) === JSON.stringify(ACARD.turnsOf(plain, '이자?', 6)));

  console.log(`맞춤형 비서톡 확인: 통과 ${pass} · 실패 ${fail}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('시험 오류', e); process.exit(1); });
