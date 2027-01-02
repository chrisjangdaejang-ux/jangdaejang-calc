/* 집예보 AI 답 보기 공용 함수(assets/asst-view.js — 12/26 v2·v1 분리: 대표 '정상 질문을 가로채는 기존 규칙 완전 제거')
   예전에는 assets/assistant-hybrid.js(v1 규칙 경로) 안에 있던 '답 화면 다듬기' 함수를 글자 그대로 옮겼어요(동작 변화 없음).
   규칙(미리 분류·미리 답·강제 카드)이 아니라 도구 결과를 화면에 놓는 함수만:
   · dupTbl·stripDupMd·stripCalcDupMd — 도구 표와 같은 AI 본문 표 빼기
   · autoTrades·tradesFor·TRADE_KIND·KIND_SAID — 최근 거래 표(공용 목록 trade-list.js)
   · leaseStats — 매매·전월세 짝 통계(도구 region_lease)
   · CALC_Q·calcViewsOf — 계산 과정 카드
   쓰는 곳: assets/assistant-v2.js(v2 답) · assets/assistant-tools.js(area_trades·region_lease 도구) · assets/assistant-hybrid.js(v1 — 같은 함수를 빌려 씀).
   v2 는 assistant-hybrid.js 를 부르지 않음(시험 tools/v2-no-v1-test.js) */
