/* 단지 상세(mine/) 위쪽 요약 칩 · 붙어 다니는 칸 이동 탭 · 무료 '계약 전 서류 점검' 카드 · 대출 금리 참고 카드 (대표 2026-12-12 11:03 — 우리 방식으로, 1차)
   - 칩: 준공 연식·세대수(이미 있는 값) · 관리비(K-apt 한 줄) · 주차(세대당) — 자료가 오는 대로 채우고, 없는 칩은 그리지 않음
   - 탭: 요약·시세/실거래·위치/생활·관리비·학군·전세 안전·주변 비교 — 화면에 실제로 있는 칸만 탭으로, 스크롤하면 지금 칸에 밑줄(scroll-spy).
     칸이 늦게 채워져도(관리비·역·학군은 따로 불러옴) 다시 만들어요. 탭은 가로로 밀어 보는 한 줄(360px 휴대폰에서도 넘치지 않게)
   - 서류 점검 카드: 전세 안전 점검·계약 전 서류(무료) 바로 가기 — 금액·주소를 주소창에 넣지 않음
   - 금리 카드: 집예보 저장본 data/fss_loans.json(금융감독원 금융상품한눈에 공시)만 — 은행·상품 이름·광고 없음, 공시는 확정 제안 아님
   window.JDJ_DNAV / node require — 시험 tools/danji-nav-test.js */
