/* 미래가치 상품(단지 리포트 9,900원·비교 패키지 29,000원) 1차 출시 숨김 시험 — 실행: node tools/fv-sale-gate-test.js
   대표 2026-12-20 08:02 '유료 미래가치 리포트 결제 화면도 숨길까요, 카드사 심사 때문에 둘까요?' → '지금 숨겨도 될 듯'.
   ① 서버(tools/agent-backend.gs v184): FUTURE_SALE_OPEN=false 동안 새 주문·결제창·예측 맞히기 이용권이 두 상품을 거절, 다른 상품(청약 당첨 플랜)은 그대로,
      이미 결제 끝난 주문 열람은 그대로 · 켜면(true) 다시 팔림
   ② 화면 공용(assets/products.js · assets/pay.js): 설정(FUTURE_ENABLED·미리 보기) 없으면 두 상품이 목록·안내 칸·결제 가능에서 빠지고, 켜면 돌아옴 · 다른 상품은 그대로
   ③ 상품 안내(premium/)·결제(premium/checkout/)·예시(premium/sample/): 주소로 바로 와도 결제 단추 없이 '2차 출시 때 열려요'
   ④ 들어오는 길(홈·내 집 마련·전체 기능·미래가치·소개·무료 리포트·매물 점검·설명 글): 가린 상태에서 미래가치 상세 리포트 안내·링크 없음
   ⑤ 가격·코드는 지우지 않음(2차 때 켜기만) — 실제 브라우저 확인은 tools/fv-sale-gate-e2e.js */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let ok = 0, bad = 0;
function check(name, cond, got) { if (cond) { ok++; console.log('ok   ' + name); } else { bad++; console.log('FAIL ' + name + (got !== undefined ? '\n     got ' + JSON.stringify(got).slice(0, 400) : '')); } }