(function (root) {
  'use strict';
  const dOf = r => { const T = TLS(); return T && T.rowDong ? T.rowDong(r) : r.dong; };   // 건물을 가르는 동 이름: 새 연도 파일은 읍·면과 리가 따로라 리까지(1/2 — 다른 리의 같은 지번·이름을 한 건물로 묶지 않게)
  const TLS = () => root.JDJ_TLIST || (typeof require === 'function' ? (() => { try { return require('./trade-list.js'); } catch (e) { return null; } })() : null);
  const ARK = () => root.JDJ_ARANK || (typeof require === 'function' ? (() => { try { return require('./asst-rank.js'); } catch (e) { return null; } })() : null);
  /** 도구 표와 AI 본문 표가 같은 대상을 두 번 보여 주는지(engine #333 처분 B8 · #489 대전 — 규칙 표 + AI 표가 같은 단지 목록): 도구 표 첫 칸 이름 중 2곳 이상(또는 전부)이 AI 본문 마크다운 표 줄에 있으면 true */
  function dupTbl(tbl, text) {
    if (!tbl || !Array.isArray(tbl.rows) || !tbl.rows.length) return false;
    const rows = String(text || '').split('\n').filter(l => /^\s*\|.*\|\s*$/.test(l) && !/^\s*\|[\s:|-]+\|\s*$/.test(l));
    if (rows.length < 2) return false;
    const nz = x => String(x || '').replace(/\*\*/g, '').replace(/\([^)]*\)/g, '').replace(/[\s·›>]/g, ''), body = rows.map(nz).join('\n');
    const names = tbl.rows.map(r => { const w = String(r && r[0] || '').replace(/^\d+\.\s*/, '').replace(/\([^)]*\)/g, '').trim().split(/\s+/); const last = w.pop() || ''; return nz(last.length >= 3 ? last : (w.pop() || '') + last); }).filter(x => x.length >= 3);   // 첫 칸의 단지 이름(앞 순위 번호·구·동 빼고 마지막 낱말)
    const hit = names.filter(n => body.indexOf(n) >= 0 || body.indexOf(n.slice(0, Math.max(3, Math.min(8, n.length)))) >= 0).length;
    return hit >= Math.min(2, names.length);
  }
  /** 같은 단지를 다룬 AI 본문 마크다운 표(와 바로 위 '정렬:' 줄)를 뺌 — 도구 표(검증된 숫자·정렬 기준·화면 맨 앞 자리)를 하나만 남김(engine #333 처분 B8 · 12/23 매트릭스 2회차: 송파 순위 표가 거래 표 뒤로 밀림) */
  /* AI 가 계산표(calcView)와 같은 금액을 본문 표로 또 쓰면 뺌(운영 12/23 '해운대 오피스텔 3억 취득세' — 계산표 + '세금 구성' 표 두 개). 표의 금액 칸이 2개 이상이고 모두 계산표에 있을 때만 */
  function stripCalcDupMd(text, cvs) {
    const norm = x => String(x == null ? '' : x).replace(/[\s*]/g, ''), have = [];
    (cvs || []).forEach(c => c && [].concat(c.result ? [c.result] : [], c.rows || [], c.inputs || []).forEach(x => x && have.push(norm(x.value))));
    const L = String(text || '').split('\n'), isRow = l => /^\s*\|.*\|\s*$/.test(l), out = [];
    for (let i = 0; i < L.length; i++) {
      if (!isRow(L[i])) { out.push(L[i]); continue; }
      let j = i; while (j < L.length && isRow(L[j])) j++;
      const money = [].concat(...L.slice(i, j).map(l => l.split('|').map(norm))).filter(c => /^-?[\d,.]+(억|만)?[\d,]*(만)?원$/.test(c) || /^-?\d[\d,]*억(\d[\d,]*만)?원$/.test(c));
      const dup = money.length >= 2 && money.every(c => have.some(h => h.indexOf(c) >= 0));
      if (dup) { while (out.length && !out[out.length - 1].trim()) out.pop(); if (out.length && /^\s*(?:#{1,4}\s*|\*\*)?[^|]{0,20}(?:\*\*)?\s*$/.test(out[out.length - 1]) && !/[.?!요다]$/.test(out[out.length - 1].trim())) out.pop(); }
      else out.push(...L.slice(i, j));
      i = j - 1;
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n');
  }
  function stripDupMd(text, tbl) {
    const L = String(text || '').split('\n'), isRow = l => /^\s*\|.*\|\s*$/.test(l), out = [];
    for (let i = 0; i < L.length; i++) {
      if (!isRow(L[i])) { out.push(L[i]); continue; }
      let j = i; while (j < L.length && isRow(L[j])) j++;
      const block = L.slice(i, j).join('\n');
      if (dupTbl(tbl, block)) { while (out.length && !out[out.length - 1].trim()) out.pop(); if (out.length && /^\s*(?:\*\*)?\s*정렬\s*[:：]/.test(out[out.length - 1])) out.pop(); }
      else out.push(...L.slice(i, j));
      i = j - 1;
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n');
  }
  /* ---------- 최근 거래 자동 덧붙임(calc #411) ----------
     도구 인자의 종류 → 공용 목록 종류(assets/trade-list.js KINDS). 토지·공장·상권 임대·청약은 개별 계약 공개 목록이 없거나(토지) 거래가 아니라(청약) 붙이지 않음 */
  const TRADE_KIND = {
    trade_volume: { apt: 'apt', villa: 'villa', off: 'offi', shop: 'comm', building: 'bldg', house: 'house', house_rent: 'hrent', presale: 'presale', bunyang: 'presale', ipju: 'presale' },
    nonres_rank: { building: 'bldg', shop: 'comm', offi: 'offi', villa: 'villa', house: 'house' },
    region_rank: { '': 'apt' }, price_trend: { '': 'apt' }, villa_gap: { '': 'villa' }
  };
  async function autoTrades(results, E, months, q) {
    const L = TLS(), AR = ARK(); if (!L || !AR || !E || !E.loadAux) return null;
    /* 질문과 관계없는 거래 표 막기(12/25 사용자 점검 #654-5: 가평 '땅값만 따로 알려줘'·'?'에 '가평군 아파트 기간별 거래' 표가 붙던 것):
       질문 글이 있으면 ① 글자가 거의 없는 말('?'·'응')에는 붙이지 않고 ② 질문이 말한 부동산 종류와 표 종류가 다르면 붙이지 않음 */
    if (q != null) { const qs = String(q || ''), core = qs.replace(/[^가-힣A-Za-z0-9]/g, '');
      if (core.length < 3 && !/^(응|네|예|어|그래|좋아|ㅇㅇ)/.test(core)) return null;   // '응·네'는 바로 앞 제안(거래 흐름 볼까요?)에 대한 답 — 그대로
      q = qs; }
    const R = (results || []).filter(x => x && x.tool);
    if (R.some(x => x.tool === 'cy_scores' || x.tool === 'chungyak')) return null;   // 청약 답에는 매매 거래 표를 붙이지 않음(대표 12/20 정정)
    let hit = R.filter(x => x.r && x.r.ok && TRADE_KIND[x.tool]).map(x => ({ x, k: TRADE_KIND[x.tool][String((x.args || {}).kind || '')] })).filter(o => o.k).pop();
    /* 시세 도구(market_lookup — 짧은 질문 q 하나)도 지역·종류가 분명하면 같은 최근 거래 표(engine #333 매트릭스 3회차: '삼산동 아파트 최근 실거래 알려줘'에 표 0개 — #411 거래 답 원칙) */
    if (!hit) { const m = R.filter(x => x.tool === 'market_lookup' && x.r && x.r.ok && x.args && x.args.q).pop();
      if (m) { const q = String(m.args.q), rent = /(전세|월세|전월세|임대)/.test(q);
        const k = /오피스텔/.test(q) ? (rent ? 'orent' : 'offi') : /(빌라|다세대|연립)/.test(q) ? (rent ? 'vrent' : 'villa') : /(단독|다가구)/.test(q) ? (rent ? 'hrent' : 'house') : /(상가|건물|빌딩|토지|땅|공장|창고|분양권|입주권)/.test(q) ? '' : (rent ? 'rent' : 'apt');
        const dm = /([가-힣]{1,6}\d?(?:동|읍|면|가))(?=\s|$)/.exec(q.replace(/(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)\S*\s*/, ''));
        if (k) hit = { x: { tool: 'market_lookup', args: { region: q.replace(/(아파트|오피스텔|빌라|다세대|연립|단독주택|단독|다가구|매매|전세|월세|전월세|시세|실거래|최근|거래|가격|얼마|알려\s*줘|어때|요즘)\S*/g, ' ').replace(/\s+/g, ' ').trim(), dong: dm ? dm[1] : '' } }, k }; } }
    if (!hit) return null;
    if (q != null) { const said = KIND_SAID.filter(([re]) => re.test(q)).reduce((a, [, ks]) => a.concat(ks), []); if (said.length && said.indexOf(hit.k) < 0) return null; }
    /* 묻지 않은 거래 종류는 붙이지 않음(#654 값 일치 2차 12/27: '청주 흥덕구 오피스텔 전세'에 매매 표·매매 최근 5건이 붙던 것) — 전세·월세만 물으면 전월세 표만, 매매만 물으면 매매 표만 */
    if (q != null) { const RENT_K = { rent: 1, orent: 1, vrent: 1, hrent: 1 }, rq = /(전세|월세|전월세|보증금|임대료|세입)/.test(q), sq = /(매매|매수|매도|사면|살\s*때|집값|팔|실거래가|수익률|갭)/.test(q);
      if (rq && !sq && !RENT_K[hit.k]) return null; if (sq && !rq && RENT_K[hit.k]) return null; }
    return tradesFor(hit.k, Object.assign({}, hit.x.args || {}, months ? { months } : {}), E);
  }
  /* 질문 속 부동산 종류 → 붙여도 되는 거래 표 종류(trade-list KINDS 열쇠) */
  const KIND_SAID = [[/(땅|토지|임야|농지|대지|전원주택|집\s*지)/, ['land']], [/(상가|사무실|구분\s*상가)/, ['comm']], [/(건물|빌딩|꼬마)/, ['bldg']], [/(공장|창고)/, ['factory']],
    [/(단독|다가구)/, ['house', 'hrent']], [/(빌라|다세대|연립)/, ['villa', 'vrent']], [/오피스텔/, ['offi', 'orent']], [/(분양권|입주권)/, ['presale']], [/아파트/, ['apt', 'rent']]];
  /** 색인에 적힌 공개 자료 마지막 계약일(YYYYMMDD) — 분양권은 아래에서 to 를 해제 뺀 날로 바꿔 넣음(trade-list silvLast) */
  function endOfIdx(K, idx) {
    const d8 = x => { const s = String(x == null ? '' : x).replace(/\D/g, ''); return s.length === 8 ? s : ''; };
    return !idx ? '' : d8(idx.to);
  }
  /** 연도 파일을 받을 첫 날(그 해 1월 1일) — since(달력 기간)가 있으면 그 해, 아니면 자료 끝 날(오늘보다 늦으면 오늘)부터 거꾸로 max(말한 기간, 15개월) */
  function loadFrom(L, K, idx, months, since, today) {
    if (/^\d{8}$/.test(String(since || ''))) return String(since).slice(0, 4) + '0101';
    const now = String(today || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)).replace(/\D/g, '').slice(0, 8), end = endOfIdx(K, idx), to = end && end < now ? end : now;
    return String(L.periodFrom(to, Math.max(15, months || 0))).slice(0, 4) + '0101';
  }
  /** 기간표 칸마다 '그 값을 낸 거래 수' — 표의 중간값과 같은 계산(trade-list summary)에서. 단가는 면적이 확인된 거래만, 총액은 지분을 뺀 거래만이라 전체 거래 수와 다름 → asst-facts 가 값 옆에 이 건수를 붙임 */
  function colCounts(L, k, rows, g, to) {
    const K = L.KINDS[k], e = to || (rows[0] && rows[0].date) || '';
    return g.months.map(m => { const f = L.periodFrom(e, m), s = L.summary(k, rows.filter(r => r.date >= f && r.date <= e));
      return K.rent ? [null, s.n, s.jn, s.wn] : K.sup ? [null, s.n, s.mn, s.sn, s.un] : K.landFirst ? [null, s.n, s.mn, s.lun, s.un] : [null, s.n, s.mn, s.un].concat(K.land ? [s.lun] : []); });
  }
  /** 종류(trade-list KINDS)·지역(region)·동(dong) → 최근 거래 표 묶음(기간별 거래 수·중간값 + 최근 계약) | null — 도구 area_trades 도 같은 함수(engine #333 실거래 도구화) */
  async function tradesFor(k, a, E) {
    const L = TLS(), AR = ARK(); if (!L || !AR || !E || !E.loadAux || !L.KINDS[k]) return null;
    const ix = await AR.ixOf(E).catch(() => null); if (!ix) return null;
    const hit = { k };
    let code = /^\d{5}$/.test(String(a.code || '')) ? String(a.code) : '';
    if (!code) { const rg = AR.regionOf(String(a.region || '') + ' ' + String(a.dong || ''), ix); if (rg && rg.kind === 'sgg' && Array.isArray(rg.codes) && rg.codes.length === 1) code = rg.codes[0];
      else if (rg && rg.kind === 'sido') { const cs = Object.keys(ix.sgg || {}).filter(c => (ix.sgg[c] || {}).sido === rg.name); if (cs.length === 1) code = cs[0]; } }   // 시·군·구가 하나뿐인 시·도(세종)
    /* 구가 여럿인 시 + 동('전주시 효자동'): 법정동 사전으로 그 동(효자동1가… 포함)이 있는 구 하나로(12/26 연속 대화) */
    if (!code && a.dong) { const rg = AR.regionOf(String(a.region || ''), ix), cs = rg && rg.kind === 'sgg' && Array.isArray(rg.codes) ? rg.codes : [];
      if (cs.length > 1) { const B = root.JDJ_BJD || (E.bjd ? await Promise.resolve(E.bjd()).catch(() => null) : null) || (typeof require === 'function' ? (() => { try { return require('./bjd.json'); } catch (e) { return null; } })() : null);
        const ent = B && B.d ? (Array.isArray(B.d) ? B.d : Object.entries(B.d)) : [], st = String(a.dong).trim().replace(/동$/, '');
        const hitC = st.length >= 2 ? cs.filter(c => ((ent.find(x => String(x[0]) === String(c)) || [])[1] || []).some(d => L.dongHit(String(d), String(a.dong).trim()) === 1)) : [];   // 이름 앞부분만 같은 다른 동('사파동' ↔ '사파정동')은 아님(6번 전국 채점 1/2)
        if (hitC.length === 1) code = hitC[0]; } }
    if (!code) return null;   // 시·도 전체·여러 구는 목록이 너무 넓어 붙이지 않음(답의 순위 표가 대신)
    const K = L.KINDS[hit.k];
    /* 원자료 전체 연도별 파일(tx, calc #454)이 있는 종류는 같은 공용 읽기(loadTx)로 최근 1년 — 검색 화면(trades/)과 같은 자료 */
    /* 고객이 말한 기간(months — 대표 12/24 22:17 기간 고르기 단추·'최근 3년')만큼 연도 파일을 받음(기본 최근 1년 = 작년 1월부터) */
    const mo = Math.round(+a.months) >= 1 && Math.round(+a.months) <= 120 ? Math.round(+a.months) : 0;
    /* 받을 첫 해 = 공개 자료 끝 날(색인의 마지막 계약일)에서 거꾸로 센 기간의 첫 날이 든 해. '올해 − 1년'으로 정하면 1월에는 자료가 아직 지난해 12월까지라 최근 1년의 앞쪽(2025.12.27~31)이 통째로 빠졌음.
       표에는 어떤 기간을 골라도 최근 1년 줄이 있고, 1년 전 같은 3개월 비교(yoy)까지 세려면 15개월이 필요 */
    const getJ = p => Promise.resolve(E.loadAux(p)).catch(() => null), useTx = !!((K.tx || K.silv) && L.loadTx);
    const idx = useTx ? await getJ(K.silv ? 'silv/' + code + '/index' : 'tx/' + K.tx + '/' + code).then(async j => (j && K.silv ? Object.assign({}, j, { to: (await L.loadIdx(hit.k, code, { idx: j, getJ })).to }) : j)) : null; let from0 = loadFrom(L, K, idx, mo, a.since, E.today);
    let all = useTx ? await L.loadTx(hit.k, code, { idx: idx || undefined, getJ, getBin: E.getBin, from: from0 }).catch(() => null) : null;
    /* 못 받은 해: 끝 해를 못 받았으면 이 자료로 '최근 거래'를 세지 않음(옛 목록이나 '자료 없음'으로) · 앞쪽 해면 그다음 해부터 센 값이라고 밝힘(아래 loadedFrom). 달력 기간(since)은 rangeTables 가 해마다 따로 밝힘 */
    const lost = all && all.tx && Array.isArray(all.tx.fail) ? all.tx.fail.map(String).sort() : [];
    if (lost.length && !a.since && lost[lost.length - 1] >= String(endOfIdx(K, idx) || '').slice(0, 4)) all = null;
    /* 가운데 해를 못 받았으면 끝 날부터 이어지는 해의 거래만 남김(ChatGPT #1028 HOLD: 2025년만 못 받은 36개월이 '2026.01.01부터 센 값'이라면서 2024년까지 731건을 셈 — 실제 375건).
       아래의 값·건수·가운데값·기간 글자·최근 계약·raw 를 받는 계산이 모두 이 묶음 하나를 씀 */
    const cutFrom = lost.length && !a.since && all && all.tx ? `${+lost[lost.length - 1] + 1}0101` : '';
    if (cutFrom) { const tx = all.tx; all = all.filter(r => String(r.date) >= cutFrom); all.tx = tx; }
    if (!all || !all.length) {
      if (K.txOnly) return null;
      const [d1, d2] = await Promise.all([E.loadAux(K.file(code)), K.file2 ? E.loadAux(K.file2(code)) : null, (K.sup || K.supA) && L.preSupply ? L.preSupply(code, p => Promise.resolve(E.loadAux(p))) : null]);
      /* 구 파일이 없거나 그 종류 거래가 안 담긴 곳(부여군 오피스텔 — 1년 48건)은 같은 종류의 연도별 원자료로 — '목록을 찾지 못했어요'로 끝나던 것 */
      all = d1 ? L.rowsOf(hit.k, d1, d2, code) : [];
      if (!all.length) { const t = { apt: 'apt', offi: 'offi', rent: 'rent', vrent: 'vrent', orent: 'orent' }[hit.k], ix1 = t ? await getJ('tx/' + t + '/' + code) : null; if (ix1) from0 = loadFrom(L, K, ix1, mo, a.since, E.today); all = ix1 ? await L.loadTx(hit.k, code, { tx: t, idx: ix1, getJ, getBin: E.getBin, from: from0 }).catch(() => null) : null; if (!all || all.miss || !all.length) return null; }
    }
    let dong = /^(?:[가-힣0-9]{1,8}[읍면] )?[가-힣0-9]{1,10}[동리가로읍면](,(?:[가-힣0-9]{1,8}[읍면] )?[가-힣0-9]{1,10}[동리가로읍면]){0,11}$/.test(String(a.dong || '').trim()) ? String(a.dong).trim() : '';
    if (!dong && String(a.dong || '').trim()) return null;   // 읽지 못한 동 이름이면 말없이 시·군·구 전체로 답하지 않음(1/2 '애월읍 하귀1리'가 제주시 전체로 나가던 것)
      // 여러 법정동(행정동을 푼 'a동,b동')도
    if (dong && L.riFill) all = await L.riFill(hit.k, code, all, dong, getJ).catch(() => all);
    let rows = L.filter(all, { dong }); const dWant = dong, DW = { wide: rows.wide || [], part: rows.part || [] }, riSay = L.dongSay(DW, dWant); if (DW.wide.length) dong = L.dongName(DW, dWant);   // 리를 가를 수 없는 자료: 읍·면 전체로 답하고 그렇게 밝힘
    if (a.sub) { const sb = String(a.sub), okS = r => String(r.sub || '') === sb || String(r.sub || '').replace(/지$/, '') === sb, kp = rows.capped, kd = rows.pend; rows = rows.filter(okS); if (kp) rows.capped = kp; if (kd) rows.pend = kd; }   // 토지 지목(대·전·답… — 3회차 qa0607 '지목 대인 토지')
    /* 면적 조건(v2 질문 해결 판정 10회차 — '수유동 전용 59㎡대 아파트 최근 6개월'에 모든 면적 거래를 보여 주던 것): amin·amax(전용·연면적 ㎡, 끝 포함)를 주면 그 면적 거래만으로
       기간 표·대표값·건수·최근 계약을 같이 냄(기간 끝 날은 그대로 시·군·구 공개 자료 끝 날). 그 면적 거래가 없으면 빈 묶음 + areaNone(다른 면적 거래 수) — 다른 면적으로 대신하지 않음 */
    const amin = +a.amin > 0 ? +a.amin : 0, amax = +a.amax > 0 ? +a.amax : 0;
    const pk = typeof a.pick === 'function' ? a.pick : null;   // 아파트 평형대(공급면적 기준)처럼 전용 범위로 못 고르는 조건
    if ((amin || amax || pk) && rows.length) { const n0 = rows.length, cp = rows.capped, pd = rows.pend; if (pk) { rows = rows.filter(pk); if (cp) rows.capped = cp; if (pd) rows.pend = pd; } else rows = L.filter(rows, { amin: amin || undefined, amax: amax || undefined }); if (!rows.length && !a.raw) { const E0 = []; E0.areaNone = { other: n0 }; return E0; } }
    /* 거래 줄만 달라는 계산(상가 시세·전세가율·수익률)은 '최근 1년·3년'이라고 이름 붙이므로, 그 기간에 못 받은 해가 있으면 줄을 주지 않음(일부만으로 낸 값을 그 기간 값이라고 하지 않게) */
    if (a.raw && cutFrom) { const e0 = [endOfIdx(K, idx), String((all[0] && all[0].date) || '')].sort().pop(); if (cutFrom > L.periodFrom(e0, mo || 12)) return null; }
    /* 기간 끝 날(trade-list periodEnd 한 곳): 시·군·구 마지막 계약일, 그게 전국 자료의 끝보다 석 달 넘게 오래됐으면 전국 자료의 끝 */
    const txK = K.silv ? 'silv' : K.tx || { apt: 'apt', offi: 'offi', rent: 'rent', vrent: 'vrent', orent: 'orent' }[hit.k], eAll = (await L.allEnd(txK, getJ).catch(() => '')) || L.lastOfMonth([ix.dataTo, (ix.months || []).slice(-1)[0]].map(x => String(x || '')).sort().pop());
    const PE = L.periodEnd(L.dataEnd([all.tx && all.tx.last, all[0] && all[0].date]), eAll), to = PE.to;
    if (a.raw) return { to, eAll, last: PE.last, stale: PE.stale, code, gu: ((ix.sgg || {})[code] || {}).name || '', sd: ((ix.sgg || {})[code] || {}).sido || '', all, rows, dong, want: dWant, ri: riSay };
    if (!rows.length) return null;
    /* 셀 수 있는 첫 날: 연도 파일은 받은 첫 해 1월 1일(자료 시작이 더 늦으면 그날), 공개 파일은 가장 오래된 계약 달의 1일 — 고른 기간이 더 길면 표에 'O부터 센 값'으로 밝힘 */
    const fst = all.tx ? String(all.tx.first || '') : '', od = all.length ? String(all[all.length - 1].date || '') : '';
    const loadedFrom = all.tx ? [fst, from0, cutFrom].sort().pop() : (od ? od.slice(0, 6) + '01' : '');
    /* 기간 끝 날 = 공개 자료 끝 날(검색 화면 trades/ 와 같음 — 연도 파일 색인의 to, 없으면 그 시·군·구 전체에서 가장 최근 계약일). 동 안 마지막 계약일부터 세면
       '최근 1년'이 화면과 달라지던 것(#654 값 일치 점검 C: 개포동 단독 AI 12건 · 검색 화면 11건) */
/* to 는 위 periodEnd */
    const G = L.groups(hit.k, rows, Object.assign({ g: code, gu: ((ix.sgg || {})[code] || {}).name || '', dong, months: mo || undefined, loadedFrom, last: PE.last, to: /^\d{8}$/.test(to) ? to : undefined }, cutFrom && cutFrom > L.periodFrom(to, mo || 12) ? { from: cutFrom } : {}, amin ? { amin } : {}, amax ? { amax } : {}));
    if (Array.isArray(G) && riSay) G.ri = riSay;
    if (Array.isArray(G) && DW.part.length) G.unk = m => { const f = L.periodFrom(to, m); return all.filter(r => r.ri === '' && DW.part.indexOf(String(r.dong).trim()) >= 0 && r.date >= f && r.date <= to).length; };   // 그 읍·면에서 어느 리인지 모르는 거래 수(기간마다)
    if (Array.isArray(G) && rows[0]) G.lastRow = L.dateKo(rows[0].date);
    if (Array.isArray(G) && PE.stale) { const t2k = G.find(g => g && !Array.isArray(g.months)); if (t2k) t2k.cap = `참고 — 마지막 거래(${L.dateKo(PE.last)}) 무렵 계약 · 최근 시세가 아니에요`;
      G.stale = `자료의 끝(${L.dateKo(PE.to)})에서 본 최근 3개월에는 거래가 없어요. 마지막 거래는 ${L.dateKo(PE.last)}이에요(그 무렵 거래는 참고로만 — 최근 시세·건수로 말하지 마세요). `; G.last = PE.last; }
    if (Array.isArray(G)) G.forEach(g => { if (g && Array.isArray(g.months)) { g.cn = colCounts(L, hit.k, rows, g, /^\d{8}$/.test(to) ? to : '');
        /* 기간 칸의 날짜도 실제로 센 날짜로('최근 3년 2024.01.11~'이 아니라 '2026.01.01~') */
        if (cutFrom) g.rows.forEach((row, i) => { if (L.periodFrom(to, g.months[i]) < cutFrom) row[0] = `${String(row[0]).split('\n')[0]}\n${L.dateKo(cutFrom)}~${cutFrom.slice(0, 4) === to.slice(0, 4) ? L.dateKo(to).slice(5) : L.dateKo(to)}`; });
        if (cutFrom && typeof g.note === 'string') g.note += ` ${lost.join('·')}년 자료를 지금 받지 못해 ${L.dateKo(cutFrom)} 뒤 계약만 셌어요(그 전 거래가 없다는 뜻이 아니에요).`; }
      /* 연도 파일로 모두 센 답에 '구 전체 최근 30건 안에서 찾은 값'이라는 옛 목록 안내가 붙던 것(경주 단독 88건을 모두 세고도) */
      if (g && !rows.capped && typeof g.note === 'string') g.note = g.note.replace(/ 공개 자료에 담긴 구 전체 최근 \d+건 안에서 찾은 값이에요\./, ''); });
    if ((amin || amax || pk) && Array.isArray(G)) { const lab = String(a.alabel || '') || `${amin ? Math.round(amin * 10) / 10 + '㎡' : ''}~${amax ? Math.round(amax * 10) / 10 + '㎡' : ''}`, Kt = K.t || '';
      G.forEach(g => { if (g && typeof g.cap === 'string') g.cap = Kt && g.cap.indexOf(Kt) >= 0 ? g.cap.replace(Kt, `${Kt} ${lab}`) : `${g.cap} · ${lab}`; if (g) { const R = a.arange || {}; g.area_band = { lo: R.lo || amin || null, hi: R.hi || amax || null, loEx: R.loEx || 0, hiEx: R.hiEx || 0, label: lab }; } }); }
    return G;
  }
  /** 달력 기간 거래(대표 12/31 15:51): AI 가 정한 칸 그대로 — k 자료 종류 · from·to 기간 · 동 또는 단지·건물 이름(name, 정확히 맞는 것만) · 면적(AB) · 지목·용도(sub) · 전세/월세(lease).
      대상을 못 찾거나 여럿이면 다른 대상·지역 전체로 바꾸지 않고 후보를 돌려줌. 결과에는 이 기간 값만(최근 N개월 값을 섞지 않음) */
  const nmKey = x => String(x || '').replace(/\([^)]*\)/g, '').replace(/\s+/g, '').replace(/아파트$/, '');
  /** 거래 줄에 준공연도(by)·세대수(hh) 붙이기 — 국토부 신고·건축물대장·K-apt 값 그대로(대표 12/31 17:25 '준공연도가 왜 자료에 없지?' — 자료에는 있는데 거래 줄로 옮길 때 버리던 것).
      아파트: 전월세 파일의 준공 + 점수 파일(sNN)·시설 파일(fac)의 준공·세대수 · 오피스텔·빌라: 시세 파일 · 단독·상가·건물·공장: 거래 줄에 이미 있음. 못 찾은 거래는 비워 둠(짐작 없음) */
  /* 보조 파일 읽기 규칙(12/31 QA 뒤 새로 씀): 원본 줄은 여기서 한 번만 읽어 { c 구코드, d 동, j 지번, n 이름, by 준공, hh 세대수 } 로 바꾸고, 아래에서는 그 값만 씀.
     값 규칙은 모든 파일 같음 — 글자는 글자만, 구코드는 숫자 5자리(글자·수 모두 같은 글자로), 연도·세대수는 범위 안 정수만(수 또는 숫자 글자). 비어 있음(null·undefined·0·'')은 '모름', 그 밖의 모양은 틀린 줄 → 그 파일은 '다 받음'이 아님 */
  const BAD = {}, vTxt = (x, may) => (typeof x === 'string' && (may || x.trim()) ? x : BAD), vLot = x => (x == null ? '' : typeof x === 'string' ? x : Number.isInteger(x) && x >= 0 ? String(x) : BAD),
    vCode = x => ((typeof x === 'string' && /^\d{5}$/.test(x)) || (Number.isInteger(x) && x >= 10000 && x <= 99999) ? String(x) : BAD),
    vInt = (lo, hi) => x => { if (x == null || x === '' || x === 0) return null; const n = typeof x === 'number' ? x : typeof x === 'string' && /^\d{1,6}$/.test(x) ? +x : NaN; return Number.isInteger(n) && n >= lo && n <= hi ? n : BAD; }, vYear = vInt(1900, 2100), vHh = vInt(1, 50000);
  const obj = x => !!x && typeof x === 'object' && !Array.isArray(x), sc = x => (x == null || typeof x !== 'object' ? {} : obj(x) ? x : BAD);   // 점수 칸(u[9])은 1·null 이면 값 없음
  const AUX = {
    rent: { k: 'units', f: u => { const x = u[u.length - 1]; return { d: vTxt(u[0]), n: vTxt(u[1], 1), j: vLot(u[3]), by: obj(x) ? vYear(x.by) : null }; }, arr: 1 },
    offi: { k: 'units', f: u => ({ d: vTxt(u.d), n: vTxt(u.n, 1), j: vLot(u.j), by: vYear(u.by) }) },
    villa: { k: 'b', f: b => ({ d: vTxt(b.d), n: vTxt(b.n, 1), j: vLot(b.j), by: vYear(b.y) }) },
    score: { k: 'units', f: u => { const x = sc(u[9]); return x === BAD ? { d: BAD } : { c: vCode(u[0]), d: vTxt(u[1]), n: vTxt(u[2]), j: vLot(u[8]), by: vYear(x.by), hh: vHh(x.hh) }; }, arr: 1 }
  };
  /** 파일이 '원래 없는 지역'인지(오피스텔이 없는 군 등) — 색인에 그 구가 있고 그 종류가 0곳일 때만. 색인을 못 받으면 '못 받음'으로 봄 */
  async function noFile(E, p) {
    const m = /^(rent\/v|rent\/o|offi)\/(\d{5})$/.exec(p); if (!m || !E.loadNR) return false; let I = null; try { I = await E.loadNR(m[1] === 'offi' ? 'offi' : 'rent', 'index'); } catch (e) { I = null; }
    const g = I && obj(I.sgg) && I.sgg[m[2]]; if (!obj(g)) return false; return m[1] === 'offi' ? !g.n : obj(g.k) && !g.k[m[1].slice(-1)];
  }
  /** 받은 파일의 줄 수가 같은 때 공개된 색인의 개수와 같은지(전월세·오피스텔·빌라 색인, 시·도 색인). 다르거나 개수를 알 수 없으면 '다 받음'이 아님.
      색인을 볼 수 없는 창구(loadNR 없음 — 간단한 도구)에서는 견주지 않음. 다르면 기억한 것을 버려 다음에 다시 받음 */
  async function countOk(E, p, n) {
    let want; const m = /^(rent|rent\/v|rent\/o|offi|villa)\/(\d{5})$/.exec(p);
    if (/^s\d\d$/.test(p)) { const x = ((E.ix || {}).sido || []).find(t => t.id === p); if (!x || x.units == null) return true; want = x.units; }
    else { if (!m || !E.loadNR) return true; const f = m[1].split('/')[0]; let I = null; try { I = await E.loadNR(f, 'index'); } catch (e) { I = null; }
      if (f === 'villa') { (I && Array.isArray(I.sido) ? I.sido : []).forEach(t => (t.g || []).forEach(g => { if (String(g.c) === m[2]) want = g.b; })); }
      else { const g = I && obj(I.sgg) && I.sgg[m[2]]; want = obj(g) ? (f === 'offi' ? g.n || 0 : (g.k || {})[{ rent: 'a', 'rent/v': 'v', 'rent/o': 'o' }[m[1]]] || 0) : undefined; } }
    if (want === n) return true; if (E.forget) { E.forget(p); if (m) E.forget(m[1].split('/')[0] + '/index'); } return false;
  }
  async function auxRows(E, kind, p) {
    let d = null; try { d = kind === 'score' && E.loadSido ? { units: await E.loadSido(p) } : await E.loadAux(p); } catch (e) { d = null; }   // 점수 파일(sNN)은 화면의 loadAux 허용 목록에 없음 — 화면이 쓰는 창구(loadSido)로 받음
    if (d == null && await noFile(E, p)) return { rows: [], full: true };
    const S = AUX[kind], A = d && d[S.k]; if (!Array.isArray(A) || !A.length) return { rows: [], full: false };
    let full = await countOk(E, p, A.length); const rows = []; A.forEach(x => { if (S.arr ? !Array.isArray(x) : !obj(x)) { full = false; return; } const r = S.f(x); if (Object.values(r).indexOf(BAD) >= 0) { full = false; for (const q of ['by', 'hh']) if (r[q] === BAD) r[q] = null; if (Object.values(r).indexOf(BAD) >= 0) return; } rows.push(r); });
    return { rows, full };
  }
  async function facRows(E, p, code) {   // 시설 파일: '구|동|지번'(같은 지번에 단지가 여럿이면 '|이름'까지) → pk = [총 주차, …, 세대수, 세대당]
    let d = null; try { d = await E.loadAux(p); } catch (e) { d = null; }
    if (!d || !obj(d.u) || !Object.keys(d.u).length) return { rows: [], full: false };   // 시·도 시설 파일이 통째로 빈 것은 정상일 수 없음
    let full = true; const rows = []; Object.keys(d.u).forEach(k => { const q = k.split('|'); if (q[0] !== code) return; const u = d.u[k], pk = obj(u) ? u.pk : BAD; if (q.length < 3 || q.length > 4 || !q[1] || (q.length === 4 && !q[3].trim()) || pk === BAD) { full = false; return; } if (pk == null) { if (q[3]) rows.push({ d: q[1], j: q[2], n: q[3], hh: null }); return; } const hh = Array.isArray(pk) ? vHh(pk[2]) : BAD; if (hh === BAD) { full = false; return; } if (hh) rows.push({ d: q[1], j: q[2], n: q[3] || '', hh }); else if (q[3]) rows.push({ d: q[1], j: q[2], n: q[3], hh: null }); });
    return { rows, full };
  }
  /* 값 정하는 규칙(12/31 QA — 어느 파일이 빠져도 같은 원칙): 출처마다 후보 값을 내고, 하나를 고르지 않음.
       · 볼 출처 가운데 하나라도 다 받지 못했으면 → 모름(빠진 줄에 다른 값이 있을 수 있음. 받은 값만으로 확정하지 않음)
       · 후보가 여럿이면 조건을 볼 때 모두 맞으면 맞음 · 모두 아니면 아님 · 갈리면 모름(cut 쪽 agree)
     점수 파일 세대수에는 같은 지번 옆 단지 값이 들어간 곳이 있음(개포주공7단지 점수 1,060 · 시설 900 등 전국 31곳 — engine #610) */
  async function builtFill(k, rows, code, E, ix, wantHh, all, note) {
    const src = [], miss = [], nms = new Map(), kr = r => ({ d: dOf(r), j: String(r.jibun || ''), n: r.name }), key = r => [r.d, r.j, r.n].join('|'), lotK = r => r.d + '|' + r.j;
    const addN = r => { const q = lotK(r); if (!nms.has(q)) nms.set(q, new Set()); if (r.n) nms.get(q).add(r.n); };
    const take = (R, p) => { const S = { full: R.full, by: new Map(), hh: new Map() }; if (!R.full) miss.push(p); R.rows.forEach(r => { addN(r); for (const f of ['by', 'hh']) if (r[f]) { const i = key(r); if (!S[f].has(i)) S[f].set(i, new Set()); S[f].get(i).add(r[f]); } }); src.push(S); return S; };
    const RF = { apt: 'rent/', rent: 'rent/', vrent: 'rent/v/', orent: 'rent/o/', villa: 'rent/v/', offi: 'rent/o/' }[k], R1 = RF ? take(await auxRows(E, 'rent', RF + code), RF + code) : null;
    if (/^(offi|orent)$/.test(k)) take(await auxRows(E, 'offi', 'offi/' + code), 'offi/' + code);
    if (/^(villa|vrent)$/.test(k)) take(await auxRows(E, 'villa', 'villa/' + code), 'villa/' + code);
    let SC = null, F = null; const named = new Map(), multi = new Set(), lot = new Map();
    if (/^(apt|rent)$/.test(k)) { const sd = ((ix.sido || []).find(x => x.name === ((ix.sgg || {})[code] || {}).sido) || {}).id;
      if (!sd) { SC = take({ rows: [], full: false }, 'sido'); F = { full: false, rows: [] }; }
      else { const [S0, F0] = await Promise.all([auxRows(E, 'score', sd), wantHh ? facRows(E, 'fac/' + sd, code) : null]), sr = S0.rows.filter(r => r.c === code);
        SC = take({ full: S0.full, rows: sr }, sd); SC.any = sr.length > 0;   // 점수 단지가 원래 없는 군이 19곳 — 파일을 다 받았으면 '못 받음'이 아님
        F = F0; if (F && !F.full) miss.push('fac/' + sd); }
      if (F) F.rows.forEach(r => { if (!r.n) { lot.set(lotK(r), r.hh); return; } addN(r); multi.add(lotK(r)); const i = [r.d, r.j, nmKey(r.n)].join('|'); if (!named.has(i)) named.set(i, new Set()); if (r.hh) named.get(i).add(r.hh); }); }
    (all || rows).forEach(r => addN(kr(r)));   // 거래가 없는 단지도 단지 목록(점수·전월세 파일)에 있으면 셈
    const byOf = r => { const V = new Set(); for (const S of src) { if (!S.full) return null; const x = S.by.get(key(r)); if (x) x.forEach(v => V.add(v)); } return V.size ? [...V] : null; };
    /* 시설 파일: 이름 열쇠는 그 지번에 K-apt 단지가 여럿일 때만 있음 → 그런 지번인데 이 단지 열쇠가 없으면 모름. 지번 열쇠는 그 지번에 이름이 하나일 때만(점수 값이 있으면 견주고, 없으면 단지 목록 둘을 다 받았을 때만) */
    const masters = !!(SC && SC.full && SC.any && R1 && R1.full);
    const hhOf = r => { if (!wantHh || !SC || !F) return null; const q = lotK(r), sv = [...(SC.hh.get(key(r)) || [])], nv = [...(named.get([r.d, r.j, nmKey(r.n)].join('|')) || [])], one = !!r.j && !!nms.get(q) && nms.get(q).size === 1;
      if (!SC.full || !F.full || (multi.has(q) && !nv.length)) return null;
      const lv = multi.has(q) ? 0 : lot.get(q) || 0;
      if (!nv.length && !lv) return null;   // 점수 값만 있고 K-apt(시설 파일) 근거가 없으면 확정하지 않음 — 응답이 일부만 와서 그 지번 열쇠가 빠져도 옆 단지 값이 되살아나지 않게(전국 11,620곳 중 551곳은 원래 근거가 없어 '모름')
      const V = new Set(sv.concat(nv)); if (lv && (sv.length || (one && masters))) V.add(lv); return V.size ? [...V] : null; };
    if (note) note.miss = miss;
    return rows.map(r => { const o = vYear(r.by); return Object.assign({}, r, { by: o !== BAD && o ? [o] : byOf(kr(r)), hh: hhOf(kr(r)), hw: wantHh && SC ? [...(SC.hh.get(key(kr(r))) || [])][0] || null : null }); });   // hw = 확정하지 못한 세대수 후보(이름으로만 이어진 값) — 조건을 거르는 데는 쓰지 않고, 빠진 단지를 알려 주는 데만
  }
  async function rangeRun(a, E) { const N = {}, r = await rangeRun0(a, E, N); if (N.ri && r) { const v = r.value = Object.assign({}, r.value, { scope_note: N.ri }); ['head', 'msg'].forEach(k => { if (typeof v[k] === 'string') v[k] = `${N.ri}. ${v[k]}`; }); r.basis = [N.ri].concat(r.basis || []); } return r; }
  async function rangeRun0(a, E, N) {
    const L = TLS(), today = String(E.today || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)).replace(/\D/g, ''), rg = L && L.rangeOf ? L.rangeOf(a.from, a.to, today) : null;
    if (!rg) return { ok: false, why: 'args', value: { msg: '기간이 맞지 않아요 — from(시작)이 to(끝)보다 앞이고 오늘보다 뒤가 아니어야 해요. 다시 확인해 부르세요' } };
    const back = (+today.slice(0, 4) - +rg.from.slice(0, 4)) * 12 || 12; if (back > 120) return { ok: false, why: 'args', value: { msg: '최근 10년 안의 기간만 볼 수 있어요' } };
    const y0 = (+today.slice(0, 4) - Math.ceil(back / 12)) + '0101';   // 받을 첫 날 — 아래 표가 '이날부터 자료가 있음'으로 쓰는 날과 같은 값 하나
    const T = await tradesFor(a.k, Object.assign({}, a.AB || {}, { code: a.code, region: a.region, dong: a.dong, sub: a.sub, raw: 1, since: y0 }), E).catch(() => null);
    if (!T || !Array.isArray(T.rows)) return { ok: false, why: 'nodata', value: { msg: '이 지역 거래 목록을 지금 받지 못했어요. 0건이라고 말하지 말고 자료를 받지 못했다고 밝히세요' } };
    N.ri = T.ri; const DP = T.dong ? L.dongPlan(T.all.map(L.rowDong), T.dong) : null, inD = r => !DP || DP.hit.has(L.rowDong(r)); let rows = T.rows, nm = '';
    if (T.dong && !rows.length && !T.all.some(r => inD(r) || String(r.dong || '').indexOf(T.dong.replace(/동$/, '')) === 0)) return { ok: false, why: 'nomatch', value: { msg: `${T.gu} ${T.dong} 거래가 이 자료에 한 건도 없어요 — 동 이름을 확인하고, 구 전체 값으로 대신하지 마세요` } };
    if (a.name || a.jibun) { const pool = T.all.filter(inD), w = nmKey(a.name), jb = String(a.jibun || '').trim(), okN = r => (!w || (r.name && nmKey(r.name) === w)), who = r => [dOf(r), r.jibun, w ? '' : r.name].filter(Boolean).join(' ');
      const hitR = pool.filter(r => okN(r) && (!jb || String(r.jibun || '') === jb)), hit = [...new Set(hitR.map(r => `${dOf(r)}|${r.jibun || ''}`))];
      if (!hit.length) { const o = w ? [...new Set(pool.filter(r => r.name && (nmKey(r.name).indexOf(w) >= 0 || (nmKey(r.name).length >= 2 && w.indexOf(nmKey(r.name)) >= 0))).map(r => `${r.dong} ${r.name}`))].slice(0, 8) : [];
        return { ok: false, why: 'need', need: ['name'], value: { options: o, msg: `'${[a.name, jb].filter(Boolean).join(' ')}'과(와) 정확히 맞는 곳을 찾지 못했어요. 다른 곳이나 동 전체 값으로 대신하지 말고 ${o.length ? '후보를 보여 주고 고르게 하세요' : '이름·동·지번을 다시 물어보세요'}` } }; }
      /* 같은 이름이 여러 동·여러 지번: 한 단지로 묶지 않고 물음(지번이 안 적힌 거래도 다른 곳일 수 있어 묶지 않음) */
      if (hit.length > 1) return { ok: false, why: 'need', need: [new Set(hitR.map(dOf)).size > 1 ? 'dong' : 'jibun'], value: { options: [...new Set(hitR.map(who))].slice(0, 8).map(x => [x, a.name].filter(Boolean).join(' ')), msg: '같은 이름이 여러 곳(동·지번)이에요 — 어느 곳인지 물어보고, 고르면 dong·jibun 을 넣어 다시 부르세요. 한 단지처럼 합쳐 말하지 마세요' } };
      const [hd, hj] = hit[0].split('|'); rows = rows.filter(r => okN(r) && dOf(r) === hd && String(r.jibun || '') === hj); nm = String(a.name || '').trim() || hj; if (T.rows.capped) rows.capped = T.rows.capped; }
    /* 고객이 말한 나머지 조건(대표 12/31 17:16 '어떤 조건이든'): 가격·월세·층·직거래. 값이 안 적힌 거래는 조건에 맞는지 알 수 없어 빼고 그 수를 밝힘 */
    const C = [], num = v => v != null && isFinite(+v), W0 = v => L.won(+v); let unk = 0;
    /* 조건은 모아 두었다가 한꺼번에 봄: 하나라도 '아님'이면 뺌 → 그 밖에 하나라도 '모름'이면 모름으로 셈 → 모두 맞으면 남김. 순서대로 거르면 다른 조건에 이미 안 맞는 거래까지 '모름'으로 세게 됨 */
    const PR = [], cut = (lo, hi, get, lab, k) => { if (!num(lo) && !num(hi)) return; if (num(lo) && num(hi) && +lo > +hi) throw new Error('range'); PR.push({ k: k || '', f: r => { const v = get(r); return v == null || !isFinite(+v) ? null : (!num(lo) || +v >= +lo) && (!num(hi) || +v <= +hi); } }); C.push(lab); };
    const span = (lo, hi, f) => (num(lo) && num(hi) ? `${f(lo)}~${f(hi)}` : num(lo) ? `${f(lo)} 이상` : `${f(hi)} 이하`), rent = !!(L.KINDS[a.k] || {}).rent;
    { const cp = rows.capped; rows = L.filter(rows, { from: rg.from, to: rg.to }); if (cp) rows.capped = cp; }   // 뺀 거래 수도 말한 기간 안에서만 셈
    const NOPE = (w, have) => ({ ok: false, why: 'nodata', value: { msg: `이 종류(${L.KINDS[a.k].t}) 거래에는 '${w}' 칸이 없어요 — 걸 수 없다고 밝히세요${have.length ? `. 이 지역 자료에 있는 값: ${have.join('·')}` : ''}` } }), vals = f => [...new Set(T.all.map(f).filter(Boolean))].slice(0, 10);
    if ((num(a.floor_min) || num(a.floor_max)) && T.all.length && !T.all.some(r => r.floor != null)) return NOPE('층', []);
    const loadNote = { miss: [] };
    const wantB = num(a.built_min) || num(a.built_max), wantH = num(a.hh_min) || num(a.hh_max); let unkB = 0; const conf = { by: 0, hh: 0 }, may = new Map();
    const agree = (f, lo, hi) => r => { const V = r[f]; if (!V || !V.length) return null; const n = V.filter(v => (!num(lo) || v >= +lo) && (!num(hi) || v <= +hi)).length; return n && n < V.length ? null : V[0]; };   // 후보가 갈리면 모름
    if ((wantB || wantH) && !/^land$/.test(a.k) && !(wantH && !/^(apt|rent)$/.test(a.k))) { const ix = E.ix || (E.ixP ? await Promise.resolve(E.ixP()).catch(() => null) : null) || {}, cp = rows.capped; rows = await builtFill(a.k, rows, T.code, E, ix, wantH, T.all, loadNote); if (cp) rows.capped = cp; }
    else if (wantB || wantH) return { ok: false, why: 'nodata', value: { msg: `이 종류(${L.KINDS[a.k].t}) 거래에는 ${wantB && a.k === 'land' ? '준공연도' : '세대수'}가 없어요 — 이 조건은 걸 수 없다고 밝히고, 조건 없이 볼지 물어보세요` } };
    try { cut(a.price_min, a.price_max, r => (rent ? r.dep : r.amt), `${rent ? '보증금' : '거래가'} ${span(a.price_min, a.price_max, W0)}`); if (rent) cut(a.rent_min, a.rent_max, r => r.mon, `월세 ${span(a.rent_min, a.rent_max, v => `${(+v).toLocaleString('ko-KR')}만 원`)}`); cut(a.floor_min, a.floor_max, r => r.floor, `${span(a.floor_min, a.floor_max, v => (v < 0 ? `지하 ${-v}층` : `${v}층`))}`); }
    catch (e) { return { ok: false, why: 'args', value: { msg: '조건의 아래 값이 위 값보다 커요 — 다시 확인해 부르세요' } }; }
    let ppyNote = '';
    /* 용도·종류, 용도지역, 대지, 3.3㎡당, 지분, 신규·갱신 — 원자료에 있는 칸은 모두 조건으로(대표 12/31 17:28 '없는 데이터는 누락된 것') */
    const keep = (f, lab) => { PR.push({ k: '', f: r => { const v = f(r); return v == null ? null : !!v; } }); C.push(lab); }, z = x => String(x || '').replace(/\s|지역$|시설$/g, '');
    for (const [k, f] of [['use', r => r.sub], ['zone', r => r.zone]]) if (a[k] && a[k] !== a.sub) { const w = z(a[k]), H = vals(f); if (!H.length || !H.some(v => z(v).indexOf(w) >= 0 || (k === 'use' && w.indexOf(z(v)) >= 0))) { if (!T.all.some(f)) return NOPE(a[k], []); }
      const ex = H.some(v => z(v) === w); keep(r => (f(r) ? (ex ? z(f(r)) === w : z(f(r)).indexOf(w) >= 0) : null), a[k]); }
    try { if (num(a.land_min) || num(a.land_max)) { if (!T.all.some(r => r.land)) return NOPE('대지면적', []); cut(a.land_min, a.land_max, r => r.land, `${L.KINDS[a.k].land || '대지면적'} ${span(a.land_min, a.land_max, v => `${(+v).toLocaleString('ko-KR')}㎡`)}`); }
      if (num(a.ppy_min) || num(a.ppy_max)) { if (rent) return NOPE('3.3㎡당 가격', []); const lf = L.KINDS[a.k].landFirst, sup = a.k === 'apt' && rows.filter(r => r.sup > 0).length >= rows.length * 0.7;   // 공급면적이 아직 덜 모인 곳은 거래를 버리지 않고 전용 기준으로(기준을 밝힘)
        if (a.k === 'apt' && !sup) ppyNote = '이 지역은 공급면적(평형) 자료가 아직 덜 모여 3.3㎡당 값을 전용면적으로 계산했어요 — 흔히 말하는 분양 평당가보다 높게 나온다고 답에 밝히세요'; cut(a.ppy_min, a.ppy_max, r => { const m = lf ? r.land || null : sup ? r.sup || null : r.area; return m && r.amt ? r.amt / m * 3.305785 : null; }, `${lf ? '대지' : sup ? '공급면적' : L.KINDS[a.k].basis} 3.3㎡당 ${span(a.ppy_min, a.ppy_max, W0)}`); } }
    catch (e) { return { ok: false, why: 'args', value: { msg: '조건의 아래 값이 위 값보다 커요 — 다시 확인해 부르세요' } }; }
    if (a.share) { if (!T.all.some(r => r.share != null)) return NOPE('지분거래', []); keep(r => (r.share == null ? null : (a.share === 'only') === !!r.share), a.share === 'only' ? '지분거래만' : '지분거래 빼고'); }
    if (a.renew) { if (!rent) return NOPE('신규·갱신', []); keep(r => (r.renew ? r.renew === (a.renew === 'new' ? '신규' : '갱신') : null), a.renew === 'new' ? '신규 계약만' : '갱신 계약만'); }
    if (a.direct && rent) return NOPE('직거래 여부', []); if (!rent && (num(a.rent_min) || num(a.rent_max))) return NOPE('월세', []); if (!rent && a.lease) return NOPE('전세·월세 구분', []);
    if (a.direct) { const w = a.direct === 'only' ? 1 : 0; keep(r => (r.direct == null ? null : r.direct === w), w ? '직거래만' : '직거래 빼고'); }
    if (rent && a.lease) PR.push({ k: '', f: r => (r.mon == null ? null : a.lease === 'wolse' ? r.mon > 0 : !(r.mon > 0)) });   // 전세·월세도 같은 자리에서(이름표는 표 쪽이 붙임) — 모름·참고 단지 수가 묻지 않은 쪽까지 세지 않게
    try { if (wantB) cut(a.built_min, a.built_max, agree('by', a.built_min, a.built_max), `${span(a.built_min, a.built_max, v => `${v}년`).replace(' 이상', ' 이후').replace(' 이하', ' 이전')} 준공`, 'by');
      if (wantH) cut(a.hh_min, a.hh_max, agree('hh', a.hh_min, a.hh_max), `${span(a.hh_min, a.hh_max, v => `${(+v).toLocaleString('ko-KR')}세대`)}`, 'hh'); }
    catch (e) { return { ok: false, why: 'args', value: { msg: '조건의 아래 값이 위 값보다 커요 — 다시 확인해 부르세요' } }; }
    if (PR.length) { const cp = rows.capped, inH = v => (!num(a.hh_min) || v >= +a.hh_min) && (!num(a.hh_max) || v <= +a.hh_max);
      rows = rows.filter(r => { const V = PR.map(p => p.f(r)); if (V.indexOf(false) >= 0) return false; const N = PR.filter((p, i) => V[i] == null).map(p => p.k); if (!N.length) return true;
        if (N.indexOf('') >= 0) unk++; else unkB++;
        for (const f of ['by', 'hh']) if (N.indexOf(f) >= 0 && r[f] && r[f].length > 1) conf[f]++;
        if (N.length === 1 && N[0] === 'hh' && r.hw && inH(r.hw)) { const i = `${r.dong}${r.jibun ? ' ' + r.jibun : ''} ${r.name}`; may.set(i, { h: r.hw, n: (may.get(i) || { n: 0 }).n + 1 }); }
        return false; }); if (cp) rows.capped = cp; }
    const X = T.all.tx, d0 = T.all.length ? String(T.all[T.all.length - 1].date) : '', last = [String((X && X.last) || '').replace(/\D/g, ''), String((T.all[0] && T.all[0].date) || '')].sort().pop();
    const x0 = String((X && X.first) || '').replace(/\D/g, '');
    const O = L.rangeTables(a.k, rows, { from: rg.from, to: rg.to, label: rg.label, g: T.code, gu: T.gu, dong: T.dong || a.dong || '', name: nm, last, loadedFrom: X ? (x0 > y0 ? x0 : y0) : d0 ? d0.slice(0, 6) + '01' : '', miss: X ? X.fail : [], deal: a.lease === 'jeonse' ? 'j' : a.lease === 'wolse' ? 'w' : '', order: a.order });
    if (!O) return { ok: false, why: 'nodata' };
    rangeSay(O, L, a, today, rent);
    const lab = [a.AB && a.AB.alabel, a.sub].concat(C).filter(Boolean).join(' · ');
    const no = [unkB ? `${wantB ? '준공연도' : ''}${wantB && wantH ? '·' : ''}${wantH ? '세대수' : ''}가 확인되지 않은 거래 ${unkB}건` : '', unk ? `층·직거래 등 그 칸이 안 적힌 거래 ${unk}건` : ''].filter(Boolean).join(', ');
    if (loadNote.miss.length && unkB) O.value.partial = '준공연도·세대수 자료 일부를 지금 받지 못해 빠진 거래가 있을 수 있어요 — 답에 밝히고, 잠시 뒤 다시 물어보라고 하세요';
    if (may.size) { const L = [...may].sort((x, y) => y[1].n - x[1].n); O.value.hh_maybe = `조건에 맞을 수 있지만 세대수를 확정하지 못해 뺀 단지 ${L.length}곳(거래 ${L.reduce((t, x) => t + x[1].n, 0)}건): ${L.slice(0, 6).map(([n, x]) => `${n} ${x.n}건(참고 ${x.h.toLocaleString('ko-KR')}세대)`).join(', ')}${L.length > 6 ? ` 외 ${L.length - 6}곳` : ''}. 여러 단지를 묶어 등록했거나 옆 단지 값일 수 있는 참고 숫자예요 — 건수에 더하지 말고, 빠진 단지로 따로 알려 주세요`; }
    for (const [f, w] of [['by', '준공연도'], ['hh', '세대수']]) if (conf[f]) O.value[f === 'hh' ? 'hh_conflict' : 'built_conflict'] = `공공 자료끼리 ${w}가 서로 달라 조건에 맞는지 정할 수 없는 거래 ${conf[f]}건도 뺐어요`;
    if (no) { O.value.unknown = `조건에 맞는지 알 수 없는 거래(${no})는 뺐어요 — 답에 밝히세요`; O.tables[0].note += ` 조건에 맞는지 알 수 없는 거래(${no})는 뺐어요.`; }
    if (C.length) O.tables.forEach(g => { delete g.href; delete g.label; });   // 전체 목록 화면은 이 조건들을 받지 못함 — 조건이 풀린 목록으로 보내지 않음
    if (ppyNote) { O.value.ppy_basis = ppyNote; O.tables[0].note += ' 3.3㎡당 값은 전용면적 기준이에요.'; }
    if (a.other) O.value.not_applied = `'${a.other}' 조건은 이 거래 자료에 없어 거르지 못했어요 — 이 조건까지 맞춘 값처럼 말하지 말고, 적용하지 못했다고 먼저 밝히세요`; if (lab) { O.value.cond = lab; O.tables.forEach(g => { g.cap = `${g.cap} · ${lab}`; }); }
    return { ok: true, value: { range: O.value }, tradeTables: O.tables, range1: 1, asOf: `${rg.label} 계약(자료 끝 날 ${last.slice(0, 4)}.${last.slice(4, 6)}.${last.slice(6)})`,
      basis: ['국토교통부 실거래 신고(해제 거래 제외)'], src: [{ t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }] };
  }
  /** 달력 기간 답의 금액을 읽는 글자로도(_t) — 숫자 칸(만 원)만 주면 '67,159,357만 원'처럼 그대로 옮겨 쓰던 것(강남 땅 6,715억 9,357만 원). 중간값에는 그 값을 낸 건수(med_n — 지분·금액 없는 거래를 뺀 수)를 붙임 */
  function rangeSay(O, L, a, today, rent) {
    const V = O.value, W = v => (v == null ? undefined : L.won(v)), lst = (O.tables || []).find(g => g && g.sum), S = lst && lst.sum;
    (V.top || []).forEach(x => { if (rent) { x.dep_t = W(x.dep); x.mon_t = x.mon > 0 ? W(x.mon) : undefined; } else x.amt_t = W(x.amt); });
    if (!rent) { if (V.med != null) { V.med_t = W(V.med); V.med_n = S ? S.mn : undefined; } (V.months || []).forEach(m => { if (m.med != null) m.med_t = W(m.med); }); }
    const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(a.from || '')), one = d && !a.to && +d[1] === +today.slice(0, 4) - 1 && d[2] + d[3] === (today.slice(4) === '0229' ? '0228' : today.slice(4));   // 조건만 말하고 기간은 말하지 않아 도구가 넣은 최근 1년
    V.use = (one ? String(V.use || '').replace(/^사용자가 말한 기간\([^)]*\) 값이에요\./, '최근 1년 거래에서 찾은 값이에요 — 기간을 말하지 않았으면 "최근 1년에서 찾았어요"라고 쓰고 "요청하신 기간"이라고 하지 마세요.') : V.use || '')
      + `. 금액은 이름이 _t 로 끝나는 글자 칸 그대로 쓰세요 — 숫자 칸은 만 원 단위 계산용이라 그대로 옮기지 마세요${!rent && V.med_n != null && V.med_n !== V.n ? `. 중간값은 전체 ${V.n}건이 아니라 지분 거래를 뺀 ${V.med_n}건(med_n)의 값이에요` : ''}`;
  }
  /** 기간을 정해 부른 결과가 있으면 그 표들이 이 답의 거래 표 — 두 곳·매매와 전세처럼 여러 번 불렀으면 모두(같은 표는 한 번). AI 가 show n 으로 부른 확인용은 뺌, show y 로 부른 다른 거래 표는 함께 */
  function rangeTablesOf(results) {
    const ok = (results || []).filter(x => x && x.r && x.r.ok && Array.isArray(x.r.tradeTables) && x.r.tradeTables.length && !(x.args && x.args.show === 'n')); if (!ok.some(x => x.r.range1)) return null;
    const seen = {}, out = []; ok.filter(x => x.r.range1 || (x.args && x.args.show === 'y')).forEach(x => x.r.tradeTables.forEach(g => { if (g && !seen[g.cap]) { seen[g.cap] = 1; out.push(g); } }));
    return out.slice(0, 12);
  }
  /** 지역 매매·전월세 짝 통계(engine #333 12/23 — 오피스텔 수익률·빌라 전세 안전·전세가율 높은 곳): 같은 시·군·구(·동)의 최근 1년 매매 중간값과 전세·월세 중간값 → 전세가율·단순 수익률.
      mode 'rank' 는 동별(아파트는 단지별) 전세가율 높은 순. 면적대(area ±15%)를 주면 그 면적만. 모두 공개 실거래 값 그대로의 중간값 — 추정 없음 */
  /* 대표 12/24 22:05 공통 원칙(ChatGPT 12/25 00:33 반례 반영): 지표별로 — 최근 1년 매매·전월세 중간값은 그대로 두고, 전세가율·수익률의 같은 건물 짝이 1년에 없으면
     그 지표만 최근 3년 짝으로 '참고' 계산(기간·짝 수를 같은 값에서 표·근거 모두에). 1년·3년 모두 거래가 없고 동을 물었으면 시·군·구 전체로(밝힘) */
  /** 이 시·군·구에 있는 이름인지: 거래 줄 → 법정동 사전 → 읍·면·리 표. 하나도 확인 못 하면 false(되묻기) */
  async function dongKnown(code, dong, all, E) {
    const L = TLS(), W = String(dong || '').split(',').map(x => x.trim()).filter(Boolean); if (!W.length) return false;
    const B = root.JDJ_BJD || (E && E.bjd ? await Promise.resolve(E.bjd()).catch(() => null) : null) || (typeof require === 'function' ? (() => { try { return require('./bjd.json'); } catch (e) { return null; } })() : null), RI = L.riMap ? await L.riMap().catch(() => null) : null;
    const D = [].concat((B && B.d && B.d[code]) || []), R = (RI && RI.g && RI.g[code]) || {}, full = D.concat(...Object.keys(R).map(e => [e].concat(String(R[e]).split(' ').map(r => `${e} ${r}리`))));
    return W.every(w => full.some(d => L.dongHit(d, w) === 1) || (all || []).some(r => L.dongHit(L.rowDong(r), w) === 1));
  }
  /** 물은 동의 사실 한 곳(시세·전세가율·순위 도구가 같이 씀): 최근 3개월 건수 · 마지막 거래일 · 최근 1년 건수와 가운데값 → { known, n3, n12, last, say, zero(0건 표) } | null(자료를 못 받음) */
  async function dongFacts(k, a, E) {
    const L = TLS(), ask = m => tradesFor(k, { region: a.region, code: a.code, dong: a.dong, sub: a.sub, months: m, raw: 1 }, E).catch(() => null);
    let r = await ask(36), old = false; if (!r) { r = await ask(12); old = !!r; }   // 앞 연도만 못 받았으면 최근 1년 사실은 말함(마지막 거래일은 모른다고)
    if (!r) { const c = await tradesFor(k, { region: a.region, code: a.code, months: 36, raw: 1 }, E).catch(() => null); return c ? { known: false } : null; }   // 시·군·구 자료는 읽히는데 동 이름을 못 읽음
    const ofDeal = x => x && (a.lease ? (() => { const f = t => (a.lease === 'j' ? t.mon === 0 && t.dep > 0 : t.mon > 0), e = x.all.reduce((m, t) => (f(t) && t.date > m ? t.date : m), ''); return Object.assign(x, { rows: x.rows.filter(f), to: e ? L.periodEnd(e, x.eAll).to : x.to }); })() : x);   // 기간 끝도 그 거래 종류의 마지막 계약일(순위와 같은 날짜)
    ofDeal(r);   // 전세·월세를 물었으면 그 계약만
    if (!r.rows.length) { if (!(await dongKnown(r.code, a.dong, r.all, E))) return { known: false }; r = ofDeal(await ask(120)) || r; }
    const K = L.KINDS[k] || {}, per = m => { const f = L.periodFrom(r.to, m), R = r.rows.filter(x => x.date >= f && x.date <= r.to); return { n: R.length, t: `${L.dateKo(f)}~${L.dateKo(r.to)}`, s: L.summary(k, R) }; }, A = per(3), Y = per(12), won = L.won || (v => v + '만 원');
    const kT = a.lease ? `${K.t.replace(/\s*전월세$/, '')} ${a.lease === 'j' ? '전세' : '월세'}` : K.t, nm = `${r.gu} ${r.dong || a.dong}`.trim(), last = r.rows.length ? r.rows.reduce((m, x) => (x.date > m ? x.date : m), '') : '', first = r.all.length ? r.all.reduce((m, x) => (x.date < m ? x.date : m), '99999999') : '';
    const val = K.rent ? [Y.s.jn ? `전세 가운데값 ${won(Y.s.jmed)}(신규 ${Y.s.jn}건)` : '', Y.s.wn ? `월세 가운데값 보증금 ${won(Y.s.wdep)}·월 ${won(Y.s.wmon)}(신규 ${Y.s.wn}건)` : ''].filter(Boolean).join(' · ') : Y.s.med ? `거래가 가운데값 ${won(Y.s.med)}${Y.s.mn < Y.n ? `(${Y.s.mn}건 기준)` : ''}` : '';
    /* 리를 알 수 없는 읍·면 거래가 1년 안에 있으면 '0건'이 아니라 '확인된 것만 0건'이라고 밝힘 */
    const em = new Set(String(a.dong).split(',').map(x => x.trim()).filter(x => x.indexOf(' ') > 0).map(x => x.split(' ')[0])), fy = L.periodFrom(r.to, 12), un = em.size ? r.all.filter(x => (!a.lease || (a.lease === 'j' ? x.mon === 0 && x.dep > 0 : x.mon > 0)) && x.ri === '' && em.has(String(x.dong).trim()) && x.date >= fy && x.date <= r.to).length : 0;
    const say = `${r.ri && !un ? r.ri + '. ' : ''}${nm} ${kT}: 최근 3개월(${A.t}) ${A.n}건 · ${last ? `마지막 거래 ${L.dateKo(last)}` : old ? '마지막 거래일은 앞 연도 자료를 받지 못해 확인하지 못함' : `${first ? L.dateKo(first) + ' 뒤 ' : ''}공개 자료에서 거래를 찾지 못함`} · 최근 1년(${Y.t}) ${Y.n}건${val ? ', ' + val : ''}${un ? ` — 리까지 확인된 거래만 센 값이에요. 어느 리인지 알 수 없는 ${[...em].join('·')} 거래가 최근 1년에 ${un}건 더 있어요` : ''}.`;
    const zero = { cap: `${nm} · ${kT} 기간별 거래 수·중간값`, head: ['기간', '거래 수'], months: [3, 12], rows: [[`최근 3개월\n${A.t}`, `${A.n}건`], [`최근 1년\n${Y.t}`, `${Y.n}건`]], note: last ? `마지막 거래는 ${L.dateKo(last)}이에요.` : '공개 자료에서 이 동의 거래를 찾지 못했어요.' };
    return { known: true, n3: A.n, n12: Y.n, last, name: nm, gu: r.gu, say, zero };
  }
  async function leaseStats(kind, a, E) {
    let r = await leaseStats1(kind, a, E, 1), note = '';
    if (r && r.mode === 'stat' && !r.empty && (r.o.ratio == null || r.o.yld == null)) {
      const r3 = await leaseStats1(kind, a, E, 3);
      if (r3 && r3.mode === 'stat' && !r3.empty) {
        const o = r.o, o3 = r3.o;
        if (o.ratio == null && o3.ratio != null) { o.ratio = o3.ratio; o.rb = o3.rb; o.ratioY = 3; }
        if (o.yld == null && o3.yld != null) { o.yld = o3.yld; o.yb = o3.yb; o.yldY = 3; }
        if (o.ratioY || o.yldY) r = relabel(r, kind, a);
      }
    }
    if (r && r.empty && a.mode !== 'rank' && a.mode !== 'yield') { const r3 = await leaseStats1(kind, a, E, 3); if (r3 && !r3.empty) { r = r3; note = '최근 1년에는 매매·전월세가 신고되지 않아 최근 3년 거래로 계산했어요'; } }
    if (r && r.empty && a.dong) { const F = await dongFacts({ apt: 'apt', offi: 'offi', villa: 'villa', house: 'house' }[kind], a, E); if (F && !F.known) return { unknown: 1, dong: a.dong };
      const rg = F ? await leaseStats(kind, Object.assign({}, a, { dong: '' }), E) : null; if (rg && !rg.empty) { const L = TLS(), area = rg.where; r = Object.assign({}, rg, { ref: area, facts: F.say + ' 최근 3년 안에 매매·전월세가 함께 신고된 곳이 없어 전세가율·수익률을 계산하지 못했어요.' });
        r.basis = `${r.facts} ${L.refCap(area, rg.basis)}`; if (r.tbl) r.tbl = Object.assign({}, r.tbl, { cap: L.refCap(area, r.tbl.cap), ref: area }); return r; } }
    if (r && !r.empty && note) { r.note = note; r.basis = note + ' · ' + r.basis; if (r.tbl) r.tbl.cap = note + ' — ' + r.tbl.cap; }
    return r;
  }
  /** 표·근거를 o(값·기간·짝 수) 하나에서 다시 만듦 — 표 제목·근거·AI 근거가 서로 다른 기간·조건을 말하지 않게 */
  function relabel(r, kind, a) {
    const o = r.o, won = (TLS() || {}).won || (v => v + '만 원');
    const tag = (Y, n) => `${Y === 3 ? '최근 3년 짝' : '최근 1년 짝'} ${n}곳${n < 3 ? ' — 참고' : ''}`;
    r.tbl.rows = r.tbl.rows.map(row => /^전세가율/.test(row[0]) ? [`전세가율(같은 건물 짝${o.ratioY === 3 ? ', 최근 3년' : ''})`, o.ratio != null ? `${o.ratio}%` : '-', tag(o.ratioY || 1, o.rb)]
      : /^단순 수익률/.test(row[0]) ? [`단순 수익률(연, 같은 건물 짝${o.yldY === 3 ? ', 최근 3년' : ''})`, o.yld != null ? `${o.yld}%` : '-', tag(o.yldY || 1, o.yb)] : row);
    const w = [o.ratioY === 3 ? `전세가율은 최근 1년에 같은 건물 매매·전세 짝이 없어 최근 3년 짝 ${o.rb}곳으로 계산(참고)` : '', o.yldY === 3 ? `수익률은 최근 1년에 짝이 없어 최근 3년 짝 ${o.yb}곳으로 계산(참고)` : ''].filter(Boolean).join(' · ');
    if (w) { r.basis = r.basis + ' · ' + w; r.tbl.cap = r.tbl.cap + ` · ${w}`; r.wide = w; }
    return r;
  }
  async function leaseStats1(kind, a, E, years) {
    const SK = { apt: ['apt', 'rent', '아파트'], villa: ['villa', 'vrent', '빌라(연립·다세대)'], offi: ['offi', 'orent', '오피스텔'] }[kind]; if (!SK) return null;
    const L = TLS(); if (!L) return null;
    const TF = (E && typeof E.tradesFor === 'function') ? E.tradesFor : tradesFor;   // 시험에서 거래 목록을 넣어 계산만 확인(독립 검토 12/25 반례 재현)
    const [S, R] = await Promise.all([TF(SK[0], Object.assign({}, a, { raw: 1, months: (years || 1) * 12 }), E), TF(SK[1], Object.assign({}, a, { raw: 1, months: (years || 1) * 12 }), E)]);
    if (!S || !R) return null;
    /* 기간 = 공개 자료 끝 날부터 1년(검색 화면·area_trades 와 같은 기준 — #654 값 일치 점검 B: 개포동 빌라 187건(오늘부터)·203건(자료 끝부터)이 한 답에 함께 나오던 것) */
    const endOf = X => String((X && X.all && X.all.tx && X.all.tx.last) || (X && X.all && X.all[0] && X.all[0].date) || '').replace(/\D/g, '');
    const today = endOf(S) || String(E.today || '').replace(/-/g, '') || new Date().toISOString().slice(0, 10).replace(/-/g, ''), PF = L.periodFrom;
    const from = PF ? String(PF(today, (years || 1) * 12)).replace(/\D/g, '') : String(+today.slice(0, 4) - (years || 1)) + today.slice(4, 8);
    /* 전월세는 전월세 자료 끝 날부터 1년(매매와 자료 끝 날이 다름 — 같은 답의 전월세 표와 건수가 달라지던 것, #654 2차 12/27 청주 흥덕구 오피스텔) */
    const rEnd = endOf(R) || today, rFrom = PF ? String(PF(rEnd, (years || 1) * 12)).replace(/\D/g, '') : from;
    const ar = +a.area > 0 ? +a.area : 0, inA = r => !ar || (r.area >= ar * 0.85 && r.area <= ar * 1.15), dd = r => String(r.date || '').replace(/\D/g, ''), recent = r => dd(r) >= from && dd(r) <= today, recentR = r => dd(r) >= rFrom && dd(r) <= rEnd;
    const sale = S.rows.filter(r => r.amt > 0 && recent(r) && inA(r)), rent = R.rows.filter(r => r.dep != null && recentR(r) && inA(r));
    const jeon = rent.filter(r => !(r.mon > 0)), wol = rent.filter(r => r.mon > 0);
    const med = L.med, won = L.won || (v => v + '만 원');
    /* 전세가율·수익률은 같은 건물(같은 동·같은 이름)의 매매와 전세·월세를 짝지어 ㎡당으로 — 지역 전체 중간값끼리 나누면 신축 전세와 오래된 매매가 섞여
       '전세가율 141%·231%'가 나오던 것(12/23 시험). 건물별 값의 가운데 값을 지역 값으로, 짝지은 건물 수를 함께 */
    const mdn = v => { if (!v.length) return null; const x = v.slice().sort((p, q) => p - q), n = x.length; return n % 2 ? x[(n - 1) / 2] : (x[n / 2 - 1] + x[n / 2]) / 2; };
    const bk = r => `${dOf(r)}|${String(r.name || '').replace(/\s/g, '')}` + (kind === 'apt' ? '|' + Math.round(r.area) : '');   // 아파트는 같은 단지·같은 면적끼리
    const pair = (sl, jl, wl) => { const B = new Map(); const add = (l, f) => l.forEach(r => { if (!(r.area > 0) || !String(r.name || '').trim()) return; (B.get(bk(r)) || B.set(bk(r), { s: [], j: [], w: [] }).get(bk(r)))[f].push(r); });
      add(sl, 's'); add(jl, 'j'); add(wl, 'w'); const rs = [], ys = [];
      B.forEach(b => { const sp = mdn(b.s.map(r => r.amt / r.area)); if (!sp) return; const jp = mdn(b.j.map(r => r.dep / r.area)); if (jp) rs.push(jp / sp);
        const wm = mdn(b.w.map(r => r.mon / r.area)), wd = mdn(b.w.map(r => r.dep / r.area)) || 0; if (wm && sp > wd) ys.push(wm * 12 / (sp - wd)); });
      return { rb: rs.length, yb: ys.length, ratio: rs.length >= 1 ? Math.round(mdn(rs) * 1000) / 10 : null, yld: ys.length >= 1 ? Math.round(mdn(ys) * 1000) / 10 : null, thin: rs.length < 3 || ys.length < 3 }; };   // 대표 12/24 22:05: 건수가 적어도 숨기지 않고 짝지은 건물 수와 함께(3곳 미만은 참고)
    const one = (sl, jl, wl) => Object.assign({ n: sl.length, jn: jl.length, wn: wl.length, sale: med(sl.map(r => r.amt)), jeonse: med(jl.map(r => r.dep)), wdep: med(wl.map(r => r.dep)), wmon: med(wl.map(r => r.mon)) }, pair(sl, jl, wl));
    const sdS = /광주/.test(String(S.sd || '')) ? '광주' : String(S.sd || '').replace(/(특별자치시|특별자치도|특별시|광역시|통합특별시|도)$/, '').replace(/^(충청|전라|경상)(북|남)$/, (m, x, y) => x[0] + y).slice(0, 2);
    const where = [/^[동서남북중]구$/.test(S.gu) || /^[가-힣]{1,2}구$/.test(S.gu) ? sdS + ' ' + S.gu : S.gu, S.dong].filter(Boolean).join(' '), band = ar ? ` · 전용 ${Math.round(ar * 0.85)}~${Math.round(ar * 1.15)}㎡` : '';
    const basis = `${where} ${SK[2]} 최근 ${years > 1 ? years + '년' : '1년'}(매매 ${from.slice(0, 4)}.${from.slice(4, 6)}.${from.slice(6, 8)}~${today.slice(0, 4)}.${today.slice(4, 6)}.${today.slice(6, 8)}${rEnd !== today ? ` · 전월세 ${rFrom.slice(0, 4)}.${rFrom.slice(4, 6)}.${rFrom.slice(6, 8)}~${rEnd.slice(0, 4)}.${rEnd.slice(4, 6)}.${rEnd.slice(6, 8)}` : ''} 계약) 국토교통부 매매·전월세 실거래 중간값${band} — 전세가율·단순 수익률은 같은 건물(단지)의 매매와 전세·월세를 짝지어 전용 ㎡당으로 계산한 건물별 값의 가운데 값(짝 수를 함께 — 3곳 미만은 참고), 수익률 = 월세 × 12 ÷ (매매 − 월세 보증금), 세금·관리비·공실 빼기 전`;
    if (a.mode === 'rank' || a.mode === 'yield') {
      const byY = a.mode === 'yield', kw = kind === 'apt' ? '단지' : '동';
      const key = r => kind === 'apt' ? `${dOf(r)} ${r.name}` : dOf(r), G = new Map();
      sale.forEach(r => { const k = key(r); if (!k.trim()) return; (G.get(k) || G.set(k, { s: [], j: [], w: [] }).get(k)).s.push(r); });
      jeon.forEach(r => { const g = G.get(key(r)); if (g) g.j.push(r); }); wol.forEach(r => { const g = G.get(key(r)); if (g) g.w.push(r); });
      const list = [...G.entries()].map(([k, g]) => Object.assign({ name: k, pl: { k: kind, g: String(S.g || S.code || g.s[0].g || ''), gu: String(S.gu || '').split(' ').pop(), d: g.s[0].dong, j: kind === 'apt' ? g.s[0].jibun || '' : '', n: kind === 'apt' ? g.s[0].name : '', a: kind === 'apt' ? g.s[0].area : 0 } }, one(g.s, g.j, g.w))).filter(x => (byY ? x.yld : x.ratio) != null).sort((x, y) => byY ? y.yld - x.yld : y.ratio - x.ratio).slice(0, 10);
      if (!list.length) return { empty: true, basis };
      /* 임대수익률 순위(mode yield): 전세가율과 다른 지표 — 수익률을 물었는데 전세가율 순위표밖에 없어 전세가율 1위를 수익률 1위로 말하던 것(O7A-4). 같은 건물 매매·월세 짝, 짝 수 함께 */
      if (byY) return { mode: 'rank', by: 'yield', where, list, basis, rows: list.map((x, i) => `${i + 1}. ${x.name} — 단순 임대수익률 연 ${x.yld}% (매매 ${won(x.sale)} ${x.n}건 · 월세 보증금 ${won(x.wdep || 0)}·월 ${won(x.wmon)} ${x.wn}건 · 짝 ${x.yb}${kind === 'apt' ? '개 면적' : '곳'}${x.yb < 3 ? ' — 참고' : ''})`),
        tbl: { cap: `${where} ${SK[2]} 임대수익률 높은 ${kw} — 단순 수익률(연) 높은 순(같은 건물 매매·월세 짝 수 함께 — 3곳 미만은 참고)${band}`, sort_basis: '단순 임대수익률 높은 순', head: [kw, '매매 중간값', '월세 중간값(보증금·월)', '단순 수익률(연)', '거래 수(매매·월세)'],
          rows: list.map((x, i) => [`${i + 1}. ${x.name}`, won(x.sale), `${won(x.wdep || 0)} · 월 ${won(x.wmon)}`, `${x.yld}%`, `${x.n}·${x.wn}건 · 짝 ${x.yb}${kind === 'apt' ? '개 면적' : '곳'}`]) } };
      return { mode: 'rank', by: 'ratio', where, list, basis, tbl: { cap: `${where} ${SK[2]} 전세가율 높은 ${kind === 'apt' ? '단지' : '동'} — 전세가율 높은 순(임대수익률 순위 아님 · 같은 건물 매매·전세 짝 수 함께 — 3곳 미만은 참고)${band}`, sort_basis: '전세가율 높은 순',
        head: [kind === 'apt' ? '단지' : '동', '매매 중간값', '전세 중간값', '전세가율', '거래 수(매매·전세)'], rows: list.map((x, i) => [`${i + 1}. ${x.name}`, won(x.sale), won(x.jeonse), `${x.ratio}%`, `${x.n}·${x.jn}건 · 짝 ${x.rb}${kind === 'apt' ? '개 면적' : '곳'}`]) } };
    }
    const o = one(sale, jeon, wol);
    if (!o.n && !rent.length) return { empty: true, basis };
    /* 대표값은 공용 계산(rep-core — 대표 12/27 '같은 데이터·같은 계산' · 5회차 정의 차이 18턴: 전세 대표값이 도구마다 달라 정답 region_lease 와 market_lookup 이 갈림):
       매매·전세·월세 가운데값 = 기간 공통 규칙(시·군·구 자료 마지막 계약일부터 3개월, 5건 미만이면 1년) · 전세·월세는 신규 계약(갱신 포함은 참고). 전세가율·수익률은 같은 건물 짝이라 최근 1년(짝이 적으면 3년)으로 따로 */
    const RPc = root.JDJ_REP || (typeof require === 'function' ? (() => { try { return require('./rep-core.js'); } catch (e) { return null; } })() : null);
    let rp = null;
    if (RPc && (years || 1) === 1) { const nb = r => String(r.date || '').replace(/\D/g, ''), RR = R.rows.filter(r => r.dep != null && inA(r)).map(r => Object.assign({}, r, { date: nb(r) })), SS = S.rows.filter(r => r.amt > 0 && inA(r)).map(r => Object.assign({}, r, { date: nb(r) }));
      const rr = RPc.rentRep(RR, RPc.window(rEnd)), sp = RPc.pick(SS, RPc.window(today)), lb = x => x && x.lead ? { v: x.v, n: x.n, label: x.label, period: x.period, from: x.from, to: x.to } : null;
      rp = { sale: lb(sp), j: lb(rr.j), jref: rr.j && rr.j.ref ? lb(rr.j.ref) : null, w: rr.w && rr.w.lead ? Object.assign(lb(rr.w), { dep: rr.w.dep }) : null, basis: '전세·월세는 신규 계약 기준(갱신 포함 값은 참고)' };
      if (rp.sale) { o.sale = Math.round(rp.sale.v); o.n = rp.sale.n; } if (rp.j) { o.jeonse = Math.round(rp.j.v); o.jn = rp.j.n; } if (rp.w) { o.wmon = Math.round(rp.w.v); o.wdep = rp.w.dep != null ? Math.round(rp.w.dep) : o.wdep; o.wn = rp.w.n; }
      o.rep = rp; }
    const per = x => x ? `${x.label} ${x.period}` : `최근 1년 ${from.slice(0, 4)}.${from.slice(4, 6)}.${from.slice(6, 8)}~${today.slice(0, 4)}.${today.slice(4, 6)}.${today.slice(6, 8)} 계약`;
    return { mode: 'stat', where, o, basis: rp ? basis + ` · 대표값(매매 ${per(rp.sale)} · 전세 신규 ${per(rp.j)}${rp.w ? ` · 월세 신규 ${per(rp.w)}` : ''}) — 전세가율·수익률은 최근 1년 같은 건물 짝` : basis, tbl: { cap: rp ? `${where} ${SK[2]} 매매·전월세 대표값(기간 공통 규칙 · 전세·월세는 신규 계약${band})` : `${where} ${SK[2]} 매매·전월세 중간값(최근 ${years > 1 ? years + '년' : '1년'} ${from.slice(0, 4)}.${from.slice(4, 6)}.${from.slice(6, 8)}~${today.slice(0, 4)}.${today.slice(4, 6)}.${today.slice(6, 8)} 계약${band})`, head: rp ? ['항목', '값', '거래 수·기간'] : ['항목', '값', '거래 수'],
      rows: (rp ? [['매매 가운데값', o.sale != null ? won(o.sale) : '-', `${o.n}건 · ${per(rp.sale)}`], ['전세 가운데값(신규 계약)', o.jeonse != null ? won(o.jeonse) : '-', `${o.jn}건 · ${per(rp.j)}`]].concat(rp.jref && rp.jref.v != null ? [['전세(갱신 포함 — 참고)', won(Math.round(rp.jref.v)), `${rp.jref.n}건 · ${per(rp.jref)}`]] : []).concat([['월세(보증금·월세) 가운데값(신규 계약)', o.wmon != null ? `${won(o.wdep || 0)} · 월 ${won(o.wmon)}` : '-', `${o.wn}건 · ${per(rp.w)}`]])
      : [['매매 중간값', o.sale != null ? won(o.sale) : '-', `${o.n}건`], ['전세 중간값', o.jeonse != null ? won(o.jeonse) : '-', `${o.jn}건`], ['월세(보증금·월세) 중간값', o.wmon != null ? `${won(o.wdep || 0)} · 월 ${won(o.wmon)}` : '-', `${o.wn}건`]]).concat([['전세가율(같은 건물 짝)', o.ratio != null ? `${o.ratio}%` : '-', `짝 ${o.rb}곳${o.rb && o.rb < 3 ? ' — 참고' : ''}`], ['단순 수익률(연, 같은 건물 짝)', o.yld != null ? `${o.yld}%` : '-', `짝 ${o.yb}곳${o.yb && o.yb < 3 ? ' — 참고' : ''}`]]) } };
  }
  /** #440 계산 화면 공용 계약. 도구가 calcView={title,inputs:[{label,value}],result:{label,value},rows:[{label,value,note}]} 생성.
      성공한 도구 결과에만 연결하며, 문자열 그대로 보여 주고 유추/계산/단위 변경하지 않는다. 누락값은 임의로 0을 채우지 않음. */
  const CALC_Q = /(얼마|계산|세금|세액|취득세|양도세|양도소득세|보유세|종부세|종합부동산세|재산세|증여세|상속세|중개\s*보수|복비|한도|대출|이자|상환|수익률|전세가율|가점|점수|몇\s*점|분담금|비용|부족|남는|순자금|규모|몇\s*(층|평|㎡|채|년|개월)|지을\s*수|용적률|건폐율|이면\s*[?？]?\s*$|라면\s*[?？]?\s*$|하면\s*[?？]?\s*$|면\s*[?？]\s*$|[0-9]\s*(억|천|만))/;
  function calcViewsOf(results) {
    const out = [];
    for (const x of results || []) {
      if (!x || !x.r || !x.r.ok) continue;
      const v = x.r.calcView || (x.r.value && x.r.value.calcView);
      if (!v || typeof v !== 'object' || typeof v.title !== 'string' || !v.title.trim()) continue;
      const kv = z => z && typeof z.label === 'string' && z.label.trim() && (typeof z.value === 'string' && z.value.trim() || typeof z.value === 'number' && Number.isFinite(z.value)) ? { label: z.label, value: String(z.value), note: typeof z.note === 'string' ? z.note : '' } : null;
      const rows = z => (Array.isArray(z) ? z : []).map(kv).filter(Boolean);
      const inputs = rows(v.inputs), detail = rows(v.rows), result = kv(v.result);
      if (!result && !detail.length && !inputs.length) continue;
      const assume = [].concat(Array.isArray(x.r.assume) ? x.r.assume : [], typeof x.r.assumed === 'string' ? [x.r.assumed] : [], Array.isArray(v.assume) ? v.assume : []).filter(z => typeof z === 'string' && z.trim());
      const item = {title:v.title, inputs, result, rows:detail, assume:[...new Set(assume)], asOf:typeof x.r.asOf === 'string' ? x.r.asOf : ''};
      /* 같은 계산(제목·결과·과정이 같음)은 한 장만 — 미리 계산한 후보와 AI 가 다시 부른 결과가 겹치면 가정 줄만 합침(운영 시험 12/24 '계산표 두 장') */
      const key = o => JSON.stringify([o.title, o.result, o.rows]), same = out.find(o => key(o) === key(item));
      if (same) same.assume = [...new Set(same.assume.concat(item.assume))]; else out.push(item);
    }
    return out;
  }

  /* ---------- 답 끝 바로가기(대표 12/26 — 모든 AI 답 마지막에 주제에 맞는 화면 단추, 지역·단지·면적을 주소에) ----------
     주제: 시세 → 내 집 시세·지도 · 세금 → 그 세금 계산기 · 매물 판단 → 매물 가격 확인 · 청약 → 청약 · 상가·건물·토지 → 상가 지도 · 전월세 → 전월세 · 대출 → 대출 계산기.
     도구 결과(단지·지역 코드)와 질문 글에서만 — 숫자를 만들지 않음. AI 가 답을 못 만들었을 때(실패 안내)도 같은 함수(질문 글만) */
  const CK_T = { apt: 'apt', offi: 'offi', off: 'offi', villa: 'villa', shop: 'comm', building: 'comm', comm: 'comm', land: 'land', factory: 'comm' };
  function topicOf(results, t) {
    const R = (results || []).filter(x => x && x.tool), has = re => R.some(x => re.test(x.tool)), q = String(t || '');
    if (has(/^(transfer_tax)$/) || /(양도세|양도소득세|비과세)/.test(q)) return 'cgt';
    if (has(/^(acq_tax|closing_costs)$/) || /(취득세|부대\s*비용|중개\s*보수|복비)/.test(q)) return 'acq';
    if (has(/^(comp_tax)$/) || /(종부세|종합부동산세|보유세|재산세)/.test(q)) return 'cpt';
    if (has(/^(price_check)$/) || /(나왔는데|매물|적당해|비싼\s*거|싼\s*거|살\s*만해|호가)/.test(q)) return 'check';
    if (has(/^(chungyak|cy_scores|cy_notices|cy_nearby|presale_notice)$/) || /(청약|가점|특별공급|분양\s*공고|당첨)/.test(q)) return 'cy';
    if (R.some(x => x.tool === 'loan_limit' && x.r && x.r.why === 'gap' && x.r.value && x.r.value.kind)) return 'comm';   // 상가·토지·건물 대출(주택 대출 계산은 막힘 — critical-385 MX029): 주택 대출 계산기 대신 상가 화면
    if (has(/^(comm_price|comm_loan|lot_lookup)$/) || R.some(x => /^(nonres_rank|trade_volume|area_trades)$/.test(x.tool) && /^(shop|building|factory|land)$/.test(String((x.args || {}).kind || ''))) || /(상가|건물|빌딩|공장|창고|토지|땅|임야|농지)/.test(q)) return 'comm';
    if (has(/^(loan_limit|afford)$/) || /(대출|LTV|DSR|주담대|이자)/i.test(q)) return 'loan';
    if (R.some(x => x.tool === 'budget_search' && /^(jeonse|wolse)$/.test(String((x.args || {}).deal || '')))) return 'rent';   // 전세·월세 예산 후보(4회차 m06-3·m12-3 — 전세 대화 뒤 '어디를 볼 수 있어?'에 매매 바로가기)
    if (has(/^(region_lease|lease_calc|hug_check|jeonse_loan|villa_gap)$/) || /(전세|월세|전월세|보증금|전세가율|보증\s*보험|반환\s*보증|HUG|깡통|역전세|확정\s*일자|전입\s*신고)/i.test(q)) return 'rent';   // 전세 안전·보증보험 이어 묻기(P0 x06 2턴 '보증보험 들 수 있어?'에 '내 집 시세' 바로가기)도 전월세 주제
    return 'sise';
  }
  function shortcuts(results, t, E) {
    E = E || {}; let R = (results || []).filter(x => x && x.tool); const L = [], put = (tt, href) => { if (href && !L.some(l => l.href === href) && L.length < 3) L.push({ t: tt, href, sc: 1 }); };
    const AT = root.JDJ_ATOOLS || (typeof require === 'function' ? (() => { try { return require('./assistant-tools.js'); } catch (e) { return null; } })() : null);
    /* 단지: 이번 도구 결과의 단지(단지 찾기 value) */
    const dj = R.map(x => x.tool === 'danji_find' && x.r && x.r.ok && x.r.value ? x.r.value : (x.args && x.args.danji && typeof x.args.danji === 'object' ? x.args.danji : null)).filter(Boolean).pop();
    /* 지역 코드: 도구 인자 code → 지역 이름(화면 지역 사전) */
    const sg = E.sggList || [];
    let code = ''; for (const x of R) { const a = x.args || {}; if (/^\d{5}$/.test(String(a.code || ''))) code = String(a.code); else if (typeof a.region === 'string' && a.region && E.G && E.G.extract) { const e = E.G.extract(a.region, { sgg: sg, sido: E.sidoList || [] }); if (e && e.region && e.region.code) code = String(e.region.code); } }
    if (!code && dj && /^\d{5}$/.test(String(dj.code || ''))) code = String(dj.code);
    if (!code && t && E.G && E.G.extract) { const e = E.G.extract(String(t), { sgg: sg, sido: E.sidoList || [] }); if (e && e.region && e.region.code) code = String(e.region.code); }
    /* 종류 근거는 이어 묻기 단추와 같은 한 곳(asst-style activeKind) — 모르면 전월세 바로가기를 만들지 않음(아파트 기본값 금지) */
    const ASK = root.JDJ_ASTYLE || (typeof require === 'function' ? (() => { try { return require('./asst-style.js'); } catch (e) { return null; } })() : null), KI = ASK && ASK.kindInfo ? ASK.kindInfo(t, R, E.ctxAll, E.metaNo) : { k: '', block: '', neg: new Set(), pos: new Set() }, K = KI.k;
    /* 사용자가 거절한 종류는 주제·바로가기 근거에서 뺌(도구 인자의 종류·이번 말의 낱말 모두) */
    const NK = x => KI.neg.has(x === 'building' || x === 'comm' ? 'shop' : x === 'off' ? 'offi' : x); R = R.map(x => NK(String((x.args || {}).kind || '')) ? Object.assign({}, x, { args: Object.assign({}, x.args, { kind: '' }) }) : x);
    if (KI.neg.size) { const W = { shop: /(상가|점포|꼬마\s*빌딩|빌딩|통\s*건물|건물)/g, factory: /(공장|창고)/g, land: /(토지|땅|임야|농지|지목)/g }; Object.keys(W).forEach(k => { if (KI.neg.has(k)) t = String(t || '').replace(W[k], ' '); }); }
    const kindArg = K || KI.block ? K : (R.map(x => (x.args || {}).kind).filter(Boolean).pop()) || (/오피스텔/.test(t) ? 'offi' : /(빌라|다세대|연립)/.test(t) ? 'villa' : /(단독\s*주택|다가구|단독)/.test(t) ? 'house' : /(상가|건물|빌딩|공장|창고)/.test(t) ? 'comm' : /(토지|땅)/.test(t) ? 'land' : 'apt');
    const area = R.map(x => +((x.args || {}).area) || 0).filter(v => v > 0).pop() || 0;
    /* 주제가 이번 말·도구로 안 잡히면(기본 '시세') 앞 사용자 말(E.ctxU — 최근 2개)로 다시(4회차 바로가기 47턴: '그럼 5억 정도면 어디를 볼 수 있어?'(앞 말 '전세는?')에 전월세 바로가기 없음) */
    const has = R0 => (R0 || []).some(x => x && x.r && x.r.ok && /^(recent_trades|area_trades|market_lookup|region_rank|price_trend|danji_compare)$/.test(x.tool));   // 이번 턴이 시세 도구를 썼으면 시세 그대로
    let tp = topicOf(R, t); if (tp === 'sise' && E.ctxU) { const t2 = topicOf([], E.ctxU); if (t2 !== 'sise' && t2 !== 'check') tp = t2; }
    /* 그래도 '시세'면 대화 전체 사용자 말(첫 말 포함)의 주제로(7회차 바로가기 주제 다름 11턴 — 토지 대화 qb03 2~5턴·대출 qb02-5에 '내 집 시세' 바로가기) */
    if (tp === 'sise' && E.ctxAll && !has(R)) { const t3 = topicOf([], E.ctxAll); if (t3 !== 'sise' && t3 !== 'check') tp = t3; }
    const has0 = re => R.some(x => re.test(x.tool));
    const danjiH = dj && AT && AT.danjiHref ? AT.danjiHref(dj, area ? String(area) : '') : '';
    /* 전월세 화면(jeonse/)이 받는 종류만: 아파트 a·주택(단독·다가구) d·오피스텔 o·빌라 v — 상가·빌딩·토지·공장은 전월세 화면이 없어 링크를 내지 않음(12/28 ChatGPT HOLD #926 DQ7 — 다가구·오피스텔 별칭·상가가 아파트 k=a 로 가던 것) */
    const JK = ({ apt: 'a', offi: 'o', villa: 'v', house: 'd' })[K] || '', jeonseH = JK ? 'jeonse/?' + ['k=' + JK, code ? 'g=' + code : ''].filter(Boolean).join('&') : '';
    const KD = { offi: 'o', off: 'o', villa: 'v', house: 'd', house_rent: 'd', shop: 'bld', building: 'bld', comm: 'bld', factory: 'bld', land: 'land' }, kd = KD[kindArg] || '';
    const mapH = kd ? 'map/?kd=' + kd : KI.block ? 'map/' : code ? 'map/?hq=' + encodeURIComponent(JSON.stringify({ d: [], g: [code], t: ['apt'], l: [], b: null, r: null, w: null, p: null, a: null, y: null, x: 0, f: { any: [], all: [] } })) : 'map/';   // 지도 종류 kd(assets/map-kinds.js) · 아파트는 지역 조건(hq)
    const ck = CK_T[kindArg] || 'apt', checkH = 'check/?' + [KI.block ? '' : 't=' + ck, code ? 'g=' + code : '', dj && dj.dong ? 'dn=' + encodeURIComponent(dj.dong) : ''].filter(Boolean).join('&');
    const nm = dj && dj.apt ? String(dj.apt).slice(0, 20) : '';
    switch (tp) {
      case 'cgt': put('양도세 계산기', 'tax/#cgt'); break;
      case 'acq': if (/(전세\s*(끼|안고|를\s*끼)|갭)/.test(String(t || '')) && jeonseH) put('전월세 시세', jeonseH);   // '전세 끼고 사면 내 돈'(10회차 r3-3)은 전세 시세도
        put('취득세 계산기', 'tax/#acq'); if (/(부대|중개|복비)/.test(String(t || ''))) put('부대비용 계산기', 'tax/cost/'); break;
      case 'cpt': put('종부세·재산세 계산기', 'tax/#cpt'); break;
      case 'check': put('매물 가격 확인', checkH); break;
      case 'cy': put('청약 공고·가점', 'chungyak/'); break;
      case 'comm': if (KI.block) { const P = [...KI.pos]; if (P.length && P.every(k => /^(shop|factory|land)$/.test(k))) { if (P.some(k => k !== 'land')) put('상가·건물 지도', 'map/?kd=bld'); if (KI.pos.has('land')) put('토지 지도', 'map/?kd=land'); } else put('지도에서 보기', 'map/'); break; }   // 여러 종류 비교·거절: 한 종류로 단정하지 않음
        put(kd === 'land' ? '토지 지도' : '상가·건물 지도', 'map/?kd=' + (kd === 'land' ? 'land' : 'bld')); put('매물 가격 확인', 'check/?t=' + (ck === 'land' ? 'land' : 'comm') + (code ? '&g=' + code : '')); break;
      case 'loan': put('대출 계산기', 'loan/'); break;
      case 'rent': if (/(보증\s*보험|반환\s*보증|HUG|깡통|역전세|위험|안전|떼일|돌려\s*받)/i.test(String(t || '')) || has0(/^(hug_check|lease_calc)$/)) put('전세 안전 점검', 'jeonse/safety/'); if (jeonseH) put('전월세 시세', jeonseH); break;
      default: break;
    }
    /* 부동산 종류 바로가기는 늘(대표 '답 끝 해당 카테고리 바로가기' · 4회차 s073 '세종시 토지 분양'·s151 '통건물 분양'에 분양 화면만): 토지 → 토지 지도, 상가·건물·공장 → 상가·건물 지도 */
    if (KI.block) { /* 종류를 단정하지 않음 */ } else if (kd === 'land' || /(토지|땅|임야|농지|지목)/.test(String(t || ''))) put('토지 지도', 'map/?kd=land'); else if (kd === 'bld' || /(상가|건물|빌딩|공장|창고|사무실)/.test(String(t || ''))) put('상가·건물 지도', 'map/?kd=bld');
    if (danjiH && !KI.neg.has('apt')) put(nm ? `${nm} 내 집 시세` : '내 집 시세', danjiH);
    else if (!KI.block && (tp === 'sise' || tp === 'rent' || tp === 'check')) put('내 집 시세', kindArg === 'offi' ? 'mine/?t=o' + (code ? '&og=' + code : '') : kindArg === 'villa' ? 'mine/?t=v' + (code ? '&vg=' + code : '') : 'mine/');
    if (/^(sise|rent|check)$/.test(tp)) put('지도에서 보기', mapH);
    return L;
  }

  /* ---------- 조건 줄·조건 직접 입력 단추(12/26 v2 이식 — assistant-hybrid.js 에서 옮김: 대표 12/16 21:29 '모든 답에 조건을 직접 넣어 찾는 화면 단추' · 12/26 09:38 '조건마다 누르면 고칠 수 있게') ---------- */
  const TL = () => root.JDJ_ATOOLS || (typeof require === 'function' ? (() => { try { return require('./assistant-tools.js'); } catch (e) { return null; } })() : null);
  const GC = () => root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null);
  const won = m => { const T = TL(); return T && T.won ? T.won(m) : String(m); };
  const LOCAL_RX = /(부산|대구|광주광역|대전|울산|세종|강원|충북|충남|충청|전북|전남|전라|경북|경남|경상|제주|창원|청주|천안|전주|포항|김해|구미|원주|춘천|여수|순천|목포|진주|양산|거제|아산)/;
  const FORM_RE = /^(?:\.\/)?(?:loan\/(?:refi\/)?|buy\/(?!report)|tax\/(?:transfer\/|cost\/|count\/)?|switch\/(?:rent\/)?|chungyak\/(?:price\/)?|jeonse\/(?:safety|guard)\/|villa\/calc\/|retire\/|check\/)(?:[?#].*)?$/;
  /* ---------- '조건 직접 입력해서 찾기'(대표 12/16 21:29 — 혹시 답을 잘못 찾아 줄 경우를 대비해 모든 답에 조건을 직접 넣어 찾는 화면 단추) ----------
     이번 답에 쓴 주 도구 → 그 일을 하는 화면, 사용자가 말한 조건(근거 확인을 통과하고 사용자 글에 있는 값 — 가정값·앞 결과에서 온 값은 빼요)만 주소로 미리 채워 보내요.
     맞는 화면이 없으면 고민 해결 길잡이(solve/?q=질문&form=1 — 양식으로 고르기). sum: '이렇게 이해했어요' 한 줄(잘못 알아들었으면 바로 보이게) */
  const COND_T = '조건 직접 입력해서 찾기';
  const COND_PRI = ['redev_pick', 'redev_value', 'redev_zone', 'redev_stage', 'danji_compare', 'transfer_tax', 'acq_tax', 'comp_tax', 'cy_scores', 'chungyak', 'loan_limit', 'afford', 'switch_funds', 'budget_search', 'villa_gap', 'nonres_rank', 'region_rank', 'recent_trades', 'future_value', 'danji_facility', 'danji_find', 'price_trend', 'region_stats', 'trade_volume', 'supply_info', 'public_stats'];
  const KIND_KO = { apt: '아파트', villa: '빌라', offi: '오피스텔' };
  const pathOf = h => String(h || '').replace(/^\.\//, '').split(/[?#]/)[0];
  /** 사용자 글에 있는 값만(근거 확인은 앞 도구 결과 숫자도 통과시키므로 한 번 더 — 주소에 지어낸 값이 들어가지 않게) */
  /** 사용자 글에 있는 값만(주소에 지어낸 값이 들어가지 않게 — v1 groundArgs 대신 같은 뜻의 짧은 확인, 12/26 v2 이식) */
  const OWN_RX = { none: /(무주택|집없|집이없|집은없)/, first: /(생애최초|생애첫|처음사|첫집)/, one: /(1주택|한채|1채|집한채|집이한)/, multi: /(2주택|3주택|두채|세채|2채|3채|다주택)/ };
  function saidArgs(name, args, texts) {
    const T = TL(), sp = ((T && T.TOOLS) && (T.TOOLS[name] || {}).args) || {}, out = {}, G = GC(), all = texts.map(x => (G && G.spokenFix ? G.spokenFix(String(x || '')).text : String(x || ''))).join(' '), f = all.replace(/\s+/g, '');
    const ms = G && G.moneys ? G.moneys(all).map(m => +m.v) : [], ds = (all.match(/\d+(?:\.\d+)?/g) || []).map(Number);
    for (const [k, v] of Object.entries(args || {})) {
      const s = sp[k]; if (!s || v == null || v === '' || k === 'assume') continue;
      let ok = true;
      if (s.type === 'money') ok = ms.some(m => m === +v);
      else if (s.type === 'when') ok = ds.some(d => d >= 1900 && String(v).indexOf(String(d)) === 0);
      else if (s.type === 'int') ok = ds.some(d => +d === +v) || (k === 'area' && ds.some(d => Math.round(d * 3.3058 / 1.3) === +v || Math.abs(d * 2.5 - +v) <= 3)) || (k === 'hh' && new RegExp(+v + '\\s*(주택|채)').test(all));
      else if (k === 'own') ok = OWN_RX[v] ? OWN_RX[v].test(f) : false;
      else if (k === 'homeown') ok = v === 'n' ? /(무주택|집없|집이없)/.test(f) : /(집있|집이있|주택소유|1주택|유주택)/.test(f);
      if (ok) out[k] = v;
    }
    return out;
  }
  function regionOf(v, E) {
    const G = E && E.G; if (!v || !G || !G.extract) return null;
    const ex = G.extract(String(v), { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] });
    if (ex && ex.region && ex.region.code) return { code: ex.region.code, name: ex.region.name, short: ex.region.short || '' };
    if (ex && ex.sido) { const s = ((E && E.sidoList) || []).find(x => x.name === ex.sido); return { code: '', name: ex.sido, short: s ? s.short : String(ex.sido).slice(0, 2) }; }
    return null;
  }
  const qs = o => Object.keys(o).filter(k => o[k] != null && o[k] !== '').map(k => k + '=' + encodeURIComponent(String(o[k]))).join('&');
  const hs = (v, o) => { const p = Object.keys(o).filter(k => o[k] != null && o[k] !== '').map(k => k + '=' + encodeURIComponent(String(o[k]))); return v + (p.length ? ';' + p.join(';') : ''); };
  const isoD = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '';
  const whenKo = v => { const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(String(v || '')); return m ? `${m[1]}년${m[2] ? ` ${+m[2]}월` : ''}${m[3] ? ` ${+m[3]}일` : ''}` : String(v || ''); };
  /** used: [{ tool, args(사용자 값만) }] · o: { t 질문, E, links 답의 링크 } → { t, href, sum[] } */
  /** 도구 없이 답했을 때 질문 낱말로 그 분야 화면(대표 12/17 13:22 '청약은 청약, 대출은 대출, 양도세는 양도세 — 전체로 넘어가면 불편') — 맞는 분야가 없으면 '' (길잡이) */
  const CAT_RX = [[/(전세\s*사기|깡통|보증보험|반환보증|등기부|선순위|전세\s*안전)/, 'jeonse/safety/'], [/(청약|가점|특별공급|특공|분양권|당첨|무순위|줍줍)/, 'chungyak/'],
    [/(양도세|양도소득세|비과세)/, 'tax/#cgt'], [/(취득세)/, 'tax/#acq'], [/(종부세|종합부동산세|보유세|재산세)/, 'tax/#cpt'], [/(증여|상속)/, 'tax/'],
    [/(대출|LTV|DSR|DTI|주담대|디딤돌|보금자리|이자)/i, 'loan/'], [/(재개발|재건축|분담금|정비구역|뉴타운|모아타운)/, 'villa/zone/'], [/(갈아타|이사\s*(갈|할)|만기\s*이사|재계약)/, 'switch/timing/'],
    [/(전세|월세|전월세|보증금)/, 'jeonse/'], [/(상가|건물|빌딩|공장|창고|사무실)/, 'map/?k=bld'], [/(토지|땅)/, 'map/?k=land'], [/(얼마짜리|살 수 있는 집|내 집 마련|예산)/, 'buy/']];
  function catOf(t) { const s = String(t || ''); const hit = CAT_RX.find(x => x[0].test(s)); return hit ? hit[1] : ''; }
  function condOf(used, o) {
    o = o || {}; const E = o.E || {}, T = TL(), links = Array.isArray(o.links) ? o.links : [];
    const pick = COND_PRI.map(n => used.filter(u => u && u.tool === n).pop()).find(Boolean);
    const solve = () => { const fl = links.find(l => l && FORM_RE.test(String(l.href || ''))); return fl ? fl.href : 'solve/?q=' + encodeURIComponent(String(o.t || '').slice(0, 200)) + '&form=1'; };
    const out = (href, sum) => ({ t: COND_T, href: href || solve(), sum: (sum || []).filter(Boolean).slice(0, 6) });
    if (!pick) { const hq = links.find(l => /^map\/\?hq=/.test(String(l.href || ''))); return out(hq ? hq.href : catOf(o.t), []); }
    const a = pick.args || {}, sum = [], rg = a.region ? regionOf(a.region, E) : (a.code ? { code: a.code, name: (((E.sggList || []).find(x => x.code === a.code)) || {}).name || '', short: '' } : null);
    const rgName = (a.region ? String(a.region) : rg && rg.name ? rg.name : '') + (typeof a.dong === 'string' && a.dong && String(a.region || '').indexOf(a.dong) < 0 ? ' ' + a.dong : '');   // 동을 말했으면 동까지(대표 지인 12/27 '성북동 10억 이하 빌라'가 '이렇게 이해했어요: 성북구')
    const mine = links.filter(l => /^mine\/\?/.test(String(l.href || '')) && /[?&]d=/.test(l.href));
    switch (pick.tool) {
      case 'budget_search': {
        const k = a.kind || '', d = a.deal;
        if (d === 'wolse') sum.push(a.rent_max ? `월세 ${won(a.rent_max)} 이하` : '월세', a.max ? `보증금 ${won(a.max)} 이하` : '');
        else if (d === 'jeonse') sum.push(a.max ? `전세 ${won(a.max)} 이하` : '전세');
        else sum.push(a.max ? `매매 ${won(a.max)} 이하` : '매매');
        if (a.min) sum.push(`${won(a.min)} 이상`);
        sum.push(rgName, KIND_KO[k] || '', a.area ? `전용 ${a.area}㎡` : '', a.commute_to ? `${a.commute_to}까지${a.commute_max ? ` ${a.commute_max}분 안` : ''}` : '');
        if (k === 'villa' || k === 'offi') {
          if (d === 'sale') return out(rg && rg.code ? (k === 'offi' ? `mine/?t=o&og=${rg.code}` : `mine/?t=v&vg=${rg.code}`) : (k === 'offi' ? 'mine/?t=o' : 'mine/?t=v'), sum);
          return out('jeonse/?' + qs({ k: k === 'offi' ? 'o' : 'v', g: rg && rg.code, sdn: rg && !rg.code ? rg.short : '' }), sum);
        }
        const hq = { d: [], g: rg && rg.code ? [rg.code] : [], t: ['apt'], l: d ? [d] : [], b: a.max || a.min ? [a.min || 0, a.max || 0] : null, r: null, w: null, p: null, a: null, y: null, x: 0, f: { any: [], all: [] } };
        if (a.rent_max) hq.m = a.rent_max;
        return out('map/?hq=' + encodeURIComponent(JSON.stringify(hq)), sum);
      }
      case 'afford': {
        const r = rg ? (/^11/.test(rg.code) || rg.short === '서울' ? 'seoul' : LOCAL_RX.test(rg.name || '') ? 'local' : '') : '';
        sum.push(a.income ? `연 소득 ${won(a.income)}` : '', a.cash ? `가진 현금 ${won(a.cash)}` : '', a.debt_pay ? `다른 대출 월 ${won(a.debt_pay)}` : '', a.pay ? `월 상환 ${won(a.pay)}` : '', { none: '무주택', first: '생애최초', one: '1주택' }[a.own] || '', rgName, a.rate ? `금리 ${a.rate}%` : '', a.term ? `${a.term}년 만기` : '');
        const q = qs({ o: a.own, r, rt: a.rate, tm: a.term }), h = hs('', { i: a.income, c: a.cash, d: a.debt_pay ? a.debt_pay * 12 : '' }).slice(1);   // 소득·현금은 # 뒤에만(서버·통계로 안 감)
        return out('buy/' + (q ? '?' + q : '') + (h ? '#' + h : ''), sum);
      }
      case 'loan_limit': {
        sum.push(a.price ? `집값 ${won(a.price)}` : '', a.income ? `연 소득 ${won(a.income)}` : '', { none: '무주택', first: '생애최초', one: '1주택', multi: '2주택 이상' }[a.own] || '', rgName, a.rate ? `금리 ${a.rate}%` : '');
        const q = qs({ p: a.price, o: a.own, g: rg && rg.code });   // 연 소득은 # 뒤에만(서버·통계로 안 감 — 대출 화면 원칙)
        return out('loan/' + (q ? '?' + q : '') + (a.income ? '#i=' + a.income : ''), sum);
      }
      case 'transfer_tax': {
        const sd = rg && rg.code ? T.sdOf(rg.code) : '', gu = rg && rg.code ? (rg.name || '').split(' ').pop() : '';
        const rsM = a.live === 'acq' && !(a.rs_months > 0) ? null : a.rs_months;   // 쭉 거주 + 0개월(AI 모순) → 쭉 거주로(계산 도구와 같게)
        sum.push(a.acq ? `산 때 ${whenKo(a.acq)}` : a.hold_months > 0 ? `보유 ${a.hold_months % 12 ? Math.floor(a.hold_months / 12) + '년 ' + (a.hold_months % 12) + '개월' : a.hold_months / 12 + '년'}` : '', a.acqp ? `산 가격 ${won(a.acqp)}` : '', a.salep ? `팔 가격 ${won(a.salep)}` : '', a.hh ? `우리 세대 ${a.hh}주택` : '', rsM != null ? `실제로 산 기간 ${rsM}개월` : a.live === 'acq' ? '산 날부터 쭉 거주' : '', rgName);
        return out('tax/#' + hs('cgt', { ad: isoD(a.acq), ap: a.acqp, sp: a.salep, hs: a.hh, rm: rsM, sd: sd && sd !== '그 밖의 지역' ? sd : '', gu: sd && sd !== '그 밖의 지역' ? gu : '' }), sum);
      }
      case 'acq_tax': {
        const nk = { offi: '오피스텔', comm: '상가', building: '건물', land: '토지', farmland: '농지' }[a.kind];   // 주택 외는 '집값'·집 수가 아님(운영 12/23 '강남 상가 12억' → '집값 12억 원')
        sum.push(a.price ? `${nk ? nk + ' 매매가' : '집값'} ${won(a.price)}` : '', a.houses && !nk ? `사고 나면 ${a.houses}주택` : '', a.over85 === 'y' ? '전용 85㎡ 초과' : '', a.first === 'y' ? '생애최초' : '', rgName);
        return out('tax/#' + hs('acq', { pr: a.price, n: a.houses, o85: a.over85 === 'y' ? 1 : '', fh: a.first === 'y' ? 1 : '' }), sum);
      }
      case 'comp_tax': {
        sum.push(a.price ? `공시가격 ${won(a.price)}` : '', a.danji && a.danji.apt ? a.danji.apt : '', a.one === 'y' ? '1세대 1주택' : '', a.age ? `만 ${a.age}세` : '', a.years ? `${a.years}년 보유` : '');
        return out('tax/#' + hs('cpt', { std: a.price }), sum);
      }
      case 'chungyak': {
        const sc = /가점\D{0,6}(\d{1,2})\s*점/.exec(String(o.t || '')), sido = a.csido ? String(a.csido).slice(0, 2) : '';
        sum.push(sc ? `가점 ${sc[1]}점` : '', a.homeown === 'n' ? '무주택' : a.homeown === 'y' ? '집 있음' : '', a.nohome_years != null ? `무주택 ${a.nohome_years}년` : '', a.deps != null ? `부양가족 ${a.deps}명` : '', a.acc_years != null ? `통장 ${a.acc_years}년` : '', a.birth ? `생년 ${whenKo(a.birth)}` : '', sido);
        const q = qs({ score: sc ? sc[1] : '', sido, own: a.homeown, birth: isoD(a.birth), acc: isoD(a.accd) });
        return out('chungyak/' + (q ? '?' + q : ''), sum);
      }
      case 'cy_scores': {   // 지역 청약 당첨 가점 → 청약 화면(그 시·도)
        const sd2 = (String(a.region || '서울').match(/(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)/) || [])[1] || '';
        sum.push(a.region ? String(a.region) : '', a.band != null && a.band !== '' ? ({ 0: '60㎡ 이하', 1: '60~85㎡', 2: '85㎡ 초과' })[a.band] : '', '청약 당첨 가점');
        return out('chungyak/' + (sd2 ? '?sido=' + encodeURIComponent(sd2) : ''), sum);
      }
      case 'switch_funds': sum.push(a.sale ? `팔 집 ${won(a.sale)}` : '', a.buy ? `살 집 ${won(a.buy)}` : ''); return out('switch/', sum);
      case 'redev_pick': {   // 지역 재개발·재건축 구역 순위 → 구역 지도(그 지역)
        sum.push(rgName || '', a.budget ? `예산 ${won(a.budget)}` : '', a.kind === 'rb' ? '재건축' : a.kind === 'rd' ? '재개발' : '재개발·재건축');
        return out('villa/zone/', sum);
      }
      case 'redev_value': case 'redev_zone': case 'redev_stage': {
        const zs = String(a.zones || a.zone || ''), zid = (links.map(l => /^villa\/z\/([^/?#]+)\//.exec(String(l.href || ''))).find(Boolean) || [])[1];
        sum.push(zs, a.price ? `매수가 ${won(a.price)}` : '', a.contrib ? `분담금 ${won(a.contrib)}` : '');
        if (pick.tool === 'redev_value') return out('villa/calc/' + (zid ? '?z=' + zid : ''), sum);
        return out('villa/zone/' + (zid ? '?z=' + zid : ''), sum);
      }
      case 'danji_compare': {
        const ks = mine.map(l => { const m = /[?&]sd=(s\d\d)/.exec(l.href), d = /[?&]d=([^&]+)/.exec(l.href); try { return m && d ? m[1] + '|' + decodeURIComponent(d[1]) : ''; } catch (e) { return ''; } }).filter(Boolean);
        ['a', 'b', 'c', 'd'].forEach(k => { if (a[k] && a[k].apt) sum.push(a[k].apt); });
        if (a.area) sum.push(`전용 ${a.area}㎡`);
        const pk = x => String(x).replace(/%/g, '%25').replace(/!/g, '%21');
        return out(ks.length >= 2 ? 'ask/?k=' + encodeURIComponent(ks.slice(0, 4).map(pk).join('!')) : 'ask/', sum);
      }
      case 'villa_gap': sum.push(rgName, '빌라', a.budget ? `예산 ${won(a.budget)}` : ''); return out(rg && rg.code ? `mine/?t=v&vg=${rg.code}` : 'mine/?t=v', sum);
      case 'nonres_rank': {
        const K = { building: '건물', shop: '상가', factory: '공장', land: '토지', offi: '오피스텔', villa: '빌라', house: '단독·다가구', rent: '월세', jeonse: '전세' };
        sum.push(rgName, K[a.kind] || '', a.price_max ? `${won(a.price_max)} 이하` : '', a.price_min ? `${won(a.price_min)} 이상` : '');
        const g = rg && rg.code;
        const h = a.kind === 'offi' ? (g ? `mine/?t=o&og=${g}` : 'mine/?t=o') : a.kind === 'villa' ? (g ? `mine/?t=v&vg=${g}` : 'mine/?t=v') : a.kind === 'land' ? 'map/?k=land' : /^(building|shop|factory)$/.test(a.kind) ? 'map/?k=bld' + (g ? '&g=' + g : '') : 'jeonse/?' + qs({ k: a.kind === 'house' ? 'd' : 'a', g, sdn: rg && !g ? rg.short : '' });
        return out(h, sum);
      }
      case 'region_rank': {
        sum.push(rgName, '아파트', a.price_max ? `${won(a.price_max)} 이하` : '', a.price_min ? `${won(a.price_min)} 이상` : '', a.area ? `전용 ${a.area}㎡` : '');
        const hq = { d: [], g: rg && rg.code ? [rg.code] : [], t: ['apt'], l: ['sale'], b: a.price_max || a.price_min ? [a.price_min || 0, a.price_max || 0] : null, r: null, w: null, p: null, a: null, y: null, x: 0, f: { any: [], all: [] } };
        return out('map/?hq=' + encodeURIComponent(JSON.stringify(hq)), sum);
      }
      case 'recent_trades': case 'future_value': case 'danji_facility': case 'danji_find': {
        const dj = a.danji && a.danji.apt ? a.danji.apt : a.name || '';
        sum.push(dj, a.area ? `전용 ${a.area}㎡` : '');
        return out(mine[0] ? mine[0].href : (a.danji && T.danjiHref ? T.danjiHref(a.danji) : ''), sum);
      }
      default: {   // price_trend·region_stats·trade_volume·supply_info·public_stats — 지역 화면
        sum.push(rgName);
        return out(rg && rg.code ? `apt/${rg.code}/` : '', sum);
      }
    }
  }

  /* ---------- v1 답 다듬기 중 v2 에 빠졌던 것(12/26 v1·v2 기능 대조 — assistant-hybrid chatAnswer 에서 글자 그대로): ----------
     ① 비주거 순위 '참고 칸'(이런 거래도 있었어요 — 대표 12/19) ② 단지 비교 표(+재건축 단계) ③ 예상 매도가별 양도세 표·놓치기 쉬운 조건 ④ 필지 정확도 질문 하나 ⑤ 미래 계획 근처 단지 링크 */
  function v1extras(msg, results, t) {
    const r = { results: results || [] }, won = m => { const T = TL(); return T && T.won ? T.won(m) : String(m); };
    { const T = TLS(); if (T && T.factFirst) msg.hy.t = T.factFirst(msg.hy.t, r.results); }   // 물은 동의 0건·마지막 거래일이 답에서 빠지지 않게
    { const nr = (r.results || []).filter(x => x && x.tool === 'nonres_rank' && x.r && x.r.ok && x.r.value && Array.isArray(x.r.value.notes) && x.r.value.notes.length).pop();
      const nh = (nr && nr.r.value.noteHead) || '함께 알아 둘 것';   // 이름이 없는 결과에서 'undefined'가 그대로 나가던 것(1/2)
      if (nr && String(msg.hy.t || '').indexOf(nh) < 0) msg.hy.t = String(msg.hy.t || '').replace(/\s+$/, '') + '\n\n**' + nh + '**\n' + nr.r.value.notes.map(x => '- ' + x).join('\n'); }
    const dcr = !msg.hy.tbl && (r.results || []).filter(x => x && x.tool === 'danji_compare' && x.r && x.r.ok && x.r.value && Array.isArray(x.r.value.rows) && Array.isArray(x.r.value.head)).pop();
    if (dcr) { const v = dcr.r.value, rows = v.rows.map(rw => rw.map(c => String(c == null ? '' : c)));
      const rz = (r.results || []).filter(x => x && x.tool === 'redev_zone' && x.r && x.r.ok && x.r.value && Array.isArray(x.r.value.zones)).map(x => x.r.value.zones).reduce((a, b) => a.concat(b), []);
      if (rz.length) { const key = n => String(n || '').replace(/\s|아파트|재건축|재개발|정비구역|구역|지구/g, '');
        const zOf = apt => rz.find(z => key(z.name) === key(apt)) || rz.find(z => key(z.name).indexOf(key(apt)) === 0 || key(apt).indexOf(key(z.name)) === 0);
        const hit = v.head.map(zOf); if (hit.some(Boolean)) { rows.push(['재건축 진행 단계'].concat(hit.map(z => z ? String(z.stage).replace(/\(.*\)/, '') + (z.since ? ` (${z.since}~)` : '') : '-')));
          if (hit.some(z => z && z.startEst)) rows.push(['착공 예상(참고)'].concat(hit.map(z => { const m = z && /착공은\s*(\d{4}~\d{4}년)/.exec(z.startEst || ''); return m ? m[1] + ' 무렵' : '-'; }))); } }
      msg.hy.tbl = { cap: '단지 비교 — 국토교통부 실거래(같은 평형 최근 3개월 중간값) 기준', head: ['항목'].concat(v.head.map(String)), rows };
      const PL = root.JDJ_PLINK || (typeof require === 'function' ? (() => { try { return require('./place-link.js'); } catch (e) { return null; } })() : null); if (PL && Array.isArray(dcr.r.head_places)) msg.hy.tbl.hhrefs = [''].concat(dcr.r.head_places.map(p => PL.linkOf(p).href)); }
    /* 매도가별 양도세 표는 양도세·매도 정산 도구 결과만(운영 v2 12/26 구미 '취득세까지 포함하면?' — closing_costs 의 집 수 경우별 cases 를 매도가 표로 읽어 '0만 원 (산 값의 undefined배)' 줄 3개) */
    { const sc = (r.results || []).filter(x => x && /^(transfer_tax|sell_settle)$/.test(String(x.tool || ''))).map(x => x.r).filter(x => x && x.value && Array.isArray(x.value.cases) && x.value.cases.length && x.value.cases.some(c => c && +c.salep > 0)).pop();
      if (sc && !msg.hy.tbl) { const v = sc.value; msg.hy.tbl = { cap: `예상 매도가별 양도세 어림${v.acqp ? `(산 값 ${won(v.acqp)}` : ''}${v.hold_years ? ` · ${v.hold_years}년 보유` : ''}${v.acqp ? ')' : ''}${v.cases[0] && v.cases[0].est && v.cases[0].est.total > 0 ? ` — 필요경비 추정 ${won(v.cases[0].est.total)}(취득세 ${won(v.cases[0].est.tax)}·중개보수 ${won(v.cases[0].est.broker)})을 뺀 값` : ''}`, head: ['팔 값', '양도차익', v.cases.some(c => c.taxNb != null) ? '양도세 등 — 사업용 토지' : '양도세 등(지방소득세 포함)'].concat(v.cases.some(c => c.taxNb != null) ? ['비사업용 토지면(+10%p)'] : []), rows: v.cases.map(c => [`${won(c.salep)} (산 값의 ${c.times}배)`, c.gain != null ? won(c.gain) : '-', c.tax != null ? won(c.tax) : '-'].concat(v.cases.some(x => x.taxNb != null) ? [c.taxNb != null ? won(c.taxNb) : '-'] : [])) };
        if (dupTbl(msg.hy.tbl, msg.hy.t)) msg.hy.t = stripDupMd(msg.hy.t, msg.hy.tbl);   // AI 가 같은 매도가별 표를 글로 다시 그리면 뺌(12/26 양평 — 표가 두 번)
        msg.hy.assume = (msg.hy.assume || []).concat([v.cond_note, v.exp_note].filter(Boolean));
        if (v.watch_note && String(msg.hy.t || '').indexOf('비사업용') < 0) msg.hy.t = String(msg.hy.t || '').replace(/\s+$/, '') + '\n\n' + v.watch_note; } }   // 놓치기 쉬운 조건은 답에 한 줄로   // 시세 질문이면 첫 문장에 대표값(기간·건수·가운데값·가장 최근 계약) 고정
    const pr0 = (r.results || []).filter(x => x && x.tool === 'parcel_info' && x.r && x.r.parcelSt).pop();
    if (pr0 && pr0.r.parcelAsk && !/[?？]/.test(String(msg.hy.t || '').trim().slice(-200))) msg.hy.t = String(msg.hy.t || '').replace(/\s+$/, '') + '\n\n' + pr0.r.parcelAsk;   // 정확도를 높일 질문 하나는 끝에
    const L = Array.isArray(msg.hy.links) ? msg.hy.links : (msg.hy.links = []);
    for (const x of r.results) if (x && x.tool === 'future_plans' && x.r && x.r.ok && x.r.value) (x.r.value.alts || []).forEach(a => { if (a && a.href && a.top && !L.some(l => l.href === a.href) && L.length < 6) L.push({ t: `${a.top.apt}(${a.station}) 단지 정보`, href: a.href }); });
    return pr0 ? pr0.r.parcelSt : null;
  }

  /* 서류 올리기 단추(대표 12/28 14:49 실사용 — '등기부등본 분석하려고 해'에 '올리거나 붙여 주시면'만 답하고 올릴 곳을 안내하지 않아 '첨부 공간이 없다'고 느낌):
     등기부·계약서·서류를 분석·확인하려는 말이면 답 단추 맨 앞에 [등기부등본 올리기 (사진·PDF)](누르면 첨부 창 — assets/doc-attach.js JDJ_ATTACH.open)와 안내 한 줄.
     문구는 첨부 창 처리방침 문구(이 기기 안에서 읽고 서버로 보내지 않음)와 같은 뜻. v1·v2 공용 */
  /* 12/28 ChatGPT HOLD #923: '등기부등본 발급 방법'·'주민등록등본 발급 어디서'·'임대차 계약 갱신청구권'·'등기부 분석은 하지 말고 시세만'에도 단추가 붙던 것 →
     ① 서류 이름: 등기부(등본)·등기사항증명서·건축물대장·계약서(임대차·매매·전세·월세)·특약 — '주민등록/가족관계 등본'·'임대차 계약(서 없이)'은 서류 분석 대상 아님
     ② 분석·검토·올리기 말이 있어야(‘어떻게·확인’만으로는 아님 — '어디서 확인해'는 발급 질문)
     ③ 발급·떼는 법·작성 방법·양식·수수료·비용 같은 '방법' 질문, 서류를 빼 달라는 말(하지 말고·말고·빼고·필요 없어)은 단추 없음
     ④ 첨부 모듈이 없거나 꺼진 화면(JDJ_ATTACH 없음·on() 거짓)은 단추를 내지 않음(닫힌 상태 유지) */
  /* 12/28 ChatGPT 재검증 HOLD(17시): '위험한 부분 알려주세요'·'문제점'·'사진을 어떻게 보내?'·'이 서류 첨부할게'에 단추가 없고, '검토하지 않아도 돼. 시세 확인해 줘'에는 붙던 것 →
     말을 절로 나눠 봄: 서류를 안 보겠다는 절은 통째로 빼고(그 절의 서류 이름이 뒤 '시세 확인'에 이어지지 않게), 남은 절에 서류 + 보려는·보내려는 말이 있을 때만.
     AI 답이 스스로 서류를 올려 달라고 했으면 그 뜻을 따름(이번 말에서 서류를 거절했으면 제외). 단추만 더하고 답 내용은 그대로 */
  const DOC_RX = /(등기\s*부|등기\s*사항\s*(전부\s*)?증명서|(?<!(주민\s*등록|가족\s*관계|주민)\s*)등본|건축물\s*대장|계약\s*서|특약)/,
    DOC_ANY = /(?:^|[\s,.])(?:이|그|저|내|제|우리|받은|가진)\s*(서류|문서)|^\s*(서류|문서)/,
    DOC_NOT = /(주민\s*등록|가족\s*관계|기본\s*증명|초본)/,
    DOC_SEND = /(올리|올려|올릴|첨부|보낼|보내(?!\s*(줘|주세|주시|달))|보여\s*(줄|드릴)|찍어|찍은|찍었|사진|스캔|파일|PDF)/i,
    DOC_DO = /(분석|검토|해석|점검|살펴|읽어|풀어|봐|확인\s*(해|부탁|좀|받|하고\s*싶)|괜찮|문제|위험|안전|이상\s*(없|있)|맞는지|맞아\?|떼\s*왔|뗐|받아\s*왔|발급\s*받았)/,
    DOC_HOW = /((발급|떼|뗄|열람|출력|인쇄)\s*(하는|받는|받으|하려|받을|할\s*수|방법|어떻게|어디|비용|수수료|절차|가능|해야|돼|되)|어디서\s*(발급|떼|뗄|확인|열람|받|볼)|(작성|쓰는|쓸\s*때|써야|쓰는\s*법|써\s*줘)|양식|서식|샘플|예시|수수료|비용\s*(얼마|이|은)|인터넷\s*등기소|정부\s*24|무인\s*발급)/,
    DOC_NEG = /(하지\s*(말|마)|말고|말구|대신|아니(고|라|며)|아닌(?!\s*(지|가|데))|빼고|빼\s*줘|없이|필요\s*(없|업)|생략|제외|됐고|됐어|그만|싫|관심\s*없|건너|(^|\s)안\s*(할|해|하|볼|봐|보|올|읽)|(하|보|올리|읽)지\s*않(?!\s*(은지|나|을까|은가|는지)))/,
    DOC_OTHER = /(시세|실거래|가격|세금|취득세|양도세|대출|매물|금리|청약)/;
  /* 12/28 ChatGPT 재검증 HOLD(22:06): '등기부 대신 계약서'·'등기부가 아닌 매매계약서'·'등기부는 필요 없으니 계약서'에 등기부 단추가 붙거나 없고, AI 가 '올려 주실 필요 없어요'라고 해도 단추가 붙던 것 →
     ① 거절·전환 말 앞의 서류는 빼고 뒤에 말한 서류만 다시 읽음 ② AI 답은 확실한 긍정 요청일 때만 요청으로 봄(인용·부정·남이 보내는 말 제외) ③ AI 가 올리지 말라·필요 없다고 했으면 사용자 말과 상관없이 단추 없음 */
  const docsIn = x => { const o = []; if (/(등기|(?<!(주민\s*등록|가족\s*관계|주민)\s*)등본)/.test(x)) o.push('등기부등본'); if (/(계약\s*서|특약)/.test(x)) o.push('계약서'); if (/건축물\s*대장/.test(x)) o.push('건축물대장'); return o; };
  const QUOTE = /"[^"\n]*"|“[^”\n]*”|‘[^’\n]*’|'[^'\n]*'|「[^」\n]*」|『[^』\n]*』/g, SENDW = /(올려|올리|첨부|보내|붙여)/;
  const unquote = x => String(x || '').replace(QUOTE, m => (SENDW.test(m) ? ' ' : m));   // 남의 말을 옮긴 '올려 주세요'는 요청이 아님
  /** 말 → { live 서류를 말한 살아 있는 절들, no 서류를 안 보겠다고 함, send 보내려는 말, drop 거절한 서류 이름들 } */
  function docRead(t) {
    const out = { live: '', no: false, send: false, drop: [] }; let carry = '', dead = false;
    const clause = c0 => { const c = c0.trim(); if (!c) return;
        const c1 = c.replace(/(주민\s*등록|가족\s*관계|주민)\s*등본/g, ' '), has = DOC_RX.test(c1) || DOC_ANY.test(c1);
        if (DOC_NEG.test(c)) { const m = DOC_NEG.exec(c), rest = c.slice(m.index + m[0].length); if (has || carry || /(분석|검토|서류)/.test(c)) { out.no = true; out.drop.push(...docsIn(c.slice(0, m.index))); dead = true; carry = ''; } if (/(말고|말구|빼고|없이|제외|대신|아니|아닌)/.test(m[0]) && DOC_RX.test(rest)) clause(rest); return; }
        if (/(올려|보내|첨부해)\s*(달라|주세요라|주라|라고|라는)/.test(c)) return;   // '계약서 올려 달라는 문자가 왔는데'
        if (DOC_SEND.test(c) && (has || carry)) out.send = true;
        if (has) { out.live += ' ' + c; carry = c; dead = false; }
        else if (carry && !dead && !DOC_OTHER.test(c) && (carry[0] !== '!' || DOC_SEND.test(c))) out.live += ' ' + c; };
    unquote(t).split(/(?<=[.!?。\n])\s*|,\s*/).forEach((sn, si) => { if (si) carry = carry && carry.replace(/^!/, '') ? '!' + carry.replace(/^!/, '') : '';   // 다음 문장에는 '어떻게 보내?' 같은 보내는 말만 이어짐
      sn.split(/(?<=(?:고|는데|은데|지만|니까|으니|므로|(?<!약|명|기|곳|에)서))\s+/).forEach(clause); });
    out.live = out.live.trim(); return out; }
  const docName = q => { const d = docsIn(q); return d.length === 1 && d[0] !== '건축물대장' ? d[0] : '서류'; };   // 두 서류를 함께 말하면 한 가지로 단정하지 않음
  function docIntent(t) {
    const R = docRead(t), q = R.live; if (!q || (DOC_NOT.test(String(t || '')) && !/(등기|계약\s*서|건축물|특약)/.test(q))) return '';
    if (!R.send && !DOC_DO.test(q)) return '';
    if (DOC_HOW.test(q) && !/(분석|검토|해석|점검|올리|올려|올릴|첨부|봐\s*(줘|주)|봐줘|괜찮|위험|문제)/.test(q.replace(DOC_HOW, ' '))) return '';
    return docName(q); }
  const SV = '(?:올려|올리|올릴|올린|업로드|첨부|보내|보낼|붙여|붙이)', DOCW = /(등기|등본|건축물\s*대장|계약\s*서|특약|서류|문서|파일|사진)/;
  /* 보내는 말에 붙은 거절: '올려 주실 필요 없어요'·'보내 주시지 않아도'·'보내지 마세요'·'첨부하시면 안 돼요'·'굳이 올리지'. '올려 주시면 문제가 없는지'의 '없'은 아님(사이에 '면'이 있으면 끊음) */
  const REFUSE = new RegExp(`${SV}(?:(?!면|주세요|요[\\s,.])[가-힣\\s]){0,14}?(?:지\\s*(?:는\\s*|도\\s*)?(?:마|말|않)|(?:필요|이유|의무)(?:는|가|까지|까지는|도|조차)?\\s*(?:전혀\\s*)?(?:없|않)|수\\s*(?:는|가|도)?\\s*없|불필요|삼가|피하|피해|금물|금지|말고|말아|없이)|${SV}[가-힣\\s]{0,6}?면\\s*(?:절대\\s*)?안\\s*(?:돼|되|됩)|(?:^|\\s)(?:안|못)\\s*(?:올리|올려|보내|첨부|붙이|붙여)|(?:등본|등기부|계약\\s*서|서류|문서|파일|사진)(?:은|는|이|가|을|를|도)?\\s*(?:(?:따로|굳이|여기서는?|이곳에서는?|저희가|직접)\\s*)*(?:필요\\s*(?:는\\s*)?없|필요하지\\s*않|없어도|안\\s*(?:주셔|내셔)|받지\\s*않)`);
  /* 구조 줄(asst-meta)이 없는 답(v1 등)에서 AI 글이 이 화면 첨부와 어긋나는 두 꼴: '이메일로만 보내 주세요'처럼 이 화면이 아닌 곳을 가리키는 '…로 보내'(사진·파일·글 같은 형식이나 이곳을 가리키는 말은 아님) · 서류를 '…지 않는 편이/게' 낫다는 권유 */
  const VIA = new RegExp(`([가-힣A-Za-z]+?)(?:으로|로)(?:만)?\\s*${SV}`), HERE = /(사진|파일|PDF|이미지|캡처|스캔(본)?|글|텍스트|단추|버튼|여기|이곳|아래|이리|채팅|대화창?|첨부|추가|따|바|새|그대|별도|한\s*번에|차례)$/i, AWAY = x => { const m = VIA.exec(x); return !!m && !HERE.test(m[1]); }, RATHER = /지\s*않는\s*(?:편|게|것이|쪽)/;
  const sents = x => String(x || '').split(/(?<=[.!?。])\s+|\n+/).filter(l => l && !/^\s*>/.test(l));
  /** AI 답이 서류를 올리지 말라·올릴 필요 없다고 함 → 거절한 서류 이름들(특정하지 않았으면 ['*']) */
  function docRefused(text) {
    const out = []; let last = [];
    sents(unquote(text)).forEach(sn => { const d = docsIn(sn), parts = sn.split(/,\s*|(?<=(?:고|는데|은데|지만|니까|으니|므로|(?<!약|명|기|곳|에)서|면))\s+/); let cur = d.length ? [] : last;
      parts.forEach(c => { const dc = docsIn(c); if (dc.length) cur = dc; if (!REFUSE.test(c) && !(dc.length && (RATHER.test(c) || AWAY(c)))) return;
        if (!dc.length && /(주민\s*(등록)?\s*번호|비밀\s*번호|계좌\s*번호|카드\s*번호|개인\s*정보|신분증|연락처)/.test(sn) && !DOCW.test(sn)) return;   // '주민등록번호는 보내지 마세요'는 서류 거절이 아님
        out.push(...(dc.length ? dc : /(파일|사진|서류|문서)/.test(c) || !cur.length ? ['*'] : cur)); });
      if (d.length) last = d; });
    return out; }
  /** AI 답이 스스로 서류를 올려·붙여 달라고 확실히 부탁한 문장(기관·다른 사람에게 보내라는 안내, 옮긴 말, 부정은 아님) → 서류 이름 */
  function docWanted(text, q) {
    const ASKW = /(올려|올리|첨부|업로드|보내|붙여)[^.!?,\n]{0,12}?(주세요|주시겠어요|주실래요|줄래요?|주시면|주면|보세요)(?!\s*(라|안\s*(돼|되|됩)))/, UR = docRead(q);
    const NOTUS = /(구청|시청|주민\s*센터|은행|홈택스|정부\s*24|등기소|제출|접수|신청|기관|조합)|(집\s*주인|임대인|임차인|세입자|중개사(무소)?|매도인|매수인|상대방|법무사|변호사|세무사)(님)?\s*(이|가|께서|께|에게|한테|에|측)(?=\s)/;
    for (const x of sents(unquote(text))) { if (AWAY(x)) return ''; if (!ASKW.test(x) || !DOCW.test(x.replace(/사진|파일/g, '')) || DOC_NOT.test(x) || NOTUS.test(x) || REFUSE.test(x) || /(라는|라고|달라|더라도)/.test(x)) continue;
      const L = docRead(x).live; if (!L || !ASKW.test(L)) continue;
      const n = docName(L); if (n !== '서류' || docsIn(L).length) return UR.drop.some(d => docsIn(L).indexOf(d) >= 0) ? '' : n; return UR.live && DOC_RX.test(UR.live) ? docName(UR.live) : '서류'; }
    return ''; }
  /** ctx: { u 직전 사용자 말, b 직전 비서 답 } — '사진 어떻게 보내?' 같은 이어 묻기 */
  /* ctx.attach: AI 가 답 끝 줄에 적은 값(asst-meta) — 'n' 이면 단추 없음, 'y' 면 단추(답 글이 거절과 어긋나면 없음). 없으면 아래 규칙 */
  function docAsk(msg, t, ctx) {
    if (!msg || !msg.hy) return false;
    const A = root.JDJ_ATTACH; if (!A || typeof A.on !== 'function' || typeof A.open !== 'function' || !A.on()) return false;   // 첨부 모듈이 없거나 꺼진 화면에서는 단추를 내지 않음
    if (ctx && ctx.attach === 'n') return false;
    const R = docRead(t); let kind = docIntent(t);
    if (!kind && !(R.no && !R.live)) { kind = docWanted(msg.hy.t, t);
      if (!kind && ctx && DOC_SEND.test(String(t || '')) && !DOC_NEG.test(String(t || '')) && !DOC_OTHER.test(String(t || ''))) kind = docIntent(ctx.u) || docWanted(ctx.b, ctx.u); }
    if (!kind && ctx && ctx.attach === 'y') { const d = docsIn(t).concat(docsIn(msg.hy.t)); kind = d.length && new Set(d).size === 1 && d[0] !== '건축물대장' ? d[0] : '서류'; }
    if (!kind) return false;
    /* AI 답이 올리지 말라·필요 없다고 했으면 단추를 뺌(다른 서류만 거절한 것이면 그대로) */
    { const X = docRefused(msg.hy.t); if (X.indexOf('*') >= 0 || X.indexOf(kind) >= 0 || (kind === '서류' && X.length)) return false; }
    const lab = `${kind} 올리기 (사진·PDF)`;
    const Q = Array.isArray(msg.hy.quick) ? msg.hy.quick.filter(x => x && x[0] !== '^attach') : [];
    msg.hy.quick = [['^attach', lab]].concat(Q).slice(0, 7);
    const line = `아래 [${lab}] 단추나 입력칸 왼쪽 📎 단추로 올려 주세요. 사진·파일은 이 기기 안에서만 읽고, 집예보 서버를 포함해 어디에도 보내거나 저장하지 않아요.`;
    if (String(msg.hy.t || '').indexOf('📎') < 0) msg.hy.t = String(msg.hy.t || '').replace(/\s+$/, '') + '\n\n' + line;
    return true; }
  const API = { loadFrom, colCounts, rangeRun, dongFacts, rangeTablesOf, docAsk, docIntent, docRead, docWanted, docRefused, DOC_RX, v1extras, condOf, saidArgs, COND_T, topicOf, shortcuts, dupTbl, stripDupMd, stripCalcDupMd, TRADE_KIND, KIND_SAID, autoTrades, tradesFor, leaseStats, CALC_Q, calcViewsOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_AVIEW = API;
})(typeof window !== 'undefined' ? window : globalThis);
