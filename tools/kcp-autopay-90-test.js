/* 카드사 심사 기준 맞춤(대표 승인 2026-12-08 13:16 '심사기준에 맞춰 일단 모두 바꿔' — engine #86) 회귀 시험. 실행: node tools/kcp-autopay-90-test.js
   ① 약관·환불 정책·동네 파트너 약관: 자동 결제(정기 결제)·연간·매년 판매 조항 없음, '한 번 결제·최대 90일·직접 재구매' 조항, 기존 결제분 권리 보존 문구
   ② 개정 공지·시행일(공지 2026-12-08, 시행 2026-12-15)이 이용약관·환불 정책·개인정보처리방침 맨 위와 부칙에
   ③ 프리미엄 리포트 열람 기간 90일: 상품 정의·결제 화면·안내 화면·약관 같은 값, 서버 VIEW_DAYS=90 · 시행일 전 결제분 1년 · 만료 처리
   ④ 판매 화면 문구: 상품 이용·열람 기간 90일 이하, '1년·연간·12개월·매년·매월 자동 결제' 판매 문구 없음, 미판매 연 요금(프로 회원)은 판매가로 안 보임
   ⑤ 카드사 체크사항 4: '가격 문의'·'문의 시 안내' 없음, 한 번 결제 500만 원(부가세 포함) 이상 판매가 표시 없음 — 가격 자체는 그대로
   실제 구글 서버·결제에는 접속하지 않아요. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, extra) { if (ok) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } }
/* 화면에 보이는 글만(태그·스크립트·주석 빼고) */
const visible = h => h.replace(/<!--[^]*?-->/g, ' ').replace(/<script[^]*?<\/script>/g, ' ').replace(/<style[^]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
/* 금지 표현 — 판매 조건으로 쓰인 것. 부정문(없음·않음·팔지 않)이나 '예전·전에 결제한' 권리 보존 문장은 허용 */
const SALE_BAD = /자동 ?결제(돼|됩|되어|해 ?드|합니다|를 제공)|매월 자동|매년|정기 ?결제(돼|됩)|연간 ?(요금|결제|이용권)[^,.()없]{0,12}(원|판매해)|1년 ?(열람|이용권)|12개월 ?이용권|6개월 ?이용권/;
const allowed = s => /(없|않|아니|팔지|판매하지|제공하지|예전|전에 결제|시행일 전|이 약관 판 전|바꾸기 전)/.test(s);
function badSales(txt) {
  const out = [];
  txt.split(/(?<=[.。!?]|요\.|다\.)\s+|·\s/).forEach(s => { if (SALE_BAD.test(s) && !allowed(s)) out.push(s.slice(0, 140)); });
  return out;
}

/* ① 약관·환불·동네 파트너 약관 */
const TERMS = read('terms/index.html'), REFUND = read('refund/index.html'), DT = read('dongne/terms/index.html'), PRIV = read('privacy/index.html');
check('① 이용약관: 숨긴 자동 결제 초안(data-bill-only) 없음', !/data-bill-only/.test(TERMS));
check('① 환불 정책: 숨긴 자동 결제 초안(data-bill-only) 없음', !/data-bill-only/.test(REFUND));
check('① 이용약관 제4조의2 = 결제 방식 — 자동 결제 없음(보이는 조항)', /<section id="autopay">\s*<h2>제4조의2 \(결제 방식 — 자동 결제 없음\)<\/h2>/.test(TERMS));
check('① 이용약관: 한 번에 결제·자동 결제(정기 결제·빌링)·자동 연장 제공 안 함·최대 90일·12주(84일)·직접 다시 구매', ['한 번에 결제하는 방식으로만 판매', '자동 결제(정기 결제·빌링)와 자동 연장을 제공하지 않으며', '최대 90일', '최대 12주(84일)', '직접 다시 구매'].every(k => TERMS.includes(k)));
check('① 환불 정책 6-2 = 결제 방식 — 자동 결제 없음', /<h2>6-2\. 결제 방식 — 자동 결제\(정기 결제\) 없음<\/h2>/.test(REFUND) && !/매월 자동 결제됩니다|카드를 등록하면 체험이 끝난 다음 날부터/.test(REFUND));
check('① 동네 파트너 약관 6항: 30일 이용권 한 번 결제, 연간(12개월) 열·매년 자동결제 없음', /<h2 id="pay">6\. 요금·결제\(자동 결제 없음\)<\/h2>/.test(DT) && /30일 이용권\(한 번 결제\)/.test(DT) && !/연간\(12개월\)|매년|매월\(매년\)|자동으로 결제돼요/.test(DT));
check('① 동네 파트너 약관 7항: 연간 환불은 예전 결제분에만(권리 보존)', /예전 연간 결제분\(이 약관 판 전에 결제한 경우만\)/.test(DT) && /<h2 id="cancel">7\. 해지·환불<\/h2>/.test(DT));
check('① 동네 파트너 약관: 빌링키 보관 문구 없음 · 판(2026-12-15 초안)이 서버 DP_TERMS_V 와 같음', !/빌링키/.test(DT) && /const DP_TERMS_V = '2026-12-15 초안'/.test(read('tools/agent-backend.gs')) && (DT.match(/2026-12-15 초안/g) || []).length === 2);
check('① 기존 계약 권리 보존 문구(약관·환불·동네 파트너)', /시행일\(2026년 12월 15일\) 전에 결제한 상품은 결제할 때 안내한 이용 기간과 환불 조건이 그대로/.test(TERMS) && /2026년 12월 15일 전에 예전 조건\(월간·연간 결제 등\)으로 결제한 기간은/.test(REFUND) && /그 기간이 끝날 때까지 결제할 때의 조건대로/.test(DT));
for (const [f, h] of [['terms/index.html', TERMS], ['refund/index.html', REFUND], ['dongne/terms/index.html', DT]]) {
  const b = badSales(visible(h)); check(`① ${f}: 판매 조건으로 쓰인 자동 결제·연간·1년 문구 없음`, !b.length, b);
}

/* ② 개정 공지·시행일 */
check('② 이용약관 맨 위: 개정 시행일 2026-12-15 · 공지 2026-12-08 + 개정 안내 상자', /개정 시행일: 2026년 12월 15일<\/b>\(2026년 12월 8일 공지\)/.test(TERMS) && /id="notice-20261215"/.test(TERMS));
check('② 이용약관 부칙: 2026-12-15 개정 내역·사유', /2026년 12월 15일 개정\(2026년 12월 8일 공지\)/.test(TERMS) && /개정 사유: 결제대행사 NHN KCP 카드 결제 심사 기준/.test(TERMS));
check('② 시행 7일 전 공지(12/8 → 12/15)', (Date.parse('2026-12-15') - Date.parse('2026-12-08')) / 864e5 === 7);
check('② 환불 정책 맨 위: 개정 시행일 2026-12-15', /개정 시행일: 2026년 12월 15일<\/b>\(2026년 12월 8일 공지/.test(REFUND));
check('② 개인정보처리방침: 처리위탁(전자지급결제대행) NHN KCP 개정 안내', /개정 안내\(2026년 12월 8일 공지 · 2026년 12월 15일 시행\)<\/b>: 개인정보 처리위탁 표의 전자지급결제대행 업체를 <b>엔에이치엔케이씨피\(주\)\(NHN KCP\)<\/b>/.test(PRIV) && /<td>엔에이치엔케이씨피\(주\)\(NHN KCP\)<\/td><td>전자지급결제대행/.test(PRIV));

/* ③ 프리미엄 리포트 열람 기간 90일 */
const PR = read('assets/products.js');
const rv = ['single', 'pack', 'cy'].map(id => (new RegExp(`id: '${id}'[^]*?validity: '([^']+)'`).exec(PR) || [])[1]);
check('③ 리포트 3종 상품 정의: 결제일부터 90일 열람', rv.every(v => /^결제일부터 90일 열람/.test(v || '')), rv);
check('③ 상품 정의 어디에도 1년 열람 없음', !/1년 열람/.test(PR));
check('③ 결제 화면: 열람 기간 결제일부터 90일', /열람 기간 결제일부터 90일/.test(read('premium/checkout/index.html')) && !/열람 기간 1년/.test(read('premium/checkout/index.html')));
check('③ 상품 안내 화면: 열람 기간 결제일부터 90일 · 자동 결제 없음', /열람 기간은 결제일부터 90일<\/b>/.test(read('premium/index.html')));
check('③ 열람 화면: 만료 문구가 서버 만료일(s.expires)을 씀(1년 고정 문구 없음)', /열람 기간\(' \+ \(s\.expires/.test(read('premium/view/index.html')) && !/결제일부터 1년\)이 지났어요/.test(read('premium/view/index.html')));
check('③ 이용약관 제4조: 90일 · 12/8부터 결제분 즉시 90일 · 그 전 결제 완료 기존 주문만 1년(v95)', /웹 화면 열람 기간은 결제일부터 90일이며/.test(TERMS) && /2026년 12월 8일부터 결제하는 모든 프리미엄 리포트에 결제 즉시 적용/.test(TERMS) && /2026년 12월 8일 전에 이미 결제가 완료된 프리미엄 리포트는 결제일부터 1년/.test(TERMS) && !/12월 15일 전에 결제한 (프리미엄 )?리포트/.test(TERMS));
check('③ 환불 정책 한눈에 보기: 열람 기간 90일 · 1년은 12/8 전 결제 완료분만(v95)', /열람 기간: 결제일부터 <b>90일<\/b>/.test(REFUND) && /2026년 12월 8일부터 결제분은 바로 90일, 그 전에 이미 결제가 완료된 주문만 1년/.test(REFUND) && !/12월 15일 전 결제분은 1년/.test(REFUND));
check('③ 가격 그대로(9,900·29,000·9,900원)', /id: 'single'[^]*?amount: 9900/.test(PR) && /id: 'pack'[^]*?amount: 29000/.test(PR) && /id: 'cy'[^]*?amount: 9900/.test(PR));
{
  const GS = read('tools/agent-backend.gs');
  check('③ 서버: VIEW_DAYS=90 · VIEW_DAYS_OLD=365 · 기준 시각 2026-12-08 00:00 KST(공지일 — v95)', /const VIEW_DAYS = 90;/.test(GS) && /const VIEW_DAYS_OLD = 365;/.test(GS) && /const VIEW_DAYS_FROM = new Date\('2026-12-08T00:00:00\+09:00'\);/.test(GS));
  check('③ 서버 맨 위 v92 요약 한 줄(배포 안내)', /백엔드 \((?:v9\d: [^\n]*? \/ )?v92: 프리미엄 리포트 열람 기간 90일/.test(GS.slice(0, 600)) && /\* v92 변경 요약 한 줄\(대표 승인 2026-12-08 13:16/.test(GS));
  check('③ 서버 가격표 그대로', /single: \{ name: '단지 리포트', amount: 9900/.test(GS) && /pack:   \{ name: '비교 패키지', amount: 29000/.test(GS));
  const E = require('./gs-harness')({ now: '2027-01-20T10:00:00+09:00' });
  const OC = vm.runInContext('OC', E.ctx), OH = vm.runInContext('OH', E.ctx);
  vm.runInContext('orderSheet()', E.ctx);
  const sh = E.sheets['주문'];
  const mk = (id, paid, tok) => { const r = OH.map(() => ''); r[OC['주문번호']] = id; r[OC['상품']] = 'single'; r[OC['단지명']] = '예시아파트'; r[OC['단지키']] = '["k1"]'; r[OC['금액']] = 9900; r[OC['상태']] = '결제완료';
    r[OC['승인시각']] = new E.ctx.Date(paid); r[OC['열람토큰']] = E.T.hashOf(tok); r[OC['열람횟수']] = 0; sh.appendRow(r); };
  const tN = 'a'.repeat(40), tO = 'b'.repeat(40), tE = 'c'.repeat(40);
  const N1 = 'JDJ261220-00000000A1', O1 = 'JDJ261201-00000000B1', D1 = 'JDJ261208-00000000C1';   // 서버 주문번호 모양(JDJ + 6자리 - 16진 10자리)
  mk(N1, '2026-12-20T10:00:00+09:00', tN); mk(O1, '2026-12-01T10:00:00+09:00', tO); mk(D1, '2026-12-08T00:00:00+09:00', tE);
  const pay = b => JSON.parse(JSON.stringify(vm.runInContext('payDispatch(' + JSON.stringify(b) + ')', E.ctx)));
  let r = pay({ action: 'openReport', o: N1, t: tN });
  check('③ 시행일 뒤 결제(12/20): 만료일 = 결제일 + 90일(2027-03-20) · viewDays 90', r.ok && r.order.expires === '2027-03-20' && r.order.viewDays === 90, r);
  r = pay({ action: 'openReport', o: O1, t: tO });
  check('③ 공지일 전 결제 완료(12/1): 예전 1년 그대로(2027-12-01) — 기존 구매자 권리 보존', r.ok && r.order.expires === '2027-12-01' && r.order.viewDays === 365, r);
  r = pay({ action: 'openReport', o: D1, t: tE });
  check('③ 공지일(12/8) 0시 정각 결제: 90일(경계, v95)', r.ok && r.order.viewDays === 90, r);
  r = pay({ action: 'openReport', o: N1, t: tN, open: true });
  check('③ 90일 안: 열람 가능', r.ok && Array.isArray(r.keys) && r.keys[0] === 'k1', r);
  E.now = Date.parse('2027-03-21T10:00:00+09:00');
  r = pay({ action: 'openReport', o: N1, t: tN, open: true });
  check('③ 90일 지나면 열람 거절 + 만료일 안내(90일, 2027-03-20까지)', !r.ok && /결제일부터 90일, 2027-03-20까지/.test(r.err), r);
  r = pay({ action: 'openReport', o: O1, t: tO, open: true });
  check('③ 같은 날 예전 주문은 아직 열람 가능(1년)', r.ok, r);
  E.now = Date.parse('2027-12-02T10:00:00+09:00');
  r = pay({ action: 'openReport', o: O1, t: tO, open: true });
  check('③ 예전 주문도 1년 지나면 거절(1년 문구)', !r.ok && /결제일부터 1년, 2027-12-01까지/.test(r.err), r);
  check('③ viewDaysOf: 날짜를 못 읽으면 90일(긴 쪽으로 새지 않음)', vm.runInContext("viewDaysOf('') === 90 && viewDaysOf('x') === 90", E.ctx));
}

/* ④ 판매 화면 문구 */
{
  const vals = [...PR.matchAll(/validity: '([^']+)'/g)].map(m => m[1]);
  const long = vals.filter(v => /1년|12개월|6개월|연간|매년|매월 자동/.test(v));
  check('④ 상품 정의 이용·열람 기간: 90일 넘는 기간·자동 결제 없음(하트 충전 5년 유효기간만 예외 — 이용권 아닌 충전형)', long.length === 0 || long.every(v => v === '충전한 날부터 5년'), long);
  check('④ 동네 파트너 상품: 30일 이용권 한 번 결제·자동 결제 없음', /validity: '첫 30일 무료, 그 뒤 30일 이용권을 직접 결제\(자동 결제 없음\)/.test(PR) && !/둘째 달부터 매월 자동 결제/.test(PR));
  const DN = read('dongne/index.html');
  check('④ 동네 파트너 신청 화면: 30일 이용권 표기·자동 결제 없음 안내·연간 문구 없음', /30일 이용권을 한 번에 결제해요\(한 번에 최대 90일\)\. 자동 결제\(정기 결제\)는 없고/.test(DN) && !/연간 같은 긴 선결제/.test(DN) && /<td>30일 이용권 · 사무소 동/.test(DN));
  check('④ 동네 파트너 신청 화면: 자동 결제 안내·동의는 BILLING_OPEN(cfg.billing)일 때만', /\(cfg\.billing \? '<p>가입할 때 카드를 등록하고/.test(DN) && /if \(st\.cfg\.billing\) \{ if \(!document\.getElementById\('agPay'\)/.test(DN));
  const BM = read('brief/manage/index.html');
  check('④ 내 구독 관리: \'유료로 계속 받기(매월 자동 결제)\' 링크 화면은 BILLING_OPEN 일 때만', /if \(k === 'yes' && !\(\(window\.JDJ_SITE \|\| \{\}\)\.BILLING_OPEN === true\)\)/.test(BM));
  check('④ 자동 결제 화면 잠금 그대로(화면 BILLING_OPEN=false · PAID_OPEN=false)', /BILLING_OPEN: false/.test(read('assets/config.js')) && /PAID_OPEN: false/.test(read('assets/config.js')));
  const PT = require('../assets/pro-tools-core.js');
  const line = PT.priceLine({ plan: '프로 회원(구독)', month: 14900, year: 149000, launchMonth: 9900, launchMonths: 3, note: '운영자 메모' });
  check('④ 프로 회원 연 요금(149,000원)은 판매가로 안 보임(운영자 화면에도 "판매하지 않음")', /연 요금\(149,000원\)은 판매하지 않음/.test(line) && !/· 연 149,000원/.test(line), line);
  check('④ 프로 도구 화면은 닫혀 있음(PRO_TOOLS_ENABLED=false)', /PRO_TOOLS_ENABLED: false/.test(read('assets/config.js')));
  for (const f of ['premium/index.html', 'premium/checkout/index.html', 'brief/index.html', 'brief/subscribe/index.html', 'agent/index.html', 'ad/index.html', 'bunyang/apply/index.html', 'jeonse/guard/index.html', 'move/terms/index.html', 'move/partner/index.html']) {
    const b = badSales(visible(read(f))); check(`④ ${f}: 판매 조건으로 쓰인 자동 결제·연간·1년 문구 없음`, !b.length, b);
  }
}

/* ⑤ 카드사 체크사항 4 — 가격 표시 */
{
  const AD = read('ad/index.html');
  check('⑤ /ad/: \'문의 시 안내\'·\'가격 문의\'·\'가격문의\' 없음', !/문의 시 안내|가격 ?문의/.test(AD));
  const P = require('../assets/ad-prices.js');
  const m = AD.match(/function pkgLine\(key, pid\) \{[^]*?\n\}/)[0];
  const c = { PRICES: P.PRICES, PERIODS: P.PERIODS, periodPrice: P.periodPrice, launchPeriod: P.launchPeriod, man: P.man, CARD_MAX: 5000000, PL: id => (P.PERIODS.find(x => x.id === id) || {}).label || '' };
  vm.createContext(c); vm.runInContext(m, c);
  const lines = P.PERIODS.map(x => c.pkgLine('pkg_found', x.id));
  const won = s => [...s.replace(/500만 원 미만/g, '').matchAll(/([\d,.]+)만 원/g)].map(a => +a[1].replace(/,/g, '') * 1e4);
  check('⑤ 창립 광고주 분양 패키지: 어느 기간에도 500만 원(부가세 포함) 이상 판매가 표시 없음', lines.every(l => won(l).every(v => v * 1.1 < 5e6)), lines);
  check('⑤ 패키지 가격 자체는 그대로(정가 30일 400만 · 창립 129만)', P.PRICES.pkg_found.tiers[0].month === 4000000 && P.PRICES.pkg_found.launch === 1290000 && /30일 정가 400만 원 → 창립 광고주 129만 원/.test(lines[2]), lines[2]);
  const over = [];
  for (const k in P.PRICES) { const p = P.PRICES[k];
    if (p.tiers && !p.launch) for (const t of p.tiers) for (const x of P.PERIODS) { const q = P.periodPrice(t.month, x.id); if (q && q.total * 1.1 >= 5e6) over.push(k + ' ' + x.label); }
    if (p.weeks) for (const n of [1, 2, 4, 8, 12]) { const a = P.weeksPrice(p, n); if (a && a * 1.1 >= 5e6) over.push(k + ' ' + n + '주'); }
    if (p.once && p.once.list * 1.1 >= 5e6) over.push(k); }
  check('⑤ 단가표(정가) 상품·기간: 한 번 결제 500만 원(부가세 포함) 이상 없음', !over.length, over);
  check('⑤ 0원·1원 판매가 없음(상품 정의·광고 단가)', !/amount: [01],/.test(PR) && Object.values(P.PRICES).every(p => !(p.tiers || []).some(t => t.month <= 1) && !Object.values(p.weeks || {}).some(v => v <= 1)));
  check('⑤ 상품마다 가격·담긴 내용·상세 화면 링크(href)', [...PR.matchAll(/\{ id: '([a-z_]+)'[^]*?amount: (\d+)[^]*?includes: \[[^]*?href: '([^']+)'/g)].length >= 14);
}

console.log(`카드사 심사 기준(자동 결제 없음·최대 90일·리포트 90일·가격 표시) 시험: ${pass}개 통과, ${fail}개 실패`);
if (fail) process.exit(1);
