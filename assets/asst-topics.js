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
  const J = (w, a, b) => { w = String(w || ''); const c = w.charCodeAt(w.length - 1); const j = c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : /[136780]$/.test(w) ? 1 : 0; return w + (j ? a : b); };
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
  function subjectOf(log, hint) {
    const L = Array.isArray(log) ? log : [], bunQ = /(청약|분양|당첨|공고|언제|일정|현금|자금)/.test(String(hint || ''));
    for (let i = L.length - 1; i >= 0; i--) {
      const m = L[i]; if (!m || m.typing || m.gone) continue;
      if (m.subj) return typeof m.subj === 'string' ? { name: m.subj, kind: 'danji' } : m.subj;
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
    ['supply', /(공급\s*(줄|늘|물량|과잉|부족)|입주\s*(물량|량|예정\s*물량)|분양\s*물량|공급량)/],
    ['trade', /(거래\s*(없|0\s*건|안\s*올라|취소|해제)|(취소|해제)\s*(됐|되|된)|실거래\s*(정정|취소)|자료\s*(갱신|늦|안\s*나|업데이트)|오늘\s*거래)/],
    ['report', /(비교\s*자료|고객(에게|한테|용)|보고서|리포트|자료\s*만들어|(세|네|두)\s*(곳|군데|단지)\s*비교)/],
    ['why', /(왜|이유).{0,16}(올랐|올라|오른|내렸|떨어|빠졌)/],
    ['registry', /(등기부|등기\s*사항|등기를?\s*(떼|봐|확인)).{0,12}(없|안\s*(뗐|떼|봤)|모르|어떻게|어디)/],
    ['guarantee', /(보증\s*보험|반환\s*보증).{0,12}(되면|들면|가입하면|괜찮|안전|충분|믿)/],
    ['loanpay', /((월|매달)\s*(상환|납입|갚는|갚을|원리금).{0,10}(줄|낮|적게|덜))|(상환\s*(액|금)?\s*(줄이|낮추))/]
  ];
  function topicOf(t) { const f = String(t || ''); for (const [k, re] of TOPIC) if (re.test(f)) return k; return null; }
  /* 이어지는 짧은 말(주제 없이 조건만): '공실 두 달 가정'·'대출 4억이면?'·'34평에서 40평으로'·'월 500만 필요'·'전세에 영향은?' */
  const FOLLOW = /(가정|이면\??$|라면|하면\??$|면\??$|^대출|공실|금리|이자|평에서|평으로|평형|필요|영향|세금|증여|줄이|리모델링|카페|같은\s*평형|취소|비교|다시|어제|저장|주소|매수|빌라|입주권|늦어|지연|현금|무주택|부족|다른\s*곳|일반\s*공급|배우자)/;
  function isFollow(t, pend) {
    if (!pend || !pend.topic) return false;
    if (Date.now() - (pend.at || 0) > 2 * 3600e3) return false;      // 2시간 지나면 새 대화(다른 되묻기와 같은 기준)
    const s = String(t || '').trim();
    return s.length <= 34 && FOLLOW.test(s);
  }

  /* ---------- 조건 읽기(앞 조건과 합침) ---------- */
  function slotsOf(t, s0) {
    const s = Object.assign({}, s0 || {}), f = flat(t);
    const v = (k, x) => { if (x != null && isFinite(x) && x > 0) s[k] = x; };
    v('cash', after(t, '(?:현금|가진\\s*돈|모은\\s*돈|자기\\s*자금|여윳돈)'));
    v('loan', after(t, '(?:대출(?:금)?|빚)'));
    v('rent', after(t, '(?:월세|임대료|월\\s*임대료)'));
    /* 필요한 생활비: '월 500만 필요'·'생활비 월 400' — '연금 월 150만 원으로 생활비가 부족'의 150은 받는 돈이라 아님 */
    { const nd = /월\s*(\d[\d,]*)\s*만?\s*원?\s*(?:이|은|정도|쯤)?\s*(?:필요|있어야|들어|써|쓰)/.exec(t) || /생활비\s*(?:는|가|로|를)?\s*(?:월\s*)?(\d[\d,]*)\s*만/.exec(t); if (nd) v('need', man(nd[1] + '만')); }
    const pv = /(\d+(?:\.\d+)?\s*억(?:\s*\d+\s*천?\s*만?)?)\s*\s*(?:원\s*)?(?:짜리\s*)?(?:이면|에|인|짜리|집|건물|상가|아파트|빌딩|으로|정도)/.exec(t);
    if (pv && !new RegExp('(대출|빚|현금|월세)\\s*' + pv[1].replace(/\./g, '\\.')).test(t)) v('price', man(pv[1]));
    const sg = /시가\s*(\d+(?:\.\d+)?\s*억)/.exec(t); if (sg) v('price', man(sg[1]));
    const va = /공실\s*(\d+|한|두|세|네|다섯|여섯)\s*(달|개월)/.exec(t); if (va) s.vac = /\d/.test(va[1]) ? +va[1] : KNUM[va[1]];
    if (/공실\s*(없|0)/.test(t)) s.vac = 0;
    const ld = /대지\s*(?:면적\s*)?(\d+(?:\.\d+)?)\s*평/.exec(t); if (ld) s.land = +ld[1];
    const ar = /(\d{2})\s*평\S{0,2}\s*(?:에서|→|->)\s*(\d{2})\s*평/.exec(t); if (ar) { s.from = +ar[1]; s.to = +ar[2]; }
    const rt = /(?:금리|이자)\s*(?:연\s*)?(\d+(?:\.\d+)?)\s*%/.exec(t); if (rt) s.rate = +rt[1];
    if (/무주택|집\s*없/.test(f)) s.own = 'none';
    const rg = /([가-힣]{1,4}(?:구|시|군))(?=\s|$|의|에|은|는|입주|공급)/.exec(t); if (rg && !/^(어느|우리|무슨|이|그)/.test(rg[1])) s.region = rg[1];
    return s;
  }

  /* ---------- ③ 주제별 답 ---------- */
  const L = { loan: { t: '대출 한도 계산', href: 'loan/' }, cy: { t: '청약 가점 계산', href: 'chungyak/' }, bun: { t: '분양·청약 일정 보기', href: 'bunyang/' }, buy: { t: '내 예산으로 살 수 있는 집', href: 'buy/' },
    jeonse: { t: '전월세 비교 계산', href: 'jeonse/' }, villaCalc: { t: '분담금 계산기', href: 'villa/calc/' }, zone: { t: '정비구역 단계 지도', href: 'villa/zone/' }, villa: { t: '재개발·빌라 체크', href: 'villa/' },
    land: { t: '이 땅 사도 될까 점검', href: 'land/' }, eum: { t: '토지이음(토지이용계획)', href: 'https://www.eum.go.kr/', ext: 1 }, apply: { t: '청약홈 공고 보기', href: 'https://www.applyhome.co.kr/', ext: 1 },
    weekly: { t: '주간 실거래 동향', href: 'weekly/' }, cmp: { t: '단지 비교 리포트', href: 'ask/' }, gift: { t: '증여 시기 계산', href: 'solve/?s=gift_when&from=chat' }, map: { t: '지도에서 시세 보기', href: 'map/' },
    rtms: { t: '국토교통부 실거래가 공개', href: 'https://rt.molit.go.kr/', ext: 1 }, hf: { t: '주택연금(한국주택금융공사)', href: 'https://www.hf.go.kr/', ext: 1 } };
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

  function cyFollow(t, s) {
    if (/배우자/.test(t)) return out('cy', s, { card: { head: '배우자에게 집이 있으면 먼저 확인할 것', ex: '신혼부부 특별공급은 신청하는 사람과 배우자를 포함한 세대 전원이 무주택이어야 해요. 지금 배우자 명의 집이 있으면 이 자격으로는 신청할 수 없어요. 혼인 전에 가졌다가 이미 판 이력은 공급 유형과 시점에 따라 다르게 보는 규정이 있어서, 공고문과 청약홈 자격 확인으로 확인해야 해요.', asOf: '근거: 주택공급에 관한 규칙(신혼부부 특별공급)' },
      ask: { t: '배우자 집을 지금도 가지고 있나요, 아니면 혼인 전에 팔았나요?', why: WHY + '지금 가지고 있으면 무주택 조건에서 빠지고, 이미 팔았으면 공급 유형별로 신청할 수 있는 길이 달라져요', quick: [q('지금도 가지고 있어요', '지금도 있어요'), q('혼인 전에 팔았어요', '혼인 전에 팔았어요')] }, links: [L.cy, L.apply] });
    if (/일반\s*공급/.test(t)) return out('cy', s, { card: { head: '일반공급은 가점제와 추첨제로 뽑아요', ex: '일반공급은 무주택 기간(32점)·부양가족 수(35점)·청약통장 가입 기간(17점)을 더한 가점(최대 84점) 순서로 뽑는 몫과, 추첨으로 뽑는 몫이 있어요. 면적과 지역(규제지역 여부)에 따라 가점·추첨 비율이 달라요. 신혼부부 특별공급과 같은 단지 일반공급에 함께 넣을 수도 있어요.', asOf: '근거: 주택공급에 관한 규칙 제28조·별표1' },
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
    const rateQ = /(이자|금리)/.test(t) && !/(현금)/.test(t);
    return out('rent', s, { card: { head: rateQ ? `금리가 바뀌면 전세 이자는 이렇게 달라져요(월세 ${won(wr)}와 비교)` : loanNeed != null ? (loanNeed > 0 ? `전세로 가면 대출 ${won(loanNeed)}이 필요해요` : `현금 ${won(s.cash)}이면 전세 보증금을 대출 없이 낼 수 있어요`) : '금리별로 전세 이자와 월세를 나란히 보면 이래요',
      ex: rateQ ? `전세로 더 묶이는 ${won(gap)}에 금리를 곱해 한 달 비용으로 바꿨어요${loanNeed ? `(그중 대출 ${won(loanNeed)}은 실제 이자, 나머지는 내 돈을 묶어 못 받는 이자)` : ''}. 금리가 1%p 오를 때마다 전세 쪽이 한 달 약 ${won(Math.round(gap / 100 / 12))} 늘어요.`
        : `${basis}. 전세로 더 묶이는 ${won(gap)}의 이자(대출 이자 + 내 돈을 묶어 못 받는 이자)가 월세 ${won(wr)}보다 적으면 전세가 덜 들어요. 전세는 보증금을 돌려받지 못할 위험도 함께 봐야 해요.`,
      ex2: rateQ ? rows : [], nums: rateQ ? [] : [{ k: loanNeed != null ? '전세대출' : '더 묶이는 돈', v: won(loanNeed != null ? loanNeed : gap) }, { k: '손익이 같아지는 금리', v: `연 ${p1(be)}` }], asOf: '금리는 가정값 — 실제 금리는 은행 상담으로 확인' },
      links: [L.jeonse], next: '다른 금리나 조건으로도 볼까요?', quick: [q('대출 이자 5%면?', '금리 5%로'), q('보증보험 가입되는지도 봐 줘', '보증보험 확인')] });
  }

  function yld(t, s, n) {
    const P = s.price, R = s.rent;
    if (/리모델링/.test(t)) return out('yield', s, { card: { head: '리모델링은 세 가지로 따져요', ex: `공사비, 공사 기간 동안 비는 임대료, 공사 뒤 오를 임대료예요. 공사비 ÷ (공사 뒤 늘어나는 연 임대료) = 돌려받는 데 걸리는 해수예요. 용도를 바꾸거나 증축하면 건축 허가·주차·소방 기준을 새로 맞춰야 해서 비용이 커질 수 있어요.${R ? ` 지금 조건은 월 ${won(R)}, 연 ${won(R * 12)}이에요.` : ''}` ,
      nums: R && P ? [{ k: '지금 연 임대료', v: won(R * 12) }, { k: '지금 단순 수익률', v: p1(R * 12 / P * 100) }] : [] },
      ask: { t: '예상 공사비와 공사 뒤 받을 월세를 알려 주시면 돌려받는 기간을 계산해 드려요.', why: WHY + '공사비와 오르는 임대료에 따라 리모델링이 남는 장사인지가 완전히 달라져요', quick: [q('공사비 5억, 월세 2000 가정', '예: 공사비 5억·월세 2,000만')] }, links: [] });
    if (!P || !R) {
      const isB = /(건물|빌딩)/.test(t) || s.kind === 'b';
      if (isB) s.kind = 'b';
      return out('yield', s, { card: { head: P ? `${won(P)} ${isB ? '건물' : '상가'}, 비싼지는 임대료와 땅으로 봐요` : '상가·건물 값은 임대료와 땅으로 따져요', ex: '비교는 세 가지로 해요. ① 1년 임대료 ÷ 매매가(단순 수익률) ② 매매가 ÷ 대지 평수(건물값이 포함된 단순 평당가) ③ 주변 비슷한 건물 거래. 주변 건물 거래 비교는 집예보에 아직 없어서, 국토교통부 실거래가 공개에서 상업·업무용 거래를 함께 보셔야 해요.' },
        ask: { t: `${!R ? '받는(받을) 월세' : ''}${!R && !s.land && isB ? '와 ' : ''}${isB && !s.land ? '대지 면적(평)' : ''}${!P ? (R || (isB && !s.land) ? '과 ' : '') + '매매가' : ''}을 알려 주세요.`, why: WHY + '같은 값이라도 월세가 얼마 나오는지, 땅이 얼마나 넓은지에 따라 비싼지 싼지가 달라져요', quick: [q(isB ? '대지 80평, 월세 1200 가정' : '월세 300, 8억이면?', isB ? '예: 대지 80평·월세 1,200만' : '예: 월세 300만·8억')] },
        links: [L.rtms] });
    }
    const yr = R * 12, vac = s.vac || 0, eff = R * (12 - vac), g = yr / P * 100, ge = eff / P * 100;
    const nums = [{ k: '1년 임대료', v: won(yr), s: `월 ${won(R)} × 12` }, { k: '단순 수익률', v: p1(g), s: '세금·관리비 빼기 전' }];
    let head = `1년 임대료 ${won(yr)}, 단순 수익률 ${p1(g)}예요`;
    if (vac) { nums.push({ k: `공실 ${vac}달 반영`, v: `${won(eff)} · ${p1(ge)}`, s: `월 ${won(R)} × ${12 - vac}달` }); head = `공실 ${vac}달이면 1년 임대료 ${won(eff)}, 수익률 ${p1(ge)}로 내려가요`; }
    let ex = n ? `월 ${won(R)} 중 공실 ${vac}달을 빼고 계산했어요.` : '세금(상가·건물 취득세 약 4.6%)·중개보수·관리비·수선비를 빼기 전 숫자예요. 실제 받는 임대료가 아니라 말씀하신 가정으로 계산했어요.';
    if (s.loan) {
      const rate = s.rate || 5, intr = s.loan * rate / 100, eq = P - s.loan, net = eff - intr;
      nums.push({ k: `대출 ${won(s.loan)} 이자(연 ${rate}% 가정)`, v: `1년 ${won(Math.round(intr))}`, s: `월 ${won(Math.round(intr / 12))}` });
      nums.push({ k: `내 돈 ${won(eq)} 기준 수익률`, v: p1(net / eq * 100), s: `(${won(eff)} − 이자) ÷ ${won(eq)}` });
      head = `대출 ${won(s.loan)}을 쓰면 내 돈 ${won(eq)}에 1년 ${won(Math.round(net))}이 남아요(연 ${rate}% 가정)`;
      ex = `매매가 ${won(P)}·월세 ${won(R)}${vac ? `·공실 ${vac}달` : ''} 조건이에요. 금리가 1%p 오르면 1년 이자가 ${won(Math.round(s.loan / 100))} 늘어요. 취득세·중개보수는 빼기 전이에요.`;
    }
    if (s.land) { nums.splice(1, 0, { k: '대지 평당(단순)', v: won(Math.round(P / s.land)), s: `${won(P)} ÷ 대지 ${s.land}평` }); ex = `대지 평당 ${won(Math.round(P / s.land))}은 건물값이 포함된 단순 매매가 ÷ 대지 평수예요(순수 땅값이 아니에요). ` + ex; }
    return out('yield', s, { card: { head, nums: (n ? nums.slice(-2) : nums).slice(0, 4), ex, asOf: n ? '' : '계산: 말씀하신 가정값 · 상가 취득세 지방세법 제11조' }, links: [L.rtms],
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
    if (/(받을\s*수|나와|나오|되나|돼\?|가능)/.test(t) && /입주권/.test(t)) return out('redev_right', s, { card: { head: '입주권은 이 세 가지를 확인해야 해요', ex: '① 권리산정 기준일 전에 생긴 집인지(그 뒤 지분을 쪼갠 신축 빌라는 현금청산될 수 있어요) ② 한 집을 여러 명이 나눠 가졌는지(대표 1명만 분양 자격) ③ 투기과열지구면 조합원 지위를 넘겨받을 수 있는 시기인지(재개발은 관리처분인가 뒤 제한). 조합·구청에서 조합원 자격을 확인하기 전에는 받는다고 단정할 수 없어요.', asOf: '근거: 도시 및 주거환경정비법 제39조·제77조' },
      links: [L.villa, L.zone], next: '매수 전에 무엇을 확인할지 정리해 드릴까요?', quick: [q('매수 전 확인할 서류는?', '확인할 서류')] });
    if (/빌라/.test(t)) return out('redev_right', s, { card: { head: '재개발 구역 빌라는 \'입주권이 나오는 집인지\'부터 봐요', ex: '구역 안 빌라라도 권리산정 기준일 뒤에 지어졌거나 지분을 쪼갠 집이면 새 아파트를 받지 못하고 현금청산될 수 있어요. 면적·공시가격이 작으면 분양 대상이 안 되는 기준도 시·도 조례에 있어요. 투기과열지구는 단계에 따라 조합원 지위를 넘겨받지 못하는 시기가 있어요.', asOf: '근거: 도시 및 주거환경정비법·시·도 도시정비조례' },
      links: [L.villa, L.zone], next: '입주권 자격도 확인해 볼까요?', quick: [q('입주권 받을 수 있어?', '입주권 자격')] });
    return out('redev_right', s, { card: { head: '입주 시기는 지금 단계로 가늠해요', ex: '정비구역 지정 → 조합 설립 → 사업시행인가 → 관리처분인가 → 이주·철거 → 착공 → 준공·입주 순서예요. 앞 단계일수록 남은 기간이 길고 늦어질 가능성도 커요. 집예보 정비구역 지도에서 구역별 지금 단계와 지나온 이력을 볼 수 있어요.', asOf: '근거: 도시 및 주거환경정비법 · 정비구역 고시' },
      ask: { t: '어느 구역인가요? 구역 이름이나 동 이름을 알려 주세요.', why: WHY + '구역마다 지금 단계가 달라 입주까지 남은 기간이 몇 년씩 차이 나요', quick: [q('빌라 매수 생각 중', '구역 빌라 매수')] }, links: [L.zone] });
  }

  function retire(t, s) {
    const H = s.price, N = s.need;
    if (/(증여|물려|넘기)/.test(t)) return out('retire', s, { card: { head: '집을 줄이면서 증여까지 하면 세금이 세 번 걸려요', ex: '① 지금 집을 팔 때 양도세(1세대 1주택이면 12억 원 넘는 부분만 과세) ② 작은 집을 살 때 취득세 ③ 자녀에게 줄 때 증여세(성년 자녀 10년 합산 5천만 원 공제). 현금으로 줄지 집으로 줄지, 언제 줄지에 따라 합계가 크게 달라져요. 세액은 조건을 넣어 계산해야 하고, 결정 전에는 세무사와 확인하세요.', asOf: '근거: 소득세법 제89조·상속세 및 증여세법 제53조' },
      links: [L.gift], next: '증여 세금부터 계산해 볼까요?', quick: [q('자녀에게 집 증여하면 세금은?', '증여세 계산')] });
    if (N) {
      const yr = N * 12, opts = H ? [0.5, 0.67].map(r => { const nh = Math.round(H * r / 10000) * 10000, free = H - nh; return [`${won(nh)} 집으로 옮기면`, `약 ${won(free)} 확보 → 약 ${Math.floor(free / yr)}년치`]; }) : [];
      return out('retire', s, { card: { head: `월 ${won(N)}이면 1년에 ${won(yr)}이 필요해요`, nums: [{ k: '1년 생활비', v: won(yr), s: `월 ${won(N)} × 12` }].concat(H ? [{ k: '지금 집(말씀하신 값)', v: won(H) }] : []), ex2: opts,
        ex: `${H ? '집을 줄여 생기는 돈 ÷ 1년 생활비로 몇 해를 버틸지 가늠할 수 있어요(물가·이자·세금·이사 비용 빼기 전). ' : ''}주택연금은 부부 중 한 명이 만 55세 이상이고 공시가격 12억 원 이하 주택만 가입할 수 있어요.${H && H > 200000 ? ` 시세 ${won(H)}이면 공시가격이 12억 원을 넘을 가능성이 커서 지금 집으로는 가입이 어려울 수 있어요 — 공시가격을 먼저 확인하세요.` : ''}`, asOf: '근거: 한국주택금융공사법 시행령(주택연금 가입 요건)' },
        links: [L.hf], next: '다음으로 무엇을 볼까요?', quick: [q('집 줄이고 증여도 하면?', '집 줄이기 + 증여'), q('공시가격 확인해 줘', '공시가격 확인')] });
    }
    return out('retire', s, { card: { head: `${H ? won(H) + ' 집으로 ' : ''}은퇴 자금은 세 갈래로 봐요`, ex: '① 집에 살면서 매달 받기(주택연금 — 공시가격 12억 원 이하·부부 중 한 명 만 55세 이상) ② 작은 집으로 옮겨 차이를 생활비로(양도세·취득세·이사 비용 빼고) ③ 일부를 세 주고 임대 소득. 필요한 생활비에 맞춰 나란히 비교해 드릴게요.', asOf: '근거: 한국주택금융공사 주택연금 가입 요건' },
      ask: { t: '매달 필요한 생활비가 얼마인가요?', why: WHY + '생활비에 따라 집을 얼마나 줄여야 하는지, 주택연금만으로 되는지가 달라져요', quick: [q('월 300만 필요', '월 300만 원'), q('월 500만 필요', '월 500만 원')] }, links: [L.hf] });
  }

  function supply(t, s) {
    if (/전세/.test(t) && s.region) return out('supply', s, { card: { head: `${s.region} 입주가 몰리면 그 시기 전세가 먼저 영향을 받아요`, ex: `새 아파트 입주 때는 집주인들이 잔금을 마련하려고 전세를 한꺼번에 내놓는 경우가 많아, 입주 시기 앞뒤로 ${s.region} 전세 매물이 늘고 전셋값이 약해지는 일이 흔해요. 다만 금리·주변 지역 공급·이주 수요에 따라 달라서 단정할 수는 없어요. 실제 전세 흐름은 실거래로 확인하세요.` },
      links: [L.jeonse, L.weekly], next: `${s.region} 전세 실거래도 볼까요?`, quick: [q(`${s.region} 전세 거래량`, `${s.region} 전세 거래량`)] });
    if (!s.region) return out('supply', s, { card: { head: '공급은 지역마다 달라서 지역부터 정할게요', ex: '공급은 \'입주 예정(이미 지은 집)\'과 \'분양 예정(앞으로 지을 집)\'을 나눠 봐야 해요. 전국 분양 전망 같은 설문 지수는 지역 집값을 말해 주지 않아요.' },
      ask: { t: '어느 지역(시·군·구)인가요?', why: WHY + '같은 시기에도 구마다 입주 물량이 크게 달라 전세·매매에 주는 영향이 달라져요', quick: [q('송파구 입주 물량', '송파구'), q('강남구 입주 물량', '강남구')] }, links: [L.bun] });
    return out('supply', s, { card: { head: `${s.region} 입주 예정 물량`, ex: `${s.region} 구 전체 입주 예정 세대 수 집계는 집예보에 아직 없어요(자료 준비 중). 지금은 청약홈 공고 기준 분양·입주 예정 단지 목록을 분양 화면에서 볼 수 있어요. 확인 안 된 숫자는 지어내지 않을게요.`, asOf: '입주 예정 단지: 청약홈 입주자모집공고 기준' },
      links: [L.bun], next: '입주가 전세에 주는 영향도 볼까요?', quick: [q('전세에 영향은?', '전세에 주는 영향')] });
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
    return out('registry', s, { card: { head: '등기부등본은 계약 전에 직접 떼어 보세요', ex: '대법원 인터넷등기소에서 주소만 넣으면 누구나 볼 수 있어요(열람 700원, 발급 1,000원). 갑구에서 집주인 이름이 계약하는 사람과 같은지, 압류·가압류·경매 신청이 없는지 보고, 을구에서 근저당(빚) 금액을 확인하세요. 잔금 날 아침에 한 번 더 떼어 바뀐 게 없는지 확인하세요.', asOf: '근거: 부동산등기법 · 대법원 인터넷등기소 수수료' },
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
    let R = null; try { R = await E.loadRent(S.dj.code); } catch (e) { R = null; }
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

  /** 답 하나 → { topic, card, ask, links, next, quick, pend, subj } | null — opt: { last:{sc, a}(방금 끝난 길잡이 계산), log(대화 줄), dataAt } */
  function answer(text, pend, opt) {
    opt = opt || {};
    const t = String(text || '').trim(); if (!t) return null;
    let tp = topicOf(t);
    const follow = !tp && isFollow(t, pend);
    const last = opt.last || null;
    const subj = (follow && pend && pend.subj) || subjectOf(opt.log, t) || (pend && pend.subj) || null;   // 이어지는 말은 앞에서 이야기하던 대상 그대로
    /* 소식 카드가 분양 단지인데 청약·돈·일정을 물으면 그 카드 기준으로 */
    if (!tp && subj && subj.kind === 'bun' && /(청약|자격|가능|당첨|언제|일정|현금|자금|돈|무주택|부족|다른\s*(곳|데))/.test(t) && !(pend && pend.topic && pend.topic !== 'bun' && follow)) tp = 'bun';
    /* 전세·월세 비교 계산 뒤 '현금 4억'·'이자 바뀌면' */
    if (!tp && last && last.sc === 'wolse_conv' && /(현금|대출|이자|금리)/.test(t) && t.length <= 30) tp = 'rent';
    if (!tp && pend && pend.topic === 'rent' && /(현금|대출|이자|금리|%)/.test(t)) tp = 'rent';
    /* 증여 계산 뒤 '현금 증여와 비교' */
    if (!tp && /(현금)/.test(t) && /(증여|비교)/.test(t) && ((last && last.sc === 'gift_when') || (pend && pend.topic === 'gift'))) tp = 'gift';
    /* 청약 안내 카드 뒤 '배우자 주택 이력'·'일반공급은?' */
    if (!tp && /(배우자|일반\s*공급)/.test(t) && (pend && pend.topic === 'cy' || (opt.log || []).slice(-4).some(m => m && /(특별\s*공급|특공|청약)/.test(String((m.card && m.card.head) || m.t || ''))))) tp = 'cy';
    /* 여러 채 정리 순서 계산 뒤 '한 채는 임대 중'·'순서 바꾸면 세금 차이?' */
    if (!tp && ((last && last.sc === 'multi_order') || (pend && pend.topic === 'order')) && /(순서|먼저|나중|임대|세\s*줬|세입자|살고|팔)/.test(t) && t.length <= 30) tp = 'order';
    if (!tp && follow) tp = pend.topic;
    if (!tp) return null;
    /* 처음 묻는 말인데 길잡이 계산 고민이 뚜렷하면(점수 5 이상) 그 계산이 먼저 — 재개발 단계·은퇴·증여 같은 계산 고민을 가로채지 않음 */
    if (!follow && (opt.ruleScore || 0) >= 5 && ['redev_cost', 'redev_right', 'retire', 'why'].indexOf(tp) >= 0 && !(pend && pend.topic === tp)) return null;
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
    const s = slotsOf(t, ps);
    if (subj && subj.kind === 'bun' && subj.price && !s.price && tp === 'bun') s.price = subj.price;
    let R = null;
    if (tp === 'bun') R = bun(t, s, subj);
    else if (tp === 'cy') R = cyFollow(t, s);
    else if (tp === 'rent') R = rent(t, s, last || (pend && pend.last));
    else if (tp === 'yield') R = yld(t, s, pend && pend.topic === 'yield' ? (pend.n || 0) + 1 : 0);
    else if (tp === 'land') R = land(t, s, pend && pend.topic === 'land' ? (pend.n || 0) + 1 : 0);
    else if (tp === 'redev_cost') R = redevCost(t, s);
    else if (tp === 'redev_right') R = redevRight(t, s);
    else if (tp === 'retire') R = retire(t, s);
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

  const API = { rewrite, subjectOf, subjOf, topicOf, isFollow, slotsOf, answer, danjiRent, won, man };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ATOPIC = API;
})(typeof window !== 'undefined' ? window : globalThis);
