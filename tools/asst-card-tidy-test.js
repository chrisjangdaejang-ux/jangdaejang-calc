/* 내 비서 첫 화면 '오늘 톡' 소식 카드 정리(대표 2026-12-10 08:16 휴대폰 ?preview=assistant)
   ① 제목 '디에이치 반포124 분양가 3.3㎡당' + 큰 숫자 '3.3㎡당 9,768만' — 단위·숫자 두 번 → 제목·큰 숫자 겹침 없애기(모든 카드 같은 규칙)
   ② 이슈 '청약플러스까지 IT 서비스관리' + '최근 질문' — 공공기관 IT·표준 인증·조달·인사 기사 빼기, '최근 질문'은 직접 적은 질문만
   ③ 390px 점검에서 함께 찾은 것: 지수·금리 카드 큰 숫자 빈칸, 발표 제목 말줄임표, 같은 소식이 이슈·발표로 두 번
   node tools/asst-card-tidy-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const A = require('../assets/assistant-core.js'), NC = require('./news-collect.js'), MEM = require('../assets/amem.js');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let ok = 0, bad = 0;
const check = (name, cond, info) => { if (cond) ok++; else { bad++; console.log('  실패:', name, info !== undefined ? JSON.stringify(info).slice(0, 400) : ''); } };

/* ---------- ① 제목·큰 숫자 겹침 ---------- */
const d1 = A.numDedup('디에이치 반포124 분양가 3.3㎡당', '3.3㎡당 9,768만');
check('① 대표 화면 그대로: 제목 끝 3.3㎡당 빼고 숫자는 3.3㎡당 9,768만', d1.short === '디에이치 반포124 분양가' && d1.num === '3.3㎡당 9,768만', d1);
const d2 = A.numDedup('11월 전국 분양가 ㎡당 877만원', '877만원');
check('① 제목 속 숫자·단위가 큰 숫자와 같으면 제목에서 빼고 단위 앞말(㎡당)은 숫자 칸으로, 만원 → 만 원', d2.short === '11월 전국 분양가' && d2.num === '㎡당 877만 원', d2);
check('① 쉼표·띄어쓰기만 다른 같은 숫자(9768만원 = 9,768만 원)', A.numDedup('반포 분양가 9768만원 확정', '9,768만 원').short === '반포 분양가 확정');
check('① m² 표기도 ㎡로(사이트 다른 곳과 같게)', A.numDedup('분양가', '3.3m²당 9,768만 원').num === '3.3㎡당 9,768만 원');
check('① 겹치지 않으면 그대로', JSON.stringify(A.numDedup('잠실엘스 신고가', '28억 원')) === JSON.stringify({ short: '잠실엘스 신고가', num: '28억 원' }));
check('① 빼고 나면 너무 짧으면(4자 미만) 원래 제목', A.numDedup('472건', '472건').short === '472건');

