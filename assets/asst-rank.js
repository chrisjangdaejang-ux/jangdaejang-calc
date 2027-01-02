/* 지역 안 단지 순위 질문(대표 12/12 08:03 휴대폰 P0 — '대구에서 가장 비싼 아파트는?'이 '가장동 삼성래미안1'·증평·전주 후보 되묻기로 간 것).
   '가장·제일·최고·비싼·싼·많이' 같은 말은 단지·동 이름이 아니라 질문 의도. 말한 지역(시·도, 시·군·구) 안에서만, 공개 실거래 자료(시·도 단지 파일 sNN.json)로
   ① 최근 거래 기준 가장 비싼(총액) ② 3.3㎡당 가장 비싼 ③ 가장 싼 ④ 최근 1년 거래가 가장 많은 단지를 기준 기간과 함께 보여 줌. 새 숫자를 지어내지 않고 자료 값 정렬만.
   DOM 없음 — 화면(assets/guide.js)·시험(tools/asst-rank-test.js·tools/asst-understand-test.js) 공용.
   window.JDJ_ARANK = { intent, regionOf, rank, card, SUP, cleanName } */
(function (root) {
  'use strict';
  const PY = 400 / 121;   // 1평 = 3.3058㎡
  /* 시·도 다른 이름(index.json sido 의 name·short 에 더해) */
  const SIDO_ALIAS = { s00: ['서울', '서울시', '서울특별시'], s01: ['부산', '부산시', '부산광역시'], s02: ['대구', '대구시', '대구광역시'], s03: ['인천', '인천시', '인천광역시'],
    s04: ['광주', '광주광역시', '전남', '전라남도', '전남광주'], s05: ['대전', '대전시', '대전광역시'], s06: ['울산', '울산시', '울산광역시'], s07: ['세종', '세종시', '세종특별자치시'],
    s08: ['경기', '경기도'], s09: ['강원', '강원도', '강원특별자치도'], s10: ['충북', '충청북도'], s11: ['충남', '충청남도'], s12: ['전북', '전라북도', '전북특별자치도'],
    s13: ['경북', '경상북도'], s14: ['경남', '경상남도'], s15: ['제주', '제주도', '제주특별자치도'] };
  const SUP = /(가장|제일|젤|최고로|최고|1등|1위|일등|탑\s*\d*|top\s*\d*|순위|랭킹|베스트|대장\s*(?:주|아파트|단지))/i;
  const HI = /(비싼|비싸|고가|최고가|비쌈|높은\s*(?:곳|데|아파트|단지|가격|시세|값)|부촌|대장\s*(?:주|아파트|단지))/;
  const LO = /(?<!비)(싼|싸|저렴|최저가|값싼|낮은\s*(?:곳|데|아파트|단지|가격|시세|값))/;
  const VOL = /(거래\s*(?:가|량이|량)?\s*(?:가장|제일|젤)?\s*많|많이\s*(?:거래|팔린|사고판)|거래량|인기\s*(?:많|있|높))/;
  const PP = /(평당|평단가|평단|3\.3\s*㎡?\s*당|㎡\s*당|단위\s*면적)/;
  const TARGET = /(아파트|단지|아팟|아파|집|곳|데|대장주|매물)/;
  const NOTAPT = /(빌라|다세대|연립|오피스텔|상가|건물|빌딩|꼬마|토지|땅|임야|농지|나대지|필지|대지(?!\s*지분|권)|단독|다가구|공장|창고|지식산업|분양권|입주권|지역|동네|구는|시는|군은)/;   // '대지 3.3㎡당 제일 비싼 곳'이 아파트 순위로 가던 것(상식 시험 12/18)
  const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  /** 순위 의도 읽기(지역은 regionOf 로 따로). 아니면 null */
  function intent(t) {
    t = String(t || '');
    if (!SUP.test(t) && !/(비싼|싼|저렴한|거래\s*많은)\s*(?:아파트|단지)\s*(?:순|순위|top|목록|리스트|몇\s*(?:개|곳)|어디|알려|추천)/i.test(t)) return null;
    if (/(평형|층|동\s*호|호수|타입)\s*(?:중|에서|가운데)?\s*(?:가장|제일)/.test(t)) return null;   // '은마에서 가장 비싼 평형' — 단지 안 비교는 단지 경로
    const hi = HI.test(t), lo = !hi && LO.test(t), vol = VOL.test(t);
    if (!hi && !lo && !vol) return null;
    if (!TARGET.test(t)) return null;
    if (NOTAPT.test(t) && !/아파트|단지/.test(t)) return null;   // 빌라·상가·동네 순위는 다른 경로
    const n = /(?:탑|top|상위)\s*(\d{1,2})|(\d{1,2})\s*(?:곳|개|군데|위까지)/i.exec(t);
    return { metric: vol ? 'vol' : lo ? 'lo' : PP.test(t) ? 'pp' : 'hi', n: n ? Math.max(3, Math.min(10, +(n[1] || n[2]))) : 5 };
  }

  /** 문장 속 지역: 시·도(sido id) 또는 시·군·구(code 여러 개). 시·도와 구가 함께면 그 시·도 안의 구. 같은 이름 구가 여러 시·도에 있고 시·도를 말하지 않았으면 amb */
  /* '광주'는 두 곳(대표 12/26 09:38): '광주'·'광주광역시'(전남 말 없이) → 광주광역시 다섯 구(동·서·남·북·광산 — 전남광주통합특별시 전체가 아님),
     경기 말·경기 광주 읍·면 없이 '광주시'만 → 경기 광주시와 광주광역시 중 고르기(amb) */
  function regionOf(t, IX) {
    const r = regionOf0(t, IX), s = String(t || ''), sgg = (IX && IX.sgg) || {};
    const metro = () => Object.keys(sgg).filter(c => /광주/.test(String(sgg[c].sido || '')) && /^(동구|서구|남구|북구|광산구)$/.test(String(sgg[c].name || ''))).sort();
    if (r && r.kind === 'sido' && r.id === 's04' && /광주/.test(s) && !/(전남|전라\s*남도|전남\s*광주)/.test(s)) { const m = metro(); if (m.length) return { kind: 'sgg', id: 's04', name: '광주광역시', codes: m }; }
    if (r && r.kind === 'sgg' && r.codes && r.codes.length === 1 && sgg[r.codes[0]] && sgg[r.codes[0]].name === '광주시' && /경기/.test(String(sgg[r.codes[0]].sido || ''))
      && !/(경기|곤지암|오포|초월|퇴촌|남한산성|도척|남종|경안)/.test(s)) { const m = metro(); if (m.length) return { kind: 'amb', cands: [{ code: r.codes[0], name: '광주시', sido: '경기도' }, { code: m.join(','), name: '광주광역시', sido: '' }] }; }
    return r;
  }
  function regionOf0(t, IX) {
    t = String(t || '').replace(/(재산세|종부세|종합부동산세|취득세|양도세|양도소득세|증여세|상속세|보유세|세종로)/g, '·');   // '재산세종부세'의 '세종'이 지역으로 걸리지 않게
    const sido = (IX && IX.sido) || [], sgg = (IX && IX.sgg) || {};
    /* 붙여 쓴 문장('10억아파트취득세얼마야서울')은 낱말 경계가 없어 이름이 들어 있기만 하면(2글자 이상) — 띄어 쓴 문장은 낱말 경계로 */
    const glued = !/\s/.test(t.trim()) && t.length >= 5;
    const word = w => glued && w.length >= 2 ? new RegExp(esc(w)) : new RegExp('(^|[^가-힣])' + esc(w) + '(?=$|[^가-힣]|에서|에|의|쪽|권|은|는|이|가|도|요|지역|내|안|전체|통틀어|로|으로|랑|하고|까지|부터|만)');
    let sd = null, sdHit = '';
    for (const s of sido) { const al = [s.name, s.short].concat(SIDO_ALIAS[s.id] || []).filter(Boolean).sort((a, b) => b.length - a.length);
      const hit = al.find(a => word(a).test(t)); if (hit) { sd = s; sdHit = hit; break; } }
    /* '경기 광주'·'경기도 광주시'는 경기 안의 광주시(전남광주 아님) */
    if (sd && sd.id === 's04' && /(경기\s*도?\s*광주)/.test(t)) sd = sido.find(s => s.id === 's08') || sd;
    const hits = [];
    for (const [code, g] of Object.entries(sgg)) {
      const nm = String(g.name || ''); if (!nm) continue;
      const parts = nm.split(/\s+/), base = parts[parts.length - 1], city = parts.length > 1 ? parts[0] : '';
      const keys = [nm, base].concat(city ? [city, nm.replace(/\s+/g, '')] : []);   // 붙여 쓴 '청주시흥덕구'
      const short = k => k.length >= 3 && /[구시군]$/.test(k) ? k.slice(0, -1) : '';
      const ks = keys.concat(keys.map(short).filter(k => k.length >= 2 && !/^(중|동|서|남|북)$/.test(k)));
      if (ks.some(k => word(k).test(t))) hits.push({ code, name: nm, sido: g.sido, k: ks.filter(k => word(k).test(t)).sort((a, b) => b.length - a.length)[0] });
    }
    /* 붙여 쓴 '해운대구'의 '대구'처럼 시·도 이름이 더 긴 구 이름 안에 든 것이면 시·도로 보지 않음 */
    if (sd && sdHit && hits.some(h => h.k.length > sdHit.length && h.k.indexOf(sdHit) >= 0 && h.sido !== sd.name)) sd = null;
    /* '포항시 남구'면 '남구'(다른 시·도)·'포항시'(북구) 걸림은 버림 — 더 긴 이름이 그 말을 품으면 그쪽 */
    const hits2 = hits.filter(h => !hits.some(o => o !== h && o.k.length > h.k.length && o.k.indexOf(h.k) >= 0));
    let hs = sd ? hits2.filter(h => h.sido === sd.name) : hits2;
    /* 시·도 이름 자체가 구 이름에 걸린 것('광주' → 경기 광주시)은 시·도를 말한 것으로 */
    if (sd) hs = hs.filter(h => !(SIDO_ALIAS[sd.id] || []).concat([sd.short, sd.name]).some(a => a === h.k));
    if (!sd && hs.length) {
      const sds = Array.from(new Set(hs.map(h => h.sido)));
      if (sds.length > 1) {
        /* 광역시 이름('광주')이 경기 광주시에도 걸리면 광역(시·도)로 */
        const sAl = sido.find(s => hs.every(h => (SIDO_ALIAS[s.id] || []).indexOf(h.k) >= 0));
        if (sAl) return { kind: 'sido', id: sAl.id, name: sAl.name, short: sAl.short };
        return { kind: 'amb', cands: hs.slice(0, 6).map(h => ({ code: h.code, name: h.name, sido: h.sido })) };
      }
    }
    if (hs.length) { const sdo = sd || sido.find(s => s.name === hs[0].sido) || null;
      /* '수원' → 수원시 장안·권선·팔달·영통구 모두 */
      const keyBest = hs.map(h => h.k).sort((a, b) => b.length - a.length)[0];
      const pick = hs.filter(h => h.k === keyBest || h.name.indexOf(keyBest) >= 0);
      return { kind: 'sgg', id: sdo ? sdo.id : '', name: (sdo ? sdo.short + ' ' : '') + (pick.length > 1 && keyBest ? keyBest : pick[0].name), codes: pick.map(h => h.code) }; }
    if (sd) return { kind: 'sido', id: sd.id, name: sd.name, short: sd.short };
    return null;
  }

  /** 단지 이름 찾기 전에 의도 말을 지움 — '대구에서 가장 비싼' 같은 덩어리가 '가장동'으로 잡히지 않게(asst-lead·ask-core 이름 읽기 앞) */
  function cleanName(t) {
    return String(t || '').replace(/\s*(?:에서|중에)?\s*(?:가장|제일|젤|최고로?)\s+(?:비싼|싼|저렴한|비싸|많이|거래\s*많은|높은|낮은|큰|작은|넓은|좋은|오래된|새)\S*/g, ' ').replace(/\s+/g, ' ').trim();
  }

  const won = v => { v = Math.round(+v || 0); const e = Math.floor(v / 10000), r = v % 10000; return e && r ? `${e.toLocaleString('ko-KR')}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e.toLocaleString('ko-KR')}억 원` : `${r.toLocaleString('ko-KR')}만 원`; };
  const ymKo = ym => ym ? `${String(ym).slice(0, 4)}년 ${+String(ym).slice(4, 6)}월` : '';

  const TLR = () => root.JDJ_TLIST || (typeof require === 'function' ? (() => { try { return require('./trade-list.js'); } catch (e) { return null; } })() : null);
  const dDot = d => { const s = String(d || ''); return /^\d{8}$/.test(s) ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}` : ''; };
  /** 단지·평형 한 줄의 실제 계약 목록(시세 파일 u[11] + 이번 달 신고분) — [계약일, 전용㎡, 층, 금액(만 원), 직거래 1, …] */
  function dealsOf(u) { const T = TLR(), L = T && T.tradesWithRecent ? T.tradesWithRecent(u) : u[11]; return (Array.isArray(L) ? L : []).filter(t => Array.isArray(t) && /^\d{8}$/.test(String(t[0])) && +t[1] > 0 && +t[3] > 0); }
  /** units: 시·도 단지 파일(sNN.json units), months: index.json months. codes 가 있으면 그 구만.
      대표 12/12 09:55 휴대폰 지적 반영: ① 순위 기준은 하나(hi·lo = 최근 거래 총액, pp = 전용 3.3㎡당) ② 실제로 거래가 있었던 달 값만(빈 달에 앞 달 값을 이어 쓴 것 제외),
      최근 3개월 안 거래 ③ 최근 6개월 거래 2건 이상(1건뿐인 평형은 순위 밖) ④ 튀는 값 제외: 그 평형 지난 12개월 3.3㎡당 중간값의 1.6배 넘거나 0.6배 밑, 같은 단지 다른 평형 중간값의 1.8배 넘음.
      ⑤ 실제 계약 목록이 있는 자료(price/{구})면 줄마다 보여 주는 금액은 '그 기간에 실제로 신고된 계약 한 건'(date·floor·direct 와 함께, real: 1). 예전에는 3.3㎡당 월 중간값 × 면적이라
         없는 금액이 '거래가'로 나갔음(대구 1위 26억 8,600만 원 — 실제로는 28억 8,000만·24억 9,000만 두 건의 가운데). 계약 목록이 없는 자료(점수 파일)는 예전 계산값이고 real: 0 — 글에서 '어림 시세'로 부름.
         기간 = 그 지역 공개 자료 마지막 계약일부터 3개월(소규모는 1년). deals = 그 기간 그 지역 전체 신고 거래 수(순위에 들지 않은 거래 포함), total = 순위를 매긴 단지 수(거래 수 아님).
         over = ②(최근 6개월 2건 이상) 때문에 순위에서 빠졌지만 1위보다 더 비싼(싼) 실제 거래 — 숨기지 않고 카드에 밝힘
      돌려줌 { rows:[{code, dong, apt, jibun, band, area, price, ppy, at, date, floor, direct, real, n6, cnt12}], from, to, f8, t8, deals, over, n, skip:{few, stale, odd} } */
  function rank(units, months, M, opt) {
    opt = opt || {}; const codes = opt.codes ? new Set(opt.codes) : null, metric = opt.metric || 'hi', N = opt.n || 5, off = opt.off || 0;
    const okB = b => (!opt.aMin || b.area >= opt.aMin) && (!opt.aMax || b.area <= opt.aMax) && (!opt.pMax || b.price <= opt.pMax) && (!opt.pMin || b.price >= opt.pMin);
    const last = months.length - 1, from = months[Math.max(0, last - 5)], to = months[last];
    const med = a => { const v = a.filter(x => x > 0).sort((x, y) => x - y); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : 0; };
    const by = new Map(), skip = { few: 0, stale: 0, odd: 0 };
    const cands = [], UW = new Map(), TL = TLR(), DL = new Map(), inReg = u => u && (!codes || codes.has(u[0]));
    let end = 0; for (const u of units || []) { if (!inReg(u)) continue; const L = dealsOf(u); if (!L.length) continue; DL.set(u, L); for (const t of L) if (+t[0] > end) end = +t[0]; }
    if (end && TL && TL.REC) for (const c of new Set((units || []).filter(inReg).map(u => String(u[0])))) { const l = TL.REC[c] && +TL.REC[c].last; if (l > end) end = l; }
    const t8 = end ? String(end) : '', f8 = end && TL && TL.periodFrom ? TL.periodFrom(t8, opt.small || metric === 'vol' ? 12 : 3) : ''; let deals = 0;
    const PYT = (TL && TL.PY) || PY, unitP = t => t[3] * PYT / t[1], better = (a, b) => metric === 'lo' ? a[3] - b[3] : metric === 'pp' ? unitP(b) - unitP(a) : b[3] - a[3];   // 음수면 a 가 앞(가장 싼/비싼)
    const okT = t => okB({ area: +t[1], price: +t[3] }) && (metric !== 'lo' || t[1] >= 40);
    /* 한 평형에서 보여 줄 계약 한 건: 기간 안에서 가장 비싼(싼) 계약, 같은 값이면 최근 것. 그 평형 지난 1년 중간값의 1.6배 넘거나 0.6배 밑인 계약(잘못 적힌 금액일 수 있음)은 넘어감 */
    const pickT = (L, hm) => { const P = L.filter(t => String(t[0]) >= f8 && okT(t)), Q = hm > 0 ? P.filter(t => { const v = unitP(t); return v <= hm * 1.6 && v >= hm * 0.6; }) : P; if (Q.length < P.length) skip.odd += P.length - Q.length; return Q.sort((a, b) => better(a, b) || b[0] - a[0])[0] || null; };
    const real = (r, t) => Object.assign(r, { area: +t[1], price: +t[3], ppy: Math.round(unitP(t)), at: String(t[0]).slice(0, 6), date: String(t[0]), floor: t[2] == null ? null : t[2], direct: t[4] === 1 ? 1 : 0, real: 1 });
    for (const u of units || []) {
      if (!inReg(u)) continue;
      if (opt.dong && String(u[1] || '').replace(/\d+가$|동$/, '') !== String(opt.dong).replace(/\d+가$|동$/, '')) continue;   // 동 하나만(대표 12/13 '청담동 고급빌라')
      if (opt.dongs && !opt.dongs.has(String(u[1] || '').replace(/\d+가$|동$/, ''))) continue;   // 여러 동(랜드마크 근처 — 대표 12/26 '시립대 근처 가장 비싼 아파트')
      if (opt.keys && !opt.keys.has([u[0], u[1], u[8] || ''].join('|'))) continue;   // 역 반경 안 단지(좌표)
      const k = [u[0], u[1], u[8] || '', u[2]].join('|'), D = f8 ? DL.get(u) || [] : null;
      if (D) deals += D.filter(t => String(t[0]) >= f8).length;
      const W = D ? { u, k, D, why: 'etc', hm: 0, n6: 0 } : null; if (W) UW.set(u, W);   // 순위에 못 들어간 까닭(아래에서 더 비싼 실제 거래를 밝힐 때 씀)
      const s = u[6] || [], c = M.counts(u[7]), n = s.length;
      const cur = by.get(k) || { code: u[0], dong: u[1], apt: u[2], jibun: u[8] || '', cnt12: 0, bands: [], hh: 0 };
      if (u[9] && typeof u[9] === 'object' && +u[9].hh > 0) cur.hh = +u[9].hh;
      cur.cnt12 += c.slice(-12).reduce((x, y) => x + y, 0); by.set(k, cur);
      let li = -1; for (let i = n - 1; i >= 0; i--) if ((c[i] || 0) > 0 && s[i] > 0) { li = i; break; }   // 실제 거래가 있었던 마지막 달
      /* small(소규모 고급 단지 — 대표 12/13 08:36 '1~2개 동·30세대 이하 아파트 등기도'): 거래가 드물어 최근 12개월 안 1건이면 봄 */
      if (li < 0 || li < n - (opt.small ? 12 : 3)) { skip.stale++; continue; }
      const n6 = c.slice(-6).reduce((x, y) => x + y, 0); if (W) W.n6 = n6;
      if (opt.small ? c.slice(-12).reduce((x, y) => x + y, 0) < 1 : n6 < 2) { skip.few++; if (W) W.why = 'few'; continue; }
      const hist = []; for (let i = Math.max(0, li - 12); i < li; i++) if ((c[i] || 0) > 0 && s[i] > 0) hist.push(s[i]);
      const hm = med(hist), ppy = s[li]; if (W) { W.why = 'odd'; W.hm = hist.length >= 3 ? hm : 0; }
      if (hm > 0 && hist.length >= 3 && (ppy > hm * 1.6 || ppy < hm * 0.6)) { skip.odd++; continue; }
      /* 거래가 적은(6개월 4건 미만) 평형이 그 구 3.3㎡당 중간값의 3.5배를 넘으면 제외(17개 시·도 점검 12/12 — 대구 수성범어W 99㎡대 2건 8,024만 원 = 수성구 중간값의 4.1배) */
      const gp = opt.guPpy ? +opt.guPpy(u[0]) || 0 : 0; if (gp > 0 && n6 < 4 && ppy > gp * 3.5) { skip.odd++; continue; }
      const r = { k, band: u[3], area: u[4], ppy, rp: ppy, price: M.toPrice(ppy, u[4]), at: months[li], n6, real: 0 };
      if (D) { const t = pickT(D, hist.length >= 3 ? hm : 0); if (!t) { if (metric !== 'vol') { skip.stale++; continue; } } else real(r, t); }
      r.u = u; cur.bands.push(r); cands.push(r);
    }
    /* 같은 단지 다른 평형과 견줘 3.3㎡당이 1.8배 넘게 튀면 제외 */
    for (const d of by.values()) if (d.bands.length >= 2) { d.bands = d.bands.filter(r => { const o = med(d.bands.filter(x => x !== r).map(x => x.rp)); if (o > 0 && r.rp > o * 1.8) { skip.odd++; return false; } return true; }); }
    let all = Array.from(by.values()); const pv = b => (b.real ? b.price * PYT / b.area : b.ppy);   // 3.3㎡당 순서는 반올림 전 값으로(같은 만 원이면 순서가 뒤바뀌던 것)
    /* 소규모: 세대수 자료가 있으면 30세대 이하만, 없으면 최근 1년 거래 4건 이하(세대수 확인 중으로 표시) */
    if (opt.small) all = all.filter(d => d.hh ? d.hh <= 30 : d.cnt12 <= 4);
    if (metric === 'vol') all = all.filter(d => d.cnt12 > 0).sort((a, b) => b.cnt12 - a.cnt12);
    else {
      all.forEach(d => { const bs = (metric === 'lo' ? d.bands.filter(b => b.area >= 40) : d.bands).filter(okB); d.best = bs.length ? bs.reduce((m, b) => !m ? b : metric === 'lo' ? (b.price < m.price ? b : m) : metric === 'pp' ? (pv(b) > pv(m) ? b : m) : (b.price > m.price ? b : m), null) : null; });
      all = all.filter(d => d.best);
      all.sort((a, b) => metric === 'lo' ? a.best.price - b.best.price : metric === 'pp' ? pv(b.best) - pv(a.best) : b.best.price - a.best.price);
    }
    /* 순위에 넣지 않은 실제 거래 가운데 이 표의 마지막 줄보다 더 비싼(싼) 것을 평형마다 한 건씩 빠짐없이 —
       전에는 '6개월 1건뿐'이면서 1위보다 비쌀 때만 두 건까지 밝혀, 힐스테이트범어 전용 118.88㎡ 23억 원이 사라지고 같은 단지 84㎡ 18억 3,500만 원이 4위로 나갔음.
       같은 단지가 표에 있어도 그 줄보다 더 비싸면 밝힘. 둘째 쪽(off)부터는 앞쪽에서 이미 밝힌 것을 되풀이하지 않음 */
    const pool = [], page = all.slice(off, off + N);
    if (metric !== 'vol' && !opt.small && f8 && page.length) {
      const shown = new Map(all.map(d => [[d.code, d.dong, d.jibun, d.apt].join('|'), d.best]));
      for (const W of UW.values()) {
        const t = W.D.filter(x => String(x[0]) >= f8 && okT(x)).sort((a, b) => better(a, b) || b[0] - a[0])[0]; if (!t) continue;
        const S = shown.get(W.k); if (S && S.real && better(t, [0, S.area, 0, S.price]) >= 0) continue;
        pool.push(real({ code: W.u[0], dong: W.u[1], apt: W.u[2], jibun: W.u[8] || '', n6: W.n6, why: W.why }, t));
      }
    }
    const prev = off > 0 && all[off - 1] && all[off - 1].best && all[off - 1].best.real ? all[off - 1].best : null, over = overOf({ pool, prev, metric }, page.map(d => d.best || {}), N);
    return { off, opt, pool, prev, total: all.length, deals: f8 ? deals : null, f8, t8, over, rows: page.map(d => Object.assign({ code: d.code, dong: d.dong, apt: d.apt, jibun: d.jibun, cnt12: d.cnt12, hh: d.hh || 0 }, d.best ? { band: d.best.band, area: d.best.area, price: d.best.price, ppy: d.best.ppy, at: d.best.at, n6: d.best.n6, real: d.best.real, date: d.best.date || '', floor: d.best.floor == null ? null : d.best.floor, direct: d.best.direct || 0 } : {})), from, to, n: by.size, skip, metric };
  }

  /** 실제로 보여 주는 줄(rows, 최대 n줄)의 마지막보다 더 비싼(싼) 순위 밖 거래 — 비서 도구는 후보 80곳을 받아 5줄만 보여 주므로, 경계는 늘 '보이는 줄'로 정함.
      앞쪽(prev = 바로 앞 쪽의 마지막 줄)에서 이미 밝힌 것은 되풀이하지 않음 */
  function overOf(R, rows, n) {
    const P = (root.JDJ_TLIST || {}).PY || PY, v = d => (R.metric === 'pp' ? d.price * P / d.area : R.metric === 'lo' ? -d.price : d.price);
    if (!rows || !rows.length || !rows.every(d => d.real)) return [];
    const last = rows.length < n ? -Infinity : v(rows[rows.length - 1]), top = R.prev ? v(R.prev) : Infinity;
    return (R.pool || []).filter(d => v(d) > last && v(d) <= top).sort((a, b) => v(b) - v(a));
  }

  /** 화면 카드({head, asOf, ex2, ex, stack}) — 줄마다 '이름·평형' 위, '값' 아래(휴대폰 좁은 화면에서 넘치지 않게 — 대표 12/12 09:55) */
  function card(R, reg, metric, gu) {
    const lab = { hi: '최근 거래가(총액) 높은 아파트', pp: '전용 3.3㎡당 가격 높은 아파트', lo: '최근 거래가(총액) 낮은 아파트(전용 40㎡ 이상)', vol: '최근 1년 거래가 많은 아파트' }[metric];
    const where = reg.name + (R && R.opt && R.opt.where ? ' ' + R.opt.where : R && R.opt && R.opt.dong ? ' ' + R.opt.dong : '');
    if (!R || !R.rows.length) return { head: `${where} ${lab} — 자료 미확인`, asOf: `${ymKo(R && R.from)}~${ymKo(R && R.to)} 실거래`, ex: '이 기간 공개 실거래 자료에서 조건에 맞는 단지를 찾지 못했어요. 거래가 없다는 뜻은 아니에요.' };
    const rows = R.rows.slice(0, 5);
    const sm = !!(R.opt && R.opt.small);
    const dealT = d => `${dDot(d.date)} 계약${d.floor != null ? ` ${d.floor}층` : ''}${d.direct ? ' 직거래' : ''}`;
    const realTxt = (d, m, small) => { const n = small ? `최근 1년 ${d.cnt12}건` : `최근 6개월 ${d.n6}건`, p = `전용 3.3㎡당 ${won(d.ppy)}`; return m === 'pp' ? `${p} · 거래가 ${won(d.price)} (${dealT(d)}, ${n})` : `${won(d.price)} · ${p} (${dealT(d)}, ${n})`; };
    const allReal = metric !== 'vol' && rows.every(d => d.real), scope = R.opt && (R.opt.dong || R.opt.dongs || R.opt.keys) ? '이 범위' : '이 지역';
    const dealN = R.deals > 0 ? ` ${scope} 같은 기간 전체 신고 거래는 ${R.deals.toLocaleString('ko-KR')}건(${dDot(R.f8)}~${dDot(R.t8)} 계약)이고, 그중 ${R.total.toLocaleString('ko-KR')}개 단지로 순위를 매겼어요.` : '';
    const OW = { few: '최근 6개월 거래가 1건뿐', odd: '보통 값과 차이가 커 신고 오류일 수 있음', etc: '시세를 낼 만큼의 거래가 모자람' }, OV = overOf(R, rows, 5), ovLine = d => `${gu(d.code) ? gu(d.code) + ' ' : ''}${d.dong} ${d.apt} 전용 ${d.area}㎡ ${metric === 'pp' ? `3.3㎡당 ${won(d.ppy)}(거래가 ${won(d.price)}, ` : `${won(d.price)}(`}${dealT(d)})`;
    /* 카드 글은 앞의 8건까지(전부는 notRanked — 비서 도구 결과에 모두) */
    const notRanked = OV.map(d => `${ovLine(d)} — ${OW[d.why]}`), OV8 = OV.slice(0, 8);
    const overT = OV.length ? ` 순위에 넣지 않은 ${metric === 'lo' ? '더 싼' : metric === 'pp' ? '3.3㎡당 값이 더 높은' : '더 비싼'} 실제 거래 ${OV.length}건: ${Object.keys(OW).map(w => { const L = OV8.filter(d => d.why === w); return L.length ? `${L.map(ovLine).join(', ')} — ${OW[w]}` : ''; }).filter(Boolean).join(' / ')}${OV.length > 8 ? ` · 외 ${OV.length - 8}건` : ''}.` : '';
    const o0 = R.off || 0, ex2 = rows.map((d, i) => [`${o0 + i + 1}. ${gu(d.code) ? gu(d.code) + ' ' : ''}${d.dong} ${d.apt}` + (metric === 'vol' ? '' : ` · 전용 ${d.area}㎡`) + (sm ? ` · 등기상 아파트(${d.hh ? d.hh + '세대' : '세대수 확인 중'})` : ''),
      d.real && metric !== 'vol' ? realTxt(d, metric, sm) : sm && metric !== 'vol' ? `약 ${won(d.price)} · 전용 3.3㎡당 ${won(d.ppy)} (${ymKo(d.at)}, 최근 1년 ${d.cnt12}건)` : metric === 'vol' ? `최근 1년 ${d.cnt12}건` : metric === 'pp' ? `전용 3.3㎡당 ${won(d.ppy)} · 약 ${won(d.price)} (${ymKo(d.at)}, 최근 6개월 ${d.n6}건)` : `약 ${won(d.price)} · 전용 3.3㎡당 ${won(d.ppy)} (${ymKo(d.at)}, 최근 6개월 ${d.n6}건)`]);
    const places = rows.map(d => ({ k: 'apt', g: String(d.code), gu: gu(d.code) || '', d: d.dong, j: d.jibun || '', n: d.apt, b: d.band || '', a: d.area || 0 }));   // 이름을 누르면 그 단지로(place-link)
    const basis = { hi: '최근 거래 총액 순', pp: '전용면적 3.3㎡당 가격 순', lo: '최근 거래 총액 낮은 순', vol: '최근 1년 거래 건수 순' }[metric];
    const fl = [R.opt && R.opt.aMin ? `전용 ${Math.round((R.opt.aMin + R.opt.aMax) / 2)}㎡ 안팎(${R.opt.aMin}~${R.opt.aMax}㎡)` : '', R.opt && R.opt.pMax ? `${won(R.opt.pMax)} 이하` : '', R.opt && R.opt.pMin ? `${won(R.opt.pMin)} 이상` : ''].filter(Boolean).join('·');
    if (sm) return { head: `${where} 소규모 아파트(1~2개 동·30세대 이하 추정) ${rows.length}곳`, stack: true, places, asOf: `${ymKo(R.from)}~${ymKo(R.to)} 무렵까지 최근 1년 계약 국토교통부 실거래(집예보 집계)`, ex2,
      ex: '등기상 아파트지만 규모가 작아 고급빌라처럼 거래되는 단지예요. 세대수 자료가 있으면 30세대 이하만, 없으면 최근 1년 거래 4건 이하인 단지를 모았어요(세대수 확인 중). 호가가 아닌 실거래예요.' };
    return { notRanked, head: `${where}${fl ? ' ' + fl : ''} ${lab} ${o0 ? `${o0 + 1}~${o0 + rows.length}위` : rows.length + '곳'}`, stack: true, places, asOf: allReal && R.f8 ? `${dDot(R.f8)}~${dDot(R.t8)} 계약 국토교통부 실거래(집예보 집계)` : metric === 'vol' ? `${ymKo(R.to)}까지 최근 1년 계약 국토교통부 실거래(집예보 집계)` : `${ymKo(R.from)}~${ymKo(R.to)} 계약 국토교통부 실거래(집예보 집계)`,
      ex2, ex: allReal ? `${basis}이에요. 단지마다 ${{ lo: '가장 싸게', hi: '가장 비싸게', pp: '3.3㎡당 가장 비싸게' }[metric]} 팔린 실제 계약 한 건의 금액이에요(최근 6개월 2건 이상 거래된 평형만 · 튀는 거래 제외 · 호가 아닌 실거래).${overT}${dealN}`
        : metric === 'vol' ? `${basis}. 단지 안 모든 평형 거래 건수를 합쳤어요. 거래가 많다고 값이 오른다는 뜻은 아니에요.`
        /* 대표 12/12 실제 화면 시험(대전 카드 '설명이 길어 읽기 어렵다') — 두 문장으로 */
        /* 총액 순 카드에 '전용 3.3㎡당' 설명이 섞여 기준이 헷갈린다는 채점(12/12 실제 화면 시험 48958404195 대구·부산) — 기준마다 그 기준 말만 */
        : metric === 'pp' ? `${basis}이에요. 단지마다 3.3㎡당 값이 가장 높은 평형의 최근 거래 중간값으로 비교했어요(최근 6개월 2건 이상 · 튀는 거래 제외 · 호가 아닌 실거래). 전용면적 기준이라 공급면적 3.3㎡당 가격보다 높게 보여요.`
        : `${basis}이에요. 단지마다 ${metric === 'lo' ? '가장 싼' : '가장 비싼'} 평형의 최근 거래 금액(중간값)으로 비교했어요(최근 6개월 2건 이상 · 튀는 거래 제외 · 호가 아닌 실거래).` };
  }

  /** 순위 카드 바로 뒤 이어 묻기(대표 12/12 09:56 '3.3㎡당 가장 비싼 순으로'가 기본 답으로 빠짐): '3.3㎡당 순으로'·'총액 순'·'싼 순'·'거래 많은 순'·'84㎡만'·'34평만'·
      '수성구만'·'10억 이하만'·'5억 이상'·'더 보여줘' → 앞 순위 조건(prev = {reg, metric, opt})에 바꾼 것만 얹어 돌려줌. 순위 이어 묻기가 아니면 null */
  function follow(t, prev, IX) {
    t = String(t || '').trim(); if (!prev || !prev.reg || t.length > 40) return null;
    const out = { reg: prev.reg, metric: prev.metric, opt: Object.assign({}, prev.opt || {}) }; let hit = 0;
    if (/(평당|평단|3\.3\s*㎡?\s*당|㎡\s*당|단위\s*면적)/.test(t)) { out.metric = 'pp'; hit = 1; }
    else if (/(총액|가격\s*순|금액\s*순|비싼\s*순|높은\s*순)/.test(t)) { out.metric = 'hi'; hit = 1; }
    else if (/(싼\s*순|저렴|낮은\s*순)/.test(t)) { out.metric = 'lo'; hit = 1; }
    else if (/(거래\s*(?:가|량)?\s*많|거래량)/.test(t)) { out.metric = 'vol'; hit = 1; }
    const am = /(\d{2,3})\s*(㎡|제곱|m2|평)/.exec(t);
    if (am && /(만|이상|이하|대|짜리|기준|으로|만요|만\s*보여)/.test(t)) { const v = +am[1], c = am[2] === '평' ? Math.round(v * 3.3058 * 0.76) : v; /* '34평' = 공급 34평 ≈ 전용 85㎡ */ out.opt.aMin = Math.round(c * 0.9); out.opt.aMax = Math.round(c * 1.1); hit = 1; }
    const pm = /(\d+(?:\.\d+)?)\s*억\s*(?:원)?\s*(이하|아래|밑|미만|이상|넘는|초과)/.exec(t);
    if (pm) { const v = Math.round(+pm[1] * 10000); if (/이하|아래|밑|미만/.test(pm[2])) out.opt.pMax = v; else out.opt.pMin = v; hit = 1; }
    if (/(더\s*보여|더\s*알려|다음|그\s*다음|6위|더\s*있)/.test(t)) { out.opt.off = (out.opt.off || 0) + 5; hit = 1; } else if (hit) out.opt.off = 0;
    if (/만\s*(?:요|보여|$|\?)|만\s*볼/.test(t) || /(구|군|시)\s*(?:만|에서|으로)/.test(t)) { const rg = regionOf(t, IX); if (rg && rg.kind === 'sgg' && (!prev.reg.id || rg.id === prev.reg.id || !rg.id)) { out.reg = rg; out.opt.off = 0; hit = 1; } }
    return hit ? out : null;
  }

  /** 순위에 쓸 단지 행(대표 12/25 08:12 '지도 통계가 누락된 것처럼 보유 통계 중 반영 안 된 것 모두 반영' — 지도와 같은 누락):
      예전엔 미래가치 점수 단지 파일(sNN.json, 서울 4,120 평형)만 봐서 시세 목록에 있는 단지 대부분(서울 13,581 평형 — 소규모·거래 드문 단지)이 순위에서 빠졌어요.
      이제 단지 시세 화면(mine/)과 같은 시세 목록 구 파일(price/{구}.json — 첫 9칸이 sNN 과 같은 모양: 월별 3.3㎡당 가격 36칸·월별 거래 수)을 그 지역 구마다 받아 씀.
      L = { gu: 구코드 → Promise<units|null>, sido: 시·도 id → Promise<units> }, small 이면 점수 파일의 세대수(fx.hh)를 같은 단지·평형에 붙임.
      → { units, src: 'price'|'score', n(받은 구 수), miss(못 받은 구 수) } */
  async function unitsFor(rg, IX, L, opt) {
    opt = opt || {};
    const sg = (IX && IX.sgg) || {};
    const codes = rg && rg.kind === 'sgg' ? (rg.codes || []) : rg ? Object.keys(sg).filter(c => sg[c] && (sg[c].sido === rg.name)) : [];
    const sid = rg && rg.id ? rg.id : '';
    if (L && L.gu && codes.length) {
      const got = await Promise.all(codes.map(c => Promise.resolve().then(() => L.gu(c)).then(u => (Array.isArray(u) ? u : null), () => null)));
      const ok = got.filter(Boolean);
      /* 이번 달(신고 중) 계약도 같이 — 기간 끝 날과 가장 비싼 거래가 단지 시세 화면과 같게(화면에서만, 못 받아도 그대로 진행) */
      { const T = TLR(); if (ok.length && T && T.preRecent && (L.rec || typeof window !== 'undefined')) await Promise.all(codes.map(c => Promise.resolve(T.preRecent(c, L.rec || undefined)).catch(() => null))); }
      if (ok.length) {
        let units = [].concat(...ok);
        if (opt.small && L.sido && sid) {   // 소규모(30세대 이하) 판정용 세대수 — 점수 파일에만 있음
          let sc = null; try { sc = await L.sido(sid); } catch (e) { sc = null; }
          const hh = new Map(); (sc || []).forEach(u => { if (u && u[9] && typeof u[9] === 'object' && +u[9].hh > 0) hh.set([u[0], u[1], u[8] || '', u[2]].join('|'), +u[9].hh); });
          units = units.map(u => { const h = hh.get([u[0], u[1], u[8] || '', u[2]].join('|')); if (!h || (u[9] && typeof u[9] === 'object')) return u; const v = u.slice(); v[9] = { hh: h }; return v; });
        }
        return { units, src: 'price', n: ok.length, miss: codes.length - ok.length };
      }
    }
    let units = null; try { units = sid && L && L.sido ? await L.sido(sid) : null; } catch (e) { units = null; }
    return { units, src: 'score', n: 0, miss: 0 };
  }
  /** 순위 근거에 붙일 범위 한 줄(자료 그대로) */
  function scopeLine(U) {
    if (!U) return '';
    if (U.src === 'price') return `시세 목록의 모든 아파트 단지(공개 실거래가 1건이라도 있는 단지 — 단지 시세 화면과 같은 자료)${U.miss ? ` · ${U.miss}개 시·군·구 자료는 받지 못해 빠졌어요` : ''}`;
    return '미래가치 점수 대상 단지 파일 기준(시세 목록 구 파일을 받지 못해 일부 단지만)';
  }

  const API = { dDot, intent, regionOf, rank, overOf, card, dealsOf, cleanName, follow, SUP, unitsFor, scopeLine };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_ARANK = API;
})(typeof window !== 'undefined' ? window : globalThis);
