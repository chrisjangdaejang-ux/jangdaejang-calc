/* 집예보 통계 찾기 색인 — 대표 12/25 13:18 '집예보가 가지고 있는 모든 통계는 검색 가능해야해'.
   하나의 색인을 통계 모음(/stats/ 찾기 칸)·지도 찾기 칸(map/)·첫 화면 찾기 칸(guide.js)·전체 기능 찾기(all/)가 같이 써요.
   - 항목: 통계 모음 목록(assets/stats-catalog.js ITEMS — 숫자 없음) + 지도 '지역 분석' 통계 층(같은 통계의 다른 층 vyl·oyl·crent 포함)
   - 쉬운 별칭(SYN): '대기오염'→미세먼지, '이용객'→승하차, '문 닫은'→폐업, '몇 대 1'→경쟁률 …
   - 지역: 행정안전부 법정동 사전(assets/bjd.json — 시·도·시·군·구·동) 또는 지도 색인(index.json) 이름으로 문장 속 지역을 읽어 그 지역으로 열어요
   - 역: '강남역'처럼 '역'으로 끝나는 말은 역 이름(지하철 승하차)으로, 지역을 못 찾으면 역 이름으로 지역도 찾아요
   - 결과가 없으면 글자가 비슷한 통계를 추천(similar)
   찾는 말은 이 기기 안에서만 쓰고 어디에도 보내지 않아요. 숫자를 만들지 않아요(어느 통계·어느 지역·어느 화면인지만 정함).
   window.JDJ_STATS_IX · node require — 시험 tools/stats-search-test.js */
