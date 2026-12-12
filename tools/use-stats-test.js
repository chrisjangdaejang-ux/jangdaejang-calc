/* 광고 영업용 하루 이용 합계(대표 2026-12-12 09:32 '우리 서버에 하루 합계만, 개인 식별자 없이') 시험
   서버 useStat·useWeek(opsStat.use) · 화면 assets/stat.js count/flush · guide.js 질문·답 종류 세기
   실행: node tools/use-stats-test.js */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('실패: ' + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); } }

/* ① 서버 */
const E = require('./gs-harness')({ now: '2026-12-12T10:00:00+09:00', cache: true });
let r = E.post({ action: 'useStat', d: '2026-12-12', c: { dau: 1, ses: 2, q: 5, ai: 1, rule: 4, 'f:refi': 2, 'j:chat_save:view': 1, 'j:chat_save:done': 1 } });
check('받음: 허용 열쇠 8개', r.ok && r.n === 8, r);
const day = () => JSON.parse(E.props.USE_20261212 || '{}');
check('하루 합계 저장(스크립트 속성 USE_날짜)', day().q === 5 && day()['f:refi'] === 2 && day().dau === 1);
E.post({ action: 'useStat', d: '2026-12-12', c: { dau: 7, q: 3 } });
check('dau 는 요청당 1만(기기가 하루 한 번 보냄) · 더하기', day().dau === 2 && day().q === 8);
r = E.post({ action: 'useStat', d: '2026-12-12', c: { '서울 강남구 대치동 316': 1, 'q 3억': 1, 'f:대출': 1, 'j:evil:view': 1, vid: 1, ip: 1, q: 9999, rule: -3 } });
check('목록 밖 열쇠·한글·주소·큰 값·음수는 버림', r.ok && r.n === 0 && !Object.keys(day()).some(k => /[가-힣]|vid|ip/.test(k)) && day().q === 8, day());
check('다른 날짜(그제·내일)는 버림', E.post({ action: 'useStat', d: '2026-12-10', c: { q: 1 } }).n === 0 && E.post({ action: 'useStat', d: '2026-12-13', c: { q: 1 } }).n === 0);
check('어제 날짜는 받음(자정 넘어 보낸 것)', E.post({ action: 'useStat', d: '2026-12-11', c: { q: 2, dau: 1, ses: 1 } }).n === 3 && JSON.parse(E.props.USE_20261211).q === 2);
const raw = JSON.stringify(E.props);
check('기기 번호·해시·IP 를 저장하지 않음', !/(vid|hash|ip|device)/i.test(Object.keys(JSON.parse(E.props.USE_20261212)).join(',')) && !/서울|대치/.test(raw));
/* 주간 요약 */
const E2 = require('./gs-harness')({ now: '2026-12-13T07:00:00+09:00', cache: true });
E2.props.USE_20261212 = JSON.stringify({ dau: 70, ses: 100, q: 250, ai: 50, rule: 150, 'f:refi': 30, 'f:jsafe': 40, 'j:chat_save:view': 20, 'j:chat_save:click': 4, 'j:chat_save:done': 2 });
E2.props.USE_20261210 = JSON.stringify({ dau: 7, ses: 10, q: 20 });
const ops = JSON.parse(E2.get({ action: 'opsStat' }).s);
const U = ops.use;
check('opsStat.use: 7일(어제까지) 하루 숫자', U && U.days.length === 7 && U.days[6].d === '2026-12-12' && U.days[6].dau === 70 && U.days[4].dau === 7, U && U.days);
check('주간: 하루 평균 이용 기기·방문·질문·AI 비율·많이 쓴 기능·가입 권유 자리별', U.week.dauAvg === 11 && U.week.ses === 110 && U.week.q === 270 && U.topF[0].k === 'jsafe' && U.join.chat_save.view === 20 && U.join.chat_save.done === 2);
check('한 줄: 방문당 질문·AI 답 비율·회원 수·추세', /방문당 2\.5/.test(U.line) && /실제 AI 답 비율 25%/.test(U.line) && /회원 \d+명/.test(U.line) && /chat_save 20→4→2/.test(U.line) && U.trend.split(' / ').length === 7, U.line);

/* ② 화면 stat.js */
const mk = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, _m: m }; };
const beacons = [];
const W = { location: { pathname: '/jangdaejang-calc/assistant/', search: '', href: '' }, document: { createElement: () => ({}), head: { appendChild() {} }, addEventListener() {}, visibilityState: 'visible' },
  JDJ_CONFIG: { NO_GA: 1, tool: 'assistant' }, localStorage: mk(), sessionStorage: mk(), navigator: { sendBeacon: (u, b) => { beacons.push([u, JSON.parse(b)]); return true; } },
  JDJ_AGENTS: { api: 'https://script.example/exec' }, URLSearchParams, addEventListener() {}, setInterval() {}, fetch() {} };
W.window = W;
vm.runInNewContext(rd('assets/stat.js'), W);
const S = W.jdjStat, st = () => JSON.parse(W.localStorage.getItem('jdj_use') || 'null');
check('처음 열면 dau 1·ses 1', st() && st().c.dau === 1 && st().c.ses === 1);
S.count('q'); S.count('q'); S.count('rule');
check('질문·답 종류 세기', st().c.q === 2 && st().c.rule === 1);
check('목록 밖 열쇠는 안 셈(문장·금액)', !S.count('강남 3억') && !S.count('f:대출') && !S.count('q 3'));
S('feature_use', { feature: 'refi' }); S('join_cta', { trig: 'tax_cal', act: 'click' });
check('기능·가입 권유도 하루 합계에', st().c['f:refi'] === 1 && st().c['j:tax_cal:click'] === 1);
check('보내면(sendBeacon) 서버 주소·action=useStat·날짜·숫자만, 보낸 뒤 비움', S.flush() && beacons.length === 1 && beacons[0][0] === 'https://script.example/exec' && beacons[0][1].action === 'useStat' && beacons[0][1].c.q === 2 && /^\d{4}-\d{2}-\d{2}$/.test(beacons[0][1].d) && !st());
check('보낸 내용 열쇠는 모두 허용 형식', Object.keys(beacons[0][1].c).every(k => /^(dau|ses|q|ai|rule|f:[a-z][a-z0-9_]{1,30}|j:[a-z_]+:(view|click|close|done))$/.test(k)));
const W2 = Object.assign({}, W, { localStorage: W.localStorage, sessionStorage: W.sessionStorage }); W2.window = W2;
vm.runInNewContext(rd('assets/stat.js'), W2);
check('같은 날 같은 방문에서 다시 열면 dau·ses 다시 세지 않음', !st() || (!st().c.dau && !st().c.ses));

/* ③ guide.js */
const GJ = rd('assets/guide.js');
check('guide: 글로 물은 질문 q + 실제 AI(ai)·자체 답(rule)', /SC\('q'\); if \(nw\.some\(m => m\.hy && m\.hy\.kind === 'ai'\)\) SC\('ai'\); else if \(nw\.length\) SC\('rule'\);/.test(GJ));

console.log(`하루 이용 합계: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
