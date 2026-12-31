/* 화면 잘림·가로 넘침 측정 함수(브라우저 안에서 실행) — screen-fit-test.js(첫 화면)와 page-sweep/fit.js(계산 결과 화면·큰 글씨)가 함께 써요. */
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

module.exports = { EXPAND, MEASURE };
