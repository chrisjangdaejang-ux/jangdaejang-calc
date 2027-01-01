/* 고객이 볼 수 없는 내용 재기(2027-01-01) — 실제 화면 시험(ui.js)과 tools/ai-ui-fit-test.js·ai-fit-scenes-test.js 가 함께 씀.
   왜: 예전에는 '오른쪽 끝이 화면 폭을 넘는 요소 수'를 셌어요. 답 표는 상자 안에서 옆으로 밀어 보게 만든 것이라 표 칸이 모두 '넘침'으로 세어져 205턴 중 145턴이 불합격이었고,
   거꾸로 상자에 가려 잘린 글자는 못 잡았어요.
   원리는 하나 — 글자 줄·단추·입력칸·그림마다 바깥 상자를 하나씩 올라가며 **가로·세로 두 방향을 같은 함수로** '고객이 밀거나 펼쳐서 볼 수 있는가'를 따져요(1/2 ChatGPT #1033: 세로 잘림을 안 재던 것).
     · 밀 수 있는 상자(auto·scroll, 휴대폰이면 손가락 밀기가 막히지 않은 것) → 끝까지 밀었을 때 보이면 통과, 그다음은 그 상자 자체가 보이는지로 이어서 봄
     · 못 미는 상자(hidden·clip) 밖 → 잘림. 단 그 상자를 가리키는 펼치기 단추를 눌러 실제로 펼쳐지면 접힌 칸이라 통과
     · 마지막은 화면: 세로는 페이지를 밀어 볼 수 있으면 통과, 가로는 화면 폭 안이어야 함(이 화면은 html·body 가 overflow-x:clip)
   안 재는 것: 다른 요소가 위에 겹쳐 가리는 것.
   돌려주는 것: { cut: [{ why, t, el }], n: 살펴본 개수, slide: 밀어야 다 보이는 상자 수 } — n 이 0 이면 잰 것이 없다는 뜻이라 통과로 보지 않음(ui.js) */
