/* 은퇴 후 살 곳 비교(대표 2026-12-12 07:29 승인 아이디어 ⑧) — 내 집·관심 단지 중 최대 3곳을 나란히
   칸: 주택연금 기준(만 55세·부부 합산 공시가격 12억 원 이하 — 이 집 공시가격 중간값으로 먼저 봄) · 1km 안 병·의원 수·가장 가까운 종합병원(직선)
       · 공원 수·가장 가까운 공원(직선) · 대형마트·백화점 · 실버타운(자료 준비 중)
   자료: data/gongsi/{구}.json(assets/gongsi.js) · data/life/{시·도}.json(assets/life-view.js 와 같은 u 칸 h·p·m). 없는 칸은 '자료 없음'(지어내지 않음). 거리는 모두 직선.
   예상 월 지급액은 한국주택금융공사 공식 조회로 안내(집예보가 계산하지 않음 — 지급 기준표가 해마다 바뀜). 나이는 이 기기에서만 씀.
   원칙: 비교 사실만, '여기로 가세요' 같은 권유 없음. window.JDJ_RETIRE / node require — 시험 tools/idea-retire-test.js */
(function (root) {
  'use strict';
  const PEN_AGE = 55, PEN_CAP = 120000;   // 만 원(12억) — 주택금융공사 주택연금 가입 기준(부부 중 1명 만 55세 이상, 부부 합산 공시가격 12억 원 이하)
  const HF = 'https://www.hf.go.kr/';
  const keyOf = h => [h.code, h.dong, h.jibun || ''].join('|');
  const mT = m => m == null ? '' : m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${m}m`;
  const won = v => { v = Math.round(+v || 0); const e = Math.floor(v / 10000), r = v % 10000; return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`; };
  /** row(place, gs, lifeUnit, age) → 한 곳의 비교 줄 */
  function row(p, gs, u, age) {
    const out = { name: `${p.apt}${p.band ? ' ' + p.band : ''}`, place: [p.dong].filter(Boolean).join(' '), cells: {} };
    const a = +age > 0 ? +age : null;
    if (gs && gs.v > 0) {
      const ok = gs.v <= PEN_CAP;
      out.cells.pen = { v: ok ? (a == null ? '공시가격 기준 맞음' : a >= PEN_AGE ? '나이·공시가격 기준 맞음' : `만 ${PEN_AGE}세부터`) : '공시가격 12억 원 넘음',
        s: `공시가격 중간값 ${won(gs.v)}(${gs.y || ''}년)${ok ? ' · 다른 집이 있으면 합산해서 봐요' : ''}`, lv: ok && (a == null || a >= PEN_AGE) ? 'g' : 'y' };
    } else out.cells.pen = { v: '자료 없음', s: '공시가격을 찾지 못했어요(부동산 공시가격 알리미에서 확인)', lv: 'n' };
    const h = u && u.h, pk = u && u.p, m = u && u.m;
    out.cells.hos = h ? { v: `병·의원 ${h[0] != null ? h[0] : '-'}곳(1km)`, s: h[1] ? `가장 가까운 종합병원 ${h[1]} ${mT(h[2])}` : '가까운 종합병원 자료 없음', lv: 'n' } : { v: '자료 없음', s: '', lv: 'n' };
    out.cells.park = pk ? { v: `공원 ${pk[1] != null ? pk[1] : '-'}곳(1km)`, s: pk[2] ? `가장 가까운 ${pk[2]} ${mT(pk[3])}` : '', lv: 'n' } : { v: '자료 없음', s: '', lv: 'n' };
    out.cells.mart = m ? { v: `대형마트·백화점 ${m[0] != null ? m[0] : '-'}곳(1km)`, s: m[1] ? `가장 가까운 ${m[1]} ${mT(m[2])}` : '', lv: 'n' } : { v: '자료 없음', s: '', lv: 'n' };
    out.cells.silver = { v: '자료 준비 중', s: '노인복지주택(실버타운) 위치 자료를 모으고 있어요', lv: 'n' };
    return out;
  }
  const COLS = [['pen', '주택연금 기준'], ['hos', '병원'], ['park', '공원·산책'], ['mart', '장보기'], ['silver', '실버타운']];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function html(rows) {
    if (!rows.length) return '<p class="rc-empty">비교할 곳이 없어요. 내 집을 등록하거나 관심 단지를 담으면 여기서 나란히 비교해 드려요.</p>';
    return `<div class="rc-grid" style="--n:${rows.length}"><div class="rc-h"></div>${rows.map(r => `<div class="rc-h"><b>${r.href ? `<a href="${esc(r.href)}" data-track="retire_name" style="color:inherit;text-underline-offset:3px;display:inline-block;padding:10px 0">${esc(r.name)}</a>` : esc(r.name)}</b><small>${esc(r.place)}</small></div>`).join('')}`
      + COLS.map(([k, t]) => `<div class="rc-k">${t}</div>${rows.map(r => { const c = r.cells[k] || {}; return `<div class="rc-c lv-${c.lv || 'n'}"><b>${esc(c.v)}</b>${c.s ? `<small>${esc(c.s)}</small>` : ''}</div>`; }).join('')}`).join('') + '</div>'
      + `<p class="rc-note">거리는 모두 직선 거리예요. 주택연금 예상 월 지급액은 나이·집값에 따라 정해지니 <a href="${HF}" target="_blank" rel="noopener">한국주택금융공사</a> 예상 연금 조회에서 확인해 주세요. 비교 정보일 뿐, 특정 지역을 권하지 않아요.</p>`;
  }
  const API = { PEN_AGE, PEN_CAP, HF, keyOf, row, html, COLS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_RETIRE = API;
})(typeof window !== 'undefined' ? window : globalThis);