(function (root) {
  'use strict';
  const clean = s => String(s || '').toLowerCase().normalize('NFC').replace(/[\s·,./()\-~!?'"“”‘’:;]/g, '');
  /* 문장 끝 조사·질문 말 떼기('마포의'·'강남구는'·'미세먼지가') */
  const PART = /(에서는|에서|으로는|으로|에는|에도|에게|까지|부터|이랑|하고|이고|이요|인가요|인가|나요|은요|는요|이에요|예요|의|은|는|이|가|을|를|에|도|로|랑|요)$/;
  /* 통계를 찾을 때 뜻이 없는 말(빼고 찾음) */
  const STOP = new Set(['통계', '지도', '지도로', '지도에서', '현황', '정보', '알려줘', '알려주세요', '보여줘', '보여주세요', '어때', '어때요', '어떄', '얼마나', '얼마', '몇', '요즘', '최근', '지금', '현재', '우리', '우리동네', '동네', '지역', '좀', '데이터', '자료', '수치', '보기', '확인', '조회', '검색', '찾기', '찾아줘', '궁금해', '궁금', '알고싶어', '어떻게', '되나요', '돼', '은요', '기준', '전체', '모든', '관련', '주변', '근처', '쪽', '수준', '변화', '추이', '흐름', '그래프', '지도로', '보는법', '얼마야', '있어', '있나요', '높은', '낮은', '많은', '적은', '곳', '순', '순위로']);
  /* 쉬운 별칭: 왼쪽 말이 들어 있으면 오른쪽 말로도 찾아요(통계 이름·설명·찾기 낱말에 들어 있는 말) */
  const SYN = [
    [['대기오염', '대기질', '공기질', '공기', '먼지', '황사', '초미세', 'pm10', 'pm25', 'pm2.5', '에어코리아', '미세'], '미세먼지'],
    [['승하차', '승차', '하차', '이용객', '승객', '타는사람', '내리는사람', '역이용', '지하철이용', '유동인구', '지하철인구'], '승하차'],
    [['폐업', '문닫은', '문닫', '망한', '폐점', '닫은'], '폐업'], [['개업', '창업', '오픈', '새로연', '문연', '개점'], '개업'],
    [['음식점', '식당', '맛집', '요식업', '외식', '카페', '커피', '술집'], '음식점'], [['가게', '점포', '업종', '상가업소', '가게수', '자영업자'], '가게'],
    [['인허가', '건축허가', '착공', '준공', '사용승인', '신축현장'], '착공'], [['취업자', '일자리', '직장인', '근무자', '고용'], '취업자'],
    [['경쟁률', '몇대일', '몇대1', '대1', '경쟁', '청약률'], '경쟁률'], [['가점', '커트라인', '당첨선', '당첨점수', '청약점수', '컷'], '가점'],
    [['수익률', '임대수익', '월세수익', '수익', '임대료수익', '이율'], '수익률'], [['다가구', '단독주택', '단독', '원룸건물', '다가구주택', '주택임대', '전원주택', '타운하우스', '세컨하우스'], '다가구'],
    [['전세가율', '갭', '깡통', '전세비율', '매매대비전세'], '전세가율'], [['미분양', '안팔린', '악성', '준공후'], '미분양'],
    [['입주물량', '입주예정', '공급량', '공급', '입주', '새아파트', '신축'], '입주'], [['인구', '사람수', '전입', '전출', '이사온', '순이동', '고령', '노인', '젊은'], '인구'],
    [['급여', '연봉', '소득', '월급', '근로소득', '부자'], '급여'], [['빈집', '공가', '빈주택'], '빈집'], [['노후', '오래된', '낡은', '구축', '30년'], '노후'],
    [['1인가구', '1인', '혼자', '세대', '가구', '2인'], '세대'], [['출퇴근', '통근', '출근', '통학', '직주근접'], '출퇴근'],
    [['분양가', '평당분양가', '분양가격', '분양값'], '분양가'], [['공사비', '건축비', '공사비지수', '건설비'], '공사비'], [['산업단지', '산단', '공단', '공장단지'], '산업단지'],
    [['공매', '경매', '온비드', '압류'], '공매'], [['외지인', '원정', '외부인', '타지역'], '외지인'], [['매수자', '산사람', '구매자', '2030', '영끌'], '매수자'],
    [['시장온도', '분위기', '과열', '침체', '온도', '수급'], '시장 온도'], [['전세사고', '전세사기', '보증사고', '사고율', 'hug'], '전세보증'],
    [['공실률', '공실', '빈상가', '빈사무실'], '공실률'], [['임대료', '월임대료', '상가월세'], '임대료'], [['상권', '장사', '자영업'], '상권'],
    [['거래량', '거래건수', '매매건수', '몇건', '거래수', '건수'], '거래량'], [['실거래', '실거래가', '거래내역', '팔린', '거래가'], '실거래'],
    [['집값', '아파트값', '시세', '가격', '3.3㎡당 가격', '값'], '시세'], [['오르나', '내리나', '상승', '하락', '올랐', '떨어'], '흐름'],
    [['부동산원', '지수', '매매지수', '전세지수', '가격지수'], '지수'], [['재개발', '재건축', '정비', '정비구역', '뉴타운'], '재개발'],
    [['교통', '철도', 'gtx', '개발', '호재'], '개발'], [['금리', '이자', '대출금리', '주담대', '코픽스', 'cofix', '기준금리'], '금리'],
    [['공시지가', '공시가격', '개별공시지가', '공시가'], '공시지가'], [['원룸', '투룸', '자취'], '원룸'], [['주간', '지난주', '이번주'], '주간'],
    [['학군', '학교', '학원'], '학교'], [['꼬마빌딩', '통건물', '빌딩'], '꼬마빌딩'], [['분양권', '입주권', '전매', '프리미엄', '웃돈'], '분양권'],
    [['토지', '땅', '임야', '농지', '지목'], '토지'], [['공장', '창고'], '공장'], [['오피스텔', '오피'], '오피스텔'], [['빌라', '연립', '다세대'], '빌라'],
    [['상가', '상업용', '근린'], '상가'],
    [['무주택', '다주택', '유주택', '집없는', '집있는', '주택소유', '자가비율', '2주택', '3주택', '1주택'], '무주택'],
    [['구입부담', '주택구입부담', '내집마련부담', 'khai', 'hai', '상환부담', '소득대비집값'], '구입부담'],
    [['생활인구', '낮인구', '밤인구', '상주인구', '머무는사람', '유동인구', '사람많은'], '생활인구'],
    [['특별공급', '특공', '신혼특공', '생애최초', '다자녀', '노부모', '신생아특공', '기관추천'], '특별공급']
  ];
  /* 통계를 찾는 말(이 말이 있으면 단지 이름보다 통계를 먼저 보여 줘도 되는 말) — '전세'·'아파트' 같은 넓은 말은 넣지 않음 */
  const STAT_WORDS = new Set(['미세먼지', '승하차', '폐업', '개업', '음식점', '경쟁률', '가점', '수익률', '전세가율', '미분양', '입주', '인구', '급여', '빈집', '노후', '세대', '출퇴근', '분양가', '공사비',
    '산업단지', '공매', '외지인', '매수자', '시장 온도', '전세보증', '공실률', '임대료', '상권', '거래량', '지수', '통계', '흐름', '공시지가', '무주택', '구입부담', '생활인구', '특별공급']);
  /* 지도 '지역 분석' 층 중 통계 모음 항목과 이름이 다른 층(같은 통계의 다른 숫자) — 이 말이 있으면 그 층으로 */
  const LAYER_ALT = [{ id: 'vyl', cat: 'lease_villa', w: '수익률' }, { id: 'oyl', cat: 'lease_offi', w: '수익률' }, { id: 'crent', cat: 'commmkt', w: '임대료' }];
  const POPULAR = ['trend', 'vol', 'mapjr', 'cyrate', 'air', 'food', 'lease_house', 'ride'];

  /* ---------- 지역 사전 ---------- */
  /** bjd.json({sd, g, d}) 또는 지도 색인(index.json {sido:[{id,name,short}], sgg:{code:{name, sido}}}) → 지역 사전 */
  function regions(src) {
    const R = { sd: [], g: [], dong: new Map() };
    if (!src) return R;
    if (src.g && src.sd) {
      for (const id of Object.keys(src.sd)) { const a = src.sd[id] || []; R.sd.push({ id, name: a[0], short: a[1] || a[0], al: a.map(clean) }); }
      for (const code of Object.keys(src.g)) {
        const sd = R.sd.find(x => x.id === code.slice(0, 2)); if (!sd) continue;
        R.g.push(gOf(code, src.g[code], sd));
        for (const dn of ((src.d || {})[code] || [])) { const k = clean(dn); if (!R.dong.has(k)) R.dong.set(k, []); R.dong.get(k).push({ code, dong: dn }); }
      }
    } else if (src.sgg && src.sido) {
      for (const s of src.sido) R.sd.push({ id: s.id, name: s.name, short: s.short || s.name, al: [clean(s.name), clean(s.short || '')].filter(Boolean) });
      for (const code of Object.keys(src.sgg)) { const v = src.sgg[code] || {}, sd = R.sd.find(x => x.name === v.sido); if (sd && v.name) R.g.push(gOf(code, v.name, sd)); }
    } else if (Array.isArray(src.sido)) {   // land/index.json {sido:[{n, g:[{c, n}]}]}
      for (const s of src.sido) { const sd = { id: String(((s.g || [])[0] || {}).c || '').slice(0, 2), name: s.n, short: SHORT[s.n] || s.n, al: [clean(s.n), clean(SHORT[s.n] || '')].filter(Boolean) }; R.sd.push(sd); for (const g of s.g || []) R.g.push(gOf(String(g.c), g.n, sd)); }
    }
    /* 시·도 별칭에 '서울시'·'부산시'·'경기도' 꼴도 */
    R.sd.forEach(s => { const sh = clean(s.short); [sh + '시', sh + '도'].forEach(x => { if (s.al.indexOf(x) < 0 && !R.g.some(g => clean(g.last) === x || clean(g.first) === x)) s.al.push(x); }); });   // '제주시'는 시·군·구
    return R;
  }
  const SHORT = { 서울특별시: '서울', 부산광역시: '부산', 대구광역시: '대구', 인천광역시: '인천', 광주광역시: '광주', 대전광역시: '대전', 울산광역시: '울산', 세종특별자치시: '세종', 경기도: '경기', 강원특별자치도: '강원', 충청북도: '충북', 충청남도: '충남', 전북특별자치도: '전북', 전라북도: '전북', 전라남도: '전남', 전남광주통합특별시: '전남광주', 경상북도: '경북', 경상남도: '경남', 제주특별자치도: '제주' };
  function gOf(code, name, sd) {
    const parts = String(name).split(' '), last = parts[parts.length - 1], first = parts[0];
    const base = n => n.length >= 3 && /[구시군]$/.test(n) ? n.slice(0, -1) : '';
    return { code, name, last, first: parts.length > 1 ? first : '', base: base(last), fbase: parts.length > 1 ? base(first) : '', sd };
  }
  const rOf = (g, dong) => ({ code: g.code, gn: g.name, sdn: g.sd.name, sds: g.sd.short, sd: g.sd.id, dong: dong || '', level: 'g' });

  /* ---------- 문장 읽기 ---------- */
  function words(text) {
    return String(text || '').normalize('NFC').split(/[\s,·/]+/).map(w => w.replace(/[?!.~'"“”‘’()]/g, '')).filter(Boolean);
  }
  const strip = w => { const y = String(w).replace(PART, ''); return y.length >= 2 ? y : w; };
  /** 문장 → { region, station, rest:[찾을 낱말] } */
  function parse(text, R) {
    R = R || { sd: [], g: [], dong: new Map() };
    let ws = words(text);
    const out = { region: null, station: '', rest: [] };
    /* 역 이름: '강남역'·'서울역'(앞 글자 2자 이상 — '지역'·'구역'·'전역'은 아님). '역세권'은 역 이름 아님 */
    ws = ws.filter(w => { const m = /^([가-힣A-Za-z0-9]{2,12})역$/.exec(w); if (m && !/(구|지|권|영|전|해|광|무|사)역$/.test(w) && !out.station && !/^(지하철|전철|기차|버스|이용|근처|주변|가까운)$/.test(m[1])) { out.station = m[1]; return false; } return true; });
    if (ws.some(w => /^(지하철|전철)(역)?$/.test(w)) && !out.station) { /* '지하철 강남 승하차' — 역 낱말 없이 */ }
    let sd = null, g = null, dong = '';
    const used = new Set();
    /* 시·도 */
    const cs2 = w => { const a = clean(w), b = clean(strip(w)); return a === b ? [a] : [a, b]; };
    ws.forEach((w, i) => { if (sd) return; const s = R.sd.find(x => cs2(w).some(c => x.al.indexOf(c) >= 0)); if (s) { sd = s; used.add(i); } });
    /* 시·군·구(전체 이름 · 마지막 이름 → 그다음 '수원시'처럼 시 이름 · '마포'처럼 구 뺀 이름) */
    const pick = cs => { if (!cs.length) return null; const inSd = sd ? cs.filter(x => x.sd.id === sd.id) : []; const pool = inSd.length ? inSd : cs; return pool.find(x => x.sd.id === '11') || pool[0]; };
    const exact = c => R.g.filter(x => clean(x.name) === c || clean(x.last) === c);
    let fi = ws.findIndex((w, i) => !used.has(i) && cs2(w).some(c => exact(c).length));   // 정확한 구 이름이 있으면 그 낱말 먼저('수원시 권선구'는 권선구)
    const order = ws.map((w, i) => i); if (fi > 0) { order.splice(fi, 1); order.unshift(fi); }
    order.forEach(i => {
      const w = ws[i];
      if (g || used.has(i)) return; const c = cs2(w).find(c => R.g.some(x => clean(x.name) === c || clean(x.last) === c || (x.first && clean(x.first) === c) || (c.length >= 2 && (x.base === c || x.fbase === c)))) || clean(w);
      let cs = exact(c);
      if (!cs.length) cs = R.g.filter(x => x.first && clean(x.first) === c);
      if (!cs.length && c.length >= 2) cs = R.g.filter(x => x.base === c || (x.fbase && x.fbase === c));
      /* '광주'는 시·도(전남광주) — 앞에 '경기'가 있을 때만 경기 광주시 */
      if (cs.length && sd && sd.al.indexOf(c) >= 0 && !cs.some(x => x.sd.id === sd.id)) cs = [];
      if (cs.length) { const p = pick(cs); if (p && !(sd && p.sd.id !== sd.id && R.sd.some(s => s.al.indexOf(c) >= 0))) { g = p; used.add(i); } }
    });
    /* 동·읍·면(법정동 사전이 있을 때) */
    if (R.dong && R.dong.size) ws.forEach((w, i) => {
      if (used.has(i) || dong) return; const c = clean(strip(w)); if (c.length < 2 || !/[동읍면가리]$/.test(c)) return;
      let cs = R.dong.get(c) || (/\d가$/.test(c) ? null : R.dong.get(c.replace(/\d+동$/, '동')));
      if (!cs || !cs.length) return;
      if (g) cs = cs.filter(x => x.code === g.code).concat(cs.filter(x => x.code !== g.code));
      else if (sd) cs = cs.filter(x => x.code.slice(0, 2) === sd.id).concat(cs.filter(x => x.code.slice(0, 2) !== sd.id));
      const hit = cs.find(x => x.code.slice(0, 2) === '11') && !g && !sd ? cs.find(x => x.code.slice(0, 2) === '11') : cs[0];
      const gg = R.g.find(x => x.code === hit.code); if (!gg || (g && gg.code !== g.code)) return;
      g = gg; dong = hit.dong; used.add(i);
    });
    /* 띄어 쓰지 않은 말('강남구미세먼지')에서 시·군·구 이름 찾기 — 3글자 이상 이름만, 더 긴 이름의 일부(남구 ⊂ 강남구)는 빼기 */
    if (!g) ws.forEach((w, i) => {
      if (g || used.has(i)) return; const c = clean(w); if (c.length < 4) return;
      const cs = R.g.filter(x => { const n = clean(x.last); if (n.length < 3) return false; const at = c.indexOf(n); return at >= 0 && !(at > 0 && R.g.some(y => clean(y.last).length > n.length && c.indexOf(clean(y.last)) >= 0)); });
      if (!cs.length) return; const p = pick(cs.sort((a, b) => clean(b.last).length - clean(a.last).length)); g = p; used.add(i);
      const rest = c.replace(clean(p.last), ''); if (rest) ws.push(rest);
    });
    /* 지역을 못 찾았으면 역 이름으로(강남역 → 강남구) */
    if (!g && !sd && out.station) { const c = clean(out.station); const cs = R.g.filter(x => x.base === c || clean(x.last) === c || clean(x.first) === c); if (cs.length) g = pick(cs); }
    if (!g && sd) { const only = R.g.filter(x => x.sd.id === sd.id); if (only.length === 1) g = only[0]; }   // 세종처럼 시·군·구가 하나뿐인 시·도
    if (g) out.region = rOf(g, dong);
    else if (sd) { const g0 = R.g.find(x => x.sd.id === sd.id); out.region = { code: '', gn: '', sdn: sd.name, sds: sd.short, sd: sd.id, dong: '', level: 'sd', any: g0 ? g0.code : '' }; }
    out.all = ws.filter((w, i) => !used.has(i)).map(clean).join('');
    out.rest = ws.filter((w, i) => !used.has(i)).map(clean).filter(w => w.length >= 2 && !STOP.has(w) && !STOP.has(clean(strip(w))));
    return out;
  }

  /* ---------- 항목 색인 ---------- */
  function build(C) {
    const items = (C && C.ITEMS) || [];
    return items.map((it, n) => {
      const kinds = (it.k || []).length >= 7 ? '' : (it.k || []).map(k => C.kindName ? C.kindName(k) : k).join(' ');
      const tags = String(it.tags || '').split(/\s+/).map(clean).filter(w => w.length >= 2);
      return { it, n, t: clean(it.t), tags, tw: String(it.t).split(/[\s·()·,]+/).map(clean).filter(Boolean), tagStr: tags.join(' '), tagJoin: tags.join(''), topicW: String(C.topicName ? C.topicName(it.tp) : '').split(/[·\s]+/).map(clean), kinds: clean(kinds), topic: clean(C.topicName ? C.topicName(it.tp) : ''), d: clean(it.d), layers: layersOf(it) };
    });
  }
  function layersOf(it) {
    const L = [];
    if (it.ml) L.push(it.ml); if (it.map && L.indexOf(it.map) < 0) L.push(it.map);
    LAYER_ALT.forEach(a => { if (a.cat === it.id) L.push(a.id); });
    return L;
  }
  /** '장야주공단지'·'한산단지역세권'처럼 단지 이름 속 '공단·산단'인가. '공단지역·산단지구·구미산단지원·전주공단지도'(산업단지 이야기)는 아님(12/29 ChatGPT 검증 #965·#973)
      · '…주공단지…'는 전주·청주처럼 '주'로 끝나는 도시 이름이 아니면 늘 주공 단지
      · 그 밖에는 '지' 뒤가 산업단지에 붙는 말(지역·지구·지정·지도·지대·지원)로 끝나거나 통계·현황 같은 말·조사로 이어질 때만 산업단지. '한산단지도'(한산 단지 + 조사 '도')처럼 앞이 한 글자면 지도로 보지 않음 */
  const CITYJU = /(전|광|청|원|양|충|진|경|파|여|영|상|나|제|공|성)주$/, INDTAIL = /^지(?:역|구|정|도|대|원)(?=$|별|내|안|통계|현황|가동|생산|고용|수출|분양|미분양|고시|해제|변경|면적|입주|사업|정책|금|취소|조건|절차|에서|에|으로|로|은|는|이|가|을|를|의|과|와|도)/;
  function aptDanji(w, k) {
    let at = w.indexOf(k), any = false;
    while (at >= 0) {
      const next = w.slice(at + k.length), pre = w.slice(0, at), jugong = k === '공단' && /주$/.test(pre) && !CITYJU.test(pre);
      if (next[0] !== '지' || !(jugong || (at > 0 && (!INDTAIL.test(next) || (pre.length < 2 && /^지[도대원]/.test(next)))))) return false;   // 산업단지로 읽을 자리가 하나라도 있으면 산업단지
      any = true; at = w.indexOf(k, at + 1);
    }
    return any;
  }
  /** 낱말 하나 → 같이 찾을 말 [{w, syn}] */
  function expand(w) {
    const out = [{ w, syn: false }];
    for (const [keys, to] of SYN) {
      /* 12/29 화면 실사용 시험: 지도에서 '장야리 옥천장야주공단지' → '주공단지' 안의 '공단'을 산업단지로 읽어 통계만 나오고 단지가 안 나옴.
         '…공단지'·'…산단지'(주공 단지·○○산 단지)는 산업단지 줄임말이 아님 */
      if (keys.some(k => w === k || (k.length >= 2 && w.indexOf(k) >= 0 && !((k === '공단' || k === '산단') && aptDanji(w, k))) || (w.length >= 2 && k.indexOf(w) === 0 && w.length >= k.length - 1))) { const c = clean(to); if (!out.some(x => x.w === c)) out.push({ w: c, syn: true }); }
    }
    return out;
  }
  function scoreTok(e, w0) {
    const a = scoreOne(e, w0), w1 = clean(strip(w0));
    return w1 !== w0 && w1.length >= 2 ? Math.max(a, scoreOne(e, w1) * 0.95) : a;
  }
  function scoreOne(e, w) {
    let best = 0;
    for (const x of expand(w)) {
      const k = x.w; let s = 0;
      if (x.syn ? e.tw.some(t => t.indexOf(k) === 0) : e.t.indexOf(k) >= 0) s = 6;
      else if (e.tags.some(t => t === k) || (!x.syn && k.length >= 3 && e.tagJoin.indexOf(k) >= 0)) s = 5;
      else if (x.syn ? e.tags.some(t => t.indexOf(k) === 0) : e.tagStr.indexOf(k) >= 0) s = 4;
      else if (e.kinds.indexOf(k) >= 0 || e.topicW.indexOf(k) >= 0) s = 3;
      else if (k.length >= 2 && e.d.indexOf(k) >= 0) s = 2;
      else if (e.tags.some(t => t.length >= 3 && k.indexOf(t) >= 0)) s = 3;   // '미세먼지농도' ⊃ '미세먼지'
      if (x.syn) s = s * 0.7;
      if (s > best) best = s;
    }
    return best;
  }
  /** 낱말이 통계를 찾는 말인가(STAT_WORDS — 별칭 포함) */
  const statWord = w => w === '통계' || expand(w).some(x => STAT_WORDS.has(x.w) || STAT_WORDS.has(x.w.replace(/(.)(온도)$/, '$1 $2')));

  /** 통계 말이 단지 이름 속 글자로만 걸렸나(12/30 화면 실사용 시험: 지도 '울산 현대1차' → '대1'(몇 대 1)을 경쟁률로 읽어 청약 통계만 나오고 단지가 안 나옴.
      전국 단지 이름 3만여 개를 통계 찾기에 넣어 보니 '신세대'(세대)·'부자마을'(부자)·'원정그린빌'(원정)·'대구국가산단디에트르…'(산단) 등 150여 곳이 같은 증상).
      낱말이 통계 말과 똑같지 않고 그 말을 '속에 품기'만 했는데, 떼어 낸 나머지가 통계 말이 아니면 단지·건물 이름일 수 있음 → loose */
  /* 통계 말 옆에 붙어도 통계를 찾는 말로 보는 나머지: 숫자('10대1')·뒤붙이('세대수'·'폐업률'·'인구구성'·'원정투자')·시·도 이름·시군구('강남구공실률')·찾기 군말 */
  const RESTOK = /^(\d+|수|률|율|량|액|비|값|구성|투자|비율|현황|변화|추이|순위|지역|지도|통계|전세|월세|매매|아파트|집값|빌라|오피스텔|상가|서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|[가-힣]{1,4}(?:시|군|구|도))$/;
  const RESTPRE = /^(지역|외지인|전국|평균|중위|월별|연도별|연별|분기별|지역별|시도별|구별|동별|단지별|유형별|최근|올해|작년|서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|아파트|오피스텔|빌라|상가|지하철|주택)/;
  const RESTSUF = /(은|는|이|가|을|를|의|도|별|물량|인원|증가|감소|가동률|동향|현황|추이|변화|순위|비교|분석|높은곳|낮은곳|지도|비율|매입|예정|당첨|화|층)$/;
  const restStat = r => {
    for (let i = 0; i < 6 && r; i++) {
      if (RESTOK.test(r) || STOP.has(r) || statWord(r)) return true;
      const r2 = r.replace(RESTPRE, '').replace(RESTSUF, '');
      if (r2 === r) return false; r = r2;
    }
    return !r;
  };
  function looseTok(w) {
    if (w === '통계' || STAT_WORDS.has(w)) return false;
    let hit = false;
    for (const [keys] of SYN) for (const k of keys) {
      const c = clean(k);
      if (w === c) return false;
      if (c.length >= 2 && w.indexOf(c) >= 0) {
        if ((c === '공단' || c === '산단') && aptDanji(w, c)) continue;   // '주공단지'처럼 단지 이름 속(위 expand 에서 이미 뺌)
        hit = true; const rest = w.split(c).join('');
        if (restStat(rest)) return false;
        const after = w.slice(w.indexOf(c) + c.length);   // '반월공단지역에'·'구미산단지정취소' — 산업단지 뒤에 붙는 말(지역·지정·지원…)은 aptDanji 가 이미 가름
        if ((c === '공단' || c === '산단') && (!after || after[0] === '지')) return false;
      }
    }
    for (const sw of STAT_WORDS) if (sw.length >= 2 && w.indexOf(sw) >= 0) { hit = true; const rest = w.split(sw).join(''); if (restStat(rest)) return false; }
    return hit;
  }

  /* 글자 비슷함(두 글자 묶음 겹침) — 결과가 없을 때 추천 */
  const bi = s => { const a = []; for (let i = 0; i < s.length - 1; i++) a.push(s.slice(i, i + 2)); return a.length ? a : [s]; };
  function sim(a, b) { if (!a || !b) return 0; const A = bi(a), B = bi(b); let n = 0; const used = B.slice(); A.forEach(x => { const k = used.indexOf(x); if (k >= 0) { n++; used.splice(k, 1); } }); return 2 * n / (A.length + B.length); }
  /* 한글 낱자(초성·중성·종성)로 나눠 오타('미세먼즤')도 비슷하게 */
  function jamo(s) { let o = ''; for (const ch of String(s)) { const c = ch.charCodeAt(0) - 0xAC00; if (c >= 0 && c < 11172) o += String.fromCharCode(0x1100 + Math.floor(c / 588), 0x1161 + Math.floor((c % 588) / 28)) + (c % 28 ? String.fromCharCode(0x11A7 + c % 28) : ''); else o += ch; } return o; }

  /**
   * 찾기: text → { region, station, words, hits:[{it, s, cover, layer}], strong, only, similar:[it] }
   *  opt: { C 통계 목록 모듈, R 지역 사전(regions()), E 미리 만든 색인(build()), kind/topic 거르기 }
   *  hits = 가장 많은 낱말이 맞은 항목들(점수 순) · strong = 통계를 찾는 말이 있음 · only = 지역·역·통계 말 말고 다른 말이 없음(단지 이름 찾기보다 통계가 맞음)
   */
  function find(text, opt) {
    opt = opt || {};
    const C = opt.C || root.JDJ_STATS_CAT, E = opt.E || build(C), R = opt.R || null;
    const P = parse(text, R);
    let ws = P.rest.slice();
    /* 낱말을 이어 쓴 말('청약경쟁률')은 별칭이 둘 이상 들어 있으면 나눠 봄 */
    const res = { q: String(text || '').trim(), region: P.region, station: P.station, words: ws, hits: [], strong: false, only: false, similar: [] };
    if (P.station && !ws.length) ws = ['승하차'];
    if (P.station && !ws.some(w => expand(w).some(x => x.w === '승하차')) && ws.length && !ws.some(statWord)) ws.push('승하차');
    if (!ws.length) return res;
    const pool = E.filter(e => (!opt.kind || opt.kind === 'all' || e.it.k.indexOf(opt.kind) >= 0) && (!opt.topic || opt.topic === 'all' || e.it.tp === opt.topic));
    const phrase = P.all || '';
    const scored = pool.map(e => {
      let s = 0, cover = 0; const per = ws.map(w => scoreTok(e, w));
      per.forEach(v => { if (v > 0) { cover++; s += v; } });
      if (cover && phrase.length >= 4 && e.t.indexOf(phrase) >= 0) s += 5;   // 통계 이름을 그대로 적음
      /* 역 이름이 있으면 역 통계를, 지역 단위가 시·도인 말('서울 분양가')은 시·도 통계를 조금 앞으로 */
      if (P.station && e.it.need === 'st') s += 4;
      if (P.region && e.it.v && cover) s += 0.5;   // 지역을 말했으면 그 지역 숫자를 바로 보여 주는 통계를 조금 앞으로
      return { e, s, cover, per };
    }).filter(x => x.cover > 0);
    if (scored.length) {
      const top = Math.max(...scored.map(x => x.cover));
      const keep = scored.filter(x => x.cover === top).sort((a, b) => b.s - a.s || a.e.n - b.e.n);
      res.hits = keep.map(x => ({ it: x.e.it, s: Math.round(x.s * 10) / 10, cover: x.cover, layer: layerFor(x.e, ws) }));
      res.more = scored.filter(x => x.cover < top).sort((a, b) => b.cover - a.cover || b.s - a.s).slice(0, 6).map(x => x.e.it);
    }
    res.strong = !!res.hits.length && ws.some(statWord);
    /* 모든 낱말이 통계 말로 풀렸나(단지 이름일 수 있는 말이 남지 않음) */
    res.only = res.strong && ws.every(w => statWord(w) || (res.hits.length && scoreTok(E.find(e => e.it === res.hits[0].it), w) >= 4));
    /* 통계 말이 모두 이름 속 글자로만 걸렸으면(loose) 통계로 단정하지 않음 — 지도는 단지도 함께 찾고, 첫 화면 Enter 는 통계로 바로 가지 않음 */
    /* 12/30 ChatGPT 독립 QA(#992): loose 로 only 를 끄면 '월별거래량'·'공실률은'·'전국미분양' 같은 정상 통계 말까지 첫 화면 Enter·지도에서 통계 바로 가기를 잃음
       → only 는 예전 그대로 두고, loose 는 '단지 이름일 수도 있음' 표시로만(지도가 단지도 함께 찾되 통계는 늘 보여 줌) */
    res.loose = res.strong && ws.filter(statWord).every(looseTok);
    if (!res.hits.length) res.similar = similar(ws, E, opt.n || 4);
    return res;
  }
  function layerFor(e, ws) {
    if (!e.layers.length) return '';
    const alt = LAYER_ALT.find(a => a.cat === e.it.id && ws.some(w => expand(w).some(x => x.w === clean(a.w))));
    return alt ? alt.id : e.layers[0];
  }
  /** 결과가 없을 때: 글자가 가장 비슷한 통계 n개(없으면 많이 찾는 통계) */
  function similar(ws, E, n) {
    const cand = E.map(e => {
      const keys = [e.t].concat(e.tags);
      let best = 0;
      ws.forEach(w => { const jw = jamo(w); keys.forEach(k => { const v = Math.max(sim(w, k), sim(jw, jamo(k)) * 0.95); if (v > best) best = v; }); });
      return { it: e.it, v: best };
    }).filter(x => x.v >= 0.4).sort((a, b) => b.v - a.v);
    const out = cand.slice(0, n).map(x => x.it);
    if (out.length < 2) POPULAR.forEach(id => { const e = E.find(x => x.it.id === id); if (e && out.length < n && out.indexOf(e.it) < 0) out.push(e.it); });
    return out;
  }

  /* ---------- 여는 주소(사이트 안 경로 — 앞에 사이트 주소를 붙여 씀) ---------- */
  /** 통계 모음에서 그 통계를 연 상태: stats/?s=항목&code=시군구&st=역 */
  function hubHref(it, r, st) {
    const q = new URLSearchParams({ s: it.id });
    if (r && r.code) q.set('code', r.code); else if (r && r.any && it.u === '시·도') q.set('code', r.any); else if (r && r.sd) q.set('sd', r.sd);
    if (st && it.need === 'st') q.set('st', st);
    return 'stats/?' + q;
  }
  /** 가장 바로 여는 곳: 바로 보기(통계 모음) → 지도 층 → 그 화면(지역 넣어) → 통계 모음 카드 */
  function openHref(it, r, st, C, geo, layer) {
    C = C || root.JDJ_STATS_CAT;
    if (it.v) return hubHref(it, r, st);
    if (layer && (it.map || it.ml || LAYER_ALT.some(a => a.cat === it.id))) return mapHref(it, r, geo, layer);
    const h = C && C.hrefOf ? C.hrefOf(it, r && r.code ? r : null, geo) : (it.go || '');
    if (h && h.charAt(0) !== '#') return h;
    return hubHref(it, r, st);
  }
  /** 지도 '지역 분석' 층으로 연 주소 */
  function mapHref(it, r, geo, layer) {
    const ri = layer || layersOf(it)[0]; if (!ri) return '';
    const q = new URLSearchParams({ m: 'reg', ri });
    const g = r && r.code, g0 = g || (r && r.any), c = g0 && geo && geo.sgg && geo.sgg[g0];
    if (g) q.set('rg', g);
    if (Array.isArray(c) && c.length >= 2 && c.slice(0, 2).every(Number.isFinite)) { q.set('lng', c[0]); q.set('lat', c[1]); q.set('z', g ? '12' : '10'); }
    return 'map/?' + q;
  }
  /** 지역 글자('서울 강남구 역삼동') */
  const whereText = (r, st, it) => {
    if (it && it.need === 'st') return st ? st + '역' : '';
    if (!r) return '';
    if (it && it.u === '시·도') return r.sdn || '';
    return r.code ? ((r.gn.indexOf(r.sds) === 0 ? '' : r.sds + ' ') + r.gn + (r.dong ? ' ' + r.dong : '')) : (r.sdn || '');
  };
  /** 찾은 통계를 화면에 그릴 줄들 — [{ it, href, where, how }] (how: 바로 보기·지도·화면) */
  function rows(res, o) {
    o = o || {}; const n = o.n || 4, out = [];
    (res.hits || []).slice(0, n).forEach(h => {
      const href = openHref(h.it, res.region, res.station, o.C, o.geo, h.layer);
      /* 지도 층이 있는데 첫 단추가 지도가 아니면 '지도에서 보기'를 하나 더(코디 12/25 — 미세먼지·지하철 승하차 층) */
      const lay = h.layer || layersOf(h.it)[0] || '', mh0 = lay && !/^map\//.test(href) ? mapHref(h.it, res.region, o.geo, lay) : '';
      const map = mh0 && res.station && h.it.need === 'st' ? mh0 + '&st=' + encodeURIComponent(res.station) : mh0;
      out.push({ it: h.it, href, map, where: whereText(res.region, res.station, h.it), how: /^stats\//.test(href) ? '통계 모음에서 바로 보기' : /^map\//.test(href) ? '지도에서 보기' : '화면 열기', layer: h.layer });
    });
    return out;
  }

  /* ---------- 다른 화면 찾기 칸에 붙이기(첫 화면·전체 기능) — 통계 목록·지역 사전·지도 좌표를 처음 찾을 때만 받아요 ---------- */
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let LP = null;
  function load(base) {
    if (LP) return LP;
    const doc = root.document; if (!doc || typeof fetch !== 'function') return Promise.resolve(null);
    const js = src => new Promise(ok => { if (root.JDJ_STATS_CAT) return ok(); const t = doc.createElement('script'); t.src = base + src; t.onload = ok; t.onerror = ok; doc.head.appendChild(t); });
    const j = u => fetch(base + u).then(r => r.ok ? r.json() : null).catch(() => null);
    LP = Promise.all([js('assets/stats-catalog.js?v=10'), j('assets/bjd.json?v=1'), j('assets/map-geo.json')]).then(([, b, g]) => {
      const C = root.JDJ_STATS_CAT; if (!C) { LP = null; return null; }
      return { C, R: regions(b), E: build(C), geo: g };
    });
    return LP;
  }
  let CSS = false;
  function css() {
    if (CSS || !root.document) return; CSS = true;
    const st = root.document.createElement('style');
    st.textContent = '.jsx{margin:12px 0;padding:14px;border:1px solid #B8DDD0;border-radius:16px;background:#F3FAF7;text-align:left}.jsx-h{margin:0 0 8px;font-size:13.5px;font-weight:800;color:#096F55}'
      + '.jsx-a{display:grid;grid-template-columns:1fr auto;align-items:center;gap:2px 10px;min-height:48px;padding:10px 12px;margin:6px 0 0;border-radius:12px;background:#fff;border:1px solid #E1E8E5;color:#192D32;text-decoration:none;word-break:keep-all}'
      + '.jsx-a b{font-size:15.5px;line-height:1.4}.jsx-a small{grid-column:1;font-size:13px;color:#4A5E63}.jsx-a span{grid-column:2;grid-row:1/3;font-size:20px;color:#087F60}'
      + '.jsx-map{display:inline-flex;align-items:center;min-height:44px;padding:0 12px;font-size:14px;font-weight:800;color:#096F55;text-decoration:none}'
      + '.jsx-more{display:inline-flex;align-items:center;min-height:44px;margin-top:4px;font-size:14px;font-weight:800;color:#096F55;text-decoration:none}';
    root.document.head.appendChild(st);
  }
  /** 찾은 통계 칸 HTML(통계를 찾는 말일 때만 — strong). from: 'home'·'all' */
  function hitsHtml(res, o) {
    o = o || {}; const rs = res && (res.strong || o.any) ? rows(res, o) : []; if (!rs.length) return '';
    css(); const base = o.base || '', g = res.region && res.region.code;
    return `<section class="jsx" aria-label="집예보 통계"><p class="jsx-h">집예보 통계에서 찾았어요</p>${rs.map(r => `<a class="jsx-a" href="${esc(base + r.href)}" data-track="stats_search_${esc(o.from || '')}"><b>${esc(r.it.t)}${r.where ? ' · ' + esc(r.where) : ''}</b><small>${esc(r.how)}</small><span aria-hidden="true">›</span></a>${r.map ? `<a class="jsx-map" href="${esc(base + r.map)}" data-track="stats_search_map_${esc(o.from || '')}">${esc(r.it.t)} 지도에서 보기 ›</a>` : ''}`).join('')}`
      + `<a class="jsx-more" href="${esc(base + 'stats/' + (g ? '?code=' + g : ''))}">통계 모음에서 더 찾기 ›</a></section>`;
  }
  /** 문장 → Promise<{ res, html }> (찾는 말은 이 기기 안에서만) */
  function search(text, base, from, n) {
    return load(base).then(K => { if (!K) return null; const res = find(text, { C: K.C, R: K.R, E: K.E }); return { res, html: hitsHtml(res, { base, from, C: K.C, geo: K.geo, n: n || 3 }) }; }).catch(() => null);
  }

  const API = { load, search, hitsHtml, clean, words, strip, parse, regions, build, expand, find, similar, hubHref, openHref, mapHref, rows, whereText, statWord, layersOf, SYN, STAT_WORDS, LAYER_ALT, POPULAR, STOP };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_STATS_IX = API;
})(typeof window !== 'undefined' ? window : globalThis);
