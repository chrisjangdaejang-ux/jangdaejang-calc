/* 말로 묻기·소리로 답하기 시험: node tools/voice-test.js */
const fs = require('fs'), path = require('path');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FAIL', m); } };

// 가짜 브라우저(기기 저장·말 바꾸기·읽기)
const store = {};
const spoken = [];
global.self = global;
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
global.speechSynthesis = { speak: u => spoken.push(u.text), cancel: () => {}, getVoices: () => [{ lang: 'ko-KR', name: 'Google 한국의' }] };
global.SpeechSynthesisUtterance = function (x) { this.text = x; };
const V = require('../assets/voice.js');

t(V.enabled() === false, '기본은 꺼짐(출시 날 VOICE_ENABLED)');
global.JDJ_SITE = { VOICE_ENABLED: true };
t(V.enabled() === true, 'VOICE_ENABLED 로 켜짐');
t(V.canListen() === false, '말→글 기능 없는 브라우저는 마이크를 붙이지 않음');
t(V.attach({ form: {}, input: {}, doc: {} }) === null, '지원 안 하면 attach 없음');

t(V.mode() === 'both', '기본 답 방식 = 소리+글');
V.setMode('text'); t(V.mode() === 'text' && store.jdjVoiceMode === 'text', '글만 선택 기억');
V.setMode('both'); t(V.mode() === 'both', '소리+글로 되돌림');
const saveGet = global.localStorage.getItem, saveSet = global.localStorage.setItem;
global.localStorage.getItem = () => { throw new Error('blocked'); }; global.localStorage.setItem = () => { throw new Error('blocked'); };
V.setMode('text'); t(V.mode() === 'text', '기기 저장이 막혀도 글만 선택 유지');
V.setMode('both'); t(V.mode() === 'both', '기기 저장이 막혀도 되돌림 유지');
global.localStorage.getItem = saveGet; global.localStorage.setItem = saveSet;

// 읽기 좋은 말
const s1 = V.toSpeech(['헬리오시티 84㎡ 최근 시세', '가격 범위 12억~14억', '1년 변화 +3.2%p']);
t(s1.includes('제곱미터') && s1.includes('12억에서 14억') && s1.includes('퍼센트포인트'), '단위·범위·퍼센트포인트 읽기: ' + s1);
t(V.toSpeech('12,300만 원').includes('12300'), '천 단위 쉼표 없애기');
t(!/[›<>]/.test(V.toSpeech('<b>자세히 보기 ›</b>')), '기호·태그 없음');
const long = V.toSpeech(Array(40).fill('아주 긴 설명 문장이에요').join(' '));
t(long.length < 330 && long.endsWith('나머지는 화면 글로 보여 드릴게요.'), '긴 답은 앞부분만 읽고 화면 안내');

// 길잡이 대화 답 → 읽을 문장(내 말·준비 중 표시는 빼고, 카드는 제목+숫자 3개까지)
const said = V.fromChat([
  { who: 'me', t: '전세 만기 2월인데' },
  { who: 'bot', t: '…', typing: 1 },
  { who: 'bot', t: '알겠어요. ‘전세 만기’ 기준으로 바로 계산해 볼게요.' },
  { who: 'bot', t: '', card: { head: '재계약이 유리해 보여요', ex: '집이 1채라고 보고 계산했어요', nums: [{ k: '같은 동 보증금 중간값', v: '4억 1,000만 원' }, { k: '내 보증금', v: '3억 8,000만 원' }, { k: '차이', v: '+3,000만 원' }, { k: '넷째', v: 'x' }] } }
]);
t(said.length === 6 && said[0].startsWith('알겠어요') && said[1] === '재계약이 유리해 보여요' && said[2] === '집이 1채라고 보고 계산했어요' && !said.includes('넷째 x'), '대화 답 읽을 문장: ' + JSON.stringify(said));

// 읽기
t(V.speak('안녕하세요') === true && spoken.pop() === '안녕하세요', '소리로 읽기');
t(V.speak('') === false, '빈 글은 읽지 않음');

