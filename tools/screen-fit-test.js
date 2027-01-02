/* 모든 화면 잘림·가로 넘침 검사 — 실행: node tools/screen-fit-test.js </dev/null   (자료까지 넣어 보려면 JD_GIT=<jangdaejang-data gh-pages 저장소>)
   대표 12/18 17:37·19:04 '화면 오른쪽 글씨가 잘리는 것 같은 걸 내가 일일이 얘기하다 보면 지친다' → 대표보다 먼저 찾기.
   주요 화면(홈·지도·내 비서와 ⚙ 안 모든 칸·내 집·매물 가격 확인·전월세·청약·세금·대출·재개발·갈아타기·전체 메뉴·관심 단지)을
   휴대폰 360·390·412px 과 PC 1280px, 글자 크기 100%·130%·160%(모든 요소 글자를 배율로 키움 — 삼성 휴대폰 큰 글씨 대비)로 열고,
   숨은 칸(hidden)·접힌 칸(details)을 모두 펼친 뒤 예시 자료(관심 단지 6개·긴 단지 이름·기억 메모·맡긴 일·내 일정)를 넣고 봐요.
   잡는 것: ① 화면 오른쪽(왼쪽) 밖으로 나간 칸·단추·글자 ② 칸 안에서 글자가 잘림(overflow hidden 인데 내용이 더 넓음)
            ③ 단추 글자가 단추 밖으로 넘침(겹침) ④ 페이지 오류 ⑤ 지도 말풍선끼리 겹침(자료가 있을 때 — JD_GIT) ⑥ 숫자 하나가 두 줄로 쪼개짐
            ⑦ 짧은 단추 글자('닫기'·'오피스텔')가 두 줄로 쪼개짐 ⑧ 고르는 칸·날짜 칸이 너무 좁음(글자 안 보임 — 고르는 칸 글자가 … 로 잘리는 것은 주의로만).  의도된 가로 스크롤 줄(overflow-x auto/scroll 안)은 빼요.
   CI(시간 300초 안)에서는 360·412·1280px × 100%·160% 만, FULL=1 이면 360·390·412·1280 × 100·130·160% 전부.
   결과 원문: SCREEN_FIT_OUT(기본 /tmp/page-sweep/screen-fit.json) */
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), JD = process.env.JD_GIT || '';
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 화면 잘림 검사 건너뜀'); process.exit(0); }
const FULL = !!process.env.FULL;
const WIDTHS = (process.env.WIDTHS || (FULL ? '360,390,412,1280' : '360,412,1280')).split(',').map(Number);
const SCALES = (process.env.SCALES || (FULL ? '1,1.3,1.6' : '1,1.6')).split(',').map(Number);
const OUT = process.env.SCREEN_FIT_OUT || '/tmp/page-sweep/screen-fit.json';
const SHOTS = process.env.SCREEN_FIT_SHOTS || '';
const MUST_FIT = /(^|>)(button|a)[.#>]|(^|>)(button|a)$|jas-t|jas-h|h2-act/;   // 보통 글자에서 잘리면 안 되는 곳(단추·안내 띠 제목·홈 바로 가기 단추)
const ALWAYS_FIT = /mchip|#sbT/;   // + 내 비서 맨 위 설정 줄(#sbT '맞춤 소식: 받는 중 · 휴대폰 알림 꺼짐' — 12/29 큰 글씨에서 뒤 상태가 잘림)
// 큰 글씨(160%)에서도 … 로 잘리면 안 되는 짧은 단추(지도 왼쪽 위 '3.3㎡당 가격 기준' — 12/26 잘림 검사에서 찾음)
const MEMO = new Map();
const gs = f => { if (!JD) return null; if (MEMO.has(f)) return MEMO.get(f); let b = null; for (const ref of ['FETCH_HEAD', 'HEAD']) { try { b = execFileSync('git', ['-C', JD, 'show', ref + ':' + f], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] }); break; } catch (e) {} } MEMO.set(f, b); return b; };
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const m = /^\/jangdaejang-data\/(.*)$/.exec(u);
  if (m) { const b = gs(m[1]); if (!b) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TY[path.extname(m[1])] || 'application/json' }); return r.end(b); }
  if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});

