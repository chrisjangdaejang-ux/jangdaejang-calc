/* 집예보 AI 답 공통 구조(데이터 계약) — 대표 12/22 22:08 '답을 질문 성격에 맞게 구조화 · 디자인을 바꿔도 수치·통계·계산 결과는 변하지 않게'
   문서: docs/answer-contract.md · 화면: assets/answer-render.js(디자인 담당이 고치는 파일) · 시험: tools/answer-contract-test.js
   이 파일은 '무엇을 보여 줄지(데이터)'만 정해요. 글자 모양·배치·색은 answer-render.js 몫이고, 그 파일은 여기서 받은 숫자를 바꾸거나 새로 만들지 않아요.

   build(hy) → S (구조화된 답). hy = 내 비서 AI 답 말풍선 자료(assistant-hybrid 가 만듦):
     { t: AI 본문(마크다운), calcViews[], tbl{cap,head,rows,hrefs,note}, tradeTables[], charts[], asOf[], assume[], src[{t,url}], links, quick, cond }
   S = {
     v: 1, type: 'calc'|'compare'|'trend'|'parcel'|'rule'|'consult',     // 질문 성격(도구로 판단) — 화면 순서·강조를 고를 때 씀
     conclusion: '핵심 결론(마크다운 한 문단)',
     miss: ['놓치기 쉬운 점 줄'],
     body: ['설명 문단(마크다운)', …],                                  // 화면이 그대로 그리는 본문(아래 sections 는 같은 내용을 소제목별로 나눈 읽기용)
     sections: [{ title, body }],                                       // **소제목** 단위
     cautions: ['주의할 점 항목'],                                       // '주의할 점' 소제목 아래 목록
     calc: [calcView],                                                  // #440 계산표 {title, inputs[{label,value,note}], result{label,value,note}, rows[], assume[], asOf}
     tables: [{ cap, head[], rows[][], hrefs?, note?, sort_basis, from: 'tool' }],   // 비교표 — 도구 결과 그대로(숫자는 도구 값만)
     tradeTables: [ … ],                                                // 최근 거래 표(도구·공개 파일 그대로)
     charts: [{ type: 'bar'|'line', cap, unit, x[], series[{ name, values[] }], from: 'tool', asOf }],   // 그래프용 데이터 — 도구 값만
     mdTables: [{ cap, head[], rows[][], sort_basis, from: 'ai' }], srcLine: '출처·기준일 줄',   // 서버 v201 0-8 구조로 AI 가 쓴 표·출처(읽기용)
     kpis: [{ k, v, s, from: 'tool' }],                                 // 핵심 수치 타일(최대 4) — 도구 숫자만, 지금 화면은 안 그림(디자인 담당이 그릴 수 있음)
     sources: [{ t, url }], asOf: ['기준 줄'], assume: ['가정 줄'],
     ask: '끝 질문 한 줄'
   }
   toPlain(S) → 글자만 있는 대체 답(구조 화면을 못 그릴 때). numbers(S) → 화면에 반드시 그대로 나와야 하는 도구 숫자 목록(시험용).
   비용 0원 · 바깥 전송 없음. window.JDJ_ANSWER / node require */
