/* 화면 전수 순회 점검(sweep) — 대표가 직접 찾아 지적했던 실수 유형을 모든 화면에서 먼저 잡는다(대표 2026-12-10 22:23 "같은 실수 계속 반복하지 말고")
   실행: node tools/e2e/sweep.js </dev/null                 (전부: 손으로 만든 화면 전부 + 자동 생성 화면 견본 + 상세 주소, 휴대폰 390·PC 1280)
         node tools/e2e/sweep.js --only=tax,mine </dev/null   (주소에 글자가 들어간 것만)
   - 화면 목록은 파일에서 자동으로 모아요(새 화면을 만들면 저절로 점검 대상) — tools/e2e/run.js 의 PAGES 에 없는 화면은 기본 점검(lib.inspect)도 같이
   - 결과: tools/e2e/out/sweep.json · 실패가 있으면 종료 코드 1. ci.js(정기 site_qa)가 run.js 다음에 부름
   잡는 것(대표 지적 → 검사):
     ① 예전 브랜드 이름(집코드·ZIPCODE·장대장 계산기…)·'장대장'(법인명·채널 이름 말고)·예전 아이콘 → brand
     ② 같은 말 반복('3.3㎡당 … 3.3㎡당'·'시세 시세') → dup
     ③ 잘린 제목(제목 칸이 넘쳐 말줄임·줄 수 제한으로 잘림) → title-cut
     ④ 빈 숫자 칸(숫자 칸에 '-'·단위만·'약 원') → empty-num
     ⑤ 어색한 숫자 범위('3억 ~ 3억'·앞이 뒤보다 큼·'0 ~ 0') → range
     ⑥ 글자 겹침(두 글이 같은 자리에) → overlap
     ⑦ 가독성: 11px 미만 글자·글자색/바탕색 대비 4.5:1 미만(큰 글자 3:1 — 웹 접근성 표준) → tiny-font·contrast
     ⑧ 다크 모드: 휴대폰 '어둡게' 설정에서도 색이 뒤집히지 않게 color-scheme only light 선언 → dark
     ⑨ 깨진 그림·창 제목(집예보)·느린 화면(열림 6초 초과) → img·doc-title·slow
     ⑩ 미래가치 점수·순위 1차 공개 보류(assets/fv-gate.js 를 실은 화면, engine #60) → fv-hidden
     공통(run.js 와 같음): 콘솔·스크립트 오류, 우리 사이트 파일 404, 깨진 링크 */
'use strict';
const fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright')); }
const L = require('./lib');
const { start } = require('./server');

const ROOT = L.ROOT;
const PORT = +(process.env.E2E_PORT || 8792);
const BASE = `http://127.0.0.1:${PORT}${L.SITE}`;
const ONLY = ((process.argv.find(a => a.startsWith('--only=')) || '').slice(7)).split(',').filter(Boolean);
const OUT = path.join(__dirname, 'out');
const VIEWS = [{ name: '휴대폰', width: 390, height: 844, mobile: true }, { name: 'PC', width: 1280, height: 800, mobile: false }];
const SLOW_MS = +(process.env.SWEEP_SLOW_MS || 6000);