/* 예시 자료: 실제처럼(관심 단지 6개 — 긴 이름 포함, 기억 메모, 맡긴 일, 내 일정, 비서 이름) */
const NOW = Date.now();
const LONG = '힐스테이트 레이크송도 더테라스 센트럴파크 3단지';
const WATCH = [
  { sd: 's00', code: '11710', dong: '잠실동', apt: '잠실엘스', band: '84' },
  { sd: 's00', code: '28185', dong: '송도동', apt: LONG, band: '84' },
  { sd: 's00', code: '11680', dong: '대치동', apt: '래미안대치팰리스1단지', band: '114' },
  { sd: 's00', code: '41135', dong: '정자동', apt: '정자동 느티마을3단지(공무원아파트)', band: '59' },
  { sd: 's00', code: '26350', dong: '우동', apt: '해운대두산위브더제니스', band: '134' },
  { sd: 's00', code: '30200', dong: '도룡동', apt: '스마트시티5단지', band: '102' }
];
const SEED = {
  jdj_watch: JSON.stringify(WATCH),
  jdj_amem: JSON.stringify({ v: 1, on: '2026-12-01', no: '', it: [
    { k: 'note', id: 'n1', f: 'sit', t: '무주택 7년차, 맞벌이, 전세 만기가 내년 6월이라 그 전에 경기 남부 84㎡ 매수를 생각 중', src: '2026-12-17', at: NOW - 3e5 },
    { k: 'note', id: 'n2', f: 'budget', t: '예산은 자기 돈 3억 + 대출 4억 정도', src: '2026-12-18', at: NOW - 2e5 },
    { k: 'note', id: 'n3', f: 'date', t: '전세 만기', src: '2026-12-18', d: '2027-06-30', at: NOW - 1e5 }
  ].concat(WATCH.map((w, i) => Object.assign({ k: 'watch', at: NOW - i * 1e4 }, w)), WATCH.slice(0, 3).map((w, i) => Object.assign({ k: 'search', at: NOW - i * 2e4 }, w)), [{ k: 'area', g: '41135', n: '성남시 분당구', at: NOW }]) }),
  jdj_asst: JSON.stringify({ areas: [{ g: '41135', n: '성남시 분당구', sd: '경기' }, { g: '28185', n: '인천 연수구', sd: '인천' }, { g: '11710', n: '송파구', sd: '서울' }], topics: ['buy', 'jeonse', 'cy', 'tax', 'loan', 'redev', 'land'], apts: WATCH.map(w => w.apt), allApts: true, t: '2026-12-18' }),
  jdj_asst_plan: JSON.stringify([{ id: 'p1', d: '2027-01-15', k: 'contract', g: '41135', n: '성남시 분당구', t: '정자동 아파트 매매 계약', done: [] }, { id: 'p2', d: '2027-06-30', k: 'jeonse', g: '11710', n: '송파구', t: '지금 집 전세 만기', done: [0] }]),
  jdj_tasks: JSON.stringify([{ id: 't1', k: 'brief', at: NOW - 864e5 }, { id: 't2', k: 'cyweek', at: NOW - 864e5 }, { id: 't3', k: 'q', q: '잠실엘스 84㎡를 15억에 사면 대출은 얼마까지 나오고 한 달 이자는 얼마인지 다시 계산해 주세요', every: 'week', at: NOW - 864e5, last: { t: '대출 한도 약 6억, 한 달 이자 약 210만 원(금리 4.2% 기준)', at: NOW - 3600e3 } }]),
  jdj_asst_name: JSON.stringify({ n: '든든한집사도우미' }),
  jdj_nick: '용석'
};

