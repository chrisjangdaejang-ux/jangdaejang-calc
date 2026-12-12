/* 집예보 내 비서 — 부동산 종류 지키기(engine #239 P0, 대표 12/11 19:38 휴대폰 '청담동 명품거리 건물 최근에 거래된건 알려줘' → '디팰리스로 알아들었어요' 아파트 카드).
   한 군데 문장 땜질이 아니라 공통 규칙:
   ① kindOf(t): 사용자가 분명히 말한 부동산 종류(통건물·상가/사무실·오피스텔·빌라·단독/다가구·토지·공장/창고·아파트)
   ② mismatch(t, 이름): 말한 종류가 아파트가 아닌데 찾은 대상이 아파트 단지면 true — 단지 카드·비슷한 단지 대체·되묻기 단추 모두 이 검사로 막는다
   ③ commAnswer(t, E, today): 상가·건물 거래 질문은 공개 comm/{구}.json(국토교통부 상업업무용 매매 실거래 — 엔진 scripts/commercial.py, 해제 신고 제외)에서
      지역(구·동)·기간(기본 최근 6개월, 없으면 1년)·종류(통건물/구분상가·사무실)를 맞춰 실제 거래 목록으로 답한다. 확인 못 한 범위(○○거리 등)는 숨기지 않고 밝힌다.
   ④ elsewhere(t): 아직 대화로 목록을 못 내는 종류(토지·오피스텔·빌라 등)는 아파트로 바꿔 답하지 않고 그 종류 화면으로.
   비용 0원(바깥 AI 안 부름). 쓰는 곳: assets/guide.js(내 비서·고민 해결 대화). 시험: tools/asst-kind-239-test.js */
