/* 내 비서 '이어지는 상담' 주제 카드(engine #239 — 대표 12/8 13:59 '비서톡 최우선, 사용자가 계속 흥미를 가질 수 있는 내용 연결과 속시원한 해결').
   비서톡 연속 상담 20개 상황 첫 채점(tools/assistant-eval/journey.js)에서 규칙 경로가 '이 고민은 아직 바로 계산하지 못해요' 같은 답을 되풀이하던 것을 고쳐요:
     ① 가리키는 말 풀기(rewrite) — '그거·그 집·이렇게'는 방금 대화의 대상(소식 카드·단지 카드·사용자가 바꿔 말한 단지)으로, '아니 ○○ 말한 거야'는 ○○로 대상 바꾸기
     ② 주제 카드(answer) — 분양 카드+내 현금·전세 대 월세 이자·상가·건물 수익률·땅에 건축·분담금·재개발 권리·은퇴 자금·공급·실거래 신고/취소·비교 리포트
     ③ 이어 받기(pend) — 앞에서 말한 조건(현금·월세·공실·대출·평수·지역)을 기억해 짧은 다음 말('공실 두 달 가정'·'대출 4억이면?')을 같은 주제로 이어 계산,
        '왜 같은 질문 또 해?'는 사과 + 아는 조건 정리, '직접 계산할래'는 같은 주제 계산기로
   원칙: 숫자는 사용자가 말한 값·카드에 적힌 값·법령 기준만(지어내지 않음, 가정은 '가정'이라고 씀). 자료가 없으면 없다고 말하고 할 수 있는 대안 화면으로.
        단정·투자 권유 없음. 되물을 때는 '이걸 여쭤보는 이유:' 한 줄. 끝에는 사용자가 고르는 다음 행동(단추·화면 링크).
   쓰는 곳: assets/guide.js 대화(내 비서·고민 해결 대화) · tools/assistant-eval/run.js(같은 순서) · 시험 tools/asst-topics-test.js
   window.JDJ_ATOPIC / node require */
