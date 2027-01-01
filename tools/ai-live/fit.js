/* 고객이 볼 수 없는 내용 재기(2027-01-01) — 실제 화면 시험(ui.js)과 tools/ai-ui-fit-test.js 가 함께 씀.
   왜: 예전에는 '오른쪽 끝이 화면 폭을 넘는 요소 수'를 셌어요. 답 표는 상자 안에서 옆으로 밀어 보게 만든 것이라(#chat .hy-tw)
   표 칸이 모두 '넘침'으로 세어져 205턴 중 145턴이 불합격이었고, 거꾸로 상자에 가려 잘린 글자(overflow hidden)는 못 잡았어요.
   무엇을: 글자 한 줄·단추·입력칸·그림마다, 바깥 상자를 하나씩 올라가며 '밀어서라도 볼 수 있는가'를 따져요.
     · 밀 수 있는 상자(auto·scroll) → 끝까지 밀었을 때 다 보이면 통과, 그 상자 자체가 화면 밖이면 실패
     · 못 미는 상자(hidden·clip) 밖 → 잘림  · 마지막으로 화면(폭) 밖 → 화면 밖(이 화면은 html·body 가 overflow-x:clip 이라 밀어서 볼 수 없음)
   돌려주는 것: { cut: [{ why, t, el }], n: 살펴본 개수, slide: 밀어야 다 보이는 상자 수 } — n 이 0 이면 잰 것이 없다는 뜻이라 통과로 보지 않음(ui.js) */
'use strict';
function measure(vw) {
  const EPS = 1.5, cut = [], slides = new Set(); let n = 0;
  const CS = new Map(), cs = el => { let c = CS.get(el); if (!c) { c = getComputedStyle(el); CS.set(el, c); } return c; };
  const name = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : '');
  /* 눈으로 볼 사람에게 일부러 안 보이는 것: 숨김·투명·읽어 주기 전용(1px 로 자른 글 · left:-9999px 이름표) */
  const shown = el => {
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) return false;
    for (let a = el; a && a !== document.body; a = a.parentElement) { const c = cs(a), r = a.getBoundingClientRect(); if (c.position === 'absolute' && parseFloat(c.left) <= -5000) return false; if (c.position === 'absolute' && /hidden|clip/.test(c.overflowX) && r.width <= 2 && r.height <= 2) return false; if (a.getAttribute('aria-hidden') === 'true' && c.position === 'fixed') return false; }
    return true;
  };
  const reach = (el, r0, isText) => {
    let r = { left: r0.left, right: r0.right }, pos = isText ? 'static' : cs(el).position;
    for (let a = isText ? el : el.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
      if (pos === 'fixed') break;
      const c = cs(a);
      if (pos === 'absolute' && c.position === 'static' && c.transform === 'none') continue;   // 절대 위치 요소는 기준 상자 밖의 상자에는 잘리지 않음
      if (c.display !== 'inline' && c.display !== 'contents' && c.overflowX !== 'visible') {
        const b = a.getBoundingClientRect(), z = a.offsetWidth ? b.width / a.offsetWidth : 1, L = b.left + a.clientLeft * z, R = L + a.clientWidth * z, max = (a.scrollWidth - a.clientWidth) * z, x = a.scrollLeft * z;   // z: 확대 배율(PC 대화창은 zoom 1.125 — 상자 폭과 글자 자리의 단위가 다름)
        const can = /auto|scroll/.test(c.overflowX) && max > 1 && (c.touchAction === 'auto' || /pan-x|manipulation/.test(c.touchAction));
        if (can) {
          if (r.right - (max - x) > R + EPS || r.left + x < L - EPS) return { why: '밀어도 안 보임', by: a };
          if (r.right > R + EPS || r.left < L - EPS) { slides.add(a); r = { left: L, right: R }; }
        } else if (r.right > R + EPS || r.left < L - EPS) return { why: c.textOverflow === 'ellipsis' ? '말줄임(…)' : '상자에 잘림', by: a };
      }
      pos = c.position;
    }
    return r.right > vw + EPS || r.left < -EPS ? { why: '화면 밖', by: null } : null;
  };
  const add = (el, r, t, isText) => { n++; const z = reach(el, r, isText); if (z && cut.length < 200) cut.push({ why: z.why, t: String(t || '').replace(/\s+/g, ' ').trim().slice(0, 40), el: name(el) + (z.by ? ' ⊂ ' + name(z.by) : '') }); };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), rg = document.createRange(), OK = new Map();
  for (let x = w.nextNode(); x; x = w.nextNode()) {
    const p = x.parentElement; if (!p || !x.nodeValue.trim() || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION|TITLE|TEXTAREA)$/.test(p.tagName) || p.closest('svg')) continue;
    if (!OK.has(p)) OK.set(p, shown(p)); if (!OK.get(p)) continue;
    rg.selectNodeContents(x); const rs = Array.from(rg.getClientRects()).filter(r => r.width > 1 && r.height > 1); if (!rs.length) continue;
    add(p, { left: Math.min(...rs.map(r => r.left)), right: Math.max(...rs.map(r => r.right)) }, x.nodeValue, true);
  }
  document.querySelectorAll('button,a[href],input,select,textarea,img,canvas,svg').forEach(el => { const r = el.getBoundingClientRect(); if (r.width > 2 && r.height > 2 && shown(el)) add(el, r, el.innerText || el.getAttribute('aria-label') || el.alt || '', false); });
  return { cut, n, slide: slides.size, sw: document.documentElement.scrollWidth };
}
/** 불합격 사유(없으면 '') — 잰 것이 없으면 통과가 아니라 '확인 못 함' */
function verdict(f) { return !f || !Array.isArray(f.cut) || !(f.n > 0) ? '화면 넘침 확인 못 함' : f.cut.length ? '볼 수 없는 내용' : ''; }
/* 보낸 질문에 대한 답 말풍선만(1/1): 예전에는 '보내기 전 말풍선 수' 뒤의 것을 모두 답으로 봐서, 질문 뒤에 늦게 온 소식 카드가 답으로 저장됐어요(첫 질문 108개 중 43개).
   → 마지막 내 질문 아래의 비서 말풍선 가운데 아침 원고(.om)·소식 묶음(.mr)·소식 카드(.nb)를 뺀 것. late = 질문 아래에 끼어든 소식 수(고객 화면 오류) */
function helper() {
  window.__aiAns = (meBefore, q) => {
    const all = Array.from(document.querySelectorAll('#chat .gb')), me = all.filter(x => x.classList.contains('me')), last = me[me.length - 1];
    if (!last || me.length <= meBefore || (q && last.innerText.replace(/\s+/g, '').indexOf(String(q).replace(/\s+/g, '').slice(0, 8)) < 0)) return { a: [], late: 0 };
    const after = all.slice(all.indexOf(last) + 1).filter(x => x.classList.contains('bot') && !x.parentElement.closest('.gb')), news = x => x.matches('.om,.mr,.nb');
    return { a: after.filter(x => !news(x)), late: after.filter(news).length };
  };
}
module.exports = { measure, verdict, helper };