/* ---------- ① 서버 ---------- */
const K = (sd, code, dong, apt, band) => [sd, code, dong, apt, band].map(v => encodeURIComponent(v).replace(/~/g, '%7E').replace(/!/g, '%21')).join('~');
const k1 = K('s00', '11710', '가락동', '헬리오시티', '84㎡대'), k2 = K('s00', '11680', '대치동', '은마', '84㎡대'), kc = K('s00', '11680', '개포동', '예시 공고', 'cy2026000123');
const gs = read('tools/agent-backend.gs');
check('① 서버 v184 · 요약 줄이 v183 위 · FUTURE_SALE_OPEN = false', /const SERVER_VERSION = 'v(?:1(?:8[4-9]|9\d)|[2-9]\d\d)';/.test(gs) && gs.indexOf('v184 변경 요약') > 0 && gs.indexOf('v184 변경 요약') < gs.indexOf('v183 변경 요약') && /\nconst FUTURE_SALE_OPEN = false;/.test(gs));
check('① 가격표 그대로(단지 리포트 9,900 · 비교 패키지 29,000 · 청약 9,900)', /single: \{ name: '단지 리포트', amount: 9900/.test(gs) && /pack: +\{ name: '비교 패키지', amount: 29000/.test(gs) && /cy: +\{ name: '청약 당첨 플랜', amount: 9900/.test(gs));
function env(open) {
  return require('./gs-harness')({ now: '2026-12-20T10:00:00+09:00',
    patch: g => { g = g.replace('const PAID_OPEN = false;', 'const PAID_OPEN = true;'); return open ? g.replace('const FUTURE_SALE_OPEN = false;', 'const FUTURE_SALE_OPEN = true;') : g; } });
}
const E = env(false);
let r = E.post({ action: 'createOrder', product: 'single', keys: [k1], contact: '010-1234-5678', agree: true });
check('① 닫힘: 단지 리포트 새 주문 거절(fv_closed · 2차 출시 안내)', r.ok === false && r.code === 'fv_closed' && /2차 출시/.test(r.err), r);
r = E.post({ action: 'createOrder', product: 'pack', keys: [k1, k2], contact: 'a@b.co', agree: true });
check('① 닫힘: 비교 패키지 새 주문 거절', r.ok === false && r.code === 'fv_closed', r);
const ordersOf = X => (X.sheets['주문'] ? X.sheets['주문'].rows.length - 1 : 0);
check('① 닫힘: 주문 시트에 줄이 생기지 않음', ordersOf(E) <= 0, ordersOf(E));
r = E.post({ action: 'createOrder', product: 'cy', keys: [kc], contact: '010-1234-5678', agree: true });
check('① 다른 상품(청약 당첨 플랜)은 그대로 주문됨 · 금액 9,900', r.ok === true && r.amount === 9900, r);
/* 예전에 만들어 둔 결제대기 단지 리포트 주문(닫기 전) → 결제창·승인 안 함, 이용권도 못 씀 */
const E2 = env(true);
const o1 = E2.post({ action: 'createOrder', product: 'single', keys: [k1], contact: '010-1234-5678', agree: true });
check('① 열림(2차 출시 때): 단지 리포트 주문 다시 됨', o1.ok === true && o1.amount === 9900, o1);
const ctxClosed = (() => { const X = env(false); X.sheets['주문'] = E2.sheets['주문']; return X; })();
const ex = vm.runInContext(`kcpExpect('report', ${JSON.stringify(o1.orderId)})`, ctxClosed.ctx);
check('① 닫힘: 미리 만든 결제대기 단지 리포트 주문도 결제창 대조(kcpExpect) 거절', ex === null, ex);
const exOpen = vm.runInContext(`kcpExpect('report', ${JSON.stringify(o1.orderId)})`, E2.ctx);
check('① 열림: 같은 주문은 결제창 대조 통과(금액 9,900)', exOpen && exOpen.amount === 9900, exOpen);
let vErr = '';
try { vm.runInContext(`sessionUser = () => ({ k: 'U1' }); quizVoucherUse({ s: 'x', orderId: ${JSON.stringify(o1.orderId)} })`, ctxClosed.ctx); } catch (e) { vErr = String(e.message || e); }
check('① 닫힘: 예측 맞히기 이용권으로도 단지 리포트를 열 수 없음', /2차 출시/.test(vErr), vErr);
/* 이미 결제가 끝난 주문은 그대로(열람 권리) */
vm.runInContext(`(function(){ const o = findRow(${JSON.stringify(o1.orderId)}); setO(o.row, '상태', ST.paid); })()`, ctxClosed.ctx);
const exPaid = vm.runInContext(`kcpExpect('report', ${JSON.stringify(o1.orderId)})`, ctxClosed.ctx);
check('① 닫힘이어도 이미 결제 끝난 주문 대조는 그대로(열람·환불 권리)', exPaid && exPaid.status === '결제완료', exPaid);

/* ---------- ② 화면 공용 ---------- */
function loadProducts(site, search) {
  const w = { JDJ_SITE: site, location: { pathname: '/jangdaejang-calc/premium/', search: search || '' } };
  const c = { window: w, globalThis: w, location: w.location, localStorage: { getItem: () => null }, console };
  vm.createContext(c); vm.runInContext(read('assets/products.js'), c); return w.JDJ_PRODUCTS;
}
let C = loadProducts({ PAID_OPEN: false });
check('② 꺼짐: 목록에 단지 리포트·비교 패키지 없음', !C.LIST.some(p => p.id === 'single' || p.id === 'pack'), C.LIST.map(p => p.id));
check('② 꺼짐: 안내 칸·표가 비어 있음(single·pack)', C.box('single') === '' && C.box('pack') === '' && !C.table().includes('data-product="single"') && !C.table().includes('data-product="pack"'));
check('② 꺼짐: 다른 유료 상품(청약 당첨 플랜·등기 바로 확인)은 그대로', !!C.get('cy') && !!C.get('read') && C.table().includes('data-product="read"') && C.table().includes('data-product="cy"'));
check('② 꺼짐: 설정 파일이 없는 화면도 숨김(안전한 쪽)', !loadProducts(undefined).get('single'));
C = loadProducts({ FUTURE_ENABLED: true });
check('② 켜짐(FUTURE_ENABLED): 두 상품 돌아옴 · 금액 그대로', C.get('single') && C.get('single').amount === 9900 && C.get('pack') && C.get('pack').amount === 29000 && C.box('single').includes('9,900원'));
check('② 이 기기 미리 보기(?preview=fv)면 보임', !!loadProducts({}, '?preview=fv').get('single'));
function loadPay(site, search) {
  const w = { JDJ_SITE: site }, loc = { pathname: '/jangdaejang-calc/premium/', search: search || '' };
  vm.runInNewContext(read('assets/pay.js'), { window: w, location: loc, localStorage: { getItem: () => null }, document: { readyState: 'loading', addEventListener() {} }, navigator: { userAgent: '' }, console });
  return w.JDJ_PAY;
}
let P = loadPay({ PAID_OPEN: false, PAY_REVIEW: true });
check('② pay.js: 꺼짐이면 단지 리포트·비교 패키지 결제 불가(심사 모드여도) · 청약 당첨 플랜은 가능', !P.sellable('single') && !P.sellable('pack') && P.sellable('cy') && !P.sellable('nope'));
check('② pay.js: 안내 글에 결제 단추 없음 · 2차 출시', /2차 출시 때 열려요/.test(P.fvClosedHtml()) && !/<button|<a /.test(P.fvClosedHtml()));
P = loadPay({ FUTURE_ENABLED: true });
check('② pay.js: 켜지면 다시 결제 가능', P.sellable('single') && P.sellable('pack'));
check('② pay.js 가격표 그대로', P.PRODUCTS.single.amount === 9900 && P.PRODUCTS.pack.amount === 29000);

/* ---------- ③ 상품 안내·결제·예시 ---------- */
const pm = read('premium/index.html');
check('③ 상품 안내: 설정 파일을 pay.js·products.js 보다 먼저 실음', pm.indexOf('assets/config.js') > 0 && pm.indexOf('assets/config.js') < pm.indexOf('assets/pay.js') && pm.indexOf('assets/config.js') < pm.indexOf('assets/products.js'));
const plansTag = (/<section class="plans"[^>]*>/.exec(pm) || [''])[0];
check('③ 상품 안내: 단지 리포트·비교 패키지 칸은 처음부터 숨김([data-fv] hidden)', /\sdata-fv(\s|>)/.test(plansTag) && /\shidden(\s|>)/.test(plansTag), plansTag);
check('③ 상품 안내: [data-fv][hidden] 이 칸 모양(grid)보다 우선', /\[data-fv\]\[hidden\],\[data-fv-off\]\[hidden\]\{display:none!important\}/.test(pm));
/* 가린 상태 본문 글(스크립트·[data-fv] 칸 빼고)에 미래가치 상품 안내·가격이 없음 */
function stripFv(h) {
  let out = h, guard = 0;
  for (;;) {
    const m = /<([a-z0-9]+)[^>]*\sdata-fv(?:\s|>|=)[^>]*>/.exec(out); if (!m || guard++ > 200) break;
    const tag = m[1]; const re = new RegExp('<(/?)' + tag + '\\b[^>]*>', 'g'); re.lastIndex = m.index + m[0].length; let depth = 1, x;
    while (depth && (x = re.exec(out))) depth += x[1] ? -1 : 1;
    out = out.slice(0, m.index) + out.slice(x ? x.index + x[0].length : out.length);
  }
  return out;
}
const body = pm.slice(pm.indexOf('<body'), pm.indexOf('<script>', pm.indexOf('<body')));
const shown = stripFv(body).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
check('③ 상품 안내(가린 상태): 미래가치 상세 리포트·비교 패키지는 \'2차 출시 때 열려요\' 안내로만', (shown.match(/미래가치 상세 리포트/g) || []).length === 1 && /미래가치 상세 리포트·비교 패키지는 2차 출시 때 열려요/.test(shown), shown.match(/.{0,30}미래가치.{0,30}/g));
/* 12/20 17:23 대표 승인: 1차 상품 '단지 비교 패키지(검증 자료)' 29,000원 칸(id=danjiPackPlan)은 보임 — 그 칸을 뺀 나머지에 미래가치 29,000원이 없어야 */
const shownNoDp = stripFv(body.replace(/<section[^>]*id="danjiPackPlan"[\s\S]*?<\/section>/, '').replace(/<li><b>단지 비교 패키지\(검증 자료\)<\/b>[^<]*<\/li>/, '')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
check('③ 상품 안내(가린 상태): 9,900원·29,000원(미래가치)·단지 리포트 선택 단추 없음', !/29,000원/.test(shownNoDp) && !/단지 리포트 선택|비교 패키지 선택/.test(shown) && !/data-plan="(single|pack)"/.test(stripFv(body)));
check('③ 상품 안내(가린 상태): 미래가치 점수 문구 없음', !/미래가치 점수/.test(shown), shown.match(/.{0,30}미래가치 점수.{0,30}/g));
check('③ 상품 안내: 주소 ?p=single 로 와도 단지 고르기·결제 대신 안내(sellable)', /if \(plan && !P\.sellable\(plan\)\) \{/.test(pm) && /plan = ''; keys = \[\];/.test(pm) && /if \(!P\.sellable\(b\.dataset\.plan\)\) return;/.test(pm) && /if \(\$\('goPay'\)\.disabled \|\| !P\.sellable\(plan\)\) return;/.test(pm));
const D_OLD = '단지 리포트 9,900원, 비교 패키지 29,000원';
const head = pm.slice(0, pm.indexOf('</head>')).replace(/\sdata-fv-content="[^"]*"/g, '');
check('③ 상품 안내: 검색 설명(보이는 값)에 단지 리포트 가격 없음 · 원래 글은 켜면 되돌림', !head.includes(D_OLD) && (pm.match(/data-fv-content="[^"]*단지 리포트 9,900원/g) || []).length === 3);
const co = read('premium/checkout/index.html');
check('③ 결제 화면: 미래가치 상품이면 결제 화면 대신 안내(주문 만들기 전 return)', /if \(pr && !P\.sellable\(plan\)\) \{[\s\S]{0,400}fvClosedHtml\(\)[\s\S]{0,300}return;\s*\}/.test(co) && co.indexOf('!P.sellable(plan)') < co.indexOf("P.post('createOrder'"));
const sm = read('premium/sample/index.html');
check('③ 예시 화면: 미래가치 상품 예시 대신 안내 · 기본 상품은 보이는 첫 상품', /C\.FV_IDS/.test(sm) && /C\.get\(id\) \|\| C\.LIST\[0\]/.test(sm) && /2차 출시 때 열려요/.test(sm));

/* ---------- ④ 들어오는 길 ---------- */
const tagWith = (h, re) => (h.match(re) || []);
const fvHidden = t => /\sdata-fv(\s|>)/.test(t) && /\shidden(\s|>)/.test(t);
const home = read('index.html');
check('④ 홈: 무료·유료(미래가치 상세 리포트) 안내 줄은 처음부터 숨김', tagWith(home, /<p class="premlink pl-prem"[^>]*>/g).every(fvHidden) && tagWith(home, /<p class="premlink pl-prem"[^>]*>/g).length === 1);
const buy = read('buy/index.html');
check('④ 내 집 마련: 미래가치 상세 리포트 안내 줄 숨김', tagWith(buy, /<p class="premlink"[^>]*><a href="\.\.\/premium\/#freepaid"/g).every(t => fvHidden(t.slice(0, t.indexOf('>') + 1))) && /<p class="premlink" data-fv hidden><a href="\.\.\/premium\/#freepaid"/.test(buy));
const all = read('all/index.html');
check('④ 전체 기능: 무료·유료 한눈에 보기 링크도 숨김(대표 12/20 결정)', /<a href="\.\.\/premium\/#freepaid" data-fv hidden>무료·유료 한눈에 보기<\/a>/.test(all));
check('④ 미래가치 화면: 상세 리포트 줄 숨김', /<a class="arow" href="\.\.\/premium\/" data-track="value_premium" data-fv hidden>/.test(read('value/index.html')));
const ab = read('about/index.html');
check('④ 소개: 유료 목록의 미래가치 상세 리포트·프리미엄 리포트 설명 숨김', /<span data-fv hidden>미래가치 상세 리포트, <\/span>모닝 브리핑 구독/.test(ab) && /<p data-fv hidden><b>프리미엄 리포트<\/b>/.test(ab));
const br = read('buy/report/index.html');
check('④ 무료 리포트: 미래가치 상세 리포트 칸·단추·안내 줄은 FVP(미래가치 공개)일 때만', /const FVP = !!\(window\.JDJ_FV_ON && window\.JDJ_FV_ON\(\)\);/.test(br)
  && /\$\{tz \|\| !FVP \? '' : window\.JDJ_TEASER/.test(br) && /\$\{tz \|\| !FVP \? '' : `<a class="btn" href="\$\{JB\.SITE\}premium\/\?p=single/.test(br) && /\$\{FVP \? `<p class="premlink noprint"/.test(br)
  && br.indexOf('assets/config.js') < br.indexOf('const FVP'));
check('④ 매물 점검: 단지 리포트 칸은 상품 안내 한 곳(box → 꺼지면 빈 칸)', /PR\.box\('single'/.test(read('check/index.html')));
check('④ 내 집 시세: 단지 리포트 링크는 FV 일 때만(기존)', /\$\{has && FV \? `<a href="\.\.\/premium\/\?p=single/.test(read('mine/index.html')));
const nar = read('assets/narrative.js');
check('④ 설명 글(오를 이유 칸): 미리 보기 칸이 없는 화면의 안내 줄도 미래가치 공개일 때만', /if \(!T\) return fvSell \? `<p class="w3-pro">/.test(nar));
const cfgSrc = read('assets/config.js');
check('④ 켜는 날: config 가 [data-fv][hidden] 을 보이고 [data-fv-off] 를 숨김', /querySelectorAll\('\[data-fv\]\[hidden\]'\)\.forEach\(function \(e\) \{ e\.hidden = false; \}\)/.test(cfgSrc) && /querySelectorAll\('\[data-fv-off\]'\)\.forEach\(function \(e\) \{ e\.hidden = true; \}\)/.test(cfgSrc));
check('④ 화면 설정: FUTURE_ENABLED 는 여전히 꺼짐(2차 출시 전)', !/\n\s*FUTURE_ENABLED:\s*true/.test(cfgSrc));
const feat = JSON.parse(read('assets/guide/features.json'));
const fp = (Array.isArray(feat) ? feat : feat.features || []).find(x => x && x.id === 'premium');
check('④ 길잡이 기능 목록: 프리미엄 설명이 \'단지 심층 분석\'이 아님', !fp || !/단지 심층 분석/.test(fp.d || ''), fp);

/* ---------- ⑤ 지우지 않음 ---------- */
check('⑤ 코드·상품 지우지 않음(products.js 두 상품 · 상품 안내 칸 · 결제 흐름 남음)', /id: 'single', group: 'report', fv: true/.test(read('assets/products.js')) && /id: 'pack', group: 'report', fv: true/.test(read('assets/products.js')) && /data-plan="single"/.test(pm) && /data-plan="pack"/.test(pm) && /P\.post\('createOrder'/.test(co));

console.log(`\nfv-sale-gate-test: ${ok} 통과, ${bad} 실패`);
process.exit(bad ? 1 : 0);
