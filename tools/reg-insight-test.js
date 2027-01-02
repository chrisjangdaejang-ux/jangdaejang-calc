/* 등기부 점검 확장(대표 2026-12-12 11:22·11:23) 시험 — assets/reg-insight.js · doc-attach 연결
   실행: node tools/reg-insight-test.js */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('실패: ' + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 400) : '')); } }
const R = require('../assets/reg-insight.js');
const BAD = /(계약하세요|계약하지 마세요|사세요|추천|안전합니다|보장합니다)/;
const reg = { ok: true, asof: '2026-12-01',
  gap: [{ no: '1', purpose: '소유권보존', at: '2012-03-02', cause: '', holder: '홍길동', cancelled: false },
    { no: '2', purpose: '소유권이전', at: '2015-05-01', cause: '매매', holder: '김철수', cancelled: false },
    { no: '3', purpose: '신탁', at: '2016-01-10', cause: '신탁', holder: '가나신탁', cancelled: true },
    { no: '4', purpose: '소유권이전', at: '2025-03-01', cause: '매매', holder: '이영희', cancelled: false },
    { no: '5', purpose: '소유권이전', at: '2026-06-01', cause: '증여', holder: '박민수', cancelled: false }],
  eul: [{ no: '1', purpose: '전세권설정', at: '2013-04-01', cause: '설정계약', amount: '270,000,000', holder: '최**', cancelled: true },
    { no: '2', purpose: '근저당권설정', at: '2020-07-01', cause: '설정계약', amount: '120,000,000', holder: '가나은행', cancelled: false }] };