// 안내·연결: 개인정보 안내 문구, 화면 연결, 숫자를 지어내지 않음(AI 호출 없음)
t(/저장하지 않아요/.test(V.NOTICE) && /서버를 거칠 수 있어요/.test(V.NOTICE), '목소리 처리 안내 문구');
const src = fs.readFileSync(path.join(__dirname, '..', 'assets', 'voice.js'), 'utf8');
t(!/fetch\(|XMLHttpRequest|sendBeacon|guideAI|api\.anthropic|api\.openai/i.test(src), '음성 모듈은 서버로 아무것도 보내지 않음');
const g = fs.readFileSync(path.join(__dirname, '..', 'assets', 'guide.js'), 'utf8'), a = fs.readFileSync(path.join(__dirname, '..', 'assets', 'ask.js'), 'utf8');
t(/JDJ_VOICE\.attach\(\{ form: el\.querySelector\('form'\), input: inp, from: o\.voiceFrom \|\| 'chat'/.test(g) && /fromChat\(LOG\.slice\(n0\)\)/.test(g), '길잡이 대화창 연결');
t(/JDJ_VOICE\.attach\(\{ form: f, input: q, from/.test(a), '단지 찾기 칸 연결');
for (const f of ['index.html', 'mine/index.html', 'solve/index.html']) {
  const h = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const iv = h.indexOf('voice.js?v=12'), ic = h.indexOf('config.js?v='), ia = Math.min(...['ask.js?v=', 'guide.js?v='].map(k => h.indexOf(k)).filter(i => i >= 0));
  t(iv > ic && iv < ia, f + ': voice.js 는 config 다음, ask/guide 앞');
}
t(/if \(tok !== REQ \|\| doc\.hidden \|\| mode\(\) !== 'both'/.test(src) && /speakFor\(my, say\)/.test(src) && /if \(doc\.hidden\) \{ REQ\+\+; stop\(\)/.test(src), '화면 숨긴 뒤·새 요청 뒤 끝난 답은 읽지 않음(모든 읽기 경로 공통)');
const cfg = fs.readFileSync(path.join(__dirname, '..', 'assets', 'config.js'), 'utf8');
t(/VOICE_ENABLED: (false|true),/.test(cfg), 'config 스위치');

// 대표 12/25 20:12 — 계속 듣기·안드로이드 중복 결과 합치기·자동 전송 없음
t(V.joinFinals(['가평에', '가평에 전원주택', '가평에 전원주택 지을려면']) === '가평에 전원주택 지을려면', '안드로이드 누적 결과 → 한 번만');
t(V.joinFinals(['가평에', '전원주택 지을려면', '얼마 정도 필요해']) === '가평에 전원주택 지을려면 얼마 정도 필요해', '세션 이어 붙이기');
t(V.joinFinals(['전원주택 지을려면', '전원주택 지을려면.']) === '전원주택 지을려면.', '같은 말 반복(문장부호만 다름) → 한 번');
t(/r\.continuous = true/.test(src) && !/r\.continuous = false/.test(src), '계속 듣기(continuous)');
t(!/SILENCE|setTimeout\(\(\) => \{ quiet/.test(src), '쉼으로 끝내지 않음(쉼 타이머 없음)');
t(/if \(!ended && Date\.now\(\) - t0 < MAX_MS/.test(src), '브라우저가 스스로 끝내면 다시 시작');
t(/jv-send/.test(src) && /jv-cancel/.test(src), '듣는 중 [보내기]·[취소]');
t(!/await o\.onVoice\(text\)/.test(src), '들은 직후 자동 전송 없음');
// 아이폰 사파리 흉내: 한 마디마다 스스로 끝나고, 누름 없이 다시 시작하면 service-not-allowed — 들은 말은 버리지 않음
async function safariCase() {
  let n = 0; const keepR = global.SpeechRecognition;
  global.SpeechRecognition = function () { const me = this; this.start = () => { n++; const k = n; setTimeout(() => { if (k === 1) { me.onresult({ results: [Object.assign([{ transcript: '가평에' }], { isFinal: true })] }); setTimeout(() => me.onend(), 5); } else { me.onerror({ error: 'service-not-allowed' }); me.onend(); } }, 5); }; this.stop = () => setTimeout(() => me.onend(), 5); this.abort = () => {}; };
  let got = null, err = null; try { got = await V.listen(() => {}); } catch (e) { err = e.message; }
  global.SpeechRecognition = keepR;
  return { got, err, n };
}
console.log(`voice: ${ok} ok, ${bad} fail`);
(async () => { const r = await safariCase(); t(r.got === '가평에' && r.n === 2, '사파리: 이어 듣기가 막혀도(service-not-allowed) 들은 말은 남김', r); console.log('voice(사파리): ' + (r.got === '가평에' ? 'ok' : 'fail ' + JSON.stringify(r))); if (bad) { console.log('voice(사파리) fail'); process.exit(1); } })();
if (bad) process.exit(1);

/* 음성 2차: 단지 1곳 요약 카드(실거래 사실만, 전망 없음) */
{
  const M = require('../assets/mine-core.js'), A = require('../assets/ask-core.js');
  const months = Array.from({ length: 24 }, (_, i) => { const t = 2024 * 12 + 10 + i; return String(Math.floor(t / 12)) + String(t % 12 + 1).padStart(2, '0'); });   // 2024-11 ~ 2026-10
  const s = months.map((_, i) => 4000 + i * 10);           // 평당가(만원/3.3㎡) 꾸준히 오름
  const cnt = months.map(() => String.fromCharCode(48 + 2)).join('');   // 달마다 2건
  const u = ['11710', '잠실동', '테스트엘스', '84㎡대', 84.8, 48, s, cnt, '19', 1, null, [0, 1, 2].flatMap(i => [5, 15].map(d => [+(months[23 - i] + String(d).padStart(2, '0')), 84.8, 3, Math.round(s[23 - i] * 84.8 / 3.3058 / 100) * 100, 0, 0]))];   // 달마다 2건(지어낸 값)
  const f = A.voiceFacts('테스트엘스', u, months, M);
  t(f && f.head === '테스트엘스 84㎡대', '카드 제목');
  t(f && f.nums[0].k === '최근 시세' && /억/.test(f.nums[0].v), '최근 시세 금액: ' + (f && f.nums[0].v));
  t(f && f.nums.some(n => n.k === '1년 전보다' && /^\+/.test(n.v)), '1년 변화 + 표시');
  t(f && f.nums.some(n => n.k === '최근 1년 거래' && n.v === '24건'), '1년 거래 수');
  t(f && f.say.join(' ').includes('올랐어요') && !/전망|오를 |예상|미래/.test(f.say.join(' ')), '읽을 문장: 지난 사실만, 전망 없음');
  t(A.voiceFacts('x', null, months, M) === null && A.voiceFacts('x', ['a', 'b', 'c', '84㎡대', 84, 0, null, ''], months, M) === null, '자료 없으면 카드 없음(지어내지 않음)');
  const ask = fs.readFileSync(path.join(__dirname, '..', 'assets', 'ask.js'), 'utf8');
  t(/VOICE && r\.segs\.length === 1/.test(ask) && /앞으로의 전망이 아니에요/.test(ask), '말로 물은 단지 1곳은 같은 화면 카드 + 전망 아님 표시');
  t(/submit', \(\) => \{ VOICE = false; \}/.test(ask), '글로 적어 보내면 예전처럼 화면 이동');
  t(/x\[2\] === d\.apt && \(!d\.jibun \|\| String\(x\[8\]\) === String\(d\.jibun\)\)\)/.test(ask) && !/\|\| rows\.find\(x => x\[3\] === band\)/.test(ask), '지번까지 같은 단지 행만(다른 지번으로 대신하지 않음)');
  t(/voiceCard\(picks\[0\], hint, inRun \? RUN : \+\+RUN\)/.test(ask) && !/finish\.inRun/.test(ask), '후보를 다시 고르면 앞 카드 요청 무효화');
  t(/if \(my !== RUN\) return null;/.test(ask), '시세 받는 사이 새로 물었으면 지난 카드로 덮어쓰지 않음');
  t(/VC\.begin\(\); p\.then\(t => VC\.speakFor\(tok, t\)\)/.test(ask), '후보 단추로 고른 뒤 읽기도 음성 제어 규칙(멈추기·숨김·새 요청)');
  console.log(`voice(카드): ${ok} ok, ${bad} fail`);
  if (bad) process.exit(1);
}

/* 개인정보: 첫 사용 안내·동의, 실제 처리와 방침·서버 기간이 같은지(대표 지시 2026-12-02) */
{
  const V2 = require('../assets/voice.js');
  const src = fs.readFileSync(path.join(__dirname, '..', 'assets', 'voice.js'), 'utf8');
  const pol = fs.readFileSync(path.join(__dirname, '..', 'privacy', 'index.html'), 'utf8');
  const gs = fs.readFileSync(path.join(__dirname, '..', 'tools', 'agent-backend.gs'), 'utf8');
  const gd = fs.readFileSync(path.join(__dirname, '..', 'assets', 'guide.js'), 'utf8');
  const items = V2.consentItems(false).map(x => x.join(' ')).join(' '), itemsAi = V2.consentItems(true).map(x => x.join(' ')).join(' ');
  t(/if \(!consented\(extAI\(o\.from\)\)\) \{ showConsent\(\); return; \}/.test(src), '동의 전에는 마이크가 듣지 않음(안내 먼저)');
  t(/동의하지 않아도 글로 적어/.test(src) && /data-ok="0">다음에/.test(src), '동의 안 해도 글로 이용 가능 + [다음에]');
  t(/목소리를 받지도 저장하지도 않아요/.test(items) && /90일/.test(items) && /30일/.test(items), '안내: 음성 미저장·질문 90일·대화 30일');
  t(!/OpenAI|Anthropic/.test(items) && /OpenAI, L\.L\.C\., 미국/.test(itemsAi) && !/Anthropic/.test(itemsAi) && /중계 서버/.test(itemsAi) && !/첨부에서 읽은 글/.test(itemsAi) && /사진·PDF 첨부는 이 기기 안에서만 읽고 외부 AI로 보내지 않아요/.test(itemsAi) && /계산 도구 결과/.test(itemsAi), '외부 AI 전송 안내는 실제 경로(내 비서)일 때만 — OpenAI·중계 서버·전달 항목(12/25 처리방침 #asstai 표현), 예전 Anthropic 문구 없음');
  t(!/음성과 질문을 받거나 저장하지 않습니다/.test(pol), '방침에 실제와 다른 문장(질문 미저장) 없음');
  t(/id="voice" data-voice-only hidden/.test(pol) && /S\.VOICE_ENABLED===true/.test(pol), '방침 음성 항목: 기능 켜는 날 보임');
  t(/id="qtext"/.test(pol) && /알아듣지 못한 질문 글: 받은 날부터 90일/.test(pol) && /기기\(브라우저 저장소\)에만 저장합니다\. 대화 한 줄마다 적은 날부터 30일/.test(pol), '방침: 질문 글 90일·대화 기록 기기 30일');
  t(/const TEXT_KEEP_DAYS = 90;/.test(gs) && /function logMiss\(rows\) \{\n  if \(!rows\.length\) return;\n  try \{ textLogPrune\(\); \}/.test(gs) && /textLogPrune\(\); \} catch \(e\) \{\}   \/\/ v82/.test(gs), '서버: 검색실패·길잡이미매칭 90일 지난 줄 삭제(방침과 같은 기간)');
  t(/else if \(sv\) ls\.del\(CKx\)/.test(gd), '30일 지난 대화 기록은 기기에서 지움');
  t(/const fresh = \(list, now\) => \(list \|\| \[\]\)\.filter\(m => m && \(m\.at \|\| 0\) >= now - KEEP\)/.test(gd) && /LOG = fresh\(LOG, now\)/.test(gd) && /sv0\.log\.length !== LOG\.length\) save\(\)/.test(gd), '대화 기록은 줄마다 30일(계속 대화해도 오래된 줄 지움)');
  t(/function briefWatch\(\) \{\n  try \{ textLogPrune\(\); \}/.test(gs), '질문 글 90일 삭제는 새 질문이 없어도 매일(감시 트리거)');
  { const keep = global.JDJ_SITE; global.JDJ_SITE = { AI_ENABLED: false, LLM_PUBLIC: true, ASSISTANT_LLM: 'server' };
    t(V2.extAI('home2') && V2.extAI('asst') && !V2.extAI('chat') && !V2.extAI('ask'), '고지 선택은 실제 경로: 홈·내 비서 + LLM_PUBLIC·ASSISTANT_LLM 켜짐 → 외부 AI 안내(AI_ENABLED 꺼져 있어도)');
    global.JDJ_SITE = { LLM_PUBLIC: false, ASSISTANT_LLM: 'server' }; t(!V2.extAI('asst'), '외부 AI 꺼짐이면 외부 안내 없음');
    global.JDJ_SITE = keep; }
  /* 12/25 #654 전수 점검: 동의 판 2026-12-25 · 안내 종류별 기억(길잡이 동의는 홈·내 비서 외부 AI 안내를 덮지 않음, 외부 AI 동의는 둘 다 덮음) · 한 번 동의하면 다시 묻지 않음 */
  { const k = 'jdjVoiceOk', keep = store[k];
    store[k] = '2026-12-02'; t(!V2.consented(false) && !V2.consented(true), '예전 판(12/02) 동의 → 새 안내를 한 번 다시 보여 줌');
    store[k] = '2026-12-25'; t(V2.consented(false) && !V2.consented(true), '길잡이(기기 안 계산) 안내 동의 → 홈·내 비서 외부 AI 안내는 한 번 더');
    store[k] = '2026-12-25|ext'; t(V2.consented(false) && V2.consented(true), '외부 AI 안내 동의 → 모든 화면에서 다시 묻지 않음');
    if (keep === undefined) delete store[k]; else store[k] = keep; }
  t(V2.CONSENT_VER === '2026-12-25', '동의 판 2026-12-25');
  t(!/AI_ENABLED/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), '음성 고지가 예전 길잡이 스위치(AI_ENABLED)를 보지 않음');
  t(/privacy\/\$\{ext \? '#asstai' : '#voice'\}/.test(src), '처리방침 링크: 외부 AI 안내면 #asstai');
  t(/바로 앞 대화 몇 줄/.test(itemsAi) && /금액/.test(itemsAi) && /금액\(예: 현금 3억\) 같은 값은 가리지 않고/.test(pol), 'AI 전송: 앞 대화·문장 속 금액 포함을 안내·방침에 명시');
  t(/ko\.find\(v => v\.localService\)/.test(src), '읽기 목소리는 기기 안 목소리 먼저');
  /* 90일 지우기 동작(G-24 지적 1·2): 중간에 날짜 아닌 줄이 있어도 뒤의 오래된 줄까지 · 실패하면 같은 날 다시 */
  {
    const E = require('./gs-harness')({ now: '2026-12-03T10:00:00+09:00', cache: true }), D = d => new Date(Date.parse(d));
    const sh = E.sheets['검색실패'] = (E.ctx.SpreadsheetApp.getActive().insertSheet('검색실패'));
    sh.rows.push(['시각', '검색어', '화면'], [D('2026-08-01T00:00:00+09:00'), 'a', ''], ['이상한 줄', 'b', ''], [D('2026-08-20T00:00:00+09:00'), 'c', ''], ['2026-08-25 10:00', 'd', ''], [D('2026-11-30T00:00:00+09:00'), 'e', '']);
    const n = E.ctx.textLogPrune();
    t(n === 3 && sh.rows.map(r => r[1]).join('') === '검색어be', `90일 지난 줄 모두 지움(날짜 아닌 줄 뒤도) — ${n}줄, 남은 ${sh.rows.map(r => r[1]).join(',')}`);
    t(E.ctx.textLogPrune() === 0, '같은 날 두 번째는 건너뜀(하루 한 번)');
    const E2 = require('./gs-harness')({ now: '2026-12-03T10:00:00+09:00', cache: true });
    const s2 = E2.ctx.SpreadsheetApp.getActive().insertSheet('검색실패'); s2.rows.push(['시각', '검색어', '화면'], [D('2026-08-01T00:00:00+09:00'), 'a', '']);
    const real = s2.deleteRows; s2.deleteRows = () => { throw new Error('일시 오류'); };
    let threw = false; try { E2.ctx.textLogPrune(); } catch (e) { threw = true; }
    s2.deleteRows = real;
    t(threw && E2.ctx.textLogPrune() === 1, '지우다 실패하면 하루 표시를 남기지 않아 같은 날 다시 지움');
    t(!E2.held, '지운 뒤 잠금을 풂');
    /* 다른 실행이 잠금을 쥐고 있으면 이번엔 건너뛰고(표시 안 적음) 풀린 뒤 다시 — 겹친 두 실행이 같은 줄 번호로 지워 최근 줄을 지우는 일 없음(Codex 지적) */
    const E3 = require('./gs-harness')({ now: '2026-12-03T10:00:00+09:00', cache: true });
    const s3 = E3.ctx.SpreadsheetApp.getActive().insertSheet('검색실패'); s3.rows.push(['시각', '검색어', '화면'], [D('2026-08-01T00:00:00+09:00'), 'a', ''], [D('2026-11-30T00:00:00+09:00'), 'e', '']);
    E3.lockBusy = true;
    t(E3.ctx.textLogPrune() === 0 && s3.rows.length === 3, '잠금을 못 얻으면 지우지 않음');
    E3.lockBusy = false;
    t(E3.ctx.textLogPrune() === 1 && s3.rows.map(r => r[1]).join('') === '검색어e', '잠금이 풀리면 같은 날 다시 지움(최근 줄은 남음)');
    E3.held = true;   // 이미 잠금을 쥔 실행(withLock 안)에서 불러도 진행하고 잠금을 풀지 않음
    s3.rows.push([D('2026-08-02T00:00:00+09:00'), 'z', '']); E3.ctx.CacheService.getScriptCache().remove('tlp20261203');
    t(E3.ctx.textLogPrune() === 1 && E3.held === true, '잠금 안에서 불러도 바깥 잠금을 풀지 않음');
  }
  console.log(`voice(개인정보): ${ok} ok, ${bad} fail`);
  if (bad) process.exit(1);
}
