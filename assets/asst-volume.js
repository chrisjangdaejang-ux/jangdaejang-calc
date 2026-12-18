/* 내 비서·길잡이 '거래량' 상담(토지 추가 — 대표 12/14 09:57 '세종시 토지거래' 오답, engine docs/collab/43 — 대표 지시 2026-12-05 17:49 "단독·다가구주택, 분양권·입주권 거래량이 있어야 전문적인 상담이 가능하다")
   "이 동네 분양권 거래 늘었어요?" · "마포구 단독주택 거래량" · "강남 다가구 전월세 거래 많아요?" 같은 문장 → 정해진 순서로 바로 답(비용 0원, 바깥 전송 없음)
     ① 종류(분양권·입주권·둘 다·단독·다가구 매매·전월세) ② 지역(시·군·구 → 없으면 시·도 → 없으면 전국) ③ 동(그 시·군·구 자료에 있는 동 이름) ④ 기간(최근 n개월, 기본 3)
     → assets/volume-core.js query(국토교통부 실거래 신고 건수 그대로): 최근 n개월 vs 1년 전 같은 때 · 동 최근 12개월 · 가운데 거래가 · 최근 거래 · 분양권 많은 단지
   원칙: 거래가 늘고 줄었다는 사실만. 값이 오른다·내린다·사라·팔라는 말 없음. 세금·자격·전매 제한 질문은 가로채지 않음(길잡이 그대로).
   화면 모양: 길잡이 카드(assets/guide.js miniCard — head·ex·nums·ex2·asOf) · 혼합 비서(assets/assistant-hybrid.js html kind 'card') 둘 다 만들어 줌.
   window.JDJ_AVOL / node require — 시험 tools/volume-test.js · 채점 tools/assistant-eval/cases-volume.json */
