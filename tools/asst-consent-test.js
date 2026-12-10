/* 내 비서 개인정보 선택 동의·내 정보 관리(assets/asst-consent.js — 대표 2026-12-10 10:41 ④, engine #239 · 47 문서 13장)
   node tools/asst-consent-test.js — 기기 저장소 흉내(Map), 바깥 호출 없음 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const C = require('../assets/asst-consent.js');
let ok = 0, bad = 0;
const check = (n, c, i) => { if (c) ok++; else { bad++; console.log('  실패:', n, i !== undefined ? JSON.stringify(i).slice(0, 300) : ''); } };
const mkLS = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m }; };

const ls = mkLS();
check('처음: 세 항목 모두 동의 안 함', C.ITEMS.every(k => !C.has(ls, k)));
check('스위치 꺼짐(지금): 실제 AI 는 미리 보기(시험 코드) 기기만 — 기존 승인 범위', C.aiAllowed(ls, false, true) === true && C.aiAllowed(ls, false, false) === false);
check('스위치 켬: 동의 안 했으면 미리 보기 기기도 보내지 않음', C.aiAllowed(ls, true, true) === false);
let r = C.set(ls, 'ai', true);
check('동의 켜기 → 기록(항목·시각·문구 판)', r.on && r.ver === C.VER && C.has(ls, 'ai') && C.read(ls).log.length === 1);
check('스위치 켬 + 동의함 → 보냄', C.aiAllowed(ls, true, false) === true);
const calls = [];
const fx = { pushUnsub: () => calls.push('unsub'), fbClearText: () => calls.push('fbclear') };
C.set(ls, 'push', true, fx); r = C.set(ls, 'push', false, fx);
check('알림 동의 철회 → 알림 신청 지우기(pushUnsub) 바로', calls.indexOf('unsub') >= 0 && r.done.some(x => /알림 신청 지움/.test(x)), r);
C.set(ls, 'fbtext', true, fx); r = C.set(ls, 'fbtext', false, fx);
check('피드백 질문 글 동의 철회 → 대기열 질문 글 지우기', calls.indexOf('fbclear') >= 0, calls);
r = C.set(ls, 'ai', false, fx);
check('AI 동의 철회 → 이제부터 보내지 않음(gate)', C.aiAllowed(ls, true, true) === false && r.done.some(x => /보내지 않아요/.test(x)));
/* 문구 판이 바뀌면 다시 물음 */
const o = C.read(ls); o.it.ai = { on: true, at: 1, ver: 'old' }; ls.setItem(C.KEY, JSON.stringify(o));
check('문구 판이 바뀐 동의는 무효(다시 물음)', !C.has(ls, 'ai') && C.stale(ls).indexOf('ai') >= 0);
/* 기록 상한 */
for (let i = 0; i < 40; i++) C.set(ls, 'fbtext', i % 2 === 0);
check('동의 기록은 최근 30건만', C.read(ls).log.length === 30);
/* 내 정보 보기·전부 지우기 */
ls.setItem('jdj_asst_thread', JSON.stringify({ v: 1, log: [{ who: 'me', t: 'a', at: 1 }, { who: 'bot', t: 'b', at: 2 }] }));
ls.setItem('jdj_amem', JSON.stringify({ on: 1, it: [{ k: 'q' }, { k: 'se' }, { k: 'se' }] }));
ls.setItem('jdj_asst_fbq', JSON.stringify([{ v: 1, t: '질문' }]));
ls.setItem('jdj_watch', JSON.stringify(['관심 단지']));
C.set(ls, 'push', true);
const d = C.myData(ls);
check('내 정보 보기: 이 기기(대화 2·기억 3·피드백 대기 1·동의 기록) + 서버(알림 있음·피드백 익명·AI 대화 저장 안 함)', d.device[0].n === 2 && d.device[1].n === 3 && d.device[2].n === 1 && /있음/.test(d.server[0].v) && /익명/.test(d.server[1].v) && /저장하지 않음/.test(d.server[2].v), d);
calls.length = 0;
const gone = C.wipe(ls, null, fx);
check('전부 지우기: 대화·기억·피드백 대기·동의 기록 + 서버 알림 신청(pushUnsub)', ['대화 기록', '내 비서 기억', '보내기 전 피드백', '동의 기록'].every(x => gone.indexOf(x) >= 0) && calls.indexOf('unsub') >= 0 && ls.getItem('jdj_asst_thread') == null && ls.getItem(C.KEY) == null, gone);
check('전부 지우기: 관심 단지·내 집 목록은 그대로(각 화면에서 따로 — amem 원칙과 같음)', ls.getItem('jdj_watch') != null);
/* 문구 = 처리방침 수정안(calc PR #62)과 같은 말 */
const T = JSON.stringify(C.TEXT);
['OpenAI(미국)', '최대 6줄', '전화번호·주민등록번호·이메일·상세 주소·이름', '응답 보관을 끄고', '최대 30일', 'HTTPS', '날짜별 사용량', '180일', '100자', '이름·연락처·관심 단지는 받지 않아요']
  .forEach(w => check(`문구에 처리방침 수정안(PR #62)과 같은 말: ${w}`, T.indexOf(w) >= 0));
check('동의 안 해도 불이익 없음 문구', /동의하지 않아도 내 비서의 기본 답/.test(C.TEXT.lead));
check('투자 권유·다른 앱 이름 없음', !/(직방|호갱노노|아실|리치고|사세요|추천드려요)/.test(T));
const h = C.html(mkLS(), '../privacy/');
check('화면 조각: 체크 칸 3개·자세히·[내 정보 보기]·[이 기기 정보 전부 지우기]·처리방침 링크', (h.match(/type="checkbox"/g) || []).length === 3 && /자세히/.test(h) && /내 정보 보기/.test(h) && /이 기기 정보 전부 지우기/.test(h) && /href="\.\.\/privacy\/"/.test(h));
/* 스위치·화면 연결 */
const cfg = read('assets/config.js'), ah = read('assistant/index.html');
check('config CONSENT_UI=false(일반 공개 안 함 — 미리 보기만)', /CONSENT_UI: false,/.test(cfg));
check('내 비서 화면: 동의 카드는 CONSENT_UI 또는 미리 보기·지인 베타 기기(v101)에서만', /if \(CONS && \$\('csBox'\) && \(CFG\.CONSENT_UI === true \|\| preview\(\) \|\| HYBETA\)\)/.test(ah) && /id="csBox" hidden/.test(ah));
check('내 비서 화면: 실제 AI 요청(llm)은 동의 확인(aiAllowed) 뒤에만 · 베타 기기는 늘 ai 동의(v101)', /body\.action === 'llm' && CONS && !\(HYBETA && !HYLIVE \? CONS\.has\(LSO, 'ai'\) : CONS\.aiAllowed\(LSO, CFG\.CONSENT_UI === true, HYLIVE\)\)/.test(ah));
console.log(`asst-consent: ${ok} 통과 · ${bad} 실패`);
if (bad) process.exitCode = 1;