(function (root) {
  'use strict';
  const KINDS = {
    g: { label: '건물(통건물)', words: /(꼬마\s*빌딩|빌딩|통건물|사옥|건물)/ },
    c: { label: '상가·사무실', words: /(상가|점포|사무실|근린\s*생활|근생|지식산업센터)/ },
    off: { label: '오피스텔', words: /오피스텔/ },
    villa: { label: '빌라(연립·다세대)', words: /(빌라|다세대|연립)/ },
    house: { label: '단독·다가구 주택', words: /(단독\s*주택|단독|다가구|전원주택)/ },
    land: { label: '토지', words: /(토지|땅|임야|농지|나대지|대지\s*\d|필지)/ },
    fac: { label: '공장·창고', words: /(공장|창고|물류센터)/ }
  };
  const APT = /(아파트|주상복합|분양권|입주권)/;
  const clean = t => String(t || '').replace(/무주택\S*/g, '').replace(/(아파트|단지)\s*(상가|내\s*상가)/g, '$1상가');
  /** 말한 종류 — { k, ks:[…], label } 또는 null. 아파트를 분명히 말하면 k='apt'. 상가와 건물을 함께 말하면(상가건물) k='cg' */
  function kindOf(t) {
    const s = clean(t);
    if (APT.test(s)) return { k: 'apt', ks: ['apt'], label: '아파트' };
    const ks = Object.keys(KINDS).filter(k => KINDS[k].words.test(s));
    if (!ks.length) return null;
    if (ks.indexOf('g') >= 0 && ks.indexOf('c') >= 0) return { k: 'cg', ks: ['g', 'c'], label: '상가·건물' };
    const k = ks[0];
    return { k, ks: [k], label: KINDS[k].label };
  }
  /** 아파트 단지 이름(name)으로 답하면 안 되는지 — 말한 종류가 아파트가 아니고, 단지 이름에도 그 종류 말이 없을 때 */
  function mismatch(t, name) {
    const K = kindOf(t);
    if (!K || K.k === 'apt') return false;
    const n = String(name || '');
    return !K.ks.some(k => KINDS[k] && KINDS[k].words.test(n));
  }
  const TRADEQ = /(거래|실거래|팔렸|팔린|매매|시세|얼마|가격|평당|㎡당|최근|요즘)/;
  const CALCQ = /(수익률|취득세|양도세|세금|대출|임대료|월세\s*받|공실|용적률|건폐율|짓|신축|리모델링|사도\s*될|살까|팔까|전망|오를까)/;
  /** 상가·건물 거래·시세 질문인지(수익률·세금 계산 질문은 기존 상담 경로) */
  function commQ(t) {
    const K = kindOf(t);
    return !!(K && (K.k === 'g' || K.k === 'c' || K.k === 'cg') && TRADEQ.test(String(t)) && !CALCQ.test(String(t)));
  }
  const f = v => Math.round(v).toLocaleString('ko-KR');
  const won = v => { v = Math.round(v); const e = Math.floor(v / 10000), m = v % 10000; return e ? `${f(e)}억${m ? ` ${f(m)}만` : ''} 원` : `${f(m)}만 원`; };   // 만원 → '22억 원'
  const dot = d => { const s = String(d); return `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}`; };
  const ymAdd = (ym, k) => { const v = +String(ym).slice(0, 4) * 12 + (+String(ym).slice(4, 6) - 1) + k; return `${Math.floor(v / 12)}${String(v % 12 + 1).padStart(2, '0')}`; };
  const ymT = ym => `${String(ym).slice(0, 4)}년 ${+String(ym).slice(4, 6)}월`;
  /** 기간 — '3개월'·'1년'·'올해' 등 말한 것, 없으면 기본 6개월(답에 밝힘) */
  function periodOf(t) {
    const s = String(t || '');
    let m = /(\d{1,2})\s*개월/.exec(s); if (m) return { mo: Math.min(36, Math.max(1, +m[1])), said: 1 };
    m = /(\d)\s*년/.exec(s); if (m && !/\d{4}\s*년/.test(s)) return { mo: Math.min(36, +m[1] * 12), said: 1 };
    if (/(올해|금년)/.test(s)) return { mo: 0, year: 1, said: 1 };
    if (/(이번\s*달|이달)/.test(s)) return { mo: 1, said: 1 };
    if (/(작년|지난해)/.test(s)) return { mo: 24, said: 1 };
    return { mo: 6, said: 0 };
  }
  /** 지역·종류 말을 뺀 나머지 말(예: '명품거리') — 자료로 범위를 나눌 수 없는 장소 말이면 답에 밝힘 */
  const QW = /^(최근|최근에|요즘|거래|거래된|거래된건|거래된거|거래된\s*것|실거래|실거래가|매매|시세|얼마|얼마야|얼마예요|가격|알려줘|알려|줘|주세요|보여줘|보여|좀|건|것|거|은|는|이|가|을|를|의|에|에서|쪽|근처|주변|일대|있어|있나요|있어요|궁금해|궁금해요|뭐|어때|어때요|평당|㎡당|최근거래|된건|된|\d+\s*개월|\d년|올해|이번달|작년)$/;
  function leftWords(t, used) {
    const u = (used || []).join(' ');
    return String(t || '').replace(/[?!？！.,~…'"“”‘’()]/g, ' ').split(/\s+/).filter(Boolean)
      .filter(w => !Object.keys(KINDS).some(k => KINDS[k].words.test(w)))   // 종류 말('상가'·'빌딩')은 조사 떼기 전에 뺌('상가'→'상')
      .map(w => w.replace(/(에서|으로|로|은|는|이|가|을|를|의|에|도|만)$/, ''))
      .filter(w => w && w.length >= 2 && u.indexOf(w) < 0 && !QW.test(w) && !/(동|구|시|군|읍|면)$/.test(w));
  }
  /**
   * 상가·건물 거래 답. E: { bjd(), regionFind(t,B), commDoc(code), sggName(code) }. 반환 { card, links, ask?, next, quick, kind } 또는 null(자료를 못 받음 — 지어낸 숫자 없음)
   */
  async function commAnswer(t, E, today) {
    const K = kindOf(t); if (!K) return null;
    const ks = K.k === 'cg' ? ['g', 'c'] : [K.k];
    const B = E && E.bjd ? await E.bjd().catch(() => null) : null;
    const R = B && E.regionFind ? E.regionFind(t, B) : null;
    const lab = K.k === 'cg' ? '상가·건물' : K.k === 'g' ? '건물' : '상가·사무실';
    if (R && R.amb && R.amb.length) return { kind: 'comm_amb', ask: { t: `같은 이름 동이 여러 곳이에요. 어느 곳 ${lab} 거래인가요?`, why: '동마다 거래 목록이 달라서 지역을 맞춰야 정확해요', quick: R.amb.slice(0, 4).map(a => ['~' + `${a.name} ${lab} 최근 거래`, a.name]) } };
    if (!R || !R.codes || R.codes.length !== 1) return { kind: 'comm_region', ask: { t: `어느 지역 ${lab} 거래를 볼까요? 구나 동 이름을 알려 주세요.`, why: '상가·건물 실거래는 국토교통부가 구·동 단위로 공개해서, 지역을 정해야 실제 거래 목록으로 답할 수 있어요', quick: [['~' + `강남구 ${lab} 최근 거래`, '강남구'], ['~' + `성동구 성수동 ${lab} 최근 거래`, '성수동']] } };
    const code = R.codes[0], dong = R.dong || '';
    const D = E.commDoc ? await E.commDoc(code).catch(() => null) : null;
    if (!D || !D.tr) return null;
    const gu = String((B && B.g && B.g[code]) || (E.sggName && E.sggName(code)) || R.name || '').trim();   // 법정동 사전의 구 이름('서울 강남구') — 동 이름이 두 번 붙지 않게
    const to = String(D.to || '').slice(0, 6) || String(today || '').replace(/\D/g, '').slice(0, 6);
    const P = periodOf(t);
    const from0 = P.year ? `${to.slice(0, 4)}01` : ymAdd(to, -(P.mo - 1));
    const all = [];
    for (const k of ks) for (const r of (D.tr[k] || [])) if (!dong || r[1] === dong) all.push({ k, r });
    all.sort((a, b) => b.r[0] - a.r[0]);
    const inP = from => all.filter(x => String(x.r[0]).slice(0, 6) >= from);
    let from = from0, rows = inP(from), widened = '';
    if (!rows.length && !P.said) { from = ymAdd(to, -11); rows = inP(from); if (rows.length) widened = '최근 6개월에는 신고된 거래가 없어 1년으로 넓혔어요. '; }
    /* 구 파일에는 종류마다 최근 300건만 있어요 — 그보다 앞선 기간은 '목록 밖'으로 밝힘 */
    const oldest = ks.map(k => (D.tr[k] || []).reduce((m, r) => Math.min(m, r[0]), 99999999)).reduce((a, b) => Math.max(a, b), 0);
    const cut = oldest && String(oldest).slice(0, 6) > from ? `구 전체 최근 거래 목록이 ${dot(oldest)}부터라 그 앞 거래는 '상가·건물' 화면에서 보세요. ` : '';
    const place = `${gu}${dong ? ' ' + dong : ''}`;
    const extra = leftWords(t, (R.used || []).concat([gu, dong]));
    const scope = extra.length ? `‘${extra.slice(0, 2).join(' ')}’처럼 거리·상권 범위는 공개 자료에 따로 나뉘어 있지 않아 ${dong || gu} 전체 거래로 보여 드려요. ` : '';
    const span = cut ? `${dot(oldest)}~${ymT(to)}` : `${ymT(from)}~${ymT(to)}`;   // 구 목록이 기간 중간부터면 실제로 센 기간만(건수를 기간 전체처럼 말하지 않게)
    const link = { t: `${place} 상가·건물 거래 더 보기`, href: `mine/?t=c&cg=${code}${ks[0] === 'g' ? '&ck=g' : ''}` };
    const asOf = `출처: 국토교통부 상업업무용 부동산 매매 실거래(해제 신고 제외) · 자료 ${ymT(to)}까지 · 계약일 기준 · 지번은 공개 자료대로 일부 가림`;
    if (!rows.length) {
      const dl = dong && Array.isArray(D.dong) ? D.dong.filter(x => x[0] === dong && ks.indexOf(x[1]) >= 0).map(x => x[4]).filter(Boolean).sort().pop() : null;
      return { kind: 'comm_none', card: { head: `${place} ${lab} 거래는 ${span}에 신고된 것이 없어요`, ex: `${scope}거래가 없다는 뜻이 아니라 이 기간에 신고·공개된 거래가 없다는 뜻이에요(계약 뒤 30일 안에 신고).${dl ? ` 가장 최근 신고는 ${dot(dl)} 계약이에요.` : ''} ${cut}`.trim(), asOf }, links: [link], next: `기간을 넓혀 볼까요?`, quick: [['~' + `${place} ${lab} 최근 1년 거래`, '1년으로']] };
    }
    const nG = rows.filter(x => x.k === 'g').length, nC = rows.length - nG;
    const line = x => { const r = x.r, g = x.k === 'g', area = g ? r[6] : r[5], ppm = area > 0 ? r[8] / area : 0;
      const flag = [(r[9] & 1) ? '직거래' : '', (r[9] & 2) ? '지분' : ''].filter(Boolean).join('·');
      return [`${dot(r[0])} · ${r[1]}${g ? ' 통건물' : ' 구분'}${area > 0 ? ` · ${g ? '대지' : '전용'} ${f(area)}㎡(㎡당 ${won(ppm)})` : ''}${r[3] ? ` · ${r[3]}` : ''}${flag ? ` · ${flag}` : ''}`, won(r[8])]; };   // 휴대폰에서 값 칸이 넘치지 않게 금액만 오른쪽
    const top = rows[0];
    const head = `${place} ${lab} 최근 거래 — ${span} ${f(rows.length)}건${K.k === 'cg' ? `(통건물 ${nG}·구분 ${nC})` : ''}`;
    const ex = `${widened}${scope}가장 최근은 ${dot(top.r[0])} ${top.r[1]} ${top.k === 'g' ? '통건물' : '구분상가·사무실'} ${won(top.r[8])}이에요. ${P.said ? '' : '기간을 따로 말씀하지 않아 최근 6개월 기준이에요. '}통건물은 대지 ㎡당, 구분상가·사무실은 전용 ㎡당 값이라 서로 바로 비교하면 안 돼요. ${cut}`.trim();
    return { kind: 'comm_trades', card: { head, ex, ex2: rows.slice(0, 8).map(line), asOf }, links: [link], next: '건물마다 땅 크기·용도가 달라 금액만으로 비교하기 어려워요. 대지 ㎡당 값이나 다른 동과 비교해 볼까요?', quick: [['~' + `${gu} ${lab} 최근 1년 거래`, `${gu} 전체 1년`]] };
  }
  /** 아파트로 바꿔 답하지 않을 때 그 종류 화면 안내 */
  function elsewhere(t) {
    const K = kindOf(t); if (!K || K.k === 'apt') return null;
    const L = { g: ['상가·건물 거래', 'mine/?t=c&ck=g'], c: ['상가·건물 거래', 'mine/?t=c'], cg: ['상가·건물 거래', 'mine/?t=c'], off: ['오피스텔 시세', 'mine/?t=o'], villa: ['빌라 시세', 'mine/?t=v'], house: ['단독·다가구 주택', 'villa/'], land: ['토지 분석', 'land/'], fac: ['토지 분석', 'land/'] }[K.k];
    return { say: `${K.label} 질문으로 알아들었어요. 아파트 단지 자료로 바꿔 답하지 않을게요. ${K.label}은 지역(구·동)이나 주소를 함께 적어 주시면 그 종류 자료로 찾아 드려요.`, links: L ? [{ t: L[0], href: L[1] }] : [] };
  }

  /* 명시적 비아파트 가격 순위는 단지 신고가 상담과 다른 의도. 공개 거래 원자료의 범위를 지켜요. */
  function rankQ(t) {
    const K=kindOf(t), s=String(t||'');
    return !!(K && K.k!=='apt' && /가장|제일|젤|최고가|최고로|최저가|순위|랭킹|상위\s*\d|top\s*\d/i.test(s) &&
      /비싼|비싸|고가|최고가|최저가|싼|저렴|가격|매매가|거래가|평당|평단가|3\.3\s*(?:㎡|m²|m2)?\s*당|㎡당/i.test(s) && !CALCQ.test(s));
  }
  async function rankAnswer(t,E,today) {
    const K=kindOf(t); if(!rankQ(t)) return null;
    const no=(msg)=>({kind:'rank_unavailable',card:{head:K.label+' 가격 순위 확인 필요',ex:msg},links:(elsewhere(t)||{}).links||[]});
    if(!['g','c','cg'].includes(K.k)) return no('이 부동산 종류의 지역 전체 가격 순위 자료는 아직 연결되지 않았어요. 아파트 순위로 대신하지 않아요.');
    if(/전세|월세|임대|호가|시가|현재\s*가치|현재\s*가격/.test(t)) return no('현재 연결된 순위 자료는 신고된 매매 실거래예요. 임대료나 현재 시가 순위를 확정할 수 없어요.');
    if(!E||!E.bjd||!E.regionFind||!E.commDoc) return no('가격 순위 자료 연결을 확인하지 못했어요.');
    const B=await Promise.resolve().then(()=>E.bjd()).catch(()=>null), R=B&&E.regionFind(t,B);
    if(!R || (R.amb&&R.amb.length)) return {kind:'rank_region',ask:{t:'어느 시·도 또는 시·군·구의 '+K.label+' 가격 순위를 볼까요?',why:'같은 지역의 신고된 매매 거래를 비교해야 정확해요'}};
    const codes=R.sdOnly?Object.keys(B.g||{}).filter(g=>g.slice(0,2)===R.sd):R.codes||[];
    if(!codes.length) return no('요청한 지역의 공개 자료를 확인하지 못했어요.');
    const p=periodOf(t), explicit=p.said||/\d{4}\s*년|역대|전체\s*기간|오늘|어제|이번\s*주|지난\s*주|지난\s*달/.test(t);
    if(explicit && (p.mo!==12||p.year||/\d{4}\s*년|역대|전체\s*기간/.test(t))) return no('현재 지역별 최고가 집계는 최근 12개월 기준이에요. 요청 기간의 전체 순위는 아직 확인할 수 없어요.');
    const pp=/평당|평단가|평단|3\.3\s*(?:㎡|m²|m2)?\s*당|㎡\s*당|m²\s*당|m2\s*당/i.test(t);
    if(K.k==='cg'&&pp) return no('통건물 대지면적과 구분상가 전용면적의 단위 가격은 서로 비교할 수 없어요. 건물 또는 상가를 따로 선택해 주세요.');
    const lo=/최저가|저렴|(?<!비)싼/.test(t), askedN=/(?:상위|top)\s*(\d+)|(\d+)\s*(?:위까지|개|곳)/i.exec(t), n=askedN?Math.max(1,Math.min(10,Number(askedN[1]||askedN[2]))):1;
    const ks=K.ks, data=[]; for(let i=0;i<codes.length;i+=5) data.push(...await Promise.all(codes.slice(i,i+5).map(async code=>({code,doc:await Promise.resolve().then(()=>E.commDoc(code)).catch(()=>null)}))));
    const loaded=data.filter(x=>x.doc&&x.doc.tr&&/^\d{6}/.test(String(x.doc.to||'')));
    if(!loaded.length) return no('요청한 지역의 실거래 파일을 가져오지 못했어요.');
    const to=loaded.map(x=>String(x.doc.to).slice(0,6)).sort().pop(), from=ymAdd(to,-11), cutoff=from+'01', latest=to+'31';
    const fullHi=!R.dong&&!lo&&n===1&&!((K.k==='cg')&&pp);
    const seen=new Set(), rows=[]; let complete=loaded.length===codes.length, capped=false;
    for(const {code,doc} of loaded){
      if(String(doc.to).slice(0,6)!==to) complete=false;
      for(const k of ks){
        const ss=(doc.sum||{})[k], tr=(doc.tr||{})[k]||[], hi=ss&&(pp?ss.hip:ss.hi1);
        if(fullHi&&ss&&(!hi&&ss.n1>ss.nd1)) complete=false;
        if(fullHi&&!ss&&tr.length) complete=false;
        if(tr.length>=300) capped=true;
        const candidates=fullHi&&hi?[hi]:tr;
        for(const r of candidates){
          const d=String(r[0]), a=k==='g'?+r[6]:+r[5], price=+r[8];
          if(!/^\d{8}$/.test(d)||d<cutoff||d>latest||(R.dong&&r[1]!==R.dong)||!(price>0)||(r[9]&3)||(pp&&!(a>0))) continue;
          const id=[code,k,...r.slice(0,10)].join('|'); if(seen.has(id))continue;seen.add(id);
          rows.push({code,k,r,a,price,v:pp?price/a*(/㎡\s*당|m²\s*당|m2\s*당/.test(t)&&! /3\.3/.test(t)?1:400/121):price});
        }
      }
    }
    if(!rows.length)return no('선택한 지역·기간에서 비교 가능한 신고 매매를 확인하지 못했어요. 자료 누락 가능성도 확인이 필요해요.');
    rows.sort((a,b)=>(lo?a.v-b.v:b.v-a.v)||(+b.r[0]-+a.r[0])||a.code.localeCompare(b.code));
    const best=rows[0], lab=K.label, span=ymT(from)+'~'+ymT(to), sample=!fullHi||!complete||!loaded.every(x=>ks.every(k=>!(x.doc.tr[k]||[]).length||!!((x.doc.sum||{})[k]||{})[pp?'hip':'hi1']));
    const place=R.sd&&!R.sdOnly?((B.sd[R.sd]||[])[1]||'')+' '+R.name:R.name;
    const line=x=>[(B.g[x.code]||x.code)+' '+x.r[1]+' '+(x.r[2]||'지번 미공개')+' · '+dot(x.r[0])+' · '+(x.k==='g'?'대지':'전용')+' '+f(x.a)+'㎡',won(x.v)+(pp?' / 단위면적':'')];
    const head=place.trim()+' '+lab+' '+(sample?'확인된 거래 중 ':'')+(lo?'최저가':'최고가')+' '+won(best.v)+(pp?' / 단위면적':'');
    return {kind:'comm_rank',card:{head,nums:[{k:'1위 '+(pp?'단위면적 가격':'거래 총액'),v:won(best.v)},{k:'계약일',v:dot(best.r[0])}],ex:span+' 신고 매매 기준. '+loaded.length+'/'+codes.length+'개 지역 파일 확인. '+(sample?'공개 목록·자료 범위 내 결과이며 지역 전체 순위가 아닐 수 있어요. ':'구별 전체 집계의 최고가를 비교했어요. ')+(capped&&sample?'일부 구별 공개 목록은 최근 300건으로 제한돼요. ':'')+'직거래·지분 거래 제외. 현재 시가나 매물 호가는 아니에요.'+(pp?' 통건물은 대지면적, 구분상가는 전용면적 기준이에요.':''),ex2:rows.slice(0,n).map(line),asOf:'국토교통부 상업업무용 매매 실거래 · '+ymT(to)+'까지'},links:[{t:'거래 내역 보기',href:'mine/?t=c&cg='+best.code+(best.k==='g'?'&ck=g':'')}]};
  }

  const API = { kindOf, mismatch, commQ, commAnswer, elsewhere, periodOf, leftWords, rankQ, rankAnswer };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_AKIND = API;
})(typeof window !== 'undefined' ? window : this);
