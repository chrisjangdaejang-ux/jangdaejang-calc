/* 계약 전 서류 점검(대표 2026-12-12 09:45 승인 — 아이디어 ① 확장) 시험 — assets/doc-check.js · doc-attach.js 연결 · 전세 안전 점검 화면
   실행: node tools/doc-check-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('실패: ' + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); } }
const C = require('../assets/doc-check.js');
const BAD = /(계약하세요|계약하지 마세요|사세요|기회|추천|안전합니다|보장)/;

/* ① 종류 알아보기 · 1차/2차 */
const cases = { trust: '신탁원부 제2024-0012호 위탁자 수탁자', move: '전입세대확인서(열람) 세대주 성명', fixd: '주택 임대차 확정일자 부여 현황', tax: '납세증명서 (국세) 체납액 없음', broker: '중개대상물 확인·설명서[Ⅱ](주거용 건축물)', deal: '부동산거래계약 신고필증', lease: '주택 임대차 계약 신고필증', fund: '주택취득자금 조달 및 입주계획서' };
Object.keys(cases).forEach(k => check(`알아봄: ${k}`, C.detect(cases[k]) === k, C.detect(cases[k])));
check('모르는 글 → ""', C.detect('오늘 날씨 맑음') === '');
check('1차 다섯 가지(최우선)', C.ORDER.filter(k => C.KINDS[k].tier === 1).join() === 'trust,move,fixd,tax,broker');
check('2차: 거래계약 신고필증·임대차 신고필증·자금조달계획서', C.ORDER.filter(k => C.KINDS[k].tier === 2).join() === 'deal,lease,fund');
/* ② 떼는 법: 공식 사이트·동의 */
check('신탁원부: 인터넷등기소·등기소 방문·동의 불필요', /iros\.go\.kr/.test(JSON.stringify(C.KINDS.trust.get)) && /등기소/.test(JSON.stringify(C.KINDS.trust.get)) && /동의 없이/.test(JSON.stringify(C.KINDS.trust.get)));
check('전입세대확인서: 주민센터·계약 전 집주인 동의·계약 뒤 세입자', /주민센터/.test(JSON.stringify(C.KINDS.move.get)) && /계약 전에는 집주인 동의/.test(JSON.stringify(C.KINDS.move.get)) && /계약한 뒤/.test(JSON.stringify(C.KINDS.move.get)));
check('확정일자 부여현황: 계약 전 동의·집주인 제시 의무·계약 뒤 동의 없이', /계약 전에는 집주인 동의/.test(JSON.stringify(C.KINDS.fixd.get)) && /주택임대차보호법/.test(JSON.stringify(C.KINDS.fixd.get)) && /동의 없이/.test(JSON.stringify(C.KINDS.fixd.get)));
check('납세증명서: 홈택스·위택스·1천만 원 초과·세무서·눈으로만', /hometax/.test(JSON.stringify(C.KINDS.tax.get)) && /wetax/.test(JSON.stringify(C.KINDS.tax.get)) && /1천만 원/.test(JSON.stringify(C.KINDS.tax.get)) && /사본·촬영은 안 돼요/.test(JSON.stringify(C.KINDS.tax.get)));
check('모든 링크 https 공식 주소', C.ORDER.every(k => C.KINDS[k].get.every(g => !g.u || /^https:\/\/www\.(iros|gov|hometax|wetax)\.(go\.kr|kr)\/$|^https:\/\/rtms\.molit\.go\.kr\/$/.test(g.u))));
/* ③ 읽기 */
let R = C.read('fixd', '101호 보증금 50,000,000원 확정일자 2024.03.02\n201호 보증금 120,000,000원 확정일자 2023.11.01');
check('확정일자: 보증금 2건 합계 1억 7,000만 원', R.seniorDep === 17000 && R.cnt === 2 && R.n === '확정일자 부여현황' && /1억 7,000만 원/.test(R.f[0].t), R);
check('확정일자: 만 원 단위 표기도', C.read('fixd', '보증금 5,000만원').seniorDep === 5000);
check('확정일자: 없음', C.read('fixd', '확정일자 부여 현황 내역 없음').f[0].lv === 'g');
/* Codex P1(PR #134): 확인·설명서 안 '확정일자 부여현황 정보'·'체납' 항목 때문에 다른 서류로 읽지 않기 · 표 머리글 '보증금 (원)' · 못 읽으면 0원 확정 금지 */
check('확인·설명서 본문에 확정일자 항목 있어도 확인·설명서', C.detect('중개대상물 확인·설명서[Ⅰ](주거용 건축물)\n임대차 확인사항: 확정일자 부여현황 정보 제출 · 국세 및 지방세 체납정보') === 'broker');
check('제목 없는 확인·설명서 조각(체납 항목 포함)도 확인·설명서', C.detect('권리관계 ... 국세·지방세 체납액 확인 ... 중개대상물 확인 설명서 작성') === 'broker');
check('납세증명서는 그대로 납세', C.detect('납세증명서 (국세) 체납액 없음') === 'tax');
R = C.read('fixd', '확정일자 부여 현황\n호수 확정일자 보증금 (원) 차임\n201 2023.11.01 120,000,000 0');
check('머리글 보증금 (원) 아래 금액 1억 2,000만 원', R.seniorDep === 12000 && R.cnt === 1, R);
R = C.read('fixd', '확정일자 부여 현황 (흐림)');
check('못 읽으면 seniorDep 없음·unread', R.seniorDep === null && R.unread === true && R.f[0].lv === 'n', R);
check('내역 없음은 0원 확정', C.read('fixd', '확정일자 부여 현황 내역 없음').seniorDep === 0 && !C.read('fixd', '확정일자 부여 현황 내역 없음').unread);
check('첨부: 못 읽으면 읽음 표시 안 함', /if \(!R\.unread\) X\.read\[k\] = 1/.test(rd('assets/doc-attach.js')));
R = C.read('move', '세대주 성명 전입일자\n세대주 김** 2022.05.01\n세대주 이** 2024.02.11');
check('전입세대: 2곳·가장 이른 전입일', R.households === 2 && /2곳/.test(R.f[0].t) && /2022-05-01/.test(R.f[0].s), R);
check('전입세대: 없음', C.read('move', '해당 주소에 주민등록이 되어 있는 세대가 없음').households === 0);
R = C.read('tax', '국세 납세증명서 체납액 없음 발급일 2026.12.01');
check('납세: 체납 없음 + 지방세도 확인 + 날짜', R.f[0].lv === 'g' && R.f.some(x => /국세만/.test(x.t)) && R.f.some(x => /2026-12-01/.test(x.t)));
check('납세: 체납액 금액 → 위험', C.read('tax', '지방세 납세증명서 체납액 3,500,000원').f[0].lv === 'r');
R = C.read('trust', '신탁원부 ... 위탁자는 수탁자의 사전 승낙 없이 임대차 계약을 할 수 없다 우선수익자 ○○은행');
check('신탁: 수탁자 동의 조항 → 위험 + 우선수익자', R.f.some(x => x.lv === 'r' && /동의가 필요/.test(x.t)) && R.f.some(x => /우선수익자/.test(x.t)), R.f);
R = C.read('broker', '중개대상물 확인·설명서 권리관계 근저당 토지이용계획 입지조건 관리에 관한 사항 거래예정금액 임대차 보증금');
check('확인·설명서: 빠진 항목 목록(비선호시설·조세·임대차 항목 등)', R.miss.indexOf('비선호시설') >= 0 && R.miss.indexOf('최우선변제금') >= 0 && R.f.some(x => /근저당/.test(x.t)), R.miss);
check('확인·설명서: 전입 불가·업무시설 문구 → 맨 앞 위험 경고', (() => { const r = C.read('broker', '중개대상물 확인·설명서 용도 업무시설 전입신고 불가 임대차 보증금'); return r.f[0].lv === 'r' && /대항력·우선변제권/.test(r.f[0].s); })());
check('2차 서류: 떼는 법 먼저(준비 중)', /준비 중/.test(C.read('fund', '자금조달계획서').f[0].s));
/* ④ 모아서 보기 */
let K = C.combine({ price: 30000, dep: 20000, debt: 6000, seniorDep: 3000, regRead: 1, fixdRead: 1 });
check('합계 96.7% → 위험(90% 이상)', K.ok && K.pct === 96.7 && K.lv === 'r' && !K.miss.length);
check('80~90% 주의 · 80% 미만', C.combine({ price: 30000, dep: 24000, regRead: 1, fixdRead: 1 }).lv === 'y' && C.combine({ price: 30000, dep: 20000, regRead: 1, fixdRead: 1 }).lv === 'g');
check('시세·보증금 없으면 계산 안 함', !C.combine({ dep: 1 }).ok && C.combine({}).need.join() === 'price,dep');
check('안 올린 서류 알려 줌', C.combine({ price: 30000, dep: 1000 }).miss.length === 2);
/* ⑤ 문구 원칙 */
const allTxt = JSON.stringify(C.KINDS) + C.ORDER.map(k => JSON.stringify(C.read(k, cases[k]))).join('') + C.guideHtml({}) + C.EXPERT;
check('법률 판단·권유 말 없음 · 전문가 확인 권유', !BAD.test(allTxt) && /전문가와 함께 확인/.test(C.EXPERT) && /법률 판단이 아니/.test(C.EXPERT));
check('결과 화면: 확인 결과·주의할 점 + 떼는 법 + 전문가', /확인 결과·주의할 점/.test(C.resultHtml(C.read('tax', cases.tax))) && /이 서류 떼는 법/.test(C.resultHtml(C.read('tax', cases.tax))));
check('안내: 첨부 공개 전에는 "준비 중"', /공개 준비 중/.test(C.guideHtml({ upload: false })) && /내 비서에 올리면/.test(C.guideHtml({ upload: true })));
check('escape', !/<script>/.test(C.resultHtml({ kind: 'tax', n: '<script>', f: [{ lv: 'n', t: '<script>', s: '' }] })));
/* ⑥ 개인정보 — 전송·저장 없음 */
const SRC = rd('assets/doc-check.js');
check('doc-check: 전송·저장 코드 없음', !/(fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|jdjStat)/.test(SRC));
const AT = rd('assets/doc-attach.js');
check('첨부: 서류 점검 연결(창 메모리 CHK, 닫으면 지움)', /let CHK = null;/.test(AT) && /wipe\(\); CHK = null;/.test(AT) && /root\.JDJ_DOCCHK\.detect\(all\)/.test(AT) && /parseReg\(reg\)/.test(AT));
const atChk = AT.slice(AT.indexOf('async function chkLib'), AT.indexOf('/* ---------- 상태(이 창 메모리에만)'));
check('첨부 서류 점검 코드: 전송·저장 없음', !/(fetch\(|sendBeacon|localStorage|sessionStorage|jdjStat)/.test(atChk));
const PG = rd('jeonse/safety/index.html');
check('전세 안전 점검 화면: 계약 전 서류 안내', /doc-check\.js\?v=3/.test(PG) && /JDJ_DOCCHK\.guideHtml\(\{ upload: !!\(window\.JDJ_SITE && JDJ_SITE\.ATTACH_ENABLED === true\) \}\)/.test(PG));

/* ChatGPT 12/23 13:09 (4) 독립 재현: 차임(월세) 칸을 보증금으로 더하던 것 · 확정일자 미확인인데 초록·선순위 0원 */
R = C.read('fixd', '확정일자 부여현황\n보증금 (원) 차임(원)\n201호 120,000,000 1,000,000');
check('ChatGPT④ 보증금·차임 두 칸 → 1건 1억 2,000만 원(차임 100만 원 안 더함)', R.cnt === 1 && R.seniorDep === 12000 && /1건 · 합계 1억 2,000만 원/.test(R.f[0].t), R);
R = C.read('fixd', '확정일자 부여현황\n호수 보증금 (원) 차임(원) 확정일자\n201호 120,000,000 1,000,000 2024.01.02\n301호 50,000,000 0 2024.03.02');
check('여러 줄·차임 0원·확정일자 칸 → 2건 1억 7,000만 원', R.cnt === 2 && R.seniorDep === 17000, R);
R = C.read('fixd', '확정일자 부여현황 보증금 (원) 차임(원) 201호 120,000,000 1,000,000 301호 50,000,000 500,000');
check('한 줄로 붙어 읽힌 표 → 보증금 칸만 2건 1억 7,000만 원', R.cnt === 2 && R.seniorDep === 17000, R);
R = C.read('fixd', '확정일자 부여현황\n보증금 (원) 차임(원)\n201호 120,000,000');
check('칸 수가 안 맞으면 짐작하지 않음(읽지 못함·0원 확정 안 함)', R.cnt === 0 && R.seniorDep === null && R.unread && R.f[0].lv === 'n', R);
K = C.combine({ price: 40000, dep: 20000, debt: 0, regRead: true, fixdRead: false });
check('ChatGPT④ 확정일자 미확인 → 초록 아님·"확인 못 함"·선순위 0원 단정 안 함', K.ok && K.lv === 'n' && K.partial && /확인 못 함/.test(K.s) && !/먼저 들어온 보증금 0/.test(K.s) && /확정할 수 없어요/.test(K.head), K);
K = C.combine({ price: 40000, dep: 20000, debt: 0, seniorDep: 25000, regRead: true, fixdRead: true });
check('입력 완비 → 112.5% 위험 그대로', K.lv === 'r' && K.pct === 112.5 && !K.partial, K);
K = C.combine({ price: 40000, dep: 36000, regRead: true, fixdRead: false });
check('미확인이어도 확인된 것만으로 90% 넘으면 위험 유지', K.lv === 'r', K);

console.log(`계약 전 서류 점검: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