const BP = "'디에이치 반포124' 분양가 3.3㎡당 9768만원 확정…\"입주 뒤 60억?\"";   // 12/10 news.json 실제 제목(따옴표로 시작)
const bi = A.bunInfo(BP);
check('① 원인: 따옴표로 시작하는 분양 제목에서 단지 이름을 못 읽어(name 빈값) 일반 제목 줄이기로 빠짐 → 이제 읽음(동 낱말 반포 → 실거래 비교도 살아남)', bi && bi.name === '디에이치 반포124' && bi.ppy === 9768 && bi.place.join() === '반포', bi);
const today = '2026-12-10', NOW = Date.parse(today + 'T08:16:00+09:00');
const base = { today, now: NOW, qa: { date: today }, M: { date: today, status: 'ok' }, briefs: {}, prefs: { areas: [], topics: [] } };
const news = items => ({ at: '2026-12-09T22:28:46.832Z', items });
const IT = { id: 'lh', t: "LH, '청약플러스'까지 IT 서비스관리 국제표준 인증 확대", src: '시험일보', u: 'https://news.example.com/lh', d: '2026-12-09', k: '청약', rg: '', n: 22 };
const BPI = { id: 'bp', t: BP, src: '뉴스웍스', u: 'https://news.example.com/bp', d: '2026-12-07', k: '청약', rg: '', n: 8 };
const JS = { id: 'js', t: '국토부, 전세사기 피해자 472건 추가 인정···누적 4만2511건', src: '서울파이낸스', u: 'https://news.example.com/js', d: '2026-12-09', k: '전세', rg: '', n: 22 };
const P1 = A.proactive(Object.assign({}, base, { news: news([BPI, JS, IT]) }));
const hb = P1.find(m => m.kind === 'hot' && /반포124/.test(m.head));
check('① 분양 카드: 제목 "디에이치 반포124 분양가" · 큰 숫자 "3.3㎡당 9,768만 원"(단위 한 번)', hb && hb.short === '디에이치 반포124 분양가' && hb.num === '3.3㎡당 9,768만 원', hb && [hb.short, hb.num]);
const hj = P1.find(m => m.kind === 'hot' && /전세사기/.test(m.head));
check('① 일반 이슈도 같은 규칙: "전세사기 피해자 추가 인정" · 472건(제목에 숫자 다시 없음, 다른 숫자 덧붙이지 않음)', hj && hj.short === '전세사기 피해자 추가 인정' && hj.num === '472건', hj && [hj.short, hj.num]);
const b3 = A.brief({ kind: 'hot', head: '11월 전국 분양가 ㎡당 877만원… 2개월 만에 최고치 경신', why: '' });
check('① ㎡당 단가 이슈: 제목 "11월 전국 분양가" · 숫자 "㎡당 877만 원"', b3.short === '11월 전국 분양가' && b3.num === '㎡당 877만 원', [b3.short, b3.num]);
const b4 = A.brief({ kind: 'hot', head: "내년 집값 '파멸적 하락' 전망…15억 아파트 7억까지 떨어질 수도", why: '' });
check('① 값이 둘 이상(15억·7억)인 제목은 하나만 떼어 큰 숫자로 쓰지 않음(근거 없는 숫자 방지) — 제목에도 덧붙이지 않음', b4.num === '' && !/\d/.test(b4.short), [b4.short, b4.num]);
check('① 예전 시험 그대로: hotShort 단독 결과(전세 갱신분 3만4천건 만기)', A.hotShort('서울 아파트 전세 갱신분 3만4천건 내년 만기…보증금 1.7억↑') === '서울 전세 갱신분 3만4천건 만기');

