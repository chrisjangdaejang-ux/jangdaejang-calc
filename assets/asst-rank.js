/* 지역 안 단지 순위 질문(대표 12/12 08:03 휴대폰 P0 — '대구에서 가장 비싼 아파트는?'이 '가장동 삼성래미안1'·증평·전주 후보 되묻기로 간 것).
   '가장·제일·최고·비싼·싼·많이' 같은 말은 단지·동 이름이 아니라 질문 의도. 말한 지역(시·도, 시·군·구) 안에서만, 공개 실거래 자료(시·도 단지 파일 sNN.json)로
   ① 최근 거래 기준 가장 비싼(총액) ② 3.3㎡당 가장 비싼 ③ 가장 싼 ④ 최근 1년 거래가 가장 많은 단지를 기준 기간과 함께 보여 줌. 새 숫자를 지어내지 않고 자료 값 정렬만.
   DOM 없음 — 화면(assets/guide.js)·시험(tools/asst-rank-test.js·tools/asst-understand-test.js) 공용.
   순위 계산은 assets/deal-rank.js(실제 계약·대표 시세). 여기는 질문 뜻·지역 읽기와 단지 목록 받기만.
   window.JDJ_ARANK = { intent, regionOf, follow, unitsFor, SUP, cleanName } */
(function (root) {
  'use strict';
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
    /* 시·군·구 + 읍·면·동(리)을 이어 말한 것은 공식 이름 읽기 한 곳(place-read one)에서 먼저 정함 */
    { const PR = root.JDJ_PLACE || (typeof window === 'undefined' && typeof require === 'function' ? require('./place-read.js') : null), O = PR && PR.one(t), G = O && IX && IX.sgg && IX.sgg[O.code], sd = G && (IX.sido || []).find(s => s.name === G.sido); if (sd && !/^세종/.test(sd.name)) return { kind: 'sgg', id: sd.id, name: `${sd.short} ${G.name}`, codes: [O.code] };
      const W = !O && PR && PR.where ? PR.where(t) : null; if (W && W.amb) { const cands = W.amb.filter(c => IX && IX.sgg && IX.sgg[c]).map(c => ({ code: c, name: `${IX.sgg[c].name}${W.stem.indexOf(c) >= 0 ? '' : ' ' + W.name}`, sido: IX.sgg[c].sido })); if (cands.length > 1) return { kind: 'amb', cands }; } }   // 여러 곳에 있는 동 이름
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


  const TLR = () => root.JDJ_TLIST || (typeof require === 'function' ? (() => { try { return require('./trade-list.js'); } catch (e) { return null; } })() : null);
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
  /** 공개 목록(index.json sgg)에 빠진 시·군·구를 법정동 이름표(bjd.json)로 채움 — 영양군·옹진군은 거래 자료가 있는데 목록에 없어 '도 전체'로 답하거나 합계에서 빠졌음(1/2). 목록에 생기면 목록 값 그대로 */
  function fullIx(IX, BJ) { if (!IX || !IX.sgg || !BJ || !BJ.g || !BJ.sd) return IX; const sgg = Object.assign({}, IX.sgg); let n = 0;
    Object.keys(BJ.g).forEach(c => { if (sgg[c]) return; const al = BJ.sd[String(c).slice(0, 2)] || [], sd = (IX.sido || []).find(x => al.indexOf(x.name) >= 0); if (sd) { sgg[c] = { name: BJ.g[c], sido: sd.name, s: [], c: [] }; n++; } }); return n ? Object.assign({}, IX, { sgg }) : IX; }
  /** 비서 도구가 쓰는 지역 목록: 공개 목록 + 법정동 이름표. 이름표를 못 받으면 공개 목록 그대로(그때는 unknownSgg 가 막음) */
  async function ixOf(E) { const IX = E && (E.ix || (E.ixP ? await E.ixP() : null)); if (!IX) return null; let BJ = (E && E.BJD) || root.JDJ_BJD || null;
    if (!BJ && E && E.bjd) BJ = await Promise.resolve(E.bjd()).catch(() => null); if (!BJ && typeof require === 'function') { try { BJ = require('./bjd.json'); } catch (e) { BJ = null; } } return Object.keys(IX.sgg || {}).length > 200 ? fullIx(IX, BJ) : IX; }   // 전국 목록일 때만 채움(한두 구만 담긴 작은 목록은 그대로)
  /** 되묻기: 시·도는 알지만 말한 시·군·구를 못 찾음 */
  function askSgg(t, rg, IX) { if (!rg || rg.kind !== 'sido') return null; const u = unknownSgg(t, IX); return u ? { ok: false, why: 'need', need: ['region'], value: { said: u, head: `'${u}'을(를) 지역 목록에서 찾지 못했어요` }, ask: { t: `'${u}'을(를) 찾지 못했어요. 시·군·구 이름을 다시 알려 주시겠어요?`, why: `이걸 여쭤보는 이유: ${rg.name} 전체 값을 ${u} 값처럼 보여 드리지 않으려고요` } } : null; }
  /** 말한 지역 글에 시·군·구 이름이 있는데 목록에서 못 찾은 것 — 있으면 그 이름, 없으면 ''. 시·도 전체로 말없이 바꾸지 않으려고 */
  function unknownSgg(t, IX) { const no = new Set(); ((IX && IX.sido) || []).forEach(s => [s.name, s.short].concat(SIDO_ALIAS[s.id] || []).forEach(x => x && no.add(String(x)))); const have = new Set(); Object.values((IX && IX.sgg) || {}).forEach(g => String(g.name || '').split(/\s+/).concat(String(g.name || '').replace(/\s+/g, '')).forEach(x => have.add(x)));
    return String(t || '').split(/[\s,·]+/).find(w => /^[가-힣]{1,6}(시|군|구)$/.test(w) && !no.has(w) && !have.has(w) && !/^(전체|도시|택지지구|지구|신도시|대도시|광역시|특별시|자치구|시군구)$/.test(w)) || ''; }
  const API = { fullIx, ixOf, unknownSgg, askSgg, intent, regionOf, cleanName, follow, SUP, unitsFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_ARANK = API;
})(typeof window !== 'undefined' ? window : globalThis);
