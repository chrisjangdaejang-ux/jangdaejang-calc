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
    steps: [['#sido', 'sd'], ['#sgg', 'g'], ['#dong', 'try']], res: '#res', amt: /최근 전세/ },
  { cat: '상가(구분상가)', home: { text: /상가/, href: /mine\/\?t=c/ }, page: 'mine/?t=c', pageRe: /\/mine\/\?.*t=c/,
    steps: [['#cmSd', 'sd'], ['#cmG', 'g'], ['#cmD', 'try'], ['#cmB', 'try']], res: '#cmRes', amt: /거래금액/ },
  { cat: '건물(통건물)', home: { text: /건물|빌딩/, href: /map\/\?k=bld|mine\/\?t=c/ }, page: 'map/?k=bld', pageRe: /\/map\/\?.*k=bld|\/mine\/\?.*t=c/,
    steps: null, res: null, mapOnly: true },
  { cat: '토지', home: { text: /토지|땅/, href: /land\/|map\/\?k=land/ }, page: 'land/', pageRe: /\/land\/|\/map\/\?.*k=land/,
    steps: [['#sd', 'sd'], ['#sg', 'g'], ['#em', 'try']], fill: [['#price', '100,000,000'], ['#area', '330']], go: '#go', res: '#res', amt: /거래금액|금액|원/, tries: 12 },
  { cat: '분양·분양권', home: { text: /분양/, href: /bunyang\// }, page: 'bunyang/', pageRe: /\/bunyang\//,
    steps: [['#fSido', 'sd'], ['#fSgg', 'g']], res: '#list', names: '#list .card .nm', noChart: '분양 단지 목록(그래프 대신 단지별 분양가·일정 표)', mapClick: '#vMap' },
  { cat: '정비(재개발·재건축)', home: { text: /재개발|재건축|정비/, href: /villa\// }, page: 'villa/zone/', pageRe: /\/villa\//,
    steps: [['#fSd', 'sd'], ['#fGu', 'g']], res: 'main', names: '.zc .nm', inlineMap: true, countRe: /(\d[\d,]*)곳/, sidoFallback: true },
  { cat: '전월세', home: { text: /전세|월세/, href: /jeonse\/$/ }, page: 'jeonse/', pageRe: /\/jeonse\/(\?|$)/,
    steps: [['#sido', 'sd'], ['#sgg', 'g'], ['#danji', 'try']], res: '#res', amt: /보증금|전세/ }
].filter(c => !ONLY.length || ONLY.some(x => c.cat.includes(x)));

/* ---------- 도우미 ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const safe = s => String(s).replace(/[^\w가-힣]+/g, '_').slice(0, 60);
/** '9억 1,000만원' · '7,250만 원' · '6억원' → 만 원 */
function manOf(s) {
  const m = /(?:(\d[\d,]*)\s*억)?\s*(?:(\d[\d,]*)\s*만)?\s*원?/.exec(s); if (!m || (!m[1] && !m[2])) return null;
  return (m[1] ? +m[1].replace(/,/g, '') * 10000 : 0) + (m[2] ? +m[2].replace(/,/g, '') : 0);
}
const AMT_RE = /(\d[\d,]*\s*억(?:\s*\d[\d,]*\s*만)?\s*원?|\d{1,3}(?:,\d{3})+\s*만\s*원?|\d{3,}\s*만\s*원)/g;
/** 원자료 JSON 안의 모든 정수(문자열 속 숫자 포함) */
function numsOf(txt, set) { const re = /\d{3,}/g; let m; while ((m = re.exec(txt))) set.add(+m[0]); return set; }

async function newCtx(browser, v, mock) {
  const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, isMobile: v.m, hasTouch: v.m, locale: 'ko-KR', timezoneId: 'Asia/Seoul', deviceScaleFactor: v.m ? 2 : 1 });
  await L.blockOutside(ctx); await mock.install(ctx);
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
  .sort((a, b) => (b.n - a.n) || (a.i - b.i));

