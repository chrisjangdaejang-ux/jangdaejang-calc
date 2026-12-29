/* 내 비서 일반 공개 시험(대표 2026-12-09 09:47 '다른 사람들도 내 비서 사용할 수 있게' · 09:54 '실제 사용하는 것처럼')
   ① 공개 스위치: ASSISTANT_ENABLED=true · 하단 탭 ASSIST_LIVE 일치 · HOME2_ENABLED 등 다른 공개 스위치 그대로 · LLM_PUBLIC·PUSH_OPEN·ASSISTANT_FB_TEXT=false
   ② 대표 전용 비노출: owner-msg.json 은 미리 보기 기기만 불러옴 · 미리 보기 띠·AI 시험 연결·시험 발송 기기 정보는 preview() 일 때만 · 실제 AI 는 미리 보기 + 시험 코드만
   ③ 첫 화면: 일반 첫인사(대표·호칭 없음) + 시작 질문 4개 + '공공 자료로 답하며 투자 권유가 아니에요' + '기기 안에만 저장'
   ④ 알림: 일반 방문자는 '준비 중'(누를 수 없음)·시험 알림 없음 · 맞춤 소식은 기기 안만
   ⑤ 피드백(assets/asst-fb.js): 보기·가리기·하루 제한·같은 답 두 번 없음·전송 대기·보내기 · 서버 v98 asstFb(가짜 시트) · opsStat 한 줄
   ⑥ 실제 AI 일반 공개 스위치(v98): LLM_PUBLIC 없으면 시험 코드 없는 기기 거절(nocode) · 켜면 일반 방문자 기기당 하루 20회·총액 80% 에서 pubcap · Luna 만
   ⑦ 홈 진입: 홈 첫 화면 [내 비서에게 물어보기](ASSISTANT_ENABLED 또는 미리 보기일 때만)
   실행: node tools/asst-public-test.js </dev/null */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let pass = 0, fail = 0;
const check = (name, ok) => { if (ok) pass++; else { fail++; console.log('✗ ' + name); } };
const cfg = read('assets/config.js'), page = read('assistant/index.html'), home = read('index.html'), tb = read('assets/tabbar.js');

/* ① */
check('① ASSISTANT_ENABLED=true', /\n  ASSISTANT_ENABLED: true,/.test(cfg));
check('① 하단 탭 ASSIST_LIVE=true(설정과 같음)', /var ASSIST_LIVE = true;/.test(tb));
check('① 다른 공개 스위치 그대로(PAID·LEADS·COUNSEL·PROACTIVE false — HOME2 는 대표 승인 12/15 13:16 로 true)', /\n  HOME2_ENABLED: true,/.test(cfg) && ['PAID_OPEN', 'LEADS_ENABLED', 'COUNSEL_ENABLED', 'PROACTIVE_ENABLED', 'AI_ENABLED'].every(k => new RegExp('\\n  ' + k + ': false,').test(cfg)));
check('① LLM_PUBLIC=true(대표 12/12 08:14~08:22 모든 방문자 외부 AI) · PUSH_OPEN·ASSISTANT_FB_TEXT=false(대표 별도 승인 전)', /\n  LLM_PUBLIC: true,/.test(cfg) && /\n  PUSH_OPEN: false,/.test(cfg) && /\n  ASSISTANT_FB_TEXT: false,/.test(cfg));