(function (root) {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* 탭: [이름, 칸을 찾는 방법(제목 글자 또는 id)] — 위에서부터 */
  const TABS = [['요약', { first: 1 }], ['시세·실거래', { h: /최근 실거래|평형별 시세/ }], ['위치·생활', { h: /지하철역|버스정류장/ }], ['관리비', { id: 'kcSec' }],
    ['학군', { h: /학군/ }], ['전세 안전', { id: 'djSafe' }], ['주변 비교', { h: /같은 동·구와 비교|주변 개발/ }]];
  /** 칸 찾기(순수 — 시험용): panels = [{ id, h(제목 글자), hidden }] → [{ t, i(panels 순번) }] */
  function plan(panels) {
    const out = [];
    TABS.forEach(([t, q]) => {
      const i = panels.findIndex((p, k) => !p.hidden && (q.first ? k === 0 : q.id ? p.id === q.id : q.h.test(p.h || '')));
      if (i >= 0 && !out.some(x => x.i === i)) out.push({ t, i });
    });
    return out.sort((a, b) => a.i - b.i);
  }
  /** 칩(순수): o = { age, hh, kc, park } → [{k, v}] — 있는 것만 */
  function chips(o) {
    o = o || {};
    return [o.age ? { k: '연식', v: o.age } : null, o.hh ? { k: '세대', v: o.hh } : null, o.kc ? { k: '관리비', v: o.kc } : null, o.park ? { k: '주차', v: o.park } : null].filter(Boolean);
  }
  const chipsHtml = o => chips(o).map(c => `<span class="dn-chip"><small>${esc(c.k)}</small>${esc(c.v)}</span>`).join('');
  /* 주차: fac pk = [총 주차대수, 지하, 세대수, 세대당] → '세대당 1.2대' */
  const parkText = pk => Array.isArray(pk) && pk[3] != null && isFinite(pk[3]) && pk[3] > 0 ? `세대당 ${Math.round(pk[3] * 10) / 10}대` : '';
  /** 무료 서류 점검 카드 */
  function safeCard(base) {
    base = base || '../';
    return `<div class="panel dn-safe" id="djSafe"><h2>전세·매매 계약 전 안전 점검<small>무료 · 이 기기에서만 계산해요</small></h2>
      <p class="basis" style="margin:4px 0 10px">보증금이 위험하지 않은지(전세가율·보증 가입 기준), 계약 전에 떼어 볼 서류(신탁원부·전입세대확인서·확정일자 부여현황·납세증명서·중개대상물 확인·설명서)와 떼는 곳을 한 번에 봐요.</p>
      <div class="dn-acts"><a class="btn primary" href="${esc(base)}jeonse/safety/" data-track="danji_to_jsafe">전세 안전 점검하기 ›</a><a class="btn" href="${esc(base)}jeonse/checklist/" data-track="danji_to_checklist">계약 전 체크리스트 ›</a></div></div>`;
  }
  /* 금리 요약(fss-rate-hint.js part 와 같은 규칙) */
  function ratePart(F) {
    const p = F && F.mortgage, sm = p && p.sum, by = sm && sm.by_type;
    if (!by || typeof by !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(String(F.collected || ''))) return null;
    const ts = ['고정', '혼합', '변동'].filter(t => by[t] && isFinite(+by[t].min) && isFinite(+by[t].max));
    if (!ts.length) return null;
    const avs = ts.map(t => by[t].avg).filter(v => v != null && isFinite(+v)).map(Number);
    return { lo: Math.min.apply(null, ts.map(t => +by[t].min)), hi: Math.max.apply(null, ts.map(t => +by[t].max)), avg: avs.length ? Math.round(avs.reduce((a, b) => a + b, 0) / avs.length * 100) / 100 : null,
      at: F.collected, month: String(F.month || '') };
  }
  /** 대출 금리 참고 카드(자료 없으면 '') */
  function rateCard(F, base) {
    const P = ratePart(F); if (!P) return '';
    base = base || '../';
    const mon = P.month.length === 6 ? ` (${P.month.slice(0, 4)}년 ${+P.month.slice(4, 6)}월 공시)` : '';
    return `<div class="panel dn-rate" id="djRate"><h2>대출 금리 참고<small>금융감독원 금융상품한눈에 공시 기준, ${esc(P.at)}${esc(mon)}</small></h2>
      <p style="margin:6px 0 0;font-size:19px;font-weight:800">은행 주택담보대출 연 ${P.lo}~${P.hi}%${P.avg != null ? ` · 평균 ${P.avg}%` : ''}</p>
      <p class="basis" style="margin-top:2px">공시 금리는 은행이 알린 범위라 확정 제안이 아니에요. 실제 금리는 신용·소득·담보·우대 조건에 따라 달라져요.</p>
      <div class="dn-acts"><a class="btn" href="${esc(base)}loan/" data-track="danji_to_loan">내 대출 한도·이자 계산 ›</a><a class="btn" href="${esc(base)}loan/refi/" data-track="danji_to_refi">갈아타기 손익 ›</a></div></div>`;
  }
  const CSS = '.dn-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 2px}.dn-chip{display:inline-flex;align-items:baseline;gap:4px;font-size:13.5px;font-weight:700;background:#F2F4F6;border-radius:999px;padding:4px 10px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dn-chip small{font-size:12px;font-weight:600;color:#6B7684}'
    + '.dn-tabs{position:sticky;top:0;z-index:20;background:#fff;border-bottom:1px solid #E5E8EB;margin:0 0 10px;padding:0 2px;display:flex;gap:2px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;width:100%;max-width:100%;min-width:0;box-sizing:border-box;contain:inline-size}.dn-tabs::-webkit-scrollbar{display:none}'
    + '.dn-tabs a{flex:none;display:inline-flex;align-items:center;min-height:44px;padding:0 11px;font-size:14.5px;font-weight:700;color:#6B7684;text-decoration:none;border-bottom:2px solid transparent;white-space:nowrap}.dn-tabs a.on{color:#191F28;border-bottom-color:#191F28}'
    + '.dn-acts{display:flex;flex-wrap:wrap;gap:8px}.dn-acts .btn{min-height:44px}';
  function css() { if (typeof document === 'undefined' || document.getElementById('dnCss')) return; const x = document.createElement('style'); x.id = 'dnCss'; x.textContent = CSS; document.head.appendChild(x); }
  /** 탭 달기 — res(결과 칸) 안의 .panel·section 을 읽어 맨 위에 sticky 탭. 칸이 바뀌면 다시 */
  function mount(res) {
    if (!res || typeof document === 'undefined') return;
    css();
    let tm = 0, io = null;
    const build = () => {
      const els = Array.from(res.querySelectorAll(':scope > .panel, :scope > section.panel, :scope > div.panel, :scope > section[id]')).filter(e => !e.classList.contains('dn-tabs'));
      const P = plan(els.map(e => ({ id: e.id || '', h: ((e.querySelector('h2') || {}).textContent || ''), hidden: !!e.hidden })));
      let bar = res.querySelector(':scope > .dn-tabs');
      if (P.length < 3) { if (bar) bar.remove(); return; }
      /* 화면 맨 위 머리줄(header.top)이 붙어 있으면 그 바로 아래에 붙임 */
      const hd = document.querySelector('header.top'), top = hd && root.getComputedStyle && /sticky|fixed/.test(root.getComputedStyle(hd).position) ? hd.offsetHeight : 0;
      P.forEach((x, k) => { const e = els[x.i]; if (!e.id) e.id = 'dn' + k; e.style.scrollMarginTop = (top + 52) + 'px'; });
      const h = P.map((x, k) => `<a href="#${esc(els[x.i].id)}" data-dn="${esc(els[x.i].id)}"${k === 0 ? ' class="on"' : ''}>${esc(x.t)}</a>`).join('');
      if (!bar) { bar = document.createElement('nav'); bar.className = 'dn-tabs'; bar.setAttribute('aria-label', '단지 정보 바로 가기'); const first = els[P[0].i]; res.insertBefore(bar, first.nextSibling); }
      bar.style.top = top + 'px';
      if (bar.getAttribute('data-sig') === h) return;
      bar.setAttribute('data-sig', h); bar.innerHTML = h;
      if (io) io.disconnect();
      if (root.IntersectionObserver) {
        io = new IntersectionObserver(ents => { ents.forEach(en => { if (!en.isIntersecting) return; bar.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.getAttribute('data-dn') === en.target.id)); const on = bar.querySelector('a.on'); if (on && on.scrollIntoView && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = on.offsetLeft - 24; }); }, { rootMargin: `-${top + 56}px 0px -60% 0px` });
        P.forEach(x => io.observe(els[x.i]));
      }
    };
    build();
    if (root.MutationObserver && !res.__dnObs) { res.__dnObs = new MutationObserver(() => { clearTimeout(tm); tm = setTimeout(build, 250); }); res.__dnObs.observe(res, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); }
    return build;
  }
  const API = { TABS, plan, chips, chipsHtml, parkText, safeCard, ratePart, rateCard, mount, css, CSS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_DNAV = API;
})(typeof window !== 'undefined' ? window : globalThis);