/* ---------- ② 무관 기사·'최근 질문' ---------- */
check('② 원인 기사 제외(화면): LH 청약플러스 IT 서비스관리 국제표준 인증', A.offTopic(IT.t) === true);
check('② 원인 기사 제외(모으기 tools/news-collect.js) — 화면과 같은 규칙', NC.isOff(IT.t) === true && NC.RE_OFF.source === A.RE_OFF.source);
const keep = ['HUG 전산 장애로 전세보증 발급 중단', '청약홈 본인인증 오류로 접수 지연', '청약홈 시스템 개편…내년 3월부터 무순위 청약 변경', '국토부 장관 취임…"주택 공급 확대·대출 규제 손질"', '재건축 정비계획 용역 착수', '공공택지 입찰 과열', BP, JS.t];
check('② 소비자에게 필요한 소식은 남김(전산 장애·본인인증·청약 제도·정책 담은 취임·재건축 용역·택지 입찰)', keep.every(t => !A.offTopic(t) && !NC.isOff(t)), keep.filter(t => A.offTopic(t) || NC.isOff(t)));
const drop = ['부동산원 전산 시스템 고도화 사업자 선정', 'LH 신임 사장 취임', '한국부동산원 원장 공모', '[인사] 국토교통부', '조달청, LH 정보시스템 유지보수 용역 발주', 'HUG, ISO 37001 인증 획득'];
check('② IT 용역·조달·인사·인증 기사는 뺌', drop.every(t => A.offTopic(t) && NC.isOff(t)), drop.filter(t => !A.offTopic(t) || !NC.isOff(t)));
const rss = '<rss>' + [[IT.t, 'a1'], [IT.t.replace('LH,', 'LH'), 'a2'], ['서울 집값 상승세 꺾였지만… 30대 무주택자 내 집 마련 활발', 'b1']].map(([t, u], i) => `<item><title>${t} - 매체${i}</title><link>https://news.example.com/${u}</link><pubDate>Tue, 09 Dec 2026 0${i}:00:00 GMT</pubDate><source url="https://x">매체${i}</source></item>`).join('') + '</rss>';
const NB = NC.build(NC.parseRss(rss), Date.parse('2026-12-10T07:28:00+09:00'));
check('② 모으기 결과(news.json)에 IT 인증 기사 없음 · 집값 기사는 있음', !NB.items.some(x => /청약플러스/.test(x.t)) && NB.items.some(x => /무주택자/.test(x.t)), NB.items.map(x => x.t));
const qs = [{ t: '디에이치 반포124 청약 자격 돼요?', at: NOW - 864e5 }];
const P2 = A.proactive(Object.assign({}, base, { news: news([IT, JS]), mem: { qs } }));
check('② 화면: 예전 news.json 에 남아 있어도 IT 인증 기사는 이슈 카드로 안 나옴', !P2.some(m => /청약플러스/.test(m.head)), P2.map(m => m.head));
/* '최근 질문' 원인: 카드 질문 단추('~… 청약 자격 돼요?')·빠른 단추·대표 원고 선택지로 보낸 글도 기억(q)에 쌓여 청약 기사에 '최근 질문'이 붙음 */
const mkLs = () => { const s = {}; return { getItem: k => (k in s ? s[k] : null), setItem: (k, v) => { s[k] = String(v); }, removeItem: k => { delete s[k]; } }; };
const L = mkLs(); MEM.allow(L, '2026-12-01');
MEM.note(L, 'q', { t: '디에이치 반포124 청약 자격 돼요?' }, NOW - 3600e3);              // 단추로 보낸 글(ty 없음) — 예전 기록과 같은 모양
MEM.note(L, 'q', { t: '전세 만기 때 보증금 올려 줘야 해요?', ty: 1 }, NOW - 1800e3);   // 입력창에 직접 적은 질문
const S = MEM.summary(L, NOW);
check('② 기억 요약: 직접 적은 질문만 "최근 질문" 근거(단추로 보낸 글·ty 없는 예전 기록 제외)', S.qs.length === 1 && /보증금/.test(S.qs[0].t), S.qs);
check('② 직접 적은 질문 표시(ty 1)는 저장해도 남음, 다른 값은 안 받음', MEM.list(L, NOW).some(x => x.k === 'q' && x.ty === 1) && !MEM.list(L, NOW).some(x => x.k === 'q' && x.ty !== undefined && x.ty !== 1));
const tagHot = (t, q) => A.brief(A.hotNews(news([Object.assign({}, IT, { id: 'cy1', t, n: 1 })]), { today, now: NOW, qs: q }, 3)[0] || {}).tag;
const T2 = '특별공급 청약 자격 완화…신혼부부 소득 기준 상향';
check('② 원인 재현: 단추로 보낸 글이 질문으로 잡히면 청약 기사에 "최근 질문"', tagHot(T2, qs) === '최근 질문', tagHot(T2, qs));
check('② 고친 뒤: 단추로 보낸 청약 글만 있으면 "최근 질문" 꼬리표 없음', tagHot(T2, S.qs) !== '최근 질문', tagHot(T2, S.qs));
const g = read('assets/guide.js');
check('② guide.js: 기억에 남기는 건 TYPED(입력창 보내기·음성·다른 화면에서 적어 온 질문)일 때만, 단추(~) 글은 제외', /const typed = TYPED; TYPED = 0;/.test(g) && /if \(t && typed && !btn && qv === undefined && root\.JDJ_AMEM\)/.test(g) && /inp\.value = ''; TYPED = 1; send\(v\);/.test(g) && /TYPED = 1; await send\(v\)/.test(g) && /ask: t => \{ TYPED = 1; return send\(t\); \}/.test(g));
const page = read('assistant/index.html');
check('② 화면: 홈에서 적어 온 질문(?q=)은 ask(직접 질문), 원고 선택지·빠른 단추는 send(기억 안 함)', /\(CHAT\.ask \|\| CHAT\.send\)\(q0\)/.test(page) && /CHAT\.send\(String\(oc\[1\]\)\)/.test(page) && /if \(q\.a === 'send'\) CHAT\.send\(q\.v\);/.test(page));

