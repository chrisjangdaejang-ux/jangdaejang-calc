/* 집예보 AI 비서 혼합형 흐름(하네스) — 1단계(engine #141·#142·#162, 대표 승인 2026-12-04 10:53 '자체 데이터·계산 도구 + 언어모델 혼합').
   순서: ① 고르기(route) — 단순한 질문은 지금처럼 자체 길잡이(guide-core, 비용 0원)로, 여러 조건·두 단지·금액 여러 개·조건 정정·이어지는 답만 혼합 경로로
         ② 계획 받기 — assets/llm-gateway.js(가린 문장만, 지금은 모의 응답) → { goal, say, slots, calls }
         ③ 확인 — 목표·칸 이름이 정해진 것인지, 금액·날짜가 사용자가 실제로 적은 값인지(지어낸 숫자는 버림), 도구가 허용 목록(assets/assistant-tools.js)에 있는지
         ④ 실행 — 허용 도구로 실제 계산(값·근거·기준일·가정) · 계획이 빠뜨린 필수 계산은 정해진 순서로 채움
         ⑤ 답 만들기 — 숫자는 모두 ④ 결과에서만. 언어모델 문장(say)은 숫자·권유 말이 든 문장을 통째로 빼고 앞머리 한 줄로만 씀
      실패·한도·꺼짐이면 null 을 돌려줘 부르는 쪽(guide.js mountChat)이 기존 자체 경로로 그대로 답해요.
   대화 상태(hst — 이 휴대폰 안 대화 줄 meta 에만): { goal, slots, need, texts(이번 상담에서 사용자가 적은 문장 — 숫자 확인용), last, at }
   브라우저 window.JDJ_HYBRID, node require 둘 다. 시험: node tools/assistant-hybrid-test.js */
(function (root) {
  'use strict';
  /* AI 답 구조(데이터 계약)·화면(디자인) — 12/22 대표 22:08 */
  const AS = () => root.JDJ_ANSWER || (typeof require === 'function' ? require('./answer-schema.js') : null), AV = () => root.JDJ_ANSWER_VIEW || (typeof require === 'function' ? require('./answer-render.js') : null);
  const GC = () => root.JDJ_GUIDE_CORE || (typeof require === 'function' ? require('./guide-core.js') : null);
  const TL = () => root.JDJ_ATOOLS || (typeof require === 'function' ? require('./assistant-tools.js') : null);
  const TLS = () => root.JDJ_TLIST || (typeof require === 'function' ? (() => { try { return require('./trade-list.js'); } catch (e) { return null; } })() : null);   // calc #411 최근 거래 공용 목록
  const ARK = () => root.JDJ_ARANK || (typeof require === 'function' ? (() => { try { return require('./asst-rank.js'); } catch (e) { return null; } })() : null);
  const AFU = () => root.JDJ_AFUT || (typeof require === 'function' ? require('./assistant-future.js') : null);   // 미래 계획 상담(engine #42)
  const SR = () => root.JDJ_SWITCH_RECOMMEND || (typeof require === 'function' ? require('./asst-switch-recommend.js') : null);
  const APC = () => root.JDJ_APARCEL || (typeof require === 'function' ? (() => { try { return require('./asst-parcel.js'); } catch (e) { return null; } })() : null);   // 지번·도로명 주소 시세(대표 12/21 20:37)
  const DSC = () => root.JDJ_DSCOPE || (typeof require === 'function' ? (() => { try { return require('./asst-deal-scope.js'); } catch (e) { return null; } })() : null);   // calc #385 대화 거래 범위(종류·매수/임차·지역·금액 역할)
  /** 대화 전체 사용자 말(오래된 것 → 지금 말)로 거래 범위 읽기 — 없으면 null */
  function scopeOf(t, info, E) {
    const DS = DSC(); if (!DS) return null;
    const us = (info && Array.isArray(info.users) && info.users.length ? info.users.map(String) : ((info && info.turns) || []).filter(x => x && x.r === 'u').map(x => String(x.t || '')));
    const cur = String(t || '').trim(), all = us.length && String(us[us.length - 1]).trim() === cur ? us : us.concat([cur]);
    try { return DS.read(all, { G: (E && E.G) || GC(), ex: { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] }, R: E && E.L && E.L.R, REG: E && E.REG, today: E && E.today }); } catch (e) { return null; }
  }
  const ACX = () => root.JDJ_ASK_CORE || (typeof require === 'function' ? require('./ask-core.js') : null);
  /** 문장 속 단지 이름·평형(ask-core nameText) — 브라우저·node 모두 */
  const nameOf = t => { const a = ACX(); return a && a.nameText ? a.nameText(t) : { name: '', hint: null }; };
  const GOALS = ['switch', 'loan', 'hold', 'fill', 'correct', 'none'];
  /* 칸 이름 → 모양(지어낸 값을 막는 확인 규칙의 종류) */
  const SLOT = { cgt_tax: 'money', buy_tax: 'money', loan_amt: 'money', sell_name: 'name', buy_name: 'name', salep: 'money', buyp: 'money', acq: 'when', acqp: 'money', hh: 'hh', rs: 'rs', rs_years: 'years', income: 'money', price: 'money', cash: 'money', debt: 'money', own: 'own', region: 'name', area: 'area', pub: 'money', resident: 'res', year: 'year', age: 'age', hold_years: 'years', joint: 'joint' };
  /* 지방(수도권·규제지역 아님) 시·도 이름 — 대출 규칙이 수도권과 달라요(LTV 70%·집값별 최대 없음·스트레스 금리 낮음). 300문항 채점 12/5: '대구 4억'을 수도권으로 계산하던 것 */
  const LOCAL_RX = /(부산|대구|광주광역|대전|울산|세종|강원|충북|충남|충청|전북|전남|전라|경북|경남|경상|제주|창원|청주|천안|전주|포항|김해|구미|원주|춘천|여수|순천|목포|진주|양산|거제|아산)/;
  const NEED_KO = { acq: '산 때', acqp: '산 가격', hh: '우리 세대 집 수', rs: '실제로 산 기간', price: '집값', income: '연 소득', pub: '공시가격', resident: '실제로 사는지' };
  const won = m => TL().won(m);
  const flatOf = s => String(s || '').replace(/\s/g, '');
  /** 조사: J('은마', '을/를') → '은마를' · '으로/로'는 ㄹ 받침이면 '로' */
  function J(w, pair) {
    w = String(w || ''); const [a, b] = pair.split('/');
    const PJ = root.JDJ_PLAIN && root.JDJ_PLAIN.J;   // 공통 받침 판별(assets/plain-words.js — 괄호·영문 끝 처리)
    if (PJ) return PJ(w, a, b);
    const c = w.charCodeAt(w.length - 1);
    const jong = c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : /[136780]$/.test(w) ? 1 : 0;
    return w + (pair === '으로/로' ? (jong && jong !== 8 ? a : b) : jong ? a : b);
  }

  /* ---------- ① 고르기 ---------- */
  const SELLBUY = /(팔고|팔아서|매도하고|처분하고)(?!나서)[^|]{0,40}?(사려|사고싶|살까|사면|매수|사도|사는|사요|살거|산다|갈아|옮|가면|가려|가고싶|이사)/;   // '사요'·'가면'(300문항 채점 12/5)
  const SLOTW = /(거주|살았|살고|실거주|보유|샀|산\s*가격|산\s*값|연봉|소득|집값|채|주택|팔|매도|대출|현금|하나)/;
  const HOLD = /(종부세|종합부동산세|보유세)/;
  const HOLD_CUE = /(내년|후년|2027|2028|2029|개정|바뀌|바뀐|달라지|살고|실거주|거주중|직접살|안살|안사는|세줬|세를줬|세주|세를주|세입자|전세줬|월세줬|전세놓|월세놓|비거주|\d{2}세|\d{2}살|년보유|년째|년가진|년가졌|보유\d|세액공제|고령)/;   // 나이·가진 기간이 있으면 세액공제까지(300문항 채점 12/5)
  /* 실제로 사는지: '안 살고'가 '살고'에 걸리지 않게 '안 산다' 쪽을 먼저 봐요 */
  const RES_N = /(안살|안사는|살지않|거주안|비거주|세줬|세를줬|세주|세를주|세입자|전세줬|월세줬|전세놓|월세놓)/;
  const RES_Y = /(살고있|살고있는|살고있어|실거주|거주중|직접살|들어가살|쭉살|지금살|사는집|살아요)/;
  /* 종부세 최소 질문(engine #168 — 대표 휴대폰 12/6): 6월 1일 기준 우리 세대 집 수·공동명의. 문장에 있으면 묻지 않고 읽어요 */
  const HH1 = /(이집하나|이집만|이것만|하나뿐|한채뿐|한채만|1채만|1채|한채|1주택|집하나|다른집없|다른집은없|1세대1주택)/, HH2 = /(두채|2채|2주택|세채|3채|3주택|네채|4채|다주택|다른집도|다른집있|다른집이있|집이여러|여러채)/;
  const JOINT_Y = /(공동명의|부부공동|공동소유|부부명의|반반명의|지분반|반씩)/, JOINT_N = /(단독명의|혼자명의|내명의|제명의|단독소유|혼자소유|본인명의)/;
  /** 이 문장에서 종부세 조건 읽기 → { hh, joint } */
  function holdConds(t) { const f = flatOf(t), o = {}; if (HH2.test(f)) o.hh = 2; else if (HH1.test(f)) o.hh = 1; if (JOINT_Y.test(f)) o.joint = 'y'; else if (JOINT_N.test(f)) o.joint = 'n'; return o; }
  /* 실제 AI 연결됨일 때 혼합 경로로 보내지 않는 것: 아주 짧은 인사·맞장구, 길잡이가 묻는 중의 단순한 숫자·예/아니요 답 */
  const GREET = /^(안녕(하세요|하십니까|히계세요)?|안뇽|하이|헬로|hi|hello|고마워(요)?|고맙습니다|감사(해요|합니다)?|땡큐|ㄱㅅ|ㅎㅇ|네|넵|넹|예|응|ㅇㅇ|ㅇㅋ|오케이|ok|okay|좋아(요)?|알겠(어요|습니다)?|그래(요)?|아니(요)?|아뇨|수고(하세요|하셨어요)?|반가워(요)?|반갑습니다)[!.~?ㅎㅋ^]*$/i;
  const SIMPLE_ANS = /^(약\s*)?[\d\s,.]+\s*(억|천|만|원|년|월|일|세|살|평|㎡|채|개|명|%|퍼센트)?[\d\s,.억천만원]*\s*(이요|요|이에요|예요|입니다|정도|쯤)?[.!]?$|^(네|넵|예|응|아니요|아뇨|아니|맞아요|맞아|있어요|없어요|있음|없음|하나|하나요|한\s*채|두\s*채)[요.!]?$/;
  /** 되묻던 것(need)을 이번 말에 이어 받지 않을지(대표 12/8 — 아침에 묻다 멈춘 흐름이 저녁의 새 질문을 답으로 받던 것): 물은 지 2시간이 지났거나 날짜가 바뀜,
      또는 종부세·조건 말 없이 시세·생활·통계 같은 새 질문('잠실엘스 시세') */
  function askOff(t, hst) {
    const G = GC(), f = flatOf(t);
    if (!G || !G.askStale) return false;
    if (G.askStale(hst && hst.at)) return true;
    return !!(G.ownQ(t) && /(시세|실거래|신고가|급매|호가|매매가|관리비|대형마트|지하철|역까지|학군|공매|경매|거래량|인구|통계|브리핑|소식|뉴스|청약|재개발|재건축)/.test(f) && !HOLD.test(f) && !/(공시|양도세|취득세|재산세)/.test(f));
  }
  /** info: { guideBusy 길잡이가 되묻는 중, ruleTop 규칙 고민 id, ruleScore, live 실제 AI 연결됨(시험 코드·서버 live), btn 단추로 보낸 글 } → true 면 혼합 경로 */
  const YESNO = /^(네|넵|넹|예|응|웅|ㅇㅇ|ㅇ|아니(요|오)?|아뇨|노|좋아(요)?|그래(요)?|그렇게\s*해(\s*주세요|줘)?|알겠(어요|습니다)?|ㅇㅋ|오케이|ok|맞아(요)?|부탁(해요|드려요)?)[.!~?]*$/i;
  /** 바로 앞 비서 말이 질문으로 끝났나(되묻기·'~볼까요?') */
  function botAsked(turns) { const b = (turns || []).filter(x => x && x.r === 'b').pop(); const x = String(b && b.t || '').trim(); return !!(b && (/[?？]/.test(x.slice(-80)) || /(인가요|할까요|볼까요|드릴까요|주실래요|있나요|있으신가요|되나요|맞나요)/.test(x.slice(-80)))); }   // 끝 80자 안에 물음(화면은 긴 답을 앞+끝으로 줄여 보냄)
  function route(text, hst, info) {
    info = info || {};
    const t = String(text || '').trim(), f = flatOf(t), G = GC();
    /* 비서가 방금 물었는데 '네'·'아니요'·'응'으로 답하면 실제 AI 가 앞 질문을 이어 받음(20~30턴 실제 AI 시험 12/10 Actions 48557220706 — 짧은 답이 규칙 경로로 빠져 빈 답 38건) */
    const replyToAsk = !!(info.live && !info.btn && t.length <= 12 && YESNO.test(f) && botAsked(info.turns));
    if (!t || (t.length < 2 && !replyToAsk && !(info.live && !info.btn)) || t.length > (info.live && !info.btn ? 2000 : 400)) return false;   // AI 켜짐이면 한 글자 말('네')도·400자 넘는 긴 질문도 AI 가(engine #333 — 긴 질문이 규칙 경로로 가던 것)
    const live = hst && hst.goal && Date.now() - (hst.at || 0) < 3 * 864e5;
    if (live && (hst.need || []).length && !askOff(t, hst)) return true;     // 이어지는 답(2시간·날짜가 바뀌었거나 새 질문이면 아님 — 대표 12/8)
    if (live && SLOTW.test(f) && t.length <= 60) return true;                  // 조건 정정('아 거주는 5년이었어')
    /* 실제 AI 가 연결된 기기(engine #162 — 대표 12/5 09:51, 00-PRIORITIES 1-1 품질 우선): 아주 짧은 인사·단추 응답·이어지는 단순 숫자 답만 빼고 혼합 경로(언어모델 + 내부 도구)가 대화를 이끌어요.
       규칙 길잡이는 실패·한도 초과·꺼짐일 때 대체 경로로만(handle 이 null·fallback 을 돌려주면 부르는 쪽이 길잡이로) */
    if (info.live) {
      if (info.btn) return false;
      /* 인사·짧은 말도 AI 가(engine #333 — 로컬 정형 답 0) */
      if (info.guideBusy && SIMPLE_ANS.test(t)) return false;
      return true;
    }
    /* 종부세 + 단지 이름(engine #168 — '○○ 34평 올해 종부세'): 연결 안 됨·길잡이가 공시가격을 묻는 중이어도 혼합 경로 — 공시가격 자동 조회·최소 질문·세액까지 한 흐름 */
    if (HOLD.test(f) && nameOf(t).name) return true;
    if (info.guideBusy) return false;                                         // 길잡이가 묻는 중이면 그 흐름 그대로
    if (HOLD.test(f) && HOLD_CUE.test(f)) return true;                        // 종부세 + 내년·실거주 여부 — 2026·2027년분 나란히(#167, 규칙 경로는 올해분만)
    if (SELLBUY.test(f)) return true;                                         // 팔고 사기(두 단지)
    if (info.ruleTop === 'rent_to_buy') return false;                      // 오프라인 전세→매수 계산은 규칙 길잡이의 보증금·상환액·현금 사용
    if (G && G.moneys(t).length >= 2) return true;                            // 금액 둘 이상 — 역할 오인 위험(#143)
    if (!info.ruleTop && t.length >= 8) return true;                          // 규칙이 못 알아들음
    return false;
  }

  /* ---------- ③ 확인: 지어낸 값 막기 ---------- */
  const HH_W = [[/(하나|한채|1채|1주택|이거하나|이집만|이것만)/, 1], [/(두채|2채|2주택)/, 2], [/(세채|3채|3주택|네채|4채)/, 3]];
  /** 칸 값 v 가 사용자가 적은 문장들(texts)에 실제로 있는지 */
  /** 금액 v(만 원)를 '팔·매도·양도·판 값' 말과 함께 썼는지(금액 뒤 12자 안 '팔·매도·양도·받', 앞 12자 안 '판 값·매도가·양도가') */
  function saleSaid(v, texts) {
    const G = GC(); if (!G || !G.moneys) return false;
    const near = (t, at, len) => { const af = t.slice(at + len, at + len + 12), iS = af.search(/(팔|판다|판대|파는|파면|매도|양도|받을|받으|받고)/), iB = af.search(/(샀|사서|사고|산\s|취득|매입|매수|구입|분양|주고)/);   // '12억에 취득했는데 팔 예정'의 12억은 산 값
      return (iS >= 0 && (iB < 0 || iS < iB)) || /(판\s*값|파는\s*값|매도\s*가|양도\s*가|팔\s*때|팔면)\S{0,4}\s*$/.test(t.slice(Math.max(0, at - 12), at)); };
    return (texts || []).some(t => { t = String(t || ''); return G.moneys(t).some(m => { if (Math.round(m.v) !== Math.round(v) || !m.s) return false;
      for (let at = t.indexOf(m.s); at >= 0; at = t.indexOf(m.s, at + 1)) if (near(t, at, m.s.length)) return true; return false; }); });
  }

  function grounded(k, v, texts, ctx) {
    const G = GC(), kind = SLOT[k], all = (texts || []).join(' \n '), f = flatOf(all);
    if (!kind || v == null || v === '') return false;
    if (kind === 'money') { const n = Math.round(+v); if (!(n > 0 && n < 1e7)) return false; return (texts || []).some(t => G.moneys(t).some(m => m.v === n)); }
    if (kind === 'name') { const s = flatOf(v).replace(/아파트$/, ''); return s.length >= 2 && s.length <= 30 && f.indexOf(s) >= 0; }
    if (kind === 'when') { const m = /^(20\d\d|19\d\d)(?:-(\d\d))?(?:-(\d\d))?$/.exec(String(v)); if (!m) return false; const ds = all.match(/\d+/g) || []; return ds.some(d => d === m[1] || (d.length === 2 && '20' + d === m[1])) && (!m[2] || ds.some(d => +d === +m[2])) && (!m[3] || ds.some(d => +d === +m[3])); }
    if (kind === 'hh') { const n = +v; if (!(n >= 1 && n <= 3)) return false; return HH_W.some(([re, h]) => h === n && re.test(f)) || new RegExp('(^|\\D)' + n + '\\s*(채|주택)').test(all); }
    if (kind === 'rs') return v === 'acq' ? /(쭉|계속|줄곧|산날부터|들어가살|살고있|지금살)/.test(f) : v === 'none' ? /(안살|살지않|거주안|세줬|세를줬|전세줬|월세줬|세입자)/.test(f) : false;
    if (kind === 'years') { const n = +v; return Number.isInteger(n) && n >= 0 && n <= 60 && new RegExp('(^|\\D)' + n + '\\s*년').test(all); }
    if (kind === 'own') return v === 'none' ? /무주택|집없/.test(f) : v === 'first' ? /(생애최초|첫집|생애첫|처음집)/.test(f) : v === 'one' ? /(1주택|한채|집이있|집있)/.test(f) : false;
    if (kind === 'res') return v === 'n' ? RES_N.test(f) : v === 'y' ? !RES_N.test(f) && RES_Y.test(f) : false;
    if (kind === 'year') { const n = +v, y0 = +String((ctx && ctx.today) || '').slice(0, 4); if (!(n >= 2026 && n <= 2030)) return false; return new RegExp('(^|\\D)' + n + '(\\D|$)').test(all) || (y0 > 0 && ((n === y0 + 1 && /내년/.test(f)) || (n === y0 && /올해|금년/.test(f)) || (n === y0 + 2 && /후년/.test(f)))); }
    if (kind === 'age') { const n = +v; return Number.isInteger(n) && n >= 19 && n <= 110 && new RegExp('(^|\\D)' + n + '\\s*(세|살)').test(all); }
    if (kind === 'joint') return v === 'y' ? JOINT_Y.test(f) : v === 'n' ? JOINT_N.test(f) : false;
    if (kind === 'area') { const n = +v; return n >= 20 && n <= 300 && (all.match(/\d+/g) || []).some(d => +d === n || Math.round(+d * 2.48) === n); }
    return false;
  }
  /** 계획 다듬기 → { goal, say, slots(믿을 값만), calls(허용 목록 통과한 것만), dropped:[버린 칸], rejected:[거부한 도구] } · 쓸 수 없으면 null */
  function sanitize(plan, texts, ctx) {
    const G = GC(), T = TL();
    if (!plan || typeof plan !== 'object' || GOALS.indexOf(plan.goal) < 0) return null;
    const out = { goal: plan.goal, say: '', slots: {}, calls: [], dropped: [], rejected: [] };
    if (plan.say) {
      /* 단지 이름 속 숫자('잠실주공5단지')는 숫자로 보지 않게 — 사용자가 적은 이름만 잠깐 바꿔 두고 숫자 문장 빼기 */
      const nm = ['sell_name', 'buy_name'].map(k => plan.slots && plan.slots[k]).filter(v => v && grounded('sell_name', v, texts));
      let say = String(plan.say); nm.forEach((v, i) => { say = say.split(String(v)).join('\u0002' + 'abcdefgh'[i] + '\u0002'); });
      say = G.aiNoNum(say, 200);
      out.say = say.replace(/\u0002([a-h])\u0002/g, (m, c) => nm['abcdefgh'.indexOf(c)] || '').slice(0, 160);
    }
    for (const [k, v] of Object.entries(plan.slots && typeof plan.slots === 'object' ? plan.slots : {})) {
      if (!SLOT[k]) { out.dropped.push(k); continue; }
      if (grounded(k, v, texts, ctx)) out.slots[k] = ['money', 'hh', 'years', 'area', 'year', 'age'].indexOf(SLOT[k]) >= 0 ? Math.round(+v) : String(v).trim();
      else out.dropped.push(k);
    }
    for (const c of (Array.isArray(plan.calls) ? plan.calls : []).slice(0, 12)) {
      if (!c || typeof c !== 'object' || !T.TOOLS[c.tool] || !Object.prototype.hasOwnProperty.call(T.TOOLS, c.tool)) { out.rejected.push(String(c && c.tool || '?').slice(0, 40)); continue; }
      /* 인자 속 숫자는 사용자가 적은 값이거나 앞 도구 결과($id)여야 해요 — 아니면 그 인자를 버림 */
      const spec = T.TOOLS[c.tool].args, args = {};
      for (const [k, v] of Object.entries(c.args || {})) {
        if (!spec[k]) continue;
        if (typeof v === 'string' && v[0] === '$') { args[k] = v.slice(0, 30); continue; }
        if (spec[k].type === 'money' && !grounded('salep', v, texts)) { out.dropped.push(c.tool + '.' + k); continue; }
        if (spec[k].type === 'int' && !(grounded('hh', v, texts) || (texts.join(' ').match(/\d+/g) || []).some(d => +d === +v))) { out.dropped.push(c.tool + '.' + k); continue; }
        if (spec[k].type === 'when' && !grounded('acq', v, texts)) { out.dropped.push(c.tool + '.' + k); continue; }
        if (spec[k].type === 'str' && !grounded('sell_name', v, texts)) { out.dropped.push(c.tool + '.' + k); continue; }
        args[k] = v;
      }
      out.calls.push({ id: String(c.id || c.tool).slice(0, 20), tool: c.tool, args });
    }
    return out;
  }

  /* ---------- ④ 실행 ---------- */
  function resolveArgs(args, R) {
    const o = {};
    for (const [k, v] of Object.entries(args || {})) {
      if (typeof v === 'string' && v[0] === '$') { const [id, fld] = v.slice(1).split('.'); const r = R[id]; if (!r || !r.ok) return null; o[k] = fld ? r.value[fld] : r.value; }
      else o[k] = v;
    }
    return o;
  }
  async function exec(calls, E, R, log) {
    const T = TL();
    for (const c of calls) {
      const args = resolveArgs(c.args, R); if (!args) { log.push({ tool: c.tool, ok: false, why: 'ref' }); continue; }
      const ck = T.checkCall({ id: c.id, tool: c.tool, args });
      if (!ck.ok) { log.push({ tool: c.tool, ok: false, why: ck.why, miss: ck.miss, bad: ck.bad }); continue; }
      const r = await T.run(ck.call, E); R[c.id] = r; log.push({ tool: c.tool, ok: !!r.ok, why: r.why || '' });
    }
  }
  async function need1(R, id, call, E, log) { if (R[id] && R[id].ok) return R[id]; await exec([Object.assign({ id }, call)], E, R, log); return R[id] || { ok: false }; }

  /* ---------- ⑤ 답 만들기 ---------- */
  const SRC1 = r => (r && r.src || []).slice(0, 1);
  const pctTxt = r => `${Math.round(r * 1000) / 10}%`;
  /** 한 줄 숫자: k 이름 · v 값(도구 결과) · s 근거 */
  const N = (k, v, s) => ({ k, v, s: s || '' });
  function asOfAll(rs) { const out = []; rs.forEach(r => { if (r && r.ok && r.asOf && out.indexOf(r.asOf) < 0) out.push(r.asOf); }); return out.slice(0, 4); }
  function assumeAll(rs) { const out = []; rs.forEach(r => [].concat(r && r.ok && r.assume || []).forEach(a => { if (a && out.indexOf(a) < 0) out.push(a); })); return out.slice(0, 6); }
  function srcAll(rs) { const out = []; rs.forEach(r => (r && r.ok && r.src || []).forEach(s => { if (s && s.t && !out.some(x => x.t === s.t)) out.push(s); })); return out.slice(0, 5); }
  const placeOf = d => d ? `${d.gu ? d.gu + ' ' : ''}${d.dong} ${d.apt}` : '';

  /** 갈아타기(두 단지) */
  /** 갈아타기 순자금만(단지 이름 없이 금액으로) — 판 값·살 값 + 말한 양도세·취득세·대출(없으면 도구로 계산, 양도세는 모르면 빼기 전으로) */
  async function composeFunds(H, E, R, log) {
    const s = H.slots, flat = flatOf((H.texts || []).join(' ')), taxZero = /양도세(가|는)?(없|0원|안나|비과세)/.test(flat);
    const at = s.buy_tax != null ? null : await need1(R, 'at', { tool: 'acq_tax', args: { price: s.buyp, houses: 1 } }, E, log);
    const ln = s.loan_amt != null ? null : await need1(R, 'ln', { tool: 'loan_limit', args: Object.assign({ price: s.buyp, own: 'none' }, /서울/.test(flat) ? { group: 'reg' } : {}) }, E, log);
    const tax = s.cgt_tax != null ? s.cgt_tax : 0, btax = s.buy_tax != null ? s.buy_tax : at && at.ok ? at.value.total : 0, loan = s.loan_amt != null ? s.loan_amt : ln && ln.ok ? ln.value.max : 0;
    const fd = await need1(R, 'fd', { tool: 'switch_funds', args: Object.assign({ sale: s.salep, tax, buy: s.buyp, buy_tax: btax, loan }, s.debt ? { debt: s.debt } : {}, s.cash ? { cash: s.cash } : {}) }, E, log);
    if (!fd.ok) return null;
    const v = fd.value, rs = [fd, at, ln].filter(Boolean), noTax = s.cgt_tax == null && !taxZero;
    const msgs = [{ hy: { kind: 'card', tag: '갈아타기 순자금', head: v.gap >= 0 ? `약 ${won(v.gap)} 남아요${noTax ? ' — 양도세를 빼기 전이에요' : ''}` : `약 ${won(-v.gap)} 모자라요${noTax ? ' — 양도세를 빼기 전이에요' : ''}`,
      nums: [N('판 돈', won(s.salep), '말씀하신 금액'), N('양도세', noTax ? '아직 모름' : taxZero && !tax ? '없음' : won(tax), noTax ? '산 때·가격·실제로 산 기간을 알려 주시면 계산해요' : '말씀하신 금액'), N('손에 남는 돈', won(v.net), `중개보수 ${won(v.sellFee)}${s.debt ? ` · 갚을 대출 ${won(s.debt)}` : ''} 뺌`),
        N('사는 데 드는 돈', won(v.need), `집값 + 취득세 ${won(btax)}${s.buy_tax != null ? '(말씀하신 금액)' : '(1주택 기준 계산)'} + 중개보수 ${won(v.buyFee)}`), N('대출', won(loan), s.loan_amt != null ? '말씀하신 금액' : '소득 심사 전 최대(무주택 기준)'), N(v.gap >= 0 ? '여유' : '부족', won(Math.abs(v.gap)), fd.basis[2])],
      basis: fd.basis, asOf: asOfAll(rs), assume: assumeAll(rs), src: srcAll(rs) } }];
    if (noTax) msgs.push({ hy: { kind: 'ask', t: '양도세에 따라 결과가 크게 달라져요. 지금 집을 산 때·산 가격·집 수·실제로 산 기간을 알려 주시면 양도세까지 넣어 다시 계산할게요.', why: '이걸 여쭤보는 이유: ' + '1세대 1주택 비과세면 양도세가 0원이고, 아니면 차익에 따라 수천만~수억 원이 나와서 갈아탈 때 남는 돈이 그만큼 달라져요' } });
    msgs.push({ hy: { kind: 'next', head: '다음에 해 볼 것', links: [{ t: '갈아타기 계산(먼저 팔기·먼저 사기)', href: 'switch/' }, { t: '대출 한도 자세히', href: 'loan/' }] } });
    return { msgs, need: noTax ? ['acq', 'acqp', 'hh', 'rs'] : [], understood: [`판 값: ${won(s.salep)}`, `살 집: ${won(s.buyp)}`].concat(s.cgt_tax != null ? [`양도세: ${won(s.cgt_tax)}`] : taxZero ? ['양도세: 없음'] : [], s.buy_tax != null ? [`취득세: ${won(s.buy_tax)}`] : [], s.loan_amt != null ? [`대출: ${won(s.loan_amt)}`] : [], s.debt ? [`갚을 대출: ${won(s.debt)}`] : [], s.cash ? [`가진 현금: ${won(s.cash)}`] : []) };
  }
  async function composeSwitch(H, E, R, log, ctx) {
    const s = H.slots, T = TL(), msgs = [];
    if (!s.sell_name || !s.buy_name) return composeFunds(H, E, R, log);
    const fs = await need1(R, 's', { tool: 'danji_find', args: { name: s.sell_name } }, E, log);
    const fb = await need1(R, 'b', { tool: 'danji_find', args: { name: s.buy_name } }, E, log);
    for (const [r, nm] of [[fs, s.sell_name], [fb, s.buy_name]]) if (!r.ok) {
      const c = (r.value && r.value.cands) || [];
      return { msgs: [{ hy: { kind: 'ask', why: '이걸 여쭤보는 이유: ' + '단지마다 실거래 시세가 달라서, 맞는 단지를 알아야 판 돈·살 돈을 정확히 계산해요', t: c.length ? `‘${nm}’ 이름의 단지가 여러 곳이에요. 어느 단지인가요? 동 이름과 함께 다시 적어 주세요.` : `‘${nm}’ 단지를 실거래 자료에서 찾지 못했어요. 단지 이름을 조금 다르게(동 이름과 함께) 적어 주세요.`, quick: c.slice(0, 3).map(d => [`~${d.dong} ${d.apt}`, `${d.gu} ${d.dong} ${d.apt}`]) } }], need: ['pick'] };
    }
    const sp = await need1(R, 'sp', { tool: 'recent_trades', args: { danji: fs.value, area: s.area } }, E, log);
    const bp = await need1(R, 'bp', { tool: 'recent_trades', args: { danji: fb.value, area: s.area } }, E, log);
    if (!sp.ok || !bp.ok) {
      /* 실거래 자료가 없어도 찾은 두 단지의 상세 화면으로는 바로(engine #176) */
      const dl = [[fs.value, s.sell_name], [fb.value, s.buy_name]].map(([d, n]) => ({ t: `${n || d.apt} 단지 정보 보기(시세·실거래·점수)`, href: T.danjiHref ? T.danjiHref(d) : '' })).filter(l => l.href);
      return { msgs: [{ hy: { kind: 'ask', why: '이걸 여쭤보는 이유: ' + '실거래 가격이 없으면 판 돈·살 돈을 짐작해야 해서, 단지 이름이나 가격을 확인해 정확히 계산하려고 해요', t: `${!sp.ok ? (s.sell_name || fs.value.apt) : (s.buy_name || fb.value.apt)}의 최근 실거래 자료가 없어 계산을 멈췄어요. 단지 이름이 맞는지 확인해 주시거나, 팔 가격·살 가격을 직접 알려 주세요.` } }].concat(dl.length ? [{ hy: { kind: 'next', head: '단지 자세히 보기', links: dl } }] : []), need: [] };
    }
    const sale = s.salep || sp.value.price, buy = s.buyp || bp.value.price, A = fs.value, B = fb.value;
    /* 화면 이름: 사용자가 부른 이름(실거래 신고 이름이 다르면 '이렇게 이해했어요'에 함께) */
    const nA = s.sell_name || A.apt, nB = s.buy_name || B.apt;
    const at = await need1(R, 'at', { tool: 'acq_tax', args: { price: buy, houses: 1, code: B.code, gu: B.gu, over85: bp.value.area > 85 ? 'y' : 'n' } }, E, log);
    const ln = await need1(R, 'ln', { tool: 'loan_limit', args: { price: buy, code: B.code, own: 'none', income: s.income } }, E, log);
    const rg = await need1(R, 'rg', { tool: 'reg_check', args: { code: B.code, dong: B.dong } }, E, log);
    const understood = [`파는 집: ${A.gu ? A.gu + ' ' : ''}${A.dong} ${nA}${flatOf(A.apt) !== flatOf(nA) ? `(실거래 신고 이름 ‘${A.apt}’)` : ''}`, `살 집: ${B.gu ? B.gu + ' ' : ''}${B.dong} ${nB}${flatOf(B.apt) !== flatOf(nB) ? `(실거래 신고 이름 ‘${B.apt}’)` : ''}`,
      s.salep ? `파는 가격: ${won(s.salep)}(말씀하신 금액)` : `파는 가격: 최근 실거래 ${J(won(sp.value.price), '으로/로')} 봤어요`, s.buyp ? `사는 가격: ${won(s.buyp)}(말씀하신 금액)` : ''].filter(Boolean);
    const need = [];
    if (!s.acq) need.push('acq'); if (!s.acqp) need.push('acqp'); if (!s.hh) need.push('hh'); if (!s.rs && s.rs_years == null) need.push('rs');
    const priceNums = [N(`${nA} 최근 실거래(파는 가격)`, won(sp.value.price), `${sp.value.band} · ${T.ymKo(sp.value.at)}까지 3개월 중간값`), N(`${nB} 최근 실거래(사는 가격)`, won(bp.value.price), `${bp.value.band} · ${T.ymKo(bp.value.at)}까지 3개월 중간값`)];
    if (need.length) {
      /* 정보 먼저: 세금 빼기 전 차이 + 대출·취득세 → 그다음 꼭 필요한 조건만 묻기 */
      const f0 = await need1(R, 'f0', { tool: 'switch_funds', args: { sale, tax: 0, buy, buy_tax: at.ok ? at.value.total : 0, loan: ln.ok ? ln.value.max : 0, debt: s.debt, cash: s.cash } }, E, log);
      const g0 = f0.ok ? f0.value.gap : 0, rs = [sp, bp, at, ln, f0];
      msgs.push({ hy: { kind: 'card', tag: '먼저 알아본 것', head: g0 < 0 ? `양도세를 빼기 전에도 약 ${won(-g0)} 모자라요` : `양도세를 빼기 전에는 약 ${won(g0)} 남아요 — 세금에 따라 달라져요`,
        nums: priceNums.concat([N('살 때 대출 최대', won(ln.value.max), ln.value.noIncome ? '소득 심사 전 · 무주택(먼저 팔고 사는 순서)' : ln.basis[0]), N('살 때 취득세(지방교육세 포함)', won(at.value.total), `세율 ${Math.round(at.value.rate * 10000) / 100}% · 산 뒤 1주택 기준`), N('세금 빼기 전 차이', (g0 < 0 ? '부족 ' : '여유 ') + won(Math.abs(g0)), '판 돈 − 중개보수 + 대출 − (사는 가격 + 취득세 + 중개보수)')]),
        asOf: asOfAll(rs), assume: assumeAll(rs), src: srcAll(rs) } });
      const qs = need.map(k => NEED_KO[k]);
      const ex = `예: ${!s.acq || !s.acqp ? '2012년 3월에 9억에 샀고, ' : ''}${!s.hh ? '집은 이거 하나, ' : ''}${need.indexOf('rs') >= 0 ? '쭉 살았어요' : ''}`.replace(/, $/, '');
      msgs.push({ hy: { kind: 'ask', why: whyHy(need, s, E, { sale, region: { code: A.code, name: A.gu }, fb: '1세대 1주택 비과세면 양도세가 0원일 수도 있고, 아니면 몇억 원이 나와서 갈아탈 때 남는 돈이 그만큼 달라져요' }), t: `양도세는 ${qs.join('·')}에 따라 몇억 원씩 달라져요. 정확히 계산하려고 이것만 여쭤볼게요. 한 문장으로 적어 주셔도 돼요. ${ex}`,
        quick: s.acq && s.acqp ? (need.indexOf('hh') >= 0 ? [[`~${nA} 하나예요`, `${nA} 하나예요`], ['~2채예요', '2채예요']] : [['~쭉 살았어요', '산 날부터 쭉 살았어요'], ['~안 살았어요', '안 살았어요']]) : [] } });
      /* 묻는 중에도 말한 두 단지의 상세 화면으로 바로(engine #176 — 단지를 말하면 늘 링크) */
      const djA = [[B, nB, bp.value.band], [A, nA, sp.value.band]].map(([d, n, b]) => ({ t: `${n} 단지 정보 보기(시세·실거래·점수)`, href: T.danjiHref ? T.danjiHref(d, b) : '' })).filter(l => l.href);
      if (djA.length) msgs.push({ hy: { kind: 'next', head: '단지 자세히 보기', links: djA }, dj: { code: B.code, dong: B.dong, apt: B.apt, band: bp.value.band } });
      return { msgs, need, understood };
    }
    /* 조건이 다 모였으면: 양도세 → 손에 남는 돈 → 부족/여유 → 두 단지 비교 → 놓친 변수 → 다음 행동 */
    const tx = await need1(R, 'tx', { tool: 'transfer_tax', args: { acq: s.acq, acqp: s.acqp, salep: sale, hh: s.hh, rs_months: s.rs_years != null ? s.rs_years * 12 : undefined, live: s.rs_years == null ? s.rs : undefined, code: A.code, gu: A.gu } }, E, log);
    if (!tx.ok && (tx.need || []).indexOf('adj') >= 0) return { msgs: [{ hy: { kind: 'ask', t: `${J(A.gu || '그 지역', '이/가')} 산 날(${T.isoKo(tx.value && tx.value.acqDate || '')}) 조정대상지역이었나요? 집예보 이력표로 판단하지 못해 여쭤봐요.`, why: tx.ask && tx.ask.why, quick: [['~네, 조정대상지역이었어요', '조정대상지역이었어요'], ['~아니요', '조정대상지역 아니었어요']] } }], need: ['adj'] };
    if (!tx.ok) return { msgs: [{ hy: { kind: 'ask', t: '양도세를 계산하지 못했어요. 산 때(연·월)와 산 가격을 다시 적어 주세요.', why: tx.ask && tx.ask.why ? tx.ask.why : '이걸 여쭤보는 이유: ' + '산 날로 보유 기간(비과세·공제)이 정해지고, 산 값과 판 값의 차이에 세금이 붙어서 이 두 가지가 꼭 필요해요' } }], need: tx.need && tx.need.length ? tx.need : ['acq', 'acqp'] };
    const fd = await need1(R, 'fd', { tool: 'switch_funds', args: { sale, tax: tx.value.total, buy, buy_tax: at.value.total, loan: ln.value.max, debt: s.debt, cash: s.cash } }, E, log);
    const cm = await need1(R, 'cm', { tool: 'danji_compare', args: { a: A, b: B, area: s.area } }, E, log);
    const gap = fd.value.gap, rs = [tx, fd, sp, bp, at, ln];
    const card = { kind: 'card', tag: '갈아타기 계산', head: gap >= 0 ? `계산상 가능해 보여요 — 약 ${won(gap)} 남아요` : `이 조건이면 약 ${won(-gap)} 모자라요`,
      nums: [N(`${nA} 판 돈`, won(sale), s.salep ? '말씀하신 가격' : '최근 실거래 중간값'), N('양도세(지방소득세 포함)', won(tx.value.total), tx.basis[1]), N('손에 남는 돈', won(fd.value.net), `중개보수 ${won(fd.value.sellFee)} 뺌`),
        N(`${nB} 사는 데 드는 돈`, won(fd.value.need), `집값 + 취득세 ${won(at.value.total)} + 중개보수 ${won(fd.value.buyFee)}`), N('대출 최대', won(ln.value.max), ln.value.noIncome ? '소득 심사 전 최대' : ln.basis[0]), N(gap >= 0 ? '여유' : '부족', won(Math.abs(gap)), fd.basis[2])],
      basis: tx.basis.concat(fd.basis.slice(0, 2)), asOf: asOfAll(rs), assume: assumeAll(rs), src: srcAll(rs) };
    if (H.changed && H.changed.length && H.last) {
      card.changed = H.changed.map(c => `${c.k}: ${c.from} → ${c.to}`);
      card.diff = [`양도세 ${won(H.last.tax)} → ${won(tx.value.total)}`, `${H.last.gap >= 0 ? '여유' : '부족'} ${won(Math.abs(H.last.gap))} → ${gap >= 0 ? '여유' : '부족'} ${won(Math.abs(gap))}`];
    }
    msgs.push({ hy: card });
    if (cm.ok) msgs.push({ hy: { kind: 'cmp', tag: '두 단지 비교', head: `${nA} vs ${nB}`, rows: [['', nA, nB]].concat(cm.value.rows), asOf: [cm.asOf], src: SRC1(cm) } });
    /* 놓친 변수(묻지 않았지만 결정에 중요한 것) — 내부 도구·규칙표·공식 발표 상태로만 */
    const vars = [], due = [];
    if (E.T.REFORM && E.T.CGT_RULES) {
      /* 2026 세제개편(엔진 #166 — tax-engine 양도일 기준 규칙표): 같은 조건으로 파는 날만 바꿔 계산(집값은 그대로라고 가정) */
      const at2 = d => need1(R, 'tx' + d.slice(0, 4), { tool: 'transfer_tax', args: { acq: s.acq, acqp: s.acqp, salep: sale, hh: s.hh, rs_months: s.rs_years != null ? s.rs_years * 12 : undefined, live: s.rs_years == null ? s.rs : undefined, code: A.code, gu: A.gu, sale_date: d } }, E, log);
      const y8 = await at2('2028-01-01'), y9 = await at2('2029-01-01');
      if (y8.ok && y9.ok && (y8.value.total !== tx.value.total || y9.value.total !== tx.value.total)) {
        const st = E.T.REFORM.status === 'passed' ? `${E.T.REFORM.note || '국회 통과'} — 공포·시행령으로 다시 확인` : E.T.REFORM.status === 'bill' ? '정부안 — 국회 처리 확인 필요' : '확정';
        vars.push({ t: `세법 개정(${st})`, d: `같은 값에 팔아도 파는 날에 따라 양도세가 달라져요: 오늘 ${won(tx.value.total)} · 2028년 1월 1일 이후 ${won(y8.value.total)} · 2029년 1월 1일 이후 ${won(y9.value.total)}. 장기보유 공제가 거주 중심으로 바뀌고 공제 한도가 생기기 때문이에요(집값은 지금 그대로라고 보고 계산).`, src: '소득세법 개정 — 양도일 기준 규칙표(tax-engine)' });
      }
    } else if (s.hh === 1 && tx.value.ltdTable === 2) vars.push({ t: '세제 개편안(정부안 — 국회 처리 확인 필요)', d: '정부 2026 세제개편안은 2028년부터 1주택 장기보유특별공제를 거주 중심으로 바꾸고, 2029년부터 공제 한도를 두는 내용이에요. 위 양도세는 지금 법으로 계산했어요 — 2028년 이후에 팔면 달라질 수 있어요.', src: '기획재정부 2026 세제개편안 발표(2026.7.30)' });
    const ln1 = await need1(R, 'ln1', { tool: 'loan_limit', args: { price: buy, code: B.code, own: 'one', income: s.income } }, E, log);
    const tt = E.T.tempTwoDeadline(tx.value.acqDate, tx.value.saleAdj, E.today, rg.ok && rg.value.adj);
    vars.push({ t: '먼저 팔까, 먼저 살까', d: `먼저 팔면 대출 최대 ${won(ln.value.max)}(무주택), 먼저 사면 ${won(ln1.ok ? ln1.value.max : 0)}(기존 집 처분 조건)이에요. 먼저 사면 ${J(nA, '을/를')} 새 집 잔금일부터 ${tt.years}년 안에 팔아야 비과세·대출 약정을 지켜요.`, src: '대출 규칙·소득세법 시행령 제155조' });
    const buyV = { t: '살 때 세금·비용', d: `${J(nB, '을/를')} 사면 취득세(세율 ${Math.round(at.value.rate * 10000) / 100}%) ${J(won(at.value.total), '과/와')} 중개보수 ${J(won(fd.value.buyFee), '이/가')} 더 들어요 — 위 계산에 넣었어요.`, src: '지방세법 제11조' };
    /* 종부세 개정(엔진 #167 — tax-engine 과세 연도 규칙표 CPT_RULES): 공시가격은 보통 시세보다 낮아, 사는 가격이 12억 원 이하면 1주택 종부세는 없음 → 12억 넘을 때만 짚음.
       공시가격을 모르니 금액은 만들지 않고 규칙(실거주 14억·비거주 12억)과 계산 화면만 — 금액은 comp_tax 도구(공시가격을 받으면) */
    const cr = E.T.CPT_RULES && E.T.compTax && E.T.CPT_RULES.find(r => r.id !== 'cpt-now' && r.from === 2027);
    let cptDue = null;
    if (cr) {
      /* 공제액도 엔진에서(규칙표가 바뀌면 문장도 따라 바뀜) — 만원 */
      const dedOf = (year, resident) => Math.round(E.T.compTax({ prices: [1e4], one: true, year, resident }).ded / 1e4);
      const dIn = dedOf(cr.from, true), dOut = dedOf(cr.from, false), dNow = dedOf(2026);
      if (buy > dOut) {
        buyV.t = '살 때·가진 동안 세금';
        buyV.d += ` 가진 동안에는 종부세도 봐야 해요: ${cr.from}년분부터 1주택은 공시가격 기준 실제로 살면 ${won(dIn)}, 안 살고 세를 주면 ${won(dOut)}까지 종부세가 없어요(지금은 ${dNow === dOut ? '둘 다 ' : ''}${won(dNow)}). 사는 가격이 ${won(buy)}이라 공시가격이 ${won(dOut)}을 넘을 수 있어요 — 공시가격을 알려 주시면 ${cr.from - 1}년분·${cr.from}년분을 나란히 계산해 드려요.`;
        buyV.src += ` · 종합부동산세법 개정(${cr.status === 'passed' ? '국회 통과 2026.12.2 — 공포·시행령으로 다시 확인' : '확정'})`;
        cptDue = { d: `${cr.from}-06-01`, t: `종부세 과세기준일 — ${cr.from}년분부터 실거주 1주택 공제 ${won(dIn)}` };
      }
    }
    vars.push(buyV);
    if (rg.ok && rg.value.thp) {
      vars.push({ t: '토지거래허가구역', d: `${B.dong} 아파트는 토지거래허가구역이에요${rg.value.thp.until ? `(${T.isoKo(rg.value.thp.until)}까지 지정)` : ''}. 구청 허가를 받아야 살 수 있고, 허가받은 대로 직접 살아야 해요 — 세입자가 있는 채로 사기 어려워요.`, src: (rg.src[0] && rg.src[0].t) || '' });
      if (rg.value.thp.until && rg.value.thp.until > E.today) due.push({ d: rg.value.thp.until, t: '토지거래허가구역 지정 기한 — 연장 발표 확인' });
    }
    if (rg.ok && rg.value.ovh) vars.push({ t: '재건축 조합원 자격', d: '투기과열지구 재건축 단지는 조합설립인가 뒤에 사면 조합원이 못 될 수 있어요. 사기 전에 구역 단계와 예외 조건을 꼭 확인하세요.', src: '도시 및 주거환경정비법 제39조' });
    if (cptDue) due.push(cptDue);   // 토지거래허가 기한 등 더 가까운 날 뒤에
    msgs.push({ hy: { kind: 'vars', tag: '놓치기 쉬운 것', head: '결정 전에 함께 보세요', items: vars.slice(0, 4), asOf: [rg.ok ? rg.asOf : ''].filter(Boolean) } });
    const cmpHref = E.cmpHref ? E.cmpHref(A, B) : 'ask/';
    /* 기존 단지 상세 화면으로 바로(engine #176) — 살 집 먼저 */
    const djL = [[B, nB, bp.value.band], [A, nA, sp.value.band]].map(([d, n, b]) => ({ t: `${n} 단지 정보 보기(시세·실거래·점수)`, href: T.danjiHref ? T.danjiHref(d, b) : '' })).filter(l => l.href);
    msgs.push({ hy: { kind: 'next', head: '다음에 해 볼 것', links: djL.concat([{ t: '두 단지 나란히 비교', href: cmpHref }, { t: '갈아타기 계산(먼저 팔기·먼저 사기)', href: 'switch/' }, { t: '양도세 자세히', href: 'tax/' }]),
      quick: [['~거주는 5년이었어요', '산 기간 고치기'], ['~팔 가격을 바꿔 볼게요', '파는 가격 바꾸기']] }, card: { head: `${nA} → ${nB} 갈아타기`, due }, dj: { code: B.code, dong: B.dong, apt: B.apt, band: bp.value.band } });
    H.last = { tax: tx.value.total, gap, ts: Date.now() };
    return { msgs, need: [], understood };
  }

  /** 되묻기 이유 한 줄(대표 12/5 12:09): 아는 값으로 guide-core whyAsk 가 두 경우를 같은 엔진으로 계산한 금액 차이를 먼저, 못 하면 x.fb 설명 */
  function whyHy(keys, s, E, x) {
    x = x || {}; const G = GC(), W = '이걸 여쭤보는 이유: ';
    const iso = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? v : /^\d{4}-\d{2}$/.test(String(v || '')) ? `${v}-${String(new Date(Date.UTC(+v.slice(0, 4), +v.slice(5, 7), 0)).getUTCDate()).padStart(2, '0')}` : /^\d{4}$/.test(String(v || '')) ? `${v}-12-31` : '';
    const a = { acq: iso(s.acq), acqp: s.acqp, salep: x.sale || s.salep, hh: s.hh, rs: s.rs_years != null ? 'past' : s.rs === 'acq' ? 'acq' : s.rs === 'none' ? 'none' : undefined, rsm: s.rs_years != null ? s.rs_years * 12 : undefined, region: x.region, price: s.price || s.buyp };
    if (G && G.whyAsk) for (const k of keys || []) { const w = G.whyAsk(k, a, E, x.sc); if (/ 달라져요$/.test(w) && /약 /.test(w)) return w; }
    return W + (x.fb || (G && G.WHY_TXT && G.WHY_TXT[(keys || [])[0]]) || '이 값에 따라 계산 결과가 달라져서 정확히 맞추려고 여쭤봐요');
  }
  /** 대출(집값 + 연 소득) — 금액 역할을 문맥으로 구분해 '이렇게 이해했어요'에 먼저 보여 줌 */
  async function composeLoan(H, E, R, log) {
    const s = H.slots, msgs = [];
    if (!s.price) return { msgs: [{ hy: { kind: 'ask', t: '살 집 가격을 알려 주세요. 예: 9억 집', why: '이걸 여쭤보는 이유: ' + '집값 구간에 따라 담보 비율(LTV)과 가격대별 최대 대출(15억 이하 6억 원 등)이 달라져서, 집값 없이는 한도를 계산할 수 없어요' } }], need: ['price'] };
    const own = s.own || 'none';
    const regs = s.group ? [[s.group, s.code]] : [['reg', null], ['capfree', null]];
    const out = [];
    for (const [g, code] of regs) { const r = await need1(R, 'l_' + g, { tool: 'loan_limit', args: Object.assign({ price: s.price, own, income: s.income }, code ? { code } : { group: g }) }, E, log); out.push([g, r]); }
    const GN = { reg: '서울 등 규제지역', capfree: '수도권 비규제지역', local: '지방' };
    const r0 = out[0][1]; if (!r0.ok) return null;
    const same = out.length > 1 && out.every(([, r]) => r.ok && r.value.max === r0.value.max);
    if (same) out.length = 1;
    const BYK = { LTV: '담보 비율(LTV)', DSR: '연 소득 기준(DSR)', CAP: '가격대별 최대 금액', DTI: '연 소득 기준(DTI)', BAN: '대출 금지 규칙' };
    const head = same ? `지역과 상관없이 최대 ${won(r0.value.max)}까지 빌릴 수 있어요 — ${BYK[r0.value.by] || '대출 규칙'}이 한도를 정해요` : out.length > 1 ? `${GN.reg}이면 최대 ${won(out[0][1].value.max)}, ${GN.capfree}이면 최대 ${won(out[1][1].value.max)}까지 빌릴 수 있어요` : `최대 ${won(r0.value.max)}까지 빌릴 수 있어요`;
    const nums = [];
    out.forEach(([g, r]) => { if (r.ok) nums.push(N(`${out.length > 1 ? GN[g] + ' · ' : ''}대출 최대`, won(r.value.max), r.basis[0]), N(`${out.length > 1 ? GN[g] + ' · ' : ''}매달 갚을 돈`, won(r.value.pay), `${r.value.term}년 · 연 ${r.value.rate}%`)); });
    nums.push(N(out.length > 1 ? '필요한 내 돈(규제지역 기준)' : '필요한 내 돈', won(r0.value.cashNeed), '집값 − 대출 · 취득세·중개보수는 따로'));
    const rs = out.map(x => x[1]);
    msgs.push({ hy: { kind: 'card', tag: '대출 한도', head, nums, basis: r0.basis, asOf: asOfAll(rs), assume: assumeAll(rs), src: srcAll(rs) } });
    const ask = [];
    let ownMatters = false;
    if (!s.own) { const rf = await need1(R, 'l_first', { tool: 'loan_limit', args: Object.assign({ price: s.price, own: 'first', income: s.income }, s.code ? { code: s.code } : { group: s.group || 'reg' }) }, E, log); ownMatters = rf.ok && rf.value.max !== r0.value.max; }
    if (!s.group && !same) ask.push('어느 지역 집인지');
    if (!s.own && ownMatters && !s.group) ask.push('생애 첫 집인지');
    if (ask.length) msgs.push({ hy: { kind: 'ask', why: '이걸 여쭤보는 이유: ' + (!same && out.length > 1 && out[0][1].ok && out[1][1].ok ? `${won(s.price)} 집이면 규제지역은 최대 ${won(out[0][1].value.max)}, 수도권 비규제지역은 ${won(out[1][1].value.max)}까지라 약 ${won(Math.abs(out[0][1].value.max - out[1][1].value.max))} 달라져요` : '생애 첫 집이면 담보 비율(LTV)이 더 높아 같은 집값에서도 한도가 달라져요'), t: `${ask.join('·')}에 따라 한도가 달라져요. 알려 주시면 하나로 정확히 맞춰 드릴게요.`, quick: [['~서울이에요', '서울이에요'], ['~경기 비규제 지역이에요', '경기 비규제 지역'], ['~생애 첫 집이에요', '생애 첫 집이에요']] } });
    msgs.push({ hy: { kind: 'next', head: '다음에 해 볼 것', links: [{ t: '대출 한도 자세히', href: 'loan/' }, { t: '이 예산으로 살 수 있는 단지', href: 'buy/' }] }, card: { head: '대출 한도', due: [] } });
    return { msgs, need: ask.length ? ['region'] : [] };
  }

  /** 종부세(공시가격 1채) — 지금 법 과세 연도와 개정 첫해(CPT_RULES)를 나란히(엔진 #167).
      숫자는 모두 comp_tax(= tax-engine compTax). 공시가격은 사용자가 말한 값만 — 시세로 짐작하지 않음. 실제로 사는지 모르면 두 갈래 모두 */
  async function composeHold(H, E, R, log) {
    const s = H.slots, msgs = [], y0 = +String(E.today || '').slice(0, 4) || 2026, T = TL();
    const resKo = { y: '살고 있음', n: '세를 줌(안 살고 있음)' };
    if (s.hh >= 2) {
      msgs.push({ hy: { kind: 'ask', t: '집이 여러 채면 모든 집의 공시가격을 합쳐 계산하고, 1주택 공제·고령·장기보유 세액공제가 없어요. 세금 계산기에서 집마다 공시가격을 넣어 주세요.', why: '이걸 여쭤보는 이유: ' + '여러 채면 공시가격을 모두 합친 금액에서 9억 원만 빼고 세금을 매겨서, 집마다 공시가격이 있어야 금액을 낼 수 있어요' } });
      msgs.push({ hy: { kind: 'next', head: '다음에 해 볼 것', links: [{ t: '종부세 계산(여러 채)', href: 'tax/#cpt' }] } });
      return { msgs, need: [], understood: [`우리 세대 집: ${s.hh}채 이상`] };
    }
    /* 공시가격을 말하지 않았으면 묻지 않고 집예보 공시가격 자료에서 찾기(engine #162 — 대표 12/5 09:51 '공시가격 집예보에 있지 않나?'):
       단지 이름(계획 칸 → 문장에서 이름 부분) → danji_find(오타·'1차'도 가장 비슷한 단지) → comp_tax(danji, 평형) 가 국토교통부 공시가격 같은 평형 중간값으로 계산 */
    /* 이름·평형은 가장 최근 문장부터(engine #168 — 앞서 실패한 이름·첫 문장에 붙들려 새로 말한 단지를 못 찾던 것) */
    const all = (H.texts || []).join(' '), dt = T.danjiText(all, E.A), lt = nameOf((H.texts || [])[(H.texts || []).length - 1] || '');
    const area = (lt.hint && lt.hint.area) || (s.area >= 40 ? s.area : null) || (dt.hint && dt.hint.area) || (H.gs && H.gs.area) || null;
    if (H.gs && s.pub !== H.gs.v) H.gs = null;                                // 사용자가 공시가격을 고치면 그 값으로
    let dj = H.dj || null;
    if (!s.pub && !dj) {
      const name = H.dname || lt.name || s.sell_name || s.buy_name || T.danjiText((H.texts || [])[0] || '', E.A).name || dt.name;
      if (name) {
        const fd = await need1(R, 'hd', { tool: 'danji_find', args: { name: String(name).slice(0, 40) } }, E, log);
        if (fd.ok) { dj = H.dj = fd.value; H.cands = null; }
        else if (fd.why === 'many' && fd.value && fd.value.cands && fd.value.cands.length) {
          const c = fd.value.cands.slice(0, 4);
          H.cands = c;
          msgs.push({ hy: { kind: 'ask', why: '이걸 여쭤보는 이유: ' + '종부세는 단지마다 다른 공시가격으로 계산해서, 단지를 골라야 세금이 정확해요', t: `‘${name}’ 이름의 단지가 여러 곳이에요. 어느 단지인가요? 고르시면 그 단지의 공시가격으로 바로 계산해 드려요.`, quick: c.map(d => [`~${d.gu ? d.gu + ' ' : ''}${d.dong} ${d.apt}`, `${d.gu ? d.gu + ' ' : ''}${d.dong} ${d.apt}`]) } });
          return { msgs, need: ['danji'], understood: [`단지: ‘${name}’ — 후보가 여러 곳이에요`] };
        } else H.nf = name;
      }
    }
    const base = s.pub ? { price: s.pub } : dj ? { danji: { code: dj.code, dong: dj.dong, apt: dj.apt, jibun: dj.jibun }, area: area || undefined } : null;
    const askPub = why => {
      msgs.push({ hy: { kind: 'ask', why: '이걸 여쭤보는 이유: ' + '종부세는 시세가 아니라 공시가격(보통 시세보다 낮아요)으로 계산해서, 시세로 짐작하면 세금이 틀려져요', t: `${why}종부세는 시세가 아니라 공시가격으로 계산해요.${s.mkt ? ' 말씀하신 금액은 시세라서 공시가격을 짐작해 계산하지 않을게요.' : ''} 단지 이름과 평형을 알려 주시면 공시가격을 찾아 계산하고, 공시가격을 아시면 바로 적어 주셔도 돼요. ${y0}년분과 내년분을 나란히 계산해 드려요. 예: 은마 34평 · 공시가격 16억`, quick: [] } });
      msgs.push({ hy: { kind: 'next', head: '공시가격 찾기', links: [{ t: '부동산 공시가격 알리미', href: 'https://www.realtyprice.kr/notice/main/mainBody.htm' }] } });
      return { msgs, need: ['pub'], understood: [s.resident ? `실제로 사는지: ${resKo[s.resident]}` : ''].filter(Boolean) };
    };
    if (!base) return askPub(H.nf ? `‘${H.nf}’ 단지를 실거래 자료에서 찾지 못했어요(이름이 다르게 신고됐거나 아파트가 아닐 수 있어요). 동 이름과 함께 다시 적어 주세요. 예: 대치동 은마 34평. ` : '');
    const cr = (E.T.CPT_RULES || []).filter(r => r.from > y0).sort((a, b) => a.from - b.from)[0];
    const y1 = cr ? cr.from : y0 + 1;
    const call = (id, a) => need1(R, id, { tool: 'comp_tax', args: Object.assign({}, base, { age: s.age, years: s.hold_years }, a) }, E, log);
    const c0 = await call('c0', { year: y0 });
    if (!c0.ok) {
      if (dj && c0.why === 'nogongsi') {
        /* 못 찾은 이유를 그대로(engine #168): 자료를 못 받음 · 단지 짝이 없음 · 그 평형이 없음(있는 평형 단추) */
        const rs = (c0.value && c0.value.reason) || '', bands = (c0.value && c0.value.bands) || [], nm = `${dj.gu ? dj.gu + ' ' : ''}${dj.dong} ${dj.apt}`;
        if (rs === 'noband' && bands.length) {
          H.bands = bands.slice(0, 4);
          msgs.push({ hy: { kind: 'ask', why: '이걸 여쭤보는 이유: ' + '종부세는 같은 단지라도 평형마다 공시가격이 달라서, 평형을 골라야 세금이 정확해요', t: `${nm} 공시가격 자료에 말씀하신 평형(전용 약 ${area}㎡)이 없어요. 아래 평형 중 하나인가요?`, quick: H.bands.map(b => [`~${dj.apt} ${b.band} 종부세`, b.band]) } });
          msgs.push({ hy: { kind: 'next', head: '공시가격 찾기', links: [{ t: '부동산 공시가격 알리미', href: 'https://www.realtyprice.kr/notice/main/mainBody.htm' }] } });
          return { msgs, need: ['pub'], understood: [`단지: ${nm}`] };
        }
        H.dj = null;
        return askPub(rs === 'load' ? `${nm} 공시가격 자료를 지금 불러오지 못했어요(인터넷 연결이나 자료 서버 문제일 수 있어요). 잠시 뒤 다시 물어봐 주세요. `
          : `${J(`${nm}${area ? `(전용 약 ${area}㎡)` : ''}`, '은/는')} 국토교통부 공동주택 공시가격 자료에서 짝을 찾지 못했어요(새로 지었거나 지번·이름이 달라 맞추지 못했을 수 있어요). `);
      }
      return null;
    }
    const gs = c0.value.pub;
    if (gs) { s.pub = c0.value.price; H.gs = gs; }
    const ys = s.resident ? [[s.resident, await call('c1' + s.resident, { year: y1, resident: s.resident })]] : [['y', await call('c1y', { year: y1, resident: 'y' })], ['n', await call('c1n', { year: y1, resident: 'n' })]];
    if (ys.some(([, r]) => !r.ok)) return null;
    let c2 = null;
    if (s.year && s.year > y1 && s.resident) c2 = await call('c2', { year: s.year, resident: s.resident });
    const vt = r => r.value.none ? '없음' : `${r.value.lowerBound ? '적어도 ' : ''}${won(r.value.total)}`;
    const lab = { y: '실제로 살면', n: '세를 주면(안 살면)' };
    const same1 = ys.length === 2 && ys[0][1].value.total === ys[1][1].value.total;
    const head = s.resident ? `${y0}년분 ${vt(c0)} → ${y1}년분 ${vt(ys[0][1])}${ys[0][1].value.none ? '(종부세 없음)' : ''}`
      : same1 ? `${y0}년분 ${vt(c0)} → ${y1}년분 ${vt(ys[0][1])}`
      : `${y0}년분 ${vt(c0)} · ${y1}년분은 실제로 사는지에 따라 달라요 — 살면 ${vt(ys[0][1])}, 세를 주면 ${vt(ys[1][1])}`;
    const nums = [N(`${y0}년분(지금 법)`, vt(c0), c0.basis[0])].concat((same1 ? ys.slice(0, 1) : ys).map(([k, r]) => N(`${y1}년분${same1 ? '(바뀌는 법)' : ' · ' + lab[k]}`, vt(r), r.basis[0])));
    if (c2 && c2.ok) nums.push(N(`${s.year}년분 · ${lab[s.resident]}`, vt(c2), c2.basis[0]));
    /* 부부 공동명의(engine #168): 각자 1/2 지분으로 9억 원씩 공제한 금액(같은 엔진 compTax) — 1세대 1주택 특례(위 금액)와 둘 중 적은 쪽을 9월에 신청해 고를 수 있어요 */
    let jt = null;
    if (s.joint === 'y' && s.pub > 0) {
      const half = Math.round(s.pub / 2), j0 = await need1(R, 'cj', { tool: 'comp_tax', args: { price: half, one: 'n', year: y0 } }, E, log);
      if (j0 && j0.ok) {
        const sum = j0.value.none ? 0 : Math.round((j0.value.total_won || 0) * 2 / 1e4);
        R.cjSum = { ok: true, value: { total: sum } };
        jt = { none: !!j0.value.none, sum, per: j0.value.total, basis: j0.basis[0] };
        nums.splice(1, 0, N(`${y0}년분 · 부부 공동명의(각자 9억 원 공제)`, jt.none ? '없음' : won(sum), `한 사람 ${jt.none ? '없음' : won(jt.per)} × 2명 · 공시가격의 절반씩 계산`));
      }
    }
    if (gs) nums.unshift(N('공시가격(집예보 자료)', won(gs.v), `${gs.band} ${gs.n > 1 ? gs.n.toLocaleString('ko-KR') + '호 ' : ''}중간값 · ${T.isoKo(gs.d)} 기준`));
    const rs = [c0].concat(ys.map(x => x[1]), c2 ? [c2] : []);
    const card = { kind: 'card', tag: '종부세', head, nums, basis: [c0.basis[1] || '', `${y1}년분부터 1주택 공제가 실제로 사는지에 따라 나뉘어요(종합부동산세법 개정${cr && cr.status === 'passed' ? ' — 국회 통과 2026.12.2, 공포·시행령으로 다시 확인' : ''})`].filter(Boolean),
      asOf: asOfAll(rs), assume: assumeAll(rs), src: srcAll(rs) };
    if (H.changed && H.changed.length && H.last) { card.changed = H.changed.map(c => `${c.k}: ${c.from} → ${c.to}`); card.diff = [`${y1}년분 ${H.last.v1} → ${vt(ys[0][1])}`]; }
    if (!s.hh) card.head = `1세대 1주택이라면 ${card.head}`;   // 다른 집을 확인하기 전에는 한 채 금액을 확정처럼 보이지 않게
    if (jt) card.basis.push(`부부 공동명의는 각자 9억 원 공제(합계 ${jt.none ? '종부세 없음' : won(jt.sum)})와 1세대 1주택 특례(12억 원 공제 + 고령·장기보유 세액공제) 중 하나를 9월 16~30일에 신청해 고를 수 있어요 — ${y1}년분 공동명의 기준은 시행령 확인 전이에요`);
    if (gs) msgs.push({ hy: { kind: 'lead', t: `공시가격은 ${T.gongsiLine(gs)}으로 계산했어요 — ${T.isoKo(gs.d)} 기준 국토교통부 공동주택 공시가격이에요(같은 평형 여러 호의 중간값이라 우리 집 호별 실제 공시가격과 다를 수 있어요). 정확한 값은 부동산 공시가격 알리미에서 확인하고, 다르면 ‘공시가격 15억’처럼 알려 주세요.` } });
    msgs.push({ hy: card });
    const ask = [];
    if (!s.hh) ask.push({ t: '6월 1일 기준으로 우리 세대(함께 사는 가족 포함)가 가진 집이 이 집 하나인가요?', quick: [['~네, 이 집 하나예요', '이 집 하나예요'], ['~집이 2채 이상이에요', '2채 이상이에요']] });
    if (!s.resident && !same1) ask.push({ t: `${y1}년분은 그 집에 실제로 사는지에 따라 공제가 달라져요. 지금 살고 계신가요?`, quick: [['~지금 살고 있어요', '살고 있어요'], ['~세를 줬어요', '세를 줬어요']] });
    const taxed = ys.some(([, r]) => !r.value.none) || !c0.value.none;
    if (taxed && (!s.age || s.hold_years == null)) ask.push({ t: `만 60세 이상이거나 5년 넘게 가졌으면 세액공제로 더 줄어요. ${!s.age && s.hold_years == null ? '나이와 가진 기간을' : !s.age ? '나이를' : '가진 기간을'} 알려 주시면 다시 계산할게요. 예: 67세, 12년 보유`, quick: [] });
    if (taxed && !s.joint) ask.push({ t: '혼자 명의인가요, 부부 공동명의인가요?', quick: [['~부부 공동명의예요', '부부 공동명의']] });
    /* 되묻기 이유 한 줄 — 살면/세 주면 두 경우는 이미 같은 도구로 계산한 값 */
    const whyR = !s.resident && !same1 && ys.length === 2 ? `${y1}년분 종부세가 실제로 살면 ${vt(ys[0][1])}, 세를 주면 ${vt(ys[1][1])}라서 약 ${won(Math.abs((ys[1][1].value.total || 0) - (ys[0][1].value.total || 0)))} 달라져요`
      : taxed && (!s.age || s.hold_years == null) ? '만 60세 이상이면 20~40%, 5년 넘게 가졌으면 20~50%를 세금에서 빼 줘서(둘 합쳐 최대 80%) 나이·가진 기간에 따라 종부세가 크게 줄 수 있어요'
      : '집이 여러 채면 공시가격을 모두 합쳐 계산하고 1주택 공제가 없어서 세금이 크게 달라져요';
    if (ask.length) msgs.push({ hy: { kind: 'ask', t: ask.map(a => a.t).filter(Boolean).join(' ') || '집이 여러 채면 공시가격을 합쳐 계산해서 세금이 크게 달라져요.', why: '이걸 여쭤보는 이유: ' + whyR, quick: ask.reduce((q, a) => q.concat(a.quick), []).slice(0, 5) } });
    /* 바로가기(#176): 단지 상세 화면 → 세금 계산기(공시가격 미리 넣기) → 세법 바뀌는 날 */
    const links = [];
    if (dj) { const band = gs ? gs.band : ''; const h = T.danjiHref ? T.danjiHref(dj, band) : await aptPageHref(dj); if (h) links.push({ t: `${dj.apt} 단지 정보 보기(시세·실거래·점수)`, href: h }); }
    links.push({ t: '종부세 계산기에서 자세히', href: s.pub ? `tax/#cpt;std=${s.pub}${gs && /^\d{4}-\d{2}-\d{2}$/.test(gs.d || '') ? ';gs=' + gs.d : ''}` : 'tax/#cpt' }, { t: '세법 바뀌는 날', href: 'tax/changes/' });
    msgs.push({ hy: { kind: 'next', head: '다음에 해 볼 것', links },
      card: { head: '종부세 개정 확인', due: cr ? [{ d: `${y1}-06-01`, t: `종부세 과세기준일 — ${y1}년분 개정 첫해` }] : [] }, dj: dj ? { code: dj.code, dong: dj.dong, apt: dj.apt, band: gs ? gs.band : '' } : undefined });
    H.last = { v1: vt(ys[0][1]), ts: Date.now() };
    const understood = [dj ? `단지: ${dj.gu ? dj.gu + ' ' : ''}${dj.dong} ${dj.apt}${dj.said && flatOf(dj.said) !== flatOf(dj.apt) ? `(말씀하신 ‘${dj.said}’${dj.loose ? ' — 이름이 똑같은 단지가 없어 가장 비슷한 단지로 찾았어요' : ''})` : ''}${gs ? ` · ${gs.band}` : ''}` : '',
      gs ? `공시가격: ${won(gs.v)} — 집예보 공시가격 자료에서 찾았어요` : `공시가격: ${won(s.pub)}`,
      s.resident ? `실제로 사는지: ${resKo[s.resident]}` : '실제로 사는지: 아직 모름', s.hh === 1 ? '우리 세대 집: 이 집 하나(1세대 1주택)' : '우리 세대 집: 아직 모름 — 이 집 하나(1세대 1주택)라고 보고 계산했어요', s.joint ? `명의: ${s.joint === 'y' ? '부부 공동명의' : '혼자 명의'}` : '', s.age ? `나이: 만 ${s.age}세` : '', s.hold_years != null ? `가진 기간: ${s.hold_years}년` : ''].filter(Boolean);
    return { msgs, need: [s.resident || same1 ? '' : 'resident', s.hh ? '' : 'hh'].filter(Boolean), understood };
  }

  /* ---------- v86 실제 AI 도구 왕복 상담(engine #141·#142 — 대표 승인 2026-12-05 09:12 내부 시험) ----------
     계획 경로(갈아타기·대출·종부세)에 맞지 않는 질문만. 실제 AI 가 연결돼 있을 때만(모의 응답에서는 지금처럼 자체 경로).
     AI 가 부르는 도구 인자도 지어낸 값이면 실행하지 않고 '사용자에게 물어보라'고 돌려줘요: 금액·날짜·이름은 사용자 글에, 단지는 앞 단지 찾기 결과에, 정수는 사용자 글이나 앞 도구 결과에 있어야 해요. */
  /** 순위 도구 기간 키(asst-nonres periodKey: ty·ly·m3·ym202605…) — 이번 말에 있으면 그것, '그다음은?'처럼 종류·기간 없이 이어 물으면 바로 앞 사용자 말(2개까지)의 기간 */
  function rankPeriod(t, turns) {
    const NRm = root.JDJ_NONRES || (typeof require === 'function' ? require('./asst-nonres.js') : null);
    if (!NRm || !NRm.periodKey) return '';
    let pk = NRm.periodKey(t);
    if (!pk && !NRm.kindOf(t)) {
      const us = (turns || []).filter(x => x && x.r === 'u').map(x => String(x.t || '')).filter(x => x !== String(t || ''));
      for (let i = us.length - 1, k = 0; i >= 0 && k < 2 && !pk; i--, k++) pk = NRm.periodKey(us[i]);
    }
    return pk;
  }
  /** 청약 가점 사실(사용자 말) — 가장 최근 말이 이김(이번 말 → 앞 말 최근 순) · '7년이 아니라 3년'은 3년 · 배우자 통장은 본인 통장과 따로 · '8개월'처럼 달만 말해도.
      독립 검증 12/24: '배우자 통장 12년, 본인 통장 7년'→12, '무주택 7년이 아니라 3년'→7, '부양가족 3명이 아니라 1명'→3, '청약통장 8개월'→없음 이던 것 */
  function cyFacts(texts) {
    /* 각 항목은 상태로 기록: 숫자(유효값) · none(없음·해지·미가입) · unknown(모름) — 최근 말에서 정한 상태는 앞 말이 덮지 않음(독립 검증 12/24: '배우자 통장은 없어요' 뒤에 앞 '12년'이 살아나던 것) */
    const SP = /(배우자|아내|남편|와이프|신랑|부인)/, out = {}, done = new Set();
    const order = [String((texts || [])[0] || '')].concat((texts || []).slice(1).map(String).reverse());
    const ym = (y, m) => (y != null && y !== '' ? +y * 12 : 0) + (m != null && m !== '' ? +m : 0);
    const UNK = /(몰라|모르|모름|생각\s*안\s*나|\uAE30\uC5B5\s*안|확실하지|잘\s*모)/, NONE = /(없어|없음|없고|없습니다|없다|해지|안\s*만들|만든\s*적\s*없|미가입|가입\s*안)/;
    for (const raw of order) {
      const x = raw.replace(/(\d{1,2})\s*(년|명|개월)\s*(?:이|가)?\s*아니(?:라|고)\s*,?\s*/g, '');   // 고쳐 말한 앞 값은 지움
      const last = (re, fn) => { let v = null; for (const m of x.matchAll(re)) { const r = fn(m); if (r != null) v = r; } return v; };
      const set = (k, v) => { if (!done.has(k) && v != null) { done.add(k); if (v !== 'unknown') out[k] = v; else out[k + '_unknown'] = true; } };
      /* 문장(쉼표·마침표로 나눈 조각) 단위로 없음·모름 판단 */
      const parts = x.split(/[,.;!?\n]|그리고|이고|인데/).map(z => z.trim()).filter(Boolean);
      for (const z of parts) {
        if (/무주택/.test(z) && !/\d/.test(z) && UNK.test(z)) set('nohome_years', 'unknown');
        if (/부양\s*가족/.test(z) && !/\d/.test(z) && UNK.test(z)) set('deps', 'unknown');
        if (SP.test(z) && /(통장|청약)/.test(z) && !/\d/.test(z)) { if (NONE.test(z)) set('spouse_acc_months', 'none'); else if (UNK.test(z)) set('spouse_acc_months', 'unknown'); }
        if (!SP.test(z) && /(통장|청약\s*(?:저축|예금|부금))/.test(z) && !/\d\s*(년|개월)/.test(z)) { if (NONE.test(z)) set('acc_months', 'none'); else if (UNK.test(z)) set('acc_months', 'unknown'); }
      }
      set('nohome_years', last(/무주택[^\d\n]{0,8}(\d{1,2})\s*년/g, m => +m[1]));
      { const v = last(/부양\s*가족[^\d\n]{0,12}(\d{1,2})\s*명/g, m => Math.min(6, +m[1]));   // 6명 이상은 같은 점수(35점) — 6으로
        if (v != null) set('deps', v); else if (/(부양\s*가족\s*(?:은|는)?\s*(?:없|0)|혼자\s*살|1인\s*가구)/.test(x)) set('deps', 0); }
      set('spouse_acc_months', last(/(?:배우자|아내|남편|와이프|신랑|부인)(?:의|는|은|도)?\s*(?:청약\s*)?(?:통장|청약\s*(?:저축|예금|부금))(?:은|는|이|가|도)?[^\d\n,]{0,6}(?:(\d{1,2})\s*년)?\s*(?:(\d{1,2})\s*개월)?/g, m => (m[1] || m[2]) ? ym(m[1], m[2]) : null));
      set('acc_months', last(/(통장|청약\s*(?:저축|예금|부금)|가입|납입)[^\d\n]{0,10}(?:(\d{1,2})\s*년)?\s*(?:(\d{1,2})\s*개월)?/g, m => { if (!(m[2] || m[3])) return null; const pre = x.slice(0, m.index).split(/[,.;!?]|이고|그리고|본인|내\s*명의|제\s*명의/).pop(); if (SP.test(pre)) return null; return ym(m[2], m[3]); }));
    }
    return out;
  }

  function cyFix(g0, texts) {
    /* AI 가 넣은 가점 항목이 사용자 말과 다르면(정정 '3년이 아니라 4년'을 놓침·배우자 통장 12년을 본인 것으로) 사용자 말 값으로 바로잡고, 말하지 않았거나 '모름'인 항목은 빼서 도구가 물음.
       '없음·해지'는 그대로 반영(통장 없음 → no_acc · 배우자 통장 없음 → spouse_none). 결혼 여부는 부정·미혼·이혼·사별을 먼저 봄(독립 검증 12/24 '결혼 안 했어요. 미혼입니다' → 기혼 오답) */
    const g = { args: g0.args, miss: g0.miss.slice() }, all = (texts || []).join(' ');
    const f = cyFacts(texts), A2 = Object.assign({}, g.args), num = v => typeof v === 'number' && Number.isFinite(v);
    const wed = () => { const cur = String((texts || [])[0] || ''), pick = x => /(미혼|싱글|결혼\s*(?:은\s*)?(?:안|않|전|아직)|결혼\s*안\s*했|혼자\s*살|이혼|사별|돌싱)/.test(x) ? 'n' : /(결혼|혼인|기혼|신혼|아내|남편|배우자|와이프|신랑)/.test(x) ? 'y' : ''; return pick(cur) || pick((texts || []).slice(1).reverse().join(' ')); };
    g.miss = g.miss.filter(k => {
      if (k === 'married') { const w = wed(); if (w) A2.married = w; else delete A2.married; return false; }
      if (k === 'rough') { delete A2.rough; return false; }
      if (k === 'acc_years' || k === 'acc_months') { delete A2.acc_years; delete A2.acc_months; return false; }
      if (k === 'nohome_years' || k === 'deps' || k === 'spouse_acc_months') { delete A2[k]; return false; }
      return true; });
    /* 사용자 말 상태로 맞춤 — 최근 말이 이김 */
    if (f.acc_months === 'none') { delete A2.acc_years; delete A2.acc_months; A2.no_acc = 'y'; }
    else if (num(f.acc_months)) { if (A2.acc_years == null || Math.floor(f.acc_months / 12) !== Math.floor(+A2.acc_years) || A2.acc_months == null) { delete A2.acc_years; A2.acc_months = f.acc_months; } }
    else if (f.acc_months_unknown) { delete A2.acc_years; delete A2.acc_months; }
    ['nohome_years', 'deps'].forEach(k => { if (num(f[k])) A2[k] = f[k]; else if (f[k + '_unknown']) delete A2[k]; });
    if (f.spouse_acc_months === 'none') { delete A2.spouse_acc_months; A2.spouse_none = 'y'; }
    else if (num(f.spouse_acc_months)) A2.spouse_acc_months = f.spouse_acc_months;
    else if (f.spouse_acc_months_unknown) delete A2.spouse_acc_months;
    if (A2.married == null || A2.married === 'y' || /^\d/.test(String(A2.married))) { const w = wed(); if (w === 'n') { A2.married = 'n'; delete A2.spouse_acc_months; } }
    return { args: A2, miss: g.miss };
  }
  function groundArgs(name, args, texts, prior, ctx) {
    const y0 = +String((ctx && ctx.today) || '').slice(0, 4) || 0;
    const T = TL(), spec = (T.TOOLS[name] || {}).args || {}, out = {}, miss = [];
    const botF = flatOf(((ctx && ctx.bot) || []).join(' ')), botSaid = w => { const c = flatOf(String(w || '')); return c.length >= 3 && botF.indexOf(c) >= 0; };
    const priorNums = new Set(); prior.forEach(p => (JSON.stringify(p.r && p.r.value || {}).match(/\d+/g) || []).forEach(d => priorNums.add(+d)));
    for (const [k, v] of Object.entries(args || {})) {
      const sp = spec[k]; if (!sp || v == null) continue;
      /* 기본값과 같은 0(offset 0 = 1위부터)은 지어낸 값이 아님 — 빼고 실행(12/12 실제 화면 시험 48951466818: '부산에서 제일 비싼 오피스텔'·'서울에서 젤 비싼 건물'이 offset 0 때문에 ask_user 로 끝나던 것) */
      if (k === 'offset' && +v === 0) continue;
      if ((k === 'price_min' || k === 'min') && sp.type === 'money' && +v >= 0 && +v <= 100) continue;   // 아래 한계 0·1(만 원)은 '하한 없음' — 빼고 부름(12/26 연속 대화: nonres_rank price_min 1 이 지어낸 값으로 막혀 '후보를 확보하지 못해'로 끝나던 것)
      /* 결과 개수(limit·n)는 사용자 사실이 아니라 보여 줄 줄 수 — 도구 범위 안이면 그대로(12/15 회귀 재생: villa_gap limit 10 이 '지어낸 숫자'로 막혀 빌라 갭 사례 대신 면적을 되묻던 것) */
      if ((k === 'limit' || k === 'n') && sp.type === 'int') { out[k] = v; continue; }
      /* 조회 기간(months)도 사용자 사실이 아니라 거래량을 셀 기간 — 도구 범위(1~12) 안이면 그대로(12/16 03:08 시험: '최근 1년'·'1년 33건'에 AI 가 months 12 를 넣었는데 글에 '12'가 없어 9번 ask_user → '기간 입력이 필요해요'로 끝남) */
      if (k === 'months' && sp.type === 'int' && +v >= (sp.min || 1) && +v <= (sp.max || 12) && +v % 1 === 0) { out[k] = +v; continue; }
      /* 양도세 판 날(sale_date)을 오늘로 넣은 것은 기본값과 같음 — 빼고 실행(12/22 TX7 '날짜 정보가 필요해 세액을 산출하지 못했어요') */
      if (k === 'sale_date' && ctx && ctx.today && String(v).slice(0, 10) === String(ctx.today).slice(0, 10)) continue;
      /* 조회 기간 글(period '최근 1년')을 사용자가 말하지 않았으면 빼고 기본 기간으로 실행 — ask_user 로 막혀 '애월읍 토지 평당 가격을 확인하지 못했어요'로 끝나던 것(12/22 운영 재시험 P1c) */
      if (k === 'period' && sp.type === 'str' && flatOf(texts.join(' ')).indexOf(flatOf(String(v))) < 0) continue;
      let ok = true;
      if (sp.type === 'money') ok = grounded('salep', v, texts) || priorNums.has(+v);
      /* 전세 끼고 사는 현금(closing_costs price·jeonse): 앞 비서 답에서 보여 준 매매·전세 대표값(예: '매매 중간값 1억 2,200만 원, 전세 중간값 9,750만 원')은 지어낸 값이 아님 — 대표 12/26 '전세 끼고 사면 얼마 필요해?'가 숫자 없이 끝나던 것 */
      if (!ok && sp.type === 'money' && name === 'closing_costs' && (k === 'price' || k === 'jeonse')) { const G0 = (ctx && ctx.G && ctx.G.moneys) ? ctx.G : GC(); ok = !!(G0 && G0.moneys) && ((ctx && ctx.bot) || []).some(b => G0.moneys(String(b)).some(m => +m.v === +v)); }
      /* 월세 상한·보증금 상한: '월세 70'·'보증금 1천'처럼 단위 없이 말한 값도 사용자 값(12/16 경쟁 AI 비교 R003 — rent_max 70 이 막혀 ask_user) */
      if (!ok && sp.type === 'money' && (k === 'rent_max' || k === 'deposit_max' || (k === 'max' && args && args.deal === 'wolse'))) { const G0 = (ctx && ctx.G && ctx.G.extract) ? ctx.G : GC(), ex = G0 && G0.extract ? G0.extract(texts.join(' '), (ctx && ctx.ex) || {}) : null, mo = (ex && ex.money) || {}; ok = (k === 'rent_max' ? +mo.wrent : +mo.dep) === +v || (k === 'max' && +mo.wrent === +v); }
      /* 가격대 범위(price_min·price_max): '비슷한 가격'은 앞 대화·도구 결과 금액의 ±50% 안이면 지어낸 값이 아님(대표 7문 '주변에 비슷한 가격의 다른 부동산' — 12/12) */
      if (!ok && sp.type === 'money' && (k === 'price_min' || k === 'price_max')) { const G0 = GC(), ms = [].concat(...texts.concat((ctx && ctx.bot) || []).map(x => (G0 && G0.moneys ? G0.moneys(String(x)) : []).map(m => +m.v)));   /* 앞 턴 비서 답 금액(전세 9억 등)도 '비슷한 가격' 기준 */ prior.forEach(p => { const js = JSON.stringify(p.r && p.r.value || {}); (G0 && G0.moneys ? G0.moneys(js) : []).forEach(m => ms.push(+m.v)); }); ok = ms.some(m => m > 0 && +v >= m * 0.5 && +v <= m * 1.5); }
      else if (sp.type === 'when') ok = grounded('acq', v, texts);
      else if (name === 'chungyak' && k === 'married') ok = /^(n|no|미혼)$/i.test(String(v)) ? /(미혼|싱글|결혼안|혼인안|안했|결혼전)/.test(flatOf(texts.join(' '))) : grounded('acq', v, texts);   // 혼인신고일 또는 미혼(문장에 있을 때만)
      /* 지역·동 인자(region·dong): AI 가 '마포'를 '마포구', '여의도'를 '영등포구 여의도동'처럼 행정 이름으로 바꿔 넣는 것은 지어낸 값이 아님 — 낱말 하나라도 끝말(구·시·동…)을 뗀 뿌리가 사용자 글에 있으면 통과
         (12/12 실제 화면 시험 48946449069: '마포 제일 비싼 빌라'·'강남에서 가장 비싼 빌딩'이 region '마포구'·'강남구'로 ask_user 가 돼 '지역을 인식하지 못했어요'로 끝나던 것) */
      /* 구역 이름(redev_zone zone): AI 가 '한남뉴타운'을 '한남2구역, 한남3구역…'으로, '성수전략정비구역'을 '성수전략2'로 풀어 넣는 것은 지어낸 값이 아님 — 이름마다 앞 두 글자가 사용자 글에 있으면 통과(12/16 10:35) */
      /* 재건축 투자 어림(redev_value)의 가정 한 줄(assume)은 사실이 아니라 설명 — 그대로 결과 가정에 붙임(12/16 16:02) */
      else if (k === 'assume' && sp.type === 'str') ok = true;
      /* 단지별 매수가·분담금('은마 31억, 잠실주공5 38억'): 이름은 구역 이름처럼, 금액은 사용자 글·앞 결과 금액에 있어야 통과 */
      else if (sp.type === 'str' && (k === 'prices' || k === 'contribs')) { const G0 = GC(), um = new Set((G0 && G0.moneys ? G0.moneys(texts.join(' ')) : []).map(x => +x.v)), X = root.JDJ_ADATA || (typeof require === 'function' ? require('./asst-data-tools.js') : null), L = X && X.namedMoneys ? X.namedMoneys(v) : [], f = flatOf(texts.join(' '));
        ok = L.length > 0 && L.every(x => (um.has(+x.v) || priorNums.has(+x.v)) && flatOf(x.name).slice(0, 2).length === 2 && f.indexOf(flatOf(x.name).slice(0, 2)) >= 0); }
      else if (sp.type === 'str' && (k === 'zone' || k === 'zones')) { const f = flatOf(texts.join(' ')); ok = String(v).split(/\s*(?:,|·|\/|\bvs\b)\s*/).filter(Boolean).every(w => { const c = flatOf(w).replace(/^[가-힣]{1,3}구(?=[가-힣]{2})/, '').slice(0, 2); return c.length >= 2 && f.indexOf(c) >= 0; }) || prior.some(p => p.r && p.r.ok && JSON.stringify(p.r.value || {}).indexOf(String(v)) >= 0); }
      else if (sp.type === 'str' && (k === 'region' || k === 'dong')) { const f = flatOf(texts.join(' ')), pj = prior.filter(p => p.r && p.r.ok).map(p => JSON.stringify(p.r.value || {})).join(' ');
        /* 여러 지역을 쉼표로('용산구, 성동구'·'마포구,성동구'): 지역마다 따로 — 사용자 글의 뿌리('마포')나 앞 도구 결과(redev_zone 의 gu '용산구')에 있으면 통과(12/16 일반 AI 비교 시험: 한남 vs 성수 price_trend ask_user 2번) */
        const parts = String(v).split(/\s*[,·/]\s*/).filter(Boolean);
        if (parts.length > 1 && parts.every(w => { const c = flatOf(w).replace(/(특별자치시|특별자치도|특별시|광역시|도|시|군|구|동|읍|면|리|\d+가)$/, ''); return (c.length >= 2 && f.indexOf(c) >= 0) || pj.indexOf(w.trim()) >= 0; })) { out[k] = v; continue; }
        ok = grounded('sell_name', v, texts) || String(v).split(/\s+/).some(w => { const c = flatOf(w).replace(/(특별자치시|특별자치도|특별시|광역시|도|시|군|구|동|읍|면|리|\d+가)$/, ''); return c.length >= 2 && f.indexOf(c) >= 0; }) || prior.some(p => p.r && p.r.ok && JSON.stringify(p.r.value || {}).indexOf(String(v)) >= 0);
        /* 생활권 이름(guide-core PLACE_ALIAS): 사용자가 '상무지구'라고 했는데 AI 가 '광주 서구'·'치평동'으로 바꿔 넣은 것은 지어낸 값이 아님 — 그 생활권의 시·군·구·법정동이면 통과(12/26 운영 '광주 상무지구 상가 시세') */
        if (!ok) { const G0 = (ctx && ctx.G) || GC(), PL = G0 && G0.placeOf ? G0.placeOf(texts.join(' ')) : null, vv = flatOf(String(v)), sl = (ctx && ctx.ex && ctx.ex.sgg) || [];
          if (PL) ok = PL.opts.some(o => o.dongs.some(d => vv.indexOf(d) >= 0) || (() => { const g = sl.find(x => x.code === o.code); return !!g && vv.indexOf(flatOf(String(g.name).split(' ').pop())) >= 0; })()); } }
      else if (sp.type === 'str') ok = grounded('sell_name', v, texts) || prior.some(p => p.r && p.r.ok && JSON.stringify(p.r.value || {}).indexOf(String(v)) >= 0) || ((k === 'name' || k === 'place') && botSaid(v));
      else if (sp.type === 'q') {   // 규칙 상담 도구의 짧은 질문(대표 12/10 10:41): 그 안의 금액은 사용자 글·앞 도구 결과 금액에 있는 것만, 그 밖 숫자는 사용자 글·앞 결과·'한 명' 같은 말에 있는 것만(언어모델이 조건을 지어 넣지 않게)
        /* 계산기(calc_card)는 앞 비서 답 숫자(취득세 612만·중개보수 149만·세율 4.6%)로 하는 식도 지어낸 값이 아님 — 사용자에게 이미 보여 준 숫자(12/16 03:08 시험: '18000+612+149−15000+2000'·'1억 2천만 원 × 4.6%'가 ask_user 38번 → 계산 없이 숫자 틀림) */
        const G0 = GC(), all = texts.concat(name === 'calc_card' ? ((ctx && ctx.bot) || []) : []).join(' '), allN = all.replace(/(\d),(?=\d{3})/g, '$1');
        const userMoney = new Set((G0 && G0.moneys ? G0.moneys(all) : []).map(x => +x.v));
        const priorMoney = new Set(); prior.forEach(p => (JSON.stringify(p.r && p.r.value || {}).replace(/(\d),(?=\d{3})/g, '$1').match(/\d{4,}/g) || []).forEach(d => priorMoney.add(+d)));
        prior.forEach(p => { const js = JSON.stringify(p.r && p.r.value || {}); (G0 && G0.moneys ? G0.moneys(js) : []).forEach(x => priorMoney.add(+x.v)); });
        const KN = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6 }, said = new Set(); (all.match(/(한|두|세|네|다섯|여섯)\s*(명|채|개|분|번|가구|세대|자녀|아이|살|달|개월|해)/g) || []).forEach(w => said.add(KN[/^(다섯|여섯|한|두|세|네)/.exec(w)[1]]));   // '자녀 한 명' → 1
        const qm = G0 && G0.moneys ? G0.moneys(String(v)) : [], qv = String(v);
        let rest = qv; qm.forEach(x => { rest = rest.replace(x.s, ' '); });
        /* 단위 없이 말한 월세·보증금('월세 1억에 150'·'월세 300 받을')을 실제 AI 가 '150만 원'으로 옮긴 것은 사용자 값(1억 미만·숫자 그대로 있을 때만 — 실제 AI 시험 12/10 J07·J10) */
        const bare = new Set((allN.match(/(?<![\d.])\d{2,4}(?![\d.]|\s*(?:억|천|만|원|%|㎡|평|년|월|일|세|살|채|명|층|개|호|동|번|달|분))/g) || []).map(Number));
        const moneyOk = qm.every(x => userMoney.has(+x.v) || priorMoney.has(+x.v) || (+x.v < 10000 && bare.has(+x.v)));
        /* 맨 숫자로 옮긴 금액('1억 5천' → 15000(만 원)·150000000(원))도 사용자·앞 결과 금액이면 통과(같은 시험 calc_card ask_user 85건) */
        const asMoney = d => userMoney.has(+d) || priorMoney.has(+d) || (+d >= 10000 && +d % 1 === 0 && (userMoney.has(+d / 10000) || priorMoney.has(+d / 10000)));
        /* 계산기 식의 단위 바꾸기 상수와 사용자 수에서 바로 나오는 수(#367 12/21 CG05·CG04 — '4억 ÷ 5억 × 100'(%로 바꾸기)·'× 10개월 ÷ 12개월'(공실 2개월 → 12 − 2)이
           지어낸 값으로 막혀 ask_user → '계산 결과를 확인할 수 없어 비율 숫자는 빼고'로 끝남): 100·12 와, 사용자·앞 결과 수 두 개의 합·차(12개월 − 공실 2개월)는 통과 */
        const KC = name === 'calc_card' ? [100, 12] : [], baseN = name === 'calc_card' ? [...new Set((allN.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter(x => x > 0 && x <= 1200).concat(KC))].slice(0, 40) : [];
        const derived = d => baseN.some(a => baseN.some(b => a !== b && (Math.abs(a - b) === +d || (a + b === +d && +d <= 1200))));
        ok = moneyOk && (rest.replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(?:\.\d+)?/g) || []).every(d => allN.indexOf(d) >= 0 || priorNums.has(+d) || +d === y0 || said.has(+d) || asMoney(d) || KC.indexOf(+d) >= 0 || (name === 'calc_card' && derived(d)));
      }
      /* 단지: 앞 danji_find 결과이거나, 같은 이름 후보가 여럿(many)일 때 그 후보 중 하나(12/16 일반 AI 비교 — '은마 전세가율'에서 AI 가 후보 중 대치동 은마를 골랐는데 막혀 되물음) */
      else if (sp.type === 'danji') ok = !!v && prior.some(p => p.tool === 'danji_find' && p.r && ((p.r.ok && p.r.value.code === v.code && p.r.value.apt === v.apt) || (p.r.why === 'many' && p.r.value && Array.isArray(p.r.value.cands) && p.r.value.cands.some(c => c.code === v.code && c.apt === v.apt && (!v.dong || c.dong === v.dong)))));
      /* 면적: '30평대'(흔히 전용 84㎡)·'20평대'(59㎡)·'40평대'(114㎡) — 12/16 일반 AI 비교 '송파구 30평대 전세 8억'이 area 84 로 막힘 */
      else if (sp.type === 'int' && (k === 'area' || k === 'new_area') && (() => { const PD = { 1: [39, 49], 2: [59], 3: [84], 4: [114, 135], 5: [135, 165] }, all = texts.join(' '); let hit = false; (all.match(/([1-5])0\s*평\s*대/g) || []).forEach(m => { (PD[+/([1-5])/.exec(m)[1]] || []).forEach(a => { if (Math.abs(+v - a) / a <= 0.1) hit = true; }); }); return hit; })()) ok = true;
      else if (sp.type === 'int') ok = (texts.join(' ').match(/\d+(?:\.\d+)?/g) || []).some(d => +d === +v) || priorNums.has(+v) || grounded('hh', v, texts) || ((k === 'area' || k === 'new_area') && grounded('area', v, texts)) ||
        /* 앞 비서 답 표에서 보여 준 면적('벽산강변타운 전용 75㎡')을 '그 중에 제일 거래 많은 곳 시세'에서 AI 가 넣으면 지어낸 값이 아님(12/26 연속 대화 울산 남구 — area 75 가 막혀 '3개월 시세를 확인하지 못했어요') */
        ((k === 'area' || k === 'new_area') && +v > 0 && (String(((ctx && ctx.bot) || []).join(' ')).match(/(\d+(?:\.\d+)?)\s*㎡/g) || []).some(m => Math.round(parseFloat(m)) === Math.round(+v))) || (k === 'year' && (+v === y0 || grounded('year', v, texts, ctx)));   // '34평' → 84㎡ · 올해(과세 연도)
      /* AI 가 덧붙인 행정 이름(12/16 질문 종류 점검 105종: '헬리오시티' → danji_find {name:'헬리오시티 송파구 가락동'}·'래미안대치팰리스 대치동'·'강남역 오피스텔' → dong '역삼동' 이
         지어낸 값으로 막혀 시세·비교·재건축·오피스텔 질문 9건이 '확인하지 못했어요'로 끝나던 것) —
         ① 이름·장소(name·place): 사용자가 말하지 않은 구·동·시 낱말만 떼고 남은 이름이 사용자 글에 있으면 뗀 이름으로 부름(위치를 지어 넣지 않음)
         ② 동(dong)이 선택 인자면 빼고 부름(구 전체로) ③ 지역(region)은 사용자가 말한 동·역 이름이 들어 있는 다른 인자(dong)가 근거면 통과 */
      if (!ok && sp.type === 'str' && typeof v === 'string') {
        const f = flatOf(texts.join(' ')), ADM = /(특별자치시|특별자치도|특별시|광역시|도|시|군|구|동|읍|면|리|\d+가)$/;
        const said = w => { const c = flatOf(w).replace(ADM, ''); return c.length >= 2 && f.indexOf(c) >= 0; };
        if (k === 'name' || k === 'place') {
          const SD = /^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)/;
          const cands = [v.split(/\s+/).filter(w => !ADM.test(w) && !SD.test(w)).join(' ').trim(),            // 구·동·시 낱말을 모두 뗀 이름
            v.split(/\s+/).filter(w => f.indexOf(flatOf(w)) >= 0).join(' ').trim()];                          // 사용자 글에 있는 낱말만
          const core = cands.find(c => c && c !== v && grounded('sell_name', c, texts));
          if (core) { out[k] = core; continue; }
          /* 앞 비서 답에서 보여 준 단지 이름('동림동 운암산코오롱하늘채')을 '두 단지도요?'에서 AI 가 다시 부를 때 — 비서가 이미 보여 준 이름이라 지어낸 값이 아님(12/18 03:08 시험 광주 북구 danji_find ask_user) */
          const bc = [v, cands[0]].find(c => c && botSaid(c));
          if (bc) { out[k] = bc; continue; }
        }
        if (k === 'dong' && !sp.req) continue;
        if (k === 'region' && args.dong && said(String(args.dong))) ok = true;
        /* 넓은 지역(서울·경기·수도권·전국 등 시·도 이름 하나)은 지어낸 구체 값이 아님 — 통과(12/16 일반 AI 비교: '여의도역까지 30분 전세 5억'에 region '서울', 'LH 공고'에 '전국'이 막혀 지역을 되물음) */
        if (k === 'region' && /^(전국|수도권)$/.test(String(v).trim())) ok = true;
        /* 사용자가 말한 동·역·생활권('잠실'·'여의도역')이 속한 구(송파구·영등포구)는 지어낸 값이 아님(12/16 'ㅇㅇ 잠실 집값 요새 어케됨'에 price_trend 송파구가 막힘) */
        if (k === 'region' && !ok && ctx && ctx.G && ctx.G.extract) { const ex = ctx.G.extract(texts.join(' '), ctx.ex || {}), rn = ex && ex.region && ex.region.name; if (rn && String(v).split(/\s*[,·]\s*/).every(w => w.indexOf(rn) >= 0 || rn.indexOf(flatOf(w).replace(/(시|구|군)$/, '')) >= 0 || f.indexOf(flatOf(w).replace(/(특별시|광역시|시|구|군|동)$/, '')) >= 0)) ok = true; }
        /* 사용자가 지역을 전혀 말하지 않았고 AI 가 assume 에 밝힌 시·도 가정(삼억 오천으로 전세 → '서울 기준')은 통과 */
        if (k === 'region' && !ok && args && typeof args.assume === 'string' && args.assume.trim() && /^(서울|경기|인천|수도권|전국)$/.test(String(v).trim()) && ctx && ctx.G && ctx.G.extract) { const ex = ctx.G.extract(texts.join(' '), ctx.ex || {}); if (!(ex && ex.region)) ok = true; }
        if (k === 'region' && !ok && ctx && ctx.G && ctx.G.extract && /^(서울|서울시|서울특별시|경기|경기도|인천|인천시|인천광역시|부산|부산시|부산광역시|대구|대구시|광주|광주시|대전|대전시|울산|울산시|세종|세종시|강원|강원도|충북|충남|전북|전남|경북|경남|제주|제주도)$/.test(String(v).trim())) {
          /* 시·도 이름은 사용자 글에서 찾은 지역(여의도역 → 영등포구 → 서울)의 시·도와 같을 때만(강남 이야기에 '부산'은 막음) */
          const ex = ctx.G.extract(texts.join(' '), ctx.ex || {}), sh = ex && ex.region && ex.region.short;
          if (sh && String(v).trim().indexOf(sh) === 0) ok = true;
        }
        /* 장소 이름의 낱말 뿌리('GTX-A 동탄역' → GTX-A·동탄)가 모두 사용자 글에 있으면 통과(같은 시험: 동탄 GTX-A 질문에 future_plans place 가 막힘) */
        /* 한 글자 오타('잠싱엘스' → 잠실엘스): 사용자 낱말과 글자 하나만 다르면 통과(같은 시험) */
        if (!ok && k === 'name') { const lev1 = (a, b) => { if (Math.abs(a.length - b.length) > 1 || a.length < 3) return false; let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return d + (a.length - i) + (b.length - j) <= 1; };
          const uw = texts.join(' ').split(/[\s,.?!]+/).map(flatOf).filter(w => w.length >= 3).map(w => w.replace(/(시세|실거래|전세|매매|아파트|은|는|이|가|을|를|의)$/, '')); if (uw.some(w => lev1(w, flatOf(String(v))))) ok = true; }
        if (!ok && (k === 'place' || k === 'name' || k === 'station')) { const ws = String(v).split(/\s+/).filter(Boolean); if (ws.length && ws.every(w => { const c = flatOf(w).replace(/(역|선|노선|지구|단지|아파트|신도시)$/, ''); return c.length >= 2 && f.indexOf(c) >= 0; })) ok = true; }
        /* 단지 찾기의 지역은 같은 이름 단지 가르기용 선택 인자 — 사용자가 지역을 말하지 않았는데 AI 가 붙인 지역('은마' → 강남구)은 빼고 부름(거래가 가장 많은 같은 이름 단지 + note).
           되물으면 '은마 74㎡ 시세'가 운영에서 '확인하지 못했어요'로 끝나던 것(12/26 값 일치 재시험) */
        if (!ok && k === 'region' && !sp.req && name === 'danji_find') continue;
      }
      /* engine #440 P0(12/22 운영 재시험 M2TAX#1 '매도가도 7억 원이라고 가정할 경우 양도세 0원'): 양도세 판 값이 산 값과 같은데 사용자가 그 금액을 '팔·매도·양도' 말과 함께 쓴 적이 없으면 AI 가 지어낸 판 값 → 묻기 */
      /* 판 값은 사용자가 '팔·매도·양도' 말과 함께 말한 금액이거나 시세 도구 결과 금액일 때만(앞 답에서 AI 가 예로 든 '8억'으로 계산하던 것 — 12/22 TX3) */
      /* 청약 가점 항목은 그 말 가까이에 있는 숫자만(운영 12/23 '결혼 2년 …'의 2를 무주택 2년으로, 부양가족을 0명으로 넣어 '20점'을 지어내던 것) */
      if (name === 'chungyak' && k === 'rough') ok = String(v) === 'n' || /(대충|대략|어림|범위|대강|러프)/.test(texts.join(' '));   // '대충'은 사용자가 원할 때만(AI 가 스스로 범위로 돌리지 않게 — 운영 시험 12/24 R1)
      if (name === 'chungyak' && (k === 'nohome_years' || k === 'deps' || k === 'acc_years' || k === 'acc_months' || k === 'spouse_acc_months')) {
        const f = cyFacts((ctx && ctx.utexts) || texts);   // 사용자 말만(앞 비서 답·카드 숫자는 사용자 사실로 쓰지 않음)
        if (k === 'acc_years') ok = typeof f.acc_months === 'number' && Math.floor(f.acc_months / 12) === Math.floor(+v);
        else ok = typeof f[k] === 'number' && f[k] === +v;
      }
      if (name === 'transfer_tax' && k === 'salep') ok = saleSaid(+v, texts) || prior.some(p => p && /^(recent_trades|danji_find|danji_compare|market_lookup|parcel_info|nonres_rank)$/.test(p.tool) && p.r && p.r.ok && JSON.stringify(p.r.value || {}).indexOf(String(Math.round(+v))) >= 0);
      /* 이번 말에 금액을 말했으면 집 찾기 예산(max·min)은 이번 말의 금액만(대표 12/26 09:38 — '이옥으로 살 수 있는 곳'을 못 읽어 앞 대화의 12억으로 찾던 것).
         이번 말 금액과 다르면 지어낸 값으로 보고 물음 */
      if (ok && sp.type === 'money' && ((name === 'budget_search' && (k === 'max' || k === 'min')) || (name === 'nonres_rank' && (k === 'price_min' || k === 'price_max')))) { const G0 = (ctx && ctx.G && ctx.G.moneys) ? ctx.G : GC(), cur = G0 && G0.moneys ? G0.moneys(G0.spokenFix ? G0.spokenFix(String(texts[0] || '')).text : String(texts[0] || '')) : [];
        const said0 = cur.length > 0 || /([일이삼사오육칠팔구십]\s?(옥|엌|억)|억\s*(으로|짜리|이하|대|정도))/.test(String(texts[0] || ''));
        const near = m => (k === 'min' || k === 'price_min') ? +v <= +m.v : name === 'nonres_rank' ? (+v >= +m.v * 0.5 && +v <= +m.v * 1.2) : false;   // 아래 한계(min)는 이번 말 금액 이하면 통과(AI 가 '0·1'을 넣어 되묻던 것 — 12/26 연속 대화 시험)   // 순위 도구 '비슷한 가격대'(2억 → 1억 6천~2억 4천)는 이번 말 금액 근처면 통과
        if (said0 && !cur.some(m => +m.v === +v || +m.v * 10000 === +v || near(m))) ok = false; }
      if (ok) out[k] = v; else miss.push(k);
    }
    /* 땅 값 순위 도구에 사용자가 말한 읍·면(동)을 넣음 — '애월읍 토지 평당'에 AI 가 dong 을 빼고 불러 제주시 상위 동만 받고 '애월읍 값은 없어요'로 끝나던 것(12/23 운영 반복 시험 5번 중 1번). 순위·어디 질문은 그대로 */
    if (name === 'nonres_rank' && out.kind === 'land' && !out.dong) {
      const t0 = String(texts[0] || ''), m = /([가-힣]{1,5}(?:읍|면))(?=\s|$|[^가-힣]|에|의|은|는|쪽|토지|땅|임야|농지)/.exec(t0) || /([가-힣]{2,5}동)(?=\s|$|[^가-힣]|에|의|은|는|쪽|토지|땅)/.exec(t0);
      if (m && !/(순위|어디|어느|높은|비싼|싼\s*곳|낮은)/.test(t0) && !/^(활동|이동|자동|운동|행동|변동|면적|지면|정면|측면|이면|방면|표면|전면)$/.test(m[1])) out.dong = m[1];
    }
    /* 거래량 종류는 사용자가 이번에 말한 부동산 종류와 같아야 함(대표 12/14 09:57 '세종시 토지거래는 요즘 많이 거래되?' → AI 가 kind house 로 불러 단독·다가구 숫자로 답한 오답).
       말한 종류(토지 / 단독·다가구 / 분양권·입주권)와 AI 가 고른 종류의 갈래가 다르면 말한 종류로 바로잡음. 말한 종류가 없으면 AI 선택 그대로 */
    /* 양도세 'N년 보유 후 6억에 판다면'(운영 12/23 20턴 대화 L2-14): 사용자는 날짜 대신 보유 기간을 말함 — AI 가 넣은 산 날·판 날의 해 차이가 그 N년과 같으면 지어낸 값이 아님(같은 보유 기간이면 세금이 같음).
       판 날을 빼고 산 날만 넣었으면 오늘 기준 N년 전과 같을 때 */
    if (name === 'transfer_tax' && (miss.indexOf('acq') >= 0 || miss.indexOf('sale_date') >= 0)) {
      /* 마지막으로 말한 보유 기간('7년 보유가 아니라 5년 보유 후' → 5년 — ChatGPT 12/23 검증) */
      const HRX = /(\d{1,2})\s*년\s*(?:동안\s*)?(?:보유|갖고|가지고|들고|있다가|살다가|뒤|후|지나)/g, ms0 = [...String(texts[0] || '').matchAll(HRX)], ms = ms0.length ? ms0 : [...texts.slice(1).join(' ').matchAll(HRX)], N = ms.length ? +ms[ms.length - 1][1] : 0;   // 이번 말 먼저, 없으면 앞 말
      const yr = x => +String(x || '').slice(0, 4) || 0, ya = yr(args && args.acq), ys = args && args.sale_date ? yr(args.sale_date) : y0;
      /* 달·날까지 넣었으면 실제 만 보유 기간이 N년이어야(2021-12-31 → 2026-01-01 은 만 4년 — ChatGPT 12/23 검증) */
      const fine = x => /^\d{4}-\d{2}/.test(String(x || '')), ym = x => { const m2 = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(String(x)); return m2 ? +m2[1] * 12 + +m2[2] - 1 + (m2[3] ? (+m2[3] - 1) / 31 : 0) : 0; };
      const sdv = args && args.sale_date ? args.sale_date : (ctx && ctx.today) || '';
      const heldOk = fine(args && args.acq) && fine(sdv) ? Math.floor((ym(sdv) - ym(args.acq)) / 12 + 1e-9) === N : ys - ya === N;
      if (N > 0 && ya > 0 && ys > 0 && heldOk) { ['acq', 'sale_date'].forEach(k => { if (args[k] != null && miss.indexOf(k) >= 0) { out[k] = args[k]; miss.splice(miss.indexOf(k), 1); } }); }
    }
    /* 집 수(own)는 가장 최근 말 기준(12/26 운영 24턴 시험: 앞에서 '지금 집 한 채 있어' → 뒤에서 '6억 아파트 생애최초로 사면'·'대출 한도는?'에 AI 가 1주택(처분 조건)으로 계산 — 최근 말은 생애최초) */
    if ((name === 'loan_limit' || name === 'afford') && args && args.own) {
      const ut = (ctx && Array.isArray(ctx.utexts) && ctx.utexts.length ? ctx.utexts : texts), ord = [ut[0]].concat(ut.slice(1).reverse());
      const OWN = [['first', /(생애\s*최초|첫\s*집|생애\s*첫)/], ['multi', /(2\s*주택|두\s*채|다주택|집이?\s*2\s*채)/], ['none', /(무주택|집\s*(이|은)?\s*없)/], ['one', /(1\s*주택|집\s*(을|이)?\s*한\s*채|집\s*한채|집이\s*있)/]];
      /* 부정한 말은 빼고 봄(12/27 운영 재시험: '아 생애최초 아니고 집이 한 채 있어'를 생애최초로 읽어 LTV 80% 그대로이던 것) */
      const NEG = /(생애\s*최초|첫\s*집|생애\s*첫|무주택|1\s*주택|2\s*주택|다주택)\s*(은|는|이|가)?\s*(아니(고|야|에요|예요|라|구|지만|요)?|아닌데|아님)/g;
      for (const x of ord) { const xs = String(x || '').replace(NEG, ' '); const hit = OWN.find(([, re]) => re.test(xs)); if (hit) { const ok0 = !spec.own || !spec.own.opts || spec.own.opts.indexOf(hit[0]) >= 0; if (ok0 && hit[0] !== args.own) { out.own = hit[0]; if (miss.indexOf('own') >= 0) miss.splice(miss.indexOf('own'), 1); } break; } }
    }
    /* 보유·거주 기간은 사용자 말 그대로(12/25 사용자 점검 P0 — 운영 v1 경로: '2년 보유 2년 거주'에 AI 가 산 날 '2024-12'를 넣고 위 heldOk 가 통과시켜
       도구가 그달 말일(2024-12-31)로 잡아 보유 1년 11개월·60% 세율 3억 원대). 산 날짜를 말하지 않고 'n년 보유'만 말했으면 hold_months(판 날 기준 정확히), 'n년 거주'는 rs_months */
    if (name === 'transfer_tax') {
      const V2M = root.JDJ_ASST_V2 || (typeof require === 'function' ? (() => { try { return require('./assistant-v2.js'); } catch (e) { return null; } })() : null);
      /* 한글 숫자 기간('오년 보유'·'십년 거주' — 음성 입력에서 흔함)도 숫자로 읽음(12/26 운영: '오년 보유하면 양도세는?'의 보유 5년이 지어낸 값으로 막혀 매도가별 표가 안 나오던 것) */
      const HNY = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9, 십: 10 }, hanY = x => String(x || '').replace(/(^|[^가-힣])([일이삼사오육칠팔구]?십[일이삼사오육칠팔구]?|[일이삼사오육칠팔구])\s*년(?=\s*(?:동안|간|째|이상|넘게|정도|쯤)?\s*(?:보유|거주|살|가지고|갖고|들고|됐|되었|지났|넘|이상|$|[,.?!\s]))/g, (m0, pre, w) => { let n = 0; if (w.indexOf('십') >= 0) { const [aa, bb] = w.split('십'); n = (aa ? HNY[aa] : 1) * 10 + (bb ? HNY[bb] : 0); } else n = HNY[w]; return n ? `${pre}${n}년` : m0; });
      const ut = (ctx && Array.isArray(ctx.utexts) && ctx.utexts.length ? ctx.utexts : texts).map(hanY), TX = V2M && V2M.HOLD_RS ? V2M.HOLD_RS([ut[0]].concat(ut.slice(1).reverse())) : { hold: null, rs: null };   // 이번 말 → 최근 말 순
      if (TX.hold != null) { out.hold_months = TX.hold; delete out.acq; delete out.sale_date; ['acq', 'sale_date', 'hold_months'].forEach(k => { if (miss.indexOf(k) >= 0) miss.splice(miss.indexOf(k), 1); }); }   // 판 날은 도구가 오늘로(보유 기간만 같으면 세율·공제가 같음)
      if (TX.rs != null) { out.rs_months = TX.rs; delete out.live; if (miss.indexOf('rs_months') >= 0) miss.splice(miss.indexOf('rs_months'), 1); }
    }
    /* 주택 외(상가·건물·토지·농지) 양도세는 집 수와 상관없음 — 도구가 hh 1 로 계산(설명 그대로). 집 수 근거가 없다고 되묻지 않게(취득세 houses 와 같은 원인) */
    if (name === 'transfer_tax' && /^(comm|building|land|farmland)$/.test(String((args && args.kind) || '')) && miss.indexOf('hh') >= 0) { miss.splice(miss.indexOf('hh'), 1); out.hh = 1; }
    if (name === 'trade_volume' && out.kind) {
      const V = root.JDJ_VOL || (typeof require === 'function' ? require('./volume-core.js') : null), said = V && V.kindOf ? V.kindOf(texts[0]) : '';
      const fam = k => k === 'land' ? 'land' : /^house/.test(k) ? 'house' : /^(apt|villa|off|shop|building|factory)$/.test(k) ? k : k ? 'presale' : '';   // 아파트·빌라·오피스텔·상가·건물·공장은 각각 다른 갈래
      if (said && fam(said) !== fam(out.kind)) out.kind = said;
      if (out.kind === 'land' && !out.jimok && V.jimokOf) { const j = V.jimokOf(texts[0]); if (j) out.jimok = j; }
      if (out.kind !== 'land') delete out.jimok;
    }
    return { args: out, miss };
  }
  /** 검색용 단지 페이지 주소(엔진 scripts/seo_pages.py 와 같은 규칙: apt/{시군구}/{sha1('시군구|법정동|지번|단지명') 앞 8자}-{이름}/) — 답의 바로가기는 #176 상세 화면(assistant-tools danjiHref → mine/) */
  async function sha1hex(s) {
    if (root.crypto && root.crypto.subtle && root.TextEncoder) { const b = await root.crypto.subtle.digest('SHA-1', new root.TextEncoder().encode(s)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''); }
    return require('crypto').createHash('sha1').update(s, 'utf8').digest('hex');
  }
  async function aptPageHref(d) {
    if (!d || !/^\d{5}$/.test(String(d.code || '')) || !d.apt) return '';
    const id = (await sha1hex(`${d.code}|${d.dong || ''}|${d.jibun || ''}|${d.apt}`)).slice(0, 8);
    const slug = String(d.apt).replace(/[^0-9A-Za-z가-힣]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'apt';
    return `apt/${d.code}/${id}-${slug}/`;
  }
  const TOOL_LINK = { future_plans: ['지도에서 개발·교통 예정 보기', 'map/'], transfer_tax: ['양도세 계산기', 'tax/'], acq_tax: ['취득세 계산기', 'tax/'], comp_tax: ['종부세 계산기', 'tax/'], loan_limit: ['대출 계산기', 'loan/'], chungyak: ['청약 공고·가점', 'chungyak/'], redev_stage: ['재개발 길잡이', 'solve/'], redev_zone: ['재개발·재건축 구역 지도', 'villa/zone/'], redev_value: ['재개발 분담금 계산기', 'villa/calc/'], reg_check: ['지도에서 보기', 'map/'],
    market_lookup: ['지역 시세 보기', 'map/'], presale_notice: ['청약 공고 보기', 'chungyak/'], consult_topic: ['고민 해결 길잡이', 'solve/'], home_search: ['지도에서 조건으로 찾기', 'map/'], calc_card: ['계산기 열기', 'solve/'], news_rates: ['오늘 브리핑 보기', 'brief/'], afford: ['내 집 마련 계산기', 'buy/'] };
  /** 답에 붙일 기존 화면 링크(#176): 단지 상세 → 계산기·청약·지도 */
  async function linksOf(results) {
    const L = [], seen = {};
    const put = (t, href) => { if (href && !seen[href] && L.length < 4) { seen[href] = 1; L.push({ t, href }); } };
    const T = TL();
    for (const x of results) if (x.tool === 'danji_find' && x.r && x.r.ok) put(`${x.r.value.apt} 단지 정보 보기(시세·실거래·점수)`, T.danjiHref ? T.danjiHref(x.r.value) : await aptPageHref(x.r.value));
    for (const x of results) if (x.tool === 'future_plans' && x.r && x.r.ok) (x.r.value.alts || []).forEach(a => put(`${a.top.apt}(${a.station}) 단지 정보`, a.href));
    for (const x of results) if (x.r && x.r.ok && x.r.value && Array.isArray(x.r.value.links)) x.r.value.links.forEach(l => { if (l && l.href && !/^javascript:/i.test(l.href)) put(l.t, l.href); });   // 규칙 상담 도구 카드의 화면 링크(같은 단지·지역 상세)
    const blk = x => !!(x && x.r && x.r.value && x.r.value.scopeBlock);   // calc #385: 주택 매매 도구를 막고 안내로 바꾼 결과에는 주택 대출 계산기·지도 링크를 붙이지 않음
    for (const x of results) if (x.r && x.r.ok && TOOL_LINK[x.tool] && !blk(x)) put(TOOL_LINK[x.tool][0], TOOL_LINK[x.tool][1]);
    if (!L.length && results.some(x => x && x.r && x.r.ok && x.tool !== 'rule_info' && x.tool !== 'consult_topic' && !blk(x))) put('지도에서 찾아보기', 'map/');   // 12/15 홈 확인: 용어 설명(전세가율이 뭐예요?)에도 '지도에서 찾아보기'가 붙던 것 — 자료 도구를 쓴 답에만
    return L;
  }
  /* ---------- '조건 직접 입력해서 찾기'(대표 12/16 21:29 — 혹시 답을 잘못 찾아 줄 경우를 대비해 모든 답에 조건을 직접 넣어 찾는 화면 단추) ----------
     이번 답에 쓴 주 도구 → 그 일을 하는 화면, 사용자가 말한 조건(근거 확인을 통과하고 사용자 글에 있는 값 — 가정값·앞 결과에서 온 값은 빼요)만 주소로 미리 채워 보내요.
     맞는 화면이 없으면 고민 해결 길잡이(solve/?q=질문&form=1 — 양식으로 고르기). sum: '이렇게 이해했어요' 한 줄(잘못 알아들었으면 바로 보이게) */
  const COND_T = '조건 직접 입력해서 찾기';
  const COND_PRI = ['redev_pick', 'redev_value', 'redev_zone', 'redev_stage', 'danji_compare', 'transfer_tax', 'acq_tax', 'comp_tax', 'cy_scores', 'chungyak', 'loan_limit', 'afford', 'switch_funds', 'budget_search', 'villa_gap', 'nonres_rank', 'region_rank', 'recent_trades', 'future_value', 'danji_facility', 'danji_find', 'price_trend', 'region_stats', 'trade_volume', 'supply_info', 'public_stats'];
  const KIND_KO = { apt: '아파트', villa: '빌라', offi: '오피스텔' };
  const pathOf = h => String(h || '').replace(/^\.\//, '').split(/[?#]/)[0];
  /** 사용자 글에 있는 값만(근거 확인은 앞 도구 결과 숫자도 통과시키므로 한 번 더 — 주소에 지어낸 값이 들어가지 않게) */
  function saidArgs(name, args, texts) {
    const T = TL(), sp = (T.TOOLS[name] || {}).args || {}, out = {}, all = texts.join(' '), f = flatOf(all);
    for (const [k, v] of Object.entries(args || {})) {
      const s = sp[k]; if (!s || v == null || v === '' || k === 'assume') continue;
      let ok = true;
      if (s.type === 'money') ok = grounded('salep', v, texts);
      else if (s.type === 'when') ok = grounded('acq', v, texts);
      else if (s.type === 'int') ok = (all.match(/\d+(?:\.\d+)?/g) || []).some(d => +d === +v) || (k === 'area' && grounded('area', v, texts)) || (k === 'hh' && grounded('hh', v, texts));
      else if (k === 'own') ok = grounded('own', v, texts);
      else if (k === 'homeown') ok = v === 'n' ? /(무주택|집없|집이없)/.test(f) : /(집있|집이있|주택소유|1주택|유주택)/.test(f);
      if (ok) out[k] = v;
    }
    return out;
  }
  function regionOf(v, E) {
    const G = E && E.G; if (!v || !G || !G.extract) return null;
    const ex = G.extract(String(v), { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] });
    if (ex && ex.region && ex.region.code) return { code: ex.region.code, name: ex.region.name, short: ex.region.short || '' };
    if (ex && ex.sido) { const s = ((E && E.sidoList) || []).find(x => x.name === ex.sido); return { code: '', name: ex.sido, short: s ? s.short : String(ex.sido).slice(0, 2) }; }
    return null;
  }
  const qs = o => Object.keys(o).filter(k => o[k] != null && o[k] !== '').map(k => k + '=' + encodeURIComponent(String(o[k]))).join('&');
  const hs = (v, o) => { const p = Object.keys(o).filter(k => o[k] != null && o[k] !== '').map(k => k + '=' + encodeURIComponent(String(o[k]))); return v + (p.length ? ';' + p.join(';') : ''); };
  const isoD = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '';
  const whenKo = v => { const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(String(v || '')); return m ? `${m[1]}년${m[2] ? ` ${+m[2]}월` : ''}${m[3] ? ` ${+m[3]}일` : ''}` : String(v || ''); };
  /** used: [{ tool, args(사용자 값만) }] · o: { t 질문, E, links 답의 링크 } → { t, href, sum[] } */
  /** 도구 없이 답했을 때 질문 낱말로 그 분야 화면(대표 12/17 13:22 '청약은 청약, 대출은 대출, 양도세는 양도세 — 전체로 넘어가면 불편') — 맞는 분야가 없으면 '' (길잡이) */
  const CAT_RX = [[/(전세\s*사기|깡통|보증보험|반환보증|등기부|선순위|전세\s*안전)/, 'jeonse/safety/'], [/(청약|가점|특별공급|특공|분양권|당첨|무순위|줍줍)/, 'chungyak/'],
    [/(양도세|양도소득세|비과세)/, 'tax/#cgt'], [/(취득세)/, 'tax/#acq'], [/(종부세|종합부동산세|보유세|재산세)/, 'tax/#cpt'], [/(증여|상속)/, 'tax/'],
    [/(대출|LTV|DSR|DTI|주담대|디딤돌|보금자리|이자)/i, 'loan/'], [/(재개발|재건축|분담금|정비구역|뉴타운|모아타운)/, 'villa/zone/'], [/(갈아타|이사\s*(갈|할)|만기\s*이사|재계약)/, 'switch/timing/'],
    [/(전세|월세|전월세|보증금)/, 'jeonse/'], [/(상가|건물|빌딩|공장|창고|사무실)/, 'map/?k=bld'], [/(토지|땅)/, 'map/?k=land'], [/(얼마짜리|살 수 있는 집|내 집 마련|예산)/, 'buy/']];
  function catOf(t) { const s = String(t || ''); const hit = CAT_RX.find(x => x[0].test(s)); return hit ? hit[1] : ''; }
  function condOf(used, o) {
    o = o || {}; const E = o.E || {}, T = TL(), links = Array.isArray(o.links) ? o.links : [];
    const pick = COND_PRI.map(n => used.filter(u => u && u.tool === n).pop()).find(Boolean);
    const solve = () => { const fl = links.find(l => l && FORM_RE.test(String(l.href || ''))); return fl ? fl.href : 'solve/?q=' + encodeURIComponent(String(o.t || '').slice(0, 200)) + '&form=1'; };
    const out = (href, sum) => ({ t: COND_T, href: href || solve(), sum: (sum || []).filter(Boolean).slice(0, 6) });
    if (!pick) { const hq = links.find(l => /^map\/\?hq=/.test(String(l.href || ''))); return out(hq ? hq.href : catOf(o.t), []); }
    const a = pick.args || {}, sum = [], rg = a.region ? regionOf(a.region, E) : (a.code ? { code: a.code, name: (((E.sggList || []).find(x => x.code === a.code)) || {}).name || '', short: '' } : null);
    const rgName = a.region ? String(a.region) : rg && rg.name ? rg.name : '';
    const mine = links.filter(l => /^mine\/\?/.test(String(l.href || '')) && /[?&]d=/.test(l.href));
    switch (pick.tool) {
      case 'budget_search': {
        const k = a.kind || '', d = a.deal;
        if (d === 'wolse') sum.push(a.rent_max ? `월세 ${won(a.rent_max)} 이하` : '월세', a.max ? `보증금 ${won(a.max)} 이하` : '');
        else if (d === 'jeonse') sum.push(a.max ? `전세 ${won(a.max)} 이하` : '전세');
        else sum.push(a.max ? `매매 ${won(a.max)} 이하` : '매매');
        if (a.min) sum.push(`${won(a.min)} 이상`);
        sum.push(rgName, KIND_KO[k] || '', a.area ? `전용 ${a.area}㎡` : '', a.commute_to ? `${a.commute_to}까지${a.commute_max ? ` ${a.commute_max}분 안` : ''}` : '');
        if (k === 'villa' || k === 'offi') {
          if (d === 'sale') return out(rg && rg.code ? (k === 'offi' ? `mine/?t=o&og=${rg.code}` : `mine/?t=v&vg=${rg.code}`) : (k === 'offi' ? 'mine/?t=o' : 'mine/?t=v'), sum);
          return out('jeonse/?' + qs({ k: k === 'offi' ? 'o' : 'v', g: rg && rg.code, sdn: rg && !rg.code ? rg.short : '' }), sum);
        }
        const hq = { d: [], g: rg && rg.code ? [rg.code] : [], t: ['apt'], l: d ? [d] : [], b: a.max || a.min ? [a.min || 0, a.max || 0] : null, r: null, w: null, p: null, a: null, y: null, x: 0, f: { any: [], all: [] } };
        if (a.rent_max) hq.m = a.rent_max;
        return out('map/?hq=' + encodeURIComponent(JSON.stringify(hq)), sum);
      }
      case 'afford': {
        const r = rg ? (/^11/.test(rg.code) || rg.short === '서울' ? 'seoul' : LOCAL_RX.test(rg.name || '') ? 'local' : '') : '';
        sum.push(a.income ? `연 소득 ${won(a.income)}` : '', a.cash ? `가진 현금 ${won(a.cash)}` : '', a.debt_pay ? `다른 대출 월 ${won(a.debt_pay)}` : '', a.pay ? `월 상환 ${won(a.pay)}` : '', { none: '무주택', first: '생애최초', one: '1주택' }[a.own] || '', rgName, a.rate ? `금리 ${a.rate}%` : '', a.term ? `${a.term}년 만기` : '');
        const q = qs({ o: a.own, r, rt: a.rate, tm: a.term }), h = hs('', { i: a.income, c: a.cash, d: a.debt_pay ? a.debt_pay * 12 : '' }).slice(1);   // 소득·현금은 # 뒤에만(서버·통계로 안 감)
        return out('buy/' + (q ? '?' + q : '') + (h ? '#' + h : ''), sum);
      }
      case 'loan_limit': {
        sum.push(a.price ? `집값 ${won(a.price)}` : '', a.income ? `연 소득 ${won(a.income)}` : '', { none: '무주택', first: '생애최초', one: '1주택', multi: '2주택 이상' }[a.own] || '', rgName, a.rate ? `금리 ${a.rate}%` : '');
        const q = qs({ p: a.price, o: a.own, g: rg && rg.code });   // 연 소득은 # 뒤에만(서버·통계로 안 감 — 대출 화면 원칙)
        return out('loan/' + (q ? '?' + q : '') + (a.income ? '#i=' + a.income : ''), sum);
      }
      case 'transfer_tax': {
        const sd = rg && rg.code ? T.sdOf(rg.code) : '', gu = rg && rg.code ? (rg.name || '').split(' ').pop() : '';
        const rsM = a.live === 'acq' && !(a.rs_months > 0) ? null : a.rs_months;   // 쭉 거주 + 0개월(AI 모순) → 쭉 거주로(계산 도구와 같게)
        sum.push(a.acq ? `산 때 ${whenKo(a.acq)}` : a.hold_months > 0 ? `보유 ${a.hold_months % 12 ? Math.floor(a.hold_months / 12) + '년 ' + (a.hold_months % 12) + '개월' : a.hold_months / 12 + '년'}` : '', a.acqp ? `산 가격 ${won(a.acqp)}` : '', a.salep ? `팔 가격 ${won(a.salep)}` : '', a.hh ? `우리 세대 ${a.hh}주택` : '', rsM != null ? `실제로 산 기간 ${rsM}개월` : a.live === 'acq' ? '산 날부터 쭉 거주' : '', rgName);
        return out('tax/#' + hs('cgt', { ad: isoD(a.acq), ap: a.acqp, sp: a.salep, hs: a.hh, rm: rsM, sd: sd && sd !== '그 밖의 지역' ? sd : '', gu: sd && sd !== '그 밖의 지역' ? gu : '' }), sum);
      }
      case 'acq_tax': {
        const nk = { offi: '오피스텔', comm: '상가', building: '건물', land: '토지', farmland: '농지' }[a.kind];   // 주택 외는 '집값'·집 수가 아님(운영 12/23 '강남 상가 12억' → '집값 12억 원')
        sum.push(a.price ? `${nk ? nk + ' 매매가' : '집값'} ${won(a.price)}` : '', a.houses && !nk ? `사고 나면 ${a.houses}주택` : '', a.over85 === 'y' ? '전용 85㎡ 초과' : '', a.first === 'y' ? '생애최초' : '', rgName);
        return out('tax/#' + hs('acq', { pr: a.price, n: a.houses, o85: a.over85 === 'y' ? 1 : '', fh: a.first === 'y' ? 1 : '' }), sum);
      }
      case 'comp_tax': {
        sum.push(a.price ? `공시가격 ${won(a.price)}` : '', a.danji && a.danji.apt ? a.danji.apt : '', a.one === 'y' ? '1세대 1주택' : '', a.age ? `만 ${a.age}세` : '', a.years ? `${a.years}년 보유` : '');
        return out('tax/#' + hs('cpt', { std: a.price }), sum);
      }
      case 'chungyak': {
        const sc = /가점\D{0,6}(\d{1,2})\s*점/.exec(String(o.t || '')), sido = a.csido ? String(a.csido).slice(0, 2) : '';
        sum.push(sc ? `가점 ${sc[1]}점` : '', a.homeown === 'n' ? '무주택' : a.homeown === 'y' ? '집 있음' : '', a.nohome_years != null ? `무주택 ${a.nohome_years}년` : '', a.deps != null ? `부양가족 ${a.deps}명` : '', a.acc_years != null ? `통장 ${a.acc_years}년` : '', a.birth ? `생년 ${whenKo(a.birth)}` : '', sido);
        const q = qs({ score: sc ? sc[1] : '', sido, own: a.homeown, birth: isoD(a.birth), acc: isoD(a.accd) });
        return out('chungyak/' + (q ? '?' + q : ''), sum);
      }
      case 'cy_scores': {   // 지역 청약 당첨 가점 → 청약 화면(그 시·도)
        const sd2 = (String(a.region || '서울').match(/(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)/) || [])[1] || '';
        sum.push(a.region ? String(a.region) : '', a.band != null && a.band !== '' ? ({ 0: '60㎡ 이하', 1: '60~85㎡', 2: '85㎡ 초과' })[a.band] : '', '청약 당첨 가점');
        return out('chungyak/' + (sd2 ? '?sido=' + encodeURIComponent(sd2) : ''), sum);
      }
      case 'switch_funds': sum.push(a.sale ? `팔 집 ${won(a.sale)}` : '', a.buy ? `살 집 ${won(a.buy)}` : ''); return out('switch/', sum);
      case 'redev_pick': {   // 지역 재개발·재건축 구역 순위 → 구역 지도(그 지역)
        sum.push(rgName || '', a.budget ? `예산 ${won(a.budget)}` : '', a.kind === 'rb' ? '재건축' : a.kind === 'rd' ? '재개발' : '재개발·재건축');
        return out('villa/zone/', sum);
      }
      case 'redev_value': case 'redev_zone': case 'redev_stage': {
        const zs = String(a.zones || a.zone || ''), zid = (links.map(l => /^villa\/z\/([^/?#]+)\//.exec(String(l.href || ''))).find(Boolean) || [])[1];
        sum.push(zs, a.price ? `매수가 ${won(a.price)}` : '', a.contrib ? `분담금 ${won(a.contrib)}` : '');
        if (pick.tool === 'redev_value') return out('villa/calc/' + (zid ? '?z=' + zid : ''), sum);
        return out('villa/zone/' + (zid ? '?z=' + zid : ''), sum);
      }
      case 'danji_compare': {
        const ks = mine.map(l => { const m = /[?&]sd=(s\d\d)/.exec(l.href), d = /[?&]d=([^&]+)/.exec(l.href); try { return m && d ? m[1] + '|' + decodeURIComponent(d[1]) : ''; } catch (e) { return ''; } }).filter(Boolean);
        ['a', 'b', 'c', 'd'].forEach(k => { if (a[k] && a[k].apt) sum.push(a[k].apt); });
        if (a.area) sum.push(`전용 ${a.area}㎡`);
        const pk = x => String(x).replace(/%/g, '%25').replace(/!/g, '%21');
        return out(ks.length >= 2 ? 'ask/?k=' + encodeURIComponent(ks.slice(0, 4).map(pk).join('!')) : 'ask/', sum);
      }
      case 'villa_gap': sum.push(rgName, '빌라', a.budget ? `예산 ${won(a.budget)}` : ''); return out(rg && rg.code ? `mine/?t=v&vg=${rg.code}` : 'mine/?t=v', sum);
      case 'nonres_rank': {
        const K = { building: '건물', shop: '상가', factory: '공장', land: '토지', offi: '오피스텔', villa: '빌라', house: '단독·다가구', rent: '월세', jeonse: '전세' };
        sum.push(rgName, K[a.kind] || '', a.price_max ? `${won(a.price_max)} 이하` : '', a.price_min ? `${won(a.price_min)} 이상` : '');
        const g = rg && rg.code;
        const h = a.kind === 'offi' ? (g ? `mine/?t=o&og=${g}` : 'mine/?t=o') : a.kind === 'villa' ? (g ? `mine/?t=v&vg=${g}` : 'mine/?t=v') : a.kind === 'land' ? 'map/?k=land' : /^(building|shop|factory)$/.test(a.kind) ? 'map/?k=bld' + (g ? '&g=' + g : '') : 'jeonse/?' + qs({ k: a.kind === 'house' ? 'd' : 'a', g, sdn: rg && !g ? rg.short : '' });
        return out(h, sum);
      }
      case 'region_rank': {
        sum.push(rgName, '아파트', a.price_max ? `${won(a.price_max)} 이하` : '', a.price_min ? `${won(a.price_min)} 이상` : '', a.area ? `전용 ${a.area}㎡` : '');
        const hq = { d: [], g: rg && rg.code ? [rg.code] : [], t: ['apt'], l: ['sale'], b: a.price_max || a.price_min ? [a.price_min || 0, a.price_max || 0] : null, r: null, w: null, p: null, a: null, y: null, x: 0, f: { any: [], all: [] } };
        return out('map/?hq=' + encodeURIComponent(JSON.stringify(hq)), sum);
      }
      case 'recent_trades': case 'future_value': case 'danji_facility': case 'danji_find': {
        const dj = a.danji && a.danji.apt ? a.danji.apt : a.name || '';
        sum.push(dj, a.area ? `전용 ${a.area}㎡` : '');
        return out(mine[0] ? mine[0].href : (a.danji && T.danjiHref ? T.danjiHref(a.danji) : ''), sum);
      }
      default: {   // price_trend·region_stats·trade_volume·supply_info·public_stats — 지역 화면
        sum.push(rgName);
        return out(rg && rg.code ? `apt/${rg.code}/` : '', sum);
      }
    }
  }
  /** 마지막 답 칸(ai·next·card·cmp·vars)에 cond — 규칙 경로(대출·종부세·갈아타기)는 그 상담에서 사용자가 말한 값(hst.slots, 사용자 글로 다시 확인)으로 */
  function addCond(msgs, t, H, E) {
    if (msgs.some(m => m && m.hy && m.hy.cond)) return;
    const m = msgs.slice().reverse().find(x => x && x.hy && /^(ai|next|card|cmp|vars)$/.test(x.hy.kind));
    if (!m) return;
    const sl = (H && H.slots) || {}, texts = [t].concat((H && H.texts) || []), used = [];
    if (H && H.goal === 'loan') used.push({ tool: 'loan_limit', args: saidArgs('loan_limit', { price: sl.price, income: sl.income, own: sl.own, code: sl.code }, texts) });
    else if (H && H.goal === 'hold') used.push({ tool: 'comp_tax', args: saidArgs('comp_tax', { price: sl.pub }, texts) });
    else if (H && H.goal === 'switch') used.push({ tool: 'switch_funds', args: saidArgs('switch_funds', { sale: sl.salep, buy: sl.buyp }, texts) });
    const links = msgs.reduce((a, x) => a.concat(x && x.hy && Array.isArray(x.hy.links) ? x.hy.links : []), []);
    m.hy.cond = condOf(used, { t, E, links });
  }
  /** 답 링크 + cond → 같은 화면 링크는 cond 하나로 합쳐 맨 끝(중복 단추 없음). cond 없으면 예전처럼 formLinks */
  function condLinks(links, cond) {
    if (!cond || !cond.href) return formLinks(links);
    const p = pathOf(cond.href), L = (Array.isArray(links) ? links : []).filter(l => l && l.href && pathOf(l.href) !== p);
    return L.map(l => Object.assign({}, l)).concat([{ t: cond.t || COND_T, href: cond.href, cond: true }]);
  }
  /* 자기 말 부정(대표 12/8 07:54 '제가 앞서 …고 알려드렸다면, 그 표현은 정정할게요') — 대화 기록에 비서가 보낸 카드가 있으면 이런 문장은 빼요 */
  const SELF_DENY = /(알려\s*드렸다면|말씀\s*드렸다면|안내\s*드렸다면|말했다면|그렇게\s*말씀드렸다면|표현은\s*정정)/;
  function noSelfDeny(text) { return String(text || '').split('\n').map(l => l.split(/(?<=[.!?요][*"”’]*) +/).filter(x => !SELF_DENY.test(x)).join(' ').replace(/\*\*\s*\*\*/g, '')).join('\n').replace(/\n{3,}/g, '\n\n').trim(); }
  const STAGE = { danji_find: '단지 찾는 중', recent_trades: '실거래 자료 확인 중', danji_compare: '단지 나란히 비교 중', future_plans: '주변 개발·교통 계획 살펴보는 중', region_stats: '동네 통계 확인 중', parcel_info: '땅·주택 공적 정보 확인 중', public_stats: '공식 통계 확인 중', trade_volume: '거래량 확인 중', villa_gap: '같은 빌라 매매·전세 확인 중', transfer_tax: '양도세 계산 중', acq_tax: '취득세 계산 중', comp_tax: '종부세 계산 중', loan_limit: '대출 한도 계산 중', switch_funds: '갈아타기 돈 계산 중', reg_check: '규제 지역 확인 중', chungyak: '청약 가점 확인 중', redev_stage: '재개발 단계 확인 중', redev_zone: '재개발 구역 진행 단계 확인 중', redev_value: '재건축 투자 어림 계산 중',
    market_lookup: '시세 자료 확인 중', presale_notice: '청약 공고 확인 중', consult_topic: '상담 계산 중', life_info: '생활 정보 확인 중', near_station: '가까운 역 찾는 중', home_search: '조건에 맞는 집 찾는 중', rule_info: '제도 안내 찾는 중', calc_card: '집예보 계산기로 계산 중', news_rates: '뉴스·금리 확인 중', afford: '살 수 있는 집값 계산 중' };
  /* ---------- v18 미리 계산·기억한 조건(실제 AI 시험 12/10 Actions 48487261205 — 응답 p50 12.3초·p95 24.7초, 실패 7/30) ----------
     preTools: 규칙 상담 모듈(asst-rule-tools — 주제 상담·계산기·제도 안내)이 확실히 알아듣는 질문은 실제 AI 에 묻기 전에 이 기기에서 먼저 계산(0원·수 ms)해
       첫 요청에 '이미 부른 도구 결과'로 붙여요(llm-gateway chat req.pre) → 실제 AI 가 도구를 고르는 서버 왕복 1번(약 4~5초)이 빠져요.
       ok 결과만 붙임(nomatch·need 는 안 붙이고 지금처럼 실제 AI 가 도구를 고름). 짧은 이어지는 말('공실 두 달 가정'·'현금 4억 있어')은 같은 대화의 앞 사용자 말 2개를 앞에 붙여
       계산(규칙 경로의 이어받기와 같은 방식 — 앞 조건을 잊지 않게). 분양·청약 소식 카드 뒤 현금 이야기는 카드 제목(분양가)과 함께 모자라는 돈을 계산.
     knownOf: 같은 대화에서 사용자가 이미 말한 조건(현금·소득·대출·월세·전세·보증금·집 수·무주택·임대 중·공실) 한 줄 → <기억한 조건>(되묻기 줄이기, J05 '집 수' 되물음) */
  const PRE_SHORT = 34;
  function preQs(t, info) {
    const turns = (info && info.turns) || [], users = turns.filter(x => x && x.r === 'u').map(x => String(x.t || '').trim()).filter(Boolean);
    const card = turns.filter(x => x && x.k === 'card').map(x => String(x.t || '')).pop() || '';
    const tail = s => (s.length > 160 ? s.slice(s.length - 160) : s);
    const follow = t.length <= PRE_SHORT && users.length > 0;
    const switchPick = SR() && SR().requested(t, SR().usersOf(info || {}));
    const ctxQ = follow && !switchPick ? tail(users.slice(-2).concat([t]).join(' ')) : t;
    const qs = [['consult_topic', ctxQ], ['rule_info', t], ['news_rates', t], ['presale_notice', ctxQ], ['market_lookup', ctxQ]];   // 뉴스·금리·청약 일정·시세는 해당 질문이 아니면 nomatch(붙지 않음)
    if (!follow && !/(취득세|양도세|양도소득세)/.test(t)) qs.splice(1, 0, ['calc_card', t]);   // 취득세·양도세 금액은 AI 가 계산표 도구(acq_tax·transfer_tax)를 부르게 — 계산기 카드를 미리 붙이면 표 없는 답이 됨(12/23 매트릭스 V6·V7)
    if (/거래\s*(량|건수|많|적|늘|줄|없|안\s*되)/.test(t)) for (let i = qs.length - 1; i >= 0; i--) if (qs[i][0] === 'market_lookup') qs.splice(i, 1);   // 거래가 많은지·줄었는지는 거래량 도구(trade_volume) 몫 — 시세 카드를 미리 붙이지 않음   // 계산기는 새 질문만(짧은 이어지는 말 '현금 4억 있어'·'대출 4억이면?'을 계산기 혼자 읽으면 집 예산·담보 대출 같은 엉뚱한 계산이 나와서)
    if (ctxQ !== t) qs.push(['rule_info', ctxQ]);
    if (card && /(분양|청약)/.test(card) && /(현금|가진\s*돈|모은\s*돈|자기\s*자금|여윳돈)/.test(t)) qs.unshift(['consult_topic', tail(card + ' ' + t)]);
    return qs;
  }
  async function preTools(t, info, E) {
    const T = TL(); if (!T || !T.run || !T.RULE_KINDS) return [];
    const qs = preQs(t, info).filter(([tool]) => T.RULE_KINDS[tool]);
    const rs = await Promise.all(qs.map(([tool, q]) => (tool === 'calc_card' || tool === 'consult_topic' ? [tool, addKnown(q, t, info)] : [tool, q])).map(([tool, q]) => Promise.resolve(T.run({ id: 'p', tool, args: { q } }, E)).then(r => ({ tool, args: { q }, r }), () => null)));
    const out = [], heads = new Set(), DS = DSC(), sc = DS ? scopeOf(t, info, E) : null, blocked = DS && sc ? DS.blockOf(sc) : '';
    for (const x of rs) {
      if (!x || !x.r || !x.r.ok || !x.r.value) continue;
      /* calc #385: 상가·건물·토지·오피스텔 매수나 전세·월세 보증금 대화에 주택 매매 대출 계산 카드(먼저 보여 주기)를 붙이지 않음 */
      if (blocked && DS.HOUSE_LOAN_SC[x.r.value.calc]) continue;
      /* 보증금 대출 질문('월세 보증금 2천에 월 80만인데 대출?')을 식 계산기가 '2,000만 ÷ 80만 = 25개월'로 읽은 카드도 붙이지 않음(식·나누기 말이 없을 때) */
      if (blocked === 'lease' && x.tool === 'calc_card' && x.r.value.calc === 'math' && !/[÷×*/+=]|나누|곱하|더하|빼면|몇\s*(개월|달|년|배)/.test(t)) continue;
      /* 앞 말까지 붙여 읽은 규칙 안내(ctxQ)가 앞 턴 질문(금리 인상 이자 등)에만 맞으면 이번 말 카드로 먼저 보이지 않음(실제 AI 50556751317 MX029R#3 — '예사는 10억'에 금리 인상 이자 카드) */
      { const G0 = GC(); if (x.tool === 'rule_info' && x.args && x.args.q !== t && G0 && G0.rateRiseQ && G0.rateRiseQ(x.args.q) && !G0.rateRiseQ(t)) continue; }
      const h = String(x.r.value.head || '').trim(); if (!h || heads.has(h)) continue;
      heads.add(h); out.push(x); if (out.length >= 2) break;
    }
    /* 지역 조례 건폐율·용적률 카드(asst-rule-tools zordCard — 12/22 제주 계획관리 80%)는 두 장 제한에 밀리지 않게 늘 붙임 */
    if (!out.some(x => x.r.zord)) { const z = rs.find(x => x && x.r && x.r.ok && x.r.zord); if (z) out.push(z); }
    /* 금액만 있는 갈아타기('10억에 팔고 13억 집으로, 양도세 3천·대출 3억') — 순자금 도구로 먼저 계산해 맨 앞에 붙임(12/23 운영 SWT: AI 가 식 계산기에 말하지 않은 '기존 대출 3억'을 넣고, 다시 쓰기에서 '13억 − 10억 − 3억 = 3억 부족'으로 틀림) */
    { const f = await fundsPre(t, E).catch(() => null); if (f) { out.unshift(f); if (out.length > 3) out.length = 3; } }
    /* 지역 빌라·오피스텔·아파트 전세 안전·전세가율·월세 수익률(12/23 매트릭스 5회차 — '대전 유성구 빌라 전세 안전할까?' 4번 중 3번 일반 설명만): 지역 전세가율 자료(region_lease)를 후보로 먼저 붙임 */
    { const l = await leasePre(t, E).catch(() => null); if (l) { out.unshift(l); if (out.length > 3) out.length = 3; } }
    { const a = await acqPre(t, E).catch(() => null); if (a) { out.unshift(a); if (out.length > 3) out.length = 3; } }
    { const c = await cyRulesPre(t, E).catch(() => null); if (c) { out.unshift(c); if (out.length > 3) out.length = 3; } }
    { const c = await cyPre(t, E, info).catch(() => null); if (c && c.length) { out.unshift(...c); if (out.length > 3) out.length = 3; } }
    return out;
  }
  /** 양도세 산 기간 두 경우 → 안 살았음 값(계산표) + cases[안 살았음, 산 날부터 계속 삶] + 물을 말. 둘 중 하나라도 계산 못 하면 null */
  async function rsCases(T, args, E) {
    const run = live => Promise.resolve(T.run({ id: 'c', tool: 'transfer_tax', args: Object.assign({}, args, { live }) }, E)).catch(() => null);
    const a = await run('none'), b = await run('acq');
    if (!a || !a.ok || !a.value || !b || !b.ok || !b.value || a.value.total == null || b.value.total == null) return null;
    const W = TL().won, cases = [{ label: '실제로 안 살았으면', total: a.value.total, text: W(a.value.total) }, { label: '산 날부터 계속 살았으면', total: b.value.total, text: W(b.value.total) }];
    return Object.assign({}, a, { value: Object.assign({}, a.value, { cases }),
      basis: [`실제로 산 기간을 몰라 두 경우로 계산: 안 살았으면 ${W(a.value.total)} · 산 날부터 계속 살았으면 ${W(b.value.total)}(지방소득세 포함)`].concat(a.basis || []),
      assume: (a.assume || []).concat(['실제로 산(거주) 기간을 몰라 두 경우로 계산했어요 — 계산표는 안 살았을 때 값이에요']),
      ask: { key: 'rs', why: '실제로 산 기간에 따라 비과세·장기보유특별공제가 달라져 세금이 크게 달라져요' },
      msg: '두 경우 세액을 모두 말하고, 실제로 몇 년 살았는지 물어보세요(한 경우만 골라 단정하지 마세요).' });
  }
  /** 질문에 종류(빌라·오피스텔·아파트) + 지역 + 전세 안전·전세가율·수익률 말이 있으면 region_lease 결과(지역 자료 후보) | null */
  async function leasePre(t, E) {
    const q = String(t || ''), T = TL(), AR = ARK(); if (!T || !T.TOOLS.region_lease || !AR) return null;
    if (!/(전세\s*(가|가율|들어가|사기|위험|안전|괜찮|깡통)|전세가율|깡통|수익률|월세\s*수익)/.test(q)) return null;
    const kind = /(빌라|다세대|연립)/.test(q) ? 'villa' : /오피스텔/.test(q) ? 'offi' : /아파트/.test(q) ? 'apt' : ''; if (!kind) return null;
    if (/수익률/.test(q) && kind === 'apt') return null;
    const ix = E && (E.ix || (E.ixP ? await Promise.resolve(E.ixP()).catch(() => null) : null)); if (!ix) return null;
    const region = q.replace(/(빌라|다세대|연립|오피스텔|아파트|전세|월세|매매|가율|수익률|사기|위험|안전|괜찮|깡통|들어가|어때|알려\s*줘|할까|해도|돼|요|\?|있어|높은|곳|동네|단지)\S*/g, ' ').replace(/\s+/g, ' ').trim();
    const rg = AR.regionOf(region, ix); if (!rg || rg.kind === 'amb') return null;
    const args = { kind, region, mode: /(높은|순위|어디)/.test(q) && /(전세가율|깡통)/.test(q) ? 'rank' : 'stat' };
    const r = await Promise.resolve(T.run({ id: 'pl', tool: 'region_lease', args }, E)).catch(() => null);
    return r && r.ok && r.value && (r.value.ratio != null || r.value.yield != null || (r.tbl && r.tbl.rows && r.tbl.rows.length)) ? { tool: 'region_lease', args, r } : null;
  }
  /** 청약 질문 + 지역(대표 12/23 22:42 '결혼 2년, 청약저축 7년2개월, 성남 분당, 어떤 청약?' — 예정 단지·주변 경쟁률·커트라인이 안 나옴):
      집예보 청약 공고(cy_notices — 그 시·군·구에 없으면 같은 시·도)와 주변 지난 당첨 결과(cy_nearby — 가점·경쟁률)를 후보로 먼저 붙임. 지역을 말하지 않았으면 null */
  /** 주택 외(오피스텔·상가·건물·토지·농지) 취득세 + 금액 하나 → acq_tax 계산표를 후보로 먼저(운영 시험 12/24 — AI 가 규칙 안내 카드만 불러 계산표 없이 답하던 것 4/20) */
  async function acqPre(t, E) {
    const q = String(t || ''), T = TL(), G = GC(); if (!T || !T.run || !G || !G.moneys || !/취득세/.test(q) || /(양도세|보유세|종부세)/.test(q)) return null;
    const kind = /오피스텔/.test(q) ? 'offi' : /(농지|논|밭|과수원)/.test(q) ? 'farmland' : /(토지|땅|임야|대지)/.test(q) ? 'land' : /(상가|점포)/.test(q) ? 'comm' : /(건물|빌딩|근린|근생|꼬마)/.test(q) ? 'building' : '';
    if (!kind) return null;
    const ms = G.moneys(q).map(m => +m.v).filter(v => v >= 1000); if (ms.length !== 1) return null;
    const args = { price: ms[0], kind }, r = await Promise.resolve(T.run({ id: 'pq', tool: 'acq_tax', args }, E)).catch(() => null);
    return r && r.ok && r.value && r.value.calcView ? { tool: 'acq_tax', args, r } : null;
  }
  /** 세금·대출 필수 정보 문(門) — 사용자 말에 없으면 { ok:false, why:'need', ask } · 있으면 null. 주택 외(오피스텔·상가·건물·토지) 취득세는 집 수를 묻지 않음(#569 유지) */
  async function guCode(gu, utexts, E) {
    const g0 = String(gu || '').trim(); if (!g0) return '';
    const L = (E && E.sggList) || [], hit = L.filter(x => x && x.name && (x.name === g0 || String(x.name).split(' ').pop() === g0));
    if (hit.length === 1) return hit[0].code;
    const AR = ARK(), ix = E && (E.ix || (E.ixP ? await Promise.resolve(E.ixP()).catch(() => null) : null)); if (!AR || !ix) return '';
    for (const q of [(utexts || []).join(' ') + ' ' + g0, g0]) { const r = AR.regionOf(q, ix); if (r && r.kind === 'sgg' && Array.isArray(r.codes) && r.codes.length === 1) return r.codes[0]; }
    return '';
  }
  async function needGate(name, a, utexts, E) {
    const all = (utexts || []).join(' '), rough = /(대충|대략|어림|대강|러프|가정해서|알아서)/.test(all);
    if (rough || !/^(loan_limit|afford|acq_tax)$/.test(name)) return null;
    const ownSaid = /(무주택|집\s*(이\s*)?없|1주택|2주택|3주택|다주택|한\s*채|두\s*채|세\s*채|\d\s*채|집\s*(이|을|한\s*채)?\s*(있|가지)|갈아타|처분\s*조건|생애\s*최초|첫\s*집|(전세|월세|반전세)\s*(살|사는|거주)|세\s*살)/.test(all);   // 전세·월세로 살고 있으면 보통 무주택 — 계산하되 가정에 밝힘(도구 기본 무주택)
    /* 지역은 사용자 말에서만 — AI 가 넣은 code·gu 는 근거가 아님(운영 시험 12/24 TX1: 말하지 않은 '서울 강남구'를 넣어 계산) */
    let regionSaid = false;
    { const AR = ARK(), ix = E && (E.ix || (E.ixP ? await Promise.resolve(E.ixP()).catch(() => null) : null)); const G0 = (E && E.G) || GC(), ex = G0 && G0.extract ? (() => { try { return G0.extract(all, { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] }); } catch (e) { return null; } })() : null;
      regionSaid = !!(AR && ix && AR.regionOf(all, ix)) || !!(ex && ex.region) || /(서울|경기|인천|수도권|지방|부산|대구|광주|대전|울산|세종|강원|충북|충남|전북|전남|경북|경남|제주|규제\s*지역|조정|투기)/.test(all)
        || /[가-힣]{1,5}(?:구|군)(?=\s|$|[^가-힣]|에|의|은|는|이|야|으로|로)/.test(all) || /(?<!(다|역|혹|당|동|잠|임|수|즉|항|개|평|결|무))[가-힣]{1,4}시(?=\s|$|[^가-힣]|에|의|은|는|이|야)/.test(all); }
    const ask = [];
    if (name === 'acq_tax') { if (/^(offi|comm|building|land|farmland)$/.test(String(a.kind || ''))) return null; /* 주택 외는 집 수·지역을 묻지 않음(#569) */ const h = +a.houses || 0; if (h >= 2 && !regionSaid) ask.push(['region', '집이 있는 지역(시·군·구)', '조정대상지역이면 2주택 취득세가 8%, 아니면 1~3%라 수천만 원 달라져요']); }
    else {
      /* 대출: 지역을 모르면(담보 비율이 크게 달라짐) 집 보유와 함께 한 번에 물음. 지역을 알면 집 보유는 '무주택 기준'으로 계산하고 가정에 밝힘(기존 #385 화면·카드와 같은 값 유지) */
      if (!ownSaid && !regionSaid) ask.push(['own', '지금 가진 집이 있는지(무주택·1주택·2주택 이상)', '무주택이면 담보 비율(LTV)이 높고, 집이 있으면 한도가 크게 줄거나 대출이 막혀요']);
      if (!regionSaid) ask.push(['region', '살 집의 지역', '서울·경기 규제지역이면 담보 비율이 낮아 한도가 수천만~억 원 달라져요']);
      /* 소득은 묻지 않음 — 소득 없이도 담보(LTV) 상한은 계산되고 결과에 '소득 기준(DSR) 확정 전'을 밝힘(기존 calc #385) */
    }
    if (!ask.length) return null;
    const A = ask.slice(0, 3);
    return { ok: false, why: 'need', need: A.map(x => x[0]), ask: { key: 'gate', t: `정확히 계산하려면 ${A.map(x => x[1]).join(', ')}${((w => /[가-힣]$/.test(w) && (w.slice(-1).charCodeAt(0) - 0xAC00) % 28)(A[A.length - 1][1].replace(/\([^()]*\)$/, '').trim())) ? '을' : '를'} 알려 주세요`, why: '이걸 여쭤보는 이유: ' + A.map(x => x[2]).join(' · '), opts: A.some(x => x[0] === 'own') ? ['무주택이에요', '1주택 있어요', '대충 계산해 줘'] : ['대충 계산해 줘'] },
      retry: '규칙(되묻기): 이 항목들은 가정해서 계산하지 말고 ask 의 질문을 그대로(한 번에) 하세요. 지금 말한 조건으로 설명할 수 있는 부분(제도·비율)은 먼저 답해도 돼요. 사용자가 "대충"이라고 하면 가정을 밝히고 다시 부르세요.' };
  }
  /** 청약 법규·자격 질문 → cy_rules(집예보 청약 엔진 조문) 결과를 후보로 먼저(대표 12/24 07:04 — AI 가 기억(옛 법)으로 답하지 않게) */
  async function cyRulesPre(t, E) {
    const q = String(t || ''), T = TL(); if (!T || !T.TOOLS.cy_rules) return null;
    if (!/(청약|특공|특별\s*공급|1순위|일순위|재당첨|예치금|가점제|추첨제|분양|부양\s*가족\s*(인정|기준)|무주택\s*(기간|기준|예외|인정|으로)|소형\s*저가)/.test(q)) return null;
    /* 경쟁률·공고·일정·분양가·당첨 가점 질문은 법규 질문이 아님(12/26 통계 점검 — '이번 달 특별공급 경쟁률'에 묻지 않은 특별공급 규칙 표가 붙던 것) */
    if (/(경쟁률|몇\s*대\s*1|공고|모집|접수\s*(일|기간|일정)|일정|분양가|당첨\s*(가점|커트|선|점수)|커트라인|최저\s*가점|이번\s*(달|주)|다음\s*(달|주)|예정)/.test(q) && !/(자격|조건|요건|규정|기준|인정|예외)/.test(q)) return null;
    const strong = /((분양권|입주권).{0,10}무주택|재당첨|예치금|가점제|추첨제|소형\s*저가|중복\s*(청약|신청)|둘\s*다\s*넣|같이\s*넣|동시에\s*넣|무주택\s*(기간|기준|예외|인정|으로))/.test(q);   // 이 말만으로 법규 질문
    const which = /(어떤\s*청약|무슨\s*청약|뭐\s*넣|어디\s*넣|어떤\s*걸\s*넣|어떤\s*유형|넣으면\s*좋)/.test(q);
    if (!which && !strong && !/(자격|조건|기준|요건|소득|비율|규정|법|가능|되나|돼\s*\?|될까|뭐야|뭔가요|어떻게|인정|예외|차이|종류|유형|대상|몇\s*(년|명|%|퍼센트)|넣을\s*수|신청할\s*수|있어|있나|해야|야\s*(해|돼|하)|하나요|얼마|알려|기간)/.test(q)) return null;
    if (which) {   /* '어떤 청약 넣으면 좋아?' — 말한 조건(혼인·집 보유·통장)으로 특별공급 유형 판정(대표 12/24 '답을 들은 뒤 유형 판정까지') */
      const f = cyFacts([q]), w = cyFix({ args: {}, miss: ['married'] }, [q]).args.married, a = { topic: 'special' };
      const mm = /(?:결혼|혼인)[^\d\n]{0,6}(\d{1,2})\s*년/.exec(q); if (w === 'n') a.married = 'n'; else if (mm) { const d = new Date(String((E && E.today) || '').slice(0, 10) || Date.now()); d.setFullYear(d.getFullYear() - +mm[1]); a.married = d.toISOString().slice(0, 7); } else if (w === 'y') a.married = 'y';
      if (typeof f.acc_months === 'number') a.acc_months = f.acc_months; if (/무주택/.test(q)) a.house = 0;
      const r = await Promise.resolve(T.run({ id: 'pcr', tool: 'cy_rules', args: a }, E)).catch(() => null);
      return r && r.ok ? { tool: 'cy_rules', args: a, r } : null;
    }
    const K = [[/재당첨/, 'rewin'], [/(중복\s*(청약|신청)|둘\s*다\s*넣|같이\s*넣|동시에\s*넣|둘\s*다\s*(신청|될|가능))/, 'dup'], [/소형\s*저가/, 'smallcheap'], [/(분양권|입주권).{0,10}무주택|무주택.{0,10}(분양권|입주권)/, 'nohome'], [/신생아/, 'baby'], [/노부모/, 'old'], [/다자녀/, 'multi'], [/생애\s*최초/, 'first'], [/신혼/, 'new'], [/청년/, 'youth'], [/기관\s*추천/, 'inst'], [/이전\s*기관|혁신도시\s*종사/, 'reloc'],
      [/(가점제|추첨제|추첨\s*비율|가점\s*비율)/, 'ratio'], [/예치금/, 'deposit'], [/부양\s*가족/, 'deps'], [/무주택\s*(기준|예외|인정|으로|기간)/, 'nohome'], [/(1순위|일순위)/, 'rank1'], [/(특공|특별\s*공급)/, 'special']];
    const hit = K.find(([re]) => re.test(q)); if (!hit) return null;
    const args = { topic: hit[1] }; if (/민영/.test(q)) args.kind = 'p'; else if (/(국민|공공)/.test(q)) args.kind = 'g';
    if (hit[1] === 'deposit') { const m = /(\d{2,3})\s*(?:㎡|m2|제곱|평형|형)/.exec(q), p = /(\d{2})\s*평(?!형)/.exec(q); if (m) args.area = +m[1]; else if (p) args.area = Math.round(+p[1] * 3.3058 / 1.3); }
    const r = await Promise.resolve(T.run({ id: 'pcr', tool: 'cy_rules', args }, E)).catch(() => null);
    return r && r.ok ? { tool: 'cy_rules', args, r, show: r.tbl ? 1 : 0 } : null;
  }
  async function cyPre(t, E, info) {
    /* 이어 묻기('무주택 3년이고 부양가족은 아내 1명이야')는 앞 청약 질문의 지역으로 — 청약 낱말이 없는 짧은 가점 항목 말일 때만 */
    const CYW = /(청약|분양|특공|특별\s*공급|가점|커트라인|컷|당첨)/, prevU = ((info && info.turns) || []).filter(x => x && x.r === 'u').map(x => String(x.t || '')).reverse().find(x => CYW.test(x)) || '';
    const fu = !CYW.test(String(t || ''));
    const q = !fu ? String(t || '') : (prevU && /(무주택|부양\s*가족|통장|신혼|자녀)/.test(String(t || '')) && !topicsOf(t).length && !/(이제|다른|대신|새로|말고|그만)/.test(String(t || '')) ? prevU + ' ' + String(t || '') : String(t || '')), T = TL(), AR = ARK();   // '이제 대출 상담할게. 소득 6000만원'은 이어 묻기 아님(독립 검증 12/24) if (!T || !T.TOOLS.cy_notices || !T.TOOLS.cy_nearby || !AR) return null;
    if (!/(청약|분양|특공|특별\s*공급|가점|커트라인|컷|당첨)/.test(q)) return null;
    /* 제도·자격만 묻는 말('서울 청약 예치금 얼마야?')엔 지역 공고 표를 붙이지 않음 — 예정·일정·커트라인·넣을 곳을 물을 때만 */
    if (/(예치금|재당첨|가점제|추첨제|자격|조건|기준|요건|규정|소득|무주택\s*(기간|기준|예외)|부양\s*가족\s*(인정|기준))/.test(String(t || '')) && !/(예정|일정|접수|커트라인|컷|넣을\s*만|어디|어떤\s*청약|무슨\s*청약|단지|공고|분양\s*하는)/.test(String(t || ''))) return null;
    const ix = E && (E.ix || (E.ixP ? await Promise.resolve(E.ixP()).catch(() => null) : null)); if (!ix) return null;
    const full = AR.regionOf(q, ix); if (!full || full.kind === 'amb') return null;
    /* '성남 분당'은 문장 전체로는 '경기 성남'(구 3개) — 낱말('분당')이 그 안의 더 좁은 구를 가리키면 그것으로 */
    let rg = full;
    if (full.kind === 'sgg' && Array.isArray(full.codes) && full.codes.length > 1) q.split(/[\s,·]+/).filter(w => w.length >= 2).forEach(w => { const x = AR.regionOf(w, ix); if (x && x.kind === 'sgg' && x.codes && x.codes.length < rg.codes.length && x.codes.every(c => full.codes.indexOf(c) >= 0)) rg = x; });
    const region = rg.kind === 'sido' ? (rg.short || rg.name) : rg.name;
    const n = await Promise.resolve(T.run({ id: 'pcn', tool: 'cy_notices', args: { region, status: 'upcoming' } }, E)).catch(() => null);
    const nb = await Promise.resolve(T.run({ id: 'pcb', tool: 'cy_nearby', args: { region } }, E)).catch(() => null);
    return [n && n.ok ? { tool: 'cy_notices', args: { region, status: 'upcoming' }, r: n, show: fu ? 0 : 1 } : null, nb && nb.ok && nb.value && nb.value.n ? { tool: 'cy_nearby', args: { region }, r: nb, show: fu ? 0 : 1 } : null].filter(Boolean);   // 이어 묻기(fu)는 앞 답에 이미 표가 있어 꼭 보이기(show)는 안 함 — AI 가 쓰면 붙음
  }
  const LGW = () => root.JDJ_LLM || (typeof require === 'function' ? (() => { try { return require('./llm-gateway.js'); } catch (e) { return null; } })() : null);
  /** 금액만 있는 갈아타기 질문 → switch_funds 결과(취득세는 말하지 않았으면 acq_tax 1주택 기준, 대출·양도세는 말한 값만 — 말하지 않았으면 0원으로 두고 가정에 적음). 아니면 null */
  async function fundsPre(t, E) {
    const LG = LGW(), G = GC(), T = TL(); if (!LG || !LG.fundSlots || !G || !T || !T.run) return null;
    if (!/(갈아타|팔고|팔아서|매도하고|처분하고)/.test(String(t || ''))) return null;
    const s = LG.fundSlots(String(t), G); if (!s.salep || !s.buyp || s.salep === s.buyp) return null;
    let btax = s.buy_tax;
    if (btax == null) { const at = await Promise.resolve(T.run({ id: 'pa', tool: 'acq_tax', args: { price: s.buyp, houses: 1 } }, E)).catch(() => null); if (!at || !at.ok || !at.value) return null; btax = at.value.total; }
    const args = Object.assign({ sale: s.salep, tax: s.cgt_tax != null ? s.cgt_tax : 0, buy: s.buyp, buy_tax: btax, loan: s.loan_amt != null ? s.loan_amt : 0 }, s.debt ? { debt: s.debt } : {}, s.cash ? { cash: s.cash } : {});
    const r = await Promise.resolve(T.run({ id: 'pf', tool: 'switch_funds', args }, E)).catch(() => null);
    if (!r || !r.ok || !r.value) return null;
    const add = [s.cgt_tax == null ? '양도세는 말씀하지 않아 0원으로 뺐어요(빼기 전 금액)' : '', s.loan_amt == null ? '새 대출은 말씀하지 않아 0원으로 계산했어요' : '', s.buy_tax == null ? '취득세는 살 집 1채(1주택) 기준으로 계산했어요' : '', s.debt ? '' : '지금 집 대출은 말씀하지 않아 갚을 대출 0원으로 봤어요'].filter(Boolean);
    r.assume = (Array.isArray(r.assume) ? r.assume.filter(a => !/갚을 대출은 없다고/.test(a)) : []).concat(add);
    return { tool: 'switch_funds', args, r };
  }
  const AMT = '\\d[\\d,.]*\\s*(?:억(?:\\s*\\d[\\d,]*\\s*(?:천\\s*만?|만))?|천\\s*만|천|만)\\s*원?';
  const KNOWN = [
    [/(현금|가진\s*돈|모은\s*돈|자기\s*자금|여윳돈)\s*(?:은|는|이|가|을|를|도|만)?\s*(?:약\s*)?(\d[\d,.]*\s*(?:억(?:\s*\d[\d,]*\s*(?:천\s*만?|만))?|천\s*만|천|만)\s*원?)/, '현금'],
    [/(연봉|연\s*소득|소득|월급)\s*(?:은|는|이|가|을|를|도)?\s*(?:약\s*)?(\d[\d,.]*\s*(?:억(?:\s*\d[\d,]*\s*(?:천\s*만?|만))?|천\s*만|천|만)\s*원?)/, '소득'],
    [/(남은\s*대출|대출\s*잔액|대출)\s*(?:은|는|이|가|을|를|도)?\s*(?:약\s*)?(\d[\d,.]*\s*(?:억(?:\s*\d[\d,]*\s*(?:천\s*만?|만))?|천\s*만|천|만)\s*원?)/, '대출'],
    [/(전세)\s*(?:은|는|이|가|을|를|도)?\s*(\d[\d,.]*\s*(?:억(?:\s*\d[\d,]*\s*(?:천\s*만?|만))?|천\s*만|천|만)\s*원?)/, '전세'],
    [/(월세)\s*(?:은|는|이|가|을|를|도)?\s*(\d[\d,.]*\s*(?:억(?:\s*\d[\d,]*\s*(?:천\s*만?|만))?|천\s*만|만)?\s*원?(?:에\s*\d[\d,]*\s*(?:만\s*원?)?)?)/, '월세'],
    [/(보증금)\s*(?:은|는|이|가|을|를|도)?\s*(\d[\d,.]*\s*(?:억(?:\s*\d[\d,]*\s*(?:천\s*만?|만))?|천\s*만|천|만)\s*원?)/, '보증금'],
    [/(공실)\s*((?:\d+|한|두|세|네|다섯|여섯)\s*(?:달|개월))/, '공실']];
  /* v144 조건표용 확장(대표 12/15 — 외부 AI 가 앞 대화의 사실을 잃지 않게): got(기존 7 칸 + 집 수·무주택·임대) 외에 more(지역·출퇴근지·목적·예산 상한·매매가 미정·평형·전세 만기·대상 단지)와
     corr(정정: 앞 값→새 값 — 최신 값이 기준). knownGot 은 예전 그대로 got 만 돌려줌(되묻기 줄이기·addKnown 은 그대로) */
  const BAD_GU = /^(요구|연구|청구|추구|탐구|도구|기구|입구|출구|지구|전구|문구|질구|사구|구구)$/;
  function knownFull(t, info) {
    const users = (info && Array.isArray(info.users) && info.users.length ? info.users.map(String) : ((info && info.turns) || []).filter(x => x && x.r === 'u').map(x => String(x.t || ''))).concat([String(t || '')]);   // info.users: 대화 전체 사용자 말(화면 guide.js usersOf)
    const got = {}, more = {}, corr = [];
    users.forEach(u0 => {
      /* 정정 '현금 9억 아니고 7억이에요'·'연봉 5천 말고 6천' → 뒤 금액(12/10 실제 AI 시험: 앞 금액 9억을 기억해 정정 전 값으로 다시 계산) */
      const fromAmts = [];
      /* 한글 숫자 금액('현금일억오천'·'현금만 일억으로')을 숫자로 — 앞에서 말한 1억 5천이 정정 뒤에도 남아 계산 도구 질문에 '현금 1억5천'이 붙던 것(#367 12/21 S14123-P06 i14) */
      u0 = String(u0).replace(/(?<![기추수천백조])([일이삼사오육칠팔구])\s*억(?!울)(?:\s*([일이삼사오육칠팔구])\s*천(\s*만)?)?/g, (m, a, b, c) => { const D = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 }; return `${D[a]}억${b ? ` ${D[b]}천${c ? '만' : ''}` : ''}`; });
      const u = String(u0).replace(new RegExp(AMT + '\\s*(?:이|가)?\\s*(?:아니(?:고|라|구|구요|에요)|말고|가\\s*아니라)\\s*,?\\s*', 'g'), m0 => { const a0 = new RegExp('^' + AMT).exec(m0); if (a0) fromAmts.push(a0[0].replace(/\s+/g, ' ').trim()); return ''; });
      KNOWN.forEach(([re, k]) => {
        const m = re.exec(u); if (!m) return;
        const nv = String(m[2]).replace(/\s+/g, ' ').trim(), pv = got[k];
        const nz = x => String(x).replace(/\s|원/g, '').replace(/천만$/, '천');   // '6천'과 '6천만 원'은 같은 값(정정 아님)
        if (pv && nz(pv) !== nz(nv)) corr.push({ k, from: pv, to: nv }); else if (!pv && fromAmts.length && nz(fromAmts[0]) !== nz(nv)) corr.push({ k, from: fromAmts[0], to: nv });
        got[k] = nv;
      });
      /* 지역·출퇴근지·목적·예산 상한·매매가 미정·평형·전세 만기(최신 말이 기준) */
      const gus = []; String(u).replace(/([가-힣]{2,4}구)(?=로|에|의|를|은|는|가|도|만|쪽|부터|까지|\s|$|[.,?!])/g, (m, g) => { if (!BAD_GU.test(g)) gus.push(g); return m; });
      if (gus.length) more['지역'] = gus[gus.length - 1]; else if (/서울/.test(u) && !more['지역']) more['지역'] = '서울';   // 구 이름이 한 번 나오면 뒤의 '서울' 말이 덮지 않음
      const cm = /([가-힣]{2,4}구)\s*(?:로|까지|쪽으로)?\s*출퇴근/.exec(u); if (cm && !BAD_GU.test(cm[1])) more['출퇴근지'] = cm[1];
      if (/(실거주|직접\s*살|거주\s*목적)/.test(u)) more['목적'] = '실거주'; else if (/(갭\s*투자|투자\s*목적|투자용|임대\s*수익)/.test(u)) more['목적'] = '투자';
      const bm = new RegExp('(?:예산|상한|최대)\\s*(?:은|는|이|가)?\\s*(?:약\\s*)?(' + AMT + ')').exec(u); if (bm) more['예산 상한'] = bm[1].replace(/\s+/g, ' ').trim();
      if (/(매매가|집값|가격)\S{0,2}\s*(?:를|은|는)?\s*(?:아직\s*)?(?:정하지\s*못|모르|안\s*정했|미정)/.test(u)) more['매매가'] = '아직 미정'; else if (/(\d[\d,.]*\s*(?:억|만)[^.?!]{0,8})\s*(?:짜리|정도)?\s*(?:아파트|집)?\s*(?:을|를)?\s*(?:사|매수|알아)/.test(u) && more['매매가'] === '아직 미정') delete more['매매가'];
      const pm = /(\d{2,3})\s*(?:㎡|제곱|m2)|(\d{2})\s*평/.exec(u); if (pm) more['평형'] = pm[1] ? pm[1] + '㎡' : pm[2] + '평';
      const jm = /전세[^.?!]{0,12}(?:만기|끝나)[^.?!]{0,8}?(\d+\s*(?:개월|달|년)(?:\s*(?:뒤|후|남))?)|(?:만기|계약\s*끝)[^.?!]{0,6}?(\d+\s*(?:개월|달)\s*(?:뒤|후|남))/.exec(u); if (jm) more['전세 만기'] = (jm[1] || jm[2]).replace(/\s+/g, ' ');
      /* '5억 아파트 1주택 취득세 얼마야?'처럼 세금 예시 질문의 '1주택'은 내 집 수가 아님(무주택이라고 한 사람이 '1주택(팔 예정)'으로 계산되던 것) */
      const taxEx = /(취득세|양도세|종부세|보유세|비과세|중과)/.test(u) && !/(저는|제가|저희|우리|보유\s*중|갖고|가지고|있어요|있는데|있고)/.test(u);
      /* '송파 아파트 한 채뿐이고'·'집은 2채입니다'(12/12 sim S016·S041·S005·S100 — '한 채뿐'을 못 읽어 '우리 세대가 가진 집이 이 집 하나뿐인가요?'를 다시 물음) */
      const hh = /(한|두|세|네|\d)\s*채\s*(?:중|가|를|있|가지|보유|다|뿐|밖에|만\s*(?:있|가지|보유)|입니|이에요|예요|이고|인데|이라|에요)/.exec(u) || (taxEx ? null : /(\d)\s*주택/.exec(u))
        || (taxEx ? null : /(집(?:은|이)?\s*(?:이\s*집\s*)?하나\s*(?:뿐|밖에|있)|1세대\s*1주택)/.exec(u) ? ['', '1'] : null);   // '두 채 중'·'2주택' — '한 채는 임대 중'은 집 수가 아님
      if (hh) { const n = /\d/.test(hh[1]) ? +hh[1] : { 한: 1, 두: 2, 세: 3, 네: 4 }[hh[1]]; if (!got['집 수'] || n > parseInt(got['집 수'], 10)) got['집 수'] = n + '채'; }
      if (/(무주택|집\s*없|집이\s*없)/.test(u)) got['무주택'] = '예';
      /* 비상금·남길 돈('현금 중 5천만원은 비상금으로 남길거야' — #367 12/21 CG03 재시험 50704719411: 비상금을 빼지 않고 '7억 − 4억 = 3억 더 필요'라고 먼저 말함) */
      const em = new RegExp('(' + AMT + ')\\s*(?:은|는|을|를|정도는?)?\\s*(?:비상금|예비\\s*자금|생활비)\\S{0,3}\\s*(?:으로|로)?\\s*(?:남|빼|안\\s*쓰|두|둘|챙)').exec(u) || new RegExp('(?:비상금|예비\\s*자금)\\s*(?:은|는|으로|로)?\\s*(' + AMT + ')').exec(u);
      if (em) got['비상금'] = em[1].replace(/\s+/g, ' ').trim() + '(쓸 현금에서 뺌)';
      if (/(한\s*채|1\s*채|하나)\S{0,3}\s*(는|은)?\s*(임대|세\s*줬|세를\s*줬|세입자)/.test(u) || /임대\s*중/.test(u)) got['임대'] = /(한\s*채|1\s*채|하나)/.test(u) ? '1채 임대 중' : '임대 중';
    });
    const G = GC(), sw = SR();
    if (G && sw) {
      const sale = sw.inputs(users, G);
      if (sale.sale) more['매도 예정가'] = G.won(sale.sale);
    }
    const cx = info && info.ctxCard; if (cx && cx.apt) more['대상 단지'] = String(cx.apt) + (cx.w ? ' ' + cx.w : '');
    return { got, more, corr };
  }
  function knownGot(t, info) { return knownFull(t, info).got; }
  /** 이번 말이 주택이 아닌 부동산(상가·건물·오피스텔·토지) 이야기인가 — '무주택'의 '주택'은 빼고 봄 */
  function nonRes(t) { const x = String(t || '').replace(/무주택\S*/g, ''); return /(상가|건물|빌딩|근생|근린생활|오피스텔|공장|창고|사무실|지식산업센터|토지|땅|임야|농지|나대지)/.test(x) && !/(아파트|빌라|다세대|연립|단독|다가구|주택|분양권|입주권)/.test(x); }
  function knownOf(t, info) {
    const got = knownGot(t, info);
    const ks = Object.keys(got);
    return ks.length ? ks.map(k => `${k} ${got[k]}`).join(' · ').slice(0, 200) + ' (사용자가 이미 말함 — 다시 묻지 않기)' : '';
  }
  /** 계산 도구(calc_card·consult_topic)의 짧은 질문에 이미 말한 조건을 붙임 — 계산기가 소득·현금을 다시 묻지 않게(20~30턴 시험 12/10 '되물음 반복(소득)' 32건) */
  function addKnown(q, t, info) {
    /* 식만 있는 계산(‘1억 5천만 원 + 1억 500만 원’)은 그대로 — 아는 값을 덧붙이면 식이 아니게 돼 계산 카드가 nomatch(새 질문 시험 48982337722 calc_card nomatch 87건) */
    if (/[-+×*÷/−–]/.test(String(q || '')) && String(q || '').replace(/[\d,.\s%()+\-×*÷/−–=?xX]|억|천|백|만|원/g, '').length <= 2) return String(q || '');
    const got = knownGot(t, info), s = String(q || ''), add = [];
    if (got['현금'] && !/(현금|가진\s*돈|모은\s*돈|자기\s*자금|여윳돈)/.test(s)) add.push('현금 ' + got['현금']);
    if (got['소득'] && !/(연봉|소득|월급)/.test(s)) add.push('연봉 ' + got['소득']);
    if (got['비상금'] && !/(비상금|예비\s*자금)/.test(s) && /(현금|부족|모자|필요|대출|살\s*수|예산|자금)/.test(s + ' ' + t)) add.push('비상금 ' + got['비상금']);
    if (got['대출'] && !/대출\s*(잔액|\d)/.test(s) && /(남은\s*대출|대출\s*잔액)/.test(((info && info.turns) || []).map(x => x && x.t).join(' '))) add.push('남은 대출 ' + got['대출']);
    if (got['무주택'] && !/(무주택|주택|채)/.test(s)) add.push('무주택');
    else if (got['집 수'] && !/(\d\s*주택|채|무주택)/.test(s)) add.push(got['집 수'].replace('채', '주택'));
    return add.length ? (s + ' ' + add.join(' ')).slice(0, 200) : s;
  }
  /* ---------- v20 먼저 보여 주기(대표 12/10 18:55 '서버에서 한번 오가는데만 4.7초면 누가 답을 기다리고 있겠어?' — 화면 쪽만, 비용 0원) ----------
     preCard: 미리 계산(preTools — 규칙 상담 모듈이 확실히 알아들은 질문, 이 기기에서 수 ms) 결과 중 숫자 줄이 있는 첫 카드 → 화면 카드(hy card) 모양.
       실제 AI 답을 기다리는 동안 이 카드를 먼저 보여 주고(info.onPre), AI 문장은 카드 아래에 이어 붙여요. 숫자는 모두 규칙 도구 결과 그대로(지어낸 숫자 없음).
       AI 가 실패·시간 초과면 이 카드와 카드의 화면 링크로 마무리(guide.js) — 오류 문구 없음 */
  const PRE_TAG = { consult_topic: '먼저 계산한 것', calc_card: '먼저 계산한 것', market_lookup: '먼저 찾은 시세', presale_notice: '먼저 찾은 청약 공고', news_rates: '먼저 찾은 소식', rule_info: '먼저 찾은 안내' };
  function preCard(pre) {
    for (const x of pre || []) {
      const v = x && x.r && x.r.ok && x.r.value; if (!v || !v.head) continue;
      const nums = (Array.isArray(v.nums) ? v.nums : []).filter(n => n && n.k && n.v).slice(0, 6);
      if (!nums.length) continue;   // 확실한 숫자 카드만(숫자 줄이 없는 안내·되묻기는 AI 답을 기다림)
      const c = { kind: 'card', tag: PRE_TAG[x.tool] || '먼저 계산한 것', head: String(v.head).slice(0, 160), nums: nums.map(n => ({ k: String(n.k), v: String(n.v), s: n.s ? String(n.s) : '' })),
        asOf: x.r.asOf ? [String(x.r.asOf)] : [], src: (x.r.src || []).filter(s => s && s.t).slice(0, 2), pre: x.tool };
      if (Array.isArray(v.links) && v.links.length) c.links = v.links.slice(0, 3);
      if (v.next) c.next = String(v.next).slice(0, 200);
      return c;
    }
    return null;
  }
  /* ---------- v144 조건표(대표 12/15 — 외부 AI 가 앞 대화를 잃거나 앞 숫자를 이유 없이 뒤집지 않게) ----------
     매 요청에 붙이는 ≤1200자 표: ① 사용자가 말한 사실(knownFull — 최신 값 기준) ② 바뀐 값(정정 전→후) ③ 비서가 앞 답에서 이미 말한 숫자와 근거(가정).
     ③은 도구 결과에서 구조로 저장한 hy.nums({what, value, basis})가 있으면 그것을, 없으면 앞 답 글에서 '한도·상한·월 상환…' 줄의 금액만 뽑아요(낱말 규칙으로 길을 고르는 것이 아니라 기억 메모). */
  const GIVEN_LABEL = /((?:[가-힣]{1,6}\s)?(?:한도|가능|상한|예산|월\s*상환|상환액|부족|필요|취득세|중개보수|이자|원금|DSR|LTV))/;
  function givenFrom(results) {
    const T = TL(), won = (T && T.won) || (x => String(x)), out = [], cut = (x, n) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, n);
    (results || []).forEach(x => {
      if (!x || !x.r || !x.r.ok || !x.r.value || typeof x.r.value !== 'object') return;
      const v = x.r.value, a = x.args || {}, as = [].concat(x.r.assume || []).filter(Boolean).map(z => cut(z, 40));   // 가정이 글 한 줄인 도구(다가구 수익률)도 — 12/27 운영 '광주 북구 다가구 월세'가 여기서 멈춰 'AI 연결이 원활하지 않아'로 끝나던 것
      if (x.tool === 'loan_limit' && v.max != null) out.push({ what: '대출 한도', value: won(v.max), basis: cut(`집값 ${won(a.price)} 가정 · LTV ${Math.round((v.ltv || 0) * 100)}%${a.income ? ' · 연소득 ' + won(a.income) : ' · 소득 심사 전'} · 금리 ${v.rate}% · ${v.term}년`, 90) });
      else if (x.tool === 'afford') {
        const gn = String(v.groupName || '').split('(')[0], tail = `금리 ${v.rate}%(스트레스 +${v.stress}%p) · ${v.term}년 · ${gn}`;
        if (v.dsrPrincipal != null) out.push({ what: '소득(DSR) 기준 대출 원금 한도', value: won(v.dsrPrincipal), basis: cut(`연소득 ${won(a.income)}${a.debt_pay ? ' · 기존 대출 월 ' + won(a.debt_pay) : ' · 기존 대출 없음 가정'} · ${tail}`, 100) });
        if (v.ceiling != null) out.push({ what: '살 수 있는 집값 상한', value: won(v.ceiling), basis: cut(`현금 ${won(a.cash)} · 담보 비율 ${Math.round((v.ltv || 0) * 100)}% · 대출 ${won((v.at || {}).loan)} · 취득세·중개보수·기타 포함 · ${gn}`, 100) });
        if (v.fromPay) out.push({ what: '월 상환액으로 빌릴 원금', value: won(v.fromPay.principal), basis: cut(`매달 ${won(v.fromPay.pay)} · 금리 ${v.rate}% · ${v.term}년(DSR 심사 기준 ${won(v.fromPay.principalStress)})`, 100) });
      } else if (Array.isArray(v.nums)) v.nums.filter(n => n && n.k && n.v).slice(0, 3).forEach(n => out.push({ what: cut(n.k, 24), value: cut(n.v, 30), basis: cut([v.head, n.s, as[0]].filter(Boolean).join(' · '), 90) }));
    });
    return out.slice(0, 5);
  }
  function givenFromText(tx) {
    const out = [], re = new RegExp(AMT, 'g');
    String(tx || '').replace(/\*\*/g, '').split(/(?<=[.!?요다])\s+|\n+/).forEach(sn => {
      const lab = GIVEN_LABEL.exec(sn), am = sn.match(re); if (!lab || !am || out.length >= 3) return;
      out.push({ what: lab[1].replace(/\s+/g, ' '), value: am[0].replace(/\s+/g, ' ').trim(), basis: sn.replace(/\s+/g, ' ').trim().slice(0, 80) });
    });
    return out;
  }
  const BOT_FULL_MIN = 14;
  function ctabOf(t, info, E) {
    const K = knownFull(t, info), P = o => Object.keys(o).map(k => `${k} ${o[k]}`);
    const DS = DSC(), sc = DS ? scopeOf(t, info, E) : null, scl = DS && sc ? DS.line(sc) : '';   // calc #385 대화 조건(종류·거래·지역 구분·금액 역할·확인 필요)
    const facts = P(K.got).concat(P(K.more)).join(' · ');
    const ch = K.corr.slice(-4).map(c => `${c.k} ${c.from}→${c.to}(지금은 ${c.to})`).join(' · ');
    const bots = (info && Array.isArray(info.bots) && info.bots.length ? info.bots : ((info && info.turns) || []).filter(x => x && x.r === 'b' && x.k !== 'card').map(x => ({ t: x.t }))).slice(-8);
    const lines = [];
    bots.forEach((b, i) => { const g = Array.isArray(b.nums) && b.nums.length ? b.nums : String((b && b.t) || '').length >= BOT_FULL_MIN ? givenFromText(b.t) : []; g.forEach(n => lines.push(`${b.u != null ? '(' + b.u + '번째 답) ' : ''}${n.what} ${n.value}${n.basis ? ' (근거: ' + String(n.basis).slice(0, 130) + ')' : ''}`)); });
    const head = ['<조건표 — 사용자가 말한 사실·정정·비서가 앞 답에서 이미 말한 숫자>'];
    if (facts) head.push('말한 사실: ' + facts);
    if (ch) head.push('바뀐 값: ' + ch);
    if (scl) head.push(scl);
    if (!facts && !ch && !scl && !lines.length) return '';
    let txt = head.join('\n'); const keep = [];
    for (let i = lines.length - 1; i >= 0; i--) { if ((txt + '\n앞 답 숫자:\n' + keep.concat(lines[i]).join('\n')).length > 1200) break; keep.unshift(lines[i]); }   // 넘치면 오래된 것부터 버림
    if (keep.length) txt += '\n앞 답 숫자:\n' + keep.join('\n');
    return txt.slice(0, 1200);
  }
  // #367 MX038 사용자 발화만 추적. 보증금 정정 때에도 주택 전용 검색으로 상가를 대체하지 않는다.
  function shopRequest(t, info) {
    const turns = (info.turns || []).filter(x => x && x.r === 'u').slice(-4).map(x => x.t).concat(t);
    for (let i = turns.length - 1; i >= 0; i--) {
      const v = String(turns[i] || '').replace(/무주택|주택수/g, '');
      if (/다른 질문|새 질문|초기화/.test(v)) return false;
      const target = v.replace(/(?:아파트|오피스텔|다가구|다세대|빌라|연립|원룸|주택|상가|점포|근린생활시설|근생|사무실)\s*(?:근처|옆|주변|인근|말고|제외|가까|없는|아닌)/g, '');
      if (/아파트|오피스텔|다가구|다세대|빌라|연립|원룸|주택/.test(target)) return false;
      if (/상가|점포|근린생활시설|근생|사무실/.test(target)) return true;
      if (/상가\s*(?:말고|제외|아닌)/.test(v)) return false;
    }
    return false;
  }
  /* 대표 12/21 22:53 '외부 AI 가 직접 이해하고 집예보 수치만 넣는다' (나)단계: 시세 조회(단지·지역 매매·전월세)는 낱말 규칙이 미리 계산해 카드로 먼저 붙이지 않고
     AI 가 질문을 이해한 뒤 market_lookup·danji_find·recent_trades 도구를 직접 부름(필지 parcel_info 는 (가)단계에서 이미). AI 장애 때 길잡이 경로는 그대로 */
  const AI_SELF = { market_lookup: 1 };
  /** 주제 바뀜: 이번 말이 스스로 선 질문(25자 이상)이고, 주제(청약·세금·임차·대출·매매 시세)가 앞 두 사용자 말과 하나도 겹치지 않으며, 앞 대상을 가리키는 말('그 집·아까')이 없을 때 */
  const TOPIC = { cy: /(청약|분양|특공|특별\s*공급|가점|당첨|커트라인)/, tax: /(취득세|양도세|양도소득세|종부세|종합부동산세|재산세|증여세|상속세|세금)/, lease: /(전세|월세|보증금|임대료|세입자|임차)/, loan: /(대출|LTV|DSR|이자|금리)/i, buy: /(시세|실거래|매매|사면|살까|매수|팔면|매도)/ };
  const topicsOf = x => Object.keys(TOPIC).filter(k => TOPIC[k].test(String(x || '')));
  function topicSwitch(t, info) {
    const q = String(t || '').trim(); if (/(그\s*(집|호실|단지|건물|땅|곳|거|오피스텔|아파트|상가)|이\s*(집|호실|단지|건물)|앞에서|아까|방금|위에서|말한|말씀한)/.test(q)) return false;
    /* 짧은 말(25자 미만)은 새 주제임을 스스로 밝힐 때만 — '이제·이번에는·다른·새로·주제' 같은 말이나 자기 지역(시·도·시·군·구)을 말함. '세금은?'처럼 짧은 이어 묻기는 앞 조건 유지(독립 검증 12/24: '이제 대전 청약 알려줘'·'서울 아파트 청약은?'·'이번에는 청약 가점 계산해줘') */
    if (q.length < 25 && !/(이제|이번에는|이번엔|이번에|다른\s*(거|것|얘기|질문)|새로|주제|그건\s*그렇고|별개로)/.test(q) && !/(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|[가-힣]{1,5}(?:특별시|광역시|시|군|구)(?=\s|$|[^가-힣]|에|의|은|는|쪽))/.test(q)) return false;
    const cur = topicsOf(q); if (!cur.length) return false;
    const us = (info && Array.isArray(info.users) && info.users.length ? info.users.map(String) : ((info && info.turns) || []).filter(x => x && x.r === 'u').map(x => String(x.t || ''))).filter(x => x.trim() !== q).slice(-2);
    if (!us.length) return false;
    const prev = new Set([].concat(...us.map(topicsOf))); if (!prev.size) return false;
    return cur.every(k => !prev.has(k));
  }
  /* 후보 목록(v2 CANDS 와 같은 일 — 12/26 운영 20턴 시험 v1: '그 중에 전세가율 낮은 곳은?' → '비교할 수 없어요' · '거기 최근 실거래' → '대림 이름만으로 특정 못 함'):
     이 화면(E) 안에서만 최근 단지 찾기(budget_search) 후보의 이름·동·코드·전용·매매·전세가율(jr_pct)을 담아 다음 턴 조건표에 넣고, 후보 이름으로 부르는 단지 도구에 동·면적을 채움 */
  const CANDW = typeof WeakMap === 'function' ? new WeakMap() : null;
  const candsOf = E => { if (!CANDW || !E || typeof E !== 'object') return null; let m = CANDW.get(E); if (!m) { m = new Map(); CANDW.set(E, m); } return m; };
  function candPutV1(E, results) {
    const C = candsOf(E); if (!C) return;
    (results || []).forEach(x => { if (!x || x.tool !== 'budget_search' || !x.r || !x.r.value || !Array.isArray(x.r.value.items)) return;
      x.r.value.items.forEach(it => { if (!it || typeof it.apt !== 'string' || !(+it.price > 0)) return; const k = it.apt.trim(), prev = C.get(k);
        C.set(k, { apt: k, dong: it.dong || '', code: it.code || '', price: +it.price, area: +it.area || undefined, jr_pct: it.jr_pct != null ? +it.jr_pct : undefined, jeonse_med: it.jeonse_med != null ? +it.jeonse_med : undefined, n6: it.trades6 != null ? +it.trades6 : undefined, dup: !!(prev && (prev.dong !== (it.dong || '') || prev.code !== (it.code || ''))) }); }); });
    while (C.size > 30) C.delete(C.keys().next().value);
  }
  function candLineV1(E) {
    const C = candsOf(E); if (!C || !C.size) return '';
    const a = [...C.values()].filter(c => !c.dup).slice(-10); if (!a.length) return '';
    const j = a.filter(c => c.jr_pct > 0).sort((x, y) => x.jr_pct - y.jr_pct); const nv = a.filter(c => c.n6 > 0).sort((x, y) => y.n6 - x.n6);
    return ('<이 대화의 후보(도구 값 — 이어 묻기는 이 이름·동·면적으로)>\n' + a.map(c => `${c.apt}(${c.dong}${c.area ? ' · 전용 ' + c.area + '㎡' : ''} · 매매 ${c.price}만${c.jr_pct ? ' · 전세가율 ' + c.jr_pct + '%' : ''}${c.n6 ? ' · 6개월 ' + c.n6 + '건' : ''})`).join(' / ')
      + (j.length >= 2 ? `\n후보 전세가율 낮은 순(표와 같은 값 — 순위·값은 이대로): ${j.map(c => `${c.apt} ${c.jr_pct}%`).join(' < ')}` : '')
      + (nv.length >= 2 ? `\n후보 최근 6개월 거래 많은 순(표와 같은 값): ${nv.map(c => `${c.apt} ${c.n6}건`).join(' > ')}` : '')).slice(0, 1100);   // 12/26 운영 24턴 시험 '그 중에 거래 많은 곳은?' → '단지 순위는 확인 못 했어요'
  }
  async function chatAnswer(gw, E, t, info0, hst) {
    /* 주제가 바뀐 새 질문이면 앞 대화의 사실·조건표(월세 150·토지 임차)를 이번 질문에 끌고 오지 않음(운영 12/23 ChatGPT 재현: 집합건물·월세 대화 뒤 청약 질문에 '분당구에서 토지를 월세 150만 원에 임차하려는 상황이라면…') — AI 는 대화 흐름(turns)을 그대로 봄 */
    const sw = topicSwitch(t, info0), info = sw ? Object.assign({}, info0, { users: [], turns: [], bots: [], ctxCard: null }) : info0;
    const shopOnly = shopRequest(t, info);
    const T = TL(), card = (info.turns || []).filter(x => x && x.k === 'card').map(x => String(x.t || ''));
    const texts = [t].concat((info.turns || []).filter(x => x && x.r === 'u').map(x => String(x.t || ''))).concat(Array.isArray(info.users) ? info.users.map(String).slice(-40) : []).concat(card), prior = [];   // 대화 전체 사용자 말도 근거(최근 6줄 밖 연봉·현금 — 도구 인자에서 빠지지 않게)
    const used = [];   // 이번 답에 부른 도구와 사용자가 말한 인자(조건 직접 입력해서 찾기)
    const CF = info.ctxCard || null;   // 이번 말이 가리키는 소식 카드 사실(asst-card pick) — 같은 이름 단지 여럿이면 그 카드 단지로
    const p0 = Date.now(), pre = info.noPre ? [] : (await preTools(t, info, E).catch(() => [])).filter(p => (!shopOnly || p.tool !== 'budget_search') && !AI_SELF[p.tool]), preMs = Date.now() - p0;   // v18 미리 계산(0원) · AI_SELF: AI 가 직접 부르는 조회(규칙 카드 먼저 붙이지 않음)
    /* calc #385 배포차단(12/19 실제 AI 시험 MX029·MX032): 대화 전체로 확정한 거래 범위 — 상가·건물·토지·오피스텔 매수나 전세·월세 보증금(임차)이면
       주택 매매 전용 도구(loan_limit·afford·계산기 카드의 주택 대출 시나리오)를 부르지 않고 확인 방법·조건부 안내로. 주택 매수면 지역 구분·금액 역할을 대화 기준으로 바로잡음 */
    const DS = DSC(), scope = DS ? scopeOf(t, info, E) : null, blk = DS && scope ? DS.blockOf(scope) : '';
    pre.forEach(p => prior.push({ tool: p.tool, r: p.r }));
    if (typeof info.onPre === 'function') { const pc = preCard(pre); if (pc) try { info.onPre(pc); } catch (e) { /* 화면 쪽 실패는 답에 영향 없음 */ } }   // v20 먼저 보여 주기
    const r = await gw.chat({ text: t, turns: info0.turns || [], pending: null, tools: T.NAMES, today: E.today, hq: info.hq || '', known: info.parcelQ ? '' : knownOf(t, info), ctab: info.parcelQ ? '' : [ctabOf(t, info, E), candLineV1(E)].filter(Boolean).join('\n').slice(0, 2000), pre, preMs }, async (name, args) => {
      /* 후보 이름으로 부르는 단지 도구: 동·면적을 후보 값으로(이번 말에 면적·지역을 말하지 않았을 때) */
      { const C = candsOf(E), nm = args && (typeof args.name === 'string' ? args.name : args.danji && typeof args.danji.apt === 'string' ? args.danji.apt : ''), c0 = C && nm ? C.get(String(nm).trim()) : null;
        if (c0 && !c0.dup) { args = Object.assign({}, args); if (name === 'danji_find' && !args.region && c0.dong) args.region = c0.dong; if (name === 'recent_trades' && args.area == null && c0.area > 0 && !/(\d+\s*(㎡|m2|제곱|평)|평형)/.test(t)) args.area = Math.round(c0.area); } }   // parcelQ: 새 주소 질문 — 앞 대화의 금액 조건표는 보내지 않음(대화는 보냄)
      if (shopOnly && name === 'budget_search') return { ok: false, why: 'non_housing_search', need: ['상업용 조건을 유지하세요. 주택 검색 결과로 대체하지 말고 상업용 자료의 확인 범위와 추가 확인 방법을 안내하세요.'] };
      if (blk && DS.HOUSE_BUY_TOOLS[name]) { const gd = Object.assign({ tool: name }, DS.guide(scope, name)); prior.push({ tool: name, r: gd }); return gd; }   // calc #385: 한도 숫자 없이 안내
      /* calc #385(ChatGPT 12/20 06:33 MX029#2): 막힌 대화(상가·임차)라도 '금리가 오르면 이자가 얼마나 늘어요'는 부동산 종류와 무관한 단순 이자 계산 — 한도 안내로 바꾸지 않고 규칙 안내(rule_info rate_rise)로 */
      if (blk && (name === 'calc_card' || name === 'consult_topic' || name === 'rule_info')) { const G0 = GC(), q0 = String((args && args.q) || t);
        if (G0 && G0.rateRiseQ && (G0.rateRiseQ(q0) || G0.rateRiseQ(t))) { const ctxU = ((scope && scope.texts) || []).slice(-3).join(' '); const rr = await T.run({ id: 'c', tool: 'rule_info', args: { q: (G0.moneys(q0).length ? q0 : (ctxU + ' ' + q0)).slice(-300) } }, E);
          if (rr && rr.ok && rr.value && /이자가 한 달/.test(String(rr.value.head || ''))) { prior.push({ tool: 'rule_info', r: rr }); return rr; } } }
      /* '○○동 123 상가 시세'(지번 + 상가)는 필지 정보(parcel_info)의 건물 추정값이 아니라 그 구분상가 건물의 실거래(comm_price bldg — 지도 건물 카드와 같은 comm-bldg 계산)
         (12/27 운영 재시험: '강남구 수서동 724 상가 시세'에 parcel_info 로 '추정 약 7,502억 원'이라고 답하던 것) — 그 지번 구분상가 거래가 없으면 원래대로 */
      /* price_check 상가·빌라·오피스텔: 사용자가 지번을 말했는데 AI 가 name(지번)을 빼고 부르면 동 전체와 비교됨(12/26 '해운대 좌동 1467-2 상가 30㎡ 5억' → 좌동 12건 ㎡당 234만, 화면은 그 건물 호실 696건 ㎡당 612만) — 사용자 글의 지번을 넣음 */
      if (name === 'price_check' && args && /^(comm|villa|offi)$/.test(String(args.kind || '')) && !args.name) {
        const LT = root.JDJ_XLOT || (typeof require === 'function' ? (() => { try { return require('./asst-lot.js'); } catch (e) { return null; } })() : null), L0 = LT && LT.lotInText ? texts.map(x => LT.lotInText(String(x || ''))).find(Boolean) : null;
        if (L0) args = Object.assign({}, args, { dong: args.dong || L0.dong, name: (L0.san ? '산 ' : '') + L0.main + (L0.sub ? '-' + L0.sub : '') }); }
      /* '○○동 123 상가 30㎡ 5억 적당해?'처럼 상가 매물 값이 적당한지 묻는 말은 종류와 상관없이 매물 가격 확인(price_check — 매물 가격 확인 화면과 같은 계산, 그 건물 호실 거래와 비교)으로
         (12/26 통계 점검 '해운대 좌동 1467-2 상가 30㎡ 5억 적당해?'가 comm_price 구 전체 ㎡당 488만 원과 비교하던 것 — 화면은 그 건물 호실 696건 ㎡당 612만 원). 상가 시세만 묻는 말은 그대로 */
      /* 지번 없이 '역삼동 30평 사무실 매매 오억이면 적당해?'도 같음 — AI 가 상권 시세(comm_market)·계산 카드(calc_card)로 답하던 것(12/26 연속 대화) */
      if ((name === 'parcel_info' || name === 'comm_price' || name === 'nonres_rank' || name === 'lot_lookup' || name === 'comm_market' || (name === 'calc_card' && !/(취득세|양도세|세금|대출|이자|수익률|월세\s*수익)/.test(t))) && T.TOOLS.price_check && JUDGE_Q.test(t) && /(상가|사무실|점포|구분\s*상가)/.test(t)) {
        const G0 = E.G || GC(), ms = G0 && G0.moneys ? G0.moneys(t) : [], ex0 = G0 && G0.extract ? G0.extract(t, { sgg: E.sggList || [], sido: E.sidoList || [] }) : null;
        const LT = root.JDJ_XLOT || (typeof require === 'function' ? (() => { try { return require('./asst-lot.js'); } catch (e) { return null; } })() : null), L0 = LT && LT.lotInText ? LT.lotInText(t) : null;
        const am = /(\d+(?:\.\d+)?)\s*(?:㎡|m2|제곱)/i.exec(t), ap = !am && /(\d+(?:\.\d+)?)\s*평(?!형)/.exec(t), area = am ? +am[1] : ap ? Math.round(+ap[1] * 3.3058 * 10) / 10 : undefined;
        let rgn = ex0 && ex0.region && ex0.region.code ? ex0.region : null;
        if (!rgn && !L0 && ms.length) {   // 지역 없이 동만('역삼동') — 법정동 사전에서 그 동이 한 구에만 있으면 그 구(AI 가 넣은 지역이 있으면 그 구 안에서)
          const dm = /([가-힣]{1,6}[0-9]?동)(?=\s|$|에|의)/.exec(t), B = dm ? root.JDJ_BJD || (E.bjd ? await Promise.resolve(E.bjd()).catch(() => null) : null) || (typeof require === 'function' ? (() => { try { return require('./bjd.json'); } catch (e) { return null; } })() : null) : null;
          const ent = B && B.d ? (Array.isArray(B.d) ? B.d : Object.entries(B.d)) : [], ar = String((args && args.region) || '').replace(/\s+/g, '');
          let gs = dm ? (E.sggList || []).filter(g => ((ent.find(x => String(x[0]) === String(g.code)) || [])[1] || []).some(d => String(d) === dm[1])) : [];
          if (gs.length > 1 && ar) gs = gs.filter(g => String(g.name || '').replace(/\s+/g, '').indexOf(ar.replace(/(특별시|광역시|시|도)$/, '')) >= 0 || ar.indexOf(String(g.name || '').replace(/\s+/g, '')) >= 0);
          if (gs.length === 1) rgn = { code: gs[0].code, name: gs[0].name }; }
        if (ms.length && rgn) {
          const pa = { kind: 'comm', code: rgn.code, region: rgn.name, price: ms[ms.length - 1].v };
          if (L0) { pa.dong = L0.dong; pa.name = (L0.san ? '산 ' : '') + L0.main + (L0.sub ? '-' + L0.sub : ''); } else if (args && args.dong) pa.dong = args.dong;
          else { const dm = /([가-힣]{1,6}[0-9]?(?:동|가|읍|면))(?=\s|$|에|의)/.exec(t); if (dm && !/(구|시|군)$/.test(dm[1])) pa.dong = dm[1]; }
          if (area) pa.area = area;
          const pr = await T.run({ id: 'c', tool: 'price_check', args: pa }, E).catch(() => null);
          if (pr && pr.ok) { prior.push({ tool: 'price_check', r: pr }); used.push({ tool: 'price_check', args: { region: pa.region, dong: pa.dong, price: pa.price } }); return pr; } } }
      if (name === 'parcel_info' && /(상가|사무실|점포|구분\s*상가)/.test(t) && !/(공시|지목|용도\s*지역|건폐|용적|토지\s*이용|규제)/.test(t)) {
        const LT = root.JDJ_XLOT || (typeof require === 'function' ? (() => { try { return require('./asst-lot.js'); } catch (e) { return null; } })() : null), L0 = LT && LT.lotInText ? LT.lotInText(t) : null;
        if (L0 && T.TOOLS.comm_price) { const G0 = E.G || GC(), ex0 = G0 && G0.extract ? G0.extract(t, { sgg: E.sggList || [], sido: E.sidoList || [] }) : null;
          if (ex0 && ex0.region && ex0.region.code) { const cr = await T.run({ id: 'c', tool: 'comm_price', args: { code: ex0.region.code, region: ex0.region.name, dong: L0.dong, bldg: (L0.san ? '산 ' : '') + L0.main + (L0.sub ? '-' + L0.sub : '') } }, E).catch(() => null);
            if (cr && cr.ok && cr.value && /구분상가/.test(String(cr.value.head || ''))) { prior.push({ tool: 'comm_price', r: cr }); used.push({ tool: 'comm_price', args: { region: ex0.region.name, dong: L0.dong } }); return cr; } } } }
      if (name === 'parcel_info') { const APc = APC(), pp = APc && (APc.want(t) || APc.parse(t)); if (pp) args = Object.assign({}, args, { addr: pp.addr }); }
      /* 지번·건물 이름으로 건물 찾기(lot_lookup — v2 와 같은 방식, 대표 12/27 '구분상가 시세를 건물 이름이나 지번으로'): 서버가 AI 에 보내기 전 번지를 가리므로 지번은 이 기기에서 사용자가 쓴 원래 글에서(이번 말 → 대화 앞 말) */
      if (name === 'lot_lookup') { const LT = root.JDJ_XLOT || (typeof require === 'function' ? (() => { try { return require('./asst-lot.js'); } catch (e) { return null; } })() : null);
        const L = LT && LT.lotInText ? texts.map(x => LT.lotInText(String(x || ''))).find(Boolean) : null; args = Object.assign({}, args);
        if (L) { args.jibun = (L.san ? '산 ' : '') + L.main + (L.sub ? '-' + L.sub : ''); if (!args.dong) args.dong = L.dong; } else if (!/\d/.test(String(args.jibun || ''))) delete args.jibun; }   // AI 에는 가린 주소 — 조회는 이 기기에서 사용자가 쓴 원래 주소로
      try { if (root.JDJ_ASTAGE) root.JDJ_ASTAGE(STAGE[name] || '자료 확인 중'); } catch (e) {}
      const utexts = card.length ? texts.slice(0, texts.length - card.length) : texts;   // 사용자 말만(소식 카드 글 제외)
      /* 땅·상가·건물 양도세인데 판 값을 모르고 AI 가 규칙 안내(rule_info)만 부르면 매도가별 계산 표로(메인 12/26 — #675 상가 방식, '양평 토지 5년 보유하면 양도세는? 2억에 샀어') */
      if (name === 'rule_info' && T.TOOLS.transfer_tax && /(양도세|양도소득세)/.test(t + ' ' + String(args && args.q || ''))) {
        const ut4 = utexts.slice(0, 4).join(' '), G0 = E.G || GC(), kd = /(농지|밭|논)/.test(ut4) ? 'farmland' : /(땅|토지|대지|임야)/.test(ut4) ? 'land' : /(상가|점포|사무실)/.test(ut4) ? 'comm' : /(건물|빌딩)/.test(ut4) ? 'building' : '';
        const am = G0 && G0.moneys ? utexts.slice(0, 4).map(x => { const ms = G0.moneys(G0.spokenFix ? G0.spokenFix(String(x)).text : String(x)); const k = ms.find(m => /(에\s*샀|에\s*산|에\s*사|취득|매입|주고\s*샀)/.test(String(x).slice(m.i, m.i + m.s.length + 10))); return k ? k.v : null; }).find(v => v > 0) : null;
        const hy = (() => { const s0 = G0 && G0.spokenFix ? G0.spokenFix(ut4).text : ut4, m = /(\d+|[일이삼사오육칠팔구십]+)\s*년\s*(?:동안|간|째)?\s*(보유|가지고|갖고|들고|됐|되었|지났)/.exec(s0); if (!m) return 0; const n = /^\d+$/.test(m[1]) ? +m[1] : ({ 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9, 십: 10 })[m[1]] || 0; return n; })();
        const saidSale = /(에\s*팔|팔면|매도가|양도가|파는\s*값)/.test(ut4) && G0 && G0.moneys && utexts.slice(0, 4).some(x => G0.moneys(String(x)).some(m => /(에\s*팔|팔면|매도|양도가)/.test(String(x).slice(m.i, m.i + m.s.length + 8))));
        if (kd && am > 0 && hy > 0 && !saidSale) {
          const a2 = { kind: kd, acqp: am, hold_months: hy * 12, hh: 1, exp_unknown: 'y' }, cases = [];
          for (const m of [1.2, 1.5, 2]) { const sp = Math.round(am * m); let x = null, y = null; try { x = await T.run({ id: 'sc', tool: 'transfer_tax', args: Object.assign({}, a2, { salep: sp }) }, E); } catch (e) { x = null; }
            if (/^(land|farmland)$/.test(kd)) { try { y = await T.run({ id: 'sc', tool: 'transfer_tax', args: Object.assign({}, a2, { salep: sp, nonbiz: 'y' }) }, E); } catch (e) { y = null; } }   // 비사업용 토지(+10%p)도 함께 — 사용자가 놓치기 쉬움(메인 12/26)
            if (x && x.ok && x.value) cases.push({ salep: sp, times: m, gain: x.value.gain, tax: x.value.total != null ? x.value.total : x.value.tax, taxNb: y && y.ok && y.value ? (y.value.total != null ? y.value.total : y.value.tax) : undefined, est: x.value.exp_est || null, ...(await noExpOf(x, y, T, E, Object.assign({}, a2, { salep: sp }))), ltd: x.value.ltdRate }); }
          if (cases.length) { const sc = { ok: false, why: 'ask_user', need: ['salep'], value: { cases, kind: kd, acqp: am, hold_years: hy, exp_note: expNoteOf(cases), cond_note: `계산 기준: 장기보유특별공제 ${hy >= 3 ? Math.min(hy, 15) * 2 + '%(보유 ' + hy + '년, 연 2%)' : '없음(3년 미만)'} · 기본공제 250만 원 · 지방소득세(양도세의 10%) 포함 — 소득세법 제95조·제103조·제104조`, watch_note: /^(land|farmland)$/.test(kd) ? '놓치기 쉬운 조건: 직접 농사짓거나 사업에 쓴 기간이 기준에 못 미치면 비사업용 토지라 세율이 10%p 높아요(오른쪽 칸). 8년 이상 직접 경작한 농지는 양도세 감면(연 1억 원 한도)이 있을 수 있어요.' : '', msg: '첫 설명에 exp_note(필요경비 추정 금액과, 빼지 않았을 때 세금)를 한 문장으로 꼭 밝히세요. 팔 값을 모르니 매도가별 계산(cases — 산 값의 1.2배·1.5배·2배)을 표로 먼저 보여 주고 한 값으로 결론 내지 말고, 얼마에 팔 예정인지 물어보세요. 비사업용 토지면 세율이 10%p 높아요.' },
              basis: cases.map(x => `${won(x.salep)}에 팔면 양도세 등 ${won(x.tax)}`), ask: { key: 'salep', t: '얼마에 팔 예정이세요?', why: '이걸 여쭤보는 이유: 판 값에 따라 차익과 세율 구간이 달라져요' } };
            prior.push({ tool: 'transfer_tax', r: sc }); used.push({ tool: 'transfer_tax', args: { acqp: am, kind: kd } }); return sc; } } }
      /* 땅 질문에 다가구 수익률 표(region_lease kind house)를 붙이지 않음 · 평당↔㎡당 단위 바꾸기는 계산 카드 없이 값만(12/26 연속 대화: '고성 땅 평당 30만 원이면 싸?'에 '3.3㎡ = 약 1평' 카드와 다가구 표가 붙던 것) */
      { const ut3 = utexts.slice(0, 3).join(' ');
        if (name === 'region_lease' && args && String(args.kind) === 'house' && /(땅|토지|대지|임야|농지|밭|논|지목)/.test(ut3) && !/(다가구|단독|주택|원룸|월세|전세|건물)/.test(ut3)) { const o = { ok: false, why: 'wrong_kind', value: { msg: '땅(토지) 질문이에요 — 다가구 수익률이 아니라 nonres_rank kind land(지목별 ㎡당 가운데값) 결과로 답하세요' } }; prior.push({ tool: name, r: o }); return o; }
        if (name === 'calc_card' && args && /(평당|3\.3\s*㎡\s*당)/.test(String(args.q || '')) && /㎡\s*당/.test(String(args.q || '').replace(/3\.3\s*㎡\s*당/g, '')) && !/(취득세|대출|수익률|이자|양도|보유세|중개)/.test(String(args.q || ''))) {
          const G0 = E.G || GC(), m = G0 && G0.moneys ? G0.moneys(String(args.q)) : [];
          if (m.length) { const v = +m[0].v, per = Math.round(v / 3.3058 * 10) / 10, o = { ok: true, value: { head: `평당(3.3㎡당) ${won(v)} = ㎡당 약 ${per >= 1 ? won(Math.round(per)) : Math.round(per * 10000).toLocaleString('ko-KR') + '원'}`, formula: '㎡당 = 평당 ÷ 3.3058' } }; prior.push({ tool: name, r: o }); return o; } } }
      /* 단독·빌라·오피스텔 '시세'(매매)를 물었는데 전월세 통계 도구(region_lease)를 부르면 매매 거래 표(area_trades deal sale)로(12/26 연속 대화: '전주 효자동 단독주택 시세'에 구별 월세 표로 답하던 것).
         '전주시 + 효자동'처럼 구가 여럿인 시와 동이면 그 동이 있는 구로(법정동 사전) */
      if (name === 'region_lease' && args && /^(house|villa|offi)$/.test(String(args.kind || '')) && T.TOOLS.area_trades && SISE_Q.test(t) && !/(전세|월세|전월세|임대|수익|전세가율|보증금|세입|갭|깡통)/.test(t)) {
        let rg = String(args.region || ''), dn = String(args.dong || '');
        if (dn && E.sggList) { const B = root.JDJ_BJD || (E.bjd ? await Promise.resolve(E.bjd()).catch(() => null) : null), ent = B && B.d ? (Array.isArray(B.d) ? B.d : Object.entries(B.d)) : [], city = rg.replace(/\s+/g, '').replace(/시$/, ''), stem = dn.replace(/동$/, '');
          const gs = (E.sggList || []).filter(g => String(g.name || '').replace(/\s+/g, '').indexOf(city) === 0 && String(g.name || '').indexOf(' ') > 0 && ((ent.find(x => String(x[0]) === String(g.code)) || [])[1] || []).some(d => String(d).indexOf(stem) === 0));
          if (gs.length === 1) rg = gs[0].name; }
        const r2 = await T.run({ id: 'c', tool: 'area_trades', args: { kind: args.kind, deal: 'sale', region: rg, dong: dn || undefined } }, E).catch(() => null);
        if (r2 && r2.ok) { prior.push({ tool: 'area_trades', r: r2 }); used.push({ tool: 'area_trades', args: { kind: args.kind, region: rg, dong: dn } }); return r2; } }
      /* '1년 전이랑 비교하면?'(앞 말에서 동을 정함 — 12/26 연속 대화 '제주시 노형동 아파트 시세' 뒤): AI 가 구·시 전체 흐름(price_trend)만 부르면 동이 빠짐 →
         그 동 거래 표(area_trades)의 1년 전 같은 3개월 비교(value.yoy)를 먼저 붙임(구·시 흐름은 그대로 함께) */
      if (name === 'price_trend' && T.TOOLS.area_trades && /(1\s*년|일\s*년|작년|지난\s*해)\s*(전|과|이랑|하고|대비|보다)|전년/.test(t) && !/[가-힣]+동/.test(t)) {
        const G0 = E.G || GC(), u0 = utexts.slice(1, 4).find(x => /[가-힣]{1,6}[0-9]?동(?=\s|$|에|의|은|는)/.test(String(x || ''))), dm = u0 ? /([가-힣]{1,6}[0-9]?동)(?=\s|$|에|의|은|는)/.exec(u0) : null;
        const ex0 = u0 && G0 && G0.extract ? G0.extract(u0, { sgg: E.sggList || [], sido: E.sidoList || [] }) : null, kd = /오피스텔/.test(u0 || '') ? 'offi' : /(빌라|다세대|연립)/.test(u0 || '') ? 'villa' : /(단독|다가구)/.test(u0 || '') ? 'house' : 'apt';
        if (dm && ex0 && ex0.region && ex0.region.code) {
          const [r2, r1] = await Promise.all([T.run({ id: 'c', tool: 'area_trades', args: { kind: kd, deal: 'sale', region: ex0.region.name, dong: dm[1] } }, E).catch(() => null), T.run({ id: 'c', tool: name, args }, E).catch(() => null)]);
          if (r2 && r2.ok && r2.value && r2.value.yoy) {
            const o = { ok: true, value: Object.assign({}, r2.value, { head: `${ex0.region.name} ${dm[1]} ${r2.value.yoy}`, region_trend: r1 && r1.ok ? { head: r1.value && r1.value.head, rows: r1.value && r1.value.rows } : undefined, use: '첫 문장은 동의 1년 전 같은 3개월 비교(head) 그대로, 구·시 흐름(region_trend)은 참고 한 줄' }), tradeTables: r2.tradeTables, basis: r2.basis, src: r2.src };   // 표도 그 동 표(구 전체 표가 붙지 않게)
            prior.push({ tool: 'area_trades', r: o }); used.push({ tool: 'area_trades', args: { kind: kd, region: ex0.region.name, dong: dm[1] } }); return o; } } }
      /* 주택(빌라·아파트·단독·다가구) 질문에 비주거 담보대출 도구(comm_loan — '오피스텔 담보대출 일반 범위' 카드)를 부르면 막고 주택담보대출(loan_limit)로(12/26 통계 점검 '강서 가양 빌라') */
      if (name === 'comm_loan') { const ut1 = utexts.slice(0, 3).join(' ');
        if (/(빌라|다세대|연립|아파트|단독\s*주택|다가구|주택)/.test(ut1) && !/(상가|오피스텔|빌딩|건물|토지|땅|공장|창고|사무실|점포)/.test(ut1)) { const o = { ok: false, why: 'wrong_kind', value: { msg: '빌라·아파트·단독 같은 주택은 이 도구가 아니에요 — 주택담보대출 loan_limit(집값·지역·집 보유)로 계산하세요' } }; prior.push({ tool: name, r: o }); return o; } }
      /* AI 가 지역을 '광주'·'광주시'·'고성'처럼 여러 곳인 이름으로만 넣었으면 사용자 말에서 정한 곳으로(12/26 시험: '경기 광주시'라고 답했는데 '광주시'로 불러 자료가 전남광주로 잡히던 것) */
      /* AI 가 지역을 '북구'·'중구'처럼 여러 시·도에 있는 구 이름만 넣었으면 대화에서 정해진 곳으로(12/26 연속 대화: '광주광역시 …' 뒤 region_lease '북구'가 찾지 못함) */
      if (args && typeof args.region === 'string' && /^(동구|서구|남구|북구|중구|강서구)$/.test(args.region.trim())) { const G0 = E.G || GC(), ex0 = G0 && G0.extract ? (() => { try { return G0.extract(utexts.concat(info.bots || []).join(' '), { sgg: E.sggList || [], sido: E.sidoList || [] }); } catch (e) { return null; } })() : null;
        const cc = ex0 && ex0.cityChoice && !ex0.cityChoice.amb && /광주광역시/.test(ex0.cityChoice.name || '') ? (ex0.cityChoice.districts || []).find(d => d.name === args.region.trim()) : null;
        if (ex0 && ex0.region && ex0.region.name === args.region.trim() && ex0.region.short) args = Object.assign({}, args, { region: `${ex0.region.short} ${ex0.region.name}` });
        else if (cc) args = Object.assign({}, args, { region: `광주광역시 ${cc.name}` });
        else if (/(광주\s*광역\s*시|광주광역시)/.test(utexts.join(' '))) args = Object.assign({}, args, { region: `광주광역시 ${args.region.trim()}` }); }
      if (args && typeof args.region === 'string' && /^(광주|광주시|고성|고성군)$/.test(args.region.trim())) { const ut0 = utexts.join(' ');
        const fixR = /광주/.test(args.region) ? (/(경기|곤지암|오포|초월|퇴촌|남한산성)/.test(ut0) ? '경기 광주시' : /(광주\s*광역\s*시|광역\s*시)/.test(ut0) ? '광주광역시' : '') : (/강원/.test(ut0) ? '강원 고성군' : /(경남|경상\s*남도)/.test(ut0) ? '경남 고성군' : '');
        if (fixR) args = Object.assign({}, args, { region: fixR }); }
      const g = groundArgs(name, args, texts, prior, { utexts, today: E.today, bot: (info.turns || []).filter(x => x && x.r === 'b').map(x => String(x.t || '')).slice(-3).concat([(() => { try { return candLineV1(E) || ''; } catch (e) { return ''; } })()]), G: E.G, ex: { sgg: E.sggList || [], sido: E.sidoList || [] } });
      /* 지역 최근 실거래 기간(대표 12/24 22:17): 고객이 이번 말에 기간을 말했으면(최근 3개월·1년·3년, 기간 고르기 단추) 그 기간 — 말하지 않았으면 비움(AI 가 지어낸 기간 X) */
      if (name === 'area_trades' && g.args) { const TLx = TLS(), pm = TLx && TLx.monthsOf ? TLx.monthsOf(t) : 0; g.args = Object.assign({}, g.args); if (pm) g.args.months = pm; else delete g.args.months; g.miss = (g.miss || []).filter(k => k !== 'months'); }
      /* 주택 외(오피스텔·상가·건물·토지) 취득세는 집 수와 상관없음 — 사용자가 집 수를 말하지 않았다고 되묻지 않게(12/23 운영 '강남 상가 12억 취득세'가 houses 근거 없음으로 ask_user → 표 없는 답) */
      /* 전세 끼고 사는 현금: 집 수를 말하지 않았으면 되묻지 않고 도구가 무주택 기준으로 계산 + 집이 있을 때 값(asst-tool-costs ownAsm) — 대표 12/26 */
      if (name === 'closing_costs' && g.args && +g.args.jeonse > 0 && (g.miss || []).indexOf('own') >= 0) { g.miss = g.miss.filter(k => k !== 'own'); g.args = Object.assign({}, g.args); delete g.args.own; }
      if (name === 'acq_tax' && /^(offi|comm|building|land|farmland)$/.test(String((args && args.kind) || ''))) { g.miss = (g.miss || []).filter(k => k !== 'houses'); if (g.args) { g.args = Object.assign({}, g.args); delete g.args.houses; } }
      /* calc #385: 주택 매수 대출(loan_limit·afford) — 지역 구분은 대화의 실제 지역에서만(같은 지역이면 그대로), 매매가는 금액 역할대로(예산·보증금·불분명한 금액으로 바꾸지 않음) */
      let fixA = [];
      if (DS && scope && DS.HOUSE_BUY_TOOLS[name]) {
        /* 근거 확인이 사용자 말에 없는 금리·기존 대출 값을 빼 두었어도(miss), 가정(assume) 경로가 AI 값을 되살리기 전에 공용 금액 역할로 먼저 바로잡음(calc #385 H1 — AI 가 고른 4.5%가 그대로 쓰이던 것) */
        const ga = Object.assign({}, g.args), gm = g.miss || [];
        ['rate', 'debt', 'debt_pay', 'term'].forEach(k => { if (args && args[k] != null && ga[k] == null && gm.indexOf(k) >= 0) ga[k] = args[k]; });
        const fx = DS.fixArgs(name, ga, scope, prior); g.args = fx.args; fixA = fx.assume || [];
        g.miss = gm.filter(k => !(['rate', 'debt', 'debt_pay', 'term'].indexOf(k) >= 0 && (k in ga)));   // 바로잡은 칸(넣었거나 뺀 것)은 더 묻지도, AI 값으로 되살리지도 않음
        /* AI 가 가정 한 줄(assume)에 적은 금리도 바로잡은 금리로 — 결과의 '가정:' 줄이 계산과 다른 금리를 말하지 않게(calc #385 H1) */
        if (fx.rateFix && args && typeof args.assume === 'string') { const fr = String(fx.rateFix.from).replace('.', '\\.'); args = Object.assign({}, args, { assume: args.assume.replace(new RegExp('(?:연\\s*)?' + fr + '\\s*%', 'g'), fx.rateFix.to != null ? `연 ${fx.rateFix.to}%` : `연 ${DS.defRate(E.L)}%(대출 계산기 기본 가정)`) }); }
        if (fx.ask) { const o = { ok: false, why: 'ask_user', need: ['amount_role'], value: { ask: { t: fx.ask.t, why: fx.ask.why } }, ask: { key: 'amount_role', t: fx.ask.t, why: fx.ask.why } }; prior.push({ tool: name, r: o }); return o; }
      }
      /* 가정하고 먼저 답하기(12/16 일반 AI 비교 시험 — 되묻기 36건): AI 가 assume(가정 한 줄)을 밝히고 넣은 계산 값(금액·숫자·날짜·선택지·짧은 질문)은 통과 — 단지·지역·이름은 가정 금지.
         결과에 assumed 를 붙여 답과 숫자 검사(numGuard)가 가정 숫자를 근거로 알게 함 */
      const asm = args && typeof args.assume === 'string' ? args.assume.trim().slice(0, 160) : '';
      let assumed = '', asmK = [];
      /* 집 찾기 통근 시간: 역(commute_to)은 말했는데 시간을 말하지 않았으면 되묻지 않고 대중교통 40분 이내로 가정(규칙 50과 같은 방식 — 12/16 경쟁 AI 비교 R003 '여의도 출퇴근 오피스텔'이 ask_user 로 끝남) */
      if (name === 'budget_search' && g.miss.length && g.miss.every(k => k === 'commute_max') && g.args.commute_to) { g.args = Object.assign({}, g.args, { commute_max: 40 }); g.miss = []; assumed = (assumed ? assumed + ' · ' : '') + '출퇴근 시간을 말씀하지 않아 대중교통 40분 이내로 가정'; }
      if (g.miss.length && asm) { const sp = (T.TOOLS[name] || {}).args || {}, AS = { money: 1, int: 1, when: 1, enum: 1, q: 1 };
        /* 가정 못 하는 선택 인자(지역·동 같은 이름)는 지어내지 않고 빼고 계산(12/16 재시험 — afford region '서울' 을 넣어 ask_user) */
        const opt = k => sp[k] && !sp[k].req && !AS[sp[k].type];
        /* 가정으로 채우면 안 되는 값(engine #440 P0 — 판 값을 몰라 '12억에 팔면 0원'·'10억에 판다고 가정'): 양도세 판 값은 사용자에게 물음 */
        const NO_ASM = { transfer_tax: { salep: 1 }, chungyak: { nohome_years: 1, deps: 1, acc_years: 1 } };   // 청약 가점 항목도 가정으로 채우지 않음(대표 12/23 22:46 — 물어보거나 '대충'이면 범위)
        if (g.miss.every(k => sp[k] && !(NO_ASM[name] && NO_ASM[name][k]) && (AS[sp[k].type] || opt(k)))) { asmK = g.miss.slice(); g.args = Object.assign({}, g.args); g.miss.forEach(k => { if (AS[sp[k].type]) g.args[k] = args[k]; }); g.miss = []; assumed = asm; } }
      else if (asm) assumed = assumed ? assumed + ' · ' + asm : asm;
      { const ua = Object.assign({}, g.args); asmK.forEach(k => { delete ua[k]; }); used.push({ tool: name, args: saidArgs(name, ua, texts) }); }   // '조건 직접 입력해서 찾기' — 가정값 빼고 사용자 값만
      /* calc #385: 막힌 대화(상가 매수·임차 보증금)에서 계산기·상담 카드의 대출 질문이 근거 확인에 걸리면 되묻기 대신 같은 안내 */
      const loanQ = q => /(대출|한도|LTV|DSR|빌릴|융자)/i.test(String(q || '')) && !/(월\s*상환|원리금|상환액|이자\s*(얼마|차이))/.test(String(q || ''));
      if (blk && g.miss.length && (name === 'calc_card' || name === 'consult_topic') && loanQ(args && args.q)) { const gd = Object.assign({ tool: name }, DS.guide(scope, name)); prior.push({ tool: name, r: gd }); return gd; }
      /* 청약 가점 항목만 근거가 없으면 그 항목을 빼고 도구를 부름 — 도구가 빠진 항목만 한 번에 묻는 말(이유·'대충' 선택)을 돌려줌 */
      if (name === 'chungyak') { const fx = cyFix(g, utexts); g.args = fx.args; g.miss = fx.miss; }
      /* 청약 법규 도구의 사용자 조건은 선택 — 근거 없는 조건은 빼고 법규만(지어낸 조건으로 판정하지 않음). 결혼 여부는 사용자 말로 */
      if (name === 'cy_rules' && g.miss.length) { const A2 = Object.assign({}, g.args); g.miss = g.miss.filter(k => { if (k === 'topic') return true; delete A2[k]; return false; });
        if (args && args.married != null && A2.married == null) { const w = cyFix({ args: {}, miss: ['married'] }, utexts).args.married; if (w) A2.married = w; } g.args = A2; }
      if (g.miss.length) { const G = GC(), o = { ok: false, why: 'ask_user', need: g.miss, ask: { key: g.miss[0], why: G && G.whyAsk ? G.whyAsk(g.miss[0], {}, null) : '' } };
        /* engine #440 P0: 판 값을 모르면 세액을 말하지 않음 — 산 값과 같게 두거나 아무 값을 가정해 '0원'·'약 ○원'을 말하지 말고 물음. '지금 시세로'면 단지 시세를 확인해 '시세 기준 예시'라고 밝히고 계산 */
      /* 매도가별 시나리오(v2 와 같게 — 12/26 운영 20턴 시험 '양평 토지 5년 보유하면 양도세는? 2억에 샀어'에 v1 은 '매도가가 있어야 계산할 수 없어요'로만 끝남):
         산 값은 있고 판 값만 모르면 산 값의 1.2·1.5·2배로 같은 도구를 계산해 표 재료로 — 한 값으로 결론 내지 않고 예상 매도가를 물음 */
      if (name === 'transfer_tax' && g.miss.indexOf('salep') >= 0 && g.miss.every(k => k === 'salep' || k === 'hh') && +(g.args && g.args.acqp) > 0) {   /* AI 가 판 값을 산 값과 같게 지어 넣어 근거 확인(miss)에 걸린 경우도 같은 시나리오(12/26 운영 '10억에 산 상가 5년 보유했는데 나중에 팔면 양도세 얼마야?') */
        const a2 = Object.assign({}, g.args); delete a2.salep; if (a2.hh == null && /^(comm|building|land|farmland)$/.test(String(a2.kind || ''))) a2.hh = 1; if (a2.exp == null && a2.exp_unknown == null) a2.exp_unknown = 'y';
        const cases = [];
        for (const m of [1.2, 1.5, 2]) { let x = null, y = null; const sp = Math.round(+a2.acqp * m); try { x = await T.run({ id: 'sc', tool: name, args: Object.assign({}, a2, { salep: sp }) }, E); } catch (e) { x = null; }
          if (/^(land|farmland)$/.test(String(a2.kind || '')) && a2.nonbiz !== 'y') { try { y = await T.run({ id: 'sc', tool: name, args: Object.assign({}, a2, { salep: sp, nonbiz: 'y' }) }, E); } catch (e) { y = null; } }   // 비사업용 토지(+10%p)도 함께
          if (x && x.ok && x.value) cases.push({ salep: sp, times: m, gain: x.value.gain, tax: x.value.total != null ? x.value.total : x.value.tax, taxNb: y && y.ok && y.value ? (y.value.total != null ? y.value.total : y.value.tax) : undefined, est: x.value.exp_est || null, ...(await noExpOf(x, y, T, E, Object.assign({}, a2, { salep: sp }))) }); }
        if (cases.length) { const wn = v => won(v);
          const sc = { ok: false, why: 'ask_user', need: ['salep'], value: { cases, exp_note: expNoteOf(cases), msg: '첫 설명에 exp_note(필요경비 추정 금액과, 빼지 않았을 때 세금)를 한 문장으로 꼭 밝히세요. 팔 값을 모르니 매도가별 계산(cases — 산 값의 1.2배·1.5배·2배)을 표로 먼저 보여 주고 예상 매도가를 물으세요. 한 값으로 결론 내지 마세요' },
            basis: cases.map(x => `${wn(x.salep)}에 팔면 양도세 등 ${wn(x.tax)}`), ask: { key: 'salep', t: '얼마에 팔 예정이세요?', why: '이걸 여쭤보는 이유: 판 값에 따라 차익과 세율 구간이 달라져요' } };
          prior.push({ tool: name, r: sc }); return sc; }
      }
        if (name === 'transfer_tax' && g.miss.indexOf('salep') >= 0) o.msg = '판 값(매도가)을 사용자가 말하지 않았어요. 산 값과 같다고 두거나 다른 값을 가정해 양도세(0원 포함)를 말하지 마세요. 얼마에 팔 예정인지 물어보세요. 사용자가 "지금 시세로"라고 했으면 danji_find → recent_trades 로 시세를 확인한 뒤 그 값을 salep 에 넣고 "시세 기준 예시"라고 밝혀 계산하세요.';
        prior.push({ tool: name, r: o }); return o; }
      /* 취득세 면적: 사용자가 면적을 말하지 않았는데 AI 가 85㎡ 초과(농어촌특별세 0.2%)로 넣으면 빼고 85㎡ 이하로(20~30턴 시험 12/10 CV08·CV29 — 같은 질문에 계산기 카드와 금액이 달랐던 것) */
      if (name === 'acq_tax' && g.args && g.args.over85 === 'y' && !/(8[6-9]|9\d|1\d\d|2\d\d)\s*(㎡|m2|제곱|평형)|([3-9]\d)\s*평|대형|85\s*(㎡)?\s*(초과|넘)/.test(texts.join(' '))) { const a2 = Object.assign({}, g.args); delete a2.over85; g.args = a2; }
      if ((name === 'calc_card' || name === 'consult_topic') && g.args && g.args.q) g.args = Object.assign({}, g.args, { q: addKnown(g.args.q, t, info) });
      /* 계산기 문장(q)은 assume 의 가정 값을 함께 읽게 덧붙임(12/16 재시험 — 가정은 assume 에만 적고 q 에는 없어 calc_card need) */
      if (assumed && g.args && typeof g.args.q === 'string' && g.args.q.indexOf(assumed) < 0) g.args = Object.assign({}, g.args, { q: (g.args.q + ' (' + assumed + ')').slice(0, 300) });
      /* 상가·건물·오피스텔·토지 취득세를 주택 세율 도구(acq_tax)로 부르면 1~3%로 틀림 → 주택 아님 4.6% 안내(rule_info)로(부동산 종류×세금 조합 점검 12/11 — '상가 5억 취득세'가 550만 원으로 나옴) */
      /* AI 가 주택 외 kind 를 제대로 넣었으면 acq_tax 그대로(계산표) — 주택 세율로 부를 때만 규칙 안내로(12/23 운영 T0·T1·T2·T4 표 없음) */
      if (name === 'acq_tax' && nonRes(t) && !(g.args && /^(offi|comm|building|land|farmland)$/.test(String(g.args.kind || '')))) { const rr = await T.run({ id: 'c', tool: 'rule_info', args: { q: /취득세/.test(t) ? t : t + ' 취득세' } }, E); if (rr && rr.ok) { prior.push({ tool: 'rule_info', r: rr }); return rr; } }
      /* 순위 기간(상식 시험 12/18 — '올해·최근 3개월·작년'을 물어도 늘 최근 1년으로 찾던 것): 이번 말에 기간이 있으면 그 기간, '그다음은?'처럼 종류·기간 없이 이어 물으면 앞에서 말한 기간 */
      if (name === 'nonres_rank' && !(g.args && g.args.period)) { const pk = rankPeriod(t, info.turns); if (pk) g.args = Object.assign({}, g.args, { period: pk }); }
      /* 재건축·재개발 어림의 매수가(price): 사용자가 말한 금액이 아니면(앞 도구의 후보 진입가 등) '말씀하신 값'으로 표시하지 않게 표시(12/23 운영 매트릭스 재개발-2-0 춘천 '0.9억(말씀하신 값)') */
      if (name === 'redev_value' && g.args && +g.args.price > 0 && !texts.some(x => (GC().moneys(x) || []).some(m => m.v === Math.round(+g.args.price)))) g.args = Object.assign({}, g.args, { price_said: 'n' });
      /* 대표 12/23 22:46 되묻기 원칙(세금·대출): 결과를 크게 바꾸는 필수 정보를 사용자가 말하지 않았으면 가정해서 계산하지 않고 한 번에 2~3개만 물음(이유·선택 단추). '대충'이면 가정을 밝히고 계산 */
      /* 구 이름(gu)만 넣고 지역 코드(code)가 없으면 코드를 찾아 넣음 — 없으면 세금 도구가 시·도를 몰라 조정대상지역을 '아니요'로 계산(운영 시험 12/24 '마포구야' → 2주택 취득세 660만 원 오답, 맞는 값 5,040만 원). 같은 이름 구가 여럿이면(중구·서구) 그대로 */
      if (/^(acq_tax|transfer_tax|comp_tax)$/.test(name) && g.args && g.args.gu && !g.args.code) { const c = await guCode(g.args.gu, utexts, E).catch(() => ''); if (c) g.args = Object.assign({}, g.args, { code: c }); }
      if (!blk) { const gt = await needGate(name, g.args || {}, utexts, E).catch(() => null); if (gt) { prior.push({ tool: name, r: gt }); return gt; } }   // 상가·임차처럼 막힌 대화(blk)는 기존 안내 그대로
      let res = await T.run({ id: 'c', tool: name, args: g.args }, E);
      /* 매도가별 시나리오(v2 와 같게 — 12/26 운영 20턴 시험 '양평 토지 5년 보유하면 양도세는? 2억에 샀어'에 v1 은 '매도가가 있어야 계산할 수 없어요'로만 끝남):
         산 값은 있고 판 값만 모르면 산 값의 1.2·1.5·2배로 같은 도구를 계산해 표 재료로 — 한 값으로 결론 내지 않고 예상 매도가를 물음 */
      if (name === 'transfer_tax' && res && !res.ok && [].concat(res.need || [], res.miss || []).indexOf('salep') >= 0 && [].concat(res.need || [], res.miss || []).every(k => k === 'salep' || k === 'hh') && +(g.args && g.args.acqp) > 0) {
        const a2 = Object.assign({}, g.args); if (a2.hh == null && /^(comm|building|land|farmland)$/.test(String(a2.kind || ''))) a2.hh = 1; if (a2.exp == null && a2.exp_unknown == null) a2.exp_unknown = 'y';
        const cases = [];
        for (const m of [1.2, 1.5, 2]) { let x = null, y = null; const sp = Math.round(+a2.acqp * m); try { x = await T.run({ id: 'sc', tool: name, args: Object.assign({}, a2, { salep: sp }) }, E); } catch (e) { x = null; }
          if (/^(land|farmland)$/.test(String(a2.kind || '')) && a2.nonbiz !== 'y') { try { y = await T.run({ id: 'sc', tool: name, args: Object.assign({}, a2, { salep: sp, nonbiz: 'y' }) }, E); } catch (e) { y = null; } }   // 비사업용 토지(+10%p)도 함께
          if (x && x.ok && x.value) cases.push({ salep: sp, times: m, gain: x.value.gain, tax: x.value.total != null ? x.value.total : x.value.tax, taxNb: y && y.ok && y.value ? (y.value.total != null ? y.value.total : y.value.tax) : undefined, est: x.value.exp_est || null, ...(await noExpOf(x, y, T, E, Object.assign({}, a2, { salep: sp }))) }); }
        if (cases.length) { const wn = v => won(v);
          const sc = { ok: false, why: 'ask_user', need: ['salep'], value: { cases, exp_note: expNoteOf(cases), msg: '첫 설명에 exp_note(필요경비 추정 금액과, 빼지 않았을 때 세금)를 한 문장으로 꼭 밝히세요. 팔 값을 모르니 매도가별 계산(cases — 산 값의 1.2배·1.5배·2배)을 표로 먼저 보여 주고 예상 매도가를 물으세요. 한 값으로 결론 내지 마세요' },
            basis: cases.map(x => `${wn(x.salep)}에 팔면 양도세 등 ${wn(x.tax)}`), ask: { key: 'salep', t: '얼마에 팔 예정이세요?', why: '이걸 여쭤보는 이유: 판 값에 따라 차익과 세율 구간이 달라져요' } };
          res = sc; }
      }
      /* 양도세: 판 값·산 값·산 때는 있는데 실제로 산 기간만 모르면(need rs) — 두 경우(안 살았음·산 날부터 계속 삶)로 계산해 함께 주고 산 기간을 물음
         (12/23 운영 양도세 이어 묻기 5회 중 TF1: need 로 끝나 세액 없이 '양도차익 6억'만, 다른 회차는 거주 0개월 가정 한 가지만 — 답이 회차마다 달랐던 것) */
      if (name === 'transfer_tax' && res && !res.ok && res.why === 'need' && Array.isArray(res.need) && res.need.length === 1 && res.need[0] === 'rs') res = (await rsCases(T, g.args, E)) || res;
      let dsrPend = false;
      if (DS && scope && DS.HOUSE_BUY_TOOLS[name] && DS.debtUnknown && DS.debtUnknown(scope) && !(+(g.args || {}).debt > 0) && !(+(g.args || {}).debt_pay > 0)) dsrPend = true;
      if (fixA.length && res && res.ok) res = Object.assign({}, res, { assume: (res.assume || []).filter(x => !(dsrPend && /다른 대출은 없다고 봤어요/.test(x))).concat(fixA) });
      /* calc #385(ChatGPT 12/20 06:33): 기존 대출 1년 원리금을 모르면 도구 결과에도 '최대 = 담보(LTV)·가격대 상한, 소득 기준(DSR) 확정 전'을 칸으로 표시 — 본문이 '빌릴 수 있어요'로 단정하지 않게 */
      if (dsrPend && res && res.ok && res.value && res.value.max != null) res = Object.assign({}, res, { value: Object.assign({}, res.value, { dsrPending: true, maxIs: '담보(LTV)·가격대 상한 — 기존 대출 1년 원리금을 몰라 소득 기준(DSR) 한도는 확정 전(기존 부담 0원으로 본 값)' }), basis: (res.basis || []).map(b => /^소득 기준\(DSR\)/.test(b) ? b + ' — 기존 대출 원리금 0원으로 본 값(확정 전)' : b) });
      /* calc #385: 계산기 카드가 주택 매매 대출 시나리오(대출 한도·예산·특례대출 등)로 계산했거나, 막힌 대화에서 대출 계산을 못 찾았으면 → 안내 */
      if (blk && (name === 'calc_card' || name === 'consult_topic') && res && ((res.ok && res.value && DS.HOUSE_LOAN_SC[res.value.calc]) || (!res.ok && loanQ(g.args && g.args.q)))) res = Object.assign({ tool: name }, DS.guide(scope, name));
      const ACD = root.JDJ_ACARD || (typeof require === 'function' ? require('./asst-card.js') : null);
      if (name === 'danji_find' && CF && res && !res.ok && res.why === 'many' && res.value && ACD) {
        const d = ACD.resolveMany(CF, res.value.cands);
        if (d) res = await T.run({ id: 'c', tool: name, args: { name: `${d.dong} ${d.apt}` } }, E);
      }
      if (assumed && res && typeof res === 'object') res = Object.assign({}, res, { assumed: '가정: ' + assumed });
      /* 도구가 값이 모자라다(need·args)고 하면, 가정할 수 있는 칸이면 AI 에게 '흔한 값을 그 인자에 넣어 다시 부르라'고 알려 줌(12/16 재시험 — assume 은 적고 값은 안 넣어 need 로 끝난 afford·chungyak·calc_card) */
      if (res && !res.ok && res.ask && res.ask.key === 'cy_score') res = Object.assign({}, res, { retry: '규칙 50(청약 가점): 사용자 글에 있는 항목(무주택 기간·부양가족 수·통장 기간)은 인자로 넣어 다시 부르고, 글에 없는 항목은 지어내지 말고 ask 의 질문을 그대로 하세요(일부 점수만 말하지 않기)' });
      else if (res && !res.ok && (res.why === 'need' || res.why === 'args')) { const sp2 = (T.TOOLS[name] || {}).args || {}, nd = [].concat(res.need || [], res.miss || [], res.bad || []).filter(k => sp2[k] && { money: 1, int: 1, when: 1, enum: 1 }[sp2[k].type]);
        if (nd.length) res = Object.assign({}, res, { retry: `규칙 50: ${nd.join('·')} 를 가장 흔한 경우로 가정해 그 인자에 값으로 넣고 assume 에 가정을 적어 이 도구를 다시 부르세요(되묻기로 끝내지 않기)` }); }
      prior.push({ tool: name, r: res }); return res;
    });
    if (!r || !r.ok) return { fallback: (r && r.why) || 'chat', lat: r && r.lat };
    /* 답 다듬기(표·조건표·링크) 중 오류가 나도 AI 답을 버리고 'AI 연결이 잠시 원활하지 않아'로 바꾸지 않음(12/26 — 다가구 수익률 결과의 가정 글 한 줄이 조건표에서 멈춰 광주 북구·노원구 다가구 질문이 연속 장애 안내로 끝나던 것). 오류는 trace.postErr 로 남김 */
    try {
    const rs = r.results.map(x => x.r); try { candPutV1(E, r.results); } catch (e) {}   // 다음 턴 후보 목록(v1)
    /* 다음 턴 문맥용 근거 한 줄(대표 7문 12/12 — 앞 턴 도구 결과의 숫자(상권 월 임대료 예시·전세 9억)가 다음 턴에 안 넘어가 '확인하지 못했어요'): 성공한 도구의 제목 + 첫 줄. 화면에는 안 보임 */
    const facts = r.results.filter(x => x && x.r && x.r.ok && x.r.value && typeof x.r.value === 'object' && x.r.value.head).map(x => { const v = x.r.value; return String(v.head) + (Array.isArray(v.rows) && v.rows[0] ? ': ' + String(v.rows[0]).replace(/^1\.\s*/, '') : ''); }).join(' / ').slice(0, 400);
    const gv = givenFrom(r.results), msg = { who: 'bot', hy: Object.assign({ kind: 'ai', t: card.length ? noSelfDeny(r.text) : r.text, links: await linksOf(r.results), asOf: asOfAll(rs), src: srcAll(rs) }, facts ? { facts } : {}, gv.length ? { nums: gv } : {}) };   // v144 nums: 이 답에서 비서가 말한 숫자와 근거(다음 턴 조건표)
    /* #440: 계산 도구가 명시적으로 제공한 구조만 표시(임의 수치 생성 금지). 성공 결과별 가정·기준 보존. */
    /* 대표 12/23 22:46: 계산 카드(계산표)는 사용자가 계산을 물었을 때만 — '어떤 청약?'에 '가점 9점' 카드가 붙던 것. 금액·점수·세금·수익률·'~이면?' 같은 말이 있으면 계산 질문 */
    const lastU = (info.turns || []).filter(x => x && x.r === 'u').map(x => String(x.t || '')).pop() || '';
    const lastB = (info0.turns || []).filter(x => x && x.r === 'b').map(x => String(x.t || '')).pop() || '';
    const supply = /\d/.test(String(t || '')) && /(알려\s*주|알려주|어떻게\s*되|인가요\s*\?|있으신가요|몇\s*(년|명|개월)|아니라|아니고)/.test(lastB + ' ' + String(t || ''));   // 비서가 물은 값을 답한 말·고쳐 말한 값('3년이 아니라 4년')도 계산 질문
    const numCalc = /\d/.test(String(t || '')) && (r.results || []).some(x => x && /^(chungyak|acq_tax|transfer_tax|loan_limit|afford|switch_funds)$/.test(x.tool) && x.r && x.r.ok && (x.r.calcView || (x.r.value && x.r.value.calcView)));   // 숫자를 말한 이어 묻기('무주택 3년이고 부양가족 1명')로 계산이 된 턴
    const calcViews = numCalc || supply || CALC_Q.test(String(t || '')) || (String(t || '').length <= 30 && /(말고|는\s*[?？]?$|은\s*[?？]?$|도\s*[?？]?$|어때|바꾸|바꿔)/.test(String(t || '')) && CALC_Q.test(lastU)) ? calcViewsOf((r.results || []).filter(x => !(x && x.tool === 'region_lease' && !/(수익|월세|임대\s*수입)/.test(String(t || ''))))) : [];   /* 수익률 예시 카드는 수익률·월세를 물었을 때만 — v2 와 같게(12/25 점검 #654-5 '대구 수성구 빌라 전세 2억 안전해?'에 수익률 카드) */   // '해운대 말고 수영구는?'처럼 앞 계산 질문을 이어 바꾸는 짧은 말도 계산
    if (calcViews.length) { msg.hy.calcViews = calcViews; msg.hy.t = stripCalcDupMd(msg.hy.t, calcViews); }
    /* 12/22 대표 22:08 구조화 답: 그래프용 자료(도구 값만 — answer-schema chartsOf)·질문 성격 판단용 도구 이름 */
    { const ch = AS() ? AS().chartsOf(r.results) : []; if (ch.length) msg.hy.charts = ch; msg.hy.tools = (r.results || []).map(x => x && x.tool).filter(Boolean).slice(0, 12); }
    /* 순위 '참고' 칸(대표 12/19 06:58 — 이상 거래는 빼지 말고 일반 거래 뒤에 이유와 함께): AI 답에 빠졌으면 그대로 덧붙임 */
    { const nr = (r.results || []).filter(x => x && x.tool === 'nonres_rank' && x.r && x.r.ok && x.r.value && Array.isArray(x.r.value.notes) && x.r.value.notes.length).pop();
      if (nr && String(msg.hy.t || '').indexOf(nr.r.value.noteHead) < 0) msg.hy.t = String(msg.hy.t || '').replace(/\s+$/, '') + '\n\n**' + nr.r.value.noteHead + '**\n' + nr.r.value.notes.map(x => '- ' + x).join('\n'); }
    msg.hy.cond = condOf((r.results || []).filter(x => x && x.pre).map(x => ({ tool: x.tool, args: saidArgs(x.tool, x.args, texts) })).concat(used), { t, E, links: msg.hy.links });
    /* 예산·통근 단지 찾기: 추천 순 표(먼저 3곳)와 [전체 N곳 보기]·[넓은 면적순]·[금액 낮은 순] 단추를 답에 그대로 — 고객이 원하는 쪽으로 범위를 좁혀 고르게(대표 12/15 13:31) */
    const tbls = (r.results || []).filter(x => x && (x.tool === 'budget_search' || x.tool === 'cy_rules' || x.tool === 'cy_scores' || x.tool === 'redev_pick' || x.tool === 'cy_notices' || x.tool === 'cy_nearby' || x.tool === 'switch_recommend' || x.tool === 'region_rank' || x.tool === 'nonres_rank' || x.tool === 'region_lease') && x.r && x.r.ok && x.r.tbl);
    const tbls2 = tbls.some(x => x.tool !== 'cy_rules') ? tbls.filter(x => !(x.tool === 'cy_rules' && x.pre)) : tbls;   // 미리 부른 법규 표는 다른 도구 표가 있으면 붙이지 않음(묻지 않은 규칙 표)
    const bsr = tbls2.filter(x => x.tool === 'cy_notices').pop() || tbls2.pop();   // 청약 예정 + 비교군: 표 칸은 예정 단지 먼저(비교군은 AI 본문 표·문장으로 — #489)   // cy_scores: 지역 청약 당첨 가점 단지 예시 표(12/17)
    if (bsr) { const v = bsr.r; if (Array.isArray(v.tradeTables)) msg.hy.tradeTables = v.tradeTables; if (dupTbl(v.tbl, msg.hy.t)) msg.hy.t = stripDupMd(msg.hy.t, v.tbl); msg.hy.tbl = { cap: v.tbl.cap, head: v.tbl.head, rows: v.tbl.rows, hrefs: Array.isArray(v.tbl.hrefs) ? v.tbl.hrefs : undefined }; if (Array.isArray(v.quick) && v.quick.length) msg.hy.quick = v.quick.slice(0, 7); }   // 7개: 전체 보기·순서 바꾸기 + 비슷한 다른 종류(빌라·원룸·아파트)·전세↔월세(대표 12/16 21:33)
    /* 청약: 예정 공고 표 아래에 주변 지난 당첨 결과(가점·경쟁률) 표도 — 커트라인을 가늠할 자료(대표 12/23 22:46 '주변 청약 완료 단지 가점·경쟁률을 보여 줘야지') */
    if (bsr && bsr.tool === 'cy_notices') { const nb = tbls.filter(x => x.tool === 'cy_nearby').pop(); if (nb && nb.r.tbl && nb.r.tbl.rows && nb.r.tbl.rows.length) { const v = nb.r; if (dupTbl(v.tbl, msg.hy.t)) msg.hy.t = stripDupMd(msg.hy.t, v.tbl); msg.hy.tbl2 = { cap: v.tbl.cap, head: v.tbl.head, rows: v.tbl.rows, sort_basis: v.tbl.sort_basis }; } }
    /* 집 찾기 결과가 없거나(조건 안 맞음) 오피스텔·빌라 순위(nonres_rank)일 때도 '비슷한 다른 종류' 단추 */
    if (!bsr) { const qx = (r.results || []).filter(x => x && (x.tool === 'budget_search' || x.tool === 'nonres_rank') && x.r && Array.isArray(x.r.quick) && x.r.quick.length).pop(); if (qx) msg.hy.quick = qx.r.quick.slice(0, 5); }
    /* 단지 비교 표(대표 12/16 15:49 — 경쟁 AI 는 두 단지를 표로 한눈에): danji_compare 결과를 표로, 재건축 단지면 redev_zone 의 진행 단계·착공 예상 줄을 더함(경쟁 AI 표에 없는 줄) */
    const dcr = !bsr && (r.results || []).filter(x => x && x.tool === 'danji_compare' && x.r && x.r.ok && x.r.value && Array.isArray(x.r.value.rows) && Array.isArray(x.r.value.head)).pop();
    if (dcr) { const v = dcr.r.value, rows = v.rows.map(rw => rw.map(c => String(c == null ? '' : c)));
      const rz = (r.results || []).filter(x => x && x.tool === 'redev_zone' && x.r && x.r.ok && x.r.value && Array.isArray(x.r.value.zones)).map(x => x.r.value.zones).reduce((a, b) => a.concat(b), []);
      if (rz.length) { const key = n => String(n || '').replace(/\s|아파트|재건축|재개발|정비구역|구역|지구/g, '');
        const zOf = apt => rz.find(z => key(z.name) === key(apt)) || rz.find(z => key(z.name).indexOf(key(apt)) === 0 || key(apt).indexOf(key(z.name)) === 0);
        const hit = v.head.map(zOf); if (hit.some(Boolean)) { rows.push(['재건축 진행 단계'].concat(hit.map(z => z ? String(z.stage).replace(/\(.*\)/, '') + (z.since ? ` (${z.since}~)` : '') : '-')));
          if (hit.some(z => z && z.startEst)) rows.push(['착공 예상(참고)'].concat(hit.map(z => { const m = z && /착공은\s*(\d{4}~\d{4}년)/.exec(z.startEst || ''); return m ? m[1] + ' 무렵' : '-'; }))); } }
      msg.hy.tbl = { cap: '단지 비교 — 국토교통부 실거래(같은 평형 최근 3개월 중간값) 기준', head: ['항목'].concat(v.head.map(String)), rows }; }
    /* 재건축·재개발 투자 어림(redev_value — 대표 12/16 16:02): 항목 × 단지 표를 다른 표보다 먼저(현재 시세·분담금 어림·총투자금·비교 신축·완공 뒤 가치·예상 차익·완공 예상) */
    const rvr = (r.results || []).filter(x => x && x.tool === 'redev_value' && x.r && x.r.ok && x.r.value && Array.isArray(x.r.value.rows) && x.r.value.rows.length).pop();
    if (rvr) { const v = rvr.r.value; msg.hy.tbl = { cap: v.cap || '재건축·재개발 투자 어림 — 추정, 가정은 아래', head: ['항목'].concat(v.cols || []), rows: v.rows, note: v.tnote || '' }; msg.hy.assume = (rvr.r.assume || []).slice(0, 6); }
    /* calc #411(대표 12/20 09:59): 거래 관련 답에는 중간값 하나가 아니라 최근 계약 5건·기간별 거래 수·3.3㎡당·[최근 거래 더 보기] — 도구가 준 표가 있으면 그대로, 없으면 종류·지역이 정해진 도구에서 공개 파일로 만들어 붙임(AI 호출 추가 없음) */
    if (!msg.hy.tradeTables) { const own = (r.results || []).filter(x => x && x.r && x.r.ok && Array.isArray(x.r.tradeTables) && x.r.tradeTables.length).pop(); if (own) msg.hy.tradeTables = own.r.tradeTables; }
    /* 전세·월세를 물었는데 매매 거래 표만 있으면 붙이지 않음(물은 거래 종류 지키기 — 12/26 P0 은마 전세 질문에 매매 표·매매 16건) */
    if (Array.isArray(msg.hy.tradeTables) && /^(jeonse|wolse|rent)$/.test(dealOf(t))) { const kept = msg.hy.tradeTables.filter(g => g && /(전세|월세|전월세|보증금)/.test(String(g.cap || '') + ' ' + (g.head || []).join(' '))); msg.hy.tradeTables = kept.length ? kept : null; }
    if (!msg.hy.tradeTables) { const TLx = TLS(), tt = await autoTrades(r.results, E, TLx && TLx.monthsOf ? TLx.monthsOf(t) : 0, t).catch(() => null); if (tt && tt.length) msg.hy.tradeTables = tt; }
    { const lead = siseLead(t, msg.hy, r.results); if (lead) msg.hy.t = lead + '\n\n' + String(msg.hy.t || '').replace(/^\s+/, ''); }
    /* 매도가별 양도세 계산(판 값을 모를 때 — 산 값의 1.2·1.5·2배)은 AI 글과 상관없이 표로(12/26 연속 대화: 계산해 놓고 '비교해 드릴게요'로만 끝나던 것) */
    { const sc = (r.results || []).map(x => x && x.r).filter(x => x && x.value && Array.isArray(x.value.cases) && x.value.cases.length).pop();
      if (sc && !msg.hy.tbl) { const v = sc.value; msg.hy.tbl = { cap: `예상 매도가별 양도세 어림${v.acqp ? `(산 값 ${won(v.acqp)}` : ''}${v.hold_years ? ` · ${v.hold_years}년 보유` : ''}${v.acqp ? ')' : ''}${v.cases[0] && v.cases[0].est && v.cases[0].est.total > 0 ? ` — 필요경비 추정 ${won(v.cases[0].est.total)}(취득세 ${won(v.cases[0].est.tax)}·중개보수 ${won(v.cases[0].est.broker)})을 뺀 값` : ''}`, head: ['팔 값', '양도차익', v.cases.some(c => c.taxNb != null) ? '양도세 등 — 사업용 토지' : '양도세 등(지방소득세 포함)'].concat(v.cases.some(c => c.taxNb != null) ? ['비사업용 토지면(+10%p)'] : []), rows: v.cases.map(c => [`${won(c.salep)} (산 값의 ${c.times}배)`, c.gain != null ? won(c.gain) : '-', c.tax != null ? won(c.tax) : '-'].concat(v.cases.some(x => x.taxNb != null) ? [c.taxNb != null ? won(c.taxNb) : '-'] : [])) };
        if (dupTbl(msg.hy.tbl, msg.hy.t)) msg.hy.t = stripDupMd(msg.hy.t, msg.hy.tbl);   // AI 가 같은 매도가별 표를 글로 다시 그리면 뺌(12/26 양평 — 표가 두 번)
        msg.hy.assume = (msg.hy.assume || []).concat([v.cond_note, v.exp_note].filter(Boolean));
        if (v.watch_note && String(msg.hy.t || '').indexOf('비사업용') < 0) msg.hy.t = String(msg.hy.t || '').replace(/\s+$/, '') + '\n\n' + v.watch_note; } }   // 놓치기 쉬운 조건은 답에 한 줄로   // 시세 질문이면 첫 문장에 대표값(기간·건수·가운데값·가장 최근 계약) 고정
    const pr0 = (r.results || []).filter(x => x && x.tool === 'parcel_info' && x.r && x.r.parcelSt).pop(), pst = pr0 ? pr0.r.parcelSt : null;
    if (pr0 && pr0.r.parcelAsk && !/[?？]/.test(String(msg.hy.t || '').trim().slice(-200))) msg.hy.t = String(msg.hy.t || '').replace(/\s+$/, '') + '\n\n' + pr0.r.parcelAsk;   // 정확도를 높일 질문 하나는 끝에
    return { msgs: [msg], hst: pst || hst || null, trace: { chat: 1, provider: 'server', live: true, won: r.won, tier: r.tier, model: r.model, rounds: r.rounds, dropped: r.dropped, fixed: r.fixed || 0, dropped0: r.dropped0 || [], tools: r.results.map(x => x.tool), pick: r.pick, res: r.results.map(x => ({ tool: x.tool, args: x.args, r: x.r })).concat((r.cands || []).filter(c => !r.results.some(x => x.pre && x.tool === c.tool && JSON.stringify(x.args) === JSON.stringify(c.args))).map(c => ({ tool: c.tool, args: c.args, r: c.r, cand: 1 }))), lat: r.lat || null, pre: r.results.filter(x => x.pre).length, cand: (r.cands || []).length } };   // v18 lat(서버 왕복별 ms·도구 ms·미리 계산 ms)·pre(미리 계산으로 붙인 도구 수)   // v101 res: 도구 결과(두 AI 실제 AI 시험 채점 — 숫자 근거 대조용, 화면에는 안 보임)
    } catch (e) { try { if (root.console) console.error('[집예보 비서] 답 다듬기 오류', e); } catch (x) {} return { msgs: [{ who: 'bot', hy: { kind: 'ai', t: card.length ? noSelfDeny(r.text) : r.text, links: [], asOf: [], assume: [], src: [] } }], hst: hst || null, trace: { chat: 1, provider: 'server', live: true, won: r.won, tier: r.tier, model: r.model, rounds: r.rounds, postErr: String((e && e.message) || e).slice(0, 160), tools: (r.results || []).map(x => x && x.tool).filter(Boolean) } }; }
  }

  /** 도구 표와 AI 본문 표가 같은 대상을 두 번 보여 주는지(engine #333 처분 B8 · #489 대전 — 규칙 표 + AI 표가 같은 단지 목록): 도구 표 첫 칸 이름 중 2곳 이상(또는 전부)이 AI 본문 마크다운 표 줄에 있으면 true */
  function dupTbl(tbl, text) {
    if (!tbl || !Array.isArray(tbl.rows) || !tbl.rows.length) return false;
    const rows = String(text || '').split('\n').filter(l => /^\s*\|.*\|\s*$/.test(l) && !/^\s*\|[\s:|-]+\|\s*$/.test(l));
    if (rows.length < 2) return false;
    const nz = x => String(x || '').replace(/\*\*/g, '').replace(/\([^)]*\)/g, '').replace(/[\s·›>]/g, ''), body = rows.map(nz).join('\n');
    const names = tbl.rows.map(r => { const w = String(r && r[0] || '').replace(/^\d+\.\s*/, '').replace(/\([^)]*\)/g, '').trim().split(/\s+/); const last = w.pop() || ''; return nz(last.length >= 3 ? last : (w.pop() || '') + last); }).filter(x => x.length >= 3);   // 첫 칸의 단지 이름(앞 순위 번호·구·동 빼고 마지막 낱말)
    const hit = names.filter(n => body.indexOf(n) >= 0 || body.indexOf(n.slice(0, Math.max(3, Math.min(8, n.length)))) >= 0).length;
    return hit >= Math.min(2, names.length);
  }
  /** 같은 단지를 다룬 AI 본문 마크다운 표(와 바로 위 '정렬:' 줄)를 뺌 — 도구 표(검증된 숫자·정렬 기준·화면 맨 앞 자리)를 하나만 남김(engine #333 처분 B8 · 12/23 매트릭스 2회차: 송파 순위 표가 거래 표 뒤로 밀림) */
  /* AI 가 계산표(calcView)와 같은 금액을 본문 표로 또 쓰면 뺌(운영 12/23 '해운대 오피스텔 3억 취득세' — 계산표 + '세금 구성' 표 두 개). 표의 금액 칸이 2개 이상이고 모두 계산표에 있을 때만 */
  function stripCalcDupMd(text, cvs) {
    const norm = x => String(x == null ? '' : x).replace(/[\s*]/g, ''), have = [];
    (cvs || []).forEach(c => c && [].concat(c.result ? [c.result] : [], c.rows || [], c.inputs || []).forEach(x => x && have.push(norm(x.value))));
    const L = String(text || '').split('\n'), isRow = l => /^\s*\|.*\|\s*$/.test(l), out = [];
    for (let i = 0; i < L.length; i++) {
      if (!isRow(L[i])) { out.push(L[i]); continue; }
      let j = i; while (j < L.length && isRow(L[j])) j++;
      const money = [].concat(...L.slice(i, j).map(l => l.split('|').map(norm))).filter(c => /^-?[\d,.]+(억|만)?[\d,]*(만)?원$/.test(c) || /^-?\d[\d,]*억(\d[\d,]*만)?원$/.test(c));
      const dup = money.length >= 2 && money.every(c => have.some(h => h.indexOf(c) >= 0));
      if (dup) { while (out.length && !out[out.length - 1].trim()) out.pop(); if (out.length && /^\s*(?:#{1,4}\s*|\*\*)?[^|]{0,20}(?:\*\*)?\s*$/.test(out[out.length - 1]) && !/[.?!요다]$/.test(out[out.length - 1].trim())) out.pop(); }
      else out.push(...L.slice(i, j));
      i = j - 1;
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n');
  }
  function stripDupMd(text, tbl) {
    const L = String(text || '').split('\n'), isRow = l => /^\s*\|.*\|\s*$/.test(l), out = [];
    for (let i = 0; i < L.length; i++) {
      if (!isRow(L[i])) { out.push(L[i]); continue; }
      let j = i; while (j < L.length && isRow(L[j])) j++;
      const block = L.slice(i, j).join('\n');
      if (dupTbl(tbl, block)) { while (out.length && !out[out.length - 1].trim()) out.pop(); if (out.length && /^\s*(?:\*\*)?\s*정렬\s*[:：]/.test(out[out.length - 1])) out.pop(); }
      else out.push(...L.slice(i, j));
      i = j - 1;
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n');
  }
  /* ---------- 최근 거래 자동 덧붙임(calc #411) ----------
     도구 인자의 종류 → 공용 목록 종류(assets/trade-list.js KINDS). 토지·공장·상권 임대·청약은 개별 계약 공개 목록이 없거나(토지) 거래가 아니라(청약) 붙이지 않음 */
  const TRADE_KIND = {
    trade_volume: { apt: 'apt', villa: 'villa', off: 'offi', shop: 'comm', building: 'bldg', house: 'house', house_rent: 'hrent', presale: 'presale', bunyang: 'presale', ipju: 'presale' },
    nonres_rank: { building: 'bldg', shop: 'comm', offi: 'offi', villa: 'villa', house: 'house' },
    region_rank: { '': 'apt' }, price_trend: { '': 'apt' }, villa_gap: { '': 'villa' }
  };
  async function autoTrades(results, E, months, q) {
    const L = TLS(), AR = ARK(); if (!L || !AR || !E || !E.loadAux) return null;
    /* 질문과 관계없는 거래 표 막기(12/25 사용자 점검 #654-5: 가평 '땅값만 따로 알려줘'·'?'에 '가평군 아파트 기간별 거래' 표가 붙던 것):
       질문 글이 있으면 ① 글자가 거의 없는 말('?'·'응')에는 붙이지 않고 ② 질문이 말한 부동산 종류와 표 종류가 다르면 붙이지 않음 */
    if (q != null) { const qs = String(q || ''), core = qs.replace(/[^가-힣A-Za-z0-9]/g, '');
      if (core.length < 3 && !/^(응|네|예|어|그래|좋아|ㅇㅇ)/.test(core)) return null;   // '응·네'는 바로 앞 제안(거래 흐름 볼까요?)에 대한 답 — 그대로
      q = qs; }
    const R = (results || []).filter(x => x && x.tool);
    if (R.some(x => x.tool === 'cy_scores' || x.tool === 'chungyak')) return null;   // 청약 답에는 매매 거래 표를 붙이지 않음(대표 12/20 정정)
    let hit = R.filter(x => x.r && x.r.ok && TRADE_KIND[x.tool]).map(x => ({ x, k: TRADE_KIND[x.tool][String((x.args || {}).kind || '')] })).filter(o => o.k).pop();
    /* 시세 도구(market_lookup — 짧은 질문 q 하나)도 지역·종류가 분명하면 같은 최근 거래 표(engine #333 매트릭스 3회차: '삼산동 아파트 최근 실거래 알려줘'에 표 0개 — #411 거래 답 원칙) */
    if (!hit) { const m = R.filter(x => x.tool === 'market_lookup' && x.r && x.r.ok && x.args && x.args.q).pop();
      if (m) { const q = String(m.args.q), rent = /(전세|월세|전월세|임대)/.test(q);
        const k = /오피스텔/.test(q) ? (rent ? 'orent' : 'offi') : /(빌라|다세대|연립)/.test(q) ? (rent ? 'vrent' : 'villa') : /(단독|다가구)/.test(q) ? (rent ? 'hrent' : 'house') : /(상가|건물|빌딩|토지|땅|공장|창고|분양권|입주권)/.test(q) ? '' : (rent ? 'rent' : 'apt');
        const dm = /([가-힣]{1,6}\d?(?:동|읍|면|가))(?=\s|$)/.exec(q.replace(/(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)\S*\s*/, ''));
        if (k) hit = { x: { tool: 'market_lookup', args: { region: q.replace(/(아파트|오피스텔|빌라|다세대|연립|단독주택|단독|다가구|매매|전세|월세|전월세|시세|실거래|최근|거래|가격|얼마|알려\s*줘|어때|요즘)\S*/g, ' ').replace(/\s+/g, ' ').trim(), dong: dm ? dm[1] : '' } }, k }; } }
    if (!hit) return null;
    if (q != null) { const said = KIND_SAID.filter(([re]) => re.test(q)).reduce((a, [, ks]) => a.concat(ks), []); if (said.length && said.indexOf(hit.k) < 0) return null; }
    /* 묻지 않은 거래 종류는 붙이지 않음(#654 값 일치 2차 12/27: '청주 흥덕구 오피스텔 전세'에 매매 표·매매 최근 5건이 붙던 것) — 전세·월세만 물으면 전월세 표만, 매매만 물으면 매매 표만 */
    if (q != null) { const RENT_K = { rent: 1, orent: 1, vrent: 1, hrent: 1 }, rq = /(전세|월세|전월세|보증금|임대료|세입)/.test(q), sq = /(매매|매수|매도|사면|살\s*때|집값|팔|실거래가|수익률|갭)/.test(q);
      if (rq && !sq && !RENT_K[hit.k]) return null; if (sq && !rq && RENT_K[hit.k]) return null; }
    return tradesFor(hit.k, Object.assign({}, hit.x.args || {}, months ? { months } : {}), E);
  }
  /* 질문 속 부동산 종류 → 붙여도 되는 거래 표 종류(trade-list KINDS 열쇠) */
  const KIND_SAID = [[/(땅|토지|임야|농지|대지|전원주택|집\s*지)/, ['land']], [/(상가|사무실|구분\s*상가)/, ['comm']], [/(건물|빌딩|꼬마)/, ['bldg']], [/(공장|창고)/, ['factory']],
    [/(단독|다가구)/, ['house', 'hrent']], [/(빌라|다세대|연립)/, ['villa', 'vrent']], [/오피스텔/, ['offi', 'orent']], [/(분양권|입주권)/, ['presale']], [/아파트/, ['apt', 'rent']]];
  /** 종류(trade-list KINDS)·지역(region)·동(dong) → 최근 거래 표 묶음(기간별 거래 수·중간값 + 최근 계약) | null — 도구 area_trades 도 같은 함수(engine #333 실거래 도구화) */
  async function tradesFor(k, a, E) {
    const L = TLS(), AR = ARK(); if (!L || !AR || !E || !E.loadAux || !L.KINDS[k]) return null;
    const ix = E.ix || (E.ixP ? await Promise.resolve(E.ixP()).catch(() => null) : null); if (!ix) return null;
    const hit = { k };
    let code = /^\d{5}$/.test(String(a.code || '')) ? String(a.code) : '';
    if (!code) { const rg = AR.regionOf(String(a.region || '') + ' ' + String(a.dong || ''), ix); if (rg && rg.kind === 'sgg' && Array.isArray(rg.codes) && rg.codes.length === 1) code = rg.codes[0];
      else if (rg && rg.kind === 'sido') { const cs = Object.keys(ix.sgg || {}).filter(c => (ix.sgg[c] || {}).sido === rg.name); if (cs.length === 1) code = cs[0]; } }   // 시·군·구가 하나뿐인 시·도(세종)
    /* 구가 여럿인 시 + 동('전주시 효자동'): 법정동 사전으로 그 동(효자동1가… 포함)이 있는 구 하나로(12/26 연속 대화) */
    if (!code && a.dong) { const rg = AR.regionOf(String(a.region || ''), ix), cs = rg && rg.kind === 'sgg' && Array.isArray(rg.codes) ? rg.codes : [];
      if (cs.length > 1) { const B = root.JDJ_BJD || (E.bjd ? await Promise.resolve(E.bjd()).catch(() => null) : null) || (typeof require === 'function' ? (() => { try { return require('./bjd.json'); } catch (e) { return null; } })() : null);
        const ent = B && B.d ? (Array.isArray(B.d) ? B.d : Object.entries(B.d)) : [], st = String(a.dong).trim().replace(/동$/, '');
        const hitC = st.length >= 2 ? cs.filter(c => ((ent.find(x => String(x[0]) === String(c)) || [])[1] || []).some(d => String(d).indexOf(st) === 0)) : [];
        if (hitC.length === 1) code = hitC[0]; } }
    if (!code) return null;   // 시·도 전체·여러 구는 목록이 너무 넓어 붙이지 않음(답의 순위 표가 대신)
    const K = L.KINDS[hit.k];
    /* 원자료 전체 연도별 파일(tx, calc #454)이 있는 종류는 같은 공용 읽기(loadTx)로 최근 1년 — 검색 화면(trades/)과 같은 자료 */
    /* 고객이 말한 기간(months — 대표 12/24 22:17 기간 고르기 단추·'최근 3년')만큼 연도 파일을 받음(기본 최근 1년 = 작년 1월부터) */
    const mo = Math.round(+a.months) >= 1 && Math.round(+a.months) <= 120 ? Math.round(+a.months) : 0, from0 = '' + (new Date().getFullYear() - Math.max(1, Math.ceil(mo / 12))) + '0101';
    let all = (K.tx || K.silv) && L.loadTx ? await L.loadTx(hit.k, code, { getJ: p => Promise.resolve(E.loadAux(p)).catch(() => null), from: from0 }).catch(() => null) : null;
    if (!all || !all.length) {
      if (K.txOnly) return null;
      const [d1, d2] = await Promise.all([E.loadAux(K.file(code)), K.file2 ? E.loadAux(K.file2(code)) : null, K.sup && L.preSupply ? L.preSupply(code, p => Promise.resolve(E.loadAux(p))) : null]);
      if (!d1) return null;
      all = L.rowsOf(hit.k, d1, d2);
    }
    const dong = /^[가-힣0-9]{1,10}[동리가로읍면]$/.test(String(a.dong || '').trim()) ? String(a.dong).trim() : '';
    let rows = L.filter(all, { dong });
    /* '효자동'처럼 법정동이 '효자동1가·2가…'로 나뉜 곳은 그 이름으로 시작하는 동을 모두(12/26 연속 대화: '전주 효자동 단독' 0건 → 구 전체로 답하던 것) */
    if (dong && !rows.length) { const st = dong.replace(/동$/, ''), ds = [...new Set(all.map(r => r.dong).filter(d => d && st.length >= 2 && String(d).indexOf(st) === 0))]; if (ds.length && ds.length <= 8) rows = L.filter(all, { dong: ds.join(',') }); }
    if (a.raw) return { code, gu: ((ix.sgg || {})[code] || {}).name || '', sd: ((ix.sgg || {})[code] || {}).sido || '', all, rows, dong };
    if (!rows.length) return null;
    /* 셀 수 있는 첫 날: 연도 파일은 받은 첫 해 1월 1일(자료 시작이 더 늦으면 그날), 공개 파일은 가장 오래된 계약 달의 1일 — 고른 기간이 더 길면 표에 'O부터 센 값'으로 밝힘 */
    const fst = all.tx ? String(all.tx.first || '') : '', od = all.length ? String(all[all.length - 1].date || '') : '';
    const loadedFrom = all.tx ? (fst > from0 ? fst : from0) : (od ? od.slice(0, 6) + '01' : '');
    /* 기간 끝 날 = 공개 자료 끝 날(검색 화면 trades/ 와 같음 — 연도 파일 색인의 to, 없으면 그 시·군·구 전체에서 가장 최근 계약일). 동 안 마지막 계약일부터 세면
       '최근 1년'이 화면과 달라지던 것(#654 값 일치 점검 C: 개포동 단독 AI 12건 · 검색 화면 11건) */
    const t1 = String((all.tx && all.tx.last) || '').replace(/\D/g, ''), t2 = String((all[0] && all[0].date) || '').replace(/\D/g, ''), to = t1 > t2 ? t1 : t2;   // 색인 끝 날과 실제 가장 최근 계약 중 늦은 날
    return L.groups(hit.k, rows, { g: code, gu: ((ix.sgg || {})[code] || {}).name || '', dong, months: mo || undefined, loadedFrom, to: /^\d{8}$/.test(to) ? to : undefined });
  }
  /** 지역 매매·전월세 짝 통계(engine #333 12/23 — 오피스텔 수익률·빌라 전세 안전·전세가율 높은 곳): 같은 시·군·구(·동)의 최근 1년 매매 중간값과 전세·월세 중간값 → 전세가율·단순 수익률.
      mode 'rank' 는 동별(아파트는 단지별) 전세가율 높은 순. 면적대(area ±15%)를 주면 그 면적만. 모두 공개 실거래 값 그대로의 중간값 — 추정 없음 */
  /* 대표 12/24 22:05 공통 원칙(ChatGPT 12/25 00:33 반례 반영): 지표별로 — 최근 1년 매매·전월세 중간값은 그대로 두고, 전세가율·수익률의 같은 건물 짝이 1년에 없으면
     그 지표만 최근 3년 짝으로 '참고' 계산(기간·짝 수를 같은 값에서 표·근거 모두에). 1년·3년 모두 거래가 없고 동을 물었으면 시·군·구 전체로(밝힘) */
  async function leaseStats(kind, a, E) {
    let r = await leaseStats1(kind, a, E, 1), note = '';
    if (r && r.mode === 'stat' && !r.empty && (r.o.ratio == null || r.o.yld == null)) {
      const r3 = await leaseStats1(kind, a, E, 3);
      if (r3 && r3.mode === 'stat' && !r3.empty) {
        const o = r.o, o3 = r3.o;
        if (o.ratio == null && o3.ratio != null) { o.ratio = o3.ratio; o.rb = o3.rb; o.ratioY = 3; }
        if (o.yld == null && o3.yld != null) { o.yld = o3.yld; o.yb = o3.yb; o.yldY = 3; }
        if (o.ratioY || o.yldY) r = relabel(r, kind, a);
      }
    }
    if (r && r.empty && a.mode !== 'rank') { const r3 = await leaseStats1(kind, a, E, 3); if (r3 && !r3.empty) { r = r3; note = '최근 1년에는 매매·전월세가 신고되지 않아 최근 3년 거래로 계산했어요'; } }
    if (r && r.empty && a.dong) { const rg = await leaseStats(kind, Object.assign({}, a, { dong: '' }), E); if (rg && !rg.empty) { r = rg; note = `${a.dong}에는 최근 3년 매매·전월세가 함께 신고된 거래가 없어 ${rg.where} 전체로 보여 드려요`; } }
    if (r && !r.empty && note) { r.note = note; r.basis = note + ' · ' + r.basis; if (r.tbl) r.tbl.cap = note + ' — ' + r.tbl.cap; }
    return r;
  }
  /** 표·근거를 o(값·기간·짝 수) 하나에서 다시 만듦 — 표 제목·근거·AI 근거가 서로 다른 기간·조건을 말하지 않게 */
  function relabel(r, kind, a) {
    const o = r.o, won = (TLS() || {}).won || (v => v + '만 원');
    const tag = (Y, n) => `${Y === 3 ? '최근 3년 짝' : '최근 1년 짝'} ${n}곳${n < 3 ? ' — 참고' : ''}`;
    r.tbl.rows = r.tbl.rows.map(row => /^전세가율/.test(row[0]) ? [`전세가율(같은 건물 짝${o.ratioY === 3 ? ', 최근 3년' : ''})`, o.ratio != null ? `${o.ratio}%` : '-', tag(o.ratioY || 1, o.rb)]
      : /^단순 수익률/.test(row[0]) ? [`단순 수익률(연, 같은 건물 짝${o.yldY === 3 ? ', 최근 3년' : ''})`, o.yld != null ? `${o.yld}%` : '-', tag(o.yldY || 1, o.yb)] : row);
    const w = [o.ratioY === 3 ? `전세가율은 최근 1년에 같은 건물 매매·전세 짝이 없어 최근 3년 짝 ${o.rb}곳으로 계산(참고)` : '', o.yldY === 3 ? `수익률은 최근 1년에 짝이 없어 최근 3년 짝 ${o.yb}곳으로 계산(참고)` : ''].filter(Boolean).join(' · ');
    if (w) { r.basis = r.basis + ' · ' + w; r.tbl.cap = r.tbl.cap + ` · ${w}`; r.wide = w; }
    return r;
  }
  async function leaseStats1(kind, a, E, years) {
    const SK = { apt: ['apt', 'rent', '아파트'], villa: ['villa', 'vrent', '빌라(연립·다세대)'], offi: ['offi', 'orent', '오피스텔'] }[kind]; if (!SK) return null;
    const L = TLS(); if (!L) return null;
    const TF = (E && typeof E.tradesFor === 'function') ? E.tradesFor : tradesFor;   // 시험에서 거래 목록을 넣어 계산만 확인(독립 검토 12/25 반례 재현)
    const [S, R] = await Promise.all([TF(SK[0], Object.assign({}, a, { raw: 1 }), E), TF(SK[1], Object.assign({}, a, { raw: 1 }), E)]);
    if (!S || !R) return null;
    /* 기간 = 공개 자료 끝 날부터 1년(검색 화면·area_trades 와 같은 기준 — #654 값 일치 점검 B: 개포동 빌라 187건(오늘부터)·203건(자료 끝부터)이 한 답에 함께 나오던 것) */
    const endOf = X => String((X && X.all && X.all.tx && X.all.tx.last) || (X && X.all && X.all[0] && X.all[0].date) || '').replace(/\D/g, '');
    const today = endOf(S) || String(E.today || '').replace(/-/g, '') || new Date().toISOString().slice(0, 10).replace(/-/g, ''), PF = L.periodFrom;
    const from = PF ? String(PF(today, (years || 1) * 12)).replace(/\D/g, '') : String(+today.slice(0, 4) - (years || 1)) + today.slice(4, 8);
    /* 전월세는 전월세 자료 끝 날부터 1년(매매와 자료 끝 날이 다름 — 같은 답의 전월세 표와 건수가 달라지던 것, #654 2차 12/27 청주 흥덕구 오피스텔) */
    const rEnd = endOf(R) || today, rFrom = PF ? String(PF(rEnd, (years || 1) * 12)).replace(/\D/g, '') : from;
    const ar = +a.area > 0 ? +a.area : 0, inA = r => !ar || (r.area >= ar * 0.85 && r.area <= ar * 1.15), dd = r => String(r.date || '').replace(/\D/g, ''), recent = r => dd(r) >= from && dd(r) <= today, recentR = r => dd(r) >= rFrom && dd(r) <= rEnd;
    const sale = S.rows.filter(r => r.amt > 0 && recent(r) && inA(r)), rent = R.rows.filter(r => r.dep != null && recentR(r) && inA(r));
    const jeon = rent.filter(r => !(r.mon > 0)), wol = rent.filter(r => r.mon > 0);
    const med = L.med, won = L.won || (v => v + '만 원');
    /* 전세가율·수익률은 같은 건물(같은 동·같은 이름)의 매매와 전세·월세를 짝지어 ㎡당으로 — 지역 전체 중간값끼리 나누면 신축 전세와 오래된 매매가 섞여
       '전세가율 141%·231%'가 나오던 것(12/23 시험). 건물별 값의 가운데 값을 지역 값으로, 짝지은 건물 수를 함께 */
    const mdn = v => { if (!v.length) return null; const x = v.slice().sort((p, q) => p - q), n = x.length; return n % 2 ? x[(n - 1) / 2] : (x[n / 2 - 1] + x[n / 2]) / 2; };
    const bk = r => `${r.dong}|${String(r.name || '').replace(/\s/g, '')}` + (kind === 'apt' ? '|' + Math.round(r.area) : '');   // 아파트는 같은 단지·같은 면적끼리
    const pair = (sl, jl, wl) => { const B = new Map(); const add = (l, f) => l.forEach(r => { if (!(r.area > 0) || !String(r.name || '').trim()) return; (B.get(bk(r)) || B.set(bk(r), { s: [], j: [], w: [] }).get(bk(r)))[f].push(r); });
      add(sl, 's'); add(jl, 'j'); add(wl, 'w'); const rs = [], ys = [];
      B.forEach(b => { const sp = mdn(b.s.map(r => r.amt / r.area)); if (!sp) return; const jp = mdn(b.j.map(r => r.dep / r.area)); if (jp) rs.push(jp / sp);
        const wm = mdn(b.w.map(r => r.mon / r.area)), wd = mdn(b.w.map(r => r.dep / r.area)) || 0; if (wm && sp > wd) ys.push(wm * 12 / (sp - wd)); });
      return { rb: rs.length, yb: ys.length, ratio: rs.length >= 1 ? Math.round(mdn(rs) * 1000) / 10 : null, yld: ys.length >= 1 ? Math.round(mdn(ys) * 1000) / 10 : null, thin: rs.length < 3 || ys.length < 3 }; };   // 대표 12/24 22:05: 건수가 적어도 숨기지 않고 짝지은 건물 수와 함께(3곳 미만은 참고)
    const one = (sl, jl, wl) => Object.assign({ n: sl.length, jn: jl.length, wn: wl.length, sale: med(sl.map(r => r.amt)), jeonse: med(jl.map(r => r.dep)), wdep: med(wl.map(r => r.dep)), wmon: med(wl.map(r => r.mon)) }, pair(sl, jl, wl));
    const sdS = /광주/.test(String(S.sd || '')) ? '광주' : String(S.sd || '').replace(/(특별자치시|특별자치도|특별시|광역시|통합특별시|도)$/, '').replace(/^(충청|전라|경상)(북|남)$/, (m, x, y) => x[0] + y).slice(0, 2);
    const where = [/^[동서남북중]구$/.test(S.gu) || /^[가-힣]{1,2}구$/.test(S.gu) ? sdS + ' ' + S.gu : S.gu, S.dong].filter(Boolean).join(' '), band = ar ? ` · 전용 ${Math.round(ar * 0.85)}~${Math.round(ar * 1.15)}㎡` : '';
    const basis = `${where} ${SK[2]} 최근 ${years > 1 ? years + '년' : '1년'}(매매 ${from.slice(0, 4)}.${from.slice(4, 6)}.${from.slice(6, 8)}~${today.slice(0, 4)}.${today.slice(4, 6)}.${today.slice(6, 8)}${rEnd !== today ? ` · 전월세 ${rFrom.slice(0, 4)}.${rFrom.slice(4, 6)}.${rFrom.slice(6, 8)}~${rEnd.slice(0, 4)}.${rEnd.slice(4, 6)}.${rEnd.slice(6, 8)}` : ''} 계약) 국토교통부 매매·전월세 실거래 중간값${band} — 전세가율·단순 수익률은 같은 건물(단지)의 매매와 전세·월세를 짝지어 전용 ㎡당으로 계산한 건물별 값의 가운데 값(짝 수를 함께 — 3곳 미만은 참고), 수익률 = 월세 × 12 ÷ (매매 − 월세 보증금), 세금·관리비·공실 빼기 전`;
    if (a.mode === 'rank') {
      const key = r => kind === 'apt' ? `${r.dong} ${r.name}` : r.dong, G = new Map();
      sale.forEach(r => { const k = key(r); if (!k.trim()) return; (G.get(k) || G.set(k, { s: [], j: [], w: [] }).get(k)).s.push(r); });
      jeon.forEach(r => { const g = G.get(key(r)); if (g) g.j.push(r); }); wol.forEach(r => { const g = G.get(key(r)); if (g) g.w.push(r); });
      const list = [...G.entries()].map(([k, g]) => Object.assign({ name: k }, one(g.s, g.j, g.w))).filter(x => x.ratio != null).sort((x, y) => y.ratio - x.ratio).slice(0, 10);
      if (!list.length) return { empty: true, basis };
      return { mode: 'rank', where, list, basis, tbl: { cap: `${where} ${SK[2]} 전세가율 높은 ${kind === 'apt' ? '단지' : '동'} — 전세가율 높은 순(같은 건물 매매·전세 짝 수 함께 — 3곳 미만은 참고)${band}`, sort_basis: '전세가율 높은 순',
        head: [kind === 'apt' ? '단지' : '동', '매매 중간값', '전세 중간값', '전세가율', '거래 수(매매·전세)'], rows: list.map((x, i) => [`${i + 1}. ${x.name}`, won(x.sale), won(x.jeonse), `${x.ratio}%`, `${x.n}·${x.jn}건 · 짝 ${x.rb}${kind === 'apt' ? '개 면적' : '곳'}`]) } };
    }
    const o = one(sale, jeon, wol);
    if (!o.n && !rent.length) return { empty: true, basis };
    return { mode: 'stat', where, o, basis, tbl: { cap: `${where} ${SK[2]} 매매·전월세 중간값(최근 ${years > 1 ? years + '년' : '1년'} ${from.slice(0, 4)}.${from.slice(4, 6)}.${from.slice(6, 8)}~${today.slice(0, 4)}.${today.slice(4, 6)}.${today.slice(6, 8)} 계약${band})`, head: ['항목', '값', '거래 수'],
      rows: [['매매 중간값', o.sale != null ? won(o.sale) : '-', `${o.n}건`], ['전세 중간값', o.jeonse != null ? won(o.jeonse) : '-', `${o.jn}건`], ['월세(보증금·월세) 중간값', o.wmon != null ? `${won(o.wdep || 0)} · 월 ${won(o.wmon)}` : '-', `${o.wn}건`], ['전세가율(같은 건물 짝)', o.ratio != null ? `${o.ratio}%` : '-', `짝 ${o.rb}곳${o.rb && o.rb < 3 ? ' — 참고' : ''}`], ['단순 수익률(연, 같은 건물 짝)', o.yld != null ? `${o.yld}%` : '-', `짝 ${o.yb}곳${o.yb && o.yb < 3 ? ' — 참고' : ''}`]] } };
  }

  /* ---------- 전체 ---------- */
  /** create({ gw(창구), E(엔진·자료), D(길잡이 자료 — 선택) }) → { route, handle } */
  /** 실제 AI 연결됨: 서버 창구(시험 코드·기기 번호 있음) + 서버가 live 라고 알려 줌(설정 칸 확인 srvLive 또는 마지막 요청이 실제 AI). 키·코드 없음(nokey·nocode·code)이면 아님 */
  function gwLive(gw) {
    if (!gw || !gw.cfg || gw.cfg.on === false || gw.cfg.provider !== 'server') return false;
    const ad = gw.adapter ? gw.adapter() : null, st = gw.state || {};
    if (!ad || !ad.ready || !ad.ready(gw.cfg)) return false;
    if (st.why && { nokey: 1, nocode: 1, code: 1 }[st.why]) return false;
    return st.srvLive === true || st.live === true;
  }
  /** 서버가 future_plans 도구를 받는지(llmStatus 의 tools — v87~) */
  function futureLive(gw) { const st = (gw && gw.state) || {}; return Array.isArray(st.srvTools) && st.srvTools.indexOf('future_plans') >= 0; }
  /** 이름이 여러 곳인 지역만 말한 부동산 질문('광주'·'광주시' → 광주광역시·경기 광주시, '고성' → 강원·경남, '중구' → 여러 광역시) → 고르기 말풍선(hy ask) | null.
      앞 사용자 말(info.turns)과 합쳐 한 곳으로 정해지면 null. 고르기 단추는 같은 질문을 그 이름으로 다시(^q:) */
  const GJ_TOPIC = /(시세|아파트|오피스텔|빌라|다세대|연립|상가|건물|빌딩|집|전세|월세|전월세|매매|살\s*수|사고|추천|얼마|거래|땅|토지|단독|다가구|원룸|투룸|분양|청약|재개발|재건축|대출|취득세|양도세|수익률|임대)/;
  const AMB_ASK_RX = /^‘[^’]+’(은|는) .+(두 곳|여러 곳)/;   // 아래 말풍선 첫 말(다음 말이 짧은 답이면 원래 질문에 이어 붙임)
  function ambName(ex) { return ex && ex.cityChoice && ex.cityChoice.amb ? String(ex.cityChoice.name || '') : ''; }
  function gwangjuAsk(t, info, E) {
    const G = (E && E.G) || GC(); if (!G || !G.extract || !GJ_TOPIC.test(t)) return null;
    const ctx = { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] }; if (!ctx.sgg.length) return null;
    const X = q => { try { return G.extract(q, ctx); } catch (e) { return null; } };
    const ex = X(t), nm = ambName(ex); if (!nm || ex.region) return null;
    const cc = ex.cityChoice; if (!cc.gj && !/(군|구)$/.test(nm)) return null;
    const us = ((info && info.turns) || []).filter(x => x && x.r === 'u' && x.t).map(x => String(x.t)).slice(-4);
    if (us.length) { const ej = X(us.concat([t]).join(' ')); if (ej && (ej.region || (ej.cityChoice && !ej.cityChoice.amb))) return null; }
    if (cc.gj && us.some(u => /(광주\s*광역\s*시|광역\s*시|경기|곤지암|오포|초월|퇴촌|전남\s*광주|광주\s*(동구|서구|남구|북구|광산구))/.test(u))) return null;
    const opts = cc.gj ? ['광주광역시', '경기 광주시'] : (cc.lab || []).slice(0, 5);
    if (opts.length < 2) return null;
    const bare = nm.replace(/(시|군)$/, ''), rw = lab => cc.gj ? t.replace(/광주\s*시(?![가-힣])|광주(?!\s*(광역|시청))/, lab) : t.replace(new RegExp(nm + '|' + bare), lab);
    const where = cc.gj ? '광주광역시와 경기 광주시 두 곳' : `${opts.join(' · ')} 여러 곳`;
    return { hy: { kind: 'ask', t: `‘${cc.gj ? '광주' : nm}’${(w => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c < 11172 && c % 28 ? '은' : '는'; })(cc.gj ? '광주' : nm)} ${where}이 있어요. 어느 곳에서 찾을까요?`, why: '이걸 여쭤보는 이유: 같은 이름이라도 곳마다 거래 자료와 시세가 완전히 달라서, 한 곳으로 짐작해 답하면 숫자가 틀려져요',
      quick: opts.map(o => ['^q:' + rw(o), o]) } };
  }
  /** 판 값을 모를 때 매도가별 양도세 표의 필요경비 가정을 숫자로 밝힘(메인 12/26 재검증 — '2억에 사서 2억 4천' 필요경비 없이 414만 원인데 표는 248만 원: 추정 필요경비 1,118만 원을 뺀 값이라는 걸 답에 밝히지 않아 틀린 숫자로 보일 수 있었음) */
  async function noExpOf(x, y, T, E, base) {
    if (!x || !x.value || !x.value.exp_estimated || !base) return {};
    const b0 = Object.assign({}, base, { exp: 0 }); delete b0.exp_unknown; delete b0.nonbiz;
    const v = r => r && r.ok && r.value ? (r.value.total != null ? r.value.total : r.value.tax) : undefined;
    try { const [z, zz] = await Promise.all([T.run({ id: 'sc', tool: 'transfer_tax', args: b0 }, E), y && y.ok ? T.run({ id: 'sc', tool: 'transfer_tax', args: Object.assign({}, b0, { nonbiz: 'y' }) }, E) : null]);
      return { tax0: v(z), taxNb0: v(zz) }; } catch (e) { return {}; }
  }
  function expNoteOf(cases) {
    const c0 = (cases || [])[0], e = c0 && c0.est; if (!e || !(e.total > 0)) return '필요경비(살 때 취득세·중개보수)는 빼지 않았어요 — 영수증 금액을 알려 주시면 세금이 줄어요';
    const z = (cases || []).filter(c => c.tax0 != null).map(c => `${won(c.salep)}에 팔면 ${won(c.tax0)}${c.taxNb0 != null ? `(비사업용 ${won(c.taxNb0)})` : ''}`);
    return `표의 양도세는 살 때 취득세 ${won(e.tax)}·중개보수 상한 ${won(e.broker)} 등 필요경비 추정 ${won(e.total)}을 뺀 값이에요${z.length ? ` — 필요경비를 빼지 않으면 ${z.join(' · ')}` : ''}. 실제 영수증 금액을 알려 주시면 그 값으로 다시 계산해요.`;
  }
  /** 위 고르기에 짧게 답한 말('광주광역시'·'경기'·'강원') → 원래 질문에 그 이름을 넣은 문장(앞 대화의 다른 금액으로 찾지 않게 — 12/26 시험 '30억에 팔 거야' 뒤 '광주광역시'가 30억으로 찾던 것) */
  function ambReply(t, info) {
    const tu = ((info && info.turns) || []).filter(x => x && x.t), lb = tu.filter(x => x.r !== 'u').pop(), lu = tu.filter(x => x.r === 'u').pop();
    if (!lb || !lu || !AMB_ASK_RX.test(String(lb.t || '').trim()) || String(t).length > 16 || GJ_TOPIC.test(t)) return '';
    const q = String(lu.t || ''), m = /^‘([^’]+)’/.exec(String(lb.t).trim()), nm = m ? m[1] : '';
    if (!nm || q.indexOf(nm.replace(/(시|군)$/, '')) < 0) return '';
    const bare = nm.replace(/(시|군)$/, ''), a = String(t).trim().replace(/[.!?~]+$/, '').replace(/(?:으로|로|이요|요|에서)$/, '');
    if (/[0-9?]|[일이삼사오육칠팔구십]?\s*억|천\s*만|만\s*원|(살\s*만|사도|얼마|괜찮|적당|어때|어떨|할까|될까|비싸|싸요)/.test(String(t)) && a.indexOf(bare) < 0) return '';   // 고르기 대신 금액·판단을 물으면 지역 답이 아님(12/26 '이억 오천이면 살 만해?'를 원래 질문 앞에 붙여 다시 묻던 것)
    if (a.indexOf(bare) >= 0) return q.replace(nm === '광주' ? /광주\s*시(?![가-힣])|광주(?!\s*(광역|시청))/ : new RegExp(nm + '|' + bare), a);
    return a + ' ' + q;
  }
  /** 지번 + 상가 질문에 그 지번 구분상가 실거래(comm_price bldg)가 있나 */
  async function commLotHas(t, E) {
    if (!/(상가|사무실|점포|구분\s*상가)/.test(t) || /(공시|지목|용도\s*지역|건폐|용적|토지\s*이용|규제)/.test(t)) return false;
    const T = TL(), LT = root.JDJ_XLOT || (typeof require === 'function' ? (() => { try { return require('./asst-lot.js'); } catch (e) { return null; } })() : null), L0 = LT && LT.lotInText ? LT.lotInText(t) : null;
    if (!L0 || !T || !T.TOOLS.comm_price) return false;
    const G0 = (E && E.G) || GC(), ex0 = G0 && G0.extract ? G0.extract(t, { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] }) : null; if (!ex0 || !ex0.region || !ex0.region.code) return false;
    const cr = await T.run({ id: 'c', tool: 'comm_price', args: { code: ex0.region.code, region: ex0.region.name, dong: L0.dong, bldg: (L0.san ? '산 ' : '') + L0.main + (L0.sub ? '-' + L0.sub : '') } }, E).catch(() => null);
    return !!(cr && cr.ok && cr.value && /구분상가/.test(String(cr.value.head || '')));
  }
  /** 시세 질문 첫 문장 대표값(메인 12/26 — 개포동 빌라처럼 AI 가 순위 도구로 답하면 첫 문장에 대표값이 빠지던 것):
      거래 표(기간별 표 trade-list statsTable)의 최근 3개월(5건 미만이면 1년) 한 줄 + 최근 계약 표 첫 줄 → '○○ 최근 3개월(날짜~날짜 계약) N건 가운데값 X · 가장 최근 계약 날짜 금액'.
      단지 시세(recent_trades·market_lookup 첫 줄이 이미 있는 도구)·순위 질문·AI 첫 문단에 그 값이 이미 있으면 붙이지 않음 */
  const SISE_Q = /(시세|얼마|가격|매매가|전세가|실거래|보통)/, RANK_Q = /(비싼|싼\s|싼곳|싼데|저렴|순위|top|탑|높은|낮은|많은|제일|가장|추천|살\s*수\s*있)/i;
  function siseLead(t, hy, results) {
    if (!SISE_Q.test(t) || RANK_Q.test(t) || !hy || !Array.isArray(hy.tradeTables)) return '';
    /* 단지 시세(recent_trades): 첫 줄(head — 지도·내 집과 같은 3개월 값)이 AI 첫 문단에 없으면 그 줄을 맨 앞에(12/26 운영 '춘천 퇴계이안 84㎡ 시세'가 전세 값부터 말하던 것) */
    { const rt = (results || []).filter(x => x && x.tool === 'recent_trades' && x.r && x.r.ok && x.r.value && x.r.value.head).pop();
      if (rt) { const dl = dealOf(t), v0 = rt.r.value, hd = String(dl === 'jeonse' && v0.jeonseHead ? v0.jeonseHead : dl === 'wolse' && v0.wolseHead ? v0.wolseHead : dl === 'rent' && v0.jeonseHead ? v0.jeonseHead + (v0.wolseHead ? ' / ' + v0.wolseHead.replace(/^\S+\s+\S+\s+/, '') : '') : dl && dl !== 'sale' ? '' : v0.head), mm = /가운데값 ([\d억,천만 ]+원)|(\d+건)/.exec(hd);
        if (!hd) return ''; return mm && String(hd).length < 300 && String(hy.t || '').slice(0, 220).indexOf(String(mm[1] || mm[2]).trim()) < 0 ? hd.replace(/\s*$/, '') + '이에요.' : ''; } }
    if ((results || []).some(x => x && x.r && x.r.ok && /^(recent_trades|market_lookup|region_lease|danji_compare)$/.test(x.tool) && !(x.tool === 'region_lease' && Array.isArray(x.r.tradeTables)))) return '';   // region_lease 가 매매 거래 표(area_trades)로 바뀐 경우는 첫 문장 고정(12/26 '전주 덕진구 단독주택 시세'가 최근 1개월 값부터 말하던 것)
    const st = hy.tradeTables.find(g => g && /기간별 거래 수/.test(String(g.cap || '')) && Array.isArray(g.rows) && g.rows.length), lt = hy.tradeTables.find(g => g && /최근 계약/.test(String(g.cap || '')) && Array.isArray(g.rows) && g.rows.length);
    if (!st) return '';
    const n = row => +String(row[1] || '').split('\n')[0].replace(/[^\d]/g, '') || 0;
    const r3 = st.rows.find(x => /^최근 3개월/.test(String(x[0]))), r12 = st.rows.find(x => /^최근 1년/.test(String(x[0]))), row = r3 && n(r3) >= 5 ? r3 : (r12 && n(r12) ? r12 : r3);
    if (!row || !n(row)) return '';
    const per = String(row[0]).split('\n'), medTxt = String(row[2] || '').split('\n')[0], scope = String(st.cap).replace(/\s*기간별 거래 수·중간값\s*$/, '').replace(/ · /, ' ');
    if (!/\d/.test(medTxt) || String(hy.t || '').slice(0, 220).indexOf(medTxt) >= 0) return '';
    const mh = (st.head || [])[2] || '거래가 중간값', what = /전세/.test(mh) ? '전세 보증금 가운데값' : '가운데값';
    let last = ''; if (lt) { const h = lt.head || [], ai = h.findIndex(x => /(거래가|보증금)/.test(x)), mi = h.findIndex(x => /^월세/.test(x)), r0 = lt.rows[0];
      if (r0 && ai > 0) { const mv = mi > 0 ? String(r0[mi]).split('\n')[0] : ''; last = ` · 가장 최근 계약 ${String(r0[0]).split('\n')[0]} ${mi > 0 ? (/없음|전세/.test(mv) ? '전세 ' + String(r0[ai]).split('\n')[0] : `보증금 ${String(r0[ai]).split('\n')[0]} · 월 ${mv}`) : String(r0[ai]).split('\n')[0]}`; } }   // 전월세 줄은 전세·월세를 밝힘(월세 보증금 1,000만 원을 전세처럼 보이던 것)
    return `${scope} ${per[0]}(${per[1] || ''} 계약) ${n(row).toLocaleString('ko-KR')}건 ${what} ${medTxt}${last}이에요.`.replace('( 계약)', '');
  }
  /** 물은 거래 종류(한 곳에서 판정 — 첫 줄 고정·표 고르기 공통): 'jeonse'|'wolse'|'rent'(전월세)|'sale'|'' (12/26 P0 은마 '요즘 전세 거래 얼마'에 매매 첫 줄이 붙던 것) */
  function dealOf(t) { const s = String(t || ''), j = /(전세|보증금)/.test(s), w = /(월세|임대료|렌트)/.test(s), sl = /(매매|매수|매도|집값|팔|사려|살\s*때|실거래가)/.test(s);
    if (/전월세/.test(s) || (j && w)) return 'rent'; if (j && !sl) return 'jeonse'; if (w && !sl) return 'wolse'; return sl ? 'sale' : ''; }
  const JUDGE_Q = /(적당|적정|비싸|비싼\s*(가|건가|편|거)|싸(?:\s*[?？]|게|요|나|ㄴ가|다|지)|싼\s*(가|건가|편|거)|괜찮(은|아|나|을)|살\s*만|사도\s*(돼|될|되|괜찮)|가격\s*(어때|어떤가|어떄)|값\s*어때)/;   // 매물 값이 적당한지 묻는 말
  function create(o) {
    const gw = o.gw, E = o.E;
    const liveOn = () => typeof o.live === 'function' ? !!o.live() : gwLive(gw);
    /** handle(text, hst, info) → Promise<{ msgs, hst, trace } | { fallback: 이유 } | null>
        모든 답(실제 AI·규칙 경로·미래 계획)의 마지막 답 칸에 '조건 직접 입력해서 찾기'(cond)가 없으면 붙여요 — 맞는 화면이 없으면 길잡이(solve/) */
    async function handle(text, hst, info) {
      const o = await handle0(text, hst, info);
      /* 대표 12/17 14:20: 답은 계림4·학동4인데 단추는 '서동·도산7통 구역 정보'(지역 목록 앞 두 곳) → 답 글에 없는 구역·단지 이름의 '… 정보' 단추는 뺌 */
      try { if (o && Array.isArray(o.msgs)) o.msgs.forEach(m => { const h = m && m.hy; if (!h || h.kind !== 'ai' || !Array.isArray(h.links) || !h.t) return; const T0 = String(h.t).replace(/\s/g, '');
        h.links = h.links.filter(l => { const mm = /^(.+?)\s*구역 정보/.exec(String(l && l.t || '')); return !mm || T0.indexOf(mm[1].replace(/\s/g, '')) >= 0; }); }); } catch (e) {}
      try { if (o && Array.isArray(o.msgs)) addCond(o.msgs, String(text || '').trim(), o.hst, E); } catch (e) { /* 단추를 못 붙여도 답은 그대로 */ }
      return o;
    }
    /* 지번·도로명 주소 시세(대표 2026-12-21 20:37 '심각하다' — '회진리 ○○번지 시세'에 앞 대화 세금 카드가 끼고 '번지가 가려져' 답을 못 하던 것):
       다른 경로보다 먼저 assets/asst-parcel.js 로 공적 자료·같은 동네 실거래·추정 표를 만들고(AI 꺼져도 같은 표),
       실제 AI 가 켜져 있으면 그 표를 근거 후보로 AI 가 문장만 씀 — 앞 대화(매입가·매도가 등)는 보내지 않음(새 주소 = 새 질문) */
    async function parcelAnswer(t, info) {
      const AP = APC(); if (!AP) return null;
      const B = await AP.build(t, E).catch(() => null);
      if (!B) return null;
      if (B.rewrite) return { rewrite: B.rewrite, trace: { parcel: 'apt' } };
      const msg = B.msgs[0], tr = { parcel: 1, live: false, tools: ['parcel_info'], won: 0, fail: B.fail || '' };
      if (info.live && gw && gw.chat && B.pre && !B.fail) {
        const T = TL();
        try {
          const r = await Promise.race([gw.chat({ text: t, turns: [], pending: null, tools: T.NAMES, today: E.today, hq: '', known: '', ctab: '', pre: [B.pre], preMs: 0 },
            async name => name === 'parcel_info' ? B.pre.r : { ok: false, why: 'skip', need: ['이미 받은 parcel_info 후보 결과(표 4개)로만 답하세요'] }), new Promise(res => setTimeout(() => res(null), +(o.parcelWait || 25000)))]);
          if (r && r.ok && String(r.text || '').length >= 60) {
            let at = noSelfDeny(r.text); const q = String(msg.hy.t).split('\n\n').pop();
            if (!/[?？]\s*$/.test(at.trim())) at = at.replace(/\s+$/, '') + '\n\n' + q;   // 정확도를 높일 질문 하나는 늘 끝에
            msg.hy = Object.assign({}, msg.hy, { t: at });
            Object.assign(tr, { live: true, won: r.won, model: r.model, rounds: r.rounds });
          }
        } catch (e) { /* AI 가 실패해도 표와 정해진 문장으로 답 */ }
      }
      return { msgs: B.msgs, hst: B.st, trace: tr };
    }
    async function handle0(text, hst, info) {
      info = Object.assign({}, info || {});
      if (info.live == null) info.live = liveOn();
      let t = ((G0 => G0 && G0.spokenFix ? G0.spokenFix(String(text || '').trim()).text : String(text || '').trim())((E && E.G) || GC()));
      { const rq = ambReply(t, info); if (rq) t = ((G0 => G0 && G0.spokenFix ? G0.spokenFix(rq).text : rq)((E && E.G) || GC())); }   // 지역 고르기에 짧게 답했으면 원래 질문 + 그 이름으로
      hst = hst && typeof hst === 'object' ? JSON.parse(JSON.stringify(hst)) : null;   // 말로 한 금액 오인식('이옥' → 2억, 대표 12/26 09:38)
      /* 조각 입력 되묻기(대표 12/25 20:04 '가평에.' — 앞 대화 청약 맥락을 이어 붙여 엉뚱하게 답하던 것): v2 와 같은 판단(assets/assistant-v2.js FRAG) — AI·도구 호출 없이 짧게 되물음 */
      { const V2M = root.JDJ_ASST_V2 || (typeof require === 'function' ? (() => { try { return require('./assistant-v2.js'); } catch (e) { return null; } })() : null);
        if (V2M && V2M.FRAG) {
          if (E.bjd && !root.JDJ_BJD) { try { const B = await E.bjd(); if (B) root.JDJ_BJD = B; } catch (e) {} }
          const B = root.JDJ_BJD || (typeof require === 'function' ? (() => { try { return require('./bjd.json'); } catch (e) { return null; } })() : null);
          const tu = (info.turns || []).filter(x => x && x.t), lb = tu.filter(x => x.r !== 'u').pop();
          const asked = !!(lb && /(어느\s*(지역|동네|동|구|시|군|곳|도시)|어디(에|로|를|가|쯤)?|지역을|동네를|지역은|동네는|지역이|사시는\s*곳)/.test(String(lb.t || '').slice(-160)));
          const fr = asked && t.replace(/[\s.,!?]+/g, '') ? null : V2M.FRAG(t, B, tu.some(x => x.r === 'u') || !!hst);
          if (fr) return { msgs: [V2M.fragMsg(fr)], hst: null, trace: { frag: fr.kind, live: false, tools: [], won: 0 } }; } }
      /* 이름이 두 곳인 '광주'(광주광역시 · 경기 광주시 — 대표 12/26 09:38 운영 '광주 오피스텔 2억으로 살 수 있는 곳'을 경기 광주시로만 답하던 것):
         이번 말과 앞 사용자 말 어디에도 어느 곳인지 없으면 AI·도구를 부르지 않고 두 곳 중 고르게(고르면 같은 질문을 그곳 이름으로 다시 — 실제 AI 먼저 경로 ^q:) */
      { const am = gwangjuAsk(t, info, E); if (am) return { msgs: [am], hst, trace: { amb: 'region', live: false, tools: [], won: 0 } }; }
      { const AP = APC();
        if (AP && !info.noParcel) {
          const fo = hst && hst.goal === 'parcel' ? AP.follow(t, hst) : null;   // 바로 앞 주소 시세 답에 이어 '월세 200만이에요'
          if (fo && !(info.live && gw && gw.chat)) return { msgs: fo.msgs, hst: fo.st, trace: { parcel: 'follow', live: false, tools: [] } };   // AI 켜짐이면 이어 묻기도 AI 가(앞 대화 + 계산 도구)
          /* '○○동 123 상가 시세'이고 그 지번에 구분상가 실거래가 있으면 필지 경로(건물 전체 추정 — '수서동 724 상가'가 7,502억으로 답하던 것)로 보내지 않고 일반 AI 경로로(구분상가 실거래 comm_price) */
          if (AP.want(t) && !(JUDGE_Q.test(t) && /(상가|사무실|점포|구분\s*상가)/.test(t) && /\d\s*(억|천|만)/.test(t)) && !(await commLotHas(t, E).catch(() => false))) {   // 상가 매물 값 판단('5억 적당해?')은 필지 경로가 아니라 가격 확인(price_check)으로
            /* 대표 12/21 22:53: AI 가 켜져 있으면 AI 가 질문을 직접 이해하고 parcel_info 도구를 스스로 불러 집예보 수치로 답(규칙 미리 계산 카드 없음). 실패·장애일 때만 정해진 답 */
            if (info.live && gw && gw.chat && !o.parcelPre) {
              const C = await chatAnswer(gw, E, t, Object.assign({}, info, { noPre: true, parcelQ: 1 }), hst).catch(() => null);
              if (C && C.msgs && C.trace && (C.trace.tools || []).indexOf('parcel_info') >= 0) return C;
              /* engine #333 처분 B2(ChatGPT 7973113677 보완): 주소 질문에 필수 자료(parcel_info)를 안 부른 AI 답은 성공으로 안 침 → 아래 parcelAnswer 가 공적 자료(parcel_info 결과)를 붙여 AI 에게 다시 요청(문장은 AI), AI 가 그래도 실패하면 정해진 문장 + 표(장애 예외) */
            }
            const R = await parcelAnswer(t, info); if (R) return R;
          }
        } }
      const sw = SR(), aiNow = !!(info.first && info.live && gw && gw.chat);   // engine #333 처분 B3·B5·B6: AI 켜진 자연어 첫 처리는 AI 먼저
      if (sw && !aiNow) {
        const result = await sw.answer(t, info, hst, E, TL());
        if (result) return result;
        if (hst && hst.goal === 'switch_recommend') hst = null;
      }
      /* 미래 계획 상담(engine #42 — 팔까·버틸까·갈아탈까, 개통 시기·주의사항·대안 지역): 확인된 자료로 정해진 순서대로 답해요(비용 0원).
         실제 AI 가 연결돼 있고 서버가 future_plans 도구를 받을 수 있으면(v87~) 실제 AI 가 그 도구로 상담을 이끌어요 */
      const AF = AFU();
      if (AF && E && E.future && E.future.D && !(info.live && futureLive(gw))) {
        try { const fr = await AF.maybe(t, hst, E); if (fr) return fr; } catch (e) { /* 미래 계획 경로가 실패하면 아래 기존 경로 */ }
      }
      if (!route(t, hst, info)) return null;
      if (aiNow) { const C = await chatAnswer(gw, E, t, info, hst); return C.msgs ? C : { fallback: 'chat:' + C.fallback }; }   // 이어지는 계획 상담(종부세 단지 고르기·칸 채우기)도 AI 가 — 앞 조건은 조건표(ctab)·대화로
      const G = GC(), T = TL(), live = hst && hst.goal && Date.now() - (hst.at || 0) < 3 * 864e5;
      let P, S, H;
      /* 종부세 단지 후보 고르기(단추·이름) — 계획 없이 바로 그 단지 공시가격으로(비용 0원) */
      if (live && hst.goal === 'hold' && (hst.need || []).indexOf('danji') >= 0 && !askOff(t, hst)) {
        P = { ok: true, provider: 'local', live: false, model: '', tier: '', pick: 'danji', won: 0 }; S = { goal: 'hold', say: '', slots: {}, calls: [] };
        H = hst; H.changed = []; H.need = [];
        const c = (hst.cands || []).find(d => flatOf(t).indexOf(flatOf(d.apt)) >= 0 && (!d.dong || flatOf(t).indexOf(flatOf(d.dong)) >= 0)) || (hst.cands || []).find(d => flatOf(t).indexOf(flatOf(d.apt)) >= 0);
        if (c) { H.dj = Object.assign({}, c, { said: c.apt }); H.cands = null; }
        else { H.dname = T.danjiText(t, E.A).name || t; H.dj = null; H.texts = (H.texts || []).concat([t]).slice(-8); }
      } else {
      /* 실제 AI 먼저(대표 12/10 10:41 ② — guide.js 가 규칙 경로보다 먼저 부름): 이어지는 계획 상담(갈아타기·대출·종부세 칸 채우기)이 아니면 계획 단계 없이 바로 도구 왕복 상담(호출 1번 줄임 — 비용·속도) */
      if (info.first && info.live && !(live && (hst.need || []).length && !askOff(t, hst)) && gw.chat) {
        const C = await chatAnswer(gw, E, t, info, hst);
        return C.msgs ? C : { fallback: 'chat:' + C.fallback };
      }
      const pending = live && !((hst.need || []).length && askOff(t, hst)) ? { goal: hst.goal, need: hst.need || [], known: Object.keys(hst.slots || {}) } : null;
      P = await gw.plan({ text: t, turns: info.turns || [], pending, tools: T.NAMES, today: E.today, hq: info.hq || '' });   // hq: 조건으로 집 찾기 대화의 지금 조건 한 줄(engine #168 — 추가 조건을 잊지 않게)
      if (!P || !P.ok) return { fallback: (P && P.why) || 'fail' };
      const texts = (live ? (hst.texts || []) : []).concat([t]).slice(-8);
      S = sanitize(P.plan, [t].concat(live ? hst.texts || [] : []), { today: E.today });
      const chatOr = async why => {
        if (P.live && gw.chat) { const C = await chatAnswer(gw, E, t, info, hst); if (C.msgs) return C; return { fallback: 'chat:' + C.fallback, trace: S }; }   // v86 실제 AI 상담(도구 왕복)
        return { fallback: why, trace: S };
      };
      if (!S || S.goal === 'none') return chatOr('none');
      /* calc #385: 대출 계획(주택 매매 대출 한도 계산)인데 대화가 상가·건물·토지·오피스텔 매수나 전세·월세 보증금이면 주택 계산 대신 실제 AI 상담(도구 경계 검사)으로 */
      { const gNow = (S.goal === 'fill' || S.goal === 'correct') && live ? hst.goal : S.goal, DS = DSC();
        if (gNow === 'loan' && DS) { const sc = scopeOf(t, Object.assign({}, info, { users: (info.users && info.users.length ? info.users : (live ? (hst.texts || []) : [])) }), E); if (sc && DS.blockOf(sc)) return chatOr('scope'); } }
      /* 종부세 상담 중에 새 단지 이름 없이 조건만 말하면('지금 살고 있어요') 계획이 hold 로 와도 이어서 채우기(찾은 단지·공시가격 유지) */
      if (S.goal === 'hold' && live && hst.goal === 'hold' && !nameOf(t).name) S.goal = S.slots.pub != null && hst.slots && hst.slots.pub != null ? 'correct' : 'fill';
      if (S.goal === 'fill' || S.goal === 'correct') {
        if (!live) return { fallback: 'nopending', trace: S };
        H = hst; H.texts = texts; H.changed = [];
        const prev = Object.assign({}, hst.slots);
        /* 이번 문장의 값만 믿어요(지난 문장 값을 다시 채우지 않게) */
        const S1 = sanitize(P.plan, [t], { today: E.today }) || S;
        const ex = G.extract(t, { today: E.today });
        const add = Object.assign({}, S1.slots);
        if (H.goal === 'loan') { if (add.price == null && ex.money.price) add.price = ex.money.price; if (ex.incomePair) { add.income = ex.incomePair.own; add.incomePair = ex.incomePair; } else if (add.income == null && ex.money.income) add.income = ex.money.income; if (!add.own && ex.own && ex.own !== 'multi') add.own = ex.own; }
        if (H.goal === 'hold') {
          if (add.pub == null && ex.money.pub) add.pub = ex.money.pub;
          /* 공시가격을 묻는 중에 금액 하나만 적으면('16억이요') 그 금액 — '시세'라고 하면 쓰지 않음 */
          if (add.pub == null && (H.need || []).indexOf('pub') >= 0 && !/(시세|매매|실거래|호가)/.test(flatOf(t))) { const mm = G.moneys(t); if (mm.length === 1) add.pub = mm[0].v; }
          /* 계획이 칸을 빠뜨려도 이 문장에 적힌 조건(실제로 사는지·나이·가진 기간)은 직접 읽어요 */
          const ft = flatOf(t);
          if (add.resident == null) { if (RES_N.test(ft)) add.resident = 'n'; else if (RES_Y.test(ft)) add.resident = 'y'; }
          if (add.age == null) { const ag = /(\d{2,3})\s*(세|살)/.exec(t); if (ag && +ag[1] >= 19 && +ag[1] <= 110) add.age = +ag[1]; }
          if (add.hold_years == null) { const hy = /(\d{1,2})\s*년\s*(째\s*)?(보유|가지|가졌|갖고|됐|넘게)/.exec(t) || /보유\s*(기간\s*)?(\d{1,2})\s*년/.exec(t); if (hy) add.hold_years = +(/^\d+$/.test(hy[1]) ? hy[1] : hy[2]); }
          const hc = holdConds(t); if (add.hh == null && hc.hh) add.hh = hc.hh; if (add.joint == null && hc.joint) add.joint = hc.joint;
        }
        if (H.goal === 'switch') { if (add.acqp == null && ex.money.acqp) add.acqp = ex.money.acqp; if (!add.acq && (ex.date || ex.endMonth)) add.acq = ex.date || ex.endMonth; }
        if (add.rs_years != null) { delete H.slots.rs; }
        if (add.rs) { delete H.slots.rs_years; }
        const KO = { joint: '명의', pub: '공시가격', resident: '실제로 사는지', age: '나이', hold_years: '가진 기간', year: '과세 연도', hh: '집 수', rs: '실제로 산 기간', rs_years: '실제로 산 기간', acq: '산 때', acqp: '산 가격', salep: '파는 가격', income: '연 소득', price: '집값', own: '집 보유', buyp: '사는 가격' };
        const show = (k, v) => v == null ? '모름' : k === 'joint' ? ({ y: '부부 공동명의', n: '혼자 명의' }[v] || v) : k === 'resident' ? ({ y: '살고 있음', n: '세를 줌' }[v] || v) : k === 'age' ? `만 ${v}세` : k === 'hold_years' ? `${v}년` : k === 'year' ? `${v}년분` : k === 'rs' ? (v === 'acq' ? '산 날부터 쭉' : v === 'none' ? '안 살았음' : v) : k === 'rs_years' ? `${v}년` : SLOT[k] === 'money' ? won(v) : k === 'hh' ? `${v}채` : String(v);
        for (const [k, v] of Object.entries(add)) {
          const rsOld = prev.rs_years != null ? show('rs_years', prev.rs_years) : prev.rs != null ? show('rs', prev.rs) : null;
          const oldTxt = k === 'rs' || k === 'rs_years' ? rsOld : prev[k] != null ? show(k, prev[k]) : null, newTxt = show(k, v);
          if (S.goal === 'correct' && oldTxt != null && oldTxt !== newTxt) H.changed.push({ k: KO[k] || k, from: oldTxt, to: newTxt });
          H.slots[k] = v;
        }
        if (H.goal === 'loan' && (/서울/.test(flatOf(t)) || (ex.region && /^11/.test(ex.region.code)))) H.slots.group = 'reg';
        else if (H.goal === 'loan' && /비규제/.test(flatOf(t))) H.slots.group = 'capfree';
        else if (H.goal === 'loan' && LOCAL_RX.test(flatOf(t))) H.slots.group = 'local';
        else if (H.goal === 'loan' && ex.region && ex.region.code) { H.slots.code = ex.region.code; H.slots.group = E.L.R.groupOf(ex.region.code); }
        /* 공시가격을 묻는 중에 단지 이름('은마 34평')을 적으면 그 단지 공시가격으로 */
        let dnSet = false;
        if (H.goal === 'hold' && add.pub == null && (H.need || []).indexOf('pub') >= 0) { const dn = nameOf(t); if (dn.name) { H.dname = dn.name; H.dj = null; H.nf = null; H.gs = null; delete H.slots.pub; if (dn.hint && dn.hint.area) H.slots.area = dn.hint.area; dnSet = true; } }
        /* 공시가격 자료에 없던 평형을 단추로 고르면('은마 76㎡대') 같은 단지 그 평형으로 */
        if (H.goal === 'hold' && !dnSet && H.bands && H.bands.length) { const b = H.bands.find(x => flatOf(t).indexOf(flatOf(x.band)) >= 0); if (b) { H.slots.area = b.area; H.bands = null; dnSet = true; } }
        /* 갈아타기 중 '세금까지 빼면?' — 새 값 없이 양도세에 필요한 것만 이유와 함께(같은 계산 카드를 되풀이하지 않음, 비서톡 연속 상담 J04) */
        if (!Object.keys(add).length && H.goal === 'switch' && /(세금|양도세|취득세)/.test(flatOf(t)) && (H.need || []).length) {
          const nA = (H.slots.sell_name || '파는 집');
          const msgs = [{ who: 'bot', hy: { kind: 'ask', t: `세금까지 넣어 볼게요. 살 집 취득세는 앞 계산에 이미 넣었어요. ${J(nA, '을/를')} 팔 때 양도세는 산 때·산 가격·우리 세대 집 수·실제로 산 기간을 알아야 계산돼요. 이 네 가지를 한 줄로 알려 주세요(예: 2015년에 10억에 샀고 1채, 쭉 살았어요).`,
            why: '이걸 여쭤보는 이유: 1세대 1주택 비과세(12억 원 넘는 부분만 과세)와 장기보유 공제가 이 네 가지로 정해져서 양도세가 수억 원까지 달라져요', quick: [['~산 날부터 쭉 살았고 1채예요', '쭉 살았고 1채'], ['~2채예요', '2채예요']] } }];
          H.at = Date.now();
          return { msgs, hst: H, trace: { plan: S, log: [], provider: P.provider, live: !!P.live, model: P.model || '', tier: P.tier || '', pick: P.pick || '', won: P.won, sent: P.sent, vals: {} } };
        }
        if (!Object.keys(add).length && !H.slots.group && !dnSet) return chatOr('none');
      } else {
        H = { goal: S.goal, slots: Object.assign({}, S.slots), need: [], texts: [t], at: Date.now(), changed: [] };
        /* 종부세 상담을 이어 가다 새 단지 이름을 말하면: 이미 답한 조건(실거주·나이·보유 기간·집 수·명의)은 그대로 두고 단지·공시가격만 새로(engine #168) */
        if (S.goal === 'hold' && live && hst.goal === 'hold') ['resident', 'age', 'hold_years', 'hh', 'joint'].forEach(k => { if (H.slots[k] == null && hst.slots && hst.slots[k] != null) H.slots[k] = hst.slots[k]; });
        if (S.goal === 'loan') { const ex = G.extract(t, { today: E.today }); if (H.slots.price == null && ex.money.price) H.slots.price = ex.money.price; /* 본인·배우자 소득을 함께 말하면 모델이 고른 한 값(배우자 소득일 수 있음) 대신 본인 소득 + 합산 여부 확인(engine #174 PR #292) */ if (ex.incomePair) { H.slots.income = ex.incomePair.own; H.slots.incomePair = ex.incomePair; } else if (H.slots.income == null && ex.money.income) H.slots.income = ex.money.income; if (ex.own && ex.own !== 'multi') H.slots.own = ex.own; if (ex.region && ex.region.code) { H.slots.code = ex.region.code; H.slots.group = E.L.R.groupOf(ex.region.code); } else if (ex.sido === '서울특별시' || /서울/.test(flatOf(t))) H.slots.group = 'reg'; else if (LOCAL_RX.test(flatOf(t))) H.slots.group = 'local'; else if (/비규제/.test(flatOf(t))) H.slots.group = 'capfree'; }
        if (S.goal === 'switch' && (!H.slots.sell_name || !H.slots.buy_name) && !(H.slots.salep && H.slots.buyp)) return chatOr('none');   // 단지 이름이 없어도 판 값·살 값이 있으면 순자금 계산
        if (S.goal === 'hold') { const ex = G.extract(t, { today: E.today }); if (H.slots.pub == null && ex.money.pub) H.slots.pub = ex.money.pub; if (H.slots.pub == null && ex.money.price) H.slots.mkt = ex.money.price; const hc = holdConds(t); if (H.slots.hh == null && hc.hh) H.slots.hh = hc.hh; if (H.slots.joint == null && hc.joint) H.slots.joint = hc.joint; }
      }
      }
      H.at = Date.now();
      const R = {}, log = [];
      await exec(S.calls.filter(c => (H.goal === 'switch' ? ['danji_find', 'recent_trades', 'danji_compare'] : H.goal === 'hold' ? ['comp_tax'] : ['loan_limit']).indexOf(c.tool) >= 0), E, R, log);
      const lead = S.say ? [{ hy: { kind: 'lead', t: S.say } }] : [];
      const C = H.goal === 'switch' ? await composeSwitch(H, E, R, log) : H.goal === 'loan' ? await composeLoan(H, E, R, log) : H.goal === 'hold' ? await composeHold(H, E, R, log) : null;
      if (!C) return { fallback: 'compose', trace: S };
      H.need = C.need || [];
      const und = H.goal === 'switch' || H.goal === 'hold' ? C.understood : H.goal === 'loan' ? [H.slots.price ? `집값: ${won(H.slots.price)}` : '', H.slots.income ? `연 소득: ${won(H.slots.income)}${H.slots.incomePair && H.slots.incomePair.own === H.slots.income ? ` (본인 기준 — 배우자 ${won(H.slots.incomePair.spouse)}은 은행이 부부 합산을 인정할 때만 더해요)` : ''}` : '연 소득: 아직 모름', H.slots.own ? `집 보유: ${{ none: '무주택', first: '생애 첫 집', one: '1주택' }[H.slots.own]}` : '', H.slots.group ? `지역: ${{ reg: '서울 등 규제지역', capfree: '수도권 비규제지역', local: '지방' }[H.slots.group]}` : ''].filter(Boolean) : [];
      const und2 = (H.goal === 'switch' ? [H.slots.acq ? `산 때: ${H.slots.acq}` : '', H.slots.acqp ? `산 가격: ${won(H.slots.acqp)}` : '', H.slots.debt ? `남은 대출: ${won(H.slots.debt)}(판 돈에서 먼저 갚아요)` : '', H.slots.cash ? `가진 현금: ${won(H.slots.cash)}` : '', H.slots.hh ? `우리 세대 집: ${H.slots.hh}채` : '', H.slots.rs_years != null ? `실제로 산 기간: ${H.slots.rs_years}년` : H.slots.rs === 'acq' ? '실제로 산 기간: 산 날부터 쭉' : H.slots.rs === 'none' ? '실제로 산 기간: 안 살았음' : ''] : []).filter(Boolean);
      /* 이어지는 답이면 '알아들은 것'은 새로 바뀐 줄만(비서톡 연속 상담 채점 — 같은 줄을 매번 되풀이하던 것). 처음 답은 모두 */
      const undAll = (und || []).concat(und2).filter(Boolean), undPrev = live && hst && Array.isArray(hst.undPrev) ? hst.undPrev : null;
      const undShow = undPrev ? undAll.filter(x => undPrev.indexOf(x) < 0) : undAll; H.undPrev = undAll;
      const msgs = lead.concat(undShow.length ? [{ hy: Object.assign({ kind: 'und', items: undShow }, H.goal === 'hold' ? { fix: H.slots.resident === 'n' ? '사실 살고 있어요' : '사실 세를 줬어요' } : {}) }] : []).concat(C.msgs).map(m => Object.assign({ who: 'bot' }, m));
      /* 이어지는 답에서 카드 숫자 줄은 앞 답과 값이 달라진 것만(같은 값 두 번 표시 금지 — 대표 12/6 원칙, 비서톡 연속 상담 J04). 처음 답은 모두 */
      { const key = n => `${n && n.k}|${n && n.v}`, prevN = live && hst && Array.isArray(hst.numPrev) ? hst.numPrev : null, all = [];
        msgs.forEach(m => { if (m.hy && m.hy.kind === 'card' && Array.isArray(m.hy.nums)) { m.hy.nums.forEach(n => all.push(key(n))); if (prevN) { const keep = m.hy.nums.filter(n => prevN.indexOf(key(n)) < 0); if (keep.length && keep.length < m.hy.nums.length) { m.hy.same = m.hy.nums.length - keep.length; m.hy.nums = keep; m.hy.basis = (Array.isArray(m.hy.basis) ? m.hy.basis : []).concat([`앞 답과 같은 숫자 ${m.hy.same}개는 빼고 바뀐 것만 보여 드려요`]); } } } });
        H.numPrev = all;
        /* 가정·근거 줄도 앞 답과 같은 것은 한 번만 */
        const prevL = live && hst && Array.isArray(hst.linePrev) ? hst.linePrev : null, allL = [];
        msgs.forEach(m => { if (m.hy && m.hy.kind === 'card') ['assume', 'basis'].forEach(f => { if (!Array.isArray(m.hy[f])) return; m.hy[f].forEach(x => allL.push(String(x))); if (prevL) m.hy[f] = m.hy[f].filter(x => prevL.indexOf(String(x)) < 0 || /앞 답과 같은 숫자/.test(String(x))); }); });
        H.linePrev = allL;
        /* 같은 되묻기를 그대로 되풀이하지 않기: 앞 답과 같은 질문이면 짧게 '아직 기다리는 것' + 다른 이유 줄 */
        const askM = msgs.find(m => m.hy && m.hy.kind === 'ask');
        const askT0 = askM ? (askM.hy.t || '') : '';
        if (askM && live && hst && hst.askPrev && hst.askPrev === askT0) {
          const ko = (H.need || []).map(k => NEED_KO[k]).filter(Boolean);
          askM.hy.t = `앞에서 여쭌 ${ko.length ? ko.join('·') : '조건'}은 아직 기다리고 있어요. 알려 주시면 바로 이어서 계산할게요.`;
          askM.hy.why = '이걸 여쭤보는 이유: 이 값이 있어야 세금까지 뺀 최종 금액(남는 돈·모자라는 돈)을 확정할 수 있어요';
        }
        H.askPrev = askT0; }
      delete H.changed;
      const vals = {}; Object.keys(R).forEach(k => { if (R[k] && R[k].ok) vals[k] = R[k].value; });
      return { msgs, hst: H, trace: { plan: S, log, provider: P.provider, live: !!P.live, model: P.model || '', tier: P.tier || '', pick: P.pick || '', won: P.won, sent: P.sent, vals } };
    }
    return { route, handle, live: liveOn };
  }

  /* ---------- 화면(대화 줄 한 칸) ---------- */
  /** 안전한 최소 마크다운(대표 12/8 '**' 그대로 보임): 먼저 글자를 모두 escape 한 뒤 **굵게** · 줄바꿈 · '- '/'• '/'1. ' 목록만 태그로. 제목(#)·표·링크 문법은 글자로 두되 기호만 정리 */
  function md(text, e) { const V = AV(); return V ? V.md(text, e) : `<p>${e(text)}</p>`; }   // 화면 글 모양은 assets/answer-render.js(디자인 담당 파일)로 옮김(12/22)
  /** 작은 표(카드 기준 기간별 값·건수) — 모든 칸 escape */
  /* v162 웹 매물 칸(대표 12/17 14:23·14:25 — 위에 집예보 분석, 아래에 웹에서 찾은 매물 광고 · 재개발만이 아니라 모든 매물 질문)
     webWant: 매물을 찾는 질문인가(뜻·제도만 묻는 질문은 아님) · webCtx: 집예보가 이해한 조건 + 집예보 후보 이름(웹 검색이 그 후보 쪽 광고를 먼저 찾게) */
  const WEB_RX = /(매물|급매|물건\s*(추천|있|찾|좀|보여)|나와\s*있는|올라온\s*(집|아파트|빌라|매물|상가|땅)|경매\s*(물건|나온)|살\s*만한\s*(집|아파트|빌라|오피스텔|상가|땅|곳))/;
  const WEB_NO = /(뜻|이\s*뭐|란\s*무엇|정의|차이(가|는)?\s*뭐|세금|양도세|취득세|종부세)/;
  function webWant(t) { const s = String(t || ''); return WEB_RX.test(s) && !WEB_NO.test(s); }
  function webCtx(msgs) {
    const L = (msgs || []).filter(m => m && m.hy), last = L[L.length - 1], sum = last && last.hy.cond && Array.isArray(last.hy.cond.sum) ? last.hy.cond.sum : [];
    const tb = L.map(m => m.hy.tbl).filter(x => x && Array.isArray(x.rows))[0], names = tb ? tb.rows.slice(0, 4).map(r => String(r[0] || '').replace(/\s*›$/, '')) : [];
    return [sum.filter(Boolean).join(' · '), names.length ? '집예보 후보: ' + names.join(', ') : ''].filter(Boolean).join(' / ').slice(0, 400);
  }
  function webH(hy, e, href) {
    const H = '<h3>지금 올라온 매물 광고</h3>', sub = '<p class="hy-m">웹에서 찾은 광고예요 — 집예보가 확인한 매물이 아니에요. 계약 전에 실제 매물인지, 등기부·권리관계를 꼭 확인하세요.</p>';
    if (hy.wait) return `<div class="gb bot am hy hy-web">${H}<p class="hy-wait">${Date.now() - (+hy.t0 || 0) < 120000 ? '위 기준에 맞는 매물 광고를 웹에서 찾고 있어요(20~40초)…' : '매물 광고를 불러오지 못했어요. 다시 물어봐 주세요.'}</p></div>`;
    const it = Array.isArray(hy.items) ? hy.items.filter(x => x && /^https?:\/\//i.test(String(x.url || ''))) : [];
    if (hy.fail || !it.length) return `<div class="gb bot am hy hy-web">${H}<p class="hy-wait">${hy.fail === 'webcap' ? '오늘 매물 광고 찾기 한도를 다 썼어요. 내일 다시 찾아 드릴게요.' : hy.fail ? '지금은 매물 광고를 찾지 못했어요. 잠시 뒤 다시 물어봐 주세요.' : '조건에 맞는 매물 광고를 찾지 못했어요.'}${hy.note ? ' ' + e(hy.note) : ''}</p>${linkRow({ links: [{ t: '전세 안전·등기부 확인', href: 'jeonse/safety/' }] }, e, href)}</div>`;
    const li = it.map(x => `<li><a class="hy-wl" href="${e(x.url)}" target="_blank" rel="noopener nofollow ugc" data-track="asst_web_go"><b>${e(x.title || x.kind || '매물')}</b><span class="hy-wp">${e(x.deal && String(x.price || '').indexOf(x.deal) === 0 ? x.price : [x.deal, x.price].filter(Boolean).join(' '))}</span><small>${e([x.place, x.kind, x.posted ? '등록 ' + x.posted : ''].filter(Boolean).join(' · '))}</small>${x.detail ? `<small>${e(x.detail)}</small>` : ''}<span class="hy-wo">원문 보기 ›</span></a></li>`).join('');
    return `<div class="gb bot am hy hy-web">${H}${sub}<ul class="hy-wls">${li}</ul>${hy.note ? `<p class="hy-m">${e(hy.note)}</p>` : ''}</div>`;
  }
  function tblH(T, e, href) { const V = AV(); return V ? V.tblH(T, e, href) : ''; }
  function tradeTablesH(groups, e, href) { const V = AV(); return V ? V.tradeTablesH(groups, e, href) : ''; }
  /** 기준 줄 중복 빼기: 같은 줄 두 번, 답 글에 이미 그 날짜·기간이 그대로 있는 줄 */
  function dedupAsOf(a, text) { const A = AS(); return A ? A.dedupAsOf(a, text) : (Array.isArray(a) ? a : []); }
  /** AI 답 아래 계산 양식 연결(대표 12/15 13:16 '필요한 계산 양식은 AI 답변 안의 [양식으로 자세히 계산하기] 버튼으로'):
      집예보 계산 화면(대출·내 집 마련·세금·갈아타기·청약 가점·전세 안전·재개발 분담금·은퇴 비교·매물 평가)으로 가는 첫 링크를 그 이름으로 맨 앞에 — 어떤 계산인지는 괄호로 */
  const FORM_RE = /^(?:\.\/)?(?:loan\/(?:refi\/)?|buy\/(?!report)|tax\/(?:transfer\/|cost\/|count\/)?|switch\/(?:rent\/)?|chungyak\/(?:price\/)?|jeonse\/(?:safety|guard)\/|villa\/calc\/|retire\/|check\/)(?:[?#].*)?$/;
  function formLinks(links) {
    const out = (Array.isArray(links) ? links : []).map(l => Object.assign({}, l));
    const i = out.findIndex(l => l && FORM_RE.test(String(l.href || '')));
    if (i < 0) return out;
    const l = out.splice(i, 1)[0], nm = String(l.t || '').replace(/\s*(?:계산하기|계산|자세히|보기)\s*$/g, '').trim();
    out.unshift(Object.assign(l, { form: true, t0: l.t, t: '양식으로 자세히 계산하기' + (nm ? ` (${nm})` : '') }));
    return out;
  }
  /** 답 단추 줄: 링크(같은 화면 링크는 cond 로 합침) + 맨 끝 [조건 직접 입력해서 찾기 ›] — 위에 '이렇게 이해했어요: …' 한 줄(조건이 있을 때만). always: 링크가 없어도 줄(규칙 답 next) */
  function linkRow(hy, e, href, extra, always) {
    const L = condLinks(hy.links || [], hy.cond), c = hy.cond, sum = c && Array.isArray(c.sum) ? c.sum.filter(Boolean) : [];
    if (!L.length && !extra && !always) return '';
    const a = L.map((l, i) => l.cond ? `<a class="hy-cond${L.length === 1 ? ' p' : ''}" href="${e(href(l.href))}" data-track="asst_cond">${e(l.t)} ›</a>`
      : `<a class="${i === 0 ? 'p' : ''}${l.form ? ' hy-form' : ''}" href="${e(href(l.href))}"${l.form ? ` data-track="asst_form" title="${e(l.t0)}"` : ''}>${e(l.t)} ›</a>`).join('');
    /* 조건마다 누르면 고칠 수 있게(대표 12/26 09:38 — '매매 12억 원 이하'를 눌러 2억으로 고치고 다시 찾기): 누르면 입력칸에 'OO 말고 '를 넣고 커서를 둠(바로 보내지 않음) */
    return (sum.length ? `<p class="hy-und2"><b>이렇게 이해했어요:</b> ${sum.map(x => `<button type="button" class="hy-fixc" data-fix="${e(x)}" aria-label="${e(x)} 고치기" title="눌러서 고치기">${e(x)}</button>`).join(' · ')} <small class="hy-fixh">다르면 눌러서 고쳐 주세요</small></p>` : '') + `<div class="ac">${a}${extra || ''}</div>`;
  }
  /** #440 계산 화면 공용 계약. 도구가 calcView={title,inputs:[{label,value}],result:{label,value},rows:[{label,value,note}]} 생성.
      성공한 도구 결과에만 연결하며, 문자열 그대로 보여 주고 유추/계산/단위 변경하지 않는다. 누락값은 임의로 0을 채우지 않음. */
  const CALC_Q = /(얼마|계산|세금|세액|취득세|양도세|양도소득세|보유세|종부세|종합부동산세|재산세|증여세|상속세|중개\s*보수|복비|한도|대출|이자|상환|수익률|전세가율|가점|점수|몇\s*점|분담금|비용|부족|남는|순자금|규모|몇\s*(층|평|㎡|채|년|개월)|지을\s*수|용적률|건폐율|이면\s*[?？]?\s*$|라면\s*[?？]?\s*$|하면\s*[?？]?\s*$|면\s*[?？]\s*$|[0-9]\s*(억|천|만))/;
  function calcViewsOf(results) {
    const out = [];
    for (const x of results || []) {
      if (!x || !x.r || !x.r.ok) continue;
      const v = x.r.calcView || (x.r.value && x.r.value.calcView);
      if (!v || typeof v !== 'object' || typeof v.title !== 'string' || !v.title.trim()) continue;
      const kv = z => z && typeof z.label === 'string' && z.label.trim() && (typeof z.value === 'string' && z.value.trim() || typeof z.value === 'number' && Number.isFinite(z.value)) ? { label: z.label, value: String(z.value), note: typeof z.note === 'string' ? z.note : '' } : null;
      const rows = z => (Array.isArray(z) ? z : []).map(kv).filter(Boolean);
      const inputs = rows(v.inputs), detail = rows(v.rows), result = kv(v.result);
      if (!result && !detail.length && !inputs.length) continue;
      const assume = [].concat(Array.isArray(x.r.assume) ? x.r.assume : [], typeof x.r.assumed === 'string' ? [x.r.assumed] : [], Array.isArray(v.assume) ? v.assume : []).filter(z => typeof z === 'string' && z.trim());
      const item = {title:v.title, inputs, result, rows:detail, assume:[...new Set(assume)], asOf:typeof x.r.asOf === 'string' ? x.r.asOf : ''};
      /* 같은 계산(제목·결과·과정이 같음)은 한 장만 — 미리 계산한 후보와 AI 가 다시 부른 결과가 겹치면 가정 줄만 합침(운영 시험 12/24 '계산표 두 장') */
      const key = o => JSON.stringify([o.title, o.result, o.rows]), same = out.find(o => key(o) === key(item));
      if (same) same.assume = [...new Set(same.assume.concat(item.assume))]; else out.push(item);
    }
    return out;
  }
  function calcViewsH(views, e) { const V = AV(); return V ? V.calcViewsH(views, e) : ''; }
  /** m.hy → HTML. h: { esc, href } */
  function html(hy, h) {
    const e = h.esc, href = h.href || (x => x);
    const meta = c => (c.asOf && c.asOf.length ? `<p class="hy-m"><b>기준</b> ${c.asOf.map(e).join(' · ')}</p>` : '') + (c.assume && c.assume.length ? `<p class="hy-m"><b>가정</b> ${c.assume.map(e).join(' · ')}</p>` : '') + (c.src && c.src.length ? `<p class="hy-m"><b>근거</b> ${c.src.map(s => s.url ? `<a href="${e(s.url)}" target="_blank" rel="noopener">${e(s.t)}</a>` : e(s.t)).join(' · ')}</p>` : '');
    const qk = q => q && q.length ? `<div class="ac">${q.map(x => `<button type="button" data-qv="${e(x[0])}">${e(x[1])}</button>`).join('')}</div>` : '';
    const W = h.row ? '' : '<span class="who">내 비서</span>';   // 내 비서 화면은 줄(얼굴·이름)이 이름을 보여 줌 — 말풍선 안 '내 비서' 머리글 없음(대표 12/8)
    if (hy.kind === 'ai') {
      /* 대표 12/20 #440: 모든 AI 답의 핵심·과정·가정·출처를 기본 공개(접기 없음). 12/22: 답 → 구조(assets/answer-schema.js) → 화면(assets/answer-render.js) — 디자인을 바꿔도 숫자는 구조 그대로 */
      const V = AV(), A = AS(), inner = V && A ? V.body(A.build(hy), { esc: e, href }) : `<div class="hy-ai">${String(hy.t || '').split(/\n{2,}/).map(x => `<p>${e(x)}</p>`).join('')}</div>`;   // 화면 파일을 못 읽었으면 글자만
      return `<div class="gb bot hy hy-a${h.row ? '' : ' am'}">${W}` + inner + linkRow(hy, e, href) + qk(hy.quick) + '</div>';
    }
    if (hy.kind === 'lead') return `<div class="gb bot hy">${W}${e(hy.t)}</div>`;
    if (hy.kind === 'und') return `<div class="gb bot hy und"><span class="k">이렇게 이해했어요</span><ul>${hy.items.map(x => `<li>${e(x)}</li>`).join('')}</ul><p class="hy-m">다르면 ‘${e(hy.fix || '거주는 5년이었어요')}’처럼 바로 고쳐 말씀해 주세요.</p></div>`;
    if (hy.kind === 'ask') return `<div class="gb bot hy">${W}${e(hy.t)}${hy.why ? `<p class="hy-m hy-why">${e(hy.why)}</p>` : ''}${qk(hy.quick)}</div>`;
    if (hy.kind === 'card') return `<div class="gb bot am hy"><span class="k tr">${e(hy.tag || '계산')}</span><h3>${e(hy.head)}</h3>`
      + (hy.changed ? `<p class="hy-ch"><b>바뀐 조건</b> ${hy.changed.map(e).join(' · ')}<br><b>달라진 결과</b> ${hy.diff.map(e).join(' · ')}</p>` : '')
      + `<dl class="hy-n">${hy.nums.map(n => `<div><dt>${e(n.k)}</dt><dd>${e(n.v)}${n.s ? `<small>${e(n.s)}</small>` : ''}</dd></div>`).join('')}</dl>${meta(hy)}${hy.cond ? linkRow({ cond: hy.cond }, e, href) : ''}</div>`;
    if (hy.kind === 'web') return webH(hy, e, href);
    if (hy.kind === 'cmp') return `<div class="gb bot am hy"><span class="k of">${e(hy.tag)}</span><h3>${e(hy.head)}</h3><div class="hy-tw"><table class="hy-t"><tbody>${hy.rows.map((r, i) => `<tr${i === 0 ? ' class="h"' : ''}><th scope="${i === 0 ? 'col' : 'row'}">${e(r[0])}</th><td>${e(r[1])}</td><td>${e(r[2])}</td></tr>`).join('')}</tbody></table></div>${meta(hy)}${hy.cond ? linkRow({ cond: hy.cond }, e, href) : ''}</div>`;
    if (hy.kind === 'vars') return `<div class="gb bot am hy"><span class="k hi">${e(hy.tag)}</span><h3>${e(hy.head)}</h3><ol class="hy-v">${hy.items.map(v => `<li><b>${e(v.t)}</b>${e(v.d)}${v.src ? `<small>근거: ${e(v.src)}</small>` : ''}</li>`).join('')}</ol>${meta(hy)}${hy.cond ? linkRow({ cond: hy.cond }, e, href) : ''}</div>`;
    if (hy.kind === 'next') return `<div class="gb bot am hy"><h3>${e(hy.head)}</h3>${linkRow(hy, e, href, (hy.quick || []).map(x => `<button type="button" data-qv="${e(x[0])}">${e(x[1])}</button>`).join(''), 1)}</div>`;
    return '';
  }
  const cssOf = () => ((AV() || {}).CSS || '');   // 글 모양(CSS)도 assets/answer-render.js 로(12/22)

  const API = { _groundArgs: groundArgs, saleSaid, AI_SELF, rankPeriod, webWant, webCtx, webH, formLinks, condOf, condLinks, saidArgs, COND_T, create, route, gwLive, futureLive, grounded, sanitize, html, get CSS() { return cssOf(); }, SLOT, GOALS, groundArgs, aptPageHref, linksOf, md, tblH, dedupAsOf, noSelfDeny, dupTbl, stripDupMd, stripCalcDupMd, tradesFor, leaseStats, preQs, preTools, fundsPre, leasePre, cyPre, rsCases, CALC_Q, topicSwitch, cyFacts, cyFix, acqPre, needGate, cyRulesPre, guCode, knownOf, knownGot, knownFull, ctabOf, givenFrom, givenFromText, nonRes, addKnown, botAsked, preCard, PRE_TAG, calcViewsOf, _autoTrades: autoTrades, _gwangjuAsk: gwangjuAsk, _siseLead: siseLead, _dealOf: dealOf, _ambReply: ambReply, _givenFrom: givenFrom };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_HYBRID = API;
})(typeof window !== 'undefined' ? window : globalThis);
