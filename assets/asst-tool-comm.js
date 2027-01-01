/* 내 비서 도구 — 상가·건물 시세(대표값)(12/26 운영 재시험 · 대표 지시: '강남구 역삼동 상가 매매 시세'에 '높은 거래 5건' 순위로 답하던 것)
   지도 상가·건물 동 말풍선과 같은 자료·같은 기준(assets/map-bld.js unitMed · bldmap-core stat):
     자료 = 공개 상가·건물 지도 파일 bmap/{구}.json(국토교통부 상업업무용 매매 실거래) · 기간 = 최근 3년(지도 기본) · 직거래 포함·지분 거래 제외 ·
     3.3㎡당 가운데값 = 구분상가·사무실은 전용면적, 통건물은 대지면적 기준(둘을 섞지 않고 거래가 많은 쪽 — 지도와 같음, 사용자가 종류를 말하면 그 종류) · 3건 미만이면 값 없음.
   근거로 최근 거래를 한 건씩(동·용도·면적·층·금액·3.3㎡당·계약일) — 지번은 국토교통부가 가려 보여 주지 않음(자료에도 없음).
   브라우저 window.JDJ_XCOMM · node require(시험: node tools/comm-price-test.js) */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const BC = E => (E && E.BMAPC) || root.JDJ_BMAPC || req('./bldmap-core.js');
  const won = m => { m = Math.round(+m || 0); const e = Math.floor(m / 1e4), r = m % 1e4; return !m ? '0원' : (e && r ? `${e.toLocaleString('ko-KR')}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e.toLocaleString('ko-KR')}억 원` : `${r.toLocaleString('ko-KR')}만 원`); };
  const dot = d => { const s = String(d || ''); return s.length >= 8 ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}` : s; };
  const sq = v => (+v > 0 ? (Math.round(+v * 10) / 10).toLocaleString('ko-KR') : '-');
  /* 거래 목록(trade-list periodFrom)과 같은 기간 계산 — 끝 날 포함 N개월 전 다음 날부터(그 파일을 불러오면 지도 자료 합치기가 바뀌어 여기서 따로) */
  function pFrom(to, months) { const t = String(to || ''); if (t.length < 8) return ''; const y = +t.slice(0, 4), m = +t.slice(4, 6) - 1, d = +t.slice(6, 8), eom = new Date(Date.UTC(y, m + 1, 0)).getUTCDate() === d;
    const st = new Date(Date.UTC(y, m - months, 1)), last = new Date(Date.UTC(st.getUTCFullYear(), st.getUTCMonth() + 1, 0)).getUTCDate(); st.setUTCDate((eom ? last : Math.min(d, last)) + 1);
    return String(st.getUTCFullYear()) + String(st.getUTCMonth() + 1).padStart(2, '0') + String(st.getUTCDate()).padStart(2, '0'); }
  const KIND_T = { c: '구분상가·사무실(호실)', g: '통건물(건물 한 채)' };

  async function codeOf(a, E) {
    if (/^\d{5}$/.test(String(a.code || ''))) return String(a.code);
    const G = E && E.G, ex = G && G.extract && a.region ? G.extract(String(a.region) + (a.dong ? ' ' + a.dong : ''), { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] }) : null;
    return ex && ex.region && ex.region.code && /^\d{5}$/.test(ex.region.code) ? ex.region.code : '';
  }

  const CBm = E => (E && E.CBLD) || root.JDJ_CBLD || req('./comm-bldg.js');
  /* 구분상가 건물 하나(대표 12/26 05:02 '지번을 가지고 있는 구분상가는 정확한 정보를') — 지도 구분상가 건물 카드와 같은 자료(comm/{구}.json units)·같은 계산(assets/comm-bldg.js stat) */
  async function commBldg(a, E, code) {
    const CB = CBm(E); if (!CB) return null;
    const [doc, offi] = await Promise.all([Promise.resolve(E.loadNR('comm', code)).catch(() => null), Promise.resolve(E.loadNR('offi', code)).catch(() => null)]);
    if (!doc || !Array.isArray(doc.units)) return null;
    const names = new Map(); for (const u of (offi && offi.units) || []) if (u && u.d && u.j && u.n) names.set(u.d + '|' + u.j, { name: u.n });
    const list = CB.buildings(doc, code, names), q = `${a.dong ? a.dong + ' ' : ''}${a.bldg}`, hit = CB.find(list, q);
    if (!hit.length) return { ok: false, why: 'nomatch', value: { msg: `'${q}' 구분상가(집합건물) 거래를 찾지 못했어요 — 통건물·공장은 국토교통부가 지번을 가려 건물로는 찾을 수 없어요` } };
    const b = hit[0], st = b.st, ttl = CB.title(b) + (b.name ? `(${b.dong} ${b.jibun})` : '');
    const R = CB.rows(b), recent = R.slice(0, 5), span = `${dot(st.first)}~${dot(st.last)} 계약`;
    /* 대표 시세는 지도 건물 카드와 같은 st.rp(comm-bldg stat — 시·군·구 마지막 계약일부터 3개월 5건부터, 아니면 최근 1년, 둘 다 없으면 없음) · 3년(st.um)은 흐름 참고만 */
    const rp = st.rp && st.rp.um != null ? st.rp : null, rpSpan = rp && rp.from ? `${dot(rp.from)}~${dot(rp.to)} 계약` : '';
    const head = rp ? `${ttl} 구분상가(집합건물) 시세 — ${rp.label}(${rpSpan}) 전용 3.3㎡당 가운데값 ${won(rp.um)}(일반 거래 ${rp.n}건)${rp.why ? ` · ${rp.why}` : ''} · 최근 거래 ${dot(st.last)} ${won(st.lastAmt)}`
      : `${ttl} 구분상가(집합건물) — ${(st.rp && st.rp.why) || '최근 1년 일반 거래가 적어'} 시세(가운데값)를 내지 않았어요 · 최근 3년 거래 ${st.np}건은 흐름 참고용 · 최근 거래 ${dot(st.last)} ${won(st.lastAmt)}`;
    const line = r => `${dot(r.date)} · ${r.floor != null ? r.floor + '층 · ' : ''}전용 ${sq(r.area)}㎡ — ${won(r.amt)}${r.up ? ` (3.3㎡당 ${won(r.up)})` : ''}${r.share ? ' · 지분' : ''}${r.direct ? ' · 직거래' : ''}`;
    return { ok: true, value: { place: ttl, kind: 'c', kind_t: KIND_T.c, bldg: { dong: b.dong, jibun: b.jibun, name: b.name || '' }, unit_med: rp ? Math.round(rp.um) : null, unit_basis: '전용', total_med: rp && rp.tmed != null ? Math.round(rp.tmed) : null, rp: st.rp || null, unit_med_3y: st.um != null ? Math.round(st.um) : null,
        n: st.np, n_all: st.n, span, last: st.last, last_amt: st.lastAmt, head, rows: recent.map(line), same_as_map: '지도 구분상가 건물 카드와 같은 자료·같은 계산', others: hit.slice(1, 4).map(x => CB.title(x) + ' ' + x.dong + ' ' + x.jibun) },
      tbl: { cap: `${ttl} 최근 호실 거래 ${recent.length}건`, head: ['계약일', '층', '전용㎡', '거래가', '전용 3.3㎡당'], rows: recent.map(r => [dot(r.date) + (r.share ? ' (지분)' : ''), r.floor != null ? r.floor + '층' : '-', sq(r.area), won(r.amt), r.up ? won(r.up) : '-']) },
      basis: [head, '국토교통부 상업업무용 매매 실거래(집합) · 최근 3년 · 직거래 포함·지분 거래 제외 · 3.3㎡당 = 금액 ÷ 전용면적 × 3.305785'],
      asOf: `국토교통부 상업업무용 부동산 매매 실거래 · 자료 ${String(doc.to || '').slice(0, 4)}.${String(doc.to || '').slice(4, 6)}까지 · 구분상가는 국토교통부가 지번을 공개해요`,
      assume: ['같은 건물이라도 층·호실 크기에 따라 값 차이가 커요'], src: [{ t: '국토교통부 실거래가 공개시스템(상업업무용)', url: 'https://rt.molit.go.kr/' }] };
  }

  async function commPrice(a, E) {
    const C = BC(E); if (!C || !E || !E.loadNR) return { ok: false, why: 'nodata' };
    const code = await codeOf(a, E);
    if (code && a.bldg) { const r = await commBldg(a, E, code); if (r) return r; }
    if (!code) return { ok: false, why: 'need', need: ['region'], ask: { key: 'region', t: '어느 시·군·구(동)의 상가·건물 시세를 볼까요?', why: '이걸 여쭤보는 이유: 상가 값은 구·동마다 몇 배씩 달라요' } };
    const doc0 = await Promise.resolve(E.loadNR('bmap', code)).catch(() => null);
    const TLX = (E && E.TL) || root.JDJ_TLIST;   // 이번 달 신고 거래까지(지도 동 말풍선과 같은 자료 — bldmap-core withRecent)
    const doc = doc0 && C.withRecent && TLX ? await C.withRecent(doc0, code, TLX).catch(() => doc0) : doc0;
    if (!doc) return { ok: false, why: 'nodata', value: { msg: '이 지역 상가·건물 거래 자료를 불러오지 못했어요' } };
    const to = String(doc.to || '');
    let list = C.filter(C.decode(doc), { types: { c: true, g: true }, years: 3, to });
    const dong = a.dong ? String(a.dong).replace(/\s+/g, '') : '';
    if (dong) { const DL = dong.split(','), dl = list.filter(d => DL.some(x => String(d.dong || '').replace(/\s+/g, '').indexOf(x) === 0)); if (dl.length) list = dl; else return { ok: false, why: 'nomatch', value: { msg: `${dong}에는 최근 3년 상가·건물 매매 신고가 없어요 — 구 전체로 볼까요?` } }; }
    /* 통건물 묶음(g)에서 공장·창고(flag 4)는 뺌(지도 담당 12/27 — 천안 서북구 통건물 대지 245만은 공장 10건이 섞인 값, 빼면 466만) · 공장은 상가 시세가 아니라 area_trades kind factory 로 */
    const nAll0 = list.length;   // 지도 말풍선 건수(공장 포함 상가·건물 전체)
    if (C.isInd) list = list.filter(d => !(d.k === 'g' && C.isInd(d)));
    const nc = list.filter(d => d.k === 'c').length, ng = list.length - nc;
    const k = a.type === 'building' ? 'g' : a.type === 'shop' ? 'c' : ng > nc ? 'g' : 'c';
    /* 3.3㎡당 가운데값에 쓴 거래 = bldmap-core unitRows(지도·카드와 같은 함수) — 통건물 대지면적은 지분 거래도 산 몫이라 포함, 구분상가 전용은 지분 제외(12/26 08:18) */
    const L = list.filter(d => d.k === k), P = L.filter(C.plain), v = C.stat(L, 'p', 'l'), U = C.unitRows(L, 'p', 'l'), ush = U.filter(d => !C.plain(d)).length;
    const unT = `${U.length}건${ush ? `(지분 ${ush}건 포함)` : ''}`, few = C.fewNote(U.length);
    const place = `${String(doc.gn || a.region || '').trim()}${dong ? ' ' + dong : ''}`.trim() || '이 지역';
    const basisT = k === 'g' ? '대지' : '전용';
    const dates = P.map(d => +d.date).filter(Boolean).sort((x, y) => x - y);
    const span = dates.length ? `${dot(dates[0])}~${dot(dates[dates.length - 1])} 계약` : '';
    /* 대표값은 공용 계산 하나(rep-core — 대표 12/27 '입력 검색·지도·AI 같은 계산'): 원자료 = 거래 목록과 같은 tx 행(이번 달 신고분 포함), 기간 SSOT, 구분상가 전용·지분 제외 / 통건물 대지(+연면적).
       4회차 s070: 세종 구분상가 comm_price 1,449만(57건) ≠ 거래 목록 1,538만(56건) — 지도 파일 묶음과 거래 목록 행이 달라 갈리던 것. tx 행을 못 받으면 예전 계산(지도 파일) 그대로 */
    let REPv = null;
    { const RP = (E && E.REP) || root.JDJ_REP || req('./rep-core.js'), AV = root.JDJ_AVIEW || req('./asst-view.js');
      if (RP && AV && AV.tradesFor && E.loadAux) { let X = null; try { X = await AV.tradesFor(k === 'g' ? 'bldg' : 'comm', { code, dong: dong || '', raw: 1, months: 12 }, E); } catch (e) { X = null; }
        const all = X && Array.isArray(X.all) ? X.all : null;
        if (all && all.length) { const t1 = String((all.tx && all.tx.last) || '').replace(/\D/g, ''), t2 = RP.lastDay(all), to = t1 > t2 ? t1 : t2, win = RP.window(to), rows = Array.isArray(X.rows) && X.rows.length ? X.rows : (dong ? [] : all);
          const P = rows.length ? RP.commPpy(rows, k, win, { minV: 3 }) : null;   // 지도(bldmap-core recent)와 같은 '3건부터'
          if (P && P.lead) { const bk = b => b ? { months: b.m, from: b.from, to: b.to, n: b.n, v: b.v, amt: b.amt, amtN: b.amtN } : null;
            REPv = P; REPv._to = to; } } } }
    if (v == null && !REPv) return { ok: true, value: { place, kind: k, n: P.length, head: `${place} ${KIND_T[k]} 최근 3년 매매가 ${P.length}건뿐이라 가운데값을 내지 않았어요(3건 이상일 때만)`, rows: [] },
      basis: [`국토교통부 상업업무용 매매 실거래 · 최근 3년 · 지분 거래 제외`], asOf: `자료 ${to.slice(0, 4)}.${to.slice(4, 6)}까지` };
    const tmed = C.median(P.map(d => d.amt));
    /* 시세 근거 사례에 공장·창고 용도 거래는 넣지 않음(질문 해결 판정 10회차 c3 — '해운대구 상가 시세' 사례에 '재송동 공장 전용 104㎡') — 공장·창고는 area_trades kind factory 로 */
    const recent = P.filter(d => !(C.isInd && C.isInd(d)) && !/(공장|창고)/.test(String(d.use || ''))).sort((x, y) => y.date - x.date || y.amt - x.amt).slice(0, 5);
    const line = d => { const u = C.unitPrice(d, 'p', 'l'); return `${d.dong} · ${d.use || (k === 'g' ? '건물' : '상가')} — ${k === 'g' ? `대지 ${sq(d.land)}㎡ · 연면적 ${sq(d.area)}㎡` : `전용 ${sq(d.area)}㎡${d.floor != null ? ` · ${d.floor}층` : ''}`} — ${won(d.amt)}${u ? ` (${basisT} 3.3㎡당 ${won(u)})` : ''} — ${dot(d.date)} 계약${d.flag & 1 ? ' · 직거래' : ''}`; };
    /* 건수 기준을 지도 말풍선과 같게 보여 줌(12/26 운영 대조: 지도 역삼동 '682건 · 전용 3.3㎡당 5,044만' vs 비서 '481건') — 말풍선 건수는 그 동의 상가·건물 전체 거래(통건물·지분 포함),
       3.3㎡당 값은 거래가 많은 쪽(구분상가 일반 거래) 기준. 두 숫자를 같이 밝혀 화면끼리 같은 기준으로 읽히게 */
    const nAll = nAll0;
    /* 기간 하나 규칙(SSOT — 평가 1회차 12/26: 제주 상가 comm_price 3년 1,039만 vs 거래 목록 3개월 786만): '최근 시세'는 시·군·구 공개 자료 마지막 계약일부터 3개월(거래 목록·지도 bandRecent 와 같은 규칙),
       1년·3년(지도 말풍선 기본)은 이름을 붙여 따로. 3개월이 3건 미만이면 1년 값을 대표로(밝힘) */
    /* 기간 하나 규칙(지도 담당 #763·#767 공용 함수 — 지도 동 말풍선·건물 카드와 같은 값): 끝 날 = 시·군·구 전체 마지막 계약일(C.lastDay), 3개월 일반 거래 5건부터 3개월, 아니면 최근 1년, 둘 다 없으면 대표값 없음(3년 값을 대표로 내지 않음) */
    let endD = C.lastDay ? C.lastDay(doc) : 0, RC = C.recent ? C.recent(L, endD, 'p', 'l') : null;
    if (REPv) { const bk = b => b ? { months: b.m, from: b.from, to: b.to, n: b.n, v: b.v, amt: b.amt, amtN: b.amtN } : null; RC = { lead: bk(REPv.lead), m3: bk(REPv.m3), y1: bk(REPv.y1), label: REPv.label, why: REPv.why }; endD = +REPv._to; }
    const cv = x => x ? { months: x.months, from: x.from, to: x.to, n: x.n, unit_med: x.v != null ? Math.round(x.v) : null } : null;
    const tot = x => { if (!x || !x.from || !x.to) return x; if (REPv) { const b = [REPv.m3, REPv.y1].find(z => z && z.from === x.from && z.to === x.to); if (b) return Object.assign({}, x, { total_med: b.amt != null ? Math.round(b.amt) : null, total_n: b.amtN }); } const Q = P.filter(d => +d.date >= +x.from && +d.date <= +x.to), m = Q.length ? C.median(Q.map(d => d.amt)) : null; return Object.assign({}, x, { total_med: m != null ? Math.round(m) : null, total_n: Q.length }); };   // 기간마다 거래가 가운데값·건수를 같은 묶음에(3회차 m16·l041 — 3년 거래가 가운데값·건수를 3개월 값에 붙이던 것)
    const P3 = tot(cv(RC && RC.m3)), P12 = tot(cv(RC && RC.y1)), P36 = { months: 36, from: dates.length ? String(dates[0]) : '', to: String(endD || ''), n: U.length, unit_med: v != null ? Math.round(v) : null, total_med: tmed != null ? Math.round(tmed) : null };
    const lead = RC && RC.lead ? cv(RC.lead) : null, ps = x => C.periodSpan ? C.periodSpan(x) : '';
    const head = lead ? `${place} ${KIND_T[k]} 시세 — ${RC.label}(${ps(lead)}) ${basisT} 3.3㎡당 가운데값 ${won(lead.unit_med)}(${lead.n}건)${RC.why ? ` · ${RC.why}` : ''}${lead.months === 3 && P12 && P12.unit_med != null ? ` · 최근 1년 ${won(P12.unit_med)}(${P12.n}건)` : ''}${few ? ' · ' + few : ''} · 3년 상가·건물 전체 거래 ${nAll}건(지도 말풍선 건수)`
      : `${place} ${KIND_T[k]} — 최근 1년 일반 거래가 ${P12 ? P12.n : 0}건뿐이라 시세(가운데값)를 내지 않았어요(3건부터) · 최근 3년 거래 ${U.length}건은 흐름 참고용 · 3년 상가·건물 전체 거래 ${nAll}건`;
    const FL = REPv && REPv.floor && REPv.floor.lead && REPv.floor.lead.m === (lead && lead.months) ? REPv.floor : null;   // 통건물·공장: 대지 기본 + 같은 기간 연면적 3.3㎡당(참고)
    const headX = FL ? head.replace(/(가운데값 [^()]+\(\d+건\))/, `$1 · 같은 기간 연면적 3.3㎡당 ${won(Math.round(FL.v))}(${FL.n}건, 참고)`) : head;
    const other = k === 'c' ? ng : nc;
    return { ok: true, rep: REPv ? 'rep-core' : undefined,
      value: { place, kind: k, kind_t: KIND_T[k], unit_med: lead ? lead.unit_med : null, unit_basis: basisT, unit_n: lead ? lead.n : 0, periods: { m3: P3, y1: P12, y3: P36 }, lead_months: lead ? lead.months : 0, end_day: endD ? String(endD) : '', use: '첫 문장은 head 그대로 — 시세는 최근 3개월(5건 미만이면 최근 1년, 기간 이름 붙여서). periods.y3(3년)는 값 흐름 설명에만 쓰고 시세라고 부르지 않기', unit_med_3y: v != null ? Math.round(v) : null, unit_n_3y: U.length, unit_share_n: ush, few_note: few || null, total_med_3y: tmed != null ? Math.round(tmed) : null, n_3y: P.length, bundle: '숫자 결합 규칙: 건수·기간·값은 periods 의 같은 묶음(m3·y1·y3)에서만 함께 쓰기 — 3개월 값에 3년 건수·3년 거래가 가운데값(total_med_3y·n_3y)을 붙이지 않기', n_all: nAll, span, other_kind_n: other, head: headX, unit_med_floor: FL ? Math.round(FL.v) : undefined, unit_floor_n: FL ? FL.n : undefined, rows: recent.map(line), same_as_map: '지도 상가·건물 말풍선과 같은 기준' },
      tbl: { cap: `${place} ${KIND_T[k]} 최근 거래 ${recent.length}건(시세 근거)`, head: ['계약일', '동·용도', '면적', '거래가', `${basisT} 3.3㎡당`], rows: recent.map(d => { const u = C.unitPrice(d, 'p', 'l'); return [dot(d.date) + (d.flag & 1 ? ' 직거래' : ''), `${d.dong} · ${d.use || '-'}`, k === 'g' ? `대지 ${sq(d.land)}㎡ · 연면적 ${sq(d.area)}㎡` : `전용 ${sq(d.area)}㎡${d.floor != null ? ` · ${d.floor}층` : ''}`, won(d.amt), u ? won(u) : '-']; }) },
      basis: [headX, `최근 3년 거래가 가운데값 ${tmed != null ? won(tmed) : '-'}(${P.length}건) · 직거래 포함·지분 거래 제외${k === 'g' ? ' · 대지 3.3㎡당은 지분 거래도 산 몫의 대지면적으로 넣음' : ''} · ${k === 'g' ? '통건물은 대지면적' : '구분상가·사무실은 전용면적'} 기준(지도 말풍선과 같음)`].concat(other ? [`같은 기간 ${k === 'c' ? '통건물' : '구분상가·사무실'} 거래 ${other}건은 기준이 달라 따로 봐요`] : []),
      asOf: `국토교통부 상업업무용 부동산 매매 실거래 · 자료 ${doc.toDay ? dot(doc.toDay) + ' 계약분' : to.slice(0, 4) + '.' + to.slice(4, 6)}까지 · 통건물 지번은 국토교통부가 가려 보여 주지 않아요`,
      assume: ['상가는 위치·층·용도에 따라 값 차이가 커요 — 가운데값은 그 지역 거래의 가운데이지 특정 호실의 값이 아니에요'],
      src: [{ t: '국토교통부 실거래가 공개시스템(상업업무용)', url: 'https://rt.molit.go.kr/' }],
      quick: [[`${place} ${k === 'c' ? '통건물' : '구분상가'} 시세도 알려 줘`, k === 'c' ? '통건물 시세' : '구분상가 시세'], [`${place} 상가 임대료·공실률은?`, '임대료·공실률']] };
  }

  const DEFS = {
    comm_price: { t: '상가·건물 시세(대표값) — 3.3㎡당 가운데값·기간·건수 + 최근 거래 한 건씩',
      d: "'○○ 상가 시세·상가 얼마·사무실 시세·꼬마빌딩 시세'처럼 상가·건물 값을 물으면 이 도구(거래가 높은 순 순위 nonres_rank 가 아님). 지도 상가·건물 말풍선과 같은 기준. region 시·군·구, dong 동(말했을 때만), type shop 구분상가·사무실 · building 통건물(말했을 때만). 답 첫 문장에 3.3㎡당 가운데값·기간·건수, 근거로 최근 거래를 rows 그대로(지번 없음). 구분상가(집합건물) 건물 이름이나 지번('역삼동 ○○○-○ 상가', '○○타워 상가 시세')을 말하면 bldg 에 그 이름·지번(동은 dong) — 그 건물 호실 거래·전용 3.3㎡당 가운데값·최근 거래(지도 구분상가 건물 카드와 같음). 통건물·공장은 국토교통부가 지번을 가려 건물 단위가 없어요.",
      args: { region: { type: 'str' }, code: { type: 'code' }, dong: { type: 'str', max: 12 }, type: { type: 'enum', opts: ['shop', 'building'] }, bldg: { type: 'str', max: 30 } },
      run: commPrice }
  };
  const API = { DEFS, commPrice, commBldg };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_XCOMM = API;
})(typeof window !== 'undefined' ? window : globalThis);
