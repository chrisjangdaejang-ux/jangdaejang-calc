/* 미래예측 준비 현황 카드 — 대표 결정 2026-12-02: 1차 출시(무료 기능)는 미래예측 없이, 다만 '검증 중'임을 잘 보이게.
   원칙: 검증을 통과한 것만 공개. 날짜 약속·'오른다'·'보장' 같은 표현을 쓰지 않음(표시광고 — 변호사 질문지 1장 3번).
   단계 상태(done/now/next)는 아래 STAGES 한곳에서만 바꿈. 화면: <section data-fc-soon></section>, 청약은 data-fc-soon="cy".
   data-fc-soon="short"(미래가치 모음 화면, #49 ⑥): 제목·안내·단계 개수(공개 중 2 · 검증 중 2 · 준비 중 1)는 늘 보이고, 단계 설명 목록만 '단계별로 보기'로 접음 — 아래 화면 문이 첫 화면에 보이게.
   브라우저 window.JDJ_FCSOON, node require 둘 다(시험: node tools/fc-soon-test.js). */
(function (root) {
  'use strict';
  const STAGES = [
    { s: 'done', t: '시세 추정과 그 오차 공개', d: '추정값이 실제 거래와 얼마나 달랐는지 매달 공개해요', href: '#accl' },
    { s: 'done', t: '과거 자료로 다시 계산한 적중 기록 공개', d: '매달 그때까지 나온 자료로만 점수를 다시 매겨 본 결과예요. 당시 실제로 발표한 예측이 아니며, 틀린 것까지 그대로 보여 드려요', href: 'track/', fv: 1 },   // fv: 미래가치 공개(config FUTURE_ENABLED) 때만 — 1차 출시엔 적중 기록 화면이 '2차 출시 때 열려요'(assets/fv-page.js)
    { s: 'now', t: '집값 요인 다시 검증', d: '그때 알 수 없던 정보가 섞이지 않았는지, 사라진 사업이 빠지지 않았는지 처음부터 다시 따져요', href: 'factors/' },
    { s: 'now', t: '청약 예상 커트라인 적중률 검증', d: '과거 공고마다 그 전 자료만으로 범위를 다시 내고 실제 당첨 가점과 견줘요', href: 'chungyak/' },
    { s: 'next', t: '단지별 미래가치 예측', d: '두 AI가 따로 계산해 같은 결과가 나오고, 미리 정한 기준을 넘을 때만 공개해요' }
  ];
  const MARK = { done: '공개 중', now: '검증 중', next: '준비 중' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  /** 미래가치가 꺼진 화면(브라우저 config.js JDJ_FV_ON() false)에서는 fv 단계를 뺌 — node 시험(JDJ_FV_ON 없음)은 전부 */
  function stages() { let off = false; try { const W = typeof globalThis !== 'undefined' ? globalThis : root; off = typeof W.JDJ_FV_ON === 'function' ? !W.JDJ_FV_ON() : !!W.JDJ_FV_PAGE_OFF; } catch (e) {} return off ? STAGES.filter(x => !x.fv) : STAGES; }
  function html(mode, base) {
    base = base || '';
    const cy = mode === 'cy';
    const head = cy
      ? '<b>청약 예상 커트라인, 맞았는지 검증하고 있어요</b><p>지금 범위는 같은 지역·면적대의 과거 당첨 가점으로 만든 참고값이에요. 과거 공고로 적중률을 재고 있고, 결과가 나오면 이 화면에 함께 보여 드릴게요.</p>'
      : '<b>집예보의 미래예측, 지금 검증하고 있어요</b><p>단지별 미래가치 예측은 과거 자료로 검증을 통과한 것만 공개해요. 그동안 시세·세금·대출·전세 안전·청약은 지금 바로 무료로 쓸 수 있어요.</p>';
    const short = mode === 'short';
    const SG = stages();
    const list = cy ? '' : '<ol class="fcs-l">' + SG.map(x => {
      const inner = `<span class="fcs-m ${x.s}">${MARK[x.s]}</span><span class="fcs-t"><b>${esc(x.t)}</b><small>${esc(x.d)}</small></span>`;
      return `<li>${x.href ? `<a href="${esc(base + x.href)}" data-track="fcsoon_${esc(x.href.replace(/\W/g, '') || 'x')}">${inner}</a>` : `<div>${inner}</div>`}</li>`;
    }).join('') + '</ol>';
    if (short && list) {
      const n = k => SG.filter(x => x.s === k).length;
      const cnt = ['done', 'now', 'next'].filter(n).map(k => `<span class="fcs-m ${k}">${MARK[k]} ${n(k)}</span>`).join('');
      return `<div class="fcs-h"><span class="fcs-e">미래예측 준비 현황</span>${head}</div><div class="fcs-c" aria-label="단계 개수">${cnt}</div><details class="fcs-d"><summary>단계별로 보기 (${SG.length})</summary>${list}</details>`;
    }
    return `<div class="fcs-h"><span class="fcs-e">미래예측 준비 현황</span>${head}</div>${list}`;
  }

  const CSS = '.fcs{margin:0 0 16px;padding:16px 18px;border-radius:18px;background:#fff;border:1.5px solid #c9d8f5}'
    + '.fcs-e{display:inline-block;font-size:12.5px;font-weight:800;color:#1f5fd6;background:#eaf1ff;border-radius:999px;padding:3px 10px;margin-bottom:6px}'
    + '.fcs-h b{display:block;font-size:17px;line-height:1.4}.fcs-h p{margin:4px 0 0;font-size:14.5px;line-height:1.6;color:var(--sub,#555)}'
    + '.fcs-l{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:6px}'
    + '.fcs-l a,.fcs-l div{display:flex;gap:10px;align-items:flex-start;padding:8px 4px;min-height:44px;text-decoration:none;color:inherit;border-top:1px solid var(--line,#eee)}'
    + '.fcs-m{flex:none;font-size:12px;font-weight:800;border-radius:6px;padding:2px 7px;margin-top:2px}'
    + '.fcs-m.done{background:#e7f6ec;color:#17803d}.fcs-m.now{background:#fff3dc;color:#9a5b00}.fcs-m.next{background:#eef0f3;color:#555}'
    + '.fcs-t b{display:block;font-size:14.5px}.fcs-t small{display:block;font-size:13px;color:var(--sub2,#777);line-height:1.5}'
    + '.fcs-c{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0}.fcs-c .fcs-m{margin:0;font-size:12.5px;padding:3px 8px}'
    + '.fcs-d summary{display:flex;align-items:center;min-height:44px;margin-top:6px;font-size:14.5px;font-weight:700;color:var(--blue,#087F60);cursor:pointer;list-style:none}'
    + '.fcs-d summary::-webkit-details-marker{display:none}.fcs-d summary::after{content:"";width:8px;height:8px;margin-left:8px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg) translateY(-2px);transition:transform .15s}'
    + '.fcs-d[open] summary::after{transform:rotate(-135deg) translateY(-2px)}.fcs-d summary:focus-visible{outline:3px solid var(--blue,#087F60);outline-offset:2px;border-radius:8px}.fcs-d .fcs-l{margin-top:4px}';
  // 다크 모드 배경만 어둡게 바꾸던 줄 삭제(engine #204 ChatGPT 지적): 사이트 전체가 밝은 화면이라 글자는 검정 그대로 → 어두운 칸에 검은 글씨가 됐음

  function mount(doc) {
    doc = doc || (typeof document !== 'undefined' ? document : null);
    if (!doc) return 0;
    const els = doc.querySelectorAll('[data-fc-soon]');
    if (!els.length) return 0;
    if (!doc.getElementById('fcsCss')) { const st = doc.createElement('style'); st.id = 'fcsCss'; st.textContent = CSS; doc.head.appendChild(st); }
    els.forEach(el => { el.classList.add('fcs'); el.innerHTML = html(el.getAttribute('data-fc-soon'), el.getAttribute('data-base') || ''); });
    /* 시세 오차는 홈의 접힌 칸(#accl, home-core drawAcc) — 같은 화면이면 펼쳐서 보여 주고, 다른 화면이면 홈 #accl 로 간 뒤 펼침 */
    const openAcc = () => { const d = doc.getElementById('accl'); if (d) { d.hidden = false; d.open = true; d.scrollIntoView && d.scrollIntoView({ block: 'start' }); } };
    doc.addEventListener('click', e => { const a = e.target.closest && e.target.closest('.fcs a[href$="#accl"]'); if (a && doc.getElementById('accl')) { e.preventDefault(); openAcc(); } });
    if (typeof location !== 'undefined' && location.hash === '#accl') setTimeout(openAcc, 800);
    return els.length;
  }

  const API = { STAGES, MARK, html, mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else {
    root.JDJ_FCSOON = API;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mount());
    else mount();
  }
})(typeof self !== 'undefined' ? self : this);
