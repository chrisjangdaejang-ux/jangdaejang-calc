/* 내 비서(assistant/) 자동 확인 — 실행: node tools/assistant-test.js </dev/null
   ① 숨김: ASSISTANT_ENABLED=false · 검색 제외(noindex) · 꺼져 있으면 준비 중 · ?preview=assistant / ?preview=off · 첫 화면·메뉴·사이트맵·서비스 워커 어디에도 링크 없음
   ② 문구: ~요 말투 · 다른 회사 이름 없음 · 투자 권유·수익 보장 없음 · 서비스 이름 하드코딩 없음
   ③ 저장 실패 대비: 기기 저장이 막혀도 멈추지 않고 이번 화면에서만 기억 · 서버 전송 없음
   ④ 카드 계산(assets/assistant-core.js): 오늘의 한 줄·관심 단지 새 거래·공식 발표·내 일정·다음 행동
   ⑤ 품질검사 차단(hold)·보완(supplement)·수집 실패·거래 0건을 서로 다르게 표시(엔진 36-incident-qa-policy.md)
   ⑥ 2단계(대표 결정 2026-12-04 16:53): 앱 안 채팅(길잡이 대화창 재사용·외부 AI 끔) · 동의 하에 기기 안 기억(assets/amem.js — 동의 없음=기록 0·지우기·상한)
      · 먼저 챙기기 규칙(일정 D-7·D-1·당일, 기억한 단지 신고가·새 거래·전세, 비교 단지 가격 차, 공식 발표, 차단·실패≠0건)
      · 알림(웹 푸시): 서버로 보내는 칸이 정해진 것뿐 · 깨우기 신호에 내용 없음 · 서버 v85 보관·180일 정리(알림 신청만)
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
check('config: ASSISTANT_ENABLED=true(대표 2026-12-09 09:47 일반 공개 — 공개 상태 자세한 시험은 tools/asst-public-test.js)', /\n  ASSISTANT_ENABLED: true,/.test(cfg));
check('assistant/: 검색 제외(noindex)', /<meta name="robots" content="noindex, nofollow">/.test(page));
check('assistant/: 꺼져 있으면 준비 중 · 미리 보기 ?preview=assistant / 끄기 ?preview=off',
  /준비 중이에요/.test(page) && /CFG\.ASSISTANT_ENABLED === true \|\| preview\(\)/.test(page) && /preview=assistant/.test(page) && /preview=off/.test(page));
check('assistant/: 미리 보기 띠(운영자 미리 보기)는 운영자 보기(미리 보기 + ?ops=1)만 — 대표 12/12 08:25', /운영자 미리 보기/.test(page) && /if \(OPS\) document\.getElementById\('pv'\)\.hidden = false;/.test(page));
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
    if (rel === 'sw.js') continue;   // 서비스 워커는 아래에서 따로: 알림을 눌렀을 때 여는 주소 한 곳만(캐시 목록 SHELL 에는 없음)
    /* 예외(engine #172): 청약 가점 화면의 '내 비서와 이어서 보기'는 숨김 기본이고, 내 비서 미리 보기(jdj_assistant_preview)·켜짐일 때만 보여요 — 링크 한 곳만 */
    if (rel === 'chungyak/index.html' && (s.match(/assistant\//g) || []).length === 1 && /<a id="toAsst" hidden href="\.\.\/assistant\/\?from=cy"/.test(s) && /\$\('toAsst'\)\.hidden = !\(\(window\.JDJ_SITE && window\.JDJ_SITE\.ASSISTANT_ENABLED === true\) \|\| localStorage\.getItem\('jdj_assistant_preview'\) === '1'\)/.test(s) && !/preview=assistant/.test(s)) continue;
    /* 예외(engine #49 새 홈 미리 보기): assets/home2.js 는 index.html 이 HOME2_ENABLED 또는 이 기기 미리 보기(?preview=home2)일 때만 실어요.
       새 홈 일반 공개 + 내 비서 꺼짐이면 내 비서 주소를 만들지 않음(null → 길잡이 대화) — tools/home2-test.js 가 자세히 확인 */
    if (rel === 'assets/home2.js' && /function asstOn\(\) \{ return S\.ASSISTANT_ENABLED === true \|\| lget\('jdj_assistant_preview'\) === '1'; \}/.test(s) && /var PV = S\.HOME2_ENABLED !== true;/.test(s) && /if \(PV\) return SITE \+ 'assistant\/\?preview=assistant'/.test(s) && /\n    return null;\n/.test(s)) continue;
    /* 예외(대표 결정 2026-12-07 18:35 — 하단 탭 가운데 '내 비서'): assets/tabbar.js 는 ASSISTANT_ENABLED(ASSIST_LIVE) 또는 이 기기 미리 보기일 때만
       가운데 칸을 내 비서로 바꿔요(그 전에는 미래가치). 내 비서 주소는 MID_ASST 한 곳 + 내 비서 화면 판 바꾸기 검사뿐 — tools/tabbar-test.js 가 자세히 확인 */
    if (rel === 'assets/tabbar.js' && /function aon\(\) \{ try \{ var S = window\.JDJ_SITE; return \(S \? S\.ASSISTANT_ENABLED === true : ASSIST_LIVE\) \|\| localStorage\.getItem\('jdj_assistant_preview'\) === '1'; \}/.test(s) && /if \(ASST\) T\[2\] = MID_ASST;/.test(s) && (s.match(/'assistant\/'/g) || []).length === 1 && !/preview=assistant/.test(s)) continue;
    /* 예외: 홈 화면 아이콘 길게 누르기 바로가기(./?go=asst)는 index.html 머리에서 켜짐·미리 보기일 때만 비서로, 아니면 상담 대화(solve/)로 */
    /* 일반 공개(2026-12-09): 홈 첫 화면 [내 비서에게 물어보기](asstGo — 켜짐·미리 보기일 때만 보임) + 홈 아이콘 바로가기 = 두 곳 */
    if (rel === 'index.html' && (s.match(/assistant\//g) || []).length === 2 && /<a class="asst-go" id="asstGo" hidden href="assistant\/"/.test(s) && /location\.replace\(on\?'assistant\/\?src=pwa-sc':'solve\/\?chat=1&src=pwa-sc'\)/.test(s) && /on=S\.ASSISTANT_ENABLED===true;try\{on=on\|\|localStorage\.getItem\('jdj_assistant_preview'\)==='1';\}/.test(s) && !/preview=assistant/.test(s)) continue;
    /* 12/15 대표 10:30: 길잡이 대화(solve ?chat=1)는 내 비서가 켜졌을 때만 assistant/?q= 로(머리줄 질문 칸은 tabbar MID_ASST 재사용) */
    if (rel === 'solve/index.html' && /if \(chat && S0\.ASSISTANT_ENABLED === true\)/.test(s) && (s.match(/assistant\//g) || []).length === 1) continue;
    /* #493 필지 상세(parcel/)의 [AI 분석 받기]: 내 비서가 켜졌거나 미리 보기일 때만 비서, 아니면 상담 대화(solve/) */
    if (rel === 'parcel/index.html' && /var ASK_TO = aon \? JB\.SITE \+ 'assistant\/' : JB\.SITE \+ 'solve\/\?chat=1';/.test(s) && /aon = S0\.ASSISTANT_ENABLED === true; try \{ aon = aon \|\| localStorage\.getItem\('jdj_assistant_preview'\) === '1'; \}/.test(s) && (s.match(/assistant\//g) || []).length === 1) continue;
    /* 합격 디자인 v5 지도 카드의 [비서에게 물어보기](2027-01-02): 내 비서가 켜졌을 때만 비서, 아니면 상담 대화(solve/) — 필지 상세와 같은 규칙, 이 한 곳만 */
    if (rel === 'map/index.html' && /asst: \(window\.JDJ_SITE \|\| \{\}\)\.ASSISTANT_ENABLED === true \? 'assistant\/' : 'solve\/\?chat=1'/.test(s) && (s.match(/assistant\//g) || []).length === 1 && !/preview=assistant/.test(s)) continue;
    if (/assistant\//.test(s) || /preview=assistant/.test(s)) hits.push(rel);
  }
})('');
check('첫 화면·메뉴·전체 기능·사이트맵 어디에도 assistant/ 링크 없음', hits.length === 0, hits.slice(0, 10));
const swSrc = read('sw.js'), swShell = (/const SHELL = \[([\s\S]*?)\];/.exec(swSrc) || [])[1] || '';
check('서비스 워커: 캐시 목록(SHELL)에는 내 비서 없음 · 주소는 알림 누를 때 여는 ASST_URL 한 곳만', !/assistant/.test(swShell) && (swSrc.match(/assistant\//g) || []).length === 1 && /const ASST_URL = BASE \+ 'assistant\/';/.test(swSrc));
check('이전으로 줄(back.js)에는 이름표만(링크 아님)', (read('assets/back.js').match(/assistant\//g) || []).length === 1 && /'assistant\/': \['내 비서'\]/.test(read('assets/back.js')));
check('첫 화면 내 비서 글자는 진입 단추 한 곳 · 전체 기능에는 없음', /<b>내 비서에게 물어보기<\/b>/.test(read('index.html')) && !/내 비서/.test(read('all/index.html')));
check('하단 탭: 내 비서는 켜짐(ASSIST_LIVE = config ASSISTANT_ENABLED)·미리 보기일 때만 가운데 칸', new RegExp('var ASSIST_LIVE = ' + /ASSISTANT_ENABLED:\s*true/.test(read('assets/config.js')) + ';').test(read('assets/tabbar.js')) && /var T = \[[\s\S]*?\n    MID_VALUE,/.test(read('assets/tabbar.js')));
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
check('휴대폰 안 저장·서버 전송 없음 안내', /이 휴대폰 안에만/.test(page) && /서버로 보내지 않아요/.test(page));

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
/* v86: 실제 AI 내부 시험 창구(llmPost)만 예외 — action llm·llmStatus 로 시험 코드·익명 기기 번호·가린 대화만(키 없음) */
/* 예외 두 줄: AI 시험 창구(llmPost) · v97 대표 비서톡 표시 기록(pushTestShown — 몸통은 기기 번호·원고 id·해시뿐, engine #234) */
const OMSHOWN = "body = { action: 'pushTestShown', mid: cfg.id, msha: cfg.sha256 }; if (!Q) return;";   // 1/2 표시 기록은 알림 보고 대기 줄(assets/ack-queue.js)로 — 이 화면은 원고 번호·지문만 넘김
const OMTODAY = "var Q = fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'ownerToday' }) }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {";   // v135: 오늘 원고 id·해시만 묻기(보내는 값 없음)
/* v98 일반 공개: 답 피드백 보내기 한 줄(fbPost — action=asstFb, 값·보기 코드·답 종류만 익명, assets/asst-fb.js) */
const FBPOST = "function fbPost(body) { var api = (window.JDJ_AGENTS && window.JDJ_AGENTS.api) || '';";
const OMRECEIPT = "var P = fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'pushTestPeek', id: String(p.id), receiptOnly: true }) }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {";   // P0 #132 12/12: 늦은 답 반영(같은 몸통 — 기기 번호 + receiptOnly 만)
const pageNoLlm = page.split('\n').filter(l => !/var llmPost = function|var gasPost = function/.test(l) &&   /* AI 창구: gasPost(구글 서버) 한 줄 — 새 AI 상담 서버 통로는 assets/asst-stream.js */
   !l.includes(OMSHOWN) && !l.includes(FBPOST) && l.trim() !== OMRECEIPT && l.trim() !== OMTODAY).join('\n');
check('화면·계산: 서버로 보내는 코드 없음(POST·sendBeacon·XMLHttpRequest·auth 저장 — AI 시험 창구 한 줄 빼고)', !/method\s*:\s*['"]POST|sendBeacon|XMLHttpRequest|auth\.update/.test(pageNoLlm + core) && !/JDJ_AUTH\b(?!\s*;)[^;]*\.(update|load|call|syncHomes|pushHomes)\(/.test(pageNoLlm));   // 계정 저장(assets/acct-sync.js)용 로그인 확인·단추만 JDJ_AUTH 로 — 저장·불러오기는 그 파일이
check('화면: AI 시험 창구 POST 한 줄 + 대표 비서톡 조회(등록 기기 번호만)·표시 기록(기기 번호·원고 id·해시만) + 답 피드백만 · 키 없음', (page.match(/method\s*:\s*['"]POST/g) || []).length === 4 && page.split('\n').filter(l => l.trim() === OMTODAY).length === 1 && page.split('\n').filter(l => l.trim() === OMRECEIPT).length === 1 && page.split('\n').filter(l => l.includes(FBPOST)).length === 1 && page.split('\n').filter(l => l.includes(OMSHOWN)).length === 1 && /var llmPost = function/.test(page) && !/OPENAI_API_KEY|\bsk-[A-Za-z0-9_-]{16,}/.test(page));
check('서버: ownerToday 가 알림 요청 목록(PUSH_ACTIONS)에 있어 실제로 처리됨(v136 — 빠져 있으면 원고 확인이 비어 미리 보기 화면에 안 보임)', /const PUSH_ACTIONS = \{[^}]*\bownerToday: 1\b/.test(require('fs').readFileSync(require('path').join(__dirname, 'agent-backend.gs'), 'utf8')));
check('화면: 자동 화면 시험 기기(jdj_ai_runner)는 대표 표시 확인(pv:1)을 남기지 않음', page.includes("pvOk = preview() && st.get('jdj_ai_runner') !== '1';") && page.includes("(pvOk && s ? Q.tag(s) : Promise.resolve(''))"));
{ const aq = read('assets/ack-queue.js'); check('알림 보고 대기 줄: 보내는 곳은 한 곳(구글 서버만)·세션 값은 저장하지 않음·화면과 서비스 워커가 같은 파일', (aq.match(/fetch\(/g) || []).length === 2 && (aq.match(/method: 'POST'/g) || []).length === 1 && /if \(!API_RE\.test\(api\)\) return \{ fe: 'api' \}/.test(aq) && /assets\/ack-queue\.js\?v=/.test(page) && /importScripts\('\.\/assets\/ack-queue\.js\?v=/.test(read('sw.js'))); }
check('계산 파일은 자료를 직접 받지 않음(fetch 없음)', !/fetch\(/.test(core));
check('이용 기록에는 개수·종류만(지역 이름·단지 이름 없음)', (page.match(/T\('asst_[a-z]+', \{[^}]*\}/g) || []).every(s => !/\.n\b|\.g\b|apt|name/.test(s)) && (page.match(/T\('asst_/g) || []).length >= 2);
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
Object.values(briefs).forEach(S => (S && S.trades || []).concat(S && S.rents || []).forEach(t => { if (!t.j) t.j = t.a === '시험숲마을' ? '12' : '7-1'; }));   // 실제 브리핑 자료처럼 지번을 넣음(저장된 지번이 있으면 거래 지번도 같아야 — #908)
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
check('공식 발표: 금리는 값마다 기준월·직전 대비 %p(대출 금리는 그달 새 대출 기준·다음 달 발표 — engine #168)', /기준금리 3\.25%\(2026년 11월 기준, (10월|직전)보다 \+0\.25%p\)/.test(O[3].body) && /2026년 10월에 새로 나간 대출 기준, 한국은행이 다음 달 발표/.test(O[3].body) && O[3].at === '기준금리 2026년 11월 · 대출 금리 2026년 10월 기준', O[3]);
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
check('일정에는 날짜·종류·지역·체크·날 이름(t)만(자유 메모·이름 칸 없음, 날 이름의 긴 숫자는 지움)', (() => { const c = A.cleanPlans([{ d: '2026-12-05', k: 'visit', memo: '집주인 010-0000-0000', name: '홍길동', t: '세금 줄어드는 날 010-0000-0000' }])[0]; return Object.keys(c).sort().join() === 'd,done,g,id,k,n,t' && !/0000|홍길동/.test(JSON.stringify(c)); })());
check('잔금 할 일: 취득세 60일 · 전입신고·확정일자', A.KINDS.balance.todo.some(t => /60일/.test(t)) && A.KINDS.balance.todo.some(t => /전입신고와 확정일자/.test(t)));

/* ---------- ④ ⑤ 다음 행동 ---------- */
const act = A.actions({ areas: AR, topics: ['tax'] }, 2);
check('다음 행동: 자세히 보기·비교하기·계산하기·말로 묻기 — 기존 화면으로', act.map(a => a.t).join() === '자세히 보기,비교하기,계산하기,말로 묻기' && act[0].href === 'brief/?d=99110' && act[1].href === 'my/watch/' && act[2].href === 'tax/' && act[3].href === 'solve/', act);
check('다음 행동: 연결 화면이 저장소에 실제로 있음', ['brief/', 'my/watch/', 'ask/', 'solve/', 'buy/', 'jeonse/safety/', 'chungyak/', 'tax/', 'loan/', 'villa/', 'land/'].every(h => fs.existsSync(path.join(ROOT, h, 'index.html'))));
check('다음 행동: 관심 단지가 없으면 비교는 단지 이름으로 물어보기', A.actions({ areas: AR }, 0)[1].href === 'ask/');

/* ---------- ⑤ 표현 구분(실패 ≠ 0건) ---------- */
check('실패 문구에는 0건이 없고, 0건 문구에는 정상 확인이 있음',
  ['fail', 'delay', 'missing'].every(s => !/0건/.test(A.failText({ st: s, last: '12/1' })) && /아니에요/.test(A.failText({ st: s, last: '12/1' }))) && /정상 확인/.test(L2.label));
check('화면: 실패·차단·신고가·새 거래 표시가 서로 다름', /fail: \['k-etc', '자료 없음'\]/.test(page) && /hold: \['k-etc', '자료 확인 중'\]/.test(page) && /hi: \['k-hot', '신고가'\]/.test(page) && /trade: \['k-my', '새 거래'\]/.test(page));
check('화면: 품질검사 결과(qa.json)·시장 자료·목록을 읽음', /DATA \+ 'qa\.json'/.test(page) && /DATA \+ 'market\.json'/.test(page) && /DATA \+ 'index\.json'/.test(page) && /DATA \+ 'wk\/'/.test(page));

/* ---------- ⑥ 2단계: 채팅 화면 ---------- */
const gjs = read('assets/guide.js');
check('채팅: 길잡이 대화창(mountChat)을 그대로 씀 · 외부 AI 끔(noAI) · 못 알아들은 문장도 서버로 안 보냄(noMiss)', /G\.mountChat\(\$\('chat'\), \{/.test(page) && /noAI: true, noMiss: true/.test(page));
check('채팅: 대화 줄은 이 휴대폰 안에만(store — asst-thread.js) · 길잡이는 store 가 있으면 그쪽으로 저장', /store: store/.test(page) && /TH\.save\(LSO, TS\)/.test(page) && /if \(o\.store\) \{/.test(gjs));
check('길잡이: 옵션이 없으면 예전과 같음(외부 AI 판단 aiOn, 기록 키 jdj_guide_chat)', /const CKx = o\.ck \|\| CK, keep = \(\) => !o\.keep \|\| !!o\.keep\(\), AI = \(\) => !o\.noAI && aiOn\(\);/.test(gjs) && /CK = 'jdj_guide_chat'/.test(gjs));
check('길잡이: 외부 AI 를 부르는 곳은 모두 AI() 확인 뒤', !/&& aiOn\(\)\) \{/.test(gjs.slice(gjs.indexOf('function mountChat'))) && (gjs.slice(gjs.indexOf('function mountChat')).match(/&& AI\(\)\)/g) || []).length === 2);
check('채팅: AI 비서임을 처음에 밝힘 · 바깥으로 연락·대신 신청 안 함 · 입력칸 \'무엇이든 물어보세요\'', /저는 AI 비서예요/.test(page) && /바깥으로 연락하거나 대신 신청하지는 않아요/.test(page) && /ph: '비서에게 물어보세요'/.test(page));
check('채팅: 메시지마다 기준(at)·이렇게 해 보세요(tip)·버튼(links/ask)', /기준: ' \+ esc\(m\.at\)/.test(page) && /이렇게 해 보세요/.test(page) && /m\.links/.test(page) && /data-qv/.test(page));
check('채팅: [맞춤 소식 받기]·[그만 받기]·[저장한 내용 지우기] 늘 보이는 칸', /id="subOn">맞춤 소식 받기</.test(page) && /id="subOff" hidden>그만 받기</.test(page) && /id="memClear">저장한 내용 지우기</.test(page) && !/id="mem" hidden/.test(page));
check('채팅: 메일은 원하는 사람만 — 기존 모닝 브리핑 신청 길', /brief\/subscribe\//.test(page) && /원하는 분만/.test(page));
check('채팅: 일정 종류 8가지(임장·계약·잔금·청약·대출 만기·전세 만기·챙길 날·세금 기한)', Object.keys(A.KINDS).map(k => A.KINDS[k].t).join() === '임장,계약,잔금,청약,대출 만기,전세 만기,챙길 날,세금 기한');

/* ---------- ⑥ 기억(동의) ---------- */
const MEMC = require('../assets/amem.js');
function mkLs() { const m = {}; return { m, getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; }
const NOW = Date.parse('2026-12-04T09:00:00+09:00'), DJ = { code: '99110', dong: '가동', apt: '시험숲마을', band: '84㎡대', jibun: '123-4', bp: 90000 };
let L0 = mkLs();
check('기억: 처음엔 묻지 않은 상태', MEMC.consent(L0) === '');
check('기억: 동의 없음 = 기록 0(어떤 종류도 적지 않음)', ['search', 'watch', 'own', 'q', 'cmp', 'area'].every(k => MEMC.note(L0, k, k === 'q' ? { t: '전세 만기 질문' } : k === 'area' ? { g: '99110' } : k === 'cmp' ? { ds: [DJ, DJ] } : DJ, NOW) === false) && Object.keys(L0.m).length === 0);
MEMC.deny(L0, '2026-12-04');
check('기억: \'괜찮아요\'(거절) 뒤에도 기록 0', MEMC.consent(L0) === 'no' && MEMC.note(L0, 'search', DJ, NOW) === false && MEMC.list(L0, NOW).length === 0);
MEMC.allow(L0, '2026-12-04');
check('기억: 동의 뒤 적힘', MEMC.consent(L0) === 'on' && MEMC.note(L0, 'search', DJ, NOW) === true && MEMC.list(L0, NOW).length === 1);
check('기억: 단지는 code·dong·apt·band 만(지번·매수가 없음)', (() => { MEMC.note(L0, 'own', DJ, NOW); const it = MEMC.list(L0, NOW); return it.every(x => !('jibun' in x) && !('bp' in x)) && !/123-4|90000/.test(L0.m.jdj_amem); })());
check('기억: 같은 단지 두 번이면 하나(최근 것)', (() => { MEMC.note(L0, 'search', DJ, NOW + 1000); return MEMC.list(L0, NOW + 1000).filter(x => x.k === 'search').length === 1; })());
check('기억: 질문은 가린 문장만(전화·메일·동 호수·긴 숫자)', (() => { MEMC.note(L0, 'q', { t: '010-1234-5678 a@b.co 101동 1203호 전세 만기 재계약' }, NOW); const q = MEMC.list(L0, NOW).find(x => x.k === 'q'); return q && !/1234|5678|a@b|1203/.test(q.t) && /전세 만기 재계약/.test(q.t); })());
check('기억: 종류마다 개수 상한(검색 20·질문 20·내 집 5)', (() => { const L = mkLs(); MEMC.allow(L, '2026-12-04'); for (let i = 0; i < 30; i++) { MEMC.note(L, 'search', Object.assign({}, DJ, { apt: '단지' + i }), NOW + i); MEMC.note(L, 'q', { t: '질문 ' + i + '번 전세' }, NOW + i); MEMC.note(L, 'own', Object.assign({}, DJ, { apt: '내집' + i }), NOW + i); } const it = MEMC.list(L, NOW + 99); return it.filter(x => x.k === 'search').length === 20 && it.filter(x => x.k === 'q').length === 20 && it.filter(x => x.k === 'own').length === 5 && it.find(x => x.k === 'search').apt === '단지29'; })());
check('기억: 기간 상한(질문 30일·나머지 180일 지나면 지움)', (() => { const L = mkLs(); MEMC.allow(L, '2026-12-04'); MEMC.note(L, 'q', { t: '오래된 전세 질문' }, NOW - 31 * 864e5); MEMC.note(L, 'search', DJ, NOW - 181 * 864e5); MEMC.note(L, 'watch', DJ, NOW - 100 * 864e5); const it = MEMC.list(L, NOW); return it.length === 1 && it[0].k === 'watch'; })());
check('기억: [전체 지우기] = 기억만 지움(동의는 그대로)', (() => { MEMC.clear(L0); return MEMC.list(L0, NOW).length === 0 && MEMC.consent(L0) === 'on'; })());
check('기억: [기억 끄기] = 동의 거둠 + 모두 지움 → 그 뒤 기록 0', (() => { MEMC.note(L0, 'search', DJ, NOW); MEMC.off(L0, '2026-12-04'); return MEMC.consent(L0) === 'no' && MEMC.list(L0, NOW).length === 0 && MEMC.note(L0, 'search', DJ, NOW) === false && !/시험숲마을/.test(L0.m.jdj_amem); })());
check('기억: 동의 없이 남은 값이 있어도 읽지 않음', MEMC.parse(JSON.stringify({ v: 1, on: '', it: [{ k: 'search', code: '99110', apt: 'x', at: NOW }] }), NOW).it.length === 0);
check('기억: 저장이 막혀도 멈추지 않음(false)', MEMC.note(bad, 'search', DJ, NOW) === false && MEMC.consent(bad) === '' && MEMC.allow(bad) === false);
check('기억: 비교는 두 곳 이상 · 다시 보기 주소는 ?k= 모양만', (() => { const L = mkLs(); MEMC.allow(L, '2026-12-04'); const a = MEMC.note(L, 'cmp', { ds: [DJ] }, NOW), b = MEMC.note(L, 'cmp', { ds: [DJ, Object.assign({}, DJ, { apt: '보기아파트', p: 75000 })], u: 'javascript:alert(1)' }, NOW); const c = MEMC.list(L, NOW).find(x => x.k === 'cmp'); return !a && b && c.u === '' && c.ds[1].p === 75000 && !('jibun' in c.ds[0]); })());
check('기억: 알림용 한 벌(snap)에는 지역·단지·일정만(금액·질문·비교 주소 없음)', (() => { const sn = MEMC.snap({ areas: [{ g: '99110', n: '가나구' }] }, { areas: ['99120'], danji: [Object.assign({ kinds: ['own'] }, DJ)], cmps: [{ ds: [DJ], u: '?k=x' }], qs: [{ t: '질문' }] }, [{ d: '2026-12-05', k: 'visit', g: '99110', n: '가나구', done: [1] }], []); return Object.keys(sn).sort().join() === 'areas,danji,f,plans,pv,t' && Object.keys(sn.f).length === 0 && Object.keys(sn.danji[0]).sort().join() === 'apt,band,code,dong' && Object.keys(sn.plans[0]).sort().join() === 'd,g,id,k,t' && !/질문|\?k=|90000|123-4/.test(JSON.stringify(sn)); })());
const amemSrc = read('assets/amem.js');
check('기억 파일: 서버로 보내는 코드 없음', !/fetch\(|XMLHttpRequest|sendBeacon|method\s*:/.test(amemSrc));
check('기록 함수: 검색(mine)·내 집(mine)·비교(ask)·관심 단지(watch.js)·길잡이 질문(guide.js) — 모두 JDJ_AMEM 이 있을 때만', /JDJ_AMEM\.add\('search'/.test(read('mine/index.html')) && /JDJ_AMEM\.add\('own', \{code:h\.code, dong:h\.dong, apt:h\.apt, band:h\.band\}\)/.test(read('mine/index.html')) && /JDJ_AMEM\.add\('cmp'/.test(read('ask/index.html')) && /root\.JDJ_AMEM\.add\('watch'/.test(read('assets/watch.js')) && /root\.JDJ_AMEM\.add\('q', \{ t: C\(\)\.mask\(t\), ty: 1 \}\)/.test(gjs));
check('기록 함수: watch.js 를 쓰는 화면은 모두 amem.js 를 먼저 불러옴', (() => { const pages = []; (function walk(d) { for (const f of fs.readdirSync(path.join(ROOT, d))) { const rel = d ? d + '/' + f : f; if (['.git', 'node_modules', 'tools'].includes(f)) continue; if (fs.statSync(path.join(ROOT, rel)).isDirectory()) walk(rel); else if (f === 'index.html') pages.push(rel); } })(''); return pages.filter(p => /assets\/watch\.js\?v=/.test(read(p))).every(p => { const s = read(p); return s.indexOf('assets/amem.js') >= 0 && s.indexOf('assets/amem.js') < s.indexOf('assets/watch.js?v='); }); })());

/* ---------- ⑥ 먼저 챙기기 ---------- */
const PR = { areas: [{ g: '99110', n: '가나구', sd: '가상' }], topics: [] };
const BR = { '99110': S1, '99120': S2, '99130': S3 };
const base = (o) => Object.assign({ today: '2026-12-04', briefs: BR, prefs: PR, plans: [], watch: [], homes: [], mem: {}, M: F.market, wks: F.wk }, o);
const P1 = A.proactive(base({ plans: [{ d: '2026-12-05', k: 'visit', g: '99110', n: '가나구' }, { d: '2026-12-11', k: 'loan', g: '', n: '' }, { d: '2026-12-07', k: 'contract', g: '99120', n: '다라구' }, { d: '2026-12-04', k: 'tax', g: '', n: '' }] }));
const pl = P1.filter(m => m.kind === 'plan');
check('먼저 챙기기: 일정 D-1·D-7·당일만(D-3 은 조용히)', pl.length === 3 && pl.some(m => /내일 12월 5일\(토\) 임장/.test(m.head) && /D-1/.test(m.head)) && pl.some(m => /일주일 뒤 .*대출 만기/.test(m.head) && /D-7/.test(m.head)) && pl.some(m => /오늘 .*세금 기한/.test(m.head)) && !pl.some(m => /계약/.test(m.head)), pl.map(m => m.head));
check('먼저 챙기기: 일정 메시지 = 그 동네 숫자(기준일) + 해결 제안 + 계산기·체크리스트', (() => { const m = pl.find(x => /임장/.test(x.head)); return /가나구에는 어제 새로 올라온 아파트 매매가 5건/.test(m.body) && /12월 4일\(금\) 기준/.test(m.at) && m.tip && m.links[0].href === 'mine/' && m.ask[0][0] === '#plans'; })());
check('먼저 챙기기: 일정 D-1 이 맨 위(가장 중요)', P1[0].kind === 'plan' && P1[0].pri === 100);
check('먼저 챙기기: 일정 동네가 정상 0건이면 0건(정상 확인), 수집 실패면 거래 없음 아님', (() => { const z = A.proactive(base({ plans: [{ d: '2026-12-05', k: 'visit', g: '99120', n: '다라구' }] })).find(m => m.kind === 'plan'), f = A.proactive(base({ plans: [{ d: '2026-12-05', k: 'visit', g: '99130', n: '마바구' }] })).find(m => m.kind === 'plan'); return /0건이에요\(자료는 정상으로 받았어요\)/.test(z.body) && /수집 실패/.test(f.body) && /거래가 없다는 뜻이 아니에요/.test(f.body) && !/0건/.test(f.body); })());
const P2 = A.proactive(base({ watch: WL }));
const hi2 = P2.find(m => m.kind === 'hi');
check('먼저 챙기기: 관심 단지 신고가 → 숫자(거래가·이전 최고)·기준일·해결 제안', hi2 && /시험숲마을 84㎡대 신고가 9억 8,000만 원/.test(hi2.head) && hi2.nums.some(n => n.k === '이전 최고' && n.v === '9억 1,000만 원') && /7,000만 원 높은 신고가/.test(hi2.body) && /12월 4일\(금\) 기준/.test(hi2.at) && /대출 한도/.test(hi2.tip) && hi2.pri === 90, hi2);
check('먼저 챙기기: 관심 단지 새 거래·전세 갱신 변동(+5%)', P2.some(m => m.kind === 'trade' && /보기아파트 84㎡대/.test(m.head)) && P2.some(m => m.kind === 'rent' && /\+5%/.test(m.body) && m.links.some(l => l.href === 'jeonse/safety/')));
/* 12/24 엔진 후속(engine #500): 소식 카드도 갱신요구권 확정(rr)·종전 반전세 환산(pe) 그대로 */
{ const BRx = JSON.parse(JSON.stringify(BR)), g = Object.keys(BRx).find(k => (BRx[k].rents || []).some(r => r.a === '보기아파트'));
  const rr0 = BRx[g].rents.find(r => r.a === '보기아파트'); Object.assign(rr0, { dep: 48000, pre: 38000, prem: 20, cr: 4.5, pe: 43333, up: 10.8, rr: 0 });
  const PX = A.proactive(base({ briefs: BRx, watch: WL })), mx = PX.find(m => m.kind === 'rent');
  check('소식 카드: 종전 반전세 환산·갱신요구권 미사용 확정', mx && /갱신 전 3억 8,000만 원·월 20만 원\(전환율 4\.5%로 환산 4억 3,333만 원\)\(같은 계약에 신고된 종전 계약\)보다 \+10\.8%예요\. 계약갱신요구권 미사용\(합의 재계약\)이에요\./.test(mx.body) && mx.nums[1].v === '3억 8,000만 원·월 20만 원', mx && mx.body); }
check('먼저 챙기기: 관심 단지 지역 수집 실패 → 자료 없음(거래 없음 아님) 한 번, 0건이라 말하지 않음', (() => { const f = P2.filter(m => m.kind === 'fail'); return f.length === 1 && /마바구/.test(f[0].head) && /거래가 없다는 뜻이 아니에요/.test(f[0].body) && !/0건/.test(f[0].body + f[0].head); })());
check('먼저 챙기기: 정상 0건 단지는 조용히(메시지 없음 — 실패로 바꾸지 않음)', !P2.some(m => /예시타운/.test(m.head)));
check('먼저 챙기기: 내 집(동의 시) 신고가가 관심 단지보다 위 · 내 집 시세·갈아타기 연결', (() => { const m = A.proactive(base({ homes: [{ code: '99110', dong: '가동', apt: '시험숲마을', band: '84㎡대', sd: 's00', jibun: '12' }] })).find(x => x.kind === 'hi'); return m.pri === 95 && m.links[0].href === 'mine/?sd=s00&d=' + encodeURIComponent('99110|가동|12|시험숲마을') + '&b=' + encodeURIComponent('84㎡대') + '&from=asst' && m.links[1].href === 'switch/' && /내 집인/.test(m.body); })());
check('먼저 챙기기: 기억한 검색 단지도 챙김(동의 시 mem)', A.proactive(base({ mem: { danji: [{ code: '99110', dong: '나동', apt: '보기아파트', band: '84㎡대', kinds: ['search'] }] } })).some(m => m.kind === 'trade' && /찾아본 단지인 보기아파트/.test(m.body)));
/* engine #176(대표 12/5 08:49): 비서가 말한 단지마다 그 단지 상세 화면(mine/?d=…) 바로가기 — 메뉴 첫 화면이 아니라 그 단지 */
check('단지 바로가기: 관심 단지 새 거래·신고가·전세 메시지마다 그 단지 상세(mine/?d=코드|동|지번|이름) 링크', P2.filter(m => ['hi', 'trade', 'rent'].indexOf(m.kind) >= 0).every(m => m.links.some(l => /^mine\/\?(sd=s\d\d&)?d=/.test(l.href) && decodeURIComponent(l.href).indexOf(m.head.split(' ')[0]) >= 0 && /from=asst/.test(l.href) && /단지 정보 보기/.test(l.t))), P2.map(m => [m.head, m.links]));
check('단지 바로가기: 주소 규칙(assistant-tools danjiHref) — sd 는 s00 꼴만, 코드 5자리 아니면 빈 값', (() => { const AT = require('../assets/assistant-tools.js'); return AT.danjiHref({ code: '11680', dong: '대치동', jibun: '316', apt: '은마', sd: 's00' }, '84㎡대') === 'mine/?sd=s00&d=' + encodeURIComponent('11680|대치동|316|은마') + '&b=' + encodeURIComponent('84㎡대') + '&from=asst' && AT.danjiHref({ code: '11680', dong: '대치동', apt: '은마', sd: 'x' }) === 'mine/?d=' + encodeURIComponent('11680|대치동||은마') + '&from=asst' && AT.danjiHref({ code: '1168', apt: '은마' }) === '' && AT.danjiHref(null) === ''; })());
check('단지 바로가기: 단지 화면이 sd 없이도 코드로 시·도를 찾음(mine/ sdOfCode)', /const sdOfCode = /.test(fs.readFileSync(path.join(ROOT, 'mine/index.html'), 'utf8')) && /&& sdOfCode\(code\)\) \|\|/.test(fs.readFileSync(path.join(ROOT, 'mine/index.html'), 'utf8')));
const CM = { cmps: [{ ds: [{ code: '99110', dong: '가동', apt: '시험숲마을', band: '84㎡대', p: 90000 }, { code: '99110', dong: '나동', apt: '보기아파트', band: '84㎡대', p: 75000 }], u: '?k=abc' }] };
const gap = A.proactive(base({ mem: CM })).find(m => m.kind === 'gap');
check('먼저 챙기기: 비교했던 두 단지 가격 차 변화(1억 5,000만 → 2억 3,000만) · 한 건 기준이라 이르다고 밝힘 · 다시 비교', gap && /8,000만 원 벌어졌어요/.test(gap.head) && gap.nums[0].v === '1억 5,000만 원' && gap.nums[1].v === '2억 3,000만 원' && /거래 한 건 기준/.test(gap.body) && gap.links[0].href === 'ask/?k=abc', gap);
check('먼저 챙기기: 가격 차 변화가 500만 원 미만이면 조용히', !A.proactive(base({ mem: { cmps: [{ ds: [{ code: '99110', dong: '가동', apt: '시험숲마을', band: '84㎡대', p: 97800 }, { code: '99110', dong: '나동', apt: '보기아파트', band: '84㎡대', p: 75800 }] }] } })).some(m => m.kind === 'gap'));
check('먼저 챙기기: 동의 없으면(mem 비어 있음) 비교·검색 기억 메시지 없음', !A.proactive(base({})).some(m => m.kind === 'gap' || /찾아본 단지/.test(m.body || '')));
check('먼저 챙기기: 기억한 지역의 청약 공고 → 청약 가점 계산 + 원문', (() => { const m = A.proactive(base({ prefs: {}, mem: { areas: ['99110'] } })).find(x => x.kind === 'cy'); return m && /관심 지역에 청약 공고/.test(m.head) && m.links[0].href === 'chungyak/' && m.links.some(l => l.ext); })());
const H = A.proactive(base({ watch: WL, qa: F.qa.hold, plans: [{ d: '2026-12-05', k: 'visit', g: '99110', n: '가나구' }] }));
check('먼저 챙기기: 품질검사 차단 → 숫자 메시지 없이 \'자료 확인 중\' 하나 + 일정 알림(숫자 없이)', H.some(m => m.kind === 'hold') && H.every(m => m.kind === 'hold' || m.kind === 'plan') && H.filter(m => m.kind !== 'plan').every(m => !/\d+억|\d+건|\d+,\d{3}만/.test(m.head + m.body)) && /자료 확인 중/.test(H.find(m => m.kind === 'plan').body), H.map(m => m.head + '|' + m.body));
check('먼저 챙기기: 보완(supplement) → 실패 목록 지역은 수집 실패로', A.proactive(base({ qa: F.qa.supplement, watch: WL })).some(m => m.kind === 'fail' && /다라구|마바구/.test(m.head)));
check('먼저 챙기기: 숫자 메시지는 모두 기준(at) 있음 · 링크는 사이트 안 화면이거나 https 원문', P2.concat(P1).filter(m => (m.nums || []).length).every(m => m.at) && P2.concat(P1, [gap]).every(m => (m.links || []).every(l => /^https:\/\//.test(l.href) || fs.existsSync(path.join(ROOT, l.href.split('?')[0], 'index.html')))));
check('먼저 챙기기: 아무것도 없으면 오늘의 한 줄(관심 지역)', (() => { const m = A.proactive(base({ M: null, wks: {}, briefs: { '99110': Object.assign({}, S1, { rone: null }) } })); return m.length === 1 && m[0].kind === 'today' && /5건/.test(m[0].body); })());
check('첫인사: 챙길 것 개수(최대 3) · 챙길 것이 없으면 빈 인사 없음(#132)', /오늘 챙겨 드릴 것이 3가지 있어요/.test(A.opener(P2, Date.parse('2026-12-03T23:00:00Z'))) && /좋은 아침이에요/.test(A.opener(P2, Date.parse('2026-12-03T23:00:00Z'))) && A.opener([]) === '');
check('먼저 챙기기 문구: ~요 말투 · 투자 권유 없음 · 다른 회사 이름 없음', P1.concat(P2, [gap], H).every(m => { const t = [m.head, m.body, m.tip].join(' '); return !/습니다|합니다|사세요|파세요|매수 추천|오를 거예요/.test(t) && !RIVAL.test(t); }));

/* ---------- ⑥ 알림(푸시) ---------- */
const AP = require('../assets/asst-push.js'), PW = require('./push-wake.js');
const sb = AP.subBody('https://fcm.googleapis.com/fcm/send/x', { morning: true, urgent: false, codes: ['99110'] }, true);
check('알림 신청: 서버로 보내는 칸은 action·e(기기 알림 주소)·m·g·pv 뿐', Object.keys(sb).sort().join() === 'action,e,g,m,pv' && sb.g.length === 0);
check('#196 다시 구독: 예전 기기 번호(32자 해시)만 prev 로 더 보냄 — 다른 값은 안 보냄', AP.subBody('https://fcm.googleapis.com/x', {}, true, 'a'.repeat(32)).prev === 'a'.repeat(32) && !('prev' in AP.subBody('https://fcm.googleapis.com/x', {}, true, 'abc<x>')));
check('알림 신청: 시·군·구 코드는 중요 알림에 따로 동의했을 때만, 5자리 최대 3개', (() => { const b = AP.subBody('https://fcm.googleapis.com/x', { urgent: true, codes: ['99110', '99110', '1', '99120', '99130', '99140', '가나구'] }); return JSON.stringify(b.g) === '["99110","99120","99130"]'; })());
check('알림 끄기·열림 표시: 칸이 정해진 것뿐(열림은 기기 번호만)', Object.keys(AP.unsubBody('e')).sort().join() === 'action,e' && JSON.stringify(AP.openBody('ab<x>12')) === '{"action":"pushOpen","id":"ab12"}');
const apSrc = read('assets/asst-push.js');
check('알림 화면 코드: 관심 단지·이름·문장을 보내는 칸 없음(POST 몸통은 subBody·unsubBody·openBody·stepBody 만 — 신청은 처음 켤 때·앱 열 때 되살리기 두 곳)', (apSrc.match(/post\(/g) || []).length === 5 && /function stepBody\(isIos, s\) \{ return \{ action: 'pushStep', w: isIos \? 'ios' : 'etc', s: String\(s \|\| ''\)/.test(apSrc) && /post\(stepBody\(isIos, s\)\)/.test(apSrc) && /var b = subBody\([\s\S]{0,120}post\(b\)/.test(apSrc) && /post\(x\.e \? unsubBody\(x\.e\) : \{ action: 'pushUnsub', id: x\.id, pd: x\.pd \}\)/.test(apSrc) && /post\(openBody\(/.test(apSrc) && !/apt|danji|msg|title:/.test(apSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/showNotification\(title, \{[^}]*\}/, '')));
check('알림: 비밀 열쇠는 화면·설정에 없음(공개 열쇠 칸만)', /PUSH_PUBLIC_KEY: '',/.test(cfg) && !/PRIVATE/.test(cfg.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*(\/\/|[A-Z_]+:.*비밀).*$/gm, '')) && !/VAPID_PRIVATE_KEY/.test(apSrc + page));
const pwSrc = read('tools/push-wake.js');
check('깨우기 신호: 내용(payload) 없음 — sendNotification(구독, null, …) · 로그에 기기 주소 없음', PW.sendArgs({ e: 'https://fcm.googleapis.com/x', id: 'a' }, 'm', { pub: 'p', priv: 'k' })[1] === null && Object.keys(PW.sendArgs({ e: 'https://x/y' }, 'm', { pub: 'p', priv: 'k' })[0]).join() === 'endpoint' && !/console\.log\([^)]*(\.e\b|endpoint|items\[)/.test(pwSrc));
check('깨우기 신호: 품질검사 차단·오늘 자료 없음이면 보내지 않음', PW.gate({ date: '2026-12-04', mode: 'hold' }, '2026-12-04').go === false && PW.gate({ date: '2026-12-03', mode: 'normal' }, '2026-12-04').go === false && PW.gate(null, '2026-12-04').go === false && PW.gate({ date: '2026-12-04', mode: 'supplement' }, '2026-12-04').go === true);
check('깨우기 신호: 중요 알림은 신고가 나온 지역만(수집 실패 지역 빼고)', JSON.stringify(PW.urgentCodes({ areas: [{ g: '99110', hi: 1 }, { g: '99120', hi: 0 }, { g: '99130', hi: 2 }] }, { areas_fail: ['99130'] })) === '["99110"]');
check('깨우기 신호: 결과 나누기(도착·만료 지움·실패 그대로)', (() => { const a = { ok: [], gone: [], err: 0 }; PW.sortResult('a', 201, a); PW.sortResult('b', 410, a); PW.sortResult('c', 404, a); PW.sortResult('d', 500, a); return a.ok.join() === 'a' && a.gone.join() === 'b,c' && a.err === 1; })());
check('서비스 워커: push → 기기 안에서 문장 만들기(받은 내용은 대표·공용 원고 모양[omPayload]과 고객 제보 회신 모양[rpPayload — 접수번호 형식 확인]만 읽음 — v169 원고 직접 싣기 · v172 회신) · 누르면 내 비서 열기', /addEventListener\('push'/.test(swSrc) && /addEventListener\('notificationclick'/.test(swSrc) && (swSrc.match(/e\.data\.(json|text)/g) || []).length === 2 && /function rpPayload[\s\S]{0,200}j\.t !== 'rp' \|\| !\/\^r\[a-f0-9\]\{14\}\$\//.test(swSrc) && /const j = e && e\.data \? e\.data\.json\(\) : null;/.test(swSrc) && /A\.pushText\(msgs\)/.test(swSrc) && /openWindow\(href\)/.test(swSrc) && !/JDJ_AGENTS|script\.google/.test(swSrc));
check('알림 문장: 차단이면 숫자 없음 · 아니면 가장 중요한 한 줄 + 나머지 개수', (() => { const h = A.pushText(H.filter(m => m.kind === 'hold')), n = A.pushText(P2); return !/\d/.test(h.body) && /자료를 확인하고 있어요/.test(h.body) && /시험숲마을 84㎡대 신고가 9억 8,000만 원.* 외 2가지/.test(n.body) && /집예보 비서 · 오늘 소식 3가지/.test(n.title); })());
check('열쇠 만들기 화면: 브라우저 안에서만(서버로 보내지 않음) · 검색 제외 · 어디에도 링크 없음', (() => { const k = read('tools/push-keys.html'); return /noindex/.test(k) && !/fetch\(|XMLHttpRequest|sendBeacon|<form/.test(k) && /generateKey/.test(k); })());

/* ---------- ⑥ 서버 v85(알림 신청 보관·180일 정리) ---------- */
const gsSrc = read('tools/agent-backend.gs');
check('서버: 파일 맨 위 v85 변경 요약', gsSrc.indexOf('v85 변경 요약') > 0 && gsSrc.indexOf('v85 변경 요약') < gsSrc.indexOf('v84 변경 요약'));
check('서버: 알림신청 칸은 정해진 것뿐(기기번호·알림주소·아침·지역·만든날·마지막도착·마지막열림 + v169 키(기기 공개 키)·대표(운영자 계정 표시)·계정(되돌릴 수 없는 표식 — 대표 12/29 21:22))', /PUSHH = \['기기번호', '알림주소', '아침', '지역', '만든날', '마지막도착', '마지막열림', '키', '대표', '계정'\]/.test(gsSrc) && /const PUSH_OPEN = true;/.test(gsSrc) && /PUSH_KEEP_DAYS = 180/.test(gsSrc));
check('서버: 180일 정리는 알림신청 시트만(다른 시트를 지우지 않음)', (() => { const b = gsSrc.slice(gsSrc.indexOf('function pushPrune'), gsSrc.indexOf('function pushPrune') + 1200); return /getSheetByName\(SH_PUSH\)/.test(b) && !/getSheetByName\((?!SH_PUSH)/.test(b) && !/deleteSheet|clear\(/.test(b); })());
const GS = require('./gs-harness')({ now: '2026-12-04T09:00:00+09:00' });
GS.props.PUSH_TOKEN = 'T'.repeat(32);
const EP = 'https://fcm.googleapis.com/fcm/send/abc123';
const r1 = GS.post({ action: 'pushSub', e: EP, m: 1, g: [], pv: 0 });
check('서버: 전체 공개(대표 12/29 10:28) — 초대 없이 신청 받음', r1.ok === true && GS.sheets['알림신청'].rows.length === 2);
const r2 = GS.post({ action: 'pushSub', e: EP, m: 1, g: ['99110', 'x', '11680', '11650', '11710'], pv: 1, apt: '시험숲마을', name: '홍길동' });
const prow = GS.sheets['알림신청'].rows[1];
check('서버: 미리 보기 신청 → 기기 번호만 돌려줌 · 저장 칸 10개(키·대표·계정은 비어 있음) · 이름·단지 등 다른 값 저장 안 함 · 코드 최대 3개', r2.ok && /^[0-9a-f]{32}$/.test(r2.id) && prow.length === 10 && prow[7] === '' && prow[8] === '' && prow[9] === '' && !/시험숲마을|홍길동/.test(JSON.stringify(GS.sheets)) && prow[3] === '99110,11680,11650', prow);
check('서버: 푸시 중계 주소가 아니면 거절', GS.post({ action: 'pushSub', e: 'https://evil.example/x', pv: 1 }).ok === false);
check('서버: 목록 읽기는 비밀 토큰이 맞아야(GitHub Actions 전용)', GS.post({ action: 'pushList', tok: 'wrong', mode: 'm' }).ok === false && (() => { const L = GS.post({ action: 'pushList', tok: 'T'.repeat(32), mode: 'm' }); return L.ok && L.total === 1 && L.items[0].e === EP && Object.keys(L.items[0]).sort().join() === 'e,id'; })());
check('서버: 중요 알림 목록은 코드가 겹치는 기기만', GS.post({ action: 'pushList', tok: 'T'.repeat(32), mode: 'u', g: ['11650'] }).total === 1 && GS.post({ action: 'pushList', tok: 'T'.repeat(32), mode: 'u', g: ['26110'] }).total === 0);
GS.post({ action: 'pushDone', tok: 'T'.repeat(32), ok: [r2.id], gone: [] });
check('서버: 도착 보고 → 마지막 도착일', GS.sheets['알림신청'].rows[1][5] === '2026-12-04');
GS.sheets['알림신청'].rows.push(['k' + 'f'.repeat(32), 'https://fcm.googleapis.com/old', 1, '', '2026-05-01', '2026-05-20', '2026-06-01']);
GS.sheets['알림신청'].rows.push(['k' + 'e'.repeat(32), 'https://fcm.googleapis.com/open', 1, '', '2026-01-01', '', '2026-11-30']);
GS.sheets['관심단지'] = { rows: [['x']], getLastRow: () => 1 };
delete GS.props.PUSH_PRUNE;
const del = GS.ctx.pushPrune();
check('서버: 180일 정리 — 도착·열림 모두 180일 넘은 신청만 지움(최근 열림 있으면 유지) · 다른 시트 그대로', del === 1 && GS.sheets['알림신청'].rows.length === 3 && GS.sheets['알림신청'].rows.some(r => /open$/.test(r[1])) && GS.sheets['관심단지'].rows.length === 1);
check('서버: 만료(410) 보고는 바로 삭제 · [알림 끄기]도 바로 삭제', (() => { GS.post({ action: 'pushDone', tok: 'T'.repeat(32), ok: [], gone: ['e'.repeat(32)] }); const a = GS.sheets['알림신청'].rows.length === 2; GS.post({ action: 'pushUnsub', e: EP }); return a && GS.sheets['알림신청'].rows.length === 1; })());
check('#196 서버: 대표 기기 줄이 지워지면 발송 기록 device:gone(다른 기기 줄은 기록 안 함)', (() => { const r = GS.post({ action: 'pushSub', e: EP + 'owner', m: 1, pv: 1 }); GS.props.PUSH_TEST_ENABLED = '1'; GS.props.PUSH_TEST_DEVICE_ID = r.id; delete GS.props.OWNER_SEND_LOG; GS.post({ action: 'pushDone', tok: 'T'.repeat(32), ok: [], gone: ['f'.repeat(32)] }); const quiet = !GS.props.OWNER_SEND_LOG; GS.post({ action: 'pushDone', tok: 'T'.repeat(32), ok: [], gone: [r.id] }); const L = JSON.parse(GS.props.OWNER_SEND_LOG || '[]'); delete GS.props.PUSH_TEST_ENABLED; delete GS.props.PUSH_TEST_DEVICE_ID; delete GS.props.OWNER_SEND_LOG; return quiet && L.length === 1 && /^device:gone/.test(L[0].result) && !/fcm|http/.test(L[0].result); })());
check('서버: 열림 표시는 기기 번호만으로', (() => { const r = GS.post({ action: 'pushSub', e: EP, m: 1, pv: 1 }); GS.now = Date.parse('2026-12-06T09:00:00+09:00'); GS.post({ action: 'pushOpen', id: r.id }); return GS.sheets['알림신청'].rows[1][6] === '2026-12-06'; })());
check('서버: 공개 열쇠 조회(pushKey)는 스크립트 속성 값만 돌려줌', (() => { GS.props.VAPID_PUBLIC_KEY = 'BAbc_-12'; return JSON.parse(GS.get({ action: 'pushKey' }).s).key === 'BAbc_-12'; })());


/* ---------- ⑦ 3단계(대표 실사용 2026-12-04 저녁): 하나의 대화창 · 대화가 남아 있음 · 알림 → 그 메시지 · 맞춤 소식 한 버튼 · [챙겨 줘] · 세금 되묻기 ---------- */
const TH = require('../assets/asst-thread.js');
const thSrc = read('assets/asst-thread.js');
{
  const L = mkLs(), t0 = NOW;
  const o = TH.load(L, t0);
  o.log.push({ who: 'me', t: '은마 언제 팔까', id: 'c1', at: t0 }, { who: 'bot', card: { head: '조건에 따라 달라요' }, id: 'c2', at: t0 + 1 }, { who: 'bot', am: { kind: 'hi', head: '신고가' }, id: 'p:x', at: t0 + 2 });
  o.meta.offer = '2026-12-04';
  check('대화 줄: 저장 → 다시 열기(새로고침)에 그대로 복원(순서·카드·비서 메시지)', TH.save(L, o, t0) && (() => { const r = TH.load(L, t0 + 1000); return r.log.map(m => m.id).join() === 'c1,c2,p:x' && r.log[1].card.head === '조건에 따라 달라요' && r.meta.offer === '2026-12-04'; })());
  check('대화 줄: 다음 날 열어도 남아 있음(하루 뒤 그대로)', TH.load(L, t0 + 864e5).log.length === 3);
  check('대화 줄: 180일 지나면 그 줄만 지움', (() => { const r = TH.trim([{ id: 'a', at: t0 - 181 * 864e5 }, { id: 'b', at: t0 - 179 * 864e5 }], t0); return r.map(m => m.id).join() === 'b'; })());
  check('대화 줄: 최근 500개 상한(오래된 것부터 지움)', (() => { const big = []; for (let i = 0; i < 620; i++) big.push({ id: 'm' + i, at: t0 - 620 + i }); const r = TH.trim(big, t0); return r.length === 500 && r[0].id === 'm120' && r[499].id === 'm619'; })());
  check('대화 줄: 같은 id 는 하나 · 입력 중 표시(…)는 저장 안 함', TH.trim([{ id: 'a', at: t0 }, { id: 'a', at: t0 + 1 }, { who: 'bot', t: '…', typing: 1, at: t0 }], t0).length === 1);
  check('대화 줄: [대화 지우기] = 대화만 지움(맞춤 소식 동의·내 일정은 다른 저장소)', TH.clear(L, true) && TH.load(L).log.length === 0 && TH.load(L).meta.offer === '2026-12-04' && TH.KEY === 'jdj_asst_thread' && TH.KEY !== MEMC.KEY && TH.KEY !== A.KEYS.plans);
  check('대화 줄: 깨진 값이면 빈 대화(멈추지 않음)', TH.parse('{x', t0).log.length === 0 && TH.parse(null).log.length === 0);
  check('대화 줄: 저장 공간이 모자라면 오래된 절반을 덜어 내고 다시 저장', (() => { const m = {}; const lim = { getItem: k => m[k] || null, setItem: (k, v) => { if (String(v).length > 4000) throw new Error('quota'); m[k] = v; } }; const big = []; for (let i = 0; i < 100; i++) big.push({ id: 'q' + i, t: 'x'.repeat(60), at: t0 + i }); return TH.save(lim, { log: big }, t0 + 200) && TH.load(lim, t0 + 200).log.length < 100 && TH.load(lim, t0 + 200).log.slice(-1)[0].id === 'q99'; })());
  check('대화 줄: 저장이 막혀도 멈추지 않음(false)', TH.save(null, { log: [] }) === false && TH.save(bad, { log: [] }) === false);
  check('대화 줄 파일: 서버로 보내는 코드 없음', !/fetch\(|XMLHttpRequest|sendBeacon|method\s*:/.test(thSrc));
  const msgs = [{ id: 'tr-1', kind: 'hi', head: 'A 신고가' }, { id: 'fail-99110', kind: 'fail', head: '자료 없음' }, { id: 'off-1', kind: 'rone', head: '주간' }, { id: 'off-2', kind: 'policy', head: '발표' }, { id: 'off-3', kind: 'rate', head: '금리' }];
  const key = m => A.msgKey(m, '2026-12-04');
  const r1 = TH.mergeMsgs([], msgs, key, t0, 3);
  check('비서 메시지 → 대화 줄: 새 것 3개 + 나머지는 \'소식 n개 더\' 한 줄', r1.length === 4 && r1[3].more.length === 2 && r1[0].id === 'p:tr-1');
  check('비서 메시지 → 대화 줄: 이미 넣은 것은 다시 넣지 않음(더 보기 안의 것 포함)', TH.mergeMsgs(r1, msgs, key, t0 + 5, 3).length === 0);
  check('비서 메시지 열쇠: 자료 없음·확인 중·오늘의 한 줄은 날마다 한 번, 거래·발표는 한 번', A.msgKey({ id: 'fail-1', kind: 'fail' }, '2026-12-04') === 'p:fail-1@2026-12-04' && A.msgKey({ id: 'tr-1', kind: 'hi' }, '2026-12-04') === 'p:tr-1');
  check('알림 주소 #m=<id> 읽기', TH.hashId('#m=' + encodeURIComponent('p:tr-1|가')) === 'p:tr-1|가' && TH.hashId('#x=1') === '' && TH.hashId('') === '');
}
/* 알림 누르면 그 메시지로 */
check('서비스 워커: 알림 메시지를 이 기기 대화 줄용(inbox)에 남김 · 알림 주소에 #m=메시지 id', /asstKeep\(\{ id: p\.id/.test(swSrc) && /kv\.put\(a\.slice\(-20\), 'inbox'\)/.test(swSrc) && /'#m=' \+ encodeURIComponent\(id\)/.test(swSrc) && /p\.id = A\.msgKey\(m, today\)/.test(swSrc));
check('서비스 워커: 공개 전에는 미리 보기 주소(?preview=assistant)로 · 공개 뒤에는 assistant/', /ASST_URL \+ \(pv \? '\?preview=assistant' : ''\)/.test(swSrc) && /pv: pv \? 1 : 0/.test(amemSrc));
check('서비스 워커: 이미 열린 내 비서 창도 진짜로 새로 불러옴(n=시각 — 주소 끝 #m 만 바꾸면 예전 판이 그대로 남음, 대표 12/7 14:01) · 안 되면 새 창 · 마지막에만 메시지', /searchParams\.set\('n'/.test(swSrc) && /path\(x\.url\) === path\(href\)/.test(swSrc) && /c\.navigate\(href\)/.test(swSrc) && /openWindow\(href\)/.test(swSrc) && /postMessage\(\{ t: 'jdj-asst-open', m:/.test(swSrc));
check('화면: #m(알림)으로 열면 오늘 날짜부터(대표 12/19 08:14 — 예전 12/11 맨 아래 규칙 바꿈) · 답 메시지는 goMsg 로 옮기고 잠깐 강조 · 알림 메시지는 대화 줄에 남김', /function goMsg\(id\)/.test(page) && /classList\.add\('flash'\)/.test(page) && /goneTo = id;\s*if \(!typing\(\)\) pushView\(id\)/.test(page) && /function pushView\(id\)/.test(page) && /TH\.inboxTake\(\)/.test(page) && /addEventListener\('message'/.test(page) && /data-mid=/.test(gjs));
check('화면: 시험 알림도 대화 줄에 메시지를 남기고 그 메시지 주소로', /'#m=' \+ encodeURIComponent\(id\)/.test(page) && /PUSH\.test\(p\.title, p\.body, url\)/.test(page) && /data: \{ u: url \|\|/.test(apSrc));
/* 하나의 대화창 */
check('하나의 대화창: 비서 메시지·질문·답이 같은 대화 줄(store·render·날짜 구분선) · 옆 창 아님', /days: true, store: store, render: render/.test(page) && /CHAT\.push\(rows(, true)?\)/.test(page) && /class="gday"/.test(gjs) && !/pre: pre/.test(page));
check('길잡이 다른 화면은 그대로(옵션 없으면 기록 키 jdj_guide_chat·[처음부터]·[양식으로 보기])', /CK = 'jdj_guide_chat'/.test(gjs) && /o\.noTools \? '' : '<a href="#" data-form="1">양식으로 보기<\/a><button type="button" data-reset="1">처음부터<\/button>'/.test(gjs));
/* 금지 단어 */
{
  const vis = page.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const BAN = /기억|깨우기|시·군·구 코드|전체 지우기|관심 바꾸기|양식으로 보기|처음부터/;
  check('화면 어디에도 \'기억\'(비서가 기억하는 것·기억한 상황 요약 제외)·\'깨우기 신호\'·\'시·군·구 코드\'·\'전체 지우기\' 같은 말 없음(내 비서 화면·비서 문구)', !BAN.test(vis.replace(/비서가 기억(하는|한)/g, '')) && !BAN.test(core.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/^\s*\*.*$/gm, '')), (vis.match(BAN) || [])[0]);
  check('맞춤 소식: 버튼 하나로(예전 기억 켜기·아침 알림 받기 버튼 없음) · 상태 \'받는 중 / 꺼져 있어요\'', !/id="memOn"|id="memOff"|아침 알림 받기/.test(page) && /맞춤 소식: 받는 중/.test(page) && /맞춤 소식: 꺼져 있어요/.test(page));
  const fn = page.slice(page.indexOf('function subOn()'), page.indexOf('function subOff()'));
  check('맞춤 소식 받기 한 번 = ① 찾아본 단지·지역 챙겨 두기 동의 ② 휴대폰 알림 허용 요청', /MEM\.allow\(LSO, TODAY\)/.test(fn) && /pushSub\(\)/.test(fn) && /PUSH\.subscribe\(/.test(page));
  check('맞춤 소식 설명 문구 · 중요 알림은 구 단위만 알림 서버에', /내가 찾아본 단지·지역에 새 소식이 생기면 먼저 알려 드려요\. 지금 쓰는 기기 안에만 저장돼서 휴대폰과 PC에 따로 남아요/.test(page) && /관심 지역\(구 단위\)을 알림 서버에 알려 줘요/.test(page));
  check('물어보기 먼저: 첫 화면에 관심 고르기 안내 없음 · 맞춤 소식은 첫 쓸모 있는 답 뒤 대화 속 한 번(meta.offer)', !/관심 고르기/.test(vis) && /if \(consent\(\) === '' && !TS\.meta\.offer(\)| && !cards\.some\(function \(m\) \{ return m\.rk \|\| m\.sid === 'rank'; \}\)\))/.test(page) && /이 단지 소식, 앞으로 먼저 알려 드릴까요\?/.test(page));
}
/* [챙겨 줘] */
{
  const card = { head: '2031년 6월 4일부터 팔면 오늘보다 세금이 1억 원 줄어요', due: [{ d: '2031-06-04', t: '세금이 줄어드는 날' }], nums: [{ k: '세금이 가장 적은 날(5년 안)', v: '2031년 6월 4일' }, { k: '보유 2년 차는 날', v: '2019년 6월 30일' }, { k: '거주 2년 차는 날', v: '2027년 3월 2일' }] };
  const due = A.dueFrom(card, '2026-12-04');
  check('[챙겨 줘]: 답 카드의 날짜(세금 줄어드는 날·거주 2년 되는 날)를 찾음 · 지난 날은 뺌 · 최대 2개', due.length === 2 && due[0].d === '2031-06-04' && due[0].k === 'tax' && due[1].d === '2027-03-02' && due.every(d => d.d > '2026-12-04'), due);
  check('[챙겨 줘]: 전세 만기 카드 → 전세 만기 종류', A.dueFrom({ head: '2027년 2월 28일 만기 — 재계약 뜻은 2026년 12월 28일까지 알려요', nums: [{ k: '전세 만기', v: '2027년 2월 28일' }] }, '2026-12-04')[0].k === 'jeonse');
  check('[챙겨 줘]: 날짜 없는 카드는 없음', A.dueFrom({ head: '대출 6억 원', nums: [{ k: '최대 대출', v: '6억 원' }] }, '2026-12-04').length === 0);
  const pl = A.addPlan([], { d: due[0].d, k: due[0].k, t: due[0].t }, NOW).list;
  check('[챙겨 줘] → 내 일정에 저장(날 이름 그대로)', pl.length === 1 && pl[0].t === '세금이 줄어드는 날' && pl[0].k === 'tax');
  const at = n => { const d = new Date(Date.parse('2031-06-04T00:00:00Z') - n * 864e5).toISOString().slice(0, 10); return A.proactive({ today: d, plans: pl, briefs: {} }).filter(m => m.kind === 'plan'); };
  check('[챙겨 줘] → 한 달 전·일주일 전·하루 전·당일에 먼저 메시지', [30, 7, 1, 0].every(n => at(n).length === 1 && /세금이 줄어드는 날/.test(at(n)[0].head)) && [29, 8, 2, 31].every(n => at(n).length === 0) && /한 달 뒤/.test(at(30)[0].head) && /D-30/.test(at(30)[0].head));
  check('[챙겨 줘] → 알림 문장(첫 메시지)에도 · 알림용 한 벌에 날 이름·id 포함', A.pushText(at(7)).body.indexOf('세금이 줄어드는 날') >= 0 && MEMC.snap({}, {}, pl, [], 0).plans[0].t === '세금이 줄어드는 날' && MEMC.snap({}, {}, pl, [], 0).plans[0].id === pl[0].id);
  check('화면: 답에 날짜가 있으면 \'이 날 알려 드릴까요? [챙겨 줘]\' · 누르면 addPlan', /이 날 알려 드릴까요\?/.test(page) && />챙겨 줘</.test(page) && /A\.addPlan\(plans, \{ d: cm\.care\.d, k: cm\.care\.k, t: cm\.care\.t/.test(page) && /A\.dueFrom\(m\.card, TODAY\)/.test(page));
  check('대화에 나온 단지·지역은 맞춤 소식 받는 중이면 챙길 목록에(길잡이가 JDJ_AMEM.add — 동의 없으면 적지 않음)', /AM\.add\('area', \{ g: a\.region\.code/.test(gjs) && /root\.JDJ_AMEM\.add\('search', \{ code: d\.code/.test(gjs));
  /* 관심 지역 0곳이어도 챙긴 단지·지역으로 아침 메시지 */
  const S1 = F.areas['99110'];
  const pm = A.proactive({ today: S1.date, briefs: { '99110': S1 }, prefs: { areas: [] }, mem: { danji: [], areas: ['99110'], cmps: [], qs: [] } });
  check('관심 지역을 안 골라도 챙겨 둔 지역으로 아침 메시지가 만들어짐', pm.length >= 1 && A.pushText(pm).m !== null, pm.map(m => m.kind));
}
/* 세금 되묻기(길잡이 — 대표 '은마 20억 2017-06 → 40억 언제 팔까') */
{
  const GC = require('../assets/guide-core.js'), TX = require('../tax/tax-engine.js'), ADJ = require('../tax/adjusted-areas.js');
  const SCJ = JSON.parse(read('assets/guide/scenarios.json')), LEX = JSON.parse(read('assets/guide/lexicon.json'));
  const D = { sc: SCJ.sc, lex: LEX, q: SCJ.q, narrow: SCJ.narrow };
  const CTX = { today: '2026-12-04', sgg: [{ code: '11680', name: '강남구', sido: '서울특별시', short: '서울' }, { code: '11710', name: '송파구', sido: '서울특별시', short: '서울' }] };
  const E = { T: TX, ADJ, today: '2026-12-04' };
  const run = (first, answers) => {
    let st = GC.chatStart(first, D, CTX, { m: {}, from: {} }); const asked = [], shown = [];
    const step = () => { const sc = D.sc.find(x => x.id === st.id), a = Object.assign({}, st.a); if (a.adj === '?') a.adj = null; const Q = GC.quick(sc, a, E), nx = GC.chatNext(st, D, Q); if (Q && Q.card && !(nx && nx.must)) shown.push(Q.card); st.asked = nx ? { key: nx.key } : null; if (nx) asked.push(nx.key + (nx.must ? '!' : '')); return nx; };
    step(); for (const v of answers) { GC.chatAnswer(st, Array.isArray(v) ? '' : v, D, CTX, Array.isArray(v) ? v[0] : undefined); step(); }
    return { st, asked, shown, last: shown[shown.length - 1] };
  };
  const Q0 = '은마 20억에 2017년 6월에 샀는데 40억 되면 언제 팔까 강남구';
  const c0 = run(Q0, []);
  check('세금 되묻기: 산 값·팔 값·산 날이 문장에 다 있어도 주택 수부터 먼저 물음(카드는 아직 안 보여 줌)', c0.st.a.acqp === 200000 && c0.st.a.salep === 400000 && /^2017-06-/.test(c0.st.a.acq) && c0.asked[0] === 'hh!' && c0.shown.length === 0, c0);
  const c1 = run(Q0, [['1'], ['acq']]);
  check('세금 되묻기: 주택 수 → 실제로 산 기간 순서로 묻고 끝나면 카드', c1.asked.join() === 'hh!,rs!' && c1.shown.length === 1 && !c1.st.asked);
  const c2 = run(Q0, [['?'], ['?']]);
  check('세금 되묻기: 모르면 \'조건별로 이렇게 달라요\' 세 갈래(1주택·쭉 살았음 / 1주택·안 살았음 / 2주택)', c2.last && /조건에 따라/.test(c2.last.head) && c2.last.alt.length === 3 && c2.last.alt[0].t < c2.last.alt[1].t && c2.last.alt[1].t < c2.last.alt[2].t, c2.last && c2.last.alt);
  check('세금 되묻기: 갈래 숫자는 같은 엔진(calcCGT)으로 — 1주택 안 살았음 4억 7,011만 원(대표 12/24 10:50 필요경비 추정 반영 — 예전 0원 기준 4억 9,449만 원)', c2.last && c2.last.alt[1].v === '4억 7,011만 원', c2.last && c2.last.alt[1]);
  const c3 = run('은마 20억에 2017년 6월에 샀는데 40억 되면 언제 팔까 강남구 집은 이거 하나고 안 살았어요', []);
  check('세금 되묻기: 문장에 \'1주택·안 살았어요\'가 있으면 묻지 않고 바로 계산', c3.st.a.hh === '1' && c3.st.a.rs === 'none' && c3.shown.length === 1 && c3.asked.length === 0, c3.asked);
  const c4 = run(Q0, [['2']]);
  check('세금 되묻기: 2주택이면 실거주는 묻지 않고(비과세·거주공제 없음) 다주택으로 계산', c4.asked.join() === 'hh!' && /2주택/.test(c4.last.note), c4.asked);
  check('세금 되묻기: 답한 말로도(\'산 날부터 쭉 살았어요\'·\'안 살았어요\')', (() => { const c = run(Q0, [['1'], '산 날부터 쭉 살았어요']); return c.st.a.rs === 'acq' && c.shown.length === 1; })());
  check('세금 되묻기: 화면은 되묻는 동안 카드를 숨기고 이유를 먼저 말함', /if \(card && !\(nx && \(?nx\.must(?: \|\| nx\.awaitingDistrict\))?\)\)/.test(gjs) && /세금은 집이 몇 채인지, 실제로 산 기간이 얼마인지에 따라 몇억 원씩 달라져요/.test(gjs));
  /* tax-engine 비과세·장기보유특별공제(보유·거주 구분)를 공개 사례(국세청 「2026 주택과 세금」 — tax/tax-verified.js 의 cgt 쪽수)와 대조 */
  const TV = require('../tax/tax-verified.js'), EOK = 1e8;
  const cg = p => TX.calcCGT(Object.assign({ expenses: 0, residMonths: 0, houses: 1, acqAdj: false, saleAdj: false }, p));
  check('공개 사례 p.207: 1세대1주택 15억(취득 5억) → 12억 넘는 부분만 과세 양도차익 2억', cg({ acqDate: '2020-01-01', acqPrice: 5 * EOK, saleDate: '2026-01-02', salePrice: 15 * EOK }).taxableGain === 200000000 && TV.by.cgt.ntsPages.indexOf(207) >= 0);
  check('공개 사례 p.213 표2: 보유 3년·거주 2년 20% · 보유·거주 5년 40% · 10년 80%', cg({ acqDate: '2023-01-02', acqPrice: 10 * EOK, saleDate: '2026-01-02', salePrice: 15 * EOK, residMonths: 24 }).ltdRate === 0.2 && cg({ acqDate: '2021-01-02', acqPrice: 10 * EOK, saleDate: '2026-01-02', salePrice: 15 * EOK, residMonths: 60 }).ltdRate === 0.4 && cg({ acqDate: '2016-01-02', acqPrice: 10 * EOK, saleDate: '2026-01-02', salePrice: 15 * EOK, residMonths: 120 }).ltdRate === 0.8);
  check('공개 사례 p.189: 다주택·보유 7년 → 표1(보유만) 14% 공제액 6,020만 원', cg({ acqDate: '2019-01-01', acqPrice: 3 * EOK, saleDate: '2026-01-02', salePrice: 8 * EOK, expenses: 7e7, houses: 2 }).ltd === 60200000);
  check('보유·거주 구분: 같은 1주택이라도 안 살았으면 표1(보유만), 2년 넘게 살았으면 표2(보유+거주)', (() => { const a = cg({ acqDate: '2017-06-30', acqPrice: 20 * EOK, saleDate: '2026-12-04', salePrice: 40 * EOK }), b = cg({ acqDate: '2017-06-30', acqPrice: 20 * EOK, saleDate: '2026-12-04', salePrice: 40 * EOK, residMonths: 113 }); return a.ltdTable === 1 && b.ltdTable === 2 && b.total < a.total; })());
  check('길잡이 갈래 숫자 = 엔진 직접 계산(1주택 쭉 살았음 · 필요경비 공용 추정 — 대표 12/24)', (() => { const r = cg({ expenses: Math.round(require('../tax/exp-estimate.js').estimate(200000, c2.st.a.acq).total) * 1e4, acqDate: c2.st.a.acq, acqPrice: 20 * EOK, saleDate: '2026-12-04', salePrice: 40 * EOK, residMonths: Math.floor(GC.diffD(c2.st.a.acq, '2026-12-04') / 30.4375), acqAdj: c2.last && /맞음/.test(c2.last.note), saleAdj: true }); return c2.last.alt[0].t === r.total; })(), c2.last && c2.last.alt[0]);
}

console.log(`assistant-test: ${pass} 통과, ${fail} 실패`);
if (fail) process.exit(1);
