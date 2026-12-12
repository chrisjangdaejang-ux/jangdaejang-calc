/* 가치 순간 가입 한 줄 + 광고 영업용 익명 이용 통계(대표 2026-12-12 08:28) 시험
   - assets/join-nudge.js: 로그인 꺼짐·회원·7일 안 닫음이면 안 보임, 자리 이름만, 답을 막지 않음, 카카오 한 번
   - assets/stat.js: join_cta(자리·보임/누름/닫기/완료) · ask_n(1·3·5·10) · 기능 이름은 영문 코드만(사람 글·금액·주소는 버림)
   - auth.js: 가입 완료에 권유 자리(from) · guide.js: 3번째 도움 된 답 뒤 한 번, 질문 수 숫자만
   실행: node tools/join-moments-test.js */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('실패: ' + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); } }

/* ① join-nudge — 저장소·설정을 흉내 낸 창에서 */
function win(o) {
  const mk = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, _m: m }; };
  const w = { localStorage: mk(), sessionStorage: mk(), JDJ_SITE: { KAKAO_JS_KEY: o.key === false ? '' : 'k' }, JDJ_AGENTS: { api: 'https://x' }, stats: [] };
  w.jdjStat = (ev, p) => { w.stats.push([ev, p]); return true; };
  w.window = w; w.globalThis = w;
  vm.runInNewContext(rd('assets/join-nudge.js'), w);
  return w;
}
let w = win({});
const J = w.JDJ_JOIN;
check('자리 7곳(전세 만기·내 집·보유세 달력·가치 변화·대화·관심 단지·비교)', Object.keys(J.TRIG).join(',') === 'jeonse_alert,home,tax_cal,value_alert,chat_save,fav,compare');
const h = J.html('jeonse_alert', '/jangdaejang-calc/');
check('보임: 이유 + 10초 가입 + 가입 안 해도 그대로 + 다음에', /만기 3개월 전 알림/.test(h) && /10초 가입/.test(h) && /가입하지 않아도 지금처럼 이 기기에서 그대로/.test(h) && /data-join-x="jeonse_alert"/.test(h) && /href="\/jangdaejang-calc\/login\/\?from=join_jeonse_alert"/.test(h));
check('보임 통계는 한 번(같은 방문)', (J.html('jeonse_alert', '/'), w.stats.filter(s => s[0] === 'join_cta' && s[1].act === 'view').length === 1));
check('모르는 자리 → 안 그림', J.html('evil<script>', '/') === '');
J.dismiss('fav', '2026-12-12');
check('닫으면 7일 동안 안 보임 · 8일째 다시', J.dismissed('fav', '2026-12-18') && !J.dismissed('fav', '2026-12-20'));
w.localStorage.setItem('jdj_auth', '{"s":"x"}');
check('회원이면 안 보임', J.html('home', '/') === '' && !J.want('home'));
const w2 = win({ key: false });
check('로그인 꺼짐(카카오 키 없음) → 안 보임', w2.JDJ_JOIN.html('home', '/') === '');
const w3 = win({});
check('도움 된 답 수: 1,2,3…', w3.JDJ_JOIN.answered() === 1 && w3.JDJ_JOIN.answered() === 2 && w3.JDJ_JOIN.answered() === 3);
const JS = rd('assets/join-nudge.js');
check('기기에 남기는 것: 닫은 자리·날짜·답 수만(문장·금액·주소 없음)', !/(fetch\(|XMLHttpRequest|sendBeacon)/.test(JS) && /jdj_join_x/.test(JS) && /jdj_ans_n/.test(JS));
check('한 번 누름: auth 가 있으면 바로 카카오 로그인(join_자리)', /root\.JDJ_AUTH\.login\('join_' \+ trig\)/.test(JS));
check('권유 말투: 투자 권유 없음', !/(사세요|기회|추천)/.test(Object.values(J.TRIG).join(' ') + h));

/* ② stat.js 허용 목록 — 개인정보는 버림 */
const sw = { location: { pathname: '/jangdaejang-calc/assistant/', search: '', href: '' }, document: { createElement: () => ({}), head: { appendChild() {} }, addEventListener() {} }, gtag: null, JDJ_CONFIG: { NO_GA: 1, tool: 'assistant' }, ev: [] };
sw.window = sw; sw.gtag = (a, ev, p) => sw.ev.push([ev, p]); sw.URLSearchParams = URLSearchParams;
vm.runInNewContext(rd('assets/stat.js'), sw);
const S = sw.jdjStat;
check('join_cta: 자리·완료 보냄', S('join_cta', { trig: 'chat_save', act: 'done' }) && sw.ev.some(e => e[0] === 'join_cta' && e[1].trig === 'chat_save' && e[1].act === 'done'));
check('join_cta: 모르는 자리는 버림', !S('join_cta', { trig: '서울 강남구 대치동 123', act: 'view' }));
check('ask_n: 숫자만', S('ask_n', { n: 3 }) && !S('ask_n', { n: '3억 대출' }));
check('기능 이름: 영문 코드는 보냄(내 비서 guide_topic·refi)', S('feature_use', { feature: 'guide_topic', k: 'refi' }) && sw.ev.some(e => e[1].feature === 'guide_topic' && e[1].k === 'refi'));
check('기능 이름: 한글·숫자 금액·주소는 버림', !S('feature_use', { feature: '강남구 대치동 3억' }) && (S('feature_use', { feature: 'jsafe', k: '대치동 123-4' }), !sw.ev.some(e => e[1].k === '대치동 123-4')));

/* ③ 가입 완료에 권유 자리 · 로그인 화면이 자리를 이어 받음 */
const AU = rd('assets/auth.js');
check('auth: 로그인 시작에 자리 저장 · 완료(sign_up/login)에 from · join_cta done', /ss\.set\('jdj_join_from', from\)/.test(AU) && /track\(j\.isNew \? 'sign_up' : 'login', Object\.assign\(\{ method: 'kakao' \}/.test(AU) && /jdjStat\('join_cta', \{ trig: jf\.slice\(5\), act: 'done' \}\)/.test(AU));
const LG = rd('login/index.html');
check('로그인 화면: ?from=join_… 이면 그 자리로 · 통계 파일', /\^join_\[a-z_\]\{2,20\}\$\/\.test\(q\.get\('from'\)/.test(LG) && /assets\/stat\.js\?v=\d+/.test(LG));

/* ③-2 자리: 전세 안전 점검 결과 뒤(jeonse_alert) · 보유세 달력(tax_cal) · 관심 단지(fav) — 결과를 막지 않음 */
const PG = rd('jeonse/safety/index.html');
check('전세 안전 점검: 결과·사고 칸 뒤, 브리핑 칸 앞에 가입 한 줄', /join-nudge\.js\?v=1/.test(PG) && PG.indexOf("JDJ_JOIN.html('jeonse_alert', JB.SITE)") > PG.indexOf('JS.accBox(') && PG.indexOf("JDJ_JOIN.html('jeonse_alert'") < PG.indexOf("JDJ_PRODUCTS.briefCard('free_jeonse'"));
check('달력·관심 단지: 달력은 가입 한 줄(tax_cal)·관심 단지 join_fav', /JDJ_JOIN\.html\('tax_cal', BASE\)/.test(rd('mine/calendar/index.html')) && /AU\.btn\('카카오로 10초 가입', 'join_fav'\)/.test(rd('my/watch/index.html')));

/* ④ 내 비서(guide.js) — 답을 막지 않고 3번째 도움 된 답 뒤 한 번 */
const GJ = rd('assets/guide.js');
check('guide: join-nudge 미리 불러오기', /'assets\/join-nudge\.js\?v=1': 'JDJ_JOIN'/.test(GJ));
check('guide: 3번째 카드 뒤 chat_save 한 번(이미 있으면 안 넣음) — 카드를 먼저 넣고 뒤에', /JN\.answered\(\) === 3 && JN\.want\('chat_save'\) && !LOG\.some\(m => m && m\.join\)/.test(GJ) && /const n = LOG\.push\(Object\.assign\(\{ who: 'bot', t, id: uid\(\), at: Date\.now\(\) \}, withTip\(extra\) \|\| \{\}\)\); joinAfter\(extra\); return n;/.test(GJ));
check('guide: 가입 줄 그리기(모듈 없으면 빈칸)', /m\.join \? \(root\.JDJ_JOIN \? root\.JDJ_JOIN\.html\(m\.join, BASE\) : ''\)/.test(GJ));
check('guide: 질문 수 1·3·5·10 숫자만(문장 안 보냄)', /\[1, 3, 5, 10\]\.indexOf\(qn\) >= 0 && root\.jdjStat\) root\.jdjStat\('ask_n', \{ n: qn \}\)/.test(GJ));

console.log(`가치 순간 가입·이용 통계: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
