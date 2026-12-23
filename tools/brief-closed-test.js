/* 모닝 브리핑(매일 메일) 판매 끝 시험 — 대표 12/23 22:40 확정(engine #71·#388): 매일 아침 소식은 무료 비서톡, 유료는 주간 브리핑 구독(출시 예정, 결제 단추 없음).
   ① 서버: 새 체험·이용권 주문·요금제 올리기 거절 / 조회·해지·환불·결제 승인 마무리는 막지 않음 / 구형 일일 발송 범위 all
   ② 화면: 구독 화면·브리핑 소개 화면은 판매 끝 안내 + 비서톡 + 주간 구독 '출시 예정'(가격·결제 단추 없음) + 기존 구매자 구독 관리·환불 안내
   ③ 상품 표(premium/)에서 이용권 4종이 빠지고, 구독 관리 칸(box)은 그대로 */
const fs = require('fs'), path = require('path'), vm = require('vm');
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) pass++; else { fail++; console.log('실패:', n, d !== undefined ? JSON.stringify(d).slice(0, 300) : ''); } };
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const GS = rd('tools/agent-backend.gs');
const body = name => { const i = GS.indexOf('function ' + name + '('); return i < 0 ? '' : GS.slice(i, GS.indexOf('\nfunction ', i + 10)); };
/* ① 서버 */
ok('서버: BRIEF_SALE_CLOSED = true · 일일 발송 범위 all · 버전 v210 이상', /const BRIEF_SALE_CLOSED = true;/.test(GS) && /const BRIEF_DAILY_STOP = 'all';/.test(GS) && +(/const SERVER_VERSION = 'v(\d+)'/.exec(GS) || [0, 0])[1] >= 210);
['briefTrial', 'briefOrder'].forEach(f => ok(`서버: ${f} 맨 앞에서 판매 끝 거절`, /^function \w+\(b\) \{\n  if \(BRIEF_SALE_CLOSED\) throw new Error\(BRIEF_SALE_CLOSED_MSG\);/.test(body(f)), body(f).slice(0, 120)));
ok('서버: briefChange 내리기(다음 요금제 적기)는 그대로, 올리기(차액 결제)만 거절', (() => { const b = body('briefChange'), i = b.indexOf("kind: 'next'"), j = b.indexOf('BRIEF_SALE_CLOSED'); return i > 0 && j > i && j < b.indexOf('b.agree'); })());
['briefMine', 'briefStop', 'briefRefund', 'briefConfirm', 'briefUpdate'].forEach(f => ok(`서버: ${f}(이미 산 분 권리)는 막지 않음`, body(f).length > 0 && !/BRIEF_SALE_CLOSED/.test(body(f))));
/* 실제 실행: 판매 끝이면 briefTrial·briefOrder 가 안내 문구로 거절(시트·결제 호출 전) */
{ const c = vm.createContext({ console }); vm.runInContext(`${GS.slice(GS.indexOf('const BRIEF_SALE_CLOSED'), GS.indexOf('function briefTrial('))}${body('briefTrial')}\n${body('briefOrder')}\nthis.T = briefTrial; this.O = briefOrder; function briefCommon(){ throw new Error('여기까지 오면 안 됨'); }`, c);
  for (const [n, f] of [['체험', c.T], ['이용권 주문', c.O]]) { let m = ''; try { f({ product: 'brief', agree: true }); } catch (e) { m = e.message; } ok(`실행: ${n} → 판매 끝 안내`, /새로 신청을 받지 않아요/.test(m) && /비서톡/.test(m) && /출시 예정/.test(m), m); } }
/* ② 화면 */
global.window = undefined;
const B = require('../assets/brief-core.js');
const Bc = B.CLOSED != null ? B : (globalThis.JDJ_BRIEF || {});
ok('화면: brief-core CLOSED = true', Bc.CLOSED === true);
const H = Bc.closedHtml ? Bc.closedHtml('../../') : '';
global.window = { JDJ_SITE: { ASSISTANT_ENABLED: true } };
ok('판매 끝 안내: 무료 비서톡 연결(내 비서 켜짐 → assistant/)', /새로 신청을 받지 않아요/.test(Bc.closedHtml('../../')) && /href="\.\.\/\.\.\/assistant\/"/.test(Bc.closedHtml('../../')) && /무료 비서톡/.test(H));
global.window = { JDJ_SITE: {} };
ok('판매 끝 안내: 내 비서가 꺼져 있으면 상담 대화(solve/)로', /href="\.\.\/\.\.\/solve\/\?chat=1"/.test(Bc.closedHtml('../../')));
global.window = undefined;
ok('판매 끝 안내: 주간 브리핑 구독 일반용·전문가용·매주 월요일·출시 예정', /주간 브리핑 구독/.test(H) && /출시 예정/.test(H) && /일반용/.test(H) && /전문가용/.test(H) && /매주 월요일/.test(H));
ok('판매 끝 안내: 가격·결제 단추 없음', !/\d,\d{3}원|월 \d|결제하고|무료로 받아 보기|data-act="pay"|id="pay"/.test(H) && /결제를 받지 않아요/.test(H));
ok('판매 끝 안내: 이미 산 분 — 구독 관리·일할 환불·환불 정책', /href="\.\.\/\.\.\/brief\/manage\/"/.test(H) && /일할 환불/.test(H) && /refund\/#brief/.test(H));
const SUB = rd('brief/subscribe/index.html');
ok('구독 화면: 로그인·요금제보다 먼저 판매 끝 안내 후 끝', /async function boot\(\)\{\n  if \(B\.CLOSED\) \{ \$\('main'\)\.innerHTML = B\.closedHtml\('\.\.\/\.\.\/'\);[^\n]*return; \}/.test(SUB));
const BI = rd('brief/index.html');
ok('브리핑 소개 화면: 판매 화면 대신 안내 · 오늘 브리핑 화면 구독 칸·작은 띠도 안내로', /function salesHtml\(IX, MH\)\{\n  if \(B\.CLOSED\) return/.test(BI) && /isSub\(\) \|\| B\.CLOSED \? ''/.test(BI) && /if \(B\.CLOSED\) h \+= B\.closedHtml\('\.\.\/', \{ h: 2 \}\)/.test(BI));
ok('브리핑 화면: 내 구독 관리 연결은 그대로', /href="manage\/" data-track="brief_to_manage">내 구독 관리/.test(BI));
/* ③ 상품 표 */
const ctx = vm.createContext({ window: { JDJ_SITE: { PAID_OPEN: false } }, console }); ctx.window.window = ctx.window;
vm.runInContext(rd('assets/products.js').replace(/\(typeof window !== 'undefined' \? window : [^)]*\)/, '(window)'), ctx);
const PR = ctx.window.JDJ_PRODUCTS;
if (PR) {
  const T = PR.table();
  ok('상품 표: 모닝 브리핑 이용권 4종 빠짐', !/data-product="brief(_plus|_pro|_pro_plus)?"/.test(T), (T.match(/data-product="[^"]+"/g) || []).join(' '));
  ok('상품 표: 다른 상품(단지 리포트 등)은 그대로', /data-product="danji/.test(T) || /data-product=/.test(T));
  ok('구독 관리 칸(box)은 그대로 — 이미 산 분이 담긴 것·환불을 볼 수 있음', /모닝 브리핑 기본/.test(PR.box('brief', { mode: 'info' })));
} else ok('products.js 불러오기', false);
console.log(`모닝 브리핑 판매 끝: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