/* ---------- 화면 목록 ---------- */
const GEN = /^(apt|comm|cy|weekly|lab|villa\/z|data|docs|tools|assets|worker|sitemaps|node_modules|vendor|\.git)(\/|$)/;
function handPages() {
  const out = [];
  const walk = rel => {
    for (const e of fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true })) {
      const r = rel + e.name;
      if (e.isDirectory()) { if (!GEN.test(r + '/') && !e.name.startsWith('.')) walk(r + '/'); }
      else if (e.name === 'index.html') out.push(rel);
    }
  };
  walk('');
  return out.sort();
}
function genSamples() {
  const out = [], first = (d, n) => fs.existsSync(path.join(ROOT, d)) ? fs.readdirSync(path.join(ROOT, d)).filter(x => !x.startsWith('.')).sort().slice(0, n) : [];
  for (const sgg of ['11680', '11710', '41135']) for (const a of first('apt/' + sgg, 1)) out.push(`apt/${sgg}/${a}/`);
  for (const c of first('comm', 1)) for (const x of first('comm/' + c, 1)) out.push(`comm/${c}/${x}/`);
  for (const c of first('cy', 2)) out.push(`cy/${c}/`);
  /* 주간 보관 주소는 앞으로 올 주까지 미리 만들어 둠(2027-52까지) — 지난주(자료가 있는 주)를 고름 */
  const now = new Date(Date.now() + 9 * 3600e3), jan4 = new Date(Date.UTC(now.getUTCFullYear(), 0, 4)), wkNo = Math.floor((now - jan4) / 6048e5 + ((jan4.getUTCDay() + 6) % 7) / 7) + 1;
  const lastWeek = `${now.getUTCFullYear()}-${String(Math.max(1, wkNo - 1)).padStart(2, '0')}`;
  const wk = first('weekly', 999).filter(x => /^\d{4}-\d+$/.test(x) && x <= lastWeek); if (wk.length) out.push(`weekly/${wk[wk.length - 1]}/`);
  out.push('lab/'); for (const r of first('lab/r', 1)) if (fs.existsSync(path.join(ROOT, 'lab/r', r, 'index.html'))) out.push(`lab/r/${r}/`);
  for (const z of first('villa/z', 2)) out.push(`villa/z/${z}/`);
  return out.filter(u => fs.existsSync(path.join(ROOT, decodeURIComponent(u), 'index.html')) || fs.existsSync(path.join(ROOT, u, 'index.html')));
}
/* 상세 화면(주소 뒤 값으로 여는 화면) — 단지·빌라·오피스텔·상가 상세, 지도 건물, 플래너 */
const DETAIL = [
  'mine/?sd=s00&d=' + encodeURIComponent('11710|가락동|913|헬리오시티') + '&b=' + encodeURIComponent('84㎡대'),
  'mine/?sd=s00&d=' + encodeURIComponent('11680|개포동|1283|개포자이르네'),
  'mine/?t=v&vg=11680', 'mine/?t=o&og=11680', 'mine/?t=c&cg=11680', 'map/?k=bld', 'factors/?h=3'
];
let RUNJS_PAGES = new Set();
try { const s = fs.readFileSync(path.join(__dirname, 'run.js'), 'utf8'); RUNJS_PAGES = new Set(eval('[' + s.match(/const PAGES = \[([\s\S]*?)\];/)[1] + ']')); } catch (e) {}
const LEGAL = /^(terms|privacy|refund|guide\/terms|dongne\/terms|move\/terms)\//;
const SMALL_OK = /^button\.(jp-tip|mpin)|leaflet/;

/* ---------- 예외(이유와 함께 좁게) ---------- */
/* 운영자 화면은 운영자만 봄 — 브랜드·가독성 검사는 하되 작은 글자·대비는 느슨하게 보지 않음(아래 skip) */
const ADMIN = /(^|\/)admin\/|^ad\/console\/|^agent\/sheet\/|^home-draft\/|\/draft\//;
/* 글자 대비 검사에서 잠시 뺀 화면: 리포트 상품 화면(카드사 심사 동결 — engine #86), 내 비서(비서 파일 잠금 작업 중 — engine #286 에 회색 글자 4.27:1 전달) */
const CONTRAST_SKIP = /^premium\/|^assistant\//;