(function (root) {
  'use strict';
  const MISS = /^\s*(?:[-*·•]\s*)?(?:\*\*)?놓치기 쉬운 점\s*(?:\*\*)?\s*[:：]/;
  const CALC_TOOLS = /^(acq_tax|transfer_tax|comp_tax|loan_limit|afford|switch_funds|switch_recommend|region_lease|chungyak|calc_card|redev_value)$/;
  /** 기준 줄 중복 빼기: 같은 줄 두 번, 답 글에 이미 그 날짜·기간이 그대로 있는 줄 */
  function dedupAsOf(a, text) {
    const t = String(text || '').replace(/\s/g, ''), seen = {};
    return (Array.isArray(a) ? a : []).filter(x => { const k = String(x || '').replace(/\s/g, ''); if (!k || seen[k]) return false; seen[k] = 1; return t.indexOf(k) < 0; });
  }
  /** 질문 성격 — 쓴 도구로 판단(hy.tools: 도구 이름 목록) */
  function typeOf(hy) {
    const tl = Array.isArray(hy.tools) ? hy.tools : [];
    if ((hy.calcViews || []).length || tl.some(x => CALC_TOOLS.test(x))) return 'calc';
    if (hy.tbl || tl.some(x => /^(danji_compare|budget_search|cy_scores|redev_pick|region_rank|nonres_rank)$/.test(x))) return 'compare';
    if ((hy.charts || []).length || tl.some(x => /^(trade_volume|price_trend)$/.test(x))) return 'trend';
    if (tl.indexOf('parcel_info') >= 0) return 'parcel';
    if (tl.indexOf('rule_info') >= 0 && tl.length === 1) return 'rule';
    return 'consult';
  }
  /** 표 정렬 기준 — 표 제목(cap)에 적힌 '…순'·'기준' 말(없으면 '') */
  const sortBasis = cap => { const m = /([가-힣0-9·\s]{1,20}(?:낮은|높은|최근|많은|적은|가까운|비싼|싼)\s*순)/.exec(String(cap || '')); return m ? m[1].trim() : ''; };
  function sectionsOf(body) {
    const out = []; let cur = null;
    body.forEach(p => p.split('\n').forEach(l => {
      const t = l.trim(), h = /^\*\*([^*\n]+)\*\*$/.exec(t) || /^#{1,6}\s+(.+)$/.exec(t);
      if (h) { cur = { title: h[1].trim(), body: '' }; out.push(cur); return; }
      if (!cur) { cur = { title: '', body: '' }; out.push(cur); }
      cur.body += (cur.body ? '\n' : '') + l;
    }));
    return out.map(s => ({ title: s.title, body: s.body.trim() })).filter(s => s.title || s.body);
  }
  /** AI 본문의 마크다운 표(서버 v201 0-8 — 표 바로 위 '정렬: ○○ 순' 줄) → [{cap, head, rows, sort_basis, from:'ai'}] — 읽기용(화면은 본문 그대로 그림) */
  function mdTablesOf(text) {
    const L = String(text || '').replace(/\r/g, '').split('\n'), out = [];
    const cells = l => { const t = String(l || '').trim(); return /^\|.*\|$/.test(t) ? t.slice(1, -1).split('|').map(c => c.trim()) : []; };
    for (let i = 0; i < L.length; i++) {
      const head = cells(L[i]), sep = cells(L[i + 1]);
      if (head.length < 2 || sep.length !== head.length || !sep.every(x => /^:?-{3,}:?$/.test(x))) continue;
      const rows = []; let j = i + 2; for (; j < L.length; j++) { const r = cells(L[j]); if (r.length !== head.length) break; rows.push(r); }
      let k = i - 1; while (k >= 0 && !L[k].trim()) k--;
      const above = k >= 0 ? L[k].replace(/\*\*/g, '').trim() : '';
      const sb = /^정렬\s*[:：]\s*(.+?)\s*$/.exec(above);
      out.push({ cap: sb ? '' : (/^[^|]{2,60}$/.test(above) ? above : ''), head, rows, sort_basis: sb ? sb[1] : sortBasis(above), from: 'ai' });
      i = j - 1;
    }
    return out;
  }
  /** 본문 끝 '출처·기준일: …' 줄(서버 v201 0-8) */
  const srcLineOf = text => { const m = /(?:^|\n)\s*(?:\*\*)?출처\s*[·ㆍ]?\s*기준일?\s*(?:\*\*)?\s*[:：]\s*([^\n]+)/.exec(String(text || '')); return m ? m[1].trim() : ''; };
  function build(hy) {
    hy = hy || {};
    const paras = String(hy.t || '').replace(/\r/g, '').split(/\n{2,}/).map(x => x.trim()).filter(Boolean);
    const first = paras.shift() || '', last = paras.length && /[?？]$/.test(paras[paras.length - 1]) && paras[paras.length - 1].length <= 80 ? paras.pop() : '';
    const miss = [];
    for (let i = paras.length - 1; i >= 0; i--) { const ls = paras[i].split('\n'), keep = ls.filter(l => !MISS.test(l)); ls.filter(l => MISS.test(l)).reverse().forEach(l => miss.unshift(l.trim().replace(/^[-*·•]\s*/, ''))); if (keep.join('').trim()) paras[i] = keep.join('\n'); else paras.splice(i, 1); }
    const sections = sectionsOf(paras);
    const cs = sections.find(s => /주의할\s*점|주의\s*사항|유의\s*사항/.test(s.title));
    const cautions = cs ? cs.body.split('\n').map(l => l.trim()).filter(l => /^[-*•]\s+/.test(l)).map(l => l.replace(/^[-*•]\s+/, '')) : [];
    const tables = [hy.tbl, hy.tbl2].filter(T => T && Array.isArray(T.rows) && T.rows.length).map(T => Object.assign({}, T, { sort_basis: T.sort_basis || sortBasis(T.cap), from: 'tool' }));   // tbl2: 청약 예정 공고 아래 주변 지난 당첨 결과
    return { v: 1, type: typeOf(hy), conclusion: first, miss, body: paras, sections, cautions,
      calc: Array.isArray(hy.calcViews) ? hy.calcViews : [], tables, tradeTables: Array.isArray(hy.tradeTables) ? hy.tradeTables : [],
      charts: (Array.isArray(hy.charts) ? hy.charts : []).filter(validChart),
      mdTables: mdTablesOf(hy.t), srcLine: srcLineOf(hy.t),   // AI 가 본문에 쓴 표(정렬 기준 포함)·출처 줄 — 읽기·시험용, 화면은 본문(body)으로 그림
      kpis: [],   // 대표 12/23 22:46: 도구 숫자를 핵심 수치 칸(타일)으로 따로 꺼내 양식처럼 덮지 않음 — 숫자는 AI 가 본문 문장·표로 말함(hy.nums 는 다음 턴 조건표 기억용으로만)
      sources: Array.isArray(hy.src) ? hy.src.filter(x => x && x.t) : [], asOf: dedupAsOf(hy.asOf, hy.t), assume: Array.isArray(hy.assume) ? hy.assume : [], ask: last };
  }
  /** 계산표(calcView)에 이미 있는 금액이면 핵심 수치 타일로 또 그리지 않음(운영 12/23 '강남 상가 12억 취득세' — 같은 4,800만·480만·240만이 타일 3개 + 계산표로 두 번) */
  function calcHas(cvs, v) {
    const k = String(v).replace(/\s+/g, ''); if (!Array.isArray(cvs) || !k) return false;
    return cvs.some(c => c && [].concat(c.result ? [c.result] : [], Array.isArray(c.rows) ? c.rows : [], Array.isArray(c.inputs) ? c.inputs : []).some(x => x && String(x.value == null ? '' : x.value).replace(/\s+/g, '').indexOf(k) >= 0));
  }
  /** 그래프 자료 검사 — x 와 각 series.values 길이가 같고 값은 숫자(또는 null=그달 없음)만 */
  function validChart(c) {
    return !!(c && Array.isArray(c.x) && c.x.length && Array.isArray(c.series) && c.series.length
      && c.series.every(s => s && Array.isArray(s.values) && s.values.length === c.x.length && s.values.every(v => v === null || (typeof v === 'number' && Number.isFinite(v)))));
  }
  /** 도구 결과 → 그래프 자료(숫자는 도구 값 그대로). 지금은 거래량(trade_volume 월별 건수) */
  function chartsOf(results) {
    const out = [];
    for (const x of results || []) {
      if (!x || !x.r || !x.r.ok || !x.r.value) continue;
      const v = x.r.value;
      if (x.tool === 'trade_volume' && Array.isArray(v.monthly) && v.monthly.length >= 3) {
        const m = v.monthly.filter(p => Array.isArray(p) && /^\d{6}$/.test(String(p[0])) && typeof p[1] === 'number');
        if (m.length < 3) continue;
        const lost = v.monthly.filter(p => Array.isArray(p) && /^\d{6}$/.test(String(p[0])) && p[1] == null).map(p => `${String(p[0]).slice(0, 4)}년 ${+String(p[0]).slice(4, 6)}월`);   // 모르는 달은 막대가 말없이 빠지지 않게
        /* 신고 기한(30일)이 안 끝난 달은 별표 — '10월 계약까지'라면서 11월 막대가 아무 말 없이 나오던 것(12/29 운영 화면). 끝난 달은 도구가 준 기준일 글에서 */
        const end = /(\d{4})년\s*(\d{1,2})월\s*계약까지/.exec(String(x.r.asOf || '')), lastYm = end ? +end[1] * 100 + +end[2] : 0, open = m.filter(p => lastYm && +p[0] > lastYm).map(p => `${+String(p[0]).slice(4, 6)}월`);
        const code = String(v.code || v.sgg || ''), nm = `${v.sd && v.area && v.area.indexOf(v.sd) !== 0 && v.sd !== v.area ? v.sd + ' ' : ''}${v.area || ''}`, key = JSON.stringify([code, v.area, v.kindKo, m]); if (code && out.some(c => c.key === key)) continue;   // 같은 지역을 3개월·6개월로 두 번 조회해도 월별 그래프는 같으므로 하나만(지역 코드까지 같을 때만 — 서울 중구·부산 중구처럼 이름과 건수가 같은 다른 지역은 둘 다)
        out.push({ key, open: [open.length ? `* ${open.join('·')}은 아직 신고 중이라 건수가 늘 수 있어요` : '', lost.length ? `${lost.join('·')}은 자료를 받지 못해 그래프에서 뺐어요(0건이 아니에요)` : ''].filter(Boolean).join(' · '), type: 'bar', cap: `${nm}${v.dong ? ' 전체' : ''} ${v.kindKo || '거래'} 월별 거래 건수`.trim()   /* 월별 건수는 시·군·구 전체 값 — 읍·면·동 이름을 붙이지 않음(12/22 운영 확인: '제주시 애월읍 … 월별'에 제주시 전체 건수) */, unit: '건', x: m.map(p => `${+String(p[0]).slice(2, 4)}.${+String(p[0]).slice(4, 6)}${lastYm && +p[0] > lastYm ? '*' : ''}`), series: [{ name: '거래 건수', values: m.map(p => p[1]) }], from: 'tool', asOf: String(x.r.asOf || '') });
      }
    }
    return out.filter(validChart).slice(0, 2);
  }
  /** 글자만 있는 대체 답 */
  function toPlain(S) {
    const strip = s => String(s || '').replace(/\*\*/g, '');
    const parts = [strip(S.conclusion)].concat(S.miss.map(strip), S.body.map(strip));
    S.calc.forEach(c => parts.push([c.title].concat(c.result ? [`${c.result.label}: ${c.result.value}`] : [], (c.rows || []).map(r => `${r.label}: ${r.value}`)).join('\n')));
    S.tables.forEach(t => parts.push([t.cap].concat(t.head ? [t.head.join(' | ')] : [], t.rows.map(r => r.join(' | '))).filter(Boolean).join('\n')));
    S.charts.forEach(c => parts.push(`${c.cap}: ` + c.x.map((x, i) => `${x} ${c.series[0].values[i] == null ? '-' : c.series[0].values[i].toLocaleString('ko-KR')}${c.unit || ''}`).join(', ')));
    if (S.asOf.length) parts.push('기준 ' + S.asOf.join(' · '));
    if (S.sources.length) parts.push('근거 ' + S.sources.map(x => x.t).join(' · '));
    if (S.ask) parts.push(strip(S.ask));
    return parts.filter(x => String(x).trim()).join('\n\n');
  }
  /** 화면에 그대로 나와야 하는 도구 숫자(계산표·비교표·그래프) — 디자인을 바꿔도 이 숫자는 모두 화면에 있어야 함 */
  function numbers(S) {
    const out = [], add = s => (String(s == null ? '' : s).match(/\d[\d,.]*/g) || []).forEach(n => out.push(n));
    S.calc.forEach(c => { (c.inputs || []).forEach(z => add(z.value)); if (c.result) add(c.result.value); (c.rows || []).forEach(z => add(z.value)); });
    S.tables.forEach(t => t.rows.forEach(r => r.forEach(add)));
    S.charts.forEach(c => c.series.forEach(s => s.values.forEach(v => { if (v != null) add(v.toLocaleString('ko-KR')); })));
    return out;
  }
  const API = { build, mdTablesOf, srcLineOf, chartsOf, toPlain, numbers, dedupAsOf, typeOf, validChart, sortBasis };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ANSWER = API;
})(typeof window !== 'undefined' ? window : globalThis);
