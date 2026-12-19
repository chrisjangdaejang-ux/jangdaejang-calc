/* 부동산 종류(카테고리)별 끝까지 시험 — 대표 2026-12-19 18:07 지시(engine #381)
   홈에서 종류를 누르고 → 지역으로 통계를 찾고 → 결과 숫자가 원자료와 맞는지 → 그래프가 제대로 그려졌는지 → 지도로 이어지는지를
   사람이 누르는 순서대로 휴대폰 3크기(360×800·390×844·412×915)·PC(1280×800)에서 확인한다.

   실행: node tools/category-e2e-test.js </dev/null
         CAT_BASE=https://chrisjangdaejang-ux.github.io/jangdaejang-calc/ node tools/category-e2e-test.js   (운영 사이트를 직접)
         --only=아파트,토지   (종류 이름 일부)   --views=390,1280   --regions=강남,해남
   CAT_BASE 가 없으면 이 저장소 파일 + 실제 공개 데이터(gh-pages 지금 판)를 tools/e2e/server.js 로 띄워 시험한다.
   결과: 화면에 종류 × 화면 크기 표 + /tmp/cat-e2e/result.json · 화면 사진 /tmp/cat-e2e/*.png. 실패가 있으면 종료 코드 1.

   종류마다 확인하는 것
   ① 홈에서 그 종류로 가는 길(글자 그대로 보이는 링크)이 있고, 눌렀을 때 그 종류 화면이 열림
   ② 지역 4곳(서울 강남구·경기 수원시·부산 해운대구·전남 해남군)을 화면의 칸으로 골라 결과가 나옴
   ③ 결과 숫자: 금액이 비어 있지 않고 NaN·undefined 가 없으며, 실거래 금액 하나를 그 화면이 받은 원자료(JSON)에서 그대로 찾을 수 있음
   ④ 그래프: 그림(svg·canvas)이 실제 크기로 그려지고 선·점이 있으며, 화면 밖으로 잘리거나 다른 칸에 가려지지 않음
   ⑤ 지도: 결과에서 '지도' 링크를 눌러 지도가 열리고 표시(핀·동네 묶음·구역)가 1개 이상
   ⑥ 화면 오류(콘솔 오류·스크립트 오류·같은 사이트 404)가 없음 */
'use strict';
/* 합치기 전 전체 시험(pr-test.yml: tools/*-test.js 를 5분 안에 하나씩)에서는 건너뜀 — 브라우저 160번·바깥 자료를 받는 긴 시험이라 직접 실행(또는 CAT_E2E=1)으로만 */
if (process.env.CI && process.env.CAT_E2E !== '1') { console.log('카테고리 끝까지 시험: CI 에서는 건너뜀(직접 실행: node tools/category-e2e-test.js)'); process.exit(0); }
const fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright')); }
const L = require('./e2e/lib');

const OUT = process.env.CAT_OUT || '/tmp/cat-e2e';
const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').slice(k.length + 3).split(',').filter(Boolean);
const ONLY = arg('only'), VONLY = arg('views'), RONLY = arg('regions');
const ALL_VIEWS = [{ w: 360, h: 800, m: true }, { w: 390, h: 844, m: true }, { w: 412, h: 915, m: true }, { w: 1280, h: 800, m: false }];
const VIEWS = ALL_VIEWS.filter(v => !VONLY.length || VONLY.includes(String(v.w)));
const ALL_REGIONS = [
  { n: '서울 강남구', sd: /서울/, g: /^강남구/ },
  { n: '경기 수원시', sd: /경기/, g: /수원/ },
  { n: '부산 해운대구', sd: /부산/, g: /해운대/ },
  { n: '전남 해남군', sd: /전남|전라남/, g: /해남/ }
];
const REGIONS = ALL_REGIONS.filter(r => !RONLY.length || RONLY.some(x => r.n.includes(x)));

/* ---------- 종류별 길 ----------
   home: 홈 화면에서 누를 링크(보이는 글자 · 주소). page: 눌렀을 때 열려야 하는 화면 주소.
   steps: 화면의 고르기 칸 [칸, 고를 것] — 'sd'/'g' = 지역, 'best' = 숫자(건수)가 가장 큰 칸, 'try' = 결과가 나올 때까지 위에서부터 차례로.
   res: 결과가 나오는 칸. amt: 원자료와 맞춰 볼 금액 바로 앞 글자. map: 결과 안의 지도 링크. */