'use strict';
function measure(vw) {
  const EPS = 1.5, VH = window.innerHeight, TOUCH = navigator.maxTouchPoints > 0, cut = [], slides = new Set(), root = document.documentElement; let n = 0;
  const CS = new Map(), cs = el => { let c = CS.get(el); if (!c) { c = getComputedStyle(el); CS.set(el, c); } return c; };
  const name = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : '');
  /* 눈으로 볼 사람에게 일부러 안 보이는 것: 숨김·투명·접힌 details · 읽어 주기 전용(1px 로 자른 글 · left:-9999px 이름표) */
  const shown = el => {
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) return false;
    for (let a = el; a && a !== document.body; a = a.parentElement) { const c = cs(a), r = a.getBoundingClientRect(); if (c.position === 'absolute' && (parseFloat(c.left) <= -5000 || (/hidden|clip/.test(c.overflowX) && r.width <= 2 && r.height <= 2))) return false; if (a.getAttribute('aria-hidden') === 'true' && c.position === 'fixed') return false; }
    return true;
  };
  /* 두 방향 정의 — 아래 규칙은 이 표만 보고 똑같이 움직임 */
  const AX = { x: { a: 'left', b: 'right', ov: 'overflowX', cl: 'clientLeft', cs: 'clientWidth', ss: 'scrollWidth', pos: 'scrollLeft', off: 'offsetWidth', sz: 'width', pan: /pan-x|pan-left|pan-right/ },
    y: { a: 'top', b: 'bottom', ov: 'overflowY', cl: 'clientTop', cs: 'clientHeight', ss: 'scrollHeight', pos: 'scrollTop', off: 'offsetHeight', sz: 'height', pan: /pan-y|pan-up|pan-down/ } };
  const allow = (c, k) => c.touchAction === 'auto' || c.touchAction === 'manipulation' || AX[k].pan.test(c.touchAction);
  /* 손가락으로 미는 것: 닿는 곳부터 그 상자까지 모두 그 방향 밀기를 허락해야 함(표·칸에 걸린 제한도). 지금 상자 안에 보여서 실제로 닿을 수 있는 넓이의 1/4 넘게 허락하면 밀 수 있다고 봄(가려진 칸은 세지 않음) */
  const PAN = new Map(), canPan = (box, k) => {
    if (!TOUCH) return true; const key = PAN.get(box) || PAN.set(box, {}).get(box); if (key[k] !== undefined) return key[k];
    let all = 0, yes = 0; const V = box.getBoundingClientRect(), leaf = Array.from(box.querySelectorAll('*')).filter(e => !e.firstElementChild);
    for (const e of leaf.length ? leaf : [box]) { const r = e.getBoundingClientRect(), s = Math.max(0, Math.min(r.right, V.right) - Math.max(r.left, V.left)) * Math.max(0, Math.min(r.bottom, V.bottom) - Math.max(r.top, V.top)); if (!s) continue; all += s; let p = true; for (let a = e; a; a = a.parentElement) { if (!allow(cs(a), k)) { p = false; break; } if (a === box) break; } if (p) yes += s; }
    return (key[k] = allow(cs(box), k) && (!all || yes / all > 0.25));
  };
  /* 접힌 칸: 이 상자를 펼치는 단추가 있을 때만 — 이 상자를 가리키는(aria-controls) 접힘 단추(aria-expanded=false)를 **실제로 눌러** 상자가 커지고 안 잘리는지 보고 되돌림(1/2 ChatGPT #1033).
     글자가 '더 보기'이거나 옆에 있다는 것만으로는 안 됨(다른 칸 단추·눌러도 안 펼쳐지는 단추). details 는 브라우저가 접으므로 여기까지 오지 않음.
     보내기(submit)·링크는 누르지 않음. 가리킴 표시가 없는 펼치기는 확인할 수 없어 '잘림'으로 둠 — 화면 쪽에 aria-controls 를 붙이면 됨 */
  const FOLD = new Map(), folded = box => {
    if (FOLD.has(box)) return FOLD.get(box); let ok = false;
    const e = box.id && Array.from(document.querySelectorAll('button[aria-controls][aria-expanded="false"],[role=button][aria-controls][aria-expanded="false"]')).find(e => e.getAttribute('aria-controls').split(/\s+/).indexOf(box.id) >= 0 && !box.contains(e) && !e.disabled && e.tagName !== 'A' && !(e.form && e.type === 'submit') && shown(e) && e.getBoundingClientRect().height > 2);
    if (e) { const st = document.createElement('style'); st.textContent = '*{transition:none!important;animation:none!important}'; document.head.appendChild(st); const h0 = box.clientHeight, w0 = box.clientWidth;
      try { e.click(); ok = (box.clientHeight > h0 + 1 || box.clientWidth > w0 + 1) && ((box.scrollHeight <= box.clientHeight + 2 && box.scrollWidth <= box.clientWidth + 2) || /auto|scroll/.test(getComputedStyle(box).overflowY)); if (e.getAttribute('aria-expanded') === 'true') e.click(); } catch (x) { ok = false; } st.remove(); CS.clear(); }
    FOLD.set(box, ok); return ok;
  };
  /* k 방향으로 볼 수 있나. slack = 가려져도 되는 길이(세로 글자 줄은 글꼴 상자가 줄 높이보다 커서 조금 삐져나옴) */
  const axis = (el, r0, isText, k) => {
    const A = AX[k], len = r0[A.b] - r0[A.a], slack = k === 'x' ? EPS : Math.max(EPS, len * (isText ? 0.3 : 0.2)); let r = { a: r0[A.a], b: r0[A.b] }, pos = isText ? 'static' : cs(el).position, s = slack;
    for (let a = isText ? el : el.parentElement; a && a !== document.body && a !== root; a = a.parentElement) {
      if (pos === 'fixed') break;
      const c = cs(a);
      if (pos === 'absolute' && c.position === 'static' && c.transform === 'none') continue;   // 절대 위치 요소는 기준 상자 밖의 상자에는 잘리지 않음
      if (c.display !== 'inline' && c.display !== 'contents' && c[A.ov] !== 'visible') {
        const b = a.getBoundingClientRect(), z = a[A.off] ? b[A.sz] / a[A.off] : 1, L = b[A.a] + a[A.cl] * z, R = L + a[A.cs] * z, max = (a[A.ss] - a[A.cs]) * z, x = a[A.pos] * z, out = r.b > R + s || r.a < L - s;   // z: 확대 배율(PC 대화창은 zoom 1.125)
        if (out) {
          if (/auto|scroll/.test(c[A.ov]) && max > 1 && R - L > 8 && canPan(a, k)) {
            if (r.b - (max - x) > R + s || r.a + x < L - s) return { why: '밀어도 안 보임', by: a };
            slides.add(a); r = { a: L, b: R }; s = EPS + (k === 'y' ? (R - L) * 0.2 : 0);
          } else if (folded(a)) return null;
          else return { why: c.textOverflow === 'ellipsis' || (c.webkitLineClamp && c.webkitLineClamp !== 'none') ? '말줄임(…)' : k === 'x' ? '상자에 잘림' : '상자에 잘림(위아래)', by: a };
        }
      }
      pos = c.position;
    }
    if (k === 'x') return r.b > vw + s || r.a < -s ? { why: '화면 밖', by: null } : null;
    /* 세로 화면: 고정된 것은 지금 화면 안에, 나머지는 페이지를 밀어 닿는 범위 안에 */
    const ro = cs(root).overflowY, bo = cs(document.body).overflowY, lock = pos === 'fixed' || /hidden|clip/.test(ro) || (ro === 'visible' && /hidden|clip/.test(bo)), sy = window.scrollY, far = lock ? 0 : Math.max(0, root.scrollHeight - VH - sy);
    return r.b - far > VH + s || r.a + (lock ? 0 : sy) < -s ? { why: '화면 밖(위아래)', by: null } : null;
  };
  const add = (el, rs, t, isText) => { n++; for (const r of rs) for (const k of ['x', 'y']) { const z = axis(el, r, isText, k); if (z) { if (cut.length < 200) cut.push({ why: z.why, t: String(t || '').replace(/\s+/g, ' ').trim().slice(0, 40), el: name(el) + (z.by ? ' ⊂ ' + name(z.by) : '') }); return; } } };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), rg = document.createRange(), OK = new Map();
  for (let x = w.nextNode(); x; x = w.nextNode()) {
    const p = x.parentElement; if (!p || !x.nodeValue.trim() || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION|TITLE|TEXTAREA)$/.test(p.tagName) || p.closest('svg') || (p.tagName === 'DETAILS' && !p.open)) continue;   // 접힌 details 바로 아래 글(태그로 안 감싼 것)은 부모가 보여도 안 보이는 글
    if (!OK.has(p)) OK.set(p, shown(p)); if (!OK.get(p)) continue;
    rg.selectNodeContents(x); const rs = Array.from(rg.getClientRects()).filter(r => r.width > 1 && r.height > 1); if (rs.length) add(p, rs, x.nodeValue, true);   // 줄마다 따로(셋째 줄만 잘려도 잡음)
  }
  document.querySelectorAll('button,a[href],input,select,textarea,img,canvas,svg').forEach(el => { const r = el.getBoundingClientRect(); if (r.width > 2 && r.height > 2 && shown(el)) add(el, [r], el.innerText || el.getAttribute('aria-label') || el.alt || '', false); });
  return { cut, n, slide: slides.size, sw: root.scrollWidth };
}
/** 불합격 사유(없으면 '') — 잰 것이 없으면 통과가 아니라 '확인 못 함' */
function verdict(f) { return !f || !Array.isArray(f.cut) || !(f.n > 0) ? '화면 넘침 확인 못 함' : f.cut.length ? '볼 수 없는 내용' : ''; }
/* 화면 안 도우미 둘(서로 독립 — 따로 시험함)
   __aiAns(보내기 전 질문 수, 질문): 방금 보낸 질문의 답 말풍선만. 예전에는 '보내기 전 말풍선 수' 뒤의 것을 모두 답으로 봐서 늦게 온 소식 카드가 답으로 저장됐어요(첫 질문 108개 중 43개)
   __aiNews(보내기 전 질문 수, 질문): 아침 원고·소식이 놓인 자리 { between: 질문과 마지막 답 사이(고객 화면 오류), after: 답 뒤(정상) } */
function helper() {
  const NEWS = '.om,.mr,.nb', under = (meBefore, q) => {
    const all = Array.from(document.querySelectorAll('#chat .gb')), me = all.filter(x => x.classList.contains('me')), last = me[me.length - 1];
    if (!last || me.length <= meBefore || (q && last.innerText.replace(/\s+/g, '').indexOf(String(q).replace(/\s+/g, '').slice(0, 8)) < 0)) return [];
    return all.slice(all.indexOf(last) + 1).filter(x => x.classList.contains('bot') && !x.parentElement.closest('.gb'));
  };
  window.__aiAns = (meBefore, q) => under(meBefore, q).filter(x => !x.matches(NEWS));
  window.__aiNews = (meBefore, q) => { const L = under(meBefore, q), e = L.map(x => !x.matches(NEWS)).lastIndexOf(true), c = (x, i) => x.matches(NEWS) && i < e; return { between: L.filter(c).length, after: e < 0 ? 0 : L.slice(e + 1).length }; };
}
module.exports = { measure, verdict, helper };
