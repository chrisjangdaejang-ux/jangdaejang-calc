/* 최근 거래 공용 목록(calc #411 · engine #168, 대표 2026-12-20 09:59) — "중간값 하나만 보여 주면 정보가 부족해요.
   최근 거래 몇 건과 [최근 거래 더 보기], 3.3㎡당 가격까지 보여 줘야 고객이 이해하기 쉬워요."
   모든 종류(아파트·오피스텔·빌라·단독·다가구·상가·건물·분양권·전월세)의 공개 실거래 파일 → 같은 모양의 거래 줄 → 같은 표·요약·전체 목록 주소.
   숫자는 공개 자료(jangdaejang-data/data/…) 값 그대로 — 손으로 넣은 값·추정 없음. 3.3㎡당 = 금액 × 3.305785 ÷ 면적, 평 = ㎡ ÷ 3.305785(소수 첫째).
   쓰는 곳: 내 비서 답(assistant-tools recent_trades · assistant-hybrid 자동 덧붙임) · 공용 전체 목록 화면 trades/ · 단위 시험 tools/trade-list-test.js */
(function (root) {
  'use strict';
  const PY = 3.305785;
  const LATEST = 5;                  // 답에 바로 보이는 최근 계약 수(대표 12/20 10:0x 추가 지시 — 3건 → 5건)
  /* 종류: 이름 · 면적 기준(쉬운 말) · 공개 파일 · 목록 길이 안내 */
  const KINDS = {
    apt: { t: '아파트', basis: '전용면적', file: g => 'price/' + g },
    offi: { t: '오피스텔', basis: '전용면적', file: g => 'offi/' + g },
    villa: { t: '빌라(연립·다세대)', basis: '전용면적', land: '대지권', file: g => 'villa/h/' + g, file2: g => 'villa/' + g },
    house: { t: '단독·다가구', basis: '연면적', land: '대지면적', landFirst: 1, file: g => 'house/' + g, cap: 30 },
    comm: { t: '상가·사무실(구분)', basis: '전용면적', file: g => 'comm/' + g, cap: 300 },
    bldg: { t: '건물(통건물)', basis: '연면적', land: '대지면적', landFirst: 1, file: g => 'comm/' + g, cap: 300 },
    presale: { t: '분양권·입주권', basis: '전용면적', file: g => 'presale/' + g, cap: 30 },
    rent: { t: '아파트 전월세', basis: '전용면적', rent: 1, file: g => 'rent/' + g },
    vrent: { t: '빌라 전월세', basis: '전용면적', rent: 1, file: g => 'rent/v/' + g },
    orent: { t: '오피스텔 전월세', basis: '전용면적', rent: 1, file: g => 'rent/o/' + g },
    hrent: { t: '단독·다가구 전월세', basis: '연면적', rent: 1, file: g => 'house/' + g, cap: 30 }
  };
  const BASIS_SAY = { '전용면적': '전용면적(집 안 실제 사용 면적)', '연면적': '연면적(건물 모든 층 바닥 면적 합)', '대지면적': '대지면적(건물이 선 땅 면적)', '대지권': '대지권(내 몫의 땅 면적)' };

  const pos = x => Number.isFinite(+x) && +x > 0 ? +x : null;
  const ymd = x => { const s = String(x == null ? '' : x).replace(/\D/g, ''); return /^\d{8}$/.test(s) ? s : ''; };
  /** 3.3㎡당 가격(만 원) — 금액·면적 중 하나라도 없으면 null(추정 안 함) */
  const unit = (amt, area) => pos(amt) && pos(area) ? Math.round(+amt * PY / +area) : null;
  /** ㎡ → 평(소수 첫째) */
  const py = a => pos(a) ? Math.round(+a / PY * 10) / 10 : null;
  function won(man) {
    man = Math.round(+man || 0); const e = Math.floor(man / 10000), r = man % 10000;
    return man <= 0 ? '0원' : (e ? e.toLocaleString('ko-KR') + '억' : '') + (r ? (e ? ' ' : '') + r.toLocaleString('ko-KR') + '만' : '') + ' 원';
  }
  const dateKo = d => { d = ymd(d); return d ? d.slice(0, 4) + '.' + d.slice(4, 6) + (d.slice(6) === '00' ? '' : '.' + d.slice(6)) : ''; };
  const dateLong = d => { d = ymd(d); return d ? `${+d.slice(0, 4)}년 ${+d.slice(4, 6)}월` + (d.slice(6) === '00' ? '' : ` ${+d.slice(6)}일`) : ''; };
  const areaTxt = a => pos(a) ? `${Math.round(+a * 100) / 100}㎡(${py(a)}평)` : '미확인';
  const fl = f => f == null || f === '' || !Number.isFinite(+f) ? null : +f;
  function med(a) { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : Math.round((s[n / 2 - 1] + s[n / 2]) / 2)) : null; }

  /* ---------- 종류별 공개 파일 → 같은 모양의 거래 줄 ----------
     줄 = { date, dong, name, jibun, floor, area, land, amt, dep, mon, renew('신규'|'갱신'|''), direct(1 직거래·0 중개·null 모름), share(지분), sub(유형) } */
  function rowsOf(kind, data, data2) {
    const out = [], K = KINDS[kind];
    if (!K || !data || typeof data !== 'object') return out;
    const push = r => { r.date = ymd(r.date); if (r.date && (pos(r.amt) || r.dep != null)) out.push(r); };
    if (kind === 'apt') {
      for (const u of Array.isArray(data.units) ? data.units : []) {
        if (!Array.isArray(u) || !Array.isArray(u[11])) continue;
        for (const t of u[11]) if (Array.isArray(t)) push({ date: t[0], dong: u[1], name: u[2], jibun: String(u[8] || ''), floor: fl(t[2]), area: pos(t[1]), amt: pos(t[3]), direct: t[4] === 1 ? 1 : t[4] === 0 ? 0 : null, hi: t[5] === 1 ? 1 : 0 });
      }
    } else if (kind === 'offi') {
      for (const u of Array.isArray(data.units) ? data.units : []) {
        if (!u || !Array.isArray(u.t)) continue;
        for (const t of u.t) if (Array.isArray(t)) push({ date: t[0], dong: u.d, name: u.n, jibun: String(u.j || ''), floor: fl(t[2]), area: pos(t[1]), amt: pos(t[3]), hi: t[4] === 1 ? 1 : 0, direct: t[5] === 1 ? 1 : t[5] === 0 ? 0 : null });
      }
    } else if (kind === 'villa') {
      /* 전체 이력(villa/h ta) — 대지권은 건물 카드(villa/{구} b.tr)와 계약일·금액·전용·층이 정확히 맞을 때만(충돌하면 비움, PR #413 과 같은 규칙) */
      const land = new Map(), k = (key, d, p, a, f) => key + '|' + [String(d), +p, +a, f == null || f === '' ? '' : String(+f)].join('|');
      for (const b of data2 && Array.isArray(data2.b) ? data2.b : []) {
        for (const t of Array.isArray(b.tr) ? b.tr : []) { if (!Array.isArray(t)) continue; const kk = k([b.d, b.j, b.n].join('|'), t[0], t[1], t[2], t[4]), s = pos(t[3]); if (s) land.set(kk, land.has(kk) && land.get(kk) !== s ? null : s); }
      }
      const ta = data.ta && typeof data.ta === 'object' ? data.ta : {};
      for (const key of Object.keys(ta)) {
        const [dong, jibun, ...ns] = key.split('|');
        for (const t of Array.isArray(ta[key]) ? ta[key] : []) if (Array.isArray(t)) push({ date: t[0], dong, name: ns.join('|'), jibun, floor: fl(t[2]), area: pos(t[1]), amt: pos(t[3]), direct: t[4] === 1 ? 1 : t[4] === 0 ? 0 : null, land: land.get(k(key, t[0], t[3], t[1], t[2])) || null });
      }
    } else if (kind === 'house') {
      for (const t of Array.isArray(data.rt) ? data.rt : []) if (Array.isArray(t)) push({ date: t[0], dong: t[1], sub: t[2], jibun: String(t[3] || ''), name: '', area: pos(t[4]), land: pos(t[5]), amt: pos(t[7]), direct: t[8] === '직거래' ? 1 : t[8] === '중개거래' ? 0 : null, by: t[6] || '' });
    } else if (kind === 'comm' || kind === 'bldg') {
      const L = data.tr && Array.isArray(data.tr[kind === 'comm' ? 'c' : 'g']) ? data.tr[kind === 'comm' ? 'c' : 'g'] : [];
      for (const t of L) if (Array.isArray(t)) push({ date: t[0], dong: t[1], jibun: String(t[2] || ''), sub: t[3] || '', zone: t[4] || '', name: '', area: pos(t[5]), land: pos(t[6]), floor: fl(t[7]), amt: pos(t[8]), direct: (+t[9] & 1) ? 1 : 0, share: (+t[9] & 2) ? 1 : 0, hi: (+t[9] & 4) ? 1 : 0, by: t[10] || '' });
    } else if (kind === 'presale') {
      for (const t of Array.isArray(data.rt) ? data.rt : []) if (Array.isArray(t)) push({ date: t[0], dong: t[1], name: t[2], jibun: String(t[3] || ''), area: pos(t[4]), floor: fl(t[5]), amt: pos(t[6]), sub: t[7] === '입' ? '입주권' : '분양권', direct: t[8] === '직거래' ? 1 : t[8] === '중개거래' ? 0 : null });
    } else if (kind === 'rent' || kind === 'vrent' || kind === 'orent') {
      for (const u of Array.isArray(data.units) ? data.units : []) {
        if (!Array.isArray(u)) continue;
        const L = u.find((x, i) => i >= 7 && Array.isArray(x) && x.length && Array.isArray(x[0]) && x[0].length >= 6);   // 계약 목록 칸(아파트 u[10], 빌라·오피스텔도 같은 모양 — 첫 줄이 계약 배열인 칸)
        for (const t of L || []) if (Array.isArray(t)) push({ date: t[0], dong: u[0], name: u[1], jibun: String(u[3] || ''), floor: fl(t[2]), area: pos(t[1]), dep: Number.isFinite(+t[3]) ? +t[3] : null, mon: Number.isFinite(+t[4]) ? +t[4] : null, renew: t[5] === 1 ? '갱신' : t[5] === 0 ? '신규' : '', direct: null, amt: null });
      }
    } else if (kind === 'hrent') {
      for (const t of Array.isArray(data.rr) ? data.rr : []) if (Array.isArray(t)) push({ date: t[0], dong: t[1], sub: t[2], name: '', area: pos(t[3]), dep: Number.isFinite(+t[4]) ? +t[4] : null, mon: Number.isFinite(+t[5]) ? +t[5] : null, renew: t[6] === '갱신' ? '갱신' : t[6] === '신규' ? '신규' : '', direct: null, amt: null });
    }
    out.sort((a, b) => b.date.localeCompare(a.date) || (b.amt || b.dep || 0) - (a.amt || a.dep || 0));
    if (K.cap && out.length >= K.cap) out.capped = out[out.length - 1].date;   // 구 전체 최근 N건만 담긴 파일 — 이 날짜보다 앞선 기간 건수는 다 세지 못함
    return out;
  }

  /** 거르기: dong(쉼표 여러 개), name(이름 일부), from/to(YYYYMMDD), amin/amax(㎡), direct('x' 직거래 빼기), deal('j' 전세 'w' 월세) */
  function filter(rows, f) {
    f = f || {};
    const ds = String(f.dong || '').split(',').map(s => s.trim()).filter(Boolean), nm = String(f.name || '').replace(/\s/g, '');
    const o = rows.filter(r => (!ds.length || ds.includes(r.dong)) && (!nm || String(r.name || '').replace(/\s/g, '').indexOf(nm) >= 0)
      && (!f.from || r.date >= f.from) && (!f.to || r.date <= f.to)
      && (!f.amin || (r.area && r.area >= +f.amin)) && (!f.amax || (r.area && r.area <= +f.amax))
      && (f.direct !== 'x' || r.direct !== 1) && (f.deal !== 'j' || r.mon === 0) && (f.deal !== 'w' || r.mon > 0));
    if (rows.capped) o.capped = rows.capped;
    return o;
  }

  /** 요약: 중간값(직거래·지분 제외) · 건수 · 실제 첫·마지막 계약일 · 최근 3건 */
  function summary(kind, rows) {
    const K = KINDS[kind] || {};
    if (K.rent) {
      const j = rows.filter(r => r.mon === 0 && r.dep > 0), w = rows.filter(r => r.mon > 0);
      return { n: rows.length, jn: j.length, jmed: med(j.map(r => r.dep)), wn: w.length, wdep: med(w.map(r => r.dep)), wmon: med(w.map(r => r.mon)), from: rows.length ? rows[rows.length - 1].date : '', to: rows.length ? rows[0].date : '', latest: rows.slice(0, LATEST) };
    }
    const ok = rows.filter(r => r.amt && r.direct !== 1 && !r.share), u = ok.map(r => unit(r.amt, r.area)).filter(Boolean), lu = ok.map(r => unit(r.amt, r.land)).filter(Boolean);
    return { n: rows.length, mn: ok.length, med: med(ok.map(r => r.amt)), umed: med(u), lumed: K.land ? med(lu) : null, nd: rows.filter(r => r.direct === 1).length,
      from: rows.length ? rows[rows.length - 1].date : '', to: rows.length ? rows[0].date : '', latest: rows.slice(0, LATEST) };
  }

  /* ---------- 표 ---------- */
  function head(kind) {
    const K = KINDS[kind] || {};
    if (K.rent) return ['계약일', kind === 'hrent' ? '동·유형' : '단지·건물·층', `${K.basis}㎡(평)`, '보증금', '월세', '신규·갱신'];
    if (kind === 'house' || kind === 'bldg') return ['계약일', '동·지번·유형', '대지면적㎡(평)', '연면적㎡(평)', '거래가', '대지 3.3㎡당', '연면적 3.3㎡당(참고)', '거래 구분'];   // 대표 12/20 10:34: 단독·다가구·건물은 땅(대지면적) 기준이 먼저, 연면적은 참고
    if (kind === 'villa') return ['계약일', '건물·동·층', '전용㎡(평)', '거래가', '전용 3.3㎡당', '대지권 3.3㎡당', '거래 구분'];
    return ['계약일', kind === 'comm' ? '동·지번·용도·층' : '단지·건물·동·층', '전용㎡(평)', '거래가', '전용 3.3㎡당', '거래 구분'];
  }
  const gubun = r => [r.direct === 1 ? '직거래' : r.direct === 0 ? '중개거래' : '', r.share ? '지분' : '', r.sub && /입주권|분양권/.test(r.sub) ? r.sub : ''].filter(Boolean).join(' · ') || '미확인';
  function cells(kind, r) {
    const K = KINDS[kind] || {}, place = [r.name, r.dong, r.jibun && !r.name ? r.jibun : '', r.sub && !/입주권|분양권/.test(r.sub) ? r.sub : '', r.floor != null ? r.floor + '층' : ''].filter(Boolean).join(' · ');
    if (K.rent) return [dateKo(r.date), place || '-', areaTxt(r.area), r.dep != null ? won(r.dep) : '미확인', r.mon > 0 ? `${r.mon.toLocaleString('ko-KR')}만 원` : r.mon === 0 ? '없음(전세)' : '미확인', r.renew || '미기재'];
    const u = unit(r.amt, r.area), lu = unit(r.amt, r.land);
    if (kind === 'house' || kind === 'bldg') return [dateKo(r.date), place, areaTxt(r.land), areaTxt(r.area), won(r.amt), lu ? won(lu) : '미확인', u ? won(u) : '미확인', gubun(r)];
    if (kind === 'villa') return [dateKo(r.date), place, areaTxt(r.area), won(r.amt), u ? won(u) : '미확인', lu ? won(lu) : '미확인', gubun(r)];
    return [dateKo(r.date), place, areaTxt(r.area), won(r.amt), u ? won(u) : '미확인', gubun(r)];
  }

  /* 기간별 거래 수(대표 12/20 추가 지시: 최근 1년·6개월·3개월·1개월) — 기준일 포함, 달력상 N개월 전 같은 날(월말 보정) 다음 날부터(PR #413 redev 와 같은 규칙) */
  const PERIODS = [[12, '최근 1년'], [6, '최근 6개월'], [3, '최근 3개월'], [1, '최근 1개월']];
  function periodFrom(to, months) {
    to = ymd(to); if (!to) return '';
    const y = +to.slice(0, 4), m = +to.slice(4, 6) - 1, d = +to.slice(6) || 1;
    const st = new Date(Date.UTC(y, m - months, 1)), last = new Date(Date.UTC(st.getUTCFullYear(), st.getUTCMonth() + 1, 0)).getUTCDate();
    st.setUTCDate(Math.min(d, last) + 1);
    return String(st.getUTCFullYear()) + String(st.getUTCMonth() + 1).padStart(2, '0') + String(st.getUTCDate()).padStart(2, '0');
  }
  /** 기간별 표: rows 는 이미 동·이름 거른 전체(기간 거르기 전), to = 자료에 들어온 가장 최근 계약일 */
  function statsTable(kind, rows, q) {
    const K = KINDS[kind] || {}, to = ymd(q && q.to) || (rows[0] && rows[0].date) || '', scope = [q && q.gu, q && q.dong, q && q.name].filter(Boolean).join(' ');
    const H = K.rent ? ['기간(계약일)', '계약 수', '전세 보증금 중간값', '월세 중간값(보증금·월세)']
      : K.landFirst ? ['기간(계약일)', '거래 수', '거래가 중간값', `${K.land} 3.3㎡당 중간값`, `${K.basis} 3.3㎡당 중간값(참고)`]
      : ['기간(계약일)', '거래 수', '거래가 중간값', `${K.basis} 3.3㎡당 중간값`].concat(K.land ? [`${K.land} 3.3㎡당 중간값`] : []);
    const out = PERIODS.map(([mo, label]) => {
      const fr = periodFrom(to, mo), R = rows.filter(r => r.date >= fr && r.date <= to), s = summary(kind, R), cut = rows.capped && fr < rows.capped;
      const per = `${label} · ${dateKo(fr)}~${dateKo(to)}`;
      if (cut) return [per, `${R.length.toLocaleString('ko-KR')}건 이상(공개 목록 한도)`, '-', '-'].concat(K.landFirst || (!K.rent && K.land) ? ['-'] : []);
      if (K.rent) return [per, `${R.length.toLocaleString('ko-KR')}건`, s.jn ? `${won(s.jmed)}(${s.jn}건)` : '-', s.wn ? `${won(s.wdep)} · 월 ${(s.wmon || 0).toLocaleString('ko-KR')}만 원(${s.wn}건)` : '-'];
      return [per, `${R.length.toLocaleString('ko-KR')}건${s.nd ? `(직거래 ${s.nd})` : ''}`, s.mn ? `${won(s.med)}(${s.mn}건)` : '-', ].concat(K.landFirst ? [s.lumed ? won(s.lumed) : '-', s.umed ? won(s.umed) : '-'] : [s.umed ? won(s.umed) : '-'].concat(K.land ? [s.lumed ? won(s.lumed) : '-'] : []));
    });
    return { kind, cap: `${scope ? scope + ' · ' : ''}${K.t} 기간별 거래 수·중간값`, head: H, rows: to ? out : [],
      note: to ? `공개 자료에 들어온 가장 최근 계약일(${dateLong(to)})까지 센 값이에요.${rows.capped ? ` 이 종류는 공개 목록에 구 전체 최근 ${K.cap}건(${dateKo(rows.capped)} 이후)만 있어 그보다 긴 기간은 건수를 다 세지 못해요.` : ''} 중간값은 직거래·지분 거래를 뺀 값이고, 신고가 늦게 들어오면 최근 1개월 건수는 늘어날 수 있어요.` : '이 조건으로 공개 자료에서 확인된 계약이 없어요.' };
  }
  /** 답에 붙일 묶음: [기간별 표, 최근 5건 표] */
  function groups(kind, rows, q) { return rows.length ? [statsTable(kind, rows, q), table(kind, rows, q)] : [table(kind, rows, q)]; }

  /** 전체 목록 화면 주소(공용 trades/) — 같은 구·동·종류·기간(+단지 이름) */
  function href(kind, q) {
    q = q || {};
    if (!KINDS[kind] || !/^\d{5}$/.test(String(q.g || ''))) return '';
    const p = ['k=' + kind, 'g=' + q.g];
    if (q.gu && /^[가-힣]{1,10}$/.test(q.gu)) p.push('gu=' + encodeURIComponent(q.gu));
    if (q.dong) p.push('d=' + encodeURIComponent(q.dong));
    if (q.name) p.push('n=' + encodeURIComponent(String(q.name).slice(0, 40)));
    if (pos(q.amin) || pos(q.amax)) p.push('a=' + (pos(q.amin) ? Math.floor(q.amin) : '') + '-' + (pos(q.amax) ? Math.ceil(q.amax) : ''));
    if (ymd(q.from)) p.push('from=' + ymd(q.from));
    if (ymd(q.to)) p.push('to=' + ymd(q.to));
    return 'trades/?' + p.join('&');
  }
  const HREF_RE = /^trades\/\?k=[a-z]{3,8}&g=\d{5}(&gu=[^"<>&\s]+)?(&d=[^"<>&\s]+)?(&n=[^"<>&\s]+)?(&a=\d{0,3}-\d{0,3})?(&from=\d{8})?(&to=\d{8})?$/;

  /** 내 비서 답 표 한 묶음(assistant-hybrid tradeTablesH 가 그대로 그림): 최근 3건 + 중간값·건수·실제 계약일 + [최근 거래 더 보기] */
  function table(kind, rows, q) {
    q = Object.assign({}, q || {});
    /* 기간: 말한 기간이 없으면 가장 최근 계약일부터 1년(중간값이 오래된 거래로 흐려지지 않게) — 화면에는 실제 첫·마지막 계약일을 적음 */
    if (!ymd(q.from) && rows.length) q.from = periodFrom(rows[0].date, 12);
    rows = filter(rows, { from: ymd(q.from), to: ymd(q.to), amin: q.amin, amax: q.amax });
    const K = KINDS[kind] || {}, s = summary(kind, rows), scope = [q && q.gu, q && q.dong, q && q.name].filter(Boolean).join(' ');
    const per = s.from && s.to ? `${dateKo(s.from)}~${dateKo(s.to)} 계약` : '';
    let medTxt;
    if (K.rent) medTxt = [s.jn ? `전세 보증금 중간값 ${won(s.jmed)}(${s.jn}건)` : '', s.wn ? `월세 중간값 보증금 ${won(s.wdep)} · 월 ${(s.wmon || 0).toLocaleString('ko-KR')}만 원(${s.wn}건)` : ''].filter(Boolean).join(' · ');
    else medTxt = s.mn ? `거래가 중간값 ${won(s.med)}(${s.mn}건${s.nd ? `, 직거래 ${s.nd}건 제외` : ''})${K.landFirst ? `${s.lumed ? ` · ${K.land} 3.3㎡당 중간값 ${won(s.lumed)}` : ` · ${K.land} 미확인`}${s.umed ? ` · ${K.basis} 3.3㎡당 중간값(참고) ${won(s.umed)}` : ''}` : `${s.umed ? ` · ${K.basis} 3.3㎡당 중간값 ${won(s.umed)}` : ''}${s.lumed ? ` · ${K.land} 3.3㎡당 중간값 ${won(s.lumed)}` : ''}`}` : '';
    const capN = K.cap && rows.length >= K.cap ? ` 공개 자료에 담긴 구 전체 최근 ${K.cap}건 안에서 찾은 값이에요.` : '';
    const note = (rows.length ? `${per} 공개 실거래 ${rows.length}건 기준${medTxt ? ' — ' + medTxt : ''}.` : '이 조건으로 공개 자료에서 확인된 계약이 없어요.') + capN
      + ` 면적은 ${BASIS_SAY[K.basis] || K.basis}${K.land ? ` · ${BASIS_SAY[K.land]}` : ''} 기준, 3.3㎡당 = 거래가 × 3.3058 ÷ 면적. 직거래는 목록에만 표시하고 중간값에서는 뺐어요. 자료: 국토교통부 실거래 신고(해제 거래 제외).`;
    const h = href(kind, q);
    return { kind, cap: `${scope ? scope + ' · ' : ''}${K.t} 최근 계약 ${Math.min(LATEST, rows.length)}건`, head: head(kind), rows: rows.slice(0, LATEST).map(r => cells(kind, r)), note,
      href: rows.length > LATEST && h ? h : '', label: `최근 거래 더 보기 (${rows.length.toLocaleString('ko-KR')}건)`, sum: s };
  }

  const API = { PY, LATEST, PERIODS, periodFrom, statsTable, groups, KINDS, BASIS_SAY, unit, py, won, dateKo, dateLong, areaTxt, med, rowsOf, filter, summary, head, cells, href, HREF_RE, table };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_TLIST = API;
})(typeof window !== 'undefined' ? window : globalThis);