(function (root) {
  'use strict';
  const VOL = () => root.JDJ_VOL || (typeof require === 'function' ? require('./volume-core.js') : null);
  const flat = s => String(s || '').replace(/\s/g, '');
  const VOLW = /(거래|팔렸|팔리|건수|몇\s*건|활발|뜸|늘었|늘어|줄었|줄어|많아|많이|많나|적어|적나|분위기|동향|움직임|추이|매매량|손바뀜)/;
  /* 세금·자격·전매 제한·대출·청약 신청 같은 고민은 길잡이 몫 */
  const NOT = /(토지\s*거래\s*허가|허가\s*구역|개발\s*행위|형질\s*변경|지목\s*변경|공시\s*지가|양도세|취득세|종부세|재산세|세금|비과세|자격|가점|당첨|대출|청약\s*(넣|신청|해도)|조합원|분담금|감정\s*평가|이주비|다물권|명의|전매\s*(제한|가능|금지|풀|돼|되나|할\s*수)|언제부터\s*팔|증여|상속|계약서|등기|사기)/;
  /** 거래량 질문인지 → 종류 이름 또는 '' */
  // 매매 거래 지도를 묻는 경우에만 연결한다. 통계·세금·임대·수익률은 기존 경로 유지.
  const MAP_TYPE = /공장용지|창고용지|지식산업센터|물류센터|아파트형공장|단독주택|다가구|분양권|입주권|아파트|오피스텔|다세대|연립|빌라|점포|상가|사무실|통건물|사옥|꼬마빌딩|빌딩|공장|창고|토지|임야|농지|나대지/;
  function listing(text) {
    const t = flat(text);
    return MAP_TYPE.test(t) && /지도(?!읍)|거래내역|매매내역|실거래목록/.test(t) &&
      !NOT.test(text) && !STRICT.test(t.replace(/거래된/g,'')) &&
      !/임대|전세|월세|공실|수익|보증금|취소|해제|평균|시세|건축|용도지역|신고|계산|전매|학교|학군|지하철|버스|근처|위험|경매|공매/.test(t) &&
      /거래|팔렸|매매/.test(t);
  }
  // 다음 한 질문에서 지역만 변경한 경우. 임의의 문장, 다른 상담, 새 유형이면 이전 조건 만료.
  function nextMap(seed, text, H) {
    if (!seed || !H || !H.DICT) return '';
    const name = flat(text).replace(/^(?:그럼|그러면|이번엔|같은조건으로|아니)+/,'')
      .replace(/[?!.~]+$/,'').replace(/(?:으로|로)?(?:바꿔줘|보여줘|해줘|변경해줘)$/,'').replace(/(?:은|는|도|요|으로|로)$/,'');
    const r = H.region(text);
    if (r.amb.length || H.gusOf({region:r}).length !== 1) return '';
    const item = r.dongs[0] || r.gus[0], g = H.DICT.g[item.code];
    if (!g || ![item.name,g.name+item.name,g.name,g.last].some(x=>x && ['',g.short,g.sido,g.city].some(y=>flat((y||'')+x)===name))) return '';
    return text+' '+seed;
  }
  function seedOf(text) {
    const m=flat(text).match(MAP_TYPE);
    if (!m || !listing(text)) return '';
    const price = text.match(/\d[\d,.]*\s*(?:억|만원)(?:\s*이하)?/);
    return m[0]+' 매매 실거래 지도'+(price?' '+price[0]:'');
  }
  function mapKind(text) {
    const t = flat(text);
    if (listing(text)) {
      const type = t.match(MAP_TYPE)[0];
      if (/^(아파트|단독주택|다가구|분양권|입주권)$/.test(type)) return type==='아파트'?'apt':type;
      if (type==='오피스텔') return 'offi';
      if (/빌라|다세대|연립/.test(type)) return 'villa';
      if (/용지|토지|임야|농지|나대지/.test(type)) return 'land';
      if (/공장|창고|센터/.test(type)) return 'factory';
      if (/사옥|빌딩|건물/.test(type)) return 'building';
      return 'shop';
    }
    if (!NOT.test(text) && !STRICT.test(text) && /지도|거래내역/.test(t) && !/임대|월세|전세|아파트|취소|해제|분양권|입주권/.test(t)) {
      if (/오피스텔/.test(t)) return 'offi';
      if (/빌라|다세대|연립/.test(t)) return 'villa';
    }
    if (NOT.test(text) || STRICT.test(text) || /아파트(?!형공장)|오피스텔|빌라|분양권|입주권|주택|보증금|임대|전세|월세|수익|수익률|공실|전매|취소|해제|신고기한|신고방법|평균|계산|건축|용도지역|가능한가/.test(t)) return '';
    if (!/지도|거래내역|매매거래알려|실거래목록|매매내역|(?:매매|농지|토지|임야|창고|공장)\d+(?:억|만원)이하|(?:매매|억|만원).*(?:찾아|보여|검색)/.test(t)) return '';
    if (/공장용지|창고용지|토지|농지|임야|나대지/.test(t)) return 'land';
    if (/창고|공장|지식산업센터|물류센터/.test(t)) return 'factory';
    if (/통건물|빌딩|사옥|상업용건물|수익형건물/.test(t)) return 'building';
    if (/상가|점포|사무실/.test(t)) return 'shop';
    return '';
  }
  function mapResult(text, kind, H, landOn) {
    const reg = H && H.region(text);
    const codes = reg ? H.gusOf({ region: reg }) : [];
    const name = { apt:'아파트', offi:'오피스텔', villa:'빌라·다세대', shop:'상가·사무실', building:'통건물', factory:'공장·창고 등', land:'토지' }[kind] || kind;
    if (!reg || reg.amb.length || codes.length !== 1) {
      return { kind, ask:{ key:'region', t: name + ' 거래를 어느 시·군·구에서 볼까요?', why:'같은 지명이 있는 곳은 시·도와 구 이름을 함께 알려 주세요.' } };
    }
    const g = codes[0], place = H.DICT.g[g];
    const label = place.sido === place.name ? place.name : place.short + ' ' + place.name;
    if (kind==='apt') return {kind,card:{head:label+' 아파트 매매',ex:'해당 지역의 아파트 매매 조건으로 지도를 열어요.'},links:[{t:'아파트 지도',href:H.mapUrl(H.parse(text+' 아파트 매매').Q)}]};
    if (/^(단독주택|다가구|분양권|입주권)$/.test(kind)) return {kind,card:{head:label+' '+name+' 매매',ex:'개별 거래 위치와 가격 조건은 확인할 수 없어요. 지역 거래량과 국토교통부 실거래 자료를 확인해 주세요.'},links:[{t:'지역 거래량',href:'temp/?g='+g},{t:'국토교통부 실거래가',href:'https://rt.molit.go.kr/',ext:1}]};
    if (kind === 'offi' || kind === 'villa') return {kind, card:{head:label+' '+name+' 매매', ex:'건물별 지도 대신 해당 지역의 매물 가격 확인을 열어요. 건물 이름이나 동을 입력해 주세요.'}, links:[{t:name+' 직접 검색',href:'check/?t='+kind+'&g='+g}]};
    if (kind === 'land' && !landOn) return { kind, card:{head:label + ' 토지 매매', ex:'토지 지도는 아직 준비 중이에요. 매물 가격 확인에서 읍·면·동과 지목을 선택해 주세요.'}, links:[{t:'토지 매물 가격 확인',href:'check/?t=land&g='+g}] };
    const q = new URLSearchParams({k:kind === 'land' ? 'land' : 'bld',g});
    if (kind === 'factory') q.set('us','f');
    if (kind === 'shop' || kind === 'building') q.set('ty',kind === 'shop' ? 'c' : 'g');
    const money = /\d\s*(?:억|만|원)/.test(text);
    return { kind, card:{head:label + ' ' + name + ' 매매 실거래', ex:'시·군·구 중심으로 열려요. 지도에서 위치를 확대해 계약일과 거래 금액을 확인하세요.' +
      (money ? ' 요청하신 금액은 자동 적용되지 않아요. 지도에서 가격 범위를 선택해 주세요.' : '')},
      links:[{t:name+' 실거래 지도 열기',href:'map/?'+q.toString()}] };
  }
  function detect(text) {
    const t = String(text || '').trim(), V = VOL(); if (!V || t.length < 4 || t.length > 300) return '';
    const mk = mapKind(t); if (mk) return mk;
    const k = V.kindOf(t); if (!k) return '';
    if (NOT.test(t)) return '';
    if (/^(bunyang|ipju|presale)$/.test(k) && /매매/.test(t) && /찾아|보여|검색/.test(t)) return k;
    if (/(값|가격|시세|얼마)/.test(t) && !/(거래|건수|몇\s*건|팔렸|팔리|매매량|손바뀜)/.test(t)) return '';   // '땅값 많이 올랐어?'는 값 질문 — 거래량으로 가로채지 않음
    /* 아파트·빌라·오피스텔·상가·건물·공장(engine #358 새 종류)은 '거래량·몇 건·거래가 늘었나'처럼 건수를 묻는 말이 분명할 때만
       — 실거래가·시세·계약 취소 같은 다른 질문을 거래량으로 가로채지 않음(asst-mass 3,986문항·#143 회귀) */
    if (NEWK.test(k) && !STRICT.test(t)) return '';
    return VOLW.test(t) ? k : '';
  }
  const NEWK = /^(apt|villa|off|shop|building|factory)$/;
  const STRICT = /(거래\s*량|거래\s*건수|매매\s*건수|몇\s*건|매매량|손바뀜|거래(?:가|는|이|도)?\s*(?:많|적|늘|줄|활발|뜸|없|있)|많이\s*(?:거래|팔)|거래\s*(?:동향|추이|분위기)|거래\s*(?:돼|되|됐|된))/;
  /** 문장 속 기간(개월) — 없으면 3 */
  function monthsOf(text) {
    const f = flat(text);
    const m = /(\d{1,2})개월/.exec(f); if (m && +m[1] >= 1 && +m[1] <= 12) return +m[1];
    if (/(1년|일년|한해|작년대비|올해)/.test(f)) return 12;
    if (/(반년|6달|여섯달)/.test(f)) return 6;
    return 3;
  }
  /** 답 만들기. E: { G(guide-core), VOL?, ctx:{sgg, sido} } → { kind, r(query 결과), card, hy, links } | null */
  async function answer(text, E) {
    const V = (E && E.VOL) || VOL(), kind = detect(text); if (!V || !kind) return null;
    if (mapKind(text)) return mapResult(text, kind, (E && E.HQ) || root.JDJ_HQ, !!(root.JDJ_SITE && root.JDJ_SITE.LAND_ENABLED));
    const ctx = (E && E.ctx) || { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] };
    const G = E && E.G, ex = G && G.extract ? G.extract(text, ctx) : null;
    let code = ex && ex.region && ex.region.code ? ex.region.code : '';
    // 앞에서 광역 시도까지만 읽은 경우에도 명시된 한 시군구를 우선한다.
    const H = (E && E.HQ) || root.JDJ_HQ;
    if (H && H.DICT && /^(bunyang|ipju|presale|house|house_rent)$/.test(kind)) {
      const region = H.region(text), gs = H.gusOf({region});
      if (!region.amb.length && gs.length === 1) code = gs[0];
    }
    if (!code) { const s = V.sidOf(text); if (s) code = s; }
    /* 지역을 못 찾았는데 '○○동'·'이 동네'처럼 특정 동네를 가리키면 전국 숫자 대신 되묻기(같은 동 이름이 여러 지역에 있어서) */
    if (!code) {
      const f = flat(text), dw = /([가-힣]{1,5}\d?동)(?!네)/.exec(String(text || '').replace(/(이동|동네|동향|동안|움직|변동|자동)/g, ' '));
      if (dw || /(이|우리|저|그|요|여기)동네|여기|이지역|우리지역|이근처|우리구/.test(f)) {
        const w = dw ? dw[1] : '';
        return { kind, ask: { key: 'region', t: w ? `‘${w}’이 어느 구·시에 있는 동인가요? ‘강남구 ${w}’처럼 함께 적어 주세요.` : '어느 동네가 궁금하세요? ‘마포구’, ‘성북구 장위동’처럼 구·동 이름을 적어 주세요.',
          why: '이걸 여쭤보는 이유: 같은 동 이름이 여러 지역에 있고 동네마다 거래 숫자가 크게 달라서, 맞는 지역을 알아야 정확한 숫자를 보여 드려요' }, card: null, links: [] };
      }
    }
    let dong = '';
    // 세종처럼 시·도 코드로 찾았어도 하위 파일이 하나면 그 파일에서 읍면동을 찾는다.
    const unavailable = r => ({ kind, r, card: { head: '거래량 자료를 아직 불러오지 못했어요', ex: '잠시 뒤 다시 물어봐 주세요. 국토교통부 실거래 신고 자료로 매일 새로 세요.', nums: [] }, links: [], hy: null });
    let fileCode = code;
    if (kind === 'land' && /^s\d\d$/.test(code)) {
      const index = await V.load('land', 'index');
      if (!index) return unavailable({ ok: false, why: 'nodata' });
      const sd = Array.isArray(index.sido) && index.sido.find(x => x.n === V.SIDO[+code.slice(1)]);
      if (sd && sd.g && sd.g.length === 1) fileCode = sd.g[0].c;
    }
    if (/^\d{5}$/.test(fileCode)) {
      const F = await V.load(V.KINDS[kind].f, fileCode);
      if (!F && kind === 'land') return unavailable({ ok: false, why: 'nodata' });
      dong = F ? V.dongIn(text, F) : '';
    }
    const n = monthsOf(text);
    const r = await V.query({ kind, code: code || 'kr', dong, months: n, jimok: kind === 'land' && V.jimokOf ? V.jimokOf(text) : '', region: kind === 'land' && !code ? ((/([가-힣]{2,5}(?:시|군))(?![가-힣])/.exec(String(text || '')) || [])[1] || '') : '' });   // 토지: 구가 있는 시('수원시')는 토지 목록 이름으로
    if (r && !r.ok && r.why === 'need' && r.ask) return { kind, ask: Object.assign({ key: 'region' }, r.ask), card: null, links: [] };   // 토지는 전국 합계가 없어 지역을 되물음
    if (!r || !r.ok) return unavailable(r);
    const v = r.value, W = V.won, N = V.n0;
    // 지목별 연간 합계와 읍면동별 월간 합계는 서로 교차 집계할 수 없다.
    const scoped = kind === 'land' && (dong || v.jimok);
    const where = `${v.area}${v.dong ? ' ' + v.dong : ''}`;
    let head = `${where} ${v.kindKo} 거래량`, say, nums;
    let asOf = r.asOf, assume = r.assume;
    if (scoped) {
      const place = dong ? `${v.area} ${dong}` : v.area;
      const subject = `${place} ${v.jimokKo || v.kindKo}`;
      head = `${subject} 거래량`;
      nums = [];
      assume = [];
      asOf = '요청 범위의 집계 미확인';
      if (v.jimok) {
        const ys = dong ? (v.dong === dong && v.dongYears) : v.years, y = ys && ys[ys.length - 1];
        if (y) {
          const period = y.part ? `${y.y}년 1~${y.part}월` : `${y.y}년`;
          say = `${subject} 거래는 월별로 확인할 수 없어요. 연도별 자료(지분 거래를 뺀 일반 거래)에서 가장 최근 집계는 ${period} ${N(y.n)}건이에요.`;
          const p = ys.length > 1 && ys[ys.length - 2];
          if (p && !p.head) say += ` ${p.y}년 한 해는 ${N(p.n)}건이었어요` + (y.part ? '(기간이 달라 바로 비교할 수는 없어요).' : '.');
          nums.push({ k: period, v: `${N(y.n)}건` });
          asOf = period + ' 계약 기준';
          if (y.part) {
            say += ' 마지막 달은 신고가 진행 중이라 건수가 달라질 수 있어요.';
            assume.push('마지막 달은 신고 중이에요');
          }
        } else {
          say = `${subject} 거래 건수는 현재 자료로 확인할 수 없어요. ` +
            (dong ? `${dong}의 전체 토지 거래량이나 ${v.area} 전체의 지목별 연간 자료를 조회해 보세요.` : '지목을 구분하지 않은 전체 토지 거래량은 조회할 수 있어요.');
        }
      } else if (v.dongSum && v.dongSum.dong === dong) {
        const d = v.dongSum, period = V.span(d.from, d.to);
        say = `${subject} 거래는 ${period} ${N(d.now)}건이에요. 1년 전 같은 기간에는 ${N(d.yago)}건이었어요.`;
        nums = [{ k: period, v: `${N(d.now)}건` }, { k: '1년 전 같은 기간', v: `${N(d.yago)}건` }];
        asOf = r.asOf;
        assume = ['거래 건수만으로 가격의 방향을 알 수 없어요'];
      } else {
        say = `${subject} 거래는 비교 기간의 건수를 확인할 수 없어요.`;
      }
    } else {
      nums = [{ k: `${v.dong ? v.area + ' ' : ''}최근 ${v.months}개월(${V.span(v.from, v.to)})`, v: `${N(v.now)}건` }].concat(v.yago == null ? [] : [{ k: '1년 전 같은 때', v: `${N(v.yago)}건` }]);   // 1년 전 자료가 없는 종류·지역(공장·빌라 일부)은 '0건'으로 보이지 않게 칸을 뺌(engine #358)
      if (v.dongSum) nums.push({ k: `${v.dong} 최근 12개월`, v: `${N(v.dongSum.now)}건`, s: `그 전 12개월 ${N(v.dongSum.yago)}건` });
      if (v.med && v.med.v) nums.push({ k: `가운데 거래가(${V.ymKo(v.med.ym)})`, v: W(v.med.v), s: kind === 'house' ? '집 크기 섞임' : '평형 섞임' });
      else if (kind !== 'land' && v.prev != null) nums.push({ k: `그 앞 ${v.months}개월`, v: `${N(v.prev)}건` });
      if (kind === 'land' && v.share) nums.push({ k: '그중 지분 거래', v: `${N(v.share.now)}건`, s: `땅 일부만 사고판 것 · 1년 전 ${N(v.share.yago)}건` });
      if (kind === 'land' && v.prices && v.prices[0]) nums.push({ k: `${v.prices[0].jimok} ㎡당 가운데 거래가`, v: `${N(v.prices[0].med)}원`, s: `최근 3년 일반 거래 ${N(v.prices[0].n)}건` });
      say = `${v.area} ${v.kindKo} 거래는 ${V.span(v.from, v.to)} 계약 ${N(v.now)}건으로, ${v.say}.`
        + (kind === 'land' && v.share && v.share.now ? ` 그중 땅 일부만 사고판 지분 거래가 ${N(v.share.now)}건이에요.` : '')
        + (v.dongSum && kind !== 'land' ? ` ${v.dong}만 보면 최근 12개월 ${N(v.dongSum.now)}건(그 전 12개월 ${N(v.dongSum.yago)}건)이에요.` : '')
        + (v.few ? ' 거래가 적어 한두 건으로도 비율이 크게 바뀌어요.' : '')
        + ' 거래가 늘거나 줄었다는 사실이지, 값이 오르거나 내린다는 뜻은 아니에요.'
        + (code ? '' : ' 구·동 이름을 함께 적어 주시면 그 동네 숫자로 보여 드려요.');
    }
    const ex2 = v.top && v.top.length ? v.top.map(x => [`${x.apt}(${x.dong})`, `최근 12개월 분양권 ${N(x.b12)}건 · 입주권 ${N(x.i12)}건`])
      : (v.recent || []).map(x => [`${String(x.date).slice(0, 4)}.${String(x.date).slice(4, 6)}.${String(x.date).slice(6, 8)} ${x.dong}${x.apt ? ' ' + x.apt : x.type ? ' ' + x.type : ''}`, x.dep != null ? `보증금 ${W(x.dep)}${x.rent ? ` · 월세 ${N(x.rent)}만 원` : ''}` : `${W(x.amt)}${x.kind ? ` · ${x.kind}` : ''}`]);
    const links = [];
    const T = root.JDJ_TEMP;
    links.push({ t: `${v.area === '전국' ? '전국' : v.area} 시장 온도 보기`, href: T && T.pageUrl ? T.pageUrl(code || 'kr') : 'temp/' + (code ? '?g=' + encodeURIComponent(code) : '') });
    if (kind === 'ipju' || kind === 'presale') links.push({ t: '재개발 구역 보기', href: 'redev/' });
    if (kind === 'house' || kind === 'house_rent') links.push({ t: '빌라·주택 보기', href: 'villa/' });
    if (kind === 'land') links.push({ t: '땅 위험 신호 체크', href: 'land/' + (/^\d{5}$/.test(v.sgg || '') ? '?c=' + v.sgg : '') });
    links.push({ t: '국토교통부 실거래가 공개시스템', href: V.SRC.url, ext: 1 });
    if (/^(bunyang|ipju|presale|house|house_rent)$/.test(kind) && /지도|거래\s*내역|찾아|보여|검색/.test(text)) {
      say = '개별 매물과 거래 위치는 이 화면에서 확인할 수 없어요. 가격별로 거르지 않은 거래량이에요. ' + say;
    }
    const card = { head, ex: say, nums: nums.slice(0, 4), ex2: ex2.slice(0, 3), asOf: '국토교통부 실거래 신고 기준 · ' + asOf };
    const hy = { kind: 'card', tag: '거래량', head: card.head, nums: nums.slice(0, 4).map(x => ({ k: x.k, v: x.v, s: x.s })), asOf: [asOf], assume, src: r.src };
    return { kind, r, card, hy, say, links, code: code || 'kr' };
  }
  /** 되물은 뒤 이어지는 답(지역만 적음)을 앞 질문과 합치기: '강남구' + '논현동 단독주택 거래 늘었나요?' */
  function follow(prevQ, text) {
    const t = String(text || '').trim(), old = String(prevQ || '').trim();
    const H = root.JDJ_HQ, kind = mapKind(old);
    // 예: 화성시의 구를 묻던 중 '같은 조건으로 아산도' → 두 지역을 섞지 않는다.
    if (kind && H && H.DICT && !mapKind(t)) {
      const region = H.region(t);
      if (region.amb.length === 0 && H.gusOf({region}).length === 1) {
        const type = { shop:'상가', building:'통건물', factory:'공장', land:'토지', villa:'빌라', offi:'오피스텔' }[kind];
        const price = old.match(/\d[\d,.]*\s*(?:억|만원)(?:\s*이하)?/);
        return [t,type,'매매 지도',price ? price[0] : ''].join(' ').trim();
      }
    }
    return (t+' '+old).trim();
  }
  /** 혼합 비서 경로(assistant-hybrid handle 맨 앞): 거래량 질문이면 { msgs, hst, trace } */
  async function maybe(text, hst, E) {
    if (!detect(text)) return null;
    const A = await answer(text, E); if (!A) return null;
    if (A.ask) return { msgs: [{ who: 'bot', hy: { kind: 'ask', t: A.ask.t, why: A.ask.why } }], hst: null, trace: { local: 'volume', kind: A.kind, ask: 'region' } };
    const msgs = [{ who: 'bot', hy: { kind: 'lead', t: A.say || A.card.ex } }];
    if (A.hy) msgs.push({ who: 'bot', hy: A.hy });
    msgs.push({ who: 'bot', hy: { kind: 'next', head: '더 볼 곳', links: A.links.filter(l => !l.ext).map(l => ({ t: l.t, href: l.href })) } });
    return { msgs, hst: null, trace: { local: 'volume', kind: A.kind, tools: ['trade_volume'] } };
  }
  const API = { listing, nextMap, seedOf, mapKind, detect, answer, maybe, follow, monthsOf, NOT, VOLW };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_AVOL = API;
})(typeof window !== 'undefined' ? window : globalThis);