(function (root) {
  'use strict';
  const flat = s => String(s || '').replace(/\s/g, '');
  function won(m) {
    if (m == null || !isFinite(+m)) return '';
    m = Math.round(Number(m)); const neg = m < 0; m = Math.abs(m); const e = Math.floor(m / 10000), r = m % 10000;
    return (neg ? '−' : '') + (e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`);
  }
  const p1 = x => (Math.round(x * 100) / 100).toString() + '%';
  /* 조사: 공통 받침 판별(assets/plain-words.js J — 끝 괄호·영문·ㄹ+으로/로) */
  const PLJ = () => root.JDJ_PLAIN && root.JDJ_PLAIN.J ? root.JDJ_PLAIN.J : (typeof require === 'function' ? (() => { try { return require('./plain-words.js').J; } catch (e) { return null; } })() : null);
  const J = (w, a, b) => { const f = PLJ(); if (f) return f(String(w || ''), a, b); w = String(w || ''); const c = w.charCodeAt(w.length - 1); const j = c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : /[136780]$/.test(w) ? 1 : 0; return w + (j && !(a === '으로' && j === 8) ? a : b); };
  const WHY = '이걸 여쭤보는 이유: ';
  const KNUM = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6 };
  /** 금액 낱말 → 만 원: '8억'·'1억 5천'·'300'(만)·'1,500만' */
  function man(s) {
    s = String(s || '').replace(/,/g, '').replace(/\s/g, '');
    let m = /^(\d+(?:\.\d+)?)억(?:(\d+(?:\.\d+)?)(천)?만?)?/.exec(s); if (m) return Math.round(+m[1] * 10000 + (m[2] ? (m[3] ? +m[2] * 1000 : +m[2]) : 0));
    m = /^(\d+(?:\.\d+)?)천만?/.exec(s); if (m) return Math.round(+m[1] * 1000);
    m = /^(\d+(?:\.\d+)?)만?/.exec(s); if (m) return Math.round(+m[1]);
    return null;
  }
  const AMT = '(\\d+(?:\\.\\d+)?\\s*억(?:\\s*\\d+(?:\\.\\d+)?\\s*천?\\s*만?)?|\\d[\\d,]*(?:\\.\\d+)?\\s*천\\s*만?|\\d[\\d,]*\\s*만?)';
  const after = (t, word) => { const m = new RegExp(word + '\\s*(?:은|는|이|가|을|를)?\\s*(?:약\\s*)?' + AMT).exec(t); return m ? man(m[1]) : null; };

  /* ---------- ① 대화의 대상 ---------- */
  /** 소식 카드 제목·본문에서 대상 이름(분양 단지·아파트) → { name, kind:'bun'|'danji', price(만 원), unit(3.3㎡당 만 원), band } */
  function subjOf(text) {
    const s = String(text || '');
    const m = /((?:[가-힣A-Za-z]+\s)?[가-힣A-Za-z]{2,}\d{0,4})(?:의|은|는|이|가)?\s*(?:\d+\s*㎡\S*\s*)?(?:일반\s*분양|분양가|신고가|최근|실거래|거래|전세|가격|\d+\s*㎡)/.exec(s);
    if (!m) return null;
    let name = m[1].trim().replace(/^(서울|경기|인천|부산|강남|송파|서초)\s+/, '');
    if (/^(관심|이번|오늘|최근|지역|우리|빌라|상가|주변|다주택자|부모|재건축|재개발|용도지역|주택연금|분양전망지수|신혼부부|대출|기준금리|아파트|분양|일반|예상|전용)/.test(name)) return null;
    const bun = /(분양|청약|공고)/.test(s);
    const pr = /(\d+(?:\.\d+)?)\s*억\s*원?\s*대?/.exec(s.replace(/3\.3㎡당[^,…]*/, ''));
    const un = /3\.3㎡당\s*([\d,]+)\s*만/.exec(s), band = /(?<![\d.])(\d{2,3})\s*㎡(?!당)/.exec(s);
    return { name, kind: bun ? 'bun' : 'danji', price: pr ? Math.round(+pr[1] * 10000) : null, unit: un ? +un[1].replace(/,/g, '') : null, band: band ? band[1] + '㎡' : '' };
  }
  /** 대화 줄(최근 것부터)에서 지금 이야기하는 대상 — 사용자가 바꿔 말한 대상(subj)·단지 카드(dj)·소식 카드(am) */
  const amSubj = am => am ? subjOf([am.head, am.short, am.body].filter(Boolean).join(' ')) : null;
  /** 내 비서 아침 인사(om — 대표 아침 메시지 같은 긴 글)에서 분양·청약 문단의 대상 */
  const omSubj = t => { for (const para of String(t || '').replace(/\*\*/g, '').split(/\n\s*\n/)) { if (!/(분양|청약)/.test(para)) continue; const s = subjOf(para.split('\n').slice(0, 3).join(' ')); if (s) return s; } return null; };
  /** 대화 줄(최근 것부터)에서 지금 이야기하는 대상 — 사용자가 바꿔 말한 대상(subj)·단지 카드(dj)·소식 카드(am·아침 소식 묶음 more)·아침 인사(om).
      hint(지금 문장)에 청약·분양·당첨이 있으면 같은 묶음 안 분양 카드를 먼저 */
  const USER_PLACE = /((?:서울|부산|대구|인천|광주|대전|울산|세종|제주|경기|강원|충북|충남|전북|전남|경북|경남)|[가-힣]{2,}(?:시|군|구|읍|면|리)(?![가-힣])|땅|토지|부지|필지|임야|농지|관리\s*지역|녹지|\d\s*평)/;
  function subjectOf(log, hint) {
    const L = Array.isArray(log) ? log : [], bunQ = /(청약|분양|당첨|공고|언제|일정|현금|자금)/.test(String(hint || ''));
    for (let i = L.length - 1; i >= 0; i--) {
      const m = L[i]; if (!m || m.typing || m.gone) continue;
      if (m.subj) return typeof m.subj === 'string' ? { name: m.subj, kind: 'danji' } : m.subj;
      /* 사용자가 소식 카드보다 뒤에 직접 장소·땅을 말했으면 '거기'는 그 장소(12/22 '양평 계획관리지역 3천평' → '거기에 카페' 가 지난 소식 카드 '양천구 성림'으로 바뀌던 것) — 카드 대상으로 바꾸지 않음 */
      if (m.who === 'me' && USER_PLACE.test(String(m.t || ''))) return null;
      if (m.dj && m.dj.apt) return { name: m.dj.apt, kind: 'danji', dj: m.dj };
      if (m.am) { const s = amSubj(m.am); if (s) return s; }
      if (Array.isArray(m.more) && m.more.length) { const ss = m.more.map(amSubj).filter(Boolean); if (ss.length) return (bunQ && ss.find(x => x.kind === 'bun')) || ss[0]; }
      if (m.om && m.t) { const s = omSubj(m.t); if (s) return s; }
    }
    return null;
  }
  const DEIX = /(그거|이거|저거|그건|이건|그게|이게|그\s*집|이\s*집|그\s*단지|이\s*단지|그\s*아파트|이\s*아파트|거기|그\s*곳|이렇게|그렇게|저렇게|나도)/;
  const CORR_HEAD = /^(아니(요|야|고)?|아뇨|그게\s*아니라|그거\s*말고)[,.\s~]*/;
  const CORR_TAIL = /\s*(을|를|은|는|이|가)?\s*(말한|말하는|얘기한|얘기하는|물어본|묻는|말씀드린)\s*(거|것|건데|거예요|거에요|거라고)(야|예요|이에요|입니다|라고|요)?[.?!~]*$/;
  /** 가리키는 말 풀기 → { t(라우팅용 문장), subj, sw(대상 바꿈), say } | null */
  function rewrite(text, log) {
    const t = String(text || '').trim();
    if (!t || t.length > 60) return null;
    /* '아니 잠실엘스 말한 거야' → 대상 바꾸기 */
    if (CORR_HEAD.test(t) && CORR_TAIL.test(t)) {
      const core = t.replace(CORR_HEAD, '').replace(CORR_TAIL, '').trim();
      if (core.length >= 2 && core.length <= 20 && !/\d+\s*(억|만|천)/.test(core)) return { t: core, subj: { name: core, kind: 'danji' }, sw: 1, say: `아, ${J(core, '을', '를')} 말씀하신 거군요. 앞의 이야기는 내려놓고 ${J(core, '으로', '로')} 볼게요.` };
    }
    if (!DEIX.test(t)) return null;
    if (zoneState(t)) return null;   // '거기 정비구역 지정이 취소됐대'의 '거기'는 이야기하던 구역 — 소식 카드 단지 이름으로 바꾸지 않음(engine #248 화면 확인)
    if (/(재건축|재개발)/.test(t) && /(아니|아닌|말고|정정|였어|이었)/.test(t)) return null;   // '그곳은 재개발이 아닌 재건축' — 이야기하던 구역의 사업 방식 정정(engine #251 C6)
    if (!DEIX.test(t.replace(/^나도\s*/, '')) && !/(청약|분양|당첨|가능|자격|될까|돼\?)/.test(t)) return null;   // '나도'만 있으면 청약·자격 질문일 때만 카드 대상으로
    const S = subjectOf(log, t); if (!S || !S.name) return null;
    if (flat(t).indexOf(flat(S.name)) >= 0) return null;
    const t2 = /^나도/.test(t) ? `${S.name} ${t}` : t.replace(DEIX, S.name + ' ').replace(/\s+/g, ' ').trim();
    return { t: t2, subj: S, sw: 0 };
  }

  /* ---------- ② 주제 고르기 ---------- */
  const TOPIC = [
    ['meta_again', /(왜\s*(같은|똑같은)\s*(질문|걸|거)|(또|자꾸|계속)\s*(물어|묻|같은\s*(질문|말))|아까\s*(말했|알려\s*줬|얘기했))/],
    ['meta_direct', /(직접\s*(계산|넣|입력|해\s*볼)|계산기(로|에서)?\s*(할|볼|열|직접))/],
    ['yield', /(상가|꼬마\s*빌딩|빌딩|근생|임대\s*수익|수익률|건물\s*(사|살|매입|비싼|얼마|가격)|\d\s*억\s*건물)/],
    ['land', /((땅|토지|필지)(?!\s*\d).{0,14}(짓|건축|건물|허가|카페|가게|용도)|건축\s*(가능|허가)|건물\s*(지을|짓))/],
    ['redev_cost', /(분담금|추가\s*부담금)/],
    ['redev_right', /(입주권|권리\s*산정|현금\s*청산|조합원\s*(자격|지위)|구역.{0,10}(입주|언제)|(재개발|구역).{0,10}빌라|빌라.{0,8}(재개발|구역))/],
    ['retire', /(은퇴|노후|주택\s*연금|생활비)/],
    ['supply', /(공급\s*(줄|늘|물량|과잉|부족)|입주\s*(물량|량|일정|많은\s*곳|예정\s*(물량|세대|아파트|단지))|새\s*아파트.{0,10}언제\s*들어|분양\s*물량|공급량)/],
    ['trade', /(거래\s*(없|0\s*건|안\s*올라|취소|해제)|(취소|해제)\s*(됐|되|된)|실거래\s*(정정|취소)|자료\s*(갱신|늦|안\s*나|업데이트)|오늘\s*거래)/],
    ['report', /(비교\s*자료|고객(에게|한테|용)|보고서|리포트|자료\s*만들어|(세|네|두)\s*(곳|군데|단지)\s*비교)/],
    ['why', /(왜|이유).{0,16}(올랐|올라|오른|내렸|떨어|빠졌)/],
    ['registry', /(등기부|등기\s*사항|등기를?\s*(떼|봐|확인)).{0,12}(없|안\s*(뗐|떼|봤)|모르|어떻게|어디)/],
    ['guarantee', /(보증\s*보험|반환\s*보증).{0,12}(되면|들면|가입하면|괜찮|안전|충분|믿)/],
    ['loanpay', /((월|매달)\s*(상환|납입|갚는|갚을|원리금).{0,10}(줄|낮|적게|덜))|(상환\s*(액|금)?\s*(줄이|낮추))/]
  ];
  function topicOf(t) { const f = String(t || ''); for (const [k, re] of TOPIC) if (re.test(f) && !(k === 'supply' && /이사/.test(f) && !/(물량|세대|공급|많은)/.test(f)) && !(k === 'yield' && /(상가동|주상복합)/.test(f) && !/(수익|임대료|월세|공실|매입)/.test(f)) && !(k === 'yield' && /(취득세|양도세|양도\s*소득세|재산세|종부세|종합\s*부동산세|증여세|상속세)/.test(f) && !/(수익|임대료|월세|공실)/.test(f)) && !(k === 'yield' && /(중개\s*보수|복비|중개\s*수수료|부동산\s*수수료|전환\s*율|월세로\s*(바꾸|바꿀|전환))/.test(f) && !/(수익|공실)/.test(f))) return k; return null; }   // '이사 입주 일정'은 이사 준비 길잡이(PR #270 교차 검증)
  /* 이어지는 짧은 말(주제 없이 조건만): '공실 두 달 가정'·'대출 4억이면?'·'34평에서 40평으로'·'월 500만 필요'·'전세에 영향은?' */
  const FOLLOW = /(가정|이면\??$|라면|하면\??$|면\??$|^대출|공실|금리|이자|평에서|평으로|평형|필요|영향|세금|증여|줄이|리모델링|카페|같은\s*평형|취소|비교|다시|어제|저장|주소|매수|빌라|입주권|늦어|지연|현금|무주택|부족|다른\s*곳|일반\s*공급|배우자|방법|무엇부터|뭐부터|어디서|어디에서|공식\s*자료|확인|몰라|모르|계속\s*살|안\s*팔|팔지\s*않|혼인|결혼|예비|통장|공고|바꿀|바꾸|바꿔|수정|정정|변경|고쳐|\d{2}\s*(?:세|살)|나이|전세로|말고|아니라)/;
  function isFollow(t, pend) {
    if (!pend || !pend.topic) return false;
    if (Date.now() - (pend.at || 0) > 2 * 3600e3) return false;      // 2시간 지나면 새 대화(다른 되묻기와 같은 기준)
    const s = String(t || '').trim();
    /* 수익률 계산 중 '월세 250'·'매매가 10억'처럼 조건 값만 말해도 이어서(engine #278) */
    return s.length <= 34 && (FOLLOW.test(s) || noSpNow(s) || (pend.topic === 'retire' && /공시\s*가/.test(s)) /* '남편은 안 계세요'·'아내는 없어요' 정정도 이어서(engine #248 PR #344) */ || (pend.topic === 'yield' && /(월세|임대료|매매가|가격|대지|공실|대출|금리)\s*(?:은|는|을|를|이|가)?\s*\d/.test(s)));
  }

  /* 정정 표현 묶음(engine #248 — ChatGPT PR #249 변형 27건): 같은 뜻의 다른 말도 같은 조건으로 읽기. slotsOf·forceOf·주제별 답이 같은 정규식을 써요 */
  const SIDO = '(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)';
  const RE_NOBANK = /(통장|청약\s*저축|청약\s*(상품|종합)|주택\s*청약\s*(?:종합\s*)?저축).{0,6}(없|안\s*(만들|들었|했)|미가입)|(통장|저축)\s*(?:을\s*)?(?:아직\s*)?(미가입|가입\s*(안|전))|(통장|청약\s*(저축|상품|종합)|주택\s*청약).{0,14}(가입한\s*적\S{0,2}\s*없|만든\s*적\S{0,2}\s*없|(개설|가입|만들)\S{0,2}\s*않|(개설|가입)\s*(안|전)|미개설)/;
  const RE_GEN = /일반\s*(공급|청약)|일반으로|일반\s*쪽|일반\s*분양\s*(청약|으로|쪽)|(특공|특별\s*공급)\S{0,2}\s*(빼|말고|대신|제외)|(특공|특별\s*공급).{0,8}(접|포기|안\s*(넣|하)|않)/;
  const RE_METRO = new RegExp(SIDO + '(?:특별시|광역시|특별자치시|특별자치도|도)?\\s*(?:으로|로|에서|쪽|지역)'), RE_METRO2 = new RegExp(SIDO + '(?:특별시|광역시|특별자치시|특별자치도|도)?\\s+(?:아파트\\s*)?(?:청약\\s*)?기준');
  /* '청약할 도시는 이제 부산입니다'·'지역은 부산이야' — 조사 없이 시·도로 끝나는 정정(engine #251 A9) */
  const RE_METRO3 = new RegExp('(도시|지역|곳|기준)\\S{0,3}\\s*(?:이제\\s*|바로\\s*)?' + SIDO + '(?:특별시|광역시|특별자치시|특별자치도|도)?\\s*(?:입니다|이에요|예요|이야|야|이요|요)?[.!~]*$');
  const RE_NONOTICE = /공고.{0,6}(아직|안\s*나|없|전|미게시|미공고|안\s*올라)|아직.{0,6}공고|(공고|모집\s*안내|안내문).{0,10}(게시되지|게시\s*안|나오지|올라오지|안\s*나왔|않았|기다리|대기\s*중)|아직.{0,8}(안내문|모집\s*안내)/;
  /* 정비구역 지정 상태(engine #248·#251 C7·#252): 'off' 해제·취소·철회·효력 상실을 들음 / 'keep' 해제 고시 없음·지정 유지·해제안 부결 / 'pend' 해제 논의·검토 중(결정 전) / null.
     문장 전체에서 낱말을 찾지 않고 절(…는데·…지만·…고)마다 대상(정비구역 / 매매 계약 / 다른 규제)과 시점을 나눠 읽어요 —
     '해제됐다고 들었는데 매매 계약은 유효'·'토지거래허가구역은 남았지만 해제 고시는 났어'·'지난달까지 유지였는데 오늘 해제 고시'(최신 절이 이김) */
  const RE_ZOTHER = /(토지\s*거래|허가\s*구역|조정\s*(대상)?\s*지역|투기\s*(과열)?|규제\s*지역|특구)/, RE_ZDEAL = /(계약|거래|매매|신고)/;
  const RE_ZPAST = /(까지|였|이었|었었|전에는|예전|원래|당초)/;
  function zoneClause(c) {
    if (!/(해제|취소|철회|빠졌|빠진|빠져|제외|풀렸|풀린|무산|백지화|무효|효력|거둬|거두|거뒀|유지|그대로|살아\s*있|남아\s*있|여전|유효|부결)/.test(c)) return null;
    if (RE_ZOTHER.test(c) && !/정비/.test(c)) return null;   // 토지거래허가구역·조정대상지역 해제는 정비구역 얘기가 아님
    if (/(구역|지정)\S{0,4}\s*(이야기|얘기|말|문제)\S{0,2}\s*(가\s*|는\s*)?아니/.test(c)) return null;   // '정비구역 이야기가 아니라'
    /* 이중 부정: '해제가 없었다는 말은 사실이 아니래' → 해제를 들음(고시 확인 안내) */
    if (/(해제|취소|철회)/.test(c) && /(없|안|않)\S{0,4}\s*(다는|단|다던|었다는)\s*(말|얘기|이야기|소문|보도|기사)\S{0,2}\s*(은|는|이|가)?\s*(사실이\s*|사실\s*)?(아니|거짓|틀렸|틀린|오보)/.test(c)) return 'off';
    /* 해제안 부결·보류·철회 → 지정 유지 */
    if (/해제\s*(안|요청|신청|추진|절차|건|안건|계획)?\S{0,2}\s*(부결|무산|보류|반려|부동의|백지화|철회|취소)/.test(c)) return 'keep';
    /* 해제 논의·검토 중, 결정 전 */
    if (/(해제|취소|철회)/.test(c) && /(논의|검토|심의\s*중|가능성|추진\s*중|거론|얘기\S{0,2}\s*나오|말이\s*나오|결정\S{0,3}\s*(은\s*|이\s*)?(아직|안\s*(났|됐|나)|없|전))/.test(c) && !/고시\S{0,3}\s*(났|나왔|게시|올라)/.test(c)) return 'pend';
    if (/(해제|취소|철회)\S{0,4}\s*(고시|공고|결정)?\S{0,3}\s*(없|안\s*(났|됐|되|나)|않|아니|아직)/.test(c) || /(지정|구역)\S{0,3}\s*(계속\s*|아직\s*|여전히\s*)?(그대로|유지|살아\s*있|남아\s*있|여전|유효|효력\S{0,2}\s*(있|유지))/.test(c)) return 'keep';
    if (RE_ZDEAL.test(c) && !/(정비|구역|지정)\S{0,4}\s*(이\s*|은\s*|을\s*|가\s*)?(해제|취소|철회|풀|빠|거둬|거두|거뒀)/.test(c)) return null;   // 거래 계약 해제는 구역 해제가 아님
    if (/(해제|취소됐|취소되|취소\s*됐|철회|빠졌|빠진|빠져|제외됐|제외되|풀렸|풀린|무산|백지화|무효|거둬\s*들|거두어\s*들|거뒀|효력\S{0,3}\s*(이\s*|을\s*)?(없|잃|상실|사라|끝))/.test(c)) return 'off';
    return null;
  }
  function zoneState(t) {
    t = String(t || ''); if (!/(구역|지정)/.test(t)) return null;
    const parts = t.split(/(?:는데|은데|인데|지만|더라도|그런데|하지만|고\s+|며\s+|[,，;·]\s*)/);
    let best = null, bestPast = true;
    for (const c of parts) {
      const z = zoneClause(c); if (!z) continue;
      const past = RE_ZPAST.test(c) && !/(오늘|이번|방금|최근|지금)/.test(c);
      if (!best || !past || bestPast) { best = z; bestPast = past; }   // 지금 일이 지난 일보다, 같은 때면 뒤 절이 이김
    }
    return best;
  }
  const zoneOff = t => zoneState(t) === 'off';
  /* 한 문장에 지난 조건과 지금 조건이 함께 나오면 지금 쪽만(engine #248 PR #260): '작년엔 만 54세였고 올해 만 55세'·'예전엔 전세로 갈 생각이었는데 이제 계속 살려고'·
     '지난번엔 일반공급, 이번엔 신혼부부 특별공급' — 앞뒤 순서와 상관없이 '이제·지금·올해·이번' 절이 이겨요. 지난 때 말만 있거나 지금 말만 있으면 문장 그대로 */
  const RE_TPAST = /(예전|작년|지난\s*번|지난\s*해|전에는|전엔|원래|처음\s*(?:엔|에는|에)|아까는|당초|그때는|이전에는|한때)/, RE_TNOW = /(이제|지금|올해|이번|앞으로|요즘|현재|다시|오늘부터|내일부터|이달부터|다음\s*달부터)/;
  /* 문장 경계(마침표·물음표·느낌표·줄바꿈)도 절로 나눔(engine #248 PR #299 '작년엔 만 54세였어요. 올해는 만 55세예요'). 금액·날짜 소수점(2.5억·12.11)은 나누지 않음 */
  function nowClause(t) {
    if (!RE_TPAST.test(t) || !RE_TNOW.test(t)) return t;
    const parts = t.split(/(?:는데|은데|인데|지만|그런데|하지만|고\s+|[,，;]\s*)/), keep = parts.filter(c => !(RE_TPAST.test(c) && !RE_TNOW.test(c)));
    return keep.length && keep.length < parts.length ? keep.join(' ') : t;
  }
  function nowText(t) {
    t = String(t || ''); if (!RE_TPAST.test(t) || !RE_TNOW.test(t)) return t;
    const sents = t.split(/(?<!\d)[.。]+\s*|[.。]+(?!\d)\s*|[!?！？]+\s*|\s*\n+\s*/).filter(c => c && c.trim());
    if (sents.length < 2) return nowClause(t);
    const keep = sents.filter(c => !(RE_TPAST.test(c) && !RE_TNOW.test(c)));   // 지난 때만 말한 문장은 통째로 빼고, 남은 문장 안에서 다시 절 단위로
    if (!keep.length || keep.length === sents.length) return nowClause(t);
    return keep.map(nowClause).join(' ');
  }
  /* 재개발 상담 중 짧은 '해제 논의 중이래'·'취소됐대' — '구역' 말이 없어도 이야기하던 정비구역(engine #248 PR #260). 거래 계약 해제는 제외 */
  const zoneShort = t => t.length <= 30 && /(해제|취소|철회)/.test(t) && !/(구역|지정)/.test(t) && !RE_ZDEAL.test(t) && !RE_ZOTHER.test(t);
  const RE_JEONSE = /(전세|전셋집)(?:으로|로|를)\s*(갈|가|옮|이사|살|얻)|전세살이|전세\s*(로\s*)?(이사|옮)|(팔|처분|매도|매각|정리).{0,14}전세\s*(보증금|계약|집|살)|전세\s*(보증금|계약).{0,10}(마련|맺|할|얻|구할)/;
  const RE_STAY = /(계속|그대로|평생|이\s*집에서)\s*(살|거주|머물)|이사\s*(안|않|없이|가지\s*않)|팔지\s*(않|말)|안\s*팔/;
  const RE_NOHF = /주택\s*연금\S{0,2}\s*(말고|빼고|대신|외에|말구|아닌|제외|없이)|(집|주택)\S{0,2}\s*담보로\s*(한\s*)?연금.{0,8}(빼|말고|제외|싫|안\s*받)|주택\s*연금\S{0,2}\s*(?:은|는|을|를)?\s*(후보|선택지|목록)\S{0,2}\s*(빼|뺄|뺀|뺍|제외|지우|지울)|주택\s*연금\S{0,2}\s*(신청|가입|이용)\S{0,2}\s*(않|안\s*하|하지\s*않)/;
  /* 나이: '만 53세'·'53세입니다'·'만 쉰세 살' — 은퇴 상담 정정(engine #248 D6) */
  const KTEN = { 스물: 20, 서른: 30, 마흔: 40, 쉰: 50, 예순: 60, 일흔: 70, 여든: 80, 아흔: 90 }, KONE = { 한: 1, 하나: 1, 두: 2, 둘: 2, 세: 3, 셋: 3, 네: 4, 넷: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9 };
  function ageOf(t) {
    const a = /만\s*(\d{2})\s*(?:세|살)/.exec(t) || /(\d{2})\s*(?:세|살)(?=\s|$|이|야|예|에|인|라|입|밖|요|으로|로)/.exec(t);
    if (a && +a[1] >= 30 && +a[1] <= 99) return +a[1];
    const k = /(스물|서른|마흔|쉰|예순|일흔|여든|아흔)\s*(하나|한|둘|두|셋|세|넷|네|다섯|여섯|일곱|여덟|아홉)?\s*살/.exec(t);
    if (k && KTEN[k[1]] >= 30) return KTEN[k[1]] + (k[2] ? KONE[k[2]] : 0);
    const k2 = /나이/.test(t) && /(서른|마흔|쉰|예순|일흔|여든|아흔)\s*(하나|둘|셋|넷|다섯|여섯|일곱|여덟|아홉)?(?=\s*(입니다|이에요|예요|이야|야|이요|요|세|$|[.!~]))/.exec(t);
    if (k2) return KTEN[k2[1]] + (k2[2] ? KONE[k2[2]] : 0);
    return null;
  }
  /* 지금 나이와 다가올 나이를 함께 말하면 지금 나이(engine #248 PR #303 ChatGPT 재현 9건): '내년에 만 55세가 돼요. 지금은 만 54세예요'·
     '내년에는 만 55세가 되지만 아직 만 54세예요' — 앞에 나온 미래 나이를 지금 나이로 읽던 것. 다가올 나이만 말하면 문장 그대로(기존 동작). 줄바꿈이 띄어쓰기로 바뀌어 와도 '…예요 지금은…'에서 나눔 */
  const RE_AFUT = /(내년|다음\s*(?:달|해|주)|내달|곧|(?:(?:\d+|한|두|세|석|네|넉|다섯|여섯|일곱|여덟|아홉|열|몇|이삼|두세|서너)\s*(?:일|주일?|달|개월|년)|반\s*년|보름|열흘|며칠|일주일)\s*(?:뒤|후|있으면|지나면)|생일\S{0,2}\s*지나면|되면|될\s*(?:거|예정))/;
  function ageText(t) {
    t = String(t || ''); if (!RE_AFUT.test(t)) return t;
    const cl = t.split(/(?<!\d)[.。]+\s*|[.。]+(?!\d)\s*|[!?！？]+\s*|\s*\n+\s*/).filter(c => c && c.trim())
      .flatMap(c => c.split(/(?:는데|은데|인데|지만|그런데|하지만|고\s+|[,，;]\s*|(?<=(?:예요|이에요|에요|입니다|이야|돼요|되요|됩니다|됐어요))\s+)/)).filter(c => c && c.trim());
    const hasAge = c => ageOf(c) != null, fut = c => RE_AFUT.test(c) && !/(지금|현재|아직|올해|이번)/.test(c);
    if (!cl.some(c => hasAge(c) && fut(c)) || !cl.some(c => hasAge(c) && !fut(c))) return t;
    return cl.filter(c => !(hasAge(c) && fut(c))).join('. ');
  }
  /* 다가올 나이만 말함('내년에 만 55세가 돼요'·'다음 달 생일에 만 55세예요'·'곧 만 55세가 될 거예요' — engine #248 PR #305 ChatGPT 재현 4건): 지금 나이로 읽지 않고 그 나이를 돌려줌(지금 나이를 되물음) */
  function futAgeOnly(t) {
    t = String(t || ''); if (!RE_AFUT.test(t) || ageOf(t) == null) return null;
    const cl = t.split(/(?<!\d)[.。]+\s*|[.。]+(?!\d)\s*|[!?！？]+\s*|\s*\n+\s*/).filter(c => c && c.trim())
      .flatMap(c => c.split(/(?:는데|은데|인데|지만|그런데|하지만|고\s+|[,，;]\s*|(?<=(?:예요|이에요|에요|입니다|이야|돼요|되요|됩니다|됐어요))\s+)/)).filter(c => c && c.trim());
    const hasAge = c => ageOf(c) != null, fut = c => RE_AFUT.test(c) && !/(지금|현재|아직|올해|이번)/.test(c);
    const futs = cl.filter(c => hasAge(c) && fut(c));
    return futs.length && !cl.some(c => hasAge(c) && !fut(c)) ? ageOf(futs[0]) : null;
  }
  /* 본인·배우자 나이를 따로(engine #248 PR #305 — '남편은 만 57세고 저는 만 54세예요'를 57세 한 사람으로, '저는 만 54세이고 아내가 만 57세예요'를 54세 한 사람으로 읽던 것).
     guide-core pensionRead 와 같은 규칙: 배우자 말 바로 뒤 나이는 배우자, 나머지 나이는 본인 */
  /* 배우자 말과 나이 사이 시점 말('남편은 지금 만 55세'·'남편은 다음 달에 만 55세가 돼요'·'남편은 보름 뒤에 만 55세') — 시점 말이 끼면 배우자 나이를 놓치던 것(engine #248 PR #311 ChatGPT 재현) */
  const RE_SPAGE = /(배우자|남편|아내|와이프|집사람|부인|신랑)\S{0,3}\s*(?:(?:지금|현재|올해|이미|벌써|내년|다음\s*(?:달|해|주)|내달|곧|(?:(?:\d+|한|두|세|석|네|넉|다섯|여섯|일곱|여덟|아홉|열|몇)\s*(?:일|주일?|달|개월|년)|반\s*년|보름|열흘|며칠|일주일)\s*(?:뒤|후))\S{0,2}\s*(?:생일\S{0,2}\s*)?)?(?:나이\S{0,2}\s*)?(?:만\s*)?(\d{2,3})\s*(?:세|살)/;
  /* 배우자 나이가 들어 있는 절이 다가올 시점('내년에 남편은 만 55세가 돼요')이면 지금 나이가 아님 → fut:1 (지금 배우자 나이로 쓰지 않음, engine #248 PR #311) */
  /* 같은 배우자 나이를 여러 번 말하면(engine #248 PR #324 ChatGPT 재현: '작년에 남편은 만 54세였어요. 지금 남편은 만 55세예요'·'내년에 남편은 만 55세가 돼요. 지금 남편은 만 54세예요')
     배우자 나이 절을 모두 보고 지금 절 > (지금 말이 없으면) 다가올 절 > 지난 절 순서로 고름. 배우자 나이 절은 모두 빼고 본인 나이를 읽음(뒤에 남은 배우자 나이를 본인 나이로 읽던 것) */
  /* 배우자 말이 나온 문장 안에서는 주어 없는 뒤 절도 배우자 이야기('남편은 작년엔 만 54세였고 지금은 만 55세예요'·'남편은 다음 달에 만 55세가 되는데 지금은 만 54세예요')
     — 본인 말(저는·제가·본인)이 나오면 거기서 멈춤. 문장을 넘어가지는 않음 */
  const RE_NOSP = /(배우자|남편|아내|와이프|집사람|부인|신랑)\S{0,3}\s*(?:는|은|가|이)?\s*(없|안\s*계|사별|이혼|돌아가)/;
  /* 나이 없이 혼인 상태만 고침('아니요, 전 미혼이에요'·'지금은 싱글이에요'·'지금은 이혼했어요' — engine #248 PR #351 ChatGPT 재현: 계산 메뉴로 빠지던 것).
     '혼자 살아요'는 같이 살지 않을 뿐 배우자가 있을 수 있어 넣지 않음(두 나이 유지) · '이혼하면'처럼 가정은 아님 */
  const RE_SINGLE = /(?<![가-힣])(?:미혼|싱글|독신|돌싱|1인\s*가구)(?=\s*(?:이|예|입|인|라|으로|$|[.,!~]))|이혼(?:했|해서|한\s*(?:상태|뒤|후|지)|하고\s*혼자)|사별(?:했|해서|한\s*(?:상태|뒤|후|지)|하고)/;
  const noSpNow = t => (RE_NOSP.test(t) || RE_SINGLE.test(t)) && !/(?:이혼|사별|없|돌아가|안\s*계)\S{0,3}(?:면|다면|을\s*경우|는\s*경우)/.test(t);   // '이혼하면 어떻게 돼요?'처럼 가정은 상태 정정이 아님
  const RE_SPW = /(배우자|남편|아내|와이프|집사람|부인|신랑)/, RE_SELFW = /(?<![가-힣])(저는|저도|제가|저\s|저,|나는|내가|본인|제\s*나이|제\s*쪽|이\s*쪽(?=\s*(?:은|는|도)))/;   /* '제 쪽은 만 53세'·'이쪽은 만 53세'도 본인 말(engine #248 PR #330 ChatGPT 재현) */
  /* 나이를 말한 뒤 '아니'로 고치면 고친 뒤 나이('저는 만 52세예요. 아니 제 나이는 만 53세예요' — 앞 52세가 남던 것, engine #248 PR #330) */
  function ageFix(t) {
    t = String(t || ''); const re = /(?:^|[\s.,，…!?])(?:아니|아니요|아니다|아니고|아 참|정정(?:할게요|하면)?)(?=[\s,，.…]|$)/g; let m, cut = -1;
    while ((m = re.exec(t))) cut = m.index + m[0].length;
    if (cut < 0) return t; const a = t.slice(0, cut), b = t.slice(cut);
    return ageOf(a) != null && ageOf(b) != null ? t.slice(0, cut).replace(/(?:만\s*)?\d{2,3}\s*(?:세|살)/g, ' ') + b : t;
  }
  function spouseAge(t) {
    t = String(t || ''); if (!RE_SPW.test(t)) return null;
    const SPL = /(?:는데|은데|인데|지만|그런데|하지만|고\s+|고요[,，]?\s*|[,，;]\s*|(?<=(?:예요|이에요|에요|입니다|이야|돼요|되요|됩니다|됐어요))\s+)/;
    const NOWW = /(지금|현재|아직|올해|이번|이미|벌써|이제)/, all = [];
    t.split(/(?<!\d)[.。]+\s*|[.。]+(?!\d)\s*|[!?！？]+\s*|\s*\n+\s*/).filter(c => c && c.trim()).forEach(sent => {
      const i = sent.search(RE_SPW); if (i < 0 || RE_NOSP.test(sent)) return;   // '남편은 없어요 만 60세예요' — 배우자 없음이면 뒤 나이는 본인
      let carry = true; const pre = (sent.slice(0, i).split(SPL).pop() || '');   // 배우자 말 앞 시점 말('작년엔 아내가…'·'내년에 남편은…')
      sent.slice(i).split(SPL).filter(c => c && c.trim()).forEach((c, k) => {
        if (!carry) return;
        const tc = k ? c : pre + c;
        const m = RE_SPAGE.exec(c), self = RE_SELFW.test(c) && !RE_SPW.test(c.replace(RE_SELFW, ''));
        if (self && !m) { carry = false; return; }
        let sp = null, cut = c;
        if (m) { sp = +m[2]; if (ageOf(c.replace(m[0], ' ')) != null) cut = m[0]; }   // 같은 절에 본인 나이가 따로 있으면 배우자 나이 부분만
        else { const a = ageOf(c); if (a != null) sp = a; }
        if (sp == null) return;
        all.push({ sp, cut, fut: RE_AFUT.test(tc) && !NOWW.test(tc), past: RE_TPAST.test(tc) && !NOWW.test(tc) });
        if (self) carry = false;
      });
    });
    if (!all.length) return null;
    const nows = all.filter(x => !x.fut && !x.past), futs = all.filter(x => x.fut);
    const pick = nows.length ? nows[nows.length - 1] : futs.length ? futs[0] : all[all.length - 1];
    let rest = t; all.forEach(x => { rest = rest.replace(x.cut, ' '); });
    return { sp: pick.sp, fut: pick.fut ? 1 : 0, rest: ageFix(rest) };
  }

  /* ---------- 금액 역할(공용 조건표 asst-deal-scope) ---------- */
  const DSC_ = () => root.JDJ_DSCOPE || (typeof require === 'function' ? (() => { try { return require('./asst-deal-scope.js'); } catch (e) { return null; } })() : null);
  const GC_ = () => root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null);
  /* 상담 카드가 매매가로 보는 금액 자리 모양(예전과 같음): 'N억 + 이면·에·짜리·집·건물·상가·정도·매입…' 과 'N억 + 쉼표·월세·끝' */
  const PRICE_SHAPES = [/(\d+(?:\.\d+)?\s*억(?:\s*\d+\s*천?\s*만?)?)\s*(?:원\s*)?(?:짜리\s*)?(?:이면|에|인|짜리|집|건물|상가|아파트|빌딩|꼬마\s*빌딩|통\s*건물|오피스텔|토지|땅|으로|정도|매입|매수|매매)/g, /(\d+(?:\.\d+)?\s*억(?:\s*\d+\s*천?\s*만)?)(?=\s*(?:원\s*)?(?:[,·]|월세|임대료|$))/g];
  /** 문장의 매매가 → { v(만 원)|null, occ(공용 표로 금액 자리를 읽었으면 true) }
      ① 이름 붙은 매매가(매매가·매입가·가격·집값 …) ② 매매가 모양 자리 중 공용 표 역할이 매매가이거나 역할이 없는 첫 자리 — 소득·현금·예산·대출·원리금·보증금 자리는 건너뜀(문장 끝까지 모든 자리) */
  function priceAt(t) {
    const D = DSC_(), G = GC_(); if (!D || !D.amountsOf || !G || !G.moneys) return { v: null, occ: false };
    try {
      const raw = String(t || '').replace(/\s+/g, ' ').trim(), am = D.amountsOf(raw, G);
      const named = am.filter(a => a.role === 'price' && !a.unclear && /^(매매가|매매|가격|집값|매수가|매입가|분양가|시세|호가)$/.test(a.lab || ''));
      if (named.length) return { v: named[named.length - 1].v, occ: true };
      for (const re of PRICE_SHAPES) { re.lastIndex = 0; let m;
        while ((m = re.exec(raw))) { const a = am.find(x => x.i != null && x.i >= m.index && x.i < m.index + m[1].length + 1);
          if (a && (a.unclear || (a.role && a.role !== 'price'))) continue;   // 이 자리 금액은 다른 역할(소득 '연봉은 약 1억 정도' 등)
          return { v: a ? a.v : man(m[1]), occ: true }; } }
      return { v: null, occ: true };
    } catch (e) { return { v: null, occ: false }; }
  }
  /* ---------- 조건 읽기(앞 조건과 합침) ---------- */
  function slotsOf(t, s0) {
    const s = Object.assign({}, s0 || {}), f = flat(t);
    const v = (k, x) => { if (x != null && isFinite(x) && x > 0) s[k] = x; };
    v('cash', after(t, '(?:현금|가진\\s*돈|모은\\s*돈|자기\\s*자금|여윳돈)'));
    v('loan', after(t, '(?:대출(?:금)?|빚)'));
    // 명시적으로 대출을 없애거나 0원으로 정정하면 이전 금액을 보존하지 않음.
    if (/(?:대출(?:금)?|빚)\s*(?:은|이|을|를|도)?\s*(?:0\s*(?:원|만\s*원|만원|억)?(?=\s|$|으로|으로는|이야|이에요|입니다)|없(?:어|음|이|는|습니다|어요)|없이)/.test(t)) s.loan = 0;
    v('rent', after(t, '(?:월세|임대료|월\\s*임대료)'));
    /* '월 300 받으면'·'월 250씩 들어와' — 월세 말 없이 월 금액 + 받다(실제 AI 대량 시험 12/10 M2113 '8억짜리 상가 보증금 5천만에 월 300 받으면 수익률') */
    if (s.rent == null) { const mr = /월\s*(\d[\d,]*)\s*(만)?\s*원?\s*(?:씩\s*)?(?:을|를)?\s*(?:받|들어오|들어와|나오|나와)/.exec(t); if (mr) v('rent', man(mr[1] + '만')); }
    /* '월세 0원으로 수정'·'월세 없어' — 0원 정정은 앞 월세를 지움(v 는 0을 버려 앞 300만이 남던 것, engine #278) */
    if (/(?:월세|임대료)\s*(?:는|은|를|을|가|이|도)?\s*(?:0\s*(?:원|만\s*원)?(?=\s|$|으로|이야|이에요|입니다)|없(?:어|음|이|는|습니다|어요)|안\s*(?:받|나와|나오))/.test(t)) { delete s.rent; s.rent0 = 1; } else if (s.rent > 0) delete s.rent0;
    /* 필요한 생활비: '월 500만 필요'·'생활비 월 400' — '연금 월 150만 원으로 생활비가 부족'의 150은 받는 돈이라 아님 */
    { const nd = /월\s*(\d[\d,]*)\s*만?\s*원?\s*(?:이|은|정도|쯤)?\s*(?:필요|있어야|들어|써|쓰)/.exec(t) || /생활비\s*(?:는|가|로|를)?\s*(?:월\s*)?(\d[\d,]*)\s*만/.exec(t); if (nd) v('need', man(nd[1] + '만')); }
    /* 매매가 — 금액이 나온 자리마다 역할을 정하는 공용 조건표(asst-deal-scope amountsOf: AI 도구 인자·조건표·규칙 안내와 같은 표)로(calc #385, ChatGPT 독립 검증 12/20 02:33):
       '연봉은 약 1억 정도'(어림 말)·문장 안 여러 금액(첫 금액만 보던 것)·같은 금액이 다른 역할로 또 나오는 말('구로구 5억에 상가 매입, 현금 5억')을 금액 자리마다 따로.
       이름 붙은 매매가('매매가 10억')가 먼저, 소득·현금·예산·대출·원리금·보증금 자리의 금액은 매매가가 아님 */
    { const PR = priceAt(t); if (PR.v != null) v('price', PR.v);
      else if (!PR.occ) {   /* 공용 표가 없을 때(모듈을 못 불러옴)만 예전 낱말 규칙 — 금액 자리 앞 낱말로만 막음 */
        const NOT_PRICE = /(대출|빚|현금|월세|보증금|전세|연봉|연\s*소득|소득|월급|수입|예산|원리금|상환액|납입액)\s*(?:은|는|이|가|도)?\s*(?:약\s*|대략\s*)?$/;
        const RX = [/(\d+(?:\.\d+)?\s*억(?:\s*\d+\s*천?\s*만?)?)\s*\s*(?:원\s*)?(?:짜리\s*)?(?:이면|에|인|짜리|집|건물|상가|아파트|빌딩|으로|정도|매입|매수|매매)/g, /(\d+(?:\.\d+)?\s*억(?:\s*\d+\s*천?\s*만)?)(?=\s*(?:원\s*)?(?:[,·]|월세|임대료|$))/g];
        for (const re of RX) { let m, hit = null; while ((m = re.exec(t))) { if (!NOT_PRICE.test(t.slice(Math.max(0, m.index - 14), m.index))) { hit = m; break; } } if (hit) { v('price', man(hit[1])); break; } } } }
    const sg = /(?<!공)시가\s*(\d+(?:\.\d+)?\s*억)/.exec(t); if (sg) v('price', man(sg[1]));
    /* 공시가격(주택연금 12억 기준) — 비서가 되물은 '공시가격 8억이야'를 매매가가 아닌 공시가격으로(engine #248 PR #351 확인 중: 계산 메뉴로 빠지던 것) */
    { const pb = /공시\s*가격?\S{0,3}\s*(?:은|는|이|가)?\s*(?:약\s*|대략\s*)?(\d+(?:\.\d+)?\s*억(?:\s*\d+\s*천?\s*만)?)/.exec(t); if (pb) v('pub', man(pb[1])); }
    if (/공시\s*가(?:격)?\s*(?:은|는|이|가)?\s*(?:잘\s*)?(?:몰라(?:요)?|모르겠(?:어요|습니다)|모릅니다)(?=\s|[.!?。]|$)/.test(t)) delete s.pub;
    const pubCorrection = /공시\s*가(?:격)?\s*(?:은|는|이|가)?\s*(\d+(?:\.\d+)?\s*억(?:\s*\d+\s*천?\s*만)?\s*(?:원\s*)?(?:이|가)?\s*)?아니(?:라|에요|예요|에|고|요|다|었어요|ㅂ니다)/.exec(t);
    if (pubCorrection) {
      delete s.pub;
      const replacement = /^\s*(\d+(?:\.\d+)?\s*억(?:\s*\d+\s*천?\s*만)?)/.exec(t.slice(pubCorrection.index + pubCorrection[0].length));
      if (pubCorrection[1] && replacement) v('pub', man(replacement[1]));
    }
    /* '매매가 10억으로 바꿔줘'·'가격은 10억' — 이름 붙은 새 매매가는 앞 값을 바꿈(engine #278: 앞 8억이 남던 것) */
    { const pn = /(?<!공시\s*)(?:매매\s*가격?|매입\s*가격?|가격|집값|건물\s*값|상가\s*값)\s*(?:은|는|을|를|이|가|도)?\s*(\d+(?:\.\d+)?\s*억(?:\s*\d+\s*천?\s*만)?)/.exec(t); if (pn) v('price', man(pn[1])); }
    const va = /공실\s*(\d+|한|두|세|네|다섯|여섯)\s*(달|개월)/.exec(t); if (va) s.vac = /\d/.test(va[1]) ? +va[1] : KNUM[va[1]];
    if (/공실\s*(없|0)/.test(t)) s.vac = 0;
    const ld = /대지\s*(?:면적\s*)?(\d+(?:\.\d+)?)\s*평/.exec(t); if (ld) s.land = +ld[1];
    const ar = /(\d{2})\s*평\S{0,2}\s*(?:에서|→|->)\s*(\d{2})\s*평/.exec(t); if (ar) { s.from = +ar[1]; s.to = +ar[2]; }
    const rt = /(?:금리|이자)\s*(?:연\s*)?(\d+(?:\.\d+)?)\s*%/.exec(t); if (rt) s.rate = +rt[1];
    if (/무주택|집\s*없/.test(f)) s.own = 'none';
    const tn = nowText(t), RE_STAY = /(안\s*팔|팔지\s*않|팔기\s*싫|계속\s*살|그대로\s*살|살면서|떠나기\s*싫|이사\s*(안|가기\s*싫))/;
    if (RE_STAY.test(tn)) { s.stay = 1; if (tn !== t && !RE_JEONSE.test(tn)) s.toJeonse = 0; }   // 은퇴: 집을 팔지 않고 계속 살기(engine #174 D)
    if (/((혼인\s*신고|결혼)\s*(은|을|도)?\s*(아직|전|안\s*했|예정|앞두)|아직\s*(혼인|결혼)|예비\s*(신혼|부부))/.test(t)) s.premar = 1;   // 청약: 혼인신고 전(engine #174 A)
    /* engine #174 후속(ChatGPT PR #243 A7·A8·A9·A11·C6·D6·D8): 청약통장 없음·일반공급 전환·시도 전환·공고 전·재건축 전환·나이·집 판 뒤 전세 */
    if (RE_NOBANK.test(t)) s.nobank = 1; else if (/통장.{0,8}(있어|있고|만들었|가입했)/.test(t)) s.nobank = 0;
    if (RE_GEN.test(tn)) s.gen = 1; else if (/(생애\s*최초|신혼\s*부부|특별\s*공급|특공)/.test(tn)) s.gen = 0;
    { const mt = RE_METRO.exec(t) || RE_METRO2.exec(t); const m3 = RE_METRO3.exec(t); if (mt) s.metro = mt[1]; else if (m3) s.metro = m3[2]; }
    if (RE_NONOTICE.test(t)) s.nonotice = 1;
    { const z = zoneState(t); if (z) { s.zoneOff = +(z === 'off'); s.zoneKeep = +(z === 'keep'); s.zonePend = +(z === 'pend'); } }
    if (/재건축/.test(t) && (!/재개발/.test(t) || /재개발.{0,6}(아니|아닌|말고)/.test(t))) s.rebuild = 1; else if (/재개발/.test(t) && /재건축.{0,6}(아니|아닌|말고)/.test(t)) s.rebuild = 0;
    { const SP = spouseAge(t), fa = futAgeOnly(SP ? SP.rest : t), ag = fa ? null : ageOf(nowText(ageText(SP ? SP.rest : ageFix(t))));
      if (SP && SP.fut) { if (!s.sp) s.spFut = SP.sp; delete s.spNone; } else if (SP) { s.sp = SP.sp; delete s.spFut; delete s.spNone; }
      if (fa) { if (!s.age) s.ageFut = fa; /* 앞에서 지금 나이를 이미 말했으면 그대로 */ } else if (ag) { s.age = ag; delete s.ageFut; }
      /* '아니, 배우자가 없어요'·'이혼해서 지금 배우자가 없어요'·'사별해서…' — 앞서 말한 배우자 나이(지금·다가올)를 지움(engine #248 PR #344: 배우자 57세가 남아 '나이 기준은 맞아요'라 하던 것) */
      if (!SP && noSpNow(t)) { delete s.sp; delete s.spFut; s.spNone = 1; } }   // spNone: 배우자 없음 — 본인 나이만으로 판단하고 배우자 나이를 다시 묻지 않음(engine #248 PR #351)
    if (RE_JEONSE.test(tn)) { s.toJeonse = 1; if (tn !== t && !RE_STAY.test(tn)) s.stay = 0; }
    if (RE_NOHF.test(t)) s.noHf = 1;
    const rg = /([가-힣]{1,4}(?:구|시|군))(?=\s|$|의|에|은|는|입주|공급)/.exec(t); if (rg && !/^(어느|우리|무슨|이|그)/.test(rg[1])) s.region = rg[1];
    return s;
  }

  /* ---------- 청약 가점 바로 계산(대표 12/9 '청약 가점 계산해줘'가 소식 카드 '디에이치 반포124 청약 전에 볼 것'으로 가던 것) ----------
     가점 = 무주택 기간(최대 32) + 부양가족(최대 35) + 청약통장 기간(최대 17). 점수는 청약 가점 계산기(chungyak/cy-engine.js CY)와 같은 함수로:
     무주택 기간 N년 → 만 30세가 N년 전인 생년월일로 CY.homeless(같은 '1년마다 2점' 구간), 부양가족 → CY.dependents, 통장 → CY.accScore(개월).
     세 값 중 이미 말한 것(이번 문장·앞선 대화·되물음 답)은 다시 묻지 않고, 모자란 것만 한 번에 되묻기 */
  const RE_GAJUM = /가점/;
  const RE_GAJUM_DO = /(계산|몇\s*점|얼마|알려|확인|나와|나오|나올|구해|따져|봐\s*줘|봐줘|매겨|되나|될까|돼\?|어떻게\s*돼|높|낮|점수)/;
  const RE_GAJUM_NOT = /(올리|높이는|높이려|높일|올릴|커트|컷|당첨\s*(선|권|가능\s*(한|단지))|넣을|찾아|단지|공고|분양가|특공|특별\s*공급|추첨)/;
  /** 가점 계산을 바로 묻는 문장인지 */
  /* 생년월일·혼인신고일·통장 가입일처럼 날짜를 말하면 날짜 단위로 정확히 계산하는 청약 상담(길잡이 cy_where — 같은 계산기 엔진)으로 */
  const RE_CY_DATE = /((19|20)\d\d\s*[년.\-/]|\d{2}\s*년\s*\d{1,2}\s*월\s*생|\d{2,4}\s*년\s*생|\d{2,4}\s*년생|생년월일|혼인\s*신고\s*(일|날|는|은|했|를)|\d{4}\s*\.\s*\d)/;
  const gajumAsk = t => RE_GAJUM.test(t) && (RE_GAJUM_DO.test(t) || flat(t).replace(/[?？!.~]/g, '').length <= 8) && !RE_GAJUM_NOT.test(t) && !RE_CY_DATE.test(t);
  const NUMW = '(\\d+|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)';
  const numW = w => /\d/.test(w) ? +w : ({ 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 })[w];
  /** 문장에서 가점 세 값 → { own:'none'|'yes', homeY, deps, accM, noAcc, young } (말하지 않은 것은 없음) */
  function cyVals(text) {
    const t = String(text || ''), v = {};
    if (/(무주택|집\s*(이|은)?\s*없|집\s*없이)/.test(t)) v.own = 'none';
    if (/((집|주택)\s*(이|을|은|도)?\s*(있어|있고|있는|있습|가지고|갖고|보유)|1\s*주택|유주택|다주택|집\s*한\s*채)/.test(t) && !/(없|무주택)/.test(t)) v.own = 'yes';
    let m = new RegExp('(?:무주택|집\\s*없(?:이|은\\s*지|는\\s*지|었던|던))\\s*(?:기간\\s*)?(?:은|이|는|도)?\\s*(?:약\\s*)?' + NUMW + '\\s*(년|개월|달)').exec(t)
      || new RegExp(NUMW + '\\s*(년|개월|달)\\s*(?:째|동안|간|넘게|정도|넘은|된)?\\s*(?:무주택|집\\s*없)').exec(t);
    if (m) { const n = numW(m[1]); v.homeY = m[2] === '년' ? n : Math.floor(n / 12); v.own = 'none'; }
    if (/무주택\s*(기간\s*)?(이|은)?\s*(15\s*년\s*(이상|넘))/.test(t)) v.homeY = 15;
    if (/(만\s*)?30\s*(세|살)\s*(전|미만|안\s*됐|안\s*넘)|20\s*대\s*(미혼|싱글)/.test(t)) { v.young = 1; v.homeY = 0; if (!v.own) v.own = 'none'; }
    m = new RegExp('부양\\s*가족\\s*(?:은|이|수는|수|도)?\\s*(?:약\\s*)?' + NUMW + '\\s*명').exec(t) || new RegExp(NUMW + '\\s*명\\s*(?:을|이)?\\s*부양').exec(t)
      || new RegExp('부양\\s*가족[^0-9.,]{0,16}?' + NUMW + '\\s*명').exec(t);   // '부양가족은 아내랑 아이 하나라 2명이에요'
    if (m) v.deps = numW(m[1]);
    if (/부양\s*가족\s*(은|이|도)?\s*(없|0\s*명)|(혼자|1\s*인\s*가구|싱글)(\s|이|예요|에요|라|입니다|$)/.test(t)) v.deps = 0;
    m = new RegExp('(?:청약\\s*)?(?:통장|저축)\\s*(?:가입\\s*)?(?:기간\\s*)?(?:은|이|는|도)?\\s*(?:가입\\s*(?:한\\s*지|한지)?\\s*)?(?:약\\s*)?' + NUMW + '\\s*(년|개월|달)').exec(t)
      || new RegExp(NUMW + '\\s*(년|개월|달)\\s*(?:째|동안|간|넘게|정도|넘은|된)?\\s*(?:된\\s*)?(?:청약\\s*)?(?:통장|저축)').exec(t);
    if (m) { const n = numW(m[1]); v.accM = m[2] === '년' ? n * 12 : n; }
    if (/(통장|저축)\s*(은|이|도)?\s*(15\s*년\s*(이상|넘))/.test(t)) v.accM = 180;
    if (RE_NOBANK.test(t)) { v.noAcc = 1; delete v.accM; }
    return v;
  }
  /** 되물은 뒤 '7년, 2명, 10년'처럼 낱말 없이 숫자만 — 물은 순서대로 */
  function cyBare(text, need) {
    const t = String(text || ''), v = {};
    const toks = [...t.matchAll(new RegExp(NUMW + '\\s*(년|개월|달|명)', 'g'))].map(m => ({ n: numW(m[1]), u: m[2] }));
    const yrs = toks.filter(x => x.u !== '명'), ppl = toks.filter(x => x.u === '명');
    if (ppl.length && need.indexOf('deps') >= 0) v.deps = ppl[0].n;
    const ys = need.filter(k => k === 'home' || k === 'acc');
    ys.forEach((k, i) => { const x = yrs[i]; if (!x) return; if (k === 'home') { v.homeY = x.u === '년' ? x.n : Math.floor(x.n / 12); v.own = 'none'; } else v.accM = x.u === '년' ? x.n * 12 : x.n; });
    if (!toks.length && /^(없어요?|없음|없습니다|0)$/.test(t.trim()) && need.length === 1) { if (need[0] === 'deps') v.deps = 0; if (need[0] === 'acc') v.noAcc = 1; if (need[0] === 'home') v.own = 'yes'; }
    return v;
  }
  const cyHas = v => v && (v.own || v.homeY != null || v.deps != null || v.accM != null || v.noAcc || v.young);
  const CYE_ = o => (o && o.CYE) || root.JDJ_CYE || (typeof require === 'function' ? (() => { try { return require('../chungyak/cy-engine.js'); } catch (e) { return null; } })() : null);
  const isoOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  function cyScore(t, s, opt) {
    const E = CYE_(opt), CY = E && E.CY;
    const need = [];
    if (s.own !== 'yes' && s.homeY == null) need.push('home');
    if (s.deps == null) need.push('deps');
    if (s.accM == null && !s.noAcc) need.push('acc');
    const LBL = { home: '무주택 기간', deps: '부양가족 수', acc: '청약통장 가입 기간' };
    const known = [s.own === 'yes' ? '집 있음(무주택 기간 0점)' : s.homeY != null ? `무주택 ${s.homeY}년` : '', s.deps != null ? `부양가족 ${s.deps}명` : '', s.noAcc ? '청약통장 없음' : s.accM != null ? `통장 ${s.accM >= 12 ? Math.floor(s.accM / 12) + '년' + (s.accM % 12 ? ' ' + (s.accM % 12) + '개월' : '') : s.accM + '개월'}` : ''].filter(Boolean);
    if (need.length) {
      const ex = need.map(k => k === 'home' ? '무주택 7년' : k === 'deps' ? '부양가족 2명' : '통장 10년').join(', ');
      return out('cyscore', Object.assign({}, s, { need }), {
        say: known.length ? `말씀하신 ${J(known.join(' · '), '은', '는')} 그대로 쓸게요.` : '',
        ask: { t: `청약 가점을 계산해 드릴게요. ${need.map(k => LBL[k]).join(' · ')}만 알려 주세요(예: ${ex}).`,
          why: WHY + '가점은 무주택 기간(최대 32점)·부양가족(최대 35점)·청약통장 기간(최대 17점)을 더한 점수라, 하나만 달라도 넣을 수 있는 단지가 달라져요'
            + (need.indexOf('home') >= 0 ? ' · 무주택 기간은 만 30세(그 전에 혼인신고했으면 혼인신고일)부터 세요' : '') + (need.indexOf('deps') >= 0 ? ' · 부양가족은 본인을 빼고 등본에 함께 오른 배우자·자녀·부모 수예요' : ''),
          quick: [q(ex, ex), q(need.map(k => k === 'home' ? '무주택 3년' : k === 'deps' ? '부양가족 없음' : '통장 2년').join(', '), '다른 예')].concat(need.indexOf('home') >= 0 ? [q('집이 있어요', '집이 있어요')] : []) }, links: [L.cy] });
    }
    if (!CY) return out('cyscore', s, { card: { head: '청약 가점은 계산기 화면에서 바로 볼 수 있어요', ex: `말씀하신 ${known.join(' · ')}을 넣어 보세요.` }, links: [L.cy] });
    const today = opt && opt.today ? new Date(String(opt.today).slice(0, 10) + 'T00:00:00') : new Date(new Date().toDateString()), ref = CY.d8(isoOf(today));   // 계산기 total() 과 같은 기준일 모양(Date)
    /* 무주택 N년: 만 30세가 된 날이 오늘에서 N년 전인 생년월일 → 계산기와 같은 함수(CY.homeless) */
    const hy = Math.max(0, Math.min(40, s.homeY || 0)), b = new Date(today); b.setFullYear(b.getFullYear() - 30 - hy);
    const H = s.own === 'yes' ? CY.homeless({ own: true }, ref) : s.young ? { pts: 0, why: '만 30세 전 미혼이면 무주택 기간 점수는 0점이에요(혼인신고를 했으면 혼인신고일부터 세요).' } : CY.homeless({ own: false, birth: isoOf(b) }, ref);
    const D = CY.dependents(Math.max(0, Math.min(10, s.deps || 0)), ref);
    const am = s.noAcc ? null : Math.max(0, s.accM || 0), Cp = s.noAcc ? 0 : CY.accScore(am);
    const sum = H.pts + D.pts + Cp;
    const hTxt = s.own === 'yes' ? '집 있음' : s.young ? '만 30세 전' : hy >= 15 ? '15년 이상' : hy === 0 ? '1년 미만' : `${hy}년 이상`;
    const aTxt = s.noAcc ? '통장 없음' : am >= 180 ? '15년 이상' : am < 6 ? '6개월 미만' : am < 12 ? '6개월 이상' : `${Math.floor(am / 12)}년 이상`;
    return out('cyscore', s, { card: { head: `청약 가점은 84점 만점에 ${sum}점이에요`,
      nums: [{ k: '무주택 기간', v: `${H.pts}점`, s: `${hTxt} · 최대 32점` }, { k: '부양가족', v: `${D.pts}점`, s: `${D.cnt >= 6 ? '6명 이상' : (s.deps || 0) + '명'} · 최대 35점` }, { k: '청약통장', v: `${Cp}점`, s: `${aTxt} · 최대 17점` }],
      ex: (s.noAcc ? '청약통장이 없으면 가점제 일반공급에 넣을 수 없어요(가입 뒤 지역·면적별 기간을 채워야 1순위). ' : '')
        + (s.own === 'yes' ? '집이 있으면 무주택 기간이 0점이고, 민영주택 가점제는 무주택 세대만 넣을 수 있어요(추첨제는 지역·공고별로 가능). ' : '')
        + `넣은 값: ${known.join(' · ')}. 청약 가점 계산기와 같은 계산이에요. 생년월일·혼인신고일·통장 가입일로 넣으면 날짜 단위로 더 정확해요.`,
      asOf: '근거: 주택공급에 관한 규칙 별표1(가점제 점수표)' },
      links: [L.cy, L.bun], next: '이 점수로 무엇을 볼까요?',
      quick: [q(`내 가점 ${sum}점으로 당첨 가능한 청약 알려줘`, '넣을 만한 청약 보기'), q('특별공급 자격 되나요?', '특별공급 자격'), q('가점 올리는 방법은?', '가점 올리는 방법')] });
  }

  /* ---------- ③ 주제별 답 ---------- */
  const L = { loan: { t: '대출 한도 계산', href: 'loan/' }, cy: { t: '청약 가점 계산', href: 'chungyak/' }, bun: { t: '분양·청약 일정 보기', href: 'bunyang/' }, buy: { t: '내 예산으로 살 수 있는 집', href: 'buy/' },
    jeonse: { t: '전월세 비교 계산', href: 'jeonse/' }, villaCalc: { t: '분담금 계산기', href: 'villa/calc/' }, zone: { t: '정비구역 단계 지도', href: 'villa/zone/' }, villa: { t: '재개발·빌라 체크', href: 'villa/' },
    land: { t: '이 땅 사도 될까 점검', href: 'land/' }, eum: { t: '토지이음(토지이용계획)', href: 'https://www.eum.go.kr/', ext: 1 }, apply: { t: '청약홈 공고 보기', href: 'https://www.applyhome.co.kr/', ext: 1 },
    weekly: { t: '주간 실거래 동향', href: 'weekly/' }, cmp: { t: '단지 비교 리포트', href: 'ask/' }, gift: { t: '증여 시기 계산', href: 'solve/?s=gift_when&from=chat' }, map: { t: '지도에서 시세 보기', href: 'map/' },
    rtms: { t: '국토교통부 실거래가 공개', href: 'https://rt.molit.go.kr/', ext: 1 }, hf: { t: '주택연금(한국주택금융공사)', href: 'https://www.hf.go.kr/', ext: 1 }, pubp: { t: '부동산 공시가격 알리미', href: 'https://www.realtyprice.kr/', ext: 1 } };
  const out = (topic, s, o) => Object.assign({ topic, pend: { topic, s, at: Date.now(), n: 0 } }, o);
  const q = (t, label) => ['~' + t, label || t];

  function bun(t, s, subj) {
    const S = subj && subj.kind === 'bun' ? subj : null, nm = S ? S.name : '이 분양 단지', price = s.price || (S && S.price) || null;
    const facts = [];
    if (S && S.unit) facts.push({ k: '분양가(보도 기준)', v: `3.3㎡당 ${S.unit.toLocaleString('ko-KR')}만 원`, s: '' });
    if (price) facts.push({ k: `${S && S.band ? '전용 ' + S.band : '예상 분양가'}`, v: `약 ${won(price)}대`, s: '보도 기준 — 공고 전 확정 아님' });
    const when = /(언제|일정|날짜|공고|몇\s*월)/.test(t) && !/(현금|돈|자금|가능|자격)/.test(t);
    if (when) return out('bun', s, { subj: S, card: { head: `${nm} 청약 일정`, ex: `청약 날짜(특별공급·1순위·당첨자 발표)는 청약홈 입주자모집공고가 기준이에요. 공고가 나오기 전 날짜는 확정이 아니어서, 집예보 분양 화면에서 공고가 올라오는 대로 날짜를 보여 드려요.`, nums: facts.slice(0, 2), asOf: '청약 일정 기준: 청약홈 입주자모집공고' },
      links: [L.bun, L.apply], next: '일정 전에 미리 확인해 두면 좋은 것도 볼까요?', quick: [q('나도 청약 가능해?', '내 청약 자격 확인'), q('현금으로 얼마가 필요해?', '필요한 현금')] });
    if (/(다른\s*(곳|데|단지)|부족하면|모자라면|대안)/.test(t)) {
      const c = s.cash;
      return out('bun', s, { subj: S, card: { head: c ? `현금 ${won(c)}으로 볼 수 있는 다른 길` : '자금이 모자랄 때 볼 수 있는 다른 길',
        ex: `${J(price ? `${nm}(약 ${won(price)}대)` : nm, '이', '가')} 부담되면 세 가지를 나란히 보세요. 분양가가 현금과 대출 가능 금액 안에 드는 다른 분양 단지, 같은 돈으로 살 수 있는 기존 아파트, 그리고 청약 가점으로 노릴 수 있는 공급 유형이에요.`,
        ex2: [['분양 예정·청약 중 단지', c ? `분양가 ${won(c)} + 대출 안인 곳` : '분양가·지역으로 고르기'], ['기존 아파트', '현금 + 대출로 살 수 있는 단지'], ['청약 가점', '가점·특별공급으로 노릴 곳']] },
        links: [L.bun, L.buy, L.cy], next: '어느 쪽부터 볼까요?', quick: [q(c ? `현금 ${won(c).replace(/ 원$/, '')}으로 살 수 있는 아파트` : '내 예산으로 살 수 있는 아파트', '기존 아파트 보기'), q('청약 가점 계산해 줘', '청약 가점')] });
    }
    if (s.cash && price) {
      const gap = price - s.cash;
      return out('bun', s, { subj: S, card: { head: gap > 0 ? `현금 ${won(s.cash)}이면 분양가까지 약 ${won(gap)} 모자라요` : `현금 ${won(s.cash)}이면 분양가(약 ${won(price)}대)를 현금으로 낼 수 있어요`,
        nums: [{ k: '예상 분양가', v: `약 ${won(price)}대` }, { k: '말씀하신 현금', v: won(s.cash) }].concat(gap > 0 ? [{ k: '모자라는 돈', v: `약 ${won(gap)}` }] : []),
        ex: `${nm} 기준이에요.${s.own === 'none' ? ' 무주택이면 청약 자격의 첫 조건은 맞아요. 청약통장 가입 기간·예치금, 해당 지역 거주 요건은 공고문으로 확인해야 해요.' : ''}${gap > 0 ? ' 모자라는 돈은 보통 잔금 때 주택담보대출로 채우는데, 규제지역·소득(DSR)·대출 최대 금액 규칙에 따라 다 빌리지 못할 수 있어요. 계약금·중도금 일정도 공고문에서 확인하세요.' : ''}`,
        asOf: '분양가는 보도 기준 — 입주자모집공고 확정 전' },
        links: [L.loan, L.bun], next: '다음으로 무엇을 볼까요?', quick: [q('대출 한도도 계산해 줘', '대출로 채울 수 있는지'), q('자금 부족하면 다른 곳은?', '예산에 맞는 다른 곳')] });
    }
    return out('bun', s, { subj: S, card: { head: `${nm} 청약 전에 볼 것 세 가지`, nums: facts.slice(0, 2),
      ex: '① 자격: 무주택 세대인지, 청약통장 가입 기간·예치금, 해당 지역 거주 요건(공고문 기준) ② 가점: 무주택 기간·부양가족·통장 기간(최대 84점) ③ 돈: 계약금·중도금·잔금 일정과 잔금 대출 가능 금액',
      asOf: '근거: 주택공급에 관한 규칙 · 분양가는 보도 기준' },
      ask: { t: '무주택인지, 계약·잔금에 쓸 수 있는 현금이 얼마인지 알려 주시면 모자라는 돈을 바로 계산해 드려요.', why: WHY + '분양가에서 현금을 뺀 만큼 대출이나 다른 돈이 필요해서, 현금에 따라 가능 여부가 크게 달라져요',
        quick: [q('무주택이고 현금 10억 있어', '현금 10억'), q('무주택이고 현금 20억 있어', '현금 20억')] }, links: [L.cy, L.bun] });
  }

  /* 민영주택 청약 예치금(주택공급에 관한 규칙 별표2 — 85㎡ 이하 기준, 만 원). 서울·부산이 같은 칸이에요 */
  const DEP85 = { 서울: 300, 부산: 300, 대구: 250, 인천: 250, 광주: 250, 대전: 250, 울산: 250 };
  function cyFollow(t, s) {
    const CHK = /(무엇부터|뭐부터|어디서|확인|순서|준비)/;
    /* '전에는 특공, 오늘부터 일반공급으로 준비할래요' — 묻지 않은 정정 문장은 '준비' 말이 있어도 확인 순서가 아니라 바뀐 공급 유형 안내부터(engine #248 PR #299) */
    const fix = nowText(t) !== t && !/(무엇부터|뭐부터|어디서|확인|순서|\?)/.test(t);
    /* 청약통장 없음(engine #174 A7) — 특별공급도 통장이 있어야 해요. 결혼할 분·배우자 통장으로 넣는 길을 함께 */
    if ((/(통장|저축)/.test(t) || RE_NOBANK.test(t)) && s.nobank) return out('cy', s, { card: { head: '청약통장이 없으면 지금은 특별공급도 신청할 수 없어요',
      ex: '신혼부부·생애최초 같은 특별공급도 입주자모집공고일 기준으로 주택청약종합저축에 가입한 지 6개월이 지나야 해요. 공공(국민주택)은 납입 6회 이상, 민영주택은 지역·면적별 예치금도 채워야 하고요. 오늘 가입하면 6개월 뒤 공고부터 넣을 수 있어요. 배우자(또는 결혼할 분)에게 통장이 있으면 그분 이름으로 신청할 수 있는지도 공고에서 확인해 보세요.',
      asOf: '근거: 주택공급에 관한 규칙(특별공급 청약통장 요건) · 단지별 입주자모집공고' },
      ask: { t: '배우자(또는 결혼할 분)에게는 청약통장이 있나요?', why: WHY + '그분 통장이 조건을 채우면 6개월을 기다리지 않고 그분 이름으로 이번 공고에 넣을 수 있는지가 달라져요', quick: [q('배우자는 통장이 있어', '배우자는 있어요'), q('둘 다 없어', '둘 다 없어요')] }, links: [L.apply, L.cy] });
    /* 시·도 바꾸기(engine #174 A9) — 해당 지역 거주 요건·예치금이 달라져요. 규제지역 여부는 날마다 바뀔 수 있어 공고문 기준으로 */
    if (s.metro && (/(바꿀|바꾸|변경|정정|으로|로\s|로$|에서)/.test(t) || RE_METRO2.test(t) || RE_METRO3.test(t)) && new RegExp(SIDO).test(t) && !CHK.test(t)) { const d = DEP85[s.metro];
      return out('cy', s, { card: { head: `${s.metro}${/[가-힣]$/.test(s.metro) && /(서울|부산|대구|인천|광주|대전|울산|세종)/.test(s.metro) ? '' : ' 지역'} 청약으로 바꾸면 이 두 가지가 달라져요`,
        ex: `① 해당 지역 우선: ${s.metro} 공고는 보통 공고일 기준 ${s.metro}에 사는 사람이 먼저 뽑히고, 남는 물량이 인근 지역·기타 지역으로 넘어가요(지역·공고마다 거주 기간 조건이 달라요). ② 민영주택 예치금: ${d ? `${s.metro}${/[가-힣]/.test(s.metro.slice(-1)) && (s.metro.slice(-1).charCodeAt(0) - 0xAC00) % 28 ? '은' : '는'} 전용 85㎡ 이하 ${d}만 원부터(면적이 클수록 더 많이)` : '시·도마다 금액이 달라요'}이고, 통장이 있는 지역이 아니라 '공고일에 사는 곳' 기준이에요. 규제지역이면 재당첨 제한·거주 의무가 더 붙으니 공고문의 규제지역 표시도 함께 보세요.`,
        asOf: '근거: 주택공급에 관한 규칙(해당 지역 우선 공급·별표2 예치금) · 단지별 입주자모집공고' },
        links: [L.bun, L.apply, L.cy], next: `${s.metro} 분양 예정 단지를 볼까요?`, quick: [q(`${s.metro} 분양 일정 보여줘`, `${s.metro} 분양 일정`), q('그럼 무엇부터 확인해?', '확인 순서')] }); }
    /* 모집공고 전(engine #174 A11) — 공고 전 자격·물량은 미확정. 미리 할 일만 */
    if (s.nonotice && (/공고/.test(t) || RE_NONOTICE.test(t)) && !CHK.test(t)) return out('cy', s, { card: { head: '모집공고 전이면 자격·물량은 아직 미확정이에요',
      ex: '신청 자격·소득 기준·특별공급 물량·당첨자 발표일은 입주자모집공고에 처음 확정돼요. 공고 전에 미리 할 수 있는 것: ① 청약통장 가입 기간·납입 횟수(또는 예치금) 채우기 ② 세대 전원 무주택 유지(분양권·입주권도 집으로 볼 수 있어요) ③ 소득·자산 기준을 지난 공고 기준표로 대략 비교 ④ 청약홈 \'청약자격 확인\'으로 무주택·당첨 이력 점검. 공고가 나오면 접수까지 기간이 짧아서 서류(가족관계·소득 증명)를 미리 챙겨 두면 좋아요.',
      asOf: '근거: 주택공급에 관한 규칙 · 청약홈 입주자모집공고' },
      links: [L.bun, L.apply], next: '공고가 나오면 집예보 분양 화면에 날짜가 올라와요. 지금 가점도 계산해 둘까요?', quick: [q('청약 가점 계산해 줘', '내 가점 계산'), q('그럼 무엇부터 확인해?', '확인 순서')] });
    /* 일반공급으로 바꾼 뒤 '무엇부터 확인해?' — 신혼부부 특별공급 순서로 되돌아가지 않게(engine #174 A8) */
    if (s.gen && CHK.test(t) && !fix) return out('cy', s, { card: { head: '일반공급, 이 순서로 확인하세요',
      ex: `① 공고문에서 해당 지역 거주 요건과 규제지역 여부 ② 1순위 조건 — 청약통장 가입 기간(지역·규제 여부에 따라 6개월~2년)과 납입 횟수(공공) 또는 예치금(민영)${s.nobank ? '. 지금 통장이 없으면 가입부터 해야 해요' : ''} ③ 가점 — 무주택 기간(32점)·부양가족 수(35점)·통장 가입 기간(17점), 최대 84점 ④ 면적별 가점·추첨 비율(가점이 낮으면 추첨 물량이 있는 면적). 청약홈 '청약자격 확인'에서 1순위·당첨 이력을 미리 볼 수 있어요.`,
      asOf: '근거: 주택공급에 관한 규칙 제27조·제28조·별표1' },
      links: [L.cy, L.apply, L.bun], next: '내 가점을 계산해 볼까요?', quick: [q('청약 가점 계산해 줘', '내 가점 계산')] });
    /* 혼인신고 전(예비신혼부부) — 일반 안내로 돌아가지 않고 이어서(engine #174 A). 공급마다 대상이 달라 단정하지 않고 공고 확인 항목으로 */
    if (s.premar && !/(무엇부터|뭐부터|어디서|확인|순서|준비)/.test(t)) return out('cy', s, { card: { head: '혼인신고 전이면 \'예비신혼부부\'로 넣을 수 있는 공고인지부터 봐요', ex: '신혼부부 특별공급은 혼인신고를 한 부부(혼인 7년 이내)가 기본이고, 공고에 따라 혼인 예정인 \'예비신혼부부\'도 신청할 수 있어요. 이때는 보통 결혼할 두 사람이 이룰 세대 전원이 무주택이어야 하고, 공고에 정한 기한까지 혼인관계증명서를 내지 못하면 당첨이 취소될 수 있어요. 공공·민영과 단지마다 대상이 달라서 모집공고의 신청 자격에서 꼭 확인해야 해요.', asOf: '근거: 주택공급에 관한 규칙(신혼부부 특별공급) · 단지별 입주자모집공고' },
      ask: { t: '혼인신고는 언제쯤 할 예정인가요?', why: WHY + '청약 공고일 전에 신고하면 신혼부부로, 그 뒤면 예비신혼부부로 넣어야 해서 신청할 수 있는 단지가 달라져요', quick: [q('공고 전에 신고할 거야', '공고 전 신고'), q('입주 전까지만 하면 돼', '입주 전까지')] }, links: [L.apply, L.bun] });
    if (/(무엇부터|뭐부터|어디서|확인|순서|준비)/.test(t) && !fix) return out('cy', s, { card: { head: s.premar ? '예비신혼부부 청약, 이 순서로 확인하세요' : '신혼부부 특별공급, 이 순서로 확인하세요',
      ex: `${s.nobank ? '먼저 청약통장 가입(가입 6개월이 지나야 특별공급 신청 가능) — 그다음 ' : ''}${s.nonotice ? '공고가 나오면 ' : ''}① 넣을 단지${s.metro ? `(${s.metro} 공고 — 공고일에 ${s.metro}에 살면 해당 지역 우선)` : ''} 모집공고에서 신혼부부 특별공급 대상${s.premar ? '에 예비신혼부부가 들어 있는지' : '과 혼인 기간 기준'} ② ${s.premar ? '결혼할 두 사람과' : '부부와'} 세대원 모두 무주택인지(분양권·입주권도 집으로 볼 수 있어요) ③ 공고의 소득·자산 기준표에 맞는지(맞벌이 기준이 따로 있어요) ④ 청약통장 가입 기간·납입 횟수가 공고 조건을 채우는지${s.premar ? ' ⑤ 당첨 뒤 혼인관계증명서를 낼 기한' : ''}. 청약홈 \'청약자격 확인\'에서 무주택·당첨 이력을 미리 볼 수 있어요.`, asOf: '근거: 주택공급에 관한 규칙(신혼부부 특별공급) · 청약홈 입주자모집공고' },
      links: [L.apply, L.bun, L.cy], next: '일반공급도 함께 넣을 수 있어서, 가점도 같이 볼까요?', quick: [q('청약 가점 계산해 줘', '내 가점 계산'), q('일반공급은 어떻게 뽑아?', '일반공급')] });
    if (/배우자/.test(t)) return out('cy', s, { card: { head: '배우자에게 집이 있으면 먼저 확인할 것', ex: '신혼부부 특별공급은 신청하는 사람과 배우자를 포함한 세대 전원이 무주택이어야 해요. 지금 배우자 명의 집이 있으면 이 자격으로는 신청할 수 없어요. 혼인 전에 가졌다가 이미 판 이력은 공급 유형과 시점에 따라 다르게 보는 규정이 있어서, 공고문과 청약홈 자격 확인으로 확인해야 해요.', asOf: '근거: 주택공급에 관한 규칙(신혼부부 특별공급)' },
      ask: { t: '배우자 집을 지금도 가지고 있나요, 아니면 혼인 전에 팔았나요?', why: WHY + '지금 가지고 있으면 무주택 조건에서 빠지고, 이미 팔았으면 공급 유형별로 신청할 수 있는 길이 달라져요', quick: [q('지금도 가지고 있어요', '지금도 있어요'), q('혼인 전에 팔았어요', '혼인 전에 팔았어요')] }, links: [L.cy, L.apply] });
    /* '지난번엔 일반공급, 이번엔 신혼부부 특별공급' — 특별공급 기준으로 다시(engine #248 PR #260) */
    if (nowText(t) !== t && s.gen === 0 && /(신혼\s*부부|특별\s*공급|특공|생애\s*최초)/.test(nowText(t))) { const kind = /생애\s*최초/.test(nowText(t)) ? '생애최초 특별공급' : '신혼부부 특별공급';
      return out('cy', s, { card: { head: `${kind} 기준으로 다시 볼게요`, ex: `${kind}은 가점이 아니라 자격으로 뽑아요. ${kind === '신혼부부 특별공급' ? '혼인 7년 이내(또는 예비신혼부부)이고 세대 전원이 무주택이어야 하며, 소득·자산 기준은 공고마다 달라요.' : '세대 전원이 무주택이고 평생 집을 가진 적이 없어야 하며, 소득·자산 기준과 5년 이상 소득세 납부 요건이 있어요.'} 같은 단지 일반공급에도 함께 넣을 수 있어서, 특별공급에서 떨어져도 일반공급 기회가 남아요.`,
        asOf: '근거: 주택공급에 관한 규칙(특별공급) · 단지별 입주자모집공고' },
        links: [L.apply, L.bun, L.cy], next: '어떤 순서로 확인할지 알려 드릴까요?', quick: [q('그럼 무엇부터 확인해?', '확인 순서'), q('청약 가점 계산해 줘', '내 가점 계산')] }); }
    if (RE_GEN.test(nowText(t))) return out('cy', s, { card: { head: '일반공급은 가점제와 추첨제로 뽑아요', ex: '일반공급은 무주택 기간(32점)·부양가족 수(35점)·청약통장 가입 기간(17점)을 더한 가점(최대 84점) 순서로 뽑는 몫과, 추첨으로 뽑는 몫이 있어요. 면적과 지역(규제지역 여부)에 따라 가점·추첨 비율이 달라요. 신혼부부 특별공급과 같은 단지 일반공급에 함께 넣을 수도 있어요.', asOf: '근거: 주택공급에 관한 규칙 제28조·별표1' },
      links: [L.cy, L.bun], next: '내 가점을 계산해 볼까요?', quick: [q('청약 가점 계산해 줘', '내 가점 계산')] });
    return null;
  }

  function rent(t, s, last) {
    const a = last && last.a || {}, dep = s.dep || +a.dep || 0, wdep = s.wdep || +a.wdep || 0, wr = s.wrent || +a.wrent || 0;
    if (!(dep > 0 && wr > 0)) return null;
    s.dep = dep; s.wdep = wdep; s.wrent = wr;
    const loanNeed = s.cash != null ? Math.max(0, dep - s.cash) : null;
    const rates = s.rate ? [s.rate] : [3, 4, 5, 6];
    const gap = dep - wdep;
    /* 전세 쪽 한 달 비용 = 더 묶이는 돈(전세 − 월세 보증금) × 금리 ÷ 12 — 대출이든 내 돈이든 같은 금리로 본 단순 비교(전월세 계산기 jeonse/ 와 같은 기준) */
    const rows = rates.map(r => [`금리 연 ${r}%`, `전세 쪽 월 ${won(Math.round(gap * r / 100 / 12))} · 월세 ${won(wr)}`]);
    const basis = loanNeed != null ? `전세 ${won(dep)} − 현금 ${won(s.cash)} = 전세대출 ${won(loanNeed)}` : `전세 ${won(dep)} − 월세 보증금 ${won(wdep)} = ${won(dep - wdep)}만큼 더 필요`;
    const be = (wr * 12) / gap * 100;
    const rateQ = (/(이자|금리)/.test(t) && !/(현금)/.test(t)) || /(이자|금리)\s*(?:가|이|는|은)?\s*(바뀌|오르|올라|내리|내려|변하|달라)/.test(t);   // 앞 조건(현금)이 함께 와도 '이자 바뀌면?'은 금리별 비교(실제 AI 시험 12/10 J07)
    return out('rent', s, { card: { head: rateQ ? `금리가 바뀌면 전세 이자는 이렇게 달라져요(월세 ${won(wr)}과 비교)` : loanNeed != null ? (loanNeed > 0 ? `전세로 가면 대출 ${won(loanNeed)}이 필요해요` : `현금 ${won(s.cash)}이면 전세 보증금을 대출 없이 낼 수 있어요`) : '금리별로 전세 이자와 월세를 나란히 보면 이래요',
      ex: rateQ ? `전세로 더 묶이는 ${won(gap)}에 금리를 곱해 한 달 비용으로 바꿨어요${loanNeed ? `(그중 대출 ${won(loanNeed)}은 실제 이자, 나머지는 내 돈을 묶어 못 받는 이자)` : ''}. 금리가 1%p 오를 때마다 전세 쪽이 한 달 약 ${won(Math.round(gap / 100 / 12))} 늘어요.`
        : `${basis}. 전세로 더 묶이는 ${won(gap)}의 이자(대출 이자 + 내 돈을 묶어 못 받는 이자)가 월세 ${won(wr)}보다 적으면 전세가 덜 들어요. 전세는 보증금을 돌려받지 못할 위험도 함께 봐야 해요.`,
      ex2: rateQ ? rows : [], nums: rateQ ? [] : [{ k: loanNeed != null ? '전세대출' : '더 묶이는 돈', v: won(loanNeed != null ? loanNeed : gap) }, { k: '손익이 같아지는 금리', v: `연 ${p1(be)}` }], asOf: '금리는 가정값 — 실제 금리는 은행 상담으로 확인' },
      links: [L.jeonse], next: '다른 금리나 조건으로도 볼까요?', quick: [q('대출 이자 5%면?', '금리 5%로'), q('보증보험 가입되는지도 봐 줘', '보증보험 확인')] });
  }

  /** 모르는 값 이름 잇기(조사까지): [['받는(받을) 월세','와','를'], ['매매가','와','를']] → '받는(받을) 월세와 매매가를' — 월세만 아는데 '과 매매가을'이 되던 것(실제 AI 시험 12/10 J10) */
  function askList(xs) { xs = xs.filter(Boolean); return xs.map((x, i) => x[0] + (i < xs.length - 1 ? x[1] + ' ' : x[2])).join('') || '조건을'; }
  function yld(t, s, n) {
    const P = s.price, R = s.rent;
    if (/리모델링/.test(t)) return out('yield', s, { card: { head: '리모델링은 세 가지로 따져요', ex: `공사비, 공사 기간 동안 비는 임대료, 공사 뒤 오를 임대료예요. 공사비 ÷ (공사 뒤 늘어나는 연 임대료) = 돌려받는 데 걸리는 해수예요. 용도를 바꾸거나 증축하면 건축 허가·주차·소방 기준을 새로 맞춰야 해서 비용이 커질 수 있어요.${R ? ` 지금 조건은 월 ${won(R)}, 연 ${won(R * 12)}이에요.` : ''}` ,
      nums: R && P ? [{ k: '지금 연 임대료', v: won(R * 12) }, { k: '지금 단순 수익률', v: p1(R * 12 / P * 100) }] : [] },
      ask: { t: '예상 공사비와 공사 뒤 받을 월세를 알려 주시면 돌려받는 기간을 계산해 드려요.', why: WHY + '공사비와 오르는 임대료에 따라 리모델링이 남는 장사인지가 완전히 달라져요', quick: [q('공사비 5억, 월세 2000 가정', '예: 공사비 5억·월세 2,000만')] }, links: [] });
    if (P && !R && s.rent0) return out('yield', s, { card: { head: '월세가 0원이면 임대 수익률은 0%예요', ex: `매매가 ${won(P)}에 받는 임대료가 없으면 들고 있는 동안 대출 이자·재산세·관리비만 나가요. 받을 월세를 알려 주시면 다시 계산해 드릴게요.`, nums: [{ k: '1년 임대료', v: '0원', s: '월세 0원' }, { k: '단순 수익률', v: '0%', s: '세금·관리비 빼기 전' }] }, ask: { t: '받을(받는) 월세를 알려 주세요.', why: WHY + '월세가 있어야 수익률을 계산할 수 있어요', quick: [q('월세 300 가정', '예: 월세 300만')] }, links: [L.rtms] });
    if (!P || !R) {
      const isB = /(건물|빌딩)/.test(t) || s.kind === 'b';
      if (isB) s.kind = 'b';
      return out('yield', s, { card: { head: P ? `${won(P)} ${isB ? '건물' : '상가'}, 비싼지는 임대료와 땅으로 봐요` : '상가·건물 값은 임대료와 땅으로 따져요', ex: '비교는 세 가지로 해요. ① 1년 임대료 ÷ 매매가(단순 수익률) ② 매매가 ÷ 대지 평수(건물값이 포함된 단순 3.3㎡당 가격) ③ 주변 비슷한 건물 거래.' + (s.region ? '' : ' 시·군·구를 함께 말씀해 주시면 그 지역 상가·건물 거래 시세와 공실률(한국부동산원)도 같이 보여 드려요.') }, ...(s.region ? { need: { comm: s.region, kind: isB ? 'g' : 'c' } } : {}),
        ask: { t: `${askList([!R && ['받는(받을) 월세', '와', '를'], isB && !s.land && ['대지 면적(평)', '과', '을'], !P && ['매매가', '와', '를']])} 알려 주세요.`, why: WHY + '같은 값이라도 월세가 얼마 나오는지, 땅이 얼마나 넓은지에 따라 비싼지 싼지가 달라져요', quick: [q(isB ? '대지 80평, 월세 1200 가정' : '월세 300, 8억이면?', isB ? '예: 대지 80평·월세 1,200만' : '예: 월세 300만·8억')] },
        links: [L.rtms] });
    }
    if (!Number.isInteger(s.vac == null ? 0 : s.vac) || (s.vac || 0) < 0 || (s.vac || 0) > 12) return out('yield', s, { card: { head: '1년 공실 기간은 0~12개월로 계산해요', ex: '1년 임대료를 계산하려면 1년 중 공실이 몇 개월인지 알려 주세요.' }, ask: { t: '공실은 1년에 몇 개월인가요?', why: '연간 임대료 계산에 필요한 조건이에요.', quick: [] }, links: [] });
    const yr = R * 12, vac = s.vac || 0, eff = R * (12 - vac), g = yr / P * 100, ge = eff / P * 100;
    const nums = [{ k: '1년 임대료', v: won(yr), s: `월 ${won(R)} × 12` }, { k: '단순 수익률', v: p1(g), s: '세금·관리비 빼기 전' }];
    let head = `1년 임대료 ${won(yr)}, 단순 수익률 ${p1(g)}예요`;
    if (vac) { nums.push({ k: `공실 ${vac}달 반영`, v: `${won(eff)} · ${p1(ge)}`, s: `월 ${won(R)} × ${12 - vac}달` }); head = `공실 ${vac}달이면 1년 임대료 ${won(eff)}, 수익률 ${p1(ge)}로 내려가요`; }
    let ex = n ? `월 ${won(R)} 중 공실 ${vac}달을 빼고 계산했어요.` : `세금(${/(빌라|다세대|연립|아파트|단독|다가구|주택)/.test(t) ? '주택 취득세 1~3%, 집이 여러 채면 더 높음' : /오피스텔/.test(t) ? '오피스텔 취득세 약 4.6%' : '상가·건물 취득세 약 4.6%'})·중개보수·관리비·수선비를 빼기 전 숫자예요. 실제 받는 임대료가 아니라 말씀하신 가정으로 계산했어요.`;
    if (s.loan) {
      const rate = s.rate || 5, intr = s.loan * rate / 100, eq = P - s.loan, net = eff - intr;
      nums.push({ k: `대출 ${won(s.loan)} 이자(연 ${rate}% 가정)`, v: `1년 ${won(Math.round(intr))}`, s: `월 ${won(Math.round(intr / 12))}` });
      if (eq > 0) nums.push({ k: `내 돈 ${won(eq)} 기준 수익률`, v: p1(net / eq * 100), s: `(${won(eff)} − 이자) ÷ ${won(eq)}` });
      else nums.push({ k: '자기자본 수익률', v: '계산 불가', s: '매매가에서 대출을 뺀 금액이 0원 이하예요.' });
      head = `대출 ${won(s.loan)}을 쓰면 내 돈 ${won(eq)}에 1년 ${won(Math.round(net))}이 남아요(연 ${rate}% 가정)`;
      ex = `매매가 ${won(P)}·월세 ${won(R)}${vac ? `·공실 ${vac}달` : ''} 조건이에요. 금리가 1%p 오르면 1년 이자가 ${won(Math.round(s.loan / 100))} 늘어요. 취득세·중개보수는 빼기 전이에요.`;
      if (eq <= 0) { head = `연간 임대료에서 이자만 빼면 ${won(Math.round(net))}이에요(연 ${rate}% 가정)`; ex += ' 매매가 이상을 대출받는 가정이므로 실제 대출 가능 여부를 확인해야 해요. 자기자본 수익률은 계산하지 않아요.'; }
    }
    if (s.land) { nums.splice(1, 0, { k: '대지 3.3㎡당(단순)', v: won(Math.round(P / s.land)), s: `${won(P)} ÷ 대지 ${s.land}평` }); ex = `대지 3.3㎡당 ${won(Math.round(P / s.land))}은 건물값이 포함된 단순 매매가 ÷ 대지 평수예요(순수 땅값이 아니에요). ` + ex; }
    const isB2 = /(건물|빌딩)/.test(t) || s.kind === 'b';
    return out('yield', s, { ...(s.region && !n ? { need: { comm: s.region, kind: isB2 ? 'g' : 'c', g: g, P, land: s.land } } : {}), card: { head, nums: (n ? nums.slice(-2) : nums).slice(0, 4), ex, asOf: n ? '' : '계산: 말씀하신 가정값 · 상가 취득세 지방세법 제11조' }, links: [L.rtms],
      next: '조건을 바꿔 볼까요?', quick: s.loan ? [q(`금리 ${(s.rate || 5) + 1}%면?`, `금리 ${(s.rate || 5) + 1}%로`), q(vac ? '공실 없으면?' : '공실 두 달 가정', vac ? '공실 없을 때' : '공실 두 달이면')] : vac ? [q(`대출 ${won(Math.round(P / 2)).replace(/ 원$/, '')}이면?`, '대출 넣어 보기'), q('공실 없으면?', '공실 없을 때')] : [q('공실 두 달 가정', '공실 두 달이면'), q(`대출 ${won(Math.round(P / 2)).replace(/ 원$/, '')}이면?`, '대출 넣어 보기')] });
  }

  function land(t, s, n) {
    if (/(카페|가게|식당|음식점|사무실|상가)/.test(t)) return out('land', s, { card: { head: '카페는 건축법상 \'휴게음식점\'이에요',
      ex: '바닥면적 합계가 300㎡ 미만이면 제1종 근린생활시설, 300㎡ 이상이면 제2종 근린생활시설이에요. 지을 수 있는지는 그 땅의 용도지역(예: 전용주거지역·녹지지역은 제한이 많아요)과 지자체 조례로 정해져요. 농지·임야면 먼저 전용 허가가 필요해요.', asOf: '근거: 건축법 시행령 별표1·국토의 계획 및 이용에 관한 법률' },
      ask: s.addr ? null : { t: '주소(지번)를 알려 주시면 토지이용계획에서 무엇을 봐야 하는지 짚어 드릴게요.', why: WHY + '용도지역은 필지마다 달라서, 같은 동네라도 카페를 지을 수 있는 땅과 없는 땅이 있어요', quick: [] }, links: [L.eum, L.land] });
    const again = (n || 0) > 0 || /(아직|안\s*알려|모르)/.test(t);
    return out('land', s, { card: again ? { head: '주소 없이도 미리 확인할 순서는 이래요', ex: '토지이음에서 주소를 넣으면 ① 용도지역·지구(무엇을 지을 수 있는지) ② 건폐율·용적률(얼마나 크게) ③ 도로에 2m 이상 붙어 있는지(건축법 제44조)를 한 번에 볼 수 있어요. 주소를 알려 주시면 그 땅 기준으로 이어서 볼게요.', asOf: '근거: 건축법 제44조·국토계획법' }
      : { head: '건물을 지을 수 있는지는 그 땅의 주소로 정해져요', ex: '필지마다 용도지역, 건폐율·용적률, 도로에 붙어 있는지(건축법상 2m 이상), 농지·산지 전용 허가 필요 여부가 달라요. 이 네 가지가 맞아야 건축 허가를 받을 수 있어요.', asOf: '근거: 건축법·국토의 계획 및 이용에 관한 법률' },
      ask: { t: again ? '지번(예: ○○시 ○○동 123-4)을 알려 주시면 그 땅 기준으로 이어서 볼게요.' : '주소(지번)를 알려 주세요.', why: WHY + (again ? '토지이용계획은 지번으로만 조회돼서, 지번이 있어야 그 땅의 실제 조건을 짚을 수 있어요' : '같은 동네라도 필지마다 용도지역과 도로 조건이 달라 지을 수 있는 건물이 완전히 달라져요'), quick: [q('카페 하려는데?', '카페를 하려면')] }, links: [L.eum, L.land] });
  }

  function redevCost(t, s) {
    if (/(늦어|지연|미뤄|길어)/.test(t)) return out('redev_cost', s, { card: { head: '사업이 늦어지면 분담금이 늘어날 수 있어요', ex: `늦어질수록 ① 공사비(물가) 상승 ② 이주비·사업비 대출 이자 같은 금융 비용이 쌓여 사업비가 커지고, 그만큼 비례율이 내려가 내 권리가액이 줄어요.${s.from && s.to ? ` 말씀하신 ${s.from}평 → ${s.to}평 추가 부담도 조합원 분양가가 오르면 함께 커져요.` : ''} 얼마나 늘지는 조합의 사업비 자료로만 알 수 있어요.`, asOf: '근거: 도시 및 주거환경정비법(비례율·관리처분)' },
      links: [L.villaCalc, L.zone], next: '비례율을 바꿔 가며 계산해 볼까요?', quick: [q('비례율 90%면 분담금은?', '비례율 바꿔 보기')] });
    if (s.from && s.to && /평/.test(t)) return out('redev_cost', s, { card: { head: `${s.from}평에서 ${s.to}평으로 넓히면 분담금이 늘어요`, ex: `넓은 평형을 받으면 두 평형의 조합원 분양가 차이만큼 더 내요. 분담금 = 새 집 조합원 분양가 − 내 권리가액(감정평가액 × 비례율)이라, 평형을 키우면 앞쪽(조합원 분양가)이 커져요. 원하는 평형은 조합원 분양 신청 때 권리가액 순서 등으로 배정돼 꼭 받는다는 보장은 없어요.`, asOf: '근거: 도시 및 주거환경정비법(관리처분계획)' },
      ask: { t: '감정평가액(또는 권리가액)과 두 평형의 조합원 분양가를 아시면 알려 주세요.', why: WHY + '권리가액과 평형별 조합원 분양가로 실제 더 낼 돈이 정해져요', quick: [q('감정평가액은 아직 몰라', '아직 몰라요')] }, links: [L.villaCalc] });
    if (/(늦어|지연|미뤄|길어)/.test(t)) return out('redev_cost', s, { card: { head: '사업이 늦어지면 분담금이 늘어날 수 있어요', ex: '늦어질수록 ① 공사비(물가) 상승 ② 이주비·사업비 대출 이자 같은 금융 비용이 쌓여 사업비가 커지고, 그만큼 비례율이 내려가 내 권리가액이 줄어요. 결과적으로 분담금 부담이 커지는 구조예요. 얼마나 늘지는 조합의 사업비 자료로만 알 수 있어요.', asOf: '근거: 도시 및 주거환경정비법(비례율·관리처분)' },
      links: [L.villaCalc, L.zone], next: '비례율을 바꿔 가며 계산해 볼까요?', quick: [q('비례율 90%면 분담금은?', '비례율 바꿔 보기')] });
    return out('redev_cost', s, { card: { head: '분담금은 이렇게 정해져요', ex: '분담금 = 새 집 조합원 분양가 − 내 권리가액. 권리가액은 지금 집의 감정평가액 × 비례율(사업이 남기는 비율)이에요. 감정평가는 사업시행인가 뒤, 확정 분담금은 관리처분계획 때 나와요. 그 전 숫자는 추정이에요.', asOf: '근거: 도시 및 주거환경정비법' },
      ask: { t: '어느 단지(구역)이고, 지금 몇 평을 가지고 있나요?', why: WHY + '단지마다 사업 단계·조합원 분양가가 달라서, 단지와 평형을 알아야 추정이라도 계산할 수 있어요', quick: [q('34평에서 40평으로', '예: 34평 → 40평')] }, links: [L.villaCalc] });
  }

  function redevRight(t, s) {
    /* 정비구역 해제(engine #174 C7) — 실거래 계약 해제와 다른 말 */
    /* 해제 들은 뒤 '어디서 확인해?' — 권리산정 기준일 안내로 돌아가지 않고 해제 고시 확인 경로(engine #248 C7) */
    if (s.zoneOff && !zoneOff(t) && /(공식\s*자료|어디서|어디에서|어디\s*가면|고시|확인)/.test(t)) return out('redev_right', s, { card: { head: '정비구역 해제는 이 세 곳에서 확인해요',
      ex: '① 시·도 공보 또는 구청 고시에서 구역 이름으로 \'정비구역 해제\'(또는 지정 취소) 고시가 났는지 — 고시일이 해제 효력 기준이에요 ② 토지이음 \'고시정보\'에서 같은 구역의 해제 고시와 지금 용도지역 ③ 서울은 정비사업 정보몽땅에서 구역 상태(해제·진행). 해제 뒤 가로주택·모아타운 등 다른 방식으로 다시 추진하는 곳도 있어서, 그 내용도 같은 고시에서 함께 확인하세요. 아직 해제 고시가 없으면 소문만으로 판단하지 마세요.',
      asOf: '근거: 도시 및 주거환경정비법 제20조·제21조(정비구역 해제) · 시·도 고시' },
      links: [L.zone, L.eum], next: '구역 이름을 알려 주시면 집예보 구역 지도에서 지금 상태부터 볼게요.', quick: [q('구역 이름 알려줄게', '구역 이름 적기')] });
    /* 지정 유지·해제 논의 중인 구역에서 '어디서 확인해?'(engine #252) — 해제 확인 경로(해제가 난 것처럼)로 가지 않고 지금 지정 상태와 심의 결과를 보는 곳 */
    if ((s.zoneKeep || s.zonePend) && !zoneState(t) && /(공식\s*자료|어디서|어디에서|어디\s*가면|고시|확인)/.test(t)) return out('redev_right', s, { card: { head: '정비구역 지정 상태는 이 세 곳에서 확인해요',
      ex: '① 시·도 공보 또는 구청 고시에서 구역 이름으로 찾기 — 해제 고시가 없으면 지정은 그대로예요' + (s.zonePend ? '. 해제를 논의 중이면 구청 재개발 담당 부서에 심의 일정과 결과가 언제 나오는지 물어보세요' : '') + ' ② 토지이음 \'고시정보\'에서 같은 구역의 최근 고시(지정·변경·해제) ③ 서울은 정비사업 정보몽땅에서 구역 상태와 지금 단계. 매수를 앞두고 있다면 권리산정 기준일도 같은 지정 고시에서 함께 확인하세요.',
      asOf: '근거: 도시 및 주거환경정비법 제20조·제21조(정비구역 해제는 고시로) · 시·도 고시' },
      links: [L.zone, L.eum], next: '구역 이름을 알려 주시면 집예보 구역 지도에서 지금 단계부터 볼게요.', quick: [q('구역 이름 알려줄게', '구역 이름 적기')] });
    if (zoneState(t) === 'pend') return out('redev_right', s, { card: { head: '해제는 아직 결정 전이라 지금은 정비구역 지정이 유효해요',
      ex: '해제를 논의·검토하는 동안에는 정비구역 지정과 사업이 그대로 이어져요. 해제는 지자체 심의를 거쳐 해제 고시가 나야 효력이 생기고, 고시일이 기준이에요. 결정 전이라 풀린다고도, 계속된다고도 단정할 수 없어서 매수·계약은 결과 고시를 확인한 뒤 판단하는 게 안전해요. 해제로 끝나면 입주권 기대는 사라질 수 있어요.',
      asOf: '근거: 도시 및 주거환경정비법 제20조·제21조(정비구역 해제는 고시로) · 시·도 고시' },
      ask: { t: '구역 이름이나 동 이름을 알려 주시겠어요?', why: WHY + '해제 논의가 어디까지 갔는지(주민 의견 조사·심의 일정)와 지금 사업 단계가 구역마다 달라요', quick: [q('구역 이름 몰라요, 동만 알아요', '동만 알아요')] }, links: [L.zone, L.eum] });
    /* 해제 고시 없음·지정 유지·매매 계약만 취소(engine #251 대조) — 해제로 읽지 않고, 확인되지 않은 지금 단계·남은 기간도 단정하지 않아요 */
    if (zoneState(t) === 'keep') return out('redev_right', s, { card: { head: '해제 고시가 없으면 정비구역 지정은 그대로예요',
      ex: (/(계약|거래|매매)/.test(t) ? '매매 계약 취소는 정비구역 지정과 별개예요 — 사고판 사람 사이의 일이라 지정이나 사업 단계에는 영향이 없어요. ' : '') + '정비구역은 시·도 해제 고시가 나야 풀려요. 해제 고시가 없으면 지정과 사업은 이어지고 있다고 보면 돼요. 다만 지금 구역이 어느 단계(추진위원회·조합설립인가·사업시행인가·관리처분인가)인지는 아직 확인되지 않아, 입주·착공 시점 같은 남은 기간은 단정하지 않을게요.',
      asOf: '근거: 도시 및 주거환경정비법 제20조·제21조(정비구역 해제는 고시로) · 시·도 고시' },
      ask: { t: '구역 이름이나 지금 단계를 알려 주시겠어요?', why: WHY + '단계에 따라 남은 기간·조합원 지위 양도 제한·입주권이 생기는지가 달라요', quick: [q('구역 이름 몰라요, 동만 알아요', '동만 알아요')] }, links: [L.zone, L.eum] });
    if (zoneOff(t)) return out('redev_right', s, { card: { head: '정비구역이 해제되면 재개발 사업이 멈춰요',
      ex: '구역 해제는 거래 계약 해제와 다른 말이에요. 정비구역 지정이 풀리면 그 구역의 재개발 사업과 조합(또는 추진위원회)도 효력을 잃어, 입주권을 기대하고 산 집은 일반 주택으로 돌아가요. 나중에 다시 지정되면 권리산정 기준일 등 조건을 처음부터 새로 정해요. ' + (/고시\S{0,3}\s*(났|나왔|게시|올라)/.test(t) ? '고시 원문에서 구역 이름·고시일(해제 효력 기준)·해제 뒤 계획(다른 방식 재추진 여부)을 함께 확인하세요.' : '들은 이야기만으로 판단하지 말고 시·도 공보·구청 고시나 토지이음 \'고시정보\'에서 해제 고시가 실제로 났는지 확인하세요.'),
      asOf: '근거: 도시 및 주거환경정비법 제20조·제21조(정비구역 해제) · 시·도 고시' },
      ask: { t: '구역 이름이나 동 이름을 알려 주시겠어요?', why: WHY + '해제가 확정된 곳인지, 해제 뒤 다른 방식(가로주택·모아타운 등)으로 다시 추진 중인지가 구역마다 달라요', quick: [q('구역 이름 몰라요, 동만 알아요', '동만 알아요')] }, links: [L.zone, L.eum] });
    /* 재개발 → 재건축으로 바꿈(engine #174 C6) — 조합원 지위 양도 제한 시점·부담금이 달라요 */
    if (s.rebuild && /(공식\s*자료|어디서|어디에서|어디\s*가면|고시|확인)/.test(t)) return out('redev_right', s, { card: { head: '재건축 단지는 이 세 곳에서 확인해요',
      ex: '① 구청 재건축 담당 부서·시·도 공보의 정비구역 지정·조합설립인가 고시(서울은 정비사업 정보몽땅) ② 토지이음 \'고시정보\'에서 같은 단지 고시 ③ 조합 사무실에 조합원 지위 양도 가능 여부와 예상 분담금. 집예보 정비구역 지도에서 단계와 지나온 이력을 먼저 볼 수 있어요.', asOf: '근거: 도시 및 주거환경정비법 제39조 · 시·도 고시' },
      links: [L.zone, L.eum], next: '분담금도 미리 가늠해 볼까요?', quick: [q('분담금 계산해 줘', '분담금 계산')] });
    if (s.rebuild && /재건축/.test(t)) return out('redev_right', s, { card: { head: '재건축이면 재개발과 이 세 가지가 달라요',
      ex: '① 대상: 낡은 아파트 단지 같은 공동주택 — 조합원이 되려면 건물과 땅(대지 지분)을 함께 가져야 해요 ② 조합원 지위: 투기과열지구에서는 조합설립인가 뒤 산 사람에게 조합원 지위가 넘어가지 않는 게 원칙이에요(재개발은 관리처분인가 뒤부터) ③ 비용: 재건축만 재건축부담금(초과이익 환수)이 붙을 수 있고, 사업 전에 재건축진단(옛 안전진단)을 거쳐요. 지분을 쪼갠 빌라 문제(권리산정 기준일)는 주로 재개발에서 따져요.',
      asOf: '근거: 도시 및 주거환경정비법 제39조 · 재건축초과이익 환수에 관한 법률' },
      ask: { t: '그 단지가 지금 조합설립인가 전인가요, 뒤인가요? 모르면 단지 이름을 알려 주세요.', why: WHY + '투기과열지구라면 조합설립인가 뒤에 사면 새 아파트를 받을 조합원 지위가 넘어오지 않을 수 있어요', quick: [q('조합설립 전이야', '조합설립 전'), q('잘 몰라요', '잘 몰라요')] }, links: [L.zone, L.villaCalc] });
    /* 권리산정 기준일을 모름·공식 자료 어디서(engine #174 C) — 같은 구역 얘기로 이어서 확인 경로를 */
    if (!/(공식\s*자료|어디서|어디에서|어디\s*가면|고시|공고)/.test(t) && /(기준일|권리\s*산정)/.test(t) && /(몰라|모르|없)/.test(t)) return out('redev_right', s, { card: { head: '권리산정 기준일을 모르면 매수 전에 이것부터 확인해야 해요', ex: '권리산정 기준일은 새 아파트를 받을 권리를 따지는 날이에요. 그날 뒤에 새로 짓거나 지분을 쪼갠 빌라는 분양 대상이 안 되고 현금청산될 수 있어요. 그래서 ① 그 구역의 기준일 ② 사려는 빌라의 건축물대장 사용승인일·등기부에서 지분이 나뉜 날을 나란히 놓고 비교해야 해요. 기준일은 구역마다 달라 짐작해서 정할 수 없어요.', asOf: '근거: 도시 및 주거환경정비법 제77조(분양받을 권리의 산정 기준일)' },
      ask: { t: '어느 구역(또는 동)의 빌라인가요?', why: WHY + '구역마다 기준일과 고시한 기관이 달라서, 구역을 알면 확인할 곳과 지금 단계를 바로 짚어 드릴 수 있어요', quick: [q('공식 자료는 어디서 봐?', '공식 자료 보는 곳')] }, links: [L.zone, L.villa] });
    if (/(공식\s*자료|어디서|어디에서|어디\s*가면|고시|공고)/.test(t) || (/(기준일|권리\s*산정)/.test(t) && /(어떻게)/.test(t))) return out('redev_right', s, { card: { head: '권리산정 기준일은 그 구역의 지정 고시에서 확인해요', ex: '권리산정 기준일은 시·도지사가 정해 정비구역 지정(또는 기본계획) 고시에 적어요. 확인 순서: ① 구청 재개발 담당 부서나 시·도 공보의 \'정비구역 지정 고시\'에서 구역 이름으로 찾기(서울은 정비사업 정보몽땅에서도 볼 수 있어요) ② 토지이음 \'고시정보\'에서 같은 구역 고시 확인 ③ 사려는 빌라의 건축물대장 사용승인일·등기부 분할 날짜가 기준일 전인지 비교. 기준일 뒤에 생긴 지분이면 현금청산될 수 있어서, 매수 전 구청에 조합원 자격 기준을 꼭 물어보세요.', asOf: '근거: 도시 및 주거환경정비법 제77조(주택 등 건축물을 분양받을 권리의 산정 기준일) · 시·도 고시' },
      ask: { t: '구역 이름이나 동 이름을 알려 주시겠어요?', why: WHY + '구역마다 고시한 기관과 기준일이 달라서, 구역을 알면 지금 단계와 확인할 곳을 바로 짚어 드릴 수 있어요', quick: [q('구역 이름 몰라요, 동만 알아요', '동만 알아요')] }, links: [L.zone, L.eum, L.villa] });
    if (/(받을\s*수|나와|나오|되나|돼\?|가능)/.test(t) && /입주권/.test(t)) return out('redev_right', s, { card: { head: '입주권은 이 세 가지를 확인해야 해요', ex: '① 권리산정 기준일 전에 생긴 집인지(그 뒤 지분을 쪼갠 신축 빌라는 현금청산될 수 있어요) ② 한 집을 여러 명이 나눠 가졌는지(대표 1명만 분양 자격) ③ 투기과열지구면 조합원 지위를 넘겨받을 수 있는 시기인지(재개발은 관리처분인가 뒤 제한). 조합·구청에서 조합원 자격을 확인하기 전에는 받는다고 단정할 수 없어요.', asOf: '근거: 도시 및 주거환경정비법 제39조·제77조' },
      links: [L.villa, L.zone], next: '매수 전에 무엇을 확인할지 정리해 드릴까요?', quick: [q('매수 전 확인할 서류는?', '확인할 서류')] });
    if (/빌라/.test(t)) return out('redev_right', s, { card: { head: '재개발 구역 빌라는 \'입주권이 나오는 집인지\'부터 봐요', ex: '구역 안 빌라라도 권리산정 기준일 뒤에 지어졌거나 지분을 쪼갠 집이면 새 아파트를 받지 못하고 현금청산될 수 있어요. 면적·공시가격이 작으면 분양 대상이 안 되는 기준도 시·도 조례에 있어요. 투기과열지구는 단계에 따라 조합원 지위를 넘겨받지 못하는 시기가 있어요.', asOf: '근거: 도시 및 주거환경정비법·시·도 도시정비조례' },
      links: [L.villa, L.zone], next: '입주권 자격도 확인해 볼까요?', quick: [q('입주권 받을 수 있어?', '입주권 자격')] });
    return out('redev_right', s, { card: { head: '입주 시기는 지금 단계로 가늠해요', ex: '정비구역 지정 → 조합 설립 → 사업시행인가 → 관리처분인가 → 이주·철거 → 착공 → 준공·입주 순서예요. 앞 단계일수록 남은 기간이 길고 늦어질 가능성도 커요. 집예보 정비구역 지도에서 구역별 지금 단계와 지나온 이력을 볼 수 있어요.', asOf: '근거: 도시 및 주거환경정비법 · 정비구역 고시' },
      ask: { t: '어느 구역인가요? 구역 이름이나 동 이름을 알려 주세요.', why: WHY + '구역마다 지금 단계가 달라 입주까지 남은 기간이 몇 년씩 차이 나요', quick: [q('빌라 매수 생각 중', '구역 빌라 매수')] }, links: [L.zone] });
  }

  function retire(t, s, n) {
    const H = s.price, N = s.need;
    const ageNote = s.age && s.age < 55 ? ` 지금 만 ${s.age}세라 주택연금은 부부 중 한 명이 만 55세가 되는 때부터 볼 수 있어요.` : '';
    /* 주택연금 말고 다른 방법(engine #174 D10) */
    /* 주택연금 빼고 + 지금 집에 계속 살기(engine #143 S54) — 집 줄이기·팔고 전세처럼 이사하는 방법은 조건에 어긋나서 빼요 */
    if (RE_NOHF.test(t) && RE_STAY.test(t)) return out('retire', s, { card: { head: '지금 집에 계속 살면서 주택연금 없이 생활비를 만드는 방법은 이렇게 좁혀져요',
      ex: '말씀하신 두 조건(주택연금 제외·계속 거주)에 맞춰 이사·매각은 뺐어요. ① 일부 임대 — 남는 방이나 집 일부를 세 주고 월세 받기(부부 합산 1주택이고 공시가격 12억 원 이하면 월세 소득세가 없고, 그 밖은 신고 대상이에요) ② 집 담보 대출 — 목돈은 생기지만 이자를 매달 내야 해서 소득이 없으면 부담이 커요 ③ 집 밖 자산 — 국민연금·퇴직연금·개인연금·예금으로 매달 받을 돈을 먼저 합쳐 보고 모자란 만큼만 ①·②로 채우기. 어느 쪽이 맞는지는 매달 필요한 생활비로 나란히 비교해야 해요.',
      asOf: '근거: 소득세법 제12조(1주택 임대 비과세 — 공시가격 12억 원 이하)' },
      ask: { t: '매달 필요한 생활비와 지금 받는 연금은 얼마인가요?', why: WHY + '모자라는 금액에 따라 방 일부 임대로 채울 수 있는지, 대출 이자를 감당할 수 있는지가 달라져요', quick: [q('월 300만 필요', '월 300만 원'), q('월 500만 필요', '월 500만 원')] }, links: [L.hf] });
    if (RE_NOHF.test(t)) return out('retire', s, { card: { head: '주택연금 말고 볼 수 있는 방법은 네 가지예요',
      ex: '① 집 줄이기(다운사이징) — 더 작은 집으로 옮기고 차액을 생활비로(양도세·취득세·중개보수·이사 비용 빼고) ② 일부 임대 — 남는 방이나 집 일부를 세 주고 월세 받기 ③ 팔고 전세·월세로 옮기기 — 목돈은 생기지만 집값이 오르내리는 영향에서 빠지고, 보증금을 지키는 절차가 필요해요 ④ 집 담보 대출 — 이자를 매달 내야 해서 소득이 없으면 부담이 커요. 어느 쪽이 맞는지는 매달 필요한 생활비와 집값으로 나란히 비교해야 해요.',
      asOf: '근거: 소득세법(1세대 1주택 양도세) · 지방세법(취득세)' },
      ask: { t: '매달 필요한 생활비가 얼마인가요?', why: WHY + '생활비에 따라 집을 얼마나 줄여야 하는지, 임대 소득으로 채울 수 있는지가 달라져요', quick: [q('월 300만 필요', '월 300만 원'), q('월 500만 필요', '월 500만 원')] }, links: [L.buy, L.jeonse] });
    /* 다가올 나이만 말함(engine #248 PR #305) — 그 나이가 되는 때 조건은 말하고, 지금 나이를 되물음 */
    if (s.ageFut && !s.age && ageOf(t)) return out('retire', s, { card: { head: s.ageFut >= 55 ? `만 ${s.ageFut}세가 되는 때부터 주택연금 나이 조건(부부 중 1명 만 55세 이상)에 들어가요` : `만 ${s.ageFut}세가 돼도 주택연금은 ${55 - s.ageFut}년 더 지나야 볼 수 있어요`,
      ex: `말씀하신 만 ${s.ageFut}세는 앞으로의 나이라, 지금 바로 가입할 수 있는지는 지금 나이로 따져야 해요. 생일이 지나 만 55세가 되는 날부터 신청할 수 있고, 배우자가 이미 만 55세 이상이면 지금도 가입을 검토할 수 있어요. 남은 조건은 부부 합산 공시가격 12억 원 이하·가입한 집에 실제 거주예요.`,
      asOf: '근거: 한국주택금융공사법 시행령(주택연금 가입 요건)' },
      ask: { t: '지금은 만 몇 세인가요? 배우자가 있으면 배우자 나이도 알려 주세요.', why: WHY + '가입 나이 조건은 신청하는 날의 만 나이로 따져서, 지금 나이에 따라 바로 신청할지 기다릴지가 달라져요', quick: [q('지금은 만 54세예요', '지금 만 54세'), q('배우자는 만 57세야', '배우자 나이')] }, links: [L.hf] });
    /* 배우자 나이를 다가올 나이로만 말함(engine #248 PR #311 — '내년에 남편은 만 55세가 돼요'를 지금 만 55세로 보고 '나이 기준은 맞아요'라 하던 것): 그때부터 조건을 말하고 배우자의 지금 나이를 되물음 */
    if (s.spFut && !s.sp && ageOf(t)) { const me = s.age ? `본인 만 ${s.age}세 · ` : '', ok = s.age >= 55;
      return out('retire', s, { card: { head: ok ? `${me}본인이 만 55세 이상이라 주택연금 나이 기준은 지금도 충족해요` : s.spFut >= 55 ? `${me}배우자가 만 ${s.spFut}세가 되는 때부터 주택연금 나이 조건(부부 중 1명 만 55세 이상)에 들어가요` : `${me}배우자가 만 ${s.spFut}세가 돼도 주택연금은 ${55 - Math.max(s.spFut, s.age || 0)}년 더 지나야 볼 수 있어요`,
        ex: `말씀하신 배우자 만 ${s.spFut}세는 앞으로의 나이예요. 주택연금 나이 조건은 신청하는 날의 만 나이로 따져서, 지금 바로 가입할 수 있는지는 배우자의 지금 나이로 확인해야 해요.${ok ? '' : ' 부부 중 한 명이 만 55세가 되는 날부터 신청할 수 있으니, 그때까지 쓸 생활비를 먼저 계획해 두세요.'} 남은 조건은 부부 합산 공시가격 12억 원 이하·가입한 집에 실제 거주예요.`,
        asOf: '근거: 한국주택금융공사법 시행령(주택연금 가입 요건)' },
        ask: ok ? { t: '집 공시가격은 얼마쯤인가요?', why: WHY + '공시가격 12억 원을 넘으면 주택연금에 가입할 수 없어요', quick: [q('공시가격 8억이야', '공시가격 8억'), q('공시가격은 몰라', '잘 몰라요')] } : { t: '배우자는 지금 만 몇 세인가요?', why: WHY + '부부 중 한 명이라도 지금 만 55세 이상이면 바로 신청할 수 있어서, 기다릴지 지금 준비할지가 달라져요', quick: [q('지금은 만 54세야', '배우자 지금 만 54세'), q('생일은 3월이야', '배우자 생일')] }, links: [L.hf] }); }
    /* 본인·배우자 나이를 함께 말함(engine #248 PR #305) — 두 나이를 나란히, 더 많은 쪽으로 나이 기준 판단 */
    if (s.age && s.sp && ageOf(t)) { const hi = Math.max(s.age, s.sp), who = s.sp >= 55 && s.age < 55 ? '배우자가' : s.age >= 55 && s.sp < 55 ? '본인이' : '두 분 모두';
      return out('retire', s, { card: { head: hi >= 55 ? `본인 만 ${s.age}세 · 배우자 만 ${s.sp}세 — ${who} 만 55세 이상이라 주택연금 나이 기준은 맞아요` : `본인 만 ${s.age}세 · 배우자 만 ${s.sp}세 — 두 분 모두 만 55세 전이라 ${55 - hi}년 뒤부터 볼 수 있어요`,
        ex: hi >= 55 ? '주택연금은 부부 중 한 명만 만 55세 이상이면 가입할 수 있어요. 남은 조건은 부부 합산 공시가격 12억 원 이하이고, 가입한 집에 실제로 살아야 해요. 매달 받는 돈은 부부 중 나이가 적은 분 기준으로 정해져서, 한국주택금융공사 예상 연금 조회로 확인하세요.' : '부부 중 한 명이 만 55세가 되는 때부터 가입할 수 있어요. 그때까지 쓸 생활비를 다른 방법(집 줄이기·일부 임대·예금)으로 먼저 계획해야 해요.',
        asOf: '근거: 한국주택금융공사법 시행령(주택연금 가입 요건) · 한국주택금융공사 주택연금 안내' },
        ask: hi >= 55 ? { t: '집 공시가격은 얼마쯤인가요?', why: WHY + '공시가격 12억 원을 넘으면 주택연금에 가입할 수 없어요', quick: [q('공시가격 8억이야', '공시가격 8억'), q('공시가격은 몰라', '잘 몰라요')] } : undefined, links: [L.hf] }); }
    /* 나이를 말함(engine #174 D6) — 만 55세 조건과 바로 비교 */
    /* 비서가 물은 공시가격에 답함('공시가격 8억이야'·'공시가격은 몰라' — 계산 메뉴로 빠지던 것): 12억 기준과 앞서 말한 나이를 함께 판단 */
    if (/공시\s*가/.test(t) && !/(청약|종부세|재산세|취득세|양도세)/.test(t) && (s.pub || /(몰라|모르|어디|조회|확인|아니)/.test(t))) {
      const hi = Math.max(s.age || 0, s.spNone ? 0 : (s.sp || 0)), who = s.sp && !s.spNone ? '부부 중 나이가 많은 분' : '본인';
      if (!s.pub) return out('retire', s, { card: { head: '공시가격은 부동산 공시가격 알리미에서 주소로 바로 조회해요',
        ex: '아파트·연립·다세대는 \'공동주택 공시가격\', 단독주택은 \'개별단독주택 공시가격\'에서 주소나 단지 이름으로 찾아요. 주택연금은 부부가 가진 집 공시가격을 모두 더해 12억 원 이하여야 해서, 다른 집이 있으면 그 공시가격도 함께 확인하세요.',
        asOf: '근거: 부동산 가격공시에 관한 법률 · 한국주택금융공사법 시행령(주택연금 가입 요건)' },
        links: [L.pubp, L.hf], next: '조회한 공시가격을 알려 주시면 가입 기준에 맞는지 바로 짚어 드릴게요.', quick: [q('공시가격 8억이야', '공시가격 8억')] });
      const okP = s.pub <= 120000, ageTx = !hi ? '나이 조건(부부 중 1명 만 55세 이상)은 아직 확인 전이에요.' : hi >= 55 ? `${who}이 만 ${hi}세라 나이 조건도 맞아요.` : `나이 조건은 ${who}이 만 55세가 되는 ${55 - hi}년 뒤부터 맞아요.`;
      return out('retire', s, { card: { head: okP ? `공시가격 ${won(s.pub)} — 12억 원 이하라 주택연금 집값 기준은 맞아요` : `공시가격 ${won(s.pub)} — 12억 원을 넘어 지금 집으로는 주택연금에 가입할 수 없어요`,
        ex: okP ? `${ageTx} 부부가 다른 집을 갖고 있으면 그 공시가격까지 더해 12억 원 이하여야 하고, 가입한 집에 실제로 살아야 해요. 매달 받는 돈은 가입 나이·집값·지급 방식에 따라 달라서 한국주택금융공사 예상 연금 조회로 확인하세요.` : `${ageTx} 공시가격 12억 원 이하인 집으로 옮긴 뒤 가입하거나, 주택연금 없이 집 줄이기·일부 임대로 생활비를 만드는 방법을 비교해 볼 수 있어요.`,
        asOf: '근거: 한국주택금융공사법 시행령(주택연금 가입 요건 — 부부 합산 공시가격 12억 원 이하)' },
        links: [L.hf, L.pubp], next: '다음으로 무엇을 볼까요?', quick: okP ? [q('월 300만 필요', '생활비 넣기'), q('집 줄이면 얼마 남아?', '집 줄이기')] : [q('주택연금 말고 다른 방법은?', '다른 방법'), q('집 줄이면 얼마 남아?', '집 줄이기')] });
    }
    /* 나이 없이 배우자 없음만 고쳐도(engine #248 PR #351 '남편은 안 계세요'·'지금은 싱글이에요') 앞서 말한 본인 나이로 다시 판단 */
    const spGone = !spouseAge(t) && noSpNow(t);
    if (s.age && (ageOf(t) || spGone)) return out('retire', s, { card: { head: s.age < 55 ? `만 ${s.age}세면 주택연금은 ${55 - s.age}년 뒤부터 볼 수 있어요` : `만 ${s.age}세면 주택연금 나이 조건은 맞아요`,
      ex: s.age < 55 && s.spNone ? `배우자가 없으면 본인 나이만으로 따져서, 본인이 만 55세가 되는 날부터 주택연금을 신청할 수 있어요. 그때까지 쓸 생활비는 다른 방법(집 줄이기·일부 임대·예금)으로 먼저 계획해야 해요. 가입 나이가 많을수록 매달 받는 돈이 커져요.` : s.age < 55 ? `주택연금은 부부 중 한 명이 만 55세 이상이어야 가입할 수 있어요. 배우자가 만 55세 이상이면 지금도 가입을 검토할 수 있고, 아니면 그때까지 쓸 생활비를 다른 방법(집 줄이기·일부 임대·예금)으로 먼저 계획해야 해요. 가입 나이가 많을수록 매달 받는 돈이 커져요.` : '남은 조건은 부부 합산 공시가격 12억 원 이하이고, 가입한 집에 실제로 살아야 해요. 매달 받는 돈은 나이·집값·지급 방식에 따라 달라서 한국주택금융공사 예상 연금 조회로 확인하세요.',
      asOf: '근거: 한국주택금융공사법 시행령(주택연금 가입 요건)' },
      ask: { t: s.age < 55 && !s.spNone ? '배우자는 만 몇 세인가요?' : '집 공시가격은 얼마쯤인가요?', why: WHY + (s.age < 55 && !s.spNone ? '배우자가 만 55세 이상이면 지금 가입할 수 있어서, 기다릴 기간과 그동안 필요한 돈이 달라져요' : '공시가격 12억 원을 넘으면 주택연금에 가입할 수 없어요'), quick: s.age < 55 && !s.spNone ? [q('배우자는 만 57세야', '배우자 나이'), q('둘 다 55세 전이야', '둘 다 55세 전')] : [q('공시가격 8억이야', '공시가격 8억'), q('공시가격은 몰라', '잘 몰라요')] }, links: [L.hf] });
    /* 집 팔고 전세로(engine #174 D8) — 주택연금은 집이 있어야 해서 이 길에서는 빠져요 */
    if (s.toJeonse && (/전세|전셋/.test(t) || /(무엇|뭐|확인|다음)/.test(t))) return out('retire', s, { card: { head: /전세|전셋/.test(t) ? '집을 팔고 전세로 가면 이렇게 계산해요' : '집 팔고 전세로 갈 때 이 순서로 확인해요',
      ex: `생활비로 쓸 돈 = 판 금액 − 양도세 − 중개보수·이사 비용 − 새 전세보증금. 확인 순서: ① 1세대 1주택 비과세(2년 보유, 조정대상지역에서 샀으면 2년 거주도 — 12억 원 넘는 부분만 과세) ② 옮길 지역 전세 시세와 보증금 ③ 보증금 지키기 — 전입신고·확정일자, 전세보증금 반환보증 가입 ④ 주택연금은 집을 가진 사람만 가입할 수 있어서 전세로 가면 받을 수 없어요.${ageNote}`,
      asOf: '근거: 소득세법 제89조(1세대 1주택 비과세) · 주택임대차보호법' },
      ask: { t: '지금 집 시세와 옮길 전세 보증금은 얼마쯤인가요?', why: WHY + '두 금액의 차이가 생활비로 쓸 수 있는 돈이라, 몇 년을 버틸 수 있는지가 바로 나와요', quick: [q('집 10억, 전세 5억', '집 10억 · 전세 5억')] }, links: [L.jeonse, L.hf] });
    /* 집을 팔지 않고 계속 살기(engine #174 D) — 처음엔 방법 세 가지, 이어 물으면 확인 순서(같은 글 반복 안 함). 나이·공시가격을 모르면 자격을 단정하지 않아요 */
    if (s.stay && !N && !/(증여|물려|넘기)/.test(t)) {
      if (n) return out('retire', s, { card: { head: '계속 살면서 생활비를 마련하려면 이 순서로 확인해요', ex: '① 집 공시가격이 12억 원 이하인지(부동산 공시가격 알리미) ② 부부 중 한 명이 만 55세 이상인지 ③ 한국주택금융공사에서 내 집 기준 예상 월 지급액 조회(나이·집값·지급 방식에 따라 달라요) ④ 모자라는 생활비는 남는 방 세 주기·예금 이자 등으로 채울 수 있는지. 주택연금은 평생 그 집에 살면서 받지만, 가입 뒤 집을 팔면 받은 돈을 갚아야 해요.', asOf: '근거: 한국주택금융공사법 시행령(주택연금 가입 요건)' },
        links: [L.hf], next: '나이와 집 공시가격을 알려 주시면 가입 가능성부터 짚어 드릴게요.', quick: [q('만 62세, 공시가격 8억이야', '나이·공시가격 적기'), q('월 300만 필요', '생활비 넣기')] });
      return out('retire', s, { card: { head: '집을 팔지 않고 계속 살면서 쓸 수 있는 방법이 있어요', ex: '① 주택연금 — 집에 그대로 살면서 매달 연금을 받아요(부부 중 한 명 만 55세 이상, 공시가격 12억 원 이하 주택) ② 남는 방이나 일부를 세 주고 임대 소득 받기 ③ 집을 담보로 대출 — 이자를 매달 내야 해서 소득이 없으면 부담이 커요. 나이와 집 공시가격을 확인하기 전에는 주택연금 가입 여부를 단정할 수 없어요.', asOf: '근거: 한국주택금융공사 주택연금 가입 요건' },
        ask: { t: '부부 중 나이가 많은 분은 만 몇 세이고, 집 공시가격은 얼마쯤인가요?', why: WHY + '만 55세 이상·공시가격 12억 원 이하여야 주택연금에 가입할 수 있고, 나이가 많을수록 매달 받는 돈이 커져요', quick: [q('만 62세, 공시가격 8억이야', '나이·공시가격 적기'), q('잘 몰라요', '잘 몰라요')] }, links: [L.hf] });
    }
    if (/(증여|물려|넘기)/.test(t)) return out('retire', s, { card: { head: '집을 줄이면서 증여까지 하면 세금이 세 번 걸려요', ex: '① 지금 집을 팔 때 양도세(1세대 1주택이면 12억 원 넘는 부분만 과세) ② 작은 집을 살 때 취득세 ③ 자녀에게 줄 때 증여세(성년 자녀 10년 합산 5천만 원 공제). 현금으로 줄지 집으로 줄지, 언제 줄지에 따라 합계가 크게 달라져요. 세액은 조건을 넣어 계산해야 하고, 결정 전에는 세무사와 확인하세요.', asOf: '근거: 소득세법 제89조·상속세 및 증여세법 제53조' },
      links: [L.gift], next: '증여 세금부터 계산해 볼까요?', quick: [q('자녀에게 집 증여하면 세금은?', '증여세 계산')] });
    if (N) {
      const yr = N * 12, opts = H ? [0.5, 0.67].map(r => { const nh = Math.round(H * r / 10000) * 10000, free = H - nh; return [`${won(nh)} 집으로 옮기면`, `약 ${won(free)} 확보 → 약 ${Math.floor(free / yr)}년치`]; }) : [];
      return out('retire', s, { card: { head: `월 ${won(N)}이면 1년에 ${won(yr)}이 필요해요`, nums: [{ k: '1년 생활비', v: won(yr), s: `월 ${won(N)} × 12` }].concat(H ? [{ k: '지금 집(말씀하신 값)', v: won(H) }] : []), ex2: opts,
        ex: `${H ? '집을 줄여 생기는 돈 ÷ 1년 생활비로 몇 해를 버틸지 가늠할 수 있어요(물가·이자·세금·이사 비용 빼기 전). ' : ''}주택연금은 부부 중 한 명이 만 55세 이상이고 공시가격 12억 원 이하 주택만 가입할 수 있어요.${H && H > 200000 ? ` 시세 ${won(H)}이면 공시가격이 12억 원을 넘을 가능성이 커서 지금 집으로는 가입이 어려울 수 있어요 — 공시가격을 먼저 확인하세요.` : ''}`, asOf: '근거: 한국주택금융공사법 시행령(주택연금 가입 요건)' },
        links: [L.hf], next: '다음으로 무엇을 볼까요?', quick: [q('집 줄이고 증여도 하면?', '집 줄이기 + 증여'), q('공시가격 확인해 줘', '공시가격 확인')] });
    }
    if (s.noHf) return out('retire', s, { card: { head: '주택연금 없이 은퇴 자금을 짤 때 이 순서로 확인해요',
      ex: '① 매달 필요한 생활비와 이미 받는 연금·소득의 차이(모자라는 돈) ② 집을 줄이면 손에 남는 돈 — 판 금액에서 양도세·중개보수·이사 비용과 새 집 값(취득세 포함)을 빼서 ③ 일부 임대로 받을 수 있는 월세와 공실 기간 ④ 대출을 쓰면 매달 이자를 낼 수 있는지. 남는 돈 ÷ 1년 모자라는 돈으로 몇 해를 버틸지 나란히 비교해요.' + ageNote, asOf: '근거: 소득세법(1세대 1주택 양도세) · 지방세법(취득세)' },
      ask: { t: '매달 필요한 생활비와 지금 집 시세를 알려 주시겠어요?', why: WHY + '두 값으로 집을 줄였을 때 몇 해를 버틸지 바로 계산할 수 있어요', quick: [q('월 300만 필요, 집은 10억', '월 300만 · 집 10억')] }, links: [L.buy, L.jeonse] });
    return out('retire', s, { card: { head: `${H ? won(H) + ' 집으로 ' : ''}은퇴 자금은 세 갈래로 봐요`, ex: '① 집에 살면서 매달 받기(주택연금 — 공시가격 12억 원 이하·부부 중 한 명 만 55세 이상) ② 작은 집으로 옮겨 차이를 생활비로(양도세·취득세·이사 비용 빼고) ③ 일부를 세 주고 임대 소득. 필요한 생활비에 맞춰 나란히 비교해 드릴게요.' + ageNote, asOf: '근거: 한국주택금융공사 주택연금 가입 요건' },
      ask: { t: '매달 필요한 생활비가 얼마인가요?', why: WHY + '생활비에 따라 집을 얼마나 줄여야 하는지, 주택연금만으로 되는지가 달라져요', quick: [q('월 300만 필요', '월 300만 원'), q('월 500만 필요', '월 500만 원')] }, links: [L.hf] });
  }

  function supply(t, s) {
    if (/전세/.test(t) && s.region) return out('supply', s, { card: { head: `${s.region} 입주가 몰리면 그 시기 전세가 먼저 영향을 받아요`, ex: `새 아파트 입주 때는 집주인들이 잔금을 마련하려고 전세를 한꺼번에 내놓는 경우가 많아, 입주 시기 앞뒤로 ${s.region} 전세 매물이 늘고 전셋값이 약해지는 일이 흔해요. 다만 금리·주변 지역 공급·이주 수요에 따라 달라서 단정할 수는 없어요. 실제 전세 흐름은 실거래로 확인하세요.` },
      links: [L.jeonse, L.weekly], next: `${s.region} 전세 실거래도 볼까요?`, quick: [q(`${s.region} 전세 거래량`, `${s.region} 전세 거래량`)] });
    if (!s.region) return out('supply', s, { card: { head: '공급은 지역마다 달라서 지역부터 정할게요', ex: '공급은 \'입주 예정(입주 시기가 공고된 집)\'과 \'분양 예정(앞으로 지을 집)\'을 나눠 봐야 해요. 전국 분양 전망 같은 설문 지수는 지역 집값을 말해 주지 않아요.' },
      ask: { t: '어느 지역(시·군·구)인가요?', why: WHY + '같은 시기에도 구마다 입주 물량이 크게 달라 전세·매매에 주는 영향이 달라져요', quick: [q('송파구 입주 물량', '송파구'), q('강남구 입주 물량', '강남구')] }, links: [L.bun] });
    return out('supply', s, { need: { sup: s.region }, card: { head: `${s.region} 입주 예정 물량`, ex: `${s.region} 입주 예정 자료를 불러오지 못했어요. 청약홈 공고 기준 분양·입주 예정 단지 목록은 분양 화면에서 볼 수 있어요. 확인 안 된 숫자는 지어내지 않을게요.`, asOf: '입주 예정 단지: 청약홈 입주자모집공고 기준' },
      links: [L.bun], next: '입주가 전세에 주는 영향도 볼까요?', quick: [q('전세에 영향은?', '전세에 주는 영향')] });
  }
  /** 입주 예정 물량 채우기(engine #239 · 47 문서 7장 ②) — 공개 rent/index.json 의 sgg[코드].sup = {n, rows:[[단지, 공급 세대, 입주예정 YYYYMM]]}
      (청약홈 분양 공고의 총 공급 세대, 자료 기준 달 다음부터 24개월). 조합원 몫·공고 전 사업장은 빠져 '전체 입주 물량'이 아님을 카드에 밝힘.
      E: { rentIndex(), sggName(code) } — 화면 guide.js mktEnv 와 같은 창구. 자료를 못 받으면 R 그대로(지어낸 숫자 없음). */
  /* 상가·건물 수익률 카드 + 같은 지역 시장(engine #239 · 47 문서 7장 ③, 비용 0원): 공개 comm/index.json·comm/{구}.json(국토교통부 상업업무용 매매 실거래,
     한국부동산원 상업용부동산 임대동향)에서 ① 최근 1년 거래 ㎡당 중간값·건수 ② 공실률·소득수익률(최근 1년, 발표값 그대로)을 카드 아래 줄로 붙임.
     오래된 부동산원 행(최신 발표보다 1년 넘게 지난 것)은 쓰지 않고, 시·군·구 행이 없으면 그 구 안 상권 → 시·도 평균 순. 못 받으면 원래 카드 그대로 */
  async function commFill(R, E) {
    const need = R && R.need && R.need.comm ? R.need : null;
    if (!need || !E || !E.commIndex || !E.commDoc || !E.sggName) return R;
    const reg = need.comm, k = need.kind === 'g' ? 'g' : 'c';
    const CX = await E.commIndex().catch(() => null);
    if (!CX || !CX.sgg) return R;
    const codes = Object.keys(CX.sgg).filter(g => { const n = String(E.sggName(g) || ''); return n && (n === reg || n.split(/\s+/).indexOf(reg) >= 0); });
    if (codes.length !== 1) return R;
    const code = codes[0], D = await E.commDoc(code).catch(() => null);
    const sm = D && D.sum && D.sum[k], y = sm && sm.y;
    const f = v => Math.round(v).toLocaleString('ko-KR'), wonM = v => v >= 10000 ? `${Math.floor(v / 10000)}억${v % 10000 >= 1 ? ` ${f(v % 10000)}만` : ''} 원` : `${f(v)}만 원`;
    const kindT = k === 'g' ? '통건물' : '구분상가·사무실', unitT = k === 'g' ? '대지 3.3㎡당' : '전용 3.3㎡당', P3 = v => v * 3.3058;   // 3.3㎡당(대표 12/26 13:03 — 값도 ×3.3058)
    const ex2 = [], said = [];
    if (y && y.now > 0 && y.n >= 5) {
      ex2.push([`1년 거래 ${unitT}`, `${wonM(Math.round(P3(y.now)))} (${f(y.n)}건)`]);
      said.push(`${reg} ${kindT} 최근 1년 거래는 ${unitT} 중간값 ${wonM(Math.round(P3(y.now)))}(${f(y.n)}건${y.prev > 0 && y.np >= 5 ? `, 그 전 1년 ${wonM(Math.round(P3(y.prev)))}` : ''})이에요.`);
    }
    const rows = (D && D.rone) || [], last = rows.reduce((m, r) => Object.values(r[2] || {}).reduce((a, x) => String(x[1]) > a ? String(x[1]) : a, m), '');
    const fresh = x => last && +String(x[1]).slice(0, 4) * 4 + +String(x[1]).slice(5, 6) >= +last.slice(0, 4) * 4 + +last.slice(5, 6) - 4;
    const typs = k === 'g' ? ['중대형상가', '소규모상가'] : ['집합상가', '소규모상가', '중대형상가'];
    const pick = how => { for (const r of rows.filter(r => r[1] === how)) for (const ty of typs) { const v = (r[2] || {})[ty + '|vac'], i = (r[2] || {})[ty + '|inc']; if ((v && fresh(v)) || (i && fresh(i) && i[4] != null)) return { r, ty, v: v && fresh(v) ? v : null, i: i && fresh(i) && i[4] != null ? i : null }; } return null; };
    const P1 = pick('sgg') || pick('dong') || pick('sido');
    let roneAt = '';
    if (P1) {
      const area = String(P1.r[0]).split('>').map(x => x.trim()).filter(Boolean).slice(-1)[0], where = `${area}${P1.r[1] === 'sido' ? ' 평균' : ' 상권'}`;
      roneAt = (P1.v || P1.i)[3] || '';
      if (P1.v) ex2.push([`공실률(${where})`, `${(+P1.v[0]).toFixed(1)}%`]);
      if (P1.i) ex2.push([`소득수익률 1년(${where})`, `${(+P1.i[4]).toFixed(2)}%`]);
      said.push(`부동산원 ${where} ${P1.ty} 공실률·소득수익률은 ${roneAt || '최근'} 발표값이에요.`);
    }
    if (!ex2.length) return R;
    const card = Object.assign({}, R.card, { ex2: (R.card.ex2 || []).concat(ex2).slice(0, 4) });
    const cmp = need.g != null && P1 && P1.i ? ` 말씀하신 단순 수익률 ${need.g.toFixed(1)}%는 세금·관리비·공실을 빼기 전이고, 부동산원 소득수익률은 운영 경비를 뺀 값이라 그대로 비교하면 안 돼요.` : '';
    card.ex = `${card.ex || ''}${cmp} 아래는 내 상가 값이 아니라 지역 공개 통계예요. ${said.join(' ')}`.trim();
    card.asOf = [card.asOf, '출처: 국토교통부 상업업무용 매매 실거래 · 한국부동산원 상업용부동산 임대동향조사'].filter(Boolean).join(' · ');
    const links = (R.links || []).concat([{ t: `${reg} 상가·건물 거래 보기`, href: `mine/?t=c&cg=${code}${k === 'g' ? '&ck=g' : ''}` }]);
    return Object.assign({}, R, { need: null, card, links });
  }
  async function supplyFill(R, E) {
    if (R && R.need && R.need.comm) return commFill(R, E);
    const reg = R && R.need && R.need.sup;
    if (!reg || !E || !E.rentIndex || !E.sggName) return R;
    const RI = await E.rentIndex().catch(() => null);
    if (!RI || !RI.sgg) return R;
    const nm = g => String(E.sggName(g) || '');
    const codes = Object.keys(RI.sgg).filter(g => { const n = nm(g); return n && (n === reg || n.split(/\s+/).indexOf(reg) >= 0 || n.indexOf(reg + ' ') === 0); });
    if (!codes.length) return R;
    const rows = [].concat(...codes.map(g => ((RI.sgg[g].sup || {}).rows || []))).filter(r => r && r[1] > 0 && /^\d{6}$/.test(String(r[2]))).sort((a, b) => String(a[2]).localeCompare(String(b[2])) || b[1] - a[1]);
    const to = String(RI.to || ''), ymS = ym => `${String(ym).slice(0, 4)}년 ${+String(ym).slice(4, 6)}월`;
    const addM = (ym, k) => { const v = +String(ym).slice(0, 4) * 12 + (+String(ym).slice(4, 6) - 1) + k; return `${Math.floor(v / 12)}${String(v % 12 + 1).padStart(2, '0')}`; };
    const SRC = `출처: 청약홈 분양정보(한국부동산원) 입주자모집공고 · 집예보 집계 ${String(RI.v || '').slice(0, 10)}`;
    const until = /^\d{6}$/.test(to) ? addM(to, 24) : '';
    if (!rows.length) return Object.assign({}, R, { card: { head: `${reg}에는 앞으로 2년 안 입주 예정으로 공고된 단지가 없어요`, ex: `청약홈 분양 공고 중 입주 예정 달이 ${until ? ymS(addM(to, 1)) + '~' + ymS(until) : '앞으로 24개월'}인 단지가 ${reg}에 없다는 뜻이에요. 재건축·재개발 조합원 몫이나 아직 분양 공고를 안 낸 사업장은 이 자료에 없어서, 실제로 새 아파트 입주가 전혀 없다는 뜻은 아니에요.`, asOf: SRC }, need: null });
    const tot = rows.reduce((a, r) => a + r[1], 0), y1 = until ? addM(to, 12) : '';
    const n1 = y1 ? rows.filter(r => String(r[2]) <= y1).reduce((a, r) => a + r[1], 0) : 0;
    const peak = rows.reduce((m, r) => { m[r[2]] = (m[r[2]] || 0) + r[1]; return m; }, {}), pk = Object.keys(peak).sort((a, b) => peak[b] - peak[a] || a.localeCompare(b))[0];
    const f = n => n.toLocaleString('ko-KR');
    const nums = [{ k: '앞으로 2년 공급 세대', v: `${f(tot)}세대`, s: `${rows.length}개 단지` }];
    if (y1) nums.push({ k: '1년 안', v: `${f(n1)}세대`, s: `${ymS(y1)}까지` }, { k: '1~2년', v: `${f(tot - n1)}세대`, s: `${ymS(until)}까지` });
    const ex2 = rows.slice(0, 8).map(r => [String(r[0]), `${f(r[1])}세대 · ${ymS(r[2])} 입주 예정`]);
    return Object.assign({}, R, { need: null, card: { head: `${reg} 입주 예정은 앞으로 2년 ${f(tot)}세대예요(청약홈 분양 공고 기준)`, nums, ex2,
      ex: `${rows.length > 8 ? `입주가 빠른 순으로 8곳만 보여 드려요. ` : ''}${rows.length > 1 ? `가장 몰리는 달은 ${ymS(pk)}(${f(peak[pk])}세대)예요. ` : ''}분양 공고의 총 공급 세대(특별·일반 공급)를 입주 예정 달로 모은 값이라, 재건축·재개발 조합원 몫과 아직 공고 전인 사업장은 빠져 있어요 — 실제 입주 물량은 이보다 많을 수 있어요. 입주 예정 달은 공고 때 값이라 공사 일정에 따라 바뀔 수 있어요.`, asOf: SRC } });
  }

  function trade(t, s, subj, opt) {
    const at = opt && opt.dataAt ? `집예보 실거래 자료 기준일 ${opt.dataAt}` : '';
    if (/(취소|해제|정정)/.test(t)) return out('trade', s, { subj, card: { head: `${subj ? subj.name + ' ' : ''}거래가 취소되면 '해제'로 표시돼요`, ex: `계약이 해제되면 거래 당사자가 30일 안에 해제 신고를 하고, 국토교통부 실거래가 공개 자료에 '해제'가 붙어요. 집예보는 해제된 거래를 시세·신고가 계산에서 빼요. 신고가 거래가 나중에 해제되면 그 신고가도 없던 것이 돼요.`, asOf: ['근거: 부동산 거래신고 등에 관한 법률 제3조의2', at].filter(Boolean).join(' · ') },
      links: [L.rtms], next: '같은 평형 다른 거래도 볼까요?', quick: [q('같은 평형 최근 거래 보여 줘', '같은 평형 거래')] });
    if (/(어제|전날|비교)/.test(t)) return out('trade', s, { card: { head: '하루 단위 비교는 아직 정확하지 않아요', ex: '실거래는 계약 뒤 30일 안에 신고돼서, 어제·오늘 건수는 며칠 뒤에도 계속 늘어나요. 그래서 집예보는 계약일 기준 주간·월간으로 비교해요. 하루 건수를 비교하면 \'거래가 줄었다\'고 잘못 보일 수 있어요.', asOf: at || '실거래 신고 기한: 계약일부터 30일' },
      links: [L.weekly], next: '주간 동향으로 볼까요?', quick: [q('지난주 실거래 동향', '주간 동향')] });
    if (/(다시|또)/.test(t)) return out('trade', s, { card: { head: '정리하면, 0건은 \'거래 없음\'이 아닐 수 있어요', ex: `${at ? at + '이에요. ' : ''}새 신고가 들어오면 자료를 갱신하고, 수집이 늦어진 날은 '확인 중'으로 따로 표시해요. 수집이 실패한 날을 거래 0건으로 보여 드리지는 않아요.` },
      links: [L.weekly], next: '확인되는 대로 알려 드릴까요?', quick: [q('관심 지역 알림 켜기', '알림 받기')] });
    return out('trade', s, { card: { head: '오늘 거래가 안 보여도 \'거래 없음\'은 아니에요', ex: `실거래는 계약일부터 30일 안에 신고하면 돼서, 오늘 계약한 거래는 보통 며칠~몇 주 뒤에 올라와요. 자료 수집이 늦어진 날도 있어서, 0건과 '아직 확인 전'을 구분해 보여 드려요.`, asOf: ['근거: 부동산 거래신고 등에 관한 법률 제3조', at].filter(Boolean).join(' · ') },
      links: [L.weekly], next: '어제와 비교해 볼까요?', quick: [q('어제랑 비교해', '어제와 비교')] });
  }

  function report(t, s) {
    if (/(저장|보관|PDF|인쇄)/i.test(t)) return out('report', s, { card: { head: '비교 결과는 리포트 화면에서 저장해요', ex: '단지 비교 화면에서 단지를 고른 뒤 맞춤 분석 리포트로 열면 [PDF로 저장 / 인쇄]와 [내 계정에 리포트 저장] 단추가 있어요. 고객에게 드릴 때는 고객 이름·연락처 같은 개인정보가 들어가지 않게 확인하세요.' },
      links: [L.cmp], next: '비교할 단지를 알려 주시겠어요?', quick: [] });
    const three = /(세|3)\s*(곳|군데|단지|개)/.test(t);
    return out('report', s, { card: { head: three ? '세 단지를 같은 기준으로 나란히 볼게요' : '고객용 비교 자료, 같은 기준으로 만들어요', ex: three ? '세 단지 모두 같은 기준일·같은 평형으로 맞춰 실거래 흐름과 미래가치 점수를 나란히 놓을게요.' : '단지마다 같은 기준일의 실거래 흐름·평형별 시세·미래가치 점수를 나란히 놓아야 공정한 비교가 돼요. 최대 4곳까지 한 번에 비교할 수 있어요.' },
      ask: { t: three ? '세 단지 이름을 쉼표로 적어 주세요(예: 잠실엘스, 리센츠, 트리지움).' : '비교할 단지 이름을 알려 주세요(최대 4곳).', why: WHY + (three ? '이름이 있어야 실거래 자료에서 정확한 단지를 찾아 같은 평형끼리 맞출 수 있어요' : '단지를 정해야 같은 기준일·같은 평형으로 숫자를 맞춰 비교할 수 있어요'), quick: three ? [] : [q('아파트 세 곳 비교', '세 곳 비교')] }, links: [L.cmp] });
  }

  function why(t, s, subj) {
    const nm = subj ? subj.name : '';
    if (/(같은\s*평형|평형\s*맞|몇\s*평|㎡)/.test(t)) return out('why', s, { subj, card: { head: `${nm ? nm + ' ' : ''}${subj && subj.band ? subj.band + '대' : '같은 평형'} 기준으로 봐야 해요`, ex: `${nm ? nm + '의 ' : ''}신고가는 ${subj && subj.band ? `전용 ${subj.band}대` : '같은 전용면적'} 거래끼리 비교한 값이에요. 같은 단지라도 59㎡·114㎡ 같은 다른 평형 거래와 섞어 보면 오른 폭이 다르게 보여요. 층·향·확장 여부도 값 차이를 만들어요.` },
      links: [L.map], next: '같은 평형 최근 거래를 볼까요?', quick: [q('거래 취소됐으면?', '거래가 취소되면')] });
    return out('why', s, { subj, card: { head: `${nm ? nm + ' ' : ''}가격이 오른 이유, 자료로 확인할 수 있는 것부터`, ex: '① 거래 건수(한두 건이면 크게 움직여요) ② 거래된 집의 평형·층 구성 ③ 같은 동·구 같은 평형 흐름 ④ 전세 흐름 ⑤ 주변 개발·교통 계획(단계·확실성) ⑥ 금리. 이 자료만으로 원인을 하나로 단정할 수는 없어요 — 가능한 요인을 나란히 보는 거예요.' },
      links: [L.map], next: '어느 것부터 볼까요?', quick: [q('같은 평형 맞아?', '같은 평형인지'), q('거래 취소됐으면?', '거래가 취소되면')] });
  }

  function registry(t, s) {
    return out('registry', s, { card: { head: '등기부등본은 계약 전에 직접 떼어 보세요', ex: `대법원 인터넷등기소에서 주소만 넣으면 누구나 볼 수 있어요${(F => F ? `(인터넷 열람 ${F.view}, 발급 ${F.issue} — ${F.since})` : '')(root.JDJ_FEES || (typeof require === 'function' ? require('./fees.js') : null))}. 갑구에서 집주인 이름이 계약하는 사람과 같은지, 압류·가압류·경매 신청이 없는지 보고, 을구에서 근저당(빚) 금액을 확인하세요. 잔금 날 아침에 한 번 더 떼어 바뀐 게 없는지 확인하세요.`, asOf: '근거: 부동산등기법 · 등기사항증명서 등 수수료규칙(2026-11-23 시행)' },
      links: [{ t: '대법원 인터넷등기소', href: 'http://www.iros.go.kr/', ext: 1 }, L.jeonse], next: '등기부를 떼면 근저당 금액으로 전세가율을 계산해 드릴게요.', quick: [q('근저당 2억, 시세 5억이면?', '예: 근저당 2억·시세 5억')] });
  }
  function guarantee(t, s) {
    return out('guarantee', s, { card: { head: '보증보험에 들면 크게 안전해지지만, 모든 위험을 막아 주지는 않아요', ex: '전세보증금반환보증에 가입하면 집주인이 못 돌려줄 때 보증기관이 대신 돌려줘요. 다만 ① 가입 조건(보증금 + 선순위 빚이 집값 기준 이하, 빌라는 공시가격의 126% 기준 등)을 못 맞추면 가입이 거절되고 ② 계약 뒤에 가입하는 경우가 많아 계약 전에 가입 가능 여부를 먼저 확인해야 하며 ③ 보증료를 내고 ④ 서류 위조·이중 계약 같은 사기는 보증에서 다툼이 생길 수 있어요.', asOf: '근거: 주택도시보증공사 전세보증금반환보증 상품 안내' },
      links: [{ t: '주택도시보증공사 안내', href: 'https://www.khug.or.kr/', ext: 1 }, L.jeonse], next: '가입할 수 있는지 미리 계산해 볼까요?', quick: [q('보증금 3억, 공시가격 2억 빌라 보증보험 돼?', '예: 빌라 가입 가능 계산')] });
  }
  function loanpay(t, s, last) {
    return out('loanpay', s, { card: { head: '매달 갚는 돈은 기간·금액·금리 세 가지로 줄여요', ex: '① 대출 기간을 늘리면(예: 30년 → 40년) 매달 갚는 돈이 줄지만 전체 이자는 늘어요 ② 대출 금액을 줄이면 가장 확실히 줄어요 ③ 금리가 낮은 정책 대출(소득·집값 조건)을 먼저 확인하세요. 소득 기준 한도(DSR)는 기간이 길수록 조금 늘어나는 구조예요.', asOf: '근거: 금융위원회 가계대출 관리방안(DSR)' },
      links: [L.loan, L.buy], next: '기간을 바꿔 매달 갚는 돈을 계산해 볼까요?', quick: [q('대출 3억, 30년과 40년 비교', '30년·40년 비교')] });
  }
  function order(t, s, n) {
    if (/(임대|세\s*줬|세입자)/.test(t)) s.rented = 1;
    if (n && /(순서|바꾸|먼저|나중|차이)/.test(t)) return out('order', s, { card: { head: '순서를 바꾸면 달라지는 것은 두 가지예요', ex2: [['먼저 파는 집', '다주택 상태 — 기본세율(조정대상지역이면 중과), 1주택 비과세 없음'], ['마지막 한 채', '비과세 요건을 채우면 12억 원 넘는 부분만 과세']], ex: `그래서 차익이 큰 집을 마지막에 팔수록 세금이 줄어드는 경우가 많아요.${s.rented ? ' 세를 준 집을 마지막에 남기면 거주 요건 때문에 비과세가 안 될 수 있어요.' : ''} 정확한 차이는 집별 숫자를 넣어야 나와요.` },
      ask: { t: '먼저 한 집만이라도 산 때·산 가격·지금 시세를 알려 주시겠어요?', why: WHY + '두 순서의 세금 차이는 집마다 오른 금액으로만 계산할 수 있어서, 한 집씩 받아도 바로 비교를 시작할 수 있어요', quick: [] }, links: [{ t: '여러 채 정리 순서 계산', href: 'solve/?s=multi_order&from=chat' }] });
    return out('order', s, { card: { head: '파는 순서에 따라 세금이 달라지는 이유', ex: `먼저 파는 집은 다주택 상태라 양도세가 무겁고(조정대상지역이면 중과), 마지막에 남은 한 채는 2년 보유(조정대상지역에서 산 집은 2년 거주)를 채우면 12억 원 넘는 부분만 과세돼요. 그래서 보통 양도차익이 작은 집을 먼저 팔고 차익이 큰 집을 마지막 한 채로 두는 쪽이 유리한 경우가 많아요.${s.rented ? ' 세를 준 집은 실제로 산 기간이 없어서, 조정대상지역에서 산 집이면 마지막 한 채로 남겨도 비과세가 안 될 수 있어요.' : ''}`, asOf: '근거: 소득세법 제89조·제104조' },
      ask: { t: '두 집 각각 산 때·산 가격·지금 시세와, 어느 집에 살고 있는지 알려 주시면 순서별 세금을 나란히 계산해 드려요.', why: WHY + '집마다 오른 금액과 거주 여부에 따라 어느 집을 먼저 파느냐로 세금이 수천만 원에서 수억 원까지 달라져요', quick: [q('A집 2015년 6억에 사서 지금 15억, 살고 있어요', '예: 한 집 조건 적기')] }, links: [{ t: '여러 채 정리 순서 계산', href: 'solve/?s=multi_order&from=chat' }] });
  }
  function giftCmp(t, s, last) {
    const a = (last && last.a) || {}, v = +a.value || s.price || 0, gn = +a.gn || 1;
    return out('gift', s, { card: { head: '집으로 줄 때와 현금으로 줄 때, 증여세는 같고 취득세·자금 출처가 달라요',
      ex: `증여세는 받는 사람이 받은 값(${v ? `시가 ${won(v)}${gn > 1 ? `을 ${gn}명이 나눠` : ''}` : '같은 금액'})으로 같은 세율이 매겨져요. 다만 집으로 주면 받는 분이 증여 취득세(3.5%, 조정대상지역·공시가격 3억 원 이상이면 12%)를 내고, 현금으로 주면 그 돈으로 집을 살 때 일반 취득세(1~3%)를 내요. 현금 증여는 신고하지 않으면 집을 살 때 자금 출처 조사에서 드러나요. 부모가 집을 팔아 현금으로 주면 그 전에 양도세가 먼저 나와요.`,
      ex2: [['집으로 증여', '증여세 + 증여 취득세(받는 분)'], ['현금으로 증여', '증여세 + 집 살 때 일반 취득세 · 자금 출처 신고'], ['팔고 현금 증여', '양도세(부모) + 증여세 + 취득세']], asOf: '근거: 상속세 및 증여세법·지방세법 제11조' },
      links: [L.gift], next: '공시가격을 넣어 취득세까지 나란히 계산해 볼까요? 결정 전에는 세무사와 꼭 확인하세요.', quick: [q('공시가격 넣고 취득세도 계산해 줘', '취득세까지 계산')] });
  }

  /** 대화의 단지(subj.dj)를 '그 집 전세는?'처럼 물으면 공개 전월세 자료(data/rent)로 전세 시세·전세가율 — E: { loadRent(code), jeonse(f, R) } (asst-card.js jeonse 와 같은 계산) */
  async function danjiRent(text, log, E) {
    const t = String(text || ''); if (!/(전세|전셋값|전세가)/.test(t) || t.length > 30 || !E || !E.loadRent || !E.jeonse) return null;
    const S = subjectOf(log); if (!S || !S.dj || !S.dj.code || flat(t).indexOf(flat(S.name)) < 0) return null;
    const band = (/(\d{2,3})\s*㎡/.exec(t) || [])[1] ? (/(\d{2,3})\s*㎡/.exec(t))[1] + '㎡대' : (S.dj.band || '84㎡대');
    let R = null; try { R = await (E.loadRentDj ? E.loadRentDj(S.dj.code, S.dj.dong, S.dj.apt) : E.loadRent(S.dj.code)); } catch (e) { R = null; }
    const j = R ? E.jeonse({ dong: S.dj.dong, apt: S.dj.apt, band }, R) : null;
    const ym = x => x ? `${String(x).slice(0, 4)}년 ${+String(x).slice(4, 6)}월` : '';
    if (!j) return out('danji_rent', {}, { subj: S, card: { head: `${S.dj.apt} ${band} 전세 자료를 지금 찾지 못했어요`, ex: '전세 실거래가 적거나 자료를 불러오지 못했을 수 있어요. 확인 안 된 숫자는 지어내지 않을게요. 단지 화면에서 전월세 거래를 직접 확인해 보세요.' }, links: [L.map], next: '매매 시세를 먼저 볼까요?', quick: [q(`${S.dj.apt} 시세`, '매매 시세')] });
    const nums = [{ k: '최근 전세 시세', v: won(j.now), s: `${ym(j.at)} 기준 · 국토교통부 전월세 실거래` }];
    if (j.before) nums.push({ k: '6개월 전', v: won(j.before), s: ym(j.bAt) });
    if (j.jr && j.jr.r) nums.push({ k: '전세가율', v: `${Math.round(j.jr.r * 1000) / 10}%`, s: `매매 ${won(j.jr.s)} 대비` });
    return out('danji_rent', {}, { subj: S, card: { head: `${S.dj.apt} ${band} 전세는 최근 ${won(j.now)}이에요`, nums, ex: j.before ? `6개월 전보다 ${won(Math.abs(j.now - j.before))} ${j.now >= j.before ? '올랐어요' : '내렸어요'}. 같은 평형 전세 실거래로 계산한 값이에요.` : '같은 평형 전세 실거래로 계산한 값이에요.', asOf: `출처: 국토교통부 전월세 실거래 · ${ym(j.at)} 기준` },
      links: [L.jeonse], next: '다른 평형이나 월세로도 볼까요?', quick: [q(`${S.dj.apt} 59㎡ 전세는?`, '59㎡ 전세'), q('전세 5억 월세 1억에 150 비교', '전세·월세 비교')] });
  }

  const DIRECT = { bun: [L.loan, L.cy, L.bun], rent: [L.jeonse], yield: [L.rtms], land: [L.eum, L.land], redev_cost: [L.villaCalc], redev_right: [L.villa, L.zone], retire: [L.hf, L.gift], supply: [L.bun], trade: [L.weekly], report: [L.cmp], why: [L.map], cy: [L.cy] };
  const KEEP_KO = { cash: '현금', price: '금액', rent: '월세', loan: '대출', vac: '공실', land: '대지', need: '월 생활비', own: '무주택', region: '지역', dep: '전세', wrent: '월세' };
  function known(s, subj) {
    const o = []; if (subj && subj.name) o.push(subj.name);
    for (const [k, ko] of Object.entries(KEEP_KO)) { if (s[k] == null) continue; o.push(k === 'own' ? ko : k === 'vac' ? `공실 ${s[k]}달` : k === 'land' ? `대지 ${s[k]}평` : k === 'region' ? s[k] : `${ko} ${won(s[k])}`); }
    return o;
  }

  /** 길잡이가 묻는 중이거나 개념 카드가 먼저 잡을 말이라도 이어지는 상담 주제로 바로 답할 말 → 주제 이름 | null (engine #174 C6·C7·D10).
      guide.js·tools/assistant-eval/run.js 가 같은 함수로 '잠시 두고' 판단 — 재개발 상담 중 '그 구역은 해제됐대'(실거래 해제 아님)·'재개발이 아니라 재건축이야'(단계 질문 아님), '주택연금 말고 다른 방법'(가입 기준 아님) */
  /* 대화 줄 한 개의 제목 — 길잡이 카드(card.head)·혼합 답(hy.head — 화면 내 비서는 첫 답이 혼합 경로일 수 있어요)·말풍선(t) */
  const headOf = m => String((m.card && m.card.head) || (m.hy && (m.hy.head || m.hy.t)) || m.t || '');
  const CHKQ = /(무엇부터|뭐부터|어디서|순서|준비)/;
  function forceOf(text, pend, opt, tp0) {
    opt = opt || {}; const t = String(text || '').trim(), last = opt.last || null; if (!t) return null;
    const tp = tp0 === undefined ? topicOf(t) : tp0;
    if (RE_NOHF.test(t)) return 'retire';
    const recent = (n, re) => (opt.log || []).slice(-n).some(m => m && re.test(headOf(m)));
    /* 은퇴 상담 중 '집 팔고 전세로'·나이 정정(engine #248 D6·D8) */
    const retireCtx = (pend && pend.topic === 'retire') || (last && /^(retire|pension|downsiz)/.test(last.sc || '')) || recent(6, /(은퇴|주택연금|생활비|집을\s*줄|다운사이징)/);
    if (retireCtx && t.length <= 40 && (RE_JEONSE.test(t) && /(팔|처분|매도|매각|정리|전세)/.test(t) || ageOf(t) && !/(청약|가점|자녀|아이|아들|딸)/.test(t))) return 'retire';
    /* 청약 상담 중 정정(engine #248 A7·A8·A9·A11): 통장 없음·일반공급·시도·공고 전 — 길잡이 가점 질문(생년월일)에 묻히지 않게 */
    const cyCtx = (pend && pend.topic === 'cy') || recent(4, /(특별\s*공급|특공|청약)/);
    /* 문장 두 개로 말한 지난·지금 정정('전에는 신혼부부 특공을 알아봤어요. 오늘부터 일반공급으로 준비할래요', engine #248 PR #299) — 길이 40 넘어도 청약 상담으로 */
    if (cyCtx && t.length <= 90 && nowText(t) !== t && (RE_GEN.test(nowText(t)) || /(신혼\s*부부|특별\s*공급|특공|생애\s*최초)/.test(nowText(t)))) return 'cy';
    if (retireCtx && t.length <= 90 && nowText(t) !== t && (RE_STAY.test(nowText(t)) || RE_JEONSE.test(nowText(t)) || ageOf(nowText(t)))) return 'retire';
    /* 본인·배우자 나이를 지금·다가올 나이로 함께 말한 긴 문장('저는 만 53세예요. 내년에 남편은 만 55세가 돼요. 지금 남편은 만 54세예요' — engine #248 PR #324): 지난 때 말이 없어도 은퇴 상담으로(메뉴로 빠지던 것) */
    if (retireCtx && t.length <= 90 && ageOf(t) && (RE_SPAGE.test(t) || ageText(t) !== t) && !/(청약|가점|자녀|아이|아들|딸)/.test(t)) return 'retire';
    if (cyCtx && t.length <= 40 && !CHKQ.test(t) && (RE_NOBANK.test(t) || RE_GEN.test(t) || RE_NONOTICE.test(t) || RE_METRO2.test(t) || RE_METRO3.test(t) || RE_METRO.test(t) && /(바꿀|바꾸|변경|정정|기준|청약|지역)/.test(t))) return 'cy';
    const redevCtx = (pend && /^redev/.test(pend.topic || '') && Date.now() - (pend.at || 0) <= 2 * 3600e3) || (last && /^(redev|rebuild)/.test(last.sc || '')) || (opt.log || []).slice(-6).some(m => m && /(재개발|재건축|정비\s*구역|권리\s*산정|입주권)/.test(headOf(m)));
    /* '매매 계약만 취소됐고 정비구역 지정은 그대로'·'정비구역 지정이 철회됐대'는 앞 대화가 없어도 정비구역 얘기 — 실거래 '해제' 카드로 보내지 않음(engine #251 화면 확인) */
    if (zoneState(t) && /(정비|재개발|재건축)/.test(t) && t.length <= 60) return 'redev_right';
    if (!redevCtx) return null;
    if (zoneState(t) && t.length <= 60) return 'redev_right';
    if (zoneShort(t) && zoneClause(t)) return 'redev_right';
    if (!tp && /재건축/.test(t) && /(아니라|아니고|아닌|말고|이야|예요|에요|입니다|이에요|거야|인데|으로|정정|단지|기준|방식|였어|이었|였대)/.test(t) && t.length <= 40) return 'redev_right';
    return null;
  }

  /** 답 하나 → { topic, card, ask, links, next, quick, pend, subj } | null — opt: { last:{sc, a}(방금 끝난 길잡이 계산), log(대화 줄), dataAt } */
  function answer(text, pend, opt) {
    opt = opt || {};
    const t = String(text || '').trim(); if (!t) return null;
    let tp = topicOf(t), force = 0;
    /* 청약 가점 계산: '청약 가점 계산해줘'·'내 가점 몇 점?' — 소식 카드(분양 단지)·청약 안내 이어 받기보다 먼저. 되물은 뒤 '7년, 2명, 10년'·'무주택 5년이요'도 이어서 */
    const cyPend = pend && pend.topic === 'cyscore' && Date.now() - (pend.at || 0) <= 2 * 3600e3 ? pend : null;
    if (!tp && (gajumAsk(t) || (cyPend && t.length <= 60 && (cyHas(cyVals(t)) || cyHas(cyBare(t, (cyPend.s && cyPend.s.need) || []))) && !/(특공|특별\s*공급|당첨|공고|분양|단지)/.test(t)))) {
      let s0 = Object.assign({}, cyPend ? cyPend.s : {});
      if (!cyPend) (opt.log || []).slice(-12).forEach(m => { if (m && m.who === 'me' && m.t && m.t !== t) Object.assign(s0, cyVals(m.t)); });   // 앞선 대화에서 이미 말한 값(무주택·부양가족·통장)
      const bare = cyPend ? cyBare(t, (cyPend.s && cyPend.s.need) || []) : {};
      s0 = Object.assign(s0, bare, cyVals(t)); delete s0.need;
      if (s0.own === 'yes') delete s0.homeY;
      const R = cyScore(t, s0, opt);
      R.pend = Object.assign(R.pend || {}, { subj: null, n: cyPend ? (cyPend.n || 0) + 1 : 0, last: null });
      return R;
    }
    const follow = !tp && isFollow(t, pend);
    const last = opt.last || null;
    { const F = forceOf(t, pend, opt, tp); if (F) { tp = F; force = 1; } }
    const subj = (follow && pend && pend.subj) || subjectOf(opt.log, t) || (pend && pend.subj) || null;   // 이어지는 말은 앞에서 이야기하던 대상 그대로
    /* 소식 카드가 분양 단지인데 청약·돈·일정을 물으면 그 카드 기준으로 */
    /* 단, 내 자격·특공만 묻고 카드를 가리키지 않으면('청약 자격 돼요?'·'특공 되나요?' — 그 단지 이름·그거·이 단지·나도 없음) 소식 묶음 속 분양 카드로 가지 않고 청약 계산 상담으로 */
    const pendOn = !!(pend && pend.topic && Date.now() - (pend.at || 0) <= 2 * 3600e3);
    const mineOnly = subj && subj.kind === 'bun' && !follow && !(pendOn && pend.topic === 'bun') && /(자격|특공|특별\s*공급|가점|당첨\s*(가능|확률|될)|1\s*순위|청약\s*(되|돼|가능|할\s*수|넣을\s*수|넣어도|신청할\s*수))/.test(t)
      && !/(현금|자금|돈|언제|일정|분양가|부족|다른\s*(곳|데))/.test(t) && !DEIX.test(t) && flat(t).indexOf(flat(subj.name || '\u0000')) < 0;
    /* 다른 대상을 말하면 분양 카드로 가지 않음(12/9 실제 화면: '은마 재건축 언제 돼?'가 아침 소식의 '디에이치 반포124 청약 일정'으로 가던 것) —
       재건축·시세·전세 같은 다른 주제 말이 있고 청약 말·가리키는 말·카드 단지 이름이 없으면 */
    const otherSubj = subj && subj.kind === 'bun' && /(재건축|재개발|리모델링|정비\s*구역|개통|착공|준공|시세|전세|월세|매매|실거래)/.test(t) && !/(청약|분양|당첨|특공|특별\s*공급|공고)/.test(t) && !DEIX.test(t) && flat(t).indexOf(flat(subj.name || '\u0000')) < 0;
    if (!tp && subj && subj.kind === 'bun' && !mineOnly && !otherSubj && /(청약|자격|가능|당첨|언제|일정|현금|자금|돈|무주택|부족|다른\s*(곳|데))/.test(t) && !(pend && pend.topic && pend.topic !== 'bun' && follow)) tp = 'bun';
    if (mineOnly && !tp && !pendOn) return null;   // 이어 받는 상담(청약 안내 등)이 있으면 아래 규칙대로
    /* 전세·월세 비교 계산 뒤 '현금 4억'·'이자 바뀌면' */
    if (!tp && last && last.sc === 'wolse_conv' && /(현금|대출|이자|금리)/.test(t) && t.length <= 30) tp = 'rent';
    if (!tp && pend && pend.topic === 'rent' && /(현금|대출|이자|금리|%)/.test(t)) tp = 'rent';
    /* 증여 계산 뒤 '현금 증여와 비교' */
    if (!tp && /(현금)/.test(t) && /(증여|비교)/.test(t) && ((last && last.sc === 'gift_when') || (pend && pend.topic === 'gift'))) tp = 'gift';
    /* 청약 안내 카드 뒤 '배우자 주택 이력'·'일반공급은?' */
    if (!tp && /(배우자|일반\s*공급|혼인|결혼|예비\s*신혼|무엇부터|뭐부터|어디서|확인|준비|통장|공고|생애\s*최초|바꿀|바꾸|(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)\S{0,4}\s*(으로|로))/.test(t) && (t.length <= 40 || (nowText(t) !== t && t.length <= 90)) && (pend && pend.topic === 'cy' || (opt.log || []).slice(-4).some(m => m && /(특별\s*공급|특공|청약)/.test(headOf(m))))) tp = 'cy';
    /* 재개발 상담 뒤 '공식 자료 어디서 봐?'·'기준일 몰라' — 같은 구역 얘기로 이어서(engine #174 C) */
    if (!tp && /(공식\s*자료|어디서|어디에서|어디\s*가면|기준일|고시|공고)/.test(t) && t.length <= 40 && ((pend && /^redev/.test(pend.topic || '')) || (last && /^(redev|rebuild)/.test(last.sc || '')) || (opt.log || []).slice(-6).some(m => m && /(재개발|정비\s*구역|권리\s*산정|입주권|구역)/.test(headOf(m))))) tp = 'redev_right';
    /* 여러 채 정리 순서 계산 뒤 '한 채는 임대 중'·'순서 바꾸면 세금 차이?' */
    if (!tp && ((last && last.sc === 'multi_order') || (pend && pend.topic === 'order')) && /(순서|먼저|나중|임대|세\s*줬|세입자|살고|팔)/.test(t) && t.length <= 30) tp = 'order';
    if (!tp && follow) tp = pend.topic;
    if (!tp) return null;
    /* 처음 묻는 말인데 길잡이 계산 고민이 뚜렷하면(점수 5 이상) 그 계산이 먼저 — 재개발 단계·은퇴·증여 같은 계산 고민을 가로채지 않음 */
    if (!follow && !force && (opt.ruleScore || 0) >= 5 && ['redev_cost', 'redev_right', 'retire', 'why'].indexOf(tp) >= 0 && !(pend && pend.topic === tp) && !(tp === 'redev_right' && /(권리\s*산정|기준일)/.test(t))) return null;   // '재개발 구역 빌라 권리산정 기준일 어디서'는 빌라 투자 길잡이(가격대 질문)가 아니라 확인 경로(engine #143 S58)
    const ps = pend && (pend.topic === tp || (tp === 'meta_again' || tp === 'meta_direct')) ? pend.s : (pend && tp === 'retire' && pend.topic === 'retire' ? pend.s : {});
    if (tp === 'meta_again' || tp === 'meta_direct') {
      if (!pend || !pend.topic) return null;
      const K = known(pend.s || {}, pend.subj);
      if (tp === 'meta_direct') return Object.assign({ topic: tp, pend: Object.assign({}, pend, { at: Date.now() }), card: { head: '직접 넣어 보실 수 있게 계산 화면을 열어 둘게요', ex: `${K.length ? '지금까지 말씀하신 조건: ' + K.join(' · ') + '. ' : ''}같은 값을 넣으면 여기서 계산한 것과 같은 결과가 나와요.` }, links: (DIRECT[pend.topic] || [L.buy]).slice(0, 3), next: '계산하다 막히면 여기서 다시 물어봐 주세요.', quick: [] });
      const R = answer(K.join(' '), Object.assign({}, pend, { at: Date.now() }), Object.assign({}, opt, { again: 1 })) || null;
      const base = R || { topic: pend.topic, pend };
      const c0 = base.card || {};
      return Object.assign({}, base, { topic: 'meta_again', say: `죄송해요, 같은 것을 다시 여쭌 것처럼 들렸겠어요. 말씀하신 조건은 기억하고 있어요.`, card: { head: `기억하고 있는 조건: ${K.join(' · ') || '아직 없음'}`, ex: c0.head ? `이 조건으로 계산한 결과는 그대로예요 — ${c0.head}.` : '' }, ask: null, next: '이어서 무엇을 볼까요?' });
    }
    const s = slotsOf(tp === 'redev_right' && zoneShort(t) ? '정비구역 ' + t : t, ps);
    if (subj && subj.kind === 'bun' && subj.price && !s.price && tp === 'bun') s.price = subj.price;
    let R = null;
    if (tp === 'bun') R = bun(t, s, subj);
    else if (tp === 'cy') R = cyFollow(t, s);
    else if (tp === 'rent') R = rent(t, s, last || (pend && pend.last));
    else if (tp === 'yield') R = yld(t, s, pend && pend.topic === 'yield' ? (pend.n || 0) + 1 : 0);
    else if (tp === 'land') R = land(t, s, pend && pend.topic === 'land' ? (pend.n || 0) + 1 : 0);
    else if (tp === 'redev_cost') R = redevCost(t, s);
    else if (tp === 'redev_right') R = redevRight(zoneShort(t) ? '정비구역 ' + t : t, s);
    else if (tp === 'retire') R = retire(t, s, pend && pend.topic === 'retire' && pend.s && pend.s.stay ? (pend.n || 0) + 1 : 0);
    else if (tp === 'supply') R = supply(t, s);
    else if (tp === 'trade') R = trade(t, s, subj, opt);
    else if (tp === 'report') R = report(t, s);
    else if (tp === 'why') R = why(t, s, subj);
    else if (tp === 'gift') R = giftCmp(t, s, last);
    else if (tp === 'registry') R = registry(t, s);
    else if (tp === 'guarantee') R = guarantee(t, s);
    else if (tp === 'loanpay') R = loanpay(t, s, last);
    else if (tp === 'order') R = order(t, s, pend && pend.topic === 'order' ? (pend.n || 0) + 1 : 0);
    if (!R) return null;
    R.pend = Object.assign(R.pend || {}, { subj: R.subj || subj || null, n: pend && pend.topic === tp ? (pend.n || 0) + 1 : 0, last: tp === 'rent' ? (last || (pend && pend.last) || null) : null });
    return R;
  }

  const API = { rewrite, subjectOf, subjOf, topicOf, isFollow, slotsOf, answer, forceOf, zoneState, danjiRent, supplyFill, commFill, won, man, gajumAsk, cyVals, cyBare, cyScore, spouseAge, ageOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ATOPIC = API;
})(typeof window !== 'undefined' ? window : globalThis);
