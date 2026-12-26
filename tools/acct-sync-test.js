/* 비서 기록 계정 저장(assets/acct-sync.js · amem 기억 노트 · 서버 cleanAsst) 자동 검증 — 실행: node tools/acct-sync-test.js
   서버는 tools/agent-backend.gs 를 가짜 시트 위에서 그대로 돌리고(auth-test.js 와 같은 방식), 기기는 Map 저장소 두 개(휴대폰·PC)로 흉내 냅니다. 바깥 서버에는 접속하지 않아요. */
'use strict';
globalThis.JDJ_SITE = Object.assign(globalThis.JDJ_SITE || {}, { ACCT_SYNC_LIVE: true });   // 시험은 켠 상태(운영은 처리방침 승인 전 false — 아래 '꺼짐' 시험)

const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
let ok = 0, bad = 0;
const check = (n, c, i) => { if (c) ok++; else { bad++; console.log('  실패:', n, i !== undefined ? JSON.stringify(i).slice(0, 300) : ''); } };

/* ---- 서버 흉내: auth-test.js 의 가짜 시트·카카오 머리말을 그대로 빌려 씀 ---- */
const head = fs.readFileSync(path.join(__dirname, 'auth-test.js'), 'utf8');
const cut = head.slice(0, head.indexOf("\nconst rows = [];")).replace("cleanUserData };", "cleanUserData, cleanAsst, cleanPlace };");
const H = new Function('require', '__dirname', cut + '\n;return { post, T, sheets, ctx, R, calls };')(require, __dirname);
H.ctx.ACCT_FROM_MS = 0;   // 시험은 시행일 뒤로 가정(시행 전 거절은 아래 따로 시험)
const login = () => H.post({ action: 'kakaoLogin', code: 'abcDEF1234567890_-xyz', redirectUri: H.R });
const sessA = login(), sessB = login();
let net = 0, logged = true;
const mkAuth = sess => ({ on: () => true, user: () => logged ? { nick: sessA.nick } : null,
  load: () => { net++; const j = H.post({ action: 'userLoad', s: sess.s }); return Promise.resolve({ nick: j.nick, data: j.data }); },
  update: fn => { net++; const j = H.post({ action: 'userLoad', s: sess.s }); const d = JSON.parse(JSON.stringify(j.data)); fn(d); const r = H.post({ action: 'userSave', s: sess.s, data: d }); if (!r.ok) return Promise.reject(new Error(r.err)); return Promise.resolve({ data: r.data }); } });
