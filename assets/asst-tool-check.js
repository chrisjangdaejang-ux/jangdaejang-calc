/* 내 비서 도구 층 — 매물 가격 확인(이 아파트 매물 가격, 적당한가요?) · engine #333 v2 도구 층
   같은 함수: 매물 가격 확인 화면(check/index.html evalApt)이 부르는 assets/check-core.js aptEval(평형 고르기·같은 평형 → 비슷한 평형 → 같은 동 다른 단지 순으로 넓혀 비교·층 보정)
             + diffWord·rankText(화면 큰 문장과 같은 글). 자료: 같은 구 단지 파일(내 비서 E.loadUnits = 화면 P.loadSgg 와 같은 파일).
   필수: danji(danji_find 결과)·price(매물 가격 만 원). 아파트 매매(전세·월세 매물 평가는 화면 안내).
   12/26: kind villa·offi·comm·land — 화면 evalBld·evalComm·evalLand 와 같은 함수(check-core bldEval·commEval, land-core pickStats·compare, comm-bldg find). 브라우저 window.JDJ_XCHK · node require */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const CK_ = E => (E && E.CK) || root.JDJ_CHECK || req('./check-core.js');
  const MC = E => (E && E.M) || root.JDJ_MINE || req('./mine-core.js');
  const won = m => { m = Math.round(+m || 0); const e = Math.floor(m / 1e4), r = m % 1e4; return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`; };
  /* 단지 이름 없이 동·평형대로(12/26 운영 v2 '전주 효자동 84㎡ 3억 2천에 나왔는데 적당해?' — 단지가 없다며 판단하지 못하던 것):
     같은 동 · 같은 평형대(전용 ±10%, 말하지 않으면 84㎡) 아파트 거래의 전용 3.3㎡당 가운데값으로 비교 기준을 만들고 차이 %.
     기간 = 시·군·구 공개 자료 마지막 계약일까지 최근 3개월(공용 price-sheet bandRecent 와 같은 끝 날·같은 거래), 5건 미만이면 최근 1년. 그 동 단지 후보도 함께 — 단지를 알려 주면 더 정확해요 */
  async function dongCheck(a, E, CK, M) {
    const R = await codeOf(a, E); if (!R) return null;
    let units = null; try { units = E && E.loadUnits ? await E.loadUnits(R.code) : null; } catch (e) { units = null; } if (!units || !units.length) return null;
    const PS = root.JDJ_PRICE || (typeof window === 'undefined' ? req('./price-sheet.js') : null), TL0 = root.JDJ_TLIST || req('./trade-list.js'); if (!PS || !PS.bandRecent || !TL0 || !TL0.periodFrom) return null;
    if (PS.RECX && TL0.REC && !PS.RECX[R.code] && TL0.REC[R.code]) PS.RECX[R.code] = TL0.REC[R.code];
    /* 동 이름 대조(#612 ChatGPT P0 #786 '중동' 에 '중앙동' 거래가 섞임 — 접두어 비교) · 여러 법정동(#789 행정동 → 'dong=중동,중앙동' 이 통째 글자라 0건): 쉼표 목록 각각을 정확히 —
       같은 이름 · '동' 붙임/뗌 · 숫자 붙은 법정동(을지로 → 을지로3가, 신당 → 신당1동)만 같은 동으로 */
    const area = +a.area > 0 ? +a.area : 84, esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const DK = String(a.dong).split(/[,·]/).map(x => x.replace(/\s/g, '')).filter(Boolean).map(k => new RegExp('^' + esc(k.replace(/동$/, '')) + '(동|동?\\d+가|\\d+동)?$'));
    const sameDong = nm => { const n = String(nm || '').replace(/\s/g, ''); return DK.some(re => re.test(n)); };
    const inD = units.filter(u => String(u[0]) === R.code && sameDong(u[1]) && +u[4] >= area * 0.9 && +u[4] <= area * 1.1);
    if (!inD.length) return { ok: false, why: 'notfound', value: { msg: `${R.name || ''} ${a.dong}에서 전용 ${area}㎡대 아파트를 찾지 못했어요 — 단지 이름을 알려 주세요` } };
    const to = PS.sggLast(R.code, units); if (!to) return null;
    const md = v => { const b = v.slice().sort((x, y) => x - y), k = b.length; return k ? (k % 2 ? b[(k - 1) / 2] : (b[k / 2 - 1] + b[k / 2]) / 2) : 0; };
    let mo = 3, T = [];
    for (const m of [3, 12]) { const from = TL0.periodFrom(to, m); T = [];
      for (const u of inD) for (const t of ((PS.withRecent ? PS.withRecent(u) : u)[11] || [])) if (Array.isArray(t) && String(t[0]) >= from && String(t[0]) <= to && +t[3] > 0 && +t[1] > 0) T.push({ u, d: String(t[0]), a: +t[1], amt: +t[3], ppy: +t[3] / +t[1] * UPY });
      mo = m; if (T.length >= 5) break; }
    if (T.length < 3) return { ok: false, why: 'nodata', value: { few: T.length, cands: [...new Set(T.map(x => x.u[2]))].slice(0, 5), msg: `${R.name || ''} ${a.dong} 전용 ${area}㎡대 아파트는 최근 1년 거래가 ${T.length}건뿐이라 비교 기준을 만들지 않았어요(3건 이상일 때만) — 단지 이름을 알려 주시면 그 단지 거래로 견줘 볼게요` } };
    const ppy = Math.round(md(T.map(x => x.ppy))), base = Math.round(ppy * area / UPY), diff = a.price / base - 1, dw = CK.diffWord(diff, `${a.dong} ${area}㎡대 최근 거래`);
    const from = TL0.periodFrom(to, mo), d8 = v => `${String(v).slice(0, 4)}.${String(v).slice(4, 6)}.${String(v).slice(6, 8)}`, lab = mo === 3 ? '최근 3개월' : '최근 1년';
    const by = new Map(); T.forEach(x => { const k = x.u[2]; const o = by.get(k) || { apt: k, dong: x.u[1], jibun: x.u[8] || '', amts: [] }; o.amts.push(x.amt); by.set(k, o); });
    const cands = [...by.values()].sort((p, q) => q.amts.length - p.amts.length).slice(0, 5).map(o => ({ apt: o.apt, dong: o.dong, n: o.amts.length, med: Math.round(md(o.amts)), med_txt: won(Math.round(md(o.amts))) }));
    const lo = Math.min(...T.map(x => x.amt)), hi = Math.max(...T.map(x => x.amt));
    /* 동 안 단지 시세의 퍼짐(메인 12/26 — 단지마다 값 차이가 크면 '동 평균 대비 N% 낮음'이 왜곡): 거래 2건 이상 단지의 가운데값 최저~최고. 최고가 최저의 1.5배 이상이면 '넓음' — 단지를 묻는 말을 앞에 */
    const dm = [...by.values()].filter(o => o.amts.length >= 2).map(o => ({ apt: o.apt, med: Math.round(md(o.amts)) })).sort((p, q) => p.med - q.med);
    const spread = dm.length >= 2 ? { lo: dm[0], hi: dm[dm.length - 1], n: dm.length, wide: dm[dm.length - 1].med >= dm[0].med * 1.5 } : null;
    return { ok: true, value: { scope: 'dong_band', place: `${R.name || ''} ${a.dong} 전용 ${area}㎡대(±10%) 아파트`, price: a.price, verdict: spread && spread.wide ? `(단지마다 시세 차이가 커서 참고) ${dw.text}` : dw.text, dir: dw.dir || '', diff_pct: Math.round(diff * 1000) / 10,
        base, base_txt: won(base), ppy_med: ppy, n: T.length, period: `${lab} ${d8(from)}~${d8(to)} 계약`, lo, hi, range_txt: `${won(lo)}~${won(hi)}`, rank: `같은 기간 ${T.length}건 가운데 매물보다 싼 거래 ${T.filter(x => x.amt < a.price).length}건 · 비싼 거래 ${T.filter(x => x.amt > a.price).length}건`, cands,
        spread: spread ? { lo_apt: spread.lo.apt, lo: spread.lo.med, hi_apt: spread.hi.apt, hi: spread.hi.med, n: spread.n, wide: spread.wide, txt: `${a.dong} ${area}㎡대 단지별 가운데값 ${won(spread.lo.med)}(${spread.lo.apt})~${won(spread.hi.med)}(${spread.hi.apt}) · ${spread.n}개 단지` } : null,
        use: `${spread && spread.wide ? `먼저 '같은 동에서도 단지마다 시세 차이가 커요(spread.txt) — 어느 단지인지 알려 주시면 그 단지 거래로 정확히 견줘 드려요'를 첫 문장으로 말하고, 아래 동 전체 비교는 참고로만 — ` : ''}단지 이름이 없어 같은 동·같은 평형대 거래 전체로 견준 값이에요 — 답에 '${a.dong} ${area}㎡대 ${lab} ${T.length}건 기준'이라고 밝히고, cands(그 동 단지 후보·건수·가운데값)를 보여 준 뒤 '어느 단지인지 알려 주시면 그 단지 같은 평형 거래로 더 정확히 견줘 드려요'를 붙이세요. 단지마다 값 차이가 커서 이 비교는 참고용이에요` },
      basis: (spread ? [`단지별 가운데값 퍼짐: ${won(spread.lo.med)}(${spread.lo.apt})~${won(spread.hi.med)}(${spread.hi.apt})${spread.wide ? ' — 단지마다 차이가 커서 동 전체 비교는 참고용' : ''}`] : []).concat([`${a.dong} 전용 ${area}㎡대(±10%) 아파트 ${lab}(${d8(from)}~${d8(to)} 계약) ${T.length}건 전용 3.3㎡당 가운데값 ${won(ppy)} × 전용 ${area}㎡ = 비교 기준 ${won(base)} — 매물 ${won(a.price)}은 ${dw.text}`, `같은 기간 거래 범위 ${won(lo)}~${won(hi)} · 직거래 포함`]),
      asOf: `${d8(from)}~${d8(to)} 계약 아파트 실거래`, assume: ['단지를 몰라 같은 동·같은 평형대 전체 거래와 견줬어요 — 단지·층·연식에 따라 차이가 커요', '호가가 아닌 실거래와 비교해요'], src: [{ t: '국토교통부 아파트 매매 실거래가', url: 'https://rt.molit.go.kr/' }], screen: 'check/?t=apt' + (R.code ? '&g=' + R.code : '') + '&dn=' + encodeURIComponent(a.dong) };
  }
  async function priceCheck(a, E) {
    const CK = CK_(E), M = MC(E); if (!CK || !CK.aptEval || !M) return { ok: false, why: 'nodata' };
    if (!a.danji && (a.region || a.code) && a.dong && a.price > 0) { const D = await dongCheck(a, E, CK, M); if (D) return D; }
    if (!a.danji) return { ok: false, why: 'need', need: ['danji'], ask: { key: 'danji', t: '어느 아파트 매물인가요? (danji_find 로 먼저 찾기)', why: '이걸 여쭤보는 이유: 같은 단지·같은 평형 실거래와 비교해야 가격을 판단할 수 있어요' } };
    if (!(a.price > 0)) return { ok: false, why: 'need', need: ['price'], ask: { key: 'price', t: '매물 가격(호가)은 얼마인가요?', why: '이걸 여쭤보는 이유: 그 가격을 최근 실거래와 견줘요' } };
    let units = null; try { units = E && E.loadUnits ? await E.loadUnits(a.danji.code) : null; } catch (e) { units = null; }
    if (!units) return { ok: false, why: 'nodata' };
    const d = a.danji, bands = units.filter(u => u[0] === d.code && u[1] === d.dong && u[2] === d.apt && (!d.jibun || String(u[8] || '') === String(d.jibun))).sort((x, y) => x[4] - y[4]);
    if (!bands.length) return { ok: false, why: 'notfound' };
    const months = (E && E.months) || (E && E.ix && E.ix.months) || [], to = String(months[months.length - 1] || '');
    /* 화면(check/)과 같은 날짜 기준: 시·군·구 공개 자료 마지막 계약일(toD)부터, 이번 달 신고 중 계약 포함(withRecent) — price-sheet 공용 함수 */
    const PS = root.JDJ_PRICE || (typeof window === 'undefined' ? req('./price-sheet.js') : null), TL0 = root.JDJ_TLIST || req('./trade-list.js'), g0 = String(d.code || '');
    if (PS && PS.RECX && TL0 && TL0.REC && !PS.RECX[g0] && TL0.REC[g0]) PS.RECX[g0] = TL0.REC[g0];
    const toD = PS && PS.sggLast ? PS.sggLast(g0, units) : '';
    /* 면적을 말하지 않았으면 화면·내 집과 같은 기본 평형(mine-core defaultBand — 화면 check/ fallback 과 같은 함수, 84㎡대 우선 · 드물면 거래 가장 많은 평형. 면적을 말하면 aptEval 이 pickAptBand 로 고름) — 가장 작은 평형(59㎡대)으로 계산하던 것(12/26 #746 뒤) */
    const b0 = a.band || (M && M.defaultBand ? M.defaultBand(bands) : '') || bands[0][3], row0 = bands.find(u => u[3] === b0) || bands[0];
    const X = CK.aptEval({ M, bands, units, band: b0, area: a.area || 0, shownArea: a.area ? 0 : +row0[4], months, to, toD, withRecent: PS && PS.withRecent, price: a.price, kind: 'sale', floor: a.floor || null, word: '' });
    if (!X) return { ok: false, why: 'nodata', value: { msg: '이 단지는 개별 실거래 자료가 아직 없어 비교할 수 없어요(매물 가격 확인 화면과 같음)' } };
    const r = X.r, dw = r ? CK.diffWord(r.diff, (CK.spanName ? CK.spanName(r.months) : '최근') + ' 거래') : { text: '' };
    /* 대표 시세(지도·내 집과 같은 값)도 기간 이름을 붙여 함께 — 비교 기준(보통 6개월)과 기간이 달라 결론이 달라 보일 수 있음(1/2) */
    const rp = PS && PS.bandRep && X.row ? (() => { try { return PS.bandRep(X.row, units); } catch (e) { return null; } })() : null, rw = rp && rp.med > 0 && +a.price > 0 && Math.abs(+X.row[4] - X.area) <= 1 ? CK.diffWord(a.price / rp.med - 1, `대표 시세(${rp.lab})`) : null;
    return { ok: true, value: { apt: d.apt, dong: d.dong, area: X.area, price: a.price, verdict: dw.text || '비교할 거래가 없어요', months: r ? r.months : null,
        rep: rp && rp.med > 0 ? { name: `대표 시세(${rp.lab})`, med: rp.med, n: rp.n, from: rp.from, to: rp.to, verdict: rw ? rw.text : '', note: r && r.months !== rp.m ? `비교 기준은 ${CK.spanName(r.months)}, 대표 시세는 ${rp.lab} 거래라 두 값이 다를 수 있어요 — 둘 다 기간 이름을 붙여 말하세요` : '' } : null, dir: dw.dir || '', diff_pct: r && r.diff != null ? Math.round(r.diff * 1000) / 10 : null,
        diff_amt: r && r.base > 0 && +a.price > 0 ? Math.abs(Math.round(r.base - +a.price)) : null,   // 비교 기준과 매물 가격 차이(만 원) — AI 가 직접 빼지 않게(4회차 d09-3 '3억 500만 원 낮고')
        base: r ? r.base : null, n: r ? r.n : 0, from: r ? r.from : '', to: r ? r.to : '', lo: r ? r.lo : null, hi: r ? r.hi : null, rank: r ? CK.rankText(r, a.price) : '', scope: X.scope,
        floor_adj: r && r.ff && r.ff.ok ? r.ff.factor : null, latest: X.latest ? { date: X.latest.d, amt: X.latest.amt, area: X.latest.area, floor: X.latest.floor } : null, direct_n: X.directDeals.length,
        band: X.row ? X.row[3] : b0, band_miss: X.bandMiss || null,
        use: X.bandMiss ? `이 단지에는 말씀하신 ${X.bandMiss.want} 거래가 없어 ${X.bandMiss.got} 거래로 어림한 값이에요 — 답에 그대로 밝히고 '단지·면적을 확인해 주세요'를 붙이세요. ${X.bandMiss.got} 숫자를 ${X.bandMiss.want} 값처럼 말하지 마세요` : undefined },
      basis: r ? [`${CK.ymLabel(r.from)}~${CK.ymLabel(r.to)} 계약 ${r.n}건 전용 3.3㎡당 중간값 ${won(Math.round(r.ppm * UPY))} × 전용 ${X.area}㎡ = 비교 기준 ${won(r.base)}${r.ff && r.ff.ok ? `(층 보정 ${r.ff.factor.toFixed(3)}배)` : ''}`, X.scope === 'similar' ? '이 평형 거래가 적어 비슷한 평형(전용 ±15%)까지 합쳤어요' : X.scope === 'near' ? '이 단지 거래가 적어 같은 동 같은 평형대 다른 단지 거래로 비교했어요' : ''].filter(Boolean) : ['최근 12개월 이 평형 매매가 없어요'],
      asOf: r ? `${CK.ymLabel(r.from)}~${CK.ymLabel(r.to)} 실거래` : '', assume: ['직거래는 비교에서 빼요', '호가가 아닌 실거래와 비교해요'], src: [{ t: '국토교통부 아파트 매매 실거래가', url: 'https://rt.molit.go.kr/' }], screen: 'check/' };
  }
  /* ───────── 빌라·오피스텔·상가·토지(12/26 대표 '화면은 있는데 AI 가 못 부르는 통계' — 매물 가격 확인 화면 evalBld·evalComm·evalLand 와 같은 함수) ───────── */
  const LD_ = E => (E && E.LD) || root.JDJ_LAND || req('./land-core.js');
  const CB_ = E => (E && E.CBLD) || root.JDJ_CBLD || req('./comm-bldg.js');
  const ADT_ = E => (E && E.ADT) || root.JDJ_ADATA || req('./asst-data-tools.js');
  const UPY = 400 / 121, pyOf = a => Math.round(a / UPY * 10) / 10;   // 3.3㎡당(대표 12/26 13:03 — assets/unit-py.js 와 같은 계산)
  const wonPy = w => { const v = w * UPY; return v >= 1e4 ? won(Math.round(v / 1e4)) : `${(Math.round(v / 100) * 100).toLocaleString('ko-KR')}원`; };
  const ymL = ym => { ym = String(ym || ''); return ym.length >= 6 ? `${ym.slice(0, 4)}.${ym.slice(4, 6)}` : ''; };
  const nz = t => String(t || '').replace(/\s|아파트|오피스텔|빌라|\(.*?\)/g, '').toLowerCase();
  const KO = { villa: '빌라', offi: '오피스텔', comm: '상가·건물', land: '토지' };
  async function aux(E, p) { try { return E && E.loadAux ? await E.loadAux(p) : null; } catch (e) { return null; } }
  async function codeOf(a, E) {
    if (/^\d{5}$/.test(String(a.code || ''))) return { code: String(a.code), name: '' };
    if (!a.region) return null;
    const X = ADT_(E); let IX = null; try { IX = E ? (E.ix || (E.ixP ? await E.ixP() : null)) : null; } catch (e) { IX = null; }
    const R = X && X.regionOf ? X.regionOf({ region: a.region }, E, IX) : null; return R && R.code ? { code: R.code, name: R.name || '' } : null;
  }
  const out = (kind, place, price, r, extra) => {
    const CK = extra.CK, dw = r ? CK.diffWord(r.diff, extra.cmpWord || '최근 거래') : { text: '' };
    return { ok: true, value: Object.assign({ kind, kind_t: KO[kind], place, price, verdict: dw.text || '비교할 거래가 없어요', dir: dw.dir || '', diff_pct: r && r.diff != null ? Math.round(r.diff * 1000) / 10 : null,
      base: r && r.base != null ? r.base : null, n: r ? r.n || 0 : 0, rank: r && r.pts && r.pts.length && extra.rank !== false ? CK.rankText(r, price) : '' }, extra.v || {}),
      basis: extra.basis || [], asOf: extra.asOf || '', assume: extra.assume || [], src: [{ t: extra.src || '국토교통부 실거래가', url: 'https://rt.molit.go.kr/' }], screen: `check/?t=${kind}` };
  };
  async function priceCheckKind(a, E) {
    const CK = CK_(E), kind = a.kind; if (!CK || !CK.bldEval) return { ok: false, why: 'nodata' };
    if (!(a.price > 0)) return { ok: false, why: 'need', need: ['price'], ask: { key: 'price', t: '매물 가격은 얼마인가요?', why: '이걸 여쭤보는 이유: 그 가격을 최근 실거래와 견줘요' } };
    const R = await codeOf(a, E); if (!R) return { ok: false, why: 'need', need: ['region'], ask: { key: 'region', t: '어느 시·군·구 매물인가요?', why: '이걸 여쭤보는 이유: 그 지역 실거래와 견줘요' } };
    const doc = await aux(E, `${kind}/${R.code}`); if (!doc) return { ok: false, why: 'nodata', value: { msg: `이 지역 ${KO[kind]} 실거래 자료가 없어요` } };
    const dong = String(a.dong || '').replace(/\s/g, '');
    if (kind === 'land') {
      const LD = LD_(E); if (!LD || !LD.pickStats) return { ok: false, why: 'nodata' };
      const emds = Object.keys(doc.e || {}), emd = emds.find(x => x === dong) || emds.find(x => dong && (x.indexOf(dong) === 0 || dong.indexOf(x) === 0)) || '';
      if (!emd) return { ok: false, why: 'need', need: ['dong'], ask: { key: 'dong', t: '어느 읍·면·동 땅인가요?', why: '이걸 여쭤보는 이유: 같은 읍·면·동 같은 지목 거래와 견줘요(번지는 없어도 돼요)' } };
      if (!(a.area > 0)) return { ok: false, why: 'need', need: ['area'], ask: { key: 'area', t: '땅 면적(㎡ 또는 평)은 얼마인가요?', why: '이걸 여쭤보는 이유: 3.3면적당(3.3㎡당) 가격으로 견줘요' } };
      const pj = Object.assign({}, doc.pj || {}, (doc.e[emd] && doc.e[emd].pj) || {}), ks = Object.keys(pj), jw = String(a.jimok || '').replace(/지$/, '');
      const jm = ks.find(k => k === String(a.jimok || '')) || ks.find(k => k === jw) || (/대지|^대$/.test(String(a.jimok || '')) && ks.includes('대') ? '대' : '') || ks.sort((x, y) => ((pj[y] || [0])[0]) - ((pj[x] || [0])[0]))[0];
      const per = a.price * 10000 / a.area, ps = LD.pickStats(doc, emd, jm), cmp = LD.compare(ps.st, per);
      const POS = { low: '주변 거래 가운데 값보다 낮은 편', mid: '주변 거래의 보통 범위(아래 25%~위 25% 사이)', p75: '주변 거래 위 25% 안(비싼 편)', p90: '주변 거래 위 10%보다 더 비싸요' };
      const where = ps.scope === 'emd' ? emd : `${doc.n || R.name} 전체`, nSay = ps.st ? (LD.pjSay ? LD.pjSay(doc, ps.st) : `일반 거래 ${ps.st[0]}건`) : '';
      return out('land', `${doc.n || R.name} ${emd} · ${jm} · ${a.area}㎡`, a.price, cmp ? { diff: cmp.mult - 1 } : null, { CK, cmpWord: '주변 거래 가운데 값', rank: false,
        v: { emd, jimok: jm, per_py: Math.round(per * UPY), median_py: ps.st ? Math.round(ps.st[2] * UPY) : null, per_m2: Math.round(per), median_m2: ps.st ? ps.st[2] : null, unit_note: '단가는 3.3㎡당(원)으로 말하고 ㎡당은 공식 기준으로 괄호에', position: cmp ? POS[cmp.pos] : '', scope: ps.scope === 'sgg' ? `${emd} 거래가 적어 ${doc.n || R.name} 전체 ${jm} 거래로 견줌` : '' },
        basis: cmp ? [`제시 가격 3.3㎡당 ${wonPy(per)}(㎡당 ${LD.won(per)}) · 주변 거래 가운데 값 3.3㎡당 ${wonPy(ps.st[2])}(㎡당 ${LD.won(ps.st[2])}, ${where} ${jm} ${nSay})`, POS[cmp.pos]] : [`${where} ${jm} 거래가 적어 가운데 값을 내지 않았어요`],
        asOf: `${ymL(doc.pfrom || doc.from)}~${ymL(doc.to)} 계약 토지 실거래`, assume: ['번지 없이 읍·면·동·지목 단위로 견줘요 — 도로·모양·용도지역에 따라 같은 지목도 값이 크게 달라요'], src: '국토교통부 토지 매매 실거래가' });
    }
    if (kind === 'comm') {
      const CB = CB_(E), k = a.ctype === 'bldg' ? 'g' : 'c';
      if (!(a.area > 0)) return { ok: false, why: 'need', need: ['area'], ask: { key: 'area', t: k === 'g' ? '대지면적(㎡)은 얼마인가요?' : '전용면적(㎡)은 얼마인가요?', why: '이걸 여쭤보는 이유: 면적당(3.3㎡당) 가격으로 견줘요' } };
      const list = CB ? CB.buildings(doc, R.code) : [], hit = k === 'c' && a.name && CB ? CB.find(list, `${dong ? dong + ' ' : ''}${a.name}`) : [], b = hit[0] || null;
      const dn = b ? b.dong : (doc.dong || []).map(x => x[0]).find(x => x === dong) || '';
      const C = CK.commEval({ doc, k, dn, to: String(doc.to || ''), area: a.area, price: a.price, unit: b ? b.u : null });
      const nm = b ? `${b.name ? b.name + ' ' : ''}${b.dong} ${b.jibun} 건물` : (C && C.where === 'dong' ? dn : `${R.name || ''} 전체`), s0 = C && C.s;
      return out('comm', `${R.name || ''} ${nm} · ${k === 'g' ? '건물 한 채(대지 3.3㎡당)' : '상가·사무실 한 칸(전용 3.3㎡당)'} · ${a.area}㎡`.trim(), a.price, C && C.r, { CK,
        v: { bldg: b ? { dong: b.dong, jibun: b.jibun, name: b.name || '' } : null, per_py: C ? Math.round(C.per * UPY) : null, base_py: s0 ? Math.round(s0.ppm * UPY) : null, from: s0 ? s0.from : '', to: s0 ? s0.to : '', where: C ? C.where : '',
          /* 비교 범위를 답에 그대로(12/26 — 그 건물 호실 696건을 AI 가 '좌동 696건'이라 말하던 것) */
          scope_say: s0 ? (C.where === 'bldg' && b ? `이 건물(${b.dong} ${b.jibun}${b.name ? ' ' + b.name : ''}) 호실 거래 ${s0.n}건` : C.where === 'dong' ? `${dn} 전체 상가·사무실 호실 거래 ${s0.n}건` : `${R.name || ''} 전체 상가·사무실 호실 거래 ${s0.n}건`) : '',
          use: s0 ? '비교 범위는 scope_say 그대로 말하세요(건물 거래를 동 거래라고 하지 않기)' : '' },
        basis: s0 ? [`매물 3.3㎡당 ${won(Math.round(C.per * UPY))} · 비교 기준 3.3㎡당 ${won(Math.round(s0.ppm * UPY))}(${nm} ${ymL(s0.from)}~${ymL(s0.to)} 계약 ${s0.n}건 3.3㎡당 중간값, 지분 거래 제외·직거래 포함)`] : ['같은 종류 매매 실거래가 없어 비교하지 않았어요'],
        asOf: s0 ? `${ymL(s0.from)}~${ymL(s0.to)} 계약 상업업무용 실거래` : '', assume: ['층·용도·도로 접면에 따라 차이가 커요'], src: '국토교통부 상업업무용 부동산 매매 실거래가' });
    }
    /* 빌라·오피스텔: 건물 이름 또는 지번(같은 동) */
    const isO = kind === 'offi', rows = (isO ? doc.units : doc.b) || [], q = nz(a.name), jb = String(a.name || '').match(/(\d{1,5}(?:-\d{1,5})?)/);
    const cand = rows.filter(u => (!dong || String(u.d || '').indexOf(dong) === 0 || dong.indexOf(u.d) === 0) && ((q.length >= 2 && nz(u.n).indexOf(q) >= 0) || (jb && String(u.j) === jb[1])));
    const nT = u => ((isO ? u.t : u.tr) || []).length, u = cand.sort((x, y) => nT(y) - nT(x))[0];
    if (!u) return { ok: false, why: 'notfound', value: { msg: `${R.name || ''} ${dong} '${a.name || ''}' ${KO[kind]} 건물을 실거래 자료에서 찾지 못했어요(이름이나 지번을 확인해 주세요)` } };
    let vto = String(doc.to || ''); if (!isO) { const vi = await aux(E, 'villa/index'); vto = vi && vi.to ? String(vi.to) : vto || String(((E && E.months) || []).slice(-1)[0] || ''); }
    const B = CK.bldEval({ u, doc, isO, vto, area: a.area || 0, price: a.price, kind: 'sale', floor: a.floor || null }), r = B.r;
    /* 1/1: 면적을 말하지 않았고 가격만으로 면적을 가릴 수 없으면 판정하지 않고 먼저 면적을 물어요(화면과 같음 — ChatGPT #1022) */
    if (B.need) return { ok: false, why: 'need', need: ['area'], ask: { key: 'area', t: `${u.n}은(는) 전용 ${B.need.join('㎡·')}㎡ 가운데 어느 면적인가요? (다른 면적이면 그 전용면적을 알려 주세요)`, why: '이걸 여쭤보는 이유: 이 건물은 면적마다 거래 가격이 달라 이 가격만으로는 면적을 가릴 수 없고, 면적에 따라 높다·낮다가 바뀌어요' }, value: { bldg: { dong: u.d, name: u.n }, areas: B.need, msg: '높다·낮다를 말하지 말고 전용면적을 먼저 물어보세요 — 후보 말고 다른 면적일 수도 있어요' } };
    return out(kind, `${R.name || ''} ${u.d} ${u.n} · 전용 ${B.area}㎡${a.floor ? ' · ' + a.floor + '층' : ''}`, a.price, r, { CK,
      v: { bldg: { dong: u.d, name: u.n, jibun: u.j || '' }, area: B.area, area_guess: B.ag ? `전용면적을 말하지 않아 가격이 가장 가까운 전용 ${B.ag.area}㎡로 봤어요(이 건물 면적 ${B.ag.all.join('·')}㎡)` : '', from: r ? r.from : '', to: r ? r.to : '', scope: B.scope === 'dong' ? `이 건물 거래가 적어 ${u.d} 비슷한 면적(±20%) ${KO[kind]} 거래로 견줌` : '',
        jeonse: B.jeon || null, jeonse_ratio_pct: B.jeon && a.price ? Math.round(B.jeon / a.price * 100) : null },
      basis: r ? [`${ymL(r.from)}~${ymL(r.to)} 계약 ${r.n}건 전용 3.3㎡당 중간값 ${won(Math.round(r.ppm * UPY))} × 전용 ${B.area}㎡ = 비교 기준 ${won(r.base)}`].concat(r.months > 6 && B.scope !== 'dong' ? [`최근 6개월 거래가 ${CK.MIN_DEALS}건이 안 돼 ${r.months}개월로 넓혔어요`] : []) : [`이 건물·같은 동 비슷한 면적 매매 실거래가 최근 ${isO ? 12 : 36}개월 동안 없어요`],
      asOf: r ? `${ymL(r.from)}~${ymL(r.to)} 실거래` : '', assume: ['직거래는 비교에서 빼요', '호가가 아닌 실거래와 비교해요'], src: `국토교통부 ${isO ? '오피스텔' : '연립·다세대'} 매매 실거래가` });
  }
  const DEFS = { price_check: { t: '매물 가격 확인(최근 실거래 대비 높은지·낮은지 — 매물 가격 확인 화면과 같은 계산)', d: '\'○○ 매물 N억 적당해·싼 거야\'는 종류와 상관없이 이 도구 먼저(화면 매물 가격 확인과 같은 숫자). kind apt(기본)·villa·offi·comm 상가·land 토지. apt: danji(danji_find 결과)·price — 단지 이름이 없으면 region·dong·area(전용㎡)·price 로 같은 동·같은 평형대와 견줘요(후보 단지도 함께). villa·offi: region 시·군·구·dong·name 건물 이름 또는 지번·price. comm: region·dong·name 지번이나 건물 이름(구분상가)·area 전용㎡·price, ctype bldg 면 건물 한 채(대지㎡). land: region·dong 읍·면·동·jimok(대·전·답·임야…)·area ㎡·price — 번지 없어도 돼요. floor 층 선택.',
    args: { kind: { type: 'enum', opts: ['apt', 'villa', 'offi', 'comm', 'land'] }, danji: { type: 'danji' }, price: { type: 'money' }, area: { type: 'int', min: 5, max: 100000, dec: 1 }, floor: { type: 'int', min: 1, max: 99 },
      region: { type: 'str', max: 40 }, code: { type: 'code' }, dong: { type: 'str', max: 20 }, name: { type: 'str', max: 40 }, jimok: { type: 'str', max: 8 }, ctype: { type: 'enum', opts: ['unit', 'bldg'] } },
    run: (a, E) => (a && a.kind && a.kind !== 'apt' ? priceCheckKind(a, E) : priceCheck(a, E)) } };
  const API = { DEFS, priceCheck, priceCheckKind };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_XCHK = API;
})(typeof window !== 'undefined' ? window : globalThis);
