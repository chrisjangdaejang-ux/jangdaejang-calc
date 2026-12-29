/* 집예보 AI 비서 '언어모델 연결 창구' — 혼합형 1단계(engine #141·#142, 대표 승인 2026-12-04 10:53).
   하는 일: 비서가 복잡한 문장(여러 조건·두 단지·조건 정정)을 받았을 때 '무엇을 계산할지 계획(JSON)'만 언어모델에게 받아 와요.
     숫자·세금·법률·예측은 언어모델이 만들지 않아요 — 계획에 적힌 도구(assets/assistant-tools.js 허용 목록)를 집예보 계산 엔진이 실행하고,
     답의 숫자는 모두 그 결과(값·근거·기준일·가정)에서만 나와요(assets/assistant-hybrid.js).
   지금 상태(대표 별도 승인 전 — #144 비용 · #145 개인정보):
     - 기본 공급자 = 'mock'(시험용 모의 응답, 기기 안에서 끝나고 바깥으로 아무것도 보내지 않음, 비용 0원).
     - 실제 공급자 어댑터('a'·'b')는 빈 껍데기예요. 열쇠(키)와 대표 승인 표시가 없으면 동작하지 않고, 이 파일에는 바깥으로 보내는 코드가 없어요.
   공통 처리(공급자와 상관없이 창구에서):
     1) 보내기 전 개인정보 가리기 — guide-core aiMask(전화·메일·주민번호·주소 번지·동호수·'이름은 ○○') + 이름·호칭('저는 ○○', '○○ 씨/님')
     2) 요청별 토큰·비용 상한(값 자리: LIMITS) · 하루 비용 상한 — 넘으면 보내지 않고 자체 경로로
     3) 꺼짐·키 없음·한도 초과·시간 초과·응답 이상이면 { ok:false, why } → 부르는 쪽이 기존 자체 경로(guide-core 길잡이)로 자동 대체
   (v86 — 대표 승인 2026-12-05 09:12 OpenAI 혼합형 내부 시험) 실제 연결 'server' 창구:
     - 열쇠(키)는 화면에 없어요. 서버(Apps Script action=llm)가 스크립트 속성 OPENAI_API_KEY 로 대신 불러요. 화면은 시험 코드(기기 localStorage)·익명 기기 번호만 보냄.
     - 서버가 '키 없음·시험 코드 없음/틀림'이면 지금처럼 모의 응답(mockFallback). 한도 초과·실패면 { ok:false } → 자체 경로(길잡이)로 즉시 대체.
     - 모델 나누기 pickModel: 기본 GPT-6 Luna, 복합 상담(여러 고민·세금/대출/갈아타기/은퇴 설계·조건 정정·긴 문장)·Luna 확신 낮음은 GPT-6.2 Sol.
     - chat(): 도구 왕복 상담(최대 4번) — 서버가 돌려준 도구 요청을 이 기기의 집예보 계산 도구로 실행해 결과를 다시 보냄 → 최종 답의 숫자는 numGuard 로 도구 결과·사용자 글과 대조(없는 숫자 문장은 뺌).
   브라우저 window.JDJ_LLM, node require 둘 다. 시험: node tools/assistant-hybrid-test.js · node tools/assistant-llm-test.js */
