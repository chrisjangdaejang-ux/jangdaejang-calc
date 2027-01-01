/* 대화 거래 범위(calc #385 배포차단 — 2026-12-19 실제 AI 시험 MX029·MX032):
   주택 매매 전용 도구(loan_limit·afford, 계산기 카드의 주택 대출 시나리오)를 상가·건물·토지·오피스텔 매수나 전세·월세 보증금(임차) 질문에 부르거나 답하지 않게,
   대화 전체 사용자 말(정정 포함)로 '무슨 부동산을(종류) · 사는지 빌리는지(거래) · 어디(지역) · 어떤 금액이 무엇인지(금액 역할)'를 확정해 도구 호출 전에 검사해요.
   ① 종류: 마지막으로 분명히 말한 종류('상가 말고 아파트'의 상가는 뺌, '상가 근처 아파트'는 아파트) — 대화가 이어지는 동안 그대로 유지
   ② 거래: 전세·월세 보증금으로 들어가는 말 = 임차(lease), 사는 말 = 매수(buy). '보증금 500만으로 정정'·'신혼부부면?'처럼 거래 말이 없으면 앞 거래 유지
   ③ 지역: 시·군·구(시·도) 이름에서만 — 지역이 그대로면 대출 지역 구분(규제지역·수도권·지방)도 그대로(같은 금천구가 지방으로 바뀌던 것)
   ④ 금액 역할: 가격·예산·현금·보증금·월세·기존 대출·소득 + 정정 이력. '아 예사는 10억이야'(예산 오타)처럼 역할이 불분명하면 매매가를 바꾸지 않고 짧게 확인
   전용 도구·공식 기준이 없는 상가 담보대출·임차 보증금 대출은 확인 방법과 조건부 안내만(한도 숫자를 지어내지 않음).
   브라우저 window.JDJ_DSCOPE, node require. 시험: node tools/critical-385-test.js */
