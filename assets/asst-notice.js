/* 내 비서 — 이름으로 묻는 청약 일정에 실제 공고 날짜로 답하기(engine #239 · 47-assistant-quality.md 7장 ①, #109 '가진 통계는 모두 보이게')
   '서초 롯데캐슬 아트팰리스 청약 언제야?'·'일광 THE S 당첨자 발표 언제?' → 청약홈 입주자모집공고(chungyak/notices.json, 엔진이 매일 갱신)의
   모집공고·특별공급·1순위·접수·당첨자 발표·계약·입주 예정을 그대로 보여 줌. 전에는 가점·지역부터 되묻는 청약 상담(cy_where)으로 가거나
   '공고가 나오면 보여 드려요' 안내만 나왔음.
   원칙
     - 날짜는 공고 자료 칸 그대로(새로 계산하거나 짐작하지 않음). 자료에 없는 칸은 빼요.
     - 이름이 여러 공고에 걸리면(세종 블록 여러 개 등) 고르게 하고, 하나도 안 맞으면 null(기존 흐름 그대로).
     - 화면·저장 없음, 바깥 전송·비용 0원. 주소는 시·군·구까지만.
   브라우저 window.JDJ_ANOTICE, node require 둘 다. 시험: node tools/asst-notice-test.js </dev/null */