/* ---------- 화면 안 점검 ---------- */
async function inspect2(page) {
  return page.evaluate(() => {
    const out = { brand: [], dup: [], titleCut: [], emptyNum: [], range: [], overlap: [], tiny: [], contrast: [], img: [], icon: [], docTitle: document.title, scheme: '' };
    const vis = el => { const s = getComputedStyle(el); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const hiddenAnc = el => { for (let p = el; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return true; if (p.tagName === 'DETAILS' && !p.open && el !== p && !el.closest('summary')) return true; } return false; };
    const label = el => (el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ' "' + (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40) + '"');
    const ownText = el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue).join('').trim();
    const rgb = s => { const m = String(s).match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/); return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null; };
    const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    const bgOf = el => { /* 뒤쪽 바탕색(반투명은 흰 바탕과 섞음). 그림·그라데이션 바탕이면 판정 안 함 */
      let layers = [];
      for (let p = el; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.backgroundImage && s.backgroundImage !== 'none') return null; const c = rgb(s.backgroundColor); if (c && c[3] > 0) { layers.push(c); if (c[3] >= 0.99) break; } }
      let base = [255, 255, 255];
      for (const c of layers.reverse()) base = base.map((v, i) => v * (1 - c[3]) + c[i] * c[3]);
      return base;
    };
    const leaves = [];
    for (const el of document.querySelectorAll('body *')) {
      if (/^(SCRIPT|STYLE|NOSCRIPT|SVG|PATH|TEMPLATE|OPTION|BR)$/i.test(el.tagName) || el.closest('svg,.leaflet-control-attribution,[aria-hidden="true"]')) continue;
      if (!ownText(el)) continue;
      if (!vis(el) || hiddenAnc(el)) continue;
      leaves.push(el);
    }
    /* ① 브랜드 */
    const OLD = [/장대장\s*부동산\s*계산기/, /장대장\s*계산기/, /집코드(?!\.(?:kr|com)\b)/, /\bZIPCODE\b|\bZipCode\b/, /장대장\s*(프리미엄\s*)?리포트/, /장대장\s*비서/, /장대장\s*(매도\s*)?상담/];
    const body = document.body.innerText || '';
    const metas = [...document.querySelectorAll('meta[property^="og:"],meta[name="application-name"],meta[name="apple-mobile-web-app-title"]')].map(m => m.content || '').join(' ');
    for (const t of [document.title, metas, body]) for (const re of OLD) { const m = t.match(re); if (m) out.brand.push('예전 이름 "' + m[0] + '": …' + t.slice(Math.max(0, m.index - 20), m.index + 25).replace(/\s+/g, ' ') + '…'); }
    { const re = /장대장/g; let m; while ((m = re.exec(body))) { const ctx = body.slice(Math.max(0, m.index - 6), m.index + 14); if (!/장대장부동산(그룹|중개)|장대장\s?TV|장대장tv|jangdaejang/i.test(ctx)) out.brand.push("'장대장'(법인명·채널 이름 아님): …" + body.slice(Math.max(0, m.index - 20), m.index + 20).replace(/\s+/g, ' ') + '…'); if (out.brand.length > 6) break; } }
    for (const l of document.querySelectorAll('link[rel~="icon"],link[rel="apple-touch-icon"]')) if (!/\/zy-[\w-]+\.png/.test(l.getAttribute('href') || '')) out.icon.push(l.getAttribute('href'));
    /* ② 같은 말 반복 */
    for (const el of leaves) {
      const t = (el.innerText || '').replace(/\s+/g, ' ').trim(); if (t.length > 200) continue;
      let m = t.match(/(3\.3㎡당|평당|㎡당)[^가-힣]{0,3}[\s\S]{0,30}?\1/);
      if (m && !/\d[\d,.]*\s*(만|억|원)?[^·,/]{0,6}\1/.test(m[0].slice(m[1].length))) out.dup.push(label(el));
      else if (m && (t.match(new RegExp(m[1].replace('.', '\\.'), 'g')) || []).length >= 2 && !/[,·/|]|\d.*(~|∼|→|vs).*\d/.test(t)) out.dup.push(label(el));
      /* 줄바꿈(<br>)으로 나뉜 줄끼리는 반복이 아님 — 한 줄 안에서만 */
      const w = (el.innerText || '').split('\n').map(x => x.replace(/\s+/g, ' ').trim().match(/(?:^|\s)([가-힣A-Za-z]{2,}(?:\s[가-힣A-Za-z]{2,})?)\s+\1(?=\s|$|[.,·!?)])/)).find(Boolean);
      if (w && !/^(하하|네네|천천히|어서|자꾸|가끔|조금|점점|차근|쭉)$/.test(w[1])) out.dup.push('"' + w[1] + ' ' + w[1] + '" ' + label(el));
    }
    /* ③ 잘린 제목 */
    for (const el of document.querySelectorAll('h1,h2,h3,[class*="title"],[class*="tit"],[class*="head"] > b,[class*="name"]')) {
      if (!vis(el) || hiddenAnc(el) || !(el.innerText || '').trim()) continue;
      const s = getComputedStyle(el);
      if (el.clientWidth <= 2 || el.clientHeight <= 2 || /rect\(0|inset\(50%/.test(s.clip + s.clipPath)) continue;   // 화면 읽기 프로그램 전용 제목(.sr)
      const xCut = /(hidden|clip)/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 2;
      const yCut = (s.webkitLineClamp && s.webkitLineClamp !== 'none') && el.scrollHeight > el.clientHeight + 2;
      if (xCut || yCut) out.titleCut.push(label(el) + ' (' + el.scrollWidth + '>' + el.clientWidth + ')');
    }
    /* ④ 빈 숫자 칸 */
    const NUMCLS = /(^|[\s_-])(num|val|value|price|amt|amount|stat|kpi|big|figure|won|cnt|count|pct|v)($|[\s_-])/i;
    for (const el of leaves) {
      const t = (el.innerText || '').trim();
      const numish = el.tagName === 'TD' || el.tagName === 'DD' || NUMCLS.test(typeof el.className === 'string' ? el.className : '');
      if (numish && /^([-–—·]|원|억|만원|만|%|㎡|건|명|세대|억\s*원|NaN)$/.test(t)) out.emptyNum.push(label(el));
      const m = t.match(/(?:^|[\s:(])(약|평균|최고|최저|시세|매매|전세|월세|보증금)\s*[:：]?\s*(억|만원|원|%)(?![가-힣\d])/);
      if (m) out.emptyNum.push('숫자 빠짐 "' + m[0].trim() + '" ' + label(el));
    }
    /* ⑤ 숫자 범위 */
    const won = s => { s = s.replace(/\s/g, ''); let m = s.match(/^(-?\d+(?:\.\d+)?)억(?:([\d,]+)만)?/); if (m) return +m[1] * 1e4 + (m[2] ? +m[2].replace(/,/g, '') : 0); m = s.match(/^(-?[\d,]+(?:\.\d+)?)만/); if (m) return +m[1].replace(/,/g, ''); m = s.match(/^(-?[\d,]+(?:\.\d+)?)(%|원|㎡|평|건|년|세대|명|개|층|분|억)?$/); return m ? +m[1].replace(/,/g, '') : null; };
    const RNG = /(-?\d[\d,.]*\s*(?:억(?:\s*[\d,]+\s*만)?|만)?\s*(?:원|%|㎡|평)?)\s*[~∼]\s*(-?\d[\d,.]*\s*(?:억(?:\s*[\d,]+\s*만)?|만)?\s*(?:원|%|㎡|평)?)/g;
    for (const el of leaves) {
      const t = (el.innerText || '').replace(/\s+/g, ' '); if (t.length > 300) continue;
      let m; RNG.lastIndex = 0;
      while ((m = RNG.exec(t))) {
        const a = m[1].trim(), b = m[2].trim();
        const pre = t.slice(Math.max(0, m.index - 1), m.index), post = t.charAt(m.index + m[0].length);
        if (pre === '/' || post === '/' || /^\d{4}\.\d/.test(a) || /^\d{4}\.\d/.test(b) || /^[.\d]/.test(post) || /[.\d]$/.test(pre)) continue;   // 날짜(11/30~12/6·2026.5~2026.7)
        /* 단위가 뒤에만 붙은 '3~5억' 은 앞에도 같은 단위 */
        const unitB = (b.match(/(억|만|%|원|㎡|평)$/) || [])[1], aa = /[억만%원㎡평]$/.test(a) || !unitB ? a : a + unitB;
        const x = won(aa), y = won(b);
        if (x === null || y === null) continue;
        if (a.replace(/\s/g, '') === b.replace(/\s/g, '') || (x === y && !/년|월|일|시/.test(t.slice(m.index + m[0].length, m.index + m[0].length + 2)))) out.range.push('양 끝이 같은 범위 "' + m[0] + '" ' + label(el));
        else if (x > y && !/[-−]/.test(a + b) && !/년|월|일|시|기|호|번|위/.test(t.slice(m.index + m[0].length, m.index + m[0].length + 1))) out.range.push('앞이 뒤보다 큰 범위 "' + m[0] + '" ' + label(el));
      }
    }
    /* ⑥ 글자 겹침(첫 세 화면 높이 안, 떠 있는 칸 제외) */
    const fixedAnc = el => { for (let p = el; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p).position; if (s === 'fixed' || s === 'sticky') return true; } return false; };
    /* 글자 조각(줄마다 실제 글자가 차지한 칸 — 여러 줄로 꺾인 글의 바깥 네모가 아니라)끼리 비교 */
    /* 넘침 숨김 조상 칸 밖(접힌 칸·가로 스크롤 띠 밖)에 있는 글자 조각은 사람 눈에 안 보이므로 뺌 */
    const clipBoxes = el => { const cs = []; for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/(hidden|clip|auto|scroll)/.test(s.overflowX + s.overflowY)) cs.push(p.getBoundingClientRect()); } return cs; };
    const textRects = el => { const rs = [], cs = clipBoxes(el), W = document.documentElement.clientWidth; for (const n of el.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) { const rg = document.createRange(); rg.selectNodeContents(n); for (const r of rg.getClientRects()) if (r.width > 3 && r.height > 3 && r.right > 0 && r.left < W && cs.every(c => r.left + 2 >= c.left && r.right - 2 <= c.right && r.top + 2 >= c.top && r.bottom - 2 <= c.bottom)) rs.push(r); } return rs; };
    /* 가로 띠의 넘김 화살표(›·‹ — 일부러 칩 위에 떠 있음)·화면 읽기 프로그램 전용 글(.sr)은 뺌 */
    const arrow = el => /^[›‹<>❯❮→←]$/.test((el.innerText || '').trim()) || /(^|\s)(cr-nx|cr-pv|nx|prev|next)(\s|$)/.test(typeof el.className === 'string' ? el.className : '');
    const boxes = leaves.filter(el => !fixedAnc(el) && !el.closest('.leaflet-container') && !arrow(el) && el.clientWidth > 2 && el.getBoundingClientRect().width > 2).map(el => ({ el, rs: textRects(el) })).filter(b => b.rs.length && b.rs[0].top < innerHeight * 3).slice(0, 700);
    outer: for (let i = 0; i < boxes.length && out.overlap.length < 6; i++) for (let j = i + 1; j < boxes.length; j++) {
      const A = boxes[i], B = boxes[j]; if (A.el.contains(B.el) || B.el.contains(A.el)) continue;
      for (const a of A.rs) for (const b of B.rs) {
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > 4 && h > 0.5 * Math.min(a.height, b.height)) { out.overlap.push(label(A.el) + ' ↔ ' + label(B.el)); continue outer; }
      }
    }
    /* ⑦ 가독성 */
    for (const el of leaves) {
      if (el.closest('sup,sub,.leaflet-container,.mpin,canvas')) continue;
      const s = getComputedStyle(el), fs_ = parseFloat(s.fontSize), t = ownText(el);
      if (fs_ < 11 && t.length >= 2) out.tiny.push(label(el) + ' ' + fs_ + 'px');
      if (el.matches('input,textarea,select,button[disabled],[disabled]') || el.closest('[disabled]')) continue;
      if (el.closest('[class*="jpt-"],[class*="jbc-"]')) continue;   /* 리포트 상품 안내 칸·브리핑 체험 칸(assets/products.js) — 카드사 심사 동결(engine #86), 심사 뒤 대비 정리 */
      const fg = rgb(s.color), bg = bgOf(el); if (!fg || !bg || fg[3] < 0.5) continue;
      const L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const big = fs_ >= 24 || (fs_ >= 18.66 && (+s.fontWeight || 400) >= 700), MINC = big ? 3 : 4.5;   /* 웹 콘텐츠 접근성 표준: 큰 글자 3:1, 그 밖 4.5:1 */
      if (ratio < MINC && t.length >= 2) out.contrast.push(label(el) + ' ' + ratio.toFixed(2) + ':1');
    }
    /* ⑨ 깨진 그림 */
    for (const im of document.images) if (im.complete && im.naturalWidth === 0 && vis(im) && !/^data:/.test(im.src)) out.img.push(im.src.replace(location.origin, ''));
    /* 미래가치 점수·순위 1차 공개 보류(assets/fv-gate.js · engine #60): 스위치를 실은 화면이 꺼져 있으면 순위·점수 글이 보이면 안 됨 */
    out.fvGate = window.JDJ_FV_ON; out.fv = [];
    if (window.JDJ_FV_ON === false) { const re = /미래가치\s*(순위|\d+\s*점|점수)|단지별 순위|더 오를 단지|미래가치 높은 순/g; let m; while ((m = re.exec(body)) && out.fv.length < 4) out.fv.push('…' + body.slice(Math.max(0, m.index - 15), m.index + 25).replace(/\s+/g, ' ') + '…'); }
    const meta = document.querySelector('meta[name="color-scheme"]');
    out.scheme = (getComputedStyle(document.documentElement).colorScheme || '') + ' | meta:' + (meta ? meta.content : '');
    return out;
  });
}