/** 결과 칸 살펴보기 */
async function readResult(p, resSel) {
  return p.evaluate(rs => {
    const R = document.querySelector(rs);
    if (!R) return { ok: false, why: '결과 칸 없음' };
    const vis = e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
    if (R.hidden || !vis(R)) return { ok: false, why: '결과 칸이 안 보임' };
    const txt = R.innerText;
    const charts = [...R.querySelectorAll('svg, canvas')].filter(vis).filter(s => !s.closest('.leaflet-container, #map, [class*=map]')).filter(s => { const b = s.getBoundingClientRect(); return b.width >= 150 && b.height >= 80; })
      .map(s => { const b = s.getBoundingClientRect(); return { tag: s.tagName, w: Math.round(b.width), h: Math.round(b.height), marks: s.tagName === 'canvas' ? 99 : s.querySelectorAll('path,polyline,circle,rect,line').length }; });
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
async function readMap(p) {
  await p.waitForFunction(() => document.querySelector('.leaflet-container, #map'), null, { timeout: 20000 }).catch(() => {});
  await sleep(2500);
  return p.evaluate(() => {
    const m = document.querySelector('.leaflet-container') || document.querySelector('#map');
    if (!m) return { ok: false, why: '지도 칸 없음' };
    const b = m.getBoundingClientRect();
    const inView = e => { const r = e.getBoundingClientRect(); return r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom; };
    const marks = [...document.querySelectorAll('.leaflet-marker-pane > *, .leaflet-overlay-pane path, .leaflet-overlay-pane canvas')].filter(inView).length;
    const bad = /\bNaN\b|undefined|\[object/.exec(document.body.innerText);
    return { ok: b.width >= 250 && b.height >= 200 && marks > 0 && !bad, w: Math.round(b.width), h: Math.round(b.height), marks, why: b.width < 250 || b.height < 200 ? `지도 칸이 너무 작음(${Math.round(b.width)}×${Math.round(b.height)})` : !marks ? '지도에 표시(핀·묶음)가 없음' : bad ? `지도 화면에 '${bad[0]}'` : '' };
  });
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
      const amts = (res.txt.match(AMT_RE) || []);
      return (amts.length || C.names) && (res.charts.length || C.noChart || C.inlineMap) ? res : (!C.steps.some(s => s[1] === 'try') ? res : null);
    }
    const [sel, how] = C.steps[i];
    await revealSelect(p, sel);
    if (!(await waitOpts(p, sel, how === 'sd' ? 25000 : 8000))) { if (how === 'g' && C.sidoFallback) { r.note = `${R.n}에는 이 종류 자료가 없어 시·도 전체로 확인`; picked[i] = '(시·도 전체)'; return choose(i + 1); } r.why.push(`검색: '${sel}' 칸에 고를 것이 없음`); return null; }
    /* 시·도를 바꾼 직후에는 예전 시·도의 시·군·구 칸이 잠깐 남아 있어 — 찾는 지역 이름이 칸에 나타날 때까지 기다림 */
    if (how === 'g') await p.waitForFunction(([s, src]) => { const e = document.querySelector(s), re = new RegExp(src); return e && [...e.options].some(o => re.test(o.textContent.trim())); }, [sel, R.g.source], { timeout: 10000 }).catch(() => {});
    let opts = await optionsOf(p, sel);
    let cand;
    if (how === 'sd' || how === 'g') { const re = how === 'sd' ? R.sd : R.g; cand = opts.filter(o => re.test(o.t));
      if (!cand.length && how === 'g' && C.sidoFallback) { r.note = `${R.n}에는 이 종류 자료가 없어 시·도 전체로 확인`; picked[i] = '(시·도 전체)'; return choose(i + 1); }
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
  /* 숫자 */
  {
    const bad = /\bNaN\b|undefined|\[object|Infinity/.exec(res.txt);
    const amts = res.txt.match(AMT_RE) || [];
    /* 반올림해서 보여 주는 값(원 → 만 원, ㎡당 가격 등): 원자료 값 ÷ 1만을 반올림한 값과도 맞춰 봄 */
    const round = new Set(); W.data.forEach(n => { if (n >= 10000) round.add(Math.round(n / 10000)); });
    let target = null;
    if (C.amt) { const idx = res.txt.search(C.amt); if (idx >= 0) { const m = res.txt.slice(idx).match(AMT_RE); if (m) target = m[0]; } }
    const cands = [target].concat(amts).filter(Boolean);
    const hit = cands.find(a => { const n = manOf(a); return n != null && W.data.has(n); }) || cands.find(a => { const n = manOf(a); return n != null && round.has(n); });
    r.amount = target || amts[0] || '';
    r.matched = hit || '';
    if (bad) fail('숫자', `화면에 '${bad[0]}'`);
    else if (C.names) {
      /* 목록형(정비구역): 맨 위 이름이 원자료에 그대로 있는지 + 개수 글자 */
      const nm = await p.evaluate(s => [...document.querySelectorAll(s)].slice(0, 3).map(e => { const t = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim(); return t || e.textContent.trim(); }), C.names);
      const raw = W.raw.join('\n'), cnt = C.countRe ? C.countRe.exec(res.txt) : null;
      const okN = nm.filter(n => n && raw.includes(JSON.stringify(n).slice(1, -1)));
      r.matched = okN[0] || '';
      if (!nm.length) fail('숫자', '결과 목록이 비어 있음');
      else if (!okN.length) fail('숫자', `목록 이름(${nm.join(', ')})을 원자료에서 찾지 못함`);
      else if (C.countRe && !cnt) fail('숫자', '결과 개수 글자가 없음');
      else pass('숫자');
    }
    else if (!amts.length) fail('숫자', '금액이 하나도 없음');
    else if (!hit) fail('숫자', `금액(${cands.slice(0, 3).join(', ')})을 원자료(${W.files.slice(-3).join(', ')})에서 찾지 못함`);
    else pass('숫자');
  }
  /* 그래프 */
  if (C.noChart) r.steps['그래프'] = '–';
  else if (!res.charts.length) fail('그래프', '그래프가 없음');
  else if (!res.charts.some(c => c.marks >= 3)) fail('그래프', '그래프에 선·점이 없음');
  else { const cv = await chartVisible(p, C.res); cv.ok ? pass('그래프') : fail('그래프', cv.why); }
  await p.screenshot({ path: path.join(OUT, `${safe(C.cat)}_${safe(R.n)}_${v.w}.png`) }).catch(() => {});
  /* 지도 */
  if (C.inlineMap) { const m = await readMap(p); m.ok ? pass('지도') : fail('지도', m.why); }
  else if (C.mapClick) {
    await revealSelect(p, C.mapClick); await p.click(C.mapClick, { timeout: 5000 }).catch(() => {});
    const m = await readMap(p); m.ok ? pass('지도') : fail('지도', m.why);
    if (v.w === 390 || !v.m) await p.screenshot({ path: path.join(OUT, `${safe(C.cat)}_${safe(R.n)}_${v.w}_map.png`) }).catch(() => {});
  }
  else if (!res.maps.length) fail('지도', '결과에 지도 링크가 없음');
  else {
    const href = res.maps[0].href;
    await p.goto(href, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
    const m = await readMap(p);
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
  /* 합치기 전 전체 시험(pr-test.yml: tools/*-test.js 를 5분 안에 하나씩)에서는 건너뜀 — 브라우저 160번·바깥 자료를 받는 긴 시험이라 직접 실행(또는 CAT_E2E=1)으로만 */
  if (process.env.CI && process.env.CAT_E2E !== '1') { console.log('카테고리 끝까지 시험: CI 에서는 건너뜀(직접 실행: node tools/category-e2e-test.js)'); process.exit(0); }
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
        console.log(`${r.ok ? '통과' : '실패'} ${C.cat} · ${R.n} · ${r.view}${r.note ? ' (' + r.note + ')' : ''}${r.pick ? ' · ' + r.pick.slice(0, 40) : ''}${r.matched ? ' · 원자료 일치 ' + r.matched : ''}${r.ok ? '' : '\n    ' + r.why.join('\n    ')}`);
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
  for (const c of cats) lines.push(`| ${c} | ` + views.map(vw => { const rs = all.filter(r => r.cat === c && r.view === vw); const n = rs.filter(r => r.ok).length; return n === rs.length ? `○ ${n}/${rs.length}` : `✗ ${n}/${rs.length}`; }).join(' | ') + ' |');
  const table = lines.join('\n');
  const nOk = all.filter(r => r.ok).length;
  console.log('\n' + table + `\n\n통과 ${nOk}/${all.length}`);
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ at: new Date().toISOString(), base, table, pass: nOk, total: all.length, rows: all }, null, 1));
  process.exit(nOk === all.length ? 0 : 1);
})();
