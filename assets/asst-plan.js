/* 내 비서 '부동산 전문가' 상담 — 내 집 마련 플래너·금리 유형·경계선·소문 확인·월세 vs 매수·시장 흐름(대표 2026-12-10 13:40, engine #239)
   "현금 3억, 연봉 7천, 생애최초인데 어디 살 수 있어?" · "변동이랑 주기형 뭐가 나아?" · "6억 넘으면 보금자리론 안 돼?" · "월세 올려 달라는데 사는 게 나아?"
   "요즘 시장 어때?" · "전세 왜 올라?" · "15억 경계선이 뭐야?" · "10억 넘으면 대출 2억으로 준다던데 맞아?" — 이어서 "연봉 9천이면?"·"맞벌이면?"·"주기형이면?"처럼 조건만 바꿔 물어도 다시 계산.
   숫자: assets/plan-core.js(대출 한도 계산기와 같은 함수) · 설명·출처·확인 상태: assets/policy-kb.js · 금리: 한국은행 새 대출 평균(공개 brief/market.json) — 없으면 '가정'
   뉴스: 공개 news.json(언론 제목·링크만 — 기사 문장을 옮기지 않고 제목·날짜·다룬 언론사 수) + 30일 기록(hist) · 정부 발표: 공개 policy.json(공식 원문 링크) · 전세: rent/index.json(집예보 전월세 실거래 집계)
   원칙: 단정·권유 없음('유리한 경우'만), 특정 금융사 권유 없음, 수익 보장 없음, 원인 단정 없음, 확인 안 된 소문은 상태를 밝힘. 비용 0원(공개 자료만).
   상태: 비서 말풍선에 pl(조건)을 붙여 두고 다음 말에서 그대로 읽어요(2시간·날짜가 바뀌면 버림) — 화면 guide.js 와 시험 run.js 가 같은 방식.
   window.JDJ_APLAN / node require — 시험 tools/asst-plan-test.js */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const PL = () => root.JDJ_PLAN || req('./plan-core.js');
  const KB = () => root.JDJ_PKB || req('./policy-kb.js');
  const GC = () => root.JDJ_GUIDE_CORE || req('./guide-core.js');
  const MK = () => root.JDJ_AMKT || req('./asst-market.js');
  const won = v => PL().won(v), wonM = v => PL().wonM(v), J = (w, a, b) => PL().J(w, a, b);
  const flat = t => String(t || '').replace(/\s+/g, '');
  const TTL = 2 * 3600e3;
  const dKo = d => { const s = String(d || ''); return /^\d{4}-\d{2}-\d{2}/.test(s) ? `${+s.slice(5, 7)}월 ${+s.slice(8, 10)}일` : s; };
  const ymKo = ym => { const s = String(ym || ''); return s.length >= 6 ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월` : s; };
  const days = (a, b) => Math.round((Date.parse(String(b).slice(0, 10) + 'T00:00:00Z') - Date.parse(String(a).slice(0, 10) + 'T00:00:00Z')) / 864e5);
  const q = (t, l) => ['~' + t, l || t];
  const short = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

  /* ---------- 말 읽기 ---------- */
  const RX = {
    plan: /(어디(서|까지|에)?\s*(살|사|매수|구입|집)|얼마(짜리|까지)\s*(집|아파트)?\s*(살|사|매수|구입|가능)|살\s*수\s*있는\s*(집|가격|금액|최대)|최대\s*(얼마|몇\s*억)\s*(짜리|까지)?\s*(집|아파트)?\s*(살|사)|내\s*집\s*마련\s*(계획|플랜|설계|전략)|무슨\s*대출|어떤\s*대출|대출\s*(종류|뭐\s*받|뭘\s*받|어떤\s*거)|어떤\s*걸로\s*대출)/,
    rtype: /((변동|고정|혼합|주기)\s*(금리|형)?\s*(이랑|하고|과|와|vs|대|랑|,|또는|아니면|이나)\s*(변동|고정|혼합|주기)|(변동|고정|혼합|주기)\s*(금리|형)?\s*(중|중에|가|이)?\s*(뭐|어느|어떤)\s*(가|게|걸)?\s*(나|좋|유리)|금리\s*(유형|종류|방식)\s*(뭐|어떤|어느|선택|고르|추천)|(주기형|혼합형|변동형|고정형|변동금리|고정금리)\s*(이|가)?\s*(뭐야|뭔가요|뭐예요|뭐에요|란|이란|무슨\s*뜻|설명))/,
    bound: /(\d+(\.\d+)?\s*억\s*(원)?\s*(넘|초과|이상|넘으면|넘어도|넘는|이하|아래)\S*.*(보금자리|디딤돌|신생아|특례|정책\s*대출|대출|한도|안\s*돼|못\s*받|막혀)|(보금자리|디딤돌|신생아\s*특례).*\d+(\.\d+)?\s*억\s*(넘|초과|이상|이하))/,
    capQ: /((15|25)\s*억\s*(원)?\s*(의)?\s*(경계|문턱|선|라인)|경계선|가격대별\s*(대출\s*)?(한도|최대))/,
    what: /(뭐야|뭔가요|뭐예요|뭐에요|뭐지|뭐임|란\?|이란|무슨\s*뜻|뜻이|설명해|알려\s*줘|어떻게\s*돼|어떻게\s*되)/,
    lease: /((월세|전세|보증금|집주인).*(올려|올린|인상|올리|더\s*달|재계약|갱신|만기|나가\s*달|비워).*(사는\s*게|사는게|살까|사야|매수|집\s*사|사버|사는\s*것|살지|매매)|(사는\s*게|사는게|매수가|집\s*사는\s*게).*(나아|낫|유리).*(월세|전세))/,
    flow: /((요즘|최근|지금|요새|올해|이번\s*달)\s*(부동산|집값|아파트|주택)\s*(시장|분위기|흐름|상황|장)?\s*(어때|어떻|어떤|어떠|은|정리|알려)|(요즘|최근|지금|요새|올해|이번\s*달)\s*(시장|흐름)\s*(어때|어떻|어떤|어떠|정리|알려)|(부동산|주택|아파트)\s*(시장|흐름)\s*(어때|어떻|정리|요약|알려)|오늘의?\s*흐름|30\s*일\s*흐름|한\s*달\s*(흐름|동향)|흐름\s*(정리|요약|알려))/,
    jwhy: /(전세|전셋값|전세가|전세\s*가격|월세)\S*\s*(왜|이유|원인)|(왜|무슨\s*이유로)\s*(이렇게\s*)?(전세|전셋값|월세)\S*\s*(올라|오르|비싸|뛰)|(전세|전셋값|월세)\S*\s*(오르|올라|뛰|급등)\S*\s*(이유|원인|왜)/,
    rumor: /(맞아|진짜|사실|정말|카더라|소문|들었|던데|다던데|라던데|래\?|대\?|한다며|된다며|준다며|줄어든다)/
  };
  /** 조건 읽기(guide-core extract 그대로 + 이 모듈에 필요한 말) */
  function readCond(t, ctx) {
    const G = GC(), x = G && G.extract ? G.extract(String(t || ''), ctx || {}) : { money: {} }, f = flat(t), o = {};
    /* 금액 역할: guide-core 읽기 그대로 + 이 상담에서 자주 틀리는 것만 바로잡음 — '대출 2억'(대출 금액, 현금 아님)·'5억 8천 집'(집값 — 앞 '연봉'에 끌려가지 않게)·'30만 원 올려'(인상액) */
    const raw = String(x.raw || f), ms = G && G.moneys ? G.moneys(raw) : [], roles = (x.moneys || []).map(z => z.role);
    const m = {};
    ms.forEach((z, i) => {
      let role = roles.length === ms.length ? roles[i] : null; if (!role) return;
      const bef = raw.slice(Math.max(0, z.i - 6), z.i), aft = raw.slice(z.i + z.s.length, z.i + z.s.length + 8);
      if (/(대출|한도|빌려|빌릴)(이|은|는|을|를)?$/.test(bef) && !/(원리금|상환)/.test(bef)) return;
      if (/^(원)?(을|를|만|씩|정도)?(더)?(올려|인상|올린|올리|더달)/.test(aft)) return;
      if (/^(원)?(짜리)?(집|아파트|주택|빌라|오피스텔|매물|평형|단지)/.test(aft) && z.v >= 5000) role = 'price';
      if (/^(넘|초과|이상|이하|넘으면|넘는)/.test(aft) && role === 'price' && RX.rumor.test(t)) return;
      if (role === 'price' && z.v < 5000) return;
      if (role === 'dep' && z.v < 1000 && /월세/.test(raw)) role = 'wrent';
      if (role === 'price') { m.price = Math.max(m.price || 0, z.v); return; }
      if (m[role] == null) m[role] = z.v;
    });
    { const r = /(연봉|연소득|소득|부부\s*합산|합쳐서)\s*(은|는|이|가|이요)?\s*(\d{1,2},\d{3}|\d{4,5})(?!\s*(억|만|천|원|,\d))/.exec(t); if (r && !(m.income > 0)) { const v = +r[3].replace(/,/g, ''); if (v >= 1000 && v < 100000) m.income = v; } }
    if (m.cash > 0) o.cash = m.cash; if (m.income > 0) o.income = m.income; if (m.price > 0) o.price = m.price;
    if (m.debt > 0) o.debt = m.debt;
    if (x.own === 'first' || /(생애최초|생애첫|첫집|처음사는집|생초)/.test(f)) o.own = 'first'; else if (x.own === 'none' || /무주택/.test(f)) o.own = 'none'; else if (x.own === 'one') o.own = 'one';
    if (x.newly === 'y' || /(신혼|결혼\d년|혼인\d년)/.test(f)) o.newly = 1;
    if (/(미혼|싱글|혼자|1인가구|1인)/.test(f)) { o.newly = 0; o.single = 1; }
    if (x.dual === 'y' || /맞벌이|부부합산|둘이합쳐|합쳐서/.test(f)) o.dual = 1;
    { const k = /(자녀|아이|애)\s*(가|를|는)?\s*(\d|한|두|세|셋|둘|하나)\s*(명)?/.exec(t); if (k) o.kids = { '한': 1, '하나': 1, '두': 2, '둘': 2, '세': 3, '셋': 3 }[k[3]] || +k[3]; if (/(다자녀)/.test(f)) o.kids = Math.max(o.kids || 0, 2); }
    if (/(신생아|아기|출산|애기|아이가생|아이낳|아기낳|태어)/.test(f) && !/(계획|예정|생기면|낳으면|할거|하면)/.test(f)) o.baby = 1;
    if (/(출산|낳으면|생기면)/.test(f) && /(이면|하면|생기면|낳으면)/.test(f)) o.baby = 1;
    { const hit = [['cyc', /(주기형|5년주기|주기)/], ['mix', /(혼합형|혼합)/], ['var', /(변동형|변동금리|변동)/], ['fixed', /(전기간고정|완전고정|고정형|고정금리|고정)/]].filter(z => z[1].test(f));
      if (hit.length === 1) o.rtype = hit[0][0]; }   // 두 유형 이상을 말하면 비교 질문 — 하나로 정하지 않음
    { const r = /금리\s*(는|가|를)?\s*(\d+(\.\d+)?)\s*%/.exec(t) || /(\d+(\.\d+)?)\s*%\s*(금리|이자)/.exec(t); if (r) { const v = parseFloat(r[2] && !isNaN(parseFloat(r[2])) ? r[2] : r[1]); if (v > 0 && v < 20) { o.rate = v; o.rateSrc = '말씀하신 금리'; } } }
    { const r = /(\d+)\s*년\s*(만기|으로|짜리)/.exec(t); if (r && +r[1] >= 10 && +r[1] <= 50) o.term = +r[1]; }
    { const r = /(?:만\s*)?(\d{2})\s*(살|세)(?!\s*(이상|넘|미만))/.exec(t); if (r && +r[1] >= 19 && +r[1] <= 80) o.age = +r[1]; }   // 보금자리론 40·50년 만기·저소득 청년 우대(만 나이)
    if (x.region && x.region.code) { o.code = x.region.code; o.rname = x.region.name; }
    /* 임대차 */
    if (x.deal === 'wolse' || /월세/.test(f)) o.lkind = 'wolse'; else if (/전세/.test(f)) o.lkind = 'jeonse';
    if (m.wdep > 0) o.dep = m.wdep; else if (m.dep > 0 && o.lkind === 'jeonse') o.dep = m.dep;
    if (m.wrent > 0) o.rent = m.wrent;
    { const r = /(\d+(?:\.\d+)?)\s*(만|천|억)\s*(만)?\s*원?\s*(을|를|만|씩|정도)?\s*(더|씩)?\s*(올려|인상|올린|올리|더\s*달)/.exec(t); if (r) o.ask = r[2] === '억' ? +r[1] * 10000 : r[2] === '천' ? +r[1] * 1000 : +r[1]; }
    if (o.ask && o.price === o.ask) delete o.price;
    if (o.rent && o.price && o.price === o.rent) delete o.price;
    return o;
  }
  const hasMoney = c => c.cash > 0 || c.income > 0 || c.price > 0;
  const has = (c, ks) => ks.some(k => c[k] != null);

  /** 앞 대화에서 이 모듈이 남긴 조건(가장 최근) */
  function lastPl(log, now) {
    now = now || Date.now();
    for (let i = (log || []).length - 1; i >= 0; i--) { const m = log[i]; if (m && m.who === 'bot' && m.pl) { if (now - (m.at || now) > TTL) return null; return m.pl; } if (m && m.who === 'bot' && (m.card || m.hy) && !m.pl) return null; }
    return null;
  }
  /** 이어 묻는 말인가: 직전 상담(pl)이 있고, 짧고, 조건만 바꿔 말함('연봉 9천이면?'·'맞벌이면'·'주기형이면'·'6억짜리면') */
  function isFollow(t, S) {
    if (!S) return false;
    const s = String(t || '').trim(); if (!s || s.length > 45) return false;
    const c = readCond(s);
    if (/(이면|라면|면\?|면요|면$|하면|경우|로\s*바꾸|으로\s*바꾸|기준으로|로\s*하면|이라면|면\s*어때|는\?|은\?|이면요|이야|예요|이에요)/.test(s) && (hasMoney(c) || has(c, ['own', 'newly', 'dual', 'kids', 'baby', 'rtype', 'rate', 'term', 'code', 'single', 'age'])) && !RX.flow.test(s) && !RX.jwhy.test(s)) return true;
    if (/^(맞벌이|신혼|미혼|생애\s*최초|무주택|주기형|혼합형|변동|고정|1주택)/.test(s) && s.length <= 20) return true;
    if (/(단지|아파트|어디)\s*(찾아|보여|추천|알려)/.test(s) && S.kind === 'plan') return false;
    return false;
  }

  /** 질문 종류(가벼운 판별 — 화면이 이 모듈을 부를지 정할 때) */
  function topicOf(text, log) {
    const t = String(text || '').trim(); if (!t || t.length > 120) return '';
    const K = KB();
    if (K && K.rumorOf(t) && (RX.rumor.test(t) || /\?$/.test(t))) return 'rumor';
    if (RX.flow.test(t)) return 'flow';
    if (RX.jwhy.test(t)) return 'jwhy';
    if (RX.lease.test(t)) return 'lease';
    if (RX.rtype.test(t)) return 'rtype';
    if (RX.bound.test(t)) return 'bound';
    if (RX.capQ.test(t) && (RX.what.test(t) || /\?/.test(t))) return 'cap';
    const c = readCond(t);
    /* 내 집 마련 플래너: 가구 조건(생애최초·신혼·맞벌이·자녀·출산)이나 대출 종류 질문이 있을 때만 — 현금·연봉만 말한 '얼마짜리 집 살 수 있어?'는 기존 예산 상담(길잡이 budget)이 그대로 */
    const house = /(생애\s*최초|생애\s*첫|첫\s*집|신혼|맞벌이|부부\s*합산|자녀|아이|신생아|출산|다자녀)/.test(t), loanQ = /(무슨\s*대출|어떤\s*대출|대출\s*(종류|뭐\s*받|뭘\s*받|어떤\s*거)|어떤\s*걸로\s*대출)/.test(t);
    const limitOnly = (/(한도|대출\s*(은|이|는)?\s*(얼마|몇)|얼마\s*(나|까지)?\s*(빌릴|나와|받))/.test(t) || /(디딤돌|보금자리|신생아|특례|정책\s*대출)\S*\s*.*(받을\s*수|조건|자격|되나|될까|대상)/.test(t)) && !RX.plan.test(t) && !loanQ;   // 한도·대출 얼마·정책 대출 자격 질문은 기존 계산(loan_limit·special_loan) 그대로   // '연봉 1억이면 대출 한도는요?' — 집값을 정한 한도 질문은 대출 한도 계산(loan_limit) 그대로
    if ((house || loanQ) && !limitOnly && (c.cash > 0 || c.income > 0) && (RX.plan.test(t) || /(살|사|매수|구입|마련|대출|가능)/.test(t)) && !/(추천|단지\s*(찾|목록|알려)|아파트\s*(목록|찾아|리스트|알려|추천))/.test(t)) return 'plan';
    const S = lastPl(log);
    if (S && isFollow(t, S)) return 'follow';
    return '';
  }

  /* ---------- 자료 ---------- */
  function rateOf(M) { const m = M && M.rate && M.rate.mort; return m && isFinite(m.v) && m.v > 0 ? { v: +m.v, src: `한국은행 은행 주담대 새 대출 평균 ${m.v}%(${ymKo(m.ym)})` } : null; }
  async function regionOf(t, env) {
    if (!env || !env.bjd || !MK() || !MK().regionFind) return null;
    try { const B = await env.bjd(); const R = MK().regionFind(String(t || ''), B); if (!R) return null;
      if (R.codes && R.codes.length) return { code: R.codes[0], name: R.name };
      if (R.amb && R.amb.length) { const s = R.amb.find(a => String(a.g).slice(0, 2) === '11') || R.amb[0]; return { code: s.g, name: s.name }; }
    } catch (e) { /* 지역을 못 읽으면 서울 기준 */ }
    return null;
  }
  const GNAME = { reg: '규제지역(서울 전역 등)', capfree: '수도권(규제지역 아님)', local: '지방(규제지역 아님)' };
  const OWN = { first: '생애최초', none: '무주택', one: '1주택(팔 예정)' };
  function condLine(h) {
    const a = [];
    if (h.cash > 0) a.push(`현금 ${won(h.cash)}`); if (h.income > 0) a.push(`${h.dual ? '부부 합산 ' : ''}연 소득 ${won(h.income)}`);
    a.push(OWN[h.own] || '무주택'); if (h.newly) a.push('신혼'); if (h.kids) a.push(`자녀 ${h.kids}명`); if (h.baby) a.push('2년 안 출산');
    a.push(h.rname ? `${h.rname}(${GNAME[h.g] || ''})` : `${GNAME[h.g] || ''}${h.code ? '' : ' 기준'}`);
    return a.join(' · ');
  }
  function basisLine(h) { return `금리 ${h.rate}%(${h.rateSrc || '가정'}) · ${h.term}년 원리금 균등 · 대출 규칙 ${KB().ASOF} 공식 발표 기준 · 참고용 계산`; }
  /** 플래너 화면 주소 — 현금·소득·다른 대출(개인 금융값)은 주소에 싣지 않고 이 기기 탭 저장(sessionStorage jdj_planfin, 30분)으로만 넘겨요(대출 계산기와 같은 원칙) */
  function planHref(h) {
    const p = new URLSearchParams(); ['price', 'kids', 'rate'].forEach(k => { if (h[k] > 0) p.set(k, h[k]); });
    if (h.own) p.set('own', h.own); if (h.code) p.set('code', h.code); ['newly', 'dual', 'baby'].forEach(k => { if (h[k]) p.set(k, 1); });
    try { if (root.sessionStorage && (h.cash > 0 || h.income > 0)) root.sessionStorage.setItem('jdj_planfin', JSON.stringify({ c: h.cash || 0, i: h.income || 0, d: h.debt || 0, at: Date.now() })); } catch (e) { /* 저장 못 하면 화면에서 다시 입력 */ }
    return 'plan/?' + p.toString();
  }
  function srcLinks(ids, n) { const K = KB(); return (ids || []).map(i => K.src(i)).filter(s => s && /^https:/.test(s.url)).slice(0, n || 1).map(s => ({ t: `${s.org} 원문`, href: s.url, ext: 1 })); }

  /* ---------- 답 만들기 ---------- */
  function planMsgs(h) {
    const P = PL(), r = P.plan(h), H = r.h;
    if (!r.top) {
      return [{ card: { head: `지금 조건으로는 집을 사기 어려워요`, ex: `${condLine(H)} 기준으로 대출과 현금을 합쳐도 취득세·중개보수·이사 비용을 낼 수 있는 집이 나오지 않아요. 현금이나 소득을 다시 알려 주시면 바로 다시 계산할게요.`, nums: [], asOf: basisLine(H) }, links: [{ t: '내 집 마련 플래너', href: planHref(H) }], sid: 'plan', pl: { kind: 'plan', h: hIn(H), at: Date.now() } }];
    }
    const top = r.top, at = r.at, b = at.best;
    const bankC = r.routes.find(x => x.id === 'bank' && x.rtype === 'cyc'), bankV = r.routes.find(x => x.id === 'bank' && x.rtype === 'var');
    const pol = r.routes.filter(x => x.id !== 'bank');
    const rows = [];
    /* 줄 모양 [설명(왼쪽, 줄바꿈), 짧은 꼬리(오른쪽 한 줄)] — 대화 카드 오른쪽 칸은 줄바꿈이 없어 길면 390px 화면 밖으로 넘침 */
    pol.forEach(x => rows.push(x.maxP > 0 ? [`${x.name}: 최대 ${won(x.maxP)} 집 · 대출 ${won(x.at.L)}`, '가능'] : [`${x.name}: ${x.fit && !x.fit.ok ? whyShort(x.fit.why[0]) : `집값 ${won(x.limitP)} 이하 · 현금 부족`}`, '안 됨']));
    rows.unshift([`은행 주담대: 주기형 최대 ${won(bankC.maxP)} 집 · 변동 ${won(bankV.maxP)} 집`, '가능']);
    const asked = +h.price > 0;
    const head = asked ? `${won(at.P)} 집이면 ${J(b.name, '으로', '로')} 최대 ${won(b.L)}을 빌릴 수 있어요` : `${J(condLine(H).split(' · ').slice(0, 3).join(' · '), '이면', '면')} 최대 약 ${won(top.maxP)} 집까지 볼 수 있어요`;
    const ex = asked
      ? `필요한 현금은 취득세·중개보수·이사 비용까지 ${won(b.need)}${b.need > H.cash ? ` — 가진 현금보다 ${won(b.need - H.cash)} 모자라요` : ` — 가진 현금 안이에요`}. 한 달 원리금은 약 ${wonM(b.pay)}(${b.rate}%, ${b.term}년)이에요.${b.id === 'bogeum' ? ` 금리: ${b.rateSrc}.${b.termWhy ? ' ' + b.termWhy + '.' : ''}` : ''}`
      : `가장 크게 나오는 길은 ${top.name}(대출 ${won(top.at.L)}, 한 달 약 ${wonM(top.at.pay)})이에요. 같은 현금이라도 어떤 대출을 쓰느냐에 따라 살 수 있는 집값이 달라져요.`;
    const msgs = [{ card: { head, ex, nums: [{ k: asked ? '집값' : '최대 집값', v: won(at.P) }, { k: '대출', v: won(b.L), s: b.name }, { k: '한 달 원리금', v: wonM(b.pay), s: `${b.rate}% · ${b.term}년` }, { k: '필요한 현금', v: won(b.need), s: '취득세·중개보수·이사 포함' }],
      ex2: rows.slice(0, 4), asOf: basisLine(H) }, links: [{ t: '내 집 마련 플래너에서 자세히', href: planHref(H) }].concat(srcLinks(b.src || ['fsc251015'])), sid: 'plan', pl: { kind: 'plan', h: hIn(H), at: Date.now() } }];
    /* 생애최초 여부를 말하지 않았으면: 무주택으로 계산하고 생애최초면 얼마나 달라지는지 한 줄(규제지역 LTV 40% → 70%) */
    if (!H.ownSaid && H.own === 'none') {
      const A = P.plan(Object.assign({}, hIn(H), { own: 'first' })), bA = asked && A.at ? A.at.best : null;
      const d = asked ? (bA ? bA.L - b.L : 0) : A.maxP - r.maxP;
      if (d > 0) msgs.push({ t: `생애최초 여부를 말씀하지 않아 무주택(이미 집을 가진 적 있음) 기준으로 계산했어요. 본인·배우자 모두 집을 가진 적이 없으면(생애최초) ${asked ? `대출이 ${won(bA.L)}로 ${won(d)} 늘어요` : `최대 집값이 ${won(A.maxP)}로 ${won(d)} 올라가요`} — 규제지역 담보 비율이 40%에서 70%로 높아져요.`, quick: [q('생애최초면?', '생애최초면?')] });
    }
    /* 경계선 효과(있을 때만) */
    if (r.bounds.length) msgs.push({ t: '경계선도 함께 보세요: ' + r.bounds.slice(0, 2).map(P.boundaryLine).join(' / '), why: '집값이 정책 대출 상한이나 가격대별 대출 문턱을 넘으면 대출이 갑자기 줄어 필요한 현금이 크게 늘어요.' });
    const qk = [q('변동이랑 주기형 금리 비교해줘', '금리 유형 비교')];
    if (H.cash > 0 && H.income > 0) qk.push(q(`현금 ${won(H.cash).replace(/ 원$/, '')} 연봉 ${won(H.income).replace(/ 원$/, '')}으로 살 수 있는 아파트 추천해줘`, '이 가격대 아파트 찾기'));
    qk.push(q('월세 올려 달라는데 사는 게 나아?', '지금 월세·전세와 비교'));
    msgs.push({ t: '조건을 바꿔 물어보셔도 돼요(예: 연봉 9천이면? · 맞벌이면? · 9억짜리면?). 실제 한도는 은행 심사·감정가로 달라지니 계약 전 은행·공사에서 꼭 확인해 주세요.', quick: qk });
    return msgs;
  }
  const whyShort = w => /출산/.test(w || '') ? '2년 안 출산·입양 가구만' : /소득/.test(w || '') ? String(w).replace('부부 합산 연소득', '소득').replace(/ 이하$/, ' 이하만') : /무주택|주택/.test(w || '') ? '무주택만' : /㎡/.test(w || '') ? String(w) : short(w || '', 20);
  const hIn = H => { const o = {}; ['cash', 'income', 'debt', 'own', 'ownSaid', 'age', 'newly', 'kids', 'baby', 'dual', 'code', 'rname', 'rate', 'rateSrc', 'price', 'rtype', 'selfIncome', 'single'].forEach(k => { if (H[k] != null && H[k] !== '' && H[k] !== 0) o[k] = H[k]; }); delete o.g; if (H.termSet) o.term = H.termAsked || H.term; return o; };

  function rtypeMsgs(h, hasCond) {
    const P = PL(), K = KB(), st = K.byId('stress');
    if (!hasCond) {
      const R = (root.JDJ_LOAN_RULES || req('./loan-rules.js'));
      return [{ card: { head: '금리 유형에 따라 같은 소득에서도 대출 한도가 달라져요', ex: '한도를 정할 때만 더하는 스트레스 금리가 유형마다 달라서예요(실제로 내는 이자는 그대로). 어느 쪽이 낫다고 정해진 답은 없고, 아래 조건에 따라 유리한 쪽이 달라요.',
        nums: st.nums, ex2: P.RTS.map(rt => [short(P.RT_WHEN[rt], 60), P.RT_SHORT[rt]]), asOf: `스트레스 금리 ${R.ASOF} 공식 발표 기준(수도권·규제지역, 만기 30년)` }, links: [{ t: '대출 한도 계산기', href: 'loan/' }].concat(srcLinks(st.src)), sid: 'plan_rtype', pl: { kind: 'rtype', h: hIn(h), at: Date.now() } },
        { t: '집값과 연 소득(부부 합산)을 알려 주시면 유형별 한도·한 달 상환을 내 숫자로 바로 비교해 드릴게요. 예: “9억 집, 연봉 1억 500, 현금 3억 3천”', why: '한도를 막는 게 소득(DSR)인지 집값 비율(LTV)·가격대 문턱인지에 따라 유형 차이가 커지기도, 없어지기도 해요.', quick: [q('9억 집, 연봉 1억 500만, 현금 3억 3천, 생애최초면 변동이랑 주기형 비교해줘', '예시로 보기')] }];
    }
    const r = P.plan(h), H = r.h, Pp = +H.price > 0 ? +H.price : r.maxP;
    const rows = P.rateTypes(Pp, H);
    const v = rows.find(x => x.rtype === 'var'), c = rows.find(x => x.rtype === 'cyc');
    const diff = c.L - v.L;
    const head = diff > 0 ? `${won(Pp)} 집이면 주기형 한도가 변동보다 ${won(diff)} 커요` : `${won(Pp)} 집이면 유형에 따라 한도 차이가 없어요`;
    const why = diff > 0 ? `소득 기준(DSR)이 한도를 막는데, 스트레스 금리가 변동 +${v.stress}%p · 주기형 +${c.stress}%p라 그래요.` : `한도를 막는 것이 소득이 아니라 ${c.by === 'CAP' ? '가격대별 최대 금액' : '집값 비율(LTV)'}이라 유형과 상관없이 같아요. 이때는 한도보다 금리 수준·금리가 오를 위험을 보고 고르면 돼요.`;
    return [{ card: { head, ex: `${why} 실제로 내는 이자는 고른 상품 금리 그대로예요. 금리가 1%p 오르면 변동은 한 달 ${wonM(v.payUp1 - v.pay)}쯤 바로 늘어요(주기형은 5년 뒤 다시 정할 때).`,
      nums: rows.slice(0, 4).map(x => ({ k: x.name, v: won(x.L), s: `월 ${wonM(x.pay)}` })), ex2: [[short(P.RT_WHEN.var, 60), '변동'], [short(P.RT_WHEN.cyc, 60), '주기형'], [short(P.RT_WHEN.fixed, 60), '고정']],
      asOf: basisLine(H) + ' · 네 유형 모두 같은 금리로 가정(실제 상품 금리는 유형·은행마다 달라요)' }, links: [{ t: '내 숫자로 자세히(플래너)', href: planHref(Object.assign({}, H, { price: Pp })) }].concat(srcLinks(st.src)), sid: 'plan_rtype', pl: { kind: 'rtype', h: hIn(Object.assign({}, H, { price: Pp })), at: Date.now() } },
      { t: '어느 쪽이 낫다고 정해 드리지는 않아요 — 한도가 꼭 필요하면 주기형·고정 쪽, 금리 하락을 기대하고 빨리 갚을 계획이면 변동을 따져 보는 식으로 조건을 비교해 보세요. 금리를 말씀해 주시면(예: 주기형 4.3%, 변동 4.0%) 그 금리로 다시 계산해요.', quick: [q('금리 1%p 오르면 한 달 얼마나 늘어?', '금리 오르면?'), q('연봉 9천이면?', '소득 바꿔 보기')] }];
  }

  function boundMsgs(t, h) {
    const K = KB(), P = PL(), f = flat(t);
    const id = /보금자리/.test(f) ? 'bogeum' : /신생아/.test(f) ? 'baby' : /디딤돌/.test(f) ? 'didim' : null;
    const m = /(\d+(?:\.\d+)?)\s*억/.exec(t), b = m ? Math.round(parseFloat(m[1]) * 10000) : null;
    const item = id ? K.byId(id) : K.byId('cap');
    const lim = id ? P.priceLimit(id, P.norm(h)) : null;
    let head, ex;
    if (id) {
      head = b != null && b >= lim ? `네, ${item.title.replace(/\(.*$/, '')}은 집값 ${won(lim)}을 넘으면 받을 수 없어요` : `${item.title.replace(/\(.*$/, '')}은 집값 ${won(lim)} 이하만 대상이에요`;
      ex = `${item.note || ''} 그래서 같은 단지라도 ${won(lim)} 아래 평형을 골라 정책 대출 혜택을 받는 경우가 많아요. ${won(lim)}을 넘으면 은행 주택담보대출(LTV·가격대별 최대 금액·스트레스 DSR)로 계산이 바뀌어요.`.trim();
    } else { head = `집값 문턱(${b ? won(b) : '15억·25억 원'})을 넘으면 대출 최대 금액이 줄어요`; ex = item.say; }
    const msgs = [{ card: { head, ex, nums: item.nums.slice(0, 4), asOf: `${item.checked} 공식 원문 확인 · ${item.status === 'official' ? '공식 발표' : '확정 전'}` }, links: (id ? [{ t: '대출 한도 계산기', href: 'loan/' }] : []).concat(srcLinks(item.src, 2)), sid: 'plan_bound', pl: { kind: 'bound', h: hIn(h), at: Date.now() } }];
    if (hasMoney(h) && (h.cash > 0 || h.income > 0)) {
      const H = P.norm(h), bs = P.boundaries(H, b || lim || 0);
      const x = bs.find(z => z.b === (id ? lim : b)) || bs[0];
      if (x) msgs.push({ t: `말씀하신 조건(${condLine(H)})으로 계산하면: ${P.boundaryLine(x)}.` });
    }
    msgs.push({ t: '현금·연 소득·생애최초 여부를 알려 주시면 경계선 아래와 위에서 필요한 현금이 얼마나 다른지 바로 계산해 드릴게요.', quick: [q('현금 2억, 연봉 5,500만, 생애최초면 어디까지 살 수 있어?', '예시로 계산'), q('15억 경계선이 뭐야?', '15억 경계선')] });
    return msgs;
  }

  function capMsgs(h) {
    const K = KB(), it = K.byId('cap'), P = PL();
    const msgs = [{ card: { head: '15억 경계선 = 집값 15억 원을 넘으면 주담대 최대 금액이 6억 → 4억 원으로 줄어드는 선이에요', ex: it.say + ' ' + it.note, nums: it.nums, asOf: `${it.checked} 공식 원문 확인 · 수도권·규제지역 주택 구입 주담대` }, links: [{ t: '대출 한도 계산기', href: 'loan/' }].concat(srcLinks(it.src, 2)), sid: 'plan_cap', pl: { kind: 'cap', h: hIn(h), at: Date.now() } }];
    const H = P.norm(Object.assign({ cash: 0, income: 20000, own: 'none' }, h));
    const a = P.bankAt(150000, H), c = P.bankAt(150100, H);
    msgs.push({ t: `예를 들어 집값 15억 원이면 대출 최대 ${won(a.L)}, 15억 100만 원이면 ${won(c.L)}이라 현금이 약 ${won(c.need - a.need)} 더 필요해요(무주택·소득이 충분할 때). 그래서 15억 원 바로 위 가격대는 현금 부담이 확 커져요.`, quick: [q('25억 넘으면 대출 얼마나 돼?', '25억 문턱'), q('현금 6억, 연봉 1억 2천이면 어디까지 살 수 있어?', '내 숫자로')] });
    return msgs;
  }

  function rumorMsgs(t, h) {
    const K = KB(), r = K.rumorOf(t);
    const msgs = [{ card: { head: '그 소문은 공식 발표와 달라요 — 정부가 사실이 아니라고 밝혔어요', ex: `${r.claim}: ${r.verdict} ${r.truth}`, nums: K.byId('cap').nums, asOf: `공식 규칙 ${KB().ASOF} 확인 · 부인 발언 ${dKo('2026-10-20')}(보도)` }, links: srcLinks(r.src, 3), sid: 'plan_rumor', pl: { kind: 'rumor', h: hIn(h), at: Date.now() } }];
    if (h.price > 0 && h.cash > 0 && h.income > 0) planMsgs(h).slice(0, -1).forEach(m => msgs.push(m));
    msgs.push({ t: '대출 규칙은 금융위원회 보도자료로 발표돼요. 소문을 듣고 서둘러 계약하기 전에 공식 발표가 있었는지 먼저 확인해 보세요 — 집예보도 매주 공식 출처를 점검해요.', quick: [q('15억 경계선이 뭐야?', '지금 규칙 보기'), q('요즘 시장 어때?', '요즘 흐름')] });
    return msgs;
  }

  function leaseMsgs(h, base) {
    const P = PL();
    const kind = h.lkind || 'wolse';
    let depNote = '';
    if (!(h.cash > 0) && h.dep > 0 && h.income > 0) { h = Object.assign({}, h, { cash: h.dep }); depNote = `현금은 따로 말씀하지 않아 지금 보증금 ${won(h.dep)}을 돌려받아 쓴다고 보고 계산했어요. `; }
    if (!(h.rent > 0 || h.dep > 0) || !(h.cash > 0 || h.income > 0)) {
      const R = P.lease(Object.assign({ cash: 0, income: 0 }, h), { kind, dep: h.dep || 0, rent: h.rent || 0, ask: h.ask || 0 }, base);
      return [{ card: { head: '먼저, 갱신요구권을 쓰면 5%까지만 올려 주면 돼요', ex: KB().byId('renew').say + (h.rent > 0 ? ` 지금 월세 ${wonM(h.rent)}이면 최대 ${wonM(R.renew.rent)}(+${wonM(R.capUp)})까지만이에요.` : h.dep > 0 && kind === 'jeonse' ? ` 지금 보증금 ${won(h.dep)}이면 최대 ${won(R.renew.dep)}까지만이에요.` : ''),
        nums: KB().byId('renew').nums, asOf: `주택임대차보호법 · ${KB().ASOF} 확인` }, links: srcLinks(['lawLease']), sid: 'plan_lease', pl: { kind: 'lease', h: hIn(h), at: Date.now() } },
        { t: '사는 게 나은지는 숫자로 비교해 볼게요. 지금 보증금·월세(또는 전세금), 쓸 수 있는 현금, 연 소득(부부 합산)을 알려 주세요. 예: “월세 보증금 1억에 90만 원, 30만 원 올려 달래. 현금 2억, 연봉 5,500, 생애최초, 노원 5억 8천 집”', why: '월세·전세로 2년 더 사는 비용과 사서 매달 갚는 돈(원금·이자)을 같은 기준으로 놓아야 비교가 돼요.', quick: [q('월세 보증금 1억에 90만 원인데 30만 원 올려 달래. 현금 2억, 연봉 5,500, 생애최초, 노원 5억 8천 집 사는 게 나아?', '예시로 비교')] }];
    }
    const R = P.lease(h, { kind, dep: h.dep || 0, rent: h.rent || 0, ask: h.ask || 0 }, base), H = R.h, B = R.buy;
    const stay = kind === 'wolse' ? `월 ${wonM(R.renew.rent)}` : `보증금 ${won(R.renew.dep)}(+${won(R.capUp)})`;
    const head = B ? `2년 더 살면 ${stay}, ${won(R.P)} 집을 사면 한 달 원리금 약 ${wonM(B.pay)}예요` : `갱신요구권으로 2년 더 살면 ${stay}예요`;
    const ex2 = [];
    ex2.push([`갱신요구권(5% 상한)으로 2년 더: ${kind === 'wolse' ? `월 ${wonM(R.renew.rent)}` : `보증금 ${won(R.renew.dep)}`}`, '2년']);
    if (R.askOver) ex2.push([`집주인 요구대로 새 계약: ${kind === 'wolse' ? `월 ${wonM(R.askNew.rent)}` : `보증금 ${won(R.askNew.dep)}`}`, '새 계약']);
    if (B) { ex2.push([`사기(${B.route}): 월 ${wonM(B.pay)} 중 이자 ${wonM(B.interest1)}`, '매달']); ex2.push([`살 때 한 번 드는 돈(취득세·중개보수·이사): ${won(B.extra)}`, '한 번']); }
    const ex = depNote + (R.askOver ? `요구하신 인상액은 5%를 넘어요. 갱신요구권을 쓰면 ${kind === 'wolse' ? `월 ${wonM(R.capUp)}` : won(R.capUp)}까지만 올려 주면 돼요(집주인 실거주면 거절될 수 있어요). ` : '') +
      (B ? `${B.by === 'DSR' ? `연 소득 기준(DSR·스트레스 금리)으로 대출이 ${won(B.L)}까지라 살 수 있는 집은 ${won(R.P)} 안팎이에요. ` : ''}사는 경우 한 달 원리금 중 원금 ${wonM(B.principal1)}은 내 집 지분으로 쌓이고, 실제 비용은 이자 ${wonM(B.interest1)}예요.${B.opp != null ? ` 집에 넣는 현금의 이자(기준금리 수준 가정)도 한 달 약 ${wonM(B.opp)} 놓치게 돼요.` : ''}${B.short > 0 ? ` 지금 현금으로는 ${won(B.short)} 모자라요.` : ''}` : '');
    return [{ card: { head, ex, nums: [{ k: '2년 더(5% 상한)', v: stay }, ...(B ? [{ k: '산다면 대출', v: won(B.L), s: B.route }, { k: '한 달 원리금', v: wonM(B.pay), s: `이자 ${wonM(B.interest1)}` }, { k: '필요한 현금', v: won(B.need), s: B.short > 0 ? `${won(B.short)} 모자람` : '가진 현금 안' }] : [])],
      ex2, asOf: basisLine(H) + (R.conv ? ` · 전월세 전환율 상한 ${R.conv}%(기준금리 + 2%p)` : '') }, links: [{ t: '내 집 마련 플래너', href: planHref(Object.assign({}, H, { price: R.P })) }, { t: '월세·전세 비교 계산', href: 'jeonse/' }].concat(srcLinks(['lawLease'])), sid: 'plan_lease', pl: { kind: 'lease', h: hIn(Object.assign({}, H, { lkind: kind, dep: h.dep, rent: h.rent, ask: h.ask })), at: Date.now() } },
      { t: '어느 쪽이 낫다고 정해 드리지는 않아요. 앞으로 2년 넘게 그 동네에 살 계획인지, 한 달 원리금을 소득에서 감당할 수 있는지, 집값이 내려도 버틸 수 있는지를 함께 따져 보세요. 집값 전망은 단정할 수 없어 계산에 넣지 않았어요.', quick: [q('변동이랑 주기형 금리 비교해줘', '금리 유형 비교'), q('요즘 시장 어때?', '요즘 흐름')] }];
  }

  /* ---------- 뉴스 흐름 ---------- */
  const GROUP = { '대출': '대출', '세금': '세금', '청약': '청약', '전세': '임대차', '정책': '정책', '시장': '시장', '공급': '시장', '재건축': '시장', '교통': '시장', '기타': '시장' };
  const G6 = ['정책', '시장', '대출', '세금', '청약', '임대차'];
  function newsRows(N, today, win) {
    const all = [].concat(Array.isArray(N && N.hist) ? N.hist : [], Array.isArray(N && N.items) ? N.items : []);
    const seen = new Map();
    all.forEach(x => { if (!x || !x.t || !/^\d{4}-\d{2}-\d{2}$/.test(String(x.d || ''))) return; const dd = days(x.d, today); if (dd < 0 || dd > win) return;
      const k = String(x.id || x.t); const p = seen.get(k); if (!p || (+x.n || 0) > (+p.n || 0)) seen.set(k, x); });
    const AS = root.JDJ_ASSIST || req('./assistant-core.js');
    return [...seen.values()].filter(x => !(AS && AS.offTopic && AS.offTopic(x.t))).map(x => Object.assign({}, x, { g: GROUP[x.k] || (/(전세|월세|임대)/.test(x.t) ? '임대차' : '시장') }));
  }
  function flowOf(N, today) {
    const r30 = newsRows(N, today, 30), r4 = newsRows(N, today, 4);
    const cnt = {}; G6.forEach(g => { cnt[g] = { n: 0, w: 0, top: null }; });
    r30.forEach(x => { const c = cnt[x.g]; c.n++; c.w += +x.n || 1; if (!c.top || (+x.n || 0) > (+c.top.n || 0)) c.top = x; });
    const order = G6.slice().sort((a, b) => cnt[b].w - cnt[a].w);
    const histDays = (N && Array.isArray(N.hist) && N.hist.length) ? Math.max(...N.hist.map(x => days(x.d, today)).filter(v => v >= 0 && v <= 30)) : 0;
    return { r30, r4, cnt, order, histDays: isFinite(histDays) ? histDays : 0 };
  }
  function rentChg(RI, codes) {
    if (!RI || !RI.sgg) return null;
    const one = g => { const a = RI.sgg[g] && RI.sgg[g].js; if (!Array.isArray(a) || a.length < 14) return null; let i = a.length - 1; while (i > 13 && !(a[i] > 0)) i--; const x = a[i], y = a[i - 12], z = a[i - 3]; return x > 0 && y > 0 ? { y1: (x / y - 1) * 100, m3: z > 0 ? (x / z - 1) * 100 : null, v: x } : null; };
    const vs = codes.map(one).filter(Boolean); if (!vs.length) return null;
    const med = a => { const s = a.slice().sort((p, q2) => p - q2), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
    return { y1: med(vs.map(v => v.y1)), m3: med(vs.filter(v => v.m3 != null).map(v => v.m3)), n: vs.length, to: RI.to };
  }
  const pct1 = v => `${v > 0 ? '+' : ''}${Math.round(v * 10) / 10}%`;
  function tag(t) { const c = KB().claimLevel(t); return c.lv === 'denied' ? '공식 부인' : c.lv === 'unconfirmed' ? '확정 아님' : c.lv === 'rumor' ? '소문 관련' : ''; }

  async function flowMsgs(env, today) {
    const safe = f => (typeof f === 'function' ? Promise.resolve(f()).catch(() => null) : Promise.resolve(null));
    const [N, M, PO, RI] = await Promise.all([safe(env.news), safe(env.market), safe(env.policy), safe(env.rentIndex)]);
    const F = flowOf(N, today), top = F.order[0];
    const rows = F.order.filter(g => F.cnt[g].top).slice(0, 4).map(g => { const x = F.cnt[g].top; const tg = tag(x.t); return [`[${g}] ${short(x.t, 48)}${tg ? ` (${tg})` : ''}`, `${dKo(x.d)} · ${x.n || 1}곳`]; });
    const nums = [];
    const rt = M && M.rate; if (rt && rt.mort && isFinite(rt.mort.v)) nums.push({ k: `주담대 새 대출 평균(${ymKo(rt.mort.ym)})`, v: `${rt.mort.v}%`, s: isFinite(rt.mort.chg) && rt.mort.chg ? `전달보다 ${rt.mort.chg > 0 ? '+' : ''}${rt.mort.chg}%p` : '한국은행' });
    if (rt && rt.base && isFinite(rt.base.v)) nums.push({ k: `기준금리(${ymKo(rt.base.ym)})`, v: `${rt.base.v}%`, s: isFinite(rt.base.chg) && rt.base.chg ? `${rt.base.chg > 0 ? '+' : ''}${rt.base.chg}%p` : '변동 없음' });
    const SEOUL = RI && RI.sgg ? Object.keys(RI.sgg).filter(g => g.slice(0, 2) === '11') : [];
    const rc = rentChg(RI, SEOUL); if (rc) nums.push({ k: '서울 전세 단가 1년', v: pct1(rc.y1), s: `구 ${rc.n}곳 중간 · ${ymKo(rc.to)}까지` });
    if (M && M.kr && isFinite(M.kr.n) && M.date && days(M.date, today) <= 1) nums.push({ k: `새 실거래(${dKo(M.date)})`, v: `${M.kr.n.toLocaleString('ko-KR')}건`, s: `신고가 ${M.kr.nhi}건` });
    const pol = (PO && Array.isArray(PO.policies) ? PO.policies : []);
    const offRecent = pol.filter(p => p && p.date && days(p.date, today) >= 0 && days(p.date, today) <= 30);
    const offNext = []; pol.forEach(p => (p.plan || []).forEach(s => { const d = String(s.d || ''); const dd = /^\d{4}-\d{2}-\d{2}$/.test(d) ? days(today, d) : null; if (dd != null && dd >= 0 && dd <= 60) offNext.push({ d, t: s.note || p.name, u: p.src && p.src[0] && p.src[0][1] }); }));
    const none = !F.r30.length;
    const head = none ? '최근 부동산 뉴스를 아직 모으지 못했어요 — 공식 자료로 흐름을 보여 드릴게요' : `최근 ${F.histDays >= 7 ? '30일' : '며칠'} 부동산 뉴스는 '${top}' 이야기가 가장 많았어요`;
    const ex = (none ? '' : `많이 다룬 순서로 주제별 대표 기사를 골랐어요(기사 제목 그대로, 오른쪽 = 날짜 · 다룬 언론사 수). '확정 아님'은 검토·전망 단계 보도라는 뜻이에요. `) +
      (F.histDays < 7 && !none ? `뉴스 기록은 ${F.histDays + 1}일 치부터 쌓이는 중이라 30일 흐름은 날마다 채워져요. ` : '') + '숫자는 한국은행·집예보 실거래 집계예요 — 집값이 오른다·내린다고 단정하지 않아요.';
    const msgs = [{ card: { head, ex, nums: nums.slice(0, 4), ex2: rows, asOf: `${N && N.at ? `뉴스 ${dKo(String(N.at).slice(0, 10))} 모음(언론 제목·링크)` : '뉴스 없음'} · 금리 한국은행 · 전세 집예보 전월세 실거래 집계` },
      links: [{ t: '오늘 브리핑', href: 'brief/' }].concat(F.r4.filter(x => /^https:/.test(String(x.u || ''))).slice(0, 1).map(x => ({ t: `원문: ${short(x.t, 20)}`, href: x.u, ext: 1 }))), sid: 'plan_flow', pl: { kind: 'flow', h: {}, at: Date.now() } }];
    const off = offRecent.map(p => `${dKo(p.date)} ${short(p.name, 40)}`).concat(offNext.slice(0, 2).map(s => `${dKo(s.d)} 예정: ${short(s.t, 46)}`));
    msgs.push({ t: off.length ? `정부 공식 발표·예정(원문 확인됨): ${off.slice(0, 3).join(' / ')}` : '최근 30일 안에 새로 확인된 정부 부동산 대책 발표는 없어요(집예보 정책 기록 기준). 지금 대출 규칙은 2025년 10월 15일 대책·2026년 8월 13일 유지 발표 그대로예요.',
      quick: [q('전세 왜 올라?', '전세가 오르는 이유'), q('15억 경계선이 뭐야?', '15억 경계선'), q('현금 3억, 연봉 7천, 생애최초인데 어디 살 수 있어?', '내 조건으로 계산')] });
    return msgs;
  }

  async function jwhyMsgs(t, env, today) {
    const safe = f => (typeof f === 'function' ? Promise.resolve(f()).catch(() => null) : Promise.resolve(null));
    const [N, RI] = await Promise.all([safe(env.news), safe(env.rentIndex)]);
    const rg = await regionOf(t, env);
    const NE = ['11350', '11320', '11305'];   // 노원·도봉·강북(서울 동북권 일부)
    const SEOUL = RI && RI.sgg ? Object.keys(RI.sgg).filter(g => g.slice(0, 2) === '11') : [];
    const mine = rg && rg.code ? rentChg(RI, [rg.code]) : null, se = rentChg(RI, SEOUL), ne = rentChg(RI, NE);
    const nums = [];
    if (mine) nums.push({ k: `${rg.name} 전세 단가`, v: `1년 ${pct1(mine.y1)}`, s: mine.m3 != null ? `최근 3개월 ${pct1(mine.m3)}` : '' });
    if (se) nums.push({ k: '서울(구 중간)', v: `1년 ${pct1(se.y1)}`, s: se.m3 != null ? `최근 3개월 ${pct1(se.m3)}` : '' });
    if (ne && !(rg && NE.indexOf(rg.code) >= 0)) nums.push({ k: '노원·도봉·강북', v: `1년 ${pct1(ne.y1)}`, s: ne.m3 != null ? `최근 3개월 ${pct1(ne.m3)}` : '' });
    const F = flowOf(N, today);
    const jn = F.r30.filter(x => x.g === '임대차').sort((a, b) => (+b.n || 0) - (+a.n || 0)).slice(0, 3).map(x => [`${short(x.t, 48)}${tag(x.t) ? ` (${tag(x.t)})` : ''}`, `${dKo(x.d)} · ${x.n || 1}곳`]);
    const up = se && se.y1 > 0;
    const head = se ? `서울 전세 단가는 1년 새 ${pct1(se.y1)}${up ? ' 올랐어요' : ' 움직였어요'} — 이유는 한 가지로 단정할 수 없어요` : '전세 흐름 자료를 아직 받지 못했어요';
    const ex = '자료로 확인되는 것과 보도에서 꼽는 이유를 나눠 볼게요. 보도에서 많이 꼽는 이유는 ① 전세로 나온 집(매물)이 줄어든 것 ② 월세로 바뀌는 계약이 늘어난 것 ③ 토지거래허가구역에서 산 집은 2년 실거주라 전세로 내놓기 어려운 점 ④ 대출 규제로 사는 대신 전세에 머무는 수요예요. 이건 보도·제도로 확인되는 요인이지, 집예보가 원인 크기를 검증한 것은 아니에요.';
    return [{ card: { head, ex, nums: nums.slice(0, 4), ex2: jn, asOf: `전세 단가: 집예보 전월세 실거래 집계(전용 3.3㎡당 중간값, ${se ? ymKo(se.to) : '-'}까지) · 기사 제목은 언론 모음 그대로` }, links: [{ t: '전세 안전 확인', href: 'jeonse/safety/' }, { t: '지도에서 전세 시세', href: 'map/' }].concat(srcLinks(['kr251015'])), sid: 'plan_jwhy', pl: { kind: 'jwhy', h: rg ? { code: rg.code, rname: rg.name } : {}, at: Date.now() } },
      { t: '재계약이 다가오면 갱신요구권(5% 상한)으로 2년 더 사는 것과, 사는 것을 숫자로 비교해 드릴 수 있어요.', quick: [q('전세 재계약인데 집주인이 올려 달래. 사는 게 나아?', '재계약 vs 매수'), q(`${rg ? rg.name.split(' ')[0] + ' ' : ''}아파트 전세 시세`, '우리 동네 전세 시세'), q('요즘 시장 어때?', '요즘 흐름')] }];
  }

  /* ---------- 한 번 묻고 답하기 ---------- env = { today, market(), news(), policy(), rentIndex(), bjd(), ctx } */
  async function turn(text, log, env) {
    env = env || {};
    const t = String(text || '').trim(), kind0 = topicOf(t, log); if (!kind0) return null;
    const today = env.today || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    if (kind0 === 'flow') return { kind: 'flow', msgs: polish(await flowMsgs(env, today)) };
    if (kind0 === 'jwhy') return { kind: 'jwhy', msgs: polish(await jwhyMsgs(t, env, today)) };
    const S = lastPl(log), c = readCond(t, env.ctx);
    let kind = kind0, h = {};
    if (kind0 === 'follow') { kind = S.kind === 'rumor' || S.kind === 'cap' || S.kind === 'bound' || S.kind === 'flow' || S.kind === 'jwhy' ? 'plan' : S.kind; h = Object.assign({}, S.h); if (c.single) { delete h.dual; delete h.newly; } if (c.rtype && kind === 'rtype') kind = 'plan'; }   // 유형 비교 뒤 '주기형으로 9억 집이면?' = 그 유형으로 고른 계획(필요한 현금까지)
    else if (S && S.h && (kind0 === 'rtype' || kind0 === 'lease' || kind0 === 'bound') && !(c.cash > 0 && c.income > 0)) h = Object.assign({}, S.h);   // 앞에서 말한 현금·소득을 그대로(다시 묻지 않음)
    if (kind0 === 'bound' || kind0 === 'cap') delete c.price;   // '6억 넘으면'의 6억은 문턱이지 살 집값이 아님
    if (c.own) c.ownSaid = 1;
    Object.assign(h, c);
    if (!h.code) { const rg = await regionOf(t, env); if (rg) { h.code = rg.code; h.rname = rg.name; } }
    if (h.code && !h.rname && env.ctx && env.ctx.sgg) { const s = (env.ctx.sgg || []).find(x => String(x.code) === String(h.code)); if (s) h.rname = s.name; }
    if (!(h.rate > 0) || !h.rateSrc) { const M = env.market ? await Promise.resolve(env.market()).catch(() => null) : null, r = rateOf(M); if (r && !(c.rate > 0)) { h.rate = r.v; h.rateSrc = r.src; } }
    const base = await (async () => { const M = env.market ? await Promise.resolve(env.market()).catch(() => null) : null; return M && M.rate && M.rate.base && isFinite(M.rate.base.v) ? +M.rate.base.v : null; })();
    let msgs;
    if (kind0 === 'rumor') msgs = rumorMsgs(t, h);
    else if (kind === 'cap') msgs = capMsgs(h);
    else if (kind === 'bound') msgs = boundMsgs(t, h);
    else if (kind === 'rtype') msgs = rtypeMsgs(h, (h.price > 0 || h.cash > 0) && h.income > 0);
    else if (kind === 'lease') { if (h.lkind == null && S && S.h && S.h.lkind) h.lkind = S.h.lkind; msgs = leaseMsgs(h, base); }
    else msgs = planMsgs(h);
    if (kind0 === 'follow') { const ch = Object.keys(c).filter(k => !/^(rname|lkind|rateSrc)$/.test(k)); if (ch.length && msgs[0]) msgs.unshift({ t: `바꾼 조건(${condLineDiff(c)})으로 다시 계산했어요.` }); }
    return { kind: kind0 === 'follow' ? 'follow_' + kind : kind, msgs: polish(msgs) };
  }
  /* 금액 뒤 조사 다듬기(…원예요 → …원이에요) */
  const JO = s0 => String(s0).replace(/원예요/g, '원이에요').replace(/원가 /g, '원이 ').replace(/원는 /g, '원은 ').replace(/원를 /g, '원을 ').replace(/원로 /g, '원으로 ');
  function polish(msgs) {
    (msgs || []).forEach(m => { if (m.t) m.t = JO(m.t); const c = m.card; if (c) { ['head', 'ex', 'asOf'].forEach(k => { if (c[k]) c[k] = JO(c[k]); }); (c.nums || []).forEach(n => { n.v = JO(n.v); if (n.s) n.s = JO(n.s); }); (c.ex2 || []).forEach(r => { r[0] = JO(r[0]); r[1] = JO(r[1]); }); } });
    return msgs;
  }
  function condLineDiff(c) {
    const a = [];
    if (c.cash > 0) a.push(`현금 ${won(c.cash)}`); if (c.income > 0) a.push(`연 소득 ${won(c.income)}`); if (c.price > 0) a.push(`집값 ${won(c.price)}`);
    if (c.own) a.push(OWN[c.own]); if (c.newly) a.push('신혼'); if (c.dual) a.push('맞벌이'); if (c.single) a.push('1인 가구'); if (c.kids) a.push(`자녀 ${c.kids}명`); if (c.baby) a.push('2년 안 출산');
    if (c.age) a.push(`만 ${c.age}세`); if (c.rtype) a.push(PL().RT_NAME[c.rtype]); if (c.rate > 0) a.push(`금리 ${c.rate}%`); if (c.term) a.push(`${c.term}년`); if (c.rname) a.push(c.rname);
    return a.join(' · ') || '조건';
  }

  const API = { topicOf, turn, readCond, isFollow, lastPl, flowOf, rentChg, newsRows, RX, GROUP };
  root.JDJ_APLAN = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