/* ① 판정 */
let V = R.verdict(reg, { price: 40000 });
check('판정 세 영역(담보 대출·집주인·소유권)', V.map(v => v.n).join() === '담보 대출,집주인,소유권');
check('담보: 채권최고액 1억 2천 · 시세 30% → 주의', V[0].lv === 'y' && /1억 2,000만 원 — 시세의 30%/.test(V[0].t), V[0]);
check('집주인: 압류 없음 → 양호 · 소유권: 말소된 신탁은 제외 → 양호', V[1].lv === 'g' && V[2].lv === 'g', V);
const reg2 = JSON.parse(JSON.stringify(reg)); reg2.gap.push({ no: '6', purpose: '가압류', at: '2026-10-01', holder: 'x', cancelled: false }, { no: '7', purpose: '임의경매개시결정', at: '2026-11-01', holder: 'y', cancelled: false });
V = R.verdict(reg2, { price: 40000 });
check('가압류 → 집주인 위험 · 경매개시결정 → 소유권 위험', V[1].lv === 'r' && V[2].lv === 'r' && /경매/.test(V[2].s));
/* ⑥ 전입 */
check('업무시설·근생·전입 불가 → 위험 + 대항력·우선변제·보증보험 문장', ['office', 'shop'].every(u => R.moveCheck({ use: u }).lv === 'r') && R.moveCheck({ move: 'n' }).ok === false && /대항력·우선변제권\(최우선변제 포함\)이 생기지 않고, 전세보증보험 가입과 공적 전세대출도 어려워요/.test(R.moveCheck({ move: 'n' }).s));
check('주택 + 전입 가능 → 양호 · 모르면 확인 필요', R.moveCheck({ use: 'house', move: 'y' }).ok === true && R.moveCheck({}).ok === null);
/* ② 경매 */
const A = R.auction({ price: 40000, dep: 25000, debt: 12000, seniorDep: 0, type: 'villa' });
check('경매: 시세 × 70%(빌라 가정) − 선순위 → 모자라는 돈', A.sale === 28000 && A.left === 16000 && A.short === 9000 && A.lv === 'r' && /추정/.test(A.how) + /보수적 가정/.test(A.how), A);
check('경매: 낙찰가율 고치기', R.auction({ price: 40000, dep: 10000, ratio: 0.9 }).sale === 36000);
check('경매 막대 html', /추정 경매가/.test(R.barsHtml(A)) && /남는 돈/.test(R.barsHtml(A)));
/* ③ 최우선변제 */
check('기준 시점: 가장 먼저 설정된(남은) 담보 = 2020-07-01', R.baseDate(reg) === '2020-07-01');
let T = R.topPriority({ zone: 'seoul', dep: 10000 }, reg);
check('2020 담보 → 2018.9.18 기준(서울 1억1천·3,700만) → 1억은 대상', T.lv === 'g' && /3,700만 원까지/.test(T.t) && /2020-07-01 기준/.test(T.s), T);
T = R.topPriority({ zone: 'seoul', dep: 15000 }, reg);
check('2020 담보 · 서울 1억 5천 → 대상 아님(당시 1억1천)', T.lv === 'y');
T = R.topPriority({ zone: 'seoul', dep: 15000 }, { eul: [] });
check('담보 없음 → 현행(서울 1억6,500만·5,500만) → 대상', T.lv === 'g' && /5,500만 원까지/.test(T.t));
check('2018 기간 과밀억제권역 → 원문 확인 필요(지어내지 않음)', R.topPriority({ zone: 'over', dep: 1 }, reg).lv === 'n');
check('현행 표 숫자', JSON.stringify(R.SMALL[0].v) === JSON.stringify({ seoul: [16500, 5500], over: [14500, 4800], metro: [8500, 2800], etc: [7500, 2500] }));
check('경매가 절반 한도·경매개시 전 전입 안내', /절반까지만/.test(R.topPriority({ zone: 'etc', dep: 1000 }, { eul: [] }).s));
/* ④ 가상 심사 — '가능성 낮음'이면 걸린 조건을 반드시 */
const G = R.guarantees({ dep: 38000, price: 40000, debt: 12000, metro: true, type: 'villa', viol: 'n' }, R.moveCheck({ use: 'house', move: 'y' }));
const hug = G.list[0];
check('HUG: 보증금+선순위 > 90% → 가능성 낮음 + 걸린 조건 표시', hug.r === '가능성 낮음' && hug.why.some(w => /90%/.test(w)), hug);
check('모든 "가능성 낮음"에 이유가 있음', G.list.every(x => x.r !== '가능성 낮음' || x.why.length > 0));
const G2 = R.guarantees({ dep: 20000, price: 40000, debt: 0, metro: true, type: 'apt', viol: 'n' }, R.moveCheck({ move: 'n' }));
check('전입 안 되는 집 → 세 보증 모두 가능성 낮음(전입 조건)', G2.list.every(x => x.r === '가능성 낮음' && x.why.some(w => /전입신고/.test(w))));
const L = R.beotimok({ dep: 35000, metro: true, hk: 'basic', inc: 4000, asset: 20000, area: 59, home: 'y' }, R.moveCheck({ use: 'house', move: 'y' }));
check('버팀목: 수도권 일반 보증금 3억 초과 → 가능성 낮음 + 이유', L.r === '가능성 낮음' && L.why.some(w => /보증금 3억 원 이하/.test(w)), L);
check('버팀목: 신혼이면 4억까지', R.beotimok({ dep: 35000, metro: true, hk: 'newly', inc: 7000, asset: 20000, area: 59, home: 'y' }, { ok: true }).r === '조건에 맞아요');
check('공적 상품만(민간 은행 이름 없음)', !/(국민|신한|하나|우리|농협|카카오|토스)은행/.test(JSON.stringify(L) + JSON.stringify(G)));
/* ⑤ 꼭 할 일 */
check('꼭 할 일 3장(전입·주소 유지·배당요구)', R.MUST.length === 3 && /전입신고/.test(R.MUST[0].t) && /주소를 옮기지/.test(R.MUST[1].t) && /배당요구/.test(R.MUST[2].t));
/* 요약·이력 */
const S = R.summary(reg);
check('요약: 현재 소유자 가린 이름·원인', S.own[0].who === '박**' && S.own[0].cause === '증여', S.own);
check('요약: 을구는 남은 근저당만(말소 전세권 뺌)', S.eul.length === 1 && S.eul[0].amt === 12000 && S.eul[0].who === '가나은행');
const I = R.insights(reg, '2026-12-12');
check('이력: 과거 신탁(말소) · 2013 전세권 2억 7천 → 말소 · 최근 이전 증여 · 2년 안 2번 이전 경고', I.some(x => x.k === 'trust' && /지워졌어요/.test(x.t)) && I.some(x => x.k === 'jeonse' && /2013년 전세권 2억 7,000만 원 설정 → 이후 말소/.test(x.t)) && I.some(x => x.k === 'last' && /증여/.test(x.t)) && I.some(x => x.k === 'flip' && /2번/.test(x.t)), I);
const H = R.html(reg, { dep: 25000, price: 40000, zone: 'seoul', metro: true, type: 'villa', use: 'office' }, '2026-12-12');
check('화면: 전입 경고가 맨 위 · 말소 줄 그음 · 법적 효력 없음·원본 확인', H.indexOf('ri-alert') < H.indexOf('한눈에 판정') && /class="cx"/.test(H) && /법적 효력이 없고, 계약 전에 등기부 원본을 다시/.test(H));
check('화면: 실명 없음(가린 이름만)', !/(홍길동|김철수|이영희|박민수)/.test(H));
check('문구 원칙(권유·보장 없음)', !BAD.test(H));
check('escape', !/<script>/.test(R.html({ gap: [{ purpose: '<script>', at: '2020-01-01', holder: '<script>' }], eul: [] }, {})));
/* 연결·개인정보 */
const AT = rd('assets/doc-attach.js'), SRC = rd('assets/reg-insight.js');
check('첨부: 등기부 결과에 판정 화면·조건 칸·PDF 단추', /insLib\(BASE\)/.test(AT) && /chk\(\)\.reg = reg/.test(AT) && /data-act="ri-pdf"/.test(AT) && /printSummary/.test(AT));
check('조건·등기부는 창 메모리만(닫으면 CHK=null)', /wipe\(\); CHK = null;/.test(AT));
check('reg-insight: 전송·저장 없음', !/(fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|jdjStat)/.test(SRC));
/* 화면 360·412px 넘침(playwright 가 있으면) */
(async () => {
  let pw = null; try { pw = require('playwright'); } catch (e) { try { pw = require('/opt/npm-tools/node_modules/playwright'); } catch (e2) {} }
  if (pw) {
    const br = await pw.chromium.launch();
    for (const w of [360, 412]) {
      const pg = await br.newPage({ viewport: { width: w, height: 800 } });
      await pg.setContent(`<!DOCTYPE html><html lang="ko"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;padding:0 16px;font-family:sans-serif}${R.CSS}</style></head><body>${R.html(reg, { dep: 25000, price: 40000, zone: 'seoul', metro: true, type: 'villa', use: 'office', inc: 4000 }, '2026-12-12')}</body></html>`);
      await pg.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
      const o = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      check(`${w}px: 판정 화면 가로 넘침 없음`, o.sw <= o.cw, o);
      await pg.close();
    }
    await br.close();
  }
  console.log(`등기부 점검 확장: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
})();