(function (root) {
  'use strict';
  /* 일정을 묻는 말 — 청약 맥락(청약·분양·1순위·특공·당첨·발표·계약·공고)과 시점 말(언제·일정·날짜·며칠·발표·계약일) */
  const RE_CY = /(청약|분양|1\s*순위|2\s*순위|특별\s*공급|특공|당첨|발표|계약|모집\s*공고|공고|접수|입주)/;
  const RE_WHEN = /(언제|일정|날짜|며칠|몇\s*일|몇\s*월|발표일|계약일|접수일|스케줄|기간)/;
  const GENERIC = /^(아파트|오피스텔|주상복합|단지|블록|공공분양|민간분양|분양|청약|일반|특별|공급|신혼희망타운|\d+단지|\d+블록|[A-Z]?\d+(-\d+)?블록)$/i;
  const norm = s => String(s || '').replace(/[\s·.,'"’‘()\-]/g, '').toLowerCase();
  const core = n => String(n || '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  const parts = n => (String(n || '').match(/\(([^)]*)\)/g) || []).map(x => x.replace(/[()]/g, '')).join(',').split(/\s*,\s*/).filter(Boolean);
  /** 화면에 쓸 이름: 짧으면 공고 이름 그대로, 길면 괄호 앞 이름 + 괄호 안 마지막 부분('세종스마트시티 엘 수자인 꽃나루마을 28단지') */
  const dn = n => { n = String(n || '').trim(); if (n.length <= 24) return n; const p = parts(n); return p.length ? `${core(n)} ${p[p.length - 1]}` : core(n); };
  const toks = n => core(n).split(' ').filter(w => norm(w).length >= 2 && !GENERIC.test(w));
  const d8 = s => String(s || '').replace(/\D/g, '').slice(0, 8);
  const iso = s => { s = d8(s); return s.length === 8 ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : ''; };
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const day = s => { const i = iso(s); if (!i) return ''; const d = new Date(i + 'T00:00:00Z'); return `${+i.slice(5, 7)}월 ${+i.slice(8, 10)}일(${WD[d.getUTCDay()]})`; };
  /* 기간: 같은 달이면 '12월 15일(화)~16일(수)', 달이 다르면 '12월 30일(수)~1월 2일(토)' */
  const span = a => { if (!Array.isArray(a)) return a ? day(a) : ''; const x = day(a[0]), y = day(a[1]); if (!x) return y; if (!y || d8(a[0]) === d8(a[1])) return x; return d8(a[0]).slice(0, 6) === d8(a[1]).slice(0, 6) ? `${x}~${y.replace(/^\d+월 /, '')}` : `${x}~${y}`; };
  const ym = s => { s = String(s || '').replace(/\D/g, ''); return s.length >= 6 ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월` : ''; };

  /** 질문이 청약 일정을 묻는 말인지 */
  const isWhen = t => RE_CY.test(String(t || '')) && RE_WHEN.test(String(t || ''));

  /** 질문 속 공고 찾기 → { rows: [맞는 공고…] } (가장 잘 맞는 것들, 점수 같으면 여러 개) | null */
  function find(t, rows) {
    const T = norm(t); if (!T || !Array.isArray(rows) || !rows.length) return null;
    let best = 0, hit = [];
    for (const r of rows) {
      if (!r || !r.n) continue;
      const c = norm(core(r.n)), ws = toks(r.n), inP = parts(r.n).map(norm).filter(x => x.length >= 4 && T.indexOf(x) >= 0);
      let s = 0;
      if (c.length >= 4 && T.indexOf(c) >= 0) s = 100 + c.length;   // 이름 전체
      else {
        const m = ws.filter(w => T.indexOf(norm(w)) >= 0), len = m.reduce((a, w) => a + norm(w).length, 0);
        if (m.length >= 2 && len >= 6) s = 10 * m.length + len;     // 낱말 둘 이상(지역 하나 빠진 이름 등)
        else if (m.length === 1 && norm(m[0]).length >= 5) s = 5 + norm(m[0]).length;   // 긴 고유 낱말 하나('아트팰리스'·'모아엘가'는 4자라 제외 — 다른 낱말과 함께일 때만)
      }
      if (inP.length) s += 50 + inP[0].length;   // 괄호 안 이름('한림풀에버'·'꽃나루마을 28단지')
      if (!s) continue;
      if (s > best) { best = s; hit = [r]; } else if (s === best) hit.push(r);
    }
    return hit.length ? { rows: hit } : null;
  }

  /** 오늘(YYYY-MM-DD) 기준 진행 단계 한 줄 */
  function stage(r, today) {
    const T = d8(today), s0 = d8((r.sp && r.sp[0]) || (r.rc && r.rc[0]) || (r.r1 && r.r1[0])), e0 = d8((r.rc && r.rc[1]) || (r.r1 && r.r1[1]) || (r.sp && r.sp[1])),
      pw = d8(r.pw), c0 = d8(r.ct && r.ct[0]), c1 = d8(r.ct && r.ct[1]);
    if (!T) return '';
    if (s0 && T < s0) return '접수 전이에요';
    if (e0 && T <= e0) return '지금 청약 접수 기간이에요';
    if (pw && T < pw) return '접수는 끝났고 당첨자 발표를 기다리는 중이에요';
    if (pw && T === pw) return '오늘이 당첨자 발표일이에요';
    if (c0 && T < c0) return '당첨자 발표가 끝났고 계약을 앞두고 있어요';
    if (c0 && c1 && T <= c1) return '지금 계약 기간이에요';
    if (c1 && T > c1) return '계약 기간까지 끝난 공고예요';
    return '';
  }

  /** 공고 한 건 → 내 비서 카드. 큰 칸 4개(특별공급·1순위·당첨자 발표·계약, 물은 것을 맨 앞), 나머지(지역·세대·입주·모집공고일·지금 단계)는 설명 한 줄 */
  function card(r, today, updated, t) {
    const q = String(t || ''), box = [];
    const add = (k, v, s, re) => { if (v) box.push({ k, v, s: s || '', w: re && re.test(q) ? 1 : 0 }); };
    add('특별공급 접수', span(r.sp), '', /(특별\s*공급|특공)/);
    add('1순위 접수', span(r.r1), r.rc && r.r1 && d8(r.rc[1]) !== d8(r.r1[1]) ? `2순위까지 ${day(r.rc[1])}` : '', /(1\s*순위|2\s*순위|접수)/);
    add('당첨자 발표', day(r.pw), '', /(발표|당첨)/);
    add('계약', span(r.ct), '', /계약/);
    if (/입주/.test(q) && ym(r.mv)) add('입주 예정', ym(r.mv), '공고 기준 · 공사 일정에 따라 바뀔 수 있어요', /입주/);   // '○○ 입주 언제야' — 물은 입주를 맨 앞(PR #270 교차 검증)
    const nums = box.map((b, i) => [b, i]).sort((x, y) => y[0].w - x[0].w || x[1] - y[1]).map(x => ({ k: x[0].k, v: x[0].v, s: x[0].s }));
    const st = stage(r, today), where = [String(r.sd || '').replace(/(특별자치시|특별자치도|특별시|광역시)$/, ''), r.g].filter(Boolean).join(' ');
    const info = [where, r.hh ? `${Number(r.hh).toLocaleString('ko-KR')}세대${r.k ? ` ${r.k}` : ''}` : '', ym(r.mv) ? `입주 ${ym(r.mv)} 예정` : '', day(r.pb) ? `모집공고 ${day(r.pb)}` : ''].filter(Boolean).join(' · ');
    return {
      head: /입주/.test(q) && ym(r.mv) ? `${dn(r.n)} 입주는 ${ym(r.mv)} 예정이에요` : `${dn(r.n)} 청약 일정`,
      ex: `${st ? st + '. ' : ''}${info}${info ? '. ' : ''}해당 지역·기타 지역 날짜가 다를 수 있으니 공고 원문에서 내 순위 날짜를 확인하세요.`,
      nums, asOf: `청약홈 입주자모집공고${updated ? ` · 집예보 자료 ${updated} 갱신` : ''}`,
    };
  }

  /** 질문 → { card, links, subj, next, quick } | { ask } | null(청약 일정 질문이 아니거나 맞는 공고 없음) */
  function answer(t, J, today) {
    if (!isWhen(t)) return null;
    const rows = J && Array.isArray(J.rows) ? J.rows : Array.isArray(J) ? J : [];
    const f = find(t, rows); if (!f) return null;
    if (f.rows.length > 1) return { ask: { t: `공고가 ${f.rows.length}개 있어요. 어느 단지 일정을 볼까요?`, why: '블록·회차마다 접수일과 발표일이 달라요.', quick: f.rows.slice(0, 4).map(r => { const p = parts(r.n); return ['~' + `${dn(r.n)} 청약 일정`, p.length && new Set(f.rows.map(x => core(x.n))).size === 1 ? p[p.length - 1] : dn(r.n)]; }) } };
    const r = f.rows[0];
    return {
      card: card(r, today, J && J.updated, t), subj: { name: dn(r.n), kind: 'bun' },
      links: [r.u ? { t: '청약홈 공고 원문', href: r.u, ext: 1 } : { t: '청약홈 공고 보기', href: 'https://www.applyhome.co.kr/', ext: 1 }, { t: '분양·청약 일정 모두 보기', href: 'bunyang/' }],
      ...(/접수 전|접수 기간/.test(stage(r, today)) || !stage(r, today)
        ? { next: '접수 전에 자격이나 필요한 현금도 볼까요?', quick: [['~나도 청약 가능해?', '내 청약 자격'], ['~청약 가점 계산해 줘', '청약 가점'], ['~현금으로 얼마가 필요해?', '필요한 현금']] }
        : { next: '이 공고 접수는 끝났어요. 계약에 필요한 현금이나 다른 공고를 볼까요?', quick: [['~현금으로 얼마가 필요해?', '필요한 현금'], ['~청약 가점 계산해 줘', '청약 가점']] }),
    };
  }

  const API = { isWhen, find, stage, card, answer };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ANOTICE = API;
})(typeof window !== 'undefined' ? window : this);
