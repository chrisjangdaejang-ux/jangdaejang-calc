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
  const API = { factsOf, fill, USE, BUILD, fullSpan };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_FACTS = API;
})(typeof window !== 'undefined' ? window : globalThis);
