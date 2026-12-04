/* 내 비서(assistant/) 자동 확인 — 실행: node tools/assistant-test.js </dev/null
   ① 숨김: ASSISTANT_ENABLED=false · 검색 제외(noindex) · 꺼져 있으면 준비 중 · ?preview=assistant / ?preview=off · 첫 화면·메뉴·사이트맵·서비스 워커 어디에도 링크 없음
   ② 문구: ~요 말투 · 다른 회사 이름 없음 · 투자 권유·수익 보장 없음 · 서비스 이름 하드코딩 없음
   ③ 저장 실패 대비: 기기 저장이 막혀도 멈추지 않고 이번 화면에서만 기억 · 서버 전송 없음
   ④ 카드 계산(assets/assistant-core.js): 오늘의 한 줄·관심 단지 새 거래·공식 발표·내 일정·다음 행동
   ⑤ 품질검사 차단(hold)·보완(supplement)·수집 실패·거래 0건을 서로 다르게 표시(엔진 36-incident-qa-policy.md)
   자료: tools/fixtures/assistant-brief.json(가짜 지역·단지, 지번 없음) */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const A = require('../assets/assistant-core.js');
const WC = require('../assets/watch-core.js');
const F = JSON.parse(read('tools/fixtures/assistant-brief.json'));
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } }

/* ---------- ① 숨김 ---------- */
const cfg = read('assets/config.js'), page = read('assistant/index.html');
check('config: ASSISTANT_ENABLED=false(일반 공개 전 — 대표 승인 필요)', /ASSISTANT_ENABLED: false,/.test(cfg) && !/ASSISTANT_ENABLED: true/.test(cfg));
check('assistant/: 검색 제외(noindex)', /<meta name="robots" content="noindex, nofollow">/.test(page));
check('assistant/: 꺼져 있으면 준비 중 · 미리 보기 ?preview=assistant / 끄기 ?preview=off',
  /준비 중이에요/.test(page) && /CFG\.ASSISTANT_ENABLED === true \|\| preview\(\)/.test(page) && /preview=assistant/.test(page) && /preview=off/.test(page));