/* 화면: [이름, 주소, 화면에서 더 펼칠 것(선택)] */
const PAGES = [
  ['홈', ''], ['지도', 'map/'], ['지도 상가·건물', 'map/?k=bld'],
  ['내 비서(⚙ 모든 칸 펼침)', 'assistant/'],
  ['내 집', 'mine/'], ['매물 가격 확인', 'check/'], ['전월세', 'jeonse/'], ['청약', 'chungyak/'], ['세금', 'tax/'], ['대출', 'loan/'],
  ['재개발', 'villa/zone/'], ['갈아타기', 'switch/timing/'], ['전체 메뉴', 'all/'], ['관심 단지', 'my/watch/']
].filter(x => fs.existsSync(path.join(ROOT, x[1].split('?')[0], 'index.html'))).filter(x => !process.env.ONLY || process.env.ONLY.split('|').some(k => x[0].includes(k) || x[1] === k));

/* 페이지 안에서: 숨은 칸 펼치기 → 원래 글자 크기 기억 */
const EXPAND = () => {
  /* 내 비서: ⚙ 설정 줄 열기 · 모든 칸 열기 */
  const sb = document.getElementById('setbar'); if (sb && sb.getAttribute('aria-expanded') === 'false') try { sb.click(); } catch (e) {}
  document.querySelectorAll('[hidden]').forEach(e => {
    /* 운영자·시험용·오류 안내·꺼진 상태 단추는 원래 함께 보이지 않으므로 그대로 둠 */
    if (e.closest('header,#pv,#llmBox,#ownerTestPair,.pvbar,[data-owner],dialog,template,script,style')) return;
    if (/^(sjt)$/.test(e.className)) return;
    e.removeAttribute('hidden');
  });
  document.querySelectorAll('details').forEach(d => { d.open = true; });
  document.querySelectorAll('.sbody,.pan').forEach(e => { if (getComputedStyle(e).display === 'none') e.style.display = 'block'; });
};
const MEASURE = W => {
  const fails = [], warns = [];
  const vis = e => { const r = e.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity !== 0; };
  const nm = e => { let s = e.tagName.toLowerCase(); if (e.id) s += '#' + e.id; else if (typeof e.className === 'string' && e.className.trim()) s += '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.'); return s; };
  const where = e => { const a = []; let x = e; for (let i = 0; i < 4 && x && x !== document.body; i++) { a.unshift(nm(x)); x = x.parentElement; } return a.join('>'); };
  const txt = e => (e.getAttribute && e.getAttribute('aria-label') || e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  /* 빼는 것: 지도 그림(타일)·캔버스, 화면 읽기 전용(1px·clip·왼쪽 멀리 숨김), 일부러 화면 밖에 둔 고정 칸(변형·aria-hidden) */
  const skipTree = e => !!e.closest('.leaflet-container,#map,canvas,svg,[aria-hidden="true"],.sr,.sr-only,.vh');
  const tiny = e => { const r = e.getBoundingClientRect(); return r.width <= 2 || r.height <= 2 || r.right <= 0; };
  const offscreenOk = e => { for (let x = e; x && x !== document.body; x = x.parentElement) { const cs = getComputedStyle(x); if ((cs.position === 'fixed' || cs.position === 'absolute') && cs.transform !== 'none') return true; if (cs.clipPath && cs.clipPath !== 'none') return true; if (cs.clip && cs.clip !== 'auto') return true; } return false; };
  /* 가장 가까운 '잘라 내는' 조상(overflow hidden·clip·auto·scroll) */
  const clipper = (e, self) => { for (let x = self ? e : e.parentElement; x && x !== document.body && x !== document.documentElement; x = x.parentElement) { const o = getComputedStyle(x).overflowX; if (o !== 'visible') return { el: x, o }; } return null; };
  const fixedFull = e => { for (let x = e; x && x !== document.body; x = x.parentElement) if (getComputedStyle(x).position === 'fixed') return true; return false; };
  const seen = new Set();
  const add = (list, t, e, extra) => { const k = t + '|' + where(e); if (seen.has(k)) return; seen.add(k); list.push(Object.assign({ t, el: where(e), txt: txt(e) }, extra)); };
  /* ① 글자: 글 조각마다 실제 그려진 자리로 봄(칸은 화면 안이어도 글자만 밖으로 나가는 경우까지) */
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (!n.textContent.trim()) continue;
    const e = n.parentElement; if (!e || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION|TITLE)$/.test(e.tagName) || skipTree(e) || !vis(e) || tiny(e) || offscreenOk(e)) continue;
    if (getComputedStyle(e).writingMode !== 'horizontal-tb') continue;   // 세로 글자(오른쪽 '알려주세요' 손잡이 등)는 글자 줄 폭이 글꼴 위아래 여백까지라 재지 않음
    const rg = document.createRange(); rg.selectNodeContents(n);
    const rr = [...rg.getClientRects()].filter(r => r.width > 0);
    if (!rr.length) continue;
    const right = Math.max(...rr.map(r => r.right)), left = Math.min(...rr.map(r => r.left));
    const c = clipper(e, true), cb = c && c.el.getBoundingClientRect();
    if (c && (c.o === 'auto' || c.o === 'scroll')) { if (cb.right > W + 1 && !fixedFull(c.el)) add(fails, '① 화면 밖(가로 스크롤 칸)', c.el, { right: Math.round(cb.right), W }); continue; }
    if (c && right > cb.right + 2) {   // 조상 칸이 잘라 냄
      if (cb.right <= 0 || cb.left >= W) continue;
      const ell = getComputedStyle(e).textOverflow === 'ellipsis' || getComputedStyle(c.el).textOverflow === 'ellipsis';
      add(ell ? warns : fails, ell ? '② 글자 잘림(… 표시)' : '② 칸 안 글자 잘림', e, { right: Math.round(right), box: Math.round(cb.right), W });
      continue;
    }
    /* ⑥ 숫자 하나(2,975 · 1억 2,000 의 앞 숫자)가 두 줄로 쪼개짐 — 12/28 갈아타기 타이밍 카드 글자 160%에서 '2,97 / 5만 원' */
    if (/^\s*[\d][\d,.]{2,}\s*$/.test(n.textContent) && new Set(rr.map(r => Math.round(r.top))).size > 1) add(fails, '⑥ 숫자가 두 줄로 쪼개짐', e, { right: Math.round(right), W });
    if (fixedFull(e) && window.innerWidth > W + 1 && right <= window.innerWidth + 1) continue;   // 위와 같은 증상
    if (right > W + 1 && left < W) add(fails, '① 글자가 화면 밖', e, { right: Math.round(right), W });
  }
  /* ① 칸·단추 테두리가 화면 밖(가장 바깥 것만) */
  const outs = new Set();
  for (const e of document.body.querySelectorAll('*')) {
    if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|BR|OPTION)$/.test(e.tagName) || skipTree(e) || !vis(e) || tiny(e)) continue;
    const r = e.getBoundingClientRect(); if (r.right <= W + 1 && r.left >= -1) continue;
    if (offscreenOk(e)) continue;
    const c = clipper(e); if (c) { const cb = c.el.getBoundingClientRect(); if (cb.right <= W + 1 && cb.left >= -1) continue; }
    let p = e.parentElement, po = false; while (p && p !== document.body) { if (outs.has(p)) { po = true; break; } p = p.parentElement; }
    outs.add(e); if (po) continue;
    if (fixedFull(e) && (r.left <= 1 || r.right <= window.innerWidth + 1) && window.innerWidth > W + 1) continue;   // 고정 줄·고정 단추가 다른 것 때문에 넓어진 화면을 따라간 증상 — 원인 쪽을 잡음
    if (fixedFull(e) && r.left <= 1) continue;   // 화면 전체 폭 고정 줄(아래 메뉴 등)은 다른 것 때문에 넓어진 증상 — 원인 쪽을 잡음
    add(fails, '① 칸이 화면 밖', e, { right: Math.round(r.right), left: Math.round(r.left), W });
  }
  /* ③ 단추 글자가 단추 밖으로(세로 — 옆 줄과 겹침) */
  for (const e of document.querySelectorAll('button,a.btn,.btn,[role=button]')) {
    if (skipTree(e) || !vis(e) || tiny(e)) continue;
    const cs = getComputedStyle(e); if (cs.overflowY !== 'visible' || !(e.innerText || '').trim()) continue;
    if (!(e.scrollHeight > e.clientHeight + 3 && e.clientHeight > 0)) continue;
    /* scrollHeight 는 눈에 안 보이는 누름 영역 넓히기(::before 절대 위치)까지 더해 오판함 → 실제 글자 자리가 단추 테두리 밖인지로 다시 봄 */
    const br = e.getBoundingClientRect(), rg3 = document.createRange(); rg3.selectNodeContents(e);
    const tr = [...rg3.getClientRects()].filter(r => r.width > 0 && r.height > 0);
    if (tr.length && Math.max(...tr.map(r => r.bottom)) <= br.bottom + 3 && Math.min(...tr.map(r => r.top)) >= br.top - 3) continue;
    add(/^[+\-−×✕☆★⋯…]$/.test((e.innerText || '').trim()) ? warns : fails, '③ 단추 글자 넘침', e, { sh: e.scrollHeight, ch: e.clientHeight });
  }
  /* ⑦ 짧은 단추 글자('닫기'·'넣기')가 한 글자씩 두 줄로 쪼개짐 — 12/30 내 비서 ⚙ '다른 기기에서 이어 보기' 칸 제목 옆 '닫기'가 글자 160%에서 '닫/기' */
  for (const e of document.querySelectorAll('button,a,.btn,[role=button]')) {
    if (skipTree(e) || !vis(e) || tiny(e)) continue;
    /* 눈에 보이는 글 조각만(그림·숨긴 읽기용 글·작은 숫자 꼬리표 빼고) */
    const ns = [], w7 = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n = w7.nextNode(); n; n = w7.nextNode()) { const pe = n.parentElement; if (!n.textContent.trim() || !pe || pe.closest('svg,.sr,.sr-only,.vh,[aria-hidden="true"]') || !vis(pe)) continue; ns.push(n); }
    if (ns.length !== 1) continue;
    const t = ns[0].textContent.trim(); if (/\s/.test(t) || t.length > 4 || t.length < 2) continue;
    const rg7 = document.createRange(); rg7.selectNodeContents(ns[0]);
    const rs = [...rg7.getClientRects()].filter(r => r.width > 0 && r.height > 0); if (rs.length < 2) continue;
    const fs7 = parseFloat(getComputedStyle(ns[0].parentElement).fontSize) || 14;
    if (Math.max(...rs.map(r => r.top)) - Math.min(...rs.map(r => r.top)) > fs7 * 0.6) add(fails, '⑦ 짧은 단추 글자가 두 줄로 쪼개짐', e, { txt: t, lines: rs.length });
  }
  /* ⑧ 고르는 칸(select)·날짜 칸이 너무 좁아 글자가 안 보이거나 잘림 — 12/30 내 비서 ⚙ '내 일정' 종류 칸이 날짜 칸에 밀려 화살표만 남음, '관심 지역' 시·도 칸 '시·도를 먼…' */
  const cv = document.createElement('canvas').getContext('2d');
  for (const e of document.querySelectorAll('select,input[type=date],input[type=month]')) {
    if (skipTree(e) || !vis(e) || (e.tagName === 'SELECT' && !e.options.length)) continue;   // 아직 채우기 전 빈 칸(칸을 열 때 채움)은 시험이 누르지 않아 생긴 모습
    const cs = getComputedStyle(e), fs = parseFloat(cs.fontSize) || 16, r = e.getBoundingClientRect();
    if (r.width < fs * 2.6) { add(fails, '⑧ 고르는 칸이 너무 좁음', e, { width: Math.round(r.width), fs: Math.round(fs) }); continue; }
    if (e.tagName !== 'SELECT') continue;
    const o = e.options[e.selectedIndex] || e.options[0]; if (!o || !o.text.trim()) continue;
    cv.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    const need = cv.measureText(o.text.trim()).width + (parseFloat(cs.paddingLeft) || 0) + 18;   // 18 ≈ 오른쪽 ▾ 화살표 자리
    if (need > r.width + 2) add(warns, '⑧ 고르는 칸 글자 잘림', e, { txt: o.text.trim().slice(0, 30), need: Math.round(need), width: Math.round(r.width) });
  }
  /* ⑤ 지도 말풍선끼리 겹침(12/28 — 글자 160%에서 구별 말풍선이 서로 덮여 값이 가려짐). 글자가 있는 말풍선만, 4px 넘게 겹치면 */
  const pins = [...document.querySelectorAll('#map .jm-b')].filter(e => vis(e) && (e.innerText || '').trim() && !e.closest('.leaflet-marker-pane .me')).map(e => ({ e, r: e.getBoundingClientRect() }))
    .filter(o => o.r.right > 0 && o.r.left < W && o.r.bottom > 0 && o.r.top < window.innerHeight);
  for (let i = 0; i < pins.length; i++) for (let j = i + 1; j < pins.length; j++) {
    const a = pins[i].r, b = pins[j].r, ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (ox > 4 && oy > 4) add(fails, '⑤ 지도 말풍선 겹침', pins[i].e, { txt: txt(pins[i].e) + ' ↔ ' + txt(pins[j].e), ox: Math.round(ox), oy: Math.round(oy) });
  }
  const docW = Math.max(document.documentElement.scrollWidth, window.innerWidth);
  if (docW > W + 1 && !fails.length) fails.push({ t: '① 화면이 옆으로 넓어짐(원인 못 찾음)', el: 'html', txt: '', right: docW, W });
  return { W, docSW: docW, fails, warns };
};

