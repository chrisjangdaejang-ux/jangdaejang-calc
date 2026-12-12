/* 아이디어 ② 보유세·만기 달력(대표 2026-12-12 07:29 승인 · 08:28 '가입 없이 기기에서 먼저') 시험
   - 로그인 없이 날짜를 넣고 달력을 봄(가입 한 줄만, 막지 않음) · 로그인하면 계정에도 저장(기존 그대로)
   - 공동주택 공시가격 발표(매년 4월 말 무렵) — 화면·서버 메일 같은 글(CAL-CORE)
   - 대출 금리가 바뀌는 날·중도상환수수료가 없어지는 날(3년) — 이 기기에만 저장(jdj_cal_loan), 계정·서버로 보내지 않음, 금액 없음
   실행: node tools/idea-calendar-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('실패: ' + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); } }
const C = require('../assets/cal-core.js');
const BAD = /(사세요|기회|추천|오를|떨어질)/;

/* ① 공시가격 발표 일정 */
const own = [{ key: '11680|대치동||가상|84㎡', name: '가상 84㎡', cal: { t: 'own' } }];
const ev = C.events(own, '2026-12-12', { ahead: 400 });
const g = ev.find(e => e.k === 'gsp');
check('자가: 다음 해 4월 30일 공시가격 발표', g && g.d === '2027-04-30' && /4월 말 무렵/.test(g.t));
check('공시가격 발표: 알리미 주소·이의신청 약 한 달·그해 발표 확인·권유 없음', g && /realtyprice\.kr/.test(g.s) && /약 한 달 안에 이의신청/.test(g.s) && /국토교통부 발표를 확인/.test(g.s) && !BAD.test(g.s));
check('공시가격 발표가 과세기준일(6월 1일)보다 먼저', ev.findIndex(e => e.k === 'gsp') < ev.findIndex(e => e.k === 'base'));
check('출처: 국토교통부 보도자료·공시가격 알리미', C.RULES.gsp.ok && C.SRC.gsp && /realtyprice/.test(C.SRC.gsp.url));
check('전세만 등록하면 공시가격 발표 없음', !C.events([{ key: 'x|y||z|w', name: 'z', cal: { t: 'jeonse', cs: '2026-01-01', ce: '2028-01-01' } }], '2026-12-12', { ahead: 400 }).some(e => e.k === 'gsp'));
const blk = s => s.slice(s.indexOf('/* CAL-CORE BEGIN'), s.indexOf('/* CAL-CORE END'));
check('서버 달력 메일과 화면 같은 글', blk(rd('tools/agent-backend.gs')) === blk(rd('assets/cal-core.js')) && /'gsp'/.test(blk(rd('tools/agent-backend.gs'))));

/* ② 로그인 없이 기기에서 */
const PG = rd('mine/calendar/index.html');
check('로그인 막는 상자(AU.gate) 없음 · 비회원은 가입 한 줄만', !/AU\.gate\(/.test(PG) && /const join = !loggedIn\(\) && window\.JDJ_JOIN \? JDJ_JOIN\.html\('tax_cal', BASE\) : ''/.test(PG) && /let h = join \+/.test(PG));
check('비회원 drawHomes 가 중간에 return 하지 않음', !/if \(!loggedIn\(\)\) \{\s*el\.innerHTML/.test(PG));
check('저장 문구: 비회원은 이 기기 저장 + 가입하면 다른 기기·알림 메일', /이 기기에 저장했어요\. 가입하면 다른 기기에서도 보고 날짜 알림 메일도 받을 수 있어요\./.test(PG));
check('회원 계정 저장은 그대로(acctSave·acctSync)', /function acctSave\(\)/.test(PG) && /function acctSync\(\)/.test(PG));
check('join-nudge 불러옴 · cal-core v7', /join-nudge\.js\?v=1/.test(PG) && /cal-core\.js\?v=7/.test(PG));

/* ③ 대출 날짜(이 기기만) */
check('대출: 이 기기 열쇠 jdj_cal_loan, 금액 칸 없음', /const LK = 'jdj_cal_loan'/.test(PG) && /대출 정보는 이 기기에만 저장하고 어디로도 보내지 않아요/.test(PG) && !/data-lf="(amt|bal|rate)"/.test(PG));
const accSave = PG.slice(PG.indexOf('function acctSave'), PG.indexOf('function acctSync'));
check('대출 정보는 계정 저장(acctSave)에 안 들어감', !/LOAN|jdj_cal_loan/.test(accSave));
const loanSrc = PG.slice(PG.indexOf('const LK ='), PG.indexOf('function events(){'));
check('대출 코드: 서버 전송·통계 없음', !/(fetch\(|AU\.|jdjStat|stat\()/.test(loanSrc));
check('주기: 고정·6·12·36·60개월', /const LK = 'jdj_cal_loan', LPS = \[0, 6, 12, 36, 60\]/.test(PG));
check('중도상환수수료 3년(금융소비자보호법) · 갈아타기 계산 링크', /C\.addM\(L\.d, 36\)/.test(loanSrc) && /금융소비자보호법/.test(loanSrc) && /go: 'loan\/refi\/'/.test(loanSrc));
check('대출 일정에 남은 날(dd) 계산(undefined 표시 방지)', /k: 'lrc', d, dd: C\.diff\(t, d\)/.test(loanSrc) && /k: 'lfee', d: f, dd: C\.diff\(t, f\)/.test(loanSrc));
check('대출 일정 권유 말 없음', !BAD.test(loanSrc.replace(/오른다면/g, '')));
/* 실제 계산 흉내: 2025-03-10, 6개월 → 2026-12-12 기준 다음 날짜 */
const nexts = []; for (let k = 1; k < 20; k++) { const d = C.addM('2025-03-10', 6 * k); if (d >= '2026-12-12' && d <= C.add('2026-12-12', C.AHEAD)) nexts.push(d); }
check('6개월 주기 다음 날짜 2027-03-10·2027-09-10', JSON.stringify(nexts) === '["2027-03-10","2027-09-10"]', nexts);

console.log(`아이디어 ② 보유세·만기 달력: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
