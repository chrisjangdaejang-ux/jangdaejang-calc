/* 지인 베타 링크 기기 알림 켜기 확인 — 실행: node tools/beta-push-test.js </dev/null
   대표 12/18: 지인도 아침 원고(공용)를 휴대폰 알림으로 받게. 베타 링크(?beta=토큰)로 연 기기는
   ① 휴대폰 알림 켜기 버튼이 열리고 ② 서버에 미리 보기 신청(pv=1, 최대 PUSH_PV_MAX대)으로 등록되지만
   ③ 대표 전용 화면(운영자 보기·시험 기기 연결·대표 원고)은 그대로 미리 보기 기기(preview())에서만 보여요. */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(ROOT, 'assistant/index.html'), 'utf8');
let ok = 0, bad = 0;
const check = (name, cond) => { if (cond) ok++; else { bad++; console.log('FAIL ' + name); } };

check('PUSH_OK 에 베타 링크 기기 포함', /var PUSH_OK = preview\(\) \|\| !!betaTok\(\) \|\| CFG\.PUSH_OPEN === true;/.test(page));
check('알림 신청 pv = 미리 보기 또는 베타 링크 기기', /\}, preview\(\) \|\| !!betaTok\(\)\), 10000\); \}/.test(page));
check('preview() 정의는 그대로(미리 보기 표시만)', /function preview\(\) \{ return st\.get\(A\.KEYS\.pv\) === '1'; \}/.test(page));
check('운영자 보기(OPS)는 미리 보기 기기에서만', /var OPS = preview\(\) && /.test(page));
check('시험 기기 연결 칸은 미리 보기 기기에서만', /\$\('ownerTestPair'\)\.hidden = !\(id && preview\(\)\);/.test(page));
check('시험 기기 번호 저장은 미리 보기 기기에서만', /else if \(preview\(\)\) TH\.kvPut\('otid'/.test(page));
check('지인 베타 링크 버튼(대표 시험 코드 기기)은 그대로', /id="btCopy">지인 베타 링크 복사</.test(page) && /\$\('llmBox'\)\.hidden = !OPS;/.test(page));
check('betaTok 는 토큰 모양만 받음', /function betaTok\(\) \{ var t = String\(st\.get\('jdj_beta_tok'\) \|\| ''\); return \/\^\[a-z0-9\]\{16,40\}\$\/\.test\(t\) \? t : ''; \}/.test(page));

/* 12/18 지인 초대 링크(대표 카카오 운영자 세션) */
const gs = fs.readFileSync(path.join(ROOT, 'tools/agent-backend.gs'), 'utf8');
check('초대 링크 칸은 처음엔 숨김', /<div id="invBox" hidden>/.test(page) && /id="invCopy">지인 초대 링크 복사</.test(page));
check('초대 링크: 로그인 세션 있고 베타 링크 기기 아닐 때만 서버에 물음', /if \(!tok \|\| betaTok\(\) \|\|/.test(page) && /action: 'betaLink', s: tok/.test(page));
check('초대 링크: 꺼져 있으면 안내 문구', /지인 베타가 꺼져 있어요\(대표 승인 후 켬\)/.test(page));
check('초대 링크: 화면은 켜기/끄기 요청을 보내지 않음', !/action: 'betaLink', s: tok, open/.test(page));
check('서버: 코드 없이 세션이면 운영자 경로', /if \(!cd && b\.s\) return betaLinkOps\(b, A\);/.test(gs));
check('서버: 운영자 확인 sessionUser + bIsAdmin', /const u = sessionUser\(b\.s\); ops = !!bIsAdmin\(u\.k\);/.test(gs));
const fnTxt = (gs.match(/function betaLinkOps\(b, A\) \{[\s\S]*?\n\}/) || [''])[0];
check('서버: 운영자 경로는 BETA_OPEN 을 바꾸지 않음', fnTxt && !/setProperty\('BETA_OPEN'/.test(fnTxt));
const vm = require('vm'), planSrc = (gs.match(/function betaLinkOpsPlan[\s\S]*?\n\}/) || [''])[0], ctx = {};
vm.runInNewContext(planSrc + ';this.f=betaLinkOpsPlan;', ctx);
check('계획: 운영자 아니면 거절', ctx.f(false, 'x'.repeat(22), '1').err === 'ops');
check('계획: 토큰 없으면 만듦·켜짐 상태 그대로', ctx.f(true, '', '0').make === true && ctx.f(true, '', '0').open === false);
check('계획: 토큰 있으면 그대로', ctx.f(true, 'a'.repeat(22), '1').make === false && ctx.f(true, 'a'.repeat(22), '1').open === true);

/* 12/29 지인 아이폰: 초대가 홈 화면 앱으로 이어지지 않음 · 신청되지 않았는데 '받는 중'만 보임 */
const inv = page.slice(page.indexOf('12/29 아이폰 지인 초대 이어 주기'), page.indexOf("$('pushOn').addEventListener('click', function () { if (!PUSH_OK) return;"));
check('아이폰 초대: 서버가 맞다고 한 뒤에만 저장', inv.indexOf("st.set('jdj_beta_tok', tok)") > inv.indexOf('if (!r || !r.ok) return') && inv.indexOf("action: 'betaJoin'") > 0 && (inv.match(/st\.set\('jdj_beta_tok'/g) || []).length === 1);
check('아이폰 초대: 홈 화면 앱에서만 넣는 칸 · 사파리에서만 복사 안내', /\$\('invPaste'\)\.hidden = !\(!PUSH_OK && s0\.ios && s0\.standalone\)/.test(inv) && /\$\('invCarry'\)\.hidden = !\(s0\.ios && !s0\.standalone && betaTok\(\)\)/.test(inv));
const rx = v => { const m = /[?&]beta=([a-z0-9]{16,40})(?:[&#]|$)/i.exec(v) || /^([a-z0-9]{16,40})$/i.exec(v); return m ? m[1] : ''; };
check('초대 번호 모양: 번호·링크만', inv.includes('/[?&]beta=([a-z0-9]{16,40})(?:[&#]|$)/i') && rx('a'.repeat(22)) && rx('https://x/assistant/?beta=' + 'b'.repeat(22)) && !rx('https://x/') && !rx('<b>') && !rx('a b'.repeat(9)));
check("맞춤 소식: 휴대폰 알림이 실제로 켜졌을 때만 '받는 중'만 보임", /if \(on && !PUSH_OK\) lb \+= ' · 휴대폰 알림은 준비 중'; else if \(on && ps\.support && !\(ps\.on && ps\.perm === 'granted'\)\) lb \+= ' · 휴대폰 알림 꺼짐';/.test(page));

console.log('지인 베타 알림 확인: ' + ok + '개 통과, ' + bad + '개 실패');
process.exit(bad ? 1 : 0);