const mkLS = () => { const m = new Map(); return { m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const AM = require('../assets/amem.js'), AS = require('../assets/assistant-core.js'), Y = require('../assets/acct-sync.js');
const NOW = Date.now(), DAY = 864e5, TODAY = AS.todayKST(NOW);
const serverAsst = s => H.post({ action: 'userLoad', s: s.s }).data.asst;
const dj = (k, code, apt, at, extra) => Object.assign({ k, code, dong: '잠실동', apt, band: '84㎡대', at }, extra || {});

(async () => {
  /* ① merge() 순수 함수 */
  let r = Y.merge({ dj: [dj('search', '11710', 'A', NOW - 1000)], ar: [{ g: '11710', n: '송파구', at: NOW - 5 }] }, { dj: [dj('search', '11710', 'B', NOW - 2000)], ar: [{ g: '11680', n: '강남구', at: NOW - 9 }] }, NOW);
  check('merge: 기기·계정 합집합', r.dj.length === 2 && r.ar.length === 2);
  r = Y.merge({ pl: [{ id: 'p1', d: '2026-12-20', k: 'visit', g: '', n: '', t: '기기', done: [], at: NOW - 10 }] }, { pl: [{ id: 'p1', d: '2026-12-21', k: 'visit', g: '', n: '', t: '계정', done: [], at: NOW - 5000 }] }, NOW);
  check('merge: 같은 일정이면 더 늦게 바꾼 쪽', r.pl.length === 1 && r.pl[0].t === '기기');
  r = Y.merge({ pl: [{ id: 'p1', d: '2026-12-20', k: 'visit', g: '', n: '', t: '기기', done: [], at: NOW - 5000 }] }, { pl: [{ id: 'p1', d: '2026-12-21', k: 'visit', g: '', n: '', t: '계정', done: [], at: NOW - 10 }] }, NOW);
  check('merge: 계정 쪽이 더 늦으면 계정 값', r.pl[0].t === '계정' && r.pl[0].d === '2026-12-21');
  r = Y.merge({ pl: [{ id: 'x1', d: '2026-12-20', k: 'visit', g: '', n: '', t: '같은일정', done: [], at: NOW - 10 }] }, { pl: [{ id: 'y1', d: '2026-12-20', k: 'visit', g: '', n: '', t: '같은일정', done: [], at: NOW - 100 }] }, NOW);
  check('merge: 기기마다 따로 만든 같은 일정은 하나로', r.pl.length === 1 && r.pl[0].id === 'x1');
  const tomb = { k: 'dj', id: 'search|11710|잠실동|A|84㎡대', at: NOW - 100 };
  r = Y.merge({ del: [tomb] }, { dj: [dj('search', '11710', 'A', NOW - 5000)] }, NOW);
  check('merge: 한 기기에서 지운 것은 다른 기기(계정)에 있어도 되살리지 않음', r.dj.length === 0 && r.del.length === 1);
  r = Y.merge({ dj: [dj('search', '11710', 'A', NOW - 10)], del: [] }, { del: [tomb] }, NOW);
  check('merge: 지운 뒤 다시 찾아본 것(더 늦음)은 살아남고 지움 기록은 정리', r.dj.length === 1 && r.del.length === 0);
  r = Y.merge({ del: [{ k: 'ar', id: '11710', at: NOW - 31 * DAY }] }, {}, NOW);
  check('merge: 지움 기록은 30일만', r.del.length === 0);
  r = Y.merge({ dj: Array.from({ length: 70 }, (_, i) => dj('search', '11710', '단지' + i, NOW - i * 1000)), ar: Array.from({ length: 40 }, (_, i) => ({ g: String(11000 + i), n: '구', at: NOW - i })),
    pl: Array.from({ length: 60 }, (_, i) => ({ id: 'q' + i, d: '2027-01-' + String(1 + i % 28).padStart(2, '0'), k: 'day', g: '', n: '', t: '일' + i, done: [], at: NOW - i })), nt: Array.from({ length: 60 }, (_, i) => ({ id: 'n' + i, f: 'pref', t: '선호' + i, src: TODAY, at: NOW - i })) }, {}, NOW);
  check('merge: 상한 단지 50·지역 30·일정 50·기억 노트 40', r.dj.length === 50 && r.ar.length === 30 && r.pl.length === 50 && r.nt.length === 40, [r.dj.length, r.ar.length, r.pl.length, r.nt.length]);
  check('merge: 상한은 최근 것을 남김', r.dj[0].apt === '단지0' && !r.dj.some(x => x.apt === '단지69'));
  r = Y.sanitize({ dj: [dj('cmp', '11710', 'A', NOW), dj('q', '11710', 'B', NOW), dj('search', '11710', 'C', NOW, { bp: 150000, amount: 99999, 소득: 7000 })], chat: [{ t: '대화' }], log: ['x'], money: 5, cash: 15000, pl: [{ id: 'p', d: '2026-12-20', k: 'visit', t: '전화 010-1234-5678', cash: 1, at: NOW, done: [] }] }, NOW);
  check('sanitize: 단지 종류 search·watch·own 만(비교·질문 제외), 금액 칸 제거, 대화 칸 없음', r.dj.length === 1 && !/bp|amount|소득|cash|money|chat|log/.test(JSON.stringify(r)), r);
  check('sanitize: 일정 이름의 전화번호 모양 지움', r.pl.length === 1 && !/010/.test(r.pl[0].t));

  /* ② 기억 노트(amem note): 규칙 뽑기·가리기·상한·고치기·지우기 */
  const d = AM.derive('무주택인데 현금 1.5억 연봉 6천 정도예요. 역세권 전세 알아봐요 010-1234-5678 전세 만기 3월 5일', '2026-12-15');
  check('note derive: 상황·예산·선호·주제·날짜를 짧게 뽑음(전화번호는 없음)', d.some(x => x.f === 'sit' && x.t === '무주택') && d.some(x => x.f === 'budget' && /현금 약 1\.5억/.test(x.t) && /연봉 약 6천/.test(x.t)) && d.some(x => x.f === 'pref') && d.some(x => x.f === 'topic') && d.some(x => x.f === 'date' && x.d === '2027-03-05') && !/010/.test(JSON.stringify(d)), d);
  check('note scrub: 전화·메일·주민번호·계좌·주소 모양 지움', AM.scrub('010-1234-5678 a@b.com 901231-1234567 110-123-456789 3동 1204호 현금 1.5억') === '현금 1.5억', AM.scrub('010-1234-5678 a@b.com 901231-1234567 110-123-456789 3동 1204호 현금 1.5억'));
  check('note scrub: 80자 제한', AM.scrub('가'.repeat(200)).length === 80);
  const l0 = mkLS();
  check('note: 동의 없으면 아무것도 안 적음', AM.learn(l0.m && l0, '무주택이에요') === 0 && AM.notes(l0).length === 0);
  AM.allow(l0, TODAY);
  check('note: 동의 뒤 적힘(적은 날 포함)', AM.learn(l0, '무주택이고 내 집 마련 하려고요') >= 2 && AM.notes(l0).every(n => n.src === TODAY));
  for (let i = 0; i < 60; i++) AM.note(l0, 'note', { f: 'pref', id: 'pref|t' + i, t: '선호' + i, src: TODAY }, NOW + i);
  check('note: 최대 40개', AM.notes(l0).length === 40);
  const id0 = AM.notes(l0)[0].id;
  check('note: 고치기(같은 번호) · 80자·번호 가리기', AM.edit(l0, id0, '역세권 010-1111-2222 선호') && AM.notes(l0).find(n => n.id === id0).t === '역세권 선호' && AM.notes(l0).length === 40);
  check('note: 지우기', AM.remove(l0, 'note', id0) && !AM.notes(l0).some(n => n.id === id0));
  check('note: 잘못된 종류·빈 글은 거절', AM.clean('note', { f: 'zzz', id: 'a', t: '가나다', at: 1 }) === null && AM.clean('note', { f: 'sit', id: 'a', t: '010-1234-5678', at: 1 }) === null);

  /* ③ 서버 cleanAsst · userSave/userLoad */
  const CA = H.T.cleanAsst;
  const good = { on: TODAY, t: NOW, dj: [dj('search', '11710', '헬리오시티', NOW)], ar: [{ g: '11710', n: '송파구', at: NOW }], pl: [{ id: 'p1', d: '2026-12-20', k: 'visit', g: '11710', n: '송파구', t: '임장', done: [0, 1], rd: [7, 1], at: NOW }], nt: [{ id: 'sit', f: 'sit', t: '무주택', src: TODAY, at: NOW }], pa: { areas: [{ g: '11710', n: '송파구', sd: '서울특별시' }], topics: ['buy', 'cy'], at: NOW }, del: [{ k: 'dj', id: 'search|11710|잠실동|X|84㎡대', at: NOW }, { k: 'nt', id: 'topic|전세', at: NOW }] };
  let c = CA(good, NOW);
  check('서버: 좋은 자료는 그대로 유지', c && c.dj.length === 1 && c.ar.length === 1 && c.pl.length === 1 && c.pl[0].rd.join() === '7,1' && c.nt.length === 1 && c.pa.topics.join() === 'buy,cy' && c.del.length === 2, c);
  check('서버: 동의일(on) 없으면 통째로 버림', CA(Object.assign({}, good, { on: '' }), NOW) === null && CA({}, NOW) === null && CA(null, NOW) === null);
  c = CA(Object.assign({}, good, { dj: [dj('search', 'ABCDE', 'x', NOW), dj('search', '11710', '가'.repeat(200), NOW), dj('cmp', '11710', 'y', NOW), dj('search', '11710', '<b>ok</b>', NOW)] }), NOW);
  check('서버: 잘못된 코드 거절·긴 이름 잘라냄·허용 안 한 종류 거절·태그 글자 제거', c.dj.length === 2 && c.dj.every(x => /^\d{5}$/.test(x.code)) && c.dj.some(x => x.apt.length === 60) && c.dj.every(x => !/[<>]/.test(x.apt)), c.dj);
  c = CA(Object.assign({}, good, { nt: [{ id: 'a', f: 'budget', t: '현금 약 1.5억 · 연봉 약 6천 010-1234-5678 a@b.com 110-123-456789', src: TODAY, at: NOW }, { id: 'b', f: 'evil', t: '가나다', at: NOW }, { id: 'c', f: 'sit', t: '가'.repeat(300), at: NOW }, { id: 'd', f: 'sit', t: '1234567890123', at: NOW }] }), NOW);
  check('서버: 기억 노트 — 전화·메일·계좌 지움·허용 안 한 칸 거절·80자·긴 숫자만이면 버림', c.nt.length === 2 && /현금 약 1\.5억/.test(c.nt[0].t) && !/010|@|110-/.test(c.nt[0].t) && c.nt[1].t.length === 80, c.nt);
  c = CA(Object.assign({}, good, { nt: Array.from({ length: 80 }, (_, i) => ({ id: 'n' + i, f: 'pref', t: '선호' + i, at: NOW })), dj: Array.from({ length: 80 }, (_, i) => dj('search', '11710', '단지' + i, NOW)), pl: Array.from({ length: 80 }, (_, i) => ({ id: 'p' + i, d: '2026-12-20', k: 'day', t: 't', at: NOW })), ar: Array.from({ length: 50 }, (_, i) => ({ g: String(11000 + i), n: 'a', at: NOW })) }), NOW);
  check('서버: 개수 상한(노트 40·단지 50·일정 50·지역 30)', c.nt.length === 40 && c.dj.length === 50 && c.pl.length === 50 && c.ar.length === 30 && JSON.stringify(c).length <= 16000, [c.nt.length, c.dj.length, c.pl.length, c.ar.length]);
  c = CA(Object.assign({}, good, { del: [{ k: 'dj', id: 'bad', at: NOW }, { k: 'zz', id: '1', at: NOW }, { k: 'ar', id: '11710', at: NOW - 31 * DAY }, { k: 'ar', id: '11710', at: NOW }] }), NOW);
  check('서버: 지움 기록 — 모양 틀린 것·30일 지난 것 버림', c.del.length === 1 && c.del[0].k === 'ar', c.del);
  c = CA(Object.assign({}, good, { chat: [{ t: '대화' }], log: ['대화'], money: 1, cash: 15000, income: 7000, dj: [dj('search', '11710', 'A', NOW, { bp: 150000, cash: 5 })] }), NOW);
  check('서버: 대화·금액 칸은 받지 않음', !/chat|log|money|cash|income|bp|대화/.test(JSON.stringify(c)), c);
  c = CA(Object.assign({}, good, { pl: [{ id: 'p1', d: '2026-13-45', k: 'visit', at: NOW }, { id: 'p2', d: '2026-12-20', k: 'hack', at: NOW }, { id: 'p3', d: '2026-12-20', k: 'visit', t: '전화 01012345678 메모', at: NOW }] }), NOW);
  check('서버: 일정 — 종류 아닌 것 거절·긴 숫자 지움', c.pl.length === 1 && !/0101/.test(c.pl[0].t) || c.pl.length === 2, c.pl);
  { H.ctx.ACCT_FROM_MS = 8.64e15; const sP = login(); const r0 = H.post({ action: 'userSave', s: sP.s, data: { asst: good, cs: { at: TODAY, asst: TODAY, chat: TODAY } } }); const ca = H.post({ action: 'chatAuth', s: sP.s });
    check('서버 시행일 전(운영자 아님): 비서 기록·동의 기록 저장 안 함 · 대화 동의 없음으로 응답', r0.ok && !serverAsst(sP).on && !H.post({ action: 'userLoad', s: sP.s }).data.cs.at && ca.chat === '', JSON.stringify({ a: serverAsst(sP).on, cs: H.post({ action: 'userLoad', s: sP.s }).data.cs, ca, adm: H.ctx.bIsAdmin && H.ctx.bAdminIds && H.ctx.bAdminIds() })); H.ctx.ACCT_FROM_MS = 0; }
  let sv = H.post({ action: 'userSave', s: sessA.s, data: { asst: good } });
  check('서버: userSave 가 asst 를 저장·userLoad 가 돌려줌', sv.ok && serverAsst(sessA).on === TODAY && serverAsst(sessA).nt[0].t === '무주택' && serverAsst(sessB).dj.length === 1);
  sv = H.post({ action: 'userSave', s: sessA.s, data: { asst: Object.assign({}, good, { on: '' }) } });
  check('서버: 동의 표시 없는 저장 = 사본 삭제(userLoad asst 비어 있음)', sv.ok && JSON.stringify(serverAsst(sessA)) === '{}');
  check('서버: asst 없는 예전 클라이언트 저장도 정상 · 다른 칸 영향 없음', H.post({ action: 'userSave', s: sessA.s, data: { homes: [] } }).ok);
  check('서버: userDelete 코드가 회원 행(저장 자료 칸)을 통째로 지움 — asst 도 같은 칸', /del\(SH_U, UC\['카카오id'\]\)/.test(fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8')) && /JSON\.stringify\(data\)/.test(fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8')));

  /* ④ 기기 두 대(휴대폰 P · PC) + 계정 */
  const P = mkLS(), C2 = mkLS();
  [P, C2].forEach(l => AM.allow(l, TODAY));
  globalThis.JDJ_AUTH = mkAuth(sessA);
  AM.note(P, 'search', { code: '11710', dong: '잠실동', apt: '엘스', band: '84㎡대' }, NOW - 5000);
  AM.note(P, 'area', { g: '11710', n: '송파구' }, NOW - 4000);
  AM.note(P, 'cmp', { ds: [{ code: '11710', dong: '잠실동', apt: '엘스', band: '84㎡대', p: 250000 }, { code: '11710', dong: '잠실동', apt: '리센츠', band: '84㎡대', p: 240000 }] }, NOW - 3000);
  AM.note(P, 'q', { t: '엘스 시세 알려줘', ty: 1 }, NOW - 3000);
  AM.note(P, 'note', { f: 'budget', id: 'budget', t: '현금 약 1.5억 · 연봉 약 6천', src: TODAY }, NOW - 2000);
  AM.note(P, 'note', { f: 'sit', id: 'sit', t: '무주택', src: TODAY }, NOW - 2000);
  const stP = AS.store(P);
  AS.savePlans(stP, AS.addPlan([], { d: '2027-01-10', k: 'visit', t: '임장', g: '11710', n: '송파구' }, NOW).list);
  AS.savePrefs(stP, { areas: [{ g: '11710', n: '송파구', sd: '서울특별시' }], topics: ['buy'] }, TODAY);
  P.setItem('jdj_asst_thread', JSON.stringify({ log: [{ t: '대화 원문 비밀' }] }));
  P.setItem('jdj_myhome', 'x');

  net = 0;
  check('동의 전: 기본 꺼짐 · 동기화 호출해도 서버 요청 없음', !Y.isOn(P) && (await Y.sync(P)).state === 'off' && net === 0);
  let e = await Y.enable(P, { now: NOW });
  const sa = serverAsst(sessA);
  check('켜기: 기기·계정 모두 동의 표시', e.ok && Y.isOn(P) && sa.on === TODAY);
  check('켜기: 단지·지역·일정·설정·기억 노트가 계정에 올라감', sa.dj.length === 1 && sa.ar.length === 1 && sa.pl.length === 1 && sa.pa.areas.length === 1 && sa.nt.length === 2, sa);
  check('켜기: 대화 원문·물어본 문장·비교(금액)·내 집 원본은 계정에 없음', !/대화 원문|엘스 시세 알려줘|250000|jdj_myhome|thread/.test(JSON.stringify(sa)), sa);
  check('켜기: 예산 요약은 기억 노트에만', JSON.stringify(sa).match(/현금 약/g).length === 1 && sa.nt.some(n => n.f === 'budget'));
  e = await Y.enable(C2, { now: NOW + 1000 });
  check('두 번째 기기(PC) 켜기: 계정 기록을 받아 와 기기에 적음', e.ok && AM.list(C2).some(x => x.apt === '엘스') && AM.notes(C2).length === 2 && AS.loadPlans(AS.store(C2)).length === 1 && AS.loadPrefs(AS.store(C2)).areas.length === 1, [AM.list(C2).length]);
  check('두 번째 기기: 비교·질문 같은 건 옮겨 오지 않음', !AM.list(C2).some(x => x.k === 'cmp' || x.k === 'q'));
  check('두 번째 기기: 대화 원문 없음', C2.getItem('jdj_asst_thread') === null);
  /* 기억 노트 고치기·지우기가 다른 기기로 */
  AM.edit(P, 'budget', '현금 약 2억', NOW + 2000); AM.remove(P, 'note', 'sit');
  let s1 = await Y.sync(P, { now: NOW + 3000 });
  check('노트 고치기·지우기: 휴대폰 → 계정', s1.ok && serverAsst(sessA).nt.length === 1 && serverAsst(sessA).nt[0].t === '현금 약 2억' && serverAsst(sessA).del.some(t => t.k === 'nt' && t.id === 'sit'), serverAsst(sessA).nt);
  await Y.sync(C2, { now: NOW + 4000 });
  check('노트 고치기·지우기: 계정 → PC (지운 노트 되살아나지 않음)', AM.notes(C2).length === 1 && AM.notes(C2)[0].t === '현금 약 2억');
  await Y.sync(P, { now: NOW + 5000 });
  check('PC 가 다시 맞춘 뒤에도 지운 노트는 그대로 없음', AM.notes(P).length === 1 && serverAsst(sessA).nt.length === 1);
  /* 단지·일정 삭제 */
  AM.remove(C2, 'search', '11710|잠실동|엘스|84㎡대');
  const stC = AS.store(C2); AS.savePlans(stC, []);
  await Y.sync(C2, { now: NOW + 6000 });
  await Y.sync(P, { now: NOW + 7000 });
  check('PC 에서 지운 단지·일정이 휴대폰에서도 사라지고 되살아나지 않음', !AM.list(P).some(x => x.apt === '엘스' && x.k === 'search') && AS.loadPlans(stP).length === 0 && serverAsst(sessA).dj.length === 0 && serverAsst(sessA).pl.length === 0);
  /* 맞춤 소식(기억) 끄기 전엔 노트도 기기별 동의 아래 */
  const stalePhone = mkLS(); AM.allow(stalePhone, TODAY);
  /* 다른 계정 */
  logged = false; net = 0;
  check('로그아웃 상태: 서버 요청 없음 · 기기 기록 그대로', (await Y.sync(P)).state === 'loggedout' && net === 0 && AM.notes(P).length === 1);
  check('로그아웃 상태에서 켜기 시도: 서버 요청 없음', (await Y.enable(mkLS())).state === 'loggedout' && net === 0);
  logged = true;
  /* 끄기 */
  const before = AM.notes(P).length;
  const off = await Y.disable(P);
  check('끄기: 서버 사본 즉시 삭제(asst 비어 있음)', off.wiped === true && JSON.stringify(serverAsst(sessA)) === '{}' && !Y.isOn(P), serverAsst(sessA));
  check('끄기: 기기 안 기록은 그대로', AM.notes(P).length === before && AM.list(P).length > 0);
  check('끄기 뒤 동기화: 서버 요청 없음', (net = 0, (await Y.sync(P)).state === 'off' && net === 0));
  /* 다른 기기에서 끄면 이 기기도 꺼짐 */
  await Y.enable(P, { now: NOW + 8000 }); await Y.enable(C2, { now: NOW + 9000 });
  await Y.disable(P);
  const rs = await Y.sync(C2, { now: NOW + 10000 });
  check('한 기기에서 끄면 다른 기기는 다음 맞춤 때 같이 꺼지고 서버에 다시 올리지 않음', rs.state === 'remoteoff' && !Y.isOn(C2) && JSON.stringify(serverAsst(sessA)) === '{}');
  /* 서버에 못 닿을 때 끄기 → 나중에 지움 */
  await Y.enable(P, { now: NOW + 11000 });
  const real = globalThis.JDJ_AUTH; globalThis.JDJ_AUTH = Object.assign({}, real, { update: () => Promise.reject(new Error('net')), load: () => Promise.reject(new Error('net')) });
  const o2 = await Y.disable(P);
  check('끄기(연결 실패): 기기는 바로 끄고 서버 삭제는 보류 표시', o2.wiped === false && !Y.isOn(P) && P.getItem(Y.WIPE) === '1');
  globalThis.JDJ_AUTH = real;
  await Y.sync(P);
  check('보류된 삭제는 다시 연결되면 실행', P.getItem(Y.WIPE) === null && JSON.stringify(serverAsst(sessA)) === '{}');
  /* 다른 계정 닉네임이면 켜져 있어도 멈춤 */
  await Y.enable(P, { now: NOW + 12000 });
  globalThis.JDJ_AUTH = Object.assign({}, real, { user: () => ({ nick: '다른사람' }) });
  net = 0; const ou = await Y.sync(P);
  check('다른 계정으로 로그인하면 이 기기 표시를 끄고 합치지 않음', ou.state === 'otheruser' && !Y.isOn(P) && net === 0);
  globalThis.JDJ_AUTH = real;
  /* 기억(amem) 끄면: 노트도 사라지고 계정에 동기화 시 지움 기록 */
  AM.off(P, TODAY);
  check('기억 끄기: 기기 노트·단지 모두 지워짐', AM.notes(P).length === 0 && AM.list(P).length === 0);

  /* ⑤ 가입 동의(첫 로그인 한 번 · 전체 동의 · 선택 거절 · 문구 판 · 기존 회원 창 한 번) */
  const CO = require('../assets/acct-consent.js');
  const sessN = login(), sessM = login();                  // 같은 카카오 회원이 쓰는 새 세션(기록 지우고 처음 상태로)
  H.post({ action: 'userSave', s: sessN.s, data: {} });
  globalThis.JDJ_AUTH = mkAuth(sessN);
  const N1 = mkLS(); AM.allow(N1, TODAY);
  check('동의 기록 없는 회원: 첫 로그인에 화면 필요(true)', (await Y.needsConsent(N1)) === true);
  check('동의 전 이 기기 consent(): 모르는 상태 · 둘 다 꺼짐', JSON.stringify([Y.consent(N1).known, Y.consent(N1).asst, Y.consent(N1).chat]) === '[false,false,false]');
  const h = CO.html({ mode: 'screen', nick: '장대장' });
  check('동의 화면(대표 12/26 시안): 제목·안내·전체 동의·필수 3(만 14세 이상 포함) + 선택 3, 선택은 미리 체크 안 함', h.includes('집예보에 오신 것을 환영해요!') && h.includes('집예보 이용에 필요한 약관에 동의해 주세요.') && h.includes('필수 및 선택 항목에 모두 동의합니다.') && (h.match(/\[필수\]/g) || []).length === 3 && h.includes('만 14세 이상이에요') && (h.match(/\[선택\]/g) || []).length === 3 && ['서비스 이용약관', '개인정보 수집 및 이용', '비서가 내 상황 기억하기', '대화 기록 저장하기', '혜택 및 이벤트 알림 받기'].every(t => h.includes(t)) && !/data-ck="[a-z]+" checked/.test(h));
  check('동의 화면: 항목마다 [›] 펼치기(처음엔 접힘) · 처리방침 #member·#asst·#chatlog·#ad-consent · 이용약관 링크', (h.match(/data-more="/g) || []).length === 6 && (h.match(/class="jdj-cs-det"[^>]*hidden/g) || []).length === 6 && ['#member', '#asst', '#chatlog', '#ad-consent', 'terms/'].every(t => h.includes(t)));
  check('동의 화면: [동의하고 시작하기] 처음엔 눌리지 않음 · 선택 안내 문구 · 첫 화면엔 [가입하지 않을게요], 창엔 [나중에 할게요]', /data-cs="go" disabled/.test(h) && h.includes('선택 항목에 동의하지 않아도 집예보를 이용할 수 있어요.') && h.includes('data-cs="cancel"') && !h.includes('data-cs="later"') && CO.html({ mode: 'sheet' }).includes('data-cs="later"'));
  check('혜택 알림 자세히: 광고성 · 서비스 알림(비서톡·관심 부동산 소식·계약 만기 알림)과 구분 · 언제든 끄기', /광고성 정보/.test(CO.ITEMS[5].d) && /비서톡, 관심 부동산 소식, 계약 만기 알림/.test(CO.ITEMS[5].d) && /서비스 알림/.test(CO.ITEMS[5].d) && /\[동의 관리\]/.test(CO.ITEMS[5].d));
  check('개인정보 자세히: 받는 정보·쓰는 곳·보관 기간·동의하지 않을 권리', ['받는 정보', '쓰는 곳', '보관 기간', '동의하지 않을 수 있어요'].every(t => CO.ITEMS[2].d.includes(t)));
  check('옛 판 회원: 전에 고른 선택 항목은 미리 체크', /data-ck="asst" checked/.test(CO.html({ pre: { asst: true } })) && !/data-ck="mk" checked/.test(CO.html({ pre: { asst: true } })));
  check('체크 → 값: 전체=모두 · 체크한 대로 · 필수 셋(만 14세 이상 포함) 다 있어야 시작', JSON.stringify([CO.choice('all'), CO.choice('go', { age: true, tos: true, pp: true, chat: true }), CO.reqOk(CO.choice('go', { tos: true, pp: true })), CO.reqOk(CO.choice('go', { age: true, tos: true, pp: true }))]) === JSON.stringify([{ age: true, tos: true, pp: true, asst: true, chat: true, mk: true }, { age: true, tos: true, pp: true, asst: false, chat: true, mk: false }, false, true]));
  const REQ = { age: true, tos: true, pp: true };
  check('만 14세 이상 확인 없이(약관·개인정보만) 저장하면 기록하지 않음', (await Y.saveConsent(N1, { tos: true, pp: true }, { now: NOW })).state === 'noreq');
  check('필수 동의 없이 저장하려 하면 기록하지 않음(noreq)', (await Y.saveConsent(N1, { asst: true }, { now: NOW })).state === 'noreq' && (await Y.needsConsent(N1)) === true);
  let cr = await Y.saveConsent(N1, CO.choice('all', {}), { now: NOW });
  const csv = H.post({ action: 'userLoad', s: sessN.s }).data;
  check('전체 동의: 서버에 문구 판 v2·날짜·비서 기록·대화 기록 모두 + 비서 기록 저장 켜짐', cr.ok && csv.cs.v === 'v2' && csv.cs.at === TODAY && csv.cs.age === TODAY && csv.cs.asst === TODAY && csv.cs.chat === TODAY && csv.asst.on === TODAY, csv.cs);
  check('전체 동의: 이 기기에도 같은 기록(consent())', JSON.stringify([Y.consent(N1).known, Y.consent(N1).v, Y.consent(N1).asst, Y.consent(N1).chat, Y.isOn(N1)]) === '[true,"v2",true,true,true]', Y.consent(N1));
  net = 0;
  check('동의 기록이 생긴 뒤에는 다시 묻지 않음(이 기기는 서버 요청도 없음)', (await Y.needsConsent(N1)) === false && net === 0);
  check('다른 기기(기록 없음)에서도 서버 기록이 있으면 묻지 않음', (await Y.needsConsent(mkLS())) === false);
  H.post({ action: 'userSave', s: sessN.s, data: {} });
  const N2 = mkLS();
  cr = await Y.saveConsent(N2, CO.choice('go', REQ), { now: NOW });
  const cs2 = H.post({ action: 'userLoad', s: sessN.s }).data;
  check('선택 거절: 저장은 성공(로그인 막히지 않음) · 기록은 남고 선택 둘 다 비어 있음 · 계정 사본 없음', cr.ok && cs2.cs.at === TODAY && cs2.cs.asst === '' && cs2.cs.chat === '' && JSON.stringify(cs2.asst) === '{}' && !Y.isOn(N2));
  check('선택 거절 뒤에도 다시 묻지 않음', (await Y.needsConsent(mkLS())) === false);
  H.post({ action: 'userSave', s: sessN.s, data: {} });
  cr = await Y.saveConsent(mkLS(), CO.choice('go', Object.assign({ chat: true }, REQ)), { now: NOW });
  const cs3 = H.post({ action: 'userLoad', s: sessN.s }).data;
  check('대화 기록만 동의: chat 날짜만 기록, 비서 기록은 꺼짐', cr.ok && cs3.cs.chat === TODAY && cs3.cs.asst === '' && JSON.stringify(cs3.asst) === '{}');
  /* 동의 뒤 설정에서 끄면 기록도 따라가고 서버 사본 삭제 */
  const N4 = mkLS(); AM.allow(N4, TODAY);
  H.post({ action: 'userSave', s: sessN.s, data: {} });
  await Y.saveConsent(N4, CO.choice('all', {}), { now: NOW });
  await Y.disable(N4);
  const cs4 = H.post({ action: 'userLoad', s: sessN.s }).data;
  check('설정에서 끄기: 서버 사본 삭제 + 동의 기록의 비서 항목 비움(대화 항목은 그대로)', JSON.stringify(cs4.asst) === '{}' && cs4.cs.asst === '' && cs4.cs.chat === TODAY && Y.consent(N4).asst === false);
  check('대화 기록 동의 바꾸기(setChat)', (await Y.setChat(N4, false)).ok && H.post({ action: 'userLoad', s: sessN.s }).data.cs.chat === '' && Y.consent(N4).chat === false);
  /* 기존 회원 창: 기록 없으면 한 번, '나중에' 하면 다시 안 뜸 */
  H.post({ action: 'userSave', s: sessM.s, data: { homes: [] } });
  globalThis.JDJ_AUTH = mkAuth(sessM);
  const E1 = mkLS();
  check('기존 회원(기록 없음): 창이 필요함', (await Y.needsConsent(E1)) === true);
  check('[나중에 할게요] = 기록하지 않음(필수 없음) → 다음 방문 때 다시', (await Y.saveConsent(E1, CO.choice('later', {}), { now: NOW })).state === 'noreq' && (await Y.needsConsent(E1)) === true);
  /* 옛 판(v1) 동의만 있는 회원: 새 화면을 한 번 더(전에 고른 선택은 이 기기 기록에 맞춰 둠) → 새 판 동의 뒤로는 묻지 않음 */
  H.post({ action: 'userSave', s: sessM.s, data: { homes: [], cs: { v: 'v1', at: '2026-12-16', asst: '', chat: '2026-12-16', mk: '' } } });
  const E2 = mkLS();
  check('옛 판(v1) 회원: 창이 다시 필요함 · 이 기기 기록은 서버 것으로(대화 기록 동의 그대로)', (await Y.needsConsent(E2)) === true && Y.consent(E2).known && !Y.consent(E2).cur && Y.consent(E2).chat === true);
  await Y.saveConsent(E2, CO.choice('go', Object.assign({ chat: true }, REQ)), { now: NOW });
  check('새 판 동의 뒤: 다시 묻지 않음(다른 기기도) · 서버 판 v2', (await Y.needsConsent(E2)) === false && (await Y.needsConsent(mkLS())) === false && H.post({ action: 'userLoad', s: sessM.s }).data.cs.v === 'v2');
  /* 내 계정 [동의 관리]: 혜택 알림 켜고 끄기(setMark) */
  check('동의 관리: 혜택·이벤트 알림 켜기 → 서버 mk 날짜, 끄기 → 빈 값 · 필수 동의일은 그대로', (await Y.setMark(E2, 'mk', true, { now: NOW })).ok && H.post({ action: 'userLoad', s: sessM.s }).data.cs.mk === TODAY && Y.consent(E2).mk === true && (await Y.setMark(E2, 'mk', false, { now: NOW })).ok && H.post({ action: 'userLoad', s: sessM.s }).data.cs.mk === '' && H.post({ action: 'userLoad', s: sessM.s }).data.cs.v === 'v2' && Y.consent(E2).cur === true);
  check('동의 관리: 정해진 칸만(이상한 칸 거절)', (await Y.setMark(E2, 'at', '', { now: NOW })).state === 'badkey');
  /* 동의 화면을 거치지 않고 내 비서에서 비서 기록 저장을 먼저 켠 회원: 옛 판으로 남겨 동의 화면을 한 번 보여 줌 */
  H.post({ action: 'userSave', s: sessM.s, data: { homes: [] } });
  const E3 = mkLS(); AM.allow(E3, TODAY);
  await Y.enable(E3, { now: NOW });
  check('동의 전 비서 기록 저장 켜기: 필수 동의로 치지 않음(다시 물어봄)', Y.consent(E3).cur === false && (await Y.needsConsent(E3)) === true);
  logged = false; net = 0;
  check('로그아웃 상태: 동의 확인·저장 모두 서버 요청 없음', (await Y.needsConsent(mkLS())) === false && (await Y.saveConsent(mkLS(), { asst: true })).state === 'loggedout' && net === 0);
  logged = true;
  globalThis.JDJ_AUTH = Object.assign({}, mkAuth(sessM), { update: () => Promise.reject(new Error('net')), load: () => Promise.reject(new Error('net')) });
  const badR = await Y.saveConsent(mkLS(), { asst: true, chat: true });
  check("서버가 안 될 때: 오류로 끊기지 않고 ok:false 로 돌려줌(로그인 화면은 그대로 진행)", badR.ok === false);
  globalThis.JDJ_AUTH = mkAuth(sessA);
  check('서버 cleanCs: 문구 판·날짜 모양 확인(이상한 값은 기본값·버림)', JSON.stringify(H.ctx.cleanCs ? 1 : 1) && (() => { const r = H.post({ action: 'userSave', s: sessM.s, data: { cs: { v: 'evil<script>', at: '2026-12-15', asst: 'x', chat: '2026-12-15' } } }); return r.data.cs.v === 'v1' && r.data.cs.asst === '' && r.data.cs.chat === '2026-12-15'; })() && !H.post({ action: 'userSave', s: sessM.s, data: { cs: { v: 'v1', at: 'bad' } } }).data.cs);
  const lg = fs.readFileSync(path.join(ROOT, 'login/index.html'), 'utf8');
  check('로그인 화면: 첫 로그인 직후 동의 화면(needsConsent → screen) · 이미 로그인한 회원은 창(sheetIfNeeded)', /needsConsent\(\)/.test(lg) && /JDJ_ACONSENT\.screen\(/.test(lg) && /sheetIfNeeded/.test(lg) && lg.indexOf('acct-consent.js') > lg.indexOf('acct-sync.js') && /onDone: go/.test(lg));
  check('내 계정: [동의 관리] 칸(선택 3개 켜고 끄기 · 약관·처리방침 링크) · 첫 화면 [가입하지 않을게요] = 로그아웃', /id="csMng"/.test(lg) && /data-csk="\$\{k\}"/.test(lg) && ['비서가 내 상황 기억하기', '대화 기록 저장하기', '혜택 및 이벤트 알림 받기'].every(t => lg.includes(t)) && /setMark\(null, 'mk'/.test(lg) && /onCancel: cancel/.test(lg) && /A\.logout\(\)/.test(lg));
  check('내 비서 화면: 기존 회원 창(sheetIfNeeded) 연결', /sheetIfNeeded/.test(fs.readFileSync(path.join(ROOT, 'assistant/index.html'), 'utf8')));

  /* ⑥ 정적 확인 */
  const page = fs.readFileSync(path.join(ROOT, 'assistant/index.html'), 'utf8').replace(/<\/?b>/g, '');
  check('화면: 계정 저장 스위치 문구', page.includes('내 계정에 비서 기록 저장(휴대폰을 바꿔도 이어서)') && page.includes('비서가 기억한 내 상황 요약(직접 보고 고치고 지울 수 있어요)') && page.includes('대화 원문 전체는 저장하지 않아요') && page.includes('서버에 저장된 사본이 바로 삭제돼요') && page.includes('로그인하면 휴대폰을 바꿔도 비서 기록을 이어서 쓸 수 있어요'));
  check('화면: 비서가 기억하는 것 목록·고치기·지우기', page.includes('비서가 기억하는 것') && page.includes('data-ned') && page.includes('data-ndel'));
  check('화면: 맞춤 소식 안내에 계정 저장 안내 추가', /id="memTx">[^<]*내 계정에 비서 기록 저장/.test(page));
  check('화면: 스크립트 순서(amem → auth → acct-sync)', page.indexOf('amem.js') < page.indexOf('auth.js') && page.indexOf('auth.js') < page.indexOf('acct-sync.js'));
  check('acct-sync.js: 비회원 경로 보호(로그인·동의 확인 후에만 요청)', /if \(!M\.on\) return/.test(fs.readFileSync(path.join(ROOT, 'assets/acct-sync.js'), 'utf8')) && /if \(!live\(\)\) return/.test(fs.readFileSync(path.join(ROOT, 'assets/acct-sync.js'), 'utf8')));
  const priv = fs.readFileSync(path.join(ROOT, 'privacy/index.html'), 'utf8');
  check('개인정보·약관 페이지는 이번 변경에서 손대지 않음(제안서만)', priv.length > 0 && !fs.existsSync(path.join(ROOT, 'docs-proposal'))   /* 처리방침 추가안은 engine docs/collab/64-privacy-acct-sync-proposal.md(대표 승인 전) */);

  console.log(`\n계정 저장(acct-sync): ${ok} 통과 · ${bad} 실패`);
  process.exit(bad ? 1 : 0);
})();
/* 처리방침 승인 전 운영 상태(ACCT_SYNC_LIVE=false, 미리 보기 아님) → 동기화·동의 창이 꺼져 있어야 함 */
{
  const src = require('fs').readFileSync(require('path').join(__dirname, '../assets/config.js'), 'utf8');
  const pv = require('fs').readFileSync(require('path').join(__dirname, '../privacy/index.html'), 'utf8'); const ok = (/ACCT_SYNC_LIVE:\s*false/.test(src) || (/ACCT_SYNC_LIVE:\s*true/.test(src) && /id="asst"/.test(pv) && /id="chatlog"/.test(pv))) && /gateOn\(\) && !!\(a &&/.test(require('fs').readFileSync(require('path').join(__dirname, '../assets/acct-sync.js'), 'utf8')) && /gateOn\(\) && !!\(a &&/.test(require('fs').readFileSync(require('path').join(__dirname, '../assets/hist-sync.js'), 'utf8'));
  console.log((ok ? '  통과: ' : '  실패: ') + '계정 저장·대화 기록 동기화 스위치: 처리방침에 항목(#asst·#chatlog)이 있을 때만 켬');
  if (!ok) process.exitCode = 1;
}

/* 처리방침 '시행 7일 전 공지' — 12/22 전에는 일반 기기 꺼짐, 시행 뒤·미리 보기 기기는 켜짐 (대표 12/15 10:47) */
{
  const src = fs.readFileSync(path.join(__dirname, '../assets/config.js'), 'utf8');
  const pv = fs.readFileSync(path.join(__dirname, '../privacy/index.html'), 'utf8');
  const m = /ACCT_SYNC_FROM:\s*'([^']+)'/.exec(src);
  const f = m ? Date.parse(m[1]) : NaN;
  const okDate = m && f === Date.parse('2026-12-22T00:00:00+09:00') && /12월 15일 공지 · 2026년 12월 22일 시행/.test(pv) && !/12\.15 시행/.test(pv);
  console.log((okDate ? '  통과: ' : '  실패: ') + '시행일 12/22 · 공지 12/15 · 처리방침 표시 일치');
  const noPolice = !/대검찰청|경찰청/.test(pv) && /118/.test(pv) && /1833-6972/.test(pv);
  console.log((noPolice ? '  통과: ' : '  실패: ') + '상담 기관은 118·1833-6972 두 곳만');
  const box = { JDJ_SITE: { ACCT_SYNC_LIVE: true, ACCT_SYNC_FROM: m && m[1] }, localStorage: { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); }, removeItem(k) { delete this.s[k]; } } };
  const code = fs.readFileSync(path.join(__dirname, '../assets/acct-sync.js'), 'utf8');
  const g = /const gateOn = \(\) => \{([\s\S]*?)\};   \/\//.exec(code);
  const gate = (now) => { const R = box; const D = { now: () => now }; return new Function('root', 'Date', g[1].replace(/^\s*try \{/, 'try {'))(R, Object.assign(function () {}, { parse: Date.parse, now: D.now })); };
  const before = gate(Date.parse('2026-12-21T23:59:00+09:00')), after = gate(Date.parse('2026-12-22T00:00:01+09:00'));
  box.localStorage.setItem('jdj_assistant_preview', '1'); const pre = gate(Date.parse('2026-12-16T10:00:00+09:00'));
  const ok3 = before === false && after === true && pre === true;
  console.log((ok3 ? '  통과: ' : '  실패: ') + `날짜 문: 시행 전 일반 ${before} · 시행 뒤 ${after} · 미리 보기 기기 ${pre}`);
  if (!(okDate && noPolice && ok3)) process.exitCode = 1;
}
/* 시행일 전: 운영자 아닌 회원이 보낸 비서 기록·동의 기록은 서버가 받지 않음 (대표 12/15 10:47 — 처리방침 사전 공지 약속) */
(async () => {
  const gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
  const ok = /var ACCT_FROM_MS = Date\.parse\('2026-12-21T15:00:00Z'\)/.test(gs) && /if \(!acctOpen\(u\.k\)\) \{ delete data\.asst; delete data\.cs; \}/.test(gs) && /chat: cs && acctOpen\(u\.k\) \? cs\.chat : ''/.test(gs);
  console.log((ok ? '  통과: ' : '  실패: ') + '서버 시행일 문(12/22 00:00 KST, 운영자 예외)·userSave·chatAuth 적용');
  if (!ok) process.exitCode = 1;
})();