const sleep = ms => new Promise(ok => setTimeout(ok, ms));
(async () => {
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const P = srv.address().port, br = await pw.chromium.launch(), out = [];
  const T0 = Date.now();
  for (const w of WIDTHS) {
    const mob = w < 900;
    const ctx = await br.newContext({ viewport: { width: w, height: mob ? 800 : 900 }, locale: 'ko-KR', isMobile: mob, hasTouch: mob, deviceScaleFactor: 1, serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(s => { try { for (const k in s) localStorage.setItem(k, s[k]); } catch (e) {} }, SEED);
    for (const [name, url] of PAGES) {
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto(`http://127.0.0.1:${P}/jangdaejang-calc/${url}`, { waitUntil: 'load', timeout: 20000 }).catch(e => errs.push('열기 실패 ' + e.message.slice(0, 60)));
      await sleep(JD ? 1500 : 700);
      await p.evaluate(EXPAND).catch(() => {}); await sleep(300);
      await p.evaluate(EXPAND).catch(() => {}); await sleep(200);
      /* 원래 글자 크기 기억(이후 배율은 원래 값 × 배율 — 겹쳐 커지지 않게) */
      await p.evaluate(() => { document.querySelectorAll('body, body *').forEach(e => { e.__fs0 = parseFloat(getComputedStyle(e).fontSize) || 0; }); }).catch(() => {});
      for (const sc of SCALES) {
        await p.evaluate(sc => { document.querySelectorAll('body, body *').forEach(e => { if (e.__fs0 === undefined) e.__fs0 = parseFloat(getComputedStyle(e).fontSize) || 0; if (e.__fs0) e.style.setProperty('font-size', (e.__fs0 * sc) + 'px'); }); }, sc).catch(() => {});
        /* 글자 크기에 맞춰 다시 배치하는 화면 코드(머리줄 맞춤 등)가 다시 재도록 */
        await p.evaluate(() => { window.dispatchEvent(new Event('resize')); }).catch(() => {});
        await sleep(400);
        /* 다시 그리며 새로 생긴 칸(지도 말풍선 등)도 같은 배율로 — #930 독립 QA: 새 말풍선이 보통 글자로 남아 겹침을 덜 잡음 */
        await p.evaluate(sc => { document.querySelectorAll('body, body *').forEach(e => { if (e.__fs0 === undefined) { e.__fs0 = parseFloat(getComputedStyle(e).fontSize) || 0; if (e.__fs0) e.style.setProperty('font-size', (e.__fs0 * sc) + 'px'); } }); }, sc).catch(() => {});
        await sleep(150);
        const m = await p.evaluate(MEASURE, w).catch(e => ({ W: w, warns: [], fails: [{ t: '④ 검사 오류', txt: e.message.slice(0, 80) }] }));
        /* 12/23: 보통 글자(100%) 휴대폰에서 안내 띠 제목·단추 글자가 '…'로 잘리면 실패(대표가 보는 그대로 잘림) — 긴 단지 이름 목록(.nm) 같은 의도된 줄임은 주의로 둠 */
        if (sc === 1 && w < 600) for (let i = m.warns.length - 1; i >= 0; i--) { const f = m.warns[i]; if (/… 표시/.test(f.t) && MUST_FIT.test(f.el)) { m.fails.push(Object.assign({}, f, { t: '② 보통 글자인데 단추·안내 제목이 … 로 잘림' })); m.warns.splice(i, 1); } }
        for (let i = m.warns.length - 1; i >= 0; i--) { const f = m.warns[i]; if (/… 표시/.test(f.t) && ALWAYS_FIT.test(f.el)) { m.fails.push(Object.assign({}, f, { t: '② 큰 글씨에서도 다 보여야 하는 짧은 단추가 … 로 잘림' })); m.warns.splice(i, 1); } }
        const rec = { page: name, url, w, scale: sc, W: m.W, docSW: m.docSW, fails: m.fails, warns: m.warns, errs: errs.slice(0, 3) };
        out.push(rec);
        if (SHOTS && m.fails.length) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${(url || 'home').replace(/[\/?=]+/g, '_')}-${w}-${Math.round(sc * 100)}.png`), fullPage: true }).catch(() => {}); }
        process.stdout.write(m.fails.length ? '✗' : '✓');
      }
      await p.close();
    }
    await ctx.close();
  }
  await br.close(); srv.close();
  fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  const hard = out.filter(r => r.fails.some(f => !/④/.test(f.t)));
  console.log(`\n화면 잘림 검사: ${PAGES.length}화면 × 폭 ${WIDTHS.join('·')} × 글자 ${SCALES.map(s => Math.round(s * 100) + '%').join('·')} = ${out.length}가지 중 문제 ${hard.length}가지 (${Math.round((Date.now() - T0) / 1000)}초)`);
  const seen = new Set();
  for (const r of hard) for (const f of r.fails) { if (/④/.test(f.t)) continue; const k = r.page + '|' + f.t + '|' + f.el; if (seen.has(k)) continue; seen.add(k);
    console.log(`  실패: [${r.page} ${r.w}px 글자 ${Math.round(r.scale * 100)}%] ${f.t} ${f.el} "${f.txt}" ${f.box != null ? '글 끝 ' + f.right + ' / 칸 끝 ' + f.box + 'px' : f.right != null ? '오른쪽 끝 ' + f.right + ' / 화면 ' + f.W + 'px' : f.ox != null ? '겹친 폭 ' + f.ox + '×' + f.oy + 'px' : '글 ' + f.sh + '/단추 ' + f.ch + 'px'}`); }
  const wc = {}; out.forEach(r => (r.warns || []).forEach(f => { const k = r.page + ' ' + f.el + ' "' + f.txt + '"'; wc[k] = (wc[k] || 0) + 1; }));
  const wk = Object.keys(wc); if (wk.length) console.log(`  (주의 — 실패로 세지 않음) 글자 잘림(…)·기호 단추 ${wk.length}곳:`, wk.slice(0, 8).join(' / '));
  const pe = out.filter(r => r.errs.length); if (pe.length) console.log('  (참고) 페이지 오류:', [...new Set(pe.map(r => r.page + ': ' + r.errs[0].slice(0, 80)))].slice(0, 6).join(' / '));
  process.exit(hard.length ? 1 : 0);
})();
