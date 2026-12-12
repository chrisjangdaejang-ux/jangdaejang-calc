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
  const NOTAPT = /(빌라|다세대|연립|오피스텔|상가|건물|토지|땅|단독|다가구|지역|동네|구는|시는|군은)/;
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
  function regionOf(t, IX) {
    t = String(t || '').replace(/(재산세|종부세|종합부동산세|취득세|양도세|양도소득세|증여세|상속세|보유세|세종로)/g, '·');   // '재산세종부세'의 '세종'이 지역으로 걸리지 않게
    const sido = (IX && IX.sido) || [], sgg = (IX && IX.sgg) || {};
    /* 붙여 쓴 문장('10억아파트취득세얼마야서울')은 낱말 경계가 없어 이름이 들어 있기만 하면(2글자 이상) — 띄어 쓴 문장은 낱말 경계로 */
    const glued = !/\s/.test(t.trim()) && t.length >= 5;
    const word = w => glued && w.length >= 2 ? new RegExp(esc(w)) : new RegExp('(^|[^가-힣])' + esc(w) + '(?=$|[^가-힣]|에서|에|의|쪽|권|은|는|이|가|도|요|지역|내|안|전체|통틀어|로|으로|랑|하고|까지|부터)');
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

  const won = v => { v = Math.round(+v || 0); const e = Math.floor(v / 10000), r = v % 10000; return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`; };
  const ymKo = ym => ym ? `${String(ym).slice(0, 4)}년 ${+String(ym).slice(4, 6)}월` : '';

  /** units: 시·도 단지 파일(sNN.json units), months: index.json months. codes 가 있으면 그 구만.
      돌려줌 { rows:[{code, dong, apt, jibun, band, area, price, ppy, at, cnt12}], from, to, n(본 단지 수) } — 최근 6개월 안에 거래가 있는 평형만 */
  function rank(units, months, M, opt) {
    opt = opt || {}; const codes = opt.codes ? new Set(opt.codes) : null, metric = opt.metric || 'hi', N = opt.n || 5;
    const last = months.length - 1, from = months[Math.max(0, last - 5)], to = months[last];
    const by = new Map();
    for (const u of units || []) {
      if (!u || (codes && !codes.has(u[0]))) continue;
      let sm = null; try { sm = M.bandSummary(u, months); } catch (e) { sm = null; }
      if (!sm) continue;
      const k = [u[0], u[1], u[8] || '', u[2]].join('|');
      const cur = by.get(k) || { code: u[0], dong: u[1], apt: u[2], jibun: u[8] || '', cnt12: 0, best: null };
      cur.cnt12 += sm.cnt12 || 0;
      const recent = sm.ppy > 0 && sm.at && sm.at >= from && (sm.cnt12 || 0) >= 1;
      if (recent) {
        const r = { band: sm.band, area: sm.area, price: sm.price, ppy: sm.ppy, at: sm.at, n: sm.cnt12 };
        const better = !cur.best || (metric === 'lo' ? r.price < cur.best.price : metric === 'pp' ? r.ppy > cur.best.ppy : r.price > cur.best.price);
        if (better) cur.best = r;
      }
      by.set(k, cur);
    }
    let all = Array.from(by.values());
    if (metric === 'vol') all = all.filter(d => d.cnt12 > 0).sort((a, b) => b.cnt12 - a.cnt12);
    else { all = all.filter(d => d.best && (metric !== 'lo' || d.best.area >= 40));
      all.sort((a, b) => metric === 'lo' ? a.best.price - b.best.price : metric === 'pp' ? b.best.ppy - a.best.ppy : b.best.price - a.best.price); }
    return { rows: all.slice(0, N).map(d => Object.assign({ code: d.code, dong: d.dong, apt: d.apt, jibun: d.jibun, cnt12: d.cnt12 }, d.best || {})), from, to, n: by.size };
  }

  /** 화면 카드({head, asOf, ex2, ex}) — gu(code) 는 구 이름 */
  function card(R, reg, metric, gu) {
    const lab = { hi: '최근 거래 기준 가장 비싼 아파트', pp: '3.3㎡당 가장 비싼 아파트', lo: '최근 거래 기준 가장 싼 아파트(전용 40㎡ 이상)', vol: '최근 1년 거래가 가장 많은 아파트' }[metric];
    const where = reg.kind === 'sido' ? reg.name : reg.name;
    if (!R || !R.rows.length) return { head: `${where} ${lab} — 자료 미확인`, asOf: `${ymKo(R && R.from)}~${ymKo(R && R.to)} 실거래`, ex: '이 기간 공개 실거래 자료에서 조건에 맞는 단지를 찾지 못했어요. 거래가 없다는 뜻은 아니에요.' };
    const ex2 = R.rows.map((d, i) => [`${i + 1}. ${gu(d.code) ? gu(d.code) + ' ' : ''}${d.dong} ${d.apt}` + (metric === 'vol' ? '' : ` · ${d.band}(전용 ${d.area}㎡)`),
      metric === 'vol' ? `최근 1년 ${d.cnt12}건` : metric === 'pp' ? `3.3㎡당 ${won(d.ppy)} · 약 ${won(d.price)}(${ymKo(d.at)})` : `약 ${won(d.price)} · 3.3㎡당 ${won(d.ppy)}(${ymKo(d.at)})`]);
    return { head: `${where} ${lab} ${R.rows.length}곳`, asOf: metric === 'vol' ? `${ymKo(R.to)}까지 최근 1년 계약 국토교통부 실거래(집예보 집계)` : `${ymKo(R.from)}~${ymKo(R.to)} 계약 국토교통부 실거래(집예보 집계)`,
      ex2, ex: metric === 'vol' ? '단지 안 모든 평형 거래 건수를 합쳤어요. 거래가 많다고 값이 오른다는 뜻은 아니에요.'
        : '평형마다 가장 최근 달 거래의 3.3㎡당 중간값으로 계산한 값이라, 실제 한 건 거래가와 다를 수 있어요. 최근 6개월 안에 거래가 있는 단지만 비교했고, 지금 매물 가격(호가)은 중개사무소에서 확인해야 해요.' };
  }

  const API = { intent, regionOf, rank, card, cleanName, SUP };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_ARANK = API;
})(typeof window !== 'undefined' ? window : globalThis);