const CATS = [
  { cat: '아파트', home: { text: /^아파트$|아파트 시세|내 집 시세/, href: /mine\/(\?t=a)?$|mine\/$/ }, page: 'mine/', pageRe: /\/mine\/(\?|$)/,
    steps: [['#sido', 'sd'], ['#sgg', 'g'], ['#danji', 'try']], res: '#res', amt: /거래금액/ },
  { cat: '연립·다세대(빌라)', home: { text: /빌라|연립|다세대/, href: /mine\/\?t=v/ }, page: 'mine/?t=v', pageRe: /\/mine\/\?.*t=v/,
    steps: [['#vlSd', 'sd'], ['#vlG', 'g'], ['#vlD', 'try'], ['#vlB', 'try']], res: '#vlRes', amt: /최근 거래가|거래금액/ },
  { cat: '오피스텔', home: { text: /오피스텔/, href: /mine\/\?t=o/ }, page: 'mine/?t=o', pageRe: /\/mine\/\?.*t=o/,
    steps: [['#ofSd', 'sd'], ['#ofG', 'g'], ['#ofD', 'try'], ['#ofB', 'try']], res: '#ofRes', amt: /거래금액|최근 거래가|마지막 거래/ },
  { cat: '단독·다가구', home: { text: /단독|다가구/, href: /jeonse\/\?k=d|stats\/\?kind=house/ }, page: 'jeonse/?k=d', pageRe: /\/jeonse\/\?.*k=d|\/stats\/\?.*kind=house/,
    steps: [['#sido', 'sd'], ['#sgg', 'g'], ['#dong', 'try']], res: '#res', row: '#res .tbl tbody tr.on', amt: null, tries: 12 },
  { cat: '상가(구분상가)', home: { text: /상가/, href: /mine\/\?t=c/ }, page: 'mine/?t=c', pageRe: /\/mine\/\?.*t=c/,
    steps: [['#cmSd', 'sd'], ['#cmG', 'g'], ['#cmD', 'try'], ['#cmB', 'try']], res: '#cmRes', amt: /거래금액/ },
  { cat: '건물(통건물)', home: { text: /건물|빌딩/, href: /map\/\?k=bld|mine\/\?t=c/ }, page: 'mine/?t=c', pageRe: /\/map\/\?.*k=bld|\/mine\/\?.*t=c/,
    steps: [['#cmSd', 'sd'], ['#cmG', 'g'], ['#cmSeg [data-k="g"]', 'click']], res: '#cmRes', row: '#cmRes .cm-tr', amt: null },
  { cat: '토지', home: { text: /토지|땅/, href: /land\/|map\/\?k=land/ }, page: 'land/', pageRe: /\/land\/|\/map\/\?.*k=land/,
    steps: [['#sd', 'sd'], ['#sg', 'g'], ['#em', 'try']], fill: [['#price', '100,000,000'], ['#area', '330']], go: '#go', res: '#res', row: '#sigPrice table.jt tbody tr', rowId: true, rowCount: true, amt: null, tries: 12 },
  { cat: '분양·분양권', home: { text: /분양/, href: /bunyang\// }, page: 'bunyang/', pageRe: /\/bunyang\//,
    steps: [['#fSido', 'sd'], ['#fSgg', 'g']], res: '#list', names: '#list .card .nm', noChart: '분양 단지 목록(그래프 대신 단지별 분양가·일정 표)', mapClick: '#vMap' },
  { cat: '정비(재개발·재건축)', home: { text: /재개발|재건축|정비/, href: /villa\// }, page: 'villa/zone/', pageRe: /\/villa\//,
    steps: [['#fSd', 'sd'], ['#fGu', 'g']], res: 'main', names: '.zc .nm', inlineMap: true, countRe: /(\d[\d,]*)곳/, sidoFallback: true },
  { cat: '전월세', home: { text: /전세|월세/, href: /jeonse\/$/ }, page: 'jeonse/', pageRe: /\/jeonse\/(\?|$)/,
    steps: [['#sido', 'sd'], ['#sgg', 'g'], ['#danji', 'try']], res: '#res', row: '#deals tbody tr', amt: null }
].filter(c => !ONLY.length || ONLY.some(x => c.cat.includes(x)));

/* ---------- 도우미 ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const safe = s => String(s).replace(/[^\w가-힣]+/g, '_').slice(0, 60);
/** '9억 1,000만원' · '7,250만 원' · '6억원' → 만 원 */
function manOf(s) {
  const m = /(?:(\d[\d,]*)\s*억)?\s*(?:(\d[\d,]*)\s*만)?\s*원?/.exec(s); if (!m || (!m[1] && !m[2])) return null;
  return (m[1] ? +m[1].replace(/,/g, '') * 10000 : 0) + (m[2] ? +m[2].replace(/,/g, '') : 0);
}
const AMT_RE = /(\d[\d,]*\s*억(?:\s*\d[\d,]*\s*만)?\s*원?|\d{1,3}(?:,\d{3})+\s*만\s*원?|\d{1,3}\s*만\s*원)/g;
/** 원자료 JSON 안의 모든 정수(문자열 속 숫자 포함) */
function numsOf(txt, set) { const re = /\d{3,}/g; let m; while ((m = re.exec(txt))) set.add(+m[0]); return set; }

/** 고른 칸 글자 → 원자료 기록을 가려낼 이름(건물 이름·지번·동). 지역 이름(구·시)은 파일 전체에 흔해서 뺌 */
function identsOf(picked, R) {
  const out = [];
  picked.slice(2).filter(Boolean).reverse().forEach(t => String(t).split(/\s*·\s*|\s*\(|\)\s*|\s+/).forEach(x => { x = x.replace(/[()]/g, '').trim(); if (x.length >= 2 && !/^\d+곳$|^(서울|경기|부산|전남)|구$|군$|시$|년$|건$|곳$|^\d{1,2}$|근린생활|업무|판매|통건물/.test(x) && !out.includes(x)) out.push(x); }));
  return out;
}
/** 원자료 JSON 을 구조대로 훑어, 값 n(만 원 — 또는 원 단위를 1만으로 나눠 반올림한 값)이 '고른 곳' 기록 안에 있는지 → '파일 n·이름' | ''
    같은 기록 = 그 값을 감싼 칸들(바로 위 네 겹 배열·객체)의 글자나, 위쪽 열쇠(동 이름 등)에 고른 건물·지번·동 이름이 있음.
    문자열 안에 묶인 숫자(예: '20241015:91000;…')도 숫자로 봄. */
function findRec(raws, n, idents, exact) {
  if (n == null || !idents.length) return '';
  const eq = v => v === n || (!exact && v >= 10000 && Math.round(v / 10000) === n);
  const numsIn = x => typeof x === 'number' ? [x] : typeof x === 'string' ? (x.match(/\d+/g) || []).map(Number) : [];
  const strIn = c => (Array.isArray(c) ? c : Object.values(c)).filter(v => typeof v === 'string').join(' ');
  const idIn = (str) => idents.find(id => str.includes(id));
  for (let fi = 0; fi < raws.length; fi++) {
    let J; try { J = JSON.parse(raws[fi]); } catch (e) { continue; }
    let found = '';
    const walk = (node, keys, parents) => {
      if (found) return;
      if (node && typeof node === 'object') {
        const ps = parents.concat([node]).slice(-4);
        for (const [k, v] of Object.entries(node)) { walk(v, Array.isArray(node) ? keys : keys.concat([k]), ps); if (found) return; }
        return;
      }
      if (!numsIn(node).some(eq)) return;
      /* 이름이 둘 이상이면 둘 다 같은 기록에 있어야(같은 읍의 다른 리·같은 동의 다른 건물로 우연히 맞는 것 막기) */
      const ctx = keys.join(' ') + ' ' + parents.map(strIn).join(' ') + ' ' + (typeof node === 'string' ? node : '');
      const got = idents.filter(id => ctx.split(/[\s·()|,]+/).includes(id) || (id.length >= 3 && ctx.includes(id)));
      if (got.length >= Math.min(2, idents.length)) found = `파일${fi + 1}·${got.join('·')}`;
    };
    walk(J, [], []);
    if (found) return found;
  }
  return '';
}


/* ---------- 정답 계산기(원자료 구조 그대로) — ChatGPT 독립 QA(#381 20:33) 요청 ----------
   화면이 받은 공개 파일을 시험이 따로 읽어, 고른 기록(주소에 적힌 구 코드·동·지번·이름·평형)을 열쇠로 찾고
   그 기록의 '가장 최근 거래'(계약일·금액)나 건수를 계산해 화면 첫 줄과 똑같은지 본다. 일부러 1만 원·하루 틀린 값은 반드시 불일치여야 함. */
const ymdOf = s => { const m = /(\d{2,4})\.(\d{1,2})\.(\d{1,2})/.exec(String(s || '')); if (!m) return null; const y = m[1].length === 2 ? '20' + m[1] : m[1]; return +(y + m[2].padStart(2, '0') + m[3].padStart(2, '0')); };
function fileJ(W, re) { for (let i = W.files.length - 1; i >= 0; i--) if (re.test(W.files[i])) { try { return JSON.parse(W.raw[i]); } catch (e) { return null; } } return null; }
const newest = list => (list || []).filter(t => Array.isArray(t) && /^\d{8}$/.test(String(t[0]))).slice().sort((a, b) => +b[0] - +a[0])[0] || null;
/** 화면 글에서 label 뒤 첫 '날짜 … 금액'(dateFirst) 또는 '금액 … 날짜' */
function shownTrade(txt, label, amtFirst) {
  const i = label ? txt.search(label) : 0; if (i < 0) return null;
  const t = txt.slice(i);
  const re = amtFirst ? new RegExp('(' + AMT_RE.source + ')[\\s\\S]{0,40}?(\\d{2,4}\\.\\d{1,2}\\.\\d{1,2})') : new RegExp('(\\d{2,4}\\.\\d{1,2}\\.\\d{1,2})[\\s\\S]{0,80}?(' + AMT_RE.source + ')');
  const m = re.exec(t); if (!m) return null;
  return amtFirst ? { ymd: ymdOf(m[m.length - 1]), man: manOf(m[1]) } : { ymd: ymdOf(m[1]), man: manOf(m[2]) };
}
const ORACLE = {
  '아파트': (W, q, txt) => { const [code, dong, jibun, name] = String(q.get('d') || '').split('|'), band = q.get('b') || '';
    const J = fileJ(W, new RegExp('^data/price/' + code + '\\.json$')); if (!J) return { why: 'price 파일 없음' };
    const u = (J.units || []).find(x => x[0] === code && x[1] === dong && x[8] === jibun && x[2] === name && x[3] === band); if (!u) return { why: `단지 기록 없음(${name} ${band})` };
    const t = newest((u[11] || []).filter(x => !x[4])); return { want: t && { ymd: +t[0], man: t[3] }, got: shownTrade(txt, /최근 실거래/), key: `${name} ${band}` }; },
  '연립·다세대(빌라)': (W, q, txt) => { const code = q.get('vg'), [dong, jibun, name] = String(q.get('vb') || '').split('|');
    const J = fileJ(W, new RegExp('^data/villa/' + code + '\\.json$')); if (!J) return { why: 'villa 파일 없음' };
    const b = (J.b || []).find(x => x.d === dong && x.j === jibun && (x.n || '') === (name || '')); if (!b) return { why: `건물 기록 없음(${dong} ${jibun})` };
    const t = (b.tr || []).slice().sort((a, c) => +c[0] - +a[0])[0]; return { want: t && { ymd: +t[0], man: +t[1] }, got: shownTrade(txt, /최근 거래가/, true), key: `${b.n || ''} ${jibun}` }; },
  '오피스텔': (W, q, txt) => { const code = q.get('og'), [dong, jibun] = String(q.get('ob') || '').split('|');
    const J = fileJ(W, new RegExp('^data/offi/' + code + '\\.json$')); if (!J) return { why: 'offi 파일 없음' };
    const u = (J.units || []).find(x => x.d === dong && x.j === jibun); if (!u) return { why: `건물 기록 없음(${dong} ${jibun})` };
    const t = newest(u.t); return { want: t && { ymd: +t[0], man: t[3] }, got: shownTrade(txt, /거래금액/), key: `${dong} ${jibun}` }; },
  '상가(구분상가)': (W, q, txt) => { const code = q.get('cg'), [dong, jibun] = String(q.get('cb') || '').split('|');
    const J = fileJ(W, new RegExp('^data/comm/' + code + '\\.json$')); if (!J) return { why: 'comm 파일 없음' };
    const u = (J.units || []).find(x => x.d === dong && x.j === jibun); if (!u) return { why: `건물 기록 없음(${dong} ${jibun})` };
    const t = newest(u.t); return { want: t && { ymd: +t[0], man: t[3] }, got: shownTrade(txt, /거래금액/), key: `${dong} ${jibun}` }; },
  '건물(통건물)': (W, q, txt, row) => { const code = q.get('cg');
    const J = fileJ(W, new RegExp('^data/comm/' + code + '\\.json$')); if (!J) return { why: 'comm 파일 없음' };
    const t = newest(J.tr && J.tr.g); return { want: t && { ymd: +t[0], man: t[8], dong: t[1] }, got: shownTrade(row || '', null), key: `${code} 통건물 최근 거래` }; },
  '전월세': (W, q, txt, row) => { const code = q.get('g'), [, dong, jibun, name] = String(q.get('d') || '').split('|'), band = q.get('b') || '';
    const J = fileJ(W, new RegExp('^data/rent/' + code + '\\.json$')); if (!J) return { why: 'rent 파일 없음' };
    const u = (J.units || []).find(x => Array.isArray(x) && x.includes(dong) && x.includes(band) && (x.includes(name) || x.includes(jibun))); if (!u) return { why: `단지 기록 없음(${name} ${band})` };
    const t = newest(u[10]); return { want: t && { ymd: +t[0], man: t[3] }, got: shownTrade(row || '', null), key: `${name} ${band}` }; },
  '단독·다가구': (W, q, txt, row) => { const code = q.get('g'), dong = q.get('d'), band = q.get('b');
    const J = fileJ(W, new RegExp('^data/rent/d/' + code + '\\.json$')); if (!J) return { why: 'rent/d 파일 없음' };
    const u = (J.units || []).find(x => x[0] === dong && x[1] === band); if (!u) return { why: `동·면적대 기록 없음(${dong} ${band})` };
    const m = /전세\s*(\d+)[\s\S]*?월세\s*(\d+)/.exec(row || ''); return { want: { nj: u[2], nw: u[3] }, got: m ? { nj: +m[1], nw: +m[2] } : null, key: `${dong} ${band}` }; },
  '토지': (W, q, txt, row) => { const code = q.get('c'), emd = q.get('e');
    const J = fileJ(W, new RegExp('^data/land/' + code + '\\.json$')); if (!J) return { why: 'land 파일 없음' };
    const jm = String(row || '').trim().split(/\s+/)[0], pj = J.e && J.e[emd] && J.e[emd].pj && J.e[emd].pj[jm]; if (!pj) return { why: `동·지목 기록 없음(${emd} ${jm})` };
    const m = /(\d[\d,]*)\s*건/.exec(row || ''), a = (String(row).match(AMT_RE) || [])[0];
    return { want: { n: pj[0], med: Math.round(pj[2] / 10000) }, got: m ? { n: +m[1].replace(/,/g, ''), med: a ? manOf(a) : Math.round(pj[2] / 10000) } : null, key: `${emd} ${jm}` }; }
};
const same = (a, b) => a && b && Object.keys(a).filter(k => k !== 'dong').every(k => a[k] === b[k]);

async function newCtx(browser, v, mock) {
  const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, isMobile: v.m, hasTouch: v.m, locale: 'ko-KR', timezoneId: 'Asia/Seoul', deviceScaleFactor: v.m ? 2 : 1 });
  /* 운영 주소(CAT_BASE)로 돌릴 때는 가짜 서버·지도 타일 대체를 쓰지 않음(실제 카카오맵·서버 그대로). 이 저장소로 돌릴 때만 바깥 서버를 대신함 */
  if (!process.env.CAT_BASE) { await L.blockOutside(ctx); await mock.install(ctx); }
  return ctx;
}
/** 화면 하나에 감시 붙이기: 오류·원자료 */
function watchPage(p, base) {
  const W = { errs: [], data: new Set(), files: [], raw: [] };
  const host = new URL(base).host;
  p.on('pageerror', e => W.errs.push('스크립트 오류: ' + String(e.message).slice(0, 160)));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_TUNNEL|ERR_FAILED|ERR_BLOCKED|net::/.test(m.text())) W.errs.push('콘솔 오류: ' + m.text().slice(0, 160)); });
  p.on('response', async r => {
    const u = r.url();
    if (new URL(u).host !== host) return;
    if (r.status() >= 400 && !/\/jangdaejang-data\//.test(u) && !/favicon/.test(u)) W.errs.push(`같은 사이트 ${r.status()}: ${u.replace(/^https?:\/\/[^/]+/, '').slice(0, 120)}`);
    if (/\/jangdaejang-data\/.*\.json/.test(u) && r.ok()) { try { const t = await r.text(); numsOf(t, W.data); W.raw.push(t); W.files.push(u.replace(/^.*\/jangdaejang-data\//, '')); } catch (e) {} }
  });
  return W;
}
/** 고르기 칸이 접힌 칸 안에 있으면 펼침 */
async function revealSelect(p, sel) {
  await p.evaluate(s => { const e = document.querySelector(s); if (!e) return; const d = e.closest('details'); if (d && !d.open) d.open = true; e.scrollIntoView({ block: 'center' }); }, sel);
}
async function optionsOf(p, sel) {
  return p.evaluate(s => { const e = document.querySelector(s); return e ? [...e.options].filter(o => o.value !== '' && !o.disabled).map(o => ({ v: o.value, t: o.textContent.trim() })) : null; }, sel);
}
async function waitOpts(p, sel, ms) {
  return p.waitForFunction(s => { const e = document.querySelector(s); return e && !e.disabled && [...e.options].some(o => o.value !== '' && !o.disabled && !/불러오는/.test(o.textContent)); }, sel, { timeout: ms || 15000 }).then(() => true).catch(() => false);
}
/** 숫자(건수)가 큰 칸 먼저 */
const byCount = opts => opts.map((o, i) => { const ns = (o.t.match(/\d[\d,]*/g) || []).map(x => +x.replace(/,/g, '')); return Object.assign({ n: ns.length ? Math.max(...ns) : 0, i }, o); })
  .sort((a, b) => (b.n - a.n) || ((/읍(\s|$)/.test(b.t) ? 1 : 0) - (/읍(\s|$)/.test(a.t) ? 1 : 0)) || (a.i - b.i));   // 건수가 같으면 군의 읍(거래가 몰리는 곳) 먼저

/** 결과 칸 살펴보기 */
async function readResult(p, resSel) {
  return p.evaluate(rs => {
    const R = document.querySelector(rs);
    if (!R) return { ok: false, why: '결과 칸 없음' };
    const vis = e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
    if (R.hidden || !vis(R)) return { ok: false, why: '결과 칸이 안 보임' };
    const txt = R.innerText;
    const charts = [...R.querySelectorAll('svg, canvas')].filter(vis).filter(s => !s.closest('.leaflet-container, #map, [class*=map]')).filter(s => { const b = s.getBoundingClientRect(); return b.width >= 150 && b.height >= 80; })
      .map(s => { const b = s.getBoundingClientRect(); return { tag: s.tagName, w: Math.round(b.width), h: Math.round(b.height), marks: s.tagName === 'CANVAS' ? (() => { try { const c = s.getContext('2d'), d = c.getImageData(0, 0, s.width, s.height).data; let n = 0; for (let i = 3; i < d.length; i += 40) if (d[i] > 0) n++; return n > d.length / 40 * 0.01 ? 3 : 0; } catch (e) { return 0; } })() : s.querySelectorAll('path,polyline,circle,rect,line').length }; });
    /* 막대를 div 로 그린 그래프(.chart 안 .fill 3개 이상)도 그래프로 셈 */
    [...R.querySelectorAll('.chart')].filter(vis).forEach(c => { const n = c.querySelectorAll('.fill, .bar, [class*=bar] > div').length; const b = c.getBoundingClientRect(); if (n >= 3 && b.width >= 150 && b.height >= 80 && !c.querySelector('svg,canvas')) charts.push({ tag: 'DIV', w: Math.round(b.width), h: Math.round(b.height), marks: n }); });
    const maps = [...R.querySelectorAll('a[href*="map/"]')].filter(vis).map(a => ({ href: a.href, t: a.textContent.trim().slice(0, 30) }));
    const map = R.querySelector('.leaflet-container');
    return { ok: true, txt, charts, maps, inlineMap: !!(map && vis(map)) };
  }, resSel);
}
/** 그래프가 잘리거나 가려졌는지 — 첫 그래프를 화면 가운데로 옮겨 가운데 점이 그래프(또는 그래프 칸)인지 */
async function chartVisible(p, resSel) {
  return p.evaluate(async rs => {
    const R = document.querySelector(rs) || document.body;
    const vis = e => { const r = e.getBoundingClientRect(); return r.width >= 150 && r.height >= 80; };
    const s = [...R.querySelectorAll('svg, canvas')].filter(e => !e.closest('.leaflet-container, #map, [class*=map]')).find(vis) || [...R.querySelectorAll('.chart')].find(vis); if (!s) return { ok: false, why: '그래프 없음' };
    s.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 400));
    const b = s.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    const pts = [[b.left + b.width / 2, b.top + b.height / 2], [b.left + 12, b.top + b.height / 2], [b.right - 12, b.top + b.height / 2]];
    const cover = pts.map(([x, y]) => { const e = document.elementFromPoint(x, y); return !e || e === s || s.contains(e) || e.contains(s) || (e.closest && e.closest('.jhv-in, .chart, [class*=chart], [class*=jhv]') === s.closest('.jhv-in, .chart, [class*=chart], [class*=jhv]')) ? null : (e.className && e.className.baseVal !== undefined ? e.tagName : (e.tagName + '.' + String(e.className).slice(0, 30))); }).filter(Boolean);
    const clipped = b.left < -1 || b.right > vw + 1;
    const docOver = document.documentElement.scrollWidth > vw + 2;
    return { ok: !cover.length && !clipped && !docOver, why: [cover.length ? '그래프 위를 다른 칸이 가림(' + cover.join(',') + ')' : '', clipped ? `그래프가 화면 밖으로 잘림(${Math.round(b.left)}~${Math.round(b.right)} / ${vw})` : '', docOver ? `화면이 옆으로 넘침(${document.documentElement.scrollWidth}px)` : ''].filter(Boolean).join(' · ') };
  }, resSel);
}
/** 지도 확인: 열린 지도 칸 크기와 표시(핀·묶음·구역) 수 */
async function readMap(p, expect) {
  await p.waitForFunction(() => document.querySelector('.leaflet-container, #map'), null, { timeout: 20000 }).catch(() => {});
  await sleep(1500);
  /* 큰 자료(서울 단지 3.7MB 등)를 받는 동안 '불러오는 중' — 다 받은 뒤 확인(최대 30초) */
  await p.waitForFunction(() => !/불러오는 중/.test((document.querySelector('.leaflet-container, #map') || document.body).parentElement.innerText), null, { timeout: 30000 }).catch(() => {});
  await sleep(1000);
  return p.evaluate((expect) => {
    const m = document.querySelector('.leaflet-container') || document.querySelector('#map');
    if (!m) return { ok: false, why: '지도 칸 없음' };
    const b = m.getBoundingClientRect();
    const inView = e => { const r = e.getBoundingClientRect(); return r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom; };
    let marks = [...document.querySelectorAll('.leaflet-marker-pane > *, .leaflet-overlay-pane path, .leaflet-overlay-pane canvas')].filter(inView).length;
    /* 카카오맵(운영): 지도 칸 안 글자 있는 표시(말풍선·묶음) 수 — 확대 단추·저작권 글은 뺌 */
    if (!marks && !document.querySelector('.leaflet-container')) marks = [...m.querySelectorAll('div,span,button')].filter(e => !e.children.length && e.textContent.trim() && inView(e) && !/카카오|Kakao|©|\+|−|-/.test(e.textContent.trim())).length;
    const bad = /\bNaN\b|undefined|\[object/.exec(document.body.innerText);
    /* 고른 곳이 지도에 맞게 열렸는지: 화면 글(표시 카드·목록·말풍선)에 고른 건물·동·시군구 이름 중 하나 */
    const txt = document.body.innerText, hit = (expect || []).find(x => txt.includes(x));
    const where = !expect || !expect.length || hit;
    return { ok: b.width >= 250 && b.height >= 200 && marks > 0 && !bad && !!where, w: Math.round(b.width), h: Math.round(b.height), marks, hit, why: b.width < 250 || b.height < 200 ? `지도 칸이 너무 작음(${Math.round(b.width)}×${Math.round(b.height)})` : !marks ? '지도에 표시(핀·묶음)가 없음' : bad ? `지도 화면에 '${bad[0]}'` : !where ? `지도에 고른 곳(${expect.slice(0, 3).join('·')}) 이름이 안 보임` : '' };
  }, expect);
}

/* ---------- 종류 하나 × 지역 하나 ---------- */
async function runFlow(p, W, base, C, R, v) {
  const r = { cat: C.cat, region: R.n, view: v.w + '×' + v.h, ok: false, steps: {}, why: [] };
  const fail = (step, why) => { r.steps[step] = '✗'; r.why.push(`${step}: ${why}`); };
  const pass = step => { r.steps[step] = '○'; };
  if (!C.page) { fail('검색', '이 종류의 통계 검색 화면이 없음'); return r; }
  if (C.mapOnly) {
    await p.goto(base + C.page, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
    const m = await readMap(p); m.ok ? pass('지도') : fail('지도', m.why);
    const t = await p.evaluate(() => document.body.innerText);
    /\d[\d,]*\s*건/.test(t) && !/NaN|undefined/.test(t) ? pass('숫자') : fail('숫자', '거래 건수가 안 보이거나 NaN');
    r.steps['그래프'] = '–';
    r.ok = !r.why.length; return r;
  }
  await p.goto(base + C.page, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  /* 고르기: sd·g 는 글자로, try 는 결과가 나올 때까지 */
  let picked = [];
  async function choose(i) {
    if (i >= C.steps.length) {
      for (const [s, val] of (C.fill || [])) await p.fill(s, val, { timeout: 5000 }).catch(() => {});
      if (C.go) { await p.click(C.go, { timeout: 5000 }).catch(() => {}); }
      await sleep(1800);
      const res = await readResult(p, C.res);
      if (!res.ok) return null;
      /* '결과가 나왔다' = 대조할 기준 금액(또는 목록 이름)이 실제로 있고 그래프도 있음 — 다른 칸의 숫자로 대신하지 않음 */
      let tgt = null;
      if (C.row) { const row = await p.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText : ''; }, C.row); tgt = (row.match(C.rowCount ? /\d[\d,]*\s*건/ : AMT_RE) || [])[0] || null; }
      else if (C.amt) { const idx = res.txt.search(C.amt); if (idx >= 0) tgt = (res.txt.slice(idx).match(AMT_RE) || [])[0] || null; }
      const have = C.names ? true : !!tgt && (!C.rowCount || +tgt.replace(/[^\d]/g, '') >= 20);   // 건수 대조는 20건 이상만(작은 수는 우연히 겹침)
      return have && (res.charts.length || C.noChart || C.inlineMap) ? res : (!C.steps.some(s => s[1] === 'try') ? res : null);
    }
    const [sel, how] = C.steps[i];
    if (how === 'click') { await p.click(sel, { timeout: 8000 }).catch(() => { r.why.push(`검색: '${sel}' 단추를 못 누름`); }); await sleep(1500); picked[i] = sel.replace(/.*data-k="(\w)".*/, '$1') === 'g' ? '통건물' : sel; return choose(i + 1); }
    await revealSelect(p, sel);
    if (!(await waitOpts(p, sel, how === 'sd' ? 25000 : 8000))) { if (how === 'g' && C.sidoFallback) { r.na = true; r.note = `${R.n}에는 이 종류 자료가 없어 시·도 전체로 확인(합격 수에서 뺌)`; picked[i] = '(시·도 전체)'; return choose(i + 1); } r.why.push(`검색: '${sel}' 칸에 고를 것이 없음`); return null; }
    /* 시·도를 바꾼 직후에는 예전 시·도의 시·군·구 칸이 잠깐 남아 있어 — 찾는 지역 이름이 칸에 나타날 때까지 기다림 */
    if (how === 'g') await p.waitForFunction(([s, src]) => { const e = document.querySelector(s), re = new RegExp(src); return e && [...e.options].some(o => re.test(o.textContent.trim())); }, [sel, R.g.source], { timeout: 25000 }).catch(() => {});
    let opts = await optionsOf(p, sel);
    let cand;
    if (how === 'sd' || how === 'g') { const re = how === 'sd' ? R.sd : R.g; cand = opts.filter(o => re.test(o.t));
      if (!cand.length && how === 'g' && C.sidoFallback) { r.na = true; r.note = `${R.n}에는 이 종류 자료가 없어 시·도 전체로 확인(합격 수에서 뺌)`; picked[i] = '(시·도 전체)'; return choose(i + 1); }
      if (!cand.length) { r.why.push(`검색: ${R.n} — '${sel}' 칸에 지역이 없음`); return null; } cand = cand.slice(0, how === 'g' ? 2 : 1); }
    else cand = byCount(opts).slice(0, i === C.steps.length - 1 ? (C.tries || 5) : 3);
    for (const o of cand) {
      /* 결과가 뜨면 찾기 칸이 접히는 화면(내 집 시세 등): 다음 후보를 고르기 전에 [다른 … 찾기]로 다시 펼침 */
      if (!(await p.isVisible(sel).catch(() => false))) { await p.click('#djFind:visible, .djbar button:visible, .djbar2 button:visible, #lEdit:visible', { timeout: 3000 }).catch(() => {}); await revealSelect(p, sel); }
      await p.selectOption(sel, o.v, { timeout: 5000 }).catch(() => p.selectOption(sel, o.v, { force: true, timeout: 3000 }).catch(() => {}));
      await sleep(how === 'try' ? 1200 : 900);
      picked[i] = o.t;
      const got = await choose(i + 1);
      if (got) return got;
    }
    return null;
  }
  const res = await choose(0);
  if (!res) { fail('검색', r.why.length ? r.why.pop() : '결과가 나오지 않음(금액·그래프 있는 결과를 못 찾음)'); await p.screenshot({ path: path.join(OUT, `x_${safe(C.cat)}_${safe(R.n)}_${v.w}.png`) }).catch(() => {}); return r; }
  pass('검색'); r.pick = picked.filter(Boolean).join(' > ');
  /* 숫자 — 화면의 '기준 금액'(라벨 바로 뒤 첫 금액) 하나만 원자료와 대조(다른 금액이 우연히 맞아도 합격시키지 않음).
     ① 그 값이 원자료 JSON 에 독립된 숫자로 있고 ② 같은 기록 근처(앞뒤 600자)에 고른 건물·동 이름이 함께 있어야 함.
     ③ 음성 대조: 일부러 1만 원 틀린 값은 같은 방법으로 찾아지면 안 됨(찾아지면 대조가 무의미 → 실패). */
  {
    const bad = /\bNaN\b|undefined|\[object|Infinity/.exec(res.txt);
    const amts = res.txt.match(AMT_RE) || [];
    let target = null;
    if (C.amt) { const idx = res.txt.search(C.amt); if (idx >= 0) { const m = res.txt.slice(idx).match(AMT_RE); if (m) target = m[0]; } }
    let idents = identsOf(picked, R);
    if (C.row) {   // 목록 첫 줄(가장 최근 거래)의 금액·동 이름으로 대조
      const row = await p.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ') : ''; }, C.row);
      const m = C.rowCount ? row.match(/\d[\d,]*\s*건/) : row.match(AMT_RE); target = m ? m[0] : null;
      idents = (row.match(/[가-힣0-9]+(?:동|가|리|읍|면)(?=\s|$)/g) || []).filter(x => !/^\d/.test(x)).concat(idents);
      if (C.rowId) { const c0 = await p.evaluate(s => { const e = document.querySelector(s + ' td'); return e ? e.textContent.trim() : ''; }, C.row); if (c0) idents.unshift(c0); }   // 표 첫 칸(땅 지목 등)도 같은 기록 이름으로
    }
    r.amount = target || '';
    if (bad) fail('숫자', `화면에 '${bad[0]}'`);
    else if (C.names) {
      /* 목록형(정비구역·분양): 맨 위 이름이 원자료에 그대로 있는지 + 개수 글자 */
      const nm = await p.evaluate(s => [...document.querySelectorAll(s)].slice(0, 3).map(e => { const t = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim(); return t || e.textContent.trim(); }), C.names);
      const raw = W.raw.join('\n'), cnt = C.countRe ? C.countRe.exec(res.txt) : null;
      const okN = nm.filter(n => n && raw.includes(JSON.stringify(n).slice(1, -1)));
      const fake = (nm[0] || '') + '가짜이름';
      r.matched = okN[0] || '';
      if (!nm.length) fail('숫자', '결과 목록이 비어 있음');
      else if (okN.length < nm.length) fail('숫자', `목록 이름(${nm.filter(n => !okN.includes(n)).join(', ')})을 원자료에서 찾지 못함`);
      else if (raw.includes(fake)) fail('숫자', '음성 대조 실패(없는 이름도 찾아짐)');
      else if (C.countRe && !cnt) fail('숫자', '결과 개수 글자가 없음');
      else pass('숫자');
    }
    else if (!target) fail('숫자', `기준 금액(${C.row || C.amt}) 이 없음`);
    else {
      const n = C.rowCount ? +target.replace(/[^\d]/g, '') : manOf(target);
      const where = findRec(W.raw, n, idents, C.rowCount);
      const neg = findRec(W.raw, n + 1, idents, C.rowCount);
      r.matched = where ? `${target} (${where})` : '';
      if (!where) fail('숫자', `기준 금액 ${target} 을 고른 곳(${idents.slice(0, 3).join('·')})의 원자료 기록에서 찾지 못함(${W.files.slice(-3).join(', ')})`);
      else if (neg) fail('숫자', `음성 대조 실패: 틀린 값 ${n + 1}만도 찾아짐 — 대조가 무의미`);
      else pass('숫자');
    }
  }
  /* 정답 계산기 대조 */
  if (ORACLE[C.cat]) {
    const q = new URL(p.url()).searchParams, row = C.row ? await p.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ') : ''; }, C.row) : '';
    let o; try { o = ORACLE[C.cat](W, q, res.txt, row); } catch (e) { o = { why: '계산 오류 ' + e.message.slice(0, 60) }; }
    const bump = x => x && Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'number' ? v + 1 : v]));
    if (o.why) { r.steps['정답'] = '✗'; r.why.push('정답 계산: ' + o.why); }
    else if (!o.want) { r.steps['정답'] = '✗'; r.why.push(`정답 계산: ${o.key} 기록에 거래가 없음`); }
    else if (!same(o.want, o.got)) { r.steps['정답'] = '✗'; r.why.push(`정답 계산: ${o.key} 원자료 ${JSON.stringify(o.want)} ≠ 화면 ${JSON.stringify(o.got)}`); }
    else if (same(o.want, bump(o.got))) { r.steps['정답'] = '✗'; r.why.push('정답 계산: 음성 대조 실패'); }
    else { r.steps['정답'] = '○'; r.oracle = `${o.key} ${JSON.stringify(o.want)}`; }
  }
  /* 그래프 */
  if (C.noChart) r.steps['그래프'] = '–';
  else if (!res.charts.length) fail('그래프', '그래프가 없음');
  else if (!res.charts.some(c => c.marks >= 3)) fail('그래프', '그래프에 선·점이 없음');
  else { const cv = await chartVisible(p, C.res); cv.ok ? pass('그래프') : fail('그래프', cv.why); }
  await p.screenshot({ path: path.join(OUT, `${safe(C.cat)}_${safe(R.n)}_${v.w}.png`) }).catch(() => {});
  /* 지도 */
  const expect = (r.na ? [String(picked[0] || '').split(/\s/)[0]] : identsOf(picked, R).concat([R.g.source.replace(/[\^$]/g, '')])).filter(x => x && x.length >= 2);
  if (C.inlineMap) { const m = await readMap(p, expect); m.ok ? pass('지도') : fail('지도', m.why); }
  else if (C.mapClick) {
    await revealSelect(p, C.mapClick); await p.click(C.mapClick, { timeout: 5000 }).catch(() => {});
    const m = await readMap(p, expect); m.ok ? pass('지도') : fail('지도', m.why);
    if (v.w === 390 || !v.m) await p.screenshot({ path: path.join(OUT, `${safe(C.cat)}_${safe(R.n)}_${v.w}_map.png`) }).catch(() => {});
  }
  else if (!res.maps.length) fail('지도', '결과에 지도 링크가 없음');
  else {
    const href = res.maps[0].href;
    await p.goto(href, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
    const m = await readMap(p, expect);
    if (m.ok) pass('지도'); else fail('지도', m.why);
    if (v.w === 390 || !v.m) await p.screenshot({ path: path.join(OUT, `${safe(C.cat)}_${safe(R.n)}_${v.w}_map.png`) }).catch(() => {});
  }
  r.ok = !r.why.length;
  return r;
}

/** 홈에서 종류 링크 찾아 누르기 */
async function homeEntry(p, base, C) {
  await p.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await sleep(800);
  const links = await p.evaluate(() => [...document.querySelectorAll('main a[href], nav a[href]')].filter(a => { const r = a.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(a).visibility !== 'hidden'; })
    .map((a, i) => { a.setAttribute('data-cat-e2e', i); return { i, t: a.innerText.replace(/\s+/g, ' ').trim(), href: a.getAttribute('href'), cat: a.closest('[data-cat-grid],[data-cats]') ? 1 : 0, bad: (() => { const r = a.getBoundingClientRect(); return r.right > document.documentElement.clientWidth + 1 || r.left < -1; })() }; }));
  const first = s => s.split(' ')[0];
  const hit = links.filter(l => C.home.text.test(l.t) && C.home.href.test(l.href)).sort((a, b) => (b.cat - a.cat) || (a.t.length - b.t.length))[0];
  if (!hit) return { ok: false, why: '홈 화면에 이 종류로 가는 링크가 없음' };
  if (hit.bad) return { ok: false, why: `홈 링크 '${first(hit.t)}'가 화면 밖으로 잘림` };
  await Promise.all([p.waitForNavigation({ timeout: 30000 }).catch(() => {}), p.click(`[data-cat-e2e="${hit.i}"]`, { timeout: 8000 }).catch(() => {})]);
  const url = p.url();
  return C.pageRe.test(url) ? { ok: true, t: hit.t, url } : { ok: false, why: `홈 '${hit.t.slice(0, 20)}' 링크가 다른 화면으로 감(${url.replace(/^https?:\/\/[^/]+/, '')})` };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let base = process.env.CAT_BASE, srv = null;
  if (!base) { const S = require('./e2e/server'); const port = +(process.env.CAT_PORT || 8796); srv = await S.start(port); base = `http://127.0.0.1:${port}${L.SITE}`; console.log('시험 대상: 이 저장소 파일 + 공개 데이터 ' + ((S.snapshot().sha || '').slice(0, 12) || S.snapshot().origin)); }
  else console.log('시험 대상: ' + base);
  const browser = await chromium.launch();
  const all = [];
  const tasks = [];
  for (const v of VIEWS) for (const C of CATS) tasks.push({ v, C });
  const ctxs = new Map();
  const ctxOf = async v => { if (!ctxs.has(v)) { const mock = L.makeMock(); ctxs.set(v, newCtx(browser, v, mock)); } return ctxs.get(v); };
  async function worker() {
    while (tasks.length) {
      const { v, C } = tasks.shift();
      const ctx = await ctxOf(v);
      const p = await ctx.newPage(); const W = watchPage(p, base);
      const h = await homeEntry(p, base, C).catch(e => ({ ok: false, why: '홈 열기 실패: ' + e.message.slice(0, 80) }));
      for (const R of REGIONS) {
        W.errs.length = 0; W.data.clear(); W.files.length = 0; W.raw.length = 0;
        let r;
        try { r = await runFlow(p, W, base, C, R, v); } catch (e) { r = { cat: C.cat, region: R.n, view: v.w + '×' + v.h, ok: false, steps: {}, why: ['시험 중 멈춤: ' + String(e.message).slice(0, 120)] }; }
        r.steps['홈'] = h.ok ? '○' : '✗'; if (!h.ok) { r.why.unshift('홈: ' + h.why); r.ok = false; }
        if (W.errs.length) { r.steps['오류'] = '✗'; r.why.push(...[...new Set(W.errs)].slice(0, 3)); r.ok = false; } else r.steps['오류'] = '○';
        all.push(r);
        console.log(`${r.ok ? '통과' : '실패'} ${C.cat} · ${R.n} · ${r.view}${r.note ? ' (' + r.note + ')' : ''}${r.pick ? ' · ' + r.pick.slice(0, 40) : ''}${r.matched ? ' · 원자료 일치 ' + r.matched : ''}${r.oracle ? ' · 정답 ' + r.oracle : ''}${r.ok ? '' : '\n    ' + r.why.join('\n    ')}`);
      }
      await p.close();
    }
  }
  await Promise.all(Array.from({ length: +(process.env.CAT_PAR || 5) }, worker));
  for (const c of ctxs.values()) await (await c).close();
  await browser.close(); if (srv) srv.close();
  /* 표: 종류 × 화면 크기 (지역 4곳 모두 통과해야 ○) */
  const cats = [...new Set(all.map(r => r.cat))], views = [...new Set(all.map(r => r.view))];
  const lines = ['| 종류 | ' + views.join(' | ') + ' |', '|---|' + views.map(() => '---').join('|') + '|'];
  /* 해당 없음(그 지역에 이 종류 자료 자체가 없어 시·도 전체로만 확인한 것)은 합격 수에서 따로 셈 */
  for (const c of cats) lines.push(`| ${c} | ` + views.map(vw => { const rs = all.filter(r => r.cat === c && r.view === vw), na = rs.filter(r => r.na && r.ok).length, ev = rs.filter(r => !(r.na && r.ok)); const n = ev.filter(r => r.ok).length; return (n === ev.length ? '○' : '✗') + ` ${n}/${ev.length}` + (na ? ` (+${na} 해당 없음)` : ''); }).join(' | ') + ' |');
  const table = lines.join('\n');
  const nOk = all.filter(r => r.ok && !r.na).length, nNa = all.filter(r => r.ok && r.na).length;
  console.log('\n' + table + `\n\n통과 ${nOk}/${all.length - nNa}` + (nNa ? ` · 해당 없음 ${nNa}(합격 수에서 뺌)` : '') + (process.env.CAT_BASE ? '' : ' · 이 저장소 파일 + 공개 데이터(바깥 서버·지도 타일은 대신함)'));
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ at: new Date().toISOString(), base, table, pass: nOk, total: all.length - nNa, na: nNa, rows: all }, null, 1));
  process.exit(nOk === all.length - nNa ? 0 : 1);
})();