/* ---------- ③ 390px 점검에서 함께 찾은 것 ---------- */
const bf = { 11710: { g: '11710', name: '송파구', rone: { ws: { chg: -0.57, at: '202649' }, wj: { chg: 0.03, at: '202649' } } } };
const O = A.officials([{ g: '11710', n: '송파구', sd: '서울특별시' }], bf, {}, { date: today, rate: { base: { v: 3.25, ym: '202611', chg: 0.25, pym: '202610' } }, pnews: { items: [] } }, ['buy', 'loan'], { date: today });
const ro = O.find(o => o.kind === 'rone'), ra = O.find(o => o.kind === 'rate');
check('③ 지수 카드 큰 숫자: 매매 −0.57%(본문과 같은 한국부동산원 공표 숫자)', ro && ro.nums[0].v === '매매 −0.57%', ro && ro.nums);
check('③ 금리 카드 큰 숫자: 기준금리 3.25%', ra && ra.nums[0].v === '기준금리 3.25%', ra && ra.nums);
const pol = h => A.brief({ kind: 'policy', head: h, nums: [], why: '' });
const p1 = pol('“지역과 산업을 잇는 철도산업의 미래”「제5차 철도산업발전기본계획」(’26~’30) 수립'), p2 = pol('주택공급 발목 잡는 알박기, 골목길 쪼개기 기획부동산 등 개발지역 탈세혐의자 84명 세무조사 실시'), p3 = pol('전세사기피해자등 472건 추가 결정');
check('③ 발표 제목: 말줄임표 대신 낱말 단위(「계획 이름」 + 수립)', p1.short === '제5차 철도산업발전기본계획 수립' && !/…/.test(p2.short) && p2.short === '주택공급 발목 잡는 알박기 세무조사', [p1.short, p2.short]);
check('③ 발표 제목 속 숫자는 큰 숫자 칸으로(제목에서 빼고)', p3.short === '전세사기피해자등 추가 결정' && p3.num === '472건', [p3.short, p3.num]);
const MP = { date: today, status: 'ok', pnews: { items: [{ t: '전세사기피해자등 472건 추가 결정', org: '국토교통부', u: 'https://www.molit.go.kr/x', d: '2026-12-09', rg: '전국' }] } };
const P3 = A.proactive(Object.assign({}, base, { M: MP, news: news([JS]) }));
const hj3 = P3.find(m => m.kind === 'hot');
check('③ 같은 소식(같은 숫자 472건 + 전세사기)이 이슈·발표로 두 번 → 발표 카드 빼고 공식 원문 단추를 이슈 카드에', hj3 && !P3.some(m => m.kind === 'policy' && /472건/.test(m.head)) && hj3.links.some(l => l.href === 'https://www.molit.go.kr/x' && l.ext), P3.map(m => [m.kind, m.head]));
check('③ 화면: 예전에 저장된 카드도 그릴 때 제목·숫자 겹침 정리 + 말줄임표 발표 제목 다시 줄이기', /if \(m\.short && m\.num && A\.numDedup\) \{ var dd0 = A\.numDedup\(m\.short, m\.num\);/.test(page) && /m\.kind === 'policy' && \/…\$\/\.test/.test(page));
check('③ 화면: 오늘 이미 받은 무관 기사 카드도 정리(tidyToday — 묶음 안 ids 와 함께)', /var off = function \(x\) \{ return !!\(x && x\.kind === 'hot' && A\.offTopic && A\.offTopic\(x\.head\)\); \};/.test(page) && /r\.ids = ids0\.filter/.test(page));

/* ---------- 파일 번호 ---------- */
const sw = read('sw.js');
check('파일 번호: assistant-core v22 · guide v82 · amem v4 · sw jdj-v555 이상', /assistant-core\.js\?v=(2[2-9]|[3-9]\d)/.test(page) && /assistant-core\.js\?v=(2[2-9]|[3-9]\d)/.test(sw) && /guide\.js\?v=(10[5-9]|1[1-9]\d)/.test(page) && /guide\.js\?v=(10[5-9]|1[1-9]\d)/.test(sw) && /amem\.js\?v=[4-9]/.test(page) && /amem\.js\?v=[4-9]/.test(sw) && +(/jdj-v(\d+)/.exec(sw) || [0, 0])[1] >= 555);
check('대표 전용 원고는 건드리지 않음(owner-msg.json 형식 그대로)', (() => { try { return !!JSON.parse(read('assistant/owner-msg.json')); } catch (e) { return false; } })());

console.log(`asst-card-tidy: 통과 ${ok} · 실패 ${bad}`);
if (bad) process.exit(1);