/* ---------- 실행 ---------- */
const fails = [], passes = [], byType = {};
let cur = '';
function ok(cond, type, msg) { if (cond) passes.push(cur + ' ' + type); else { fails.push(cur + ' — [' + type + '] ' + msg); byType[type] = (byType[type] || 0) + 1; } return !!cond; }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const list = (a, n = 3) => a.length ? ': ' + [...new Set(a)].slice(0, n).join(' / ') : '';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let urls = [...handPages(), ...genSamples(), ...DETAIL];
  if (ONLY.length) urls = urls.filter(u => ONLY.some(o => u.includes(o)));
  const srv = await start(PORT);
  const browser = await chromium.launch();
  const t0 = Date.now();
  try {
    for (const v of VIEWS) {
      const mock = L.makeMock();
      const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, isMobile: v.mobile, hasTouch: v.mobile, locale: 'ko-KR', timezoneId: 'Asia/Seoul', colorScheme: v.mobile ? 'dark' : 'light' });
      await L.blockOutside(ctx); await mock.install(ctx);
      for (const url of urls) {
        const page = await ctx.newPage(), errs0 = L.watch(page);
        cur = `[${v.name}] ${url || '(첫 화면)'}`;
        const plain = url.split('?')[0], admin = ADMIN.test(plain);
        try {
          const ts = Date.now();
          await page.goto(BASE + url, { waitUntil: 'load', timeout: 60000 });
          const loadMs = Date.now() - ts;
          await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
          await sleep(500);
          const r = await inspect2(page);
          /* 바깥 서비스(글꼴·지도·분석 CDN)가 이 점검 환경에서 막혀 생긴 연결 실패는 화면 잘못이 아님 — 우리 파일 404 는 그대로 잡음 */
          const errs = errs0.filter(e => !/net::ERR_(TUNNEL_CONNECTION_FAILED|PROXY_CONNECTION_FAILED|CONNECTION_(REFUSED|RESET|CLOSED)|NAME_NOT_RESOLVED|INTERNET_DISCONNECTED)/.test(e));
          ok(!errs.length, 'console', '콘솔·스크립트 오류·우리 파일 404 없음' + list(errs));
          ok(!r.brand.length, 'brand', '예전 브랜드 이름 없음' + list(r.brand));
          ok(!r.icon.length, 'brand-icon', '아이콘 링크가 새 아이콘(zy-)' + list(r.icon));
          ok(admin || /집예보/.test(r.docTitle), 'doc-title', '창 제목에 집예보: "' + r.docTitle + '"');
          ok(!r.dup.length, 'dup', '같은 말 반복 없음' + list(r.dup));
          ok(!r.titleCut.length, 'title-cut', '잘린 제목 없음' + list(r.titleCut));
          ok(!r.emptyNum.length, 'empty-num', '빈 숫자 칸 없음' + list(r.emptyNum));
          ok(!r.range.length, 'range', '어색한 숫자 범위 없음' + list(r.range));
          ok(!r.overlap.length, 'overlap', '글자 겹침 없음' + list(r.overlap));
          ok(admin || !r.tiny.length, 'tiny-font', '11px 미만 글자 없음' + list(r.tiny));
          ok(admin || CONTRAST_SKIP.test(plain) || !r.contrast.length, 'contrast', '글자·바탕 대비 4.5:1 이상(일반 글자 표준, 24px·굵은 19px 이상 큰 글자는 3:1)' + list(r.contrast));
          ok(!r.fv.length, 'fv-hidden', '미래가치 점수·순위 1차 공개 보류 화면에 순위·점수 글 없음' + list(r.fv));
          ok(!r.img.length, 'img', '깨진 그림 없음' + list(r.img));
          ok(/only\s+light|light\s+only/.test(r.scheme), 'dark', "휴대폰 어둡게 설정에서도 색 유지(color-scheme only light): " + r.scheme);
          ok(loadMs <= SLOW_MS, 'slow', `화면 열림 ${(loadMs / 1000).toFixed(1)}초(기준 ${SLOW_MS / 1000}초)`);
          const bl = await L.brokenLinks(page);
          ok(!bl.length, 'link', '깨진 링크 없음' + list(bl, 4));
          if (!RUNJS_PAGES.has(plain) && !admin) {   /* run.js 가 안 보는 화면은 기본 점검도 */
            const b = await L.inspect(page, { allowText: LEGAL.test(plain) ? '습니다|십시오' : '' });
            if (v.mobile) ok(b.hscroll <= 1, 'hscroll', `가로로 밀리지 않음(넘친 폭 ${b.hscroll}px)`);
            ok(!b.overflow.length, 'overflow', '화면 밖으로 삐져나온 칸 없음' + list(b.overflow));
            const small = b.small.filter(s => !SMALL_OK.test(s));
            ok(!small.length, 'tap-44', '누르는 칸 44px 이상' + list(small, 4));
            ok(!b.cut.length, 'cut', '말줄임 없이 잘린 글자 없음' + list(b.cut));
            ok(!b.text.length, 'bad-text', '보이면 안 되는 문구 없음' + list(b.text));
            ok(!b.rival.length, 'rival', '다른 부동산 앱·회사 이름 없음' + list(b.rival));
          }
        } catch (e) { ok(false, 'open', '화면 열기 실패: ' + String(e.message).split('\n')[0]); }
        await page.close();
      }
      await ctx.close();
    }
  } finally { await browser.close(); srv.close(); }
  const sec = Math.round((Date.now() - t0) / 1000);
  const summary = fails.length ? `화면 전수 점검 ${passes.length + fails.length}개 중 ${fails.length}개 문제(${Object.entries(byType).map(([k, n]) => k + ' ' + n).join(', ')})` : `화면 전수 점검 ${passes.length}개 모두 통과(${urls.length}개 화면 × 2)`;
  fs.writeFileSync(path.join(OUT, 'sweep.json'), JSON.stringify({ at: new Date().toISOString(), ok: !fails.length, pages: urls.length, pass: passes.length, fail: fails.length, seconds: sec, byType, summary, fails }, null, 1));
  for (const f of fails) console.log('FAIL ' + f);
  console.log(`${summary} (${sec}초)`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
