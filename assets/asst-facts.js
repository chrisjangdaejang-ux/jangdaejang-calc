/* 집예보 사실표(숫자 묶기) — 대표 원칙 '대화는 ChatGPT처럼, 숫자는 집예보'를 구조로(메인 12/27 5회차: 결합 오류·근거 없는 숫자가 질문별 수정으로는 줄지 않음).
   도구 결과 → 사실 묶음 목록. 묶음 하나 = 같은 기간·같은 종류·같은 기준의 값 + 기간(실제 날짜) + 건수.
     { t: '최근 3개월 거래가 가운데값', v: '3억 2,000만 원', s: '2026.09.24~2026.12.23 계약 · 56건', kind: '빌라(연립·다세대) 매매', basis: '전용 3.3㎡당' }
   AI 는 핵심 숫자를 {{F3}}(값 + 기간·건수) · {{F3.v}}(값만) · {{F3.s}}(기간·건수만) 로 씀 → 화면(llm-gateway)이 채움.
   한 자리표시는 한 묶음만 가리켜서 다른 기간·종류 숫자를 이어 붙일 수 없음(14-1-2 숫자 결합을 구조로).
   단가는 늘 '3.3㎡당'(면적 기준 basis 함께), 기간은 늘 실제 날짜.
   window.JDJ_FACTS = { factsOf, fill, USE, BUILD } · 시험: tools/asst-facts-test.js */
