/* '맡긴 일' 상태판 · 한 번 누름 버튼 · 다른 기기에서 이어 보기 자동 시험 — 실행: node tools/taskboard-test.js </dev/null
   설계: 비공개 엔진 docs/collab/45-taskboard-quickbar-handoff.md (대표 지시 2026-12-05 18:43)
   ① 상태 4가지(대기·진행 중·완료·확인 필요)·다음 확인 시각 ② 예시 3개·한 번 누름 버튼(최대 6개, 상황별)
   ③ 이번 주 청약 ④ 전문가 맡긴 작업(이 기기 안·30개·60일) ⑤ 이어 보기 잠그기·열기(틀린 코드·30분 지남·QR 길이)
   ⑥ 자동 이어 보기 스위치 꺼짐(SYNC_ENABLED=false)·서버로 보내는 코드 없음 ⑦ 화면 연결(스크립트 ?v=·버튼·패널·도구 화면 결과 남기기) */
'use strict';
const fs = require('fs'), path = require('path');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const T = require('../assets/taskboard-core.js');
let pass = 0, fail = 0;
function check(n, c, x) { if (c) pass++; else { fail++; console.log('  실패:', n, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } }

(async () => {
  const now = Date.parse('2026-12-05T10:00:00Z');   // 한국 19:00(토)
  /* ① 다음 확인 시각 */
  check('매일: 다음 날 아침 07:50(한국)', T.nextAt('day', now) === Date.parse('2026-12-05T22:50:00Z'));
  check('매주: 다음 월요일 07:50', T.nextAt('week', now) === Date.parse('2026-12-06T22:50:00Z'), T.whenText(T.nextAt('week', now), now));
  check('한 번: 다음 없음', T.nextAt('once', now) === 0);
  check('글: 내일 아침 · 12월 7일(월) 아침', T.whenText(T.nextAt('day', now), now) === '내일 아침' && T.whenText(T.nextAt('week', now), now) === '12월 7일(월) 아침');
  let r = T.addTask([], { k: 'brief' }, now);
  check('맡기기: 대기·지금 확인', r.task && r.task.every === 'day' && r.task.next === now);
  check('같은 일 두 번 맡기면 하나', T.addTask(r.list, { k: 'brief' }, now + 1).dup === true);
  check('모르는 종류·빈 질문은 버림', T.cleanTasks([{ k: 'x' }, { k: 'q', q: '' }]).length === 0);
  const KINDS = { jeonse: { t: '전세 만기', todo: [1, 2] }, tax: { t: '세금 기한', todo: [1] }, visit: { t: '임장', todo: [1] } };
  const plans = [{ id: 'a', d: '2026-12-06', k: 'jeonse', t: '', n: '', done: [] }, { id: 'b', d: '2026-12-01', k: 'tax', done: [0] }, { id: 'c', d: '2027-02-10', k: 'visit', done: [] }, { id: 'd', d: '2026-12-20', k: 'visit', done: [] }];
  let B = T.board({ now, plans, KINDS, tasks: r.list, consent: 'on', push: { on: true }, lastNews: { t: '헬리오시티 신고가', mid: 'p:x' } });
  const by = id => B.find(x => x.id === id);
  check('내일 + 할 일 남음 → 확인 필요', by('plan:a').st === 'chk' && /내일이에요/.test(by('plan:a').last) && by('plan:a').next === '내일 아침', by('plan:a'));
  check('지난 일정 → 완료(할 일 모두 마침)', by('plan:b').st === 'done' && /모두 마침/.test(by('plan:b').last));
  check('30일 넘게 남음 → 대기', by('plan:c').st === 'wait');
  check('30일 안 → 진행 중', by('plan:d').st === 'run');
  check('맞춤 소식 → 진행 중 + 마지막 소식 + 휴대폰 알림 표시', by('news').st === 'run' && by('news').last === '헬리오시티 신고가' && by('news').mid === 'p:x' && /알림/.test(by('news').sub));
  check('아직 확인 전 → 대기 + [지금 확인]', by('task:' + r.task.id).st === 'wait' && by('task:' + r.task.id).acts[0][0] === 'run');
  check('정렬: 확인 필요가 맨 위, 완료가 맨 아래', B[0].st === 'chk' && B[B.length - 1].st === 'done');
  check('모든 줄에 [그만 챙기기] 또는 [목록에서 빼기]', B.every(x => x.acts.some(a => a[0] === 'stop')));
  check('자료 못 받음 → 맞춤 소식 확인 필요(거래 없음 아님)', T.board({ now, consent: 'on', loadErr: true })[0].st === 'chk' && /거래가 없다는 뜻은 아니에요/.test(T.board({ now, consent: 'on', loadErr: true })[0].last));
  let L2 = T.startTask(r.list, r.task.id, now);
  check('실행 중 → 진행 중', T.board({ now, tasks: L2 })[0].st === 'run');
  L2 = T.doneTask(L2, r.task.id, now, { ok: true, t: '오늘 챙길 소식 3개예요', mid: 'tb:1' });
  B = T.board({ now, tasks: L2 });
  check('끝 → 진행 중 · 마지막 결과 한 줄 · 다음 확인', B[0].st === 'run' && B[0].last === '오늘 챙길 소식 3개예요' && B[0].next === '내일 아침' && B[0].acts[0][0] === 'view');
  check('다음 아침이 지나면 다시 확인 필요', T.board({ now: now + 864e5, tasks: L2 })[0].st === 'chk' && T.dueTasks(L2, now + 864e5).length === 1 && T.dueTasks(L2, now).length === 0);
  check('실패 → 확인 필요(다음 때 다시)', T.board({ now, tasks: T.doneTask(L2, r.task.id, now, { ok: false }) })[0].st === 'chk');
  check('10분 넘게 멈춘 진행 중은 다시', T.dueTasks(T.startTask(T.addTask([], { k: 'cyweek' }, now).list, 'zz', now), now).length === 1);
  check('머리 한 줄', T.summary(T.board({ now, plans, KINDS })).t === '맡긴 일 3개 · 확인 필요 1개');
  /* ② 예시·버튼 */
  const ex = T.examples({}), ex2 = T.examples({ danji: [{ apt: '헬리오시티' }] });
  check('빈 상태 예시 3개(브리핑·청약·새 소식)', ex.length === 3 && ex.map(e => e.k).join() === 'brief,cyweek,news');
  check('관심 단지가 있으면 첫 예시가 그 단지 시세', ex2.length === 3 && ex2[0].k === 'q' && ex2[0].q === '헬리오시티 시세');
  const q0 = T.quick({ hour: 20 });
  check('기본 버튼 6개', q0.length === 6 && q0.some(b => b.v === '@buy_when'), q0.map(b => b.t));
  const q1 = T.quick({ hour: 8, danji: [{ apt: '헬리오시티' }], homes: [{ apt: '은마' }], topics: ['cy'], plans: [{ k: 'jeonse' }], nTasks: 2 });
  check('상황별: 아침 브리핑 → 내 단지 → 내 집 세금 → 이번 주 청약 → 전세 → 맡긴 일', q1.map(b => b.id).join() === 'brief,danji,home_tax,cyweek,jeonse,tasks', q1.map(b => b.id));
  check('버튼은 최대 6개·겹침 없음', q1.length <= 6 && new Set(q1.map(b => b.id)).size === q1.length);
  check('내 단지 시세·내 집 세금은 바로 질문', q1[1].a === 'send' && q1[1].v === '헬리오시티 시세' && q1[2].v === '은마 종부세 얼마');
  /* ③ 이번 주 청약 */
  const rows = [{ n: 'A단지(본청약)', sd: '서울특별시', g: '강남구', r1: ['20261207', '20261207'], sp: ['', ''], u: 'https://www.applyhome.co.kr/x' }, { n: 'B단지', g: '수원시', sp: ['20261210', '20261210'], pw: '20261230' }, { n: 'C단지', g: '시흥시', r1: ['20261120', '20261120'], pw: '20261208' }, { n: 'D단지', r1: ['20261220', '20261220'] }, { n: 'E단지', u: 'javascript:alert(1)', rc: ['20261201', '20261209'] }];
  const W = T.cyWeek(rows, '2026-12-05');
  check('이번 주: 접수·발표 있는 곳만, 가까운 날 순', W.list.map(x => x.n).join() === 'E단지,A단지(본청약),C단지,B단지', W.list);
  check('당첨 발표·이미 시작한 무순위 접수도', W.list.find(x => x.n === 'C단지').what === '당첨 발표' && W.list.find(x => x.n === 'E단지').d === '2026-12-05');
  check('청약홈이 아닌 주소는 버림', W.list.find(x => x.n === 'E단지').u === '');
  const WM = T.cyWeekMsg(W, '');
  check('메시지: 몇 곳·짧은 목록(최대 3 + 외 n곳)·청약 화면 링크', /4곳이에요/.test(WM.head) && WM.list.length === 4 && /외 1곳/.test(WM.list[3]) && WM.links[0].href === 'chungyak/', WM);
  check('없는 주: 없다고 말하고 공고 화면', /없어요/.test(T.cyWeekMsg(T.cyWeek([], '2026-12-05'), '').head));
  /* ④ 전문가 */
  let P = T.proAsk([], 'listing', now);
  check('버튼 → 대기 작업', P.task.st === 'wait' && P.list.length === 1);
  check('같은 종류 대기는 하나', T.proAsk(P.list, 'listing', now).list.length === 1);
  let D = T.proDone(P.list, { k: 'listing', t: '헬리오시티 84㎡ 매물 설명서', text: '본문', link: 'https://jipyebo.kr/agent/listing/?a=1' }, now + 1000);
  check('결과 → 그 대기 작업이 완료(글·링크 보관)', D.list.length === 1 && D.list[0].st === 'done' && D.list[0].text === '본문' && /^https:/.test(D.list[0].link));
  check('대기 없이 만들면 새 완료 줄', T.proDone(D.list, { k: 'weekly', text: 'x' }, now).list.length === 2);
  { const A1 = T.proAsk(D.list, 'client', now), A2 = T.proAsk(A1.list, 'sheet', now), DD = T.proDone(A2.list, { k: 'client', id: A1.task.id, text: 'y' }, now);
    check('?tb= id 로 정확히 그 작업만 완료', DD.task.id === A1.task.id && DD.list.find(x => x.id === A1.task.id).st === 'done' && DD.list.find(x => x.id === A2.task.id).st === 'wait'); }
  check('하루 넘은 대기 → 확인 필요', T.proBoard(P.list, now + 2 * 864e5)[0].st === 'chk');
  check('60일 지나면 지움 · 30개 · 위험한 주소 버림', T.cleanPro([{ id: 'a', k: 'listing', at: now - 61 * 864e5 }], now).length === 0 && T.cleanPro(Array.from({ length: 40 }, (_, i) => ({ id: 'x' + i, k: 'sheet', at: now - i })), now).length === 30 && T.cleanPro([{ id: 'a', k: 'sheet', at: now, link: 'javascript:1' }], now)[0].link === '');
  check('중개사·분양대행 버튼 세트 4개씩(손님 리포트·매물 설명서·지역 리포트 / 현장 보고서)', T.PRO_SETS.agent.length === 4 && T.PRO_SETS.bunyang.length === 4 && T.PRO_SETS.bunyang[0][0] === 'field' && T.PRO_SETS.agent.map(x => x[0]).join() === 'client,listing,weekly,sheet');
  /* ⑤ 이어 보기 */
  const code = T.makeCode();
  check('확인 코드 6자리·헷갈리는 글자 없음', /^[ACDEFGHJKLMNPQRTUVWXY34679]{6}$/.test(code), code);
  check('코드 입력: 소문자·띄어쓰기 괜찮음', T.normCode(' ' + code.slice(0, 3).toLowerCase() + ' ' + code.slice(3)) === code);
  const log = Array.from({ length: 120 }, (_, i) => i % 3 === 0 ? { id: 'c' + i, at: now - (120 - i) * 6e4, who: 'bot', card: { head: '헬리오시티 시세 ' + i, nums: [{ k: '시세', v: '29억' }], tables: [{ head: [], rows: [] }] }, links: [{ t: 'x', href: 'y' }] } : { id: 'm' + i, at: now - (120 - i) * 6e4, who: i % 2 ? 'me' : 'bot', t: '질문 ' + i + ' 송파구 아파트 시세와 세금이 궁금해요' });
  const src = { log, plans, tasks: L2, prefs: { areas: [{ g: '11710', n: '송파구', sd: '서울' }], topics: [], apts: [], t: '2026-12-01' } };
  const sealed = await T.seal(T.pack(src, now, null), code);
  check('잠근 글에 원문이 보이지 않음', /^J1[01]/.test(sealed) && !/헬리오시티|송파/.test(sealed));
  const o1 = await T.open('https://jipyebo.kr/assistant/?preview=assistant#hx=' + sealed, code.toLowerCase(), now + 60e3);
  check('맞는 코드 → 열림(대화 120개·일정·맡긴 일)', o1.ok && o1.data.log.length === 120 && o1.data.plans.length === 4 && o1.data.tasks.length === 1, o1.why);
  check('옮기는 카드는 제목·숫자만(표·링크 빼고)', o1.ok && o1.data.log[0].card && !o1.data.log[0].card.tables && !o1.data.log[0].links);
  check('틀린 코드 → code', (await T.open(sealed, code === 'AAAAAA' ? 'CCCCCC' : 'AAAAAA', now)).why === 'code');
  check('30분 지남 → old', (await T.open(sealed, code, now + 31 * 60e3)).why === 'old');
  check('엉뚱한 글 → form', (await T.open('안녕하세요', code, now)).why === 'form' && (await T.open('J1' + '1abc', code, now)).why === 'form');
  const fit = await T.sealFit(src, code, now, 'https://jipyebo.kr/assistant/#hx=', 1000);
  check('QR 주소 1,000자 안: 최근 대화부터 담음', fit && fit.n > 0 && fit.n < 120 && ('https://jipyebo.kr/assistant/#hx=' + fit.s).length <= 1000, fit && [fit.n, fit.s.length]);
  const o2 = await T.open(fit.s, code, now);
  check('QR 묶음도 열림(최근 것)', o2.ok && o2.data.log[o2.data.log.length - 1].id === 'm119');
  const M = T.merge({ log: log.slice(0, 50), plans: plans.slice(0, 1), tasks: [], prefs: null }, o1.data);
  check('합치기: 같은 id 하나·시간 순·없는 것만 더함', M.log.length === 120 && M.added.log === 70 && M.log.every((m, i) => !i || M.log[i - 1].at <= m.at) && M.added.plans === 3 && M.added.tasks === 1 && M.prefs && M.prefs.areas.length === 1);
  check('합치기: 이 기기 관심 지역이 있으면 그대로', T.merge({ log: [], plans: [], tasks: [], prefs: { t: '2026-12-02', areas: [] } }, o1.data).prefs.t === '2026-12-02');
  /* ⑥ 자동 이어 보기 꺼짐 + 서버 전송 없음 */
  check('SYNC_ENABLED=false(대표 승인 전)', T.SYNC_ENABLED === false && T.SYNC.enabled === false);
  const core = R('assets/taskboard-core.js'), ui = R('assets/taskboard.js');
  check('상태판·이어 보기 코드에 서버로 보내는 줄 없음(fetch·sendBeacon·XMLHttpRequest)', !/fetch\(|sendBeacon|XMLHttpRequest|JDJ_AGENTS/.test(core + ui));
  check('자동 이어 보기 칸은 스위치가 켜질 때만 그림', /C0\.SYNC_ENABLED \? /.test(ui));
  /* ⑦ 화면 연결 */
  const page = R('assistant/index.html');
  check('내 비서: 스크립트 ?v= 번호', /taskboard-core\.js\?v=\d+/.test(page) && /taskboard\.js\?v=\d+/.test(page));
  check('내 비서: [맡긴 일]·[다른 기기에서 이어 보기] 패널', /id="tasks"/.test(page) && /id="handoff"/.test(page) && /data-pan="tasks"/.test(page) && /data-pan="handoff"/.test(page));
  check('내 비서: 버튼 줄은 입력창 위(gch-in 안 첫째)', /form\.insertBefore\(bar, form\.firstChild\)/.test(page));
  check('내 비서: 열 때 다음 확인 지난 일 실행(질문 다시 계산은 확인 필요로)', /function runDue/.test(page) && /t\.k !== 'q'/.test(page));
  check('내 비서: QR 주소(#hx=)는 읽자마자 주소창에서 지움', /history\.replaceState\(null, '', location\.pathname \+ location\.search\)/.test(page));
  check('내 비서: [그만 챙기기]는 한 번 더 묻기', /그만 챙길까요/.test(page));
  [['agent/my/index.html', "set: 'agent'"], ['bunyang/agency/index.html', "set: 'bunyang'"]].forEach(([f, s]) => { const h = R(f); check(f + ': 상태판 + 스크립트', h.indexOf(s) >= 0 && /taskboard\.js\?v=\d+/.test(h) && /taskboard-core\.js\?v=\d+/.test(h)); });
  [['agent/listing/index.html', "proDone('listing'"], ['agent/pro/report/index.html', "proDone('client'"], ['agent/content/index.html', "proDone('weekly'"], ['agent/sheet/index.html', "proDone('sheet'"], ['bunyang/agency/index.html', "proDone('agency'"]].forEach(([f, s]) => { const h = R(f); check(f + ': 만든 결과를 상태판에', h.indexOf(s) >= 0 && /taskboard\.js\?v=\d+/.test(h)); });
  check('손님 리포트: 공유받은 화면(SH·PLAIN)에서는 남기지 않음', /!SH && !PLAIN\) JDJ_TB\.proDone\('client'/.test(R('agent/pro/report/index.html')));
  const vs = {}; ['assistant/index.html', 'agent/my/index.html', 'agent/listing/index.html', 'agent/content/index.html', 'agent/sheet/index.html', 'agent/pro/report/index.html', 'bunyang/agency/index.html'].forEach(f => (R(f).match(/taskboard(-core)?\.js\?v=\d+/g) || []).forEach(m => { const [k, v] = m.split('?v='); (vs[k] = vs[k] || new Set()).add(v); }));
  check('모든 화면이 같은 ?v= 번호', Object.values(vs).every(s => s.size === 1) && Object.keys(vs).length === 2, Object.keys(vs).map(k => k + ':' + [...vs[k]]));
  console.log(`taskboard-test: ${pass} 통과, ${fail} 실패`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
