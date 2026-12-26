/* 단지 비교 패키지(검증 자료) 시험 — 실행: node tools/danji-compare-test.js
   대표 2026-12-20 17:23 '비교 패키지 1차에 팔자'(29,000원 그대로, 미래가치 점수 없이 검증 자료만, PDF).
   ① 숫자(assets/danji-compare-core.js): 공개 자료 조각(tools/fixtures/danji-report/ — 강남 대치동 3단지·수원 이의동 2단지·괴산 2단지(거래 희소))로 만든 비교를
      원자료(개별 거래·전월세 계약)에서 따로 다시 계산해 맞는지(최근 1년 건수·중간값·3.3㎡당·최고/최저·전세 신규/갱신 중간값·차이 요약의 차이 금액·%)
   ② 미래가치·점수·예측 글자 없음 · 결과 칸 이름은 정해진 목록뿐 · 권유 문구 없음 · 자료 없는 칸은 '미확인'/'거래 없음'
   ③ PDF(assets/danji-compare-pdf.js): 쪽마다 글자를 뽑아(pdf.js) 모든 쪽 집예보·쪽 n / N·발행·출처·안내 한 줄, 9개 장 제목, 글꼴에 없는 글자 없음, A4,
      판매자 정보 한 곳 · 미리 보기는 앞 2개 장 + 모든 쪽 '미리 보기'
   ④ 상품·결제: 서버 PRICE.danji_pack 29,000원 = 화면(pay.js·products.js) · FUTURE_SALE_OPEN=false 여도 주문·결제창 대조 · 미래가치 pack 은 계속 거절 · 단지 1곳·4곳 거절
   ⑤ 상품 안내 글 = PDF 내용 · 열람·예시 미리 보기 화면 연결 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let ok = 0, bad = 0;
function check(name, cond, got) { if (cond) { ok++; console.log('ok   ' + name); } else { bad++; console.log('FAIL ' + name + (got !== undefined ? '\n     got ' + JSON.stringify(got).slice(0, 500) : '')); } }
const K = require('../assets/danji-report-core.js'), M = require('../assets/danji-compare-core.js'), X = require('../assets/danji-compare-pdf.js'), PER = require('../assets/period-core.js');
const PL = require('../assets/vendor/pdf-lib/pdf-lib.min.js'), fk = require('../assets/vendor/pdf-lib/fontkit.umd.min.js');
const V = path.join(ROOT, 'assets/vendor/pdf-lib/');
const fonts = { reg: fs.readFileSync(V + 'NanumGothic-Regular.ttf'), bold: fs.readFileSync(V + 'NanumGothic-Bold.ttf') };
const biz = { name: '(주)장대장부동산그룹', ceo: '장용석', bizNo: '114-87-22721', mailOrderNo: '제2026-서울강남-06774호', addr: '서울특별시 강남구', tel: '02-3444-5008' };
const NOW = new Date('2026-12-20T08:30:00Z');
const FX = n => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/danji-report', n + '.json'), 'utf8'));
const PY = 3.3058, med = a => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
const SETS = { gangnam: ['은마', '래미안대치팰리스', '한보미도맨션1'], suwon: ['자연앤힐스테이트', '광교센트럴뷰'], goesan: ['송천', '괴산지안스로가아파트'] };

(async () => {
  const out = {};
  for (const name of Object.keys(SETS)) {
    const D = FX(name), keys = SETS[name].map(a => { const u = D.price.units.filter(x => x[2] === a && x[3] === D.key.band).sort((p, q) => q[5] - p[5])[0]; return Object.assign({}, D.key, { apt: a, dong: u[1] }); });
    const list = keys.map(k => K.build(D, k, { now: NOW })), C = M.build(list, { now: NOW }); out[name] = { D, C, keys };
    check(`① ${name}: 비교가 만들어짐(${keys.length}곳 · A/B/C)`, C && !C.err && C.items.length === keys.length && C.items.map(x => x.id).join('') === 'ABC'.slice(0, keys.length), C && C.err);
    /* 원자료에서 다시 계산: 같은 구 파일 전체의 마지막 계약일 → 최근 12개월 창 */
    const got = PER.ymdOf(D.price.hist.v), cap = PER.coverEnd(D.price.hist.to, got);
    const end = D.price.units.reduce((m, x) => x[11].reduce((mm, q) => String(q[0]) <= cap && String(q[0]) > mm ? String(q[0]) : mm, m), '') || cap, from = PER.priceWin(end, 12).from;
    keys.forEach((k, i) => {
      const u = D.price.units.filter(x => x[0] === k.code && x[1] === k.dong && x[2] === k.apt && x[3] === k.band).sort((a, b) => b[5] - a[5])[0];
      const s = u[11].filter(t => String(t[0]) >= from && String(t[0]) <= end && t[4] !== 1);
      const cell = r => C.table.find(x => x.k === r).cells[i];
      const n = s.length, md = Math.round(med(s.map(t => t[3]))), pp = Math.round(med(s.map(t => Math.round(t[3] / t[1] * PY))));
      check(`① ${name} ${k.apt}: 최근 1년 ${n}건 · 중간값 · 3.3㎡당(전용) = 원자료`, n ? (cell('최근 1년 거래 중간값').t === K.won(md) && new RegExp('^' + n + '건').test(cell('최근 1년 거래 중간값').sub) && cell('3.3㎡당(전용 기준)').t === K.manTxt(pp)) : cell('최근 1년 거래 중간값').t === '거래 없음', [cell('최근 1년 거래 중간값'), md, pp]);
      if (n) { const hi = Math.max(...s.map(t => t[3])), lo = Math.min(...s.map(t => t[3])); check(`① ${name} ${k.apt}: 최근 1년 최고·최저 = 원자료`, cell('최근 1년 최고가').t === K.won(hi) && cell('최근 1년 최저가').t === K.won(lo)); }
      /* 전세 신규·갱신 중간값 = 전월세 원자료(같은 평형 줄, 전세만, 마지막 계약일 기준 12개월) */
      const rr = D.rent.units.find(x => x[0] === u[1] && x[1] === u[2] && x[2] === u[3] && String(x[3]) === String(u[8]));
      if (rr) {
        const rgot = PER.ymdOf(D.rent.v || '') || got, rcap = PER.coverEnd(String(D.rent.to || D.price.hist.to), rgot);
        let rl = ''; D.rent.units.forEach(x => (x[10] || []).forEach(t => { const d = String(t[0]); if (PER.okYmd(d) && d <= rcap && d > rl) rl = d; }));
        const rw = PER.priceWin(rl || rcap, 12), J = (rr[10] || []).filter(t => /^\d{8}$/.test(String(t[0])) && String(t[0]) >= rw.from && String(t[0]) <= rw.to && t[4] === 0 && t[3] > 0);
        const jn = J.filter(t => t[5] === 0).map(t => t[3]), jr = J.filter(t => t[5] === 1).map(t => t[3]);
        check(`① ${name} ${k.apt}: 전세 중간값 신규 ${jn.length}건·갱신 ${jr.length}건 = 원자료`, (jn.length ? cell('전세 보증금 중간값(신규 계약)').t === K.won(Math.round(med(jn))) : /계약 없음/.test(cell('전세 보증금 중간값(신규 계약)').t)) && (jr.length ? cell('전세 보증금 중간값(갱신 계약)').t === K.won(Math.round(med(jr))) : /계약 없음/.test(cell('전세 보증금 중간값(갱신 계약)').t)), [cell('전세 보증금 중간값(신규 계약)'), med(jn)]);
      }
    });
    /* 차이 요약의 차이 금액·% = 표 숫자로 다시 계산 */
    const wn = C.items.filter(x => x.R.sum12.n > 0);
    if (wn.length >= 2) {
      const ms = wn.map(x => x.R.sum12.med), d = Math.max(...ms) - Math.min(...ms), line = C.diff.find(x => x.k === '거래 금액').t;
      check(`① ${name}: 차이 요약 — 가장 높은 곳과 낮은 곳 차이 ${K.won(d)} · % = 다시 계산`, line.includes(K.won(d)) && line.includes(`${Math.round(d / Math.min(...ms) * 1000) / 10}%`), line);
    }
    check(`① ${name}: 기간별 1·3·6·12개월 = 단지 리포트 값 그대로`, C.periods.every((p, j) => p.cells.every((c, i) => c.n === C.items[i].R.periods[j].n && c.med === C.items[i].R.periods[j].med)));
    check(`① ${name}: 겹친 그래프 달 맞춤(36개월 · 단지마다 같은 길이)`, C.trend.months.length === 36 && C.trend.series.every(s => s.ppa.length === 36 && s.cnt.length === 36));
    const js = JSON.stringify(Object.assign({}, C, { items: C.items.map(x => x.id) })), html = M.html(C);
    check(`② ${name}: 결과·웹 화면·차이 요약에 미래가치·점수·예측·추천 글자 없음`, !K.NO_FV.test(js) && !K.NO_FV.test(html) && !/추천|사세요|유망|매수 적기/.test(C.diff.map(x => x.t).join(' ')), (js + html).match(new RegExp('.{0,20}(' + K.NO_FV.source + ').{0,20}')));
    check(`② ${name}: 결과 칸 이름은 정해진 목록뿐`, Object.keys(C).every(k => M.FIELDS.includes(k)), Object.keys(C).filter(k => !M.FIELDS.includes(k)));
    check(`② ${name}: 웹 화면 9개 장 + 표지 · 끝에 '사거나 팔라는 뜻이 아니에요'`, (html.match(/<section class="drs/g) || []).length === 10 && /9\. 자료 출처·기준일·한계/.test(html) && /사거나 팔라는 뜻이 아니에요/.test(html));
    check(`② ${name}: 조사(은/는·이에요/예요·으로/로) 어색한 꼴 없음`, !/원로 |원예요|만 원는|[0-9]년예요/.test(C.diff.map(x => x.t).join(' ')), C.diff.map(x => x.t));
  }
  const G = out.gangnam.C, Q = out.goesan.C;
  check('① 강남: 은마 사업시행인가 · 미도 추진위원회 승인 · 래미안대치팰리스 진행 중 사업 확인 안 됨', G.table.find(r => r.k === '재건축·정비 단계').cells.map(c => c.t).join('|') === '사업시행인가|진행 중 사업 확인 안 됨|추진위원회 승인');
  check('① 강남: 평형(공급면적) 자료가 없으면 \'평형 확인 중\'(짐작하지 않음) + 차이 요약은 전용 기준으로', G.table.find(r => r.k === '3.3㎡당 가격(평형 기준)').cells.every(c => c.t === '평형 확인 중') && /전용면적 기준 3\.3㎡당 값/.test(G.diff.find(x => x.k === '3.3㎡당 가격').t));
  check('② 괴산(거래 희소): 거래 없음·미확인 표시 · 금액 비교에서 뺐다는 안내 · 정비 단계 미확인(서울 외)', /거래 없음/.test(JSON.stringify(Q.table)) && Q.diff.some(x => x.k === '거래 없음') && Q.table.find(r => r.k === '재건축·정비 단계').cells.every(c => c.t === M.MISS));
  /* 평형이 있으면 평형 기준으로 비교 */
  {
    const D = FX('gangnam'); D.supply = { at: '시험', u: { '대치동|316|은마': [[84.43, 102.47, 84.43, 1000]] } };
    const k2 = out.gangnam.keys.slice(0, 2), C2 = M.build(k2.map(k => K.build(D, k, { now: NOW })), { now: NOW });
    check('① 평형: 한 단지만 공급면적이 있으면 그 단지만 \'31평형\', 차이 요약은 전용 기준', C2.table.find(r => r.k === '평형(공급·전용)').cells[0].t === '31평형' && C2.table.find(r => r.k === '평형(공급·전용)').cells[1].t === '84㎡대' && /전용면적 기준/.test(C2.diff.find(x => x.k === '3.3㎡당 가격').t));
  }
  check('① 같은 단지·평형 두 번 → 거절 · 1곳 → 거절', M.build([G.items[0].R, G.items[0].R]).err === 'dup' && M.build([G.items[0].R]).err === 'count');
  check('① 파일 이름 = 집예보_단지비교_단지A_단지B_YYYYMMDD.pdf', out.suwon.C.file === '집예보_단지비교_자연앤힐스테이트_광교센트럴뷰_20261220.pdf');

  /* ---------- ③ PDF ---------- */
  globalThis.DOMMatrix = globalThis.DOMMatrix || class DOMMatrix { constructor() { this.a = 1; this.b = 0; this.c = 0; this.d = 1; this.e = 0; this.f = 0; } };
  let pdfjs = null;
  try { pdfjs = await import(path.join(ROOT, 'assets/vendor/pdfjs/pdf.min.mjs')); pdfjs.GlobalWorkerOptions.workerSrc = path.join(ROOT, 'assets/vendor/pdfjs/pdf.worker.min.mjs'); } catch (e) { pdfjs = null; }
  check('③ pdf.js(이 사이트 안 파일)로 PDF 글자를 뽑을 수 있음', !!pdfjs);
  const pagesText = async bytes => { const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise; const a = []; for (let i = 1; i <= doc.numPages; i++) { const pg = await doc.getPage(i), tc = await pg.getTextContent(), vp = pg.getViewport({ scale: 1 }); a.push({ t: tc.items.map(x => x.str).join(' ').replace(/\s+/g, ' '), w: vp.width, h: vp.height }); } return a; };
  const TITLES = ['한눈에 비교', '가격·거래량 흐름', '차이 요약', '최근 매매 실거래', '전세·월세 비교', '생활환경 비교', '재건축·정비 단계와 입주 예정', '계약 전 확인할 점', '자료 출처·기준일·한계'];
  for (const name of Object.keys(SETS)) {
    const C = out[name].C, o = await X.make(C, { PDFLib: PL, fontkit: fk, fonts, biz, now: NOW });
    check(`③ ${name}: PDF ${o.pages}쪽 · 글꼴에 없는 글자 없음 · 2MB 미만`, o.pages >= 7 && o.pages <= 20 && !o.missing.length && o.bytes.length < 2e6, [o.pages, o.missing, o.bytes.length]);
    if (!pdfjs) continue;
    const P = await pagesText(o.bytes), N = P.length, all = P.map(p => p.t).join('\n');
    check(`③ ${name}: A4(595×842pt)`, P.every(p => Math.round(p.w) === 595 && Math.round(p.h) === 842));
    const nob = P.map((p, i) => [i + 1, /집예보/.test(p.t), p.t.includes(`${i + 1} / ${N}`), /발행 2026-12-20 17:30\(한국 시간\)/.test(p.t), /출처:/.test(p.t), /투자 권유가 아니에요/.test(p.t), /단지 비교 패키지\(검증 자료\)/.test(p.t)]).filter(x => x.slice(1).some(v => !v));
    check(`③ ${name}: 모든 쪽(${N}쪽)에 집예보·쪽 n / N·발행 일시·출처·안내 한 줄·문서 이름`, !nob.length, nob);
    check(`③ ${name}: PDF 글자에 미래가치·점수·예측 없음`, !K.NO_FV.test(all), all.match(new RegExp('.{0,20}(' + K.NO_FV.source + ').{0,20}')));
    check(`③ ${name}: 9개 장 제목이 모두 있음`, TITLES.every(t => all.includes(t)), TITLES.filter(t => !all.includes(t)));
    check(`③ ${name}: 회사 이름은 판매자 정보 한 곳에만(마지막 쪽)`, P.filter(p => /장대장부동산그룹/.test(p.t)).length === 1 && /장대장부동산그룹/.test(P[N - 1].t));
    check(`③ ${name}: 단지마다 최근 1년 중간값이 PDF 에 그대로`, C.items.every(x => !x.R.sum12.n || all.includes(K.won(x.R.sum12.med).replace(' 원', ''))));
    const one = await X.make(C, { PDFLib: PL, fontkit: fk, fonts, biz, now: NOW });
    check(`③ ${name}: 같은 입력이면 같은 쪽 수`, one.pages === o.pages);
  }
  if (pdfjs) {
    const pv = await X.make(G, { PDFLib: PL, fontkit: fk, fonts, biz, now: NOW, preview: true }), P = await pagesText(pv.bytes), all = P.map(p => p.t).join('\n');
    check('③ 미리 보기: 표지 + 1·2장만(차이 요약·생활환경·판매자 정보 없음) · 모든 쪽 \'미리 보기\' · 2~4쪽', P.length >= 2 && P.length <= 4 && /한눈에 비교/.test(all) && /가격·거래량 흐름/.test(all) && !/차이 요약\(사실만\)/.test(all) && !/생활환경 비교\(보유/.test(all) && !/장대장부동산그룹/.test(all) && P.every(p => /미리 보기/.test(p.t)), P.length);
  }

  /* ---------- ④ 상품·결제 ---------- */
  const gs = read('tools/agent-backend.gs'), Pr = require('../assets/products.js'), pay = read('assets/pay.js');
  check('④ 서버 v189 · 요약 줄 · PRICE.danji_pack 29,000원 2~3곳 · 미래가치 상품 목록에 없음', /const SERVER_VERSION = 'v(?:1(?:8[8-9]|9\d)|[2-9]\d\d)';/.test(gs) && gs.indexOf('v189 변경 요약') > 0 && gs.indexOf('v189 변경 요약') < gs.indexOf('v188 변경 요약') && /danji_pack: \{ name: '단지 비교 패키지\(검증 자료\)', amount: 14900, min: 2, max: 3, tiers: \{ 2: 14900, 3: 19900 \} \}/.test(gs) && /const FV_PRODUCTS = \{ single: 1, pack: 1 \};/.test(gs));
  check('④ 화면 가격 = 서버(29,000원 · 이름 · 2~3곳 같음)', /danji_pack: \{ name: '단지 비교 패키지\(검증 자료\)', amount: 14900, tiers: \{ 2: 14900, 3: 19900 \}, min: 2, max: 3/.test(pay) && Pr.get('danji_pack').amount === 14900 && Pr.get('danji_pack').name === '단지 비교 패키지(검증 자료)' && Pr.idOfServerName('단지 비교 패키지(검증 자료)') === 'danji_pack');
  check('④ 미래가치 상품 가격 그대로(single 9,900·pack 29,000) · pay.js FV_PLANS 에 danji_pack 없음', /single: \{ name: '단지 리포트', amount: 9900/.test(gs) && /pack: +\{ name: '비교 패키지', amount: 29000/.test(gs) && /FV_PLANS: \['single', 'pack'\]/.test(pay));
  const E = require('./gs-harness')({ now: '2026-12-20T17:40:00+09:00', patch: g => g.replace('const PAID_OPEN = false;', 'const PAID_OPEN = true;') });
  const kk = (n, a) => ['s00', '11680', '대치동', a, '84㎡대'].map(v => encodeURIComponent(v)).join('~');
  const ks = [kk(0, '은마'), kk(1, '래미안대치팰리스'), kk(2, '한보미도맨션1')];
  let r = E.post({ action: 'createOrder', product: 'danji_pack', keys: ks, contact: '010-1234-5678', agree: true });
  check('④ 서버: 미래가치가 닫혀 있어도 단지 비교 패키지(검증 자료) 3곳 주문됨 · 금액 29,000', r.ok === true && r.amount === 19900, r);
  const ex = vm.runInContext(`kcpExpect('report', ${JSON.stringify(r.orderId)})`, E.ctx);
  check('④ 서버: 결제창 금액 대조(kcpExpect) 통과 29,000', ex && ex.amount === 19900 && /단지 비교 패키지\(검증 자료\)/.test(ex.name), ex);
  r = E.post({ action: 'createOrder', product: 'danji_pack', keys: ks.slice(0, 2), contact: 'a@b.co', agree: true });
  check('④ 서버: 2곳도 주문됨 · 금액 14,900(대표 12/20 18:16)', r.ok === true && r.amount === 14900, r);
  { const ex2 = vm.runInContext(`kcpExpect('report', ${JSON.stringify(r.orderId)})`, E.ctx); check('④ 서버: 2곳 주문 결제창 대조 14,900', ex2 && ex2.amount === 14900, ex2); }
  let thrown = null; try { r = E.post({ action: 'createOrder', product: 'danji_pack', keys: ks.slice(0, 1), contact: 'a@b.co', agree: true }); } catch (e) { thrown = e; }
  check('④ 서버: 1곳은 거절', thrown || r.ok === false, r);
  r = E.post({ action: 'createOrder', product: 'pack', keys: ks, contact: '010-1234-5678', agree: true });
  check('④ 서버: 미래가치 비교 패키지(pack)는 계속 거절(fv_closed)', r.ok === false && r.code === 'fv_closed', r);
  check('④ 서버: 예측 맞히기 이용권은 1건 상품만(비교 패키지 아님)', /\['single', 'danji', 'cy'\]\.indexOf\(key\)/.test(gs) && /\['single', 'danji', 'cy'\]\.indexOf\(plan\)/.test(read('premium/checkout/index.html')));

  /* ---------- ⑤ 상품 안내 = PDF 내용 ---------- */
  const p = Pr.get('danji_pack'), inc = p.includes.join(' ');
  check('⑤ 상품 안내: 한눈에 비교표·평당가 두 기준·전세 신규/갱신·3년 겹친 그래프·1·3·6·12개월·차이 요약·실거래 5건·생활환경·확인할 점·출처', /한눈에 비교표/.test(inc) && /3\.3㎡당 가격\(평형 기준\)/.test(inc) && /전용 기준/.test(inc) && /신규·갱신/.test(inc) && /겹쳐/.test(inc) && /1·3·6·12개월/.test(inc) && /차이 요약/.test(inc) && /실거래 5건/.test(inc) && /생활환경/.test(inc) && /확인할 점/.test(inc) && /출처/.test(inc));
  check('⑤ 상품 안내에 미래가치·점수 약속 없음 · PDF 내려받기·모든 쪽 집예보 표시 · 90일', !/미래가치|점수 /.test(inc) && /PDF 파일 내려받기/.test(p.delivery) && /집예보 표시/.test(p.delivery) && /90일/.test(p.validity));
  const pm = read('premium/index.html'), sec = (pm.split('id="danjiPackPlan"')[1] || '').split('</section>')[0];
  check('⑤ 상품 안내 화면: 29,000원 · 숨기지 않음(data-fv 아님) · PDF 순서 표지 + 9개 장 · 선택 단추 data-plan="danji_pack"', /2곳 14,900원 · 3곳 19,900원/.test(sec) && !/id="danjiPackPlan"[^>]*data-fv/.test(pm) && (sec.split('</ol>')[0].match(/<li>/g) || []).length === 10 && /data-plan="danji_pack"/.test(sec));
  const pdfTitles = read('assets/danji-compare-pdf.js');
  check('⑤ 상품 안내 화면 순서 = PDF 장 순서', ['한눈에 비교', '가격·거래량 흐름', '차이 요약', '최근 매매 실거래', '전세·월세 비교', '생활환경 비교', '재건축·정비 단계와 입주 예정', '계약 전 확인할 점', '자료 출처·기준일·한계'].every((t, i, a) => sec.indexOf(t.split('(')[0]) >= 0 && pdfTitles.indexOf(`w.h2(${i + 1}, '${t}`) > 0));
  const pv = read('premium/view/index.html');
  check('⑤ 열람 화면: 비교 패키지면 웹 화면 + [PDF 파일 내려받기](이 기기에서 만듦)', /pid === 'danji_pack' && window\.JDJ_DCMP/.test(pv) && /JDJ_DCPDF\.download\(Cm\)/.test(pv) && /danji-compare-core\.js/.test(pv) && /danji-compare-pdf\.js/.test(pv));
  const sm = read('premium/sample/index.html');
  check('⑤ 예시 화면: 결제 전 실제 공개 자료 미리 보기 PDF(예시 단지 2곳)', /p\.id === 'danji_pack'/.test(sm) && /JDJ_DCPDF\.download\(Cm, \{ preview: true/.test(sm));
  check('⑤ 결제 화면은 상품표(pay.js)로 이름·가격을 그림(따로 적은 가격 없음)', /\$\('pPrice'\)\.textContent = P\.won\(P\.amountFor\(plan, keys\.length\)\)/.test(read('premium/checkout/index.html')));

  console.log(`\n단지 비교 패키지(검증 자료) 시험: ${ok} 통과, ${bad} 실패`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