(function (root) {
  'use strict';
  const S = v => String(v == null ? '' : v);
  const line1 = v => S(v).split('\n')[0].trim();
  const clean = v => S(v).replace(/\s+/g, ' ').trim();
  /** '2026.08.24~11.23' → '2026.08.24~2026.11.23 계약'(끝 날에 연도) */
  const fullSpan = sp => { const m = /(\d{4})\.(\d{2})\.(\d{2})\s*~\s*(?:(\d{4})\.)?(\d{2})\.(\d{2})/.exec(S(sp)); return m ? `${m[1]}.${m[2]}.${m[3]}~${m[4] || m[1]}.${m[5]}.${m[6]} 계약` : ''; };
  const dot8 = d => { const s = S(d).replace(/\D/g, ''); return s.length === 8 ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}` : ''; };
  const span8 = (a, b) => (dot8(a) && dot8(b) ? `${dot8(a)}~${dot8(b)} 계약` : '');
  const won = m => { m = Math.round(+m); if (!Number.isFinite(m)) return ''; const sg = m < 0 ? '-' : '', v = Math.abs(m), e = Math.floor(v / 1e4), r = v % 1e4; return !v ? '0원' : sg + (e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`); };
  /* 단가 이름은 '3.3㎡당'(평당·㎡당 표기를 쓰지 않음) */
  const unitName = h => clean(h).replace(/평당/g, '3.3㎡당').replace(/\s*중간값.*$/, '').replace(/\s*가운데\s*값.*$/, '');
  const BUILD = {};
  /* 지역 실거래 기간표(area_trades — 검색 화면 trades/ 와 같은 표): 기간 줄마다 거래 수·가운데값·3.3㎡당 칸 */
  BUILD.area_trades = r => {
    const out = [], T = (r && r.tradeTables) || [];
    for (const g of T) {
      if (!g || !Array.isArray(g.months) || !Array.isArray(g.rows) || !Array.isArray(g.head)) continue;
      const kind = clean(S(g.cap).replace(/\s*기간별.*$/, ''));
      for (const row of g.rows) {
        if (!Array.isArray(row)) continue;
        const lab = line1(row[0]), sp = fullSpan(S(row[0]).split('\n')[1] || ''), cnt = (/([\d,]+)건/.exec(S(row[1])) || [])[1];
        if (!sp) continue;
        for (let j = 2; j < row.length; j++) {
          const v = line1(row[j]); if (!v || v === '-' || !/\d/.test(v)) continue;
          const nb = (/([\d,]+)건 기준/.exec(S(row[j])) || [])[1] || cnt, h = S(g.head[j] || '');
          const isUnit = /3\.3㎡당|평당/.test(h);
          out.push({ t: `${lab} ${isUnit ? unitName(h) + ' 가운데값' : clean(h).replace(/중간값/, '가운데값')}`, v, s: `${sp}${nb ? ` · ${nb}건` : ''}`, kind, basis: isUnit ? unitName(h) : '' });
        }
        if (cnt) out.push({ t: `${lab} 거래 수`, v: `${cnt}건`, s: sp, kind, basis: '' });
      }
    }
    return out;
  };
  /* 상가·건물 시세(comm_price — rep-core 대표값): 기간 묶음(m3·y1)마다 3.3㎡당 가운데값·건수·총액 가운데값 */
  BUILD.comm_price = r => {
    const v = r && r.value; if (!v || !v.periods) return [];
    const out = [], kind = clean(`${v.place || ''} ${v.kind_t || ''}`), basis = `${v.unit_basis || ''} 3.3㎡당`.trim();
    for (const [k, P] of [['최근 3개월', v.periods.m3], ['최근 1년', v.periods.y1]]) {
      if (!P || !P.from || !P.to) continue; const sp = span8(P.from, P.to);
      if (P.unit_med != null) out.push({ t: `${k} ${basis} 가운데값`, v: won(P.unit_med), s: `${sp} · ${P.n}건`, kind, basis });
      if (P.total_med != null) out.push({ t: `${k} 거래가 가운데값`, v: won(P.total_med), s: `${sp} · ${P.total_n}건`, kind, basis: '' });
    }
    if (v.unit_med_floor != null) out.push({ t: '같은 기간 연면적 3.3㎡당 가운데값(참고)', v: won(v.unit_med_floor), s: `${v.unit_floor_n || ''}건`.replace(/^건$/, ''), kind, basis: '연면적 3.3㎡당' });
    return out;
  };
  /* 시세 카드(market_lookup 등 규칙 도구 — nums 가 이미 { k, v, s } 묶음) */
  BUILD.market_lookup = r => {
    const v = r && r.value; if (!v || !Array.isArray(v.nums)) return [];
    const head = clean(v.head || '');
    return v.nums.filter(x => x && /\d/.test(S(x.v))).map(x => ({ t: clean(S(x.k)).replace(/평당/g, '3.3㎡당'), v: clean(x.v), s: clean(x.s || ''), kind: head.slice(0, 40), basis: /3\.3㎡당|평당/.test(S(x.k)) ? '3.3㎡당' : '' }));
  };
  /* 지역 매매·전월세 대표값(region_lease — rep-core): 표 줄 '항목 — 값 — 건수 · 기간' */
  BUILD.region_lease = r => {
    const T = r && r.tbl; if (!T || !Array.isArray(T.rows)) return [];
    const kind = clean(S(T.cap).replace(/\s*매매·전월세.*$/, ''));
    return T.rows.filter(x => Array.isArray(x) && /\d/.test(S(x[1]))).map(x => {
      const m = /([\d,]+건)\s*·?\s*(.*)$/.exec(S(x[2])), per = m && m[2] ? m[2].replace(/^(최근 \S+)\s+/, '').trim() : '';
      return { t: `${(m && /^최근/.test(m[2] || '')) ? (/^(최근 \S+)/.exec(m[2]) || [])[1] + ' ' : ''}${clean(x[0])}`, v: clean(x[1]), s: [per, m ? m[1] : clean(x[2])].filter(Boolean).join(' · '), kind, basis: '' };
    });
  };
  /* 매물 가격 판단(price_check — 단지·지역 비교 모두): 비교 기준·차이 */
  BUILD.price_check = r => {
    const v = r && r.value; if (!v) return [];
    const out = [];
    if (v.cmp) { const c = v.cmp; if (c.med != null) out.push({ t: `비교 기준 ${c.basis || ''} 가운데값`.replace(/\s+/g, ' '), v: won(c.med), s: `${c.period || ''}${c.n ? ` · ${c.n}건` : ''}`, kind: S(v.kind), basis: c.basis || '' });
      /* 매물 자체의 3.3㎡당(6회차 s001-1 — 매물 값 묶음이 없어 AI 가 '이 매물은 3.3㎡당 5,324만 원'(가운데값)으로 씀) · 차이도 3.3㎡당이라고 이름에 */
      if (c.mine != null) out.push({ t: `이 매물 ${c.basis || '3.3㎡당'} 값(매물 가격 ÷ 면적)`.replace(/\s+/g, ' '), v: won(c.mine), s: '', kind: S(v.kind), basis: c.basis || '' });
      if (c.diff_amt != null) out.push({ t: `매물과 비교 기준의 ${c.basis || '3.3㎡당'} 차이`.replace(/\s+/g, ' '), v: won(c.diff_amt), s: c.diff_pct != null ? `${Math.abs(c.diff_pct)}% ${c.diff_pct >= 0 ? '높음' : '낮음'}` : '', kind: S(v.kind), basis: c.basis || '' }); }
    /* 매물 가격(사용자가 말한 값) 묶음(7회차 l101-1 '통건물 60억' → 답이 '매물 6억 원') */
    if (+v.price > 0) out.unshift({ t: '이 매물 가격(사용자가 말한 값)', v: won(v.price), s: '', kind: S(v.kind), basis: '' });
    /* 지역 대표값(거래가 가운데값) — 기간표 맨 위 줄(기간 공통 규칙). 6회차 s000·s001·s042: 첫 문단에 그 지역 기간 대표값(총액·건수)이 없던 것 */
    if (v.cmp && Array.isArray(v.rows) && v.rows[0]) { const l = S(v.rows[0]).split('\n')[1] || '', m = /^(최근\s*\S+)\s+(\d{4}\.\d{2}\.\d{2}~(?:\d{4}\.)?\d{2}\.\d{2})\s*·\s*([\d,]+)건[^·]*·\s*([\d억만,\s]+원)\s*([\d,]+)건 기준/.exec(l);
      if (m) out.push({ t: `${m[1]} 거래가 가운데값(지역 대표값)`, v: clean(m[4]), s: `${fullSpan(m[2])} · ${m[5]}건`, kind: S(v.kind), basis: '' }); }
    if (v.base != null) out.push({ t: '비교 기준(같은 평형 실거래)', v: won(v.base), s: `${span8(v.from, v.to)}${v.n ? ` · ${v.n}건` : ''}`, kind: S(v.apt || ''), basis: '' });
    if (v.diff_amt != null) out.push({ t: '매물과 비교 기준의 차이', v: won(v.diff_amt), s: v.diff_pct != null ? `${Math.abs(v.diff_pct)}% ${v.diff_pct >= 0 ? '높음' : '낮음'}` : '', kind: S(v.apt || ''), basis: '' });
    return out;
  };
  /* 후보 찾기(budget_search): 후보마다 가격·같은 평형 전세 대표값·갭 */
  BUILD.budget_search = r => {
    const v = r && r.value; if (!v || !Array.isArray(v.items)) return [];
    const out = [];
    v.items.slice(0, 8).forEach((it, i) => { if (!it || !it.apt) return; const nm = clean(`${it.dong || ''} ${it.apt}`), ar = +it.area > 0 ? `전용 ${it.area}㎡` : '';
      if (+it.price > 0) out.push({ t: `${i + 1}. ${nm} 가격`, v: won(it.price), s: [ar, it.at ? `${dot8(it.at) || it.at} 계약` : ''].filter(Boolean).join(' · '), kind: nm, basis: '' });
      if (it.jeonse_med != null) out.push({ t: `${i + 1}. ${nm} 같은 평형 신규 전세 가운데값`, v: won(it.jeonse_med), s: [span8(it.jeonse_from, it.jeonse_to), it.jeonse_n ? `${it.jeonse_n}건` : ''].filter(Boolean).join(' · '), kind: nm, basis: '' });
      if (it.gap_real != null) out.push({ t: `${i + 1}. ${nm} 매매 − 신규 전세(갭)`, v: won(it.gap_real), s: ar, kind: nm, basis: '' }); });
    return out;
  };
  /* 순위(nonres_rank·region_rank): 줄마다 금액·3.3㎡당·계약일('N. 이름 — … — 72억 원 (대지 3.3㎡당 585만 원) — 2024.12.26 계약') */
  const MONEY = /(\d[\d,]*억(?:\s*[\d,]+만)?\s*원|[\d,]+만\s*원)/;
  BUILD.nonres_rank = r => {
    const v = r && r.value; if (!v || !Array.isArray(v.rows)) return [];
    const out = [];
    v.rows.slice(0, 10).forEach(l => { const m = /^\s*(\d+)\.\s*([^—]+?)\s+—/.exec(S(l)); if (!m) return; const body = S(l).slice(m[0].length);
      const amt = (MONEY.exec(body.replace(/\([^)]*\)/g, '')) || [])[1], unit = /\(([^()]*3\.3㎡당\s*([\d,억만\s]+원))\)/.exec(body), dt = (/(\d{4}\.\d{2}\.\d{2})\s*계약/.exec(body) || [])[1];
      /* 동별 가운데값 줄(토지 — '3.3㎡당 62만 원 · 최근 1년 2025.12.24~2026.12.23 계약 6건', 6회차 g13-1: 기간 끝 날을 계약일로 읽어 '62만 원(2026.12.23 계약)'): 기간·건수로 */
      const spn = /(최근\s*\S+)\s+(\d{4}\.\d{2}\.\d{2}\s*~\s*(?:\d{4}\.)?\d{2}\.\d{2})\s*계약\s*([\d,]+)건/.exec(body), sS = spn ? `${spn[1]} ${fullSpan(spn[2])} · ${spn[3]}건` : (dt ? `${dt} 계약` : '');
      const ppOnly = spn && !/\(([^()]*3\.3㎡당)/.test(body), u2 = ppOnly ? /(3\.3㎡당)\s*([\d,억만\s]+원)/.exec(body) : null;
      if (u2) { out.push({ t: `${m[1]}위 ${clean(m[2])} 3.3㎡당 가운데값`, v: clean(u2[2]), s: sS, kind: clean(m[2]), basis: '3.3㎡당' }); return; }
      const nm = clean(m[2]);
      if (amt) out.push({ t: `${m[1]}위 ${nm} 거래가`, v: clean(amt), s: dt ? `${dt} 계약` : '', kind: nm, basis: '' });
      if (unit) { const par = unit[1], U = [...par.matchAll(/((?:대지지분|대지|연면적|건물|전용)\s*)?3\.3㎡당\s*([\d,억만\s]+원)/g)];   // 괄호 안 단가 여럿(대지·연면적 — 7회차 qb09-2)
        (U.length ? U : [[null, '', unit[2]]]).forEach(u => { const b = `${clean(u[1] || '')} 3.3㎡당`.trim(); out.push({ t: `${m[1]}위 ${nm} ${b}`.replace(/\s+/g, ' '), v: clean(u[2]), s: dt ? `${dt} 계약` : '', kind: nm, basis: b }); }); } });
    if (+v.total > 0) out.push({ t: '이 기간·범위 전체 거래 수', v: `${v.total}건`, s: clean(S(r.asOf || '')), kind: clean(S(v.head)).slice(0, 40), basis: '' });
    return out;
  };
  BUILD.region_rank = BUILD.nonres_rank;
  /* 빌라 갭(villa_gap): 같은 건물·같은 평형 매매·신규 전세·갭·전세가율 */
  BUILD.villa_gap = r => {
    const v = r && r.value; if (!v || !Array.isArray(v.items)) return [];
    const out = [];
    v.items.slice(0, 6).forEach((it, i) => { const nm = clean(`${it.d || ''} ${it.name || ''}`), ar = it.a ? `전용 ${it.a}㎡` : '';
      if (it.s != null) out.push({ t: `${i + 1}. ${nm} 매매 가운데값`, v: won(it.s), s: [ar, `${it.ns}건`].filter(Boolean).join(' · '), kind: nm, basis: '' });
      if (it.jeon != null) out.push({ t: `${i + 1}. ${nm} 신규 전세 가운데값`, v: won(it.jeon), s: [ar, `${it.nj}건`].filter(Boolean).join(' · '), kind: nm, basis: '' });
      if (it.gap != null) out.push({ t: `${i + 1}. ${nm} 갭(매매 − 전세)`, v: won(it.gap), s: ar, kind: nm, basis: '' });
      if (it.r != null) out.push({ t: `${i + 1}. ${nm} 전세가율`, v: `${Math.round(it.r * 100)}%`, s: ar, kind: nm, basis: '' }); });
    return out;
  };
  /* 단지 시세(recent_trades): 대표값·같은 평형 전세·전세가율 */
  BUILD.recent_trades = r => {
    const v = r && r.value; if (!v) return [];
    const out = [], nm = clean(`${v.apt || ''} ${v.band || ''}`);
    if (v.rep && +v.rep.med > 0) { out.push({ t: `${nm} 최근 ${v.rep.months === 12 ? '1년' : '3개월'} 매매 가운데값`, v: won(v.rep.med), s: `${span8(v.rep.from, v.rep.to)} · ${v.rep.n}건`, kind: nm, basis: '' });
      if (v.rep.n3 != null) out.push({ t: `${nm} 최근 3개월 매매 가운데값(거래 적어 참고)`, v: won(v.rep.med3), s: `${v.rep.n3}건`, kind: nm, basis: '' }); }
    else if (+v.price > 0) out.push({ t: `${nm} 매매 대표값`, v: won(v.price), s: clean(S(v.head || '').match(/\(([^)]*계약[^)]*)\)/) ? S(v.head).match(/\(([^)]*계약[^)]*)\)/)[1] : ''), kind: nm, basis: '' });
    { const J = v.rent && v.rent.rep && v.rent.rep.j; if (J && J.v != null) { out.push({ t: `${nm} 전세 ${J.label} 신규 계약 가운데값`, v: won(J.v), s: `${fullSpan(J.period)} · ${J.n}건`, kind: nm, basis: '신규 계약' });
      if (J.ref && J.ref.v != null) out.push({ t: `${nm} 전세 갱신 포함 가운데값(참고)`, v: won(J.ref.v), s: `${J.ref.n}건`, kind: nm, basis: '' }); } }
    if (!(v.rent && v.rent.rep && v.rent.rep.j && v.rent.rep.j.v != null) && +v.jeonse > 0) out.push({ t: `${nm} 같은 평형 전세`, v: won(v.jeonse), s: clean(S(v.jeonseHead || '').slice(0, 60)), kind: nm, basis: '' });
    if (v.jeonseRatio && v.jeonseRatio.pct != null) out.push({ t: `${nm} 전세가율`, v: `${v.jeonseRatio.pct}%`, s: '', kind: nm, basis: '' });
    return out;
  };
  /* 거래량(trade_volume): 신고 끝난 달 기준 건수·1년 전·최근 3개월 창(recent_n) */
  /* 계산 카드(세금·비용 — acq_tax·transfer_tax·lease_calc 등 calcView 가 있는 결과): 결과 줄 + 계산 과정 줄. s = 입력 요약(매매가·종류 — 어떤 조건의 값인지) */
  const viewFacts = (cv, tag) => { if (!cv || typeof cv !== 'object') return []; const inp = (cv.inputs || []).filter(x => x && x.value).slice(0, 2).map(x => `${clean(x.label)} ${clean(x.value)}`).join(' · '), title = clean(cv.title || tag || '');
    /* 결과 줄의 조건은 이름(t)에(5회차 LOCAL qb10-2 — s 에 '매매가 1억 4,000만 원'을 넣었더니 AI 가 이 번호를 매매가로 써 '매매가 644만 원'), 입력값(매매가 등)은 따로 묶음 */
    const out = []; if (cv.result && /\d/.test(S(cv.result.value))) out.push({ t: `${clean(cv.result.label)}${inp ? ` — 조건 ${inp}` : ''}`, v: clean(cv.result.value), s: '', kind: title, basis: '' });
    (cv.inputs || []).filter(x => x && /\d/.test(S(x.value)) && /(원|년|개월|㎡|%)/.test(S(x.value))).slice(0, 4).forEach(x => out.push({ t: `입력 — ${clean(x.label)}`, v: clean(x.value), s: '', kind: title, basis: '' }));
    (cv.rows || []).filter(x => x && /\d/.test(S(x.value)) && !/^합계$/.test(clean(x.label)) && !/이면 합계$/.test(clean(x.label))).slice(0, 10).forEach(x => out.push({ t: clean(x.label), v: clean(x.value), s: '', kind: title, basis: '' }));   // 계산 과정 줄은 값만(조건은 결과 줄에 한 번)
    return out; };
  const byPrice = v => (Array.isArray(v && v.by_price) ? v.by_price : []).filter(x => x && x.total != null).map(x => ({ t: `매매가 ${won(x.price)} 취득세 합계`, v: won(x.total), s: `매매가 ${won(x.price)}${x.kind_ko ? ' · ' + x.kind_ko : ''}${x.rate_say ? ' · ' + x.rate_say : ''}`, kind: '취득세(사례별)', basis: '' }));
  /* 집 수를 모를 때 경우별(acq_tax.cases): 경우마다 합계 + 1주택과의 차이(6회차 m08-4 — AI 가 2주택−1주택 1,314만을 직접 뺌) */
  const caseFacts = v => { const C = Array.isArray(v && v.cases) ? v.cases.filter(x => x && x.total != null) : []; const b = C.find(x => +x.houses === 1), out = [];
    C.forEach(x => { out.push({ t: `산 뒤 ${x.houses}주택이면 취득세 합계`, v: won(x.total), s: x.rate != null ? `세율 ${Math.round(x.rate * 10000) / 100}%` : '', kind: '취득세(집 수별)', basis: '' });
      if (b && x !== b) out.push({ t: `${x.houses}주택이면 1주택보다 더 내는 취득세`, v: won(x.total - b.total), s: '', kind: '취득세(집 수별)', basis: '' }); });
    return out; };
  BUILD.acq_tax = r => { const v = r && r.value; return v ? viewFacts(v.calcView, '취득세').concat(byPrice(v), caseFacts(v)) : []; };
  BUILD.transfer_tax = r => { const v = r && r.value; if (!v) return []; const out = viewFacts(v.calcView, '양도세');
    if (v.nonbiz_total != null) out.push({ t: '비사업용 토지로 계산한 양도세 합계', v: won(v.nonbiz_total), s: '', kind: '양도세', basis: '' }); return out; };
  BUILD.lease_calc = r => { const v = r && r.value; return v ? viewFacts(v.calcView, '전월세 계산').concat(Array.isArray(v.nums) ? BUILD.market_lookup(r) : []) : []; };
  BUILD.calc_card = r => { const v = r && r.value; if (!v) return []; const cv = viewFacts(v.calcView, ''); if (cv.length) return cv;
    return Array.isArray(v.nums) ? v.nums.filter(x => x && /\d/.test(S(x.v))).map(x => ({ t: clean(x.k), v: clean(x.v), s: clean(x.s || ''), kind: clean(v.head || '').slice(0, 40), basis: '' })) : []; };
  /* 부대비용(closing_costs): 한 집이면 항목별 + 합계, 후보 여럿이면 후보마다 '지금 집 없음' 기준 취득세·부대비용 합계 */
  BUILD.closing_costs = r => { const v = r && r.value; if (!v) return []; const out = [];
    if (Array.isArray(v.rows)) { v.rows.slice(0, 8).forEach(x => { const o = x && x.by_own && (x.by_own.none || x.by_own.one); if (!o) return; const nm = clean(`${x.dong || ''} ${x.apt || ''}`), sp = `매매가 ${won(x.price)}${x.area ? ' · 전용 ' + x.area + '㎡' : ''} · 지금 집 없음 기준`;
      out.push({ t: `${nm} 취득세`, v: won(o.acq_total), s: sp, kind: '부대비용(후보별)', basis: '' }, { t: `${nm} 취득세·부대비용 합계`, v: won(o.total), s: sp, kind: '부대비용(후보별)', basis: '' });
      /* 집값 + 부대비용(필요한 현금) — 집 수별(7회차 qb10-2 — AI 가 1억 + 307만 = 1억 307만을 직접 더함) */
      const OWN = { none: '지금 집 없음', one: '지금 1채', multi: '지금 2채 이상' }; Object.keys(x.by_own || {}).forEach(k => { const b = x.by_own[k]; if (b && b.cash_with_all != null) out.push({ t: `${nm} 집값+취득세·부대비용(${OWN[k] || k})`, v: won(b.cash_with_all), s: `매매가 ${won(x.price)}`, kind: '부대비용(후보별)', basis: '' }); }); }); return out; }
    const sp = `매매가 ${won(v.price)}${v.area ? ' · 전용 ' + v.area + '㎡' : ''}`;
    if (v.total != null) out.push({ t: '취득세·부대비용 합계', v: won(v.total), s: sp, kind: '부대비용', basis: '' });
    if (v.cash != null) out.push({ t: '집값+취득세·부대비용(필요한 현금)', v: won(v.cash), s: sp, kind: '부대비용', basis: '' });
    (v.items || []).filter(x => x && x.won != null).forEach(x => out.push({ t: clean(x.name), v: won(Math.round(x.won / 1e4)), s: '', kind: '부대비용', basis: '' }));
    return out; };
  BUILD.trade_volume = r => {
    const v = r && r.value; if (!v || v.now == null) return [];
    const md = (x, end) => { const s0 = S(x); if (!/^\d{6}$/.test(s0)) return ''; const d = end ? new Date(Date.UTC(+s0.slice(0, 4), +s0.slice(4, 6), 0)).getUTCDate() : 1; return `${s0.slice(0, 4)}.${s0.slice(4, 6)}.${String(d).padStart(2, '0')}`; };
    const per = v.from && v.to ? `${md(v.from)}~${md(v.to, 1)} 계약(신고가 끝난 달까지)` : '';   // 달이 아니라 실제 날짜(대표 12/20)
    const out = [{ t: `${clean(v.area || '')} ${clean(v.kindKo || '')} 거래 수`, v: `${(+v.now).toLocaleString('ko-KR')}건`, s: per, kind: clean(v.kindKo || ''), basis: '' }];
    if (v.yago != null) out.push({ t: '1년 전 같은 때 거래 수', v: `${(+v.yago).toLocaleString('ko-KR')}건`, s: '', kind: clean(v.kindKo || ''), basis: '' });
    if (v.pct != null) out.push({ t: '1년 전보다', v: `${v.pct > 0 ? '+' : ''}${v.pct}%`, s: '', kind: clean(v.kindKo || ''), basis: '' });
    return out;
  };
  /** 도구 결과 → 사실 묶음([] 이면 사실표 없음) */
  function factsOf(tool, r) {
    const f = BUILD[tool], rp0 = r && r.ok && r.value && r.value.region_rep && Array.isArray(r.value.region_rep.facts); if ((!f && !rp0) || !r || (!r.ok && !(r.value && Array.isArray(r.value.cases)))) return [];   // 되묻기(need)에 붙인 경우별 계산(cases)도 묶음
    let out = []; try { out = f ? f(r) || [] : []; } catch (e) { out = []; }
    /* 지역 대표값(assistant-v2 region_rep.facts — 순위·흐름 결과에 붙인 같은 지역·종류 맨 위 기간 줄): 그 결과의 묶음 앞에(8회차 c0-1) */
    const rp = r && r.value && r.value.region_rep; if (rp && Array.isArray(rp.facts)) out = rp.facts.filter(x => x && x.t && x.v).concat(out);
    /* 기간 끝 날에 해 붙이기(P0 s041 12/27 — region_lease '2026.08.24~11.23 계약'이 그대로 답에 들어가 기준일 2026.11.23 을 못 읽음 · 대표 규칙: 기간은 실제 날짜) */
    const yr = x => S(x).replace(/(\d{4})\.(\d{2})\.(\d{2})\s*~\s*(\d{2})\.(\d{2})(?!\d)/g, (m, y, a1, b1, c1, d1) => `${y}.${a1}.${b1}~${+(c1 + d1) < +(a1 + b1) ? +y + 1 : y}.${c1}.${d1}`);
    return out.filter(x => x && x.t && x.v).slice(0, 24).map(x => Object.assign({}, x, { s: yr(x.s), t: yr(x.t) }));
  }
  const USE = '이 결과의 핵심 숫자(가운데값·건수·기간·3.3㎡당·차이)는 아래 facts 의 자리표시로 쓰세요(facts 가 없는 결과의 숫자는 도구 값 그대로 직접): {{F번호}} = 값과 기간·건수를 한 번에(예: "광교 빌라는 {{F3}}이에요"), {{F번호.v}} = 값만, {{F번호.s}} = 기간·건수만. 한 문장에서 서로 다른 묶음의 숫자를 섞어 잇지 말고, facts 에 없는 숫자는 쓰지 마세요';
  /** 글의 자리표시 채우기 → { text, bad(못 찾은 자리표시), n(채운 수) } — 못 찾은 자리표시가 든 문장은 뺌(지어낸 숫자 없게) */
  function fill(text, facts) {
    const M = new Map((facts || []).map(f => [S(f.id), f])), bad = []; let n = 0;
    /* F번호가 아닌 중괄호(6회차 s063-1 '{{해당 결과에 facts 번호가 없어 직접 표기: 5.3%}}'가 화면에 그대로): ':' 뒤 값만 남김(그 숫자는 뒤 숫자 확인을 그대로 거침), 값이 없으면 못 찾은 자리표시로 */
    text = S(text).replace(/\{\{(?!\s*F\d+(?:\.(?:v|s|t))?\s*\}\})([^{}]{0,200})\}\}/g, (m, inner) => { const k = inner.lastIndexOf(':'), val = k >= 0 ? inner.slice(k + 1).trim() : ''; return val && /\d/.test(val) ? val : '{{F0}}'; });
    const sub = S(text).replace(/\{\{\s*(F\d+)(?:\.(v|s|t))?\s*\}\}/g, (m, id, part, at, all) => {
      const f = M.get(id); if (!f) { bad.push(m); return '\u0000'; }
      n++;
      if (part === 's') return f.s || ''; if (part === 't') return f.t;
      /* 3.3㎡당 묶음은 값 앞에 기준을 붙임(8회차 l133-1 — '같은 기준 가운데값인 1,184만 원(최근 3개월…)'이 거래가 가운데값 1억 9,952만 원과 같은 기간 대표값 두 개로 읽힘): 바로 앞에 3.3㎡당을 이미 썼으면 그대로 */
      const bs = S(f.basis); if (/3\.3㎡당/.test(bs) && !/(3\.3\s*㎡\s*당|평당|㎡당)[^.!?,\n]{0,14}$/.test(S(all).slice(Math.max(0, at - 24), at)) && !/3\.3㎡당/.test(S(f.v))) return bs + ' ' + ((f.s && part !== 'v' ? `${f.v}(${f.s})` : f.v)) + ((/([건원%호평개월년])$/.exec(S(f.v)) || [])[1] ? '\u0003' + /([건원%호평개월년])$/.exec(S(f.v))[1] + '\u0004' : '');
      /* 값 뒤 단위를 AI 가 한 번 더 붙인 것('{{F1}}건' → '0건(…)건' — P0 qa0408 p0_facts3): 겉 묶음 다음 같은 단위 한 글자는 지움 */
      const u = /([건원%호평개월년])$/.exec(S(f.v)); return (f.s && part !== 'v' ? `${f.v}(${f.s})` : f.v) + (u ? '\u0003' + u[1] + '\u0004' : '');
    }).replace(/\u0003([원건])\u0004(\*\*)?(가|는|를|와|로|라|예요|였)(?=[\s,.!?요어고다]|$)/g, (m, u, b, j) => (b || '') + ({ 가: '이', 는: '은', 를: '을', 와: '과', 로: '으로', 라: '이라', 예요: '이에요', 였: '이었' })[j]).replace(/\u0003(.)\u0004(?:\1(?![수물씩]))?/g, '')
    /* 값을 먼저 쓰고 바로 뒤 괄호에 같은 묶음을 또 쓴 것('2억 6,179만 원이에요(2억 6,179만 원(…))' — P0 qa0408 p0_facts5) → '2억 6,179만 원(…)이에요' */
    let sub2 = sub; for (const f of facts || []) { if (!f || !f.v || !f.s) continue; const e = x => S(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      sub2 = sub2.replace(new RegExp(`${e(f.v)}(\\*\\*)?([가-힣]{0,4})\\(\\s*(?:\\*\\*)?${e(f.v)}(?:\\*\\*)?\\(${e(f.s)}\\)\\s*\\)`, 'g'), (m, b, j) => `${f.v}${b || ''}(${f.s})${j}`); }   // 굵게(**) 표시가 끼어도(7회차 d04-2)
    sub2 = sub2.replace(/(\d\s?(?:만|억)?\s?원)(\([^()]*\))?였/g, (m, w, p) => `${w}${p || ''}이었`).replace(/(\d\s?(?:만|억)?\s?원)(\([^()]*\))?예요/g, (m, w, p) => `${w}${p || ''}이에요`);   // '2억 4,000만 원였어요' → '원이었어요'(받침)
    /* 한 문장에 같은 기간 괄호가 여러 번(P0 s041 '최근 3개월(2026.08.24~2026.11.23 계약) 거래 10건(2026.08.24~…)의 가운데값은 7,500만 원(2026.08.24~… · 10건)'): 처음 한 번만 두고 뒤는 건수만 */
    sub2 = sub2.split('\n').map(l => /^\s*\|/.test(l) ? l : l.split(/(?<=[.!?])(?=\s|$)/).map(sen => { const seen = new Set();
      return sen.replace(/\((\d{4}\.\d{2}\.\d{2}~\d{4}\.\d{2}\.\d{2} 계약)(?:\s*·\s*([^()]*))?\)/g, (m, sp, rest) => { if (!seen.has(sp)) { seen.add(sp); return m; } return rest ? `(${rest})` : ''; }); }).join('')).join('\n');
    if (!bad.length) return { text: sub2, bad, n };
    const out = sub2.split('\n').map(l => /^\s*\|/.test(l) ? (l.indexOf('\u0000') >= 0 ? '' : l) : l.replace(/(^|[^\d])([.!?。])\s+/g, '$1$2\u0001').split('\u0001').filter(x => x.indexOf('\u0000') < 0).join(' ')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    return { text: out, bad, n };
  }
  /* ── 질문 조건 ↔ 도구 조건 대조와 '몇 평' 계산(ChatGPT #914 HOLD 12/28 18:18 — 다른 동·지목·기간 단가로 857평, 두 금액 질문에 한 금액으로 나눈 평수를 AI 정답 앞에 붙임) ──
     화면이 스스로 나누는 것은 '증명될 때'만: 금액 표현이 정확히 하나 · 질문에서 아는 말(지역·종류·조건·몇 평)을 지우면 남는 말이 없음(모르는 말이 있으면 뜻을 추정하지 않음) ·
     도구 조회 조건과 표 이름이 질문과 같음 · AI 답에 평수나 다른 금액 계산이 없음. 하나라도 아니면 붙이지 않고 계산은 AI 몫 */
  const JM = [['전', /(^|\s)밭|지목\s*(은|이|:)?\s*['"‘“(]?\s*전(?![가-힣])/], ['답', /(^|\s)논(?=\s|을|이|은|만|도|으로|$)|지목\s*(은|이|:)?\s*['"‘“(]?\s*답(?![가-힣])/], ['대', /(^|\s)대지(?!\s*(지분|면적|권))|지목\s*(은|이|:)?\s*['"‘“(]?\s*대(?![가-힣])/], ['임야', /임야/], ['잡종지', /잡종지/], ['공장용지', /공장\s*용지/], ['창고용지', /창고\s*용지/], ['과수원', /과수원/]];
  /* 수사 읽기: 숫자 · 고유어(한·석·일곱·열두·스물네) · 한자어(일·육·십이·이십사). 못 읽으면 0. '이 달'(이번 달)처럼 한자어 수사 + 달은 읽지 않음 */
  const NK1 = { 한: 1, 두: 2, 세: 3, 석: 3, 서: 3, 네: 4, 넉: 4, 너: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9 }, NK10 = { 열: 10, 스물: 20, 스무: 20, 서른: 30 }, NS1 = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
  const NUMS = '\\d{1,3}|(?:열|스물|서른)?\\s?(?:다섯|여섯|일곱|여덟|아홉|한|두|세|석|서|네|넉|너)|열|스무|[이삼사오육칠팔구]?십[일이삼사오육칠팔구]?|[일이삼사오육칠팔구]';
  function numKo(x, u) { x = S(x).replace(/\s+/g, ''); if (/^\d+$/.test(x)) return +x; if (NK1[x]) return NK1[x]; if (NK10[x]) return NK10[x];
    const m = /^(열|스물|서른)(.+)$/.exec(x); if (m && NK1[m[2]]) return NK10[m[1]] + NK1[m[2]];
    if (/^달/.test(S(u))) return 0; if (NS1[x]) return NS1[x]; const h = /^(.?)십(.?)$/.exec(x); return h && (!h[1] || NS1[h[1]]) && (!h[2] || NS1[h[2]]) ? (h[1] ? NS1[h[1]] : 1) * 10 + (h[2] ? NS1[h[2]] : 0) : 0; }
  const dongN = d => S(d).replace(/\s+/g, '').replace(/(제?\d+)(동)$/, '$2').replace(/\d+가$/, '');
  /** 글이 말한 조회 조건 → { dongs, jimok, months } (동은 법정동 사전에 있는 것만 — '변동·이동' 같은 낱말을 동으로 읽지 않음) */
  let ALLD = null; const allD = b => { if (!ALLD) ALLD = [].concat(...Object.keys(b.d || {}).map(k => b.d[k])); return ALLD; };
  function saidCond(t, bjd, code, loose) {
    const T = S(t), out = { dongs: [], jimok: [], months: [] }, L = bjd && bjd.d ? (code && bjd.d[code] ? bjd.d[code] : loose ? allD(bjd) : null) : null;   // loose: 시·군·구를 모르면 전국 사전(계산을 막는 쪽으로만 씀)
    if (L) { const set = new Set(L.map(dongN)); for (const m of T.matchAll(/(?:^|[\s,(])([가-힣]{1,6}(?:제?\d{1,2})?(?:동|읍|면|로|가)(?:\d가)?)(?=$|[\s,.?!)]|에|의|은|는|을|를|과|와|이|쪽|근처|토지|땅|아파트|빌라)/g)) { const d = dongN(m[1]); if (/^(변동|이동|활동|행동)$/.test(d) && !/(시|군|구)\s*$/.test(T.slice(0, m.index + m[0].indexOf(m[1])))) continue;   // '가격 변동'
      if (set.has(d) && out.dongs.indexOf(d) < 0) out.dongs.push(d); } }
    JM.forEach(([k, re]) => { if (re.test(T)) out.jimok.push(k); });
    const mo = (n, u) => { const v = numKo(n, u); return v > 0 ? (/년|해/.test(u) ? v * 12 : v) : 0; };
    for (const m of T.matchAll(new RegExp(`(최근|지난|직전)\\s*(${NUMS})\\s*(개월|달|년|해)`, 'g'))) out.months.push(mo(m[2], m[3]));
    for (const m of T.matchAll(new RegExp(`(?<![가-힣\\d])(${NUMS})\\s*(개월|달|년)\\s*(동안|간(?=\\s|의|$)|기준|치|이내)`, 'g'))) out.months.push(mo(m[1], m[2]));
    if (/(최근|지난)\s*반\s*년/.test(T)) out.months.push(6);
    out.months = out.months.filter((x, i, a) => x && a.indexOf(x) === i); return out; }
  /** 한글 수사로 말한 기간이 있음('열두 달'·'서너 달'·'이십사 개월') */
  const periodSaid = t => new RegExp(`(?<![가-힣\\d])(?:${NUMS}|서너|두세|너댓|몇)\\s*(?:개월|달|년)(?!\\s*(?:에\\s*한|마다))`).test(S(t));
  const FARM = ['전', '답', '과수원'];
  /* ── 도구 조회를 막아도 되는 '확실한 조건'만(ChatGPT #914 HOLD 12/28 22:00 — '최근 3개월 말고 최근 열두 달'의 뺀 기간을 조건으로 읽어 AI 의 맞는 조회를 막음) ──
     뜻은 AI 가 이해함. 코드는 증명될 때만 막음: ① 그 조건을 말한 표현이 정확히 하나이고 값까지 읽힘 ② 부정·전환·비교 말 없음 ③ 그 표현 뒤에 남은 말이 모두 아는 말(지역·종류·거래 자료·보여 달라는 말).
     하나라도 아니면 null → 막지 않고 AI 인자 그대로 조회 */
  const SWAP = /(말고|말구|말아|아니|아닌|대신|제외|빼|않|없|(^|\s)(안|못)\s|보다|바꿔|바꾸|바꿀|이미|방금|아까|봤|됐|비교|각각|또는|혹은|다른|더\s)/;
  const TJ = '(?:은|는|이|가|을|를|의|에|로|으로|만|치|간|좀)?', TN = '(?:국토교통부|실거래가|실거래|거래가|거래량|거래|매매가|매매|전세|월세|전월세|시세|가격|단가|땅값|값|건수|자료|내역|목록|흐름|추이|순위|평균|중간값|가운데값|가운데|대표값|기준|기간|동안|이내|토지|땅|밭|논|대지|임야|잡종지|과수원|농지|공장용지|창고용지|용지|지목|전|답|대|아파트|빌라|다세대|연립|오피스텔|단독주택|단독|다가구|상가|건물|통건물|꼬마빌딩|빌딩|공장|창고|주택|면적|금액|예산|평당|3\\.3㎡당|㎡당|높은|낮은|비싼|싼|순|곳|동|수|최근|총|약)';
  const TV = '(?:알려|보여|찾아|조회해|정리해|뽑아|말해|봐|부탁해|부탁|궁금해|궁금|얼마|얼마야|얼마예요|얼마인지|어때|어떻게|돼|되나|몇|평|몇평|살|있어|있나|있을까|수|좀|줘|주세요|줄래|요|해줘|해)';
  const TOKEN = new RegExp(`^(?:${TN}+${TJ}|${TV}+(?:요|주세요|줘요?|줄래요?|드려요)?|\\d[\\d,.]*(?:억|천|백|만|원|㎡|평|건|개|곳|위|년|개월|달)*(?:이면|으로|로|이하|이상|짜리|면)?|[가-힣]{1,6}\\d{0,2}(?:시|군|구|동|읍|면|도|리)${TJ})$`), SIDO = /^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)(시|도)?$/;
  function tailKnown(tail, args) { const rg = [args && args.region, args && args.gu, args && args.dong].filter(x => typeof x === 'string').join(' ').split(/\s+/).filter(Boolean);
    return S(tail).replace(/^(간|치)?(의|은|는|만|으로|로)?(?=\s|$)/, ' ').replace(/[?？!.,~()'"‘’“”]/g, ' ').split(/\s+/).filter(Boolean).every(w => TOKEN.test(w) || SIDO.test(w) || (w.length >= 2 && rg.some(x => x.indexOf(w) === 0))); }
  /** 이번 말에서 증명된 조건 하나 → { months | jimok | dong } 마다 값 또는 null */
  function sureCond(t, bjd, code, args) {
    const T = S(t), out = { months: null, jimok: null, dong: null }; if (SWAP.test(T)) return out;
    const ok1 = (i, len) => tailKnown(T.slice(i + len), args);
    /* 기간: 기간으로 보이는 표현을 넉넉히 세어 하나뿐이고, '최근 N개월'로 읽히며, 바로 뒤가 '전·뒤'(3개월 전)가 아닐 때 */
    const all = [...T.matchAll(new RegExp(`(?:${NUMS}|몇|반|수)\\s*(?:개월|달|년|해|주|분기)(?![가-힣]*구)|올해|작년|재작년|지난\\s*해|이번\\s*(?:달|해)|상반기|하반기|분기|전체\\s*기간`, 'g'))];
    const P = [...T.matchAll(new RegExp(`(?:최근|지난|직전)\\s*(?:(${NUMS})\\s*(개월|달|년)|(반)\\s*년)`, 'g'))];
    if (all.length === 1 && P.length === 1) { const m = P[0], v = m[3] ? 6 : numKo(m[1], m[2]) * (m[2] === '년' ? 12 : 1), rest = T.slice(m.index + m[0].length);
      if (v > 0 && !/^\s*(전|뒤|후)(?![가-힣])/.test(rest) && ok1(m.index, m[0].length)) out.months = v; }
    const C = saidCond(T, bjd, code);
    if (C.jimok.length === 1) { const js = [...T.matchAll(/(?:^|[\s,·\/'"‘“(])(전답|논밭|전|답|대지|대|논|밭|임야|산지|잡종지|공장\s*용지|창고\s*용지|목장\s*용지|과수원|농지)(?=$|[\s,.?!·\/'"’”)]|은|는|이|가|을|를|만|의|인|과|와|랑|으로|로|도|땅)/g)];
      if (js.length === 1 && ok1(js[0].index, js[0][0].length)) out.jimok = C.jimok[0]; }
    if (C.dongs.length === 1) { const ds = [...T.matchAll(/(?:^|[\s,(])([가-힣]{1,6}(?:제?\d{1,2})?(?:동|읍)(?:\d가)?|[가-힣]{2,6}(?:로|면|가)(?:\d가)?)(?![가-힣]*(?:시|군|구)(?:\s|$))/g)].filter(m => !/(이면|으로|(은|는|를|을|에|자)?가|하면|되면|지면)$/.test(m[1]) || dongN(m[1]) === C.dongs[0]);
      if (ds.length === 1 && dongN(ds[0][1]) === C.dongs[0] && ok1(ds[0].index, ds[0][0].length)) out.dong = C.dongs[0]; }
    return out; }
  /** 도구 인자가 이번 질문의 확실한 동·지목·기간과 다르면 다시 부르게 할 안내 글(같거나 확실하지 않으면 '') */
  function argConflict(name, args, t, bjd, code) {
    if (!/^(area_trades|nonres_rank|trade_volume|region_lease|region_rank)$/.test(name) || !args) return '';
    const C = sureCond(t, bjd, code, args), bad = [];
    if (C.dong && typeof args.dong === 'string' && args.dong && dongN(args.dong) !== C.dong && S(t).replace(/\s+/g, '').indexOf(dongN(args.dong)) < 0) bad.push(`동은 '${C.dong}'(보낸 값 '${args.dong}')`);
    if (C.jimok && args.jimok && C.jimok !== args.jimok && !(args.jimok === 'farm' && FARM.indexOf(C.jimok) >= 0)) bad.push(`지목은 '${C.jimok}'(보낸 값 '${args.jimok}')`);
    if (C.months && +args.months > 0 && C.months !== +args.months) bad.push(`기간은 최근 ${C.months}개월(보낸 값 ${args.months}개월)`);
    return bad.length ? `이번 질문의 조건과 다른 자료라 쓰지 않았어요 — ${bad.join(', ')}. 질문의 조건으로 고쳐 다시 불러 주세요` : ''; }
  const manV = v => { const x = S(v).replace(/,/g, ''), e = /(\d+(?:\.\d+)?)\s*억/.exec(x), w = /(?:억\s*)?(\d+(?:\.\d+)?)\s*만/.exec(x), n = (e ? +e[1] * 1e4 : 0) + (w ? +w[1] : 0); return n > 0 ? n : 0; };
  const PYQ = /(몇\s*평|몇\s*(㎡|제곱)|평\s*(정도|쯤)?\s*(살|사|되|돼)|면적은?\s*(얼마|어느))/;
  const KMAP = { apt: ['apt'], villa: ['villa'], offi: ['offi'], house: ['house'], comm: ['shop', 'comm'], bldg: ['building', 'bldg'], land: ['land'], factory: ['factory'] };
  /** 금액이 하나뿐이고 질문의 나머지가 모두 아는 말일 때만 그 금액(만 원) */
  function onlyMoney(q, moneys, places) {
    const all = (moneys || []).filter(m => m && +m.v > 0); if (all.length !== 1) return 0;   // 같은 값이라도 두 번 말하면 둘
    const m = all[0], end = m.i + S(m.s).length;
    if (!/^\s*원?\s*(?:정도|쯤|가량)?\s*(?:이하|이내)?\s*(?:이면|면|이라면|라면|인데|으로|로|가지고|갖고|있으면|이\s*있으면|짜리|몇)/.test(q.slice(end))) return 0;
    let x = ' ' + q.slice(0, m.i) + ' ' + q.slice(end).replace(/^\s*원?\s*(?:정도|쯤|가량)?\s*(?:이하|이내)?\s*(?:이면|면|이라면|라면|인데|으로는?|로는?|가지고|갖고|이?\s*있으면|짜리)?/, ' ') + ' ';
    (places || []).slice().sort((a, b) => S(b).length - S(a).length).forEach(p => { if (S(p).length >= 2) x = x.split(p).join(' '); });
    x = x.replace(/[?？!.,~()'"‘’“”]/g, ' ').replace(/(최근|지난|직전)?\s*(\d{1,3}|[한일두이세삼네사오육십]|반)\s*(개월|달|년)\s*(동안|간|기준|치|이내)?/g, ' ')
      .replace(/몇\s*(평|㎡|제곱미터|제곱)\s*(정도|쯤)?(이나|을|를|이|까지|짜리)?/g, ' ').replace(/(살|구할|매입할|구입할|가능할?)\s*수\s*(있어요?|있을까요?|있나요?|있니|있지|있는지)?/g, ' ')
      .replace(/\s(그럼|그러면|혹시|대충|대략|약|총|예산|매입|매수|구입|토지|땅|밭|논|대지|임야|잡종지|과수원|농지|지목|전|답|대|아파트|빌라|다세대|연립|오피스텔|단독주택|단독|다가구|상가|건물|통건물|꼬마빌딩|공장|창고|주택|집|면적|기준|단가|시세|가격|정도|매매|거기|거기서|그곳|이곳|이\s*지역|그\s*지역|여기|여기서|살까요?|돼요?|되나요?|될까요?|되지|사|가능해요?|알려\s*줘요?|알려\s*주세요|계산해\s*줘요?|얼마나|얼마|어느)(은|는|이|가|을|를|의|에|에서|도|로|으로)?(?=\s)/g, ' $1_ ').replace(/[가-힣\s]+?_/g, ' ')
      .replace(/\s(은|는|이|가|을|를|의|에|에서|도|쪽|살|사)(?=\s)/g, ' ').replace(/\s+/g, '');
    return x ? 0 : +m.v; }
  /** 이번 도구 결과 중 질문 조건과 맞는 3.3㎡당 값 → { one 묶음 } | { rng 묶음들 } | null.
      o: { q, results, prev 앞 사용자 말(최신 먼저), kinds 질문 종류, regionOk(args) 지역 대조, bjd, code } */
  function unitFor(o) {
    const cur = saidCond(o.q, o.bjd, o.code, 1), old = k => { for (const p of o.prev || []) { const c = saidCond(p, o.bjd, o.code, 1); if (c[k].length) return c[k]; } return []; };
    const dongs = cur.dongs.length ? cur.dongs : old('dongs'), jimok = cur.jimok.length ? cur.jimok : old('jimok'), months = cur.months;
    const PSAID = /(\d+\s*(개월|달|년)|올해|작년|재작년|지난\s*(해|달)|이번\s*달|한\s*달|반\s*년|일\s*년|분기|전체\s*기간)/.test(o.q); if (PSAID && !months.length) return null;   // 기간을 말했는데 몇 개월인지 못 읽음
    if (dongs.length > 1 || jimok.length > 1 || months.length > 1) return null;
    const OKA = { area_trades: /^(kind|deal|region|dong|months|jimok)$/, nonres_rank: /^(kind|region|dong|jimok|metric|n|limit|price_max)$/ };
    let rng = null;
    for (const x of o.results || []) {
      if (!x || !x.r || !x.r.ok || !OKA[x.tool]) continue; const a = x.args || {}, full = v => v != null && v !== '' && !(Array.isArray(v) && !v.length);
      if (Object.keys(a).some(k => full(a[k]) && !OKA[x.tool].test(k))) continue;   // 면적·가격대·용도처럼 질문에 없는 조건으로 좁힌 자료
      if (a.deal && a.deal !== 'sale' || !o.regionOk(a) || (a.price_max != null && +a.price_max !== o.money)) continue;
      if ((o.kinds || []).length && a.kind && !(o.kinds || []).some(k => (KMAP[k] || [k]).indexOf(S(a.kind)) >= 0)) continue;
      if (dongs.length ? dongN(a.dong || '') !== dongs[0] : (full(a.dong) && S((o.prev || []).join(' ') + o.q).indexOf(dongN(a.dong)) < 0)) continue;
      if (jimok.length && a.jimok !== jimok[0]) continue;
      if (months.length ? +a.months !== months[0] : full(a.months)) continue;
      const T = ((x.r.tradeTables || []).find(g => g && Array.isArray(g.months))) || null, cap = S(T && T.cap), capJ = (/\((전|답|대|임야|잡종지|공장용지|창고용지|과수원)\)/.exec(cap) || [])[1], head = S(x.r.value && x.r.value.head) + ' ' + S(x.r.value && x.r.value.note);
      if (dongs.length && ((cap && dongN(cap).indexOf(dongs[0]) < 0 && cap.indexOf(dongs[0]) < 0) || /전체로\s*(보여|넓)/.test(head))) continue;   // 동 거래가 없어 시·군·구 전체로 넓힌 표
      if (jimok.length && capJ && capJ !== jimok[0]) continue;
      const fs = factsOf(x.tool, x.r) || [], per = months.length ? (months[0] % 12 ? months[0] + '개월' : months[0] / 12 + '년') : '';
      const top = fs.find(f => /3\.3㎡당/.test(S(f.basis || f.t)) && /^최근\s/.test(S(f.t)) && /가운데값/.test(S(f.t)) && !/(연면적|대지권)/.test(S(f.t)));
      const what = [a.region, a.dong, a.jimok ? `지목 ${a.jimok}` : ''].filter(Boolean).join(' ');
      if (top && manV(top.v)) { if (per && S(top.t).replace(/\s+/g, '').indexOf('최근' + per) !== 0) continue; return { one: top, what }; }
      const rk = fs.filter(f => /^\d+위 .*3\.3㎡당 가운데값/.test(S(f.t)) && manV(f.v)); if (rk.length >= 2 && !rng && !(per && !rk.every(f => S(f.s).replace(/\s+/g, '').indexOf('최근' + per) === 0))) rng = { rng: rk, what }; }
    return rng; }
  const pyIn = body => /(?<![\d.])\d[\d,]*(?:\.\d+)?\s*평(?!당|형|짜리\s*집)/.test(S(body)) || /(?<![\d.,])(?!3\.3\s*㎡)\d[\d,]*(?:\.\d+)?\s*(?:㎡|제곱미터)/.test(S(body));
  /** 평수 문장 → 글 또는 ''. o 는 unitFor 와 같고 money·body·moneysOf(글) 가 더 있음 */
  function pySentence(o) {
    if (!PYQ.test(S(o.q)) || !o.money || pyIn(o.body)) return '';
    const U = unitFor(o); if (!U) return ''; const fs = U.one ? [U.one] : U.rng, ps = fs.map(f => manV(f.v)), lo = Math.min(...ps), hi = Math.max(...ps);
    const known = new Set([o.money]); (o.results || []).forEach(x => { try { (o.moneysOf(JSON.stringify([x.r && x.r.value, x.r && x.r.tradeTables])) || []).forEach(m => known.add(+m.v)); } catch (e) {} });
    if ((o.moneysOf(S(o.body)) || []).some(m => +m.v > 0 && !known.has(+m.v)) || /(?<![\d.,])0\s*원/.test(S(o.body))) return '';   // AI 가 다른 금액(합계·남은 돈)을 셈한 답
    const n = v => v.toLocaleString('ko-KR'), py = p => n(Math.round(o.money / p)), sq = p => n(Math.round(o.money / p * 3.305785)), bs = U.what ? ` 단가는 ${U.what} 자료 기준이에요.` : '';
    return (U.one ? `${won(o.money)}을 ${S(U.one.t).replace(/\s*가운데값$/, '')} 가운데값 ${U.one.v}${U.one.s ? `(${U.one.s})` : ''}으로 나누면 약 ${py(lo)}평(약 ${sq(lo)}㎡)이에요.`
      : lo === hi ? `${won(o.money)}을 3.3㎡당 ${won(lo)}으로 나누면 약 ${py(lo)}평이에요.` : `${won(o.money)}을 앞서 본 곳들의 3.3㎡당 ${won(lo)}~${won(hi)}으로 나누면 약 ${py(hi)}~${py(lo)}평(약 ${sq(hi)}~${sq(lo)}㎡)이에요.`) + bs; }
  const API = { factsOf, fill, USE, BUILD, fullSpan, saidCond, sureCond, periodSaid, argConflict, onlyMoney, unitFor, pyIn, pySentence, PYQ };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_FACTS = API;
})(typeof window !== 'undefined' ? window : globalThis);
