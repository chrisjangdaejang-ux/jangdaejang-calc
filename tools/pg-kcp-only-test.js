/* 결제대행사 NHN KCP 하나 — 대표 결정 2026-12-08 12:40('토스는 취소, NHN pay(NHN KCP)만', engine #75·#86) 회귀 시험. 실행: node tools/pg-kcp-only-test.js
   ① 화면 어디에도 예전 결제대행사(토스·토스페이먼츠) 문구 없음 — 약관·처리방침 쪽(보호 영역, 대표 승인 대기 수정안)만 예외 목록으로 표시
   ② 예전 결제대행사 결제창 스크립트·화면 키·전용 분기 없음, 모든 결제 화면이 JDJ_PAY.open() 한 곳
   ③ 서버: 예전 결제대행사 주소·키 참조 없음, pgCall·pgBill 은 외부 호출 없이 '준비 중'·'자동결제 미제공'
   ④ 결제 잠금 그대로(PAID_OPEN·BILLING_OPEN=false) ⑤ 사업자 바닥글·결제 방법 표 '결제대행: NHN KCP' */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let ok = 0, bad = 0;
const check = (m, c, x) => { if (c) ok++; else { bad++; console.log('  실패:', m, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } };

/* 약관·처리방침(보호 영역) — 결제대행사 이름 바꾸는 수정안은 대표 승인 뒤 반영. 반영되면 이 목록에서 빼요 */
const PENDING_LEGAL = [];

function walk(d, out) {
  for (const n of fs.readdirSync(path.join(ROOT, d))) {
    const r = d ? d + '/' + n : n;
    if (/^(\.git|tools|docs|data|node_modules)$/.test(n) && !d) continue;
    const st = fs.statSync(path.join(ROOT, r));
    if (st.isDirectory()) walk(r, out); else if (/\.(html|js|json|webmanifest|txt|xml)$/.test(n)) out.push(r);
  }
  return out;
}
const SITE = walk('', []);
const OLD = /토스(?!트)|toss/i;   // '토스트'(잠깐 뜨는 알림)는 다른 말

/* ① 화면 문구 */
const hit = SITE.filter(f => OLD.test(read(f)));
const unexpected = hit.filter(f => PENDING_LEGAL.indexOf(f) < 0);
check('① 화면 어디에도 예전 결제대행사 문구 없음(약관·처리방침 수정안 대기 4쪽 제외)', !unexpected.length, unexpected);
const still = PENDING_LEGAL.filter(f => OLD.test(read(f)));
console.log('  (예외 — 대표 승인 대기 약관 수정안: ' + (still.length ? still.join(', ') : '없음') + ')');
check('① 예외 목록은 실제로 남은 쪽만(반영되면 목록에서 빼기)', still.length === PENDING_LEGAL.length, PENDING_LEGAL.filter(f => still.indexOf(f) < 0));
check('① 오늘 오전(a30eec8e) 넣은 예전 결제대행사 안내 소문단 없음', SITE.every(f => !read(f).includes('PG 서비스를 이용하지 않습니다')));

/* ② 결제 코드 */
const code = SITE.filter(f => /\.(html|js)$/.test(f));
check('② 예전 결제대행사 결제창 스크립트·전역 이름 없음', code.every(f => !/tosspayments|TossPayments|easyPay|requestBillingAuth/.test(read(f))), code.filter(f => /tosspayments|TossPayments|easyPay|requestBillingAuth/.test(read(f))));
check('② 화면 키·시험 키 없음(test_ck_/live_ck_/gck)', code.every(f => !/\b(test|live)_g?ck_/.test(read(f))));
const pay = read('assets/pay.js');
check('② pay.js: PG = NHN KCP, 연결 전(PG_READY=false), open() 한 곳', /const PG = 'NHN KCP', PG_READY = false;/.test(pay) && /async open\(o, opt\)/.test(pay) && !/CLIENT_KEY|SDK:|review\(\)/.test(pay));
const PAYPAGES = ['premium/checkout/index.html', 'agent/pro/reg/index.html', 'brief/manage/index.html', 'brief/subscribe/index.html', 'counsel/heart/index.html', 'jeonse/guard/index.html', 'jeonse/safety/index.html', 'move/partner/index.html'];
check('② 결제 화면 8곳 모두 JDJ_PAY.open() 으로', PAYPAGES.every(f => /(JDJ_PAY|\bP)\.open\(o, \{/.test(read(f))), PAYPAGES.filter(f => !/(JDJ_PAY|\bP)\.open\(o, \{/.test(read(f))));
check('② 자동결제 카드 등록 창은 열지 않음(billing.js)', /자동 결제는 제공하지 않아요/.test(read('assets/billing.js')) && !/createElement\('script'\)/.test(read('assets/billing.js')));
{ const w = { JDJ_SITE: { PAID_OPEN: true } }, loaded = [];
  vm.runInNewContext(pay, { window: w, location: { pathname: '/jangdaejang-calc/premium/', origin: 'https://x' }, document: { readyState: 'loading', addEventListener() {}, createElement() { loaded.push('script'); return {}; } }, localStorage: { getItem: () => null } });
  globalThis.__pend = w.JDJ_PAY.open({ orderId: 'JDJ1', orderName: '단지 리포트', amount: 9900 }, { back: 'https://x/b' }).then(() => check('② open(): 연결 전이면 거절', false), e => {
    check('② open(): 연결 전이면 준비 중 오류(외부 스크립트 안 부름)', e.code === 'pg_not_ready' && /NHN KCP/.test(e.message) && !loaded.length, e.message);
  });
}
check('② 설정: PAY_REVIEW 는 KCP 카드사 심사 모드 스위치(대표 12/9 14:40 켬 — 서버 KCP_REVIEW_OPEN 과 함께)', /PAY_REVIEW:\s*true/.test(read('assets/config.js')));

/* ③ 서버 */
const GS = read('tools/agent-backend.gs'), GSC = GS.replace(/\/\*[^]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
check('③ 서버 코드에 예전 결제대행사 주소·키·함수 없음', !/tosspayments|TOSS_|tossCall|billToss|ALREADY_PROCESSED_PAYMENT/.test(GSC), (GSC.match(/tosspayments|TOSS_\w+|tossCall|billToss|ALREADY_PROCESSED_PAYMENT/g) || []).slice(0, 5));
check('③ 서버 맨 위 요약에 v90 결제대행사 NHN KCP', /백엔드 \((v9[1-9]:[^/]*\/ )*v90: 결제대행사 NHN KCP 하나로/.test(GS.slice(0, 900)));
{ const fetched = [];
  const ctx = { UrlFetchApp: { fetch(u) { fetched.push(u); throw new Error('외부 호출 금지'); } }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'x' }) } };
  const pick = name => { const m = new RegExp('function ' + name + '\\([^)]*\\) \\{[^]*?\\n\\}\\n|function ' + name + '\\([^)]*\\) \\{[^\\n]*\\}\\n').exec(GS); return m ? m[0] : ''; };
  vm.runInNewContext("const PG_NAME = 'NHN KCP', KCP_SITE_CD_EXPECT = '" + ((/const KCP_SITE_CD_EXPECT = '([A-Za-z0-9]+)';/.exec(GS) || [])[1] || '') + "';\n" +   // 사이트 코드는 서버 상수 한 곳에서 읽음(kcp-live-test ⑤ — 값을 흩어 적지 않음)
     pick('kcpProp') + pick('kcpEnv') + pick('kcpConfigured') + pick('pgCall') + pick('pgBill') + ';globalThis.r1 = pgCall("confirm", { orderId: "A", amount: 9900 }, "confirm-A"); globalThis.r2 = pgBill("billing/x", { amount: 1 });', ctx);
  check('③ pgCall: 외부 호출 없이 PG_NOT_READY', ctx.r1 && ctx.r1.code !== 200 && ctx.r1.j.code === 'PG_NOT_READY' && !fetched.length, ctx.r1);
  check('③ pgBill: 외부 호출 없이 자동결제 미제공', ctx.r2 && ctx.r2.code !== 200 && ctx.r2.j.code === 'PG_NO_BILLING' && !fetched.length, ctx.r2);
}
check('③ 승인 흐름 7곳 모두 pgCall 로(v94 단건 결제 spConfirm 포함)', (GS.match(/pgCall\('confirm'/g) || []).length === 7);

/* ④ 잠금 그대로 */
check('④ 서버 PAID_OPEN=false · BILLING_OPEN=false, 화면 PAID_OPEN·BILLING_OPEN=false', /^const PAID_OPEN = false;/m.test(GS) && /^const BILLING_OPEN = false;/m.test(GS) && /PAID_OPEN:\s*false/.test(read('assets/config.js')) && /BILLING_OPEN:\s*false/.test(read('assets/config.js')));

/* ⑤ 표기 */
const biz = read('assets/biz.js');
check('⑤ 사업자 바닥글: 결제대행 NHN KCP', /pg: 'NHN KCP'/.test(biz) && /item\('결제대행', esc\(BIZ\.pg\)\)/.test(biz));
check('⑤ 광고 결제 방법 표: 결제대행: NHN KCP', /<tr><th>결제 방법<\/th><td>[^\n]*결제대행: NHN KCP/.test(read('ad/index.html')));
check('⑤ 리포트 결제 화면·안내: 전자지급결제대행사 NHN KCP', /전자지급결제대행사 NHN KCP/.test(read('premium/checkout/index.html')) && /전자지급결제대행사 NHN KCP/.test(read('premium/index.html')));

/* 보고용: NHN KCP 조건(판매 상품 이용 기간 90일 이하) — 리포트 열람 기간 */
const VD = +(/const VIEW_DAYS = (\d+);/.exec(GS) || [])[1];
check('⑥ 프리미엄 리포트 열람 기간 서버 VIEW_DAYS=90일(대표 승인 12/8 13:16 — 시행일 전 결제분 1년은 VIEW_DAYS_OLD, tools/kcp-autopay-90-test.js)', VD === 90, VD);

Promise.resolve(globalThis.__pend).then(() => {
  console.log(`결제대행사 NHN KCP 하나 시험: ${ok}개 통과, ${bad}개 실패`);
  process.exit(bad ? 1 : 0);
});