(function (root) {
  'use strict';
  const flat = s => String(s || '').replace(/\s/g, '');
  const jong = w => { const c = String(w || '').slice(-1).charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 > 0; };   // 받침 있음
  const won = v => { v = Math.round(+v || 0); const e = Math.floor(v / 10000), m = v % 10000; return (e ? e + '억' + (m ? ' ' : '') : '') + (m ? m.toLocaleString('ko-KR') + '만' : e ? '' : '0만') + ' 원'; };

  /* ---------- 종류 ---------- */
  const KIND_KO = { house: '주택', shop: '상가', building: '건물', land: '토지', offi: '오피스텔', mixed: '상가주택' };
  const NONHOUSE = { shop: 1, building: 1, land: 1, offi: 1 };
  const K_RX = [
    ['mixed', /(상가주택|점포겸용|근린주택|상가겸용)/g],
    ['building', /(상가건물|꼬마빌딩|통건물|빌딩|건물)/g],
    ['shop', /(상가|점포|가게|근린생활시설|근린생활|근생|사무실|지식산업센터|지산|공장|창고)/g],
    ['land', /(토지|땅|임야|농지|나대지|전답|대지(?!지분))/g],
    ['offi', /(오피스텔)/g],
    ['house', /(아파트|빌라|다세대|연립|단독주택|다가구|원룸|투룸|쓰리룸|주택|분양권|입주권)/g]];
  /** 한 문장에서 '대상' 종류 — 부정·위치 수식·집 수 낱말은 빼고 봄. 둘 이상이면 사는·대출 말에 가까운 쪽, 그래도 모르면 '' */
  function kindOf(text) {
    let s = String(text || '');
    s = s.replace(/(무주택\S*|유주택\S*|\d\s*주택\S*|[일이삼]\s*주택자?|다주택\S*|주택\s*수|주택담보대출|주담대|주택\s*임대차|주택도시\S*|주택금융\S*)/g, ' ');
    s = s.replace(/(상가|점포|가게|건물|빌딩|토지|땅|오피스텔|아파트|빌라|주택|사무실|원룸)\s*(?:은|는|이|가|을|를)?\s*(?:말고|아니고|아니라|아닌|제외하고|제외|빼고|대신)/g, ' ');
    s = s.replace(/(상가|점포|가게|건물|빌딩|사무실|공장|역|학교|공원)\s*(?:근처|옆|주변|인근|앞|뒤|가까운|있는|많은|밀집|딸린)/g, ' ');
    s = s.replace(/(아파트|빌라|주택)\s*(?:단지\s*)?(?:내|안)?\s*(?=상가)/g, ' ');   // '아파트 단지 내 상가' = 상가
    const hits = [];
    K_RX.forEach(([k, re]) => { re.lastIndex = 0; let m; while ((m = re.exec(s))) { if (k === 'shop' && hits.some(h => h.k === 'building' && h.i <= m.index && m.index < h.i + h.len)) continue; if (k === 'shop' && /상가$/.test(m[0]) && hits.some(h => h.k === 'mixed' && h.i === m.index)) continue; if (k === 'house' && hits.some(h => h.k === 'mixed' && m.index >= h.i && m.index < h.i + h.len)) continue; hits.push({ k, i: m.index, len: m[0].length }); } });
    const ks = Array.from(new Set(hits.map(h => h.k)));
    if (!ks.length) return '';
    if (ks.length === 1) return ks[0];
    if (ks.indexOf('mixed') >= 0) return 'mixed';
    /* 둘 이상: '아파트 팔고 상가 사려는데' — 사는·대출 말 바로 앞 종류 */
    const vm = /(사려|사고\s*싶|사면|살까|매수|매입|구입|구매|대출|담보|한도|들어가|임차|빌리)/.exec(s);
    if (vm) { const before = hits.filter(h => h.i < vm.index).sort((a, b) => b.i - a.i)[0]; if (before) return before.k; }
    return '';
  }

  /* ---------- 거래(매수 / 임차) ---------- */
  const RENT_W = /(전세|월세|반전세|보증금|전월세|임차)/;
  const BUY_W = /(매매|매수|매입|구입|구매|사려|살려고|사고싶|사면|살까|사도될|산다면|사는게|사는거|분양받|낙찰|내집마련|갭투자|전세끼|세끼고|살집)/;
  const LANDLORD_W = /(월세받|월세를받|세놓|세를놓|임대놓|세입자(를)?(받|들이|구하)|임대수익|월세수익|수익률|임대료받)/;
  const LOAN_W = /(대출|한도|빌릴|빌려|융자|자금마련|대출받)/;
  /** 한 문장의 거래: 'buy' | 'lease' | '' (말 없음 — 앞 거래 유지) */
  function dealOf(text, G, roles) {
    const f = flat(text).replace(/무주택\S*/g, '').replace(/[일이삼사오육칠팔구십백천]+(억|천만|백만|만|천)원?/g, 'N$1');   // '월 팔십만'의 '팔'은 판다는 말이 아님
    if (LANDLORD_W.test(f)) return 'buy';
    const ri = G && G.rentIntent ? G.rentIntent(f) : '';
    if (ri === 'buy') return 'buy';
    if (ri === 'lease') return 'lease';
    if (RENT_W.test(f)) {
      if (BUY_W.test(f)) return 'buy';
      if (LOAN_W.test(f) || /(들어가|들어갈|이사|구하|구해|얻으|얻을|계약)/.test(f)) return 'lease';
      if ((roles || []).some(r => r === 'deposit' || r === 'rent')) return 'lease';
      return '';
    }
    if (BUY_W.test(f)) return 'buy';
    return '';
  }

  /* ---------- 지역 ---------- */
  const SIDO = [
    [/(서울특별시|서울시|서울)/, '서울', ['11']], [/(부산광역시|부산)/, '부산', ['26']], [/(대구광역시|대구)/, '대구', ['27']], [/(인천광역시|인천)/, '인천', ['28']],
    [/(광주광역시|(?<!경기\s*)광주(?!시))/, '광주', ['29', '12']], [/(대전광역시|대전)/, '대전', ['30']], [/(울산광역시|울산)/, '울산', ['31']], [/(세종특별자치시|세종)/, '세종', ['36']],
    [/(경기도|경기)/, '경기', ['41']], [/(강원특별자치도|강원도|강원)/, '강원', ['42', '51']], [/(충청북도|충북)/, '충북', ['43']], [/(충청남도|충남)/, '충남', ['44']],
    [/(전북특별자치도|전라북도|전북)/, '전북', ['45', '52']], [/(전라남도|전남)/, '전남', ['46', '12']], [/(경상북도|경북)/, '경북', ['47']], [/(경상남도|경남)/, '경남', ['48']], [/(제주특별자치도|제주도|제주)/, '제주', ['50']]];
  const METRO = { 서울: 1, 인천: 1, 경기: 1 };
  /** 한 문장의 지역: { code(5자리), name, short } 또는 시·도만 { short, codes } 또는 null */
  function regionOf(text, G, ex) {
    const t = String(text || '');
    if (G && G.extract) { try { const x = G.extract(t, ex || {}); if (x && x.region && /^\d{5}$/.test(String(x.region.code || ''))) return { code: x.region.code, name: x.region.name, short: x.region.short || '' }; } catch (e) { /* 지역 못 읽음 */ } }
    /* 시·군·구 이름(목록이 있으면) — '금천구'·'순천시'·'해남군' */
    const list = (ex && ex.sgg) || [];
    let best = null;
    for (const g of list) { const nm = String(g.name || ''); const last = nm.split(/\s+/).pop(); if (!last || last.length < 2) continue;
      const i = t.indexOf(last); if (i < 0) continue;
      if (/^(중구|동구|서구|남구|북구|강서구)$/.test(last) && t.indexOf(g.short || '@@') < 0 && !(g.sido && t.indexOf(g.sido) >= 0)) continue;   // 같은 이름 구는 시·도를 함께 말했을 때만
      if (!best || last.length > best.len) best = { code: g.code, name: nm, short: g.short || '', len: last.length }; }
    if (best) return { code: best.code, name: best.name, short: best.short };
    for (const [re, short, codes] of SIDO) if (re.test(t)) return { short, codes, name: short };
    return null;
  }
  /** 지역 → 대출 지역 구분(reg 규제지역 · capfree 수도권 비규제 · local 지방). 시·도만 알고 안에서 갈리면(경기) '' */
  function groupOf(rg, R, REG, today) {
    if (!rg || !R || !R.groupOf) return '';
    if (rg.code) return R.groupOf(rg.code);
    const list = REG && REG.regList ? REG.regList(today || (REG.today ? REG.today() : undefined)) : [];
    const regIn = list.filter(c => (rg.codes || []).some(p => String(c).indexOf(p) === 0));
    if (rg.short === '서울') return R.REGION && R.REGION.reg && R.REGION.reg.v && R.REGION.reg.v.seoulAll ? 'reg' : '';
    if (regIn.length) return '';
    return METRO[rg.short] ? 'capfree' : 'local';
  }

  /* ---------- 금액 역할 ---------- */
  const LABELS = {
    price: ['매매가', '매매', '가격', '집값', '시세', '매수가', '매입가', '분양가', '값', '상가', '건물', '빌딩', '아파트', '빌라', '토지', '땅', '오피스텔', '주택', '집', '물건', '매물', '호가'],
    budget: ['예산', '총예산', '자금', '자기자금', '가용자금', '여윳돈', '종잣돈', '종자돈'],
    cash: ['현금', '가진돈', '모은돈', '모아둔돈', '저축', '예금', '내돈'],
    deposit: ['보증금', '전세금', '전세', '반전세', '월세보증금'],
    rent: ['월세', '월', '임대료', '차임', '렌트비'],
    debt: ['대출', '기존대출', '빚', '대출잔액', '잔액', '신용대출', '마통', '마이너스통장', '남은대출', '다른대출', '주담대'],
    debtPay: ['원리금', '연원리금', '연간원리금', '상환액', '연상환액', '연간상환액', '상환금'],
    debtMon: ['납입액', '월납입액', '월상환액', '월원리금', '납입금', '납부액', '월부금'],
    income: ['연봉', '소득', '월급', '수입', '연소득']
  };
  /* 금액 역할 공용 조건표(calc #385 — ChatGPT 독립 검증 12/20 02:33·03:33): 상담 카드(asst-topics)·규칙 안내(guide-core rule_info 이자 계산)·AI 도구 인자(fixArgs)가
     모두 이 표 하나로 금액 하나하나(등장 위치마다)의 역할을 정해요. debt = 기존 대출(남은 원금 — 잔액), debtPay = 기존 대출 1년 원리금(DSR 입력), debtMon = 기존 대출 매달 납입액.
     1년 원리금·매달 납입액은 새로 빌릴 원금이 아니에요('연간 기존 원리금 600만'을 '600만 원을 연 4%로 빌리면…'으로 읽던 것) */
  const ROLE_KO = { price: '매매가', budget: '예산', cash: '현금', deposit: '보증금', rent: '월세', debt: '기존 대출', debtPay: '기존 대출 1년 원리금', debtMon: '기존 대출 매달 납입액', payCap: '새 대출에 감당할 월 상환액', income: '연 소득' };
  const ROLES = ['price', 'budget', 'cash', 'deposit', 'rent', 'debt', 'debtPay', 'debtMon', 'payCap', 'income'];
  /* 금액 앞뒤의 어림 말('약 1억 정도'·'대략 5억쯤')은 역할 낱말이 아니에요 — 건너뛰고 그 앞 낱말로 역할을 봐요 */
  const APPROX_TOK = /^(약|대략|대략적으로|거의|얼추|대충|대강|한|총|무려|어림잡아|줄잡아|최소|최대|많아야|적어도)$/;
  /* 새 대출을 묻는 말이 아니라 '이미 있는' 대출을 말하는 낱말 — 원리금·납입액이 기존 대출 부담(DSR)인지, 감당할 수 있는 상환액(질문)인지 가름 */
  const EXIST_W = /(기존|다른\s*대출|지금\s*(?:대출|갚|내|나가)|현재|이미|남은|남아|받은\s*대출|쓰고\s*있|갚고\s*있|갚는\s*중|내고\s*있|나가고\s*있|나가요|나가는|상환\s*중|납입\s*중|원리금(?:이|은|은요)|납입액(?:이|은)|상환액(?:이|은))/;
  const CAP_W = /(빌릴\s*수|빌려|받을\s*수|얼마까지|감당|이하로|이내로|이면\s*얼마|면\s*얼마|정도면|갚을\s*수|낼\s*수)/;
  const HN = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
  function hanNum(w) { let tot = 0, cur = 0; for (const ch of String(w)) { if (HN[ch]) cur = HN[ch]; else if (ch === '십') { tot += (cur || 1) * 10; cur = 0; } else if (ch === '백') { tot += (cur || 1) * 100; cur = 0; } else return NaN; } return tot + cur; }
  const LAB_OF = {}; Object.keys(LABELS).forEach(r => LABELS[r].forEach(w => { LAB_OF[w] = r; }));
  const EX_ROLE = { price: 'price', cash: 'cash', income: 'income', dep: 'deposit', wdep: 'deposit', wrent: 'rent', dbal: 'debt', jloan: 'debt', debt: 'debtPay', debtMon: 'debtMon', payCap: '', excl: '', salep: '', acqp: '', pub: '', keep: '', wrentNew: '' };
  /* 글자 하나 다름·바뀜('예사'→예산 · '봉연'→연봉) */
  function lev1(a, b) { if (a.length === b.length && a.length >= 2) { const d = []; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d.push(i); if (d.length === 2 && d[1] === d[0] + 1 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]]) return true; } return lev1s(a, b); }
  function lev1s(a, b) { if (a === b || Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 2) return a === b; let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return d + (a.length - i) + (b.length - j) <= 1; }
  /** 금액 바로 앞 낱말(조사 뗌) */
  function labelBefore(raw, i) {
    const b = raw.slice(Math.max(0, i - 20), i).replace(/\s+$/, '');
    const toks = b.split(/\s+/).filter(Boolean);
    while (toks.length && APPROX_TOK.test(toks[toks.length - 1].replace(/[^가-힣]/g, ''))) toks.pop();   // '연봉은 약 1억'의 '약'
    if (toks.length) toks[toks.length - 1] = toks[toks.length - 1].replace(/(약|대략)$/, '') || toks[toks.length - 1];
    if (!toks.length) return '';
    const strip = w => String(w || '').replace(/[^가-힣]/g, '').replace(/(이요|으로|은|는|이|가|도|을|를|로|만|에|의)$/, '');
    const KEYS = Object.keys(LAB_OF).sort((x, y) => y.length - x.length);
    const suf = w => { for (const k of KEYS) if (w.length >= k.length && w.slice(-k.length) === k) return k; return ''; };
    const last = toks[toks.length - 1].replace(/[^가-힣]/g, ''), two = toks.slice(-2).join('').replace(/[^가-힣]/g, '');
    /* '기존 대출이'·'매매가'·'월세 보증금은' — 두 낱말 이어 붙인 것부터 */
    const k2 = suf(strip(two)); if (k2 && k2.length > 1 && strip(two).length - k2.length <= 2) return k2;
    const k1 = suf(last) || suf(strip(last)); if (k1) return k1;
    return strip(last).slice(-4);
  }
  /** 이 자리 금액이 새 대출에 감당할 월 상환액인지('새 대출은 월 150만까지 감당'·'매달 150만까지는 갚을 수 있어') → 'payCap' | null
      (ChatGPT 12/20 06:33 — 기존 납입액과 감당할 상환액을 한 문장에 함께 말하면 둘 다 따로 읽음) */
  function capRole(preF, aftF) {
    if (/(월세|관리비|차임|임대료|보증금|연봉|월급|소득)(?:은|는|이|가)?$/.test(preF)) return null;
    if (/^(?:원)?(?:정도|쯤|가량)?(?:까지|씩)?(?:는|은|도|이면|면)?(?:감당|갚을수|낼수|낼만|상환가능|부담가능|갚아도|낼게|갚을게|괜찮)/.test(aftF)) return 'payCap';
    if (/(새대출|신규대출|새로빌릴|새로받을|새로받는|추가대출)(?:은|는|이|가|도|로|으로)?(?:월|매달|매월|한달에?)?$/.test(preF)) return 'payCap';
    return null;
  }
  /** 기존 대출 원리금·납입액인지: null(아님) | 'debtPay'(1년 원리금) | 'debtMon'(매달 납입액) | ''(감당할 상환액을 묻는 말 — 역할 없음).
      guide-core moneyRole(debt·debtMon)·라벨(원리금·납입액)·금액 뒤 '씩 갚고 있어요' 셋 중 하나. 월세·관리비 바로 뒤 금액은 아님 */
  function payRole(raw, preF, aftF, lab, exr, v) {
    const L = lab && LAB_OF[lab];
    const aft = /^(?:원)?(?:정도|쯤|가량)?(?:씩)?(?:을|를)?(?:매달|매월|한달에?|1년에?|일년에?|연간|매년)?(?:갚|상환|납입)/.test(aftF)
      || (/(대출|빚|주담대|신용|마통|원리금)/.test(preF) && /^(?:원)?(?:정도|쯤)?씩?(?:이|가)?(?:매달|매월)?(?:나가|빠져)/.test(aftF));
    if (!(L === 'debtPay' || L === 'debtMon' || exr === 'debt' || exr === 'debtMon' || aft)) return null;
    if (/(월세|관리비|차임|임대료|렌트비)(?:은|는|이|가|로|으로)?$/.test(preF)) return null;
    if (CAP_W.test(raw) && !EXIST_W.test(raw)) return '';
    const p = preF.slice(-12);
    if (/(매월|매달|한달|달마다|월$|월(?:원리금|상환|납입|납부|부금|갚))/.test(p.replace(/월세|월급/g, '')) || /^(?:원)?(?:정도|쯤)?씩?(?:을|를)?(?:매달|매월|한달)/.test(aftF)) return 'debtMon';
    if (/(연간|1년|일년|매년|한해|연(?:원리금|상환))/.test(p) || /^(?:원)?(?:정도|쯤)?씩?(?:을|를)?(?:1년에?|일년에?|연간|매년)/.test(aftF)) return 'debtPay';
    /* '대출 2억 갚고 있어요' — 한 달·1년이나 원리금이라는 말이 없는 큰 금액은 갚는 돈이 아니라 남은 대출(guide-core 상담 카드 #1028 과 같은 기준 5천만 원) */
    if (v >= 5000 && L !== 'debtPay' && L !== 'debtMon' && exr !== 'debtMon') return 'debt';
    return L === 'debtMon' || exr === 'debtMon' ? 'debtMon' : 'debtPay';
  }
  /** 한 문장의 금액들 → [{ v, role, said, i, unclear?, guess? }] — 금액이 나온 자리마다 역할 하나(같은 금액이 다른 역할로 또 나와도 따로) */
  function amountsOf(text, G, prevRoles) {
    if (!G || !G.moneys) return [];
    const raw = String(text || '').replace(/\s+/g, ' ').trim(), f = flat(raw);
    const ms = G.moneys(raw), ex = G.extract ? G.extract(raw, {}) : { moneys: [] }, out = [];
    ms.forEach((m, k) => {
      const exr = (ex.moneys[k] || {}).role || '';
      const lab = labelBefore(raw, m.i), after = raw.slice(m.i + m.s.length, m.i + m.s.length + 10).replace(/\s/g, '');
      const preF = flat(raw.slice(Math.max(0, m.i - 18), m.i)), aftF = flat(raw.slice(m.i + m.s.length, m.i + m.s.length + 24));
      let role = '', unclear = false, guess = '';
      const payR = capRole(preF, aftF) || payRole(raw, preF, aftF, lab, exr, m.v);   // 새 대출에 감당할 월 상환액(payCap)이 먼저 — '기존 월 50만 갚고 있고 새 대출은 월 150만까지 감당'의 150만
      if (/(공시\s*가격?|공시지가|기준시가|공시가)(?:은|는|이|가|도)?(?:약|대략)?$/.test(preF)) role = '';   // 공시가격은 매매가가 아님(세금·주택연금 기준 — '가격' 낱말에 끌려가지 않게)
      else if (payR != null) role = payR;   // 기존 대출 1년 원리금·매달 납입액(새 원금 아님) — 감당할 상환액을 묻는 말이면 ''(역할 없음, 매매가·원금 아님)
      else if (/^(?:원)?(?:정도|쯤|가량|내외|안팎)?(?:의|인|이)?(?:연봉|연소득|소득|월급)/.test(aftF)) role = 'income';   // '대략 2억쯤 연봉인데' — 금액 뒤 소득 말
      else if (/(대출|빚|마통|마이너스통장)(?:이|은|는|도)?(?:아직)?(?:남은게|남은거|남은돈|남은금액|남은건|잔액이|잔액은|잔액)$/.test(preF)) role = 'debt';   // '신용대출 남은 게 3천만 원'
      else if (/^월\s*$/.test(raw.slice(Math.max(0, m.i - 3), m.i).replace(/\s/g, '').slice(-1)) && m.v < 1000) role = 'rent';   // '월 80만'
      /* '12억짜리 단독주택 전세'의 12억은 보증금(engine #367 12/19 MX022 · ChatGPT 12/20 독립 재시험 12,288개: 종류 낱말 lab 분기가 먼저 매매가로 확정하던 것 → lab 분기보다 앞에서)
         매수 말(사려·갭·끼고 등)·명시 매매가 낱말·다른 역할 낱말이 있거나 '전세 5억'처럼 임차 금액이 따로 있으면 그대로 매매가(Codex #421) */
      else if (/^짜리/.test(after) && /^[^.?!\n]{0,14}(전세|반전세)(?!(끼|안고))/.test(aftF) && !/(매매|매입|매수|사려|살까|사면|사고|분양|갭|끼고|안고)/.test(f)
        && !/(전세|반전세)(보증금)?(은|는|이|가|도)?(\d|[일이삼사오육칠팔구십]+(억|천|만))/.test(aftF) && !(lab && EXPLICIT_PRICE[lab]) && !(lab && LAB_OF[lab] && LAB_OF[lab] !== 'price')) role = 'deposit';
      else if (lab && LAB_OF[lab]) { role = LAB_OF[lab]; if (role === 'rent' && m.v >= 10000) role = 'deposit'; if (role === 'debt' && /(원리금|상환액|이자)/.test(raw.slice(Math.max(0, m.i - 10), m.i))) role = ''; }
      else if (/^짜리/.test(after) || /^(?:원)?(?:짜리)?(?:의)?(아파트|집|빌라|주택|상가|건물|빌딩|꼬마빌딩|통건물|근생|오피스텔|토지|땅|매물|분양권|입주권)/.test(after)) role = 'price';   // '9억 아파트 사면'의 9억은 가격(앞의 '연봉'에 끌려가지 않게)
      /* '구로구 5억에 상가 매입'·'8억에 사려고' — 금액 뒤 '에 (종류) 사다·매입' = 매매가(팔 값 '에 팔'은 아님) */
      else if (/^(?:원)?(?:정도|쯤)?에(?:[가-힣]{1,6}?(?:을|를)?)?(?:사|살|산다|매입|매수|구입|구매|낙찰|분양받)/.test(aftF) && !/^(?:원)?(?:정도|쯤)?에(?:팔|매도|내놓)/.test(aftF)) role = 'price';
      else if (lab && lab.length >= 2) {
        /* 아는 말과 한 글자 다른 낱말('예사'→예산): 오타일 수 있어 확인 */
        const near = Object.keys(LAB_OF).filter(w => w.length === lab.length && lev1(w, lab));
        /* 소득·기존 대출·월세 오타('봉연 4천')는 그 역할로 — 매매가와 헷갈릴 수 있는 예산·현금·보증금·가격 오타만 확인 */
        if (near.length && /^(income|debt|rent)$/.test(LAB_OF[near[0]])) role = LAB_OF[near[0]];
        else if (near.length) { unclear = true; guess = LAB_OF[near[0]]; }
        else role = EX_ROLE[exr] != null ? EX_ROLE[exr] : '';
      } else role = EX_ROLE[exr] != null ? EX_ROLE[exr] : '';
      /* 낱말 없이 금액만 단정('10억이야')은 앞에 다른 역할 금액이 있으면 확인(가정 '10억이면?'은 그 금액 그대로) */
      /* 낱말 없이 '500만으로 정정할게요'·'7억으로 바꿔 주세요': 앞에서 말한 주 금액(가격·보증금·예산·현금)이 하나뿐이면 그 금액을 고친 것 */
      if (!unclear && !lab && /^(으로|로)?(정정|바꿔|바꿀|바꾸|변경|수정|고쳐|고칠)/.test(after)) { const mains = (prevRoles || []).filter(r => /^(price|deposit|budget|cash)$/.test(r)); if (mains.length === 1) role = mains[0]; else { unclear = true; guess = ''; } }
      if (!unclear && !lab && role === 'price' && (prevRoles || []).length && !/^(이면|면|라면|이라면|짜리|정도면|쯤이면|에사|에살|에매수|으로사|로사)/.test(after) && !/(사려|살까|사면|매수|매매|매물)/.test(f)) { unclear = true; guess = ''; }
      /* '6억에 판다면·팔면·매도'의 금액은 팔 값 — 매매가(산 값)를 고친 것으로 읽어 '고친 금액: 매매가 5억 → 6억'이 되던 것(운영 12/23 20턴 대화 L2-14) */
      if (role === 'price' && /^(?:원)?(?:정도|쯤)?(?:에|으로|로)(?:팔|판다|판대|파는|파면|매도|양도|내놓)/.test(aftF)) role = '';
      if (unclear) role = '';
      out.push({ v: m.v, role, said: m.s.trim(), i: m.i, lab, unclear, guess });
    });
    /* 단위 없는 월세('월 50'·'월세 80') = 만 원 · 한글 숫자('월 팔십만') */
    if (!out.some(a => a.role === 'rent')) { const hm = /(?<![가-힣])(?:월세|월)\s*(?:은|는|이|가)?\s*([일이삼사오육칠팔구십백]+)\s*만/.exec(raw); if (hm) { const v = hanNum(hm[1]); if (v > 0 && v < 1000) { const k = out.findIndex(a => a.v === v); if (k >= 0) out.splice(k, 1); out.push({ v, role: 'rent', said: hm[0], lab: '월세', unclear: false, guess: '' }); } } }
    if (!out.some(a => a.role === 'rent')) { const wm = /(?<![\d가-힣])(?:월세|월)\s*(\d{2,4})(?!\s*(?:억|천|만|%|일|년|개월|평|㎡|\d|,\d))/.exec(raw) || /월세\s*(\d{2,4})(?!\s*(?:억|천|만|%|일|년|개월|평|㎡|\d))/.exec(raw); if (wm && +wm[1] > 0 && +wm[1] < 1000) out.push({ v: +wm[1], role: 'rent', said: wm[0], lab: '월세', unclear: false, guess: '' }); }
    return out;
  }

  /** 한 문장의 금리(연 %): { nw: 새 대출 금리, old: 기존 대출 금리 } — '기존 대출 금리 5%'는 새 대출 계산(한도·월 상환액)에 넣지 않아요(calc #385 H1).
      금리·이자·이율·연 말이 붙은 %만(LTV 70%·수익률 5%·몇 프로 아님) */
  function ratesOf(text) {
    const t = String(text || ''), out = { nw: null, old: null }, re = /(\d{1,2}(?:\.\d{1,2})?)\s*(?:%|퍼센트|프로)/g; let m, last = 0;
    while ((m = re.exec(t))) {
      const v = +m[1], from = last; last = m.index + m[0].length; if (!(v > 0 && v < 20)) continue;
      const preF = flat(t.slice(Math.max(from, m.index - 18), m.index)), aft = flat(t.slice(m.index + m[0].length, m.index + m[0].length + 8));   // 앞 % 뒤부터만(앞 절 말이 번지지 않게)
      if (!/(금리|이자율?|이율|연리|연$|연이자|고정|변동|새로받으면|새로|신규|새대출|받으면)\S{0,6}$/.test(preF) && !/^(?:의)?(?:금리|이자|고정|변동|로빌|로대출|에빌|에대출)/.test(aft)) continue;
      if (/(LTV|DSR|DTI|수익률|담보비율|인상|오른|올라|내린|떨어|상승|하락|중개|세율|가산|스트레스|비율)/i.test(preF.slice(-8))) continue;
      if (/(새로|신규|새대출)/.test(preF)) out.nw = v;
      else if (/(기존|지금받|지금대출|현재대출|현재받|원래|다른대출|쓰고있|받은대출|받고있|내고있|갚고있|주담대|신용대출|마통)\S{0,8}$/.test(preF) || /(기존|현재|지금)(대출)?(금리|이자)/.test(preF)) out.old = v; else out.nw = v;
    }
    return out;
  }
  /** 기존 대출이 있다고 했는데 1년 원리금·매달 납입액을 모름(잔액만·기존 금리만·있다는 말만) → 소득 기준(DSR) 한도 확정 전 */
  function debtUnknown(st) { return !!st && (st.debtSaid != null || !!st.rateOld) && !st.amounts.debtPay && !st.amounts.debtMon && !(st.debtNone != null && st.debtNone > (st.debtSaid != null ? st.debtSaid : -1)); }
  /** 대출 계산 기본 가정 금리 — 대출 계산기 엔진(loan-core ctx)의 기본값 하나만 씀(계산 카드·AI 도구·규칙 안내가 같은 값) */
  function defRate(L) { try { if (L && L.ctx) { const r = L.ctx({ g: 'local' }).rate; if (r > 0) return r; } } catch (e) { /* 엔진 없음 */ } return 4; }
  /** 한 문장의 매매가 — 금액 자리마다 역할을 정하고 '매매가·매입가·가격·집값'처럼 이름 붙은 금액이 먼저, 없으면 역할이 매매가인 첫 금액(소득·현금·예산·대출·원리금은 아님) */
  const EXPLICIT_PRICE = { 매매가: 1, 매매: 1, 가격: 1, 집값: 1, 매수가: 1, 매입가: 1, 분양가: 1, 시세: 1, 호가: 1 };
  function priceOf(text, G) {
    const am = amountsOf(text, G).filter(a => a.role === 'price' && !a.unclear);
    if (!am.length) return null;
    const ex = am.filter(a => EXPLICIT_PRICE[a.lab]);
    return (ex.length ? ex[ex.length - 1] : am[0]);
  }
  /* 대출 원금으로 볼 수 없는 역할 — 이자·원리금 계산(규칙 안내 loan_pay)의 원금 후보에서 뺌 */
  const NOT_PRINCIPAL = { debtPay: 1, debtMon: 1, payCap: 1, income: 1, rent: 1, deposit: 1, cash: 1, budget: 1 };
  /** 이자·원리금 계산의 원금(새로 빌릴 돈 또는 기존 대출 잔액) — 1년 원리금·매달 납입액·소득 등은 원금이 아님. 없으면 null */
  function principalOf(text, G) {
    const am = amountsOf(text, G);
    if (am.some(a => a.role === 'debtPay' || a.role === 'debtMon') && !am.some(a => a.role === 'debt' && !NOT_PRINCIPAL[a.role])) return null;
    const p = am.find(a => !a.unclear && !NOT_PRINCIPAL[a.role] && a.role !== '' ) || am.find(a => !a.unclear && a.role === '' && !(LAB_OF[a.lab] === 'debtPay' || LAB_OF[a.lab] === 'debtMon') && !/(원리금|상환|납입|매달|매월|한달|달마다|월)$/.test(flat(String(text || '').slice(Math.max(0, a.i - 10), a.i))) && !/^(?:원)?(?:정도|쯤)?(?:씩)?(?:을|를)?(?:갚|상환|납입|내)/.test(flat(String(text || '').slice(a.i + a.said.length, a.i + a.said.length + 12))));   // 감당할 상환액('매달 150만 원씩 갚을 수 있으면')은 원금 아님
    return p ? p : null;
  }
  /** users: 사용자 말(오래된 것 → 지금 말). o = { G, ex:{sgg,sido}, R(loan-rules), REG, today } */
  function read(users, o) {
    o = o || {};
    const G = o.G, us = (users || []).map(String).filter(x => x.trim());
    const st = { kind: '', kindAt: -1, deal: '', dealAt: -1, lease: '', region: null, regionAt: -1, amounts: {}, hist: [], unclear: [], newly: false, renew: false, said: [] };
    us.forEach((u, at) => {
      const k = kindOf(u); if (k) { if (st.kind && st.kind !== k) st.hist.push({ role: 'kind', from: st.kind, to: k, at }); st.kind = k; st.kindAt = at; }
      const am = amountsOf(u, G, Object.keys(st.amounts));
      const d = dealOf(u, G, am.map(a => a.role)); if (d) { if (st.deal && st.deal !== d) st.hist.push({ role: 'deal', from: st.deal, to: d, at }); st.deal = d; st.dealAt = at; }
      const fu = flat(u).replace(/(전세|월세|반전세)(은|는|이|가)?(말고|아니고|아니라|대신|제외)/g, '');
      if (/(월세|반전세)/.test(fu)) st.lease = 'wolse'; else if (/전세/.test(fu) && !/(전세끼|세끼고|전세대출잔)/.test(fu)) st.lease = 'jeonse';
      if (/(신혼|결혼|혼인|예비부부)/.test(fu)) st.newly = true;
      if (/(갱신|증액|재계약|연장|올려\s*주|더\s*올려|추가\s*대출|기존\s*전세\s*대출)/.test(fu)) st.renew = true;   // engine #491 ChatGPT 12/24: 갱신·증액은 증액분 이내라 신규 비율 상한을 쓰지 않음
      const rg = regionOf(u, G, o.ex);
      if (rg) { const same = st.region && ((rg.code && rg.code === st.region.code) || (!rg.code && st.region.short === rg.short && st.region.code)); if (!same) { if (st.region) st.hist.push({ role: 'region', from: st.region.name, to: rg.name, at }); st.region = rg; st.regionAt = at; } }
      am.forEach(a => {
        if (a.unclear) { st.unclear.push({ v: a.v, said: a.said, lab: a.lab, guess: a.guess, at, text: u.slice(0, 60) }); return; }
        if (!a.role) return;
        const p = st.amounts[a.role];
        if (p && p.v !== a.v) st.hist.push({ role: a.role, from: p.v, to: a.v, at });
        st.amounts[a.role] = { v: a.v, at, said: a.said };
      });
      { const rt = ratesOf(u); if (rt.nw != null) st.rateNew = { v: rt.nw, at }; if (rt.old != null) st.rateOld = { v: rt.old, at }; }
      /* 기존 대출이 있다는 말(금액·원리금 없이 '기존 대출 있어요'도) / 없다는 말 — 1년 원리금을 모르면 소득 기준(DSR) 한도는 확정 전(ChatGPT 12/20 06:33) */
      { const fu2 = flat(u);
        if (/(기존|다른|남은|지금|현재)대출(은|이|도)?(없|0원|다갚|전부갚|완납)|대출(은|이)?(하나도)?없(어|어요|습니다|음|고|는)|빚(은|이)?없/.test(fu2)) { st.debtNone = at; delete st.debtSaid; }
        else if (/(기존대출|다른대출|남은대출|대출잔액|신용대출|마이너스통장|마통|주담대|학자금대출|빚)/.test(fu2) || am.some(a => a.role === 'debt')) st.debtSaid = at; }
      if (/(기간|만기|상환\s*기간)\s*(?:은|는|을|를)?\s*(\d{1,2})\s*년|(\d{1,2})\s*년\s*(?:만기|동안|상환|짜리\s*대출|으로\s*(?:빌|대출|갚))/.test(u) && !/(기존|다른\s*대출|지금\s*대출|현재\s*대출)/.test(u)) { const tm = /(?:기간|만기|상환\s*기간)\s*(?:은|는|을|를)?\s*(\d{1,2})\s*년|(\d{1,2})\s*년\s*(?:만기|동안|상환|짜리\s*대출|으로\s*(?:빌|대출|갚))/.exec(u); st.termNew = { v: +(tm[1] || tm[2]), at }; }
      st.said.push(at);
    });
    /* 해결된 확인: 불분명했던 금액을 뒤에서 역할과 함께 다시 말했으면(예산 10억이에요) 확인 목록에서 뺌 */
    st.unclear = st.unclear.filter(x => !Object.keys(st.amounts).some(r => st.amounts[r].v === x.v && st.amounts[r].at > x.at));
    st.group = groupOf(st.region, o.R, o.REG, o.today);
    st.texts = us;
    st.last = us.length - 1;
    return st;
  }

  /* ---------- 도구 경계 ---------- */
  const HOUSE_BUY_TOOLS = { loan_limit: 1, afford: 1 };
  /** 주택 매매 대출 계산 시나리오(guide/scenarios.json id) — 계산기 카드(calc_card)가 이걸로 계산하면 주택 매매 전용 */
  const HOUSE_LOAN_SC = { loan_limit: 1, special_loan: 1, budget: 1, budget_apts: 1, first_home: 1, rebuild_live: 1, buy_cost: 1 };
  /** 이 대화에서 주택 매매 전용 대출 계산을 막아야 하나 → '' | 'nonhouse' | 'lease' */
  function blockOf(st) {
    if (!st) return '';
    if (st.deal === 'lease') return 'lease';
    if (NONHOUSE[st.kind]) return 'nonhouse';
    return '';
  }
  const SRC = {
    rti: { t: '금융위원회 개인사업자대출 여신심사 가이드라인(2018.6.4) — 임대업 이자상환비율(RTI)', url: 'https://www.fsc.go.kr/po010102/73190' },
    fsc: { t: '금융위원회 가계부채 관리방안(차주단위 DSR)', url: 'https://www.fsc.go.kr/' },
    nhuf: { t: '주택도시기금 전월세 자금(버팀목 등) 안내', url: 'https://nhuf.molit.go.kr/' },
    hug: { t: '주택도시보증공사 전세자금 보증 안내', url: 'https://www.khug.or.kr/' },
    hf: { t: '한국주택금융공사 전세자금 보증 안내', url: 'https://www.hf.go.kr/' }
  };
  function knownRows(st) {
    const rows = [];
    ROLES.forEach(r => { const a = st.amounts[r]; if (a) rows.push({ k: ROLE_KO[r] + '(말씀하신 값)', v: r === 'rent' ? '월 ' + won(a.v) : won(a.v) }); });
    return rows;
  }
  function corrOf(st) { return (st.hist || []).filter(h => ROLE_KO[h.role] && h.from !== h.to).map(h => `${ROLE_KO[h.role]} ${h.role === 'rent' ? '월 ' : ''}${won(h.from)} → ${won(h.to)}(사용자가 고친 최신 값으로 계산)`); }
  function askOf(st) {
    const u = st.unclear[st.unclear.length - 1]; if (!u) return null;
    const g = u.guess ? ROLE_KO[u.guess] : '';
    const keep = st.amounts.price ? `${ROLE_KO.price} ${won(st.amounts.price.v)}` : '';
    const opts = [g, keep ? `${ROLE_KO.price}를 ${won(u.v)}으로 바꾼 것` : ROLE_KO.price].filter(Boolean);
    return { t: `${u.lab ? `'${u.lab}'라고 하신 ` : ''}${won(u.v)}은 ${opts.join('인가요, ')}인가요?${keep ? ` (지금은 ${keep} 그대로예요)` : ''}`,
      why: '이걸 여쭤보는 이유: 매매가·예산·보증금은 계산에 들어가는 자리가 달라서, 잘못 넣으면 대출·필요한 돈이 크게 틀려져요', v: u.v, guess: u.guess || '' };
  }
  /** 버팀목 전세자금 기준상 최대(engine #491): 보증금(만 원)·지역 → [{k,v,s}] 일반·신혼 2줄(상한 넘으면 해당 줄 없음) */
  function beotimmok(dep, region) {
    const codes = (region && (region.codes || (region.code ? [region.code] : []))) || [], known = codes.length > 0;
    const isCap = c => /^(11|28|41)/.test(String(c)), nCap = codes.filter(isCap).length;
    if (known && nCap && nCap < codes.length) return [];   // 수도권·지방이 섞이면 한도가 달라 금액을 내지 않음(ChatGPT 12/24)
    const cap = known ? nCap === codes.length : null;   // 수도권(서울·인천·경기)
    const out = [], rows = [['일반', 0.7, cap ? 12000 : 8000, cap ? 30000 : 20000], ['신혼·2자녀 이상', 0.8, cap ? 25000 : 16000, cap ? 40000 : 30000]];
    if (!known) return out;   // 지역을 모르면 상한이 달라 금액을 내지 않음
    rows.forEach(([nm, r, mx, dcap]) => { if (dep > dcap) return; const v = Math.min(Math.floor(dep * r), mx);   // 상한이라 올리지 않음
      out.push({ k: `정책 전세대출(버팀목) ${nm} 기준상 최대`, v: `${won(v)} (보증금의 ${Math.round(r * 100)}%${v === mx ? `, ${cap ? '수도권' : '수도권 밖'} 한도 ${won(mx)}` : ''})`, s: `주택도시기금 버팀목 전세자금 신규 계약 기준(갱신·증액은 증액분 이내) — 보증금 ${cap ? '수도권' : '수도권 밖'} ${won(dcap)} 이하·무주택·소득·자산 기준, 보증 심사 전 상한` }); });
    return out;
  }
  /** 청년전용 보증부월세대출 기준(engine #367 12/25 수정 대상 ③ RE-50219944682-MX032 담양 — '개인 한도액을 정할 수는 없어요'로 끝나던 것):
      주택도시기금 상품 공시(하나은행 상품설명 2026.07.07 기준·경기주거복지포털 — 2026.12.26 확인) 그대로. 보증금(만 원)·월세(만 원) → [{k,v,s}] */
  function youthWolse(dep, rent) {
    const out = [], src = '주택도시기금 청년전용 보증부월세대출 — 만 34세 이하·무주택 단독세대주·부부 연소득 5천만 원 이하·순자산 기준, 전용 60㎡ 이하 주택·오피스텔';
    const over = (dep != null && dep > 6500) || (rent != null && rent > 70);
    if (over) { out.push({ k: '청년 보증부월세대출(주택도시기금)', v: `대상 아님 — 보증금 6,500만 원·월세 70만 원 이하 집만 돼요(말씀하신 ${dep != null && dep > 6500 ? `보증금 ${won(dep)}` : `월세 ${won(rent)}`}은 넘어요) · 이 상품 상한은 보증금 대출 4,500만 원·월세 대출 월 50만 원씩 24개월 1,200만 원`, s: src }); return out; }
    const dv = dep != null ? Math.min(4500, Math.round(dep * 0.7)) : 4500;
    out.push({ k: '청년 보증부월세대출 보증금 대출 기준상 최대', v: dep != null ? `${won(dv)} (보증금의 70%, 상한 4,500만 원)` : '4,500만 원(보증금의 70% 이내)', s: src });
    out.push({ k: '청년 보증부월세대출 월세 대출 기준상 최대', v: rent != null ? `월 ${won(Math.min(50, rent))}씩 24개월 ${won(Math.min(50, rent) * 24)} (월 50만 원·총 1,200만 원 한도)${rent > 50 ? ` — 월세 ${won(rent)} 중 50만 원 넘는 ${won(rent - 50)}은 직접 내요` : ''}` : '월 50만 원 이내, 24개월 최대 1,200만 원', s: '금리 보증금 연 1.3%·월세 연 0~1.0%(상품 공시) — 소득·자산·보증(주택도시보증공사) 심사 전 상한' });
    return out;
  }
  /** 막힌 도구 대신 줄 안내 결과(도구 결과 모양) — 한도 숫자 없음, 확인 방법·조건부 안내·사용자가 말한 금액만 */
  function guide(st, tool) {
    const b = blockOf(st), kw = KIND_KO[st.kind] || '', rg = st.region ? st.region.name + (st.region.code && st.region.short && st.region.name.indexOf(st.region.short) < 0 ? `(${st.region.short})` : '') : '';
    const TN = { loan_limit: '주택 대출 한도 계산', afford: '살 수 있는 집값 계산', calc_card: '계산기의 주택 대출 계산', consult_topic: '상담 카드의 주택 대출 계산' };
    const nums = [], basis = [`${TN[tool] || '주택 매매 대출 계산'}은 주택을 사는 경우 전용이라 ${b === 'lease' ? '전세·월세 보증금(임차)' : kw + ' 매수'}에 쓰지 않았어요 — 이 대화 조건(${[rg, kw && b !== 'lease' ? kw : '', b === 'lease' ? (st.lease === 'wolse' ? '월세 임차' : '전세 임차') : '매수'].filter(Boolean).join(' · ')})에 맞는 공식 한도 계산 도구가 없어 한도 숫자를 만들지 않아요`];
    let head, say, src;
    if (b === 'nonhouse') {
      const land = st.kind === 'land', offi = st.kind === 'offi';
      head = `${kw} 매수 대출은 주택담보대출 계산으로 한도를 낼 수 없어요 — 은행이 ${land ? '땅 감정가·용도' : '감정가·임대수익'}과 소득으로 따로 심사해요`;
      nums.push({ k: '한도를 정하는 방식', v: offi ? '오피스텔은 주거용으로 써도 대출 심사에서는 주택이 아닌 비주택 담보대출이에요 — 은행 감정가 × 은행별 담보인정비율' : land ? '은행 감정가 × 은행별 담보인정비율 — 용도지역·개발 가능성·도로 접함에 따라 크게 달라요' : '은행 감정가 × 은행별 담보인정비율 — 주택 대출 규제표(규제지역·수도권·지방 LTV)와 기준이 달라요' });
      if (!land) nums.push({ k: '임대수익 심사(RTI)', v: '임대 목적이면 연 임대소득 ÷ 연 이자 — 상가·건물 등 비주택은 1.5배 이상', s: '금융위 여신심사 가이드라인(2018)' });
      nums.push({ k: '소득 심사', v: '개인 명의 대출이면 다른 대출까지 합친 소득 대비 원리금(DSR)도 함께 봐요' + (st.amounts.debtPay || st.amounts.debtMon ? ` — 말씀하신 ${st.amounts.debtMon && (!st.amounts.debtPay || st.amounts.debtMon.at > st.amounts.debtPay.at) ? `기존 대출 매달 납입액 ${won(st.amounts.debtMon.v)}(1년 ${won(st.amounts.debtMon.v * 12)})` : `기존 대출 1년 원리금 ${won(st.amounts.debtPay.v)}`}도 들어가요` : '') + (st.amounts.debt ? ` — 말씀하신 기존 대출 ${won(st.amounts.debt.v)}도 들어가요` : '') });
      nums.push({ k: '확인 방법', v: land ? '토지이음(eum.go.kr)에서 용도지역·토지거래허가 여부 확인 → 등기부 → 거래 은행에 감정·대출 상담' : '등기부·건축물대장(용도)·임대차 현황(보증금·월세)을 준비해 거래 은행 대출 창구(개인사업자·임대업 대출)에서 감정 의뢰' });
      say = `${kw} 주택 LTV·가격대 한도를 적용하지 말고, 일반 범위는 comm_loan 도구(규정 상한 LTV 70%·RTI 1.5배 — 출처·확인 날짜 포함)로 '은행들이 보통 … 상한 안에서 정해요'처럼만 말하고(대출 가능 금액이라 단정 금지), 위 확인 방법과 조건을 안내하세요. 사용자 금액(매매가·기존 대출 등)은 그대로 쓰되 한도·필요 현금 금액은 계산하지 않습니다.`;
      src = land ? [SRC.fsc] : [SRC.rti, SRC.fsc];
    } else {
      const wolse = st.lease === 'wolse', dep = st.amounts.deposit, rent = st.amounts.rent, comm = NONHOUSE[st.kind] && st.kind !== 'offi';
      const bt0 = (!comm && !wolse && dep && !st.renew) ? beotimmok(dep.v, st.region) : null;
      head = comm ? `${kw} 임차 보증금은 주택 전세자금대출 대상이 아니에요 — 은행 개인사업자 대출로 따로 상담해요`
        : bt0 && bt0.length ? `전세 ${won(dep.v)}이면 정책 전세대출(버팀목) 기준상 ${bt0.map(r => r.k.replace(/^정책 전세대출\(버팀목\) | 기준상 최대$/g, '') + ' ' + r.v.replace(/ \(.*$/, '')).join(', ')}까지예요 — 소득·자산·보증 심사 전 상한이에요`
        : dep && dep.v > 70000 && !wolse ? `전세 ${won(dep.v)}은 정책 전세대출 대상이 아니고 보증기관 보증 대상 보증금(수도권 7억 원 이하)도 넘어서, 보증금 비율대로 전세대출이 나온다고 보기 어려워요`
        : wolse && !st.renew && (dep || rent) ? (() => { const y = youthWolse(dep ? dep.v : null, rent ? rent.v : null); return /대상 아님/.test(y[0].v) ? `월세${dep ? ` 보증금 ${won(dep.v)}` : ''}${rent ? `·월 ${won(rent.v)}` : ''}이면 청년 보증부월세대출(주택도시기금)은 ${y[0].v.replace(/^대상 아님 — /, '대상이 아니에요 — ')}` : `월세${dep ? ` 보증금 ${won(dep.v)}` : ''}${rent ? `·월 ${won(rent.v)}` : ''}이면 청년 보증부월세대출(주택도시기금) 기준상 보증금 ${y[0].v.replace(/ \(.*$/, '')}·월세 ${y[1].v.replace(/ \(.*$/, '').replace(/ — .*$/, '')}까지예요 — 만 34세 이하·소득·자산·보증 심사 전 상한이에요`; })()
        : `${wolse ? '월세' : '전세'} 보증금 대출은 집을 사는 주택담보대출과 다른 상품(전세자금대출)이라, 매매 대출 한도로 계산하지 않아요`;
      if (dep) nums.push({ k: '보증금(말씀하신 최신 값)', v: won(dep.v) });
      if (wolse && rent) nums.push({ k: '매달 월세', v: won(rent.v) });
      if (wolse && dep && rent) nums.push({ k: '처음 필요한 돈(보증금 + 첫 달 월세)', v: won(dep.v + rent.v), s: '중개보수·이사비는 따로' });
      if (!comm) {
        nums.push({ k: '보증금 대출 확인 방법', v: `은행 전세자금대출과 주택도시기금(버팀목 등) 상품 중 ${wolse ? '월세 보증금(보증부 월세)도 받아 주는지, ' : ''}대상 주택·보증금 상한·소득·자산 기준을 확인 — 보증기관(주택도시보증공사·한국주택금융공사·서울보증) 보증 조건으로 한도가 정해져요` });
        /* 보증금 크기로 이미 정해지는 것(engine #367 12/19 MX022 — 12억 전세에 '×80% = 9억 6천'·'지금 조건만으로 정할 수 없어요'): 정책 상품·보증기관 보증금 상한(reg-insight.js 근거, 2025-12·2026-11-25 확인) */
        /* engine #491(12/24 Claude 인수 — ChatGPT 12/23 주택도시기금 공식 확인 https://nhuf.molit.go.kr/FP/FP05/FP0502/FP05020101.jsp): 보증금이 정책 상품 상한 안이면
           '기준상 최대 금액'은 보증금만으로 정해짐 — 일반 신규 보증금의 70%(수도권 1억 2천·그 밖 8천만 원 한도, 보증금 수도권 3억·그 밖 2억 이하),
           신혼·2자녀 이상 80%(수도권 2억 5천·그 밖 1억 6천, 보증금 4억·3억 이하). 소득·자산·무주택·보증 심사 전 이론상 상한(#367 MX001·MX013·MX056 '확정 금액을 말할 수 없어요') */
        const bt = (!wolse && dep && !st.renew) ? beotimmok(dep.v, st.region) : null;
        if (bt) bt.forEach(r => nums.push(r));
        if (dep && dep.v > 50000) nums.push({ k: '정책 전세대출(버팀목 등)', v: '대상 아님 — 보증금 상한(일반 수도권 3억 원, 신혼 4억 원·신생아 5억 원)을 모두 넘어요' });
        else if (dep && dep.v > 30000) nums.push({ k: '정책 전세대출(버팀목 등)', v: '일반 버팀목은 대상 아님(수도권 보증금 3억 원·그 밖 2억 원 이하) — 신혼부부(수도권 4억 원)·신생아 가구(5억 원)는 해당될 수 있어요' });
        if (dep && dep.v > 70000) nums.push({ k: '보증기관 보증', v: '주택도시보증공사·한국주택금융공사 보증은 보증금 수도권 7억 원·그 밖 5억 원 이하가 대상이라, 이 보증금은 보증금 비율(80%)대로 대출이 나온다고 보기 어려워요 — 서울보증 상품·신용대출 등 은행 개별 심사로 확인' });
        if (st.newly) nums.push({ k: '신혼부부', v: '주택도시기금 신혼부부 전용 전세자금처럼 혼인 기간·소득·자산·보증금 상한 자격이 있는 상품이 따로 있어요 — 자격이 되면 일반 상품보다 조건이 나을 수 있어요(주택 구입 대출 기준과는 달라요)' });
        const yw = wolse ? youthWolse(dep ? dep.v : null, rent ? rent.v : null) : null;
        if (yw) yw.forEach(r => nums.push(r));
        if (wolse && dep && dep.v < 5000) nums.push({ k: '참고', v: '보증금이 작으면 대출보다 처음 필요한 돈과 매달 월세 부담(소득 대비)을 먼저 따져 보세요' });
      } else nums.push({ k: '확인 방법', v: '거래 은행 개인사업자 대출 창구 — 사업자등록·매출·신용으로 심사해요' });
      say = '주택 매매 대출(LTV·DSR 매매 한도) 숫자를 말하지 말고, 보증금 대출 확인 방법과 조건을 안내하세요. 사용자 보증금·월세 정정 값(최신)을 그대로 쓰고, 금리·한도를 지어내지 않습니다.' + (wolse && (dep || rent) ? ' 월세면 위 청년 보증부월세대출 기준(보증금 6,500만 원·월세 70만 원 이하 집, 보증금 대출 최대 4,500만 원·월세 월 50만 원 24개월 최대 1,200만 원)을 첫 문단에 말하고, 만 34세 넘으면 은행 전세자금대출 중 보증부 월세를 받아 주는 상품을 확인하라고 덧붙이세요.' : '') + (bt0 && bt0.length ? ' 다만 위 정책 전세대출(버팀목) 기준 금액은 공식 기준으로 계산한 상한이니 첫 문단에 그 금액을 말하고, 소득·자산·보증 심사로 줄 수 있다고 한 줄 덧붙이세요.' : '');
      src = comm ? [SRC.fsc] : [SRC.nhuf, SRC.hug, SRC.hf];
    }
    knownRows(st).filter(r => !nums.some(n => n.v === r.v) && !(b === 'lease' && /^(보증금|월세)/.test(r.k))).slice(0, 3).forEach(r => nums.push(r));
    /* 사용자가 고친 금액(정정 이력) — 앞 금액이 비서 실수가 아니라 사용자가 고친 것임을 밝히고 앞·뒤 금액을 근거로 남김(12/20 재시험 50520225439 MX032#1) */
    corrOf(st).slice(-2).forEach(c => nums.push({ k: '고친 금액', v: c }));
    const ask = st.unclear.length && st.unclear[st.unclear.length - 1].at === st.last ? askOf(st) : null;   // 이번 말에서 생긴 확인만 묻기
    const value = { scopeBlock: b, kind: kw, deal: b === 'lease' ? 'lease' : 'buy', region: rg, noLimit: true, head, nums, say };
    if (ask) { value.ask = { t: ask.t, why: ask.why }; basis.push(`'${ask.v ? won(ask.v) : ''}'의 역할이 분명하지 않아 매매가를 바꾸지 않았어요`); }
    return { ok: true, scope: b, value, basis, asOf: '', assume: [b === 'lease' ? '보증금 대출 한도는 소득·신용·보증기관·상품마다 달라 은행 심사 뒤 정해져요' : '실제 한도는 은행 감정·심사 뒤 정해져요 — 위 내용은 확인 방법과 조건이에요'], src };
  }
  /** 주택 매매 대출 도구 인자 바로잡기(지역 구분·금액 역할) → { args, assume:[], ask? } */
  function fixArgs(tool, args, st, prior) {
    const a = Object.assign({}, args || {}), assume = [];
    const pj = JSON.stringify((prior || []).map(p => p && p.r && p.r.value) || []);
    if (st.region && st.region.code) { if (a.code !== st.region.code) { a.code = st.region.code; } delete a.group; if (tool === 'afford') delete a.region; }
    else if (st.region && st.group) { delete a.code; a.group = st.group; if (tool === 'afford') delete a.region; }
    else {
      if (a.code && pj.indexOf(String(a.code)) < 0) delete a.code;   // 사용자·앞 도구 결과에 없는 지역 코드는 지어낸 값
      if (a.group && !a.code) { const u = (st.texts || []).join(' '); const want = /(비수도권|지방)/.test(u) ? 'local' : /(규제지역|조정대상|투기과열)/.test(u) ? 'reg' : /수도권\s*비규제/.test(u) ? 'capfree' : ''; if (want) a.group = want; else { delete a.group; assume.push('지역을 아직 몰라 수도권 비규제지역 기준으로 계산했어요 — 지역을 알려 주시면 다시 계산해요'); } }
    }
    let ask = null;
    if (tool === 'loan_limit' && a.price != null) {
      const P = st.amounts.price, un = st.unclear.find(x => x.v === +a.price);
      const other = Object.keys(st.amounts).find(r => r !== 'price' && st.amounts[r].v === +a.price && (!P || P.v !== +a.price));
      if (un && (!P || P.v !== +a.price)) { if (P) { a.price = P.v; assume.push(`매매가는 말씀하신 ${won(P.v)} 그대로 계산했어요 — ${won(un.v)}이 무엇인지 확인이 필요해요`); } ask = askOf(st); }
      else if (other && P) { a.price = P.v; assume.push(`${won(+args.price)}은 ${ROLE_KO[other]}${jong(ROLE_KO[other]) ? '이라서' : '라서'} 매매가(${won(P.v)})로 쓰지 않았어요`); }
      else if (other && !P) ask = { t: `${won(+a.price)}은 ${ROLE_KO[other]}${jong(ROLE_KO[other]) ? '으로' : '로'} 말씀하셨어요 — 사려는 집값은 얼마인가요?`, why: '이걸 여쭤보는 이유: 대출 한도는 집값 기준이라 예산·보증금을 집값으로 넣으면 한도가 틀려져요', v: +a.price };
    }
    /* 금리·기간 — 먼저 보여 준 계산 카드(guide-core, 대출 계산기 엔진 기본 가정)와 본문이 같은 가정이게(calc #385 H1: 카드 연 4%·월 115만 vs 본문 연 4.5%·월 122만).
       사용자가 말한 새 대출 금리만 넣고, 사용자가 말하지 않은 금리(AI 가 고른 4.5% 등)·기존 대출 금리는 빼서 엔진 기본 가정으로 */
    let rateFix = null;
    if (tool === 'loan_limit' || tool === 'afford') {
      if (st.rateNew) { if (+a.rate !== st.rateNew.v) { if (a.rate != null) rateFix = { from: +a.rate, to: st.rateNew.v }; a.rate = st.rateNew.v; } }
      else if (a.rate != null) { rateFix = { from: +a.rate, to: null, old: st.rateOld ? st.rateOld.v : null }; delete a.rate;
        assume.push(st.rateOld ? `말씀하신 연 ${st.rateOld.v}%는 기존 대출 금리라 새 대출 계산에 넣지 않고, 새 대출은 대출 계산기 기본 가정 금리로 계산했어요` : '금리를 말씀하지 않으셔서 대출 계산기 기본 가정 금리로 계산했어요 — 먼저 보여 드린 계산 카드와 같은 가정이에요'); }
      if (tool === 'afford' && a.term != null && !(st.termNew && st.termNew.v === +a.term)) { if (st.termNew) a.term = st.termNew.v; else delete a.term; }
    }
    /* 기존 대출 — loan_limit debt = 1년 원리금, afford debt_pay = 매달 납입액. 사용자가 말한 역할대로 바꿔 넣고, 대출 잔액(남은 원금)은 원리금으로 넣지 않음 */
    if (tool === 'loan_limit' || tool === 'afford') {
      const P1 = st.amounts.debtPay, PM = st.amounts.debtMon, B = st.amounts.debt;
      const yr = P1 && (!PM || P1.at >= PM.at) ? P1.v : PM ? PM.v * 12 : null;
      const key = tool === 'loan_limit' ? 'debt' : 'debt_pay', want = yr == null ? null : (tool === 'loan_limit' ? yr : Math.round(yr / 12));
      if (want != null) { if (+a[key] !== want) { if (a[key] != null) assume.push(tool === 'loan_limit' ? `기존 대출은 1년 원리금 ${won(yr)}으로 넣었어요${PM && yr === PM.v * 12 ? `(매달 ${won(PM.v)} × 12)` : ''}` : `기존 대출은 매달 납입액 ${won(want)}으로 넣었어요`); a[key] = want; } }
      else if (a[key] != null && +a[key] > 0) {
        if (B && (+a[key] === B.v || +a[key] * 12 === B.v)) { delete a[key]; assume.push(`기존 대출 ${won(B.v)}은 남은 원금(잔액)이라 1년 원리금이 아니어서 소득 기준(DSR)에 넣지 않았어요 — 1년 원리금이나 매달 납입액을 알려 주시면 반영해요(지금 한도는 그만큼 실제보다 클 수 있어요)`); }
      }
    }
    /* 기존 대출 1년 원리금을 모르면(잔액만·기존 금리만) 최대 금액은 담보(LTV)·가격대 상한이고 소득 기준(DSR) 한도는 확정 전 — 0원으로 본 값임을 결과에 밝힘 */
    const dsrPending = (tool === 'loan_limit' || tool === 'afford') && debtUnknown(st) && !(+a.debt > 0) && !(+a.debt_pay > 0);
    if (dsrPending) assume.push('기존 대출이 있다고 하셨는데 1년 원리금(또는 매달 납입액)을 몰라 소득 기준(DSR)에 넣지 못했어요 — 최대 금액은 담보(LTV)·가격대 상한이고, 소득 기준 한도는 확정 전이에요(원리금을 알려 주시면 이보다 줄 수 있어요)');
    return { args: a, assume, ask, rateFix, dsrPending };
  }
  /** 조건표(ctab)에 붙일 한 줄 — 종류·거래·지역(대출 지역 구분)·금액 역할·확인 필요 */
  function line(st) {
    if (!st) return '';
    const p = [];
    if (st.kind) p.push('부동산 종류 ' + (KIND_KO[st.kind] || st.kind));
    if (st.deal) p.push('거래 ' + (st.deal === 'lease' ? (st.lease === 'wolse' ? '월세 임차(보증금)' : '전세 임차(보증금)') : '매수'));
    if (st.region) p.push('지역 ' + st.region.name + (st.group ? `(대출 지역 구분 ${({ reg: '규제지역', capfree: '수도권 비규제', local: '지방' })[st.group]} — 지역이 같으면 바꾸지 않기)` : ''));
    const cr = corrOf(st).slice(-2); if (cr.length) p.push('고친 금액: ' + cr.join(', '));
    const am = Object.keys(st.amounts).map(r => `${ROLE_KO[r]} ${r === 'rent' ? '월 ' : ''}${won(st.amounts[r].v)}${r === 'debtMon' ? `(1년 원리금 ${won(st.amounts[r].v * 12)})` : ''}`); if (am.length) p.push('금액 역할: ' + am.join(', '));
    if (st.amounts.debtPay || st.amounts.debtMon) p.push('기존 대출 원리금·납입액은 새로 빌릴 원금이 아님 — 소득 기준(DSR)의 기존 부담으로만');
    if (debtUnknown(st)) p.push('기존 대출 1년 원리금 모름 — 최대 금액은 담보(LTV)·가격대 상한, 소득 기준(DSR) 한도는 확정 전(기존 부담을 0원으로 단정하지 않기, 1년 원리금 또는 매달 납입액을 물어보기)');
    if (st.rateNew || st.rateOld) p.push([st.rateNew ? `새 대출 금리 연 ${st.rateNew.v}%(사용자)` : '', st.rateOld ? `기존 대출 금리 연 ${st.rateOld.v}%(새 대출 계산에 쓰지 않기)` : ''].filter(Boolean).join(' · '));
    const b = blockOf(st); if (b) p.push(b === 'lease' ? '주택 매매 대출 도구(loan_limit·afford) 쓰지 않기 — 보증금 대출은 확인 방법·조건으로' : `주택 매매 대출 도구(loan_limit·afford) 쓰지 않기 — ${KIND_KO[st.kind]} 대출은 은행 감정·심사(한도 숫자 만들지 않기)`);
    if (st.unclear.length) { const u = st.unclear[st.unclear.length - 1]; p.push(`확인 필요: '${u.text}'의 ${won(u.v)} — 역할 불분명${u.guess ? `(${ROLE_KO[u.guess]} 오타일 수 있음)` : ''}, 매매가를 바꾸지 말고 짧게 물어보기`); }
    return p.length ? '대화 조건: ' + p.join(' · ') : '';
  }

  const API = { read, kindOf, dealOf, regionOf, groupOf, amountsOf, payRole, ratesOf, defRate, debtUnknown, capRole, priceOf, principalOf, blockOf, guide, fixArgs, askOf, line, HOUSE_BUY_TOOLS, HOUSE_LOAN_SC, KIND_KO, ROLE_KO, ROLES, won };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_DSCOPE = API;
})(typeof window !== 'undefined' ? window : globalThis);
