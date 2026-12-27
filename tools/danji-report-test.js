/* 단지 리포트(검증 자료) 시험 — 실행: node tools/danji-report-test.js
   대표 2026-12-20 10:12 '검증된 자료를 좀더 구체화 시켜서 상품을 만들자. pdf 다운받아 사용할수 있게 … 우리도 집예보 보이게' · calc #419(대표 추가: 최신 10건·1/3/6/12개월·지역 인구).
   ① 숫자 모으기(assets/danji-report-core.js): 공개 자료 조각(tools/fixtures/danji-report/ — 2026-12-19 수집분에서 잘라 둔 실제 값)으로 만든 결과를
      원자료에서 따로 다시 계산해 맞는지(최신 10건·기간별 건수/중간값/3.3㎡당·최고/최저·전세가율·비교 단지 차이·인구 지표)
   ② 미래가치·점수·예측 글자가 결과·화면·PDF 어디에도 없음, 결과 칸 이름은 정해진 목록뿐
   ③ PDF(assets/danji-report-pdf.js): 쪽마다 글자를 뽑아(pdf.js) 모든 쪽에 집예보·쪽 n / N·발행·출처, 글꼴에 없는 글자 없음, 그린 글자의 모양(글리프)이 비어 있지 않음,
      쪽 수·파일 이름·A4, 마지막 출처 쪽 판매자 정보, 거래 희소 지역(괴산)은 '미확인'·'거래 없음'으로 표시 · 미리 보기는 앞 3개 장만 + '미리 보기' 표시
   ④ 상품·결제: 화면 가격표(pay.js·products.js)·서버 PRICE.danji 9,900원 같음, 미래가치 상품과 따로(FUTURE_SALE_OPEN=false 여도 주문됨·미래가치는 계속 막힘), 환불 정책 문구
   ⑤ 상품 안내 글 = PDF 내용(10건·1·3·6·12개월·지역 인구·비교 단지 차이 등) · 웹 열람·예시 미리 보기 화면 연결
   ⑥ 등기부 분석 인쇄 PDF 모든 쪽 집예보 표시(assets/print-brand.js) */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let ok = 0, bad = 0;
function check(name, cond, got) { if (cond) { ok++; console.log('ok   ' + name); } else { bad++; console.log('FAIL ' + name + (got !== undefined ? '\n     got ' + JSON.stringify(got).slice(0, 500) : '')); } }
const C = require('../assets/danji-report-core.js'), X = require('../assets/danji-report-pdf.js'), PER = require('../assets/period-core.js');
const PL = require('../assets/vendor/pdf-lib/pdf-lib.min.js'), fk = require('../assets/vendor/pdf-lib/fontkit.umd.min.js');
const V = path.join(ROOT, 'assets/vendor/pdf-lib/');
const fonts = { reg: fs.readFileSync(V + 'NanumGothic-Regular.ttf'), bold: fs.readFileSync(V + 'NanumGothic-Bold.ttf') };
const biz = { name: '(주)장대장부동산그룹', ceo: '장용석', bizNo: '114-87-22721', mailOrderNo: '제2026-서울강남-06774호', addr: '서울특별시 강남구', tel: '02-3444-5008', email: 'x@y.z' };
const NOW = new Date('2026-12-20T01:30:00Z');
const FX = n => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/danji-report', n + '.json'), 'utf8'));
const PY = 3.305785, med = a => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };

(async () => {
  /* ---------- ① 숫자 다시 계산 ---------- */
  const out = {};
  for (const name of ['gangnam', 'suwon', 'goesan']) {
    const D = FX(name), R = C.build(D, D.key, { now: NOW }); out[name] = { D, R };
    check(`① ${name}: 결과가 만들어짐(${D.key.apt} ${D.key.band})`, R && !R.err && R.danji.apt === D.key.apt, R && R.err);
    const u = D.price.units.filter(x => x[0] === D.key.code && x[1] === D.key.dong && x[2] === D.key.apt && x[3] === D.key.band).sort((a, b) => b[5] - a[5])[0];
    const tr = u[11].map(t => ({ ymd: String(t[0]), area: t[1], floor: t[2], amt: t[3], direct: t[4] === 1 })).sort((a, b) => b.ymd.localeCompare(a.ymd));
    /* 최신 10건 */
    const r10 = tr.slice(0, 10);
    check(`① ${name}: 최신 실거래 ${Math.min(10, tr.length)}건 = 원자료 최신순 그대로(계약일·층·금액·3.3㎡당)`, R.recent.length === r10.length && R.recent.every((t, i) => t.ymd === r10[i].ymd && t.amt === r10[i].amt && t.floor === r10[i].floor && t.ppa === Math.round(r10[i].amt / r10[i].area * PY)), R.recent.slice(0, 2));
    /* 기간: 자료 받은 날·자료 끝 달 → 마지막 계약일 */
    const got = PER.ymdOf(D.price.hist.v), cap = PER.coverEnd(D.price.hist.to, got);
    const end = D.price.units.reduce((m, x) => x[11].reduce((mm, q) => String(q[0]) <= cap && String(q[0]) > mm ? String(q[0]) : mm, m), '') || cap;   // 자료에 실제로 있는 마지막 계약일
    check(`① ${name}: 기간 끝 = 자료에 있는 마지막 계약일(${end}, 달 단위로 끊지 않음) · '신고된 거래 기준' 문구 · 그 뒤 계약 안내`, R.period.end === end && (end >= got || /이후 계약은 다음 자료 갱신 때 더해져요/.test(R.period.note)) && /\d{4}년 \d{1,2}월 \d{1,2}일 ~ \d{4}년 \d{1,2}월 \d{1,2}일 계약 · \d{1,2}월 \d{1,2}일까지 신고된 거래 기준/.test(R.sum12.label), R.sum12.label);
    for (const p of R.periods) {
      const from = PER.priceWin(end, p.m).from;
      const s = tr.filter(t => t.ymd >= from && t.ymd <= end);   // 직거래 포함(대표 지시 12/21)
      check(`① ${name}: 최근 ${p.m}개월(${from}~${end}) 건수 ${s.length} · 중간값 · 3.3㎡당 중간값(직거래 포함)`, p.from === from && p.n === s.length && p.med === Math.round(med(s.map(t => t.amt))) && p.medPpa === Math.round(med(s.map(t => Math.round(t.amt / t.area * PY)))), [p, s.length]);
    }
    const s12 = tr.filter(t => t.ymd >= R.period.win.from && t.ymd <= end);
    const hi = s12.length ? Math.max(...s12.map(t => t.amt)) : null, lo = s12.length ? Math.min(...s12.map(t => t.amt)) : null;
    check(`① ${name}: 최근 1년 최고가·최저가(날짜 있음)`, (hi === null ? R.sum12.hi === null : R.sum12.hi.amt === hi && /^\d{4}\.\d\d\.\d\d$/.test(R.sum12.hi.date)) && (lo === null ? R.sum12.lo === null : R.sum12.lo.amt === lo), [hi, lo]);
    check(`① ${name}: 1년 요약 = 12개월 칸과 같음`, R.sum12.n === R.periods[3].n && R.sum12.med === R.periods[3].med);
    /* 전세가율 = 전월세 자료 덧붙임 jr(같은 달 3개월 중간값 비율) */
    const rr = D.rent.units.find(x => x[0] === u[1] && x[1] === u[2] && x[2] === u[3] && String(x[3]) === String(u[8]));
    const J = rr && rr[11] && rr[11].jr;
    check(`① ${name}: 전세가율 = 자료 값(전세 ÷ 매매, ${J ? J.r : '없음'})`, J ? (R.jr.r === J.r && Math.abs(J.j / J.s - J.r) < 0.0015 && R.jr.pct === Math.round(J.r * 1000) / 10) : R.jr === null, R.jr);
    /* 월별 추이 = 자료 칸 6·7 그대로, 표본 적은 달 = 3개월 거래 3건 미만 */
    const cnt = [...String(u[7])].map(ch => ch.charCodeAt(0) - 48);
    check(`① ${name}: 월별 3.3㎡당·건수 = 자료 그대로 · 표본 적은 달 규칙`, R.trend.ppa.join() === u[6].join() && R.trend.cnt.join() === cnt.join() && R.trend.few.every((f, i) => f === (u[6][i] > 0 && (cnt[i] + (cnt[i - 1] || 0) + (cnt[i - 2] || 0)) < 3)));
    /* 비교 단지: 이 단지와 차이(만 원·%) */
    const me = R.comps.me;
    check(`① ${name}: 비교 단지 ≤5곳 · 같은 평형 · 이 단지와 차이 계산`, R.comps.list.length <= 5 && R.comps.list.every(x => x.band === D.key.band && x.apt !== D.key.apt && (!x.diff || (x.diff.man === x.ppa - me.ppa && Math.abs(x.diff.pct - (x.ppa - me.ppa) / me.ppa * 100) < 0.06))), R.comps.list.map(x => [x.apt, x.diff]));
    /* 인구 = index sgg.r.pp 그대로 */
    const pp = (D.ix.sgg[D.key.code].r || {}).pp || {};
    check(`① ${name}: 지역 인구·수요 = 공개 자료 값(시·군·구 단위)`, (pp.nm ? R.pop.nm.n === Math.round(pp.nm.v) : !R.pop.nm) && (pp.a3049 ? R.pop.a3049.pct === pp.a3049.v : !R.pop.a3049) && R.pop.unit === '시·군·구');
    /* 칸 이름·미래가치 글자 */
    check(`① ${name}: 결과 칸 이름은 정해진 목록뿐`, Object.keys(R).every(k => C.FIELDS.includes(k)), Object.keys(R).filter(k => !C.FIELDS.includes(k)));
    const js = JSON.stringify(R), html = C.html(R);
    check(`② ${name}: 결과·웹 화면에 미래가치·점수·예측·전망 글자 없음`, !C.NO_FV.test(js) && !C.NO_FV.test(html), (js + html).match(new RegExp('.{0,20}(' + C.NO_FV.source + ').{0,20}')));
    check(`② ${name}: 웹 화면 9개 장 + 표지`, (html.match(/<section class="drs/g) || []).length === 10 && /1\. 한눈에 요약/.test(html) && /9\. 자료 출처·기준일·한계/.test(html));
  }
  const G = out.gangnam.R, K = out.goesan.R;
  /* 평형(공급면적) — calc #433·#436 규칙: 공급㎡ ÷ 3.305785 정수 반올림, 평당가 평형 기준 = 금액 × 3.305785 ÷ 공급㎡. (공급면적 공개 파일 supply/{구}.json 이 아직 없어 시험용 값 102.47㎡로 확인) */
  {
    const D = FX('gangnam'); D.supply = { at: '시험', u: { '대치동|316|은마': [[84.43, 102.47, 84.43, 1000], [84.43, 103.1, 84.43, 2]] } };
    const R0 = C.build(D, D.key, { now: NOW });
    check('① 평형: 같은 전용 타입이 둘이면 평형을 정하지 않음(확인 중)', R0.recent.every(t => t.pyeong === null && t.ppaSup === 0));
    D.supply.u['대치동|316|은마'] = [[84.43, 102.47, 84.43, 1000]];
    const R1 = C.build(D, D.key, { now: NOW }), t0 = R1.recent[0];
    check('① 평형: 정수 반올림 31평형 · 공급 102.47㎡ · 평당가 평형 기준 = 금액 × 3.305785 ÷ 공급', R1.danji.pyeong === 31 && t0.pyeong === 31 && t0.sup === 102.47 && t0.ppaSup === Math.round(t0.amt * 3.305785 / 102.47) && t0.ppaSup < t0.ppa, t0);
    const p12 = R1.periods[3], sx = R1.appendix.trades12.filter(t => !t.direct && t.ppaSup > 0);
    check('① 평형: 기간별 평당가(평형 기준) 중간값 = 다시 계산', p12.nSup === sx.length && p12.medPpaSup === Math.round(med(sx.map(t => t.ppaSup))));
    check('① 평형: 공급면적이 없으면 \'평형 확인 중\'(비율로 짐작 안 함)', out.gangnam.R.danji.pyeong === null && out.gangnam.R.recent.every(t => !t.pyeong) && /평형 확인 중/.test(C.html(out.gangnam.R)));
    if (typeof X !== 'undefined') out.gangSup = R1;
  }
  check('① 강남 은마: 재건축 단계(서울시 정비사업 추진현황) · 입주 예정', G.redev.found && G.redev.zone.stName === '사업시행인가' && G.supply.rows.length >= 1);
  check('① 강남 은마: 지하철역 직선 거리·걸어서 추정', G.life.st.length >= 1 && G.life.st[0].m < 1500 && G.life.st[0].w >= 1);
  check('① 괴산(거래 희소): 최근 1년 0건 · 정비 단계 미확인(서울 외) · 위치 미확인 표시', K.sum12.n === 0 && !K.redev.covered && K.life.miss.includes('지하철역') && K.notes.length >= 1);
  check('① 파일 이름 = 집예보_단지리포트_단지명_YYYYMMDD.pdf', G.danji.file === '집예보_단지리포트_은마_20261220.pdf' && C.fileName('래미안 대치/팰리스', '20261220') === '집예보_단지리포트_래미안대치팰리스_20261220.pdf');
  check('① 기간 라벨에 \'실시간\' 없음', !/실시간/.test(JSON.stringify(G) + C.html(G)));

  /* ---------- ③ PDF ---------- */
  globalThis.DOMMatrix = globalThis.DOMMatrix || class DOMMatrix { constructor() { this.a = 1; this.b = 0; this.c = 0; this.d = 1; this.e = 0; this.f = 0; } };
  let pdfjs = null;
  try { pdfjs = await import(path.join(ROOT, 'assets/vendor/pdfjs/pdf.min.mjs')); pdfjs.GlobalWorkerOptions.workerSrc = path.join(ROOT, 'assets/vendor/pdfjs/pdf.worker.min.mjs'); } catch (e) { pdfjs = null; }
  check('③ pdf.js(이 사이트 안 파일)로 PDF 글자를 뽑을 수 있음', !!pdfjs);
  const pagesText = async bytes => { const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise; const a = []; for (let i = 1; i <= doc.numPages; i++) { const pg = await doc.getPage(i), tc = await pg.getTextContent(), vp = pg.getViewport({ scale: 1 }); a.push({ t: tc.items.map(x => x.str).join(' ').replace(/\s+/g, ' '), w: vp.width, h: vp.height }); } return a; };
  for (const name of ['gangnam', 'suwon', 'goesan']) {
    const R = out[name].R, o = await X.make(R, { PDFLib: PL, fontkit: fk, fonts, biz, now: NOW });
    check(`③ ${name}: PDF ${o.pages}쪽 · 글꼴에 없는 글자 없음 · 파일 크기 2MB 미만(글꼴 줄이기)`, o.pages >= 7 && o.pages <= 30 && !o.missing.length && o.bytes.length < 2e6, [o.pages, o.missing, o.bytes.length]);
    if (!pdfjs) continue;
    const P = await pagesText(o.bytes), N = P.length;
    check(`③ ${name}: A4(595×842pt)`, P.every(p => Math.round(p.w) === 595 && Math.round(p.h) === 842));
    const nob = P.map((p, i) => [i + 1, /집예보/.test(p.t), p.t.includes(`${i + 1} / ${N}`), /발행 2026-12-20 10:30\(한국 시간\)/.test(p.t), /출처:/.test(p.t), /투자 권유가 아니에요/.test(p.t)]).filter(x => x.slice(1).some(v => !v));
    check(`③ ${name}: 모든 쪽(${N}쪽)에 집예보·쪽 n / N·발행 일시·출처·안내 한 줄`, !nob.length, nob);
    const all = P.map(p => p.t).join('\n');
    check(`③ ${name}: PDF 글자에 미래가치·점수·예측 없음`, !C.NO_FV.test(all), all.match(new RegExp('.{0,20}(' + C.NO_FV.source + ').{0,20}')));
    check(`③ ${name}: 9개 장 제목이 모두 있음`, ['한눈에 요약', '전세·월세', '가격·거래량 흐름', '같은 동네 비교 단지', '지역 인구·수요', '생활환경', '재건축·정비 단계와 입주 예정', '계약 전 확인할 점', '자료 출처·기준일·한계'].every(t => all.includes(t)));
    const ci = P.findIndex(p => /장대장부동산그룹/.test(p.t)), si = P.findIndex((p, i) => i > 0 && /자료 출처·기준일·한계/.test(p.t)), ai = P.findIndex((p, i) => i > 0 && /부록 최근 1년 (매매 실거래 전체|전월세 계약)/.test(p.t));
    check(`③ ${name}: 회사 이름은 판매자 정보 한 곳에만(출처 장 뒤, 부록 앞)`, P.filter(p => /장대장부동산그룹/.test(p.t)).length === 1 && ci >= si && si > 0 && (ai < 0 || ci < ai), [ci, si, ai]);
    check(`③ ${name}: 최신 실거래 금액이 PDF 에 그대로`, R.recent.slice(0, 3).every(t => all.includes(C.won(t.amt).replace(' 원', '')) ));
    check(`③ ${name}: 기간 표에 실제 날짜 범위`, R.periods.every(p => all.includes(p.span)));
    /* 글리프 비어 있지 않음(12/20 pdf-lib subset 문제 재발 막기): 그린 글자마다 줄인 글꼴에서 모양이 있어야 */
    const used = new Set(); [...all].forEach(ch => { if (/[가-힣0-9A-Za-z]/.test(ch)) used.add(ch); });
    const one = await X.make(R, { PDFLib: PL, fontkit: fk, fonts, biz, now: NOW });   // 같은 입력 → 같은 쪽 수(두 번 만들어도 같음)
    check(`③ ${name}: 같은 입력이면 같은 쪽 수`, one.pages === o.pages);
    const tr = X.trimTTF(fonts.reg, new Set([...used].map(ch => fk.create(fonts.reg).glyphForCodePoint(ch.codePointAt(0)).id))), f2 = fk.create(tr);
    const empty = [...used].filter(ch => { const g = f2.glyphForCodePoint(ch.codePointAt(0)); return !(g.path && g.path.commands && g.path.commands.length); });
    check(`③ ${name}: 줄인 글꼴에서 쓴 글자 ${used.size}개 모양이 모두 있음`, !empty.length, empty.slice(0, 20).join(''));
  }
  if (pdfjs && out.gangSup) {
    const sp = await X.make(out.gangSup, { PDFLib: PL, fontkit: fk, fonts, biz, now: NOW }), SP = (await pagesText(sp.bytes)).map(p => p.t).join('\n');
    check('③ 평형 있는 PDF: 31평형·공급·전용·3.3㎡당 평형 기준/전용 기준 표시', /31평형/.test(SP) && /공급 102\.5m²/.test(SP) && /3\.3(㎡|m²)당( 가격)? 평형 기준/.test(SP) && /전용 기준/.test(SP));
    const GP = (await pagesText((await X.make(G, { PDFLib: PL, fontkit: fk, fonts, biz, now: NOW })).bytes)).map(p => p.t).join('\n');
    check('③ 공급면적 없는 PDF: 평형 확인 중 + 전용 기준만', /평형 확인 중/.test(GP) && !/\d+평형 /.test(GP.replace(/평형 확인 중/g, '')));
  }
  if (pdfjs) {
    const pv = await X.make(G, { PDFLib: PL, fontkit: fk, fonts, biz, now: NOW, preview: true }), P = await pagesText(pv.bytes), all = P.map(p => p.t).join('\n');
    check('③ 미리 보기: 앞 3개 장만(비교 단지·인구·생활환경·부록 없음) · 모든 쪽 \'미리 보기\'', P.length <= 5 && /가격·거래량 흐름/.test(all) && !/같은 동네 비교 단지/.test(all) && !/최근 1년 매매 실거래 전체/.test(all) && !/생활환경\(보유 자료\)/.test(all) && P.every(p => /미리 보기/.test(p.t)) && !/장대장부동산그룹/.test(all), [P.length]);
    const k = await X.make(K, { PDFLib: PL, fontkit: fk, fonts, biz, now: NOW }), KP = (await pagesText(k.bytes)).map(p => p.t).join('\n');
    check('③ 괴산: \'거래 없음\'·\'미확인\' 표시(지어내지 않음)', /거래 없음/.test(KP) && /미확인/.test(KP) && /0원/.test(KP) === false);
  }
  /* 매 쪽 표시 공용 함수가 다른 PDF 에도 쓰임(빈 문서에 붙여 보기) */
  {
    const pdf = await PL.PDFDocument.create(); pdf.registerFontkit(fk); const F = { reg: await pdf.embedFont(fonts.reg), bold: await pdf.embedFont(fonts.bold) };
    pdf.addPage([595.28, 841.89]); pdf.addPage([595.28, 841.89]); X.brand(PL, pdf, F, { doc: '시험 문서', issued: '2026-12-20 10:30', source: '시험', note: '안내' });
    if (pdfjs) { const P = await pagesText(await pdf.save()); check('③ brand(): 다른 PDF 2쪽에도 집예보·1 / 2·2 / 2', /집예보/.test(P[0].t) && P[0].t.includes('1 / 2') && P[1].t.includes('2 / 2') && /시험 문서/.test(P[1].t)); }
  }

  /* ---------- ④ 상품·결제 ---------- */
  const gs = read('tools/agent-backend.gs'), Pr = require('../assets/products.js'), pay = read('assets/pay.js');
  check('④ 서버 v186 · 요약 줄 · PRICE.danji 9,900원 · 미래가치 상품 목록에 없음', /const SERVER_VERSION = 'v(?:1(?:8[6-9]|9\d)|[2-9]\d\d)';/.test(gs) && gs.indexOf('v186 변경 요약') > 0 && gs.indexOf('v186 변경 요약') < gs.indexOf('v185 변경 요약') && /danji: +\{ name: '단지 리포트\(검증 자료\)', amount: 9900, min: 1, max: 1 \}/.test(gs) && /const FV_PRODUCTS = \{ single: 1, pack: 1 \};/.test(gs) && /const FUTURE_SALE_OPEN = false;/.test(gs));
  check('④ 화면 가격 = 서버(9,900원 · 이름 같음)', /danji: \{ name: '단지 리포트\(검증 자료\)', amount: 9900, min: 1, max: 1/.test(pay) && Pr.get('danji').amount === 9900 && Pr.get('danji').name === '단지 리포트(검증 자료)' && Pr.idOfServerName('단지 리포트(검증 자료)') === 'danji');
  check('④ 미래가치 상품(single 9,900·pack 29,000) 가격 그대로', /single: \{ name: '단지 리포트', amount: 9900/.test(gs) && /pack: +\{ name: '비교 패키지', amount: 29000/.test(gs));
  const E = require('./gs-harness')({ now: '2026-12-20T10:00:00+09:00', patch: g => g.replace('const PAID_OPEN = false;', 'const PAID_OPEN = true;') });
  const key = ['s00', '11680', '대치동', '은마', '84㎡대'].map(v => encodeURIComponent(v)).join('~');
  let r = E.post({ action: 'createOrder', product: 'danji', keys: [key], contact: '010-1234-5678', agree: true });
  check('④ 서버: 미래가치가 닫혀 있어도 단지 리포트(검증 자료) 주문됨 · 금액 9,900', r.ok === true && r.amount === 9900, r);
  const ex = vm.runInContext(`kcpExpect('report', ${JSON.stringify(r.orderId)})`, E.ctx);
  check('④ 서버: 결제창 금액 대조(kcpExpect) 통과 9,900', ex && ex.amount === 9900 && /단지 리포트\(검증 자료\)/.test(ex.name), ex);
  r = E.post({ action: 'createOrder', product: 'single', keys: [key], contact: '010-1234-5678', agree: true });
  check('④ 서버: 미래가치 상세 리포트는 계속 거절(fv_closed)', r.ok === false && r.code === 'fv_closed', r);
  r = E.post({ action: 'createOrder', product: 'danji', keys: [key, key.replace('84', '74')], contact: '010-1234-5678', agree: true });
  check('④ 서버: 단지 리포트(검증 자료)는 단지 1곳만', r.ok === false, r);
  check('④ 서버: 예측 맞히기 리포트 이용권도 이 상품에 쓸 수 있음', /\['single', 'danji', 'cy'\]\.indexOf\(key\)/.test(gs) && /\['single', 'danji', 'cy'\]\.indexOf\(plan\)/.test(read('premium/checkout/index.html')));
  /* 환불 정책(보호 영역) 문구는 이 PR에서 바꾸지 않음 — 별도 PR(needs-owner-approval). 여기서는 '단지 리포트 9,900원' 표기가 남아 있는지만 */
  check('④ 환불 정책: 단지 리포트 9,900원 표기 그대로(가격 일치)', /단지 리포트(\(검증 자료\))? 9,900원/.test(read('refund/index.html')));

  /* ---------- ⑤ 상품 안내 = PDF 내용 ---------- */
  const p = Pr.get('danji'), inc = p.includes.join(' ');
  check('⑤ 상품 안내: 최신 10건 · 1·3·6·12개월 · 전월세 5건 · 비교 단지 차이 · 지역 인구 · 생활환경 · 정비 · 확인할 점 · 출처', /10건/.test(inc) && /1·3·6·12개월/.test(inc) && /전월세 계약 5건/.test(inc) && /이 단지와 차이/.test(inc) && /지역 인구/.test(inc) && /생활환경/.test(inc) && /정비 단계/.test(inc) && /확인할 점/.test(inc) && /출처/.test(inc));
  check('⑤ 상품 안내에 미래가치·점수 약속 없음 · PDF 내려받기·모든 쪽 집예보 표시 안내', !/미래가치|점수/.test(inc) && /PDF 파일 내려받기/.test(p.delivery) && /집예보 표시/.test(p.delivery));
  const pm = read('premium/index.html');
  check('⑤ 상품 안내 화면: 단지 리포트 칸은 숨기지 않음(data-fv 아님) · PDF 순서 표지 + 9개 장', /<section class="plans plans1"[^>]*id="danjiPlan">/.test(pm) && !/id="danjiPlan"[^>]*data-fv/.test(pm) && ((pm.split('id="danjiPlan"')[1] || '').split('</ol>')[0].match(/<li>/g) || []).length === 10);
  const pv = read('premium/view/index.html');
  check('⑤ 열람 화면: 단지 리포트면 웹 화면 + [PDF 파일 내려받기](이 기기에서 만듦)', /pid === 'danji' && window\.JDJ_DRPT/.test(pv) && /JDJ_DRPDF\.download\(R\)/.test(pv) && /danji-report-core\.js/.test(pv) && /danji-report-pdf\.js/.test(pv) && /period-core\.js/.test(pv));
  const sm = read('premium/sample/index.html');
  check('⑤ 예시 화면: 결제 전 실제 공개 자료 미리 보기 PDF(앞 3개 장)', /p\.id === 'danji'/.test(sm) && /preview: true/.test(sm) && /미리 보기 PDF 내려받기/.test(sm));
  check('⑤ 외부 CDN 없이 이 사이트 안 라이브러리·글꼴', /assets\/vendor\/pdf-lib\//.test(read('assets/danji-report-pdf.js')) && !/https?:\/\/(cdn|unpkg|cdnjs)/.test(read('assets/danji-report-pdf.js')) && fs.existsSync(V + 'pdf-lib.min.js') && fs.existsSync(V + 'fontkit.umd.min.js') && fs.existsSync(V + 'NanumGothic-OFL.txt') && fs.existsSync(V + 'README.txt'));

  /* ---------- ⑥ 등기부 분석 인쇄 ---------- */
  const PBm = require('../assets/print-brand.js'), h = PBm.page('<p>본문</p>', { doc: '등기부 분석 요약', source: '시험', now: NOW });
  check('⑥ 인쇄 PDF: 머리글 집예보·바닥글 발행 일시·출처·워터마크·쪽 번호(@page) · 회사 이름 없음', /class="jpb-h"[\s\S]*집예보/.test(h) && /발행 2026-12-20 10:30\(한국 시간\)/.test(h) && /출처: 시험/.test(h) && /class="jpb-w"/.test(h) && /counter\(page\) " \/ " counter\(pages\)/.test(h) && /position:fixed/.test(h) && !/장대장/.test(h) && /<thead><tr><td><div class="jpb-sh">/.test(h));
  check('⑥ 등기부 분석 요약 인쇄가 공용 표시를 씀 · 첨부 화면이 먼저 불러옴', /JDJ_PRINTBRAND/.test(read('assets/reg-insight.js')) && /PB\.page\(htmlStr, \{ title: '집예보 등기 점검 요약', doc: '등기부 분석 요약'/.test(read('assets/reg-insight.js')) && /assets\/print-brand\.js\?v=1/.test(read('assets/doc-attach.js')));

  console.log(`\n단지 리포트(검증 자료) 시험: ${ok} 통과, ${bad} 실패`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