check('assistant/: 미리 보기 띠(운영자 미리 보기)', /운영자 미리 보기/.test(page) && /CFG\.ASSISTANT_ENABLED !== true\) document\.getElementById\('pv'\)\.hidden = false/.test(page));
check('assistant/: config.js·watch-core.js·assistant-core.js 를 불러옴', /assets\/config\.js\?v=\d+/.test(page) && /assets\/watch-core\.js\?v=\d+/.test(page) && /assets\/assistant-core\.js\?v=\d+/.test(page));
/* 링크 없음: assistant/ 자기 자신·설정 설명·이 시험 말고는 어디에도 'assistant/' 주소가 없어야 해요 */
const skipDir = new Set(['.git', 'node_modules', 'assistant', 'tools', 'docs']);
const hits = [];
(function walk(d) {
  for (const f of fs.readdirSync(path.join(ROOT, d))) {
    const rel = d ? d + '/' + f : f;
    if (skipDir.has(rel) || skipDir.has(f) && !d) continue;
    const st = fs.statSync(path.join(ROOT, rel));
    if (st.isDirectory()) { walk(rel); continue; }
    if (!/\.(html|js|xml|txt|json|webmanifest)$/.test(f) || rel === 'assets/assistant-core.js' || rel === 'assets/config.js' || rel === 'assets/back.js') continue;
    if (st.size > 3e6) continue;
    const s = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    if (/assistant\//.test(s) || /preview=assistant/.test(s)) hits.push(rel);
  }
})('');
check('첫 화면·메뉴·전체 기능·사이트맵·서비스 워커 어디에도 assistant/ 링크 없음', hits.length === 0, hits.slice(0, 10));
check('이전으로 줄(back.js)에는 이름표만(링크 아님)', (read('assets/back.js').match(/assistant\//g) || []).length === 1 && /'assistant\/': \['내 비서'\]/.test(read('assets/back.js')));
check('첫 화면·전체 기능·하단 탭에 내 비서 글자 없음', !/내 비서/.test(read('index.html') + read('all/index.html') + read('assets/tabbar.js')));
check('사이트맵·robots 에 없음', !/assistant/.test(read('sitemap.xml') + read('robots.txt') + (fs.existsSync(path.join(ROOT, 'sitemaps')) ? fs.readdirSync(path.join(ROOT, 'sitemaps')).map(f => read('sitemaps/' + f)).join('') : '')));

/* ---------- ② 문구 ---------- */
const core = read('assets/assistant-core.js');
const shown = (page + core).replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
const RIVAL = /직방|호갱노노|아실|네이버 ?부동산|리치고|밸류맵|디스코|땅야|부동산플래닛|KB ?부동산|다방|피터팬|재개발닷컴|카카오 ?캘린더|구글 ?캘린더/;
check('다른 회사·앱 이름 없음', !RIVAL.test(page + core));
check('~요 말투(습니다·합니다 없음)', !/습니다|합니다|십시오/.test(shown));
check('투자 권유·수익 보장 없음', !/사세요|매수 추천|추천 매물|수익 보장|투자하세요|오를 거예요|오를 것|무조건/.test(shown));
check('서비스 이름은 data-site-name 으로(화면에 하드코딩 없음)', !/집예보/.test(page.replace(/<!--[\s\S]*?-->/g, '')));
check('투자 권유 아님 안내', /투자 권유가 아니에요/.test(page));
check('기기 안 저장·서버 전송 없음 안내', /이 기기 안에만/.test(page) && /서버로 보내지 않아요/.test(page));

/* ---------- ③ 저장 실패 대비·서버 전송 없음 ---------- */
const bad = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('quota'); }, removeItem() { throw new Error('blocked'); } };
const s1 = A.store(bad);
check('저장 막힘: 읽기 null · 멈추지 않음', s1.get('x') === null);
check('저장 막힘: 쓰기 false · ok() false · 이번 화면에서는 기억', s1.set('k', 'v') === false && s1.ok() === false && s1.get('k') === 'v');
const s2 = A.store(null);
check('저장소 자체가 없어도(null) 동작', s2.set('k', '1') === false && s2.get('k') === '1');
const mem = {}, good = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const s3 = A.store(good);
const sv = A.savePrefs(s3, { areas: [{ g: '99110', n: '가나구', sd: '가상' }], topics: ['buy', 'cy', 'nope'] }, '2026-12-04');
check('저장: 이 기기에 저장 · 다시 읽으면 같음', sv.ok && s3.ok() && JSON.stringify(A.loadPrefs(s3)) === JSON.stringify(sv.p) && A.hasPrefs(sv.p));
check('저장: 모르는 주제는 버림', JSON.stringify(sv.p.topics) === '["buy","cy"]');
check('저장 키는 jdj_ 로 시작(기기 저장 목록과 같은 규칙)', Object.keys(mem).every(k => /^jdj_asst/.test(k)));
check('깨진 저장 값이어도 기본값', (() => { mem.jdj_asst = '{깨짐'; const p = A.loadPrefs(s3); return !A.hasPrefs(p) && p.areas.length === 0; })());
check('화면: localStorage 직접 접근은 try 안에서만', !/[^.]localStorage\.(get|set|remove)Item/.test(page.replace(/LSO \? LSO\.getItem/g, '')) && /try \{ LSO = window\.localStorage; \} catch/.test(page));
check('화면·계산: 서버로 보내는 코드 없음(POST·sendBeacon·XMLHttpRequest·auth 저장)', !/method\s*:\s*['"]POST|sendBeacon|XMLHttpRequest|JDJ_AUTH|auth\.update/.test(page + core));
check('계산 파일은 자료를 직접 받지 않음(fetch 없음)', !/fetch\(/.test(core));
check('이용 기록에는 개수·종류만(지역 이름·단지 이름 없음)', (page.match(/T\('asst_[a-z]+', \{[^}]*\}/g) || []).every(s => !/\.n\b|\.g\b|apt|name/.test(s)) && (page.match(/T\('asst_/g) || []).length === 2);
check('가짜 자료에 지번 칸(j) 없음', !/"j"\s*:/.test(read('tools/fixtures/assistant-brief.json')));

/* ---------- ④ 고르기 ---------- */
let p = A.cleanPrefs({});
['99110', '99120', '99130', '99140'].forEach((g, i) => { p = A.addArea(p, { g, n: '구' + i, sd: '가상' }).p; });
check('관심 지역 최대 3곳 · 넘치면 full', p.areas.length === 3 && A.addArea(p, { g: '99150', n: 'x', sd: '가상' }).full === true);
check('같은 지역 두 번 안 넣음', A.addArea(p, { g: '99110', n: '구0', sd: '가상' }).added === false);
check('잘못된 지역 코드 버림', A.cleanPrefs({ areas: [{ g: '123', n: 'x' }, { g: '11680', n: '' }] }).areas.length === 0);
check('주제 7가지(매매·전세·청약·세금·대출·재개발·토지)', A.TOPICS.map(t => t[1]).join() === '매매,전세,청약,세금,대출,재개발,토지');

/* ---------- ④ ① 오늘의 한 줄 ---------- */
const S1 = F.areas['99110'], S2 = F.areas['99120'], S3 = F.areas['99130'];
const L1 = A.todayLine(S1, {});
check('한 줄: 숫자 1개(새 매매 건수 그대로) + 신고가 수', L1.state === 'ok' && L1.num === '5건' && /어제 새로 올라온 아파트 매매/.test(L1.label) && L1.sub === '그중 신고가 1건이에요.', L1);
check('한 줄: 이유 1개(공개 자료 시장 온도 설명 그대로) + 기준', L1.why === "시장 온도 '보통' — " + S1.temp.why && L1.whyAt === '2026년 10월 계약까지 국토교통부 실거래 · 11/30 기준', L1);
check('한 줄: 기준일 표시', L1.basis === '국토교통부 실거래 공개 자료 · 12월 4일(금) 기준', L1.basis);
const L2 = A.todayLine(S2, {});
check('한 줄: 정상 확인 0건 → 거래 0건(정상 확인)', L2.state === 'zero' && L2.num === '0건' && /정상 확인/.test(L2.label) && /자료는 정상으로 받았어요/.test(L2.sub), L2);
const L3 = A.todayLine(S3, {});
check('한 줄: 수집 실패 → 자료 없음(수집 실패) · 거래 없음 아님 · 마지막 정상 확인일', L3.state === 'fail' && /자료 없음\(수집 실패\)/.test(L3.text) && /거래가 없다는 뜻이 아니에요/.test(L3.text) && /11\/30/.test(L3.text) && !/0건/.test(L3.text), L3);
check('한 줄: 파일을 못 받음(null) → 실패(0건 아님)', (() => { const x = A.todayLine(null, { name: '가나구' }); return x.state === 'fail' && /불러오지 못했어요/.test(x.text) && !/0건/.test(x.text); })());
check('한 줄: 확인 지연(none, st 없음) → 지연(0건 아님)', (() => { const x = A.todayLine(Object.assign({}, S2, { win: { t: { to: '2026-12-03', none: true } } }), {}); return x.state === 'fail' && /확인 지연/.test(x.text) && /12\/3/.test(x.text); })());
check('한 줄: 차단(qa hold, 같은 날) → 숫자 숨김 · 자료 확인 중', (() => { const x = A.todayLine(S1, { qa: F.qa.hold }); return x.state === 'hold' && !x.num && /자료 확인 중/.test(x.text); })());
check('한 줄: 차단이라도 다른 날 검사 결과면 영향 없음', A.todayLine(S1, { qa: Object.assign({}, F.qa.hold, { date: '2026-12-03' }) }).state === 'ok');
check('한 줄: 보완 → 숫자는 보이고 기준일 명시', (() => { const x = A.todayLine(S1, { qa: F.qa.supplement }); return x.state === 'ok' && /^일부 지역 자료가 늦어/.test(x.sup) && /12\/4 기준/.test(x.sup); })());
check('한 줄: 보완 + 실패 목록에 든 지역 → 자료 없음(수집 실패)', (() => { const x = A.todayLine(S2, { qa: F.qa.supplement }); return x.state === 'fail' && /수집 실패/.test(x.text) && !/마지막 정상 확인/.test(x.text); })());
check('한 줄: 통과(normal)·검사 결과 없음은 평소대로', A.todayLine(S1, { qa: F.qa.normal }).state === 'ok' && A.todayLine(S1, { qa: null }).state === 'ok');
check('한 줄: 전국 자료 지연(market degraded) → 실패로', A.todayLine(S1, { M: { status: 'degraded', basis: { to: '2026-12-02' } } }).state === 'fail');
check('한 줄: 일부 지연(part) → 더 있을 수 있어요', /더 있을 수 있어요/.test(A.todayLine(Object.assign({}, S1, { win: { t: Object.assign({}, S1.win.t, { st: 'part' }) } }), {}).sub));
check('한 줄: 시장 온도가 없으면 공개 자료의 30일 비교 문장', A.todayLine(Object.assign({}, S1, { temp: null }), {}).why === S1.lines[''].cmp);
check('한 줄: 목록이 잘려도 건수는 전체 수(ntr)', A.todayLine(Object.assign({}, S1, { ntr: 52, trades: S1.trades }), {}).num === '52건');
check('한 줄: 여러 날 확인이면 날짜', A.todayLine(Object.assign({}, S1, { win: { t: { from: '2026-11-27', to: '2026-12-04' } } }), {}).label === '11/27 이후 새로 올라온 아파트 매매');

/* ---------- ④ ② 관심 단지 ---------- */
const WL = WC.parse(JSON.stringify(F.watch));
check('관심 단지: 기존 관심 목록(watch-core) 모양 그대로 읽힘', WL.length === 4);
const briefs = { '99110': S1, '99130': S3 };
const W = A.watchNews(WL, briefs, {});
const w0 = W.find(r => r.p.apt === '시험숲마을'), w1 = W.find(r => r.p.apt === '보기아파트'), w2 = W.find(r => r.p.apt === '예시타운'), w3 = W.find(r => r.p.apt === '가상힐스');
check('관심 단지: 같은 단지·평형만(59㎡대 거래는 84㎡대에 안 섞임)', w0.state === 'new' && w0.trades.length === 1 && w0.trades[0].price === '9억 8,000만 원' && w0.trades[0].hi === true && /이전 최고 9억 1,000만 원보다 높아요/.test(w0.trades[0].sub), w0);
check('관심 단지: 매매·전세 함께(전세 갱신 전 금액)', w1.state === 'new' && w1.trades.length === 1 && w1.rents.length === 1 && w1.rents[0].price === '전세 4억 2,000만 원' && w1.rents[0].sub === '갱신 전 4억 원', w1);
check('관심 단지: 정상 확인 0건 → 새 거래 0건(정상 확인)', w2.state === 'zero' && /거래 0건이에요\(정상 확인/.test(w2.note), w2);
check('관심 단지: 그 지역 수집 실패 → 자료 없음(0건 아님)', w3.state === 'fail' && /수집 실패/.test(w3.note) && !/0건/.test(w3.note), w3);
check('관심 단지: 지역 파일 못 받음 → 실패', A.watchNews(WL.slice(0, 1), {}, {})[0].state === 'fail');
check('관심 단지: 목록이 잘린 날은 \'공개 목록에는 없어요\'(0건이라 말하지 않음)', (() => { const r = A.watchNews(WL.slice(2, 3), { '99110': Object.assign({}, S1, { ntr: 60 }) }, {})[0]; return r.state === 'zero' && /거래 60건 중 공개 목록 5건에는 이 단지가 없어요/.test(r.note) && !/거래 0건/.test(r.note); })());
check('관심 단지: 차단 → 자료 확인 중', A.watchNews(WL, briefs, { qa: F.qa.hold }).every(r => r.state === 'hold'));
check('관심 단지: 최근 2년 최고가보다 낮은 거래 문구(공개 자료 dr 그대로)', A.watchNews([{ code: '99110', dong: '가동', apt: '시험숲마을', band: '59㎡대' }], briefs, {})[0].trades[0].sub === '최근 2년 최고 8억 원보다 −11.3%');

/* ---------- ④ ③ 공식 발표 ---------- */
const AR = [{ g: '99110', n: '가나구', sd: '가상' }];
const O = A.officials(AR, briefs, F.wk, F.market, ['buy', 'cy'], {});
const kinds = O.map(o => o.kind);
check('공식 발표: 내 지역 숫자 먼저(부동산원 → 주간 동향) 그다음 청약·금리·보도자료', kinds.join() === 'rone,weekly,cy,rate,policy', kinds);
check('공식 발표: 부동산원 주간 지수 · 공표 주 · 원문 링크', /매매가격지수가 지난주보다 −0\.12%, 전세가격지수는 \+0\.05%/.test(O[0].body) && O[0].at === '2026년 49주 공표' && /^https:\/\/www\.reb\.or\.kr\//.test(O[0].url), O[0]);
check('공식 발표: 주간 동향은 잠정 표시 + 기간', /잠정/.test(O[1].at) && /11\/23~11\/29/.test(O[1].at));
check('공식 발표: 청약 공고는 내 지역만', O.filter(o => o.kind === 'cy').length === 1 && /시험숲 리버뷰/.test(O[2].t) && /접수 12\/8~12\/10/.test(O[2].body) && /발표 12\/16/.test(O[2].body), O[2]);
check('공식 발표: 금리는 기준월·직전 대비 %p', /기준금리 3\.25%\(직전보다 \+0\.25%p\)/.test(O[3].body) && O[3].at === '2026년 11월 기준', O[3]);
check('공식 발표: 보도자료는 내 시·도만 · 원문 링크·발표일', O.filter(o => o.kind === 'policy').length === 1 && O[4].url === 'https://example.org/press/1' && O[4].at === '12/3 발표');
check('공식 발표: 주제에 청약이 없으면 청약 공고 빼고, 대출·매매가 없으면 금리 빼기', (() => { const k = A.officials(AR, briefs, F.wk, F.market, ['tax'], {}).map(o => o.kind); return !k.includes('cy') && !k.includes('rate'); })());
check('공식 발표: 주제를 안 고르면 모두', A.officials(AR, briefs, F.wk, F.market, [], {}).length === 5);
check('공식 발표: 차단이면 아무것도 내보내지 않음', A.officials(AR, briefs, F.wk, F.market, [], { qa: F.qa.hold }).length === 0);
check('공식 발표: 원문 주소는 https 만', A.officials(AR, briefs, {}, Object.assign({}, F.market, { pnews: { items: [{ t: 'x', d: '2026-12-03', u: 'javascript:alert(1)', rg: '가상' }] } }), ['tax'], {}).every(o => !/javascript/.test(o.url)));

/* ---------- ④ ④ 내 일정 ---------- */
check('D-day: 3일 남음 · 오늘 · 2일 지남', A.ddayLabel(A.dday('2026-12-07', '2026-12-04')) === 'D-3' && A.ddayLabel(A.dday('2026-12-04', '2026-12-04')) === '오늘' && A.ddayLabel(A.dday('2026-12-02', '2026-12-04')) === '2일 지남');
check('D-day: 해 넘김', A.dday('2027-01-01', '2026-12-31') === 1);
check('한국 시간 오늘(밤 11시 UTC = 다음 날 아침)', A.todayKST(Date.parse('2026-12-03T23:30:00Z')) === '2026-12-04');
let PL = [];
PL = A.addPlan(PL, { d: '2026-12-10', k: 'contract', g: '99110', n: '가나구' }, 1).list;
PL = A.addPlan(PL, { d: '2026-12-06', k: 'visit', g: '99110', n: '가나구' }, 2).list;
PL = A.addPlan(PL, { d: '2026-12-01', k: 'cy', g: '', n: '' }, 3).list;
check('일정 넣기: 날짜순 · 잘못된 종류·날짜는 버림', PL.map(x => x.k).join() === 'cy,visit,contract' && A.addPlan(PL, { d: '2026-13-40', k: 'visit' }).added === false && A.addPlan(PL, { d: '2026-12-11', k: 'party' }).added === false && A.addPlan(PL, { d: '2026-02-30', k: 'visit' }).added === false);
const V = A.plansView(PL, '2026-12-04');
check('일정 보기: 다가오는 일정 먼저, 지난 일정은 뒤', V.map(x => x.label).join() === 'D-2,D-6,3일 지남', V.map(x => x.label));
check('일정 보기: 종류마다 그날 할 일 5개', Object.keys(A.KINDS).every(k => A.KINDS[k].todo.length === 5) && V[0].todo.length === 5 && V[0].kind === '임장');
const id = PL[1].id;
PL = A.toggleTodo(PL, id, 0); PL = A.toggleTodo(PL, id, 2);
check('할 일 체크: 저장 · 다시 누르면 해제', A.plansView(PL, '2026-12-04')[0].left === 3 && A.plansView(A.toggleTodo(PL, id, 0), '2026-12-04')[0].left === 4);
check('일정 지우기', A.delPlan(PL, id).length === 2);
check('일정 최대 20개', (() => { let L = []; for (let i = 0; i < 25; i++) L = A.addPlan(L, { d: '2026-12-' + String(1 + (i % 28)).padStart(2, '0'), k: 'visit' }, 100 + i).list; return L.length === 20 && A.addPlan(L, { d: '2026-12-30', k: 'visit' }).full; })());
check('일정 저장·읽기(이 기기)', (() => { const r = A.savePlans(s3, PL); return r.ok && A.loadPlans(s3).length === PL.length; })());
check('일정에는 날짜·종류·지역·체크만(자유 메모 칸 없음)', Object.keys(A.cleanPlans([{ d: '2026-12-05', k: 'visit', memo: '집주인 010-0000-0000', name: '홍길동' }])[0]).sort().join() === 'd,done,g,id,k,n');
check('잔금 할 일: 취득세 60일 · 전입신고·확정일자', A.KINDS.balance.todo.some(t => /60일/.test(t)) && A.KINDS.balance.todo.some(t => /전입신고와 확정일자/.test(t)));

/* ---------- ④ ⑤ 다음 행동 ---------- */
const act = A.actions({ areas: AR, topics: ['tax'] }, 2);
check('다음 행동: 자세히 보기·비교하기·계산하기·말로 묻기 — 기존 화면으로', act.map(a => a.t).join() === '자세히 보기,비교하기,계산하기,말로 묻기' && act[0].href === 'brief/?d=99110' && act[1].href === 'my/watch/' && act[2].href === 'tax/' && act[3].href === 'solve/', act);
check('다음 행동: 연결 화면이 저장소에 실제로 있음', ['brief/', 'my/watch/', 'ask/', 'solve/', 'buy/', 'jeonse/safety/', 'chungyak/', 'tax/', 'loan/', 'villa/', 'land/'].every(h => fs.existsSync(path.join(ROOT, h, 'index.html'))));
check('다음 행동: 관심 단지가 없으면 비교는 단지 이름으로 물어보기', A.actions({ areas: AR }, 0)[1].href === 'ask/');

/* ---------- ⑤ 표현 구분(실패 ≠ 0건) ---------- */
check('실패 문구에는 0건이 없고, 0건 문구에는 정상 확인이 있음',
  ['fail', 'delay', 'missing'].every(s => !/0건/.test(A.failText({ st: s, last: '12/1' })) && /아니에요/.test(A.failText({ st: s, last: '12/1' }))) && /정상 확인/.test(L2.label));
check('화면: 실패·0건·차단·보완 배지가 서로 다름', /badge\('f', '자료 없음'\)/.test(page) && /badge\('z', '거래 0건\(정상 확인\)'\)/.test(page) && /badge\('h', '자료 확인 중'\)/.test(page) && /badge\('f', '보완'\)/.test(page));
check('화면: 품질검사 결과(qa.json)·시장 자료·목록을 읽음', /DATA \+ 'qa\.json'/.test(page) && /DATA \+ 'market\.json'/.test(page) && /DATA \+ 'index\.json'/.test(page) && /DATA \+ 'wk\/'/.test(page));

console.log(`assistant-test: ${pass} 통과, ${fail} 실패`);
if (fail) process.exit(1);