/* ② */
check('② 원고 조회: 미리 보기 또는 기존 아침 알림 동의 기기의 확인된 발송 기록만', !page.includes("if (!preview() && !fromPush && !pushEntry()) return Promise.resolve([]);") && page.includes("^[a-f0-9]{32}$") && page.includes("j.day === TODAY") && page.includes("var sub = !!(p && p.m && PUSH.state().on && /^[a-f0-9]{32}$/.test(String(p.id || ''))), asks = [];") && page.includes("receiptOnly: true") && page.includes("preview() || receipt.length") && page.includes("if (!receipt.length) { if (receipt.fail || preview()) omRetry(); return false; }") /* 12/14: 대표 기기는 접수 전이어도 다시 확인 */);
check('② v2 원고 표시 조건: 동일한 당일 발송 id·해시, v1은 미리 보기만', page.includes("OMX.active(cfg, TODAY, v2 ? OMX.sentOk(cfg, TODAY, sent) : preview(), lso, sent)") && page.includes("var lso = v2 && OMX.sentOk(cfg, TODAY, sent) && !omHave(cfg.id) ?") /* 12/14: 본 원고 표시가 대화에 없을 때만 다시 펼침 */ && page.includes("if (v2 && h !== cfg.sha256) return false;"));
check('② 미리 보기 띠는 운영자 보기(미리 보기 + ?ops=1)일 때만 — 대표 12/12 08:25', /var OPS = preview\(\) &&/.test(page) && /if \(OPS\) document\.getElementById\('pv'\)\.hidden = false;/.test(page) && !/CFG\.ASSISTANT_ENABLED !== true\) document\.getElementById\('pv'\)/.test(page));
check('② 실제 AI 연결은 미리 보기 + server(HYLIVE) · 일반 공개 스위치(LLM_PUBLIC, 지금 false) · v101 지인 베타 링크 기기(HYBETA — 서버 BETA_OPEN·토큰 + 동의)만 · 그 밖엔 모의(서버 전송 없음)', /var HYLIVE = preview\(\) && CFG\.ASSISTANT_LLM === 'server';/.test(page) && /var HYPUB = !preview\(\) && CFG\.LLM_PUBLIC === true && CFG\.ASSISTANT_LLM === 'server';/.test(page) && /var HYBETA = !preview\(\) && !!betaTok\(\) && CFG\.ASSISTANT_LLM === 'server';/.test(page) && /provider: HYLIVE \|\| HYPUB \|\| HYBETA \? 'server' : 'mock'/.test(page) && /if \(!HYLIVE && !HYPUB && !HYBETA\) return Promise\.resolve\(\{ ok: false, why: 'nocode' \}\)/.test(page) && /code: HYLIVE \? st\.get\(LLM_KEY\) \|\| '' : HYBETA \? betaTok\(\) : ''/.test(page));
check('② 한도 정직 표시: 지금은 기본 답으로 안내해요', /id="aiCap" hidden>지금은 기본 답으로 안내해요</.test(page) && /pubcap\|budget/.test(page));
const GW = require('../assets/llm-gateway.js');
check('② 게이트웨이: 시험 코드도 pub 도 없으면 서버 창구 안 씀(모의)', (() => { const g = GW.create({ on: true, provider: 'server', post: () => { throw new Error('no'); }, dev: 'abcdefghijkl', mockFallback: true }); return g.cfg && !g.cfg.code && !g.cfg.pub; })());
check('② AI 시험 연결 칸(llmBox)은 HYLIVE + 운영자 보기일 때만', /if \(HYLIVE\) \{\n      aiDot\(false, '확인 중'\);\n      \$\('llmBox'\)\.hidden = !OPS;/.test(page) && /id="llmBox" hidden/.test(page));
check('② 시험 발송 기기 정보는 미리 보기만', /\$\('ownerTestPair'\)\.hidden = !\(id && preview\(\)\)/.test(page) && page.includes("return preview() ? id : '';") && page.includes("else if (preview()) TH.kvPut('otid', [id, api]);"));
check('② 알림 문장 한 벌 pv(대표 원고 알림)는 preview() 그대로', /on \? watchAll\(\) : wl, preview\(\), \{/.test(page));
check('② 일반 방문자 화면 문구에 "대표" 없음(미리 보기 띠·주석 제외)', (() => {
  const html = page.replace(/<!--[\s\S]*?-->/g, '').replace(/<script>[\s\S]*<\/script>/, '').replace(/<div id="pv"[^]*?<\/div>/, '').replace(/<style>[\s\S]*?<\/style>/, '');
  return !/대표/.test(html.replace(/<[^>]+>/g, ' ').replace(/\/\*[\s\S]*?\*\//g, ''));
})());
check('② 첫인사·시작 질문 글에 "대표" 없음', (() => { const m = /var GREET = \{[\s\S]*?\};/.exec(page); return m && !/대표/.test(m[0]); })());

/* ③ */
check('③ 일반 첫인사(AI 비서임을 밝힘) + 시작 질문 4개(내 집 마련·우리 동네 시세·전세·세금)', /var GREET = \{ t: '안녕하세요, 저는 AI 비서예요\./.test(page) && /\['@buy_when', '내 집 마련, 언제 살까'\], \['\^sise', '우리 동네 시세'\], \['@deposit_safe', '전세 보증금 안전할까'\], \['@acq_tax', '집 살 때 세금 계산'\]/.test(page));
check('③ 작은 글씨: 공공 자료·투자 권유 아님 · 기기 안 저장(서버 저장 없음)', /는 공공 자료로 답하며 투자 권유가 아니에요\./.test(page) && /대화는 이 기기 안에만 저장돼요\(서버 저장 없음\)\./.test(page));
check('③ 첫인사 시작 단추는 아침 소식 뒤에도 유지', /m\.quick && \(last \|\| m\.t === GREET\.t\)/.test(page));
check('③ "우리 동네 시세"는 단지 이름부터 여쭤봄(엉뚱한 단지 방지)', /data-sise/.test(page) && /시세가 궁금한 아파트 단지 이름을 적어 주세요/.test(page));
const sc = JSON.parse(read('assets/guide/scenarios.json'));
const ids = (sc.sc || sc).map(x => x.id);
check('③ 시작 단추 고민 이름이 길잡이에 있음', ['buy_when', 'deposit_safe', 'acq_tax'].every(i => ids.indexOf(i) >= 0));

/* ④ */
check('④ PUSH_OK = preview() || 지인 베타 링크 기기 || PUSH_OPEN (12/18 — 일반 방문자는 그대로 꺼짐)', /var PUSH_OK = preview\(\) \|\| !!betaTok\(\) \|\| CFG\.PUSH_OPEN === true;/.test(page));
check('④ 맞춤 소식 켜기: 일반 방문자는 알림 허용 창 없이 기기 안만', /if \(!PUSH_OK\) \{ \$\('memMsg'\)\.textContent = '맞춤 소식을 켰어요\. 새 소식은 이 대화창에 먼저 쌓아 둘게요\. 휴대폰 알림은 준비 중이에요\.'/.test(page));
check('④ 알림 켜기 단추 준비 중·누를 수 없음, 시험 알림 숨김', /\$\('pushOn'\)\.disabled = !PUSH_OK; \$\('pushOn'\)\.textContent = PUSH_OK \? \(permOff \? '휴대폰 알림 다시 켜기' : [^)]*'휴대폰 알림 켜기'\) : '휴대폰 알림 켜기 · 준비 중';/.test(page) && /\$\('pushTest'\)\.hidden = !PUSH_OK;/.test(page)
  && /\$\('pushOn'\)\.addEventListener\('click', function \(\) \{ if \(!PUSH_OK\) return;/.test(page) && /\$\('pushTest'\)\.addEventListener\('click', function \(\) \{\n    if \(!PUSH_OK\) return;/.test(page));

/* ⑤ 피드백 모듈 */
const FB = require('../assets/asst-fb.js');
function mem() { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, m }; }
check('⑤ 보기 6개(정해진 보기)', FB.REASONS.length === 6 && FB.REASONS.map(r => r[0]).join() === 'wrong,miss,hard,nodata,slow,etc');
check('⑤ 가리기: 전화·이메일·지번·동호수·주민번호', (() => { const t = FB.mask('010-1234-5678 a@b.com 잠실동 19-1번지 101동 1203호 900101-1234567'); return !/1234|a@b|19-1|1203|900101/.test(t); })());
const ls = mem();
check('⑤ 한 건 추가(질문 글 없음 — allowText 없으면 t 안 붙음)', FB.add(ls, 'c1', { v: -1, r: 'miss', k: 'card', s: 'acq_tax', t: '제 번호 010-1234-5678', agree: true }).ok && !('t' in JSON.parse(ls.getItem(FB.QKEY))[0]));
check('⑤ 같은 답 두 번 없음', FB.add(ls, 'c1', { v: 1 }).why === 'dup');
check('⑤ 보낼 줄 칸이 정해진 것만', (() => { const q = JSON.parse(ls.getItem(FB.QKEY))[0]; return Object.keys(q).sort().join() === 'd,k,l,pv,r,s,v' && q.v === -1 && q.r === 'miss' && q.k === 'card' && q.s === 'acq_tax'; })());
check('⑤ 글 동의 + 허용이면 가린 글만', (() => { const it = FB.item({ v: -1, allowText: true, agree: true, t: '전화 010-1234-5678 로 연락' }); return it.t && !/1234/.test(it.t); })());
check('⑤ 하루 30건 제한', (() => { const l2 = mem(); let ok = 0; for (let i = 0; i < 35; i++) if (FB.add(l2, 'k' + i, { v: 1 }).ok) ok++; return ok === FB.DAY_MAX; })());
check('⑤ 답 묶음 나누기: 준비 중인 답은 빼요', (() => {
  const el = (cls, mid, inner) => ({ classList: { contains: c => cls.split(' ').indexOf(c) >= 0 }, getAttribute: k => (k === 'data-mid' ? mid : null), querySelector: s => (s === '.atyp' && inner === 'typ' ? {} : null) });
  const T = FB.turns([el('gday'), el('arow', 'g'), el('gb me', 'm1'), el('arow', 'a1'), el('arow cont', 'a2'), el('gb me', 'm2'), el('arow', '', 'typ')]);
  return T.length === 1 && T[0].key === 'm1' && T[0].rows.length === 2;
})());
(async () => {
  const l3 = mem(); FB.add(l3, 'x', { v: 1 });
  const r1 = await FB.flush(l3, async () => ({ ok: false, err: 'unknown' }));   // 서버 v97(아직 모름)
  check('⑤ 서버가 모르면(v97) 전송 대기로 남김', r1.sent === 0 && FB.pending(l3) === 1);
  let body = null; const r2 = await FB.flush(l3, async b => { body = b; return { ok: true, n: 1 }; });
  check('⑤ 서버 v98 이면 보내고 비움(action=asstFb, 익명 칸만)', r2.sent === 1 && FB.pending(l3) === 0 && body.action === 'asstFb' && !JSON.stringify(body).match(/dev|uid|id"/));
  check('⑤ 화면 연결: 피드백 막대·보기·길잡이 자체 👍👎 숨김·무한 반복 방지', /<script src="\.\.\/assets\/asst-fb\.js\?v=1"><\/script>/.test(page) && /#chat \.gfb\{display:none!important\}/.test(page) && /data-fs/.test(page) && /FB\.flush\(LSO, fbPost\)/.test(page));

  /* ⑤ 서버 v98 */
  const E = require('./gs-harness')({ now: '2026-12-10T08:00:00+09:00' });
  const r = E.post({ action: 'asstFb', items: [{ v: 1, k: 'card', s: 'acq_tax', d: '2026-12-09' }, { v: -1, r: 'miss', k: 'hy', d: '2026-12-09', t: '010-1234-5678 제 번호' }, { v: -1, r: 'wrong', k: 'card', s: 'acq_tax', d: '2026-12-09' }, { v: 3 }, { v: 1, d: '2026-12-09', pv: 1 }] });
  const sh = E.sheets['비서피드백'];
  check('⑤ 서버 asstFb: 맞는 4건만 적음(틀린 값 버림)', r.ok && r.n === 4 && sh && sh.rows.length === 5);
  check('⑤ 서버: 질문 글은 버림(ASST_FB_TEXT=false)', sh.rows.slice(1).every(x => x[8] === ''));
  check('⑤ 서버: 방문자 번호 칸 없음', sh.rows[0].join() === '시각,날짜,값,아쉬운 점,답 종류,고민,실제AI,미리보기,글,베타');   // v101 '베타'(지인 베타 링크 기기 y/빈칸) — 기기 번호 아님
  const st = E.ctx.asstFbStat(new Date(Date.parse('2026-12-10T08:00:00+09:00')));
  check('⑤ opsStat 한 줄: 어제 👍1 👎2(미리 보기 제외)·아쉬운 점·👎 많은 고민', st.yday.up === 1 && st.yday.down === 2 && /👍1 👎2/.test(st.line) && /질문을 잘못 알아들었어요 1건/.test(st.line) && /acq_tax 1건/.test(st.line));
  const og = JSON.parse(E.get({ action: 'opsStat' }).s || E.get({ action: 'opsStat' }).getContent());
  check('⑤ GET opsStat 에 asstFb.line', og.asstFb && /내 비서 답 피드백/.test(og.asstFb.line) && og.push && og.llm && og.llm.pub === true);   // v113 기본 켜짐
  E.props.AFB_DAY = JSON.stringify({ d: '20261210', n: 3000 });
  check('⑤ 서버 하루 3,000건 제한', E.post({ action: 'asstFb', items: [{ v: 1 }] }).n === 0);

  /* ⑥ 실제 AI 일반 공개 스위치 */
  const E2 = require('./gs-harness')({ now: '2026-12-10T08:00:00+09:00' });
  E2.props.OPENAI_API_KEY = 'sk-test'; E2.props.LLM_TEST_CODE = 'owner-code'; E2.props.LLM_PUBLIC = '0';   // v113 기본 켜짐 — 끈 상태부터 확인
  const dev = 'abcdefghijkl1234';
  check('⑥ LLM_PUBLIC 없으면 시험 코드 없는 기기 거절(실제 AI 아님)', (r0 => r0.live === false && /^(nocode|code)$/.test(r0.why))(E2.post({ action: 'llmStatus', dev })));
  check('⑥ 시험 코드 기기는 그대로', E2.post({ action: 'llmStatus', dev, code: 'owner-code' }).live === true);
  E2.props.LLM_PUBLIC = '1';
  const s1 = E2.post({ action: 'llmStatus', dev });
  check('⑥ LLM_PUBLIC=1: 일반 방문자 live·pub', s1.live === true && s1.pub === 1);
  const A = E2.ctx.llmProps();
  check('⑥ 기본 한도(v108 대표 12/12 06:20 예산 50만 원·하루 한도 없음): 예산 500,000원 · 기기당 하루 100회 · 하루 5,000회(남용 방지)', A.budget === 500000 && A.pubDevDay === 100 && A.pubDayN === 5000 && A.day === 500000 && A.testDay === 500000);
  let stops = 0, ok = 0;
  for (let i = 0; i < 102; i++) { const R = E2.ctx.llmReserve(A, 'devkey1', 'luna', 1, true); if (R.stop) stops++; else ok++; }
  check('⑥ 일반 방문자 기기당 하루 100회 뒤 멈춤(dev)', ok === 100 && stops === 2);
  const m0 = E2.mails.length;
  let u = E2.ctx.llmUse(A.P); u.won = A.budget * 0.8 - 1; E2.ctx.llmSave(A.P, u);
  E2.ctx.llmAdd(A, 'luna', 0, 0, 1e5, false);   // 80% 넘김
  check('⑥ 80% : 멈추지 않고 대표에게 메일(누적·남은 금액·하루 평균·예상 소진일·늘리는 방법)', !E2.ctx.llmReserve(A, 'devkey2', 'luna', 10, true).stop && E2.mails.length === m0 + 1 && !!E2.ctx.llmUse(A.P).mail['llm-80:500000']
    && E2.ctx.llmBudgetLines(E2.ctx.llmUse(A.P), A).join('\n').match(/남은 금액[\s\S]*하루 평균[\s\S]*LLM_BUDGET_KRW[\s\S]*\[스크립트 속성 저장\]/));
  u = E2.ctx.llmUse(A.P); u.won = A.budget * 0.9; E2.ctx.llmSave(A.P, u); E2.ctx.llmAdd(A, 'luna', 0, 0, 10, false);
  check('⑥ 90% : 멈추지 않고 메일 한 번 더', !E2.ctx.llmReserve(A, 'devkey2', 'luna', 10, true).stop && !!E2.ctx.llmUse(A.P).mail['llm-90:500000']);
  u = E2.ctx.llmUse(A.P); u.won = A.budget - 5; E2.ctx.llmSave(A.P, u);
  const R2 = E2.ctx.llmReserve(A, 'devkey2', 'luna', 10, true);
  check('⑥ 100%(승인 상한)에서만 일반 방문자 pubcap + 즉시 메일', R2.stop === 'pubcap' && !!E2.ctx.llmUse(A.P).mail['llm-pubcap:pubcap:500000']);
  E2.props.LLM_BUDGET_KRW = '700000'; const A2 = E2.ctx.llmProps();
  check('⑥ 대표가 LLM_BUDGET_KRW 를 늘리면 바로 다시 실제 AI', A2.budget === 700000 && !E2.ctx.llmReserve(A2, 'devkey2', 'luna', 10, true).stop);
  E2.props.LLM_BUDGET_KRW = '500000';
  u = E2.ctx.llmUse(A.P); u.won = A.budget; E2.ctx.llmSave(A.P, u);
  check('⑥ llmStatus 가 pubcap 이유를 알려 줌', E2.post({ action: 'llmStatus', dev }).why === 'pubcap');
  check('⑥ 일반 방문자는 Luna 만', /llmReserve\(A, devKey, b\._pub \? 'luna' : want/.test(read('tools/agent-backend.gs')));

  /* ⑥-2 알림 공개 스위치 */
  const E3 = require('./gs-harness')({ now: '2026-12-10T08:00:00+09:00' });
  check('⑥ 알림: PUSH_PUBLIC 없으면 일반 신청 거절', E3.post({ action: 'pushSub', e: 'https://fcm.googleapis.com/fcm/send/x', m: 1, g: [], pv: 0 }).code === 'closed');
  check('⑥ 알림 공개 스위치 함수(pushIsOpen) — 기본 꺼짐', E3.ctx.pushIsOpen() === false && (E3.props.PUSH_PUBLIC = '1', E3.ctx.pushIsOpen() === true));

  /* ⑦ 홈 */
  check('⑦ 홈 [내 비서에게 물어보기] — 질문 제목 바로 아래, 켜졌거나 미리 보기일 때만', /<h1 class="qh-t" id="qhT">무엇이 고민이세요\?<\/h1>\n[^\n]*\n    <a class="asst-go" id="asstGo" hidden href="assistant\/"/.test(home) && /on=S\.ASSISTANT_ENABLED===true;try\{on=on\|\|localStorage\.getItem\('jdj_assistant_preview'\)==='1';\}catch\(e\)\{\}var a=document\.getElementById\('asstGo'\);if\(a&&on\)a\.hidden=false;/.test(home));
  check('⑦ 홈 진입 단추 문구', /<b>내 비서에게 물어보기<\/b>/.test(home));

  console.log(`asst-public-test: ${pass} 통과 · ${fail} 실패`);
  process.exit(fail ? 1 : 0);
})();