(function (root) {
  'use strict';
  const GC = () => root.JDJ_GUIDE_CORE || (typeof require === 'function' ? require('./guide-core.js') : null);

  /* ---------- 상한(값 자리 — 실제 연결 전 대표 승인 때 확정) ----------
     maxIn·maxOut: 한 번에 보내는·받는 글 조각(토큰) 상한 · maxWon: 한 번 비용 상한(원) · dayWon: 기기 하루 비용 상한(원) · ms: 기다리는 시간 */
  const LIMITS = { maxIn: 3000, maxOut: 800, maxWon: 15, dayWon: 300, ms: 9000, turns: 6 };
  /* 공급자별 단가(1백만 토큰당 달러) — 실제 값은 연결 승인 때 공식 요금표로 다시 확인(engine docs/collab/37 13장). mock 은 0 */
  const PRICE = { mock: { in: 0, out: 0 }, a: { in: 1, out: 5 }, b: { in: 0.4, out: 1.6 },
    luna: { in: 0.10, cin: 0.01, out: 0.50 }, sol: { in: 2.00, cin: 0.10, out: 10.00 } };   // v86 OpenAI 공식 가격표(2026-12-05 확인) — 서버 LLM_PRICE 와 같은 값
  const MODELS = { luna: 'gpt-6-luna', sol: 'gpt-6.2-sol' };
  const ROUNDS = 4, CONF_MIN = 0.6;
  const USD = 1450;   // 1달러 = 1,450원 가정(37 문서 9장과 같은 값)

  /* ---------- 개인정보 가리기 ---------- */
  /** 보내기 전 가리기: aiMask(서버와 같은 규칙) + 이름·호칭 */
  function mask(text, n) {
    const G = GC();
    let t = G ? G.aiMask(text, n || 1000) : String(text || '').slice(0, n || 1000);
    t = t.replace(/(저는|전|제가|나는|난)\s+[가-힣]{2,4}(입니다|이에요|예요|이고|인데|라고|고|이며|임)(?=[\s.,!?]|$)/g, '$1 ○○$2')
      .replace(/(^|[\s(])[가-힣]{2,4}\s?(씨|님)(?=[이가은는을를께에도의\s.,!?]|$)/g, '$1○○$2')
      .replace(/\d{2,3}\s*동\s*\d{3,4}\s*호|\d{3,4}\s*호(?!선)/g, '○동 ○호')
      .replace(/(주민|여권|운전면허|계좌)\s*(등록)?\s*번호\s*[:은는]?\s*[\d-]{6,}/g, '$1번호 [가림]');
    return t;
  }

  /* ---------- 토큰·비용 어림 ---------- */
  /** 글 길이로 토큰 어림(한글은 글자당 1토큰 정도로 넉넉히, 영문·숫자는 4글자당 1) */
  function tokens(s) {
    const t = typeof s === 'string' ? s : JSON.stringify(s || '');
    const ko = (t.match(/[가-힣]/g) || []).length;
    return Math.ceil(ko + (t.length - ko) / 4);
  }
  function wonOf(provider, tin, tout) { const p = PRICE[provider] || PRICE.a; return Math.round(((tin * p.in + tout * p.out) / 1e6) * USD * 100) / 100; }

  /* ---------- 공급자 어댑터 ----------
     모양: { id, ready(cfg) → true/false, plan(req, cfg) → Promise<계획 JSON 또는 글> }
     계획 JSON 모양(허용 도구만 — 창구 밖에서 assistant-tools.js validate 가 다시 확인):
       { goal: 'switch'|'loan'|'hold'|'fill'|'correct'|'none', say: '한두 문장(숫자 없이)', slots: {이름: 값}, calls: [{ id, tool, args }], ask: ['칸 이름'] } */
  const ADAPTERS = {};
  /* 실제 공급자 빈 껍데기 — 열쇠와 대표 승인 표시(cfg.approved === true)가 있어야만 준비됨. 보내는 코드는 승인 뒤 따로 넣어요(지금은 없음) */
  function shell(id) {
    return { id, real: true, ready: cfg => !!(cfg && cfg.key && cfg.approved === true), plan: () => Promise.reject(new Error('not_connected')) };
  }
  ADAPTERS.a = shell('a');
  ADAPTERS.b = shell('b');

  /* 모의(가짜) 언어모델 — 실제 모델이 돌려줄 '계획 JSON'을 시나리오별로 미리 정해 둔 것. 바깥 전송 없음·비용 0.
     script(시험용): 함수(req) 또는 계획 목록 — 차례로 돌려줘요(숫자를 지어내는 계획·이상한 도구 등 일부러 틀린 응답 시험) */
  function mockAdapter() {
    const A = { id: 'mock', real: false, script: null, calls: 0, last: null,
      ready: () => true,
      plan(req) {
        A.calls++; A.last = req;
        if (typeof A.script === 'function') return Promise.resolve(A.script(req));
        if (Array.isArray(A.script) && A.script.length) return Promise.resolve(A.script.shift());
        return Promise.resolve(mockPlan(req));
      } };
    return A;
  }
  /* 모의 계획: 가린 문장만 보고 정해진 모양으로 — 숫자 칸은 문장에 적힌 금액을 그대로 옮기기만(창구 밖에서 다시 확인) */
  const NAME_CUT = /(아파트|단지를|단지는|을|를|은|는|이|가)$/;
  /* 앞 문장·금액('25억에')은 이름에서 빼요(300문항 채점 12/5) */
  function cleanName(s) { let t = String(s || '').split(/[?!.。]\s/).pop().replace(/[?!.,]/g, ' ').trim().split(/\s+/).filter(w => !/\d/.test(w) || /단지|차$/.test(w) || /^[가-힣A-Za-z]{2,}\d{1,3}$/.test(w)).slice(-3).join(' '); t = t.replace(/\s*(아파트)$/, ''); while (NAME_CUT.test(t) && t.length > 2 && !/단지$/.test(t)) t = t.replace(NAME_CUT, ''); return t.trim(); }
  function josa(w, pair) { const [a, b] = pair.split('/'), c = w.charCodeAt(w.length - 1), j = c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : 0; return w + (pair === '으로/로' ? (j && j !== 8 ? a : b) : j ? a : b); }
  /** 문장 속 갈아타기·양도세 조건(산 때·산 값·팔 값·연 소득·집 수·실제로 산 기간) — 앞 대화 이어 채우기와 첫 문장에서 함께 써요 */
  function condSlots(t, money, flat) {
      const slots = {}, ym = /(20\d\d)\s*년\s*(?:(\d{1,2})\s*월)?/.exec(t);
      if (ym) slots.acq = ym[2] ? `${ym[1]}-${String(ym[2]).padStart(2, '0')}` : ym[1];
      if (money.acqp) slots.acqp = money.acqp; else if (money.price && /(샀|산|매수|구입|취득)/.test(flat)) slots.acqp = money.price;
      if (money.salep) slots.salep = money.salep; else if (money.price && /(팔|매도)/.test(flat) && !/(샀|산값|매수|구입)/.test(flat)) slots.salep = money.price;
      if (money.income) slots.income = money.income;
      if (/(하나|한채|1채|1주택|이것만|그것만|이집만|이거하나)/.test(flat)) slots.hh = 1; else { const h = /(\d)\s*(채|주택)/.exec(t) || (/(두|세)\s*채/.exec(t) ? { 1: { 두: 2, 세: 3 }[/(두|세)\s*채/.exec(t)[1]] } : null); if (h) slots.hh = Math.min(3, +h[1]); }
      const ry = /(거주|살았|살았던|실거주|산\s*기간)\D{0,8}?(\d{1,2})\s*년/.exec(t) || /(\d{1,2})\s*년\s*(동안\s*)?(거주|살았|실거주)/.exec(t);
      if (ry) slots.rs_years = +(ry[2] && /\d/.test(ry[2]) ? ry[2] : ry[1]);
      else if (/(쭉살|계속살|줄곧살|산날부터살|들어가살)/.test(flat)) slots.rs = 'acq';
      else if (/(안살|살지않|거주안|세줬|전세줬|월세줬)/.test(flat)) slots.rs = 'none';
      /* 남은 대출('대출 3억 남았어' — 판 돈에서 먼저 갚을 돈, 비서톡 연속 상담 J04) */
      { const G = GC(), dm = /(대출|빚|주담대)\s*(?:잔액\s*)?(?:이\s*|은\s*)?(\d+(?:\.\d+)?\s*억(?:\s*\d+\s*천?\s*만?)?|\d[\d,]*\s*천\s*만?)\s*(?:원\s*)?(?:이\s*|정도\s*)?(남|있)/.exec(t);
        if (dm && G) { const v = (G.moneys(dm[2])[0] || {}).v; if (v > 0) slots.debt = v; } }
      return slots;
  }
  /** 금액만 있는 갈아타기 문장 → 판 값·살 값·양도세·취득세·대출·갚을 대출·현금(앞말로 역할 구분) */
  function fundSlots(t, G) {
    const out = {};
    for (const m of G.moneys(t)) {
      const b = t.slice(Math.max(0, m.i - 8), m.i).replace(/\s/g, ''), a = t.slice(m.i + m.s.length, m.i + m.s.length + 8).replace(/\s/g, '');
      if (/양도세\S{0,2}$/.test(b)) out.cgt_tax = m.v;
      else if (/취득세\S{0,2}$/.test(b)) out.buy_tax = m.v;
      else if (/(갚을|남은|기존)대출\S{0,2}$|대출잔액\S{0,2}$/.test(b)) out.debt = m.v;
      else if (/대출\S{0,2}$/.test(b)) out.loan_amt = m.v;
      else if (/(현금|가진돈|모은돈)\S{0,2}$/.test(b)) out.cash = m.v;
      else if (/^(에)?(팔|매도)/.test(a) && out.salep == null) out.salep = m.v;
      else if ((/^(짜리)?(집|아파트|주택)?(을|를)?(사|살|매수|갈아|으로|로)/.test(a) || /팔고\S{0,4}$/.test(b)) && out.buyp == null) out.buyp = m.v;
    }
    return out;
  }
  function mockPlan(req) {
    const G = GC(), t = String((req && req.text) || ''), flat = t.replace(/\s/g, ''), pend = (req && req.pending) || null;
    const money = G ? G.extract(t, { today: req && req.today }).money : {};
    /* ① 'A 팔고 B 사려는데' — 두 단지 갈아타기 */
    const sw = /^(.*?)\s*(팔고|팔아서|매도하고|처분하고)\s*(.*?)\s*(사려|사고\s*싶|살까|사면|매수|사도|사는|사요|갈아타|로\s*옮|으로\s*옮|가면|가려)/.exec(t);
    if (sw) {
      const GEN = /^(지금|우리|내|현재|원래|살던|사는)?\s*(집|아파트|주택|데|곳)?$|넓은|작은|큰|좋은|^\S*(집|데|곳)$/;   // '지금 집'·'넓은 데'는 단지 이름이 아님(300문항 채점 12/5)
      let sell = cleanName(sw[1]), buy = cleanName(sw[3]);
      if (GEN.test(sell)) sell = ''; if (GEN.test(buy)) buy = '';
      /* 단지 이름 없이 금액만('20억에 팔고 25억 집 사요, 양도세 5천·취득세·대출 4억') — 순자금 계산(switch_funds) 칸만 */
      if ((!sell || !buy) && G) {
        const fs0 = fundSlots(t, G);
        if (fs0.salep && fs0.buyp) return { goal: 'switch', say: '판 돈과 살 집에 드는 돈을 나란히 계산해 볼게요.', slots: fs0, calls: [], ask: [] };
      }
      if (sell && buy) {
        const slots = Object.assign(condSlots(t, money, flat), { sell_name: sell, buy_name: buy });   // 한 문장에 산 때·산 값·집 수·거주까지 있으면 함께(300문항 채점 12/5)
        delete slots.salep; if (money.salep) slots.salep = money.salep;
        return { goal: 'switch', say: `${josa(sell, '을/를')} 팔고 ${josa(buy, '으로/로')} 옮기는 계획이군요. 두 단지 최근 거래와 세금, 대출을 차례로 계산해 볼게요.`, slots,
          calls: [{ id: 's', tool: 'danji_find', args: { name: sell } }, { id: 'b', tool: 'danji_find', args: { name: buy } },
            { id: 'sp', tool: 'recent_trades', args: { danji: '$s' } }, { id: 'bp', tool: 'recent_trades', args: { danji: '$b' } }],
          ask: ['acq', 'acqp', 'hh', 'rs'] };
      }
    }
    /* ② '9억 집 사려는데 연봉 7천이면 대출 얼마' — 금액 역할을 문맥으로(집 앞 금액 = 집값, 연봉 뒤 금액 = 소득) */
    /* 전세 살다 집 사기('전세에서 매매로 갈아타고 싶어. 보증금 7억, 전세대출 3억 5천, 현금 1억, 연봉 1억')는 대출 한도 상담이 아니에요 —
       '전세대출'만 있고 보증금이 있으면 규칙 길잡이(전세에서 집 사기)로 넘겨 네 금액을 모두 써요(대표 12/10 19:49 실제 앱 실패, engine #168·#174) */
    const r2b = /(전세|월세)(에서|살다가?|사는데|살고있는데)\S{0,4}(매매|매수|집사|내집|갈아타)|(보증금|전세금)(을|를)?(빼서|빼고|으로)\S{0,6}(사|매수|매매)/.test(flat)
      || (/(전세|임차)?보증금|전세금/.test(flat) && /전세(자금)?대출/.test(flat) && !/(대출|주담대|빌릴|한도)/.test(flat.replace(/전세(자금)?대출/g, '')));
    if (!r2b && /(대출|주담대|빌릴|한도)/.test(flat) && /(연봉|소득|월급)/.test(flat)) {
      const mm = G ? G.moneys(t) : [], slots = {};
      for (const m of mm) {
        const after = t.slice(m.i + m.s.length, m.i + m.s.length + 6).replace(/\s/g, ''), before = t.slice(Math.max(0, m.i - 6), m.i).replace(/\s/g, '');
        if (/(연봉|소득|월급)\S{0,2}$/.test(before)) slots.income = m.v;
        else if (/^(짜리)?(집|아파트|주택|빌라)/.test(after) || /(집값|매매가)\S{0,2}$/.test(before)) slots.price = m.v;
      }
      return { goal: 'loan', say: '집값과 연 소득으로 받을 수 있는 대출을 계산해 볼게요.', slots, calls: [], ask: ['own', 'region'] };
    }
    /* ④ 종부세 — '공시 16억 집에 살고 있는데 내년 종부세'(공시가격·실제로 사는지·과세 연도·나이·가진 기간) · 앞 대화가 종부세면 이어서 채우기/정정 */
    const holdQ = /(종부세|종합부동산세|보유세)/.test(flat);
    if (holdQ || (pend && pend.goal === 'hold')) {
      const slots = {}, y0 = +String((req && req.today) || '').slice(0, 4) || 2026;
      if (money.pub) slots.pub = money.pub;
      if (/(안살|안사는|살지않|거주안|비거주|세줬|세를줬|세주|세를주|세입자|전세줬|월세줬|전세놓|월세놓)/.test(flat)) slots.resident = 'n';
      else if (/(살고있|실거주|거주중|직접살|들어가살|쭉살|지금살|사는집|살아요)/.test(flat)) slots.resident = 'y';
      const yy = /(20[23]\d)\s*년/.exec(t);
      if (yy && +yy[1] >= 2026 && +yy[1] <= 2030) slots.year = +yy[1]; else if (/내년/.test(flat)) slots.year = y0 + 1; else if (/후년/.test(flat)) slots.year = y0 + 2;
      const ag = /(\d{2,3})\s*(세|살)/.exec(t); if (ag) slots.age = +ag[1];
      const hy = /(\d{1,2})\s*년\s*(째\s*)?(보유|가지|가졌|갖고|됐|넘게)/.exec(t) || /보유\s*(기간\s*)?(\d{1,2})\s*년/.exec(t);
      if (hy) slots.hold_years = +(/^\d+$/.test(hy[1]) ? hy[1] : hy[2]);
      if (/(두채|2채|2주택|세채|3채|다주택)/.test(flat)) slots.hh = /(세채|3채)/.test(flat) ? 3 : 2; else if (/(한채|1채|1주택|이집하나|하나뿐)/.test(flat)) slots.hh = 1;
      if (pend && pend.goal === 'hold' && !holdQ) {
        const correct = /(아니|정정|잘못|다시|였어|이었어|었어|바꿔|사실)/.test(flat);
        if (Object.keys(slots).length || (pend.need || []).indexOf('pub') >= 0) return { goal: correct ? 'correct' : 'fill', say: correct ? '말씀하신 조건으로 고쳐서 다시 계산할게요.' : '알려 주신 조건으로 이어서 계산할게요.', slots, calls: [], ask: [] };
      } else if (holdQ) return { goal: 'hold', say: '종부세는 공시가격과 실제로 사는지에 따라 달라져요. 지금 법과 바뀌는 법으로 나란히 계산해 볼게요.', slots, calls: [], ask: ['pub', 'resident'] };
    }
    /* ③ 앞 대화에 이어서: 빠진 조건 채우기·조건 정정('아 거주는 5년이었어') */
    if (pend && pend.goal === 'loan') {
      const slots = {}, ex = G ? G.extract(t, { today: req && req.today }) : {};
      if (/서울/.test(flat)) slots.region = '서울'; else if (/비규제/.test(flat)) slots.region = '비규제'; else if (ex.region) slots.region = ex.region.name.split(' ').pop();
      if (/(생애최초|첫집|생애첫|처음집)/.test(flat)) slots.own = 'first'; else if (/무주택/.test(flat)) slots.own = 'none';
      if (money.income) slots.income = money.income; if (money.price) slots.price = money.price;
      if (Object.keys(slots).length) return { goal: 'fill', say: '알려 주신 조건으로 다시 맞춰 볼게요.', slots, calls: [], ask: [] };
    }
    if (pend && pend.goal) {
      const slots = condSlots(t, money, flat);
      const correct = /(아니|정정|잘못|다시|였어|이었어|였어요|이었어요|었어|맞아|바꿔)/.test(flat);
      if (Object.keys(slots).length) return { goal: correct ? 'correct' : 'fill', say: correct ? '말씀하신 조건으로 고쳐서 다시 계산할게요.' : '알려 주신 조건으로 이어서 계산할게요.', slots, calls: [], ask: [] };
      /* '세금까지 빼면?' — 새 값 없이 같은 계산을 세금까지 이어서(되물을 칸이 있으면 그 칸을 이유와 함께 물음) */
      if (pend.goal === 'switch' && /(세금|양도세|취득세|빼면|넣으면|포함)/.test(flat)) return { goal: 'fill', say: '세금까지 넣어서 이어서 볼게요.', slots: {}, calls: [], ask: [] };
    }
    return { goal: 'none' };
  }
  ADAPTERS.mock = mockAdapter();

  /* ---------- v86 모델 나누기 ----------
     기본 Luna(인사·간단 질문·요약·되묻기 답). 아래 중 하나면 6.2 Sol: 고민 종류 2개 이상 · 조건 정정 · 아주 긴 문장
     · (상담 chat 만) 세금/대출/갈아타기/은퇴 '설계'(금액 2개 이상 또는 60자 이상) — 계획(plan)은 숫자·문장을 집예보 계산 흐름이 만들어 Luna 로 충분(확신 낮으면 Sol).
     Luna 계획의 확신(conf)이 CONF_MIN 보다 낮으면 같은 질문을 Sol 로 한 번 더(plan 안에서). 근거·비용 계산: 엔진 docs/collab/37 14장.
     v13(실제 AI 시험 12/10): '이 빌라 전세 안전해?'가 '빌라'(재개발로 셈)+'전세' 두 고민으로 잡혀 Sol(약 54원·22초)로 가던 것 — 빌라만으로는 재개발로 세지 않음 */
  const INTENTS = [['tax', /(양도세|취득세|종부세|종합부동산세|보유세|세금|비과세|증여|상속)/], ['loan', /(대출|주담대|DSR|LTV|한도|금리|이자)/i], ['switch', /(갈아타|팔고|팔아서|매도하고|처분하고|옮기)/],
    ['retire', /(은퇴|노후|연금|주택연금|생활비)/], ['cy', /(청약|가점|특공|특별공급)/], ['redev', /(재개발|재건축|조합|몸테크)/], ['rent', /(전세|월세|보증금|재계약)/]];
  const CORRECT = /(아니|정정|잘못|였어|이었어|었어요|바꿔|사실은|다시\s*계산)/;
  function pickModel(req, kind) {
    /* 시험 전용(대표 12/16 비용 조사 — 일반 방문자는 서버가 Luna 만 쓰므로 고객이 실제로 받는 품질을 재려고): 시험 실행기가 localStorage jdj_ai_tier=luna 를 넣으면 기본 모델만 */
    try { if (root.localStorage && root.localStorage.getItem('jdj_ai_runner') === '1' && root.localStorage.getItem('jdj_ai_tier') === 'luna') return { tier: 'luna', why: 'forced:test' }; } catch (e) { /* 저장소 막힘 */ }
    const t = String((req && req.text) || ''), f = t.replace(/\s/g, ''), G = GC();
    const hit = INTENTS.filter(([, re]) => re.test(f)).map(([k]) => k);
    const money = G ? G.moneys(t).length : (t.match(/\d+\s*(억|천|만)/g) || []).length;
    const pending = !!(req && req.pending && req.pending.goal);
    if (hit.length >= 2) return { tier: 'sol', why: 'multi:' + hit.join('+') };
    if (pending && CORRECT.test(f)) return { tier: 'sol', why: 'correct' };
    if (kind === 'chat' && hit.some(k => ['tax', 'loan', 'switch', 'retire'].indexOf(k) >= 0) && (money >= 2 || t.length >= 60)) return { tier: 'sol', why: 'design:' + hit.join('+') };
    if (t.length >= 160) return { tier: 'sol', why: 'long' };
    return { tier: 'luna', why: hit.length ? 'simple:' + hit[0] : 'simple' };
  }
  /** 도구 설명(OpenAI function 모양) — assistant-tools.js 허용 목록에서 그대로 만들어요(새 도구 없음) */
  const ASSUMABLE = { money: 1, int: 1, when: 1, enum: 1, q: 1 };   // 가정해 넣을 수 있는 인자 갈래(단지·지역·이름은 가정 금지)
  function toolDefs(TL) {
    TL = TL || root.JDJ_ATOOLS || (typeof require === 'function' ? require('./assistant-tools.js') : null);
    if (!TL) return [];
    const ty = s => (s.desc ? Object.assign(ty0(s), { description: s.desc }) : ty0(s));   // 칸 설명(desc) — 도구 설명은 600자에서 잘려 칸 쪽에 적음
    const ty0 = s => s.type === 'money' ? { type: 'integer', description: '만 원 단위 정수(사용자가 말한 금액, 또는 assume 에 밝힌 가정 금액)' } : s.type === 'int' ? { type: s.dec ? 'number' : 'integer', minimum: s.min, maximum: s.max }
      : s.type === 'when' ? { type: 'string', description: 'YYYY 또는 YYYY-MM 또는 YYYY-MM-DD' } : s.type === 'enum' ? { type: 'string', enum: s.opts } : s.type === 'code' ? { type: 'string', description: '시·군·구 코드 5자리' }
      : s.type === 'q' ? { type: 'string', description: '짧은 한국어 질문 한 문장(사용자가 말한 값, 또는 assume 에 밝힌 가정 값)' }
      : s.type === 'danji' ? { type: 'object', description: 'danji_find 결과 value 그대로', properties: { code: { type: 'string' }, dong: { type: 'string' }, apt: { type: 'string' }, jibun: { type: 'string' } }, required: ['code', 'dong', 'apt'] } : { type: 'string' };
    return TL.NAMES.map(n => { const T = TL.TOOLS[n], props = {}, req = [];
      Object.keys(T.args).forEach(k => { props[k] = ty(T.args[k]); if (T.args[k].req) req.push(k); });
      /* 가정하고 먼저 답하기(12/16 일반 AI 비교 시험 36/105 — 조건이 모자라면 되묻기·'확인하지 못했어요'로 미뤄 일반 AI 보다 못했던 것): 계산 인자가 있는 도구는 assume(가정 한 줄)을 받아요 */
      if (Object.keys(T.args).some(k => ASSUMABLE[T.args[k].type])) props.assume = { type: 'string', description: '사용자가 말하지 않은 값을 가장 흔한 경우로 가정해 넣을 때만 — 가정 한 줄(예 "무주택·수도권" — 금리·기간은 도구 기본값을 따르고 소득은 가정하지 말고 물어보기). 넣으면 답 첫 문단에 "가정: …"을 밝혀요' };
      return { name: n, description: `${T.t} — 집예보 계산 도구(공개 자료·법령 규칙). 결과의 value·basis·asOf·assume 만 근거로 써요.${T.d ? ' ' + T.d : ''}`, parameters: { type: 'object', properties: props, required: req } }; });
  }
  /* ---------- v86 지어낸 숫자 막기 ----------
     답 문장의 숫자가 도구 결과·사용자 글(·오늘 날짜)에 있는 수이거나 그 수의 흔한 표기(만 원 → 억·만, 비율 → %, 원 → 만 원)일 때만 남겨요. 아니면 그 문장을 통째로 뺌. */
  /* '5천만'·'3천' 처럼 천 단위 말을 숫자로(5천만 → 5000만) 바꾼 뒤 숫자만 뽑아요 */
  const numsOf = s => (String(s || '').replace(/(\d),(?=\d{3})/g, '$1').replace(/(\d+(?:\.\d+)?)\s*천/g, (m, n) => String(Math.round(+n * 1000))).match(/\d+(?:\.\d+)?/g) || []);
  const nrm = x => String(Math.round(+x * 100) / 100);
  function allowSet(sources) {
    const A = new Set(), add = x => { if (isFinite(+x)) A.add(nrm(x)); };
    /* 날짜 '2026.02.12'·'202602'(도구 결과 모양)는 연·월·일로 나눠 넣음 — 소수로 읽으면 '2월'의 2가 근거 없는 숫자로 빠져 '최고가 2026년 2월 12일 …' 문장이 통째로 지워지던 것(12/10 실제 AI 시험 '대상 전환 실패'·숫자) */
    /* 기간 날짜 짝(P0 12/27 qa0807 — 도구 '2023.12.24~2026.12.23'은 연·월·일로 나뉘는데 답의 같은 날짜는 '2026.12'(소수)로 읽혀 근거 없는 숫자로 빠지고 재작성 왕복이 한 번 더 들던 것):
       답 쪽 모양(연.월 소수 — '2026.12')도 함께 넣음 · JSON 글의 '\\n2026.07.12'처럼 앞이 글자여도 날짜로(앞뒤가 숫자·점만 아니면) */
    const dates = s => s.replace(/(?<![\d.])((?:19|20)\d\d)[.\-/]([01]?\d)(?:[.\-/]([0-3]?\d))?(?![\d])/g, (m, y, mo, d) => ` ${y} ${+mo}${d ? ' ' + (+d) : ''} ${y}.${String(+mo).padStart(2, '0')} `)
      .replace(/"((?:19|20)\d\d)(0[1-9]|1[0-2])([0-3]\d)?"/g, (m, y, mo, d) => `"${m.slice(1, -1)}" ${y} ${+mo}${d ? ' ' + (+d) : ''}`);
    /* 12/26(engine #367 12/25 ⑤ MX051 '땅 육억에 사면' · S002): 사용자 글의 한글 금액('육억'·'이천만'·'이십오억')도 숫자로 — 답의 '6억 원' 문장이 근거 없는 숫자로 빠지던 것 */
    const han = s => { if (typeof s !== 'string' || !/[일이삼사오육칠팔구십백천]\s*(억|천만|백만|만)/.test(s)) return s; let ms = []; try { const G = GC(); ms = G && G.moneys ? G.moneys(s) : []; } catch (e) { ms = []; } return ms.length ? s + ' ' + ms.map(m => m.v).join(' ') : s; };
    (sources || []).forEach(src => numsOf(dates(typeof src === 'string' ? han(src) : JSON.stringify(src))).forEach(t => {
      const x = +t; add(x); add(Math.round(x)); if (!Number.isInteger(x)) add(Math.round(x * 10) / 10);   // 소수 결과의 한 자리 반올림('47.8469' → 답 '약 47.8평' — 4회차 m05-3 계산 결과 문장이 빠져 '확인할 수 없어요'로 답하던 것)
      if (Number.isInteger(x) && x >= 10000) { add(Math.floor(x / 10000)); add(x % 10000); add(Math.round(x / 1000) / 10); add(Math.round(x / 100) / 100); }   // 만 원 → 억
      if (Number.isInteger(x) && x >= 1e5) { const m = Math.round(x / 1e4); add(m); add(Math.floor(m / 1e4)); add(m % 1e4); add(Math.round(m / 1000) / 10); }   // 원 → 만 원 → 억
      if (x > 0 && x < 1) { add(x * 100); add(Math.round(x * 1000) / 10); add(Math.round(x * 100)); }                                          // 비율 → %
    }));
    return A;
  }
  /* 대표 12/22 10:27 '일반 ChatGPT 답 그대로 + 집예보 수치만': 숫자 확인은 집예보 출처로 말한 문장(집예보·국토교통부 실거래·공시지가·건축물대장·한국부동산원·거래량·중간값 등)만.
     법정 건폐율·용적률·세율 같은 일반 지식 숫자·일반 범위는 지우지 않음(OURS 에 걸리지 않는 문장은 그대로) */
  const OURS = /(집예보|최고가|신고가|최저가|국토교통부|국토부|실거래|신고된|공시지가|공시가격|개별주택가격|개별공시|건축물대장|한국부동산원|부동산원|청약홈|거래량|거래\s*건수|\d\s*건\s*(?:거래|신고|계약)|\(\d+\s*건\)|중간값|최근\s*(?:거래|계약)|기준일|asOf)/;
  /* 이 사람에게 맞춘 세액·대출 한도 금액('취득세는 3,300만 원이에요') — 집예보 계산 도구 숫자로만(규칙 1). '6억 이하면 1%' 같은 법정 기준은 아님 */
  const OURS_CALC = /(분담금|취득세|양도세|양도소득세|종부세|종합부동산세|재산세|증여세|상속세|중개보수|복비|대출\s*한도|대출)\s*(?:등\s*)?(?:는|은|가|이)?\s*(?:약\s*|총\s*)?\d[\d,.]*\s*(?:억|천만|만|원)(?![^\s]*\s*(?:이하|이상|초과|미만|까지|넘))/;
  /* 미래 가격 숫자 예측('내년엔 30억')은 집예보가 내지 않음(대표 12/22 남는 금지 ⓒ) · 단지 세대수('5,000세대')는 집예보 단지 자료 항목 — 근거 숫자가 아니면 뺌 */
  const OURS_FUT = /(내년|후년|\d+\s*년\s*(?:뒤|후|안에)|앞으로|향후|장래)[^.!?\n]{0,30}\d[\d,.]*\s*(?:억|천만|만\s*원|원|%)|\d{2,}[\d,]*\s*세대/;
  /* 대표 12/22 '지어낸 시세가 숫자 확인을 빠져나감': 출처 말(국토교통부·실거래 …) 없이 '한림읍 토지는 평당 50만~150만 원'처럼 특정 지역에 붙인 시세·땅값·평당가·전월세 금액도
     집예보 도구 숫자일 때만 남김. 공사비·건축비 같은 일반 비용, 세율·공제·대출 기준 같은 법정 숫자, 지역 없는 일반 예시는 그대로 */
  const PRICE_STRONG = /(시세|호가|매매가|매매\s*가격|거래가|실거래|땅값|토지\s*(?:가격|가)|지가|가격대|전세가|전세\s*시세|전셋값|분양가|임대료|월세|보증금|권리금|매물\s*가격|평균\s*가격)/;
  const PRICE_UNIT = /(평당|3\.3\s*㎡\s*당|㎡\s*당|평\s*당|제곱미터당)/;
  const MONEY = /\d[\d,.]*\s*(?:억|천만|천\s*만|만\s*원|만원|만|원)/;
  const COST = /(공사비|건축비|시공비|설계비|철거비|인테리어|조성비|개발비|토목|건설비|리모델링\s*비|운영비|관리비|인건비|객실|1박|숙박비|입장료|체험비|객단가|매출|비용)/;
  const LAWNUM = /(세율|과세|공제|비과세|중과|감면|취득세|양도세|보유세|종부세|재산세|증여세|상속세|LTV|DSR|DTI|대출\s*한도|기준\s*금액|요건)/;
  const SIDO_RX = /(서울|부산|대구|인천|광주|대전|울산|세종|제주|서귀포|경기|강원|충북|충남|전북|전남|경북|경남|강남|서초|송파|용산|성수|판교|분당|일산|해운대|수성)/;
  const DEIX = /(이\s*지역|이\s*동네|이\s*일대|해당\s*지역|이곳|그\s*지역|인근|주변|근처|일대|이\s*땅|해당\s*토지|이\s*단지|이\s*아파트|해당\s*단지)/;
  const PLACE_NO = /^(지역|구역|지구|관리지역|농림지역|녹지지역|주거지역|상업지역|공업지역|역|동|면|리|시|군|구|도|활동|이동|변동|자동|운동|행동|당시|동시|연구|요구|이면|측면|전면|정면|관리|처리|정리|무리|거리|유리|도시|지도|제도|정도|속도|용도|한도|각도|시도)$/;
  function placeTokens(users) {
    const T = new Set();
    (users || []).forEach(u => String(u || '').replace(/([가-힣]{1,8}?)(특별자치도|특별자치시|특별시|광역시|도|시|군|구|읍|면|동|리)(?=$|[^가-힣]|에|의|은|는|쪽|이|가|을|를|로|에서|근처|인근|주변)/g, (m, a, b) => {
      const w = a + b; if (PLACE_NO.test(w) || /지역$|구역$|지구$/.test(w)) return m;
      T.add(w); if (a.length >= 2 && !PLACE_NO.test(a)) T.add(a); return m; }));
    return [...T].filter(x => x.length >= 2);
  }
  /** 특정 지역에 붙인 가격 문장인가(출처 말이 없어도 집예보 수치 항목) */
  function placePrice(body, toks) {
    if (!MONEY.test(body)) return false;
    const strong = PRICE_STRONG.test(body), unit = PRICE_UNIT.test(body);
    if (!strong && !unit) return false;
    if (!strong && COST.test(body)) return false;   // '건축비 평당 800만 원' — 일반 비용
    if (LAWNUM.test(body) && !strong) return false;
    if (LAWNUM.test(body) && /(이하|초과|미만|이상)/.test(body) && !/(시세|호가|땅값|지가|매매가|거래가)/.test(body)) return false;   // '9억 원 이하 주택 …' 같은 법정 기준
    return SIDO_RX.test(body) || DEIX.test(body) || (toks || []).some(t => body.indexOf(t) >= 0);
  }
  /* engine #440 P0: 판 값을 말하지 않았는데 '매도가가 취득가와 같다고 가정하면 양도세 0원'처럼 지어낸 판 값으로 세액을 말하는 문장 — 숫자 확인과 별개로 뺌 */
  const SALE_ASSUME = /(매도가|양도가|파는\s*값|판\s*값|팔고|팔면|판다고|양도한다고)[^.!?\n]{0,60}(가정|임시로|라고\s*보면|이라면|라면|같다고|같은\s*금액)[^.!?\n]{0,80}(0원|발생하지\s*않|없어요|없습니다|없으므로|안\s*나와)|(가정|임시로)[^.!?\n]{0,40}(취득가와\s*(?:양도가|매도가)가?\s*같|차익이?\s*없)|(취득가|산\s*가격|산\s*값|매수가|매입가)[^.!?\n]{0,6}(와|과)\s*(같은|동일한)[^.!?\n]{0,30}(매도|팔|판다|양도)|(?:매매|양도)?차익[은이]?\s*없(?:으므로|어서|으니)[^.!?\n]{0,40}(0원|과세할|발생하지\s*않)/;
  const PRICE_RANGE = /\d[\d,.]*\s*(?:억|천|만)[^~∼〜\n]{0,12}[~∼〜]\s*\d[\d,.]*\s*(?:억|천|만)/;
  function numGuard(text, sources, users) {
    const A = allowSet(sources), dropped = [], toks = placeTokens(users || (sources && sources.users) || []);
    A.add('3.3');   // 3.3㎡(평) 단위 숫자
    const lines = String(text || '').replace(/\r/g, '').split(/\n/).map(line => {
      const parts = line.replace(/(^|[^\d])([.!?。])\s+/g, '$1$2\u0001').split('\u0001');   // '1. ' 같은 목록 번호에서는 자르지 않음
      return parts.filter(p => {
        const body = p.replace(/^\s*(\d{1,2}[.)]|[-*•])\s+/, '');       // 목록 번호는 숫자로 보지 않음
        if (SALE_ASSUME.test(body) && !(users || []).some(u => /(같은\s*값|그대로|본전|산\s*값에\s*팔)/.test(String(u || '')))) { dropped.push({ s: p.slice(0, 80), n: ['판 값 가정'] }); return false; }
        /* 가격대 범위('매매가 8,000만~1억 2,000만 원 거래 분포')는 출처 말이 없어도 검사 — 도구 결과·사용자 말에 없는 금액 범위를 지어 붙이던 것(12/26 통계 점검 포항 흥해 대지) */
        const rangeP = PRICE_RANGE.test(body) && /(거래|분포|시세|가격대|매매가|실거래|범위|사이)/.test(body);
        if (!rangeP && !OURS.test(body) && !OURS_CALC.test(body) && !OURS_FUT.test(body) && !placePrice(body, toks)) return true;                                  // 집예보 출처 문장이 아니면 일반 답 그대로
        const bad = numsOf(body).filter(t => !A.has(nrm(t)));
        if (bad.length) { dropped.push({ s: p.slice(0, 80), n: bad.slice(0, 3) }); return false; }
        return true;
      }).join(' ');
    });
    let out = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    /* 앞 문장을 뺐으면 남은 첫 문장의 이음말('다만·또한·그리고…')을 떼어 글이 어색하게 시작하지 않게 */
    if (dropped.length) out = out.replace(/^(\*\*)?(다만|또한|그리고|하지만|그래서|그러나|따라서|이때|이 경우)\s*,?\s*/, '$1');
    return { text: out, dropped };
  }

  /* ---------- 종류·항목 대조(12/29 실제 AI 시험) ----------
     numGuard 는 숫자가 자료 어딘가에 있으면 통과라, '소규모상가 공실률 12.1%'(12.1%는 집합상가 값)처럼 종류를 바꿔 붙이거나 출처 말 없이 지어낸 값은 못 잡음.
     종류·항목 이름은 낱말 목록이 아니라 이번 도구 결과의 칸(상권 rone·compare 의 type·metric, 조례 표의 용도지역·건폐율/용적률)에서만 가져옴 */
  const PCT = /(\d+(?:\.\d+)?)\s*%(?!\s*p)/g, WON33 = /((?:\d+\s*만\s*)?(?:\d{1,3}(?:,\d{3})+|\d+)?)\s*원/g;
  const manWon = x => { const m = /^(?:(\d+)\s*만\s*)?((?:\d{1,3}(?:,\d{3})+|\d+)?)$/.exec(String(x).trim()); return m && (m[1] || m[2]) ? (+(m[1] || 0)) * 1e4 + +String(m[2] || 0).replace(/,/g, '') : null; };
  const valsOf = s => { const o = [], t = String(s == null ? '' : s), t1 = t.replace(/(\d),(?=\d{3})/g, '$1'); let m; PCT.lastIndex = 0; while ((m = PCT.exec(t1))) o.push((/(^|\s)[-−–]$/.test(t1.slice(0, m.index)) ? '-' : '') + +m[1] + '%'); WON33.lastIndex = 0; while ((m = WON33.exec(t))) { const v = manWon(m[1]); if (v) o.push(v + '원'); } return o; };
  function statFacts(results) {
    const F = [], add = (type, metric, v) => { type = String(type || '').trim(); metric = String(metric || '').trim(); if (type && metric) valsOf(v).forEach(x => F.push(Object.assign({ type, metric, v: x, reg, leaf: '', sido: '', lvl: '' }, src))); }; let reg = '', src = {};
    const cut = a => String(a || '').split('›').map(z => z.replace(/\s/g, '')).filter(Boolean);   // '전북 › 군산원도심' → 전북·군산원도심
    (results || []).forEach(x => { const v = x && x.r && x.r.ok && x.r.value; if (!v) return; reg = String((x.args && x.args.region) || '').trim().split(/\s+/).pop() || '';
      if (x.tool === 'comm_market') { /* 같은 시·군 안에도 상권이 여럿이고 시·도 평균도 함께 오므로 어느 범위의 값인지 적어 둠(12/29 ChatGPT #946 — 군산원도심 17.4%·수송동 1.5%·전북 평균 9.0%를 서로 바꿔 써도 통과) */
        (v.rone || []).forEach(g => { const c = cut(g.area); src = { leaf: c[c.length - 1] || '', sido: c[0] || '', lvl: 'local' }; (g.items || []).forEach(i => add(i.type, i.metric, i.value)); });
        (v.compare || []).forEach(k => { const c = cut(k.area); src = { leaf: c[c.length - 1] || '', sido: c[0] || '', lvl: 'local' }; add(k.type, k.metric, k.local); src = { leaf: '', sido: cut(k.sido_area)[0] || '', lvl: 'sido' }; add(k.type, k.metric, k.sido); }); src = {}; }
      if (x.tool === 'rule_info' && (v.zord || x.r.zord)) (v.rows || []).forEach(w => { if (!Array.isArray(w)) return; const nat = /국가\s*상한\s*(\d[\d,]*%)\s*·\s*(\d[\d,]*%)/.exec(String(w[1])); ['건폐율', '용적률'].forEach((k, i) => { const m = new RegExp(k + '\\s*(\\d[\\d,]*%)').exec(String(w[1])); if (m) add(w[0], k, m[1]); if (nat) add(w[0], k, nat[i + 1]); }); }); });
    return F;
  }
  /** 답에서 이번 도구 결과의 종류·항목과 어긋난 값 → [{ s 문장, say 이유 }]. allow: 도구 결과·사용자 말·앞 대화(여기 있는 숫자는 지어낸 것으로 보지 않음) */
  function statMis(text, results, allow) {
    const F = statFacts(results), out = []; if (!F.length) return out;
    const uq = k => [...new Set(F.map(f => f[k]))].sort((a, b) => b.length - a.length), T = uq('type'), M = uq('metric'), A = allowSet(allow || []);
    const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), /* 두 지역을 함께 조회했고 문장이 그중 한 곳만 말하면 그 지역 자료하고만 대조 */
      regs = uq('reg').filter(Boolean), stem = r => r.replace(/(특별자치시|특별시|광역시|[시군구])$/, ''), LB = [];
    /* 범위 이름표: 상권 이름(군산원도심·원도심) → 그 상권 · 시·도 이름(전북) → 시·도 평균 또는 시·도 단위 자료 · 물어본 시·군·구 → 그 조회의 상권 값 */
    { const lbl = (w, f) => { if (w && w.length >= 2 && !LB.some(z => z.w === w)) LB.push({ w, f }); }; F.forEach(x => { if (x.lvl === 'local' && x.leaf && x.leaf !== x.sido) { lbl(x.leaf, f => f.lvl === 'local' && f.leaf === x.leaf); const sr = stem(x.reg || ''); if (sr.length >= 2 && x.leaf.indexOf(sr) === 0) lbl(x.leaf.slice(sr.length), f => f.lvl === 'local' && f.leaf === x.leaf); } });
      F.forEach(x => { if (x.sido) lbl(x.sido, f => f.sido === x.sido && (f.lvl === 'sido' || f.leaf === f.sido || !F.some(z => z.sido === x.sido && (z.lvl === 'sido' || z.leaf === z.sido)))); });
      regs.forEach(r => { [r, stem(r)].forEach(w => lbl(w, f => f.reg === r && f.lvl !== 'sido')); }); }
    /** 글에서 마지막으로 말한 범위(겹치면 긴 이름) */
    const lastLb = x => { const B = String(x).replace(/\s/g, ''); let o = null; LB.forEach(z => { const i = B.lastIndexOf(z.w); if (i < 0) return; const e = i + z.w.length; if (!o || e > o.e || (e === o.e && z.w.length > o.z.w.length) || (i <= o.i && e >= o.e)) o = { z, i, e }; }); return o && o.z; };
    const scopeOf = w => { const p2 = w.split('\u0002'), a1 = lastLb(p2[0]); if (a1 || p2.length < 2) return a1; const B = p2[1].replace(/\s/g, ''), h = LB.filter(z => B.indexOf(z.w) >= 0 && !LB.some(y => y !== z && y.w.indexOf(z.w) >= 0 && B.indexOf(y.w) >= 0)); return h.length === 1 ? h[0] : null; };
    const inR = (f, w) => { const z = scopeOf(w); return !z || z.f(f); },
      has = (t, m, v, s) => F.some(f => f.type === t && (!m || f.metric === m) && f.v === v && inR(f, s)), known = (t, m, s) => F.some(f => f.type === t && f.metric === m && inR(f, s));
    const josa = w => ((w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? '은' : '는');
    const label = v => /원$/.test(v) ? wonTxt(+v.slice(0, -1)) : v, wonTxt = n => { const e = Math.floor(n / 1e4), r = n % 1e4; return `${e ? e + '만 ' : ''}${r || !e ? r.toLocaleString('ko-KR') : ''}`.trim() + '원'; };
    const judge = (t, m, v, s, tbl, pre) => { const w = pre == null ? s : pre + '\u0002' + s; if (!known(t, m, w) || has(t, m, v, w)) return;
      const own = [...new Set(F.filter(f => f.type === t && f.metric === m && inR(f, w)).map(f => label(f.v)))], ownT = own.slice(0, 4).join('·'), other = F.find(f => f.metric === m && f.v === v);
      const sc = scopeOf(w), right = !tbl && own.length === 1 ? `${sc && LB.length > 1 && s.indexOf(sc.w) >= 0 ? sc.w + ' ' : ''}${t} ${m}${josa(m)} 자료에서 ${own[0]}예요.`.replace('원예요', '원이에요') : '';   // 틀린 문장을 뺀 자리에 넣을 맞는 값(값이 하나로 정해질 때만)
      if (other) out.push({ s, right, say: `${t} ${m}은 ${ownT}인데 ${label(v)}(${[other.leaf || (other.lvl === 'sido' ? other.sido + ' 평균' : ''), other.type].filter(Boolean).join(' ')} 값)로 썼어요` });
      else if (v[0] === '-' && has(t, m, v.slice(1), w)) out.push({ s, right, say: `${t} ${m}은 ${ownT}인데 음수(${v})로 썼어요` });
      else if (!A.has(nrm(v.replace(/[%원]/g, ''))) && !(/원$/.test(v) && A.has(nrm(+v.slice(0, -1) % 1e4))) && !/(가정|예를\s*들|예시|만약|라면|이면|잡으면|시나리오)/.test(s)) out.push({ s, right, say: `${t} ${m} ${label(v)}은 도구 결과에 없는 값이에요(자료는 ${ownT})` }); };
    const pctN = x => String(x).replace(/마이너스\s*(?=\d)/g, ' -').replace(/(\d)\s*(?:퍼센트|프로(?![가-힣]))/g, '$1%');   // '마이너스 10.6퍼센트' → ' -10.6%'
    let head = null;
    String(text || '').split('\n').forEach(line => {
      if (/^\s*\|/.test(line)) { const c = line.split('|').slice(1, -1).map(x => x.replace(/\*/g, '').trim()); if (c.every(x => /^:?-*:?$/.test(x))) return;
        const one = (x0, L) => { const x = x0.replace(/\s/g, ''), h = L.filter(w => x.indexOf(w.replace(/\s/g, '')) >= 0).filter((w, i, a) => !a.some(z => z !== w && z.indexOf(w) >= 0)); return h.length === 1 ? h[0] : ''; };
        if (!head) { head = c; return; }
        c.forEach((x, i) => { if (!i) return; const t = one(c[0], T) || one(head[i] || '', T), m = one(head[i] || '', M) || one(c[0], M); if (!t || !m) return; const x1 = pctN(x), pv = valsOf(x1); if (pv.length === 1 && /^[\s약월]*[-−–]?(3\.3㎡당\s*)?[\d만,.\s]+(%|원)(\s*(이하|이내))?$/.test(x1)) judge(t, m, pv[0], line, 1, c[0]); });
        return; }
      head = null;
      line.replace(/(^|[^\d])([.!?。])\s+/g, '$1$2\u0001').split('\u0001').forEach(s => { const p = pctN(s.replace(/\*/g, ''));
        /* '종류 (항목)은 값'으로 바로 붙은 것만 판정 — 떨어져 있으면 무엇의 값인지 확실하지 않아 그대로 둠 */
        /* '소규모 상가'처럼 띄어 써도 같은 종류 · 값 앞의 '현재·2026년 3분기 기준' 같은 때 말은 건너뜀 · 음수 부호는 값에 넣음 */
        const sp = w => [...w].map(esc).join('\\s*'), pick = (L, w) => L.find(z => z.replace(/\s/g, '') === w.replace(/\s/g, '')) || w;
        const WHEN = '(?:현재|지금|최근|이번|올해|기준일?|조사|자료상?|에서|한국부동산원|\\d{4}\\s*년(?:\\s*\\d+\\s*(?:분기|월))?|\\d\\s*분기|에는?|으로|로|은|는|월|약|평균|3\\.3㎡당|[-−–:](?=\\s)|[-−–](?=\\d)|[\\s,:])*?', VAL = '((?:(?<=\\s)[-−–])?(?:\\d[\\d,.]*\\s*%(?!\\s*p))|(?:\\d+\\s*만\\s*)?(?:\\d{1,3}(?:,\\d{3})+|\\d+)?\\s*원)';
        const re = new RegExp(`(${T.map(sp).join('|')})(?:의|은|는|이|가)?${WHEN}(?:(${M.map(sp).join('|')})(?:은|는|이|가|도)?)?${WHEN}${VAL}`, 'g'), NOT = /^\s*(?:이|가|은|는)?\s*(?:아니|아닌|아닙|잘못|틀)/; let k;
        while ((k = re.exec(p))) { let v = valsOf(k[3])[0]; if (!v) continue; let m = k[2] ? pick(M, k[2]) : ''; if (!m) { const b = M.map(w => [w, p.lastIndexOf(w, k.index)]).filter(z => z[1] >= 0).sort((a, z) => z[1] - a[1])[0]; if (!b) continue; m = b[0]; }
          /* '12.1%가 아니라 10.6%' — 아니라고 한 값은 주장이 아님. 바로 뒤의 값이 주장 */
          const rest = p.slice(k.index + k[0].length); if (NOT.test(rest)) { const n2 = new RegExp('^\\s*(?:이|가|은|는)?\\s*(?:아니라|아니고|아닌)[\\s,]*(?:실제로?는?)?' + WHEN + VAL).exec(rest); if (!n2) { const T1 = pick(T, k[1]), w1 = p.slice(0, k.index) + '\u0002' + s; if (has(T1, m, v, w1)) { const own1 = [...new Set(F.filter(f => f.type === T1 && f.metric === m && inR(f, w1)).map(f => label(f.v)))]; out.push({ s, right: own1.length === 1 ? `${T1} ${m}${josa(m)} 자료에서 ${own1[0]}예요.`.replace('원예요', '원이에요') : '', say: `${T1} ${m}은 ${label(v)}가 맞는데 아니라고 썼어요` }); } continue; } v = valsOf(n2[1])[0]; if (!v) continue; }
          judge(pick(T, k[1]), m, v, s, 0, p.slice(0, k.index)); }
        /* '공실률은 12.1%(소규모상가), 10.6%(집합상가)' */
        const r2 = new RegExp(`${VAL}\\s*\\(\\s*(${T.map(sp).join('|')})\\s*\\)`, 'g'); while ((k = r2.exec(p))) { const v = valsOf(' ' + k[1])[0], b = M.map(w => [w, p.lastIndexOf(w, k.index)]).filter(z => z[1] >= 0).sort((a, z) => z[1] - a[1])[0]; if (v && b) judge(pick(T, k[2]), b[0], v, s, 0, p.slice(0, k.index)); } });
    });
    return out;
  }
  /* ---------- 숫자 참조 구조(대표 12/25 검토 — 다른 AI 조언 ①) ----------
     AI 가 숫자를 손으로 옮기거나 다시 계산하지 않고 {{r2.items.0.price|won}} 처럼 도구 결과의 칸을 가리키면, 여기서 실제 값으로 바꿈.
     r 번호 = 이번 턴 도구 결과 순서(1부터). 경로는 결과 안(value 먼저 → 결과 전체). 표기: won(만 원 → 억·만 원) · pct(%) · n(쉼표) · 없으면 칸 이름으로(금액 칸은 won).
     찾지 못한 참조가 든 문장은 통째로 뺌(지어낸 숫자가 남지 않게) — 빠진 참조는 bad 에. numGuard 는 그 뒤 그대로(참조 밖 숫자만 걸림) */
  const MONEY_K = /^(price|jeonse|jeonse_med|jeonse_est|gap|gap_real|gap_est|total|acq_total|cash_with_acq|cash_with_all|dep|deposit|rent|budget|amount|med|v)$/;
  const wonFmt = m => { m = Math.round(+m); const sg = m < 0 ? '-' : '', v = Math.abs(m), e = Math.floor(v / 1e4), r = v % 1e4; return !v ? '0원' : sg + (e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`); };
  /* 참조 칸과 앞 낱말의 역할 대조(engine #333 8059818470 ④: '가상A 매매가는 {{r1.items.0.jeonse|won}}'이 통과 — 참조가 있다는 것과 그 칸이 말한 항목인지는 별개).
     참조 바로 앞(16자 안, 같은 문장)의 가장 가까운 항목 낱말이 그 칸의 역할과 다르면 잘못된 참조로 보고 그 문장을 뺌 — 칸 이름이 역할 표에 없으면 대조하지 않음 */
  const ROLE_W = [['sale', /매매\s*(?:가격|가|값)?|집값|매입가|시세/g], ['jeonse', /전세(?!\s*가율)\s*(?:금|가|값|보증금)?/g], ['gap', /갭/g], ['acq', /취득세/g], ['rent', /월세/g], ['dep', /보증금/g]];
  const ROLE_K = { price: 'sale', sale: 'sale', med: 'sale', jeonse: 'jeonse', jeonse_med: 'jeonse', jeonse_est: 'jeonse', gap: 'gap', gap_real: 'gap', gap_est: 'gap', acq_total: 'acq', rent: 'rent', dep: 'dep', deposit: 'dep' };
  function roleBad(key, before) {
    const rk = ROLE_K[key]; if (!rk) return false;
    const seg = String(before || '').split(/[.!?。\n·,]/).pop(); let best = null;
    ROLE_W.forEach(([role, re]) => { re.lastIndex = 0; let m; while ((m = re.exec(seg))) if (!best || m.index >= best.i) best = { role, i: m.index }; });
    if (!best) return false;
    if (best.role === 'dep' && rk === 'jeonse') return false;   // 전세 보증금
    return best.role !== rk;
  }
  /* 답 안의 금액 식(덧셈·뺄셈) 검산 → 틀린 식 [{ expr, said(답이 쓴 결과 글), right(맞는 값, 만 원) }] */
  const MONEY_T = '(?:\\d+(?:\\.\\d+)?\\s*억(?:\\s*\\d{1,3}(?:,\\d{3})*\\s*만)?|\\d{1,3}(?:,\\d{3})*\\s*만|\\d+\\s*만)\\s*원?';
  const EQ_RE = new RegExp(`(${MONEY_T}(?:\\s*[−\\-–+＋]\\s*${MONEY_T})+)\\s*(?:=|은|는|이면)\\s*(?:약\\s*)?(${MONEY_T})`, 'g');
  const manOf = t => { const x = String(t).replace(/,/g, '').replace(/\s/g, ''); let v = 0, m; if ((m = /(\d+(?:\.\d+)?)억/.exec(x))) v += +m[1] * 1e4; if ((m = /(?:억)?(\d+)만/.exec(x.replace(/^\d+(?:\.\d+)?억/, '')))) v += +m[1]; else if (!/억/.test(x) && (m = /(\d+)만/.exec(x))) v += +m[1]; return v; };
  function eqWrong(text) {
    const out = []; let m; EQ_RE.lastIndex = 0;
    while ((m = EQ_RE.exec(String(text || '')))) { const lhs = m[1], terms = lhs.split(/\s*([−\-–+＋])\s*/); let v = manOf(terms[0]);
      for (let i = 1; i + 1 < terms.length; i += 2) v += (/[+＋]/.test(terms[i]) ? 1 : -1) * manOf(terms[i + 1]);
      const said = manOf(m[2]); if (said > 0 && Math.abs(said - v) > Math.max(1, Math.abs(v) * 0.001)) out.push({ expr: lhs.trim(), said: m[2].trim(), right: Math.round(v) }); }
    return out;
  }
  function numRefs(text, results) {
    const bad = []; let n = 0;
    const get = (o, path) => path.reduce((a, k) => (a != null && typeof a === 'object' && Object.prototype.hasOwnProperty.call(a, k) ? a[k] : undefined), o);
    const sub = String(text || '').replace(/\{\{\s*r(\d+)\.([\w.]+?)\s*(?:\|\s*(won|pct|n|raw))?\s*\}\}/g, (m, i, p, f, off, all) => {
      const R = (results || [])[+i - 1], parts = p.split('.'), r = R && R.r;
      if (roleBad(parts[parts.length - 1], String(all).slice(Math.max(0, off - 16), off))) { bad.push(m.slice(0, 60)); return '\u0000'; }
      let v = r ? get(r.value, parts[0] === 'value' ? parts.slice(1) : parts) : undefined; if (v === undefined && r) v = get(r, parts);
      if (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v)) v = +v;
      if (v === undefined || v === null || typeof v === 'object') { bad.push(m.slice(0, 60)); return '\u0000'; }
      n++; const key = parts[parts.length - 1], fm = f || (typeof v === 'number' && MONEY_K.test(key) ? 'won' : typeof v === 'number' && /(_pct|pct|rate|ratio|yld|yield)$/.test(key) ? 'pct' : 'raw');
      if (typeof v !== 'number') return String(v);
      return fm === 'won' ? wonFmt(v) + '\u0003' : fm === 'pct' ? `${Math.round(v * 10) / 10}%` : fm === 'n' ? v.toLocaleString('ko-KR') : String(v);
    });
    /* 금액 뒤 조사(값은 언제나 '…원'으로 끝남 — 받침 있음): 가→이 · 는→은 · 를→을 · 와→과 · 로→으로 */
    const J = { '가': '이', '는': '은', '를': '을', '와': '과', '로': '으로' };
    const sub2 = sub.replace(/\u0003(가|는|를|와|로)(?![가-힣])/g, (m, j) => J[j]).replace(/\u0003/g, '');
    return fin(sub2);
    function fin(sub) {
    if (!bad.length) return { text: sub, bad, n };
    const out = sub.split('\n').map(l => /^\s*\|/.test(l) ? (l.indexOf('\u0000') >= 0 ? '' : l) : l.replace(/(^|[^\d])([.!?。])\s+/g, '$1$2\u0001').split('\u0001').filter(x => x.indexOf('\u0000') < 0).join(' ')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    return { text: out, bad, n };
    }
  }
  /* ---------- 실질 답 먼저(대표 12/22 — 첫 문단이 '계획관리지역이라고 모두 개발되는 건 아니다…' 같은 주의로 흐르던 것, 서버 v199 0-7 을 화면에서도 지킴) ----------
     긴 상담 답(700자 이상)의 첫 문단에서 둘째 문장 뒤의 주의·한계 문장('다만 …아니에요/달라요/확인해야', '이는 이론값…')을 '주의할 점' 소제목 아래로 옮김(없으면 만듦).
     첫 문장(결론)과 숫자가 든 문장은 그대로 — 문장을 지우지 않고 자리만 바꿈. 프롬프트 예시 말('이렇게 쓰는 게 가장 유력해요.')을 그대로 베낀 첫 문장은 뗌 */
  const CAUT_HEAD = /^(다만|하지만|그러나|단,|단\s|물론|이는|이 수치는|이 값은|이 계산은|실제로는|실제 허용)/;
  const CAUT_BODY = /(아니|않|다르|다를|달라|보장|확인해야|확인이 필요|확인하세요|제한될|제한이|줄어|허가|규제|이론|상한|검토해야|주의|불가)/;
  /** 청약 가점 총점 검증 — 이번 턴 chungyak 결과 총점(T)과 다른 '내 총점' 숫자들. 범위(rough)·결과 없음이면 [] */
  const CY_CMP = /(비교|단지|지난|과거|당첨|커트라인|컷|평균|가운데|최저|최고|만점|최대|범위|경쟁률|기준선|사례)/;
  function cyTotalBad(text, results) {
    const cy = (results || []).filter(x => x && x.tool === 'chungyak' && x.r && x.r.ok && x.r.value && x.r.value.total != null).pop(); if (!cy) return [];
    const T = +cy.r.value.total, items = new Set(JSON.stringify(cy.r.value).match(/\d+/g) || []), bad = [];
    String(text || '').replace(/\*\*/g, '').split(/(?<=[.!?。])\s+|\n+/).forEach(sn => {
      if (CY_CMP.test(sn)) return;
      for (const m of sn.matchAll(/(?:가점|총점|합계|점수)\s*(?:은|는|이|가|:|=)?\s*(?:총\s*|약\s*|모두\s*)?(\d{1,2})\s*점/g)) if (+m[1] !== T) bad.push(+m[1]);
      /* '27점입니다/이에요'처럼 끝맺는 점수가 도구 결과에 없는 숫자면(항목 점수·총점 어디에도 없음) */
      for (const m of sn.matchAll(/(\d{1,2})\s*점\s*(?:입니다|이에요|예요|이며|으로\s*계산)/g)) if (+m[1] !== T && !items.has(m[1])) bad.push(+m[1]);
    });
    return [...new Set(bad)];
  }
  function cyTotalFix(text, results) {
    const cy = (results || []).filter(x => x && x.tool === 'chungyak' && x.r && x.r.ok && x.r.value && x.r.value.total != null).pop(); if (!cy) return text;
    const bad = new Set(cyTotalBad(text, results).map(String));
    const keep = String(text || '').split(/\n/).map(line => line.split(/(?<=[.!?。])\s+/).filter(sn => !(bad.size && [...(sn.replace(/\*\*/g, '').match(/\d{1,2}(?=\s*점)/g) || [])].some(n => bad.has(n)) && !CY_CMP.test(sn))).join(' ')).join('\n');
    return String(cy.r.value.head || '').split(' — ')[0] + ` — 총점 ${cy.r.value.total}점이에요.\n\n` + keep.trim();
  }
  function leadFirst(text) {
    let t = String(text || '');
    t = t.replace(/^(\s*)(?:\*\*)?이렇게 (?:쓰는|하는) (?:게|것이) (?:가장 )?유력해요\s*[.:：]?(?:\*\*)?\s*/, '$1').replace(/^(\s*)(?:\*\*)?(?:핵심\s*)?결론\s*[:：]\s*(?:\*\*)?\s*/, '$1');   // 지시문 말('핵심 결론:')을 꼬리표로 베낀 것
    /* '가정: …'으로 시작하면 결론 문장을 앞으로(12/22 운영 재시험 TX1 — '가정: 전용 85㎡ 이하이고 …'가 첫 줄) */
    /* '가정: …'·'세법 기준일은 …'처럼 조건·기준 문장으로 시작하면 결론 문장을 앞으로(12/22 운영 재시험 TX1) */
    { const nl = t.indexOf('\n'), l0 = nl < 0 ? t : t.slice(0, nl), ss0 = l0.replace(/([.!?])\s+/g, '$1\u0001').split('\u0001'), META = /^\s*(?:\*\*)?(?:가정\s*[:：]|(?:세법\s*|계산\s*)?기준일[은는])/;
      let k = 0; while (k < ss0.length - 1 && k < 3 && META.test(ss0[k]) && !/\d[\d,]*\s*(?:억|만)?\s*원\s*(?:이에요|입니다|예요|으로\s*(?:계산|나와|예상)|이\s*나와)/.test(ss0[k].replace(/\*\*/g, ''))) k++;   // 굵게(**0원**으로 계산)로 결론 문장을 못 알아보던 것(운영 12/23 수성 양도세 — 결론이 뒤로 밀림)   // '가정: … 7,560만 원이에요'처럼 결론이 든 가정 문장은 그대로
      if (k > 0 && k < ss0.length) t = [ss0[k]].concat(ss0.slice(0, k).map(x => x.trim()), ss0.slice(k + 1)).join(' ') + (nl < 0 ? '' : t.slice(nl)); }
    if (t.length < 700) return t;
    const paras = t.split(/\n\s*\n/);
    /* 첫 덩어리가 '결론 줄\n다음 줄'이면 첫 줄만 첫 문단으로 */
    { const ls = paras[0].trim().split('\n'); if (ls.length > 1) paras.splice(0, 1, ls[0], ls.slice(1).join('\n')); }
    const p0 = paras[0].trim().replace(/^\*\*([^*]+)\*\*$/, '$1');
    if (!p0 || /^\s*([-*•]|\d+\.|\|)/.test(p0) || p0.length < 40) return t;
    const ss = p0.replace(/([.!?])\s+/g, '$1\u0001').split('\u0001').map(x => x.trim()).filter(Boolean);
    if (ss.length < 2) return t;
    const keep = [ss[0]], move = [];
    ss.slice(1).forEach(x => { if (CAUT_HEAD.test(x) && CAUT_BODY.test(x) && !/\?$/.test(x) && (!/\d/.test(x) || /(아니에요|아니며|아니고|아니라|아닙니다|보장되지|보장하지|허가\s*가능|허가받을|실제\s*(?:허가|사업|건축|규모))/.test(x))) move.push(x); else keep.push(x); });   // 숫자가 있는 문장('다만 12억 초과분은 과세')은 핵심 답이라 그대로 — 숫자가 있어도 '상한이지 실제 허가 규모는 아니에요' 같은 한계 문장은 옮김
    if (!move.length) return t;
    const fix = x => x.replace(/^(다만|하지만|그러나|단,|단|물론)\s*,?\s*/, '').replace(/^./, c => c);
    const items = move.map(x => '- ' + fix(x)).join('\n');
    paras[0] = keep.join(' ');
    const hi = paras.findIndex((x, i) => i > 0 && /^\s*(\*\*)?\s*주의할\s*점/.test(x));
    if (hi > 0) {
      const lines = paras[hi].split('\n');
      if (lines.length > 1) { lines.splice(1, 0, items); paras[hi] = lines.join('\n'); }
      else paras.splice(hi + 1, 0, items);
    } else {
      /* 끝의 '출처·기준일:' 줄과 끝 질문(물음표가 든 짧은 문단) 앞에 둠 — 12/23 운영 ST-SHOP-rent: 끝 질문 뒤에 '주의할 점'이 붙던 것 */
      let at = paras.length;
      while (at - 1 > 0 && (/^\s*(?:\*\*)?\s*출처\s*[·・]?\s*기준일?\s*[:：]/.test(paras[at - 1].trim()) || (/[?？]/.test(paras[at - 1]) && paras[at - 1].trim().length <= 160 && !/^\s*[-*•|]/.test(paras[at - 1])))) at--;
      paras.splice(at, 0, '**주의할 점**\n' + items);
    }
    return paras.join('\n\n');
  }

  /* ---------- 12/23 표 정렬 확인(대표 12/22 22:08 ⑦ '정렬 오류') ----------
     AI 가 쓴 마크다운 표 바로 위 '정렬: ○○ 높은/낮은 순' 줄을 표와 맞춤. 숫자·글자는 바꾸지 않고 줄 순서와 정렬 설명만 고침.
     ① 기준 칸이 표에 있고 줄이 그 순서가 아니면 → 그 칸 값으로 줄을 다시 놓음(같은 값·읽지 못한 값은 원래 순서, 읽지 못한 값은 뒤로)
     ② 기준 말이 표의 어느 칸에도 없으면(운영 ST-SHOP-rent '정렬: 소득수익률 높은 순'인데 표에 수익률 칸 없음·줄도 그 순서 아님) → '정렬: 자료 순서'로 */
  const SORT_DESC = /(높은|많은|비싼|큰|넓은|긴|최근|최신|늦은|새)\s*(?:것\s*)?순/, SORT_ASC = /(낮은|적은|싼|작은|좁은|짧은|오래된|이른|빠른)\s*(?:것\s*)?순/;
  const SORT_SYN = [['가격', '금액', '값', '매매가', '거래가', '실거래가', '시세', '가운데값', '중간값', '분양가', '보증금', '전세가', '월세', '임대료'], ['날짜', '일', '계약일', '거래일', '공고일', '모집공고일', '발표일', '시점', '최근', '최신', '연월', '월'],
    ['가점', '점수', '최저 가점', '당첨 가점', '커트라인'], ['면적', '전용', '평형', '㎡', '평'], ['거래량', '건수', '거래 건수'], ['상승률', '변동률', '오른 폭', '변동'], ['수익률', '임대수익률', '소득수익률']];
  function sortCellNum(c) {
    const s0 = String(c == null ? '' : c).replace(/\*\*/g, '').trim();
    const d = /(\d{4})\s*[.\-\/년]\s*(\d{1,2})(?:\s*[.\-\/월]\s*(\d{1,2}))?/.exec(s0);
    if (d && +d[1] > 1900 && +d[1] < 2100) return +d[1] * 10000 + (+d[2]) * 100 + (+d[3] || 0);
    const s = s0.replace(/,/g, ''), re = /(-?\d+(?:\.\d+)?)\s*(억|천\s*만|천|만)?/g, U = { 억: 1e8, 천만: 1e7, 천: 1e7, 만: 1e4 };
    let m, v = 0, n = 0, end = -1;
    while ((m = re.exec(s))) {
      if (n && m.index - end > 2) break;
      const u = (m[2] || '').replace(/\s/g, '');
      v += +m[1] * (U[u] || 1); n++; end = m.index + m[0].length;
      if (!u) break;
    }
    return n ? v : null;
  }
  function sortCol(key, head) {
    const nz = x => String(x || '').replace(/\*\*/g, '').replace(/\([^)]*\)/g, '').replace(/[\s·・]/g, '');
    const k = nz(key); if (!k) return -1;
    const H = head.map(nz);
    let i = H.findIndex(h => h && (h.indexOf(k) >= 0 || (h.length >= 2 && k.indexOf(h) >= 0))); if (i >= 0) return i;
    const g = SORT_SYN.find(ws => ws.some(w => k.indexOf(nz(w)) >= 0));
    if (g) { i = H.findIndex(h => g.some(w => nz(w).length >= 1 && h.indexOf(nz(w)) >= 0)); if (i >= 0) return i; }
    const bi = x => { const o = []; for (let j = 0; j + 1 < x.length; j++) o.push(x.slice(j, j + 2)); return o; }, kb = bi(k);
    i = H.findIndex(h => { const hb = bi(h), hit = kb.filter(b => hb.indexOf(b) >= 0).length; return hit >= Math.min(2, kb.length); });
    return i;
  }
  /** 줄 없는 마크다운 표(머리 줄 + 구분 줄만 — 운영 12/23 BS '| 단지 | … |'가 글자로 그대로 보임)는 빼고, 바로 위 '정렬:' 줄도 함께 뺌 */
  function dropEmptyTables(text) {
    const L = String(text || '').split('\n'), cells = l => { const x = String(l || '').trim(); return /^\|.*\|$/.test(x) ? x.slice(1, -1).split('|').map(c => c.trim()) : null; };
    const isSep = l => { const c = cells(l); return !!(c && c.every(x => /^:?-{3,}:?$/.test(x))); }, nextNB = k => { while (k < L.length && !L[k].trim()) k++; return k; };
    const drop = new Set();
    for (let i = 0; i < L.length; i++) {
      const h = cells(L[i]); if (!h || isSep(L[i])) continue;
      const si = nextNB(i + 1); if (si >= L.length || !isSep(L[si])) continue;
      const ri = si === i + 1 ? si + 1 : nextNB(si + 1), r = cells(L[ri]);
      if (si === i + 1 && r && !isSep(L[ri]) && r.length === h.length) continue;   // 정상 표(머리 줄 바로 아래 구분 줄 + 줄)
      if (si === i + 1 && !(r && !isSep(L[ri]))) { drop.add(i); drop.add(si); }
      else if (si > i + 1) { drop.add(i); drop.add(si); }   // 빈 줄로 끊긴 머리 줄·구분 줄 — 화면에 글자로 보임
    }
    L.forEach((l, k) => { if (isSep(l) && !drop.has(k)) { const p = k - 1; if (!(p >= 0 && cells(L[p]) && !drop.has(p))) drop.add(k); } });   // 머리 줄 없는 구분 줄
    if (!drop.size) return String(text || '');
    /* 지운 표 바로 위 '정렬:' 줄도 */
    [...drop].sort((a, b) => a - b).forEach(k => { let p = k - 1; while (p >= 0 && !L[p].trim()) p--; if (p >= 0 && /^\s*(?:\*\*)?\s*정렬\s*[:：]/.test(L[p]) && !drop.has(p)) drop.add(p); });
    return L.filter((l, k) => !drop.has(k)).join('\n').replace(/\n{3,}/g, '\n\n');
  }
  function sortFix(text) {
    text = dropEmptyTables(text);
    const t = String(text || ''); if (t.indexOf('정렬') < 0 || t.indexOf('|') < 0) return t;
    const L = t.split('\n'), cells = l => { const x = String(l || '').trim(); return /^\|.*\|$/.test(x) ? x.slice(1, -1).split('|').map(c => c.trim()) : null; };
    for (let i = 0; i < L.length; i++) {
      const sm = /^(\s*(?:\*\*)?\s*정렬\s*[:：]\s*)(.+?)(\s*(?:\*\*)?\s*)$/.exec(L[i]); if (!sm) continue;
      let j = i + 1; while (j < L.length && !L[j].trim()) j++;
      if (j < L.length && !cells(L[j]) && /^[^|]{2,60}$/.test(L[j].trim()) && cells(L[j + 1])) j++;   // 정렬 줄과 표 사이 표 제목 한 줄
      const head = cells(L[j]), sep = cells(L[j + 1]);
      if (!head || !sep || sep.length !== head.length || !sep.every(x => /^:?-{3,}:?$/.test(x))) continue;
      let k = j + 2; const rows = []; while (k < L.length && cells(L[k]) && cells(L[k]).length === head.length) { rows.push(L[k]); k++; }
      if (rows.length < 2) continue;
      const basis = sm[2], rc = SORT_DESC.test(basis.replace(/^(최근|최신)\s*/, '')) || SORT_ASC.test(basis) ? null : /^(최근|최신|오래된)\s*(.+?)\s*순\s*$/.exec(basis);   // '최근 계약일 순'(높은·낮은 말이 따로 있으면 '최근'은 기준 말의 일부 — 운영 RANK '최근 거래 총액 높은 순')
      const dir = rc ? (rc[1] === '오래된' ? 1 : -1) : SORT_DESC.test(basis) ? -1 : SORT_ASC.test(basis) ? 1 : 0;
      if (!dir) continue;   // '가나다순'·'지역별' 같은 말은 그대로
      const key = (rc ? rc[2] : basis.replace(SORT_DESC, '').replace(SORT_ASC, '')).replace(/(이|가|은|는|이\s*|가\s*)$/, '').replace(/\s*(기준|으로|로)\s*$/, '').trim();
      const ci = sortCol(key, head);
      if (ci < 0) { if (key.replace(/\s/g, '').length >= 2) L[i] = sm[1] + '자료 순서' + sm[3]; continue; }
      const vals = rows.map(r => sortCellNum(cells(r)[ci])), got = vals.filter(v => v != null);
      if (got.length < 2) continue;
      let ok = true; for (let a = 1, prev = null; a <= vals.length; a++) { const v = vals[a - 1]; if (v == null) continue; if (prev != null && (dir > 0 ? v < prev : v > prev)) { ok = false; break; } prev = v; }
      if (ok || head.some(h => /^(순위|등수|번호|No\.?|#)$/i.test(h.replace(/\*\*/g, '').trim()))) continue;   // 순위 칸이 있는 표는 줄을 옮기지 않음(순위 숫자와 어긋나지 않게)
      const ix = rows.map((r, a) => a).sort((a, b) => { const x = vals[a], y = vals[b]; if (x == null && y == null) return a - b; if (x == null) return 1; if (y == null) return -1; return x === y ? a - b : dir * (x - y); });
      const sorted = ix.map(a => rows[a]); for (let a = 0; a < sorted.length; a++) L[j + 2 + a] = sorted[a];
    }
    return L.join('\n');
  }

  /* ---------- v14 흘려보내기 화면 글(숫자 검증 유지) ----------
     raw(지금까지 받은 글) → 보여 줄 글: 끝난 문장은 numGuard 통과한 것만, 쓰는 중인 마지막 문장은 숫자가 없을 때만 */
  const AMETA = () => root.JDJ_AMETA || (typeof require === 'function' ? (() => { try { return require('./asst-meta.js'); } catch (e) { return null; } })() : null);
  function liveText(raw, sources) {
    { const MT = AMETA(); if (MT) raw = MT.hide(raw); }   // 답 끝 기계용 줄은 쓰는 중에도 숨김
    raw = String(raw || '').replace(/\{\{[^{}]*(\}\}|$)/g, '…'); let end = 0;   // 사실표 자리표시({{F3}})는 쓰는 중에는 '…'(최종 답에서 값으로 채움)
    const re = /(^|[^\d])[.!?。](?=\s)|\n/g; let m;
    while ((m = re.exec(raw))) end = m.index + m[0].length;
    const G = end ? numGuard(raw.slice(0, end), sources).text : '', tail = raw.slice(end).replace(/^\s+/, '');
    const t = /\d/.test(tail) ? '' : tail;
    return (G + (G && t ? ' ' : '') + t).trim();
  }
  /** view(글, { lead }) 를 부르는 받는 곳 — 왕복마다 round() 로 새 받는 곳(앞 왕복 글은 지움) */
  function streamView(view, sources, onFirst, c0) {
    let raw = '', lead = [];
    const show = () => { try { const t = liveText(raw, sources()); if (t) root.JDJ_ASTREAM_AT = Date.now(); if ((t || lead.length) && onFirst) onFirst(Date.now() - c0, !!t); view(t, { lead }); } catch (e) {} };   // JDJ_ASTREAM_AT: 답 글이 흐르는 중(guide.js 가 12초 마무리를 미룸)
    const reset = () => { raw = ''; lead = []; try { view('', { reset: 1 }); } catch (e) {} };
    return {
      round() { raw = ''; return { onLead: x => { lead = (Array.isArray(x) ? x : []).map(String).slice(0, 2); show(); }, onDelta: d => { raw += d; show(); }, onReset: reset }; },
      reset
    };
  }

  /* ---------- v86 실제 연결 'server' 창구(서버 대신 호출) ----------
     cfg: { post(body) → Promise<응답 JSON>, code(시험 코드), dev(익명 기기 번호) } — 키는 없음 */
  ADAPTERS.server = { id: 'server', real: true, ready: cfg => !!(cfg && typeof cfg.post === 'function' && (cfg.code || cfg.pub) && cfg.dev) };   // v98 pub: 일반 공개 기기(시험 코드 없음 — 서버 LLM_PUBLIC=1 일 때만 받아 줌)
  const MOCK_WHY = { nokey: 1, nocode: 1, code: 1, pubcap: 1, pubday: 1, betacap: 1, slow: 1 };   // v101 betacap(지인 베타 월 비상 상한 — 진행 중 대화 유예 뒤)·slow(한 기기 남용 속도 제한)   // v98 pubcap·pubday: 일반 방문자 한도 → 기본 답(규칙·모의)                 // 이 이유면 모의 응답(지금처럼)
  const LIMIT_WHY = { budget: 'limit', day: 'day', dev: 'day', long: 'limit' };

  /* ---------- 창구 ---------- */
  /** cfg: { on, provider('mock'|'a'|'b'), key, approved, limits, spent(기기 오늘 쓴 비용 — 부르는 쪽이 보관) }
      plan(req) → Promise<{ ok:true, plan, provider, tin, tout, won, sent(보낸 글) } | { ok:false, why:'off'|'nokey'|'limit'|'day'|'fail'|'timeout'|'bad' }> */
  // 앞 대화는 사용자 발화만 사용. 가격을 말한 뒤 예산을 추가해도 과세 대상 가격은 바꾸지 않는다.
  /* 대화 속 부동산 종류(engine #367 12/19 ④ — 분양권 대화에 아파트 후보, 토지→'분양권은?' 뒤 토지 가격으로 답함): 사용자 말에서 마지막으로 말한 종류 */
  const KINDS = [['분양권', /분양권|입주권/], ['오피스텔', /오피스텔/], ['토지', /토지|땅|임야|농지|나대지/], ['상가', /상가|점포/], ['건물', /꼬마빌딩|통건물|빌딩/], ['빌라', /빌라|다세대|연립/], ['단독·다가구', /단독|다가구/], ['아파트', /아파트/]];
  /* '분양권 말고 아파트로'처럼 뺀 종류는 버리고, 남은 말에서 가장 뒤에 나온 종류(Codex #415 — 배열 첫 항목을 고르던 것) */
  const kindOf = t => { t = String(t || '').replace(/무주택\S*/g, '').replace(/[가-힣]+\s*(?:은|는)?\s*(?:말고|아니고|빼고|제외하고|대신)/g, ' ');
    let best = '', at = -1; KINDS.forEach(([k, re]) => { const g = new RegExp(re.source, 'g'); let m; while ((m = g.exec(t))) { if (m.index > at) { at = m.index; best = k; } } }); return best; };
  function kindContext(req) {
    const ms = (req && req.turns || []).filter(x => x && x.r === 'u').slice(-6).map(x => x.t).concat(req ? req.text : '');
    const ks = ms.map(kindOf).filter(Boolean); if (!ks.length) return null;
    const last = ks[ks.length - 1], prev = ks.slice(0, -1).reverse().find(k => k !== last) || '';
    const fact = prev ? `사용자가 마지막에 말한 종류는 ${last}예요(앞서 말한 ${prev}에서 바뀜). 앞 ${prev}의 가격·조건을 ${last}에 그대로 쓰지 말고 ${last} 기준으로 답하세요. ${last} 자료가 없어 다른 종류 자료를 쓰면 첫 문장에 그 사실을 밝히세요.`
      : last === '분양권' ? '이 대화의 종류는 분양권이에요. 분양권 자료가 없는 도구(집 찾기 등)로 아파트를 보여 주면 첫 문장에 "분양권은 후보 목록 자료가 없어 같은 지역 아파트로 보여 드려요"처럼 밝히세요.' : '';
    return { last, prev, fact };
  }
  function amountContext(req) {
    const core = GC();
    if (!core || !core.moneys || !core.won || !req) return null;
    const messages = (req.turns || []).filter(x => x && x.r === 'u').slice(-6).map(x => x.t).concat(req.text);
    let price, budget, presale, deposit, last = '', lease = false, pay = false, priceKind = '';
    for (const raw of messages) {
      const t = String(raw || '').trim();
      if (/새 질문|다른 질문|처음부터|조건 초기화|다른 물건|다른 단지|다른 매물/.test(t)) {
        price = budget = presale = deposit = undefined; lease = pay = false;
      }
      if (/월세|반전세/.test(t)) { lease = false; deposit = undefined; }
      else if (/전세(?!대출|자금대출)/.test(t)) lease = true;
      if (/매매가|매입가|분양가|매매로/.test(t)) { lease = false; deposit = undefined; }
      if (/매매가|매입가|분양가/.test(t) && /아니|말고|취소/.test(t)) { price = presale = budget = undefined; pay = false; }
      if (presale && /계약금|중도금|중도그|잔금/.test(t)) pay = true;
      let ms = core.moneys(t);
      const kt = kindOf(t); if (kt && priceKind && kt !== priceKind && !ms.length) { price = presale = undefined; priceKind = ''; }   // 종류를 바꾸면(토지 2억 → '분양권은?') 앞 종류 가격은 새 종류 가격이 아님
      // '전세 ... 칠천 생각해요'처럼 금액 단서가 멀리 있는 경우. 단위 없는 숫자는 추측하지 않는다.
      const end = lease && !ms.length && t.match(/(?:^|\s)([일이삼사오육칠팔구]천)(?:만\s*원?)?\s*생각/);
      if (end) ms = core.moneys(end[1]);

      if (ms.length === 1 && Number.isSafeInteger(ms[0].v) && ms[0].v > 0) {
        const v = ms[0].v;
        if (/(?:예산|가용자금|보유현금|내 돈)(?:이|은|는|을|으로|:)?\s*$/.test(t.slice(0, ms[0].i)) && !/매매가|매입가|분양가/.test(t)) {
          budget = v;
        } else if (!/대출|예산|옵션|아니|말고/.test(t) && /분양가|분양\s*[0-9일이삼사오육칠팔구]|(금액|가격)은/.test(t) && !/분양권/.test(t) &&
                   (/분양/.test(t) || (presale && pay && !/계약금|중도금|대출|잔금/.test(t)))) {
          presale = v; price = budget = undefined; lease = false;
        } else if (/매매가|매입가|짜리.*(매매|매입|분양권)/.test(t) && !/예산|보증금|전세|대출/.test(t)) {
          price = v; budget = presale = undefined; pay = lease = false; priceKind = kindOf(t);
        } else if (lease && (/전세|보증금/.test(t) || end) && !/대출액|전세대출|월세/.test(t)) {
          deposit = v; price = presale = budget = undefined; pay = false;
        }
      } else if (ms.length > 1) {
        price = presale = budget = deposit = undefined; pay = false;
      }
      last = t;
    }
    const fmt = v => core.won(v);
    if (price && budget && price !== budget && (/예산|가용자금|보유현금|내 돈|취득세|보유세|주택|세금/.test(last))) {
      const gap = price - budget;
      /* 예산을 말한 턴이 지난 뒤 새 질문(예: '2주택이면 달라져?' — engine #367 12/19 MX023)에는 되묻기 문장을 넣지 않음: 매물 가격으로 바로 답하게 */
      if (!/예산|가용자금|보유현금|내 돈/.test(last)) return {fact:'매물 가격은 ' + fmt(price) + '이고 예산 ' + fmt(budget) + '은 별개예요. 세금·대출은 ' + fmt(price) + '으로 계산하고, 예산을 다시 묻지 말고 지금 질문에 바로 답하세요.',price,budget,carry:1};
      const fact = '앞서 말씀하신 매매가 ' + fmt(price) + '과 예산 ' + fmt(budget) + '은 별개예요. ' +
        (gap > 0 ? '예산이 총매입 한도라면 매매가만으로도 ' + fmt(gap) + '이 부족해요. ' : '') +
        '이 예산은 보유 현금인가요, 대출까지 포함한 총액인가요?';
      return {fact,price,budget};
    }
    if (presale && pay && /계약금|중도금|중도그|잔금|금액은|가격은/.test(last) && !/대출|이자|세금|연체|%|자납/.test(last)) {
      return {presale, fact:'분양가 ' + fmt(presale) + '. 납부 비율만으로 답하지 말고 공고의 일정을 우선하고 확인되지 않으면 가정과 실제 납부액을 구분.'};
    }
    if (lease && deposit && /전망|내년|보험|보증|비교/.test(last)) {
      return {fact:'전세 검토 금액 ' + fmt(deposit) + '. 지역 자료가 부족하면 상승·하락을 단정하지 말고 이 금액 기준 비교 순서와 조건별 판단을 제시.' +
        (messages.some(x=>/보험|보증가입/.test(x)) ? ' 보증 가입은 금액 요건과 선순위 권리·다른 세입자의 보증금 등 개별 심사 요건 구분.' : '')};
    }
    return null;
  }

  /** 답 글에 분양가로 계산한 계약금(10%·20%)과 중도금(60%) 금액이 실제로 있나 — '중도금은 분양가 6억의 60%'처럼 분양가만 있는 글을 금액으로 보지 않음(engine #367 12/20 재시험 MX012 #1) */
  function hasPayAmounts(text, price) {
    const core = GC(); if (!core || !core.moneys || !price) return false;
    const vs = new Set(core.moneys(String(text || '').replace(/\*\*/g, '')).map(m => m.v));
    return (vs.has(price / 10) || vs.has(price * 2 / 10)) && vs.has(price * 6 / 10);
  }
  function installmentExample(price, results) {
    // 규칙 자료에 실제로 두 비율이 함께 있을 때만 예시를 보인다. 공고 수치로 단정하지 않는다.
    if (!price || price % 10 || results.some(x=>x.tool==='presale_notice' && x.r && x.r.ok)) return '';
    const basis = results.some(x=>{
      if (!['rule_info','calc_card'].includes(x.tool) || !x.r || !x.r.ok) return false;
      const t = JSON.stringify(x.r.value || {});
      return /계약금.{0,45}10\s*[~∼～]\s*20%/.test(t) && /중도금.{0,45}60%/.test(t);
    });
    /* 이번 왕복에 규칙 안내를 부르지 않았어도(분양가만 고친 턴 — engine #367 12/20 재시험 MX012 #2) 집예보 규칙 자료(guide-core cy_pay)에 두 비율이 있으면 근거로 씀 */
    const own = () => { try { const G = GC(), K = G && G.infoAnswer && G.infoAnswer('청약 당첨 계약금 중도금 비율', { tool: true }); const t = K && K.id === 'cy_pay' ? JSON.stringify(K.nums || []) : ''; return /계약금.{0,45}10\s*[~∼～]\s*20%/.test(t) && /중도금.{0,45}60%/.test(t); } catch (e) { return false; } };
    if (!basis && !own()) return '';
    const f = n => GC().won(n);
    return '분양가 ' + f(price) + '의 납부 예시예요. 실제 비율과 일정은 모집공고에서 확인하세요.\n' +
      [1,2].map(k => '계약금 ' + (10*k) + '%라면 ' + f(price*k/10) + ', 중도금 60%는 ' + f(price*6/10) + '(계약금과 합쳐 입주 전 ' + f(price*(k+6)/10) + '), 나머지 잔금은 ' + f(price*(4-k)/10) + '이에요.').join('\n') +
      '\n중도금은 보통 집단대출로 내지만, 대출이 안 되거나 일부만 나오면 그만큼 현금이 더 필요해요.';
  }

  function create(cfg) {
    cfg = Object.assign({ on: false, provider: 'mock' }, cfg || {});
    const lim = Object.assign({ msLive: 100000 }, LIMITS, cfg.limits || {});   // 12/22 답 전체(출력 최대 4,000 토큰 — 새 서버 TOTAL_MS 와 같게)
    const st = { spent: +cfg.spent || 0, log: [], live: false, why: '' };   // live: 마지막 요청이 실제 AI 였는지(운영자 표시용)
    const note = (r) => { st.log.push({ at: Date.now(), ok: r.ok, why: r.why || '', won: r.won || 0 }); if (st.log.length > 50) st.log.shift(); return r; };
    function build(req) {
      /* 보내는 것: 가린 새 문장 · 가린 최근 대화 몇 줄 · 이어서 묻는 중이면 고민 종류와 아직 필요한 칸 이름 · 허용 도구 이름 · 기준일.
         보내지 않는 것: 기기 번호·로그인 정보·관심 단지 목록·내 일정·위치 */
      let full = 2;   // v144 최근 비서 답 2개(f:1 — 화면 turnsOf)는 900자까지(앞 숫자의 가정이 남게) — 서버 v144 가 같은 규칙으로 읽음
      const turns = (req.turns || []).slice(-lim.turns).reverse().map(x => { const f = x.f === 1 && x.r !== 'u' && full > 0; if (f) full--; const o = { r: x.r === 'u' ? 'u' : 'b', t: mask(x.t, f ? 900 : 200) }; if (f) o.f = 1; return o; }).reverse();
      const o = { mode: req.mode === 'v2' ? 'v2' : undefined, text: mask(req.text, 600), turns, pending: req.pending ? { goal: String(req.pending.goal || ''), need: (req.pending.need || []).slice(0, 8), known: (req.pending.known || []).slice(0, 12) } : null,
        tools: (req.tools || []).slice(0, 20), today: req.today || '', hq: req.hq ? mask(String(req.hq), 300) : '', known: req.known ? mask(String(req.known), 300) : '', ctab: req.ctab ? mask(String(req.ctab), 1200) : '', cand: req.cand ? mask(String(req.cand), 4500) : '' };   // v13 known: 사용자가 이미 말한 조건 한 줄(되묻기 줄이기 — 서버 v102 부터 읽음)   // hq: 집 찾기 조건 한 줄(지역·종류·방 수 등 — 개인정보 없음, engine #168)
      if (req.mode === 'v2' && req.ctx) o.ctx = mask(String(req.ctx), 2400);
      if (req.mode === 'v2' && req.ref) o.ref = 1;   // 숫자 참조 구조(시험 켜기 ?v2ref=1) — 서버가 <숫자 참조> 규칙을 붙임   // v2 대화 상태 — 직전 답의 도구·조건·후보(v1 에는 이 칸 없음)
      return o;
    }
    const race = (p, ms) => Promise.race([p, new Promise((_, rj) => setTimeout(() => rj(new Error('timeout')), ms))]);
    async function srv(o, h) {   // h: 흘려보내기 받는 곳(새 AI 상담 서버 — assets/asst-stream.js). 구글 서버는 h 를 쓰지 않음
      try { const r = await race(cfg.post(Object.assign({ action: 'llm', code: cfg.code, dev: cfg.dev }, o), h), lim.msLive); return r && typeof r === 'object' ? r : { ok: false, why: 'bad' }; }
      catch (e) { return { ok: false, why: /timeout/.test(String(e && e.message)) ? 'timeout' : 'fail' }; }
    }
    /* 실제 연결: 계획 받기(Luna 확신이 낮으면 Sol 로 한 번 더). 돌려줌: 창구 결과 또는 { mock: 이유 } */
    async function planLive(req, body, tin) {
      const pick = pickModel(req, 'plan');
      let r = await srv({ kind: 'plan', tier: pick.tier, req: body });
      if (!r.ok) { if (MOCK_WHY[r.why] && cfg.mockFallback) return { mock: r.why }; return note({ ok: false, why: LIMIT_WHY[r.why] || (r.why === 'timeout' ? 'timeout' : 'fail'), srv: r.why }); }
      let won = +r.won || 0, esc = '';
      if (r.tier === 'luna' && pick.tier === 'luna' && r.plan && (+r.plan.conf || 0) < CONF_MIN) {
        const r2 = await srv({ kind: 'plan', tier: 'sol', req: body });
        if (r2.ok && r2.plan) { won += +r2.won || 0; r = r2; esc = 'lowconf'; }
      }
      if (!r.plan || typeof r.plan !== 'object') return note({ ok: false, why: 'bad' });
      st.spent += won; st.live = true; st.why = '';
      return note({ ok: true, plan: r.plan, provider: 'server', live: true, model: r.model, tier: r.tier, pick: pick.why + (esc ? '>' + esc : ''), tin, tout: tokens(r.plan), won, sent: body });
    }
    async function plan(req) {
      if (!cfg.on) return note({ ok: false, why: 'off' });
      let ad = ADAPTERS[cfg.provider];
      if (!ad) return note({ ok: false, why: 'off' });
      if (!ad.ready(cfg)) { if (!cfg.mockFallback) return note({ ok: false, why: 'nokey' }); st.why = 'nocode'; ad = ADAPTERS.mock; }
      const body = build(req || {}), tin = tokens(body) + 600;   // 600 = 지침·도구 설명 몫(어림)
      if (ad.id === 'server') {
        if (tin > lim.maxIn) return note({ ok: false, why: 'limit' });
        const L = await planLive(req || {}, body, tin);
        if (!L.mock) return L;
        st.live = false; st.why = L.mock; ad = ADAPTERS.mock;          // 키·시험 코드가 아직 없으면 지금처럼 모의 응답
      }
      if (tin > lim.maxIn) return note({ ok: false, why: 'limit' });
      const est = wonOf(cfg.provider, tin, lim.maxOut);
      if (est > lim.maxWon) return note({ ok: false, why: 'limit' });
      if (st.spent + est > lim.dayWon) return note({ ok: false, why: 'day' });
      let out;
      try { out = await Promise.race([ad.plan(body, cfg), new Promise((_, rj) => setTimeout(() => rj(new Error('timeout')), lim.ms))]); }
      catch (e) { return note({ ok: false, why: /timeout/.test(String(e && e.message)) ? 'timeout' : 'fail' }); }
      if (typeof out === 'string') { try { out = JSON.parse(out); } catch (e) { return note({ ok: false, why: 'bad' }); } }
      if (!out || typeof out !== 'object' || Array.isArray(out)) return note({ ok: false, why: 'bad' });
      const tout = tokens(out);
      if (tout > lim.maxOut) return note({ ok: false, why: 'limit' });
      const won = wonOf(ad.id, tin, tout); st.spent += won; if (!ad.real) st.live = false;
      return note({ ok: true, plan: out, provider: ad.id, live: false, tin, tout, won, sent: body });
    }
    /** v86 도구 왕복 상담 — runTool(name, args) → Promise<도구 결과>. 실제 연결일 때만(모의 응답에는 없음 → { ok:false, why:'nolive' })
        돌려줌: { ok, text(숫자 확인을 거친 답), dropped, results[{tool, args, r}], won, tier, model, rounds, lat }
        v13(실제 AI 시험 12/10 — 응답 p50 12.3초·p95 24.7초 → 목표 3~5초, 걸린 시간은 서버 왕복 수가 거의 전부):
          ① req.pre(미리 계산 — assistant-hybrid preTools 가 이 기기에서 0원으로 이미 부른 규칙 도구 결과)가 있으면 첫 요청부터 '도구 결과가 붙은 대화'로 보내
             실제 AI 가 도구를 고르는 왕복 1번을 건너뜀(서버 v101 그대로 받는 모양: round 2 + items). 이 요청이 실패하면 지금처럼 처음부터(되돌림 — 답이 안 나오는 일 없음)
          ② 실제 AI 가 한 번에 여러 도구를 부르면 이 기기에서 동시에 실행(Promise.all)
          ③ 숫자 검증 재시도(왕복 1번 더, 약 6~8초)는 근거 없는 문장을 빼면 답이 크게 깨질 때만(빠지는 문장 2개 이상 또는 남는 글이 원래의 60% 미만·80자 미만).
             한 문장만 빠지면 그 문장만 빼고 바로 답(숫자는 여전히 도구 결과·사용자 글에 있는 것만)
          ④ lat: 서버 왕복마다 걸린 ms·도구 실행 ms·미리 계산 ms — 실제 AI 시험 결과에 남겨 느린 곳을 숫자로 봄 */
    async function chat(req, runTool) {
      if (!cfg.on) return note({ ok: false, why: 'off' });
      const ad = ADAPTERS[cfg.provider];
      if (!ad || ad.id !== 'server' || !ad.ready(cfg)) return { ok: false, why: 'nolive' };
      const start = build(req || {}), pick = req && (req.tier === 'luna' || req.tier === 'sol') ? { tier: req.tier, why: 'retry' } : pickModel(req || {}, 'chat'),   // tier: v2 재시도 때 다른 모델로(assistant-v2)
        defs = req && req.noTools ? [] : toolDefs();   // noTools: 비교 시험 '도구 없는 같은 모델'(v2 시험 브라우저만)
      /* 숫자 확인 허용 글: 사용자 글 + 비서가 이미 보낸 소식 카드(k:'card' — 대표 12/8 '아침 카드 숫자를 이어서 설명') + 오늘 날짜 */
      const userTexts = [String((req && req.text) || '')].concat((req && req.turns || []).filter(x => x && (x.r === 'u' || x.k === 'card')).map(x => String(x.t || ''))).concat([String((req && req.today) || ''), String((req && req.known) || ''), String((req && req.ctab) || '')]);   // 조건표(사용자 말·비서가 앞서 말한 숫자)도 숫자 근거   // 기억한 조건(최근 대화 밖에서 사용자가 말한 현금·연봉)도 숫자 근거
      const results = [], srcs = [], lat = { srv: [], tool: 0, pre: +(req && req.preMs) || 0, preN: 0, preFail: '' };
      const slimOf = (out, cap) => slimJSON(out, cap || 6000);   // 글자 수로 자르지 않고 구조로 줄임(JSON 이 깨지지 않게 · need·ask 는 늘 전달)
      let items = null, won = 0, tier = pick.tier, model = '', fix = null, fixed = 0, qn = 0, meta = null, metaN = 0, dropped0 = [], round0 = 1, dupStop = false;   // v144 미리 계산은 후보(start.cand)라 더는 round 2 로 건너뛰지 않음
      /* v14 실시간 답(새 AI 상담 서버 흘려보내기 — 대표 12/10 19:08 ③): 글 조각을 받는 대로 화면 준비 말풍선에 보여 줌.
         숫자 검증층 유지: 끝난 문장은 numGuard 로 대조해 근거 있는 문장만, 아직 쓰는 중인 문장은 숫자가 없을 때만 보여 줌(근거 없는 숫자는 한 번도 화면에 안 나옴).
         최종 답은 지금처럼 전체를 numGuard(+필요하면 재작성) — 화면은 그 답으로 바꿈. 구글 서버 경로면 이 부분은 쓰이지 않음 */
      const view = (req && typeof req.onDelta === 'function') ? req.onDelta : (typeof root.JDJ_ASTREAM_VIEW === 'function' ? root.JDJ_ASTREAM_VIEW : null);
      const c0 = Date.now(), sv = view ? streamView(view, () => { const a = srcs.concat(userTexts); a.users = userTexts; return a; }, (ms, ai) => { if (lat.first == null) lat.first = ms; if (ai && lat.firstAi == null) lat.firstAi = ms; }, c0) : null;
      /* ① 미리 계산 결과는 '후보'로만(대표 12/15 '외부 AI 가 말뜻·의도·상황·앞 대화를 먼저 이해한 뒤 집예보 자료를 쓰게'):
         예전에는 화면 낱말 규칙의 결과를 function_call_output(AI 가 직접 고른 도구 결과)로 붙여 규칙이 질문을 잘못 읽으면 AI 가 그 결과에 끌려갔어요.
         이제 start.cand(서버 v144 가 <참고 후보> 블록으로 — 질문과 맞을 때만 근거, 아니면 무시하고 도구를 직접 호출)로 보내요. 맞는 후보면 AI 가 첫 왕복에서 바로 답해 속도 이득은 그대로.
         숫자 확인 허용 글에는 후보 숫자를 넣되, 실제로 답에 쓰인 후보(답에 후보 고유 숫자가 있음)만 결과·근거 목록에 남겨요 */
      const pre = (Array.isArray(req && req.pre) ? req.pre : []).filter(p => p && p.tool && p.r && typeof p.r === 'object' && p.r.ok !== false).slice(0, 3);
      const cands = pre.map(p => ({ tool: p.tool, args: p.args || {}, r: p.r, show: !!p.show, s: slimOf(p.r, p.bundle ? 3600 : 1400) }));   // 근거 묶음(asst-parcel — engine #464)은 잘리지 않게 3,600자
      if (cands.length) { start.cand = cands.map(c => `[${c.tool} ${JSON.stringify(c.args)}] ${c.s}`).join('\n').slice(0, 4500); lat.preN = cands.length; }
      cands.forEach(c => srcs.push(c.s));
      /* v2(대표 12/24 08:49): 규칙 후처리·인자 바꾸기 없이 — 숫자 출처 검사(numGuard)·청약 총점 검사만. 나머지(금액 역할·분양권 머리말·결론 앞당기기·표 정렬 고치기)는 v1 에서만 */
      const V2 = !!(req && req.mode === 'v2');
      const REF = V2 && !!(req && req.ref);
      /* 사실표(숫자 묶기 — 메인 12/27): v2 에서 도구 결과마다 사실 묶음(facts F1…)을 붙이고, 답의 {{F3}} 를 화면이 묶음 값(값 + 기간·건수)으로 채움. req.facts === false 면 끔 */
      const AF = V2 && req.facts !== false ? (root.JDJ_FACTS || (typeof require === 'function' ? (() => { try { return require('./asst-facts.js'); } catch (e) { return null; } })() : null)) : null, FACTS = []; let fc = 0;   // 숫자 참조 구조: 도구 결과마다 ref(r1, r2…) — 답의 {{r2.items.0.price|won}} 를 화면이 실제 값으로 바꿈(numRefs)
      const kinds = V2 ? null : kindContext(req);
      if (kinds && kinds.fact) start.cand = ('[대화 종류] ' + kinds.fact + '\n' + (start.cand || '')).slice(0, 4500);
      const amounts = V2 ? null : amountContext(req);
      if (amounts) {
        start.cand = ('[사용자 금액 구분] ' + amounts.fact + '\n' + (start.cand || '')).slice(0,4500);
        srcs.push(amounts.fact);
      }
      let priceConflict = false;
      const candNums = c => { const mine = new Set(numsOf(c.s).filter(x => +x >= 100).map(nrm)), base = allowSet([String((req && req.text) || '')].concat(userTexts)); return Array.from(mine).filter(x => !base.has(x)); };
      /* show: 집예보 자료를 꼭 보여 줄 후보(청약 지역 공고·주변 당첨 결과 — 대표 12/23 22:46): AI 글에 숫자를 옮기지 않았어도 표로 붙임 */
      const candUsed = text => cands.filter(c => { if (c.show) return true; const ns = candNums(c); if (!ns.length) return false; const an = new Set(numsOf(text).map(nrm)); return ns.some(x => an.has(x)); });
      /* v100 숫자 검증층(대표 12/10 10:41 ② — 숫자는 집예보 계산기·자료 결과만): 최종 답에 도구 결과·사용자 글에 없는 숫자가 있으면 그 답을 거절하고
         '이 숫자들은 근거가 없다 — 도구로 확인하거나 빼고 다시 써라'를 한 번 돌려보냄(재시도 1번 — v13 부터 답이 크게 깨질 때만). 그래도 남으면 그 문장을 빼고(numGuard), 다 빠지면 자체 경로 */
      for (let round = round0; round <= ROUNDS + 1; round++) {
        const body = fix ? Object.assign({ kind: 'chat', tier, round: Math.min(ROUNDS, Math.max(1, round)), tools: defs, fix }, items ? { items } : { start })
          : round === 1 ? { kind: 'chat', tier, round, tools: defs, start } : { kind: 'chat', tier, round: dupStop ? ROUNDS : Math.min(ROUNDS, round), tools: defs, items };   // 앞 차례 호출이 모두 되풀이(dup)면 서버가 도구 없이 바로 답하게(마지막 차례 번호 — 서버 tool_choice none)
        fix = null; if (V2) body.mode = 'v2';   // 서버가 v2 지시문 한 장으로
        const t0 = Date.now(), r = await srv(body, sv ? sv.round() : undefined); lat.srv.push(Date.now() - t0);
        if (r && r.via) { lat.via = r.via; (lat.vias = lat.vias || []).push(r.via); }
        if (r && r.wkWhy) lat.wkWhy = String(r.wkWhy).slice(0, 12);   // 새 서버에서 구글로 넘어간 이유(시험 기록)
        if (!r.ok) {
          if (MOCK_WHY[r.why]) { st.live = false; st.why = r.why; return { ok: false, why: 'nolive' }; }
          return note({ ok: false, why: LIMIT_WHY[r.why] || (r.why === 'timeout' ? 'timeout' : 'fail'), srv: r.why, won, lat });
        }
        won += +r.won || 0; tier = r.tier || tier; model = r.model || model; st.live = true; st.why = '';
        if (r.step === 'final') {
          /* 답 끝 기계용 줄(asst-meta): 다른 검사보다 먼저 떼어 냄. 다시 쓴 답에 그 줄이 없으면 앞 줄을 씀 — 그 사이 조회를 더 했으면 붙일 표(show)만 빼고 */
          if (V2 && AMETA()) { const P = AMETA().parse(r.text); r.text = P.text; if (P.meta) { meta = P.meta; metaN = results.length; } else if (meta && results.length !== metaN) { meta = Object.assign({}, meta); delete meta.show; } }
          if (REF) { const NR = numRefs(r.text, results); r.text = NR.text; if (NR.bad.length) lat.refBad = NR.bad.slice(0, 6); lat.refN = NR.n; }
          if (AF && /\{\{/.test(String(r.text || ''))) { const raw0 = String(r.text || ''), FF = AF.fill(raw0, FACTS); lat.factN = FF.n; if (FF.bad.length) lat.factBad = FF.bad.slice(0, 6);
            /* facts 에 없는 번호를 쓴 답(사실표가 없는 결과에 {{F7}}) → 한 번 다시 쓰게(그 숫자는 도구 값 그대로) — 그래도 남으면 그 문장만 뺌 */
            if (FF.bad.length && !fixed && round <= ROUNDS) { fixed = 1; if (sv) sv.reset(); fix = { prev: raw0.replace(/\{\{\s*(F\d+)[^}]*\}\}/g, (m, id) => (FACTS.some(f => f.id === id) ? m : '[없는 자리표시]')).slice(0, 3000), bad: [] }; continue; }
            r.text = FF.text; }
          /* 식 검산(6회차 qb17-5 '2억 4,000만 원 − 1억 5,000만 원 − 1,600만 원 = 8,400만 원' — 맞는 값 7,400만): 답 안 '금액 ± 금액 … = 금액' 식을 셈해 보고
             틀리면 한 번 다시 쓰게(맞는 값과 '계산 도구를 다시 부르라'는 말을 함께), 그래도 틀리면 그 식과 틀린 값이 든 문장을 뺌 */
          { const EQ = eqWrong(String(r.text || ''));
            if (EQ.length && !fixed && round <= ROUNDS) { fixed = 1; if (sv) sv.reset(); lat.eqBad = EQ.slice(0, 3);
              fix = { prev: String(r.text || '').slice(0, 3000) + `\n[식 검산: ${EQ.map(e => `${e.expr} 의 맞는 값은 ${wonFmt(e.right)}`).join(' · ')} — 금액을 직접 더하고 빼지 말고 계산 도구(transfer_tax·acq_tax·calc_card 등)를 다시 불러 그 결과 값으로 쓰세요]`, bad: [] }; continue; }
            if (EQ.length) { lat.eqBad = EQ.slice(0, 3); r.text = String(r.text || '').split('\n').map(l => l.split(/(?<=[.!?])\s+/).filter(sn => !EQ.some(e => sn.indexOf(e.said) >= 0)).join(' ')).join('\n'); } }
          /* 답 글 검사(부르는 쪽이 준 verify — 내 비서 v2: 지역·기간·종류가 다른 자료의 건수를 더한 문장): 걸리면 이유를 알려 한 번 다시 쓰게. 다시 써도 남으면 부르는 쪽이 그 문장을 뺌 */
          if (req && typeof req.verify === 'function' && !fixed && round <= ROUNDS) { let vw = ''; try { vw = req.verify(String(r.text || ''), results, meta) || ''; } catch (e) { vw = ''; }
            if (vw) { fixed = 1; if (sv) sv.reset(); lat.verify = 1; fix = { prev: String(r.text || '').slice(0, 3000) + `\n[자료 검사: ${String(vw).slice(0, 600)}]`, bad: [] }; continue; } }
          /* 종류·항목 대조(statMis): 어긋나면 맞는 값을 알려 한 번 다시 쓰게, 그래도 남으면 그 문장(표는 그 줄)만 뺌 */
          if (V2) { const past = [String((req && req.ctx) || '')].concat(((req && req.turns) || []).map(x => String((x && x.t) || ''))), SM = statMis(r.text, results, srcs.concat(userTexts, past));
            if (SM.length) lat.statBad = SM.slice(0, 3).map(x => x.say);
            if (SM.length && !fixed && round <= ROUNDS) { fixed = 1; if (sv) sv.reset(); fix = { prev: String(r.text || '').slice(0, 3000) + `\n[자료 대조: ${SM.slice(0, 4).map(x => x.say).join(' · ')} — 종류와 항목을 도구 결과 그대로 맞춰 쓰세요]`, bad: [] }; continue; }
            if (SM.length) r.text = String(r.text || '').split('\n').map(l => { if (/^\s*\|/.test(l)) return SM.some(x => x.s === l) ? null : l; const put = SM.done || (SM.done = new Set()); return l.replace(/(^|[^\d])([.!?。])\s+/g, '$1$2\u0001').split('\u0001').map(z => { const B = SM.filter(x => x.s === z); if (!B.length) return z; return B.map(x => x.right).filter(r1 => r1 && !put.has(r1) && put.add(r1)).join(' '); }).filter(Boolean).join(' '); }).filter(l => l !== null).join('\n'); }
          const G = numGuard(r.text, srcs.concat(userTexts), userTexts);
          const raw = String(r.text || ''), lead0 = raw.replace(/^[\s*#>-]+/, '').slice(0, 24);
          /* 첫 문장(답의 핵심)이 빠지면 남은 글이 '다만 …'으로 시작해 질문에 답하지 못함 → 한 번 다시 쓰게(실제 AI 대량 시험 12/10 — M0157·M1081·M1681·M2029·M2917) */
          const leadLost = G.dropped.some(d => lead0 && String(d.s || '').replace(/^[\s*#>-]+/, '').slice(0, 24) === lead0);
          const heavy = leadLost || G.dropped.some(d => (d.n || [])[0] === '판 값 가정') || G.dropped.length >= 2 || G.text.length < Math.min(80, raw.length) || G.text.length < raw.length * 0.6;
          if (G.dropped.length && heavy && !fixed && round <= ROUNDS) {
            fixed = 1; if (sv) sv.reset(); dropped0 = G.dropped.slice(0, 6);
            const bad = []; G.dropped.forEach(d => (d.n || []).forEach(x => { if (bad.indexOf(x) < 0 && bad.length < 8) bad.push(String(x).replace(/[^\d.]/g, '').slice(0, 12)); }));
            fix = { prev: raw.slice(0, 3000), bad };
            continue;
          }
          /* 청약 가점: 본문의 '내 가점 총점'이 이번 도구 총점과 다르면 한 번 다시 쓰게, 다시 써도 다르면 그 문장을 빼고 도구 결과 문장을 앞에(운영 시험 12/24 R1 '고쳤는데 27점' · 독립 검증: 총점 여럿·'27점입니다.' 단독)
             비교 단지·지난 당첨·커트라인·평균·최대·만점 문장은 내 점수가 아니라 빼고 봄 */
          { const cyBad = cyTotalBad(raw, results);
            if (cyBad.length && !fixed && round <= ROUNDS) { fixed = 1; if (sv) sv.reset(); fix = { prev: raw.slice(0, 3000), bad: cyBad.map(String).slice(0, 4) }; continue; }
            if (cyBad.length) G.text = cyTotalFix(G.text, results); }
          /* 화면이 넘긴 답 확인(req.check — 글과 도구 결과가 어긋나면 이유 글을 돌려줌): 한 번만 다시 쓰게 함(다른 다시 쓰기와 합쳐 한 번) */
          if (req && typeof req.check === 'function' && !fixed && round <= ROUNDS) { let nt = ''; try { nt = String(req.check(G.text, results) || ''); } catch (e) { nt = ''; }
            if (nt) { fixed = 1; if (sv) sv.reset(); lat.checkBad = nt.slice(0, 120); fix = { prev: raw.slice(0, 3000) + `\n[${nt.slice(0, 600)}]`, bad: [] }; continue; } }
          if (G.dropped.length && !fixed) dropped0 = G.dropped.slice(0, 6);
          st.spent += won;
          if (!V2) G.text = sortFix(leadFirst(G.text));   // 표 정렬 확인(12/23) · 실질 답 먼저 — 첫 문단의 주의 문장은 '주의할 점'으로
          if (priceConflict && !amounts.carry && !results.some(x => x.tool === 'acq_tax' && x.r.ok && +x.args.price === amounts.price)) G.text = amounts.fact;
          const example = amounts && installmentExample(amounts.presale, results);
          if (example && !hasPayAmounts(G.text, amounts.presale)) G.text = example + (G.text ? '\n\n' + G.text : '');   // 계약금만 말하고 중도금 금액이 없으면 납부 예시를 붙임(engine #367 12/19 MX012 #1·#2)
          /* 코드가 계산·정리한 근거(사용자 금액 구분·납부 예시)도 결과에 남김 — 화면 근거·시험 채점이 '도구에 없는 숫자'로 보지 않게(engine #367 12/19 재시험: 잔금 9,000만·'칠천'→7,000만이 근거 없음으로 잡힘) */
          const derived = [];
          if (amounts && amounts.fact) derived.push({ tool: 'calc_card', args: { q: '사용자 금액 구분' }, r: { ok: true, value: { fact: amounts.fact }, basis: [amounts.fact] }, derived: 1 });
          if (example && G.text.indexOf(example) === 0) derived.push({ tool: 'calc_card', args: { q: '분양가 납부 예시' }, r: { ok: true, value: { text: example }, basis: [example] }, derived: 1 });
          /* 분양권 대화인데 집 찾기(아파트) 결과로 답하고 분양권이라는 말이 없으면 바꿔 보여 준다는 사실을 먼저 밝힘(12/19 MX004) */
          if (G.text && kinds && kinds.last === '분양권' && !/분양권|입주권/.test(G.text) && results.some(x => x.tool === 'budget_search' && x.r && x.r.ok)) G.text = '분양권은 후보 목록 자료가 없어서, 같은 지역 아파트 실거래 후보로 대신 보여 드려요.\n\n' + G.text;
          if (!G.text) return note({ ok: false, why: 'num', won, fixed, dropped0, lat });
          return note({ ok: true, text: G.text, meta: meta || undefined, dropped: G.dropped, dropped0, fixed, results: results.concat(candUsed(G.text).map(c => ({ tool: c.tool, args: c.args, r: c.r, pre: 1 })), derived), cands: cands.map(c => ({ tool: c.tool, args: c.args, r: c.r })), won, tier, model, rounds: lat.srv.length, pick: pick.why, live: true, lat });
        }
        items = (Array.isArray(r.items) ? r.items : []).slice();
        /* ② 여러 도구를 동시에(각 결과는 부른 순서대로 붙임) */
        const calls = (r.calls || []).slice(0, 6), t1 = Date.now();
        const outs = await Promise.all(calls.map(async c => {
          let args = {}; try { args = JSON.parse(c.arguments || '{}'); } catch (e) { args = {}; }
          if (amounts && amounts.budget && (
              (c.name === 'acq_tax' && +args.price === amounts.budget) ||
              (c.name === 'calc_card' && /취득세|보유세/.test(args.q || '') && GC().moneys(String(args.q)).some(m=>m.v===amounts.budget)))) {
            /* engine #367 12/19 MX023: 막기만 하면 AI 가 원래 가격으로 다시 계산하지 않고 되묻기만 함 → 취득세는 앞서 확정된 매물 가격으로 바꿔 계산(예산이 아니라는 표시와 함께) */
            if (c.name === 'acq_tax' && amounts.price && amounts.carry) {
              const fixed = Object.assign({}, args, { price: amounts.price });
              let out; try { out = await runTool(c.name, fixed); } catch (e) { out = { ok: false, why: 'error' }; }
              if (out && out.ok) { out.note = '예산 ' + GC().won(amounts.budget) + '이 아니라 매물 가격 ' + GC().won(amounts.price) + '으로 계산했어요'; return { c, args: fixed, out }; }
            }
            priceConflict = true;
            return {c,args,out:{ok:false,why:'budget_not_price',need:amounts.fact}};
          }
          let out; try { out = await runTool(c.name, args); } catch (e) { out = { ok: false, why: 'error' }; }
          return { c, args, out: out && typeof out === 'object' ? out : { ok: false, why: 'empty' } };
        }));
        lat.tool += Date.now() - t1;
        /* 같은 턴 같은 호출 되풀이(v2 화면이 dup 로 돌려줌 — 대표 12/27 P0 qa0106: '이미 불렀어요'를 받고도 같은 호출을 4번) → 다음 차례는 도구 없이 답만 */
        if (outs.length && outs.every(o => o.out && o.out.dup)) dupStop = true;
        outs.forEach(({ c, args, out }) => {
          const qid = V2 && out && !out.dup ? 'q' + (++qn) : undefined;   // 조회 번호 — AI 가 답 끝 줄(asst-meta)에서 어느 조회인지 가리킴
          results.push({ tool: c.name, args, r: out, qid });
          let fx = null; if (AF && out && out.ok && !out.dup) { const fs = AF.factsOf(c.name, out); if (fs.length) { fs.forEach(f => { f.id = 'F' + (++fc); FACTS.push(f); }); fx = { facts_use: AF.USE, facts: fs.map(f => ({ id: f.id, t: f.t, v: f.v, s: f.s })) }; } }
          const s = slimOf(Object.assign({}, fx || {}, qid ? { qid } : {}, qid === 'q1' && AMETA() ? { last_line: AMETA().RULE } : {}, REF ? { ref: 'r' + results.length } : {}, out)); srcs.push(s);
          items.push({ type: 'function_call_output', call_id: c.call_id, output: s });
        });
        /* 한 왕복에 7개 이상 부르면 앞 6개만 실행하는데, 나머지 호출에도 결과를 붙여야 함(8차 운영 서버 첫 시도 실패 4건의 원인 — 후보 7~9곳 closing_costs 를 한꺼번에 부르면
           결과 없는 호출이 남아 다음 왕복 요청이 거절(why fail) → 재시도로만 살아남던 것). 실행하지 않았다고 밝혀 AI 가 다음 왕복에서 다시 부르거나 대표 후보만 쓰게 */
        /* 짝 맞춤은 calls 목록이 아니라 items 기준(운영 #635 뒤 재시험: 서버가 calls 는 6개로 잘라 보내고 items 에는 호출 10개가 그대로 — calls 기준으로는 붙일 것이 없어 짝 없는 호출 4개가 남던 것).
           items 의 모든 function_call 중 결과가 없는 것에 '실행 안 함' 결과를 붙임 */
        { const have = new Set(items.filter(x => x && x.type === 'function_call_output').map(x => x.call_id));
          const lone = items.filter(x => x && x.type === 'function_call' && x.call_id && !have.has(x.call_id)).map(x => x.call_id);
          const s = JSON.stringify({ ok: false, why: 'limit', note: '한 번에 도구 6개까지만 실행해요 — 이 호출은 실행하지 않았어요. 필요하면 다음 차례에 다시 부르거나, 이미 받은 결과로 답하세요' });
          [...new Set(lone)].forEach(id => { items.push({ type: 'function_call_output', call_id: id, output: s }); lat.skipped = (lat.skipped || 0) + 1; }); }
        /* 서버는 items 를 앞 40개만 받음(llmItems slice 40 — 운영 재시험 V-K2: 호출 20개+결과 20개+사용자 1 = 41개라 마지막 결과가 잘려 다시 짝 없는 호출 → 거절).
           40개를 넘으면 짝째로 줄임: 실행 안 한 호출(why limit)부터, 그다음 오래된 호출부터 — 사용자 말·추론 항목은 남김 */
        pruneItems(items, 40);
        fitItems(items);
      }
      st.spent += won;
      return note({ ok: false, why: 'rounds', won, lat });
    }
    return { plan, chat, build, cfg, limits: lim, state: st, adapter: () => ADAPTERS[cfg.provider] || null, live: () => st.live };
  }

  /** 요청 크기 맞추기(12/16 대표 휴대폰 '한남5구역 20억·성수2구역 17억' → 도구를 여러 번 부른 뒤 요청이 서버 한도(90,000자)를 넘어 'long' →
      'AI 연결이 잠시 원활하지 않아요'가 다시 시도해도 똑같이 나던 것): 도구 결과 합이 ITEM_BUDGET 을 넘으면 오래된 결과부터 줄임(최소 1,200자 — ok·why·head·basis 는 앞에 있어 남음) */
  /** items 를 최대 max 개로 — 호출(function_call)과 결과(function_call_output)는 같은 call_id 끼리 함께 빼서 짝이 깨지지 않게 */
  function pruneItems(items, max) {
    if (!Array.isArray(items) || items.length <= max) return items;
    const outOf = id => items.find(x => x && x.type === 'function_call_output' && x.call_id === id);
    const ids = items.filter(x => x && x.type === 'function_call' && x.call_id).map(x => x.call_id);
    const lim = ids.filter(id => { const o = outOf(id); return o && /"why":"limit"/.test(String(o.output || '')); });
    const order = lim.concat(ids.filter(id => lim.indexOf(id) < 0));
    for (const id of order) { if (items.length <= max) break;
      for (let i = items.length - 1; i >= 0; i--) { const x = items[i]; if (x && x.call_id === id && (x.type === 'function_call' || x.type === 'function_call_output')) items.splice(i, 1); } }
    return items;
  }
  const ITEM_BUDGET = 60000;
  function fitItems(items) {
    const outs = items.filter(x => x && x.type === 'function_call_output' && typeof x.output === 'string');
    let tot = outs.reduce((a, x) => a + x.output.length, 0);
    for (let cap = 3000; tot > ITEM_BUDGET && cap >= 1200; cap -= 600) {
      for (const x of outs) {
        if (tot <= ITEM_BUDGET) break;
        if (x.output.length > cap) {
          let o = null; try { o = JSON.parse(x.output); } catch (e) { o = null; }
          const n = o && typeof o === 'object' ? slimJSON(o, cap) : x.output.slice(0, cap) + '…(줄임)';
          tot -= x.output.length - n.length; x.output = n;
        }
      }
    }
    return items;
  }

  /** 도구 결과 → AI 에 보낼 JSON 글(engine #333 v2 도구 층 발견 12/24: 6,000자에서 글자로 잘라 JSON 이 '가점제'에서 끊기고 ask 가 빠지던 것).
      ok·why·need·ask·note 는 늘 그대로. 넘치면 가장 긴 배열을 반씩(최소 1개)·긴 글을 반씩 줄이고 trimmed:1 표시 →
      그래도 넘치면 value 를 빼고 basis 앞 3줄만 → 끝으로 ok·why·need·ask 만. 결과는 언제나 올바른 JSON */
  function slimJSON(out, cap) {
    out = out && typeof out === 'object' ? out : { ok: false, why: 'empty' };
    cap = cap || 6000;
    const head = { qid: out.qid || undefined, last_line: out.last_line || undefined, ref: out.ref || undefined, ok: !!out.ok, why: out.why || undefined, need: out.need || undefined, ask: out.ask || undefined, note: out.note || undefined, rule: out.rule || undefined, facts_use: out.facts_use || undefined, facts: out.facts || undefined };   // 사실표는 잘리지 않게 맨 앞(머리 칸) · rule = 도구가 함께 준 산정 기준표(청약 가점 — need 일 때도 AI 에 전달, ChatGPT HOLD calc #954 8170390654)
    let o = Object.assign({}, head, { value: out.value, basis: out.basis, asOf: out.asOf, assume: out.assume, assumed: out.assumed || undefined, retry: out.retry || undefined });
    let s = JSON.stringify(o);
    if (s.length <= cap) return s;
    o = JSON.parse(s);
    const HEAD = { qid: 1, last_line: 1, ref: 1, ok: 1, why: 1, need: 1, ask: 1, note: 1, rule: 1, facts_use: 1, facts: 1 }, cut = {};
    for (let i = 0; i < 80 && s.length > cap; i++) {
      let best = null, bl = 0;
      const walk = (v, par, key, top) => {
        if (Array.isArray(v)) {
          if (v.length > 1) { const l = JSON.stringify(v).length; if (l > bl) { bl = l; best = { v, par, key, arr: 1 }; } }
          v.forEach((x, j) => walk(x, v, j));
        } else if (v && typeof v === 'object') {
          Object.keys(v).forEach(k => { if (!(top && HEAD[k])) walk(v[k], v, k); });
        } else if (typeof v === 'string' && v.length > 160 && v.length > bl) { bl = v.length; best = { v, par, key }; }
      };
      walk(o, null, null, true);
      if (!best) break;
      if (best.arr) { const k = String(best.key), n0 = cut[k] ? cut[k][0] : best.v.length; best.v.length = Math.max(1, Math.ceil(best.v.length / 2)); cut[k] = [n0, best.v.length]; }
      else best.par[best.key] = best.v.slice(0, Math.max(160, Math.floor(best.v.length / 2))) + '…';
      o.trimmed = 1;
      /* 줄인 목록이 있으면 몇 개 중 몇 개를 넣었는지 밝힘(7차 사전 V-G4: 30곳 표가 화면에 다 나오는데 AI 가 '8곳만 표시돼 나머지는 확인할 수 없다'고 말하던 것) */
      o.trimmed_info = Object.keys(cut).length ? `목록(${Object.keys(cut).join('·')})은 앞부분만 넣었어요 — 사용자 화면 표에는 도구 결과가 모두 나와요. 이 사실·개수를 답에 쓰지 말고("N곳만 확인" 등 금지), 넣은 항목의 숫자만 쓰세요. 전체 개수는 total 칸 그대로` : '';
      if (!o.trimmed_info) delete o.trimmed_info;
      s = JSON.stringify(o);
    }
    if (s.length > cap) {
      const b = Array.isArray(out.basis) ? out.basis.slice(0, 3).map(x => String(x).slice(0, 200)) : undefined;
      s = JSON.stringify(Object.assign({}, head, { basis: b, asOf: out.asOf, assume: out.assume, trimmed: 1 }));
    }
    if (s.length > cap) s = JSON.stringify(Object.assign({}, head, { trimmed: 1 }));
    return s;
  }
  const API = { statMis, statFacts, eqWrong, pruneItems, numRefs, OURS, fitItems, slimJSON, create, mask, tokens, wonOf, LIMITS, PRICE, USD, ADAPTERS, mockPlan, mockAdapter, MODELS, ROUNDS, CONF_MIN, pickModel, toolDefs, numGuard, allowSet, liveText, streamView, leadFirst, sortFix, cyTotalBad, cyTotalFix, sortCellNum, fundSlots, dropEmptyTables };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_LLM = API;
})(typeof window !== 'undefined' ? window : globalThis);
